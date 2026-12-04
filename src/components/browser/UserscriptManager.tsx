import { useMemo, useState } from "react";
import { Code2, Plus, Save, Trash2, X } from "lucide-react";

export type UserScript = {
  id: string;
  name: string;
  enabled: boolean;
  code: string;
};

export const USERSCRIPTS_KEY = "deka-userscripts-v1";

export function readUserScripts(): UserScript[] {
  try {
    const value = JSON.parse(window.localStorage.getItem(USERSCRIPTS_KEY) || "[]");
    if (!Array.isArray(value)) return [];
    return value.filter((item): item is UserScript =>
      item && typeof item.id === "string" && typeof item.name === "string" &&
      typeof item.code === "string" && typeof item.enabled === "boolean"
    );
  } catch {
    return [];
  }
}

function metadataValue(code: string, key: string): string[] {
  const lines = code.split(/\r?\n/);
  return lines.flatMap((line) => {
    const match = line.match(new RegExp("^\\s*//\\s*@" + key + "\\s+(.+?)\\s*$"));
    return match ? [match[1]!] : [];
  });
}

export function userScriptMatches(script: UserScript, url: string): boolean {
  if (!script.enabled) return false;
  let host: string;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return false;
    host = parsed.hostname.toLowerCase();
  } catch {
    return false;
  }
  const patterns = metadataValue(script.code, "match");
  if (!patterns.length) return false;
  return patterns.some((pattern) => {
    if (pattern === "<all_urls>") return true;
    const match = pattern.match(/^(https?):\/\/([^/]+)(\/.*)?$/i);
    if (!match) return false;
    const scheme = match[1]!.toLowerCase();
    if (new URL(url).protocol !== scheme + ":") return false;
    const domain = match[2]!.toLowerCase();
    const hostMatches = domain.startsWith("*.")
      ? host === domain.slice(2) || host.endsWith("." + domain.slice(2))
      : host === domain;
    if (!hostMatches) return false;
    const pathPattern = match[3] || "/*";
    const escaped = pathPattern.split("*").map((part) => part.replace(/[.+?^${}()|[\\]\\\\]/g, "\\    if (domain.startsWith("*.")) {
      const base = domain.slice(2);
      return host === base || host.endsWith("." + base);
    }
    return host === domain;")).join(".*");
    return new RegExp("^" + escaped + "$").test(new URL(url).pathname + new URL(url).search);
  });
}

/** Run enabled matching scripts after a page loads. Remote @require and privileged GM APIs are intentionally unsupported. */
export function runUserScriptsInFrame(frame: HTMLIFrameElement | null, scripts: UserScript[], url: string) {
  let doc: Document | null = null;
  try {
    doc = frame?.contentDocument ?? null;
  } catch {
    return;
  }
  if (!doc?.documentElement) return;
  for (const script of scripts) {
    if (!userScriptMatches(script, url)) continue;
    const element = doc.createElement("script");
    element.dataset.dekaUserscript = script.id;
    element.textContent = "try {\n" + script.code + "\n} catch (error) { console.error(\"[Deka userscript]\", error); }";
    (doc.head ?? doc.documentElement).appendChild(element);
    element.remove();
  }
}

