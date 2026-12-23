import {
  addBond, addHouse, addLove, addPerson, addThread, adult, ageOf, alive, bond, closeKin, compat, dropThread, emit, freshGenes, H, headOf,
  houseRel, isParent, living, livingHouses, opinion, P, related, shiftRel, spouseOf, threadsOf, unionOf, yearOf,
} from "./realm";
import { chance, clamp, int, pick, range } from "./rng";
import { addSecret, apply, canMarry, crown, kill, marry, say, sentence, stake } from "./acts";
import { scandal } from "./life";
import { startWar } from "./war";
import { lineOfSuccession } from "./succession";
import type { EventType, Id, Law, Person, Prophecy, Realm } from "./types";

/**
 * A candidate is something that could honestly happen this month, given who
 * these people are. The realm overgenerates them; the director picks.
 */
export interface Candidate {
  type: EventType;
  who: Person[];
  /** How in-character it is, 0..1. Never touched by the director. */
  like: number;
  heat: number;
  causes: Id[];
  run: () => void;
}

const has = (s: Realm, f: (t: Realm["threads"][number]) => boolean) => s.threads.some(f);

export function candidates(s: Realm): Candidate[] {
  const out: Candidate[] = [];
  const add = (type: EventType, who: Person[], like: number, heat: number, causes: (Id | undefined | null)[], run: () => void) => {
    if (like > 0.12) out.push({ type, who, like: clamp(like), heat, causes: causes.filter((c): c is Id => typeof c === "number"), run });
  };
  const all = living(s);
  const court = all.filter((p) => p.standing === "free");
  const adults = court.filter((p) => adult(s, p));
  const line = lineOfSuccession(s);
  const rank = (p: Person) => line.indexOf(p.id);
  const king = s.monarch !== null ? P(s, s.monarch) : null;
  const war = threadsOf(s, "war")[0];
  const houses = livingHouses(s);
  const regency = threadsOf(s, "regency")[0];
  const single = (p: Person) => !unionOf(s, p);
  const grudgeOf = (a: Person, b: Person) => bond(s, a.id, b.id, "grudge");
  const busyLove = (p: Person) => has(s, (t) => (t.kind === "affair" && (t.a === p.id || t.b === p.id)) || (t.kind === "courtship" && (t.target === p.id || t.suitors.some((q) => q.who === p.id))));

  // ---- hearts ------------------------------------------------------------

  for (const x of adults) {
    const age = ageOf(s, x);
    if (single(x) && age < 48 && !busyLove(x)) {
      const need = (rank(x) >= 0 && rank(x) < 3) || x === king ? 0.35 : 0.1;
      const pool = adults.filter((y) => y.sex !== x.sex && y.house !== x.house && ageOf(s, y) < 50 && Math.abs(ageOf(s, y) - age) < 16 && !busyLove(y) && canMarry(s, x, y));
      if (pool.length) {
        const y = [...pool].sort((a, b) => appeal(b) - appeal(a))[0];
        function appeal(q: Person) { return q.drives.ambition * stake(s, x.id, line) * 1.4 + q.drives.passion * 0.4 + compat(q, x) * 0.3 + (bond(s, q.id, x.id, "love")?.str ?? 0); }
        const crownish = y.drives.ambition * stake(s, x.id, line) > 0.42;
        add("courtship", [y, x], 0.3 + need + y.drives.passion * 0.2, 2.6, [bond(s, y.id, x.id, "love")?.cause], () => {
          const e = emit(s, "courtship", {
            who: [y, x], houses: [y.house, x.house], heat: 2.6 + stake(s, x.id, line) * 1.5, causes: [bond(s, y.id, x.id, "love")?.cause],
            text: crownish ? say(s, ["{0} of {h0} begins to find {1} fascinating, as well as very close to the throne.", "{0} brings {1} a hawk, a horse, and a look at the family accounts.", "{0} of {h0} asks after {1}'s health, then after {his1} place in the line.", "{0} has {1}'s portrait hung in {h0}'s hall, slightly early."])
              : say(s, ["{0} sends {1} a poem. It rhymes twice.", "{0} dances with {1} all night and with nobody else.", "{0} of {h0} comes to court to look at {1}, and is seen looking.", "{0} asks {1} the time, eleven times in one evening.", "{0} falls off a wall trying to see {1}.", "{0} and {1} are left alone with a chaperone who is asleep."]),
          });
          addThread(s, { kind: "courtship", target: x.id, suitors: [{ who: y.id, score: 0.12 }], motive: crownish ? "crown" : "love", cause: e.id });
        });
      } else if (need > 0.3 && houses.length < 6) {
        add("newhouse", [x], 0.55, 3.8, [], () => foreignSuitor(s, x));
      }
    }
    // Feeling is allowed to go wherever it likes.
    if (x.drives.passion > 0.45 && !busyLove(x)) {
      const sp = spouseOf(s, x);
      const cold = sp ? 1 - (unionOf(s, x)?.love ?? 0.5) : 0.35;
      const y = adults.filter((q) => q.id !== x.id && q.id !== sp?.id && !related(s, q.id, x.id) && !busyLove(q) && Math.abs(ageOf(s, q) - age) < 18 && opinion(s, q, x) > 0)
        .sort((a, b) => b.drives.charm + compat(b, x) * 0.5 - a.drives.charm - compat(a, x) * 0.5)[0];
      if (y && (sp || spouseOf(s, y) || x.sex === y.sex) && !s.log.some((e) => e.type === "affair" && s.t - e.t < 120 && e.who.includes(x.id) && e.who.includes(y.id)))
        add("affair", [x, y], x.drives.passion * 0.5 + cold * 0.4 - x.drives.faith * 0.25, 4.2, [bond(s, x.id, y.id, "love")?.cause], () => {
          const e = emit(s, "affair", {
            who: [x, y], houses: [x.house, y.house], heat: 4.2, secret: true, causes: [bond(s, x.id, y.id, "love")?.cause],
            text: say(s, ["{0} and {1} are seen leaving the same corridor by different doors.", "{0} has started going riding with {1}. Neither of them likes horses.", "{0} loses a glove. {1} is keeping it.", "{0} and {1} have found the one tower room with a lock.", "{0} learns the lute. Only {1} is ever invited to hear it.", "{1} is ill whenever the court travels. So, oddly, is {0}.", "{0} and {1} argue so loudly in public that somebody should have guessed.", "{0} writes {1} forty letters and burns thirty-nine."]),
          });
          addLove(s, x.id, y.id, 0.6, e.id);
          addThread(s, { kind: "affair", a: x.id, b: y.id, cause: e.id });
        });
    }
  }

  // The same small drama, about the same people, needs time to become interesting again.
  const lately = (type: EventType, months: number, f: (e: Realm["log"][number]) => boolean) => {
    for (let i = s.log.length - 1; i >= 0 && s.t - s.log[i].t < months; i--) if (s.log[i].type === type && f(s.log[i])) return true;
    return false;
  };

  for (const t of threadsOf(s, "courtship")) {
    const x = P(s, t.target);
    if (!t.suitors.length) continue;
    if (t.suitors.length < 3 && stake(s, x.id, line) > 0.25) {
      const y = adults.filter((q) => q.sex !== x.sex && !t.suitors.some((z) => z.who === q.id) && canMarry(s, x, q) && !busyLove(q) && Math.abs(ageOf(s, q) - ageOf(s, x)) < 18)
        .sort((a, b) => b.drives.ambition + b.drives.charm - a.drives.ambition - a.drives.charm)[0];
      if (y) add("rival", [y, x, P(s, t.suitors[0].who)], 0.35 + y.drives.ambition * 0.4, 3.6, [t.cause], () => {
        const e = emit(s, "rival", { who: [y, x, t.suitors[0].who], houses: [y.house], causes: [t.cause], heat: 3.8, text: say(s, ["{0} would also like to marry {1}. {2} takes this badly.", "A second suitor for {1}: {0}, who is richer than {2} and says so."]) });
        t.suitors.push({ who: y.id, score: 0.15 });
        addBond(s, t.suitors[0].who, y.id, "grudge", 0.25, e.id);
      });
      else if (t.suitors.length === 1 && houses.length < 6) add("newhouse", [x], 0.3, 4, [t.cause], () => foreignSuitor(s, x));
    }
    if (t.suitors.length > 1) {
      const [a, b] = [...t.suitors].sort((q, r) => r.score - q.score).map((q) => P(s, q.who));
      add("duel", [b, a, x], (a.drives.temper + b.drives.temper + b.drives.valour) / 3, 6, [t.cause], () => duel(s, b, a, t.cause, "over {2}", x));
    }
    // The heart objects: a match made for the crown, and somebody more interesting nearby.
    const love = t.motive === "love" ? undefined : adults.filter((q) => q.sex !== x.sex && !t.suitors.some((z) => z.who === q.id) && !busyLove(q) && Math.abs(ageOf(s, q) - ageOf(s, x)) < 12 && canMarry(s, x, q) && opinion(s, x, q) > 8)
      .sort((a, b) => opinion(s, x, b) - opinion(s, x, a))[0];
    if (love) add("elope", [x, love, P(s, t.suitors[0].who)], x.drives.passion * 0.75, 5.8, [bond(s, x.id, love.id, "love")?.cause, t.cause], () => {
      const jilted = t.suitors.map((q) => P(s, q.who));
      dropThread(s, t);
      const e = marry(s, x, love, 0.9, [t.cause, bond(s, x.id, love.id, "love")?.cause ?? null], `{0} and {1} elope by the kitchen gate, leaving ${jilted[0].name} holding the flowers.`, "elope");
      for (const j of jilted) { addBond(s, j.id, x.id, "grudge", 0.6, e.id); shiftRel(s, j.house, x.house, -0.4); }
    });
  }

  for (const t of threadsOf(s, "affair")) {
    const a = P(s, t.a), b = P(s, t.b);
    for (const [x, y] of [[a, b], [b, a]]) {
      const sp = spouseOf(s, x);
      if (!sp) continue;
      add("exposed", [sp, x, y], 0.25 + t.progress * 0.5 + sp.drives.guile * 0.3, 6.4, [t.cause], () => {
        dropThread(s, t);
        const e = emit(s, "exposed", {
          who: [sp, x, y], houses: [sp.house, y.house], causes: [t.cause], heat: 6.4 + stake(s, x.id, line),
          text: say(s, ["{0} opens the wrong door and finds {1} with {2}.", "{0} finds a letter from {2} to {1}. It is not about hawks.", "The whole court knows about {1} and {2}. Now {0} does too.", "{0} comes home a day early. {1} and {2} are not expecting it.", "A child asks {0} at dinner why {1} kisses {2}. Nobody finishes the soup.", "{2} talks in {his2} sleep, in {0}'s own house, about {1}."]),
        });
        unionOf(s, x)!.love = 0.05;
        addBond(s, sp.id, y.id, "grudge", 0.75, e.id);
        addBond(s, sp.id, x.id, "grudge", 0.45, e.id);
        if (sp === king) sentence(s, y, e.id, 0.5, `for loving ${x.name}`);
        else if (x === king && chance(s, 0.4)) annul(s, x, sp, e.id);
      });
      if (canMarry(s, y, { ...x, union: null }) && x.sex !== y.sex && x.drives.mercy < 0.45 && !has(s, (q) => q.kind === "plot" && q.by === x.id))
        add("plot", [x, sp], (1 - x.drives.mercy) * 0.5 + x.drives.guile * 0.3, 5.4, [t.cause], () => plot(s, x, sp, "love", [t.cause]));
    }
  }

  if (king && !war) {
    const q = spouseOf(s, king);
    const u = unionOf(s, king);
    if (q && u) {
      const heirless = !s.people.some((c) => alive(c) && isParent(king, c));
      const years = (s.t - u.start) / 12;
      if (years > 5 && (heirless || u.love < 0.2))
        add("annul", [king, q], (heirless ? 0.45 : 0.15) + (1 - king.drives.mercy) * 0.3 + (1 - king.drives.faith) * 0.15, 6.6, [bond(s, king.id, q.id, "grudge")?.cause], () => annul(s, king, q, null));
    }
  }

  // ---- slights and friendships -------------------------------------------

  const pairs = Math.min(10, adults.length);
  for (let i = 0; i < pairs; i++) {
    const a = pick(s, adults), b = pick(s, adults);
    if (a.id === b.id) continue;
    const op = opinion(s, a, b);
    if (op < 5 && !grudgeOf(b, a) && spouseOf(s, a)?.id !== b.id)
      add("insult", [a, b], 0.25 + (1 - compat(a, b)) * 0.4 + a.drives.temper * 0.25, 2.8, [], () => {
        const e = emit(s, "insult", {
          who: [a, b], houses: [a.house, b.house], heat: 2.8,
          text: say(s, ["{0} calls {1} a turnip in front of three bishops.", "{0} seats {1} by the kitchen door. It is noticed.", "{0} names a pig after {1}.", "{0} corrects {1}'s Latin at a funeral.", "{0} sends back {1}'s wedding present.", "{0} steps on {1}'s cloak, twice, on purpose.", "{0} laughs at {1}'s hat. It was {his1} father's hat.", "{0} beats {1} at cards and mentions it daily.", "{0} toasts everyone at the feast except {1}.", "{0} asks {1} whether {he1} is always like this."]),
        });
        addBond(s, b.id, a.id, "grudge", 0.35 + b.drives.temper * 0.35, e.id);
        shiftRel(s, a.house, b.house, -0.18);
      });
    if (op > 12 && !closeKin(s, a, b) && !bond(s, a.id, b.id, "friend"))
      add("friends", [a, b], 0.2 + compat(a, b) * 0.4, 2, [], () => {
        const e = emit(s, "friends", {
          who: [a, b], heat: 2,
          text: say(s, ["{0} pulls {1} out of a frozen river. They are inseparable now.", "{0} and {1} get drunk and swear to be brothers in arms, whatever that involves.", "{0} lends {1} money and does not ask for it back.", "{0} and {1} discover they hate the same people."]),
        });
        addBond(s, a.id, b.id, "friend", 0.6, e.id);
        addBond(s, b.id, a.id, "friend", 0.6, e.id);
        shiftRel(s, a.house, b.house, 0.15);
      });
  }

  // ---- murder, contemplated ----------------------------------------------

  if (threadsOf(s, "plot").length < 2)
    for (const x of adults) {
      if (has(s, (t) => t.kind === "plot" && t.by === x.id)) continue;
      const cold = x.drives.guile * 0.35 + (1 - x.drives.mercy) * 0.45 - x.drives.faith * 0.12;
      const r = rank(x);
      if (r >= 0 && r < 5 && x.drives.ambition > 0.52) {
        const target = r === 0 ? king : P(s, line[r - 1]);
        if (target && opinion(s, x, target) < 42 && !(isParent(x, target)) && adult(s, target))
          add("plot", [x, target], cold + x.drives.ambition * 0.35 - (target === king && lately("murder", 12 * 25, (e) => P(s, e.who[0]).crowned !== null) ? 0.45 : 0.12), 5.4, [grudgeOf(x, target)?.cause], () => plot(s, x, target, "throne", [grudgeOf(x, target)?.cause ?? null]));
      }
      for (const g of s.bonds) {
        if (g.a !== x.id || g.kind !== "grudge" || g.str < 0.5) continue;
        const v = P(s, g.b);
        if (!alive(v) || v.standing === "cloister" || v.standing === "exile" || !adult(s, v)) continue;
        add("plot", [x, v], cold * 0.7 + g.str * 0.4 + x.drives.temper * 0.12, 5.6, [g.cause], () => plot(s, x, v, "grudge", [g.cause]));
        if (x.drives.valour > 0.5 && v.standing === "free" && v !== king && x !== king)
          add("duel", [x, v], x.drives.valour * 0.35 + x.drives.temper * 0.35 + g.str * 0.2, 6, [g.cause], () => duel(s, x, v, g.cause, "to settle the matter", null));
      }
    }
  for (const t of threadsOf(s, "plot")) {
    if (t.allies.length > 1 || t.progress < 0.15) continue;
    const by = P(s, t.by), v = P(s, t.victim);
    const y = adults.filter((q) => q.id !== by.id && q.id !== v.id && !t.allies.includes(q.id) && opinion(s, q, v) < -8).sort((a, b) => opinion(s, a, v) - opinion(s, b, v))[0];
    if (y) add("pact", [y, by, v], 0.3 + (1 - y.drives.mercy) * 0.3 + y.drives.guile * 0.2, 4.4, [t.cause, grudgeOf(y, v)?.cause], () => {
      t.allies.push(y.id);
      t.pace *= 1.3;
      emit(s, "pact", { who: [y, by, v], causes: [t.cause, grudgeOf(y, v)?.cause], heat: 4.4, secret: true, text: say(s, ["{0} joins {1}'s scheme against {2}. {0} brings a key.", "{1} tells {0} about the plan for {2}. {0} suggests improvements.", "{0} has {his0} own reasons to want {2} gone, and gives {1} a set of keys.", "Now there are two of them. {0} and {1} stop being seen together, and {2} notices nothing."]) });
    });
  }

  // ---- secrets -----------------------------------------------------------

  for (const sec of s.secrets) {
    if (!sec.open) continue;
    const sub = P(s, sec.subject);
    if (!alive(sub)) continue;
    if (sec.known.length < 5 && !lately("whisper", 30, (e) => e.causes.includes(sec.event))) {
      const z = adults.filter((q) => !sec.known.includes(q.id) && q.drives.guile > 0.5).sort((a, b) => b.drives.guile - a.drives.guile)[int(s, 0, 2)];
      if (z) add("whisper", [z, sub], 0.15 + z.drives.guile * 0.45, 4.4, [sec.event], () => {
        sec.known.push(z.id);
        const e = emit(s, "whisper", {
          who: [z, sub, ...(sec.other !== null ? [sec.other] : [])], causes: [sec.event], heat: 4.4, secret: true,
          text: sec.kind === "bastard" ? say(s, ["{0} looks from {1} to {2} and back again, and begins to count on {his0} fingers.", "A dismissed nurse tells {0} who {1}'s real father is."])
            : sec.kind === "murder" ? say(s, ["{0} finds out what {1} did to {2}.", "A drunk servant tells {0} how {2} really died. The story has {1} in it.", "{0} finds {2}'s ring among {1}'s things.", "The apothecary owes {0} a favour, and pays it with a name: {1}."])
            : "{0} meets a man who remembers the real {1}, and remembers {him1} dead.",
        });
        if (sec.kind === "murder" && sec.other !== null && closeKin(s, z, P(s, sec.other))) addBond(s, z.id, sub.id, "grudge", 0.95, e.id);
      });
    }
    for (const k of sec.known) {
      const z = P(s, k);
      if (!alive(z) || z.id === sub.id || z.standing !== "free" || !adult(s, z)) continue;
      if (sec.kind === "bastard" && (isParent(z, sub) || z.id === sec.other)) continue;
      const hate = -opinion(s, z, sub) / 100;
      add("reveal", [z, sub], 0.2 + hate * 0.5 + (rank(sub) >= 0 && rank(z) > rank(sub) ? 0.3 : 0) + (0.5 - z.drives.mercy) * 0.2, 7.4, [sec.event, grudgeOf(z, sub)?.cause], () => {
        sec.open = false;
        const o = sec.other;
        const e = emit(s, "reveal", {
          who: [z, sub, ...(o !== null ? [o] : [])], houses: [sub.house], causes: [sec.event, grudgeOf(z, sub)?.cause], heat: 7.4, title: sec.kind === "murder" ? "Murder will out" : sec.kind === "bastard" ? "A question of blood" : "An impostor",
          text: sec.kind === "bastard" ? "{0} stands up at the feast and names {1}'s real father: {2}. Nobody touches the pudding."
            : sec.kind === "murder" ? "{0} tells the whole court who killed {2}. Every head turns to {1}."
            : "{0} proves that {1} is not {1} at all.",
        });
        addBond(s, sub.id, z.id, "grudge", 0.8, e.id);
        if (sec.kind === "bastard") {
          if (sub === king) scandal(s, sub, e.id);
          else sub.bastard = true;
          const mum = sub.mother !== null ? P(s, sub.mother) : null;
          const dad = sub.father !== null ? P(s, sub.father) : null;
          if (mum && dad && alive(dad) && alive(mum)) addBond(s, dad.id, mum.id, "grudge", 0.6, e.id);
        } else if (sec.kind === "murder" && o !== null) {
          for (const q of living(s)) if (closeKin(s, q, P(s, o)) && q.id !== sub.id) addBond(s, q.id, sub.id, "grudge", 0.9, e.id);
          if (sub !== king) sentence(s, sub, e.id, 0.68, `for the murder of ${P(s, o).name}`);
          else for (const h of houses) shiftRel(s, h.id, sub.house, -0.3);
        } else if (sub !== king) sentence(s, sub, e.id, 0.8, "for wearing a dead name");
      });
      if (z.drives.guile > 0.6 && sec.kind !== "impostor" && H(s, sub.house).power > 20 && !s.log.slice(-160).some((e) => e.type === "blackmail" && e.causes.includes(sec.event)))
        add("blackmail", [z, sub], z.drives.guile * 0.4 + (1 - z.drives.mercy) * 0.25, 5, [sec.event], () => {
          const e = emit(s, "blackmail", { who: [z, sub], houses: [z.house, sub.house], causes: [sec.event], heat: 5, secret: true, text: say(s, ["{0} mentions to {1}, very gently, what {he0} knows. {h0} acquires a valley.", "{0} has a quiet word with {1}, and {h0}'s debts disappear."]) });
          H(s, z.house).power = clamp(H(s, z.house).power + 12, 0, 100);
          H(s, sub.house).power = clamp(H(s, sub.house).power - 10, 0, 100);
          addBond(s, sub.id, z.id, "grudge", 0.85, e.id);
        });
    }
    if (sec.kind === "murder" && sub.drives.faith + sub.drives.mercy > 0.85 && sec.other !== null && s.t - s.log[sec.event].t > 10 && !alive(P(s, sec.other)) && !lately("haunt", 90, (e) => e.who[0] === sub.id)) {
      const v = P(s, sec.other);
      add("haunt", [sub, v], 0.2 + sub.drives.faith * 0.4, 5, [sec.event], () => {
        const breaks = chance(s, 0.35);
        const e = emit(s, "haunt", { who: [sub, v], causes: [sec.event], heat: 5, text: say(s, ["{0} sees {1} at the foot of the bed again. {1} does not blink.", "{0} sets a place at table for {1}, and will not say why.", "{0} hears {1} humming in an empty corridor.", "{0} has every mirror covered. {1} was in them."]) });
        if (breaks) {
          sec.open = false;
          const c = emit(s, "confess", { who: [sub, v], causes: [e.id, sec.event], heat: 7, text: "{0} breaks down in the chapel and confesses to killing {1}." });
          for (const q of living(s)) if (closeKin(s, q, v) && q.id !== sub.id) addBond(s, q.id, sub.id, "grudge", 0.8, c.id);
          if (sub.id !== s.monarch) sentence(s, sub, c.id, 0.45, `for the murder of ${v.name}`);
        }
      });
    }
  }

  // ---- the crown's prerogatives ------------------------------------------

  if (king && !regency && !war) {
    const heir = line.length ? P(s, line[0]) : null;
    if (heir && adult(s, heir) && isParent(king, heir) && line.length > 1) {
      const op = opinion(s, king, heir);
      add("disinherit", [king, heir], 0.42 - op / 130 + king.drives.temper * 0.3 + heir.drives.ambition * 0.15, 6.6, [grudgeOf(king, heir)?.cause], () => {
        heir.disinherited = true;
        const next = P(s, line[1]);
        const e = emit(s, "disinherit", { who: [king, heir, next], causes: [grudgeOf(king, heir)?.cause], heat: 6.8, title: "Struck from the line", text: say(s, ["{0} strikes {1} from the succession. {2} is told at breakfast.", "{0} disinherits {1} in front of everybody. {2} studies the floor."]) });
        addBond(s, heir.id, king.id, "grudge", 0.85, e.id);
        addBond(s, heir.id, next.id, "grudge", 0.45, e.id);
      });
    }
    const kids = s.people.filter((c) => alive(c) && isParent(king, c) && !c.bastard && c.standing === "free");
    const fav = [...kids].sort((a, b) => opinion(s, king, b) - opinion(s, king, a))[0];
    if (fav && heir && fav !== heir && adult(s, fav)) {
      const why: Law = s.law === "sons" && fav.sex === "f" ? "eldest" : fav === kids.sort((a, b) => b.born - a.born)[0] ? "youngest" : "chosen";
      if (why !== s.law) add("law", [king, fav, heir], 0.22 + (opinion(s, king, fav) - opinion(s, king, heir)) / 90 + king.drives.guile * 0.15, 6.4, [], () => {
        s.law = why;
        if (why === "chosen") s.chosenHeir = fav.id;
        const e = emit(s, "law", {
          who: [king, fav, heir], heat: 6.6, title: "The law is changed",
          text: why === "eldest" ? "{0} changes the law so that daughters inherit like sons. {1} moves ahead of {2}."
            : why === "youngest" ? "{0} decrees that the crown goes to the youngest child. {1} is delighted. {2} is not."
            : "{0} names {1} heir over {2}, and has it carved into something heavy.",
        });
        addBond(s, heir.id, fav.id, "grudge", 0.6, e.id);
        addBond(s, heir.id, king.id, "grudge", 0.45, e.id);
      });
    }
    for (const b of all.filter((q) => q.bastard && isParent(king, q) && adult(s, q)))
      add("legitimise", [king, b], 0.15 + opinion(s, king, b) / 130 + (line.length < 2 ? 0.4 : 0), 5.8, [], () => {
        b.bastard = false;
        const e = emit(s, "legitimise", { who: [king, b, ...(heir ? [heir] : [])], heat: 6, text: "{0} declares {1} born in wedlock after all, and gives {him1} a place in the line." });
        if (heir) addBond(s, heir.id, b.id, "grudge", 0.55, e.id);
      });
    if (ageOf(s, king) > 45 && (king.drives.temper > 0.6 || king.drives.guile > 0.65)) {
      const v = court.filter((q) => adult(s, q) && q.id !== king.id && !isParent(king, q)).sort((a, b) => b.fame - a.fame)[int(s, 0, 3)];
      if (v) add("madness", [king, v], king.drives.temper * 0.35 + (1 - king.drives.mercy) * 0.25, 7, [], () => {
        const e = emit(s, "madness", { who: [king, v], causes: [grudgeOf(king, v)?.cause], heat: 5.5, text: say(s, ["{0} has begun to hear plots in the plumbing. This week it is {1}.", "{0} accuses {1} of stealing the moon."]) });
        apply(s, king, v, king.drives.mercy < 0.4 ? "execute" : "jail", e.id, "for nothing at all");
      });
    }
    if (heir && adult(s, heir) && ageOf(s, king) > 50 && king.drives.ambition < 0.55)
      add("abdicate", [king, heir], 0.35 + (0.5 - king.drives.ambition) * 0.8, 7, [], () => {
        const e = emit(s, "abdicate", { who: [king, heir], heat: 7, title: "The crown is put down", text: say(s, ["{0} takes the crown off, puts it on the table and goes fishing. {1} picks it up.", "{0} abdicates in favour of {1}, and sleeps through the night for the first time in years."]) });
        crown(s, heir, "heir", [e.id]);
      });
    for (const p of all.filter((q) => (q.standing === "jail" || q.standing === "exile") && !isParent(q, king)))
      if (opinion(s, king, p) > 5) add("pardon", [king, p], 0.1 + king.drives.mercy * 0.5, 4, [], () => { p.standing = "free"; apply(s, king, p, "pardon", s.log.length - 1, ""); });
  }
  if (regency) {
    const r = P(s, regency.regent), c = P(s, regency.child);
    if (r.standing === "free" && !isParent(r, c)) add("usurp", [r, c], r.drives.ambition * 0.6 + (1 - r.drives.mercy) * 0.3 - 0.15, 8.4, [regency.cause], () => {
      dropThread(s, regency);
      const e = emit(s, "usurp", { who: [r, c], houses: [r.house], causes: [regency.cause], heat: 8.4, title: "The regent keeps the crown", text: say(s, ["{0} explains that {1} is unwell, and sits down on the throne. {1} is not seen again.", "{0} was only looking after the crown for {1}. {0} has finished looking after it."]) });
      const gone = chance(s, 0.55);
      crown(s, r, "usurp", [e.id]);
      if (gone && alive(c)) {
        kill(s, c, "vanished", { killer: r, secret: true, causes: [e.id], heat: 6.5, text: "{0} was moved to the old tower for {his0} safety. The old tower is empty." });
        addSecret(s, "murder", r.id, c.id, [r.id], e.id);
      } else {
        c.standing = "exile";
        addBond(s, c.id, r.id, "grudge", 1, e.id);
      }
    });
  }

  // ---- ambition with an army ---------------------------------------------

  // Armies are expensive. Nobody raises a second one straight away.
  if (king && !war && !lately("war", 12 * 19, () => true)) {
    for (const h of houses) {
      const head = headOf(s, h.id);
      if (!head || head === king || head.standing !== "free" || !adult(s, head) || h.id === king.house) continue;
      const hate = -opinion(s, head, king) / 100;
      add("rebel", [head, king], head.drives.ambition * 0.45 + hate * 0.4 + (h.power - H(s, king.house).power) / 160 + (regency ? 0.12 : 0) - 0.1 + (s.t - s.reigns[s.reigns.length - 1].start > 60 ? 0.1 : 0), 8.6, [grudgeOf(head, king)?.cause], () => {
        const c = grudgeOf(head, king)?.cause ?? null;
        startWar(s, "rebellion", [king, head], [c]);
      });
    }
    for (const x of all.filter((q) => q.standing === "exile" && adult(s, q) && ageOf(s, q) < 66 && !lately("exile", 40, (e) => e.who[0] === q.id) && !lately("escape", 24, (e) => e.who[0] === q.id))) {
      const g = grudgeOf(x, king);
      const claim = x.crowned !== null || s.reigns.some((r) => isParent(P(s, r.who), x)) ? 0.35 : 0;
      add("return", [x, king], x.drives.ambition * 0.3 + x.drives.valour * 0.3 + (g ? g.str * 0.3 : 0) + claim - 0.38, 7.8, [g?.cause], () => {
        x.standing = "free";
        const e = emit(s, "return", { who: [x, king], houses: [x.house], causes: [g?.cause], heat: 7, title: "The exile returns", text: say(s, ["A sail at dawn. {0} has come home, and not alone.", "{0} lands on the beach {he0} was thrown off, with better boots and more friends."]) });
        startWar(s, "return", [king, x], [e.id, g?.cause ?? null]);
      });
    }
    const lateLost = () => lately("pretender", 12 * 60, () => true) ? [] : s.people.filter((q) => q.how === "vanished" && q.returned === undefined && s.t - q.died! > 80 && s.t - q.died! < 420 && ageOf(s, { ...q, died: null }) >= 18 && ageOf(s, { ...q, died: null }) < 60);
    for (const x of lateLost()) add("pretender", [x, king], 0.4, 7.6, [], () => {
      const real = chance(s, 0.4);
      const cause = s.log.filter((e) => e.how === "vanished" && e.who[0] === x.id).pop()?.id ?? null;
      x.died = null;
      x.how = undefined;
      x.killer = undefined;
      x.returned = s.t;
      x.standing = "free";
      x.drives.ambition = Math.max(0.6, x.drives.ambition);
      if (H(s, x.house).fallen !== null) H(s, x.house).fallen = null;
      if (!real) { const g = freshGenes(s); g.skin = x.genes.skin; x.genes = g; }
      const e = emit(s, "pretender", { who: [x, king], houses: [x.house], causes: [cause], heat: 7.8, title: "Back from the dead", text: say(s, [`A stranger walks into court and says {he0} is {0}, missing since ${yearOf(s, cause !== null ? s.log[cause].t : s.t)}.`]) });
      if (!real) addSecret(s, "impostor", x.id, null, [x.id], e.id);
      if (stake(s, x.id) < 0.5 || x.drives.valour > 0.4) startWar(s, "pretender", [king, x], [e.id]);
    });
  }

  // ---- comings and goings -------------------------------------------------

  const free = houses.length;
  if (free < 6) add("newhouse", [], (free < 4 ? 0.9 : 0.16) + (all.length < 16 ? 0.4 : 0), 3.6, [], () => upstart(s));
  for (const x of adults) {
    if (x === king || rank(x) < 1 || rank(x) > 8 || x.house !== king?.house || ageOf(s, x) > 50 || ageOf(s, x) < 21) continue;
    if (houses.length < 7) add("cadet", [x], x.drives.ambition * 0.5 + 0.05, 4.6, [], () => cadet(s, x));
  }
  for (const x of adults) {
    if (x === king || !single(x) || x.drives.faith < 0.66 || busyLove(x)) continue;
    add("cloister", [x], x.drives.faith * 0.5 - x.drives.ambition * 0.25, 3 + stake(s, x.id, line) * 3, [], () => {
      x.standing = "cloister";
      emit(s, "cloister", { who: [x], houses: [x.house], heat: 3 + stake(s, x.id, line) * 3, text: say(s, ["{0} hears a voice in the orchard and gives up everything for the church.", "{0} takes holy vows. It is quieter there."]) });
    });
  }
  for (const x of all.filter((q) => q.standing === "jail" && adult(s, q)))
    add("escape", [x], x.drives.guile * 0.35 + x.drives.valour * 0.3 - 0.05, 6, [s.log.filter((e) => e.type === "jail" && e.who[0] === x.id).pop()?.id], () => {
      const c = s.log.filter((e) => e.type === "jail" && e.who[0] === x.id).pop()?.id;
      if (chance(s, 0.2)) kill(s, x, "fall", { causes: [c], text: "{0} climbs out of the tower on a rope of sheets. The rope is one sheet short.", heat: 6.5 });
      else {
        x.standing = "exile";
        emit(s, "escape", { who: [x], houses: [x.house], causes: [c], heat: 6, text: say(s, ["{0} walks out of the tower dressed as a washerwoman.", "{0}'s cell is empty. {He0} left the bed made."]) });
      }
    });

  // ---- spectacle and bad luck --------------------------------------------

  const lances = adults.filter((p) => p.drives.valour > 0.5 && ageOf(s, p) < 50);
  if (lances.length > 1 && !war) {
    const a = pick(s, lances), b = pick(s, lances.filter((q) => q !== a));
    add("tourney", [a, b], 0.35, 3.4, [], () => tourney(s, a, b));
  }
  if (!war) {
    const x = pick(s, adults);
    if (x) {
      const how = pick(s, ["pie", "goose", "bath", "drown", "vanished", "hunt", "vanished"] as const);
      add("death", [x], (0.2 + (1 - x.drives.guile) * 0.12) * (1 - stake(s, x.id, line) * 0.75), 4.5 + stake(s, x.id, line) * 4, [], () => kill(s, x, how));
    }
  }
  if (s.t - s.lastPlague > 12 * 38 && all.length > 20)
    add("plague", [], clamp((s.t - s.lastPlague) / (12 * 90), 0, 0.8), 8, [], () => plague(s));
  if (!threadsOf(s, "prophecy").length && king && !lately("prophecy", 12 * 28, () => true)) {
    add("prophecy", [king], 0.45, 5.2, [], () => prophesy(s, king, line));
  }
  if (houses.length > 1 && !war) {
    for (let i = 0; i < 2; i++) {
      const [h, g] = [pick(s, houses), pick(s, houses)];
      if (houseRel(s, h.id, g.id) > -0.35 || h === g) continue;
      const xs = adults.filter((p) => p.house === h.id && single(p) && ageOf(s, p) < 45), ys = adults.filter((p) => p.house === g.id && single(p) && ageOf(s, p) < 45);
      const x = xs[0], y = ys.find((q) => x && q.sex !== x.sex && canMarry(s, x, q));
      if (x && y && !busyLove(x) && !busyLove(y)) {
        const last = s.log.filter((e) => e.houses.includes(h.id) && e.houses.includes(g.id) && e.heat > 4).pop()?.id;
        add("courtship", [x, y], 0.6, 4, [last], () => {
          const e = emit(s, "courtship", { who: [x, y], houses: [h, g], causes: [last], heat: 4, text: "{h0} and {h1} are tired of funerals. {0} and {1} are introduced." });
          addThread(s, { kind: "courtship", target: y.id, suitors: [{ who: x.id, score: 0.25 }], motive: "peace", cause: e.id });
        });
      }
    }
  }
  add("quiet", [], 0.3, 0.6, [], () => {
    emit(s, "quiet", { heat: 0.6, text: say(s, ["A good harvest. Nobody is murdered. The chronicler sharpens a pen.", "The bees do well this year.", "A new bridge opens. It is the first thing to go right in some time.", "A comet is expected and does not come.", "Taxes are raised by a small and hated amount.", "It snows until April. Everyone stays indoors with their relatives.", "The palace cat has kittens in the crown box.", "A travelling troupe performs a comedy about the royal family. They travel on quickly."]) });
  });
  return out;
}

