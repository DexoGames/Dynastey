// Fourteen charges. Each is drawn in a 100x100 box, facing the viewer, from
// half an outline mirrored about x = 50. `cut` parts are knocked out.
type Pt = [number, number];
interface Part { pts: Pt[]; cut?: boolean; both?: boolean }

const half = (pts: Pt[], cut = false): Part => ({ pts: [...pts, ...pts.map(([x, y]): Pt => [100 - x, y]).reverse()], cut });
const pair = (pts: Pt[], cut = false): Part => ({ pts, cut, both: true });

export const SIGILS: { name: string; parts: Part[] }[] = [
  { name: "stag", parts: [
    half([[50, 94], [42, 90], [37, 74], [35, 58], [22, 56], [14, 48], [28, 47], [37, 50], [40, 44], [30, 38], [22, 26], [10, 24], [6, 10], [14, 16], [21, 18], [22, 4], [29, 14], [31, 25], [38, 32], [40, 18], [46, 30], [46, 42], [50, 43]]),
    pair([[38, 60], [46, 63], [44, 67], [38, 65]], true), half([[50, 88], [45, 84], [46, 80], [50, 81]], true)] },
  { name: "owl", parts: [
    half([[50, 94], [38, 90], [24, 76], [18, 54], [20, 30], [14, 8], [32, 18], [50, 22]]),
    pair([[28, 32], [40, 30], [47, 40], [44, 51], [33, 53], [25, 44]], true), pair([[34, 38], [40, 38], [41, 45], [34, 46]]),
    half([[50, 62], [45, 52], [50, 48]], true), half([[50, 74], [40, 68], [40, 72], [50, 79]], true), half([[50, 84], [42, 79], [42, 82], [50, 88]], true)] },
  { name: "sun", parts: [
    ...Array.from({ length: 12 }, (_, i): Part => {
      const a = (i / 12) * Math.PI * 2, r = i % 2 ? 36 : 46, w = 0.16;
      return { pts: [[50 + Math.sin(a - w) * 25, 50 - Math.cos(a - w) * 25], [50 + Math.sin(a) * r, 50 - Math.cos(a) * r], [50 + Math.sin(a + w) * 25, 50 - Math.cos(a + w) * 25]] };
    }),
    { pts: Array.from({ length: 16 }, (_, i): Pt => [50 + Math.sin((i / 16) * 6.283) * 21, 50 - Math.cos((i / 16) * 6.283) * 21]) },
    pair([[36, 44], [45, 44], [45, 48], [36, 48]], true), half([[50, 62], [40, 56], [42, 54], [50, 58]], true)] },
  { name: "tower", parts: [
    half([[50, 94], [22, 94], [26, 78], [28, 40], [18, 32], [18, 8], [29, 8], [29, 18], [38, 18], [38, 8], [50, 8]]),
    half([[50, 94], [40, 94], [40, 76], [44, 68], [50, 66]], true), half([[50, 54], [46, 54], [46, 38], [50, 34]], true), pair([[22, 26], [36, 26], [36, 29], [22, 29]], true)] },
  { name: "boar", parts: [
    half([[50, 90], [38, 88], [30, 76], [22, 62], [18, 44], [6, 22], [26, 22], [36, 14], [50, 12]]),
    pair([[27, 44], [40, 50], [38, 55], [28, 50]], true), pair([[42, 78], [47, 78], [47, 83], [42, 83]], true),
    pair([[34, 72], [28, 60], [24, 74], [30, 84], [38, 82]], true), pair([[33, 74], [27, 64], [26, 74], [31, 81], [36, 80]]), pair([[14, 27], [24, 28], [22, 36]], true)] },
  { name: "rose", parts: [
    ...Array.from({ length: 5 }, (_, i): Part => {
      const a = (i / 5) * Math.PI * 2, p = (r: number, d: number): Pt => [50 + Math.sin(a + d) * r, 50 - Math.cos(a + d) * r];
      return { pts: [p(12, -0.5), p(30, -0.58), p(44, -0.34), p(40, 0), p(44, 0.34), p(30, 0.58), p(12, 0.5)] };
    }),
    { pts: Array.from({ length: 10 }, (_, i): Pt => [50 + Math.sin((i / 10) * 6.283) * 16, 50 - Math.cos((i / 10) * 6.283) * 16]), cut: true },
    { pts: Array.from({ length: 10 }, (_, i): Pt => [50 + Math.sin((i / 10) * 6.283) * 10, 50 - Math.cos((i / 10) * 6.283) * 10]) }] },
  { name: "bee", parts: [
    half([[50, 92], [42, 84], [36, 70], [36, 52], [42, 42], [38, 32], [42, 22], [34, 8], [38, 7], [46, 20], [50, 20]]),
    pair([[36, 46], [20, 28], [6, 28], [4, 42], [14, 54], [34, 54]]), pair([[34, 60], [18, 60], [12, 70], [20, 78], [35, 68]]),
    half([[50, 58], [36, 56], [36, 62], [50, 64]], true), half([[50, 71], [37, 69], [40, 75], [50, 78]], true)] },
  { name: "key", parts: [
    half([[50, 44], [42, 42], [30, 36], [26, 22], [34, 10], [50, 5]]), half([[50, 32], [43, 30], [38, 22], [43, 15], [50, 14]], true),
    { pts: [[45, 40], [55, 40], [55, 68], [72, 68], [72, 76], [64, 76], [64, 80], [72, 80], [72, 89], [55, 89], [55, 95], [45, 95]] }] },
  { name: "fox", parts: [
    half([[50, 92], [42, 82], [24, 66], [10, 46], [8, 6], [30, 26], [50, 30]]),
    pair([[14, 18], [25, 30], [16, 40]], true), pair([[26, 48], [40, 54], [36, 60], [27, 55]], true), half([[50, 90], [45, 83], [50, 80]], true), pair([[22, 66], [40, 70], [44, 80]], true)] },
  { name: "ram", parts: [
    half([[50, 92], [42, 88], [36, 70], [34, 46], [38, 34], [50, 30]]),
    pair([[40, 34], [30, 16], [14, 18], [4, 34], [6, 54], [18, 66], [30, 60], [28, 48], [20, 52], [16, 42], [22, 32], [32, 38], [36, 48]]),
    pair([[38, 54], [45, 58], [43, 62], [38, 60]], true), pair([[45, 80], [48, 82], [46, 85]], true)] },
  { name: "moon", parts: [
    { pts: [[66, 8], [42, 10], [20, 28], [14, 52], [22, 76], [44, 92], [70, 90], [50, 78], [40, 60], [40, 40], [50, 22]] },
    { pts: [[72, 32], [76, 43], [87, 44], [78, 51], [82, 62], [72, 55], [62, 62], [66, 51], [57, 44], [68, 43]] }] },
  { name: "oak", parts: [
    half([[50, 96], [44, 96], [45, 72], [30, 78], [28, 66], [12, 64], [18, 50], [6, 40], [20, 32], [18, 18], [34, 20], [38, 6], [50, 12]]),
    half([[50, 70], [47, 70], [47, 30], [50, 24]], true), pair([[47, 56], [32, 48], [33, 45], [47, 50]], true), pair([[47, 42], [36, 32], [38, 30], [47, 36]], true)] },
  { name: "fish", parts: [
    { pts: [[8, 50], [22, 34], [44, 26], [66, 34], [78, 44], [94, 26], [90, 50], [94, 74], [78, 56], [66, 66], [44, 74], [22, 66]] },
    { pts: [[22, 44], [28, 44], [28, 50], [22, 50]], cut: true }, { pts: [[36, 34], [42, 50], [36, 66], [40, 66], [47, 50], [40, 33]], cut: true },
    { pts: [[50, 36], [56, 50], [50, 64], [54, 63], [61, 50], [54, 36]], cut: true }] },
  { name: "bell", parts: [
    half([[50, 80], [12, 80], [12, 72], [22, 62], [26, 36], [34, 20], [44, 14], [44, 6], [50, 6]]), half([[50, 94], [42, 90], [42, 84], [50, 84]]),
    half([[50, 66], [25, 66], [26, 61], [50, 61]], true), pair([[34, 30], [37, 30], [34, 54], [31, 54]], true)] },
];

