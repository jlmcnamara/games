/* Everything drawn with words: the title, the hull bar, name tags over rival boats, the yelling, the arrows at the screen
   edge, the pause and result cards. Menus work by touch, keys or controller: move the highlight, press to choose. */
const $ = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstChild; };
const money = (n) => '$' + Math.round(n).toLocaleString('en-US');
const hex = (c) => '#' + c.toString(16).padStart(6, '0');

export function makeUI(root, H) {
  const ui = { mode: 'touch', labels: { boost: 'BOOST', sling: 'SLING', pause: 'II' }, menu: null, focus: 0, items: [] };
  root.appendChild($(`<div id="hud" class="off">
    <div class="hull"><span class="cap">HULL</span><div class="bar"><i></i><b></b></div></div>
    <div class="tide"><span class="tn">TIDE 1</span><div class="pips"></div></div>
    <div class="right"><span class="cash">$0</span><button class="pausebtn" data-act="pause" aria-label="Pause"><i></i><i></i></button></div>
  </div>`));
  root.appendChild($('<div id="tags"></div>')); root.appendChild($('<div id="vig"></div>'));
  root.appendChild($('<div id="banner"><h2></h2><p></p></div>')); root.appendChild($('<div id="toast"></div>')); root.appendChild($('<div id="hint"></div>'));
  root.appendChild($(`<div id="touch" class="off"><div class="stick"><i></i></div>
    <button class="tbtn sling" data-act="sling"><span>SLING</span></button><button class="tbtn boost" data-act="boost"><span>BOOST</span><em></em></button></div>`));
  root.appendChild($('<div id="keys" class="off"></div>'));
  root.appendChild($('<div id="menu" class="off"></div>'));
  root.appendChild($('<div id="pill" class="off">TAP OR PRESS ANY BUTTON FOR SOUND</div>')); // after the menu: the stylesheet moves it on the title screen
  const q = (s) => root.querySelector(s);
  const el = ui.el = { hud: q('#hud'), bar: q('#hud .bar i'), barGhost: q('#hud .bar b'), tn: q('#hud .tn'), pips: q('#hud .pips'), cash: q('#hud .cash'), tags: q('#tags'), vig: q('#vig'), banner: q('#banner'), toast: q('#toast'), hint: q('#hint'), touch: q('#touch'), stick: q('#touch .stick'), knob: q('#touch .stick i'), boost: q('#touch .boost'), boostCd: q('#touch .boost em'), sling: q('#touch .sling'), keys: q('#keys'), pill: q('#pill'), menu: q('#menu') };

  /* pools of little floating things, so nothing is created mid-fight */
  const pool = (n, cls) => { const a = []; for (let i = 0; i < n; i++) { const e = document.createElement('div'); e.className = cls + ' off'; el.tags.appendChild(e); a.push(e); } return a; };
  const tags = pool(5, 'tag'), barks = pool(3, 'bark'), arrows = pool(8, 'arrow'), floats = pool(10, 'float');
  tags.forEach((t) => { t.innerHTML = '<span></span><div><i></i></div>'; }); arrows.forEach((a) => { a.innerHTML = '<i></i><span></span>'; });
  barks.forEach((b) => { b.innerHTML = '<span></span>'; }); floats.forEach((f) => { f.innerHTML = '<span></span>'; });
  let floatI = 0, barkI = 0; const barkOf = new Map(), barkAt = [{ x: 0, y: 0, hw: 0 }, { x: 0, y: 0, hw: 0 }, { x: 0, y: 0, hw: 0 }];
  let lastHp = -1, lastCash = -1, lastTide = '', lastPips = '', ghost = 1;

  /* ----- buttons under the thumbs ----- */
  root.addEventListener('pointerdown', (e) => {
    const b = e.target.closest('[data-act]'); if (!b) return; e.preventDefault(); e.stopPropagation(); H.unlock();
    const a = b.dataset.act; b.classList.add('down'); setTimeout(() => b.classList.remove('down'), 120);
    if (a === 'boost') H.boost(); else if (a === 'sling') H.sling(); else if (a === 'pause') H.pause(); else if (a === 'menu') { ui.focusOn(ui.items.indexOf(b)); ui.go(); }
  });
  // a menu button is also a real button: keyboards and switch access can click it
  root.addEventListener('click', (e) => { const b = e.target.closest('[data-act="menu"]'); if (b && e.detail === 0) { ui.focusOn(ui.items.indexOf(b)); ui.go(); } });

  ui.setMode = (mode, labels) => {
    ui.mode = mode; root.dataset.mode = mode;
    ui.labels = mode === 'pad' ? { boost: labels.boost, sling: labels.sling, pause: labels.pause } : mode === 'keys' ? { boost: 'SPACE', sling: 'SHIFT', pause: 'P' } : { boost: 'BOOST', sling: 'SLING', pause: 'II' };
    el.keys.innerHTML = mode === 'touch' ? '' : `<span><b>${mode === 'pad' ? labels.move : 'WASD'}</b> steer</span><span><b>${ui.labels.boost}</b> boost</span><span><b>${ui.labels.sling}</b> sling</span><span><b>${ui.labels.pause}</b> pause</span>`;
    const how = root.querySelector('.how'); if (how) how.textContent = ui.howLine();
  };
  ui.howLine = () => (ui.mode === 'pad' ? `${ui.padLabels ? ui.padLabels.move : 'Left stick'} steers. ${ui.labels.boost} boosts. ${ui.labels.sling} slings your log.` : ui.mode === 'keys' ? 'WASD or arrows steer. SPACE boosts. SHIFT slings your log. P pauses.' : 'Left thumb steers. BOOST rams. SLING throws your log.');
  ui.word = (s) => s.replace('{boost}', ui.labels.boost).replace('{sling}', ui.labels.sling);

  ui.playing = (on) => { if (on) { tags.forEach((t) => { t._id = null; t._k = null; }); lastHp = -1; lastCash = -1; lastTide = ''; lastPips = '|'; ghost = 1; } el.hud.classList.toggle('off', !on); el.touch.classList.toggle('off', !on); el.keys.classList.toggle('off', !on); if (!on) { ui.hint(null); for (const a of [tags, barks, arrows]) a.forEach((e) => e.classList.add('off')); } };
  ui.stick = (x, y, dx, dy) => { if (x === null || x === undefined) { el.stick.classList.remove('on'); return; } el.stick.classList.add('on'); el.stick.style.transform = `translate(${x}px,${y}px)`; el.knob.style.transform = `translate(${dx}px,${dy}px)`; };
  ui.pill = (on) => el.pill.classList.toggle('off', !on);

  /* ----- the top bar ----- */
  ui.hud = (g, dt) => {
    const p = g.player, k = Math.max(0, p.hp / p.maxHp);
    if (p.hp !== lastHp) { lastHp = p.hp; el.bar.style.transform = `scaleX(${k})`; el.bar.className = k < 0.3 ? 'low' : k < 0.6 ? 'mid' : ''; }
    ghost += (k - ghost) * Math.min(1, dt * 2.2); el.barGhost.style.transform = `scaleX(${Math.max(k, ghost)})`;
    if (g.cash !== lastCash) { lastCash = g.cash; el.cash.textContent = money(g.cash); el.cash.classList.remove('pop'); void el.cash.offsetWidth; el.cash.classList.add('pop'); }
    const tn = 'TIDE ' + Math.max(1, g.tide) + '/5'; if (tn !== lastTide) { lastTide = tn; el.tn.textContent = tn; }
    const rv = g.boats.filter((b) => b.kind === 'rival' && b.state === 'alive'), pk = rv.map((b) => b.id).join(',');
    if (pk !== lastPips) { lastPips = pk; el.pips.innerHTML = rv.map((b) => `<i style="background:${hex(b.color)}"></i>`).join(''); }
    const cd = p.boostCd > 0 ? Math.min(1, p.boostCd / 2.4) : 0; el.boostCd.style.transform = `scaleY(${cd})`; el.boost.classList.toggle('cool', cd > 0);
    el.sling.classList.toggle('armed', !!p.tow); el.vig.classList.toggle('low', k < 0.3 && p.state === 'alive');
  };

  /* ----- things pinned to the water ----- */
  const sp = { x: 0, y: 0, behind: false };
  ui.tags = (g, R, showLog, showHome) => {
    const w = R.cam.w, h = R.cam.h, p = g.player; let ti = 0, ai = 0;
    const edge = (x, z, color, text, cls) => {
      R.toScreen(x, z, 1, sp); const m = 34, top = 74, bot = h - (ui.mode === 'touch' ? 250 : 150);
      let sx = sp.x, sy = sp.y; if (sp.behind) { sx = w - sx; sy = h * 2; }
      if (sx > m && sx < w - m && sy > top && sy < bot) return false;
      const cx = w / 2, cy = h / 2, dx = sx - cx, dy = sy - cy, kx = dx > 0 ? (w - m - cx) / dx : (m - cx) / dx, ky = dy > 0 ? (bot - cy) / dy : (top - cy) / dy, k = Math.min(Math.abs(kx), Math.abs(ky));
      const a = arrows[ai++]; if (!a) return true; a.classList.remove('off'); a.className = 'arrow ' + cls; a.style.transform = `translate(${cx + dx * k}px,${cy + dy * k}px)`; a.firstChild.style.transform = `rotate(${Math.atan2(dy, dx)}rad)`; a.style.setProperty('--c', color); a.lastChild.textContent = text; return true;
    };
    for (const b of g.boats) {
      if (b.kind !== 'rival' || b.state !== 'alive') continue;
      const off = edge(b.x, b.y, hex(b.color), b.wind > 0 ? '!' : '', b.wind > 0 ? 'rival warn' : 'rival');
      const t = tags[ti++]; if (!t) continue;
      if (off) { t.classList.add('off'); continue; }
      R.toScreen(b.x, b.y, 4.5 + b.c.hl * 0.3, sp); t.classList.remove('off'); t.style.transform = `translate(${sp.x}px,${sp.y}px)`; t.style.setProperty('--c', hex(b.color));
      if (t._id !== b.id) { t._id = b.id; t.firstChild.textContent = b.name; }
      const k = Math.max(0, b.hp / b.maxHp); if (t._k !== k) { t._k = k; t.lastChild.firstChild.style.transform = `scaleX(${k})`; }
      t.classList.toggle('warn', b.wind > 0);
    }
    for (; ti < tags.length; ti++) tags[ti].classList.add('off');
    if (showLog && !p.tow) { let best = null, bd = 1e9; for (const l of g.logs) { if (l.towedBy) continue; const d = Math.hypot(l.x - p.x, l.y - p.y); if (d < bd) { bd = d; best = l; } } if (best) edge(best.x, best.y, '#e6bd84', 'LOG', 'log'); }
    if (showHome) edge(0, 92, '#ff8a3d', 'BOOM', 'home');
    for (; ai < arrows.length; ai++) arrows[ai].classList.add('off');
    let nb = 0;
    for (const [id, e] of barkOf) {
      const b = g.boats.find((x) => x.id === id); if (!b || e.classList.contains('off')) { barkOf.delete(id); continue; }
      R.toScreen(b.x, b.y, 8, sp); const hw = Math.min((e._w || 180) / 2, w / 2 - 8);
      const x = Math.max(hw + 8, Math.min(w - hw - 8, sp.x)); let y = Math.max(96, sp.y);
      for (let pass = 0; pass < 2; pass++) for (let k = 0; k < nb; k++) { const o = barkAt[k]; if (Math.abs(x - o.x) < hw + o.hw + 6 && Math.abs(y - o.y) < 36) y = o.y + 38; }
      const slot = barkAt[nb++]; slot.x = x; slot.y = y; slot.hw = hw;
      e.style.transform = `translate(${x}px,${y}px)`;
    }
    for (const f of floats) if (f._live) { R.toScreen(f._x, f._z, 3, sp); f.style.transform = `translate(${sp.x}px,${sp.y}px)`; }
  };
  ui.bark = (id, text) => { const e = barks[barkI]; barkI = (barkI + 1) % barks.length; for (const [k, v] of barkOf) if (v === e || k === id) { v.classList.add('off'); barkOf.delete(k); } e.firstChild.textContent = text; e.classList.remove('off'); e.style.animation = 'none'; e._w = e.firstChild.offsetWidth; e.style.animation = ''; barkOf.set(id, e); clearTimeout(e._t); e._t = setTimeout(() => e.classList.add('off'), 2100); };
  ui.float = (x, z, text, cls) => { const f = floats[floatI]; floatI = (floatI + 1) % floats.length; f._x = x; f._z = z; f._live = true; f.firstChild.textContent = text; f.className = 'float ' + cls; f.style.animation = 'none'; void f.offsetWidth; f.style.animation = ''; clearTimeout(f._t); f._t = setTimeout(() => { f._live = false; f.classList.add('off'); }, 1150); };
  ui.banner = (title, sub, ms = 2300) => { el.banner.firstChild.textContent = title; el.banner.lastChild.textContent = sub || ''; el.banner.classList.remove('on'); void el.banner.offsetWidth; el.banner.classList.add('on'); clearTimeout(el.banner._t); el.banner._t = setTimeout(() => el.banner.classList.remove('on'), ms); };
  ui.toast = (text, cls = '') => { el.toast.textContent = text; el.toast.className = 'on ' + cls; clearTimeout(el.toast._t); el.toast._t = setTimeout(() => { el.toast.className = ''; }, 2400); };
  let hintNow = null; ui.hint = (text) => { if (text === hintNow) return; hintNow = text; if (!text) { el.hint.classList.remove('on'); return; } el.hint.textContent = ui.word(text); el.hint.classList.add('on'); };
  ui.hurt = (power) => { el.vig.style.setProperty('--hit', String(Math.min(1, 0.35 + power * 0.5))); el.vig.classList.remove('hit'); void el.vig.offsetWidth; el.vig.classList.add('hit'); };

  /* ----- menus ----- */
  const btn = (id, label, cls = '') => `<button class="mbtn ${cls}" data-act="menu" data-id="${id}">${label}</button>`;
  const switches = (s) => btn('music', 'MUSIC ' + (s.music ? 'ON' : 'OFF'), 'sw' + (s.music ? ' on' : '')) + btn('sfx', 'VOICE &amp; EFFECTS ' + (s.sfx ? 'ON' : 'OFF'), 'sw' + (s.sfx ? ' on' : ''));
  function open(kind, html, focusId) {
    ui.menu = kind; el.menu.className = kind; el.menu.innerHTML = html; ui.items = Array.from(el.menu.querySelectorAll('[data-act="menu"]'));
    ui.focusOn(Math.max(0, ui.items.findIndex((b) => b.dataset.id === focusId)));
  }
  ui.focusOn = (i) => { if (!ui.items.length) return; ui.focus = (i + ui.items.length) % ui.items.length; ui.items.forEach((b, k) => b.classList.toggle('focus', k === ui.focus)); };
  ui.move = (d) => { if (!ui.menu) return; ui.focusOn(ui.focus + d); H.cue('ui'); };
  ui.go = () => { const b = ui.items[ui.focus]; if (!b) return; H.menu(b.dataset.id, ui.menu); };
  ui.menuActive = () => !!ui.menu;
  ui.close = () => { ui.menu = null; el.menu.className = 'off'; el.menu.innerHTML = ''; ui.items = []; };
  ui.refreshSwitches = (s) => { const keep = ui.items[ui.focus] && ui.items[ui.focus].dataset.id; el.menu.querySelectorAll('.sw').forEach((b) => { const on = b.dataset.id === 'music' ? s.music : s.sfx; b.classList.toggle('on', on); b.innerHTML = (b.dataset.id === 'music' ? 'MUSIC ' : 'VOICE &amp; EFFECTS ') + (on ? 'ON' : 'OFF'); }); ui.focusOn(Math.max(0, ui.items.findIndex((b) => b.dataset.id === keep))); };

  ui.title = (s) => open('title', `<div class="logo"><h1><span>BEACH</span><span>COMBERS</span></h1><div class="ribbon">KILL OR BE KILLED</div><p class="sub">Hook a log. Swing it. Last boat floating wins.</p></div>
    <div class="col">${btn('play', 'PLAY', 'big')}<div class="row">${switches(s)}</div>${s.arcade ? btn('arcade', 'ARCADE', 'ghost') : ''}</div>
    <div class="foot"><p class="how">${ui.howLine()}</p><p class="best">${s.best ? 'BEST ' + money(s.best) + (s.bestTide ? ' · TIDE ' + s.bestTide : '') : 'Five tides. One cove. No refunds.'}</p><p class="pad">${s.padLine || ''}</p></div>`, 'play');
  ui.pause = (s) => open('pause', `<div class="card"><h2>PAUSED</h2><p class="how">${ui.howLine()}</p>${btn('resume', 'RESUME', 'big')}${btn('restart', 'RESTART')}<div class="row">${switches(s)}</div>${btn('quit', 'QUIT TO TITLE', 'ghost')}</div>`, 'resume');
  ui.over = (r, s) => open('over', `<div class="card ${r.won ? 'won' : 'lost'}"><h2>${r.won ? 'KING OF THE COVE' : 'SUNK'}</h2><p class="why">${r.line}</p>
    <div class="stats"><div><b>${money(r.cash)}</b><span>HAUL</span></div><div><b>${r.sunk}</b><span>RIVALS SUNK</span></div><div><b>${r.banked}</b><span>LOGS HOME</span></div><div><b>${r.tide}/5</b><span>TIDE</span></div></div>
    <p class="best">${r.newBest ? 'NEW BEST' : 'BEST ' + money(s.best)}</p>${btn('again', 'PLAY AGAIN', 'big')}${btn('quit', 'TITLE', 'ghost')}</div>`, 'again');
  ui.padLine = (t) => { const e = el.menu.querySelector('.pad'); if (e) e.textContent = t; };
  return ui;
}
