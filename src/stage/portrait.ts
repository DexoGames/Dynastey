import type { Ctx } from "./sigils";
import { CREAM, GOLD, GOLD_DARK, INK, hex, mix, type HouseColour } from "./palette";
import type { Drive, Genes, Sex } from "../sim/types";

/**
 * Stained glass. Everybody stands in a window in their house's colour with the
 * sun behind it, and the sun is where it would be at their time of life: coming
 * up on children, overhead in their prime, going down on the old. Everything
 * about the face comes from genes, so children look like their parents, whoever
 * those are.
 */
export type Expr = "calm" | "glad" | "angry" | "sly" | "grief" | "ill" | "fear" | "dead" | "love";
export type Dress = "noble" | "royal" | "heir" | "cloister" | "stranger";
/** The face somebody has when nothing is happening to it. */
export type Rest = "plain" | "warm" | "stern" | "smirk" | "wistful" | "haughty" | "wary";

export interface Face {
  genes: Genes; sex: Sex; age: number; colour: HouseColour;
  expr: Expr; dress: Dress; scar: boolean; seed: number; rest?: Rest;
}

/** Character shows, even at rest. */
export function restOf(d: Record<Drive, number>): Rest {
  const all: [Rest, number][] = [
    ["warm", (d.mercy - 0.5) * 0.8 + (d.charm - 0.5) * 0.7], ["stern", (d.temper - 0.5) * 0.9 + (0.5 - d.mercy) * 0.6], ["smirk", (d.guile - 0.5) * 1.1 + (d.charm - 0.5) * 0.25],
    ["wistful", (d.passion - 0.5) * 0.9 + (0.5 - d.temper) * 0.4], ["haughty", (d.ambition - 0.5) * 1.05 + (0.5 - d.mercy) * 0.3], ["wary", (0.5 - d.valour) * 1.1],
  ];
  const [k, v] = all.sort((a, b) => b[1] - a[1])[0];
  return v > 0.2 ? k : "plain";
}

/** Where the sun is in somebody's life, from -1 at first light to 1 at the end of it, in steps so that it only moves now and then. */
export function hourOf(age: number): number {
  const at = age < 32 ? -0.9 + (age / 32) * 0.9 : Math.min(1, (age - 32) / 42);
  return Math.round(at * 8) / 8;
}
const HOURS = ["#ff86b4", "#ffb27a", "#ffe08c", "#fff7df", "#ffe08c", "#ff9a48", "#ff4b3a"];
const lightAt = (x: number) => { const v = Math.max(0, Math.min(5.999, ((x + 1) / 2) * 6)), i = Math.floor(v); return mix(HOURS[i], HOURS[i + 1], v - i); };

const SKIN = ["#fadec4", "#f2c9a4", "#e2ab7e", "#c48758", "#99623c", "#6d442a"];
const HAIR = ["#211d24", "#3c281e", "#66401f", "#8f3f1c", "#cb5e1f", "#d99a35", "#e6c677"];
const EYES = ["#6b411c", "#8c6824", "#3f7a45", "#2f6ea8", "#64808f", "#6b4aa0"];
const at = <T,>(xs: T[], v: number) => xs[Math.max(0, Math.min(xs.length - 1, Math.floor(v * xs.length)))];
const ramp = (xs: string[], v: number) => { const f = Math.max(0, Math.min(0.9999, v)) * (xs.length - 1); return mix(xs[Math.floor(f)], xs[Math.ceil(f)], f % 1); };
const rgba = (col: string, a: number) => `rgba(${hex(col).join()},${a})`;
/** How bright a colour is, 0 to 1, so that light does not turn black hair grey. */
const bright = (col: string) => { const [r, g, b] = hex(col); return (r * 0.3 + g * 0.59 + b * 0.11) / 255; };
const rnd = (a: number, b = 0) => { const v = Math.sin(a * 127.1 + b * 311.7 + 7.3) * 43758.5453; return v - Math.floor(v); };

/** The shape of a card: men are square and women are arched, as family trees have always had it. */
export function card(ctx: Ctx, sex: Sex, x: number, y: number, size: number) {
  ctx.beginPath();
  if (sex === "m") return ctx.rect(x, y, size, size);
  const r = size / 2, h = size * 0.44;
  ctx.moveTo(x, y + size);
  ctx.lineTo(x, y + h);
  ctx.ellipse(x + r, y + h, r, h, 0, Math.PI, Math.PI * 2);
  ctx.lineTo(x + size, y + size);
  ctx.closePath();
}

// ---- glass and lead --------------------------------------------------------

/** A third number of 1 keeps that corner sharp however round the rest is. */
type P = [number, number, number?];
/** How round corners are, and how thick the lead is: round a piece, and across the inside of one. */
const ROUND = 5, LEAD = 1.12, SEAM = 1.5;
let C: Ctx, seed = 0;
/** Something of their own that nobody inherits. */
const own = (k: number) => { const v = Math.sin(seed * 12.9898 + k * 78.233) * 43758.5453; return v - Math.floor(v); };

/** Corners taken off, no further than half an edge. */
function curve(pts: P[], R: number, closed: boolean): [number, number][] {
  const out: [number, number][] = [], n = pts.length;
  pts.forEach((p, i) => {
    if (!closed && (i === 0 || i === n - 1)) { out.push([p[0], p[1]]); return; }
    const a = pts[(i + n - 1) % n], b = pts[(i + 1) % n], la = Math.hypot(a[0] - p[0], a[1] - p[1]), lb = Math.hypot(b[0] - p[0], b[1] - p[1]);
    const d = p[2] ? 0 : Math.min(R, la / 2, lb / 2);
    if (d < 0.3) { out.push([p[0], p[1]]); return; }
    const q: P = [p[0] + ((a[0] - p[0]) * d) / la, p[1] + ((a[1] - p[1]) * d) / la], z: P = [p[0] + ((b[0] - p[0]) * d) / lb, p[1] + ((b[1] - p[1]) * d) / lb];
    for (let k = 0; k <= 6; k++) { const t = k / 6, u = 1 - t; out.push([u * u * q[0] + 2 * u * t * p[0] + t * t * z[0], u * u * q[1] + 2 * u * t * p[1] + t * t * z[1]]); }
  });
  return out;
}
const trace = (q: [number, number][], closed = true) => { C.beginPath(); q.forEach(([x, y], i) => (i ? C.lineTo(x, y) : C.moveTo(x, y))); if (closed) C.closePath(); };

