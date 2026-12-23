import {
  addBond, addPerson, addThread, adult, ageOf, alive, bond, childrenOf, closeKin, dropThread, emit, H, headOf, isParent,
  living, livingHouses, opinion, P, related, shiftRel, siblings, spouseOf, threadsOf, unionOf,
} from "./realm";
import { chance, clamp, hash, pick, range } from "./rng";
import { lineOfSuccession } from "./succession";
import { startWar, claimantFell } from "./war";
import type { DeathHow, EventType, Happening, Id, Person, Realm, Secret } from "./types";

/** Choose a phrasing without disturbing the simulation's dice. */
export function say(s: Realm, xs: string[]): string {
  // Least recently used first; ties are broken by a stateless hash.
  const key = (x: string) => x.replace(/\d+/g, "#").slice(0, 48);
  const best = xs.map((x, i) => ({ x, v: (s.said[key(x)] ?? -9999) + hash(s.seed, s.log.length, i) * 900 })).sort((a, b) => a.v - b.v)[0].x;
  s.said[key(best)] = s.log.length;
  return best;
}

/** How close somebody stands to the crown, 0..1. */
export function stake(s: Realm, id: Id, line = lineOfSuccession(s)): number {
  if (id === s.monarch) return 1;
  const r = line.indexOf(id);
  const own = r < 0 ? 0 : [0.9, 0.7, 0.55, 0.45, 0.35, 0.3][r] ?? 0.2;
  const sp = s.monarch !== null && spouseOf(s, P(s, s.monarch))?.id === id ? 0.7 : 0;
  return Math.max(own, sp);
}

const DEATHS: Record<DeathHow, string[]> = {
  age: ["{0} died in bed, which in this family counts as an achievement.", "{0} went to sleep and declined to wake.", "Old age took {0} before anyone else could.", "{0} died of being old, surrounded by people asking about the will."],
  illness: ["The fever finished {0}.", "{0} died of a cough three physicians had called nothing.", "The leeches did not save {0}. The leeches are fine.", "{0} wasted away behind a closed door."],
  plague: ["The plague came for {0}.", "{0} went into the plague pit with a crowned head and a common blanket.", "{0} nursed the sick, then joined them."],
  childbirth: ["{0} died bringing a child into this family.", "{0} did not survive the birth."],
  poison: ["{0} raised a cup and never put it down.", "{0} complained that the wine tasted of almonds."],
  dagger: ["{0} was found with a dagger where no dagger should be.", "{0} was stabbed on the back stairs."],
  fall: ["{0} fell from the tower. {He0} had never liked heights.", "{0} went out of a window. The window was shut at the time."],
  hunt: ["{0} rode out hunting and was carried back.", "A boar got the better of {0}.", "{0} was struck by an arrow meant for a stag, allegedly."],
  axe: ["{0} knelt at the block."],
  battle: ["{0} was cut down in the fighting."],
  duel: ["{0} died in the duel."],
  tourney: ["A splinter from a lance went through {0}'s visor.", "{0} was unhorsed at the tourney and did not get up."],
  pie: ["{0} choked on a pie. The cook has left the country.", "{0} died in a contest involving eels."],
  drown: ["{0}'s ship went down in calm water.", "{0} drowned crossing a river {he0} had crossed a hundred times."],
  vanished: ["{0}'s ship never came home. No body was found.", "{0} walked into the woods and was not seen again."],
  goose: ["{0} was killed by a goose. The chronicler asked twice.", "{0} was thrown from a horse frightened by a goose."],
  bath: ["{0} slipped in the bath, a thing {he0} took once a year."],
};

export interface KillOpts { killer?: Person | null; secret?: boolean; causes?: (Id | null | undefined)[]; text?: string; heat?: number; type?: EventType; who?: Person[] }

