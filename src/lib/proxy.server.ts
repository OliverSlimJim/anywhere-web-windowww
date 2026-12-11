// Proxied fetch: forwards the visitor's request to the target site, strips
// anything that would reveal or block the proxy, and rewrites the content so
// links and assets stay inside the proxy.

import { isAllowedTarget } from "./proxy-guard";
import { isAuthHost } from "./direct-hosts";
import { fromProxyPath, PROXY_PREFIX, decodeOrigin } from "./proxy-url";
import { rewriteCss, rewriteHtml, rewriteM3u8, rewriteMpd, rewritePage, rewriteScriptFile, rewriteUrl } from "./proxy-rewrite";
import { WORKER_SHIM, clientScript } from "./proxy-client-script";

const LIMIT = 45;
const hits = new Map<string, { n: number; t: number }>();

function limited(ip: string): boolean {
  const now = Date.now();
  const row = hits.get(ip);
  if (!row || now - row.t > 60_000) {
    hits.set(ip, { n: 1, t: now });
    return false;
  }
  row.n += 1;
  return row.n > LIMIT;
}

function rootDomain(host: string): string {
  const parts = host.split(".");
  if (parts.length <= 2) return host;
  const tld = parts[parts.length - 1] ?? "";
  const sld = parts[parts.length - 2] ?? "";
  return sld.length <= 3 && tld.length === 2 ? parts.slice(-3).join(".") : parts.slice(-2).join(".");
}

function cookiePrefix(host: string): string {
  let h = 5381;
  for (const c of rootDomain(host)) h = ((h << 5) + h + c.charCodeAt(0)) >>> 0;
  return `__p${h.toString(36)}_`;
}

function upstreamCookies(request: Request, prefix: string): string {
  const out: string[] = [];
  for (const part of (request.headers.get("cookie") ?? "").split(/;\s*/)) {
    if (part.startsWith(prefix)) out.push(part.slice(prefix.length));
  }
  return out.join("; ");
}

function isTubiHost(host: string): boolean {
  return host === "tubitv.com" || host.endsWith(".tubitv.com") ||
    host === "tubi.tv" || host.endsWith(".tubi.tv");
}

export function isBlooketHost(host: string): boolean {
  return host === "blooket.com" || host.endsWith(".blooket.com");
}

export function isCinejoyHost(host: string): boolean {
  return host === "cinejoy.pk" || host.endsWith(".cinejoy.pk") ||
    host === "cinejoy.to" || host.endsWith(".cinejoy.to");
}

/** FreeMediaHeckYeah wiki — VitePress SPA; soft rewrite only. */
export function isFmhyHost(host: string): boolean {
  return host === "fmhy.net" || host.endsWith(".fmhy.net") ||
    host === "fmhy.pages.dev" || host === "fmhy.xyz" || host.endsWith(".fmhy.xyz");
}

/** Sites that send X-Frame-Options: DENY / frame-ancestors none — never use direct iframe. */
export function refusesFraming(host: string): boolean {
  return isCinejoyHost(host) || isFmhyHost(host) ||
    host === "nepu.io" || host.endsWith(".nepu.io");
}

export function mimeTypeForPath(pathname: string): string | null {
  const path = pathname.toLowerCase().split("?")[0] ?? pathname.toLowerCase();
  const assetPath = path.replace(/\.(?:br|gz)$/i, "");
  if (/\.(?:m?js|cjs)$/.test(assetPath)) return "text/javascript; charset=utf-8";
  if (/\.css$/.test(assetPath)) return "text/css; charset=utf-8";
  if (/\.json$/.test(assetPath)) return "application/json; charset=utf-8";
  if (/\.wasm$/.test(assetPath)) return "application/wasm";
  if (/\.swf$/.test(assetPath)) return "application/x-shockwave-flash";
  if (/\.html?$/.test(assetPath)) return "text/html; charset=utf-8";
  if (/\.svg$/.test(assetPath)) return "image/svg+xml";
  if (/\.png$/.test(assetPath)) return "image/png";
  if (/\.jpe?g$/.test(assetPath)) return "image/jpeg";
  if (/\.gif$/.test(assetPath)) return "image/gif";
  if (/\.webp$/.test(assetPath)) return "image/webp";
  if (/\.avif$/.test(assetPath)) return "image/avif";
  if (/\.mp3$/.test(assetPath)) return "audio/mpeg";
  if (/\.ogg$/.test(assetPath)) return "audio/ogg";
  if (/\.wav$/.test(assetPath)) return "audio/wav";
  if (/\.mp4$/.test(assetPath)) return "video/mp4";
  if (/\.webm$/.test(assetPath)) return "video/webm";
  if (/\.woff2?$/.test(assetPath)) return "font/woff2";
  return null;
}

