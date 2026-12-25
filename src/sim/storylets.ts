import {
  addBond, addHouse, addLove, addPerson, addThread, adult, ageOf, alive, bond, closeKin, compat, dropThread, emit, freshGenes, H, headOf, houseRel, isParent, living, livingHouses, opinion, P, related, shiftRel, spouseOf, threadsOf, unionOf, yearOf, recently, ref
} from "./realm";
import { chance, clamp, int, pick, range } from "./rng";
import { addSecret, apply, canMarry, crown, kill, marry, say, sentence, stake } from "./acts";
import { crownOver, foothold, lands, r$, take } from "./land";
import { bloodlines, isBlood, unmask } from "./blood";
import { startWar } from "./war";
import { present, summon } from "./relevance";
import { cadet } from "./houses";
import { gather, intrigues } from "./intrigue";
import { bend, pursuits } from "./aims";
import { rightOf } from "./right";
import { betrothed, held } from "./vows";
import { hearts } from "./hearts";
import { allure, PRIZE, pull, station } from "./allure";
import { discredit, papers } from "./paper";
import { manners, sees, via, whisperers } from "./sway";
import { barons } from "./lords";
import type { PlotMotive, ThreadOf, Secret } from "./types";
import { lineOfSuccession } from "./succession";
import type { EventType, Id, Law, Person, Prophecy, Realm, Region } from "./types";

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

export type Add = (type: EventType, who: Person[], like: number, heat: number, causes: (Id | undefined | null)[], run: () => void) => void;

/** What a fight is actually about, going by where the grudge came from. */
function quarrel(s: Realm, cause: Id, a: Person, b: Person): string {
  const e = s.log[cause], dead = e?.how ? P(s, e.who[0]) : null;
  if (dead && dead.id !== a.id && dead.id !== b.id) return `over the death of ${ref(dead)}`;
  switch (e?.type) {
    case "insult": return "over an insult";
    case "squabble": case "favoured": return "over something from childhood";
    case "exposed": case "affair": case "elope": return "over an affair";
    case "rumour": case "reveal": return "over what was said";
    case "jilt": case "betrothal": return "over a broken promise";
    case "inherit": case "cadet": case "disinherit": return "over an inheritance";
    case "raid": case "seize": case "revolt": case "decree": return "over land";
    case "claim": case "challenge": case "backing": case "coronation": case "deposed": return "over the crown";
    case "war": case "battle": case "warend": case "betray": return "over the war";
    default: return "over an old grudge";
  }
}

const has = (s: Realm, f: (t: Realm["threads"][number]) => boolean) => s.threads.some(f);

