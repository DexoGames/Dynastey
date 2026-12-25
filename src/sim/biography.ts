import { adult, childrenOf, closeKin, H, P, threadsOf, titled } from "./realm";
import type { DeathHow, Drive, EventType, Happening, Id, Person, Realm } from "./types";

/**
 * A life in a few short sentences: where they came from, the things that mattered
 * most, who they could never let go of, and how it ended or where they are now. It is worked out from what has been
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
  // When a house runs out and its land passes to the next of kin's own, what they came into is the house that ended.
  inherit: [({ s, me, e }) => { const [to, from] = e.houses; return e.houses.includes(me.house) ? [3.6, `Inherited ${h$(s, from !== undefined && H(s, from).joined === to && H(s, from).fallen === e.t ? from : me.house)}`] : null; }, null],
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
  confess: [({ e, x }) => x && (e.who.length > 2 ? [5, `Kept ${p$(x)}'s secret to the end`] : [6, `Confessed to killing ${p$(x)}`])],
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
  affair: [({ x }) => x && [4.7, `Loved ${p$(x)} in secret`], ({ x }) => x && [4.7, `Loved ${p$(x)} in secret`]],
  tourney: [() => [2.6, "Won a tourney"]],
  recover: [() => [2.4, "Nearly died of a fever"]],
};
const TURN: Record<Drive, [string, string]> = {
  ambition: ["Lost all ambition", "Grew ambitious"], guile: ["Stopped lying", "Learned to lie"], valour: ["Lost {his} nerve", "Lost all fear"], charm: ["Grew hard to like", "Learned to charm"],
  mercy: ["Turned cruel", "Grew gentle"], temper: ["Found peace", "Turned angry"], passion: ["Went cold", "Fell in love with life"], faith: ["Lost {his} faith", "Found God"], vigour: ["Fell ill", "Grew strong"],
};

/** How it ended, when somebody did it and when nobody did. */
const ENDED: Partial<Record<DeathHow, [string, string]>> = {
  axe: ["Executed by", "Executed"], battle: ["Killed in battle by", "Killed in battle"], duel: ["Killed in a duel by", "Killed in a duel"], tourney: ["Killed at a tourney by", "Killed at a tourney"], poison: ["Poisoned by", "Poisoned"],
  age: ["Killed by", "Died of old age"], illness: ["Killed by", "Died of a fever"], plague: ["Killed by", "Died of the plague"], childbirth: ["Killed by", "Died in childbirth"], hunt: ["Shot on a hunt by", "Killed on a hunt"],
  fall: ["Pushed to {his} death by", "Fell to {his} death"], drown: ["Drowned by", "Drowned"], vanished: ["Killed by", "Vanished"], pie: ["Killed by", "Killed by a pie"], goose: ["Killed by", "Killed by a goose"], bath: ["Killed by", "Died in the bath"],
};
const AGAINST = new Set<EventType>(["insult", "plot", "foiled", "survived", "duel", "battle", "exile", "jail", "reveal", "betray", "exposed", "rebel", "blackmail", "ambush", "challenge", "deposed", "oathbreak", "rumour", "slighted", "confront", "suspect", "squabble", "war", "claim", "cadet"]);
const MOST = 6;