// ---- longer actions --------------------------------------------------------

function plot(s: Realm, by: Person, v: Person, motive: "throne" | "grudge" | "love" | "fear", causes: (Id | null)[]) {
  const e = emit(s, "plot", {
    who: [by, v], houses: [by.house, v.house], causes, heat: 5.4, secret: true,
    text: motive === "throne" ? say(s, ["{0} does the arithmetic. It comes out better without {1}.", "{0} lies awake counting heads between {him0} and the crown. {1}'s is the next one.", "Only {1} stands in front of {0} now. {0} buys a small green bottle."])
      : motive === "love" ? say(s, ["{0} cannot marry again while {1} is breathing.", "{0} has started asking the cook what {1} likes to eat."])
      : say(s, ["{0} has not forgotten what {1} did. {0} starts making arrangements.", "{0} smiles at {1} for the first time in years. It should worry {him1}.", "{0} lights a candle for the dead, and another for {1}.", "{0} has a list. It has one name on it: {1}.", "{0} hires a new gardener with no interest in plants. {1} should stay indoors.", "{0} says {he0} has forgiven {1}. Those who know {him0} start sleeping elsewhere.", "Old wounds. {0} still counts what {1} owes."]),
  });
  addThread(s, { kind: "plot", by: by.id, victim: v.id, allies: [], motive, pace: 0.02 + by.drives.guile * 0.03 + by.drives.temper * 0.02, cause: e.id });
}

