import {
  addBond, addPerson, addThread, adult, ageOf, alive, ancestors, chest, bond, dropThread, emit, headOf, houseRel, living, livingHouses, opinion, P, ref, related, spouseOf, threadsOf,
  childrenOf,
} from "./realm";
import { chance, clamp, pick, range } from "./rng";
import { expect, stray, tickBlood, tickPregnancy, unmask, courting } from "./blood";
import { addSecret, chooseRegent, kill, marry, canMarry, say, sentence, stake } from "./acts";
import { importance, present, summon } from "./relevance";
import { heirOf } from "./houses";
import { holdings } from "./land";
import { lineOfSuccession } from "./succession";
import { tickClaim } from "./claims";
import { betrothed, tickBetrothal } from "./vows";
import { guardsOf } from "./aims";
import { allure, PRIZE, pull, station } from "./allure";
import { vie } from "./storylets";
import type { Id, Person, Realm, ThreadOf } from "./types";


/** Ageing, illness, conception. The parts of history nobody plots. */
export function tickLife(s: Realm) {
  const all = living(s);
  const crowd = clamp(2.6 - present(s).length / 9.5, 0.08, 1.8);
  const line = lineOfSuccession(s);
  for (const p of all) {
    if (!alive(p)) continue;
    p.fame *= 0.997;
    const age = ageOf(s, p);
    const yearly = (age < 5 ? 0.009 : 0.0022) + 0.0009 * Math.exp(0.082 * Math.max(0, age - 18));
    const risk = (yearly / 12) * (1.6 - p.drives.vigour * 1.2) * (p.standing === "jail" ? 2.2 : 1);
    if (chance(s, risk) && !s.threads.some((t) => t.kind === "illness" && t.who === p.id)) {
      const known = p.fame > 2.2 || stake(s, p.id, line) > 0.4;
      if (known) {
        const fatal = chance(s, age > 55 ? 0.9 : 0.68);
        const e = emit(s, "illness", {
          who: [p], heat: 3 + stake(s, p.id, line) * 2,
          text: age > 60
            ? say(s, ["{0} is old and very ill.", "{0} has taken to bed.", "{0} coughs through a whole feast.", "{0} cannot manage the stairs any more.", "{0} is failing."])
            : say(s, ["{0} has a fever that will not break.", "{0} is coughing blood.", "{0} collapses at supper."]),
        });
        addThread(s, { kind: "illness", who: p.id, fatal, pace: range(s, 0.09, 0.26), cause: e.id });
      } else kill(s, p, age > 58 ? "age" : "illness");
    }
  }
  const known = importance(s, line), lords = heads(s);
  // Conception. The unmarried and the unfaithful are handled by affairs.
  for (const u of s.unions) {
    if (u.end !== null) continue;
    const a = P(s, u.a);
    const b = P(s, u.b);
    const m = a.sex === "f" ? a : b;
    const f = m === a ? b : a;
    if (m.sex !== "f" || f.sex !== "m") continue;
    const age = ageOf(s, m);
    if (age > 44 || a.standing !== "free" || b.standing !== "free") continue;
    if (threadsOf(s, "pregnancy").some((t) => t.mother === m.id)) continue;
    const kids = childrenOf(s, m.id).filter((q) => q.mother === m.id);
    if (kids.length && s.t - kids[kids.length - 1].born < 14) continue;
    const need = [3, 2.2, 1.1, 0.3][kids.length] ?? 0.05;
    // A monarch without an heir hears about it at breakfast.
    const bare = (u.a === s.monarch || u.b === s.monarch) && !kids.some(alive);
    const lord = lords.has(u.a) || lords.has(u.b);
    const royal = bare ? 2.6 : lord ? (kids.filter(alive).length > 1 ? 0.5 : kids.some(alive) ? 1.3 : 2.2) : u.a === s.monarch || u.b === s.monarch || line.slice(0, 3).includes(u.a) ? 1.35 : Math.max(known.get(u.a) ?? 0, known.get(u.b) ?? 0) > 0.6 ? 1.1 : 0.6;
    const fertile = clamp((45 - age) / 14, 0.15, 1);
    if (chance(s, 0.08 * need * royal * fertile * crowd * (0.45 + u.love) * (0.6 + m.drives.vigour * 0.8)))
      expect(s, m, f, u.event ?? -1);
  }
  stray(s);
  tickBlood(s);
  settleDown(s, crowd);
  for (const u of s.unions) if (u.end === null && chance(s, 0.02)) u.love = clamp(u.love + range(s, -0.09, 0.08));
}

