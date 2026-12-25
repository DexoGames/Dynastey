import { drawField, type Ctx } from "../../src/stage/sigils";
import { CREAM, GOLD, INK, mix } from "../../src/stage/palette";
import { card, type Expr, type Face, type Rest } from "./people";

/**
 * The second go. Small eyes, heavy lids, nobody looking straight out of the
 * card, and the feeling in a brow or one corner of a mouth. Hair and clothes are
 * single shapes, so the face is always the busiest part of the picture.
 */
export interface Look {
  name: string; frame: "ink" | "own" | "none";
  line: "brush" | "thin" | "none"; weight: number; tint: boolean;
  shade: "flat" | "cut" | "paint" | "planes" | "none";
  eyes: "lid" | "dot" | "slit";
  /** How round, how shaky, how far a face is pushed, and how strongly it is acted. */
  curve: number; wobble: number; push: number; act: number;
  paper?: boolean; slip?: boolean;
  /** The third go: whole eyes, straighter heads, cleaner colour, and no more acting than the game has now. */
  mid?: boolean; body?: "half" | "whole";
}
const base: Look = { name: "", frame: "ink", line: "brush", weight: 1, tint: false, shade: "flat", eyes: "lid", curve: 0.36, wobble: 0.35, push: 1.2, act: 1 };
export const LOOKS: Look[] = [
  { ...base, name: "Storybook" },
  { ...base, name: "Paper cut", frame: "none", line: "none", eyes: "slit", paper: true, curve: 0.2, wobble: 0.5, push: 1.4 },
  { ...base, name: "Coloured line", frame: "own", line: "thin", tint: true, shade: "none", slip: true, wobble: 0.6 },
  { ...base, name: "Painted", frame: "none", line: "none", shade: "paint", push: 1.1 },
  { ...base, name: "Woodcut", weight: 1.25, shade: "cut", curve: 0.26 },
  { ...base, name: "Caricature", weight: 1.1, eyes: "dot", push: 2.4, wobble: 0.7, act: 1.35 },
  { ...base, name: "Chiselled", frame: "none", line: "none", shade: "planes", eyes: "slit", curve: 0.02, wobble: 0, push: 1.5 },
  { ...base, name: "Half length", weight: 0.9, body: "half", act: 1.15 },
  { ...base, name: "Little people", frame: "own", line: "thin", tint: true, eyes: "dot", body: "whole", act: 1.3 },
];
/** The same styles, half way back towards the first ones. */
export const MIDDLE: Look[] = LOOKS.map((q) => ({ ...q, mid: true, eyes: "lid", wobble: q.wobble * 0.35, act: 1, push: 1 + (q.push - 1) * 0.7 }));
let S: Look = base, seed = 0;
const SKIN1 = ["#f8dcc2", "#efc7a3", "#dca87d", "#bd8458", "#91603d", "#66412b"], HAIR1 = ["#2a2430", "#432c20", "#6b4422", "#96431f", "#cf6423", "#d99a35", "#e8ca7e"], EYES1 = ["#6b411c", "#8c6824", "#457f4b", "#3572aa", "#64808f", "#6b4aa0"];

const SKIN = ["#f1d3b8", "#e3ba96", "#cf9b73", "#ac7750", "#80553a", "#5a3b2a"], HAIR = ["#29242a", "#3f2b21", "#634226", "#86401f", "#b45c28", "#c08e3f", "#d6bb7c"], EYES = ["#4a2e18", "#6b5222", "#4b6a48", "#456a86", "#66757c", "#5b4a72"];
const pick = <T,>(xs: T[], v: number) => xs[Math.max(0, Math.min(xs.length - 1, Math.floor(v * xs.length)))];
const own = (n: number) => { const x = Math.sin(seed * 12.9898 + n * 78.233) * 43758.5453; return x - Math.floor(x); };
const lum = (h: string) => { const n = parseInt(h.slice(1), 16); return ((n >> 16) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11) / 255; };
type V = [number, number, 1?];
type P = [number, number];

// ---- the pen ---------------------------------------------------------------------------