function annul(s: Realm, x: Person, sp: Person, cause: Id | null) {
  const u = unionOf(s, x);
  if (!u) return;
  u.end = s.t;
  u.endHow = "annulled";
  x.union = sp.union = null;
  const kids = s.people.some((c) => isParent(x, c) && isParent(sp, c));
  const e = emit(s, "annul", {
    who: [x, sp], houses: [x.house, sp.house], causes: [cause], heat: 6.8, title: "The marriage is over",
    text: kids ? say(s, ["{0} sets {1} aside. The children are told it is about theology.", "{0} has the marriage to {1} declared a clerical error."])
      : say(s, ["{0} sets {1} aside for want of an heir. {1} takes the good silver.", "{0} has the marriage annulled. {1} rides home to {h1} without looking back."]),
  });
  addBond(s, sp.id, x.id, "grudge", 0.8, e.id);
  shiftRel(s, x.house, sp.house, -0.55);
}

function duel(s: Realm, a: Person, b: Person, cause: Id, why: string, over: Person | null) {
  const aWins = chance(s, 0.5 + (a.drives.valour - b.drives.valour) * 0.6);
  const [w, l] = aWins ? [a, b] : [b, a];
  const e = emit(s, "duel", { who: over ? [a, b, over] : [a, b], houses: [a.house, b.house], causes: [cause], heat: 5.6, text: `{0} and {1} meet at dawn ${why}.` });
  if (chance(s, 0.48)) kill(s, l, "duel", { killer: w, causes: [e.id], text: say(s, ["{1} runs {0} through before the seconds have finished counting.", "{0} slips on the wet grass. {1} does not wait."]) });
  else {
    l.scar = true;
    emit(s, "maimed", { who: [l, w], causes: [e.id], heat: 3.6, text: say(s, ["{0} loses the duel and part of an ear to {1}.", "{1} marks {0} across the face and calls it settled."]) });
    addBond(s, l.id, w.id, "grudge", 0.5, e.id);
  }
}

