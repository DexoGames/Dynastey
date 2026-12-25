import { ageOf } from "./realm";
import { stake } from "./acts";
import { clamp } from "./rng";
import type { Genes, Id, Person, Realm, Sex } from "./types";

/**
 * What makes somebody wanted. Looks are read off the face, so they are inherited
 * with it. Charm is a trait like any other. And there is what they are, which
 * matters to whoever is ambitious. A plain king is worth more to some people than
 * any poet, and to others he is not.
 */
const near = (v: number, ideal: number, far: number) => 1 - Math.min(1, Math.abs(v - ideal) / far);

/** How good a face is, 0..1, whoever is looking. Colouring has nothing to do with it. */
export function looks(g: Genes, sex: Sex): number {
  const m = sex === "m";
  const v = near(g.nose, 0.32, 0.68) * 0.24 + near(g.jaw, m ? 0.68 : 0.34, 0.66) * 0.2 + near(g.face, 0.4, 0.6) * 0.16 + near(g.mouth, 0.72, 0.72) * 0.18 + near(g.brow, m ? 0.6 : 0.34, 0.66) * 0.12 + near(g.ear, 0.2, 0.8) * 0.1;
  return clamp(0.5 + (v - 0.57) * 2.1);
}
/** The same face, at the age it is now. */
export function beauty(s: Realm, p: Person): number {
  const age = ageOf(s, p);
  return clamp(looks(p.genes, p.sex) * (age < 34 ? 1 : 1 - Math.min(0.45, (age - 34) * 0.012)) - (p.scar ? 0.07 : 0));
}
/** What is left when nobody mentions the crown. */
export const allure = (s: Realm, p: Person) => clamp(0.53 + (beauty(s, p) * 0.5 + p.drives.charm * 0.5 - 0.5) * 1.3);

/** What they are, 0..1: the crown, how near they are to it, or land. */
export const station = (s: Realm, p: Person, line?: Id[]) => Math.max(stake(s, p.id, line) * (p.id === s.monarch ? 1 : 0.75), p.rank === "duke" ? 0.45 : p.rank === "lord" ? 0.3 : 0);

/** How much `a` wants `b`, 0 to about 1.6, before either has said a word. */
export const pull = (s: Realm, a: Person, b: Person, line?: Id[]) => allure(s, b) * (0.7 + a.drives.passion * 0.4) + station(s, b, line) * a.drives.ambition * 0.8;

/** Wanted enough that nobody expects to be the only one asking. */
export const PRIZE = 0.66;
