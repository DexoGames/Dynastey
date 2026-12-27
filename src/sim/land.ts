import {
  addBond, addThread, adult, alive, bond, childrenOf, dropThread, emit, H, headOf, houseRel, isParent, livingHouses, membersOf, opinion, P, shiftRel, spouseOf, threadsOf, since, unionOf,
} from "./realm";
import { chance, clamp, int, pick, range } from "./rng";
import { kill, say, stake } from "./acts";
import { startWar } from "./war";
import { cadet, toSettle } from "./houses";
import { lineOfSuccession } from "./succession";
import { giveWard, spare, sworn } from "./vows";
import { upstart } from "./storylets";
import { sees } from "./sway";
import { bow, feudOf, isFree, loyal } from "./lords";
import type { Add } from "./storylets";
import type { Happening, House, Id, Person, Realm, Region, Terrain, ThreadOf } from "./types";

/**
 * Land is what power is made of. Every house is as strong as the regions it
 * holds and how willingly they are held. Regions have tempers of their own:
 * they remember old families, resent distant ones, and slip away from anyone
 * who has more than they can watch. Nobody plans a power vacuum. It is what is
 * left when a house dies, a region throws its lord out, or a crown is too weak
 * to be obeyed, and the neighbours can all see it.
 */
export type Schism = ThreadOf<"schism">;

// ---- making the map --------------------------------------------------------

const NAMES: Record<Terrain, string[]> = {
  plain: ["Ashdale", "Harrowvale", "Goldacre", "Summerlea", "Broadmead", "Wheatley"],
  forest: ["Oakshire", "Thornwold", "Foxholt", "Deepwood", "Hollin", "Birkwood"],
  hill: ["Highfell", "Skarn", "Ironcombe", "The Teeth", "Ravenscar", "Craghold"],
  marsh: ["Sedgeholm", "Saltfen", "Eelwater", "Mirefold", "Reedham", "Wetherby"],
  moor: ["Lowmoor", "Coldreach", "Barrowdown", "Windle", "Heatherley", "Greyrigg"],
  coast: ["Merrow", "Gullhaven", "Eastmere", "Shingle", "Saltstrand", "Pilot's Rest"],
};
/** Rich and quiet at one end, poor and proud at the other. */
const NATURE: Record<Terrain, [wealth: number, wild: number]> = { plain: [0.82, 0.12], coast: [0.68, 0.28], forest: [0.48, 0.45], marsh: [0.32, 0.62], hill: [0.42, 0.68], moor: [0.26, 0.78] };

const W = 100, D = 70;
type V = [number, number];

/** A patch of country around each site: whatever is nearer to it than to any other. */
function cell(sites: V[], i: number): { poly: V[]; across: number[] } {
  let poly: V[] = [[0, 0], [W, 0], [W, D], [0, D]], across = [-1, -1, -1, -1];
  const [ax, ay] = sites[i];
  sites.forEach(([bx, by], j) => {
    if (j === i) return;
    const mx = (ax + bx) / 2, my = (ay + by) / 2, nx = bx - ax, ny = by - ay, side = (p: V) => (p[0] - mx) * nx + (p[1] - my) * ny;
    const np: V[] = [], na: number[] = [];
    poly.forEach((p, k) => {
      const q = poly[(k + 1) % poly.length], a = side(p), b = side(q);
      const cut = (): V => { const t = a / (a - b); return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]; };
      if (a <= 0) { np.push(p); na.push(across[k]); if (b > 0) { np.push(cut()); na.push(j); } }
      else if (b <= 0) { np.push(cut()); na.push(across[k]); }
    });
    poly = np; across = na;
  });
  return { poly, across };
}

