// The portraits as they were before the stained glass, kept for the "Now" row of the sheets.
import { drawField, type Ctx } from "../../src/stage/sigils";
import { CREAM, GOLD, GOLD_DARK, INK, mix, type HouseColour } from "../../src/stage/palette";
import type { Genes, Sex } from "../../src/sim/types";

/**
 * Playing-card faces: hard outlines, one hard shadow, no gradients. Everything
 * is derived from genes, so children look like their parents, whoever those are.
 */
export type Expr = "calm" | "glad" | "angry" | "sly" | "grief" | "ill" | "fear" | "dead" | "love";
export type Dress = "noble" | "royal" | "heir" | "cloister" | "stranger";

export interface Face {
  genes: Genes; sex: Sex; age: number; colour: HouseColour; pattern: number;
  expr: Expr; dress: Dress; scar: boolean; seed: number;
}

const SKIN = ["#f8dcc2", "#efc7a3", "#dca87d", "#bd8458", "#91603d", "#66412b"];
const HAIR = ["#211d24", "#3c281e", "#66401f", "#8f3f1c", "#cb5e1f", "#d99a35", "#e6c677"];
const EYES = ["#5a3517", "#7a5a1e", "#3f7a45", "#2f6ea8", "#6d7f8c", "#6b4aa0"];
const ramp = (xs: string[], v: number) => {
  const f = Math.max(0, Math.min(0.9999, v)) * (xs.length - 1);
  return mix(xs[Math.floor(f)], xs[Math.ceil(f)], f % 1);
};
const at = <T,>(xs: T[], v: number) => xs[Math.min(xs.length - 1, Math.floor(v * xs.length))];

type P = [number, number];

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
interface Shape { cx: number; top: number; w: number; eyeY: number; eyeGap: number; eyeR: number; chin: number; jaw: number; kid: number; old: number; skin: string; shade: string; hair: string; hairDark: string }

function shape(f: Face): Shape {
  const kid = f.age < 3 ? 1 : f.age < 16 ? 1 - (f.age - 3) / 16 : 0;
  const old = Math.max(0, Math.min(1, (f.age - 48) / 22));
  const skin0 = ramp(SKIN, f.genes.skin);
  const skin = f.expr === "ill" ? mix(skin0, "#a9bf7a", 0.42) : f.expr === "dead" ? mix(skin0, "#aaa79f", 0.4) : skin0;
  const hair0 = at(HAIR, f.genes.hair);
  const hair = mix(hair0, "#d3cfc6", old * 0.95);
  return {
    cx: 50, top: 27 + kid * 5, w: 17.5 + f.genes.face * 5 + kid * 3.5, eyeY: 50 + kid * 6, eyeGap: 8.6 + f.genes.face * 1.8 + kid * 0.8,
    eyeR: 4.1 + kid * 1.5 + (f.sex === "f" ? 0.45 : -0.1), chin: 76 + f.genes.jaw * 3 - kid * 4 + (f.sex === "f" ? -1 : 1 - kid), jaw: 0.6 + f.genes.jaw * 0.32 + (f.sex === "f" ? -0.13 : 0.09 * (1 - kid)) + kid * 0.05,
    kid, old, skin, shade: mix(skin, "#4a1e1a", 0.24), hair, hairDark: mix(hair, "#0d0a10", 0.42),
  };
}

function poly(ctx: Ctx, pts: P[], fill: string | null, line = 2.4) {
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (line) { ctx.lineWidth = line; ctx.strokeStyle = INK; ctx.stroke(); }
}
function line(ctx: Ctx, pts: P[], w: number, colour: string) {
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.lineWidth = w;
  ctx.strokeStyle = colour;
  ctx.stroke();
}