/** A curve through points, as a run of short steps, so that it can shake, tear or swell. */
function run(v: V[], closed: boolean): P[] {
  const n = v.length, at = (i: number) => (closed ? v[(i + n) % n] : v[Math.max(0, Math.min(n - 1, i))]), out: P[] = [];
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2), L = Math.hypot(c[0] - b[0], c[1] - b[1]), k = L * S.curve;
    const to = (p: V, q: V): P => { const x = q[0] - p[0], y = q[1] - p[1], l = Math.hypot(x, y) || 1; return [x / l * k, y / l * k]; };
    const u = b[2] ? to(b, c) : to(a, c), w = c[2] ? to(b, c) : to(b, d), N = Math.max(3, Math.ceil(L / 1.6));
    for (let j = i ? 1 : 0; j <= N; j++) {
      const t = j / N, q = 1 - t, f = (z: 0 | 1) => q * q * q * b[z] + 3 * q * q * t * (b[z] + u[z]) + 3 * q * t * t * (c[z] - w[z]) + t * t * t * c[z], x = f(0), y = f(1);
      // The shake belongs to the page and not to the shape, so things that touch still touch.
      out.push([x + S.wobble * Math.sin(y * 0.43 + seed) * Math.cos(x * 0.21 + seed * 1.7), y + S.wobble * Math.sin(x * 0.39 + seed * 0.6) * Math.cos(y * 0.23)]);
    }
  }
  return out;
}
const trace = (ctx: Ctx, p: P[], closed = true) => { ctx.beginPath(); p.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); if (closed) ctx.closePath(); };
const within = (ctx: Ctx, p: P[], draw: () => void) => { ctx.save(); trace(ctx, p); ctx.clip(); draw(); ctx.restore(); };
const edge = (c: string) => (S.tint ? mix(c, "#2b1024", lum(c) < 0.2 ? 0.55 : 0.52) : INK);
/** Round the outside of a shape, leaning harder on the side away from the light. */
function contour(ctx: Ctx, p: P[], w: number, c: string) {
  if (S.line === "none") return;
  ctx.lineJoin = ctx.lineCap = "round"; ctx.strokeStyle = ctx.fillStyle = c;
  if (S.line === "thin") { trace(ctx, p); ctx.lineWidth = w * 0.72 * S.weight; ctx.stroke(); return; }
  let area = 0; p.forEach(([x, y], i) => { const q = p[(i + 1) % p.length]; area += x * q[1] - q[0] * y; });
  const s = area > 0 ? 1 : -1, n = p.length, I: P[] = [], O: P[] = [];
  p.forEach((q, i) => {
    const a = p[(i - 2 + n) % n], b = p[(i + 2) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = s * (b[1] - a[1]) / l, ny = -s * (b[0] - a[0]) / l, k = w * S.weight * (0.36 + 0.5 * Math.max(0, nx * 0.75 + ny * 0.66));
    I.push([q[0] - nx * w * 0.24, q[1] - ny * w * 0.24]); O.push([q[0] + nx * k, q[1] + ny * k]);
  });
  ctx.beginPath(); for (const r of [O, I]) { r.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); } ctx.fill("evenodd");
  trace(ctx, p); ctx.lineWidth = w * 0.42 * S.weight; ctx.stroke();
}
/** A stroke that lands, swells and leaves. */
function ink(ctx: Ctx, v: V[], w: number, c: string, tail = 0.25) {
  const p = run(v, false), n = p.length - 1, L: P[] = [], R: P[] = [];
  p.forEach((q, i) => { const a = p[Math.max(0, i - 1)], b = p[Math.min(n, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, t = i / n, k = w / 2 * (tail + (1 - tail) * Math.sin(Math.PI * Math.min(1, t * 1.02 + 0.06) ** 0.8)), nx = -(b[1] - a[1]) / l * k, ny = (b[0] - a[0]) / l * k; L.push([q[0] + nx, q[1] + ny]); R.push([q[0] - nx, q[1] - ny]); });
  trace(ctx, [...L, ...R.reverse()]); ctx.fillStyle = c; ctx.fill();
}
/** Lay a shape down in this style. The second colour is its shadow, where `dim` says. */
function put(ctx: Ctx, v: V[] | P[], c: string, o: { w?: number; dim?: V[]; dark?: string; raw?: boolean } = {}) {
  const p = o.raw ? (v as P[]) : run(v as V[], true), w = o.w ?? 2.2;
  ctx.save();
  if (S.paper && w) { const k = ctx.getTransform().a; ctx.shadowColor = "rgba(24,12,18,.5)"; ctx.shadowBlur = 1.8 * k; ctx.shadowOffsetX = 0.8 * k; ctx.shadowOffsetY = 1.4 * k; }
  if (S.slip && w) ctx.translate(1.1, 0.9);
  trace(ctx, p); ctx.fillStyle = c; ctx.fill();
  ctx.restore();
  if (S.shade === "paint" && w > 1) within(ctx, p, () => daub(ctx, p, c, o.dark ?? mix(c, "#241018", 0.4)));
  else if (o.dim && S.shade !== "none") within(ctx, p, () => {
    const d = run(o.dim!, true);
    if (S.shade !== "cut") { trace(ctx, d); ctx.fillStyle = o.dark ?? mix(c, "#241018", 0.3); ctx.fill(); return; }
    within(ctx, d, () => { const pale = lum(c) < 0.3; for (let y = -30; y < 130; y += 3.1) ink(ctx, [[34, y], [62, y + 7], [104, y + 20]], 1.75, pale ? mix(c, CREAM, 0.72) : INK, 0.5); });
  });
  if (w) contour(ctx, p, w, edge(c));
  return p;
}
/** Short brush marks, light from the left, that never quite cover what is under them. */
function daub(ctx: Ctx, p: P[], c: string, dark: string) {
  const xs = p.map((q) => q[0]), ys = p.map((q) => q[1]), x1 = Math.min(...xs), x2 = Math.max(...xs), y1 = Math.min(...ys), y2 = Math.max(...ys), n = Math.min(150, Math.round((x2 - x1) * (y2 - y1) / 13)), light = mix(c, "#ffe9c4", 0.22);
  const r = (i: number) => { const q = Math.sin(i * 91.7 + x1 * 3.1 + seed) * 9871.3; return q - Math.floor(q); };
  ctx.lineCap = "round";
  for (let i = 0; i < n; i++) {
    const x = x1 + r(i) * (x2 - x1), y = y1 + r(i + 500) * (y2 - y1), t = (x - x1) / (x2 - x1) * 0.9 + (y - y1) / (y2 - y1) * 0.35 - 0.12 + (r(i + 900) - 0.5) * 0.3, a = 1.1 + (r(i + 70) - 0.5) * 0.9 + (x - (x1 + x2) / 2) / (x2 - x1) * 0.7, l = 2.4 + r(i + 33) * 3;
    ctx.globalAlpha = 0.42; ctx.strokeStyle = t < 0.42 ? mix(light, c, Math.max(0, t) / 0.42) : mix(c, dark, Math.min(1, (t - 0.42) / 0.45)); ctx.lineWidth = 2.2 + r(i + 12) * 2.2;
    ctx.beginPath(); ctx.moveTo(x - Math.cos(a) * l, y - Math.sin(a) * l); ctx.quadraticCurveTo(x + 0.8, y, x + Math.cos(a) * l, y + Math.sin(a) * l); ctx.stroke();
  }
  ctx.globalAlpha = 1;
}
const both = (h: V[]): V[] => { const f = ([x, y, c]: V, d: number): V => (c ? [50 + x * d, y, 1] : [50 + x * d, y]); return [...h.map((p) => f(p, 1)), ...[...h].reverse().filter((p) => p[0] !== 0).map((p) => f(p, -1))]; };
/** The outline of a head of curls: one line that bounces. */
function puff(v: V[], bump: number, wide = 6.4): P[] {
  const p = run(v, true); let s = 0, area = 0;
  p.forEach(([x, y], i) => { const q = p[(i + 1) % p.length]; area += x * q[1] - q[0] * y; });
  return p.map((q, i) => { const a = p[(i - 1 + p.length) % p.length], b = p[(i + 1) % p.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; s += Math.hypot(q[0] - a[0], q[1] - a[1]) * (i ? 1 : 0); const k = bump * Math.abs(Math.sin(Math.PI * s / wide)) * Math.sign(area); return [q[0] + (b[1] - a[1]) / l * k, q[1] - (b[0] - a[0]) / l * k] as P; });
}

// ---- feeling ----------------------------------------------------------------------------

export interface Mood {
  tilt: number; tuck: number; shrug: number;
  /** Where the eyes have gone, and how far each lid has come down or up. */
  gaze: P; lid: P; low: number; wide: number;
  /** Inner and outer end of the left brow, then the right. Up is negative. */
  brow: [number, number, number, number];
  /** Left corner, middle, right corner; then how open, and how pressed together. */
  lips: [number, number, number]; open: number; tight: number;
}
const m0: Mood = { tilt: 0, tuck: 0, shrug: 0, gaze: [0.15, 0], lid: [0.2, 0.2], low: 0, wide: 1, brow: [0, 0, 0, 0], lips: [0, 0.4, 0], open: 0, tight: 0 };
const REST: Record<Rest, Partial<Mood>> = {
  plain: { gaze: [0.35, 0.1], lips: [0.2, 0.3, -0.3] },
  warm: { tilt: 2.5, lid: [0.3, 0.34], low: 0.4, brow: [-0.7, 0.3, -0.5, 0.5], lips: [-1, 0.7, -1.5] },
  stern: { tuck: 1.4, lid: [0.34, 0.3], low: 0.15, gaze: [0, 0], brow: [1.7, -0.3, 1.4, -0.2], lips: [1, -0.1, 0.8], tight: 0.25 },
  smirk: { tilt: -3, lid: [0.42, 0.3], low: 0.2, gaze: [0.75, 0], brow: [0.7, 0.2, -0.9, -1.2], lips: [0.5, 0.5, -1.9] },
  wistful: { tilt: -5, lid: [0.34, 0.34], gaze: [-0.75, -0.45], brow: [-1.4, 0.7, -1.1, 0.8], lips: [0.5, 0.1, 0.3], tight: 0.15 },
  haughty: { tilt: 1.5, tuck: -2.4, lid: [0.52, 0.5], gaze: [0.35, 0.5], brow: [-0.5, -1.1, -1, -1.4], lips: [0.9, -0.2, 0.5], tight: 0.15 },
  wary: { tilt: 2, shrug: 1.4, lid: [0.18, 0.3], low: 0.25, gaze: [0.95, 0.05], brow: [-1.3, 0.2, 0.6, 0.2], lips: [0.3, 0.1, 0.7], tight: 0.3 },
};
const FEEL: Record<Exclude<Expr, "calm">, Partial<Mood>> = {
  glad: { tilt: -4, tuck: -0.8, lid: [0.42, 0.38], low: 0.7, gaze: [0.4, 0], brow: [-1.2, -0.2, -1.5, -0.4], lips: [-2.5, 0.4, -2.9], open: 2.1 },
  angry: { tuck: 2.8, shrug: 2, lid: [0.36, 0.3], low: 0.45, gaze: [0, -0.2], brow: [3.1, -0.9, 2.7, -1.1], lips: [1.6, -0.5, 1.1], tight: 0.12 },
  sly: { tilt: 5, tuck: 1, lid: [0.55, 0.42], low: 0.35, gaze: [0.95, 0.1], brow: [1.5, 0.4, -1.3, -2], lips: [0.3, 0.5, -2.4] },
  grief: { tilt: -7, tuck: 3, shrug: -1.4, lid: [0.5, 0.46], low: 0.25, gaze: [-0.35, 0.8], brow: [-3, 1.4, -2.5, 1.6], lips: [1.7, -0.5, 1.4], tight: 0.12 },
  ill: { tilt: 7, tuck: 2, shrug: -1, lid: [0.62, 0.55], gaze: [0.1, 0.6], brow: [-1.5, 0.9, -0.9, 0.8], lips: [0.8, 0.1, 1.1], open: 0.5 },
  fear: { tilt: -2.5, tuck: -1, shrug: 3.4, lid: [0, 0], wide: 1.42, gaze: [0.85, 0], brow: [-3.2, -1, -2.8, -0.6], lips: [1.2, 0, 0.9], open: 1.5 },
  dead: { tilt: 5, tuck: 1, lid: [1, 1], brow: [0, 0.4, 0, 0.4], lips: [0.5, 0.2, 0.7], open: 0.3 },
  love: { tilt: 7, lid: [0.36, 0.32], low: 0.35, gaze: [0.7, -0.15], brow: [-1.6, 0.1, -1.3, 0.2], lips: [-1.1, 0.7, -1.9] },
};
/** What the game does now, with nothing thrown in: the head stays up and the eyes stay on whoever is looking. */
const PLAIN: Record<Exclude<Expr, "calm">, Partial<Mood>> = {
  glad: { lid: [0.16, 0.16], low: 0.35, brow: [-0.9, -0.2, -0.9, -0.2], lips: [-1.7, 0.5, -1.7], open: 2.3 },
  angry: { tuck: 0.8, lid: [0.2, 0.2], low: 0.15, brow: [2.7, -0.8, 2.7, -0.8], lips: [1.7, -0.8, 1.7], open: 1.7 },
  sly: { tilt: 1.5, lid: [0.34, 0.28], gaze: [0.45, 0], brow: [1.2, 0.2, -0.7, -1.1], lips: [0.4, 0.5, -1.9] },
  grief: { tilt: -1.5, tuck: 1, lid: [0.26, 0.26], gaze: [0, 0.25], brow: [-2.1, 1.1, -2.1, 1.1], lips: [1.6, -0.3, 1.6] },
  ill: { tilt: 1.5, tuck: 0.6, lid: [0.42, 0.42], brow: [-1, 0.6, -1, 0.6], lips: [0.8, 0, 0.5] },
  fear: { shrug: 1.2, lid: [0, 0], wide: 1.2, brow: [-2.2, -0.9, -2.2, -0.9], lips: [0.9, 0, 0.9], open: 1.4 },
  dead: { lid: [1, 1], lips: [0.3, 0.2, 0.3] },
  love: { tilt: 1.5, lid: [0.18, 0.18], low: 0.25, brow: [-0.9, 0, -0.9, 0], lips: [-1.6, 0.7, -1.6] },
};
function settled(f: Face): Mood {
  const base: Mood = { ...m0, lid: [0.1, 0.1], gaze: [0, 0], lips: [0, 0.4, 0] };
  if (f.expr !== "calm") return { ...base, ...PLAIN[f.expr] };
  const r = { ...m0, ...REST[f.rest ?? "plain"] }, k = 0.36;
  return { ...base, tilt: r.tilt * 0.25, tuck: r.tuck * 0.25, lid: [0.08 + r.lid[0] * 0.3, 0.08 + r.lid[1] * 0.3], gaze: [r.gaze[0] * 0.2, r.gaze[1] * 0.2], brow: r.brow.map((x) => x * 0.55) as Mood["brow"], lips: [r.lips[0] * 0.6, 0.4 + r.lips[1] * k, r.lips[2] * 0.6] };
}
export function mood(f: Face, k = S.act): Mood {
  if (S.mid) return settled(f);
  const m = { ...m0, ...(f.expr === "calm" ? REST[f.rest ?? "plain"] : FEEL[f.expr]) };
  // Everybody has a side they favour.
  const z = Math.sin(f.seed * 7.31 + 2.2) * 43758.5; if (z - Math.floor(z) < 0.5) { const [a, b, c, d] = m.brow, [l, n, r] = m.lips; m.tilt = -m.tilt; m.gaze = [-m.gaze[0], m.gaze[1]]; m.lid = [m.lid[1], m.lid[0]]; m.brow = [c, d, a, b]; m.lips = [r, n, l]; }
  return { ...m, tilt: m.tilt * k, tuck: m.tuck * k, shrug: m.shrug * k, brow: m.brow.map((x) => x * k) as Mood["brow"], lips: m.lips.map((x) => x * k) as Mood["lips"] };
}

// ---- the bones --------------------------------------------------------------------------

interface Bones { w: number; top: number; eye: number; gap: number; ex: number; nose: number; tip: number; mouth: number; mw: number; chin: number; jaw: number; cw: number; t: number; kid: number; old: number; girl: boolean; skin: string; shade: string; line: string; hair: string; dark: string; g: Face["genes"] }
function bones(f: Face): Bones {
  const o = f.genes, far = (v: number) => Math.max(-0.45, Math.min(1.45, 0.5 + (v - 0.5) * S.push)), g = { ...o, face: far(o.face), jaw: far(o.jaw), nose: far(o.nose), ear: far(o.ear), brow: far(o.brow), mouth: far(o.mouth) };
  const girl = f.sex === "f", kid = f.age >= 16 ? 0 : 1 - f.age / 16, old = Math.max(0, Math.min(1, (f.age - 44) / 26)), q = Math.min(0.999, o.skin) * 5, tones = S.mid ? SKIN1 : SKIN, s0 = mix(tones[Math.floor(q)], tones[Math.ceil(q)], q % 1);
  let skin = f.expr === "ill" ? mix(s0, "#a3ad7c", 0.4) : f.expr === "dead" ? mix(s0, "#a5a097", 0.45) : s0;
  if (S.shade === "cut") skin = mix("#ecd9b8", skin, 0.84);
  const hair = mix(pick(S.mid ? HAIR1 : HAIR, o.hair), "#cfcabf", Math.min(0.92, old * 1.1)), side = own(21) > 0.5 ? 1 : -1, big = S.push > 2 ? 1 : 0;
  return {
    g: o, girl, kid, old, skin, hair, shade: mix(skin, "#4d1f28", 0.27), line: mix(skin, S.tint ? "#3a1420" : "#1d1012", 0.74), dark: mix(hair, "#140d12", 0.42),
    w: 15.6 + g.face * 6 + kid * 2 - (girl ? 0.8 : 0), top: 22 + kid * 3, eye: 47 + kid * 4.6, gap: 7.3 + g.face * 1.7 - big * 0.8 + (S.mid ? 0.9 : 0), ex: (S.mid ? 4.5 : 3.7) + kid * 0.5 + (girl ? 0.25 : 0), nose: 57.6 + g.nose * 3.4 - kid * 0.6 + big * 1.5, tip: 2.3 + g.nose * 2.1 - kid * 1.2 + big * (1.2 + g.nose * 2.6), mouth: 65.6 + g.nose * 1.4 + kid * 0.4 + big * 1.8, mw: 4.6 + g.mouth * 2.3 - kid * 1.1,
    chin: 74.6 + g.jaw * 4.4 - kid * 2.4 - (girl ? 1.2 : 0) + big * 1.6, jaw: 0.6 + g.jaw * 0.28 - (girl ? 0.08 : 0) + kid * 0.1, cw: 3.8 + g.jaw * 4.8 - (girl ? 1.4 : 0) + kid, t: side * (2.4 + own(22) * 2.4) * (1 - kid * 0.3) * (S.mid ? 0.42 : 1),
  };
}

// ---- the picture --------------------------------------------------------------------------

export function drawLook(ctx: Ctx, f: Face, look: Look) {
  S = look; seed = f.seed;
  const b = bones(f), m = mood(f), c = f.colour, back = S.shade === "paint" ? mix(c.dark, "#1b1210", 0.35) : mix(c.main, c.dark, S.mid ? 0.08 : 0.3);
  ctx.save();
  card(ctx, f.sex, 0, 0, 100); ctx.clip();
  ctx.fillStyle = back; ctx.fillRect(0, 0, 100, 100);
  if (S.shade === "paint") { const p: P[] = [[0, 0], [100, 0], [100, 100], [0, 100]]; daub(ctx, p, back, mix(back, "#0d0808", 0.6)); } else if (S.shade === "cut") for (let y = 4; y < 100; y += 5) { ctx.fillStyle = mix(c.main, c.dark, 0.75); ctx.fillRect(0, y, 100, 1.3); }
  else drawField(ctx, f.pattern, mix(back, c.dark, 0.3));
  if (S.body) { const k = S.body === "whole" ? 0.6 : 0.78; ctx.translate(50, S.body === "whole" ? 5 : 6); ctx.scale(k, k); ctx.translate(-50, -13); } else { ctx.translate(50, 98); ctx.scale(1.1, 1.1); ctx.translate(-50, -96); }
  const turn = (draw: () => void) => { ctx.save(); ctx.translate(50, 82); ctx.rotate(m.tilt * Math.PI / 180); ctx.translate(-50, -82 + m.tuck); draw(); ctx.restore(); }, h = hair(f, b);
  turn(() => h.back(ctx));
  ctx.save(); ctx.translate(0, -m.shrug); (S.body === "whole" ? whole : clothes)(ctx, f, b); ctx.restore();
  turn(() => { face(ctx, f, b, m); h.front(ctx); });
  h.over?.(ctx);
  if (S.body) { ctx.translate(0, -m.shrug); hands(ctx, f, b); }
  ctx.restore();
}

function face(ctx: Ctx, f: Face, b: Bones, m: Mood) {
  const { w, t, eye, gap, chin, skin, shade, line, g, kid, old, girl } = b, near = Math.sign(t) || 1;
  /** Somewhere on the face, allowing for the way it is turned. */
  const X = (x: number, y = 50) => 50 + x * (Math.sign(x) === near ? 1 - Math.abs(t) * 0.022 : 1 + Math.abs(t) * 0.01) + t * 0.34 * Math.max(0, Math.min(1.2, (y - 28) / 34));
  const strokes = S.line !== "none", lean = g.face < 0.35 ? 0.05 : 0, soft = S.shade === "planes" || S.shade === "paint" || S.paper;
  // One ear: the other is round the corner.
  const E = 2.2 + g.ear * 2.6, e = -near;
  put(ctx, ([[w - 2, 46], [w + E * 0.7, 45], [w + E, 49.6], [w + E * 0.4, 56], [w - 2, 57]] as V[]).map(([x, y]): V => [50 + e * x, y + kid * 3]), e > 0 ? shade : skin, { w: 1.8 });
  const half: V[] = [[0, b.top], [w * 0.66, b.top + 1.6], [w * 0.98, 32], [w, 43], [w * (0.93 + g.face * 0.05 - lean + kid * 0.05), 55], [w * (b.jaw - old * 0.02), 66], [b.cw, chin - 0.8], [0, chin]];
  const shape = both(half).map(([x, y]): V => [X(x - 50, y), y]);
  const p = put(ctx, shape, skin, { w: 0, dark: shade, dim: [[X(w * 0.72), 18, 1], [X(w * 0.6), 40], [X(w * 0.74), 51], [X(w * 0.42), 62], [X(2), chin - 3], [X(-3), chin + 5, 1], [96, 100, 1], [96, 18, 1]] });
  within(ctx, p, () => {
    const lay = (v: V[], c: string, a = 1) => { ctx.globalAlpha = a; trace(ctx, run(v, true)); ctx.fillStyle = c; ctx.fill(); ctx.globalAlpha = 1; };
    if (S.shade === "planes") { lay([[X(-w), 20, 1], [X(-2), 20, 1], [X(-4), 41, 1], [X(-w), 45, 1]], mix(skin, "#ffe7c6", 0.24)); lay([[X(-w), 53, 1], [X(-6), 56, 1], [X(-5), 66, 1], [X(-w * 0.7), 70, 1]], mix(skin, "#ffe7c6", 0.14)); }
    // Eyes sit in something.
    if (S.shade !== "none" && S.shade !== "cut" && S.eyes !== "dot") for (const d of [-1, 1]) lay([[X(d * 2.6), eye - 5], [X(d * (gap + 4.4)), eye - 4.6], [X(d * (gap + 4)), eye + 1.6], [X(d * (gap - 2)), eye + 2.4], [X(d * 2.4), eye + 1]], shade, (soft ? 0.62 : 0.34) * (S.mid ? 0.55 : 1));
    if (f.expr === "love" || f.expr === "glad" || f.expr === "angry" || kid > 0.3) for (const d of [-1, 1]) lay([[X(d * (gap - 2)), eye + 9], [X(d * (gap + 3)), eye + 6.6], [X(d * (w - 1)), eye + 9], [X(d * (gap + 2)), eye + 12]], "#a8432f", f.expr === "love" ? 0.34 : 0.2);
    if (!girl && f.age > 19 && g.beard > 0.36 && g.beard < 0.5) lay([[X(-w), 57], [X(-6), 63], [X(0), 62], [X(6), 63], [X(w), 57], [X(w), 90, 1], [X(-w), 90, 1]], b.hair, 0.26);
    if (g.freckle > 0.8) for (const [x, y] of [[-9, 8], [-6.4, 10], [6.8, 8.6], [9, 10.4]]) { ctx.fillStyle = mix(skin, "#6b3018", 0.45); ctx.beginPath(); ctx.arc(X(x), eye + y, 0.7, 0, 7); ctx.fill(); }
  });
  contour(ctx, p, 2.2, edge(skin));

  // The nose points where the head does.
  const n = near, by = eye + 1, tip = b.tip, hook = (g.nose - 0.4) * 1.8, nx = (x: number) => X(0) + n * x + t * 0.25;
  if (soft) { trace(ctx, run(n > 0 ? [[nx(0.6), by, 1], [nx(1.6 + hook), by + 5], [nx(tip + 0.8), b.nose - 1.4], [nx(tip - 0.6), b.nose + 0.8, 1], [nx(-1.6), b.nose + 1, 1], [nx(0), b.nose - 2.6]] : [[nx(-0.6), by, 1], [nx(0.4), b.nose - 3], [nx(tip - 0.4), b.nose + 0.2, 1], [nx(0.6), b.nose + 1.4], [nx(-tip - 0.6), b.nose + 0.6, 1], [nx(-1.8), b.nose - 3.6]], true)); ctx.fillStyle = mix(shade, "#2b1016", 0.14); ctx.fill(); }
  if (strokes) { if (S.body !== "whole") ink(ctx, [[nx(1), by + 1.6], [nx(1.7 + hook), by + 5], [nx(tip + 0.6), b.nose - 1.4]], 1.25, line, 0.1); ink(ctx, [[nx(tip + 0.8), b.nose - 1.6], [nx(tip - 0.6), b.nose + 0.7], [nx(-tip * 0.5), b.nose + 0.5]], 1.7, line, 0.3); }
  else ink(ctx, [[nx(tip - 0.2), b.nose + 0.4], [nx(0), b.nose + 1.1], [nx(-tip * 0.6), b.nose + 0.3]], 1.3, mix(shade, "#2b1016", 0.5), 0.3);

  for (const d of [-1, 1] as const) {
    const i = d < 0 ? 0 : 1, k = d === near ? 0.88 : 1, x0 = X(d * gap, 47), ew = b.ex * k, tilt = (g.freckle - 0.5) * 1.3, open = (S.mid ? 3.3 : 2.5) * (1 + kid * 0.25) * m.wide * (1 - m.lid[i]) * (1 - old * 0.12), at = (u: number, y: number): V => [x0 + d * u, eye + y];
    const top: V[] = [at(-ew, 0.7), at(-ew * 0.2, -open), at(ew * 0.55, -open * 0.72 + 0.1), at(ew, 0.1 - tilt)], under = open * 0.62 * (1 - m.low) + 0.2, lash = S.tint ? mix(line, INK, 0.5) : INK;
    if (m.lid[i] > 0.9) ink(ctx, [at(-ew, 0.4), at(0, 1.9), at(ew, 0.3)], 1.6, lash, 0.3);
    else if (S.eyes === "dot") {
      const r = 1.42 * (m.wide > 1.2 ? 0.86 : 1) * (S.body === "whole" ? 1.35 : 1), gx = m.gaze[0] * 1.5, gy = m.gaze[1] * 0.9;
      ctx.fillStyle = lash; ctx.beginPath(); ctx.ellipse(x0 + gx, eye + gy + 0.2, r, r * (1.35 - m.lid[i] * 0.8), 0, 0, 7); ctx.fill();
      ink(ctx, [at(-ew * 0.9, 0.2 - m.lid[i] * 0.6), at(0, -open * 0.9 - 0.3), at(ew, -0.2 - tilt)], 1.2, lash, 0.2);
      if (m.low > 0.3 || old > 0.4 || f.expr === "ill" || f.expr === "grief") ink(ctx, [at(-ew * 0.7, 2.5), at(0, 3.1), at(ew * 0.7, 2.3)], 0.8, line, 0.1);
    } else {
      const v: V[] = [[top[0][0], top[0][1], 1], top[1], top[2], [top[3][0], top[3][1], 1], at(ew * 0.3, under + 0.4), at(-ew * 0.4, under + 0.6)], q = run(v, true), slit = S.eyes === "slit";
      trace(ctx, q); ctx.fillStyle = S.mid ? mix("#fdf7ea", skin, 0.07) : slit ? mix("#efe3cd", skin, 0.45) : mix("#f1e6d3", skin, 0.24); ctx.fill();
      if (S.mid) within(ctx, q, () => {
        const r = 2.65 * (1 + kid * 0.14) * (m.wide > 1.1 ? 0.88 : 1), x = x0 + m.gaze[0] * 1.8, y = eye - 0.15 + m.gaze[1] * 1.1 + m.lid[i] * 0.5, col = pick(EYES1, g.eye), disc = (R: number, c: string) => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, R, 0, 7); ctx.fill(); };
        disc(r, mix(col, INK, 0.5)); disc(r * 0.76, col); disc(r * 0.42, INK);
      }); else within(ctx, q, () => { const r = (slit ? 2.3 : 2.05) * (1 + kid * 0.14) * (m.wide > 1.2 ? 0.82 : 1), x = x0 + m.gaze[0] * 1.7, y = eye + 0.1 + m.gaze[1] * 1.1; ctx.fillStyle = mix(pick(EYES, g.eye), INK, slit ? 0.75 : 0.42); ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); if (!slit) { ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(x, y, r * 0.48, 0, 7); ctx.fill(); } });
      ink(ctx, girl ? [...top.slice(0, 3), at(ew + 1, -0.5 - tilt)] : top, girl ? 1.85 : 1.5, lash, 0.35);
      if (!S.paper && S.shade !== "planes") ink(ctx, [at(-ew * 0.6, -open - 0.9), at(0.4, -open - 1.7 + m.lid[i]), at(ew * 0.95, -1.7 - tilt)], 0.75, line, 0.1);
      // The lower lid does the smiling, and the not sleeping.
      const tired = f.expr === "ill" || f.expr === "grief" || old > 0.35 || g.ear > 0.85;
      if (S.mid ? tired && (old > 0.35 || f.expr === "ill") : m.low > 0.2 || tired) ink(ctx, [at(-ew * 0.8, under + 1.8), at(0, under + (tired ? 2.9 : 2)), at(ew * 0.8, under + 1.3)], 0.85, line, 0.1);
    }
    const [bi, bo] = [m.brow[i * 2], m.brow[i * 2 + 1]], thick = 1.15 + Math.max(0, g.brow) * 1.7 + (girl ? -0.35 : 0.5) - kid * 0.5, yb = eye - (S.mid ? 6.1 : 5.3) - (girl ? 0.7 : 0);
    ink(ctx, [[X(d * (gap - 4)), yb + bi + 0.3], [X(d * (gap + 0.4)), yb - 1.1 + (bi + bo) / 2], [X(d * (gap + 4.9)), yb + 0.8 + bo]], thick, mix(b.dark, INK, 0.25 - old * 0.25), 0.3);
  }
  if (f.expr === "angry" || f.expr === "calm" && f.rest === "stern" && !kid) ink(ctx, [[X(-0.9), eye - 6], [X(-1.3), eye - 3]], 0.95, line, 0.1);

  // Mostly one line, and never the same at both ends.
  const y = b.mouth, W = b.mw * (1 - m.tight), [l, mid, r] = m.lips, lipc = girl ? mix(skin, "#8c2f33", 0.5) : mix(skin, "#7c3a33", 0.28), a: V = [X(-W, y), y + l], z: V = [X(W, y), y + r], cx = X(0, y);
  if (m.open > 0.8) {
    const v: V[] = [[a[0], a[1], 1], [cx, y + mid - 0.7], [z[0], z[1], 1], [cx + W * 0.45, y + mid + m.open * 1.3], [cx - W * 0.45, y + mid + m.open * 1.3]], q = run(f.expr === "fear" ? [[cx - W * 0.6, y + 0.6], [cx, y - 1], [cx + W * 0.55, y + 0.4], [cx + 1, y + m.open * 1.9]] : v, true);
    if (f.expr !== "angry") { trace(ctx, q); ctx.fillStyle = "#471519"; ctx.fill(); } if (f.expr === "glad") within(ctx, q, () => { ctx.fillStyle = S.mid ? "#fbf2e2" : "#e9dcc6"; ctx.fillRect(cx - 12, y - 4, 24, 4.3 + mid); });
    if (f.expr === "angry") { const g2 = run([[a[0], y + 2.3, 1], [cx - W * 0.6, y - 1.5], [cx + W * 0.6, y - 1.5], [z[0], y + 2.3, 1]], true); trace(ctx, g2); ctx.fillStyle = "#fbf2e2"; ctx.fill(); ctx.strokeStyle = line; ctx.lineWidth = 1.5; ctx.stroke(); for (const u of [-1.9, 1.9]) ink(ctx, [[cx + u, y - 1.2], [cx + u, y + 2]], 0.9, line, 0.6); }
    if (f.expr !== "angry") ink(ctx, f.expr === "fear" ? [[cx - W * 0.6, y + 0.6], [cx, y - 1], [cx + W * 0.55, y + 0.4]] : [a, [cx, y + mid - 0.7], z], 1.4, line, 0.4);
  } else {
    if (girl || !strokes) { trace(ctx, run([[a[0] + 0.8, a[1], 1], [cx - 1.4, y + mid - 1.2], [cx, y + mid - 0.8], [cx + 1.4, y + mid - 1.2], [z[0] - 0.8, z[1], 1], [cx, y + mid + 1.7 + Math.max(0, g.mouth) * 0.7]], true)); ctx.fillStyle = lipc; ctx.fill(); }
    ink(ctx, [a, [cx - W * 0.35, y + mid + l * 0.15], [cx + W * 0.35, y + mid + r * 0.15], z], 1.5, line, 0.35);
    if (strokes && S.body !== "whole") ink(ctx, [[cx - 2, y + mid + 2.7], [cx + 0.4, y + mid + 3.2], [cx + 2.4, y + mid + 2.6]], 0.85, line, 0.1);
  }
  // A cheek that has moved out of the way of a smile.
  for (const [d, v] of [[-1, l], [1, r]]) if (v < -1.4) ink(ctx, [[X(d * (W + 1.5), y), y + v - 1.9], [X(d * (W + 2.3), y), y + v], [X(d * (W + 1.7), y), y + v + 1.7]], 0.95, line, 0.1);

  // Two marks for age, and a third for a great deal of it.
  if (old > 0.15) { ctx.globalAlpha = Math.min(1, 0.3 + old); const k = -near; ink(ctx, [[nx(-k * 0 - tip - 1.2), b.nose - 0.6], [X(k * (W + 0.8), y), y - 2.6], [X(k * (W + 1.4), y), y + 1.6]], 1.05, line, 0.1); if (old > 0.45) ink(ctx, [[X(-6), 36], [X(0), 35], [X(6.4), 35.8]], 0.95, line, 0.1); if (old > 0.75) ink(ctx, [[X(k * (gap + 5.4)), eye + 0.4], [X(k * (gap + 7.6)), eye + 2.2]], 0.9, line, 0.1); ctx.globalAlpha = 1; }
  if (f.scar) ink(ctx, [[X(-10.4), eye - 8], [X(-8), eye + 3], [X(-8.6), eye + 11]], 1.9, mix(skin, "#7e2226", 0.6), 0.2);
  if (f.expr === "grief") { ctx.fillStyle = mix("#bcd6df", skin, 0.15); trace(ctx, run([[X(-gap - 0.4), eye + 4, 1], [X(-gap + 0.9), eye + 8.4], [X(-gap - 0.5), eye + 9.6], [X(-gap - 1.7), eye + 8.2]], true)); ctx.fill(); }

  // A beard is one shape.
  if (!girl && f.age > 21 && g.beard >= 0.5) {
    const len = g.beard > 0.86 && f.age > 35 ? 13 : g.beard > 0.7 ? 5.5 : 1.8, full = g.beard > 0.6, j = b.jaw;
    if (full) put(ctx, ([[0, y + 2.4 + mid], [W * 0.9, y + 1.4], [W + 1, y - 2.6], [w * 0.8, 58], [w + 0.4, 50, 1], [w + 0.8, 58], [w * j + 2, 68], [b.cw + 3, chin + len * 0.55], [0.4, chin + len, len > 9 ? 1 : undefined]] as V[]).flatMap((q, i, v) => (i ? [q] : v.length ? [q] : [])).reduce<V[]>((o, q) => [...o, q], []).concat(([[b.cw + 3, chin + len * 0.55], [w * j + 2, 68], [w + 0.8, 58], [w + 0.4, 50, 1], [w * 0.8, 58], [W + 1, y - 2.6], [W * 0.9, y + 1.4]] as V[]).map(([x, q, c]): V => (c ? [-x, q, 1] : [-x, q]))).map(([x, q, c]): V => (c ? [X(x, q), q, 1] : [X(x, q), q])), b.hair, { w: 1.9, dark: b.dark, dim: [[X(w * 0.7), 40, 1], [X(w * 0.5), 64], [X(2), chin], [X(0), chin + 20, 1], [96, 110, 1], [96, 40, 1]] });
    else put(ctx, [[X(-3.6), y + 4], [X(0), y + 3.2], [X(3.6), y + 4], [X(3), chin + 1], [X(0), chin + 4.4, 1], [X(-3), chin + 1]], b.hair, { w: 1.5 });
    trace(ctx, run([[X(0), y - 3.6], [X(W * 0.8), y - 2.8], [X(W + 2), y + 0.8 + r * 0.5, 1], [X(W * 0.4), y - 0.9 + mid * 0.5], [X(0), y - 1.4 + mid * 0.4], [X(-W * 0.4), y - 0.9 + mid * 0.5], [X(-W - 2), y + 0.8 + l * 0.5, 1], [X(-W * 0.8), y - 2.8]], true)); ctx.fillStyle = b.dark; ctx.fill();
  }
}

