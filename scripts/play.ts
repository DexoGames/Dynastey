// Whole games, played by people with different ideas about how to play them.
// npx tsx scripts/play.ts [realms=8] [odds rollouts=16]
import { spawn } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { cpus, tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { amounts, bet, betOn, hear, lapse, LAST, pays, price } from "../src/sim/bets";
import { believes, deeds, give, hand, hearers, lies, tell, words } from "../src/sim/meddle";
import { battles, tally } from "../src/sim/odds";
import { opinion, P } from "../src/sim/realm";
import { hash } from "../src/sim/rng";
import { createRealm, step } from "../src/sim/sim";
import type { Id, Question, Realm, Word } from "../src/sim/types";

/** One question, and what the court and the truth say about each answer. */
interface Table { q: Question; who: { pick: Id | null; p: number; real: number }[] }
const top = <T,>(xs: T[], v: (x: T) => number) => [...xs].sort((a, b) => v(b) - v(a))[0] as T | undefined;
/** Ravens worth considering, and what a person reading the letter would expect to happen. */
function sends(s: Realm, w: Word[]) { return w.flatMap((x) => hearers(s, x).filter((t) => believes(s, P(s, t), x)).map((to) => ({ w: x, to, d: deeds(s, P(s, to), x)[0] }))).filter((x) => x.d.deed !== "bury"); }
const HURTS = new Set(["tell", "scheme", "duel", "warn", "squeeze"]);
const middling = (s: Realm) => { const a = amounts(hand(s).purse); return a[Math.min(1, a.length - 1)] ?? 0; };
const put = (s: Realm, t: Table, x: Table["who"][number] | undefined, gold = middling(s)) => x && bet(s, t.q, x.pick, gold, pays(gold, x.p));

const BOTS: Record<string, { bet: (s: Realm, t: Table, r: number) => void; also?: (s: Realm) => void }> = {
  "does nothing": { bet: () => undefined },
  "at random": { bet: (s, t, r) => { put(s, t, t.who[Math.floor(r * t.who.length)]); } },
  favourites: { bet: (s, t) => { put(s, t, top(t.who, (x) => x.p)); } },
  "long shots": { bet: (s, t) => { put(s, t, top(t.who.filter((x) => x.p > 0.06), (x) => -x.p)); } },
  // Pays attention: only bets when what has been shown says the court is wrong.
  watcher: { bet: (s, t) => { const x = top(t.who, (y) => y.real * price(y.p)); if (x && x.real * price(x.p) > 1.15) put(s, t, x); } },
  // Picks a side, then helps it along with money and letters.
  fixer: {
    bet: (s, t) => { const x = top(t.who.filter((y) => y.pick !== null), (y) => (y.p < 0.75 ? y.p : 0)); if (x && put(s, t, x, amounts(hand(s).purse).pop() ?? 0) && t.q.kind === "war") give(s, x.pick!, middling(s)); },
    also: (s) => {
      const mine = new Set(hand(s).bets.map((b) => b.pick)), foes = new Set(hand(s).bets.flatMap((b) => (b.on.kind === "war" ? (s.threads.find((t) => t.kind === "war" && t.cause === (b.on as { cause: Id }).cause) as { sides: { claimant: Id }[] } | undefined)?.sides.map((x) => x.claimant).filter((x) => x !== b.pick) ?? [] : b.on.kind === "next" && s.monarch !== null ? [s.monarch] : [])));
      const all = sends(s, [...words(s), ...[...foes].flatMap((f) => lies(s, f))]).filter((x) => foes.has(x.w.about) && !mine.has(x.w.about) && HURTS.has(x.d.deed));
      const x = top(all, (y) => y.d.v - opinion(s, P(s, y.to), P(s, y.w.about)) / 200);
      if (x) tell(s, x.to, x.w);
    },
  },
};
interface Game { bot: string; purse: number; low: number; war: number; reign: number; next: number; warWon: number; reignWon: number; nextWon: number; staked: number; got: number; gifts: number; sent: number; hunted: number; big: number; held: number; wait: number }
function play(seed: number, bot: string, n: number): Game {
  const s = createRealm(seed), h = hand(s), b = BOTS[bot];
  const g: Game = { bot, purse: 0, low: 100, war: 0, reign: 0, next: 0, warWon: 0, reignWon: 0, nextWon: 0, staked: 0, got: 0, gifts: 0, sent: 0, hunted: 0, big: 0, held: 0, wait: 0 };
  const wars = new Set<Id>(); let reigns = 0;
  const ask = (t: Table) => { if (h.purse > 0 && !betOn(s, t.q) && t.who.length) b.bet(s, t, hash(seed, s.t, 5)); };
  while (s.t < 3000) {
    const news = step(s);
    for (const x of [...news.flatMap((e) => hear(s, e)), ...lapse(s)]) { const k = x.bet.on.kind; g[k]++; g.staked += x.bet.gold; g.wait += s.t - x.bet.t; if (x.how === "won") { g[`${k}Won`]++; g.got += x.bet.pays; } else if (x.how === "void") g.got += x.bet.gold; }
    g.low = Math.min(g.low, h.purse + h.bets.reduce((x, y) => x + y.gold, 0));
    if (h.bets.length) g.held++;
    if (bot === "does nothing") continue;
    for (const t of s.threads) if (t.kind === "war" && !wars.has(t.cause)) {
      wars.add(t.cause);
      const who = t.sides.map((x) => x.claimant), c = battles(s, n * 2)[t.cause] ?? {}, r = bot === "watcher" ? battles(s, n * 2, 0, {}, true)[t.cause] ?? {} : c, a = Object.values(c).reduce((x, y) => x + y, 0), d = Object.values(r).reduce((x, y) => x + y, 0);
      if (a > 4) ask({ q: { kind: "war", cause: t.cause }, who: who.map((id) => ({ pick: id, p: ((c[id] ?? 0) + 1) / (a + who.length), real: ((r[id] ?? 0) + 1) / (d + who.length) })) });
    }
    const crowned = s.reigns.length > reigns, q = s.monarch;
    if (q !== null && (crowned || s.t % 60 === 0 && !hand(s).bets.some((x) => x.on.kind === "next"))) {
      const f: number[] = [], rf: number[] = [], c = tally(s, n, 0, {}, false, f), r = bot === "watcher" ? tally(s, n, 0, {}, true, rf) : c, lasts = (x: number[]) => (x.filter((m) => m > LAST).length + 1) / (x.length + 2);
      if (crowned) { reigns = s.reigns.length; const p = lasts(f), real = bot === "watcher" ? lasts(rf) : p; ask({ q: { kind: "reign", king: q, until: s.t + LAST }, who: [{ pick: q, p, real }, { pick: null, p: 1 - p, real: 1 - real }] }); }
      else ask({ q: { kind: "next" }, who: Object.keys(c).map(Number).filter((id) => id >= 0).map((id) => ({ pick: id, p: c[id] / n, real: (r[id] ?? 0) / n })) });
    }
    if (s.t % 4 === 0) b.also?.(s);
  }
  for (const e of s.log) { if (e.type === "found" && e.heat > 5.1) g.hunted++; if (e.type === "coin") g.gifts++; if (e.heat >= 5) g.big++; }
  g.purse = h.purse + h.bets.reduce((x, y) => x + y.gold, 0); g.sent = h.sent;
  return g;
}
if (process.argv[2] === "--work") { writeFileSync(process.argv[5], JSON.stringify((JSON.parse(process.argv[3]) as [number, string][]).map(([s, b]) => play(s, b, +process.argv[4])))); process.exit(0); }
const N = +(process.argv[2] ?? 8), R = +(process.argv[3] ?? 16), all = Object.keys(BOTS).flatMap((b) => Array.from({ length: N }, (_, i) => [(i + 1) * 7919, b] as [number, string])), jobs = Math.min(cpus().length - 1, all.length), dir = mkdtempSync(join(tmpdir(), "dynastey-"));
const games = (await Promise.all(Array.from({ length: jobs }, (_, j) => new Promise<Game[]>((ok, no) => {
  const file = join(dir, `${j}.json`), c = spawn("npx", ["tsx", fileURLToPath(import.meta.url), "--work", JSON.stringify(all.filter((_, i) => i % jobs === j)), String(R), file], { stdio: "inherit" });
  c.on("close", (x) => (x ? no(new Error(String(x))) : ok(JSON.parse(readFileSync(file, "utf8")))));
})))).flat();
const med = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)], sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0), avg = (xs: number[]) => sum(xs) / xs.length;
console.log("               end purse: median  mean  went broke | bets a game: wars reigns next | won: wars reigns next | back per coin | years to settle | time with a bet on | gifts ravens hunted | big events a year");
for (const b of Object.keys(BOTS)) {
  const xs = games.filter((g) => g.bot === b), f = (k: keyof Game, d = 1) => avg(xs.map((x) => x[k] as number)).toFixed(d).padStart(5), won = (k: "war" | "reign" | "next") => { const m = sum(xs.map((x) => x[k])); return (m ? (sum(xs.map((x) => x[`${k}Won`])) / m).toFixed(2) : "-").padStart(5); }, bets = sum(xs.map((x) => x.war + x.reign + x.next));
  console.log(b.padEnd(14), String(med(xs.map((x) => x.purse))).padStart(16), f("purse", 0), ((xs.filter((x) => x.low < 10).length / xs.length).toFixed(2)).padStart(10), "            ", f("war"), f("reign"), f("next"), "     ", won("war"), won("reign"), won("next"), "   ", (sum(xs.map((x) => x.got)) / Math.max(1, sum(xs.map((x) => x.staked)))).toFixed(2).padStart(8), "       ", (sum(xs.map((x) => x.wait)) / Math.max(1, bets) / 12).toFixed(1).padStart(6), "          ", (avg(xs.map((x) => x.held)) / 3000).toFixed(2), "         ", f("gifts"), f("sent"), f("hunted"), "      ", (avg(xs.map((x) => x.big)) / 250).toFixed(2));
}