export function candidates(s: Realm): Candidate[] {
  const out: Candidate[] = [];
  const add: Add = (type, who, like, heat, causes, run) => {
    // Whatever they are like, people mostly do things that get them what they want.
    like += bend(s, type, who);
    if (like > 0.12) out.push({ type, who, like: clamp(like), heat, causes: causes.filter((c): c is Id => typeof c === "number" && c >= 0), run });
  };
  const all = present(s);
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
  const busyLove = (p: Person) => has(s, (t) => (t.kind === "affair" && (t.a === p.id || t.b === p.id)) || (t.kind === "courtship" && (t.target === p.id || t.suitors.some((q) => q.who === p.id))) || (t.kind === "betrothal" && (t.a === p.id || t.b === p.id)));

  // ---- hearts ------------------------------------------------------------

  for (const x of adults) {
    const age = ageOf(s, x);
    if (single(x) && age < 48 && !busyLove(x)) {
      const need = (rank(x) >= 0 && rank(x) < 3) || x === king ? 0.35 : 0.1;
      const pool = adults.filter((y) => y.sex !== x.sex && y.house !== x.house && ageOf(s, y) < 50 && Math.abs(ageOf(s, y) - age) < 16 && !busyLove(y) && canMarry(s, x, y));
      if (pool.length) {
        const y = [...pool].sort((a, b) => appeal(b) - appeal(a))[0];
        function appeal(q: Person) { return pull(s, q, x, line) + q.drives.ambition * stake(s, x.id, line) * 0.6 + compat(q, x) * 0.3 + (bond(s, q.id, x.id, "love")?.str ?? 0); }
        const crownish = y.drives.ambition * stake(s, x.id, line) > 0.42;
        add("courtship", [y, x], 0.2 + need + pull(s, y, x, line) * 0.3, 2.6, [bond(s, y.id, x.id, "love")?.cause], () => {
          const e = emit(s, "courtship", {
            who: [y, x], houses: [y.house, x.house], heat: 2.6 + stake(s, x.id, line) * 1.5, causes: [bond(s, y.id, x.id, "love")?.cause],
            text: crownish ? say(s, ["{0} courts {1}, who is very close to the throne.", "{0} brings {1} gifts, and asks about the line of succession.", "{0} of {h0} wants to marry {1}, and the crown."])
              : say(s, ["{0} sends {1} a poem.", "{0} dances with {1} all night.", "{0} of {h0} is courting {1}.", "{0} falls off a wall trying to see {1}.", "{0} asks {1} the time, eleven times."]),
          });
          addThread(s, { kind: "courtship", target: x.id, suitors: [{ who: y.id, score: 0.12 }], motive: crownish ? "crown" : "love", cause: e.id });
        });
      } else if (need > 0.3 && houses.length < 5) {
        add("newhouse", [x], 0.38, 3.8, [], () => foreignSuitor(s, x));
      }
    }
    // Feeling is allowed to go wherever it likes.
    if (x.drives.passion > 0.45 && !busyLove(x)) {
      const sp = spouseOf(s, x);
      const cold = sp ? 1 - (unionOf(s, x)?.love ?? 0.5) : 0.35;
      const y = adults.filter((q) => q.id !== x.id && q.id !== sp?.id && !related(s, q.id, x.id) && !busyLove(q) && Math.abs(ageOf(s, q) - age) < 18 && opinion(s, q, x) > 0)
        .map((q) => ({ q, v: pull(s, x, q, line) + compat(q, x) * 0.5 })).sort((a, b) => b.v - a.v)[0]?.q;
      if (y && (sp || spouseOf(s, y) || x.sex === y.sex) && !s.log.some((e) => e.type === "affair" && s.t - e.t < 120 && e.who.includes(x.id) && e.who.includes(y.id)))
        add("affair", [x, y], x.drives.passion * 0.5 + cold * 0.4 - x.drives.faith * 0.25 + (allure(s, y) - 0.6) * 0.3, 4.2, [bond(s, x.id, y.id, "love")?.cause], () => {
          const e = emit(s, "affair", {
            who: [x, y], houses: [x.house, y.house], heat: 4.2, secret: true, causes: [bond(s, x.id, y.id, "love")?.cause],
            text: say(s, ["{0} and {1} begin an affair.", "{0} goes riding with {1}. Neither likes horses.", "{0} and {1} have found a room with a lock.", "{1} is ill whenever the court travels. So is {0}.", "{0} writes {1} forty letters, and burns them."]),
          });
          addLove(s, x.id, y.id, 0.6, e.id);
          addThread(s, { kind: "affair", a: x.id, b: y.id, cause: e.id });
        });
    }
  }

  hearts(s, add, adults, line);

  // The same small drama, about the same people, needs time to become interesting again.
  const lately = recently(s);

  for (const t of threadsOf(s, "courtship")) {
    const x = P(s, t.target);
    if (!t.suitors.length) continue;
    if (t.suitors.length < 3 && (stake(s, x.id, line) > 0.25 || allure(s, x) > PRIZE)) {
      const y = adults.filter((q) => q.sex !== x.sex && !t.suitors.some((z) => z.who === q.id) && canMarry(s, x, q) && !busyLove(q) && Math.abs(ageOf(s, q) - ageOf(s, x)) < 18)
        .map((q) => ({ q, v: pull(s, q, x, line) + allure(s, q) * 0.4 })).sort((a, b) => b.v - a.v)[0]?.q;
      if (y) add("rival", [y, x, P(s, t.suitors[0].who)], 0.15 + pull(s, y, x, line) * 0.5, 3.6, [t.cause], () => vie(s, t, y, t.cause));
      else if (t.suitors.length === 1 && houses.length < 4) add("newhouse", [x], 0.25, 4, [t.cause], () => foreignSuitor(s, x));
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
      const e = marry(s, x, love, 0.9, [t.cause, bond(s, x.id, love.id, "love")?.cause ?? null], `{0} and {1} elope, leaving ${ref(jilted[0])} with the flowers.`, "elope");
      for (const j of jilted) { addBond(s, j.id, x.id, "grudge", 0.6, e.id); shiftRel(s, j.house, x.house, -0.4); }
    });
  }

  for (const t of threadsOf(s, "affair")) {
    const a = P(s, t.a), b = P(s, t.b);
    for (const [x, y] of [[a, b], [b, a]]) {
      const sp = spouseOf(s, x);
      if (!sp) continue;
      add("exposed", [sp, x, y], 0.25 + t.progress * 0.5 + sp.drives.guile * 0.3, 6.4, [t.cause], () => {
        catchOut(s, t, sp, x, y);
      });
      if (canMarry(s, y, { ...x, union: null }) && x.sex !== y.sex && x.drives.mercy < 0.45 && !has(s, (q) => q.kind === "plot" && q.by === x.id))
        add("plot", [x, sp], (1 - x.drives.mercy) * 0.5 + x.drives.guile * 0.3, 5.4, [t.cause], () => schemeAgainst(s, x, sp, "love", [t.cause]));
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
          text: say(s, ["{0} calls {1} a turnip in front of three bishops.", "{0} seats {1} by the kitchen door.", "{0} names a pig after {1}.", "{0} sends back {1}'s wedding present.", "{0} steps on {1}'s cloak on purpose.", "{0} laughs at {1}'s hat.", "{0} toasts everyone at the feast except {1}.", "{0} corrects {1}'s Latin at a funeral."]),
        });
        addBond(s, b.id, a.id, "grudge", 0.35 + b.drives.temper * 0.35, e.id);
        shiftRel(s, a.house, b.house, -0.18);
      });
    if (op > 12 && !closeKin(s, a, b) && !bond(s, a.id, b.id, "friend"))
      add("friends", [a, b], 0.2 + compat(a, b) * 0.4, 2, [], () => {
        const e = emit(s, "friends", {
          who: [a, b], heat: 2,
          text: say(s, ["{0} pulls {1} out of a frozen river. They are friends for life.", "{0} and {1} get drunk and swear loyalty.", "{0} lends {1} money, and never asks for it back.", "{0} and {1} find out they hate the same people."]),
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
          add("plot", [x, target], cold + x.drives.ambition * 0.35 - (target === king && lately("murder", 12 * 25, (e) => P(s, e.who[0]).crowned !== null) ? 0.45 : 0.12), 5.4, [grudgeOf(x, target)?.cause], () => schemeAgainst(s, x, target, "throne", [grudgeOf(x, target)?.cause ?? null]));
      }
      for (const g of s.bonds) {
        if (g.a !== x.id || g.kind !== "grudge" || g.str < 0.5) continue;
        const v = P(s, g.b);
        if (!alive(v) || v.standing === "cloister" || v.standing === "exile" || v.standing === "away" || !adult(s, v)) continue;
        add("plot", [x, v], cold * 0.7 + g.str * 0.4 + x.drives.temper * 0.12, 5.6, [g.cause], () => schemeAgainst(s, x, v, "grudge", [g.cause]));
        if (x.drives.valour > 0.5 && v.standing === "free" && v !== king && x !== king)
          add("duel", [x, v], x.drives.valour * 0.35 + x.drives.temper * 0.35 + g.str * 0.2, 6, [g.cause], () => duel(s, x, v, g.cause, quarrel(s, g.cause, x, v), null));
      }
    }
  for (const t of threadsOf(s, "plot")) {
    if (t.allies.length > 1 || t.progress < 0.15) continue;
    const by = P(s, t.by), v = P(s, t.victim);
    const y = adults.filter((q) => q.id !== by.id && q.id !== v.id && !t.allies.includes(q.id) && opinion(s, q, v) < -8).sort((a, b) => opinion(s, a, v) - opinion(s, b, v))[0];
    if (y) add("pact", [y, by, v], 0.3 + (1 - y.drives.mercy) * 0.3 + y.drives.guile * 0.2, 4.4, [t.cause, grudgeOf(y, v)?.cause], () => {
      t.allies.push(y.id);
      t.pace *= 1.3;
      emit(s, "pact", { who: [y, by, v], causes: [t.cause, grudgeOf(y, v)?.cause], heat: 4.4, secret: true, text: say(s, ["{0} joins {1}'s plot against {2}.", "{1} tells {0} about the plan for {2}. {0} improves it.", "{0} wants {2} gone too, and gives {1} the keys."]) });
    });
  }

  bloodlines(s, add);
  lands(s, add);
  whisperers(s, add);
  papers(s, add, line);

  // ---- secrets -----------------------------------------------------------

  for (const sec of s.secrets) {
    if (!sec.open) continue;
    const sub = P(s, sec.subject);
    if (!alive(sub)) continue;
    if (sec.kind !== "bastard" && sec.known.length < 5 && !lately("whisper", 30, (e) => e.causes.includes(sec.event))) {
      const z = adults.filter((q) => !sec.known.includes(q.id) && q.drives.guile > 0.5).sort((a, b) => b.drives.guile - a.drives.guile)[int(s, 0, 2)];
      if (z) add("whisper", [z, sub], 0.15 + z.drives.guile * 0.45, 4.4, [sec.event], () => {
        sec.known.push(z.id);
        const e = emit(s, "whisper", {
          who: [z, sub, ...(sec.other !== null ? [sec.other] : [])], causes: [sec.event], heat: 4.4, secret: true,
          text: sec.kind === "murder" ? say(s, ["{0} finds out that {1} killed {2}.", "A drunk servant tells {0} how {2} really died.", "{0} finds {2}'s ring among {1}'s things."])
            : sec.kind === "forgery" ? say(s, ["{0} holds {1}'s letter up to a candle. {2} never wrote it.", "{0} knows the hand on {1}'s letter. It is not {2}'s."])
            : "{0} meets a man who saw the real {1} die.",
        });
        if (sec.kind === "murder" && sec.other !== null && closeKin(s, z, P(s, sec.other))) addBond(s, z.id, sub.id, "grudge", 0.95, e.id);
      });
    }
    for (const k of sec.known) {
      const z = P(s, k);
      if (!alive(z) || z.id === sub.id || z.standing !== "free" || !adult(s, z)) continue;
      if (sec.kind === "bastard" && (isParent(z, sub) || z.id === sec.other || z.id === sub.trueMother)) continue;
      const hate = -opinion(s, z, sub) / 100;
      add("reveal", [z, sub], 0.2 + hate * 0.5 + (rank(sub) >= 0 && rank(z) > rank(sub) ? 0.3 : 0) + (0.5 - z.drives.mercy) * 0.2, 7.4, [sec.event, grudgeOf(z, sub)?.cause], () => {
        denounce(s, sec, z, [sec.event, grudgeOf(z, sub)?.cause]);
      });
      if (z.drives.guile > 0.6 && sec.kind !== "impostor" && H(s, sub.house).power > 20 && !s.log.slice(-160).some((e) => e.type === "blackmail" && e.causes.includes(sec.event)))
        add("blackmail", [z, sub], z.drives.guile * 0.4 + (1 - z.drives.mercy) * 0.25, 5, [sec.event], () => {
          squeeze(s, z, sub, [sec.event]);
        });
    }
    if (sec.kind === "murder" && sub.drives.faith + sub.drives.mercy > 0.85 && sec.other !== null && s.t - s.log[sec.event].t > 10 && !alive(P(s, sec.other)) && !lately("haunt", 90, (e) => e.who[0] === sub.id)) {
      const v = P(s, sec.other);
      add("haunt", [sub, v], 0.2 + sub.drives.faith * 0.4, 5, [sec.event], () => {
        const breaks = chance(s, 0.35);
        const e = emit(s, "haunt", { who: [sub, v], causes: [sec.event], heat: 5, text: say(s, ["{0} sees {1} at the foot of the bed again.", "{0} still sets a place at table for {1}.", "{0} hears {1} humming in an empty corridor.", "{0} has every mirror covered. {1} was in them."]) });
        if (breaks) {
          sec.open = false;
          const c = emit(s, "confess", { who: [sub, v], causes: [e.id, sec.event], heat: 7, text: "{0} breaks down and confesses to killing {1}." });
          for (const q of living(s)) if (closeKin(s, q, v) && q.id !== sub.id) addBond(s, q.id, sub.id, "grudge", 0.8, c.id);
          if (sub.id !== s.monarch) sentence(s, sub, c.id, 0.45, `for the murder of ${ref(v)}`);
        }
      });
    }
  }

  // ---- the crown's prerogatives ------------------------------------------

  if (king && !regency && !war) {
    const heir = line.length ? P(s, line[0]) : null;
    if (heir && adult(s, heir) && isParent(king, heir) && line.length > 1) {
      const op = sees(s, king, heir);
      add("disinherit", [king, heir], 0.42 - op / 130 + manners(s, king, "temper") * 0.3 + heir.drives.ambition * 0.15, 6.6, [grudgeOf(king, heir)?.cause, via(s, king.id)], () => {
        heir.disinherited = true;
        const next = P(s, line[1]);
        const e = emit(s, "disinherit", { who: [king, heir, next], causes: [grudgeOf(king, heir)?.cause, via(s, king.id)], heat: 6.8, title: "Struck from the line", text: say(s, ["{0} disinherits {1}. {2} is next in line now.", "{0} cuts {1} out of the line. {2} moves up."]) });
        addBond(s, heir.id, king.id, "grudge", 0.85, e.id);
        addBond(s, heir.id, next.id, "grudge", 0.45, e.id);
      });
    }
    const kids = s.people.filter((c) => alive(c) && isParent(king, c) && !c.bastard && !c.disinherited && c.standing === "free");
    const fav = [...kids].sort((a, b) => sees(s, king, b) - sees(s, king, a))[0];
    if (fav && heir && fav !== heir && adult(s, fav)) {
      // Would the favourite really get ahead of the heir under this law?
      const ahead = (law: Law) => {
        const was = s.law, named = s.chosenHeir;
        s.law = law;
        if (law === "chosen") s.chosenHeir = fav.id;
        const next = lineOfSuccession(s), i = next.indexOf(fav.id), j = next.indexOf(heir.id);
        s.law = was;
        s.chosenHeir = named;
        return i >= 0 && (j < 0 || i < j);
      };
      const easy: Law = s.law === "sons" && fav.sex === "f" ? "eldest" : fav === kids.sort((a, b) => b.born - a.born)[0] ? "youngest" : "chosen";
      const why = ahead(easy) ? easy : "chosen";
      if (why !== s.law && ahead(why)) add("law", [king, fav, heir], 0.22 + (sees(s, king, fav) - sees(s, king, heir)) / 90 + king.drives.guile * 0.15, 6.4, [via(s, king.id)], () => {
        s.law = why;
        if (why === "chosen") s.chosenHeir = fav.id;
        const e = emit(s, "law", {
          who: [king, fav, heir], heat: 6.6, causes: [via(s, king.id)], title: "The law is changed",
          text: why === "eldest" ? "{0} lets daughters inherit like sons. {1} moves ahead of {2}."
            : why === "youngest" ? "{0} decrees that the youngest child inherits. {1} moves ahead of {2}."
            : "{0} names {1} heir over {2}.",
        });
        addBond(s, heir.id, fav.id, "grudge", 0.6, e.id);
        addBond(s, heir.id, king.id, "grudge", 0.45, e.id);
      });
    }
    for (const b of all.filter((q) => q.bastard && isParent(king, q) && adult(s, q)))
      add("legitimise", [king, b], 0.15 + sees(s, king, b) / 130 + (line.length < 2 ? 0.4 : 0), 5.8, [], () => {
        b.bastard = false;
        const e = emit(s, "legitimise", { who: [king, b, ...(heir ? [heir] : [])], heat: 6, text: "{0} makes {1} legitimate, with a place in the line." });
        if (heir) addBond(s, heir.id, b.id, "grudge", 0.55, e.id);
      });
    if (ageOf(s, king) > 45 && (king.drives.temper > 0.6 || king.drives.guile > 0.65)) {
      const v = court.filter((q) => adult(s, q) && q.id !== king.id && !isParent(king, q)).sort((a, b) => b.fame - a.fame)[int(s, 0, 3)];
      if (v) add("madness", [king, v], king.drives.temper * 0.35 + (1 - king.drives.mercy) * 0.25, 7, [], () => {
        const e = emit(s, "madness", { who: [king, v], causes: [grudgeOf(king, v)?.cause], heat: 5.5, text: say(s, ["{0} hears plots in the plumbing, and blames {1}.", "{0} accuses {1} of stealing the moon."]) });
        apply(s, king, v, king.drives.mercy < 0.4 ? "execute" : "jail", e.id, "for nothing");
      });
    }
    if (heir && adult(s, heir) && ageOf(s, king) > 50 && king.drives.ambition < 0.55)
      add("abdicate", [king, heir], 0.35 + (0.5 - king.drives.ambition) * 0.8, 7, [], () => {
        const e = emit(s, "abdicate", { who: [king, heir], heat: 7, title: "The crown is put down", text: say(s, ["{0} gives the crown to {1}, and goes fishing.", "{0} abdicates in favour of {1}."]) });
        crown(s, heir, "heir", [e.id]);
      });
    for (const p of all.filter((q) => (q.standing === "jail" || q.standing === "exile") && !isParent(q, king)))
      if (sees(s, king, p) > 5) add("pardon", [king, p], 0.1 + manners(s, king, "mercy") * 0.5, 4, [via(s, king.id)], () => { const why = s.log.filter((e) => (e.type === "jail" || e.type === "exile" || e.type === "escape") && e.who[0] === p.id || e.type === "usurp" && e.who[1] === p.id).pop(); p.standing = "free"; apply(s, king, p, "pardon", why?.id ?? -1, ""); });
  }
  if (regency) {
    const r = P(s, regency.regent), c = P(s, regency.child);
    if (r.standing === "free" && !isParent(r, c)) add("usurp", [r, c], r.drives.ambition * 0.6 + (1 - r.drives.mercy) * 0.3 - 0.15, 8.4, [regency.cause], () => {
      dropThread(s, regency);
      const e = emit(s, "usurp", { who: [r, c], houses: [r.house], causes: [regency.cause], heat: 8.4, title: "The regent keeps the crown", text: say(s, ["{0} was regent for {1}. Now {0} takes the crown.", "{0} pushes {1} off the throne and sits on it."]) });
      const gone = chance(s, 0.55);
      crown(s, r, "usurp", [e.id]);
      if (gone && alive(c)) {
        kill(s, c, "vanished", { killer: r, secret: true, causes: [e.id], heat: 6.5, text: "{0} is moved to the old tower, and never seen again." });
        addSecret(s, "murder", r.id, c.id, [r.id], e.id);
      } else {
        c.standing = "exile";
        addBond(s, c.id, r.id, "grudge", 1, e.id);
      }
    });
  }

  // ---- ambition with an army ---------------------------------------------

  // Armies are expensive. Nobody raises a second one straight away.
  if (king && !war && !lately("war", 12 * 24, () => true)) {
    for (const h of houses) {
      const head = headOf(s, h.id);
      if (!head || head === king || crownOver(s, h.id) || head.standing !== "free" || !adult(s, head) || h.id === king.house) continue;
      const hate = -opinion(s, head, king) / 100;
      add("rebel", [head, king], head.drives.ambition * 0.45 + hate * 0.4 + (h.power - H(s, king.house).power) / 160 + (regency ? 0.12 : 0) - 0.02 - (rightOf(s, king.house) - 0.35) * 0.4 - s.weary * 0.35 - (held(s, head, king.house) ? 0.25 : 0) + (s.t - s.reigns[s.reigns.length - 1].start > 60 ? 0.1 : 0), 8.6, [grudgeOf(head, king)?.cause], () => {
        const c = grudgeOf(head, king)?.cause ?? null;
        startWar(s, "rebellion", [king, head], [c]);
      });
    }
    for (const x of all.filter((q) => q.standing === "exile" && adult(s, q) && ageOf(s, q) < 66 && !lately("exile", 40, (e) => e.who[0] === q.id) && !lately("escape", 24, (e) => e.who[0] === q.id))) {
      const g = grudgeOf(x, king);
      const claim = x.crowned !== null || s.reigns.some((r) => isParent(P(s, r.who), x)) ? 0.35 : 0;
      add("return", [x, king], x.drives.ambition * 0.3 + x.drives.valour * 0.3 + (g ? g.str * 0.3 : 0) + claim - 0.38 - (held(s, x, king.house) ? 0.15 : 0), 7.8, [g?.cause], () => {
        x.standing = "free";
        const e = emit(s, "return", { who: [x, king], houses: [x.house], causes: [g?.cause], heat: 7, title: "The exile returns", text: say(s, ["{0} comes home from exile, with an army.", "{0} lands on the beach {he0} was thrown off."]) });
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
      const e = emit(s, "pretender", { who: [x, king], houses: [x.house], causes: [cause], heat: 7.8, title: "Back from the dead", text: say(s, [`A stranger says {he0} is {0}, missing since ${yearOf(s, cause !== null ? s.log[cause].t : s.t)}.`]) });
      if (!real) addSecret(s, "impostor", x.id, null, [x.id], e.id);
      if (stake(s, x.id) < 0.5 || x.drives.valour > 0.4) startWar(s, "pretender", [king, x], [e.id]);
    });
  }

  // ---- comings and goings -------------------------------------------------

  if (houses.length < 5) add("newhouse", [], (houses.length < 4 ? 0.4 : 0) + (all.length < 11 ? 0.3 : 0), 3.6, [], () => upstart(s));
  for (const x of adults) {
    if (x === king || rank(x) < 1 || rank(x) > 8 || x.house !== king?.house || ageOf(s, x) > 50 || ageOf(s, x) < 21 || betrothed(s, x.id)) continue;
    if (houses.length < 7) add("cadet", [x], x.drives.ambition * 0.5 + 0.05, 4.6, [], () => cadet(s, x));
  }
  for (const x of adults) {
    if (x === king || !single(x) || x.drives.faith < 0.66 || busyLove(x)) continue;
    add("cloister", [x], x.drives.faith * 0.5 - x.drives.ambition * 0.25, 3 + stake(s, x.id, line) * 3, [], () => {
      x.standing = "cloister";
      emit(s, "cloister", { who: [x], houses: [x.house], heat: 3 + stake(s, x.id, line) * 3, text: say(s, ["{0} gives up everything for the church.", "{0} takes holy vows."]) });
    });
  }
  for (const x of all.filter((q) => q.standing === "jail" && adult(s, q)))
    add("escape", [x], x.drives.guile * 0.35 + x.drives.valour * 0.3 - 0.05, 6, [s.log.filter((e) => e.type === "jail" && e.who[0] === x.id).pop()?.id], () => {
      const c = s.log.filter((e) => e.type === "jail" && e.who[0] === x.id).pop()?.id;
      if (chance(s, 0.2)) kill(s, x, "fall", { causes: [c], text: "{0} climbs out of the tower on a rope of sheets. It is one sheet short.", heat: 6.5 });
      else {
        x.standing = "exile";
        emit(s, "escape", { who: [x], houses: [x.house], causes: [c], heat: 6, text: say(s, ["{0} escapes the tower dressed as a washerwoman.", "{0}'s cell is empty."]) });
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
      add("death", [x], (0.2 + (1 - x.drives.guile) * 0.12) * (1 - stake(s, x.id, line) * 0.75) * (1 - Math.min(0.6, x.fame / 9)), 4.5 + stake(s, x.id, line) * 4, [], () => kill(s, x, how));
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
          const e = emit(s, "courtship", { who: [x, y], houses: [h, g], causes: [last], heat: 4, text: "{h0} and {h1} want peace. {0} and {1} are introduced." });
          addThread(s, { kind: "courtship", target: y.id, suitors: [{ who: x.id, score: 0.25 }], motive: "peace", cause: e.id });
        });
      }
    }
  }
  intrigues(s, add, line);
  barons(s, add);
  pursuits(s, add);
  add("quiet", [], 0.3, 0.6, [], () => {
    emit(s, "quiet", { heat: 0.6, text: say(s, ["A good harvest. Nobody is murdered.", "The bees do well this year.", "A new bridge opens.", "A comet is expected, and does not come.", "Taxes go up.", "It snows until April.", "The palace cat has kittens in the crown box.", "Actors put on a comedy about the royal family, and leave quickly."]) });
  });
  return out;
}

