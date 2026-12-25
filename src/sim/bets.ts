import { alive, P, SPAN } from "./realm";
import { hand } from "./meddle";
import type { Bet, Happening, Id, Question, Realm } from "./types";

/**
 * Money on what happens next. A bet is only a promise between the audience and
 * whoever is holding the purse: nobody in the realm knows about it, it changes
 * nothing, and it pays exactly what it said it would. Sending somebody money is
 * a different thing, and lives with the ravens in `meddle.ts`.
 *
 * Bets are settled by what has been told, not by what is true, so a purse never
 * gives away an ending.
 */
export const LAST = 120;
const MOST = 15;
/** What a chance pays for each coin. The house keeps a little. */
export const price = (p: number) => Math.max(1.04, Math.min(MOST, 0.92 / Math.max(0.02, p)));
/** What comes back if it goes right, the stake included. */
export const pays = (gold: number, p: number) => Math.max(gold + 1, Math.round(gold * price(p)));

/** Sensible amounts to put down, smallest first. Never more than half of a healthy purse at once. */
export function amounts(purse: number): number[] {
  const all = [5, 10, 25, 50, 100, 250, 500, 1000, 2500].filter((x) => x <= Math.max(5, purse / 2) && x <= purse);
  return all.length ? all.slice(-3) : purse > 0 ? [purse] : [];
}

export const same = (a: Question, b: Question) => a.kind === b.kind && (a.kind === "war" ? a.cause === (b as typeof a).cause : a.kind === "reign" ? a.king === (b as typeof a).king : true);
export const betOn = (s: Realm, q: Question): Bet | undefined => s.hand?.bets.find((b) => same(b.on, q));

/** Put it down. One bet to a question. */
export function bet(s: Realm, on: Question, pick: Id | null, gold: number, back: number): Bet | null {
  const h = hand(s);
  if (gold <= 0 || h.purse < gold || back <= gold || betOn(s, on)) return null;
  h.purse -= gold;
  const b: Bet = { on, pick, gold, pays: back, t: s.t };
  h.bets.push(b);
  return b;
}

type Verdict = "won" | "lost" | "void";
export interface Settled { bet: Bet; how: Verdict }

/** When a question about a reign is settled: the turn of a year, ten years or so off. */
export const till = (t: number) => Math.ceil((t + LAST) / 12) * 12;

/** What one piece of news means for one bet. */
function judge(s: Realm, b: Bet, e: Happening): Verdict | null {
  const q = b.on, gone = e.how && e.who[0] !== undefined && P(s, e.who[0]).died === e.t ? e.who[0] : null;
  if (q.kind === "war") {
    // It is on a side, and a side can outlive whoever started it.
    if (e.type === "warend" && e.side) return e.side.won ? (e.causes.includes(q.cause) ? (e.side.id === b.pick ? "won" : "lost") : null) : e.side.id === b.pick ? "lost" : null;
    return e.type === "secede" && e.causes.includes(q.cause) ? "void" : null;
  }
  if (q.kind === "reign") {
    if (e.t >= q.until) return b.pick !== null ? "won" : "lost";
    return gone === q.king || e.type === "coronation" && e.who[0] !== q.king ? (b.pick === null ? "won" : "lost") : null;
  }
  if (e.type === "coronation") return e.who[0] === b.pick ? "won" : "lost";
  return gone === b.pick ? "lost" : null;
}

function close(s: Realm, b: Bet, how: Verdict): Settled {
  const h = hand(s), got = how === "won" ? b.pays : how === "void" ? b.gold : 0;
  h.bets = h.bets.filter((x) => x !== b);
  h.purse += got;
  if (how === "won" && s.t <= SPAN) { h.won = (h.won ?? 0) + b.pays - b.gold; h.big = Math.max(h.big ?? 0, b.pays - b.gold); }
  if (how !== "void" && s.t <= SPAN) h.score[how === "won" ? 0 : 1]++;
  return { bet: b, how };
}

/** Pays out on news, in the order it is heard. */
export function hear(s: Realm, e: Happening): Settled[] {
  if (!s.hand?.bets.length) return [];
  return [...s.hand.bets].flatMap((b) => { const v = judge(s, b, e); return v ? [close(s, b, v)] : []; });
}
/** Once everything has been heard: whatever only needed time, and anything that ended without a word. */
export function lapse(s: Realm): Settled[] {
  if (!s.hand?.bets.length) return [];
  return [...s.hand.bets].flatMap((b) => {
    const q = b.on;
    if (q.kind === "reign") return s.monarch !== q.king ? [close(s, b, b.pick === null ? "won" : "lost")] : s.t >= q.until ? [close(s, b, b.pick !== null ? "won" : "lost")] : [];
    if (q.kind === "war") return s.threads.some((t) => t.kind === "war" && t.cause === q.cause) ? [] : [close(s, b, "void")];
    return b.pick !== null && !alive(P(s, b.pick)) ? [close(s, b, "lost")] : [];
  });
}
