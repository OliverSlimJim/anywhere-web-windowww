import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Disc3, Loader2, Music2, Pause, Play, Search, SkipBack, SkipForward, TriangleAlert, UserRound, ListMusic } from "lucide-react";
import { scArtist, scHome, scPlaylist, scRelated, scSearch, scSearchPlaylists, scStream, ytHome, ytRelated, ytSearch, ytStream } from "@/lib/media.functions";
import { toProxyUrl } from "@/lib/proxy-url";

interface Item { id: string; title: string; author: string; duration: string; thumb: string; url: string }
interface PlaylistItem { id: string; title: string; author: string; trackCount: number; thumb: string; url: string; description?: string }
const proxied = (u: string) => (u ? toProxyUrl(u) : "");

function SearchBox({ initial, placeholder, onSearch }: { initial: string; placeholder: string; onSearch: (q: string) => void }) {
  const [q, setQ] = useState(initial);
  useEffect(() => setQ(initial), [initial]);
  return (
    <form onSubmit={(e) => { e.preventDefault(); if (q.trim()) onSearch(q.trim()); }} className="address-field h-11 w-full max-w-2xl flex-none font-sans text-sm">
      <Search className="h-4 w-4 text-muted-foreground" />
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={placeholder} className="flex-1 bg-transparent outline-none placeholder:text-muted-foreground" />
    </form>
  );
}

function Results({ items, onPlay, activeId, square }: { items: Item[]; onPlay: (item: Item, list: Item[]) => void; activeId?: string; square?: boolean }) {
  return (
    <div className="grid w-full max-w-5xl grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {items.map((it) => (
        <button key={it.id} type="button" className={`result-card ${activeId === it.id ? "border-primary bg-primary/10" : ""}`} onClick={() => onPlay(it, items)}>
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
  return <div className="flex items-center gap-2 rounded-xl border bg-secondary/50 px-4 py-3 text-sm text-muted-foreground"><TriangleAlert className="h-4 w-4 text-primary" />{children}</div>;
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

interface PanelProps { query: string; onOpen: (url: string) => void; onFallback: (url: string) => void }

export function YouTubePanel({ videoId, query, onOpen, onFallback }: PanelProps & { videoId?: string }) {
  const search = useServerFn(ytSearch);
  const stream = useServerFn(ytStream);
  const relatedFn = useServerFn(ytRelated);
  const homeFn = useServerFn(ytHome);
  const [q, setQ] = useState(query || "");
  const [video, setVideo] = useState<{ loading: boolean; url?: string; title?: string; author?: string; error?: string }>({ loading: false });
  const [embed, setEmbed] = useState(false);
  const [related, setRelated] = useState<Item[]>([]);
  const [home, setHome] = useState<Item[]>([]);
  const [homeLoading, setHomeLoading] = useState(false);
  useEffect(() => setQ(query || ""), [query]);
  const results = useSearch(search, q || (videoId ? "" : ""));

  useEffect(() => {
    if (videoId || q) return;
    let live = true;
    setHomeLoading(true);
    homeFn().then((r) => live && setHome(r.ok ? r.results : [])).catch(() => live && setHome([])).finally(() => live && setHomeLoading(false));
    return () => { live = false; };
  }, [videoId, q, homeFn]);

  useEffect(() => {
    if (!videoId) return;
    let live = true;
    setEmbed(false);
    setVideo({ loading: true });
    setRelated([]);
    stream({ data: { id: videoId } })
      .then((r) => {
        if (!live) return;
        if (r.ok) setVideo({ loading: false, url: r.url, title: r.title, author: r.author });
        else { setVideo({ loading: false, error: r.error }); setEmbed(true); }
      })
      .catch(() => { if (live) { setVideo({ loading: false, error: "This video can't be played here." }); setEmbed(true); } });
    relatedFn({ data: { id: videoId } }).then((r) => live && setRelated(r.ok ? r.results : [])).catch(() => live && setRelated([]));
    return () => { live = false; };
  }, [videoId, stream, relatedFn]);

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
          {video.title && <div className="mt-3"><h2 className="font-display text-xl font-bold text-foreground">{video.title}</h2><p className="text-sm text-muted-foreground">{video.author}</p></div>}
          {video.error && !embed && (
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <Notice>{video.error}</Notice>
              <button type="button" className="quick-tile flex-row px-3 py-2" onClick={() => setEmbed(true)}>Try the embedded player</button>
              <button type="button" className="quick-tile flex-row px-3 py-2" onClick={() => onFallback(`https://www.youtube.com/watch?v=${videoId}`)}>Open the normal page</button>
            </div>
          )}
          {related.length > 0 && (
            <div className="mt-8">
              <h3 className="mb-3 text-sm font-semibold uppercase tracking-[0.2em] text-primary">Recommended</h3>
              <Results items={related} onPlay={(item) => onOpen(item.url)} />
            </div>
          )}
        </div>
      )}
      <SearchBox initial={q} placeholder="Search YouTube" onSearch={(s) => onOpen(`https://www.youtube.com/results?search_query=${encodeURIComponent(s)}`)} />
      {!videoId && !q && (
        <>
          <h3 className="w-full max-w-5xl text-sm font-semibold uppercase tracking-[0.2em] text-primary">Recommended for you</h3>
          {homeLoading && <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />}
          <Results items={home} onPlay={(item) => onOpen(item.url)} />
        </>
      )}
      {results.loading && <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />}
      {results.error && <Notice>{results.error}</Notice>}
      {results.items.length > 0 && <Results items={results.items} onPlay={(item) => onOpen(item.url)} />}
    </div>
  );
}

