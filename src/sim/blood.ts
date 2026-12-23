import {
  addBond, addPerson, addThread, adult, ageOf, alive, bond, childrenOf, dropThread, emit, H, headOf, living, opinion, P, related, siblings, spouseOf, threadsOf, unionOf, unlike,
} from "./realm";
import { chance, clamp, range } from "./rng";
import { addSecret, canMarry, kill, marry, say, stake } from "./acts";
import { present } from "./relevance";
import { lineOfSuccession } from "./succession";
import { betrothed } from "./vows";
import type { Add } from "./storylets";
import type { Happening, Id, Person, Realm, Secret, ThreadOf } from "./types";

/**
 * Who somebody's parents are, and who knows it. Everyone has parents on paper;
 * some have different ones in fact. Nothing here schedules a scandal. A mother
 * in trouble does whatever suits her, faces and gossip leave a trail, people who
 * are close or clever put it together at their own pace, and what they do about
 * it depends on what they are like.
 */
export const isBlood = (x: Secret) => x.kind === "bastard" && x.open;
const word = (p: Person) => (p.sex === "f" ? "daughter" : "son");
const warmth = (s: Realm, a: Person, b: Person) => opinion(s, a, b) / 100;
const courting = (s: Realm, p: Person) => s.threads.some((t) => (t.kind === "courtship" && (t.target === p.id || t.suitors.some((q) => q.who === p.id))) || (t.kind === "affair" && (t.a === p.id || t.b === p.id)));

/** How plainly a face contradicts the official story. Nobody can tell with a baby. */
export function shows(s: Realm, c: Person): number {
  const grown = clamp((ageOf(s, c) - 3) / 13);
  return (c.father === null ? 0.5 : clamp((unlike(s, c) - 0.03) * 9)) * grown;
}

// ---- before the birth ------------------------------------------------------

export function expect(s: Realm, m: Person, f: Person, cause: Id) {
  const sp = spouseOf(s, m);
  addThread(s, { kind: "pregnancy", mother: m.id, father: f.id, due: s.t + 8, cause, apart: !!sp && sp.id !== f.id && sp.standing !== "free" });
}

/** Not everything that happens at court is noticed, even by the audience. */
export function stray(s: Realm) {
  const free = present(s).filter((p) => p.standing === "free" && adult(s, p));
  for (const w of free) {
    if (w.sex !== "f" || ageOf(s, w) > 42 || threadsOf(s, "pregnancy").some((t) => t.mother === w.id)) continue;
    const u = unionOf(s, w), cold = u ? 1 - u.love : 0.6;
    if (!chance(s, 0.013 * cold * (0.25 + w.drives.passion) * (1.25 - w.drives.faith))) continue;
    const m = free.filter((q) => q.sex === "m" && q.id !== spouseOf(s, w)?.id && ageOf(s, q) < 62 && !related(s, q.id, w.id) && warmth(s, w, q) > 0 && warmth(s, q, w) > 0)
      .map((q) => ({ q, v: warmth(s, w, q) + warmth(s, q, w) * 0.5 + q.drives.passion * 0.6 + q.drives.charm * 0.4 - q.drives.faith * 0.4 + range(s, 0, 0.5) })).sort((a, b) => b.v - a.v)[0];
    if (!m || m.v < 0.55 || childrenOf(s, w.id).some((c) => s.t - c.born < 14)) continue;
    expect(s, w, m.q, -1);
    addBond(s, w.id, m.q.id, "love", 0.26, -1);
    addBond(s, m.q.id, w.id, "love", 0.26, -1);
  }
}