// ---- hair and clothes ---------------------------------------------------------------------

interface Hair { back: (c: Ctx) => void; front: (c: Ctx) => void; over?: (c: Ctx) => void }
function hair(f: Face, b: Bones): Hair {
  const { w, t, g, kid, old, girl } = b, T = b.top, x = (n: number) => 50 + n + t * 0.12, h = b.hair, dark = b.dark, dim: V[] = [[x(w * 0.5), 0, 1], [x(w * 0.62), 30], [x(w * 0.4), 60], [x(w * 0.5), 120, 1], [120, 120, 1], [120, 0, 1]], o = { dark, dim }, cut = S.tint ? edge(h) : mix(dark, INK, 0.45), none = () => {};
  const lay = (c: Ctx, v: V[]) => put(c, v.map(([a, y, k]): V => (k ? [x(a), y, 1] : [x(a), y])), h, o), mark = (c: Ctx, v: V[]) => ink(c, v.map(([a, y]): V => [x(a), y]), 1.15, cut, 0.1), curls = (c: Ctx, v: V[], k: number) => put(c, puff(v.map(([a, y, q]): V => (q ? [x(a), y, 1] : [x(a), y])), k), h, { ...o, raw: true });
  /** Hair that lies on the head, from one temple to the other, with the parting at p. */
  const cap = (p: number, low: number, lift = 0): V[] => [[-w - 1.2, low, 1], [-w - 2, 35], [-w * 0.64, T - 3 - lift], [p * 0.5, T - 6 - lift], [w * 0.64, T - 3 - lift], [w + 2, 35], [w + 1.2, low, 1], [w - 1.6, 40], [w * 0.52 + p * 0.2, 31.5], [p, T + 3.6, 1], [-w * 0.52 + p * 0.2, 31.5], [-w + 1.6, 40]];
  if (girl) switch (f.age < 14 ? pick([1, 3, 5, 2], g.curl) : pick([0, 1, 2, 3, 4, 5, 6], g.curl)) {
    case 0: return { back: (c) => { lay(c, [[-w - 1, 40], [-w - 5, 56], [-w - 3, 66], [-w + 5, 69], [0, 64], [0, 40]]); }, front: (c) => { lay(c, cap(2, 52)); mark(c, [[3, T - 3], [w * 0.7, 30], [w, 44]]); } };
    case 1: return { back: (c) => lay(c, [[-w - 2, 36], [-w - 5, 58], [-w - 7, 80], [-w - 2, 93, 1], [0, 88], [w + 3, 90, 1], [w + 6, 74], [w + 4, 54], [w + 2, 36], [0, T - 4]]), front: (c) => { lay(c, cap(-5, 58)); mark(c, [[-4, T - 3], [w * 0.5, 28], [w, 46]]); } };
    case 2: return { back: (c) => lay(c, [[-w - 1, 38], [-w - 2, 60], [0, 66], [w + 2, 58], [w + 1, 38], [0, T - 4]]), front: (c) => lay(c, cap(4, 51)), over: (c) => { const d = t > 0 ? -1 : 1; lay(c, [[d * (w - 3), 64], [d * (w + 4), 66], [d * (w + 5), 80], [d * (w + 1), 98, 1], [d * (w - 4), 82]]); for (const y of [71, 78, 85]) mark(c, [[d * (w - 3), y - 1.4], [d * w, y + 2], [d * (w + 4), y - 1.8]]); } };
    case 3: return { back: (c) => curls(c, [[0, T - 7], [w * 0.8, T - 4], [w + 6, 36], [w + 8, 56], [w + 3, 72], [0, 70], [-w - 3, 73], [-w - 8, 57], [-w - 6, 36], [-w * 0.8, T - 4]], 2.6), front: (c) => curls(c, [[-w - 2, 49], [-w - 3, 34], [-w * 0.6, T - 3], [0, T - 6], [w * 0.6, T - 3], [w + 3, 34], [w + 2, 49], [w - 1, 41], [w * 0.5, 32], [0, 30], [-w * 0.5, 32], [-w + 1, 41]], 1.7) };
    case 4: { const linen = mix(mix(f.colour.light, CREAM, 0.72), "#8d7c66", 0.14), lin = (c: Ctx, v: V[], w2?: number) => put(c, v.map(([a, y, k]): V => (k ? [x(a), y, 1] : [x(a), y])), linen, { w: w2, dim: [[x(w * 0.7), 0, 1], [x(w + 1), 50], [x(w + 2), 120, 1], [120, 120, 1], [120, 0, 1]] }); // a veil
      return { back: (c) => lin(c, [[0, T - 9], [w * 0.9, T - 4], [w + 6, 40], [w + 8, 66], [w + 12, 90, 1], [0, 86], [-w - 12, 90, 1], [-w - 8, 66], [-w - 6, 40], [-w * 0.9, T - 4]]), front: (c) => { lay(c, cap(1, 44)); lin(c, [[-w - 2.4, 56, 1], [-w - 4, 36], [-w * 0.7, T - 6], [0, T - 10], [w * 0.7, T - 6], [w + 4, 36], [w + 2.4, 56, 1], [w + 0.6, 40], [w * 0.62, T + 2.4], [0, T - 1.4], [-w * 0.62, T + 2.4], [-w - 0.6, 40]]); } }; }
    case 5: return { back: (c) => lay(c, [[0, T - 5], [w + 3, 34], [w + 5, 55], [w + 4, 67, 1], [0, 64], [-w - 4, 68, 1], [-w - 5, 55], [-w - 3, 34]]), front: (c) => lay(c, [[-w - 3, 62, 1], [-w - 3.6, 38], [-w * 0.66, T - 4], [0, T - 7], [w * 0.66, T - 4], [w + 3.4, 36], [w + 2.6, 60, 1], [w - 0.6, 46], [w * 0.5, 38], [-w * 0.5, T + 6, 1], [-w * 0.86, 40]]) };
    default: return { back: (c) => { lay(c, [[-7, T - 2], [-9, T - 11], [-1, T - 17], [8, T - 13], [8, T - 2]]); lay(c, [[-w, 40], [-w + 1, 60], [0, 64], [w, 58], [w, 40], [0, T]]); }, front: (c) => { lay(c, [[-w - 0.6, 48, 1], [-w - 1.4, 33], [-w * 0.6, T - 4], [0, T - 7], [w * 0.6, T - 4], [w + 1.4, 33], [w + 0.6, 48, 1], [w - 1.8, 37], [w * 0.4, 29], [-w * 0.4, 29], [-w + 1.8, 37]]); mark(c, [[-5, 30], [-3, T + 1], [-1, T - 5]]); } };
  }
  const bald = old > 0.4 && g.ear + g.curl * 0.5 < 0.9;
  if (bald) return { back: none, front: (c) => { for (const d of [-1, 1]) lay(c, [[d * (w - 2), 36], [d * (w + 1.6), 35], [d * (w + 3), 44], [d * (w + 1), 55, 1], [d * (w - 1.2), 47]]); } };
  switch (pick(kid > 0 ? [0, 2, 4, 6] : [0, 1, 2, 3, 4, 5, 6], g.curl)) {
    case 0: return { back: none, front: (c) => lay(c, [[-w - 0.8, 48, 1], [-w - 1.4, 34], [-w * 0.7, T - 3.6], [0, T - 6], [w * 0.7, T - 3.6], [w + 1.4, 34], [w + 0.8, 48, 1], [w - 1.6, 39], [w * 0.66, 32, 1], [1, 30], [-w * 0.6, 33, 1], [-w + 1.6, 40]]) };
    case 1: return { back: (c) => lay(c, [[0, T - 4], [w + 3, 36], [w + 5, 60], [w + 7, 76, 1], [0, 72], [-w - 7, 77, 1], [-w - 5, 60], [-w - 3, 36]]), front: (c) => { lay(c, cap(-3, 60)); mark(c, [[-2, T - 2], [w * 0.6, 29], [w, 48]]); } };
    case 2: return { back: none, front: (c) => curls(c, [[-w - 1.6, 46], [-w - 2.4, 33], [-w * 0.66, T - 4], [0, T - 7.4], [w * 0.66, T - 4], [w + 2.4, 33], [w + 1.6, 46], [w - 1, 38], [w * 0.5, 30.6], [0, 29], [-w * 0.5, 30.6], [-w + 1, 38]], 1.8) };
    case 3: return { back: none, front: (c) => { lay(c, [[-w - 0.8, 49, 1], [-w - 1.6, 34], [-w * 0.74, T - 3], [0, T - 7], [w * 0.74, T - 3], [w + 1.6, 34], [w + 0.8, 49, 1], [w - 1.4, 37], [w * 0.7, 28, 1], [w * 0.3, T + 4], [0, T + 7.4, 1], [-w * 0.3, T + 4], [-w * 0.7, 28, 1], [-w + 1.4, 37]]); mark(c, [[-7, T + 4], [-4, T - 1], [0, T - 5]]); } };
    case 4: return { back: none, front: (c) => lay(c, [[-w - 1, 49, 1], [-w - 2.6, 35], [-w * 0.9, T - 1], [-w * 0.4, T - 8, 1], [0, T - 5.4], [w * 0.5, T - 9, 1], [w * 0.8, T - 2], [w + 2.4, 34], [w + 1, 48, 1], [w - 2, 38], [w * 0.56, 36.6, 1], [w * 0.2, 31], [-w * 0.1, 38, 1], [-w * 0.42, 31.6], [-w * 0.76, 38, 1]]) };
    case 5: return { back: (c) => lay(c, [[-w + 2, 50], [-w - 5, 58], [-w - 7, 74], [-w - 2, 84, 1], [-w + 5, 70]]), front: (c) => lay(c, cap(6, 50)) };
    default: return { back: (c) => lay(c, [[0, T - 4], [w + 3, 38], [w + 3.6, 57, 1], [0, 58], [-w - 3.6, 58, 1], [-w - 3, 38]]), front: (c) => lay(c, [[-w - 2.4, 55, 1], [-w - 3, 38], [-w * 0.7, T - 4], [0, T - 7], [w * 0.7, T - 4], [w + 3, 38], [w + 2.4, 54, 1], [w - 0.8, 40.6, 1], [0, 37.6], [-w + 0.8, 41, 1]]) };
  }
}

