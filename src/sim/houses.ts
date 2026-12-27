import { addBond, addHouse, adult, ageOf, alive, childrenOf, DRIVES, emit, H, headOf, isParent, membersOf, opinion, ordered, P, shiftRel, siblings, spouseOf, theLiving, unionOf, since } from "./realm";
import { clamp } from "./rng";
import { likeness } from "./shields";
import { say } from "./acts";
import { tongueOf } from "./names";
import { holdings, inheritLand, r$, seatOf, splitLand, take } from "./land";
import { dub, inheritFeuds, otherSide } from "./lords";
import type { Happening, Id, Person, Realm, Region } from "./types";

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
    const up: Id[] = [];
    for (const id of level) for (const q of [P(s, id).father, P(s, id).mother]) if (q !== null && !up.includes(q)) up.push(q);
    level = up;
    for (const id of level) if (!seen.has(id)) { seen.add(id); if (ok(P(s, id))) return P(s, id); }
  }
  return null;
}

/** Next in line for a house, as opposed to the throne. */
export function heirOf(s: Realm, h: Id): Person | null {
  const head = headOf(s, h);
  if (!head) return null;
  const ok = (p: Person) => alive(p) && p.house === h && p.id !== head.id && p.standing !== "cloister";
  // No use searching the whole family tree for somebody who is not there.
  return theLiving(s).some(ok) ? nearest(s, head.id, ok) : null;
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
    const seat = seatOf(s, h.id), feud = inheritFeuds(s, next, dead, cause);
    dub(s, h.id);
    // Being passed over hurts most when you were in the room.
    const sore = left.filter((q) => q.id !== next.id && adult(s, q) && q.standing === "free" && !isParent(q, next) && spouseOf(s, q)?.id !== next.id && q.drives.ambition > 0.5
      && (siblings(q, next) || siblings(q, dead) || isParent(dead, q))).sort((a, b) => b.drives.ambition - a.drives.ambition)[0];
    if (!sore && !seat) return;
    const e = emit(s, "inherit", {
      who: sore ? [next, sore, dead] : [next, dead], houses: feud ? [h, otherSide(feud, h.id)] : [h], causes: [cause, feud ? feud.last : null], heat: (sore ? 3.8 : next.rank === "duke" ? 3.4 : 2.6) + (feud ? 0.6 : 0),
      text: sore ? say(s, ["{0} inherits {h0}. {1} expected to.", "{0} is head of {h0} now, and {1} is not. Dinner is quiet."])
        : feud ? say(s, [`{0} inherits ${r$(seat!)}, and the feud with {h1}.`, `{0} has ${r$(seat!)} now. {h1} sends no flowers.`, "{0} leads {h0} now, and hates {h1} as well as anybody."])
        : !adult(s, next) ? say(s, [`${r$(seat!)} belongs to {0} now, who is ${Math.floor(ageOf(s, next))}.`])
        : say(s, [`{0} has ${r$(seat!)} now.`, `{0} inherits ${r$(seat!)} from {1}.`, "{0} leads {h0} now.", `${r$(seat!)} and its debts pass to {0}.`]),
    });
    if (sore) addBond(s, sore.id, next.id, "grudge", 0.3 + sore.drives.ambition * 0.35, e.id);
    return;
  }

  const years = Math.max(1, Math.round((s.t - h.founded) / 12));
  // Land with a name on it goes to somebody who can keep the name: a younger child, before a cousin with a house of their own.
  const fit = (p: Person) => alive(p) && p.standing !== "cloister" && p.standing !== "jail", landed = holdings(s, h.id).length > 0;
  const kin = (landed ? nearest(s, dead.id, (p) => fit(p) && p.id !== s.monarch && !leadsOrWill(s, p)) : null) ?? nearest(s, dead.id, fit);
  if (kin && years > 8) {
    const own = H(s, kin.house);
    if (h.parent === own.id || own.parent === h.id) {
      h.fallen = s.t; h.joined = own.id;
      const e = emit(s, "inherit", { who: [kin, dead], houses: [own, h], causes: [cause], heat: 3.6, text: "{h1} has died out. Its land goes back to {h0}." });
      inheritLand(s, h.id, own.id, e, true);
      return;
    }
    if (!leadsOrWill(s, kin) && kin.id !== s.monarch) {
      // A younger child is spared to carry on a dying name.
      const old = own.id;
      kin.house = h.id;
      h.head = kin.id;
      for (const c of childrenOf(s, kin.id)) if (alive(c) && c.house === old && !unionOf(s, c)) c.house = h.id;
      shiftRel(s, h.id, old, 0.35);
      emit(s, "inherit", { who: [kin, dead], houses: [h, old], causes: [cause], heat: 4.6, text: say(s, ["{1} was the last of {h0}. {0} is next of kin, and takes the name.", "{0} leaves {h1} to inherit {h0} from {1}."]) });
      return;
    }
    if (h.power >= 42 && years > 70 && own.arms.length < 1 && own.power < 45) { unite(s, own.id, h.id, kin, dead, [cause]); return; }
    h.fallen = s.t; h.joined = own.id;
    const e = emit(s, "inherit", { who: [kin, dead], houses: [own, h], causes: [cause], heat: 3.6, text: say(s, ["{1} was the last of {h1}. The land goes to {0}.", "{h1} has died out. {0} of {h0} inherits what is left."]) });
    // Only what they can reach. The rest is somebody else's chance.
    inheritLand(s, h.id, own.id, e);
    return;
  }
  h.fallen = s.t;
  const e = emit(s, "extinct", {
    who: [dead], houses: [h], causes: [cause], heat: years > 60 ? 6.5 : 5, title: `The end of ${h.name}`,
    text: say(s, [
      `{0} was the last of {h0}. It lasted ${years} ${years === 1 ? "year" : "years"}.`,
      `{h0} ends with {0}, after ${years} ${years === 1 ? "year" : "years"}.`,
    ]),
  });
  inheritLand(s, h.id, null, e);
}