/** A couple who would take somebody else's child, and call it theirs. */
function home(s: Realm, m: Person, f: Person): { a: Person; b: Person; v: number } | null {
  const line = lineOfSuccession(s);
  let best: { a: Person; b: Person; v: number } | null = null;
  for (const u of s.unions) {
    if (u.end !== null) continue;
    const a = P(s, u.a), b = P(s, u.b), w = a.sex === "f" ? a : b;
    if (a.sex === b.sex || [a, b].some((q) => q.id === m.id || q.id === f.id || (q.standing !== "free" && q.standing !== "away")) || a.standing !== b.standing) continue;
    if (ageOf(s, w) > 47 || threadsOf(s, "pregnancy").some((t) => t.mother === w.id)) continue;
    const kids = childrenOf(s, a.id).filter(alive), young = kids.some((c) => s.t - c.born < 12);
    if (young || kids.length > 3) continue;
    // Kindness, friendship, or simply needing an heir and not having one.
    const want = kids.length ? 0 : 0.3 + Math.max(stake(s, a.id, line), stake(s, b.id, line)) * 0.35 + (ageOf(s, w) > 33 ? 0.12 : 0);
    const v = 0.08 + want + (a.drives.mercy + b.drives.mercy) * 0.16 + Math.max(warmth(s, a, m), warmth(s, b, m), warmth(s, a, f)) * 0.35 + (a.standing === "away" ? 0.14 : 0) + range(s, 0, 0.12);
    if (!best || v > best.v) best = { a, b, v };
  }
  return best;
}

/** A child is coming that cannot simply be passed off as her husband's. What does she do? */
function plan(s: Realm, t: ThreadOf<"pregnancy">, m: Person, f: Person) {
  const wife = spouseOf(s, f), love = bond(s, m.id, f.id, "love")?.str ?? 0, line = lineOfSuccession(s);
  const shame = m.drives.faith * 0.25 + (wife ? 0.12 : 0) + stake(s, m.id, line) * 0.2 + (t.apart ? 0.2 : 0);
  const ways: { v: number; run: () => void }[] = [
    { v: 0.3 + m.honour * 0.3 + m.drives.valour * 0.22 - shame * 0.5, run: () => { t.way = "named"; } },
    { v: 0.24 + m.drives.guile * 0.2 + love * 0.25 + (wife ? 0.14 : 0), run: () => { t.way = "silent"; } },
  ];
  const h = home(s, m, f);
  if (h) ways.push({ v: h.v * 0.75 + shame * 0.7 + m.drives.guile * 0.12, run: () => { t.way = "given"; t.to = h.a.id; } });
  if (!spouseOf(s, m) && m.standing === "free") {
    const busy = (q: Person) => q.standing !== "free" || !!betrothed(s, q.id) || (q.id !== f.id && courting(s, q));
    if (!busy(f) && canMarry(s, m, f)) ways.push({ v: 0.2 + f.honour * 0.35 + warmth(s, f, m) * 0.45 + love * 0.2, run: () => { marry(s, m, f, clamp(0.35 + warmth(s, m, f) * 0.5), [t.cause], say(s, ["{0} marries {1}, rather quickly.", "{0} and {1} marry. The date is moved forward twice."])); } });
    const y = present(s).filter((q) => q.sex === "m" && q.id !== f.id && adult(s, q) && ageOf(s, q) < 60 && !busy(q) && canMarry(s, m, q)).sort((a, b) => warmth(s, b, m) - warmth(s, a, m))[0];
    if (y) ways.push({ v: 0.12 + m.drives.guile * 0.28 + warmth(s, y, m) * 0.45 + y.drives.mercy * 0.15 + shame * 0.3, run: () => {
      marry(s, m, y, 0.3, [t.cause], say(s, ["{0} marries {1}, rather quickly.", "{0} and {1} marry. The date is moved forward twice."]));
      // He may be kind rather than foolish.
      t.aware = y.drives.mercy + y.drives.guile > 1.05;
    } });
  }
  ways.map((w) => ({ ...w, v: w.v + range(s, 0, 0.22) })).sort((a, b) => b.v - a.v)[0].run();
}