function tourney(s: Realm, a: Person, b: Person) {
  const w = chance(s, 0.5 + (a.drives.valour - b.drives.valour) * 0.5) ? a : b;
  const l = w === a ? b : a;
  const e = emit(s, "tourney", { who: [w, l], houses: [w.house, l.house], heat: 3.4, text: say(s, ["{0} knocks {1} off a horse in front of the whole kingdom.", "{0} wins the tourney and rides three laps of honour. {1} walks."]) });
  w.fame += 1;
  w.drives.charm = clamp(w.drives.charm + 0.06);
  if (chance(s, 0.13)) kill(s, l, "tourney", { killer: w, causes: [e.id] });
  else if (l.drives.temper > 0.6) addBond(s, l.id, w.id, "grudge", 0.35, e.id);
}

function plague(s: Realm) {
  s.lastPlague = s.t;
  const e = emit(s, "plague", { heat: 8, title: "Plague", text: say(s, ["A ship comes in with nobody at the wheel. Within a month the bells do not stop.", "The rats die first. Then the plague comes up the hill to the palace."]) });
  for (const p of living(s)) {
    if (s.log.length - e.id > 12) break;
    const age = ageOf(s, p);
    if (chance(s, (0.12 + (age > 50 ? 0.12 : 0) + (0.5 - p.drives.vigour) * 0.12) * (p.standing === "cloister" ? 1.5 : 1))) kill(s, p, "plague", { causes: [e.id] });
  }
  for (const h of livingHouses(s)) h.power = clamp(h.power * range(s, 0.65, 0.95), 5, 100);
}

