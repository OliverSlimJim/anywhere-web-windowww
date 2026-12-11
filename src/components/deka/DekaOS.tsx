import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity,
  Calculator,
  CalendarDays,
  Code2,
  FileText,
  FolderOpen,
  Gamepad2,
  Globe2,
  Grid2X2,
  Images,
  LockKeyhole,
  Music,
  Palette,
  Power,
  Search,
  Settings,
  Snowflake,
  Sparkles,
  TerminalSquare,
  Wifi,
  WifiOff,
  type LucideIcon,
} from "lucide-react";

import { Browser } from "@/components/browser/Browser";
import { CalculatorApp } from "./apps/CalculatorApp";
import { CalendarApp } from "./apps/CalendarApp";
import { GalleryApp } from "./apps/GalleryApp";
import { HtmlStudioApp } from "./apps/HtmlStudioApp";
import { GameLibraryApp } from "./apps/GameLibraryApp";
import { GoblinClickerApp } from "./apps/GoblinClickerApp";
import { ThemeWorkshopApp } from "./apps/ThemeWorkshopApp";
import { SystemMonitorApp } from "./apps/SystemMonitorApp";
import { FilesApp } from "./apps/FilesApp";
import { NotesApp } from "./apps/NotesApp";
import { SettingsApp } from "./apps/SettingsApp";
import { TerminalApp } from "./apps/TerminalApp";
import { ArcadeApp } from "./apps/ArcadeApp";
import { MusicApp } from "./apps/MusicApp";
import { OsWindow, type DesktopWindow } from "./OsWindow";
import {
  DEFAULT_PREFERENCES,
  PREFERENCES_KEY,
  normalizePreferences,
  type AppId,
  type DekaPreferences,
} from "./os-config";
import {
  isDekaAccountsConfigured,
  loginDekaAccount,
  logoutDekaAccount,
  registerDekaAccount,
  restoreDekaAccount,
} from "@/lib/deka-account";

type AppDefinition = {
  id: AppId;
  name: string;
  description: string;
  icon: LucideIcon;
};

const APPS: AppDefinition[] = [
  { id: "browser", name: "Browser", description: "Hardened web channel", icon: Globe2 },
  { id: "notes", name: "Notes", description: "Local notes", icon: FileText },
  { id: "files", name: "Files", description: "On-device files", icon: FolderOpen },
  { id: "terminal", name: "Terminal", description: "Command interface", icon: TerminalSquare },
  { id: "calculator", name: "Calculator", description: "Local calculator", icon: Calculator },
  { id: "settings", name: "Settings", description: "System settings", icon: Settings },
  { id: "arcade", name: "Arcade", description: "Training modules", icon: Gamepad2 },
  { id: "goblin-clicker", name: "Core Clicker", description: "Idle production engine", icon: Activity },
  { id: "music", name: "Music", description: "Local audio", icon: Music },
  { id: "calendar", name: "Calendar", description: "Local calendar", icon: CalendarDays },
  { id: "gallery", name: "Gallery", description: "Image viewer", icon: Images },
  { id: "html-studio", name: "HTML Studio", description: "Edit and preview HTML", icon: Code2 },
  { id: "game-library", name: "Game Library", description: "Sandboxed HTML games", icon: Gamepad2 },
  { id: "theme-workshop", name: "Theme Workshop", description: "Appearance", icon: Palette },
  { id: "system-monitor", name: "System Monitor", description: "Session diagnostics", icon: Activity },
];

const STATUSES = [
  "All systems combat-ready",
  "Hardened desktop online",
  "Proxy channel locked",
  "Local storage secured",
  "Window manager engaged",
  "Session integrity locked",
  "Core services armed",
  "Awaiting command",
  "Full operational control",
  "DEKA online — no compromise",
] as const;

