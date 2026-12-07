// Server-side proxy handler. Fetches pages on behalf of the visitor, strips
// anything that would reveal or block the proxy, and rewrites the content so
// every follow-up request also goes through /api/public/view/.
import { isAllowedTarget } from "./proxy-guard";
import { WORKER_SHIM, clientScript } from "./proxy-client-script";
import { rewriteCss, rewriteHtml, rewriteM3u8, rewriteMpd, rewritePage, rewriteScriptFile, rewriteUrl } from "./proxy-rewrite";
import { PROXY_PREFIX, decodeOrigin, fromProxyPath } from "./proxy-url";

// ---- simple per-visitor rate limit (best effort, per server instance) ----
// Only page loads count; a single page can pull in hundreds of files.
const hits = new Map<string, { n: number; reset: number }>();
const LIMIT = 240; // page loads per minute per visitor

function limited(ip: string): boolean {
  const now = Date.now();
  const rec = hits.get(ip);
  if (!rec || rec.reset < now) {
    hits.set(ip, { n: 1, reset: now + 60_000 });
    if (hits.size > 5000) {
      for (const [k, v] of hits) if (v.reset < now) hits.delete(k);
    }
    return false;
  }
  rec.n += 1;
  return rec.n > LIMIT;
}

// ---- cookies are kept per website, under prefixed names ----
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

/** Blooket's client bundle is sensitive to source rewriting; preserve it verbatim. */
export function isBlooketHost(host: string): boolean {
  return host === "blooket.com" || host.endsWith(".blooket.com");
}

/** Best-effort MIME fallback for game assets whose upstream server omits a useful type. */
export function mimeTypeForPath(pathname: string): string | null {
  const path = pathname.toLowerCase().split("?")[0] ?? pathname.toLowerCase();
  // Compression suffixes are transport/build details, not the underlying asset type.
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
  if (/\.m4a$/.test(assetPath)) return "audio/mp4";
  if (/\.mp4$/.test(assetPath)) return "video/mp4";
  if (/\.webm$/.test(assetPath)) return "video/webm";
  if (/\.woff2?$/.test(assetPath)) return assetPath.endsWith(".woff2") ? "font/woff2" : "font/woff";
  if (/\.ttf$/.test(assetPath)) return "font/ttf";
  if (/\.otf$/.test(assetPath)) return "font/otf";
  if (/\.bin$/.test(assetPath) || /\.data$/.test(assetPath)) return "application/octet-stream";
  return null;
}

/** Detect Unity WebGL runtime files that must not have JavaScript rewritten. */
export function isUnityWebGLAsset(target: URL): boolean {
  const path = target.pathname.toLowerCase();
  const inBuildDirectory = /(?:^|\/)build\//.test(path) || /(?:^|\/)unityweb\//.test(path);
  if (/(?:^|\/)[^/]+\.(?:loader|framework)\.js(?:\.br|\.gz)?$/.test(path)) return true;
  return inBuildDirectory && /\.(?:wasm|data|symbols\.json|worker\.js)(?:\.br|\.gz)?$/.test(path);
}

/** Detect Ruffle runtime assets; rewriting its loader can break WASM/Flash startup. */
export function isRuffleRuntimeAsset(target: URL): boolean {
  const path = target.pathname.toLowerCase();
  return /(?:^|\/)ruffle(?:[-_.][^/]*)?\.js$/.test(path) ||
    /(?:^|\/)ruffle(?:[-_.][^/]*)?\.wasm(?:\.br|\.gz)?$/.test(path) ||
    /(?:^|\/)ruffle(?:[-_.][^/]*)?\.worker\.js$/.test(path) ||
    /\.swf(?:\.br|\.gz)?$/.test(path);
}

/** Keep game runtime binaries and sensitive loaders byte-for-byte intact. */
export function isGameRuntimeAsset(target: URL): boolean {
  return isUnityWebGLAsset(target) || isRuffleRuntimeAsset(target) ||
    /\.wasm(?:\.br|\.gz)?$/i.test(target.pathname);
}

/** Unity pages need URL rewriting, but their inline loader code must stay intact. */
export function isUnityWebGLPage(html: string): boolean {
  return /createUnityInstance|UnityLoader|unity-canvas|Unity WebGL Player|data-unity-webgl|\.(?:loader|framework)\.js/i.test(html);
}

