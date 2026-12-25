import { hash } from "../sim/rng";
import { importance, MINOR } from "../sim/relevance";
import type { Id, Person, Realm, Union } from "../sim/types";

/**
 * A family tree where down is time, and the unit is the family rather than the
 * person. Anyone who has had children together stays side by side for good,
 * whatever became of the marriage, and each couple's children hang from the knot
 * between them on a rail of their own. Dead ends are folded away.
 */
export const PX_YEAR = 10;
export const SPOUSE = 98;
/** How large the people nobody is watching are drawn. */
export const SMALL = 0.64;
/** And the ones who have gone to live in the country, or are one of too many children. */
export const TINY = 0.46;
const DROP = 156;
/** Where a rail may run: below the name plates of one generation, above the crowns of the next. */
const RAIL = 78, STEP = 13;
export const yearY = (t: number) => (t / 12) * PX_YEAR;

export interface Spot { x: number; y: number }
export interface Branch {
  child: Id;
  /** Middle of the row the parents sit in. */
  hub: Id | null;
  /** The parent whose family this is drawn in, and the other one if they sit together. */
  from: Id | null; other: Id | null;
  /** Or only the house, if nobody knows more than that. A branch of another family has no crest of its own, just the shield above its founder. */
  crest: Id | null;
  /** How far below the couple the children's shared rail runs. */
  rail: number;
  /** They have gone to live beside somebody on another branch. */
  far: boolean;
}
export interface Couple { u: Union; a: Id; b: Id; hub: Id; kids: boolean; over: boolean; /** Somebody else sits between them. */ arch: boolean }
export interface Layout {
  spots: Map<Id, Spot>;
  crests: Map<Id, Spot>;
  branches: Branch[];
  couples: Couple[];
  /** How many folded-away children each person has, drawn as withered twigs. */
  twigs: Map<Id, number>;
}

/** How large to draw everybody who is not full size. Nobody goes back and forth: it takes a little more to grow than to shrink. */
export function weigh(s: Realm, was: Map<Id, number>, held: Set<Id>, undead?: Set<Id>): Map<Id, number> {
  const v = importance(s), brood = new Map<Id, number>();
  const parent = (p: Person) => p.mother ?? p.father;
  for (const p of s.people) { const q = parent(p); if (p.died === null && q !== null) brood.set(q, (brood.get(q) ?? 0) + 1); }
  for (const p of s.people) {
    if (undead?.has(p.id)) continue;
    if (held.has(p.id)) { was.delete(p.id); continue; }
    const x = p.died !== null ? (p.crowned !== null ? 1 : p.fame / 5) : v.get(p.id) ?? 0, q = parent(p);
    if (p.standing === "away" && p.died === null) was.set(p.id, TINY);
    else if (x < MINOR) was.set(p.id, p.died === null && q !== null && brood.get(q)! > 4 ? TINY : SMALL);
    else if (x > MINOR + 0.08 || was.get(p.id) === TINY) was.delete(p.id);
  }
  return was;
}

interface Box { x1: number; x2: number; y1: number; y2: number }
interface Block { boxes: Box[]; at: { id: Id; crest: boolean; x: number; y: number }[]; rootX: number }
interface Unit { anchor: Id; seats: Map<Id, number>; kids: Id[] }
const pairKey = (a: Id, b: Id) => (a < b ? a * 65536 + b : b * 65536 + a);

/** Where a couple's children hang from: the gap just inside whoever sits further out. */
export function knotX(ax: number, bx: number, centre: number): number {
  const out = Math.abs(ax - centre) >= Math.abs(bx - centre) ? ax : bx, inn = out === ax ? bx : ax;
  return out - Math.sign(out - inn || 1) * (SPOUSE / 2);
}

