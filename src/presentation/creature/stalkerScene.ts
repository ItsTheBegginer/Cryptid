/**
 * The Stalker: a tall, antlered, long-limbed silhouette that stalks you from the dark.
 * Pure canvas, no assets. Driven by one number (threat 0..100) plus a jumpscare trigger.
 * It has no head features by design: black silhouette, bowed head, antlers, limbs, mist.
 */
import type { StalkerAudio } from './audio';

interface Pt { x: number; y: number }
interface WP extends Pt { w: number }
interface Kid { at: number; angle: number; chain: Chain }
interface Chain { n: number; len: number; curve: number; w0: number; w1: number; phase: number; kids: Kid[] }

const TAU = Math.PI * 2;
const clamp01 = (n: number) => Math.min(1, Math.max(0, n));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (a: number, b: number, x: number) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };

function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ---------- branching structures (antlers, thorn-vines, fingers) ---------- */

function genChain(r: () => number, depth: number, maxDepth: number, n: number, len: number, curve: number, w0: number, inner: number): Chain {
  const kids: Kid[] = [];
  if (depth < maxDepth) {
    for (let i = 2; i < n - 1; i += 2) {
      if (r() > 0.78) continue;
      const side = depth === 0 ? (r() < 0.78 ? inner : -inner) : (r() < 0.5 ? -1 : 1);
      const kn = Math.max(3, Math.round(n * (0.42 + r() * 0.2)));
      kids.push({ at: i, angle: side * (0.5 + r() * 0.45), chain: genChain(r, depth + 1, maxDepth, kn, len * 0.9, -side * (0.04 + r() * 0.05), w0 * 0.55, inner) });
    }
  }
  return { n, len, curve, w0, w1: w0 * 0.22, phase: r() * TAU, kids };
}

function drawChain(ctx: CanvasRenderingContext2D, c: Chain, x: number, y: number, ang: number, t: number, sway: number, grow: number) {
  const step = c.len * grow;
  let a = ang;
  for (let i = 0; i < c.n; i++) {
    a += c.curve + Math.sin(t * 1.05 + c.phase + i * 0.5) * sway;
    const nx = x + Math.cos(a) * step, ny = y + Math.sin(a) * step;
    ctx.lineWidth = lerp(c.w0, c.w1, i / c.n);
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(nx, ny); ctx.stroke();
    x = nx; y = ny;
    for (const k of c.kids) if (k.at === i) drawChain(ctx, k.chain, x, y, a + k.angle, t, sway, grow);
  }
}

/* ---------- tapered limbs ---------- */

function chaikin(p: WP[], it = 3): WP[] {
  let a = p;
  for (let k = 0; k < it; k++) {
    const o: WP[] = [a[0]!];
    for (let i = 0; i < a.length - 1; i++) {
      const p0 = a[i]!, p1 = a[i + 1]!;
      o.push(
        { x: 0.75 * p0.x + 0.25 * p1.x, y: 0.75 * p0.y + 0.25 * p1.y, w: 0.75 * p0.w + 0.25 * p1.w },
        { x: 0.25 * p0.x + 0.75 * p1.x, y: 0.25 * p0.y + 0.75 * p1.y, w: 0.25 * p0.w + 0.75 * p1.w },
      );
    }
    o.push(a[a.length - 1]!);
    a = o;
  }
  return a;
}

function taper(ctx: CanvasRenderingContext2D, pts: WP[]) {
  const s = chaikin(pts);
  const L: Pt[] = [], R: Pt[] = [];
  for (let i = 0; i < s.length; i++) {
    const a = s[Math.max(0, i - 1)]!, b = s[Math.min(s.length - 1, i + 1)]!, p = s[i]!;
    let dx = b.x - a.x, dy = b.y - a.y;
    const m = Math.hypot(dx, dy) || 1; dx /= m; dy /= m;
    L.push({ x: p.x - dy * p.w, y: p.y + dx * p.w });
    R.push({ x: p.x + dy * p.w, y: p.y - dx * p.w });
  }
  ctx.beginPath();
  ctx.moveTo(L[0]!.x, L[0]!.y);
  for (const p of L) ctx.lineTo(p.x, p.y);
  for (let i = R.length - 1; i >= 0; i--) ctx.lineTo(R[i]!.x, R[i]!.y);
  ctx.closePath(); ctx.fill();
  for (const p of [s[0]!, s[s.length - 1]!]) { ctx.beginPath(); ctx.arc(p.x, p.y, p.w, 0, TAU); ctx.fill(); }
}

