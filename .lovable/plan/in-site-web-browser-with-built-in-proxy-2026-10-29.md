# In-site Web Browser with Built-in Proxy

## What you get
A page on your site that looks like a browser: address/search bar, back, forward, reload, home and a viewing window. Visitors type a website or a search term. The page loads inside your site, fetched by your own server. It never opens a new real browser tab.

## How it behaves
- **Search or URL**: plain words go to a free search engine (Brave Search, with Bing/Edge as a fallback). URLs load directly.
- **Proxy built in**: your server fetches each page and rewrites its links, images, scripts and forms so they also go through your server. Visitors only ever see your site's address.
- **Proxy is hidden**: no upstream proxy address appears in the page or network requests. Target URLs are encoded in each request, not shown in plain text. Requests are rate-limited so others can't easily reuse your proxy as a free service.
- **Ad-blocker friendly**: content comes from your own site's address, not a third-party embed, so ad blockers don't treat it as an outside ad frame.
- **Captchas**: cookies and form posts pass through the proxy, so simple site captchas can be completed. For Google reCAPTCHA and Cloudflare checks, the visitor solves them as normal inside the browser: the proxy keeps the captcha's own scripts and frames working, sends normal browser headers, and remembers the "passed" cookie so it isn't asked again every page. We won't build automatic captcha-solving or ways to trick those checks, so a few strict sites may still refuse.
- **YouTube and SoundCloud (best effort)**:
  - YouTube links open in a dedicated player view that streams through a privacy front-end (Invidious-style), with video search.
  - SoundCloud tracks open in a dedicated player that streams audio through the proxy.
  - If the special handling fails, it falls back to the normal proxied page.

## Honest limits
- Very script-heavy sites (logins with Google, banking, some streaming) may partly break.
- Video and audio streams use your server's bandwidth. Heavy use can hit hosting limits.
- Some sites block server requests completely.

## Design
Dark, compact "browser chrome" look: a rounded window with a tab-style title strip, monospace address bar, subtle accent color. Home screen has a search box and quick links (YouTube, SoundCloud, Wikipedia, Reddit).

## Technical details
- Route `/` = browser UI (TanStack route, own head metadata).
- Server route `src/routes/api/public/p.$.ts`: decodes base64url target, validates http(s) only, blocks private/localhost IPs (SSRF), fetches with browser-like headers, forwards cookies (scoped per target host via prefixed cookie names), strips CSP / X-Frame-Options / frame-ancestors.
- HTML rewriting with `HTMLRewriter` (workerd) for href/src/srcset/action/style urls; CSS `url()` rewriting; injected small client script that patches `fetch`, `XMLHttpRequest`, `window.open`, `location` assignments and history to route through the proxy and post the current URL to the parent UI.
- Viewer is a same-origin frame pointing at `/api/public/p/...` (same origin, so not an ad-blocker third-party embed and no real new tab).
- Range-request passthrough for media streaming.
- YouTube: resolve via public Invidious/Piped API through the server, play stream with native `<video>` proxied.
- SoundCloud: resolve track via SoundCloud widget API client id fetched server-side, stream through proxy into `<audio>`.
- Simple in-memory per-IP rate limit plus a signed token (HMAC secret) required on proxy requests so the endpoint can't be hotlinked by other sites.
- Record architecture rule in AGENTS.md.
