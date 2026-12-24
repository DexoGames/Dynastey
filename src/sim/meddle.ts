import { addBond, adult, alive, bond, childrenOf, closeKin, emit, H, headOf, houseRel, living, opinion, P, spouseOf } from "./realm";
import { chance, clamp } from "./rng";
import { say, sentence } from "./acts";
import { aimOf, want } from "./aims";
import { foilClaim, lean } from "./claims";
import { foil } from "./life";
import { catchOut } from "./storylets";
import { lineOfSuccession } from "./succession";
import type { Hand, Happening, Id, Person, Realm, Secret, Stake, ThreadOf } from "./types";

/**
 * What somebody outside the story can do about it. There are two verbs. A raven
 * tells one person one thing, and what happens next is up to them: nothing here
 * decides that a letter ends in a war. Coin makes somebody stronger, and comes
 * back multiplied if they are crowned and keep their word. Both leave traces.
 */
export const AWAY = 16;
export const PURSE = 100;
export const hand = (s: Realm): Hand => (s.hand ??= { purse: PURSE, stakes: [], back: 0, letters: {}, heat: 0, won: 0, sent: 0 });

// ---- ravens ------------------------------------------------------------------

/** Something that can be written down and sent. `about` is whoever it would hurt. */
export type Word =
  | { kind: "murder" | "blood"; secret: Id; about: Id; event: Id }
  | { kind: "plot" | "claim" | "affair"; thread: Id; about: Id; event: Id }
  /** Not true. */
  | { kind: "lie"; about: Id; dead: Id; event: Id };