/** Light coming through a piece: brightest in the middle, dirty at the lead. Skin is kept cleaner, since faces are for reading. */
function glaze(q: [number, number][], fill: string, skin = false) {
  const xs = q.map((p) => p[0]), ys = q.map((p) => p[1]), x0 = Math.max(-6, Math.min(...xs)), y0 = Math.max(-6, Math.min(...ys)), w = Math.min(110, Math.max(...xs)) - x0, h = Math.min(110, Math.max(...ys)) - y0, b = bright(fill);
  if (w * h < 40) return;
  // Bubbles, as there are in old glass.
  for (let i = 0; i < Math.min(9, (w * h) / 90); i++) { C.globalAlpha = (0.05 + 0.18 * b) * (skin ? 0.5 : 1); C.fillStyle = "#fffbe8"; C.beginPath(); C.ellipse(x0 + rnd(i, x0 + 2) * w, y0 + rnd(i, y0 + 5) * h, 0.5 + rnd(i, 9) * 0.6, 0.9 + rnd(i, 4) * 1.4, 0.4, 0, 7); C.fill(); C.globalAlpha = 1; }
  const up = 0.6 * (0.07 + 0.24 * Math.min(1, b * 1.7)), cx = x0 + w * 0.42, cy = y0 + h * 0.4, l = C.createRadialGradient(cx, cy, 0, cx, cy, Math.max(w, h) * 0.72);
  l.addColorStop(0, `rgba(255,250,222,${up})`); l.addColorStop(0.55, "rgba(255,250,222,0)"); l.addColorStop(1, skin ? "rgba(87,22,30,.13)" : "rgba(24,4,40,.16)");
  C.fillStyle = l; C.fillRect(x0 - 1, y0 - 1, w + 2, h + 2);
}
interface Opt { lw?: number; r?: number; skin?: boolean; in?: () => void }
/** A piece of glass: its colour, whatever is painted on it, then the lead on top so nothing eats into the line. */
function sh(pts: P[], fill: string, o: Opt = {}) {
  const q = curve(pts, ROUND * (o.r ?? 1), true), lw = (o.lw ?? 2.4) * LEAD;
  trace(q); C.fillStyle = fill; C.fill();
  C.save(); trace(q); C.clip(); glaze(q, fill, o.skin); o.in?.(); C.restore();
  if (!lw) return;
  C.strokeStyle = INK; C.lineJoin = C.lineCap = "round"; trace(q); C.lineWidth = lw; C.stroke();
}
/** A stroke that starts and ends thinner than its middle. */
function ln(pts: P[], w: number, col: string, r = 1, taper = true) {
  const q = curve(pts, ROUND * r, false), len = [0];
  for (let i = 1; i < q.length; i++) len.push(len[i - 1] + Math.hypot(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1]));
  const T = len[len.length - 1] || 1, steps = 14, get = (d: number): [number, number] => { let i = 1; while (i < q.length - 1 && len[i] < d) i++; const t = (d - len[i - 1]) / (len[i] - len[i - 1] || 1); return [q[i - 1][0] + (q[i][0] - q[i - 1][0]) * t, q[i - 1][1] + (q[i][1] - q[i - 1][1]) * t]; };
  C.strokeStyle = col; C.lineJoin = "round"; C.lineCap = "round";
  if (!taper) { trace(q, false); C.lineWidth = w; C.stroke(); return; }
  for (let k = 0; k < steps; k++) { const a = get((T * k) / steps), b = get((T * (k + 1)) / steps); C.lineWidth = w * (0.55 + 0.45 * Math.sin((Math.PI * (k + 0.5)) / steps)); C.beginPath(); C.moveTo(...a); C.lineTo(...b); C.stroke(); }
}
/** The side away from the light, cut as a piece of its own. */
function shade(pts: P[], dark: string) {
  const q = curve(pts, ROUND, true);
  C.save(); trace(q); C.fillStyle = dark; C.fill(); C.clip(); glaze(q, dark); C.restore();
  trace(q); C.strokeStyle = INK; C.lineWidth = SEAM; C.lineJoin = "round"; C.stroke();
}
const disc = (x: number, y: number, r: number, col: string) => { C.beginPath(); C.arc(x, y, r, 0, 7); C.fillStyle = col; C.fill(); };

// ---- the window ------------------------------------------------------------

const wash = (op: GlobalCompositeOperation, a: number, style: string | CanvasGradient) => { C.save(); C.globalCompositeOperation = op; C.globalAlpha = Math.min(1, a); C.fillStyle = style; C.fillRect(-1, -1, 102, 102); C.restore(); };
const pool = (x: number, y: number, r0: number, r1: number, stops: [number, string][]) => { const g = C.createRadialGradient(x, y, r0, x, y, r1); for (const [o, col] of stops) g.addColorStop(o, col); return g; };

/** Rays from behind the head, and a ring round it: gold for a monarch, a pale house colour for everybody else. */
function pane(f: Face) {
  const c = f.colour, royal = f.dress === "royal", X = 50, Y = 45, halo = royal ? GOLD : mix(c.light, CREAM, 0.25), tones = [c.main, mix(c.main, c.dark, 0.55), mix(c.main, c.light, 0.45), mix(c.main, c.dark, 0.25)];
  const p = (t: number, r: number): P => [X + Math.cos(t) * r, Y + Math.sin(t) * r], put = (q: P[], col: string) => sh(q, col, { r: 0, lw: 1.9 });
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2 + 0.22, z = ((i + 1) / 14) * Math.PI * 2 + 0.22, m = (a + z) / 2;
    put([p(a, 34), p(a, 58), p(m, 60), p(z, 58), p(z, 34)], tones[[0, 2, 1][i % 3]]); put([p(a, 58), p(a, 100), p(z, 100), p(z, 58), p(m, 60)], tones[[1, 3, 0][i % 3]]);
  }
  for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2, z = ((i + 1) / 16) * Math.PI * 2; put([p(a, 29), p(a, 36), p((a + z) / 2, 36.6), p(z, 36), p(z, 29)], i % 2 ? halo : mix(halo, royal ? "#b4671a" : c.main, 0.3)); }
  put(Array.from({ length: 44 }, (_, i) => p((i / 44) * Math.PI * 2, 29.5)), mix(c.main, c.dark, 0.7));
}
/** The sun at somebody's age: how low it is, its colour, how strong it is and where. Tinted by the house, so that a blue window at dawn is still blue and an orange one at noon is not yellow. */
function sunOf(f: Face) {
  const at = hourOf(f.age), low = Math.abs(at);
  return { at, col: mix(lightAt(at), f.colour.light, 0.14 + low * 0.1), k: 0.72 + 0.4 * (1 - low), x: 50 + at * 14, y: 29 + low * 6 };
}
/** What gets past the lead: a glow round the head, and daylight from the top left. Once on the window and once over whoever is in front of it, a little held back, because at full strength faces go the colour of tea. */
function veil(f: Face) {
  const { col, k, x, y } = sunOf(f), l = C.createLinearGradient(8, 0, 92, 100);
  wash("screen", 0.82, pool(x, y + 3, 19, 50, [[0, rgba(col, 0)], [0.24, rgba(col, k * 0.24)], [1, rgba(col, 0)]]));
  l.addColorStop(0, "rgba(255,248,214,.33)"); l.addColorStop(0.5, "rgba(255,248,214,.1)"); l.addColorStop(1, "rgba(30,6,60,.35)"); wash("soft-light", 0.75, l);
}
/** The sun behind the window. */
function sunlight(f: Face) {
  const { at, col, k, x, y } = sunOf(f);
  wash("soft-light", 0.55, col);
  wash("multiply", 1, pool(x, y, 18, 84, [[0, "#ffffff"], [1, mix("#ffffff", "#160a30", 0.62 - 0.12 * k)]]));
  const dim = mix(col, "#000000", 0.42); wash("color-dodge", 1, pool(x, y, 0, 66, [[0, rgba(dim, Math.min(1, k))], [0.5, rgba(dim, k * 0.8)], [1, rgba(dim, 0)]]));
  wash("screen", 1, pool(x, y, 0, 40, [[0, rgba(col, Math.min(1, k))], [0.55, rgba(col, k * 0.55)], [1, rgba(col, 0)]]));
  C.save(); C.globalCompositeOperation = "color-dodge"; C.fillStyle = pool(x, y, 20, 88, [[0, col], [1, rgba(col, 0)]]);
  for (let i = 0; i < 18; i++) { const a = (i / 18) * Math.PI * 2 + at * 0.35, w = 0.035 + rnd(i, 7) * 0.07; C.globalAlpha = Math.min(1, k) * (0.12 + rnd(i, 3) * 0.24); C.beginPath(); C.moveTo(x, y); C.lineTo(x + Math.cos(a - w) * 120, y + Math.sin(a - w) * 120); C.lineTo(x + Math.cos(a + w) * 120, y + Math.sin(a + w) * 120); C.fill(); }
  C.restore();
  veil(f);
}
/** Windows already made. Most of the work is in the window, and everybody of one house and about one age stands in the same one. */
const panes = new Map<string, HTMLCanvasElement>();
function backdrop(ctx: Ctx, f: Face) {
  const m = ctx.getTransform(), z = Math.max(24, Math.min(512, Math.ceil(100 * Math.hypot(m.a, m.b)))), key = [z, f.colour.main, f.dress === "royal", hourOf(f.age)].join();
  let v = panes.get(key);
  if (v) panes.delete(key);
  else {
    v = document.createElement("canvas"); v.width = v.height = z;
    C = v.getContext("2d")!; C.scale(z / 100, z / 100);
    pane(f); sunlight(f);
    C = ctx;
  }
  panes.set(key, v);
  if (panes.size > 90) panes.delete(panes.keys().next().value!);
  ctx.drawImage(v, 0, 0, 100, 100);
}

