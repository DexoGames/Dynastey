import { createRealm, fork, step } from "../src/sim/sim";
import { P } from "../src/sim/realm";
import { lineOfSuccession } from "../src/sim/succession";
import type { EventType, Happening, Id, Realm } from "../src/sim/types";

/**
 * Is it a story? Measures a batch of realms for things that make people care, or stop caring.
 * npx tsx scripts/drama.ts [realms] [rollouts per check, 0 to skip the odds]
 */
const [N = 30, ROLL = 0] = process.argv.slice(2).map(Number);
const mean = (x: number[]) => (x.length ? x.reduce((a, b) => a + b, 0) / x.length : 0);
const q = (x: number[], f: number) => [...x].sort((a, b) => a - b)[Math.floor(x.length * f)] ?? 0;
const entropy = (o: Record<string, number>) => { const v = Object.values(o), n = v.reduce((a, b) => a + b, 0); return -v.reduce((a, b) => a + (b ? (b / n) * Math.log2(b / n) : 0), 0); };
const HOSTILE = new Set<EventType>(["insult", "plot", "foiled", "murder", "wrongcup", "duel", "battle", "execute", "exile", "jail", "reveal", "betray", "exposed", "blackmail", "ambush", "challenge", "deposed", "oathbreak", "default", "rumour", "slighted", "raid", "war", "survived", "claim", "usurp", "secede", "squabble", "disinherit"]);
/** What each kind of event does to the fortunes of each person in it. */
const LUCK: Partial<Record<EventType, number[]>> = {
  coronation: [4], usurp: [4, -4], deposed: [-4, 4], abdicate: [-1, 3], exile: [-3, 1], jail: [-3, 1], escape: [2], return: [2], pardon: [0, 2], disinherit: [0, -3], wedding: [1, 1], elope: [1, 1], jilt: [-2], annul: [0, -2],
  battle: [2, -2], warend: [3, -3], raid: [1, -1], maimed: [-1, 1], foiled: [-2, 1], survived: [1, -1], reveal: [1, -3], exposed: [-1, -2, -2], legitimise: [0, 3], favourite: [0, 2], secede: [3, -2], kneel: [-3, 2], grant: [0, 2], defect: [0, 1, -2],
  inherit: [2, -1], cadet: [2, -1], default: [0, -1], rumour: [0, -1], betray: [0, -2, 2], challenge: [1, -1], accord: [0, 2, -3], seize: [1, -1], recover: [1], illness: [-1], revolt: [-1], ambush: [2, -4], madness: [-2], confess: [-2],
};
const row: Record<string, number[]> = {}, put = (k: string, v: number) => (row[k] ??= []).push(v);
const accession: Record<string, number> = {}, shapes: Record<string, number> = {}, endings: Record<string, number> = {}, bump = (o: Record<string, number>, k: string) => (o[k] = (o[k] ?? 0) + 1);
const surprise: number[] = [], sureness: number[] = [], swing: number[] = []; let favs = 0, asked = 0;

/** Who does the future say is next? Runs copies with fresh dice until somebody new is crowned. */
function nextCrown(s: Realm, n: number): Map<Id, number> {
  const out = new Map<Id, number>();
  for (let i = 0; i < n; i++) {
    const f = fork(s), from = f.reigns.length;
    f.rng = (s.rng ^ ((i + 1) * 0x9e3779b1)) | 0;
    for (let m = 0; m < 12 * 60 && f.reigns.length === from; m++) step(f);
    const w = f.reigns[from]?.who ?? -1;
    out.set(w, (out.get(w) ?? 0) + 1 / n);
  }
  return out;
}