const cloth = (f: Face, girl: boolean) => { const c = f.colour; if (S.mid) return f.dress === "royal" ? mix(c.dark, "#200d12", 0.12) : girl ? pick([mix(c.light, CREAM, 0.35), mix(c.light, CREAM, 0.7), mix(c.dark, c.main, 0.35), mix(c.light, GOLD, 0.25)], own(1)) : pick([c.dark, mix(c.dark, INK, 0.4), mix(c.dark, "#3a1d10", 0.45), mix(c.dark, c.main, 0.4)], own(1)); return f.dress === "royal" ? mix(c.dark, "#200d12", 0.25) : pick([mix(c.dark, "#3b2a1e", 0.3), mix(c.main, "#4a3426", 0.42), mix(c.dark, "#16120f", 0.5), girl ? mix(c.light, "#a58a68", 0.45) : mix("#6a5a44", c.main, 0.2)], own(1)); };
function clothes(ctx: Ctx, f: Face, b: Bones) {
  const { girl, kid, t } = b, W = (girl ? 28 : 36) - kid * 9, c = cloth(f, girl), end = S.body ? 142 : 110, kind = Math.floor(own(5) * 4), trim = mix(mix(f.colour.light, CREAM, 0.4), "#8d7c66", 0.18), nw = girl ? 5.8 : 8.4 - kid * 2, tx = t * 0.5;
  const V2 = (v: V[]) => v.map(([x, y, k]): V => (k ? [x + tx, y, 1] : [x + tx, y]));
  put(ctx, V2(both([[0, 80], [8, 80.5], [W * 0.56, 84.4], [W - 1, 92], [W + 2, end, 1], [0, end]])), c, { dim: [[56, 70, 1], [62, 88], [60, end, 1], [130, end, 1], [130, 70, 1]] });
  const open = girl && kid < 0.2 && kind < 2 && f.dress !== "royal";
  const neck = both(open ? (kind ? [[0, 64], [nw, 66], [nw, 77], [nw + 5, 81.4], [15, 83.6, 1], [11, 89], [0, 91]] : [[0, 64], [nw, 66], [nw, 77], [nw + 4, 81, 1], [nw + 4.4, 90, 1], [0, 90.6]]) : [[0, 64], [nw, 66], [nw + 0.4, 79], [nw - 1, 83.4], [0, 85.6]]);
  put(ctx, V2(neck), b.skin, { w: open ? 1.6 : 1.9, dark: b.shade, dim: [[30, 60, 1], [50 - nw * 0.5, 76.6], [52, 81], [50 + nw, 86], [70, 90, 1], [70, 60, 1]] });
  if (f.dress === "royal") { const p = put(ctx, V2(both([[0, 85.6], [nw + 0.6, 78, 1], [20, 82], [W - 3, 91], [W - 9, 100], [0, 98]])), "#ddd2bd", { dim: [[60, 70, 1], [64, 110, 1], [130, 110, 1], [130, 70, 1]] }); within(ctx, p, () => { for (const [x, y] of [[-21, 90], [-9, 94], [10, 94], [22, 90]]) ink(ctx, [[50 + x + tx, y - 2], [50 + x + tx, y + 2.6]], 2, INK, 0.2); }); return; }
  if (open) return;
  if (kind === 0) put(ctx, V2(both([[0, 90], [nw + 1.4, 82, 1], [nw + 0.8, 76.6, 1], [0, 82.6]])), trim, { w: 1.7 });
  else if (kind === 1) put(ctx, V2([[50 - nw - 2, 80, 1], [50, 98, 1], [50 + nw + 2, 80, 1], [50 + nw, 79, 1], [50, 86], [50 - nw, 79, 1]]), trim, { w: 1.6 });
  else if (kind === 2) { put(ctx, V2([[50 - W - 3, end, 1], [50 - W - 1, 92], [50 - 16, 81.4], [50 - 7, 79, 1], [50 + 1, 90], [50 + 14, 99], [50 + 18, end, 1]]), mix(f.colour.main, "#3b2a1e", 0.35), { dim: [[56, 70, 1], [54, end, 1], [130, end, 1], [130, 70, 1]] }); ctx.fillStyle = mix(GOLD, "#6b4a18", 0.25); ctx.beginPath(); ctx.arc(50 - 5 + tx, 84.6, 2.2, 0, 7); ctx.fill(); }
  else put(ctx, V2(both([[0, 85.6], [nw + 0.8, 72.6, 1], [nw + 3.4, 80], [nw + 2, 86], [0, 90]])), mix(c, "#0f0b0a", 0.2), { w: 1.8 });
}

