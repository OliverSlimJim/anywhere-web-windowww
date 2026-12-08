import { useEffect, useRef, useState } from "react";
import { Gamepad2, Play, Upload, X } from "lucide-react";

type LocalGame = { id: string; name: string; url: string };

export function GameLibraryApp() {
  const [games, setGames] = useState<LocalGame[]>([]);
  const [activeId, setActiveId] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const gamesRef = useRef(games);
  gamesRef.current = games;
  useEffect(() => () => gamesRef.current.forEach(game => URL.revokeObjectURL(game.url)), []);
  const addGames = (list: FileList | null) => {
    if (!list?.length) return;
    const next = Array.from(list).filter(file => /\.html?$/i.test(file.name)).map(file => ({ id: crypto.randomUUID(), name: file.name, url: URL.createObjectURL(file) }));
    setGames(current => [...current, ...next]);
    if (next[0]) setActiveId(next[0].id);
  };
  const active = games.find(game => game.id === activeId);
  return <div className="flex h-full min-h-0 flex-col bg-background p-4 text-foreground"><div className="mb-4 flex flex-wrap items-center gap-3"><span className="grid h-11 w-11 place-items-center rounded-xl bg-primary/15 text-primary"><Gamepad2 className="h-6 w-6" /></span><div className="min-w-0 flex-1"><h2 className="font-display text-xl font-semibold">Game Library</h2><p className="text-xs text-muted-foreground">Run local HTML games in a sandbox.</p></div><button type="button" onClick={() => inputRef.current?.click()} className="flex items-center gap-2 rounded-lg bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground"><Upload className="h-4 w-4" /> Add HTML games</button><input ref={inputRef} type="file" accept=".html,.htm,text/html" multiple className="hidden" onChange={event => { addGames(event.target.files); event.currentTarget.value = ""; }} /></div><div className="flex min-h-0 flex-1 gap-3">{games.length > 0 && <aside className="w-36 shrink-0 space-y-1 overflow-y-auto sm:w-48">{games.map(game => <div key={game.id} className={"flex items-center gap-1 rounded-lg border p-1 " + (game.id === activeId ? "border-primary bg-primary/10" : "border-transparent")}><button type="button" onClick={() => setActiveId(game.id)} className="min-w-0 flex-1 truncate px-2 py-2 text-left text-xs"><Play className="mr-1 inline h-3 w-3" />{game.name}</button><button type="button" aria-label={"Remove " + game.name} onClick={() => { URL.revokeObjectURL(game.url); setGames(current => current.filter(item => item.id !== game.id)); if (activeId === game.id) setActiveId(games.find(item => item.id !== game.id)?.id ?? ""); }} className="rounded p-1 hover:bg-secondary"><X className="h-3 w-3" /></button></div>)}</aside>}{active ? <iframe key={active.id} title={"Local game " + active.name} src={active.url} sandbox="allow-scripts allow-forms" className="min-h-[220px] min-w-0 flex-1 rounded-xl border bg-white" /> : <div className="grid flex-1 place-items-center rounded-xl border border-dashed p-8 text-center"><div><Gamepad2 className="mx-auto mb-3 h-10 w-10 text-primary" /><p className="text-sm font-semibold">Your library is ready</p><p className="mt-1 max-w-xs text-xs text-muted-foreground">Add .html or .htm games from your device. Games run in an isolated frame and are not uploaded.</p></div></div>}</div></div>;
}
