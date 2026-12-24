import { addBond, adult, alive, bond, childrenOf, closeKin, emit, H, headOf, houseRel, living, opinion, P, spouseOf } from "./realm";
import { chance, clamp } from "./rng";
import { say, sentence } from "./acts";
import { aimOf, want } from "./aims";
import { claimOf, foilClaim, lean, press } from "./claims";
import { foil } from "./life";
import { catchOut, denounce, duel, schemeAgainst, squeeze } from "./storylets";
import { lineOfSuccession } from "./succession";
import { spine, unveil } from "./sway";
import type { Hand, Happening, Id, Person, Realm, Secret, Stake, ThreadOf, Word } from "./types";

/**
 * What somebody outside the story can do about it. There are two verbs. A raven
 * tells one person one thing, and what happens next is up to them: nothing here
 * decides that a letter ends in a war. Coin makes somebody stronger, and comes
 * back multiplied if they are crowned and keep their word. Both leave traces.
 */
export const AWAY = 16;
export const PURSE = 100;
export const hand = (s: Realm): Hand => (s.hand ??= { purse: PURSE, stakes: [], minds: [], lies: [], back: 0, letters: {}, heat: 0, won: 0, sent: 0 });

// ---- ravens ------------------------------------------------------------------


/** Everything the audience has been shown that somebody at court would like to know. */
export function words(s: Realm): Word[] {
  const out: Word[] = [];
  const line = lineOfSuccession(s), counts = (id: Id) => P(s, id).fame > 3 || id === s.monarch || line.slice(0, 7).includes(id) || headOf(s, P(s, id).house)?.id === id;
  for (const x of s.secrets) if (x.open && alive(P(s, x.subject)) && P(s, x.subject).standing !== "away" && x.other !== null && counts(x.subject)) {
    if (x.kind === "murder") out.push({ kind: "murder", secret: x.id, about: x.subject, event: x.event });
    else if (x.kind === "forgery") out.push({ kind: "forgery", secret: x.id, about: x.subject, event: x.event });
    else if (x.kind === "bastard" && !s.log[x.event].quiet) out.push({ kind: "blood", secret: x.id, about: x.subject, event: x.event });
  }
  for (const t of s.threads) {
    if (t.kind === "sway" && t.shown && !t.known) out.push({ kind: "sway", thread: t.id, about: t.by, event: t.cause });
    if (t.kind === "plot" || t.kind === "claim") out.push({ kind: t.kind, thread: t.id, about: t.by, event: t.cause });
    else if (t.kind === "affair" && [t.a, t.b].some((q) => spouseOf(s, P(s, q)))) out.push({ kind: "affair", thread: t.id, about: spouseOf(s, P(s, t.a)) ? t.a : t.b, event: t.cause });
  }
  return out;
}
const reads = (s: Realm, p: Person) => alive(p) && p.standing !== "away" && adult(s, p);
const secretOf = (s: Realm, w: Word): Secret | undefined => ("secret" in w ? s.secrets.find((x) => x.id === w.secret && x.open) : undefined);

/** Who it could be sent to: anybody who does not know already. */
export function hearers(s: Realm, w: Word): Id[] {
  const x = secretOf(s, w), t = "thread" in w ? s.threads.find((q) => q.id === w.thread) : undefined;
  const knows = new Set<Id>(x ? x.known : t?.kind === "plot" ? [t.by, ...t.allies] : t?.kind === "claim" ? [t.by, ...(t.maker !== null ? [t.maker] : [])] : t?.kind === "affair" ? [t.a, t.b] : t?.kind === "sway" ? [t.by] : []);
  if (w.kind === "lie") { knows.add(w.about); const k = P(s, w.dead).killer; if (k !== undefined) knows.add(k); }
  return living(s).filter((p) => reads(s, p) && !knows.has(p.id)).map((p) => p.id);
}

/** Nobody believes the worst of somebody they love, and it takes less to believe it of an enemy. */
export const believes = (s: Realm, to: Person, w: Word) => {
  const v = opinion(s, to, P(s, w.about)) / 100;
  return w.kind === "lie" ? v < 0.12 - to.drives.guile * 0.2 + to.drives.temper * 0.15 : v < 0.4 + to.drives.guile * 0.12 || to.id === thirdOf(w, secretOf(s, w), "thread" in w ? s.threads.find((q) => q.id === w.thread) : undefined);
};