function whole(ctx: Ctx, f: Face, b: Bones) {
  const { girl, kid } = b, c = cloth(f, girl), foot = 154 - kid * 28, k = 1 - kid * 0.24, trim = mix(mix(f.colour.light, CREAM, 0.4), "#8d7c66", 0.18), dim: V[] = [[55, 60, 1], [57, 100], [58, 170, 1], [130, 170, 1], [130, 60, 1]];
  ctx.fillStyle = "rgba(20,10,14,.3)"; ctx.beginPath(); ctx.ellipse(52, foot + 1, 32 * k, 4.6, 0, 0, 7); ctx.fill();
  if (f.dress === "royal") put(ctx, both([[0, 80], [20, 84], [28, 118], [35, foot - 1, 1], [0, foot - 1]]), mix(f.colour.main, "#3b2a1e", 0.35), { dim });
  if (!girl) for (const d of [-1, 1]) put(ctx, ([[2, foot - 32, 1], [12, foot - 32, 1], [11, foot - 6], [17, foot - 1], [16, foot + 1.6, 1], [3, foot + 1.6, 1]] as V[]).map(([x, y, q]): V => (q ? [50 + d * x * k, y, 1] : [50 + d * x * k, y])), "#3c2c24", { w: 1.9 });
  put(ctx, both([[0, 64], [6, 66], [6.6, 82], [0, 86]]), b.skin, { w: 1.7 });
  put(ctx, both(girl ? [[0, 82, 1], [6, 79], [16 * k, 85], [12.6 * k, 106], [20 * k, 130], [27 * k, foot, 1], [0, foot + 1]] : [[0, 82, 1], [7, 79], [21 * k, 86], [18 * k, 108], [23 * k, foot - 24, 1], [0, foot - 23]]), c, { dim });
  if (f.dress === "royal") put(ctx, both([[0, 88], [7, 78, 1], [20, 84], [22, 93], [0, 97]]), "#ddd2bd"); else put(ctx, both(girl ? [[0, 104.6], [12.8 * k, 103], [13 * k, 107], [0, 109]] : [[0, 107], [18.4 * k, 105.6], [18.6 * k, 110], [0, 111.6]]), girl ? trim : "#3c2c24", { w: 1.4 });
}