export function tickPregnancy(s: Realm, t: ThreadOf<"pregnancy">) {
  t.progress = clamp(1 - (t.due - s.t) / 8);
  const m = P(s, t.mother), f = P(s, t.father);
  if (t.due - s.t === 4 && alive(f) && spouseOf(s, m)?.id !== f.id && (t.apart || !(spouseOf(s, m) ?? recentWidower(s, m)))) plan(s, t, m, f);
  if (s.t < t.due) return;
  dropThread(s, t);
  const n = chance(s, 0.03) ? 2 : 1;
  for (let i = 0; i < n; i++) deliver(s, t, m, f);
  if (chance(s, 0.022 + (1 - m.drives.vigour) * 0.035)) kill(s, m, "childbirth", { causes: [s.log.length - 1] });
}
const recentWidower = (s: Realm, m: Person): Person | null => {
  const u = [...s.unions].reverse().find((x) => (x.a === m.id || x.b === m.id) && x.endHow === "death" && x.end !== null && s.t - x.end < 9);
  return u ? P(s, u.a === m.id ? u.b : u.a) : null;
};

// ---- the birth -------------------------------------------------------------

function deliver(s: Realm, t: ThreadOf<"pregnancy">, m: Person, f: Person) {
  const causes = [t.cause], keep = t.to !== undefined ? P(s, t.to) : null, other = keep ? spouseOf(s, keep) : null;
  if (t.way === "given" && keep && other && alive(keep) && alive(other)) return given(s, t, m, f, keep, other);

  const sp = spouseOf(s, m) ?? recentWidower(s, m), husband = sp?.sex === "m" && !(t.apart && sp.id !== f.id) ? sp : null;
  if (husband) {
    const u = unionOf(s, m) ?? s.unions.filter((x) => x.a === m.id || x.b === m.id).pop()!;
    const c = addPerson(s, { house: P(s, u.a).house, mother: m.id, father: husband.id, trueFather: husband.id === f.id ? null : f.id });
    const w = word(c), first = lineOfSuccession(s).indexOf(c.id) === 0, soon = s.t - u.start < 8, cuckoo = c.trueFather !== null, seen = !!s.log[t.cause];
    const plain = [`{1} has a ${w}, {0}.`, `{0} is born to {1}.`, `A ${w} for {1}: {0}.`];
    const e = emit(s, "birth", {
      who: [c, m, husband], houses: [c.house], causes, heat: first ? 5 : 1.4 + stake(s, c.id) * 2.5 + (soon || cuckoo ? 0.9 : 0),
      text: soon ? say(s, [`{1} has a ${w}, {0}, ${Math.max(1, s.t - u.start)} months after the wedding.`, `{0} is born early, to {1}. Everyone agrees to say early.`])
        : cuckoo && chance(s, 0.6) ? say(s, [`{1} has a ${w}, {0}. {2} counts the months.`, `{0} is born to {1}. Nobody says who {he0} looks like.`, `A ${w} for {1}: {0}. {2} is told the news last.`])
        : first ? say(s, [`{1} has a ${w}, {0}. The realm has an heir.`, `{0} is born, and is next in line already.`]) : say(s, plain),
    });
    if (!cuckoo) return;
    const x = addSecret(s, "bastard", c.id, f.id, [m.id, ...(t.aware ? [husband.id] : [])], e.id);
    x.hunch = { [f.id]: seen ? 0.6 : 0.35, [husband.id]: soon ? 0.4 : clamp(0.3 - (u.love ?? 0.5) * 0.4) };
    // Sometimes it is obvious to everyone but the husband.
    if (seen && chance(s, 0.45)) {
      x.told = true;
      emit(s, "lovechild", { who: [c, m, f], causes: [e.id, t.cause], heat: 5, secret: true, text: say(s, ["{0} is {2}'s child. {1} hopes nobody can count.", "{0} has {2}'s eyes. Only {1} has noticed."]) });
    }
    return;
  }

  // Out of wedlock, and everyone knows it.
  const wife = spouseOf(s, f), owns = f.honour * 0.5 + f.drives.mercy * 0.4 + warmth(s, f, m) * 0.3 - (wife ? 0.12 : 0) + range(s, -0.1, 0.1) > 0.4;
  if (t.way !== "silent" && alive(f) && owns) {
    const c = addPerson(s, { house: H(s, f.house).fallen === null ? f.house : m.house, mother: m.id, father: f.id, bastard: true });
    const e = emit(s, "lovechild", { who: [c, m, f], houses: [c.house], causes, heat: 4.6, text: say(s, [`{1} has a ${word(c)} by {2}, out of wedlock: {0}.`, "{0} is born to {1} and {2}, who are not married.", `{2} has a ${word(c)} with {1}, and gives {him0} his name: {0}.`]) });
    slight(s, wife, c, m, f, e.id);
    return;
  }
  const c = addPerson(s, { house: m.house, mother: m.id, trueFather: f.id, bastard: true });
  const named = t.way !== "silent" && alive(f);
  const e = emit(s, "lovechild", {
    who: named ? [c, m, f] : [c, m], houses: [c.house], causes, heat: 4.6,
    text: named ? say(s, [`{1} has a ${word(c)}, {0}, and says {2} is the father. {2} says he is not.`, `{2} will not look at {1}'s new ${word(c)}, {0}.`]) : say(s, [`{1} has a ${word(c)}, {0}, and will not name the father.`, `{0} is born to {1}. The father is not discussed.`]),
  });
  const x = addSecret(s, "bastard", c.id, f.id, named ? [m.id, f.id] : [m.id], e.id);
  x.hunch = { [f.id]: 0.7 };
  if (named) { x.told = true; x.clue = 0.3; addBond(s, m.id, f.id, "grudge", 0.6, e.id); if (wife) x.hunch[wife.id] = 0.6; }
}