/** Two-bone reach. `bend` picks which way the elbow folds. */
function ik(s: Pt, t: Pt, l1: number, l2: number, bend: number): { elbow: Pt; hand: Pt } {
  let dx = t.x - s.x, dy = t.y - s.y;
  let d = Math.hypot(dx, dy);
  const max = l1 + l2 - 0.002;
  if (d > max) { dx *= max / d; dy *= max / d; d = max; }
  const c = Math.min(1, Math.max(-1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * Math.max(d, 1e-4))));
  const e = Math.atan2(dy, dx) + bend * Math.acos(c);
  return { elbow: { x: s.x + Math.cos(e) * l1, y: s.y + Math.sin(e) * l1 }, hand: { x: s.x + dx, y: s.y + dy } };
}

/* ---------- the scene ---------- */

export interface StalkerScene {
  setThreat(v: number): void;
  triggerJumpscare(onDone?: () => void): void;
  setReducedMotion(b: boolean): void;
  setAudio(a: StalkerAudio | null): void;
  resize(): void;
  start(): void;
  stop(): void;
  /** Deterministic stepping for tests and screenshots. */
  frame(nowSec: number): void;
  snap(v: number): void;
}

const JS = { dark: 0.55, lunge: 0.2, hold: 1.25, fade: 1.0 };

