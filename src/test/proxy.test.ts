import { afterEach, describe, expect, it, vi } from "vitest";
import { parse } from "acorn";

import { CHROME_STORE_ENTRY, classify } from "@/lib/browser-routing";
import { filenameFromDisposition, filenameFromUrl } from "@/lib/download";
import { clientScript } from "@/lib/proxy-client-script";
import { handleProxy, isBlooketHost, isCloudflareChallenge, isGameRuntimeAsset, isRufflePage, isRuffleRuntimeAsset, isUnityWebGLAsset, isUnityWebGLPage, mimeTypeForPath } from "@/lib/proxy.server";
import { isAllowedTarget, isBlockedHost } from "@/lib/proxy-guard";
import { userScriptMatches, type UserScript } from "@/components/browser/UserscriptManager";
import { rewriteCss, rewriteHtml, rewriteJs, rewriteMpd } from "@/lib/proxy-rewrite";
import { fromProxyPath, resolveInput, toProxyUrl, unwrapNestedProxy } from "@/lib/proxy-url";

describe("built-in Chrome Web Store panel", () => {
  it("classifies the store panel as an internal view", () => {
    expect(classify(CHROME_STORE_ENTRY)).toEqual({ kind: "chrome-store" });
  });
});

describe("userscript URL matching", () => {
  const script: UserScript = {
    id: "demo",
    name: "Demo",
    enabled: true,
    code: "// ==UserScript==\n// @match https://example.com/tools/*\n// ==/UserScript==",
  };

  it("matches enabled scripts only on the configured host and path", () => {
    expect(userScriptMatches(script, "https://example.com/tools/page")).toBe(true);
    expect(userScriptMatches(script, "https://example.com/other")).toBe(false);
    expect(userScriptMatches(script, "https://other.example/tools/page")).toBe(false);
    expect(userScriptMatches({ ...script, enabled: false }, "https://example.com/tools/page")).toBe(false);
  });
});
describe("Cloudflare challenge detection", () => {
  it("recognizes the explicit Cloudflare challenge response header", () => {
    expect(isCloudflareChallenge(new Headers({ "cf-mitigated": "challenge" }), "<html>challenge</html>")).toBe(true);
  });

  it("recognizes common challenge markup and leaves ordinary pages alone", () => {
    expect(isCloudflareChallenge(new Headers(), "<title>Just a moment...</title><script src='/cdn-cgi/challenge-platform/x'></script>")).toBe(true);
    expect(isCloudflareChallenge(new Headers(), "<p>Enable JavaScript and cookies to continue</p>")).toBe(true);
    expect(isCloudflareChallenge(new Headers(), "<title>Attention Required! | Cloudflare</title>")).toBe(true);
    expect(isCloudflareChallenge(new Headers(), "<title>Blooket</title><main>Welcome</main>")).toBe(false);
  });
});

describe("Unity WebGL compatibility", () => {
  it("recognizes Unity loader and framework bundles", () => {
    expect(isUnityWebGLAsset(new URL("https://cdn.example/game.loader.js"))).toBe(true);
    expect(isUnityWebGLAsset(new URL("https://cdn.example/Build/game.framework.js"))).toBe(true);
  });

  it("recognizes common Unity binary assets in Build folders", () => {
    for (const file of ["game.wasm", "game.wasm.br", "game.data", "game.data.br", "game.symbols.json", "game.worker.js"]) {
      expect(isUnityWebGLAsset(new URL(`https://cdn.example/Build/${file}`))).toBe(true);
    }
  });

  it("does not classify ordinary site assets as Unity runtime files", () => {
    expect(isUnityWebGLAsset(new URL("https://cdn.example/assets/app.js"))).toBe(false);
    expect(isUnityWebGLAsset(new URL("https://cdn.example/images/banner.png"))).toBe(false);
  });

  it("detects Unity pages so their inline loader code is not rewritten", () => {
    expect(isUnityWebGLPage('<canvas id="unity-canvas"></canvas><script>createUnityInstance(canvas, config)</script>')).toBe(true);
    expect(isUnityWebGLPage("<html><body><h1>Ordinary page</h1></body></html>")).toBe(false);
  });
});

