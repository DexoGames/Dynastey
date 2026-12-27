import type { Ask, Tell } from "./bookie.worker";
import { alive, P, threadsOf } from "./sim/realm";
import type { Id, Question, Realm } from "./sim/types";

/** Tries before anybody is asked to put money on it. */
const ENOUGH = 20;

/** What the realm expects, kept roughly up to date. It only ever hears what the court has heard. */
export class Bookie {
  /** Chance of being crowned next. */
  odds: Record<Id, number> = {};
  /** Chance of winning each war, by the event that started it. */
  wars: Record<Id, Record<Id, number>> = {};
  /** How long this reign lasts, over many tries, and when they were asked. */
  private falls: { t: number; months: number[] } = { t: 0, months: [] };
  private old: Record<Id, number> = {};
  private work: Worker | null = null;
  private id = { crown: 0, war: 0 };
  private unsure = { crown: false, war: false };
  /** Still thinking. Asking again would only make it start over, and on a slow machine it would never finish. */
  private busy = { crown: false, war: false };
  /** Something has just been said that changes everything. No more bets until it has been thought about again. */
  doubt(what: "crown" | "war") { this.id[what]++; this.unsure[what] = true; this.busy[what] = false; }
  private asked = -999;
  private king: Id | null = -1;
  constructor(private changed: () => void) {}

  /** Worth asking again? Something has happened, or it has been a while. */
  stale(r: Realm, loud: boolean) { return r.monarch !== this.king || !this.busy.crown && (this.unsure.crown || r.t - this.asked >= (loud ? 4 : 30)); }

  ask(r: Realm) {
    // A new head under the crown makes everything said before it worthless.
    this.old = r.monarch === this.king ? Object.fromEntries(Object.entries(this.odds).filter(([k]) => alive(P(r, +k)))) : {};
    if (r.monarch !== this.king) { this.odds = Object.fromEntries(Object.entries(this.odds).filter(([k]) => +k !== r.monarch && +k < r.people.length && alive(P(r, +k)))); this.falls = { t: r.t, months: [] }; }
    this.king = r.monarch;
    this.asked = r.t;
    this.post(r, "crown");
  }
  /** Wars move faster than anything else, so they are asked about on their own. */
  askWar(r: Realm) {
    const wars = threadsOf(r, "war");
    if (this.busy.war && wars.every((w) => w.cause in this.sides)) return;
    this.sides = Object.fromEntries(wars.map((w) => [w.cause, w.sides.map((x) => x.first)]));
    if (wars.length) this.post(r, "war");
  }
  private sides: Record<Id, Id[]> = {};

  /** How much of which realm's record the worker has already. */
  private sent: { realm: Realm | null; n: number } = { realm: null, n: 0 };
  private post(realm: Realm, what: "crown" | "war") {
    if (!this.work) {
      this.work = new Worker(new URL("./bookie.worker.ts", import.meta.url), { type: "module" });
      this.work.onmessage = (m: MessageEvent<Tell>) => {
        const d = m.data;
        if (d.id !== this.id[d.what]) return;
        this.unsure[d.what] = false;
        if (d.n >= ENOUGH) this.busy[d.what] = false;
        if (d.what === "war") {
          for (const [w, x] of Object.entries(d.into)) {
            const sum = Object.values(x).reduce((a, b) => a + b, 0), who = this.sides[+w] ?? [];
            const all = [...new Set([...Object.keys(x).map(Number), ...who])];
            if (sum >= ENOUGH / 2) this.wars[+w] = Object.fromEntries(all.map((k) => [k, ((x[k] ?? 0) + 1) / (sum + all.length)]));
          }
        } else {
          const { into, n } = d, keep = Math.max(0, 8 - n / 5), next: Record<Id, number> = {};
          for (const k of new Set([...Object.keys(into), ...Object.keys(this.old)])) if (+k >= 0) { const v = ((into[+k] ?? 0) + (this.old[+k] ?? 0) * keep) / (n + keep); if (v > 0.012) next[+k] = v; }
          this.odds = next;
          if (n >= ENOUGH) this.falls = { t: this.asked, months: d.falls };
        }
        this.changed();
      };
    }
    this.busy[what] = true;
    const { log, ...rest } = realm, from = this.sent.realm === realm ? this.sent.n : 0;
    this.sent = { realm, n: log.length };
    this.work.postMessage({ id: ++this.id[what], realm: rest, news: log.slice(from), from, what } satisfies Ask);
  }

  /** How likely it is, or nothing if nobody has worked it out yet. */
  chance(q: Question, pick: Id | null): number | null {
    if (this.unsure[q.kind === "war" ? "war" : "crown"]) return null;
    if (q.kind === "war") return this.wars[q.cause]?.[pick ?? -1] ?? null;
    if (q.kind === "next") return Object.keys(this.odds).length ? this.odds[pick ?? -1] ?? 0.01 : null;
    const { t, months } = this.falls;
    if (!months.length || this.king !== q.king) return null;
    const p = (months.filter((m) => t + m > q.until).length + 1) / (months.length + 2);
    return pick === null ? 1 - p : p;
  }
  /** Nobody is playing any more. */
  close() { this.work?.terminate(); this.work = null; this.sent = { realm: null, n: 0 }; this.reset(); }
  reset() { this.unsure = { crown: false, war: false }; this.busy = { crown: false, war: false }; this.id.crown++; this.id.war++; this.odds = {}; this.wars = {}; this.falls = { t: 0, months: [] }; this.old = {}; this.king = -1; this.asked = -999; }
}