/** Who began a war. The one being marched on is listed first, but is not the first one mentioned. */
export const starters = (e: Happening): Id[] => {
  if (e.title?.endsWith("one crown")) return e.who;
  const first = e.text.match(/\[p(\d+)\|/);
  return first ? [Number(first[1])] : [];
};

/** What a named story was about, for one of the people in it. The name alone says too little. */
function told(s: Realm, e: Happening, at: number): string | null {
  const title = e.title ?? "", [a, b, c, d] = e.who.map((q) => p$(P(s, q))), n = Number(e.text.match(/(\d+) years/)?.[1] ?? title.match(/^(\d+) years/)?.[1] ?? 0);
  if (/ (and|against) /.test(title)) return at < 2 && e.who.length === 2 ? `Never forgave ${at ? a : b}` : null;
  if (title === "Enough") return `Made peace with ${at ? a : b}`;
  if (title === "Across the feud") return `Married ${at ? a : b} across a feud`;
  if (title.startsWith("The wrong ")) return at === 0 ? `Killed ${b} for a murder ${d} did` : at === 1 ? `Killed for a murder ${d} did` : null;
  if (at !== 0) return null;
  if (title === "Blood for blood") return n > 1 ? `Avenged ${b}, ${n} years later` : `Avenged ${b}`;
  if (title === "A long memory") return `Went after ${b} to avenge ${c}`;
  if (title.endsWith(" a secret")) return `Secret child of ${b}, for ${n} years`;
  if (title.endsWith(", uncrowned")) return `Ruled through ${b} for ${n} years`;
  const wed = title.match(/^The (\w+) marriages/);
  return wed ? `Married ${wed[1]} times` : null;
}

/** One thing somebody did or had done to them, in a few words. */
export function deed(s: Realm, e: Happening, id: Id): string | null {
  const at = e.who.indexOf(id), me = P(s, id), other = e.who.filter((q) => q !== id).map((q) => P(s, q)), [x = null, y = null] = other;
  if (e.how) return P(s, e.who[0]).killer === id && e.who[0] !== id ? `Killed ${p$(P(s, e.who[0]))}` : null;
  if (e.type === "coronation" && at !== 0) { const c = P(s, e.who[0]); return c.father === id || c.mother === id ? `${me.sex === "f" ? "Mother" : "Father"} of ${p$(c)}` : null; }
  if (at < 0) return null;
  if (e.type === "saga") return told(s, e, at);
  if (e.type === "birth" || e.type === "lovechild") {
    const royal = [me.mother, me.father].map((q) => (q === null ? null : P(s, q))).find((q) => q && q.crowned !== null);
    return at === 0 && royal && (me.bastard || me.raised) ? `Secret child of ${p$(royal)}` : null;
  }
  if (e.type === "war") return x && `Went to war with ${p$(x)}`;
  if (e.type === "warend") return at === 0 && x ? `Won a war against ${p$(x)}` : null;
  if (e.type === "claim" && at === 2 || e.type === "backing" && at === 0) return x && x.crowned !== null && x.crowned >= e.t ? `Helped ${p$(x)} to the crown` : null;
  if (e.type === "regency") return x && me.born < x.born ? `Ruled for ${p$(x)}` : null;
  return MEANT[e.type]?.[at]?.({ s, e, me, x, y })?.[1].replace("{his}", me.sex === "f" ? "her" : "his") ?? null;
}

export function biography(s: Realm, id: Id, told: Happening[], hidden: { unborn?: Set<Id>; undead?: Set<Id>; threads?: Set<Id>; title?: (p: Person) => string } = {}): string {
  const me = P(s, id), dead = me.died !== null && !hidden.undead?.has(id);
  const his = me.sex === "f" ? "her" : "his";
  const beats: Beat[] = [];
  const add = (e: Happening, w: number, key: string, text: string) => beats.push({ t: e.id, w, key, text });
  const killed: { e: Happening; v: Person }[] = [], wed: { e: Happening; x: Person }[] = [];
  const foes = new Map<Id, Happening[]>();
  let away: { text: string; e: Happening } | null = null, end = "", after = "";

  for (const e of told) {
    const at = e.who.indexOf(id);
    if (at < 0) continue;
    const other = e.who.filter((q) => q !== id), x = other.length ? P(s, other[0]) : null, y = other.length > 1 ? P(s, other[1]) : null;
    const gone = e.how && e.who.length ? P(s, e.who[0]) : null;
    if (gone && gone.died === e.t) {
      if (gone.id === id) { const how = ENDED[e.how!] ?? ["Killed by", "Died"]; end = `${me.killer !== undefined && me.killer !== id ? `${how[0]} ${p$(P(s, me.killer))}` : how[1]} at ${Math.floor((e.t - me.born) / 12)}`; }
      else if (gone.killer === id) killed.push({ e, v: gone });
      continue;
    }
    if (at < 2 && x && AGAINST.has(e.type) && e.who.indexOf(x.id) < 2) foes.set(x.id, [...(foes.get(x.id) ?? []), e]);
    if (e.type === "coronation" || e.type === "founding") {
      const how = e.causes.map((c) => s.log[c]?.type), age = Math.floor((e.t - me.born) / 12);
      const name = e.houses.length > 1 ? `, and the name ${h$(s, e.houses[0])}` : "";
      add(e, 9, "crown", how.includes("warend") ? "Won the crown in a war" : age < 16 ? `${name ? "Given the crown" : "Crowned"} at ${age}${name}` : `Took the crown${name}`);
      continue;
    }
    if (e.type === "wedding" && at < 2) { if (x) wed.push({ e, x }); continue; }
    if (e.type === "ward" && at === 0 && x) { away = { e, text: `raised by ${p$(x)}` }; continue; }
    if (e.type === "war" && x) { const began = starters(e).includes(id); add(e, began ? 6.6 : 4.6, "war", began ? `Went to war with ${p$(x)}` : `Fought a war against ${p$(x)}`); continue; }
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

  // Somebody they never got away from.
  const foe = [...foes].map(([q, es]) => ({ q: P(s, q), es, years: Math.floor((es[es.length - 1].t - es[0].t) / 12) })).filter((f) => f.es.length > 3 && f.years > 4).sort((a, b) => b.es.length - a.es.length || a.q.id - b.q.id)[0];
  if (foe) add(foe.es[foe.es.length - 1], 7.1, "foe", `Fought ${p$(foe.q)} for ${foe.years} years`);

  // ---- what they left behind
  if (dead) {
    const mine = s.reigns.filter((q) => q.who === id && q.end !== null), last = mine[mine.length - 1], then = last && s.reigns[s.reigns.indexOf(last) + 1];
    if (then && then.who !== id && last.end === me.died && told.some((e) => e.type === "coronation" && e.t === then.start && e.who[0] === then.who)) {
      const q = P(s, then.who), mineToo = q.father === id || q.mother === id;
      after = `${mineToo ? `${me.sex === "f" ? "Her" : "His"} ${q.sex === "f" ? "daughter" : "son"} ${p$(q)}` : p$(q)} took the crown next`;
    }
    const k = me.killer !== undefined && me.killer !== id ? P(s, me.killer) : null, done = k && k.killer !== undefined && k.killer !== k.id ? told.find((e) => e.how && e.who[0] === k.id && e.t === k.died) : undefined;
    if (k && done && !hidden.undead?.has(k.id) && (closeKin(s, P(s, k.killer!), me) || done.causes.some((c) => s.log[c].who.includes(id)))) after = `Avenged by ${p$(P(s, k.killer!))}${after ? `. ${after}` : ""}`;
  }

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
  for (const b of beats.sort((a, b) => b.w - a.w || b.t - a.t)) if (best.length < MOST && (best.length < 3 || b.w >= 4) && !best.some((q) => q.key === b.key || q.text === b.text)) best.push(b);
  // Ruling for a child and ruling through them is the same job.
  const puppet = best.find((q) => q.key === "sway" && q.text.startsWith("Ruled through")), ward = best.find((q) => q.key === "regent");
  if (puppet && ward && puppet.text.slice(14) === ward.text.slice(10)) best.splice(best.indexOf(ward), 1);
  // Saying who the enemy was twice in a row says it once too often.
  if (foe && best.some((q) => q.key === "war" && q.text.includes(p$(foe.q)))) drop(best, "war", true);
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
    if (aff && now.startsWith("Now in love")) { const i = best.findIndex((q) => q.key === "affair"); if (i >= 0) best.splice(i, 1); }
    if (reg && now.startsWith("Now ruling")) { const i = best.findIndex((q) => q.key === "regent" && q.text.includes(p$(P(s, reg.child)))); if (i >= 0) best.splice(i, 1); }
  }
  // An age here and there, where a good few years have gone by.
  let seen = 0;
  const lines = best.map((b, i) => {
    const age = Math.floor((s.log[b.t].t - me.born) / 12), say = age >= 5 && (i === 0 || age - seen >= 6) && !/\bat \d|for \d+ years|^Never|twice|times/.test(b.text);
    if (say || / at \d/.test(b.text)) seen = age;
    return say ? `At ${age}, ${low(b.text)}` : b.text;
  });
  // Where one thing really did lead to the next, say so.
  const joined: string[] = [];
  best.forEach((b, i) => {
    const last = joined.length - 1, text = lines[i];
    if (i === 0 || text !== b.text || joined[last].includes(", then ") || joined[last].length + text.length > 150 || !ledTo(s, best[i - 1].t, b.t)) return void joined.push(text);
    const name = text.match(/ (\[p(\d+)\|[^\]]+\])$/), them = name && joined[last].includes(name[1]) ? (P(s, +name[2]).sex === "f" ? "her" : "him") : null;
    joined[last] += `, then ${low(them ? text.slice(0, -name![1].length) + them : text)}`;
  });
  return titled(s, [from, ...joined, dead ? end : now, dead ? after : ""].filter(Boolean).map((x) => `${x}.`).join(" ").replace(/\{his\}/g, his), hidden.title);
}
const low = (t: string) => t[0].toLowerCase() + t.slice(1);
const ledTo = (s: Realm, a: Id, b: Id, depth = 5): boolean => depth > 0 && b > a && s.log[b].causes.some((c) => c === a || ledTo(s, a, c, depth - 1));
/** The closing line already says it, unless who did it is worth keeping. */
function drop(b: Beat[], key: string, any = false) { const i = b.findIndex((q) => q.key === key && (any || !q.text.includes("[p"))); if (i >= 0) b.splice(i, 1); }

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
