import { CREAM, GOLD, INK, mix, type HouseColour } from "../../src/stage/palette";
import type { Ctx } from "../../src/stage/sigils";
import { card, type Expr, type Face } from "./people";

// Two ways of drawing that share nothing with the rest: plain shapes, and the side of a head.
const SKIN = ["#f8dcc2", "#efc7a3", "#dca87d", "#bd8458", "#91603d", "#66412b"], HAIR = ["#2a2430", "#432c20", "#6b4422", "#96431f", "#cf6423", "#d99a35", "#e8ca7e"], EYES = ["#5a3517", "#86621f", "#3f7a45", "#2f6ea8", "#64808f", "#6b4aa0"];
const pick = <T,>(xs: T[], v: number) => xs[Math.min(xs.length - 1, Math.floor(v * xs.length))];
const tone = (v: number) => { const f = Math.min(0.999, v) * 5; return mix(SKIN[Math.floor(f)], SKIN[Math.ceil(f)], f % 1); };
const look = (f: Face) => {
  const old = Math.max(0, Math.min(1, (f.age - 46) / 24)), kid = f.age < 16 ? 1 - f.age / 16 : 0, base = tone(f.genes.skin);
  const skin = f.expr === "ill" ? mix(base, "#a9bf7a", 0.45) : f.expr === "dead" ? mix(base, "#aaa79f", 0.45) : base, hair = mix(pick(HAIR, f.genes.hair), "#dcd8cf", old * 0.95);
  return { old, kid, skin, hair, shade: mix(skin, "#571c2c", 0.22), dark: mix(hair, "#120c14", 0.35) };
};
const field = (ctx: Ctx, f: Face, c: HouseColour) => { card(ctx, f.sex, 0, 0, 100); ctx.clip(); ctx.fillStyle = c.main; ctx.fillRect(0, 0, 100, 100); };

// ---- shapes --------------------------------------------------------------------------

