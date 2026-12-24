import { alive, closeKin, emit, P, siblings, threadsOf } from "./realm";
import { clamp, chance, int, rnd } from "./rng";
import { candidates, type Candidate } from "./storylets";
import { stake } from "./acts";
import { aimOf, nemesis, serves } from "./aims";
import { feudOf } from "./lords";
import { lineOfSuccession } from "./succession";
import type { Phase, Realm } from "./types";

/**
 * The drama manager. It never invents an event and never rigs an outcome: it
 * only chooses which of the things that could happen does, and when. Choices
 * are scored on pacing (does this suit the current tension?), callback (does it
 * pay off something the audience has already seen?), cast (do we know them?),
 * stakes (how near the crown?) and novelty.
 */
const RATE: Record<Phase, number> = { calm: 0.1, build: 0.17, peak: 0.3, fallout: 0.13 };

function want(s: Realm): number {
  const d = s.director;
  const along = clamp((s.t - d.phaseStart) / Math.max(1, d.until - d.phaseStart));
  return d.phase === "calm" ? 2.6 : d.phase === "build" ? 3.4 + along * 3.4 : d.phase === "peak" ? 7 : 3.2;
}

function nextPhase(s: Realm) {
  const d = s.director;
  const go = (p: Phase, a: number, b: number) => {
    d.phase = p;
    d.phaseStart = s.t;
    d.until = s.t + int(s, a, b);
  };
  const war = threadsOf(s, "war").length > 0;
  const climax = s.log.slice(-6).some((e) => e.t >= d.phaseStart && e.heat >= 8);
  if (d.phase === "peak" && climax && !war) return go("fallout", 8, 18);
  if (s.t < d.until || war) return;
  if (d.phase === "calm") go("build", 36, 84);
  else if (d.phase === "build") go("peak", 8, 16);
  else if (d.phase === "peak") go("fallout", 6, 14);
  else go("calm", 16, 44);
}

/** Different causes, same spectacle: they share one appetite. */
const WARLIKE = new Set(["rebel", "return", "pretender"]);
/** These are always tempting, so they tire faster. */
const HABITS = new Set(["flatter", "isolate", "longing", "jealous", "ally", "confront", "inquire", "mend", "plot", "duel", "affair", "whisper", "insult", "squabble", "favoured", "betrothal", "rumour", "hint", "raid", "seize", "grant", "peace"]);
const NOVEL_SPAN = 0.989;

export function score(s: Realm, c: Candidate, ideal: number, line = lineOfSuccession(s)): number {
  const d = s.director;
  const fit = Math.exp(-(((c.heat - ideal) / 2.4) ** 2));
  // Payoff: old causes are worth more than fresh ones, and long chains more than short.
  let callback = 0;
  for (const id of c.causes) {
    const e = s.log[id];
    if (!e) continue;
    callback += 0.35 + Math.min(0.5, (s.t - e.t) / 300) + Math.min(0.3, e.causes.length * 0.12);
  }
  const cast = c.who.length ? c.who.reduce((n, p) => n + Math.min(1, p.fame / 5), 0) / c.who.length : 0.3;
  const stakes = c.who.length ? Math.max(...c.who.map((p) => stake(s, p.id, line))) : 0.3;
  const stale = (d.used[c.type] ?? 0) * (HABITS.has(c.type) ? 1.7 : 1);
  const tired = Math.max(0, ...c.who.map((p) => d.tired[p.id] ?? 0));
  const sagas = c.who.length > 1 && s.sagas.slice(-6).some((g) => g.houses.length > 1 && c.who.every((p) => g.houses.includes(p.house))) || c.who.length > 1 && c.who[0].house !== c.who[1].house && feudOf(s, c.who[0].house, c.who[1].house) ? 0.25 : 0;
  // Unfinished business: somebody we know, after something, against somebody who is after them.
  const a = c.who[0] ? aimOf(s, c.who[0].id) : undefined, to = a ? serves(s, c.type, c.who) : 0;
  const arc = a && to > 0 ? to * a.grip * (0.3 + Math.min(0.4, (s.t - a.last) / 150)) * Math.min(1, 0.4 + c.who[0].fame / 6) + (c.who[1] && nemesis(s, c.who[0].id, c.who[1].id) ? 0.2 : 0) : 0;
  return arc + c.like + fit * 1.4 + Math.min(1, callback) * 0.9 + cast * 0.4 + stakes * 0.55 + sagas + fated(s, c) - (stale + (WARLIKE.has(c.type) ? (d.used.war ?? 0) : 0)) * 0.8 - tired * 0.16;
}