/** Two houses become one: quartered arms, both names, everybody under the same roof. */
export function unite(s: Realm, keep: Id, join: Id, heir: Person, other: Person, causes: (Id | null)[], child?: Person): Happening {
  const A = H(s, keep), B = H(s, join);
  const were = membersOf(s, join);
  const wed = alive(other);
  A.power = clamp(A.power + B.power * 0.4, 0, 100);
  A.arms = [...A.arms, { color: B.color, sigil: B.sigil, pattern: B.pattern }].slice(-2);
  A.name = `${A.base}-${B.base}`;
  for (const k of DRIVES) A.ways[k] = (A.ways[k] * A.power + B.ways[k] * B.power) / Math.max(1, A.power + B.power);
  B.fallen = s.t;
  B.joined = A.id;
  for (const p of were) p.house = A.id;
  for (const h of s.houses) if (h.fallen === null && h !== A) shiftRel(s, A.id, h.id, -0.06);
  const e = emit(s, "unite", {
    who: child ? [heir, other, child] : [heir, other], houses: [A, B], causes, heat: 7.4, title: `${A.base} and ${B.base} are one house`,
    text: wed
      ? child ? say(s, ["{0} and {1} join their houses. {2} will inherit both."]) : "{0} and {1} join their houses."
      : say(s, ["{1} was the last of {h1}. {0} inherits it all.", "{0} inherits {h1} from {1}, and joins the two names."]),
  });
  inheritLand(s, join, keep, e, true);
  // A joined name is a name somebody has lost.
  for (const q of were) if (wed && adult(s, q) && q.id !== other.id && q.id !== heir.id && q.drives.ambition + q.drives.temper > 1.05 && !isParent(other, q) && !isParent(q, other))
    addBond(s, q.id, other.id, "grudge", 0.5, e.id);
  return e;
}

/** Older than whoever got it all, and by the same parents. */
export const passedOver = (x: Person, over: Person) => siblings(x, over) && x.father === over.father && x.mother === over.mother && x.born < over.born && !x.bastard;

/**
 * New houses are not whims. Somebody was passed over for a younger one, or cannot stand
 * whoever leads them, or has a family and nothing to inherit. And there has to be land in it.
 * Whoever stands to inherit has every reason to stay, and no family splits twice in a generation.
 */
const settled = (s: Realm, h: Id, years: number) => !since(s, years * 12, (e) => e.type === "cadet" && e.houses[1] === h);
/** Whether somebody would walk out on the head of their house, and how much they want to. */
export function wouldSplit(s: Realm, x: Person, over: Person, line: Id[], hurt: number): number {
  const slighted = passedOver(x, over);
  if (hurt < (slighted ? 0.3 : 0.5) || holdings(s, x.house).length < 2 || ageOf(s, x) < 20 || line[0] === x.id || heirOf(s, x.house)?.id === x.id || !settled(s, x.house, 18)) return 0;
  return hurt * 0.55 + x.drives.ambition * 0.35 + (slighted ? 0.2 : 0);
}
/** The one a house would most like to see settled with land of their own: grown, with a family to feed, close to the head, and never going to inherit. */
export function toSettle(s: Realm, head: Person, line: Id[]): Person | null {
  if (!settled(s, head.house, 18)) return null;
  const heir = heirOf(s, head.house)?.id, kids = (p: Person) => childrenOf(s, p.id).filter(alive).length;
  return membersOf(s, head.house).filter((p) => p.id !== head.id && p.id !== heir && p.standing === "free" && !p.bastard && !p.disinherited && ageOf(s, p) >= 20 && ageOf(s, p) < 50 && !line.slice(0, 2).includes(p.id)
    && (isParent(head, p) || siblings(head, p)) && (spouseOf(s, p) || kids(p)) && spouseOf(s, p)?.id !== s.monarch && opinion(s, head, p) > 0)
    .sort((a, b) => kids(b) - kids(a) || opinion(s, head, b) - opinion(s, head, a))[0] ?? null;
}

