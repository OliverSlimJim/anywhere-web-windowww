import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Globe,
  Home,
  Lock,
  Music,
  Play,
  RotateCw,
  Search,
  BookOpen,
  MessageCircle,
  Newspaper,
  Code2,
} from "lucide-react";

import { FORCE_PREFIX, classify, displayAddress, entryUrl } from "@/lib/browser-routing";
import { ENGINES, HOME_ENTRY, resolveInput, toProxyUrl, type Engine } from "@/lib/proxy-url";
import { SoundCloudPanel, YouTubePanel } from "./MediaPanels";

const QUICK_LINKS = [
  { label: "YouTube", url: "https://www.youtube.com", icon: Play },
  { label: "SoundCloud", url: "https://soundcloud.com", icon: Music },
  { label: "Wikipedia", url: "https://www.wikipedia.org", icon: BookOpen },
  { label: "Reddit", url: "https://www.reddit.com", icon: MessageCircle },
  { label: "News", url: "https://news.ycombinator.com", icon: Newspaper },
  { label: "GitHub", url: "https://github.com", icon: Code2 },
];

export function Browser() {
  const [stack, setStack] = useState<string[]>([HOME_ENTRY]);
  const [idx, setIdx] = useState(0);
  const [frameSrc, setFrameSrc] = useState<string | null>(null);
  const [frameKey, setFrameKey] = useState(0);
  const [title, setTitle] = useState("");
  const [loading, setLoading] = useState(false);
  const [engine, setEngine] = useState<Engine>("brave");
  const [addr, setAddr] = useState("");

  const frameRef = useRef<HTMLIFrameElement>(null);
  const pending = useRef(false);
  const stackRef = useRef(stack);
  const idxRef = useRef(idx);
  stackRef.current = stack;
  idxRef.current = idx;

  const current = stack[idx] ?? HOME_ENTRY;
  const view = classify(current);

  useEffect(() => {
    const saved = window.localStorage.getItem("slipstream-engine");
    if (saved === "brave" || saved === "bing") setEngine(saved);
  }, []);
  useEffect(() => {
    setAddr(displayAddress(current));
  }, [current]);

  const openFrame = useCallback((entry: string) => {
    const v = classify(entry);
    if (v.kind === "page") {
      pending.current = true;
      setLoading(true);
      setTitle("");
      setFrameSrc(toProxyUrl(v.url));
      setFrameKey((k) => k + 1);
    } else {
      setFrameSrc(null);
      setLoading(false);
      setTitle("");
    }
  }, []);

  const navigate = useCallback(
    (entry: string) => {
      const next = [...stackRef.current.slice(0, idxRef.current + 1), entry];
      setStack(next);
      setIdx(next.length - 1);
      openFrame(entry);
    },
    [openFrame],
  );

  const submit = (e: FormEvent) => {
    e.preventDefault();
    navigate(resolveInput(addr, engine));
    (document.activeElement as HTMLElement | null)?.blur();
  };

  const go = (delta: number) => {
    const next = idx + delta;
    if (next < 0 || next >= stack.length) return;
    setIdx(next);
    openFrame(stack[next] ?? HOME_ENTRY);
  };

  const reload = () => {
    if (view.kind === "page") openFrame(current);
    else setFrameKey((k) => k + 1);
  };

  // The proxied page tells us which address it is showing.
  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== window.location.origin) return;
      const d = e.data as { __px?: number; url?: string; title?: string } | null;
      if (!d || !d.__px || typeof d.url !== "string") return;
      if (e.source !== frameRef.current?.contentWindow) return;

      setLoading(false);
      let host = "";
      try {
        host = new URL(d.url).hostname;
      } catch {
        /* ignore */
      }
      setTitle(d.title || host);

      const cur = stackRef.current[idxRef.current] ?? HOME_ENTRY;
      const forced = cur.startsWith(FORCE_PREFIX);
      const curUrl = entryUrl(cur);
      const wrapEntry = (u: string) => (forced ? FORCE_PREFIX + u : u);

      if (pending.current) {
        pending.current = false;
        if (d.url !== curUrl) {
          const copy = [...stackRef.current];
          copy[idxRef.current] = wrapEntry(d.url);
          setStack(copy);
        }
        return;
      }
      if (d.url === curUrl) return;
      let sameHost = false;
      try {
        sameHost = new URL(curUrl).hostname === host;
      } catch {
        /* ignore */
      }
      const next = [
        ...stackRef.current.slice(0, idxRef.current + 1),
        forced && sameHost ? FORCE_PREFIX + d.url : d.url,
      ];
      setStack(next);
      setIdx(next.length - 1);
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  // Fallback for pages that never report back (error pages, plain files):
  // read the title straight from the frame so the tab never sticks on "Loading…".
  const onFrameLoad = () => {
    setLoading(false);
    pending.current = false;
    let t = "";
    try {
      t = frameRef.current?.contentDocument?.title ?? "";
    } catch {
      /* ignore */
    }
    if (!t) {
      try {
        t = new URL(entryUrl(stackRef.current[idxRef.current] ?? "")).hostname;
      } catch {
        /* ignore */
      }
    }
    setTitle((prev) => prev || t || "Page");
  };

  // Safety net: never leave the loading state on forever.
  useEffect(() => {
    if (!loading) return;
    const id = window.setTimeout(() => setLoading(false), 20_000);
    return () => window.clearTimeout(id);
  }, [loading, frameKey]);

  // Something typed before the page finished starting up arrives as ?q=
  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get("q");
    if (!q) return;
    window.history.replaceState(null, "", window.location.pathname);
    navigate(resolveInput(q, engine));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const changeEngine = (value: Engine) => {
    setEngine(value);
    window.localStorage.setItem("slipstream-engine", value);
  };

  const tabLabel =
    view.kind === "home"
      ? "New tab"
      : view.kind === "yt-home" || view.kind === "yt-video"
        ? "YouTube"
        : view.kind === "sc-home" || view.kind === "sc-track"
          ? "SoundCloud"
          : title || "Loading…";

  return (
    <div className="browser-window">
      <div className="flex items-end gap-2 bg-chrome px-3 pt-2">
        <div className="mb-2 flex gap-1.5">
          <span className="h-3 w-3 rounded-full bg-destructive/80" />
          <span className="h-3 w-3 rounded-full bg-primary/80" />
          <span className="h-3 w-3 rounded-full bg-chart-4/80" />
        </div>
        <div className="tab-chip ml-2">
          <Globe className="h-3.5 w-3.5 shrink-0 text-primary" />
          <span className="truncate">{tabLabel}</span>
        </div>
      </div>

      <div className="flex items-center gap-1 border-b bg-card px-3 py-2">
        <button className="chrome-btn" onClick={() => go(-1)} disabled={idx === 0} aria-label="Back">
          <ArrowLeft className="h-4 w-4" />
        </button>
        <button className="chrome-btn" onClick={() => go(1)} disabled={idx >= stack.length - 1} aria-label="Forward">
          <ArrowRight className="h-4 w-4" />
        </button>
        <button className="chrome-btn" onClick={reload} disabled={view.kind === "home"} aria-label="Reload">
          <RotateCw className="h-4 w-4" />
        </button>
        <button className="chrome-btn" onClick={() => navigate(HOME_ENTRY)} aria-label="Home">
          <Home className="h-4 w-4" />
        </button>
        <form onSubmit={submit} className="address-field ml-1">
          <Lock className="h-3.5 w-3.5 shrink-0 text-primary" />
          <input
            value={addr}
            onChange={(e) => setAddr(e.target.value)}
            onFocus={(e) => e.currentTarget.select()}
            placeholder="Search or enter a website"
            aria-label="Address"
            spellCheck={false}
            autoCapitalize="off"
            autoCorrect="off"
            className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-muted-foreground"
          />
        </form>
      </div>

      <div className="relative min-h-0 flex-1 bg-viewport">
        {loading && <div className="loading-bar" />}
        {view.kind === "home" && (
          <div className="home-surface flex h-full flex-col items-center justify-center gap-8 overflow-y-auto bg-background px-4 py-10">
            <div className="text-center">
              <h1 className="font-display text-5xl font-bold tracking-tight text-foreground sm:text-6xl">
                Slip<span className="text-primary">stream</span>
              </h1>
              <p className="mt-2 text-muted-foreground">Search or open any website, right here.</p>
            </div>
            <form onSubmit={submit} className="address-field h-12 w-full max-w-xl flex-none font-sans text-base">
              <Search className="h-4 w-4 text-muted-foreground" />
              <input
                autoFocus
                name="q"
                value={addr}
                onChange={(e) => setAddr(e.target.value)}
                placeholder={`Search ${ENGINES[engine].label} or type a web address`}
                aria-label="Search"
                className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-muted-foreground"
              />
            </form>
            <div className="grid w-full max-w-xl grid-cols-3 gap-3 sm:grid-cols-6">
              {QUICK_LINKS.map(({ label, url, icon: Icon }) => (
                <button key={label} className="quick-tile" onClick={() => navigate(url)}>
                  <Icon className="h-5 w-5 text-primary" />
                  {label}
                </button>
              ))}
            </div>
            <label className="flex items-center gap-2 text-xs text-muted-foreground">
              Search with
              <select
                value={engine}
                onChange={(e) => changeEngine(e.target.value as Engine)}
                className="rounded-md border bg-secondary px-2 py-1 text-foreground outline-none focus:border-primary"
              >
                {Object.entries(ENGINES).map(([key, { label }]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
          </div>
        )}

        {view.kind === "page" && frameSrc && (
          <iframe
            key={frameKey}
            ref={frameRef}
            src={frameSrc}
            title="Web page"
            allow="autoplay; fullscreen; clipboard-write; encrypted-media; picture-in-picture"
            allowFullScreen
            onLoad={onFrameLoad}
            sandbox="allow-scripts allow-same-origin allow-forms allow-modals allow-popups allow-popups-to-escape-sandbox allow-downloads allow-presentation allow-pointer-lock allow-orientation-lock"
            className="h-full w-full border-0 bg-viewport"
          />
        )}

        {view.kind === "yt-home" && (
          <YouTubePanel
            key={`yt-${frameKey}`}
            query={view.q}
            onOpen={navigate}
            onFallback={(u) => navigate(FORCE_PREFIX + u)}
          />
        )}
        {view.kind === "yt-video" && (
          <YouTubePanel
            key={`ytv-${view.id}-${frameKey}`}
            videoId={view.id}
            query=""
            onOpen={navigate}
            onFallback={(u) => navigate(FORCE_PREFIX + u)}
          />
        )}
        {view.kind === "sc-home" && (
          <SoundCloudPanel
            key={`sc-${frameKey}`}
            query={view.q}
            onOpen={navigate}
            onFallback={(u) => navigate(FORCE_PREFIX + u)}
          />
        )}
        {view.kind === "sc-track" && (
          <SoundCloudPanel
            key={`sct-${view.url}-${frameKey}`}
            trackUrl={view.url}
            query=""
            onOpen={navigate}
            onFallback={(u) => navigate(FORCE_PREFIX + u)}
          />
        )}
      </div>
    </div>
  );
}
