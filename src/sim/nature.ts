import { addBond, adult, ageOf, alive, closeKin, DRIVES, emit, H, headOf, living, livingHouses, opinion, P, spouseOf, threadsOf, traitsOf } from "./realm";
import { chance, clamp, pick, range, rnd } from "./rng";
import { say, stake } from "./acts";
import type { Drive, EventType, Happening, House, Id, Person, Realm } from "./types";

/**
 * Where a character comes from. People are born with a nature, partly their
 * parents'. Then whoever actually brings them up pulls on it, for good or ill:
 * a loved carer is copied, a hated one is defied, and a stubborn child ignores
 * both. A house's ways are whatever its people have been like lately. After
 * that, life leaves marks. No outcome is written anywhere.
 */
export type Drives = Record<Drive, number>;

/** Most people are middling at most things and remarkable at two or three. */
export function fresh(s: Realm, base?: Drives, hold = 0.45): Drives {
  const d = {} as Drives;
  for (const k of DRIVES) {
    const own = clamp(0.5 + (rnd(s) + rnd(s) - 1) * 0.46);
    d[k] = base ? base[k] * hold + own * (1 - hold) : own;
  }
  for (let i = 0; i < (chance(s, 0.4) ? 3 : 2); i++) jolt(s, d, pick(s, DRIVES), range(s, 0.2, 0.42) * (chance(s, 0.5) ? 1 : -1));
  return d;
}
const jolt = (_s: Realm, d: Drives, k: Drive, v: number) => { d[k] = clamp(d[k] + v, 0.03, 0.97); };

/** Traits come mostly whole from one side or the other, with a few surprises. */
export function born(s: Realm, a: Person, b: Person): Drives {
  const d = {} as Drives;
  for (const k of DRIVES) {
    const from = chance(s, 0.5) ? a : b;
    // What is inherited is what the parent was born with, not what life made of them.
    d[k] = clamp(0.5 + (from.nature[k] - 0.5) * 0.74 + (rnd(s) + rnd(s) - 1) * 0.17);
  }
  for (let i = 0; i < (chance(s, 0.45) ? 2 : 1); i++) jolt(s, d, pick(s, DRIVES), range(s, 0.18, 0.4) * (chance(s, 0.5) ? 1 : -1));
  // Now and then somebody arrives who is like nobody at all.
  if (chance(s, 0.2)) for (const k of [pick(s, DRIVES), pick(s, DRIVES)]) d[k] = d[k] > 0.5 ? range(s, 0.04, 0.16) : range(s, 0.84, 0.96);
  return d;
}

export const waysFor = (s: Realm): Drives => { const d = fresh(s); for (const k of DRIVES) d[k] = clamp(0.5 + (d[k] - 0.5) * 1.15); return d; };

/** The two things everybody says about a house. */
export const manner = (h: House, n = 1) => traitsOf({ drives: h.ways } as Person, n, 0.13);

function pullTo(p: Person, k: Drive, target: number, rate: number): number {
  const was = p.drives[k];
  p.drives[k] = clamp(was + (target - was) * rate, 0.02, 0.98);
  return p.drives[k] - was;
}

/** Once a year, everybody under seventeen is a little more like, or unlike, the people around them. */
export function upbringing(s: Realm) {
  for (const c of living(s)) {
    const age = ageOf(s, c);
    if (age < 1.5 || age >= 17 || s.t % 12 !== c.id % 12) continue;
    const away = c.ward !== null;
    const regent = threadsOf(s, "regency").find((t) => t.child === c.id);
    const around = away ? [headOf(s, c.ward!)] : [c.mother, c.father].filter((x): x is Id => x !== null).map((x) => P(s, x));
    if (regent) around.push(P(s, regent.regent));
    if (!away && !around.some((p) => p && alive(p) && p.standing === "free")) around.push(headOf(s, c.house), ...living(s).filter((q) => q.id !== c.id && q.house === c.house && (q.mother === c.mother || q.father === c.father) && adult(s, q)).slice(0, 1));
    const soft = (age < 7 ? 1.25 : age < 12 ? 1 : 0.7) * (1.3 - c.will);
    for (const p of around) {
      if (!p || !alive(p) || p.id === c.id || p.standing === "jail" || p.standing === "exile") continue;
      const fond = opinion(s, c, p) / 100, warmth = 0.45 + p.drives.mercy * 0.7 + p.drives.charm * 0.3;
      for (const k of DRIVES) {
        const strong = Math.abs(p.drives[k] - 0.5) * 2;
        if (strong < 0.2) continue;
        const moved = fond > -0.05 ? pullTo(c, k, p.drives[k], 0.075 * soft * warmth * strong * (0.6 + fond)) : pullTo(c, k, 1 - p.drives[k], 0.06 * soft * strong * -fond * 2);
        if (Math.abs(moved) > 0.002) learn(c, p.id, k, moved);
      }
      // Harsh hands are remembered.
      if (p.drives.mercy < 0.25 && p.drives.temper > 0.6 && chance(s, 0.14)) addBond(s, c.id, p.id, "grudge", 0.22, s.log.length - 1);
    }
    const ways = H(s, away ? c.ward! : c.house).ways;
    for (const k of DRIVES) pullTo(c, k, ways[k], 0.02 * soft * Math.abs(ways[k] - 0.5) * 2);
  }
  // Time wears the marks down. People drift back towards who they always were.
  if (s.t % 12 === 6) for (const p of living(s)) if (p.grown) for (const k of DRIVES) p.drives[k] += (p.nature[k] - p.drives[k]) * 0.018;
  if (s.t % 12 === 0) for (const h of livingHouses(s)) {
    const head = headOf(s, h.id), us = living(s).filter((p) => p.house === h.id && adult(s, p));
    if (!us.length) continue;
    for (const k of DRIVES) {
      const mean = us.reduce((n, p) => n + p.drives[k], 0) / us.length, lead = head ? head.drives[k] : mean;
      h.ways[k] = clamp(h.ways[k] + (0.5 + ((mean + lead) / 2 - 0.5) * 1.5 - h.ways[k]) * 0.025);
    }
  }
}
function learn(c: Person, by: Id, k: Drive, v: number) {
  const x = c.taught.find((q) => q.by === by && q.drive === k);
  if (x) x.v += v; else c.taught.push({ by, drive: k, v });
}