/** A wrist, which way it points, and whether the hand is open or closed. */
type Hold = [number, number, number, boolean];
const HOLDS: Record<string, Hold[]> = {
  plain: [[37, 121, 74, false], [62, 118, -80, false]], warm: [[63, 111, -58, true]], stern: [[36, 119, 66, false], [64, 114, -66, false]], smirk: [[64, 100, -20, false]], wistful: [[72, 90, -14, true]], haughty: [[37, 112, 48, true]], wary: [[41, 113, 26, false], [60, 109, -26, false]],
  glad: [[37, 117, 62, true], [62, 113, -62, true]], angry: [[23, 104, 8, false], [64, 118, -68, false]], sly: [[41, 112, 30, true], [59, 112, -30, true]], grief: [[66, 86, -20, true]], ill: [[36, 118, 60, true], [68, 82, -30, true]], fear: [[41, 97, 16, false], [60, 99, -20, true]], dead: [[38, 113, 62, true], [62, 111, -62, true]], love: [[60, 109, -48, true]],
};
function hands(ctx: Ctx, f: Face, b: Bones) {
  if (f.age < 3) return;
  const small = S.body === "whole", c = mix(cloth(f, b.girl), "#0f0b0a", 0.12), W = small ? (b.girl ? 14 : 19) * (1 - b.kid * 0.24) : (b.girl ? 26 : 34) - b.kid * 8, fat = (small ? 5.2 : 6.6) * (1 - b.kid * 0.2);
  for (const [x, y, a, open] of HOLDS[f.expr === "calm" ? f.rest ?? "plain" : f.expr]) {
    const d = x < 50 ? -1 : 1, sleeve = d > 0 ? mix(c, "#0f0b0a", 0.22) : c, arm = run([[50 + d * (W - 4), 91], [50 + d * (W + (small ? 5 : 2)), small ? 108 : 120], [x, y + 1]], false);
    ctx.lineCap = "round"; ctx.lineJoin = "round"; trace(ctx, arm, false);
    ctx.strokeStyle = edge(sleeve); ctx.lineWidth = fat * 1.75 + 3 * S.weight; ctx.stroke(); ctx.strokeStyle = sleeve; ctx.lineWidth = fat * 1.75; ctx.stroke();
    ctx.save(); ctx.translate(x, y); ctx.rotate(a * Math.PI / 180); const k = (b.girl ? 0.84 : 0.98) * (small ? 0.92 : 1) * (1 - b.kid * 0.25); ctx.scale(-d * k, k);
    const skin = d > 0 ? mix(b.skin, b.shade, 0.35) : b.skin;
    if (open) { put(ctx, [[-4, 2], [-4.6, -6], [-4.2, -13], [-1.6, -16.4], [1.8, -16.6], [4.2, -13.6], [4.4, -9], [7.6, -11.6], [9, -9.4], [5.6, -3.4], [4, 2]], skin, { w: 1.7 }); for (const i of [-1.6, 1.5]) ink(ctx, [[i, -14.6], [i * 0.9, -8.6]], 0.95, b.line, 0.2); }
    else { put(ctx, [[-4, 2], [-5, -4], [-4.4, -9.4], [0, -10.8], [4.6, -9.2], [5.2, -4], [4, 2]], skin, { w: 1.7 }); ink(ctx, [[5, -5.4], [1, -5.8], [-2, -3.8]], 1.1, b.line, 0.2); for (const i of [-1.8, 1.4]) ink(ctx, [[i, -10], [i, -7.4]], 0.95, b.line, 0.2); }
    ctx.restore();
  }
}

// ---- two that share only the feelings --------------------------------------------------------

