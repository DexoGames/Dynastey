import {
  addBond, addThread, adult, ageOf, alive, bond, chest, dropThread, emit, H, headOf, houseRel, isParent, living, livingHouses, opinion, P, shiftRel, siblings, spouseOf, threadsOf, ref
} from "./realm";
import { chance, clamp, range } from "./rng";
import { crown, say, sentence } from "./acts";
import { hiddenRoyal, unmask } from "./blood";
import { forswear, held, sworn, vow } from "./vows";
import { startWar } from "./war";
import { lineOfSuccession } from "./succession";
import { outranks, rightOf } from "./right";
import type { Ground, Id, Person, Realm, ThreadOf } from "./types";

export interface Claim { ground: Ground; str: number }

/** Why somebody might honestly believe the crown is theirs. The law is only one opinion. */
export function claimOf(s: Realm, p: Person, k: Person, line: Id[]): Claim | null {
  if (p.id === k.id || !alive(p) || p.standing === "cloister" || p.standing === "away" || isParent(p, k) || isParent(k, p) || spouseOf(s, p)?.id === k.id) return null;
  const out: Claim[] = [];
  const add = (ground: Ground, str: number) => out.push({ ground, str: clamp(str) });
  const rank = line.indexOf(p.id), royal = [p.father, p.mother].map((x) => (x === null ? null : P(s, x))).filter((x): x is Person => !!x && x.crowned !== null);
  const grown = adult(s, p);
  if (p.crowned !== null) add("deposed", 0.72);
  if (rank >= 0 && rank < 9 && ageOf(s, k) < 16 && grown) add("child", 0.5 + (16 - ageOf(s, k)) * 0.014 - rank * 0.025);
  if (royal.length && !p.bastard) {
    if (siblings(p, k)) {
      if (Math.abs(p.born - k.born) < 2) add("twin", 0.5);
      else if (p.born < k.born) add("elder", p.sex === "m" || k.sex === "f" ? 0.62 : 0.46);
      else if (p.sex === "m" && k.sex === "f") add("son", 0.44);
    } else if (![k.father, k.mother].some((x) => x !== null && P(s, x).crowned !== null)) add("parent", 0.6);
    else if (royal.some((r) => [k.father, k.mother].some((x) => x !== null && (P(s, x).father === r.id || P(s, x).mother === r.id)))) add("nearer", 0.38);
    else if (k.house !== p.house) add("parent", 0.46);
  }
  if ((rank >= 0 && rank < 8 || royal.length) && (k.doubt > 0.25 || k.bastard)) add("blood", 0.24 + k.doubt * 0.6);
  const born = hiddenRoyal(s, p);
  if (born && grown && born.other !== k.id && p.trueMother !== k.id) add("hidden", 0.5);
  if (p.paper && grown) add("paper", p.paper.str);
  if (k.hollow !== undefined && grown && (rank >= 0 || royal.length || headOf(s, p.house)?.id === p.id && rightOf(s, p.house) > 0.12)) add("false", 0.62 - Math.max(0, rank) * 0.02);
  // The realm remembers who used to do this, and sometimes it remembers fondly.
  if (p.house !== k.house && rightOf(s, p.house) > 0.26 && grown && headOf(s, p.house)?.id === p.id) add("old", 0.2 + rightOf(s, p.house) * 0.75);
  const sp = spouseOf(s, p);
  if (sp && !out.length && grown) {
    const theirs = sp.crowned === null ? claimOf2(s, sp, k, line) : null;
    if (theirs && theirs.str > 0.4) add("spouse", theirs.str * 0.62);
  }
  return out.sort((a, b) => b.str - a.str)[0] ?? null;
}
/** One step only, so that two spouses do not argue each other onto the throne for ever. */
const claimOf2 = (s: Realm, p: Person, k: Person, line: Id[]): Claim | null => { const u = p.union; p.union = null; const c = claimOf(s, p, k, line); p.union = u; return c; };

