// Procedural audio with the Web Audio API – no sound files needed.
// Each car gets its own engine "voice" from carConfigs.engine.
export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.engine = null;
  }

  /** Must be called from a click/tap (browser autoplay rules). */
  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.55;
    const comp = this.ctx.createDynamicsCompressor();
    this.master.connect(comp).connect(this.ctx.destination);
    // shared noise buffer
    const len = this.ctx.sampleRate * 2;
    this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  }

  setMuted(m) {
    this.muted = m;
    if (this.master) this.master.gain.setTargetAtTime(m ? 0 : 0.55, this.ctx.currentTime, 0.05);
  }

  // ---------------- engine ----------------
  startEngine(cfg) {
    this.stopEngine();
    if (!this.ctx) return;
    const c = this.ctx;
    const e = { cfg, oscs: [], gain: c.createGain(), filter: c.createBiquadFilter(), lfo: c.createOscillator(), lfoGain: c.createGain() };
    e.filter.type = 'lowpass';
    e.filter.frequency.value = cfg.filter;
    e.filter.Q.value = 3;
    e.gain.gain.value = 0;
    cfg.harmonics.forEach((h, i) => {
      const o = c.createOscillator();
      o.type = i === 0 ? cfg.wave : 'triangle';
      o.frequency.value = cfg.base * h;
      const g = c.createGain();
      g.gain.value = 0.32 / (i + 1);
      o.connect(g).connect(e.filter);
      o.start();
      e.oscs.push({ o, h });
    });
    // "burble" – amplitude wobble for V8s
    e.lfo.frequency.value = 18;
    e.lfoGain.gain.value = cfg.rumble * 0.35;
    const am = c.createGain();
    am.gain.value = 1;
    e.lfo.connect(e.lfoGain).connect(am.gain);
    e.lfo.start();
    e.filter.connect(am).connect(e.gain).connect(this.master);
    // wind / tyre noise
    e.wind = c.createBufferSource();
    e.wind.buffer = this.noiseBuf;
    e.wind.loop = true;
    e.windF = c.createBiquadFilter();
    e.windF.type = 'bandpass';
    e.windF.frequency.value = 600;
    e.windG = c.createGain();
    e.windG.gain.value = 0;
    e.wind.connect(e.windF).connect(e.windG).connect(this.master);
    e.wind.start();
    e.gain.gain.setTargetAtTime(0.5, c.currentTime, 0.3);
    this.engine = e;
  }

  /** speedFrac 0..1(+), throttle 0..1 */
  updateEngine(speedFrac, throttle, nitro) {
    const e = this.engine;
    if (!e || !this.ctx) return;
    const t = this.ctx.currentTime;
    // fake gearbox: rpm climbs within each gear, drops on shift
    const gears = e.cfg.gears;
    const s = Math.min(1.25, Math.max(0, speedFrac));
    const g = Math.min(gears - 1, Math.floor(s * gears * 0.95));
    const inGear = s * gears * 0.95 - g;
    const rpm = 0.25 + inGear * 0.75 * (1 - g * 0.04) + (speedFrac < 0.02 ? 0 : 0.05);
    const f = e.cfg.base * (1 + rpm * 2.6) * (nitro ? 1.08 : 1);
    for (const { o, h } of e.oscs) o.frequency.setTargetAtTime(f * h, t, 0.05);
    e.lfo.frequency.setTargetAtTime(10 + rpm * 30, t, 0.1);
    e.filter.frequency.setTargetAtTime(e.cfg.filter * (0.6 + throttle * 0.8 + rpm * 0.6), t, 0.08);
    e.gain.gain.setTargetAtTime(0.28 + throttle * 0.22 + (nitro ? 0.1 : 0), t, 0.1);
    e.windG.gain.setTargetAtTime(Math.min(0.25, s * s * 0.22), t, 0.2);
    e.windF.frequency.setTargetAtTime(400 + s * 1400, t, 0.2);
    this.gear = g + 1;
  }

  stopEngine() {
    const e = this.engine;
    if (!e || !this.ctx) return;
    const t = this.ctx.currentTime;
    e.gain.gain.setTargetAtTime(0, t, 0.1);
    e.windG.gain.setTargetAtTime(0, t, 0.1);
    setTimeout(() => {
      e.oscs.forEach(({ o }) => o.stop());
      e.lfo.stop();
      e.wind.stop();
    }, 600);
    this.engine = null;
  }

  // ---------------- one-shot effects ----------------
  noise(dur, freq, q, gain, type = 'bandpass', sweepTo) {
    if (!this.ctx) return;
    const c = this.ctx,
      t = c.currentTime;
    const src = c.createBufferSource();
    src.buffer = this.noiseBuf;
    const f = c.createBiquadFilter();
    f.type = type;
    f.frequency.setValueAtTime(freq, t);
    if (sweepTo) f.frequency.exponentialRampToValueAtTime(sweepTo, t + dur);
    f.Q.value = q;
    const g = c.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(f).connect(g).connect(this.master);
    src.start(t, Math.random());
    src.stop(t + dur + 0.05);
  }

  tone(freq, dur, type = 'sine', gain = 0.3, slideTo) {
    if (!this.ctx) return;
    const c = this.ctx,
      t = c.currentTime;
    const o = c.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(this.master);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  crash() {
    this.noise(0.9, 900, 0.7, 0.9, 'lowpass', 120);
    this.tone(90, 0.5, 'square', 0.35, 35);
    this.noise(0.35, 3000, 2, 0.3, 'highpass');
  }
  scrape() {
    this.noise(0.25, 2500, 4, 0.25);
  }
  nearMiss() {
    this.noise(0.4, 500, 1.5, 0.35, 'bandpass', 2500);
  }
  nitro() {
    this.noise(0.8, 300, 0.8, 0.5, 'bandpass', 3000);
  }
  beep(high) {
    this.tone(high ? 1320 : 660, high ? 0.5 : 0.22, 'square', 0.18);
  }
  ability() {
    this.tone(220, 0.6, 'sawtooth', 0.25, 880);
    this.noise(0.6, 800, 1, 0.3, 'bandpass', 4000);
  }
  boom() {
    this.tone(70, 0.9, 'sine', 0.6, 30);
    this.noise(1.0, 400, 0.5, 0.6, 'lowpass', 60);
  }
  click() {
    this.tone(880, 0.06, 'square', 0.08);
  }
  win() {
    [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => this.tone(f, 0.35, 'triangle', 0.25), i * 140));
  }
}

export const audio = new AudioEngine();