function trace(ctx: Ctx, pts: Pt[], mirror: boolean) {
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(mirror ? 100 - x : x, y) : ctx.moveTo(mirror ? 100 - x : x, y)));
  ctx.closePath();
}
export type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

/** Paints into the current 100x100 space. */
export function drawSigil(ctx: Ctx, i: number, fill: string, cut: string) {
  for (const p of SIGILS[i % SIGILS.length].parts) {
    ctx.fillStyle = p.cut ? cut : fill;
    trace(ctx, p.pts, false);
    ctx.fill();
    if (p.both) {
      trace(ctx, p.pts, true);
      ctx.fill();
    }
  }
}

/** Heraldic field patterns, again in a 100x100 box. */
export function drawField(ctx: Ctx, pattern: number, dark: string) {
  const w = 100, h = 100;
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, w, h);
  ctx.clip();
  ctx.fillStyle = dark;
  const poly = (...p: Pt[]) => {
    ctx.beginPath();
    p.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.fill();
  };
  switch (pattern % 6) {
    case 0: for (let i = -h; i < w; i += 34) poly([i, h], [i + 17, h], [i + 17 + h, 0], [i + h, 0]); break;
    case 1: for (let y = 0; y < h; y += 25) for (let x = 0; x < w; x += 25) if ((x + y) % 50 === 0) ctx.fillRect(x, y, 25, 25); break;
    case 2: for (let y = -30; y < h + 30; y += 32) poly([0, y + 30], [w / 2, y], [w, y + 30], [w, y + 45], [w / 2, y + 15], [0, y + 45]); break;
    case 3: for (let x = 0; x < w; x += 28) ctx.fillRect(x + 6, 0, 12, h); break;
    case 4: for (let y = 0; y < h + 30; y += 30) for (let x = (y / 30) % 2 ? 15 : 0; x < w + 15; x += 30) poly([x, y - 13], [x + 9, y], [x, y + 13], [x - 9, y]); break;
    case 5: for (let i = 0; i < 16; i += 2) { const a = (i / 16) * 6.283, b = ((i + 1) / 16) * 6.283; poly([w / 2, h / 2], [w / 2 + Math.cos(a) * 200, h / 2 + Math.sin(a) * 200], [w / 2 + Math.cos(b) * 200, h / 2 + Math.sin(b) * 200]); } break;
  }
  ctx.restore();
}
