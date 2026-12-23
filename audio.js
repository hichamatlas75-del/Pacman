/**
 * PAC-PULSE — Moteur Audio Procédural Haut de Gamme (Web Audio API)
 * Zéro dépendance externe, latence quasi nulle, compression dynamique et écho spatial.
 */
class SoundEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.sfxBus = null;
    this.musicBus = null;
    this.delaySend = null;
    this.muted = false;
    this.musicEnabled = true;
    this.wakaToggle = false;
    this.pulseTimer = 0;
    this.pulseStep = 0;

    try {
      const savedMute = localStorage.getItem('pacpulse_muted');
      const savedMusic = localStorage.getItem('pacpulse_music');
      if (savedMute === '1') this.muted = true;
      if (savedMusic === '0') this.musicEnabled = false;
    } catch (_) {}
  }

  init() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();

    // Compresseur dynamique pour un mix propre et percutant
    const compressor = this.ctx.createDynamicsCompressor();
    compressor.threshold.value = -14;
    compressor.knee.value = 18;
    compressor.ratio.value = 4;
    compressor.attack.value = 0.004;
    compressor.release.value = 0.16;

    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.78;
    this.master.connect(compressor);
    compressor.connect(this.ctx.destination);

    this.sfxBus = this.ctx.createGain();
    this.sfxBus.gain.value = 0.95;
    this.sfxBus.connect(this.master);

    this.musicBus = this.ctx.createGain();
    this.musicBus.gain.value = this.musicEnabled ? 0.32 : 0;
    this.musicBus.connect(this.master);

    // Écho spatial filtré pour un rendu moderne "studio"
    const delayL = this.ctx.createDelay(0.5);
    const delayR = this.ctx.createDelay(0.5);
    delayL.delayTime.value = 0.135;
    delayR.delayTime.value = 0.205;

    const fbL = this.ctx.createGain();
    const fbR = this.ctx.createGain();
    fbL.gain.value = 0.24;
    fbR.gain.value = 0.22;

    const damp = this.ctx.createBiquadFilter();
    damp.type = 'lowpass';
    damp.frequency.value = 2600;

    this.delaySend = this.ctx.createGain();
    this.delaySend.gain.value = 0.22;

    this.delaySend.connect(damp);
    damp.connect(delayL);
    damp.connect(delayR);
    delayL.connect(fbL);
    fbL.connect(delayR);
    delayR.connect(fbR);
    fbR.connect(delayL);

    if (this.ctx.createStereoPanner) {
      const panL = this.ctx.createStereoPanner();
      const panR = this.ctx.createStereoPanner();
      panL.pan.value = -0.55;
      panR.pan.value = 0.55;
      delayL.connect(panL);
      delayR.connect(panR);
      panL.connect(this.master);
      panR.connect(this.master);
    } else {
      delayL.connect(this.master);
      delayR.connect(this.master);
    }
  }

  setMuted(muted) {
    this.muted = muted;
    try { localStorage.setItem('pacpulse_muted', muted ? '1' : '0'); } catch (_) {}
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(muted ? 0 : 0.78, this.ctx.currentTime, 0.02);
    }
  }

  toggleMute() {
    this.init();
    this.setMuted(!this.muted);
    if (!this.muted) this.playUiClick();
    return this.muted;
  }

  toggleMusic() {
    this.init();
    this.musicEnabled = !this.musicEnabled;
    try { localStorage.setItem('pacpulse_music', this.musicEnabled ? '1' : '0'); } catch (_) {}
    if (this.musicBus && this.ctx) {
      this.musicBus.gain.setTargetAtTime(this.musicEnabled ? 0.32 : 0, this.ctx.currentTime, 0.04);
    }
    this.playUiClick();
    return this.musicEnabled;
  }

  _tone({
    type = 'triangle',
    freq = 440,
    endFreq = null,
    start = 0,
    duration = 0.12,
    gain = 0.2,
    attack = 0.005,
    filterFreq = 4800,
    filterQ = 1,
    bus = null,
    echo = false,
    pan = 0
  }) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + start;
    const t1 = t0 + duration;

    const osc = this.ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freq), t0);
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t1);
    }

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(filterFreq, t0);
    filter.Q.value = filterQ;

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, t0);
    env.gain.linearRampToValueAtTime(gain, t0 + Math.min(attack, duration * 0.4));
    env.gain.exponentialRampToValueAtTime(0.0001, t1);

    osc.connect(filter);
    filter.connect(env);

    let outNode = env;
    if (pan !== 0 && this.ctx.createStereoPanner) {
      const panner = this.ctx.createStereoPanner();
      panner.pan.value = Math.max(-1, Math.min(1, pan));
      env.connect(panner);
      outNode = panner;
    }

    const targetBus = bus || this.sfxBus;
    outNode.connect(targetBus);
    if (echo && this.delaySend) {
      outNode.connect(this.delaySend);
    }

    osc.start(t0);
    osc.stop(t1 + 0.02);
  }

  playUiClick() {
    this.init();
    this._tone({ type: 'sine', freq: 680, endFreq: 980, duration: 0.045, gain: 0.14, attack: 0.002 });
  }

  playPellet(streak = 0, pan = 0) {
    if (!this.ctx || this.muted) return;
    this.wakaToggle = !this.wakaToggle;
    // Progression pentatonique douce lors d'une série de pastilles
    const scale = [0, 2, 4, 7, 9, 12];
    const semi = scale[Math.min(Math.floor(streak / 4), scale.length - 1)];
    const mult = Math.pow(2, semi / 12);

    const fStart = (this.wakaToggle ? 245 : 310) * mult;
    const fEnd = (this.wakaToggle ? 430 : 210) * mult;

    this._tone({
      type: 'triangle',
      freq: fStart,
      endFreq: fEnd,
      duration: 0.068,
      gain: 0.15,
      attack: 0.004,
      filterFreq: 2400,
      pan
    });
    this._tone({
      type: 'sine',
      freq: fStart * 0.5,
      endFreq: fEnd * 0.5,
      duration: 0.055,
      gain: 0.07,
      attack: 0.003,
      pan
    });
  }

  playPowerPellet() {
    this.init();
    // Sub-bass impact + accord lumineux montant
    this._tone({ type: 'sine', freq: 150, endFreq: 48, duration: 0.34, gain: 0.38, attack: 0.006, filterFreq: 400 });
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, i) => {
      this._tone({
        type: 'triangle',
        freq: f,
        endFreq: f * 1.015,
        start: i * 0.042,
        duration: 0.26,
        gain: 0.16,
        attack: 0.008,
        filterFreq: 4200,
        echo: true
      });
    });
  }

  playGhostEat(combo = 1) {
    this.init();
    const shift = Math.pow(2, ((combo - 1) * 2) / 12);
    // Impact punchy + arpège cristallin qui monte selon le combo
    this._tone({ type: 'sawtooth', freq: 220 * shift, endFreq: 880 * shift, duration: 0.13, gain: 0.22, filterFreq: 3200, filterQ: 3 });
    const arp = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    arp.forEach((n, idx) => {
      this._tone({
        type: 'sine',
        freq: n * shift,
        start: 0.03 + idx * 0.032,
        duration: 0.18,
        gain: 0.18,
        attack: 0.004,
        echo: true
      });
    });
  }

  playFruit() {
    this.init();
    const notes = [587.33, 739.99, 880, 1174.66, 1479.98];
    notes.forEach((f, i) => {
      this._tone({
        type: 'sine',
        freq: f,
        start: i * 0.045,
        duration: 0.24,
        gain: 0.17,
        attack: 0.005,
        echo: true
      });
    });
  }

  playExtraLife() {
    this.init();
    const melody = [523.25, 659.25, 783.99, 1046.5, 987.77, 1318.51];
    melody.forEach((f, i) => {
      this._tone({
        type: 'triangle',
        freq: f,
        start: i * 0.065,
        duration: 0.22,
        gain: 0.2,
        echo: true
      });
    });
  }

  playLevelStart() {
    this.init();
    const seq = [
      { f: 392.0, t: 0.00, d: 0.11 },
      { f: 523.25, t: 0.11, d: 0.11 },
      { f: 659.25, t: 0.22, d: 0.11 },
      { f: 783.99, t: 0.33, d: 0.16 },
      { f: 659.25, t: 0.50, d: 0.10 },
      { f: 1046.5, t: 0.62, d: 0.34 }
    ];
    seq.forEach((n) => {
      this._tone({ type: 'triangle', freq: n.f, start: n.t, duration: n.d, gain: 0.21, filterFreq: 3800, echo: true });
      this._tone({ type: 'sine', freq: n.f * 0.5, start: n.t, duration: n.d, gain: 0.11, filterFreq: 1200 });
    });
  }

  playLevelClear() {
    this.init();
    const notes = [523.25, 659.25, 783.99, 1046.5, 1174.66, 1318.51, 1567.98];
    notes.forEach((f, i) => {
      this._tone({
        type: 'triangle',
        freq: f,
        start: i * 0.075,
        duration: 0.34,
        gain: 0.2,
        filterFreq: 4600,
        echo: true
      });
    });
    // Accord final riche
    [523.25, 659.25, 783.99, 1046.5].forEach((f) => {
      this._tone({
        type: 'sine',
        freq: f,
        start: 0.56,
        duration: 0.65,
        gain: 0.14,
        attack: 0.02,
        echo: true
      });
    });
  }

  playDeath() {
    this.init();
    const steps = [520, 460, 410, 355, 295, 235, 175, 115];
    steps.forEach((f, i) => {
      this._tone({
        type: 'sawtooth',
        freq: f,
        endFreq: f * 0.84,
        start: i * 0.085,
        duration: 0.11,
        gain: 0.18,
        filterFreq: Math.max(450, 2200 - i * 220),
        filterQ: 2.5
      });
    });
    this._tone({ type: 'sine', freq: 110, endFreq: 36, start: 0.62, duration: 0.35, gain: 0.32, filterFreq: 320 });
  }

  /**
   * Pulsation rythmique ambiante qui accélère avec la tension du niveau
   */
  updateAmbience(dt, { playing, frightened, remainingRatio }) {
    if (!this.ctx || this.muted || !this.musicEnabled || !playing) return;

    const tempoScale = frightened ? 1.32 : 1 + (1 - remainingRatio) * 0.45;
    const stepInterval = 0.24 / tempoScale;

    this.pulseTimer += dt;
    if (this.pulseTimer >= stepInterval) {
      this.pulseTimer -= stepInterval;
      this.pulseStep = (this.pulseStep + 1) % 8;

      if (frightened) {
        const frightNotes = [220, 261.63, 329.63, 261.63, 246.94, 293.66, 392.0, 293.66];
        const f = frightNotes[this.pulseStep];
        this._tone({
          type: 'sine',
          freq: f,
          endFreq: f * 1.03,
          duration: stepInterval * 0.78,
          gain: 0.16,
          attack: 0.01,
          filterFreq: 1600,
          bus: this.musicBus,
          echo: true
        });
      } else {
        const bassLine = [65.41, 65.41, 77.78, 65.41, 98.0, 87.31, 77.78, 73.42];
        const f = bassLine[this.pulseStep];
        const accent = this.pulseStep % 2 === 0 ? 1 : 0.65;
        this._tone({
          type: 'triangle',
          freq: f,
          endFreq: f * 0.98,
          duration: stepInterval * 0.72,
          gain: 0.22 * accent,
          attack: 0.008,
          filterFreq: 420 + (1 - remainingRatio) * 320,
          bus: this.musicBus
        });
      }
    }
  }
}

window.SoundEngine = SoundEngine;