const WHY: Record<Ground, string[]> = {
  old: ["{0}'s family used to rule here. People still toast them.", "{0} finds the old family crown in a cupboard. {1} has the new one."],
  child: ["{1} is a child. {0} is next in line and is not.", "{0} thinks the realm needs an adult. {0} is an adult."],
  elder: ["{0} was born first. {1} was crowned first.", "{0} is the elder, and starts saying so in public."],
  twin: ["Which twin was born first? {0} remembers it differently from {1}."],
  son: ["{0} does not see why a sister should rule.", "{0} says the crown should go to a son."],
  nearer: ["{0} is a monarch's child. {1} is only a grandchild.", "{0} is nearer the old blood than {1}, and has a chart to prove it."],
  parent: ["{0}'s parent wore that crown. {1}'s did not.", "{0} grew up in the palace {1} now sleeps in, and wants it back."],
  deposed: ["{0} was crowned once, and never agreed to stop.", "{0} still signs letters as monarch."],
  blood: ["{0} repeats the rumour: {1} is not of the blood.", "{0} says there is no royal blood in {1} at all."],
  hidden: ["{0} knows whose child {he0} really is, and what that is worth.", "{0} is of the old blood. Nobody else knows it yet."],
  paper: ["{0} has a letter that says the crown is {his0}. It smells of new ink.", "{0} shows a few friends a very old letter, written recently."],
  false: ["{1}'s crown rests on a forged letter. {0} is not going to let that go.", "If anybody can write themself a crown, {0} would like one too."],
  spouse: ["{0} claims the throne through marriage.", "{0} married a claim, and means to use it."],
};

export function press(s: Realm, p: Person, k: Person, c: Claim, maker: Person | null, causes: (Id | null | undefined)[]) {
  const e = emit(s, "claim", {
    who: maker ? [p, k, maker] : [p, k], houses: maker ? [maker.house, p.house] : [p.house], causes, heat: 5.8, secret: true,
    text: maker ? say(s, ["{2} wants {0} on the throne instead of {1}, and starts asking around.", "{2} made plans before. The new plan is {0}, and the end of {1}."]) : say(s, WHY[c.ground]),
  });
  const backers = maker && maker.house !== p.house ? [maker.house] : [];
  addThread(s, { kind: "claim", by: p.id, against: k.id, maker: maker?.id ?? null, ground: c.ground, str: c.str, backers, pace: 0.022 + p.drives.ambition * 0.02 + (maker ? 0.014 : 0), cause: e.id });
}

/** Whoever is wearing the crown hears that somebody else has been trying it on. */
export function foilClaim(s: Realm, t: ThreadOf<"claim">, cause: Id | null = null) {
  const p = P(s, t.by), k = P(s, t.against);
  dropThread(s, t);
  const e = emit(s, "foiled", { who: [p, k], causes: [cause, t.cause], heat: 6, text: say(s, ["{1} learns that {0} has been counting supporters.", "A list of {0}'s friends reaches {1}."]) });
  addBond(s, k.id, p.id, "grudge", 0.6, e.id);
  // The quick ones are already on a boat.
  if (p.drives.guile > 0.55 && chance(s, 0.6) && p.standing === "free") { p.standing = "exile"; emit(s, "exile", { who: [p, k], houses: [p.house], causes: [e.id], heat: 4.6, text: "{0} is over the sea before {1}'s men arrive." }); addBond(s, p.id, k.id, "grudge", 0.6, e.id); }
  else sentence(s, p, e.id, 0.5, `for claiming ${ref(k)}'s crown`);
}

export function tickClaim(s: Realm, t: ThreadOf<"claim">) {
  const p = P(s, t.by), k = P(s, t.against);
  if (!alive(p) || !alive(k) || s.monarch !== k.id || p.standing === "cloister" || p.standing === "jail" || threadsOf(s, "war").length) return dropThread(s, t);
  t.backers = t.backers.filter((h) => H(s, h).fallen === null && h !== k.house && h !== p.house);
  t.progress = clamp(t.progress + t.pace * range(s, 0.5, 1.5));
  const regent = threadsOf(s, "regency")[0];
  const wits = regent ? P(s, regent.regent).drives.guile : k.drives.guile;
  if (t.progress > 0.2 && chance(s, 0.003 + wits * 0.011 + t.backers.length * 0.0025 - p.drives.guile * 0.004)) {
    foilClaim(s, t);
    return;
  }
  if (chance(s, 0.085 + Math.min(0.08, chest(s, p.id) * 0.0012))) recruit(s, t, p, k);
  if (t.progress >= 1) { dropThread(s, t); challenge(s, t, p, k); }
}