// ---- bones -----------------------------------------------------------------

function bones(f: Face) {
  const g = f.genes, baby = f.age < 3, kid = f.age < 16 ? 1 - Math.max(0, f.age - 3) / 16 : 0, old = Math.max(0, Math.min(1, (f.age - 48) / 22)), girl = f.sex === "f";
  const skin0 = ramp(SKIN, g.skin), skin = f.expr === "ill" ? mix(skin0, "#a9c27a", 0.42) : f.expr === "dead" ? mix(skin0, "#aaa79f", 0.4) : skin0;
  const hair = mix(at(HAIR, g.hair), "#d3cfc6", old * 0.95);
  return {
    g, kid, old, girl, baby, cx: 50, top: 27 + kid * 5, w: 17.5 + g.face * 5 + kid * 3.5, eyeY: baby ? 56 : 50 + kid * 6, gap: baby ? 9 : 8.6 + g.face * 1.8 + kid * 0.8,
    r: baby ? 4.6 : 4.1 + kid * 1.5 + (girl ? 0.45 : -0.1), chin: 75 + g.jaw * 2.6 - kid * 2.2 + (girl ? -1 : 0.6 - kid), jaw: 0.6 + g.jaw * 0.32 + (girl ? -0.13 : 0.09 * (1 - kid)) + kid * 0.05,
    skin, shade: mix(skin, "#622118", 0.24), hair, dark: mix(hair, "#0d0a10", 0.42),
  };
}
type B = ReturnType<typeof bones>;
/** What a feeling does to a face, with the least touch of temperament when there is none. */
function acting(f: Face, b: B) {
  const e = f.expr, q = f.rest ?? "plain", calm = e === "calm" && !b.baby;
  return {
    brow: calm ? { stern: 1.1, wistful: -1.1, haughty: -0.2, wary: 0.5, smirk: 0.3, warm: -0.5, plain: 0 }[q] : { calm: 0, glad: -1.4, angry: 3.6, sly: 2.4, grief: -3.6, ill: -1.8, fear: -3.2, dead: 0, love: -1.8 }[e],
    lift: e === "sly" ? -3 : calm && (q === "haughty" || q === "smirk") ? -1 : 0,
    lid: e === "sly" ? 0.4 : e === "ill" ? 0.43 : e === "angry" ? 0.22 : e === "glad" ? 0.12 : e === "fear" ? 0 : (calm ? { stern: 0.1, wistful: 0.1, haughty: 0.18, wary: 0.12, smirk: 0.08, warm: 0.04, plain: 0 }[q] : 0) + b.old * 0.16,
    slant: e === "angry" ? 1.3 : e === "grief" ? -1.1 : 0,
    ends: calm ? { stern: [0.7, 0.7], wistful: [0.5, 0.4], haughty: [0.1, 0.1], wary: [0.3, 0], smirk: [0, -1.5], warm: [-1.1, -1.1], plain: [0, 0] }[q] : [0, 0],
  };
}

// ---- hair ------------------------------------------------------------------