const INITIAL_WINDOWS: Record<AppId, DesktopWindow> = {
  browser: { id: "browser", x: 160, y: 40, width: 960, height: 640, z: 20, open: false, minimized: false, maximized: false },
  notes: { id: "notes", x: 220, y: 70, width: 720, height: 540, z: 10, open: false, minimized: false, maximized: false },
  files: { id: "files", x: 250, y: 80, width: 760, height: 540, z: 10, open: false, minimized: false, maximized: false },
  terminal: { id: "terminal", x: 280, y: 100, width: 680, height: 440, z: 10, open: false, minimized: false, maximized: false },
  calculator: { id: "calculator", x: 340, y: 70, width: 360, height: 540, z: 10, open: false, minimized: false, maximized: false },
  settings: { id: "settings", x: 240, y: 60, width: 700, height: 580, z: 10, open: false, minimized: false, maximized: false },
  arcade: { id: "arcade", x: 180, y: 50, width: 760, height: 570, z: 10, open: false, minimized: false, maximized: false },
  "goblin-clicker": { id: "goblin-clicker", x: 150, y: 35, width: 900, height: 700, z: 10, open: false, minimized: false, maximized: false },
  music: { id: "music", x: 300, y: 90, width: 520, height: 420, z: 10, open: false, minimized: false, maximized: false },
  calendar: { id: "calendar", x: 250, y: 70, width: 560, height: 570, z: 10, open: false, minimized: false, maximized: false },
  gallery: { id: "gallery", x: 160, y: 50, width: 850, height: 620, z: 10, open: false, minimized: false, maximized: false },
  "html-studio": { id: "html-studio", x: 100, y: 35, width: 1080, height: 680, z: 10, open: false, minimized: false, maximized: false },
  "game-library": { id: "game-library", x: 170, y: 55, width: 900, height: 620, z: 10, open: false, minimized: false, maximized: false },
  "theme-workshop": { id: "theme-workshop", x: 230, y: 60, width: 720, height: 600, z: 10, open: false, minimized: false, maximized: false },
  "system-monitor": { id: "system-monitor", x: 250, y: 70, width: 700, height: 570, z: 10, open: false, minimized: false, maximized: false },
};

function fitWindow(windowState: DesktopWindow): DesktopWindow {
  const availableWidth = Math.max(320, window.innerWidth);
  const availableHeight = Math.max(340, window.innerHeight - 104);
  const width = Math.min(windowState.width, availableWidth - 16);
  const height = Math.min(windowState.height, availableHeight - 16);
  return {
    ...windowState,
    width,
    height,
    x: Math.max(4, Math.min(windowState.x, availableWidth - width - 4)),
    y: Math.max(4, Math.min(windowState.y, availableHeight - height - 4)),
  };
}

function BootScreen({ onDone }: { onDone: () => void }) {
  return (
    <button type="button" className="deka-boot" onClick={onDone} aria-label="Skip startup">
      <div className="deka-boot-mark"><span>D</span></div>
      <p className="font-display text-4xl font-bold tracking-tight text-foreground">DEKA <span className="text-primary">OS</span></p>
      <p className="mt-2 font-mono text-[11px] uppercase tracking-[0.3em] text-muted-foreground">Hardened desktop environment online</p>
      <div className="deka-boot-progress"><span /></div>
      <p className="mt-4 font-mono text-[10px] text-muted-foreground">Arming core services…</p>
    </button>
  );
}