/** A lord listens to a claim. Affection, resentment, honour and arithmetic all get a vote. */
export function lean(s: Realm, h: Id, p: Person, k: Person, str: number): number {
  const q = headOf(s, h);
  if (!q || !adult(s, q)) return -99;
  const word = sworn(s, q.id, k.id);
  return opinion(s, q, p) - opinion(s, q, k) + (houseRel(s, h, p.house) - houseRel(s, h, k.house)) * 26 + str * 34 + outranks(s, p.house, k.house) * 34 - (word ? 8 + q.honour * 34 : 0) - (held(s, q, k.house) ? 22 : 0) - q.honour * 12 + Math.min(26, chest(s, p.id) * 0.3) * (1.2 - q.honour);
}
function recruit(s: Realm, t: ThreadOf<"claim">, p: Person, k: Person) {
  const x = livingHouses(s).filter((h) => h.id !== p.house && h.id !== k.house && !t.backers.includes(h.id)).map((h) => ({ h, v: lean(s, h.id, p, k, t.str) + range(s, -14, 14) })).sort((a, b) => b.v - a.v)[0];
  if (!x || x.v < 12) return;
  const q = headOf(s, x.h.id)!, word = sworn(s, q.id, k.id);
  t.backers.push(x.h.id);
  t.progress = clamp(t.progress + 0.06, 0, 0.98);
  if (word) {
    const e = emit(s, "oathbreak", { who: [q, k, p], houses: [x.h], causes: [word.event, t.cause], heat: 5.6, secret: true, text: say(s, ["{0} swore to stand by {1}, and is now standing by {2}.", "{0} breaks an oath to {1}. {2} had the better offer."]) });
    forswear(s, word, e.id);
  } else emit(s, "backing", { who: [q, p, k], houses: [x.h], causes: [t.cause, bond(s, q.id, k.id, "grudge")?.cause], heat: 3.8, secret: true, text: say(s, ["{h0} quietly backs {1}.", "{0} promises {1} men when the time comes.", "{0} is with {1} now. {2} does not know."]) });
}

