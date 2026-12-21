// Procedural audio: engine drone tied to throttle, wind, ring chime,
// supply-drop splash and touchdown thump. No audio files, all WebAudio.
export class FlightAudio {
  constructor() {
    this.ctx = null;
    this.engineGain = null;
    this.engineOsc = null;
    this.windGain = null;
  }

  start() {
    if (this.ctx) { this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    const c = this.ctx;
    this.engineOsc = c.createOscillator();
    this.engineOsc.type = 'sawtooth';
    this.engineOsc.frequency.value = 82;
    const engineFilter = c.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 420;
    this.engineGain = c.createGain();
    this.engineGain.gain.value = 0.0;
    this.engineOsc.connect(engineFilter).connect(this.engineGain).connect(c.destination);
    this.engineOsc.start();

    const noiseLen = c.sampleRate * 2;
    const buffer = c.createBuffer(1, noiseLen, c.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < noiseLen; i++) data[i] = Math.random() * 2 - 1;
    const wind = c.createBufferSource();
    wind.buffer = buffer;
    wind.loop = true;
    const windFilter = c.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 700;
    this.windGain = c.createGain();
    this.windGain.gain.value = 0.0;
    wind.connect(windFilter).connect(this.windGain).connect(c.destination);
    wind.start();
  }

  update(throttle, speedKnots, flying) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.engineOsc.frequency.setTargetAtTime(58 + throttle * 95, t, 0.12);
    this.engineGain.gain.setTargetAtTime(flying ? 0.028 + throttle * 0.05 : 0.012, t, 0.15);
    this.windGain.gain.setTargetAtTime(flying ? Math.min(0.07, speedKnots / 1600) : 0.0, t, 0.2);
  }

  blip(freqA, freqB, dur, gain = 0.12, type = 'sine') {
    if (!this.ctx) return;
    const c = this.ctx;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqA, c.currentTime);
    osc.frequency.exponentialRampToValueAtTime(freqB, c.currentTime + dur);
    g.gain.setValueAtTime(gain, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
    osc.connect(g).connect(c.destination);
    osc.start();
    osc.stop(c.currentTime + dur + 0.02);
  }

  ring() { this.blip(880, 1320, 0.28, 0.14); }
  drop() { this.blip(520, 180, 0.5, 0.1, 'triangle'); }
  splash() { this.blip(300, 90, 0.4, 0.16, 'triangle'); }
  thump() { this.blip(90, 45, 0.35, 0.22, 'sine'); }
  alarm() { this.blip(660, 660, 0.16, 0.08, 'square'); }
  fanfare() {
    [523, 659, 784, 1046].forEach((f, i) => {
      setTimeout(() => this.blip(f, f, 0.34, 0.13, 'triangle'), i * 140);
    });
  }
}
