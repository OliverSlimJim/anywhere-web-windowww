// Small script injected into every proxied HTML page. It keeps scripted
// requests, navigation and history flowing through the proxy, makes the page
// believe it is on its real address, and tells the browser window around it
// which page it is showing.
const SOURCE = `(function(){
  if (window.__px) return; window.__px = 1;
  var P = '/api/public/view/';
  if (location.pathname.indexOf(P) !== 0) return;
  var m = location.pathname.slice(P.length);
  var slash = m.indexOf('/');
  var encOrigin = slash < 0 ? m : m.slice(0, slash);
  function dec(s){ s = s.replace(/-/g,'+').replace(/_/g,'/'); while (s.length % 4) s += '='; return atob(s); }
  function enc(s){ return btoa(s).replace(/\\+/g,'-').replace(/\\//g,'_').replace(/=+$/,''); }
  var ORIGIN; try { ORIGIN = dec(encOrigin); } catch (e) { return; }
  function realPath(){
    var p = location.pathname.slice(P.length); var i = p.indexOf('/');
    return i < 0 ? '/' : p.slice(i);
  }
  function real(){ return ORIGIN + realPath() + location.search + location.hash; }
  function wrap(u){
    try {
      if (u == null) return u;
      var s = String(u);
      if (!s || s.charAt(0) === '#' || /^(data|blob|javascript|mailto|tel|about|sms):/i.test(s)) return u;
      if (s.indexOf(P) === 0 || s.indexOf(location.origin + P) === 0) return u;
      var a = new URL(s, real());
      if (a.protocol !== 'http:' && a.protocol !== 'https:') return u;
      if (a.origin === location.origin) a = new URL(a.pathname + a.search + a.hash, ORIGIN);
      return P + enc(a.origin) + a.pathname + a.search + a.hash;
    } catch (e) { return u; }
  }
  // Proxy address -> the real address it stands for (used by getters, so
  // scripts that read link targets see the real site, not this one).
  function unwrap(u){
    try {
      if (u == null) return u;
      var s = String(u), lo = location.origin;
      if (s.indexOf(lo + P) === 0) s = s.slice(lo.length);
      if (s.indexOf(P) !== 0) return u;
      var r = s.slice(P.length), i = r.search(/[\\/?#]/);
      var e = i < 0 ? r : r.slice(0, i), rest = i < 0 ? '/' : r.slice(i);
      if (rest.charAt(0) !== '/') rest = '/' + rest;
      return dec(e) + rest;
    } catch (x) { return u; }
  }
  try { window.__pxO = ORIGIN; window.__pxU = unwrap; } catch (e) {}

  // ---- cookies set by scripts are stored under this site's own prefix ----
  var CP = '__PXCP__';
  try {
    var cd = Object.getOwnPropertyDescriptor(Document.prototype, 'cookie');
    if (cd && cd.get && CP.indexOf('__p') === 0) Object.defineProperty(document, 'cookie', { configurable: true,
      get: function(){
        return String(cd.get.call(document)).split(/;\\s*/).filter(function(c){ return c.indexOf(CP) === 0; })
          .map(function(c){ return c.slice(CP.length); }).join('; ');
      },
      set: function(v){
        var parts = String(v).split(';'); var pair = (parts.shift() || '').trim();
        if (!pair || pair.indexOf('=') < 1) return;
        var keep = parts.map(function(a){ return a.trim(); }).filter(function(a){ return /^(expires|max-age)=/i.test(a); });
        var c = CP + pair + '; path=/; samesite=lax' + (keep.length ? '; ' + keep.join('; ') : '');
        if (location.protocol === 'https:') c += '; secure';
        cd.set.call(document, c);
      }
    });
  } catch (e) {}

  // ---- stand-in for window.location that reports the real address ----
  function here(){ return location.pathname + location.search + location.hash; }
  function mkLoc(ignoreSame){
    function nav(u, rep){
      var w = wrap(String(u));
      if (ignoreSame && w === here()) return;
      if (rep) location.replace(w); else location.assign(w);
    }
    var L = {};
    ['href','protocol','host','hostname','port','pathname','search','hash','origin'].forEach(function(k){
      Object.defineProperty(L, k, { enumerable: true,
        get: function(){ return new URL(real())[k]; },
        set: function(v){
          if (k === 'href') return nav(v);
          if (k === 'origin') return;
          if (k === 'hash') { location.hash = v; return; }
          var u = new URL(real()); u[k] = v; nav(u.href);
        }
      });
    });
    L.assign = function(u){ nav(u); };
    L.replace = function(u){ nav(u, 1); };
    L.reload = function(){ location.reload(); };
    L.toString = function(){ return real(); };
    L.valueOf = function(){ return L; };
    L.ancestorOrigins = { length: 0, item: function(){ return null; }, contains: function(){ return false; } };
    return { L: L, nav: nav };
  }
  var LOC = mkLoc(false), TOP = mkLoc(true);
  [window, document].forEach(function(o){
    try { Object.defineProperty(o, '__pxL', { configurable: false, get: function(){ return LOC.L; }, set: function(v){ LOC.nav(v); } }); } catch (e) {}
  });
  // Rewritten scripts read \`x.location\` as \`x.__pxLoc\`: this page's window and
  // document answer with the stand-in, every other object with its own .location.
  function defLoc(W){
    try {
      var OP = W.Object.prototype;
      if (!Object.getOwnPropertyDescriptor(OP, '__pxLoc')) Object.defineProperty(OP, '__pxLoc', { configurable: true,
        get: function(){ return this.location; }, set: function(v){ this.location = v; } });
    } catch (e) {}
  }
  defLoc(window);
  try { defLoc(parent); defLoc(top); } catch (e) {}
  [window, document].forEach(function(o){
    try { Object.defineProperty(o, '__pxLoc', { configurable: false, get: function(){ return LOC.L; }, set: function(v){ LOC.nav(v); } }); } catch (e) {}
  });
  try {
    var cwd = Object.getOwnPropertyDescriptor(HTMLIFrameElement.prototype, 'contentWindow');
    if (cwd && cwd.get) Object.defineProperty(HTMLIFrameElement.prototype, 'contentWindow', { configurable: true, enumerable: cwd.enumerable,
      get: function(){ var w = cwd.get.call(this); if (w) { defLoc(w); adopt(w); } return w; } });
    var cdd = Object.getOwnPropertyDescriptor(HTMLIFrameElement.prototype, 'contentDocument');
    if (cdd && cdd.get) Object.defineProperty(HTMLIFrameElement.prototype, 'contentDocument', { configurable: true, enumerable: cdd.enumerable,
      get: function(){ var d = cdd.get.call(this); if (d) adopt(d.defaultView); return d; } });
  } catch (e) {}

  function adopt(W){
    if (!W || W.__px) return; try { W.__px = 1; } catch (e) { return; }
    try { W.__pxO = ORIGIN; W.__pxU = unwrap; } catch (e) {}
    try {
      Object.defineProperty(W, '__pxLoc', { configurable: false, get: function(){ return LOC.L; }, set: function(v){ LOC.nav(v); } });
    } catch (e) {}
  }

  // ---- fetch / XHR / WebSocket / EventSource go through the proxy ----
  var ofetch = window.fetch;
  window.fetch = function(i, n){
    try {
      if (typeof i === 'string') i = wrap(i);
      else if (i && typeof i.url === 'string') i = new Request(wrap(i.url), i);
    } catch (e) {}
    return ofetch.call(this, i, n);
  };
  try {
    var ox = window.XMLHttpRequest && window.XMLHttpRequest.prototype.open;
    if (ox) window.XMLHttpRequest.prototype.open = function(){ arguments[1] = wrap(arguments[1]); return ox.apply(this, arguments); };
  } catch (e) {}
  ['EventSource','WebSocket'].forEach(function(n){
    var O = window[n]; if (!O) return;
    var W = function(u, o){ return new O(wrap(u), o); };
    W.prototype = O.prototype;
    try { window[n] = W; } catch (e) {}
  });
  // Never open a real browser tab/window. All "new tab" intents become an
  // internal proxy tab via postMessage to the outer Slipstream UI.
  var lastOpen = 0;
  function openTab(u){
    try {
      var s = String(u == null ? '' : u);
      if (!s || /^(about|javascript|data|blob):/i.test(s)) return false;
      var href = new URL(unwrap(s), real()).href;
      if (!/^https?:/i.test(href)) return false;
      // Require a user gesture when the browser exposes it (blocks ad spam).
      var ua = navigator.userActivation;
      if (ua && !ua.isActive) return false;
      var now = Date.now(); if (now - lastOpen < 600) return false; lastOpen = now;
      try { top.postMessage({ __px: 1, open: href }, location.origin); } catch (e) {}
      return true;
    } catch (e) { return false; }
  }
  // Replace window.open entirely — never call the real one.
  window.open = function(u){
    var sent = openTab(u);
    var stub = { closed: false, opener: window, name: '', document: null, frames: [], length: 0,
      close: function(){ stub.closed = true; }, focus: function(){}, blur: function(){}, postMessage: function(){},
      moveTo: function(){}, moveBy: function(){}, resizeTo: function(){}, resizeBy: function(){} };
    stub.location = { assign: function(v){ if (!sent) sent = openTab(v); }, replace: function(v){ if (!sent) sent = openTab(v); }, reload: function(){} };
    Object.defineProperty(stub.location, 'href', { get: function(){ return 'about:blank'; }, set: function(v){ if (!sent) sent = openTab(v); } });
    Object.defineProperty(stub, '__pxLoc', { get: function(){ return stub.location; }, set: function(v){ if (!sent) sent = openTab(v); } });
    return stub;
  };
  try { if (window.showModalDialog) window.showModalDialog = function(){ return undefined; }; } catch (e) {}

  // ---- attributes set by scripts ----
  var sa = Element.prototype.setAttribute;
  Element.prototype.setAttribute = function(n, v){
    var l = String(n).toLowerCase();
    if (l === 'src' || l === 'href' || l === 'action' || l === 'poster' || l === 'formaction') v = wrap(v);
    else if (l === 'target' && /^_(blank|top|parent)$/i.test(String(v))) v = '_self';
    return sa.call(this, n, v);
  };
  [[HTMLImageElement,'src'],[HTMLScriptElement,'src'],[HTMLIFrameElement,'src'],[HTMLMediaElement,'src'],
   [HTMLSourceElement,'src'],[HTMLLinkElement,'href'],[HTMLAnchorElement,'href'],[HTMLFormElement,'action'],
   [HTMLVideoElement,'poster'],[HTMLEmbedElement,'src'],[HTMLTrackElement,'src']]
  .forEach(function(p){
    try {
      var d = Object.getOwnPropertyDescriptor(p[0].prototype, p[1]);
      if (!d || !d.set) return;
      Object.defineProperty(p[0].prototype, p[1], {
        enumerable: d.enumerable, configurable: true,
        get: d.get,
        set: function(v){ d.set.call(this, wrap(v)); }
      });
    } catch (e) {}
  });
  try {
    var WS = window.WebSocket;
    if (WS) {
      var OWS = WS;
      window.WebSocket = function(u, p){ return new OWS(wrap(u), p); };
      window.WebSocket.prototype = OWS.prototype;
      window.WebSocket.CONNECTING = OWS.CONNECTING;
      window.WebSocket.OPEN = OWS.OPEN;
      window.WebSocket.CLOSING = OWS.CLOSING;
      window.WebSocket.CLOSED = OWS.CLOSED;
    }
  } catch (e) {}
  [HTMLAnchorElement, HTMLFormElement].forEach(function(C){
    try {
      var d = Object.getOwnPropertyDescriptor(C.prototype, 'target');
      if (!d || !d.set) return;
      Object.defineProperty(C.prototype, 'target', {
        get: d.get, enumerable: d.enumerable, configurable: true,
        set: function(v){ d.set.call(this, /^_(blank|top|parent)$/i.test(String(v)) ? '_self' : v); }
      });
    } catch (e) {}
  });

  // Fix elements added with innerHTML and similar, which skip the hooks above.
  function fixEl(el){
    if (!el || el.nodeType !== 1) return;
    ['src','href','action','poster'].forEach(function(a){
      var v = el.getAttribute(a);
      if (v) { var w = wrap(v); if (w !== v) sa.call(el, a, w); }
    });
    var t = el.getAttribute('target');
    if (t && /^_(blank|top|parent)$/i.test(t)) sa.call(el, 'target', '_self');
  }
  try {
    new MutationObserver(function(list){
      for (var i = 0; i < list.length; i++) {
        var added = list[i].addedNodes;
        for (var j = 0; j < added.length; j++) {
          var n = added[j];
          if (n.nodeType !== 1) continue;
          fixEl(n);
          if (n.querySelectorAll) {
            var kids = n.querySelectorAll('[src],[href],[action],[poster],[target]');
            for (var k = 0; k < kids.length; k++) fixEl(kids[k]);
          }
        }
      }
    }).observe(document, { childList: true, subtree: true });
  } catch (e) {}

  // Last-moment fix for clicked links and submitted forms.
  // Any "open in new tab/window" intent stays inside the proxy (never a real tab).
  function interceptNewTab(e, a){
    if (!a) return false;
    fixEl(a);
    var t = (a.getAttribute('target') || '').toLowerCase();
    var wantsNew = t === '_blank' || t === '_top' || t === '_parent' ||
      e.button === 1 || e.ctrlKey || e.metaKey || e.shiftKey;
    if (!wantsNew) return false;
    var href = a.href || a.getAttribute('href');
    if (!href || /^(javascript|mailto|tel|about|#)/i.test(href)) return false;
    e.preventDefault();
    e.stopPropagation();
    openTab(href);
    return true;
  }
  window.addEventListener('click', function(e){
    var a = e.target && e.target.closest ? e.target.closest('a[href],area[href]') : null;
    if (a && !interceptNewTab(e, a)) fixEl(a);
  }, true);
  window.addEventListener('auxclick', function(e){
    if (e.button !== 1) return;
    var a = e.target && e.target.closest ? e.target.closest('a[href],area[href]') : null;
    interceptNewTab(e, a);
  }, true);
  window.addEventListener('submit', function(e){
    if (!e.target) return;
    fixEl(e.target);
    var t = (e.target.getAttribute && e.target.getAttribute('target') || '').toLowerCase();
    if (t === '_blank' || t === '_top' || t === '_parent') {
      try { e.target.setAttribute('target', '_self'); } catch (x) {}
    }
  }, true);

  // ---- messages between frames ----
  var opm = window.postMessage;
  window.postMessage = function(msg, t, x){
    if (typeof t === 'string' && t !== '*' && t !== '/') t = '*';
    else if (t && typeof t === 'object' && t.targetOrigin) t.targetOrigin = '*';
    return opm.call(window, msg, t, x);
  };
  try {
    var md = Object.getOwnPropertyDescriptor(MessageEvent.prototype, 'origin');
    if (md && md.get) Object.defineProperty(MessageEvent.prototype, 'origin', { configurable: true,
      get: function(){
        var o = md.get.call(this);
        if (o !== location.origin) return o;
        try { var s = this.source; if (s && s.__pxO) return s.__pxO; } catch (e) {}
        return ORIGIN;
      }
    });
  } catch (e) {}

  // ---- history + reporting back to the browser window ----
  function notify(){
    try { parent.postMessage({ __px: 1, url: real(), title: document.title }, location.origin); } catch (e) {}
  }
  // Tell the browser window a new page is on its way so it can show progress.
  try { parent.postMessage({ __px: 1, url: real(), title: document.title }, location.origin); } catch (e) {}
  var last = real() + '|' + document.title;
  setInterval(function(){ var k = real() + '|' + document.title; if (k !== last) { last = k; notify(); } }, 1000);
  try {
    // Background helpers can't run inside the proxy. Let the browser window
    // explain that instead of the page waiting forever without a word.
    // A site's background helper may run, but only inside that site's own
    // proxied folder: the browser limits its reach to that path.
    var SWC = navigator.serviceWorker;
    if (SWC) {
      var oreg = SWC.register.bind(SWC);
      SWC.register = function(u, o){
        var opts = {}; for (var k in (o || {})) opts[k] = o[k];
        var su = wrap(new URL(String(u), real()).href);
        // Always force scope into this site's own proxied prefix so the helper
        // cannot control anything outside this origin's folder. Never send
        // Service-Worker-Allowed; the path itself limits the worker.
        var siteRoot = P + encOrigin + '/';
        if (opts.scope != null) {
          try {
            var sc = wrap(new URL(String(opts.scope), real()).href);
            // Keep only if still under this site's prefix; otherwise clamp.
            opts.scope = (typeof sc === 'string' && sc.indexOf(siteRoot) === 0) ? sc : siteRoot;
          } catch (e) { opts.scope = siteRoot; }
        } else {
          opts.scope = siteRoot;
        }
        return oreg(su, opts).catch(function(err){
          try { top.postMessage({ __px: 1, sw: 1 }, location.origin); } catch (e) {}
          throw err;
        });
      };
    }
  } catch (e) {}
})();

// Prepended to worker scripts (they run without the page helper above).
export const WORKER_SHIM = `(function(){
  if (self.__pxW) return; self.__pxW = 1;
  var P = '/api/public/view/', lp = self.location.pathname;
  if (lp.indexOf(P) !== 0) return;
  var m = lp.slice(P.length), i = m.indexOf('/'), e = i < 0 ? m : m.slice(0, i);
  function dec(s){ s = s.replace(/-/g,'+').replace(/_/g,'/'); while (s.length % 4) s += '='; return atob(s); }
  function enc(s){ return btoa(s).replace(/\\+/g,'-').replace(/\\//g,'_').replace(/=+$/,''); }
  var O; try { O = dec(e); } catch (x) { return; }
  var REAL = O + (i < 0 ? '/' : m.slice(i)) + self.location.search;
  var ME = self.location.origin;
  function wrap(u){
    try {
      if (u == null) return u;
      var s = String(u);
      if (!s || /^(data|blob|javascript):/i.test(s)) return u;
      if (s.indexOf(P) === 0 || s.indexOf(ME + P) === 0) return u;
      var a = new URL(s, REAL);
      if (a.protocol !== 'http:' && a.protocol !== 'https:') return u;
      if (a.origin === ME) a = new URL(a.pathname + a.search + a.hash, O);
      return P + enc(a.origin) + a.pathname + a.search + a.hash;
    } catch (e) { return u; }
  }
  var of = self.fetch;
  if (of) self.fetch = function(i, n){
    try {
      if (typeof i === 'string') i = wrap(i);
      else if (i && typeof i.url === 'string') i = new Request(wrap(i.url), i);
    } catch (e) {}
    return of.call(self, i, n);
  };
  if (self.XMLHttpRequest) { var ox = XMLHttpRequest.prototype.open;
    XMLHttpRequest.prototype.open = function(){ arguments[1] = wrap(arguments[1]); return ox.apply(this, arguments); }; }
  if (self.importScripts) { var oi = self.importScripts.bind(self);
    self.importScripts = function(){ for (var i = 0; i < arguments.length; i++) arguments[i] = wrap(arguments[i]); return oi.apply(self, arguments); }; }
})();

export function clientScript(cookiePrefix = "__PXCP__") {
  return `<script data-px="1">${SOURCE.replace("__PXCP__", cookiePrefix.replace(/[^\w]/g, ""))}</script>`;
}
