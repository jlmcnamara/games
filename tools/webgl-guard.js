/* Arcade WebGL guard v1. Source: tools/webgl-guard.js, inlined by tools/apply-webgl-guard.mjs. Edit there, not here. */
(function () {
  'use strict';
  if (window.__arcadeGL) return;
  var me = document.currentScript, optional = !!(me && me.hasAttribute('data-optional'));
  var home = (me && me.getAttribute('data-home')) || '../';
  var proto = HTMLCanvasElement.prototype, native = proto.getContext;
  var byCanvas = new WeakMap(), live = [], reasons = [];
  var S = window.__arcadeGL = { version: 1, ok: 0, failed: 0, released: 0, last: null, reasons: reasons, panel: null };

  /* Phones report 2.6 to 3.5. Two is the most any game here should render at. */
  try {
    var d = Object.getOwnPropertyDescriptor(window, 'devicePixelRatio');
    if (d && d.get) Object.defineProperty(window, 'devicePixelRatio', {
      configurable: true, enumerable: true,
      get: function () { return Math.min(2, d.get.call(window) || 1); }, set: d.set
    });
  } catch (_) {}

  function ref(o) { return window.WeakRef ? new WeakRef(o) : { deref: function () { return o; } }; }
  function each(fn) {
    live = live.filter(function (r) { return r.deref(); });
    live.forEach(function (r) { var c = r.deref(); if (c) fn(c); });
  }
  function healthy() {
    var yes = false;
    each(function (c) { if (c.canvas && c.canvas.isConnected && !c.isContextLost()) yes = true; });
    return yes;
  }
  function lose(c) {
    try {
      if (c.isContextLost()) return false;
      var x = c.getExtension('WEBGL_lose_context');
      if (x) { x.loseContext(); return true; }
    } catch (_) {}
    return false;
  }
  function note(m) { m = String(m || '').slice(0, 200); if (m && reasons.indexOf(m) < 0 && reasons.length < 6) reasons.push(m); }

  /* Same canvas every time: a null getContext leaves the canvas free to try again,
     so nothing holding a reference to it breaks. A webgl2 request never gets a
     WebGL 1 context, because current three.js cannot use one. Engines that support
     WebGL 1 ask for it themselves and get the same retries. */
  function plans(type, a) {
    a = a || {};
    var first = Object.assign({}, a, { failIfMajorPerformanceCaveat: false });
    var safe = Object.assign({}, a, { antialias: false, powerPreference: 'default', failIfMajorPerformanceCaveat: false, preserveDrawingBuffer: false });
    var opaque = Object.assign({}, safe, { alpha: false });
    var bare = { alpha: false, antialias: false, powerPreference: 'default', failIfMajorPerformanceCaveat: false, preserveDrawingBuffer: false };
    var list = [[type, first, 'requested'], [type, safe, 'safe'], [type, opaque, 'safe-opaque'], [type, bare, 'bare']];
    if (type === 'webgl') list.push(['experimental-webgl', bare, 'experimental']);
    return list;
  }

  proto.getContext = function (type, attrs) {
    var t = String(type).toLowerCase();
    if (t !== 'webgl2' && t !== 'webgl' && t !== 'experimental-webgl') return native.apply(this, arguments);
    /* Asking again returns the first context, as browsers do, even if a game probes before its engine starts. */
    var had = byCanvas.get(this);
    if (had) return (t === 'webgl2') === (had.kind === 'webgl2') ? had.ctx : native.apply(this, arguments);
    var canvas = this, list = plans(t, attrs), ctx = null;
    function why(e) { note(e.statusMessage); }
    canvas.addEventListener('webglcontextcreationerror', why);
    for (var i = 0; i < list.length && !ctx; i++) {
      try { ctx = native.call(canvas, list[i][0], list[i][1]); } catch (e) { note(e && e.message); }
      if (ctx) S.last = { type: list[i][0], plan: list[i][2] };
    }
    canvas.removeEventListener('webglcontextcreationerror', why);
    if (ctx) {
      S.ok++;
      byCanvas.set(canvas, { ctx: ctx, kind: t });
      live.push(ref(ctx));
      canvas.addEventListener('webglcontextlost', onLost);
      canvas.addEventListener('webglcontextrestored', onRestored);
      return ctx;
    }
    S.failed++;
    S.last = { type: t, plan: null };
    var before = S.ok;
    if (!optional) setTimeout(function () { if (S.ok === before && !healthy()) panel('start'); }, 500);
    return null;
  };

  /* An engine that throws after every try has failed is expected: show the panel, not a crash. */
  function isGLError(v) {
    return S.failed > 0 && /creating WebGL ?2? ?context|WebGL ?2? (is )?(unavailable|not supported|not available)|could not create a WebGL/i.test(String((v && v.message) || v || ''));
  }
  window.addEventListener('error', function (e) {
    if (!isGLError(e.error || e.message)) return;
    e.preventDefault(); e.stopImmediatePropagation(); panel('start');
  }, true);
  window.addEventListener('unhandledrejection', function (e) {
    if (!isGLError(e.reason)) return;
    e.preventDefault(); e.stopImmediatePropagation(); panel('start');
  }, true);

  /* Leaving the page: hand the graphics memory back at once. Switching apps or
     tabs does not fire pagehide, so a paused game keeps its picture. */
  var leaving = false;
  window.addEventListener('pagehide', function () {
    leaving = true;
    each(function (c) { if (lose(c)) S.released++; });
  });
  window.addEventListener('pageshow', function (e) {
    if (!e.persisted) return;
    var dead = S.released > 0;
    each(function (c) { if (c.isContextLost()) dead = true; });
    /* A reloaded page is never "persisted", so this cannot loop. */
    if (dead) location.reload(); else leaving = false;
  });

  function onLost(e) {
    e.preventDefault();
    if (leaving) return;
    var canvas = e.target;
    (function check(tries) {
      setTimeout(function () {
        var c = byCanvas.get(canvas);
        if (leaving || !canvas.isConnected || !c || !c.ctx.isContextLost()) return;
        if (document.hidden && tries < 200) return check(tries + 1);
        if (!healthy() && !optional) panel('lost');
      }, 4000);
    })(0);
  }
  function onRestored() { if (S.panel && S.panel.kind === 'lost') closePanel(); }

  /* Chrome can refuse 3D for a few seconds after its graphics process restarts.
     Test a spare canvas, and reload once it works. At most two automatic reloads
     in two minutes; after that only the button reloads. */
  function mayReload() {
    try {
      var now = Date.now(), log = JSON.parse(sessionStorage.getItem('arcade_gl_reloads') || '[]').filter(function (t) { return now - t < 120000; });
      if (log.length >= 2) return false;
      log.push(now); sessionStorage.setItem('arcade_gl_reloads', JSON.stringify(log));
      return true;
    } catch (_) { return false; }
  }
  function probe(type) {
    try {
      var c = native.call(document.createElement('canvas'), type, { antialias: false, powerPreference: 'default' });
      if (!c) return false;
      lose(c); return true;
    } catch (_) { return false; }
  }
  function closePanel() { if (S.panel) { clearInterval(S.panel.pad); S.panel.el.remove(); S.panel = null; } }
  function panel(kind) {
    if (S.panel || leaving) return;
    if (!document.body) { document.addEventListener('DOMContentLoaded', function () { panel(kind); }, { once: true }); return; }
    var two = probe('webgl2'), one = two || probe('webgl');
    var el = document.createElement('div');
    el.id = 'arcade-gl-panel';
    el.setAttribute('role', 'alertdialog');
    el.setAttribute('aria-label', '3D graphics problem');
    el.style.cssText = 'position:fixed;inset:0;z-index:2147483647;display:flex;align-items:center;justify-content:center;overflow:auto;padding:20px;box-sizing:border-box;background:#10141f;color:#fff;font:17px/1.45 system-ui,sans-serif;text-align:center;pointer-events:auto;touch-action:manipulation';
    var box = document.createElement('div');
    box.style.cssText = 'max-width:460px';
    function add(tag, text, css) { var n = document.createElement(tag); n.textContent = text; n.style.cssText = css; box.appendChild(n); return n; }
    add('h2', kind === 'lost' ? 'The 3D picture stopped' : '3D could not start', 'margin:0 0 10px;font-size:24px;color:#fff');
    add('p', (kind === 'lost' ? 'The browser shut off 3D graphics for this game.' : one && !two ? 'This browser has only the older WebGL 1 turned on, and this game needs WebGL 2.' : 'The browser refused to open 3D graphics, even at the simplest settings.') +
      ' Close Chrome fully (swipe it away in recent apps), open it again, then come back to the game.', 'margin:0 0 18px;color:#fff');
    var btn = 'display:inline-block;min-width:130px;min-height:48px;margin:6px;padding:12px 18px;box-sizing:border-box;border:0;border-radius:10px;font:600 17px/1.4 system-ui,sans-serif;text-decoration:none;cursor:pointer;';
    var retry = add('button', 'Retry', btn + 'background:#ffd166;color:#10141f');
    retry.type = 'button';
    retry.onclick = function () { location.reload(); };
    var back = add('a', 'Arcade', btn + 'background:#2b3550;color:#fff');
    back.href = home;
    var ver = (/Chrom(?:e|ium)\/[\d.]+|Firefox\/[\d.]+|Version\/[\d.]+/.exec(navigator.userAgent) || ['browser?'])[0];
    add('p', 'Details: ' + kind + ', WebGL2 ' + (two ? 'yes' : 'no') + ', WebGL1 ' + (one ? 'yes' : 'no') + ', ' + ver + '. ' + (reasons.join(' | ') || 'No reason given by the browser.'), 'margin:18px 0 0;font-size:12px;color:#b9c2d8;overflow-wrap:anywhere');
    el.appendChild(box);
    document.body.appendChild(el);
    try { retry.focus({ preventScroll: true }); } catch (_) {}
    var armed = false, my = S.panel = { el: el, kind: kind, pad: 0 };
    my.pad = setInterval(function () {
      var down = false;
      try { [].forEach.call(navigator.getGamepads(), function (p) { if (p && p.buttons[0] && p.buttons[0].pressed) down = true; }); } catch (_) {}
      if (!down) armed = true; else if (armed) { armed = false; retry.click(); }
    }, 120);
    [1500, 4000, 9000].forEach(function (ms) {
      setTimeout(function () { if (S.panel === my && !leaving && !document.hidden && probe('webgl2') && mayReload()) location.reload(); }, ms);
    });
  }
})();