/** Everything but the eyes, which the stage animates live. */
export function drawFace(ctx: Ctx, f: Face, withEyes = false) {
  const s = shape(f);
  const { cx, w, chin, top } = s;
  const g = f.genes;
  const c = f.colour;
  ctx.save();
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  card(ctx, f.sex, 0, 0, 100);
  ctx.clip();
  ctx.fillStyle = c.main;
  ctx.fillRect(0, 0, 100, 100);
  drawField(ctx, f.pattern, mix(c.main, c.dark, 0.42));

  if (f.age < 3) { baby(ctx, f, s); if (withEyes) drawEyes(ctx, f, 0, 0, 0); ctx.restore(); return; }

  const L = (x: number) => cx - x, R = (x: number) => cx + x;
  const style = Math.floor(g.curl * 5);
  const long = f.sex === "f" ? f.dress !== "cloister" : g.curl > 0.62 && s.old < 0.7 && f.age > 21 && g.beard > 0.42;
  const bald = f.sex === "m" && s.old > 0.45 && g.curl < 0.5;

  // Hair behind.
  if (long) {
    if (f.sex === "f" && style === 0) { // plaits
      for (const d of [-1, 1]) for (let i = 0; i < 4; i++) {
        const y = 58 + i * 10, x = cx + d * (w + 3 + i * 1.2);
        poly(ctx, [[x - 5, y], [x + 5, y - 2], [x + 4, y + 9], [x - 4, y + 10]], d > 0 ? s.hairDark : s.hair, 2);
      }
    } else if (f.sex === "f" && style === 1) { // big round bun
      poly(ctx, [[36, 24], [38, 10], [50, 4], [62, 10], [64, 24]], s.hair);
      poly(ctx, [[52, 5], [62, 10], [64, 24], [54, 24]], s.hairDark, 0);
      poly(ctx, [[L(w + 3), 40], [L(w + 2), 62], [R(w + 2), 62], [R(w + 3), 40]], s.hairDark);
    } else {
      const y = f.sex === "f" ? 92 : 78;
      const b = style >= 3 ? 9 : 5;
      poly(ctx, [[L(w + 3), 32], [L(w + b), 56], [L(w + b + 3), y - 10], [L(w + 1), y], [R(w + 1), y], [R(w + b + 3), y - 10], [R(w + b), 56], [R(w + 3), 32], [cx, 18]], s.hair);
      poly(ctx, [[cx + 4, 20], [R(w + 3), 32], [R(w + b), 56], [R(w + b + 3), y - 10], [R(w + 1), y], [cx + 4, y]], s.hairDark, 0);
    }
  }

  // Shoulders.
  const lady = f.sex === "f" && f.dress !== "cloister" && f.dress !== "stranger", gown = lady && f.age >= 16, sh = (f.sex === "m" ? 43 : 31) - s.kid * (f.sex === "m" ? 13 : 5);
  const cloth = f.dress === "cloister" ? "#4c4238" : f.dress === "royal" ? mix(c.dark, "#1a0c14", 0.15) : f.dress === "stranger" ? "#39352f" : lady ? at([mix(c.light, CREAM, 0.35), mix(c.light, CREAM, 0.72), mix(c.light, "#ffffff", 0.12), mix(c.light, GOLD, 0.3)], (f.seed * 0.37) % 1)
    : at([c.dark, mix(c.dark, INK, 0.45), mix(c.dark, INK, 0.25), mix(c.dark, "#3a1d10", 0.5)], (f.seed * 0.37) % 1);
  poly(ctx, [[L(sh), 104], [L(sh - 5), 88], [L(12), 80], [R(12), 80], [R(sh - 5), 88], [R(sh), 104]], cloth);
  poly(ctx, [[cx + 4, 82], [R(12), 80], [R(sh - 5), 88], [R(sh), 104], [cx + 4, 104]], mix(cloth, "#000000", 0.3), 0);
  // Neck. A gown is open at the neck, a doublet is buttoned up to the chin.
  const nk = f.sex === "m" ? 9.5 - s.kid * 2 : 6.8;
  if (gown) {
    poly(ctx, [[L(nk), 68], [L(nk + 0.5), 80], [L(18), 83], [L(14), 91], [R(14), 91], [R(18), 83], [R(nk + 0.5), 80], [R(nk), 68]], s.skin);
    poly(ctx, [[L(nk - 1), 69], [R(nk - 1), 69], [R(nk - 0.6), 81], [R(8), 82], [L(nk - 1), 77]], s.shade, 0);
  } else poly(ctx, [[L(nk), 68], [L(nk + 0.5), 84], [cx, 91], [R(nk + 0.5), 84], [R(nk), 68]], s.shade);
  // Collar tells you the rank.
  if (gown) {
    const k = Math.floor((f.seed * 0.618) % 1 * 4), trim = f.dress === "royal" ? CREAM : mix(c.light, CREAM, 0.6);
    // The edge of the gown, then whatever is worn above it.
    for (const d of [-1, 1]) poly(ctx, [[cx + d * 17, 80], [cx + d * 23, 81], [cx + d * 18, 97], [cx, 98], [cx, 91], [cx + d * 14, 90]], d > 0 ? mix(trim, INK, 0.16) : trim, 2);
    if (f.dress === "royal") for (const [x, y] of [[-18, 86], [-12, 92], [-4, 93], [5, 93], [13, 92], [19, 85]] as P[]) poly(ctx, [[cx + x, y], [cx + x + 1.6, y + 4], [cx + x - 1.6, y + 4]], INK, 0);
    if (k === 0 || f.dress === "royal") for (let i = -4; i <= 4; i++) { ctx.beginPath(); ctx.arc(cx + i * 3, 86 - i * i * 0.36, 1.9, 0, 7); ctx.fillStyle = "#fffaf0"; ctx.fill(); ctx.lineWidth = 1; ctx.strokeStyle = INK; ctx.stroke(); }
    else if (k === 1) { line(ctx, [[L(11), 81], [cx, 86], [R(11), 81]], 2, GOLD); poly(ctx, [[cx, 83], [cx + 3.6, 87], [cx, 92], [cx - 3.6, 87]], c.main, 1.6); }
    else if (k === 2) line(ctx, [[L(nk), 78], [cx, 81], [R(nk), 78]], 3.4, c.dark);
  } else if (f.dress === "royal") {
    poly(ctx, [[L(sh - 3), 90], [L(13), 77], [cx, 90], [R(13), 77], [R(sh - 3), 90], [R(sh - 9), 101], [cx, 100], [L(sh - 9), 101]], CREAM);
    for (const [x, y] of [[-24, 90], [-15, 86], [-13, 95], [-4, 94], [6, 95], [14, 86], [16, 95], [25, 91]] as P[]) poly(ctx, [[cx + x, y], [cx + x + 1.6, y + 5], [cx + x - 1.6, y + 5]], INK, 0);
  } else if (f.dress === "cloister") {
    poly(ctx, [[L(w + 5), 30], [cx, 15], [R(w + 5), 30], [R(w + 8), 78], [R(15), 92], [R(w - 1), 72], [R(w + 1), 44], [R(12), 27], [L(12), 27], [L(w + 1), 44], [L(w - 1), 72], [L(15), 92], [L(w + 8), 78]], f.sex === "f" ? CREAM : "#5e5143");
  } else {
    const k = Math.floor((f.seed * 0.618) % 1 * 4);
    const trim = mix(c.light, CREAM, 0.5);
    if (k === 0) { // ruff
      const pts: P[] = [];
      for (let i = 0; i <= 14; i++) pts.push([L(17) + (34 * i) / 14, (i % 2 ? 76 : 80) + Math.abs(i - 7) * -0.3]);
      for (let i = 14; i >= 0; i--) pts.push([L(19) + (38 * i) / 14, (i % 2 ? 90 : 86) + Math.abs(i - 7) * -0.5]);
      poly(ctx, pts, CREAM, 1.8);
    } else if (k === 1) poly(ctx, [[L(14), 78], [cx, 93], [R(14), 78], [R(17), 86], [cx, 101], [L(17), 86]], trim, 2);
    else if (k === 2) { poly(ctx, [[L(11), 79], [L(20), 79], [L(9), 98], [cx - 1, 90]], trim, 2); poly(ctx, [[R(11), 79], [R(20), 79], [R(9), 98], [cx + 1, 90]], mix(trim, INK, 0.2), 2); }
    else { line(ctx, [[L(15), 86], [cx, 96], [R(15), 86]], 2.6, GOLD); poly(ctx, [[cx, 93], [cx + 4, 97], [cx, 102], [cx - 4, 97]], GOLD, 1.6); }
  }

  // Ears.
  if (f.dress !== "cloister") for (const d of [-1, 1]) {
    const e = 3 + g.ear * 3.4;
    poly(ctx, [[cx + d * (w - 1), 48], [cx + d * (w + e), 46], [cx + d * (w + e * 0.8), 56], [cx + d * (w - 1), 59]], d > 0 ? s.shade : s.skin, 2);
  }

  // Head.
  const j = w * s.jaw, ch = 5.5 + g.jaw * 3.5 - (f.sex === "f" ? 1.5 : 0);
  const head: P[] = [[L(w * 0.78), top], [L(w), 40], [L(w * 0.98), 58], [L(j), 69], [L(ch), chin], [R(ch), chin], [R(j), 69], [R(w * 0.98), 58], [R(w), 40], [R(w * 0.78), top]];
  poly(ctx, head, s.skin);
  ctx.save();
  ctx.clip();
  // The one hard shadow.
  poly(ctx, [[R(w * 0.62), 20], [R(w * 0.5), 46], [R(w * 0.66), 57], [R(w * 0.34), 68], [R(2), chin + 2], [R(40), 100], [R(40), 20]], s.shade, 0);
  if (f.expr === "love" || f.expr === "glad" || s.kid > 0.3) for (const d of [-1, 1]) poly(ctx, [[cx + d * (s.eyeGap + 5), s.eyeY + 7], [cx + d * (s.eyeGap + 9), s.eyeY + 9], [cx + d * (s.eyeGap + 5), s.eyeY + 12], [cx + d * (s.eyeGap), s.eyeY + 9]], mix(s.skin, "#e0503f", 0.4), 0);
  if (g.freckle > 0.72) { ctx.fillStyle = mix(s.skin, "#7a3614", 0.55); for (const [x, y] of [[-12, 58], [-9, 60], [-14, 61], [9, 58], [12, 60], [7, 61]] as P[]) ctx.fillRect(cx + x, y, 1.7, 1.7); }

  // Beard, on the face but under the mouth.
  const beardy = f.sex === "m" && f.age > 21 && g.beard > 0.42 && f.dress !== "cloister";
  if (beardy) {
    if (g.beard > 0.78) poly(ctx, [[L(w + 1), 50], [L(w * 0.72), 62], [L(8), 63], [cx, 61], [R(8), 63], [R(w * 0.72), 62], [R(w + 1), 50], [R(30), 100], [L(30), 100]], s.hair, 2);
    else if (g.beard > 0.6) poly(ctx, [[L(10), 64], [cx, 61.5], [R(10), 64], [R(9), 90], [L(9), 90]], s.hair, 2);
    else poly(ctx, [[L(w), 60], [L(j), 66], [L(ch), chin - 3], [R(ch), chin - 3], [R(j), 66], [R(w), 60], [R(30), 100], [L(30), 100]], mix(s.skin, s.hair, 0.4), 0);
  }
  ctx.restore();
  if (beardy && g.beard > 0.78) {
    poly(ctx, [[L(j + 1), 68], [L(ch + 4), chin + 5], [cx, chin + 12], [R(ch + 4), chin + 5], [R(j + 1), 68], [R(8), 74], [L(8), 74]], s.hair, 0);
    line(ctx, [[L(j + 1), 68], [L(ch + 4), chin + 5], [cx, chin + 12], [R(ch + 4), chin + 5], [R(j + 1), 68]], 2.4, INK);
    line(ctx, [[cx - 4, chin], [cx - 2, chin + 7]], 1.6, s.hairDark);
    line(ctx, [[cx + 5, chin - 1], [cx + 3, chin + 6]], 1.6, s.hairDark);
  }

  // Nose: three families.
  const ny = s.eyeY + 13 - s.kid * 4, nw = 2.6 + g.nose * 3.4 - s.kid;
  const hook = g.nose > 0.66 ? 2.5 : 0;
  poly(ctx, [[cx + 0.6, s.eyeY + 1], [cx + nw + hook, ny - 2], [cx + nw - 0.6, ny + 1], [cx - 1, ny + 1]], s.shade, 0);
  line(ctx, [[cx + 0.8, s.eyeY + 1], [cx + nw + hook, ny - 2], [cx + nw - 0.8, ny + 1], [cx - nw * 0.7, ny + 0.6]], 1.9, INK);

  mouth(ctx, f, s, cx, beardy);

  // Brows carry most of the acting.
  const by = s.eyeY - 7.5 - s.kid;
  const tilt = { calm: 0, glad: -1.4, angry: 3.6, sly: 2.4, grief: -3.6, ill: -1.8, fear: -3.2, dead: 0, love: -1.8 }[f.expr];
  const bw = 2.1 + g.brow * 2 - s.kid * 0.8 + (f.sex === "f" ? -0.8 : 0.6 * (1 - s.kid));
  for (const d of [-1, 1]) {
    const lift = f.expr === "sly" && d > 0 ? -3 : 0;
    line(ctx, [[cx + d * (s.eyeGap - 5), by + tilt + lift], [cx + d * (s.eyeGap + 1), by - 1 + lift], [cx + d * (s.eyeGap + 6), by + 1 - tilt * 0.4 + lift]], bw, mix(s.hairDark, INK, 0.35));
  }

  // Years.
  if (s.old > 0.05) {
    ctx.globalAlpha = Math.min(1, s.old * 1.3);
    const wr = mix(s.shade, INK, 0.3);
    for (const d of [-1, 1]) { line(ctx, [[cx + d * (s.eyeGap - 4), s.eyeY + 7], [cx + d * (s.eyeGap + 2), s.eyeY + 8.5], [cx + d * (s.eyeGap + 6), s.eyeY + 6.5]], 1.2, wr); line(ctx, [[cx + d * 8, ny - 1], [cx + d * 11, ny + 5]], 1.3, wr); }
    line(ctx, [[cx - 9, 37], [cx, 35.5], [cx + 9, 37]], 1.2, wr);
    if (s.old > 0.5) line(ctx, [[cx - 7, 33], [cx + 1, 32], [cx + 7, 33]], 1.2, wr);
    ctx.globalAlpha = 1;
  }
  if (f.scar) { line(ctx, [[L(13), 42], [L(6), 64]], 3, mix(s.skin, "#a3202a", 0.6)); for (const k of [0.2, 0.5, 0.8]) line(ctx, [[L(13 - 7 * k) - 2.6, 42 + 22 * k], [L(13 - 7 * k) + 2.6, 42 + 22 * k - 1]], 1.3, INK); }

  // Hair in front.
  if (f.dress === "cloister") { if (f.sex === "f") poly(ctx, [[L(w + 1), 42], [L(12), 27], [R(12), 27], [R(w + 1), 42], [cx, 34]], CREAM, 2); }
  else if (bald) {
    for (const d of [-1, 1]) poly(ctx, [[cx + d * (w - 2), 38], [cx + d * (w + 4), 40], [cx + d * (w + 5), 52], [cx + d * (w - 1), 54]], d > 0 ? s.hairDark : s.hair, 2);
  } else fringe(ctx, f, s, style);

  if (lady && f.age < 14) { // a ribbon, until they are too old for it
    const bx = cx + w * 0.55, by = 22;
    for (const d of [-1, 1]) poly(ctx, [[bx, by], [bx + d * 9, by - 6], [bx + d * 9, by + 6]], mix(c.light, CREAM, 0.45), 2);
    poly(ctx, [[bx - 2, by - 2.5], [bx + 2, by - 2.5], [bx + 2, by + 2.5], [bx - 2, by + 2.5]], CREAM, 1.6);
  } else if (lady && style <= 1) for (const d of [-1, 1]) poly(ctx, [[cx + d * (w + 2.6), 57], [cx + d * (w + 2.6) + 2.4, 61], [cx + d * (w + 2.6), 65], [cx + d * (w + 2.6) - 2.4, 61]], GOLD, 1.4);

  if (f.dress === "heir") {
    poly(ctx, [[L(w + 1), 33], [L(w * 0.5), 29], [cx, 28], [R(w * 0.5), 29], [R(w + 1), 33], [R(w + 1), 37.5], [R(w * 0.5), 33.5], [cx, 32.5], [L(w * 0.5), 33.5], [L(w + 1), 37.5]], GOLD, 1.8);
    poly(ctx, [[cx, 26], [cx + 3.4, 30.5], [cx, 35], [cx - 3.4, 30.5]], c.main, 1.6);
  }
  if (f.dress === "stranger") {
    poly(ctx, [[L(w + 12), 104], [L(w + 9), 40], [L(w - 2), 16], [cx, 8], [R(w - 2), 16], [R(w + 9), 40], [R(w + 12), 104], [R(w + 1), 84], [R(w + 3), 42], [R(10), 24], [L(10), 24], [L(w + 3), 42], [L(w + 1), 84]], "#39352f");
    poly(ctx, [[cx + 5, 9], [R(w - 2), 16], [R(w + 9), 40], [R(w + 12), 104], [R(w + 1), 84], [R(w + 3), 42], [R(10), 24], [cx + 5, 24]], "#22201c", 0);
  }
  if (withEyes) drawEyes(ctx, f, 0, 0, 0);
  ctx.restore();
}