type StreamState = { loading: boolean; stream?: string; hls?: boolean; error?: string; meta?: Item };

export function SoundCloudPanel({ trackUrl, playlistUrl, artistUrl, query, onOpen, onFallback }: PanelProps & { trackUrl?: string; playlistUrl?: string; artistUrl?: string }) {
  const search = useServerFn(scSearch);
  const searchPlaylists = useServerFn(scSearchPlaylists);
  const streamFn = useServerFn(scStream);
  const loadPlaylist = useServerFn(scPlaylist);
  const loadArtist = useServerFn(scArtist);
  const relatedFn = useServerFn(scRelated);
  const homeFn = useServerFn(scHome);
  const [q, setQ] = useState(query || "");
  const [mode, setMode] = useState<"tracks" | "playlists">("tracks");
  const [playlist, setPlaylist] = useState<{ loading: boolean; data?: PlaylistItem & { tracks: Item[] }; error?: string }>({ loading: false });
  const [artist, setArtist] = useState<{ loading: boolean; data?: any; error?: string }>({ loading: false });
  const [playlistItems, setPlaylistItems] = useState<PlaylistItem[]>([]);
  const [playlistLoading, setPlaylistLoading] = useState(false);
  const [queue, setQueue] = useState<Item[]>([]);
  const [queueIndex, setQueueIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [stream, setStream] = useState<StreamState>({ loading: false });
  const [related, setRelated] = useState<Item[]>([]);
  const [home, setHome] = useState<Item[]>([]);
  const [homeLoading, setHomeLoading] = useState(false);

  useEffect(() => setQ(query || ""), [query]);
  const results = useSearch(search, q || (trackUrl || playlistUrl || artistUrl ? "" : ""));
  const current = queue[queueIndex];

  const playFrom = useCallback((item: Item, list: Item[]) => {
    const idx = Math.max(0, list.findIndex((t) => t.id === item.id || t.url === item.url));
    setQueue(list);
    setQueueIndex(idx === -1 ? 0 : idx);
    setPlaying(true);
  }, []);

  useEffect(() => {
    if (trackUrl || playlistUrl || artistUrl || q) return;
    let live = true;
    setHomeLoading(true);
    homeFn().then((r) => live && setHome(r.ok ? r.results : [])).catch(() => live && setHome([])).finally(() => live && setHomeLoading(false));
    return () => { live = false; };
  }, [trackUrl, playlistUrl, artistUrl, q, homeFn]);

  useEffect(() => {
    if (!current?.url) { setRelated([]); return; }
    let live = true;
    relatedFn({ data: { url: current.url } }).then((r) => live && setRelated(r.ok ? r.results : [])).catch(() => live && setRelated([]));
    return () => { live = false; };
  }, [current?.url, relatedFn]);

  useEffect(() => {
    if (!current?.url) { setStream({ loading: false }); return; }
    let live = true;
    setStream({ loading: true, meta: current });
    streamFn({ data: { url: current.url } })
      .then((r) => {
        if (!live) return;
        if (r.ok) setStream({ loading: false, stream: r.stream as string, hls: !!(r as any).hls, meta: { id: String(r.id ?? current.id), title: r.title ?? current.title, author: r.author ?? current.author, duration: r.duration ?? current.duration, thumb: r.thumb ?? current.thumb, url: r.url ?? current.url } });
        else setStream({ loading: false, error: r.error, meta: current });
      })
      .catch(() => live && setStream({ loading: false, error: "This track can't be played here.", meta: current }));
    return () => { live = false; };
  }, [current?.url, current?.id, streamFn]);

  useEffect(() => {
    if (!trackUrl) return;
    setQueue([{ id: trackUrl, title: "Loading…", author: "", duration: "", thumb: "", url: trackUrl }]);
    setQueueIndex(0);
    setPlaying(true);
  }, [trackUrl]);

  useEffect(() => {
    if (!q || mode !== "playlists") return;
    let live = true;
    setPlaylistLoading(true);
    searchPlaylists({ data: { q } }).then((r) => { if (!live) return; setPlaylistItems(r.ok ? r.results : []); setPlaylistLoading(false); }).catch(() => { if (live) { setPlaylistItems([]); setPlaylistLoading(false); } });
    return () => { live = false; };
  }, [q, mode, searchPlaylists]);

  useEffect(() => {
    if (!playlistUrl) return;
    let live = true;
    setPlaylist({ loading: true });
    loadPlaylist({ data: { url: playlistUrl } }).then((r) => live && setPlaylist(r.ok ? { loading: false, data: r as any } : { loading: false, error: r.error })).catch(() => live && setPlaylist({ loading: false, error: "This playlist can't be loaded here." }));
    return () => { live = false; };
  }, [playlistUrl, loadPlaylist]);

  useEffect(() => {
    if (!artistUrl) return;
    let live = true;
    setArtist({ loading: true });
    loadArtist({ data: { url: artistUrl } }).then((r) => live && setArtist(r.ok ? { loading: false, data: r as any } : { loading: false, error: r.error })).catch(() => live && setArtist({ loading: false, error: "This artist page can't be loaded here." }));
    return () => { live = false; };
  }, [artistUrl, loadArtist]);

  const goNext = useCallback(() => {
    setQueueIndex((i) => {
      if (queue.length === 0) return 0;
      const next = i + 1;
      if (next >= queue.length) return i;
      setPlaying(true);
      return next;
    });
  }, [queue.length]);

  const goPrev = useCallback(() => {
    setQueueIndex((i) => {
      if (queue.length === 0) return 0;
      setPlaying(true);
      return Math.max(0, i - 1);
    });
  }, [queue.length]);

  const hasBar = queue.length > 0 && !!current;

  return (
    <div className="home-surface relative flex h-full flex-col">
      <div className={`flex min-h-0 flex-1 flex-col items-center gap-6 overflow-y-auto px-4 py-8 ${hasBar ? "pb-28" : ""}`}>
        {artistUrl && (
          <div className="w-full max-w-5xl">
            {artist.loading && <div className="flex items-center justify-center gap-2 py-10 text-muted-foreground"><Loader2 className="h-6 w-6 animate-spin" /> Loading artist</div>}
            {artist.error && <div className="flex flex-wrap items-center gap-2"><Notice>{artist.error}</Notice><button type="button" className="quick-tile flex-row px-3 py-2" onClick={() => onFallback(artistUrl)}>Open the normal page</button></div>}
            {artist.data && (
              <>
                <div className="sc-hero flex flex-col gap-5 rounded-2xl border bg-secondary/50 p-5 sm:flex-row sm:items-end">
                  <div className="h-32 w-32 shrink-0 overflow-hidden rounded-2xl border bg-muted">{artist.data.avatar ? <img src={proxied(artist.data.avatar)} alt="" className="h-full w-full object-cover" /> : <div className="grid h-full place-items-center text-muted-foreground"><UserRound className="h-10 w-10" /></div>}</div>
                  <div className="min-w-0 flex-1">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.25em] text-primary">Artist</p>
                    <h2 className="mt-1 font-display text-2xl font-bold text-foreground">{artist.data.displayName}</h2>
                    <p className="mt-1 text-sm text-muted-foreground">@{artist.data.username}</p>
                    {artist.data.tracks?.length > 0 && <button type="button" className="mt-4 inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground" onClick={() => playFrom(artist.data.tracks[0], artist.data.tracks)}><Play className="h-3.5 w-3.5" /> Play all tracks</button>}
                  </div>
                </div>
                {artist.data.tracks?.length > 0 && <div className="mt-6"><h3 className="mb-3 flex items-center gap-2 text-sm font-semibold"><Disc3 className="h-4 w-4 text-primary" /> Tracks</h3><Results items={artist.data.tracks} onPlay={playFrom} activeId={current?.id} square /></div>}
                {artist.data.playlists?.length > 0 && <div className="mt-8"><h3 className="mb-3 flex items-center gap-2 text-sm font-semibold"><ListMusic className="h-4 w-4 text-primary" /> Playlists</h3><PlaylistGrid items={artist.data.playlists} onOpen={onOpen} /></div>}
              </>
            )}
          </div>
        )}
        {playlistUrl && (
          <div className="w-full max-w-5xl">
            {playlist.loading && <div className="flex items-center justify-center gap-2 py-10 text-muted-foreground"><Loader2 className="h-6 w-6 animate-spin" /> Loading playlist</div>}
            {playlist.error && <div className="flex flex-wrap items-center gap-2"><Notice>{playlist.error}</Notice><button type="button" className="quick-tile flex-row px-3 py-2" onClick={() => onFallback(playlistUrl)}>Open the normal page</button></div>}
            {playlist.data && (
              <>
                <div className="sc-hero flex flex-col gap-5 rounded-2xl border bg-secondary/50 p-5 sm:flex-row sm:items-end">
                  <div className="h-32 w-32 shrink-0 overflow-hidden rounded-2xl border bg-muted">{playlist.data.thumb ? <img src={proxied(playlist.data.thumb)} alt="" className="h-full w-full object-cover" /> : <div className="grid h-full place-items-center text-muted-foreground"><ListMusic className="h-10 w-10" /></div>}</div>
                  <div className="min-w-0 flex-1">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.25em] text-primary">Playlist</p>
                    <h2 className="mt-1 font-display text-2xl font-bold text-foreground">{playlist.data.title}</h2>
                    <button type="button" className="mt-1 text-sm text-primary hover:underline" onClick={() => onOpen(`https://soundcloud.com/${playlist.data!.author}`)}>{playlist.data.author}</button>
                    {playlist.data.tracks.length > 0 && <button type="button" className="mt-4 inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground" onClick={() => playFrom(playlist.data!.tracks[0]!, playlist.data!.tracks)}><Play className="h-3.5 w-3.5" /> Play playlist</button>}
                  </div>
                </div>
                <div className="mt-6 space-y-2">
                  {playlist.data.tracks.map((t, i) => (
                    <button key={t.id + i} type="button" className={`result-card w-full ${current?.id === t.id ? "border-primary bg-primary/10" : ""}`} onClick={() => playFrom(t, playlist.data!.tracks)}>
                      <span className="w-6 shrink-0 text-center font-mono text-xs text-muted-foreground">{i + 1}</span>
                      <div className="h-12 w-12 shrink-0 overflow-hidden rounded-md bg-muted">{t.thumb ? <img src={proxied(t.thumb)} alt="" className="h-full w-full object-cover" /> : <Music2 className="m-auto h-full w-4 text-muted-foreground" />}</div>
                      <div className="min-w-0 flex-1 text-left"><p className="truncate text-sm font-medium">{t.title}</p><p className="truncate text-xs text-muted-foreground">{t.author}</p></div>
                      <span className="font-mono text-[10px] text-muted-foreground">{t.duration}</span>
                    </button>
                  ))}
                </div>
              </>
            )}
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
            {mode === "tracks" && (<>{results.loading && <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />}{results.error && <Notice>{results.error}</Notice>}<Results items={results.items} onPlay={playFrom} activeId={current?.id} square /></>)}
            {mode === "playlists" && (<>{playlistLoading && <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />}<PlaylistGrid items={playlistItems} onOpen={onOpen} /></>)}
            {!q && mode === "tracks" && (
              <>
                <h3 className="w-full max-w-5xl text-sm font-semibold uppercase tracking-[0.2em] text-primary">Recommended for you</h3>
                {homeLoading && <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />}
                <Results items={home} onPlay={playFrom} activeId={current?.id} square />
              </>
            )}
            {related.length > 0 && hasBar && (
              <div className="w-full max-w-5xl">
                <h3 className="mb-3 text-sm font-semibold uppercase tracking-[0.2em] text-primary">Up next · related</h3>
                <Results items={related} onPlay={(item) => playFrom(item, [current!, item, ...related.filter((r) => r.id !== item.id)])} activeId={current?.id} square />
              </div>
            )}
          </>
        )}
      </div>
      {hasBar && (
        <ScPlayerBar meta={stream.meta || current} streamUrl={stream.stream ? proxied(stream.stream) : undefined} hls={!!stream.hls} loading={stream.loading} error={stream.error} playing={playing} onPlayingChange={setPlaying} canPrev={queueIndex > 0} canNext={queueIndex < queue.length - 1} onPrev={goPrev} onNext={goNext} positionLabel={`${queueIndex + 1} / ${queue.length}`} onOpenArtist={() => { const a = stream.meta?.author || current.author; if (a) onOpen(`https://soundcloud.com/${a}`); }} onFallback={() => onFallback(current.url)} />
      )}
    </div>
  );
}

