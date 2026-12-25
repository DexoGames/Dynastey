import { addBond, adult, alive, chest, coinOf, dropThread, emit, GENE_KEYS, H, headOf, isParent, livingHouses, opinion, P, shiftRel, threadsOf } from "./realm";
import { clamp } from "./rng";
import { addSecret, say, sentence } from "./acts";
import { claimOf } from "./claims";
import { want } from "./aims";
import type { Add } from "./storylets";
import type { Happening, Id, Person, Realm, Secret } from "./types";

/**
 * A claim only has to be believed. Anybody who wants a crown and has no reason
 * to have it can write themself one: a dead monarch's will, or a dead monarch.
 * It works exactly as well as the real thing until somebody holds it up to the
 * light, and whoever has done that and said nothing owns the person holding it.
 */
const like = (a: Person, b: Person) => 1 - clamp(GENE_KEYS.reduce((n, k) => n + Math.abs(a.genes[k] - b.genes[k]), 0) / GENE_KEYS.length * 2.4);

/** The dead monarch it would be easiest to put words in the mouth of. */
function ghost(s: Realm, y: Person): { of: Person; blood: boolean; str: number } | null {
  const out: { of: Person; blood: boolean; str: number }[] = [];
  for (const r of s.reigns.slice(-5)) {
    const of = P(s, r.who);
    if (alive(of) || of.id === s.monarch || isParent(of, y) || s.t - of.died! > 12 * 45) continue;
    const age = (y.born - of.born) / 12, years = (s.t - of.died!) / 12;
    if (age > 16 && age < 60 && of.died! >= y.born && of.sex === "m" && y.father !== of.id) out.push({ of, blood: true, str: 0.3 + like(of, y) * 0.34 });
    out.push({ of, blood: false, str: 0.42 - years * 0.006 + (y.house === of.house ? 0.08 : 0) });
  }
  return out.sort((a, b) => b.str - a.str)[0] ?? null;
}

export function papers(s: Realm, add: Add, line: Id[]) {
  const k = s.monarch !== null ? P(s, s.monarch) : null;
  if (!k || threadsOf(s, "war").length || s.log.slice(-500).some((e) => e.type === "forge" && s.t - e.t < 12 * 18) || s.secrets.some((x) => x.kind === "forgery" && x.open && alive(P(s, x.subject)))) return;
  for (const a of s.aims) {
    if (a.kind !== "crown" && a.kind !== "raise") continue;
    const x = P(s, a.who), y = a.kind === "raise" ? P(s, a.about!) : x;
    if (x.standing === "jail" || x.standing === "cloister" || y.standing === "jail" || y.standing === "cloister" || x.id === k.id || y.id === k.id || !alive(y) || !adult(s, y) || y.paper || line.indexOf(y.id) === 0 || isParent(k, y) || isParent(y, k)) continue;
    // Nobody believes a second letter about somebody once the first was shown to be false.
    if (s.secrets.some((q) => q.kind === "forgery" && q.subject === y.id)) continue;
    const c = claimOf(s, y, k, line);
    if (c && c.str > 0.42) continue;
    const g = ghost(s, y);
    if (!g) continue;
    add("forge", x === y ? [x, k] : [x, k, y], x.drives.guile * 0.58 + x.drives.ambition * 0.22 + a.grip * 0.2 - x.honour * 0.42 - x.drives.faith * 0.16 + Math.min(0.12, chest(s, y.id) * 0.002), 5.2, [a.cause, coinOf(s, y.id)], () => {
      const own = x === y;
      const e = emit(s, "forge", {
        who: own ? [x, g.of] : [x, g.of, y], houses: [y.house], causes: [a.cause, coinOf(s, y.id)], heat: 5.6, secret: true, title: "The ink is wet",
        text: g.blood ? (own ? say(s, ["{0} remembers being {1}'s child. Nobody else does.", "{0} writes a love letter from {1} to {his0} own mother."]) : say(s, ["{0} tells {2} that {his2} real father was {1}. It is not true.", "{0} writes {2} a new father: {1}."]))
          : own ? say(s, ["{0} finds {1}'s last will. The ink is still wet.", "{0} practises {1}'s signature until it is better than {1}'s."]) : say(s, ["{0} writes a new will for {1}. {2} is in it.", "{1} is dead, but {0} can still do {his1} handwriting. {2} gets the crown."]),
      });
      y.paper = { by: x.id, str: clamp(g.str + x.drives.guile * 0.16) };
      addSecret(s, "forgery", y.id, g.of.id, [x.id], e.id);
    });
  }
}

/** Held up to the light. What happens next depends on who was lying, and who was lied to. */
export function discredit(s: Realm, x: Secret, e: Happening) {
  const y = P(s, x.subject), by = y.paper ? P(s, y.paper.by) : y;
  delete y.paper;
  for (const t of threadsOf(s, "claim")) if (t.by === y.id && t.ground === "paper") dropThread(s, t);
  const fool = by.id !== y.id && !x.known.includes(y.id);
  by.honour = clamp(by.honour - 0.3);
  if (fool && alive(by)) {
    const f = emit(s, "fooled", { who: [y, by], houses: [y.house], causes: [e.id], heat: 5, text: say(s, ["{0} believed every word of it. {1} wrote every word of it.", "{0} asks {1} who {he0} is, then. {1} has no answer."]) });
    addBond(s, y.id, by.id, "grudge", 0.85, f.id);
    want(s, y, "ruin", null, by.id, 0.5 + y.drives.temper * 0.3, [f.id]);
  }
  if (y.id === s.monarch) {
    // The crown stays where it is. So does the question.
    y.hollow = e.id;
    const h = H(s, y.house);
    h.right = clamp(h.right - 0.24);
    for (const q of livingHouses(s)) { shiftRel(s, q.id, y.house, -0.15); const l = headOf(s, q.id); if (l && l.id !== y.id && l.drives.ambition > 0.55 && opinion(s, l, y) < 10) want(s, l, "crown", null, y.id, 0.3 + l.drives.ambition * 0.4, [e.id]); }
    if (fool && alive(by)) sentence(s, by, e.id, 0.6, "for writing it");
  } else if (fool ? alive(by) : alive(y)) sentence(s, fool ? by : y, e.id, 0.5, y.id === by.id || fool ? "for forging a dead monarch's hand" : "for a claim that was made of paper");
}