/** A few flat pieces. The brow and the nose are one stroke, and the lid is a cut across a dark circle. */
export function drawPieces(ctx: Ctx, f: Face, mid = false) {
  S = { ...base, mid, push: 1.5, line: "none", wobble: 0, act: 1.2 }; seed = f.seed;
  const b = bones(f), m = mood(f), c = f.colour, { w, t, g, girl, kid, old, skin, shade, hair: h, dark } = b, n = Math.sign(t), W = w + 1, top = b.top + 1, chin = b.chin - 1;
  const fill = (col: string, draw: () => void) => { ctx.beginPath(); draw(); ctx.fillStyle = col; ctx.fill(); }, poly = (v: P[]) => { v.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); };
  ctx.save(); card(ctx, f.sex, 0, 0, 100); ctx.clip();
  const back = mix(c.main, "#6b5a48", mid ? 0.08 : 0.28); ctx.fillStyle = back; ctx.fillRect(0, 0, 100, 100); fill(mix(back, c.dark, 0.35), () => poly(own(3) > 0.5 ? [[0, 100], [100, 20], [100, 100]] : [[0, 0], [54, 0], [54, 100], [0, 100]]));
  ctx.translate(50, 98); ctx.scale(1.06, 1.06); ctx.translate(-50, -98);
  const turn = (draw: () => void) => { ctx.save(); ctx.translate(50, 84); ctx.rotate(m.tilt * 1.1 * Math.PI / 180); ctx.translate(-50, -84 + m.tuck); draw(); ctx.restore(); }, kind = Math.floor(g.curl * 5);
  const deepen = mix(h, dark, 0.3), chinW = [W * 0.9, W * 0.5, W * 0.2][Math.min(2, Math.floor((1 - g.jaw) * 3))], head: P[] = [[50 - W, top + 8], [50 - W + 7, top], [50 + W - 7, top], [50 + W, top + 8], [50 + W * 0.98, 55], [50 + chinW + t * 0.5, chin], [50 - chinW + t * 0.5, chin], [50 - W * 0.98, 55]];
  turn(() => {
    const deep = mix(h, dark, 0.6); if (girl && kind < 2) fill(deep, () => ctx.roundRect(50 - W - 6, top - 6, W * 2 + 12, kind ? 48 : 74, [W, W, 4, 4]));
    if (girl && kind === 2) fill(dark, () => ctx.arc(50 - n * W * 0.7, top - 1, 10, 0, 7));
    if (girl && kind > 2) fill(dark, () => { ctx.arc(50, 42, W + 9, 0, 7); });
  });
  const W2 = (girl ? 27 : 36) - kid * 9, co = cloth(f, girl);
  ctx.save(); ctx.translate(0, -m.shrug);
  fill(co, () => poly([[50 - W2, 106], [50 - W2 + 5, 88], [50 - 9, 80], [50 + 9, 80], [50 + W2 - 5, 88], [50 + W2, 106]])); fill(mix(co, "#0f0b0a", 0.25), () => poly([[50 + n * 4, 80], [50 + 9, 80], [50 + W2 - 5, 88], [50 + W2, 106], [50 + n * 10, 106]]));
  fill(shade, () => ctx.rect(50 - (girl ? 5.6 : 8), 62, girl ? 11.2 : 16, 21)); fill(f.dress === "royal" ? "#ddd2bd" : mix(c.light, "#a58a68", 0.4), () => poly(f.dress === "royal" ? [[50 - W2 + 5, 88], [41, 79], [50, 87], [59, 79], [50 + W2 - 5, 88], [50, 99]] : [[40, 80], [50, 94], [60, 80], [56, 79], [50, 87], [44, 79]]));
  ctx.restore();
  turn(() => {
    fill(shade, () => ctx.ellipse(50 - n * W, 51, 3.4 + g.ear * 1.6, 5, 0, 0, 7));
    fill(skin, () => poly(head)); ctx.save(); ctx.beginPath(); poly(head); ctx.clip();
    const mid = 50 + t * 1.1, far: P[] = n > 0 ? [[mid, 0], [110, 0], [110, 110], [mid - 2, 110]] : [[mid, 0], [-10, 0], [-10, 110], [mid + 2, 110]];
    fill(shade, () => poly(far));
    if (f.expr === "love" || f.expr === "glad" || f.expr === "angry") fill("rgba(168,67,47,.24)", () => { for (const d of [-1, 1]) ctx.rect(50 + d * W * 0.66 - 4, b.eye + 7.6, 8, 4); });
    if (!girl && f.age > 21 && g.beard > 0.5) { fill(deepen, () => ctx.rect(20, g.beard > 0.75 ? 59 : 63, 60, 40)); fill(dark, () => { ctx.save(); poly(far.map(([x, y]) => [x, Math.max(y, g.beard > 0.75 ? 59 : 63)] as P)); ctx.restore(); }); }
    const bald = !girl && old > 0.4 && g.ear < 0.55; if (!bald) { const lowL = kind % 2 ? 6 : 13, lowR = kind % 2 ? 15 : 9; fill(h, () => poly([[10, 0], [90, 0], [90, top + lowR], [50 + t, top + (kind === 3 ? 5 : 9)], [10, top + lowL]])); fill(dark, () => poly(n > 0 ? [[mid, 0], [90, 0], [90, top + lowR], [mid, top + 8.6]] : [[mid, 0], [10, 0], [10, top + lowL], [mid, top + 8.6]])); }
    ctx.restore();
    const X = 50 + t * 1.1, y0 = b.eye, ln = mix(shade, "#1d1012", 0.72);
    for (const d of [-1, 1] as const) {
      const i = d < 0 ? 0 : 1, x = X + d * (b.gap + (d === n ? -0.9 : 0.3)), R = 2.9 * (1 + kid * 0.2), lid = m.lid[i];
      ctx.save();
      if (mid && lid <= 0.9) { // a plain almond with an eye in it
        const op = 3.2 * m.wide * (1 - lid), E = 4.6, v: P[] = [[x - d * E, y0 + 0.7], [x - d * 1.4, y0 - op], [x + d * 2.2, y0 - op * 0.85], [x + d * E, y0 - 0.2], [x + d * 1.4, y0 + op * 0.62], [x - d * 1.8, y0 + op * 0.62]];
        fill("#fbf4e6", () => poly(v)); ctx.save(); ctx.beginPath(); poly(v); ctx.clip(); const ix = x + m.gaze[0] * 1.6, iy = y0 - 0.1 + m.gaze[1] + lid * 0.4; fill(mix(pick(EYES1, g.eye), INK, 0.15), () => ctx.arc(ix, iy, 2.6, 0, 7)); fill(INK, () => ctx.arc(ix, iy, 1.2, 0, 7)); ctx.restore();
        ctx.strokeStyle = INK; ctx.lineJoin = "round"; ctx.lineWidth = girl ? 1.9 : 1.5; ctx.beginPath(); ctx.moveTo(...v[0]); ctx.lineTo(...v[1]); ctx.lineTo(...v[2]); ctx.lineTo(...v[3]); ctx.stroke();
      } else if (lid > 0.9) { ctx.strokeStyle = INK; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x - 3.4, y0 + 0.8); ctx.lineTo(x + 3.4, y0 + 1.4); ctx.stroke(); }
      else {
        const cut = y0 - R + 0.4 + lid * R * 1.7 - (m.wide - 1) * 3, [bi, bo] = [m.brow[i * 2], m.brow[i * 2 + 1]], inn = cut + bi * 0.4, out = cut + bo * 0.4 + 0.3;
        ctx.beginPath(); ctx.moveTo(x - d * 6, inn); ctx.lineTo(x + d * 6, out); ctx.lineTo(x + d * 6, y0 + 8); ctx.lineTo(x - d * 6, y0 + 8 - m.low * 3); ctx.closePath(); ctx.clip();
        if (m.wide > 1.2) fill("#e6d9c2", () => ctx.arc(x, y0, R + 1.6, 0, 7)); else if (Math.abs(m.gaze[0]) > 0.6) fill(mix("#e6d9c2", skin, 0.3), () => ctx.arc(x, y0, R + 0.7, 0, 7));
        fill(mix(pick(EYES, g.eye), INK, 0.6), () => ctx.arc(x + m.gaze[0] * 1.5, y0 + m.gaze[1], m.wide > 1.2 ? 2 : R - 0.4, 0, 7));
      }
      ctx.restore();
      if (f.expr === "ill" || f.expr === "grief" || old > 0.4) { ctx.strokeStyle = ln; ctx.globalAlpha = 0.5; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x - 2.6, y0 + 4.6); ctx.lineTo(x + 2.8, y0 + 4.2); ctx.stroke(); ctx.globalAlpha = 1; }
    }
    // Brow, nose, brow.
    ctx.strokeStyle = mix(dark, INK, 0.25); ctx.lineJoin = "round"; ctx.lineCap = "butt"; ctx.lineWidth = 1.7 + g.brow * 1.6 - (girl ? 0.5 : 0);
    const yb = y0 - 6.2, brow = (d: 1 | -1) => { const i = d < 0 ? 0 : 1; ctx.beginPath(); ctx.moveTo(X + d * 2.6, yb + m.brow[i * 2]); ctx.lineTo(X + d * (b.gap + 4.6), yb + m.brow[i * 2 + 1] + 0.4); ctx.stroke(); }; brow(1); brow(-1);
    ctx.strokeStyle = ln; ctx.lineWidth = 1.4; ctx.beginPath(); const s0 = -n as 1 | -1; ctx.moveTo(X + s0 * 2.4, yb + m.brow[s0 < 0 ? 0 : 2] + 1); ctx.lineTo(X + n * 0.8, y0 + 1); ctx.lineTo(X + n * (b.tip + 1.4), b.nose); ctx.lineTo(X - n * 1.4, b.nose + 0.8); ctx.stroke();
    const y = b.mouth + 0.6, mw = b.mw * (1 - m.tight), [l, mi, r] = m.lips;
    if (m.open > 0.8 && f.expr !== "angry") fill("#471519", () => poly(f.expr === "fear" ? [[X - 2.6, y - 1], [X + 2.4, y - 1.4], [X + 2, y + 3], [X - 2, y + 3]] : [[X - mw, y + l], [X + mw, y + r], [X + mw * 0.4, y + 3.2], [X - mw * 0.4, y + 3.2]])); else { ctx.strokeStyle = girl ? mix(skin, "#6e1f27", 0.72) : ln; ctx.lineWidth = girl ? 2 : 1.6; ctx.beginPath(); ctx.moveTo(X - mw, y + l); ctx.lineTo(X - mw * 0.2, y + mi); ctx.lineTo(X + mw * 0.4, y + mi); ctx.lineTo(X + mw, y + r); ctx.stroke(); }
    if (f.expr === "grief") fill("#bcd6df", () => poly([[X - b.gap - 0.8, y0 + 4], [X - b.gap + 1, y0 + 4], [X - b.gap + 0.6, y0 + 11], [X - b.gap - 0.8, y0 + 11]]));
    if (f.scar) { ctx.strokeStyle = mix(skin, "#7e2226", 0.6); ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(X - 11, y0 - 8); ctx.lineTo(X - 8, y0 + 10); ctx.stroke(); }
  });
  ctx.restore();
}

