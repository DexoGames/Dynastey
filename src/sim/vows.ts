import { addBond, addThread, adult, ageOf, alive, bond, childrenOf, dropThread, emit, H, headOf, living, livingHouses, opinion, P, shiftRel, siblings, threadsOf } from "./realm";
import { chance, clamp, range } from "./rng";
import { canMarry, kill, marry, say } from "./acts";
import type { Happening, Id, Person, Realm, ThreadOf, Vow } from "./types";

/**
 * Promises, and the people held to make sure of them. Nothing here decides that
 * a wedding turns into a massacre. It only makes sure a broken word is somebody's
 * fault, a guest is in somebody's power, and everybody remembers.
 */
const PRICE = { fealty: 0.24, debt: 0.12, favour: 0.1 };

export function vow(s: Realm, kind: Vow["kind"], by: Person, to: Person, event: Id, o: { about?: Id; size?: number; due?: number } = {}) {
  s.vows = s.vows.filter((v) => !(v.kind === kind && v.by === by.id && v.to === to.id));
  s.vows.push({ id: s.nextId++, kind, by: by.id, to: to.id, about: o.about ?? null, size: o.size ?? 0.5, due: o.due ?? null, event });
}
export const sworn = (s: Realm, by: Id, about: Id) => s.vows.find((v) => v.kind === "fealty" && v.by === by && v.about === about);

/** A word is broken. The person it was given to is not the only one who notices. */
export function forswear(s: Realm, v: Vow, event: Id) {
  s.vows = s.vows.filter((x) => x !== v);
  const by = P(s, v.by), to = P(s, v.to);
  by.honour = clamp(by.honour - PRICE[v.kind]);
  if (alive(to)) addBond(s, to.id, by.id, "grudge", 0.45 + v.size * 0.4, event);
  if (v.about !== null && v.about !== v.to && alive(P(s, v.about))) addBond(s, v.about, by.id, "grudge", 0.6, event);
  shiftRel(s, by.house, to.house, -0.4);
}
export function keep(s: Realm, v: Vow) {
  s.vows = s.vows.filter((x) => x !== v);
  P(s, v.by).honour = clamp(P(s, v.by).honour + 0.08);
}

/** Promises outlive people: crowns inherit debts, and families inherit what they are owed. */
export function bequeath(s: Realm, dead: Person) {
  for (const v of [...s.vows]) {
    const mine = v.by === dead.id, owed = v.to === dead.id;
    if (!mine && !owed && v.about !== dead.id) continue;
    if (v.kind === "fealty") { if (mine || v.about === dead.id) s.vows = s.vows.filter((x) => x !== v); continue; }
    if (owed) { const h = headOf(s, dead.house); if (h && h.id !== v.by) v.to = h.id; else s.vows = s.vows.filter((x) => x !== v); }
    if (mine && v.kind === "favour") s.vows = s.vows.filter((x) => x !== v);
  }
}

// ---- betrothals -------------------------------------------------------------

export const betrothed = (s: Realm, id: Id): ThreadOf<"betrothal"> | undefined => threadsOf(s, "betrothal").find((t) => t.a === id || t.b === id);

export function betroth(s: Realm, a: Person, b: Person, causes: (Id | null)[], text?: string): Happening {
  const [x, y] = [headOf(s, a.house) ?? a, headOf(s, b.house) ?? b];
  const young = !adult(s, a) || !adult(s, b);
  const e = emit(s, "betrothal", {
    who: [a, b], houses: [a.house, b.house], causes, heat: 4,
    text: text ?? (young ? say(s, ["{h0} and {h1} sign a treaty. {0} and {1} will marry when both are grown. Nobody has mentioned it to {0} or {1}.", "{0} is promised to {1}, for whenever they are old enough. {h0} and {h1} shake on it."])
      : say(s, ["{h0} and {h1} agree a match: {0} and {1}, in a year or so, with witnesses.", "{0} is promised to {1}. It is mostly about a river."])),
  });
  shiftRel(s, a.house, b.house, 0.35);
  addThread(s, { kind: "betrothal", a: a.id, b: b.id, sworn: [x.id, y.id], cause: e.id });
  return e;
}

export function tickBetrothal(s: Realm, t: ThreadOf<"betrothal">) {
  const a = P(s, t.a), b = P(s, t.b);
  if (!alive(a) || !alive(b) || a.standing === "cloister" || b.standing === "cloister" || a.house === b.house) return dropThread(s, t);
  const wait = Math.max(0, 18.5 - Math.min(ageOf(s, a), ageOf(s, b)));
  t.progress = wait > 0 ? clamp(1 - wait / 18, 0, 0.85) : clamp(Math.max(0.85, t.progress) + 0.012);
  if (t.progress < 1) return;
  dropThread(s, t);
  if (canMarry(s, a, b)) marry(s, a, b, clamp(0.3 + opinion(s, a, b) / 150 + range(s, -0.1, 0.25)), [t.cause], say(s, ["{0} marries {1}, as promised. {h0} and {h1} count each other's guests.", "The treaty is honoured: {0} weds {1}, and both families stay for the food."]));
}

