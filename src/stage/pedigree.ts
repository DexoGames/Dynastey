import { childrenOf, P } from "../sim/realm";
import type { Id, Realm } from "../sim/types";
import { knotX, SPOUSE, type Branch, type Couple, type Layout } from "./layout";

/**
 * One person's own tree, which has them in the middle whichever family they
 * belong to: where they came from fans out above, both sides alike, and
 * whoever came from them spreads out below. Down is generations here, not time.
 */
const UP = 3, DOWN = 3, ROW = 158, /** Whoever it is about is larger, and so is the room round them. */ ROOM = 24, RAIL = 78, STEP = 13, GAP = 22;
/** How large each generation is drawn, by how far it is from whoever this is about. */
const SIZE = [1.3, 1, 0.9, 0.8];

export interface Pedigree extends Layout { sizes: Map<Id, number> }
interface Block { at: { id: Id; x: number; row: number }[]; /** How far it reaches either way, row by row. */ from: number[]; to: number[] }

/** Put things of these widths in a row, in order and not touching, as near as they can get to where they would like to be. */
export function settle(want: number[], width: number[]): number[] {
  // Take the widths out, and it is only a matter of keeping them in order.
  const off: number[] = [];
  width.forEach((w, i) => off.push(i ? off[i - 1] + (width[i - 1] + w) / 2 : 0));
  const runs: { sum: number; n: number }[] = [];
  want.forEach((w, i) => {
    runs.push({ sum: w - off[i], n: 1 });
    while (runs.length > 1) { const b = runs[runs.length - 1], a = runs[runs.length - 2]; if (a.sum / a.n <= b.sum / b.n) break; a.sum += b.sum; a.n += b.n; runs.pop(); }
  });
  return runs.flatMap((r) => Array<number>(r.n).fill(r.sum / r.n)).map((x, i) => x + off[i]);
}