/** Somebody walks out and puts up a banner of their own. */
export function cadet(s: Realm, x: Person, cause: Id | null = null, over: Person | null = null, gift: Region | null = null, war = false) {
  const old = x.house;
  const h = addHouse(s, { power: H(s, old).power * (over ? 0.6 : 0.5), parent: old, tongue: tongueOf(x.name) ?? H(s, old).tongue });
  likeness(s, h, H(s, old));
  h.head = h.founder = x.id;
  // Written down at once, in case they are in a monastery by the end of the month.
  h.heads.push({ who: x.id, t: s.t });
  if (!over && !gift) h.free = H(s, old).free;
  // Half what they were raised in, half who they are.
  for (const k of DRIVES) h.ways[k] = (H(s, old).ways[k] + x.drives[k]) / 2;
  x.house = h.id;
  // Children go along, unless they are the one being walked out on, or have a crown to stay for.
  for (const c of s.people) if (alive(c) && isParent(x, c) && !unionOf(s, c) && c.house === old && c.id !== s.monarch && c !== over) c.house = h.id;
  shiftRel(s, old, h.id, over ? -0.55 : 0.2);
  if (over) H(s, old).power = clamp(H(s, old).power * 0.72, 4, 100);
  const e = emit(s, "cadet", {
    who: over ? [x, over] : [x], houses: [h, old], causes: [cause], heat: over ? 5.8 : 5, title: over ? `${H(s, old).name} splits in two` : `House ${h.name}`,
    text: over && war ? say(s, ["{0} will not fight {1} under the same flag. {h1} splits, and {0}'s half is called {h0}.", "Half of {h1} is with {1}. The other half is with {0}, and calls itself {h0}.", "{0} takes down the flag of {h1} before fighting {1}. The new one says {h0}."])
      : over && passedOver(x, over) ? say(s, ["{0} is older than {1}, and got nothing. {0} leaves {h1} with half the men, and founds {h0}.", "{1} was given everything, and {0} was born first. Half of {h1} follows {0} out, as {h0}.", "{0} will not bow to somebody younger. {h1} splits in two, and {0} leads {h0}."])
      : over ? say(s, ["{0} falls out with {1}, and leaves with half the men. The new house is {h0}.", "{0} and {1} split {h1} in two. {0}'s half is called {h0}."])
      : gift ? say(s, [`{0} settles in ${r$(gift)}, and founds {h0}.`, `{0} has a family, and now ${r$(gift)} to keep them in. The new house is {h0}.`, `${r$(gift)} goes to {0}, who was never going to inherit {h1}. The new house is {h0}.`])
      : say(s, ["{0} founds a new house: {h0}."]),
  });
  if (gift) take(s, gift, h.id, e); else splitLand(s, old, h.id, !!over, e);
  for (const q of [old, h.id]) dub(s, q);
  if (over) addBond(s, over.id, x.id, "grudge", 0.55, e.id);
  return e;
}

/** Blood of the crown answers to the name of the crown, whatever they were calling themselves until then. */
export function takeName(s: Realm, p: Person, to: Id, e: Happening | null) {
  const from = p.house;
  if (from === to || H(s, to).fallen !== null) return;
  const led = headOf(s, from)?.id === p.id;
  p.house = to;
  for (const c of childrenOf(s, p.id)) if (alive(c) && c.house === from && (!adult(s, c) || !unionOf(s, c)) && headOf(s, from)?.id !== c.id) c.house = to;
  const h = H(s, from), left = membersOf(s, from).filter((q) => q.standing !== "cloister");
  if (left.length) { if (led) h.head = nearest(s, p.id, (q) => alive(q) && q.house === from && q.standing !== "cloister")?.id ?? left[0].id; return; }
  if (h.fallen !== null) return;
  for (const q of membersOf(s, from)) q.house = to;
  h.fallen = s.t;
  h.joined = to;
  if (e) inheritLand(s, from, to, e, true);
}

/** Families write down who led them, and once a year how much land they had. Nobody reads it until the end. */
export function keepBooks(s: Realm) {
  for (const h of s.houses) {
    if (h.fallen !== null) continue;
    const p = headOf(s, h.id);
    if (p && h.heads[h.heads.length - 1]?.who !== p.id) h.heads.push({ who: p.id, t: s.t });
    if (s.t % 12 === 0) h.land.push(holdings(s, h.id).length);
  }
}

/** Who gives a couple their name: the throne first, then an heiress with a name to save, then the husband. */
export function nameRight(s: Realm, p: Person, line: Id[]): number {
  if (p.id === s.monarch) return 1000;
  const r = line.indexOf(p.id);
  let v = p.sex === "m" ? 100 : 0;
  if (r >= 0 && r < 4) v += 300 - r * 20;
  const landed = holdings(s, p.house).length > 0;
  if (leads(s, p)) v += landed ? 170 : 60;
  else if (landed && heirOf(s, p.house)?.id === p.id) v += 110;
  const others = membersOf(s, p.house).filter((q) => q.id !== p.id && q.standing !== "cloister" && ageOf(s, q) < 42);
  if (!others.length) v += 85;
  return v;
}