/** Raised under somebody else's name, in somebody else's family. */
function given(s: Realm, t: ThreadOf<"pregnancy">, m: Person, f: Person, a: Person, b: Person) {
  const [mum, dad] = a.sex === "f" ? [a, b] : [b, a], far = a.standing === "away";
  const c = addPerson(s, { house: a.house, mother: mum.id, father: dad.id, trueMother: m.id, trueFather: f.id });
  const w = word(c), first = lineOfSuccession(s).indexOf(c.id) === 0;
  if (far) c.standing = "away";
  const e = emit(s, "birth", { who: [c, mum, dad], houses: [c.house], causes: [t.cause], heat: first ? 5 : 2.4, text: say(s, [`{1} has a ${w}, {0}. Nobody had noticed she was expecting.`, `{0} is born to {1}, who was out riding yesterday.`, `{1} and {2} have a ${w} at last: {0}.`]) });
  if (far) e.quiet = true;
  const n = emit(s, "hint", { who: [m], houses: [m.house], causes: [e.id], heat: 2.4, text: say(s, ["{0} is back at court after a long stay in the country.", "{0} was ill all winter. She does not say with what.", "{0} comes home from a visit to friends, and cries at supper."]) });
  if (far) n.causes = [];
  addBond(s, m.id, mum.id, "friend", 0.4, e.id);
  const x = addSecret(s, "bastard", c.id, f.id, [m.id, mum.id, dad.id], e.id);
  x.hunch = { [f.id]: 0.5 };
}

/** The wife is not consulted. */
function slight(s: Realm, wife: Person | null, c: Person, m: Person, f: Person, cause: Id) {
  if (!wife || wife.id === m.id || !alive(wife)) return;
  const u = unionOf(s, f);
  if (u) u.love = clamp(u.love - 0.3);
  const sore = clamp(0.25 + wife.drives.temper * 0.5 - wife.drives.mercy * 0.35);
  addBond(s, wife.id, f.id, "grudge", sore, cause);
  addBond(s, wife.id, m.id, "grudge", sore + 0.15, cause);
  if (wife.drives.mercy < 0.45) addBond(s, wife.id, c.id, "grudge", sore, cause);
}

// ---- finding out -----------------------------------------------------------