export function computeLayout(s: Realm, sides: Map<Id, number>, reveal?: Set<Id>, small?: Map<Id, number>, before?: Map<Id, { father: Id | null; mother: Id | null }>, held?: Set<Id>, only?: Set<Id>): Layout {
  // Until the truth has been told, a child hangs where they always did.
  const people = before?.size ? s.people.map((p) => { const b = before.get(p.id); return b ? { ...p, father: b.father, mother: b.mother, raised: undefined } : p; }) : s.people;
  const n = people.length;
  const show = new Set<Id>();

  // ---- who made whom -------------------------------------------------------
  const wed = new Map<number, Union>();
  const latest = new Array<Union | null>(n).fill(null);
  for (const u of s.unions) {
    wed.set(pairKey(u.a, u.b), u);
    if (u.endHow !== "annulled") { latest[u.a] = u; latest[u.b] = u; }
  }
  const bothOf = (p: Person): Union | undefined => (p.father !== null && p.mother !== null ? wed.get(pairKey(p.father, p.mother)) : undefined);
  const bred = new Set<Id>();
  for (const p of people) { const u = bothOf(p); if (u) bred.add(u.id); }
  /** The parent whose name the child was given. */
  const lineage = (p: Person): Id | null => {
    const u = bothOf(p);
    if (u) return u.a;
    if (p.father === null || p.mother === null) return p.mother ?? p.father;
    if (p.raised) return p.father;
    return people[p.father].birthHouse === p.birthHouse || people[p.father].house === p.birthHouse ? p.father : p.mother;
  };
  const otherOf = (p: Person, q: Id): Id | null => { const u = bothOf(p); return u ? (u.a === q ? u.b : u.a) : null; };

  // ---- who is worth drawing ------------------------------------------------
  const climb = (id: Id, both: number) => {
    let p = people[id];
    show.add(id);
    if (both > 0) for (const q of [p.father, p.mother]) if (q !== null) climb(q, both - 1);
    for (;;) {
      const q = lineage(p);
      if (q === null) break;
      const o = otherOf(p, q);
      if (o !== null) show.add(o);
      if (show.has(q) && both <= 0 && seen.has(q)) break;
      show.add(q);
      seen.add(q);
      p = people[q];
    }
  };
  const seen = new Set<Id>();
  // Whoever brought up somebody living, or was married to a monarch, is still part of the story.
  const mattered = new Set<Id>();
  for (const p of people) if (p.died === null && p.standing !== "away") for (const q of [p.father, p.mother, p.raised?.father, p.raised?.mother]) if (q !== null && q !== undefined) mattered.add(q);
  for (const u of s.unions) if (u.endHow !== "annulled") for (const [a, b] of [[u.a, u.b], [u.b, u.a]]) if (people[a].crowned !== null) mattered.add(b);
  if (only) for (const id of only) show.add(id);
  else for (const p of people) {
    if (p.died === null) climb(p.id, p.standing === "away" ? 0 : small?.has(p.id) ? 1 : 2);
    else if (s.t - p.died < 12 * (p.crowned !== null || mattered.has(p.id) ? 50 : p.fame > 2.5 ? 20 : 4) || reveal?.has(p.id)) climb(p.id, 0);
  }
  // Anybody the viewer has asked about, whoever they are, with whoever they married.
  for (const id of only ? [] : held ?? []) {
    if (!people[id]) continue;
    climb(id, 1);
    for (const u of s.unions) if ((u.a === id || u.b === id) && u.endHow !== "annulled") climb(u.a === id ? u.b : u.a, 0);
  }

  // ---- families: everyone joined by a marriage that counts ---------------------
  const ties = new Map<Id, { to: Id; u: Union }[]>();
  const tied: Union[] = [];
  for (const u of s.unions) {
    if (!show.has(u.a) || !show.has(u.b)) continue;
    const counts = bred.has(u.id) || u.end === null || (u.endHow === "death" && latest[u.a] === u && latest[u.b] === u);
    if (!counts || (wed.get(pairKey(u.a, u.b)) !== u)) continue;
    tied.push(u);
    (ties.get(u.a) ?? ties.set(u.a, []).get(u.a)!).push({ to: u.b, u });
    (ties.get(u.b) ?? ties.set(u.b, []).get(u.b)!).push({ to: u.a, u });
  }
  const royal = (p: Person) => (p.crowned !== null ? 900 : 0) + [p.father, p.mother].reduce<number>((v, q) => v + (q !== null && people[q].crowned !== null ? 260 : 0), 0);
  const weight = (id: Id) => {
    const p = people[id];
    let v = royal(p);
    for (const t of ties.get(id) ?? []) v += t.u.a === id ? (bred.has(t.u.id) ? 60 : 25) : 0;
    const q = lineage(p);
    return v + (q !== null && show.has(q) ? 70 : 0) + (ties.get(id)?.length ?? 0) * 4 - id * 0.0001;
  };
  const unitOf = new Map<Id, Unit>();
  const units: Unit[] = [];
  const members: Id[][] = [];
  const placed = new Set<Id>();
  for (const id of [...show].sort((a, b) => a - b)) {
    if (placed.has(id)) continue;
    const all: Id[] = [], stack = [id];
    placed.add(id);
    while (stack.length) { const x = stack.pop()!; all.push(x); for (const t of ties.get(x) ?? []) if (!placed.has(t.to)) { placed.add(t.to); stack.push(t.to); } }
    members.push(all);
  }
  // Which family each family hangs from. Second marriages can tie knots in this, so check for loops.
  const familyOf = new Map<Id, number>();
  members.forEach((m, i) => m.forEach((x) => familyOf.set(x, i)));
  const above = new Array<number>(members.length).fill(-1);
  const parentShown = (id: Id): Id | null => { const q = lineage(people[id]); if (q !== null && show.has(q)) return q; const o = q === null ? null : otherOf(people[id], q); return o !== null && show.has(o) ? o : null; };
  members.forEach((m, i) => {
    const order = m.length > 1 ? [...m].sort((a, b) => weight(b) - weight(a)) : m;
    let anchor = order[0];
    for (const x of order) {
      const q = parentShown(x);
      if (q === null) { if (x === order[0]) break; continue; }
      let f = familyOf.get(q)!, loop = false;
      for (let g = f, k = 0; g !== -1 && k < 400; g = above[g], k++) if (g === i) { loop = true; break; }
      if (loop) continue;
      anchor = x;
      above[i] = f;
      break;
    }
    // Seat the anchor, then partners outward to either side, each followed by partners of their own.
    const seats = new Map<Id, number>([[anchor, 0]]);
    let lo = 0, hi = 0;
    const seat = (x: Id, dir: number) => {
      let flip = 1;
      for (const t of [...(ties.get(x) ?? [])].sort((a, b) => a.u.start - b.u.start)) {
        if (seats.has(t.to)) continue;
        const d = dir || flip;
        flip = -flip;
        seats.set(t.to, d > 0 ? ++hi : --lo);
        seat(t.to, d);
      }
    };
    seat(anchor, 0);
    const u: Unit = { anchor, seats, kids: [] };
    units.push(u);
    for (const x of m) unitOf.set(x, u);
  });
  const roots = new Map<Id, Unit[]>();
  units.forEach((u, i) => {
    if (above[i] >= 0) units[above[i]].kids.push(u.anchor);
    else { const h = people[u.anchor].birthHouse; (roots.get(h) ?? roots.set(h, []).get(h)!).push(u); }
  });
  const twigs = new Map<Id, number>();
  for (const p of people) if (!show.has(p.id)) { const q = lineage(p); if (q !== null && show.has(q)) twigs.set(q, (twigs.get(q) ?? 0) + 1); }

  // ---- vertical: time ------------------------------------------------------
  const Y = new Map<Id, number>();
  const setY = (u: Unit, min: number) => {
    const y = Math.max(yearY(people[u.anchor].born) + (hash(u.anchor, 3) - 0.5) * 12, min);
    for (const [q] of u.seats) Y.set(q, y + (q === u.anchor ? 0 : (hash(q, 5) - 0.5) * 9));
    for (const k of u.kids) setY(unitOf.get(k)!, y + DROP);
  };
  for (const r of roots.values()) for (const u of r) setY(u, -Infinity);

  // ---- horizontal: pack without touching -----------------------------------
  const pack = (blocks: Block[], gap: number): { boxes: Box[]; at: Block["at"]; roots: number[] } => {
    const boxes: Box[] = [], at: Block["at"] = [], rs: number[] = [];
    for (const b of blocks) {
      let dx = boxes.length ? -Infinity : 0;
      for (const p of boxes) for (const q of b.boxes) if (p.y1 < q.y2 && q.y1 < p.y2) dx = Math.max(dx, p.x2 - q.x1 + gap);
      if (dx === -Infinity) dx = Math.max(...boxes.map((p) => p.x1)) - b.rootX;
      const last = rs[rs.length - 1];
      if (last !== undefined) dx = Math.max(dx, last + 46 - b.rootX);
      for (const q of b.boxes) boxes.push({ ...q, x1: q.x1 + dx, x2: q.x2 + dx });
      for (const q of b.at) at.push({ ...q, x: q.x + dx });
      rs.push(b.rootX + dx);
    }
    return { boxes, at, roots: rs };
  };
  // The dead take up less of the world than they used to.
  const half = (id: Id) => (small?.has(id) ? 7 + small.get(id)! * 34.4 : id === s.monarch ? 54 : people[id].died !== null && !reveal?.has(id) ? 34 : 43);
  const person = (id: Id, x: number): Box => ({ x1: x - half(id), x2: x + half(id), y1: Y.get(id)! - 42, y2: Y.get(id)! + 60 });
  const rails = new Map<Id, number>();

  const build = (unit: Unit): Block => {
    const { anchor, seats } = unit, y = Y.get(anchor)!;
    const boxes: Box[] = [], at: Block["at"] = [];
    for (const [q, i] of seats) {
      const x = i * SPOUSE;
      boxes.push(person(q, x));
      at.push({ id: q, crest: false, x, y: Y.get(q)! });
    }
    if (unit.kids.length) {
      const hang = (k: Id) => {
        const p = people[k], q = parentShown(k)!, o = otherOf(p, q);
        return o !== null && seats.has(o) ? knotX(seats.get(q)! * SPOUSE, seats.get(o)! * SPOUSE, 0) : (seats.get(q) ?? 0) * SPOUSE;
      };
      const H = new Map(unit.kids.map((k) => [k, hang(k)]));
      const mine = [...unit.kids].sort((a, b) => H.get(a)! - H.get(b)! || people[a].born - people[b].born);
      const blocks = mine.map((k) => {
        const b = build(unitOf.get(k)!);
        // Keep a corridor clear above each child for its branch.
        b.boxes.push({ x1: b.rootX - 9, x2: b.rootX + 9, y1: y + 62, y2: Y.get(k)! - 40 });
        return b;
      });
      const pk = pack(blocks, 13);
      const mid = (pk.roots[0] + pk.roots[pk.roots.length - 1]) / 2;
      const want = mine.reduce((v, k) => v + H.get(k)!, 0) / mine.length;
      const dx = want - mid;
      for (const q of pk.boxes) boxes.push({ ...q, x1: q.x1 + dx, x2: q.x2 + dx });
      for (const q of pk.at) at.push({ ...q, x: q.x + dx });
      // One rail per couple, at heights that never make two of them cross.
      const groups: { knot: number; ids: Id[]; x1: number; x2: number; level: number }[] = [];
      mine.forEach((k, i) => {
        const x = pk.roots[i] + dx, knot = H.get(k)!;
        let g = groups[groups.length - 1];
        if (!g || g.knot !== knot) groups.push((g = { knot, ids: [], x1: knot, x2: knot, level: 0 }));
        g.ids.push(k); g.x1 = Math.min(g.x1, x); g.x2 = Math.max(g.x2, x);
      });
      for (let i = 1; i < groups.length; i++) if (groups[i - 1].x2 > groups[i].knot) groups[i].level = groups[i - 1].level - 1;
        else if (groups[i].x1 < groups[i - 1].knot) groups[i].level = groups[i - 1].level + 1;
      const low = Math.min(...groups.map((g) => g.level));
      for (const g of groups) for (const k of g.ids) rails.set(k, RAIL + Math.min(2, g.level - low) * STEP);
      boxes.push({ x1: Math.min(...groups.map((g) => g.x1)) - 8, x2: Math.max(...groups.map((g) => g.x2)) + 8, y1: y + 62, y2: y + RAIL + STEP * 2 + 6 });
    }
    return { boxes, at, rootX: 0 };
  };

  const houseBlocks: { h: Id; b: Block }[] = [];
  for (const [h, us] of roots) {
    us.sort((a, b) => people[a.anchor].born - people[b.anchor].born);
    const top = Math.min(...us.map((u) => Y.get(u.anchor)!));
    const pk = pack(us.map((u) => { const b = build(u), y = Y.get(u.anchor)!; if (y - top > 30) b.boxes.push({ x1: b.rootX - 9, x2: b.rootX + 9, y1: top - 60, y2: y - 40 }); return b; }), 16);
    const x = (pk.roots[0] + pk.roots[pk.roots.length - 1]) / 2;
    const y = top - 142;
    pk.boxes.push({ x1: x - 46, x2: x + 46, y1: y - 58, y2: y + 60 });
    if (us.length > 1) pk.boxes.push({ x1: pk.roots[0] - 8, x2: pk.roots[pk.roots.length - 1] + 8, y1: y + 60, y2: y + RAIL + 6 });
    for (const u of us) rails.set(u.anchor, RAIL - 6);
    pk.at.push({ id: h, crest: true, x, y });
    houseBlocks.push({ h, b: { boxes: pk.boxes, at: pk.at, rootX: x } });
    if (!sides.has(h)) {
      const l = [...sides.values()].filter((v) => v < 0).length, r = [...sides.values()].filter((v) => v > 0).length;
      sides.set(h, h === 0 ? 0 : l <= r ? -1 : 1);
    }
  }
  houseBlocks.sort((a, b) => a.h - b.h);
  const centre = houseBlocks.filter((x) => sides.get(x.h) === 0), left = houseBlocks.filter((x) => sides.get(x.h)! < 0), right = houseBlocks.filter((x) => sides.get(x.h)! > 0);
  const flip = (b: Block): Block => ({ rootX: -b.rootX, boxes: b.boxes.map((q) => ({ ...q, x1: -q.x2, x2: -q.x1 })), at: b.at.map((q) => ({ ...q, x: -q.x })) });
  const spots = new Map<Id, Spot>(), crests = new Map<Id, Spot>();
  const place = (at: Block["at"], sign: number) => { for (const q of at) (q.crest ? crests : spots).set(q.id, { x: q.x * sign, y: q.y }); };
  const c = centre.map((x) => x.b);
  const east = pack([...c, ...right.map((x) => x.b)], 40);
  place(east.at, 1);
  // The left side is packed as a mirror image, around everything already down.
  if (left.length) place(pack([flip({ boxes: east.boxes, at: [], rootX: c[0]?.rootX ?? 0 }), ...left.map((x) => flip(x.b))], 40).at, -1);

  // ---- lines ---------------------------------------------------------------
  const branches: Branch[] = [];
  for (const p of people) {
    if (!spots.has(p.id)) continue;
    const q = parentShown(p.id), hung = unitOf.get(p.id)!.anchor === p.id && above[familyOf.get(p.id)!] >= 0;
    if (q !== null) {
      const o = otherOf(p, q);
      branches.push({ child: p.id, hub: unitOf.get(q)!.anchor, from: q, other: o !== null && unitOf.get(o) === unitOf.get(q) ? o : null, crest: null, rail: rails.get(p.id) ?? RAIL, far: !hung });
    } else if (crests.has(p.birthHouse) || (s.houses[p.birthHouse].founder !== p.id && spots.has(s.houses[p.birthHouse].founder ?? -1) && !hung)) branches.push({ child: p.id, hub: null, from: null, other: null, crest: p.birthHouse, rail: rails.get(p.id) ?? RAIL, far: unitOf.get(p.id)!.anchor !== p.id });
  }
  const couples = tied.map((u): Couple => {
    const seats = unitOf.get(u.a)!.seats;
    return { u, a: u.a, b: u.b, hub: unitOf.get(u.a)!.anchor, kids: bred.has(u.id), over: u.end !== null, arch: Math.abs(seats.get(u.a)! - seats.get(u.b)!) > 1 };
  });
  return { spots, crests, branches, couples, twigs };
}