export function survey(s: Realm) {
  const sites: V[] = [];
  while (sites.length < 46) {
    let best: V = [0, 0], far = -1;
    for (let k = 0; k < 14; k++) {
      const p: V = [range(s, 3, W - 3), range(s, 3, D - 3)], d = Math.min(99, ...sites.map((q) => Math.hypot(q[0] - p[0], q[1] - p[1])));
      if (d > far) { far = d; best = p; }
    }
    sites.push(best);
  }
  // A coastline with bays in it: distance from the middle, bent by a few slow waves.
  const waves = [1, 2, 3, 5].map((n) => ({ n, a: range(s, 0.05, 0.2), p: range(s, 0, 6.28) }));
  const out = (p: V) => {
    const x = (p[0] - W / 2) / (W / 2), y = (p[1] - D / 2) / (D / 2), t = Math.atan2(y, x);
    return Math.hypot(x, y) / (1 + waves.reduce((v, w) => v + w.a * Math.sin(w.n * t + w.p), 0));
  };
  const cells = sites.map((_, i) => cell(sites, i));
  const count = int(s, 15, 17), order = sites.map((p, i) => ({ i, v: out(p) })).sort((a, b) => a.v - b.v).map((x) => x.i);
  const shares = (i: number, j: number) => { const c = cells[i]; return c.across.some((x, k) => { const p = c.poly[k], q = c.poly[(k + 1) % c.poly.length]; return x === j && Math.hypot(p[0] - q[0], p[1] - q[1]) > 2.5; }); };
  const land: number[] = [order[0]];
  for (const i of order.slice(1)) if (land.length < count && !cells[i].across.includes(-1) && land.some((j) => shares(i, j))) land.push(i);
  const id = new Map(land.map((i, k) => [i, k])), used = new Set<string>();
  s.regions = land.map((i, k) => {
    const c = cells[i], shore = c.across.filter((x) => !id.has(x)).length / c.across.length;
    const kind: Terrain = shore > 0.4 && chance(s, 0.65) ? "coast" : k === 0 ? "plain" : pick(s, ["plain", "plain", "forest", "forest", "hill", "hill", "marsh", "moor"] as const);
    const left = NAMES[kind].filter((n) => !used.has(n)), name = pick(s, left.length ? left : Object.values(NAMES).flat().filter((n) => !used.has(n)));
    used.add(name);
    const cx = c.poly.reduce((v, p) => v + p[0], 0) / c.poly.length, cy = c.poly.reduce((v, p) => v + p[1], 0) / c.poly.length;
    return {
      id: k, name, kind, x: cx, y: cy, poly: c.poly, across: c.across.map((x) => id.get(x) ?? null),
      near: land.filter((j) => j !== i && shares(i, j)).map((j) => id.get(j)!),
      wealth: clamp(NATURE[kind][0] + range(s, -0.14, 0.14)), wild: clamp(NATURE[kind][1] + range(s, -0.14, 0.14)), holder: null, heart: null, since: 0, unrest: 0,
    } satisfies Region;
  });
  s.capital = [...s.regions].sort((a, b) => b.wealth * 2 + b.near.length * 0.2 - a.wealth * 2 - a.near.length * 0.2)[0].id;
  s.regions[s.capital].wild *= 0.4;
}

/** The first families put down roots, as far from each other as they can. */
export function settleIn(s: Realm, shares: [Id, number][]) {
  const free = () => s.regions.filter((r) => r.holder === null);
  shares.forEach(([h], i) => {
    const r = i === 0 ? s.regions[s.capital] : free().sort((a, b) => Math.min(...taken().map((x) => hops(s, b, x))) - Math.min(...taken().map((x) => hops(s, a, x))) || a.wild - b.wild)[0];
    r.holder = r.heart = h;
  });
  function taken() { return s.regions.filter((r) => r.holder !== null); }
  for (let n = 1; n < 6; n++) for (const [h, want] of shares) {
    if (n >= want) continue;
    const r = free().filter((x) => x.near.some((y) => s.regions[y].holder === h)).sort((a, b) => a.wild - b.wild)[0];
    if (r) r.holder = r.heart = h;
  }
  for (const r of s.regions) { r.since = -12 * 40; r.unrest = r.wild * 0.4; }
  for (const h of livingHouses(s)) h.power = might(s, h.id);
}

// ---- reading it ------------------------------------------------------------

export const r$ = (r: Region) => `[r${r.id}|${r.name}]`;
export const holdings = (s: Realm, h: Id) => s.regions.filter((r) => r.holder === h);
export function seatOf(s: Realm, h: Id): Region | null {
  let a: Region | null = null;
  for (const b of s.regions) if (b.holder === h && (!a || (Number(b.id === s.capital) - Number(a.id === s.capital) || Number(b.heart === h) - Number(a.heart === h) || a.since - b.since || b.wealth - a.wealth) > 0)) a = b;
  return a;
}
/** How far it is from each region to the others. Holders change, but the map never does. */
const roads = new WeakMap<Region, number[]>();
export function hops(s: Realm, a: Region, b: Region): number {
  let far = roads.get(a);
  if (!far) {
    roads.set(a, (far = []));
    far[a.id] = 0;
    for (let level = [a.id]; level.length;) {
      const next: Id[] = [];
      for (const x of level) for (const y of s.regions[x].near) if (far[y] === undefined) { far[y] = far[x] + 1; next.push(y); }
      level = next;
    }
  }
  return far[b.id] ?? 9;
}
/** What a house can put in the field, going by its land alone. */
export function might(s: Realm, h: Id): number {
  return clamp(9 + holdings(s, h).reduce((n, r) => n + (6 + r.wealth * 13) * (1 - r.unrest * 0.65) + (r.id === s.capital ? 5 : 0), 0), 0, 100);
}
export const schisms = (s: Realm) => threadsOf(s, "schism");
/** The other crown a house answers to, if it does not answer to the first one. */
export const crownOver = (s: Realm, h: Id): Schism | null => schisms(s).find((t) => t.houses.includes(h)) ?? null;
/** How far the monarch's word carries, 0..1. */
export function authority(s: Realm): number {
  if (s.monarch === null) return 0;
  const k = P(s, s.monarch), rest = livingHouses(s).filter((h) => h.id !== k.house && loyal(s, h.id)), out = livingHouses(s).filter((h) => isFree(s, h.id)).length, top = Math.max(20, ...rest.map((h) => h.power));
  return clamp(0.42 + (H(s, k.house).right - 0.4) * 0.4 + (H(s, k.house).power - top) / 90 + (k.honour - 0.5) * 0.25 + (k.drives.valour - 0.5) * 0.2 + (adult(s, k) ? 0 : -0.24) - (threadsOf(s, "war").length ? 0.3 : 0) - schisms(s).length * 0.14 - out * 0.05 - k.doubt * 0.12);
}

