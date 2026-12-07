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
  function unwrapNestedProxy(input){
    var original = String(input), current;
    try { current = new URL(original); } catch (e) { return original; }
    var changed = false;
    for (var depth = 0; depth < 5; depth++) {
      var host = current.hostname.toLowerCase();
      if (host !== 'denisonisd.org' && host.slice(-15) !== '.denisonisd.org') break;
      var path = current.pathname.toLowerCase(), target = null;
      if (path === '/algebra.html') target = current.searchParams.get('url');
      else if (path === '/embed.html') {
        var fragment = current.hash.slice(1);
        target = fragment.indexOf('url=') === 0 ? new URLSearchParams(fragment).get('url') : (fragment || null);
      } else break;
      if (!target) break;
      target = target.trim();
      if (target.indexOf('http://') !== 0 && target.indexOf('https://') !== 0) {
        try { target = decodeURIComponent(target); } catch (e) {}
      }
      try {
        var next = new URL(target, current.href);
        if (next.protocol !== 'http:' && next.protocol !== 'https:') break;
        current = next; changed = true;
      } catch (e) { break; }
    }
    return changed ? current.href : original;
  }
  function wrap(u){
    try {
      if (u == null) return u;
      var s = String(u);
      if (!s || s.charAt(0) === '#' || /^(data|blob|javascript|mailto|tel|about|sms):/i.test(s)) return u;
      if (s.indexOf(P) === 0 || s.indexOf(location.origin + P) === 0) return u;
      var a = new URL(s, real());
      var unwrapped = unwrapNestedProxy(a.href);
      if (unwrapped !== a.href) a = new URL(unwrapped);
      if (a.protocol !== 'http:' && a.protocol !== 'https:') return u;
      if (a.origin === location.origin) a = new URL(a.pathname + a.search + a.hash, ORIGIN);
      return P + enc(a.origin) + a.pathname + a.search + a.hash;
    } catch (e) { return u; }
  }
  // If the nested launcher is opened directly, redirect before its page scripts
  // get a chance to mount another proxy frame.
  var initialReal = real();
  var initialTarget = unwrapNestedProxy(initialReal);
  if (initialTarget !== initialReal) {
    location.replace(wrap(initialTarget));
    return;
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
  try { Object.defineProperty(window, '__pxT', { configurable: false, get: function(){ return TOP.L; }, set: function(v){ TOP.nav(v); } }); } catch (e) {}
  try { Object.defineProperty(document, 'URL', { configurable: true, get: real }); } catch (e) {}
  try { Object.defineProperty(document, 'documentURI', { configurable: true, get: real }); } catch (e) {}
  try { Object.defineProperty(window, 'origin', { configurable: true, get: function(){ return ORIGIN; } }); } catch (e) {}
  // Routers resolve links against document.baseURI and compare origins.
  try {
    var bd = Object.getOwnPropertyDescriptor(Node.prototype, 'baseURI');
    if (bd && bd.get) Object.defineProperty(Node.prototype, 'baseURI', { configurable: true,
      get: function(){ return unwrap(bd.get.call(this)); } });
  } catch (e) {}
  try {
    var rd = Object.getOwnPropertyDescriptor(Document.prototype, 'referrer');
    if (rd && rd.get) Object.defineProperty(document, 'referrer', { configurable: true,
      get: function(){
        var r = unwrap(rd.get.call(document)) || '';
        // The browser window itself is not a page the site should know about.
        try { if (new URL(r).origin === location.origin) return ''; } catch (e) {}
        return r;
      } });
  } catch (e) {}
  [[Response.prototype, 'url'], [XMLHttpRequest.prototype, 'responseURL']].forEach(function(p){
    try {
      var d = Object.getOwnPropertyDescriptor(p[0], p[1]);
      if (d && d.get) Object.defineProperty(p[0], p[1], { configurable: true, enumerable: d.enumerable,
        get: function(){ return unwrap(d.get.call(this)); } });
    } catch (e) {}
  });

  // ---- requests made by scripts ----
  // Also applied to blank frames the page creates: some sites borrow a clean
  // fetch from one, which would otherwise skip the proxy.
  // Services that only accept requests from the visitor's own connection and
  // allow this site via CORS: call them directly instead of through the proxy.
  var DIRECT_HOSTS = ['blooket.schoolcheats.net'];
  function direct(i){
    try {
      var s = typeof i === 'string' ? i : (i && i.url) ? i.url : String(i);
      if (s.indexOf('http://') !== 0 && s.indexOf('https://') !== 0) return false;
      return DIRECT_HOSTS.indexOf(new URL(s).hostname) >= 0;
    } catch (e) { return false; }
  }
  var lastDirectError = 0;
  function directError(input, detail){
    // The third-party Blooket helper leaves its own status on "Fetching token"
    // when a request rejects. Surface the service failure in the outer browser.
    var now = Date.now(); if (now - lastDirectError < 5000) return; lastDirectError = now;
    try { top.postMessage({ __px: 1, siteError: "Blooket's helper service could not complete the request (" + detail + "). The page may stay on ‘Fetching token’ until that service responds." }, location.origin); } catch (e) {}
  }
  function directAddress(input){
    try { return typeof input === 'string' ? input : input && input.url ? input.url : String(input); } catch (e) { return ''; }
  }
  function patchNet(W){
    try {
      if (!W || W.__pxN) return; W.__pxN = 1;
      var of = W.fetch;
      if (of) W.fetch = function(i, o){
        try {
          if (direct(i)) return of.call(W, i, o).then(function(response){
            if (!response.ok) directError(i, 'HTTP ' + response.status);
            return response;
          }, function(error){ directError(i, 'connection failed'); throw error; });
          if (typeof i === 'string' || (W.URL && i instanceof W.URL)) i = wrap(i);
          else if (i && i.url) i = new W.Request(wrap(i.url), i);
        } catch (e) {}
        return of.call(W, i, o);
      };
      var ox = W.XMLHttpRequest && W.XMLHttpRequest.prototype.open;
      if (ox) W.XMLHttpRequest.prototype.open = function(){
        if (direct(arguments[1])) {
          var request = this, address = directAddress(arguments[1]);
          this.addEventListener('load', function(){ if (request.status >= 400) directError(address, 'HTTP ' + request.status); });
          this.addEventListener('error', function(){ directError(address, 'connection failed'); });
        } else arguments[1] = wrap(arguments[1]);
        return ox.apply(this, arguments);
      };
      var sb = W.navigator.sendBeacon;
      if (sb) W.navigator.sendBeacon = function(u, d){ return sb.call(W.navigator, wrap(u), d); };
    } catch (e) {}
  }
  patchNet(window);
  function adopt(w){
    try { if (w && !w.__px && w !== window) { defLoc(w); patchNet(w); } } catch (e) {}
  }
  ['Worker','SharedWorker','EventSource'].forEach(function(n){
    var O = window[n]; if (!O) return;
    var W = function(u, o){ return new O(wrap(u), o); };
    W.prototype = O.prototype;
    try { window[n] = W; } catch (e) {}
  });
  // Pop-ups open in a new Slipstream tab in the background instead of
  // replacing this page (free movie sites open an ad on the first click).
  var lastOpen = 0;
  function openTab(u){
    try {
      var s = String(u == null ? '' : u);
      if (!s || /^(about|javascript):/i.test(s)) return false;
      var href = new URL(unwrap(s), real()).href;
      if (!/^https?:/i.test(href)) return false;
      var ua = navigator.userActivation;
      if (ua && !ua.isActive) return false;
      var now = Date.now(); if (now - lastOpen < 800) return false; lastOpen = now;
      top.postMessage({ __px: 1, open: href }, location.origin);
      return true;
    } catch (e) { return false; }
  }
  window.open = function(u){
    var sent = openTab(u);
    var stub = { closed: false, opener: window, name: '', document: null,
      close: function(){ stub.closed = true; }, focus: function(){}, blur: function(){}, postMessage: function(){} };
    stub.location = { assign: function(v){ if (!sent) sent = openTab(v); }, replace: function(v){ if (!sent) sent = openTab(v); }, reload: function(){} };
    Object.defineProperty(stub.location, 'href', { get: function(){ return 'about:blank'; }, set: function(v){ if (!sent) sent = openTab(v); } });
    Object.defineProperty(stub, '__pxLoc', { get: function(){ return stub.location; }, set: function(v){ if (!sent) sent = openTab(v); } });
    return stub;
  };

  // ---- nested embed policy ----
  // Keep visible, ordinary site frames working, but refuse common ad-network
  // frames inside proxied pages. This is content filtering, not ad-blocker evasion.
  function isTubiPage(){
    try {
      var h = new URL(ORIGIN).hostname.toLowerCase();
      return h === 'tubitv.com' || h.slice(-11) === '.tubitv.com' ||
        h === 'tubi.tv' || h.slice(-8) === '.tubi.tv';
    } catch (e) { return false; }
  }
  function blockedEmbedTarget(el, value){
    // Tubi relies on embedded playback/ad-supported components. Don't apply
    // Deka's extra frame filter there; the user's browser blocker still applies.
    if (isTubiPage()) return false;
    if (!el || !/^(IFRAME|FRAME|EMBED|OBJECT)$/.test(el.tagName || '')) return false;
    try {
      var raw = unwrap(String(value || el.getAttribute('src') || el.getAttribute('data') || ''));
      var u = new URL(raw, real());
      if (u.protocol !== 'http:' && u.protocol !== 'https:') return false;
      var h = u.hostname.toLowerCase().replace(/^www\./, '');
      return /(^|\\.)(doubleclick\\.net|googlesyndication\\.com|googleadservices\\.com|adnxs\\.com|taboola\\.com|outbrain\\.com|popads\\.net|popcash\\.net|exoclick\\.com|adsterra\\.com|trafficjunky\\.net)$/.test(h) || /^adservice\\.google\\.[a-z.]+$/.test(h);
    } catch (e) { return false; }
  }
  function blankBlockedEmbed(el){
    if (!blockedEmbedTarget(el)) return false;
    try {
      if (el.tagName === 'OBJECT') el.removeAttribute('data');
      else el.setAttribute('src', 'about:blank');
      el.setAttribute('data-deka-embed-blocked', '1');
    } catch (e) {}
    return true;
  }

  // ---- attributes set by scripts ----
  var sa = Element.prototype.setAttribute;
  Element.prototype.setAttribute = function(n, v){
    var l = String(n).toLowerCase();
    if (l === 'src' && blockedEmbedTarget(this, v)) {
      v = 'about:blank';
      try { sa.call(this, 'data-deka-embed-blocked', '1'); } catch (e) {}
    }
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
        get: function(){ return unwrap(d.get.call(this)); },
        set: function(v){ d.set.call(this, wrap(v)); }
      });
    } catch (e) {}
  });
  // Link parts (a.pathname, a.host ...) should describe the real address too.
  [HTMLAnchorElement, HTMLAreaElement].forEach(function(C){
    ['origin','protocol','host','hostname','port','pathname','search','hash'].forEach(function(k){
      try {
        var d = Object.getOwnPropertyDescriptor(C.prototype, k);
        if (!d || !d.get) return;
        Object.defineProperty(C.prototype, k, { configurable: true, enumerable: d.enumerable,
          get: function(){
            if (this.getAttribute('href') == null) return d.get.call(this);
            try { return new URL(this.href)[k]; } catch (e) { return d.get.call(this); }
          },
          set: d.set ? function(v){
            try { var u = new URL(this.href); u[k] = v; this.href = u.href; } catch (e) { d.set.call(this, v); }
          } : undefined
        });
      } catch (e) {}
    });
  });

  // ---- live connections (chat, games, streaming) ----
  var OWS = window.WebSocket;
  if (OWS) {
    var WS = function(u, pr){
      var s = String(u);
      try {
        var a = new URL(s, real().replace(/^http/, 'ws'));
        if (a.protocol === 'ws:' || a.protocol === 'wss:') {
          if (a.host === location.host) a = new URL(a.pathname + a.search, ORIGIN.replace(/^http/, 'ws'));
          s = (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + P + enc(a.protocol + '//' + a.host) + a.pathname + a.search;
        }
      } catch (e) {}
      return pr === undefined ? new OWS(s) : new OWS(s, pr);
    };
    WS.prototype = OWS.prototype;
    ['CONNECTING','OPEN','CLOSING','CLOSED'].forEach(function(k){ WS[k] = OWS[k]; });
    try {
      var wd = Object.getOwnPropertyDescriptor(OWS.prototype, 'url');
      if (wd && wd.get) Object.defineProperty(OWS.prototype, 'url', { configurable: true,
        get: function(){ var r = unwrap(String(wd.get.call(this)).replace(/^ws/, 'http')); return String(r).replace(/^http/, 'ws'); } });
    } catch (e) {}
    try { window.WebSocket = WS; } catch (e) {}
  }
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
    if (blankBlockedEmbed(el)) return;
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

  // Route explicit download links through the outer browser. Saving a Blob there
  // works even when the upstream server didn't label the response as an attachment.
  window.addEventListener('click', function(e){
    var a = e.target && e.target.closest ? e.target.closest('a[href],area[href]') : null;
    if (a) {
      fixEl(a);
      if (a.hasAttribute('download')) {
        var dl = unwrap(a.href);
        if (/^https?:/i.test(dl)) {
          e.preventDefault();
          e.stopPropagation();
          parent.postMessage({ __px: 1, download: dl, name: a.getAttribute('download') || '' }, location.origin);
          return;
        }
      }
    }
  }, true);
  window.addEventListener('submit', function(e){ if (e.target) fixEl(e.target); }, true);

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
  addEventListener('pagehide', function(){ try { parent.postMessage({ __px: 1, loading: 1 }, location.origin); } catch (e) {} });
  ['pushState','replaceState'].forEach(function(k){
    var o = history[k];
    history[k] = function(s, t, u){
      if (u != null) u = wrap(u);
      var r = o.call(this, s, t, u);
      setTimeout(notify, 0);
      return r;
    };
  });
  // Some sites (Bing) keep results hidden until they see the mouse move.
  addEventListener('DOMContentLoaded', function(){
    try {
      document.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, clientX: 10, clientY: 10 }));
      if (/(^|\.)bing\.com$/.test(new URL(ORIGIN).hostname)) {
        var st = document.createElement('style');
        st.textContent = '#b_content,#b_results{visibility:visible!important;opacity:1!important}';
        document.head && document.head.appendChild(st);
      }
    } catch (e) {}
  });
  addEventListener('DOMContentLoaded', notify);
  addEventListener('load', notify);
  addEventListener('popstate', notify);
  addEventListener('hashchange', notify);
  var last = '';
  setInterval(function(){ var k = real() + '|' + document.title; if (k !== last) { last = k; notify(); } }, 1000);
  try {
    // Service-worker scripts must not redirect. Resolve script and scope
    // directly to this site's proxy endpoint before calling the native API.
    var SWC = navigator.serviceWorker;
    var SWP = window.ServiceWorkerContainer && window.ServiceWorkerContainer.prototype;
    if (SWC && SWP && typeof SWP.register === 'function' && !SWP.register.__pxWrapped) {
      var oreg = SWP.register;
      var patchedRegister = function(u, o){
        var opts = {}; for (var k in (o || {})) opts[k] = o[k];
        var su = wrap(new URL(String(u), real()).href);
        if (opts.scope != null) opts.scope = wrap(new URL(String(opts.scope), real()).href);
        return oreg.call(this, su, opts).catch(function(err){
          try { top.postMessage({ __px: 1, sw: 1 }, location.origin); } catch (e) {}
          throw err;
        });
      };
      patchedRegister.__pxWrapped = true;
      SWP.register = patchedRegister;
    }
  } catch (e) {}
})();`;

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
  function unwrap(u){
    try { var s = String(u), x = s.indexOf(P); if (x < 0 || (x > 0 && s.slice(0, x) !== ME)) return s;
      var r = s.slice(x + P.length), j = r.indexOf('/'), q = r.indexOf('?');
      var en = r.slice(0, j < 0 ? (q < 0 ? r.length : q) : j);
      return dec(en) + (j < 0 ? '/' + (q < 0 ? '' : r.slice(q)) : r.slice(j));
    } catch (x2) { return String(u); }
  }
  // Scripts inside the helper see the real site's address.
  var RL = new URL(REAL); try { Object.defineProperty(self, '__pxLoc', { configurable: true, get: function(){ return RL; } }); } catch (x) {}
  try { Object.defineProperty(self, 'location', { configurable: true, get: function(){ return RL; } }); } catch (x) {}
  if (self.FetchEvent) { var rd = Object.getOwnPropertyDescriptor(FetchEvent.prototype, 'request');
    if (rd && rd.get) Object.defineProperty(FetchEvent.prototype, 'request', { configurable: true, get: function(){
      var r = rd.get.call(this); if (this.__pxR) return this.__pxR;
      var real = unwrap(r.url); if (real === r.url) return r;
      var nr; try { nr = new Request(real, r.mode === 'navigate' ? { method: r.method, headers: r.headers, credentials: r.credentials, redirect: 'manual' } : r); } catch (x) { nr = r; }
      try { Object.defineProperty(nr, '__pxOrig', { value: r }); } catch (x) {}
      this.__pxR = nr; return nr;
    } }); }
  if (self.Clients) { var om = Clients.prototype.matchAll; if (om) Clients.prototype.matchAll = function(){
    return om.apply(this, arguments).then(function(list){ return list.map(function(c){
      try { Object.defineProperty(c, 'url', { value: unwrap(c.url) }); } catch (x) {} return c; }); }); }; }
  function wrap(u){
    try {
      var s = String(u);
      if (!s || /^(data|blob):/i.test(s) || s.indexOf(P) === 0 || s.indexOf(self.location.origin + P) === 0) return u;
      var a = new URL(s, REAL);
      if (a.protocol !== 'http:' && a.protocol !== 'https:') return u;
      if (a.hostname === 'blooket.schoolcheats.net') return u;
      if (a.origin === self.location.origin) a = new URL(a.pathname + a.search, O);
      return P + enc(a.origin) + a.pathname + a.search;
    } catch (x) { return u; }
  }
  var of = self.fetch;
  if (of) self.fetch = function(a, o){
    try { if (typeof a === 'string' || a instanceof URL) a = wrap(a);
      else if (a && a.url) { var w = wrap(a.url);
        try { a = new Request(w, a); } catch (x) { a = new Request(w, { method: a.method, headers: a.headers, credentials: 'include', redirect: 'manual' }); } } } catch (x) {}
    return of.call(self, a, o);
  };
  if (self.XMLHttpRequest) { var ox = XMLHttpRequest.prototype.open;
    XMLHttpRequest.prototype.open = function(){ arguments[1] = wrap(arguments[1]); return ox.apply(this, arguments); }; }
  if (self.importScripts) { var oi = self.importScripts;
    self.importScripts = function(){ return oi.apply(self, Array.prototype.map.call(arguments, wrap)); }; }
  var OWS = self.WebSocket;
  if (OWS) { var WS = function(u, pr){
      var s = String(u);
      try { var a = new URL(s, REAL.replace(/^http/, 'ws'));
        if (a.protocol === 'ws:' || a.protocol === 'wss:')
          s = (self.location.protocol === 'https:' ? 'wss://' : 'ws://') + self.location.host + P + enc(a.protocol + '//' + a.host) + a.pathname + a.search;
      } catch (x) {}
      return pr === undefined ? new OWS(s) : new OWS(s, pr);
    };
    WS.prototype = OWS.prototype; try { self.WebSocket = WS; } catch (x) {} }
})();`;

/** The helper script for one page. `cookiePrefix` keeps each website's cookies apart. */
export function clientScript(cookiePrefix: string): string {
  return `<script>${SOURCE.replace("__PXCP__", cookiePrefix.replace(/[^\w]/g, ""))}</script>`;
}
