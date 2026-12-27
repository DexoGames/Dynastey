import { chance, clamp, pick, range, rnd } from "./rng";
import { born, fresh, waysFor } from "./nature";
import { houseName, personName, roman, TONGUE_COUNT } from "./names";
import { freshArms } from "./shields";
import type {
  Bond, Drive, EventType, Genes, Happening, House, Id, Person, Realm, Sex, Thread, ThreadKind, ThreadOf, Union,
} from "./types";

export const DRIVES: Drive[] = ["ambition", "guile", "valour", "charm", "mercy", "temper", "passion", "faith", "vigour"];
/** Mild and strong words for each end of a trait. */
const TRAITS: Record<Drive, [string, string, string, string]> = {
  ambition: ["Idle", "Content", "Ambitious", "Power-hungry"], guile: ["Naive", "Honest", "Cunning", "Scheming"], valour: ["Cowardly", "Timid", "Brave", "Fearless"],
  charm: ["Unbearable", "Awkward", "Charming", "Magnetic"], mercy: ["Heartless", "Harsh", "Kind", "Saintly"], temper: ["Serene", "Patient", "Short-tempered", "Violent"],
  passion: ["Icy", "Reserved", "Romantic", "Lovesick"], faith: ["Godless", "Doubting", "Pious", "Devout"], vigour: ["Frail", "Sickly", "Hardy", "Tireless"],
};

// ---- lookups -------------------------------------------------------------

export const P = (s: Realm, id: Id) => s.people[id];
export const H = (s: Realm, id: Id) => s.houses[id];
export const alive = (p: Person) => p.died === null;
export const ageOf = (s: Realm, p: Person) => ((p.died ?? s.t) - p.born) / 12;
export const adult = (s: Realm, p: Person) => ageOf(s, p) >= 18;
export const unionOf = (s: Realm, p: Person): Union | null => {
  const u = p.union === null ? null : s.unions[p.union];
  return u && u.end === null ? u : null;
};
export const spouseOf = (s: Realm, p: Person): Person | null => {
  const u = unionOf(s, p);
  return u ? P(s, u.a === p.id ? u.b : u.a) : null;
};
/** Everybody's children, looked up all the time and changed hardly ever. Kept beside the realm rather than in it, and never saved. */
interface Broods { upTo: number; alive: Person[] | null; near: Set<Id>[]; kids: Person[][]; sorted: Partial<Record<Realm["law"], Person[][]>> }
const NONE: Person[] = [], broods = new WeakMap<Realm, Broods>();
function broodsOf(s: Realm): Broods {
  let b = broods.get(s);
  if (!b) broods.set(s, (b = { upTo: 0, alive: null, near: [], kids: [], sorted: {} }));
  for (; b.upTo < s.people.length; b.upTo++) {
    b.alive = null;
    const p = s.people[b.upTo];
    if (p) for (const q of p.father === p.mother ? [p.father] : [p.father, p.mother]) if (q !== null) { (b.kids[q] ??= []).push(p); for (const x of Object.values(b.sorted)) delete x[q]; }
  }
  return b;
}
/** Somebody has died, or turns out not to have. */
export const counted = (s: Realm) => { const b = broods.get(s); if (b) b.alive = null; };
/** Not to be changed by whoever asks. */
export const theLiving = (s: Realm): readonly Person[] => { const b = broodsOf(s); return (b.alive ??= s.people.filter(alive)); };
export const living = (s: Realm): Person[] => theLiving(s).slice();
/** Somebody turns out to have had other parents all along. */
export const reparented = (s: Realm) => { broods.delete(s); };
export const childrenOf = (s: Realm, id: Id): Person[] => broodsOf(s).kids[id]?.slice() ?? [];
/** The same, in the order they would inherit. Not to be changed by whoever asks. */
export function ordered(s: Realm, id: Id): readonly Person[] {
  const b = broodsOf(s), sorted = (b.sorted[s.law] ??= []), known = sorted[id] ?? (b.kids[id] ? undefined : NONE);
  if (known) return known;
  const kids = b.kids[id].slice().sort((a, b) => a.born - b.born);
  if (s.law === "sons") kids.sort((a, b) => (a.sex === b.sex ? a.born - b.born : a.sex === "m" ? -1 : 1));
  if (s.law === "youngest") kids.reverse();
  return (sorted[id] = kids);
}
export const membersOf = (s: Realm, h: Id) => theLiving(s).filter((p) => p.house === h);
export const headOf = (s: Realm, h: Id): Person | null => {
  const king = s.monarch !== null ? s.people[s.monarch] : null;
  if (king && king.house === h) return king;
  const known = s.houses[h].head !== null ? s.people[s.houses[h].head!] : null;
  if (known && alive(known) && known.house === h && known.standing !== "cloister") return known;
  const m = membersOf(s, h).filter((p) => p.standing !== "cloister");
  return m.sort((a, b) => a.born - b.born)[0] ?? null;
};
export const livingHouses = (s: Realm) => s.houses.filter((h) => h.fallen === null);
export const threadsOf = <K extends ThreadKind>(s: Realm, k: K) => s.threads.filter((t) => t.kind === k) as ThreadOf<K>[];
export const yearOf = (s: Realm, t = s.t) => s.startYear + Math.floor(t / 12);
export const traitsOf = (p: Person, n = 3, least = 0.17): { drive: Drive; high: boolean; label: string }[] =>
  DRIVES.map((d) => ({ d, x: p.drives[d] - 0.5 }))
    .filter(({ x }) => Math.abs(x) > least)
    .sort((a, b) => Math.abs(b.x) - Math.abs(a.x))
    .slice(0, n)
    .map(({ d, x }) => ({ drive: d, high: x > 0, label: TRAITS[d][x < -0.34 ? 0 : x < 0 ? 1 : x < 0.34 ? 2 : 3] }));

