import {
  addBond, addThread, adult, ageOf, alive, bond, chest, childrenOf, closeKin, dropThread, emit, H, headOf, isParent,
  living, livingHouses, opinion, P, related, shiftRel, siblings, spouseOf, threadsOf, unionOf, counted,
} from "./realm";
import { chance, clamp, hash, pick, range } from "./rng";
import { lineOfSuccession } from "./succession";
import { startWar, claimantFell } from "./war";
import { nameRight, passOn, takeName } from "./houses";
import { bequeath, betrothed, forswear, jilt, sworn } from "./vows";
import { crownOver, endSchism, inheritLand, schisms, take } from "./land";
import { isFree } from "./lords";
import { claimOf } from "./claims";
import { gather } from "./intrigue";
import { bequeathAim } from "./aims";
import { looks } from "./allure";
import { outranks, rightOf } from "./right";
import { behind, manners, sees, via } from "./sway";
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
  age: ["{0} dies of old age.", "{0} dies in bed, against the odds.", "{0} goes to sleep and does not wake.", "{0} dies old, with the family asking about the will.", "{0} dies in {his0} favourite chair.", "Old age gets to {0} before anybody else can.", "{0} is found asleep, and is not asleep."],
  illness: ["{0} dies of the fever.", "{0} dies of a cough the doctors called nothing.", "The leeches do not save {0}.", "{0} does not get better.", "The doctors argue over {0} until it is too late.", "A cold finishes {0}."],
  plague: ["The plague takes {0}.", "{0} dies of plague.", "{0} nursed the sick, then joined them."],
  childbirth: ["{0} dies in childbirth.", "{0} does not survive the birth."],
  poison: ["{0} is poisoned.", "{0} says the wine tastes of almonds, and dies."],
  dagger: ["{0} is found stabbed.", "{0} is stabbed on the back stairs."],
  fall: ["{0} falls from the tower.", "{0} goes out of a window. It was shut."],
  hunt: ["{0} goes hunting and is carried home.", "A boar kills {0}.", "{0} is hit by an arrow meant for a stag."],
  axe: ["{0} is beheaded."],
  battle: ["{0} is killed in the fighting."],
  duel: ["{0} dies in the duel."],
  tourney: ["{0} is killed by a splinter at the tourney.", "{0} falls at the tourney and does not get up."],
  pie: ["{0} chokes on a pie. The cook has fled.", "{0} dies in an eel-eating contest."],
  drown: ["{0}'s ship sinks in calm water.", "{0} drowns crossing a river."],
  vanished: ["{0}'s ship never comes home.", "{0} walks into the woods and vanishes."],
  goose: ["{0} is killed by a goose.", "A goose frightens {0}'s horse. {0} dies."],
  bath: ["{0} slips in the bath and dies."],
};

export interface KillOpts { killer?: Person | null; secret?: boolean; causes?: (Id | null | undefined)[]; text?: string; heat?: number; type?: EventType; who?: Person[] }