const LINE: Record<Word["kind"], string[]> = {
  murder: ["A raven comes for {0}. It says {1} killed {2}.", "{0} opens a letter with no name on it: {1} killed {2}."],
  blood: ["A raven comes for {0}. It says {1} is {2}'s child.", "{0} reads a letter twice: {1} is {2}'s child."],
  plot: ["A raven comes for {0}. It says {1} wants {2} dead.", "{0} opens a letter with no name on it. {1} means to kill {2}."],
  claim: ["A raven comes for {0}. It says {1} wants {2}'s crown.", "A letter tells {0} what {1} has been planning for {2}."],
  affair: ["A raven comes for {0}. It says {1} is in love with {2}.", "A letter tells {0} where {1} goes at night, and that {2} is there too."],
  forgery: ["A raven comes for {0}. It says {1}'s claim is a forgery.", "A letter tells {0} to look twice at the one {1} is so proud of."],
  sway: ["A raven comes for {0}. It says {1} is ruling through {2}.", "{0} reads that {2} has not made a decision in years. {1} has."],
  lie: ["A raven comes for {0}. It says {1} killed {2}. It is a lie.", "{0} reads that {1} killed {2}. None of it is true."],
};

/** Send the raven. What they do with it depends entirely on who they are. */
export function tell(s: Realm, to: Id, w: Word): Happening | null {
  const h = hand(s), p = P(s, to), about = P(s, w.about), x = secretOf(s, w), t = "thread" in w ? s.threads.find((q) => q.id === w.thread) : undefined;
  if (s.t < h.back || !hearers(s, w).includes(to) || (("secret" in w) && !x) || (("thread" in w) && !t)) return null;
  const third = thirdOf(w, x, t), z = P(s, third);
  h.back = s.t + AWAY;
  h.sent++;
  h.letters[to] = (h.letters[to] ?? 0) + 1;
  // The third person is sometimes the reader.
  const self = third === to;
  const e = emit(s, "raven", { who: [p, about, z], houses: [p.house], causes: [w.event], heat: 5, secret: true, text: self ? say(s, w.kind === "plot" ? ["A raven comes for {0}: {1} wants {him0} dead."] : w.kind === "claim" ? ["A raven comes for {0}: {1} wants {his0} crown."] : w.kind === "blood" ? ["A raven comes for {0}: {1} is {his0} child."] : LINE[w.kind]) : say(s, LINE[w.kind]) });
  if (!believes(s, p, w)) {
    // Told the wrong person. Now somebody knows there is somebody.
    const f = emit(s, "raven", { who: [p, about], causes: [e.id], heat: 4.4, secret: true, text: say(s, ["{0} does not believe a word of it, and shows {1} the letter.", "{0} laughs, and reads it out to {1}. {1} does not laugh."]) });
    addBond(s, about.id, p.id, "friend", 0.2, f.id);
    h.heat = clamp(h.heat + 0.16);
    return e;
  }
  sink(s, p, about, z, w, x, e);
  if (w.kind === "lie") h.lies.push({ to, about: about.id, dead: w.dead, event: e.id });
  h.minds.push({ who: to, word: w, cause: e.id, t: s.t + 1 + Math.round(p.drives.guile * 2) });
  return e;
}

// ---- what they do with it --------------------------------------------------------

export type Deed = "tell" | "scheme" | "duel" | "squeeze" | "claim" | "join" | "warn" | "back" | "bury";

/**
 * What this person would do with that. Everybody gets the same choices; which
 * one they take is a matter of temper, honour, guile, and who they are fond of.
 * Best first. Close calls can go either way.
 */