export function isUnityWebGLAsset(target: URL): boolean {
  const path = target.pathname.toLowerCase();
  return /(?:^|\/)[^/]+\.(?:loader|framework)\.js(?:\.br|\.gz)?$/.test(path);
}

export function isRuffleRuntimeAsset(target: URL): boolean {
  const path = target.pathname.toLowerCase();
  return /ruffle/i.test(path) && /\.(?:js|wasm)(?:\.br|\.gz)?$/.test(path);
}

export function isGameRuntimeAsset(target: URL): boolean {
  return isUnityWebGLAsset(target) || isRuffleRuntimeAsset(target);
}

export function isUnityWebGLPage(html: string): boolean {
  return /createUnityInstance|UnityLoader|unity-canvas|Unity WebGL Player|data-unity-webgl|\.(?:loader|framework)\.js/i.test(html);
}

export function isRufflePage(html: string): boolean {
  return /ruffle(?:\.js|\.wasm|-player)|<ruffle-player|RufflePlayer/i.test(html);
}

export function isCloudflareChallenge(headers: Headers, html: string): boolean {
  const mitigated = (headers.get("cf-mitigated") ?? "").toLowerCase();
  if (mitigated === "challenge" || mitigated.includes("challenge")) return true;
  if ((headers.get("server") ?? "").toLowerCase().includes("cloudflare") && /cf-chl-|challenge-platform|turnstile/i.test(html)) return true;
  return /<title>\s*just a moment|cf-chl-|challenge-platform\/|__cf_chl_|cf-turnstile|enable javascript and cookies to continue|checking your browser before accessing|attention required!\s*\|\s*cloudflare|verify you are human/i.test(html);
}

export function isCloudflareHardBlock(status: number, headers: Headers, html: string): boolean {
  if (status !== 403 && status !== 503) return false;
  if (/sorry,\s*you have been blocked|you are unable to access/i.test(html)) return true;
  if ((headers.get("cf-mitigated") ?? "").toLowerCase() === "challenge") return false;
  return /attention required!?\s*\|\s*cloudflare/i.test(html) && /been blocked/i.test(html);
}

function proxyBlockedPage(targetHref: string): string {
  const safe = targetHref.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
  return `<!doctype html><meta charset="utf-8"><title>Blocked upstream</title>
<body style="margin:0;font-family:system-ui,sans-serif;background:#14181b;color:#e8e6df;display:grid;place-items:center;min-height:100vh">
<div style="max-width:28rem;padding:1.5rem;text-align:center">
<p style="font-size:1rem;font-weight:600;margin:0 0 .5rem">Upstream blocked the proxy</p>
<p style="opacity:.75;font-size:.875rem;margin:0 0 1rem">This host refuses proxied requests and also forbids embedding (X-Frame-Options). Direct-frame cannot load it inside Deka. Try again later or another source.</p>
<p style="opacity:.5;font-size:.75rem;word-break:break-all">${safe}</p>
</div></body>`;
}

