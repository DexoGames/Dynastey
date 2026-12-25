// The live portraits' own bones (head, eyes, hair and clothes all where they are now), drawn eleven ways.
import { drawField, type Ctx } from "../../src/stage/sigils";
import { CREAM, GOLD, INK, mix } from "../../src/stage/palette";
import { card } from "../../src/stage/portrait";
import type { Face } from "./people";

/** A third number of 1 keeps that corner sharp however round the rest is. */
type P = [number, number, number?];
export interface Pen {
  name: string; frame: "ink" | "own" | "none";
  line: "ink" | "own" | "none"; lw: number; round: number;
  cast: "hard" | "hatch" | "facet" | "paint";
  /** How far from ordinary a face is pushed. */
  push?: number; lift?: boolean; brush?: boolean; view?: "half" | "full" | "side" | "blocks";
  /** Coloured glass held in lead: how thick the lead is inside a shape, what the glass is like, and what the window behind is made of. */
  glass?: { inner: number; tex: "clear" | "streak" | "none"; bg: "rays" | "rose" | "sky" | "lattice" | "shards" | "flow" | "border" | "bars" | "tiles"; glow: number; tiles?: number; tint?: number; lead?: string; light?: Light;
    /** A face with no shadow cut into it, or a shadow that fades and turns with the light. Whole is the same for hair and clothes: no seams inside anything. */
    face?: "bare" | "soft"; whole?: boolean };
  /** Cut paper: a bright cut edge, fibres, shadows as sheets of their own, and a box to stand in. */
  paper?: { deep: number; edge?: boolean; grain?: boolean; sheets?: boolean; box?: boolean; tint?: number; scene?: "hills" | "step" | "lantern" };
}
/** What daylight does to a window: shafts across the room, glare on each pane, ground edges, a sun behind, colour thrown on whoever stands there, and a mood of its own. */
interface Light { shafts?: number; glare?: number; bevel?: number; sun?: number; thrown?: number; mood?: boolean;
  /** An edge of light round them, panes lit one at a time, colours that turn with the light, candles, light leaking in along the lead, the hour, the moon, water, and a ring that shines by itself. */
  rim?: number; panes?: number; film?: number; candle?: number; leak?: number; day?: number; moon?: number; ripple?: number; ring?: number;
  /** For the hour: only the ring changes with it, the sun itself is in the window, and it falls on whoever stands there. */
  keep?: boolean; orb?: boolean; lit?: number }
/** Where the light is, from the middle of a card. The live page moves it. */
export const LIGHT = { x: -0.62, y: -0.78, t: 0 };
export const PAPERS: Pen[] = [
  { name: "2e  Paper cut, more layers", frame: "none", line: "none", lw: 0, round: 3.5, cast: "hard", lift: true, paper: { deep: 1.25, edge: true, grain: true, sheets: true } },
  { name: "2f  Paper cut, straight edges (2d with 7d)", frame: "none", line: "none", lw: 0, round: 0, cast: "facet", lift: true, paper: { deep: 1, edge: true, sheets: true } },
  { name: "2g  Paper cut, in a box", frame: "none", line: "none", lw: 0, round: 3.5, cast: "hard", lift: true, paper: { deep: 1.5, edge: true, grain: true, sheets: true, box: true } },
];
const paper = (name: string, p: Partial<NonNullable<Pen["paper"]>>): Pen => ({ name, frame: "none", line: "none", lw: 0, round: 3.5, cast: "hard", lift: true, paper: { deep: 1.3, edge: true, grain: true, sheets: true, ...p } });
export const PAPERS2: Pen[] = [
  paper("2h  2e with shadows in the house colour", { tint: 0.42 }),
  paper("2i  2e with a paper country behind", { scene: "hills" }),
  paper("2j  2g, stepping out of the frame", { scene: "step", deep: 1.6 }),
  paper("2k  2g, lit from inside", { scene: "lantern", box: true, deep: 1.4 }),
];
const window7 = (name: string, light: Light, glow = 0.8): Pen => ({ name, frame: "ink", line: "ink", lw: 0.95, round: 0, cast: "hard", glass: { inner: 1.6, tex: "clear", bg: "bars", glow, tint: 0.5, light } });
const window1 = (name: string, light: Light, glow = 1, tint = 0): Pen => ({ name, frame: "ink", line: "ink", lw: 1.12, round: 5, cast: "hard", glass: { inner: 1.5, tex: "clear", bg: "rays", glow, tint, light } });
export const GLASS2: Pen[] = [
  window7("G8  G7 with shafts of light", { shafts: 1 }),
  window7("G9  G7 with reflections", { glare: 1.35 }),
  window7("G10  G7 in bevelled glass", { bevel: 1 }),
  window1("G11  G1 with the sun behind", { sun: 1 }, 0.8),
  window1("G12  G1 throwing its colours", { thrown: 1 }, 0.7),
  window1("G13  G1 with light that follows the mood", { mood: true, sun: 0.75 }, 0.8),
  window1("G14  G1 and G7 together", { sun: 0.6, glare: 0.7, shafts: 0.4 }, 0.9, 0.5),
];
export const GLASS3: Pen[] = [
  window7("G15  G10 with an edge of light", { bevel: 0.8, rim: 1 }),
  window7("G16  G7 lit one pane at a time", { panes: 1 }),
  window7("G17  G7 in colours that turn", { film: 1 }),
  window7("G18  G7 by candlelight", { candle: 1 }, 0.4),
  window7("G19  G7 with light along the lead", { leak: 1 }, 0.6),
];
export const GLASS4: Pen[] = [
  window1("G20  G10 and G11 together", { sun: 0.9, bevel: 0.9 }, 0.8),
  window1("G21  G11 from dawn to dusk", { sun: 1, day: 1 }, 0.6),
  window1("G22  G1 by moonlight", { moon: 1, rim: 0.8 }, 0.3),
  window1("G23  G1 with light off water", { ripple: 1 }, 0.7),
  window1("G24  G1 with a ring that shines", { ring: 1 }, 0.4),
];
type Glass = NonNullable<Pen["glass"]>;
const again = (name: string, light: Light, g: Partial<Glass>, o: Partial<Pen> = {}, glow = 0.8): Pen => ({ name, frame: "ink", line: "ink", lw: 1.12, round: 5, cast: "hard", ...o, glass: { inner: 1.5, tex: "clear", bg: "rays", glow, light, ...g } });
export const GLASS5: Pen[] = [
  again("G25  G11 with clean faces", { sun: 1 }, { face: "bare" }),
  again("G26  G11 with soft shading, no line", { sun: 1 }, { face: "soft" }),
  again("G27  G11 with no seams at all", { sun: 1 }, { face: "soft", whole: true }),
  again("G28  G11 as a rose window", { sun: 0.9 }, { face: "soft", whole: true, bg: "rose" }),
  again("G29  G11 with lead in the house colour", { sun: 1 }, { face: "soft", whole: true, lead: "own" }, { lw: 0.95 }),
];
export const GLASS6: Pen[] = [
  again("G30  G21 with clean faces", { sun: 1, day: 1 }, { face: "bare" }, {}, 0.6),
  again("G31  G21 with the light on them too", { sun: 1, day: 1, lit: 1 }, { face: "soft", whole: true }, {}, 0.5),
  again("G32  G21, only the ring changes", { sun: 1, day: 1, keep: true }, { face: "soft", whole: true }, {}, 0.6),
  again("G33  G21 with the sun in the window", { sun: 1, day: 1, orb: true, lit: 0.7 }, { face: "soft", whole: true }, {}, 0.5),
  again("G34  G21 with a country behind", { sun: 0.55, day: 1, orb: true, lit: 0.7 }, { face: "soft", whole: true, bg: "sky" }, {}, 0.5),
];
export const GLASS: Pen[] = [
  { name: "G1  Cathedral window", frame: "ink", line: "ink", lw: 1.12, round: 5, cast: "hard", glass: { inner: 1.5, tex: "clear", bg: "rays", glow: 1 } },
  { name: "G2  Chiselled glass (7d in lead)", frame: "ink", line: "ink", lw: 0.95, round: 0, cast: "facet", glass: { inner: 0.95, tex: "clear", bg: "shards", glow: 0.9 } },
  { name: "G3  Painted glass", frame: "ink", line: "ink", lw: 1, round: 5, cast: "hatch", glass: { inner: 0, tex: "none", bg: "border", glow: 0.6 } },
  { name: "G4  Flowing glass", frame: "ink", line: "ink", lw: 0.72, round: 9, cast: "hard", glass: { inner: 1.1, tex: "streak", bg: "flow", glow: 0.8, lead: "#1d2622" } },
  { name: "G5  Mosaic", frame: "ink", line: "own", lw: 0.6, round: 4, cast: "hard", glass: { inner: 0, tex: "none", bg: "tiles", glow: 0.3, tiles: 5.6 } },
  { name: "G6  Paper window (2d as glass)", frame: "ink", line: "ink", lw: 1.55, round: 3, cast: "hard", brush: true, glass: { inner: 0, tex: "none", bg: "lattice", glow: 1.5 } },
  { name: "G7  House light", frame: "ink", line: "ink", lw: 0.95, round: 0, cast: "hard", glass: { inner: 1.6, tex: "clear", bg: "bars", glow: 0.8, tint: 0.5 } },
];
export const PENS: Pen[] = [
  { name: "Storybook", frame: "ink", line: "ink", lw: 1, round: 7, cast: "hard", brush: true },
  { name: "Paper cut", frame: "none", line: "none", lw: 0, round: 3.5, cast: "hard", lift: true },
  { name: "Coloured line", frame: "own", line: "own", lw: 0.85, round: 8, cast: "hard" },
  { name: "Painted", frame: "none", line: "none", lw: 0, round: 7, cast: "paint" },
  { name: "Woodcut", frame: "ink", line: "ink", lw: 1.15, round: 2.5, cast: "hatch", brush: true },
  { name: "Caricature", frame: "ink", line: "ink", lw: 1.05, round: 6, cast: "hard", push: 2.6 },
  { name: "Chiselled", frame: "none", line: "none", lw: 0, round: 0, cast: "facet" },
  { name: "Half length", frame: "own", line: "own", lw: 1, round: 7, cast: "hard", view: "half" },
  { name: "Little people", frame: "ink", line: "ink", lw: 1.2, round: 6, cast: "hard", view: "full" },
  { name: "Shapes", frame: "none", line: "none", lw: 0, round: 0, cast: "hard", view: "blocks" },
  { name: "Side on", frame: "ink", line: "ink", lw: 1, round: 6, cast: "hard", brush: true, view: "side" },
];

const SKIN = ["#f8dcc2", "#efc7a3", "#dca87d", "#bd8458", "#91603d", "#66412b"];
const HAIR = ["#211d24", "#3c281e", "#66401f", "#8f3f1c", "#cb5e1f", "#d99a35", "#e6c677"];
const EYES = ["#6b411c", "#8c6824", "#3f7a45", "#2f6ea8", "#64808f", "#6b4aa0"];
const at = <T,>(xs: T[], v: number) => xs[Math.max(0, Math.min(xs.length - 1, Math.floor(v * xs.length)))];
const ramp = (xs: string[], v: number) => { const f = Math.max(0, Math.min(0.9999, v)) * (xs.length - 1); return mix(xs[Math.floor(f)], xs[Math.ceil(f)], f % 1); };

let S: Pen = PENS[0], C: Ctx, seed = 0;
const own = (k: number) => { const v = Math.sin(seed * 12.9898 + k * 78.233) * 43758.5453; return v - Math.floor(v); };

// ---- the pen -------------------------------------------------------------

/** Corners taken off, as far as the style allows and no further than half an edge. */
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
const edgeOf = (fill: string) => (S.line === "ink" ? S.glass?.lead ?? INK : mix(fill, "#1c0d18", 0.55));
const zoom = () => C.getTransform().a;
const bounds = (q: [number, number][]) => { const xs = q.map((p) => p[0]), ys = q.map((p) => p[1]); return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]; };
const rnd = (a: number, b = 0) => { const v = Math.sin(a * 127.1 + b * 311.7 + 7.3) * 43758.5453; return v - Math.floor(v); };
let tintCol = INK;
/** How bright a colour is, 0 to 1, so that light does not turn black hair grey. */
const bright = (col: string) => { const h = mix(col, col, 0), n = h.startsWith("#") ? [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) : (h.match(/[\d.]+/g) ?? ["0", "0", "0"]).slice(0, 3).map(Number); return (n[0] * 0.3 + n[1] * 0.59 + n[2] * 0.11) / 255; };

