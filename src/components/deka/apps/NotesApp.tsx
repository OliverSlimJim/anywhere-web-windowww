import { useEffect, useRef, useState } from "react";
import { FileText, Plus, Save, Trash2 } from "lucide-react";

const NOTES_KEY = "deka-os-notes-v1";

type Note = {
  id: string;
  title: string;
  body: string;
  updated: number;
};

const welcomeNote = (): Note => ({
  id: crypto.randomUUID(),
  title: "Welcome to Notes",
  body: "This is your little corner of DEKA OS.\n\nNotes save automatically on this device. Make a list, draft an idea, or leave yourself a reminder.",
  updated: Date.now(),
});

export function NotesApp({ storageScope = "regular" }: { storageScope?: "guest" | "regular" }) {
  const storageKey = storageScope === "guest" ? "deka-os-notes-guest-v1" : NOTES_KEY;
  const [notes, setNotes] = useState<Note[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [ready, setReady] = useState(false);
  const [saved, setSaved] = useState(false);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    try {
      const stored = JSON.parse(localStorage.getItem(storageKey) || "[]") as Note[];
      const initial = Array.isArray(stored) && stored.length ? stored : [welcomeNote()];
      setNotes(initial);
      setSelectedId(initial[0]?.id ?? "");
    } catch {
      const initial = welcomeNote();
      setNotes([initial]);
      setSelectedId(initial.id);
    }
    setReady(true);
  }, [storageKey]);

  useEffect(() => {
    if (!ready) return;
    localStorage.setItem(storageKey, JSON.stringify(notes));
    setSaved(true);
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => setSaved(false), 1200);
    return () => {
      if (saveTimer.current) clearTimeout(saveTimer.current);
    };
  }, [notes, ready, storageKey]);

  const selected = notes.find((note) => note.id === selectedId) ?? notes[0];

  const addNote = () => {
    const note: Note = { id: crypto.randomUUID(), title: "Untitled note", body: "", updated: Date.now() };
    setNotes((current) => [note, ...current]);
    setSelectedId(note.id);
  };

  const update = (patch: Partial<Note>) => {
    if (!selected) return;
    setNotes((current) => current.map((note) => (note.id === selected.id ? { ...note, ...patch, updated: Date.now() } : note)));
  };

  const remove = () => {
    if (!selected) return;
    const rest = notes.filter((note) => note.id !== selected.id);
    setNotes(rest);
    setSelectedId(rest[0]?.id ?? "");
  };

  return (
    <div className="flex h-full min-h-0 bg-background">
      <aside className="flex w-40 shrink-0 flex-col border-r bg-card sm:w-52">
        <div className="flex items-center justify-between border-b px-3 py-2.5">
          <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Notes</span>
          <button type="button" className="chrome-btn h-7 w-7" onClick={addNote} aria-label="Create note">
            <Plus className="h-4 w-4" />
          </button>
        </div>
        <div className="min-h-0 flex-1 space-y-1 overflow-y-auto p-2">
          {notes.map((note) => (
            <button
              type="button"
              key={note.id}
              onClick={() => setSelectedId(note.id)}
              className={`w-full rounded-lg border px-3 py-2 text-left transition-colors ${selected?.id === note.id ? "border-primary/40 bg-primary/10" : "border-transparent hover:bg-secondary"}`}
            >
              <span className="block truncate text-xs font-medium text-foreground">{note.title || "Untitled note"}</span>
              <span className="mt-1 block truncate text-[11px] text-muted-foreground">{note.body || "No additional text"}</span>
            </button>
          ))}
          {!notes.length && <p className="p-3 text-xs text-muted-foreground">No notes yet.</p>}
        </div>
      </aside>
      {selected ? (
        <section className="flex min-w-0 flex-1 flex-col">
          <div className="flex items-center gap-2 border-b px-4 py-2">
            <Save className={`h-3.5 w-3.5 ${saved ? "text-primary" : "text-muted-foreground"}`} />
            <span className="text-[11px] text-muted-foreground">{saved ? "Saved on this device" : "Automatic saving"}</span>
            <button type="button" className="chrome-btn ml-auto h-7 w-7" onClick={remove} aria-label="Delete note">
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
          <input
            value={selected.title}
            onChange={(event) => update({ title: event.target.value })}
            aria-label="Note title"
            className="w-full bg-transparent px-5 pt-5 font-display text-xl font-semibold text-foreground outline-none placeholder:text-muted-foreground"
            placeholder="Note title"
          />
          <textarea
            value={selected.body}
            onChange={(event) => update({ body: event.target.value })}
            aria-label="Note contents"
            placeholder="Start writing…"
            className="min-h-0 flex-1 resize-none bg-transparent px-5 py-3 text-sm leading-6 text-foreground outline-none placeholder:text-muted-foreground"
          />
        </section>
      ) : (
        <div className="grid flex-1 place-items-center text-center text-muted-foreground">
          <div>
            <FileText className="mx-auto mb-3 h-8 w-8" />
            <p className="text-sm">Create a note to get started.</p>
            <button type="button" className="mt-3 rounded-lg bg-primary px-3 py-2 text-xs font-medium text-primary-foreground" onClick={addNote}>New note</button>
          </div>
        </div>
      )}
    </div>
  );
}
