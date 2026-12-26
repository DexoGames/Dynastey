import { addHouse, addPerson, adult, emit, freshGenes, headOf, living, livingHouses, threadsOf } from "./realm";
import { range, rnd } from "./rng";
import { crown, say } from "./acts";
import { direct, tickProphecy } from "./director";
import { sift } from "./sifter";
import { tickLife, tickThreads } from "./life";
import { tickWar } from "./war";
import { tickVows, tickWards } from "./vows";
import { present, summon, tickCourt } from "./relevance";
import { endParley } from "./intrigue";
import { comeOfAge, feel, upbringing } from "./nature";
import { might, settleIn, survey, tickLand } from "./land";
import { realmName } from "./names";
import { appraise, tickAims } from "./aims";
import { esteem, tickRight } from "./right";
import { lineOfSuccession } from "./succession";
import { tickSway } from "./sway";
import { tickHand } from "./meddle";
import { dub, tally, tickLords } from "./lords";
import { keepBooks } from "./houses";
import { upstart } from "./storylets";
import type { Happening, Realm } from "./types";

export function createRealm(seed: number): Realm {
  const s: Realm = {
    seed, rng: seed | 0, t: 0, name: "", startYear: 1000, nextId: 1, people: [], regions: [], capital: 0, houses: [], unions: [], bonds: [], secrets: [], threads: [], vows: [], aims: [], weary: 0, feast: null, owed: null,
    log: [], reigns: [], heard: 0, sagas: [], pulse: [], rel: {}, wrongs: {}, monarch: null, law: "eldest", chosenHeir: null,
    director: { tension: 2, phase: "calm", phaseStart: 0, until: 14, used: {}, tired: {}, picks: [] }, lastPlague: -100, said: {},
  };
  s.name = realmName(seed);
  rnd(s); // names used to be drawn here, and every seed since depends on it
  s.startYear = 900 + Math.floor(range(s, 0, 30)) * 10;
  s.law = range(s, 0, 1) < 0.55 ? "sons" : "eldest";

  survey(s);
  const royal = addHouse(s, { power: 62 });
  const like = freshGenes(s);
  const king = addPerson(s, { house: royal.id, age: range(s, 43, 50), like });
  const other = addHouse(s, { power: 48 });
  const consort = addPerson(s, { house: other.id, sex: king.sex === "m" ? "f" : "m", age: range(s, 40, 43) });
  const brother = addPerson(s, { house: other.id, age: range(s, 34, 45), like: consort.genes });
  s.unions.push({ id: 0, a: king.id, b: consort.id, start: -12 * 22, end: null, love: range(s, 0.2, 0.8), event: null });
  king.union = consort.union = 0;
  const [mother, father] = king.sex === "f" ? [king.id, consort.id] : [consort.id, king.id];
  for (const age of [range(s, 20, 22), range(s, 18, 19.5), range(s, 9, 14)]) addPerson(s, { house: royal.id, mother, father, age });
  addPerson(s, { house: royal.id, age: range(s, 32, 41), like });
  addPerson(s, { house: other.id, age: range(s, 18, 24), like: brother.genes });
  const { h: third } = upstart(s, true), { h: fourth } = upstart(s, true);
  settleIn(s, [[royal.id, 4], [other.id, 3], [third.id, 3], [fourth.id, 2]]);
  for (const h of s.houses) h.head = headOf(s, h.id)?.id ?? null;
  royal.head = king.id;
  other.head = consort.id;
  royal.right = range(s, 0.5, 0.72);
  for (const h of s.houses) dub(s, h.id);
  crown(s, king, "founding", []);
  king.crowned = 0;
  for (const p of s.people.slice(0, 5)) p.fame = 2.5;
  emit(s, "founding", { who: [king], houses: [royal.id], heat: 5, title: s.name, text: `{0} of {h0} rules ${s.name}.` });
  s.heard = s.log.length;
  keepBooks(s);
  return s;
}

/** Advance one month. Returns only what happened during it. */
export function step(s: Realm): Happening[] {
  const from = s.log.length;
  // Anything done from outside since last month has not sunk in yet.
  const since = Math.min(s.heard, from);
  s.t++;
  tickLife(s);
  tickThreads(s);
  tickVows(s);
  tickWards(s);
  endParley(s);
  tickCourt(s);
  tickLand(s);
  tickLords(s);
  tickRight(s);
  tickSway(s);
  for (const w of threadsOf(s, "war")) if (s.threads.includes(w)) tickWar(s, w);
  // A realm needs people in it, and somebody on the chair.
  if (s.t % 6 === 0 && (livingHouses(s).length < 3 || present(s).length < 9)) {
    const p = livingHouses(s).length < 3 ? null : summon(s, () => true);
    if (p) emit(s, "homecoming", { who: [p], houses: [p.house], heat: 2.4, text: say(s, ["{0} of {h0} is bored of the country, and comes back to court.", "{0} comes back to court after years away."]) });
    else upstart(s);
  }
  if (s.monarch === null && !threadsOf(s, "war").length) {
    const p = living(s).filter((q) => adult(s, q) && q.standing !== "cloister").sort((a, b) => b.drives.ambition - a.drives.ambition)[0];
    if (p) crown(s, p, "elected", []);
  }
  direct(s);
  tickHand(s, from);
  for (const e of s.log.slice(since)) { feel(s, e); esteem(s, e); appraise(s, e); tally(s, e); }
  tickAims(s, lineOfSuccession(s));
  upbringing(s);
  comeOfAge(s);
  tickProphecy(s, from);
  sift(s, since);
  s.heard = s.log.length;
  keepBooks(s);
  // Bonds fade, except the ones worth keeping.
  if (s.t % 12 === 0) {
    s.pulse.push(s.director.tension);
    s.bonds = s.bonds.filter((b) => {
      b.str *= b.kind === "grudge" ? 0.985 : 0.97;
      return b.str > 0.1 && s.people[b.a].died === null && s.people[b.b].died === null;
    });
    for (const h of s.houses) if (h.fallen === null) h.power = Math.max(3, h.power + (might(s, h.id) - h.power) * 0.16 + range(s, -2, 2));
  }
  return s.log.slice(from);
}

/** A copy that can go its own way. What has already happened is never written to again, so the record itself is shared: it is half of everything. */
export function fork(s: Realm): Realm {
  const { log, ...rest } = s;
  return { ...structuredClone(rest), log: log.slice() };
}
