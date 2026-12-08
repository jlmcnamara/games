(() => {
  "use strict";
  const get = id => document.getElementById(id);
  const theatre = get("theatre");
  const sceneImage = get("still");
  const lot = get("lotArt");
  const canvas = get("diorama");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const { pictures } = window.storyMedia;
  const Sound = window.StorySound;
  const Story = window.CadillacStory;
  let scene = "title";
  let memory = {};
  let script = [];              // what this scene says out loud, in order
  let spoken = false;           // has this scene's script started
  let renderer;
  let nextDraw = 0;
  let paintFrame = 0;
  let activeGamepad = null;
  let lastPad = {};
  let needsNeutral = false;
  let wasBlocked = null;
  let writingNow = null;        // the scene on screen
  const loadedAt = performance.now();
  let nextCall = 0;             // when the next call from the house microphone is due
  let gossipBag = [], lastGossip = -1;
  let callBag = [], lastCall = -1;

  canvas.parentElement.style.setProperty("--night-exterior", 'url("' + pictures.exterior + '")');

  function create(tag, name, value) {
    const element = document.createElement(tag);
    if (name) element.className = name;
    if (value !== undefined) element.textContent = value;
    return element;
  }

  // Draw without repeats: every entry comes up once before any comes up again, and never the same one twice running.
  function draw(bag, size, last) {
    if (!bag.length) {
      for (let i = 0; i < size; i++) bag.push(i);
      for (let i = bag.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [bag[i], bag[j]] = [bag[j], bag[i]];
      }
      if (size > 1 && bag[bag.length - 1] === last) bag.unshift(bag.pop());
    }
    return bag.pop();
  }

  /* ---------- sound switches and the start notice ---------- */
  function paintSwitches() {
    for (const button of document.querySelectorAll(".switch")) {
      const kind = button.dataset.kind, on = kind === "music" ? Sound.music : Sound.voice;
      button.setAttribute("aria-pressed", on ? "true" : "false");
      button.querySelector("span").textContent = (kind === "music" ? "MUSIC " : "VOICE & EFFECTS ") + (on ? "ON" : "OFF");
    }
    paintNotice();
  }
  function paintNotice() {
    // give the browser half a second to start sound by itself before asking for a tap
    const blocked = Sound.blocked() && performance.now() - loadedAt > 500;
    if (blocked === wasBlocked) return;
    wasBlocked = blocked;
    get("soundNotice").hidden = !blocked;
  }
  function toggle(kind) {
    Sound.set(kind, !(kind === "music" ? Sound.music : Sound.voice));
    paintSwitches();
    if (kind === "voice") {
      clearSpeaking();
      hideCall();
      if (Sound.voice && !get("pauseDialog").open) speakScene();
    }
  }
  // Any tap, key or controller button counts as permission to start sound.
  function nudge() {
    if (Sound.blocked()) Sound.wake();
  }

  /* ---------- voices ---------- */
  function clearSpeaking() {
    for (const row of document.querySelectorAll(".line.speaking")) row.classList.remove("speaking");
  }
  function beatFor(text) {
    return Math.min(3.2, 0.7 + text.split(/\s+/).length * 0.24);
  }
  function sayEntry(entry, options = {}) {
    const mark = () => { clearSpeaking(); entry.row.classList.add("speaking"); };
    const unmark = () => entry.row.classList.remove("speaking");
    if (entry.voice) return Sound.say(entry.voice, { ...options, onstart: mark, onend: unmark });
    return Sound.say(null, { ...options, beat: beatFor(entry.text), onstart: mark, onend: unmark, after: 0.15 });
  }
  function speakScene() {
    if (!Sound.voice || !Sound.running() || get("pauseDialog").open) return;
    spoken = true;
    if (!script.length) return;
    Sound.stopVoice();
    hideCall();
    let first = true;
    for (const entry of script) {
      sayEntry(entry, { delay: first ? 0.35 : entry.opens ? 0.55 : 0 });
      first = false;
    }
    nextCall = performance.now() + 2600;
  }
  function replay(entry) {
    spoken = true;              // asking for one line is not asking for the whole scene again
    if (!Sound.voice) { Sound.set("voice", true); paintSwitches(); }
    Sound.wake();
    hideCall();
    sayEntry(entry, { cut: true });
  }

  /* ---------- Auntie Jo on the house microphone, from wherever you are ---------- */
  function hideCall() {
    get("pa").hidden = true;
  }
  function callNow(writing) {
    if (!writing.pa || !Sound.voice || !Sound.running() || !Sound.idle() || get("pauseDialog").open) return false;
    const index = draw(callBag, Story.calls.length, lastCall);
    lastCall = index;
    const call = Story.calls[index], caption = get("pa");
    return Sound.say(call.voice, {
      ifIdle: true,
      gain: Sound.levels.FAR,
      onstart: () => { caption.querySelector("span").textContent = "“" + call.text + "”"; caption.hidden = false; },
      onend: hideCall,
      after: 0.6
    });
  }
  function tickCalls(now) {
    const writing = writingNow;
    if (!writing || !writing.pa) return;
    if (!Sound.idle()) { nextCall = Math.max(nextCall, now + 2600); return; }
    if (now < nextCall) return;
    if (callNow(writing)) nextCall = now + 11000 + Math.random() * 8000;
    else nextCall = now + 900;
  }

  /* ---------- scenes ---------- */
  function select(next, patch = {}, autoFocus = true) {
    const nextMemory = next === "title" ? {} : { ...memory, ...patch };
    const writing = Story.read(next, nextMemory);
    if (!writing) return;
    Sound.stopVoice();
    hideCall();
    memory = nextMemory;
    scene = next;
    show(writing, autoFocus);
    Sound.setMood(writing.hush ? "hush" : scene === "title" ? "menu" : "play");
    nextCall = performance.now() + (scene === "title" ? 1500 : 3200);
    speakScene();
  }

  function lineRow(entry, aside) {
    const row = create("div", aside ? "line aside" : "line");
    row.append(create("strong", "speaker", entry.speaker), create("p", "", "“" + entry.text + "”"));
    if (entry.voice) {
      const listen = create("button", "hear", "♪");
      listen.setAttribute("aria-label", "Hear " + entry.speaker + " again");
      listen.onclick = () => replay(entry);
      row.append(listen);
    }
    if (entry.voice) row.dataset.voice = entry.voice;
    entry.row = row;
    return row;
  }

  function show(writing, autoFocus) {
    writingNow = writing;
    theatre.dataset.scene = scene;
    get("heading").textContent = writing.title;
    get("label").textContent = writing.label;
    get("location").textContent = writing.at;
    get("setup").textContent = writing.setup || "";
    get("after").textContent = writing.after || "";
    get("pause").hidden = scene === "title";

    const said = (writing.lines || []).map(entry => ({ ...entry }));
    let overheard = writing.aside || [];
    if (overheard === "gossip") {
      overheard = [];
      for (let i = 0; i < 2; i++) {
        const index = draw(gossipBag, Story.gossip.length, lastGossip);
        lastGossip = index;
        overheard.push(...Story.gossip[index].map((entry, n) => ({ ...entry, opens: n === 0 })));
      }
    }
    overheard = overheard.map((entry, n) => ({ ...entry, opens: entry.opens || n === 0 }));
    script = [...said, ...overheard];
    spoken = false;
    get("lines").replaceChildren(...said.map(entry => lineRow(entry, false)));
    const aside = get("aside");
    aside.hidden = !overheard.length;
    aside.replaceChildren(...(overheard.length ? [create("p", "aside-label", writing.asideLabel || "Overheard"), ...overheard.map(entry => lineRow(entry, true))] : []));
    Sound.prepare([...script.map(entry => entry.voice), ...(writing.pa ? Story.calls.map(entry => entry.voice) : [])]);

    get("choices").replaceChildren(...writing.choices.map((choice, index) => {
      const button = create("button", index ? "action secondary" : "action", choice.label);
      if (choice.hint) button.append(create("small", "", choice.hint));
      button.onclick = () => select(choice.to, choice.set);
      return button;
    }));
    const place = writing.art;
    canvas.parentElement.dataset.art = place;
    lot.hidden = place !== "parking";
    canvas.hidden = place !== "diorama";
    if (!lot.hidden && window.drawLotArt) window.drawLotArt(lot);
    if (place === "diorama" && renderer === undefined) {
      try { renderer = window.createDiorama?.(canvas) || null; } catch { renderer = null; }
    }
    canvas.hidden = place !== "diorama" || !renderer;
    sceneImage.hidden = !lot.hidden || !canvas.hidden;
    const picture = place === "interior" ? "interior" : "exterior";
    if (!sceneImage.hidden) {
      sceneImage.src = pictures[picture];
      sceneImage.alt = Story.titles[picture];
    }
    cancelAnimationFrame(paintFrame);
    if (!canvas.hidden) {
      nextDraw = 0;
      paintFrame = requestAnimationFrame(paint);
    }

    if (autoFocus) {
      window.scrollTo({ top: 0, behavior: "instant" });
      get("heading").focus({ preventScroll: true });
    }
  }

  function paint(now) {
    if (canvas.hidden || document.hidden) return;
    if (now >= nextDraw) {
      renderer.draw({ phase: "playing", reducedMotion: reduced.matches, tables: [{id:2,party:{size:2}},{id:4,party:{size:3}}], queue: [{size:3},{size:2}], lotChoice: "inside" }, now * .001);
      nextDraw = now + 45;
    }
    if (!reduced.matches && !canvas.hidden) paintFrame = requestAnimationFrame(paint);
  }

  function togglePause(open) {
    const dlg = get("pauseDialog");
    if (open && scene !== "title" && !dlg.open) {
      dlg.showModal();
      Sound.stopVoice();
      clearSpeaking();
      hideCall();
      get("resume").focus();
    } else if (!open && dlg.open) {
      dlg.close();
      nextCall = performance.now() + 3200;
      get("pause").focus({ preventScroll: true });
    }
  }

  function targets() {
    if (get("pauseDialog").open) return [get("resume"), get("restart"), ...get("pauseDialog").querySelectorAll(".switch")];
    return [
      ...get("choices").querySelectorAll("button"),
      ...get("lines").querySelectorAll("button"),
      ...get("aside").querySelectorAll("button"),
      ...document.querySelectorAll("header .switch"),
      ...(scene === "title" ? [] : [get("pause")])
    ];
  }

  function padFocus(action) {
    const buttons = targets();
    const index = buttons.indexOf(document.activeElement);
    if (action === "confirm") {
      (buttons[index] || buttons[0])?.click();
      return;
    }
    if (action === "back") {
      togglePause(!get("pauseDialog").open);
      return;
    }
    const direction = action === "up" ? -1 : 1;
    const next = index === -1 ? 0 : (index + direction + buttons.length) % buttons.length;
    for (const button of buttons) button.classList.toggle("controller-focus", button === buttons[next]);
    buttons[next]?.focus();
  }

  function poll(now) {
    requestAnimationFrame(poll);
    if (document.hidden) return;
    // Rule 1 of the sound standard: keep asking for sound every frame until the browser allows it.
    if (Sound.blocked()) Sound.wake();
    paintNotice();
    if (!spoken && Sound.running() && Sound.voice) speakScene();
    tickCalls(now || performance.now());
    let pads;
    try { pads = navigator.getGamepads?.(); } catch { return; }
    const pad = [...(pads || [])].find(gamepad => gamepad?.mapping === "standard");
    if (!pad) {
      if (activeGamepad !== null) {
        activeGamepad = null;
        lastPad = {};
        for (const button of targets()) button.classList.remove("controller-focus");
      }
      return;
    }
    if (pad.buttons.some(button => button?.pressed)) nudge();
    const pressed = {
      up: pad.axes[1] < -.55 || pad.buttons[12]?.pressed,
      down: pad.axes[1] > .55 || pad.buttons[13]?.pressed,
      confirm: pad.buttons[0]?.pressed,
      back: pad.buttons[1]?.pressed || pad.buttons[9]?.pressed
    };
    if (pad.index !== activeGamepad) {
      activeGamepad = pad.index;
      lastPad = pressed;
      needsNeutral = true;
    }
    if (!Object.values(pressed).some(Boolean)) needsNeutral = false;
    if (!needsNeutral) {
      for (const action of Object.keys(pressed)) {
        if (pressed[action] && !lastPad[action]) {
          padFocus(action);
          break;
        }
      }
    }
    lastPad = pressed;
  }

  for (const button of document.querySelectorAll(".switch")) button.onclick = () => toggle(button.dataset.kind);
  get("pause").onclick = () => togglePause(true);
  get("resume").onclick = () => togglePause(false);
  get("restart").onclick = () => { togglePause(false); select("title"); };
  get("pauseDialog").addEventListener("cancel", event => { event.preventDefault(); togglePause(false); });
  get("pauseDialog").addEventListener("close", () => { if (!spoken) speakScene(); });
  for (const type of ["pointerdown", "pointerup", "touchend", "click", "keydown"]) {
    document.addEventListener(type, nudge, { passive: true, capture: true });
  }
  document.addEventListener("pointerdown", () => {
    for (const button of targets()) button.classList.remove("controller-focus");
  }, { passive: true });
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && !get("pauseDialog").open) {
      if (scene !== "title") event.preventDefault();
      togglePause(true);
    }
    if (event.key === "ArrowUp" || event.key === "ArrowDown") {
      event.preventDefault();
      padFocus(event.key === "ArrowUp" ? "up" : "down");
    }
  });
  document.addEventListener("visibilitychange", () => {
    Sound.setHidden(document.hidden);
    if (document.hidden) {
      clearSpeaking();
      hideCall();
      needsNeutral = true;
    }
    cancelAnimationFrame(paintFrame);
    if (!document.hidden && !canvas.hidden) paintFrame = requestAnimationFrame(paint);
  });
  Sound.onchange(() => { wasBlocked = null; paintNotice(); });
  Sound.boot();
  paintSwitches();
  select("title", {}, false);
  requestAnimationFrame(poll);
})();