/** Everybody with land to leave to somebody, and whoever they would leave it to. */
function heads(s: Realm): Set<Id> {
  const out = new Set<Id>();
  for (const h of livingHouses(s)) if (holdings(s, h.id).length) for (const p of [headOf(s, h.id), heirOf(s, h.id)]) if (p) out.add(p.id);
  return out;
}

/** Most marriages are nobody's plot. They keep the bloodlines alive in the background. */
function settleDown(s: Realm, crowd: number) {
  const all = lineOfSuccession(s), line = all.slice(0, 2), lords = heads(s);
  const free = living(s).filter((p) => p.standing === "free" && p.union === null && adult(s, p) && ageOf(s, p) < (lords.has(p.id) ? 50 : 40) && p.id !== s.monarch && !line.includes(p.id) && !betrothed(s, p.id)
    && !courting(s, p));
  for (const x of free) {
    const lord = lords.has(x.id);
    if (x.union !== null || !chance(s, lord ? 0.12 : 0.09 * (0.4 + crowd))) continue;
    const y = free.filter((q) => q.sex !== x.sex && Math.abs(ageOf(s, q) - ageOf(s, x)) < 12 && canMarry(s, x, q)).map((q) => ({ q, v: opinion(s, x, q) + pull(s, x, q, all) * 45 })).sort((a, b) => b.v - a.v)[0]?.q;
    if (y && contest(s, x, y, free, all)) continue;
    // Nobody suitable at court? Somebody's family in the country usually has an idea.
    const z = y ?? (chance(s, lord ? 0.6 : 0.3) ? summon(s, (q) => q.sex !== x.sex && q.union === null && !related(s, q.id, x.id) && Math.abs(ageOf(s, q) - ageOf(s, x)) < 12) : null);
    if (!z && lord && ageOf(s, x) > 23 && ageOf(s, x) < 42 && !s.people.some((c) => alive(c) && (c.father === x.id || c.mother === x.id))) { match(s, x); continue; }
    if (z && canMarry(s, x, z)) marry(s, x, z, clamp(0.4 + opinion(s, x, z) / 140 + range(s, -0.2, 0.2)), []);
  }
}

/** Everybody looks up when somebody like this is free. Whoever was going to have them now has to win them. */
function contest(s: Realm, x: Person, y: Person, free: Person[], line: Id[]): boolean {
  // Either of them can be the catch.
  const [star, first] = allure(s, y) + station(s, y, line) * 0.5 >= allure(s, x) + station(s, x, line) * 0.5 ? [y, x] : [x, y];
  if (allure(s, star) + station(s, star, line) * 0.35 < PRIZE) return false;
  const others = free.filter((q) => q.id !== first.id && q.sex !== star.sex && Math.abs(ageOf(s, q) - ageOf(s, star)) < 15 && canMarry(s, star, q) && !courting(s, q) && pull(s, q, star, line) > 0.72)
    .sort((a, b) => pull(s, b, star, line) - pull(s, a, star, line)).slice(0, 2);
  if (!others.length || courting(s, first) || courting(s, star)) return false;
  const e = emit(s, "courtship", { who: [first, star], houses: [first.house, star.house], heat: 3 + station(s, star, line) * 1.2, text: say(s, ["{0} is courting {1}, and is not the first to think of it.", "{0} sends {1} flowers. There is nowhere left to put them.", "{0} asks {1} to dance, once there is room.", "Half the court is in love with {1}. {0} says so out loud."]) });
  const t = addThread(s, { kind: "courtship", target: star.id, suitors: [{ who: first.id, score: 0.15 }], motive: "love", cause: e.id }) as ThreadOf<"courtship">;
  for (const q of others) vie(s, t, q, e.id);
  return true;
}

