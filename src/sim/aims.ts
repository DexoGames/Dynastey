import {
  addBond, adult, ageOf, alive, bond, childrenOf, closeKin, emit, H, headOf, isParent, living, opinion, P, shiftRel, siblings, spouseOf, threadsOf,
} from "./realm";
import { chance, clamp, range } from "./rng";
import { apply, say, stake } from "./acts";
import { claimOf } from "./claims";
import { r$, take } from "./land";
import { covets, swayOver } from "./sway";
import type { Add } from "./storylets";
import type { Aim, AimKind, EventType, Happening, Id, Person, Realm } from "./types";

/**
 * What somebody wants, and who is in the way. One each, held for years. It
 * comes from what has happened to them and what they are like, it colours
 * everything they do, and it ends by being got, stolen, forgiven, given up or
 * left to somebody else. Nobody is marked as a hero or a villain: each is only
 * the person standing between somebody else and what they want.
 */
export const aimOf = (s: Realm, id: Id): Aim | undefined => s.aims.find((a) => a.who === id);
/** Both of them know, and both of them mean it. */
export const nemesis = (s: Realm, a: Id, b: Id) => aimOf(s, a)?.foe === b && aimOf(s, b)?.foe === a;
/** Worth an audience: near the crown, already known, or at the head of a family. */
const matters = (s: Realm, p: Person) => p.standing !== "away" && (p.fame > 2.4 || stake(s, p.id) > 0.3 || headOf(s, p.house)?.id === p.id);
const fond = (s: Realm, a: Person, b: Person) => opinion(s, a, b) / 100;
const drop = (s: Realm, a: Aim) => { s.aims = s.aims.filter((x) => x !== a); };
const lately = (s: Realm, months: number, f: (e: Happening) => boolean) => { for (let i = s.log.length - 1; i >= 0 && s.t - s.log[i].t < months; i--) if (f(s.log[i])) return true; return false; };

const SAYS: Record<AimKind, string[]> = {
  crown: ["{0} has decided to wear the crown.", "{0} wants the throne, and has stopped hiding it.", "{0} has started practising the signature.", "{0} looks at {1}, and sees a chair with somebody in it."],
  avenge: ["{0} swears {1} will pay for {2}.", "{0} will not rest until {1} answers for {2}.", "{0} keeps {2}'s ring, and says {1}'s name over it."],
  solve: ["{0} does not believe {1} simply died.", "{0} wants to know who killed {1}."],
  raise: ["{0} wants {2} on the throne.", "{0} has plans for {2}. {1} is not in them."],
  guard: ["{0} swears nothing will happen to {2}.", "{0} sleeps outside {2}'s door now, because of {1}."],
  ruin: ["{0} wants {1} brought low.", "{0} will not forget what {1} did.", "{0} has decided that {1} is the problem."],
  restore: ["{0} wants the land back from {1}.", "{0} still calls it home. {1} calls it conquered."],
  sway: ["{0} does not want the crown. {0} wants {1}.", "{0} would rather stand behind {1} than sit where {he1} sits.", "{0} has moved to the room next to {1}'s."],
  wed: ["{0} means to marry {2}, whatever {1} says.", "{0} is in love with {2}. {1} is a detail."],
};

