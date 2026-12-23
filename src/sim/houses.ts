import { addBond, addHouse, adult, ageOf, alive, childrenOf, emit, H, headOf, isParent, membersOf, P, shiftRel, siblings, spouseOf, unionOf } from "./realm";
import { clamp } from "./rng";
import { say } from "./acts";
import { ordered } from "./succession";
import type { Happening, Id, Person, Realm } from "./types";

/**
 * Houses descend the way crowns do: to the children first, then outward through
 * whoever is nearest in blood. When the last of a name dies, their nearest kin
 * elsewhere inherits it, and either takes up the name or joins the two houses.
 */
function nearest(s: Realm, from: Id, ok: (p: Person) => boolean): Person | null {
  const seen = new Set<Id>([from]);
  const down = (id: Id): Person | null => {
    for (const c of ordered(s, id)) {
      if (seen.has(c.id) || c.bastard || c.disinherited) continue;
      seen.add(c.id);
      if (ok(c)) return c;
      const d = down(c.id);
      if (d) return d;
    }
    return null;
  };
  let level = [from];
  for (let i = 0; i < 5 && level.length; i++) {
    for (const id of level) { const x = down(id); if (x) return x; }
    level = [...new Set(level.flatMap((id) => [P(s, id).father, P(s, id).mother]).filter((x): x is Id => x !== null))];
    for (const id of level) if (!seen.has(id)) { seen.add(id); if (ok(P(s, id))) return P(s, id); }
  }
  return null;
}

/** Next in line for a house, as opposed to the throne. */
export function heirOf(s: Realm, h: Id): Person | null {
  const head = headOf(s, h);
  if (!head) return null;
  return nearest(s, head.id, (p) => alive(p) && p.house === h && p.id !== head.id && p.standing !== "cloister");
}
const leads = (s: Realm, p: Person) => headOf(s, p.house)?.id === p.id;
export const leadsOrWill = (s: Realm, p: Person) => leads(s, p) || heirOf(s, p.house)?.id === p.id;

/** Somebody has died. Their house needs a head, or an ending. */
export function passOn(s: Realm, dead: Person, wasHead: boolean, cause: Id) {
  const h = H(s, dead.house);
  if (h.fallen !== null) return;
  const left = membersOf(s, h.id);
  if (left.length) {
    if (!wasHead) return;
    const next = nearest(s, dead.id, (p) => alive(p) && p.house === h.id && p.standing !== "cloister") ?? headOf(s, h.id);
    h.head = next?.id ?? null;
    if (!next || next.id === s.monarch) return;
    // Being passed over hurts most when you were in the room.
    const sore = left.filter((q) => q.id !== next.id && adult(s, q) && q.standing === "free" && !isParent(q, next) && spouseOf(s, q)?.id !== next.id && q.drives.ambition > 0.5
      && (siblings(q, next) || siblings(q, dead) || isParent(dead, q))).sort((a, b) => b.drives.ambition - a.drives.ambition)[0];
    if (!sore && (h.power < 34 || !adult(s, next))) return;
    const e = emit(s, "inherit", {
      who: sore ? [next, sore, dead] : [next, dead], houses: [h], causes: [cause], heat: sore ? 3.8 : 2.1,
      text: sore ? say(s, ["{h0} passes to {0}. {1} had already measured the great hall for curtains.", "{0} inherits {h0}. {1} reads the will twice, then asks who wrote it.", "{0} is head of {h0} now, and {1} is not. Dinner is very quiet."])
        : say(s, ["{0} is head of {h0} now.", "{h0} and its debts pass to {0}."]),
    });
    if (sore) addBond(s, sore.id, next.id, "grudge", 0.3 + sore.drives.ambition * 0.35, e.id);
    return;
  }

  const years = Math.max(1, Math.round((s.t - h.founded) / 12));
  const kin = nearest(s, dead.id, (p) => alive(p) && p.standing !== "cloister" && p.standing !== "jail");
  if (kin && years > 8) {
    const own = H(s, kin.house);
    if (h.parent === own.id || own.parent === h.id) {
      own.power = clamp(own.power + h.power * 0.5, 0, 100);
      h.fallen = s.t; h.joined = own.id;
      emit(s, "inherit", { who: [kin, dead], houses: [own, h], causes: [cause], heat: 3.6, text: "There is nobody left in {h1}. The lands go back to {h0}, where they came from, and {0} hangs the old banner in a corridor." });
      return;
    }
    if (!leadsOrWill(s, kin) && kin.id !== s.monarch) {
      // A younger child is spared to carry on a dying name.
      const old = own.id;
      kin.house = h.id;
      h.head = kin.id;
      for (const c of childrenOf(s, kin.id)) if (alive(c) && c.house === old && !unionOf(s, c)) c.house = h.id;
      shiftRel(s, h.id, old, 0.35);
      emit(s, "inherit", { who: [kin, dead], houses: [h, old], causes: [cause], heat: 4.6, text: say(s, ["{1} was the last of {h0}. {0} is next in blood, and takes up the name rather than let it die.", "By blood, all of {h0} now belongs to {0}, who gives up the name of {h1} to have it."]) });
      return;
    }
    if (h.power >= 20 || years > 45) { unite(s, own.id, h.id, kin, dead, [cause]); return; }
  }
  h.fallen = s.t;
  emit(s, "extinct", {
    who: [dead], houses: [h], causes: [cause], heat: years > 60 ? 6.5 : 5, title: `The end of ${h.name}`,
    text: say(s, [
      `With {0} gone there is nobody left called {h0}. The banner comes down after ${years} years.`,
      `House {h0} is finished. ${years} years, and the last of them was {0}.`,
    ]),
  });
}