// ---- longer actions --------------------------------------------------------

export function schemeAgainst(s: Realm, by: Person, v: Person, motive: PlotMotive, causes: (Id | null)[], child?: Person) {
  const e = emit(s, "plot", {
    who: child ? [by, v, child] : [by, v], houses: [by.house, v.house], causes, heat: 5.4, secret: true,
    text: motive === "throne" ? say(s, ["{0} plots to kill {1} and move up the line.", "Only {1} stands in front of {0} now. {0} buys poison."])
      : motive === "love" ? say(s, ["{0} wants {1} dead, to marry again.", "{0} asks the cook what {1} likes to eat."])
      : motive === "heir" ? say(s, ["{0} wants {2} on the throne. {1} is in the way.", "{0} would do anything for {2}, starting with {1}."])
      : motive === "fear" ? say(s, ["{0} is afraid of {1}'s claim, and plots to end it.", "As long as {1} lives, {0} cannot sleep."])
      : say(s, ["{0} has not forgotten what {1} did, and plots revenge.", "{0} plots to kill {1}.", "{0} smiles at {1} for the first time in years.", "{0} has a list. The only name on it is {1}."]),
  });
  addThread(s, { kind: "plot", by: by.id, victim: v.id, allies: [], motive, pace: 0.02 + by.drives.guile * 0.03 + by.drives.temper * 0.02, cause: e.id });
}