export function kill(s: Realm, p: Person, how: DeathHow, o: KillOpts = {}): Happening {
  const line = lineOfSuccession(s);
  const st = stake(s, p.id, line);
  const killer = o.killer ?? null;
  const wasMonarch = s.monarch === p.id;
  const wasHead = headOf(s, p.house)?.id === p.id;
  const heat = o.heat ?? Math.min(10, 2 + st * 4 + p.fame * 0.25 + (killer ? 1.5 : 0) + (wasMonarch ? 1.5 : 0));
  p.died = s.t;
  counted(s);
  p.how = how;
  if (killer) {
    p.killer = killer.id;
    killer.kills++;
  }
  const e = emit(s, o.type ?? "death", {
    who: [p, ...(killer ? [killer] : []), ...(o.who ?? [])], houses: [p.house], causes: o.causes, heat, how,
    text: o.text ?? say(s, DEATHS[how]), secret: o.secret,
  });

  if (p.standing === "away" && !killer) e.quiet = true;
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
    else if (t.kind === "betrothal" && (t.a === p.id || t.b === p.id)) dropThread(s, t);
    else if (t.kind === "claim" && (t.by === p.id || t.against === p.id)) dropThread(s, t);
    else if (t.kind === "pregnancy" && t.mother === p.id) dropThread(s, t);
    else if (t.kind === "illness" && t.who === p.id) dropThread(s, t);
    else if (t.kind === "regency" && t.child === p.id) dropThread(s, t);
    else if (t.kind === "regency" && t.regent === p.id) {
      const r = chooseRegent(s, P(s, t.child));
      if (r) {
        t.regent = r.id;
        emit(s, "regency", { who: [r, t.child], causes: [e.id], heat: 4, text: "{0} is the new regent for {1}." });
      } else dropThread(s, t);
    }
  }
  bequeath(s, p);
  bequeathAim(s, p, e.id);
  if (wasMonarch) throneEmpty(s, p, e.id);
  claimantFell(s, p, e.id);
  passOn(s, p, wasHead, e.id);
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
  const n = (t: EventType) => during.filter((e) => e.type === t).length;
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
    ["the Conqueror", during.some((e) => e.type === "warend" && e.side?.won && e.who[0] === p.id) && d.valour > 0.6 ? 6 : 0],
    ["the Pious", d.faith > 0.78 ? 3.5 : 0],
    ["the Godless", d.faith < 0.22 ? 3.4 : 0],
    ["the Cruel", d.mercy < 0.22 ? 3.8 : 0],
    ["the Kind", d.mercy > 0.78 ? 3.6 : 0],
    ["the Sly", d.guile > 0.78 ? 3.7 : 0],
    ["the Simple", d.guile < 0.2 ? 3.3 : 0],
    ["the Bold", d.valour > 0.78 ? 3.5 : 0],
    ["the Timid", d.valour < 0.22 ? 3.5 : 0],
    ["the Fair", looks(p.genes, p.sex) > 0.8 ? 3.6 : 0],
    ["the Beloved", d.charm > 0.78 ? 3.4 : 0],
    ["the Dull", d.charm < 0.24 ? 3.3 : 0],
    ["the Wrathful", d.temper > 0.8 ? 3.6 : 0],
    ["the Quiet", 1.5], ["the Adequate", 1.4 + hash(p.id, s.seed)], ["the Middling", 1.4 + hash(p.id, s.seed, 2)],
  ];
  const recent = new Set(s.reigns.slice(-5).map((r) => r.epithet));
  return opts.filter(([k]) => !recent.has(k)).sort((a, b) => b[1] - a[1])[0][0];
}

/** Would they raise a banner against this heir? Character and weakness decide, not the director. */
function appetite(s: Realm, p: Person, heir: Person, rank: number, line: Id[]): number {
  if (!adult(s, p) || p.standing === "cloister" || p.standing === "away" || isParent(p, heir) || spouseOf(s, p)?.id === heir.id) return 0;
  const power = H(s, p.house).power / 100;
  let v = p.drives.ambition * 0.85 + p.drives.valour * 0.25 + power * 0.5 - 0.86;
  v += rank >= 0 ? 0.3 - rank * 0.05 : -0.12;
  if (ageOf(s, heir) < 16) v += 0.2;
  if (heir.standing === "jail") v += 0.15;
  v += outranks(s, p.house, heir.house) * 0.42 - s.weary * 0.22;
  v -= opinion(s, p, heir) / 260;
  if (bond(s, p.id, heir.id, "grudge")) v += 0.15;
  // A claim is not only a place in the queue. It is a reason.
  v += (claimOf(s, p, heir, line)?.str ?? 0) * 0.34;
  if (sworn(s, p.id, heir.id)) v -= p.honour * 0.34;
  v += Math.min(0.3, chest(s, p.id) * 0.003);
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

  // Whoever already kneels to a second crown will follow it.
  const sworn2 = (ps: Person[]) => ps.map((p) => (p.rival ? crownOver(s, p.house)?.houses.filter((h) => !ps.some((q) => q.house === h)) ?? [] : []));
  const recentWar = s.director.used.war ?? 0;
  if (heir) {
    const rivals = living(s)
      .filter((p) => p.id !== heir.id && (line.includes(p.id) || p.standing === "exile" || headOf(s, p.house)?.id === p.id || p.returned !== undefined || p.rival) && (p.rival || !crownOver(s, p.house)))
      .map((p) => ({ p, v: appetite(s, p, heir, line.indexOf(p.id), line) - (p.rival ? -0.3 : recentWar * 0.3 + 0.2) }))
      .filter((x) => x.v > 0.08 && chance(s, 0.35 + x.v))
      .sort((a, b) => b.v - a.v);
    const bold = rivals.filter((x, i) => rivals.findIndex((y) => y.p.house === x.p.house) === i).slice(0, 2).map((x) => x.p);
    for (const b of bold) {
      const v = sworn(s, b.id, heir.id);
      if (!v) continue;
      const e = emit(s, "oathbreak", { who: [b, heir], houses: [b.house], causes: [v.event, cause], heat: 5.8, text: say(s, ["{0} swore to crown {1}. {0} has changed {his0} mind.", "{0} kneels to nobody, whatever {he0} swore to {1}."]) });
      forswear(s, v, e.id);
    }
    if (bold.length) startWar(s, "succession", [heir, ...bold], [cause], sworn2([heir, ...bold]));
    else crown(s, heir, "heir", [cause]);
    return;
  }
  const worth = (p: Person) => H(s, p.house).power * (0.5 + p.drives.ambition) * (0.7 + rightOf(s, p.house));
  const lords = livingHouses(s)
    .map((h) => headOf(s, h.id))
    .filter((p): p is Person => !!p && adult(s, p) && p.standing === "free" && (p.rival || !crownOver(s, p.house)))
    .sort((a, b) => worth(b) - worth(a))
    .slice(0, 3);
  // With no heir, the strongest lord usually gets it. Usually.
  const [one, two] = lords.map(worth);
  if (lords.length > 1 && chance(s, 0.1 + 0.55 * (two / Math.max(1, one)) ** 3)) startWar(s, "succession", lords, [cause], sworn2(lords));
  else if (lords.length) crown(s, lords[0], "elected", [cause]);
  else {
    // Nobody at all. The realm sends for a stranger.
    const any = living(s).filter((p) => p.standing !== "cloister").sort((a, b) => a.born - b.born)[0];
    if (any) crown(s, any, "elected", [cause]);
    else s.law = "eldest";
  }
}