for (let k = 1; k <= N; k++) {
  const s = createRealm(k * 7919), beliefs: { t: number; reign: number; p: Map<Id, number> }[] = [];
  while (s.t < 3000) { step(s); if (ROLL && s.monarch !== null && s.t % 60 === 0) beliefs.push({ t: s.t, reign: s.reigns.length, p: nextCrown(s, ROLL) }); }
  const big = s.log.filter((e) => !e.quiet && e.heat >= 3.4 && !["saga", "prophecy", "fulfilled", "unfulfilled", "plague", "quiet", "founding"].includes(e.type));

  // ---- the cast: does the story stay with anybody?
  for (let y = 0; y < 250; y += 25) {
    const w = big.filter((e) => e.t >= y * 12 && e.t < (y + 25) * 12), n = new Map<Id, number>();
    for (const e of w) for (const p of new Set(e.who)) n.set(p, (n.get(p) ?? 0) + 1);
    const top = [...n].sort((a, b) => b[1] - a[1]).slice(0, 4).map((x) => x[0]);
    if (w.length) put("focus: events with a top-4 person", w.filter((e) => e.who.some((p) => top.includes(p))).length / w.length);
    put("people in big events per 25y", n.size);
  }
  const fame = new Map<Id, Happening[]>();
  for (const e of big) for (const p of new Set(e.who)) (fame.get(p) ?? fame.set(p, []).get(p)!).push(e);
  const stars = [...fame].sort((a, b) => b[1].reduce((n, e) => n + e.heat, 0) - a[1].reduce((n, e) => n + e.heat, 0)).slice(0, 12);
  for (const [id, es] of stars) {
    put("star: years on stage", (es[es.length - 1].t - es[0].t) / 12);
    let v = 0; const path = es.map((e) => (v += e.who[0] === id && e.how ? -2 : LUCK[e.type]?.[e.who.indexOf(id)] ?? 0));
    // Turning points: how often fortune swings by at least four.
    let turns = 0, ext = 0, dir = 0;
    for (const x of path) { if (dir >= 0 && x > ext) ext = x; else if (dir <= 0 && x < ext) ext = x; if (Math.abs(x - ext) >= 4) { turns++; dir = Math.sign(x - ext); ext = x; } }
    put("star: turning points", turns);
    const third = Math.ceil(path.length / 3), a = path[third - 1] ?? 0, b = path[third * 2 - 1] ?? a, c = path[path.length - 1] ?? b, z = (d: number) => (d > 1 ? "up" : d < -1 ? "down" : "flat");
    bump(shapes, `${z(a)}-${z(b - a)}-${z(c - b)}`);
  }

  // ---- rivalries: do two people stay at it, does it swing, does it finish?
  const pair = new Map<string, Happening[]>();
  for (const e of big) if (HOSTILE.has(e.type) && e.who.length > 1) { const key = [e.who[0], e.who[1]].sort((a, b) => a - b).join(); (pair.get(key) ?? pair.set(key, []).get(key)!).push(e); }
  const foes = [...pair].filter(([, es]) => es.length >= 5 && es[es.length - 1].t - es[0].t >= 96);
  put("rivalries that last (5+ blows, 8+ years)", foes.length);
  const busy = new Set<number>();
  for (const [key, es] of foes) {
    const [a, b] = key.split(",").map(Number), last = es[es.length - 1];
    for (let y = Math.floor(es[0].t / 12); y <= last.t / 12; y++) busy.add(y);
    put("rivalry: years", (last.t - es[0].t) / 12);
    put("rivalry: times the attacker changes", es.filter((e, i) => i && e.who[0] !== es[i - 1].who[0]).length);
    const A = P(s, a), B = P(s, b), first = [A, B].filter((p) => p.died !== null).sort((x, y) => x.died! - y.died!)[0];
    bump(endings, !first ? "still going" : first.killer === (first === A ? b : a) ? "one kills the other" : first.killer !== undefined ? "somebody else gets there first" : "one dies in bed");
  }
  put("years with a lasting rivalry on", busy.size / 250);

  // ---- the crown
  let run = 0, lastHouse = -1;
  s.reigns.forEach((r, i) => {
    const e = s.log.find((x) => x.type === "coronation" && x.t === r.start && x.who[0] === r.who), c = (e?.causes ?? []).map((x) => s.log[x]);
    if (i) bump(accession, c.some((x) => x?.type === "warend") ? "won a war" : c.some((x) => x?.type === "usurp") ? "regent took it" : c.some((x) => x?.type === "deposed") ? "forced it" : c.some((x) => x?.type === "abdicate") ? "was given it" : c.some((x) => x && P(s, x.who[0])?.killer !== undefined && x.how) ? (P(s, c.find((x) => x?.how)!.who[0]).killer === r.who ? "killed for it" : "after a murder") : r.house === s.reigns[i - 1].house ? "inherited" : "chosen or married in");
    if (r.end !== null) put("reign: years", (r.end - r.start) / 12);
    if (r.house !== lastHouse) { if (lastHouse >= 0) put("dynasty: years", run / 12); run = 0; lastHouse = r.house; }
    run += (r.end ?? s.t) - r.start;
  });
  put("dynasty: years", run / 12);
  put("dynasties", s.reigns.filter((r, i) => i && r.house !== s.reigns[i - 1].house).length + 1);
  put("reigns under 3 years", s.reigns.filter((r) => r.end !== null && r.end - r.start < 36).length / s.reigns.length);

  // ---- boring, or noise?
  const loud = s.log.filter((e) => e.heat >= 6.4 && e.type !== "saga").map((e) => e.t); let gap = 0;
  loud.forEach((t, i) => (gap = Math.max(gap, t - (loud[i - 1] ?? 0))));
  put("longest quiet stretch, years", gap / 12);
  put("killings per 25y", s.people.filter((p) => p.killer !== undefined).length / 10);
  put("big events per year", big.length / 250);
  put("same pair, same thing, within 10y", big.filter((e) => e.who.length > 1 && big.some((x) => x.id < e.id && e.t - x.t < 120 && x.type === e.type && x.who[0] === e.who[0] && x.who[1] === e.who[1])).length / big.length);
  put("caused by something earlier", big.filter((e) => e.causes.length).length / big.length);
  const depth = (id: Id, d = 0): number => (d > 14 ? d : Math.max(d, ...s.log[id].causes.map((c) => depth(c, d + 1))));
  put("chain behind a climax", mean(big.filter((e) => e.heat >= 7.5).map((e) => depth(e.id))));
  put("known people killed by nothing", s.people.filter((p) => p.died !== null && p.killer === undefined && ["pie", "goose", "bath", "drown", "vanished", "hunt", "fall"].includes(p.how!) && (fame.get(p.id)?.length ?? 0) >= 5).length);

  // ---- could you have called it? Beliefs as they moved, and what really came next.
  beliefs.forEach((b, i) => {
    const real = s.reigns[b.reign]?.who; if (real === undefined) return;
    const ranked = [...b.p].sort((x, y) => y[1] - x[1]);
    asked++; if (ranked[0][0] === real) favs++;
    sureness.push(ranked[0][1]); surprise.push(-Math.log2(Math.max(0.5 / ROLL, b.p.get(real) ?? 0)));
    const prev = beliefs[i - 1]; if (prev && prev.reign === b.reign) swing.push([...new Set([...b.p.keys(), ...prev.p.keys()])].reduce((n, id) => n + Math.abs((b.p.get(id) ?? 0) - (prev.p.get(id) ?? 0)), 0) / 2);
  });
  void lineOfSuccession;
}
for (const [k, v] of Object.entries(row)) console.log(`${k.padEnd(44)} ${mean(v).toFixed(2).padStart(7)}   median ${q(v, 0.5).toFixed(2)}  p10 ${q(v, 0.1).toFixed(2)}  p90 ${q(v, 0.9).toFixed(2)}`);
const pct = (o: Record<string, number>, n = 12) => { const t = Object.values(o).reduce((a, b) => a + b, 0); return Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, v]) => `${k} ${((v / t) * 100).toFixed(0)}%`).join(", "); };
console.log(`\ncrowned by (${entropy(accession).toFixed(2)} bits): ${pct(accession)}`);
console.log(`rivalries end (${entropy(endings).toFixed(2)} bits): ${pct(endings)}`);
console.log(`life shapes (${entropy(shapes).toFixed(2)} bits): ${pct(shapes, 8)}`);
if (ROLL) console.log(`\nfavourite is next ${((favs / asked) * 100).toFixed(0)}% of the time; favourite's odds ${mean(sureness).toFixed(2)}; surprise ${mean(surprise).toFixed(2)} bits; odds move ${mean(swing).toFixed(2)} every five years`);
