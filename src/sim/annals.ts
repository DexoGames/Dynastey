import { H, P, titled } from "./realm";
import type { EventType, Happening, Id, Person, Realm } from "./types";

/**
 * A family from one end to the other: where it came from, what it did with the
 * crown, who it could not stand, and what became of it. Like everything told at
 * the end, it is only read out of what happened.
 */
export interface Lead { who: Id; from: number; to: number }
export interface Annals {
  story: string;
  marks: Happening[];
  /** Everybody who led it, in order. */
  heads: Lead[];
  /** Its time on the throne. */
  crowns: Lead[];
  parent: Id | null;
  branches: Id[];
  /** Names it took in. */
  took: Id[];
  foes: Id[];
}
const p$ = (p: Person) => `[p${p.id}|${p.name}]`;
const h$ = (s: Realm, h: Id) => `[h${h}|${H(s, h).name}]`;
const years = (m: number) => { const y = Math.max(1, Math.round(m / 12)); return `${y} ${y === 1 ? "year" : "years"}`; };
const NUM = ["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine"];

export const endOf = (s: Realm, h: Id) => H(s, h).fallen ?? s.t;
export const crownsOf = (s: Realm, h: Id): Lead[] => s.reigns.filter((r) => r.house === h).map((r) => ({ who: r.who, from: r.start, to: r.end ?? s.t }));
export function headsOf(s: Realm, h: Id): Lead[] {
  const all = H(s, h).heads;
  return all.map((x, i) => ({ who: x.who, from: x.t, to: all[i + 1]?.t ?? endOf(s, h) }));
}
/** The month the first entry in a family's land book was made. */
export const landFrom = (s: Realm, h: Id) => Math.ceil(H(s, h).founded / 12) * 12;
export const landAt = (s: Realm, h: Id, t: number) => H(s, h).land[Math.max(0, Math.floor((t - landFrom(s, h)) / 12))] ?? 0;

/** Families it could not forgive, and for how long. The longest first. */
function quarrels(s: Realm, h: Id): { foe: Id; long: number }[] {
  const out = new Map<Id, number>();
  for (const e of s.log) {
    if (e.type !== "feud" || !e.houses.includes(h)) continue;
    const foe = e.houses[0] === h ? e.houses[1] : e.houses[0];
    const end = s.log.find((x) => x.id > e.id && x.type === "peace" && x.houses.includes(h) && x.houses.includes(foe));
    out.set(foe, (out.get(foe) ?? 0) + (end?.t ?? Math.min(endOf(s, h), endOf(s, foe))) - e.t);
  }
  return [...out].map(([foe, long]) => ({ foe, long })).sort((a, b) => b.long - a.long);
}

/** What matters to a family, as opposed to the people in it. The second number is for when it is done to them. */
const WEIGHT: Partial<Record<EventType, [number, number]>> = {
  founding: [10, 0], newhouse: [10, 0], cadet: [10, 5.5], unite: [9, 10], extinct: [10, 0], secede: [8, 0], unbound: [6, 0], feud: [6.5, 6.5], peace: [4.6, 4.6], war: [7, 7], kneel: [4.4, 0], raid: [4, 3.4], duke: [3.6, 0], revolt: [3.4, 0],
};

function marksOf(s: Realm, h: Id, n = 10): Happening[] {
  const house = H(s, h), led = new Set(house.heads.map((x) => x.who)), all: { e: Happening; w: number }[] = [];
  let holds = -1;
  for (const e of s.log) {
    if (e.quiet || e.t < house.founded || e.t > endOf(s, h)) continue;
    const at = e.houses.indexOf(h);
    let w = at >= 0 ? WEIGHT[e.type]?.[Math.min(at, 1)] ?? 0 : 0;
    if (e.type === "coronation" || e.type === "founding") {
      // Winning the crown and losing it matter more than handing it on.
      const now = e.houses[0];
      w = now === h ? (holds === h ? 5 : 9.5) : holds === h ? 9 : 0;
      holds = now;
    } else if (e.how && led.has(e.who[0]) && P(s, e.who[0]).killer !== undefined && P(s, e.who[0]).house === h) w = 7;
    if (house.fallen === e.t && at >= 0 && (e.type === "inherit" || e.type === "coronation" && at === 1)) w = 10;
    if (w) all.push({ e, w });
  }
  const span = Math.max(12, endOf(s, h) - house.founded), out: { e: Happening; w: number }[] = [];
  for (const x of all.sort((a, b) => b.w - a.w || b.e.heat - a.e.heat || a.e.id - b.e.id))
    if (out.length < n && out.every((o) => o.w >= 9.5 && x.w >= 9.5 && o.e.id !== x.e.id || Math.abs(o.e.t - x.e.t) > span * 0.05)) out.push(x);
  return out.map((x) => x.e).sort((a, b) => a.id - b.id);
}

