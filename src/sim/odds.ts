import { alive, P } from "./realm";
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

/** Who is crowned next, over many tries. Adds to `into`, so it can be done a bit at a time. */
export function tally(s: Realm, n: number, first = 0, into: Record<Id, number> = {}, truth = false): Record<Id, number> {
  for (let i = first; i < first + n; i++) {
    const f = truth ? fork(s) : believed(s, i);
    if (truth) { delete f.hand; f.rng = Math.floor(hash(s.seed, s.t, i, 78) * 4294967296) | 0; }
    const from = f.reigns.length, end = f.t + 12 * 60;
    while (f.reigns.length === from && f.t < end) step(f);
    const who = f.reigns[from]?.who ?? -1;
    // Somebody who is not here yet is nobody you can put money on.
    const id = who >= 0 && who < s.people.length && alive(P(s, who)) ? who : -1;
    into[id] = (into[id] ?? 0) + 1;
  }
  return into;
}
