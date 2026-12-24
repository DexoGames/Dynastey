import { alive, ancestors, childrenOf, P } from "./realm";
import type { Id, Person, Realm } from "./types";

const fit = (p: Person) =>
  alive(p) && !p.rival && !p.disinherited && !p.bastard && p.standing !== "cloister" && p.standing !== "exile";

export function ordered(s: Realm, id: Id): Person[] {
  const kids = childrenOf(s, id).sort((a, b) => a.born - b.born);
  if (s.law === "sons") kids.sort((a, b) => (a.sex === b.sex ? a.born - b.born : a.sex === "m" ? -1 : 1));
  if (s.law === "youngest") kids.reverse();
  return kids;
}

/**
 * The line of succession: the monarch's descendants first, then outward through
 * each royal forebear. Uses only what the court believes about parentage.
 */
export function lineOfSuccession(s: Realm, from: Id | null = s.monarch, limit = 12): Id[] {
  if (from === null) return [];
  const out: Id[] = [];
  const seen = new Set<Id>([from]);
  const walk = (id: Id) => {
    for (const c of ordered(s, id)) {
      if (seen.has(c.id)) continue;
      seen.add(c.id);
      if (c.bastard) continue;
      if (fit(c) && c.id !== s.monarch) out.push(c.id);
      walk(c.id);
    }
  };
  if (s.law === "chosen" && s.chosenHeir !== null && fit(P(s, s.chosenHeir)) && s.chosenHeir !== from) {
    out.push(s.chosenHeir);
    seen.add(s.chosenHeir);
  }
  walk(from);
  const house = P(s, from).house;
  const crowned = new Set(s.reigns.map((r) => r.who));
  let level: Id[] = [from];
  // Beyond brothers, sisters and their children, blood is only an opinion.
  // With nobody left inside that, somebody goes and reads the old family trees.
  for (let i = 0; i < 1 || (i < 3 && !out.length); i++) {
    const up: Id[] = [];
    for (const id of level) {
      const p = P(s, id);
      for (const q of p.raised ? [p.raised.father, p.raised.mother] : [p.father, p.mother]) {
        if (q === null || up.includes(q)) continue;
        const royal = P(s, q).birthHouse === house || [...ancestors(s, q, 6).keys()].some((a) => crowned.has(a));
        if (royal) up.push(q);
      }
    }
    for (const q of up) walk(q);
    level = up;
  }
  return out.slice(0, limit);
}
export const rankOf = (s: Realm, id: Id) => lineOfSuccession(s).indexOf(id);
