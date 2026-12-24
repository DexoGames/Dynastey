// Which way of playing is best? The same moments in the same realms, meddled with in different ways.
// npx tsx scripts/modes.ts [realms=16] [rollouts=20]
import { spawn } from "node:child_process";
import { cpus } from "node:os";
import { fileURLToPath } from "node:url";
import { kill } from "../src/sim/acts";
import { aimOf } from "../src/sim/aims";
import { back, believes, hearers, lies, price, tell, word, words, type Word } from "../src/sim/meddle";
import { tally } from "../src/sim/odds";
import { addThread, adult, ageOf, alive, dropThread, living, livingHouses, opinion, P } from "../src/sim/realm";
import { hash } from "../src/sim/rng";
import { createRealm, fork, step } from "../src/sim/sim";
import type { Id, Realm } from "../src/sim/types";

const YEARS = 10;
interface Act { mode: string; kind: string; run: (s: Realm) => number | null; /** Who it was meant to help, or hurt. */ aim?: Id; sign?: 1 | -1 }
interface Out { king: Record<string, number>; live: Record<Id, number>; tale: number; cast: number; first: number; hurt: number }

function roll(s: Realm, act: Act | null, n: number, off: number, cast: Id[]): Out {
  const o: Out = { king: {}, live: {}, tale: 0, cast: 0, first: 0, hurt: 0 };
  for (let i = 0; i < n; i++) {
    const f = fork(s), from = f.log.length;
    const root = act ? act.run(f) : null;
    f.rng = Math.floor(hash(s.seed, s.t, i + off, 5) * 4294967296) | 0;
    for (let m = 0; m < YEARS * 12; m++) step(f);
    const k = f.monarch !== null && f.monarch < s.people.length ? String(f.monarch) : f.monarch !== null ? "new" : "none";
    o.king[k] = (o.king[k] ?? 0) + 1 / n;
    for (const id of cast) if (alive(P(f, id))) o.live[id] = (o.live[id] ?? 0) + 1 / n;
    if (root !== null) {
      // Everything that would not have been said without it.
      const mine = new Set<Id>([root]);
      let first = YEARS * 12;
      const who = new Set<Id>();
      for (const e of f.log.slice(from)) if (e.causes.some((c) => mine.has(c)) && e.type !== "saga") { mine.add(e.id); if (e.heat >= 4.5 && !e.quiet) { o.tale += 1 / n; first = Math.min(first, e.t - s.t); e.who.forEach((w) => who.add(w)); } }
      o.first += first / n; o.cast += who.size / n;
    }
  }
  return o;
}
const tv = (a: Record<string, number>, b: Record<string, number>) => [...new Set([...Object.keys(a), ...Object.keys(b)])].reduce((n, k) => n + Math.abs((a[k] ?? 0) - (b[k] ?? 0)), 0) / 2;

/** What each way of playing would let you do right now. */
function options(s: Realm, cast: Id[], pub: Record<Id, number>): Act[] {
  const out: Act[] = [], king = s.monarch!;
  const top = Object.entries(pub).filter(([k]) => +k >= 0 && +k !== king).sort((a, b) => b[1] - a[1]).map(([k]) => +k);
  const some = <T,>(xs: T[], n: number, salt: number) => xs.map((x, i) => ({ x, v: hash(s.seed, s.t, i, salt) })).sort((a, b) => a.v - b.v).slice(0, n).map((q) => q.x);
  const others = cast.filter((c) => c !== king);
  for (const id of some(others, 2, 1)) {
    out.push({ mode: "hand of god", kind: "doom", aim: id, sign: -1, run: (f) => kill(f, P(f, id), "illness").id });
    out.push({ mode: "hand of god", kind: "save", aim: id, sign: 1, run: (f) => { for (const t of [...f.threads]) if ((t.kind === "plot" && t.victim === id) || (t.kind === "illness" && t.who === id)) dropThread(f, t); return f.log.length - 1; } });
  }
  for (const id of top.slice(0, 3)) out.push({ mode: "coin", kind: "back", aim: id, sign: 1, run: (f) => { const n = f.log.length; back(f, id, 40, 3); return n; } });
  const send = (w: Word, to: Id, mode: string, kind: string): Act => ({ mode, kind, aim: w.about, sign: -1, run: (f) => tell(f, to, w)?.id ?? null });
  const all = words(s).flatMap((w) => hearers(s, w).filter((q) => cast.includes(q)).map((to) => ({ w, to })));
  for (const { w, to } of some(all, 5, 2)) out.push(send(w, to, "raven, true", w.kind));
  const ls = cast.flatMap((c) => lies(s, c).slice(-2)).flatMap((w) => hearers(s, w).filter((q) => cast.includes(q) && believes(s, P(s, q), w)).map((to) => ({ w, to })));
  for (const { w, to } of some(ls, 3, 3)) out.push(send(w, to, "raven, lie", "lie"));
  const both = some(all.length ? all : ls, 2, 4)[0];
  if (both && top.length) { const id = top.find((t) => t !== both.w.about) ?? top[0]; out.push({ mode: "coin + raven", kind: both.w.kind, aim: id, sign: 1, run: (f) => { back(f, id, 40, 3); const n = f.log.length; tell(f, both.to, both.w); return n; } }); }
  return out;
}

