import { useCallback, useEffect, useState } from "react";

const SYSTEM_LOGS = [
  "Proxy channel nominal.",
  "Desktop services online.",
  "Window manager ready.",
  "Local storage available.",
  "Network path clear.",
  "Session integrity verified.",
  "Input focus locked.",
  "Render pipeline stable.",
];

export function ArcadeApp({ onSecret, chaosMode }: { onSecret: () => void; chaosMode: boolean }) {
  const [score, setScore] = useState(0);
  const [snake, setSnake] = useState([42, 41, 40]);
  const [snakeFood, setSnakeFood] = useState(24);
  const [snakeOver, setSnakeOver] = useState(false);
  const [snakeLives, setSnakeLives] = useState(2);
  const [snakeDirection, setSnakeDirection] = useState(1);
  const [memoryRevealed, setMemoryRevealed] = useState<number[]>([]);
  const [memoryMatched, setMemoryMatched] = useState<number[]>([]);
  const [guess, setGuess] = useState("");
  const [guessMessage, setGuessMessage] = useState("Pick a number from 1 to 10.");
  const [logLine, setLogLine] = useState("Systems idle.");
  const [rpsResult, setRpsResult] = useState("Choose rock, paper, or scissors.");
  const [rpsWins, setRpsWins] = useState(0);
  const [highLowNumber, setHighLowNumber] = useState(50);
  const [highLowMessage, setHighLowMessage] = useState("Higher or lower than 50?");
  const [highLowScore, setHighLowScore] = useState(0);

  const moveSnake = useCallback(
    (delta: number) => {
      setSnakeDirection(delta);
      setSnake((current) => {
        if (snakeOver) return current;
        const head = current[0]!;
        const next = head + delta;
        const hitWall = next < 0 || next >= 80 || Math.abs((next % 10) - (head % 10)) > 1;
        if (hitWall || current.includes(next)) {
          setSnakeLives((lives) => {
            const remaining = lives - 1;
            if (remaining <= 0) setSnakeOver(true);
            return Math.max(0, remaining);
          });
          return current;
        }
        const grown = next === snakeFood;
        if (grown) setSnakeFood(Math.floor(Math.random() * 80));
        const body = grown ? current : current.slice(0, -1);
        return [next, ...body];
      });
    },
    [snakeOver, snakeFood],
  );

  useEffect(() => {
    if (snakeOver) return;
    const id = window.setInterval(() => moveSnake(snakeDirection), chaosMode ? 130 : 200);
    return () => window.clearInterval(id);
  }, [moveSnake, snakeDirection, snakeOver, chaosMode]);

  const memoryCards = ["\u25c6", "\u25cf", "\u25b2", "\u25a0", "\u25c6", "\u25cf", "\u25b2", "\u25a0"];
  const flipMemory = (index: number) => {
    if (memoryMatched.includes(index) || memoryRevealed.includes(index) || memoryRevealed.length === 2) return;
    const next = [...memoryRevealed, index];
    setMemoryRevealed(next);
    if (next.length === 2) {
      const [a, b] = next;
      if (memoryCards[a!] === memoryCards[b!]) {
        setMemoryMatched((m) => [...m, a!, b!]);
        setMemoryRevealed([]);
        setScore((s) => s + 10);
      } else {
        window.setTimeout(() => setMemoryRevealed([]), 450);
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
    if (value === answer) {
      setGuessMessage("Correct.");
      setScore((s) => s + 5);
    } else {
      setGuessMessage(value < answer ? "Too low." : "Too high.");
    }
  };

  const playRps = (move: "rock" | "paper" | "scissors") => {
    const options = ["rock", "paper", "scissors"] as const;
    const cpu = options[Math.floor(Math.random() * 3)]!;
    if (move === cpu) {
      setRpsResult(`Draw \u2014 both chose ${move}.`);
      return;
    }
    const win =
      (move === "rock" && cpu === "scissors") ||
      (move === "paper" && cpu === "rock") ||
      (move === "scissors" && cpu === "paper");
    if (win) {
      setRpsWins((w) => w + 1);
      setScore((s) => s + 3);
      setRpsResult(`Win \u2014 ${move} beats ${cpu}.`);
    } else {
      setRpsResult(`Loss \u2014 ${cpu} beats ${move}.`);
    }
  };

  const guessHighLow = (dir: "higher" | "lower") => {
    const next = Math.floor(Math.random() * 100) + 1;
    const correct =
      (dir === "higher" && next > highLowNumber) || (dir === "lower" && next < highLowNumber);
    if (correct) {
      setHighLowScore((s) => s + 1);
      setScore((s) => s + 2);
      setHighLowMessage(`${next} \u2014 correct. Streak ${highLowScore + 1}.`);
    } else {
      setHighLowScore(0);
      setHighLowMessage(`${next} \u2014 incorrect.`);
    }
    setHighLowNumber(next);
  };

  return (
    <div className="h-full overflow-y-auto bg-background p-4 text-foreground sm:p-5">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="mb-1 text-[10px] font-semibold uppercase tracking-[0.22em] text-primary">DEKA \u2022 LAB</p>
          <h2 className="font-display text-2xl font-semibold">Arcade</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            {chaosMode ? "Performance mode active \u2014 faster timers." : "Local mini-games. Nothing leaves this device."}
          </p>
        </div>
        <div className="rounded-xl border bg-card px-3 py-2 text-right">
          <p className="text-[10px] text-muted-foreground">Score</p>
          <p className="text-lg font-bold tabular-nums">{score}</p>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <section className="rounded-2xl border bg-card p-4 shadow-sm">
          <div className="mb-3 flex items-center gap-2">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-primary/10 text-sm font-bold text-primary">01</span>
            <div>
              <h3 className="text-sm font-semibold">Pulse</h3>
              <p className="text-[10px] text-muted-foreground">Reaction counter</p>
            </div>
          </div>
          <p className="mb-4 text-xs text-muted-foreground">Register inputs. Build a local score.</p>
          <button
            type="button"
            onClick={() => setScore((n) => n + 1)}
            className="w-full rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground transition hover:opacity-90"
          >
            Register +1
          </button>
        </section>

        <section className="rounded-2xl border bg-card p-4 shadow-sm">
          <div className="mb-3 flex items-center gap-2">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-primary/10 text-sm font-bold text-primary">02</span>
            <div>
              <h3 className="text-sm font-semibold">System log</h3>
              <p className="text-[10px] text-muted-foreground">Status readout</p>
            </div>
          </div>
          <p role="status" aria-live="polite" className="mb-3 min-h-14 rounded-lg border bg-background p-3 font-mono text-[11px] text-primary">
            {logLine}
          </p>
          <button
            type="button"
            onClick={() => setLogLine(SYSTEM_LOGS[Math.floor(Math.random() * SYSTEM_LOGS.length)]!)}
            className="w-full rounded-lg border px-4 py-2.5 text-sm font-semibold transition hover:bg-secondary"
          >
            Sample log
          </button>
        </section>

        <section className="rounded-2xl border bg-card p-4 shadow-sm">
          <div className="mb-3 flex items-center gap-2">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-primary/10 text-sm font-bold text-primary">03</span>
            <div>
              <h3 className="text-sm font-semibold">RPS</h3>
              <p className="text-[10px] text-muted-foreground">Wins: {rpsWins}</p>
            </div>
          </div>
          <p className="mb-3 min-h-10 text-xs text-muted-foreground">{rpsResult}</p>
          <div className="grid grid-cols-3 gap-2">
            {(["rock", "paper", "scissors"] as const).map((move) => (
              <button
                key={move}
                type="button"
                onClick={() => playRps(move)}
                className="rounded-lg border px-2 py-2 text-xs font-semibold capitalize transition hover:bg-secondary"
              >
                {move}
              </button>
            ))}
          </div>
        </section>

        <section className="rounded-2xl border bg-card p-4 shadow-sm sm:col-span-2">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-primary/10 text-sm font-bold text-primary">04</span>
              <div>
                <h3 className="text-sm font-semibold">Grid snake</h3>
                <p className="text-[10px] text-muted-foreground">Lives {snakeLives} \u00b7 {snakeOver ? "Game over" : "Running"}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setSnake([42, 41, 40]);
                setSnakeFood(24);
                setSnakeLives(2);
                setSnakeDirection(1);
                setSnakeOver(false);
              }}
              className="rounded-lg border px-3 py-1.5 text-xs hover:bg-secondary"
            >
              Reset
            </button>
          </div>
          <div className="mb-3 grid grid-cols-10 gap-0.5 rounded-lg border bg-background p-1">
            {Array.from({ length: 80 }, (_, i) => {
              const isHead = snake[0] === i;
              const isBody = snake.includes(i);
              const isFood = snakeFood === i;
              return (
                <div
                  key={i}
                  className={
                    "aspect-square rounded-[2px] " +
                    (isHead ? "bg-primary" : isBody ? "bg-primary/50" : isFood ? "bg-chart-2" : "bg-secondary/40")
                  }
                />
              );
            })}
          </div>
          <div className="grid grid-cols-3 gap-1">
            <span />
            <button type="button" className="rounded border py-1 text-xs hover:bg-secondary" onClick={() => moveSnake(-10)}>\u2191</button>
            <span />
            <button type="button" className="rounded border py-1 text-xs hover:bg-secondary" onClick={() => moveSnake(-1)}>\u2190</button>
            <button type="button" className="rounded border py-1 text-xs hover:bg-secondary" onClick={() => moveSnake(10)}>\u2193</button>
            <button type="button" className="rounded border py-1 text-xs hover:bg-secondary" onClick={() => moveSnake(1)}>\u2192</button>
          </div>
        </section>

        <section className="rounded-2xl border bg-card p-4 shadow-sm">
          <div className="mb-3 flex items-center gap-2">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-primary/10 text-sm font-bold text-primary">05</span>
            <div>
              <h3 className="text-sm font-semibold">Memory</h3>
              <p className="text-[10px] text-muted-foreground">Match pairs</p>
            </div>
          </div>
          <div className="grid grid-cols-4 gap-2">
            {memoryCards.map((card, index) => {
              const show = memoryRevealed.includes(index) || memoryMatched.includes(index);
              return (
                <button
                  key={index}
                  type="button"
                  onClick={() => flipMemory(index)}
                  className="grid aspect-square place-items-center rounded-lg border bg-background text-sm font-semibold transition hover:bg-secondary"
                >
                  {show ? card : "\u00b7"}
                </button>
              );
            })}
          </div>
        </section>

        <section className="rounded-2xl border bg-card p-4 shadow-sm">
          <div className="mb-3 flex items-center gap-2">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-primary/10 text-sm font-bold text-primary">06</span>
            <div>
              <h3 className="text-sm font-semibold">Range</h3>
              <p className="text-[10px] text-muted-foreground">Guess 1\u201310</p>
            </div>
          </div>
          <p className="mb-2 text-xs text-muted-foreground">{guessMessage}</p>
          <div className="flex gap-2">
            <input
              className="h-9 flex-1 rounded-lg border bg-background px-3 text-sm"
              value={guess}
              onChange={(e) => setGuess(e.target.value)}
              inputMode="numeric"
            />
            <button type="button" onClick={checkGuess} className="rounded-lg bg-primary px-3 text-xs font-semibold text-primary-foreground">
              Check
            </button>
          </div>
        </section>

        <section className="rounded-2xl border bg-card p-4 shadow-sm">
          <div className="mb-3 flex items-center gap-2">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-primary/10 text-sm font-bold text-primary">07</span>
            <div>
              <h3 className="text-sm font-semibold">Trend</h3>
              <p className="text-[10px] text-muted-foreground">Current: {highLowNumber}</p>
            </div>
          </div>
          <p className="mb-3 text-xs text-muted-foreground">{highLowMessage}</p>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={() => guessHighLow("higher")} className="rounded-lg border px-3 py-2 text-xs font-semibold hover:bg-secondary">
              Higher
            </button>
            <button type="button" onClick={() => guessHighLow("lower")} className="rounded-lg border px-3 py-2 text-xs font-semibold hover:bg-secondary">
              Lower
            </button>
          </div>
        </section>
      </div>

      <div className="mt-4 rounded-2xl border border-dashed p-3 text-center">
        <button
          type="button"
          onClick={onSecret}
          className="rounded-lg px-3 py-2 text-xs text-muted-foreground transition hover:bg-secondary hover:text-foreground"
        >
          Diagnostics complete
        </button>
      </div>
    </div>
  );
}