export function take(s: Realm, r: Region, h: Id | null, e: Happening | null) {
  if (r.holder === h) return;
  r.holder = h;
  r.since = s.t;
  if (h !== null && r.heart !== h) r.unrest = clamp(r.unrest + 0.1);
  if (e) { (e.land ??= []).push({ region: r.id, to: h }); e.at ??= r.id + 1; }
}
const borders = (s: Realm, r: Region, h: Id) => r.near.some((x) => s.regions[x].holder === h);

/** A house is gone. What touches the heir's land can be kept. The rest is anybody's. */
export function inheritLand(s: Realm, from: Id, to: Id | null, e: Happening, all = false) {
  const mine = holdings(s, from), landless = to !== null && !holdings(s, to).length;
  for (const r of mine) take(s, r, to !== null && (all || landless || borders(s, r, to)) ? to : null, e);
}
/** Whoever leaves takes the far side with them. */
export function splitLand(s: Realm, from: Id, to: Id, half: boolean, e: Happening) {
  const seat = seatOf(s, from), rest = holdings(s, from).filter((r) => r !== seat && r.id !== s.capital);
  if (seat && rest.length) {
    const first = rest.sort((a, b) => hops(s, seat, b) - hops(s, seat, a))[0], n = half ? Math.ceil(rest.length * 0.6) : 1;
    for (const r of [...rest].sort((a, b) => hops(s, first, a) - hops(s, first, b)).slice(0, n)) take(s, r, to, e);
  } else {
    const r = vacant(s).sort((a, b) => a.unrest - b.unrest)[0];
    if (r) take(s, r, to, e);
  }
}
export const vacant = (s: Realm) => s.regions.filter((r) => r.holder === null);
/** Wherever a newcomer could get a foothold: empty country first, then somewhere badly held. */
export const foothold = (s: Realm): Region | null =>
  vacant(s).sort((a, b) => b.wealth - a.wealth)[0] ?? s.regions.filter((r) => r.id !== s.capital && r.unrest > 0.42 && holdings(s, r.holder!).length > 2).sort((a, b) => b.unrest - a.unrest)[0] ?? null;

/** Where two sides meet: the shakiest region on the losing edge. */
export const front = (s: Realm, win: Id[], lose: Id[]): Region | null =>
  s.regions.filter((r) => r.holder !== null && lose.includes(r.holder) && r.id !== s.capital && win.some((h) => borders(s, r, h))).sort((a, b) => b.unrest - a.unrest + (b.wealth - a.wealth) * 0.4)[0] ?? null;
/** Land changes hands with the fortunes of war: somewhere on the edge between the two sides. */
export function overrun(s: Realm, win: Id[], lose: Id[], e: Happening): Region | null {
  const r = front(s, win, lose);
  if (!r) return null;
  const to = win.filter((h) => borders(s, r, h)).sort((a, b) => holdings(s, a).length - holdings(s, b).length)[0];
  take(s, r, to, e);
  return r;
}

// ---- time passing ----------------------------------------------------------

