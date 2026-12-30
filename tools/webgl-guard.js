/* Arcade WebGL guard v2. Source: tools/webgl-guard.js, inlined by tools/apply-webgl-guard.mjs. Edit there, not here. */
(function () {
  'use strict';
  if (window.__arcadeGL) return;
  var me = document.currentScript, optional = !!(me && me.hasAttribute('data-optional'));
  var home = (me && me.getAttribute('data-home')) || '../';
  var proto = HTMLCanvasElement.prototype, native = proto.getContext;
  var byCanvas = new WeakMap(), live = [], reasons = [], refused = false;

  /* Lite mode: on for Android. ?lite=1 or ?lite=0 in the address overrides it. */
  var ask = /[?&]lite=([01])(?:&|$)/.exec(location.search), uad = navigator.userAgentData;
  var lite = ask ? ask[1] === '1' : /Android/i.test(navigator.userAgent) || !!(uad && uad.platform === 'Android');
  var S = window.__arcadeGL = { version: 2, lite: lite, ok: 0, failed: 0, released: 0, probes: 0, lostAfter: null, last: null, reasons: reasons, panel: null };

  /* Phones report 2.6 to 3.5. Two is the most any game here should render at, and lite mode renders at one. */
  try {
    var d = Object.getOwnPropertyDescriptor(window, 'devicePixelRatio');
    if (d && d.get) Object.defineProperty(window, 'devicePixelRatio', {
      configurable: true, enumerable: true,
      get: function () { return Math.min(lite ? 1 : 2, d.get.call(window) || 1); }, set: d.set
    });
  } catch (_) {}

  function ref(o) { return window.WeakRef ? new WeakRef(o) : { deref: function () { return o; } }; }
  function each(fn) {
    live = live.filter(function (r) { return r.deref(); });
    live.forEach(function (r) { var c = r.deref(); if (c) fn(c); });
  }
  /* A working picture on the page. With any set, a working context anywhere, even off the page. */
  function healthy(any) {
    var yes = false;
    each(function (c) { if (c.canvas && (any || c.canvas.isConnected) && !c.isContextLost()) yes = true; });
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
  /* Chrome says this when it has stopped 3D for the whole site. Asking again only makes more work for the graphics process. */
  function why(e) { note(e.statusMessage); if (/caused context loss and was blocked|disabled by enterprise policy/i.test(e.statusMessage || '')) refused = true; }

  /* Same canvas every time: a null getContext leaves the canvas free to try again,
     so nothing holding a reference to it breaks. A webgl2 request never gets a
     WebGL 1 context, because current three.js cannot use one. Engines that support
     WebGL 1 ask for it themselves and get the same retries. */
  function plans(type, a) {
    a = a || {};
    var first = Object.assign({}, a, { failIfMajorPerformanceCaveat: false });
    if (lite) Object.assign(first, { antialias: false, powerPreference: 'default' });
    var safe = Object.assign({}, a, { antialias: false, powerPreference: 'default', failIfMajorPerformanceCaveat: false, preserveDrawingBuffer: false });
    var opaque = Object.assign({}, safe, { alpha: false });
    var bare = { alpha: false, antialias: false, powerPreference: 'default', failIfMajorPerformanceCaveat: false, preserveDrawingBuffer: false };
    if (lite) return [[type, first, 'lite'], [type, bare, 'bare']];
    var list = [[type, first, 'requested'], [type, safe, 'safe'], [type, opaque, 'safe-opaque'], [type, bare, 'bare']];
    if (type === 'webgl') list.push(['experimental-webgl', bare, 'experimental']);
    return list;
  }

  /* Lite mode also turns off smoothing in off-screen effect passes. Zero samples is
     a normal value in WebGL 2, and the copy step that follows works the same. */
  function noMultisample(ctx) {
    var ms = ctx.renderbufferStorageMultisample;
    if (ms) ctx.renderbufferStorageMultisample = function (target, samples, format, w, h) { return ms.call(this, target, 0, format, w, h); };
  }

  proto.getContext = function (type, attrs) {
    var t = String(type).toLowerCase();
    if (t !== 'webgl2' && t !== 'webgl' && t !== 'experimental-webgl') return native.apply(this, arguments);
    /* Asking again returns the first context, as browsers do, even if a game probes before its engine starts. */
    var had = byCanvas.get(this);
    if (had) return (t === 'webgl2') === (had.kind === 'webgl2') ? had.ctx : native.apply(this, arguments);
    var canvas = this, list = plans(t, attrs), ctx = null;
    refused = false;
    canvas.addEventListener('webglcontextcreationerror', why);
    for (var i = 0; i < list.length && !ctx && !refused; i++) {
      try { ctx = native.call(canvas, list[i][0], list[i][1]); } catch (e) { note(e && e.message); }
      if (ctx) S.last = { type: list[i][0], plan: list[i][2] };
    }
    canvas.removeEventListener('webglcontextcreationerror', why);
    if (ctx) {
      S.ok++;
      byCanvas.set(canvas, { ctx: ctx, kind: t, at: performance.now() });
      if (lite) noMultisample(ctx);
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
     tabs, or Chrome freezing the page, does not fire pagehide, so a paused game
     keeps its picture. Games never hear about this loss: some treat one as a
     graphics crash and reload themselves in a safer mode. */
  var leaving = false;
  window.addEventListener('webglcontextlost', function (e) {
    if (leaving) { e.preventDefault(); e.stopImmediatePropagation(); }
  }, true);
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
    var canvas = e.target, had = byCanvas.get(canvas);
    if (had) S.lostAfter = Math.round((performance.now() - had.at) / 1000);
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
     If a game could not START, test a spare canvas and reload once it works: one
     automatic reload in two minutes, then only the button reloads.
     After a LOSS there is no automatic reload. Chrome restores the picture itself
     when it can, and two real losses in two minutes make it refuse 3D to the whole
     site, so starting the same game again by itself could shut off every game. */
  function recentReloads() {
    try {
      var now = Date.now();
      return JSON.parse(sessionStorage.getItem('arcade_gl_reloads') || '[]').filter(function (t) { return now - t < 120000; });
    } catch (_) { return [0]; }
  }
  function autoReload() {
    var log = recentReloads();
    if (log.length) return;
    try { sessionStorage.setItem('arcade_gl_reloads', JSON.stringify([Date.now()])); } catch (_) { return; }
    location.reload();
  }
  /* Never runs beside a working context: a spare one could push the game's own out. */
  function probe(type) {
    if (healthy(true)) return true;
    var cv = document.createElement('canvas'), c = null;
    cv.width = cv.height = 1;
    cv.addEventListener('webglcontextcreationerror', why);
    S.probes++;
    try { c = native.call(cv, type, { alpha: false, antialias: false, depth: false, powerPreference: 'default' }); } catch (_) {}
    if (c) lose(c);
    return !!c;
  }

  /* While the panel covers the game, hold its animation loop the way a hidden tab
     does. The browser's own functions are swapped only while the panel is up. */
  var held = null;
  function hold() {
    if (held) return;
    var h = held = { raf: window.requestAnimationFrame, caf: window.cancelAnimationFrame, wait: [], n: 1e9 };
    window.requestAnimationFrame = function (cb) { h.wait.push({ id: ++h.n, cb: cb }); return h.n; };
    window.cancelAnimationFrame = function (id) { h.wait = h.wait.filter(function (w) { return w.id !== id; }); h.caf.call(window, id); };
  }
  function resume() {
    if (!held) return;
    var h = held; held = null;
    window.requestAnimationFrame = h.raf; window.cancelAnimationFrame = h.caf;
    h.wait.forEach(function (w) { h.raf.call(window, w.cb); });
  }

  function closePanel() { if (S.panel) { clearInterval(S.panel.pad); S.panel.el.remove(); S.panel = null; resume(); } }
  function panel(kind) {
    if (S.panel || leaving) return;
    if (!document.body) { document.addEventListener('DOMContentLoaded', function () { panel(kind); }, { once: true }); return; }
    hold();
    var two = probe('webgl2'), one = two || (kind === 'start' && !refused && probe('webgl'));
    var el = document.createElement('div');
    el.id = 'arcade-gl-panel';
    el.setAttribute('role', 'alertdialog');
    el.setAttribute('aria-label', '3D graphics problem');
    el.style.cssText = 'position:fixed;inset:0;z-index:2147483647;display:flex;overflow:auto;padding:16px;box-sizing:border-box;background:#10141f;color:#fff;font:17px/1.4 system-ui,sans-serif;text-align:center;pointer-events:auto;touch-action:manipulation';
    /* Games often cancel touches on the whole page, which would also cancel taps here. */
    ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'touchstart', 'touchmove', 'touchend', 'click', 'keydown', 'keyup'].forEach(function (t) {
      el.addEventListener(t, function (e) { e.stopPropagation(); });
    });
    /* Chrome exposes its brand, not its channel, so every Android player gets the choice, but only after a site block. */
    var android = uad && uad.platform ? uad.platform === 'Android' : /\bAndroid\b/i.test(navigator.userAgent);
    var reason = reasons.join(' | '), url = location.origin + location.pathname + location.search;
    var offer = kind === 'start' && refused && !two && android && window === window.top &&
      /caused context loss and was blocked/i.test(reason) && !/disabled by enterprise policy/i.test(reason) &&
      location.origin === 'https://jlmcnamara.github.io' && location.pathname.indexOf('/games/') === 0;
    var box = document.createElement('div');
    box.style.cssText = 'margin:auto;width:100%;max-width:680px';
    function add(tag, text, css, parent) { var n = document.createElement(tag); n.textContent = text; n.style.cssText = css; (parent || box).appendChild(n); return n; }
    add('h2', kind === 'lost' ? 'The 3D picture stopped' : '3D could not start', 'margin:0 0 8px;font-size:24px;line-height:1.25;color:#fff');
    add('p', refused ? 'The browser has paused 3D for this whole site after repeated graphics failures. Close the game fully and reopen it, or wait two minutes and tap Retry.' +
      (offer ? ' Using Chrome Beta or another browser? Try regular Chrome.' : '') :
      (kind === 'lost' ? 'The browser shut off 3D graphics for this game.' : one && !two ? 'This browser has only the older WebGL 1 turned on, and this game needs WebGL 2.' : 'The browser refused to open 3D graphics, even at the simplest settings.') +
      ' Close Chrome fully (swipe it away in recent apps), open it again, then come back to the game.', 'margin:0 0 10px;color:#fff');
    var btn = 'display:inline-block;min-width:140px;min-height:48px;margin:5px;padding:11px 14px;box-sizing:border-box;border:0;border-radius:10px;font:600 17px/1.5 system-ui,sans-serif;text-decoration:none;cursor:pointer;';
    var main = 'background:#ffd166;color:#10141f', plain = 'background:#2b3550;color:#fff';
    if (offer) {
      add('a', 'Open in regular Chrome', btn + 'min-width:300px;' + main).href =
        url.replace(/^https:/, 'intent:') + '#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=' + encodeURIComponent(url) + ';end';
    }
    var retry = add('button', 'Retry', btn + (offer ? plain : main));
    retry.type = 'button';
    retry.onclick = function () { location.reload(); };
    add('a', 'Arcade', btn + plain).href = home;
    if (offer) {
      add('p', 'If Chrome does not open, paste this address into it:', 'margin:6px 0 2px;font-size:15px;color:#fff');
      var row = add('div', '', 'display:flex;max-width:460px;margin:0 auto');
      var address = add('input', '', 'flex:1;min-width:0;min-height:48px;margin:5px;box-sizing:border-box;padding:8px;border:1px solid #7284ac;border-radius:10px;background:#171f31;color:#fff;font:16px/1.3 system-ui,sans-serif;user-select:text', row);
      address.readOnly = true;
      address.setAttribute('aria-label', 'Game address');
      address.value = url;
      address.onclick = function () { address.select(); };
      var copy = add('button', 'Copy', btn + 'min-width:88px;' + plain, row);
      copy.type = 'button';
      copy.onclick = function () {
        address.select();
        try { if (document.execCommand('copy')) copy.textContent = 'Copied'; } catch (_) {}
      };
    }
    add('p', 'These games do not need 3D and still work:', 'margin:12px 0 4px;color:#fff');
    [['bubble-shooter', 'Bubble Shooter'], ['canyon-ball', 'Canyon Ball'], ['square-wave', 'Square Wave'], ['treadmill-cake', 'Treadmill Cake']].forEach(function (g) {
      add('a', g[1], btn + 'background:#1f6f5c;color:#fff').href = home + g[0] + '/';
    });
    var ver = (/Chrom(?:e|ium)\/[\d.]+|Firefox\/[\d.]+|Version\/[\d.]+/.exec(navigator.userAgent) || ['browser?'])[0];
    add('p', 'Details: ' + kind + (kind === 'lost' && S.lostAfter !== null ? ' after ' + S.lostAfter + ' s' : '') + ', WebGL2 ' + (two ? 'yes' : 'no') + (kind === 'start' && !refused ? ', WebGL1 ' + (one ? 'yes' : 'no') : '') +
      ', lite ' + (lite ? 'on' : 'off') + ', ' + ver + '. ' + (reason || 'No reason given by the browser.'), 'margin:12px 0 0;font-size:12px;color:#b9c2d8;overflow-wrap:anywhere');
    el.appendChild(box);
    document.body.appendChild(el);
    try { retry.focus({ preventScroll: true }); } catch (_) {}
    var armed = false, my = S.panel = { el: el, kind: kind, pad: 0 };
    my.pad = setInterval(function () {
      var down = false;
      try { [].forEach.call(navigator.getGamepads(), function (p) { if (p && p.buttons[0] && p.buttons[0].pressed) down = true; }); } catch (_) {}
      if (!down) armed = true; else if (armed) { armed = false; retry.click(); }
    }, 120);
    if (kind === 'start' && !refused && !recentReloads().length) [1500, 4000, 9000].forEach(function (ms) {
      setTimeout(function () { if (S.panel === my && !leaving && !document.hidden && !refused && !healthy(true) && probe('webgl2')) autoReload(); }, ms);
    });
  }
})();
