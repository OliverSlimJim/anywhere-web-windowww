<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->
- Proxied scripts: rewrite every `x.location` member access to `x.__pxLoc` (client script defines it on the page window/document and Object.prototype); why: routers keep their own window reference and otherwise see the proxy path and show 404s.
- Script rewriting uses parsed scopes to preserve local address bindings, imports, exports, strings, and comments; why: textual replacement can invalidate otherwise valid module graphs.
- Proxied pages: hosts in DIRECT_HOSTS (client script) are fetched straight from the visitor's browser, not the proxy; why: they block datacenter IPs but allow this site via CORS.
- Extension packages: parse CRX/ZIP files in the browser, persist them in IndexedDB, and isolate popup widgets in an opaque-origin sandbox; why: web-compatible widgets work without giving popup code access to Slipstream's own data.
- Desktop shell: DEKA OS owns window management and shared preferences, while each app renders independently inside its window; why: the browser remains fully functional without coupling its navigation state to the desktop.