export function createStalkerScene(canvas: HTMLCanvasElement): StalkerScene {
  const ctx = canvas.getContext('2d')!;
  const off = document.createElement('canvas');
  const octx = off.getContext('2d')!;
  const grainTile = document.createElement('canvas');
  grainTile.width = grainTile.height = 128;
  { const g = grainTile.getContext('2d')!, d = g.createImageData(128, 128), r = rng(7);
    for (let i = 0; i < d.data.length; i += 4) { const v = r() * 255; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; }
    g.putImageData(d, 0, 0); }

  const R = rng(1313);
  const antlerL = genChain(R, 0, 3, 11, 0.056, 0.078, 0.03, 1);
  const antlerR = genChain(R, 0, 3, 11, 0.056, -0.078, 0.03, -1);
  const finger = (curl: number) => ({ n: 3, len: 0.042, curve: curl, w0: 0.011, w1: 0.003, phase: R() * TAU, kids: [] as Kid[] });
  const rags = Array.from({ length: 4 }, () => ({ n: 7, len: 0.05, curve: (R() - 0.5) * 0.08, w0: 0.016, w1: 0.001, phase: R() * TAU, kids: [] as Kid[] }));
  const fingers = Array.from({ length: 8 }, (_, i) => finger(0.22 + (i % 4) * 0.05));
  const vines = Array.from({ length: 8 }, (_, i) => ({
    chain: genChain(R, 0, 2, 13, 0.05, (i % 2 ? 1 : -1) * 0.03, 0.03, i % 2 ? 1 : -1),
    left: i < 4, y: [0.1, 0.36, 0.62, 0.88][i % 4]!, th: 0.28 + (i % 4) * 0.12 + (i < 4 ? 0 : 0.05), tilt: (R() - 0.5) * 0.6,
  }));

  let W = 0, H = 0, dpr = 1;
  let target = 0, shown = 0, last = 0, phase = 0, beatIx = 0;
  let reduced = false, raf = 0;
  let veil = 0; // black overlay that lifts after the jumpscare ends
  let audio: StalkerAudio | null = null;
  let js: { t0: number | null; done?: () => void; sounded: boolean } | null = null;

  const resize = () => {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = canvas.clientWidth || window.innerWidth; H = canvas.clientHeight || window.innerHeight;
    for (const c of [canvas, off]) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); }
  };

  const beat = (f: number) => Math.exp(-(((f - 0.05) / 0.05) ** 2)) + 0.7 * Math.exp(-(((f - 0.22) / 0.06) ** 2));

  function drawCreature(c: CanvasRenderingContext2D, u: number, t: number, reach: number, twitch: number) {
    const breathe = Math.sin(t * 1.3) * 0.006, sway = 0.012 + 0.028 * u;
    const tx = Math.sin(t * 0.5) * 0.012;
    c.fillStyle = '#000'; c.strokeStyle = '#000'; c.lineCap = 'round'; c.lineJoin = 'round';

    // legs: backward-bending, thin, slightly swaying
    for (const sg of [-1, 1]) {
      const ph = sg * 1.7, k = Math.sin(t * 0.6 + ph) * 0.012;
      taper(c, [
        { x: sg * 0.04 + tx, y: -0.47, w: 0.036 },
        { x: sg * 0.085 + k + tx * 0.6, y: -0.26, w: 0.024 },
        { x: sg * 0.042 + tx * 0.3, y: -0.08, w: 0.014 },
        { x: sg * 0.095, y: 0, w: 0.009 },
      ]);
    }
    // torso + neck: emaciated, hunched
    taper(c, [
      { x: tx, y: -0.46, w: 0.05 },
      { x: 0.004 + tx, y: -0.6, w: 0.036 },
      { x: 0.012 + tx, y: -0.74 + breathe, w: 0.064 },
      { x: 0.018 + tx, y: -0.84 + breathe, w: 0.07 },
      { x: 0.024 + tx, y: -0.9, w: 0.024 },
      { x: 0.03 + tx, y: -0.95, w: 0.03 },
    ]);
    // bowed head: a plain dark mass under the crown
    c.save(); c.translate(0.034 + tx, -0.965); c.rotate(0.18);
    c.beginPath(); c.ellipse(0, 0.006, 0.034, 0.066, 0, 0, TAU); c.fill(); c.restore();

    // antlers rise from the crown
    const ax = 0.034 + tx, ay = -1.0;
    drawChain(c, antlerL, ax - 0.012, ay, -Math.PI / 2 - 0.8, t, sway * 0.5, 1);
    drawChain(c, antlerR, ax + 0.012, ay, -Math.PI / 2 + 0.8, t, sway * 0.5, 1);

    // arms: far too long, hands drift near the knees; they rise as the threat peaks
    for (const sg of [-1, 1]) {
      const S = { x: sg * 0.085 + 0.016 + tx, y: -0.82 + breathe };
      const ph = sg * 2.1;
      const rest = { x: sg * 0.2 + Math.sin(t * 0.8 + ph) * sway * 1.6, y: -0.2 + Math.cos(t * 0.65 + ph) * sway };
      const up = { x: sg * 0.5 + Math.sin(t * 2 + ph) * 0.02 * twitch, y: -1.02 + Math.cos(t * 1.7 + ph) * 0.03 };
      const r = clamp01(reach);
      const T = { x: lerp(rest.x, up.x, r), y: lerp(rest.y, up.y, r) };
      const { elbow, hand } = ik(S, T, 0.31, 0.35, -sg);
      const bow = (a: Pt, b: Pt, k: number): Pt => { const dx = b.x - a.x, dy = b.y - a.y, m = Math.hypot(dx, dy) || 1; return { x: (a.x + b.x) / 2 - (dy / m) * k * -sg, y: (a.y + b.y) / 2 + (dx / m) * k * -sg }; };
      taper(c, [{ ...S, w: 0.03 }, { ...bow(S, elbow, 0.01), w: 0.024 }, { ...elbow, w: 0.018 }, { ...bow(elbow, hand, 0.008), w: 0.014 }, { ...hand, w: 0.01 }]);
      // ragged strips of hide hang from the elbow and drift
      for (let q = 0; q < 2; q++) drawChain(c, rags[(sg < 0 ? 0 : 2) + q]!, elbow.x, elbow.y, Math.PI / 2 + (q - 0.5) * 0.5 - sg * 0.1, t, 0.045 + 0.04 * u, 1);
      const base = Math.atan2(hand.y - elbow.y, hand.x - elbow.x);
      for (let f = 0; f < 4; f++) {
        const sp = (f - 1.5) * 0.3 + (r * sg * 0.25);
        drawChain(c, fingers[(sg < 0 ? 0 : 4) + f]!, hand.x, hand.y, base + sp, t, 0.02 + twitch * 0.03, 1 + 0.9 * r);
      }
    }
  }

  function frame(now: number) {
    const dt = Math.min(0.05, Math.max(0, now - last)); last = now;
    if (!W) resize();
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, canvas.width, canvas.height);

    // ---- jumpscare timeline ----
    let e = 0, black = 0, flash = 0, shakeAmp = 0;
    if (js) {
      if (js.t0 === null) js.t0 = now;
      const t = now - js.t0, A = JS.dark, B = A + JS.lunge, C = B + JS.hold, D = C + JS.fade;
      if (reduced) {
        black = t < 0.4 ? 0 : clamp01((t - 0.4) / 1.0); e = 0.15;
        if (t >= 1.6) { const d = js.done; js = null; shown = target = 0; veil = 1; audio?.settle(); d?.(); }
      } else if (t < A) { black = smooth(0, 0.14, t); e = 0; if (t < 0.1) audio?.hush(); }
      else if (t < B) {
        if (!js.sounded) { js.sounded = true; audio?.jumpscare(); }
        const p = (t - A) / JS.lunge; e = p * p * p; black = 1 - smooth(0, 0.35, p); flash = p < 0.5 ? 0.8 * (1 - p * 2) : 0; shakeAmp = 26 * p;
      } else if (t < C) { e = 1; shakeAmp = 22 * Math.exp(-(t - B) * 1.4) + 3; flash = 0; }
      else if (t < D) { e = 1; black = smooth(C, D, t); shakeAmp = 3 * (1 - black); }
      else { const d = js.done; js = null; shown = target = 0; veil = 1; audio?.settle(); d?.(); }
      if (js) shown = 1;
    } else shown += (target - shown) * (1 - Math.exp(-dt * 1.5));

    veil = Math.max(0, veil - dt / 0.8);
    const u = shown;
    const vis = js ? 1 : smooth(0.0, 0.12, u);
    if (vis < 0.002 && !js) {
      audio?.setThreat(0);
      if (veil > 0) { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = `rgba(0,0,0,${veil})`; ctx.fillRect(0, 0, canvas.width, canvas.height); }
      return;
    }

    const bpm = lerp(46, 150, u);
    phase += dt * bpm / 60;
    const bf = phase % 1, pulse = beat(bf);
    if (Math.floor(phase) !== beatIx) { beatIx = Math.floor(phase); if (!js) audio?.beat(u); }
    audio?.setThreat(js ? 0 : u);

    const t = now;
    const ease = smooth(0, 1, u);
    let s = H * lerp(0.26, 0.7, ease) * (1 + 0.008 * pulse * u);
    let feetY = H * (0.78 + 0.22 * ease);
    // Wide screens: it waits in the margin beside your content, then closes in on the centre.
    // Narrow screens: always centred (the content covers the margins anyway).
    const baseX = lerp(0.5, 0.8, clamp01((W - 900) / 500));
    const cx = W * lerp(baseX, 0.5, smooth(0.6, 1, u)) + Math.sin(t * 0.21) * W * 0.01;
    if (e > 0) { const sj = s * (1 + 0.95 * e); feetY = lerp(feetY, 0.74 * H + 0.72 * sj, e); s = sj; }

    const shake = reduced ? 0 : Math.max(shakeAmp, u > 0.72 ? (u - 0.72) * 14 : 0);
    const sx = (Math.random() - 0.5) * shake, sy = (Math.random() - 0.5) * shake;
    const twitch = Math.max(0, Math.sin(t * 1.7) * Math.sin(t * 2.9) - 0.7) * 3 * u;
    const reach = smooth(0.62, 1, u) * 0.5 + e * 0.5;

    // ---- backlight: pale fog glow so the black body reads ----
    ctx.setTransform(dpr, 0, 0, dpr, sx * dpr, sy * dpr);
    const emerge = smooth(0.03, 0.5, u) ** 1.2;
    const glowA = 0.5 * emerge + 0.1 * smooth(0.0, 0.3, u) * vis + e * 0.5;
    const gy = feetY - 0.68 * s;
    const g = ctx.createRadialGradient(cx, gy, 0, cx, gy, Math.max(W, H) * lerp(0.35, 0.8, ease) * (1 + e));
    g.addColorStop(0, `rgba(120,146,184,${glowA})`); g.addColorStop(0.45, `rgba(60,80,112,${glowA * 0.45})`); g.addColorStop(1, 'rgba(20,28,46,0)');
    ctx.fillStyle = g; ctx.fillRect(-40, -40, W + 80, H + 80);
    if (flash > 0) { ctx.fillStyle = `rgba(214,226,246,${flash})`; ctx.fillRect(-40, -40, W + 80, H + 80); }

    // ---- creature + thorn vines into the offscreen buffer (all pure black) ----
    octx.setTransform(1, 0, 0, 1, 0, 0); octx.clearRect(0, 0, off.width, off.height);
    octx.setTransform(dpr, 0, 0, dpr, sx * dpr, sy * dpr);
    for (const v of vines) {
      const grow = smooth(v.th, v.th + 0.4, u) * (js ? 1 : vis);
      if (grow < 0.02) continue;
      octx.save();
      octx.fillStyle = octx.strokeStyle = '#000'; octx.lineCap = 'round'; octx.lineJoin = 'round';
      octx.translate(v.left ? -10 : W + 10, v.y * H); octx.scale(H * 0.55, H * 0.55);
      drawChain(octx, v.chain, 0, 0, (v.left ? 0 : Math.PI) + v.tilt + (v.left ? 0.15 : -0.15), t, 0.012 + 0.02 * u, grow);
      octx.restore();
    }
    octx.save(); octx.translate(cx, feetY); octx.scale(s, s);
    drawCreature(octx, u, t, reach, twitch);
    octx.restore();

    // rim light via one blurred blit
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.save(); ctx.shadowColor = `rgba(150,182,226,${0.12 + 0.55 * emerge})`; ctx.shadowBlur = (8 + 20 * u) * dpr;
    ctx.globalAlpha = clamp01(emerge * 2 + e); ctx.drawImage(off, 0, 0); ctx.restore();

    // ---- mist hides the legs early, thins as it closes in ----
    ctx.setTransform(dpr, 0, 0, dpr, sx * dpr, sy * dpr);
    const cover = lerp(0.5, 0.14, smooth(0.1, 0.9, u)) * smooth(0.04, 0.4, u) * (1 - e);
    for (let layer = 0; layer < 3; layer++) {
      const yL = feetY - s * (0.02 + layer * 0.07), sp = 6 + layer * 5;
      for (let j = 0; j < 6; j++) {
        const px = ((j * W / 4 + t * sp * (layer % 2 ? -1 : 1)) % (W * 1.5) + W * 1.5) % (W * 1.5) - W * 0.25;
        const rx = W * (0.2 + layer * 0.05), ry = s * (0.16 + layer * 0.06);
        ctx.save(); ctx.translate(px, yL); ctx.scale(1, ry / rx);
        const mg = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
        mg.addColorStop(0, `rgba(104,124,156,${cover * 0.28})`); mg.addColorStop(0.5, `rgba(104,124,156,${cover * 0.1})`); mg.addColorStop(1, 'rgba(104,124,156,0)');
        ctx.fillStyle = mg; ctx.beginPath(); ctx.arc(0, 0, rx, 0, TAU); ctx.fill(); ctx.restore();
      }
    }

    // ---- vignette (tightens and throbs), grain ----
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const va = clamp01((0.25 + 0.55 * u + 0.12 * pulse * u) * vis);
    const vg = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * lerp(0.5, 0.28, u), W / 2, H / 2, Math.max(W, H) * 0.78);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, `rgba(${Math.round(24 * u * u)},0,0,${va})`);
    ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
    ctx.save(); ctx.globalAlpha = (0.035 + 0.07 * u) * vis; ctx.globalCompositeOperation = 'overlay';
    ctx.fillStyle = ctx.createPattern(grainTile, 'repeat')!;
    const gx = Math.floor(Math.random() * 128), gyy = Math.floor(Math.random() * 128);
    ctx.translate(-gx, -gyy); ctx.fillRect(0, 0, W + 128, H + 128); ctx.restore();

    const cover2 = Math.max(black, veil);
    if (cover2 > 0) { ctx.fillStyle = `rgba(0,0,0,${cover2})`; ctx.fillRect(0, 0, W, H); }
  }

  const loop = (ms: number) => { frame(ms / 1000); raf = requestAnimationFrame(loop); };

  return {
    setThreat: (v) => { target = clamp01(v / 100); },
    triggerJumpscare: (done) => { if (!js) js = { t0: null, done, sounded: false }; },
    setReducedMotion: (b) => { reduced = b; },
    setAudio: (a) => { audio = a; },
    resize,
    start: () => { cancelAnimationFrame(raf); last = performance.now() / 1000; raf = requestAnimationFrame(loop); },
    stop: () => cancelAnimationFrame(raf),
    frame,
    snap: (v) => { target = shown = clamp01(v / 100); },
  };
}
