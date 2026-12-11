// Server-side lookups for the YouTube and SoundCloud players.
// They return plain stream addresses; the browser plays them through the proxy.

export interface TrackSummary {
  id: string;
  title: string;
  author: string;
  duration: string;
  thumb: string;
  url: string;
}

export interface PlaylistSummary {
  id: string;
  title: string;
  author: string;
  trackCount: number;
  thumb: string;
  url: string;
  description?: string;
}

export interface ArtistSummary {
  id: string;
  username: string;
  displayName: string;
  followers: number;
  trackCount: number;
  avatar: string;
  url: string;
  description?: string;
}

function fmtDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.round(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = String(s % 60).padStart(2, "0");
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${sec}` : `${m}:${sec}`;
}

// ---------------- YouTube ----------------

const YT_PLAYER_UA =
  "com.google.android.apps.youtube.vr.oculus/1.60.19 (Linux; U; Android 12L; eureka-user Build/SQ3A.220605.009.A1) gzip";

export async function youtubeSearch(q: string): Promise<TrackSummary[]> {
  const res = await fetch("https://www.youtube.com/youtubei/v1/search?prettyPrint=false", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      context: { client: { clientName: "WEB", clientVersion: "2.20240501.00.00", hl: "en" } },
      query: q,
      params: "EgIQAQ==",
    }),
    signal: AbortSignal.timeout(12_000),
  });
  if (!res.ok) throw new Error("search failed");
  const data = (await res.json()) as any;
  const sections =
    data?.contents?.twoColumnSearchResultsRenderer?.primaryContents?.sectionListRenderer?.contents ?? [];
  const out: TrackSummary[] = [];
  for (const section of sections) {
    for (const item of section?.itemSectionRenderer?.contents ?? []) {
      const v = item?.videoRenderer;
      if (!v?.videoId) continue;
      out.push({
        id: v.videoId,
        title: v.title?.runs?.[0]?.text ?? "Untitled",
        author: v.ownerText?.runs?.[0]?.text ?? "",
        duration: v.lengthText?.simpleText ?? "LIVE",
        thumb: `https://i.ytimg.com/vi/${v.videoId}/mqdefault.jpg`,
        url: `https://www.youtube.com/watch?v=${v.videoId}`,
      });
    }
  }
  return out.slice(0, 24);
}

export async function youtubeStream(id: string) {
  const res = await fetch("https://www.youtube.com/youtubei/v1/player?prettyPrint=false", {
    method: "POST",
    headers: { "content-type": "application/json", "user-agent": YT_PLAYER_UA },
    body: JSON.stringify({
      context: { client: { clientName: "ANDROID_VR", clientVersion: "1.60.19", hl: "en" } },
      videoId: id,
      contentCheckOk: true,
      racyCheckOk: true,
    }),
    signal: AbortSignal.timeout(12_000),
  });
  if (!res.ok) throw new Error("player failed");
  const data = (await res.json()) as any;
  if (data?.playabilityStatus?.status !== "OK") {
    throw new Error(data?.playabilityStatus?.reason ?? "This video can't be played here.");
  }
  const formats: any[] = (data?.streamingData?.formats ?? []).filter((f: any) => f.url);
  formats.sort((a, b) => (b.height ?? 0) - (a.height ?? 0));
  const best = formats[0];
  if (!best) throw new Error("No playable stream was found.");
  return {
    title: data?.videoDetails?.title ?? "Video",
    author: data?.videoDetails?.author ?? "",
    url: best.url as string,
  };
}

// ---------------- SoundCloud ----------------

let scClient: { id: string; at: number } | null = null;

async function scClientId(force = false): Promise<string> {
  if (!force && scClient && Date.now() - scClient.at < 6 * 3600_000) return scClient.id;
  const home = await (await fetch("https://soundcloud.com/", { signal: AbortSignal.timeout(12_000) })).text();
  const scripts = [...home.matchAll(/<script[^>]+src="(https:\/\/a-v2\.sndcdn\.com\/assets\/[^"]+\.js)"/g)]
    .map((m) => m[1] ?? "")
    .filter(Boolean)
    .reverse();
  for (const src of scripts) {
    try {
      const js = await (await fetch(src, { signal: AbortSignal.timeout(10_000) })).text();
      const found = /client_id\s*[:=]\s*"([a-zA-Z0-9]{32})"/.exec(js);
      if (found?.[1]) {
        scClient = { id: found[1], at: Date.now() };
        return found[1];
      }
    } catch {
      /* try the next script */
    }
  }
  throw new Error("SoundCloud isn't reachable right now.");
}

async function scGet(path: string, params: Record<string, string>): Promise<any> {
  for (const force of [false, true]) {
    const id = await scClientId(force);
    const qs = new URLSearchParams({ ...params, client_id: id });
    const res = await fetch(`https://api-v2.soundcloud.com${path}?${qs}`, {
      signal: AbortSignal.timeout(12_000),
    });
    if (res.ok) return res.json();
    if (res.status !== 401 && res.status !== 403) throw new Error("SoundCloud lookup failed.");
  }
  throw new Error("SoundCloud lookup failed.");
}