/** Somebody stands up and says it. */
export function denounce(s: Realm, sec: Secret, z: Person, causes: (Id | null | undefined)[]) {
  const sub = P(s, sec.subject);
  sec.open = false;
  const o = sec.other;
  const e = emit(s, "reveal", {
    who: [z, sub, ...(o !== null ? [o] : [])], houses: [sub.house], causes, heat: 7.4, title: sec.kind === "murder" ? "Murder will out" : sec.kind === "bastard" ? "A question of blood" : sec.kind === "forgery" ? "Held up to the light" : "An impostor",
    text: sec.kind === "bastard" ? "{0} tells the whole feast that {1}'s real father is {2}."
      : sec.kind === "murder" ? "{0} tells the whole court that {1} killed {2}."
      : sec.kind === "forgery" ? say(s, ["{0} shows the whole court that {1}'s claim is a forgery. {2} never wrote a word of it.", "{0} asks {1} to sign {2}'s name again, in front of everyone."])
      : "{0} proves that {1} is not {1} at all.",
  });
  addBond(s, sub.id, z.id, "grudge", 0.8, e.id);
  if (sec.kind === "bastard") {
    unmask(s, sec, e, z);
  } else if (sec.kind === "forgery") {
    discredit(s, sec, e);
  } else if (sec.kind === "murder" && o !== null) {
    for (const q of living(s)) if (closeKin(s, q, P(s, o)) && q.id !== sub.id) addBond(s, q.id, sub.id, "grudge", 0.9, e.id);
    if (sub.id !== s.monarch) sentence(s, sub, e.id, 0.68, `for the murder of ${ref(P(s, o))}`);
    else for (const h of livingHouses(s)) shiftRel(s, h.id, sub.house, -0.3);
  } else if (sub.id !== s.monarch) sentence(s, sub, e.id, 0.8, "for wearing a dead name");
}