/** Two houses become one: quartered arms, both names, everybody under the same roof. */
export function unite(s: Realm, keep: Id, join: Id, heir: Person, other: Person, causes: (Id | null)[], child?: Person): Happening {
  const A = H(s, keep), B = H(s, join);
  const were = membersOf(s, join);
  const wed = alive(other);
  A.power = clamp(A.power + B.power * 0.65 + 6, 0, 100);
  A.arms = [...A.arms, B.id].slice(-3);
  A.name = `${A.base}-${B.base}`;
  B.fallen = s.t;
  B.joined = A.id;
  for (const p of were) p.house = A.id;
  for (const h of s.houses) if (h.fallen === null && h !== A) shiftRel(s, A.id, h.id, -0.06);
  const e = emit(s, "unite", {
    who: child ? [heir, other, child] : [heir, other], houses: [A, B], causes, heat: 7.4, title: `${A.base} and ${B.base} are one house`,
    text: wed
      ? child ? say(s, ["{0} and {1} have the two banners cut up and sewn together. {2} will inherit both halves.", "{2} is heir to both families, so {0} and {1} stop pretending there are two. The seamstresses work all night."]) : "{0} and {1} have the two banners cut up and sewn together."
      : say(s, ["{1} was the last of {h1}. Everything goes to {0}, whose mapmakers will need a larger table.", "{0} inherits {h1} through the blood of {1}, and puts both names over the door."]),
  });
  // A joined name is a name somebody has lost.
  for (const q of were) if (wed && adult(s, q) && q.id !== other.id && q.id !== heir.id && q.drives.ambition + q.drives.temper > 1.05 && !isParent(other, q) && !isParent(q, other))
    addBond(s, q.id, other.id, "grudge", 0.5, e.id);
  return e;
}

/** Somebody walks out and puts up a banner of their own. */
export function cadet(s: Realm, x: Person, cause: Id | null = null, over: Person | null = null) {
  const old = x.house;
  const h = addHouse(s, { power: H(s, old).power * (over ? 0.6 : 0.5), parent: old, tongue: H(s, old).tongue });
  h.head = x.id;
  x.house = h.id;
  for (const c of s.people) if (alive(c) && isParent(x, c) && !unionOf(s, c) && c.house === old) c.house = h.id;
  shiftRel(s, old, h.id, over ? -0.55 : 0.2);
  if (over) H(s, old).power = clamp(H(s, old).power * 0.72, 4, 100);
  const e = emit(s, "cadet", {
    who: over ? [x, over] : [x], houses: [h, old], causes: [cause], heat: over ? 5.8 : 5, title: over ? `${H(s, old).name} splits in two` : `House ${h.name}`,
    text: over ? say(s, ["{0} will not sit at {1}'s table another night, and leaves with half the cutlery and half the men. The new banner says {h0}.", "{0} and {1} divide {h1} with a chalk line, then with a wall. {0}'s side is called {h0}."])
      : say(s, ["{0} is tired of standing behind other people, and founds a house of {his0} own: {h0}.", "{0} is given land to keep {him0} quiet. {He0} names it {h0} and is not quiet."]),
  });
  if (over) addBond(s, over.id, x.id, "grudge", 0.55, e.id);
  return e;
}

/** Who gives a couple their name: the throne first, then an heiress with a name to save, then the husband. */
export function nameRight(s: Realm, p: Person, line: Id[]): number {
  if (p.id === s.monarch) return 1000;
  const r = line.indexOf(p.id);
  let v = p.sex === "m" ? 100 : 0;
  if (r >= 0 && r < 4) v += 300 - r * 20;
  if (leads(s, p)) v += 60;
  const others = membersOf(s, p.house).filter((q) => q.id !== p.id && q.standing !== "cloister" && ageOf(s, q) < 42);
  if (!others.length) v += 85;
  return v;
}
