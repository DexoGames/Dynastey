import { deed, starters } from "./biography";
import { H, P } from "./realm";
import type { EventType, Happening, Id, Realm } from "./types";

/**
 * Who mattered without ever wearing a crown. Every event knows what caused it, so each one
 * hands part of what it was worth back to whatever led to it, and whoever did that gets the
 * credit. So do the parents of monarchs, and anybody who simply had a good story.
 */
export interface Mover { who: Id; score: number; deeds: Happening[] }

/** How much the realm is different afterwards. */
const WORTH: Partial<Record<EventType, number>> = {
  coronation: 5, usurp: 4, deposed: 4, abdicate: 3, secede: 5, war: 4, warend: 3, accord: 3, unite: 3, cadet: 2.5, newhouse: 2.5, extinct: 2.5,
  sway: 3, regency: 2, puppet: 1, defy: 1, disinherit: 2.5, legitimise: 2, law: 2, pretender: 3, return: 1.5, reveal: 1.5, forge: 2, unbound: 1.5, kneel: 1.5,
  betray: 2, defect: 1.5, rebel: 2, ambush: 3, battle: 0.6, raid: 0.7, seize: 0.7, feud: 1.5, peace: 2, exile: 0.8, jail: 0.6, foiled: 1, madness: 1, elope: 1,
};
/** Which of the people in it did it. Anything missing here just happened to them. */
const DOER: Partial<Record<EventType, number[]>> = {
  usurp: [0], deposed: [1], unite: [0, 1], cadet: [0], newhouse: [0], sway: [0], disinherit: [0], reveal: [0], forge: [0], unbound: [0], betray: [0], defect: [0], rebel: [0], ambush: [0], battle: [0],
  raid: [0], seize: [0], feud: [0], peace: [0, 1], exile: [1], jail: [1], plot: [0], pact: [0], claim: [0, 2], challenge: [0], backing: [0], ally: [0], rumour: [0], whisper: [0], blackmail: [0], isolate: [0],
  confess: [0], suspect: [0], takeup: [0], elope: [0, 1], affair: [0, 1], jilt: [0], insult: [0], squabble: [0], betrothal: [], confront: [0], oathbreak: [0], loan: [], return: [0], pretender: [0], accord: [1], warend: [0], regency: [0],
};
/** True, but only the run-up to something bigger, or the talk after it. */
const TALK = new Set<EventType>(["confront", "confess", "suspect", "takeup", "return", "rumour", "squabble", "insult"]);
const CARRY = 0.6, LIFETIME = 12 * 70;
const wearing = (s: Realm, id: Id, t: number) => s.reigns.some((r) => r.who === id && r.start <= t && (r.end === null || r.end >= t));

/** A new house is worth what became of it: the land it held and how much of the time it ruled, on average, so an old one is not worth more just for being old. */
const became = (s: Realm, h: Id): number => {
  const x = H(s, h), long = Math.max(240, (x.fallen ?? s.t) - x.founded), ruled = s.reigns.reduce((n, r) => n + (r.house === h ? (r.end ?? s.t) - r.start : 0), 0);
  return (x.land.reduce((n, l) => n + l, 0) * 12) / long + (ruled / long) * 6;
};

/**
 * Being the parent of a monarch, by the coronation it led to. It is worth most when neither
 * parent ruled, since the crown only got there through them, and more the longer their own
 * blood kept it. Only the first lifetime of that counts, so early lines have no head start.
 */
function parents(s: Realm, crowned: Set<Id>): { who: Id; event: Id; v: number }[] {
  const out: { who: Id; event: Id; v: number }[] = [], seen = new Set<Id>();
  for (const r of s.reigns) {
    if (seen.has(r.who)) continue;
    seen.add(r.who);
    const c = P(s, r.who), event = s.log.find((e) => e.type === "coronation" && e.who[0] === c.id), both = [c.father, c.mother].filter((q): q is Id => q !== null);
    if (!event) continue;
    const line = new Set([c.id]), until = r.start + LIFETIME;
    // Everybody is born after their parents, so one pass finds them all.
    for (const q of [...s.people].sort((a, b) => a.born - b.born || a.id - b.id)) if (q.father !== null && line.has(q.father) || q.mother !== null && line.has(q.mother)) line.add(q.id);
    const ruled = s.reigns.reduce((n, x) => n + (line.has(x.who) ? Math.max(0, Math.min(x.end ?? s.t, until) - Math.max(x.start, r.start)) : 0), 0);
    for (const who of both) if (!crowned.has(who)) out.push({ who, event: event.id, v: (4.5 + (9 * ruled) / LIFETIME) * (both.some((q) => crowned.has(q)) ? 0.3 : 1) });
  }
  return out;
}