/** Five kinds by the curl of it, as now, and two cuts of each. */
const cutOf = (f: Face) => { const k = Math.min(4, Math.floor(f.genes.curl * 5)); return { k, alt: own(77) > 0.5 }; };
const isLong = (f: Face, b: B) => b.girl ? f.dress !== "cloister" : f.genes.curl > 0.62 && b.old < 0.7 && f.age > 21 && f.genes.beard > 0.42;
const isBald = (f: Face, b: B) => !b.girl && b.old > 0.45 && f.genes.curl < 0.5;
const bumps = (cx: number, cy: number, rx: number, ry: number, n: number, from: number, to: number, deep: number): P[] => {
  const o: P[] = [];
  for (let i = 0; i <= n * 2; i++) { const a = from + ((to - from) * i) / (n * 2), k = i % 2 ? 1 + deep : 1 - deep * 0.6; o.push([cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k, i % 2 ? undefined : 1]); }
  return o;
};
function plait(x: number, y: number, n: number, d: number, col: string, dark: string) {
  for (let i = 0; i < n; i++) { const w = 5 - i * 0.28, yy = y + i * 8; sh([[x - w, yy, 1], [x + w, yy - 1.5, 1], [x + w * 0.86, yy + 8], [x, yy + 10.5], [x - w * 0.86, yy + 8.5]], i % 2 ? mix(col, dark, 0.45) : col, { lw: 1.9 }); x += d * 0.9; }
  sh([[x - 2.6, y + n * 8 + 1], [x + 2.6, y + n * 8 + 1], [x + 3.4, y + n * 8 + 8, 1], [x, y + n * 8 + 6], [x - 3.4, y + n * 8 + 8, 1]], dark, { lw: 1.7 });
}
function behind(f: Face, b: B) {
  if (!isLong(f, b)) return;
  const { cx, w } = b, L = (x: number) => cx - x, R = (x: number) => cx + x, { k, alt } = cutOf(f), half = (y: number) => shade([[cx + 4, -5], [R(60), -5], [R(60), y], [cx + 4, y]], b.dark);
  if (b.girl && k === 0) {
    sh([[L(w + 3), 34], [L(w + 2), 60], [R(w + 2), 60], [R(w + 3), 34], [cx, 18]], b.dark);
    if (alt) plait(L(w + 1), 60, 4, 0.8, b.hair, b.dark); else for (const d of [-1, 1]) plait(cx + d * (w + 3), 57, 4, d, b.hair, b.dark);
  } else if (b.girl && k === 1) {
    if (alt) for (const d of [-1, 1]) sh([[cx + d * (w - 3), 24], [cx + d * (w + 1), 15], [cx + d * (w + 9), 14], [cx + d * (w + 12), 23], [cx + d * (w + 9), 32], [cx + d * (w + 1), 33]], d > 0 ? b.dark : b.hair);
    else sh([[36, 24], [37, 11], [50, 4], [63, 11], [64, 24]], b.hair, { in: () => shade([[53, 0], [70, 0], [70, 30], [55, 30]], b.dark) });
    sh([[L(w + 3), 38], [L(w + 1.5), 62], [R(w + 1.5), 62], [R(w + 3), 38], [cx, 20]], b.dark);
  } else if (b.girl && k === 2 && alt) sh([[L(w + 3), 30], [L(w + 7), 54], [L(w + 8), 74, 1], [L(w - 4), 78], [R(w - 4), 78], [R(w + 8), 74, 1], [R(w + 7), 54], [R(w + 3), 30], [cx, 16]], b.hair, { in: () => half(80) });
  else if (b.girl && k === 4 && !alt) sh(bumps(cx, 47, w + 13, 35, 13, Math.PI * 0.72, Math.PI * 2.28, 0.05), b.hair, { r: 0.7, in: () => half(100) });
  else {
    const y = b.girl ? 92 : 78, o = k >= 3 ? 9 : 5;
    const pts: P[] = k >= 3 ? [[L(w + 3), 30], [L(w + 9), 44], [L(w + 7), 55], [L(w + 12), 66], [L(w + 9), y - 13], [L(w + 13), y - 2, 1], [L(w + 2), y], [R(w + 2), y], [R(w + 13), y - 2, 1], [R(w + 9), y - 13], [R(w + 12), 66], [R(w + 7), 55], [R(w + 9), 44], [R(w + 3), 30], [cx, 16]]
      : [[L(w + 3), 32], [L(w + o), 56], [L(w + o + 3), y - 10], [L(w + 1), y, 1], [R(w + 1), y, 1], [R(w + o + 3), y - 10], [R(w + o), 56], [R(w + 3), 32], [cx, 18]];
    sh(pts, b.hair, { in: () => half(100) });
  }
}
function front(f: Face, b: B) {
  const { cx, w, top: t } = b, L = (x: number) => cx - x, R = (x: number) => cx + x, { k, alt } = cutOf(f);
  if (f.dress === "cloister") { if (b.girl) sh([[L(w + 1), 42], [L(12), 27], [R(12), 27], [R(w + 1), 42], [cx, 34]], CREAM, { lw: 2 }); return; }
  if (isBald(f, b)) { for (const d of [-1, 1]) sh([[cx + d * (w - 2), 38], [cx + d * (w + 4), 40], [cx + d * (w + 5), 52], [cx + d * (w - 1), 54]], d > 0 ? b.dark : b.hair, { lw: 2 }); return; }
  // Strands: a few, going the way it was combed.
  const cap = (pts: P[], from: number, strands: P[][] = [], r = 1) => sh(pts, b.hair, { r, in: () => {
    shade([[from, -5], [R(60), -5], [R(60), 70], [from + 3, 70]], b.dark);
    for (const q of strands) ln(q, 1.4, q[0][0] < from ? mix(b.hair, b.dark, 0.75) : mix(b.dark, "#000000", 0.35));
  } });
  if (b.girl) {
    if (k <= 1) cap([[L(w + 2), 47], [L(w + 3.5), 28], [L(9), 15], [R(9), 15], [R(w + 3.5), 28], [R(w + 2), 47], [R(w - 2.5), 36], [cx, 26.5, 1], [L(w - 2.5), 36]], cx + 2, [[[cx - 1, 17], [L(8), 23], [L(w - 1), 33]], [[cx + 1, 17], [R(9), 23], [R(w), 33]]]);
    else if (k === 2) cap([[L(w + 2), 46], [L(w + 4), 28], [L(8), 14], [R(10), 15], [R(w + 4), 30], [R(w + 3), 52], [R(w - 1), 41], [R(6), 26, 1], [L(7), 34], [L(w - 1.5), 42]], cx + 7, [[[R(5), 17], [L(6), 25], [L(w - 2), 38]], [[R(8), 18], [R(w - 1), 30], [R(w + 1), 44]]]);
    else if (k === 4 && !alt) cap([...bumps(cx, 33, w + 6, 21, 8, Math.PI * 0.86, Math.PI * 2.14, 0.06), [R(w - 1), 41], ...bumps(cx, 40, w - 2, -8, 4, Math.PI * 1.9, Math.PI * 1.1, 0.07).map(([x, y]) => [x, y - 14] as P), [L(w - 1), 41]], cx + 5, [], 0.7);
    else cap([[L(w + 5), 52], [L(w + 7), 34], [L(w), 19], [L(8), 12], [R(6), 11], [R(w), 18], [R(w + 7), 34], [R(w + 5), 52], [R(w - 1), 43], [R(13), 33], [R(5), 38, 1], [L(2), 31], [L(8), 38, 1], [L(14), 33], [L(w - 1), 43]], cx + 5, [[[L(2), 15], [L(12), 21], [L(w + 2), 36]], [[R(3), 14], [R(w - 2), 22], [R(w + 3), 38]]], 0.8);
    return;
  }
  if (k === 0) alt ? cap([[L(w + 0.8), 44, 1], [L(w + 1.2), 30], [L(w - 4), t - 8], [cx, t - 11], [R(w - 4), t - 8], [R(w + 1.2), 30], [R(w + 0.8), 44, 1], [R(w - 2.5), 36], [R(w - 4), 30], [cx, 33], [L(w - 4), 30], [L(w - 2.5), 36]], cx + 4)
    : cap([[L(w + 1), 44, 1], [L(w + 1.5), 28], [L(11), t - 9], [R(11), t - 9], [R(w + 1.5), 28], [R(w + 1), 44, 1], [R(w - 2), 34, 1], [L(w - 2), 34, 1]], cx + 4, [[[L(5), t - 5], [L(6), 30]]]);
  else if (k === 1) alt ? cap([[L(w + 2), 46, 1], [L(w + 4), 30], [L(w - 1), t - 7], [cx, t - 13], [R(w - 1), t - 8], [R(w + 5), 32], [R(w + 4), 52, 1], [R(w - 1), 40], [R(11), 30], [cx, 27], [L(11), 30], [L(w - 2), 38]], cx + 5, [[[L(9), 29], [L(6), 20], [cx, 16]], [[R(9), 29], [R(8), 20], [R(3), 16]], [[cx, 27], [cx, 17]]])
    : cap([[L(w + 2), 45, 1], [L(w + 3), 28], [L(12), t - 9], [R(4), t - 14], [R(w + 1), 21], [R(w + 3), 42, 1], [R(w - 2), 35], [R(6), 32], [L(5), 38, 1], [L(w - 3), 35]], cx + 5, [[[R(5), t - 9], [L(5), 24], [L(9), 35]], [[R(9), t - 7], [R(3), 26]]]);
  else if (k === 2) alt ? cap([[L(w + 3), 46, 1], [L(w + 4), 30], [L(w + 5), 22, 1], [L(12), t - 9], [L(7), t - 15, 1], [R(2), t - 10], [R(10), t - 13, 1], [R(w), 22], [R(w + 5), 26, 1], [R(w + 3), 44, 1], [R(w - 1), 36], [R(11), 39, 1], [R(6), 32], [L(1), 38, 1], [L(6), 32], [L(12), 38, 1], [L(w - 2), 35]], cx + 5, [[[L(4), 18], [L(3), 28]]], 0.8)
    : cap([[L(w + 2), 44, 1], [L(w + 5), 24, 1], [L(w - 4), 24], [L(8), t - 14, 1], [L(2), t - 5], [R(6), t - 15, 1], [R(9), t - 5], [R(w + 1), t - 9, 1], [R(w + 1), 27], [R(w + 4), 42, 1], [R(w - 2), 34], [R(5), 36, 1], [L(3), 33], [L(w - 2), 36]], cx + 5, [[[L(7), 20], [L(6), 30]], [[R(5), 19], [R(4), 30]]], 0.7);
  else if (alt) cap([...bumps(cx, 32, w + 4, 19, 8, Math.PI * 0.84, Math.PI * 2.16, 0.07), [R(w - 1.5), 40], [R(w - 5), 33], [R(6), 35, 1], [cx, 31], [L(6), 35, 1], [L(w - 5), 33], [L(w - 1.5), 40]], cx + 5, [], 0.7);
  else cap([[L(w + 4), 47], [L(w + 4.5), 28], [L(10), t - 12], [R(10), t - 12], [R(w + 4.5), 28], [R(w + 4), 47], [R(w - 1), 41, 1], [L(w - 1), 41, 1]], cx + 5, [[[L(4), t - 8], [L(9), 25], [L(10), 38]], [[R(2), t - 8], [R(1), 26], [R(1), 38]]]);
}

// ---- clothes ---------------------------------------------------------------