/** Something new to want. It only takes hold if it matters more than what they wanted already. */
export function want(s: Realm, p: Person, kind: AimKind, about: Id | null, foe: Id | null, grip: number, causes: (Id | null | undefined)[], from?: Id): Aim | null {
  if (!alive(p) || ageOf(s, p) < 13 || p.standing === "cloister" || p.standing === "away" || foe === p.id || grip < 0.3) return null;
  const old = aimOf(s, p.id), cause = causes.find((c): c is Id => typeof c === "number" && c >= 0) ?? s.log.length - 1;
  if (old && old.kind === kind && old.about === about && old.foe === foe) { old.grip = clamp(old.grip + grip * 0.3); return old; }
  if (old && grip < old.grip + 0.08) return null;
  if (old) drop(s, old);
  const a: Aim = { who: p.id, kind, about, foe, grip: clamp(grip), since: s.t, cause, tried: 0, last: s.t };
  if (from !== undefined) a.from = from;
  s.aims.push(a);
  if (from === undefined && matters(s, p) && (kind !== "crown" || !lately(s, 96, (e) => e.type === "aim" && e.who[0] === p.id)) && !lately(s, 20, (e) => e.type === "aim" && e.who[0] === p.id)) {
    const x = foe !== null ? P(s, foe) : null, y = kind !== "restore" && about !== null ? P(s, about) : null;
    const who = kind === "solve" || kind === "sway" ? [p, y!] : [p, ...(x ? [x] : []), ...(y ? [y] : [])];
    const lines = SAYS[kind].filter((t) => y || !t.includes("{2}"));
    if (lines.length && (x || kind === "solve" || kind === "sway")) {
      // Most of it nobody hears about. It shows in what they do.
      const loud = a.grip > 0.5 && (stake(s, p.id) > 0.5 || p.fame > 4.5 || (x !== null && x.id === s.monarch)) && kind !== "guard" && !lately(s, 16, (q) => q.type === "aim" && !q.quiet);
      const e = emit(s, "aim", { who, houses: [p.house], causes, heat: loud ? 3.5 : 0.4, text: say(s, lines) });
      if (!loud) e.quiet = true;
      a.cause = e.id;
    }
  }
  return a;
}

// ---- where wants come from ---------------------------------------------------

/** Something has just happened. Who takes it personally? */
export function appraise(s: Realm, e: Happening) {
  if (e.type === "saga" || e.type === "aim") return;
  const w = e.who.map((id) => P(s, id)), [a, b, c] = w;
  if (!a) return;
  if (e.how && a.died === e.t && a.killer !== undefined) {
    const k = P(s, a.killer), sec = s.secrets.find((x) => x.kind === "murder" && x.other === a.id && x.open);
    for (const q of living(s)) {
      if (q.id === k.id || !(closeKin(s, q, a) || (bond(s, q.id, a.id, "friend")?.str ?? 0) > 0.5 || (bond(s, q.id, a.id, "love")?.str ?? 0) > 0.4)) continue;
      const love = fond(s, q, a);
      if (love < 0.12) continue;
      if (e.secret && !sec?.known.includes(q.id)) { want(s, q, "solve", a.id, null, 0.26 + love * 0.45 + q.drives.guile * 0.15, [e.id]); continue; }
      if (sec?.known.includes(q.id) || !alive(k)) continue;
      // Some come for the killer. Some get between the killer and whoever is left.
      const left = q.drives.valour < 0.4 ? living(s).filter((z) => z.id !== q.id && z.id !== k.id && (isParent(q, z) || siblings(q, z)) && fond(s, q, z) > 0.1).sort((x, y) => y.born - x.born)[0] : undefined;
      if (left) want(s, q, "guard", left.id, k.id, 0.4 + love * 0.3, [e.id]);
      else want(s, q, "avenge", a.id, k.id, 0.32 + love * 0.45 + q.drives.temper * 0.22 - q.drives.mercy * 0.14 - (a.standing === "jail" ? 0.05 : 0), [e.id]);
    }
    return;
  }
  const hurt = (p: Person | undefined, by: Person | undefined, v: number) => { if (p && by && alive(p) && alive(by)) want(s, p, "ruin", null, by.id, v + p.drives.temper * 0.25 + p.drives.ambition * 0.1 - p.drives.mercy * 0.2, [e.id]); };
  switch (e.type) {
    case "disinherit": if (c && alive(c)) want(s, b, "crown", null, c.id, 0.34 + b.drives.ambition * 0.5, [e.id]); break;
    case "deposed": want(s, a, "crown", null, b.id, 0.5 + a.drives.ambition * 0.3, [e.id]); break;
    case "accord": if (c) want(s, c, "crown", null, b.id, 0.36 + c.drives.ambition * 0.45, [e.id]); break;
    case "exile": case "jail": hurt(a, b, 0.36); break;
    case "exposed": hurt(a, c, 0.38); break;
    case "jilt": hurt(a, b, 0.36); break;
    case "annul": hurt(b, a, 0.36); break;
    case "blackmail": hurt(b, a, 0.34); break;
    case "choose": case "fooled": break;
    case "betray": hurt(b, a, 0.38); break;
    // Whoever is openly come for starts looking back.
    case "foiled": case "claim": case "rebel": case "confront": if (!e.secret) hurt(b, a, 0.4); break;
    case "survived": if (!e.secret) hurt(a, b, 0.5); break;
    case "challenge": case "secede": case "unbound": hurt(b, a, 0.38); break;
    case "whisper": case "reveal": case "confess": {
      const [k, dead] = e.type === "whisper" || e.type === "reveal" ? [b, c] : [a, b];
      if (!k || !dead || dead.killer !== k.id || !alive(k)) break;
      for (const q of e.type === "whisper" ? [a] : living(s)) if (closeKin(s, q, dead) && q.id !== k.id && fond(s, q, dead) > 0.05) want(s, q, "avenge", dead.id, k.id, 0.5 + q.drives.temper * 0.25 - q.drives.mercy * 0.12, [e.id]);
      break;
    }
  }
  for (const x of e.land ?? []) {
    const r = s.regions[x.region], old = e.type === "raid" || e.type === "decree" ? b : e.type === "revolt" ? a : null;
    if (old && alive(old) && x.to !== null && x.to !== old.house && e.type !== "decree") want(s, old, "restore", r.id, headOf(s, x.to)?.id ?? null, 0.24 + old.drives.ambition * 0.25 + (r.heart === old.house ? 0.24 : 0) + old.drives.temper * 0.12, [e.id]);
  }
}

