import {
  addBond, addThread, adult, ageOf, alive, bond, dropThread, emit, living, opinion, P, spouseOf, threadsOf,
} from "./realm";
import { chance, clamp, pick, range } from "./rng";
import { addSecret, birth, chooseRegent, kill, marry, canMarry, say, sentence, stake } from "./acts";
import { lineOfSuccession } from "./succession";
import type { Id, Person, Realm, ThreadOf } from "./types";

const POPULATION = 36;

/** Ageing, illness, conception. The parts of history nobody plots. */
export function tickLife(s: Realm) {
  const all = living(s);
  const crowd = clamp(1.9 - all.length / POPULATION, 0.12, 1.4);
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
            ? say(s, ["{0} has begun to forget which century it is.", "{0} has taken to bed. The physicians talk quietly.", "{0} coughs through the whole of a feast."])
            : say(s, ["{0} has a fever that will not break.", "{0} coughs blood into a very expensive handkerchief.", "{0} collapses at supper."]),
        });
        addThread(s, { kind: "illness", who: p.id, fatal, pace: range(s, 0.09, 0.26), cause: e.id });
      } else kill(s, p, age > 58 ? "age" : "illness");
    }
  }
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
    const kids = s.people.filter((q) => q.mother === m.id);
    if (kids.length && s.t - kids[kids.length - 1].born < 14) continue;
    const need = kids.length === 0 ? 1.5 : kids.length === 1 ? 1.1 : kids.length === 2 ? 0.7 : 0.35;
    const royal = u.a === s.monarch || u.b === s.monarch || line.slice(0, 3).includes(u.a) ? 1.35 : 1;
    const fertile = clamp((45 - age) / 14, 0.15, 1);
    if (chance(s, 0.055 * need * royal * fertile * crowd * (0.45 + u.love) * (0.6 + m.drives.vigour * 0.8)))
      addThread(s, { kind: "pregnancy", mother: m.id, father: f.id, due: s.t + 8, cause: u.event ?? 0 });
  }
  settleDown(s, crowd);
  for (const u of s.unions) if (u.end === null && chance(s, 0.02)) u.love = clamp(u.love + range(s, -0.09, 0.08));
}

/** Most marriages are nobody's plot. They keep the bloodlines alive in the background. */
function settleDown(s: Realm, crowd: number) {
  const line = lineOfSuccession(s).slice(0, 2);
  const free = living(s).filter((p) => p.standing === "free" && p.union === null && adult(s, p) && ageOf(s, p) < 40 && p.id !== s.monarch && !line.includes(p.id)
    && !s.threads.some((t) => (t.kind === "courtship" && (t.target === p.id || t.suitors.some((q) => q.who === p.id))) || (t.kind === "affair" && (t.a === p.id || t.b === p.id))));
  for (const x of free) {
    if (x.union !== null || !chance(s, 0.03 * (0.4 + crowd))) continue;
    const y = free.filter((q) => q.sex !== x.sex && Math.abs(ageOf(s, q) - ageOf(s, x)) < 12 && canMarry(s, x, q)).sort((a, b) => opinion(s, x, b) - opinion(s, x, a))[0];
    if (y) marry(s, x, y, clamp(0.4 + opinion(s, x, y) / 140 + range(s, -0.2, 0.2)), []);
  }
}

function tickPregnancy(s: Realm, t: ThreadOf<"pregnancy">) {
  t.progress = clamp(1 - (t.due - s.t) / 8);
  if (s.t < t.due) return;
  dropThread(s, t);
  const m = P(s, t.mother);
  const real = P(s, t.father);
  const husband = spouseOf(s, m) ?? recentWidower(s, m);
  const cause = s.log[t.cause] ? t.cause : 0;
  const wed = husband && husband.sex === "m";
  const n = !wed || !chance(s, 0.035) ? 1 : 2;
  for (let i = 0; i < n; i++) {
    if (wed) birth(s, m, husband, real.id === husband.id ? null : real, cause, false);
    else birth(s, m, real, null, cause, true);
  }
  if (chance(s, 0.022 + (1 - m.drives.vigour) * 0.035)) kill(s, m, "childbirth", { causes: [s.log.length - 1] });
}
const recentWidower = (s: Realm, m: Person): Person | null => {
  const u = [...s.unions].reverse().find((x) => (x.a === m.id || x.b === m.id) && x.endHow === "death" && x.end !== null && s.t - x.end < 9);
  return u ? P(s, u.a === m.id ? u.b : u.a) : null;
};