function fringe(ctx: Ctx, f: Face, s: Shape, style: number) {
  const { cx, w } = s, L = (x: number) => cx - x, R = (x: number) => cx + x, t = s.top;
  const cap = (pts: P[], dark: P[]) => { poly(ctx, pts, s.hair); poly(ctx, dark, s.hairDark, 0); line(ctx, pts.concat([pts[0]]), 2.4, INK); };
  if (f.sex === "f") {
    if (style <= 1) cap([[L(w + 2), 46], [L(w + 3), 28], [L(9), 17], [R(9), 17], [R(w + 3), 28], [R(w + 2), 46], [R(w - 3), 36], [cx, 27], [L(w - 3), 36]], [[cx + 2, 18], [R(9), 17], [R(w + 3), 28], [R(w + 2), 46], [R(w - 3), 36], [cx + 2, 28]]);
    else if (style === 2) cap([[L(w + 2), 44], [L(w + 4), 28], [L(8), 15], [R(10), 16], [R(w + 4), 30], [R(w + 3), 50], [R(w - 1), 40], [R(4), 27], [L(9), 33], [L(w - 2), 41]], [[R(5), 17], [R(10), 16], [R(w + 4), 30], [R(w + 3), 50], [R(w - 1), 40], [R(8), 30]]);
    else cap([[L(w + 5), 50], [L(w + 7), 34], [L(w), 20], [L(8), 13], [R(6), 12], [R(w), 19], [R(w + 7), 34], [R(w + 5), 50], [R(w - 1), 42], [R(12), 34], [R(5), 38], [L(2), 32], [L(8), 38], [L(13), 34], [L(w - 1), 43]], [[R(5), 13], [R(w), 19], [R(w + 7), 34], [R(w + 5), 50], [R(w - 1), 42], [R(12), 34], [R(7), 37]]);
  } else if (style === 0) cap([[L(w + 1), 42], [L(w + 1), 28], [L(10), t - 8], [R(10), t - 8], [R(w + 1), 28], [R(w + 1), 42], [R(w - 2), 34], [L(w - 2), 34]], [[R(4), t - 8], [R(10), t - 8], [R(w + 1), 28], [R(w + 1), 42], [R(w - 2), 34], [R(5), 34]]);
  else if (style === 1) cap([[L(w + 2), 44], [L(w + 3), 28], [L(12), t - 10], [R(4), t - 13], [R(w + 1), 22], [R(w + 3), 40], [R(w - 2), 35], [R(6), 32], [L(5), 38], [L(w - 3), 35]], [[R(5), t - 12], [R(w + 1), 22], [R(w + 3), 40], [R(w - 2), 35], [R(7), 33]]);
  else if (style === 2) cap([[L(w + 2), 42], [L(w + 5), 24], [L(w - 4), 24], [L(8), t - 14], [L(2), t - 5], [R(6), t - 15], [R(9), t - 5], [R(w + 1), t - 9], [R(w + 1), 27], [R(w + 4), 40], [R(w - 2), 34], [L(w - 2), 35]], [[R(6), t - 13], [R(9), t - 5], [R(w + 1), t - 9], [R(w + 1), 27], [R(w + 4), 40], [R(w - 2), 34], [R(6), 34]]);
  else { // bowl
    cap([[L(w + 4), 45], [L(w + 4), 28], [L(10), t - 11], [R(10), t - 11], [R(w + 4), 28], [R(w + 4), 45], [R(w - 1), 40], [L(w - 1), 40]], [[R(5), t - 11], [R(10), t - 11], [R(w + 4), 28], [R(w + 4), 45], [R(w - 1), 40], [R(6), 40]]);
    line(ctx, [[L(6), 38], [L(7), 28]], 1.5, s.hairDark);
  }
}