export function DekaOS() {
  const [windows, setWindows] = useState<Record<AppId, DesktopWindow>>(INITIAL_WINDOWS);
  const [activeApp, setActiveApp] = useState<AppId>("browser");
  const [preferences, setPreferences] = useState<DekaPreferences>(DEFAULT_PREFERENCES);
  const [preferencesReady, setPreferencesReady] = useState(false);
  const [sessionUsername, setSessionUsername] = useState("");
  const [isGuest, setIsGuest] = useState(false);
  const [sessionPassword, setSessionPassword] = useState("");
  const [accountMode, setAccountMode] = useState<"login" | "register">("login");
  const [accountBusy, setAccountBusy] = useState(false);
  const [accountIsCloud, setAccountIsCloud] = useState(false);
  const [loginUsername, setLoginUsername] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [loginError, setLoginError] = useState("");
  const [unlockPassword, setUnlockPassword] = useState("");
  const [unlockError, setUnlockError] = useState("");
  const [startOpen, setStartOpen] = useState(false);
  const [quickOpen, setQuickOpen] = useState(false);
  const [locked, setLocked] = useState(false);
  const [booting, setBooting] = useState(true);
  const [launcherQuery, setLauncherQuery] = useState("");
  const [pinnedApps] = useState<AppId[]>(["browser", "files", "notes", "terminal"]);
  const [time, setTime] = useState<Date | null>(null);
  const [statusIndex, setStatusIndex] = useState(0);
  const [online, setOnline] = useState(typeof navigator !== "undefined" ? navigator.onLine : true);
  const [zCounter, setZCounter] = useState(30);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(PREFERENCES_KEY);
      if (raw) setPreferences(normalizePreferences(JSON.parse(raw)));
    } catch { /* ignore */ }
    setPreferencesReady(true);
    try {
      const restored = restoreDekaAccount();
      if (restored && typeof restored === "object" && restored !== null && "username" in (restored as object)) {
        setSessionUsername(String((restored as { username?: string }).username || ""));
        setAccountIsCloud(true);
      }
    } catch { /* no cloud session */ }
  }, []);

  useEffect(() => {
    if (!preferencesReady) return;
    try { localStorage.setItem(PREFERENCES_KEY, JSON.stringify(preferences)); } catch { /* ignore */ }
  }, [preferences, preferencesReady]);

  useEffect(() => {
    setTime(new Date());
    const clock = window.setInterval(() => setTime(new Date()), 30000);
    const status = window.setInterval(() => setStatusIndex((i) => (i + 1) % STATUSES.length), 12000);
    const onOnline = () => setOnline(true);
    const onOffline = () => setOnline(false);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.clearInterval(clock);
      window.clearInterval(status);
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, []);

  useEffect(() => {
    const t = window.setTimeout(() => setBooting(false), 1600);
    return () => window.clearTimeout(t);
  }, []);

  const appById = useMemo(() => Object.fromEntries(APPS.map((a) => [a.id, a])) as Record<AppId, AppDefinition>, []);

  const openApp = useCallback((id: AppId) => {
    setZCounter((z) => z + 1);
    setWindows((prev) => ({
      ...prev,
      [id]: fitWindow({ ...prev[id], open: true, minimized: false, z: zCounter + 1 }),
    }));
    setActiveApp(id);
    setStartOpen(false);
  }, [zCounter]);

  const focusApp = useCallback((id: AppId) => {
    setZCounter((z) => z + 1);
    setWindows((prev) => ({
      ...prev,
      [id]: { ...prev[id], z: zCounter + 1, minimized: false },
    }));
    setActiveApp(id);
  }, [zCounter]);

  const closeApp = useCallback((id: AppId) => {
    setWindows((prev) => ({ ...prev, [id]: { ...prev[id], open: false, minimized: false, maximized: false } }));
  }, []);

  const patchWindow = useCallback((id: AppId, patch: Partial<DesktopWindow>) => {
    setWindows((prev) => ({ ...prev, [id]: { ...prev[id], ...patch } }));
  }, []);

  const dockAction = useCallback((id: AppId) => {
    const state = windows[id];
    if (!state.open) openApp(id);
    else if (state.minimized || activeApp !== id) focusApp(id);
    else patchWindow(id, { minimized: true });
  }, [windows, activeApp, openApp, focusApp, patchWindow]);

  const filteredApps = useMemo(() => {
    const q = launcherQuery.trim().toLowerCase();
    if (!q) return APPS;
    return APPS.filter((a) => a.name.toLowerCase().includes(q) || a.description.toLowerCase().includes(q));
  }, [launcherQuery]);

  const renderApp = (id: AppId) => {
    switch (id) {
      case "browser": return <Browser />;
      case "notes": return <NotesApp key={isGuest ? "guest" : "regular"} storageScope={isGuest ? "guest" : "regular"} />;
      case "files": return <FilesApp key={isGuest ? "guest" : "regular"} storageScope={isGuest ? "guest" : "regular"} />;
      case "terminal": return <TerminalApp />;
      case "calculator": return <CalculatorApp />;
      case "settings": return <SettingsApp preferences={preferences} userName={sessionUsername} onChange={setPreferences} />;
      case "arcade": return <ArcadeApp chaosMode={preferences.chaosMode} onSecret={() => undefined} />;
      case "goblin-clicker": return <GoblinClickerApp userName={sessionUsername || preferences.userName} />;
      case "music": return <MusicApp />;
      case "calendar": return <CalendarApp />;
      case "gallery": return <GalleryApp />;
      case "html-studio": return <HtmlStudioApp />;
      case "game-library": return <GameLibraryApp />;
      case "theme-workshop": return <ThemeWorkshopApp preferences={preferences} onChange={setPreferences} />;
      case "system-monitor": return <SystemMonitorApp />;
      default: return null;
    }
  };

  if (!sessionUsername && !isGuest) {
    return (
      <div className="deka-os grid h-full place-items-center bg-background text-foreground">
        <form
          className="deka-login-card w-full max-w-sm"
          onSubmit={async (event) => {
            event.preventDefault();
            setAccountBusy(true);
            setLoginError("");
            try {
              if (accountMode === "register") {
                await registerDekaAccount(loginUsername, loginPassword);
              } else if (isDekaAccountsConfigured()) {
                await loginDekaAccount(loginUsername, loginPassword);
                setAccountIsCloud(true);
              }
              setSessionUsername(loginUsername.trim() || "User");
              setSessionPassword(loginPassword);
              setPreferences((p) => ({ ...p, userName: loginUsername.trim() || p.userName }));
            } catch (error) {
              setLoginError(error instanceof Error ? error.message : "Sign-in failed.");
            } finally {
              setAccountBusy(false);
            }
          }}
        >
          <span className="deka-login-mark">D</span>
          <h1 className="font-display text-2xl font-semibold">DEKA OS</h1>
          <p className="text-xs text-muted-foreground">Authenticate or continue as guest</p>
          <label className="deka-login-field"><span>Username</span><input value={loginUsername} onChange={(e) => setLoginUsername(e.target.value)} autoComplete="username" required /></label>
          <label className="deka-login-field"><span>Password</span><input type="password" value={loginPassword} onChange={(e) => setLoginPassword(e.target.value)} autoComplete="current-password" required /></label>
          {loginError && <p role="alert" className="text-xs text-destructive">{loginError}</p>}
          <button type="submit" className="deka-login-submit" disabled={accountBusy}>{accountMode === "register" ? "Create account" : "Sign in"}</button>
          <button type="button" className="text-xs text-muted-foreground underline" onClick={() => setAccountMode(accountMode === "login" ? "register" : "login")}>{accountMode === "login" ? "Need an account? Register" : "Have an account? Sign in"}</button>
          <button type="button" className="text-xs text-primary" onClick={() => { setIsGuest(true); setSessionUsername(preferences.userName || "Guest"); }}>Continue as guest</button>
        </form>
      </div>
    );
  }

  const themeClass = `theme-${preferences.theme} wallpaper-${preferences.wallpaper} accent-${preferences.accent}`;

  return (
    <div className={`deka-os ${themeClass} ${preferences.reduceMotion ? "reduce-motion" : ""}`} style={{ ["--deka-window-opacity" as string]: `${preferences.windowOpacity}%` }}>
      <div className="deka-wallpaper" aria-hidden="true" />
      {preferences.snow && !preferences.reduceMotion && (
        <div className="deka-snow" aria-hidden="true">
          {Array.from({ length: 18 }, (_, index) => (
            <span key={index} style={{ left: `${(index * 37 + 11) % 100}%`, animationDelay: `${-(index % 14) * 0.8}s`, animationDuration: `${9 + (index % 7)}s`, opacity: 0.2 + (index % 5) * 0.1 }} />
          ))}
        </div>
      )}

      <header className="deka-topbar">
        <button type="button" className="deka-mini-mark" onClick={() => setStartOpen((v) => !v)} aria-label="Open launcher">D</button>
        <div className="ml-3 flex min-w-0 flex-1 items-center gap-2">
          <Sparkles className="h-3.5 w-3.5 text-primary" />
          <span className="truncate text-xs font-semibold tracking-wide">DEKA OS</span>
          <span className="hidden text-[10px] text-muted-foreground sm:inline">· {STATUSES[statusIndex]}</span>
        </div>
        <div className="ml-auto flex items-center gap-1">
          <span className="topbar-icon" title={online ? "Online" : "Offline"}>{online ? <Wifi className="h-4 w-4" /> : <WifiOff className="h-4 w-4" />}</span>
          <button type="button" className="topbar-icon" onClick={() => setQuickOpen((v) => !v)} aria-label="Quick settings"><Settings className="h-4 w-4" /></button>
          <span className="px-2 font-mono text-xs tabular-nums">{time ? time.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "--:--"}</span>
        </div>
      </header>

      <main className="deka-desktop">
        <div className="desktop-icons">
          {APPS.slice(0, 8).map((app) => (
            <button key={app.id} type="button" className="desktop-icon" onClick={() => openApp(app.id)}>
              <span className="desktop-icon-art"><app.icon className="h-5 w-5" /></span>
              <span>{app.name}</span>
            </button>
          ))}
        </div>

        <aside className="desktop-summary" aria-label="Desktop summary">
          <div className="flex items-center gap-2 text-[10px] font-medium uppercase tracking-[0.2em] text-primary"><Sparkles className="h-3 w-3" /> DEKA OS</div>
          <p className="mt-5 font-display text-3xl font-semibold text-foreground">{time ? time.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "--:--"}</p>
          <p className="mt-1 text-xs text-muted-foreground">{time ? time.toLocaleDateString([], { weekday: "long", month: "long", day: "numeric" }) : "Loading"}</p>
          <div className="my-5 h-px bg-border/70" />
          <p className="text-sm text-foreground">Operator <span className="text-primary">{sessionUsername || preferences.userName}</span></p>
          <p className="mt-2 max-w-56 text-xs leading-5 text-muted-foreground">Hardened local workspace with proxied web access.</p>
          <div className="mt-5 flex items-center gap-2 rounded-lg border bg-card/60 px-3 py-2 text-[11px] text-muted-foreground"><span className="h-1.5 w-1.5 rounded-full bg-chart-4" /> Systems combat-ready</div>
          <div className="deka-status-widget" aria-live="polite">
            <span className="deka-status-dot" aria-hidden="true" />
            <div className="deka-status-copy">
              <span className="deka-status-label">STATUS</span>
              <span className="deka-status-message" key={statusIndex}>{STATUSES[statusIndex]}</span>
            </div>
          </div>
        </aside>

        {APPS.map((app) => {
          const state = windows[app.id];
          if (!state.open || state.minimized) return null;
          return (
            <OsWindow key={app.id} state={state} title={app.name} icon={app.icon} active={activeApp === app.id} onFocus={() => focusApp(app.id)} onChange={(patch) => patchWindow(app.id, patch)} onClose={() => closeApp(app.id)}>
              {renderApp(app.id)}
            </OsWindow>
          );
        })}
      </main>

      {(startOpen || quickOpen) && (
        <button type="button" className="deka-menu-backdrop" aria-label="Close menu" onClick={() => { setStartOpen(false); setQuickOpen(false); }} />
      )}

      {startOpen && (
        <div className="deka-start-menu" role="dialog" aria-label="App launcher">
          <div className="mb-3 flex items-center gap-3">
            <span className="deka-avatar">{(sessionUsername || "U").slice(0, 1).toUpperCase()}</span>
            <div>
              <p className="text-sm font-semibold">{sessionUsername}</p>
              <p className="text-[10px] text-muted-foreground">{isGuest ? "Guest session" : accountIsCloud ? "Cloud account" : "Local session"}</p>
            </div>
          </div>
          <label className="launcher-search">
            <Search className="h-4 w-4 text-muted-foreground" />
            <input value={launcherQuery} onChange={(e) => setLauncherQuery(e.target.value)} placeholder="Search apps" className="min-w-0 flex-1 bg-transparent text-sm outline-none" />
          </label>
          <div className="mt-3 max-h-72 space-y-1 overflow-y-auto">
            {filteredApps.map((app) => (
              <button key={app.id} type="button" className="launcher-app" onClick={() => openApp(app.id)}>
                <span className="launcher-app-icon"><app.icon className="h-4 w-4" /></span>
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium">{app.name}</span>
                  <span className="block truncate text-[10px] text-muted-foreground">{app.description}</span>
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {quickOpen && (
        <div className="deka-quick-panel" role="dialog" aria-label="Quick settings">
          <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Quick controls</p>
          <button type="button" className={`quick-setting ${preferences.snow ? "quick-setting-on" : ""}`} onClick={() => setPreferences((p) => ({ ...p, snow: !p.snow }))}>
            <Snowflake className="h-4 w-4" /><span>Snow</span><span>{preferences.snow ? "On" : "Off"}</span>
          </button>
          <button type="button" className={`quick-setting mt-2 ${preferences.reduceMotion ? "quick-setting-on" : ""}`} onClick={() => setPreferences((p) => ({ ...p, reduceMotion: !p.reduceMotion }))}>
            <Activity className="h-4 w-4" /><span>Reduce motion</span><span>{preferences.reduceMotion ? "On" : "Off"}</span>
          </button>
          <button type="button" className={`quick-setting mt-2 ${preferences.chaosMode ? "quick-setting-on" : ""}`} onClick={() => setPreferences((p) => ({ ...p, chaosMode: !p.chaosMode }))}>
            <Power className="h-4 w-4" /><span>Performance mode</span><span>{preferences.chaosMode ? "On" : "Off"}</span>
          </button>
          <button type="button" className="quick-setting mt-2" onClick={() => openApp("settings")}>
            <Settings className="h-4 w-4" /><span>Open Settings</span><span />
          </button>
        </div>
      )}

      <nav className="deka-dock" aria-label="Dock">
        <button type="button" className="dock-button" onClick={() => setStartOpen((v) => !v)} aria-label="Launcher"><Grid2X2 className="h-5 w-5" /></button>
        <span className="dock-divider" />
        {pinnedApps.map((id) => {
          const app = appById[id];
          const state = windows[id];
          if (!app) return null;
          return (
            <button key={id} type="button" className={`dock-button ${state.open && !state.minimized ? "dock-button-active" : ""}`} onClick={() => dockAction(id)} title={app.name} aria-label={app.name}>
              <app.icon className="h-5 w-5" />
              {state.open && <span className={`dock-running-dot ${state.minimized ? "opacity-30" : ""}`} />}
            </button>
          );
        })}
        <span className="dock-divider" />
        <button type="button" className="dock-button hidden sm:inline-flex" onClick={() => setLocked(true)} aria-label="Lock desktop"><LockKeyhole className="h-4 w-4" /></button>
      </nav>

      {locked && (
        <div className="deka-lock-screen">
          <form className="deka-login-card" onSubmit={async (event) => {
            event.preventDefault();
            if (isGuest) { setLocked(false); setUnlockPassword(""); setUnlockError(""); return; }
            if (sessionPassword) {
              if (unlockPassword === sessionPassword) { setLocked(false); setUnlockPassword(""); setUnlockError(""); }
              else setUnlockError("Password does not match this session.");
              return;
            }
            try {
              await loginDekaAccount(sessionUsername, unlockPassword);
              setLocked(false); setUnlockPassword(""); setUnlockError("");
            } catch (error) {
              setUnlockError(error instanceof Error ? error.message : "Unlock failed.");
            }
          }}>
            <span className="deka-login-mark">D</span>
            <p className="text-xs text-muted-foreground">Locked</p>
            <h2 className="font-display text-2xl font-semibold text-foreground">{sessionUsername}</h2>
            {!isGuest && <label className="deka-login-field"><span>Password</span><input type="password" value={unlockPassword} onChange={(e) => setUnlockPassword(e.target.value)} required /></label>}
            {unlockError && <p role="alert" className="text-xs text-destructive">{unlockError}</p>}
            <button type="submit" className="deka-login-submit">{isGuest ? "Return to desktop" : "Unlock"}</button>
            <button type="button" className="text-xs text-muted-foreground underline" onClick={() => {
              logoutDekaAccount();
              setSessionUsername(""); setIsGuest(false); setAccountIsCloud(false); setSessionPassword(""); setLocked(false); setWindows(INITIAL_WINDOWS);
            }}>Sign out</button>
          </form>
        </div>
      )}

      {booting && <BootScreen onDone={() => setBooting(false)} />}
    </div>
  );
}
