import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AppWindow,
  Bell,
  Calculator,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Code2,
  Images,
  Palette,
  Activity,
  Clock3,
  FileText,
  FolderOpen,
  Globe2,
  Grid2X2,
  LockKeyhole,
  Power,
  Gamepad2,
  Bug,
  Music,
  Trophy,
  X,
  Search,
  Settings,
  Star,
  SlidersHorizontal,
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
import { OsWindow, type DesktopWindow } from "./OsWindow";
import {
  DEFAULT_PREFERENCES,
  PREFERENCES_KEY,
  normalizePreferences,
  type AppId,
  type DekaPreferences,
} from "./os-config";
import { isDekaAccountsConfigured, loginDekaAccount, logoutDekaAccount, registerDekaAccount, restoreDekaAccount, saveDekaCloudData } from "@/lib/deka-account";

type AppDefinition = {
  id: AppId;
  name: string;
  description: string;
  icon: LucideIcon;
};

const APPS: AppDefinition[] = [
  { id: "browser", name: "Deka Browser", description: "Explore the web without leaving DEKA", icon: Globe2 },
  { id: "notes", name: "Notes", description: "Ideas and reminders, saved locally", icon: FileText },
  { id: "files", name: "Files", description: "Your private on-device file shelf", icon: FolderOpen },
  { id: "terminal", name: "Terminal", description: "A tiny command line for DEKA", icon: TerminalSquare },
  { id: "calculator", name: "Calculator", description: "Quick math, no distractions", icon: Calculator },
  { id: "settings", name: "Settings", description: "Color, wallpaper, and motion", icon: Settings },
  { id: "arcade", name: "Arcade", description: "Mini-games and tiny adventures", icon: Gamepad2 },
  { id: "goblin-clicker", name: "Goblin Clicker", description: "Click, upgrade, and build a goblin empire", icon: Bug },
  { id: "music", name: "Music", description: "Play audio files from your device", icon: Music },
  { id: "calendar", name: "Calendar", description: "Browse dates in a local calendar", icon: CalendarDays },
  { id: "gallery", name: "Gallery", description: "Preview images from your device", icon: Images },
  { id: "html-studio", name: "HTML Studio", description: "Edit, preview, and download HTML", icon: Code2 },
  { id: "game-library", name: "Game Library", description: "Run local HTML games safely", icon: Gamepad2 },
  { id: "theme-workshop", name: "Theme Workshop", description: "Customize DEKA's look", icon: Palette },
  { id: "system-monitor", name: "System Monitor", description: "Browser-safe system diagnostics", icon: Activity },
];

const ACHIEVEMENTS = [
  { id: "first-app", name: "App Explorer", description: "Open your first app.", rarity: "Common" },
  { id: "app-browser", name: "Web Wanderer", description: "Open Deka Browser.", rarity: "Common" },
  { id: "app-notes", name: "Thought Collector", description: "Open Notes.", rarity: "Common" },
  { id: "app-files", name: "File Finder", description: "Open Files.", rarity: "Common" },
  { id: "app-terminal", name: "Command Curious", description: "Visit the Terminal.", rarity: "Uncommon" },
  { id: "app-calculator", name: "Math Wizard", description: "Open Calculator.", rarity: "Common" },
  { id: "app-settings", name: "Personal Touch", description: "Open Settings.", rarity: "Common" },
  { id: "arcade-open", name: "Arcade Rookie", description: "Enter the Arcade.", rarity: "Common" },
  { id: "app-music", name: "DJ DEKA", description: "Open Music.", rarity: "Uncommon" },
  { id: "app-count-4", name: "Multitasker", description: "Explore four different apps.", rarity: "Uncommon" },
  { id: "app-count-8", name: "Desktop Dominator", description: "Explore every app.", rarity: "Epic" },
  { id: "pet-friend", name: "Pet Friend", description: "Say hello to your desktop pet.", rarity: "Common" },
  { id: "pet-regular", name: "Best Buds", description: "Visit your desktop pet again.", rarity: "Rare" },
  { id: "chaos-on", name: "Chaos Unleashed", description: "Turn on Chaos mode.", rarity: "Uncommon" },
  { id: "chaos-legend", name: "Agent of Chaos", description: "Keep the chaos going.", rarity: "Epic" },
  { id: "online-again", name: "Back Online", description: "Reconnect to the internet.", rarity: "Uncommon" },
  { id: "night-owl", name: "Night Owl", description: "Check DEKA late in the evening.", rarity: "Rare" },
  { id: "early-bird", name: "Early Bird", description: "Start DEKA early in the morning.", rarity: "Rare" },
  { id: "theme-horror", name: "Spooky Season", description: "Choose the Horror theme.", rarity: "Rare" },
  { id: "theme-pixel", name: "Pixel Perfect", description: "Choose the Pixel theme.", rarity: "Rare" },
  { id: "secret-curious", name: "Curiosity Detected", description: "You found a little DEKA secret.", rarity: "Legendary" },
  { id: "all-apps", name: "DEKA Completionist", description: "Unlock the app explorer set.", rarity: "Legendary" },
] as const;

const RANDOM_NOTIFICATIONS = [
  { title: "System memo", message: "A tiny pixel has been promoted to senior pixel." },
  { title: "Friendly reminder", message: "Your desktop appreciates being visited." },
  { title: "DEKA weather", message: "100% chance of pixels. Slight chance of snacks." },
  { title: "Breaking news", message: "Local calculator still excellent at arithmetic." },
  { title: "Maintenance note", message: "The dust bunnies have been asked to work remotely." },
  { title: "Secret signal", message: "If you are reading this, you are reading this." },
  { title: "System status", message: "Everything is under control. Probably." },
  { title: "Desktop bulletin", message: "A background window is thinking about becoming a foreground window." },
  { title: "Pet update", message: "Your desktop creature sends a tiny wave." },
  { title: "Achievement hint", message: "Try opening different apps. DEKA notices." },
  { title: "Fun fact", message: "The word 'queue' is just Q followed by four silent letters waiting in line." },
  { title: "Important", message: "Please thank your keyboard for its service." },
  { title: "Arcade report", message: "The high-score goblin has entered the building." },
  { title: "Storage report", message: "No floppy disks were harmed in this notification." },
  { title: "Mystery ping", message: "Something somewhere just made a very tiny beep. Probably." },
  { title: "DEKA tip", message: "You can customize the look of your desktop in Settings." },
  { title: "Unscheduled fun", message: "This notification has no practical purpose. Enjoy." },
  { title: "System joke", message: "Why did the computer get glasses? To improve its web sight." },
  { title: "Rare transmission", message: "The desktop says: you're doing great. Keep exploring." },
  { title: "Pixel report", message: "All pixels accounted for. One is on coffee break." },
] as const;

const DESKTOP_STATUSES = [
  "I'm sowrry teach teach",
  "Suddap",
  "IM TUNG TUNG SAHERE",
  "loading the loading",
  "A chud is 1 letter away from chad, all that needs to change is U",
  "System.exe has stopped having a normal day",
  "Please wait while I wait",
  "404: brain not found",
  "The vibes are buffering",
  "Certified desktop moment",
  "I put the pro in procrastinate",
  "Have you tried turning your thoughts off and on again?",
  "Task failed successfully",
  "Currently doing absolutely something",
  "This status is status-ing",
  "Windows? I barely know her",
  "Loading... emotionally",
  "No thoughts, just desktop",
  "The computer is computer-ing",
  "Everything is probably fine",
] as const;

