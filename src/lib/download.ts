import { toProxyUrl } from "./proxy-url";

function cleanFilename(value: string): string {
  const cleaned = value.replace(/[\\/\0-\x1f\x7f]/g, "_").trim();
  return cleaned || "download";
}

/** Read both common Content-Disposition filename forms. */
export function filenameFromDisposition(disposition: string | null): string | null {
  if (!disposition) return null;
  const encoded = /(?:^|;)\s*filename\*\s*=\s*(?:UTF-8'')?([^;]+)/i.exec(disposition)?.[1]?.trim();
  if (encoded) {
    try {
      return cleanFilename(decodeURIComponent(encoded.replace(/^"|"$/g, "")));
    } catch {
      /* Fall back to the plain filename below. */
    }
  }
  const plain = /(?:^|;)\s*filename\s*=\s*(?:"([^"]*)"|'([^']*)'|([^;]*))/i.exec(disposition);
  const value = plain?.[1] ?? plain?.[2] ?? plain?.[3];
  return value?.trim() ? cleanFilename(value) : null;
}

export function filenameFromUrl(url: string): string {
  try {
    const part = new URL(url).pathname.split("/").filter(Boolean).pop();
    return cleanFilename(part ? decodeURIComponent(part) : "download");
  } catch {
    return "download";
  }
}

/** Fetch through the same-origin proxy, then save a Blob so every response can be downloaded. */
export async function saveDownload(url: string, requestedName?: string): Promise<void> {
  const response = await fetch(toProxyUrl(url), { credentials: "include" });
  if (!response.ok) throw new Error(`Download failed (${response.status})`);
  const blob = await response.blob();
  const name = cleanFilename(
    requestedName?.trim() || filenameFromDisposition(response.headers.get("content-disposition")) || filenameFromUrl(url),
  );
  const objectUrl = URL.createObjectURL(blob);
  try {
    const link = document.createElement("a");
    link.href = objectUrl;
    link.download = name;
    link.rel = "noopener";
    document.body.appendChild(link);
    link.click();
    link.remove();
  } finally {
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 30_000);
  }
}