// ---- what life does -----------------------------------------------------------

/** Which way it leaves each person depends on which way they were already leaning. */
type Mark = Partial<Record<Drive, number>>;
const MARKS: Partial<Record<EventType, Mark[]>> = {
  // index matches e.who
  ambush: [{ mercy: -0.08 }], survived: [{ guile: 0.09, mercy: -0.06, temper: 0.05 }], foiled: [{ guile: 0.05 }, { mercy: -0.05, guile: 0.04 }],
  exposed: [{ passion: -0.12, temper: 0.07, guile: 0.05 }, { charm: -0.03 }], jilt: [{ passion: -0.12, ambition: 0.05 }], annul: [{ temper: 0.04 }, { passion: -0.14, ambition: 0.08 }],
  jail: [{ temper: 0.08, mercy: -0.07, vigour: -0.08 }], exile: [{ valour: 0.07, ambition: 0.08, mercy: -0.05 }], pardon: [{ mercy: 0.03 }, { mercy: 0.08 }],
  maimed: [{ valour: -0.08, charm: -0.05, temper: 0.06 }], duel: [{ valour: 0.04 }, { valour: 0.03 }], battle: [{ valour: 0.03, mercy: -0.02 }, { valour: -0.02, temper: 0.03 }],
  warend: [{ ambition: 0.05, mercy: -0.03 }, { ambition: -0.1, faith: 0.08 }], disinherit: [{}, { temper: 0.1, ambition: 0.07 }], deposed: [{ faith: 0.1, ambition: -0.06 }, { ambition: 0.05 }],
  birth: [{}, { mercy: 0.04, temper: -0.05, ambition: 0.02 }, { mercy: 0.03, temper: -0.03, valour: -0.02 }], wedding: [{ temper: -0.03 }, { temper: -0.03 }],
  recover: [{ faith: 0.12, mercy: 0.08 }], haunt: [{ faith: 0.08, vigour: -0.05 }], confess: [{ faith: 0.1, mercy: 0.06 }], betray: [{ guile: 0.05 }, { mercy: -0.06, guile: 0.05 }],
  oathbreak: [{ guile: 0.05 }, { guile: 0.06, mercy: -0.04 }], favoured: [{}, { ambition: 0.03 }, { ambition: 0.05, temper: 0.04 }], friends: [{ mercy: 0.04 }, { mercy: 0.04 }], tourney: [{ valour: 0.04, charm: 0.04 }, { valour: -0.03 }],
  reveal: [{}, { temper: 0.06, charm: -0.05 }], usurp: [{ guile: 0.05, mercy: -0.06 }, { temper: 0.08, ambition: 0.08 }], abdicate: [{ temper: -0.15, ambition: -0.1 }],
};

export function feel(s: Realm, e: Happening) {
  MARKS[e.type]?.forEach((m, i) => { const p = e.who[i] !== undefined ? P(s, e.who[i]) : null; if (p && alive(p)) scar(s, p, m, e.id); });
  const dead = e.how !== undefined && e.who.length ? P(s, e.who[0]) : null;
  if (!dead || dead.died !== e.t) return;
  if (dead.killer !== undefined && alive(P(s, dead.killer))) {
    // Killing gets easier, except for those it does the opposite to.
    const k = P(s, dead.killer);
    scar(s, k, k.drives.faith + k.drives.mercy > 1.15 ? { faith: 0.1, temper: -0.06, vigour: -0.04 } : { mercy: -0.07, temper: 0.03 }, e.id);
  }
  for (const q of living(s)) {
    if (!closeKin(s, q, dead) && spouseOf(s, q)?.id !== dead.id) continue;
    const fond = opinion(s, q, dead) / 100;
    if (fond < 0.12) continue;
    const by = dead.killer !== undefined, v = fond * (ageOf(s, q) < 18 ? 0.26 : 0.17) * (by ? 1.3 : 0.7);
    scar(s, q, by && q.drives.temper > 0.45 ? { temper: v * 0.8, mercy: -v * 0.7, ambition: v * 0.4 } : q.drives.faith > 0.5 ? { faith: v, passion: -v * 0.4 } : q.drives.valour < 0.45 ? { valour: -v * 0.7, guile: v * 0.8 } : { passion: -v * 0.8, temper: v * 0.4 }, e.id);
  }
}

