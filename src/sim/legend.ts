import { childrenOf, P, called } from "./realm";
import type { Happening, Id, Realm, Saga } from "./types";

/**
 * Looking back, once it is over. Every event knows what caused it, so a story is
 * a walk backwards from how something ended to where it began. Nothing here is
 * written in advance: it only picks which of the true stories to tell.
 */
export interface Story { title: string; who: Id[]; beats: Happening[] }
export interface Moment { e: Happening; age: number }

const BEATS = 6;
/** Things everybody goes through, or that are only the sound of a story starting. */
const SMALL = new Set(["saga", "birth", "aim", "grown", "changed", "hint", "duke", "inherit", "fulfilled", "unfulfilled", "homecoming"]);
const shown = (e: Happening) => !e.quiet && e.type !== "saga";

/** The strongest line of cause and effect that ends in each event, as seen by one person if there is one. */
function threads(s: Realm, id: Id | null): { score: number[]; prev: (Id | null)[] } {
  const score: number[] = [], prev: (Id | null)[] = [];
  for (const e of s.log) {
    let best = 0, from: Id | null = null;
    for (const c of e.causes) if (c < e.id && (score[c] ?? 0) > best) { best = score[c]; from = c; }
    const mine = id === null || e.who.includes(id);
    // Older history counts for less, so a story is about the people in it.
    score[e.id] = (shown(e) ? (SMALL.has(e.type) ? 0.5 : Math.max(0, e.heat - 2)) * (mine ? 1 : 0.4) : 0) + best * 0.82;
    prev[e.id] = from;
  }
  return { score, prev };
}

function walk(s: Realm, end: Happening, prev: (Id | null)[], id: Id | null, must: Id[]): Happening[] {
  const all: Happening[] = [];
  // One thing leads to another, but it is only the same story while somebody carries over.
  const met = new Set(id === null ? end.who : [id, ...end.who]);
  for (let c: Id | null = end.id; c !== null; c = prev[c]) {
    const e = s.log[c];
    if (!shown(e)) continue;
    if (e !== end && !e.who.some((w) => met.has(w))) break;
    e.who.forEach((w) => met.add(w));
    all.unshift(e);
  }
  // What gave it its name is always part of it.
  for (const m of must) if (shown(s.log[m]) && !all.includes(s.log[m])) all.push(s.log[m]);
  all.sort((a, b) => a.id - b.id);
  // Start where they, or somebody else who matters to the ending, first come into it.
  const cast = new Set(id === null ? end.who : [id, ...end.who]);
  while (all.length > 2 && (id === null ? end.t - all[0].t > 12 * 45 : !all[0].who.some((w) => cast.has(w)))) all.shift();
  if (all.length <= BEATS) return all;
  const worth = (e: Happening) => e.heat + (id !== null && e.who.includes(id) ? 2 : 0) + (must.includes(e.id) ? 4 : 0);
  const mid = all.slice(1, -1).sort((a, b) => worth(b) - worth(a)).slice(0, BEATS - 2);
  return [all[0], ...mid.sort((a, b) => a.id - b.id), all[all.length - 1]];
}

/** The best stories somebody was part of, or the whole realm had. No two of them tell the same thing. */
export function stories(s: Realm, id: Id | null, n = 3): Story[] {
  const long = pickStories(s, id, n, 3);
  return long.length ? long : pickStories(s, id, 1, 2);
}