function prophesy(s: Realm, king: Person, line: Id[]) {
  const heir = line.length ? P(s, line[0]) : null;
  const lords = livingHouses(s).filter((h) => h.id !== king.house);
  const kinds: { test: Prophecy; text: string; who: Person[]; houses: Id[] }[] = [];
  if (lords.length) { const h = pick(s, lords); kinds.push({ test: { kind: "house", house: h.id }, text: "The next stranger to wear the crown will carry the banner of {h0}.", who: [], houses: [h.id] }); }
  kinds.push({ test: { kind: "kin", who: king.id }, text: "{0} will die by the hand of {his0} own blood.", who: [king], houses: [] });
  if (heir) kinds.push({ test: { kind: "never", who: heir.id }, text: "{0} will never wear the crown.", who: [heir], houses: [] });
  kinds.push({ test: { kind: "crowns", count: 3, since: s.t }, text: "Three heads will wear the crown before ten winters pass.", who: [], houses: [] });
  kinds.push({ test: { kind: "outcast" }, text: "One born outside the law, or driven beyond the sea, will take the throne.", who: [], houses: [] });
  const last = [...s.log].reverse().find((e) => e.type === "prophecy");
  const k = pick(s, kinds.filter((x) => !last?.text.includes(x.text.slice(4, 18))));
  const e = emit(s, "prophecy", { who: k.who, houses: k.houses, heat: 5.4, title: "A prophecy", text: k.text });
  addThread(s, { kind: "prophecy", text: e.text, test: k.test, expires: s.t + 12 * (k.test.kind === "crowns" ? 10 : 45), cause: e.id });
}