/** Or does not say it, for a price. */
export function squeeze(s: Realm, z: Person, sub: Person, causes: (Id | null | undefined)[]) {
  const e = emit(s, "blackmail", { who: [z, sub], houses: [z.house, sub.house], causes, heat: 5, secret: true, text: say(s, ["{0} knows {1}'s secret, and is paid to keep it.", "{0} has a quiet word with {1}, and {h0} gets richer."]) });
  H(s, z.house).power = clamp(H(s, z.house).power + 12, 0, 100);
  H(s, sub.house).power = clamp(H(s, sub.house).power - 10, 0, 100);
  addBond(s, sub.id, z.id, "grudge", 0.85, e.id);
}

/** Somebody comes home early, or is told to. */
/** Somebody else is asking too. */
export function vie(s: Realm, t: ThreadOf<"courtship">, y: Person, cause: Id) {
  const x = P(s, t.target), first = P(s, t.suitors[0].who), third = t.suitors.length > 1;
  const above = station(s, y) > station(s, first) + 0.25;
  const e = emit(s, "rival", { who: [y, x, first], houses: [y.house], causes: [cause], heat: third ? 4.2 : 3.8, text: third ? say(s, ["Now {0} is courting {1} as well. That makes three.", "{0} joins the queue for {1}."])
    : above ? say(s, ["{0} wants to marry {1} too, and is not used to waiting behind {2}.", "{0} asks {1} to dance. {2} is asked to hold the coats."])
    : allure(s, y) > allure(s, first) + 0.18 ? say(s, ["{0} wants to marry {1} too. {2} buys a mirror.", "{1} has a second suitor: {0}, who is better looking than {2}, and knows it."])
    : say(s, ["{0} wants to marry {1} too. {2} is furious.", "{1} has a second suitor: {0}. {2} sends bigger flowers."]) });
  t.suitors.push({ who: y.id, score: 0.15 });
  addBond(s, first.id, y.id, "grudge", 0.25, e.id);
}

