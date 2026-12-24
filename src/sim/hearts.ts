import { addBond, addThread, ageOf, alive, bond, closeKin, compat, emit, opinion, P, related, spouseOf, threadsOf, unionOf } from "./realm";
import { clamp } from "./rng";
import { canMarry, say, stake } from "./acts";
import { want } from "./aims";
import type { Add } from "./storylets";
import type { Id, Person, Realm } from "./types";

/**
 * Love does not ask first. It can go one way, or to somebody who is looking at
 * somebody else, and then there are three people in it. What they each do about
 * it is up to them.
 */
const feels = (s: Realm, a: Id, b: Id) => bond(s, a, b, "love")?.str ?? 0;

/** Everybody somebody is with, wants, or is being asked to want. */
export function others(s: Realm, b: Person): Person[] {
  const out = new Set<Id>(), sp = spouseOf(s, b);
  if (sp) out.add(sp.id);
  for (const x of s.bonds) if (x.a === b.id && x.kind === "love" && x.str > 0.35) out.add(x.b);
  for (const t of s.threads) {
    if (t.kind === "courtship" && t.target === b.id) for (const q of t.suitors) out.add(q.who);
    if (t.kind === "affair" && (t.a === b.id || t.b === b.id)) out.add(t.a === b.id ? t.b : t.a);
    if (t.kind === "betrothal" && (t.a === b.id || t.b === b.id)) out.add(t.a === b.id ? t.b : t.a);
  }
  return [...out].map((id) => P(s, id)).filter((p) => alive(p) && p.standing === "free");
}

