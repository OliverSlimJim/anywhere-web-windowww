import { useMemo, useState } from "react";
import { Code2, Plus, Puzzle, Save, Trash2, X } from "lucide-react";

import type { BrowserExtension } from "@/lib/extensions";
import { ExtensionsPanel } from "./ExtensionsPanel";

export type UserScript = {
  id: string;
  name: string;
  enabled: boolean;
  code: string;
};

export const USERSCRIPTS_KEY = "deka-userscripts-v1";
export type ManagerTab = "extensions" | "scripts";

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
    const escaped = pathPattern.split("*").map((part) => part.replaceAll(".", "\\.")).join(".*");
    const parsed = new URL(url);
    return new RegExp("^" + escaped + "$").test(parsed.pathname + parsed.search);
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
    element.dataset["dekaUserscript"] = script.id;
    element.textContent = "try {\n" + script.code + "\n} catch (error) { console.error(\"[Deka userscript]\", error); }";
    (doc.head ?? doc.documentElement).appendChild(element);
    element.remove();
  }
}

export function UserscriptManager({
  scripts,
  onChange,
  extensions,
  onExtensionsChange,
  onOpenWidget,
  initialTab,
  onClose,
}: {
  scripts: UserScript[];
  onChange: (scripts: UserScript[]) => void;
  extensions: BrowserExtension[];
  onExtensionsChange: (extensions: BrowserExtension[]) => void;
  onOpenWidget: (extension: BrowserExtension) => void;
  initialTab: ManagerTab;
  onClose: () => void;
}) {
  const [tab, setTab] = useState<ManagerTab>(initialTab);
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
    <div className="fixed inset-0 z-[100] grid place-items-center bg-background/80 p-3" role="dialog" aria-modal="true" aria-label="Extensions and userscript manager">
      <section className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-border bg-card text-card-foreground shadow-2xl">
        <header className="flex items-center justify-between border-b border-border p-4">
          <div className="flex items-center gap-2">
            <Puzzle className="h-5 w-5 text-primary" />
            <div><h2 className="font-semibold">Extensions & widgets</h2><p className="text-xs text-muted-foreground">Chrome Web Store packages and custom page scripts</p></div>
          </div>
          <button className="chrome-btn" onClick={onClose} aria-label="Close extension manager"><X className="h-4 w-4" /></button>
        </header>
        <nav className="flex gap-1 border-b border-border p-2" aria-label="Extension manager sections">
          <button className={`rounded-md px-3 py-2 text-sm ${tab === "extensions" ? "bg-secondary text-foreground" : "text-muted-foreground hover:bg-secondary"}`} onClick={() => setTab("extensions")}><Puzzle className="mr-2 inline h-4 w-4" />Extensions</button>
          <button className={`rounded-md px-3 py-2 text-sm ${tab === "scripts" ? "bg-secondary text-foreground" : "text-muted-foreground hover:bg-secondary"}`} onClick={() => setTab("scripts")}><Code2 className="mr-2 inline h-4 w-4" />User Scripts ({scripts.filter((script) => script.enabled).length})</button>
        </nav>
        {tab === "extensions" ? (
          <ExtensionsPanel extensions={extensions} onChange={onExtensionsChange} onOpenWidget={onOpenWidget} />
        ) : (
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
              <p className="text-xs text-muted-foreground">Security: only enable scripts you trust. Scripts run with the page's permissions. <code>@match</code> is required; remote <code>@require</code> and privileged GM APIs are not supported. Scripts run after the page loads. Reload the page after changing a script. Since the preview shares an origin with the app, only enable code you trust.</p>
              <div className="flex justify-end"><button className="flex items-center gap-2 rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground disabled:opacity-50" onClick={save} disabled={!creating && !selected}><Save className="h-4 w-4" /> Save script</button></div>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
