import {
  addBond, adult, ageOf, alive, bond, chest, coinOf, childrenOf, closeKin, emit, H, headOf, houseRel, isParent, living, livingHouses, opinion, P, related, shiftRel, siblings, spouseOf, threadsOf, unlike, unionOf,
} from "./realm";
import { chance, clamp, int, range } from "./rng";
import { canMarry, kill, marry, say, stake } from "./acts";
import { claimants, press } from "./claims";
import { cadet, leadsOrWill, unite } from "./houses";
import { betroth, betrothed, giveWard, grudgeStr, held, keep, lordsOf, spare, sworn, vow } from "./vows";
import { settleByTreaty } from "./war";
import { schemeAgainst, type Add } from "./storylets";
import { crownOver, holdings } from "./land";
import { rightOf } from "./right";
import type { Id, Person, Realm } from "./types";

/**
 * The slow machinery behind famous successions: promises, hostages, debts,
 * favourites, whispers about blood, and dinners under an enemy's roof. Each is
 * an ordinary thing for these people to do. The disasters are what they add up to.
 */
export function intrigues(s: Realm, add: Add, line: Id[]) {
  const all = living(s), king = s.monarch !== null ? P(s, s.monarch) : null;
  const free = all.filter((p) => p.standing === "free"), adults = free.filter((p) => adult(s, p));
  const war = threadsOf(s, "war")[0], regency = threadsOf(s, "regency")[0];
  const houses = livingHouses(s);
  const since = (type: string, months: number, f: (e: Realm["log"][number]) => boolean = () => true) => {
    for (let i = s.log.length - 1; i >= 0 && s.t - s.log[i].t < months; i--) if (s.log[i].type === type && f(s.log[i])) return true;
    return false;
  };
  const g = (a: Person, b: Person) => bond(s, a.id, b.id, "grudge");

  // ---- brothers and sisters ---------------------------------------------------

  for (const a of free) {
    if (ageOf(s, a) < 8) continue;
    for (const b of free) {
      if (!siblings(a, b) || ageOf(s, b) < 6 || since("squabble", 40, (e) => e.who.includes(a.id) && e.who.includes(b.id))) continue;
      const near = Math.max(stake(s, a.id, line), stake(s, b.id, line)), prize = near > 0.25 || leadsOrWill(s, a) || leadsOrWill(s, b);
      const op = opinion(s, a, b);
      if (op < 30) add("squabble", [a, b], 0.1 + a.drives.temper * 0.3 + (prize ? 0.2 : 0) - op / 160, 2.9 + near, [g(a, b)?.cause], () => {
        const kids = ageOf(s, a) < 16;
        const e = emit(s, "squabble", {
          who: [a, b], houses: [a.house], causes: [g(a, b)?.cause], heat: 2.9 + near,
          text: kids ? say(s, ["{0} pushes {1} into the moat.", "{0} tells {1} {he1} was found in a basket.", "{0} breaks {1}'s wooden sword.", "{0} blames {1} for the fire."])
            : say(s, ["{0} and {1} fight over their mother's ring.", "{0} reads {1}'s letters aloud at dinner.", "{0} tells the court what {1} did as a child.", "{0} takes {1}'s horse and calls it a loan.", "{0} says their father always preferred {him0}. {1} throws a plate."]),
        });
        addBond(s, b.id, a.id, "grudge", 0.3 + b.drives.temper * 0.35 + (prize ? 0.1 : 0), e.id);
        addBond(s, a.id, b.id, "grudge", 0.22 + a.drives.temper * 0.2, e.id);
      });
      // Sharing a house gets harder once somebody owns it.
      if (adult(s, a) && houses.length < 7 && headOf(s, a.house)?.id === b.id && a.house === b.house && H(s, a.house).power > 18 && !regency && !war && ageOf(s, a) < 58) {
        const hurt = grudgeStr(s, a.id, b.id);
        if (hurt > 0.3) add("cadet", [a, b], hurt * 0.55 + a.drives.ambition * 0.35, 5.8, [g(a, b)?.cause], () => cadet(s, a, g(a, b)?.cause ?? null, b));
      }
    }
    // A parent has a favourite, and everybody at the table knows who.
    if (adult(s, a)) {
      const kids = childrenOf(s, a.id).filter((c) => alive(c) && ageOf(s, c) > 7 && c.standing === "free");
      if (kids.length > 1 && !since("favoured", 90, (e) => e.who[0] === a.id)) {
        const by = [...kids].sort((x, y) => opinion(s, a, y) - opinion(s, a, x)), pet = by[0], other = by[by.length - 1];
        const gap = opinion(s, a, pet) - opinion(s, a, other);
        add("favoured", [a, pet, other], 0.1 + gap / 110 + stake(s, a.id, line) * 0.2, 3.3, [], () => {
          const e = emit(s, "favoured", { who: [a, pet, other], houses: [a.house], heat: 3.3, text: say(s, ["{0} gives {1} a castle. {2} gets a book.", "{0} calls {1} the clever one. {2} hears it.", "{0} forgets {2}'s birthday and throws a feast for {1}.", "{0} takes {1} hunting, and leaves {2} with the accounts."]) });
          addBond(s, other.id, pet.id, "grudge", 0.35 + other.drives.ambition * 0.3, e.id);
          addBond(s, other.id, a.id, "grudge", 0.25, e.id);
        });
      }
    }
  }

  // ---- parents who would do anything for them ---------------------------------

  if (threadsOf(s, "plot").length < 2) for (let r = 1; r < Math.min(6, line.length); r++) {
    const c = P(s, line[r]), first = P(s, line[r - 1]);
    for (const id of [c.mother, c.father]) {
      const x = id !== null ? P(s, id) : null;
      if (!x || !alive(x) || x.standing !== "free" || isParent(x, first) || x.id === s.monarch || spouseOf(s, x)?.id === first.id || !adult(s, first)) continue;
      const cold = x.drives.guile * 0.35 + (1 - x.drives.mercy) * 0.4 + x.drives.ambition * 0.35 - x.drives.faith * 0.12;
      if (opinion(s, x, first) < 24 && !threadsOf(s, "plot").some((t) => t.by === x.id))
        add("plot", [x, first], cold - 0.12, 5.6, [g(x, first)?.cause], () => schemeAgainst(s, x, first, "heir", [g(x, first)?.cause ?? null], c));
    }
  }

  // ---- whispers about blood ---------------------------------------------------

  for (const c of all) {
    if (c.father === null || c.mother === null || c.bastard || c.doubt > 0.8) continue;
    const near = stake(s, c.id, line);
    if (near < 0.3 || since("rumour", 12 * 9, (e) => e.who[1] === c.id)) continue;
    // The face gives it away. Or somebody simply says so, which works nearly as well.
    const odd = clamp((unlike(s, c) - 0.03) * 9);
    const z = adults.filter((q) => q.id !== c.id && !isParent(q, c) && !siblings(q, c) && q.id !== spouseOf(s, c)?.id)
      .map((q) => ({ q, v: q.drives.guile * 0.35 - opinion(s, q, c) / 260 + odd * 0.4 + (1 - q.honour) * 0.15 + (line.includes(q.id) ? 0.12 : 0) })).sort((a, b) => b.v - a.v)[0];
    if (!z || (odd < 0.2 && opinion(s, z.q, c) > -12)) continue;
    const mother = P(s, c.mother), hint = s.log.filter((e) => (e.type === "affair" || e.type === "exposed") && e.who.includes(mother.id)).pop()?.id;
    add("rumour", [z.q, c, mother], z.v - 0.26, 5, [hint, g(z.q, c)?.cause], () => {
      c.doubt = clamp(c.doubt + 0.24 + odd * 0.3);
      const e = emit(s, "rumour", { who: [z.q, c, mother], houses: [c.house], causes: [hint, g(z.q, c)?.cause], heat: 5, text: say(s, odd > 0.3 ? ["{0} points out that {1} looks nothing like {his1} father.", "{0} stands under the old king's portrait and asks where {1} got that nose."] : ["{0} says {1} is another man's child. There is no proof.", "{0} spreads a story about {2} and a musician.", "{0} asks why {1} has nobody's chin.", "Somebody is saying {1} is a bastard. It is {0}."]) });
      addBond(s, c.id, z.q.id, "grudge", 0.5, e.id);
      if (alive(mother)) addBond(s, mother.id, z.q.id, "grudge", 0.5, e.id);
    });
  }

  // ---- promises of marriage -----------------------------------------------------

  const settled = (p: Person) => !!unionOf(s, p) || !!betrothed(s, p.id) || p.standing !== "free" || s.threads.some((t) => (t.kind === "courtship" && (t.target === p.id || t.suitors.some((q) => q.who === p.id))) || (t.kind === "affair" && (t.a === p.id || t.b === p.id)));
  if (!war && threadsOf(s, "betrothal").length < 3) for (const h of houses) for (const k of houses) {
    if (h.id >= k.id || h.power + k.power < 45) continue;
    const X = headOf(s, h.id), Y = headOf(s, k.id);
    if (!X || !Y || !adult(s, X) || !adult(s, Y)) continue;
    const pool = (id: Id) => free.filter((p) => p.house === id && !settled(p) && ageOf(s, p) > 5 && ageOf(s, p) < 32 && !childrenOf(s, p.id).length).sort((a, b) => stake(s, b.id, line) - stake(s, a.id, line) || (leadsOrWill(s, b) ? 1 : 0) - (leadsOrWill(s, a) ? 1 : 0)).slice(0, 3);
    const pair = pool(h.id).flatMap((a) => pool(k.id).filter((b) => a.sex !== b.sex && Math.abs(ageOf(s, a) - ageOf(s, b)) < 8 && !related(s, a.id, b.id)).map((b) => [a, b] as const))[0];
    if (!pair) continue;
    const rel = houseRel(s, h.id, k.id), peace = rel < -0.3;
    const last = peace ? s.log.filter((e) => e.houses.includes(h.id) && e.houses.includes(k.id) && e.heat > 4).pop()?.id : undefined;
    add("betrothal", [...pair], 0.3 + (peace ? 0.18 : 0.1 + rel * 0.15) + Math.max(stake(s, pair[0].id, line), stake(s, pair[1].id, line)) * 0.2 + (X.drives.ambition + Y.drives.ambition) * 0.08, 4, [last], () =>
      betroth(s, pair[0], pair[1], [last ?? null], peace ? "{h0} and {h1} will make peace with a wedding: {0} and {1}." : undefined));
  }
  for (const t of threadsOf(s, "betrothal")) for (const [x, y] of [[P(s, t.a), P(s, t.b)], [P(s, t.b), P(s, t.a)]]) {
    if (!adult(s, x) || x.standing !== "free") continue;
    // The heart, or a better offer.
    const o = adults.filter((q) => q.id !== y.id && q.sex !== x.sex && !betrothed(s, q.id) && Math.abs(ageOf(s, q) - ageOf(s, x)) < 14 && canMarry(s, x, q))
      .map((q) => ({ q, love: opinion(s, x, q) / 100 * x.drives.passion, gain: (stake(s, q.id, line) + H(s, q.house).power / 100 - stake(s, y.id, line) - H(s, y.house).power / 100) * x.drives.ambition * 0.6 }))
      .sort((a, b) => Math.max(b.love, b.gain) - Math.max(a.love, a.gain))[0];
    if (!o) continue;
    const pullOf = Math.max(o.love, o.gain);
    add("elope", [x, o.q, y], 0.1 + pullOf * 1.1 + x.drives.passion * 0.25 - x.honour * 0.35, 6, [t.cause, bond(s, x.id, o.q.id, "love")?.cause], () =>
      marry(s, x, o.q, o.love > o.gain ? 0.88 : 0.45, [t.cause, bond(s, x.id, o.q.id, "love")?.cause ?? null], o.love > o.gain ? `{0} marries {1} in secret, though ${x.name} was promised to ${y.name}.` : `{0} marries {1}. ${x.name} was promised to ${y.name}, who had less land.`, "elope"));
  }

  // ---- two houses under one roof --------------------------------------------------

  for (const u of s.unions) {
    if (u.end !== null || s.t - u.start < 8) continue;
    const a = P(s, u.a), b = P(s, u.b);
    if (a.house === b.house || a.standing !== "free" || b.standing !== "free" || !leadsOrWill(s, a) || !leadsOrWill(s, b)) continue;
    const child = childrenOf(s, a.id).find((c) => alive(c) && isParent(b, c) && !c.bastard && ageOf(s, c) > 3);
    const A = H(s, a.house), B = H(s, b.house);
    // Joining only appeals to families who cannot stand alone.
    if (houses.length < 6 || holdings(s, A.id).length + holdings(s, B.id).length > 4 || A.arms.length || B.arms.length) continue;
    if (!child || A.power < 24 || B.power < 24 || s.t - Math.max(A.founded, B.founded) < 12 * 14) continue;
    const keepsA = king?.house !== B.id && (king?.house === A.id || child.house === A.id || A.power >= B.power);
    add("unite", [a, b, child], 0.2 + u.love * 0.2 + (a.drives.ambition + b.drives.ambition) * 0.14 + houseRel(s, A.id, B.id) * 0.12, 7.2, [u.event], () =>
      keepsA ? unite(s, A.id, B.id, a, b, [u.event], child) : unite(s, B.id, A.id, b, a, [u.event], child));
  }

  // ---- claims ----------------------------------------------------------------------

  if (king && !war && !threadsOf(s, "claim").length && !since("challenge", 12 * 17)) {
    const list = claimants(s, king, line);
    const boy = ageOf(s, king) < 16;
    for (const { p, c } of list) {
      if (!adult(s, p) || crownOver(s, p.house) || p.standing === "jail" || since("claim", 60, (e) => e.who[0] === p.id)) continue;
      const word = sworn(s, p.id, king.id);
      add("claim", [p, king], p.drives.ambition * 0.75 + c.str * 0.62 + grudgeStr(s, p.id, king.id) * 0.2 - opinion(s, p, king) / 300 - (word ? p.honour * 0.3 : 0) - (held(s, p, king.house) ? 0.2 : 0) - (boy ? 0.36 : 0.5) - (rightOf(s, king.house) - 0.35) * 0.45 - s.weary * 0.15 + Math.min(0.4, chest(s, p.id) * 0.005), 5.8 + (boy ? 0.5 : 0),
        [g(p, king)?.cause, s.log.filter((e) => e.type === "coronation" && e.who[0] === king.id).pop()?.id], () => press(s, p, king, c, null, [coinOf(s, p.id), g(p, king)?.cause, s.log.filter((e) => e.type === "coronation" && e.who[0] === king.id).pop()?.id]));
    }
    // Some would rather own a monarch than be one.
    for (const y of lordsOf(s, king.house)) {
      const hate = -opinion(s, y, king) / 100, mine = list.filter((x) => x.p.id !== y.id && opinion(s, y, x.p) > -12).sort((a, b) => b.c.str + opinion(s, y, b.p) / 200 - a.c.str - opinion(s, y, a.p) / 200)[0];
      if (!mine || H(s, y.house).power < 34 || (hate < 0.05 && !boy)) continue;
      add("claim", [mine.p, king, y], y.drives.ambition * 0.4 + y.drives.guile * 0.2 + hate * 0.5 + mine.c.str * 0.3 - 0.28 - (held(s, y, king.house) ? 0.2 : 0), 6, [g(y, king)?.cause], () => press(s, mine.p, king, mine.c, y, [coinOf(s, mine.p.id), coinOf(s, y.id), g(y, king)?.cause]));
    }
    // And whoever has the crown can count too.
    const boss = regency ? P(s, regency.regent) : king;
    const risk = list.find((x) => x.p.id !== boss.id && !isParent(boss, x.p) && x.c.str > 0.45 && x.p.standing !== "exile" && (adult(s, x.p) || x.p.crowned !== null));
    if (risk && boss.standing === "free" && threadsOf(s, "plot").length < 2 && !threadsOf(s, "plot").some((t) => t.by === boss.id))
      add("plot", [boss, risk.p], (1 - boss.drives.mercy) * 0.5 + boss.drives.guile * 0.2 + risk.c.str * 0.3 - boss.honour * 0.3 - opinion(s, boss, risk.p) / 300, 5.8, [g(boss, risk.p)?.cause], () => schemeAgainst(s, boss, risk.p, "fear", [g(boss, risk.p)?.cause ?? null]));
  }

  // ---- the business of ruling --------------------------------------------------------

  if (king && !war) {
    const boss = regency ? P(s, regency.regent) : king, lords = lordsOf(s, king.house);
    const heir = line.length ? P(s, line[0]) : null;
    if (heir && !regency && ageOf(s, king) > 40 && lords.length > 1 && !since("oath", 12 * 18, (e) => e.who[1] === heir.id)) {
      const shaky = (heir.sex === "f" && s.law !== "eldest" ? 0.25 : heir.sex === "f" ? 0.12 : 0) + (!adult(s, heir) ? 0.2 : 0) + (s.law === "chosen" ? 0.15 : 0) + heir.doubt * 0.3 + (heir.house !== king.house ? 0.15 : 0);
      add("oath", [king, heir], 0.2 + shaky + king.drives.guile * 0.12, 5, [], () => {
        const e = emit(s, "oath", { who: [king, heir, ...lords.slice(0, 3)], houses: lords.map((l) => l.house), heat: 5, text: say(s, ["{0} makes every lord swear to crown {1}.", "One by one, the lords kneel to {1} because {0} is watching."]) });
        for (const l of lords) vow(s, "fealty", l, heir, e.id, { about: heir.id, size: 0.6 });
      });
    }
    const rich = lords.filter((l) => H(s, l.house).power > 38 && opinion(s, l, king) > -14).sort((a, b) => H(s, b.house).power - H(s, a.house).power)[0];
    if (rich && H(s, king.house).power < 56 && !s.vows.some((v) => v.kind === "debt" && v.to === rich.id))
      add("loan", [king, rich], 0.55 + (52 - H(s, king.house).power) / 70, 3.8, [], () => {
        const e = emit(s, "loan", { who: [king, rich], houses: [rich.house], heat: 3.4, text: say(s, ["{0} borrows a fortune from {1}.", "{1} lends {0} the money. {0} signs without reading."]) });
        H(s, king.house).power = clamp(H(s, king.house).power + 14, 0, 100);
        H(s, rich.house).power = clamp(H(s, rich.house).power - 6, 0, 100);
        vow(s, "debt", king, rich, e.id, { size: 0.6, due: s.t + int(s, 60, 150) });
      });
    for (const v of s.vows) if (v.kind === "favour" && v.by === king.id) {
      const y = P(s, v.to);
      if (!alive(y)) continue;
      add("reward", [king, y], 0.02 + king.honour * 0.4 + opinion(s, king, y) / 160, 3.6, [v.event], () => {
        const e = emit(s, "reward", { who: [king, y], houses: [y.house], causes: [v.event], heat: 3.6, text: say(s, ["{0} pays for the crown: {1} gets three castles.", "{0} makes {1} the second most important person in the realm."]) });
        H(s, y.house).power = clamp(H(s, y.house).power + 12, 0, 100);
        keep(s, v);
        addBond(s, y.id, king.id, "friend", 0.5, e.id);
      });
    }
    const pet = adults.filter((q) => q.id !== king.id && q.house !== king.house && spouseOf(s, king)?.id !== q.id && (bond(s, king.id, q.id, "friend")?.str ?? 0) + (bond(s, king.id, q.id, "love")?.str ?? 0) > 0.4)[0];
    if (pet && !regency && !since("favourite", 12 * 9)) add("favourite", [king, pet], 0.3 + king.drives.passion * 0.25 + (1 - king.drives.guile) * 0.15, 4.2, [bond(s, king.id, pet.id, "friend")?.cause ?? bond(s, king.id, pet.id, "love")?.cause], () => {
      const e = emit(s, "favourite", { who: [king, pet], houses: [pet.house], causes: [bond(s, king.id, pet.id, "friend")?.cause ?? bond(s, king.id, pet.id, "love")?.cause], heat: 4.2, text: say(s, ["{0} gives {1} everything. The other lords notice.", "Nobody sees {0} without asking {1} first."]) });
      H(s, pet.house).power = clamp(H(s, pet.house).power + 10, 0, 100);
      for (const l of lords) if (l.id !== pet.id && l.drives.ambition > 0.4) { addBond(s, l.id, pet.id, "grudge", 0.45 + l.drives.ambition * 0.2, e.id); addBond(s, l.id, king.id, "grudge", 0.18, e.id); }
    });
    // Children travel between houses, for schooling or for safekeeping.
    for (const l of lords) {
      const c = spare(s, l.house);
      if (!c || held(s, l, king.house) || isParent(king, c)) continue;
      const wary = -opinion(s, boss, l) / 100 + H(s, l.house).power / 220;
      add("ward", [c, king], wary > 0.25 ? 0.2 + wary * 0.5 + boss.drives.guile * 0.15 : 0.16 + houseRel(s, l.house, king.house) * 0.2, wary > 0.25 ? 5 : 3.4, [g(boss, l)?.cause], () => {
        const e = giveWard(s, c, king, g(boss, l)?.cause ?? null, wary > 0.25);
        if (wary > 0.25) addBond(s, l.id, boss.id, "grudge", 0.3, e.id); else shiftRel(s, l.house, king.house, 0.2);
      });
    }
  }

  // ---- war, at the table ----------------------------------------------------------------

  if (war && war.rounds > 0 && !s.feast && war.sides.length === 2) {
    const [A, B] = war.sides.map((z) => P(s, z.claimant));
    const [low, high] = war.sides[0].str < war.sides[1].str ? [A, B] : [B, A];
    if (low.standing !== "jail") add("parley", [low, high], 0.35 + low.drives.guile * 0.25 + high.drives.mercy * 0.15, 5.4, [war.cause], () => {
      const e = emit(s, "parley", { who: [low, high], houses: [low.house, high.house], causes: [war.cause], heat: 5.4, text: say(s, ["{0} invites {1} to supper to talk peace. No swords.", "{0} and {1} agree to talk, unarmed."]) });
      gather(s, low, e.id, 3, true, adults.filter((p) => p.house === high.house || p.id === high.id));
      war.next = s.feast!.until + 1;
    });
  }
  const f = s.feast;
  if (f) for (const x of adults) {
    if (x.house !== P(s, f.host).house) continue;
    if (x.id !== f.host && headOf(s, x.house)?.id !== x.id) continue;
    for (const id of f.guests) {
      const v = P(s, id);
      if (!alive(v) || v.house === x.house || v.standing === "cloister" || v.standing === "away" || !adult(s, v)) continue;
      const foe = !!war && war.sides.some((z) => z.claimant === v.id) && war.sides.some((z) => z.claimant === x.id);
      const hurt = Math.max(grudgeStr(s, x.id, v.id), foe ? 0.55 : 0);
      if (hurt < 0.5) continue;
      const cold = (1 - x.drives.mercy) * 0.5 + x.drives.guile * 0.35 + (1 - x.honour) * 0.4 - x.drives.faith * 0.35;
      if (cold < 0.5) continue;
      add("ambush", [x, v], cold * 0.9 + hurt * 0.35, 8.4, [g(x, v)?.cause, f.event], () => ambush(s, x, v));
    }
  }
}