export function deeds(s: Realm, p: Person, w: Word): { deed: Deed; v: number }[] {
  const about = P(s, w.about), like = (q: Person) => opinion(s, p, q) / 100, d = p.drives, king = s.monarch === about.id;
  const x = secretOf(s, w), t = "thread" in w ? s.threads.find((q) => q.id === w.thread) : undefined, z = P(s, thirdOf(w, x, t));
  const out: { deed: Deed; v: number }[] = [], add = (deed: Deed, v: number) => out.push({ deed, v });
  const bury = d.mercy * 0.36 + like(about) * 0.45 - d.temper * 0.12 - 0.02;
  if (w.kind === "murder" || w.kind === "lie") {
    const near = closeKin(s, p, z) || (bond(s, p.id, z.id, "friend")?.str ?? 0) > 0.4 || (bond(s, p.id, z.id, "love")?.str ?? 0) > 0.4;
    add("tell", p.honour * 0.5 + d.temper * 0.3 + d.faith * 0.15 - d.guile * 0.46 + (near ? 0.06 : 0) - (king ? 0.3 * (1.3 - d.valour) : 0) - like(about) * 0.2 + 0.04);
    add("scheme", (near ? 0.42 : -0.1) + d.guile * 0.42 + d.temper * 0.25 - d.mercy * 0.46 - p.honour * 0.25 - like(about) * 0.3 + (king ? 0.12 : 0));
    if (near && !king && adult(s, about) && about.standing === "free" && p.standing === "free") add("duel", d.valour * 0.66 + d.temper * 0.34 - d.guile * 0.35 - 0.08);
    if (!near && w.kind === "murder") add("squeeze", d.guile * 0.62 + d.ambition * 0.25 - p.honour * 0.4 - d.mercy * 0.15);
    add("bury", bury - (near ? 0.3 : 0));
  } else if (w.kind === "blood") {
    const line = lineOfSuccession(s), a = line.indexOf(about.id), b = line.indexOf(p.id);
    if (p.id === about.id) add("claim", z.crowned !== null || (about.trueMother !== null && P(s, about.trueMother).crowned !== null) ? 0.2 + d.ambition * 0.7 : -1);
    else {
      add("tell", (a >= 0 && b > a || king && b >= 0 ? 0.46 : (a >= 0 || king) && p.house !== about.house && headOf(s, p.house)?.id === p.id ? 0.2 : 0) - like(about) * 0.5 + d.temper * 0.25 + d.ambition * 0.12 - d.mercy * 0.35 + (p.id === about.father ? 0.2 : 0));
      add("squeeze", d.guile * 0.62 + d.ambition * 0.2 - p.honour * 0.35 - d.mercy * 0.2 - like(about) * 0.2);
    }
    add("bury", bury + (p.id === z.id ? 0.4 : 0));
  } else if (w.kind === "forgery") {
    // The one holding it may be hearing this for the first time.
    if (p.id === about.id) { add("tell", p.honour * 0.7 + d.faith * 0.2 - d.ambition * 0.5); add("bury", 0.1 + d.ambition * 0.3 + d.guile * 0.2); }
    else {
      const line = lineOfSuccession(s);
      add("tell", (line.includes(p.id) || king && headOf(s, p.house)?.id === p.id ? 0.3 : 0.08) + p.honour * 0.3 - like(about) * 0.5 + d.temper * 0.15 - d.guile * 0.2);
      add("squeeze", d.guile * 0.66 + d.ambition * 0.25 - p.honour * 0.4 - like(about) * 0.15);
      add("bury", bury);
    }
  } else if (w.kind === "sway") {
    if (z.id === p.id) return [{ deed: "warn", v: 9 }];
    add("tell", p.honour * 0.35 + d.valour * 0.25 + d.ambition * 0.2 - like(about) * 0.5 - d.guile * 0.2 + (closeKin(s, p, z) ? 0.2 : 0));
    add("scheme", d.guile * 0.35 + d.ambition * 0.35 - d.mercy * 0.4 - like(about) * 0.45);
    add("bury", 0.1 + like(about) * 0.4 + d.guile * 0.1);
  } else if (w.kind === "plot") {
    if (z.id === p.id) return [{ deed: "warn", v: 9 }];
    add("warn", like(z) * 0.7 + p.honour * 0.35 + (p.id === s.monarch ? 0.25 : 0) - like(about) * 0.3);
    add("join", -like(z) * 0.8 + d.guile * 0.35 - d.mercy * 0.3 + like(about) * 0.2 - 0.05);
    add("bury", 0.16 + d.guile * 0.1);
  } else if (w.kind === "claim") {
    if (z.id === p.id) return [{ deed: "warn", v: 9 }];
    const v = (headOf(s, p.house)?.id === p.id ? lean(s, p.house, about, z, (t as ThreadOf<"claim">).str) : like(about) * 60 - like(z) * 60) / 60;
    add("back", p.house !== about.house && p.house !== z.house ? v : -1);
    add("warn", -v - 0.1);
    add("bury", 0.06);
  } else {
    const q = t as ThreadOf<"affair">, sp = [q.a, q.b].map((y) => spouseOf(s, P(s, y))).find((y) => y && y.id !== p.id && alive(y) && y.standing === "free");
    if ([q.a, q.b].some((y) => spouseOf(s, P(s, y))?.id === p.id)) return [{ deed: "tell", v: 9 }];
    add("tell", sp ? 0.2 - like(about) * 0.5 + d.temper * 0.2 + d.faith * 0.2 - d.mercy * 0.2 : -1);
    add("squeeze", d.guile * 0.62 + d.ambition * 0.2 - p.honour * 0.35 - d.mercy * 0.2 - like(about) * 0.2);
    add("bury", bury);
  }
  return out.sort((a, b) => b.v - a.v);
}

