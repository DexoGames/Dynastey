import { adult, childrenOf, H, P, threadsOf } from "./realm";
import type { Drive, EventType, Happening, Id, Person, Realm } from "./types";

/**
 * A life in a few short sentences: where they came from, the two or three things
 * that mattered most, and where they are now. It is worked out from what has been
 * shown so far, so it never gives anything away.
 */
interface Beat { t: number; w: number; key: string; text: string }
const p$ = (p: Person) => `[p${p.id}|${p.name}]`;
const h$ = (s: Realm, h: Id) => `[h${h}|${H(s, h).name}]`;
const NTH = ["First", "Second", "Third", "Fourth", "Fifth", "Sixth", "Seventh", "Eighth", "Ninth"];

type Line = (o: { s: Realm; e: Happening; me: Person; x: Person | null; y: Person | null }) => [number, string] | null;
/** What an event meant to each person in it, by their place in the cast. */
const MEANT: Partial<Record<EventType, (Line | null)[]>> = {
  usurp: [({ x }) => x && [10, `Stole the throne from ${p$(x)}`], ({ x }) => x && [9, `Lost the throne to ${p$(x)}`]],
  deposed: [({ x }) => x && [9, `Forced off the throne by ${p$(x)}`], ({ x }) => x && [9, `Forced ${p$(x)} off the throne`]],
  abdicate: [({ x }) => x && [9, `Gave the crown to ${p$(x)}`], null],
  ambush: [({ x }) => x && [9.5, `Betrayed ${p$(x)} at supper`], null],
  unite: [({ s, e }) => [6, `Joined ${H(s, e.houses[0]).base} and ${H(s, e.houses[1]).base}`], null],
  cadet: [({ s, e, x }) => [6.4, x ? `Broke with ${p$(x)} and founded ${h$(s, e.houses[0])}` : `Founded ${h$(s, e.houses[0])}`], ({ x }) => x && [4, `Lost half the family to ${p$(x)}`]],
  newhouse: [({ s, e }) => [6, `Founded ${h$(s, e.houses[0])}`]],
  inherit: [({ s, me, e }) => (e.houses.includes(me.house) ? [3.6, `Inherited ${h$(s, me.house)}`] : null), null],
  disinherit: [null, ({ x }) => x && [7, `Disinherited by ${p$(x)}`]],
  favoured: [null, null, ({ x }) => x && [3.4, `Never ${p$(x)}'s favourite`]],
  exposed: [({ x }) => x && [5.2, `Betrayed by ${p$(x)}`], ({ y }) => y && [5.8, `Caught with ${p$(y)}`], ({ y }) => y && [5.8, `Caught with ${p$(y)}`]],
  annul: [null, ({ x }) => x && [5.4, `Put aside by ${p$(x)}`]],
  jilt: [({ x }) => x && [5, `Jilted by ${p$(x)}`], null],
  elope: [({ x }) => x && [5.4, `Eloped with ${p$(x)}`], ({ x }) => x && [5.4, `Eloped with ${p$(x)}`]],
  exile: [({ x }) => [7, x ? `Banished by ${p$(x)}` : "Banished"]],
  jail: [({ x }) => [6, x ? `Locked up by ${p$(x)}` : "Locked up"]],
  escape: [() => [5, "Escaped the tower"]],
  return: [() => [7.2, "Came back with an army"]],
  pretender: [() => [8, "Came back after years missing"]],
  madness: [() => [7, "Went mad"]],
  cloister: [({ x }) => [6, x ? `Sent to the church by ${p$(x)}` : "Gave it all up for the church"]],
  betray: [({ x }) => x && [6.2, `Abandoned ${p$(x)} in the war`]],
  oathbreak: [({ x }) => x && [5.6, `Broke an oath to ${p$(x)}`]],
  rebel: [({ x }) => x && [6, `Took up ${p$(x)}'s war`]],
  foiled: [({ x }) => x && [5.8, `Caught plotting against ${p$(x)}`]],
  survived: [({ x }) => x && [4.8, `Survived ${p$(x)}'s attempt on {his} life`]],
  maimed: [({ x }) => x && [4, `Scarred by ${p$(x)}`]],
  haunt: [({ x }) => x && [4.4, `Haunted by ${p$(x)}`]],
  confess: [({ e, x }) => x && (e.was ? [5, `Kept ${p$(x)}'s secret to the end`] : [6, `Confessed to killing ${p$(x)}`])],
  reveal: [({ e, me, x }) => (x && e.was && e.was.child !== me.id ? [4.4, `Told everyone about ${p$(x)}`] : null)],
  owned: [({ x }) => x && [5.4, `Stood up for ${p$(x)}`]],
  favourite: [null, ({ x }) => x && [4.8, `Became ${p$(x)}'s favourite`]],
  friends: [({ x }) => x && [2.2, `Found a friend in ${p$(x)}`], ({ x }) => x && [2.2, `Found a friend in ${p$(x)}`]],
  sway: [({ x }) => x && [7.4, `Ruled through ${p$(x)}`], ({ x }) => x && [6.4, `Did as ${p$(x)} said`]],
  outdone: [({ x }) => x && [4.8, `Took ${p$(x)}'s place`], ({ x }) => x && [4.8, `Lost {his} place to ${p$(x)}`]],
  defy: [({ x }) => x && [6.6, `Finally said no to ${p$(x)}`], ({ x }) => x && [6.6, `Sent away by ${p$(x)}`]],
  forge: [({ me, x, y }) => x && [6.8, y && y.id !== me.id ? `Forged a claim for ${p$(y)}` : `Forged a claim in ${p$(x)}'s name`], null, null],
  fooled: [({ x }) => x && [6, `Fooled by ${p$(x)}`], null],
  longing: [({ x }) => x && [3.2, `Loved ${p$(x)}`], null],
  choose: [({ x, y }) => x && y && [4.6, `Chose ${p$(x)} over ${p$(y)}`], ({ x }) => x && [4, `Chosen by ${p$(x)}`], ({ x }) => x && [5, `Lost ${p$(x)}`]],
  confront: [({ x }) => x && [3.4, `Stood up to ${p$(x)}`], null],
  amends: [({ x }) => x && [4.2, `Made peace with ${p$(x)}`], ({ x }) => x && [4.2, `Made peace with ${p$(x)}`]],
  mend: [({ x }) => x && [4.6, `Forgave ${p$(x)}`], ({ x }) => x && [4.2, `Was forgiven by ${p$(x)}`]],
  suspect: [({ x, y }) => x && y && [5, `Blamed ${p$(x)} for ${p$(y)}, wrongly`], ({ y }) => y && [4.6, `Blamed for ${p$(y)}'s death, wrongly`]],
  takeup: [({ x }) => x && [4.8, `Took up ${p$(x)}'s fight`], null],
  unbound: [({ x }) => x && [7, `Stopped kneeling to ${p$(x)}`], null],
  kneel: [({ x }) => x && [4.8, `Knelt to ${p$(x)}`], null],
  duke: [({ me }) => [4.4, `Became a ${me.sex === "f" ? "duchess" : "duke"}`]],
  feud: [({ s, e }) => [5.2, `Began a feud with ${h$(s, e.houses[1])}`], ({ s, e }) => [5.2, `Began a feud with ${h$(s, e.houses[0])}`]],
  peace: [({ s, e }) => [5.8, e.who.length > 1 ? `Ended the feud with ${h$(s, e.houses[1])}` : `Outlived ${h$(s, e.houses[1])}`], ({ s, e }) => [5.8, `Ended the feud with ${h$(s, e.houses[0])}`]],
  tourney: [() => [2.6, "Won a tourney"]],
  recover: [() => [2.4, "Nearly died of a fever"]],
};
const TURN: Record<Drive, [string, string]> = {
  ambition: ["Lost all ambition", "Grew ambitious"], guile: ["Stopped lying", "Learned to lie"], valour: ["Lost {his} nerve", "Lost all fear"], charm: ["Grew hard to like", "Learned to charm"],
  mercy: ["Turned cruel", "Grew gentle"], temper: ["Found peace", "Turned angry"], passion: ["Went cold", "Fell in love with life"], faith: ["Lost {his} faith", "Found God"], vigour: ["Fell ill", "Grew strong"],
};