export function catchOut(s: Realm, t: ThreadOf<"affair">, sp: Person, x: Person, y: Person, cause: Id | null = null) {
  dropThread(s, t);
  const e = emit(s, "exposed", {
    who: [sp, x, y], houses: [sp.house, y.house], causes: [cause, t.cause], heat: 6.4 + stake(s, x.id),
    text: say(s, ["{0} catches {1} with {2}.", "{0} finds a love letter from {2} to {1}.", "The whole court knows about {1} and {2}. Now {0} does too.", "{0} comes home early. {1} is with {2}.", "{2} talks in {his2} sleep about {1}. {0} is awake."]),
  });
  // Everyone starts doing sums.
  for (const q of s.secrets) {
    const c = P(s, q.subject);
    if (!isBlood(q) || ![x.id, y.id].includes(q.other!) || ![x.id, y.id].includes((c.trueMother ?? c.mother)!)) continue;
    q.clue = clamp((q.clue ?? 0) + 0.45);
    (q.hunch ??= {})[sp.id] = clamp((q.hunch[sp.id] ?? 0) + 0.4);
  }
  unionOf(s, x)!.love = 0.05;
  addBond(s, sp.id, y.id, "grudge", 0.75, e.id);
  addBond(s, sp.id, x.id, "grudge", 0.45, e.id);
  if (sp.id === s.monarch) sentence(s, y, e.id, 0.5, `for loving ${ref(x)}`);
  else if (x.id === s.monarch && chance(s, 0.4)) annul(s, x, sp, e.id);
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
    text: kids ? say(s, ["{0} ends the marriage to {1}. The children stay.", "{0} sets {1} aside, and keeps the children."])
      : say(s, ["{0} sets {1} aside for want of an heir.", "{0} ends the marriage. {1} goes home to {h1}."]),
  });
  addBond(s, sp.id, x.id, "grudge", 0.8, e.id);
  shiftRel(s, x.house, sp.house, -0.55);
}

