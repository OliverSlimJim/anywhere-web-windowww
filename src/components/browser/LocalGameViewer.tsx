import { useEffect, useRef, useState } from "react";
import { unzipSync } from "fflate";
import { FileArchive, FileCode2, FolderOpen, X } from "lucide-react";

type LocalGameViewerProps = { onClose: () => void };

const MIME: Record<string, string> = {
  html: "text/html", htm: "text/html", js: "text/javascript", mjs: "text/javascript", cjs: "text/javascript",
  css: "text/css", json: "application/json", wasm: "application/wasm", swf: "application/x-shockwave-flash",
  png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", bmp: "image/bmp",
  webp: "image/webp", avif: "image/avif", svg: "image/svg+xml", ico: "image/x-icon",
  mp3: "audio/mpeg", ogg: "audio/ogg", wav: "audio/wav", m4a: "audio/mp4",
  mp4: "video/mp4", m4v: "video/mp4", ogv: "video/ogg", webm: "video/webm",
  woff: "font/woff", woff2: "font/woff2", ttf: "font/ttf", otf: "font/otf",
  data: "application/octet-stream", bin: "application/octet-stream", txt: "text/plain",
};

function mimeFor(path: string) {
  const normalized = path.toLowerCase().replace(/\.(?:br|gz)$/i, "");
  const ext = normalized.split(".").pop() ?? "";
  return MIME[ext] ?? "application/octet-stream";
}