function pickStories(s: Realm, id: Id | null, n: number, least: number): Story[] {
  const { score, prev } = threads(s, id), out: Story[] = [], died = id === null ? null : P(s, id).died;
  // A story can outlive somebody by a while, if it is about what they did.
  const late = (e: Happening) => died !== null && e.t > died + (e.heat >= 6 ? 12 * 20 : 12);
  const good = (e: Happening) => shown(e) && (id === null || e.who.includes(id) && !late(e));
  // Some of them already have a name, given when they happened. Those are the ones worth telling first.
  const named = s.sagas.filter((g) => g.events.length > 1 && (id === null || g.who.includes(id))).map((g) => ({ end: s.log[Math.max(...g.events)], saga: g as Saga | null }));
  const plain = s.log.filter((e) => !SMALL.has(e.type) && e.heat >= 4.4 && e.causes.length > 0).map((e) => ({ end: e, saga: null }));
  const all = [...named, ...plain].filter((x) => good(x.end)).sort((a, b) => score[b.end.id] - score[a.end.id]).slice(0, 160).map(({ end, saga }) => {
    const beats = walk(s, end, prev, id, saga?.events ?? []);
    return { beats, saga, weight: score[end.id] * (0.4 + beats.length / 10) * (saga ? 1.45 : 1) };
  }).sort((a, b) => b.weight - a.weight || a.beats[0].id - b.beats[0].id);
  const used = new Set<Id>(), names = new Set<string>(), kinds = new Map<string, number>();
  for (const { beats, saga } of all) {
    if (out.length >= n) break;
    if (beats.length < least || beats.filter((b) => used.has(b.id)).length > 1) continue;
    if (id !== null && beats.filter((b) => b.who.includes(id)).length < Math.max(2, beats.length * 0.45)) continue;
    const count = new Map<Id, number>();
    for (const b of beats) for (const w of b.who) if (w !== id) count.set(w, (count.get(w) ?? 0) + 1);
    const rest = [...count].sort((a, b) => b[1] - a[1] || a[0] - b[0]).map(([w]) => w);
    const who = saga?.who.length && id === null ? [...new Set([...saga.who, ...rest])] : [id ?? rest[0], ...rest.filter((w) => w !== (id ?? rest[0]))];
    const title = saga?.title ?? (who.length > 1 ? `${called(P(s, who[0]))} and ${called(P(s, who[1]))}` : called(P(s, who[0])));
    // The same two people get one story between them, and no kind of story turns up more than twice.
    const pair = who.slice(0, 2).sort((a, b) => a - b).join("-"), kind = saga?.key.split("-")[0] ?? "plain";
    if (names.has(title) || names.has(pair) || saga && (kinds.get(kind) ?? 0) > 1) continue;
    names.add(title).add(pair);
    kinds.set(kind, (kinds.get(kind) ?? 0) + 1);
    beats.forEach((b) => used.add(b.id));
    out.push({ title, who: who.slice(0, 3), beats });
  }
  return out;
}

/** The turning points of a life, for a line from one end of it to the other. */
export function moments(s: Realm, id: Id, n = 9): Moment[] {
  const p = P(s, id), best = new Map<string, Happening>();
  for (const e of s.log) {
    if (!shown(e) || !e.who.includes(id) || e.type === "aim" || e.type === "grown") continue;
    if (e.t < p.born || p.died !== null && e.t > p.died || e.type === "birth" || e.type === "lovechild" && e.who[0] === id) continue;
    // One of each kind, and never two on top of each other.
    const key = e.how || e.type === "coronation" ? `one${e.id}` : e.type, old = best.get(key);
    if (!old || e.heat > old.heat) best.set(key, e);
  }
  const all = [...best.values()], own = all.filter((e) => e.how && e.who[0] === id || e.type === "coronation" && e.who[0] === id);
  const rest = all.filter((e) => !own.includes(e)).sort((a, b) => b.heat - a.heat || a.id - b.id), out = [...own];
  const span = Math.max(12, (p.died ?? s.t) - p.born);
  for (const e of rest) if (out.length < n && out.every((x) => Math.abs(x.t - e.t) > span * 0.055)) out.push(e);
  return out.sort((a, b) => a.t - b.t || a.id - b.id).map((e) => ({ e, age: Math.floor((e.t - p.born) / 12) }));
}