export function computePedigree(s: Realm, id: Id): Pedigree {
  const spots: Layout["spots"] = new Map(), sizes = new Map<Id, number>(), branches: Branch[] = [], couples: Couple[] = [];
  const unionOf = (a: Id, b: Id) => [...s.unions].reverse().find((u) => (u.a === a && u.b === b) || (u.a === b && u.b === a));
  const put = (q: Id, x: number, row: number) => { spots.set(q, { x, y: row * ROW + (row > 0 ? ROOM : 0) }); sizes.set(q, q === id ? SIZE[0] : SIZE[Math.max(1, Math.abs(row))]); };
  /** Married, or only parents of the same child. */
  const pair = (a: Id, b: Id, hub: Id, kids: boolean, arch = false) => { const u = unionOf(a, b); if (u) couples.push({ u, a, b, hub, kids, over: u.end !== null, arch }); };
  /** A child hangs from the cord between its parents. If there never was one, it hangs from each of them. */
  const hang = (child: Id, rail: number, far = false) => {
    const p = P(s, child), q = [p.father, p.mother].filter((x): x is Id => x !== null && spots.has(x));
    if (!q.length) return;
    const b = { child, hub: q[0], from: q[0], other: null, crest: null, rail, far };
    if (q.length > 1 && couples.some((c) => (c.a === q[0] && c.b === q[1]) || (c.a === q[1] && c.b === q[0]))) branches.push({ ...b, other: q[1] });
    else for (const from of q) branches.push({ ...b, hub: from, from });
  };

  // ---- whoever came from them --------------------------------------------------
  const seen = new Set<Id>([id]), hung: [Id, number][] = [];
  const half = (row: number) => 7 + SIZE[Math.max(1, row)] * 36;
  const build = (q: Id, row: number): Block => {
    const kids = row < DOWN ? childrenOf(s, q).filter((c) => !seen.has(c.id)) : [];
    const mates: Id[] = [], wide = SPOUSE + (row ? 0 : ROOM);
    // The last of them come without whoever they married.
    if (row < DOWN) for (const u of s.unions) if (u.endHow !== "annulled" && (u.a === q || u.b === q)) mates.push(u.a === q ? u.b : u.a);
    for (const c of kids) { const o = c.father === q ? c.mother : c.father; if (o !== null) mates.push(o); }
    const seats = new Map<Id, number>([[q, 0]]);
    let n = 0;
    // To the right, then the left, then further out.
    for (const m of mates) if (!seen.has(m)) { seen.add(m); seats.set(m, n % 2 ? -(n + 1) / 2 : n / 2 + 1); n++; }
    for (const c of kids) seen.add(c.id);
    const block: Block = { at: [], from: [], to: [] }, xs = [...seats.values()].map((i) => i * wide);
    for (const [m, i] of seats) {
      block.at.push({ id: m, x: i * wide, row });
      if (i) pair(q, m, q, kids.some((c) => c.father === m || c.mother === m), Math.abs(i) > 1);
    }
    block.from[row] = Math.min(...xs) - half(row);
    block.to[row] = Math.max(...xs) + half(row);
    if (!kids.length) return block;
    const knot = new Map(kids.map((c) => { const o = c.father === q ? c.mother : c.father, i = o !== null ? seats.get(o) : undefined; return [c.id, i === undefined ? 0 : knotX(0, i * wide, 0)]; }));
    kids.sort((a, b) => knot.get(a.id)! - knot.get(b.id)! || a.born - b.born);
    const down: Block = { at: [], from: [], to: [] }, roots: number[] = [];
    for (const c of kids) {
      const b = build(c.id, row + 1);
      let dx = 0;
      b.from.forEach((x, r) => { if (down.to[r] !== undefined) dx = Math.max(dx, down.to[r] + GAP - x); });
      if (roots.length) dx = Math.max(dx, roots[roots.length - 1] + 60);
      for (const a of b.at) down.at.push({ ...a, x: a.x + dx });
      b.from.forEach((x, r) => { down.from[r] = Math.min(down.from[r] ?? Infinity, x + dx); down.to[r] = Math.max(down.to[r] ?? -Infinity, b.to[r] + dx); });
      roots.push(dx);
    }
    const dx = kids.reduce((v, c) => v + knot.get(c.id)!, 0) / kids.length - (roots[0] + roots[roots.length - 1]) / 2;
    for (const a of down.at) block.at.push({ ...a, x: a.x + dx });
    down.from.forEach((x, r) => { block.from[r] = x + dx; block.to[r] = down.to[r] + dx; });
    // One rail for each couple, at heights that never make two of them cross.
    const groups: { knot: number; ids: Id[]; x1: number; x2: number; level: number }[] = [];
    kids.forEach((c, i) => {
      const x = roots[i] + dx, k = knot.get(c.id)!;
      let g = groups[groups.length - 1];
      if (!g || g.knot !== k) groups.push((g = { knot: k, ids: [], x1: k, x2: k, level: 0 }));
      g.ids.push(c.id); g.x1 = Math.min(g.x1, x); g.x2 = Math.max(g.x2, x);
    });
    for (let i = 1; i < groups.length; i++) groups[i].level = groups[i - 1].x2 > groups[i].knot ? groups[i - 1].level - 1 : groups[i].x1 < groups[i - 1].knot ? groups[i - 1].level + 1 : 0;
    const low = Math.min(...groups.map((g) => g.level));
    for (const g of groups) for (const c of g.ids) hung.push([c, RAIL + (row ? 0 : ROOM) + Math.min(2, g.level - low) * STEP]);
    return block;
  };
  // Anybody they came from, or grew up with, has a place already.
  const me = P(s, id), above: Id[][] = [[id]];
  for (let row = 1; row <= UP; row++) {
    const line: Id[] = [];
    for (const q of above[row - 1]) for (const x of [P(s, q).father, P(s, q).mother]) if (x !== null && !seen.has(x)) { seen.add(x); line.push(x); }
    above.push(line);
  }
  const sibs = s.people.filter((p) => !seen.has(p.id) && ((me.father !== null && p.father === me.father) || (me.mother !== null && p.mother === me.mother))).sort((a, b) => a.born - b.born);
  for (const p of sibs) seen.add(p.id);
  const mine = build(id, 0);
  for (const a of mine.at) put(a.id, a.x, a.row);
  for (const [c, rail] of hung) hang(c, rail);

  // ---- whoever they grew up with: the older ones on the left, and half brothers and sisters furthest out, on the side of the parent they share ----
  const full = (p: (typeof sibs)[number]) => p.father === me.father && p.mother === me.mother;
  const left = [...sibs.filter((p) => !full(p) && me.father !== null && p.father === me.father), ...sibs.filter((p) => full(p) && p.born < me.born)].reverse();
  const right = [...sibs.filter((p) => full(p) && p.born >= me.born), ...sibs.filter((p) => !full(p) && !(me.father !== null && p.father === me.father))];
  const beside = (list: typeof sibs, edge: number, d: number) => list.forEach((p, i) => { put(p.id, edge + d * (GAP + 36 + i * 84), 0); sizes.set(p.id, SIZE[2]); });
  beside(left, mine.from[0], -1);
  beside(right, mine.to[0], 1);

  // ---- where they came from ----------------------------------------------------
  for (let row = 1; row <= UP; row++) {
    const sets: { ids: Id[]; want: number }[] = [], placed = new Set<Id>();
    for (const q of above[row - 1]) {
      const p = P(s, q), ids = [p.father, p.mother].filter((x): x is Id => x !== null && above[row].includes(x) && !placed.has(x));
      for (const x of ids) placed.add(x);
      if (ids.length) sets.push({ ids, want: spots.get(q)!.x });
    }
    const xs = settle(sets.map((g) => g.want), sets.map((g) => g.ids.length * SPOUSE + GAP));
    sets.forEach((g, i) => {
      g.ids.forEach((q, k) => put(q, xs[i] + (k - (g.ids.length - 1) / 2) * SPOUSE, -row));
      if (g.ids.length > 1) pair(g.ids[0], g.ids[1], g.ids[0], true);
    });
    for (const q of above[row - 1]) hang(q, RAIL, [P(s, q).father, P(s, q).mother].some((x) => x !== null && spots.has(x) && !above[row].includes(x)));
  }
  for (const p of sibs) hang(p.id, full(p) ? RAIL : RAIL - STEP);
  return { spots, crests: new Map(), branches, couples, twigs: new Map(), sizes };
}
