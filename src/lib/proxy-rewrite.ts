// Pure text rewriting used by the proxy. Works anywhere (no runtime-specific APIs).
import { toProxyUrl } from "./proxy-url";
import { parse, type Node as ParsedNode } from "acorn";
import { analyze } from "periscopic";
import { walk } from "zimmerframe";
import type { Node } from "estree";

const SKIP = /^(data|blob|javascript|mailto|tel|about|sms|magnet|file):/i;

function decodeEntities(s: string): string {
  return s
    .replace(/&amp;/gi, "&")
    .replace(/&#0*38;/g, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#0*39;/g, "'");
}

/** Resolve `raw` against `base` and point it at the proxy. Leaves non-http(s) values alone. */
export function rewriteUrl(raw: string, base: string, forHtml = false): string {
  const v = decodeEntities(raw.trim());
  if (!v || v.startsWith("#") || SKIP.test(v)) return raw;
  try {
    const u = new URL(v, base);
    if (u.protocol !== "http:" && u.protocol !== "https:") return raw;
    const out = toProxyUrl(u.href);
    return forHtml ? out.replace(/&/g, "&amp;") : out;
  } catch {
    return raw;
  }
}

export function rewriteSrcset(value: string, base: string): string {
  return decodeEntities(value)
    .split(/,\s+/)
    .map((part) => {
      const bits = part.trim().split(/\s+/);
      if (!bits[0]) return part;
      bits[0] = rewriteUrl(bits[0], base, true);
      return bits.join(" ");
    })
    .join(", ");
}

export function rewriteCss(css: string, base: string): string {
  return css
    .replace(/url\(\s*(['"]?)([^'")]+)\1\s*\)/gi, (_m, q: string, u: string) => {
      return `url(${q}${rewriteUrl(u, base)}${q})`;
    })
    .replace(/@import\s+(['"])([^'"]+)\1/gi, (_m, q: string, u: string) => {
      return `@import ${q}${rewriteUrl(u, base)}${q}`;
    });
}


/** Rewrites URL references in MPEG-DASH manifests while leaving relative segment
 * templates relative, so they continue to resolve against the manifest/BaseURL.
 */
export function rewriteMpd(text: string, base: string): string {
  const baseTag = /<BaseURL\b[^>]*>([\s\S]*?)<\/BaseURL>/i.exec(text);
  let resourceBase = base;
  if (baseTag?.[1]) {
    try {
      resourceBase = new URL(decodeEntities(baseTag[1].trim()), base).href;
    } catch {
      /* Keep the manifest URL as the resource base. */
    }
  }

  let out = text.replace(
    /(<BaseURL\b[^>]*>)([\s\S]*?)(<\/BaseURL>)/gi,
    (_m, open: string, raw: string, close: string) => {
      const value = raw.trim();
      if (!/^(https?:)?\/\//i.test(value) && !value.startsWith("/")) {
        return open + raw + close;
      }
      return open + rewriteUrl(value, base) + close;
    },
  );

  out = out.replace(
    /<(SegmentURL|SegmentTemplate|Initialization|RepresentationIndex|Location|PatchLocation)\b([^>]*)>/gi,
    (tag: string, _name: string, attrs: string) => {
      const rewritten = attrs.replace(
        /\b(media|index|initialization|sourceURL|href|source)\s*=\s*(["'])(.*?)\2/gi,
        (attr: string, _key: string, _quote: string, value: string) => {
          if (!/^(https?:)?\/\//i.test(value) && !value.startsWith("/")) return attr;
          return attr.replace(value, rewriteUrl(value, resourceBase));
        },
      );
      return tag.slice(0, tag.length - attrs.length - 1) + rewritten + ">";
    },
  );
  return out;
}

export function rewriteM3u8(text: string, base: string): string {
  return text
    .split("\n")
    .map((line) => {
      const s = line.trim();
      if (!s) return line;
      if (s.startsWith("#")) {
        return line.replace(/URI="([^"]+)"/g, (_m, u: string) => `URI="${rewriteUrl(u, base)}"`);
      }
      return rewriteUrl(s, base);
    })
    .join("\n");
}

const URL_ATTRS = new Set(["href", "src", "action", "poster", "formaction", "data"]);
const TAG_RE = /<(a|link|area|img|script|iframe|frame|source|video|audio|track|embed|input|form|object|base|meta)\b((?:[^>"']|"[^"]*"|'[^']*')*)>/gi;
const ATTR_RE = /([^\s=\/"'<>]+)(\s*=\s*)("[^"]*"|'[^']*'|[^\s"'>]+)/g;

function rewriteAttrs(tag: string, attrs: string, base: string): string {
  return attrs.replace(ATTR_RE, (m: string, name: string, eq: string, val: string) => {
    const n = name.toLowerCase();
    let quote = "";
    let v = val;
    if (val[0] === '"' || val[0] === "'") {
      quote = val[0];
      v = val.slice(1, -1);
    }
    const q = quote || '"';
    const out = (x: string) => `${name}${eq}${q}${x}${q}`;

    if (n === "integrity" || n === "nonce") return "";
    if (n === "target") return /^_(blank|top|parent)$/i.test(v) ? `${name}${eq}"_self"` : m;
    if (URL_ATTRS.has(n)) {
      if (n === "data" && tag !== "object") return m;
      return out(rewriteUrl(v, base, true));
    }
    if (n === "srcset") return out(rewriteSrcset(v, base));
    if (n === "style") {
      const css = rewriteCss(decodeEntities(v), base);
      return out(css.replace(new RegExp(q, "g"), q === '"' ? "&quot;" : "&#39;"));
    }
    return m;
  });
}

export function injectAfterHead(html: string, inject: string): string {
  const spots = [/<head(\s[^>]*)?>/i, /<html(\s[^>]*)?>/i, /<!doctype[^>]*>/i];
  for (const re of spots) {
    if (re.test(html)) return html.replace(re, (m) => m + inject);
  }
  return inject + html;
}

/** Rewrites every link/asset reference in an HTML document so it loads through the proxy. */
export function rewriteHtml(html: string, pageUrl: string, inject: string): string {
  let base = pageUrl;
  let out = html.replace(TAG_RE, (m: string, rawTag: string, attrs: string) => {
    const tag = rawTag.toLowerCase();
    if (tag === "base") {
      const href = /href\s*=\s*("([^"]*)"|'([^']*)'|([^\s>]+))/i.exec(attrs);
      const value = href ? (href[2] ?? href[3] ?? href[4]) : null;
      if (value) {
        try {
          base = new URL(decodeEntities(value), pageUrl).href;
        } catch {
          /* ignore bad base */
        }
      }
      return "";
    }
    if (tag === "meta") {
      if (/http-equiv\s*=\s*["']?content-security-policy/i.test(attrs)) return "";
      if (/http-equiv\s*=\s*["']?refresh/i.test(attrs)) {
        return `<${rawTag}${attrs.replace(
          /(url\s*=\s*)([^"';]+)/i,
          (_x: string, p: string, u: string) => p + rewriteUrl(u, base, true),
        )}>`;
      }
      return m;
    }
    return `<${rawTag}${rewriteAttrs(tag, attrs, base)}>`;
  });
  out = out.replace(
    /(<style\b[^>]*>)([\s\S]*?)(<\/style>)/gi,
    (_m: string, open: string, css: string, close: string) => open + rewriteCss(css, base) + close,
  );
  return injectAfterHead(out, inject);
}

// ---- script rewriting ----
// Sites read `location` to decide what page they are on. Inside the proxy the
// real address is hidden behind /api/public/view/..., so we point those reads at
// `__pxL`, a stand-in that reports (and navigates to) the real address.
const WINDOW_NAMES = new Set(["window", "document", "self", "globalThis", "top", "parent"]);

/** Virtualize address references without renaming local bindings or module exports. */
export function rewriteJs(js: string): string {
  if (!js.includes("location")) return js;
  try {
    let parsed: ParsedNode;
    try {
      parsed = parse(js, { ecmaVersion: "latest", sourceType: "module", allowReturnOutsideFunction: true });
    } catch {
      parsed = parse(js, { ecmaVersion: "latest", sourceType: "script", allowReturnOutsideFunction: true });
    }
    const ast = parsed as unknown as Node;
    const analysis = analyze(ast);
    const edits: { start: number; end: number; text: string }[] = [];
    const replace = (node: Node, text: string) => {
      const span = node as unknown as ParsedNode;
      edits.push({ start: span.start, end: span.end, text });
    };
    walk(ast, { scope: analysis.scope }, {
      _(node, context) {
        const scope = analysis.map.get(node) ?? context.state.scope;
        if (node.type === "MemberExpression") {
          const property = node.property;
          const isLocation = node.computed
            ? property.type === "Literal" && property.value === "location"
            : property.type === "Identifier" && property.name === "location";
          if (isLocation) {
            const object = node.object;
            const isWindow = object.type === "Identifier" && WINDOW_NAMES.has(object.name) && !scope.has(object.name);
            if (isWindow && (object.name === "top" || object.name === "parent")) {
              replace(object, "self");
              replace(property, node.computed ? '"__pxT"' : "__pxT");
            } else {
              const name = isWindow ? "__pxL" : "__pxLoc";
              replace(property, node.computed ? JSON.stringify(name) : name);
            }
          }
        } else if (node.type === "Identifier" && node.name === "location" && !scope.has("location")) {
          const parent = context.path.at(-1);
          if ((parent?.type === "MemberExpression" && parent.object === node) ||
              (parent?.type === "AssignmentExpression" && parent.left === node)) {
            replace(node, "__pxL");
          }
        }
        context.next({ scope });
      },
    });
    let out = js;
    for (const edit of edits.sort((a, b) => b.start - a.start)) {
      out = out.slice(0, edit.start) + edit.text + out.slice(edit.end);
    }
    return out;
  } catch {
    // Preserve scripts using syntax the parser cannot analyze rather than corrupting them.
    return js;
  }
}

const JS_TYPES = /^\s*(|text\/javascript|application\/javascript|module|text\/ecmascript|application\/ecmascript)\s*$/i;

function rewriteInlineScripts(html: string): string {
  return html.replace(
    /(<script\b([^>]*)>)([\s\S]*?)(<\/script>)/gi,
    (m: string, open: string, attrs: string, body: string, close: string) => {
      if (!body.trim()) return m;
      const t = /\btype\s*=\s*["']?([^"'\s>]*)/i.exec(attrs);
      if (t && !JS_TYPES.test(t[1] ?? "")) return m;
      return open + rewriteJs(body) + close;
    },
  );
}

function rewriteHandlerAttrs(html: string): string {
  // onclick="location.href='/x'" and friends
  return html.replace(
    /(\son[a-z]+\s*=\s*)("([^"]*)"|'([^']*)')/gi,
    (m: string, pre: string, _v: string, dq?: string, sq?: string) => {
      const code = dq ?? sq ?? "";
      if (!code.includes("location")) return m;
      const q = dq !== undefined ? '"' : "'";
      return `${pre}${q}${rewriteJs(code)}${q}`;
    },
  );
}

/** Full page rewrite: links, files, styles, inline scripts and event handlers. */
export function rewritePage(html: string, pageUrl: string, inject: string): string {
  // Our own helper script is added last so it is never rewritten itself.
  return injectAfterHead(rewriteHandlerAttrs(rewriteInlineScripts(rewriteHtml(html, pageUrl, ""))), inject);
}

// Workers and pages we didn't prepare have no stand-in; fall back to the real one.
const SHIM =
  "self.__pxL||(self.__pxL=self.location);self.__pxT||(self.__pxT=self.location);" +
  "'__pxLoc'in Object.prototype||Object.defineProperty(Object.prototype,'__pxLoc',{configurable:true," +
  "get:function(){return this.location},set:function(v){this.location=v}});";

/** Rewrite a script file served through the proxy. */
export function rewriteScriptFile(js: string): string {
  const out = rewriteJs(js);
  if (out === js) return js;
  const strict = /^(\s*(["'])use strict\2;?)/.exec(out);
  const directive = strict?.[1];
  return directive ? directive + SHIM + out.slice(directive.length) : SHIM + out;
}