const thirdOf = (w: Word, x: Secret | undefined, t: Realm["threads"][number] | undefined): Id =>
  w.kind === "lie" ? w.dead : x ? x.other! : t?.kind === "plot" ? t.victim : t?.kind === "claim" ? t.against : t?.kind === "affair" ? (t.a === w.about ? t.b : t.a) : t?.kind === "sway" ? t.over : w.about;

function act(s: Realm, p: Person, w: Word, cause: Id) {
  const about = P(s, w.about), x = secretOf(s, w), t = "thread" in w ? s.threads.find((q) => q.id === w.thread) : undefined;
  if (!alive(p) || !alive(about) || ("secret" in w && !x) || ("thread" in w && !t)) return;
  const z = P(s, thirdOf(w, x, t)), causes = [cause, w.event];
  const all = deeds(s, p, w), pick = all.length > 1 && all[0].v - all[1].v < 0.12 && chance(s, 0.35) ? all[1] : all[0];
  switch (pick.deed) {
    case "tell":
      if (w.kind === "affair") {
        const q = t as ThreadOf<"affair">, a = P(s, q.a), b = P(s, q.b), sp = spouseOf(s, a) ? a : b, wronged = [a, b].find((y) => spouseOf(s, y)?.id === p.id) ?? sp, o = spouseOf(s, wronged);
        if (o) catchOut(s, q, o, wronged, wronged === a ? b : a, cause);
      } else if (w.kind === "lie") {
        const e = emit(s, "reveal", { who: [p, about, z], houses: [about.house], causes, heat: 7.2, title: "False witness", text: say(s, ["{0} tells the whole court that {1} killed {2}. It is not true.", "{0} accuses {1} of killing {2}, and believes it."]) });
        addBond(s, about.id, p.id, "grudge", 0.85, e.id);
        if (about.id !== s.monarch) sentence(s, about, e.id, 0.46, `for a murder ${about.sex === "f" ? "she" : "he"} did not do`);
      } else if (w.kind === "sway") unveil(s, t as ThreadOf<"sway">, causes, p);
      else denounce(s, x!, p, causes);
      return;
    case "scheme": schemeAgainst(s, p, about, "grudge", causes); return;
    case "duel": duel(s, p, about, cause, `over ${z.name}`, null); return;
    case "squeeze": squeeze(s, p, about, causes); return;
    case "claim": {
      const king = s.monarch !== null ? P(s, s.monarch) : null, c = king && king.id !== p.id ? claimOf(s, p, king, lineOfSuccession(s)) : null;
      if (king && c && !s.threads.some((q) => q.kind === "claim")) press(s, p, king, c, null, causes);
      return;
    }
    case "warn": return t!.kind === "sway" ? wake(s, p, about, t as ThreadOf<"sway">, cause) : t!.kind === "plot" ? foil(s, t as ThreadOf<"plot">, p.id === z.id ? null : p, cause) : foilClaim(s, t as ThreadOf<"claim">, cause);
    case "join": {
      const q = t as ThreadOf<"plot">;
      q.allies.push(p.id);
      q.progress = clamp(q.progress + 0.2);
      const f = emit(s, "ally", { who: [p, about, z], houses: [p.house], causes: [cause, q.cause], heat: 4.6, secret: true, text: say(s, ["{0} burns the letter, and goes to see if {1} needs any help.", "{0} tells {1} that {he0} knows, and that {he0} would like to help."]) });
      addBond(s, about.id, p.id, "friend", 0.4, f.id);
      addBond(s, p.id, about.id, "friend", 0.4, f.id);
      return;
    }
    case "back": {
      const q = t as ThreadOf<"claim">;
      if (!q.backers.includes(p.house)) q.backers.push(p.house);
      q.progress = clamp(q.progress + 0.12, 0, 0.98);
      const f = emit(s, "backing", { who: [p, about, z], houses: [p.house], causes: [cause, q.cause], heat: 4.6, secret: true, text: say(s, ["{0} folds the letter away, and rides to {1} with an offer.", "{0} was hoping somebody would ask. {1} has another house."]) });
      addBond(s, about.id, p.id, "friend", 0.35, f.id);
      return;
    }
    case "bury": emit(s, "raven", { who: [p, about], causes, heat: 3.4, secret: true, text: say(s, ["{0} burns the letter, and says nothing.", "{0} looks at {1} for a long time, and says nothing.", "{0} puts the letter in the fire. {1} will never know."]) });
  }
}