export type CrownHow = "heir" | "war" | "elected" | "usurp" | "founding";

/** Why somebody is not called what they were called yesterday. {h0} is the royal name, {h1} the one they leave. */
function renamed(s: Realm, p: Person, prev: Person, left: Id): string {
  if (H(s, left).joined === p.house) return H(s, left).parent === p.house || p.birthHouse === p.house ? "brings {h1} back into {h0}" : "brings {h1} into {h0}";
  if (p.birthHouse === p.house) return "gives up the name {h1} to be {h0} again";
  if (isParent(prev, p)) return `gives up the name {h1} for {his0} ${prev.sex === "f" ? "mother" : "father"}'s, {h0}`;
  if (siblings(prev, p)) return `gives up the name {h1} for {his0} ${prev.sex === "f" ? "sister" : "brother"}'s, {h0}`;
  return "gives up the name {h1} for the older one, {h0}";
}

export function crown(s: Realm, p: Person, how: CrownHow, causes: (Id | null | undefined)[]) {
  const prev = s.reigns[s.reigns.length - 1];
  endReign(s);
  const oldHouse = prev ? prev.house : null;
  const near = prev && oldHouse !== p.house && (isParent(P(s, prev.who), p) || siblings(P(s, prev.who), p) || H(s, p.house).parent === oldHouse || p.birthHouse === oldHouse);
  // Family of the throne answer to its name, unless they have a house of their own. Nobody gives that up for a chair.
  const kin = near && H(s, oldHouse!).fallen === null && (how === "heir" || how === "elected") && headOf(s, p.house)?.id !== p.id;
  const left = p.house;
  if (kin) takeName(s, p, oldHouse!, null);
  s.monarch = p.id;
  p.standing = "free";
  p.bastard = false;
  p.disinherited = false;
  p.ward = null;
  // Somebody coming back keeps the number they had.
  if (!p.regnal) p.regnal = 1 + new Set(s.reigns.map((r) => r.who).filter((id) => P(s, id).name === p.name && P(s, id).sex === p.sex)).size;
  for (const x of s.reigns) if (x.who !== p.id && alive(P(s, x.who))) P(s, x.who).former = true;
  delete p.former;
  p.crowned = s.t;
  s.reigns.push({ who: p.id, house: p.house, start: s.t, end: null });
  if (s.law === "chosen") s.chosenHeir = null;
  const h = H(s, p.house);
  h.free = null;
  h.power = clamp(h.power + 14, 0, 100);
  for (const t of schisms(s)) if (t.king === p.id) endSchism(s, t); else t.houses = t.houses.filter((x) => x !== p.house);
  if (how === "founding") return;
  if (how === "usurp") h.right = clamp(h.right - 0.06);
  else if (how === "heir") h.right = clamp(h.right + 0.04);
  const newDynasty = oldHouse !== null && oldHouse !== p.house;
  const age = Math.floor(ageOf(s, p));
  const kid = age < 16;
  const at = age === 0 ? "a few months old" : `${age}`, big = kid ? " The crown is too big." : "";
  const old = oldHouse === null ? "" : `[h${oldHouse}|${H(s, oldHouse).name}]`;
  const text = newDynasty && near
    ? say(s, [`{0} is crowned at ${at}. The crown passes from ${old} to {h0}.${big}`, `{0} is crowned at ${at}, and stays {h0}. The crown leaves ${old}.${big}`])
    : newDynasty
    ? say(s, [`{0} is crowned at ${age}. ${old} loses the crown.`, `{0} is crowned. ${old} is out.`])
    : kin ? say(s, [`{0} is crowned at ${at}, and ${renamed(s, p, P(s, prev.who), left)}.`, `{0} is crowned at ${at}. {He0} ${renamed(s, p, P(s, prev.who), left)}.`])
    : kid ? `{0} is crowned at ${at}.${big}`
      : how === "war" ? say(s, ["{0} wins the crown.", "Nobody is left to object. {0} is crowned."])
      : say(s, [`{0} is crowned at ${age}.`, `At ${age}, {0} takes the throne.`, `{0}, ${age}, is crowned in the rain.`, `{0} is crowned at ${age}. Not everyone kneels quickly.`]);
  const e = emit(s, "coronation", { who: [p], houses: kin ? [p.house, left] : [p.house], causes, heat: newDynasty ? (near ? 7.6 : 8.5) : 6.5, text, title: newDynasty ? `House ${h.name} takes the throne` : undefined });
  take(s, s.regions[s.capital], p.house, e);
  if (kin && H(s, left).joined === p.house) inheritLand(s, left, p.house, e, true);
  // The children are royal now too.
  for (const c of childrenOf(s, p.id)) if (alive(c) && c.house !== p.house && !c.bastard && !unionOf(s, c) && headOf(s, c.house)?.id !== c.id) c.house = p.house;
  if (kid) {
    const r = chooseRegent(s, p);
    if (r) {
      addThread(s, { kind: "regency", regent: r.id, child: p.id, cause: e.id });
      emit(s, "regency", { who: [r, p], causes: [e.id], heat: 4.5, text: say(s, ["{0} will rule until {1} is grown.", "{0} is regent for {1}, and moves into the good bedroom."]) });
    }
  }
  return e;
}

