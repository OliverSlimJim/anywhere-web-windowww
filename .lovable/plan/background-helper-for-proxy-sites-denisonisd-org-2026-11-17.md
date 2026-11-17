# Background helper for proxy sites (denisonisd.org)

## What you get
Sites like denisonisd.org ("frogie's arcade") that need a background helper can start it inside Slipstream. Clicking their apps should load instead of stopping at "deploying proxy". The warning bar goes away for these sites.

## How it stays safe
Each helper only works inside the one website that started it. It can't take over Slipstream itself or other sites you have open. Closing that site or clearing its data removes the helper.

## Honest limits
- This is a proxy running inside a proxy, so pages will be slower.
- These sites need live connections (WebSockets). The preview can't make those, so a full test may only be possible after you publish.
- If the site's own servers block us, it still won't load. In that case the warning bar returns.

## Technical details
- Client script: let `navigator.serviceWorker.register(url, opts)` go through again. Rewrite the script URL with the proxy, and force `scope` into that site's own prefix `/api/public/p/<enc>/...`, so the browser limits it to that folder. Don't send `Service-Worker-Allowed`. Patch the `getRegistration(s)` and `controller` script URLs so they show the real address.
- Server: when `sec-fetch-dest` is `serviceworker` (and for `importScripts`), serve the JavaScript with `WORKER_SHIM` added at the start and the script rewritten. The shim gives the helper the real `location`, and sends its `fetch`, `importScripts` and `WebSocket` calls through the proxy.
- Inside the shim, rewrite request URLs on the helper's `fetch` events and `clients` URLs, so the inner proxy still recognises its own paths (e.g. `/service/...`).
- Keep the `{__px, sw}` warning, but only for registrations that fail.
- Test: open denisonisd.org, click an app tile, confirm a page loads (or confirm that the live-connection step is what blocks it in the preview). Check that CineJoy, TikTok and Bing still load.