export function kill(s: Realm, p: Person, how: DeathHow, o: KillOpts = {}): Happening {
  const line = lineOfSuccession(s);
  const st = stake(s, p.id, line);
  const killer = o.killer ?? null;
  const wasMonarch = s.monarch === p.id;
  const heat = o.heat ?? Math.min(10, 2 + st * 4 + p.fame * 0.25 + (killer ? 1.5 : 0) + (wasMonarch ? 1.5 : 0));
  p.died = s.t;
  p.how = how;
  if (killer) {
    p.killer = killer.id;
    killer.kills++;
  }
  const e = emit(s, o.type ?? "death", {
    who: [p, ...(killer ? [killer] : []), ...(o.who ?? [])], houses: [p.house], causes: o.causes, heat, how,
    text: o.text ?? say(s, DEATHS[how]), secret: o.secret,
  });

  if (killer && !o.secret) blame(s, p, killer, e.id, how === "axe" ? 0.55 : 0.85);
  const u = unionOf(s, p);
  if (u) {
    u.end = s.t;
    u.endHow = "death";
    P(s, u.a).union = P(s, u.b).union = null;
  }
  for (const t of [...s.threads]) {
    if (t.kind === "courtship") {
      if (t.target === p.id) dropThread(s, t);
      else t.suitors = t.suitors.filter((x) => x.who !== p.id);
    } else if (t.kind === "plot") {
      if (t.by === p.id || t.victim === p.id) dropThread(s, t);
      else t.allies = t.allies.filter((x) => x !== p.id);
    } else if (t.kind === "affair" && (t.a === p.id || t.b === p.id)) dropThread(s, t);
    else if (t.kind === "pregnancy" && t.mother === p.id) dropThread(s, t);
    else if (t.kind === "illness" && t.who === p.id) dropThread(s, t);
    else if (t.kind === "regency" && t.child === p.id) dropThread(s, t);
    else if (t.kind === "regency" && t.regent === p.id) {
      const r = chooseRegent(s, P(s, t.child));
      if (r) {
        t.regent = r.id;
        emit(s, "regency", { who: [r, t.child], causes: [e.id], heat: 4, text: "{0} takes over as regent for {1}." });
      } else dropThread(s, t);
    }
  }
  if (wasMonarch) throneEmpty(s, p, e.id);
  claimantFell(s, p, e.id);
  if (!s.people.some((q) => alive(q) && q.house === p.house) && H(s, p.house).fallen === null) {
    H(s, p.house).fallen = s.t;
    const years = Math.max(1, Math.round((s.t - H(s, p.house).founded) / 12));
    emit(s, "extinct", {
      who: [p], houses: [p.house], causes: [e.id], heat: years > 60 ? 6.5 : 5, title: `The end of ${H(s, p.house).name}`,
      text: say(s, [
        `With {0} gone there is nobody left called {h0}. The banner comes down after ${years} years.`,
        `House {h0} is finished. ${years} years, and the last of them was {0}.`,
      ]),
    });
  }
  return e;
}

/** The dead person's kin remember who did it. Grudges are what drive the next generation. */
export function blame(s: Realm, victim: Person, killer: Person, cause: Id, str: number) {
  for (const q of living(s)) {
    if (q.id === killer.id || !closeKin(s, q, victim)) continue;
    if (opinion(s, q, victim) < -10) continue;
    addBond(s, q.id, killer.id, "grudge", str * range(s, 0.7, 1.1), cause);
  }
  shiftRel(s, victim.house, killer.house, -0.35);
}

// ---- the throne ----------------------------------------------------------

export function chooseRegent(s: Realm, child: Person): Person | null {
  const kin = living(s).filter((p) => p.id !== child.id && adult(s, p) && p.standing === "free");
  const score = (p: Person) =>
    (isParent(p, child) ? 60 : 0) + (p.house === child.house ? 30 : 0) + (siblings(p, child) ? 30 : 0) + p.drives.ambition * 30 + H(s, p.house).power * 0.2;
  return kin.sort((a, b) => score(b) - score(a))[0] ?? null;
}

function endReign(s: Realm) {
  const r = s.reigns[s.reigns.length - 1];
  if (!r || r.end !== null) return;
  r.end = s.t;
  const p = P(s, r.who);
  r.epithet = p.epithet = epithetFor(s, p, r.start);
}