/** Once a year, anybody with nothing in particular to want looks at their life and finds something. */
function ponder(s: Realm, p: Person, line: Id[]) {
  const king = s.monarch !== null ? P(s, s.monarch) : null;
  if (!king) return;
  const out: { v: number; run: () => void }[] = [], add = (v: number, run: () => void) => { if (v > 0.3) out.push({ v, run }); };
  const rank = line.indexOf(p.id), head = headOf(s, p.house)?.id === p.id;
  if (p !== king) {
    const c = claimOf(s, p, king, line), ahead = rank > 0 ? P(s, line[rank - 1]) : king;
    const v = p.drives.ambition * 0.72 + (c?.str ?? 0) * 0.3 + (rank >= 0 ? 0.16 - rank * 0.03 : 0) + (head ? H(s, p.house).power / 500 + H(s, p.house).right * 0.25 : 0) - 0.32;
    if (rank >= 0 || c || head) add(v, () => want(s, p, "crown", null, (rank > 0 && !isParent(p, ahead) ? ahead : king).id, v, [s.log.filter((e) => e.type === "coronation" && e.who[0] === king.id).pop()?.id]));
  }
  // What was done to a parent waits until the child is old enough to do something about it.
  for (const id of [p.father, p.mother]) {
    const dead = id !== null ? P(s, id) : null, k = dead?.killer !== undefined ? P(s, dead.killer) : null;
    if (!dead || !k || !alive(k) || k.id === p.id || s.secrets.some((x) => x.open && x.kind === "murder" && x.other === dead.id && !x.known.includes(p.id))) continue;
    const v = 0.34 + p.drives.temper * 0.25 + p.drives.valour * 0.15 - p.drives.mercy * 0.2 + (bond(s, p.id, k.id, "grudge")?.str ?? 0) * 0.2;
    add(v, () => want(s, p, "avenge", dead.id, k.id, v, [s.log.find((e) => e.how && e.who[0] === dead.id && e.t === dead.died)?.id]));
  }
  // Some people are ambitious for somebody else.
  for (const kid of [...childrenOf(s, p.id), ...(spouseOf(s, p) ? [spouseOf(s, p)!] : [])]) {
    const r = line.indexOf(kid.id);
    if (!alive(kid) || r < 0 || r > 4 || (p === king && r > 2)) continue;
    const ahead = r > 0 ? P(s, line[r - 1]) : p === king ? line.length > 1 ? P(s, line[1]) : null : king;
    if (!ahead || ahead.id === p.id || (isParent(p, ahead) && fond(s, p, ahead) > fond(s, p, kid)) || spouseOf(s, p)?.id === ahead.id) continue;
    const v = 0.1 + p.drives.ambition * 0.36 + fond(s, p, kid) * 0.3 + (p === king ? 0.12 : 0) - r * 0.03;
    add(v, () => want(s, p, "raise", kid.id, ahead.id, v, [s.log.find((e) => e.type === "birth" && e.who[0] === kid.id)?.id]));
  }
  if (p !== king) { const v = covets(s, p, king), now = swayOver(s, king.id); add(v, () => want(s, p, "sway", king.id, now && now.shown && now.by !== p.id ? now.by : null, v, [s.log.filter((e) => e.type === "coronation" && e.who[0] === king.id).pop()?.id])); }
  const g = s.bonds.filter((x) => x.a === p.id && x.kind === "grudge" && x.str > 0.55 && alive(P(s, x.b))).sort((x, y) => y.str - x.str)[0];
  if (g) { const v = g.str * 0.45 + p.drives.temper * 0.2 - p.drives.mercy * 0.15; add(v, () => want(s, p, "ruin", null, g.b, v, [g.cause])); }
  const lost = head ? s.regions.filter((r) => r.heart === p.house && r.holder !== null && r.holder !== p.house)[0] : undefined;
  if (lost) { const v = 0.26 + p.drives.ambition * 0.2 + p.drives.temper * 0.1 + p.drives.faith * 0.08; add(v, () => want(s, p, "restore", lost.id, headOf(s, lost.holder!)?.id ?? null, v, [s.log.filter((e) => e.land?.some((l) => l.region === lost.id)).pop()?.id])); }
  const l = s.bonds.filter((x) => x.a === p.id && x.kind === "love" && x.str > 0.45 && alive(P(s, x.b)) && x.b !== spouseOf(s, p)?.id && P(s, x.b).sex !== p.sex).sort((x, y) => y.str - x.str)[0];
  if (l) { const v = l.str * 0.4 + p.drives.passion * 0.35 - p.drives.faith * 0.15, sp = spouseOf(s, P(s, l.b)) ?? spouseOf(s, p); if (sp) add(v, () => want(s, p, "wed", l.b, sp.id, v, [l.cause])); }
  out.sort((x, y) => y.v - x.v)[0]?.run();
}