/** Suspicion grows where there is something to see and somebody close enough to see it. */
export function tickBlood(s: Realm) {
  const about = present(s);
  farewell(s);
  for (const x of s.secrets) {
    if (!isBlood(x)) continue;
    const c = P(s, x.subject);
    if (!alive(c) || c.standing === "away") continue;
    const signs = shows(s, c) * 0.6 + c.doubt * 0.25 + (x.clue ?? 0) * 0.4;
    if (signs < 0.02) continue;
    const real = x.other !== null ? P(s, x.other) : null, wife = real ? spouseOf(s, real) : null, hunch = (x.hunch ??= {});
    for (const q of about) {
      if (x.known.includes(q.id) || ageOf(s, q) < 13) continue;
      const near = q.id === c.father || q.id === c.mother || q.id === real?.id ? 1 : q.id === c.id ? 0.9 : q.id === wife?.id || spouseOf(s, c)?.id === q.id ? 0.7 : siblings(q, c) ? 0.5 : q.drives.guile > 0.55 ? 0.22 : 0;
      if (near) hunch[q.id] = clamp((hunch[q.id] ?? 0) + near * signs * (0.3 + q.drives.guile) * range(s, 0, 0.075));
    }
  }
}

/** A secret can outlive the person it was about, but grief is hard to explain away. */
function farewell(s: Realm) {
  for (const x of s.secrets) {
    if (!isBlood(x) || P(s, x.subject).died === null) continue;
    const c = P(s, x.subject), f = x.other !== null ? P(s, x.other) : null, m = P(s, c.trueMother ?? c.mother!);
    x.open = false;
    if (c.standing === "away" || ageOf(s, c) < 3) continue;
    const q = f && alive(f) && x.known.includes(f.id) && f.standing === "free" ? f : alive(m) && m.standing === "free" ? m : null, last = s.log.filter((e) => e.how && e.who[0] === c.id).pop();
    if (!q || !f || x.told) continue;
    x.told = true;
    emit(s, "hint", { who: [q, c, ...(q === m ? [f] : [])], houses: [c.house], causes: [x.event, last?.id], heat: 4.2, secret: true, text: q === f ? say(s, ["{0} weeps for {1} longer than a friend would. {1} was his child.", "{0} pays for {1}'s tomb. He was {his1} father, and never said."]) : say(s, ["{0} buries {1}, and writes to {2}. It was his child too.", "{0} tells {2} at the graveside that {1} was his."]) });
  }
}

/** Whoever is holding the paper parents to their word would rather nobody looked too closely. */
const learn = (x: Secret, id: Id) => { if (!x.known.includes(id)) x.known.push(id); x.told = true; if (x.hunch) delete x.hunch[id]; };

/**
 * The truth is out. The child is moved to where they belong on the tree, unless
 * the one who raised them simply refuses to hear it.
 */
