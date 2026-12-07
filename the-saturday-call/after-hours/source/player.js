(() => {
  "use strict";
  const get = id => document.getElementById(id);
  const theatre = get("theatre");
  const sceneImage = get("still");
  const lot = get("lotArt");
  const canvas = get("diorama");
  const music = get("music");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const { pictures, track } = window.storyMedia;
  let scene = "title";
  let memory = {};
  let audioOn = false;
  let talking = null;
  let soundContext = null;
  let renderer;
  let nextDraw = 0;
  let paintFrame = 0;
  let activeGamepad = null;
  let lastPad = {};
  let needsNeutral = false;

  canvas.parentElement.style.setProperty("--night-exterior", 'url("' + pictures.exterior + '")');

  if (track) {
    music.src = track;
    music.preload = "none";
    music.loop = true;
  }

  function volumeForScene() {
    if (scene === "lobby" || scene === "booth" || scene === "decision") return .29;
    if (scene === "title") return .23;
    return .16;
  }

  function musicLevel() {
    music.volume = get("pauseDialog").open ? .07 : talking ? .075 : volumeForScene();
  }

  function playMusic() {
    musicLevel();
    if (track && audioOn) music.play().catch(() => {});
  }

  function setAudio(enabled) {
    audioOn = enabled;
    const button = get("sound");
    button.setAttribute("aria-pressed", enabled ? "true" : "false");
    button.querySelector("span").textContent = enabled ? "Sound on" : "Sound off";
    if (enabled) playMusic();
    else {
      cancelSpeech();
      music.pause();
    }
  }

  function create(tag, name, value) {
    const element = document.createElement(tag);
    if (name) element.className = name;
    if (value !== undefined) element.textContent = value;
    return element;
  }

  function cancelSpeech() {
    if (!talking) return;
    talking = null;
    window.speechSynthesis?.cancel();
    musicLevel();
  }

  function micClick() {
    if (!audioOn) return;
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    try {
      soundContext ||= new AudioContext();
      soundContext.resume().catch(() => {});
      const now = soundContext.currentTime;
      const samples = soundContext.createBuffer(1, 1150, soundContext.sampleRate);
      const pcm = samples.getChannelData(0);
      for (let i = 0; i < pcm.length; i++) pcm[i] = (Math.random() * 2 - 1) * Math.exp(-i / 120);
      const source = soundContext.createBufferSource();
      source.buffer = samples;
      const gain = soundContext.createGain();
      gain.gain.value = .09;
      source.connect(gain).connect(soundContext.destination);
      source.start(now);
    } catch {}
  }

  function speak(speaker, text, button) {
    if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) {
      button.setAttribute("aria-label", "Voice unavailable. The line is printed.");
      return;
    }
    if (!audioOn) setAudio(true);
    cancelSpeech();
    if (speaker === "Auntie Jo") micClick();
    const utterance = new SpeechSynthesisUtterance(text);
    const jo = speaker === "Auntie Jo";
    const rose = speaker === "Rose";
    const voices = window.speechSynthesis.getVoices().filter(voice => /^en-US/i.test(voice.lang));
    const preferred = jo || rose ? /samantha|ava|aria|jenny|allison|female/i : /alex|guy|matthew|aaron|male/i;
    utterance.voice = voices.find(voice => preferred.test(voice.name)) ?? voices[0] ?? null;
    utterance.lang = "en-US";
    utterance.rate = jo ? .89 : rose ? .94 : 1.02;
    utterance.pitch = jo ? .88 : rose ? 1.07 : .94;
    utterance.volume = .87;
    const done = () => {
      if (talking !== utterance) return;
      talking = null;
      musicLevel();
    };
    utterance.onend = done;
    utterance.onerror = event => {
      if (event.error !== "canceled" && event.error !== "interrupted") {
        button.setAttribute("aria-label", "Voice unavailable. The line is printed.");
      }
      done();
    };
    talking = utterance;
    musicLevel();
    window.speechSynthesis.speak(utterance);
  }

  function select(next, patch = {}, autoFocus = true) {
    const nextMemory = next === "title" ? {} : { ...memory, ...patch };
    const writing = window.CadillacStory.read(next, nextMemory);
    if (!writing) return;
    cancelSpeech();
    memory = nextMemory;
    scene = next;
    show(writing, autoFocus);
    if (scene === "ending" && memory.end === "mic") {
      music.pause();
      micClick();
    } else playMusic();
  }

  function show(writing, autoFocus) {
    theatre.dataset.scene = scene;
    get("heading").textContent = writing.title;
    get("label").textContent = writing.label;
    get("location").textContent = writing.at;
    get("setup").textContent = writing.setup || "";
    get("after").textContent = writing.after || "";
    get("pause").hidden = scene === "title";
    get("lines").replaceChildren(...(writing.lines || []).map(({ speaker, text }) => {
      const row = create("div", "line");
      const listen = create("button", "hear", "♪");
      listen.setAttribute("aria-label", "Hear " + speaker);
      listen.onclick = () => speak(speaker, text, listen);
      row.append(create("strong", "speaker", speaker), create("p", "", "“" + text + "”"), listen);
      return row;
    }));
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
      sceneImage.alt = window.CadillacStory.titles[picture];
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
      cancelSpeech();
      musicLevel();
      get("resume").focus();
    } else if (!open && dlg.open) {
      dlg.close();
      musicLevel();
      get("pause").focus({ preventScroll: true });
    }
  }

  function targets() {
    if (get("pauseDialog").open) return [get("resume"), get("restart")];
    return [...get("choices").querySelectorAll("button"), ...get("lines").querySelectorAll("button"), get("sound"), ...(scene === "title" ? [] : [get("pause")])];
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

  function poll() {
    requestAnimationFrame(poll);
    if (document.hidden) return;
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

  get("sound").onclick = () => setAudio(!audioOn);
  get("pause").onclick = () => togglePause(true);
  get("resume").onclick = () => togglePause(false);
  get("restart").onclick = () => { togglePause(false); select("title"); };
  get("pauseDialog").addEventListener("cancel", event => { event.preventDefault(); togglePause(false); });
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
    if (document.hidden) {
      cancelSpeech();
      music.pause();
      needsNeutral = true;
    } else if (!(scene === "ending" && memory.end === "mic")) playMusic();
    cancelAnimationFrame(paintFrame);
    if (!document.hidden && !canvas.hidden) paintFrame = requestAnimationFrame(paint);
  });
  select("title", {}, false);
  requestAnimationFrame(poll);
})();
