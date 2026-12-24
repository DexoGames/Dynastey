import { tally } from "./sim/odds";
import type { Id, Realm } from "./sim/types";

/** Plays the realm forward over and over, off the main thread, and reports back as it goes. */
export interface Ask { id: number; realm: Realm }
export interface Tell { id: number; into: Record<Id, number>; n: number }
const TRIES = 40, STEP = 4;
let latest = 0;
self.onmessage = (m: MessageEvent<Ask>) => {
  const { id, realm } = m.data, into: Record<Id, number> = {};
  latest = id;
  let n = 0;
  const go = () => {
    if (latest !== id || n >= TRIES) return;
    tally(realm, STEP, n, into);
    n += STEP;
    if (n >= 8) self.postMessage({ id, into, n } satisfies Tell);
    setTimeout(go);
  };
  // If a newer question is already waiting, this one is not worth starting.
  setTimeout(go);
};
