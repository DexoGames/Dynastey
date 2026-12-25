import { drawField, type Ctx } from "../../src/stage/sigils";
import { CREAM, GOLD, GOLD_DARK, INK, mix, type HouseColour } from "../../src/stage/palette";
import { looks } from "../../src/sim/allure";
import type { Drive, Genes, Sex } from "../../src/sim/types";

/**
 * Playing-card people: ink outlines, one hard shadow, no gradients. Shapes are
 * curves, with corners only where something really comes to a point. Everything
 * about a face is derived from genes, so children look like their parents,
 * whoever those are. What they wear is their own business.
 */
export type Expr = "calm" | "glad" | "angry" | "sly" | "grief" | "ill" | "fear" | "dead" | "love";
export type Dress = "noble" | "royal" | "heir" | "cloister" | "stranger";
/** The face somebody has when nothing is happening to it. */
export type Rest = "plain" | "warm" | "stern" | "smirk" | "wistful" | "haughty" | "wary";

export interface Face {
  genes: Genes; sex: Sex; age: number; colour: HouseColour; pattern: number;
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

const SKIN = ["#f8dcc2", "#efc7a3", "#dca87d", "#bd8458", "#91603d", "#66412b"];
const HAIR = ["#2a2430", "#432c20", "#6b4422", "#96431f", "#cf6423", "#d99a35", "#e8ca7e"];
const EYES = ["#5a3517", "#86621f", "#3f7a45", "#2f6ea8", "#64808f", "#6b4aa0"];
const LIP = "#b3323f", BLUSH = "#e4503f";
const ramp = (xs: string[], v: number) => {
  const f = Math.max(0, Math.min(0.9999, v)) * (xs.length - 1);
  return mix(xs[Math.floor(f)], xs[Math.ceil(f)], f % 1);
};
const at = <T,>(xs: T[], v: number) => xs[Math.min(xs.length - 1, Math.floor(v * xs.length))];
/** Something of their own that nobody inherits. */
const own = (seed: number, n: number) => { const x = Math.sin(seed * 12.9898 + n * 78.233) * 43758.5453; return x - Math.floor(x); };

/** One way of drawing people. The bones, hair and clothes are shared; how they are put on paper is not. */
export interface Style {
  name: string;
  /** How heavy outlines are, and what colour. */
  line: number; ink: "ink" | "own";
  shade: "hard" | "hatch" | "soft" | "planes" | "none";
  /** The edge of the card. */
  frame: "ink" | "own" | "none";
  /** Head to foot. */
  figure?: boolean;
  eyes: "almond" | "bead" | "round";
  /** How far a face is pushed towards whatever is unusual about it. */
  push: number;
  /** Turned to the side, in pixels at the tip of the nose. */
  turn: number;
  /** Cut from paper, with a shadow under every piece. */
  paper?: boolean;
  /** Printed in three inks. */
  print?: boolean;
  /** Down to the waist, with hands. */
  half?: boolean;
  zoom: number; act: number;
  /** How round a curve is: 0.36 is smooth, and less is nearer to a chisel. */
  curve?: number;
}
export const STYLES: Style[] = [
  { name: "Storybook", line: 1, ink: "ink", shade: "hard", eyes: "almond", push: 1, turn: 0, zoom: 1.13, act: 1, frame: "ink" },
  { name: "Paper cut", line: 0, ink: "own", shade: "hard", eyes: "bead", push: 1.15, turn: 0, paper: true, zoom: 1.13, act: 1.1, frame: "none" },
  { name: "Coloured line", line: 1.25, ink: "own", shade: "none", eyes: "bead", push: 1.2, turn: 5, zoom: 1.13, act: 1.1, frame: "own" },
  { name: "Painted", line: 0, ink: "own", shade: "soft", eyes: "almond", push: 1, turn: 4, zoom: 1.16, act: 1, frame: "none" },
  { name: "Woodcut", line: 1.15, ink: "ink", shade: "hatch", eyes: "almond", push: 1.1, turn: 0, print: true, zoom: 1.13, act: 1.1, frame: "ink" },
  { name: "Caricature", line: 1.35, ink: "ink", shade: "hard", eyes: "round", push: 3, turn: 2.2, zoom: 1.04, act: 1.9, frame: "ink" },
  { name: "Chiselled", line: 1.7, ink: "ink", shade: "planes", eyes: "almond", push: 1.4, turn: 0, zoom: 1.13, act: 1.2, curve: 0.03, frame: "ink" },
  { name: "Half length", line: 0.95, ink: "ink", shade: "hard", eyes: "bead", push: 1.1, turn: 0, half: true, zoom: 0.78, act: 1.2, frame: "ink" },
  { name: "Little people", line: 0.9, ink: "own", shade: "hard", eyes: "bead", push: 1, turn: 0, half: true, figure: true, zoom: 0.6, act: 1.2, frame: "own" },
];
let S: Style = STYLES[0], house: HouseColour = { main: "#d6333f", dark: "#8e1824", light: "#f27a6f" };
const lum = (h: string) => { const n = parseInt(h.slice(1), 16); return ((n >> 16) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11) / 255; };
/** What a colour comes out as in this style. */
let bare: string[] = [], tone = 0;
const paint = (h: string): string => { if (!S.print) return h; if (bare.includes(h)) return tone < 0.42 ? mix(house.light, house.main, 0.25) : tone < 0.62 ? mix(house.light, CREAM, 0.4) : "#f4ecdc"; const l = lum(h); return l < 0.2 ? INK : l < 0.34 ? mix(house.dark, INK, 0.25) : l < 0.46 ? house.main : l < 0.62 ? mix(house.light, CREAM, 0.3) : "#f4ecdc"; };
const edge = (fill: string | null) => (S.ink === "ink" ? INK : fill ? lum(fill) < 0.24 ? mix(fill, "#8f7f96", 0.36) : mix(fill, "#35102e", 0.44) : "#2b1a24");

type P = [number, number];
/** A point on an outline. The third number, if it is there, makes it a corner. */
type V = [number, number, 1?];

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

// ---- drawing with a pen --------------------------------------------------------

/** The curve between two points, given their neighbours. A corner takes no notice of what comes after it. */
function bend(p0: V, p1: V, p2: V, p3: V): [P, P] {
  const len = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) * (S.curve ?? 0.36);
  const dir = (a: V, b: V): P => { const x = b[0] - a[0], y = b[1] - a[1], d = Math.hypot(x, y) || 1; return [x / d * len, y / d * len]; };
  const a = p1[2] ? dir(p1, p2) : dir(p0, p2), b = p2[2] ? dir(p1, p2) : dir(p1, p3);
  return [[p1[0] + a[0], p1[1] + a[1]], [p2[0] - b[0], p2[1] - b[1]]];
}
function trace(ctx: Ctx, v: V[], closed: boolean) {
  const n = v.length, g = (i: number) => (closed ? v[(i + n) % n] : v[Math.max(0, Math.min(n - 1, i))]);
  ctx.beginPath();
  ctx.moveTo(v[0][0], v[0][1]);
  for (let i = 0; i < (closed ? n : n - 1); i++) { const [a, b] = bend(g(i - 1), g(i), g(i + 1), g(i + 2)); ctx.bezierCurveTo(a[0], a[1], b[0], b[1], g(i + 1)[0], g(i + 1)[1]); }
  if (closed) ctx.closePath();
}
function blob(ctx: Ctx, v: V[], fill: string | null, line = 2.3, like = fill) {
  trace(ctx, v, true);
  if (fill) lay(ctx, fill, line > 0);
  if (line && S.line) { ctx.lineWidth = line * S.line; ctx.strokeStyle = edge(like); ctx.stroke(); }
}
function lay(ctx: Ctx, fill: string, lifts: boolean) {
  ctx.save();
  if (S.paper && lifts) { const k = ctx.getTransform().a; ctx.shadowColor = "rgba(20,10,16,.42)"; ctx.shadowBlur = 1.6 * k; ctx.shadowOffsetX = 0.9 * k; ctx.shadowOffsetY = 1.5 * k; }
  ctx.fillStyle = paint(fill); ctx.fill();
  ctx.restore();
}
function line(ctx: Ctx, v: V[], w: number, colour: string) { if (colour === INK && !S.line) return; if (colour === INK && S.ink === "own") colour = mix(house.dark, "#35102e", 0.2); trace(ctx, v, false); ctx.lineWidth = w; ctx.strokeStyle = paint(colour); ctx.stroke(); }
/** A stroke of the pen: thin where it lands, thick where it is leant on, and a point where it leaves. */
function ink(ctx: Ctx, v: V[], w: [number, number, number], colour: string) {
  const pts: P[] = [], n = v.length, g = (i: number) => v[Math.max(0, Math.min(n - 1, i))], N = 7;
  for (let i = 0; i < n - 1; i++) {
    const a = g(i), d = g(i + 1), [b, c] = bend(g(i - 1), a, d, g(i + 2));
    for (let k = i ? 1 : 0; k <= N; k++) { const t = k / N, u = 1 - t; pts.push([0, 1].map((q) => u * u * u * a[q]! + 3 * u * u * t * b[q] + 3 * u * t * t * c[q] + t * t * t * d[q]!) as P); }
  }
  const M = pts.length - 1, L: P[] = [], R: P[] = [];
  pts.forEach((p, i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(M, i + 1)], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, t = i / M;
    const k = (t < 0.5 ? w[0] + (w[1] - w[0]) * Math.sin(t * Math.PI) : w[2] + (w[1] - w[2]) * Math.sin(t * Math.PI)) / 2, nx = -(b[1] - a[1]) / d * k, ny = (b[0] - a[0]) / d * k;
    L.push([p[0] + nx, p[1] + ny]); R.push([p[0] - nx, p[1] - ny]);
  });
  ctx.beginPath();
  [...L, ...R.reverse()].forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath(); ctx.fillStyle = S.print ? (lum(colour) > 0.72 ? "#f4ecdc" : INK) : colour; ctx.fill();
}
function poly(ctx: Ctx, pts: P[], fill: string | null, w = 2.4) {
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  if (fill) lay(ctx, fill, w > 0);
  if (w && S.line) { ctx.lineWidth = w * S.line; ctx.strokeStyle = edge(fill); ctx.stroke(); }
}
function dot(ctx: Ctx, x: number, y: number, r: number, fill: string, w = 0) { ctx.beginPath(); ctx.arc(x, y, r, 0, 7); lay(ctx, fill, w > 0); if (w && S.line) { ctx.lineWidth = w * S.line; ctx.strokeStyle = edge(fill); ctx.stroke(); } }
/** The shadow side of something already clipped to. */
function shadow(ctx: Ctx, v: V[], colour: string, base: string) {
  if (S.shade === "hard") return blob(ctx, v, colour, 0);
  if (S.shade === "none") return;
  if (S.shade === "planes") { // three flat planes, like something carved
    blob(ctx, v, colour, 0);
    blob(ctx, v.map(([x, y, c]): V => (c ? [x + 7, y, 1] : [x + 7, y])), mix(colour, INK, 0.28), 0);
    return blob(ctx, [[0, 0, 1], [44, 0, 1], [38, 44, 1], [30, 60, 1], [35, 74, 1], [30, 142, 1], [0, 142, 1]], mix(base, "#fff1da", 0.26), 0);
  }
  if (S.shade === "soft") { ctx.save(); const k = ctx.getTransform().a; ctx.filter = `blur(${2.6 * k}px)`; blob(ctx, v, mix(base, mix(colour, "#3a1440", 0.25), 0.95), 0); ctx.filter = `blur(${5 * k}px)`; ctx.globalAlpha = 0.6; dot(ctx, 38, 44, 9, mix(base, "#fff0d0", 0.6)); ctx.restore(); return; }
  // Cut with a gouge: lines that swell towards the edge.
  ctx.save(); trace(ctx, v, true); ctx.clip();
  const dark = lum(paint(base)) < 0.35;
  for (let i = -10; i < 64; i++) ink(ctx, [[34, i * 3 - 20], [66, i * 3 - 9], [104, i * 3 + 2]], [0.2, 1.1, 2.3], dark ? "#f4ecdc" : INK);
  ctx.restore();
}
/** The right-hand half of something, from the top middle to the bottom middle, and its reflection. */
const whole = (half: V[], cx = 50): V[] => {
  const put = ([x, y, c]: V, d: number): V => (c ? [cx + d * x, y, 1] : [cx + d * x, y]);
  return [...half.map((p) => put(p, 1)), ...[...half].reverse().filter((p) => p[0] !== 0).map((p) => put(p, -1))];
};
/** The same shape on both sides, or either. */
const flip = (v: V[], d: number, cx = 50): V[] => v.map(([x, y, c]) => (c ? [cx + d * x, y, 1] : [cx + d * x, y]));