const TILT: Record<Expr, number> = { calm: 0, glad: -4, angry: 0, sly: 7, grief: -8, ill: 10, fear: 0, dead: 6, love: 8 };
/** Circles, squares and halves of them. */
export function drawShapes(ctx: Ctx, f: Face) {
  const { old, kid, skin, hair, shade, dark } = look(f), g = f.genes, c = f.colour, girl = f.sex === "f", e = f.expr;
  const fill = (col: string, path: () => void) => { ctx.beginPath(); path(); ctx.fillStyle = col; ctx.fill(); };
  /** The same shape, with its right half darker. */
  const split = (a: string, b: string, path: () => void) => { fill(a, path); ctx.save(); ctx.beginPath(); ctx.rect(50, -20, 90, 160); ctx.clip(); fill(b, path); ctx.restore(); };
  ctx.save();
  field(ctx, f, c);
  fill(mix(c.main, c.dark, 0.35), () => ctx.arc(50, 52, 40, 0, 7));
  const W = 17 + g.face * 6 + kid * 2, top = 26 + kid * 5, bottom = 74 + g.jaw * 4 - kid * 5, chin = pick([W, W * 0.72, W * 0.36, 5], g.jaw), n = Math.floor(g.curl * 5);
  const face = () => ctx.roundRect(50 - W, top, W * 2, bottom - top, [W, W, chin, chin]);
  const turn = (draw: () => void) => { ctx.save(); ctx.translate(50, 82); ctx.rotate(TILT[e] * Math.PI / 180); ctx.translate(-50, -82 + (e === "grief" ? 3 : 0)); draw(); ctx.restore(); };
  turn(() => {
    if (!girl) { if (n === 3) split(hair, dark, () => ctx.roundRect(50 - W - 5, top - 6, W * 2 + 10, 50, [W, W, 0, 0])); return; }
    if (n === 0) split(hair, dark, () => ctx.roundRect(50 - W - 7, top - 8, W * 2 + 14, 80, [W + 7, W + 7, 0, 0]));
    if (n === 1) { split(hair, dark, () => ctx.arc(50, top - 9, 9, 0, 7)); split(hair, dark, () => ctx.arc(50, top + 18, W + 4, 0, 7)); }
    if (n === 2) split(hair, dark, () => { for (const [x, y, r] of [[-1, 0, 13], [1, 0, 13], [-0.55, -16, 13], [0.55, -16, 13], [0, -20, 12], [-1.05, 18, 12], [1.05, 18, 12]]) { ctx.moveTo(50, 40); ctx.arc(50 + x * (W + 3), 46 + y, r, 0, 7); } });
    if (n === 3) for (const d of [-1, 1]) for (let i = 0; i < 4; i++) fill(d > 0 ? dark : hair, () => ctx.arc(50 + d * (W + 5), 56 + i * 11, 7 - i * 0.6, 0, 7));
    if (n === 4) split(hair, dark, () => ctx.roundRect(50 - W - 6, top - 7, W * 2 + 12, 48, [W + 6, W + 6, 5, 5]));
  });
  // Shoulders and a neck.
  const coat = f.dress === "royal" ? CREAM : girl ? mix(c.light, CREAM, 0.35) : c.dark, wide = (girl ? 27 : 36) - kid * 8;
  split(shade, mix(shade, INK, 0.15), () => ctx.rect(50 - (girl ? 6 : 8), 66, girl ? 12 : 16, 22));
  split(coat, mix(coat, INK, 0.2), () => ctx.roundRect(50 - wide, 84, wide * 2, 40, [wide * 0.6, wide * 0.6, 0, 0]));
  if (f.dress === "royal") for (const x of [-24, -12, 12, 24]) fill(INK, () => ctx.rect(49 + x, 91, 2, 5));
  fill(girl ? skin : mix(c.light, CREAM, 0.5), () => { if (girl) ctx.arc(50, 84, 9, 0, Math.PI); else { ctx.moveTo(41, 84); ctx.lineTo(59, 84); ctx.lineTo(50, 96); } });
  if (f.dress === "royal" || girl && f.seed % 2) fill(GOLD, () => ctx.arc(50, 95, 2.6, 0, 7));
  turn(() => {
    for (const d of [-1, 1]) fill(d > 0 ? shade : skin, () => ctx.arc(50 + d * W, 52, 3 + g.ear * 2.4, 0, 7));
    split(skin, shade, face);
    const blush = e === "love" || e === "glad" || kid > 0.2 || e === "angry";
    if (blush) for (const d of [-1, 1]) fill(mix(skin, "#e4503f", e === "love" ? 0.6 : 0.36), () => ctx.arc(50 + d * W * 0.62, 61, 4, 0, 7));
    ctx.save(); ctx.beginPath(); face(); ctx.clip();
    // A beard is the bottom of the face in another colour.
    if (!girl && f.age > 20 && g.beard > 0.5) split(hair, dark, () => { ctx.rect(20, g.beard > 0.75 ? 59 : 64, 60, 40); });
    // Hair on top: a straight cut, a side cut, or a round one.
    if (!(old > 0.5 && !girl && g.ear < 0.6)) {
      if (n === 0 || n === 4) split(hair, dark, () => ctx.rect(20, 0, 60, top + 11)); else if (n === 1) split(hair, dark, () => { ctx.rect(20, 0, 60, top + 7); });
      else if (n === 2) split(hair, dark, () => { ctx.moveTo(20, 0); ctx.lineTo(80, 0); ctx.lineTo(80, top + 5); ctx.lineTo(20, top + 19); });
      else split(hair, dark, () => { ctx.rect(20, 0, 60, top + 4); ctx.moveTo(50, top + 14); ctx.arc(50 - W, top, W, 0, Math.PI); ctx.moveTo(50 + W * 2, top); ctx.arc(50 + W, top, W, 0, Math.PI); });
    }
    ctx.restore();
    if (!girl && n === 1) split(hair, dark, () => { for (const x of [-0.7, 0, 0.7]) { ctx.moveTo(50 + x * W - 8, top + 5); ctx.lineTo(50 + x * W + 2, top - 10); ctx.lineTo(50 + x * W + 8, top + 5); } });
    if (kid > 0.2 && girl) for (const d of [-1, 1]) fill(CREAM, () => { ctx.moveTo(62, top); ctx.lineTo(62 + d * 8, top - 6); ctx.lineTo(62 + d * 8, top + 6); });
    // Nose: a triangle, a half circle or a bar.
    const L = 58 + g.nose * 3; fill(mix(shade, INK, 0.28), () => { const k = pick([0, 1, 2], (g.nose * 7) % 1); if (k === 0) { ctx.moveTo(50, L - 10); ctx.lineTo(55 + g.nose * 2, L + 1); ctx.lineTo(50, L + 1); } else if (k === 1) ctx.arc(50, L - 1, 3 + g.nose * 1.5, 0, Math.PI); else ctx.roundRect(50, L - 11, 3.4, 12, 1.7); });
    // Eyes: whole, half, or shut.
    const gap = 7.6 + g.face * 1.6, iris = mix(pick(EYES, g.eye), INK, 0.35), ey = 50, R = 3.5 + kid * 0.8 + (girl ? 0.4 : 0);
    for (const d of [-1, 1]) {
      const x = 50 + d * gap;
      ctx.lineWidth = 2.2; ctx.strokeStyle = INK; ctx.lineCap = "butt";
      if (e === "glad") { ctx.beginPath(); ctx.arc(x, ey + 2, R + 0.6, Math.PI, 0); ctx.stroke(); }
      else if (e === "dead") { ctx.beginPath(); ctx.arc(x, ey - 1, R + 0.6, 0, Math.PI); ctx.stroke(); }
      else if (e === "sly" || e === "ill") fill(iris, () => ctx.arc(x, ey - 0.6, R + 0.6, 0, Math.PI));
      else { if (e === "fear") fill("#fffaf0", () => ctx.arc(x, ey, R + 3, 0, 7)); fill(iris, () => ctx.arc(x, ey, e === "fear" ? 2 : e === "love" ? R + 1 : R, 0, 7)); fill("#fffaf0", () => ctx.arc(x - 1.2, ey - 1.2, 1.1, 0, 7)); }
      if (e === "grief") fill("#7cc4f0", () => { ctx.moveTo(x - 2.4, ey + 9); ctx.lineTo(x, ey + 4); ctx.lineTo(x + 2.4, ey + 9); ctx.arc(x, ey + 9, 2.4, 0, Math.PI); });
      const q = e === "angry" ? -24 : e === "grief" || e === "fear" ? 20 : e === "sly" ? -12 : e === "love" ? 8 : (g.freckle - 0.5) * 16, up = e === "fear" || e === "glad" ? 3 : e === "sly" && d > 0 ? 3 : e === "angry" ? -1.6 : 0;
      ctx.save(); ctx.translate(x, ey - 8 - up); ctx.rotate(d * q * Math.PI / 180); fill(dark, () => ctx.rect(-5, -1 - g.brow, 10, 1.6 + g.brow * 2)); ctx.restore();
    }
    const my = 68 - kid * 2, k = 4.4 + g.mouth * 2.4, lip = girl ? "#b3323f" : mix(shade, INK, 0.6);
    ctx.lineWidth = 2.2; ctx.strokeStyle = lip;
    const arc = (y: number, r: number, a: number, b: number) => { ctx.beginPath(); ctx.arc(50, y, r, a, b); ctx.stroke(); };
    if (e === "glad") { fill("#6d1220", () => ctx.arc(50, my - 2, k + 1.4, 0, Math.PI)); fill("#fffaf0", () => ctx.rect(50 - k - 0.6, my - 2, k * 2 + 1.2, 2.2)); } else if (e === "angry") { fill("#fffaf0", () => ctx.rect(50 - k - 1, my - 2, k * 2 + 2, 4.4)); fill(INK, () => { for (const q of [-0.5, 0, 0.5]) ctx.rect(49.6 + q * k * 1.1, my - 2, 0.8, 4.4); ctx.rect(49 - k, my - 0.1, k * 2 + 2, 0.7); }); }
    else if (e === "fear") fill("#6d1220", () => ctx.arc(50, my, 3.6, 0, 7)); else if (e === "grief" || e === "ill") arc(my + 4, k, Math.PI * 1.15, Math.PI * 1.85); else if (e === "love") arc(my - 4, k, Math.PI * 0.12, Math.PI * 0.88); else if (e === "sly") { ctx.beginPath(); ctx.moveTo(45, my + 1); ctx.lineTo(51, my + 1); ctx.lineTo(56, my - 2.4); ctx.stroke(); }
    else if (f.rest === "warm") arc(my - 4, k, Math.PI * 0.2, Math.PI * 0.8); else if (f.rest === "stern" || f.rest === "wary") arc(my + 5, k + 1, Math.PI * 1.25, Math.PI * 1.75); else { ctx.beginPath(); ctx.moveTo(50 - k * 0.8, my); ctx.lineTo(50 + k * 0.8, my - (f.rest === "smirk" ? 1.8 : 0)); ctx.stroke(); }
    if (f.scar) { ctx.lineWidth = 2.4; ctx.strokeStyle = mix(skin, "#a3202a", 0.6); ctx.beginPath(); ctx.moveTo(37, 42); ctx.lineTo(43, 62); ctx.stroke(); }
  });
  ctx.restore();
}