function ScPlayerBar({ meta, streamUrl, hls, loading, error, playing, onPlayingChange, canPrev, canNext, onPrev, onNext, positionLabel, onOpenArtist, onFallback }: {
  meta: Item; streamUrl?: string; hls: boolean; loading: boolean; error?: string; playing: boolean; onPlayingChange: (v: boolean) => void;
  canPrev: boolean; canNext: boolean; onPrev: () => void; onNext: () => void; positionLabel: string; onOpenArtist: () => void; onFallback: () => void;
}) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const hlsRef = useRef<{ destroy: () => void } | null>(null);

  useEffect(() => {
    const el = audioRef.current;
    if (!el || !streamUrl) return;
    hlsRef.current?.destroy();
    hlsRef.current = null;
    if (!hls || el.canPlayType("application/vnd.apple.mpegurl")) {
      el.src = streamUrl;
      if (playing) void el.play().catch(() => onPlayingChange(false));
      return;
    }
    let gone = false;
    import("hls.js").then(({ default: Hls }) => {
      if (gone || !Hls.isSupported()) return;
      const h = new Hls();
      h.loadSource(streamUrl);
      h.attachMedia(el);
      hlsRef.current = h;
      if (playing) void el.play().catch(() => onPlayingChange(false));
    });
    return () => { gone = true; hlsRef.current?.destroy(); hlsRef.current = null; };
  }, [streamUrl, hls]);

  useEffect(() => {
    const el = audioRef.current;
    if (!el || !streamUrl) return;
    if (playing) void el.play().catch(() => onPlayingChange(false));
    else el.pause();
  }, [playing, streamUrl, onPlayingChange]);

  return (
    <div className="sc-player-bar absolute inset-x-0 bottom-0 z-30 border-t bg-card/95 px-3 py-2 backdrop-blur-md">
      <audio ref={audioRef} className="hidden" onPlay={() => onPlayingChange(true)} onPause={() => onPlayingChange(false)} onEnded={() => { if (canNext) onNext(); else onPlayingChange(false); }} />
      <div className="mx-auto flex w-full max-w-5xl items-center gap-3">
        <div className="h-12 w-12 shrink-0 overflow-hidden rounded-lg bg-muted">{meta.thumb ? <img src={proxied(meta.thumb)} alt="" className="h-full w-full object-cover" /> : <div className="grid h-full place-items-center text-muted-foreground"><Music2 className="h-5 w-5" /></div>}</div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-foreground">{loading ? "Loading stream…" : meta.title}</p>
          <button type="button" className="truncate text-left text-xs text-primary hover:underline" onClick={onOpenArtist}>{meta.author || "—"}</button>
          {error && <button type="button" className="mt-0.5 block text-[10px] text-destructive hover:underline" onClick={onFallback}>{error} · open page</button>}
        </div>
        <div className="flex items-center gap-1">
          <button type="button" className="chrome-btn" disabled={!canPrev} onClick={onPrev} aria-label="Previous"><SkipBack className="h-4 w-4" /></button>
          <button type="button" className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-primary text-primary-foreground disabled:opacity-40" disabled={loading || !!error || !streamUrl} onClick={() => onPlayingChange(!playing)} aria-label={playing ? "Pause" : "Play"}>
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
          </button>
          <button type="button" className="chrome-btn" disabled={!canNext} onClick={onNext} aria-label="Next"><SkipForward className="h-4 w-4" /></button>
        </div>
        <span className="hidden font-mono text-[10px] text-muted-foreground sm:inline">{positionLabel}</span>
      </div>
    </div>
  );
}