// ---- the bones -------------------------------------------------------------------

interface Shape {
  w: number; top: number; eyeY: number; eyeGap: number; eyeR: number; chin: number; jaw: number; ch: number; kid: number; old: number;
  skin: string; shade: string; hair: string; dark: string; shine: string; tilt: number; fair: number; girl: boolean;
}
const far = (v: number) => Math.max(S.push > 2 ? -0.6 : -0.35, Math.min(S.push > 2 ? 1.6 : 1.35, 0.5 + (v - 0.5) * S.push));
function shape(f: Face): Shape {
  const o = f.genes, g = { ...o, face: far(o.face), jaw: far(o.jaw), ear: far(o.ear), freckle: S.push > 1.5 ? o.freckle : far(o.freckle) }, girl = f.sex === "f", grown = f.age >= 16;
  const kid = f.age < 3 ? 1 : grown ? 0 : 1 - (f.age - 3) / 15;
  const old = Math.max(0, Math.min(1, (f.age - 46) / 24));
  const skin0 = ramp(SKIN, g.skin);
  const skin = f.expr === "ill" ? mix(skin0, "#a9bf7a", 0.42) : f.expr === "dead" ? mix(skin0, "#aaa79f", 0.4) : skin0;
  const hair = mix(at(HAIR, g.hair), "#dcd8cf", Math.min(0.92, old * 1.15));
  return {
    kid, old, girl, skin, hair, shade: mix(skin, "#571c2c", 0.23), dark: mix(hair, "#120c14", 0.4), shine: mix(hair, "#fff3df", 0.2),
    w: 17 + g.face * 6 + kid * 3 - (girl ? 0.6 : 0), top: 26 + kid * 4, eyeY: 50 + kid * 5.5, eyeGap: 8.4 + g.face * 2 + kid * 0.9, eyeR: 4.3 + g.ear * 0.8 + kid * 1.4 + (girl ? 0.5 : -0.2),
    chin: 76.5 + g.jaw * 4 - kid * 5 - (girl ? 1.5 : 0), jaw: 0.62 + g.jaw * 0.28 - (girl ? 0.1 : -0.05 * (1 - kid)) + kid * 0.08, ch: 4.6 + g.jaw * 4.6 - (girl ? 1.8 : 0) + kid * 0.8,
    tilt: (g.freckle - 0.5) * 3.2, fair: looks(o, f.sex),
  };
}

// ---- acting ------------------------------------------------------------------------

/** What a feeling does to a face. Angles in degrees, everything else in pixels of a hundred. */
interface Act {
  /** The whole head, and the shoulders under it. */
  lean: number; duck: number; shrug: number;
  /** Eyelids: how far shut, and how much lower on the inside. */
  lid: number; slant: number; wide: number;
  /** Eyebrows: inner end, middle and outer end, up being negative. One side can go its own way. */
  brow: [number, number, number]; cock: number;
}
const still: Act = { lean: 0, duck: 0, shrug: 0, lid: 0.04, slant: 0, wide: 1, brow: [0, 0, 0], cock: 0 };
const RESTS: Record<Rest, Partial<Act>> = {
  plain: {}, warm: { lean: 2, brow: [-0.8, -1, 0.2], lid: 0.1 }, stern: { brow: [1.9, 0.6, -0.5], slant: 1, lid: 0.12 }, smirk: { lean: -3, lid: 0.22, cock: 1.6, brow: [0.8, 0, -0.3] },
  wistful: { lean: 4, brow: [-1.5, -0.6, 0.8], lid: 0.16, slant: -0.6 }, haughty: { duck: -1.4, lid: 0.3, brow: [-0.4, -1.8, 0], cock: 0.8 }, wary: { brow: [-1.4, -1.2, 0.7], wide: 1.07, shrug: 1.2 },
};
const ACTS: Record<Exclude<Expr, "calm">, Partial<Act>> = {
  glad: { lean: -3, duck: -1, lid: 0.18, brow: [-2, -3.4, -0.6] }, angry: { lean: 0, duck: 2, shrug: 3, lid: 0.16, slant: 3.6, brow: [5.4, 1.2, -3] },
  sly: { lean: 6, lid: 0.42, slant: 1.4, brow: [2.6, 0.4, -1], cock: 5.4 }, grief: { lean: -5, duck: 2.2, shrug: 1, lid: 0.26, slant: -2, brow: [-4, -0.6, 2.4] },
  ill: { lean: 7, duck: 1.6, lid: 0.46, slant: -1, brow: [-2.2, 0.2, 1.2] }, fear: { lean: -2, shrug: 4.6, wide: 1.26, lid: 0, brow: [-4.4, -4, -1] },
  dead: { lean: 4, duck: 1, lid: 1 }, love: { lean: 6, lid: 0.2, slant: -0.6, brow: [-2.4, -2.2, 0.4] },
};
function act(f: Face): Act {
  const a = { ...still, ...(f.expr === "calm" ? RESTS[f.rest ?? "plain"] : ACTS[f.expr]) }, k = S.act;
  return { ...a, lean: a.lean * k, duck: a.duck * k, shrug: a.shrug * k, slant: a.slant * Math.min(1.3, k), wide: 1 + (a.wide - 1) * k, brow: a.brow.map((b) => b * Math.min(1.45, k)) as Act["brow"], cock: a.cock * Math.min(1.35, k) };
}

/** Close enough to see what they are thinking. */
function close(ctx: Ctx, tot: boolean) { if (S.half && (!tot || S.figure)) { ctx.translate(50, 5); ctx.scale(S.zoom, S.zoom); ctx.translate(-50, -7); return; } const k = tot ? Math.min(1.06, S.zoom) : S.zoom; ctx.translate(50, 97); ctx.scale(k, k); ctx.translate(-50, -97); }
/** Heads turn on the neck, so whatever is drawn on one goes along. */
function neckTurn(ctx: Ctx, a: Act) { ctx.translate(50, 80); ctx.rotate(a.lean * Math.PI / 180); ctx.translate(-50, -80 + a.duck); }

// ---- the picture ---------------------------------------------------------------------

/** Everything but the eyes, which the stage animates live. */
export function drawPerson(ctx: Ctx, f: Face, style: Style) { S = style; house = f.colour; drawFace(ctx, f, true); }
function drawFace(ctx: Ctx, f: Face, withEyes = false) {
  const s = shape(f), a = act(f), c = f.colour;
  bare = [s.skin, s.shade, mix(s.skin, s.shade, 0.35)]; tone = lum(s.skin);
  ctx.save();
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  card(ctx, f.sex, 0, 0, 100);
  ctx.clip();
  ctx.fillStyle = c.main;
  ctx.fillRect(0, 0, 100, 100);
  drawField(ctx, f.pattern, mix(c.main, c.dark, S.shade === "soft" ? 0.2 : 0.42));
  ctx.save();
  close(ctx, f.age < 3);
  if (f.age < 3) { baby(ctx, f, s); ctx.restore(); if (withEyes) drawEyes(ctx, f, 0, 0, 0); ctx.restore(); return; }
  const cut = barber(f, s);
  const turned = (draw: () => void) => { ctx.save(); neckTurn(ctx, a); draw(); ctx.restore(); };
  turned(() => { if (f.dress !== "cloister") cut.back?.(ctx); else habit(ctx, s, true); if (f.dress === "stranger") hood(ctx, s, true); });
  ctx.save(); ctx.translate(0, -a.shrug); (S.figure ? figure : clothes)(ctx, f, s); ctx.restore();
  turned(() => {
    head(ctx, f, s, a);
    if (f.dress === "cloister") habit(ctx, s, false); else cut.front(ctx);
    trinkets(ctx, f, s);
    if (f.dress === "stranger") hood(ctx, s, false);
  });
  ctx.restore();
  if (withEyes) drawEyes(ctx, f, 0, 0, 0);
  if (S.half) { close(ctx, false); ctx.translate(0, -a.shrug); hands(ctx, f, s); }
  ctx.restore();
}

/** A wrist, which way the hand points from it, how closed it is and how far the fingers are apart. */
type Hold = [x: number, y: number, turn: number, curl: number, spread: number];
const GESTURE: Record<string, Hold[]> = {
  glad: [[21, 86, -14, 0, 11], [66, 114, -66, 0.1, 3]], angry: [[17, 90, 4, 1, 0], [64, 118, -70, 1, 0]], sly: [[35, 112, 33, 0, 5], [65, 112, -33, 0, 5]], grief: [[69, 84, -24, 0.1, 3]], ill: [[27, 58, 42, 0.1, 3]],
  fear: [[29, 88, 4, 0, 5], [71, 88, -4, 0, 5]], love: [[36, 114, 58, 0.05, 3], [65, 110, -60, 0.05, 3]], dead: [[35, 112, 62, 0.1, 1], [65, 112, -62, 0.1, 1]],
  plain: [[34, 121, 78, 0.1, 2], [66, 118, -76, 0.1, 2]], warm: [[66, 112, -62, 0.05, 4]], stern: [[66, 116, -62, 1, 0]], smirk: [[64, 99, -22, 0.35, 6]], wistful: [[74, 86, -10, 0.1, 3]], haughty: [[34, 114, 40, 0, 7]], wary: [[39, 112, 24, 1, 0], [61, 112, -24, 1, 0]],
};
/** Everything under the head, down to the shoes. */
function figure(ctx: Ctx, f: Face, s: Shape) {
  const { kid } = s, c = f.colour, m = f.sex === "m", r = own(f.seed, 1), foot = 156 - kid * 26, cx = 50;
  const cloth = f.dress === "royal" ? c.dark : m ? at([c.dark, mix(c.dark, c.main, 0.5), mix(c.dark, "#3a1d10", 0.5)], r) : at([mix(c.light, CREAM, 0.3), c.main, mix(c.dark, c.main, 0.5)], r), trim = mix(c.light, CREAM, 0.6), leg = mix(c.dark, INK, 0.5);
  ctx.save(); ctx.translate(cx, foot + 1); ctx.scale(1, 0.16); ctx.globalAlpha = 0.35; dot(ctx, 0, 0, 40, INK); ctx.restore();
  if (f.dress === "royal") blob(ctx, whole([[0, 80], [22, 84], [34, 120], [42, foot, 1], [0, foot]]), c.main);
  const half: V[] = m ? [[0, 78], [10, 79], [22 - kid * 4, 85], [22 - kid * 3, 108], [27 - kid * 4, foot - 26, 1], [0, foot - 26]] : [[0, 78], [8, 79], [17 - kid * 3, 85], [13 - kid, 106], [24, foot - 20], [32 - kid * 5, foot, 1], [0, foot + 1]];
  if (m) for (const d of [-1, 1]) { blob(ctx, flip([[3, foot - 30, 1], [15, foot - 30, 1], [14, foot - 4, 1], [4, foot - 4, 1]], d), leg); blob(ctx, flip([[3, foot - 8, 1], [15, foot - 8, 1], [20, foot - 2], [18, foot + 1, 1], [3, foot + 1, 1]], d), "#4a2f20"); }
  const body = whole(half);
  blob(ctx, whole([[0, 66], [7, 68], [8, 81], [0, 86]]), s.shade, 1.8);
  blob(ctx, body, cloth, 0);
  ctx.save(); trace(ctx, body, true); ctx.clip();
  shadow(ctx, [[cx + 6, 76, 1], [cx + 9, 100], [cx + 12, 170, 1], [cx + 70, 170, 1], [cx + 70, 76, 1]], mix(cloth, "#0d0710", 0.3), cloth);
  blob(ctx, [[0, foot - (m ? 31 : 6), 1], [100, foot - (m ? 31 : 6), 1], [100, foot + 6, 1], [0, foot + 6, 1]], trim, 1.6);
  ctx.restore();
  blob(ctx, body, null, 2.3, cloth);
  if (m) { line(ctx, [[cx - 21 + kid * 3, 109], [cx + 21 - kid * 3, 109]], 5, "#4a2f20"); dot(ctx, cx, 109, 3.4, GOLD, 1.4); } else line(ctx, [[cx - 12 + kid, 105], [cx, 108], [cx + 12 - kid, 105]], 3.4, trim);
  if (f.dress === "royal") blob(ctx, whole([[0, 88], [9, 78, 1], [23, 83], [26, 93], [12, 97], [0, 99]]), CREAM); else blob(ctx, whole([[0, 88, 1], [9, 78, 1], [14, 81], [0, 94, 1]]), trim, 1.8);
}