// ---- how they end --------------------------------------------------------------

const DONE = ["{0} has what {he0} wanted, and does not know what to do next.", "It is over. {0} sleeps for two days.", "{0} waits to feel better about {1}. It takes a while."];
const ROBBED = ["{0} wanted to be the one to do it. {1} is dead anyway.", "{1} is dead, and {0} had nothing to do with it. {0} breaks a table.", "Somebody got to {1} before {0} could."];

export function tickAims(s: Realm, line: Id[]) {
  for (const a of [...s.aims]) {
    const p = P(s, a.who), foe = a.foe !== null ? P(s, a.foe) : null, thing = a.kind !== "restore" && a.about !== null ? P(s, a.about) : null;
    if (!alive(p) || p.standing === "cloister" || p.standing === "away") { drop(s, a); continue; }
    a.grip *= 1 - 0.0022 * (1.4 - p.will);
    const over = () => { drop(s, a); };
    const end = foe && !alive(foe) ? s.log.filter((e) => e.how && e.who[0] === foe.id).pop() : undefined;
    if (a.grip < 0.16) { over(); continue; }
    if (a.kind === "crown") {
      if (s.monarch === p.id) over();
      else if (foe && !alive(foe) || (foe && s.monarch !== foe.id && !line.includes(foe.id))) { if (s.monarch !== null) a.foe = s.monarch; }
    } else if (a.kind === "avenge" || a.kind === "ruin") {
      if (!foe || (a.kind === "ruin" && (foe.standing === "jail" || foe.standing === "cloister"))) over();
      else if (!alive(foe)) {
        over();
        if (matters(s, p) && a.grip > 0.42 && a.kind === "avenge") emit(s, "sated", { who: [p, foe], causes: [a.cause, end?.id], heat: 2.7, text: say(s, foe.killer === p.id ? DONE : ROBBED) });
        if (foe.killer === p.id) p.drives.temper = clamp(p.drives.temper - 0.06);
      }
    } else if (a.kind === "raise") { if (!thing || !alive(thing) || s.monarch === thing.id) { over(); if (thing && alive(thing) && s.monarch === thing.id && p.drives.ambition + p.drives.guile > 0.9) want(s, p, "sway", thing.id, null, 0.3 + p.drives.ambition * 0.35, [a.cause]); } else if (foe && !alive(foe)) { const r = line.indexOf(thing.id); a.foe = r > 0 ? line[r - 1] : s.monarch; if (a.foe === p.id) over(); } }
    else if (a.kind === "sway") { const t = s.monarch !== null ? swayOver(s, s.monarch) : undefined; if (!thing || !alive(thing) || s.monarch !== thing.id) over(); else if (t && t.by === p.id) { a.foe = null; a.grip = Math.max(a.grip, 0.35); } else a.foe = t?.shown ? t.by : null; }
    else if (a.kind === "guard") { if (!thing || !alive(thing) || !foe || !alive(foe)) over(); }
    else if (a.kind === "restore") { if (s.regions[a.about!].holder === p.house || H(s, p.house).fallen !== null) over(); else { const h = s.regions[a.about!].holder; a.foe = h === null ? null : headOf(s, h)?.id ?? null; } }
    else if (a.kind === "wed") { if (!thing || !alive(thing) || spouseOf(s, p)?.id === thing.id) over(); else if (foe && !alive(foe)) a.foe = null; }
    else if (a.kind === "solve" && !s.secrets.some((x) => x.kind === "murder" && x.other === a.about && x.open)) over();
  }
  for (const p of living(s)) if (s.t % 12 === p.id % 12 && adult(s, p) && p.standing !== "away" && p.standing !== "cloister" && !aimOf(s, p.id)) ponder(s, p, line);
}

