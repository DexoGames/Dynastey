import { ageOf, alive, emit, headOf, living, livingHouses, P, spouseOf, threadCast } from "./realm";
import { lineOfSuccession } from "./succession";
import { say } from "./acts";
import { heirOf } from "./houses";
import type { Id, Person, Realm } from "./types";

/**
 * Who the story is about. Nobody is removed for being dull: they go home to the
 * country, live out their lives unseen, and are sent for if the crown or their
 * house ever comes down to them.
 */
export function importance(s: Realm, line = lineOfSuccession(s)): Map<Id, number> {
  const out = new Map<Id, number>();
  const up = (id: Id | null | undefined, v: number) => { if (id !== null && id !== undefined && v > (out.get(id) ?? 0)) out.set(id, v); };
  const near = (p: Person | null, v: number, kin: number) => {
    if (!p) return;
    up(p.id, v);
    up(spouseOf(s, p)?.id, kin + 0.1);
    for (const c of s.people) if (alive(c) && (c.father === p.id || c.mother === p.id)) up(c.id, kin);
  };
  for (const p of living(s)) up(p.id, Math.min(1, p.fame / 6.5) + (p.standing === "jail" || p.standing === "exile" || p.ward !== null || p.former ? 0.35 : 0));
  line.forEach((id, i) => up(id, i < 4 ? 0.9 - i * 0.1 : 0.3));
  // A lord, whoever they married, and whoever comes next. The other children find something to do in the country.
  for (const h of livingHouses(s)) { near(headOf(s, h.id), 0.75, 0.34); up(spouseOf(s, headOf(s, h.id) ?? { union: null } as Person)?.id, 0.5); up(heirOf(s, h.id)?.id, 0.6); }
  if (s.monarch !== null) near(P(s, s.monarch), 1, 0.7);
  for (const t of s.threads) for (const id of threadCast(t)) up(id, t.kind === "pregnancy" ? 0 : 0.7);
  for (const x of s.secrets) if (x.open) up(x.subject, 0.45);
  return out;
}
/** Below this, nobody would notice if they were not there. */
export const MINOR = 0.4;

export function tickCourt(s: Realm) {
  const away = living(s).filter((p) => p.standing === "away"), yearly = s.t % 12 === 0;
  if (!away.length && !yearly) return;
  const line = lineOfSuccession(s), heads = new Set(livingHouses(s).map((h) => headOf(s, h.id)?.id));
  for (const p of away) {
    if (!heads.has(p.id) && line.indexOf(p.id) !== 0 && line.indexOf(p.id) !== 1) continue;
    for (const q of family(s, p)) if (q.standing === "away") q.standing = "free";
    p.fame = Math.max(p.fame, 2);
    emit(s, "homecoming", { who: [p], houses: [p.house], heat: 2.4, text: heads.has(p.id) ? say(s, ["{0} comes back to court to lead {h0}.", "{h0} sends for {0}, who had almost got used to sheep."]) : say(s, ["{0} is suddenly close to the throne, and comes back to court.", "{0} is sent for. Somebody checked the family tree."]) });
  }
  if (!yearly) return;
  const v = importance(s, line), dull = (p: Person) => (v.get(p.id) ?? 0) < MINOR;
  for (const p of living(s)) {
    if (p.standing !== "free" || ageOf(s, p) < 20 || !dull(p)) continue;
    const us = family(s, p);
    // Whole households leave together or not at all.
    if (us.every((q) => q.standing === "free" && dull(q))) for (const q of us) q.standing = "away";
  }
}
/** Bring somebody back from the country, with whoever lives with them. The best remembered come first. */
export function summon(s: Realm, fits: (p: Person) => boolean): Person | null {
  // The ones with a history nobody has told them about tend to turn up.
  const past = (q: Person) => (s.secrets.some((x) => x.open && x.subject === q.id) ? 3 : 0);
  const p = living(s).filter((q) => q.standing === "away" && ageOf(s, q) >= 18 && ageOf(s, q) < 55 && fits(q)).sort((a, b) => b.fame + past(b) - a.fame - past(a) || a.id - b.id)[0];
  if (!p) return null;
  for (const q of family(s, p)) if (q.standing === "away") q.standing = "free";
  p.fame = Math.max(p.fame, 2);
  return p;
}
const family = (s: Realm, p: Person): Person[] => {
  const sp = spouseOf(s, p);
  return [p, ...(sp ? [sp] : []), ...living(s).filter((c) => ageOf(s, c) < 18 && [c.father, c.mother].some((q) => q === p.id || (sp !== null && q === sp.id)))];
};
/** Everybody who can be met at court. */
export const present = (s: Realm) => living(s).filter((p) => p.standing !== "away");
