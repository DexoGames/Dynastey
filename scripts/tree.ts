import { createRealm, step } from "../src/sim/sim";
import { computeLayout, SPOUSE } from "../src/stage/layout";
// How steady and compact is the tree? npx tsx scripts/tree.ts
let clash = 0, apart = 0, pairs = 0, far = 0, branches = 0, n = 0, jump = 0, moved = 0, big = 0, ms = 0; const width: number[] = [];
for (let k = 1; k <= 12; k++) {
  const s = createRealm(k * 97), sides = new Map<number, number>(); let last: ReturnType<typeof computeLayout> | null = null;
  while (s.t < 3000) {
    step(s); if (s.t % 12) continue;
    const t0 = performance.now(), L = computeLayout(s, sides); ms += performance.now() - t0; n++;
    const xs = [...L.spots.values()];
    for (let i = 0; i < xs.length; i++) for (let j = 0; j < i; j++) if (Math.abs(xs[i].x - xs[j].x) < 40 && Math.abs(xs[i].y - xs[j].y) < 60) clash++;
    for (const c of L.couples) if (c.kids) { pairs++; const a = L.spots.get(c.a)!, b = L.spots.get(c.b)!; if (Math.abs(a.x - b.x) > SPOUSE * 1.1) apart++; }
    for (const b of L.branches) { branches++; if (b.far) far++; }
    const live = s.people.filter((p) => L.spots.has(p.id) && p.died === null).map((p) => L.spots.get(p.id)!.x); width.push(Math.max(...live) - Math.min(...live));
    if (last) { const both = s.people.filter((p) => p.died === null && last!.spots.has(p.id) && L.spots.has(p.id)); const d = both.map((p) => L.spots.get(p.id)!.x - last!.spots.get(p.id)!.x), m = [...d].sort((a, b) => a - b)[d.length >> 1]; for (const v of d) { moved++; jump += Math.abs(v - m); if (Math.abs(v - m) > 400) big++; } }
    last = L;
  }
}
width.sort((a, b) => a - b);
console.log(`layouts ${n}, ${(ms / n).toFixed(2)}ms each   overlaps ${clash}   parents not adjacent ${apart}/${pairs} (${((apart / pairs) * 100).toFixed(1)}%)   far lines ${((far / branches) * 100).toFixed(0)}%`);
console.log(`living width median ${width[width.length >> 1].toFixed(0)}, p90 ${width[Math.floor(width.length * 0.9)].toFixed(0)}   yearly shift ${(jump / moved).toFixed(1)}px, over 400px ${((big / moved) * 100).toFixed(2)}%`);
