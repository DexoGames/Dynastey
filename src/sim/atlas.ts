import { headsOf } from "./annals";
import { H, P } from "./realm";
import { createRealm } from "./sim";
import type { Id, Realm } from "./types";

/**
 * The map as it was, for looking back. Nobody keeps old maps, so they are
 * worked out from what happened: who took what, who raised a crown, and who
 * stopped answering to one. It works for realms saved long before this did.
 */
export interface Sheet {
  t: number;
  land: (Id | null)[];
  /** Second crowns, and every house that answers to each. */
  crowns: { king: Id; houses: Id[] }[];
  /** Houses that answer to nobody. */
  free: Id[];
}

/** One for every month in which something on it changed, the oldest first. */
export function atlas(s: Realm): Sheet[] {
  const start = createRealm(s.seed).regions, lost = new Set<Id>();
  for (const e of s.log) for (const x of e.land ?? []) lost.add(x.region);
  // Land that never changed hands is still with whoever had it first.
  const land = s.regions.map((r, i) => (lost.has(i) ? start[i]?.holder ?? null : r.holder));
  let crowns: (Sheet["crowns"][number] & { cause: Id })[] = [], free = new Set<Id>(), royal: Id | null = null, at = 0;
  const out: Sheet[] = [];
  const houseThen = (who: Id, t: number) => s.houses.find((h) => headsOf(s, h.id).some((x) => x.who === who && x.from <= t && t < x.to))?.id ?? P(s, who).house;
  const holds = (h: Id) => land.includes(h);
  const file = (t: number) => {
    crowns = crowns.map((c) => ({ ...c, houses: c.houses.filter((h) => h !== royal && (H(s, h).fallen ?? Infinity) > t) })).filter((c) => c.houses.length);
    free = new Set([...free].filter((h) => h !== royal && holds(h) && (H(s, h).fallen ?? Infinity) > t && !crowns.some((c) => c.houses.includes(h))));
    const now: Sheet = { t, land: [...land], crowns: crowns.map(({ king, houses }) => ({ king, houses })), free: [...free] }, was = out[out.length - 1];
    if (was && JSON.stringify([was.land, was.crowns, was.free]) === JSON.stringify([now.land, now.crowns, now.free])) return;
    if (was?.t === t) out[out.length - 1] = now; else out.push(now);
  };
  /** Things that happened without a word: a house that ended, or had nobody left to lead it. */
  const settle = (t: number) => {
    land.forEach((h, i) => { if (h !== null && (H(s, h).fallen ?? Infinity) < t) { const to = H(s, h).joined; land[i] = to !== null && (H(s, to).fallen ?? Infinity) > t ? to : null; } });
    if (t % 12 === 0) for (const h of new Set(land)) if (h !== null && H(s, h).land[t / 12 - Math.ceil(H(s, h).founded / 12)] === 0) land.forEach((x, i) => { if (x === h) land[i] = null; });
  };
  for (const e of s.log) {
    while (at < e.t) { file(at); settle(++at); }
    for (const x of e.land ?? []) land[x.region] = x.to;
    if (e.type === "founding" || e.type === "coronation") {
      royal = e.houses[0];
      crowns = crowns.filter((c) => c.king !== e.who[0]);
    } else if (e.type === "secede") {
      const own = e.houses[0], sworn = e.sworn ?? [], old = crowns.find((c) => e.causes.includes(c.cause));
      crowns = crowns.filter((c) => c !== old && !c.houses.includes(own)).map((c) => ({ ...c, houses: c.houses.filter((h) => !sworn.includes(h)) }));
      crowns.push({ king: e.who[0], houses: [...new Set([own, ...(e.sworn ?? old?.houses ?? [])])], cause: e.id });
    } else if (e.type === "defect") {
      const c = crowns.find((q) => e.causes.includes(q.cause)), h = e.houses[0];
      if (c) c.houses = c.houses.includes(h) ? c.houses.filter((x) => x !== h) : [...c.houses, h];
    } else if (e.type === "kneel") {
      crowns = crowns.filter((c) => !e.causes.includes(c.cause));
      free.delete(e.houses[0]);
    } else if (e.type === "warend" && e.side?.won) crowns = crowns.filter((c) => !e.who.slice(1).includes(c.king));
    else if (e.type === "unbound") free.add(e.houses[0]);
    // Whoever walks out of a house that answers to nobody does not start answering to somebody.
    else if (e.type === "cadet" && e.who.length < 2 && free.has(houseThen(e.who[0], e.t - 1))) free.add(e.houses[0]);
  }
  while (at < s.t) { file(at); settle(++at); }
  file(s.t);
  return out;
}

/** The one that was right at the time. */
export function sheetAt(all: Sheet[], t: number): Sheet {
  let a = 0, b = all.length - 1;
  while (a < b) { const m = Math.ceil((a + b) / 2); if (all[m].t <= t) a = m; else b = m - 1; }
  return all[a];
}

export interface Rule extends Sheet { holder: Id | null; lords: { who: Id; house: Id; rank: "duke" | "lord"; to: Id | null }[] }
/** Who was in charge of what: the monarch, second crowns, and every lord with land. */
export function ruledBy(s: Realm, all: Sheet[], t: number): Rule {
  const sheet = sheetAt(all, t), reign = s.reigns.find((r) => r.start <= t && (r.end === null || t < r.end));
  const holder = reign?.who ?? null, last = [...s.reigns].reverse().find((r) => r.start <= t)?.who ?? s.reigns[0].who, size = (h: Id) => sheet.land.filter((x) => x === h).length;
  const lords = [...new Set(sheet.land)].filter((h): h is Id => h !== null).sort((a, b) => size(b) - size(a) || a - b).flatMap((house) => {
    const who = [...H(s, house).heads].reverse().find((x) => x.t <= t)?.who;
    if (who === undefined || who === holder || sheet.crowns.some((c) => c.king === who)) return [];
    return [{ who, house, rank: size(house) > 2 ? "duke" as const : "lord" as const, to: sheet.free.includes(house) ? null : sheet.crowns.find((c) => c.houses.includes(house))?.king ?? last }];
  });
  return { ...sheet, holder, lords };
}