export function biography(s: Realm, id: Id, told: Happening[], hidden: { unborn?: Set<Id>; undead?: Set<Id>; threads?: Set<Id> } = {}): string {
  const me = P(s, id), dead = me.died !== null && !hidden.undead?.has(id);
  const his = me.sex === "f" ? "her" : "his";
  const beats: Beat[] = [];
  const add = (e: Happening, w: number, key: string, text: string) => beats.push({ t: e.id, w, key, text });
  const killed: { e: Happening; v: Person }[] = [], wed: { e: Happening; x: Person }[] = [];
  let away: { text: string; e: Happening } | null = null, end = "";

  for (const e of told) {
    const at = e.who.indexOf(id);
    if (at < 0) continue;
    const other = e.who.filter((q) => q !== id), x = other.length ? P(s, other[0]) : null, y = other.length > 1 ? P(s, other[1]) : null;
    const gone = e.how && e.who.length ? P(s, e.who[0]) : null;
    if (gone && gone.died === e.t) {
      if (gone.id === id) { if (me.killer !== undefined && me.killer !== id) end = `Killed by ${p$(P(s, me.killer))}`; }
      else if (gone.killer === id) killed.push({ e, v: gone });
      continue;
    }
    if (e.type === "coronation" || e.type === "founding") {
      const how = e.causes.map((c) => s.log[c]?.type), age = Math.floor((e.t - me.born) / 12);
      add(e, 9, "crown", how.includes("warend") ? "Won the crown in a war" : age < 16 ? `Crowned at ${age}` : "Took the crown");
      continue;
    }
    if (e.type === "wedding" && at < 2) { if (x) wed.push({ e, x }); continue; }
    if (e.type === "ward" && at === 0 && x) { away = { e, text: `raised by ${p$(x)}` }; continue; }
    if (e.type === "war" && x) { add(e, at === 0 ? 6.6 : 4.6, "war", at === 0 ? `Went to war with ${p$(x)}` : `Fought a war against ${p$(x)}`); continue; }
    if (e.type === "regency" && x && me.born < x.born) { add(e, 6, "regent", `Ruled for ${p$(x)}`); continue; }
    if (e.type === "changed") {
      if (me.turned?.event !== undefined && me.turned.event <= e.id) {
        const why = s.log[me.turned.event], lost = why?.how && why.who[0] !== id ? P(s, why.who[0]) : null;
        add(e, 5.6, "turn", `${TURN[me.turned.drive][me.turned.high ? 1 : 0]}${lost ? ` after ${p$(lost)} died` : ""}`);
      }
      continue;
    }
    if (e.was?.child === id) { add(e, 8.4, "truth", `The truth came out at ${Math.floor((e.t - me.born) / 12)}`); continue; }
    const got = MEANT[e.type]?.[at]?.({ s, e, me, x, y });
    if (got) add(e, got[0], e.type, got[1]);
  }

  // Losing a parent young is the start of a good many stories.
  if (!killed.some((k) => k.v.id === me.mother || k.v.id === me.father)) for (const q of [me.mother, me.father]) {
    if (q === null || P(s, q).died === null || hidden.undead?.has(q)) continue;
    const e = told.find((z) => z.how && z.who[0] === q && z.t === P(s, q).died), age = e ? (e.t - me.born) / 12 : 99;
    if (e && age >= 1 && age < 14) { add(e, P(s, q).killer !== undefined ? 6 : 4.2, "orphan", `Lost ${his} ${P(s, q).sex === "f" ? "mother" : "father"} at ${Math.floor(age)}`); break; }
  }
  if (killed.length) {
    const near = killed.find((k) => k.v.id === me.mother || k.v.id === me.father || (k.v.mother !== null && k.v.mother === me.mother)) ?? killed.find((k) => k.v.crowned !== null) ?? killed[0];
    const rel = near.v.id === me.mother ? `${his} own mother, ` : near.v.id === me.father ? `${his} own father, ` : near.v.mother !== null && near.v.mother === me.mother ? `${his} own ${near.v.sex === "f" ? "sister" : "brother"}, ` : "";
    add(near.e, 8, "kill", `Killed ${rel}${p$(near.v)}${killed.length > 1 ? `${rel ? "," : ""} and ${killed.length - 1} ${killed.length === 2 ? "other" : "others"}` : ""}`);
  }
  if (wed.length > 1) add(wed[wed.length - 1].e, 4.6, "wed", `Married ${wed.length === 2 ? "twice" : `${wed.length} times`}`);
  else if (wed.length) add(wed[0].e, wed[0].x.crowned !== null ? 5 : 3, "wed", `Married ${p$(wed[0].x)}`);

  // ---- where they came from
  const parents = [me.father, me.mother].filter((q): q is Id => q !== null).map((q) => P(s, q)).sort((a, b) => Number(b.crowned !== null) - Number(a.crowned !== null) || Number(b.birthHouse === me.birthHouse) - Number(a.birthHouse === me.birthHouse));
  let from = "";
  if (parents.length) {
    const order = childrenOf(s, parents[0].id).filter((q) => !hidden.unborn?.has(q.id)).sort((a, b) => a.born - b.born || a.id - b.id), i = order.findIndex((q) => q.id === id);
    const rank = me.bastard || me.raised ? "Secret child" : order.length === 1 ? "Only child" : i === order.length - 1 && i > 1 && order.every((q) => adult(s, q)) ? "Youngest child" : `${NTH[i] ?? "Another"} child`;
    from = `${rank} of ${p$(parents[0])}`;
  }
  const by = me.raised?.father ?? me.raised?.mother;
  if (by !== undefined && by !== null && by !== parents[0]?.id && !away) from = `${from}, raised by ${p$(P(s, by))}`;
  if (away) from = from ? `${from}, ${away.text}` : away.text[0].toUpperCase() + away.text.slice(1);

  // ---- what mattered: the strongest few, one of each kind, in the order they happened
  const best: Beat[] = [];
  for (const b of beats.sort((a, b) => b.w - a.w || b.t - a.t)) if (best.length < 3 && !best.some((q) => q.key === b.key || q.text === b.text)) best.push(b);
  best.sort((a, b) => a.t - b.t);

  // ---- where they are now
  let now = "";
  if (!dead) {
    const seen = <T extends { id: Id }>(x: T[]) => x.filter((t) => !hidden.threads?.has(t.id));
    const plot = seen(threadsOf(s, "plot")).find((t) => t.by === id), claim = seen(threadsOf(s, "claim")).find((t) => t.by === id), ill = seen(threadsOf(s, "illness")).find((t) => t.who === id);
    const reg = seen(threadsOf(s, "regency")).find((t) => t.regent === id), oath = seen(threadsOf(s, "betrothal")).find((t) => t.a === id || t.b === id), aff = seen(threadsOf(s, "affair")).find((t) => t.a === id || t.b === id);
    now = plot ? `Now plotting to kill ${p$(P(s, plot.victim))}` : claim ? `Now after ${p$(P(s, claim.against))}'s crown` : me.standing === "jail" ? "Now in the tower" : me.standing === "exile" ? "Now in exile" : me.standing === "away" ? "Now living quietly in the country" : ill ? "Now very ill"
      : reg ? `Now ruling for ${p$(P(s, reg.child))}` : aff ? `Now in love with ${p$(P(s, aff.a === id ? aff.b : aff.a))}, in secret` : oath ? `Promised to ${p$(P(s, oath.a === id ? oath.b : oath.a))}` : "";
    if (me.standing === "jail") drop(best, "jail"); else if (me.standing === "exile" && now === "Now in exile") drop(best, "exile");
    if (reg && now.startsWith("Now ruling")) { const i = best.findIndex((q) => q.key === "regent" && q.text.includes(p$(P(s, reg.child)))); if (i >= 0) best.splice(i, 1); }
  }
  return [from, ...best.map((b) => b.text), dead ? end : now].filter(Boolean).map((x) => `${x}.`).join(" ").replace(/\{his\}/g, his);
}
/** The closing line already says it, unless who did it is worth keeping. */
function drop(b: Beat[], key: string) { const i = b.findIndex((q) => q.key === key && !q.text.includes("[p")); if (i >= 0) b.splice(i, 1); }

/** Who or what made them like this: a parent's blood, somebody's example, or one bad day. */
export function madeBy(s: Realm, p: Person, drive: Drive, high: boolean): { who: Id; how: "blood" | "taught" } | { event: Id; how: "life" } | null {
  if (p.turned && p.turned.drive === drive && p.turned.high === high) return { event: p.turned.event, how: "life" };
  const side = (v: number) => (high ? v - 0.5 : 0.5 - v);
  const t = [...p.taught].filter((x) => x.drive === drive && x.v > 0 === high && side(P(s, x.by).drives[drive]) > 0.1).sort((a, b) => Math.abs(b.v) - Math.abs(a.v))[0];
  if (t && Math.abs(t.v) > 0.065) return { who: t.by, how: "taught" };
  const b = [p.father, p.mother].filter((q): q is Id => q !== null).sort((x, y) => side(P(s, y).nature[drive]) - side(P(s, x).nature[drive]))[0];
  if (b !== undefined && side(P(s, b).nature[drive]) > 0.17 && side(p.nature[drive]) > 0.12) return { who: b, how: "blood" };
  return null;
}