/** Land needs an heir. If nobody at court will do, some other great family always has a cousin: a child of theirs who grew up out of sight. */
function match(s: Realm, x: Person) {
  const hs = livingHouses(s).filter((q) => q.id !== x.house && q.id !== x.birthHouse && headOf(s, q.id)).sort((a, b) => houseRel(s, x.house, b.id) - houseRel(s, x.house, a.id) || b.power - a.power);
  if (!hs.length) return;
  const age = clamp(ageOf(s, x) + range(s, -7, 3), 18, 38), sex = x.sex === "m" ? "f" : "m";
  // A few years either way is better than coming from nowhere.
  const ages = [0, -2, 2, -4, 4, -6, 6].map((d) => age + d).filter((a) => a >= 18 && a <= 40);
  let y: Person | null = null;
  for (const alone of [false, true]) for (const h of hs) for (const a of ages) {
    if (y) break;
    const from = parentsFor(s, h.id, s.t - Math.round(a * 12), x, alone);
    if (from) y = addPerson(s, { house: h.id, sex, age: a, ...from });
  }
  y ??= addPerson(s, { house: hs[0].id, sex, age, like: headOf(s, hs[0].id)!.genes });
  if (canMarry(s, x, y)) marry(s, x, y, clamp(0.4 + opinion(s, x, y) / 140 + range(s, -0.2, 0.2)), []);
}
/**
 * Who in this house could have had a child then without it changing anything for anybody: not a monarch or next in
 * line, not close kin of whoever is asking, and with room between their other children. A couple, or somebody on their own.
 */
function parentsFor(s: Realm, h: Id, born: number, x: Person, alone: boolean): { father: Id | null; mother: Id | null } | null {
  const near = ancestors(s, x.id, 2), line = lineOfSuccession(s);
  const ours = (p: Person) => p.house === h || p.birthHouse === h;
  const could = (p: Person) => {
    const old = (born - p.born) / 12, kin = [...ancestors(s, p.id, 1).keys()];
    return old > 17 && old < (p.sex === "f" ? 44 : 60) && (p.died === null || p.died > born) && !line.includes(p.id) && kin.every((q) => !near.has(q) && P(s, q).crowned === null)
      && !s.people.some((c) => (c.mother === p.id || c.father === p.id) && Math.abs(c.born - born) < 10);
  };
  // Whoever has been least in view is the likeliest to have a child nobody mentioned.
  const seen = (...ids: Id[]) => ids.reduce((n, q) => n + P(s, q).fame, 0);
  if (alone) {
    const p = s.people.filter((p) => ours(p) && could(p) && !s.unions.some((u) => (u.a === p.id || u.b === p.id) && u.start <= born && (u.end === null || u.end > born))).sort((a, b) => seen(a.id) - seen(b.id) || a.id - b.id)[0];
    return p ? { father: p.sex === "m" ? p.id : null, mother: p.sex === "f" ? p.id : null } : null;
  }
  const u = s.unions.filter((u) => { const a = P(s, u.a), b = P(s, u.b); return ours(a) && a.sex !== b.sex && u.endHow !== "annulled" && u.start + 9 <= born && (u.end === null || u.end > born) && could(a) && could(b); }).sort((a, b) => seen(a.a, a.b) - seen(b.a, b.b) || a.id - b.id)[0];
  return u ? (P(s, u.a).sex === "m" ? { father: u.a, mother: u.b } : { father: u.b, mother: u.a }) : null;
}