function hands(ctx: Ctx, f: Face, s: Shape) {
  if (f.age < 12 && !S.figure) return;
  const m = f.sex === "m", wide = S.figure ? (m ? 24 : 19) - s.kid * 4 : m ? 42 : 32, key = f.expr === "calm" ? f.rest ?? "plain" : f.expr, sleeve = mix(f.colour.dark, m ? INK : f.colour.main, 0.3), z = S.figure ? 0.95 - s.kid * 0.2 : m ? 1.12 : 0.98, fat = S.figure ? 12.4 - s.kid * 2 : 15.4;
  for (const [x, y, turn, curl, spread] of GESTURE[key]) {
    const d = x < 50 ? -1 : 1, arm: V[] = [[50 + d * (wide - 5), 96], [50 + d * (wide + (S.figure ? 9 : 3)), S.figure ? 110 : 124], [x, y + 3]];
    if (S.line) line(ctx, arm, fat, edge(sleeve));
    line(ctx, arm, fat - 4.2 * S.line, d > 0 ? mix(sleeve, "#0d0710", 0.25) : sleeve);
    ctx.save();
    ctx.translate(x, y); ctx.rotate(turn * Math.PI / 180); ctx.scale(z * -d, z);
    const skin = d > 0 ? mix(s.skin, s.shade, 0.35) : s.skin, seam = edge(skin);
    /** A finger is one fat line on top of a fatter one. */
    const digit = (v: V[], w: number) => { line(ctx, v, w + 2.6 * Math.max(0.35, S.line), seam); line(ctx, v, w, skin); };
    if (curl < 1) for (let i = 0; i < 4; i++) { const bx = -4.2 + i * 2.8, q = (i - 1.5) * spread * Math.PI / 180, len = [6, 8.2, 8.6, 7.2][i] * (1 - curl); digit([[bx, -8], [bx + Math.sin(q) * len, -9.4 - Math.cos(q) * len]], 2.7); }
    blob(ctx, [[-5, 1], [-5.8, -6], [-5, -10.6], [0, -11.4], [5, -10.6], [5.8, -6], [5, 1]], skin, 1.9);
    if (curl < 1) { digit([[4.4, -3.4], [8.4, -7], [9.2, -11.4]], 2.9); blob(ctx, [[0, -1], [4.6, -2], [5, -6], [1, -8]], skin, 0); }
    else { for (let i = 0; i < 4; i++) digit([[-4 + i * 2.7, -11], [-4 + i * 2.7, -6.6]], 2.1); digit([[5.4, -3], [1.4, -4.4], [-2, -3.8]], 2.6); }
    blob(ctx, [[-7, -0.6, 1], [7, -0.6, 1], [7.6, 5, 1], [-7.6, 5, 1]], mix(f.colour.light, CREAM, 0.6), 2);
    ctx.restore();
  }
}

function outline(f: Face, s: Shape): V[] {
  const { w, top, chin, jaw, ch } = s, square = f.sex === "m" && f.genes.jaw > 0.6 && !s.kid, cheek = 0.95 + (f.genes.face - 0.5) * 0.07 + s.kid * 0.05 - s.old * 0.03;
  return whole([[0, top - 1], [w * 0.72, top + 3], [w, 42], [w * cheek, 57], square ? [w * jaw + 1, 68.5, 1] : [w * jaw + 0.6, 68], [ch, chin], [0, chin + (square ? 0.4 : 1.2)]]);
}

function head(ctx: Ctx, f: Face, s: Shape, a: Act) {
  const { w, eyeY, eyeGap, chin, shade, skin, kid, old, girl } = s, g = f.genes, cx = 50;
  // Ears.
  if (f.dress !== "cloister") for (const d of [-1, 1]) {
    if (S.turn > 3 && d < 0) continue;
    const e = 3.2 + g.ear * 3.4 - (S.turn > 3 ? 1.4 : 0);
    blob(ctx, flip([[w - 2, 47], [w + e * 0.8, 45.5 - g.ear], [w + e, 50], [w + e * 0.55, 57], [w - 2, 59.5]], d), d > 0 ? shade : skin, 2);
    ink(ctx, flip([[w + e * 0.62, 49], [w + 1.2, 51], [w + e * 0.4, 55]], d), [0.4, 1.3, 0.3], mix(shade, INK, 0.4));
  }
  const side = S.turn * (1 - kid * 0.4), o = outline(f, s).map(([x, y, c]): V => { const q = x - side * 0.5 * Math.max(0, Math.min(1, (y - 40) / 34)); return c ? [q, y, 1] : [q, y]; });
  blob(ctx, o, skin, 0);
  ctx.save();
  trace(ctx, o, true);
  ctx.clip();
  // The one hard shadow, which follows the cheekbone.
  shadow(ctx, [[cx + w * 0.7, 18, 1], [cx + w * 0.62, 42], [cx + w * 0.78, 53], [cx + w * 0.44, 65], [cx + 3, chin - 1.4], [cx - 3, chin + 6, 1], [cx + 40, 100, 1], [cx + 40, 18, 1]], shade, skin);
  const hot = f.expr === "love" ? 0.52 : f.expr === "glad" ? 0.34 : f.expr === "angry" ? 0.3 : kid > 0.3 ? 0.34 : girl && s.fair > 0.45 && f.expr !== "ill" && f.expr !== "dead" ? 0.2 : 0;
  if (hot && !S.print) for (const d of [-1, 1]) { ctx.save(); ctx.translate(cx + d * (eyeGap + 3.4), eyeY + 9.4); ctx.rotate(d * -0.3); ctx.scale(1, 0.56); dot(ctx, 0, 0, 5, mix(d > 0 ? shade : skin, BLUSH, hot)); ctx.restore(); }
  if (g.freckle > 0.72) for (const [x, y] of [[-12, 8.5], [-8.6, 10.6], [-13.6, 11.6], [-10, 13], [8.6, 8.5], [12, 10.4], [7.6, 11.6]] as P[]) dot(ctx, cx + x, eyeY + y, 0.85, mix(skin, "#7a3614", 0.55));
  if (s.fair < 0.2 && !kid) dot(ctx, cx + (own(f.seed, 9) > 0.5 ? 8 : -9), eyeY + 15 + own(f.seed, 8) * 5, 1.35, mix(shade, INK, 0.45));
  const beard = whiskers(f);
  // Stubble and beards sit on the face, under the mouth.
  if (beard === 1) blob(ctx, [...flip([[w + 2, 56], [w * 0.82, 62], [w * 0.4, 63], [0, 65.4]], 1), ...flip([[w * 0.4, 63], [w * 0.82, 62], [w + 2, 56], [w + 4, 100, 1]], -1), [cx + w + 4, 100, 1]], mix(skin, s.hair, 0.36), 0);
  ctx.restore();
  blob(ctx, o, null, 2.3, skin);
  if (beard > 1) drawBeard(ctx, s, beard);

  ctx.save();
  ctx.translate(-side * 0.85, 0);
  // Nose: five families of them.
  const kind = at([0, 1, 2, 3, 4], g.nose), big = S.push > 1.5 ? 1 : 0, long = 12 + (kind > 1 ? 1.4 : 0) - kid * 4 + big * (g.nose * 5 - 0.5), ny = eyeY + long, nw = (2.4 + g.nose * 2.6) * (1 + big * 0.9) - kid * 0.8, bone = mix(shade, INK, 0.72);
  const ridge: V[] = kind === 0 ? [[cx + 1.4, ny - 6], [cx + 1.8, ny - 3.4], [cx + nw + 0.8, ny - 1.4]] : kind === 1 ? [[cx + 1.4, eyeY + 1.4], [cx + 2, ny - 4], [cx + nw + 0.8, ny - 1.6]]
    : kind === 2 ? [[cx + 1.6, eyeY], [cx + 2.8, ny - 5], [cx + nw + 1.2, ny - 1.6]] : kind === 3 ? [[cx + 1.4, eyeY], [cx + 4.6, eyeY + 5.4], [cx + nw + 0.8, ny - 1]] : [[cx + 1.6, eyeY + 0.4], [cx + 5.4, eyeY + 6], [cx + nw + 1.6, ny + 0.4]];
  ctx.save();
  if (S.turn > 3) { ctx.translate(100 - side * 0.45, 0); ctx.scale(-1, 1); }
  blob(ctx, [...ridge.map(([x, y]): V => [x, y]), [cx + nw - 0.6, ny + 1, 1], [cx - 0.4, ny + 0.6], [cx + 0.6, ny - 5]], shade, 0);
  if (kind || !girl) ink(ctx, ridge, [0.3, kid > 0.4 ? 1 : 1.7, 1.5], bone);
  ink(ctx, [[cx + nw + (kind > 2 ? 1 : 0.6), ny - 1.4], [cx + nw - 0.6, ny + 0.9], [cx + 0.4, ny + (kind === 4 ? 2 : 1.4)], [cx - nw * 0.8, ny + 0.4], [cx - nw - 0.4, ny - 1.2]], [1.2, 1.9, 0.4], bone);

  ctx.restore();
  mouth(ctx, f, s, beard);

  // Brows carry most of the acting.
  const thick = (1.9 + g.brow * 2.3) * (S.push > 1.5 ? 1.35 : 1) - kid * 0.9 + (girl ? -0.8 : 0.5 * (1 - kid)) + old * (girl ? 0 : 0.8), by = eyeY - 7.6 - kid, ink2 = mix(s.dark, INK, 0.35 - old * 0.3);
  for (const d of [-1, 1]) {
    const up = d > 0 ? -a.cock : a.cock * 0.12, [i, m, e] = a.brow, z = s.tilt * 0.35;
    ink(ctx, flip([[eyeGap - 5.4, by + i + up * 0.6], [eyeGap - 0.4, by - 1.5 + m + up], [eyeGap + 6.4, by + 0.9 + e + up * 0.7 - z]], d), [thick * 0.75, thick * 1.12, 0.3], ink2);
  }
  // Two lines between them, when it matters.
  if (f.expr === "angry" || f.expr === "calm" && f.rest === "stern" && !kid) for (const d of [-1, 1]) ink(ctx, flip([[1.5, by - 1.6], [1.1, by + 2.4]], d), [0.3, 1.1, 0.3], bone);
  if (f.expr === "grief" || f.expr === "fear") ink(ctx, [[cx - 5, by - 5.6], [cx, by - 6.6], [cx + 5, by - 5.6]], [0.3, 1.1, 0.3], bone);

  // Years.
  if (old > 0.04) {
    ctx.globalAlpha = Math.min(1, old * 1.5);
    const wr = mix(shade, INK, 0.36);
    for (const d of [-1, 1]) {
      ink(ctx, flip([[eyeGap - 4, eyeY + 6.4], [eyeGap + 1, eyeY + 8.2], [eyeGap + 5, eyeY + 6.6]], d), [0.3, 1.2, 0.3], wr);
      ink(ctx, flip([[nw + 3, ny - 1], [nw + 6, ny + 3], [nw + 6.6, ny + 7]], d), [0.4, 1.4, 0.3], wr);
      if (old > 0.35) for (const k of [0, 1]) ink(ctx, flip([[eyeGap + 7, eyeY - 0.6 + k * 2.4], [eyeGap + 9.6, eyeY - 2 + k * 4]], d), [0.9, 0.9, 0.2], wr);
      if (old > 0.6) ink(ctx, flip([[w * s.jaw - 2.4, 66], [w * s.jaw - 3.4, 71], [s.ch + 2, chin - 2.6]], d), [0.3, 1.2, 0.3], wr);
    }
    ink(ctx, [[cx - 9, 38], [cx - 3, 36.6], [cx + 4, 37.4], [cx + 9, 36.8]], [0.3, 1.2, 0.3], wr);
    if (old > 0.5) ink(ctx, [[cx - 7, 34.4], [cx, 33.2], [cx + 7, 34]], [0.3, 1.1, 0.3], wr);
    ctx.globalAlpha = 1;
  }
  if (f.scar) { ink(ctx, [[cx - 14, 41], [cx - 9.6, 51], [cx - 7, 64]], [0.6, 3.2, 0.6], mix(skin, "#a3202a", 0.62)); for (const k of [0.25, 0.5, 0.75]) ink(ctx, [[cx - 14 + 7 * k - 2.4, 42 + 22 * k], [cx - 14 + 7 * k + 2.6, 41 + 22 * k]], [0.4, 1.3, 0.4], INK); }
  ctx.restore();
  if (f.expr === "fear" || f.expr === "ill") { const x = cx - w + 3.4, y = 41; blob(ctx, [[x, y - 3.4, 1], [x + 1.9, y + 0.6], [x, y + 2.4], [x - 1.9, y + 0.6]], "#8fd0f2", 1.1); }
}