export interface Kin { parents: Id[]; spouses: Id[]; children: Id[] }
export function kin(s: Realm, id: Id): Kin {
  const p = P(s, id);
  return {
    parents: [p.father, p.mother].filter((q): q is Id => q !== null),
    spouses: s.unions.filter((u) => u.a === id || u.b === id).sort((a, b) => a.start - b.start).map((u) => (u.a === id ? u.b : u.a)),
    children: childrenOf(s, id).sort((a, b) => a.born - b.born).map((c) => c.id),
  };
}

/** Everybody somebody's own family tree has in it: whoever they came from, whoever they grew up with, and everybody who came from them, with whoever they married. */
export function bloodline(s: Realm, id: Id): Set<Id> {
  const out = new Set<Id>(), wed = (q: Id) => { for (const u of s.unions) if (u.endHow !== "annulled" && (u.a === q || u.b === q)) out.add(u.a === q ? u.b : u.a); };
  const up = (q: Id) => { if (out.has(q)) return; out.add(q); const p = P(s, q); for (const x of [p.father, p.mother]) if (x !== null) up(x); };
  up(id);
  const { father, mother } = P(s, id), down = new Set<Id>([id]);
  for (const p of s.people) if (father !== null && p.father === father || mother !== null && p.mother === mother) out.add(p.id);
  // Going through a set while it grows visits the new ones too.
  for (const q of down) { out.add(q); wed(q); for (const c of childrenOf(s, q)) { down.add(c.id); for (const x of [c.father, c.mother]) if (x !== null) out.add(x); } }
  return out;
}

export type Feat = { label: string; who?: Id; houses?: Id[]; value: string };
const years = (m: number) => { const y = Math.floor(m / 12); return y < 1 ? `${Math.max(1, Math.round(m))} ${Math.round(m) <= 1 ? "month" : "months"}` : `${y} ${y === 1 ? "year" : "years"}`; };

/** Who went furthest, for better or worse. */
export function records(s: Realm): Feat[] {
  const out: Feat[] = [], long = (r: Realm["reigns"][number]) => (r.end ?? s.t) - r.start;
  const by = [...s.reigns].sort((a, b) => long(b) - long(a));
  if (by.length) out.push({ label: "Longest reign", who: by[0].who, value: years(long(by[0])) });
  const short = by.filter((r) => r.end !== null).pop();
  if (short && by.length > 2) out.push({ label: "Shortest reign", who: short.who, value: years(long(short)) });
  const sat = new Map<Id, number>();
  for (const r of s.reigns) sat.set(r.house, (sat.get(r.house) ?? 0) + long(r));
  const top = [...sat].sort((a, b) => b[1] - a[1])[0];
  if (top) out.push({ label: "Greatest family", houses: [top[0]], value: `${years(top[1])}` });
  const kills = new Map<Id, number>();
  for (const p of s.people) if (p.killer !== undefined && p.killer !== p.id) kills.set(p.killer, (kills.get(p.killer) ?? 0) + 1);
  const worst = [...kills].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0];
  if (worst && worst[1] > 1) out.push({ label: "Deadliest", who: worst[0], value: `${worst[1]} killed` });
  const wars = s.log.filter((e) => e.type === "feud" && e.houses.length > 1).map((e) => {
    const same = (x: Happening) => x.houses.length > 1 && x.houses.includes(e.houses[0]) && x.houses.includes(e.houses[1]);
    const end = s.log.find((x) => x.type === "peace" && x.id > e.id && same(x));
    return { houses: e.houses.slice(0, 2), n: (end?.t ?? s.t) - e.t };
  }).sort((a, b) => b.n - a.n)[0];
  if (wars) out.push({ label: "Longest feud", houses: wars.houses, value: years(wars.n) });
  const wed = s.people.map((p) => ({ p, n: s.unions.filter((u) => u.a === p.id || u.b === p.id).length })).sort((a, b) => b.n - a.n || a.p.id - b.p.id)[0];
  if (wed && wed.n > 2) out.push({ label: "Most married", who: wed.p.id, value: `${wed.n} weddings` });
  return out;
}
