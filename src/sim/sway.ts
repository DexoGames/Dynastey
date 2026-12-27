import { addBond, addThread, adult, ageOf, alive, bond, dropThread, emit, H, headOf, isParent, living, opinion, P, spouseOf, threadsOf, unionOf, lastOf } from "./realm";
import { chance, clamp } from "./rng";
import { say, sentence } from "./acts";
import { aimOf, want } from "./aims";
import type { Add } from "./storylets";
import type { Id, Person, Realm, ThreadOf } from "./types";

/**
 * Whose decisions the crown's decisions really are. Nobody is ever given power
 * over a monarch: it is what love, money, gratitude, childhood and a secret or
 * two add up to, set against how much spine there is to stand up to it. Once
 * somebody has enough of it, the crown judges, gives and forgives the way they
 * would, and the blame still goes to whoever is wearing it.
 */
export type Sway = ThreadOf<"sway">;
/** Past this, the crown is somebody else's. */
export const OWNED = 0.5;

/** Every string one person has on another, and where each came from. */
export function strings(s: Realm, q: Person, k: Person): { v: number; cause: Id | null; what: "secret" | "debt" | "love" | "trust" | "blood" }[] {
  const out: ReturnType<typeof strings> = [];
  for (const x of s.secrets) if (x.open && x.subject === k.id && x.kind !== "impostor" && x.known.includes(q.id) && !(x.kind === "bastard" && (isParent(q, k) || q.id === x.other))) out.push({ v: 0.5, cause: x.event, what: "secret" });
  for (const v of s.vows) if (v.by === k.id && v.to === q.id && v.kind !== "fealty") out.push({ v: v.size * 0.4, cause: v.event, what: "debt" });
  const l = bond(s, k.id, q.id, "love"), f = bond(s, k.id, q.id, "friend"), g = bond(s, k.id, q.id, "grudge");
  if (l) out.push({ v: l.str * 0.52, cause: l.cause, what: "love" });
  else if (spouseOf(s, k)?.id === q.id) out.push({ v: (unionOf(s, k)?.love ?? 0) * 0.34, cause: unionOf(s, k)?.event ?? null, what: "love" });
  if (f) out.push({ v: f.str * 0.52, cause: f.cause, what: "trust" });
  if (isParent(q, k)) out.push({ v: clamp((36 - ageOf(s, k)) / 22) * 0.5, cause: null, what: "blood" });
  if (threadsOf(s, "regency").some((t) => t.regent === q.id && t.child === k.id)) out.push({ v: 0.4, cause: null, what: "trust" });
  // Hating somebody is a kind of freedom, unless they know something.
  if (g && !out.some((x) => x.what === "secret")) out.push({ v: -g.str * 0.6, cause: g.cause, what: "trust" });
  return out.sort((a, b) => b.v - a.v);
}
const force = (q: Person) => 0.1 + q.drives.ambition * 0.6 + q.drives.guile * 0.55 + q.drives.charm * 0.2;
export const spine = (s: Realm, k: Person) => (k.will * 0.45 + k.drives.ambition * 0.3 + k.drives.valour * 0.25) * clamp((ageOf(s, k) - 6) / 18, 0.2, 1);
export const pull = (s: Realm, q: Person, k: Person) => strings(s, q, k).reduce((n, x) => n + x.v, 0) * force(q) * 1.55 - spine(s, k) * 0.52;