/** A roof, a table, and a list of who is under it. */
export function gather(s: Realm, host: Person, event: Id, months: number, truce: boolean, guests: Person[]) {
  s.feast = { host: host.id, guests: guests.filter((p) => p.house !== host.house).map((p) => p.id), until: s.t + months, event, truce };
}

function ambush(s: Realm, x: Person, v: Person) {
  const f = s.feast!, cause = bond(s, x.id, v.id, "grudge")?.cause ?? null;
  const wed = s.log[f.event].type === "wedding";
  s.feast = null;
  const e = emit(s, "ambush", {
    who: [x, v], houses: [x.house, v.house], causes: [cause, f.event], heat: 9, title: wed ? "Blood at the wedding" : "The doors are locked",
    text: wed ? say(s, ["{0} waits for the music to stop, then locks the doors on {1}."]) : say(s, ["{0} invited {1} to supper as a guest. Then the doors were locked.", "{0} promised {1} safety, and lied."]),
  });
  const kin = f.guests.map((i) => P(s, i)).filter((q) => alive(q) && q.id !== v.id && q.house === v.house && adult(s, q)).slice(0, 4);
  // Nobody trusts that roof again.
  x.honour = clamp(x.honour - 0.6);
  for (const h of livingHouses(s)) if (h.id !== x.house) shiftRel(s, h.id, x.house, h.id === v.house ? -1.2 : -0.3);
  for (const q of living(s)) if (q.house !== x.house && adult(s, q) && q.honour > 0.6 && !closeKin(s, q, x)) addBond(s, q.id, x.id, "grudge", 0.28, e.id);
  for (const q of [v, ...kin]) {
    if (!alive(q)) continue;
    if (q === v ? chance(s, 0.86 - q.drives.guile * 0.2) : chance(s, 0.52)) kill(s, q, "dagger", { killer: x, causes: [e.id], type: "murder", text: q === v ? "{0} dies at {1}'s table." : say(s, ["{0} does not reach the door.", "{0} dies next to the cake.", "{0} is killed with a carving knife."]) });
    else {
      q.scar ||= chance(s, 0.4);
      emit(s, "survived", { who: [q, x], causes: [e.id], heat: 5.5, text: say(s, ["{0} escapes {1}'s hall through the kitchens.", "{0} hides among the dead, then walks home."]) });
      addBond(s, q.id, x.id, "grudge", 1, e.id);
    }
  }
}

/** The truce runs out. Either there is a treaty or there is another battle. */
export function endParley(s: Realm) {
  const f = s.feast, w = threadsOf(s, "war")[0];
  if (!f || !f.truce || s.t < f.until) return;
  s.feast = null;
  if (!w || w.sides.length !== 2) return;
  const [hi, lo] = [...w.sides].sort((a, b) => b.str - a.str), A = P(s, hi.claimant), B = P(s, lo.claimant);
  const will = A.drives.mercy * 0.4 + B.drives.mercy * 0.2 + (A.honour + B.honour) * 0.2 - (A.drives.temper + B.drives.temper) * 0.15 + (hi.str / Math.max(1, lo.str) - 1) * 0.12 + range(s, -0.15, 0.15);
  if (will > 0.33) settleByTreaty(s, w, hi, lo, f.event);
  else emit(s, "parley", { who: [B, A], causes: [f.event], heat: 3.6, text: say(s, ["{0} and {1} leave by different doors. The war goes on.", "The talks fail over the seating."]) });
}
