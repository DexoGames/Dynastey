import {
  addBond, addThread, adult, ageOf, alive, chest, dropThread, emit, H, headOf, houseRel, living, livingHouses, opinion, P, shiftRel, threadsOf,
} from "./realm";
import { chance, clamp, int, pick, range } from "./rng";
import { placeName } from "./names";
import { apply, crown, kill, say, type Fate } from "./acts";
import { crownOver, endSchism, front, holdings, overrun, raiseCrown, schisms, seatOf } from "./land";
import { isFree } from "./lords";
import { cadet } from "./houses";
import { thank } from "./claims";
import { betroth, betrothed, forswear, giveWard, hostagesPay, spare, sworn } from "./vows";
import { related } from "./realm";
import { rightOf } from "./right";
import type { Id, Person, Realm, ThreadOf, WarReason, WarSide } from "./types";

type War = ThreadOf<"war">;

/** Every house picks a side according to who its head can stand. */
export function startWar(s: Realm, reason: WarReason, claimants: Person[], causes: (Id | null)[], sworn2: Id[][] = [], maker: Id | null = null) {
  // Nobody fights their own family and keeps the family name.
  for (const [i, c] of claimants.entries()) if (i > 0 && c.house === claimants[0].house && holdings(s, c.house).length > 1 && livingHouses(s).length < 10) cadet(s, c, causes.find((x) => x !== null) ?? null, claimants[0], null, true);
  const sides: WarSide[] = claimants.map((c) => ({ claimant: c.id, first: c.id, houses: [], str: 0, start: 0 }));
  const broken: { head: Person; to: Person; event: Id }[] = [];
  for (const h of livingHouses(s)) {
    const set = sworn2.findIndex((x) => x.includes(h.id));
    if (set >= 0 && !claimants.some((c) => c.house === h.id)) { sides[set].houses.push(h.id); continue; }
    const own = claimants.findIndex((c) => c.house === h.id);
    const head = headOf(s, h.id);
    let best = own;
    if (own < 0) {
      if (!head || crownOver(s, h.id)) continue; // somebody else's war
      const likes = claimants.map((c) => opinion(s, head, c) + rightOf(s, c.house) * 26 + houseRel(s, h.id, c.house) * 40 + (sworn(s, head.id, c.id) ? 12 + head.honour * 60 : 0) + (living(s).some((q) => q.house === h.id && q.ward === c.house) ? 24 : 0) + range(s, -15, 15));
      best = likes.indexOf(Math.max(...likes));
      if (likes[best] < -12 && head.drives.valour < 0.6 || isFree(s, h.id) && likes[best] < 34) continue; // sits it out
      claimants.forEach((c, i) => { const v = sworn(s, head.id, c.id); if (v && i !== best) { broken.push({ head, to: c, event: v.event }); forswear(s, v, v.event); } });
    }
    sides[best].houses.push(h.id);
  }
  sides.forEach((x, i) => {
    const c = claimants[i];
    x.str = x.start = 22 + x.houses.reduce((n, h) => n + H(s, h).power * (h === c.house ? 0.9 : 0.55), 0) + Math.min(36, chest(s, c.id) * 0.3) + c.drives.valour * 14 + c.drives.charm * 8 + (i === 0 ? 8 : 0) - (adult(s, c) ? 0 : 6);
    // A family at war with itself brings half its men to each side.
    if (i > 0 && claimants[0].house === c.house) { const half = H(s, c.house).power * 0.5; x.str = x.start = x.str + half; if (i === 1) sides[0].str = sides[0].start = Math.max(14, sides[0].str - half * 0.8); }
  });
  const names = claimants.map((_, i) => `{${i}}`);
  const list = names.length > 2 ? `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}` : names.join(" and ");
  const e = emit(s, "war", {
    who: claimants, houses: claimants.map((c) => c.house), causes, heat: 9,
    title: reason === "succession" ? (claimants.length > 2 ? "Three claims, one crown" : "Two claims, one crown") : "The realm is at war",
    text: reason === "succession"
      ? say(s, [`${list} ${names.length > 2 ? "all" : "both"} want the crown.`, `${list} go to war for the crown.`])
      : reason === "rebellion" ? "{1} raises an army against {0}."
      : reason === "return" ? "{1} lands with an army to take {0}'s crown."
      : reason === "reunite" ? "{0} marches to end {1}'s crown."
      : reason === "conquest" ? "{1} marches on {0}. One crown is enough."
      : reason === "claim" ? "{1} goes to war for {0}'s crown."
      : "{1} marches on {0} under a dead name.",
  });
  for (const x of broken.slice(0, 1)) emit(s, "oathbreak", { who: [x.head, x.to], houses: [x.head.house], causes: [x.event, e.id], heat: 5.4, text: say(s, ["{0} swore to stand by {1}, and does not.", "{0} breaks {his0} oath to {1}."]) });
  s.director.phase = "peak";
  s.director.until = s.t + 30;
  s.director.used.war = (s.director.used.war ?? 0) + 1.6;
  addThread(s, { kind: "war", reason, sides, next: s.t + int(s, 2, 4), rounds: 0, cause: e.id });
  s.owed = { maker, houses: sides.map((x) => x.houses.filter((h) => !claimants.some((c) => c.house === h))) };
  for (const a of claimants) for (const b of claimants) if (a !== b) hostagesPay(s, b, a, e.id);
}

