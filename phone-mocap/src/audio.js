// Short Web Audio tones. Nothing is loaded from a file, and nothing plays until a button is pressed.

let context = null;
let enabled = true;

export function setSoundEnabled(on) {
  enabled = !!on;
  try { sessionStorage.setItem('pip_mocap_sound', enabled ? 'on' : 'off'); } catch (e) { /* private mode */ }
}

export function soundEnabled() {
  return enabled;
}

export function loadSoundPref() {
  try {
    const saved = sessionStorage.getItem('pip_mocap_sound');
    if (saved === 'off') enabled = false;
    if (saved === 'on') enabled = true;
  } catch (e) { /* private mode */ }
  return enabled;
}

function audio() {
  if (!context) context = new AudioContext();
  if (context.state === 'suspended') context.resume();
  return context;
}

export function blip(kind) {
  if (!enabled) return;
  const ctx = audio();
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  const freq = kind === 'go' ? 880 : kind === 'stop' ? 420 : 660;
  const dur = kind === 'go' ? 0.22 : 0.14;
  osc.frequency.setValueAtTime(freq, now);
  if (kind === 'go') osc.frequency.linearRampToValueAtTime(1180, now + 0.16);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(0.07, now + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + dur + 0.02);
}