interface Row { mode: string; kind: string; shift: number; lives: number; tale: number; first: number; cast: number; meant: number }
function work(seeds: number[], n: number) {
  const rows: Row[] = [], bets: { p: Record<Id, number>; q: Record<Id, number>; hon: Record<Id, number> }[] = [], moments: { modes: Record<string, number[]>; words: number; hears: number; share: number[] }[] = [];
  for (const seed of seeds) {
    const s = createRealm(seed);
    let next = 12 * (8 + Math.floor(hash(seed, 1) * 12));
    while (s.t < 12 * 230) {
      step(s);
      if (s.t < next || s.monarch === null || s.threads.some((t) => t.kind === "war")) continue;
      next = s.t + 12 * 28;
      const cast = living(s).filter((p) => p.standing !== "away").sort((a, b) => b.fame - a.fame).slice(0, 9).map((p) => p.id);
      const q = tally(s, n), p = tally(s, n, 0, {}, true);
      const norm = (x: Record<Id, number>) => Object.fromEntries(Object.entries(x).map(([k, v]) => [k, v / n]));
      bets.push({ p: norm(p), q: norm(q), hon: Object.fromEntries(s.people.filter(alive).map((x) => [x.id, word(x)])) });
      const base = roll(s, null, n, 0, cast), base2 = roll(s, null, n, 1000, cast);
      const noise = tv(base.king, base2.king), live = (a: Out, b: Out, but?: Id) => { const c = cast.filter((x) => x !== but); return c.reduce((m, x) => m + Math.abs((a.live[x] ?? 0) - (b.live[x] ?? 0)), 0) / c.length; };
      const ln = live(base, base2), m: Record<string, number[]> = {};
      for (const a of options(s, cast, q)) {
        const r = roll(s, a, n, 0, cast);
        const k = a.aim !== undefined ? String(a.aim) : "";
        const b = ((base.king[k] ?? 0) + (base2.king[k] ?? 0)) / 2;
        rows.push({ mode: a.mode, kind: a.kind, shift: tv(r.king, base.king) - noise, lives: live(r, base, a.kind === "doom" ? a.aim : undefined) - ln, tale: r.tale, first: r.first, cast: r.cast, meant: ((r.king[k] ?? 0) - b) * (a.sign ?? 1) });
        (m[a.mode] ??= []).push(((r.king[k] ?? 0) - b) * (a.sign ?? 1));
      }
      const ws = words(s), hs = ws.map((w) => hearers(s, w));
      moments.push({ modes: m, words: ws.length, hears: hs.reduce((x, y) => x + y.length, 0), share: ws.flatMap((w, i) => [hs[i].filter((h) => believes(s, P(s, h), w)).length / Math.max(1, hs[i].length)]) });
    }
  }
  return { rows, bets, moments };
}

