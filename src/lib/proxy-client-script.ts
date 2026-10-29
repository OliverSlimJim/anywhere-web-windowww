// Small script injected into every proxied HTML page. It keeps scripted
// requests, navigation and history flowing through the proxy and tells the
// browser window around it which page it is showing.
const SOURCE = `(function(){
  if (window.__px) return; window.__px = 1;
  var P = '/api/public/p/';
  if (location.pathname.indexOf(P) !== 0) return;
  var m = location.pathname.slice(P.length);
  var slash = m.indexOf('/');
  var encOrigin = slash < 0 ? m : m.slice(0, slash);
  function dec(s){ s = s.replace(/-/g,'+').replace(/_/g,'/'); while (s.length % 4) s += '='; return atob(s); }
  function enc(s){ return btoa(s).replace(/\\+/g,'-').replace(/\\//g,'_').replace(/=+$/,''); }
  var ORIGIN; try { ORIGIN = dec(encOrigin); } catch (e) { return; }
  function real(){ return ORIGIN + (slash < 0 ? '/' : m.slice(slash)) + location.search + location.hash; }
  function wrap(u){
    try {
      if (u == null) return u;
      var s = String(u);
      if (!s || s.charAt(0) === '#' || /^(data|blob|javascript|mailto|tel|about):/i.test(s)) return u;
      if (s.indexOf(P) === 0 || s.indexOf(location.origin + P) === 0) return u;
      var a = new URL(s, real());
      if (a.protocol !== 'http:' && a.protocol !== 'https:') return u;
      if (a.origin === location.origin) a = new URL(a.pathname + a.search + a.hash, ORIGIN);
      return P + enc(a.origin) + a.pathname + a.search + a.hash;
    } catch (e) { return u; }
  }
  var of = window.fetch;
  if (of) window.fetch = function(i, o){
    try {
      if (typeof i === 'string' || (window.URL && i instanceof URL)) i = wrap(i);
      else if (i && i.url) i = new Request(wrap(i.url), i);
    } catch (e) {}
    return of.call(this, i, o);
  };
  var ox = XMLHttpRequest.prototype.open;
  XMLHttpRequest.prototype.open = function(){ arguments[1] = wrap(arguments[1]); return ox.apply(this, arguments); };
  var oo = window.open;
  window.open = function(u, t, f){ return oo.call(window, u ? wrap(u) : u, '_self', f); };
  var sa = Element.prototype.setAttribute;
  Element.prototype.setAttribute = function(n, v){
    var l = String(n).toLowerCase();
    if (l === 'src' || l === 'href' || l === 'action' || l === 'poster') v = wrap(v);
    return sa.call(this, n, v);
  };
  [[HTMLImageElement,'src'],[HTMLScriptElement,'src'],[HTMLIFrameElement,'src'],[HTMLMediaElement,'src'],
   [HTMLSourceElement,'src'],[HTMLLinkElement,'href'],[HTMLAnchorElement,'href'],[HTMLFormElement,'action']]
  .forEach(function(p){
    try {
      var d = Object.getOwnPropertyDescriptor(p[0].prototype, p[1]);
      if (!d || !d.set) return;
      Object.defineProperty(p[0].prototype, p[1], {
        get: d.get, enumerable: d.enumerable, configurable: true,
        set: function(v){ d.set.call(this, wrap(v)); }
      });
    } catch (e) {}
  });
  function notify(){
    try { parent.postMessage({ __px: 1, url: real(), title: document.title }, location.origin); } catch (e) {}
  }
  ['pushState','replaceState'].forEach(function(k){
    var o = history[k];
    history[k] = function(s, t, u){
      if (u != null) u = wrap(u);
      var r = o.call(this, s, t, u);
      setTimeout(notify, 0);
      return r;
    };
  });
  addEventListener('load', notify);
  addEventListener('popstate', notify);
  addEventListener('hashchange', notify);
  var last = '';
  setInterval(function(){ var k = real() + '|' + document.title; if (k !== last) { last = k; notify(); } }, 1200);
  try {
    if (navigator.serviceWorker) navigator.serviceWorker.register = function(){ return Promise.reject(new Error('disabled')); };
  } catch (e) {}
})();`;

export const CLIENT_SCRIPT = `<script>${SOURCE}</script>`;