function chest(f: Face, b: B) {
  const { cx, w, kid, girl } = b, c = f.colour, L = (x: number) => cx - x, R = (x: number) => cx + x;
  const lady = girl && f.dress !== "cloister" && f.dress !== "stranger", gown = lady && f.age >= 16, wide = (girl ? 31 : 43) - kid * (girl ? 5 : 13), v = (f.seed * 0.37) % 1;
  const cloth = f.dress === "cloister" ? "#4c4238" : f.dress === "royal" ? mix(c.dark, "#1a0c14", 0.15) : f.dress === "stranger" ? "#39352f" : lady ? at([mix(c.light, CREAM, 0.35), mix(c.light, CREAM, 0.72), mix(c.light, "#ffffff", 0.12), mix(c.light, GOLD, 0.3)], v)
    : at([c.dark, mix(c.dark, INK, 0.45), mix(c.dark, INK, 0.25), mix(c.dark, "#3a1d10", 0.5)], v);
  const dark = mix(cloth, "#120610", 0.3);
  sh([[L(wide), 104, 1], [L(wide + 1), 98], [L(wide - 5), 87], [L(12), 79], [R(12), 79], [R(wide - 5), 87], [R(wide + 1), 98], [R(wide), 104, 1]], cloth, { in: () => {
    shade([[cx + 5, 74], [R(60), 74], [R(60), 109], [cx + 5, 109]], dark);
    for (const d of [-1, 1]) ln([[cx + d * (wide - 8), 90], [cx + d * (wide - 10), 98], [cx + d * (wide - 9), 106]], 1.4, mix(cloth, "#120610", 0.42));
  } });
  const nk = girl ? 6.8 : 9.5 - kid * 2;
  if (gown) sh([[L(nk), 66], [L(nk + 0.4), 79], [L(18), 83, 1], [L(14), 91], [R(14), 91], [R(18), 83, 1], [R(nk + 0.4), 79], [R(nk), 66]], b.skin, { in: () => shade([[L(nk + 1), 64], [R(40), 64], [R(40), 96], [R(9), 96], [R(4), 82], [L(nk - 1), 76]], b.shade) });
  else sh([[L(nk), 66], [L(nk + 0.5), 84], [cx, 91], [R(nk + 0.5), 84], [R(nk), 66]], b.shade);
  if (gown) {
    const k = Math.floor((f.seed * 0.618) % 1 * 4), trim = f.dress === "royal" ? CREAM : mix(c.light, CREAM, 0.6);
    for (const d of [-1, 1]) sh([[cx + d * 17, 80, 1], [cx + d * 23, 81.5], [cx + d * 18, 97], [cx, 99, 1], [cx, 91, 1], [cx + d * 14, 90]], d > 0 ? mix(trim, INK, 0.16) : trim, { lw: 2 });
    if (f.dress === "royal") for (const [x, y] of [[-18, 86], [-12, 92], [-4, 93], [5, 93], [13, 92], [19, 85]]) tail(cx + x, y);
    if (k === 0 || f.dress === "royal") for (let i = -4; i <= 4; i++) { disc(cx + i * 3, 86 - i * i * 0.36, 2.4, INK); disc(cx + i * 3, 86 - i * i * 0.36, 1.5, "#fffaf0"); }
    else if (k === 1) { ln([[L(11), 81], [cx, 86], [R(11), 81]], 1.9, GOLD, 1, false); sh([[cx, 83, 1], [cx + 3.6, 87, 1], [cx, 92, 1], [cx - 3.6, 87, 1]], c.main, { lw: 1.6 }); }
    else if (k === 2) ln([[L(nk), 77.5], [cx, 81], [R(nk), 77.5]], 3.2, c.dark, 1, false);
  } else if (f.dress === "royal") {
    sh([[L(wide - 3), 90], [L(13), 77, 1], [cx, 90, 1], [R(13), 77, 1], [R(wide - 3), 90], [R(wide - 9), 101], [cx, 100], [L(wide - 9), 101]], CREAM, { in: () => shade([[cx + 8, 70], [R(60), 70], [R(60), 110], [cx + 8, 110]], mix(CREAM, "#6b5148", 0.34)) });
    for (const [x, y] of [[-24, 90], [-15, 86], [-13, 95], [-4, 94], [6, 95], [14, 86], [16, 95], [25, 91]]) tail(cx + x, y);
  } else if (f.dress === "cloister") sh([[L(w + 5), 30], [cx, 15], [R(w + 5), 30], [R(w + 8), 78], [R(15), 92], [R(w - 1), 72], [R(w + 1), 44], [R(12), 27], [L(12), 27], [L(w + 1), 44], [L(w - 1), 72], [L(15), 92], [L(w + 8), 78]], girl ? CREAM : "#5e5143");
  else {
    const k = Math.floor((f.seed * 0.618) % 1 * 4), trim = mix(c.light, CREAM, 0.5);
    if (k === 0) {
      const p: P[] = [];
      for (let i = 0; i <= 14; i++) p.push([L(17) + (34 * i) / 14, (i % 2 ? 76 : 80) + Math.abs(i - 7) * -0.3]);
      for (let i = 14; i >= 0; i--) p.push([L(19) + (38 * i) / 14, (i % 2 ? 91 : 86) + Math.abs(i - 7) * -0.5]);
      sh(p, CREAM, { lw: 1.8, r: 0.6 });
    } else if (k === 1) sh([[L(14), 78, 1], [cx, 93, 1], [R(14), 78, 1], [R(17), 86], [cx, 101, 1], [L(17), 86]], trim, { lw: 2 });
    else if (k === 2) for (const d of [-1, 1]) sh([[cx + d * 11, 78], [cx + d * 20, 79.5], [cx + d * 10, 98, 1], [cx + d, 90, 1]], d > 0 ? mix(trim, INK, 0.2) : trim, { lw: 2 });
    else { sh([[L(12), 79], [L(13), 85], [cx, 93], [R(13), 85], [R(12), 79], [cx, 88]], trim, { lw: 1.8 }); ln([[L(17), 85], [cx, 97], [R(17), 85]], 2.3, GOLD, 1, false); sh([[cx, 92, 1], [cx + 4, 96.5, 1], [cx, 102, 1], [cx - 4, 96.5, 1]], GOLD, { lw: 1.6 }); }
  }
}
const tail = (x: number, y: number) => { C.fillStyle = INK; trace(curve([[x, y - 0.6, 1], [x + 1.7, y + 3.4], [x, y + 5.4, 1], [x - 1.7, y + 3.4]], ROUND, true)); C.fill(); };

// ---- the head --------------------------------------------------------------