export function unmask(s: Realm, x: Secret, e: Happening, by: Person) {
  const c = P(s, x.subject), f = x.other !== null ? P(s, x.other) : null;
  const dad = c.father !== null ? P(s, c.father) : null, mum = c.mother !== null ? P(s, c.mother) : null, m = c.trueMother !== null ? P(s, c.trueMother) : mum;
  x.open = false;
  x.told = true;
  c.doubt = Math.max(c.doubt, 0.85);
  if (dad && alive(dad) && dad.id !== by.id && warmth(s, dad, c) + dad.drives.mercy * 0.6 - dad.drives.temper * 0.4 > 0.72) {
    c.doubt = 0.6;
    emit(s, "owned", { who: [dad, c], houses: [c.house], causes: [e.id], heat: 5, text: say(s, ["{0} says {1} is his, and dares anyone to argue.", "{0} already knew. {1} is still his, he says.", "{0} puts an arm around {1}, and asks who else wants to speak."]) });
    addBond(s, c.id, dad.id, "friend", 0.7, e.id);
    if (f && alive(f) && !x.known.includes(dad.id)) addBond(s, dad.id, f.id, "grudge", 0.4, e.id);
    return;
  }
  e.was = { child: c.id, father: c.father, mother: c.mother };
  c.raised ??= { father: c.father, mother: c.mother };
  if (c.trueFather !== null) c.father = c.trueFather;
  if (c.trueMother !== null) c.mother = c.trueMother;
  c.trueFather = c.trueMother = null;
  if (c.id === s.monarch) scandal(s, c, e.id);
  else c.bastard = !s.unions.some((u) => u.endHow !== "annulled" && ((u.a === c.father && u.b === c.mother) || (u.b === c.father && u.a === c.mother)));
  if (dad && alive(dad) && !x.known.includes(dad.id)) {
    if (m && alive(m) && m.id === mum?.id) { addBond(s, dad.id, m.id, "grudge", 0.6, e.id); const u = unionOf(s, dad); if (u && spouseOf(s, dad)?.id === m.id) u.love = clamp(u.love * 0.3); }
    if (f && alive(f)) addBond(s, dad.id, f.id, "grudge", 0.35 + dad.drives.temper * 0.4, e.id);
  }
  // Being lied to for a lifetime is its own injury.
  for (const id of x.known) { const q = P(s, id); if (alive(q) && (q.id === mum?.id || q.id === dad?.id || q.id === m?.id) && c.drives.temper > 0.45 && adult(s, c)) addBond(s, c.id, q.id, "grudge", c.drives.temper * 0.45, e.id); }
  if (f) slight(s, spouseOf(s, f), c, m ?? f, f, e.id);
}
/** A monarch's blood is in doubt. They keep the crown, but everyone's price goes up. */
export function scandal(s: Realm, m: Person, cause: Id) {
  for (const q of living(s)) if (q.house !== m.house && adult(s, q) && q.drives.ambition > 0.55) addBond(s, q.id, m.id, "grudge", 0.3, cause);
}
/** Free to change their name: nobody's head, spouse or sovereign. */
const loose = (s: Realm, c: Person) => c.id !== s.monarch && c.union === null && headOf(s, c.house)?.id !== c.id && !childrenOf(s, c.id).length;
const recent = (s: Realm, months: number, f: (e: Happening) => boolean) => { for (let i = s.log.length - 1; i >= 0 && s.t - s.log[i].t < months; i--) if (f(s.log[i])) return true; return false; };