export function duel(s: Realm, a: Person, b: Person, cause: Id, why: string, over: Person | null) {
  const aWins = chance(s, 0.5 + (a.drives.valour - b.drives.valour) * 0.6);
  const [w, l] = aWins ? [a, b] : [b, a];
  const e = emit(s, "duel", { who: over ? [a, b, over] : [a, b], houses: [a.house, b.house], causes: [cause], heat: 5.6, text: `{0} and {1} fight a duel ${why}.` });
  if (chance(s, 0.38)) kill(s, l, "duel", { killer: w, causes: [e.id], text: say(s, ["{1} kills {0} in the duel.", "{0} slips on the wet grass. {1} does not wait."]) });
  else {
    l.scar = true;
    emit(s, "maimed", { who: [l, w], causes: [e.id], heat: 3.6, text: say(s, ["{1} wins the duel, and scars {0}.", "{0} loses the duel to {1}, and part of an ear."]) });
    addBond(s, l.id, w.id, "grudge", 0.5, e.id);
  }
}

function tourney(s: Realm, a: Person, b: Person) {
  const w = chance(s, 0.5 + (a.drives.valour - b.drives.valour) * 0.5) ? a : b;
  const l = w === a ? b : a;
  const e = emit(s, "tourney", { who: [w, l], houses: [w.house, l.house], heat: 3.4, text: say(s, ["{0} knocks {1} off a horse at the tourney.", "{0} beats {1} at the tourney."]) });
  w.fame += 1;
  const king = s.monarch !== null ? P(s, s.monarch) : null;
  if (king && chance(s, 0.5)) gather(s, headOf(s, king.house) ?? king, e.id, 2, false, living(s).filter((p) => p.standing === "free"));
  w.drives.charm = clamp(w.drives.charm + 0.06);
  if (chance(s, 0.13)) kill(s, l, "tourney", { killer: w, causes: [e.id] });
  else if (l.drives.temper > 0.6) addBond(s, l.id, w.id, "grudge", 0.35, e.id);
}