function head(f: Face, b: B) {
  const { cx, w, chin, top, g, kid, old, girl } = b, L = (x: number) => cx - x, R = (x: number) => cx + x, act = acting(f, b);
  if (f.dress !== "cloister") for (const d of [-1, 1]) {
    const e = 3 + g.ear * 3.4;
    sh([[cx + d * (w - 2), 47], [cx + d * (w + e), 45.5], [cx + d * (w + e * 0.85), 55], [cx + d * (w - 1), 60]], b.skin, { lw: 2 });
    ln([[cx + d * (w + e * 0.62), 48.5], [cx + d * (w + e * 0.25), 50.5], [cx + d * (w + e * 0.45), 54]], 1.1, mix(b.shade, INK, 0.45));
  }
  const j = w * b.jaw, ch = 5.5 + g.jaw * 3.5 - (girl ? 1.5 : 0), square = girl ? 0.75 : 0.55;
  const beardy = !girl && f.age > 21 && g.beard > 0.42 && f.dress !== "cloister";
  // A bald head shows its own shape, where hair would have hidden a flat top.
  const crown: number[][] = isBald(f, b) ? [[1, 38], [0.96, 30.5], [0.8, 24.5], [0.5, 21], [0.16, 20]] : [[1, 40], [0.78, top]];
  const skull: P[] = [...crown.map(([k, y]): P => [L(w * k), y]).reverse(), [L(w * 0.98), 58], [L(j), 69], [L(ch), chin], [R(ch), chin], [R(j), 69], [R(w * 0.98), 58], ...crown.map(([k, y]): P => [R(w * k), y])];
  sh(skull, b.skin, { r: square, skin: true, in: () => {
    if (f.expr === "love" || f.expr === "glad" || kid > 0.3) for (const d of [-1, 1]) { C.fillStyle = mix(b.skin, "#ee5a48", 0.34); trace(curve([[cx + d * (b.gap + 5), b.eyeY + 7], [cx + d * (b.gap + 9), b.eyeY + 9.5], [cx + d * (b.gap + 5), b.eyeY + 12], [cx + d * b.gap, b.eyeY + 9.5]], ROUND, true)); C.fill(); }
    if (g.freckle > 0.72) for (const [x, y] of [[-12, 58], [-9, 60], [-14, 61], [9, 58], [12, 60], [7, 61]]) disc(cx + x, y, 0.85, mix(b.skin, "#7a3614", 0.5));
    if (beardy) {
      const hair = (p: P[]) => sh(p, b.hair, { lw: 1.9, in: () => shade([[cx + 6, 40], [R(50), 40], [R(50), 110], [cx + 3, 110]], b.dark) });
      if (g.beard > 0.78) hair([[L(w + 2), 49, 1], [L(w * 0.76), 61], [L(9), 62.5], [cx, 60.5], [R(9), 62.5], [R(w * 0.76), 61], [R(w + 2), 49, 1], [R(30), 100], [L(30), 100]]);
      else if (g.beard > 0.6) hair([[L(10), 64], [cx, 61.5], [R(10), 64], [R(8.5), 90], [L(8.5), 90]]);
      else { C.globalAlpha = 0.38; C.fillStyle = b.hair; trace(curve([[L(w + 2), 58], [L(j - 1), 65], [L(6), 63], [R(6), 63], [R(j - 1), 65], [R(w + 2), 58], [R(30), 100], [L(30), 100]], ROUND, true)); C.fill(); C.globalAlpha = 1; }
    }
  } });
  if (beardy && g.beard > 0.78) {
    const p: P[] = [[L(j + 1.5), 67], [L(ch + 5), chin + 4], [cx, chin + 11], [R(ch + 5), chin + 4], [R(j + 1.5), 67]];
    sh([...p, [R(8), 72], [L(8), 72]], b.hair, { lw: 0, in: () => shade([[cx + 6, 40], [R(50), 40], [R(50), 110], [cx + 3, 110]], b.dark) });
    ln(p, 2.4 * LEAD, INK, 1, false);
    for (const [x, y] of [[-4, 0], [4.5, -1]]) ln([[cx + x, chin + y - 1], [cx + x * 0.5, chin + y + 6]], 1.4, mix(b.hair, b.dark, 0.9));
  }
  // The nose is where it always was: one side of it, and the underneath.
  const ny = b.eyeY + 13 - kid * 4, nw = (2.6 + g.nose * 3.4 - kid), hook = g.nose > 0.66 ? 2.2 : 0;
  C.fillStyle = mix(b.shade, b.skin, 0.05); trace(curve([[cx + 0.6, b.eyeY + 1, 1], [cx + nw + hook, ny - 2], [cx + nw - 0.6, ny + 1], [cx - 1, ny + 1]], ROUND * 0.4, true)); C.fill();
  ln([[cx + 0.9, b.eyeY + 2], [cx + nw + hook, ny - 2], [cx + nw - 0.8, ny + 1], [cx - nw * 0.7, ny + 0.6]], 1.8, INK, 0.4);
  mouth(f, b, act.ends, beardy);
  const by = b.eyeY - 7.5 - kid, bw = (2.1 + g.brow * 2 - kid * 0.8 + (girl ? -0.8 : 0.6 * (1 - kid))) * 1.12, bc = mix(b.dark, INK, 0.35);
  for (const d of [-1, 1]) {
    const up = d > 0 ? act.lift : 0, x0 = cx + d * (b.gap - 5.2), xm = cx + d * (b.gap + 1), x1 = cx + d * (b.gap + 6.8), y0 = by + act.brow + up, ym = by - 1 + up, y1 = by + 1.2 - act.brow * 0.4 + up;
    C.fillStyle = bc; trace(curve([[x0, y0 - bw * 0.45], [xm, ym - bw * 0.5], [x1, y1, 1], [xm, ym + bw * 0.5], [x0 + d * 0.4, y0 + bw * 0.55]], ROUND * 0.35, true)); C.fill();
  }
  if (old > 0.05) {
    C.globalAlpha = Math.min(1, old * 1.3); const wr = mix(b.shade, INK, 0.36);
    for (const d of [-1, 1]) { ln([[cx + d * (b.gap - 4), b.eyeY + 7], [cx + d * (b.gap + 2), b.eyeY + 8.5], [cx + d * (b.gap + 6), b.eyeY + 6.5]], 1.2, wr); ln([[cx + d * 8, ny - 1], [cx + d * 10.5, ny + 2], [cx + d * 11, ny + 6]], 1.3, wr); }
    ln([[cx - 9, 37.5], [cx, 36], [cx + 9, 37.5]], 1.2, wr); C.globalAlpha = 1;
  }
  if (f.scar) { ln([[L(13), 41], [L(10), 51], [L(6.5), 63]], 2.6, mix(b.skin, "#a3202a", 0.62)); for (const k of [0.15, 0.82]) ln([[L(13 - 7 * k) - 2.4, 41 + 22 * k], [L(13 - 7 * k) + 2.4, 40 + 22 * k]], 1.1, INK); }
  front(f, b);
  const lady = girl && f.dress !== "cloister" && f.dress !== "stranger", c = f.colour;
  if (lady && f.age < 14) {
    const bx = cx + w * 0.55, y = 22;
    for (const d of [-1, 1]) sh([[bx, y], [bx + d * 9, y - 6], [bx + d * 8, y], [bx + d * 9, y + 6]], mix(c.light, CREAM, 0.45), { lw: 2, r: 0.5 });
    sh([[bx - 2.2, y - 2.6], [bx + 2.2, y - 2.6], [bx + 2.2, y + 2.6], [bx - 2.2, y + 2.6]], CREAM, { lw: 1.6 });
  } else if (lady && cutOf(f).k <= 1) for (const d of [-1, 1]) sh([[cx + d * (w + 2.6), 57, 1], [cx + d * (w + 2.6) + 2.4, 61.5], [cx + d * (w + 2.6), 65], [cx + d * (w + 2.6) - 2.4, 61.5]], GOLD, { lw: 1.4 });
}