describe("Ruffle and game runtime compatibility", () => {
  it("preserves Ruffle JavaScript, WebAssembly, and SWF runtime files", () => {
    expect(isRuffleRuntimeAsset(new URL("https://cdn.example/ruffle/ruffle.js"))).toBe(true);
    expect(isRuffleRuntimeAsset(new URL("https://cdn.example/ruffle/ruffle-core.wasm"))).toBe(true);
    expect(isRuffleRuntimeAsset(new URL("https://cdn.example/games/level.swf"))).toBe(true);
    expect(isGameRuntimeAsset(new URL("https://cdn.example/engine/game.wasm"))).toBe(true);
  });

  it("does not classify unrelated scripts as Ruffle runtime assets", () => {
    expect(isRuffleRuntimeAsset(new URL("https://cdn.example/assets/site.js"))).toBe(false);
  });

  it("detects Ruffle embed markup", () => {
    expect(isRufflePage('<script src="/ruffle/ruffle.js"></script>')).toBe(true);
    expect(isRufflePage("<html><body>Ordinary page</body></html>")).toBe(false);
  });
});

describe("game asset MIME fallbacks", () => {
  it("uses browser-recognized types for common game resources", () => {
    expect(mimeTypeForPath("/Build/game.wasm")).toBe("application/wasm");
    expect(mimeTypeForPath("/Build/game.wasm.br")).toBe("application/wasm");
    expect(mimeTypeForPath("/game.swf")).toBe("application/x-shockwave-flash");
    expect(mimeTypeForPath("/audio/music.m4a")).toBe("audio/mp4");
    expect(mimeTypeForPath("/modules/main.mjs")).toBe("text/javascript; charset=utf-8");
    expect(mimeTypeForPath("/assets/game.css")).toBe("text/css; charset=utf-8");
    expect(mimeTypeForPath("/assets/level.json")).toBe("application/json; charset=utf-8");
    expect(mimeTypeForPath("/assets/font.woff2")).toBe("font/woff2");
    expect(mimeTypeForPath("/assets/unknown.bin")).toBe(null);
  });
});

describe("Blooket host detection", () => {
  it("matches Blooket and its subdomains without matching lookalike domains", () => {
    expect(isBlooketHost("blooket.com")).toBe(true);
    expect(isBlooketHost("play.blooket.com")).toBe(true);
    expect(isBlooketHost("blooketbot.neocities.org")).toBe(false);
    expect(isBlooketHost("notblooket.com")).toBe(false);
  });
});

describe("proxy addresses", () => {
  it("round-trips a URL without showing the site name in plain text", () => {
    const p = toProxyUrl("https://example.com/a/b?x=1");
    expect(p.startsWith("/api/public/view/")).toBe(true);
    expect(p).not.toContain("example.com");
    expect(fromProxyPath(p.split("?")[0] ?? "", "?x=1")).toBe("https://example.com/a/b?x=1");
  });
});

describe("injected proxy client script", () => {
  const script = clientScript("test-cookie-prefix");

  it("uses template-literal-safe URL prefix checks", () => {
    expect(script).toContain("target.indexOf('http://') !== 0 && target.indexOf('https://') !== 0");
    expect(script).not.toContain("/^https?://i.test(target)");
  });

  it("patches service-worker registration on the container prototype", () => {
    expect(script).toContain("SWP.register = patchedRegister");
    expect(script).toContain("oreg.call(this, su, opts)");
  });

  it("sends explicit page download links to the outer browser", () => {
    expect(script).toContain("parent.postMessage({ __px: 1, download: dl");
  });

  it("filters common ad-network frames without disabling ordinary visible embeds", () => {
    expect(script).toContain("function blockedEmbedTarget(el, value)");
    expect(script).toContain("function isTubiPage()");
    expect(script).toContain("if (isTubiPage()) return false");
    expect(script).toContain("doubleclick\\.net");
    expect(script).toContain("googlesyndication\\.com");
    expect(script).toContain("data-deka-embed-blocked");
  });
});