function challenge(s: Realm, t: ThreadOf<"claim">, p: Person, k: Person) {
  const mine = H(s, p.house).power * (p.house === k.house ? 0.45 : 1) + t.backers.reduce((n, h) => n + H(s, h).power * 0.75, 0) + Math.min(50, chest(s, p.id) * 0.4);
  const loyal = livingHouses(s).filter((h) => h.id !== k.house && h.id !== p.house && !t.backers.includes(h.id) && (lean(s, h.id, p, k, t.str) < -18 || sworn(s, headOf(s, h.id)?.id ?? -1, k.id)));
  const theirs = H(s, k.house).power * (p.house === k.house ? 0.6 : 1) + loyal.reduce((n, h) => n + H(s, h.id).power * 0.6, 0);
  const odds = (mine / Math.max(1, theirs)) * (1 + outranks(s, p.house, k.house) * 0.5), nerve = p.drives.ambition * 0.5 + p.drives.valour * 0.5;
  if (odds * (0.7 + nerve) < 0.8) {
    const e = emit(s, "claim", { who: [p, k], causes: [t.cause], heat: 3, text: say(s, ["{0} counts supporters, stops at one, and lets it go for now.", "Nobody will march for {0}. {1} never hears about it."]) });
    addBond(s, p.id, k.id, "grudge", 0.4, e.id);
    return;
  }
  p.standing = "free";
  const e = emit(s, "challenge", { who: [p, k], houses: [p.house, ...t.backers], causes: [t.cause], heat: 8, title: "The better claim", text: say(s, ["{0} tells the whole court that {1}'s crown is on the wrong head.", "{0} claims the throne out loud. {1} has to answer."]) });
  const born = hiddenRoyal(s, p);
  if (born) {
    const o = P(s, born.other!), m = p.trueMother !== null ? P(s, p.trueMother) : null, q = m && m.crowned !== null && o.crowned === null ? m : o;
    unmask(s, born, emit(s, "reveal", { who: [p, k, q], houses: [p.house], causes: [e.id, born.event], heat: 7, title: "A question of blood", text: say(s, ["{0} has one more thing to tell {1}: {he0} is {2}'s child.", "{0} shows {1} a letter in {2}'s hand. It begins: my dear child."]) }), p);
  }
  addBond(s, k.id, p.id, "grudge", 0.6, e.id);
  const young = !adult(s, k), firm = k.drives.valour * 0.6 + k.drives.ambition * 0.4;
  if (odds > (young ? 1.15 : 1.9) - (young ? 0 : (0.5 - firm) * 0.8)) {
    const d = emit(s, "deposed", { who: [k, p], houses: [p.house], causes: [e.id], heat: 7.6, title: "Put aside", text: young ? "Nobody will fight for a child. {0} is put aside, and {1} takes the crown." : say(s, ["Nobody comes when {0} calls. The crown goes to {1} without a fight.", "{0} looks out at {1}'s army, and hands over the crown."]) });
    dethrone(s, k, p, d.id);
    crown(s, p, "usurp", [d.id, e.id]);
    thank(s, p, t.backers, t.maker, d.id);
    return;
  }
  // A cold bargain: keep the crown for life, and promise it away.
  if (!young && odds > 0.75 && k.drives.guile + k.drives.mercy > 1 && chance(s, 0.75)) {
    s.law = "chosen";
    s.chosenHeir = p.id;
    p.disinherited = false;
    const own = lineOfSuccession(s).map((i) => P(s, i)).find((q) => q.id !== p.id && isParent(k, q));
    const a = emit(s, "accord", { who: own ? [k, p, own] : [k, p], causes: [e.id], heat: 6.8, title: "A bargain", text: own ? "{0} keeps the crown for life. After that it goes to {1}, not to {2}." : "{0} keeps the crown for life. After that it goes to {1}." });
    if (own) { addBond(s, own.id, p.id, "grudge", 0.75, a.id); addBond(s, own.id, k.id, "grudge", 0.4, a.id); }
    return;
  }
  startWar(s, "claim", [k, p], [e.id], [loyal.map((h) => h.id), t.backers], t.maker);
}

/** What happens to a crowned head with no crown depends entirely on who took it. */
export function dethrone(s: Realm, k: Person, by: Person, cause: Id) {
  if (!alive(k)) return;
  if (!adult(s, k)) { k.standing = "free"; k.ward = by.house === k.house ? null : by.house; addBond(s, k.id, by.id, "grudge", 0.8, cause); return; }
  const m = by.drives.mercy + opinion(s, by, k) / 200;
  k.standing = m > 0.6 ? "free" : m > 0.4 ? "exile" : "jail";
  addBond(s, k.id, by.id, "grudge", 0.85, cause);
  if (m > 0.6) shiftRel(s, k.house, by.house, 0.1);
}

/** Nobody hands over a crown for nothing. */
export function thank(s: Realm, k: Person, houses: Id[], maker: Id | null, cause: Id) {
  const best = houses.filter((h) => { const q = headOf(s, h); return h !== k.house && H(s, h).fallen === null && q && !isParent(k, q); }).sort((a, b) => H(s, b).power - H(s, a).power)[0];
  const who = maker !== null && alive(P(s, maker)) ? P(s, maker) : best !== undefined ? headOf(s, best) : null;
  if (who && who.id !== k.id && who.house !== k.house) vow(s, "favour", k, who, cause, { size: 0.7, due: s.t + Math.round(range(s, 36, 90)) });
}

/** Everybody alive who could make trouble, best claim first. */
export const claimants = (s: Realm, k: Person, line: Id[]) =>
  living(s).map((p) => ({ p, c: claimOf(s, p, k, line) })).filter((x): x is { p: Person; c: Claim } => !!x.c && x.c.str > 0.3).sort((a, b) => b.c.str - a.c.str);
