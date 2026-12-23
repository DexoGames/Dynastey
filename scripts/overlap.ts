import { createRealm, step } from "../src/sim/sim";
import { computeLayout } from "../src/stage/layout";
let bad = 0, n = 0; const why: Record<string, number> = {};
for (let seed = 1; seed <= 20; seed++) {
  const r = createRealm(seed), sides = new Map<number, number>();
  while (r.t < 3000) { step(r); if (r.t % 25) continue; n++;
    const { spots, couples } = computeLayout(r, sides); const xs = [...spots];
    let hit = false;
    for (let i = 0; i < xs.length; i++) for (let j = 0; j < i; j++) { const [a, p] = xs[i], [b, q] = xs[j];
      if (Math.abs(p.x - q.x) <= 40 && Math.abs(p.y - q.y) <= 60) { hit = true; const A = r.people[a], B = r.people[b];
        const root = (id: number): number => { const z = r.people[id]; const m = z.father ?? z.mother; return m === null ? z.birthHouse : root(m); };
        const sa = Math.sign(sides.get(root(a)) ?? 9), sb = Math.sign(sides.get(root(b)) ?? 9);
        const k = `${sa},${sb} couple:${couples.some((u) => (u.a === a && u.b === b) || (u.a === b && u.b === a))} dead:${+(A.died !== null) + +(B.died !== null)}`; why[k] = (why[k] ?? 0) + 1; } }
    if (hit) bad++; } }
console.log(bad, "of", n, why);