function epithetFor(s: Realm, p: Person, start: number): string {
  const years = (s.t - start) / 12;
  const during = s.log.slice(-400).filter((e) => e.t >= start && e.who.includes(p.id));
  const n = (t: EventType) => during.filter((e) => e.type === t && e.who[0] !== undefined).length;
  const wives = s.unions.filter((u) => u.a === p.id || u.b === p.id).length;
  const kids = childrenOf(s, p.id).length;
  const d = p.drives;
  const opts: [string, number][] = [
    ["the Brief", years < 1.5 ? 9 : 0],
    ["the Child", ageOf(s, p) < 18 ? 10 : 0],
    ["the Bloody", n("execute") >= 2 ? 6 + n("execute") : 0],
    ["the Kinslayer", p.kills > 0 && s.people.some((q) => q.killer === p.id && closeKin(s, q, p)) ? 8 : 0],
    ["the Often Wed", wives >= 3 ? 7 + wives * 0.3 : 0],
    ["the Fruitful", kids >= 6 ? 5 : 0],
    ["the Barren", kids === 0 && years > 8 ? 4 : 0],
    ["the Usurper", during.some((e) => e.type === "usurp" && e.who[0] === p.id) ? 8.5 : 0],
    ["the Long", years > 34 ? 6.5 : 0],
    ["the Merciful", n("pardon") >= 1 && d.mercy > 0.6 ? 5 : 0],
    ["the Mad", n("madness") > 0 ? 7 : 0],
    ["the Scarred", p.scar ? 4.5 : 0],
    ["the Unlucky", p.how === "pie" || p.how === "goose" || p.how === "bath" ? 9.5 : 0],
    ["the Twice Dead", p.returned !== undefined ? 9 : 0],
    ["the Conqueror", n("warend") > 0 && d.valour > 0.6 ? 6 : 0],
    ["the Pious", d.faith > 0.78 ? 3.5 : 0],
    ["the Godless", d.faith < 0.22 ? 3.4 : 0],
    ["the Cruel", d.mercy < 0.22 ? 3.8 : 0],
    ["the Kind", d.mercy > 0.78 ? 3.6 : 0],
    ["the Sly", d.guile > 0.78 ? 3.7 : 0],
    ["the Simple", d.guile < 0.2 ? 3.3 : 0],
    ["the Bold", d.valour > 0.78 ? 3.5 : 0],
    ["the Timid", d.valour < 0.22 ? 3.5 : 0],
    ["the Fair", d.charm > 0.78 ? 3.4 : 0],
    ["the Dull", d.charm < 0.24 ? 3.3 : 0],
    ["the Wrathful", d.temper > 0.8 ? 3.6 : 0],
    ["the Quiet", 1.5], ["the Adequate", 1.4 + hash(p.id, s.seed)], ["the Middling", 1.4 + hash(p.id, s.seed, 2)],
  ];
  const recent = new Set(s.reigns.slice(-5).map((r) => r.epithet));
  return opts.filter(([k]) => !recent.has(k)).sort((a, b) => b[1] - a[1])[0][0];
}

/** Would they raise a banner against this heir? Character and weakness decide, not the director. */
function appetite(s: Realm, p: Person, heir: Person, rank: number): number {
  if (!adult(s, p) || p.standing === "cloister" || isParent(p, heir) || spouseOf(s, p)?.id === heir.id) return 0;
  const power = H(s, p.house).power / 100;
  let v = p.drives.ambition * 0.85 + p.drives.valour * 0.25 + power * 0.5 - 1.24;
  v += rank >= 0 ? 0.3 - rank * 0.05 : -0.12;
  if (ageOf(s, heir) < 16) v += 0.2;
  if (heir.standing === "jail") v += 0.15;
  v -= opinion(s, p, heir) / 260;
  if (bond(s, p.id, heir.id, "grudge")) v += 0.15;
  return v;
}

