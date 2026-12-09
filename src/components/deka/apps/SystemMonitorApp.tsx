import { useEffect, useState } from "react";
import { Activity, Cpu, HardDrive, Monitor, Wifi, WifiOff } from "lucide-react";

type MemoryPerformance = Performance & { memory?: { usedJSHeapSize: number; totalJSHeapSize: number; jsHeapSizeLimit: number } };

function formatBytes(value?: number) {
  if (typeof value !== "number" || !Number.isFinite(value)) return "Not available";
  const units = ["B", "KB", "MB", "GB"];
  let size = value, index = 0;
  while (size >= 1024 && index < units.length - 1) { size /= 1024; index++; }
  return size.toFixed(index === 0 ? 0 : 1) + " " + units[index];
}

export function SystemMonitorApp() {
  const [online, setOnline] = useState(navigator.onLine);
  const [storage, setStorage] = useState<{ usage: number | undefined; quota: number | undefined }>({ usage: undefined, quota: undefined });
  const [clock, setClock] = useState(() => new Date());
  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    const timer = window.setInterval(() => setClock(new Date()), 1000);
    const storageManager = navigator.storage;
    if (storageManager?.estimate) void storageManager.estimate().then(value => setStorage({ usage: value.usage, quota: value.quota })).catch(() => undefined);
    return () => { window.removeEventListener("online", update); window.removeEventListener("offline", update); window.clearInterval(timer); };
  }, []);
  const memory = (performance as MemoryPerformance).memory;
  const deviceMemory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
  const cards = [
    { title: "Network", value: online ? "Online" : "Offline", detail: "Browser connection status", icon: online ? Wifi : WifiOff },
    { title: "CPU threads", value: navigator.hardwareConcurrency ? String(navigator.hardwareConcurrency) : "Not available", detail: "Logical processors reported by browser", icon: Cpu },
    { title: "Device memory", value: deviceMemory ? deviceMemory + " GB" : "Not exposed", detail: "Optional browser estimate", icon: HardDrive },
    { title: "JavaScript memory", value: memory ? formatBytes(memory.usedJSHeapSize) : "Not exposed", detail: memory ? "Used by this page's JavaScript" : "Browser may hide this metric", icon: Activity },
    { title: "Site storage", value: formatBytes(storage.usage), detail: storage.quota ? "Quota: " + formatBytes(storage.quota) : "Storage estimate for this site", icon: HardDrive },
    { title: "Viewport", value: window.innerWidth + " × " + window.innerHeight, detail: "Current page dimensions", icon: Monitor },
  ];
  return <div className="h-full overflow-y-auto bg-background p-5 text-foreground"><div className="mb-5 flex items-center gap-3"><span className="grid h-11 w-11 place-items-center rounded-xl bg-primary/15 text-primary"><Activity className="h-5 w-5" /></span><div><h2 className="font-display text-xl font-semibold">System Monitor</h2><p className="text-xs text-muted-foreground">Browser-visible diagnostics · updated {clock.toLocaleTimeString()}</p></div></div><div className="grid gap-3 sm:grid-cols-2">{cards.map(card => { const Icon = card.icon; return <section key={card.title} className="rounded-xl border bg-card p-4"><div className="flex items-center gap-2 text-xs text-muted-foreground"><Icon className="h-4 w-4 text-primary" />{card.title}</div><p className="mt-3 text-xl font-semibold">{card.value}</p><p className="mt-1 text-[11px] text-muted-foreground">{card.detail}</p></section>; })}</div><p className="mt-4 rounded-xl border bg-secondary/50 p-3 text-xs leading-5 text-muted-foreground">Privacy note: ChromeOS and your browser hide many system details from websites. This monitor only displays information the browser chooses to expose; it cannot inspect other apps, processes, or private device files.</p></div>;
}