function mouth(f: Face, b: B, ends: number[], beardy: boolean) {
  const { cx, kid, girl, g } = b, y = b.eyeY + 19 - kid * 6.3 + (kid > 0.5 ? 0 : 0.6), k = 5.6 + g.mouth * 2.6 - kid * 1.6, red = f.expr === "dead" ? mix(b.shade, "#5a3a44", 0.5) : mix("#a8303a", b.skin, 0.12), lip = girl && kid < 0.2 ? red : INK;
  const hole = (p: P[], col = "#7a1620") => { C.fillStyle = col; const q = curve(p, ROUND * 0.45, true); trace(q); C.fill(); return q; };
  const rim = (q: [number, number][]) => { trace(q); C.strokeStyle = lip === red ? mix(red, INK, 0.45) : INK; C.lineWidth = 1.6; C.lineJoin = "round"; C.stroke(); };
  const calm = (l: number, m: number, r: number) => {
    // Lips only where there is paint on them. Everybody else gets the line.
    if (lip === red) { C.fillStyle = red; trace(curve([[cx - k * 0.85, y + l, 1], [cx - 1.8, y - 1.7 + m * 0.4], [cx, y - 1], [cx + 1.8, y - 1.7 + m * 0.4], [cx + k * 0.85, y + r, 1], [cx, y + 3.2 + m]], ROUND * 0.5, true)); C.fill(); ln([[cx - k * 0.85, y + l], [cx, y + 0.4 + m * 0.7], [cx + k * 0.85, y + r]], 1.1, mix(red, INK, 0.6)); }
    else { ln([[cx - k * 0.85, y + l], [cx, y + 0.9 + m], [cx + k * 0.85, y + r]], 2.1, lip); if (kid < 0.5) ln([[cx - 2.6, y + 4.2], [cx + 2.6, y + 4.2]], 1.2, b.shade); }
  };
  switch (f.expr) {
    case "glad": case "love": { const q = hole([[cx - k, y - 1.8, 1], [cx, y - 0.6], [cx + k, y - 1.8, 1], [cx + k * 0.55, y + 3.6], [cx - k * 0.55, y + 3.6]]); C.save(); trace(q); C.clip(); C.fillStyle = "#fff7ea"; C.fillRect(cx - k, y - 3, k * 2, 4); C.restore(); rim(q); break; }
    case "angry": { const q = hole([[cx - k, y + 2.6], [cx - k * 0.6, y - 1.6], [cx + k * 0.6, y - 1.6], [cx + k, y + 2.6]], "#fff7ea"); for (const x of [-2.2, 1.8]) ln([[cx + x, y - 1.2], [cx + x, y + 2.2]], 0.9, INK, 1, false); trace(q); C.strokeStyle = INK; C.lineWidth = 1.8; C.stroke(); break; }
    case "sly": ln([[cx - k * 0.8, y + 1], [cx + k * 0.3, y + 0.8], [cx + k * 1.1, y - 2.6]], 2.2, lip); break;
    case "grief": ln([[cx - k * 0.9, y + 3], [cx, y - 0.8], [cx + k * 0.9, y + 3]], 2.2, lip); break;
    case "fear": rim(hole([[cx - 3.4, y - 1.4], [cx + 3.4, y - 1.4], [cx + 2.6, y + 4.4], [cx - 2.6, y + 4.4]], "#4d0d14")); break;
    case "ill": ln([[cx - k * 0.8, y + 1.6], [cx - k * 0.3, y], [cx + k * 0.2, y + 1.6], [cx + k * 0.8, y + 0.3]], 1.9, lip); break;
    default: calm(ends[0], ends[0] < 0 || ends[1] < 0 ? 0.6 : 0, ends[1]);
  }
  if (beardy && g.beard > 0.55) sh([[cx - 9.5, y + 0.2, 1], [cx - 4, y - 4.8], [cx, y - 3.2, 1], [cx + 4, y - 4.8], [cx + 9.5, y + 0.2, 1], [cx + 4, y - 1.4], [cx, y - 1.8], [cx - 4, y - 1.4]], mix(b.hair, b.dark, 0.7), { lw: 1.3, r: 0.5 });
}

/** Whites, a coloured iris, a pupil and a glint. Apart from the rest, because the stage moves them: gx and gy, -1 to 1, are where they are looking, and blink is 0 to 1. */
export function drawEyes(ctx: Ctx, f: Face, gx: number, gy: number, blink: number) {
  C = ctx;
  const b = bones(f), act = acting(f, b), { cx, eyeY: y, r, gap, kid } = b, girl = b.girl && !b.baby, col = at(EYES, f.genes.eye), lid = Math.max(blink, act.lid);
  C.lineCap = C.lineJoin = "round";
  for (const d of [-1, 1]) {
    const x = cx + d * gap;
    if (f.expr === "dead" || lid > 0.85) { ln([[x - 4.4, y + 0.3], [x, y + 2.6], [x + 4.4, y + 0.3]], 2, INK); continue; }
    const open = r * (f.expr === "fear" ? 1.18 : 0.95), X = (k: number) => x + d * k, inn: P = [X(-r - 1.2), y + 0.9, 1], out: P = [X(r + 1.3), y - 0.3, 1];
    const q = curve([inn, [X(-r * 0.5), y - open], [X(r * 0.55), y - open], out, [X(r * 0.5), y + open * 0.8], [X(-r * 0.5), y + open * 0.82]], 3.4, true), ly = y - open + lid * open * 2, li = ly + act.slant, lo = ly - act.slant * 0.6;
    C.fillStyle = f.expr === "ill" ? "#f3ecd0" : "#fffaf0"; trace(q); C.fill();
    C.save(); trace(q); C.clip();
    const ix = x + gx * r * 0.5, iy = y + 0.1 + gy * r * 0.35, ir = r * (f.expr === "fear" ? 0.48 : 0.7);
    disc(ix, iy, ir, mix(col, INK, 0.45)); disc(ix, iy, ir * 0.8, col); disc(ix, iy, ir * 0.47, INK); disc(ix - ir * 0.36, iy - ir * 0.4, ir * 0.24, "#fffaf0");
    C.fillStyle = "rgba(40,16,30,.16)"; C.fillRect(x - r - 2, y - open, r * 2 + 4, open * 0.42);
    // The lid comes down over whatever is there.
    if (lid > 0.03) { C.fillStyle = mix(b.skin, b.shade, 0.6); trace([[X(-r - 3), y - open - 2], [X(-r - 3), li], [X(r + 3), lo], [X(r + 3), y - open - 2]]); C.fill(); }
    C.restore();
    const low = Math.min(y + 0.6, Math.max(li, y - open)), high = Math.min(y, Math.max(lo, y - open));
    ln([[X(-r - 1.2), Math.max(low, y + 0.3)], [X(-r * 0.5), low], [X(r * 0.55), high], [X(r + 1.5), Math.max(high, y - 0.7)]], girl ? 2.5 : 2, INK, 0.45);
    if (girl && kid < 0.4) ln([[X(r + 0.6), Math.max(high, y - 0.7)], [X(r + 3.4), Math.max(high, y - 0.7) - 2]], 1.7, INK, 1);
    ln([[X(-r * 0.4), y + open * 0.86], [X(r * 0.6), y + open * 0.8]], 0.9, mix(b.shade, INK, 0.5));
    if (f.expr === "ill") ln([[x - r, y + open + 1.4], [x, y + open + 2.4], [x + r, y + open + 1.4]], 1.5, mix(b.shade, "#3b4b7a", 0.4));
    if (f.expr === "grief") { C.fillStyle = "#6db3e8"; trace(curve([[X(2), y + open + 0.6, 1], [X(3.8), y + open + 4.6], [X(2), y + open + 7], [X(0.2), y + open + 4.6]], 3, true)); C.fill(); C.strokeStyle = INK; C.lineWidth = 0.9; C.stroke(); }
  }
}

function baby(f: Face, b: B) {
  const w = mix(f.colour.light, CREAM, 0.55);
  sh([[12, 106, 1], [18, 62], [30, 34], [50, 22], [70, 34], [82, 62], [88, 106, 1]], w, { in: () => shade([[56, 10], [110, 10], [110, 110], [60, 110], [68, 74]], mix(w, INK, 0.16)) });
  ln([[16, 91], [50, 84], [84, 93]], 2.6, f.colour.main, 1, false);
  sh([[30, 50], [34, 40], [43, 34.5], [57, 34.5], [66, 40], [70, 50], [69, 64], [60, 75], [50, 78], [40, 75], [31, 64]], b.skin, { skin: true });
  for (const d of [-1, 1]) { C.fillStyle = mix(b.skin, "#ee5a48", 0.4); trace(curve([[50 + d * 13, 62], [50 + d * 17, 64.5], [50 + d * 13, 67], [50 + d * 9, 64.5]], 3, true)); C.fill(); }
  sh([[46, 37], [44, 28.5, 1], [50.5, 32], [55, 26, 1], [55.5, 37]], b.hair, { lw: 1.9 });
  ln([[48, 62.5], [52, 62.5]], 1.8, INK);
  if (f.expr === "dead") ln([[45, 69], [55, 69]], 2, INK);
  else { trace(curve([[45.5, 67, 1], [54.5, 67, 1], [52.5, 71.5], [47.5, 71.5]], 2.4, true)); C.fillStyle = "#7a1620"; C.fill(); C.strokeStyle = INK; C.lineWidth = 1.5; C.stroke(); }
}