export const swayOver = (s: Realm, k: Id): Sway | undefined => threadsOf(s, "sway").find((t) => t.over === k);
/** Whoever is really answering, if it is not the monarch. */
export const behind = (s: Realm, k: Id): Person | null => { const t = swayOver(s, k); return t && t.shown && t.progress > OWNED ? P(s, t.by) : null; };
/** What the crown makes of somebody, after everybody in its ear has been heard. */
export function sees(s: Realm, k: Person, x: Person): number {
  const t = swayOver(s, k.id), own = opinion(s, k, x);
  if (!t || t.progress < 0.3) return own;
  const q = P(s, t.by);
  return own + ((q.id === x.id ? 95 : opinion(s, q, x)) - own) * t.progress * 0.85;
}
/** How the crown behaves, once somebody else has the pen. */
export const manners = (s: Realm, k: Person, d: "mercy" | "temper") => { const t = swayOver(s, k.id); return t && t.progress > 0.3 ? k.drives[d] + (P(s, t.by).drives[d] - k.drives[d]) * t.progress * 0.8 : k.drives[d]; };
/** For the record: this would not have happened without the hand on the sleeve. */
export const via = (s: Realm, k: Id): Id | undefined => (behind(s, k) ? swayOver(s, k)!.cause : undefined);

export function tickSway(s: Realm) {
  const k = s.monarch !== null ? P(s, s.monarch) : null;
  for (const t of threadsOf(s, "sway")) {
    const q = P(s, t.by), o = P(s, t.over);
    if (alive(q) && alive(o) && k?.id === o.id && q.id !== k.id && q.standing === "free") continue;
    dropThread(s, t);
    if (!t.shown || !alive(q) || !k || q.id === k.id) continue;
    const last = lastOf(s, (e) => e.type === "coronation" && e.who[0] === k.id)?.id;
    // A new reign goes through the old one's drawers.
    if (t.known && adult(s, k) && o.id !== k.id && opinion(s, k, q) < 5 && q.standing === "free") {
      const e = emit(s, "reckon", { who: [k, q, o], houses: [q.house], causes: [t.cause, last], heat: 5.6, text: say(s, ["{0} has read what {1} signed in {2}'s name.", "{0} knows who really ruled for {2}, and sends for {1}."]) });
      sentence(s, q, e.id, 0.52, "for ruling without a crown");
    }
  }
  if (!k || s.t % 2) return;
  const now = swayOver(s, k.id);
  const best = living(s).filter((q) => q.id !== k.id && q.standing === "free" && adult(s, q)).map((q) => ({ q, v: pull(s, q, k) })).sort((a, b) => b.v - a.v)[0];
  if (!now) {
    if (best && best.v > 0.18) addThread(s, { kind: "sway", by: best.q.id, over: k.id, known: false, shown: false, cause: strings(s, best.q, k)[0]?.cause ?? s.log.length - 1 });
    return;
  }
  const q = P(s, now.by), mine = pull(s, q, k);
  now.progress = clamp(now.progress + clamp(mine * 1.45 - now.progress, -0.05, 0.035));
  // Somebody else has the monarch's ear now, and the old one knows exactly who.
  if (best && best.q.id !== q.id && best.v > mine + 0.12 && best.v > 0.18) {
    const was = now.shown;
    dropThread(s, now);
    addThread(s, { kind: "sway", by: best.q.id, over: k.id, known: false, shown: false, progress: now.progress * 0.4, cause: strings(s, best.q, k)[0]?.cause ?? now.cause });
    if (was) {
      const e = emit(s, "outdone", { who: [best.q, q, k], houses: [best.q.house, q.house], causes: [now.cause, strings(s, best.q, k)[0]?.cause], heat: 4.8, text: say(s, ["{2} asks for {0} now, and not for {1}.", "{1} finds {0} in {1}'s usual chair, next to {2}."]) });
      addBond(s, q.id, best.q.id, "grudge", 0.4 + q.drives.ambition * 0.4, e.id);
      want(s, q, "sway", k.id, best.q.id, 0.4 + q.drives.ambition * 0.3, [e.id]);
    }
    return;
  }
  if (now.progress < 0.08 && mine < 0) return dropThread(s, now);
  if (!now.shown && now.progress > OWNED) {
    now.shown = true;
    const why = strings(s, q, k).slice(0, 2);
    const e = emit(s, "sway", {
      who: [q, k], houses: [q.house], causes: why.map((x) => x.cause), heat: 5.6, secret: true, title: "Behind the throne",
      text: !adult(s, k) ? say(s, ["{1} wears the crown. {0} holds {his1} hand, and everything else."])
        : why[0]?.what === "secret" ? say(s, ["{1} cannot refuse {0} anything. They both know why.", "{0} never mentions the secret. {1} signs whatever is on the table."])
        : why[0]?.what === "love" ? say(s, ["{1} asks {0} before deciding anything. {0} has started deciding.", "{1} is in love, and {0} is in charge."])
        : why[0]?.what === "debt" ? say(s, ["{1} owes {0} too much to say no, and {0} has noticed.", "{0} does not want the money back. {0} wants the seal."])
        : say(s, ["{1} signs whatever {0} puts in front of {him1}.", "{0} answers when somebody asks {1} a question."]),
    });
    now.cause = e.id;
  }
  // It cannot be hidden for ever. People follow the money, and then they follow the queue.
  if (now.shown && !now.known && s.t - s.log[now.cause].t > 8 && chance(s, 0.03 + now.progress * 0.05 - q.drives.guile * 0.035)) unveil(s, now, [now.cause]);
}

