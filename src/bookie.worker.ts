import { battles, tally } from "./sim/odds";
import type { Id, Realm } from "./sim/types";

/** Plays the realm forward over and over, off the main thread, and reports back as it goes. */
export interface Ask { id: number; realm: Realm; what: "crown" | "war" }
export type Tell = { id: number; n: number } & ({ what: "crown"; into: Record<Id, number>; falls: number[] } | { what: "war"; into: Record<Id, Record<Id, number>> });
const TRIES = { crown: 48, war: 80 }, STEP = { crown: 4, war: 10 }, latest = { crown: 0, war: 0 };
self.onmessage = (m: MessageEvent<Ask>) => {
  const { id, realm, what } = m.data, crown: Record<Id, number> = {}, falls: number[] = [], war: Record<Id, Record<Id, number>> = {};
  latest[what] = id;
  let n = 0;
  const go = () => {
    if (latest[what] !== id || n >= TRIES[what]) return;
    if (what === "crown") tally(realm, STEP.crown, n, crown, false, falls); else battles(realm, STEP.war, n, war);
    n += STEP[what];
    if (n >= 8) self.postMessage((what === "crown" ? { id, n, what, into: crown, falls } : { id, n, what, into: war }) satisfies Tell);
    setTimeout(go);
  };
  // If a newer question is already waiting, this one is not worth starting.
  setTimeout(go);
};