function mouth(ctx: Ctx, f: Face, s: Shape, beard: number) {
  const cx = 50, y = s.eyeY + 18.8 - s.kid * 5, k = 5 + f.genes.mouth * 3 - s.kid * 1.2, painted = s.girl && s.kid < 0.2, lip = painted ? mix(LIP, s.skin, 0.12 + s.old * 0.3) : mix(s.shade, INK, 0.78), full = 0.9 + f.genes.mouth * 1.5, fold = mix(s.shade, INK, 0.5);
  /** A shut mouth: corners at l and r, middle at m, all up being negative. */
  const shut = (l: number, m: number, r: number, wide = 1) => {
    const a: V = [cx - k * wide, y + l], b: V = [cx + k * wide, y + r];
    if (painted) { blob(ctx, [[a[0], a[1], 1], [cx - 2, y + m - full], [cx, y + m - full * 0.55], [cx + 2, y + m - full], [b[0], b[1], 1], [cx + 1.6, y + m + full * 1.5], [cx - 1.6, y + m + full * 1.5]], lip, 0); ink(ctx, [a, [cx, y + m + 0.2], b], [0.5, 1.1, 0.5], mix(lip, INK, 0.7)); }
    else { ink(ctx, [a, [cx, y + m], b], [1.3, 2, 1.3], lip); if (!s.kid && beard < 3) ink(ctx, [[cx - 2.6, y + m + 3.2], [cx, y + m + 3.8], [cx + 2.6, y + m + 3.2]], [0.3, 1.2, 0.3], fold); }
  };
  const crease = (d: number, up = 0) => ink(ctx, flip([[k + 1.6, y - 4 + up], [k + 3, y - 1 + up], [k + 2, y + 1.8 + up]], d), [0.3, 1.2, 0.3], fold);
  /** An open one, with whatever is inside it. */
  const open = (v: V[], teeth: P[] | null, tongue: boolean) => {
    blob(ctx, v, "#6d1220", 0);
    ctx.save(); trace(ctx, v, true); ctx.clip();
    if (tongue) { ctx.save(); ctx.translate(cx, y + 6); ctx.scale(1.3, 0.8); dot(ctx, 0, 0, 3.6, "#d85a62"); ctx.restore(); }
    if (teeth) poly(ctx, teeth, "#fff8ec", 0);
    ctx.restore();
    trace(ctx, v, true); ctx.lineWidth = painted ? 2 : 1.7; ctx.strokeStyle = painted ? lip : edge("#6d1220"); ctx.stroke();
  };
  switch (f.expr) {
    case "glad": open([[cx - k * 1.15, y - 2.4, 1], [cx, y - 1], [cx + k * 1.15, y - 2.4, 1], [cx + k * 0.62, y + 3.4], [cx, y + 5], [cx - k * 0.62, y + 3.4]], [[cx - 12, y - 4], [cx + 12, y - 4], [cx + 12, y + 0.9], [cx - 12, y + 0.9]], true); for (const d of [-1, 1]) crease(d, -1.4); break;
    case "love": shut(-2, 1.5, -2, 1.05); for (const d of [-1, 1]) ink(ctx, flip([[k * 1.05 - 0.4, y - 3.4], [k * 1.05 + 1.2, y - 1.6]], d), [0.3, 1.1, 0.3], fold); break;
    case "angry": {
      const v: V[] = [[cx - k * 1.05, y + 3.2, 1], [cx - k * 0.7, y - 1.4], [cx, y - 2.2], [cx + k * 0.7, y - 1.4], [cx + k * 1.05, y + 3.2, 1], [cx, y + 2.2]];
      open(v, [[cx - 14, y - 5], [cx + 14, y - 5], [cx + 14, y + 6], [cx - 14, y + 6]], false);
      for (const x of [-3.2, 0, 3.2]) line(ctx, [[cx + x, y - 1.6], [cx + x, y + 1.9]], 0.8, "#8d7f70"); ink(ctx, [[cx - k, y + 0.8], [cx, y + 0.1], [cx + k, y + 0.8]], [0.3, 1, 0.3], INK); for (const d of [-1, 1]) crease(d); break;
    }
    case "sly": shut(1, 0.9, -3.2, 1.08); crease(1, -2.4); break;
    case "grief": shut(2.8, -0.6, 2.8, 0.9); ink(ctx, [[cx - 3, y + 4.4], [cx, y + 3.5], [cx + 3, y + 4.4]], [0.3, 1.2, 0.3], fold); break;
    case "fear": open([[cx, y - 2.6], [cx + 3.8, y - 0.4], [cx + 3.2, y + 4.4], [cx, y + 5.6], [cx - 3.2, y + 4.4], [cx - 3.8, y - 0.4]], [[cx - 6, y - 4], [cx + 6, y - 4], [cx + 6, y - 0.8], [cx - 6, y - 0.8]], false); break;
    case "ill": ink(ctx, [[cx - k * 0.9, y + 1.2], [cx - k * 0.4, y - 0.5], [cx + k * 0.1, y + 1.4], [cx + k * 0.5, y - 0.2], [cx + k * 0.9, y + 1.2]], [1, 1.8, 1], lip); break;
    case "dead": shut(0.6, 0, 0.6, 0.85); break;
    default: switch (f.rest) {
      case "warm": shut(-1.5, 1.1, -1.5); break;
      case "stern": shut(1.4, -0.4, 1.4, 0.92); break;
      case "smirk": shut(0.6, 0.7, -2); crease(1, -1.4); break;
      case "wistful": shut(-0.4, 0.3, -0.4, 0.78); break;
      case "haughty": shut(1.2, -0.6, 0.4, 0.84); break;
      case "wary": shut(1, 0.1, 0.4, 0.8); break;
      default: shut(-0.3, 0.7, -0.3, 0.94);
    }
  }
  if (beard > 1 && beard !== 5) { // the moustache goes over the top of it
    const up = beard === 2 ? 2.6 : 0.6;
    for (const d of [-1, 1]) blob(ctx, flip([[0.2, y - 4.4], [4.6, y - 4.8], [k + 2.6, y - 1 - up * 0.4], [k + 4.4, y - up, 1], [5, y - 1], [0.2, y - 1.6]], d), d > 0 ? s.dark : s.hair, 1.3);
  }
}

// ---- hair --------------------------------------------------------------------------

/** 0 none, 1 stubble, 2 moustache, 3 goatee, 4 short beard, 5 chinstrap, 6 full beard, 7 long beard. */
function whiskers(f: Face): number {
  const b = f.genes.beard;
  if (f.sex === "f" || f.age < 20 || b < 0.36 || f.dress === "cloister") return 0;
  if (f.age < 25) return b < 0.6 ? 1 : b < 0.8 ? 3 : 4;
  return b < 0.46 ? 1 : b < 0.54 ? 2 : b < 0.64 ? 3 : b < 0.76 ? 4 : b < 0.81 ? 5 : b < 0.92 || f.age < 40 ? 6 : 7;
}
function drawBeard(ctx: Ctx, s: Shape, kind: number) {
  const cx = 50, { w, chin, hair, dark } = s, y = s.eyeY + 18.8, j = w * s.jaw;
  if (kind === 2) return;
  const fall = kind === 7 ? 17 : kind === 6 ? 8 : 3;
  if (kind === 3) { blob(ctx, whole([[0, y + 2.6], [5.4, y - 1, 1], [6.4, y + 4], [4.4, chin + 1], [0, chin + 5.4, 1]]), hair, 1.8); blob(ctx, [[cx + 1, y + 4], [cx + 6, y + 1], [cx + 5.4, chin], [cx + 0.6, chin + 4.4, 1]], dark, 0); return; }
  if (kind === 5) { blob(ctx, whole([[0, chin - 3.4], [s.ch, chin - 4], [j - 2.4, 66], [w - 2, 52, 1], [w + 1, 52, 1], [j + 1.8, 69], [s.ch + 1.4, chin + 1.6], [0, chin + 3]]), hair, 1.8); return; }
  const v = whole([[0, y + 3.4], [5.8, y + 2.6], [7.6, y - 2.4], [w * 0.74, y - 5.6], [w * 0.98, 53, 1], [w + 1.4, 60], [j + 2.8, 70], [s.ch + 4.4, chin + fall * 0.5], [0, chin + fall, kind === 7 ? 1 : undefined]]);
  blob(ctx, v, hair, 0);
  ctx.save(); trace(ctx, v, true); ctx.clip();
  blob(ctx, [[cx + w * 0.8, 48, 1], [cx + w * 0.62, 62], [cx + 4, chin + 1], [cx + 1, chin + 24, 1], [cx + 40, 110, 1], [cx + 40, 48, 1]], dark, 0);
  for (const x of [-9, -4.6, 0.4, 6]) ink(ctx, [[cx + x, y + 6], [cx + x * 0.8, chin + fall * 0.4], [cx + x * 0.5, chin + fall - 1]], [0.3, 1.2, 0.3], x > 2 ? mix(dark, INK, 0.4) : dark);
  ctx.restore();
  blob(ctx, v, null, 2.1, hair);
}

