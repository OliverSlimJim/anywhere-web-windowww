import { useCallback, useEffect, useMemo, useState } from "react";
import { Film,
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
  UserRound,
  X,
} from "lucide-react";

import { Browser } from "@/components/browser/Browser";
import { OsWindow } from "./OsWindow";
import { ArcadeApp } from "./apps/ArcadeApp";
import { CalculatorApp } from "./apps/CalculatorApp";
import { CalendarApp } from "./apps/CalendarApp";
import { FilesApp } from "./apps/FilesApp";
import { GalleryApp } from "./apps/GalleryApp";
import { GameLibraryApp } from "./apps/GameLibraryApp";
import { GoblinClickerApp } from "./apps/GoblinClickerApp";
import { HtmlStudioApp } from "./apps/HtmlStudioApp";
import { MusicApp } from "./apps/MusicApp";
import { MoviesApp } from "./apps/MoviesApp";
import { NotesApp } from "./apps/NotesApp";
import { SettingsApp } from "./apps/SettingsApp";
import { SystemMonitorApp } from "./apps/SystemMonitorApp";
import { TerminalApp } from "./apps/TerminalApp";
import { ThemeWorkshopApp } from "./apps/ThemeWorkshopApp";
import {
  type AppId,
  type DekaPreferences,
  DEFAULT_PREFERENCES,
  PREFERENCES_KEY,
  normalizePreferences,
} from "./os-config";

type DesktopWindow = {
  id: AppId;
  x: number;
  y: number;
  width: number;
  height: number;
  z: number;
  open: boolean;
  minimized: boolean;
  maximized: boolean;
};

type AppDefinition = {
  id: AppId;
  name: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
};

const APPS: AppDefinition[] = [
  { id: "movies", name: "Movies", description: "Archive films & streams", icon: Film },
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
  movies: { id: "movies", x: 100, y: 50, width: 920, height: 620, z: 15, open: false, minimized: false, maximized: false },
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
  "html-studio": { id: "html-studio", x: 200, y: 60, width: 800, height: 600, z: 10, open: false, minimized: false, maximized: false },
  "game-library": { id: "game-library", x: 180, y: 55, width: 820, height: 600, z: 10, open: false, minimized: false, maximized: false },
  "theme-workshop": { id: "theme-workshop", x: 260, y: 80, width: 640, height: 520, z: 10, open: false, minimized: false, maximized: false },
  "system-monitor": { id: "system-monitor", x: 300, y: 100, width: 560, height: 480, z: 10, open: false, minimized: false, maximized: false },
};

function BootScreen({ onDone }: { onDone: () => void }) {
  useEffect(() => {
    const t = window.setTimeout(onDone, 1200);
    return () => window.clearTimeout(t);
  }, [onDone]);
  return (
    <div className="fixed inset-0 z-[200] grid place-items-center bg-background text-foreground">
      <div className="text-center">
        <p className="font-display text-3xl font-bold tracking-tight">DEKA</p>
        <p className="mt-2 text-xs uppercase tracking-[0.3em] text-muted-foreground">Systems online</p>
      </div>
    </div>
  );
}