/** Somebody says it out loud, or enough people have noticed the queue. */
export function unveil(s: Realm, t: Sway, causes: (Id | null)[], by: Person | null = null) {
  if (t.known) return;
  const q = P(s, t.by), k = P(s, t.over);
  t.known = t.shown = true;
  const e = emit(s, "puppet", { who: by ? [q, k, by] : [q, k], houses: [q.house, k.house], causes, heat: by ? 6 : 5, text: by ? say(s, ["{2} asks {1} a question at dinner. {0} answers it, and everybody hears.", "{2} says what everyone has noticed: {0} rules, and {1} signs."]) : say(s, ["The queue for {1} is short. The queue for {0} goes down the stairs.", "The lords have stopped writing to {1}. They write to {0}.", "Somebody bows to {0} before {1}, and nobody corrects them."]) });
  t.cause = e.id;
  resent(s, q, k, e.id);
}

/** Power without a crown is the kind nobody forgives. */
function resent(s: Realm, q: Person, k: Person, cause: Id) {
  for (const p of living(s)) {
    if (p.id === q.id || p.id === k.id || p.house === q.house || !adult(s, p) || p.standing !== "free") continue;
    const lord = headOf(s, p.house)?.id === p.id, kin = p.house === k.house || isParent(p, k) || isParent(k, p) || spouseOf(s, p)?.id === k.id;
    if (!lord && !kin) continue;
    const v = p.drives.ambition * 0.4 + p.honour * 0.2 - opinion(s, p, q) / 160 + (kin ? 0.2 : 0);
    if (v < 0.3) continue;
    addBond(s, p.id, q.id, "grudge", v * 0.8, cause);
    want(s, p, "ruin", null, q.id, v * 0.9, [cause]);
  }
}