function mouth(ctx: Ctx, f: Face, s: Shape, cx: number, beardy: boolean) {
  const y = s.eyeY + 19 - s.kid * 5.5 + (s.kid > 0.5 ? 0 : 0.6), k = 5.6 + f.genes.mouth * 2.6 - s.kid * 1.6;
  const lip = f.sex === "f" && s.kid < 0.2 ? "#a8303a" : INK;
  switch (f.expr) {
    case "glad": case "love": poly(ctx, [[cx - k, y - 1.5], [cx + k, y - 1.5], [cx + k * 0.5, y + 4], [cx - k * 0.5, y + 4]], "#7a1620", 1.8); ctx.fillStyle = "#fff7ea"; ctx.fillRect(cx - k * 0.7, y - 1, k * 1.4, 2); break;
    case "angry": poly(ctx, [[cx - k, y + 2.5], [cx - k * 0.6, y - 1.5], [cx + k * 0.6, y - 1.5], [cx + k, y + 2.5]], "#fff7ea", 1.9); line(ctx, [[cx - 2, y - 1], [cx - 2, y + 2]], 1.1, INK); line(ctx, [[cx + 2, y - 1], [cx + 2, y + 2]], 1.1, INK); break;
    case "sly": line(ctx, [[cx - k * 0.8, y + 1], [cx + k * 0.3, y + 0.6], [cx + k * 1.1, y - 2.8]], 2.3, lip); break;
    case "grief": line(ctx, [[cx - k * 0.9, y + 3], [cx - k * 0.3, y], [cx + k * 0.3, y], [cx + k * 0.9, y + 3]], 2.3, lip); break;
    case "fear": poly(ctx, [[cx - 3.4, y - 1.4], [cx + 3.4, y - 1.4], [cx + 2.6, y + 4.4], [cx - 2.6, y + 4.4]], "#4d0d14", 1.8); break;
    case "ill": line(ctx, [[cx - k * 0.8, y + 1.6], [cx - k * 0.3, y], [cx + k * 0.2, y + 1.6], [cx + k * 0.8, y]], 2, lip); break;
    default: line(ctx, [[cx - k * 0.85, y], [cx, y + 0.9], [cx + k * 0.85, y]], 2.2, lip);
  }
  if (beardy && f.genes.beard > 0.55) poly(ctx, [[cx - 9, y - 0.6], [cx - 4, y - 4.6], [cx, y - 3.4], [cx + 4, y - 4.6], [cx + 9, y - 0.6], [cx + 4, y - 1.6], [cx - 4, y - 1.6]], s.hairDark, 1.4);
}