interface Cut { back?: (c: Ctx) => void; front: (c: Ctx) => void }
/** Ten ways for her and nine for him. It is inherited, like everything else. */
function barber(f: Face, s: Shape): Cut {
  const { w, top: t, hair, dark, shine, old } = s, g = f.genes, cx = 50;
  /** A shape, its dark side, a few strands and its outline. */
  const lock = (c: Ctx, v: V[], strands: V[][] = [], shadeFrom = cx + w * 0.42, sheen: V[] | null = null) => {
    blob(c, v, hair, 0);
    c.save(); trace(c, v, true); c.clip();
    shadow(c, [[shadeFrom, -10, 1], [shadeFrom + 3, 24], [shadeFrom - 2, 60], [shadeFrom + 1, 120, 1], [120, 120, 1], [120, -10, 1]], dark, hair);
    if (sheen) ink(c, sheen, [0.4, 2.4, 0.4], shine);
    for (const q of strands) ink(c, q, [0.3, 1.4, 0.3], q[0][0] > shadeFrom ? mix(dark, INK, 0.45) : dark);
    c.restore();
    blob(c, v, null, 2.3, hair);
  };
  const curls = (c: Ctx, at: [number, number, number][]) => {
    for (const [x, y, r] of at) dot(c, x, y, r + (S.line ? 1.25 : 0.5), S.line ? edge(hair) : mix(dark, INK, 0.2));
    for (const [x, y, r] of at) dot(c, x, y, r, x > cx + w * 0.45 ? dark : hair);
    for (const [x, y, r] of at) { c.beginPath(); c.arc(x, y, r * 0.55, 3.4, 5.6); c.lineWidth = 1.2; c.strokeStyle = x > cx + w * 0.45 ? mix(dark, INK, 0.4) : dark; c.stroke(); }
  };
  const sheen = (y: number): V[] => [[cx - w * 0.66, y + 4], [cx - w * 0.3, y], [cx + w * 0.1, y - 0.6]];

  if (s.girl) {
    const style = Math.min(9, Math.floor(g.curl * 10)), len = f.age < 9 ? 76 : 90 - old * 8;
    const parted = (x: number, drop: number): V[] => [[cx - w - 2.4, 50, 1], [cx - w - 3.4, 36], [cx - w * 0.62, t - 6], [cx + x, t - 9.5], [cx + w * 0.7, t - 5], [cx + w + 3.4, 36], [cx + w + 2.4, 50, 1], [cx + w - 1.6, 43], [cx + w * 0.55, 34 + drop], [cx + x, t + 2.4, 1], [cx - w * 0.5, 34 + drop], [cx - w + 1.4, 43]];
    const comb = (x: number): V[][] => [[[cx + x, t - 8], [cx + x - 8, t - 2], [cx - w, 38]], [[cx + x, t - 8], [cx + x + 7, t - 2], [cx + w - 1, 38]]];
    const straight = (y: number, out: number): V[] => whole([[0, t - 8], [w + 3, 32], [w + out, 58], [w + out + 1.4, y - 6], [w + out - 2, y, 1], [0, y - 3]]);
    switch (style) {
      case 0: return { // two plaits
        back: (c) => { for (const d of [-1, 1]) for (let i = 0; i < 5; i++) { const y = 60 + i * 8, x = w + 2.4 + i * 1.1, z = 5.4 - i * 0.35; blob(c, flip([[x - z, y - 1], [x, y - 3.4], [x + z, y - 1], [x + z * 0.5, y + 6], [x, y + 7.6, 1], [x - z * 0.5, y + 6]], d), d > 0 ? dark : hair, 1.9); } for (const d of [-1, 1]) blob(c, flip([[w - 1, 98], [w + 11, 97], [w + 10, 101], [w, 102]], d), f.colour.light, 1.8); },
        front: (c) => { for (const d of [-1, 1]) blob(c, flip([[w - 2, 40], [w + 4.4, 44], [w + 5, 56], [w + 1, 63], [w - 2, 52]], d), d > 0 ? dark : hair, 2); lock(c, parted(0, 0), comb(0), undefined, sheen(t - 3)); } };
      case 1: return { // a bun on top
        back: (c) => { lock(c, whole([[0, 2], [9, 5], [11.6, 13], [8, 21], [0, 23]]), [[[43, 8], [50, 14], [57, 9]], [[42, 15], [50, 19], [58, 15]]], cx + 4); lock(c, whole([[0, t - 6], [w + 2.4, 34], [w + 1.6, 58], [w - 5, 66], [0, 66]])); },
        front: (c) => lock(c, [[cx - w - 1.6, 48, 1], [cx - w - 2.4, 33], [cx - 11, t - 6], [cx + 1, t - 8.6], [cx + 13, t - 5], [cx + w + 2.4, 34], [cx + w + 1.6, 48, 1], [cx + w - 2, 38], [cx + 8, 31], [cx - 8, 31], [cx - w + 2, 38]], [[[cx - 12, 32], [cx - 7, t - 2], [cx - 3, t - 7]], [[cx - 2, 31], [cx, t], [cx + 1, t - 7]], [[cx + 11, 32], [cx + 8, t - 2], [cx + 5, t - 7]]], undefined, null) };
      case 2: return { back: (c) => lock(c, straight(len, 5), [[[cx - w - 1, 50], [cx - w - 3, 70], [cx - w - 1, 88]], [[cx + w + 2, 50], [cx + w + 4, 70], [cx + w + 1, 88]]]), front: (c) => lock(c, parted(0, 0.6), comb(0), undefined, sheen(t - 2)) }; // long, straight, parted
      case 3: return { // long waves, over to one side
        back: (c) => lock(c, [[cx, t - 8], [cx + w + 4, 34], [cx + w + 3, 48], [cx + w + 9, 60], [cx + w + 5, 72], [cx + w + 10, len - 4], [cx + w - 1, len + 4, 1], [cx, len - 4], [cx - w + 1, len + 3, 1], [cx - w - 9, len - 5], [cx - w - 5, 71], [cx - w - 9, 58], [cx - w - 3, 47], [cx - w - 4, 34]], [[[cx - w - 2, 50], [cx - w - 5, 60], [cx - w - 1, 72], [cx - w - 4, 84]], [[cx + w + 2, 52], [cx + w + 5, 62], [cx + w + 1, 74], [cx + w + 5, 85]]]),
        front: (c) => lock(c, [[cx - w - 3, 52, 1], [cx - w - 4.4, 36], [cx - w * 0.7, t - 6], [cx - 6, t - 10], [cx + w * 0.6, t - 7], [cx + w + 4.4, 34], [cx + w + 3.4, 54, 1], [cx + w - 0.6, 46], [cx + w * 0.5, 37], [cx - 7, t + 2, 1], [cx - w * 0.7, 36], [cx - w + 0.6, 45]], [[[cx - 6, t - 8], [cx + 6, t - 1], [cx + w, 40]], [[cx - 6, t - 8], [cx + 3, t + 2], [cx + w * 0.7, 37]]], undefined, sheen(t - 3)) };
      case 4: { const ring = (n: number, r: number, a0: number, a1: number, R: number, z: number): [number, number, number][] => Array.from({ length: n }, (_, i) => { const q = a0 + (a1 - a0) * i / (n - 1); return [cx + Math.cos(q) * R, 45 - Math.sin(q) * R * z, r] as [number, number, number]; }); // a cloud of curls
        return { back: (c) => { blob(c, whole([[0, 16], [w + 7, 34], [w + 9, 60], [w, 74], [0, 76]]), dark, 0); curls(c, [...ring(11, 7.4, -0.75, Math.PI + 0.75, w + 7, 1.12), [cx - w - 4, 68, 7], [cx + w + 4, 68, 7]]); }, front: (c) => curls(c, [...ring(7, 5.8, 0.42, Math.PI - 0.42, w + 0.5, 0.96), ...ring(5, 5, 0.8, Math.PI - 0.8, w - 4, 1)]) }; }
      case 5: return { // a bob, and a fringe
        back: (c) => lock(c, whole([[0, t - 8], [w + 4, 34], [w + 6.4, 56], [w + 5, 68, 1], [w - 4, 70], [0, 66]])),
        front: (c) => lock(c, [[cx - w - 4, 62, 1], [cx - w - 5, 40], [cx - w * 0.7, t - 6], [cx, t - 9.6], [cx + w * 0.7, t - 6], [cx + w + 5, 40], [cx + w + 4, 62, 1], [cx + w - 0.6, 52], [cx + w - 2, 41, 1], [cx + 6, 40], [cx + 1, 41.4, 1], [cx - 6, 40], [cx - w + 2, 41, 1], [cx - w + 0.6, 52]], [[[cx - 9, 40], [cx - 8, 32], [cx - 3, t - 6]], [[cx + 1, 41], [cx + 1, 32], [cx, t - 6]], [[cx + 9, 40], [cx + 8, 32], [cx + 4, t - 6]]], undefined, sheen(t - 3)) };
      case 6: return { // a braid worn as a crown
        back: (c) => lock(c, whole([[0, t - 5], [w + 2.4, 36], [w + 3.6, 58], [w + 1, 68, 1], [w - 5, 64], [0, 64]])),
        front: (c) => { lock(c, parted(0, 1), comb(0)); for (let i = 0; i < 9; i++) { const q = Math.PI * (0.06 + 0.11 * i), x = cx + Math.cos(q) * (w + 1.4), y = 38 - Math.sin(q) * (w * 0.98 - 1), z = i % 2 ? 0.5 : -0.5; c.save(); c.translate(x, y); c.rotate(-q + Math.PI / 2 + z); c.scale(1.35, 0.86); dot(c, 0, 0, 4.2, x > cx + 6 ? dark : hair, 1.7); c.restore(); } } };
      case 7: return { // a tail over one shoulder
        back: (c) => lock(c, whole([[0, t - 7], [w + 3, 34], [w + 2.6, 56], [w - 3, 64], [0, 64]])),
        front: (c) => { lock(c, [[cx - w - 2, 50], [cx - w - 7, 60], [cx - w - 5, 74], [cx - w - 9, 86], [cx - w - 1, 99, 1], [cx - w + 7, 84], [cx - w + 2.4, 72], [cx - w + 2, 60]], [[[cx - w - 2, 62], [cx - w - 1, 76], [cx - w - 2, 92]]], cx + 40); blob(c, [[cx - w - 6, 59], [cx - w + 2.6, 57], [cx - w + 2.8, 61], [cx - w - 6, 63.4]], f.colour.light, 1.6); lock(c, [[cx - w - 2.6, 54, 1], [cx - w - 3.6, 36], [cx - w * 0.6, t - 6], [cx + 5, t - 9.6], [cx + w * 0.8, t - 4], [cx + w + 3, 36], [cx + w + 2, 50, 1], [cx + w - 1.6, 40], [cx + 7, t + 3, 1], [cx - w * 0.3, 36], [cx - w + 1, 44]], [[[cx + 7, t - 6], [cx - 4, t], [cx - w, 40]]], undefined, sheen(t - 2)); } };
      case 8: return { back: (c) => { for (const d of [-1, 1]) lock(c, flip([[w - 4, 38], [w + 7, 37], [w + 12, 46], [w + 9, 56], [w, 58], [w - 4, 50]], d), [flip([[w + 1, 42], [w + 7, 47], [w + 2, 53]], d)], d > 0 ? cx : cx + 60); }, front: (c) => lock(c, parted(0, -0.6), comb(0), undefined, sheen(t - 3)) }; // a coil over each ear
      default: return { // swept up and back, off the face
        back: (c) => lock(c, [[cx - w - 1, 44], [cx - w + 1, t], [cx - 6, t - 14], [cx + 10, t - 15], [cx + w + 4, t - 2], [cx + w + 7, 44], [cx + w + 4, 62], [cx + w - 4, 70], [cx, 64], [cx - w + 3, 58]]),
        front: (c) => lock(c, [[cx - w - 1.4, 47, 1], [cx - w - 1.6, 34], [cx - w * 0.6, t - 8], [cx + 2, t - 14.6], [cx + w * 0.8, t - 9], [cx + w + 2.6, 34], [cx + w + 1.4, 47, 1], [cx + w - 1.6, 36], [cx + 6, t + 2.6], [cx - w * 0.5, t + 3.4], [cx - w + 1.4, 38]], [[[cx - w * 0.6, t + 3], [cx - 4, t - 5], [cx + 5, t - 13]], [[cx, t + 2], [cx + 5, t - 5], [cx + 10, t - 11]], [[cx + 9, t + 3], [cx + 12, t - 3], [cx + 14, t - 8]]], undefined, null) };
    }
  }

  const style = Math.min(8, Math.floor(g.curl * 9)), thin = old > 0.4 && g.ear + g.curl * 0.6 < 0.95;
  if (thin) return { // what is left
    front: (c) => { for (const d of [-1, 1]) { blob(c, flip([[w - 3, 37], [w + 2, 35], [w + 4.6, 42], [w + 4, 52], [w + 0.6, 56, 1], [w - 1.4, 47]], d), d > 0 ? dark : hair, 2); } if (old < 0.75) for (const x of [-4, 0.6, 5]) ink(c, [[cx + x - 5, t + 3.6], [cx + x, t - 1.6], [cx + x + 6, t + 2.6]], [0.3, 1.3, 0.3], dark); } };
  const side = (drop: number): V[] => [[w + 1.6, drop, 1], [w + 2.4, 34]];
  const R = flip(side(47), 1), L = flip(side(47), -1).reverse();
  switch (f.age < 14 && style === 6 ? 0 : style) {
    case 0: return { front: (c) => lock(c, [...L, [cx - w * 0.74, t - 5], [cx, t - 8], [cx + w * 0.74, t - 5], ...[...R].reverse(), [cx + w - 1.6, 38], [cx + w * 0.7, 33.4, 1], [cx, 32], [cx - w * 0.7, 33.4, 1], [cx - w + 1.6, 38]], [], undefined, sheen(t - 1)) }; // cropped
    case 1: return { front: (c) => lock(c, [...L, [cx - w * 0.9, t - 3], [cx - 9, t - 9], [cx - 1, t - 17], [cx + 13, t - 17.6, 1], [cx + 11, t - 11], [cx + w, t - 5], ...[...R].reverse(), [cx + w - 1.8, 38], [cx + w * 0.62, 33], [cx - 4, 30.6], [cx - w * 0.66, 34, 1], [cx - w + 1.6, 39]], [[[cx - 8, 31], [cx - 4, t - 4], [cx + 6, t - 13]], [[cx + 1, 31], [cx + 4, t - 4], [cx + 11, t - 12]]], undefined, null) }; // a quiff
    case 2: return { front: (c) => lock(c, [...L, [cx - w - 1, t - 7, 1], [cx - w * 0.62, t - 3], [cx - w * 0.5, t - 14, 1], [cx - 3, t - 6], [cx + 1.6, t - 17, 1], [cx + 7, t - 6], [cx + w * 0.78, t - 13, 1], [cx + w * 0.82, t - 2], [cx + w + 5, t - 3, 1], ...[...R].reverse(), [cx + w - 1.6, 38], [cx + 9, 32], [cx + 6, 37, 1], [cx + 1, 31], [cx - 3, 36.4, 1], [cx - 8, 31.6], [cx - w + 1.8, 38]], [[[cx - 6, t - 2], [cx - 3, t + 3]], [[cx + 5, t - 3], [cx + 5, t + 3]]], undefined, null) }; // up like a hedge
    case 3: return { // a pageboy
      back: (c) => lock(c, whole([[0, t - 6], [w + 4, 38], [w + 5.4, 58], [w + 3, 63, 1], [0, 60]])),
      front: (c) => lock(c, [[cx - w - 3.6, 60, 1], [cx - w - 4.6, 40], [cx - w * 0.74, t - 7], [cx, t - 10.6], [cx + w * 0.74, t - 7], [cx + w + 4.6, 40], [cx + w + 3.6, 60, 1], [cx + w - 0.4, 52], [cx + w - 1.6, 40, 1], [cx, 38.6], [cx - w + 1.6, 40, 1], [cx - w + 0.4, 52]], [[[cx - 8, 38], [cx - 8, 30], [cx - 3, t - 7]], [[cx + 1, 38], [cx + 2, 30], [cx + 1, t - 7]], [[cx + 10, 38], [cx + 9, 30], [cx + 5, t - 7]]], undefined, sheen(t - 3)) };
    case 4: return { // to the shoulders
      back: (c) => lock(c, whole([[0, t - 6], [w + 4, 36], [w + 6, 58], [w + 9, 76], [w + 3, 82, 1], [0, 76]]), [[[cx - w - 2, 52], [cx - w - 4, 66], [cx - w - 3, 78]]]),
      front: (c) => lock(c, [[cx - w - 3, 58, 1], [cx - w - 4, 38], [cx - w * 0.66, t - 6], [cx - 3, t - 10], [cx + w * 0.72, t - 6], [cx + w + 4, 38], [cx + w + 3, 58, 1], [cx + w - 0.4, 46], [cx + w * 0.55, 35], [cx - 3, t + 2.6, 1], [cx - w * 0.6, 35], [cx - w + 0.4, 46]], [[[cx - 3, t - 8], [cx - 11, t], [cx - w, 42]], [[cx - 3, t - 8], [cx + 7, t], [cx + w, 42]]], undefined, sheen(t - 3)) };
    case 5: { const q: [number, number, number][] = []; for (let i = 0; i < 9; i++) { const a = Math.PI * (0.02 + i * 0.12); q.push([cx + Math.cos(a) * (w + 0.6), 40 - Math.sin(a) * (w * 0.92), 5.2]); } for (let i = 0; i < 5; i++) q.push([cx - 12 + i * 6, t + 3.4 - (i % 2) * 1.6, 4.6]); return { front: (c) => curls(c, q) }; } // curls
    case 6: return { front: (c) => lock(c, [...L, [cx - w * 0.8, t - 3], [cx - 2, t - 8.6], [cx + w * 0.8, t - 3], ...[...R].reverse(), [cx + w - 1.4, 37], [cx + w * 0.74, 30, 1], [cx + 7, t + 1], [cx, t + 4.4, 1], [cx - 7, t + 1], [cx - w * 0.74, 30, 1], [cx - w + 1.4, 37]], [[[cx - 9, t + 2], [cx - 6, t - 3], [cx - 3, t - 7]], [[cx + 9, t + 2], [cx + 6, t - 3], [cx + 3, t - 7]]], undefined, null) }; // slicked back to a point
    case 7: return { front: (c) => lock(c, [...L, [cx - w * 0.8, t - 5], [cx - 8, t - 8], [cx + 6, t - 11], [cx + w + 1, t - 3], [cx + w + 4.6, 35], [cx + w + 3, 46, 1], [cx + w - 1.4, 40], [cx + 7, 37.4], [cx - 8, t + 3, 1], [cx - w * 0.7, 33], [cx - w + 1.6, 39]], [[[cx - 8, t - 6], [cx + 3, t - 2], [cx + w, 37]], [[cx - 8, t - 5], [cx + 1, t + 2], [cx + 9, 36]]], undefined, sheen(t - 4)) }; // parted at the side
    default: return { // long, and tied back
      back: (c) => { lock(c, [[cx + 6, 44], [cx + w + 7, 48], [cx + w + 11, 66], [cx + w + 6, 84, 1], [cx + w - 2, 72], [cx + 6, 60]], [[[cx + w + 4, 54], [cx + w + 6, 66], [cx + w + 5, 78]]]); },
      front: (c) => lock(c, [...L, [cx - w * 0.82, t - 4], [cx, t - 9], [cx + w * 0.82, t - 4], ...[...R].reverse(), [cx + w - 1.4, 37], [cx + 8, 30], [cx - 8, 30], [cx - w + 1.4, 37]], [[[cx - 9, 31], [cx - 3, t - 3], [cx + 8, t - 6]], [[cx + 1, 30], [cx + 7, t - 2], [cx + w * 0.8, t]]], undefined, null) };
  }
}