function tickIllness(s: Realm, t: ThreadOf<"illness">) {
  t.progress = clamp(t.progress + t.pace * range(s, 0.5, 1.5));
  if (t.progress < 1) return;
  dropThread(s, t);
  const p = P(s, t.who);
  if (!t.fatal) {
    emit(s, "recover", { who: [p], causes: [t.cause], heat: 2.6, text: say(s, ["{0} recovers, and asks for soup.", "{0} recovers. Not everyone looks pleased."]) });
    return;
  }
  // The dying talk.
  const sec = s.secrets.find((x) => x.open && (x.kind === "bastard" ? x.subject !== p.id && x.known.includes(p.id) && alive(P(s, x.subject)) && P(s, x.subject).standing !== "away" : x.kind === "murder" && x.subject === p.id));
  if (sec && chance(s, 0.55)) {
    sec.open = false;
    const about = P(s, sec.subject);
    if (sec.kind === "bastard" && sec.other !== null) {
      const e = emit(s, "confess", { who: [p, about, sec.other], causes: [sec.event, t.cause], heat: 7.5, title: "A deathbed confession", text: sec.other === p.id ? "Dying, {0} asks for {1}, and calls {him1} my child." : "Dying, {0} admits that {1} is {2}'s child." });
      unmask(s, sec, e, p);
      kill(s, p, ageOf(s, p) > 58 ? "age" : "illness", { causes: [t.cause, e.id] });
      return;
    }
    if (sec.kind === "murder" && sec.other !== null) {
      const e = emit(s, "confess", { who: [p, sec.other], causes: [sec.event, t.cause], heat: 7.5, title: "A deathbed confession", text: "Dying, {0} confesses to killing {1}." });
      kill(s, p, ageOf(s, p) > 58 ? "age" : "illness", { causes: [t.cause, e.id] });
      return;
    }
  }
  kill(s, p, ageOf(s, p) > 58 ? "age" : "illness", { causes: [t.cause] });
}

function tickCourtship(s: Realm, t: ThreadOf<"courtship">) {
  const x = P(s, t.target);
  t.suitors = t.suitors.filter((q) => canMarry(s, x, P(s, q.who)));
  if (!t.suitors.length || x.standing !== "free") return dropThread(s, t);
  for (const q of t.suitors) {
    const y = P(s, q.who);
    const warm = 0.036 + allure(s, y) * 0.055 + station(s, y) * x.drives.ambition * 0.045 + opinion(s, x, y) * 0.0007 + (bond(s, x.id, y.id, "love") ? 0.05 : 0) + (t.motive === "peace" ? 0.03 : 0);
    q.score = clamp(q.score + warm * range(s, 0.3, 1.7) * (t.suitors.length > 1 ? 0.8 : 1));
  }
  t.progress = Math.max(...t.suitors.map((q) => q.score));
  if (t.progress < 1) return;
  const best = t.suitors.find((q) => q.score === t.progress)!;
  const w = P(s, best.who);
  const rest = t.suitors.filter((q) => q !== best).map((q) => P(s, q.who));
  dropThread(s, t);
  const love = clamp(0.35 + opinion(s, x, w) / 160 + (bond(s, x.id, w.id, "love")?.str ?? 0) * 0.4 + (t.motive === "love" ? 0.2 : -0.05));
  // A crown is a good offer. It is not always the best one.
  const spurned = rest.filter((r) => station(s, r) > station(s, w) + 0.25).sort((a, b) => station(s, b) - station(s, a))[0];
  const X = ref(x), W = ref(w), R = spurned && ref(spurned);
  const e = marry(s, x, w, love, [t.cause], t.motive === "peace" ? "{0} marries {1}, to make peace between {h0} and {h1}."
    : spurned ? say(s, [`${X} marries ${W}, and turns down ${R}.`, `${X} could have had ${R}, and marries ${W}.`, `${R} asks ${X} twice. ${X} marries ${W}.`])
    : rest.length ? say(s, [`${X} chooses ${W} over ${ref(rest[0])}.`, `${W} wins ${X}. ${ref(rest[0])} leaves before the cake.`, `${X} marries ${W}. ${ref(rest[0])} sends a gift, late.`]) : undefined);
  if (spurned && spurned.drives.ambition + spurned.drives.temper > 0.95) addBond(s, spurned.id, x.id, "grudge", 0.4, e.id);
  for (const r of rest) if (r.drives.temper + r.drives.passion > 0.85) addBond(s, r.id, chance(s, 0.6) ? w.id : x.id, "grudge", range(s, 0.3, 0.6), e.id);
}