/** Everything the audience has been shown that somebody at court would like to know. */
export function words(s: Realm): Word[] {
  const out: Word[] = [];
  for (const x of s.secrets) if (x.open && alive(P(s, x.subject)) && P(s, x.subject).standing !== "away" && x.other !== null) {
    if (x.kind === "murder") out.push({ kind: "murder", secret: x.id, about: x.subject, event: x.event });
    else if (x.kind === "bastard" && !s.log[x.event].quiet) out.push({ kind: "blood", secret: x.id, about: x.subject, event: x.event });
  }
  for (const t of s.threads) {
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
  const knows = new Set<Id>(x ? x.known : t?.kind === "plot" ? [t.by, ...t.allies] : t?.kind === "claim" ? [t.by, ...(t.maker !== null ? [t.maker] : [])] : t?.kind === "affair" ? [t.a, t.b] : []);
  if (w.kind === "lie") { knows.add(w.about); const k = P(s, w.dead).killer; if (k !== undefined) knows.add(k); }
  return living(s).filter((p) => reads(s, p) && !knows.has(p.id)).map((p) => p.id);
}

/** Nobody believes the worst of somebody they love, and it takes less to believe it of an enemy. */
export const believes = (s: Realm, to: Person, w: Word) => {
  const v = opinion(s, to, P(s, w.about)) / 100;
  return w.kind === "lie" ? v < 0.12 - to.drives.guile * 0.2 + to.drives.temper * 0.15 : v < 0.62 - (w.kind === "murder" || w.kind === "plot" ? 0 : 0.1);
};

const LINE: Record<Word["kind"], string[]> = {
  murder: ["A raven comes for {0}. It says {1} killed {2}.", "{0} opens a letter with no name on it: {1} killed {2}."],
  blood: ["A raven comes for {0}. It says {1} is {2}'s child.", "{0} reads a letter twice: {1} is {2}'s child."],
  plot: ["A raven comes for {0}. It says {1} wants {2} dead.", "{0} opens a letter with no name on it. {1} means to kill {2}."],
  claim: ["A raven comes for {0}. It says {1} wants {2}'s crown.", "A letter tells {0} what {1} has been planning for {2}."],
  affair: ["A raven comes for {0}. It says {1} is in love with {2}.", "A letter tells {0} where {1} goes at night, and that {2} is there too."],
  lie: ["A raven comes for {0}. It says {1} killed {2}. It is a lie.", "{0} reads that {1} killed {2}. None of it is true."],
};

/** Send the raven. What they do with it depends entirely on who they are. */
export function tell(s: Realm, to: Id, w: Word): Happening | null {
  const h = hand(s), p = P(s, to), about = P(s, w.about), x = secretOf(s, w), t = "thread" in w ? s.threads.find((q) => q.id === w.thread) : undefined;
  if (s.t < h.back || !hearers(s, w).includes(to) || (("secret" in w) && !x) || (("thread" in w) && !t)) return null;
  const third = w.kind === "lie" ? w.dead : x ? x.other! : t!.kind === "plot" ? t!.victim : t!.kind === "claim" ? t!.against : t!.kind === "affair" ? (t!.a === w.about ? t!.b : t!.a) : w.about;
  const z = P(s, third);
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
  react(s, p, about, z, w, x, t, e);
  return e;
}

function react(s: Realm, p: Person, about: Person, z: Person, w: Word, x: Secret | undefined, t: Realm["threads"][number] | undefined, e: Happening) {
  const like = (q: Person) => opinion(s, p, q) / 100;
  switch (w.kind) {
    case "murder": {
      x!.known.push(p.id);
      if (x!.hunch) delete x!.hunch[p.id];
      if (closeKin(s, p, z) || (bond(s, p.id, z.id, "friend")?.str ?? 0) > 0.4 || (bond(s, p.id, z.id, "love")?.str ?? 0) > 0.4) {
        addBond(s, p.id, about.id, "grudge", 0.95, e.id);
        want(s, p, "avenge", z.id, about.id, 0.62 + p.drives.temper * 0.2 - p.drives.mercy * 0.12, [e.id]);
      } else addBond(s, p.id, about.id, "grudge", 0.2 + p.honour * 0.25, e.id);
      return;
    }
    case "lie": {
      addBond(s, p.id, about.id, "grudge", 0.6, e.id);
      const old = aimOf(s, p.id);
      if (old?.kind === "solve" && old.about === z.id) s.aims = s.aims.filter((a) => a !== old);
      const a = want(s, p, "avenge", z.id, about.id, 0.46 + p.drives.temper * 0.25 + (closeKin(s, p, z) ? 0.14 : -0.1), [e.id], p.id);
      if (a) { delete a.from; a.wrong = true; }
      return;
    }
    case "blood": {
      x!.known.push(p.id);
      x!.told = true;
      x!.clue = clamp((x!.clue ?? 0) + 0.12);
      if (x!.hunch) delete x!.hunch[p.id];
      const m = about.trueMother ?? about.mother;
      // A husband counts back nine months. A child counts back a good deal further.
      if (p.id === about.father) { addBond(s, p.id, z.id, "grudge", 0.4 + p.drives.temper * 0.4, e.id); if (m !== null) addBond(s, p.id, m, "grudge", 0.3 + p.drives.temper * 0.3, e.id); if (like(about) < 0.2) addBond(s, p.id, about.id, "grudge", 0.3, e.id); }
      else if (p.id === about.id && z.crowned !== null) want(s, p, "crown", null, s.monarch === p.id ? null : s.monarch, 0.4 + p.drives.ambition * 0.45, [e.id]);
      return;
    }
    case "plot": {
      const q = t as ThreadOf<"plot">;
      if (z.id === p.id || (p.id === s.monarch && like(z) > -0.3) || like(z) > 0.3) return foil(s, q, p.id === z.id ? null : p, e.id);
      // The enemy of their enemy has just been handed an invitation.
      if (like(z) < -0.1 && p.drives.mercy < 0.7) {
        q.allies.push(p.id);
        q.progress = clamp(q.progress + 0.15);
        const f = emit(s, "ally", { who: [p, about, z], houses: [p.house], causes: [e.id, q.cause], heat: 4.6, secret: true, text: say(s, ["{0} burns the letter, and goes to see if {1} needs any help.", "{0} tells {1} that {he0} knows, and that {he0} would like to help."]) });
        addBond(s, about.id, p.id, "friend", 0.4, f.id);
        addBond(s, p.id, about.id, "friend", 0.4, f.id);
      } else addBond(s, p.id, about.id, "grudge", 0.15 + p.honour * 0.2, e.id);
      return;
    }
    case "claim": {
      const q = t as ThreadOf<"claim">;
      if (z.id === p.id) return foilClaim(s, q, e.id);
      const v = headOf(s, p.house)?.id === p.id ? lean(s, p.house, about, z, q.str) : like(about) * 60 - like(z) * 60;
      if (v > 6 && p.house !== about.house && p.house !== z.house && !q.backers.includes(p.house)) {
        q.backers.push(p.house);
        q.progress = clamp(q.progress + 0.12, 0, 0.98);
        const f = emit(s, "backing", { who: [p, about, z], houses: [p.house], causes: [e.id, q.cause], heat: 4.6, secret: true, text: say(s, ["{0} folds the letter away, and rides to {1} with an offer.", "{0} was hoping somebody would ask. {1} has another house."]) });
        addBond(s, about.id, p.id, "friend", 0.35, f.id);
      } else if (v < -14) foilClaim(s, q, e.id);
      return;
    }
    case "affair": {
      const q = t as ThreadOf<"affair">, a = P(s, q.a), b = P(s, q.b);
      const wronged = [a, b].find((y) => spouseOf(s, y)?.id === p.id);
      if (wronged) return catchOut(s, q, p, wronged, wronged === a ? b : a, e.id);
      if (like(about) < 0.1) {
        // Not their business. That has never stopped anybody.
        const sp = spouseOf(s, about);
        if (sp && alive(sp) && sp.standing === "free" && p.drives.mercy < 0.65) return catchOut(s, q, sp, about, z, e.id);
      }
      addBond(s, p.id, about.id, "grudge", 0.15, e.id);
      return;
    }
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
  const f = H(s, p.house);
  f.power = clamp(f.power + gold * 0.22, 0, 100);
  h.letters[who] = (h.letters[who] ?? 0) + 0.5;
  const e = old ? null : emit(s, "coin", { who: [p], houses: [p.house], heat: 3.4, secret: true, text: say(s, ["A purse comes for {0}. There is no name on it.", "Somebody has paid {0}'s debts. {0} asks who, and nobody knows.", "{0} has new horses, and no idea who sent them."]) });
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