// ---- clothes -----------------------------------------------------------------------------

function clothes(ctx: Ctx, f: Face, s: Shape) {
  const { kid } = s, deepen = (h: string) => (S.line ? h : mix(h, "#2a0d1c", 0.2)), skin = deepen(s.skin), shade = deepen(s.shade), c = f.colour, cx = 50, m = f.sex === "m", r = (n: number) => own(f.seed, n);
  const wide = (m ? 42 : 32) - kid * (m ? 13 : 6), slope = 85 + kid * 2, gown = !m && f.age >= 14 && f.dress !== "cloister" && f.dress !== "stranger";
  const cloth = f.dress === "cloister" ? "#51463b" : f.dress === "royal" ? mix(c.dark, "#1a0c14", 0.12) : f.dress === "stranger" ? "#39352f"
    : m ? at([c.dark, mix(c.dark, INK, 0.45), mix(c.dark, "#3a1d10", 0.5), mix(c.dark, c.main, 0.45), mix(c.light, CREAM, 0.4)], r(1)) : at([mix(c.light, CREAM, 0.35), mix(c.light, CREAM, 0.72), mix(c.light, "#ffffff", 0.12), mix(c.light, GOLD, 0.35), mix(c.dark, INK, 0.2), mix(c.main, c.dark, 0.55)], r(1));
  const body = whole([[0, 79], [11, 79.6], [wide * 0.62, slope - 1.4], [wide - 2, slope + 5], [wide + 2, S.half ? 140 : 106, 1], [0, S.half ? 140 : 106]]), deep = mix(cloth, "#0d0710", 0.32);
  blob(ctx, body, cloth, 0);
  ctx.save(); trace(ctx, body, true); ctx.clip();
  shadow(ctx, [[cx + 5, 76, 1], [cx + 13, 84], [cx + 9, 94], [cx + 12, 142, 1], [cx + 70, 142, 1], [cx + 70, 76, 1]], deep, cloth);
  // Something to look at below the collar.
  const make = Math.floor(r(2) * 5), trim = mix(c.light, CREAM, 0.5);
  if (f.dress === "noble" || f.dress === "heir") {
    if (make === 0) for (const d of [-1, 1]) for (const k of [0, 1, 2]) ink(ctx, flip([[14 + k * 7, 82 + k * 2], [15 + k * 7.6, 92], [14 + k * 8, 104]], d), [0.6, 1.9, 0.8], d > 0 ? mix(deep, INK, 0.3) : mix(cloth, c.light, 0.35)); // slashed
    else if (make === 1) for (const d of [-1, 1]) blob(ctx, flip([[wide * 0.5, 80], [wide + 6, 86], [wide + 8, 97], [wide * 0.72, 95]], d), d > 0 ? mix(c.main, INK, 0.3) : c.main, 1.9); // shoulders in the house colour
    else if (make === 2) for (const [x, y] of [[-20, 91], [-11, 97], [11, 96], [20, 91], [-28, 98], [28, 98]] as P[]) poly(ctx, [[cx + x, y - 2.4], [cx + x + 2.2, y], [cx + x, y + 2.4], [cx + x - 2.2, y]], GOLD, 0);
  }
  ctx.restore();
  blob(ctx, body, null, 2.3, cloth);

  // Neck. A gown is open at the neck, a doublet is buttoned up to the chin.
  const nk = m ? 9.6 - kid * 2.4 : 6.4;
  if (gown) {
    const line$ = Math.floor(r(3) * 4), low: V[] = line$ === 0 ? [[17, 82.4, 1], [13, 90], [0, 93]] : line$ === 1 ? [[14, 81.4, 1], [13, 91.4, 1], [0, 91.4]] : line$ === 2 ? [[13, 81, 1], [6, 89], [0, 96, 1]] : [[25, 84.6, 1], [18, 90.6], [0, 92.4]];
    blob(ctx, whole([[0, 66], [nk, 68], [nk + 0.2, 77.6], [nk + 4, 80.8], ...low]), skin, 0);
    blob(ctx, [[cx - nk, 70, 1], [cx + nk, 68, 1], [cx + nk + 0.2, 78], [cx + nk + 3, 81], [cx + 5, 83], [cx - nk, 76.4]], shade, 0);
    for (const d of [-1, 1]) line(ctx, flip([[nk, 68], [nk + 0.2, 77.6], [nk + 4, 80.8]], d), 2, INK);
    if (f.age > 17) for (const d of [-1, 1]) ink(ctx, flip([[3, 86], [8, 84.6], [13, 84]], d), [0.4, 1.1, 0.3], shade);
    // The edge of the gown, then whatever goes above it.
    const hem = f.dress === "royal" ? CREAM : trim;
    trace(ctx, [...flip(low, -1), ...flip([...low].reverse().slice(1), 1)], false);
    if (S.line) { ctx.lineWidth = 6.4; ctx.strokeStyle = edge(house.dark); ctx.stroke(); } ctx.lineWidth = 3.2; ctx.strokeStyle = paint(hem); ctx.stroke();
    if (f.dress === "royal") for (const [x, y] of [[-14, 86], [-7, 92], [7, 92], [14, 86]] as P[]) dot(ctx, cx + x, y, 0.9, INK);
    const k = Math.floor(r(4) * 6);
    if (k === 0 || f.dress === "royal") for (let i = -4; i <= 4; i++) dot(ctx, cx + i * 2.7, 84.6 - i * i * 0.36, 1.75, "#fffaf0", 1);
    else if (k === 1) { line(ctx, [[cx - 10, 80.6], [cx, 86], [cx + 10, 80.6]], 1.7, GOLD); blob(ctx, [[cx, 84, 1], [cx + 2.8, 87.6], [cx, 90.4], [cx - 2.8, 87.6]], c.main, 1.4); }
    else if (k === 2) line(ctx, [[cx - nk, 76.6], [cx, 79.4], [cx + nk, 76.6]], 3, c.dark);
    else if (k === 3) { line(ctx, [[cx - nk, 76], [cx, 78.6], [cx + nk, 76]], 1.6, GOLD); dot(ctx, cx, 80.4, 1.9, c.main, 1.2); }
    else if (k === 4) { line(ctx, [[cx - 9.6, 80.6], [cx, 90], [cx + 9.6, 80.6]], 1.4, GOLD); poly(ctx, [[cx - 0.9, 89], [cx + 0.9, 89], [cx + 0.9, 90.8], [cx + 2.6, 90.8], [cx + 2.6, 92.4], [cx + 0.9, 92.4], [cx + 0.9, 96], [cx - 0.9, 96], [cx - 0.9, 92.4], [cx - 2.6, 92.4], [cx - 2.6, 90.8], [cx - 0.9, 90.8]], GOLD, 0); }
    return;
  }
  blob(ctx, whole([[0, 66], [nk, 67], [nk + 0.4, 80], [7, 86], [0, 88.4]]), skin, 0);
  blob(ctx, [[cx - nk, 69, 1], [cx + nk, 67, 1], [cx + nk + 0.4, 80], [cx + 6, 87], [cx + 1, 88], [cx - 2, 80], [cx - nk, 74]], shade, 0);
  for (const d of [-1, 1]) line(ctx, flip([[nk, 68], [nk + 0.4, 80]], d), 2, INK);
  if (f.dress === "royal") {
    blob(ctx, whole([[0, 88, 1], [11, 77.4, 1], [24, 82], [wide - 2, 91], [wide - 9, 102], [0, 101]]), CREAM, 2.2);
    for (const [x, y] of [[-26, 90], [-17, 86], [-14, 95], [-5, 93], [5, 95], [13, 86], [17, 95], [27, 90]] as P[]) ink(ctx, [[cx + x, y - 1.6], [cx + x, y + 3.4]], [0.4, 2.4, 0.3], INK);
    dot(ctx, cx, 91, 3.2, GOLD, 1.6); return;
  }
  if (f.dress === "cloister") { blob(ctx, whole([[0, 87], [9, 79, 1], [17, 83], [12, 93], [0, 97]]), mix(cloth, INK, 0.22), 2); if (!m) return; line(ctx, [[cx - 8, 90], [cx, 97], [cx + 8, 90]], 1.4, GOLD_DARK); return; }
  if (f.dress === "stranger") return;
  switch (Math.floor(r(5) * 7)) {
    case 0: { // a ruff
      const n = 13, top: V[] = [], low: V[] = [];
      for (let i = 0; i <= n; i++) { const x = -18 + (36 * i) / n, y = 81 - Math.abs(x) * 0.12; top.push([cx + x * 0.86, y - 4.6]); low.push([cx + x * 1.1, y + (i % 2 ? 7.6 : 4.8)]); }
      blob(ctx, [...top, ...low.reverse()], CREAM, 1.9); for (let i = 1; i < n; i++) ink(ctx, [[top[i][0], top[i][1] + 2], [cx + (-18 + (36 * i) / n) * 1.04, 84.6]], [0.3, 1.1, 0.3], "#a79f90"); break;
    }
    case 1: for (const d of [-1, 1]) blob(ctx, flip([[0, 89.6, 1], [9, 78, 1], [15, 80], [17.4, 87, 1], [6, 95, 1]], d), d > 0 ? mix(trim, INK, 0.18) : trim, 2); break; // a wide collar
    case 2: blob(ctx, whole([[0, 80], [10, 74.6, 1], [12.4, 80], [11, 88], [0, 91]]), mix(cloth, c.light, 0.3), 2); ink(ctx, [[cx, 81], [cx, 91]], [0.8, 1.3, 0.8], INK); for (const y of [93.6, 98.4]) dot(ctx, cx, y, 1.5, GOLD, 1); break; // buttoned to the chin
    case 3: { blob(ctx, whole([[0, 91], [10, 78.6, 1], [20, 80], [wide - 3, 88], [wide - 8, 99], [15, 94], [0, 101]]), mix("#6b4a32", c.dark, 0.2), 2.1); for (const [x, y] of [[-26, 90], [-18, 86], [-20, 94], [-9, 91], [10, 91], [19, 87], [21, 94], [27, 91]] as P[]) ink(ctx, [[cx + x, y - 2], [cx + x + (x > 0 ? 1.6 : -1.6), y + 2.4]], [0.3, 1.5, 0.3], "#3a2618"); break; } // fur
    case 4: line(ctx, [[cx - 16, 82.6], [cx - 9, 93], [cx, 96.4], [cx + 9, 93], [cx + 16, 82.6]], 4.4, INK); line(ctx, [[cx - 16, 82.6], [cx - 9, 93], [cx, 96.4], [cx + 9, 93], [cx + 16, 82.6]], 2.2, GOLD); dot(ctx, cx, 96.6, 3.2, c.main, 1.5); break; // a chain of office
    case 5: { blob(ctx, [[cx - wide - 3, 107, 1], [cx - wide, 90], [cx - 14, 79.6], [cx - 8, 79, 1], [cx + 4, 90], [cx + 22, 97], [cx + 30, 107, 1]], c.main, 2.2); ink(ctx, [[cx - 16, 84], [cx - 12, 94], [cx - 10, 105]], [0.4, 1.8, 0.8], c.dark); dot(ctx, cx - 7, 83, 3, GOLD, 1.6); break; } // a cloak and its pin
    default: for (const d of [-1, 1]) blob(ctx, flip([[0.6, 95, 1], [8.6, 78, 1], [13, 80], [4, 104, 1]], d), d > 0 ? mix(c.light, INK, 0.2) : c.light, 1.9); for (const y of [90, 95]) ink(ctx, [[cx - 4, y - 1], [cx, y + 0.4], [cx + 4, y - 1]], [0.4, 1.2, 0.4], INK); // laced
  }
}