export function upstart(s: Realm, quiet = false) {
  const h = addHouse(s, { power: range(s, 20, 46) });
  const like = freshGenes(s);
  const f = addPerson(s, { house: h.id, age: range(s, 30, 44), like });
  const e = quiet ? null : emit(s, "newhouse", {
    who: [f], houses: [h], heat: 4, title: `House ${h.name}`,
    text: say(s, ["{0} arrives with eleven carts, two cousins and a coat of arms still wet. {h0} is a noble house now.", "{0} sold wool to both sides of a war and has bought a castle with it. Enter {h0}.", "{0} saves a royal hunting dog and is given an earldom. {h0} rises.", "{h0} comes down from the north under {0}, asking which chair is theirs.", "{0} lends the crown more money than it can pay back. The crown pays in titles. Meet {h0}.", "{0} finds silver on worthless land and is suddenly everyone's cousin. {h0} is born.", "{0} has been a pirate, then a merchant, and is now a lord. {h0} prefers not to discuss the order."]),
  });
  const n = int(s, 2, 3);
  for (let i = 0; i < n; i++) {
    const age = range(s, 17, 27);
    addPerson(s, { house: h.id, age: i === 0 ? ageOf(s, f) - range(s, 2, 8) : age, like });
  }
  return { h, f, e };
}

