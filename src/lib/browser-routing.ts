import { HOME_ENTRY } from "./proxy-url";

// A history entry is either "about:home", a real URL, or "proxy:<url>"
// (which forces the normal proxied page instead of the built-in players).
export const FORCE_PREFIX = "proxy:";

export type View =
  | { kind: "home" }
  | { kind: "page"; url: string }
  | { kind: "yt-home"; q: string }
  | { kind: "yt-video"; id: string }
  | { kind: "sc-home"; q: string }
  | { kind: "sc-track"; url: string };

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
]);
const SC_USER_TABS = new Set(["sets", "likes", "tracks", "albums", "following", "followers", "reposts", "popular-tracks"]);

export function entryUrl(entry: string): string {
  return entry.startsWith(FORCE_PREFIX) ? entry.slice(FORCE_PREFIX.length) : entry;
}

export function classify(entry: string): View {
  if (entry === HOME_ENTRY) return { kind: "home" };
  if (entry.startsWith(FORCE_PREFIX)) return { kind: "page", url: entry.slice(FORCE_PREFIX.length) };
  let u: URL;
  try {
    u = new URL(entry);
  } catch {
    return { kind: "home" };
  }
  const host = u.hostname.replace(/^(www|m|music)\./, "");
  const segs = u.pathname.split("/").filter(Boolean);

  if (host === "youtu.be" && segs[0]) return { kind: "yt-video", id: segs[0] };
  if (host === "youtube.com" || host === "youtube-nocookie.com") {
    const v = u.searchParams.get("v");
    if (segs[0] === "watch" && v) return { kind: "yt-video", id: v };
    if ((segs[0] === "shorts" || segs[0] === "embed" || segs[0] === "live") && segs[1]) {
      return { kind: "yt-video", id: segs[1] };
    }
    if (segs.length === 0 || segs[0] === "results") {
      return { kind: "yt-home", q: u.searchParams.get("search_query") ?? "" };
    }
    return { kind: "page", url: entry };
  }
  if (host === "soundcloud.com") {
    if (segs.length === 0) return { kind: "sc-home", q: "" };
    if (segs[0] === "search") return { kind: "sc-home", q: u.searchParams.get("q") ?? "" };
    if (segs.length === 2 && !SC_RESERVED.has(segs[0] ?? "") && !SC_USER_TABS.has(segs[1] ?? "")) {
      return { kind: "sc-track", url: `https://soundcloud.com/${segs[0]}/${segs[1]}` };
    }
  }
  return { kind: "page", url: entry };
}

export function displayAddress(entry: string): string {
  return entry === HOME_ENTRY ? "" : entryUrl(entry);
}
