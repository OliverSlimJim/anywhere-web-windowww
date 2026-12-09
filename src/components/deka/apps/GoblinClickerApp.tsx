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
  { name: "Pointy Mouse", description: "+1 coin per click", baseCost: 15, kind: "click", amount: 1, icon: "🖱️" },
  { name: "Goblin Gloves", description: "+5 coins per click", baseCost: 120, kind: "click", amount: 5, icon: "🧤" },
  { name: "Golden Fingernails", description: "+25 coins per click", baseCost: 850, kind: "click", amount: 25, icon: "💅" },
  { name: "Goblin Gym", description: "+100 coins per click", baseCost: 6000, kind: "click", amount: 100, icon: "🏋️" },
  { name: "Mega Bonk", description: "+500 coins per click", baseCost: 45000, kind: "click", amount: 500, icon: "🔨" },
  { name: "Chaos Clicker", description: "+2,500 coins per click", baseCost: 300000, kind: "click", amount: 2500, icon: "🌀" },
  { name: "Shiny Goblin Crown", description: "Double all coin earnings", baseCost: 2500, kind: "multiplier", amount: 2, icon: "👑" },
  { name: "Royal Goblin Crown", description: "Double all coin earnings again", baseCost: 100000, kind: "multiplier", amount: 2, icon: "💎" },
];