export function throneEmpty(s: Realm, old: Person, cause: Id) {
  endReign(s);
  s.monarch = null;
  const line = lineOfSuccession(s, old.id);
  const heir = line.length ? P(s, line[0]) : null;
  for (const t of threadsOf(s, "regency")) dropThread(s, t);

  const war = threadsOf(s, "war")[0];
  if (war) {
    const loyal = war.sides.find((x) => x.claimant === old.id);
    if (loyal && heir && !war.sides.some((x) => x !== loyal && x.claimant === heir.id)) {
      loyal.claimant = heir.id;
      crown(s, heir, "heir", [cause]);
    }
    return; // claimantFell settles the rest
  }

  const recentWar = s.director.used.war ?? 0;
  if (heir) {
    const rivals = living(s)
      .filter((p) => p.id !== heir.id && (line.includes(p.id) || p.standing === "exile" || headOf(s, p.house)?.id === p.id || p.returned !== undefined))
      .map((p) => ({ p, v: appetite(s, p, heir, line.indexOf(p.id)) - recentWar * 0.45 }))
      .filter((x) => x.v > 0.08 && chance(s, 0.35 + x.v))
      .sort((a, b) => b.v - a.v);
    const bold = rivals.filter((x, i) => rivals.findIndex((y) => y.p.house === x.p.house) === i).slice(0, 2).map((x) => x.p);
    if (bold.length) startWar(s, "succession", [heir, ...bold], [cause]);
    else crown(s, heir, "heir", [cause]);
    return;
  }
  const lords = livingHouses(s)
    .map((h) => headOf(s, h.id))
    .filter((p): p is Person => !!p && adult(s, p) && p.standing === "free")
    .sort((a, b) => H(s, b.house).power * (0.5 + b.drives.ambition) - H(s, a.house).power * (0.5 + a.drives.ambition))
    .slice(0, 3);
  if (lords.length > 1) startWar(s, "succession", lords, [cause]);
  else if (lords.length) crown(s, lords[0], "elected", [cause]);
  else {
    // Nobody at all. The realm sends for a stranger.
    const any = living(s).filter((p) => p.standing !== "cloister").sort((a, b) => a.born - b.born)[0];
    if (any) crown(s, any, "elected", [cause]);
    else s.law = "eldest";
  }
}

export type CrownHow = "heir" | "war" | "elected" | "usurp" | "founding";

export function crown(s: Realm, p: Person, how: CrownHow, causes: (Id | null | undefined)[]) {
  const prev = s.reigns[s.reigns.length - 1];
  endReign(s);
  const oldHouse = prev ? prev.house : null;
  s.monarch = p.id;
  p.standing = "free";
  p.bastard = false;
  p.disinherited = false;
  p.regnal = 1 + s.reigns.filter((r) => P(s, r.who).name === p.name && P(s, r.who).sex === p.sex).length;
  p.crowned = s.t;
  s.reigns.push({ who: p.id, house: p.house, start: s.t, end: null });
  if (s.law === "chosen") s.chosenHeir = null;
  const h = H(s, p.house);
  h.power = clamp(h.power + 14, 0, 100);
  if (how === "founding") return;
  const newDynasty = oldHouse !== null && oldHouse !== p.house;
  const age = Math.floor(ageOf(s, p));
  const kid = age < 16;
  const text = newDynasty
    ? say(s, ["The crown leaves [h" + oldHouse + "|" + H(s, oldHouse!).name + "] for the first time in memory. {0} makes {h0} a royal house.", "{0} is crowned, and {h0} rules. In every tavern the signs are being repainted."])
    : kid
      ? `{0} is crowned at ${age === 0 ? "less than a year old" : age}. The crown has to be held in place.`
      : how === "war" ? say(s, ["{0} takes the crown off the battlefield and puts it on.", "Nobody is left to object, so {0} is crowned."])
      : say(s, [`{0} is crowned at ${age}. Everyone kneels, some more slowly than others.`, `At ${age}, {0} takes the throne.`, `The crown passes to {0}, ${age} and already tired.`, `{0} is crowned in the rain at ${age}.`]);
  const e = emit(s, "coronation", { who: [p], houses: [p.house], causes, heat: newDynasty ? 8.5 : 6.5, text, title: newDynasty ? `House ${h.name} takes the throne` : undefined });
  if (kid) {
    const r = chooseRegent(s, p);
    if (r) {
      addThread(s, { kind: "regency", regent: r.id, child: p.id, cause: e.id });
      emit(s, "regency", { who: [r, p], causes: [e.id], heat: 4.5, text: say(s, ["{0} will rule until {1} is grown. {0} seems comfortable already.", "{0} is named regent for {1}, and moves into the good bedroom."]) });
    }
  }
  return e;
}

// ---- marriage ------------------------------------------------------------

const anchored = (s: Realm, p: Person) => s.unions.some((u) => u.a === p.id && childrenOf(s, u.a).some(alive)) ;
const pull = (s: Realm, p: Person, line: Id[]) =>
  (p.id === s.monarch ? 200 : 0) + (line.includes(p.id) ? 90 - line.indexOf(p.id) * 6 : 0) + H(s, p.house).power * 0.5 +
  (s.people.filter((q) => alive(q) && q.house === p.house).length < 3 ? 40 : 0) + (p.returned !== undefined ? 10 : 0);