function resolvePath(base: string, ref: string): string | null {
  if (!ref || /^(?:[a-z]+:|\/\/|#|data:|blob:)/i.test(ref)) return null;
  const clean = ref.split(/[?#]/, 1)[0] ?? "";
  const parts = (clean.startsWith("/") ? clean.slice(1) : base + clean).split("/");
  const out: string[] = [];
  for (const part of parts) {
    if (!part || part === ".") continue;
    if (part === "..") out.pop();
    else out.push(part);
  }
  return out.join("/");
}

function rewriteCss(css: string, cssPath: string, urls: Map<string, string>) {
  const base = cssPath.includes("/") ? cssPath.slice(0, cssPath.lastIndexOf("/") + 1) : "";
  return css.replace(/url\(\s*(['"]?)([^)'"]+)\1\s*\)/gi, (whole, _quote: string, ref: string) => {
    const path = resolvePath(base, ref.trim());
    return path && urls.has(path) ? `url("${urls.get(path)}")` : whole;
  }).replace(/@import\s+(['"])([^'"]+)\1/gi, (whole, _quote: string, ref: string) => {
    const path = resolvePath(base, ref);
    return path && urls.has(path) ? `@import "${urls.get(path)}"` : whole;
  });
}

function rewriteHtmlAssets(html: string, htmlPath: string, urls: Map<string, string>) {
  const base = htmlPath.includes("/") ? htmlPath.slice(0, htmlPath.lastIndexOf("/") + 1) : "";
  const attrs = ["src", "href", "poster", "data", "xlink:href"];
  let result = html;
  for (const attr of attrs) {
    const re = new RegExp(`(\\b${attr}\\s*=\\s*)(["'])(.*?)\\2`, "gi");
    result = result.replace(re, (whole, prefix: string, quote: string, ref: string) => {
      const path = resolvePath(base, ref.trim());
      if (!path || !urls.has(path)) return whole;
      return `${prefix}${quote}${urls.get(path)}${quote}`;
    });
  }
  result = result.replace(/style=(["'])([\s\S]*?)\1/gi, (whole, quote: string, css: string) =>
    `style=${quote}${rewriteCss(css, htmlPath, urls)}${quote}`,
  );
  return result;
}

export function LocalGameViewer({ onClose }: LocalGameViewerProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [srcDoc, setSrcDoc] = useState("");
  const [title, setTitle] = useState("");
  const [error, setError] = useState("");
  const [notes, setNotes] = useState("");
  const objectUrls = useRef<string[]>([]);

  const clearUrls = () => {
    for (const url of objectUrls.current) URL.revokeObjectURL(url);
    objectUrls.current = [];
  };

  useEffect(() => () => clearUrls(), []);

  const openFile = async (file?: File) => {
    if (!file) return;
    clearUrls();
    setError("");
    setNotes("");
    setSrcDoc("");
    setTitle(file.name);
    try {
      if (/\.html?$/i.test(file.name)) {
        const html = await file.text();
        setSrcDoc(html);
        setNotes("Standalone HTML opened in a sandbox. Relative files beside the HTML were not included; use a ZIP containing the whole game folder if it needs assets.");
        return;
      }
      if (!/\.zip$/i.test(file.name)) {
        setError("Choose an .html file or a .zip containing a browser game.");
        return;
      }
      if (file.size > 100 * 1024 * 1024) {
        setError("That ZIP is over 100 MB. Try a smaller game package.");
        return;
      }
      const archive = unzipSync(new Uint8Array(await file.arrayBuffer()));
      const entries = Object.entries(archive).filter(([path]) => !path.endsWith("/") && !path.split("/").some((part) => part === ".."));
      const total = entries.reduce((sum, [, bytes]) => sum + bytes.byteLength, 0);
      if (total > 200 * 1024 * 1024) {
        setError("The extracted game is over 200 MB, so it was not opened to protect browser memory.");
        return;
      }
      const htmlFiles = entries.filter(([path]) => /\.html?$/i.test(path));
      const entry = htmlFiles.find(([path]) => /(^|\/)index\.html?$/i.test(path)) ?? htmlFiles[0];
      if (!entry) {
        setError("No HTML entry page was found in that ZIP.");
        return;
      }
      const urls = new Map<string, string>();
      for (const [path, bytes] of entries) {
        const blob = new Blob([bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer], { type: mimeFor(path) });
        const url = URL.createObjectURL(blob);
        objectUrls.current.push(url);
        urls.set(path.replace(/^\.\//, ""), url);
      }
      for (const [path, bytes] of entries) {
        if (/\.css$/i.test(path)) {
          const url = urls.get(path.replace(/^\.\//, ""));
          if (!url) continue;
          const replacement = URL.createObjectURL(new Blob([rewriteCss(new TextDecoder().decode(bytes), path, urls)], { type: "text/css" }));
          objectUrls.current.push(replacement);
          urls.set(path.replace(/^\.\//, ""), replacement);
        }
      }
      let html = new TextDecoder().decode(entry[1]);
      html = rewriteHtmlAssets(html, entry[0], urls);
      setSrcDoc(html);
      setNotes("ZIP assets were mapped to local object URLs. Unity/Ruffle packages may still fail if they require relative module imports, threaded WebAssembly, service workers, server APIs, or cross-origin isolation. For best compatibility, keep the complete game folder together; a local web server may be required.");
    } catch {
      setError("The file could not be opened. The ZIP may be invalid, encrypted, or too large for this browser.");
    }
  };

  return (
    <div className="absolute inset-0 z-40 flex flex-col bg-background text-foreground">
      <div className="flex items-center gap-3 border-b bg-card px-4 py-3">
        <FolderOpen className="h-5 w-5 text-primary" />
        <div className="min-w-0 flex-1">
          <p className="font-semibold">Local Game File Viewer</p>
          <p className="truncate text-xs text-muted-foreground">{title || "Open an HTML file or a ZIP game package"}</p>
        </div>
        <button type="button" className="chrome-btn" onClick={() => inputRef.current?.click()}>
          <FileCode2 className="mr-2 inline h-4 w-4" /> Choose file
        </button>
        <button type="button" className="chrome-btn" onClick={onClose} aria-label="Close local game viewer"><X className="h-4 w-4" /></button>
        <input ref={inputRef} type="file" accept=".html,.htm,.zip" className="hidden" onChange={(event) => void openFile(event.currentTarget.files?.[0])} />
      </div>
      {error && <div role="alert" className="border-b border-destructive/30 bg-destructive/5 px-4 py-3 text-sm">{error}</div>}
      {notes && <div className="border-b bg-secondary/40 px-4 py-2 text-xs text-muted-foreground"><FileArchive className="mr-1 inline h-3.5 w-3.5" />{notes}</div>}
      <div className="min-h-0 flex-1 bg-white">
        {srcDoc ? (
          <iframe title="Local game preview" srcDoc={srcDoc} sandbox="allow-scripts allow-forms allow-pointer-lock allow-presentation allow-downloads" allow="autoplay; fullscreen; gamepad; screen-wake-lock" allowFullScreen className="h-full w-full border-0" />
        ) : (
          <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center text-foreground">
            <FileArchive className="h-12 w-12 text-muted-foreground" />
            <p className="font-medium">Open a game package</p>
            <p className="max-w-lg text-sm text-muted-foreground">Choose a single HTML file or a ZIP with its HTML page, scripts, styles, images, sounds, and other assets. Files run in a sandbox, separate from the browser app.</p>
            <button type="button" className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground" onClick={() => inputRef.current?.click()}>Select game file</button>
          </div>
        )}
      </div>
    </div>
  );
}