/** Earrings, ribbons, circlets and combs. */
function trinkets(ctx: Ctx, f: Face, s: Shape) {
  const { w, top } = s, c = f.colour, cx = 50, r = own(f.seed, 6);
  if (s.girl && f.dress !== "cloister" && f.dress !== "stranger") {
    if (f.age < 14) { // a ribbon, until they are too old for it
      const x = cx + w * 0.6, y = top - 3, rib = mix(c.light, CREAM, 0.45);
      for (const d of [-1, 1]) blob(ctx, [[x, y, 1], [x + d * 5, y - 5.4], [x + d * 9.4, y - 4.4, 1], [x + d * 8, y], [x + d * 9, y + 5, 1], [x + d * 4, y + 3.6]], rib, 1.8);
      dot(ctx, x, y, 2.3, CREAM, 1.5);
    } else {
      const hidden = s.girl && [2, 3, 4, 5].includes(Math.min(9, Math.floor(f.genes.curl * 10)));
      if (!hidden && r < 0.7) for (const d of [-1, 1]) { const x = cx + d * (w + 2.4); if (r < 0.35) blob(ctx, [[x, 58.6, 1], [x + 1.9, 63], [x, 65.4], [x - 1.9, 63]], GOLD, 1.2); else dot(ctx, x, 60.6, 1.8, "#fffaf0", 1.1); }
      if (r > 0.78 && f.dress === "noble") { line(ctx, [[cx - w - 1, 35.6], [cx - w * 0.6, 29.4], [cx, 27.2], [cx + w * 0.6, 29.4], [cx + w + 1, 35.6]], 3.6, INK); line(ctx, [[cx - w - 1, 35.6], [cx - w * 0.6, 29.4], [cx, 27.2], [cx + w * 0.6, 29.4], [cx + w + 1, 35.6]], 1.8, r > 0.89 ? GOLD : c.light); dot(ctx, cx, 28, 1.8, c.main, 1.2); }
    }
  } else if (!s.girl && f.age > 18 && r > 0.9 && f.dress === "noble") dot(ctx, cx - w - 2.6, 59, 1.7, GOLD, 1.1);
  if (f.dress === "heir") {
    const y = 34;
    blob(ctx, [[cx - w - 1.6, y + 3, 1], [cx - w * 0.6, y - 2.4], [cx, y - 4], [cx + w * 0.6, y - 2.4], [cx + w + 1.6, y + 3, 1], [cx + w + 1.4, y + 7, 1], [cx + w * 0.6, y + 1.8], [cx, y + 0.4], [cx - w * 0.6, y + 1.8], [cx - w - 1.4, y + 7, 1]], GOLD, 1.7);
    blob(ctx, [[cx, y - 6.4, 1], [cx + 3.4, y - 1.6], [cx, y + 3, 1], [cx - 3.4, y - 1.6]], c.main, 1.5);
  }
}

function habit(ctx: Ctx, s: Shape, behind: boolean) {
  const { w } = s, cx = 50;
  if (s.girl) {
    if (behind) return blob(ctx, whole([[0, 13], [w + 5, 24], [w + 8, 52], [w + 11, 92, 1], [0, 96]]), "#38322c", 2.3);
    // Linen round the face, and a dark veil over it.
    const v: V[] = [...whole([[0, 25], [w - 2, 33], [w - 0.6, 50], [w * 0.72, 68], [0, 76.6]])];
    const ring = whole([[0, 17], [w + 3, 30], [w + 3.4, 60], [w - 1, 80], [0, 88]]);
    const both = new Path2D(); both.addPath(curve(ring)); both.addPath(curve(v)); ctx.fillStyle = CREAM; ctx.fill(both, "evenodd"); ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.stroke(both);
    for (const d of [-1, 1]) ink(ctx, flip([[w * 0.5, 74], [w * 0.7, 80], [w * 0.5, 85]], d), [0.3, 1.2, 0.3], "#b3aa9b");
    blob(ctx, [[cx - w - 6, 60, 1], [cx - w - 5, 30], [cx - 9, 13], [cx + 9, 13], [cx + w + 5, 30], [cx + w + 6, 60, 1], [cx + w + 1, 36], [cx + 8, 21], [cx - 8, 21], [cx - w - 1, 36]], "#38322c", 2.1);
    return;
  }
  if (behind) return;
  // Shaved on top, and a ring round the sides.
  for (const d of [-1, 1]) blob(ctx, flip([[1, 31], [w * 0.7, 32], [w - 1.6, 40], [w - 0.4, 50, 1], [w + 3.6, 48], [w + 4, 36], [w * 0.74, 27], [1, 26]], d), d > 0 ? s.dark : s.hair, 2);
}
function hood(ctx: Ctx, s: Shape, behind: boolean) {
  const { w } = s, dark = "#22201c";
  if (behind) return blob(ctx, whole([[0, 8, 1], [w + 4, 22], [w + 11, 50], [w + 15, 104, 1], [0, 104]]), dark, 2.3);
  for (const d of [-1, 1]) blob(ctx, flip([[0, 7, 1], [w, 14], [w + 11, 42], [w + 14, 104, 1], [w - 2, 104, 1], [w + 4, 78], [w + 2.4, 46], [w * 0.6, 27], [0, 21, 1]], d), d > 0 ? dark : "#3d3932", 2.3);
}
/** The same outline as an object, for shapes with holes in them. */
function curve(v: V[]): Path2D {
  const p = new Path2D(), n = v.length;
  p.moveTo(v[0][0], v[0][1]);
  for (let i = 0; i < n; i++) { const e = v[(i + 1) % n], [a, b] = bend(v[(i - 1 + n) % n], v[i], e, v[(i + 2) % n]); p.bezierCurveTo(a[0], a[1], b[0], b[1], e[0], e[1]); }
  p.closePath();
  return p;
}