function tickAffair(s: Realm, t: ThreadOf<"affair">) {
  const a = P(s, t.a);
  const b = P(s, t.b);
  if (a.standing !== "free" || b.standing !== "free" || spouseOf(s, a)?.id === b.id) return dropThread(s, t);
  t.progress = clamp(t.progress + range(s, 0.005, 0.04));
  const m = a.sex === "f" ? a : b;
  const f = m === a ? b : a;
  if (m.sex === "f" && f.sex === "m" && ageOf(s, m) < 44 && chance(s, 0.02) && !threadsOf(s, "pregnancy").some((x) => x.mother === m.id))
    expect(s, m, f, t.cause);
  if (chance(s, 0.006)) dropThread(s, t); // it cools
}

const METHODS = ["poison", "dagger", "fall", "hunt"] as const;

/** The victim hears about it first. */
export function foil(s: Realm, t: ThreadOf<"plot">, snitch: Person | null, cause: number | null = null) {
  const by = P(s, t.by), v = P(s, t.victim);
  dropThread(s, t);
  const e = emit(s, "foiled", {
    who: [by, v, ...(snitch ? [snitch] : [])], causes: [cause, t.cause], heat: 6,
    text: snitch ? "{2} warns {1} that {0} wants {him1} dead." : say(s, ["{0}'s plot against {1} is found out.", "{1} reads a letter: {0} wants {him1} dead."]),
  });
  addBond(s, v.id, by.id, "grudge", 0.8, e.id);
  if (by.id !== s.monarch) sentence(s, by, e.id, 0.52, `for plotting against ${ref(v)}`);
}

function tickPlot(s: Realm, t: ThreadOf<"plot">) {
  const by = P(s, t.by);
  const v = P(s, t.victim);
  if (by.standing === "cloister" || v.standing === "cloister" || (v.standing === "exile" && t.motive === "throne")) return dropThread(s, t);
  t.progress = clamp(t.progress + t.pace * range(s, 0.4, 1.6));
  const leak = 0.006 + t.allies.length * 0.009 + v.drives.guile * 0.014 - by.drives.guile * 0.008 + (v.id === s.monarch ? 0.012 : 0) + guardsOf(s, v.id).reduce((n, g) => n + (g.id === by.id ? 0 : 0.008 + g.drives.guile * 0.016), 0);
  if (t.progress > 0.2 && chance(s, leak + Math.min(0.02, chest(s, v.id) * 0.0003))) {
    foil(s, t, t.allies.length ? P(s, pick(s, t.allies)) : null);
    return;
  }
  if (t.progress < 1) return;
  dropThread(s, t);
  strike(s, t, by, v);
}

