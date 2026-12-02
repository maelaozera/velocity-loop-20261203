// Sounds: everything is synthesized with WebAudio — no audio files, no network.
// An engine hum that follows speed, plus beeps for the countdown, laps and finish.
export function makeAudio() {
  const audio = {
    ctx: null,
    engineOsc: null,
    engineGain: null,
    muted: false,
    ensure() {
      if (this.ctx) return;
      try {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        this.ctx = new Ctx();
        this.engineOsc = this.ctx.createOscillator();
        this.engineOsc.type = 'sawtooth';
        this.engineOsc.frequency.value = 55;
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 700;
        this.engineGain = this.ctx.createGain();
        this.engineGain.gain.value = 0;
        this.engineOsc.connect(filter);
        filter.connect(this.engineGain);
        this.engineGain.connect(this.ctx.destination);
        this.engineOsc.start();
      } catch {
        this.ctx = null;
      }
    },
    resume() {
      this.ensure();
      if (this.ctx && this.ctx.state === 'suspended') void this.ctx.resume();
    },
    setEngine(speed, running) {
      if (!this.ctx || !this.engineOsc || !this.engineGain) return;
      const target = this.muted || !running ? 0 : 0.018 + Math.min(0.05, Math.abs(speed) * 0.00012);
      this.engineGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.08);
      this.engineOsc.frequency.setTargetAtTime(52 + Math.abs(speed) * 0.42, this.ctx.currentTime, 0.08);
    },
    beep(freq, dur = 0.12, type = 'sine', vol = 0.12) {
      if (!this.ctx || this.muted) return;
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(vol, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + dur);
    },
    countdown(final) {
      this.beep(final ? 880 : 440, final ? 0.35 : 0.14, 'square', 0.1);
    },
    lap() {
      this.beep(660, 0.1, 'sine', 0.12);
      setTimeout(() => this.beep(880, 0.14, 'sine', 0.12), 110);
    },
    finish() {
      [523, 659, 784, 1046].forEach((f, i) => {
        setTimeout(() => this.beep(f, 0.22, 'triangle', 0.14), i * 130);
      });
    },
    toggleMute() {
      this.muted = !this.muted;
      if (this.engineGain) this.engineGain.gain.value = 0;
      return this.muted;
    },
  };
  return audio;
}