export const styled = (p: Person) => (p.rank === "duke" ? (p.sex === "f" ? "Duchess" : "Duke") : p.sex === "f" ? "Lady" : "Lord");
/** What everybody calls them. Losing the crown loses the title, until they are dead and it does no harm. */
export function called(p: Person): string {
  if (!p.rival && (p.crowned === null || p.former && p.died === null)) return p.rank ? `${styled(p)} ${p.name}` : p.name;
  const n = p.regnal > 1 ? ` ${roman(p.regnal)}` : "";
  return `${p.sex === "f" ? "Queen" : "King"} ${p.name}${n}`;
}

/** The same, for prose already written: every name in it brought up to date. */
export const titled = (s: Realm, text: string, title: (p: Person) => string = called) => text.replace(/\[p(\d+)\|[^\]]+\]/g, (_, id) => `[p${id}|${title(P(s, +id))}]`);
/** Somebody's name with whatever they are called now, as a link. For prose that has no slot for them. */
export const ref = (p: Person) => `[p${p.id}|${called(p)}]`;

// ---- kinship -------------------------------------------------------------

export function ancestors(s: Realm, id: Id, depth: number, out = new Map<Id, number>(), d = 0): Map<Id, number> {
  if (d > depth || out.has(id)) return out;
  out.set(id, d);
  const p = P(s, id);
  for (const q of [p.father, p.mother, p.trueFather, p.trueMother, p.raised?.father ?? null, p.raised?.mother ?? null]) if (q !== null) ancestors(s, q, depth, out, d + 1);
  return out;
}
/** Whether any of them is on a list. The same search, but it can stop as soon as it knows. */
export function descends(s: Realm, id: Id, depth: number, from: ReadonlySet<Id>, seen = new Set<Id>(), d = 0): boolean {
  if (d > depth || seen.has(id)) return false;
  if (from.has(id)) return true;
  seen.add(id);
  const p = P(s, id);
  for (const q of [p.father, p.mother, p.trueFather, p.trueMother, p.raised?.father ?? null, p.raised?.mother ?? null]) if (q !== null && descends(s, q, depth, from, seen, d + 1)) return true;
  return false;
}
/** Share a grandparent, by blood or by paperwork. Second cousins are fair game, as they always were. */
export function related(s: Realm, a: Id, b: Id): boolean {
  if (P(s, a).birthHouse === P(s, b).birthHouse) return true;
  const { near } = broodsOf(s), kin = (id: Id) => (near[id] ??= new Set(ancestors(s, id, 2).keys())), x = kin(a);
  for (const k of kin(b)) if (x.has(k)) return true;
  return false;
}
export const isParent = (p: Person, c: Person) => c.father === p.id || c.mother === p.id;
export const siblings = (a: Person, b: Person) =>
  a.id !== b.id && ((a.father !== null && a.father === b.father) || (a.mother !== null && a.mother === b.mother));
