import { HOME_ENTRY } from "./proxy-url";

// A history entry is either "about:home", a real URL, or "proxy:<url>"
// (which forces the normal proxied page instead of the built-in players).
export const FORCE_PREFIX = "proxy:";
/** Load this URL in the iframe without proxying (auth / CF hard-block recovery). */
export const DIRECT_PREFIX = "direct:";

/**
 * denisonisd.org (and similar nested-proxy portals) wrap destinations in
 * /algebra.html?url=... or /embed.html#... . Extract the real target so
 * Slipstream loads it natively instead of nesting a broken inner proxy.
 */
export function unwrapNestedProxy(raw: string): string {
  let href = raw;
  try {
    const u = new URL(raw);
    const host = u.hostname.replace(/^www\./, "");
    if (host.endsWith("denisonisd.org") && /\/algebra\.html$/i.test(u.pathname)) {
      const target = u.searchParams.get("url") || u.searchParams.get("u");
      if (target) {
        try {
          href = new URL(decodeURIComponent(target)).href;
        } catch {
          try {
            href = new URL(target).href;
          } catch {
            /* keep original */
          }
        }
      }
    }
    if (host.endsWith("denisonisd.org") && /\/embed\.html$/i.test(u.pathname) && u.hash.length > 1) {
      const frag = decodeURIComponent(u.hash.slice(1));
      try {
        href = new URL(frag).href;
      } catch {
        /* keep original */
      }
    }
  } catch {
    return raw;
  }
  return href === raw ? raw : href;
}

export const CHROME_STORE_ENTRY = "about:chrome-store";

export type View =
  | { kind: "home" }
  | { kind: "chrome-store" }
  | { kind: "page"; url: string }
  | { kind: "yt-home"; q: string }
  | { kind: "yt-video"; id: string }
  | { kind: "sc-home"; q: string }
  | { kind: "sc-track"; url: string }
  | { kind: "sc-playlist"; url: string }
  | { kind: "sc-artist"; url: string };

const SC_RESERVED = new Set([
  "search",
  "discover",
  "you",
  "stream",
  "upload",
  "feed",
  "charts",
  "pages",
  "settings",
  "messages",
  "notifications",
  "terms-of-use",
  "popular",
  "tags",
  "signin",
  "login",
  "about",
  "stations",
]);
const SC_USER_TABS = new Set(["sets", "likes", "tracks", "albums", "following", "followers", "reposts", "popular-tracks", "comments"]);

export function entryUrl(entry: string): string {
  if (entry.startsWith(FORCE_PREFIX)) return entry.slice(FORCE_PREFIX.length);
  if (entry.startsWith(DIRECT_PREFIX)) return entry.slice(DIRECT_PREFIX.length);
  return entry;
}

export function classify(entry: string): View {
  if (entry === HOME_ENTRY) return { kind: "home" };
  if (entry === CHROME_STORE_ENTRY) return { kind: "chrome-store" };
  if (entry.startsWith(DIRECT_PREFIX)) {
    return { kind: "page", url: entry.slice(DIRECT_PREFIX.length) };
  }
  if (entry.startsWith(FORCE_PREFIX)) {
    const forced = unwrapNestedProxy(entry.slice(FORCE_PREFIX.length));
    return { kind: "page", url: forced };
  }

  let href = unwrapNestedProxy(entry);
  try {
    const u = new URL(href);
    const host = u.hostname.replace(/^www\./, "");

    if (host === "youtube.com" || host === "m.youtube.com" || host === "youtu.be") {
      if (host === "youtu.be") {
        const id = u.pathname.replace(/^\//, "").split("/")[0] ?? "";
        if (id) return { kind: "yt-video", id };
      }
      const v = u.searchParams.get("v");
      if (v) return { kind: "yt-video", id: v };
      if (u.pathname.startsWith("/watch")) {
        const id = u.searchParams.get("v") ?? "";
        if (id) return { kind: "yt-video", id };
      }
      if (u.pathname.startsWith("/results")) return { kind: "yt-home", q: u.searchParams.get("search_query") ?? "" };
      return { kind: "yt-home", q: "" };
    }

    if (host === "soundcloud.com") {
      const segs = u.pathname.split("/").filter(Boolean);
      if (!segs.length) return { kind: "sc-home", q: "" };
      if (segs[0] === "search") return { kind: "sc-home", q: u.searchParams.get("q") ?? "" };
      if (segs.length >= 3 && segs[1] === "sets" && !SC_RESERVED.has(segs[0] ?? "")) {
        return { kind: "sc-playlist", url: `https://soundcloud.com/${segs[0]}/sets/${segs[2]}` };
      }
      if (segs.length === 2 && !SC_RESERVED.has(segs[0] ?? "") && !SC_USER_TABS.has(segs[1] ?? "")) {
        return { kind: "sc-track", url: `https://soundcloud.com/${segs[0]}/${segs[1]}` };
      }
      if (segs.length >= 1 && !SC_RESERVED.has(segs[0] ?? "")) {
        return { kind: "sc-artist", url: `https://soundcloud.com/${segs[0]}` };
      }
    }
  } catch {
    /* fall through */
  }
  return { kind: "page", url: href };
}

export function displayAddress(entry: string): string {
  return entry === HOME_ENTRY ? "" : entryUrl(entry);
}