function scSummary(t: any): TrackSummary {
  return {
    id: String(t.id),
    title: t.title ?? "Untitled",
    author: t.user?.username ?? "",
    duration: fmtDuration((t.duration ?? 0) / 1000),
    thumb: (t.artwork_url ?? t.user?.avatar_url ?? "").replace("-large", "-t300x300"),
    url: t.permalink_url,
  };
}

export async function soundcloudSearch(q: string): Promise<TrackSummary[]> {
  const data = await scGet("/search/tracks", { q, limit: "24" });
  return (data.collection ?? []).filter((t: any) => t.permalink_url).map(scSummary);
}

export async function soundcloudStream(trackUrl: string) {
  const track = await scGet("/resolve", { url: trackUrl });
  if (track.kind !== "track") throw new Error("That link isn't a single track.");
  const transcodings: any[] = (track.media?.transcodings ?? []).filter((t: any) => !t.snipped);
  const rank = (t: any) => {
    const p = t.format?.protocol ?? "";
    const m = t.format?.mime_type ?? "";
    if (p === "progressive") return 0;
    if (p === "hls" && m.includes("mpeg")) return 1;
    if (p === "hls" && m.includes("mp4")) return 2;
    if (p === "hls") return 3;
    return 9;
  };
  const pick = [...transcodings].sort((a, b) => rank(a) - rank(b)).filter((t) => rank(t) < 9);
  if (!pick.length) throw new Error("This track can't be streamed here.");
  const auth = track.track_authorization ? { track_authorization: track.track_authorization } : {};
  for (const t of pick) {
    try {
      const info = await scGet(new URL(t.url).pathname.replace(/^\/?/, "/"), auth);
      if (info?.url) {
        return { ...scSummary(track), stream: info.url as string, hls: t.format?.protocol === "hls" };
      }
    } catch {
      /* try the next format */
    }
  }
  throw new Error("This track can't be streamed here.");
}

export async function soundcloudPlaylist(playlistUrl: string) {
  const pl = await scGet("/resolve", { url: playlistUrl });
  if (pl.kind !== "playlist" && pl.kind !== "system-playlist") {
    throw new Error("That link isn't a playlist.");
  }
  const tracks: TrackSummary[] = (pl.tracks ?? []).filter((t: any) => t && t.permalink_url).map(scSummary);
  if (tracks.length === 0 && pl.id) {
    try {
      const full = await scGet(`/playlists/${pl.id}`, {});
      for (const t of full.tracks ?? []) {
        if (t?.permalink_url) tracks.push(scSummary(t));
      }
    } catch {
      /* keep empty */
    }
  }
  return {
    id: String(pl.id),
    title: pl.title ?? "Playlist",
    author: pl.user?.username ?? "",
    trackCount: pl.track_count ?? tracks.length,
    thumb: (pl.artwork_url ?? pl.user?.avatar_url ?? "").replace("-large", "-t300x300"),
    url: pl.permalink_url ?? playlistUrl,
    description: pl.description ?? "",
    tracks,
  };
}

export async function soundcloudArtist(artistUrl: string) {
  const user = await scGet("/resolve", { url: artistUrl });
  if (user.kind !== "user") throw new Error("That link isn't an artist profile.");
  const tracksData = await scGet(`/users/${user.id}/tracks`, { limit: "24" });
  const playlistsData = await scGet(`/users/${user.id}/playlists`, { limit: "12" }).catch(() => ({ collection: [] }));
  const tracks: TrackSummary[] = (tracksData.collection ?? []).filter((t: any) => t.permalink_url).map(scSummary);
  const playlists: PlaylistSummary[] = (playlistsData.collection ?? [])
    .filter((p: any) => p.permalink_url)
    .map((p: any) => ({
      id: String(p.id),
      title: p.title ?? "Playlist",
      author: p.user?.username ?? user.username ?? "",
      trackCount: p.track_count ?? 0,
      thumb: (p.artwork_url ?? user.avatar_url ?? "").replace("-large", "-t300x300"),
      url: p.permalink_url,
      description: p.description ?? "",
    }));
  return {
    id: String(user.id),
    username: user.username ?? "",
    displayName: user.full_name || user.username || "Artist",
    followers: user.followers_count ?? 0,
    trackCount: user.track_count ?? tracks.length,
    avatar: (user.avatar_url ?? "").replace("-large", "-t300x300"),
    url: user.permalink_url ?? artistUrl,
    description: user.description ?? "",
    tracks,
    playlists,
  };
}

export async function soundcloudSearchPlaylists(q: string): Promise<PlaylistSummary[]> {
  const data = await scGet("/search/playlists", { q, limit: "12" });
  return (data.collection ?? [])
    .filter((p: any) => p.permalink_url)
    .map((p: any) => ({
      id: String(p.id),
      title: p.title ?? "Playlist",
      author: p.user?.username ?? "",
      trackCount: p.track_count ?? 0,
      thumb: (p.artwork_url ?? p.user?.avatar_url ?? "").replace("-large", "-t300x300"),
      url: p.permalink_url,
      description: p.description ?? "",
    }));
}