/** The dying hand over what they did not finish. */
export function bequeathAim(s: Realm, p: Person, cause: Id) {
  const a = aimOf(s, p.id);
  if (!a) return;
  drop(s, a);
  if (a.grip < 0.34 || a.kind === "wed" || a.kind === "solve" || a.kind === "sway" || (a.foe !== null && !alive(P(s, a.foe)))) return;
  const next = living(s).filter((q) => q.id !== a.foe && q.id !== a.about && ageOf(s, q) >= 13 && (closeKin(s, q, p) || (bond(s, q.id, p.id, "friend")?.str ?? 0) > 0.5) && (!aimOf(s, q.id) || aimOf(s, q.id)!.grip < 0.5) && q.standing !== "cloister" && q.standing !== "away" && spouseOf(s, q)?.id !== a.foe)
    .map((q) => ({ q, v: fond(s, q, p) * 0.7 + (a.kind === "crown" ? q.drives.ambition : q.drives.temper * 0.5 + q.drives.valour * 0.5) * 0.5 + (isParent(p, q) ? 0.12 : 0) })).sort((x, y) => y.v - x.v)[0];
  if (!next || next.v < 0.42 || next.q.id === s.monarch && a.kind === "crown") return;
  const q = next.q, foe = a.foe !== null ? P(s, a.foe) : null;
  const b = want(s, q, a.kind, a.about, a.foe, clamp(0.3 + a.grip * 0.4 + fond(s, q, p) * 0.2), [cause, a.cause], p.id);
  if (!b || b.from !== p.id) return;
  const e = emit(s, "takeup", {
    who: foe ? [q, p, foe] : [q, p], houses: [q.house], causes: [cause, a.cause], heat: matters(s, q) ? 4.6 : 2.4,
    text: a.kind === "crown" ? say(s, ["{0} takes up {1}'s claim to the crown.", "{1} never got the crown. {0} means to."])
      : foe ? say(s, ["{0} takes up {1}'s quarrel with {2}.", "{1} left {0} a sword, a debt, and {2}.", "{0} promises {1} that {2} will not get away with it."]) : "{0} takes up what {1} left unfinished.",
  });
  b.cause = e.id;
  if (foe) addBond(s, q.id, foe.id, "grudge", 0.45, e.id);
}

// ---- what wanting does to people -------------------------------------------------