export function tickWar(s: Realm, w: War) {
  if (s.t < w.next || s.feast?.truce) return;
  w.next = s.t + int(s, 3, 6);
  w.rounds++;
  const sorted = [...w.sides].sort((a, b) => b.str - a.str);
  // With three claimants the weakest two do not always do the sensible thing.
  const [x, y] = sorted.length > 2 && chance(s, 0.4) ? [sorted[1], sorted[2]] : [sorted[0], sorted[1]];

  if (chance(s, 0.2)) {
    for (const from of w.sides) for (const h of from.houses) {
      if (h === P(s, from.claimant).house) continue;
      const head = headOf(s, h);
      const to = w.sides.find((z) => z !== from);
      if (!head || !to) continue;
      const lead = P(s, to.claimant);
      if (opinion(s, head, lead) + head.drives.guile * 40 + (to.str > from.str ? 15 : -10) > opinion(s, head, P(s, from.claimant)) + 25) {
        from.houses = from.houses.filter((q) => q !== h);
        to.houses.push(h);
        const d = H(s, h).power * 0.5;
        from.str = Math.max(4, from.str - d);
        to.str += d;
        const e = emit(s, "betray", { who: [head, P(s, from.claimant), lead], houses: [h], causes: [w.cause], heat: 6.5, text: say(s, ["{0} changes sides, from {1} to {2}.", "{0} takes {h0} over to {2}. {1} finds out at dawn."]) });
        addBond(s, from.claimant, head.id, "grudge", 0.7, e.id);
        shiftRel(s, h, P(s, from.claimant).house, -0.4);
        head.honour = clamp(head.honour - 0.16);
        return;
      }
    }
  }

  const A = P(s, x.claimant);
  const B = P(s, y.claimant);
  const xWins = chance(s, x.str ** 1.3 / (x.str ** 1.3 + y.str ** 1.3));
  const [win, lose, W, L] = xWins ? [x, y, A, B] : [y, x, B, A];
  const loss = range(s, 0.22, 0.5);
  lose.str *= 1 - loss;
  win.str *= 1 - loss * 0.3;
  const place = placeName(s);
  const e = emit(s, "battle", {
    who: [W, L], houses: [W.house, L.house], causes: [w.cause], heat: 6.5, title: `The Battle of ${place}`,
    text: say(s, [
      `{0} beats {1} at ${place}.`, `{0} wins at ${place}. The river runs red.`, `Fog at ${place}. {0} attacks through it and wins.`,
      `{1} holds the hill at ${place} until noon. {0} has it by dusk.`, `The bridge at ${place} falls, with {1}'s knights on it.`,
      `Three days of rain at ${place}. {0} has better boots.`, `{0} burns {1}'s supplies at ${place}.`, `Both sides claim ${place}. Only {0} is still standing.`,
    ]),
  });
  const field = front(s, win.houses, lose.houses) ?? seatOf(s, L.house) ?? seatOf(s, W.house);
  if (field) e.at = field.id + 1;
  if (chance(s, 0.6)) overrun(s, win.houses, lose.houses, e);
  s.director.until = s.t + 14;
  const fighters = (side: WarSide) =>
    living(s).filter((p) => p.standing === "free" && ageOf(s, p) >= 18 && ageOf(s, p) < 65 && side.houses.includes(p.house) && (p.drives.valour > 0.45 || p.id === side.claimant));
  const atRisk = [...fighters(lose), ...fighters(lose), ...fighters(win)];
  if (atRisk.length && chance(s, 0.42)) {
    const v = pick(s, atRisk);
    const by = pick(s, [...fighters(lose.houses.includes(v.house) ? win : lose), lose.houses.includes(v.house) ? W : L]);
    if (by && by.id !== v.id) {
      if (chance(s, 0.62)) kill(s, v, "battle", { killer: by, causes: [e.id], text: say(s, [`{1} kills {0} at ${place}.`, `{0} dies at ${place}, killed by {1}.`]) });
      else {
        v.scar = true;
        emit(s, "maimed", { who: [v, by], causes: [e.id], heat: 3.2, text: `{1} scars {0} at ${place}.` });
        addBond(s, v.id, by.id, "grudge", 0.4, e.id);
      }
    }
  }
  if (!s.threads.includes(w)) return;
  const strong = Math.max(...w.sides.map((z) => z.str));
  for (const z of [...w.sides]) if (z.str < strong * 0.3 && w.sides.length > 1) fallOut(s, w, z, e.id);
  if (!s.threads.includes(w)) return;
  // Some wars nobody can win. They draw a line instead, and both keep a crown.
  const [hi, lo] = [...w.sides].sort((a, b) => b.str - a.str);
  if (lo && w.sides.length === 2 && w.rounds >= 4 && lo.str > hi.str * 0.5 && chance(s, 0.3) && partition(s, w, hi, lo, e.id)) return;
  if (w.rounds > 7) fallOut(s, w, [...w.sides].sort((a, b) => a.str - b.str)[0], e.id);
}