function baby(ctx: Ctx, f: Face, s: Shape) {
  const w = mix(f.colour.light, CREAM, 0.55);
  poly(ctx, [[14, 104], [18, 62], [30, 34], [50, 23], [70, 34], [82, 62], [86, 104]], w);
  poly(ctx, [[55, 25], [70, 34], [82, 62], [86, 104], [58, 104], [66, 74]], mix(w, INK, 0.16), 0);
  poly(ctx, [[30, 50], [34, 40], [42, 35], [58, 35], [66, 40], [70, 50], [69, 64], [60, 75], [50, 78], [40, 75], [31, 64]], s.skin);
  poly(ctx, [[47, 36], [44, 28], [51, 32], [55, 26], [55, 36]], s.hair, 2);
  line(ctx, [[20, 90], [50, 84], [80, 92]], 2.4, f.colour.main);
  line(ctx, [[48.500, 63], [51.500, 63]], 2, INK);
  if (f.expr === "dead") line(ctx, [[45, 69], [55, 69]], 2, INK); else poly(ctx, [[46, 67], [54, 67], [52, 71], [48, 71]], "#7a1620", 1.6);
  for (const d of [-1, 1]) poly(ctx, [[50 + d * 13, 62], [50 + d * 17, 64], [50 + d * 13, 67], [50 + d * 9, 64]], mix(s.skin, "#e0503f", 0.45), 0);
}