function plague(s: Realm) {
  s.lastPlague = s.t;
  const e = emit(s, "plague", { heat: 8, title: "Plague", text: say(s, ["Plague arrives by ship.", "The rats die first. Then the plague reaches the palace."]) });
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
  if (lords.length) { const h = pick(s, lords); kinds.push({ test: { kind: "house", house: h.id }, text: "The next new family on the throne will be {h0}.", who: [], houses: [h.id] }); }
  kinds.push({ test: { kind: "kin", who: king.id }, text: "{0} will be killed by family.", who: [king], houses: [] });
  if (heir) kinds.push({ test: { kind: "never", who: heir.id }, text: "{0} will never wear the crown.", who: [heir], houses: [] });
  kinds.push({ test: { kind: "crowns", count: 3, since: s.t }, text: "Three people will wear the crown within ten years.", who: [], houses: [] });
  kinds.push({ test: { kind: "outcast" }, text: "A bastard or an exile will take the throne.", who: [], houses: [] });
  const last = [...s.log].reverse().find((e) => e.type === "prophecy");
  const k = pick(s, kinds.filter((x) => !last?.text.includes(x.text.slice(4, 18))));
  const e = emit(s, "prophecy", { who: k.who, houses: k.houses, heat: 5.4, title: "A prophecy", text: k.text });
  addThread(s, { kind: "prophecy", text: e.text, test: k.test, expires: s.t + 12 * (k.test.kind === "crowns" ? 10 : 45), cause: e.id });
}

export function upstart(s: Realm, quiet = false, where: Region | null = null, cause: Id | null = null) {
  const r = where ?? (quiet ? null : foothold(s));
  const h = addHouse(s, { power: range(s, 20, 46) });
  const like = freshGenes(s);
  const f = addPerson(s, { house: h.id, age: range(s, 30, 44), like });
  const e = quiet ? null : emit(s, "newhouse", {
    who: [f], houses: [h], causes: [cause], heat: 4, title: `House ${h.name}`,
    text: where ? say(s, [`{0} led the crowd in ${r$(where)}, and now leads the place. Meet {h0}.`, `${r$(where)} picks a lord of its own: {0}, a miller. {h0} is a noble house now.`, `{0} was a blacksmith last week. ${r$(where)} is {h0} land now.`]) : say(s, ["{0} buys a castle and a coat of arms. {h0} is a noble house now.", "{0} saves a royal hunting dog, and is made a lord. {h0} rises.", "{h0} comes down from the north, led by {0}.", "{0} lends the crown money, and is paid in titles. Meet {h0}.", "{0} finds silver, and founds {h0}.", "{0} was a pirate, and is now a lord. Meet {h0}."]),
  });
  if (r && e) take(s, r, h.id, e);
  const n = int(s, 1, 2);
  for (let i = 0; i < n; i++) {
    const age = range(s, 17, 27);
    addPerson(s, { house: h.id, age: i === 0 ? ageOf(s, f) - range(s, 2, 8) : age, like });
  }
  return { h, f, e };
}

function foreignSuitor(s: Realm, x: Person) {
  // Somebody they half remember is better than a stranger.
  const old = summon(s, (q) => q.sex !== x.sex && q.union === null && !related(s, q.id, x.id) && Math.abs(ageOf(s, q) - ageOf(s, x)) < 13);
  if (old) {
    const e = emit(s, "courtship", { who: [old, x], houses: [old.house], heat: 3.8, text: say(s, ["{0} of {h0} comes back to court, and notices {1}.", "{0} comes back from the country to court {1}."]) });
    const t = threadsOf(s, "courtship").find((q) => q.target === x.id);
    if (t) t.suitors.push({ who: old.id, score: 0.2 });
    else addThread(s, { kind: "courtship", target: x.id, suitors: [{ who: old.id, score: 0.2 }], motive: "love", cause: e.id });
    return;
  }
  const h = addHouse(s, { power: range(s, 25, 55) });
  const like = freshGenes(s);
  const y = addPerson(s, { house: h.id, sex: x.sex === "m" ? "f" : "m", age: Math.max(18, ageOf(s, x) + range(s, -6, 6)), like });
  addPerson(s, { house: h.id, age: Math.max(18, ageOf(s, y) + range(s, -5, 7)), like });
  const e = emit(s, "newhouse", { who: [y, x], houses: [h], heat: 4.4, title: `House ${h.name}`, text: say(s, ["{0} of {h0} arrives from abroad to court {1}.", "A foreign ship brings {0} of {h0}, and gifts for {1}."]) });
  const t = threadsOf(s, "courtship").find((q) => q.target === x.id);
  if (t) t.suitors.push({ who: y.id, score: 0.2 });
  else addThread(s, { kind: "courtship", target: x.id, suitors: [{ who: y.id, score: 0.2 }], motive: "crown", cause: e.id });
}
