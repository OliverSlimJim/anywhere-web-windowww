import { useEffect, useRef, useState, type FormEvent } from "react";
import { ExternalLink, LoaderCircle, PackageOpen, Puzzle, Trash2, Upload, X } from "lucide-react";

import {
  createWidgetUrl,
  fetchStorePackage,
  parseExtensionPackage,
  type BrowserExtension,
} from "@/lib/extensions";

export function ExtensionsPanel({
  extensions,
  onChange,
  onOpenWidget,
}: {
  extensions: BrowserExtension[];
  onChange: (extensions: BrowserExtension[]) => void;
  onOpenWidget: (extension: BrowserExtension) => void;
}) {
  const [storeInput, setStoreInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  const install = (bytes: Uint8Array, id?: string) => {
    const extension = parseExtensionPackage(bytes, id);
    onChange([...extensions.filter((item) => item.id !== extension.id), extension]);
    setStoreInput("");
    setError("");
  };

  const installFromStore = async (event: FormEvent) => {
    event.preventDefault();
    if (!storeInput.trim() || busy) return;
    setBusy(true);
    setError("");
    try {
      const result = await fetchStorePackage(storeInput);
      install(result.bytes, result.id);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The extension could not be installed.");
    } finally {
      setBusy(false);
    }
  };

  const installFile = async (file: File | undefined) => {
    if (!file || busy) return;
    setBusy(true);
    setError("");
    try {
      install(new Uint8Array(await file.arrayBuffer()));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The extension package could not be read.");
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  return (
    <div className="space-y-5 overflow-y-auto p-4">
      <section className="rounded-lg border border-border bg-secondary/40 p-4">
        <h3 className="flex items-center gap-2 text-sm font-semibold"><PackageOpen className="h-4 w-4 text-primary" /> Install from Chrome Web Store</h3>
        <p className="mt-1 text-xs text-muted-foreground">Paste an extension listing link or its 32-letter ID. Slipstream downloads the public extension package.</p>
        <form className="mt-3 flex flex-col gap-2 sm:flex-row" onSubmit={installFromStore}>
          <input
            value={storeInput}
            onChange={(event) => setStoreInput(event.target.value)}
            placeholder="https://chromewebstore.google.com/detail/…"
            aria-label="Chrome Web Store extension link"
            className="min-w-0 flex-1 rounded-md border border-border bg-background px-3 py-2 text-sm outline-none focus:border-primary"
          />
          <button type="submit" disabled={busy || !storeInput.trim()} className="inline-flex items-center justify-center gap-2 rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground disabled:opacity-50">
            {busy ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <PackageOpen className="h-4 w-4" />} Install
          </button>
        </form>
        <div className="mt-3 flex items-center gap-3">
          <span className="text-xs text-muted-foreground">or</span>
          <input ref={fileRef} type="file" accept=".crx,.zip" className="hidden" onChange={(event) => void installFile(event.target.files?.[0])} />
          <button type="button" disabled={busy} className="inline-flex items-center gap-2 rounded-md border border-border px-3 py-1.5 text-xs hover:bg-secondary disabled:opacity-50" onClick={() => fileRef.current?.click()}>
            <Upload className="h-3.5 w-3.5" /> Import .crx or .zip
          </button>
        </div>
        {error && <p role="alert" className="mt-3 text-sm text-destructive">{error}</p>}
      </section>

      <section>
        <h3 className="mb-2 text-sm font-semibold">Installed extensions and widgets</h3>
        {!extensions.length && <p className="rounded-lg border border-dashed border-border p-4 text-sm text-muted-foreground">Nothing installed yet. Try an extension with a toolbar popup, or import one you already downloaded.</p>}
        <ul className="space-y-2">
          {extensions.map((extension) => (
            <li key={extension.id} className="flex flex-col gap-3 rounded-lg border border-border p-3 sm:flex-row sm:items-center">
              <Puzzle className="hidden h-5 w-5 shrink-0 text-primary sm:block" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{extension.name} {extension.version && <span className="font-normal text-muted-foreground">v{extension.version}</span>}</p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {extension.popup ? "Popup widget" : "No popup widget"} · {extension.contentScripts.length} page script {extension.contentScripts.length === 1 ? "rule" : "rules"}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button type="button" disabled={!extension.popup} className="inline-flex items-center gap-1 rounded-md border border-border px-2 py-1 text-xs hover:bg-secondary disabled:opacity-40" onClick={() => onOpenWidget(extension)}>
                  <ExternalLink className="h-3.5 w-3.5" /> Open widget
                </button>
                <label className="flex items-center gap-2 text-xs text-muted-foreground">
                  <input type="checkbox" checked={extension.enabled} onChange={() => onChange(extensions.map((item) => item.id === extension.id ? { ...item, enabled: !item.enabled } : item))} /> Enabled
                </label>
                <button type="button" className="rounded p-1.5 text-muted-foreground hover:bg-secondary hover:text-destructive" aria-label={`Delete ${extension.name}`} onClick={() => onChange(extensions.filter((item) => item.id !== extension.id))}>
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <p className="text-xs leading-relaxed text-muted-foreground">
        Compatible popup widgets and content scripts are supported. Extensions that need Chrome tabs, bookmarks, native messaging, background workers, or other privileged Chrome APIs may not work. Only install packages you trust: page scripts run with the proxied page's permissions. Popup widgets are isolated from Slipstream. Reload a page after changing its extension scripts.
      </p>
    </div>
  );
}

export function ExtensionWidget({ extension, onClose }: { extension: BrowserExtension; onClose: () => void }) {
  const [url, setUrl] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    try {
      const widget = createWidgetUrl(extension);
      setUrl(widget.url);
      return () => { widget.dispose(); setUrl(""); };
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The widget could not be opened.");
      return undefined;
    }
  }, [extension]);

  return (
    <section className="absolute right-3 top-3 z-50 flex h-[min(36rem,calc(100%-1.5rem))] w-[min(26rem,calc(100%-1.5rem))] flex-col overflow-hidden rounded-xl border border-border bg-card shadow-2xl" aria-label={`${extension.name} widget`}>
      <header className="flex items-center gap-2 border-b border-border px-3 py-2">
        <Puzzle className="h-4 w-4 text-primary" />
        <h2 className="min-w-0 flex-1 truncate text-sm font-semibold">{extension.name}</h2>
        <button type="button" className="chrome-btn" onClick={onClose} aria-label="Close widget"><X className="h-4 w-4" /></button>
      </header>
      {error ? <p role="alert" className="p-4 text-sm text-destructive">{error}</p> : url ? (
        <iframe src={url} title={`${extension.name} widget`} sandbox="allow-scripts allow-forms allow-modals allow-downloads" className="min-h-0 flex-1 border-0 bg-viewport" />
      ) : <p className="p-4 text-sm text-muted-foreground">Opening widget…</p>}
    </section>
  );
}
