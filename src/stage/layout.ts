import { hash } from "../sim/rng";
import type { Id, Person, Realm, Union } from "../sim/types";

/**
 * A family tree where down is time. Everybody hangs at the year they were born,
 * every house grows from its own crest, and married partners sit together on
 * whichever branch the couple calls home. Dead ends are folded away.
 */
export const PX_YEAR = 10;
export const SPOUSE = 98;
const DROP = 132;
export const yearY = (t: number) => (t / 12) * PX_YEAR;

export interface Spot { x: number; y: number }
export interface Branch { child: Id; from: Id | null; crest: Id | null; union: Id | null; far: boolean; secret?: boolean }
export interface Layout {
  spots: Map<Id, Spot>;
  crests: Map<Id, Spot>;
  branches: Branch[];
  couples: Union[];
  /** How many folded-away children each person has, drawn as withered twigs. */
  twigs: Map<Id, number>;
}

interface Box { x1: number; x2: number; y1: number; y2: number }
interface Block { boxes: Box[]; at: { id: Id; crest: boolean; x: number; y: number }[]; rootX: number }

export function computeLayout(s: Realm, sides: Map<Id, number>, reveal?: Set<Id>): Layout {
  const people = s.people;
  const n = people.length;
  const show = new Set<Id>();

  // ---- who sits beside whom ------------------------------------------------
  const latest = new Array<Union | null>(n).fill(null);
  for (const u of s.unions) if (u.endHow !== "annulled") { latest[u.a] = u; latest[u.b] = u; }
  const direct = (id: Id): Id | null => (latest[id] && latest[id]!.b === id ? latest[id]!.a : null);
  const home = (id: Id): Id | null => {
    const a = direct(id);
    return a !== null && direct(a) === null ? a : null;
  };
  const parentOf = (p: Person): Id | null => {
    if (p.father !== null && p.mother !== null) {
      const u = s.unions.find((x) => (x.a === p.father && x.b === p.mother) || (x.b === p.father && x.a === p.mother));
      if (u) return u.a;
    }
    const q = p.mother ?? p.father;
    return p.father !== null && p.mother !== null && home(p.mother) !== null ? p.father : q;
  };
  const anchorOf = (id: Id) => home(id) ?? id;

  // ---- who is worth drawing ------------------------------------------------
  const climb = (id: Id, both: number) => {
    let p = people[id];
    show.add(id);
    if (both > 0) for (const q of [p.father, p.mother]) if (q !== null) climb(q, both - 1);
    for (;;) {
      const q = parentOf(p);
      if (q === null) break;
      show.add(q);
      p = people[q];
      const h = home(q);
      if (h !== null) show.add(h);
    }
  };
  for (const p of people) {
    if (p.died === null) climb(p.id, 2);
    else if (s.t - p.died < 12 * (p.crowned !== null ? 70 : 8) || reveal?.has(p.id)) climb(p.id, 0);
  }
  for (const u of s.unions) if (show.has(u.b) && !show.has(u.a) && home(u.b) === u.a) show.add(u.a);

  // ---- group into units ----------------------------------------------------
  const kids = new Map<Id, Id[]>();
  const partners = new Map<Id, Id[]>();
  const roots = new Map<Id, Id[]>();
  const push = (m: Map<Id, Id[]>, k: Id, v: Id) => (m.get(k) ?? m.set(k, []).get(k)!).push(v);
  const twigs = new Map<Id, number>();
  for (const p of people) {
    const par = parentOf(p);
    if (!show.has(p.id)) {
      if (par !== null && show.has(par)) twigs.set(par, (twigs.get(par) ?? 0) + 1);
      continue;
    }
    const h = home(p.id);
    if (h !== null && show.has(h)) push(partners, h, p.id);
    else if (par !== null && show.has(par)) push(kids, anchorOf(par), p.id);
    else push(roots, p.birthHouse, p.id);
  }

  // ---- vertical: time ------------------------------------------------------
  const Y = new Map<Id, number>();
  const setY = (id: Id, min: number) => {
    const y = Math.max(yearY(people[id].born) + (hash(id, 3) - 0.5) * 12, min);
    Y.set(id, y);
    for (const [i, q] of (partners.get(id) ?? []).entries()) Y.set(q, y + (hash(q, 5) - 0.5) * 10 + (i > 0 ? 8 : 0));
    for (const k of kids.get(id) ?? []) setY(k, y + DROP);
  };
  for (const r of roots.values()) for (const id of r) setY(id, -Infinity);

  // ---- horizontal: pack without touching -----------------------------------
  const sideOf = (i: number) => (i % 2 === 0 ? 1 : -1) * (Math.floor(i / 2) + 1);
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
  const half = (id: Id) => (people[id].died !== null && !reveal?.has(id) ? 34 : 43);
  const person = (id: Id, x: number): Box => ({ x1: x - half(id), x2: x + half(id), y1: Y.get(id)! - 42, y2: Y.get(id)! + 60 });

  const build = (id: Id): Block => {
    const mates = partners.get(id) ?? [];
    const y = Y.get(id)!;
    const boxes: Box[] = [], at: Block["at"] = [];
    const spotX = new Map<Id, number>([[id, 0]]);
    mates.forEach((m, i) => spotX.set(m, sideOf(i) * SPOUSE));
    for (const [q, x] of spotX) {
      boxes.push(person(q, x));
      at.push({ id: q, crest: false, x: x + (hash(q, 9) - 0.5) * 7, y: Y.get(q)! });
    }
    const mine = (kids.get(id) ?? []).slice();
    if (mine.length) {
      const hang = (k: Id) => {
        const p = people[k];
        const o = p.father === id ? p.mother : p.father;
        return o !== null && spotX.has(o) ? spotX.get(o)! / 2 : 0;
      };
      mine.sort((a, b) => hang(a) - hang(b) || people[a].born - people[b].born);
      const blocks = mine.map((k) => {
        const b = build(k);
        // Keep a corridor clear above each child for its branch.
        b.boxes.push({ x1: b.rootX - 9, x2: b.rootX + 9, y1: y + 62, y2: Y.get(k)! - 40 });
        return b;
      });
      const pk = pack(blocks, 13);
      const mid = (pk.roots[0] + pk.roots[pk.roots.length - 1]) / 2;
      const want = mine.reduce((v, k) => v + hang(k), 0) / mine.length;
      const dx = want - mid;
      for (const q of pk.boxes) boxes.push({ ...q, x1: q.x1 + dx, x2: q.x2 + dx });
      for (const q of pk.at) at.push({ ...q, x: q.x + dx });
    }
    return { boxes, at, rootX: 0 };
  };

  const houseBlocks: { h: Id; b: Block }[] = [];
  for (const [h, ids] of roots) {
    ids.sort((a, b) => people[a].born - people[b].born);
    const pk = pack(ids.map(build), 16);
    const x = (pk.roots[0] + pk.roots[pk.roots.length - 1]) / 2;
    const y = Math.min(...ids.map((i) => Y.get(i)!)) - 128;
    pk.boxes.push({ x1: x - 46, x2: x + 46, y1: y - 58, y2: y + 60 });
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
  place(pack([...c, ...right.map((x) => x.b)], 40).at, 1);
  // Lay the left side out as a mirror image, against the same centre.
  const l = pack([...c.map(flip), ...left.map((x) => flip(x.b))], 40);
  const own = new Set(c.flatMap((b) => b.at.map((q) => `${q.crest}${q.id}`)));
  place(l.at.filter((q) => !own.has(`${q.crest}${q.id}`)), -1);

  // ---- lines ---------------------------------------------------------------
  const branches: Branch[] = [];
  for (const p of people) {
    if (!spots.has(p.id)) continue;
    const par = parentOf(p);
    const u = p.father !== null && p.mother !== null ? s.unions.find((x) => (x.a === p.father && x.b === p.mother) || (x.b === p.father && x.a === p.mother)) : undefined;
    if (par !== null && spots.has(par)) {
      const other = u ? (u.a === par ? u.b : u.a) : null;
      const together = u && other !== null && spots.has(other) && home(other) === par;
      branches.push({ child: p.id, from: par, crest: null, union: together ? u.id : null, far: home(p.id) !== null });
    } else if (crests.has(p.birthHouse)) branches.push({ child: p.id, from: null, crest: p.birthHouse, union: null, far: home(p.id) !== null });
  }
  const couples = s.unions.filter((u) => spots.has(u.a) && spots.has(u.b) && (u.end === null || (u.endHow === "death" && home(u.b) === u.a)));
  return { spots, crests, branches, couples, twigs };
}