export function whisperers(s: Realm, add: Add) {
  const k = s.monarch !== null ? P(s, s.monarch) : null;
  if (!k || threadsOf(s, "war").length) return;
  const lately = (type: string, months: number, a?: Id) => { for (let i = s.log.length - 1, end = Math.max(0, s.log.length - 260); i >= end && s.t - s.log[i].t < months; i--) if (s.log[i].type === type && (a === undefined || s.log[i].who[0] === a)) return true; return false; };
  for (const a of s.aims) {
    const q = P(s, a.who);
    if (a.kind !== "sway" || a.about !== k.id || q.standing !== "free" || !adult(s, q)) continue;
    // Being agreeable is a job like any other.
    if (!lately("flatter", 44, q.id) && !lately("flatter", 40)) add("flatter", [q, k], 0.1 + q.drives.charm * 0.4 + q.drives.guile * 0.2 - spine(s, k) * 0.2, 2.6, [a.cause], () => {
      const e = emit(s, "flatter", { who: [q, k], houses: [q.house], causes: [a.cause], heat: 2.6, text: say(s, ["{0} laughs at all of {1}'s jokes. There are not many.", "{0} loses to {1} at chess, slowly and well.", "{0} remembers the name of {1}'s first horse.", "{0} tells {1} the others do not deserve {him1}.", "{0} sits up all night with {1}, agreeing."]) });
      const wise = k.drives.guile > 0.62 && chance(s, k.drives.guile - 0.4);
      if (!wise) addBond(s, k.id, q.id, "friend", 0.34 + q.drives.charm * 0.36, e.id);
    });
    // The other way up is to push somebody else down.
    const near = living(s).filter((z) => z.id !== q.id && z.id !== k.id && z.standing === "free" && adult(s, z) && !isParent(q, z) && !isParent(z, q)).map((z) => ({ z, v: strings(s, z, k).reduce((n, x) => n + x.v, 0) })).sort((x, y) => y.v - x.v)[0];
    if (near && near.v > 0.2 && !lately("isolate", 80, q.id) && !lately("isolate", 70)) add("isolate", [q, k, near.z], q.drives.guile * 0.55 + (1 - q.honour) * 0.25 - 0.1, 4.2, [a.cause], () => {
      const z = near.z, e = emit(s, "isolate", { who: [q, k, z], houses: [q.house, z.house], causes: [a.cause], heat: 4.2, secret: true, text: say(s, ["{0} tells {1} what {2} says behind {his1} back. {2} never said it.", "{2}'s letters to {1} keep getting lost. {0} carries the post.", "{0} is so sorry to be the one to tell {1} about {2}."]) });
      for (const b of s.bonds) if (b.a === k.id && b.b === z.id && b.kind !== "grudge") b.str *= 0.5;
      const u = unionOf(s, k);
      if (u && spouseOf(s, k)?.id === z.id) u.love *= 0.6;
      addBond(s, k.id, z.id, "grudge", 0.3, e.id);
      if (z.drives.guile > 0.55) addBond(s, z.id, q.id, "grudge", 0.5, e.id);
    });
  }
  // One morning they say no.
  const t = swayOver(s, k.id);
  if (t && t.shown && adult(s, k)) {
    const q = P(s, t.by), held = strings(s, q, k).some((x) => x.what === "secret"), g = bond(s, k.id, q.id, "grudge");
    add("defy", [k, q], spine(s, k) * 0.85 - t.progress * 0.35 + (g ? g.str * 0.4 : 0) + (t.known ? 0.14 : 0) - (held ? 0.18 : 0) - 0.06, 6, [t.cause, g?.cause], () => {
      dropThread(s, t);
      const e = emit(s, "defy", { who: [k, q], houses: [k.house, q.house], causes: [t.cause, g?.cause], heat: 6.6, title: "No", text: say(s, ["{0} hands the pen back to {1}, and says no.", "{0} asks {1} to leave the room. It is the first order {he0} has given in years.", "{0} reads something before signing it. {1} is sent home."]) });
      k.will = clamp(k.will + 0.15);
      H(s, k.house).right = clamp(H(s, k.house).right + 0.05);
      for (const b of s.bonds) if (b.a === k.id && b.b === q.id && b.kind !== "grudge") b.str *= 0.35;
      addBond(s, q.id, k.id, "grudge", 0.6, e.id);
      if (opinion(s, k, q) < -5) sentence(s, q, e.id, 0.36, "for giving orders");
      if (alive(q)) want(s, q, "ruin", null, k.id, 0.42 + q.drives.temper * 0.25 + (held ? 0.2 : 0), [e.id]);
    });
  }
}

/** Some people look at a crown and see the person under it. */
export function covets(s: Realm, p: Person, k: Person): number {
  if (p.id === k.id || aimOf(s, p.id)?.kind === "crown") return 0;
  return p.drives.ambition * 0.4 + p.drives.guile * 0.42 + Math.max(0, pull(s, p, k)) * 0.35 + opinion(s, p, k) / 500 - spine(s, k) * 0.3 - 0.06;
}
