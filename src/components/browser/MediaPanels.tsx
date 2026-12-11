import { useEffect, useRef, useState, type FormEvent } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Disc3, Loader2, Music2, Play, Search, TriangleAlert, UserRound, ListMusic } from "lucide-react";

import { scArtist, scPlaylist, scSearch, scSearchPlaylists, scStream, ytSearch, ytStream } from "@/lib/media.functions";
import { toProxyUrl } from "@/lib/proxy-url";

interface Item {
  id: string;
  title: string;
  author: string;
  duration: string;
  thumb: string;
  url: string;
}

interface PlaylistItem {
  id: string;
  title: string;
  author: string;
  trackCount: number;
  thumb: string;
  url: string;
  description?: string;
}

const proxied = (u: string) => (u ? toProxyUrl(u) : "");

function SearchBox({ initial, placeholder, onSearch }: { initial: string; placeholder: string; onSearch: (q: string) => void }) {
  const [q, setQ] = useState(initial);
  useEffect(() => setQ(initial), [initial]);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (q.trim()) onSearch(q.trim());
  };
  return (
    <form onSubmit={submit} className="address-field h-11 w-full max-w-2xl flex-none font-sans text-sm">
      <Search className="h-4 w-4 text-muted-foreground" />
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={placeholder} className="flex-1 bg-transparent outline-none placeholder:text-muted-foreground" />
    </form>
  );
}

function Results({ items, onOpen, square }: { items: Item[]; onOpen: (url: string) => void; square?: boolean }) {
  return (
    <div className="grid w-full max-w-5xl grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {items.map((it) => (
        <button key={it.id} type="button" className="result-card" onClick={() => onOpen(it.url)}>
          <div className={`relative shrink-0 overflow-hidden rounded-lg bg-muted ${square ? "h-20 w-20" : "h-20 w-36"}`}>
            {it.thumb ? <img src={proxied(it.thumb)} alt="" loading="lazy" className="h-full w-full object-cover" /> : <Music2 className="m-auto h-full w-6 text-muted-foreground" />}
            <span className="absolute bottom-1 right-1 rounded bg-chrome/85 px-1 font-mono text-[10px] text-foreground">{it.duration}</span>
          </div>
          <div className="min-w-0 py-0.5">
            <p className="line-clamp-2 text-sm font-medium text-foreground">{it.title}</p>
            <p className="mt-1 truncate text-xs text-muted-foreground">{it.author}</p>
          </div>
        </button>
      ))}
    </div>
  );
}

function PlaylistGrid({ items, onOpen }: { items: PlaylistItem[]; onOpen: (url: string) => void }) {
  return (
    <div className="grid w-full max-w-5xl grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {items.map((pl) => (
        <button key={pl.id} type="button" className="result-card" onClick={() => onOpen(pl.url)}>
          <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-lg bg-muted">
            {pl.thumb ? <img src={proxied(pl.thumb)} alt="" loading="lazy" className="h-full w-full object-cover" /> : <ListMusic className="m-auto h-full w-6 text-muted-foreground" />}
          </div>
          <div className="min-w-0 py-0.5">
            <p className="line-clamp-2 text-sm font-medium text-foreground">{pl.title}</p>
            <p className="mt-1 truncate text-xs text-muted-foreground">{pl.author} · {pl.trackCount} tracks</p>
          </div>
        </button>
      ))}
    </div>
  );
}

function Notice({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-2 rounded-xl border bg-secondary/50 px-4 py-3 text-sm text-muted-foreground">
      <TriangleAlert className="h-4 w-4 text-primary" />
      {children}
    </div>
  );
}

function useSearch(fn: (args: { data: { q: string } }) => Promise<any>, q: string) {
  const [state, setState] = useState<{ loading: boolean; items: Item[]; error: string }>({ loading: false, items: [], error: "" });
  useEffect(() => {
    if (!q) return;
    let live = true;
    setState({ loading: true, items: [], error: "" });
    fn({ data: { q } })
      .then((r) => live && setState({ loading: false, items: r.ok ? r.results : [], error: r.ok ? "" : r.error }))
      .catch(() => live && setState({ loading: false, items: [], error: "Search isn't available right now." }));
    return () => { live = false; };
  }, [q, fn]);
  return state;
}

interface PanelProps {
  query: string;
  onOpen: (url: string) => void;
  onFallback: (url: string) => void;
}