function baby(ctx: Ctx, f: Face, s: Shape) {
  const w = mix(f.colour.light, CREAM, 0.55), cx = 50, wrap = whole([[0, 22], [19, 32], [30, 60], [36, 106, 1], [0, 106]]);
  blob(ctx, wrap, w, 0);
  ctx.save(); trace(ctx, wrap, true); ctx.clip();
  blob(ctx, [[56, 18, 1], [68, 40], [66, 74], [58, 108, 1], [110, 108, 1], [110, 18, 1]], mix(w, INK, 0.16), 0);
  ink(ctx, [[14, 94], [46, 84], [84, 100]], [1, 3.4, 1], f.colour.main); ink(ctx, [[86, 90], [60, 88], [30, 104]], [1, 3.4, 1], f.colour.main);
  ctx.restore();
  blob(ctx, wrap, null, 2.3);
  blob(ctx, whole([[0, 34], [14, 38], [20, 52], [17.4, 68], [8, 77], [0, 78.4]]), s.skin, 2.2);
  for (const d of [-1, 1]) { ctx.save(); ctx.translate(cx + d * 12.6, 65.4); ctx.scale(1, 0.66); dot(ctx, 0, 0, 4, mix(s.skin, BLUSH, 0.42)); ctx.restore(); }
  blob(ctx, [[45, 37], [44, 30], [50, 25.4, 1], [50.400, 30], [56, 28.6, 1], [55, 37]], s.hair, 1.8);
  ink(ctx, [[48.2, 62.6], [50, 63.6], [51.8, 62.6]], [0.5, 1.7, 0.5], mix(s.shade, INK, 0.6));
  if (f.expr === "dead") ink(ctx, [[45.6, 69.6], [50, 68.8], [54.4, 69.6]], [0.6, 1.8, 0.6], INK);
  else if (f.expr === "grief" || f.expr === "fear" || f.expr === "ill" || f.expr === "angry") blob(ctx, whole([[0, 66.4], [5, 68], [4, 73], [0, 74.2]]), "#6d1220", 1.6);
  else blob(ctx, [[45, 67, 1], [50, 67.8], [55, 67, 1], [52.4, 71.4], [47.6, 71.4]], "#6d1220", 1.6);
}

/** gx, gy in -1..1: where they are looking. blink 0..1. */
function drawEyes(ctx: Ctx, f: Face, gx: number, gy: number, blink: number) {
  const s = shape(f), a = act(f), tot = f.age < 3, cx = 50;
  const y = tot ? 55.5 : s.eyeY, r = (tot ? 4.9 : s.eyeR) * a.wide, gap = tot ? 8.8 : s.eyeGap, girl = s.girl && !tot && s.kid < 0.6;
  const iris = at(EYES, f.genes.eye), lid = Math.min(1, Math.max(blink, tot && f.expr !== "dead" ? 0 : a.lid + s.old * 0.14)), slant = tot ? 0 : a.slant, tilt = tot ? 0 : s.tilt * 0.45;
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  close(ctx, tot);
  if (!tot) neckTurn(ctx, a);
  for (const d of [-1, 1]) {
    const side = tot ? 0 : S.turn * (1 - s.kid * 0.4), x = cx - side * 0.85 + d * gap * (d < 0 && S.turn > 3 ? 0.88 : 1), up = r * 0.98, low = r * 0.8;
    if (S.eyes === "bead") { // a dot and a lid, and the brows do the rest
      const seen = f.expr === "fear" ? 1.25 : 1, br = r * 0.5 * seen, open = Math.max(0.06, 1 - lid);
      if (f.expr === "fear") dot(ctx, x, y, r * 0.95, "#fffaf0", 1.6);
      if (lid > 0.82 || f.expr === "glad") ink(ctx, flip(f.expr === "glad" ? [[-r * 0.95, y + 1.4], [0, y - 2.6], [r * 0.95, y + 1.4]] : [[-r, y], [0, y + 2], [r, y]], d, x), [0.8, 2.4, 0.8], INK);
      else {
        ctx.save(); ctx.translate(x, y + lid); ctx.scale(0.86, 0.72 + open * 0.55); dot(ctx, 0, 0, br, mix(iris, INK, 0.72)); dot(ctx, -br * 0.32, -br * 0.4, br * 0.32, "#fffdf6"); ctx.restore();
        if (f.expr !== "fear") ink(ctx, flip([[-r, y - 1.6 + lid * 2.4 + slant * 0.6], [0, y - 3.3 + lid * 3 + slant * 0.15], [r * 1.1, y - 1.2 + lid * 2 - slant * 0.3 - tilt]], d, x), [0.5, girl ? 2 : 1.5, girl ? 1.4 : 0.6], INK);
        if (girl) ink(ctx, flip([[r * 0.9, y - 1.4 + lid * 2], [r * 1.55, y - 3.2 + lid * 2.4]], d, x), [1.4, 1.1, 0.2], INK);
      }
      if (f.expr === "grief") { const ty = y + (d > 0 ? 9 : 6.6); blob(ctx, [[x, ty - 3.4, 1], [x + 2, ty + 1], [x, ty + 3], [x - 2, ty + 1]], "#7cc4f0", 1); }
      continue;
    }
    if (S.eyes === "round") { // two big balls, and a lid pulled down over them
      const R = r * 1.22, k = y - R + lid * R * 1.7;
      if (lid > 0.9) { dot(ctx, x, y, R, d > 0 ? s.shade : s.skin); ink(ctx, flip([[-R, y + 1], [0, y + R * 0.8], [R, y + 1]], d, x), [1, 2.8, 1], INK); continue; }
      dot(ctx, x, y, R, "#fffaf0", 2);
      if (lid < 0.95) { const q = f.expr === "love" ? 0.62 : f.expr === "fear" ? 0.2 : 0.4; dot(ctx, x + (f.expr === "sly" ? 1.6 : 0) - S.turn * 0.25, y + 0.6 + lid, R * q, INK); dot(ctx, x - R * 0.16 - S.turn * 0.25, y + 0.2 + lid - R * q * 0.4, R * q * 0.34, "#fffdf6"); }
      ctx.save(); ctx.beginPath(); ctx.arc(x, y, R, 0, 7); ctx.clip();
      blob(ctx, flip([[-R - 2, y - R - 3, 1], [R + 2, y - R - 3, 1], [R + 2, k - slant, 1], [-R - 2, k + slant, 1]], d, x), d > 0 ? s.shade : s.skin, 2); ctx.restore();
      ctx.beginPath(); ctx.arc(x, y, R, 0, 7); ctx.lineWidth = 2 * S.line; ctx.strokeStyle = edge(s.skin); ctx.stroke();
      if (girl) for (const q of [0, 1]) ink(ctx, flip([[R * (0.9 - q * 0.24), y - R * (0.4 + q * 0.36)], [R * (1.4 - q * 0.26), y - R * (0.76 + q * 0.42)]], d, x), [1.8, 1.4, 0.2], INK);
      if (f.expr === "grief") { const ty = y + R + (d > 0 ? 5 : 2.6); blob(ctx, [[x, ty - 4, 1], [x + 2.3, ty + 1], [x, ty + 3.4], [x - 2.3, ty + 1]], "#7cc4f0", 1.4); }
      continue;
    }
    // Shut: a lid, resting on its lashes.
    const top = (v: number) => y - up + v * (up + low * 0.7), half: V[] = [[-r * 1.18, y + 0.9 + slant * 0.12], [-r * 0.36, top(lid) + slant * 0.55], [r * 0.5, top(lid) - slant * 0.35], [r * 1.24, y - 0.4 - tilt - slant * 0.18]];
    const lash = (w: number) => {
      ink(ctx, flip(half, d, x), [w * 0.55, w, w * 0.8], INK);
      if (girl) for (const k of s.fair > 0.62 ? [0, 1, 2] : [0, 1]) { const ex = half[3][0] - k * 1.9, ey = half[3][1] - k * (1 - lid) * 1.7 - 0.2; ink(ctx, flip([[ex - 0.4, ey], [ex + 2.3 - k * 0.3, ey - 1.7 + lid * 2.4]], d, x), [1.4, 1.2, 0.2], INK); }
    };
    if (lid > 0.82) { half[1][1] = half[2][1] = y + low * 0.72; lash(2); continue; }
    const v: V[] = [[half[0][0], half[0][1], 1], half[1], half[2], [half[3][0], half[3][1], 1], [r * 0.5, y + low], [-r * 0.46, y + low * 0.94]], eye = flip(v, d, x);
    blob(ctx, eye, "#fffaf0", 0);
    ctx.save();
    trace(ctx, eye, true);
    ctx.clip();
    const ir = r * (f.expr === "fear" ? 0.46 : f.expr === "love" ? 0.8 : 0.7), ix = x + gx * r * 0.46, iy = y + 0.1 + gy * r * 0.34 + lid * 0.7;
    dot(ctx, ix, iy, ir, mix(iris, INK, 0.5));
    dot(ctx, ix, iy + 0.2, ir * 0.8, iris);
    dot(ctx, ix, iy, ir * (f.expr === "love" ? 0.56 : 0.45), INK);
    dot(ctx, ix - ir * 0.36, iy - ir * 0.42, ir * 0.3, "#fffdf6");
    if (f.expr === "love" || s.kid > 0.3 || s.fair > 0.7) dot(ctx, ix + ir * 0.4, iy + ir * 0.4, ir * 0.17, "#fffdf6");
    // The lid throws a little shade.
    ctx.globalAlpha = 0.16; ink(ctx, flip(half.map(([p, q]): V => [p, q + 1.3]), d, x), [2, 2.4, 2], INK); ctx.globalAlpha = 1;
    ctx.restore();
    lash(girl ? 2.5 : 2);
    ink(ctx, flip([[-r * 0.5, y + low + 0.2], [r * 0.4, y + low + 0.4], [r * 1.05, y + low * 0.4]], d, x), [0.2, 0.9, 0.4], mix(s.shade, INK, 0.5));
    if (f.expr === "ill" || f.expr === "grief") ink(ctx, flip([[-r * 0.8, y + low + 2.2], [0, y + low + 3], [r * 0.9, y + low + 1.8]], d, x), [0.3, 1.4, 0.3], mix(s.shade, "#3b4b7a", 0.4));
    if (f.expr === "grief") { const tx = x + d * 1.4, ty = y + low + (d > 0 ? 6 : 3.4); blob(ctx, [[tx, ty - 3, 1], [tx + 1.8, ty + 1], [tx, ty + 2.8], [tx - 1.8, ty + 1]], "#7cc4f0", 1); }
  }
  ctx.restore();
}

