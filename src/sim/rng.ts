import type { Realm } from "./types";

type Rng = Pick<Realm, "rng">;

/** mulberry32, with its state kept on the realm so a clone replays identically. */
export function rnd(s: Rng): number {
  s.rng = (s.rng + 0x6d2b79f5) | 0;
  let t = Math.imul(s.rng ^ (s.rng >>> 15), 1 | s.rng);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export const range = (s: Rng, a: number, b: number) => a + rnd(s) * (b - a);
export const int = (s: Rng, a: number, b: number) => Math.floor(range(s, a, b + 1));
export const chance = (s: Rng, p: number) => rnd(s) < p;
export const pick = <T>(s: Rng, xs: readonly T[]): T => xs[Math.floor(rnd(s) * xs.length)];
export const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x));

export function weighted<T>(s: Rng, xs: readonly T[], w: (x: T) => number): T {
  const ws = xs.map((x) => Math.max(0, w(x)));
  let r = rnd(s) * ws.reduce((a, b) => a + b, 0);
  for (let i = 0; i < xs.length; i++) if ((r -= ws[i]) <= 0) return xs[i];
  return xs[xs.length - 1];
}

/** Stateless hash, for choices that must not disturb the simulation. */
export function hash(...ns: number[]): number {
  let h = 2166136261;
  for (const n of ns) {
    h = Math.imul(h ^ (n | 0), 16777619);
    h ^= h >>> 13;
  }
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
}