export function YouTubePanel({ videoId, query, onOpen, onFallback }: PanelProps & { videoId?: string }) {
  const search = useServerFn(ytSearch);
  const stream = useServerFn(ytStream);
  const [q, setQ] = useState(query || "");
  const [video, setVideo] = useState<{ loading: boolean; url?: string; title?: string; author?: string; error?: string }>({ loading: false });
  const [embed, setEmbed] = useState(false);
  useEffect(() => setQ(query || ""), [query]);
  const results = useSearch(search, q || (videoId ? "" : "trending music"));

  useEffect(() => {
    if (!videoId) return;
    let live = true;
    setEmbed(false);
    setVideo({ loading: true });
    stream({ data: { id: videoId } })
      .then((r) => {
        if (!live) return;
        if (r.ok) setVideo({ loading: false, url: r.url, title: r.title, author: r.author });
        else { setVideo({ loading: false, error: r.error }); setEmbed(true); }
      })
      .catch(() => { if (live) { setVideo({ loading: false, error: "This video can't be played here." }); setEmbed(true); } });
    return () => { live = false; };
  }, [videoId, stream]);

  return (
    <div className="home-surface flex h-full flex-col items-center gap-6 overflow-y-auto px-4 py-8">
      {videoId && (
        <div className="w-full max-w-5xl">
          <div className="aspect-video w-full overflow-hidden rounded-2xl border bg-chrome shadow-[0_0_40px_oklch(0.5_0.15_25/0.15)]">
            {embed ? (
              <iframe src={`https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1`} className="h-full w-full" allow="autoplay; fullscreen; encrypted-media" allowFullScreen title="Video" />
            ) : video.url ? (
              <video key={video.url} src={proxied(video.url)} controls autoPlay className="h-full w-full" />
            ) : (
              <div className="flex h-full items-center justify-center text-muted-foreground">{video.loading ? <Loader2 className="h-6 w-6 animate-spin" /> : <Play className="h-8 w-8" />}</div>
            )}
          </div>
          {video.title && (<div className="mt-3"><h2 className="font-display text-xl font-bold text-foreground">{video.title}</h2><p className="text-sm text-muted-foreground">{video.author}</p></div>)}
          {video.error && !embed && (
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <Notice>{video.error}</Notice>
              <button type="button" className="quick-tile flex-row px-3 py-2" onClick={() => setEmbed(true)}>Try the embedded player</button>
              <button type="button" className="quick-tile flex-row px-3 py-2" onClick={() => onFallback(`https://www.youtube.com/watch?v=${videoId}`)}>Open the normal page</button>
            </div>
          )}
        </div>
      )}
      <SearchBox initial={q} placeholder="Search YouTube" onSearch={(s) => onOpen(`https://www.youtube.com/results?search_query=${encodeURIComponent(s)}`)} />
      {results.loading && <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />}
      {results.error && <Notice>{results.error}</Notice>}
      <Results items={results.items} onOpen={onOpen} />
    </div>
  );
}

