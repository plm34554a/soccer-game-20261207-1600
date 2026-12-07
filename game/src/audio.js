// audio.js — every sound is synthesized with WebAudio at run time; there are
// no audio files. A kick is a filtered thump, the whistle is two detuned
// square waves, and a goal cheer is filtered crowd noise that swells and fades.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.cheerGain = null;
  }

  /** Create the AudioContext on the first user gesture (browsers require it). */
  ensure() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.ctx) this.ctx.suspend();
    if (!this.muted && this.ctx) void this.ctx.resume();
    return this.muted;
  }

  _tone(freq, dur, type, vol, slideTo) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  kick(power = 1) {
    this._tone(160, 0.09, 'sine', 0.5 * power, 55);
    this._tone(90, 0.06, 'triangle', 0.3 * power, 40);
  }

  pass() {
    this._tone(220, 0.06, 'sine', 0.25, 120);
  }

  bounce() {
    this._tone(140, 0.05, 'sine', 0.15, 70);
  }

  whistle(times = 1) {
    if (!this.ctx || this.muted) return;
    for (let i = 0; i < times; i++) {
      const t0 = this.ctx.currentTime + i * 0.28;
      for (const f of [2350, 2480]) {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'square';
        osc.frequency.value = f;
        gain.gain.setValueAtTime(0.0001, t0);
        gain.gain.linearRampToValueAtTime(0.06, t0 + 0.02);
        gain.gain.setValueAtTime(0.06, t0 + 0.18);
        gain.gain.linearRampToValueAtTime(0.0001, t0 + 0.24);
        osc.connect(gain).connect(this.ctx.destination);
        osc.start(t0);
        osc.stop(t0 + 0.26);
      }
    }
  }

  /** A 2.5 s crowd roar: looped noise through a band-pass, swelling then fading. */
  cheer() {
    if (!this.ctx || this.muted) return;
    const dur = 2.6;
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 900;
    filter.Q.value = 0.6;
    const gain = this.ctx.createGain();
    const t0 = this.ctx.currentTime;
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(0.5, t0 + 0.25);
    gain.gain.setValueAtTime(0.5, t0 + 1.1);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter).connect(gain).connect(this.ctx.destination);
    src.start(t0);
    src.stop(t0 + dur);
  }

  goalHorn() {
    this._tone(392, 0.7, 'sawtooth', 0.12, 392);
    this._tone(523, 0.7, 'sawtooth', 0.10, 523);
  }
}