/** One of them has married somebody else. */
export function jilt(s: Realm, t: ThreadOf<"betrothal">, by: Person, cause: Id) {
  dropThread(s, t);
  const left = P(s, t.a === by.id ? t.b : t.a);
  if (!alive(left)) return;
  const head = headOf(s, left.house) ?? left;
  const mine = headOf(s, by.house) ?? by;
  const e = emit(s, "jilt", {
    who: head.id === left.id ? [left, by] : [left, by, head], houses: [left.house, by.house], causes: [t.cause, cause], heat: 5.6,
    text: head.id === left.id ? say(s, ["{0} was promised to {1}, and learns of the wedding from a pedlar.", "{0} still has the ring {1} was going to wear."])
      : say(s, ["{0} was promised to {1}. {2} has already paid for the feast, and will remember it.", "{1} was promised to {0}. {2} of {h0} says it does not matter, four times."]),
  });
  by.honour = clamp(by.honour - 0.16);
  mine.honour = clamp(mine.honour - 0.05);
  addBond(s, head.id, by.id, "grudge", 0.62 + head.drives.temper * 0.3, e.id);
  if (mine.id !== by.id) addBond(s, head.id, mine.id, "grudge", 0.45, e.id);
  if (left.id !== head.id) addBond(s, left.id, by.id, "grudge", 0.4, e.id);
  shiftRel(s, left.house, by.house, -0.75);
}

// ---- wards ------------------------------------------------------------------

/** A child of one house who could be raised in another. */
export const spare = (s: Realm, h: Id): Person | null =>
  living(s).filter((p) => p.house === h && p.ward === null && p.id !== s.monarch && ageOf(s, p) >= 5 && ageOf(s, p) < 15 && p.standing === "free").sort((a, b) => a.born - b.born)[0] ?? null;

export function giveWard(s: Realm, c: Person, keeper: Person, cause: Id | null, hostage: boolean) {
  c.ward = keeper.house;
  const e = emit(s, "ward", {
    who: [c, keeper], houses: [c.house, keeper.house], causes: [cause], heat: hostage ? 5 : 3.4,
    text: hostage ? say(s, ["{0} is sent to live with {1} as proof that {h0} means it. {He0} has a nice room. The door is watched.", "{1} takes {0} home as a guest, for as long as {h0} behaves."])
      : say(s, ["{0} is sent to {h1} to learn riding, Latin and whatever {1} thinks is important.", "{1} agrees to bring up {0} of {h0}. {He0} packs a wooden sword."]),
  });
  return e;
}

export function tickWards(s: Realm) {
  for (const c of living(s)) {
    if (c.ward === null) continue;
    const h = H(s, c.ward);
    if (h.fallen !== null || c.ward === c.house || c.id === s.monarch) { c.ward = null; continue; }
    const why = s.log.filter((e) => e.type === "ward" && e.who[0] === c.id).pop()?.id ?? null;
    if (s.t % 12 === c.id % 12) {
      // You cannot help growing up with people.
      const near = living(s).filter((q) => q.house === h.id && Math.abs(ageOf(s, q) - ageOf(s, c)) < 9);
      const q = near.length ? near[Math.floor(range(s, 0, near.length))] : headOf(s, h.id);
      if (q) { const kind = opinion(s, c, q) > -8 ? "friend" : "grudge"; addBond(s, c.id, q.id, kind, 0.3, why ?? 0); addBond(s, q.id, c.id, kind, 0.25, why ?? 0); }
    }
    if (!adult(s, c)) continue;
    c.ward = null;
    const keeper = headOf(s, h.id), home = headOf(s, c.house);
    if (!keeper || !home || home.id === c.id) continue;
    const fonder = opinion(s, c, keeper) > opinion(s, c, home) + 12;
    emit(s, "homecoming", {
      who: [c, keeper, home], houses: [c.house, h], causes: [why], heat: fonder ? 4.4 : 2.4,
      text: fonder ? say(s, ["{0} is free to leave {h1}, and cries at the gate. {2} is a stranger {he0} happens to be related to.", "{0} comes home to {h0} speaking like {h1}. {2} does not care for it."]) : say(s, ["{0} is grown, and rides home from {h1} without stopping.", "{0} leaves {h1} at last, and takes one spoon as a souvenir."]),
    });
    if (fonder) { addBond(s, c.id, keeper.id, "friend", 0.5, why ?? 0); if (c.drives.ambition > 0.5) addBond(s, c.id, home.id, "grudge", 0.4, why ?? 0); }
  }
}