export function SoundCloudPanel({ trackUrl, playlistUrl, artistUrl, query, onOpen, onFallback }: PanelProps & { trackUrl?: string; playlistUrl?: string; artistUrl?: string }) {
  const search = useServerFn(scSearch);
  const searchPlaylists = useServerFn(scSearchPlaylists);
  const stream = useServerFn(scStream);
  const loadPlaylist = useServerFn(scPlaylist);
  const loadArtist = useServerFn(scArtist);
  const [q, setQ] = useState(query || "");
  const [mode, setMode] = useState<"tracks" | "playlists">("tracks");
  const [track, setTrack] = useState<{ loading: boolean; data?: Item & { stream: string; hls?: boolean }; error?: string }>({ loading: false });
  const [playlist, setPlaylist] = useState<{ loading: boolean; data?: PlaylistItem & { tracks: Item[]; description?: string }; error?: string }>({ loading: false });
  const [artist, setArtist] = useState<{ loading: boolean; data?: { id: string; username: string; displayName: string; followers: number; trackCount: number; avatar: string; url: string; description?: string; tracks: Item[]; playlists: PlaylistItem[] }; error?: string }>({ loading: false });
  const [playlistItems, setPlaylistItems] = useState<PlaylistItem[]>([]);
  const [playlistLoading, setPlaylistLoading] = useState(false);

  useEffect(() => setQ(query || ""), [query]);
  const results = useSearch(search, q || (trackUrl || playlistUrl || artistUrl ? "" : "electronic"));

  useEffect(() => {
    if (!q || mode !== "playlists") return;
    let live = true;
    setPlaylistLoading(true);
    searchPlaylists({ data: { q } })
      .then((r) => { if (!live) return; setPlaylistItems(r.ok ? r.results : []); setPlaylistLoading(false); })
      .catch(() => { if (live) { setPlaylistItems([]); setPlaylistLoading(false); } });
    return () => { live = false; };
  }, [q, mode, searchPlaylists]);

  useEffect(() => {
    if (!trackUrl) return;
    let live = true;
    setTrack({ loading: true });
    stream({ data: { url: trackUrl } })
      .then((r) => live && setTrack(r.ok ? { loading: false, data: r as Item & { stream: string; hls?: boolean } } : { loading: false, error: r.error }))
      .catch(() => live && setTrack({ loading: false, error: "This track can't be played here." }));
    return () => { live = false; };
  }, [trackUrl, stream]);

  useEffect(() => {
    if (!playlistUrl) return;
    let live = true;
    setPlaylist({ loading: true });
    loadPlaylist({ data: { url: playlistUrl } })
      .then((r) => live && setPlaylist(r.ok ? { loading: false, data: r as any } : { loading: false, error: r.error }))
      .catch(() => live && setPlaylist({ loading: false, error: "This playlist can't be loaded here." }));
    return () => { live = false; };
  }, [playlistUrl, loadPlaylist]);

  useEffect(() => {
    if (!artistUrl) return;
    let live = true;
    setArtist({ loading: true });
    loadArtist({ data: { url: artistUrl } })
      .then((r) => live && setArtist(r.ok ? { loading: false, data: r as any } : { loading: false, error: r.error }))
      .catch(() => live && setArtist({ loading: false, error: "This artist page can't be loaded here." }));
    return () => { live = false; };
  }, [artistUrl, loadArtist]);

  return (
    <div className="home-surface flex h-full flex-col items-center gap-6 overflow-y-auto px-4 py-8">
      {artistUrl && (
        <div className="w-full max-w-5xl">
          {artist.loading && <div className="flex items-center justify-center gap-2 py-10 text-muted-foreground"><Loader2 className="h-6 w-6 animate-spin" /> Loading artist</div>}
          {artist.error && (<div className="flex flex-wrap items-center gap-2"><Notice>{artist.error}</Notice><button type="button" className="quick-tile flex-row px-3 py-2" onClick={() => onFallback(artistUrl)}>Open the normal page</button></div>)}
          {artist.data && (
            <>
              <div className="sc-hero flex flex-col gap-5 rounded-2xl border bg-secondary/50 p-5 sm:flex-row sm:items-end">
                <div className="h-32 w-32 shrink-0 overflow-hidden rounded-2xl border bg-muted shadow-[0_0_30px_oklch(0.55_0.18_25/0.2)]">
                  {artist.data.avatar ? <img src={proxied(artist.data.avatar)} alt="" className="h-full w-full object-cover" /> : <div className="grid h-full place-items-center text-muted-foreground"><UserRound className="h-10 w-10" /></div>}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.25em] text-primary">Artist</p>
                  <h2 className="mt-1 font-display text-2xl font-bold text-foreground sm:text-3xl">{artist.data.displayName}</h2>
                  <p className="mt-1 text-sm text-muted-foreground">@{artist.data.username}</p>
                  <p className="mt-3 font-mono text-xs text-muted-foreground">{artist.data.followers.toLocaleString()} followers · {artist.data.trackCount} tracks</p>
                  {artist.data.description && <p className="mt-3 line-clamp-3 text-xs leading-5 text-muted-foreground">{artist.data.description}</p>}
                </div>
              </div>
              {artist.data.tracks.length > 0 && (<div className="mt-6"><h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-foreground"><Disc3 className="h-4 w-4 text-primary" /> Tracks</h3><Results items={artist.data.tracks} onOpen={onOpen} square /></div>)}
              {artist.data.playlists.length > 0 && (<div className="mt-8"><h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-foreground"><ListMusic className="h-4 w-4 text-primary" /> Playlists</h3><PlaylistGrid items={artist.data.playlists} onOpen={onOpen} /></div>)}
            </>
          )}
        </div>
      )}

      {playlistUrl && (
        <div className="w-full max-w-5xl">
          {playlist.loading && <div className="flex items-center justify-center gap-2 py-10 text-muted-foreground"><Loader2 className="h-6 w-6 animate-spin" /> Loading playlist</div>}
          {playlist.error && (<div className="flex flex-wrap items-center gap-2"><Notice>{playlist.error}</Notice><button type="button" className="quick-tile flex-row px-3 py-2" onClick={() => onFallback(playlistUrl)}>Open the normal page</button></div>)}
          {playlist.data && (
            <>
              <div className="sc-hero flex flex-col gap-5 rounded-2xl border bg-secondary/50 p-5 sm:flex-row sm:items-end">
                <div className="h-32 w-32 shrink-0 overflow-hidden rounded-2xl border bg-muted shadow-[0_0_30px_oklch(0.55_0.18_25/0.2)]">
                  {playlist.data.thumb ? <img src={proxied(playlist.data.thumb)} alt="" className="h-full w-full object-cover" /> : <div className="grid h-full place-items-center text-muted-foreground"><ListMusic className="h-10 w-10" /></div>}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.25em] text-primary">Playlist</p>
                  <h2 className="mt-1 font-display text-2xl font-bold text-foreground sm:text-3xl">{playlist.data.title}</h2>
                  <button type="button" className="mt-1 text-sm text-primary hover:underline" onClick={() => onOpen(`https://soundcloud.com/${playlist.data!.author}`)}>{playlist.data.author}</button>
                  <p className="mt-3 font-mono text-xs text-muted-foreground">{playlist.data.trackCount} tracks</p>
                  {playlist.data.description && <p className="mt-3 line-clamp-3 text-xs leading-5 text-muted-foreground">{playlist.data.description}</p>}
                </div>
              </div>
              <div className="mt-6 space-y-2">
                {playlist.data.tracks.map((t, i) => (
                  <button key={t.id + i} type="button" className="result-card w-full" onClick={() => onOpen(t.url)}>
                    <span className="w-6 shrink-0 text-center font-mono text-xs text-muted-foreground">{i + 1}</span>
                    <div className="h-12 w-12 shrink-0 overflow-hidden rounded-md bg-muted">{t.thumb ? <img src={proxied(t.thumb)} alt="" className="h-full w-full object-cover" /> : <Music2 className="m-auto h-full w-4 text-muted-foreground" />}</div>
                    <div className="min-w-0 flex-1 text-left"><p className="truncate text-sm font-medium text-foreground">{t.title}</p><p className="truncate text-xs text-muted-foreground">{t.author}</p></div>
                    <span className="font-mono text-[10px] text-muted-foreground">{t.duration}</span>
                  </button>
                ))}
                {playlist.data.tracks.length === 0 && <Notice>No streamable tracks were returned for this playlist.</Notice>}
              </div>
            </>
          )}
        </div>
      )}

      {trackUrl && (
        <div className="flex w-full max-w-3xl items-center gap-5 rounded-2xl border bg-secondary/60 p-4 shadow-[0_0_30px_oklch(0.55_0.18_25/0.12)]">
          <div className="h-28 w-28 shrink-0 overflow-hidden rounded-xl bg-muted">
            {track.data?.thumb ? <img src={proxied(track.data.thumb)} alt="" className="h-full w-full object-cover" /> : <div className="flex h-full items-center justify-center text-muted-foreground">{track.loading ? <Loader2 className="h-6 w-6 animate-spin" /> : <Music2 className="h-7 w-7" />}</div>}
          </div>
          <div className="min-w-0 flex-1">
            {track.data && (
              <>
                <h2 className="truncate font-display text-lg font-bold text-foreground">{track.data.title}</h2>
                <button type="button" className="mb-3 text-sm text-primary hover:underline" onClick={() => onOpen(`https://soundcloud.com/${track.data!.author}`)}>{track.data.author}</button>
                <StreamAudio key={track.data.stream} src={proxied(track.data.stream)} hls={!!track.data.hls} />
              </>
            )}
            {track.error && (<div className="flex flex-wrap items-center gap-2"><Notice>{track.error}</Notice><button type="button" className="quick-tile flex-row px-3 py-2" onClick={() => onFallback(trackUrl)}>Open the normal page</button></div>)}
          </div>
        </div>
      )}

      {!artistUrl && !playlistUrl && (
        <>
          <div className="flex w-full max-w-2xl flex-col items-center gap-3">
            <SearchBox initial={q} placeholder="Search SoundCloud" onSearch={(s) => onOpen(`https://soundcloud.com/search?q=${encodeURIComponent(s)}`)} />
            <div className="flex gap-2">
              <button type="button" className={`rounded-full border px-3 py-1 text-xs font-medium ${mode === "tracks" ? "border-primary bg-primary/15 text-primary" : "text-muted-foreground"}`} onClick={() => setMode("tracks")}>Tracks</button>
              <button type="button" className={`rounded-full border px-3 py-1 text-xs font-medium ${mode === "playlists" ? "border-primary bg-primary/15 text-primary" : "text-muted-foreground"}`} onClick={() => setMode("playlists")}>Playlists</button>
            </div>
          </div>
          {mode === "tracks" && (<>{results.loading && <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />}{results.error && <Notice>{results.error}</Notice>}<Results items={results.items} onOpen={onOpen} square /></>)}
          {mode === "playlists" && (<>{playlistLoading && <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />}<PlaylistGrid items={playlistItems} onOpen={onOpen} /></>)}
        </>
      )}
    </div>
  );
}

function StreamAudio({ src, hls }: { src: string; hls: boolean }) {
  const ref = useRef<HTMLAudioElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (!hls || el.canPlayType("application/vnd.apple.mpegurl")) { el.src = src; return; }
    let player: { destroy: () => void } | null = null;
    let gone = false;
    import("hls.js").then(({ default: Hls }) => {
      if (gone || !Hls.isSupported()) return;
      const h = new Hls();
      h.loadSource(src);
      h.attachMedia(el);
      player = h;
    });
    return () => { gone = true; player?.destroy(); };
  }, [src, hls]);
  return <audio ref={ref} controls autoPlay className="w-full" />;
}
