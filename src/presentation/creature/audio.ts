/** Synthesized horror audio (no asset files). Must be enabled from a user gesture. */
const MASTER = 0.6;

const noise = (c: AudioContext, secs: number) => {
  const b = c.createBuffer(1, Math.floor(c.sampleRate * secs), c.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return b;
};
const drive = (k: number) => {
  const n = 1024, a = new Float32Array(n);
  for (let i = 0; i < n; i++) { const x = (i / (n - 1)) * 2 - 1; a[i] = Math.tanh(x * k); }
  return a;
};
const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export class StalkerAudio {
  private c: AudioContext | null = null;
  private master!: GainNode;
  private drone!: GainNode;
  private droneLp!: BiquadFilterNode;
  private whine!: GainNode;
  private wind!: GainNode;
  private muted = true;

  get enabled() { return !!this.c && !this.muted; }

  async enable() {
    if (!this.c) this.build();
    await this.c!.resume();
    this.muted = false;
    // Do NOT ramp master up here — setThreat controls the master level based on
    // proximity. Starting silent and letting threat drive the volume means no
    // ambient noise plays when the Stalker is far away.
  }

  mute() {
    this.muted = true;
    if (this.c) this.master.gain.setTargetAtTime(0, this.c.currentTime, 0.03);
  }

  private build() {
    const c = (this.c = new AudioContext());
    const comp = c.createDynamicsCompressor();
    this.master = c.createGain(); this.master.gain.value = 0;
    this.master.connect(comp); comp.connect(c.destination);

    // low drone: two slightly detuned oscillators beat against each other
    this.droneLp = c.createBiquadFilter(); this.droneLp.type = 'lowpass'; this.droneLp.frequency.value = 90;
    this.drone = c.createGain(); this.drone.gain.value = 0;
    for (const [type, f] of [['sine', 49], ['sawtooth', 49.8]] as const) {
      const o = c.createOscillator(); o.type = type; o.frequency.value = f;
      const g = c.createGain(); g.gain.value = type === 'sine' ? 1 : 0.35;
      o.connect(g); g.connect(this.droneLp); o.start();
    }
    this.droneLp.connect(this.drone); this.drone.connect(this.master);

    // thin dissonant whine with a tremor
    this.whine = c.createGain(); this.whine.gain.value = 0;
    const lfo = c.createOscillator(); lfo.frequency.value = 5.5;
    const lg = c.createGain(); lg.gain.value = 0.5; lfo.connect(lg); lg.connect(this.whine.gain); lfo.start();
    for (const f of [415, 440, 622]) {
      const o = c.createOscillator(); o.type = 'sine'; o.frequency.value = f;
      o.connect(this.whine); o.start();
    }
    this.whine.connect(this.master);

    // wind
    const ns = c.createBufferSource(); ns.buffer = noise(c, 2); ns.loop = true;
    const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 520; bp.Q.value = 0.6;
    this.wind = c.createGain(); this.wind.gain.value = 0;
    const wl = c.createOscillator(); wl.frequency.value = 0.13;
    const wg = c.createGain(); wg.gain.value = 0.03; wl.connect(wg); wg.connect(this.wind.gain); wl.start();
    ns.connect(bp); bp.connect(this.wind); this.wind.connect(this.master); ns.start();
  }

  setThreat(u: number) {
    if (!this.c) return;
    const t = this.c.currentTime;
    // Only let audio through when the Stalker is actually approaching.
    // Below 10% threat the master fades to silence; above 10% it rises with threat.
    // This means the constant drone/wind/whine are inaudible until the monster is near.
    const targetMaster = this.muted ? 0 : (u < 0.1 ? 0 : MASTER * smooth(0.1, 0.35, u));
    this.master.gain.setTargetAtTime(targetMaster, t, 0.5);
    this.drone.gain.setTargetAtTime(u < 0.02 ? 0 : 0.03 + 0.3 * u ** 1.2, t, 0.35);
    this.droneLp.frequency.setTargetAtTime(80 + 520 * u, t, 0.35);
    this.whine.gain.setTargetAtTime(0.05 * smooth(0.45, 1, u), t, 0.4);
    this.wind.gain.setTargetAtTime(u < 0.02 ? 0 : 0.05 + 0.1 * u, t, 0.5);
  }

  private thump(at: number, f0: number, gain: number) {
    const c = this.c!, o = c.createOscillator(), g = c.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(f0, at); o.frequency.exponentialRampToValueAtTime(f0 * 0.55, at + 0.14);
    g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(gain, at + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.2);
    o.connect(g); g.connect(this.master); o.start(at); o.stop(at + 0.25);
  }

  /** Heartbeat: lub-dub. Called by the scene so sound and pulse stay in sync. */
  beat(u: number) {
    if (!this.c || this.muted || u < 0.1) return;
    const t = this.c.currentTime, g = 0.3 + 0.7 * u;
    this.thump(t, 62, g); this.thump(t + 0.17, 52, g * 0.7);
  }

  /** Total silence right before the scare. */
  hush() {
    if (!this.c) return;
    const t = this.c.currentTime;
    this.master.gain.cancelScheduledValues(t); this.master.gain.setTargetAtTime(0.0, t, 0.03);
  }

  jumpscare() {
    if (!this.c || this.muted) return;
    const c = this.c, t = c.currentTime;
    this.master.gain.cancelScheduledValues(t); this.master.gain.setValueAtTime(0.95, t);

    const boom = c.createOscillator(), bg = c.createGain();
    boom.frequency.setValueAtTime(150, t); boom.frequency.exponentialRampToValueAtTime(24, t + 1.2);
    bg.gain.setValueAtTime(0.0001, t); bg.gain.exponentialRampToValueAtTime(1, t + 0.01); bg.gain.exponentialRampToValueAtTime(0.0001, t + 1.5);
    boom.connect(bg); bg.connect(this.master); boom.start(t); boom.stop(t + 1.6);

    const n = c.createBufferSource(); n.buffer = noise(c, 2);
    const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 0.9;
    bp.frequency.setValueAtTime(350, t); bp.frequency.exponentialRampToValueAtTime(4200, t + 0.5);
    const ng = c.createGain(); ng.gain.setValueAtTime(0.0001, t); ng.gain.exponentialRampToValueAtTime(0.9, t + 0.015); ng.gain.exponentialRampToValueAtTime(0.0001, t + 1.7);
    n.connect(bp); bp.connect(ng); ng.connect(this.master); n.start(t); n.stop(t + 1.8);

    const ws = c.createWaveShaper(); ws.curve = drive(6);
    const sg = c.createGain(); sg.gain.setValueAtTime(0.0001, t); sg.gain.exponentialRampToValueAtTime(0.16, t + 0.02); sg.gain.exponentialRampToValueAtTime(0.0001, t + 1.4);
    ws.connect(sg); sg.connect(this.master);
    for (let i = 0; i < 5; i++) {
      const o = c.createOscillator(); o.type = 'sawtooth';
      const f = 520 + i * 137; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 2.1, t + 1.2);
      o.connect(ws); o.start(t); o.stop(t + 1.5);
    }
  }

  /** Back to normal levels after the scare. setThreat will take over from here. */
  settle() {
    if (!this.c) return;
    const t = this.c.currentTime;
    this.master.gain.cancelScheduledValues(t);
    // Fade to silence — the dread meter resets to 0 after the jumpscare,
    // so the next setThreat(0) call will keep it quiet.
    this.master.gain.setTargetAtTime(0, t, 0.4);
  }
}