function strike(s: Realm, t: ThreadOf<"plot">, by: Person, v: Person) {
  if (!adult(s, v)) {
    // Nobody sees it, and nobody asks. That is how a dead child comes back in twenty years.
    const e = kill(s, v, "vanished", { type: "murder", killer: by, secret: true, causes: [t.cause], text: "{0} is not seen again. Only {1} knows why." });
    addSecret(s, "murder", by.id, v.id, [by.id, ...t.allies], e.id);
    return;
  }
  const method = by.drives.valour > 0.62 ? pick(s, ["dagger", "fall", "hunt"] as const) : pick(s, METHODS);
  const near = living(s).filter((p) => p.id !== by.id && p.id !== v.id && p.standing === "free" && adult(s, p) && !t.allies.includes(p.id) && (p.house === v.house || spouseOf(s, v)?.id === p.id));
  const roll = range(s, 0, 1) + by.drives.guile * 0.25 - v.drives.guile * 0.12 + t.allies.length * 0.06 - (v.id === s.monarch ? 0.2 : 0); // monarchs employ tasters
  const seen = chance(s, 0.24 - by.drives.guile * 0.15);
  if (method === "poison" && near.length && roll > 0.22 && roll < 0.46) {
    const w = pick(s, near);
    const e = kill(s, w, "poison", {
      type: "wrongcup", killer: by, secret: true, causes: [t.cause], who: [v], heat: 8,
      text: say(s, ["{0} drinks the poison {1} poured for {2}.", "{1} poisons {0} by mistake. It was for {2}."]),
    });
    addSecret(s, "murder", by.id, w.id, [by.id, ...t.allies], e.id);
    return;
  }
  if (roll < 0.36) {
    const e = emit(s, "survived", {
      who: [v, by], causes: [t.cause], heat: 6, secret: !seen,
      text: method === "poison" ? "{1} poisons {0}, who is violently ill and lives."
        : method === "dagger" ? "{1} sends a knife for {0}. It misses."
        : method === "fall" ? "{1} loosens a railing. {0} falls into a hay cart."
        : "An arrow takes off {0}'s hat. {1} paid the archer.",
    });
    if (method !== "poison") v.scar ||= chance(s, 0.3);
    if (seen) {
      addBond(s, v.id, by.id, "grudge", 0.85, e.id);
      if (by.id !== s.monarch) sentence(s, by, e.id, 0.58, `for trying to murder ${ref(v)}`);
    } else if (chance(s, 0.4)) addBond(s, v.id, by.id, "grudge", 0.4, e.id);
    return;
  }
  // Whoever swore to stand between them sometimes has to.
  const g = method === "poison" ? undefined : guardsOf(s, v.id).find((q) => q.id !== by.id && chance(s, 0.2 + q.drives.valour * 0.4));
  if (g) {
    const e = kill(s, g, method, { type: "murder", killer: by, who: [v], secret: !seen, causes: [t.cause], heat: 8, text: say(s, ["{0} steps in front of {2}, and takes what {1} meant for {him2}.", "{1} comes for {2}, and finds {0} in the doorway."]) });
    addBond(s, v.id, by.id, "grudge", 0.8, e.id);
    if (seen && by.id !== s.monarch) sentence(s, by, e.id, 0.68, `for the murder of ${ref(g)}`);
    else if (!seen) addSecret(s, "murder", by.id, g.id, [by.id, v.id, ...t.allies], e.id);
    return;
  }
  const TEXT = {
    poison: ["{1} poisons {0}.", "{0} dies after supper. {1} washes the cup.", "{1} pours {0} a drink. {0} does not finish it."],
    dagger: ["{1} has {0} stabbed.", "{0} is found stabbed. {1} leads the prayers.", "{0} is late for dinner. {1} says not to wait."],
    fall: ["{1} pushes {0} from a tower.", "{1} shows {0} the view from the battlements."],
    hunt: ["{1} has {0} shot on a hunt.", "{0} goes hunting with {1}. One horse comes back."],
  }[method];
  const e = kill(s, v, method, { type: "murder", killer: by, secret: !seen, causes: [t.cause], text: say(s, TEXT) });
  if (seen) {
    if (by.id !== s.monarch) sentence(s, by, e.id, 0.68, `for the murder of ${ref(v)}`);
  } else addSecret(s, "murder", by.id, v.id, [by.id, ...t.allies], e.id);
}

function tickRegency(s: Realm, t: ThreadOf<"regency">) {
  const c = P(s, t.child);
  t.progress = clamp(ageOf(s, c) / 16);
  const r = P(s, t.regent);
  if (t.progress >= 1) {
    dropThread(s, t);
    emit(s, "regency", { who: [c, r], causes: [t.cause], heat: 4.5, text: say(s, ["{0} is sixteen, and rules alone now. {1} steps down.", "{0} comes of age, and dismisses {1}."]) });
    if (r.drives.ambition > 0.6) addBond(s, r.id, c.id, "grudge", 0.35, t.cause);
  } else if (r.standing !== "free") {
    const n = chooseRegent(s, c);
    if (n) {
      t.regent = n.id;
      emit(s, "regency", { who: [n, c], causes: [t.cause], heat: 4, text: say(s, ["{0} is the new regent for {1}."]) });
    } else dropThread(s, t);
  }
}

export function tickThreads(s: Realm) {
  for (const t of [...s.threads]) {
    if (!s.threads.includes(t)) continue;
    if (t.kind === "pregnancy") tickPregnancy(s, t);
    else if (t.kind === "illness") tickIllness(s, t);
    else if (t.kind === "courtship") tickCourtship(s, t);
    else if (t.kind === "affair") tickAffair(s, t);
    else if (t.kind === "plot") tickPlot(s, t);
    else if (t.kind === "regency") tickRegency(s, t);
    else if (t.kind === "claim") tickClaim(s, t);
    else if (t.kind === "betrothal") tickBetrothal(s, t);
  }
}
