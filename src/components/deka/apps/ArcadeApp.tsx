import { useCallback, useEffect, useState } from "react";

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

export function ArcadeApp({ onSecret, chaosMode }: { onSecret: () => void; chaosMode: boolean }) {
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
  const [crashout, setCrashout] = useState("System standing by. Press the red button if you must.");
  const [surprise, setSurprise] = useState("Tap for a random DEKA transmission.");
  const [rpsResult, setRpsResult] = useState("Pick your move.");
  const [roulette, setRoulette] = useState("Spin when ready.");
  const [rpsWins, setRpsWins] = useState(0);
  const [goblinHits, setGoblinHits] = useState(0);
  const [goblinSpot, setGoblinSpot] = useState(12);
  const [highLowNumber, setHighLowNumber] = useState(50);
  const [highLowMessage, setHighLowMessage] = useState("Guess higher or lower than 50.");
  const [highLowScore, setHighLowScore] = useState(0);
  const [coinResult, setCoinResult] = useState("Heads or tails?");
  const [coinStreak, setCoinStreak] = useState(0);
  const [triviaIndex, setTriviaIndex] = useState(0);
  const [triviaScore, setTriviaScore] = useState(0);
  const [triviaMessage, setTriviaMessage] = useState("Answer the DEKA trivia.");
  const [adminPromptOpen, setAdminPromptOpen] = useState(false);
  const [adminPassword, setAdminPassword] = useState("");
  const [adminUnlocked, setAdminUnlocked] = useState(false);
  const [adminError, setAdminError] = useState("");
  const [adminApples, setAdminApples] = useState<number[]>([]);

  const moveSnake = useCallback((delta: number) => {
    setSnakeDirection(delta);
    setSnake(current => {
      if (snakeOver) return current;
      const head = current[0]!;
      const next = head + delta;
      const hitWall = next < 0 || next >= 80 || Math.abs((next % 10) - (head % 10)) > 1;
      if (hitWall || current.includes(next)) {
        setSnakeLives(lives => {
          const remaining = lives - 1;
          if (remaining <= 0) setSnakeOver(true);
          return Math.max(0, remaining);
        });
        return current;
      }
      const grown = next === snakeFood || adminApples.includes(next);
      if (next === snakeFood) setSnakeFood(Math.floor(Math.random() * 80));
      if (adminApples.includes(next)) setAdminApples(list => list.filter(n => n !== next));
      const body = grown ? current : current.slice(0, -1);
      return [next, ...body];
    });
  }, [snakeOver, snakeFood, adminApples]);

  useEffect(() => {
    if (snakeOver) return;
    const id = window.setInterval(() => moveSnake(snakeDirection), chaosMode ? 140 : 220);
    return () => window.clearInterval(id);
  }, [moveSnake, snakeDirection, snakeOver, chaosMode]);

  const memoryCards = ["🍎", "🍌", "🍇", "🍒", "🍎", "🍌", "🍇", "🍒"];
  const flipMemory = (index: number) => {
    if (memoryMatched.includes(index) || memoryRevealed.includes(index) || memoryRevealed.length === 2) return;
    const next = [...memoryRevealed, index];
    setMemoryRevealed(next);
    if (next.length === 2) {
      const [a, b] = next;
      if (memoryCards[a!] === memoryCards[b!]) {
        setMemoryMatched(m => [...m, a!, b!]);
        setMemoryRevealed([]);
      } else {
        window.setTimeout(() => setMemoryRevealed([]), 550);
      }
    }
  };

  const checkGuess = () => {
    const value = Number(guess);
    const answer = 7;
    if (!guess.trim() || !Number.isInteger(value) || value < 1 || value > 10) {
      setGuessMessage("Enter a whole number from 1 to 10.");
      return;
    }
    setGuessMessage(value === answer ? "You got it! 🎉 Try again whenever you want." : value < answer ? "Too low — try a bigger number." : "Too high — try a smaller number.");
  };

  const fireSurprise = () => {
    const first = SURPRISE_STARTERS[Math.floor(Math.random() * SURPRISE_STARTERS.length)]!;
    const second = SURPRISE_ENDINGS[Math.floor(Math.random() * SURPRISE_ENDINGS.length)]!;
    setSurprise(`${first} ${second}`);
    if (Math.random() > (chaosMode ? 0.48 : 0.82)) onSecret();
  };

  return (
    <div className="h-full overflow-y-auto bg-background p-4 text-foreground sm:p-5">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="mb-1 text-[10px] font-semibold uppercase tracking-[0.22em] text-primary">PLAY • EXPLORE • REPEAT</p>
          <h2 className="font-display text-2xl font-semibold">DEKA Arcade</h2>
          <p className="mt-1 text-xs text-muted-foreground">{chaosMode ? "CHAOS MODE IS ON • expect extra nonsense." : "Small games, local fun, no scores sent anywhere."}</p>
        </div>
        <div className="rounded-xl border bg-card px-3 py-2 text-right">
          <p className="text-[10px] text-muted-foreground">Goblin snacks</p>
          <p className="text-lg font-bold tabular-nums">{clicks}</p>
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <section className="rounded-2xl border bg-card p-4 shadow-sm">
          <div className="mb-3 flex items-center gap-2">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-primary/10 text-xl">👾</span>
            <div><h3 className="text-sm font-semibold">Button Goblin</h3><p className="text-[10px] text-muted-foreground">Clicker • Endless</p></div>
          </div>
          <p className="mb-4 text-xs text-muted-foreground">Feed the tiny goblin. It has a very large appetite.</p>
          <button type="button" onClick={() => setClicks(n => n + 1)} className="w-full rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground transition hover:opacity-90">Feed goblin +1</button>
        </section>
        <section className="rounded-2xl border border-primary/30 bg-card p-4 shadow-sm">
          <div className="mb-3 flex items-center gap-2">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-primary/10 text-xl">💥</span>
            <div><h3 className="text-sm font-semibold">Crashout Console</h3><p className="text-[10px] text-muted-foreground">Fake errors • Maximum drama</p></div>
          </div>
          <p role="status" aria-live="polite" className="mb-3 min-h-14 rounded-lg border border-dashed bg-background p-3 font-mono text-[11px] text-primary">{crashout}</p>
          <button type="button" onClick={() => setCrashout(CRASHOUT_MESSAGES[Math.floor(Math.random() * CRASHOUT_MESSAGES.length)]!)} className="w-full rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground transition hover:opacity-90">CRASH OUT (FAKE)</button>
          <p className="mt-2 text-[10px] text-muted-foreground">Just a joke screen — it does not crash DEKA or touch your files.</p>
        </section>
        <section className="rounded-2xl border bg-card p-4 shadow-sm">
          <div className="mb-3 flex items-center gap-2">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-primary/10 text-xl">🎲</span>
            <div><h3 className="text-sm font-semibold">Surprise Wire</h3><p className="text-[10px] text-muted-foreground">Random nonsense generator</p></div>
          </div>
          <p className="mb-3 min-h-14 rounded-lg border bg-background p-3 text-xs">{surprise}</p>
          <button type="button" onClick={fireSurprise} className="w-full rounded-lg border px-4 py-2.5 text-sm font-semibold transition hover:bg-secondary">Transmit chaos</button>
        </section>
      </div>
      <div className="mt-4 rounded-2xl border border-dashed p-3 text-center">
        <button type="button" onClick={() => { setSecretFound(true); onSecret(); }} className="rounded-lg px-3 py-2 text-xs text-muted-foreground transition hover:bg-secondary hover:text-foreground">{secretFound ? "✦ Secret found: curiosity suits you." : "psst… there's something hiding here"}</button>
        {secretFound && <p className="mt-1 text-xs text-primary">SECRET LOG 001: The best feature is the one you discover yourself.</p>}
      </div>
    </div>
  );
}
