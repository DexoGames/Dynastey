import { hash, pick, rnd } from "./rng";
import type { Arms, House, Realm } from "./types";

// No two houses in a realm ever carry the same badge in the same colour, not even
// centuries apart: the dead ones are still hanging on the tree.

/** The colours that look most like each one in the palette, nearest first. */
const NEAR = [[6, 4, 12, 8], [11, 9, 17, 3], [5, 16, 15, 7], [17, 14, 6, 9], [13, 0, 18, 8], [2, 11, 16, 1], [18, 0, 12, 3], [15, 2, 13], [4, 13, 12, 0], [14, 1, 10],
  [9, 1, 8], [17, 1, 5], [14, 0, 8, 6], [4, 7, 8], [12, 3, 9], [7, 2, 13], [2, 5, 15], [11, 3, 1, 6], [6, 0, 4, 17]];
export const COLOUR_COUNT = NEAR.length;
export const SIGIL_COUNT = 52;
/** The other badge like this one: a tower and a gatehouse, an oak and an acorn. */
export const kinOf = (sigil: number) => (sigil < 14 ? sigil + 14 : sigil < 28 ? sigil - 14 : sigil ^ 1);

const upTo = (n: number) => Array.from({ length: n }, (_, i) => i);
const worn = (hs: House[], color: number, sigil: number) => hs.some((x) => x.color === color && x.sigil === sigil);
const first = (...xs: number[][]) => xs.find((x) => x.length)!;

/** Arms for a family nobody has heard of: nothing on them to suggest they are related to anyone. */
export function freshArms(s: Realm): Arms {
  const live = s.houses.filter((h) => h.fallen === null), used = new Set(s.houses.map((h) => h.color));
  const free = upTo(COLOUR_COUNT).filter((c) => !live.some((h) => h.color === c)), clear = free.filter((c) => !live.some((h) => NEAR[h.color][0] === c || NEAR[c][0] === h.color));
  const color = pick(s, first(clear.filter((c) => !used.has(c)), clear, free, upTo(COLOUR_COUNT)));
  const badges = upTo(SIGIL_COUNT), unseen = badges.filter((b) => !s.houses.some((h) => h.sigil === b));
  const sigil = pick(s, first(unseen.filter((b) => !s.houses.some((h) => h.sigil === kinOf(b))), unseen, badges.filter((b) => !worn(s.houses, color, b)), badges));
  return { color, sigil, pattern: Math.floor(rnd(s) * 6) };
}

/**
 * A branch paints its shield to look like the one it grew up under: the same badge or
 * the one that goes with it, in the nearest colour nobody is using. Some want nothing to do with it.
 */
export function likeness(s: Realm, h: House, from: House) {
  const roll = (n: number) => hash(s.seed, h.id, n), others = s.houses.filter((x) => x !== h);
  if (roll(1) < 0.12) return;
  const halves = [from, ...from.arms], old = halves[Math.floor(roll(2) * halves.length)];
  // Whichever fewer of the family are wearing, so that three branches are not three towers.
  const kin = kinOf(old.sigil), wearing = (b: number) => others.filter((x) => x.fallen === null && x !== from && x.sigil === b).length;
  const d = wearing(kin) - wearing(old.sigil), badges = d < 0 || (d === 0 && roll(3) < 0.4) ? [kin, old.sigil] : [old.sigil, kin];
  // With no colour like it to be had, the badge has to say it alone.
  for (const color of [...NEAR[old.color], h.color]) {
    if (others.some((x) => x.fallen === null && x.color === color)) continue;
    const sigil = badges.find((b) => !worn(others, color, b));
    if (sigil !== undefined) { Object.assign(h, { color, sigil, pattern: old.pattern }); return; }
  }
}