function storyOf(s: Realm, h: Id, foes: { foe: Id; long: number }[]): string {
  const house = H(s, h), out: string[] = [], gone = house.fallen !== null;

  const start = s.log.find((e) => (e.type === "cadet" || e.type === "newhouse") && e.houses[0] === h);
  if (start) {
    const f = p$(P(s, start.who[0]));
    out.push(start.type === "newhouse" ? `Founded by ${f}` : start.who.length > 1 ? `Founded by ${f}, who fell out with ${p$(P(s, start.who[1]))} and walked out of ${h$(s, start.houses[1])}` : `Founded by ${f}, who came from ${h$(s, start.houses[1])}`);
  } else out.push(s.reigns[0]?.house === h ? "On the throne when it all began" : "One of the first families");

  // ---- the crown
  const runs: { from: number; n: number; months: number }[] = [];
  s.reigns.forEach((r, i) => {
    if (r.house !== h) return;
    const long = (r.end ?? s.t) - r.start, last = runs[runs.length - 1];
    if (last && last.from + last.n === i) { last.n++; last.months += long; } else runs.push({ from: i, n: 1, months: long });
  });
  const other = s.log.find((e) => e.type === "secede" && e.houses[0] === h);
  if (runs.length) {
    const months = runs.reduce((n, r) => n + r.months, 0), n = runs.reduce((q, r) => q + r.n, 0), last = runs[runs.length - 1], next = s.reigns[last.from + last.n];
    const held = runs.length > 1 ? `Held the crown ${runs.length === 2 ? "twice" : `${NUM[runs.length]?.toLowerCase() ?? runs.length} times`}, for ${years(months)} in all` : n > 1 ? `Held the crown for ${years(months)}, through ${NUM[n]?.toLowerCase() ?? n} monarchs` : `Held the crown for ${years(months)}, under ${p$(P(s, s.reigns[last.from].who))}`;
    out.push(!next ? `${held}, and has it still` : `${held}, and lost it to ${h$(s, next.house)}`);
  } else if (other) out.push(`${p$(P(s, other.who[0]))} wore a second crown, but never the first`);
  else if (endOf(s, h) - house.founded > 12 * 60) out.push("Never wore the crown");

  // ---- how they were with each other, and with everybody else
  const long = headsOf(s, h).sort((a, b) => b.to - b.from - (a.to - a.from))[0];
  if (long && long.to - long.from >= 12 * 32 && !(runs.length === 1 && runs[0].n === 1 && s.reigns[runs[0].from].who === long.who)) out.push(`${p$(P(s, long.who))} led it for ${years(long.to - long.from)}`);
  if (foes.length && foes[0].long >= 12 * 5) out.push(`Fought ${h$(s, foes[0].foe)} for ${years(foes[0].long)}`);
  const lost = s.people.filter((p) => p.birthHouse === h && p.killer !== undefined && p.killer !== p.id), own = lost.filter((p) => P(s, p.killer!).birthHouse === h);
  if (own.length === 1) out.push(`${p$(P(s, own[0].killer!))} killed ${p$(own[0])}, who was family`);
  else if (own.length > 1) out.push(`${NUM[own.length] ?? own.length} of them were killed by their own family`);
  else if (lost.length > 2) out.push(`${NUM[lost.length] ?? lost.length} of them were killed`);

  // ---- what became of it
  if (gone) {
    const e = s.log.filter((x) => x.t === house.fallen && x.houses.includes(h) && ["extinct", "unite", "inherit", "coronation"].includes(x.type)).pop(), to = house.joined;
    if (to === null) out.push(e?.type === "extinct" ? `Died out with ${p$(P(s, e.who[0]))}` : "Died out");
    else if (e?.type === "inherit") out.push(`${p$(P(s, e.who[1]))} was the last of them, and ${h$(s, to)} got what was left`);
    else if (e?.type === "coronation") out.push(`Became part of ${h$(s, to)} when ${p$(P(s, e.who[0]))} was crowned`);
    else out.push(`Became half of ${h$(s, to)}`);
  } else { const now = house.heads[house.heads.length - 1]; if (now && now.who !== long?.who) out.push(`Led by ${p$(P(s, now.who))} now`); }
  return titled(s, out.map((x) => `${x}.`).join(" "));
}

export function annals(s: Realm, h: Id): Annals {
  const foes = quarrels(s, h);
  return {
    story: storyOf(s, h, foes), marks: marksOf(s, h), heads: headsOf(s, h), crowns: crownsOf(s, h), parent: H(s, h).parent,
    branches: s.houses.filter((x) => x.parent === h).map((x) => x.id), took: s.houses.filter((x) => x.joined === h).map((x) => x.id), foes: foes.map((f) => f.foe),
  };
}