function partition(s: Realm, w: War, hi: WarSide, lo: WarSide, cause: Id): boolean {
  const main = lo.claimant === s.monarch ? lo : hi, x = main === hi ? lo : hi, K = P(s, main.claimant), X = P(s, x.claimant);
  if (K.house === X.house || !holdings(s, X.house).some((r) => r.id !== s.capital) || !adult(s, X)) return false;
  dropThread(s, w);
  s.owed = null;
  if (s.monarch !== K.id) crown(s, K, "war", [cause]);
  const n = schisms(s).filter((t) => t.king !== X.id).length;
  const e = emit(s, "secede", { who: [X, K], houses: [X.house, K.house], causes: [w.cause, cause], heat: 8, title: n ? "Three crowns" : "Two crowns", text: say(s, ["Neither can win. {0} and {1} draw a line across the map, and both keep a crown.", "{0} and {1} stop fighting, and start calling each other cousin. There are two crowns now."]) });
  raiseCrown(s, X, x.houses.filter((h) => h !== K.house), e);
  cool(s);
  return true;
}

/** The fighting is over, and everybody needs a rest. */
function cool(s: Realm) {
  s.director.phase = "fallout";
  s.director.phaseStart = s.t;
  s.director.until = s.t + int(s, 14, 30);
}

/** A side collapses. If only one is left, that is the answer. */
function fallOut(s: Realm, w: War, side: WarSide, cause: Id) {
  w.sides = w.sides.filter((z) => z !== side);
  const loser = P(s, side.claimant);
  if (w.sides.length > 1) {
    w.sides[0].str += side.str * 0.4;
    emit(s, "warend", { who: [loser], causes: [cause], heat: 5, text: "{0} is out of the war." }).side = { id: side.first, won: false };
    return;
  }
  settle(s, w, w.sides[0], [side], cause);
}