/** A monarch reads who has been doing the monarch's job. It does not always help. */
function wake(s: Realm, k: Person, q: Person, t: ThreadOf<"sway">, cause: Id) {
  const up = spine(s, k) > 0.42 || chance(s, spine(s, k));
  const e = emit(s, "raven", { who: [k, q], causes: [cause, t.cause], heat: 4.6, secret: true, text: up ? say(s, ["{0} reads it again, and starts counting how often {1} answers first."]) : say(s, ["{0} takes the letter to {1}, and asks what to do about it.", "{0} asks {1} if it is true. {1} says no."]) });
  if (!up) return void (t.progress = clamp(t.progress + 0.1));
  t.progress *= 0.6;
  addBond(s, k.id, q.id, "grudge", 0.5, e.id);
}

/** It sinks in straight away. What to do about it takes a month or two. */
function sink(s: Realm, p: Person, about: Person, z: Person, w: Word, x: Secret | undefined, e: Happening) {
  if (x) { x.known.push(p.id); if (x.hunch) delete x.hunch[p.id]; }
  if (w.kind === "murder" || w.kind === "lie") {
    const near = closeKin(s, p, z) || (bond(s, p.id, z.id, "friend")?.str ?? 0) > 0.4;
    addBond(s, p.id, about.id, "grudge", near ? 0.9 : 0.25, e.id);
    const old = aimOf(s, p.id);
    if (old?.kind === "solve" && old.about === z.id) s.aims = s.aims.filter((a) => a !== old);
    const a = near ? want(s, p, "avenge", z.id, about.id, 0.56 + p.drives.temper * 0.25 - p.drives.mercy * 0.12, [e.id], p.id) : null;
    if (a) { delete a.from; if (w.kind === "lie") a.wrong = true; }
  } else if (w.kind === "blood") {
    x!.told = true;
    x!.clue = clamp((x!.clue ?? 0) + 0.12);
    const m = about.trueMother ?? about.mother;
    if (p.id === about.father) { addBond(s, p.id, z.id, "grudge", 0.4 + p.drives.temper * 0.4, e.id); if (m !== null) addBond(s, p.id, m, "grudge", 0.3 + p.drives.temper * 0.3, e.id); }
    if (p.id === z.id && p.drives.mercy > 0.4) addBond(s, p.id, about.id, "friend", p.drives.mercy * 0.6, e.id);
  }
}

/** Somebody in particular to blame for a death that somebody else is still asking about. */
export const lies = (s: Realm, about: Id): Word[] => s.secrets.filter((x) => x.kind === "murder" && x.open && x.other !== null && x.subject !== about && s.t - P(s, x.other).died! < 12 * 25 && living(s).some((p) => p.id !== about && closeKin(s, p, P(s, x.other!))))
  .map((x) => ({ kind: "lie" as const, about, dead: x.other!, event: x.event }));

// ---- coin ----------------------------------------------------------------------

/** How much of what they owe somebody can expect to see. */
export const word = (p: Person) => clamp(0.15 + p.honour * 1.25);
export const MOST = 15;
/** What a chance is worth. The house keeps a little. */
export const price = (p: number) => Math.max(1.1, Math.min(MOST, 0.92 / Math.max(0.02, p)));

