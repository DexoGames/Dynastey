import type { Ask, Tell } from "./bookie.worker";
import { alive, P } from "./sim/realm";
import type { Id, Realm } from "./sim/types";

/** What the realm expects, kept roughly up to date. It only ever hears what the court has heard. */
export class Bookie {
  /** Chance of being crowned next. */
  odds: Record<Id, number> = {};
  private old: Record<Id, number> = {};
  private work: Worker | null = null;
  private id = 0;
  private asked = -999;
  private king: Id | null = -1;
  constructor(private changed: () => void) {}

  /** Worth asking again? Something has happened, or it has been a while. */
  stale(r: Realm, loud: boolean) { return r.monarch !== this.king || r.t - this.asked >= (loud ? 4 : 30); }

  ask(r: Realm) {
    if (!this.work) {
      this.work = new Worker(new URL("./bookie.worker.ts", import.meta.url), { type: "module" });
      this.work.onmessage = (m: MessageEvent<Tell>) => {
        if (m.data.id !== this.id) return;
        const { into, n } = m.data, keep = Math.max(0, 8 - n / 5), next: Record<Id, number> = {};
        for (const k of new Set([...Object.keys(into), ...Object.keys(this.old)])) if (+k >= 0) { const v = ((into[+k] ?? 0) + (this.old[+k] ?? 0) * keep) / (n + keep); if (v > 0.012) next[+k] = v; }
        this.odds = next;
        this.changed();
      };
    }
    // A new head under the crown makes everything said before it worthless.
    this.old = r.monarch === this.king ? Object.fromEntries(Object.entries(this.odds).filter(([k]) => alive(P(r, +k)))) : {};
    if (r.monarch !== this.king) this.odds = Object.fromEntries(Object.entries(this.odds).filter(([k]) => +k !== r.monarch && +k < r.people.length && alive(P(r, +k))));
    this.king = r.monarch;
    this.asked = r.t;
    this.work.postMessage({ id: ++this.id, realm: r } satisfies Ask);
  }
  reset() { this.id++; this.odds = {}; this.old = {}; this.king = -1; this.asked = -999; }
}