function directLoadHelperPage(targetHref: string): string {
  const safe = targetHref.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
  const jsUrl = JSON.stringify(targetHref);
  return `<!doctype html><meta charset="utf-8"><title>Direct frame</title>
<body style="margin:0;font-family:system-ui,sans-serif;background:#14181b;color:#e8e6df;display:grid;place-items:center;min-height:100vh">
<div style="max-width:28rem;padding:1.5rem;text-align:center">
<p style="font-size:1rem;font-weight:600;margin:0 0 .5rem">This site blocked the proxy</p>
<p style="opacity:.75;font-size:.875rem;margin:0 0 1rem">Cloudflare refused the proxied request. Loading it directly in this frame (still inside Deka — no real-browser tab). Auth pages use the same path.</p>
<p style="opacity:.5;font-size:.75rem;word-break:break-all">${safe}</p>
</div>
<script>
try {
  if (window.top) window.top.postMessage({ __px: 1, direct: ${jsUrl} }, location.origin);
} catch (e) {}
</script>
</body>`;
}

export function isChallengeAsset(target: URL): boolean {
  const h = target.hostname.toLowerCase();
  const path = target.pathname.toLowerCase();
  if (path.includes("/cdn-cgi/")) return true;
  if (h === "challenges.cloudflare.com" || h.endsWith(".challenges.cloudflare.com")) return true;
  if (h === "static.cloudflareinsights.com") return true;
  if (/cf-chl|turnstile|challenge-platform|__cf_chl/i.test(path)) return true;
  return false;
}

function mapSetCookie(sc: string, prefix: string, secure: boolean): string | null {
  const [pair = "", ...attrs] = sc.split(/;\s*/);
  const eq = pair.indexOf("=");
  if (eq < 1) return null;
  const name = pair.slice(0, eq).trim();
  const value = pair.slice(eq + 1);
  if (!name) return null;
  const sameSite = attrs.find((a) => /^samesite=/i.test(a));
  let out = `${prefix}${name}=${value}; Path=/; ${sameSite ?? "SameSite=Lax"}`;
  for (const a of attrs) {
    const l = a.toLowerCase();
    if (l.startsWith("max-age=") || l.startsWith("expires=")) out += `; ${a}`;
    else if (l === "httponly") out += "; HttpOnly";
    else if (l === "partitioned") out += "; Partitioned";
  }
  if (secure || /^samesite=none$/i.test(sameSite ?? "")) out += "; Secure";
  return out;
}

function errorPage(message: string, status: number): Response {
  const body = `<!doctype html><meta charset="utf-8"><title>Can't load this page</title>
<body style="font-family:system-ui,sans-serif;background:#14181b;color:#e8e6df;display:grid;place-items:center;min-height:100vh;margin:0">
<div style="max-width:28rem;padding:2rem;text-align:center"><h1 style="font-size:1.25rem;margin:0 0 .5rem">Can't load this page</h1>
<p style="opacity:.7;margin:0">${message}</p></div></body>`;
  return new Response(body, { status, headers: { "content-type": "text/html; charset=utf-8" } });
}

const COPY_HEADERS = [
  "content-type", "content-disposition", "content-range", "accept-ranges", "etag", "last-modified", "expires",
  "x-set-cookie", "access-control-expose-headers", "accept-ch", "critical-ch", "cf-mitigated", "cf-ray",
];

const DROP_HEADER =
  /^(host|cookie|origin|referer|connection|keep-alive|transfer-encoding|upgrade|te|trailer|content-length|accept-encoding|priority|forwarded|cdn-loop|true-client-ip|x-real-ip|x-forwarded-.*|proxy-.*|sec-fetch-.*|sec-websocket-.*|cf-.*|user-agent)$/i;

function realReferer(request: Request): string | null {
  const ref = request.headers.get("referer");
  if (!ref) return null;
  try {
    const r = new URL(ref);
    return fromProxyPath(r.pathname, r.search);
  } catch {
    return null;
  }
}