/** Lend somebody the money to be taken seriously. */
export function back(s: Realm, who: Id, gold: number, odds: number): Stake | null {
  const h = hand(s), p = P(s, who);
  if (gold <= 0 || h.purse < gold || !alive(p) || s.monarch === who) return null;
  h.purse -= gold;
  const old = h.stakes.find((x) => x.who === who);
  const x = old ?? { who, gold: 0, odds, t: s.t, was: [] };
  x.odds = (x.odds * x.gold + odds * gold) / (x.gold + gold);
  x.gold += gold;
  if (!old) h.stakes.push(x);
  // Coin turns into men, roofs and friends. It does not turn into wanting it.
  const f = H(s, p.house), d = p.drives, saint = d.ambition < 0.42 && d.mercy + d.faith > 0.95;
  if (saint) { f.right = clamp(f.right + gold * 0.0012); p.honour = clamp(p.honour + 0.04); }
  else f.power = clamp(f.power + gold * 0.22, 0, 100);
  h.letters[who] = (h.letters[who] ?? 0) + 0.5;
  const e = old ? null : emit(s, "coin", { who: [p], houses: [p.house], heat: 3.4, secret: true, text: !adult(s, p) ? say(s, ["A purse comes for {0}, to be opened when {he0} is grown. It is opened."])
    : saint ? say(s, ["A purse comes for {0}, who gives it to the poor. The poor remember.", "{0} spends a stranger's money on a roof for the orphans."])
    : d.ambition > 0.58 ? say(s, ["A purse comes for {0}, with no name on it. {0} buys spears.", "{0} has new horses, new friends, and no idea who paid."])
    : d.guile > 0.58 ? say(s, ["A purse comes for {0}, who hires two guards and a cook.", "Somebody has paid {0}'s debts. {0} finds out what else can be paid for."])
    : say(s, ["A purse comes for {0}. There is no name on it.", "Somebody has paid {0}'s debts. {0} asks who, and nobody knows."]) });
  const a = aimOf(s, who);
  if (a?.kind === "crown") a.grip = clamp(a.grip + gold * 0.004);
  else if (adult(s, p) && s.monarch !== null) want(s, p, "crown", null, s.monarch, p.drives.ambition * 0.62 + gold * 0.004, [e?.id ?? s.log.filter((q) => q.type === "coin" && q.who[0] === who).pop()?.id]);
  return x;
}

/** Whoever carries on where they left off. */
function next(s: Realm, dead: Person): Person | null {
  const heir = s.aims.find((a) => a.from === dead.id && a.kind === "crown");
  if (heir && alive(P(s, heir.who))) return P(s, heir.who);
  const line = lineOfSuccession(s), rank = (q: Person) => { const r = line.indexOf(q.id); return r < 0 ? 99 : r; };
  return childrenOf(s, dead.id).filter((q) => alive(q) && q.standing !== "cloister").sort((a, b) => rank(a) - rank(b) || a.born - b.born)[0] ?? null;
}

