import { useEffect, useMemo, useState } from "react";

type ClickerSave = {
  coins: number;
  totalEarned: number;
  clickPower: number;
  clickUpgrades: number[];
  workers: number[];
  multiplierLevel: number;
};

const UPGRADES = [
  { name: "Precision Input", description: "+1 credit per click", baseCost: 15, kind: "click", amount: 1, icon: "01" },
  { name: "Reinforced Interface", description: "+5 credits per click", baseCost: 120, kind: "click", amount: 5, icon: "02" },
  { name: "Signal Amplifier", description: "+25 credits per click", baseCost: 850, kind: "click", amount: 25, icon: "03" },
  { name: "Core Accelerator", description: "+100 credits per click", baseCost: 6000, kind: "click", amount: 100, icon: "04" },
  { name: "Overclock Module", description: "+500 credits per click", baseCost: 45000, kind: "click", amount: 500, icon: "05" },
  { name: "Quantum Tap", description: "+2,500 credits per click", baseCost: 300000, kind: "click", amount: 2500, icon: "06" },
  { name: "Output Doubler", description: "Double all credit earnings", baseCost: 2500, kind: "multiplier", amount: 2, icon: "x2" },
  { name: "Cascade Doubler", description: "Double all credit earnings again", baseCost: 100000, kind: "multiplier", amount: 2, icon: "x4" },
];

const WORKERS = [
  { name: "Idle Node", description: "1 credit / sec", baseCost: 25, rate: 1, icon: "N1" },
  { name: "Background Agent", description: "5 credits / sec", baseCost: 150, rate: 5, icon: "N2" },
  { name: "Process Cluster", description: "18 credits / sec", baseCost: 700, rate: 18, icon: "N3" },
  { name: "Mining Array", description: "75 credits / sec", baseCost: 3500, rate: 75, icon: "N4" },
  { name: "Compute Bay", description: "300 credits / sec", baseCost: 18000, rate: 300, icon: "N5" },
  { name: "Factory Line", description: "1,500 credits / sec", baseCost: 100000, rate: 1500, icon: "N6" },
  { name: "Orbital Grid", description: "8,000 credits / sec", baseCost: 750000, rate: 8000, icon: "N7" },
  { name: "Command Core", description: "50,000 credits / sec", baseCost: 6000000, rate: 50000, icon: "N8" },
];

const freshSave = (): ClickerSave => ({
  coins: 0,
  totalEarned: 0,
  clickPower: 1,
  clickUpgrades: UPGRADES.map(() => 0),
  workers: WORKERS.map(() => 0),
  multiplierLevel: 0,
});

const format = (value: number) => {
  if (value >= 1e12) return (value / 1e12).toFixed(2) + "T";
  if (value >= 1e9) return (value / 1e9).toFixed(2) + "B";
  if (value >= 1e6) return (value / 1e6).toFixed(2) + "M";
  if (value >= 1000) return (value / 1000).toFixed(1) + "K";
  return Math.floor(value).toLocaleString();
};

