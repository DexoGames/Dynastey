import { adult, H, livingHouses, P, threadsOf } from "./realm";
import { clamp } from "./rng";
import type { EventType, Happening, Id, Person, Realm } from "./types";

/**
 * Who people think ought to be in charge. A family earns it a year at a time
 * and spends it by behaving badly, and one that is thrown out keeps what is
 * left for a couple of generations. An old name with nothing else is still a
 * reason. Alongside it, how tired everybody is of fighting.
 */
export const rightOf = (s: Realm, h: Id) => H(s, h).right;
/** How much better the one house's case sounds than the other's, -1..1. */
export const outranks = (s: Realm, a: Id, b: Id) => rightOf(s, a) - rightOf(s, b);

/** What the court makes of a monarch who does this: as the one doing it, or the one it is done to. */
const DOES: Partial<Record<EventType, number>> = {
  default: -0.05, oathbreak: -0.08, madness: -0.07, ambush: -0.2, usurp: -0.14, annul: -0.03, raid: -0.02, disinherit: -0.03, survived: 0.02,
  battle: 0.015, warend: 0.05, pardon: 0.03, repaid: 0.02, reward: 0.015, grant: 0.01, law: -0.03, abdicate: 0.03, amends: 0.04, mend: 0.03, confess: -0.12, revolt: -0.02, oath: 0.03,
};
const DONE_TO: Partial<Record<EventType, number>> = { battle: -0.015, execute: -0.015, reveal: -0.1, rumour: -0.02, kneel: 0.06, secede: -0.05, unbound: -0.03, survived: 0.02, exposed: -0.03, slighted: -0.03 };
const TIRING: Partial<Record<EventType, number>> = { war: 0.05, battle: 0.07, raid: 0.015, revolt: 0.01, plague: 0.12 };

export function esteem(s: Realm, e: Happening) {
  s.weary = clamp(s.weary + (TIRING[e.type] ?? 0));
  if (e.type === "plague" && s.monarch !== null) move(s, P(s, s.monarch), -0.05);
  if (e.secret || e.quiet) return;
  const [a, b] = e.who.map((id) => P(s, id));
  // Whoever steps down has already stopped wearing it.
  if (a && (a.id === s.monarch || e.type === "abdicate")) move(s, a, DOES[e.type] ?? 0);
  else if (b && b.id === s.monarch) move(s, b, DONE_TO[e.type] ?? 0);
  // An heir in the cradle settles a good many arguments.
  if (e.type === "birth" && s.monarch !== null && e.heat >= 5) move(s, P(s, s.monarch), 0.03);
}
const move = (s: Realm, p: Person, v: number) => { const h = H(s, p.house); h.right = clamp(h.right + v * (v > 0 ? 1.2 - h.right : 1)); };

export function tickRight(s: Realm) {
  s.weary *= 0.994;
  if (s.t % 12) return;
  const king = s.monarch !== null ? P(s, s.monarch) : null, war = threadsOf(s, "war").length > 0;
  for (const h of livingHouses(s)) {
    if (king && h.id === king.house) h.right = clamp(h.right + (1 - h.right) * (war ? 0.004 : 0.016) * (adult(s, king) ? 0.6 + king.honour * 0.5 + king.drives.charm * 0.3 : 0.5));
    else h.right *= 0.987;
  }
}
