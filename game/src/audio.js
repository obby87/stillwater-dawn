// Synthesised sound: no audio files. A soft lake bed (filtered noise swells
// and dawn birds), and one-shots for the cast, the plop, nibbles, the bite,
// the reel's click-drag, splashes and the catch. Everything is created
// lazily on the first user gesture so the page never autoplays.

export class LakeAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.reelNodes = null;
  }
  ensure() {
    if (this.ctx || typeof window === 'undefined') return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.5;
    this.master.connect(this.ctx.destination);
    this.startLakeBed();
  }
  setMuted(m) {
    this.muted = m;
    if (this.master) this.master.gain.value = m ? 0 : 0.5;
  }
  noiseBuffer(seconds = 2) {
    const n = Math.floor(this.ctx.sampleRate * seconds);
    const buf = this.ctx.createBuffer(1, n, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < n; i++) {           // pinkish: leaky integration
      const white = Math.random() * 2 - 1;
      last = last * 0.94 + white * 0.06;
      data[i] = last * 3.2;
    }
    return buf;
  }
  startLakeBed() {
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer(4);
    src.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = 420;
    const gain = this.ctx.createGain(); gain.gain.value = 0.055;
    const lfo = this.ctx.createOscillator(); lfo.frequency.value = 0.09;
    const lfoGain = this.ctx.createGain(); lfoGain.gain.value = 0.03;
    lfo.connect(lfoGain); lfoGain.connect(gain.gain);
    src.connect(filter); filter.connect(gain); gain.connect(this.master);
    src.start(); lfo.start();
  }
  tone(freq, dur, { type = 'sine', gain = 0.16, slide = 0, delay = 0 } = {}) {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type; osc.frequency.setValueAtTime(freq, t0);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(gain, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g); g.connect(this.master);
    osc.start(t0); osc.stop(t0 + dur + 0.05);
  }
  noiseBurst(dur, { freq = 900, gain = 0.2, q = 0.8, delay = 0 } = {}) {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer(Math.max(0.2, dur));
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass'; filter.frequency.value = freq; filter.Q.value = q;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter); filter.connect(g); g.connect(this.master);
    src.start(t0); src.stop(t0 + dur + 0.05);
  }
  bird() { // a two-note dawn chirp, pitch wandering a little
    const base = 2400 + Math.random() * 900;
    this.tone(base, 0.09, { gain: 0.035, slide: 500 });
    this.tone(base * 1.18, 0.12, { gain: 0.03, slide: -350, delay: 0.11 });
  }
  castWhoosh() { this.noiseBurst(0.42, { freq: 1400, gain: 0.12, q: 1.6 }); }
  plop() {
    this.tone(320, 0.16, { gain: 0.14, slide: -190 });
    this.noiseBurst(0.14, { freq: 700, gain: 0.1 });
  }
  nibble() { this.tone(660, 0.07, { type: 'triangle', gain: 0.05, slide: 120 }); }
  bite() { // the unmistakable one: plunge + bright double ping
    this.tone(210, 0.22, { gain: 0.2, slide: -130 });
    this.tone(1180, 0.14, { type: 'triangle', gain: 0.14 });
    this.tone(1560, 0.2, { type: 'triangle', gain: 0.12, delay: 0.09 });
    this.noiseBurst(0.25, { freq: 900, gain: 0.16 });
  }
  hookSet() { this.noiseBurst(0.18, { freq: 1800, gain: 0.12, q: 2 }); this.tone(440, 0.12, { type: 'triangle', gain: 0.1, slide: 220 }); }
  splash(big = 1) { this.noiseBurst(0.4 * big, { freq: 620, gain: 0.16 * big, q: 0.6 }); }
  snap() { this.tone(1900, 0.1, { type: 'square', gain: 0.07, slide: -1500 }); this.noiseBurst(0.2, { freq: 2400, gain: 0.1, q: 3 }); }
  coin() { this.tone(1320, 0.1, { type: 'triangle', gain: 0.1 }); this.tone(1760, 0.18, { type: 'triangle', gain: 0.1, delay: 0.07 }); }
  buy() { this.coin(); this.tone(880, 0.14, { type: 'triangle', gain: 0.08, delay: 0.14 }); }
  denied() { this.tone(220, 0.16, { type: 'triangle', gain: 0.09, slide: -60 }); }
  fanfare() {
    [523, 659, 784, 1047].forEach((f, i) =>
      this.tone(f, 0.34, { type: 'triangle', gain: 0.12, delay: i * 0.11 }));
  }
  // The reel: a click train whose rate follows tension, started/stopped by
  // the fight. Implemented as short scheduled clicks from update().
  reelClick(tension) {
    if (!this.ctx) return;
    this.tone(900 + tension * 9, 0.03, { type: 'square', gain: 0.028 });
  }
  dragSqueal() { this.tone(1500, 0.16, { type: 'sawtooth', gain: 0.03, slide: 500 }); }
}