/** Side on, and looking somewhere. */
export function drawSide(ctx: Ctx, f: Face, mid = false) {
  S = { ...base, mid, push: 1.35, act: 1.1, wobble: 0.3 }; seed = f.seed;
  const b = bones(f), m = mood(f), c = f.colour, { g, girl, kid, old, skin, shade, line, dark } = b, h = b.hair, back = mix(c.main, c.dark, 0.35);
  ctx.save(); card(ctx, f.sex, 0, 0, 100); ctx.clip(); ctx.fillStyle = back; ctx.fillRect(0, 0, 100, 100); drawField(ctx, f.pattern, mix(back, c.dark, 0.25));
  const [l, , r] = m.lips, corner = f.expr === "calm" || f.expr === "sly" ? (Math.abs(r) > Math.abs(l) ? r : l) : (l + r) / 2, nose = -0.4 + g.nose * 4.6 - kid * 1.6, hook = (g.face - 0.5) * 2.8, jaw = g.jaw * 4.4 - (girl ? 2 : 0) - kid * 2, ridge = girl ? 0 : g.brow * 1.6, my = 65, O = m.open > 0.8 ? m.open * 1.1 : 0, press = m.tight * 2.4, bow = -m.tuck * 3 + (f.expr === "love" ? 4 : f.expr === "wistful" as string ? 0 : 0) + (f.rest === "wistful" && f.expr === "calm" ? 6 : 0);
  const turn = (draw: () => void) => { ctx.save(); ctx.translate(62, 78); ctx.rotate(bow * Math.PI / 180); ctx.translate(-62, -78); draw(); ctx.restore(); }, kind = Math.floor(g.curl * 6), dim: V[] = [[62, 0, 1], [68, 34], [62, 60], [66, 120, 1], [130, 120, 1], [130, 0, 1]], o = { dark, dim };
  const co = cloth(f, girl), long = kind === 1 || kind === 3;
  turn(() => { if (girl && long) put(ctx, [[56, 22], [74, 26], [82, 46], [81, 68], [85, 92, 1], [68, 90], [60, 60]], h, o); if (girl && !long && kind !== 2) put(ctx, [[73, 46], [82, 45], [86, 54], [81, 63], [72, 61]], h, o); if (!girl && kind === 1) put(ctx, [[60, 30], [78, 34], [81, 56], [83, 73, 1], [66, 72], [62, 56]], h, o); });
  put(ctx, [[47, 66], [49, 78], [43, 90], [38, 106, 1], [86, 106, 1], [76, 88], [72, 62, 1]], shade, { w: 2 });
  turn(() => {
    const p = put(ctx, [[55, 22], [43, 25.6], [37, 33], [35 - ridge, 41.6], [36.8, 45.8], [34.6 - hook, 51], [31.6 - nose, 57.4], [32.8 - nose * 0.6, 59.6], [35.6, 60.2], [34 - g.mouth * 0.9 + press, 62.8], [36 + press * 0.4, my, 1], ...(O ? [[39.4, my + O * 0.4, 1] as V] : []), [34.8 - g.mouth * 0.8 + O * 0.5 + press, my + 1.9 + O], [36.6, my + 4.6 + O], [35 - jaw * 0.6, my + 9 + O], [40 - jaw * 0.3, my + 12.8 + O], [49, 76 + O * 0.5], [58, 69], [62, 58], [73, 55], [76, 42], [70, 27]], skin, { dark: shade, dim: [[59, 36, 1], [56, 55], [50, 65], [39, 80, 1], [96, 96, 1], [96, 36, 1]] });
    within(ctx, p, () => { ctx.globalAlpha = 0.34; ctx.fillStyle = shade; trace(ctx, run([[36, 42], [47, 42.6], [46.6, 49.6], [38, 49]], true)); ctx.fill(); ctx.globalAlpha = f.expr === "love" ? 0.32 : f.expr === "glad" || f.expr === "angry" || kid > 0.3 ? 0.2 : 0; ctx.fillStyle = "#a8432f"; ctx.beginPath(); ctx.ellipse(46, 59, 5, 3, -0.2, 0, 7); ctx.fill(); ctx.globalAlpha = 1; });
    ink(ctx, [[35.6, my], [38.4 - press, my + 0.4 + O * 0.4], [41.4 - press * 1.4, my + corner * 0.9 + O * 0.3]], 1.5, line, 0.35); if (corner < -1) ink(ctx, [[42.4, my + corner - 2.4], [43.6, my + corner], [42.8, my + corner + 1.8]], 0.95, line, 0.1);
    ink(ctx, [[33.4 - nose * 0.4, 58.8], [36.2, 57.2], [36.6, 59.4]], 1.2, line, 0.2);
    const y = 47.6, lid = m.lid[1], op = (mid ? 3.3 : 2.5) * m.wide * (1 - lid) * (1 + kid * 0.2);
    if (lid > 0.9) ink(ctx, [[38.8, y + 1], [42, y + 2.2], [45.6, y + 0.8]], 1.6, INK, 0.3);
    else { const q = run([[38.6, y + 0.5], [39.8, y - op], [45.8, y + 0.2, 1], [40.2, y + op * 0.6 * (1 - m.low) + 0.4]], true); trace(ctx, q); ctx.fillStyle = mid ? "#fbf4e6" : mix("#f1e6d3", skin, 0.24); ctx.fill(); within(ctx, q, () => { const X = 39.9 + Math.max(0, -m.gaze[0]), Y = y + m.gaze[1] * 1.1; ctx.fillStyle = mid ? pick(EYES1, g.eye) : mix(pick(EYES, g.eye), INK, 0.5); ctx.beginPath(); ctx.ellipse(X, Y, mid ? 2 : 1.5, mid ? 2.8 : 2.1, 0, 0, 7); ctx.fill(); if (mid) { ctx.fillStyle = INK; ctx.beginPath(); ctx.ellipse(X - 0.2, Y, 1, 1.5, 0, 0, 7); ctx.fill(); } }); ink(ctx, [[38, y - op * 0.4], [39.9, y - op - 0.1], [46.4, y]], girl ? 1.8 : 1.45, INK, 0.35); ink(ctx, [[40.4, y - op - 1.5], [43.4, y - op - 0.9], [46.6, y - 1.5]], 0.75, line, 0.1); if (m.low > 0.2 || old > 0.35 || f.expr === "ill" || f.expr === "grief") ink(ctx, [[39.6, y + 3], [42, y + 3.6], [45, y + 2.4]], 0.85, line, 0.1); }
    ink(ctx, [[36.2 - ridge * 0.4, 41.6 + m.brow[2]], [41, 39.7 + (m.brow[2] + m.brow[3]) / 2], [47.4, 41.8 + m.brow[3]]], 1.3 + g.brow * 1.6 - (girl ? 0.3 : 0), mix(dark, INK, 0.25), 0.3);
    if (f.expr === "grief") { ctx.fillStyle = "#bcd6df"; ctx.beginPath(); ctx.ellipse(41, 54.4, 1.1, 2, 0, 0, 7); ctx.fill(); }
    if (old > 0.2) { ctx.globalAlpha = Math.min(1, old + 0.2); ink(ctx, [[38.2, 60], [42, 62], [43.4, 66.4]], 1, line, 0.1); if (old > 0.5) ink(ctx, [[48, 47.6], [51, 49.4]], 0.9, line, 0.1); ctx.globalAlpha = 1; }
    if (f.scar) ink(ctx, [[43, 39], [45, 49], [44, 58]], 1.8, mix(skin, "#7e2226", 0.6), 0.2);
    if (!girl && f.age > 21 && g.beard > 0.5) { const n = (g.beard - 0.45) * 17; put(ctx, [[37.8, 61.4], [42.4, 60.6], [51, 62], [57, 53, 1], [61, 54, 1], [59, 68], [49, 78], [39 - jaw * 0.3, my + 12 + n, 1], [33.4 - jaw * 0.6, my + 9], [37, my + 4.4], [42.6, my + 1.4]], h, { ...o, w: 1.8 }); }
    const bald = !girl && old > 0.4 && g.ear < 0.6, nape = girl && !long ? 58 : 60;
    if (bald) put(ctx, [[57.6, 44], [66, 40], [77, 42], [74, 59, 1], [65, 59], [62, 50], [57, 51.6, 1]], h, o);
    else if (kind === 2) put(ctx, puff(girl ? [[45, 27], [56, 18], [72, 20], [84, 36], [84, 56], [76, 68], [66, 60], [64, 46], [56, 44], [52, 34]] : [[45, 27], [56, 19], [70, 21], [79, 34], [79, 50], [73, 59], [65, 57], [63, 46], [56, 46], [52, 35]], 1.9), h, { ...o, raw: true });
    else { put(ctx, [[girl ? 45 : 44, 27, 1], [51, 19.4], [65, 18.4], [77, 28], [80, 44], [75, nape, 1], [66, 59], [64, 47], [57.6, 44.4], [55, girl ? 46 : 52, 1], [52.4, 41], [girl ? 53 : 50, 32]], h, o); ink(ctx, [[53, 26], [66, 27], [75, 40]], 1.15, mix(dark, INK, 0.4), 0.1); }
    if (!(girl && kind === 1)) put(ctx, [[58, 46.4], [62, 46], [63.4, 50], [60.4, 55.4], [58.2, 53]], shade, { w: 1.5 });
  });
  put(ctx, [[29, 108, 1], [36, 93], [45, 88], [60, 91], [77, 85], [91, 91], [100, 108, 1]], co, { dim: [[66, 60, 1], [62, 110, 1], [130, 110, 1], [130, 60, 1]] });
  put(ctx, [[43, 86], [58, 90], [75.6, 82], [78, 88], [60, 96.6], [42, 92]], f.dress === "royal" ? "#ddd2bd" : mix(mix(c.light, CREAM, 0.4), "#8d7c66", 0.18), { w: 1.8 });
  ctx.restore();
}