const rgba = (col: string, a: number) => { const h = mix(col, col, 0), n = h.startsWith("#") ? [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) : (h.match(/[\d.]+/g) ?? ["0", "0", "0"]).slice(0, 3).map(Number); return `rgba(${n[0]},${n[1]},${n[2]},${a})`; };
/** Light coming through a piece: brightest in the middle, dirty at the lead. The clip is already on it. */
function glaze(q: [number, number][], fill: string) {
  const g = S.glass!, [x0, y0, x1, y1] = bounds(q).map((v, i) => (i < 2 ? Math.max(-6, v) : Math.min(i === 3 ? 230 : 110, v))), w = x1 - x0, h = y1 - y0;
  if (g.tiles) { tiles(x0, y0, x1, y1, fill, g.tiles); return; }
  if (w * h < 40) return;
  if (g.tex === "streak") {
    C.lineCap = "round"; C.lineJoin = "round";
    for (let i = 0; i < 9; i++) {
      const y = y0 - 6 + ((h + 12) * (i + rnd(i, x0))) / 9, a = rnd(i, y0 + 3), pale = rnd(i, x1) > 0.45;
      C.globalAlpha = (0.16 + a * 0.16) * (0.35 + Math.min(0.65, bright(fill))); C.strokeStyle = pale ? mix(fill, "#fffbe8", 0.6) : mix(fill, "#1a1038", 0.45); C.lineWidth = 1.2 + a * 4;
      C.beginPath(); for (let k = 0; k <= 8; k++) C.lineTo(x0 - 4 + ((w + 8) * k) / 8, y + Math.sin(k * 0.8 + i * 1.7 + x0) * (2 + a * 3) - k * 1.1); C.stroke();
    }
    C.globalAlpha = 1;
  }
  if (g.tex === "clear") for (let i = 0; i < Math.min(9, (w * h) / 90); i++) { C.globalAlpha = 0.05 + 0.18 * bright(fill); C.fillStyle = "#fffbe8"; C.beginPath(); C.ellipse(x0 + rnd(i, x0 + 2) * w, y0 + rnd(i, y0 + 5) * h, 0.5 + rnd(i, 9) * 0.6, 0.9 + rnd(i, 4) * 1.4, 0.4, 0, 7); C.fill(); C.globalAlpha = 1; }
  const up = g.glow * (0.07 + 0.24 * Math.min(1, bright(fill) * 1.7)), cx = x0 + w * 0.42, cy = y0 + h * 0.4, r = Math.max(w, h) * 0.72, l = C.createRadialGradient(cx, cy, 0, cx, cy, r);
  l.addColorStop(0, `rgba(255,250,222,${up})`); l.addColorStop(0.55, "rgba(255,250,222,0)"); l.addColorStop(1, `rgba(24,4,40,${0.26 * Math.min(1, g.glow)})`);
  C.fillStyle = l; C.fillRect(x0 - 1, y0 - 1, w + 2, h + 2);
  if (g.light?.leak) { C.save(); C.globalCompositeOperation = "multiply"; C.globalAlpha = g.light.leak * (somebody ? 0.5 * (0.45 + 0.55 * soft) : 0.78); C.fillStyle = "#3a3078"; C.fillRect(x0 - 1, y0 - 1, w + 2, h + 2); C.restore(); }
  if (g.light?.film) film(q, fill, g.light.film * (somebody ? 0.2 * soft : 1));
  if (g.light?.panes) lamp(q, fill, g.light.panes * (somebody ? 0.6 * soft : 1));
  if (g.light?.bevel) bevel(q, fill, g.light.bevel * soft);
  if (g.light?.glare) glare(q, fill, g.light.glare * soft);
}
/** Faces are glass too, but they are for looking at. */
let soft = 1;
const hueOf = (col: string) => { const h = mix(col, col, 0), [r, g, b] = h.startsWith("#") ? [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) : (h.match(/[\d.]+/g) ?? ["0", "0", "0"]).slice(0, 3).map(Number), m = Math.max(r, g, b), d = m - Math.min(r, g, b) || 1; return 60 * (m === r ? ((g - b) / d + 6) % 6 : m === g ? (b - r) / d + 2 : (r - g) / d + 4); };
/** Oil on water: every pane runs through its own few colours as the light goes round. */
function film(q: [number, number][], fill: string, k: number) {
  const [x0, y0, x1, y1] = bounds(q).map((v) => Math.max(-6, Math.min(110, v))), id = x0 * 3.1 + y0 * 1.7, a = rnd(id, 4) * 6.3, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, r = Math.max(x1 - x0, y1 - y0, 12) * 0.62;
  const from = hueOf(tintCol) - 85 + 62 * Math.sin(rnd(id, 6) * 6.3 + LIGHT.x * 3 + LIGHT.y * 2), l = C.createLinearGradient(cx - Math.cos(a) * r, cy - Math.sin(a) * r, cx + Math.cos(a) * r, cy + Math.sin(a) * r);
  for (let i = 0; i <= 5; i++) l.addColorStop(i / 5, `hsl(${from + i * 34} 92% 62%)`);
  C.save(); C.fillStyle = l; C.globalCompositeOperation = "soft-light"; C.globalAlpha = Math.min(1, 0.95 * k); C.fillRect(x0 - 1, y0 - 1, x1 - x0 + 2, y1 - y0 + 2);
  C.globalCompositeOperation = "screen"; C.globalAlpha = k * (0.08 + 0.26 * Math.min(1, bright(fill) * 1.5)); C.fillRect(x0 - 1, y0 - 1, x1 - x0 + 2, y1 - y0 + 2); C.restore();
}
/** As if somebody were walking behind the window with a lamp. */
function lamp(q: [number, number][], fill: string, k: number) {
  const [x0, y0, x1, y1] = bounds(q).map((v) => Math.max(-4, Math.min(104, v))), id = x0 * 3.1 + y0 * 1.7, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, far = Math.hypot(cx - 50 - LIGHT.x * 46, cy - 48 - LIGHT.y * 42) / 62;
  const on = Math.max(0, Math.min(1, 1.28 - far * 0.85 + (rnd(id, 2) - 0.5) * 1.05 + Math.sin(LIGHT.t * 0.9 + rnd(id, 5) * 6.3) * 0.16));
  C.save(); C.globalCompositeOperation = "multiply"; C.globalAlpha = Math.min(1, 0.78 * k * (1 - on)); C.fillStyle = "#2b2358"; C.fillRect(x0 - 1, y0 - 1, x1 - x0 + 2, y1 - y0 + 2);
  const g = C.createRadialGradient(cx, cy, 0, cx, cy, Math.max(x1 - x0, y1 - y0) * 0.75 + 2); g.addColorStop(0, "#8f7838"); g.addColorStop(1, "#40330f"); C.globalCompositeOperation = "color-dodge"; C.globalAlpha = Math.min(1, k) * on * on * (1.05 - 0.75 * bright(fill)); C.fillStyle = g; C.fillRect(x0 - 1, y0 - 1, x1 - x0 + 2, y1 - y0 + 2); C.restore();
}
/** Light getting in where the glass meets the lead, most of it on the side it comes from. */
function leak(q: [number, number][], lw: number, k: number) {
  const cx = 50 + LIGHT.x * 52, cy = 46 + LIGHT.y * 50, g = (a: number, col: string) => { const l = C.createRadialGradient(cx, cy, 4, cx, cy, 118), h = (v: number) => col + Math.round(Math.min(1, v * a * k) * 255).toString(16).padStart(2, "0"); l.addColorStop(0, h(1)); l.addColorStop(0.45, h(0.62)); l.addColorStop(1, h(0.16)); return l; }, warm = S.glass!.light!.leak ? HOT : "#ffffff";
  C.save(); C.lineJoin = C.lineCap = "round"; trace(q); C.globalCompositeOperation = "screen";
  C.strokeStyle = g(0.13, warm); C.lineWidth = lw * 3.8; C.stroke(); C.strokeStyle = g(0.3, warm); C.lineWidth = lw * 2; C.stroke();
  C.globalCompositeOperation = "source-over"; C.strokeStyle = g(1, mix(warm, "#fffdf0", 0.5)); C.lineWidth = lw * 0.5; C.stroke(); C.restore();
}
let HOT = GOLD, somebody = false;
/** Every pane sits at its own angle, so each one catches the light on its own. */
function glare(q: [number, number][], fill: string, k: number) {
  const [x0, y0, x1, y1] = bounds(q), w = x1 - x0, h = y1 - y0, id = x0 * 3.1 + y0 * 1.7, tx = rnd(id, 1) * 2 - 1, ty = rnd(id, 2) * 2 - 1;
  const hit = Math.max(0, 1 - Math.hypot(tx * 0.8 - LIGHT.x, ty * 0.8 - LIGHT.y) / 1.5), s = Math.max(w, h), at = x0 + w * (0.5 + LIGHT.x * 0.45 + tx * 0.25);
  C.globalAlpha = Math.min(0.85, k * (0.1 + hit * 0.95) * (0.35 + 0.65 * Math.min(1, bright(fill) * 1.8)));
  for (const [o, ww] of [[0, 0.24], [0.33, 0.07]]) {
    const l = C.createLinearGradient(0, y0, 0, y1); l.addColorStop(0, "rgba(255,255,250,.95)"); l.addColorStop(0.75, "rgba(255,255,250,.28)"); l.addColorStop(1, "rgba(255,255,250,0)"); C.fillStyle = l;
    const a = at + o * s, b = a + ww * s; trace([[a + s * 0.3, y0 - 1], [b + s * 0.3, y0 - 1], [b - s * 0.3, y1 + 1], [a - s * 0.3, y1 + 1]]); C.fill();
  }
  if (hit > 0.62 && soft === 1) { C.globalAlpha = k * (hit - 0.4); C.fillStyle = "#ffffff"; const x = x0 + w * (0.3 + tx * 0.1), y = y0 + h * 0.28, r = 1 + hit * 3.4; trace([[x, y - r], [x + r * 0.16, y - r * 0.16], [x + r, y], [x + r * 0.16, y + r * 0.16], [x, y + r], [x - r * 0.16, y + r * 0.16], [x - r, y], [x - r * 0.16, y - r * 0.16]]); C.fill(); }
  C.globalAlpha = 1;
}
/** Ground edges: bright towards the light, dark away from it, and split into colours where they catch it square. */
function bevel(q: [number, number][], fillOf: string, k: number) {
  let area = 0; q.forEach((a, i) => { const b = q[(i + 1) % q.length]; area += a[0] * b[1] - b[0] * a[1]; });
  const L = Math.hypot(LIGHT.x, LIGHT.y) || 1, s = Math.sign(area) || 1, [x0, y0] = bounds(q), wide = 5.6;
  C.lineCap = "butt";
  q.forEach((a, i) => {
    const b = q[(i + 1) % q.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 0.05) return;
    const nx = (s * (b[1] - a[1])) / l, ny = (-s * (b[0] - a[0])) / l, d = (nx * LIGHT.x + ny * LIGHT.y) / L, stroke = (o: number, w: number, col: string, al: number) => { C.globalAlpha = al * k; C.strokeStyle = col; C.lineWidth = w; C.beginPath(); C.moveTo(a[0] - nx * o, a[1] - ny * o); C.lineTo(b[0] - nx * o, b[1] - ny * o); C.stroke(); };
    stroke(0, wide, d > 0 ? "#fffdf0" : "#12041e", d > 0 ? (0.12 + d * 0.5) * (0.3 + 0.7 * Math.min(1, bright(fillOf) * 1.6)) : 0.1 - d * 0.36);
    if (soft === 1 && d > 0.72 && l > 6 && rnd(x0 + i, y0) > 0.55) ["#ff5d6c", "#ffd84a", "#5fe08a", "#54b8ff"].forEach((col, n) => stroke(2.9 + n * 0.42, 0.46, col, 0.6));
  });
  C.globalAlpha = 0.5 * k; C.strokeStyle = "#fffdf0"; C.lineWidth = 0.35; C.lineJoin = "round"; C.save(); const c = q.reduce((p, z) => [p[0] + z[0] / q.length, p[1] + z[1] / q.length], [0, 0]); C.translate(c[0], c[1]); C.scale(0.8, 0.8); C.translate(-c[0], -c[1]); trace(q); C.stroke(); C.restore(); C.globalAlpha = 1;
}
/** Little stones, set on one grid for the whole picture so that light and shadow share their joints. */
function tiles(x0: number, y0: number, x1: number, y1: number, fill: string, z: number) {
  const site = (i: number, j: number): [number, number] => [(i + 0.5 + (rnd(i, j) - 0.5) * 0.62) * z, (j + 0.5 + (rnd(j + 50, i) - 0.5) * 0.62) * z];
  C.fillStyle = mix(fill, "#120a14", 0.62); C.fillRect(x0 - 1, y0 - 1, x1 - x0 + 2, y1 - y0 + 2);
  for (let i = Math.floor(x0 / z) - 1; i <= x1 / z + 1; i++) for (let j = Math.floor(y0 / z) - 1; j <= y1 / z + 1; j++) {
    const [sx, sy] = site(i, j); let cell: [number, number][] = [[sx - z, sy - z], [sx + z, sy - z], [sx + z, sy + z], [sx - z, sy + z]];
    for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) if (a || b) {
      const [ox, oy] = site(i + a, j + b), l = Math.hypot(ox - sx, oy - sy), nx = (ox - sx) / l, ny = (oy - sy) / l, lim = l / 2 - 0.42, out: [number, number][] = [];
      cell.forEach((p, k) => { const q = cell[(k + 1) % cell.length], dp = (p[0] - sx) * nx + (p[1] - sy) * ny - lim, dq = (q[0] - sx) * nx + (q[1] - sy) * ny - lim; if (dp <= 0) out.push(p); if (dp * dq < 0) { const t = dp / (dp - dq); out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); } });
      cell = out;
    }
    if (cell.length < 3) continue;
    const v = rnd(i * 3, j * 7 + 1); trace(cell); C.fillStyle = v > 0.5 ? mix(fill, "#fff3d6", (v - 0.5) * 0.42) : mix(fill, "#1c0c22", (0.5 - v) * 0.4); C.fill();
  }
}
/** Fibres, and the bright edge a blade leaves. */
function pulp(q: [number, number][], fill: string, edge = true) {
  const p = S.paper!, [x0, y0, x1, y1] = bounds(q);
  if (p.grain) { C.lineCap = "round"; const n = Math.min(70, ((x1 - x0) * (y1 - y0)) / 24); for (let i = 0; i < n; i++) { const x = x0 + rnd(i, x0) * (x1 - x0), y = y0 + rnd(i + 90, y1) * (y1 - y0), a = rnd(i, 5) * 6.3; C.globalAlpha = 0.05 + 0.1 * bright(fill); C.strokeStyle = i % 2 ? "#ffffff" : "#160810"; C.lineWidth = 0.45; C.beginPath(); C.moveTo(x, y); C.lineTo(x + Math.cos(a) * 2.2, y + Math.sin(a) * 2.2); C.stroke(); } C.globalAlpha = 1; }
  if (p.edge && edge) { C.save(); C.translate(0.5, 0.75); C.lineWidth = 1.1; C.strokeStyle = mix(fill, "#ffffff", 0.42); C.globalAlpha = 0.75; C.lineJoin = "round"; const l = C.createLinearGradient(x0, y0, x1, y1); l.addColorStop(0, mix(fill, "#ffffff", 0.5)); l.addColorStop(0.6, mix(fill, "#ffffff", 0.12)); l.addColorStop(1, fill); C.strokeStyle = l; trace(q); C.stroke(); C.restore(); }
}
interface Opt { lw?: number; r?: number; in?: () => void; flat?: boolean; edge?: string }

/** A shape: its colour, whatever goes on it, then its edge on top so nothing eats into the line. */
function sh(pts: P[], fill: string, o: Opt = {}) {
  const q = curve(pts, S.round * (o.r ?? 1), true), lw = (o.lw ?? 2.4) * S.lw;
  trace(q);
  C.save();
  if (S.lift && !o.flat) { C.shadowColor = "rgba(20,8,16,.42)"; const k = zoom() * (S.paper?.deep ?? 1); C.shadowBlur = 2.1 * k; C.shadowOffsetX = 0.7 * k; C.shadowOffsetY = 1.3 * k; }
  C.fillStyle = fill; C.fill();
  C.restore();
  if (o.in || S.glass || S.paper || (S.cast === "paint" && !o.flat)) { C.save(); trace(q); C.clip(); if (S.cast === "paint" && !o.flat) daub(q, fill); if (S.glass) glaze(q, fill); if (S.paper) pulp(q, fill); o.in?.(); C.restore(); }
  if (S.line === "none" || !lw || o.flat) return;
  C.strokeStyle = o.edge ?? edgeOf(fill); C.lineJoin = C.lineCap = "round";
  if (!S.brush) {
    trace(q); C.lineWidth = lw; C.stroke();
    const g = S.glass?.light; if (g?.leak) leak(q, lw, g.leak);
    if (g?.glare || g?.bevel) { C.save(); C.translate(LIGHT.x * lw * 0.2, LIGHT.y * lw * 0.2); C.lineWidth = lw * 0.24; C.strokeStyle = "rgba(196,206,222,.62)"; trace(q); C.stroke(); C.restore(); }
    return;
  }
  // Leaned on where the light does not reach, and let go where it does.
  let area = 0; q.forEach((a, i) => { const b = q[(i + 1) % q.length]; area += a[0] * b[1] - b[0] * a[1]; });
  q.forEach((a, i) => {
    const b = q[(i + 1) % q.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (l < 0.01) return;
    const k = Math.sign(area) || 1, nx = (k * (b[1] - a[1])) / l, ny = (-k * (b[0] - a[0])) / l;
    C.lineWidth = lw * (0.84 + 0.42 * (nx * 0.6 + ny * 0.8)); C.beginPath(); C.moveTo(a[0], a[1]); C.lineTo(b[0], b[1]); C.stroke();
  });
}
/** A stroke that starts and ends thinner than its middle. */
function ln(pts: P[], w: number, col: string, r = 1, taper = true) {
  const q = curve(pts, Math.max(S.round, S.cast === "facet" ? 0 : 2.5) * r, false), len = [0];
  for (let i = 1; i < q.length; i++) len.push(len[i - 1] + Math.hypot(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1]));
  const T = len[len.length - 1] || 1, steps = 14, get = (d: number): [number, number] => { let i = 1; while (i < q.length - 1 && len[i] < d) i++; const t = (d - len[i - 1]) / (len[i] - len[i - 1] || 1); return [q[i - 1][0] + (q[i][0] - q[i - 1][0]) * t, q[i - 1][1] + (q[i][1] - q[i - 1][1]) * t]; };
  C.strokeStyle = col; C.lineJoin = "round"; C.lineCap = S.cast === "facet" ? "butt" : "round";
  if (!taper || S.cast === "facet") { trace(q, false); C.lineWidth = w; C.stroke(); return; }
  for (let k = 0; k < steps; k++) { const a = get((T * k) / steps), b = get((T * (k + 1)) / steps); C.lineWidth = w * (0.55 + 0.45 * Math.sin((Math.PI * (k + 0.5)) / steps)); C.beginPath(); C.moveTo(...a); C.lineTo(...b); C.stroke(); }
}
/** Brush marks, following the light. */
function daub(q: [number, number][], fill: string) {
  const xs = q.map((p) => p[0]), ys = q.map((p) => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), n = Math.min(46, ((x1 - x0) * (y1 - y0)) / 26);
  C.lineCap = "round";
  for (let i = 0; i < n; i++) {
    const x = x0 + own(i * 3 + x0) * (x1 - x0), y = y0 + own(i * 3 + 1 + y0) * (y1 - y0), lit = 1 - (x - x0) / (x1 - x0 || 1), a = -1.05 + own(i) * 0.5, l = 3 + own(i + 9) * 6;
    C.globalAlpha = 0.27; C.strokeStyle = own(i + 40) < 0.25 + lit * 0.5 ? mix(fill, "#fff1d6", 0.45) : mix(fill, "#2a1030", 0.4); C.lineWidth = 2 + own(i + 5) * 3;
    C.beginPath(); C.moveTo(x, y); C.quadraticCurveTo(x + Math.cos(a) * l * 0.6 + 1, y + Math.sin(a) * l * 0.4, x + Math.cos(a) * l, y + Math.sin(a) * l); C.stroke();
  }
  C.globalAlpha = 1;
}
/** The one shadow, laid the way each style lays it. */
function shade(pts: P[], dark: string, base: string, lead = S.glass?.lead ?? INK) {
  const q = curve(pts, S.round, true), g = S.glass;
  if (g?.tint) dark = mix(dark, tintCol, g.tint);
  if (S.paper?.tint) dark = mix(dark, tintCol, S.paper.tint);
  if (g?.whole) {
    // Turned away from the light, whichever side that is, and never quite as dark as a piece of its own would be.
    const d = LIGHT.x > 0 ? -1 : 1, k = 0.45 + 0.4 * Math.min(1, Math.abs(LIGHT.x) * 1.4), l = C.createLinearGradient(50 - d * 4, 0, 50 + d * 34, 10); l.addColorStop(0, rgba(dark, 0)); l.addColorStop(1, rgba(dark, k)); C.fillStyle = l; C.fillRect(-20, -20, 140, 260); return;
  }
  if (g && S.cast !== "hatch") {
    C.save(); trace(q); C.fillStyle = dark; C.fill(); C.clip(); glaze(q, dark); C.restore();
    if (g.inner) { trace(q); C.strokeStyle = lead; C.lineWidth = g.inner; C.lineJoin = "round"; C.stroke(); }
    return;
  }
  if (S.paper?.sheets) {
    C.save(); const k = zoom() * S.paper.deep; C.shadowColor = "rgba(20,8,16,.5)"; C.shadowBlur = 1.7 * k; C.shadowOffsetX = -0.35 * k; C.shadowOffsetY = 0.4 * k;
    trace(q); C.fillStyle = dark; C.fill(); C.restore(); C.save(); trace(q); C.clip(); pulp(q, dark, false); C.restore(); return;
  }
  if (S.cast !== "hatch") {
    trace(q); C.fillStyle = dark; C.fill();
    if (S.cast === "paint") { C.save(); trace(q); C.clip(); daub(q, dark); C.restore(); C.save(); C.globalAlpha = 0.35; C.strokeStyle = dark; C.lineWidth = 5; trace(q); C.stroke(); C.restore(); }
    return;
  }
  C.save(); trace(q); C.clip();
  C.fillStyle = mix(base, dark, 0.55); C.fillRect(-60, -60, 260, 300);
  C.strokeStyle = mix(dark, INK, 0.85); C.lineCap = "butt"; C.lineWidth = 1.35;
  for (let y = -60; y < 260; y += 3.3) { C.beginPath(); C.moveTo(-20, y + 26); C.lineTo(140, y - 26); C.stroke(); }
  C.restore();
}
const disc = (x: number, y: number, r: number, col: string) => { C.beginPath(); C.arc(x, y, r, 0, 7); C.fillStyle = col; C.fill(); };

/** One flat plane of something chiselled. */
function plane(q: P[], col: string, lead = S.glass?.lead ?? INK) {
  const z = q.map(([x, y]) => [x, y] as [number, number]), g = S.glass;
  C.save();
  if (S.paper?.sheets) { const k = zoom(); C.shadowColor = "rgba(20,8,16,.34)"; C.shadowBlur = 1.3 * k; C.shadowOffsetX = 0.3 * k; C.shadowOffsetY = 0.5 * k; }
  trace(z); C.fillStyle = col; C.fill(); C.restore();
  if (g) { C.save(); trace(z); C.clip(); glaze(z, col); C.restore(); if (g.inner) { trace(z); C.strokeStyle = lead; C.lineWidth = g.inner; C.lineJoin = "round"; C.stroke(); } }
}

// ---- the bones, as they are in the game ------------------------------------

