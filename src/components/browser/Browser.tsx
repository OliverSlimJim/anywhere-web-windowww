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
  Download,
  Plus,
  X,
  Star,
  Bookmark as BookmarkIcon,
  Trash2,
  Puzzle,
  Settings,
  ExternalLink,
  ShieldCheck,
  FolderOpen,
} from "lucide-react";

import { CHROME_STORE_ENTRY, FORCE_PREFIX, classify, displayAddress, entryUrl } from "@/lib/browser-routing";
import { saveDownload } from "@/lib/download";
import { deleteExtension, listExtensions, runExtensionsInFrame, saveExtension, type BrowserExtension } from "@/lib/extensions";
import { ENGINES, HOME_ENTRY, resolveInput, toProxyUrl, unwrapNestedProxy, type Engine } from "@/lib/proxy-url";
import { ExtensionWidget } from "./ExtensionsPanel";
import { SoundCloudPanel, YouTubePanel } from "./MediaPanels";
import { LocalGameViewer } from "./LocalGameViewer";
import { readUserScripts, runUserScriptsInFrame, USERSCRIPTS_KEY, UserscriptManager, type ManagerTab, type UserScript } from "./UserscriptManager";

const QUICK_LINKS = [
  { label: "YouTube", url: "https://www.youtube.com", icon: Play },
  { label: "SoundCloud", url: "https://soundcloud.com", icon: Music },
  { label: "Wikipedia", url: "https://www.wikipedia.org", icon: BookOpen },
  { label: "ChatGPT", url: "https://chatgpt.com", icon: MessageCircle },
  { label: "News", url: "https://news.ycombinator.com", icon: Newspaper },
  { label: "GitHub", url: "https://github.com", icon: Code2 },
  { label: "Chrome Web Store", url: CHROME_STORE_ENTRY, icon: Puzzle },
];

const FUNNY_MESSAGES = [
  "Teaching packets good manners…",
  "Bribing the firewall with cookies…",
  "Untangling the spaghetti…",
  "Convincing servers we're friendly…",
  "Decrypting the matrix…",
  "Asking the internet nicely…",
  "Warming up the proxy hamster…",
  "Herding digital cats…",
  "Polishing the pixels…",
  "Negotiating with CAPTCHAs…",
  "Spinning up the flux capacitor…",
  "Making sure the bits are in order…",
  "Whispering sweet nothings to DNS…",
  "Checking under the digital couch…",
  "Loading… but make it fashion.",
];

type TabInfo = { id: number; entry: string };
type Bookmark = { url: string; title: string };
const TABS_KEY = "deka-tabs";
const BM_KEY = "deka-bookmarks";
const INTRO_KEY = "deka-intro-seen-christmas-2026";

function pickFunny() {
  return FUNNY_MESSAGES[Math.floor(Math.random() * FUNNY_MESSAGES.length)]!;
}

function IntroScreen({ onDone }: { onDone: () => void }) {
  const [leaving, setLeaving] = useState(false);

  const finish = () => {
    if (leaving) return;
    setLeaving(true);
    window.localStorage.setItem(INTRO_KEY, "1");
    window.setTimeout(onDone, 520);
  };

  useEffect(() => {
    const id = window.setTimeout(finish, 3200);
    return () => window.clearTimeout(id);
  }, []);

  return (
    <div className={`deka-intro ${leaving ? "leaving" : ""}`} onClick={finish} role="button" tabIndex={0}>
      <div className="matrix-rain" aria-hidden>
        <ChristmasSnow />
      </div>
      <div className="relative z-10 flex flex-col items-center gap-6 px-6 text-center">
        <p className="font-mono text-xs tracking-[0.35em] text-primary/90 uppercase">❄ Holiday edition ❄</p>
        <h1 className="font-display text-5xl font-bold tracking-tight text-foreground sm:text-7xl glow-text">
          Deka<span className="text-primary"> Browser</span> <span aria-hidden="true">🎄</span>
        </h1>
        <p className="max-w-md font-mono text-sm text-muted-foreground">
          A little holiday magic, with the same browser inside a page.
        </p>
        <button
          type="button"
          onClick={finish}
          className="mt-4 rounded-full border border-primary/50 bg-primary/10 px-6 py-2 font-mono text-sm text-primary transition-all hover:bg-primary hover:text-primary-foreground hover:shadow-[0_0_24px_oklch(0.72_0.2_25/0.45)]"
        >
          Enter →
        </button>
      </div>
    </div>
  );
}

