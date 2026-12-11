import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import {
  ArrowRight,
  Bookmark,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Plus,
  RotateCw,
  X,
} from "lucide-react";

import { CHROME_STORE_ENTRY, DIRECT_PREFIX, FORCE_PREFIX, classify, displayAddress, entryUrl } from "@/lib/browser-routing";
import { shouldLoadDirect } from "@/lib/direct-hosts";
import { ENGINES, HOME_ENTRY, resolveInput, toProxyUrl, unwrapNestedProxy, type Engine } from "@/lib/proxy-url";
import { YouTubePanel, SoundCloudPanel } from "./MediaPanels";
import "./browser-chrome.css";

type Bookmark = { url: string; title: string };

const LOADING_MESSAGES = [
  "Establishing secure channel…",
  "Routing through hardened proxy…",
  "Resolving remote host…",
  "Negotiating TLS…",
  "Fetching document…",
  "Systems armed",
  "Channel locked",
] as const;

type TabInfo = { id: number; entry: string };

const TABS_KEY = "deka-tabs";
const BM_KEY = "deka-bookmarks";

export function Browser() {
  const [tabs, setTabs] = useState<TabInfo[]>([{ id: 1, entry: HOME_ENTRY }]);
  const [active, setActive] = useState(1);
  const [entries, setEntries] = useState<Record<number, string>>({ 1: HOME_ENTRY });
  const [titles, setTitles] = useState<Record<number, string>>({ 1: "New tab" });
  const [bookmarks, setBookmarks] = useState<Bookmark[]>([]);
  const [manage, setManage] = useState(false);
  const [ready, setReady] = useState(false);
  const idRef = useRef(1);

  useEffect(() => {
    try {
      const t = JSON.parse(localStorage.getItem(TABS_KEY) || "null") as { tabs: string[]; active: number } | null;
      if (t?.tabs?.length) {
        const list = t.tabs.map((entry, i) => ({ id: i + 1, entry }));
        idRef.current = list.length;
        setTabs(list);
        setActive(list[Math.min(Math.max(0, t.active), list.length - 1)]!.id);
        setEntries(Object.fromEntries(list.map((x) => [x.id, x.entry])));
      }
      const b = JSON.parse(localStorage.getItem(BM_KEY) || "null");
      if (Array.isArray(b)) setBookmarks(b);
    } catch { /* ignore */ }
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    const list = tabs.map((t) => entries[t.id] ?? t.entry);
    localStorage.setItem(TABS_KEY, JSON.stringify({ tabs: list, active: tabs.findIndex((t) => t.id === active) }));
  }, [tabs, entries, active, ready]);

  const saveBm = (b: Bookmark[]) => {
    setBookmarks(b);
    try { localStorage.setItem(BM_KEY, JSON.stringify(b)); } catch { /* ignore */ }
  };

  const newTab = (entry = HOME_ENTRY) => {
    const id = ++idRef.current;
    setTabs((t) => [...t, { id, entry }]);
    setEntries((e) => ({ ...e, [id]: entry }));
    setActive(id);
  };
  const closeTab = (id: number) => {
    setTabs((t) => {
      if (t.length <= 1) return t;
      const next = t.filter((x) => x.id !== id);
      if (id === active) setActive(next[next.length - 1]!.id);
      return next;
    });
  };

  return (
    <div className="flex h-full flex-col bg-background text-foreground">
      <div className="flex items-end gap-0.5 border-b bg-secondary/40 px-2 pt-1">
        {tabs.map((t) => (
          <div key={t.id} role="tab" aria-selected={t.id === active} onClick={() => setActive(t.id)} className={`tab-chip ml-1 cursor-pointer ${t.id === active ? "" : "opacity-60 hover:opacity-90"}`}>
            <span className="truncate">{titles[t.id] || "New tab"}</span>
            <button aria-label="Close tab" className="ml-auto rounded p-0.5 hover:bg-secondary" onClick={(e) => { e.stopPropagation(); closeTab(t.id); }}>
              <X className="h-3 w-3" />
            </button>
          </div>
        ))}
        <button aria-label="New tab" className="chrome-btn mb-1 flex-none" onClick={() => newTab()}><Plus className="h-4 w-4" /></button>
      </div>
      {tabs.map((t) => (
        <BrowserTab
          key={t.id}
          initial={t.entry}
          hidden={t.id !== active}
          bookmarks={bookmarks}
          onBookmarks={saveBm}
          onManage={() => setManage(true)}
          onPopup={(url) => newTab(url)}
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
              <button className="chrome-btn" aria-label="Close" onClick={() => setManage(false)}><X className="h-4 w-4" /></button>
            </div>
            {!bookmarks.length && <p className="text-sm text-muted-foreground">No bookmarks yet.</p>}
            <ul className="max-h-[60vh] space-y-2 overflow-y-auto">
              {bookmarks.map((b, i) => (
                <li key={i} className="flex items-center gap-2 rounded-lg border px-2 py-1.5 text-sm">
                  <span className="min-w-0 flex-1 truncate">{b.title || b.url}</span>
                  <button className="chrome-btn" aria-label="Open" onClick={() => { newTab(b.url); setManage(false); }}><ArrowRight className="h-4 w-4" /></button>
                  <button className="chrome-btn" aria-label="Remove" onClick={() => saveBm(bookmarks.filter((_, j) => j !== i))}><X className="h-4 w-4" /></button>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}

function BrowserTab({
  initial, hidden, bookmarks, onBookmarks, onManage, onInfo, onPopup,
}: {
  initial: string; hidden: boolean; bookmarks: Bookmark[]; onBookmarks: (b: Bookmark[]) => void; onManage: () => void; onInfo: (title: string, entry: string) => void; onPopup: (url: string) => void;
}) {
  const [stack, setStack] = useState<string[]>([initial]);
  const [idx, setIdx] = useState(0);
  const [addr, setAddr] = useState("");
  const [engine, setEngine] = useState<Engine>("google");
  const [loading, setLoading] = useState(false);
  const [loadMsg, setLoadMsg] = useState(0);
  const [title, setTitle] = useState("");
  const [frameKey, setFrameKey] = useState(0);
  const frameRef = useRef<HTMLIFrameElement>(null);
  const pending = useRef(false);
  const stackRef = useRef(stack);
  const idxRef = useRef(idx);
  stackRef.current = stack;
  idxRef.current = idx;

  const current = stack[idx] ?? HOME_ENTRY;
  const view = classify(current);
  const isDirect =
    current.startsWith(DIRECT_PREFIX) ||
    (view.kind === "page" && shouldLoadDirect(view.url));

  const openFrame = useCallback((entry: string) => {
    pending.current = true;
    setLoading(true);
    setFrameKey((k) => k + 1);
    setAddr(displayAddress(entry));
  }, []);

  const navigate = useCallback((entry: string) => {
    let e = entry;
    if (!e.startsWith(FORCE_PREFIX) && !e.startsWith(DIRECT_PREFIX)) {
      try {
        const raw = entryUrl(e);
        if (/^https?:/i.test(raw) && shouldLoadDirect(raw)) e = DIRECT_PREFIX + raw;
      } catch { /* ignore */ }
    }
    const next = [...stackRef.current.slice(0, idxRef.current + 1), e];
    setStack(next);
    setIdx(next.length - 1);
    openFrame(e);
  }, [openFrame]);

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
      const d = e.data as { __px?: number; url?: string; title?: string; open?: string; direct?: string } | null;
      if (!d?.__px || e.source !== frameRef.current?.contentWindow) return;
      if (typeof d.open === "string" && d.open) {
        try {
          const href = unwrapNestedProxy(d.open);
          if (/^https?:/i.test(href)) onPopup(href);
        } catch { /* ignore */ }
        return;
      }
      if (typeof d.direct === "string" && d.direct) {
        try {
          const href = unwrapNestedProxy(d.direct);
          if (/^https?:/i.test(href)) {
            const next = DIRECT_PREFIX + href;
            const copy = [...stackRef.current];
            copy[idxRef.current] = next;
            setStack(copy);
            setLoading(true);
            setFrameKey((k) => k + 1);
            setAddr(href);
          }
        } catch { /* ignore */ }
        return;
      }
      if (typeof d.url !== "string") return;
      const destination = unwrapNestedProxy(d.url);
      setLoading(false);
      let host = "";
      try { host = new URL(destination).hostname; } catch { /* ignore */ }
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
      const next = [...stackRef.current.slice(0, idxRef.current + 1), destination];
      setStack(next);
      setIdx(next.length - 1);
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [onPopup]);

  useEffect(() => {
    if (!loading) return;
    const id = window.setTimeout(() => setLoading(false), 20_000);
    return () => window.clearTimeout(id);
  }, [loading, frameKey]);

  useEffect(() => {
    if (initial !== HOME_ENTRY) navigate(initial);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const tabLabel =
    view.kind === "home" ? "New tab"
    : view.kind === "chrome-store" ? "Chrome Web Store"
    : view.kind === "yt-home" || view.kind === "yt-video" ? "YouTube"
    : view.kind === "sc-home" || view.kind === "sc-track" || view.kind === "sc-playlist" || view.kind === "sc-artist" ? "SoundCloud"
    : title || "Loading…";

  useEffect(() => { onInfo(tabLabel, current); });

  const curUrl = view.kind === "home" || view.kind === "chrome-store" ? "" : entryUrl(current);
  const marked = !!curUrl && bookmarks.some((x) => x.url === curUrl);
  const toggleMark = () => {
    if (!curUrl) return;
    onBookmarks(marked ? bookmarks.filter((x) => x.url !== curUrl) : [...bookmarks, { url: curUrl, title: tabLabel }]);
  };

  useEffect(() => {
    if (!loading) return;
    const id = window.setInterval(() => setLoadMsg((m) => (m + 1) % LOADING_MESSAGES.length), 1200);
    return () => window.clearInterval(id);
  }, [loading]);

  const frameSrc =
    view.kind !== "page" ? "about:blank"
    : isDirect ? view.url
    : toProxyUrl(view.url);

  return (
    <div className={`flex min-h-0 flex-1 flex-col ${hidden ? "hidden" : ""}`}>
      <div className="browser-toolbar flex items-center gap-1 border-b px-2 py-1.5">
        <button type="button" className="chrome-btn" disabled={idx <= 0} onClick={() => go(-1)} aria-label="Back"><ChevronLeft className="h-4 w-4" /></button>
        <button type="button" className="chrome-btn" disabled={idx >= stack.length - 1} onClick={() => go(1)} aria-label="Forward"><ChevronRight className="h-4 w-4" /></button>
        <button type="button" className="chrome-btn" onClick={reload} aria-label="Reload"><RotateCw className="h-4 w-4" /></button>
        <form onSubmit={submit} className="address-field mx-1 flex h-9 min-w-0 flex-1 items-center gap-2 rounded-full border px-3 text-sm">
          <input value={addr} onChange={(e) => setAddr(e.target.value)} placeholder="Search or enter address" className="min-w-0 flex-1 bg-transparent outline-none" />
        </form>
        <select value={engine} onChange={(e) => setEngine(e.target.value as Engine)} className="chrome-btn hidden h-9 text-xs sm:inline-flex" aria-label="Search engine">
          {Object.keys(ENGINES).map((k) => <option key={k} value={k}>{k}</option>)}
        </select>
        <button type="button" className="chrome-btn" onClick={toggleMark} aria-label="Bookmark" disabled={!curUrl}>
          <Bookmark className={`h-4 w-4 ${marked ? "fill-primary text-primary" : ""}`} />
        </button>
        <button type="button" className="chrome-btn" onClick={onManage} aria-label="Bookmarks"><Bookmark className="h-4 w-4 opacity-50" /></button>
      </div>
      <div className="relative min-h-0 flex-1">
        {view.kind === "page" && isDirect && (
          <div className="border-b border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-100">
            <strong className="font-semibold">Direct frame</strong>
            <span className="opacity-90"> — Auth / protected site: not proxied. Stays in this window (no real-browser tab). Some sites still block embedding.</span>
          </div>
        )}
        {loading && view.kind === "page" && (
          <div className="absolute inset-0 z-10 grid place-items-center bg-background/80 text-sm text-muted-foreground">
            <div className="flex items-center gap-2"><Loader2 className="h-4 w-4 animate-spin" />{LOADING_MESSAGES[loadMsg]}</div>
          </div>
        )}
        {view.kind === "home" && (
          <div className="browser-home home-surface flex h-full flex-col items-center justify-center gap-6 p-6">
            <div className="browser-home-frame" aria-hidden="true" />
            <p className="font-display text-3xl font-bold tracking-tight">DEKA <span className="text-primary">Browser</span></p>
            <p className="text-xs uppercase tracking-[0.25em] text-muted-foreground">Hardened channel online</p>
          </div>
        )}
        {view.kind === "chrome-store" && <div className="grid h-full place-items-center text-sm text-muted-foreground">Chrome Web Store panel</div>}
        {view.kind === "yt-home" && <YouTubePanel query={view.q} onOpen={navigate} onFallback={(url) => navigate(FORCE_PREFIX + url)} />}
        {view.kind === "yt-video" && <YouTubePanel videoId={view.id} query="" onOpen={navigate} onFallback={(url) => navigate(FORCE_PREFIX + url)} />}
        {view.kind === "sc-home" && <SoundCloudPanel query={view.q} onOpen={navigate} onFallback={(url) => navigate(FORCE_PREFIX + url)} />}
        {view.kind === "sc-track" && <SoundCloudPanel trackUrl={view.url} query="" onOpen={navigate} onFallback={(url) => navigate(FORCE_PREFIX + url)} />}
        {view.kind === "sc-playlist" && <SoundCloudPanel playlistUrl={view.url} query="" onOpen={navigate} onFallback={(url) => navigate(FORCE_PREFIX + url)} />}
        {view.kind === "sc-artist" && <SoundCloudPanel artistUrl={view.url} query="" onOpen={navigate} onFallback={(url) => navigate(FORCE_PREFIX + url)} />}
        {view.kind === "page" && (
          <iframe key={frameKey} ref={frameRef} src={frameSrc} title="Web page" allow="autoplay; fullscreen; clipboard-write; encrypted-media; picture-in-picture" allowFullScreen onLoad={() => setLoading(false)} sandbox="allow-scripts allow-same-origin allow-forms allow-modals allow-downloads allow-presentation" className="h-full w-full border-0" />
        )}
      </div>
    </div>
  );
}
