import { useEffect, useRef, useState } from "react";
import { Download, File, FileImage, FileText, FolderOpen, HardDrive, Pencil, Trash2, Upload } from "lucide-react";

type StoredFile = {
  id: string;
  name: string;
  type: string;
  size: number;
  added: number;
  blob: Blob;
};

const DB_NAME = "deka-os-files";
const STORE_NAME = "files";

function openDatabase(databaseName = DB_NAME): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(databaseName, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE_NAME, { keyPath: "id" });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function withStore<T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>, databaseName = DB_NAME): Promise<T> {
  const database = await openDatabase(databaseName);
  try {
    return await new Promise<T>((resolve, reject) => {
      const request = action(database.transaction(STORE_NAME, mode).objectStore(STORE_NAME));
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  } finally {
    database.close();
  }
}

function formatSize(size: number): string {
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}

export function FilesApp({ storageScope = "regular" }: { storageScope?: "guest" | "regular" }) {
  const databaseName = storageScope === "guest" ? "deka-os-files-guest" : DB_NAME;
  const [files, setFiles] = useState<StoredFile[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [previewUrl, setPreviewUrl] = useState("");
  const [htmlGameUrl, setHtmlGameUrl] = useState("");
  const [textPreview, setTextPreview] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [sortBy, setSortBy] = useState<"recent" | "name" | "size">("recent");
  const inputRef = useRef<HTMLInputElement>(null);

  const refresh = async () => {
    const result = await withStore("readonly", (store) => store.getAll() as IDBRequest<StoredFile[]>, databaseName);
    result.sort((a, b) => b.added - a.added);
    setFiles(result);
    setSelectedId((current) => result.some((file) => file.id === current) ? current : result[0]?.id ?? "");
  };

  useEffect(() => {
    void refresh().catch(() => setError("Local storage isn't available in this browser.")).finally(() => setLoading(false));
  }, []);

  const selected = files.find((file) => file.id === selectedId);
  const isHtmlGame = Boolean(selected && /\.html?$/i.test(selected.name));
  const visibleFiles = files.filter(file => file.name.toLowerCase().includes(query.trim().toLowerCase())).sort((a,b) => sortBy === "name" ? a.name.localeCompare(b.name) : sortBy === "size" ? b.size-a.size : b.added-a.added);

  useEffect(() => () => { if (htmlGameUrl) URL.revokeObjectURL(htmlGameUrl); }, [htmlGameUrl]);

  useEffect(() => {
    setHtmlGameUrl("");
    setPreviewUrl("");
    setTextPreview("");
    if (!selected) return;
    let url = "";
    if (selected.type.startsWith("image/")) {
      url = URL.createObjectURL(selected.blob);
      setPreviewUrl(url);
    } else if (selected.type.startsWith("text/") || /\.(txt|md|json|csv|log|js|ts|tsx|css|html)$/i.test(selected.name)) {
      void selected.blob.text().then((text) => setTextPreview(text.slice(0, 100_000))).catch(() => setTextPreview("This text couldn't be previewed."));
    }
    return () => { if (url) URL.revokeObjectURL(url); };
  }, [selected]);

  const upload = async (list: FileList | null) => {
    if (!list?.length) return;
    setError("");
    try {
      for (const file of Array.from(list)) {
        await withStore("readwrite", (store) => store.put({ id: crypto.randomUUID(), name: file.name, type: file.type || "application/octet-stream", size: file.size, added: Date.now(), blob: file } satisfies StoredFile), databaseName);
      }
      await refresh();
    } catch {
      setError("Those files couldn't be saved. Check your browser's available storage and try again.");
    } finally {
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  const download = () => {
    if (!selected) return;
    const url = URL.createObjectURL(selected.blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = selected.name;
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const rename = async () => {
    if (!selected) return;
    const nextName = window.prompt("Rename file", selected.name)?.trim();
    if (!nextName || nextName === selected.name) return;
    if (nextName.length > 180 || /[\\\\/]/.test(nextName)) { setError("Choose a file name under 180 characters without slashes."); return; }
    setError("");
    try {
      await withStore("readwrite", (store) => store.put({ ...selected, name: nextName } satisfies StoredFile), databaseName);
      await refresh();
    } catch { setError("That file couldn't be renamed."); }
  };

  const remove = async () => {
    if (!selected) return;
    try {
      await withStore("readwrite", (store) => store.delete(selected.id), databaseName);
      await refresh();
    } catch {
      setError("The file couldn't be removed.");
    }
  };

  return (
    <div className="flex h-full min-h-0 bg-background">
      <aside className="flex w-44 shrink-0 flex-col border-r bg-card sm:w-60">
        <div className="border-b p-3">
          <input ref={inputRef} type="file" multiple className="hidden" onChange={(event) => void upload(event.target.files)} aria-label="Choose files" />
          <button type="button" onClick={() => inputRef.current?.click()} className="flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-3 py-2 text-xs font-medium text-primary-foreground hover:bg-primary/90">
            <Upload className="h-3.5 w-3.5" /> Add files
          </button>
        </div>
        <div className="border-b p-2"><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search files…" aria-label="Search files" className="w-full rounded-md border bg-background px-2 py-1.5 text-xs text-foreground outline-none focus:border-primary" /><select aria-label="Sort files" value={sortBy} onChange={e => setSortBy(e.target.value as "recent" | "name" | "size")} className="mt-2 w-full rounded-md border bg-background px-2 py-1.5 text-xs text-foreground"><option value="recent">Newest first</option><option value="name">Name A–Z</option><option value="size">Largest first</option></select></div>
        <div className="min-h-0 flex-1 overflow-y-auto p-2">
          {visibleFiles.map((file) => (
            <button type="button" key={file.id} onClick={() => setSelectedId(file.id)} className={`mb-1 flex w-full items-center gap-2 rounded-lg border px-2.5 py-2 text-left ${selectedId === file.id ? "border-primary/40 bg-primary/10" : "border-transparent hover:bg-secondary"}`}>
              {file.type.startsWith("image/") ? <FileImage className="h-4 w-4 shrink-0 text-primary" /> : <FileText className="h-4 w-4 shrink-0 text-primary" />}
              <span className="min-w-0"><span className="block truncate text-xs font-medium text-foreground">{file.name}</span><span className="block text-[10px] text-muted-foreground">{formatSize(file.size)}</span></span>
            </button>
          ))}
          {!loading && files.length > 0 && visibleFiles.length === 0 && <p className="px-3 py-6 text-center text-xs text-muted-foreground">No files match that search.</p>}
          {!loading && !files.length && <div className="px-3 py-8 text-center text-muted-foreground"><FolderOpen className="mx-auto mb-2 h-6 w-6" /><p className="text-xs">Your drive is empty.</p></div>}
        </div>
        <div className="flex items-center gap-2 border-t px-3 py-2 text-[10px] text-muted-foreground"><HardDrive className="h-3 w-3" /> {files.length} {files.length === 1 ? "item" : "items"} · this device</div>
      </aside>
      <section className="flex min-w-0 flex-1 flex-col">
        {selected ? (
          <>
            <div className="flex items-center gap-3 border-b px-4 py-3">
              <div className="min-w-0 flex-1"><h3 className="truncate text-sm font-semibold text-foreground">{selected.name}</h3><p className="text-[11px] text-muted-foreground">{selected.type} · {formatSize(selected.size)}</p></div>
              <button type="button" className="chrome-btn" onClick={() => void rename()} aria-label="Rename file" title="Rename file"><Pencil className="h-4 w-4" /></button>
              {isHtmlGame && <button type="button" className="rounded-md border px-2 py-1 text-xs text-foreground hover:bg-secondary" onClick={() => { if (htmlGameUrl) { URL.revokeObjectURL(htmlGameUrl); setHtmlGameUrl(""); } else if (selected) setHtmlGameUrl(URL.createObjectURL(selected.blob)); }}>{htmlGameUrl ? "Close game" : "Run HTML"}</button>}
              <button type="button" className="chrome-btn" onClick={download} aria-label="Download file"><Download className="h-4 w-4" /></button>
              <button type="button" className="chrome-btn" onClick={() => void remove()} aria-label="Delete file"><Trash2 className="h-4 w-4" /></button>
            </div>
            <div className="grid min-h-0 flex-1 place-items-center overflow-auto p-4">
              {htmlGameUrl ? <iframe title={"Local game: " + selected.name} src={htmlGameUrl} sandbox="allow-scripts allow-forms" className="h-full min-h-[260px] w-full rounded-lg border bg-white" /> : previewUrl ? <img src={previewUrl} alt={selected.name} className="max-h-full max-w-full rounded-lg object-contain" /> : textPreview ? <pre className="h-full w-full whitespace-pre-wrap break-words rounded-lg border bg-card p-4 font-mono text-xs leading-5 text-foreground">{textPreview}</pre> : <div className="text-center text-muted-foreground"><File className="mx-auto mb-3 h-10 w-10" /><p className="text-sm">No preview for this file type.</p><p className="mt-1 text-xs">Download it to open it in another app.</p></div>}
            </div>
          </>
        ) : (
          <div className="grid flex-1 place-items-center p-6 text-center"><div><HardDrive className="mx-auto mb-3 h-10 w-10 text-primary" /><h3 className="font-display text-lg text-foreground">Deka Drive</h3><p className="mt-2 max-w-xs text-xs leading-5 text-muted-foreground">Add files from your device. They stay in this browser and never upload to a server.</p></div></div>
        )}
        {error && <div role="alert" className="border-t bg-card px-4 py-2 text-xs text-destructive">{error}</div>}
      </section>
    </div>
  );
}