describe("downloads", () => {
  it("uses the server's UTF-8 filename and removes path separators", () => {
    expect(filenameFromDisposition("attachment; filename*=UTF-8''holiday%20photos.zip")).toBe("holiday photos.zip");
    expect(filenameFromDisposition('attachment; filename="../../notes.txt"')).toBe(".._.._notes.txt");
  });
  it("falls back to the final part of the file address", () => {
    expect(filenameFromUrl("https://example.com/files/report%20final.pdf?x=1")).toBe("report final.pdf");
    expect(filenameFromUrl("https://example.com/")).toBe("download");
  });
});

describe("nested proxy launch URLs", () => {
  it("unwraps algebra.html url parameters", () => {
    expect(unwrapNestedProxy("https://denisonisd.org/algebra.html?url=https%3A%2F%2Fexample.com%2Fgame")).toBe(
      "https://example.com/game",
    );
  });
  it("unwraps embed.html hash targets", () => {
    expect(unwrapNestedProxy("https://denisonisd.org/embed.html#https://example.com/game")).toBe(
      "https://example.com/game",
    );
  });
  it("leaves ordinary URLs unchanged", () => {
    expect(unwrapNestedProxy("https://example.com/page?q=1")).toBe("https://example.com/page?q=1");
  });
});

describe("address bar input", () => {
  it("sends plain words to Brave Search by default", () => {
    expect(resolveInput("cute cats")).toBe("https://search.brave.com/search?q=cute%20cats");
  });
  it("sends plain words to Bing when chosen", () => {
    expect(resolveInput("cute cats", "bing")).toBe("https://www.bing.com/search?q=cute%20cats");
  });
  it("treats a bare domain as a website", () => {
    expect(resolveInput("soundcloud.com")).toBe("https://soundcloud.com/");
  });
});

describe("blocked targets", () => {
  it("refuses private and local addresses", () => {
    for (const h of ["localhost", "127.0.0.1", "10.0.0.5", "192.168.1.1", "169.254.169.254", "[::1]", "intranet"]) {
      expect(isBlockedHost(h)).toBe(true);
    }
  });
  it("allows public sites but not itself", () => {
    expect(isAllowedTarget(new URL("https://example.com"), "mysite.app")).toBe(true);
    expect(isAllowedTarget(new URL("https://mysite.app/x"), "mysite.app")).toBe(false);
    expect(isAllowedTarget(new URL("ftp://example.com"), "mysite.app")).toBe(false);
  });
});

describe("page rewriting", () => {
  const html = rewriteHtml(
    `<head><base href="https://cdn.test/"><meta http-equiv="Content-Security-Policy" content="x"></head>
     <a href="/page" target="_blank">x</a><img src="pic.png"><script src="a.js" integrity="abc"></script>`,
    "https://site.test/dir/",
    "<!--inject-->",
  );
  it("sends links and files through the proxy and drops blockers", () => {
    expect(html).toContain(`href="${toProxyUrl("https://cdn.test/page")}"`);
    expect(html).toContain(`src="${toProxyUrl("https://cdn.test/pic.png")}"`);
    expect(html).not.toContain("integrity");
    expect(html).not.toContain("Content-Security-Policy");
    expect(html).toContain('target="_self"');
    expect(html).toContain("<!--inject-->");
  });
  it("rewrites absolute DASH BaseURL and segment references through the proxy", () => {
    const mpd = '<MPD><BaseURL>https://cdn.test/movie/</BaseURL><Period><SegmentTemplate media="chunk-$Number$.m4s" initialization="init.mp4" /></Period></MPD>';
    const rewritten = rewriteMpd(mpd, "https://video.test/manifest.mpd");
    expect(rewritten).toContain(`<BaseURL>${toProxyUrl("https://cdn.test/movie/")}</BaseURL>`);
    expect(rewritten).toContain('media="chunk-$Number$.m4s"');
    expect(rewritten).toContain('initialization="init.mp4"');
  });
  it("rewrites absolute and root-relative DASH segment URLs", () => {
    const mpd = '<MPD><Period><SegmentURL media="/chunk.m4s" index="https://cdn.test/index" /></Period></MPD>';
    const rewritten = rewriteMpd(mpd, "https://video.test/manifest.mpd");
    expect(rewritten).toContain(`media="${toProxyUrl("https://video.test/chunk.m4s")}"`);
    expect(rewritten).toContain(`index="${toProxyUrl("https://cdn.test/index")}"`);
  });
  it("rewrites CSS urls", () => {
    expect(rewriteCss("a{background:url(/x.png)}", "https://site.test/")).toContain(
      toProxyUrl("https://site.test/x.png"),
    );
  });
});