/** The bargain was that nobody would take up arms. */
export function hostagesPay(s: Realm, rebel: Person, against: Person, cause: Id) {
  for (const c of living(s)) {
    if (c.ward !== against.house || c.house !== rebel.house) continue;
    c.ward = null;
    const k = against, cold = (1 - k.drives.mercy) * 0.8 + k.drives.temper * 0.3 - Math.max(0, opinion(s, k, c)) / 90;
    if (cold > 0.62) {
      const e = kill(s, c, "vanished", { killer: k, causes: [cause], heat: 7.6, type: "murder", text: say(s, ["{0} was the promise that {h0} would keep the peace. {1} does not make the threat twice.", "{1} sends {h0} an empty saddle. It was {0}'s."]) });
      k.honour = clamp(k.honour - 0.14);
      addBond(s, rebel.id, k.id, "grudge", 1, e.id);
    } else emit(s, "pardon", { who: [k, c], houses: [c.house], causes: [cause], heat: 5, text: say(s, ["{1} was a hostage against exactly this. {0} looks at {him1} for a long time, and sends {him1} home.", "By rights {1} should pay for it. {0} gives {him1} a horse and an hour's start."]) }), (k.honour = clamp(k.honour + 0.12)), addBond(s, c.id, k.id, "friend", 0.7, cause);
  }
}
/** Kin of theirs who would suffer for it. */
export const held = (s: Realm, p: Person, by: Id) => living(s).some((c) => c.ward === by && c.house === p.house && (siblings(c, p) || childrenOf(s, p.id).includes(c) || c.house === p.house));

// ---- debts and thanks ---------------------------------------------------------

export function tickVows(s: Realm) {
  for (const v of [...s.vows]) {
    if (!s.vows.includes(v)) continue;
    // The crown's debts belong to whoever is wearing it.
    if (v.kind === "debt" && !alive(P(s, v.by))) { if (s.monarch === null) continue; if (s.monarch === v.to) { s.vows = s.vows.filter((x) => x !== v); continue; } v.by = s.monarch; }
    const by = P(s, v.by), to = P(s, v.to);
    if (!alive(by) || !alive(to) || H(s, to.house).fallen !== null || by.house === to.house) { s.vows = s.vows.filter((x) => x !== v); continue; }
    if (v.about !== null && s.monarch === v.about && v.kind === "fealty") { if (s.t - (P(s, v.about).crowned ?? s.t) > 24) keep(s, v); continue; }
    if (v.due === null || s.t < v.due || s.monarch !== by.id || threadsOf(s, "war").length) continue;
    const inherited = !s.log[v.event].who.includes(by.id);
    if (v.kind === "debt") {
      const rich = H(s, by.house).power;
      if (rich > 30 && chance(s, by.honour * 0.75 + rich / 260 - (inherited ? 0.2 : 0))) {
        keep(s, v);
        H(s, by.house).power = clamp(rich - 9, 4, 100);
        H(s, to.house).power = clamp(H(s, to.house).power + 12, 0, 100);
        emit(s, "repaid", { who: [by, to], houses: [to.house], causes: [v.event], heat: 2.6, text: say(s, ["{0} pays {1} back, with interest and a very stiff letter.", "The crown's debt to {h0} is settled. {1} counts it in front of {0}."]) });
      } else {
        const e = emit(s, "default", { who: [by, to], houses: [to.house], causes: [v.event], heat: 5.2, text: inherited ? say(s, ["{0} does not consider {himself0} bound by a dead monarch's debts. {1} does.".replace("{himself0}", by.sex === "f" ? "herself" : "himself"), "{1} brings the bill. {0} asks to see the signature, then says it is not {his0}."]) : say(s, ["{0} cannot pay {1}, and offers a title instead. {1} already has one.", "{1} asks for the money. {0} asks after {1}'s health. Both understand."]) });
        forswear(s, v, e.id);
      }
    } else if (v.kind === "favour") {
      const e = emit(s, "slighted", { who: [to, by], houses: [to.house], causes: [v.event], heat: 5, text: say(s, ["{0} put {1} on the throne, and is still waiting to be thanked.", "{0} is seated at the third table. {He0} remembers when {1} had no table at all.", "{1} gives another office to somebody else. {0}, who won {him1} the crown, smiles all through the ceremony."]) });
      forswear(s, v, e.id);
    }
  }
  if (s.feast && s.t > s.feast.until) s.feast = null;
}

export const lordsOf = (s: Realm, but: Id): Person[] => livingHouses(s).filter((h) => h.id !== but).map((h) => headOf(s, h.id)).filter((p): p is Person => !!p && adult(s, p) && p.standing === "free");
export const grudgeStr = (s: Realm, a: Id, b: Id) => bond(s, a, b, "grudge")?.str ?? 0;
