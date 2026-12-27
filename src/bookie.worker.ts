import { battles, tally } from "./sim/odds";
import type { Happening, Id, Realm } from "./sim/types";

/** Plays the realm forward over and over, off the main thread, and reports back as it goes. */
export interface Ask {
  id: number; what: "crown" | "war";
  /** Everything but the record, which is half of it and only ever gets longer. */
  realm: Omit<Realm, "log">;
  /** What has been added to the record since last time, and how long it was then. */
  news: Happening[]; from: number;
}
export type Tell = { id: number; n: number } & ({ what: "crown"; into: Record<Id, number>; falls: number[] } | { what: "war"; into: Record<Id, Record<Id, number>> });
const TRIES = { crown: 48, war: 80 }, STEP = { crown: 4, war: 10 }, latest = { crown: 0, war: 0 };
let log: Happening[] = [];
self.onmessage = (m: MessageEvent<Ask>) => {
  const { id, what, news, from } = m.data, crown: Record<Id, number> = {}, falls: number[] = [], war: Record<Id, Record<Id, number>> = {};
  latest[what] = id;
  // A question that is still being worked on keeps the record as it was when it was asked.
  log = [...log.slice(0, from), ...news];
  const realm: Realm = { ...m.data.realm, log };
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