function settle(s: Realm, w: War, won: WarSide, lost: WarSide[], cause: Id) {
  dropThread(s, w);
  const W = P(s, won.claimant);
  const years = Math.max(1, Math.round((s.t - w.start) / 12));
  const e = emit(s, "warend", {
    who: [W, ...lost.map((l) => l.claimant)], houses: [W.house], causes: [w.cause, cause], heat: 7.5,
    text: say(s, [`{0} wins the war after ${years} ${years === 1 ? "year" : "years"}.`, `The war is over. {0} has won.`]),
  });
  e.side = { id: won.first, won: true };
  for (const l of lost) {
    for (const t of schisms(s)) if (t.king === l.claimant) endSchism(s, t);
    // The bill is paid in land.
    const L = P(s, l.claimant).house, n = L === W.house ? 0 : Math.ceil(holdings(s, L).length * (0.65 - W.drives.mercy * 0.4));
    for (let i = 0; i < n; i++) overrun(s, won.houses, [L], e);
  }
  for (const h of won.houses) H(s, h).power = clamp(H(s, h).power + 4, 0, 100);
  for (const l of lost) for (const h of l.houses) {
    H(s, h).power = clamp(H(s, h).power - 9, 4, 100);
    shiftRel(s, h, W.house, -0.25);
  }
  const helped = s.owed?.houses[w.reason === "succession" ? 0 : 1] ?? [], took = s.monarch !== W.id;
  if (took) { crown(s, W, "war", [e.id]); thank(s, W, won.houses.filter((h) => h !== W.house), w.reason === "claim" && helped.length ? s.owed?.maker ?? null : null, e.id); }
  s.owed = null;
  for (const l of lost) {
    const L = P(s, l.claimant);
    if (!alive(L) || L.id === s.monarch) continue;
    const m = W.drives.mercy - W.drives.temper * 0.4 + opinion(s, W, L) / 160 + range(s, -0.2, 0.2);
    const fate: Fate = !adult(s, L) ? "exile" : m < 0.04 ? "execute" : m < 0.3 ? "jail" : m < 0.5 ? "exile" : m < 0.62 ? "cloister" : "pardon";
    apply(s, W, L, fate, e.id, fate === "pardon" ? "" : "for losing");
    const child = L.house !== W.house ? spare(s, L.house) : null;
    if (child) giveWard(s, child, W, e.id, true);
  }
  cool(s);
}

/** Neither side can finish it, so somebody writes a list. */
export function settleByTreaty(s: Realm, w: War, hi: WarSide, lo: WarSide, cause: Id) {
  dropThread(s, w);
  s.owed = null;
  const A = P(s, hi.claimant), B = P(s, lo.claimant);
  const e = emit(s, "warend", { who: [A, B], houses: [A.house, B.house], causes: [w.cause, cause], heat: 6.8, title: "A treaty", text: say(s, s.monarch === A.id ? ["{0} keeps the crown. {1} keeps {his1} head.", "{1} stops asking for {0}'s crown, and goes home alive."]
    : s.monarch === B.id ? ["{0} takes the crown. {1} keeps {his1} head.", "{1} gives up the crown to {0}, and goes home alive."]
    : ["{0} gets the crown. {1} keeps {his1} head.", "{1} stops fighting {0} for the crown, and goes home alive."]) });
  e.side = { id: hi.first, won: true };
  for (const t of schisms(s)) if (t.king === B.id) endSchism(s, t);
  if (s.monarch !== A.id) crown(s, A, "war", [e.id]);
  if (B.id !== s.monarch && alive(B)) B.standing = "free";
  for (const x of [A, B]) x.honour = clamp(x.honour + 0.06);
  const free = living(s).filter((p) => p.standing === "free" && p.union === null && !betrothed(s, p.id) && ageOf(s, p) > 5 && ageOf(s, p) < 34);
  const pair = A.house !== B.house ? free.filter((a) => a.house === A.house).flatMap((a) => free.filter((b) => b.house === B.house && a.sex !== b.sex && Math.abs(ageOf(s, a) - ageOf(s, b)) < 10 && !related(s, a.id, b.id)).map((b) => [a, b] as const))[0] : undefined;
  if (pair) betroth(s, pair[0], pair[1], [e.id], "{h0} and {h1} seal the peace: {0} will marry {1}.");
  const child = A.house !== B.house ? spare(s, B.house) : null;
  if (child && !pair?.includes(child)) giveWard(s, child, A, e.id, true);
  cool(s);
}

/** Called on every death: a cause can outlive its claimant only if somebody inherits it. */
export function claimantFell(s: Realm, p: Person, cause: Id) {
  for (const w of threadsOf(s, "war")) {
    const side = w.sides.find((z) => z.claimant === p.id);
    if (!side) continue;
    const kid = s.people.filter((q) => (q.father === p.id || q.mother === p.id) && alive(q) && adult(s, q) && q.standing === "free" && !w.sides.some((z) => z.claimant === q.id))
      .sort((a, b) => a.born - b.born)[0];
    if (kid && kid.drives.ambition + kid.drives.valour > 0.9 && s.monarch !== null) {
      side.claimant = kid.id;
      side.str *= 0.85;
      emit(s, "rebel", { who: [kid, p], houses: [kid.house], causes: [cause], heat: 6, text: "{0} carries on {1}'s war." });
      continue;
    }
    w.sides = w.sides.filter((z) => z !== side);
    if (w.sides.length === 1) settle(s, w, w.sides[0], [], cause);
  }
}
