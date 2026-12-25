import { createRealm, step } from "../src/sim/sim";
import { computeLayout, weigh } from "../src/stage/layout";
import { stake } from "../src/sim/acts";
import { ageOf } from "../src/sim/realm";
// How crowded does it get, and who is taking up the room? npx tsx scripts/crowd.ts
const pop: number[] = [], drawn: number[] = [], dull: number[] = [], wide: number[] = [], why: Record<string, number> = {}; let born = 0, came = 0, wars = 0, warMonths = 0;
const N = 30, by: number[][] = [[], [], [], [], []];
for (let k = 1; k <= N; k++) {
  const s = createRealm(k * 7919), sides = new Map<number, number>(), small = new Map<number, number>();
  while (s.t < 3000) {
    step(s);
    if (s.threads.some((t) => t.kind === "war")) warMonths++;
    if (s.t % 24) continue;
    const live = s.people.filter((p) => p.died === null), L = computeLayout(s, sides, undefined, weigh(s, small, new Set())), xs = live.map((p) => L.spots.get(p.id)?.x).filter((x): x is number => x !== undefined);
    pop.push(live.length); by[Math.min(4, Math.floor(s.t / 600))].push(live.length); drawn.push(L.spots.size); wide.push(Math.max(...xs) - Math.min(...xs));
    dull.push(live.filter((p) => stake(s, p.id) < 0.2 && p.fame < 2 && ageOf(s, p) > 16).length);
  }
  born += s.log.filter((e) => e.type === "birth" || e.type === "lovechild").length; came += s.people.filter((p) => p.mother === null).length;
  for (const e of s.log) if (e.type === "war") { wars++; const c = e.causes.map((q) => s.log[q]?.type).join("+") || "none"; why[c] = (why[c] ?? 0) + 1; }
}
const q = (x: number[], f: number) => [...x].sort((a, b) => a - b)[Math.floor(x.length * f)], m = (x: number[]) => (x.reduce((a, b) => a + b, 0) / x.length).toFixed(1);
console.log(`living  mean ${m(pop)}  median ${q(pop, 0.5)}  p90 ${q(pop, 0.9)}  max ${q(pop, 0.999)}   by fifty years: ${by.map(m).join(" ")}`);
console.log(`on the tree  median ${q(drawn, 0.5)}  p90 ${q(drawn, 0.9)}   width of the living  median ${q(wide, 0.5).toFixed(0)}  p90 ${q(wide, 0.9).toFixed(0)}   grown nobodies  mean ${m(dull)}  p90 ${q(dull, 0.9)}`);
console.log(`born ${(born / N).toFixed(0)}  arrived ${(came / N).toFixed(0)}   wars ${(wars / N).toFixed(1)}, ${((warMonths / N / 3000) * 100).toFixed(0)}% of the time   from ${Object.entries(why).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, v]) => `${k} ${(v / N).toFixed(1)}`).join(", ")}`);