export const closeKin = (s: Realm, a: Person, b: Person) =>
  isParent(a, b) || isParent(b, a) || siblings(a, b) || spouseOf(s, a)?.id === b.id;

/** Married to them until the day they died. */
export const widowed = (s: Realm, a: Person, dead: Person) =>
  s.unions.some((u) => u.endHow === "death" && u.end === dead.died && ((u.a === a.id && u.b === dead.id) || (u.b === a.id && u.a === dead.id)));

// ---- feelings ------------------------------------------------------------

export const relKey = (a: Id, b: Id) => (a < b ? `${a}-${b}` : `${b}-${a}`);
export const houseRel = (s: Realm, a: Id, b: Id) => (a === b ? 1 : s.rel[relKey(a, b)] ?? 0);
export function shiftRel(s: Realm, a: Id, b: Id, d: number) {
  if (a !== b) s.rel[relKey(a, b)] = clamp(houseRel(s, a, b) + d, -1, 1);
}
export function bond(s: Realm, a: Id, b: Id, kind: Bond["kind"]): Bond | undefined { for (const x of s.bonds) if (x.a === a && x.b === b && x.kind === kind) return x; return undefined; }
export function addBond(s: Realm, a: Id, b: Id, kind: Bond["kind"], str: number, cause: Id) {
  if (a === b) return;
  const x = bond(s, a, b, kind);
  if (x) {
    x.str = clamp(x.str + str * 0.7);
    x.cause = cause;
  } else s.bonds.push({ a, b, kind, str: clamp(str), cause });
}
/** Mutual affection. */
export function addLove(s: Realm, a: Id, b: Id, str: number, cause: Id) {
  addBond(s, a, b, "love", str, cause);
  addBond(s, b, a, "love", str * range(s, 0.7, 1.1), cause);
}

export const compat = (a: Person, b: Person) =>
  1 - (Math.abs(a.drives.mercy - b.drives.mercy) + Math.abs(a.drives.faith - b.drives.faith) + Math.abs(a.drives.temper - b.drives.temper)) * 0.75;

/** Affection as a share of the most there could be. */
export const fond = (s: Realm, a: Person, b: Person) => opinion(s, a, b) / 100;
/** Has anything like this been logged in the last so many months? */
export const since = (s: Realm, months: number, f: (e: Happening) => boolean) => { for (let i = s.log.length - 1; i >= 0 && s.t - s.log[i].t < months; i--) if (f(s.log[i])) return true; return false; };
/** The last thing to happen that fits, looking from now backwards. */
export function lastOf(s: Realm, f: (e: Happening) => unknown): Happening | undefined { for (let i = s.log.length - 1; i >= 0; i--) if (f(s.log[i])) return s.log[i]; return undefined; }
/** The same, for one type of event. */
export const recently = (s: Realm) => (type: EventType, months: number, f: (e: Happening) => boolean = () => true) => since(s, months, (e) => e.type === type && f(e));