function foreignSuitor(s: Realm, x: Person) {
  const h = addHouse(s, { power: range(s, 25, 55) });
  const like = freshGenes(s);
  const y = addPerson(s, { house: h.id, sex: x.sex === "m" ? "f" : "m", age: Math.max(18, ageOf(s, x) + range(s, -6, 6)), like });
  addPerson(s, { house: h.id, age: Math.max(18, ageOf(s, y) + range(s, -5, 7)), like });
  const e = emit(s, "newhouse", { who: [y, x], houses: [h], heat: 4.4, title: `House ${h.name}`, text: say(s, ["{0} of {h0} sails in from abroad with an accent and an offer for {1}.", "A foreign ship brings {0} of {h0}, forty chests of silk, and a portrait of {1} with the lips worn off."]) });
  const t = threadsOf(s, "courtship").find((q) => q.target === x.id);
  if (t) t.suitors.push({ who: y.id, score: 0.2 });
  else addThread(s, { kind: "courtship", target: x.id, suitors: [{ who: y.id, score: 0.2 }], motive: "crown", cause: e.id });
}

function cadet(s: Realm, x: Person) {
  const old = x.house;
  const h = addHouse(s, { power: H(s, old).power * 0.5, parent: old, tongue: H(s, old).tongue });
  x.house = h.id;
  for (const c of s.people) if (alive(c) && isParent(x, c) && !unionOf(s, c) && c.house === old) c.house = h.id;
  shiftRel(s, old, h.id, 0.2);
  emit(s, "cadet", { who: [x], houses: [h, old], heat: 5, title: `House ${h.name}`, text: say(s, ["{0} is tired of standing behind other people, and founds a house of {his0} own: {h0}.", "{0} is given land to keep {him0} quiet. {He0} names it {h0} and is not quiet."]) });
}
