import { useState } from "react";
import { Code2, Download, Eye, EyeOff, RotateCcw } from "lucide-react";

const STARTER = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>My tiny project</title>
  <style>
    body { font: 16px system-ui; background: #111827; color: white; padding: 2rem; }
    button { padding: .7rem 1rem; border: 0; border-radius: .7rem; cursor: pointer; }
  </style>
</head>
<body>
  <h1>Hello, DEKA!</h1>
  <p>Edit this HTML and preview it safely in the panel.</p>
  <button onclick="document.querySelector('p').textContent = 'It works!'">Click me</button>
</body>
</html>`;

export function HtmlStudioApp() {
  const [source, setSource] = useState(STARTER);
  const [showPreview, setShowPreview] = useState(true);
  const download = () => {
    const url = URL.createObjectURL(new Blob([source], { type: "text/html;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "deka-project.html";
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  return <div className="flex h-full min-h-0 flex-col bg-background text-foreground"><div className="flex flex-wrap items-center gap-2 border-b p-3"><Code2 className="h-5 w-5 text-primary" /><div className="min-w-0 flex-1"><h2 className="text-sm font-semibold">HTML Studio</h2><p className="text-[10px] text-muted-foreground">Edit, preview, and download a standalone HTML file.</p></div><button type="button" onClick={() => setSource(STARTER)} className="flex items-center gap-1 rounded-lg border px-2.5 py-2 text-xs hover:bg-secondary"><RotateCcw className="h-3.5 w-3.5" /> Reset</button><button type="button" onClick={() => setShowPreview(value => !value)} className="flex items-center gap-1 rounded-lg border px-2.5 py-2 text-xs hover:bg-secondary">{showPreview ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}{showPreview ? "Hide preview" : "Preview"}</button><button type="button" onClick={download} className="flex items-center gap-1 rounded-lg bg-primary px-2.5 py-2 text-xs font-semibold text-primary-foreground"><Download className="h-3.5 w-3.5" /> Download</button></div><div className={"grid min-h-0 flex-1 " + (showPreview ? "grid-cols-1 lg:grid-cols-2" : "grid-cols-1")}><div className="flex min-h-0 flex-col border-b lg:border-b-0 lg:border-r"><div className="border-b px-3 py-2 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">index.html</div><textarea aria-label="HTML source editor" spellCheck={false} value={source} onChange={event => setSource(event.target.value)} className="min-h-0 flex-1 resize-none bg-[#0b1020] p-4 font-mono text-xs leading-5 text-slate-100 outline-none" /></div>{showPreview && <div className="flex min-h-0 flex-col"><div className="border-b px-3 py-2 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Live preview · isolated</div><iframe key={source} title="HTML Studio preview" srcDoc={source} sandbox="allow-scripts allow-forms" className="min-h-[180px] flex-1 bg-white" /></div>}</div><p className="border-t px-3 py-2 text-[10px] text-muted-foreground">Preview runs in an isolated sandbox without access to DEKA's account or page storage. Only download HTML you trust.</p></div>;
}