/** Having a story worth telling: one the realm gave a name to, or being the child a monarch would not own up to. */
function tales(s: Realm, crowned: Set<Id>): { who: Id; event: Id; v: number }[] {
  const out: { who: Id; event: Id; v: number }[] = [];
  for (const e of s.log) {
    if (e.type === "saga") e.who.slice(0, 2).forEach((who, i) => { if (!crowned.has(who) && deed(s, e, who)) out.push({ who, event: e.id, v: (i ? 3.5 : 5) + (e.who.some((q) => crowned.has(q)) ? 1.5 : 0) }); });
    else if ((e.type === "birth" || e.type === "lovechild") && !crowned.has(e.who[0]) && P(s, e.who[0]).born === e.t && deed(s, e, e.who[0])) out.push({ who: e.who[0], event: e.id, v: 8 });
  }
  return out;
}
/** How many different kinds of thing happened to them, or because of them. */
function eventful(s: Realm): Map<Id, number> {
  const kinds = new Map<Id, Set<EventType>>();
  for (const e of s.log) if (e.heat >= 5.5 && !e.quiet && e.type !== "saga") for (const q of e.who.slice(0, 2)) kinds.set(q, (kinds.get(q) ?? new Set()).add(e.type));
  return new Map([...kinds].map(([q, k]) => [q, Math.min(8, k.size) * 0.6]));
}

function doers(s: Realm, e: Happening): Id[] {
  if (e.how) { const k = P(s, e.who[0]).killer; return k !== undefined && k !== e.who[0] && P(s, e.who[0]).died === e.t ? [k] : []; }
  if (e.type === "war") return starters(e);
  // Being grown up enough to rule alone is also told as a regency.
  if (e.type === "regency" && e.who.length > 1 && P(s, e.who[0]).born > P(s, e.who[1]).born) return [];
  return (DOER[e.type] ?? []).map((i) => e.who[i]).filter((x) => x !== undefined);
}

export function movers(s: Realm, n = 6): Mover[] {
  const credit = new Float64Array(s.log.length);
  const got = new Map<Id, Map<Id, number>>(), crowned = new Set<Id>(s.reigns.map((r) => r.who));
  for (const e of s.log) if (e.type === "secede") crowned.add(e.who[0]);
  for (let i = s.log.length - 1; i >= 0; i--) {
    const e = s.log[i], dead = e.how ? P(s, e.who[0]) : null;
    credit[i] += e.quiet ? 0 : dead ? (wearing(s, dead.id, e.t) ? 5 : dead.killer !== undefined ? 1.4 : 0) : (WORTH[e.type] ?? 0) + (e.type === "cadet" || e.type === "newhouse" ? became(s, e.houses[0]) : 0);
    const from = [...new Set(e.causes)].filter((c) => c < i);
    for (const c of from) credit[c] += (credit[i] * CARRY) / from.length;
    const by = doers(s, e).filter((q) => !crowned.has(q));
    for (const q of by) { const m = got.get(q) ?? new Map<Id, number>(); m.set(i, credit[i] / by.length); got.set(q, m); }
  }
  for (const { who, event, v } of [...parents(s, crowned), ...tales(s, crowned)]) { const m = got.get(who) ?? new Map<Id, number>(); m.set(event, (m.get(event) ?? 0) + v); got.set(who, m); }
  const busy = eventful(s);
  const all = [...got].map(([who, m]) => {
    // The biggest things somebody did count most. Being busy is not the same as mattering.
    const did = [...m].sort((a, b) => b[1] - a[1] || a[0] - b[0]);
    const score = did.reduce((sum, [, v], i) => sum + v * 0.8 ** i, busy.get(who) ?? 0), deeds: Happening[] = [], said = new Set<string>();
    for (const [id] of did) {
      const text = deed(s, s.log[id], who), kind = text?.split(" [")[0];
      if (!text || s.log[id].quiet || TALK.has(s.log[id].type) || said.has(kind!)) continue;
      said.add(kind!);
      deeds.push(s.log[id]);
      if (deeds.length === 2) break;
    }
    return { who, score, deeds };
  }).filter((x) => x.deeds.length > 0);
  // There are many ways to matter. Each one already told makes the next of its kind a little less worth telling, and the very same thing much less.
  const out: Mover[] = [], told = new Map<string, number>(), kind = (m: Mover) => (m.deeds[0].how ? "kill" : m.deeds[0].type), worth = (m: Mover) => m.score * 0.8 ** (told.get(kind(m)) ?? 0) * (out.some((o) => o.deeds[0] === m.deeds[0]) ? 0.4 : 1);
  while (out.length < n && all.length) {
    const next = all.reduce((a, b) => (worth(b) > worth(a) ? b : a));
    all.splice(all.indexOf(next), 1);
    told.set(kind(next), (told.get(kind(next)) ?? 0) + 1);
    out.push(next);
  }
  return out;
}