/** gx, gy in -1..1: where they are looking. blink 0..1. */
export function drawEyes(ctx: Ctx, f: Face, gx: number, gy: number, blink: number) {
  const s = shape(f);
  const isBaby = f.age < 3;
  const y = isBaby ? 56 : s.eyeY, r = isBaby ? 4.6 : s.eyeR, gap = isBaby ? 9 : s.eyeGap;
  const iris = at(EYES, f.genes.eye);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  for (const d of [-1, 1]) {
    const x = s.cx + d * gap;
    if (f.expr === "dead") { line(ctx, [[x - 4, y + 0.5], [x, y + 2], [x + 4, y + 0.5]], 2.1, INK); continue; }
    const lid = Math.max(blink, f.expr === "sly" ? 0.42 : f.expr === "ill" ? 0.45 : f.expr === "angry" ? 0.24 : f.expr === "glad" ? 0.12 : s.old * 0.2);
    if (lid > 0.85) { line(ctx, [[x - r - 0.6, y + 0.6], [x, y + 1.8], [x + r + 0.6, y + 0.6]], 2.1, INK); continue; }
    const open = r * (f.expr === "fear" ? 1.18 : 0.94);
    ctx.save();
    poly(ctx, [[x - r - 1.2, y + 0.4], [x - r * 0.4, y - open], [x + r * 0.5, y - open], [x + r + 1.2, y], [x + r * 0.5, y + open * 0.8], [x - r * 0.5, y + open * 0.8]], "#fffaf0", 0);
    ctx.beginPath();
    ctx.rect(x - r - 2, y - open + lid * open * 2, r * 2 + 4, open * 3);
    ctx.clip();
    const ix = x + gx * r * 0.52, iy = y + gy * r * 0.35, ir = r * (f.expr === "fear" ? 0.44 : 0.62);
    ctx.fillStyle = iris;
    ctx.fillRect(ix - ir, iy - ir, ir * 2, ir * 2);
    ctx.fillStyle = INK;
    ctx.fillRect(ix - ir * 0.52, iy - ir * 0.52, ir * 1.04, ir * 1.04);
    ctx.fillStyle = "#fffaf0";
    ctx.fillRect(ix - ir * 0.7, iy - ir * 0.8, ir * 0.55, ir * 0.55);
    ctx.restore();
    const ly = y - open + lid * open * 2;
    if (lid > 0.05) poly(ctx, [[x - r - 1, y - open - 0.4], [x + r + 1, y - open - 0.4], [x + r + 1, ly], [x - r - 1, ly]], s.skin, 0);
    line(ctx, [[x - r - 1.2, Math.max(ly, y - 1.2)], [x - r * 0.4, ly], [x + r * 0.5, ly], [x + r + 1.4, Math.max(ly, y - 1)]], f.sex === "f" && !isBaby ? 2.5 : 2, INK);
    if (f.sex === "f" && s.kid < 0.4) line(ctx, [[x + d * (r + 1), Math.max(ly, y - 1)], [x + d * (r + 3), Math.max(ly, y - 1) - 1.8]], 1.6, INK);
    if (f.expr === "ill") line(ctx, [[x - r, y + open + 1.6], [x + r, y + open + 1.6]], 1.6, mix(s.shade, "#3b4b7a", 0.4));
    if (f.expr === "grief") poly(ctx, [[x + d * 2, y + open + 1], [x + d * 2 + 1.8, y + open + 5], [x + d * 2, y + open + 7], [x + d * 2 - 1.8, y + open + 5]], "#4d9fe0", 1);
  }
}

