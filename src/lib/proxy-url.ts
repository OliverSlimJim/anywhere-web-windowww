// Shared (browser + server) helpers for the built-in proxy.
// A proxied address looks like /api/public/view/<encoded origin>/<path>?<query>
// so relative links inside a page keep resolving naturally, and the real
// site name is never shown in plain text in requests.

export const PROXY_PREFIX = "/api/public/view/";

function b64e(s: string): string {
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function b64d(s: string): string {
  let t = s.replace(/-/g, "+").replace(/_/g, "/");
  while (t.length % 4) t += "=";
  return atob(t);
}

export function encodeOrigin(origin: string): string {
  return b64e(origin);
}

export function decodeOrigin(enc: string): string {
  return b64d(enc);
}

/** Absolute http(s) URL -> path on this site that loads it through the proxy. */
export function toProxyUrl(url: string): string {
  const u = new URL(url);
  return PROXY_PREFIX + encodeOrigin(u.origin) + u.pathname + u.search + u.hash;
}

/** Inverse of toProxyUrl for a path (+ search). Returns null if it is not a proxy path. */
export function fromProxyPath(pathname: string, search = ""): string | null {
  if (!pathname.startsWith(PROXY_PREFIX)) return null;
  const rest = pathname.slice(PROXY_PREFIX.length);
  const slash = rest.indexOf("/");
  const enc = slash < 0 ? rest : rest.slice(0, slash);
  const path = slash < 0 ? "/" : rest.slice(slash);
  try {
    return decodeOrigin(enc) + path + search;
  } catch {
    return null;
  }
}

export type Engine = "brave" | "bing";

export const ENGINES: Record<Engine, { label: string; url: (q: string) => string }> = {
  brave: {
    label: "Brave Search",
    url: (q) => `https://search.brave.com/search?q=${encodeURIComponent(q)}`,
  },
  bing: {
    label: "Bing",
    url: (q) => `https://www.bing.com/search?q=${encodeURIComponent(q)}`,
  },
};

export const HOME_ENTRY = "about:home";

/** Turns whatever the visitor typed into a real URL (or a search URL). */
export function resolveInput(raw: string, engine: Engine = "brave"): string {
  const text = raw.trim();
  if (!text) return HOME_ENTRY;
  if (/^https?:\/\//i.test(text)) {
    try {
      return new URL(text).href;
    } catch {
      return ENGINES[engine].url(text);
    }
  }
  if (!/\s/.test(text) && /^[^\s/?#]+\.[a-z]{2,}(:\d+)?([/?#]\S*)?$/i.test(text)) {
    try {
      return new URL(`https://${text}`).href;
    } catch {
      /* fall through to search */
    }
  }
  return ENGINES[engine].url(text);
}
