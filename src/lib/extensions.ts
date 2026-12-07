import { unzipSync } from "fflate";

import { toProxyUrl } from "./proxy-url";

export type ExtensionContentScript = {
  matches: string[];
  js: string[];
  css: string[];
};

export type BrowserExtension = {
  id: string;
  name: string;
  version: string;
  enabled: boolean;
  popup: string | null;
  files: Record<string, Uint8Array>;
  contentScripts: ExtensionContentScript[];
};

type Manifest = {
  name?: unknown;
  version?: unknown;
  action?: { default_popup?: unknown };
  browser_action?: { default_popup?: unknown };
  content_scripts?: unknown;
};

const DATABASE = "deka-extensions-v1";
const STORE = "packages";
const decoder = new TextDecoder();

function database(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = window.indexedDB.open(DATABASE, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: "id" });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function transaction<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await database();
  try {
    return await new Promise<T>((resolve, reject) => {
      const request = work(db.transaction(STORE, mode).objectStore(STORE));
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  } finally {
    db.close();
  }
}

export function listExtensions(): Promise<BrowserExtension[]> {
  return transaction("readonly", (store) => store.getAll() as IDBRequest<BrowserExtension[]>);
}

export function saveExtension(extension: BrowserExtension): Promise<IDBValidKey> {
  return transaction("readwrite", (store) => store.put(extension));
}

export function deleteExtension(id: string): Promise<undefined> {
  return transaction("readwrite", (store) => store.delete(id));
}

export function storeExtensionId(input: string): string | null {
  const value = input.trim();
  if (/^[a-p]{32}$/i.test(value)) return value.toLowerCase();
  try {
    const url = new URL(value);
    if (url.hostname !== "chromewebstore.google.com") return null;
    const id = url.pathname.split("/").filter(Boolean).pop() ?? "";
    return /^[a-p]{32}$/i.test(id) ? id.toLowerCase() : null;
  } catch {
    return null;
  }
}

export function chromeStoreDownloadUrl(id: string): string {
  const query = `id=${id}&installsource=ondemand&uc`;
  return `https://clients2.google.com/service/update2/crx?response=redirect&prodversion=130.0.6723.58&acceptformat=crx2,crx3&x=${encodeURIComponent(query)}`;
}

/** Fetch the public package Google uses for extension updates, through our normal proxy. */
export async function fetchStorePackage(input: string): Promise<{ bytes: Uint8Array; id: string }> {
  const id = storeExtensionId(input);
  if (!id) throw new Error("Paste a Chrome Web Store extension link or its 32-letter extension ID.");
  const response = await fetch(toProxyUrl(chromeStoreDownloadUrl(id)), { credentials: "include" });
  if (!response.ok) throw new Error(`The Chrome Web Store package could not be downloaded (${response.status}).`);
  return { bytes: new Uint8Array(await response.arrayBuffer()), id };
}

function zipOffset(bytes: Uint8Array): number {
  if (bytes.length < 4) throw new Error("That file is empty or too small to be an extension package.");
  if (bytes[0] === 0x50 && bytes[1] === 0x4b) return 0;
  if (decoder.decode(bytes.subarray(0, 4)) !== "Cr24") {
    throw new Error("Choose a Chrome extension .crx file or an unpacked extension .zip file.");
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const version = view.getUint32(4, true);
  if (version === 2) {
    const keyLength = view.getUint32(8, true);
    const signatureLength = view.getUint32(12, true);
    return 16 + keyLength + signatureLength;
  }
  if (version === 3) return 12 + view.getUint32(8, true);
  throw new Error(`CRX version ${version} is not supported.`);
}

function localizedName(files: Record<string, Uint8Array>, name: string): string {
  const key = /^__MSG_(.+)__$/.exec(name)?.[1];
  if (!key) return name;
  for (const locale of ["en", "en_US", "en_GB"]) {
    const data = files[`_locales/${locale}/messages.json`];
    if (!data) continue;
    try {
      const messages = JSON.parse(decoder.decode(data)) as Record<string, { message?: unknown }>;
      const message = messages[key]?.message;
      if (typeof message === "string") return message;
    } catch {
      // Try the next common locale.
    }
  }
  return name;
}

function contentScripts(manifest: Manifest): ExtensionContentScript[] {
  if (!Array.isArray(manifest.content_scripts)) return [];
  return manifest.content_scripts.flatMap((item) => {
    if (!item || typeof item !== "object") return [];
    const value = item as { matches?: unknown; js?: unknown; css?: unknown };
    if (!Array.isArray(value.matches)) return [];
    const strings = (input: unknown) => Array.isArray(input) ? input.filter((part): part is string => typeof part === "string") : [];
    return [{ matches: strings(value.matches), js: strings(value.js), css: strings(value.css) }];
  }).filter((script) => script.matches.length > 0);
}

/** Read a ZIP or CRX2/CRX3 package and retain only web-compatible manifest features. */
export function parseExtensionPackage(bytes: Uint8Array, requestedId?: string): BrowserExtension {
  if (bytes.byteLength > 40 * 1024 * 1024) throw new Error("That extension is too large to import (40 MB maximum).");
  const unzipped = unzipSync(bytes.subarray(zipOffset(bytes)));
  const names = Object.keys(unzipped).filter((name) => !name.startsWith("__MACOSX/") && !name.endsWith("/"));
  const manifestPath = names.filter((name) => name === "manifest.json" || name.endsWith("/manifest.json"))
    .sort((a, b) => a.length - b.length)[0];
  if (!manifestPath) throw new Error("The package has no manifest.json, so it is not a Chrome extension.");
  const prefix = manifestPath.slice(0, -"manifest.json".length);
  const files: Record<string, Uint8Array> = {};
  for (const name of names) {
    if (!name.startsWith(prefix)) continue;
    const relative = name.slice(prefix.length).replace(/^\/+/, "");
    if (relative && !relative.split("/").includes("..")) files[relative] = unzipped[name]!;
  }
  let manifest: Manifest;
  try {
    manifest = JSON.parse(decoder.decode(files["manifest.json"]!).replace(/^\uFEFF/, "")) as Manifest;
  } catch {
    throw new Error("The extension's manifest.json is not valid JSON.");
  }
  const name = typeof manifest.name === "string" ? localizedName(files, manifest.name) : "Imported extension";
  const popup = manifest.action?.default_popup ?? manifest.browser_action?.default_popup;
  return {
    id: requestedId ?? `extension-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    name,
    version: typeof manifest.version === "string" ? manifest.version : "",
    enabled: true,
    popup: typeof popup === "string" && files[popup] ? popup : null,
    files,
    contentScripts: contentScripts(manifest),
  };
}

export function extensionMatches(extension: BrowserExtension, url: string): boolean {
  if (!extension.enabled) return false;
  return extension.contentScripts.some((script) => script.matches.some((pattern) => matchPattern(pattern, url)));
}

export function matchPattern(pattern: string, url: string): boolean {
  let target: URL;
  try {
    target = new URL(url);
    if (target.protocol !== "http:" && target.protocol !== "https:") return false;
  } catch {
    return false;
  }
  if (pattern === "<all_urls>") return true;
  const match = /^(\*|https?):\/\/([^/]+)(\/.*)?$/i.exec(pattern);
  if (!match) return false;
  const scheme = match[1]!.toLowerCase();
  if (scheme !== "*" && target.protocol !== `${scheme}:`) return false;
  const hostPattern = match[2]!.toLowerCase();
  const host = target.hostname.toLowerCase();
  if (hostPattern !== "*") {
    if (hostPattern.startsWith("*.")) {
      const base = hostPattern.slice(2);
      if (host !== base && !host.endsWith(`.${base}`)) return false;
    } else if (host !== hostPattern) return false;
  }
  const path = match[3] ?? "/*";
  const expression = path.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replaceAll("*", ".*");
  return new RegExp(`^${expression}$`).test(target.pathname + target.search);
}

function mimeType(path: string): string {
  const extension = path.split(".").pop()?.toLowerCase();
  if (extension === "html") return "text/html";
  if (extension === "js" || extension === "mjs") return "text/javascript";
  if (extension === "css") return "text/css";
  if (extension === "svg") return "image/svg+xml";
  if (extension === "png") return "image/png";
  if (extension === "jpg" || extension === "jpeg") return "image/jpeg";
  if (extension === "gif") return "image/gif";
  if (extension === "json") return "application/json";
  if (extension === "woff2") return "font/woff2";
  return "application/octet-stream";
}

function chromeStub(resources: Record<string, string>): string {
  // Deliberately small: tabs, bookmarks, native messaging and other privileged
  // Chrome APIs are not emulated. Widget storage lasts for this popup session.
  return `(function(){
    var resources=${JSON.stringify(resources)}, data={};
    function keys(value){ return value==null?Object.keys(data):Array.isArray(value)?value:typeof value==='string'?[value]:Object.keys(value); }
    var local={
      get:function(k,cb){var out={};keys(k).forEach(function(key){if(Object.prototype.hasOwnProperty.call(data,key))out[key]=data[key];});if(k&&typeof k==='object'&&!Array.isArray(k))Object.keys(k).forEach(function(key){if(!Object.prototype.hasOwnProperty.call(out,key))out[key]=k[key];});if(cb)cb(out);return Promise.resolve(out);},
      set:function(v,cb){Object.keys(v||{}).forEach(function(k){data[k]=v[k];});if(cb)cb();return Promise.resolve();},
      remove:function(k,cb){keys(k).forEach(function(key){delete data[key];});if(cb)cb();return Promise.resolve();},
      clear:function(cb){data={};if(cb)cb();return Promise.resolve();}
    };
    window.chrome={runtime:{getURL:function(path){path=String(path).replace(/^\\//,'');return resources[path]||path;},sendMessage:function(){return Promise.resolve();}},storage:{local:local}};
    window.browser=window.chrome;
  })();`;
}

/** Build an isolated, disposable popup document and URLs for its local resources. */
export function createWidgetUrl(extension: BrowserExtension): { url: string; dispose: () => void } {
  if (!extension.popup || !extension.files[extension.popup]) throw new Error("This extension has no compatible popup widget.");
  const objectUrls: string[] = [];
  const resources: Record<string, string> = {};
  for (const [path, bytes] of Object.entries(extension.files)) {
    const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: mimeType(path) }));
    objectUrls.push(url);
    resources[path] = url;
  }
  const document = new DOMParser().parseFromString(decoder.decode(extension.files[extension.popup]), "text/html");
  document.querySelectorAll('meta[http-equiv="Content-Security-Policy" i]').forEach((meta) => meta.remove());
  document.querySelectorAll("script[src],img[src],source[src],video[src],audio[src],link[href]").forEach((element) => {
    const attribute = element.tagName === "LINK" ? "href" : "src";
    const path = (element.getAttribute(attribute) ?? "").replace(/^\.\//, "").replace(/^\//, "");
    const resource = resources[path];
    if (resource) element.setAttribute(attribute, resource);
  });
  const stub = document.createElement("script");
  stub.textContent = chromeStub(resources);
  (document.head ?? document.documentElement).prepend(stub);
  const html = "<!doctype html>\n" + document.documentElement.outerHTML;
  const url = URL.createObjectURL(new Blob([html], { type: "text/html" }));
  return { url, dispose: () => { URL.revokeObjectURL(url); objectUrls.forEach((item) => URL.revokeObjectURL(item)); } };
}

export function runExtensionsInFrame(frame: HTMLIFrameElement | null, extensions: BrowserExtension[], url: string) {
  let document: Document | null = null;
  try {
    document = frame?.contentDocument ?? null;
  } catch {
    return;
  }
  if (!document?.documentElement) return;
  for (const extension of extensions) {
    if (!extensionMatches(extension, url)) continue;
    for (const content of extension.contentScripts) {
      if (!content.matches.some((pattern) => matchPattern(pattern, url))) continue;
      for (const path of content.css) {
        const bytes = extension.files[path];
        if (!bytes) continue;
        const style = document.createElement("style");
        style.dataset["dekaExtension"] = extension.id;
        style.textContent = decoder.decode(bytes);
        (document.head ?? document.documentElement).appendChild(style);
      }
      for (const path of content.js) {
        const bytes = extension.files[path];
        if (!bytes) continue;
        const script = document.createElement("script");
        script.dataset["dekaExtension"] = extension.id;
        script.textContent = `try {\n${decoder.decode(bytes)}\n} catch (error) { console.error("[Deka extension] ${extension.name}", error); }`;
        (document.head ?? document.documentElement).appendChild(script);
        script.remove();
      }
    }
  }
}