/** Detect Ruffle embed markup so its runtime can be preserved during HTML rewriting. */
export function isRufflePage(html: string): boolean {
  return /ruffle(?:\.js|\.wasm|-player)|<ruffle-player|RufflePlayer/i.test(html);
}

/** Detect Cloudflare's own challenge response so its HTML isn't altered by our page shims. */
export function isCloudflareChallenge(headers: Headers, html: string): boolean {
  if ((headers.get("cf-mitigated") ?? "").toLowerCase() === "challenge") return true;
  return /<title>\s*just a moment|cf-chl-|challenge-platform\/|__cf_chl_|enable javascript and cookies to continue|checking your browser before accessing|attention required!\s*\|\s*cloudflare/i.test(html);
}

function mapSetCookie(sc: string, prefix: string, secure: boolean): string | null {
  const [pair = "", ...attrs] = sc.split(/;\s*/);
  const eq = pair.indexOf("=");
  if (eq < 1) return null;
  const sameSite = attrs.find((a) => /^samesite=/i.test(a));
  let out = `${prefix}${pair.slice(0, eq)}=${pair.slice(eq + 1)}; Path=/; ${sameSite ?? "SameSite=Lax"}`;
  for (const a of attrs) {
    const l = a.toLowerCase();
    if (l.startsWith("max-age=") || l.startsWith("expires=")) out += `; ${a}`;
    else if (l === "httponly") out += "; HttpOnly";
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
  "content-type",
  "content-disposition",
  "content-range",
  "accept-ranges",
  "etag",
  "last-modified",
  "expires",
  // Some APIs deliberately return a cookie in a readable header instead of Set-Cookie.
  "x-set-cookie",
  "access-control-expose-headers",
  // Cloudflare uses these to request browser client hints on its normal challenge retry.
  "accept-ch",
  "critical-ch",
  "cf-mitigated",
  "cf-ray",
];

// Keep Sec-CH-UA client hints: Cloudflare matches them with the visitor's User-Agent.
// Fetch metadata and WebSocket handshake headers still describe our proxy, not the target.
const DROP_HEADER =
  /^(host|cookie|origin|referer|connection|keep-alive|transfer-encoding|upgrade|te|trailer|content-length|accept-encoding|priority|forwarded|cdn-loop|true-client-ip|x-real-ip|x-forwarded-.*|proxy-.*|sec-fetch-.*|sec-websocket-.*|cf-.*|user-agent)$/i;

/** The real address of the proxied page that made this request, if any. */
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

  // Only the site's own pages may use the proxy (blocks hotlinking and direct visits).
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
  // Pass the page's own headers along (API keys, client ids, etc.) minus
  // anything that would reveal the visitor or this site.
  const headers = new Headers();
  for (const [name, value] of request.headers) {
    if (!DROP_HEADER.test(name)) headers.set(name, value);
  }
  // Forward the real browser User-Agent when available. Don't invent a stale
  // Chrome version when it's absent: that can conflict with forwarded Sec-CH-UA
  // client hints. A server-side proxy still cannot reproduce browser network signals.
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

  // Game runtime assets must not pass through generic script rewriting. Preserve
  // Unity/Ruffle loaders and binary resources so their runtime code stays intact.
  if (isGameRuntimeAsset(target)) {
    const path = target.pathname.toLowerCase();
    if (/\.wasm(?:\.br|\.gz)?$/.test(path)) out.set("content-type", "application/wasm");
    else if (/\.swf(?:\.br|\.gz)?$/.test(path)) out.set("content-type", "application/x-shockwave-flash");
    else if (/\.(?:loader|framework|worker)\.js(?:\.br|\.gz)?$/.test(path) && !/javascript|ecmascript/.test(type)) {
      out.set("content-type", "text/javascript; charset=utf-8");
    } else if (/\.symbols\.json(?:\.br|\.gz)?$/.test(path) && !type.includes("json")) {
      out.set("content-type", "application/json; charset=utf-8");
    } else if (!upstream.headers.get("content-type")) {
      out.set("content-type", "application/octet-stream");
    }
    return new Response(upstream.body, { status: upstream.status, headers: out });
  }

  if (type.includes("text/html") || type.includes("application/xhtml")) {
    const text = await upstream.text();

    // Cloudflare challenge pages need their original scripts and markup to run.
    // Don't inject our navigation/network shim or rewrite their HTML; this can
    // preserve a legitimate challenge flow, but cannot make a proxy pass it.
    if (isCloudflareChallenge(upstream.headers, text)) {
      out.set("content-type", upstream.headers.get("content-type") ?? "text/html; charset=utf-8");
      return new Response(text, { status: upstream.status, headers: out });
    }

    out.set("content-type", "text/html; charset=utf-8");
    // Brave Search is a complex SPA; rewriting its own location references can
    // break startup. Keep URL/asset rewriting and the proxy helper, but leave
    // its inline JavaScript unchanged.
    const cinejoy = target.hostname === "cinejoy.pk" || target.hostname.endsWith(".cinejoy.pk");
    const tubi = isTubiHost(target.hostname);
    const blooket = isBlooketHost(target.hostname);
    const unityWebGL = isUnityWebGLPage(text);
    const rufflePage = isRufflePage(text);
    const html = target.hostname === "search.brave.com"
      // Brave's app conflicts with the injected global navigation/network shim.
      // Keep static URL/asset rewriting, but don't patch its runtime while testing stability.
      ? rewriteHtml(text, target.href, "")
      // Unity loaders are sensitive to inline-script rewriting. Rewrite asset URLs
      // and inject network routing, but leave the page's runtime source untouched.
      : (unityWebGL || rufflePage)
        ? rewriteHtml(text, target.href, clientScript(prefix))
        // These apps are sensitive to source rewriting; keep their code intact.
        : cinejoy || tubi || blooket
          ? rewriteHtml(text, target.href, clientScript(prefix))
          : rewritePage(text, target.href, clientScript(prefix));
    return new Response(html, { status: upstream.status, headers: out });
  }
  if (type.includes("text/css")) {
    out.set("content-type", "text/css; charset=utf-8");
    return new Response(rewriteCss(await upstream.text(), target.href), {
      status: upstream.status,
      headers: out,
    });
  }
  if (/^(serviceworker|worker|sharedworker)$/.test(dest) && /javascript|ecmascript/.test(type)) {
    out.set("content-type", "text/javascript; charset=utf-8");
    return new Response(WORKER_SHIM + "\n" + rewriteScriptFile(await upstream.text()), {
      status: upstream.status,
      headers: out,
    });
  }
  if (dest === "script" && /javascript|ecmascript/.test(type)) {
    // Module scripts are fetched in CORS mode and use strict MIME checks. Keep
    // their source bytes unchanged so import/export syntax and relative imports
    // are not corrupted by classic-script rewriting.
    if (request.headers.get("sec-fetch-mode") === "cors") {
      return new Response(upstream.body, { status: upstream.status, headers: out });
    }
    // Don't transform scripts used by Brave Search: its app bundles can depend
    // on exact browser semantics and may crash if location references change.
    const ref = realReferer(request);
    let fromBraveSearch = target.hostname === "search.brave.com";
    let fromCinejoy = target.hostname === "cinejoy.pk" || target.hostname.endsWith(".cinejoy.pk");
    let fromTubi = isTubiHost(target.hostname);
    let fromBlooket = isBlooketHost(target.hostname);
    if (ref) {
      try {
        const refHost = new URL(ref).hostname;
        fromBraveSearch ||= refHost === "search.brave.com";
        fromCinejoy ||= refHost === "cinejoy.pk" || refHost.endsWith(".cinejoy.pk");
        fromTubi ||= isTubiHost(refHost);
        fromBlooket ||= isBlooketHost(refHost);
      } catch { /* ignore */ }
    }
    if (fromBraveSearch || fromCinejoy || fromTubi || fromBlooket) {
      return new Response(upstream.body, { status: upstream.status, headers: out });
    }
    return new Response(rewriteScriptFile(await upstream.text()), {
      status: upstream.status,
      headers: out,
    });
  }
  if (type.includes("dash+xml") || target.pathname.toLowerCase().endsWith(".mpd")) {
    out.set("content-type", "application/dash+xml; charset=utf-8");
    return new Response(rewriteMpd(await upstream.text(), target.href), {
      status: upstream.status,
      headers: out,
    });
  }
  if (type.includes("mpegurl")) {
    return new Response(rewriteM3u8(await upstream.text(), target.href), {
      status: upstream.status,
      headers: out,
    });
  }

  // Everything else (images, video, audio, scripts, fonts, JSON, WASM data) streams
  // straight through. Do not copy Content-Length: fetch may transparently decompress
  // an upstream response, making its original length incorrect for the returned body.
  return new Response(upstream.body, { status: upstream.status, headers: out });
}

export { fromProxyPath };
