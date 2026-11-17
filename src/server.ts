import "./lib/error-capture";

import { consumeLastCapturedError } from "./lib/error-capture";
import { renderErrorPage } from "./lib/error-page";

type ServerEntry = {
  fetch: (request: Request, env: unknown, ctx: unknown) => Promise<Response> | Response;
};

let serverEntryPromise: Promise<ServerEntry> | undefined;

async function getServerEntry(): Promise<ServerEntry> {
  if (!serverEntryPromise) {
    serverEntryPromise = import("@tanstack/react-start/server-entry").then(
      (m) => (m.default ?? m) as ServerEntry,
    );
  }
  return serverEntryPromise;
}

// h3 swallows in-handler throws into a normal 500 Response with body
// {"unhandled":true,"message":"HTTPError"} — try/catch alone never fires for those.
async function normalizeCatastrophicSsrResponse(response: Response): Promise<Response> {
  if (response.status < 500) return response;
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) return response;

  const body = await response.clone().text();
  if (!isH3SwallowedErrorBody(body)) return response;

  console.error(consumeLastCapturedError() ?? new Error(`h3 swallowed SSR error: ${body}`));
  return new Response(renderErrorPage(), {
    status: 500,
    headers: { "content-type": "text/html; charset=utf-8" },
  });
}

function isH3SwallowedErrorBody(body: string): boolean {
  try {
    const payload = JSON.parse(body) as { unhandled?: unknown; message?: unknown };
    return payload.unhandled === true && payload.message === "HTTPError";
  } catch {
    return false;
  }
}

const PROXY_PREFIX = "/api/public/view/";

// A proxied page sometimes asks for "/something" in a way the proxy couldn't
// rewrite, which would land on this site instead of the real one. The referer
// tells us which site it meant, so send the request there through the proxy.
function strayProxyRequest(request: Request): Response | null {
  const ref = request.headers.get("referer");
  if (!ref || !ref.includes(PROXY_PREFIX)) return null;
  try {
    const url = new URL(request.url);
    if (url.pathname.startsWith(PROXY_PREFIX)) return null;
    const r = new URL(ref);
    if (r.host !== url.host || !r.pathname.startsWith(PROXY_PREFIX)) return null;
    const rest = r.pathname.slice(PROXY_PREFIX.length);
    const enc = rest.split("/")[0];
    if (!enc) return null;
    return new Response(null, {
      status: 307,
      headers: { location: PROXY_PREFIX + enc + url.pathname + url.search, "cache-control": "no-store" },
    });
  } catch {
    return null;
  }
}

// Live connections (WebSockets) opened by proxied pages. Handled here, before
// the app router, because they need the raw upgrade request.
async function proxySocket(request: Request): Promise<Response | null> {
  if ((request.headers.get("upgrade") ?? "").toLowerCase() !== "websocket") return null;
  const url = new URL(request.url);
  if (!url.pathname.startsWith(PROXY_PREFIX)) return null;
  const origin = request.headers.get("origin");
  if (!origin || new URL(origin).host !== url.host) return new Response("Forbidden", { status: 403 });
  const { decodeOrigin } = await import("./lib/proxy-url");
  const { isAllowedTarget } = await import("./lib/proxy-guard");
  const rest = url.pathname.slice(PROXY_PREFIX.length);
  const slash = rest.indexOf("/");
  let target: URL;
  try {
    const realOrigin = decodeOrigin(slash < 0 ? rest : rest.slice(0, slash)).replace(/^ws/i, "http");
    target = new URL((slash < 0 ? "/" : rest.slice(slash)) + url.search, realOrigin);
  } catch {
    return new Response("Bad address", { status: 400 });
  }
  if (!isAllowedTarget(target, url.host)) return new Response("Forbidden", { status: 403 });
  const headers = new Headers({ upgrade: "websocket", origin: target.origin });
  for (const h of ["sec-websocket-protocol", "sec-websocket-key", "sec-websocket-version", "sec-websocket-extensions"]) {
    const v = request.headers.get(h);
    if (v) headers.set(h, v);
  }
  headers.set(
    "user-agent",
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
  );
  return fetch(target.href, { headers });
}

export default {
  async fetch(request: Request, env: unknown, ctx: unknown) {
    try {
      const socket = await proxySocket(request);
      if (socket) return socket;
      const stray = strayProxyRequest(request);
      if (stray) return stray;
      const handler = await getServerEntry();
      const response = await handler.fetch(request, env, ctx);
      return await normalizeCatastrophicSsrResponse(response);
    } catch (error) {
      console.error(error);
      return new Response(renderErrorPage(), {
        status: 500,
        headers: { "content-type": "text/html; charset=utf-8" },
      });
    }
  },
};
