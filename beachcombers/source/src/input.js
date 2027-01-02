/* Touch, keyboard and controller, turned into the same few actions: a direction, BOOST, SLING, pause, and menu moves.
   The controller pattern is the one proven in Brewery Roof Club: poll every frame, name the pad by its id, either lower
   face button confirms in menus, a button held across a screen change does nothing until it is let go, and a host page
   that blocks controllers is reported, not fatal. */
export const PADS = {
  nintendo: { move: 'Left stick', boost: 'B', sling: 'A', pause: '+' },
  xbox: { move: 'Left stick', boost: 'A', sling: 'B', pause: 'Menu' },
  playstation: { move: 'Left stick', boost: 'Cross', sling: 'Circle', pause: 'Options' },
  generic: { move: 'Left stick', boost: 'Bottom button', sling: 'Right button', pause: 'Start' }
};
export function kindOf(id) { id = String(id || ''); return /nintendo|pro controller|joy-?con|057e/i.test(id) ? 'nintendo' : /xbox|xinput|045e/i.test(id) ? 'xbox' : /054c|dualshock|dualsense|playstation|wireless controller/i.test(id) ? 'playstation' : 'generic'; }

export function makeInput(surface, H) {
  const I = { mode: 'touch', keys: {}, stick: { id: null, ox: 0, oy: 0, x: 0, y: 0 }, pad: { status: 'none', kind: 'generic', id: '', index: -1, prev: {}, needRelease: false, repeatAt: 0, moved: 0, lx: 0, ly: 0 }, keyRelease: false };
  const MOVE = { w: 1, a: 1, s: 1, d: 1, arrowup: 1, arrowdown: 1, arrowleft: 1, arrowright: 1 };
  const ACT = { ' ': 'boost', j: 'boost', shift: 'sling', k: 'sling', x: 'sling', e: 'sling' };
  function setMode(m) { if (I.mode === m) return; I.mode = m; H.mode(m); }
  I.needRelease = () => { I.pad.needRelease = true; I.keyRelease = true; };
  I.labels = () => PADS[I.pad.kind] || PADS.generic;
  const clear = () => { I.keys = {}; I.stick.id = null; I.stick.x = I.stick.y = 0; H.stick(null); };
  I.clear = clear;

  /* keyboard */
  window.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return; const k = e.key.toLowerCase();
    if (!(k in MOVE) && !(k in ACT) && k !== 'enter' && k !== 'escape' && k !== 'p') return;
    H.unlock(); setMode('keys'); e.preventDefault();
    if (H.menuActive()) {
      if (k === 'arrowdown' || k === 's' || k === 'arrowright' || k === 'd') H.menuMove(1); else if (k === 'arrowup' || k === 'w' || k === 'arrowleft' || k === 'a') H.menuMove(-1);
      else if (k === 'enter' || k === ' ') { if (!e.repeat && !I.keyRelease) H.menuGo(); } else if ((k === 'escape' || k === 'p') && !e.repeat) H.back();
      return;
    }
    if (k in MOVE) { I.keys[k] = true; return; }
    if (e.repeat) return;
    if (k in ACT) H[ACT[k]](); else if (k === 'p' || k === 'escape') H.pause();
  });
  window.addEventListener('keyup', (e) => { delete I.keys[e.key.toLowerCase()]; I.keyRelease = false; });
  window.addEventListener('blur', () => { clear(); H.blur(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { clear(); H.blur(); } });

  /* touch: a stick that appears under the thumb, anywhere that is not a button */
  const R = 58;
  surface.addEventListener('pointerdown', (e) => {
    H.unlock(); if (e.pointerType !== 'mouse') setMode('touch');
    if (!H.playing() || I.stick.id !== null || e.target.closest('button,a')) return;
    e.preventDefault(); I.stick.id = e.pointerId; I.stick.ox = e.clientX; I.stick.oy = e.clientY; I.stick.x = I.stick.y = 0; H.stick(e.clientX, e.clientY, 0, 0);
    try { surface.setPointerCapture(e.pointerId); } catch (err) { /* fine */ }
  });
  surface.addEventListener('pointermove', (e) => {
    if (e.pointerId !== I.stick.id) return; let dx = e.clientX - I.stick.ox, dy = e.clientY - I.stick.oy; const d = Math.hypot(dx, dy);
    if (d > R) { I.stick.ox += dx * (1 - R / d); I.stick.oy += dy * (1 - R / d); dx *= R / d; dy *= R / d; }          // the stick follows a thumb that wanders
    const dead = d < 9; I.stick.x = dead ? 0 : dx / R; I.stick.y = dead ? 0 : dy / R; H.stick(I.stick.ox, I.stick.oy, dx, dy);
  });
  const up = (e) => { if (e.pointerId === I.stick.id) { I.stick.id = null; I.stick.x = I.stick.y = 0; H.stick(null); } };
  surface.addEventListener('pointerup', up); surface.addEventListener('pointercancel', up); surface.addEventListener('lostpointercapture', up);
  window.addEventListener('contextmenu', (e) => e.preventDefault());
  window.addEventListener('gamepadconnected', () => { /* the poll picks it up; listening is what makes some browsers expose it */ });

  function setPad(s) { if (I.pad.status !== s) { I.pad.status = s; H.padChanged(); } }
  I.poll = function (now) {
    const pad = I.pad; let list = null;
    try { list = navigator.getGamepads ? navigator.getGamepads() : null; } catch (e) { setPad('blocked'); return; }
    if (!list) { setPad('none'); return; }
    let gp = null;
    if (pad.index >= 0 && list[pad.index] && list[pad.index].connected !== false) gp = list[pad.index];
    else for (let i = 0; i < list.length; i++) if (list[i] && list[i].connected !== false) { gp = list[i]; break; }
    if (!gp) { if (pad.index >= 0) { pad.index = -1; pad.prev = {}; pad.lx = pad.ly = 0; setPad('none'); if (I.mode === 'pad') H.padLost(); } else setPad('none'); return; }
    if (gp.index !== pad.index || (gp.id || '') !== pad.id) { pad.index = gp.index; pad.id = gp.id || ''; pad.kind = kindOf(pad.id); pad.prev = {}; pad.needRelease = true; H.padChanged(); }
    setPad(gp.mapping === 'standard' ? 'ready' : 'unmapped');
    const ax = gp.axes || [], bt = gp.buttons || [];
    const btn = (k) => { const x = bt[k]; return !!x && (x.pressed === true || x.value > 0.5); };
    const axis = (k) => { const v = ax[k] || 0, a = Math.abs(v); return a < 0.18 ? 0 : (v < 0 ? -1 : 1) * Math.min(1, (a - 0.18) / 0.74); };
    const st = { confirm: btn(0) || btn(1), boost: btn(0) || btn(5) || btn(7), sling: btn(1) || btn(2) || btn(4) || btn(6), pause: btn(9) || btn(8), up: btn(12), down: btn(13), left: btn(14), right: btn(15), lx: axis(0), ly: axis(1) };
    const any = st.boost || st.sling || st.pause || st.up || st.down || st.left || st.right || st.lx || st.ly;
    if (any) { H.unlock(); if (I.mode !== 'pad') setMode('pad'); }
    if (pad.needRelease && !st.boost && !st.sling && !st.pause) pad.needRelease = false;
    const edge = (k) => st[k] && !pad.prev[k] && !pad.needRelease;
    pad.lx = st.lx + ((st.right ? 1 : 0) - (st.left ? 1 : 0)); pad.ly = st.ly + ((st.down ? 1 : 0) - (st.up ? 1 : 0));
    if (I.mode === 'pad') {
      if (H.menuActive()) {
        const mv = (st.down || st.right || st.ly > 0.6 ? 1 : 0) - (st.up || st.left || st.ly < -0.6 ? 1 : 0);
        if (mv && (pad.moved !== mv || now >= pad.repeatAt)) { pad.repeatAt = now + (pad.moved === mv ? 170 : 360); pad.moved = mv; H.menuMove(mv); } else if (!mv) pad.moved = 0;
        if (edge('confirm')) H.menuGo(); else if (edge('pause')) H.back();
      } else if (H.playing()) {
        if (edge('boost')) H.boost(); if (edge('sling')) H.sling(); if (edge('pause')) H.pause();
      }
    }
    pad.prev = st;
  };
  /* one direction from whichever input is in use: x east, y south, the same as the screen */
  I.axes = function (out) {
    let x = 0, y = 0; const k = I.keys;
    if (I.mode === 'keys') { x = (k.d || k.arrowright ? 1 : 0) - (k.a || k.arrowleft ? 1 : 0); y = (k.s || k.arrowdown ? 1 : 0) - (k.w || k.arrowup ? 1 : 0); }
    else if (I.mode === 'pad') { x = I.pad.lx; y = I.pad.ly; } else { x = I.stick.x; y = I.stick.y; }
    const m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; } out[0] = x; out[1] = y; return out;
  };
  return I;
}