// ---- marriage ------------------------------------------------------------

/** Somebody already raising a family with one partner only starts another with a person who is not. */
const brood = (s: Realm, p: Person) => childrenOf(s, p.id).some((c) => alive(c) || childrenOf(s, c.id).length > 0);

export function canMarry(s: Realm, a: Person, b: Person): boolean {
  return alive(a) && alive(b) && a.id !== b.id && adult(s, a) && adult(s, b) && !unionOf(s, a) && !unionOf(s, b)
    && a.standing === "free" && b.standing === "free" && !related(s, a.id, b.id) && !(brood(s, a) && brood(s, b));
}

export function marry(s: Realm, x: Person, y: Person, love: number, causes: (Id | null)[], text?: string, type: EventType = "wedding"): Happening {
  const line = lineOfSuccession(s);
  const xStays = nameRight(s, x, line) >= nameRight(s, y, line);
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
      ? say(s, ["{0} marries {1}, for love.", "{0} and {1} marry, and dance all night.", "{0} marries {1} of {h1}. They seem happy.", "{0} and {1} marry in the rain, and do not notice."])
      : say(s, ["{0} marries {1}. {h0} and {h1} shake hands.", "{0} and {1} marry. Both look at the ceiling.", "{0} marries {1} of {h1}. The dowry is large.", "{0} and {1} marry. They met on Tuesday.", "{0} weds {1}. Both families count the spoons.", "{h0} and {h1} are joined by marriage: {0} and {1}.", "{0} marries {1}, who cries, possibly from joy."])),
  });
  u.event = e.id;
  if (love > 0.55) addBond(s, a.id, b.id, "love", love, e.id), addBond(s, b.id, a.id, "love", love, e.id);
  for (const p of [x, y]) { const t = betrothed(s, p.id); if (t) jilt(s, t, p, e.id); }
  // The one who marries in brings the food, and the family.
  if (st > 0.35 && !threadsOf(s, "war").length) gather(s, b.house !== s.people[s.monarch ?? a.id].house ? headOf(s, b.house) ?? b : headOf(s, a.house) ?? a, e.id, 3, false, living(s).filter((p) => p.standing === "free"));
  return e;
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
  // Justice stops at the border.
  if (isFree(s, culprit.house) && culprit.house !== judge.house || crownOver(s, culprit.house) && crownOver(s, culprit.house) !== crownOver(s, judge.house)) return null;
  const op = sees(s, judge, culprit) / 100;
  const harsh = severity + (0.5 - manners(s, judge, "mercy")) * 0.9 + (manners(s, judge, "temper") - 0.5) * 0.4 - op * 0.5 + range(s, -0.15, 0.15);
  const young = !adult(s, culprit);
  const fate: Fate = young ? "exile" : harsh > 0.84 ? "execute" : harsh > 0.5 ? (chance(s, 0.5) ? "jail" : "exile") : harsh > 0.3 ? pick(s, ["exile", "cloister", "jail"] as const) : "pardon";
  apply(s, judge, culprit, fate, cause, why);
  return fate;
}

