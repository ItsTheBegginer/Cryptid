/**
 * Answer sound effects synthesised with the Web Audio API — no asset files.
 * Correct: rising two-note chime (~250 ms).
 * Wrong: falling thud sweep + low sawtooth (~300 ms).
 *
 * Design constraints:
 * - AudioContext created lazily inside a user gesture (browsers block autoplay).
 * - All output routed through a DynamicsCompressor; master gain ≤ 0.5.
 * - Previous effect stopped before starting a new one (prevents noise pile-up, req 6).
 * - Does nothing if Web Audio is unavailable (req 5).
 * - Jumpscare guard: when StalkerStage signals a jumpscare is playing, sfx is skipped (req 9).
 */

let _ctx: AudioContext | null = null;
let _master: GainNode | null = null;
let _compressor: DynamicsCompressorNode | null = null;

// Track active nodes so we can stop them before the next sfx (req 6).
let _activeNodes: Array<OscillatorNode | AudioBufferSourceNode> = [];

// Set to true by StalkerStage during the jumpscare sequence (req 9).
let _jumpscareActive = false;

export function setJumpscareActive(active: boolean): void {
  _jumpscareActive = active;
}

/** Call this inside a user-gesture handler to unlock the AudioContext (req 7). */
export function resumeAudio(): void {
  if (_ctx && _ctx.state === 'suspended') {
    _ctx.resume().catch(() => { /* ignore */ });
  }
}

function getCtx(): AudioContext | null {
  if (typeof AudioContext === 'undefined' && typeof (globalThis as Record<string, unknown>)['webkitAudioContext'] === 'undefined') {
    return null; // test environment or unsupported browser
  }
  if (!_ctx) {
    try {
      const AC = (typeof AudioContext !== 'undefined' ? AudioContext : (globalThis as Record<string, unknown>)['webkitAudioContext']) as typeof AudioContext;
      _ctx = new AC();
      _compressor = _ctx.createDynamicsCompressor();
      _master = _ctx.createGain();
      _master.gain.value = 0.5; // cap master gain (req 3)
      _compressor.connect(_master);
      _master.connect(_ctx.destination);
    } catch {
      return null;
    }
  }
  return _ctx;
}

function stopActive(): void {
  for (const node of _activeNodes) {
    try { node.stop(); } catch { /* already stopped */ }
  }
  _activeNodes = [];
}

function playCorrect(ctx: AudioContext, dest: AudioNode, now: number): void {
  // Two triangle-wave notes: C5 (523.25 Hz) then G5 (783.99 Hz), 110 ms each.
  const freqs = [523.25, 783.99];
  freqs.forEach((freq, i) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0, now + i * 0.11);
    gain.gain.linearRampToValueAtTime(0.18, now + i * 0.11 + 0.012); // 12 ms attack
    gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.11 + 0.11);
    osc.connect(gain);
    gain.connect(dest);
    osc.start(now + i * 0.11);
    osc.stop(now + i * 0.11 + 0.12);
    _activeNodes.push(osc);
  });
}

function playWrong(ctx: AudioContext, dest: AudioNode, now: number): void {
  // Sine sweep 150 Hz → 70 Hz over 260 ms.
  const sweep = ctx.createOscillator();
  const sweepGain = ctx.createGain();
  sweep.type = 'sine';
  sweep.frequency.setValueAtTime(150, now);
  sweep.frequency.exponentialRampToValueAtTime(70, now + 0.26);
  sweepGain.gain.setValueAtTime(0.35, now);
  sweepGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.30);
  sweep.connect(sweepGain);
  sweepGain.connect(dest);
  sweep.start(now);
  sweep.stop(now + 0.31);
  _activeNodes.push(sweep);

  // Low-passed sawtooth at 110 Hz.
  const saw = ctx.createOscillator();
  const sawGain = ctx.createGain();
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 220;
  saw.type = 'sawtooth';
  saw.frequency.value = 110;
  sawGain.gain.setValueAtTime(0.06, now);
  sawGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.30);
  saw.connect(sawGain);
  sawGain.connect(lp);
  lp.connect(dest);
  saw.start(now);
  saw.stop(now + 0.31);
  _activeNodes.push(saw);
}

/** Play a sound effect. Safe to call from any handler; no-ops if audio is unavailable. */
export function playSfx(kind: 'correct' | 'wrong'): void {
  if (_jumpscareActive) return; // jumpscare takes priority (req 9)
  const ctx = getCtx();
  if (!ctx || !_compressor) return;
  if (ctx.state === 'suspended') {
    ctx.resume().catch(() => { /* ignore */ });
    return; // skip this sfx — audio was locked; next gesture will unlock
  }
  stopActive(); // prevent pile-up (req 6)
  const now = ctx.currentTime;
  if (kind === 'correct') {
    playCorrect(ctx, _compressor, now);
  } else {
    playWrong(ctx, _compressor, now);
  }
}