function bones(f: Face) {
  const k = S.push ?? 1, lean = (v: number, e = 0.5) => (k === 1 ? v : Math.max(-e, Math.min(1 + e, 0.5 + (v - 0.5) * k))), g0 = f.genes;
  const g = { ...g0, face: Math.max(Math.min(g0.face, 0.3), lean(g0.face, 0.35)), jaw: lean(g0.jaw, 0.3), nose: lean(g0.nose, 0.2), ear: lean(g0.ear), brow: lean(g0.brow), mouth: lean(g0.mouth) };
  const kid = f.age < 16 ? 1 - Math.max(0, f.age - 3) / 16 : 0, old = Math.max(0, Math.min(1, (f.age - 48) / 22)), girl = f.sex === "f";
  const skin0 = ramp(SKIN, g0.skin), skin = f.expr === "ill" ? mix(skin0, "#a9bf7a", 0.42) : f.expr === "dead" ? mix(skin0, "#aaa79f", 0.4) : skin0;
  const hair = mix(at(HAIR, g0.hair), "#d3cfc6", old * 0.95);
  return {
    g, kid, old, girl, cx: 50, top: 27 + kid * 5, w: 17.5 + g.face * 5 + kid * 3.5, eyeY: 50 + kid * 6, gap: 8.6 + g.face * 1.8 + kid * 0.8,
    r: 4.1 + kid * 1.5 + (girl ? 0.45 : -0.1), chin: 75 + g.jaw * 2.6 - kid * 4 + (girl ? -1 : 0.6 - kid), jaw: 0.6 + g.jaw * 0.32 + (girl ? -0.13 : 0.09 * (1 - kid)) + kid * 0.05,
    skin, shade: mix(skin, "#4a1e1a", 0.24), lit: mix(skin, "#fff0d8", 0.28), hair, dark: mix(hair, "#0d0a10", 0.42), shine: mix(hair, "#ffe9c8", 0.2),
    mark: S.line === "ink" ? INK : mix(skin, "#260c12", 0.78),
  };
}
type B = ReturnType<typeof bones>;
/** What the game's faces do now, plus the least touch of temperament when nothing is happening. */
function acting(f: Face, b: B) {
  const e = f.expr, q = f.rest ?? "plain", calm = e === "calm";
  return {
    brow: calm ? ({ stern: 1.1, wistful: -1.1, haughty: -0.2, wary: 0.5, smirk: 0.3, warm: -0.5, plain: 0 }[q]) : { calm: 0, glad: -1.4, angry: 3.6, sly: 2.4, grief: -3.6, ill: -1.8, fear: -3.2, dead: 0, love: -1.8 }[e],
    lift: e === "sly" ? -3 : calm && (q === "haughty" || q === "smirk") ? -1 : 0,
    lid: e === "sly" ? 0.4 : e === "ill" ? 0.43 : e === "angry" ? 0.22 : e === "glad" ? 0.12 : e === "fear" ? 0 : (calm ? { stern: 0.1, wistful: 0.1, haughty: 0.18, wary: 0.12, smirk: 0.08, warm: 0.04, plain: 0 }[q] : 0) + b.old * 0.16,
    slant: e === "angry" ? 1.3 : e === "grief" ? -1.1 : 0,
    ends: calm ? ({ stern: [0.7, 0.7], wistful: [0.5, 0.4], haughty: [0.1, 0.1], wary: [0.3, 0], smirk: [0, -1.5], warm: [-1.1, -1.1], plain: [0, 0] }[q]) : [0, 0],
    gx: calm && q === "wary" ? 0.35 : calm && q === "wistful" ? -0.25 : 0, gy: calm && q === "wistful" ? 0.2 : 0,
  };
}