/** -100 (would hold the knife) to 100 (would take it). */
export function opinion(s: Realm, a: Person, b: Person): number {
  let v = (compat(a, b) - 0.4) * 30 + (b.drives.charm - 0.5) * 24;
  if (isParent(a, b)) v += 38;
  else if (isParent(b, a)) v += 26;
  else if (b.raised && (b.raised.father === a.id || b.raised.mother === a.id)) v += 18;
  else if (a.raised && (a.raised.father === b.id || a.raised.mother === b.id)) v += 18;
  else if (siblings(a, b)) {
    // Brothers and sisters start out fond, until there is something to inherit.
    v += 20;
    const father = a.father !== null && a.father === b.father ? P(s, a.father) : a.mother !== null ? P(s, a.mother) : null;
    const prize = father && (father.crowned !== null || H(s, a.house).head === father.id || H(s, a.house).head === b.id || b.crowned !== null);
    if (prize && ageOf(s, a) > 12) v -= a.drives.ambition * (b.born < a.born || b.crowned !== null ? 46 : 28);
    if (a.father !== b.father || a.mother !== b.mother) v -= 12;
  }
  if (spouseOf(s, a)?.id === b.id) v += ((unionOf(s, a)?.love ?? 0.5) - 0.35) * 60;
  v += a.house === b.house ? 8 : houseRel(s, a.house, b.house) * 30;
  v += (b.honour - 0.5) * (14 + a.drives.faith * 22);
  if (a.ward !== null && a.ward === b.house) v += 8;
  for (const x of s.bonds)
    if (x.a === a.id && x.b === b.id) v += x.kind === "love" ? 60 * x.str : x.kind === "friend" ? 40 * x.str : -85 * x.str;
  return clamp(v, -100, 100);
}

// ---- making people -------------------------------------------------------

export const GENE_KEYS: (keyof Genes)[] = ["skin", "hair", "eye", "face", "jaw", "nose", "brow", "mouth", "curl", "freckle", "beard", "ear"];

export function freshGenes(s: Realm): Genes {
  const g = {} as Genes;
  for (const k of GENE_KEYS) g[k] = rnd(s);
  return g;
}
/** Features are mostly taken whole from one parent, so a likeness (or its absence) shows. */
export function mixGenes(s: Realm, a: Genes, b: Genes): Genes {
  const g = {} as Genes;
  for (const k of GENE_KEYS)
    g[k] = clamp(k === "skin" ? (a.skin + b.skin) / 2 + range(s, -0.04, 0.04) : (chance(s, 0.5) ? a[k] : b[k]) + range(s, -0.03, 0.03));
  return g;
}
/** Kin of a house resemble one another. */
const likeGenes = (s: Realm, base: Genes) => mixGenes(s, base, mixGenes(s, base, freshGenes(s)));

export interface NewPerson {
  sex?: Sex; age?: number; house: Id; father?: Id | null; mother?: Id | null; trueFather?: Id | null; trueMother?: Id | null;
  bastard?: boolean; like?: Genes;
}