// ---- profile -------------------------------------------------------------------------

type P = [number, number, 1?];
/** Smooth through every point but the marked ones. */
function path(ctx: Ctx, v: P[], closed = true) {
  const n = v.length, at = (i: number) => (closed ? v[(i + n) % n] : v[Math.max(0, Math.min(n - 1, i))]);
  ctx.beginPath(); ctx.moveTo(v[0][0], v[0][1]);
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)], k = Math.hypot(c[0] - b[0], c[1] - b[1]) * 0.36;
    const to = (p: P, q: P) => { const x = q[0] - p[0], y = q[1] - p[1], l = Math.hypot(x, y) || 1; return [x / l * k, y / l * k]; }, u = b[2] ? to(b, c) : to(a, c), w = c[2] ? to(b, c) : to(b, d);
    ctx.bezierCurveTo(b[0] + u[0], b[1] + u[1], c[0] - w[0], c[1] - w[1], c[0], c[1]);
  }
  if (closed) ctx.closePath();
}
/** The side of a head, as on a coin. Everybody looks left. */
export function drawProfile(ctx: Ctx, f: Face) {
  const { old, kid, skin, hair, shade, dark } = look(f), g = f.genes, c = f.colour, girl = f.sex === "f", e = f.expr;
  const put = (v: P[], col: string, w = 2) => { path(ctx, v); ctx.fillStyle = col; ctx.fill(); if (w) { ctx.lineWidth = w; ctx.strokeStyle = mix(col, "#22101f", 0.68); ctx.stroke(); } };
  const pen = (v: P[], w: number, col: string) => { path(ctx, v, false); ctx.lineWidth = w; ctx.strokeStyle = col; ctx.stroke(); };
  ctx.save();
  field(ctx, f, c);
  ctx.lineJoin = ctx.lineCap = "round";
  ctx.lineWidth = 1.6; ctx.strokeStyle = mix(c.main, c.light, 0.55); ctx.beginPath(); ctx.arc(50, 52, 44, 0, 7); ctx.stroke();
  // The nose, lips and chin are where a family shows.
  const nose = -0.6 + g.nose * 4.6 - kid * 1.6, hook = (g.face - 0.5) * 3.4 * (1 - kid), jaw = g.jaw * 5 - (girl ? 2 : 0) - kid * 2, brow = girl ? 0 : g.brow * 1.8, my = 65, n = Math.floor(g.curl * 5);
  const open = e === "glad" ? 3 : e === "fear" ? 4.4 : e === "angry" ? 3.4 : 0, up = e === "glad" || e === "love" ? -2.6 : e === "sly" ? -2 : e === "grief" || e === "ill" ? 2.4 : e === "angry" ? 1.6 : f.rest === "warm" || f.rest === "smirk" ? -1.4 : f.rest === "stern" || f.rest === "wary" ? 1.3 : 0;
  const bow = { calm: f.rest === "haughty" ? 5 : f.rest === "wistful" ? -5 : 0, glad: 7, angry: -4, sly: -5, grief: -15, ill: -11, fear: 8, dead: -14, love: 4 }[e];
  const turned = (draw: () => void) => { ctx.save(); ctx.translate(60, 78); ctx.rotate(bow * Math.PI / 180); ctx.translate(-60, -78); draw(); ctx.restore(); };
  const lips = girl ? 1 : 0.4;
  const head: P[] = [[54, 22], [41, 26], [35.6, 34], [34.4 - brow, 42], [36.4, 46.4], [34 - hook, 51], [31.4 - nose, 57.4], [32.6 - nose * 0.7, 59.6], [35.4, 60.2], [33.4 - lips - g.mouth, 63], [35.6, my, 1], ...(open ? [[40, my + open * 0.4, 1] as P] : []), [34.2 - lips - g.mouth + open * 0.4, my + 2 + open], [36, my + 4.8 + open], [34.6 - jaw * 0.6, my + 9.6 + open], [39.6 - jaw * 0.3, my + 13.6 + open], [49, 76.4 + open * 0.6], [58, 69], [62, 58], [74, 56], [77, 44], [71, 28]];
  const neck: P[] = [[48, 68], [50, 78], [45, 90], [38, 104, 1], [84, 104, 1], [75, 88], [73, 62, 1]];
  turned(() => {
    if (girl && n === 0) put([[54, 20], [72, 24], [82, 44], [82, 66], [88, 92, 1], [72, 90], [62, 84], [60, 50]], hair);
    if (girl && n === 3) for (let i = 0; i < 5; i++) put([[74 + i, 58 + i * 9], [81 + i, 55 + i * 9], [86 + i, 61 + i * 9], [80 + i, 67 + i * 9]], hair, 1.7);
    if (girl && n === 1) put([[73, 40], [84, 37], [90, 46], [85, 56], [74, 55]], hair);
    if (!girl && n === 3) put([[60, 30], [78, 34], [82, 56], [84, 76, 1], [68, 76], [62, 56]], hair);
    put(neck, shade, 2); put(head, skin, 0);
    ctx.save(); path(ctx, head); ctx.clip(); path(ctx, [[60, 40, 1], [57, 56], [50, 66], [38, 80, 1], [90, 92, 1], [90, 40, 1]]); ctx.fillStyle = shade; ctx.fill();
    if (e === "love" || e === "glad" || kid > 0.2 || girl) { ctx.fillStyle = mix(skin, "#e4503f", e === "love" ? 0.55 : 0.25); ctx.beginPath(); ctx.ellipse(45, 59.6, 5, 3.4, -0.3, 0, 7); ctx.fill(); }
    if (open) { ctx.fillStyle = "#6d1220"; path(ctx, [[30, my - 0.6, 1], [42, my + open * 0.4, 1], [30, my + open + 1.4, 1]]); ctx.fill(); }
    ctx.restore();
    path(ctx, head); ctx.lineWidth = 2; ctx.strokeStyle = mix(skin, "#22101f", 0.68); ctx.stroke();
    const line = mix(shade, "#22101f", 0.7);
    pen([[35.6, my, 1], [38.6, my + (open ? open * 0.3 : 0.2)], [41.4, my + up + open * 0.3]], 1.7, girl ? "#8e2230" : line);
    pen([[33 - nose * 0.45, 59], [36.4, 57], [36.8, 59.6]], 1.4, line);
    // The eye, from the side.
    const y = 48, shut = e === "dead" ? 1 : e === "ill" || e === "sly" ? 0.5 : e === "grief" || e === "love" ? 0.35 : e === "glad" ? 0.55 : 0, big = e === "fear" ? 1.35 : 1 + kid * 0.25;
    if (shut === 1) pen([[38.6, y + 1], [42, y + 2.6], [46, y + 0.8]], 2, INK);
    else {
      const T = y - 3.2 * big + shut * 4, v: P[] = [[38.4, y + 0.4], [39.6, T + 0.6], [46.4, y, 1], [40, y + 2.6 * big]];
      path(ctx, v); ctx.fillStyle = "#fffaf0"; ctx.fill(); ctx.save(); path(ctx, v); ctx.clip(); ctx.fillStyle = mix(pick(EYES, g.eye), INK, 0.35); ctx.beginPath(); ctx.ellipse(39.8, y, e === "fear" ? 1.3 : 2, e === "fear" ? 1.8 : 2.9, 0, 0, 7); ctx.fill(); ctx.restore();
      pen([[38, y - 0.4 + shut], [39.8, T + 0.4], [47, y - 0.2]], girl ? 2.3 : 1.7, INK); if (girl) pen([[38.4, T + 1.2], [35.6, T - 0.2]], 1.4, INK);
    }
    const bi = e === "angry" ? 3.4 : e === "grief" || e === "fear" ? -3 : 0, bo = e === "grief" ? 1.6 : e === "angry" ? -2.4 : e === "fear" ? -2 : 0;
    pen([[36, 42.4 + bi], [41, 39.6 + (bi + bo) / 3], [48, 42 + bo]], 1.7 + g.brow * 2 - (girl ? 0.7 : 0), mix(dark, INK, 0.3));
    if (e === "grief") put([[42, 53, 1], [43.8, 57.4], [42, 59.4], [40.2, 57.4]], "#7cc4f0", 1);
    if (old > 0.1) { ctx.globalAlpha = old; pen([[47.6, 50], [50.4, 52]], 1.1, line); pen([[48, 47], [51, 46.4]], 1.1, line); pen([[38.6, 60.6], [41.6, 63], [42.6, 67]], 1.2, line); pen([[38, 34.6], [43, 33.6]], 1.1, line); ctx.globalAlpha = 1; }
    if (f.scar) pen([[41, 40], [44, 50], [43, 60]], 2.2, mix(skin, "#a3202a", 0.6));
    if (!girl && f.age > 20 && g.beard > 0.42) { const long = (g.beard - 0.4) * 18; put([[37.4, 61.4], [42, 61], [50, 63], [57, 54, 1], [61, 55, 1], [59, 69], [49, 78 + open], [38 - jaw * 0.3, my + 13.6 + long + open, 1], [32.6 - jaw * 0.6, my + 10 + open], [36.6, my + 5 + open], [42, my + 1.6]], hair, 1.8); }
    // Hair over the skull.
    const bald = !girl && old > 0.4 && g.ear < 0.6, cap: P[] = [[43, 27.6, 1], [49, 18.6], [64, 17], [77, 27], [80.6, 44], [76, 60, 1], [66, 60], [64, 47], [57, 45], [55, 53, 1], [52, 43], [51, 33]];
    if (bald) put([[58, 44], [68, 38], [79, 42], [76, 60, 1], [66, 60], [62, 50], [56.4, 52, 1]], hair);
    else if (n === 2) { const q: [number, number][] = [[45, 26], [54, 19], [64, 18], [73, 24], [79, 33], [81, 44], [77, 54], [68, 30], [58, 28], [69, 42], [60, 38], [71, 54]]; if (girl) q.push([80, 64], [73, 66]); for (const [x, yy] of q) put([[x - 6, yy], [x, yy - 6], [x + 6, yy], [x, yy + 6]], x > 72 ? dark : hair, 1.6); }
    else if (!girl && n === 1) put([[41, 27, 1], [38, 14, 1], [50, 19], [52, 9, 1], [61, 16], [68, 8, 1], [73, 20], [84, 18, 1], [80, 34], [80.6, 44], [75, 59, 1], [66, 59], [64, 47], [57, 45], [55, 53, 1], [52, 42], [50, 33]], hair);
    else put(cap, hair);
    if (!bald && n !== 2) { pen([[50, 25], [62, 22], [74, 32]], 1.5, dark); pen([[53, 33], [64, 30], [76, 42]], 1.5, dark); }
    put([[58, 46], [62.6, 45.6], [64, 50], [60.6, 56], [58, 53.4]], shade, 1.7);
    if (girl) { ctx.fillStyle = GOLD; ctx.beginPath(); ctx.arc(59.6, 58.8, 1.9, 0, 7); ctx.fill(); }
    if (kid > 0.2 && girl) { put([[70, 26], [77, 17], [82, 25]], CREAM, 1.5); put([[70, 26], [80, 30], [76, 36]], CREAM, 1.5); }
  });
  const coat = girl ? mix(c.light, CREAM, 0.4) : c.dark;
  put([[30, 106, 1], [37, 92], [46, 86.6], [60, 90], [76, 84], [90, 90], [100, 106, 1]], coat); pen([[36, 97], [50, 100], [64, 104]], 1.4, mix(coat, INK, 0.35));
  put([[43, 84.6], [58, 89], [76, 81], [79, 87], [60, 96], [42, 91]], f.dress === "royal" ? CREAM : mix(c.light, CREAM, 0.6), 1.9);
  if (f.dress === "royal") for (const [x, y] of [[50, 90], [60, 92.4], [70, 87]]) { ctx.fillStyle = INK; ctx.fillRect(x - 0.9, y - 2, 1.8, 4); }
  ctx.restore();
}