export function hearts(s: Realm, add: Add, adults: Person[], line: Id[]) {
  const lately = (types: string[], months: number, a: Id, b?: Id) => { for (let i = s.log.length - 1; i >= 0 && s.t - s.log[i].t < months; i--) if (types.includes(s.log[i].type) && s.log[i].who[0] === a && (b === undefined || s.log[i].who.includes(b))) return true; return false; };
  const known = (p: Person) => p.fame > 2 || stake(s, p.id, line) > 0.3;

  for (const a of adults) {
    if (a.drives.passion < 0.42 || ageOf(s, a) > 55 || s.bonds.some((x) => x.a === a.id && x.kind === "love" && x.str > 0.3 && alive(P(s, x.b)) && x.b !== spouseOf(s, a)?.id)) continue;
    // Whoever is nicest to look at, whether or not they have noticed.
    const b = adults.filter((q) => q.id !== a.id && q.id !== spouseOf(s, a)?.id && !related(s, a.id, q.id) && Math.abs(ageOf(s, q) - ageOf(s, a)) < 16 && ageOf(s, q) < 52 && opinion(s, a, q) > -5 && (q.sex !== a.sex || (a.id * 7 + 3) % 11 === 0))
      .map((q) => ({ q, v: q.drives.charm * 0.8 + compat(a, q) * 0.5 + (others(s, q).length ? 0.1 : 0) })).sort((x, y) => y.v - x.v)[0]?.q;
    if (!b || !known(a) && !known(b) || lately(["longing"], 120, a.id)) continue;
    add("longing", [a, b], a.drives.passion * 0.6 + (spouseOf(s, a) ? (0.4 - (unionOf(s, a)?.love ?? 0.4)) * 0.4 : 0.05) - a.drives.faith * 0.1 - 0.06, 2.7, [], () => {
      const taken = others(s, b).find((q) => q.id !== a.id);
      const e = emit(s, "longing", { who: taken ? [a, b, taken] : [a, b], houses: [a.house], heat: 2.7, secret: true, text: taken ? say(s, ["{0} is in love with {1}. {1} is with {2}.", "{0} learns {1}'s favourite song. {1} hums it to {2}."]) : say(s, ["{0} keeps finding reasons to walk past {1}'s window.", "{0} is in love with {1}, and tells the horse.", "{0} writes to {1} every night. The letters stay in the drawer."]) });
      addBond(s, a.id, b.id, "love", 0.5 + a.drives.passion * 0.3, e.id);
    });
  }

  for (const x of s.bonds) {
    if (x.kind !== "love" || x.str < 0.4) continue;
    const a = P(s, x.a), b = P(s, x.b);
    if (!alive(a) || !alive(b) || a.standing !== "free" || b.standing !== "free" || closeKin(s, a, b) && spouseOf(s, a)?.id !== b.id || !adults.includes(a) || !adults.includes(b)) continue;
    for (const c of others(s, b)) {
      if (c.id === a.id || closeKin(s, a, c) && spouseOf(s, a)?.id === c.id || !known(a) && !known(b)) continue;
      const g = bond(s, a.id, c.id, "grudge"), both = feels(s, c.id, b.id) > 0.35;
      if ((g?.str ?? 0) < 0.35 && !lately(["jealous"], 60, a.id, c.id))
        add("jealous", [a, c, b], a.drives.temper * 0.3 + a.drives.passion * 0.4 + x.str * 0.15 - a.drives.mercy * 0.2, 3.9, [x.cause, bond(s, b.id, c.id, "love")?.cause], () => {
          const e = emit(s, "jealous", { who: [a, c, b], houses: [a.house, c.house], causes: [x.cause, bond(s, b.id, c.id, "love")?.cause], heat: 3.9, text: say(s, ["{0} watches {2} laugh at something {1} said, and breaks a glass.", "{0} counts how many times {2} looks at {1}.", "{0} asks {2} what {1} has that {he0} has not. {2} starts a list.", "{0} is polite to {1} all evening. It is frightening."]) });
          addBond(s, a.id, c.id, "grudge", 0.4 + a.drives.temper * 0.35, e.id);
          want(s, a, "wed", b.id, c.id, 0.3 + x.str * 0.25 + a.drives.passion * 0.25, [e.id]);
        });
      // Two people in love with the same one. Sooner or later they have to say.
      if (both && a.id < c.id && !lately(["choose"], 120, b.id)) {
        const sp = spouseOf(s, b), worth = (q: Person) => opinion(s, b, q) / 100 * (0.4 + b.drives.passion * 0.6) + stake(s, q.id, line) * b.drives.ambition * 0.5 + (sp?.id === q.id ? b.honour * 0.4 + b.drives.faith * 0.2 : 0);
        const [w, l] = worth(a) >= worth(c) ? [a, c] : [c, a], causes = [bond(s, w.id, l.id, "grudge")?.cause, bond(s, l.id, w.id, "grudge")?.cause, x.cause];
        add("choose", [b, w, l], 0.42 + b.drives.valour * 0.2 + b.honour * 0.2 - b.drives.guile * 0.2, 5, causes, () => {
          const e = emit(s, "choose", { who: [b, w, l], houses: [b.house], causes, heat: 5, text: sp?.id === l.id ? say(s, ["{0} takes off {2}'s ring, and goes to find {1}.", "{0} tells {2} it is {1}. It has been {1} for a while."]) : sp?.id === w.id ? say(s, ["{0} tells {2} to stop writing, and goes home to {1}.", "{2} asks {0} to leave {1}. {0} shuts the window."]) : say(s, ["{0} sends back {2}'s letters, and keeps {1}'s.", "{0} has to choose. {2} rides home alone.", "{1} and {2} both ask. {0} takes {1}'s hand."]) });
          addBond(s, b.id, w.id, "love", 0.5, e.id);
          for (const y of s.bonds) if (y.a === b.id && y.b === l.id && y.kind === "love") y.str *= 0.3;
          const u = unionOf(s, b);
          if (u && sp?.id === l.id) u.love = 0.06;
          // Some bow out. Some do not.
          const calm = l.drives.mercy * 0.5 + l.honour * 0.3 - l.drives.temper * 0.4 - l.drives.passion * 0.15;
          for (const y of s.bonds) if (y.a === l.id && y.b === b.id && y.kind === "love") y.str *= calm > 0.2 ? 0.4 : 0.8;
          if (calm < 0.2) { addBond(s, l.id, w.id, "grudge", 0.55, e.id); if (calm < 0) addBond(s, l.id, b.id, "grudge", 0.45, e.id); want(s, l, calm < 0 ? "ruin" : "wed", calm < 0 ? null : b.id, w.id, 0.42 + l.drives.temper * 0.3, [e.id]); }
          l.drives.passion = clamp(l.drives.passion - 0.06);
          const free = (p: Person) => !s.threads.some((t) => (t.kind === "affair" && (t.a === p.id || t.b === p.id)) || (t.kind === "courtship" && (t.target === p.id || t.suitors.some((q) => q.who === p.id))));
          for (const t of threadsOf(s, "courtship")) if (t.target === b.id) t.suitors = t.suitors.filter((q) => q.who !== l.id);
          if (sp?.id !== w.id && free(b) && free(w)) {
            if (canMarry(s, b, w) && b.sex !== w.sex) addThread(s, { kind: "courtship", target: b.id, suitors: [{ who: w.id, score: 0.5 }], motive: "love", cause: e.id });
            else if (spouseOf(s, b) || spouseOf(s, w)) addThread(s, { kind: "affair", a: b.id, b: w.id, cause: e.id });
          }
        });
      }
    }
  }
}