const INITIAL_WINDOWS: Record<AppId, DesktopWindow> = {
  browser: { id: "browser", x: 180, y: 44, width: 960, height: 640, z: 20, open: false, minimized: false, maximized: false },
  notes: { id: "notes", x: 230, y: 70, width: 720, height: 540, z: 10, open: false, minimized: false, maximized: false },
  files: { id: "files", x: 260, y: 85, width: 760, height: 540, z: 10, open: false, minimized: false, maximized: false },
  terminal: { id: "terminal", x: 290, y: 100, width: 680, height: 440, z: 10, open: false, minimized: false, maximized: false },
  calculator: { id: "calculator", x: 350, y: 70, width: 360, height: 540, z: 10, open: false, minimized: false, maximized: false },
  settings: { id: "settings", x: 250, y: 60, width: 700, height: 580, z: 10, open: false, minimized: false, maximized: false },
  arcade: { id: "arcade", x: 180, y: 55, width: 760, height: 570, z: 10, open: false, minimized: false, maximized: false },
  "goblin-clicker": { id: "goblin-clicker", x: 160, y: 35, width: 900, height: 700, z: 10, open: false, minimized: false, maximized: false },
  music: { id: "music", x: 300, y: 90, width: 520, height: 420, z: 10, open: false, minimized: false, maximized: false },
  calendar: { id: "calendar", x: 260, y: 70, width: 560, height: 570, z: 10, open: false, minimized: false, maximized: false },
  gallery: { id: "gallery", x: 170, y: 50, width: 850, height: 620, z: 10, open: false, minimized: false, maximized: false },
  "html-studio": { id: "html-studio", x: 100, y: 35, width: 1080, height: 680, z: 10, open: false, minimized: false, maximized: false },
  "game-library": { id: "game-library", x: 170, y: 55, width: 900, height: 620, z: 10, open: false, minimized: false, maximized: false },
  "theme-workshop": { id: "theme-workshop", x: 240, y: 60, width: 720, height: 600, z: 10, open: false, minimized: false, maximized: false },
  "system-monitor": { id: "system-monitor", x: 260, y: 70, width: 700, height: 570, z: 10, open: false, minimized: false, maximized: false },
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

function AmbientSnow() {
  return (
    <div className="deka-snow" aria-hidden="true">
      {Array.from({ length: 28 }, (_, index) => (
        <span
          key={index}
          style={{
            left: `${(index * 37 + 11) % 100}%`,
            animationDelay: `${-(index % 14) * 0.8}s`,
            animationDuration: `${9 + (index % 7)}s`,
            opacity: 0.2 + (index % 5) * 0.1,
          }}
        />
      ))}
    </div>
  );
}

function BootScreen({ onDone }: { onDone: () => void }) {
  return (
    <button type="button" className="deka-boot" onClick={onDone} aria-label="Skip DEKA OS startup">
      <div className="deka-boot-mark"><span>D</span></div>
      <p className="font-display text-4xl font-bold tracking-tight text-foreground">DEKA <span className="text-primary">OS</span></p>
      <p className="mt-2 font-mono text-[11px] uppercase tracking-[0.3em] text-muted-foreground">A little world in your browser</p>
      <div className="deka-boot-progress"><span /></div>
      <p className="mt-4 font-mono text-[10px] text-muted-foreground">Starting desktop services…</p>
    </button>
  );
}

function DesktopSummary({ time, userName, statusIndex }: { time: Date | null; userName: string; statusIndex: number }) {
  const hour = time?.getHours() ?? 12;
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  return (
    <aside className="desktop-summary" aria-label="Desktop summary">
      <div className="flex items-center gap-2 text-[10px] font-medium uppercase tracking-[0.2em] text-primary"><Sparkles className="h-3 w-3" /> Welcome home</div>
      <p className="mt-5 font-display text-3xl font-semibold text-foreground">{time ? time.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "--:--"}</p>
      <p className="mt-1 text-xs text-muted-foreground">{time ? time.toLocaleDateString([], { weekday: "long", month: "long", day: "numeric" }) : "Loading calendar"}</p>
      <div className="my-5 h-px bg-border/70" />
      <p className="text-sm text-foreground">{greeting}, <span className="text-primary">{userName}</span>.</p>
      <p className="mt-2 max-w-56 text-xs leading-5 text-muted-foreground">Everything here runs locally, except the websites you choose to visit.</p>
      <div className="mt-5 flex items-center gap-2 rounded-lg border bg-card/60 px-3 py-2 text-[11px] text-muted-foreground"><span className="h-1.5 w-1.5 rounded-full bg-chart-4" /> Desktop ready</div>
      <div className="deka-status-widget" aria-label="Desktop status message" aria-live="polite">
        <span className="deka-status-dot" aria-hidden="true" />
        <div className="deka-status-copy">
          <span className="deka-status-label">IMPORTANT STATUS</span>
          <span className="deka-status-message" key={statusIndex}>{DESKTOP_STATUSES[statusIndex]}</span>
        </div>
      </div>
    </aside>
  );
}


const SURPRISE_STARTERS = [
  "The goblin", "A suspicious pixel", "The desktop", "A tiny wizard", "Three raccoons",
  "The loading spinner", "A haunted cursor", "Your keyboard", "A very small dragon", "The Wi-Fi spirit",
  "An unpaid intern", "The last brain cell", "A confused toaster", "The arcade champion", "A cosmic potato",
  "The secret menu", "A sentient tab", "The wallpaper", "A tiny crab", "The system gremlin",
  "A mysterious duck", "The moon", "A rogue emoji", "The DEKA committee",
];
const SURPRISE_ENDINGS = [
  "has filed a complaint about the vibes.", "is buffering in another dimension.", "just unlocked forbidden snacks.",
  "wants a raise and a tiny hat.", "has become emotionally attached to this window.", "is doing side quests again.",
  "has challenged the calculator to a duel.", "is now legally a chair.", "forgot why it entered this room.",
  "has discovered a suspicious amount of cheese.", "is running on 2% motivation.", "has declared Tuesday optional.",
  "is attempting to speedrun the settings menu.", "has replaced the laws of physics with jazz.",
  "is sending you a highly questionable fortune.", "has been promoted to Director of Nonsense.",
  "is looking for the exit button. Same.", "has accidentally invented a new color.", "is on a snack-based mission.",
  "has summoned 400 tiny accountants.", "is pretending this is all part of the plan.", "has reached maximum silly.",
  "would like you to hydrate and keep exploring.", "has asked the pixels to unionize.",
];
const CRASHOUT_MESSAGES = [
  "FATAL VIBE ERROR: vibes exceeded supported limits.",
  "EXCEPTION: braincell.exe stopped responding.",
  "SYSTEM PANIC: too many tabs open in the multiverse.",
  "404: motivation not found. Try snacks.",
  "WARNING: goblin activity detected in sector 7.",
  "CRITICAL: the loading bar has started loading itself.",
  "UNHANDLED EXCEPTION: user is simply too powerful.",
  "KERNEL DRAMA: tiny hamster has left the wheel.",
  "ERROR 418: this desktop is a teapot.",
  "STACK OVERFLOW: one thought stacked on another thought.",
  "FATAL ERROR: the vibes are no longer in the building.",
  "PROCESS FAILED SUCCESSFULLY. Nobody knows how.",
  "ALERT: a pixel has escaped containment.",
  "BLUE SCREEN OF SILLY: absolutely nothing is under control.",
  "DEKA has encountered an unexpected amount of tomfoolery.",
  "Warning: sarcasm module running at 9000%.",
  "Error: the computer has become self-aware-ish.",
  "Crashout avoided. The drama was for theatrical purposes only.",
  "SYSTEM NOTICE: this is a fake error. Your files are safe.",
  "Recovery successful: we put the vibes in rice.",
];

function ArcadeApp({ onSecret, chaosMode }: { onSecret: () => void; chaosMode: boolean }) {
  const [clicks, setClicks] = useState(0);
  const [revealed, setRevealed] = useState<number[]>([]);
  const [story, setStory] = useState(0);
  const [snake, setSnake] = useState([42, 41, 40]);
  const [snakeFood, setSnakeFood] = useState(24);
  const [snakeOver, setSnakeOver] = useState(false);
  const [snakeLives, setSnakeLives] = useState(2);
  const [snakeDirection, setSnakeDirection] = useState(1);
  const [memoryRevealed, setMemoryRevealed] = useState<number[]>([]);
  const [memoryMatched, setMemoryMatched] = useState<number[]>([]);
  const [guess, setGuess] = useState("");
  const [guessMessage, setGuessMessage] = useState("I'm thinking of a number from 1 to 10.");
  const [secretFound, setSecretFound] = useState(false);
  const [crashout, setCrashout] = useState("Press the button to summon a harmless fake system error.");
  const [surprise, setSurprise] = useState("A secret is hiding in plain sight.");
  const [rpsResult, setRpsResult] = useState("Pick one to challenge the DEKA bot.");
  const [roulette, setRoulette] = useState("🎲");
  const [rpsWins, setRpsWins] = useState(0);
  const [goblinHits, setGoblinHits] = useState(0);
  const [goblinSpot, setGoblinSpot] = useState(4);
  const [highLowNumber, setHighLowNumber] = useState(7);
  const [highLowMessage, setHighLowMessage] = useState("Will the next number be higher or lower?");
  const [highLowScore, setHighLowScore] = useState(0);
  const [coinResult, setCoinResult] = useState("Flip the coin!");
  const [coinStreak, setCoinStreak] = useState(0);
  const [triviaIndex, setTriviaIndex] = useState(0);
  const [triviaScore, setTriviaScore] = useState(0);
  const [triviaMessage, setTriviaMessage] = useState("Pick an answer to start.");
  const [adminPromptOpen, setAdminPromptOpen] = useState(false);
  const [adminPassword, setAdminPassword] = useState("");
  const [adminUnlocked, setAdminUnlocked] = useState(false);
  const [adminError, setAdminError] = useState("");
  const [adminApples, setAdminApples] = useState<number[]>([]);
  const memoryCards = ["🍒", "⭐", "🦖", "🎮", "🍒", "⭐", "🦖", "🎮"];
  const answer = 7;
  const rollSurprise = () => { const first = SURPRISE_STARTERS[Math.floor(Math.random() * SURPRISE_STARTERS.length)]!; const second = SURPRISE_ENDINGS[Math.floor(Math.random() * SURPRISE_ENDINGS.length)]!; setSurprise(`${first} ${second}`); if (Math.random() > (chaosMode ? 0.48 : 0.82)) onSecret(); };
  const playRps = (player: string) => { const choices = ["Rock", "Paper", "Scissors"]; const bot = choices[Math.floor(Math.random() * choices.length)]!; const result = player === bot ? "Tie. The bot is equally confused." : ((player === "Rock" && bot === "Scissors") || (player === "Paper" && bot === "Rock") || (player === "Scissors" && bot === "Paper")) ? "You win! The bot demands a rematch." : "Bot wins. It has been training in secret."; setRpsResult(`You: ${player} • DEKA: ${bot}. ${result}`); if (result.startsWith("You win")) setRpsWins(value => value + 1); };
  const moveSnake = useCallback((delta: number) => {
    if (snakeOver) return;
    // Ignore an immediate 180-degree turn so the snake cannot reverse into itself.
    if (delta === -snakeDirection) return;
    const head = snake[0];
    if (head === undefined) return;
    const next = head + delta;
    const hitWall = next < 0 || next >= 80 ||
      (delta === 1 && head % 10 === 9) ||
      (delta === -1 && head % 10 === 0);
    const hitSelf = snake.slice(0, -1).includes(next);
    if (hitWall || hitSelf) {
      if (snakeLives > 1) {
        setSnakeLives(lives => lives - 1);
        // Respawn in a safe, connected path while keeping the exact current length.
        const respawnCycle = [
          0, 1, 2, 3, 4, 5, 6, 7, 8, 9,
          19, 18, 17, 16, 15, 14, 13, 12, 11,
          21, 22, 23, 24, 25, 26, 27, 28, 29,
          39, 38, 37, 36, 35, 34, 33, 32, 31,
          41, 42, 43, 44, 45, 46, 47, 48, 49,
          59, 58, 57, 56, 55, 54, 53, 52, 51,
          61, 62, 63, 64, 65, 66, 67, 68, 69,
          79, 78, 77, 76, 75, 74, 73, 72, 71,
          70, 60, 50, 40, 30, 20, 10,
        ];
        const cycleStart = respawnCycle.indexOf(42);
        const respawnSnake = Array.from(
          { length: Math.min(snake.length, respawnCycle.length) },
          (_, index) => respawnCycle[(cycleStart - index + respawnCycle.length) % respawnCycle.length]!,
        );
        setSnake(respawnSnake);
        const availableFoodCells = Array.from({ length: 80 }, (_, cell) => cell)
          .filter(cell => !respawnSnake.includes(cell) && !adminApples.includes(cell));
        if (availableFoodCells.length > 0) {
          setSnakeFood(availableFoodCells[Math.floor(Math.random() * availableFoodCells.length)]!);
        } else {
          setSnakeOver(true);
        }
        setSnakeDirection(1);
      } else {
        setSnakeLives(0);
        setSnakeOver(true);
      }
      return;
    }
    const body = [next, ...snake];
    const ateAdminApple = adminApples.includes(next);
    if (next === snakeFood || ateAdminApple) {
      if (ateAdminApple) setAdminApples(current => current.filter(cell => cell !== next));
      if (next === snakeFood) {
        const availableFoodCells = Array.from({ length: 80 }, (_, cell) => cell)
          .filter(cell => !body.includes(cell) && !adminApples.includes(cell));
        if (availableFoodCells.length > 0) {
          setSnakeFood(availableFoodCells[Math.floor(Math.random() * availableFoodCells.length)]!);
        } else {
          // No empty slot remains: end cleanly instead of searching forever.
          setSnakeOver(true);
        }
      }
    } else {
      body.pop();
    }
    setSnake(body);
    setSnakeDirection(delta);
  }, [snakeOver, snake, snakeFood, snakeLives, snakeDirection, adminApples]);
  const mines = [2, 7, 11, 14];
  const storyLines = ["You find a tiny door under the DEKA desktop. It opens by itself.", "A hallway stretches behind it. Your desktop clock is ticking backwards.", "A sticky note says: YOU CAN LEAVE. The door is right behind you.", "You return to the desktop. A new mystery is waiting for you."];
  useEffect(() => {
    if (memoryRevealed.length !== 2) return;
    const [first, second] = memoryRevealed;
    if (first !== undefined && second !== undefined && memoryCards[first] === memoryCards[second]) {
      setMemoryMatched(old => old.includes(first) ? old : [...old, first, second]);
      const timer = window.setTimeout(() => setMemoryRevealed([]), 450);
      return () => window.clearTimeout(timer);
    }
    const timer = window.setTimeout(() => setMemoryRevealed([]), 700);
    return () => window.clearTimeout(timer);
  }, [memoryRevealed]);
  const resetMemory = () => { setMemoryRevealed([]); setMemoryMatched([]); };
  const checkGuess = () => {
    const value = Number(guess);
    if (!guess.trim() || !Number.isInteger(value) || value < 1 || value > 10) { setGuessMessage("Enter a whole number from 1 to 10."); return; }
    setGuessMessage(value === answer ? "You got it! 🎉 Try again whenever you want." : value < answer ? "Too low — try a bigger number." : "Too high — try a smaller number.");
    if (value === answer) setGuess("");
  };
  return <div className="h-full overflow-y-auto bg-background p-4 text-foreground sm:p-5">
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div><p className="mb-1 text-[10px] font-semibold uppercase tracking-[0.22em] text-primary">PLAY • EXPLORE • REPEAT</p><h2 className="font-display text-2xl font-semibold">DEKA Arcade</h2><p className="mt-1 text-xs text-muted-foreground">{chaosMode ? "CHAOS MODE IS ON • expect extra nonsense." : "Small games, local fun, no scores sent anywhere."}</p></div>
      <div className="rounded-xl border bg-card px-3 py-2 text-right"><p className="text-[10px] text-muted-foreground">Goblin snacks</p><p className="text-lg font-bold tabular-nums">{clicks}</p></div>
    </div>
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      <section className="rounded-2xl border bg-card p-4 shadow-sm"><div className="mb-3 flex items-center gap-2"><span className="grid h-9 w-9 place-items-center rounded-xl bg-primary/10 text-xl">👾</span><div><h3 className="text-sm font-semibold">Button Goblin</h3><p className="text-[10px] text-muted-foreground">Clicker • Endless</p></div></div><p className="mb-4 text-xs text-muted-foreground">Feed the tiny goblin. It has a very large appetite.</p><button type="button" onClick={() => setClicks(n => n + 1)} className="w-full rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground transition hover:opacity-90">Feed goblin +1</button></section>
      <section className="rounded-2xl border border-primary/30 bg-card p-4 shadow-sm"><div className="mb-3 flex items-center gap-2"><span className="grid h-9 w-9 place-items-center rounded-xl bg-primary/10 text-xl">💥</span><div><h3 className="text-sm font-semibold">Crashout Console</h3><p className="text-[10px] text-muted-foreground">Fake errors • Maximum drama</p></div></div><p role="status" aria-live="polite" className="mb-3 min-h-14 rounded-lg border border-dashed bg-background p-3 font-mono text-[11px] text-primary">{crashout}</p><button type="button" onClick={() => setCrashout(CRASHOUT_MESSAGES[Math.floor(Math.random() * CRASHOUT_MESSAGES.length)]!)} className="w-full rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground transition hover:opacity-90">CRASH OUT (FAKE)</button><p className="mt-2 text-[10px] text-muted-foreground">Just a joke screen — it does not crash DEKA or touch your files.</p></section>
      <section className="rounded-2xl border bg-card p-4 shadow-sm"><div className="mb-3 flex items-center gap-2"><span className="grid h-9 w-9 place-items-center rounded-xl bg-primary/10 text-xl">🌀</span><div><h3 className="text-sm font-semibold">Surprise Generator</h3><p className="text-[10px] text-muted-foreground">576+ combinations</p></div></div><p aria-live="polite" className="mb-4 min-h-14 text-xs leading-5 text-muted-foreground">{surprise}</p><button type="button" onClick={rollSurprise} className="w-full rounded-lg border border-primary/40 px-4 py-2.5 text-sm font-semibold hover:bg-primary/10">ROLL THE NONSENSE</button><p className="mt-2 text-[10px] text-muted-foreground">Randomized messages from reusable pieces, so new combinations keep appearing.</p></section>
      <section className="rounded-2xl border bg-card p-4 shadow-sm"><div className="mb-3 flex items-center gap-2"><span className="grid h-9 w-9 place-items-center rounded-xl bg-primary/10 text-xl">✊</span><div><h3 className="text-sm font-semibold">Rock Paper Scissors</h3><p className="text-[10px] text-muted-foreground">Tiny bot battle</p></div><span className="ml-auto text-[10px] text-primary">Wins: {rpsWins}</span></div><p aria-live="polite" className="mb-3 min-h-10 text-xs text-muted-foreground">{rpsResult}</p><div className="grid grid-cols-3 gap-2">{["Rock", "Paper", "Scissors"].map(choice => <button key={choice} type="button" onClick={() => playRps(choice)} className="rounded-lg border px-2 py-2 text-xs hover:border-primary hover:bg-primary/10">{choice}</button>)}</div></section>
      <section className="rounded-2xl border bg-card p-4 shadow-sm"><div className="mb-3 flex items-center gap-2"><span className="grid h-9 w-9 place-items-center rounded-xl bg-primary/10 text-xl">🎲</span><div><h3 className="text-sm font-semibold">Emoji Roulette</h3><p className="text-[10px] text-muted-foreground">Random emoji energy</p></div></div><div className="mb-4 grid min-h-20 place-items-center rounded-xl bg-background text-5xl">{roulette}</div><button type="button" onClick={() => setRoulette(["🦖","👾","🍕","🦆","🧃","✨","💀","🛸","🧠","🦀","🐸","🎮","🌪️","🧌","🍉"][Math.floor(Math.random() * 15)]!)} className="w-full rounded-lg border px-4 py-2.5 text-sm font-semibold hover:bg-secondary">Spin emoji</button></section>
      <section className="rounded-2xl border bg-card p-4 shadow-sm"><div className="mb-3 flex items-center gap-2"><span className="grid h-9 w-9 place-items-center rounded-xl bg-primary/10 text-xl">👹</span><div><h3 className="text-sm font-semibold">Whack-a-Goblin</h3><p className="text-[10px] text-muted-foreground">Tap the goblin • {goblinHits} hits</p></div></div><div className="grid grid-cols-3 gap-2">{Array.from({length:9},(_,i)=><button key={i} type="button" onClick={() => { if (i === goblinSpot) { setGoblinHits(n => n + 1); setGoblinSpot(Math.floor(Math.random()*9)); } }} aria-label={i === goblinSpot ? "Whack goblin" : "Empty tile"} className={"aspect-square rounded-xl border text-2xl " + (i === goblinSpot ? "border-primary bg-primary/15" : "bg-secondary")}>{i === goblinSpot ? "👹" : "·"}</button>)}</div><p className="mt-2 text-[10px] text-muted-foreground">Only the goblin counts. Don't bonk the empty tiles.</p></section>
      <section className="rounded-2xl border bg-card p-4 shadow-sm"><div className="mb-3 flex items-center gap-2"><span className="grid h-9 w-9 place-items-center rounded-xl bg-primary/10 text-xl">🔼</span><div><h3 className="text-sm font-semibold">Higher or Lower</h3><p className="text-[10px] text-muted-foreground">Score: {highLowScore}</p></div></div><div className="mb-3 grid min-h-16 place-items-center rounded-xl bg-background text-4xl font-bold">{highLowNumber}</div><p aria-live="polite" className="mb-3 min-h-8 text-xs text-muted-foreground">{highLowMessage}</p><div className="grid grid-cols-2 gap-2">{["Higher","Lower"].map(choice=><button key={choice} type="button" onClick={() => { const nextNumber = Math.floor(Math.random()*13)+1; const correct = nextNumber === highLowNumber ? null : choice === "Higher" ? nextNumber > highLowNumber : nextNumber < highLowNumber; setHighLowMessage(nextNumber === highLowNumber ? `It was ${nextNumber} — tie! Try again.` : correct ? `Yep! ${highLowNumber} → ${nextNumber}. Point!` : `It was ${nextNumber}. Not this time!`); if (correct) setHighLowScore(n=>n+1); setHighLowNumber(nextNumber); }} className="rounded-lg border px-3 py-2 text-xs font-semibold hover:bg-primary/10">{choice}</button>)}</div></section>
      <section className="rounded-2xl border bg-card p-4 shadow-sm"><div className="mb-3 flex items-center gap-2"><span className="grid h-9 w-9 place-items-center rounded-xl bg-primary/10 text-xl">🪙</span><div><h3 className="text-sm font-semibold">Coin Flip Streak</h3><p className="text-[10px] text-muted-foreground">Heads streak: {coinStreak}</p></div></div><div aria-live="polite" className="mb-4 grid min-h-20 place-items-center rounded-xl bg-background text-5xl">{coinResult}</div><button type="button" onClick={() => { const heads = Math.random() < 0.5; setCoinResult(heads ? "🟡 Heads!" : "⚪ Tails!"); setCoinStreak(n=>heads ? n+1 : 0); }} className="w-full rounded-lg border px-4 py-2.5 text-sm font-semibold hover:bg-secondary">Flip coin</button><button type="button" onClick={() => {setCoinStreak(0);setCoinResult("Flip the coin!");}} className="mt-2 w-full text-[10px] text-muted-foreground underline">Reset streak</button></section>
      <section className="rounded-2xl border bg-card p-4 shadow-sm"><div className="mb-3 flex items-center gap-2"><span className="grid h-9 w-9 place-items-center rounded-xl bg-primary/10 text-xl">💡</span><div><h3 className="text-sm font-semibold">Mini Trivia</h3><p className="text-[10px] text-muted-foreground">Score: {triviaScore}</p></div></div>{(() => { const questions = [{q:"Which planet is called the Red Planet?",a:["Venus","Mars","Jupiter"],correct:1},{q:"How many sides does a hexagon have?",a:["Five","Six","Eight"],correct:1},{q:"Which one is a mammal?",a:["Shark","Frog","Dolphin"],correct:2},{q:"What is 9 × 3?",a:["18","27","36"],correct:1}]; const current = questions[triviaIndex % questions.length]!; return <><p className="mb-3 min-h-10 text-xs font-medium">{current.q}</p><div className="grid gap-2">{current.a.map((answer,i)=><button key={answer} type="button" onClick={() => { const correct = i === current.correct; if (correct) setTriviaScore(n=>n+1); setTriviaMessage(correct ? "Correct! Nice one." : "Not quite — keep going!"); setTriviaIndex(n=>n+1); }} className="rounded-lg border px-3 py-2 text-left text-xs hover:border-primary hover:bg-primary/10">{answer}</button>)}</div><p aria-live="polite" className="mt-2 text-[10px] text-muted-foreground">{triviaMessage}</p></>; })()}</section>
      <section className="rounded-2xl border bg-card p-4 shadow-sm"><div className="mb-3 flex items-center gap-2"><span className="grid h-9 w-9 place-items-center rounded-xl bg-primary/10 text-xl">🧠</span><div><h3 className="text-sm font-semibold">Memory Match</h3><p className="text-[10px] text-muted-foreground">Puzzle • 8 cards</p></div><button type="button" onClick={resetMemory} className="ml-auto rounded-lg border px-2 py-1 text-[10px] hover:bg-secondary">Reset</button></div><div className="grid grid-cols-4 gap-2">{memoryCards.map((card, i) => <button key={i} type="button" onClick={() => { if (memoryMatched.includes(i) || memoryRevealed.includes(i) || memoryRevealed.length >= 2) return; setMemoryRevealed(old => [...old, i]); }} aria-label={memoryMatched.includes(i) || memoryRevealed.includes(i) ? card : "Reveal card"} className={"aspect-square rounded-xl border text-xl transition hover:border-primary " + (memoryMatched.includes(i) ? "border-primary bg-primary/15" : memoryRevealed.includes(i) ? "bg-secondary" : "bg-muted")}>{memoryMatched.includes(i) || memoryRevealed.includes(i) ? card : "?"}</button>)}</div><p className="mt-3 text-[11px] text-muted-foreground">{memoryMatched.length === memoryCards.length ? "Perfect match! Reset to play again." : `${memoryMatched.length / 2} of 4 pairs found`}</p></section>
      <section className="rounded-2xl border bg-card p-4 shadow-sm"><div className="mb-3 flex items-center gap-2"><span className="grid h-9 w-9 place-items-center rounded-xl bg-primary/10 text-xl">🔢</span><div><h3 className="text-sm font-semibold">Number Guess</h3><p className="text-[10px] text-muted-foreground">Quick puzzle • 1–10</p></div></div><p className="mb-3 text-xs text-muted-foreground">{guessMessage}</p><form className="flex gap-2" onSubmit={event => { event.preventDefault(); checkGuess(); }}><input aria-label="Guess a number from 1 to 10" type="number" min="1" max="10" value={guess} onChange={event => setGuess(event.target.value)} className="min-w-0 flex-1 rounded-lg border bg-background px-3 py-2 text-sm" placeholder="Your guess" /><button type="submit" className="rounded-lg bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground">Guess</button></form><button type="button" onClick={() => { setGuess(""); setGuessMessage("I'm thinking of a number from 1 to 10."); }} className="mt-2 text-[10px] text-muted-foreground underline">Reset</button></section>
      <section className="rounded-2xl border bg-card p-4 shadow-sm"><div className="mb-3 flex items-center gap-2"><span className="grid h-9 w-9 place-items-center rounded-xl bg-primary/10 text-xl">💣</span><div><h3 className="text-sm font-semibold">Mini Mines</h3><p className="text-[10px] text-muted-foreground">Logic • 20 tiles</p></div></div><p className="mb-3 text-xs text-muted-foreground">Reveal a tile. Avoid the hidden mines.</p><div className="grid grid-cols-5 gap-1.5">{Array.from({length:20},(_,i)=><button type="button" key={i} onClick={() => setRevealed(old => old.includes(i) ? old : [...old,i])} className="aspect-square rounded-lg border bg-secondary text-sm hover:border-primary" aria-label={revealed.includes(i) ? (mines.includes(i) ? "Mine" : "Safe tile") : "Hidden tile"}>{revealed.includes(i) ? (mines.includes(i) ? "💣" : "·") : "?"}</button>)}</div>{revealed.some(i => mines.includes(i)) && <button type="button" onClick={() => setRevealed([])} className="mt-3 text-xs text-primary underline">Boom! Reset board</button>}</section>
      <section tabIndex={0} onKeyDown={event => { if (event.target instanceof HTMLElement && event.target.closest("input, textarea, select, [contenteditable=true]")) return; const directions: Record<string, number> = { ArrowLeft: -1, ArrowUp: -10, ArrowDown: 10, ArrowRight: 1 }; const delta = directions[event.key]; if (delta !== undefined) { event.preventDefault(); moveSnake(delta); } }} className="rounded-2xl border bg-card p-4 shadow-sm focus:outline-none focus:ring-2 focus:ring-primary/40"><div className="mb-3 flex items-center gap-2"><span className="grid h-9 w-9 place-items-center rounded-xl bg-primary/10 text-xl">🐍</span><div><h3 className="text-sm font-semibold">Pocket Snake</h3><p className="text-[10px] text-muted-foreground">Arcade • Arrow keys or buttons</p></div><span className="ml-auto rounded-full border px-2 py-1 text-[10px] font-medium">{snakeLives} {snakeLives === 1 ? "life" : "lives"}</span></div><p className="mb-3 text-xs text-muted-foreground">Click this Snake panel, then use ← ↑ ↓ →. You get 2 lives. Instant reverse turns are blocked.</p><div className="mx-auto grid max-w-[220px] grid-cols-10 gap-0.5">{Array.from({length:80},(_,i)=><span key={i} title={adminApples.includes(i) ? "Admin apple" : undefined} className={"grid aspect-square place-items-center overflow-hidden rounded-[2px] text-[8px] leading-none " + (snake[0] === i ? "bg-primary" : snake.includes(i) ? "bg-chart-4" : adminApples.includes(i) ? "bg-red-500/20" : snakeFood === i ? "bg-destructive" : "bg-secondary")}>{adminApples.includes(i) && !snake.includes(i) ? "🍎" : ""}</span>)}</div><div className="mt-3 flex flex-wrap justify-center gap-1"><button type="button" aria-label="Move left" className="rounded-lg border px-3 py-1.5 text-xs" onClick={() => moveSnake(-1)}>←</button><button type="button" aria-label="Move up" className="rounded-lg border px-3 py-1.5 text-xs" onClick={() => moveSnake(-10)}>↑</button><button type="button" aria-label="Move down" className="rounded-lg border px-3 py-1.5 text-xs" onClick={() => moveSnake(10)}>↓</button><button type="button" aria-label="Move right" className="rounded-lg border px-3 py-1.5 text-xs" onClick={() => moveSnake(1)}>→</button></div>{snakeOver && <button type="button" onClick={() => {setSnake([42,41,40]);setSnakeFood(24);setSnakeOver(false);setSnakeLives(2);setSnakeDirection(1);}} className="mt-2 text-xs text-primary underline">Game over — restart</button>}</section>
      <section className="rounded-2xl border bg-card p-4 shadow-sm"><div className="mb-3 flex items-center gap-2"><span className="grid h-9 w-9 place-items-center rounded-xl bg-primary/10 text-xl">🚪</span><div><h3 className="text-sm font-semibold">Tiny Horror: The Door</h3><p className="text-[10px] text-muted-foreground">Story • Mystery</p></div></div><p className="mb-4 min-h-12 text-xs leading-5 text-muted-foreground">{storyLines[story]}</p><button type="button" onClick={() => setStory(n => n >= storyLines.length-1 ? 0 : n+1)} className="w-full rounded-lg border px-3 py-2.5 text-xs font-semibold hover:bg-secondary">{story >= storyLines.length-1 ? "Play again" : "Continue story →"}</button></section>
    </div>
      <section className="rounded-2xl border border-dashed border-primary/50 bg-card p-4 shadow-sm sm:col-span-2 xl:col-span-3">
        <div className="mb-2 flex items-center gap-2"><span className="text-xl">🗝️</span><div><h3 className="text-sm font-semibold">Classified Admin Board</h3><p className="text-[10px] text-muted-foreground">A hidden toy control panel for Pocket Snake.</p></div></div>
        {!adminUnlocked ? (
          <div className="flex flex-wrap items-end gap-2">
            {!adminPromptOpen ? <button type="button" onClick={() => { setAdminPromptOpen(true); setAdminError(""); }} className="rounded-lg border border-primary/40 px-3 py-2 text-xs font-semibold hover:bg-primary/10">Open secret admin login</button> : <form className="flex flex-wrap items-end gap-2" onSubmit={event => { event.preventDefault(); if (adminPassword.trim().toUpperCase() === "ADMIN") { setAdminUnlocked(true); setAdminError(""); setAdminPassword(""); } else setAdminError("Access denied. That code is not right."); }}>
              <label className="grid gap-1 text-[10px] text-muted-foreground">Admin code<input autoComplete="off" type="password" value={adminPassword} onChange={event => setAdminPassword(event.target.value)} placeholder="Enter code" className="rounded-lg border bg-background px-3 py-2 text-xs text-foreground" /></label>
              <button type="submit" className="rounded-lg bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground">Unlock</button>
            </form>}
            {adminError && <p role="alert" className="w-full text-xs text-destructive">{adminError}</p>}
          </div>
        ) : (
          <div className="space-y-3">
            <p className="text-xs text-primary">ADMIN ACCESS GRANTED · {adminApples.length} summoned apples on board</p>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => { const occupied = new Set(snake); setAdminApples(Array.from({length:80},(_,i)=>i).filter(i => !occupied.has(i) && i !== snakeFood)); }} className="rounded-lg bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground">🍎 Summon apples in every free slot</button>
              <button type="button" onClick={() => setAdminApples([])} className="rounded-lg border px-3 py-2 text-xs hover:bg-secondary">Clear summoned apples</button>
              <button type="button" onClick={() => { setSnake(current => { const tail = current[current.length - 1]; const beforeTail = current[current.length - 2]; if (tail === undefined || beforeTail === undefined || current.length >= 80) return current; const step = tail - beforeTail; const additions: number[] = []; let next = tail; for (let i = 0; i < 5 && current.length + additions.length < 80; i++) { const candidate = next + step; if (candidate < 0 || candidate >= 80 || Math.abs((candidate % 10) - (next % 10)) > 1 || current.includes(candidate) || additions.includes(candidate)) break; additions.push(candidate); next = candidate; } return [...current, ...additions]; }); }} className="rounded-lg border px-3 py-2 text-xs hover:bg-secondary">Grow snake +5</button>
              <button type="button" onClick={() => { setSnakeLives(2); setSnakeOver(false); }} className="rounded-lg border px-3 py-2 text-xs hover:bg-secondary">Restore 2 lives</button>
              <button type="button" onClick={() => { setSnake([42,41,40]); setSnakeFood(24); setSnakeLives(2); setSnakeDirection(1); setSnakeOver(false); setAdminApples([]); }} className="rounded-lg border px-3 py-2 text-xs hover:bg-secondary">Reset game</button>
              <button type="button" onClick={() => { setAdminUnlocked(false); setAdminPromptOpen(false); setAdminPassword(""); }} className="rounded-lg border px-3 py-2 text-xs hover:bg-secondary">Lock admin board</button>
            </div>
            <p className="text-[10px] text-muted-foreground">The code is a playful in-game secret, not real security. Admin effects only change this local mini-game.</p>
          </div>
        )}
      </section>
    <div className="mt-4 rounded-2xl border border-dashed p-3 text-center"><button type="button" onClick={() => { setSecretFound(true); onSecret(); }} className="rounded-lg px-3 py-2 text-xs text-muted-foreground transition hover:bg-secondary hover:text-foreground">{secretFound ? "✦ Secret found: curiosity suits you." : "psst… there's something hiding here"}</button>{secretFound && <p className="mt-1 text-xs text-primary">SECRET LOG 001: The best feature is the one you discover yourself.</p>}</div>
  </div>;
}