/** The crown is an object with a life of its own, so it is not part of any face. */
export function drawCrown(ctx: Ctx, w: number, jewel: string) {
  ctx.save();
  ctx.scale(w / 60, w / 60);
  ctx.lineJoin = "round";
  // Origin: bottom centre of the band.
  const spikes: P[] = [[-28, -8], [-31, -36], [-17, -22], [-13, -44], [-4, -25], [0, -50], [4, -25], [13, -44], [17, -22], [31, -36], [28, -8]];
  poly(ctx, [[-26, -9], [-22, -28], [0, -32], [22, -28], [26, -9]], "#7a1428", 0);
  poly(ctx, spikes, GOLD, 3.6);
  poly(ctx, [[3, -8], [5, -25], [13, -44], [17, -22], [31, -36], [28, -8]], GOLD_DARK, 0);
  poly(ctx, spikes, null, 3.600);
  poly(ctx, [[-30, -9], [30, -9], [29, 2], [-29, 2]], GOLD, 3.6);
  poly(ctx, [[4, -7.500], [28, -7.500], [27.500, 0.500], [4, 0.500]], GOLD_DARK, 0);
  for (const [x, y] of [[-31, -38], [-13, -46], [0, -53], [13, -46], [31, -38]] as P[]) poly(ctx, [[x, y - 4.500], [x + 4, y], [x, y + 4.500], [x - 4, y]], CREAM, 2.4);
  for (const [x, c] of [[-18, "#2c6fd1"], [0, jewel], [18, "#2f8f57"]] as [number, string][]) poly(ctx, [[x, -8], [x + 5, -3.500], [x, 1], [x - 5, -3.500]], c, 1.8);
  ctx.fillStyle = "rgba(255,255,255,.65)";
  ctx.fillRect(-25, -7, 5, 2);
  ctx.restore();
}