export function addPerson(s: Realm, o: NewPerson): Person {
  const sex = o.sex ?? (chance(s, 0.5) ? "m" : "f");
  const father = o.father ?? null;
  const mother = o.mother ?? null;
  // Nobody is born into a name that has died out: they take the other parent's, or whoever took the name in.
  let house = H(s, o.house);
  for (const q of [mother, father]) if (house.fallen !== null && q !== null) house = H(s, P(s, q).house);
  while (house.fallen !== null && house.joined !== null) house = H(s, house.joined);
  const blood = o.trueFather ?? father;
  const fp = blood !== null ? P(s, blood) : null;
  const womb = o.trueMother ?? mother, mp = womb !== null ? P(s, womb) : null;
  const forebears: string[] = [];
  // Children are called after the dead, and most of all after whoever wore the crown.
  const roots = new Set<Id>();
  for (const q of [father, mother]) if (q !== null) { roots.add(q); for (const a of ancestors(s, q, 4).keys()) roots.add(a); }
  for (const a of [...roots]) for (const k of childrenOf(s, a)) roots.add(k.id);
  for (const a of roots) if (P(s, a).sex === sex && alive(P(s, a)) === false) forebears.push(P(s, a).name);
  const kings = father === null && mother === null ? [] : s.reigns.map((r) => P(s, r.who)).filter((k) => !alive(k) && k.sex === sex);
  const ours = kings.filter((k) => roots.has(k.id) || k.house === house.id);
  for (const k of kings) for (let i = 0; i < (ours.includes(k) ? 9 : 1); i++) forebears.push(k.name);
  // The nearer the throne, the less they feel like trying something new.
  const royal = [father, mother].some((q) => q !== null && (q === s.monarch || [P(s, q).father, P(s, q).mother].some((a) => a !== null && s.reigns.some((r) => r.who === a))));
  // The other side of the family, which has names of its own.
  const inlaw = [mother, father].map((q) => (q === null ? null : P(s, q).house)).find((h) => h !== null && h !== house.id) ?? null;
  const genes = fp && mp ? mixGenes(s, fp.genes, mp.genes)
    : fp || mp ? mixGenes(s, (fp ?? mp)!.genes, freshGenes(s))
    : o.like ? likeGenes(s, o.like) : freshGenes(s);
  const p: Person = {
    id: s.people.length, name: personName(s, sex, house.id, inlaw, forebears, ours.length ? (royal ? 0.8 : 0.6) : 0.42), sex,
    born: s.t - Math.round((o.age ?? 0) * 12), died: null, house: house.id, birthHouse: house.id,
    father, mother, trueFather: o.trueFather ?? null, trueMother: o.trueMother ?? null, bastard: o.bastard ?? false, disinherited: false,
    standing: "free", union: null, genes, drives: {} as Person["drives"], nature: {} as Person["nature"], will: clamp(0.1 + rnd(s) * 0.85), taught: [], grown: null,
    regnal: 0, crowned: null, scar: false, fame: 0, kills: 0, honour: 0, doubt: 0, ward: null,
  };
  p.nature = fp && mp ? born(s, fp, mp) : fresh(s, house.ways, 0.5);
  p.drives = { ...p.nature };
  p.honour = clamp(0.34 + p.drives.faith * 0.2 + p.drives.mercy * 0.14 + (1 - p.drives.guile) * 0.1);
  s.people.push(p);
  return p;
}

export function addHouse(s: Realm, o: Partial<Pick<House, "power" | "parent" | "tongue">> = {}): House {
  const inUse = livingHouses(s);
  const tongues = Array.from({ length: TONGUE_COUNT }, (_, i) => i);
  const spare = tongues.filter((i) => !inUse.some((h) => h.tongue === i));
  const h: House = {
    id: s.houses.length, name: houseName(s), ...freshArms(s), tongue: o.tongue ?? pick(s, spare.length ? spare : tongues),
    founded: s.t, fallen: null, power: o.power ?? range(s, 25, 50), parent: o.parent ?? null, head: null, base: "", ways: {} as House["ways"], arms: [], founder: null, free: null, joined: null, heads: [], land: [], right: o.parent !== undefined && o.parent !== null ? H(s, o.parent).right * 0.45 : range(s, 0.05, 0.16),
  };
  h.base = h.name;
  h.ways = waysFor(s);
  s.houses.push(h);
  return h;
}
/** How long a realm is, in months. It can be watched for longer, up to `LIMIT`, but this is where it is judged. */
export const SPAN = 250 * 12;
/** Nobody can watch one for longer than this. */
export const LIMIT = 500 * 12;

/** How little somebody looks like the parents on paper, 0..1. Real children come out near zero. */
export function unlike(s: Realm, p: Person): number {
  if (p.father === null || p.mother === null) return 0;
  const f = P(s, p.father).genes, m = P(s, p.mother).genes;
  return GENE_KEYS.reduce((n, k) => n + Math.max(0, Math.min(Math.abs(p.genes[k] - f[k]), Math.abs(p.genes[k] - m[k])) - 0.04), 0) / GENE_KEYS.length;
}

/** Coin from somewhere, as long as it lasts. It buys friends, guards and spears. */
export const chest = (s: Realm, id: Id) => s.hand?.gifts[id] ?? 0;