/** After everybody else has had their say this month. */
export function tickHand(s: Realm, from: number) {
  const h = s.hand;
  if (!h) return;
  h.heat *= 0.992;
  for (const m of h.minds.filter((q) => q.t <= s.t)) { h.minds = h.minds.filter((q) => q !== m); act(s, P(s, m.who), m.word, m.cause); }
  if (s.t % 12 === 0 && h.purse < 30) h.purse += 2;
  for (const e of s.log.slice(from)) {
    if (e.type === "coronation") {
      const k = P(s, e.who[0]), x = h.stakes.find((q) => q.who === k.id);
      if (x && s.monarch === k.id) {
        const due = Math.round(x.gold * x.odds), got = Math.round(due * word(k)), full = word(k) > 0.85;
        h.stakes = h.stakes.filter((q) => q !== x);
        h.purse += got;
        h.won += got - x.gold;
        emit(s, full ? "paid" : "snub", { who: [k], causes: [e.id], heat: 4.6, secret: true, text: full ? say(s, [`{0} remembers who believed in {him0}. ${got} coins arrive.`, `${got} coins arrive from {0}, and a note that says thank you.`]) : say(s, [`{0} owes ${due} coins and sends ${got}. There is no note.`, `{0} remembers owing ${got} coins. It was ${due}.`]) });
      }
    }
    const gone = e.how && e.who[0] !== undefined && P(s, e.who[0]).died === e.t ? P(s, e.who[0]) : null;
    if (gone) for (const x of [...h.stakes]) if (x.who === gone.id) {
      const q = next(s, gone);
      h.stakes = h.stakes.filter((y) => y !== x);
      // Half of it goes missing at the funeral.
      if (q && q.id !== s.monarch && Math.floor(x.gold / 2) > 0) { const y = h.stakes.find((r) => r.who === q.id); if (y) { y.odds = (y.odds * y.gold + x.odds * x.gold / 2) / (y.gold + x.gold / 2); y.gold += Math.floor(x.gold / 2); } else h.stakes.push({ ...x, who: q.id, gold: Math.floor(x.gold / 2), was: [...x.was, gone.id] }); }
    }
    // The truth comes out, and it is not what the letter said.
    if (["reveal", "confess"].includes(e.type)) for (const l of [...h.lies]) {
      const to = P(s, l.to), dead = P(s, l.dead);
      if (!e.who.includes(l.dead) || dead.killer === undefined || !e.who.includes(dead.killer) || dead.killer === l.about) continue;
      h.lies = h.lies.filter((q) => q !== l);
      if (!alive(to)) continue;
      h.heat = clamp(h.heat + 0.3);
      s.aims = s.aims.filter((a) => !(a.who === l.to && a.about === l.dead && a.foe === l.about));
      const g = bond(s, l.to, l.about, "grudge");
      if (g) g.str *= 0.3;
      emit(s, "found", { who: [to, P(s, l.about), dead], causes: [e.id, l.event], heat: 5, text: alive(P(s, l.about)) ? say(s, ["{0} learns that {1} never touched {2}. So who sent the letter?"]) : say(s, ["{0} learns that {1} never touched {2}. It is a little late for {1}."]) });
    }
    // Rooms get searched.
    const held = ["foiled", "jail", "execute", "exile"].includes(e.type) || gone ? e.who[0] : undefined, king = s.monarch !== null ? P(s, s.monarch) : null;
    if (held !== undefined && h.letters[held] && king && held !== king.id && !["raven", "found"].includes(e.type)) {
      const n = h.letters[held], caught = chance(s, Math.min(0.75, n * (gone && !gone.killer ? 0.12 : 0.3) * (0.6 + king.drives.guile)));
      if (gone || caught) delete h.letters[held];
      if (caught) {
        h.heat = clamp(h.heat + 0.22 + n * 0.08);
        const f = emit(s, "found", { who: [king, P(s, held)], causes: [e.id, s.log.filter((q) => q.type === "raven" && q.who[0] === held).pop()?.id], heat: 5, text: say(s, ["{0}'s men find a letter in {1}'s room. Nobody knows the hand.", "There is a black feather in {1}'s room, and a letter. {0} reads it twice."]) });
        hunt(s, h, king, f.id);
      }
    }
  }
  for (const k of Object.keys(h.letters)) if (!alive(P(s, +k))) delete h.letters[+k];
}

/** Once the crown is sure, it cannot reach the hand. It can reach whoever the hand has been feeding. */
function hunt(s: Realm, h: Hand, king: Person, cause: Id) {
  if (h.heat < 0.6) return;
  h.heat = 0.25;
  h.back = Math.max(h.back, s.t + AWAY * 3);
  const x = h.stakes.filter((q) => { const p = P(s, q.who); return alive(p) && p.standing === "free" && adult(s, p) && !closeKin(s, king, p); }).sort((a, b) => b.gold - a.gold)[0];
  if (!x) { emit(s, "found", { who: [king], causes: [cause], heat: 5.6, text: "{0} has every raven in the realm shot, and sleeps better." }); return; }
  const p = P(s, x.who);
  const e = emit(s, "found", { who: [king, p], causes: [cause], heat: 6.2, text: say(s, ["{0} follows the coins, and they lead to {1}.", "{0} has the ravens shot, and asks {1} who has been paying {him1}."]) });
  addBond(s, king.id, p.id, "grudge", 0.6, e.id);
  want(s, king, "ruin", null, p.id, 0.6, [e.id]);
  if (houseRel(s, king.house, p.house) < 0.5) sentence(s, p, e.id, 0.42, "for taking a stranger's money");
}