/** A prophecy leans on the scales a little. Not enough to be sure of anything. */
function fated(s: Realm, c: Candidate): number {
  let v = 0;
  for (const t of threadsOf(s, "prophecy")) {
    const q = t.test;
    if (q.kind === "house" && c.who[0]?.house === q.house && ["rebel", "plot", "courtship", "rival", "pretender", "claim", "secede"].includes(c.type)) v += 0.5;
    if (q.kind === "kin" && c.type === "plot" && c.who[1]?.id === q.who && closeKin(s, c.who[0], c.who[1])) v += 0.6;
    if (q.kind === "never" && c.who.some((p) => p.id === q.who) && ["plot", "disinherit", "cloister", "law", "duel", "rumour", "claim"].includes(c.type)) v += 0.55;
    if (q.kind === "crowns" && c.type === "plot" && c.who[1]?.id === s.monarch) v += 0.6;
    if (q.kind === "outcast" && ["return", "legitimise", "owned", "exposed", "escape"].includes(c.type)) v += 0.55;
  }
  return v;
}

export function direct(s: Realm) {
  const d = s.director;
  d.tension *= 0.955;
  for (const k in d.used) d.used[k] *= NOVEL_SPAN;
  for (const k in d.tired) if ((d.tired[k] *= 0.95) < 0.03) delete d.tired[k];
  nextPhase(s);
  const war = threadsOf(s, "war").length > 0;
  if (s.monarch === null || !chance(s, war ? 0.13 : RATE[d.phase])) return;

  const ideal = want(s);
  const line = lineOfSuccession(s);
  const all = candidates(s).filter((c) => !war || c.heat < 7 || c.type === "ambush");
  if (!all.length) return;
  const ranked = all.map((c) => ({ c, v: score(s, c, ideal, line) })).sort((a, b) => b.v - a.v);
  const top = ranked.slice(0, 8);
  // Softmax over the best few: usually the right beat, not always.
  const w = top.map((x) => Math.exp((x.v - top[0].v) / 0.22));
  let r = rnd(s) * w.reduce((a, b) => a + b, 0);
  let i = 0;
  while (i < top.length - 1 && (r -= w[i]) > 0) i++;
  d.picks.push({
    t: s.t, phase: d.phase, want: ideal, chosen: i, total: all.length,
    options: top.slice(0, 5).map((x) => ({ type: x.c.type, who: x.c.who.map((p) => p.id), score: x.v, heat: x.c.heat })),
  });
  if (d.picks.length > 6) d.picks.shift();
  d.used[top[i].c.type] = (d.used[top[i].c.type] ?? 0) + 1;
  const a = top[i].c.who[0] ? aimOf(s, top[i].c.who[0].id) : undefined;
  if (a && serves(s, top[i].c.type, top[i].c.who) > 0) { a.last = s.t; a.tried++; }
  top[i].c.run();
}

/** Prophecies come true, or quietly do not. */
export function tickProphecy(s: Realm, from: number) {
  for (const t of threadsOf(s, "prophecy")) {
    const q = t.test;
    let hit: number | null = null;
    let broke = s.t > t.expires;
    for (const e of s.log.slice(from)) {
      if (e.id <= t.cause) continue;
      const crowned = e.type === "coronation" ? P(s, e.who[0]) : null;
      if (q.kind === "house" && crowned && crowned.house === q.house) hit = e.id;
      if (q.kind === "kin" && P(s, q.who).killer !== undefined && e.who[0] === q.who) {
        const k = P(s, P(s, q.who).killer!);
        if (closeKin(s, k, P(s, q.who)) || siblings(k, P(s, q.who))) hit = e.id;
      }
      if (q.kind === "kin" && !alive(P(s, q.who)) && hit === null) broke = true;
      if (q.kind === "never" && crowned?.id === q.who) broke = true;
      if (q.kind === "never" && !alive(P(s, q.who)) && P(s, q.who).crowned === null && e.who[0] === q.who) hit = e.id;
      if (q.kind === "crowns" && s.reigns.filter((r) => r.start > q.since).length >= q.count) hit = e.id;
      if (q.kind === "outcast" && crowned && s.log.some((x) => x.was?.child === crowned.id || (x.type === "exile" || x.type === "lovechild" || x.type === "escape") && x.who[0] === crowned.id)) hit = e.id;
    }
    if (hit !== null) {
      s.threads = s.threads.filter((x) => x !== t);
      emit(s, "fulfilled", { causes: [t.cause, hit], who: s.log[hit].who.slice(0, 1), heat: 7, title: "As foretold", text: t.text });
    } else if (broke) {
      s.threads = s.threads.filter((x) => x !== t);
      emit(s, "unfulfilled", { causes: [t.cause], heat: 2.2, text: "The prophecy was wrong." });
    }
  }
}