function tickIllness(s: Realm, t: ThreadOf<"illness">) {
  t.progress = clamp(t.progress + t.pace * range(s, 0.5, 1.5));
  if (t.progress < 1) return;
  dropThread(s, t);
  const p = P(s, t.who);
  if (!t.fatal) {
    emit(s, "recover", { who: [p], causes: [t.cause], heat: 2.6, text: say(s, ["{0} sits up and asks for soup. Several plans are quietly cancelled.", "{0} recovers. Not everyone manages to look pleased."]) });
    return;
  }
  // The dying talk.
  const sec = s.secrets.find((x) => x.open && (x.subject === p.id || (x.kind === "bastard" && x.known.includes(p.id))));
  if (sec && chance(s, 0.55)) {
    sec.open = false;
    const about = P(s, sec.subject);
    if (sec.kind === "bastard" && about.id !== p.id && sec.other !== null) {
      about.bastard = true;
      const e = emit(s, "confess", { who: [p, about, sec.other], causes: [sec.event, t.cause], heat: 7.5, title: "A deathbed confession", text: "Dying, {0} admits that {1} is {2}'s child. The priest wishes {he0} had not said it so loudly." });
      if (about.id === s.monarch) scandal(s, about, e.id);
      kill(s, p, ageOf(s, p) > 58 ? "age" : "illness", { causes: [t.cause, e.id] });
      return;
    }
    if (sec.kind === "murder" && sec.other !== null) {
      const e = emit(s, "confess", { who: [p, sec.other], causes: [sec.event, t.cause], heat: 7.5, title: "A deathbed confession", text: "Dying, {0} confesses to the murder of {1}. There is nothing left to do to {him0}." });
      kill(s, p, ageOf(s, p) > 58 ? "age" : "illness", { causes: [t.cause, e.id] });
      return;
    }
  }
  kill(s, p, ageOf(s, p) > 58 ? "age" : "illness", { causes: [t.cause] });
}

/** A monarch's blood is in doubt. They keep the crown, but everyone's price goes up. */
export function scandal(s: Realm, m: Person, cause: Id) {
  for (const q of living(s)) if (q.house !== m.house && adult(s, q) && q.drives.ambition > 0.55) addBond(s, q.id, m.id, "grudge", 0.3, cause);
}

function tickCourtship(s: Realm, t: ThreadOf<"courtship">) {
  const x = P(s, t.target);
  t.suitors = t.suitors.filter((q) => alive(P(s, q.who)) && canMarry(s, x, P(s, q.who)));
  if (!t.suitors.length || x.standing !== "free") return dropThread(s, t);
  for (const q of t.suitors) {
    const y = P(s, q.who);
    const warm = 0.045 + y.drives.charm * 0.05 + opinion(s, x, y) * 0.0007 + (bond(s, x.id, y.id, "love") ? 0.05 : 0) + (t.motive === "peace" ? 0.03 : 0);
    q.score = clamp(q.score + warm * range(s, 0.3, 1.7) * (t.suitors.length > 1 ? 0.8 : 1));
  }
  t.progress = Math.max(...t.suitors.map((q) => q.score));
  if (t.progress < 1) return;
  const best = t.suitors.find((q) => q.score === t.progress)!;
  const w = P(s, best.who);
  const rest = t.suitors.filter((q) => q !== best).map((q) => P(s, q.who));
  dropThread(s, t);
  const love = clamp(0.35 + opinion(s, x, w) / 160 + (bond(s, x.id, w.id, "love")?.str ?? 0) * 0.4 + (t.motive === "love" ? 0.2 : -0.05));
  const e = marry(s, x, w, love, [t.cause], t.motive === "peace" ? "{0} marries {1} so that {h0} and {h1} will stop killing each other." : undefined);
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
    addThread(s, { kind: "pregnancy", mother: m.id, father: f.id, due: s.t + 8, cause: t.cause });
  if (chance(s, 0.006)) dropThread(s, t); // it cools
}

const METHODS = ["poison", "dagger", "fall", "hunt"] as const;

function tickPlot(s: Realm, t: ThreadOf<"plot">) {
  const by = P(s, t.by);
  const v = P(s, t.victim);
  if (by.standing === "cloister" || v.standing === "cloister" || (v.standing === "exile" && t.motive === "throne")) return dropThread(s, t);
  t.progress = clamp(t.progress + t.pace * range(s, 0.4, 1.6));
  const leak = 0.006 + t.allies.length * 0.009 + v.drives.guile * 0.014 - by.drives.guile * 0.008 + (v.id === s.monarch ? 0.012 : 0);
  if (t.progress > 0.2 && chance(s, leak)) {
    dropThread(s, t);
    const snitch = t.allies.length ? P(s, pick(s, t.allies)) : null;
    const e = emit(s, "foiled", {
      who: [by, v, ...(snitch ? [snitch] : [])], causes: [t.cause], heat: 6,
      text: snitch ? "{2} loses {his2} nerve and tells {1} that {0} means to kill {him1}." : say(s, ["{0}'s plot against {1} is found out. It was written down, for some reason.", "A letter goes to the wrong room, and {1} learns that {0} wants {him1} dead."]),
    });
    addBond(s, v.id, by.id, "grudge", 0.8, e.id);
    if (by.id !== s.monarch) sentence(s, by, e.id, 0.52, `for plotting against ${v.name}`);
    return;
  }
  if (t.progress < 1) return;
  dropThread(s, t);
  strike(s, t, by, v);
}

