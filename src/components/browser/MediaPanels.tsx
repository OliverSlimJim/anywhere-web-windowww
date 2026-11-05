import { useEffect, useRef, useState, type FormEvent } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Loader2, Music2, Play, Search, TriangleAlert } from "lucide-react";

import { scSearch, scStream, ytSearch, ytStream } from "@/lib/media.functions";
import { toProxyUrl } from "@/lib/proxy-url";

interface Item {
  id: string;
  title: string;
  author: string;
  duration: string;
  thumb: string;
  url: string;
}

const proxied = (u: string) => (u ? toProxyUrl(u) : "");

function SearchBox({
  initial,
  placeholder,
  onSearch,
}: {
  initial: string;
  placeholder: string;
  onSearch: (q: string) => void;
}) {
  const [q, setQ] = useState(initial);
  useEffect(() => setQ(initial), [initial]);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (q.trim()) onSearch(q.trim());
  };
  return (
    <form onSubmit={submit} className="address-field h-11 w-full max-w-2xl flex-none font-sans text-sm">
      <Search className="h-4 w-4 text-muted-foreground" />
      <input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder={placeholder}
        className="flex-1 bg-transparent outline-none placeholder:text-muted-foreground"
      />
    </form>
  );
}

function Results({ items, onOpen, square }: { items: Item[]; onOpen: (url: string) => void; square?: boolean }) {
  return (
    <div className="grid w-full max-w-5xl grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {items.map((it) => (
        <button key={it.id} className="result-card" onClick={() => onOpen(it.url)}>
          <div
            className={`relative shrink-0 overflow-hidden rounded-lg bg-muted ${square ? "h-20 w-20" : "h-20 w-36"}`}
          >
            {it.thumb ? (
              <img src={proxied(it.thumb)} alt="" loading="lazy" className="h-full w-full object-cover" />
            ) : (
              <Music2 className="m-auto h-full w-6 text-muted-foreground" />
            )}
            <span className="absolute bottom-1 right-1 rounded bg-chrome/85 px-1 font-mono text-[10px] text-foreground">
              {it.duration}
            </span>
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

function Notice({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-2 rounded-xl border bg-secondary/50 px-4 py-3 text-sm text-muted-foreground">
      <TriangleAlert className="h-4 w-4 text-primary" />
      {children}
    </div>
  );
}

function useSearch(fn: (args: { data: { q: string } }) => Promise<any>, q: string) {
  const [state, setState] = useState<{ loading: boolean; items: Item[]; error: string }>({
    loading: false,
    items: [],
    error: "",
  });
  useEffect(() => {
    if (!q) return;
    let live = true;
    setState({ loading: true, items: [], error: "" });
    fn({ data: { q } })
      .then((r) => live && setState({ loading: false, items: r.ok ? r.results : [], error: r.ok ? "" : r.error }))
      .catch(() => live && setState({ loading: false, items: [], error: "Search isn't available right now." }));
    return () => {
      live = false;
    };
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
  const [video, setVideo] = useState<{ loading: boolean; url?: string; title?: string; author?: string; error?: string }>({
    loading: false,
  });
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
    return () => {
      live = false;
    };
  }, [videoId, stream]);

  return (
    <div className="home-surface flex h-full flex-col items-center gap-6 overflow-y-auto px-4 py-8">
      {videoId && (
        <div className="w-full max-w-5xl">
          <div className="aspect-video w-full overflow-hidden rounded-2xl border bg-chrome">
            {embed ? (
              <iframe
                src={`https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1`}
                className="h-full w-full"
                allow="autoplay; fullscreen; encrypted-media"
                allowFullScreen
                title="Video"
              />
            ) : video.url ? (
              <video key={video.url} src={proxied(video.url)} controls autoPlay className="h-full w-full" />
            ) : (
              <div className="flex h-full items-center justify-center text-muted-foreground">
                {video.loading ? <Loader2 className="h-6 w-6 animate-spin" /> : <Play className="h-8 w-8" />}
              </div>
            )}
          </div>
          {video.title && (
            <div className="mt-3">
              <h2 className="font-display text-xl font-bold text-foreground">{video.title}</h2>
              <p className="text-sm text-muted-foreground">{video.author}</p>
            </div>
          )}
          {video.error && !embed && (
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <Notice>{video.error}</Notice>
              <button className="quick-tile flex-row px-3 py-2" onClick={() => setEmbed(true)}>
                Try the embedded player
              </button>
              <button
                className="quick-tile flex-row px-3 py-2"
                onClick={() => onFallback(`https://www.youtube.com/watch?v=${videoId}`)}
              >
                Open the normal page
              </button>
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

export function SoundCloudPanel({ trackUrl, query, onOpen, onFallback }: PanelProps & { trackUrl?: string }) {
  const search = useServerFn(scSearch);
  const stream = useServerFn(scStream);
  const [q, setQ] = useState(query || "");
  const [track, setTrack] = useState<{ loading: boolean; data?: Item & { stream: string }; error?: string }>({
    loading: false,
  });
  useEffect(() => setQ(query || ""), [query]);
  const results = useSearch(search, q || (trackUrl ? "" : "lofi"));

  useEffect(() => {
    if (!trackUrl) return;
    let live = true;
    setTrack({ loading: true });
    stream({ data: { url: trackUrl } })
      .then((r) => live && setTrack(r.ok ? { loading: false, data: r } : { loading: false, error: r.error }))
      .catch(() => live && setTrack({ loading: false, error: "This track can't be played here." }));
    return () => {
      live = false;
    };
  }, [trackUrl, stream]);

  return (
    <div className="home-surface flex h-full flex-col items-center gap-6 overflow-y-auto px-4 py-8">
      {trackUrl && (
        <div className="flex w-full max-w-3xl items-center gap-5 rounded-2xl border bg-secondary/60 p-4">
          <div className="h-28 w-28 shrink-0 overflow-hidden rounded-xl bg-muted">
            {track.data?.thumb ? (
              <img src={proxied(track.data.thumb)} alt="" className="h-full w-full object-cover" />
            ) : (
              <div className="flex h-full items-center justify-center text-muted-foreground">
                {track.loading ? <Loader2 className="h-6 w-6 animate-spin" /> : <Music2 className="h-7 w-7" />}
              </div>
            )}
          </div>
          <div className="min-w-0 flex-1">
            {track.data && (
              <>
                <h2 className="truncate font-display text-lg font-bold text-foreground">{track.data.title}</h2>
                <p className="mb-3 text-sm text-muted-foreground">{track.data.author}</p>
                <StreamAudio key={track.data.stream} src={proxied(track.data.stream)} hls={!!(track.data as { hls?: boolean }).hls} />
              </>
            )}
            {track.error && (
              <div className="flex flex-wrap items-center gap-2">
                <Notice>{track.error}</Notice>
                <button className="quick-tile flex-row px-3 py-2" onClick={() => onFallback(trackUrl)}>
                  Open the normal page
                </button>
              </div>
            )}
          </div>
        </div>
      )}
      <SearchBox initial={q} placeholder="Search SoundCloud" onSearch={(s) => onOpen(`https://soundcloud.com/search?q=${encodeURIComponent(s)}`)} />
      {results.loading && <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />}
      {results.error && <Notice>{results.error}</Notice>}
      <Results items={results.items} onOpen={onOpen} square />
    </div>
  );
}

function StreamAudio({ src, hls }: { src: string; hls: boolean }) {
  const ref = useRef<HTMLAudioElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (!hls || el.canPlayType("application/vnd.apple.mpegurl")) {
      el.src = src;
      return;
    }
    let player: { destroy: () => void } | null = null;
    let gone = false;
    import("hls.js").then(({ default: Hls }) => {
      if (gone || !Hls.isSupported()) return;
      const h = new Hls();
      h.loadSource(src);
      h.attachMedia(el);
      player = h;
    });
    return () => {
      gone = true;
      player?.destroy();
    };
  }, [src, hls]);
  return <audio ref={ref} controls autoPlay className="w-full" />;
}
