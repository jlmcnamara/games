(() => {
  "use strict";

  const BEAT = 60 / 112;
  const SWING = 0.64;
  const SCORE = [
    // Bass line, four-note piano voicing, and a sparse top line.
    [[41, 45, 48, 50], [57, 60, 62, 67], [[0.65, 72], [1.65, 69], [2.65, 67]]],
    [[38, 41, 45, 46], [53, 57, 60, 64], [[0.65, 65], [2, 64], [3.65, 60]]],
    [[43, 46, 50, 52], [58, 62, 65, 69], [[0.65, 67], [1.65, 70], [3, 74]]],
    [[36, 40, 43, 47], [58, 62, 64, 69], [[1.65, 72], [2.65, 69], [3.65, 67]]],
    [[41, 48, 51, 54], [57, 60, 63, 67], [[0.65, 65], [1.65, 69], [3, 75]]],
    [[46, 50, 53, 52], [56, 60, 62, 65], [[0.65, 74], [2, 72], [3.65, 70]]],
    [[45, 48, 52, 44], [55, 60, 64, 67], [[0.65, 72], [1.65, 76], [2.65, 74]]],
    [[38, 42, 45, 42], [54, 60, 64, 69], [[1, 69], [2.65, 66]]],
    [[43, 46, 50, 49], [58, 62, 65, 69], [[0.65, 67], [1.65, 70], [3, 74]]],
    [[36, 40, 43, 45], [58, 62, 64, 69], [[1, 72], [2.65, 67]]],
    [[46, 50, 53, 54], [57, 60, 62, 65], [[0.65, 65], [1.65, 69], [3, 72]]],
    [[47, 50, 53, 52], [56, 59, 62, 65], [[0.65, 71], [2, 68], [3.65, 65]]],
    [[48, 45, 41, 42], [57, 60, 62, 67], [[0.65, 69], [1.65, 67], [3, 65]]],
    [[43, 46, 38, 41], [54, 60, 62, 69], [[0.65, 66], [1.65, 69], [3, 72]]],
    [[43, 46, 48, 47], [58, 62, 65, 69], [[0.65, 74], [1.65, 72], [2.65, 70]]],
    [[36, 43, 46, 40], [58, 61, 64, 69], [[0.65, 69], [2, 67], [3.65, 64]]],
  ];

  const CUES = {
    select:  [[81, 0, 0.08, 0.035]],
    seat:    [[64, 0, 0.20, 0.11], [71, 0.055, 0.21, 0.085]],
    perfect: [[67, 0, 0.22, 0.12], [72, 0.065, 0.26, 0.105], [76, 0.12, 0.34, 0.095]],
    lost:    [[55, 0, 0.21, 0.115], [51, 0.11, 0.38, 0.1]],
    invalid: [[43, 0, 0.08, 0.11], [48, 0.085, 0.075, 0.07]],
    end:     [[53, 0, 0.54, 0.13], [64, 0.045, 0.48, 0.09], [69, 0.12, 0.5, 0.11], [74, 0.22, 0.64, 0.09]],
    arrival: [[77, 0, 0.14, 0.065], [72, 0.09, 0.16, 0.05]],
  };
  const HZ = midi => 440 * 2 ** ((midi - 69) / 12);
  const groupNames = new Intl.NumberFormat("en-US");
  const spokenCounts = ["", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];
  const auntieSignoffs = ["C'mon in, hon.", "Right this way, sweetheart.", "I gotcha right ovah here."];
  const auntieVoice = /\b(Allison|Aria|Ava|Emma|Jane|Jenny|Joanna|Kathy|Kimberly|Michelle|Monica|Nancy|Salli|Samantha|Sara|Susan|Victoria|Zira)\b|Google US English/i;
  const lotVoice = /\b(Alex|David|Fred|Mark|Matthew|Ralph|Tom)\b/i;

  function preferredVoice(speech, match) {
    const voices = speech.getVoices().filter(option => option.lang.toLowerCase() === "en-us");
    return voices.find(option => option.localService && match.test(option.name)) ||
      voices.find(option => match.test(option.name)) || voices.find(option => option.localService) || voices[0];
  }

  class SupperAudio {
    constructor() {
      this.context = null;
      this.muted = false;
      this.paused = false;
      this.step = 0;
      this.nextBeat = 0;
      this.timer = null;
      this.announcementTimer = null;
      this.feedbackTimes = {};
      this.auntieCallCount = 0;
      this.utterance = null;
      this.lineUtterance = null;
    }

    start() {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return;
      try {
        if (!this.context) this.buildGraph(new AudioContext());
        if (this.muted || this.paused) return;
        if (this.context.state === "suspended" || this.context.state === "interrupted") {
          this.context.resume().catch(() => {});
        }
        if (!this.bus) this.openBus();
        if (this.timer === null) {
          this.nextBeat = this.context.currentTime + 0.08;
          this.timer = window.setInterval(() => this.schedule(), 40);
          this.schedule();
        }
      } catch {
        // The visual and caption feedback still conveys every audio cue.
      }
    }

    buildGraph(context) {
      this.context = context;
      this.master = context.createGain();
      this.master.gain.value = 0.62;
      const limiter = context.createDynamicsCompressor();
      limiter.threshold.value = -16;
      limiter.knee.value = 12;
      limiter.ratio.value = 4;
      limiter.attack.value = 0.006;
      limiter.release.value = 0.2;
      this.master.connect(limiter).connect(context.destination);

      let random = 0x29b76f;
      const white = () => {
        random = (Math.imul(1664525, random) + 1013904223) >>> 0;
        return random / 2147483648 - 1;
      };

      this.noiseBuffer = context.createBuffer(1, context.sampleRate, context.sampleRate);
      const noise = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < noise.length; i++) noise[i] = white();

      this.room = context.createBuffer(2, Math.floor(context.sampleRate * 0.62), context.sampleRate);
      for (let channel = 0; channel < this.room.numberOfChannels; channel++) {
        const reflections = this.room.getChannelData(channel);
        for (let i = 0; i < reflections.length; i++) {
          reflections[i] = white() * (1 - i / reflections.length) ** 3.5;
        }
      }

      this.bassWave = context.createPeriodicWave(
        new Float32Array(7),
        Float32Array.of(0, 1, 0.44, 0.27, 0.13, 0.075, 0.05)
      );
    }

    openBus() {
      const context = this.context;
      const gate = context.createGain();
      const music = context.createGain();
      const effects = context.createGain();
      const room = context.createConvolver();
      const wet = context.createGain();
      gate.gain.value = 0;
      gate.gain.linearRampToValueAtTime(1, context.currentTime + 0.035);
      music.gain.value = 0.42;
      effects.gain.value = 0.66;
      wet.gain.value = 0.21;
      room.buffer = this.room;
      music.connect(gate);
      music.connect(room).connect(wet).connect(gate);
      effects.connect(gate);
      gate.connect(this.master);
      this.bus = { gate, music, effects };
    }

    closeBus() {
      window.clearInterval(this.timer);
      this.timer = null;
      this.cancelAnnouncement();
      if (!this.bus) return;
      const { gate } = this.bus;
      const now = this.context.currentTime;
      gate.gain.cancelScheduledValues(now);
      gate.gain.setTargetAtTime(0, now, 0.006);
      window.setTimeout(() => gate.disconnect(), 70);
      this.bus = null;
      this.feedbackTimes = {};
    }

    setMuted(muted) {
      if (this.muted === Boolean(muted)) return;
      this.muted = Boolean(muted);
      if (this.muted) {
        this.stopLine();
        this.closeBus();
      } else {
        this.start();
      }
    }

    setPaused(paused) {
      if (this.paused === Boolean(paused)) return;
      this.paused = Boolean(paused);
      if (this.paused) {
        this.closeBus();
      } else {
        this.stopLine();
        this.start();
      }
    }

    note(midi, time, duration, volume, type, bus) {
      const context = this.context;
      const gain = context.createGain();
      const frequencies = type === "piano" ? [[1, 0.68], [2.003, 0.2], [3.008, 0.09]] : [[1, 1]];
      gain.gain.value = 0.0001;
      gain.gain.setValueAtTime(0.0001, time);
      gain.gain.exponentialRampToValueAtTime(volume, time + 0.012);
      gain.gain.exponentialRampToValueAtTime(volume * 0.35, time + Math.min(0.075, duration * 0.48));
      gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);
      gain.connect(bus);

      let activePartials = frequencies.length;
      for (const [ratio, weight] of frequencies) {
        const oscillator = context.createOscillator();
        if (type === "bass") oscillator.setPeriodicWave(this.bassWave);
        else oscillator.type = type === "bell" ? "triangle" : "sine";
        oscillator.frequency.value = HZ(midi) * ratio;

        let partial = null;
        if (weight !== 1) {
          partial = context.createGain();
          partial.gain.setValueAtTime(weight, time);
          if (ratio > 1) partial.gain.exponentialRampToValueAtTime(weight * 0.18, time + duration * 0.55);
          oscillator.connect(partial).connect(gain);
        } else {
          oscillator.connect(gain);
        }

        oscillator.onended = () => {
          partial?.disconnect();
          if (--activePartials === 0) gain.disconnect();
        };
        oscillator.start(time);
        oscillator.stop(time + duration + 0.02);
      }
    }

    texture(time, duration, volume, frequency, width, bus, attack = 0.012) {
      const context = this.context;
      const source = context.createBufferSource();
      const filter = context.createBiquadFilter();
      const gain = context.createGain();
      source.buffer = this.noiseBuffer;
      filter.type = "bandpass";
      filter.frequency.value = frequency;
      filter.Q.value = width;
      gain.gain.setValueAtTime(0.0001, time);
      gain.gain.exponentialRampToValueAtTime(volume, time + attack);
      gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);
      source.connect(filter).connect(gain).connect(bus);
      source.start(time, (time * 0.378) % 0.42);
      source.stop(time + duration + 0.01);
      source.onended = () => gain.disconnect();
    }

    schedule() {
      const context = this.context;
      if (!this.bus || context.state !== "running") return;
      const now = context.currentTime;
      if (this.nextBeat < now - 0.12) this.nextBeat = now + 0.026;
      while (this.nextBeat < now + 0.14) {
        this.performBeat(Math.max(this.nextBeat, now + 0.004), this.step);
        this.step = (this.step + 1) % (SCORE.length * 4);
        this.nextBeat += BEAT;
      }
    }

    performBeat(time, step) {
      const [bass, chord, lead] = SCORE[Math.floor(step / 4)];
      const beat = step % 4;
      const { music } = this.bus;
      this.note(bass[beat], time, BEAT * (beat % 2 ? 0.62 : 0.81), beat === 0 ? 0.125 : 0.091, "bass", music);
      this.texture(time, beat % 2 ? 0.26 : 0.16, beat % 2 ? 0.096 : 0.055, beat % 2 ? 2650 : 3900, 0.85, music, 0.022);
      if (beat % 2) this.texture(time + BEAT * SWING, 0.115, 0.05, 5250, 1.2, music);
      const chordOffbeat = beat === 2 && Math.floor(step / 4) % 4 !== 1;
      if (beat === 0 || chordOffbeat || (beat === 3 && Math.floor(step / 4) % 4 === 1)) {
        const chordTime = time + (chordOffbeat ? BEAT * SWING : 0.027);
        chord.forEach((pitch, i) => this.note(pitch, chordTime + i * 0.009, 0.48, (i === 3 ? 0.042 : 0.034), "piano", music));
      }
      for (const [at, pitch] of lead) {
        if (Math.floor(at) === beat) {
          const offset = at % 1 ? SWING * BEAT : 0.018;
          this.note(pitch, time + offset, 0.29 + (beat % 2) * 0.1, 0.072, "piano", music);
        }
      }
    }

    play(type) {
      if (!this.bus || this.context.state !== "running") return;
      const cue = CUES[type];
      const now = this.context.currentTime;
      if (!cue || now - (this.feedbackTimes[type] ?? -Infinity) < 0.07) return;
      this.feedbackTimes[type] = now;
      for (const [pitch, offset, duration, level] of cue) {
        this.note(pitch, now + offset + 0.007, duration, level, type === "arrival" ? "bell" : "piano", this.bus.effects);
      }
    }

    call(party, table) {
      if (!this.bus || this.context.state !== "running") return;
      this.stopLine();
      this.cancelAnnouncement();
      const effects = this.bus.effects;
      const now = this.context.currentTime;
      this.texture(now + 0.012, 0.18, 0.19, 1750, 1.65, effects);
      this.note(65, now + 0.02, 0.19, 0.065, "bell", effects);

      if (!window.speechSynthesis || !window.SpeechSynthesisUtterance || !party?.size || !table?.room) return;
      this.announcementTimer = window.setTimeout(() => {
        this.announcementTimer = null;
        if (!this.bus) return;
        const family = party.name ? `${party.name}, ` : "";
        const count = spokenCounts[party.size] || groupNames.format(party.size);
        const signoff = auntieSignoffs[this.auntieCallCount % auntieSignoffs.length];
        this.auntieCallCount++;
        const message = new window.SpeechSynthesisUtterance(
          `${family}pahty of ${count}. ${table.room}! ${signoff}`
        );
        message.lang = "en-US";
        message.rate = 0.89;
        message.pitch = 0.87;
        message.volume = 0.34;
        const voice = preferredVoice(window.speechSynthesis, auntieVoice);
        if (voice) message.voice = voice;
        message.onend = () => {
          if (this.utterance !== message) return;
          this.utterance = null;
          if (this.bus) this.texture(this.context.currentTime + 0.007, 0.115, 0.115, 1580, 1.7, this.bus.effects);
        };
        message.onerror = () => {
          if (this.utterance === message) this.utterance = null;
        };
        this.utterance = message;
        try {
          window.speechSynthesis.speak(message);
        } catch {
          this.utterance = null;
        }
      }, 110);
    }

    line(spokenText, onUnavailable, speaker) {
      const speech = window.speechSynthesis;
      const text = typeof spokenText === "string" ? spokenText.trim() : "";
      if (this.muted || !text || !speech || !window.SpeechSynthesisUtterance) return false;
      this.stopLine();
      this.cancelAnnouncement();

      const message = new window.SpeechSynthesisUtterance(text);
      const isJo = speaker === "jo";
      message.lang = "en-US";
      message.rate = isJo ? 0.89 : 1.03;
      message.pitch = isJo ? 0.87 : 0.86;
      message.volume = 0.57;
      const voice = preferredVoice(speech, isJo ? auntieVoice : lotVoice);
      if (voice) message.voice = voice;
      const finish = () => {
        if (this.lineUtterance !== message) return false;
        this.lineUtterance = null;
        return true;
      };
      message.onend = finish;
      message.onerror = () => {
        if (finish()) onUnavailable?.();
      };

      this.lineUtterance = message;
      try {
        speech.speak(message);
        return true;
      } catch {
        finish();
        return false;
      }
    }

    stopLine() {
      if (!this.lineUtterance) return;
      this.lineUtterance = null;
      window.speechSynthesis?.cancel();
    }

    cancelAnnouncement() {
      window.clearTimeout(this.announcementTimer);
      this.announcementTimer = null;
      if (!this.utterance) return;
      this.utterance = null;
      window.speechSynthesis?.cancel();
    }
  }

  window.SupperAudio = SupperAudio;
})();
