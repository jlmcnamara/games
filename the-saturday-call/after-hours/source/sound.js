// Sound for the story: the Suno cue and the recorded voices, mixed in Web Audio.
// House rules this file follows:
//   1. Sound starts by itself. The audio context is made and resumed at page load. If the browser holds it back,
//      the first tap, key or controller button starts it, and the page says so until then.
//   2. Two switches, MUSIC and VOICE & EFFECTS, each on its own, both remembered.
//   3. Every voice is a recording (source/voice/*.mp3, leveled to -16 LUFS). No device text-to-speech, no synthesized effects.
//   4. Music sits near -20 LUFS on the title and -22.5 in the story, and drops 8 dB under a spoken line.
(() => {
  "use strict";
  const media = window.storyMedia;
  const dB = value => Math.pow(10, value / 20);
  const CUE_LUFS = -16.4;                                   // the cue as a file
  const MUSIC = { menu: dB(-20 - CUE_LUFS), play: dB(-22.5 - CUE_LUFS), hush: 0 };
  const DUCK = dB(-8);
  const FAR = dB(-7);                                       // a call heard from another room
  const LOOP = [0.11, 59.98];                               // the cue between its first note and the end of its fade
  const STORE = { music: "saturday-call.music", voice: "saturday-call.voice" };

  const want = { music: true, voice: true };
  try {
    want.music = localStorage.getItem(STORE.music) !== "off";
    want.voice = localStorage.getItem(STORE.voice) !== "off";
  } catch {}

  let ctx = null, master = null, musicGain = null, voiceGain = null, lastNode = null;
  let musicBuffer = null, musicSource = null, musicLoading = false;
  let mood = "menu";
  let queue = [], current = null, timer = 0, serial = 0;
  let hidden = false;
  const buffers = new Map();
  const listeners = new Set();
  const said = [];

  function bytes(base64) {
    const text = atob(base64), data = new Uint8Array(text.length);
    for (let i = 0; i < text.length; i++) data[i] = text.charCodeAt(i);
    return data.buffer;
  }
  function decode(base64) {
    return new Promise((resolve, reject) => {
      try {
        const pending = ctx.decodeAudioData(bytes(base64), resolve, reject);
        if (pending && pending.then) pending.then(resolve, reject);
      } catch (error) { reject(error); }
    });
  }

  function boot() {
    if (ctx) return ctx;
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return null;
    try {
      ctx = new AudioContext({ latencyHint: "interactive" });
      // Soft ceiling: untouched up to 0.8 of full scale, rounded off above it, so a voice peak over music never clips.
      // The curve is drawn for signals from -2 to 2, and a shaper reads -1 to 1, so the signal is halved on the way in.
      const ceiling = ctx.createWaveShaper(), curve = new Float32Array(2049), knee = 0.8;
      for (let i = 0; i < curve.length; i++) {
        const x = (i / (curve.length - 1)) * 4 - 2, a = Math.abs(x);
        curve[i] = Math.sign(x) * (a <= knee ? a : knee + (1 - knee) * Math.tanh((a - knee) / (1 - knee)));
      }
      ceiling.curve = curve;
      const into = ctx.createGain();
      into.gain.value = 0.5;
      master = ctx.createGain(); master.gain.value = 1;
      master.connect(into); into.connect(ceiling); ceiling.connect(ctx.destination);
      lastNode = ceiling;
      musicGain = ctx.createGain(); musicGain.gain.value = 0; musicGain.connect(master);
      voiceGain = ctx.createGain(); voiceGain.gain.value = 1; voiceGain.connect(master);
      ctx.onstatechange = stateChanged;
      wake();
    } catch { ctx = null; }
    return ctx;
  }

  // Ask the browser to let sound run. Safe to call every frame: it does nothing once sound is running.
  function wake() {
    if (!ctx || hidden || ctx.state === "running" || ctx.state === "closed") return;
    if (!want.music && !want.voice) return;
    try { const pending = ctx.resume(); if (pending && pending.catch) pending.catch(() => {}); } catch {}
  }
  function running() { return !!ctx && ctx.state === "running"; }
  function blocked() { return !!ctx && !hidden && !running() && (want.music || want.voice); }
  function stateChanged() {
    if (running()) { refreshMusic(); pump(); }
    for (const listener of listeners) { try { listener(status()); } catch {} }
  }

  // Somebody is talking, or is about to: the music stays down through the gaps of a conversation instead of pumping.
  function talking() { return !!(current && (current.key || queue.some(item => item.key))); }
  function musicTarget() {
    if (!want.music || hidden) return 0;
    return MUSIC[mood] * (talking() ? DUCK : 1);
  }
  function refreshMusic() {
    if (!ctx) return;
    if (want.music && !musicBuffer && !musicLoading && media.track) {
      musicLoading = true;
      decode(media.track).then(buffer => { musicBuffer = buffer; refreshMusic(); }, () => { musicLoading = false; });
    }
    const now = ctx.currentTime, target = musicTarget();
    if (musicBuffer && !musicSource && want.music && running()) {
      musicSource = ctx.createBufferSource();
      musicSource.buffer = musicBuffer;
      musicSource.loop = true;
      musicSource.loopStart = LOOP[0];
      musicSource.loopEnd = Math.min(LOOP[1], musicBuffer.duration);
      musicSource.connect(musicGain);
      musicGain.gain.setValueAtTime(0.0001, now);
      try { musicSource.start(now + 0.02, LOOP[0]); } catch { musicSource = null; }
    }
    if (musicSource && !want.music) {
      const old = musicSource; musicSource = null;
      musicGain.gain.cancelScheduledValues(now);
      musicGain.gain.setTargetAtTime(0, now, 0.08);
      try { old.stop(now + 0.5); } catch {}
      return;
    }
    // down fast when a line starts, back up slowly when the talking stops
    const falling = target < musicGain.gain.value;
    musicGain.gain.cancelScheduledValues(now);
    musicGain.gain.setTargetAtTime(target, now, falling ? (mood === "hush" ? 0.22 : 0.07) : 0.45);
  }
  function setMood(next) { if (MUSIC[next] === undefined) return; mood = next; refreshMusic(); }

  function load(key) {
    if (!ctx || !media.voice || !media.voice[key]) return Promise.reject(new Error("no take: " + key));
    if (!buffers.has(key)) buffers.set(key, decode(media.voice[key]).catch(error => { buffers.delete(key); throw error; }));
    return buffers.get(key);
  }
  // Decode the takes a scene is about to need, and let go of the ones it no longer does (a decoded line is about 0.2 MB a second).
  function prepare(keys) {
    const keep = new Set(keys.filter(Boolean));
    if (current && current.key) keep.add(current.key);
    for (const key of [...buffers.keys()]) if (!keep.has(key)) buffers.delete(key);
    if (ctx && want.voice) for (const key of keep) load(key).catch(() => {});
  }

  function finish(item, completed) {
    if (current !== item) return;
    current = null;
    clearTimeout(timer);
    if (item.source) { item.source.onended = null; try { item.source.stop(); } catch {} }
    try { item.onend && item.onend(completed); } catch {}
    refreshMusic();
  }
  // One line at a time. Each queued item is a recorded take, or a silent beat for a printed line nobody says aloud.
  function pump() {
    if (current || !queue.length || hidden) return;
    if (!ctx || !running() || !want.voice) return;
    const item = queue.shift();
    current = item;
    const id = ++serial;
    refreshMusic();
    const begin = buffer => {
      if (current !== item || serial !== id) return;
      const start = ctx.currentTime + (item.delay || 0) + 0.03;
      const hold = buffer ? buffer.duration : (item.beat || 1);
      if (buffer) {
        const source = ctx.createBufferSource(), level = ctx.createGain();
        source.buffer = buffer; level.gain.value = item.gain || 1;
        source.connect(level); level.connect(voiceGain);
        item.source = source; item.buffer = buffer;
        try { source.start(start); } catch {}
        said.push(item.key); if (said.length > 40) said.shift();
      }
      refreshMusic();
      const lead = Math.max(0, (start - ctx.currentTime) * 1000);
      timer = setTimeout(() => {
        if (current !== item) return;
        try { item.onstart && item.onstart(); } catch {}
        refreshMusic();
        timer = setTimeout(() => { finish(item, true); pump(); }, hold * 1000 + (item.after === undefined ? 280 : item.after * 1000));
      }, lead);
    };
    if (item.key) load(item.key).then(begin, () => { finish(item, false); pump(); });
    else begin(null);
  }
  function stopVoice() {
    queue = [];
    if (current) finish(current, false);
  }
  // say(key, {cut, ifIdle, gain, delay, after, onstart, onend}); pass key null with beat seconds for a silent beat.
  function say(key, options = {}) {
    if (!ctx || !want.voice) return false;
    if (options.ifIdle && (current || queue.length)) return false;
    if (options.cut) stopVoice();
    queue.push({ key, ...options });
    pump();
    return true;
  }
  function idle() { return !current && !queue.length; }

  function set(kind, on) {
    want[kind] = !!on;
    try { localStorage.setItem(STORE[kind], on ? "on" : "off"); } catch {}
    if (kind === "voice" && !on) stopVoice();
    if (on) { boot(); wake(); }
    refreshMusic();
    for (const listener of listeners) { try { listener(status()); } catch {} }
  }
  function setHidden(value) {
    hidden = value;
    if (!ctx) return;
    if (hidden) { stopVoice(); try { ctx.suspend(); } catch {} }
    else wake();
  }
  function status() {
    return {
      music: want.music, voice: want.voice, context: ctx ? ctx.state : "none", blocked: blocked(),
      playingMusic: !!musicSource, musicLevel: musicGain ? musicGain.gain.value : 0,
      speaking: current ? current.key || "(beat)" : null, queued: queue.length, mood, said: said.slice()
    };
  }

  window.StorySound = {
    boot, wake, blocked, running, set, setMood, setHidden, say, stopVoice, prepare, idle, status,
    get music() { return want.music; },
    get voice() { return want.voice; },
    levels: { MUSIC, DUCK, FAR },
    onchange(listener) { listeners.add(listener); },
    get context() { return ctx; },
    get output() { return lastNode; }                        // the last node before the speakers, for measuring the mix
  };
})();