function ChristmasSnow() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    let w = (canvas.width = window.innerWidth);
    let h = (canvas.height = window.innerHeight);
    const flakes = Array.from({ length: Math.max(45, Math.floor(w / 12)) }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      speed: 0.35 + Math.random() * 1.15,
      size: 8 + Math.random() * 12,
      drift: (Math.random() - 0.5) * 0.7,
      symbol: Math.random() > 0.5 ? "❄" : "✦",
      color: ["#f8fafc", "#dc2626", "#16a34a", "#fbbf24"][Math.floor(Math.random() * 4)]!,
    }));
    let raf = 0;
    const draw = () => {
      ctx.clearRect(0, 0, w, h);
      for (const flake of flakes) {
        ctx.globalAlpha = 0.35 + (flake.size / 20) * 0.45;
        ctx.fillStyle = flake.color;
        ctx.font = `${flake.size}px sans-serif`;
        ctx.fillText(flake.symbol, flake.x, flake.y);
        flake.y += flake.speed;
        flake.x += flake.drift + Math.sin(flake.y / 45) * 0.25;
        if (flake.y > h + 20) {
          flake.y = -20;
          flake.x = Math.random() * w;
        }
        if (flake.x > w + 20) flake.x = -20;
        if (flake.x < -20) flake.x = w + 20;
      }
      ctx.globalAlpha = 1;
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    const onResize = () => {
      w = canvas.width = window.innerWidth;
      h = canvas.height = window.innerHeight;
    };
    window.addEventListener("resize", onResize);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", onResize);
    };
  }, []);
  return <canvas ref={ref} className="h-full w-full" />;
}

function LoadingOverlay({ message }: { message: string }) {
  return (
    <div className="loading-overlay">
      <div className="loading-spinner" />
      <p className="funny-msg">{message}</p>
    </div>
  );
}