const DEADLY = new Set<EventType>(["plot", "duel", "ambush"]);
const HARSH = new Set<EventType>(["rumour", "reveal", "blackmail", "raid", "insult", "squabble", "exposed"]);
const RISING = new Set<EventType>(["claim", "rebel", "secede", "unbound", "war", "return"]);
/** How well an act serves what they want. Below nothing, it is a distraction. */
export function serves(s: Realm, type: EventType, who: Person[]): number {
  const p = who[0];
  if (!p) return 0;
  const a = aimOf(s, p.id), at = who[1], hit = !!a && !!at && a.foe === at.id;
  if (DEADLY.has(type)) return !hit ? (a ? -1 : -0.8) : { avenge: 1, guard: 0.6, crown: 0.55, raise: 0.55, ruin: 0.45, wed: 0.5, sway: 0.4, restore: -0.1, solve: 0 }[a!.kind];
  if (HARSH.has(type)) return hit ? 0.6 : type === "insult" || type === "squabble" ? 0 : a ? -0.45 : -0.2;
  if (RISING.has(type)) return !a ? -0.5 : a.kind === "crown" ? 0.8 : hit ? 0.5 : -0.4;
  if (type === "courtship" || type === "elope") return a?.kind === "wed" && at?.id === a.about ? 1 : a?.kind === "crown" && at && stake(s, at.id) > 0.4 ? 0.35 : 0;
  if (type === "cloister" || type === "abdicate") return a ? -0.6 * a.grip : 0.2;
  if (type === "flatter" || type === "isolate" || type === "forge") return 0.8;
  if (["ally", "confront", "suspect", "inquire"].includes(type)) return 0.6;
  return 0;
}
export const bend = (s: Realm, type: EventType, who: Person[]) => { const v = serves(s, type, who), a = who[0] ? aimOf(s, who[0].id) : undefined; return v * (v > 0 ? 0.3 * (a?.grip ?? 0) : 0.26); };

/** Two people put something down. It is rarer than killing, and it lasts longer. */
function settle(s: Realm, x: Person, y: Person) {
  for (const [p, q] of [[x, y], [y, x]]) {
    const g = bond(s, p.id, q.id, "grudge"), a = aimOf(s, p.id);
    if (g) g.str *= 0.15;
    if (a && a.foe === q.id && a.kind !== "crown") drop(s, a);
  }
  shiftRel(s, x.house, y.house, 0.35);
}

