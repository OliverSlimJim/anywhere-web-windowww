import { zipSync } from "fflate";
import { describe, expect, it } from "vitest";

import {
  chromeStoreDownloadUrl,
  extensionMatches,
  matchPattern,
  parseExtensionPackage,
  storeExtensionId,
} from "@/lib/extensions";

const encoder = new TextEncoder();
const ID = "dhdgffkkebhmkfjojejmpbldmpobfkfo";

function packageBytes(manifest: Record<string, unknown>) {
  return zipSync({
    "manifest.json": encoder.encode(JSON.stringify(manifest)),
    "popup.html": encoder.encode("<button id='widget'>Widget</button>"),
    "content.js": encoder.encode("document.documentElement.dataset.extensionRan = 'yes';"),
  });
}

describe("Chrome Web Store packages", () => {
  it("accepts a listing URL and builds the public package address for its exact ID", () => {
    expect(storeExtensionId(`https://chromewebstore.google.com/detail/tampermonkey/${ID}`)).toBe(ID);
    expect(storeExtensionId("https://example.com/detail/tampermonkey/" + ID)).toBeNull();
    expect(chromeStoreDownloadUrl(ID)).toContain(encodeURIComponent(`id=${ID}&installsource=ondemand&uc`));
  });

  it("reads a ZIP manifest, popup widget, and content script rules", () => {
    const extension = parseExtensionPackage(packageBytes({
      manifest_version: 3,
      name: "Demo widget",
      version: "1.2.3",
      action: { default_popup: "popup.html" },
      content_scripts: [{ matches: ["https://example.com/*"], js: ["content.js"] }],
    }), ID);
    expect(extension.id).toBe(ID);
    expect(extension.name).toBe("Demo widget");
    expect(extension.popup).toBe("popup.html");
    expect(extensionMatches(extension, "https://example.com/tools")).toBe(true);
    expect(extensionMatches(extension, "https://other.example/tools")).toBe(false);
  });

  it("reads a CRX3 header before the ZIP package", () => {
    const zip = packageBytes({ manifest_version: 3, name: "CRX widget", action: { default_popup: "popup.html" } });
    const crx = new Uint8Array(16 + zip.length);
    crx.set(encoder.encode("Cr24"));
    const view = new DataView(crx.buffer);
    view.setUint32(4, 3, true);
    view.setUint32(8, 4, true);
    crx.set(zip, 16);
    expect(parseExtensionPackage(crx).name).toBe("CRX widget");
  });
});

describe("Chrome extension match patterns", () => {
  it("supports wildcard schemes, subdomains, and paths", () => {
    expect(matchPattern("*://*.example.com/tools/*", "https://www.example.com/tools/one")).toBe(true);
    expect(matchPattern("*://*.example.com/tools/*", "https://example.com/tools/one")).toBe(true);
    expect(matchPattern("*://*.example.com/tools/*", "https://example.com/other")).toBe(false);
  });

  it("limits all-URL scripts to web addresses", () => {
    expect(matchPattern("<all_urls>", "https://example.com/")).toBe(true);
    expect(matchPattern("<all_urls>", "file:///tmp/private.txt")).toBe(false);
  });
});