function scar(s: Realm, p: Person, m: Mark, cause: Id) {
  const soft = (ageOf(s, p) < 20 ? 1.5 : ageOf(s, p) < 40 ? 1 : 0.7) * (1.35 - p.will);
  for (const k of DRIVES) {
    const v = m[k];
    if (v) p.drives[k] = clamp(p.drives[k] + v * soft * (v > 0 ? 1.4 * (1 - p.drives[k]) + 0.3 : 1.4 * p.drives[k] + 0.3), 0.02, 0.98);
  }
  if (!adult(s, p) || p.standing === "away" || p.fame < 2 || !p.grown) return;
  const k = [...DRIVES].sort((a, b) => Math.abs(p.drives[b] - p.grown![b]) - Math.abs(p.drives[a] - p.grown![a]))[0], gap = p.drives[k] - p.grown[k];
  if (Math.abs(gap) < 0.2 || Math.abs(p.drives[k] - 0.5) < 0.16 || k === "vigour") return;
  p.grown = { ...p.drives };
  p.turned = { drive: k, high: gap > 0, event: cause };
  emit(s, "changed", { who: [p], causes: [cause], heat: 3.3, text: say(s, CHANGED[k][gap > 0 ? 1 : 0]) });
}
const CHANGED: Record<Drive, [string[], string[]]> = {
  ambition: [["{0} has stopped wanting anything."], ["{0} wants more now.", "{0} has started looking at the throne."]],
  guile: [["{0} has stopped lying."], ["{0} trusts nobody now.", "{0} has learned to lie."]],
  valour: [["{0} jumps at noises now.", "{0} has lost {his0} nerve."], ["{0} is not afraid of anything now."]],
  charm: [["{0} has become hard to like."], ["{0} has learned how to be loved."]],
  mercy: [["{0} has grown cruel.", "{0} is not kind any more."], ["{0} has grown gentle."]],
  temper: [["{0} has found some peace."], ["{0} is angry all the time now.", "{0} has a temper these days."]],
  passion: [["{0} has gone cold.", "{0} is finished with love."], ["{0} has fallen in love with everything."]],
  faith: [["{0} has stopped praying."], ["{0} has found God.", "{0} prays for hours now."]],
  vigour: [["{0} is not well."], ["{0} is stronger than ever."]],
};

const GROWN: Record<Drive, [string, string]> = {
  ambition: ["wants nothing", "wants everything"], guile: ["cannot lie", "lies beautifully"], valour: ["is scared of horses", "is scared of nothing"], charm: ["offends everyone", "charms everyone"],
  mercy: ["is cruel", "is kind"], temper: ["never shouts", "breaks furniture"], passion: ["loves nobody", "falls in love weekly"], faith: ["believes in nothing", "prays all day"], vigour: ["is always ill", "never sleeps"],
};

/** Somebody comes of age, and people see who they turned into. */
export function comeOfAge(s: Realm) {
  for (const p of living(s)) {
    if (p.grown || !adult(s, p)) continue;
    p.grown = { ...p.drives };
    if (p.standing === "away") continue;
    if (p.mother === null && p.father === null) continue;
    const t = traitsOf(p, 1)[0], near = stake(s, p.id);
    if (!t || (near < 0.3 && p.fame < 2.5 && headOf(s, p.house)?.id !== p.id)) continue;
    const say2 = GROWN[t.drive][t.high ? 1 : 0], ways = H(s, p.house).ways[t.drive];
    const tutor = [...p.taught].filter((x) => x.drive === t.drive && x.v > 0 === t.high).sort((a, b) => Math.abs(b.v) - Math.abs(a.v))[0];
    const like = tutor && Math.abs(tutor.v) > 0.07 ? P(s, tutor.by) : null;
    const kin = like && Math.abs(like.drives[t.drive] - p.drives[t.drive]) < 0.35 ? like : null;
    const odd = Math.abs(ways - p.drives[t.drive]) > 0.42;
    if (!kin && !odd) continue;
    emit(s, "grown", { who: kin ? [p, kin] : [p], houses: [p.house], heat: 2.3, causes: s.log.filter((e) => (e.type === "birth" || e.type === "ward") && e.who[0] === p.id).map((e) => e.id), text: kin ? `{0} is grown, and ${say2}, just like {1}.` : `{0} is grown, and ${say2}. Nobody else in {h0} is like that.` });
  }
}