export function pursuits(s: Realm, add: Add) {
  const war = threadsOf(s, "war").length > 0, king = s.monarch;
  const here = (p: Person | null | undefined): p is Person => !!p && alive(p) && p.standing === "free" && adult(s, p);
  for (const a of s.aims) {
    const x = P(s, a.who), y = a.foe !== null ? P(s, a.foe) : null, z = a.kind !== "restore" && a.about !== null ? P(s, a.about) : null;
    if (!here(x)) continue;
    const mark = () => { a.tried++; a.last = s.t; };

    // Nobody does this alone if they can help it.
    if (a.grip > 0.4 && a.kind !== "solve" && a.kind !== "wed" && a.kind !== "sway" && y && !lately(s, 54, (e) => e.type === "ally" && e.who[1] === x.id)) {
      const q = living(s).filter((p) => here(p) && p.id !== x.id && p.id !== y.id && p.id !== king && !closeKin(s, p, y) && (!aimOf(s, p.id) || aimOf(s, p.id)!.foe === y.id || aimOf(s, p.id)!.grip < 0.36) && (bond(s, p.id, x.id, "friend")?.str ?? 0) < 0.7)
        .map((p) => ({ p, v: fond(s, p, x) - fond(s, p, y) * 0.8 + (aimOf(s, p.id)?.foe === y.id ? 0.35 : 0) })).sort((p, r) => r.v - p.v)[0];
      if (q && q.v > 0.34) add("ally", [q.p, x, y], 0.14 + q.v * 0.35 + x.drives.charm * 0.15, 3.6, [a.cause, aimOf(s, q.p.id)?.cause], () => {
        mark();
        const same = aimOf(s, q.p.id)?.foe === y.id;
        const e = emit(s, "ally", { who: [q.p, x, y], houses: [q.p.house, x.house], causes: [a.cause, aimOf(s, q.p.id)?.cause], heat: 3.6, text: same ? say(s, ["{0} and {1} find out they hate the same person: {2}.", "{0} has a quarrel with {2} too. {1} pours the wine."]) : a.kind === "crown" ? say(s, ["{0} would rather have {1} on the throne, and says so.", "{0} is {1}'s friend first, and {2}'s subject second."]) : say(s, ["{0} takes {1}'s side against {2}.", "{0} tells {1}: whatever happens with {2}, count me in."]) });
        for (const [m, n] of [[q.p, x], [x, q.p]]) addBond(s, m.id, n.id, "friend", 0.55, e.id);
        shiftRel(s, q.p.house, x.house, 0.2);
        a.grip = clamp(a.grip + 0.06);
        if (a.kind === "crown") want(s, q.p, "raise", x.id, y.id, 0.42 + fond(s, q.p, x) * 0.2, [e.id], x.id);
        else want(s, q.p, a.kind === "guard" ? "guard" : "ruin", a.kind === "guard" ? a.about : null, y.id, 0.42 + fond(s, q.p, x) * 0.2, [e.id], x.id);
      });
    }

    // Saying it to their face.
    if (here(y) && !war && (a.kind === "avenge" || a.kind === "ruin" || a.kind === "restore" || a.kind === "guard") && !lately(s, 70, (e) => e.type === "confront" && e.who[0] === x.id && e.who[1] === y.id)) {
      const land = a.kind === "restore" ? s.regions[a.about!] : null;
      add("confront", [x, y], 0.1 + x.drives.valour * 0.32 + x.honour * 0.16 + a.grip * 0.2 - x.drives.guile * 0.22, 5, [a.cause], () => {
        mark();
        const e = emit(s, "confront", { who: z && z.id !== x.id ? [x, y, z] : [x, y], houses: [x.house, y.house], causes: [a.cause], heat: 5, text: land ? say(s, [`{0} asks {1} for ${r$(land)} back, in front of everyone.`]) : a.kind === "avenge" && z ? say(s, ["{0} says it to {1}'s face: you killed {2}.", "{0} stops the music, and asks {1} about {2}."]) : a.kind === "guard" && z ? "{0} tells {1} to stay away from {2}." : say(s, ["{0} tells {1}, in front of everyone, exactly what {he0} thinks.", "{0} asks {1} to step outside and explain."]) });
        const sorry = y.drives.mercy * 0.5 + y.honour * 0.34 + y.drives.faith * 0.16 + fond(s, y, x) * 0.5 - y.drives.temper * 0.3 - y.drives.ambition * 0.12 + range(s, -0.15, 0.15);
        if (sorry > 0.42 && !(a.kind === "avenge" && x.drives.temper > 0.72)) {
          const m = emit(s, "amends", { who: [y, x], houses: [y.house, x.house], causes: [e.id], heat: 5, text: land ? say(s, [`{0} looks at the map for a while, and gives ${r$(land)} back to {1}.`]) : say(s, ["{0} says sorry to {1}, and means it.", "{0} kneels to {1}, which nobody expected, and asks to be forgiven."]) });
          if (land && land.holder === y.house) take(s, land, x.house, m);
          y.honour = clamp(y.honour + 0.08);
          settle(s, x, y);
          if (a.kind !== "guard") addBond(s, x.id, y.id, "friend", 0.25, m.id);
        } else if (y.id === king && y.drives.mercy < 0.42 && y.drives.temper > 0.45) apply(s, y, x, chance(s, 0.5) ? "jail" : "exile", e.id, "for saying it out loud");
        else { a.grip = clamp(a.grip + 0.14); addBond(s, x.id, y.id, "grudge", 0.3, e.id); addBond(s, y.id, x.id, "grudge", 0.25 + y.drives.temper * 0.3, e.id); }
      });
    }

    // Time passes. So, sometimes, does this.
    const years = (s.t - a.since) / 12;
    if (y && alive(y) && (a.kind === "avenge" || a.kind === "ruin" || a.kind === "restore") && years > 2)
      add("mend", [x, y], x.drives.mercy * 0.42 + x.drives.faith * 0.2 + Math.min(0.2, years * 0.012) + s.weary * 0.25 + a.tried * 0.03 + fond(s, x, y) * 0.3 - x.drives.temper * 0.3 - a.grip * 0.42 + 0.06, 4.8, [a.cause], () => {
        const e = emit(s, "mend", { who: a.kind === "avenge" && z ? [x, y, z] : [x, y], houses: [x.house, y.house], causes: [a.cause], heat: 4.8, text: a.kind === "avenge" && z ? say(s, ["{0} forgives {1} for {2}. It takes all day.", "{0} visits {2}'s grave with {1}. They come back talking."]) : say(s, ["{0} and {1} are too tired to hate each other. They shake hands.", "{0} sends {1} a horse. It is not a trap.", "{0} and {1} laugh at the same joke, and that is the end of it."]) });
        settle(s, x, y);
        x.honour = clamp(x.honour + 0.05);
        addBond(s, y.id, x.id, "friend", 0.3 + y.drives.mercy * 0.2, e.id);
      });
    if (a.tried > 2 && years > 6 && a.grip < 0.55 && a.kind !== "raise") add("renounce", [x], 0.1 + a.tried * 0.05 + (1 - x.will) * 0.25 + (ageOf(s, x) > 55 ? 0.15 : 0), 3, [a.cause], () => {
      drop(s, a);
      emit(s, "renounce", { who: y ? [x, y] : [x], causes: [a.cause], heat: 3, text: a.kind === "crown" ? say(s, ["{0} takes up gardening, and stops mentioning the crown.", "{0} is not going to be crowned, and has made peace with it."]) : say(s, ["{0} lets it go. Nobody is more surprised than {0}.", "{0} is too old for this, and says so."]) });
      x.drives.ambition = clamp(x.drives.ambition - 0.1);
    });

    // Somebody died, and somebody knows why.
    if (a.kind === "solve" && z) {
      const sec = s.secrets.find((q) => q.kind === "murder" && q.other === z.id && q.open), k = sec ? P(s, sec.subject) : null;
      if (!sec || !k || lately(s, 14, (e) => (e.type === "inquire" || e.type === "suspect") && e.who[0] === x.id)) continue;
      const seen = sec.hunch?.[x.id] ?? 0;
      if (seen < 1) add("inquire", [x, z], 0.2 + x.drives.guile * 0.3 + a.grip * 0.25, 3.4, [a.cause], () => {
        mark();
        (sec.hunch ??= {})[x.id] = clamp(seen + 0.25 + x.drives.guile * 0.4);
        emit(s, "inquire", { who: [x, z], causes: [a.cause], heat: 3.4, text: say(s, ["{0} asks the servants about {1}'s last night.", "{0} counts the cups from {1}'s last supper. There is one too many.", "{0} pays the doctor twice to say how {1} died."]) });
      });
      else if (alive(k) && k.id !== x.id) add("whisper", [x, k, z], 0.6, 5.4, [a.cause, sec.event], () => {
        sec.known.push(x.id);
        const e = emit(s, "whisper", { who: [x, k, z], causes: [a.cause, sec.event], heat: 5.4, secret: true, text: say(s, ["{0} finally knows: {1} killed {2}.", "{0} puts it together. {1} was in the room when {2} died."]) });
        addBond(s, x.id, k.id, "grudge", 0.95, e.id);
      });
      // Grief wants somebody to blame. It is not particular about who.
      const w = living(s).filter((p) => here(p) && p.id !== x.id && p.id !== k.id && !isParent(p, x) && !isParent(x, p) && spouseOf(s, x)?.id !== p.id).map((p) => ({ p, v: -fond(s, x, p) + (s.monarch === p.id && z.crowned !== null ? 0.35 : 0) + (p.kills > 0 ? 0.15 : 0) })).sort((p, q) => q.v - p.v)[0];
      if (w && w.v > 0.25) add("suspect", [x, w.p, z], w.v * 0.4 + x.drives.temper * 0.3 - x.drives.guile * 0.35 + years * 0.02, 5.2, [a.cause, sec.event, bond(s, x.id, w.p.id, "grudge")?.cause], () => {
        const e = emit(s, "suspect", { who: [x, w.p, z], houses: [x.house, w.p.house], causes: [a.cause, sec.event], heat: 5.2, text: say(s, ["{0} is sure {1} killed {2}. {1} did not.", "{0} blames {1} for {2}. It is the wrong name."]) });
        addBond(s, x.id, w.p.id, "grudge", 0.75, e.id);
        drop(s, a);
        const n = want(s, x, "avenge", z.id, w.p.id, 0.6 + x.drives.temper * 0.2, [e.id], x.id);
        if (n) { delete n.from; n.wrong = true; }
      });
    }
  }
}

/** Whoever has sworn to keep somebody safe, and is in the building. */
export const guardsOf = (s: Realm, id: Id) => s.aims.filter((a) => a.kind === "guard" && a.about === id).map((a) => P(s, a.who)).filter((p) => alive(p) && p.standing === "free" && adult(s, p));