export function UserscriptManager({
  scripts,
  onChange,
  onClose,
}: {
  scripts: UserScript[];
  onChange: (scripts: UserScript[]) => void;
  onClose: () => void;
}) {
  const [selectedId, setSelectedId] = useState<string | null>(scripts[0]?.id ?? null);
  const selected = useMemo(() => scripts.find((item) => item.id === selectedId) ?? null, [scripts, selectedId]);
  const [draftName, setDraftName] = useState("");
  const [draftCode, setDraftCode] = useState("");
  const [creating, setCreating] = useState(false);

  const choose = (script: UserScript) => {
    setSelectedId(script.id);
    setDraftName(script.name);
    setDraftCode(script.code);
    setCreating(false);
  };
  const create = () => {
    setSelectedId(null);
    setDraftName("New userscript");
    setDraftCode("// ==UserScript==\n// @name        New userscript\n// @match       https://example.com/*\n// ==/UserScript==\n\n// Runs after the matching page loads.\n");
    setCreating(true);
  };
  const save = () => {
    const name = draftName.trim() || "Untitled userscript";
    if (!draftCode.trim()) return;
    if (creating) {
      const item = { id: `script-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, name, enabled: false, code: draftCode };
      onChange([...scripts, item]);
      setSelectedId(item.id);
      setCreating(false);
    } else if (selected) {
      onChange(scripts.map((item) => item.id === selected.id ? { ...item, name, code: draftCode } : item));
    }
  };
  const toggle = (id: string) => onChange(scripts.map((item) => item.id === id ? { ...item, enabled: !item.enabled } : item));
  const remove = (id: string) => {
    onChange(scripts.filter((item) => item.id !== id));
    if (selectedId === id) {
      setSelectedId(null);
      setDraftName("");
      setDraftCode("");
    }
  };

  return (
    <div className="fixed inset-0 z-[100] grid place-items-center bg-black/60 p-3" role="dialog" aria-modal="true" aria-label="Userscript manager">
      <section className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-border bg-card text-card-foreground shadow-2xl">
        <header className="flex items-center justify-between border-b border-border p-4">
          <div className="flex items-center gap-2">
            <Code2 className="h-5 w-5 text-primary" />
            <div><h2 className="font-semibold">Userscript Manager</h2><p className="text-xs text-muted-foreground">Tampermonkey-style scripts for the in-app preview</p></div>
          </div>
          <button className="chrome-btn" onClick={onClose} aria-label="Close userscript manager"><X className="h-4 w-4" /></button>
        </header>
        <div className="grid min-h-0 flex-1 gap-4 overflow-y-auto p-4 md:grid-cols-[15rem_minmax(0,1fr)]">
          <aside className="space-y-2">
            <button className="flex w-full items-center justify-center gap-2 rounded-md border border-border px-3 py-2 text-sm hover:bg-secondary" onClick={create}><Plus className="h-4 w-4" /> New script</button>
            {scripts.map((script) => (
              <div key={script.id} className={`rounded-md border p-2 ${selectedId === script.id ? "border-primary bg-secondary/60" : "border-border"}`}>
                <button className="w-full truncate text-left text-sm font-medium" onClick={() => choose(script)}>{script.name}</button>
                <div className="mt-2 flex items-center justify-between gap-2">
                  <label className="flex items-center gap-2 text-xs text-muted-foreground"><input type="checkbox" checked={script.enabled} onChange={() => toggle(script.id)} /> Enabled</label>
                  <button className="rounded p-1 text-muted-foreground hover:bg-secondary hover:text-destructive" aria-label={`Delete ${script.name}`} onClick={() => remove(script.id)}><Trash2 className="h-3.5 w-3.5" /></button>
                </div>
              </div>
            ))}
            {!scripts.length && <p className="text-xs text-muted-foreground">No scripts yet. Create one to get started.</p>}
          </aside>
          <div className="flex min-w-0 flex-col gap-3">
            <label className="space-y-1 text-sm"><span className="block">Script name</span><input value={draftName || (selected && !creating ? selected.name : "")} onChange={(e) => setDraftName(e.target.value)} disabled={!selected && !creating} className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm outline-none focus:border-primary" /></label>
            <label className="flex min-h-48 flex-1 flex-col gap-1 text-sm"><span>JavaScript and metadata</span><textarea value={draftCode || (selected && !creating ? selected.code : "")} onChange={(e) => setDraftCode(e.target.value)} disabled={!selected && !creating} spellCheck={false} className="min-h-48 flex-1 resize-y rounded-md border border-border bg-background p-3 font-mono text-xs outline-none focus:border-primary" /></label>
            <p className="text-xs text-muted-foreground">Security: only enable scripts you trust. Scripts run with the page's permissions. <code>@match</code> is required; remote <code>@require</code> and privileged GM APIs are not supported. Scripts run after the page loads.</p>
            <div className="flex justify-end"><button className="flex items-center gap-2 rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground disabled:opacity-50" onClick={save} disabled={!creating && !selected}><Save className="h-4 w-4" /> Save script</button></div>
          </div>
        </div>
      </section>
    </div>
  );
}