export function DekaOS() {
  const [booting, setBooting] = useState(true);
  const [windows, setWindows] = useState<Record<AppId, DesktopWindow>>(INITIAL_WINDOWS);
  const [activeApp, setActiveApp] = useState<AppId>("browser");
  const [launcher, setLauncher] = useState(false);
  const [query, setQuery] = useState("");
  const [statusIdx, setStatusIdx] = useState(0);
  const [preferences, setPreferences] = useState<DekaPreferences>(DEFAULT_PREFERENCES);
  const [pinnedApps] = useState<AppId[]>(["browser", "movies", "files", "notes", "terminal"]);
  const [locked, setLocked] = useState(false);
  const [sessionUsername, setSessionUsername] = useState("");
  const [isGuest, setIsGuest] = useState(false);
  const [accountIsCloud, setAccountIsCloud] = useState(false);
  const [sessionPassword, setSessionPassword] = useState("");

  useEffect(() => {
    try {
      const raw = localStorage.getItem(PREFERENCES_KEY);
      if (raw) setPreferences(normalizePreferences(JSON.parse(raw)));
    } catch { /* ignore */ }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(PREFERENCES_KEY, JSON.stringify(preferences));
    } catch { /* ignore */ }
  }, [preferences]);

  useEffect(() => {
    const id = window.setInterval(() => setStatusIdx((i) => (i + 1) % STATUSES.length), 8000);
    return () => window.clearInterval(id);
  }, []);

  const appById = useMemo(() => Object.fromEntries(APPS.map((a) => [a.id, a])) as Record<AppId, AppDefinition>, []);

  const openApp = useCallback((id: AppId) => {
    setWindows((w) => {
      const maxZ = Math.max(...Object.values(w).map((x) => x.z), 10);
      return { ...w, [id]: { ...w[id], open: true, minimized: false, z: maxZ + 1 } };
    });
    setActiveApp(id);
    setLauncher(false);
  }, []);

  const focusApp = useCallback((id: AppId) => {
    setWindows((w) => {
      const maxZ = Math.max(...Object.values(w).map((x) => x.z), 10);
      return { ...w, [id]: { ...w[id], z: maxZ + 1, minimized: false } };
    });
    setActiveApp(id);
  }, []);

  const closeApp = useCallback((id: AppId) => {
    setWindows((w) => ({ ...w, [id]: { ...w[id], open: false } }));
  }, []);

  const patchWindow = useCallback((id: AppId, patch: Partial<DesktopWindow>) => {
    setWindows((w) => ({ ...w, [id]: { ...w[id], ...patch } }));
  }, []);

  const dockAction = useCallback((id: AppId) => {
    const state = windows[id];
    if (!state.open) openApp(id);
    else if (state.minimized || activeApp !== id) focusApp(id);
    else patchWindow(id, { minimized: true });
  }, [windows, activeApp, openApp, focusApp, patchWindow]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return APPS;
    return APPS.filter((a) => a.name.toLowerCase().includes(q) || a.description.toLowerCase().includes(q));
  }, [query]);

  const renderApp = (id: AppId) => {
    switch (id) {
      case "browser": return <Browser />;
      case "notes": return <NotesApp />;
      case "files": return <FilesApp />;
      case "terminal": return <TerminalApp />;
      case "calculator": return <CalculatorApp />;
      case "settings": return <SettingsApp preferences={preferences} onChange={setPreferences} />;
      case "arcade": return <ArcadeApp chaosMode={preferences.chaosMode} onSecret={() => undefined} />;
      case "goblin-clicker": return <GoblinClickerApp />;
      case "movies": return <MoviesApp />;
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

  return (
    <div className={`deka-os theme-${preferences.theme} accent-${preferences.accent} wallpaper-${preferences.wallpaper} relative h-full w-full overflow-hidden`}>
      {!booting && (
        <>
          <div className="desktop-icons absolute left-3 top-3 z-10 flex flex-col gap-2">
            {APPS.slice(0, 8).map((app) => (
              <button key={app.id} type="button" className="desktop-icon" onClick={() => openApp(app.id)}>
                <app.icon className="h-6 w-6" />
                <span>{app.name}</span>
              </button>
            ))}
          </div>

          {APPS.map((app) => {
            const win = windows[app.id];
            if (!win?.open) return null;
            return (
              <OsWindow
                key={app.id}
                title={app.name}
                icon={app.icon}
                x={win.x}
                y={win.y}
                width={win.width}
                height={win.height}
                z={win.z}
                minimized={win.minimized}
                maximized={win.maximized}
                opacity={preferences.windowOpacity}
                onFocus={() => focusApp(app.id)}
                onClose={() => closeApp(app.id)}
                onMinimize={() => patchWindow(app.id, { minimized: true })}
                onMaximize={() => patchWindow(app.id, { maximized: !win.maximized })}
                onMove={(x, y) => patchWindow(app.id, { x, y })}
                onResize={(width, height) => patchWindow(app.id, { width, height })}
              >
                {renderApp(app.id)}
              </OsWindow>
            );
          })}

          {launcher && (
            <div className="launcher-overlay absolute inset-0 z-[90] flex items-end justify-center bg-black/40 p-6 pb-24" onClick={() => setLauncher(false)}>
              <div className="launcher-panel w-full max-w-2xl rounded-2xl border bg-card p-4" onClick={(e) => e.stopPropagation()}>
                <div className="mb-3 flex items-center gap-2 rounded-xl border px-3 py-2">
                  <Search className="h-4 w-4 opacity-60" />
                  <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search apps" className="min-w-0 flex-1 bg-transparent text-sm outline-none" />
                </div>
                <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                  {filtered.map((app) => (
                    <button key={app.id} type="button" className="launcher-app" onClick={() => openApp(app.id)}>
                      <app.icon className="h-6 w-6" />
                      <span className="text-xs">{app.name}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          <div className="dock absolute bottom-3 left-1/2 z-[80] flex -translate-x-1/2 items-center gap-1 rounded-2xl border bg-card/90 px-2 py-1.5 shadow-lg backdrop-blur">
            <button type="button" className="dock-btn" onClick={() => setLauncher((v) => !v)} aria-label="Launcher">
              <Grid2X2 className="h-5 w-5" />
            </button>
            {pinnedApps.map((id) => {
              const app = appById[id];
              if (!app) return null;
              return (
                <button key={id} type="button" className="dock-btn" onClick={() => dockAction(id)} aria-label={app.name}>
                  <app.icon className="h-5 w-5" />
                </button>
              );
            })}
            <button type="button" className="dock-btn" onClick={() => openApp("settings")} aria-label="Settings">
              <Settings className="h-5 w-5" />
            </button>
          </div>

          <div className="status-line absolute left-3 right-3 top-2 z-[70] flex items-center justify-between text-[11px] text-muted-foreground">
            <span className="truncate">{STATUSES[statusIdx]}</span>
            <span className="flex items-center gap-2">
              <UserRound className="h-3.5 w-3.5" />
              {preferences.userName}
            </span>
          </div>
        </>
      )}
      {booting && <BootScreen onDone={() => setBooting(false)} />}
    </div>
  );
}