/** Everything but the eyes, which the stage animates live. */
export function drawFace(ctx: Ctx, f: Face, withEyes = false) {
  C = ctx; seed = f.seed;
  const b = bones(f), { cx, w } = b, L = (x: number) => cx - x, R = (x: number) => cx + x;
  ctx.save();
  ctx.lineJoin = ctx.lineCap = "round";
  card(ctx, f.sex, 0, 0, 100); ctx.clip();
  backdrop(ctx, f);
  if (b.baby) baby(f, b); else { behind(f, b); chest(f, b); head(f, b); }
  if (f.dress === "heir" && !b.baby) {
    sh([[L(w + 2), 33, 1], [L(w * 0.5), 29], [cx, 28], [R(w * 0.5), 29], [R(w + 2), 33, 1], [R(w + 2), 37.5, 1], [R(w * 0.5), 33.5], [cx, 32.5], [L(w * 0.5), 33.5], [L(w + 2), 37.5, 1]], GOLD, { lw: 1.7 });
    sh([[cx, 26, 1], [cx + 3.4, 30.5, 1], [cx, 35, 1], [cx - 3.4, 30.5, 1]], f.colour.main, { lw: 1.5 });
  }
  if (f.dress === "stranger") sh([[L(w + 12), 106], [L(w + 9), 40], [L(w - 2), 16], [cx, 8], [R(w - 2), 16], [R(w + 9), 40], [R(w + 12), 106], [R(w + 1), 84], [R(w + 3), 42], [R(10), 24], [L(10), 24], [L(w + 3), 42], [L(w + 1), 84]], "#39352f", { in: () => shade([[cx + 5, 0], [110, 0], [110, 110], [cx + 5, 110]], "#22201c") });
  veil(f);
  if (withEyes) drawEyes(ctx, f, 0, 0, 0);
  ctx.restore();
}

// ---- what goes on heads ----------------------------------------------------

/** Crowns are on screen all the time and in several places, so each is made once and kept. */
const worn = new Map<string, HTMLCanvasElement>();
/** Draws something made in a box 80 wide and 70 high, with the middle of its band at 40, 62. A width of 60 is the band. */
function put(ctx: Ctx, w: number, key: string, make: () => void) {
  const m = ctx.getTransform(), k = w / 60, px = k * Math.hypot(m.a, m.b), z = px > 2.4 ? 4 : px > 1.2 ? 2.4 : px > 0.6 ? 1.2 : 0.6, id = `${key}|${z}`;
  let v = worn.get(id);
  if (!v) {
    v = document.createElement("canvas"); v.width = Math.ceil(80 * z); v.height = Math.ceil(70 * z);
    C = v.getContext("2d")!; C.scale(z, z); C.lineJoin = C.lineCap = "round";
    make();
    C = ctx;
    worn.set(id, v);
    if (worn.size > 120) worn.delete(worn.keys().next().value!);
  }
  ctx.drawImage(v, -40 * k, -62 * k, 80 * k, 70 * k);
}
/** A cut stone with the light in it. */
function stone(x: number, y: number, r: number, col: string, lw = 1.8) {
  sh([[x, y - r, 1], [x + r, y, 1], [x, y + r, 1], [x - r, y, 1]], col, { lw, in: () => { C.fillStyle = mix(col, "#ffffff", 0.45); trace([[x, y - r], [x, y], [x - r, y]]); C.fill(); C.fillStyle = mix(col, "#000000", 0.22); trace([[x, y + r], [x, y], [x + r, y]]); C.fill(); } });
}
function pearl(x: number, y: number, r: number) {
  disc(x, y, r + 1.3, INK);
  C.fillStyle = pool(x - r * 0.3, y - r * 0.35, 0, r * 1.5, [[0, "#ffffff"], [0.45, CREAM], [1, "#a99a86"]]); C.beginPath(); C.arc(x, y, r, 0, 7); C.fill();
}
/** The band everything stands on: lit from the left, and darker away from it. */
function band(main: string, dark: string, from: number, to: number) {
  sh([[from, 52, 1], [to, 52, 1], [to - 1.5, 64.5, 1], [from + 1.5, 64.5, 1]], main, { lw: 3.2, in: () => { shade([[44, 40], [80, 40], [80, 75], [44, 75]], dark); C.fillStyle = "rgba(255,255,255,.55)"; C.fillRect(from + 3, 53.8, 13, 1.7); } });
}

/** The crown is an object with a life of its own, so it is not part of any face. The origin is the bottom middle of the band. */
export function drawCrown(ctx: Ctx, w: number, jewel: string) {
  put(ctx, w, `crown|${jewel}`, () => {
    sh([[14, 54, 1], [18, 34], [40, 29], [62, 34], [66, 54, 1]], "#8f1a34", { lw: 1.6 });
    const curl: P[] = [[12, 55, 1], [9, 27, 1], [18, 36], [24, 39], [27, 18, 1], [32, 32], [36, 36], [40, 12, 1], [44, 36], [48, 32], [53, 18, 1], [56, 39], [62, 36], [71, 27, 1], [68, 55, 1]];
    sh(curl, GOLD, { lw: 3.2, in: () => shade([[44, -5], [90, -5], [90, 75], [44, 75]], mix(GOLD, GOLD_DARK, 0.75)) });
    ln([[14.5, 50], [12.8, 36]], 1.6, "rgba(255,250,222,.8)"); ln([[27.5, 46], [28.3, 28]], 1.6, "rgba(255,250,222,.8)"); ln([[39.4, 44], [40, 24]], 1.6, "rgba(255,250,222,.8)");
    band(GOLD, mix(GOLD, GOLD_DARK, 0.75), 10, 70);
    for (const [x, y] of [[9, 24.5], [27, 15.5], [40, 9], [53, 15.5], [71, 24.5]]) pearl(x, y, 3.3);
    stone(22, 58.2, 4.7, "#2c6fd1"); stone(40, 58.2, 5.2, jewel); stone(58, 58.2, 4.7, "#2f8f57");
  });
}

const SILVER = "#d3dae0", SILVER_DARK = "#8f989f";
/** What a lord wears: a low band, gold leaves for a duke and silver pearls for the rest. No spikes, so nobody mistakes it for a crown. */
export function drawCoronet(ctx: Ctx, w: number, rank: "duke" | "lord", jewel: string) {
  put(ctx, w, `${rank}|${jewel}`, () => {
    const duke = rank === "duke", main = duke ? GOLD : SILVER, dark = duke ? mix(GOLD, GOLD_DARK, 0.75) : SILVER_DARK;
    if (duke) {
      for (const x of [27.5, 52.5]) pearl(x, 47, 4);
      // Leaves of three on a stalk.
      for (const [x, k] of [[16, 0.8], [64, 0.8], [40, 1]]) {
        const p = (dx: number, dy: number): [number, number] => [x + dx * k, 58 + dy * k], lobes: [number, number, number][] = [[-6, -17, 5.4], [6, -17, 5.4], [0, -25, 6]];
        C.beginPath(); for (const [dx, dy, r] of lobes) { const [a, b] = p(dx, dy); C.moveTo(a + r * k, b); C.arc(a, b, r * k, 0, 7); } C.rect(x - 3 * k, 58 - 20 * k, 6 * k, 18 * k);
        C.lineWidth = 6; C.strokeStyle = INK; C.stroke(); C.fillStyle = x > 40 ? dark : main; C.fill();
        for (const [dx, dy, r] of lobes) { const [a, b] = p(dx, dy); C.fillStyle = pool(a - r * 0.3, b - r * 0.35, 0, r * k, [[0, "rgba(255,250,222,.75)"], [1, "rgba(255,250,222,0)"]]); C.beginPath(); C.arc(a, b, r * k, 0, 7); C.fill(); }
      }
    } else for (const x of [18, 32.5, 47.5, 62]) { C.fillStyle = INK; C.fillRect(x - 3, 48, 6, 8); pearl(x, 45, 5.2); }
    band(main, dark, 10, 70);
    for (const x of duke ? [23, 40, 57] : [40]) stone(x, 58.2, 4.6, jewel);
  });
}