if (process.argv[2] === "--work") { console.log(JSON.stringify(work(JSON.parse(process.argv[3]), +process.argv[4]))); process.exit(0); }
const N = +(process.argv[2] ?? 16), R = +(process.argv[3] ?? 20), jobs = Math.min(cpus().length - 1, N);
const parts = await Promise.all(Array.from({ length: jobs }, (_, j) => new Promise<ReturnType<typeof work>>((ok, no) => {
  const c = spawn("npx", ["tsx", fileURLToPath(import.meta.url), "--work", JSON.stringify(Array.from({ length: N }, (_, i) => (i + 1) * 7919).filter((_, i) => i % jobs === j)), String(R)], { stdio: ["ignore", "pipe", "inherit"] });
  let o = ""; c.stdout.on("data", (d) => (o += d)); c.on("close", (x) => (x ? no(new Error(String(x))) : ok(JSON.parse(o))));
})));
const rows = parts.flatMap((p) => p.rows), bets = parts.flatMap((p) => p.bets), moments = parts.flatMap((p) => p.moments);
const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length);
const f = (x: number, d = 2) => x.toFixed(d).padStart(6);
const table = (key: (r: Row) => string) => {
  console.log("                      n   next king  lives  scenes it caused  people in them  months to first  meant to  backfires  does nothing");
  for (const k of [...new Set(rows.map(key))].sort()) {
    const xs = rows.filter((r) => key(r) === k);
    console.log(k.padEnd(18), String(xs.length).padStart(4), f(avg(xs.map((x) => x.shift))), " ", f(avg(xs.map((x) => x.lives)), 3), f(avg(xs.map((x) => x.tale)), 1), "         ", f(avg(xs.map((x) => x.cast)), 1), "       ", f(avg(xs.map((x) => x.first)), 0), "       ", f(avg(xs.map((x) => x.meant)), 3), " ", f(xs.filter((x) => x.meant < -0.08).length / xs.length), "   ", f(xs.filter((x) => x.shift < 0.03 && x.lives < 0.015 && x.tale < 0.5).length / xs.length));
  }
};
console.log(`${moments.length} moments in ${N} realms, ${R} tries each\n`);
table((r) => r.mode); console.log(); table((r) => `${r.mode.startsWith("raven") ? "raven" : r.mode}: ${r.kind}`);
console.log(`\nthings to tell ${avg(moments.map((m) => m.words)).toFixed(1)}, pairs ${avg(moments.map((m) => m.hears)).toFixed(0)}, share believed ${avg(moments.flatMap((m) => m.share)).toFixed(2)}, moments with nothing to tell ${(moments.filter((m) => !m.words).length / moments.length).toFixed(2)}`);

// Betting, with nothing else: what is knowing the secrets worth?
const ev = (pick: (b: (typeof bets)[number]) => Id | null, pay = false) => avg(bets.map((b) => { const id = pick(b); return id === null ? 0 : (b.p[id] ?? 0) * price(b.q[id] ?? 0) * (pay ? b.hon[id] ?? 1 : 1) - 1; }));
const ids = (b: (typeof bets)[number]) => Object.keys(b.q).map(Number).filter((k) => k >= 0);
const best = <T,>(xs: T[], v: (x: T) => number) => [...xs].sort((a, b) => v(b) - v(a))[0] ?? null;
console.log(`\nreturn on a coin: random ${f(avg(bets.flatMap((b) => ids(b).map((i) => (b.p[i] ?? 0) * price(b.q[i]) - 1))))}  favourite ${f(ev((b) => best(ids(b), (i) => b.q[i])))}  knows the secrets ${f(ev((b) => best(ids(b).filter((i) => b.q[i] >= 0.08), (i) => (b.p[i] ?? 0) * price(b.q[i]))))} (upper bound)`);
console.log(`public odds and the truth differ by ${f(avg(bets.map((b) => tv(b.p as never, b.q as never))))}; favourite at ${f(avg(bets.map((b) => Math.max(...ids(b).map((i) => b.q[i]), 0))))}; names with a chance over 5%: ${f(avg(bets.map((b) => ids(b).filter((i) => b.q[i] > 0.05).length)), 1)}; nobody yet known ${f(avg(bets.map((b) => b.q[-1] ?? 0)))}`);
const top = moments.map((m) => Object.entries(m.modes).flatMap(([k, v]) => v.map((x) => ({ k, x }))).sort((a, b) => b.x - a.x)[0]).filter(Boolean);
console.log("best single move is:", Object.entries(top.reduce<Record<string, number>>((n, t) => ((n[t.k] = (n[t.k] ?? 0) + 1), n), {})).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${Math.round((v / top.length) * 100)}%`).join(", "));