export async function handleProxy(request: Request): Promise<Response> {
  const url = new URL(request.url);

  const site = request.headers.get("sec-fetch-site");
  if (site && site !== "same-origin" && site !== "same-site") {
    return new Response("Forbidden", { status: 403 });
  }

  const ip =
    request.headers.get("cf-connecting-ip") ??
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    "unknown";
  const dest = request.headers.get("sec-fetch-dest") ?? "";
  const isPage = dest === "document" || dest === "iframe" || dest === "frame";
  if (isPage && limited(ip)) return new Response("Too many requests", { status: 429, headers: { "retry-after": "30" } });

  const rest = url.pathname.slice(PROXY_PREFIX.length);
  const slash = rest.indexOf("/");
  const encOrigin = slash < 0 ? rest : rest.slice(0, slash);
  const path = slash < 0 ? "/" : rest.slice(slash);

  let target: URL;
  try {
    target = new URL(path + url.search, decodeOrigin(encOrigin));
  } catch {
    return errorPage("That address isn't valid.", 400);
  }
  if (!isAllowedTarget(target, url.host)) return errorPage("That address can't be opened.", 403);

  const method = request.method.toUpperCase();
  const headers = new Headers();
  for (const [name, value] of request.headers) {
    if (!DROP_HEADER.test(name)) headers.set(name, value);
  }
  const visitorUserAgent = request.headers.get("user-agent");
  if (visitorUserAgent) headers.set("user-agent", visitorUserAgent);
  if (!headers.has("accept")) headers.set("accept", "*/*");
  if (!headers.has("accept-language")) headers.set("accept-language", "en-US,en;q=0.9");
  headers.set("referer", realReferer(request) ?? `${target.origin}/`);

  const prefix = cookiePrefix(target.hostname);
  const cookie = upstreamCookies(request, prefix);
  if (cookie) headers.set("cookie", cookie);

  let body: ArrayBuffer | null = null;
  if (method !== "GET" && method !== "HEAD") {
    body = await request.arrayBuffer();
    const ref = realReferer(request);
    headers.set("origin", ref ? new URL(ref).origin : target.origin);
  }

  let upstream: Response;
  try {
    upstream = await fetch(target.href, {
      method,
      headers,
      body,
      redirect: "manual",
      signal: AbortSignal.timeout(25_000),
    });
  } catch {
    return errorPage("The site didn't respond. It may be down or may block this kind of request.", 502);
  }

  const out = new Headers();
  for (const name of COPY_HEADERS) {
    const v = upstream.headers.get(name);
    if (v) out.set(name, v);
  }
  out.set("cache-control", "private, max-age=0, must-revalidate");
  out.set("referrer-policy", "same-origin");

  const setCookies =
    (upstream.headers as Headers & { getSetCookie?: () => string[] }).getSetCookie?.() ?? [];
  for (const sc of setCookies) {
    const mapped = mapSetCookie(sc, prefix, url.protocol === "https:");
    if (mapped) out.append("set-cookie", mapped);
  }

  if (upstream.status >= 300 && upstream.status < 400) {
    const loc = upstream.headers.get("location");
    if (loc) out.set("location", rewriteUrl(loc, target.href));
    return new Response(null, { status: upstream.status, headers: out });
  }

  const upstreamType = (upstream.headers.get("content-type") ?? "").toLowerCase();
  const fallbackType = mimeTypeForPath(target.pathname);
  const type = (!upstreamType || upstreamType === "application/octet-stream" || upstreamType === "binary/octet-stream")
    ? (fallbackType ?? upstreamType)
    : upstreamType;
  if (type && type !== upstreamType) out.set("content-type", type);
  const noBody = method === "HEAD" || upstream.status === 204 || upstream.status === 304;
  if (noBody) return new Response(null, { status: upstream.status, headers: out });

  if (isGameRuntimeAsset(target)) {
    return new Response(upstream.body, { status: upstream.status, headers: out });
  }

  if (isChallengeAsset(target)) {
    return new Response(upstream.body, { status: upstream.status, headers: out });
  }

  if (type.includes("text/html") || type.includes("application/xhtml")) {
    const text = await upstream.text();

    if (isCloudflareHardBlock(upstream.status, upstream.headers, text)) {
      out.set("content-type", "text/html; charset=utf-8");
      if (refusesFraming(target.hostname)) {
        return new Response(proxyBlockedPage(target.href), { status: 200, headers: out });
      }
      return new Response(directLoadHelperPage(target.href), { status: 200, headers: out });
    }

    if (isCloudflareChallenge(upstream.headers, text)) {
      out.set("content-type", upstream.headers.get("content-type") ?? "text/html; charset=utf-8");
      return new Response(rewriteHtml(text, target.href, ""), { status: upstream.status, headers: out });
    }

    out.set("content-type", "text/html; charset=utf-8");
    const cinejoy = isCinejoyHost(target.hostname);
    const fmhy = isFmhyHost(target.hostname);
    const tubi = isTubiHost(target.hostname);
    const blooket = isBlooketHost(target.hostname);
    const authHost = isAuthHost(target.hostname);
    const unityWebGL = isUnityWebGLPage(text);
    const rufflePage = isRufflePage(text);
    const html = target.hostname === "search.brave.com"
      ? rewriteHtml(text, target.href, "")
      : (unityWebGL || rufflePage)
        ? rewriteHtml(text, target.href, clientScript(prefix))
        : cinejoy || fmhy || tubi || blooket || authHost
          ? rewriteHtml(text, target.href, clientScript(prefix))
          : rewritePage(text, target.href, clientScript(prefix));
    return new Response(html, { status: upstream.status, headers: out });
  }
  if (type.includes("text/css")) {
    out.set("content-type", "text/css; charset=utf-8");
    return new Response(rewriteCss(await upstream.text(), target.href), { status: upstream.status, headers: out });
  }
  if ((dest === "worker" || dest === "sharedworker" || dest === "serviceworker") && /javascript|ecmascript/.test(type)) {
    out.set("content-type", "text/javascript; charset=utf-8");
    return new Response(WORKER_SHIM + "\n" + rewriteScriptFile(await upstream.text()), { status: upstream.status, headers: out });
  }
  if (dest === "script" && /javascript|ecmascript/.test(type)) {
    const ref = realReferer(request);
    let fromBraveSearch = target.hostname === "search.brave.com";
    let fromCinejoy = isCinejoyHost(target.hostname);
    let fromFmhy = isFmhyHost(target.hostname);
    let fromTubi = isTubiHost(target.hostname);
    let fromBlooket = isBlooketHost(target.hostname);
    if (ref) {
      try {
        const refHost = new URL(ref).hostname;
        fromBraveSearch ||= refHost === "search.brave.com";
        fromCinejoy ||= isCinejoyHost(refHost);
        fromFmhy ||= isFmhyHost(refHost);
        fromTubi ||= isTubiHost(refHost);
        fromBlooket ||= isBlooketHost(refHost);
      } catch { /* ignore */ }
    }
    let fromAuth = isAuthHost(target.hostname);
    let fromChallenge = isChallengeAsset(target);
    if (ref) {
      try {
        const refHost = new URL(ref).hostname;
        fromAuth ||= isAuthHost(refHost);
      } catch { /* ignore */ }
    }
    if (fromBraveSearch || fromCinejoy || fromFmhy || fromTubi || fromBlooket || fromAuth || fromChallenge) {
      return new Response(upstream.body, { status: upstream.status, headers: out });
    }
    return new Response(rewriteScriptFile(await upstream.text()), { status: upstream.status, headers: out });
  }
  if (type.includes("dash+xml") || target.pathname.toLowerCase().endsWith(".mpd")) {
    out.set("content-type", "application/dash+xml; charset=utf-8");
    return new Response(rewriteMpd(await upstream.text(), target.href), { status: upstream.status, headers: out });
  }
  if (type.includes("mpegurl")) {
    return new Response(rewriteM3u8(await upstream.text(), target.href), { status: upstream.status, headers: out });
  }

  return new Response(upstream.body, { status: upstream.status, headers: out });
}

export { fromProxyPath };