export function GoblinClickerApp({ userName }: { userName: string }) {
  const storageKey = "deka-core-clicker-v1-" + (userName.trim().toLowerCase().replace(/[^a-z0-9_-]/g, "_") || "guest");
  const [save, setSave] = useState<ClickerSave>(freshSave);
  const [loadedKey, setLoadedKey] = useState("");
  const [message, setMessage] = useState("Core online. Tap to generate credits.");

  useEffect(() => {
    setLoadedKey("");
    try {
      const raw = window.localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<ClickerSave>;
        const defaults = freshSave();
        setSave({
          coins: Math.max(0, Number(parsed.coins) || 0),
          totalEarned: Math.max(0, Number(parsed.totalEarned) || 0),
          clickPower: Math.max(1, Number(parsed.clickPower) || 1),
          clickUpgrades: defaults.clickUpgrades.map((_, i) => Math.max(0, Number(parsed.clickUpgrades?.[i]) || 0)),
          workers: defaults.workers.map((_, i) => Math.max(0, Number(parsed.workers?.[i]) || 0)),
          multiplierLevel: Math.max(0, Math.min(2, Number(parsed.multiplierLevel) || 0)),
        });
      } else {
        setSave(freshSave());
      }
    } catch {
      setSave(freshSave());
    }
    setLoadedKey(storageKey);
  }, [storageKey]);

  useEffect(() => {
    if (loadedKey !== storageKey) return;
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(save));
    } catch {
      /* Storage may be disabled. */
    }
  }, [save, loadedKey, storageKey]);

  const multiplier = Math.pow(2, save.multiplierLevel);
  const coinsPerSecond = useMemo(
    () => WORKERS.reduce((sum, worker, i) => sum + worker.rate * (save.workers[i] || 0), 0) * multiplier,
    [save.workers, multiplier],
  );

  useEffect(() => {
    if (loadedKey !== storageKey || coinsPerSecond <= 0) return;
    const timer = window.setInterval(() => {
      setSave((current) => ({
        ...current,
        coins: current.coins + coinsPerSecond,
        totalEarned: current.totalEarned + coinsPerSecond,
      }));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [coinsPerSecond, loadedKey, storageKey]);

  const clickCore = () => {
    const gain = save.clickPower * multiplier;
    setSave((current) => ({
      ...current,
      coins: current.coins + gain,
      totalEarned: current.totalEarned + gain,
    }));
    setMessage("+" + format(gain) + " credits.");
  };

  const buyUpgrade = (index: number) => {
    const upgrade = UPGRADES[index];
    if (!upgrade) return;
    const level = save.clickUpgrades[index] || 0;
    const cost = Math.ceil(upgrade.baseCost * Math.pow(2.15, level));
    if (upgrade.kind === "multiplier" && level >= 1) {
      setMessage("Multiplier already at max.");
      return;
    }
    if (save.coins < cost) {
      setMessage("Insufficient credits.");
      return;
    }
    setSave((current) => {
      const levels = [...current.clickUpgrades];
      levels[index] = (levels[index] || 0) + 1;
      return {
        ...current,
        coins: current.coins - cost,
        clickUpgrades: levels,
        clickPower: current.clickPower + (upgrade.kind === "click" ? upgrade.amount : 0),
        multiplierLevel: current.multiplierLevel + (upgrade.kind === "multiplier" ? 1 : 0),
      };
    });
    setMessage(upgrade.name + " installed.");
  };

  const hireWorker = (index: number) => {
    const worker = WORKERS[index];
    if (!worker) return;
    const level = save.workers[index] || 0;
    const cost = Math.ceil(worker.baseCost * Math.pow(1.17, level));
    if (save.coins < cost) {
      setMessage("Insufficient credits.");
      return;
    }
    setSave((current) => {
      const workers = [...current.workers];
      workers[index] = (workers[index] || 0) + 1;
      return { ...current, coins: current.coins - cost, workers };
    });
    setMessage(worker.name + " deployed.");
  };

  const resetGame = () => {
    if (!window.confirm("Reset Core Clicker progress for this profile?")) return;
    setSave(freshSave());
    setMessage("Progress cleared.");
  };

  if (loadedKey !== storageKey) {
    return <div className="grid min-h-64 place-items-center text-sm text-muted-foreground">Loading core\u2026</div>;
  }

  return (
    <div className="h-full min-h-0 overflow-y-auto overscroll-contain space-y-4 p-3 sm:p-5">
      <header className="overflow-hidden rounded-2xl border border-primary/25 bg-gradient-to-br from-background via-card to-background p-4 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.25em] text-primary">DEKA \u2022 IDLE CORE</p>
            <h1 className="mt-1 text-2xl font-black sm:text-3xl">Core Clicker</h1>
            <p className="mt-1 text-xs text-muted-foreground">Build throughput. Scale production.</p>
          </div>
          <button type="button" onClick={resetGame} className="rounded-lg border px-3 py-2 text-xs hover:bg-secondary">
            Reset
          </button>
        </div>
        <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <div className="rounded-xl border bg-card/80 p-3">
            <p className="text-[10px] text-muted-foreground">CREDITS</p>
            <p className="mt-1 text-xl font-black tabular-nums">{format(save.coins)}</p>
          </div>
          <div className="rounded-xl border bg-card/80 p-3">
            <p className="text-[10px] text-muted-foreground">PER CLICK</p>
            <p className="mt-1 text-xl font-black tabular-nums">{format(save.clickPower * multiplier)}</p>
          </div>
          <div className="rounded-xl border bg-card/80 p-3">
            <p className="text-[10px] text-muted-foreground">PER SECOND</p>
            <p className="mt-1 text-xl font-black tabular-nums">{format(coinsPerSecond)}</p>
          </div>
          <div className="rounded-xl border bg-card/80 p-3">
            <p className="text-[10px] text-muted-foreground">LIFETIME</p>
            <p className="mt-1 text-xl font-black tabular-nums">{format(save.totalEarned)}</p>
          </div>
        </div>
        <div className="mt-5 flex flex-col items-center rounded-2xl border bg-card/60 p-4">
          <p className="text-xs uppercase tracking-wider text-muted-foreground">Primary core</p>
          <button
            type="button"
            onClick={clickCore}
            aria-label="Generate credits"
            className="mt-3 grid h-24 w-24 place-items-center rounded-full border-2 border-primary/40 bg-primary/15 text-2xl font-black text-primary transition hover:scale-105 active:scale-95 sm:h-28 sm:w-28"
          >
            D
          </button>
          <p className="mt-3 text-center text-xs text-muted-foreground">TAP TO GENERATE</p>
          <p role="status" aria-live="polite" className="mt-2 min-h-5 text-center text-xs font-semibold text-primary">
            {message}
          </p>
        </div>
      </header>

      <section className="rounded-2xl border bg-card p-4">
        <div className="mb-3 flex items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold">Click upgrades</h2>
            <p className="text-[11px] text-muted-foreground">Costs rise with each purchase.</p>
          </div>
          <span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-bold">{format(save.clickPower * multiplier)} / click</span>
        </div>
        <div className="grid gap-2 sm:grid-cols-2">
          {UPGRADES.map((upgrade, index) => {
            const level = save.clickUpgrades[index] || 0;
            const cost = Math.ceil(upgrade.baseCost * Math.pow(2.15, level));
            return (
              <article key={upgrade.name} className="flex items-center gap-3 rounded-xl border p-3">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-secondary text-xs font-bold text-primary">
                  {upgrade.icon}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold">
                    {upgrade.name} <span className="text-muted-foreground">Lv.{level}</span>
                  </p>
                  <p className="mt-1 text-[10px] text-muted-foreground">{upgrade.description}</p>
                  <p className="mt-1 text-[10px] font-semibold text-primary">{format(cost)} credits</p>
                </div>
                <button
                  type="button"
                  disabled={save.coins < cost || (upgrade.kind === "multiplier" && level >= 1)}
                  onClick={() => buyUpgrade(index)}
                  className="rounded-lg bg-primary px-3 py-2 text-[10px] font-bold text-primary-foreground disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Buy
                </button>
              </article>
            );
          })}
        </div>
      </section>

      <section className="rounded-2xl border bg-card p-4">
        <div className="mb-3">
          <h2 className="text-base font-bold">Automation nodes</h2>
          <p className="text-[11px] text-muted-foreground">Passive income while this app is open.</p>
        </div>
        <div className="grid gap-2 sm:grid-cols-2">
          {WORKERS.map((worker, index) => {
            const count = save.workers[index] || 0;
            const cost = Math.ceil(worker.baseCost * Math.pow(1.17, count));
            return (
              <article key={worker.name} className="flex items-center gap-3 rounded-xl border p-3">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-secondary text-xs font-bold text-primary">
                  {worker.icon}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold">
                    {worker.name} <span className="text-muted-foreground">\u00d7{count}</span>
                  </p>
                  <p className="mt-1 text-[10px] text-muted-foreground">{worker.description}</p>
                  <p className="mt-1 text-[10px] font-semibold text-primary">{format(cost)} credits</p>
                </div>
                <button
                  type="button"
                  disabled={save.coins < cost}
                  onClick={() => hireWorker(index)}
                  className="rounded-lg bg-primary px-3 py-2 text-[10px] font-bold text-primary-foreground disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Deploy
                </button>
              </article>
            );
          })}
        </div>
      </section>
      <footer className="rounded-xl border border-dashed p-3 text-center text-[10px] text-muted-foreground">
        Progress saves locally for {userName || "this profile"}.
      </footer>
    </div>
  );
}