/** The purse that started it, for anything that would not have happened without one. */
export const coinOf = (s: Realm, id: Id) => (chest(s, id) ? lastOf(s, (e) => e.type === "coin" && e.who[0] === id)?.id : undefined);

// ---- the record ----------------------------------------------------------

export interface Emit {
  who?: (Person | Id)[]; houses?: (House | Id)[]; causes?: (Id | null | undefined)[]; heat: number;
  text: string; secret?: boolean; how?: Happening["how"]; title?: string;
}

const pron = { m: { he: "he", him: "him", his: "his" }, f: { he: "she", him: "her", his: "her" } };

/**
 * Prose slots: {0} is the first person, {he0}/{him0}/{his0} their pronouns,
 * {h0} the first house. References survive as [p12|Name] so the UI can link them.
 */
/** The same text with the [p12|Name] links taken out. */
export const plain = (t: string) => t.replace(/\[[phr]\d+\|([^\]]+)\]/g, "$1");
export function render(s: Realm, text: string, who: Id[], houses: Id[]): string {
  return text
    .replace(/\{(h?)(\d)\}/g, (_, h, i) => {
      const id = (h ? houses : who)[+i];
      if (id === undefined) return "someone";
      return h ? `[h${id}|${H(s, id).name}]` : `[p${id}|${called(P(s, id))}]`;
    })
    .replace(/\{([Hh])(e|im|is)(\d)\}/g, (_, c, k, i) => {
      const w = pron[P(s, who[+i])?.sex ?? "m"][("h" + k) as "he"];
      return c === "H" ? w[0].toUpperCase() + w.slice(1) : w;
    });
}

export function emit(s: Realm, type: EventType, o: Emit): Happening {
  const who = (o.who ?? []).map((p) => (typeof p === "number" ? p : p.id));
  const houses = (o.houses ?? []).map((h) => (typeof h === "number" ? h : h.id));
  const e: Happening = {
    id: s.log.length, t: s.t, type, who, houses, heat: o.heat,
    causes: [...new Set((o.causes ?? []).filter((c): c is Id => typeof c === "number" && c >= 0))],
    text: render(s, o.text, who, houses),
  };
  if (o.secret) e.secret = true;
  if (o.how) e.how = o.how;
  if (o.title) e.title = o.title;
  s.log.push(e);
  s.director.tension = Math.min(10, s.director.tension + o.heat * 0.28);
  who.forEach((id, i) => {
    const p = P(s, id);
    p.fame = Math.min(10, p.fame + o.heat * (i === 0 ? 0.22 : 0.16));
    s.director.tired[id] = (s.director.tired[id] ?? 0) + (o.heat > 2 ? 1 : 0.2);
  });
  return e;
}

type Loose<T> = T extends unknown ? Omit<T, "id" | "start" | "progress"> & { progress?: number } : never;
export function addThread(s: Realm, t: Loose<Thread>): Thread {
  const x = { progress: 0, ...t, id: s.nextId++, start: s.t } as Thread;
  s.threads.push(x);
  return x;
}
export const dropThread = (s: Realm, t: Thread) => {
  s.threads = s.threads.filter((x) => x !== t);
};
export function threadCast(t: Thread): Id[] {
  switch (t.kind) {
    case "courtship": return [t.target, ...t.suitors.map((x) => x.who)];
    case "plot": return [t.by, t.victim, ...t.allies];
    case "affair": case "betrothal": return [t.a, t.b];
    case "claim": return [t.by, t.against, ...(t.maker !== null ? [t.maker] : [])];
    case "pregnancy": return [t.mother, t.father];
    case "illness": return [t.who];
    case "war": return t.sides.map((x) => x.claimant);
    case "schism": return [t.king];
    case "feud": return [];
    case "regency": return [t.regent, t.child];
    case "sway": return [t.by, t.over];
    case "prophecy": return "who" in t.test ? [t.test.who] : [];
  }
}