const SILVER = "#cfd5da", SILVER_DARK = "#8f989f";
/** What a lord wears: a low band, gold leaves for a duke and silver pearls for the rest. No spikes, so nobody mistakes it for a crown. */
export function drawCoronet(ctx: Ctx, w: number, rank: "duke" | "lord", jewel: string) {
  const duke = rank === "duke", [main, dark] = duke ? [GOLD, GOLD_DARK] : [SILVER, SILVER_DARK];
  ctx.save();
  ctx.scale(w / 60, w / 60);
  ctx.lineJoin = "round";
  if (duke) for (const [x, k] of [[-24, 0.8], [24, 0.8], [-12.5, 0.62], [12.5, 0.62], [0, 1]] as [number, number][]) {
    if (k < 0.7) { ball(ctx, x, -15, 4.2, CREAM); continue; }
    // Three lobes on a stalk.
    ctx.beginPath();
    for (const [dx, dy, r] of [[-6, -17, 5.4], [6, -17, 5.4], [0, -25, 6], [0, -19, 4.5]]) { ctx.moveTo(x + dx * k + r * k, dy * k - 4); ctx.arc(x + dx * k, dy * k - 4, r * k, 0, 7); }
    ctx.rect(x - 3 * k, -20 * k, 6 * k, 14 * k);
    ctx.lineWidth = 6; ctx.strokeStyle = INK; ctx.stroke(); ctx.fillStyle = main; ctx.fill();
  }
  else for (const x of [-22, -7.5, 7.5, 22]) { ctx.fillStyle = INK; ctx.fillRect(x - 3, -14, 6, 8); ball(ctx, x, -17, 5.6, CREAM); }
  poly(ctx, [[-30, -10], [30, -10], [28, 3], [-28, 3]], main, 3.6);
  poly(ctx, [[4, -8.5], [28, -8.5], [26.5, 1.5], [4, 1.5]], dark, 0);
  for (const x of duke ? [-17, 0, 17] : [0]) poly(ctx, [[x, -8], [x + 4.5, -3.5], [x, 1], [x - 4.5, -3.5]], jewel, 1.8);
  ctx.restore();
}
function ball(ctx: Ctx, x: number, y: number, r: number, fill: string) { ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fillStyle = fill; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke(); }