export function canMarry(s: Realm, a: Person, b: Person): boolean {
  return alive(a) && alive(b) && a.id !== b.id && adult(s, a) && adult(s, b) && !unionOf(s, a) && !unionOf(s, b)
    && a.standing === "free" && b.standing === "free" && !related(s, a.id, b.id) && !(anchored(s, a) && anchored(s, b));
}

export function marry(s: Realm, x: Person, y: Person, love: number, causes: (Id | null)[], text?: string, type: EventType = "wedding"): Happening {
  const line = lineOfSuccession(s);
  const xa = anchored(s, x);
  const ya = anchored(s, y);
  const xStays = xa !== ya ? xa : pull(s, x, line) >= pull(s, y, line);
  const [a, b] = xStays ? [x, y] : [y, x];
  const u = { id: s.unions.length, a: a.id, b: b.id, start: s.t, end: null, love: clamp(love), event: null as Id | null };
  s.unions.push(u);
  a.union = b.union = u.id;
  shiftRel(s, a.house, b.house, 0.3);
  const st = Math.max(stake(s, a.id, line), stake(s, b.id, line));
  for (const t of [...s.threads])
    if (t.kind === "courtship") {
      if (t.target === x.id || t.target === y.id) dropThread(s, t);
      else t.suitors = t.suitors.filter((q) => q.who !== x.id && q.who !== y.id);
    }
  const e = emit(s, type, {
    who: [a, b], houses: [a.house, b.house], causes, heat: Math.min(8, 2.2 + st * 3.6 + (type === "elope" ? 1.5 : 0)),
    text: text ?? (love > 0.6
      ? say(s, ["{0} marries {1}. They appear to mean it.", "{0} and {1} are wed, and dance until the candles give out.", "{0} weds {1} of {h1}. Several people cry, two of them from joy."])
      : say(s, ["{0} marries {1}, and {h0} and {h1} shake hands over their heads.", "{0} and {1} are wed. Both look at the ceiling.", "{0} marries {1} of {h1}. The dowry is handsome."])),
  });
  u.event = e.id;
  if (love > 0.55) addBond(s, a.id, b.id, "love", love, e.id), addBond(s, b.id, a.id, "love", love, e.id);
  return e;
}

export function birth(s: Realm, mother: Person, father: Person | null, trueFather: Person | null, cause: Id, bastard: boolean): Person {
  const u = unionOf(s, mother) ?? s.unions.filter((x) => x.b === mother.id || x.a === mother.id).pop();
  const house = !bastard && u ? P(s, u.a).house : bastard && !father ? mother.house : (father ?? mother).house;
  const c = addPerson(s, {
    house, mother: mother.id, father: father?.id ?? null, trueFather: trueFather && trueFather.id !== father?.id ? trueFather.id : null, bastard, age: 0,
  });
  const r = lineOfSuccession(s).indexOf(c.id);
  const st = stake(s, c.id);
  const secret = c.trueFather !== null && !bastard;
  const word = c.sex === "f" ? "daughter" : "son";
  const e = emit(s, bastard ? "lovechild" : "birth", {
    who: [c, mother, ...(father ? [father] : [])], houses: [house], causes: [cause], heat: bastard ? 5 : r === 0 ? 5 : 1.4 + st * 2.5,
    text: bastard
      ? father === null ? `{1} has a ${word}, {0}, and will not say whose.` : say(s, [`{1} has a ${word} by {2}. They call {him0} {0} and nobody calls it proper.`, `{0} is born on the wrong side of the blanket to {1} and {2}.`])
      : r === 0 ? say(s, [`A ${word}, {0}, is born to {1}. The bells ring because there is an heir.`, `{0} is born, and is next in line before {he0} can hold up {his0} own head.`])
      : say(s, [`{1} has a ${word}, {0}.`, `{0} is born to {1}.`, `A ${word} for {1}: {0}, loud and healthy.`, `{1} names {his1} new ${word} {0}.`]),
  });
  if (secret) {
    addSecret(s, "bastard", c.id, c.trueFather, [mother.id, c.trueFather!], e.id);
    emit(s, "lovechild", {
      who: [c, mother, P(s, c.trueFather!)], causes: [e.id, cause], heat: 6, secret: true,
      text: say(s, ["{0} has {2}'s eyes. Only {1} and {2} have noticed.", "{0} is not {1}'s husband's child. {2} counts the months and says nothing."]),
    });
  }
  return c;
}