// ---- hair ----------------------------------------------------------------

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
  const { cx, w } = b, L = (x: number) => cx - x, R = (x: number) => cx + x, { k, alt } = cutOf(f), half = (y: number) => shade([[cx + 4, -5], [R(60), -5], [R(60), y], [cx + 4, y]], b.dark, b.hair);
  if (b.girl && k === 0) {
    sh([[L(w + 3), 34], [L(w + 2), 60], [R(w + 2), 60], [R(w + 3), 34], [cx, 18]], b.dark);
    if (alt) plait(L(w + 1), 60, 4, 0.8, b.hair, b.dark); else for (const d of [-1, 1]) plait(cx + d * (w + 3), 57, 4, d, b.hair, b.dark);
  } else if (b.girl && k === 1) {
    if (alt) for (const d of [-1, 1]) sh([[cx + d * (w - 3), 24], [cx + d * (w + 1), 15], [cx + d * (w + 9), 14], [cx + d * (w + 12), 23], [cx + d * (w + 9), 32], [cx + d * (w + 1), 33]], d > 0 ? b.dark : b.hair);
    else sh([[36, 24], [37, 11], [50, 4], [63, 11], [64, 24]], b.hair, { in: () => shade([[53, 0], [70, 0], [70, 30], [55, 30]], b.dark, b.hair) });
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
  const { cx, w, top: t } = b, L = (x: number) => cx - x, R = (x: number) => cx + x, { k, alt } = cutOf(f), F = S.cast === "facet";
  if (f.dress === "cloister") { if (b.girl) sh([[L(w + 1), 42], [L(12), 27], [R(12), 27], [R(w + 1), 42], [cx, 34]], CREAM, { lw: 2 }); return; }
  if (isBald(f, b)) { for (const d of [-1, 1]) sh([[cx + d * (w - 2), 38], [cx + d * (w + 4), 40], [cx + d * (w + 5), 52], [cx + d * (w - 1), 54]], d > 0 ? b.dark : b.hair, { lw: 2 }); return; }
  // Strands: a few, going the way it was combed.
  const cap = (pts: P[], from: number, strands: P[][] = [], r = 1) => sh(pts, b.hair, { r, in: () => {
    shade([[from, -5], [R(60), -5], [R(60), 70], [from + 3, 70]], b.dark, b.hair);
    if (F) plane([[L(w + 9), -4], [L(4), -4], [L(9), 26], [L(w + 9), 36]], b.shine);
    else if (S.cast !== "paint") for (const q of strands) ln(q, 1.4, q[0][0] < from ? mix(b.hair, b.dark, 0.75) : mix(b.dark, "#000000", 0.35));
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

function chest(f: Face, b: B, floor = 104) {
  const { cx, w, kid, girl } = b, c = f.colour, L = (x: number) => cx - x, R = (x: number) => cx + x;
  const lady = girl && f.dress !== "cloister" && f.dress !== "stranger", gown = lady && f.age >= 16, wide = (girl ? 31 : 43) - kid * (girl ? 5 : 13), v = (f.seed * 0.37) % 1;
  const cloth = f.dress === "cloister" ? "#4c4238" : f.dress === "royal" ? mix(c.dark, "#1a0c14", 0.15) : f.dress === "stranger" ? "#39352f" : lady ? at([mix(c.light, CREAM, 0.35), mix(c.light, CREAM, 0.72), mix(c.light, "#ffffff", 0.12), mix(c.light, GOLD, 0.3)], v)
    : at([c.dark, mix(c.dark, INK, 0.45), mix(c.dark, INK, 0.25), mix(c.dark, "#3a1d10", 0.5)], v);
  const dark = mix(cloth, "#120610", 0.3), waist = floor > 110 ? wide - (girl ? 11 : 10) : wide;
  sh([[L(waist), floor, 1], [L(wide - (floor > 110 ? 1 : -1)), 98], [L(wide - 5), 87], [L(12), 79], [R(12), 79], [R(wide - 5), 87], [R(wide - (floor > 110 ? 1 : -1)), 98], [R(waist), floor, 1]], cloth, { in: () => {
    shade([[cx + 5, 74], [R(60), 74], [R(60), floor + 5], [cx + 5, floor + 5]], dark, cloth);
    if (S.cast === "facet") plane([[L(wide + 3), 110], [L(wide - 6), 84], [L(14), 76], [L(20), floor + 4]], mix(cloth, "#ffffff", 0.1));
    else for (const d of [-1, 1]) ln([[cx + d * (wide - 8), 90], [cx + d * (wide - 10), 98], [cx + d * (wide - 9), 106]], 1.4, mix(cloth, "#120610", 0.42));
  } });
  const nk = girl ? 6.8 : 9.5 - kid * 2;
  if (gown) sh([[L(nk), 66], [L(nk + 0.4), 79], [L(18), 83, 1], [L(14), 91], [R(14), 91], [R(18), 83, 1], [R(nk + 0.4), 79], [R(nk), 66]], b.skin, { in: () => shade([[L(nk + 1), 64], [R(40), 64], [R(40), 96], [R(9), 96], [R(4), 82], [L(nk - 1), 76]], b.shade, b.skin) });
  else sh([[L(nk), 66], [L(nk + 0.5), 84], [cx, 91], [R(nk + 0.5), 84], [R(nk), 66]], b.shade);
  if (gown) {
    const k = Math.floor((f.seed * 0.618) % 1 * 4), trim = f.dress === "royal" ? CREAM : mix(c.light, CREAM, 0.6);
    for (const d of [-1, 1]) sh([[cx + d * 17, 80, 1], [cx + d * 23, 81.5], [cx + d * 18, 97], [cx, 99, 1], [cx, 91, 1], [cx + d * 14, 90]], d > 0 ? mix(trim, INK, 0.16) : trim, { lw: 2 });
    if (f.dress === "royal") for (const [x, y] of [[-18, 86], [-12, 92], [-4, 93], [5, 93], [13, 92], [19, 85]]) tail(cx + x, y);
    if (k === 0 || f.dress === "royal") for (let i = -4; i <= 4; i++) { disc(cx + i * 3, 86 - i * i * 0.36, S.line === "none" ? 1.7 : 2.4, S.line === "none" ? "#fffaf0" : edgeOf("#cdbfa8")); if (S.line !== "none") disc(cx + i * 3, 86 - i * i * 0.36, 1.5, "#fffaf0"); }
    else if (k === 1) { ln([[L(11), 81], [cx, 86], [R(11), 81]], 1.9, GOLD, 1, false); sh([[cx, 83, 1], [cx + 3.6, 87, 1], [cx, 92, 1], [cx - 3.6, 87, 1]], c.main, { lw: 1.6 }); }
    else if (k === 2) ln([[L(nk), 77.5], [cx, 81], [R(nk), 77.5]], 3.2, c.dark, 1, false);
  } else if (f.dress === "royal") {
    sh([[L(wide - 3), 90], [L(13), 77, 1], [cx, 90, 1], [R(13), 77, 1], [R(wide - 3), 90], [R(wide - 9), 101], [cx, 100], [L(wide - 9), 101]], CREAM, { in: () => shade([[cx + 8, 70], [R(60), 70], [R(60), 110], [cx + 8, 110]], mix(CREAM, "#6b5148", 0.34), CREAM) });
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
  return { cloth, dark, wide };
}
const tail = (x: number, y: number) => { C.fillStyle = INK; trace(curve([[x, y - 0.6, 1], [x + 1.7, y + 3.4], [x, y + 5.4, 1], [x - 1.7, y + 3.4]], S.round, true)); C.fill(); };

// ---- the head --------------------------------------------------------------

function head(f: Face, b: B) {
  const { cx, w, chin, top, g, kid, old, girl } = b, L = (x: number) => cx - x, R = (x: number) => cx + x, act = acting(f, b), none = S.line === "none";
  if (f.dress !== "cloister") for (const d of [-1, 1]) {
    const e = 3 + g.ear * 3.4 * (S.push ? 1.25 : 1);
    sh([[cx + d * (w - 2), 47], [cx + d * (w + e), 45.5], [cx + d * (w + e * 0.85), 55], [cx + d * (w - 1), 60]], S.glass?.face === "bare" ? b.skin : S.glass?.face === "soft" ? mix(b.skin, b.shade, Math.max(0, Math.min(1, -d * LIGHT.x * 1.5))) : d > 0 ? b.shade : b.skin, { lw: 2 });
    ln([[cx + d * (w + e * 0.62), 48.5], [cx + d * (w + e * 0.25), 50.5], [cx + d * (w + e * 0.45), 54]], 1.1, mix(b.shade, b.mark, 0.45));
  }
  const j = w * b.jaw, ch = 5.5 + g.jaw * 3.5 - (girl ? 1.5 : 0), square = girl ? 0.75 : 0.55;
  const beardy = !girl && f.age > 21 && g.beard > 0.42 && f.dress !== "cloister";
  const apart = !!S.paper?.sheets || !!S.glass, seam = mix(b.shade, S.glass?.lead ?? INK, 0.5);
  const skull: P[] = [[L(w * 0.78), top], [L(w), 40], [L(w * 0.98), 58], [L(j), 69], [L(ch), chin], [R(ch), chin], [R(j), 69], [R(w * 0.98), 58], [R(w), 40], [R(w * 0.78), top]];
  soft = 0.3;
  sh(skull, b.skin, { r: square, in: () => {
    if (S.cast === "facet") {
      const pl = (q: P[], col: string) => plane(q, col, seam);
      pl(apart ? [[L(w + 2), 36], [L(w * 0.55), top - 2], [L(3), top - 2], [L(5), 37.5], [L(w * 0.7), 39]] : [[L(w), 38], [L(w * 0.55), top], [L(3), top], [L(5), 44], [L(w * 0.7), 47]], b.lit);
      pl([[L(w), 52], [L(w * 0.62), 56], [L(5), 61], [L(8), 68], [L(j), 71]], mix(b.skin, b.lit, 0.7));
      pl([[L(w), 58], [L(j + 1), 66], [L(ch), chin - 5], [L(ch), chin + 2], [L(w), chin]], mix(b.skin, b.shade, 0.45));
    }
    if (S.glass?.face === "soft") {
      const n = Math.hypot(LIGHT.x, LIGHT.y * 0.4) || 1, u = LIGHT.x / n, v = (LIGHT.y * 0.4) / n, l = C.createLinearGradient(cx + u * w * 0.1, 52 + v * 8, cx - u * w * 1.15, 52 - v * 34); const deep = mix(b.shade, "#2a1030", 0.22); l.addColorStop(0, rgba(deep, 0)); l.addColorStop(0.45, rgba(deep, 0.42)); l.addColorStop(1, rgba(deep, 1)); C.fillStyle = l; C.fillRect(0, 0, 100, 110);
    }
    // A seam goes round the eye. Through it, it is a scar.
    if (!S.glass?.face) shade(apart ? [[R(w * 0.8), 20], [R(w * 0.84), 44], [R(w * 0.8), 58], [R(w * 0.42), 69], [R(4), chin + 2], [R(40), 100], [R(40), 20]] : [[R(w * 0.62), 20], [R(w * 0.52), 44], [R(w * 0.7), 57], [R(w * 0.36), 68], [R(2), chin + 2], [R(40), 100], [R(40), 20]], b.shade, b.skin, seam);
    if (S.cast === "facet") plane([[R(w * 0.7), 57], [R(w + 3), 49], [R(w + 3), 68], [R(j), 74], [R(w * 0.36), 68]], mix(b.shade, "#3a1420", 0.16), seam);
    if (f.expr === "love" || f.expr === "glad" || kid > 0.3) for (const d of [-1, 1]) { C.fillStyle = mix(d > 0 ? b.shade : b.skin, "#e0503f", 0.34); trace(curve([[cx + d * (b.gap + 5), b.eyeY + 7], [cx + d * (b.gap + 9), b.eyeY + 9.5], [cx + d * (b.gap + 5), b.eyeY + 12], [cx + d * b.gap, b.eyeY + 9.5]], S.round, true)); C.fill(); }
    if (g.freckle > 0.72) for (const [x, y] of [[-12, 58], [-9, 60], [-14, 61], [9, 58], [12, 60], [7, 61]]) disc(cx + x, y, 0.85, mix(b.skin, "#7a3614", 0.5));
    if (beardy) {
      const hair = (p: P[]) => sh(p, b.hair, { lw: 1.9, in: () => shade([[cx + 6, 40], [R(50), 40], [R(50), 110], [cx + 3, 110]], b.dark, b.hair) });
      if (g.beard > 0.78) hair([[L(w + 2), 49, 1], [L(w * 0.76), 61], [L(9), 62.5], [cx, 60.5], [R(9), 62.5], [R(w * 0.76), 61], [R(w + 2), 49, 1], [R(30), 100], [L(30), 100]]);
      else if (g.beard > 0.6) hair([[L(10), 64], [cx, 61.5], [R(10), 64], [R(8.5), 90], [L(8.5), 90]]);
      else { C.globalAlpha = 0.38; C.fillStyle = b.hair; trace(curve([[L(w + 2), 58], [L(j - 1), 65], [L(6), 63], [R(6), 63], [R(j - 1), 65], [R(w + 2), 58], [R(30), 100], [L(30), 100]], S.round, true)); C.fill(); C.globalAlpha = 1; }
    }
  } });
  soft = 1;
  if (beardy && g.beard > 0.78) {
    const p: P[] = [[L(j + 1.5), 67], [L(ch + 5), chin + 4], [cx, chin + 11], [R(ch + 5), chin + 4], [R(j + 1.5), 67]];
    sh([...p, [R(8), 72], [L(8), 72]], b.hair, { lw: 0, in: () => shade([[cx + 6, 40], [R(50), 40], [R(50), 110], [cx + 3, 110]], b.dark, b.hair) });
    if (!none) ln(p, 2.4 * S.lw, edgeOf(b.hair), 1, false);
    for (const [x, y] of [[-4, 0], [4.5, -1]]) ln([[cx + x, chin + y - 1], [cx + x * 0.5, chin + y + 6]], 1.4, mix(b.hair, b.dark, 0.9));
  }
  // The nose is where it always was: one side of it, and the underneath.
  const ny = b.eyeY + 13 - kid * 4, nw = (2.6 + g.nose * 3.4 - kid) * (S.push ? 1.25 : 1), hook = g.nose > 0.66 ? 2.2 : 0;
  C.fillStyle = mix(b.shade, b.skin, S.cast === "hatch" ? 0.4 : 0.05); trace(curve([[cx + 0.6, b.eyeY + 1, 1], [cx + nw + hook, ny - 2], [cx + nw - 0.6, ny + 1], [cx - 1, ny + 1]], S.round * 0.4, true)); C.fill();
  if (S.cast === "facet") { C.fillStyle = b.lit; trace([[cx + 0.6, b.eyeY + 1], [cx - 1, ny + 1], [cx - nw * 0.9, ny]]); C.fill(); if (S.glass) ln([[cx + 0.9, b.eyeY + 2], [cx + nw + hook, ny - 2], [cx + nw - 0.8, ny + 1], [cx - nw * 0.7, ny + 0.6]], 1.3, INK, 0); }
  else ln([[cx + 0.9, b.eyeY + (none ? 6 : 2)], [cx + nw + hook, ny - 2], [cx + nw - 0.8, ny + 1], [cx - nw * 0.7, ny + 0.6]], none ? 1.3 : 1.8, none || S.line === "own" ? mix(b.shade, b.mark, 0.6) : INK, 0.4);
  mouth(f, b, act.ends, beardy);
  const by = b.eyeY - 7.5 - kid, bw = (2.1 + g.brow * 2 - kid * 0.8 + (girl ? -0.8 : 0.6 * (1 - kid))) * (S.push ? 1.3 : 1.12), bc = mix(b.dark, S.line === "ink" ? INK : b.mark, 0.35);
  for (const d of [-1, 1]) {
    const up = d > 0 ? act.lift : 0, x0 = cx + d * (b.gap - 5.2), xm = cx + d * (b.gap + 1), x1 = cx + d * (b.gap + 6.8), y0 = by + act.brow + up, ym = by - 1 + up, y1 = by + 1.2 - act.brow * 0.4 + up;
    C.fillStyle = bc; trace(curve([[x0, y0 - bw * 0.45], [xm, ym - bw * 0.5], [x1, y1, 1], [xm, ym + bw * 0.5], [x0 + d * 0.4, y0 + bw * 0.55]], S.round * 0.35, true)); C.fill();
  }
  if (old > 0.05) {
    C.globalAlpha = Math.min(1, old * 1.3); const wr = mix(b.shade, b.mark, 0.36);
    for (const d of [-1, 1]) { ln([[cx + d * (b.gap - 4), b.eyeY + 7], [cx + d * (b.gap + 2), b.eyeY + 8.5], [cx + d * (b.gap + 6), b.eyeY + 6.5]], 1.2, wr); ln([[cx + d * 8, ny - 1], [cx + d * 10.5, ny + 2], [cx + d * 11, ny + 6]], 1.3, wr); }
    ln([[cx - 9, 37.5], [cx, 36], [cx + 9, 37.5]], 1.2, wr); C.globalAlpha = 1;
  }
  eyes(f, b, act);
  if (f.scar) { ln([[L(13), 41], [L(10), 51], [L(6.5), 63]], 2.6, mix(b.skin, "#a3202a", 0.62)); for (const k of [0.15, 0.82]) ln([[L(13 - 7 * k) - 2.4, 41 + 22 * k], [L(13 - 7 * k) + 2.4, 40 + 22 * k]], 1.1, b.mark); }
  front(f, b);
  const lady = girl && f.dress !== "cloister" && f.dress !== "stranger", c = f.colour;
  if (lady && f.age < 14) {
    const bx = cx + w * 0.55, y = 22;
    for (const d of [-1, 1]) sh([[bx, y], [bx + d * 9, y - 6], [bx + d * 8, y], [bx + d * 9, y + 6]], mix(c.light, CREAM, 0.45), { lw: 2, r: 0.5 });
    sh([[bx - 2.2, y - 2.6], [bx + 2.2, y - 2.6], [bx + 2.2, y + 2.6], [bx - 2.2, y + 2.6]], CREAM, { lw: 1.6 });
  } else if (lady && cutOf(f).k <= 1) for (const d of [-1, 1]) sh([[cx + d * (w + 2.6), 57, 1], [cx + d * (w + 2.6) + 2.4, 61.5], [cx + d * (w + 2.6), 65], [cx + d * (w + 2.6) - 2.4, 61.5]], GOLD, { lw: 1.4 });
}

function mouth(f: Face, b: B, ends: number[], beardy: boolean) {
  const { cx, kid, girl, g } = b, y = b.eyeY + 19 - kid * 5.5 + (kid > 0.5 ? 0 : 0.6), k = 5.6 + g.mouth * 2.6 - kid * 1.6, red = f.expr === "dead" ? mix(b.shade, "#5a3a44", 0.5) : mix("#a8303a", b.skin, 0.12), lip = girl && kid < 0.2 ? red : b.mark, none = S.line === "none";
  const hole = (p: P[], col = "#7a1620") => { C.fillStyle = col; const q = curve(p, S.round * 0.45, true); trace(q); C.fill(); return q; };
  const rim = (q: [number, number][]) => { if (none) return; trace(q); C.strokeStyle = lip === red ? mix(red, INK, 0.45) : b.mark; C.lineWidth = 1.6; C.lineJoin = "round"; C.stroke(); };
  const calm = (l: number, m: number, r: number) => {
    // Lips only where there is paint on them. Everybody else gets the line.
    if (lip === red) { C.fillStyle = red; trace(curve([[cx - k * 0.85, y + l, 1], [cx - 1.8, y - 1.7 + m * 0.4], [cx, y - 1], [cx + 1.8, y - 1.7 + m * 0.4], [cx + k * 0.85, y + r, 1], [cx, y + 3.2 + m]], S.round * 0.5, true)); C.fill(); ln([[cx - k * 0.85, y + l], [cx, y + 0.4 + m * 0.7], [cx + k * 0.85, y + r]], 1.1, mix(red, INK, 0.6)); }
    else { ln([[cx - k * 0.85, y + l], [cx, y + 0.9 + m], [cx + k * 0.85, y + r]], 2.1, lip); if (kid < 0.5) ln([[cx - 2.6, y + 4.2], [cx + 2.6, y + 4.2]], 1.2, b.shade); }
  };
  switch (f.expr) {
    case "glad": case "love": { const q = hole([[cx - k, y - 1.8, 1], [cx, y - 0.6], [cx + k, y - 1.8, 1], [cx + k * 0.55, y + 3.6], [cx - k * 0.55, y + 3.6]]); C.save(); trace(q); C.clip(); C.fillStyle = "#fff7ea"; C.fillRect(cx - k, y - 3, k * 2, 4); C.restore(); rim(q); break; }
    case "angry": { const q = hole([[cx - k, y + 2.6], [cx - k * 0.6, y - 1.6], [cx + k * 0.6, y - 1.6], [cx + k, y + 2.6]], "#fff7ea"); for (const x of [-2.2, 1.8]) ln([[cx + x, y - 1.2], [cx + x, y + 2.2]], 0.9, b.mark, 1, false); trace(q); C.strokeStyle = b.mark; C.lineWidth = none ? 1.2 : 1.8; C.stroke(); break; }
    case "sly": ln([[cx - k * 0.8, y + 1], [cx + k * 0.3, y + 0.8], [cx + k * 1.1, y - 2.6]], 2.2, lip); break;
    case "grief": ln([[cx - k * 0.9, y + 3], [cx, y - 0.8], [cx + k * 0.9, y + 3]], 2.2, lip); break;
    case "fear": rim(hole([[cx - 3.4, y - 1.4], [cx + 3.4, y - 1.4], [cx + 2.6, y + 4.4], [cx - 2.6, y + 4.4]], "#4d0d14")); break;
    case "ill": ln([[cx - k * 0.8, y + 1.6], [cx - k * 0.3, y], [cx + k * 0.2, y + 1.6], [cx + k * 0.8, y + 0.3]], 1.9, lip); break;
    default: calm(ends[0], ends[0] < 0 || ends[1] < 0 ? 0.6 : 0, ends[1]);
  }
  if (beardy && g.beard > 0.55) sh([[cx - 9.5, y + 0.2, 1], [cx - 4, y - 4.8], [cx, y - 3.2, 1], [cx + 4, y - 4.8], [cx + 9.5, y + 0.2, 1], [cx + 4, y - 1.4], [cx, y - 1.8], [cx - 4, y - 1.4]], mix(b.hair, b.dark, 0.7), { lw: 1.3, r: 0.5 });
}

/** Whites, a coloured iris, a pupil and a glint, the size they are now. */
function eyes(f: Face, b: B, act: ReturnType<typeof acting>) {
  const { cx, eyeY: y, r, gap, girl, kid } = b, col = at(EYES, f.genes.eye), F = S.cast === "facet", rr = Math.min(3.4, S.round);
  for (const d of [-1, 1]) {
    const x = cx + d * gap;
    if (f.expr === "dead") { ln([[x - 4.4, y + 0.3], [x, y + 2.6], [x + 4.4, y + 0.3]], 2, b.mark); continue; }
    const open = r * (f.expr === "fear" ? 1.18 : 0.95), X = (k: number) => x + d * k, inn: P = [X(-r - 1.2), y + 0.9, 1], out: P = [X(r + 1.3), y - 0.3, 1];
    const q = curve([inn, [X(-r * 0.5), y - open], [X(r * 0.55), y - open], out, [X(r * 0.5), y + open * 0.8], [X(-r * 0.5), y + open * 0.82]], rr, true), ly = y - open + act.lid * open * 2, li = ly + act.slant, lo = ly - act.slant * 0.6;
    C.fillStyle = f.expr === "ill" ? "#f3ecd0" : "#fffaf0"; trace(q); C.fill();
    C.save(); trace(q); C.clip();
    const ix = x + act.gx * r * 0.5, iy = y + 0.1 + act.gy * r * 0.35, ir = r * (f.expr === "fear" ? 0.48 : 0.7);
    if (F) { C.fillStyle = col; C.fillRect(ix - ir * 0.92, iy - ir, ir * 1.84, ir * 2); C.fillStyle = INK; C.fillRect(ix - ir * 0.48, iy - ir * 0.52, ir * 0.96, ir * 1.04); C.fillStyle = "#fffaf0"; C.fillRect(ix - ir * 0.7, iy - ir * 0.75, ir * 0.5, ir * 0.5); }
    else { disc(ix, iy, ir, mix(col, INK, 0.45)); disc(ix, iy, ir * 0.8, col); disc(ix, iy, ir * 0.47, INK); disc(ix - ir * 0.36, iy - ir * 0.4, ir * 0.24, "#fffaf0"); }
    C.fillStyle = "rgba(40,16,30,.16)"; C.fillRect(x - r - 2, y - open, r * 2 + 4, open * 0.42);
    // The lid comes down over whatever is there.
    if (act.lid > 0.03) { C.fillStyle = mix(b.skin, b.shade, 0.6); trace([[X(-r - 3), y - open - 2], [X(-r - 3), li], [X(r + 3), lo], [X(r + 3), y - open - 2]]); C.fill(); }
    C.restore();
    const low = Math.min(y + 0.6, Math.max(li, y - open)), high = Math.min(y, Math.max(lo, y - open));
    ln([[X(-r - 1.2), Math.max(low, y + 0.3)], [X(-r * 0.5), low], [X(r * 0.55), high], [X(r + 1.5), Math.max(high, y - 0.7)]], girl ? 2.5 : 2, b.mark, 0.45);
    if (girl && kid < 0.4) ln([[X(r + 0.6), Math.max(high, y - 0.7)], [X(r + 3.4), Math.max(high, y - 0.7) - 2]], 1.7, b.mark, 1);
    if (S.line === "ink") ln([[X(-r * 0.4), y + open * 0.86], [X(r * 0.6), y + open * 0.8]], 0.9, mix(b.shade, b.mark, 0.5));
    if (f.expr === "ill") ln([[x - r, y + open + 1.4], [x, y + open + 2.4], [x + r, y + open + 1.4]], 1.5, mix(b.shade, "#3b4b7a", 0.4));
    if (f.expr === "grief") { C.fillStyle = "#6db3e8"; trace(curve([[X(2), y + open + 0.6, 1], [X(3.8), y + open + 4.6], [X(2), y + open + 7], [X(0.2), y + open + 4.6]], 3, true)); C.fill(); if (S.line === "ink") { C.strokeStyle = INK; C.lineWidth = 0.9; C.stroke(); } }
  }
}

// ---- bodies ----------------------------------------------------------------

type Pose = [number, number, number, number];
/** Where each elbow and hand go: left then right, as offsets from the middle and heights. */
function pose(f: Face): [Pose, Pose] {
  const k = own(31);
  switch (f.expr) {
    case "angry": return [[-46, 116, -27, 128], [46, 116, 27, 128]];
    case "glad": return [[-45, 117, -27, 129], [42, 118, 10, 107]];
    case "sly": return [[-42, 118, -4, 109], [42, 118, 4, 109]];
    case "grief": return [[-41, 119, -8, 118], [40, 112, 9, 92]];
    case "fear": return [[-40, 114, -15, 94], [40, 114, 15, 94]];
    case "love": return [[-41, 116, -5, 101], [41, 116, 6, 104]];
    case "ill": return [[-41, 119, -7, 124], [42, 112, 24, 76]];
    case "dead": return [[-39, 114, 9, 103], [39, 114, -9, 106]];
    default: return k < 0.34 ? [[-41, 119, -4, 124], [41, 119, 5, 126]] : k < 0.67 ? [[-45, 117, -27, 129], [41, 118, 6, 118]] : [[-41, 117, 12, 113], [42, 119, -10, 118]];
  }
}
function arms(f: Face, b: B, cloth: string, dark: string, wide: number) {
  const { cx, girl, skin } = b, k = wide / (girl ? 31 : 43) * (girl ? 0.8 : 1), w = girl ? 6 : 7.5;
  pose(f).forEach(([ex, ey, hx, hy], i) => {
    const d = i ? 1 : -1, sx = cx + d * (wide - 7), sy = f.dress === "royal" ? 101 : 91, X = cx + ex * k, H = cx + hx * (girl ? 0.92 : 1), a = Math.atan2(hy - ey, H - X), nx = -Math.sin(a), ny = Math.cos(a), hw = w * 0.72;
    const fx = H - Math.cos(a) * 4, fy = hy - Math.sin(a) * 4;
    // The hand first, so the cuff sits on it.
    const u = Math.cos(a), v = Math.sin(a), at2 = (p: number, q: number): P => [H + u * p + nx * q, hy + v * p + ny * q];
    sh([at2(-4, -3.4), at2(2.5, -4.2), at2(7, -2.6), at2(7.4, 1.6), at2(3, 4), at2(-4, 3.6)], i ? mix(skin, b.shade, 0.5) : skin, { lw: 1.8 });
    ln([at2(3, -1), at2(7, -0.6)], 1, mix(b.shade, b.mark, 0.5));
const col = i ? dark : cloth, arm = curve([[sx, sy], [X, ey], [fx, fy]], 7, false);
    C.lineJoin = "round"; C.lineCap = "butt";
    if (S.line !== "none") { trace(arm, false); C.strokeStyle = edgeOf(col); C.lineWidth = w * 1.75 + 2.3 * S.lw * 2; C.stroke(); disc(sx, sy, w * 0.875 + 2.3 * S.lw, edgeOf(col)); }
    trace(arm, false); C.strokeStyle = col; C.lineWidth = w * 1.75; C.stroke(); disc(sx, sy, w * 0.875, col); C.lineCap = "round";
    C.fillStyle = col; trace([[sx - d * (w + 3), sy - 3], [sx + d * 1, sy - 5], [sx + d * 1, sy + 7], [sx - d * (w + 3), sy + 9]]); C.fill();
    ln([[fx - nx * hw * 0.95, fy - ny * hw * 0.95], [fx + nx * hw * 0.95, fy + ny * hw * 0.95]], 3, i ? mix(CREAM, INK, 0.2) : CREAM, 1, false);
  });
}
function lower(f: Face, b: B, cloth: string, dark: string, wide: number) {
  const { cx, girl } = b, L = (x: number) => cx - x, R = (x: number) => cx + x, c = f.colour, z = 128, foot = 196 - b.kid * 20;
  C.save(); C.globalAlpha = 0.22; C.fillStyle = INK; C.beginPath(); C.ellipse(cx + 5, foot + 5, wide * 0.95, 6, 0, 0, 7); C.fill(); C.restore();
  const waist = wide - (girl ? 11 : 10), half = () => shade([[cx + 5, 100], [R(80), 100], [R(80), 230], [cx + 5, 230]], dark, cloth);
  if (girl) sh([[L(waist - 1), z - 2, 1], [L(wide + 2), 162], [L(wide + 7), foot + 2], [cx, foot + 6], [R(wide + 7), foot + 2], [R(wide + 2), 162], [R(waist - 1), z - 2, 1]], cloth, { in: () => { half(); for (const x of [-14, -3, 13]) ln([[cx + x * 0.4, z + 12], [cx + x, 170], [cx + x * 1.3, foot + 3]], 1.6, mix(cloth, "#120610", 0.4)); } });
  else {
    for (const d of [-1, 1]) { sh([[cx + d * 3, 150], [cx + d * 20, 150], [cx + d * 17, foot - 10], [cx + d * 4, foot - 10]], mix(dark, INK, d > 0 ? 0.5 : 0.32), { lw: 2.2 }); sh([[cx + d * 3, foot - 18], [cx + d * 18, foot - 18], [cx + d * 19, foot - 4], [cx + d * 24, foot + 3], [cx + d * 3, foot + 3]], d > 0 ? "#38241a" : "#4b3122", { lw: 2.2 }); }
    sh([[L(waist - 1), z - 2, 1], [L(waist + 5), 162, 1], [cx, 166], [R(waist + 5), 162, 1], [R(waist - 1), z - 2, 1]], cloth, { in: half });
  }
  sh([[L(waist), z - 5], [R(waist), z - 5], [R(waist), z + 2], [L(waist), z + 2]], girl ? mix(c.light, CREAM, 0.5) : "#4b3122", { lw: 1.9, r: 0.3 });
  if (!girl) sh([[cx - 4, z - 6], [cx + 4, z - 6], [cx + 4, z + 3], [cx - 4, z + 3]], GOLD, { lw: 1.7, r: 0.3 });
}

// ---- side on ---------------------------------------------------------------

/** The same head turned: as high as it is from the front, and as deep as it is high. */
function side(f: Face, b: B) {
  const { g, kid, old, girl, chin } = b, c = f.colour, act = acting(f, b), y = b.eyeY, top = 25 + kid * 4, n = 2 + g.nose * 4.6 - kid * 1.6, hook = g.nose > 0.66 ? 1.6 : 0, jut = g.jaw * 2.6 - (girl ? 1 : 0), { k, alt } = cutOf(f), back = 71 + g.face * 3, lady = girl;
  const cloth = lady ? mix(c.light, CREAM, f.seed % 2 ? 0.35 : 0.6) : f.dress === "royal" ? mix(c.dark, "#1a0c14", 0.15) : at([c.dark, mix(c.dark, INK, 0.45), mix(c.dark, "#3a1d10", 0.5)], (f.seed * 0.37) % 1), long = isLong(f, b), e = f.expr;
  const open = e === "glad" || e === "love" ? 1.8 : e === "angry" ? 1.5 : e === "fear" ? 2.6 : 0, end = e === "glad" || e === "love" ? -2.2 : e === "sly" ? -2 : e === "angry" ? 1.4 : e === "grief" ? 2.4 : e === "ill" ? 0.8 : act.ends[0], my = y + 17 - kid * 4;
  const hairIn = (x = 58) => () => shade([[x, -5], [110, -5], [110, 110], [x + 4, 110]], b.dark, b.hair);
  if (long && k >= 2) sh(k === 4 ? bumps(63, 52, 22, 32, 12, -Math.PI * 0.75, Math.PI * 1.05, 0.05) : [[52, 22], [back + 3, 32], [back + 8, 58], [back + (alt ? 5 : 10), girl ? (alt ? 76 : 92) : 77, 1], [58, girl ? (alt ? 78 : 93) : 78], [54, 60]], b.hair, { r: k === 4 ? 0.7 : 1, in: hairIn(66) });
  if (girl && k === 1) sh([[68, 34], [76, 28], [86, 31], [88, 41], [80, 48], [70, 46]], b.dark);
  // Shoulders and neck.
  sh([[14, 104, 1], [20, 92], [40, 83], [66, 80], [88, 88], [97, 104, 1]], cloth, { in: () => { shade([[62, 70], [110, 70], [110, 110], [58, 110]], mix(cloth, "#120610", 0.3), cloth); } });
  sh([[42, 68], [41, 82], [46, 90], [66, 88], [70, 80], [67, 58]], b.shade);
  if (f.dress === "royal") { sh([[27, 94], [38, 82], [52, 88], [70, 78], [84, 88], [80, 99], [54, 101], [34, 101]], CREAM); for (const [x, yy] of [[36, 91], [46, 94], [58, 92], [70, 87], [76, 93]]) tail(x, yy); }
  else sh([[37, 80], [52, 87], [70, 76], [73, 83], [54, 96], [36, 88]], girl ? mix(c.light, CREAM, 0.7) : mix(c.light, CREAM, 0.5), { lw: 2 });
  const face: P[] = [
    [58, top - 2], [38, top + 3], [32.5, top + 13], [31 - g.brow * 0.8, y - 5.5], [32.5, y - 1], [30.5 - n * 0.55 - hook, y + 5.5], [30 - n, y + 10 - kid * 3], [29.5 - n * 0.6, y + 12.4 - kid * 3], [32, y + 13 - kid * 3],
    [30.2, my - 1.4 - open * 0.2], [32.6, my, 1], ...(open ? [[33, my + open, 1] as P] : []), [30.8, my + 2 + open], [32.8, my + 4.6 + open * 0.8], [31.4 - jut, chin - 2.5 + open * 0.5], [35 - jut * 0.6, chin + 1.8 + open * 0.5], [44, chin], [56, 69], [62, 58], [68, 40],
  ];
  sh(face, b.skin, { r: 0.55, in: () => {
    shade([[56, 20], [53, 52], [47, 66], [36, chin - 1], [36, 104], [100, 104], [100, 20]], b.shade, b.skin);
    if (e === "glad" || e === "love" || kid > 0.3) { C.globalAlpha = 0.34; C.fillStyle = "#e0503f"; C.beginPath(); C.ellipse(43, y + 11, 4.4, 2.8, -0.2, 0, 7); C.fill(); C.globalAlpha = 1; }
    if (g.freckle > 0.72) for (const [x, yy] of [[39, 8], [42, 10], [44, 7.5]]) disc(x, y + yy, 0.85, mix(b.skin, "#7a3614", 0.5));
  } });
  const beardy = !girl && f.age > 21 && g.beard > 0.42;
  if (beardy && g.beard > 0.6) sh([[31 - jut, my + 4.5], [35, my + 2.6], [41, my - 1], [49, 60], [56, 48], [61, 50], [60, 66], [48, chin + 3], [36 - jut, chin + (g.beard > 0.78 ? 9 : 5)], [30 - jut, chin + 1]], b.hair, { r: 0.8, in: hairIn(50) });
  else if (beardy) { C.save(); C.globalAlpha = 0.34; trace(curve([[31.5 - jut, my + 4], [42, my], [50, 60], [57, 52], [60, 60], [54, 70], [44, chin], [35, chin + 1.4], [31.5 - jut, chin - 2]], 5, true)); C.fillStyle = b.hair; C.fill(); C.restore(); }
  // Mouth, nostril, eye, brow.
  const red = girl && kid < 0.2 && e !== "dead" ? mix("#a8303a", INK, 0.15) : INK;
  if (e === "angry") { C.fillStyle = "#fff7ea"; trace([[32.4, my - 0.4], [38, my + 0.3], [38, my + 1.5], [32.8, my + 1.9]]); C.fill(); }
  else if (open) { C.fillStyle = "#7a1620"; trace([[32.6, my], [38.4, my + end * 0.8], [33, my + open]]); C.fill(); }
  ln([[32.5, my], [35.6, my + 0.5 + open * 0.3], [39.4, my + end]], 2, red); if (open) ln([[33, my + open], [36.6, my + open * 0.9], [39.2, my + end]], 1.4, red);
  if (beardy && g.beard > 0.55) sh([[30, my - 0.6, 1], [32, my - 4.4], [38, my - 3.4], [41, my + 1.4, 1], [35, my - 1]], b.dark, { lw: 1.3, r: 0.5 });
  ln([[33 - n * 0.2, y + 10.6 - kid * 3], [34.6 - n * 0.2, y + 9.4 - kid * 3], [35.4, y + 11.4 - kid * 3]], 1.4, INK);
  const ex = 37, r = b.r, o = r * (e === "fear" ? 1.18 : 0.95);
  if (e === "dead") ln([[34.6, y + 1.4], [38, y + 2.6], [42.2, y + 0.4]], 2, INK);
  else {
    const q = curve([[ex - 2.6, y - o * 0.72], [ex + 1, y - o], [ex + r + 2, y + 0.4, 1], [ex + 1, y + o * 0.8], [ex - 1.8, y + o * 0.72]], 2.6, true), ly = y - o + act.lid * o * 2;
    C.fillStyle = "#fffaf0"; trace(q); C.fill(); C.save(); trace(q); C.clip();
    const col = at(EYES, g.eye), oval = (rx: number, ry: number, cc: string, dx = 0, dy = 0) => { C.beginPath(); C.ellipse(ex - 0.7 + act.gx + dx, y + dy + act.gy, rx, ry, 0, 0, 7); C.fillStyle = cc; C.fill(); };
    oval(r * 0.5, r * 0.72, mix(col, INK, 0.45)); oval(r * 0.4, r * 0.58, col); oval(r * 0.24, r * 0.35, INK); oval(0.7, 0.8, "#fffaf0", -0.5, -1.2);
    if (act.lid > 0.03) { C.fillStyle = mix(b.skin, b.shade, 0.6); trace([[ex - 6, y - 9], [ex - 6, ly + act.slant], [ex + 10, ly - act.slant * 0.4], [ex + 10, y - 9]]); C.fill(); }
    C.restore();
    ln([[ex - 3, Math.max(ly + act.slant, y - o * 0.72)], [ex + 1, Math.max(ly, y - o)], [ex + r + 2.4, y + 0.2]], girl ? 2.5 : 2, INK, 0.5);
    if (girl && kid < 0.4) ln([[ex - 2.8, Math.max(ly + act.slant, y - o * 0.72)], [ex - 5.2, Math.max(ly + act.slant, y - o * 0.72) - 1.6]], 1.6, INK);
    if (e === "grief") { C.fillStyle = "#6db3e8"; trace(curve([[ex, y + 5, 1], [ex + 1.8, y + 9], [ex, y + 11.4], [ex - 1.8, y + 9]], 3, true)); C.fill(); C.strokeStyle = INK; C.lineWidth = 0.9; C.stroke(); }
  }
  const by = y - 7.6 - kid, bw = 2.2 + g.brow * 1.9 - (girl ? 0.8 : -0.4);
  C.fillStyle = mix(b.dark, INK, 0.35); trace(curve([[33, by + act.brow * 0.9 - bw * 0.45], [38.5, by - 1 + act.lift * 0.7 - bw * 0.5], [46, by + 1.4 - act.brow * 0.4 + act.lift * 0.6, 1], [38.5, by - 1 + act.lift * 0.7 + bw * 0.5], [33.2, by + act.brow * 0.9 + bw * 0.55]], 2, true)); C.fill();
  if (old > 0.05) { C.globalAlpha = Math.min(1, old * 1.3); const wr = mix(b.shade, INK, 0.36); ln([[43, y + 3], [46.5, y + 4.6]], 1.2, wr); ln([[43, y], [47, y - 0.6]], 1.2, wr); ln([[37, y + 9], [40.5, y + 12], [41, y + 16]], 1.3, wr); ln([[37, y + 6.4], [41, y + 6.6]], 1.1, wr); C.globalAlpha = 1; }
  if (f.scar) ln([[42, y - 10], [40.5, y + 1], [43, y + 13]], 2.6, mix(b.skin, "#a3202a", 0.62));
  // Hair, with the ear left out of it.
  if (isBald(f, b)) sh([[56, 44], [64, 40], [70, 44], [back, 54], [66, 63], [61, 60]], b.hair, { in: hairIn(64) });
  else {
    const hem: P[] = girl ? [[back - 1, 58], [66, 63], [62, 54], [57, 43], [48, 37], [36.5, 32, 1]] : k >= 3 ? [[back, 58], [66, 62], [62, 50], [57, 42, 1], [35, 42, 1]] : [[back - 1, 56], [66, 62], [61, 58, 1], [58, 45], [50, 37], [35.5, 33, 1]];
    const crownUp: P[] = girl ? (k === 4 && !alt ? bumps(55, 38, 22, 24, 9, -Math.PI * 0.97, 0.35, 0.06) : [[37, top + 1], [44, 16.5], [55, 14], [67, 19], [back + 2, 33], [back + 1, 48]])
      : k === 0 ? [[34.5, top + 3], [39, top - 6], [54, top - 9], [68, 22], [back + 1, 36], [back + 1, 48]] : k === 1 ? [[28, top + 2], [32, top - 11], [46, top - 13], [64, 16], [back + 1, 32], [back + 1, 48]]
      : k === 2 ? [[30, top + 7], [29, top - 7, 1], [40, top - 6], [43, 9, 1], [53, 16], [60, 9, 1], [66, 19], [75, 17, 1], [back + 1, 32], [back + 6, 42, 1], [back + 1, 50]] : alt ? bumps(54, 38, 22, 23, 9, -Math.PI * 0.97, 0.3, 0.07) : [[31, 36], [34, 18], [52, 11], [68, 17], [back + 3, 34], [back + 2, 50]];
    sh([...crownUp, ...hem], b.hair, { r: 0.85, in: () => { hairIn(60)(); if (k < 4) { ln([[40, top], [52, 18], [66, 28]], 1.4, mix(b.hair, b.dark, 0.8)); ln([[45, top + 6], [56, 26], [67, 40]], 1.4, mix(b.hair, b.dark, 0.9)); } } });
  }
  sh([[57, 46], [62, 44.5], [64.5, 50], [62, 57], [58.5, 60], [57, 54]], b.skin, { lw: 2, r: 0.6 });
  ln([[59, 48.5], [62, 48.5], [60.6, 53], [60, 56]], 1.1, mix(b.shade, INK, 0.45));
  if (girl && k === 0) plait(alt ? 68 : 66, 60, 4, 0.6, b.hair, b.dark);
  if (girl && f.age < 14) { for (const d of [-1, 1]) sh([[66, 24], [66 + d * 8, 18], [66 + d * 7, 24], [66 + d * 8, 30]], mix(c.light, CREAM, 0.45), { lw: 2, r: 0.5 }); disc(66, 24, 2.4, CREAM); }
  else if (girl && k <= 1) sh([[60, 60, 1], [62.4, 64], [60, 68], [57.6, 64]], GOLD, { lw: 1.4 });
}

// ---- cut out of plain shapes -------------------------------------------------

function blocks(f: Face, b: B) {
  const { cx, w, g, kid, old, girl, eyeY: y, r, gap, chin, top } = b, c = f.colour, act = acting(f, b), { k, alt } = cutOf(f), L = (x: number) => cx - x, R = (x: number) => cx + x, e = f.expr, W = w;
  const poly = (p: number[][], col: string) => { C.fillStyle = col; trace(p as [number, number][]); C.fill(); }, box = (x: number, yy: number, ww: number, h: number, col: string) => { C.fillStyle = col; C.fillRect(x, yy, ww, h); };
  const wedge = (x: number, yy: number, rad: number, a: number, z: number, col: string) => { C.beginPath(); C.moveTo(x, yy); C.arc(x, yy, rad, a, z); C.closePath(); C.fillStyle = col; C.fill(); }, PI = Math.PI;
  const right = (draw: () => void) => { C.save(); C.beginPath(); C.rect(cx, -5, 80, 120); C.clip(); draw(); C.restore(); };
  const both = (draw: (col: string) => void, col: string, dark: string) => { draw(col); right(() => draw(dark)); };
  // Hair behind: a disc, an arch or two squares.
  if (isLong(f, b)) both((col) => {
    if (girl && k === 1) disc(cx, 13, 11, col); else if (girl && k === 0) for (const d of [-1, 1]) for (let i = 0; i < 4; i++) poly([[cx + d * (W + 4), 52 + i * 9], [cx + d * (W + 4) + 5, 57 + i * 9], [cx + d * (W + 4), 62 + i * 9], [cx + d * (W + 4) - 5, 57 + i * 9]], col);
    else if (girl && k === 4 && !alt) disc(cx, 44, W + 14, col);
    else { C.fillStyle = col; C.beginPath(); C.arc(cx, 36, W + 7, PI, 0); C.lineTo(R(W + 7), girl ? (alt ? 76 : 94) : 76); C.lineTo(L(W + 7), girl ? (alt ? 76 : 94) : 76); C.fill(); }
  }, b.hair, b.dark);
  const lady = girl, cloth = lady ? mix(c.light, CREAM, f.seed % 2 ? 0.35 : 0.6) : f.dress === "royal" ? c.dark : at([c.dark, mix(c.dark, INK, 0.45), mix(c.dark, "#3a1d10", 0.5)], (f.seed * 0.37) % 1), sw = (girl ? 31 : 42) - kid * 9;
  both((col) => { C.fillStyle = col; C.beginPath(); C.ellipse(cx, 104, sw, 24, 0, PI, 0); C.fill(); }, cloth, mix(cloth, "#120610", 0.28));
  const nk = girl ? 6.8 : 9.5 - kid * 2;
  if (f.dress === "royal") both((col) => { C.beginPath(); C.ellipse(cx, 86, sw * 0.76, 13, 0, 0, PI); C.fillStyle = col; C.fill(); poly([[L(sw * 0.76), 86], [R(sw * 0.76), 86], [cx, 74]], col); }, CREAM, mix(CREAM, "#6b5148", 0.24));
  box(L(nk), 66, nk * 2, 14, b.shade); wedge(cx, 79.5, nk + (girl ? 5 : 0), 0, PI, b.shade);
  if (f.dress === "royal") for (const [x, yy] of [[-20, 88], [-10, 93], [10, 93], [20, 88]]) poly([[cx + x, yy - 2], [cx + x + 2, yy + 2.5], [cx + x - 2, yy + 2.5]], INK);
  else if (girl) for (let i = -2; i <= 2; i++) disc(cx + i * 4.6, 90 - i * i * 0.9, 1.9, i > 0 ? mix(GOLD, INK, 0.2) : GOLD);
  else for (const d of [-1, 1]) poly([[cx + d * nk, 77], [cx + d * (nk + 8), 82], [cx + d, 93]], mix(c.light, CREAM, d > 0 ? 0.25 : 0.55));
  for (const d of [-1, 1]) wedge(cx + d * (W - 0.5), 52, 4.2 + g.ear * 2.6, d > 0 ? -PI / 2 : PI / 2, d > 0 ? PI / 2 : PI * 1.5, d > 0 ? b.shade : b.skin);
  // A face is a square, a shield or a bowl, by the jaw.
  const kind = girl ? (g.jaw < 0.5 ? 1 : 2) : g.jaw > 0.55 ? 0 : g.jaw > 0.25 ? 2 : 1;
  const mask = () => { C.beginPath(); C.moveTo(L(W), top); C.lineTo(R(W), top); if (kind === 0) { C.lineTo(R(W), chin - 10); C.arcTo(R(W), chin, R(W - 10), chin, 9); C.lineTo(L(W - 10), chin); C.arcTo(L(W), chin, L(W), chin - 10, 9); } else if (kind === 1) { C.lineTo(R(W), 58); C.lineTo(R(6), chin); C.lineTo(L(6), chin); C.lineTo(L(W), 58); } else { C.lineTo(R(W), chin - W); C.arc(cx, chin - W, W, 0, PI); } C.closePath(); };
  C.fillStyle = b.skin; mask(); C.fill();
  C.save(); mask(); C.clip();
  box(cx, 0, 60, 110, b.shade);
  if (e === "glad" || e === "love" || kid > 0.3) for (const d of [-1, 1]) disc(cx + d * (gap + 4), y + 10, 3.4, mix(d > 0 ? b.shade : b.skin, "#e0503f", 0.34));
  if (g.freckle > 0.72) for (const [x, yy] of [[-13, 9], [-9, 10], [9, 10], [13, 9]]) disc(cx + x, y + yy, 0.9, mix(b.skin, "#7a3614", 0.5));
  const beardy = !girl && f.age > 21 && g.beard > 0.42, my = y + 19 - kid * 5.5;
  if (beardy) both((col) => { if (g.beard > 0.78) { box(L(40), my - 7, 80, 60, col); } else if (g.beard > 0.6) box(L(9), my - 6, 18, 40, col); else { C.globalAlpha = 0.35; box(L(40), my - 6, 80, 60, col); C.globalAlpha = 1; } }, b.hair, b.dark);
  C.restore();
  if (beardy && g.beard > 0.78) both((col) => wedge(cx, chin - 1, W * 0.62, 0, PI, col), b.hair, b.dark);
  // Nose: a triangle or a quarter of a disc.
  const nw = 3.4 + g.nose * 3.6 - kid, ny = y + 13 - kid * 4, nose = mix(b.shade, "#4a1e1a", 0.3);
  if (g.nose > 0.55) { poly([[cx, y + 1], [cx + nw, ny], [cx, ny]], nose); } else wedge(cx, ny - nw * 0.9, nw, 0, PI / 2 + 0.01, nose), box(cx, y + 2, 1.5, 8 - kid * 3, nose);
  // Eyes: whites, a disc, a dot.
  for (const d of [-1, 1]) {
    const x = cx + d * gap, rr = r + 0.6;
    if (e === "dead") { box(x - 4.6, y + 0.6, 9.2, 1.9, b.mark); continue; }
    const lid = act.lid + 0.16 * (e === "fear" ? 0 : 1);
    C.save(); C.beginPath(); C.ellipse(x, y, rr * 1.12, e === "fear" ? rr * 1.05 : rr * 0.95, 0, 0, 7); C.clip();
    box(x - 9, y - 9, 18, 18, "#fffaf0"); disc(x + act.gx * 2, y + 0.3, rr * (e === "fear" ? 0.46 : 0.66), at(EYES, g.eye)); disc(x + act.gx * 2, y + 0.3, rr * 0.33, INK); disc(x - 1.3, y - 1, 0.8, "#fffaf0");
    const ly = y - rr + lid * rr * 2; poly([[x - d * 9, y - 10], [x - d * 9, ly + act.slant * 1.3], [x + d * 9, ly - act.slant], [x + d * 9, y - 10]], mix(d > 0 ? b.shade : b.skin, b.mark, girl ? 0.7 : 0.45));
    C.restore();
    if (girl && kid < 0.4) poly([[x + d * (rr - 0.6), y - 2.6], [x + d * (rr + 3.6), y - 4.4], [x + d * (rr + 0.8), y + 0.4]], b.mark);
    if (e === "grief") { const ty = y + rr + 5; wedge(x, ty, 2, 0, PI, "#6db3e8"); poly([[x - 2, ty], [x + 2, ty], [x, ty - 4.6]], "#6db3e8"); }
    if (e === "ill") wedge(x, y + rr + 0.4, 3.4, 0, PI, mix(b.shade, "#3b4b7a", 0.3));
  }
  const bw = 2.2 + g.brow * 1.9 - (girl ? 0.7 : 0), by = y - 8.2 - kid;
  for (const d of [-1, 1]) { const up = d > 0 ? act.lift : 0; poly([[cx + d * (gap - 5), by + act.brow + up - bw / 2], [cx + d * (gap + 6), by - act.brow * 0.35 + up - bw / 2], [cx + d * (gap + 6), by - act.brow * 0.35 + up + bw / 2], [cx + d * (gap - 5), by + act.brow + up + bw / 2]], mix(b.dark, b.mark, 0.3)); }
  const mk = 5 + g.mouth * 2.4 - kid * 1.4, lip = girl && kid < 0.2 && e !== "dead" ? "#a8303a" : b.mark;
  if (e === "glad" || e === "love") { wedge(cx, my - 1.4, mk, 0, PI, "#7a1620"); box(cx - mk * 0.82, my - 1.4, mk * 1.64, 1.9, "#fff7ea"); }
  else if (e === "angry") { wedge(cx, my + 3, mk, PI, 0, b.mark); box(cx - mk * 0.62, my + 0.6, mk * 1.24, 2.4, "#fff7ea"); }
  else if (e === "fear") disc(cx, my + 1, 3.2, "#4d0d14");
  else if (e === "grief") { wedge(cx, my + 3.4, mk * 0.8, PI, 0, lip); wedge(cx, my + 4, mk * 0.62, PI, 0, beardy ? b.hair : b.skin); right(() => wedge(cx, my + 4, mk * 0.62, PI, 0, beardy ? b.dark : b.shade)); }
  else if (e === "sly") poly([[cx - mk * 0.8, my + 0.4], [cx + mk * 1.1, my - 2.6], [cx + mk * 0.9, my + 0.6], [cx - mk * 0.7, my + 2.4]], lip);
  else if (lip === "#a8303a" || act.ends[0] < 0) wedge(cx, my - 0.6, mk * 0.62, 0.14, PI - 0.14, lip === b.mark ? mix(b.mark, b.shade, 0.2) : lip); else poly([[cx - mk * 0.8, my + act.ends[0]], [cx + mk * 0.8, my + act.ends[1]], [cx + mk * 0.8, my + 2 + act.ends[1]], [cx - mk * 0.8, my + 2 + act.ends[0]]], lip);
  if (beardy && g.beard > 0.55) for (const d of [-1, 1]) poly([[cx, my - 5], [cx + d * 9, my - 0.4], [cx, my - 1.4]], mix(b.hair, b.dark, d > 0 ? 1 : 0.55));
  if (old > 0.25) { const wr = mix(b.shade, b.mark, 0.3); for (const d of [-1, 1]) { box(cx + d * gap - 4, y + r + 2.6, 8, 1, wr); poly([[cx + d * 8.4, ny], [cx + d * 11.6, ny + 6], [cx + d * 10.4, ny + 6]], wr); } }
  if (f.scar) poly([[L(14.5), y - 10], [L(12), y - 10], [L(6), y + 13]], mix(b.skin, "#a3202a", 0.62));
  // Hair in front: half a disc, a slab, a saw or a row of balls.
  if (isBald(f, b)) { for (const d of [-1, 1]) wedge(cx + d * W, 45, 7, d > 0 ? -PI / 2 : PI / 2, d > 0 ? PI / 2 : PI * 1.5, d > 0 ? b.dark : b.hair); both((col) => { C.beginPath(); C.ellipse(cx, top + 0.3, W, 9, 0, PI, 0); C.fillStyle = col; C.fill(); }, b.skin, b.shade); return; }
  both((col) => {
    const dome = (h: number, o = 1.5) => { C.beginPath(); C.ellipse(cx, 31, W + o, h, 0, PI, 0); C.fillStyle = col; C.fill(); };
    if (girl) {
      if (k <= 1) { dome(17); poly([[L(W + 1.5), 30.5], [cx, 30.5], [L(W + 1.5), 47]], col); poly([[R(W + 1.5), 30.5], [cx, 30.5], [R(W + 1.5), 47]], col); }
      else if (k === 2) { dome(18, 3); poly([[L(W + 3), 30.5], [R(8), 30.5], [L(W + 3), 46]], col); poly([[R(W + 3), 30.5], [R(8), 30.5], [R(W + 3), 46]], col); }
      else if (k === 4 && !alt) for (let i = 0; i <= 6; i++) disc(cx + (i - 3) * (W / 2.7), 32 - Math.sin((i / 6) * PI) * 12, 8, col);
      else { dome(19, 5); for (let i = -2; i < 2; i++) wedge(cx + (i + 0.5) * (W / 2) * 1.14, 30.5, W / 3.4, 0, PI, col); }
    } else if (k === 0) { box(L(W + 1), 17, (W + 1) * 2, 16, col); if (alt) for (const d of [-1, 1]) box(cx + d * (W - 1.5) - 2.5, 30, 5, 12, col); }
    else if (k === 1) { poly([[L(W + 1), 34], [L(W + 1), 21], [R(W + 1), 11], [R(W + 1), 34]], col); poly([[L(W + 1), 33], [L(W - 4), 33], [L(W + 1), 44]], col); poly([[R(W + 1), 33], [R(W - 4), 33], [R(W + 1), 44]], col); }
    else if (k === 2) { box(L(W + 1), 24, (W + 1) * 2, 9, col); for (let i = 0; i < 4; i++) { const x = L(W + 1) + (i * (W + 1)) / 2; poly([[x, 24.5], [x + (W + 1) / 4, 11], [x + (W + 1) / 2, 24.5]], col); } }
    else if (alt) for (let i = 0; i <= 5; i++) disc(cx + (i - 2.5) * (W / 2.35), 30 - Math.sin((i / 5) * PI) * 9, 8, col);
    else { dome(20, 4); box(L(W + 4), 30.5, (W + 4) * 2, 8, col); for (const d of [-1, 1]) box(cx + d * (W + 1.5) - 2.5, 36, 5, 11, col); }
  }, b.hair, b.dark);
  if (girl && f.age < 14) { const x = cx + W * 0.55; for (const d of [-1, 1]) poly([[x, 21], [x + d * 8, 15], [x + d * 8, 27]], mix(c.light, CREAM, d > 0 ? 0.3 : 0.6)); disc(x, 21, 2.3, CREAM); }
  else if (girl && k <= 1) for (const d of [-1, 1]) disc(cx + d * (W + 3), 62, 2.3, d > 0 ? mix(GOLD, INK, 0.2) : GOLD);
}

/** The colour of the light for each feeling, and how much of it there is. */
const MOOD: Record<Face["expr"], [string, number]> = { calm: ["#fff0c0", 0.75], glad: ["#ffd34d", 1.25], angry: ["#ff4a2e", 1], sly: ["#58d98a", 0.6], grief: ["#4d8dff", 0.55], fear: ["#d9f2ff", 1.15], love: ["#ff7fae", 1.05], ill: ["#b9c94a", 0.6], dead: ["#6b7080", 0.08] };
/** Something to draw on beside the picture, the same few used over and over. One portrait is never on more than four. */
const spare: Ctx[] = []; let next = 0;
const canvasLike = (): Ctx => { const m = C.canvas, i = next++ % 4, x = (spare[i] ??= document.createElement("canvas").getContext("2d")!), k = x.canvas; if (k.width !== m.width || k.height !== m.height) { k.width = m.width; k.height = m.height; } else x.reset(); x.setTransform(C.getTransform()); return x; };

/** The sun, seen through the window and round the edges of whoever is in the way of it. */
function sun(f: Face, k: number, after: boolean) {
  const feel = S.glass!.light!.mood ? MOOD[f.expr] : S.glass!.light!.keep ? (["#fff0c4", hour(LIGHT.x)[1] * 0.95] as [string, number]) : S.glass!.light!.day ? hour(LIGHT.x) : (["#ffe9a8", 1] as [string, number]), p = k * feel[1], [x, y] = S.glass!.light!.orb ? orbAt() : [50 - LIGHT.x * -14, 40 - LIGHT.y * -12], hex = (a: number) => feel[0] + Math.round(Math.max(0, Math.min(1, a)) * 255).toString(16).padStart(2, "0");
  C.save();
  if (!after) {
    C.globalCompositeOperation = "multiply"; const d = C.createRadialGradient(x, y, 18, x, y, 84), a = 0.62 - 0.12 * p; d.addColorStop(0, "#ffffff"); d.addColorStop(1, mix("#ffffff", "#160a30", a)); C.fillStyle = d; C.fillRect(0, 0, 100, 100);
    C.globalCompositeOperation = "color-dodge"; const g = C.createRadialGradient(x, y, 0, x, y, 66), dim = mix(feel[0], "#000000", 0.42), dh = (a: number) => dim + hex(a).slice(-2); g.addColorStop(0, dh(p)); g.addColorStop(0.5, dh(p * 0.8)); g.addColorStop(1, dh(0)); C.fillStyle = g; C.fillRect(0, 0, 100, 100);
    C.globalCompositeOperation = "screen"; const h = C.createRadialGradient(x, y, 0, x, y, 40); h.addColorStop(0, hex(p)); h.addColorStop(0.55, hex(p * 0.55)); h.addColorStop(1, hex(0)); C.fillStyle = h; C.fillRect(0, 0, 100, 100);
    C.globalCompositeOperation = "color-dodge";
    // Rays, through whatever gaps there are.
    for (let i = 0; i < 18; i++) { const a = (i / 18) * Math.PI * 2 + LIGHT.x * 0.35, w = 0.035 + rnd(i, 7) * 0.07; C.globalAlpha = Math.min(1, p) * (0.12 + rnd(i, 3) * 0.24); const e = C.createRadialGradient(x, y, 20, x, y, 88); e.addColorStop(0, hex(1)); e.addColorStop(1, hex(0)); C.fillStyle = e; C.beginPath(); C.moveTo(x, y); C.lineTo(x + Math.cos(a - w) * 120, y + Math.sin(a - w) * 120); C.lineTo(x + Math.cos(a + w) * 120, y + Math.sin(a + w) * 120); C.fill(); }
  } else {
    // It bleeds over the lead and round the hair, and leaves the face in the shade of it.
    C.globalCompositeOperation = "screen"; const g = C.createRadialGradient(x, y + 3, 19, x, y + 3, 50); g.addColorStop(0, hex(0)); g.addColorStop(0.24, hex(p * 0.24)); g.addColorStop(1, hex(0)); C.fillStyle = g; C.fillRect(0, 0, 100, 100);
    if (S.glass!.light!.mood && f.expr !== "calm") { C.globalCompositeOperation = "soft-light"; C.globalAlpha = 0.34; C.fillStyle = f.expr === "dead" ? "#101420" : feel[0]; C.fillRect(0, 0, 100, 100); if (f.expr === "dead" || f.expr === "grief") { C.globalCompositeOperation = "multiply"; C.globalAlpha = f.expr === "dead" ? 0.45 : 0.2; C.fillStyle = "#3a4468"; C.fillRect(0, 0, 100, 100); } }
  }
  C.restore();
}
/** Shafts across the room, with dust in them, and the room a little darker for it. */
function shafts(f: Face, k: number) {
  const a = Math.atan2(-LIGHT.y, -LIGHT.x), u = Math.cos(a), v = Math.sin(a), nx = -v, ny = u, beam = (o: number, w: number, col: string, al: number) => {
    const g = C.createLinearGradient(50 - u * 75, 50 - v * 75, 50 + u * 75, 50 + v * 75), p = (s: number, t: number): [number, number] => [50 + u * s + nx * t, 50 + v * s + ny * t]; g.addColorStop(0, col); g.addColorStop(1, col + "50");
    C.globalAlpha = al; C.fillStyle = g; trace([p(-90, o - w * 0.36), p(-90, o + w * 0.36), p(90, o + w * 0.68), p(90, o - w * 0.68)]); C.fill();
  };
  C.save();
  C.globalCompositeOperation = "multiply"; C.globalAlpha = 0.42 * k; C.fillStyle = "#3a3270"; C.fillRect(0, 0, 100, 100);
  const set: [number, number, string][] = [[-31, 13, "#9c7a30"], [-8, 22, "#85755a"], [15, 8, mix(f.colour.light, "#000000", 0.45)], [31, 14, "#96702c"]];
  // Light through glass makes the colour stronger and leaves the lead black.
  C.globalCompositeOperation = "color-dodge"; for (const [o, w, col] of set) beam(o, w, col, 0.95 * k);
  C.globalCompositeOperation = "screen"; for (const [o, w, col] of set) beam(o, w, col, 0.09 * k);
  C.globalAlpha = 0.75 * k; C.fillStyle = "#fffbe6"; for (let i = 0; i < 16; i++) { const s = rnd(i, f.seed) * 120 - 60, [o, w] = set[i % 4], t = o + (rnd(i, 5) - 0.5) * w; C.beginPath(); C.arc(50 + u * s + nx * t, 50 + v * s + ny * t, 0.35 + rnd(i, 8) * 0.55, 0, 7); C.fill(); }
  C.restore();
}
/** The window's own colours, thrown on whoever is standing in front of it. */
function thrown(f: Face, figure: Ctx, k: number) {
  const x = canvasLike(), keep = C, cols = [GOLD, f.colour.light, "#ff7f92", "#fff1c4", f.colour.main], sx = -LIGHT.x * 9, sk = 0.42 * Math.sign(-LIGHT.x || 1) * Math.min(1, Math.abs(LIGHT.x) * 1.5);
  C = x;
  for (let j = 0; j < 7; j++) for (let i = -3; i < 9; i++) { const y = 14 + j * 13.5 + LIGHT.y * -4, X = i * 13 + sx + (y - 14) * sk; if (rnd(i + 4, j * 3 + 1) < 0.42) continue; const c0 = cols[Math.floor(rnd(i + 9, j) * cols.length)], g = 0.9; x.fillStyle = c0; trace([[X + g, y + g], [X + 13 - g, y + g], [X + 13 - g + 13.5 * sk, y + 13.5 - g], [X + g + 13.5 * sk, y + 13.5 - g]]); x.fill(); }
  C = keep;
  x.globalCompositeOperation = "destination-in"; const t = x.getTransform(); x.setTransform(1, 0, 0, 1, 0, 0); x.drawImage(figure.canvas, 0, 0); x.setTransform(t);
  const fade = x.createLinearGradient(20 , 10, 84, 90); fade.addColorStop(0, "rgba(0,0,0,.15)"); fade.addColorStop(0.45, "rgba(0,0,0,1)"); fade.addColorStop(1, "rgba(0,0,0,1)"); x.fillStyle = fade; x.fillRect(-20, -20, 140, 140);
  C.save(); C.setTransform(1, 0, 0, 1, 0, 0); C.globalCompositeOperation = "overlay"; C.globalAlpha = 0.5 * k; C.drawImage(x.canvas, 0, 0); C.globalCompositeOperation = "screen"; C.globalAlpha = 0.17 * k; C.drawImage(x.canvas, 0, 0); C.restore();
}

/** Light catching the edge of whoever is in the way of it. The offsets are where it comes from, and nowhere is all round. */
function rim(figure: Ctx, from: [number, number][], col: string, wide: number, k: number) {
  const z = zoom();
  for (const [dx, dy] of from) for (const [w, a, blur] of [[wide * 2.6, 0.4, wide * 0.9], [wide, 0.95, 0]]) {
    const x = canvasLike(); x.setTransform(1, 0, 0, 1, 0, 0); x.drawImage(figure.canvas, 0, 0); x.globalCompositeOperation = "destination-out";
    if (dx || dy) x.drawImage(figure.canvas, -dx * w * z, -dy * w * z); else { const s = 1 - w / 40; x.setTransform(C.getTransform()); x.translate(50 * (1 - s), 66 * (1 - s)); x.scale(s, s); const o = C.getTransform().inverse(); x.transform(o.a, o.b, o.c, o.d, o.e, o.f); x.drawImage(figure.canvas, 0, 0); x.setTransform(1, 0, 0, 1, 0, 0); } x.globalCompositeOperation = "source-in"; x.fillStyle = col; x.fillRect(0, 0, x.canvas.width, x.canvas.height);
    C.save(); C.setTransform(1, 0, 0, 1, 0, 0); C.globalCompositeOperation = blur ? "screen" : "source-over"; if (blur) C.filter = `blur(${blur * z}px)`; C.globalAlpha = Math.min(1, a * k); C.drawImage(x.canvas, 0, 0); C.restore();
  }
}
/** The side of them that the light does not reach. */
function dusk(figure: Ctx, x0: number, y0: number, x1: number, y1: number, col: string, k: number) {
  const x = canvasLike(); x.setTransform(1, 0, 0, 1, 0, 0); x.drawImage(figure.canvas, 0, 0); x.globalCompositeOperation = "source-in"; x.setTransform(C.getTransform()); const l = x.createLinearGradient(x0, y0, x1, y1); l.addColorStop(0, "#ffffff"); l.addColorStop(1, col); x.fillStyle = l; x.fillRect(-40, -40, 180, 180);
  C.save(); C.setTransform(1, 0, 0, 1, 0, 0); C.globalCompositeOperation = "multiply"; C.globalAlpha = k; C.drawImage(x.canvas, 0, 0); C.restore();
}
const fill = (op: GlobalCompositeOperation, a: number, style: string | CanvasGradient) => { C.save(); C.globalCompositeOperation = op; C.globalAlpha = Math.min(1, a); C.fillStyle = style; C.fillRect(-1, -1, 102, 102); C.restore(); };
const pool = (x: number, y: number, r0: number, r1: number, stops: [number, string][]) => { const g = C.createRadialGradient(x, y, r0, x, y, r1); for (const [o, col] of stops) g.addColorStop(o, col); return g; };
/** Up one side of the window and down the other. */
const orbAt = (): [number, number] => { const a = LIGHT.x * 1.75; return [50 + Math.sin(a) * 38, 46 - Math.cos(a) * 38]; };
function orb() {
  const [x, y] = orbAt(), low = Math.abs(LIGHT.x), col = mix("#ffcf3d", hour(LIGHT.x)[0], Math.min(1, low * 1.6));
  C.save(); C.lineJoin = "round"; const l = C.createRadialGradient(x, y, 0, x, y, 7); l.addColorStop(0, "#fffef2"); l.addColorStop(0.55, mix(col, "#ffffff", 0.4 - low * 0.25)); l.addColorStop(1, col);
  C.strokeStyle = S.glass?.lead ?? INK; C.lineWidth = 1.2; C.fillStyle = mix(col, "#ffffff", 0.2); for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2 + LIGHT.x, r = i % 2 ? 9.6 : 11.4; trace([[x + Math.cos(a - 0.24) * 5.6, y + Math.sin(a - 0.24) * 5.6], [x + Math.cos(a) * r, y + Math.sin(a) * r], [x + Math.cos(a + 0.24) * 5.6, y + Math.sin(a + 0.24) * 5.6]]); C.stroke(); C.fill(); }
  C.beginPath(); C.arc(x, y, 5.8, 0, 7); C.fillStyle = l; C.fill(); C.strokeStyle = S.glass?.lead ?? INK; C.lineWidth = 1.5; C.stroke(); C.restore();
  fill("screen", 0.5, pool(x, y, 5, 26, [[0, rgba(col, 0.75)], [1, rgba(col, 0)]]));
}
/** The hour on the ring and nowhere else. */
function ringHour(royal: boolean) {
  // A monarch's ring is still gold underneath, whatever the time.
  const [col] = hour(LIGHT.x), low = Math.min(1, Math.abs(LIGHT.x) * 1.5) * (royal ? 0.42 : 1);
  C.save(); C.beginPath(); C.arc(50, 45, 36, 0, 7); C.arc(50, 45, 29.6, 0, 7, true); C.clip("evenodd"); C.globalCompositeOperation = "color"; C.globalAlpha = low; C.fillStyle = col; C.fillRect(0, 0, 100, 100); C.globalCompositeOperation = "multiply"; C.globalAlpha = low * 0.75; C.fillRect(0, 0, 100, 100); C.restore();
  C.save(); C.globalCompositeOperation = "screen"; C.filter = `blur(${2.2 * zoom()}px)`; C.strokeStyle = rgba(col, 0.55 * low); C.lineWidth = 5; C.beginPath(); C.arc(50, 45, 33, 0, 7); C.stroke(); C.restore();
}
/** What the sun is like at each hour, from one side of the sky to the other. */
const hour = (x: number): [string, number] => { const s = ["#ff86b4", "#ffb27a", "#ffe08c", "#fff7df", "#ffe08c", "#ff9a48", "#ff4b3a"], v = Math.max(0, Math.min(5.999, ((x + 1) / 2) * 6)), i = Math.floor(v); return [mix(s[i], s[i + 1], v - i), 0.72 + 0.4 * (1 - Math.abs(x))]; };

/** Night, and the moon wherever the light is. */
function moon(k: number) {
  fill("multiply", 0.8 * k, "#6674bb"); fill("multiply", 0.75 * k, pool(50 + LIGHT.x * 40, 44 + LIGHT.y * 40, 6, 100, [[0, "#ffffff"], [1, "#39406e"]]));
  const dx = Math.max(-34, Math.min(34, LIGHT.x * 46)), x = 50 + dx, y = 40 + LIGHT.y * 26 + Math.max(0, Math.abs(dx) - 28) * 1.3;
  fill("screen", 0.85 * k, pool(x, y, 0, 44, [[0, "#cfe0ffcc"], [0.25, "#9db8ff66"], [1, "#9db8ff00"]]));
  C.save(); C.fillStyle = "#f4f7ff"; C.beginPath(); C.arc(x, y, 7.4, 0, 7); C.fill(); C.strokeStyle = INK; C.lineWidth = 1.5; C.stroke(); C.clip(); C.fillStyle = "#b9c8ee"; C.beginPath(); C.arc(x + 4.4, y - 2.6, 6.4, 0, 7); C.fill(); C.restore();
  C.save(); C.fillStyle = "#eef4ff"; for (let i = 0; i < 15; i++) { const a = rnd(i, 21) * 100, b = rnd(i, 22) * 78, r = 0.55 + rnd(i, 23) * 1.25; if (Math.hypot(a - x, b - y) < 13) continue; C.globalAlpha = 0.55 + 0.45 * Math.sin(LIGHT.t * 1.7 + i * 2.1); trace([[a, b - r * 1.7], [a + r * 0.4, b - r * 0.4], [a + r * 1.7, b], [a + r * 0.4, b + r * 0.4], [a, b + r * 1.7], [a - r * 0.4, b + r * 0.4], [a - r * 1.7, b], [a - r * 0.4, b - r * 0.4]]); C.fill(); } C.restore();
}
/** Two or three candles along the sill, and a dark room above them. */
function candles(f: Face, k: number) {
  const set: [number, number][] = f.pattern % 2 ? [[9, 74], [20, 84], [90, 78]] : [[10, 79], [80, 85], [91, 73]], fl = (i: number) => 1 + 0.07 * Math.sin(LIGHT.t * 7.3 + i * 2) + 0.05 * Math.sin(LIGHT.t * 12.7 + i * 5);
  fill("multiply", 0.76 * k, (() => { const l = C.createLinearGradient(0, 0, 0, 100); l.addColorStop(0, "#2b2150"); l.addColorStop(0.5, "#6f558c"); l.addColorStop(1, "#ffe3c0"); return l; })());
  set.forEach(([x, y], i) => { const r = 46 * fl(i); fill("color-dodge", 0.95 * k, pool(x, y - 5, 0, r, [[0, "#a86a22"], [0.4, "#6a3d10aa"], [1, "#6a3d1000"]])); fill("screen", 0.5 * k, pool(x, y - 5, 0, r * 0.5, [[0, "#ffb347"], [1, "#ffb34700"]])); });
  fill("color-dodge", 0.62 * k * fl(9), pool(50, 112, 0, 74, [[0, "#9a5c22"], [0.6, "#5c3512aa"], [1, "#5c351200"]]));
  const lean = -LIGHT.x * 1.4;
  set.forEach(([x, y], i) => {
    const h = 9.5 * fl(i), sway = lean * 0.5 + Math.sin(LIGHT.t * 3 + i * 3) * 0.35; C.save(); C.lineJoin = "round"; C.strokeStyle = INK; C.lineWidth = 1.5;
    trace([[x - 3.2, y], [x + 3.2, y], [x + 3.2, 104], [x - 3.2, 104]]); C.fillStyle = "#f3dfb4"; C.fill(); C.stroke(); C.fillStyle = "#d9a860"; C.fillRect(x + 0.8, y + 0.8, 1.6, 40);
    const flame = (s: number, col: string, edge: boolean) => { const q = curve([[x + sway * 2.4 * s, y - 0.8 - h * s, 1], [x + 3 * s + sway, y - 0.8 - h * 0.36 * s], [x, y - 0.8, 1], [x - 3 * s + sway, y - 0.8 - h * 0.36 * s]], 5, true); trace(q); C.fillStyle = col; C.fill(); if (edge) C.stroke(); }; flame(1, "#ff9a2e", true); flame(0.62, "#fff0a8", false); C.restore();
  });
}
/** Sun off a river, thrown up on the glass: a net that never sits still. */
function ripple(k: number) {
  const n = 7, step = 100 / (n - 2), z = zoom(), p = (i: number, j: number): [number, number] => { const a = rnd(i, j) * 6.3, b = rnd(j + 9, i) * 6.3; return [(i - 1 + (j % 2 ? 0.45 : 0)) * step + Math.cos(a + LIGHT.t * 0.8) * step * 0.27 - LIGHT.x * 9, (j - 1) * step * 0.8 + Math.sin(b + LIGHT.t * 0.7) * step * 0.24 - LIGHT.y * 9]; };
  // What is left between rounded cells, which is how water does it: thin where two meet and thick where three do.
  const x = canvasLike(), keep = C; x.fillStyle = "#ffffff"; x.fillRect(-2, -2, 104, 104); x.globalCompositeOperation = "destination-out"; x.filter = `blur(${0.55 * z}px)`; C = x;
  for (let j = 0; j <= n + 1; j++) for (let i = 0; i <= n; i++) { const q = [p(i, j), p(i + 1, j), p(i + 1, j + 1), p(i, j + 1)], cx = q.reduce((v, w) => v + w[0], 0) / 4, cy = q.reduce((v, w) => v + w[1], 0) / 4, s = 0.93; trace(curve(q.map(([a, b]) => [cx + (a - cx) * s, cy + (b - cy) * s] as P), 5.5, true)); x.fill(); }
  C = keep; x.filter = "none"; x.globalCompositeOperation = "source-in"; const l = x.createRadialGradient(50 + LIGHT.x * 50, 46 + LIGHT.y * 46, 6, 50, 46, 96); l.addColorStop(0, "#a39a6c"); l.addColorStop(0.5, "#7d7a62"); l.addColorStop(1, "#4a5570"); x.fillStyle = l; x.fillRect(-2, -2, 104, 104);
  C.save(); C.setTransform(1, 0, 0, 1, 0, 0); C.globalCompositeOperation = "color-dodge"; C.globalAlpha = Math.min(1, 0.45 * k); C.filter = `blur(${1.6 * z}px)`; C.drawImage(x.canvas, 0, 0); C.filter = "none"; C.globalAlpha = Math.min(1, 0.8 * k); C.drawImage(x.canvas, 0, 0); C.globalCompositeOperation = "screen"; C.globalAlpha = 0.16 * k; C.drawImage(x.canvas, 0, 0); C.restore();
}
/** The ring is the lamp. It is brightest on the side the light is. */
function ring(f: Face, k: number, after: boolean) {
  const col = f.dress === "royal" ? "#ffd04a" : mix(f.colour.light, "#ffffff", 0.35), x = 50, y = 45, h = (a: number, cc = col) => cc + Math.round(Math.min(1, a) * 255).toString(16).padStart(2, "0"), hot = mix(col, "#ffffff", 0.45);
  if (!after) {
    fill("multiply", 0.8 * k, pool(x, y, 34, 88, [[0, "#ffffff"], [0.3, "#8d86b8"], [1, "#2c2556"]])); fill("multiply", 0.7 * k, pool(x, y, 0, 31, [[0, "#3b3268"], [0.8, "#6a62a0"], [1, "#ffffff"]]));
    fill("color-dodge", 0.95 * k, pool(x, y, 20, 46, [[0, "#00000000"], [0.38, h(0.5, mix(col, "#000000", 0.45))], [0.5, h(1, mix(col, "#000000", 0.35))], [0.62, h(0.5, mix(col, "#000000", 0.45))], [1, "#00000000"]]));
    C.save(); C.globalCompositeOperation = "screen"; C.filter = `blur(${1.6 * zoom()}px)`; C.strokeStyle = h(0.75); C.lineWidth = 5; C.beginPath(); C.arc(x, y, 32.6, 0, 7); C.stroke(); C.restore();
    const a = Math.atan2(LIGHT.y, LIGHT.x), gx = x + Math.cos(a) * 32.6, gy = y + Math.sin(a) * 32.6; fill("screen", 0.95 * k, pool(gx, gy, 0, 20, [[0, "#ffffff"], [0.2, h(0.8, hot)], [1, h(0)]]));
    C.save(); C.globalCompositeOperation = "screen"; C.globalAlpha = 0.75; C.fillStyle = "#ffffff"; for (const [r, w] of [[24, 0.8], [15, 0.7]]) for (const d of r > 20 ? [0, 1] : [0.5, 1.5]) { const b = a + (d * Math.PI) / 2, u = Math.cos(b), v = Math.sin(b); trace([[gx + u * r, gy + v * r], [gx - v * w, gy + u * w], [gx - u * r, gy - v * r], [gx + v * w, gy - u * w]]); C.fill(); } C.restore();
  } else fill("screen", 0.42 * k, pool(x, y, 22, 47, [[0, h(0)], [0.44, h(0.55)], [1, h(0)]]));
}

/** What is behind them, leaded or stacked. A monarch gets gold around the head, everybody else their house. */
function backdrop(f: Face, b: B) {
  const c = f.colour, g = S.glass, royal = f.dress === "royal", hx = 50, hy = 45, pane = (p: P[], col: string) => { C.save(); sh(p, col, { r: 0, lw: 1.9 }); C.restore(); };
  const feel = g?.light?.mood ? MOOD[f.expr] : undefined, tones = [c.main, mix(c.main, c.dark, 0.55), mix(c.main, c.light, 0.45), mix(c.main, c.dark, 0.25), mix(c.main, c.light, 0.2)], tone = (i: number) => tones[Math.floor(rnd(i, 3) * 5)], halo = feel && f.expr !== "calm" ? feel[0] : royal ? GOLD : mix(c.light, CREAM, 0.25);
  const round = (r: number, y = hy, n = 44): P[] => Array.from({ length: n }, (_, i) => [hx + Math.cos((i / n) * Math.PI * 2) * r, y + Math.sin((i / n) * Math.PI * 2) * r]);
  if (S.paper) {
    const sc = S.paper.scene, k0 = zoom(), sheet = (p: P[], col: string, r = 1) => { const q = curve(p, 7 * r, true); C.save(); C.shadowColor = "rgba(14,4,12,.5)"; C.shadowBlur = 3 * k0; C.shadowOffsetX = 0.5 * k0; C.shadowOffsetY = -0.7 * k0; trace(q); C.fillStyle = col; C.fill(); C.restore(); C.save(); trace(q); C.clip(); pulp(q, col); C.restore(); };
    if (sc === "hills") {
      // A sun, three hills and somewhere to live on one of them.
      C.fillStyle = mix(c.light, CREAM, 0.35); C.fillRect(0, 0, 100, 100);
      sheet(round(royal ? 35 : 31, 44), royal ? GOLD : mix(c.light, "#fffaf0", 0.72), 0.2);
      const n = (f.pattern % 3) * 8, far = mix(c.main, c.light, 0.5), near = mix(c.main, c.dark, 0.3);
      sheet([[-8, 58 - n * 0.4], [14, 44], [30, 56], [52, 50], [74, 42 + n * 0.5], [92, 54], [110, 46], [110, 120], [-8, 120]], far);
const tower = (x: number, y: number, w: number, h: number) => { const m = w / 5, q: P[] = [[x, y], [x, y - h], [x + m, y - h], [x + m, y - h + 3], [x + m * 2, y - h + 3], [x + m * 2, y - h], [x + m * 3, y - h], [x + m * 3, y - h + 3], [x + m * 4, y - h + 3], [x + m * 4, y - h], [x + w, y - h], [x + w, y]]; C.save(); C.shadowColor = "rgba(14,4,12,.4)"; C.shadowBlur = 2 * k0; trace(q.map(([a, b2]) => [a, b2])); C.fillStyle = c.main; C.fill(); C.restore(); C.fillStyle = mix(c.main, c.dark, 0.6); C.fillRect(x + w * 0.4, y - h + 8, w * 0.2, 4); };
      const cx = f.pattern % 2 ? 3 : 78; tower(cx + (f.pattern % 2 ? 9 : -7), 68, 8, 17); tower(cx, 68, 10, 29);
      sheet([[-8, 66], [18, 60], [40, 70], [66, 62], [90, 66 - n * 0.3], [110, 60], [110, 120], [-8, 120]], c.main);
      for (const [x, y, h] of (f.pattern % 2 ? [[84, 76, 17], [93, 80, 21]] : [[3, 78, 20], [13, 80, 15]]) as [number, number, number][]) sheet([[x - h * 0.3, y, 1], [x, y - h, 1], [x + h * 0.3, y, 1]], mix(c.dark, c.main, 0.25));
      sheet([[-8, 80], [22, 74], [50, 82], [80, 73], [110, 80], [110, 120], [-8, 120]], near);
      return;
    }
    C.fillStyle = mix(c.dark, INK, S.paper.box ? 0.35 : 0); C.fillRect(0, 0, 100, 100);
    // Sheets with a hole in them, each a little nearer and a little lighter.
    const hole = (inset: number, col: string, wavy: number) => {
      const out: P[] = [[-20, -20], [120, -20], [120, 120], [-20, 120]], n = 60, inn: [number, number][] = [];
      for (let i = 0; i <= n; i++) { const a = Math.PI + (Math.PI * i) / n, w = wavy ? Math.abs(Math.sin(i * Math.PI / 4)) * wavy : 0, r = 50 - inset - w; f.sex === "f" ? inn.push([50 + Math.cos(a) * r, 46 + Math.sin(a) * (46 - inset - w)]) : inn.push([i < 20 ? inset + w : i > 40 ? 100 - inset - w : inset + ((i - 20) / 20) * (100 - inset * 2), i < 20 ? 100 - ((100 - inset) * i) / 20 : i > 40 ? inset + ((100 - inset) * (i - 40)) / 20 : inset + w]); }
      inn.unshift([inset, 125]); inn.push([100 - inset, 125]);
      C.save(); const k = zoom(); C.shadowColor = "rgba(14,4,12,.55)"; C.shadowBlur = 3.4 * k; C.shadowOffsetX = 0.8 * k; C.shadowOffsetY = 1.8 * k;
      C.beginPath(); out.forEach(([x, y], i) => (i ? C.lineTo(x, y) : C.moveTo(x, y))); C.closePath(); [...inn].reverse().forEach(([x, y], i) => (i ? C.lineTo(x, y) : C.moveTo(x, y))); C.closePath(); C.fillStyle = col; C.fill("evenodd"); C.restore();
    };
    if (sc === "step") { hole(20, mix(c.main, c.dark, 0.8), 0); hole(14.5, mix(c.main, c.dark, 0.4), 2.4); hole(8.5, c.main, 0); hole(4.5, royal ? GOLD : mix(c.light, CREAM, 0.3), 0); hole(2.6, c.main, 0); return; }
    if (sc === "lantern") {
      const lit = C.createRadialGradient(50, 44, 4, 50, 48, 56); lit.addColorStop(0, "#fffbe2"); lit.addColorStop(0.45, royal ? "#ffd95e" : mix(c.light, "#ffeeb0", 0.5)); lit.addColorStop(1, c.main); C.fillStyle = lit; C.fillRect(0, 0, 100, 100);
const lay = (inset: number, a: number, wavy: number) => { hole(inset, mix(c.main, c.dark, a), wavy); C.save(); C.globalCompositeOperation = "color-dodge"; const e = C.createRadialGradient(50, 50, 40 - inset, 50, 50, 66 - inset); e.addColorStop(0, "#a5843caa"); e.addColorStop(1, "#a5843c00"); C.fillStyle = e; C.fillRect(0, 0, 100, 100); C.restore(); };
      lay(18, 0.05, 0); lay(12, 0.45, 2.6); return () => hole(4, mix(c.dark, INK, 0.25), 0);
    }
    if (S.paper.box) { hole(18, mix(c.main, c.dark, 0.75), 0); hole(11.5, mix(c.main, c.dark, 0.3), 2.6); return () => hole(4, mix(c.main, c.light, 0.12), 0); }
    C.fillStyle = c.main; C.fillRect(0, 0, 100, 100); drawField(C, f.pattern, mix(c.main, c.dark, 0.42));
    if (S.cast === "hard") { C.save(); const k = zoom(); C.shadowColor = "rgba(14,4,12,.4)"; C.shadowBlur = 2.6 * k; C.shadowOffsetY = 1 * k; C.fillStyle = mix(c.main, c.light, royal ? 0 : 0.28); if (royal) C.fillStyle = GOLD; trace(round(35).map(([x, y]) => [x, y])); C.fill(); C.restore(); }
    return;
  }
  if (!g) return;
  if (g.bg === "rays") {
    const n = 14; for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 + 0.22, z = ((i + 1) / n) * Math.PI * 2 + 0.22, m = (a + z) / 2, p = (t: number, r: number): P => [hx + Math.cos(t) * r, hy + Math.sin(t) * r]; pane([p(a, 34), p(a, 58), p(m, 60), p(z, 58), p(z, 34)], tones[[0, 2, 1][i % 3]]); pane([p(a, 58), p(a, 100), p(z, 100), p(z, 58), p(m, 60)], tones[[1, 3, 0][i % 3]]); }
    for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2, z = ((i + 1) / 16) * Math.PI * 2, m = (a + z) / 2, p = (t: number, r: number): P => [hx + Math.cos(t) * r, hy + Math.sin(t) * r]; pane([p(a, 29), p(a, 36), p(m, 36.6), p(z, 36), p(z, 29)], i % 2 ? halo : mix(halo, royal ? "#b4671a" : c.main, 0.3)); }
    pane(round(29.500), mix(c.main, c.dark, 0.7));
  } else if (g.bg === "rose") {
    const n = 12, p = (t: number, r: number): P => [hx + Math.cos(t) * r, hy + Math.sin(t) * r], step = (Math.PI * 2) / n;
    for (let i = 0; i < n; i++) { const a = i * step; pane([p(a, 30), p(a, 110), p(a + step / 2, 120), p(a + step, 110), p(a + step, 30)], tones[[1, 3][i % 2]]); }
    for (let i = 0; i < n; i++) { const m = i * step + step / 2; pane([p(m - step * 0.5, 35), p(m - step * 0.44, 45), p(m - step * 0.22, 53), p(m, 58), p(m + step * 0.22, 53), p(m + step * 0.44, 45), p(m + step * 0.5, 35)], i % 2 ? tones[2] : c.main); pane([p(m - step * 0.24, 35), p(m - step * 0.2, 43), p(m, 49), p(m + step * 0.2, 43), p(m + step * 0.24, 35)], i % 2 ? c.main : mix(c.light, CREAM, 0.15)); const [x, y] = p(i * step, 57.500); pane(Array.from({ length: 14 }, (_, k): P => [x + Math.cos((k / 14) * Math.PI * 2) * 3.7, y + Math.sin((k / 14) * Math.PI * 2) * 3.7]), halo); }
    for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2, z = ((i + 1) / 24) * Math.PI * 2; pane([p(a, 29), p(a, 36), p((a + z) / 2, 36.3), p(z, 36), p(z, 29)], i % 2 ? halo : mix(halo, royal ? "#b4671a" : c.main, 0.3)); }
    pane(round(29.500), mix(c.main, c.dark, 0.7));
  } else if (g.bg === "sky") {
    const [col] = hour(LIGHT.x), low = Math.abs(LIGHT.x), n = 9, p = (t: number, r: number): P => [50 + Math.cos(t) * r, 66 + Math.sin(t) * r], sky = (k: number) => mix(mix(c.light, c.main, 0.12 + k * 0.45), col, low * (0.62 - k * 0.3));
    for (let i = 0; i < n; i++) { const a = Math.PI * (1 + i / n), z = Math.PI * (1 + (i + 1) / n), m = (a + z) / 2; [[0, 42], [42, 62], [62, 120]].forEach(([r, R], k) => pane([p(a, r), p(a, R), p(m, R * 1.015), p(z, R), p(z, r)], mix(sky(k / 2), i % 2 ? c.main : "#ffffff", 0.1))); }
    pane(round(35.500), halo); pane(round(29.500), mix(halo, c.light, royal ? 0.35 : 0.6));
    const hill = (y: number[], col2: string, cuts: number[]) => { const ys = (x: number) => { const v = Math.max(0, Math.min(y.length - 1.001, ((x + 5) / 110) * (y.length - 1))), i = Math.floor(v), f2 = v - i, e = f2 * f2 * (3 - 2 * f2); return y[i] + (y[i + 1] - y[i]) * e; }; for (let i = 0; i < cuts.length - 1; i++) { const q: P[] = []; for (let k = 0; k <= 6; k++) { const x = cuts[i] + ((cuts[i + 1] - cuts[i]) * k) / 6; q.push([x, ys(x)]); } pane([...q, [cuts[i + 1] + 3, 106], [cuts[i] - 3, 106]], mix(col2, i % 2 ? c.dark : c.light, 0.12)); } };
    const o = f.pattern % 3; hill([62 - o * 2, 55, 63, 60, 53 + o * 2, 61], mix(c.main, c.light, 0.35), [-5, 18, 50, 80, 105]);
    const tx = f.pattern % 2 ? 7 : 82; pane([[tx, 66], [tx, 45], [tx + 2.2, 45], [tx + 2.2, 47.5], [tx + 4.4, 47.5], [tx + 4.4, 45], [tx + 6.6, 45], [tx + 6.6, 47.5], [tx + 8.8, 47.5], [tx + 8.8, 45], [tx + 11, 45], [tx + 11, 66]], mix(c.main, c.dark, 0.25));
    hill([74, 68 + o, 76, 74, 67, 73], c.main, [-5, 26, 72, 105]); hill([88, 84, 90, 88, 82, 86], mix(c.main, c.dark, 0.45), [-5, 50, 105]);
  } else if (g.bg === "lattice") {
    for (let j = -1; j < 8; j++) for (let i = -1; i < 7; i++) { const x = i * 20 + (j % 2 ? 10 : 0), y = j * 14; pane([[x, y - 14], [x + 10, y], [x, y + 14], [x - 10, y]], tone(i * 9 + j * 5 + f.pattern)); }
    if (royal) for (const [r, col] of [[35, GOLD], [30, mix(GOLD, "#fff2c4", 0.45)]] as [number, string][]) pane(round(r), col);
  } else if (g.bg === "shards") {
    // Long splinters from behind the head to the edge, none of them the same.
    const k = 15, ang = Array.from({ length: k }, (_, i) => ((i + rnd(i, f.pattern) * 0.7) / k) * Math.PI * 2), p = (t: number, r: number): P => [hx + Math.cos(t) * r, hy + 6 + Math.sin(t) * r];
    const mid = ang.map((_, i) => 36 + rnd(i, 8 + f.pattern) * 18);
    for (let i = 0; i < k; i++) { const n = (i + 1) % k, a = ang[i], z = n ? ang[n] : ang[0] + Math.PI * 2; pane([p(a, 6), p(a, mid[i]), p(z, mid[n]), p(z, 6)], i % 4 === 0 ? halo : tone(i + f.pattern)); pane([p(a, mid[i]), p(a, 110), p(z, 110), p(z, mid[n])], tone(i + 20 + f.pattern)); }
  } else if (g.bg === "flow") {
    const y = (k: number, x: number) => -14 + k * 15 + Math.sin(x * 0.045 + k * 0.7) * 9 - x * 0.12;
    for (let k = -1; k < 11; k++) { const up: P[] = [], dn: P[] = []; for (let x = -8; x <= 108; x += 6) { up.push([x, y(k, x)]); dn.unshift([x, y(k + 1, x)]); } pane([...up, ...dn], [mix(c.main, c.light, 0.5), mix(c.main, c.light, 0.22), c.main, mix(c.main, c.dark, 0.35)][Math.abs(k * 3 + f.pattern) % 4]); }
    if (royal) pane(round(33), GOLD);
    // A vine up either side.
    const leaf = (x: number, yy: number, a: number, l: number, col: string) => { const u = Math.cos(a), v = Math.sin(a), q = (s: number, w: number): P => [x + u * s - v * w, yy + v * s + u * w]; sh([[q(0, 0)[0], q(0, 0)[1], 1], q(l * 0.35, -l * 0.34), [q(l, 0)[0], q(l, 0)[1], 1], q(l * 0.35, l * 0.34)], col, { lw: 1.7 }); ln([q(1, 0), q(l * 0.85, 0)], 0.8, S.glass!.lead ?? INK); };
    for (const d of [-1, 1]) { const x = 50 + d * 43; ln([[x + d * 5, 104], [x - d * 2, 78], [x + d * 4, 52], [x - d * 3, 28], [x - d * 14, 8]], 2, S.glass!.lead ?? INK, 1, false); for (let i = 0; i < 4; i++) leaf(x + d * (i % 2 ? 1 : -1), 86 - i * 20, d > 0 ? Math.PI + 0.6 - (i % 2) * 2.2 : -0.6 + (i % 2) * -2 , 13, i % 2 ? "#5f9a5c" : "#8cba5a"); }
  } else if (g.bg === "border") {
    pane([[-5, -5], [105, -5], [105, 105], [-5, 105]], mix(c.main, c.dark, 0.35));
    for (let j = 0; j < 7; j++) for (let i = 0; i < 6; i++) { const x = i * 18 + 5, yy = j * 18 + 2; C.strokeStyle = mix(c.dark, INK, 0.3); C.lineWidth = 0.8; C.beginPath(); C.arc(x, yy, 6, 0, 7); C.moveTo(x - 6, yy); C.lineTo(x + 6, yy); C.moveTo(x, yy - 6); C.lineTo(x, yy + 6); C.stroke(); }
    pane(round(33), halo); pane(round(28.5), mix(halo, c.main, royal ? 0.15 : 0.45));
    const bead = (i: number) => (i % 2 ? (royal ? GOLD : mix(c.light, CREAM, 0.35)) : i % 4 ? c.main : mix(c.main, c.dark, 0.6)), T = 8;
    if (f.sex === "m") { for (let i = 0; i < 10; i++) { pane([[i * 10, -2], [i * 10 + 10, -2], [i * 10 + 10, T], [i * 10, T]], bead(i)); for (const x of [-2, 100 - T]) pane([[x, T + i * 10], [x + T + 2, T + i * 10], [x + T + 2, T + i * 10 + 10], [x, T + i * 10 + 10]], bead(i + 1)); } }
    else { const n = 14, p = (a: number, k: number): P => [50 + Math.cos(a) * (52 - k), 44 + Math.sin(a) * (46 - k)]; for (let i = 0; i < n; i++) { const a = Math.PI + (Math.PI * i) / n, z = Math.PI + (Math.PI * (i + 1)) / n, m = (a + z) / 2; pane([p(a, -2), p(m, -3), p(z, -2), p(z, T + 2), p(m, T + 2), p(a, T + 2)], bead(i)); } for (let i = 0; i < 6; i++) for (const x of [-2, 100 - T]) pane([[x, 44 + i * 10], [x + T + 2, 44 + i * 10], [x + T + 2, 54 + i * 10], [x, 54 + i * 10]], bead(i + 1)); }
  } else if (g.bg === "bars") {
    const cols = [0, 9, 14, 33, 50, 67, 86, 91, 100];
    for (let i = 0; i < 8; i++) { const x = cols[i], z = cols[i + 1], thin = z - x < 8, cut = 22 + rnd(i > 3 ? 7 - i : i, f.pattern) * 44; pane([[x, -3], [z, -3], [z, cut], [x, cut]], thin ? halo : mix(c.light, CREAM, 0.12 + (i % 2) * 0.16)); pane([[x, cut], [z, cut], [z, 103], [x, 103]], thin ? c.dark : i % 2 ? c.main : mix(c.main, c.dark, 0.4)); if (!thin) pane([[x, cut - 5], [z, cut - 5], [z, cut + 5], [x, cut + 5]], royal ? GOLD : mix(c.main, c.dark, 0.7)); }
  } else {
    pane([[-5, -5], [105, -5], [105, 105], [-5, 105]], mix(c.main, c.dark, 0.2)); pane(round(39), mix(c.main, c.dark, 0.75)); pane(round(35.500), halo); pane(round(31), mix(c.main, c.light, 0.3));
  }
  void b;
}

export function drawFourth(ctx: Ctx, f: Face, pen: Pen) {
  if (pen.glass?.lead === "own") pen = { ...pen, glass: { ...pen.glass, lead: mix(f.colour.dark, "#140818", 0.42) } };
  S = pen; C = ctx; next = 0; seed = f.seed; tintCol = f.colour.main; HOT = f.dress === "royal" ? "#ffc93c" : mix(f.colour.light, "#ffe9a0", 0.12);
  const c = f.colour, b = bones(f);
  ctx.save(); ctx.lineJoin = ctx.lineCap = "round";
  card(ctx, f.sex, 0, 0, 100); ctx.clip();
  const bg = pen.cast === "paint" ? mix(c.main, c.dark, 0.6) : c.main;
  ctx.fillStyle = bg; ctx.fillRect(0, 0, 100, 100);
  if (pen.view === "blocks") { ctx.fillStyle = mix(c.main, c.dark, 0.32); ctx.beginPath(); ctx.arc(50, 52, 40, 0, 7); ctx.fill(); }
  else if (pen.cast === "paint") { for (const y of [0, 34, 68]) for (const x of [0, 50]) daub([[x, y], [x + 50, y + 34]], bg); }
  else if (pen.cast === "hatch") { ctx.strokeStyle = mix(c.dark, INK, 0.35); ctx.lineWidth = 1.5; for (let y = 2; y < 104; y += 4.2) { ctx.beginPath(); for (let x = -2; x <= 102; x += 4) ctx.lineTo(x, y + Math.sin(x * 0.11 + y * 0.9) * 0.5); ctx.stroke(); } }
  else drawField(ctx, f.pattern, mix(c.main, c.dark, 0.42));
  somebody = false; soft = 1;
  const before = pen.glass || pen.paper ? backdrop(f, b) : undefined;
  const li = pen.glass?.light;
  if (li?.sun) sun(f, li.sun, false);
  if (li?.day && !li.keep) fill("soft-light", 0.55, hour(LIGHT.x)[0]);
  if (li?.keep) { ringHour(f.dress === "royal"); fill("multiply", 0.42 * Math.max(0, Math.abs(LIGHT.x) - 0.35), "#3a3068"); }
  if (li?.orb) orb();
  if (li?.moon) moon(li.moon);
  if (li?.ripple) { fill("multiply", 0.6, "#4a5a9a"); ripple(li.ripple); }
  somebody = true;
  if (li?.ring) ring(f, li.ring, false);
  if (li?.rim || li?.ring || li?.lit) {
    const main = C, layer = canvasLike(); layer.lineJoin = layer.lineCap = "round";
    C = layer; behind(f, b); chest(f, b); head(f, b); C = main;
    C.save(); C.setTransform(1, 0, 0, 1, 0, 0); C.drawImage(layer.canvas, 0, 0); C.restore();
    const L = Math.hypot(LIGHT.x, LIGHT.y) || 1, u = LIGHT.x / L, v = LIGHT.y / L;
    if (li.lit) {
      // Straight down at noon and right across them at either end of the day.
      const [col] = hour(LIGHT.x), low = Math.abs(LIGHT.x), s = Math.sign(LIGHT.x) || 1;
      dusk(layer, 50 + s * low * 40, 20, 50 - s * low * 44, 96, mix("#ffffff", "#6a4f9a", 0.2 + 0.5 * low), 0.7 * li.lit); dusk(layer, 50 - s * 34, 50, 50 + s * 34, 50, mix("#ffffff", col, 0.45 * low), 0.6 * li.lit);
      rim(layer, [[s * (0.35 + low * 0.65), -1 + low * 0.7]], mix(col, "#ffffff", 0.3), 2.3, (0.5 + 0.5 * low) * li.lit);
    } else if (li.moon) { dusk(layer, 50 + u * 40, 48 + v * 44, 50 - u * 46, 50 - v * 50, "#3a4684", 0.85); rim(layer, [[u, v]], "#dfeaff", 1.5, li.rim ?? 1); }
    else if (li.ring) { dusk(layer, 50, 60, 50, 24, "#a79fd0", 0.5); rim(layer, [[0, 0]], f.dress === "royal" ? "#ffdf7a" : mix(c.light, "#ffffff", 0.55), 1.05, 0.9); }
    else { dusk(layer, 50 + u * 34, 48 + v * 40, 50 - u * 44, 50 - v * 48, "#5a4a86", 0.5); rim(layer, [[u, v]], "#fff0b8", 1.9, li.rim!); }
  } else if (li?.thrown) {
    // Drawn apart, so that the colours land on the person and not on the window.
    const main = C, layer = canvasLike(); layer.lineJoin = layer.lineCap = "round";
    C = layer; behind(f, b); chest(f, b); head(f, b); C = main;
    C.save(); C.setTransform(1, 0, 0, 1, 0, 0); C.drawImage(layer.canvas, 0, 0); C.restore(); thrown(f, layer, li.thrown);
  } else if (pen.view === "side") side(f, b);
  else if (pen.view === "blocks") blocks(f, b);
  else if (pen.view === "half") { ctx.translate(13, 0); ctx.scale(0.74, 0.74); behind(f, b); const k = chest(f, b, 140); head(f, b); arms(f, b, k.cloth, k.dark, k.wide); }
  else if (pen.view === "full") { ctx.translate(25.5, 0.5 + b.kid * 8); ctx.scale(0.49, 0.49); behind(f, b); const cl = chestOf(f, b); lower(f, b, cl.cloth, cl.dark, cl.wide); chest(f, b, 128); head(f, b); arms(f, b, cl.cloth, cl.dark, cl.wide); }
  else if (pen.paper?.box) { ctx.save(); ctx.translate(6, 11); ctx.scale(0.88, 0.89); behind(f, b); chest(f, b); head(f, b); ctx.restore(); before?.(); }
  else { behind(f, b); chest(f, b); head(f, b); }
  if (li?.sun) sun(f, li.sun, true);
  if (li?.ring) ring(f, li.ring, true);
  if (li?.ripple) ripple(li.ripple * 0.45);
  if (li?.candle) candles(f, li.candle);
  if (li?.shafts) shafts(f, li.shafts);
  if (pen.glass && pen.glass.glow > 0.5) { // daylight from the top left
    ctx.globalCompositeOperation = "soft-light"; const l = ctx.createLinearGradient(8, 0, 92, 100), k = 0.55 * pen.glass.glow; l.addColorStop(0, `rgba(255,248,214,${k})`); l.addColorStop(0.5, `rgba(255,248,214,${k * 0.3})`); l.addColorStop(1, "rgba(30,6,60,.35)"); ctx.fillStyle = l; ctx.fillRect(0, 0, 100, 100); ctx.globalCompositeOperation = "source-over";
  }
  ctx.restore();
}
/** What chest() will wear, before it is put on. */
function chestOf(f: Face, b: B) { C.save(); C.beginPath(); C.rect(0, 0, 0, 0); C.clip(); const k = chest(f, b, 128); C.restore(); return k; }