function MusicApp() {
  const [tracks, setTracks] = useState<Array<{ name: string; url: string }>>([]);
  const [activeTrack, setActiveTrack] = useState(0);
  const urls = useRef<string[]>([]);
  useEffect(() => () => { urls.current.forEach(url => URL.revokeObjectURL(url)); }, []);
  const addTracks = (list: FileList | null) => {
    if (!list?.length) return;
    const added = Array.from(list).filter(file => file.type.startsWith("audio/")).map(file => {
      const url = URL.createObjectURL(file);
      urls.current.push(url);
      return { name: file.name, url };
    });
    setTracks(current => [...current, ...added]);
  };
  return <div className="flex h-full flex-col items-center gap-4 overflow-y-auto bg-background p-6 text-center text-foreground"><div className="grid h-16 w-16 place-items-center rounded-2xl bg-primary/15 text-primary"><Music className="h-8 w-8" /></div><div><h2 className="font-display text-lg font-semibold">DEKA Music</h2><p className="mt-1 max-w-sm text-xs text-muted-foreground">Build a local playlist from audio files on your device.</p></div><label className="cursor-pointer rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground">Add tracks<input className="sr-only" type="file" multiple accept="audio/*" onChange={e => { addTracks(e.target.files); e.currentTarget.value = ""; }} /></label>{tracks.length > 0 && <div className="w-full max-w-md rounded-xl border bg-card p-3 text-left"><p className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Playlist · {tracks.length} tracks</p>{tracks.map((track,index) => <button type="button" key={track.url} onClick={() => setActiveTrack(index)} className={"mb-1 flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs " + (activeTrack === index ? "bg-primary/15 text-primary" : "hover:bg-secondary text-foreground")}><Music className="h-3.5 w-3.5 shrink-0" /><span className="min-w-0 flex-1 truncate">{track.name}</span>{activeTrack === index && <span>Selected</span>}</button>)}</div>}{tracks[activeTrack] && <audio key={tracks[activeTrack].url} src={tracks[activeTrack].url} controls className="w-full max-w-md" />}<p className="text-[10px] text-muted-foreground">Browser-supported audio formats only. Files are not uploaded.</p></div>;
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
  const [cloudReady, setCloudReady] = useState(false);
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
  const [pinnedApps, setPinnedApps] = useState<AppId[]>(["browser", "files", "notes"]);
  const [desktopPage, setDesktopPage] = useState(0);
  const [desktopAppsPerPage, setDesktopAppsPerPage] = useState(9);
  const [time, setTime] = useState<Date | null>(null);
  const [statusIndex, setStatusIndex] = useState(0);
  const [online, setOnline] = useState(true);
  const [chaosMode, setChaosMode] = useState(false);
  const [soundOn, setSoundOn] = useState(false);
  const [chaosMessage, setChaosMessage] = useState("");
  const [notification, setNotification] = useState<{ title: string; message: string; kind: "achievement" | "random"; rarity?: string } | null>(null);
  const [notificationOpen, setNotificationOpen] = useState(false);
  const [notificationHistory, setNotificationHistory] = useState<Array<{ id: string; title: string; message: string; kind: "achievement" | "random"; rarity?: string; at: number }>>([]);
  const lastHistoryNotification = useRef<typeof notification>(null);
  const [petVisits, setPetVisits] = useState(0);
  const [openedApps, setOpenedApps] = useState<string[]>([]);
  const [petMood, setPetMood] = useState("hi");
  const [achievementOpen, setAchievementOpen] = useState(false);
  const [unlocked, setUnlocked] = useState<string[]>([]);
  const [achievementsReady, setAchievementsReady] = useState(false);

  useEffect(() => {
    const updateDesktopPageSize = () => {
      setDesktopAppsPerPage(window.innerWidth <= 760 ? 6 : 9);
      setDesktopPage(0);
    };
    updateDesktopPageSize();
    window.addEventListener("resize", updateDesktopPageSize);
    return () => window.removeEventListener("resize", updateDesktopPageSize);
  }, []);

  const zRef = useRef(21);

  useEffect(() => {
    // Safety net for slow or restricted client startup. This only releases the
    // preferences gate; it does not claim that cloud restore has succeeded.
    const preferencesFallback = window.setTimeout(() => setPreferencesReady(true), 2500);
    try {
      setPreferences({ ...normalizePreferences(JSON.parse(localStorage.getItem(PREFERENCES_KEY) || "null")), userName: DEFAULT_PREFERENCES.userName });
      if (sessionStorage.getItem("deka-os-booted")) setBooting(false);
      else sessionStorage.setItem("deka-os-booted", "1");
    } catch {
      // Defaults keep the desktop usable when storage is restricted.
    }
    setPreferencesReady(true);
    try { setUnlocked(JSON.parse(localStorage.getItem("deka-achievements-v1") || "[]")); } catch { setUnlocked([]); }
    setAchievementsReady(true);
    void restoreDekaAccount().then(account => {
      if (!account) return;
      setSessionUsername(account.username);
      setAccountIsCloud(true);
      setPreferences({ ...normalizePreferences(account.data.preferences), userName: account.username });
      setUnlocked(Array.isArray(account.data.achievements) ? account.data.achievements.filter((item): item is string => typeof item === "string") : []);
    }).finally(() => setCloudReady(true));
    setTime(new Date());
    setOnline(navigator.onLine);

    const desktopHeight = window.innerHeight - 104;
    setWindows((current) => ({
      ...current,
      browser: {
        ...current.browser,
        x: window.innerWidth < 800 ? 8 : Math.max(180, (window.innerWidth - Math.min(1000, window.innerWidth - 220)) / 2 + 70),
        y: window.innerWidth < 800 ? 8 : 34,
        width: Math.min(1000, window.innerWidth - (window.innerWidth < 800 ? 16 : 220)),
        height: Math.min(650, desktopHeight - (window.innerWidth < 800 ? 16 : 56)),
      },
    }));

    const clock = window.setInterval(() => setTime(new Date()), 1000);
    const boot = window.setTimeout(() => setBooting(false), 1600);
    const updateOnline = () => setOnline(navigator.onLine);
    window.addEventListener("online", updateOnline);
    window.addEventListener("offline", updateOnline);
    return () => {
      window.clearInterval(clock);
      window.clearTimeout(boot);
      window.clearTimeout(preferencesFallback);
      window.removeEventListener("online", updateOnline);
      window.removeEventListener("offline", updateOnline);
    };
  }, []);

  useEffect(() => {
    const statusTimer = window.setInterval(() => setStatusIndex(current => (current + 1) % DESKTOP_STATUSES.length), chaosMode ? 2200 : 4500);
    return () => window.clearInterval(statusTimer);
  }, [chaosMode]);

  useEffect(() => {
    if (!preferencesReady || locked || booting) return;
    const timer = window.setInterval(() => {
      if (Math.random() > 0.55) {
        const item = RANDOM_NOTIFICATIONS[Math.floor(Math.random() * RANDOM_NOTIFICATIONS.length)];
        if (item) setNotification({ ...item, kind: "random" });
      }
    }, 52000);
    return () => window.clearInterval(timer);
  }, [preferencesReady, locked, booting]);

  useEffect(() => {
    if (!notification || lastHistoryNotification.current === notification) return;
    lastHistoryNotification.current = notification;
    setNotificationHistory(current => [{ ...notification, id: crypto.randomUUID(), at: Date.now() }, ...current].slice(0, 30));
  }, [notification]);

  useEffect(() => {
    if (!notification) return;
    const timer = window.setTimeout(() => setNotification(null), notification.kind === "achievement" ? 6500 : 5200);
    return () => window.clearTimeout(timer);
  }, [notification]);

  useEffect(() => {
    if (!preferencesReady) return;
    if (preferences.theme === "horror") unlock("theme-horror");
    if (preferences.theme === "pixel") unlock("theme-pixel");
  }, [preferences.theme, preferencesReady]);

  useEffect(() => {
    if (!chaosMode) return;
    const timer = window.setTimeout(() => unlock("chaos-legend"), 30000);
    return () => window.clearTimeout(timer);
  }, [chaosMode]);

  useEffect(() => {
    if (!preferencesReady) return;
    const hour = new Date().getHours();
    if (hour >= 22 || hour < 4) unlock("night-owl");
    if (hour >= 5 && hour < 8) unlock("early-bird");
  }, [preferencesReady]);

  useEffect(() => {
    if (!chaosMode) { setChaosMessage(""); return; }
    const jokes = ["The calculator has requested a snack.", "System status: mildly bewildered.", "The desktop council is in session.", "A tiny goblin has moved your pixels.", "Please remain calm. The wallpaper is thinking."];
    const timer = window.setInterval(() => setChaosMessage(jokes[Math.floor(Math.random() * jokes.length)] ?? "The desktop council is in session."), 18000);
    return () => window.clearInterval(timer);
  }, [chaosMode]);

  useEffect(() => { if (!achievementsReady || accountIsCloud || isGuest) return; try { localStorage.setItem("deka-achievements-v1", JSON.stringify(unlocked)); } catch { /* session-only fallback */ } }, [unlocked, achievementsReady, accountIsCloud, isGuest]);
  useEffect(() => {
    if (!cloudReady || !accountIsCloud || !sessionUsername || !isDekaAccountsConfigured) return;
    const timer = window.setTimeout(() => {
      void saveDekaCloudData({ preferences, achievements: unlocked }).catch(error => console.error("DEKA cloud save failed:", error));
    }, 500);
    return () => window.clearTimeout(timer);
  }, [preferences, unlocked, sessionUsername, cloudReady, accountIsCloud]);
  const unlock = (id: string) => {
    if (unlocked.includes(id)) return;
    setUnlocked(current => current.includes(id) ? current : [...current, id]);
    const achievement = ACHIEVEMENTS.find(item => item.id === id);
    if (achievement) setNotification({ title: `Achievement unlocked: ${achievement.name}`, message: achievement.description, kind: "achievement", rarity: achievement.rarity });
  };
  const playUiSound = () => { if (!soundOn) return; try { const AudioContextType = window.AudioContext; const context = new AudioContextType(); const oscillator = context.createOscillator(); const gain = context.createGain(); oscillator.frequency.value = 660; gain.gain.value = 0.035; oscillator.connect(gain); gain.connect(context.destination); oscillator.start(); oscillator.stop(context.currentTime + 0.055); oscillator.onended = () => void context.close(); } catch { /* audio is optional */ } };

  useEffect(() => {
    if (!preferencesReady) return;
    if (!accountIsCloud && !isGuest) try {
      localStorage.setItem(PREFERENCES_KEY, JSON.stringify({ ...preferences, userName: DEFAULT_PREFERENCES.userName }));
    } catch {
      // The current session still reflects the selected appearance.
    }
    document.documentElement.dataset["dekaAccent"] = preferences.accent;
    document.documentElement.dataset["dekaMotion"] = preferences.reduceMotion ? "reduced" : "full";
    document.documentElement.style.setProperty("--deka-window-opacity", `${preferences.windowOpacity}%`);
  }, [preferences, preferencesReady, accountIsCloud, isGuest]);

  const focusApp = useCallback((id: AppId) => {
    zRef.current += 1;
    const z = zRef.current;
    setActiveApp(id);
    setWindows((current) => ({ ...current, [id]: { ...current[id], z, minimized: false } }));
  }, []);

  const openApp = useCallback((id: AppId) => {
    unlock("first-app");
    unlock(id === "arcade" ? "arcade-open" : `app-${id}`);
    const nextOpenedApps = openedApps.includes(id) ? openedApps : [...openedApps, id];
    setOpenedApps(nextOpenedApps);
    if (nextOpenedApps.length >= 4) unlock("app-count-4");
    if (nextOpenedApps.length >= APPS.length) { unlock("app-count-8"); unlock("all-apps"); }
    zRef.current += 1;
    const z = zRef.current;
    setActiveApp(id);
    setWindows((current) => ({ ...current, [id]: { ...fitWindow(current[id]), open: true, minimized: false, z } }));
    setStartOpen(false);
    setQuickOpen(false);
    setLauncherQuery("");
  }, [unlocked, openedApps]);

  const updateWindow = (id: AppId, patch: Partial<DesktopWindow>) => {
    setWindows((current) => ({ ...current, [id]: { ...current[id], ...patch } }));
  };

  const closeApp = (id: AppId) => {
    setWindows((current) => ({ ...current, [id]: { ...current[id], open: false, minimized: false } }));
    if (activeApp === id) {
      const next = APPS.find((app) => app.id !== id && windows[app.id].open && !windows[app.id].minimized);
      if (next) setActiveApp(next.id);
    }
  };

  const dockAction = (id: AppId) => {
    const target = windows[id];
    if (!target.open) {
      openApp(id);
    } else if (target.minimized) {
      focusApp(id);
    } else if (activeApp === id) {
      updateWindow(id, { minimized: true });
    } else {
      focusApp(id);
    }
  };

  const filteredApps = useMemo(() => {
    const query = launcherQuery.trim().toLowerCase();
    return query ? APPS.filter((app) => `${app.name} ${app.description}`.toLowerCase().includes(query)) : APPS;
  }, [launcherQuery]);

  const desktopPageCount = Math.max(1, Math.ceil(APPS.length / desktopAppsPerPage));
  const visibleDesktopApps = APPS.slice(desktopPage * desktopAppsPerPage, (desktopPage + 1) * desktopAppsPerPage);

  const togglePinnedApp = (id: AppId) => setPinnedApps(current => current.includes(id) ? current.filter(item => item !== id) : [...current, id]);

  const renderApp = (id: AppId) => {
    switch (id) {
      case "browser": return <Browser />;
      case "notes": return <NotesApp key={isGuest ? "guest" : "regular"} storageScope={isGuest ? "guest" : "regular"} />;
      case "files": return <FilesApp key={isGuest ? "guest" : "regular"} storageScope={isGuest ? "guest" : "regular"} />;
      case "terminal": return <TerminalApp userName={sessionUsername} onOpenApp={openApp} />;
      case "calculator": return <CalculatorApp />;
      case "settings": return <SettingsApp preferences={preferences} userName={sessionUsername} onChange={(next) => setPreferences({ ...next, userName: sessionUsername || "User" })} />;
      case "arcade": return <ArcadeApp chaosMode={preferences.chaosMode} onSecret={() => unlock("secret-curious")} />;
      case "goblin-clicker": return <GoblinClickerApp key={sessionUsername} userName={sessionUsername} />;
      case "music": return <MusicApp />;
      case "calendar": return <CalendarApp />;
      case "gallery": return <GalleryApp />;
      case "html-studio": return <HtmlStudioApp />;
      case "game-library": return <GameLibraryApp />;
      case "theme-workshop": return <ThemeWorkshopApp preferences={preferences} onChange={next => setPreferences({ ...next, userName: sessionUsername || "Guest" })} />;
      case "system-monitor": return <SystemMonitorApp />;
    }
  };

  if (!preferencesReady) return <div className="deka-login-screen"><div className="deka-login-card"><span className="deka-login-mark">D</span><p className="text-sm text-muted-foreground">Starting DEKA OS…</p></div></div>;

  if (!sessionUsername) return (
    <main className={`deka-login-screen wallpaper-${preferences.wallpaper} theme-${preferences.theme}`}>
      <div className="deka-wallpaper" aria-hidden="true" />
      <form className="deka-login-card" onSubmit={async event => {
        event.preventDefault();
        if (!loginUsername.trim() || !loginPassword) { setLoginError("Enter a username and password."); return; }
        setAccountBusy(true);
        setLoginError("");
        try {
          if (!isDekaAccountsConfigured) throw new Error("Cloud accounts are not configured yet. You can use temporary mode below, or connect Supabase to enable real accounts.");
          const account = accountMode === "register"
            ? await registerDekaAccount(loginUsername, loginPassword)
            : await loginDekaAccount(loginUsername, loginPassword);
          setSessionUsername(account.username);
          setIsGuest(false);
          setAccountIsCloud(true);
          setSessionPassword("");
          setPreferences(normalizePreferences(account.data.preferences));
          setUnlocked(Array.isArray(account.data.achievements) ? account.data.achievements.filter((item): item is string => typeof item === "string") : []);
          setCloudReady(true);
          setLoginUsername("");
          setLoginPassword("");
        } catch (error) {
          setLoginError(error instanceof Error ? error.message : "Account request failed.");
        } finally {
          setAccountBusy(false);
        }
      }}>
        <span className="deka-login-mark">D</span>
        <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-primary">DEKA cloud account</p>
        <h1 className="font-display text-2xl font-semibold text-foreground">Welcome to DEKA OS</h1>
        <p className="text-xs leading-5 text-muted-foreground">Create a username and password or sign in. No real email address is required.</p>
        <div className="grid grid-cols-2 gap-2">
          <button type="button" onClick={() => { setAccountMode("login"); setLoginError(""); }} className={`rounded-lg border px-3 py-2 text-xs ${accountMode === "login" ? "border-primary bg-primary/10 text-primary" : "text-muted-foreground"}`}>Sign in</button>
          <button type="button" onClick={() => { setAccountMode("register"); setLoginError(""); }} className={`rounded-lg border px-3 py-2 text-xs ${accountMode === "register" ? "border-primary bg-primary/10 text-primary" : "text-muted-foreground"}`}>Create account</button>
        </div>
        <label className="deka-login-field"><span>Username</span><input autoComplete="username" maxLength={24} value={loginUsername} onChange={event => setLoginUsername(event.target.value)} placeholder="3–24 letters, numbers, . _ -" required /></label>
        <label className="deka-login-field"><span>Password</span><input autoComplete={accountMode === "register" ? "new-password" : "current-password"} type="password" minLength={8} maxLength={128} value={loginPassword} onChange={event => setLoginPassword(event.target.value)} placeholder="At least 8 characters" required /></label>
        {loginError && <p role="alert" className="text-xs text-destructive">{loginError}</p>}
        <button type="submit" disabled={accountBusy} className="deka-login-submit">{accountBusy ? "Please wait…" : accountMode === "register" ? "Create account" : "Sign in"} <ChevronRight className="h-4 w-4" /></button>
        <div className="flex items-center gap-3 py-1 text-[10px] uppercase tracking-wider text-muted-foreground"><span className="h-px flex-1 bg-border" /> or <span className="h-px flex-1 bg-border" /></div>
        <button type="button" className="deka-guest-button" onClick={() => { setSessionUsername("Guest"); setIsGuest(true); setAccountIsCloud(false); setSessionPassword(""); setPreferences({ ...DEFAULT_PREFERENCES, userName: "Guest" }); setUnlocked([]); setCloudReady(true); setLoginError(""); setLoginUsername(""); setLoginPassword(""); setLocked(false); setBooting(false); }}>Continue as Guest <span>Use DEKA without an account</span></button>
        <p className="text-[10px] leading-4 text-muted-foreground">Guest sessions are not cloud-synced. Your guest settings and achievements are not saved; local app files may remain in this browser.</p>
        <p className="text-[10px] leading-4 text-muted-foreground">Cloud accounts use server-managed password hashing and separate account saves. Username-only accounts cannot use email-based password recovery.</p>
      </form>
    </main>
  );

  return (
    <div className={`deka-os wallpaper-${preferences.wallpaper} theme-${preferences.theme}`}>
      <div className="deka-wallpaper" aria-hidden="true" />
      {preferences.snow && <AmbientSnow />}

      <header className="deka-topbar">
        <button type="button" className="flex items-center gap-2" onClick={() => { setStartOpen((open) => !open); setQuickOpen(false); }} aria-label="Open system menu">
          <span className="deka-mini-mark">D</span>
          <span className="font-display text-xs font-semibold tracking-wide text-foreground">DEKA OS</span>
        </button>
        <div className="ml-4 hidden items-center gap-1.5 text-[10px] text-muted-foreground sm:flex"><AppWindow className="h-3 w-3" /> {windows[activeApp].open && !windows[activeApp].minimized ? APPS.find((app) => app.id === activeApp)?.name : "Desktop"}</div>
        <div className="ml-auto flex items-center gap-3">
          <span className="hidden items-center gap-1.5 text-[10px] text-muted-foreground sm:flex">{online ? <Wifi className="h-3 w-3 text-chart-4" /> : <WifiOff className="h-3 w-3 text-destructive" />}{online ? "Online" : "Offline"}</span>
          <span className="font-mono text-[11px] text-foreground">{time ? time.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "--:--"}</span>
          <button type="button" className="topbar-icon" onClick={() => { setNotificationOpen(open => !open); setQuickOpen(false); setStartOpen(false); }} aria-label="Open notification center" aria-expanded={notificationOpen}><Bell className="h-3.5 w-3.5" />{notificationHistory.length > 0 && <span className="notification-count">{notificationHistory.length > 9 ? "9+" : notificationHistory.length}</span>}</button>
          <button type="button" className="topbar-icon" onClick={() => { setQuickOpen((open) => !open); setStartOpen(false); setNotificationOpen(false); }} aria-label="Open quick settings" aria-expanded={quickOpen}><SlidersHorizontal className="h-3.5 w-3.5" /></button>
        </div>
      </header>

      <section className="deka-desktop" aria-label="DEKA OS desktop">
        <div className="desktop-icons" aria-label={`Desktop apps, page ${desktopPage + 1} of ${desktopPageCount}`}>
          {visibleDesktopApps.map((app) => (
            <button type="button" key={app.id} className="desktop-icon" onClick={() => openApp(app.id)}>
              <span className="desktop-icon-art"><app.icon className="h-5 w-5" /></span>
              <span>{app.name}</span>
            </button>
          ))}
          {desktopPageCount > 1 && (
            <nav className="desktop-page-controls" aria-label="Desktop icon pages">
              <button type="button" className="desktop-page-arrow" onClick={() => setDesktopPage(page => Math.max(0, page - 1))} disabled={desktopPage === 0} aria-label="Previous desktop page" title="Previous page"><ChevronLeft className="h-3.5 w-3.5" /></button>
              <span className="desktop-page-label">Page {desktopPage + 1} / {desktopPageCount}</span>
              {Array.from({ length: desktopPageCount }, (_, index) => (
                <button type="button" key={index} className={`desktop-page-dot ${index === desktopPage ? "desktop-page-dot-active" : ""}`} onClick={() => setDesktopPage(index)} aria-label={`Go to desktop page ${index + 1}`} aria-current={index === desktopPage ? "page" : undefined} />
              ))}
              <button type="button" className="desktop-page-arrow" onClick={() => setDesktopPage(page => Math.min(desktopPageCount - 1, page + 1))} disabled={desktopPage >= desktopPageCount - 1} aria-label="Next desktop page" title="Next page"><ChevronRight className="h-3.5 w-3.5" /></button>
            </nav>
          )}
        </div>
        <DesktopSummary time={time} userName={sessionUsername} statusIndex={statusIndex} />
        <button type="button" className="deka-pet" onClick={() => { setPetMood(m => m === "hi" ? "nom" : m === "nom" ? "zoom" : "hi"); setPetVisits(count => { if (count >= 1) unlock("pet-regular"); return count + 1; }); unlock("pet-friend"); playUiSound(); }} aria-label="Pet the desktop creature" title="Click your desktop pet"><span className="deka-pet-face">{petMood === "nom" ? "◕ᴗ◕" : petMood === "zoom" ? "≧▽≦" : "•ᴗ•"}</span><span className="deka-pet-caption">{petMood === "nom" ? "nom nom" : petMood === "zoom" ? "ZOOM" : "hi :)"}</span></button>
        <button type="button" className="deka-achievement-button" onClick={() => setAchievementOpen(v => !v)} aria-label="View achievements"><Trophy className="h-3.5 w-3.5" /> {unlocked.length} badges</button>
        {chaosMessage && chaosMode && <aside className="deka-chaos-toast" role="status"><span>{chaosMessage}</span><button type="button" onClick={() => setChaosMessage("")} aria-label="Dismiss notification"><X className="h-3 w-3" /></button></aside>}
        {notification && <aside className="deka-chaos-toast" role="status" aria-live="polite"><div className="min-w-0 flex-1"><p className="text-[10px] font-semibold uppercase tracking-wider">{notification.kind === "achievement" ? `🏆 ${notification.rarity} achievement` : "✦ DEKA notification"}</p><p className="mt-1 text-xs font-semibold">{notification.title}</p><p className="mt-1 text-[11px] leading-4">{notification.message}</p></div><button type="button" onClick={() => setNotification(null)} aria-label="Dismiss notification"><X className="h-3 w-3" /></button></aside>}
        {achievementOpen && <aside className="deka-achievement-panel"><div className="flex items-center justify-between"><strong className="text-xs">Achievement shelf</strong><button type="button" onClick={() => setAchievementOpen(false)} aria-label="Close achievements"><X className="h-3.5 w-3.5" /></button></div><p className="my-2 text-[10px] text-muted-foreground">Unlock a few by exploring DEKA.</p>{ACHIEVEMENTS.map(a => <div key={a.id} className="flex items-center gap-2 border-t py-2 text-xs"><Trophy className={"h-3.5 w-3.5 shrink-0 " + (unlocked.includes(a.id) ? "text-primary" : "text-muted-foreground")} /><span className="min-w-0 flex-1"><span className="block">{a.name}</span><span className="block text-[10px] text-muted-foreground">{a.description} · {a.rarity}</span></span><span className="text-[10px] text-muted-foreground">{unlocked.includes(a.id) ? "Unlocked" : "Locked"}</span></div>)}</aside>}
        {APPS.map((app) => {
          const windowState = windows[app.id];
          if (!windowState.open || windowState.minimized) return null;
          return (
            <OsWindow
              key={app.id}
              state={windowState}
              title={app.name}
              icon={app.icon}
              active={activeApp === app.id}
              onFocus={() => focusApp(app.id)}
              onChange={(patch) => updateWindow(app.id, patch)}
              onClose={() => closeApp(app.id)}
            >
              {renderApp(app.id)}
            </OsWindow>
          );
        })}
      </section>

      {(startOpen || quickOpen || notificationOpen) && <button type="button" className="deka-menu-backdrop" aria-label="Close menu" onClick={() => { setStartOpen(false); setQuickOpen(false); setNotificationOpen(false); }} />}

      {startOpen && (
        <section className="deka-start-menu" aria-label="DEKA app launcher">
          <div className="mb-4 flex items-center gap-3">
            <div className="deka-avatar">{sessionUsername.charAt(0).toUpperCase() || "D"}</div>
            <div><p className="text-sm font-semibold text-foreground">{sessionUsername}</p><p className="text-[10px] text-muted-foreground">{isGuest ? "Guest session · not cloud-synced" : accountIsCloud ? "Cloud account · synced" : "Temporary session · local only"}</p></div>
            <span className="ml-auto rounded-full border border-primary/30 bg-primary/10 px-2 py-1 font-mono text-[9px] text-primary">OS 1.0</span>
          </div>
          <label className="launcher-search"><Search className="h-4 w-4 text-muted-foreground" /><input autoFocus value={launcherQuery} onChange={(event) => setLauncherQuery(event.target.value)} placeholder="Find an app…" aria-label="Find an app" className="min-w-0 flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground" /></label>
          {!launcherQuery && pinnedApps.length > 0 && <section className="mt-4"><div className="mb-2 flex items-center gap-2"><Star className="h-3.5 w-3.5 text-primary" /><p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">Pinned favorites</p></div><div className="launcher-app-grid">{APPS.filter(app => pinnedApps.includes(app.id)).map(app => <button type="button" key={app.id} className="launcher-app" onClick={() => openApp(app.id)}><span className="launcher-app-icon"><app.icon className="h-5 w-5" /></span><span className="min-w-0 text-left"><span className="block truncate text-xs font-medium text-foreground">{app.name}</span><span className="mt-0.5 block truncate text-[10px] text-muted-foreground">{app.description}</span></span></button>)}</div></section>}
          <div className="mb-2 mt-5 flex items-center justify-between"><p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">{launcherQuery ? "Results" : "All apps"}</p><Grid2X2 className="h-3.5 w-3.5 text-muted-foreground" /></div>
          <div className="launcher-app-grid">
            {filteredApps.map((app) => (
              <div className="launcher-app-row" key={app.id}>
                <button type="button" className="launcher-app" onClick={() => openApp(app.id)}>
                  <span className="launcher-app-icon"><app.icon className="h-5 w-5" /></span>
                  <span className="min-w-0 text-left"><span className="block truncate text-xs font-medium text-foreground">{app.name}</span><span className="mt-0.5 block truncate text-[10px] text-muted-foreground">{app.description}</span></span>
                </button>
                <button type="button" className={"launcher-pin " + (pinnedApps.includes(app.id) ? "launcher-pin-active" : "")} onClick={() => togglePinnedApp(app.id)} aria-label={pinnedApps.includes(app.id) ? "Unpin " + app.name : "Pin " + app.name} title={pinnedApps.includes(app.id) ? "Unpin favorite" : "Pin favorite"}><Star className="h-4 w-4" fill={pinnedApps.includes(app.id) ? "currentColor" : "none"} /></button>
              </div>
            ))}
          </div>
          {!filteredApps.length && <p className="py-8 text-center text-xs text-muted-foreground">No apps match “{launcherQuery}”.</p>}
          <div className="mt-4 flex items-center justify-between border-t pt-3">
            <span className="text-[10px] text-muted-foreground">Made for exploring</span>
            <div className="flex items-center gap-1"><button type="button" onClick={() => { setLocked(true); setUnlockPassword(""); setUnlockError(""); setStartOpen(false); }} className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs text-muted-foreground hover:bg-secondary hover:text-foreground"><LockKeyhole className="h-3.5 w-3.5" /> Lock</button><button type="button" onClick={() => { logoutDekaAccount(); setSessionUsername(""); setIsGuest(false); setAccountIsCloud(false); setSessionPassword(""); setPreferences(DEFAULT_PREFERENCES); setUnlocked([]); setCloudReady(false); setLocked(false); setStartOpen(false); setQuickOpen(false); setWindows(INITIAL_WINDOWS); }} className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs text-muted-foreground hover:bg-secondary hover:text-foreground"><Power className="h-3.5 w-3.5" /> Sign out</button></div>
          </div>
        </section>
      )}

      {notificationOpen && (
        <section className="deka-notification-panel" aria-label="Notification center">
          <div className="flex items-center justify-between gap-3"><div><h2 className="text-sm font-semibold text-foreground">Notification Center</h2><p className="mt-1 text-[10px] text-muted-foreground">Recent DEKA alerts stay here until cleared.</p></div><button type="button" onClick={() => setNotificationHistory([])} className="rounded-lg border px-2 py-1.5 text-[10px] text-muted-foreground hover:bg-secondary" disabled={!notificationHistory.length}>Clear all</button></div>
          <div className="mt-3 max-h-[55dvh] space-y-2 overflow-y-auto">
            {notificationHistory.map(item => <article key={item.id} className="rounded-xl border bg-card p-3"><div className="flex items-start gap-2"><span className="mt-0.5 text-primary">{item.kind === "achievement" ? "🏆" : "✦"}</span><div className="min-w-0 flex-1"><p className="text-xs font-semibold text-foreground">{item.title}</p><p className="mt-1 text-[11px] leading-4 text-muted-foreground">{item.message}</p><p className="mt-2 text-[9px] text-muted-foreground">{new Date(item.at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</p></div></div></article>)}
            {!notificationHistory.length && <div className="rounded-xl border border-dashed p-7 text-center"><Bell className="mx-auto mb-2 h-6 w-6 text-muted-foreground" /><p className="text-xs text-muted-foreground">You're all caught up.</p></div>}
          </div>
        </section>
      )}

      {quickOpen && (
        <section className="deka-quick-panel" aria-label="Quick settings">
          <div className="flex items-center gap-2"><SlidersHorizontal className="h-4 w-4 text-primary" /><h2 className="text-sm font-semibold text-foreground">Quick settings</h2></div>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <button type="button" className={`quick-setting ${preferences.snow ? "quick-setting-on" : ""}`} onClick={() => setPreferences((current) => ({ ...current, snow: !current.snow }))}><Snowflake className="h-4 w-4" /><span>Snow</span><span className="text-[9px] opacity-70">{preferences.snow ? "On" : "Off"}</span></button>
            <button type="button" className={`quick-setting ${preferences.reduceMotion ? "quick-setting-on" : ""}`} onClick={() => setPreferences((current) => ({ ...current, reduceMotion: !current.reduceMotion }))}><Sparkles className="h-4 w-4" /><span>Motion</span><span className="text-[9px] opacity-70">{preferences.reduceMotion ? "Reduced" : "Full"}</span></button>
            <button type="button" className={"quick-setting " + (chaosMode ? "quick-setting-on" : "")} onClick={() => { setChaosMode(v => !v); if (!chaosMode) setUnlocked(current => current.includes("chaos-on") ? current : [...current,"chaos-on"]); }}><Sparkles className="h-4 w-4" /><span>Chaos</span><span className="text-[9px] opacity-70">{chaosMode ? "On" : "Off"}</span></button>
            <button type="button" className={"quick-setting " + (soundOn ? "quick-setting-on" : "")} onClick={() => { setSoundOn(v => !v); if (!soundOn) window.setTimeout(() => { try { const AudioContextType = window.AudioContext; const context = new AudioContextType(); const oscillator = context.createOscillator(); const gain = context.createGain(); oscillator.frequency.value = 660; gain.gain.value = 0.035; oscillator.connect(gain); gain.connect(context.destination); oscillator.start(); oscillator.stop(context.currentTime + 0.055); oscillator.onended = () => void context.close(); } catch { /* audio optional */ } }, 0); }}><Music className="h-4 w-4" /><span>Sounds</span><span className="text-[9px] opacity-70">{soundOn ? "On" : "Off"}</span></button>
            <button type="button" className="quick-setting" onClick={() => setAchievementOpen(v => !v)}><Trophy className="h-4 w-4" /><span>Badges</span><span className="text-[9px] opacity-70">{unlocked.length}</span></button>
            <button type="button" className="quick-setting" onClick={() => openApp("theme-workshop")}><Palette className="h-4 w-4" /><span>Themes</span><span className="text-[9px] opacity-70">Edit</span></button>
            <button type="button" className="quick-setting" onClick={() => openApp("system-monitor")}><Activity className="h-4 w-4" /><span>Monitor</span><span className="text-[9px] opacity-70">View</span></button>
          </div>
          <div className="mt-3 rounded-xl border bg-secondary/50 p-3"><div className="flex items-center gap-2 text-xs text-foreground">{online ? <Wifi className="h-3.5 w-3.5 text-chart-4" /> : <WifiOff className="h-3.5 w-3.5 text-destructive" />}{online ? "Network available" : "You’re offline"}</div><p className="mt-1.5 text-[10px] leading-4 text-muted-foreground">Notes, Files, Calculator, and Terminal still work offline.</p></div>
          <div className="mt-3 grid grid-cols-2 gap-2"><button type="button" onClick={() => { setLocked(true); setUnlockPassword(""); setUnlockError(""); setQuickOpen(false); }} className="flex items-center justify-between rounded-lg px-3 py-2 text-xs text-muted-foreground hover:bg-secondary hover:text-foreground"><span className="flex items-center gap-2"><LockKeyhole className="h-3.5 w-3.5" /> Lock</span><ChevronRight className="h-3.5 w-3.5" /></button><button type="button" onClick={() => { logoutDekaAccount(); setSessionUsername(""); setIsGuest(false); setAccountIsCloud(false); setSessionPassword(""); setPreferences(DEFAULT_PREFERENCES); setUnlocked([]); setCloudReady(false); setLocked(false); setQuickOpen(false); setWindows(INITIAL_WINDOWS); }} className="flex items-center justify-between rounded-lg px-3 py-2 text-xs text-muted-foreground hover:bg-secondary hover:text-foreground"><span className="flex items-center gap-2"><Power className="h-3.5 w-3.5" /> Sign out</span></button></div>
        </section>
      )}

      <nav className="deka-dock" aria-label="DEKA dock">
        <button type="button" className={`dock-button dock-start ${startOpen ? "dock-button-active" : ""}`} onClick={() => { setStartOpen((open) => !open); setQuickOpen(false); }} aria-label="Open app launcher" aria-expanded={startOpen}><span className="deka-mini-mark">D</span></button>
        <span className="dock-divider" />
        {APPS.map((app) => {
          const state = windows[app.id];
          return (
            <button type="button" key={app.id} className={`dock-button ${activeApp === app.id && state.open && !state.minimized ? "dock-button-active" : ""}`} onClick={() => dockAction(app.id)} aria-label={`${state.open ? "Show" : "Open"} ${app.name}`} title={app.name}>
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
          <form className="deka-login-card" onSubmit={async event => { event.preventDefault(); if (isGuest) { setLocked(false); setUnlockPassword(""); setUnlockError(""); return; } if (sessionPassword) { if (unlockPassword === sessionPassword) { setLocked(false); setUnlockPassword(""); setUnlockError(""); } else setUnlockError("That password does not match this session."); return; } try { await loginDekaAccount(sessionUsername, unlockPassword); setLocked(false); setUnlockPassword(""); setUnlockError(""); } catch (error) { setUnlockError(error instanceof Error ? error.message : "That password did not match."); } }}>
            <span className="deka-login-mark">D</span><p className="text-xs text-muted-foreground">Signed in as</p><h2 className="font-display text-2xl font-semibold text-foreground">{sessionUsername}</h2>
            {!isGuest && <label className="deka-login-field"><span>Password to unlock</span><input autoComplete="off" type="password" value={unlockPassword} onChange={event => setUnlockPassword(event.target.value)} required /></label>}
            {unlockError && <p role="alert" className="text-xs text-destructive">{unlockError}</p>}
            <button type="submit" className="deka-login-submit">{isGuest ? "Return to guest desktop" : "Unlock desktop"} <ChevronRight className="h-4 w-4" /></button>
            <button type="button" onClick={() => { logoutDekaAccount(); setSessionUsername(""); setIsGuest(false); setAccountIsCloud(false); setSessionPassword(""); setPreferences(DEFAULT_PREFERENCES); setUnlocked([]); setCloudReady(false); setLocked(false); setUnlockPassword(""); setWindows(INITIAL_WINDOWS); }} className="text-xs text-muted-foreground underline">Sign out instead</button>
          </form>
        </div>
      )}
      {booting && <BootScreen onDone={() => setBooting(false)} />}
    </div>
  );
}
