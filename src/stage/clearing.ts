export interface Box { x1: number; y1: number; x2: number; y2: number }

/** The part of the screen with nothing over it where something this wide and tall could be shown the largest, up to `most`. If that makes no odds, the closest to where it already is, or else the roomiest. */
export function clearing(w: number, h: number, over: Box[], wide: number, tall: number, most: number, /** The middle of it now. */ at?: { x: number; y: number }): Box {
  const edges = (end: number, all: number[]) => [...new Set([0, end, ...all.map((v) => Math.max(0, Math.min(end, v)))])].sort((a, b) => a - b);
  const xs = edges(w, over.flatMap((o) => [o.x1, o.x2])), ys = edges(h, over.flatMap((o) => [o.y1, o.y2]));
  let best: Box = { x1: 0, y1: 0, x2: w, y2: h }, size = -1, area = 0, far = 0;
  const off = (a: number, b: number, half: number, v: number) => Math.max(0, a + half - v, v - (b - half));
  for (const x1 of xs) for (const x2 of xs) for (const y1 of ys) for (const y2 of ys) {
    if (x2 <= x1 || y2 <= y1) continue;
    const z = Math.min(most, (x2 - x1) / wide, (y2 - y1) / tall), a = (x2 - x1) * (y2 - y1), d = at ? Math.hypot(off(x1, x2, wide * z / 2, at.x), off(y1, y2, tall * z / 2, at.y)) : 0;
    if (z < size || z === size && (d > far || d === far && a <= area) || over.some((o) => o.x1 < x2 && o.x2 > x1 && o.y1 < y2 && o.y2 > y1)) continue;
    best = { x1, y1, x2, y2 };
    size = z;
    area = a;
    far = d;
  }
  return best;
}
