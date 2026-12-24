// Cozy Acoustic Christmas Morning Music-Box, Sleigh-Bell & Holiday Swing Audio Engine

function midiToFreq(m) {
  return 440 * Math.pow(2, (m - 69) / 12);
}

// Warm F-major joyful Christmas morning chord progression + music-box sparkle!
const HOLIDAY_BASS = [53, 53, 50, 50, 55, 55, 48, 52]; // F -> Dm -> G -> C
const HOLIDAY_MELODY = [
  69, 72, 74, 72, 69, 65, 67, 69,
  72, 74, 77, 74, 72, 69, 67, 72,
  74, 77, 79, 77, 74, 72, 69, 67,
  65, 69, 72, 77, 76, 74, 72, 69,
];

export class HolidayAudio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.musicBus = null;
    this.sfxBus = null;
    this.noiseBuf = null;
    this.muted = false;
    this.playing = false;
    this.nextNoteTime = 0;
    this.stepIdx = 0;
    this.feverLevel = 0;
    this.lastWindStep = -1;
  }

  ensureContext() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AC();

      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.88;

      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.knee.value = 18;
      comp.ratio.value = 3.5;

      this.musicBus = this.ctx.createGain();
      this.musicBus.gain.value = 0.62;
      this.sfxBus = this.ctx.createGain();
      this.sfxBus.gain.value = 0.94;

      this.musicBus.connect(comp);
      this.sfxBus.connect(comp);
      comp.connect(this.master);
      this.master.connect(this.ctx.destination);

      const len = Math.floor(this.ctx.sampleRate * 1.2);
      this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  setMuted(m) {
    this.muted = !!m;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.muted ? 0 : 0.88, this.ctx.currentTime, 0.02);
    }
  }

  toggleMute() {
    this.setMuted(!this.muted);
    return this.muted;
  }

  startMusic() {
    this.ensureContext();
    this.playing = true;
    this.stepIdx = 0;
    this.nextNoteTime = this.ctx.currentTime + 0.06;
    this.feverLevel = 0;
  }

  stopMusic() {
    this.playing = false;
  }

  update(feverLevel = 0) {
    if (!this.playing || !this.ctx) return;
    this.feverLevel = feverLevel;
    const bpm = 114 + feverLevel * 14;
    const stepDur = (60 / bpm) * 0.5; // Eighth notes
    const now = this.ctx.currentTime;

    while (this.nextNoteTime < now + 0.14) {
      this._scheduleHolidayStep(this.stepIdx, this.nextNoteTime, stepDur);
      this.nextNoteTime += stepDur;
      this.stepIdx++;
    }
  }

  _scheduleHolidayStep(step, time, stepDur) {
    const barStep = step % 8;
    const barIdx = Math.floor(step / 8);

    // 1. Warm Pizzicato Upright Bass on beats 1 & 3 (steps 0, 4)
    if (barStep === 0 || barStep === 4) {
      const midi = HOLIDAY_BASS[(barIdx * 2 + (barStep === 4 ? 1 : 0)) % HOLIDAY_BASS.length];
      this._playPizzBass(time, midiToFreq(midi - 12), stepDur * 1.8, 0.24);
    }

    // 2. Crisp Sleigh-Bell Shimmer on every quarter beat (plus jolly off-beats in Fever!)
    if (barStep % 2 === 0 || (this.feverLevel > 0.35 && barStep % 2 === 1)) {
      this._playSleighBell(time, barStep % 4 === 2 ? 0.12 : 0.075);
    }

    // 3. Soft Holiday Woodblock / Brushed Snare on beats 2 & 4
    if (barStep === 2 || barStep === 6) {
      this._playBrushTick(time, 0.13);
    }

    // 4. Sparkling Swiss Celesta / Music-Box Holiday Melody
    const melMidi = HOLIDAY_MELODY[step % HOLIDAY_MELODY.length];
    if (barStep % 2 === 0 || step % 4 === 3) {
      this._playCelesta(time, midiToFreq(melMidi), stepDur * 1.7, 0.12 + this.feverLevel * 0.04, this.musicBus);
    }
  }

  _playPizzBass(time, freq, dur, vol) {
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, time);
    g.gain.setValueAtTime(0.0001, time);
    g.gain.linearRampToValueAtTime(vol, time + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0008, time + dur);
    osc.connect(g);
    g.connect(this.musicBus);
    osc.start(time);
    osc.stop(time + dur + 0.03);
  }

  _playSleighBell(time, vol, bus = null) {
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 7800;
    bp.Q.value = 3.2;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, time);
    g.gain.linearRampToValueAtTime(vol, time + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0008, time + 0.08);
    src.connect(bp);
    bp.connect(g);
    g.connect(bus || this.musicBus);
    src.start(time);
    src.stop(time + 0.09);
  }

  _playBrushTick(time, vol) {
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 2600;
    bp.Q.value = 1.4;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, time);
    g.gain.linearRampToValueAtTime(vol, time + 0.005);
    g.gain.exponentialRampToValueAtTime(0.001, time + 0.08);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.musicBus);
    src.start(time);
    src.stop(time + 0.09);
  }

  _playCelesta(time, freq, dur, vol, bus = null) {
    if (!Number.isFinite(freq) || freq <= 0) return;
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    const over = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    over.type = 'triangle';
    osc.frequency.setValueAtTime(freq, time);
    over.frequency.setValueAtTime(freq * 2, time);
    const og = ctx.createGain();
    og.gain.value = 0.22;
    g.gain.setValueAtTime(0.0001, time);
    g.gain.linearRampToValueAtTime(vol, time + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0008, time + dur);
    osc.connect(g);
    over.connect(og);
    og.connect(g);
    g.connect(bus || this.sfxBus);
    osc.start(time);
    over.start(time);
    osc.stop(time + dur + 0.03);
    over.stop(time + dur + 0.03);
  }

  // ---- JUICY HOLIDAY UNWRAPPING FOLEY ----

  // Silky Satin Ribbon Pull + Box Lid POP + Sparkling Celesta Chord!
  playRibbonPop(streak = 1) {
    this.ensureContext();
    const t = this.ctx.currentTime;
    // Satin zzzip
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1400, t);
    bp.frequency.exponentialRampToValueAtTime(4200, t + 0.14);
    bp.Q.value = 1.6;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.24, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.sfxBus);
    src.start(t);
    src.stop(t + 0.18);

    // Joyful box lid POP!
    const pop = this.ctx.createOscillator();
    const pg = this.ctx.createGain();
    pop.type = 'sine';
    pop.frequency.setValueAtTime(220, t + 0.04);
    pop.frequency.exponentialRampToValueAtTime(520, t + 0.11);
    pg.gain.setValueAtTime(0.28, t + 0.04);
    pg.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
    pop.connect(pg);
    pg.connect(this.sfxBus);
    pop.start(t + 0.04);
    pop.stop(t + 0.16);

    const lift = Math.min(7, Math.floor(streak / 2));
    [0, 4, 7, 12].forEach((semi, i) => {
      this._playCelesta(t + 0.05 + i * 0.028, midiToFreq(65 + lift + semi), 0.34, 0.18, this.sfxBus);
    });
    this._playSleighBell(t + 0.06, 0.22, this.sfxBus);
  }

  // Hollow Cedar Chest Knock + Wax Seal Crack!
  playChestCrack(step = 0, opened = false) {
    this.ensureContext();
    const t = this.ctx.currentTime;
    const knock = this.ctx.createOscillator();
    const kg = this.ctx.createGain();
    knock.type = 'triangle';
    knock.frequency.setValueAtTime(290 + step * 95, t);
    knock.frequency.exponentialRampToValueAtTime(115, t + 0.065);
    kg.gain.setValueAtTime(0.32, t);
    kg.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
    knock.connect(kg);
    kg.connect(this.sfxBus);
    knock.start(t);
    knock.stop(t + 0.09);

    if (opened) {
      this.playRibbonPop(step + 3);
    } else {
      this._playCelesta(t, midiToFreq(69 + step * 3), 0.18, 0.14, this.sfxBus);
    }
  }

  // Swiss Music-Box Brass Key Ratchet Tick while Holding!
  playWindProgress(progress) {
    if (!Number.isFinite(progress)) return;
    const clamped = Math.max(0, Math.min(1, progress));
    const step = Math.floor(clamped * 8);
    if (step === this.lastWindStep || step < 0) return;
    this.lastWindStep = step;
    this.ensureContext();
    const t = this.ctx.currentTime;
    const scale = [0, 2, 4, 5, 7, 9, 11, 12, 14];
    const semi = scale[Math.min(scale.length - 1, step)];
    this._playCelesta(t, midiToFreq(65 + semi), 0.16, 0.15, this.sfxBus);
  }

  resetWindStep() {
    this.lastWindStep = -1;
  }

  playMusicBoxPop() {
    this.ensureContext();
    const t = this.ctx.currentTime;
    // Playful jack-in-the-box spring BOING + shimmering holiday fanfare!
    const boing = this.ctx.createOscillator();
    const bg = this.ctx.createGain();
    boing.type = 'triangle';
    boing.frequency.setValueAtTime(240, t);
    boing.frequency.exponentialRampToValueAtTime(580, t + 0.14);
    boing.frequency.exponentialRampToValueAtTime(380, t + 0.24);
    bg.gain.setValueAtTime(0.24, t);
    bg.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
    boing.connect(bg);
    bg.connect(this.sfxBus);
    boing.start(t);
    boing.stop(t + 0.3);

    [0, 4, 7, 11, 12, 16].forEach((semi, i) => {
      this._playCelesta(t + 0.04 + i * 0.028, midiToFreq(65 + semi), 0.45, 0.18, this.sfxBus);
    });
    this._playSleighBell(t + 0.04, 0.26, this.sfxBus);
  }

  // Flicking Krampus's Naughty Coal Box cleanly off the table!
  playCoalToss() {
    this.ensureContext();
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(340, t);
    osc.frequency.exponentialRampToValueAtTime(1120, t + 0.19);
    g.gain.setValueAtTime(0.22, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
    osc.connect(g);
    g.connect(this.sfxBus);
    osc.start(t);
    osc.stop(t + 0.24);

    [7, 12].forEach((semi, i) => {
      this._playCelesta(t + 0.08 + i * 0.04, midiToFreq(65 + semi), 0.28, 0.18, this.sfxBus);
    });
  }

  // Accidentally opening a Krampus Coal Prank Box -> Comical Soot POOF + Tuba!
  playCoalSoot() {
    this.ensureContext();
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(920, t);
    lp.frequency.exponentialRampToValueAtTime(220, t + 0.28);
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(0.32, t);
    ng.gain.exponentialRampToValueAtTime(0.001, t + 0.32);
    src.connect(lp);
    lp.connect(ng);
    ng.connect(this.sfxBus);
    src.start(t);
    src.stop(t + 0.35);

    const tuba = this.ctx.createOscillator();
    const flt = this.ctx.createBiquadFilter();
    const tg = this.ctx.createGain();
    tuba.type = 'sawtooth';
    tuba.frequency.setValueAtTime(185, t + 0.04);
    tuba.frequency.linearRampToValueAtTime(132, t + 0.36);
    flt.type = 'lowpass';
    flt.frequency.value = 540;
    tg.gain.setValueAtTime(0.2, t + 0.04);
    tg.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
    tuba.connect(flt);
    flt.connect(tg);
    tg.connect(this.sfxBus);
    tuba.start(t + 0.04);
    tuba.stop(t + 0.45);
  }

  playFinaleFanfare(coalEnding = false) {
    this.ensureContext();
    const t = this.ctx.currentTime;
    if (coalEnding) {
      [60, 59, 58, 57].forEach((m, i) => {
        const osc = this.ctx.createOscillator();
        const flt = this.ctx.createBiquadFilter();
        const g = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(midiToFreq(m - 12), t + i * 0.22);
        flt.type = 'lowpass';
        flt.frequency.value = 620;
        g.gain.setValueAtTime(0.2, t + i * 0.22);
        g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.22 + (i === 3 ? 0.65 : 0.2));
        osc.connect(flt);
        flt.connect(g);
        g.connect(this.sfxBus);
        osc.start(t + i * 0.22);
        osc.stop(t + i * 0.22 + 0.7);
      });
    } else {
      [0, 4, 7, 12, 16, 19, 24].forEach((semi, i) => {
        this._playCelesta(t + i * 0.055, midiToFreq(65 + semi), 0.85, 0.19, this.sfxBus);
      });
      this._playSleighBell(t + 0.15, 0.28, this.sfxBus);
      this._playSleighBell(t + 0.35, 0.24, this.sfxBus);
    }
  }
}
