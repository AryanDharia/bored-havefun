export class RaceAudioEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private oscMain: OscillatorNode | null = null;
  private oscSub: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private screechGain: GainNode | null = null;
  private rumbleGain: GainNode | null = null;
  private muted = false;
  private started = false;

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(muted ? 0 : 0.25, this.ctx.currentTime, 0.03);
    }
  }

  private ensureInit(): boolean {
    if (this.muted) return false;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return false;
      this.ctx = new AudioCtx();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.25;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    if (!this.started && this.ctx && this.master) {
      this.started = true;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 1100;

      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0;

      this.oscMain = this.ctx.createOscillator();
      this.oscMain.type = 'sawtooth';
      this.oscMain.frequency.value = 95;

      this.oscSub = this.ctx.createOscillator();
      this.oscSub.type = 'triangle';
      this.oscSub.frequency.value = 190;

      this.oscMain.connect(filter);
      this.oscSub.connect(filter);
      filter.connect(this.engineGain);
      this.engineGain.connect(this.master);

      this.oscMain.start();
      this.oscSub.start();

      // Filtered white noise for tire screech & curb rumble
      const bufSize = this.ctx.sampleRate * 2;
      const noiseBuf = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < bufSize; i++) data[i] = Math.random() * 2 - 1;

      const screechSrc = this.ctx.createBufferSource();
      screechSrc.buffer = noiseBuf;
      screechSrc.loop = true;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1850;
      bp.Q.value = 4;
      this.screechGain = this.ctx.createGain();
      this.screechGain.gain.value = 0;
      screechSrc.connect(bp);
      bp.connect(this.screechGain);
      this.screechGain.connect(this.master);
      screechSrc.start();

      const rumbleSrc = this.ctx.createBufferSource();
      rumbleSrc.buffer = noiseBuf;
      rumbleSrc.loop = true;
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 140;
      this.rumbleGain = this.ctx.createGain();
      this.rumbleGain.gain.value = 0;
      rumbleSrc.connect(lp);
      lp.connect(this.rumbleGain);
      this.rumbleGain.connect(this.master);
      rumbleSrc.start();
    }
    return true;
  }

  update(
    paused: boolean,
    rpm: number,
    throttle: number,
    slip: number,
    rumble: number,
    locked: boolean,
    v: number,
  ): void {
    if (paused || this.muted) {
      if (this.ctx && this.engineGain && this.screechGain && this.rumbleGain) {
        const now = this.ctx.currentTime;
        this.engineGain.gain.setTargetAtTime(0, now, 0.04);
        this.screechGain.gain.setTargetAtTime(0, now, 0.04);
        this.rumbleGain.gain.setTargetAtTime(0, now, 0.04);
      }
      return;
    }
    if (!this.ensureInit() || !this.ctx || !this.oscMain || !this.oscSub || !this.engineGain || !this.screechGain || !this.rumbleGain) {
      return;
    }

    const now = this.ctx.currentTime;
    const baseFreq = 68 + rpm * 195 + throttle * 14;
    this.oscMain.frequency.setTargetAtTime(baseFreq, now, 0.03);
    this.oscSub.frequency.setTargetAtTime(baseFreq * 1.98, now, 0.03);
    this.engineGain.gain.setTargetAtTime(0.14 + throttle * 0.14 + rpm * 0.08, now, 0.04);

    const screechAmt = (locked ? 0.25 : 0) + slip * 0.22;
    this.screechGain.gain.setTargetAtTime(Math.min(0.32, screechAmt) * (v > 6 ? 1 : 0), now, 0.04);

    const rumbleAmt = rumble * Math.min(1, v / 25) * 0.28;
    this.rumbleGain.gain.setTargetAtTime(rumbleAmt, now, 0.03);
  }

  playWallHit(): void {
    if (this.muted || !this.ensureInit() || !this.ctx || !this.master) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(110, now);
    osc.frequency.exponentialRampToValueAtTime(36, now + 0.18);
    g.gain.setValueAtTime(0.35, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.21);
  }

  playSectorChime(isBest: boolean): void {
    if (this.muted || !this.ensureInit() || !this.ctx || !this.master) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(isBest ? 880 : 660, now);
    g.gain.setValueAtTime(0.2, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  playLapChime(isBest: boolean): void {
    if (this.muted || !this.ensureInit() || !this.ctx || !this.master) return;
    const now = this.ctx.currentTime;
    const notes = isBest ? [659.25, 880, 1174.66] : [523.25, 659.25];
    notes.forEach((freq, idx) => {
      if (!this.ctx || !this.master) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      const t0 = now + idx * 0.08;
      osc.frequency.setValueAtTime(freq, t0);
      g.gain.setValueAtTime(0.22, t0);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.22);
      osc.connect(g);
      g.connect(this.master);
      osc.start(t0);
      osc.stop(t0 + 0.23);
    });
  }

  dispose(): void {
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
      this.master = null;
      this.oscMain = null;
      this.oscSub = null;
      this.engineGain = null;
      this.screechGain = null;
      this.rumbleGain = null;
      this.started = false;
    }
  }
}
