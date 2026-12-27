import type { Hand } from "../sim/types";
import { createSaves } from "./dexo-saves.js";

/** How the betting went in one realm that was played to its end. It outlasts the realm. */
export interface Result { won: number; big: number; right: number; wrong: number }
export interface Totals { realms: number; most: number; big: number; all: number; right: number; bets: number }

const saves = createSaves({ app: "dynastey", docs: ["realms"] });
let following = false;
export const follow = () => { if (!following) { following = true; void saves.start(); } };

/** The realm has had its 250 years. */
export const finish = (id: number, h: Hand) => saves.put("realms", String(id), { won: h.won ?? 0, big: h.big ?? 0, right: h.score[0], wrong: h.score[1] } satisfies Result);

/** A friend's come from their browser, so nothing is taken on trust. */
export function addUp(all: Record<string, unknown>): Totals {
  const n = (x: unknown) => (typeof x === "number" && Number.isFinite(x) ? Math.max(0, Math.round(x)) : 0);
  const t: Totals = { realms: 0, most: 0, big: 0, all: 0, right: 0, bets: 0 };
  for (const raw of Object.values(all)) {
    const r = (raw ?? {}) as Partial<Result>;
    t.realms++;
    t.most = Math.max(t.most, n(r.won));
    t.big = Math.max(t.big, n(r.big));
    t.all += n(r.won);
    t.right += n(r.right);
    t.bets += n(r.right) + n(r.wrong);
  }
  return t;
}
let last: Totals | null = null;
saves.onChange(() => { last = null; });
export const mine = (): Totals => (last ??= addUp(saves.get<Result>("realms")));
export const onStats = saves.onChange;
/** The most won in any realm but this one, or nothing if there has been no other. */
export function best(but: number): number | null {
  const { [but]: _, ...rest } = saves.get<Result>("realms"), t = addUp(rest);
  return t.realms ? t.most : null;
}

/** What there is to say about them, in order, and the number to compare by. */
export const LINES: { label: string; of: (t: Totals) => string; by: (t: Totals) => number }[] = [
  { label: "Most won in a realm", of: (t) => t.most.toLocaleString("en-GB"), by: (t) => t.most },
  { label: "Biggest win", of: (t) => t.big.toLocaleString("en-GB"), by: (t) => t.big },
  { label: "Won in total", of: (t) => t.all.toLocaleString("en-GB"), by: (t) => t.all },
  { label: "Bets won", of: (t) => (t.bets ? `${Math.round((t.right / t.bets) * 100)}%` : "-"), by: (t) => (t.bets ? t.right / t.bets : -1) },
  { label: "Realms finished", of: (t) => String(t.realms), by: (t) => t.realms },
];