/** What people might do about it this month. The director picks, as with everything else. */
export function bloodlines(s: Realm, add: Add) {
  for (const x of s.secrets) {
    if (!isBlood(x) || x.other === null) continue;
    const c = P(s, x.subject), f = P(s, x.other);
    if (!alive(c) || c.standing === "away") continue;
    const dad = c.father !== null ? P(s, c.father) : null, m = P(s, c.trueMother ?? c.mother!);
    const here = (p: Person | null): p is Person => !!p && alive(p) && p.standing === "free" && adult(s, p);
    const knows = (p: Person) => x.known.includes(p.id);

    // Putting it together.
    for (const [k, v] of Object.entries(x.hunch ?? {})) {
      const z = P(s, Number(k));
      if (v < 1 || knows(z) || !alive(z) || z.standing === "away" || ageOf(s, z) < 13) continue;
      const cause = [x.event];
      if (z.id === c.id) add("whisper", [c, f], 0.5 + c.drives.guile * 0.2, 5.4, cause, () => {
        learn(x, c.id);
        const e = emit(s, "whisper", { who: [c, f], houses: [c.house], causes: cause, heat: 5.4, secret: true, text: say(s, ["{0} finds a portrait of {1} at the same age, and stops eating.", "{0} works out who {his0} real father is: {1}.", "{0} meets {1} on the stairs. It is like meeting a mirror."]) });
        if (c.drives.temper > 0.55) addBond(s, c.id, m.id, "grudge", 0.3, e.id);
      });
      else if (z.id === dad?.id) add("whisper", [z, c, f], 0.55, 5.6, cause, () => {
        learn(x, z.id);
        const kind = warmth(s, z, c) * 0.7 + z.drives.mercy * 0.7 - z.drives.temper * 0.5 > 0.3;
        const e = emit(s, "whisper", { who: [z, c, f], houses: [z.house, f.house], causes: cause, heat: 5.6, secret: true, text: kind ? say(s, ["{0} knows {1} is {2}'s child. He tucks {him1} in anyway.", "{0} works out that {1} is not his, and decides that he is wrong."]) : say(s, ["{0} looks at {1}, then at {2}, then at {1} again.", "{0} works out that {1} is {2}'s child, and breaks a chair."]) });
        if (kind) addBond(s, z.id, c.id, "friend", 0.5, e.id);
        else { addBond(s, z.id, c.id, "grudge", 0.4, e.id); addBond(s, z.id, m.id, "grudge", 0.5, e.id); }
        addBond(s, z.id, f.id, "grudge", 0.3 + z.drives.temper * 0.5, e.id);
      });
      else if (z.id === f.id) add("whisper", [f, c], 0.45 + f.drives.mercy * 0.2, 4.8, cause, () => {
        learn(x, f.id);
        const e = emit(s, "whisper", { who: [f, c], houses: [c.house], causes: cause, heat: 4.8, secret: true, text: say(s, ["{0} hears {1} laugh, and knows the laugh. It is his own.", "{0} realises {1} is his child, and tells nobody."]) });
        if (f.drives.mercy > 0.4) addBond(s, f.id, c.id, "friend", f.drives.mercy * 0.7, e.id);
      });
      else add("whisper", [z, c, f], 0.3 + z.drives.guile * 0.4, 4.4, cause, () => {
        learn(x, z.id);
        const e = emit(s, "whisper", { who: [z, c, f], causes: cause, heat: 4.4, secret: true, text: say(s, ["{0} works out that {1} is {2}'s child.", "A nurse tells {0} who {1}'s real father is.", "{0} sees {1} and {2} side by side, and starts to smile."]) });
        if (z.id === spouseOf(s, f)?.id) slight(s, z, c, m, f, e.id);
      });
    }

    // A real father who cannot say so.
    if (here(f) && knows(f) && !recent(s, 12 * 7, (e) => e.type === "hint" && e.who[0] === f.id && e.who[1] === c.id)) add("hint", [f, c], 0.25 + f.drives.mercy * 0.45 + warmth(s, f, c) * 0.25 - f.drives.guile * 0.1, 3.2, [x.event], () => {
      x.clue = clamp((x.clue ?? 0) + 0.22);
      const e = emit(s, "hint", { who: [f, c], houses: [c.house], causes: x.told ? [x.event] : [], heat: 3.2, text: ageOf(s, c) < 14
        ? say(s, ["{0} gives {1} a pony. Nobody can think why.", "{0} never forgets {1}'s birthday. He forgets everyone else's.", "{0} teaches {1} to ride, and will not say why."])
        : say(s, ["{0} pays {1}'s debts, and asks {him1} not to mention it.", "{0} asks after {1} again. It is the third time this week.", "{0} watches {1} across the hall, and misses what is said to him."]) });
      addBond(s, c.id, f.id, "friend", 0.3, e.id);
    });
    // A mother who wants to.
    if (here(m) && ageOf(s, c) > 14 && !knows(c)) add("whisper", [m, c, f], 0.2 + m.honour * 0.2 + m.drives.mercy * 0.2 + (dad && alive(dad) ? 0 : 0.16) - m.drives.guile * 0.12, 5, [x.event], () => {
      learn(x, c.id);
      emit(s, "whisper", { who: [m, c, f], causes: [x.event], heat: 5, secret: true, text: c.trueMother !== null ? say(s, ["{0} tells {1} the truth: she is {his1} mother, and {2} is {his1} father."]) : say(s, ["{0} tells {1} who {his1} real father is: {2}.", "{0} gives {1} an old letter from {2}, and leaves the room."]) });
    });
    // The child goes to find out.
    if (here(c) && knows(c) && here(f) && !recent(s, 12 * 60, (e) => e.type === "hint" && e.who[0] === c.id && e.who[1] === f.id)) add("hint", [c, f], 0.35 + c.drives.passion * 0.3 + c.drives.valour * 0.2, 5.2, [x.event], () => {
      const yes = f.drives.mercy * 0.6 + f.honour * 0.4 + warmth(s, f, c) * 0.3 > 0.52;
      learn(x, f.id);
      x.clue = clamp((x.clue ?? 0) + 0.15);
      const e = emit(s, "hint", { who: [c, f], houses: [c.house, f.house], causes: [x.event], heat: 5.2, secret: true, text: yes ? say(s, ["{0} calls {1} father, once, in private. He cries.", "{0} asks {1} if it is true. They talk until morning."]) : say(s, ["{0} asks {1} if it is true. {1} has {him0} shown out.", "{1} offers {0} money to stop calling him father."]) });
      addBond(s, c.id, f.id, yes ? "friend" : "grudge", yes ? 0.6 : 0.4 + c.drives.temper * 0.4, e.id);
      if (yes) addBond(s, f.id, c.id, "friend", 0.5, e.id);
    });
    // The father claims his own, usually once he needs somebody to leave it all to.
    if (here(f) && knows(f) && c.id !== s.monarch) {
      const heirs = childrenOf(s, f.id).filter((q) => alive(q) && !q.bastard && q.house === f.house).length;
      add("owned", [f, c], (heirs ? 0 : 0.3) + f.drives.mercy * 0.2 + f.honour * 0.15 + warmth(s, f, c) * 0.25 - (spouseOf(s, f) ? 0.14 : 0) - (dad && alive(dad) ? 0.12 : 0) + (f.id === s.monarch ? 0.06 : 0) + (s.log[x.event].who.includes(f.id) && ageOf(s, c) < 16 ? -0.25 : 0.04), 6.2, [x.event], () => {
        const e = emit(s, "owned", { who: [f, c], houses: [f.house, c.house], causes: [x.event], heat: 6.2, text: say(s, ["{0} stands up at supper and says that {1} is his child.", "{0} gives {1} his own ring, in front of everyone who matters. {1} is his child."]) });
        unmask(s, x, e, f);
        if (!e.was) return;
        addBond(s, c.id, f.id, "friend", 0.5, e.id);
        if (loose(s, c)) c.house = f.house;
        for (const q of childrenOf(s, f.id)) if (alive(q) && q.id !== c.id && !q.bastard && adult(s, q)) addBond(s, q.id, c.id, "grudge", q.drives.ambition * 0.55, e.id);
      });
    }
    // The man who raised them has had enough.
    if (here(dad) && knows(dad) && c.id !== s.monarch) add("reveal", [dad, c, f], 0.2 + dad.drives.temper * 0.4 - dad.drives.mercy * 0.25 - warmth(s, dad, c) * 0.4 + (alive(m) ? 0 : 0.08), 7, [x.event], () => {
      const e = emit(s, "reveal", { who: [dad, c, f], houses: [dad.house], causes: [x.event, bond(s, dad.id, c.id, "grudge")?.cause], heat: 7, title: "A question of blood", text: say(s, ["{0} says it at last, in front of everyone: {1} is {2}'s child.", "{0} strikes {1}'s name from the family book, and writes in {2}'s."]) });
      unmask(s, x, e, dad);
      addBond(s, c.id, dad.id, "grudge", 0.5, e.id);
      const kin = H(s, m.birthHouse);
      if (loose(s, c) && kin.fallen === null) c.house = kin.id;
    });
  }
}
/** Somebody whose real parent wore a crown, and who knows it. */
export const hiddenRoyal = (s: Realm, p: Person): Secret | undefined =>
  s.secrets.find((x) => isBlood(x) && x.subject === p.id && x.known.includes(p.id) && [x.other, p.trueMother].some((q) => q !== null && P(s, q).crowned !== null));