function strike(s: Realm, t: ThreadOf<"plot">, by: Person, v: Person) {
  const method = by.drives.valour > 0.62 ? pick(s, ["dagger", "fall", "hunt"] as const) : pick(s, METHODS);
  const near = living(s).filter((p) => p.id !== by.id && p.id !== v.id && p.standing === "free" && adult(s, p) && !t.allies.includes(p.id) && (p.house === v.house || spouseOf(s, v)?.id === p.id));
  const roll = range(s, 0, 1) + by.drives.guile * 0.25 - v.drives.guile * 0.12 + t.allies.length * 0.06 - (v.id === s.monarch ? 0.2 : 0); // monarchs employ tasters
  const seen = chance(s, 0.24 - by.drives.guile * 0.15);
  if (method === "poison" && near.length && roll > 0.22 && roll < 0.46) {
    const w = pick(s, near);
    const e = kill(s, w, "poison", {
      type: "wrongcup", killer: by, secret: true, causes: [t.cause], who: [v], heat: 8,
      text: say(s, ["{0} drinks the cup {1} poured for {2}. {1} has to look surprised.", "The poison was for {2}. {0} got to the wine first."]),
    });
    addSecret(s, "murder", by.id, w.id, [by.id, ...t.allies], e.id);
    return;
  }
  if (roll < 0.36) {
    const e = emit(s, "survived", {
      who: [v, by], causes: [t.cause], heat: 6, secret: !seen,
      text: method === "poison" ? "{0} is violently ill after supper and lives. {1} is seen comforting {him0}."
        : method === "dagger" ? "A knife in the dark misses {0} by a hand. {1}'s man is never caught."
        : method === "fall" ? "A railing gives way under {0}, who lands in a hay cart. {1} walks home."
        : "An arrow takes {0}'s hat off in the forest. {1} apologises for the archer.",
    });
    if (method !== "poison") v.scar ||= chance(s, 0.3);
    if (seen) {
      addBond(s, v.id, by.id, "grudge", 0.85, e.id);
      if (by.id !== s.monarch) sentence(s, by, e.id, 0.58, `for trying to murder ${v.name}`);
    } else if (chance(s, 0.4) && alive(by)) addBond(s, v.id, by.id, "grudge", 0.4, e.id);
    return;
  }
  const TEXT = {
    poison: ["{1} pours {0} a drink. {0} does not finish it.", "{0} dies after supper. {1} washes the cup personally.", "{0} is given a bad oyster. {1} had asked for it specially.", "{0}'s physician prescribes a tonic. {1} pays the physician."],
    dagger: ["{0} is found stabbed on the back stairs. {1} leads the prayers.", "{1}'s man finds {0} alone in the chapel.", "{0} is late for dinner. {1} says not to wait."],
    fall: ["{0} falls from the east tower. {1} was the last to speak to {him0}.", "{1} shows {0} the view from the battlements."],
    hunt: ["{0} is killed by a stray arrow. {1} chose the archer.", "{1} suggests a hunt. {0} is the only thing shot.", "{0} rides into the trees with {1}. One horse comes back."],
  }[method];
  const e = kill(s, v, method, { type: "murder", killer: by, secret: !seen, causes: [t.cause], text: say(s, TEXT) });
  if (seen) {
    if (by.id !== s.monarch) sentence(s, by, e.id, 0.68, `for the murder of ${v.name}`);
  } else addSecret(s, "murder", by.id, v.id, [by.id, ...t.allies], e.id);
}

function tickRegency(s: Realm, t: ThreadOf<"regency">) {
  const c = P(s, t.child);
  t.progress = clamp(ageOf(s, c) / 16);
  const r = P(s, t.regent);
  if (t.progress >= 1) {
    dropThread(s, t);
    emit(s, "regency", { who: [c, r], causes: [t.cause], heat: 4.5, text: say(s, ["{0} comes of age and takes the keys back from {1}.", "{0} is sixteen and dismisses {1} before breakfast."]) });
    if (r.drives.ambition > 0.6) addBond(s, r.id, c.id, "grudge", 0.35, t.cause);
  } else if (r.standing !== "free" || !alive(r)) {
    const n = chooseRegent(s, c);
    if (n) {
      t.regent = n.id;
      emit(s, "regency", { who: [n, c], causes: [t.cause], heat: 4, text: say(s, ["{0} takes over as regent for {1}.", "{0} rules for {1} now. The last regent left in a hurry."]) });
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
  }
}