const WORKERS = [
  { name: "Baby Goblin", description: "Makes 1 coin each second", baseCost: 25, rate: 1, icon: "👺" },
  { name: "Gremlin Intern", description: "Makes 5 coins each second", baseCost: 150, rate: 5, icon: "👾" },
  { name: "Goblin Chef", description: "Makes 18 coins each second", baseCost: 700, rate: 18, icon: "🧑‍🍳" },
  { name: "Coin Miner", description: "Makes 75 coins each second", baseCost: 3500, rate: 75, icon: "⛏️" },
  { name: "Goblin Wizard", description: "Makes 300 coins each second", baseCost: 18000, rate: 300, icon: "🧙" },
  { name: "Goblin Factory", description: "Makes 1,500 coins each second", baseCost: 100000, rate: 1500, icon: "🏭" },
  { name: "Goblin Dragon", description: "Makes 8,000 coins each second", baseCost: 750000, rate: 8000, icon: "🐉" },
  { name: "Goblin Overlord", description: "Makes 50,000 coins each second", baseCost: 6000000, rate: 50000, icon: "🦹" },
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
  const storageKey = "deka-goblin-clicker-v1-" + (userName.trim().toLowerCase().replace(/[^a-z0-9_-]/g, "_") || "guest");
  const [save, setSave] = useState<ClickerSave>(freshSave);
  const [loadedKey, setLoadedKey] = useState("");
  const [message, setMessage] = useState("The goblins are ready. Click the big goblin to start!");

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
    try { window.localStorage.setItem(storageKey, JSON.stringify(save)); } catch { /* Storage may be disabled. */ }
  }, [save, loadedKey, storageKey]);

  const multiplier = Math.pow(2, save.multiplierLevel);
  const coinsPerSecond = useMemo(
    () => WORKERS.reduce((sum, worker, i) => sum + worker.rate * (save.workers[i] || 0), 0) * multiplier,
    [save.workers, multiplier],
  );

  useEffect(() => {
    if (loadedKey !== storageKey || coinsPerSecond <= 0) return;
    const timer = window.setInterval(() => {
      setSave(current => ({ ...current, coins: current.coins + coinsPerSecond, totalEarned: current.totalEarned + coinsPerSecond }));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [coinsPerSecond, loadedKey, storageKey]);

  const clickGoblin = () => {
    const gain = save.clickPower * multiplier;
    setSave(current => ({ ...current, coins: current.coins + gain, totalEarned: current.totalEarned + gain }));
    setMessage("BONK! +" + format(gain) + " coins. The goblin approves.");
  };

  const buyUpgrade = (index: number) => {
    const upgrade = UPGRADES[index];
    if (!upgrade) return;
    const level = save.clickUpgrades[index] || 0;
    const cost = Math.ceil(upgrade.baseCost * Math.pow(2.15, level));
    if (upgrade.kind === "multiplier" && level >= 1) { setMessage("That multiplier upgrade is already maxed out."); return; }
    if (save.coins < cost) { setMessage("Not enough coins yet. Send the goblin back to work!"); return; }
    setSave(current => {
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
    setMessage(upgrade.name + " purchased! The goblin economy grows.");
  };

  const hireWorker = (index: number) => {
    const worker = WORKERS[index];
    if (!worker) return;
    const level = save.workers[index] || 0;
    const cost = Math.ceil(worker.baseCost * Math.pow(1.17, level));
    if (save.coins < cost) { setMessage("You're a few coins short. Keep clicking!"); return; }
    setSave(current => {
      const workers = [...current.workers];
      workers[index] = (workers[index] || 0) + 1;
      return { ...current, coins: current.coins - cost, workers };
    });
    setMessage(worker.name + " hired! Passive income increased.");
  };

  const resetGame = () => {
    if (!window.confirm("Reset Goblin Clicker? This erases this username's local game save.")) return;
    setSave(freshSave());
    setMessage("Fresh goblin economy. Let's get clicking!");
  };

  if (loadedKey !== storageKey) return <div className="grid min-h-64 place-items-center text-sm text-muted-foreground">Waking up the goblin accountants…</div>;

  return (
    <div className="h-full min-h-0 overflow-y-auto overscroll-contain space-y-4 p-3 sm:p-5">
      <header className="overflow-hidden rounded-2xl border border-emerald-500/30 bg-gradient-to-br from-emerald-950 via-slate-900 to-purple-950 p-4 text-white sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div><p className="text-[10px] font-bold uppercase tracking-[0.25em] text-emerald-300">DEKA • IDLE EMPIRE</p><h1 className="mt-1 text-2xl font-black sm:text-3xl">Goblin Clicker</h1><p className="mt-1 text-xs text-emerald-100/75">One click closer to goblin world domination.</p></div>
          <button type="button" onClick={resetGame} className="rounded-lg border border-white/20 px-3 py-2 text-xs hover:bg-white/10">Reset save</button>
        </div>
        <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <div className="rounded-xl bg-black/25 p-3"><p className="text-[10px] text-emerald-100/70">COINS</p><p className="mt-1 text-xl font-black">{format(save.coins)} 🪙</p></div>
          <div className="rounded-xl bg-black/25 p-3"><p className="text-[10px] text-emerald-100/70">PER CLICK</p><p className="mt-1 text-xl font-black">{format(save.clickPower * multiplier)}</p></div>
          <div className="rounded-xl bg-black/25 p-3"><p className="text-[10px] text-emerald-100/70">PER SECOND</p><p className="mt-1 text-xl font-black">{format(coinsPerSecond)}</p></div>
          <div className="rounded-xl bg-black/25 p-3"><p className="text-[10px] text-emerald-100/70">ALL-TIME EARNED</p><p className="mt-1 text-xl font-black">{format(save.totalEarned)}</p></div>
        </div>
        <div className="mt-5 flex flex-col items-center rounded-2xl border border-white/10 bg-black/20 p-4">
          <p className="text-xs text-emerald-100/80">THE GOBLIN KING</p>
          <button type="button" onClick={clickGoblin} aria-label="Click the goblin king to earn coins" className="mt-2 select-none rounded-full text-7xl transition duration-100 hover:scale-110 active:scale-90 sm:text-8xl">👺</button>
          <p className="mt-2 text-center text-xs text-emerald-100/75">CLICK THE GOBLIN • GET RICH</p>
          <p role="status" aria-live="polite" className="mt-2 min-h-5 text-center text-xs font-semibold text-yellow-300">{message}</p>
        </div>
      </header>

      <section className="rounded-2xl border bg-card p-4">
        <div className="mb-3 flex items-center justify-between gap-2"><div><h2 className="text-base font-bold">🛠️ Click upgrades</h2><p className="text-[11px] text-muted-foreground">Make every bonk count. Prices increase each time you buy one.</p></div><span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-bold">{format(save.clickPower * multiplier)} / click</span></div>
        <div className="grid gap-2 sm:grid-cols-2">
          {UPGRADES.map((upgrade, index) => {
            const level = save.clickUpgrades[index] || 0;
            const cost = Math.ceil(upgrade.baseCost * Math.pow(2.15, level));
            return <article key={upgrade.name} className="flex items-center gap-3 rounded-xl border p-3">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-secondary text-2xl">{upgrade.icon}</span>
              <div className="min-w-0 flex-1"><p className="text-xs font-bold">{upgrade.name} <span className="text-muted-foreground">Lv.{level}</span></p><p className="mt-1 text-[10px] text-muted-foreground">{upgrade.description}</p><p className="mt-1 text-[10px] font-semibold text-emerald-600">{format(cost)} coins</p></div>
              <button type="button" disabled={save.coins < cost || (upgrade.kind === "multiplier" && level >= 1)} onClick={() => buyUpgrade(index)} className="rounded-lg bg-primary px-3 py-2 text-[10px] font-bold text-primary-foreground disabled:cursor-not-allowed disabled:opacity-40">Buy</button>
            </article>;
          })}
        </div>
      </section>

      <section className="rounded-2xl border bg-card p-4">
        <div className="mb-3"><h2 className="text-base font-bold">👷 Hire your clickers</h2><p className="text-[11px] text-muted-foreground">Workers keep earning coins while this app is open. Hire more to build your goblin empire.</p></div>
        <div className="grid gap-2 sm:grid-cols-2">
          {WORKERS.map((worker, index) => {
            const count = save.workers[index] || 0;
            const cost = Math.ceil(worker.baseCost * Math.pow(1.17, count));
            return <article key={worker.name} className="flex items-center gap-3 rounded-xl border p-3">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-secondary text-2xl">{worker.icon}</span>
              <div className="min-w-0 flex-1"><p className="text-xs font-bold">{worker.name} <span className="text-muted-foreground">×{count}</span></p><p className="mt-1 text-[10px] text-muted-foreground">{worker.description}</p><p className="mt-1 text-[10px] font-semibold text-emerald-600">{format(cost)} coins</p></div>
              <button type="button" disabled={save.coins < cost} onClick={() => hireWorker(index)} className="rounded-lg bg-primary px-3 py-2 text-[10px] font-bold text-primary-foreground disabled:cursor-not-allowed disabled:opacity-40">Hire</button>
            </article>;
          })}
        </div>
      </section>
      <footer className="rounded-xl border border-dashed p-3 text-center text-[10px] text-muted-foreground">Goblin progress saves in this browser for {userName || "this player"}. Cloud syncing is not enabled for this game's save yet.</footer>
    </div>
  );
}
