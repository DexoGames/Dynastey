// Whole games, played by people with different ideas about how to play them.
// npx tsx scripts/play.ts [realms=8] [odds rollouts=12]
import { spawn } from "node:child_process";
import { cpus } from "node:os";
import { fileURLToPath } from "node:url";
import { back, believes, deeds, hand, hearers, lies, price, tell, word, words } from "../src/sim/meddle";
import { tally } from "../src/sim/odds";
import { alive, living, opinion, P } from "../src/sim/realm";
import { hash } from "../src/sim/rng";
import { createRealm, fork, step } from "../src/sim/sim";
import type { Id, Realm, Word } from "../src/sim/types";

type Odds = Record<Id, number>;
const share = (x: Odds, n: number) => Object.fromEntries(Object.entries(x).filter(([k]) => +k >= 0).map(([k, v]) => [k, v / n])) as Odds;
const top = <T,>(xs: T[], v: (x: T) => number) => [...xs].sort((a, b) => v(b) - v(a))[0] as T | undefined;
const ids = (q: Odds) => Object.keys(q).map(Number);
/** Ravens worth considering, and what a person reading the letter would expect to happen. */
function sends(s: Realm, w: Word[]) { return w.flatMap((x) => hearers(s, x).filter((t) => believes(s, P(s, t), x)).map((to) => ({ w: x, to, d: deeds(s, P(s, to), x)[0] }))).filter((x) => x.d.deed !== "bury"); }
const HURTS = new Set(["tell", "scheme", "duel", "warn", "squeeze"]);