describe("YouTube and SoundCloud links", () => {
  it("opens the built-in player for a YouTube video", () => {
    expect(classify("https://www.youtube.com/watch?v=dQw4w9WgXcQ")).toEqual({ kind: "yt-video", id: "dQw4w9WgXcQ" });
    expect(classify("https://youtu.be/dQw4w9WgXcQ")).toEqual({ kind: "yt-video", id: "dQw4w9WgXcQ" });
  });
  it("opens the built-in player for a SoundCloud track but a normal page for a profile tab", () => {
    expect(classify("https://soundcloud.com/artist/song").kind).toBe("sc-track");
    expect(classify("https://soundcloud.com/artist/sets").kind).toBe("page");
  });
});

describe("proxied module scripts", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("gives a CORS-loaded game router the real page path without changing imports", async () => {
    const source = 'import helper from "./location.js"; const path = location.pathname; export { helper, path };';
    vi.stubGlobal("fetch", vi.fn(async () => new Response(source, {
      status: 200,
      headers: { "content-type": "text/javascript; charset=utf-8" },
    })));
    const page = toProxyUrl("https://kahoot.si/kiwi.html?kiwi-frame=1");
    const script = toProxyUrl("https://kahoot.si/assets/kiwi-catalog.js");
    const response = await handleProxy(new Request(`https://proxy.test${script}`, {
      headers: {
        referer: `https://proxy.test${page}`,
        "sec-fetch-dest": "script",
        "sec-fetch-mode": "cors",
        "sec-fetch-site": "same-origin",
      },
    }));

    expect(response.status).toBe(200);
    const body = await response.text();
    expect(body).toContain("const path = __pxL.pathname");
    expect(body).toContain('import helper from "./location.js"');
    expect(body).toContain("export { helper, path }");
  });

  it("preserves a CORS module's local location binding and named export", async () => {
    const source = "const location = { pathname: 1 }; export { location }; export const path = location.pathname;";
    vi.stubGlobal("fetch", vi.fn(async () => new Response(source, {
      headers: { "content-type": "text/javascript" },
    })));
    const response = await handleProxy(new Request(`https://proxy.test${toProxyUrl("https://kahoot.si/assets/local.js")}`, {
      headers: { "sec-fetch-dest": "script", "sec-fetch-mode": "cors" },
    }));
    const body = await response.text();
    expect(response.status).toBe(200);
    expect(body).toBe(source);
    expect(() => parse(body, { ecmaVersion: "latest", sourceType: "module" })).not.toThrow();
  });
});

describe("script rewriting", () => {
  it("keeps shadowed function parameters local while rewriting global reads", () => {
    expect(rewriteJs("function route(location) { return location.pathname; } const path = location.pathname;"))
      .toBe("function route(location) { return location.pathname; } const path = __pxL.pathname;");
  });
  it("preserves imported location bindings and their exports", () => {
    const source = 'import { location } from "./router.js"; export { location }; const path = location.pathname;';
    expect(rewriteJs(source)).toBe(source);
  });
  it("preserves strings and comments containing address expressions", () => {
    expect(rewriteJs('const label = "window.location"; /* location.pathname */ const path = window.location.pathname;'))
      .toBe('const label = "window.location"; /* location.pathname */ const path = window.__pxL.pathname;');
  });
  it("points a router's own window reference at the real address", () => {
    expect(rewriteJs("var p=n.location.pathname;")).toBe("var p=n.__pxLoc.pathname;");
    expect(rewriteJs("a?.location")).toBe("a?.__pxLoc");
  });
  it("leaves file paths and plain words alone", () => {
    expect(rewriteJs('import x from "./location.js"')).toBe('import x from "./location.js"');
    expect(rewriteJs("var location2 = 1")).toBe("var location2 = 1");
  });
});