export function addSecret(s: Realm, kind: Secret["kind"], subject: Id, other: Id | null, known: Id[], event: Id): Secret {
  const x: Secret = { id: s.nextId++, kind, subject, other, known, event, open: true };
  s.secrets.push(x);
  return x;
}

// ---- judgement -----------------------------------------------------------

export type Fate = "execute" | "exile" | "jail" | "cloister" | "pardon";

/** What the crown does with somebody caught. The judge's temperament decides. */
export function sentence(s: Realm, culprit: Person, cause: Id, severity: number, why: string): Fate | null {
  if (!alive(culprit) || culprit.id === s.monarch || culprit.standing === "cloister") return null;
  const regent = threadsOf(s, "regency")[0];
  const judge = regent ? P(s, regent.regent) : s.monarch !== null ? P(s, s.monarch) : null;
  if (!judge || judge.id === culprit.id) return null;
  const op = opinion(s, judge, culprit) / 100;
  const harsh = severity + (0.5 - judge.drives.mercy) * 0.9 + (judge.drives.temper - 0.5) * 0.4 - op * 0.5 + range(s, -0.15, 0.15);
  const young = !adult(s, culprit);
  const fate: Fate = young ? "exile" : harsh > 0.84 ? "execute" : harsh > 0.5 ? (chance(s, 0.5) ? "jail" : "exile") : harsh > 0.3 ? pick(s, ["exile", "cloister", "jail"] as const) : "pardon";
  apply(s, judge, culprit, fate, cause, why);
  return fate;
}

export function apply(s: Realm, judge: Person, c: Person, fate: Fate, cause: Id, why: string) {
  const st = stake(s, c.id);
  if (fate !== "pardon") cancelSchemes(s, c);
  switch (fate) {
    case "execute":
      kill(s, c, "axe", {
        killer: judge, causes: [cause], type: "execute", heat: Math.min(9.5, 6.5 + st * 2 + c.fame * 0.12),
        text: say(s, [`{0} goes to the block ${why}. {1} watches from a window.`, `{1} has {0}'s head off ${why}.`, `{0} is executed ${why}, and makes a very good speech first.`]),
      });
      break;
    case "exile": {
      c.standing = "exile";
      const e = emit(s, "exile", { who: [c, judge], houses: [c.house], causes: [cause], heat: 5 + st * 1.5, text: say(s, [`{1} banishes {0} ${why}.`, `{0} is put on a boat ${why}. {He0} looks back once, at {1}.`]) });
      addBond(s, c.id, judge.id, "grudge", 0.7, e.id);
      break;
    }
    case "jail": {
      c.standing = "jail";
      const e = emit(s, "jail", { who: [c, judge], houses: [c.house], causes: [cause], heat: 4.6 + st * 1.5, text: say(s, [`{0} is locked in the tower ${why}.`, `{1} puts {0} in a cell with a view of the sea ${why}.`]) });
      addBond(s, c.id, judge.id, "grudge", 0.6, e.id);
      break;
    }
    case "cloister":
      c.standing = "cloister";
      emit(s, "cloister", { who: [c, judge], houses: [c.house], causes: [cause], heat: 4.2 + st, text: say(s, [`{0} is sent to a cold monastery ${why}.`, `{1} makes {0} take holy vows ${why}.`]) });
      break;
    case "pardon":
      emit(s, "pardon", { who: [judge, c], causes: [cause], heat: 4, text: say(s, ["{0} pardons {1}, to general astonishment.", "{0} forgives {1}. {1} finds this hard to forgive."]) });
      addBond(s, c.id, judge.id, "friend", 0.4, cause);
  }
}

export function cancelSchemes(s: Realm, p: Person) {
  s.threads = s.threads.filter((t) => !(
    (t.kind === "plot" && t.by === p.id) || (t.kind === "affair" && (t.a === p.id || t.b === p.id)) || (t.kind === "courtship" && t.target === p.id)
  ));
  for (const t of s.threads) if (t.kind === "courtship") t.suitors = t.suitors.filter((x) => x.who !== p.id);
}