export function tickLand(s: Realm) {
  const war = threadsOf(s, "war").length > 0;
  for (const r of s.regions) {
    // Whatever happened to a house, its land does not follow it into the ground.
    if (r.holder !== null && H(s, r.holder).fallen !== null) take(s, r, H(s, r.holder).joined !== null && H(s, H(s, r.holder).joined!).fallen === null ? H(s, r.holder).joined : null, null);
    // A family with nobody left outside the church cannot hold anything.
    if (r.holder !== null && r.id !== s.capital && !headOf(s, r.holder)) take(s, r, null, null);
    let to: number;
    if (r.holder === null) to = 0.5 + r.wild * 0.4;
    else {
      const head = headOf(s, r.holder), n = holdings(s, r.holder).length, seat = seatOf(s, r.holder);
      to = r.wild * 0.5 + Math.max(0, n - 4) * 0.09 + (seat ? Math.max(0, hops(s, seat, r) - 1) * 0.06 : 0)
        + (r.heart !== null && r.heart !== r.holder ? 0.2 * clamp(1 - (s.t - r.since) / 500) : 0)
        + (head ? (0.5 - head.drives.mercy) * 0.3 + (0.5 - head.drives.charm) * 0.12 + (adult(s, head) ? 0 : 0.12) : 0.2) + (war ? 0.05 : 0) - (r.id === s.capital ? 0.15 : 0);
      // Three generations of the same family, and nobody remembers another.
      if (r.heart !== r.holder && r.unrest < 0.4 && s.t - r.since > 12 * 32) r.heart = r.holder;
    }
    r.unrest = clamp(r.unrest + (clamp(to) - r.unrest) * 0.022 + range(s, -0.012, 0.012));
  }
  for (const t of schisms(s)) tickSchism(s, t);
}

// ---- more than one crown ---------------------------------------------------

export function raiseCrown(s: Realm, p: Person, houses: Id[], e: Happening) {
  const old = crownOver(s, p.house);
  if (old) endSchism(s, old);
  p.rival = true;
  p.standing = "free";
  for (const t of schisms(s)) t.houses = t.houses.filter((h) => !houses.includes(h));
  for (const h of [p.house, ...houses]) H(s, h).free = null;
  addThread(s, { kind: "schism", king: p.id, houses: [...new Set([p.house, ...houses])], cause: e.id });
  const others = houses.filter((h) => h !== p.house);
  if (others.length) e.sworn = others;
}
export function endSchism(s: Realm, t: Schism) {
  delete P(s, t.king).rival;
  dropThread(s, t);
}
function tickSchism(s: Realm, t: Schism) {
  const k = P(s, t.king), king = s.monarch !== null ? P(s, s.monarch) : null;
  if (k.id === s.monarch) return endSchism(s, t);
  t.houses = t.houses.filter((h) => H(s, h).fallen === null && h !== king?.house);
  if (threadsOf(s, "war").some((w) => w.sides.some((x) => x.claimant === k.id))) return;
  if (!king) return;
  const seat = seatOf(s, k.house), fit = alive(k) && k.standing === "free" && t.houses.includes(k.house);
  if (fit && seat) return;
  const next = H(s, k.house).fallen === null && k.house !== king.house ? headOf(s, k.house) : null;
  endSchism(s, t);
  if (!next || !seat) { const more = schisms(s).length > 0; emit(s, "kneel", { who: next ? [next, king] : [king], houses: [king.house], causes: [t.cause], heat: 5.4, title: more ? "One crown fewer" : undefined, text: say(s, more ? (next ? ["{1} has one rival crown fewer.", "One second crown is gone, and {1} still has another to deal with."] : ["{0} has one rival crown fewer.", "One second crown is gone, and {0} still has another to deal with."]) : next ? ["{1} is the only monarch again.", "There is one crown again, and {1} has it."] : ["{0} is the only monarch again.", "There is one crown again, and {0} has it."]) }); return; }
  // A crown is easier to inherit than to give back.
  const spine = next.drives.ambition * 0.5 + next.drives.valour * 0.3 - next.drives.faith * 0.1 + (H(s, k.house).power - H(s, king.house).power) / 220 - authority(s) * 0.3 - opinion(s, next, king) / 260 + 0.12;
  if (next.id !== k.id && next.standing === "free" && spine > 0.2) {
    const more = schisms(s).length > 0;
    const e = emit(s, "secede", { who: [next, k, king], houses: [next.house], causes: [t.cause], heat: 6, title: more ? "Three crowns" : undefined, text: say(s, [`{0} is crowned in ${r$(seat)} after {1}. There are still ${more ? "three" : "two"} monarchs.`, `{0} takes {1}'s crown in ${r$(seat)}, and does not kneel to {2}.`]) });
    raiseCrown(s, next, t.houses, e);
  } else yieldTo(s, next, king, t.cause);
}
function yieldTo(s: Realm, x: Person, king: Person, cause: Id) {
  const more = schisms(s).length > 0;
  const e = emit(s, "kneel", { who: [x, king], houses: [x.house, king.house], causes: [cause], heat: 6.4, title: more ? "One crown fewer" : undefined, text: say(s, [more ? "{0} kneels to {1}. One crown fewer." : "{0} kneels to {1}. There is one crown again.", more ? "{0} melts down {his0} crown, and sends {1} the gold." : "{0} melts down the second crown, and sends {1} the gold.", "{0} gives up the crown, and keeps the land. {1} calls that a victory."]) });
  shiftRel(s, x.house, king.house, 0.3);
  const child = spare(s, x.house);
  if (child && king.drives.mercy < 0.6) giveWard(s, child, king, e.id, true);
}