interface Ctx { q: Odds; truth: () => Odds; r: (n: number) => number; n: number; mine: { id: Id | null } }
const BOTS: Record<string, (s: Realm, c: Ctx) => void> = {
  "does nothing": () => undefined,
  favourite: (s, { q }) => { const id = top(ids(q), (i) => q[i]); if (id !== undefined && !hand(s).stakes.length) back(s, id, Math.min(30, hand(s).purse), price(q[id])); },
  "long shots": (s, { q }) => { const id = top(ids(q).filter((i) => q[i] < 0.25), (i) => q[i]); if (id !== undefined && hand(s).stakes.length < 2) back(s, id, Math.min(20, hand(s).purse), price(q[id])); },
  "at random": (s, { q, r }) => { const xs = ids(q); if (xs.length && hand(s).stakes.length < 2) { const id = xs[Math.floor(r(1) * xs.length)]; back(s, id, Math.min(25, hand(s).purse), price(q[id])); } const w = sends(s, words(s)); if (w.length) { const x = w[Math.floor(r(2) * w.length)]; tell(s, x.to, x.w); } },
  // Watches closely, never writes to anybody.
  watcher: (s, { q, truth }) => { if (hand(s).stakes.reduce((n, x) => n + x.gold, 0) > hand(s).purse) return; const p = truth(), id = top(ids(q).filter((i) => q[i] >= 0.07), (i) => (p[i] ?? 0) * price(q[i]) * word(P(s, i))); if (id !== undefined && (p[id] ?? 0) * price(q[id]) * word(P(s, id)) > 1.1) back(s, id, Math.min(30, hand(s).purse), price(q[id])); },
  // Picks somebody and sticks with them: coin behind, ravens at whoever is in the way.
  patron: (s, { q, mine }) => {
    const h = hand(s);
    if (mine.id === null || !alive(P(s, mine.id)) || s.monarch === mine.id) mine.id = h.stakes.map((x) => x.who).find((i) => alive(P(s, i))) ?? top(ids(q).filter((i) => q[i] < 0.5), (i) => q[i] * price(q[i]) * word(P(s, i)) + P(s, i).fame * 0.04) ?? null;
    if (mine.id === null) return;
    if (!h.stakes.some((x) => x.who === mine.id)) back(s, mine.id, Math.min(35, h.purse), price(q[mine.id] ?? 0.04));
    const foes = new Set([s.monarch, ...ids(q).filter((i) => i !== mine.id)]), me = mine.id;
    const w = sends(s, words(s)).filter((x) => (foes.has(x.w.about) && HURTS.has(x.d.deed)) || (x.w.about === me && x.d.deed === "back") || (x.w.kind === "plot" && x.d.deed === "warn" && s.threads.some((t) => t.id === (x.w as { thread: Id }).thread && t.kind === "plot" && t.victim === me))).filter((x) => !(x.w.about === me && HURTS.has(x.d.deed)));
    const x = top(w, (y) => y.d.v + (y.w.about === s.monarch ? 0.2 : 0) + (q[y.w.about] ?? 0));
    if (x) tell(s, x.to, x.w);
  },
  liar: (s, { q }) => {
    const h = hand(s), id = h.stakes[0]?.who ?? top(ids(q).filter((i) => q[i] < 0.5), (i) => q[i]);
    if (id === undefined) return;
    if (!h.stakes.length) back(s, id, Math.min(35, h.purse), price(q[id] ?? 0.04));
    const at = top(ids(q).filter((i) => i !== id), (i) => q[i]) ?? s.monarch!;
    const x = top(sends(s, [...lies(s, at), ...(s.monarch !== null ? lies(s, s.monarch) : [])]).filter((y) => y.to !== id), (y) => y.d.v - opinion(s, P(s, y.to), P(s, y.w.about)) / 100);
    if (x) tell(s, x.to, x.w);
  },
};
interface Game { bot: string; purse: number; low: number; hunted: number; found: number; paid: number; snub: number; sent: number; killed: number; years: number; reigns: number; big: number; held: number; mineBig: number; lost: number }
function play(seed: number, bot: string, n: number): Game {
  const s = createRealm(seed), h = hand(s), mine = { id: null as Id | null };
  const g: Game = { bot, purse: 0, low: 100, hunted: 0, found: 0, paid: 0, snub: 0, sent: 0, killed: 0, years: 200, reigns: 0, big: 0, held: 0, mineBig: 0, lost: 0 };
  while (s.t < 12 * 200) {
    const es = step(s);
    g.low = Math.min(g.low, h.purse + h.stakes.reduce((x, y) => x + y.gold, 0));
    if (h.stakes.length) { g.held++; g.mineBig += es.filter((e) => e.heat >= 5 && h.stakes.some((x) => e.who.includes(x.who))).length; }
    if (s.t % 18 || s.monarch === null || s.threads.some((t) => t.kind === "war")) continue;
    const need = bot !== "does nothing", q = need ? share(tally(s, n), n) : {};
    BOTS[bot](s, { q, n, mine, r: (k) => hash(seed, s.t, k), truth: () => share(tally(s, n, 0, {}, true), n) });
  }
  for (const e of s.log) { if (e.type === "found") { g.found++; if (e.heat > 5.1) g.hunted++; } if (e.type === "paid") g.paid++; if (e.type === "snub") g.snub++; if (e.heat >= 5) g.big++; }
  g.purse = h.purse + h.stakes.reduce((x, y) => x + y.gold, 0); g.sent = h.sent; g.reigns = s.reigns.length;
  g.killed = s.people.filter((p) => p.killer !== undefined).length;
  return g;
}
void fork; void living;
if (process.argv[2] === "--work") { console.log(JSON.stringify((JSON.parse(process.argv[3]) as [number, string][]).map(([s, b]) => play(s, b, +process.argv[4])))); process.exit(0); }
const N = +(process.argv[2] ?? 8), R = +(process.argv[3] ?? 12), all = Object.keys(BOTS).flatMap((b) => Array.from({ length: N }, (_, i) => [(i + 1) * 7919, b] as [number, string])), jobs = Math.min(cpus().length - 1, all.length);
const games = (await Promise.all(Array.from({ length: jobs }, (_, j) => new Promise<Game[]>((ok, no) => {
  const c = spawn("npx", ["tsx", fileURLToPath(import.meta.url), "--work", JSON.stringify(all.filter((_, i) => i % jobs === j)), String(R)], { stdio: ["ignore", "pipe", "inherit"] });
  let o = ""; c.stdout.on("data", (d) => (o += d)); c.on("close", (x) => (x ? no(new Error(String(x))) : ok(JSON.parse(o))));
})))).flat();
const med = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)], avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
console.log("                 end purse (median, mean)  nearly broke  paid  snubbed  ravens  letters found  hunted  killed/25y  reigns  big events/yr  years with a stake  big events for them/yr");
for (const b of Object.keys(BOTS)) {
  const xs = games.filter((g) => g.bot === b), f = (k: keyof Game, d = 1) => avg(xs.map((x) => x[k] as number)).toFixed(d).padStart(6);
  console.log(b.padEnd(15), String(med(xs.map((x) => x.purse))).padStart(8), avg(xs.map((x) => x.purse)).toFixed(0).padStart(8), "       ", (xs.filter((x) => x.low < 15).length / xs.length).toFixed(2), "  ", f("paid"), f("snub"), " ", f("sent", 0), "    ", f("found"), "    ", f("hunted"), "   ", (avg(xs.map((x) => x.killed)) / 8).toFixed(2), "  ", f("reigns"), "    ", (avg(xs.map((x) => x.big)) / 200).toFixed(2), "        ", (avg(xs.map((x) => x.held)) / 12).toFixed(0), "             ", (avg(xs.map((x) => x.mineBig / Math.max(1, x.held))) * 12).toFixed(2));
}
