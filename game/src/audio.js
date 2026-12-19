// Synthesised sound: engine hum that follows the throttle, wind that follows
// airspeed, and short chimes / thuds for rings, landings and warnings.
// Everything is generated with WebAudio; the game ships no audio files.

export class FlightAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.engineOsc = null;
    this.engineGain = null;
    this.windGain = null;
  }

  start() {
    if (this.ctx) {
      if (this.ctx.state === "suspended") this.ctx.resume();
      return;
    }
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return;
    this.ctx = new AudioCtor();
    const ctx = this.ctx;

    this.engineOsc = ctx.createOscillator();
    this.engineOsc.type = "sawtooth";
    this.engineOsc.frequency.value = 55;
    const engineFilter = ctx.createBiquadFilter();
    engineFilter.type = "lowpass";
    engineFilter.frequency.value = 420;
    this.engineGain = ctx.createGain();
    this.engineGain.gain.value = 0;
    this.engineOsc.connect(engineFilter).connect(this.engineGain).connect(ctx.destination);
    this.engineOsc.start();

    const noiseBuffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const wind = ctx.createBufferSource();
    wind.buffer = noiseBuffer;
    wind.loop = true;
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = "bandpass";
    windFilter.frequency.value = 900;
    this.windGain = ctx.createGain();
    this.windGain.gain.value = 0;
    wind.connect(windFilter).connect(this.windGain).connect(ctx.destination);
    wind.start();
  }

  update(plane, flying) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const engineLevel = flying && !this.muted ? 0.015 + plane.throttle * 0.075 : 0;
    const windLevel = flying && !this.muted
      ? Math.min(0.11, Math.max(0, (plane.speedKt - 40) / 1600)) : 0;
    this.engineGain.gain.setTargetAtTime(engineLevel, t, 0.12);
    this.engineOsc.frequency.setTargetAtTime(48 + plane.throttle * 86, t, 0.1);
    this.windGain.gain.setTargetAtTime(windLevel, t, 0.2);
  }

  tone(freq, seconds, type = "sine", volume = 0.16, slideTo = null) {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + seconds);
    gain.gain.setValueAtTime(volume, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + seconds);
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + seconds + 0.02);
  }

  ring() { this.tone(880, 0.22); this.tone(1318, 0.34, "sine", 0.12); }
  chime() { this.tone(660, 0.18); this.tone(990, 0.3, "sine", 0.13); }
  thud(hard = false) { this.tone(hard ? 70 : 105, hard ? 0.5 : 0.28, "triangle", 0.3, 42); }
  stallWarning() { this.tone(1180, 0.16, "square", 0.05); }
  drop() { this.tone(520, 0.5, "sine", 0.12, 180); }
  fanfare() {
    [523, 659, 784, 1046].forEach((freq, i) => {
      setTimeout(() => this.tone(freq, 0.42, "triangle", 0.16), i * 130);
    });
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }
}