// ---- what people do about it -----------------------------------------------

const wins = (s: Realm, a: Person, b: Person) => { const x = H(s, a.house).power * (0.7 + a.drives.valour * 0.5), y = H(s, b.house).power * (0.7 + b.drives.valour * 0.5) * 1.1; return chance(s, x ** 1.4 / (x ** 1.4 + y ** 1.4)); };
/** Can this person act for their house at all? */
const able = (s: Realm, p: Person | null): p is Person => !!p && alive(p) && adult(s, p) && p.standing === "free";

export function lands(s: Realm, add: Add) {
  if (s.monarch === null) return;
  const king = P(s, s.monarch), rule = authority(s), war = threadsOf(s, "war")[0], houses = livingHouses(s);
  const lords = houses.map((h) => headOf(s, h.id)).filter((p): p is Person => able(s, p));
  const cap = s.regions[s.capital];

  // Empty country. Everyone next door has noticed.
  for (const r of vacant(s)) {
    const bids = lords.filter((l) => borders(s, r, l.house) || !holdings(s, l.house).length)
      .map((l) => ({ l, v: 0.28 + l.drives.ambition * 0.4 + l.drives.valour * 0.12 + (r.heart === l.house ? 0.25 : 0) - Math.max(0, holdings(s, l.house).length - 2) * 0.09 })).sort((a, b) => b.v - a.v);
    if (!bids.length) continue;
    const [{ l, v }, two] = bids;
    add("seize", [l, ...(two ? [two.l] : [])], v, 4, [], () => {
      const e = emit(s, "seize", { who: two && two.v > 0.35 ? [l, two.l] : [l], houses: [l.house], heat: 4, text: two && two.v > 0.35
        ? say(s, [`Nobody rules ${r$(r)}. {0} gets there a day before {1}.`, `{0} moves into ${r$(r)}. {1} had already ordered the curtains.`, `{0} and {1} race for ${r$(r)}. {0} has better horses.`, `${r$(r)} is empty. {0} takes it, and {1} takes it badly.`])
        : say(s, [`Nobody rules ${r$(r)}, so {0} does.`, `{0} rides into ${r$(r)}. Nobody is there to say no.`, `{0} sends a cousin to ${r$(r)} with a flag and a lot of confidence.`, `${r$(r)} has no lord. {0} offers to be it, with soldiers.`, `{h0} takes over ${r$(r)}. It was empty, or empty enough.`]) });
      take(s, r, l.house, e);
      if (two && two.v > 0.35) { addBond(s, two.l.id, l.id, "grudge", 0.4, e.id); shiftRel(s, l.house, two.l.house, -0.25); }
    });
  }

  // A small war of their own. The crown may or may not have something to say.
  if (!war) for (const a of lords) {
    const mine = holdings(s, a.house), ca = crownOver(s, a.house);
    if (since(s, 60, (e) => e.type === "raid" && e.who[0] === a.id)) continue;
    let best: { b: Person; r: Region; v: number } | null = null;
    for (const r of s.regions) {
      if (r.holder === null || r.holder === a.house || r === cap || !(mine.length ? borders(s, r, a.house) : r.unrest > 0.4)) continue;
      const b = headOf(s, r.holder);
      if (!b || s.t - r.since < 24 || spouseOf(s, a)?.id === b.id || isParent(a, b) || isParent(b, a)) continue;
      // The crown can only tell two lords to stop if both of them still listen to it.
      const cross = crownOver(s, r.holder) !== ca || isFree(s, r.holder) !== isFree(s, a.house), feud = feudOf(s, a.house, r.holder);
      const v = a.drives.ambition * 0.4 + a.drives.valour * 0.15 + (bond(s, a.id, b.id, "grudge")?.str ?? 0) * 0.3 - houseRel(s, a.house, b.house) * 0.25 - opinion(s, a, b) / 400 + (H(s, a.house).power - H(s, b.house).power) / 150
        + (r.heart === a.house ? 0.28 : 0) + r.unrest * 0.22 + (adult(s, b) ? 0 : 0.14) - Math.max(0, mine.length - 3) * 0.06 - (cross ? -0.12 : rule * 0.4) - (sworn(s, a.id, b.id) ? 0.3 : 0) - a.drives.mercy * 0.12 - (a === king && !isFree(s, r.holder) ? 0.24 : 0) + (feud ? 0.06 + feud.progress * 0.14 : 0) - s.weary * 0.25 + 0.04;
      if (!best || v > best.v) best = { b, r, v };
    }
    if (!best) continue;
    const { b, r, v } = best, cause = bond(s, a.id, b.id, "grudge")?.cause;
    add("raid", [a, b], v, 5, [cause], () => {
      const won = wins(s, a, b);
      const e = emit(s, "raid", { who: [a, b], houses: [a.house, b.house], causes: [cause], heat: 5, text: won
        ? r.heart === a.house ? say(s, [`{0} takes ${r$(r)} back from {1}.`, `${r$(r)} was {h0} land once. {0} rides in and says it is again.`])
          : say(s, [`{0} rides into ${r$(r)}, and stays. It was {1}'s.`, `{0} moves the border stones. ${r$(r)} is {h0} land now.`, `{h0} takes ${r$(r)} from {h1} in a wet afternoon.`, `{0} finds an old map that says ${r$(r)} is {his0}. {1} has no army and no map.`, `{0}'s men come to ${r$(r)} for a wedding, and do not leave.`])
        : say(s, [`{0} marches on ${r$(r)}. {1} marches {him0} back.`, `{1} holds ${r$(r)} against {0}, just.`, `{0} attacks ${r$(r)}, and loses the baggage.`, `${r$(r)} shuts its gates on {0}. {1} sends biscuits.`]) });
      e.at = r.id + 1;
      addBond(s, b.id, a.id, "grudge", won ? 0.5 : 0.3, e.id);
      shiftRel(s, a.house, b.house, -0.35);
      const [w, l] = won ? [a, b] : [b, a];
      H(s, l.house).power = clamp(H(s, l.house).power - 5, 4, 100);
      if (!won) return;
      take(s, r, a.house, e);
      if (chance(s, 0.1) && able(s, l) && l !== king) kill(s, l, "battle", { killer: w, causes: [e.id], text: `{1} kills {0} at ${r$(r)}.` });
      // Beaten by the crown, somebody who bowed to nobody has to think again.
      if (a === king && isFree(s, b.house) && able(s, b) && chance(s, 0.75 - b.drives.valour * 0.4 - holdings(s, b.house).length * 0.06)) { bow(s, b, king, [e.id], true); return; }
      if (a === king || b === king || !loyal(s, a.house) || !loyal(s, b.house) || H(s, b.house).fallen !== null) return;
      // The law, if anybody is strong enough to be it.
      if (chance(s, rule * 0.85 - 0.06 + (sees(s, king, b) - sees(s, king, a)) / 260)) {
        const x = emit(s, "decree", { who: [king, a, b], houses: [b.house], causes: [e.id], heat: 4, text: say(s, [`{0} makes {1} give ${r$(r)} back.`, `{0} sends {1} home from ${r$(r)} with a fine.`]) });
        take(s, r, b.house, x);
        addBond(s, a.id, king.id, "grudge", 0.4, x.id);
      }
    });
  }

  // A region that has had enough of its lord.
  const boil = s.regions.filter((r) => r.holder !== null && r !== cap && r.unrest > 0.52 && !since(s, 12 * 9, (e) => e.type === "revolt" && !!e.at && e.at === r.id + 1)).sort((a, b) => b.unrest - a.unrest)[0];
  const lord = boil ? headOf(s, boil.holder!) : null;
  if (boil && lord) add("revolt", [lord], (boil.unrest - 0.4) * 1.7, 5.2, [], () => {
    const r = boil, h = lord.house, old = r.heart !== null && r.heart !== h && H(s, r.heart).fallen === null ? headOf(s, r.heart) : null;
    const grip = H(s, h).power / 110 + lord.drives.valour * 0.25 - r.unrest * 0.45 - (threadsOf(s, "war").length ? 0.15 : 0) + 0.12;
    const mark = (e: Happening) => { e.at = r.id + 1; return e; };
    if (lord.drives.mercy + lord.drives.charm > 1.15) {
      mark(emit(s, "revolt", { who: [lord], houses: [h], heat: 3.6, text: say(s, [`${r$(r)} refuses to pay {0}, who listens, and halves the tax.`, `{0} rides into ${r$(r)} alone, and talks them round.`]) }));
      r.unrest *= 0.4;
      H(s, h).power = clamp(H(s, h).power - 4, 4, 100);
    } else if (chance(s, grip)) {
      mark(emit(s, "revolt", { who: [lord], houses: [h], heat: 4.6, text: say(s, [`${r$(r)} rises against {0}, who hangs nine and calls it peace.`, `{0} burns two villages in ${r$(r)}. It goes quiet.`]) }));
      r.unrest *= 0.65;
      r.wild = clamp(r.wild + 0.08);
    } else if (old && old.id !== lord.id) {
      const e = mark(emit(s, "revolt", { who: [lord, old], houses: [h, old.house], heat: 5.4, text: say(s, [`${r$(r)} throws out {0}, and sends for {1}. They never forgot {h1}.`, `${r$(r)} raises the old {h1} flag. {0}'s men leave by the window.`]) }));
      take(s, r, old.house, e);
      r.unrest *= 0.35;
      addBond(s, lord.id, old.id, "grudge", 0.45, e.id);
      shiftRel(s, h, old.house, -0.25);
    } else {
      const e = mark(emit(s, "revolt", { who: [lord], houses: [h], heat: 5, text: say(s, [`${r$(r)} throws out {0}'s men. Nobody rules it now.`, `{0} loses ${r$(r)} to a mob, a priest and a very angry goose.`, `${r$(r)} burns {0}'s tax office, and then the tax man's hat.`, `${r$(r)} stops answering {0}'s letters. The messengers stop coming back.`, `{h0} is driven out of ${r$(r)}. The keys go down a well.`]) }));
      take(s, r, null, e);
      // Somebody was at the front of the crowd.
      if (houses.length < 7 && chance(s, 0.55)) upstart(s, false, r, e.id);
    }
  });

  // A great family with more land than it can watch gives a younger one a corner of it.
  if (houses.length < 8 && !war) for (const l of lords) {
    const seat = seatOf(s, l.house), own = l === king ? [] : holdings(s, l.house).filter((r) => r !== seat && r !== cap);
    const p = own.length > 1 && able(s, l) ? toSettle(s, l, lineOfSuccession(s)) : null;
    if (p && seat) add("cadet", [p], 0.12 + own.length * 0.07 + childrenOf(s, p.id).filter(alive).length * 0.06 + p.drives.ambition * 0.2, 4.6, [unionOf(s, p)?.event], () =>
      cadet(s, p, unionOf(s, p)?.event ?? null, null, own.sort((a, b) => hops(s, seat, b) - hops(s, seat, a))[0]));
  }

  // Land is how a crown pays people. It is also how it gets rid of younger children.
  if (able(s, king)) {
    const own = holdings(s, king.house).filter((r) => r !== cap), spareLand = vacant(s)[0] ?? (own.length > 3 ? own.sort((a, b) => b.unrest - a.unrest)[0] : null);
    if (spareLand && !since(s, 40, (e) => e.type === "grant")) {
      const r = spareLand, p = houses.length < 8 ? toSettle(s, king, lineOfSuccession(s)) : null;
      if (p) add("grant", [king, p], 0.34 + childrenOf(s, p.id).filter(alive).length * 0.08 + opinion(s, king, p) / 220 + p.drives.ambition * 0.2, 4.6, [unionOf(s, p)?.event], () => {
        const e = emit(s, "grant", { who: [king, p], houses: [king.house], causes: [unionOf(s, p)?.event], heat: 3.4, text: say(s, [`{1} will never wear the crown, so {0} gives {him1} ${r$(r)}.`, `{0} gives {1} ${r$(r)} to rule, and some peace at home.`, `{1} asks {0} for somewhere to raise a family, and is given ${r$(r)}.`]) });
        cadet(s, p, e.id, null, r);
      });
      const pet = lords.filter((l) => l.house !== king.house && loyal(s, l.house) && holdings(s, l.house).length < 3).sort((a, b) => sees(s, king, b) - holdings(s, b.house).length * 20 - sees(s, king, a) + holdings(s, a.house).length * 20)[0];
      if (pet) add("grant", [king, pet], 0.12 + sees(s, king, pet) / 160 + king.drives.guile * 0.15 + (holdings(s, pet.house).length ? 0 : 0.25), 3.6, [], () => {
        const e = emit(s, "grant", { who: [king, pet], houses: [pet.house], heat: 3.6, text: say(s, [`{0} gives ${r$(r)} to {1}, who had been hinting.`, `{1} is made lord of ${r$(r)}. {0} expects this to be remembered.`, `{0} pays {1} for years of loyalty with ${r$(r)}.`]) });
        take(s, r, pet.house, e);
        addBond(s, pet.id, king.id, "friend", 0.35, e.id);
        shiftRel(s, pet.house, king.house, 0.2);
      });
    }
  }

  // Far enough away, and strong enough, a lord starts to wonder what the difference is.
  const rivals = schisms(s);
  if (!war && rivals.length < 2) for (const l of lords) {
    if (l.house === king.house || crownOver(s, l.house) || since(s, 12 * 12, (e) => e.type === "secede" && e.who.includes(l.id))) continue;
    const seat = seatOf(s, l.house), mine = holdings(s, l.house), word = sworn(s, l.id, king.id), g = bond(s, l.id, king.id, "grudge");
    // Nobody goes from paying taxes to wearing a crown in one step. They have to have managed without one first.
    if (!isFree(s, l.house) || s.t - s.log[H(s, l.house).free!].t < 12 * 9) continue;
    if (!seat || mine.length < 2 || membersOf(s, l.house).length < 2 || isParent(king, l)) continue;
    const v = l.drives.ambition * 0.55 + l.drives.valour * 0.18 + (g?.str ?? 0) * 0.25 - opinion(s, l, king) / 280 + (H(s, l.house).power - H(s, king.house).power) / 110 + hops(s, seat, cap) * 0.05 + stake(s, l.id) * 0.15 - s.weary * 0.2 - rule * 0.45 - (word ? l.honour * 0.35 : 0) - 0.16;
    add("secede", [l, king], v, 8, [g?.cause], () => {
      const e = emit(s, "secede", { who: [l, king], houses: [l.house], causes: [g?.cause, H(s, l.house).free], heat: 8.2, title: rivals.length ? "Three crowns" : "Two crowns", text: say(s, [`{0} is crowned in ${r$(seat)}, and will not kneel to {1}.`, `{0} orders a crown in ${r$(seat)}. {1} already has one.`, `{0} stops sending taxes to {1}, and starts signing as monarch in ${r$(seat)}.`]) });
      const lean = lords.filter((q) => q !== l && q !== king && q.house !== king.house && !crownOver(s, q.house) && opinion(s, q, l) + houseRel(s, q.house, l.house) * 40 + (holdings(s, q.house).some((r) => borders(s, r, l.house)) ? 14 : -12) - opinion(s, q, king) - (sworn(s, q.id, king.id) ? q.honour * 60 : 0) - rule * 30 > 0).slice(0, 2);
      e.at = seat.id + 1;
      raiseCrown(s, l, lean.map((q) => q.house), e);
      addBond(s, king.id, l.id, "grudge", 0.7, e.id);
      shiftRel(s, king.house, l.house, -0.5);
    });
  }
  for (const t of rivals) {
    const x = P(s, t.king);
    if (!able(s, x)) continue;
    const ours = houses.filter((h) => !crownOver(s, h.id)), sum = (hs: House[]) => hs.reduce((n, h) => n + h.power * 0.6, 0), a = H(s, king.house).power * 0.4 + sum(ours), b = H(s, x.house).power * 0.4 + sum(t.houses.map((h) => H(s, h))), tilt = (a - b) / Math.max(1, a + b), age = s.t - t.start;
    if (!war && age > 14 && !since(s, 12 * 7, (e) => e.type === "war")) {
      if (able(s, king)) add("war", [king, x], king.drives.ambition * 0.35 + king.drives.valour * 0.3 + tilt * 0.8 - opinion(s, king, x) / 300 - king.drives.mercy * 0.1, 8.4, [t.cause], () => startWar(s, "reunite", [king, x], [t.cause], [[], t.houses.filter((h) => h !== x.house)]));
      add("war", [x, king], x.drives.ambition * 0.4 + x.drives.valour * 0.25 - tilt * 0.8 - (adult(s, king) ? 0.14 : -0.1) - opinion(s, x, king) / 300, 8.4, [t.cause], () => startWar(s, "conquest", [king, x], [t.cause], [[], t.houses.filter((h) => h !== x.house)]));
    }
    if (!war && age > 24) add("kneel", [x, king], 0.05 + tilt * 0.7 + x.drives.guile * 0.2 + king.drives.mercy * 0.2 - x.drives.ambition * 0.3 + opinion(s, x, king) / 250, 6.4, [t.cause], () => { endSchism(s, t); yieldTo(s, x, king, t.cause); });
    // Vassals look over the fence.
    for (const l of lords) {
      if (l === x || l.house === king.house || since(s, 72, (e) => e.type === "defect" && e.who[0] === l.id)) continue;
      const with2 = t.houses.includes(l.house);
      if (!with2 && (crownOver(s, l.house) || !holdings(s, l.house).some((r) => t.houses.some((h) => borders(s, r, h))))) continue;
      const [from, to] = with2 ? [x, king] : [king, x], word = sworn(s, l.id, from.id);
      add("defect", [l, to, from], (opinion(s, l, to) - opinion(s, l, from)) / 130 + (with2 ? tilt : -tilt) * 0.4 + l.drives.guile * 0.2 - (word ? l.honour * 0.4 : 0) + 0.1, 5.2, [bond(s, l.id, from.id, "grudge")?.cause, t.cause], () => {
        const e = emit(s, "defect", { who: [l, to, from], houses: [l.house], causes: [t.cause], heat: 5.2, text: say(s, ["{h0} goes over to {1}. {2} hears it from a cook.", "{0} kneels to {1}, having knelt to {2}."]) });
        t.houses = with2 ? t.houses.filter((h) => h !== l.house) : [...t.houses, l.house];
        l.honour = clamp(l.honour - 0.08);
        addBond(s, from.id, l.id, "grudge", 0.6, e.id);
      });
    }
  }
}
