import { alive, P, threadsOf } from "./realm";
import { hash } from "./rng";
import { fork, step } from "./sim";
import type { Id, Realm } from "./types";

/**
 * What the realm thinks will happen, which is not the same as what will. It is
 * the whole simulation run forward from what is common knowledge: no plots
 * nobody has noticed, no murders nobody has solved, no fathers nobody has named.
 * Whoever has been paying attention knows better, and that is the game.
 */
export function believed(s: Realm, n = 0): Realm {
  const f = fork(s);
  delete f.hand;
  const known = (id: Id) => !f.log[id]?.secret;
  f.secrets = [];
  f.threads = f.threads.filter((t) => (t.kind !== "plot" && t.kind !== "claim" && t.kind !== "affair" && t.kind !== "sway") || known(t.cause));
  f.aims = f.aims.filter((a) => known(a.cause) && !a.wrong);
  for (const p of f.people) delete p.paper;
  f.rng = Math.floor(hash(s.seed, s.t, n, 77) * 4294967296) | 0;
  // Everybody can see that they are ill. Nobody can see how it ends.
  for (const t of f.threads) if (t.kind === "illness") t.fatal = hash(s.seed, s.t, n, t.who) < 0.55;
  return f;
}

/** Who is crowned next, over many tries. Adds to `into`, so it can be done a bit at a time. `falls` is how many months each try took to get there. */
export function tally(s: Realm, n: number, first = 0, into: Record<Id, number> = {}, truth = false, falls: number[] = []): Record<Id, number> {
  for (let i = first; i < first + n; i++) {
    const f = truth ? fork(s) : believed(s, i);
    if (truth) { delete f.hand; f.rng = Math.floor(hash(s.seed, s.t, i, 78) * 4294967296) | 0; }
    const from = f.reigns.length, end = f.t + 12 * 60;
    while (f.reigns.length === from && f.t < end) step(f);
    const who = f.reigns[from]?.who ?? -1;
    // Somebody who is not here yet is nobody you can put money on.
    const id = who >= 0 && who < s.people.length && alive(P(s, who)) ? who : -1;
    into[id] = (into[id] ?? 0) + 1;
    falls.push(f.t - s.t);
  }
  return into;
}

/** Which side wins each war that is going on, by the event that started it and whoever started the side. Wars nobody wins are left out. */
export function battles(s: Realm, n: number, first = 0, into: Record<Id, Record<Id, number>> = {}, truth = false): Record<Id, Record<Id, number>> {
  const wars = threadsOf(s, "war").map((w) => w.cause), from = s.log.length;
  for (let i = first; i < first + n && wars.length; i++) {
    const f = truth ? fork(s) : believed(s, i + 1000), end = f.t + 12 * 12;
    if (truth) { delete f.hand; f.rng = Math.floor(hash(s.seed, s.t, i, 79) * 4294967296) | 0; }
    while (f.t < end && f.threads.some((t) => t.kind === "war" && wars.includes(t.cause))) step(f);
    for (const w of wars) {
      const e = f.log.slice(from).find((x) => x.type === "warend" && x.causes.includes(w));
      if (!e?.side) continue;
      const m = (into[w] ??= {});
      m[e.side.id] = (m[e.side.id] ?? 0) + 1;
    }
  }
  return into;
}