export function Browser() {
  const [tabs, setTabs] = useState<TabInfo[]>([{ id: 1, entry: HOME_ENTRY }]);
  const [active, setActive] = useState(1);
  const [titles, setTitles] = useState<Record<number, string>>({});
  const [entries, setEntries] = useState<Record<number, string>>({});
  const [bookmarks, setBookmarks] = useState<Bookmark[]>([]);
  const [ready, setReady] = useState(false);
  const [manage, setManage] = useState(false);
  const [showIntro, setShowIntro] = useState(false);
  const [extensions, setExtensions] = useState<BrowserExtension[]>([]);
  const nextId = useRef(2);

  useEffect(() => {
    void listExtensions().then(setExtensions).catch((error) => console.error("Could not load extensions", error));
  }, []);

  const changeExtensions = (next: BrowserExtension[]) => {
    setExtensions(next);
    for (const extension of next) void saveExtension(extension).catch((error) => console.error("Could not save extension", error));
    for (const extension of extensions) {
      if (!next.some((item) => item.id === extension.id)) void deleteExtension(extension.id).catch((error) => console.error("Could not delete extension", error));
    }
  };

  useEffect(() => {
    try {
      const t = JSON.parse(localStorage.getItem(TABS_KEY) || "null") as { tabs: string[]; active: number } | null;
      if (t && t.tabs.length) {
        const list = t.tabs.map((entry, i) => ({ id: i + 1, entry }));
        nextId.current = list.length + 1;
        setTabs(list);
        setActive(list[Math.min(t.active, list.length - 1)]?.id ?? 1);
      }
      setBookmarks(JSON.parse(localStorage.getItem(BM_KEY) || "[]") as Bookmark[]);
      if (!localStorage.getItem(INTRO_KEY)) setShowIntro(true);
    } catch {
      /* ignore */
    }
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    const list = tabs.map((t) => entries[t.id] ?? t.entry);
    localStorage.setItem(TABS_KEY, JSON.stringify({ tabs: list, active: tabs.findIndex((t) => t.id === active) }));
  }, [tabs, entries, active, ready]);

  const saveBm = (b: Bookmark[]) => {
    setBookmarks(b);
    localStorage.setItem(BM_KEY, JSON.stringify(b));
  };
  const newTab = (entry = HOME_ENTRY) => {
    const id = nextId.current++;
    setTabs((t) => [...t, { id, entry }]);
    setActive(id);
  };
  const closeTab = (id: number) => {
    setTabs((t) => {
      const i = t.findIndex((x) => x.id === id);
      const rest = t.filter((x) => x.id !== id);
      if (!rest.length) {
        const nid = nextId.current++;
        setActive(nid);
        return [{ id: nid, entry: HOME_ENTRY }];
      }
      if (id === active) setActive((rest[Math.max(0, i - 1)] ?? rest[0]!).id);
      return rest;
    });
  };

  return (
    <>
      {showIntro && <IntroScreen onDone={() => setShowIntro(false)} />}
      <div className="browser-window">
        <div className="flex items-end gap-2 overflow-x-auto bg-chrome px-3 pt-2">
          <div className="mb-2 flex flex-none gap-1.5">
            <span className="h-3 w-3 rounded-full bg-destructive/80" />
            <span className="h-3 w-3 rounded-full bg-primary/80" />
            <span className="h-3 w-3 rounded-full bg-chart-4/80" />
          </div>
          {tabs.map((t) => (
            <div
              key={t.id}
              role="tab"
              aria-selected={t.id === active}
              onClick={() => setActive(t.id)}
              className={`tab-chip ml-1 cursor-pointer ${t.id === active ? "" : "opacity-60 hover:opacity-90"}`}
            >
              <Globe className="h-3.5 w-3.5 shrink-0 text-primary" />
              <span className="truncate">{titles[t.id] || "New tab"}</span>
              <button
                aria-label="Close tab"
                className="ml-auto rounded p-0.5 hover:bg-secondary"
                onClick={(e) => {
                  e.stopPropagation();
                  closeTab(t.id);
                }}
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          ))}
          <button aria-label="New tab" className="chrome-btn mb-1 flex-none" onClick={() => newTab()}>
            <Plus className="h-4 w-4" />
          </button>
        </div>
        {tabs.map((t) => (
          <BrowserTab
            key={t.id}
            initial={t.entry}
            hidden={t.id !== active}
            bookmarks={bookmarks}
            extensions={extensions}
            onExtensionsChange={changeExtensions}
            onBookmarks={saveBm}
            onManage={() => setManage(true)}
            onInfo={(title, entry) => {
              setTitles((x) => (x[t.id] === title ? x : { ...x, [t.id]: title }));
              setEntries((x) => (x[t.id] === entry ? x : { ...x, [t.id]: entry }));
            }}
          />
        ))}
        {manage && (
          <div className="absolute inset-0 z-50 grid place-items-center bg-background/80 p-4" onClick={() => setManage(false)}>
            <div className="w-full max-w-lg rounded-xl border bg-card p-4" onClick={(e) => e.stopPropagation()}>
              <div className="mb-3 flex items-center justify-between">
                <h2 className="font-display text-lg font-semibold text-foreground">Bookmarks</h2>
                <button className="chrome-btn" aria-label="Close" onClick={() => setManage(false)}>
                  <X className="h-4 w-4" />
                </button>
              </div>
              {!bookmarks.length && <p className="text-sm text-muted-foreground">No bookmarks yet. Press the star to add one.</p>}
              <ul className="max-h-[60vh] space-y-2 overflow-y-auto">
                {bookmarks.map((b, i) => (
                  <li key={b.url + i} className="flex items-center gap-2">
                    <input
                      className="min-w-0 flex-1 rounded-md border bg-secondary px-2 py-1 text-sm text-foreground outline-none"
                      value={b.title}
                      aria-label="Bookmark name"
                      onChange={(e) => saveBm(bookmarks.map((x, j) => (j === i ? { ...x, title: e.target.value } : x)))}
                    />
                    <button className="chrome-btn" aria-label="Open" onClick={() => { newTab(b.url); setManage(false); }}>
                      <ArrowRight className="h-4 w-4" />
                    </button>
                    <button className="chrome-btn" aria-label="Delete bookmark" onClick={() => saveBm(bookmarks.filter((_, j) => j !== i))}>
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </div>
    </>
  );
}

function BrowserTab({
  initial,
  hidden,
  bookmarks,
  extensions,
  onExtensionsChange,
  onBookmarks,
  onManage,
  onInfo,
}: {
  initial: string;
  hidden: boolean;
  bookmarks: Bookmark[];
  extensions: BrowserExtension[];
  onExtensionsChange: (extensions: BrowserExtension[]) => void;
  onBookmarks: (b: Bookmark[]) => void;
  onManage: () => void;
  onInfo: (title: string, entry: string) => void;
}) {
  const [stack, setStack] = useState<string[]>([HOME_ENTRY]);
  const [idx, setIdx] = useState(0);
  const [frameSrc, setFrameSrc] = useState<string | null>(null);
  const [frameKey, setFrameKey] = useState(0);
  const [title, setTitle] = useState("");
  const [loading, setLoading] = useState(false);
  const [funny, setFunny] = useState(pickFunny);
  const [swBlocked, setSwBlocked] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState("");
  const [engine, setEngine] = useState<Engine>("brave");
  const [addr, setAddr] = useState("");
  const [storeQuery, setStoreQuery] = useState("");
  const [userScripts, setUserScripts] = useState<UserScript[]>([]);
  const [scriptsReady, setScriptsReady] = useState(false);
  const [showUserscripts, setShowUserscripts] = useState(false);
  const [managerTab, setManagerTab] = useState<ManagerTab>("extensions");
  const [widget, setWidget] = useState<BrowserExtension | null>(null);
  const [showTools, setShowTools] = useState(false);
  const [showDiagnostics, setShowDiagnostics] = useState(false);
  const [siteIssue, setSiteIssue] = useState("");
  const [gameHint, setGameHint] = useState<"unity" | "canvas" | "none">("none");
  const [showLocalGame, setShowLocalGame] = useState(false);

  const frameRef = useRef<HTMLIFrameElement>(null);
  const pending = useRef(false);
  const stackRef = useRef(stack);
  const idxRef = useRef(idx);
  stackRef.current = stack;
  idxRef.current = idx;

  const current = stack[idx] ?? HOME_ENTRY;
  const view = classify(current);

  useEffect(() => {
    setUserScripts(readUserScripts());
    setScriptsReady(true);
  }, []);

  useEffect(() => {
    if (scriptsReady) window.localStorage.setItem(USERSCRIPTS_KEY, JSON.stringify(userScripts));
  }, [userScripts, scriptsReady]);

  useEffect(() => {
    const saved = window.localStorage.getItem("deka-engine");
    if (saved === "brave" || saved === "bing") setEngine(saved);
  }, []);
  useEffect(() => {
    setAddr(displayAddress(current));
  }, [current]);

  useEffect(() => {
    if (!loading) return;
    setFunny(pickFunny());
    const id = window.setInterval(() => setFunny(pickFunny()), 2200);
    return () => window.clearInterval(id);
  }, [loading, frameKey]);

  const openFrame = useCallback((entry: string) => {
    const v = classify(entry);
    if (v.kind === "page") {
      pending.current = true;
      setLoading(true);
      setSwBlocked(false);
      setSiteIssue("");
      setGameHint("none");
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

  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== window.location.origin) return;
      const d = e.data as { __px?: number; sw?: number; url?: string; title?: string; download?: string; name?: string; siteError?: string } | null;
      if (!d?.__px || e.source !== frameRef.current?.contentWindow) return;
      if (typeof d.siteError === "string") {
        setSiteIssue(d.siteError);
        setLoading(false);
        return;
      }
      if (typeof d.download === "string") {
        setDownloading(true);
        setDownloadError("");
        void saveDownload(d.download, d.name)
          .catch(() => setDownloadError("The file couldn't be downloaded. Try opening it first, then use the download button."))
          .finally(() => setDownloading(false));
        return;
      }
      if (d.sw) {
        setSwBlocked(true);
        setLoading(false);
        return;
      }
      if (typeof d.url !== "string") return;

      const destination = unwrapNestedProxy(d.url);
      setLoading(false);
      let host = "";
      try {
        host = new URL(destination).hostname;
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
        if (destination !== curUrl) {
          const copy = [...stackRef.current];
          copy[idxRef.current] = wrapEntry(destination);
          setStack(copy);
        }
        return;
      }
      if (destination === curUrl) return;
      let sameHost = false;
      try {
        sameHost = new URL(curUrl).hostname === host;
      } catch {
        /* ignore */
      }
      const next = [
        ...stackRef.current.slice(0, idxRef.current + 1),
        forced && sameHost ? FORCE_PREFIX + destination : destination,
      ];
      setStack(next);
      setIdx(next.length - 1);
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  const onFrameLoad = () => {
    setLoading(false);
    pending.current = false;
    let t = "";
    let bodyText = "";
    let doc: Document | null = null;
    try {
      doc = frameRef.current?.contentDocument ?? null;
      t = doc?.title ?? "";
      bodyText = doc?.body?.innerText ?? "";
    } catch {
      /* ignore */
    }
    const pageText = String(t + " " + bodyText).toLowerCase();
    const markup = doc?.documentElement?.innerHTML ?? "";
    const isUnity = /createUnityInstance|UnityLoader|unity-canvas|Unity WebGL Player|data-unity-webgl|\.(?:loader|framework)\.js/i.test(markup);
    setGameHint(isUnity ? "unity" : doc?.querySelector("canvas") ? "canvas" : "none");
    const isChallenge = /just a moment|verify (that )?you are human|security verification|checking your browser|performing security verification|captcha|cf-ray|cloudflare ray id/.test(pageText);
    if (isChallenge) {
      setSiteIssue("This site is asking for browser or human verification. The proxy preview cannot complete every verification flow.");
    } else if (/\b404\b|page not found|not found|access denied|\b403 forbidden\b|unable to connect|this site can.t be reached/.test(pageText)) {
      setSiteIssue("The page reports an access or not-found error. This may be the site's response rather than a browser crash.");
    } else {
      setSiteIssue("");
    }
    if (!t) {
      try {
        t = new URL(entryUrl(stackRef.current[idxRef.current] ?? "")).hostname;
      } catch {
        /* ignore */
      }
    }
    setTitle((prev) => prev || t || "Page");
    // Do not run user scripts on security challenge pages; they may interfere
    // with the site's own verification flow.
    if (!isChallenge) {
      const loadedUrl = entryUrl(stackRef.current[idxRef.current] ?? "");
      runUserScriptsInFrame(frameRef.current, userScripts, loadedUrl);
      runExtensionsInFrame(frameRef.current, extensions, loadedUrl);
    }
  };

  useEffect(() => {
    if (!loading) return;
    const id = window.setTimeout(() => setLoading(false), 20_000);
    return () => window.clearTimeout(id);
  }, [loading, frameKey]);

  useEffect(() => {
    if (initial !== HOME_ENTRY) navigate(initial);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (initial !== HOME_ENTRY) return;
    const q = new URLSearchParams(window.location.search).get("q");
    if (!q) return;
    window.history.replaceState(null, "", window.location.pathname);
    navigate(resolveInput(q, engine));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const changeEngine = (value: Engine) => {
    setEngine(value);
    window.localStorage.setItem("deka-engine", value);
  };

  const tabLabel =
    view.kind === "home"
      ? "New tab"
      : view.kind === "chrome-store"
        ? "Chrome Web Store"
        : view.kind === "yt-home" || view.kind === "yt-video"
        ? "YouTube"
        : view.kind === "sc-home" || view.kind === "sc-track"
          ? "SoundCloud"
          : title || "Loading…";

  useEffect(() => {
    onInfo(tabLabel, current);
  });

  const curUrl = view.kind === "home" || view.kind === "chrome-store" ? "" : entryUrl(current);
  let helperHost = "";
  try {
    helperHost = new URL(curUrl).hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    /* no site-specific helper on internal or invalid addresses */
  }
  const isSnokido = helperHost === "snokido.com" || helperHost.endsWith(".snokido.com");
  const isKahootSi = helperHost === "kahoot.si" || helperHost.endsWith(".kahoot.si");
  const marked = !!curUrl && bookmarks.some((x) => x.url === curUrl);
  const toggleMark = () => {
    if (!curUrl) return;
    onBookmarks(marked ? bookmarks.filter((x) => x.url !== curUrl) : [...bookmarks, { url: curUrl, title: tabLabel }]);
  };

  // True top-level navigation: no iframe and no server proxy. The app is left
  // in this tab, and the browser Back button returns to it.
  const openNormally = () => {
    if (!curUrl) return;
    try {
      const target = new URL(curUrl);
      if (target.protocol !== "https:" && target.protocol !== "http:") return;
      window.location.assign(target.href);
    } catch {
      setSiteIssue("That address could not be opened as a normal website URL.");
      setShowDiagnostics(true);
    }
  };

  const downloadCurrent = async () => {
    if (!curUrl || downloading) return;
    setDownloading(true);
    setDownloadError("");
    try {
      await saveDownload(curUrl);
    } catch {
      setDownloadError("The file couldn't be downloaded. Check that the address points to a file you can access.");
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className={hidden ? "hidden" : "flex min-h-0 flex-1 flex-col"}>
      <div className="flex items-center gap-1 border-b bg-card px-3 py-2">
        <button className="chrome-btn" onClick={() => go(-1)} disabled={idx === 0} aria-label="Back">
          <ArrowLeft className="h-4 w-4" />
        </button>
        <button className="chrome-btn" onClick={() => go(1)} disabled={idx >= stack.length - 1} aria-label="Forward">
          <ArrowRight className="h-4 w-4" />
        </button>
        <button className="chrome-btn" onClick={reload} disabled={view.kind === "home" || view.kind === "chrome-store"} aria-label="Reload">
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
        <button className="chrome-btn" onClick={toggleMark} disabled={!curUrl} aria-label={marked ? "Remove bookmark" : "Add bookmark"}>
          <Star className={`h-4 w-4 ${marked ? "fill-primary text-primary" : ""}`} />
        </button>
        <button className="chrome-btn" onClick={() => setShowLocalGame(true)} aria-label="Open local game files" title="Open a local HTML or ZIP game package">
          <FolderOpen className="h-4 w-4" />
        </button>
        <button className="chrome-btn" onClick={openNormally} disabled={!curUrl} aria-label="Open normally in this tab" title="Open directly in this tab (no proxy or embed)">
          <ExternalLink className="h-4 w-4" />
        </button>
        <div className="relative">
          <button className="chrome-btn" onClick={() => setShowTools((open) => !open)} aria-label="Tools" title="Tools" aria-expanded={showTools}>
            <Settings className={`h-4 w-4 ${downloading ? "animate-pulse" : ""}`} />
          </button>
          {showTools && (
            <div className="absolute right-0 top-full z-40 mt-2 w-48 rounded-lg border border-border bg-card p-1 text-card-foreground shadow-xl">
              <button className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-sm hover:bg-secondary disabled:cursor-not-allowed disabled:opacity-50" onClick={() => { setShowTools(false); void downloadCurrent(); }} disabled={!curUrl || downloading}>
                <Download className="h-4 w-4" />
                {downloading ? "Preparing download…" : "Downloads"}
              </button>
              <button className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-sm hover:bg-secondary" onClick={() => { setShowTools(false); setShowDiagnostics(true); }}>
                <ShieldCheck className="h-4 w-4" />
                Site helper & diagnostics
              </button>
              <button className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-sm hover:bg-secondary" onClick={() => { setShowTools(false); setManagerTab("extensions"); setShowUserscripts(true); }}>
                <Puzzle className="h-4 w-4" />
                Extensions & widgets ({extensions.length})
              </button>
              <button className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-sm hover:bg-secondary" onClick={() => { setShowTools(false); setManagerTab("scripts"); setShowUserscripts(true); }}>
                <Code2 className="h-4 w-4" />
                User Scripts ({userScripts.filter((script) => script.enabled).length})
              </button>
            </div>
          )}
        </div>
      </div>
      <div className="flex items-center gap-1 overflow-x-auto border-b bg-card px-3 py-1 text-xs">
        <button className="rounded px-2 py-0.5 text-muted-foreground hover:bg-secondary" onClick={onManage}>
          <BookmarkIcon className="mr-1 inline h-3 w-3" />
          Bookmarks
        </button>
        {bookmarks.map((b, i) => (
          <button
            key={b.url + i}
            className="max-w-[10rem] flex-none truncate rounded px-2 py-0.5 text-foreground hover:bg-secondary"
            onClick={() => navigate(b.url)}
            title={b.url}
          >
            {b.title || b.url}
          </button>
        ))}
      </div>

      {downloadError && (
        <div role="alert" className="flex items-center gap-3 border-b bg-card px-3 py-2 text-sm text-card-foreground">
          <span className="flex-1">{downloadError}</span>
          <button type="button" className="rounded px-2 py-1 hover:bg-secondary" onClick={() => setDownloadError("")}>Dismiss</button>
        </div>
      )}

      <div className={`relative min-h-0 flex-1 ${view.kind === "page" ? "bg-viewport" : "bg-background"}`}>
        {showDiagnostics && (
          <div className="absolute inset-0 z-30 overflow-y-auto bg-background/95 p-4 sm:p-6">
            <div className="mx-auto max-w-xl rounded-xl border border-border bg-card p-5 text-card-foreground shadow-xl">
              <div className="mb-4 flex items-center justify-between gap-3">
                <h2 className="flex items-center gap-2 text-lg font-semibold"><ShieldCheck className="h-5 w-5 text-primary" /> Site diagnostics</h2>
                <button type="button" className="chrome-btn" onClick={() => setShowDiagnostics(false)} aria-label="Close diagnostics"><X className="h-4 w-4" /></button>
              </div>
              <p className="break-all text-sm"><strong>Address:</strong> {curUrl || "Deka Browser home"}</p>
              <p className="mt-3 text-sm"><strong>Loading method:</strong> {view.kind === "page" ? "Proxy preview inside an iframe" : "Built-in page"}</p>
              <p className="mt-3 text-sm"><strong>Current finding:</strong> {siteIssue || (loading ? "The page is still loading." : view.kind === "page" ? "No known verification or error message detected. Some failures are not visible to the parent page." : "No website error to diagnose on this screen.")}</p>
              {isSnokido && (
                <div className="mt-4 rounded-lg border border-border bg-secondary/50 p-3 text-sm">
                  <p className="font-medium">Game compatibility helper</p>
                  <p className="mt-1 text-muted-foreground">Browser games can depend on large JavaScript bundles, audio, keyboard input, fullscreen, and assets from other hosts. The proxy may rewrite or block something the game needs. Try opening Snokido as a normal page in this same tab so Chrome handles the game directly.</p>
                  <button type="button" className="mt-3 inline-flex items-center gap-2 rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground" onClick={openNormally} disabled={!curUrl}>
                    <ExternalLink className="h-4 w-4" /> Open game normally
                  </button>
                </div>
              )}
              {isKahootSi && (
                <div role="alert" className="mt-4 rounded-lg border border-destructive/40 bg-destructive/5 p-3 text-sm">
                  <p className="font-medium">Domain safety warning</p>
                  <p className="mt-1 text-muted-foreground">kahoot.si is not Kahoot!’s official domain. An independent scan has raised concerns about this site, so don’t enter your password or personal information there. Use the official Kahoot! service instead.</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button type="button" className="rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground" onClick={() => navigate("https://kahoot.com")}>Open official Kahoot!</button>
                    <button type="button" className="rounded-md border border-border px-3 py-2 text-sm hover:bg-secondary" onClick={() => navigate("https://kahoot.it")}>Join a game</button>
                  </div>
                </div>
              )}
              {!isSnokido && !isKahootSi && (
                <p className="mt-4 rounded-lg bg-secondary/50 p-3 text-sm text-muted-foreground">Site helper: this page has no special rule. Use “Open normally in this tab” to test it outside the proxy, or retry the proxy preview to compare behavior.</p>
              )}
              {gameHint !== "none" && (
                <div className="mt-4 rounded-lg border border-border bg-secondary/50 p-3 text-sm">
                  <p className="font-medium">{gameHint === "unity" ? "Unity WebGL game detected" : "Canvas-based web content detected"}</p>
                  <p className="mt-1 text-muted-foreground">{gameHint === "unity" ? "The proxy now preserves common Unity loader/framework scripts and Build assets instead of rewriting their runtime code. If loading still stalls, the game may require cross-origin isolation, a direct browser session, or asset hosts that the proxy cannot reproduce." : "Canvas games often need working keyboard focus, audio after a user click, and fullscreen or pointer-lock permission. Click inside the game first; if it still fails, compare with normal browser navigation."}</p>
                </div>
              )}
              <div className="mt-4 rounded-lg bg-secondary/70 p-3 text-sm">
                <p className="font-medium">Native Browser Mode</p>
                <p className="mt-1 text-muted-foreground">Open the site as a normal top-level page in this same browser tab. It will not be embedded or routed through Deka's proxy, so the website can use the browser's regular JavaScript, storage, cookies, redirects, and verification flow. This temporarily leaves Deka Browser; use the browser Back button to return.</p>
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                <button type="button" className="inline-flex items-center gap-2 rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground disabled:opacity-50" onClick={openNormally} disabled={!curUrl}>
                  <ExternalLink className="h-4 w-4" /> Open normally in this tab
                </button>
                <button type="button" className="rounded-md border border-border px-3 py-2 text-sm hover:bg-secondary" onClick={() => { setShowDiagnostics(false); reload(); }}>Retry proxy preview</button>
              </div>
            </div>
          </div>
        )}
        {loading && <div className="loading-bar" />}
        {loading && view.kind === "page" && <LoadingOverlay message={funny} />}

        {view.kind === "chrome-store" && (
          <div className="home-surface flex h-full flex-col items-center justify-center gap-6 overflow-y-auto bg-background px-4 py-10">
            <div className="text-center">
              <Puzzle className="mx-auto mb-3 h-10 w-10 text-primary" />
              <h1 className="font-display text-3xl font-bold text-foreground">Chrome Web Store</h1>
              <p className="mt-2 max-w-lg text-sm text-muted-foreground">
                Install compatible extensions, open popup widgets, and run page scripts. Chrome-only features aren't available inside a website.
              </p>
            </div>
            <form
              className="address-field h-12 w-full max-w-xl flex-none font-sans text-base"
              onSubmit={(e) => {
                e.preventDefault();
                const q = storeQuery.trim();
                if (q) navigate("https://chromewebstore.google.com/search/" + encodeURIComponent(q));
              }}
            >
              <Search className="h-4 w-4 text-muted-foreground" />
              <input
                value={storeQuery}
                onChange={(e) => setStoreQuery(e.target.value)}
                placeholder="Search Chrome extensions"
                aria-label="Search Chrome Web Store"
                className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-muted-foreground"
              />
              <button type="submit" className="rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground">Search</button>
            </form>
            <div className="grid w-full max-w-xl grid-cols-1 gap-3 sm:grid-cols-2">
              <button className="quick-tile" onClick={() => navigate("https://chromewebstore.google.com")}>
                <Puzzle className="h-5 w-5 text-primary" />
                Browse store home
              </button>
              <button className="quick-tile" onClick={() => { setManagerTab("extensions"); setShowUserscripts(true); }}>
                <Plus className="h-5 w-5 text-primary" />
                Install & manage extensions
              </button>
            </div>
          </div>
        )}

        {view.kind === "home" && (
          <div className="home-surface flex h-full flex-col items-center justify-center gap-8 overflow-y-auto bg-background px-4 py-10">
            <div className="text-center">
              <h1 className="font-display text-5xl font-bold tracking-tight text-foreground sm:text-6xl glow-text">
                Deka<span className="text-primary"> Browser</span>
              </h1>
              <p className="mt-2 font-mono text-sm text-muted-foreground">Search or open any website. Holiday mode is on. ❄</p>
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
            <div className="grid w-full max-w-4xl grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-7">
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

        {view.kind === "page" && swBlocked && (
          <div role="alert" className="absolute inset-x-0 top-0 z-10 flex flex-wrap items-center gap-3 border-b border-border bg-card px-4 py-2 text-sm text-card-foreground">
            <span className="flex-1">
              This site is a proxy itself and needs a background helper that can't run inside Deka Browser. Type the site you want straight into the address bar instead.
            </span>
            <button type="button" className="rounded-md bg-primary px-3 py-1 text-primary-foreground" onClick={() => setSwBlocked(false)}>
              Dismiss
            </button>
          </div>
        )}

        {view.kind === "page" && siteIssue && !showDiagnostics && (
          <div role="status" className="absolute inset-x-0 top-0 z-10 flex flex-wrap items-center gap-3 border-b border-border bg-card px-4 py-2 text-sm text-card-foreground">
            <span className="flex-1">{siteIssue}</span>
            <button type="button" className="rounded-md border border-border px-3 py-1 hover:bg-secondary" onClick={() => setShowDiagnostics(true)}>Details</button>
            <button type="button" className="rounded-md bg-primary px-3 py-1 text-primary-foreground" onClick={openNormally}>Open normally</button>
          </div>
        )}

        {widget && <ExtensionWidget extension={widget} onClose={() => setWidget(null)} />}

        {view.kind === "page" && frameSrc && (
          <iframe
            key={frameKey}
            ref={frameRef}
            src={frameSrc}
            title="Web page"
            allow="autoplay; fullscreen; clipboard-write; encrypted-media; picture-in-picture; gamepad; screen-wake-lock"
            allowFullScreen
            onLoad={onFrameLoad}
            sandbox="allow-scripts allow-same-origin allow-forms allow-modals allow-downloads allow-presentation allow-pointer-lock allow-orientation-lock"
            className="h-full w-full border-0"
          />
        )}

        {view.kind === "yt-home" && (
          <YouTubePanel
            query={view.q}
            onOpen={navigate}
            onFallback={(url) => navigate(FORCE_PREFIX + url)}
          />
        )}
        {view.kind === "yt-video" && (
          <YouTubePanel
            videoId={view.id}
            query=""
            onOpen={navigate}
            onFallback={(url) => navigate(FORCE_PREFIX + url)}
          />
        )}
        {view.kind === "sc-home" && (
          <SoundCloudPanel
            query={view.q}
            onOpen={navigate}
            onFallback={(url) => navigate(FORCE_PREFIX + url)}
          />
        )}
        {view.kind === "sc-track" && (
          <SoundCloudPanel
            trackUrl={view.url}
            query=""
            onOpen={navigate}
            onFallback={(url) => navigate(FORCE_PREFIX + url)}
          />
        )}
      </div>
      {showLocalGame && <LocalGameViewer onClose={() => setShowLocalGame(false)} />}
      {showUserscripts && (
        <UserscriptManager
          scripts={userScripts}
          onChange={setUserScripts}
          extensions={extensions}
          onExtensionsChange={onExtensionsChange}
          initialTab={managerTab}
          onOpenWidget={(extension) => { setWidget(extension); setShowUserscripts(false); }}
          onClose={() => setShowUserscripts(false)}
        />
      )}
    </div>
  );
}