export function apply(s: Realm, judge: Person, c: Person, fate: Fate, cause: Id, why: string) {
  const st = stake(s, c.id), hand = via(s, judge.id), who = behind(s, judge.id);
  if (fate !== "pardon") cancelSchemes(s, c);
  // They look at the crown. Some of them look past it.
  if (who && who.id !== c.id && fate !== "pardon" && (c.drives.guile > 0.55 || threadsOf(s, "sway").some((t) => t.over === judge.id && t.known))) addBond(s, c.id, who.id, "grudge", 0.6, cause);
  switch (fate) {
    case "execute":
      kill(s, c, "axe", {
        killer: judge, causes: [cause, hand], type: "execute", heat: Math.min(9.5, 6.5 + st * 2 + c.fame * 0.12),
        text: say(s, [`{1} has {0} executed ${why}.`, `{0} goes to the block ${why}.`]),
      });
      break;
    case "exile": {
      c.standing = "exile";
      const e = emit(s, "exile", { who: [c, judge], houses: [c.house], causes: [cause, hand], heat: 5 + st * 1.5, text: say(s, [`{1} banishes {0} ${why}.`, `{0} is put on a boat ${why}.`]) });
      addBond(s, c.id, judge.id, "grudge", 0.7, e.id);
      break;
    }
    case "jail": {
      c.standing = "jail";
      const e = emit(s, "jail", { who: [c, judge], houses: [c.house], causes: [cause, hand], heat: 4.6 + st * 1.5, text: say(s, [`{0} is locked in the tower ${why}.`, `{1} jails {0} ${why}.`]) });
      addBond(s, c.id, judge.id, "grudge", 0.6, e.id);
      break;
    }
    case "cloister":
      c.standing = "cloister";
      emit(s, "cloister", { who: [c, judge], houses: [c.house], causes: [cause, hand], heat: 4.2 + st, text: say(s, [`{0} is sent to a monastery ${why}.`, `{1} makes {0} take holy vows ${why}.`]) });
      break;
    case "pardon":
      emit(s, "pardon", { who: [judge, c], causes: [cause, hand], heat: 4, text: say(s, ["{0} pardons {1}.", "{0} forgives {1}, to everyone's surprise."]) });
      addBond(s, c.id, judge.id, "friend", 0.4, cause);
  }
}

export function cancelSchemes(s: Realm, p: Person) {
  s.threads = s.threads.filter((t) => !(
    ((t.kind === "plot" || t.kind === "claim") && t.by === p.id) || (t.kind === "affair" && (t.a === p.id || t.b === p.id)) || (t.kind === "courtship" && t.target === p.id)
  ));
  for (const t of s.threads) if (t.kind === "courtship") t.suitors = t.suitors.filter((x) => x.who !== p.id);
}
