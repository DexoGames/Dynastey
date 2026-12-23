import { createRealm, step } from "../src/sim/sim";
import { adult, DRIVES, livingHouses, P } from "../src/sim/realm";
import { manner } from "../src/sim/nature";
// Are people different, do traits run in families, do houses have a character? npx tsx scripts/people.ts
const corr = (xs: [number, number][]) => { const m = (i: 0 | 1) => xs.reduce((a, x) => a + x[i], 0) / xs.length, a = m(0), b = m(1); let n = 0, p = 0, q = 0; for (const x of xs) { n += (x[0] - a) * (x[1] - b); p += (x[0] - a) ** 2; q += (x[1] - b) ** 2; } return n / Math.sqrt(p * q); };
const kin: [number, number][] = [], nat: [number, number][] = [], mate: [number, number][] = [], tut: [number, number][] = [], drift: number[] = [], within: number[] = [], between: number[] = [], strong: number[] = []; let odd = 0, n = 0;
for (let k = 1; k <= 24; k++) {
  const s = createRealm(k * 131);
  while (s.t < 3000) {
    step(s);
    if (s.t % 300 === 0) for (const h of livingHouses(s)) { const us = s.people.filter((p) => p.died === null && p.house === h.id && adult(s, p)); if (us.length < 3) continue; for (const d of DRIVES) { const m = us.reduce((a, p) => a + p.drives[d], 0) / us.length; between.push(m); within.push(...us.map((p) => p.drives[d] - m)); } }
  }
  if (k < 5) console.log(livingHouses(s).map((h) => `${h.name}: ${manner(h, 2).map((t) => t.label).join(", ") || "plain"}`).join("  |  "));
  for (const p of s.people) {
    if (!p.grown) continue;
    strong.push(DRIVES.filter((d) => Math.abs(p.drives[d] - 0.5) > 0.3).length);
    for (const d of DRIVES) drift.push(Math.abs(p.drives[d] - p.nature[d]));
    if (p.mother === null || p.father === null) continue;
    n++;
    if (DRIVES.some((d) => Math.abs(p.drives[d] - (P(s, p.mother!).drives[d] + P(s, p.father!).drives[d]) / 2) > 0.5)) odd++;
    for (const d of DRIVES) { const m = (P(s, p.mother).drives[d] + P(s, p.father).drives[d]) / 2; kin.push([m, p.drives[d]]); nat.push([m, p.nature[d]]); mate.push([P(s, p.mother).drives[d], P(s, p.father).drives[d]]); }
    for (const t of p.taught) tut.push([P(s, t.by).drives[t.drive] - 0.5, p.drives[t.drive] - p.nature[t.drive]]);
  }
}
const mean = (x: number[]) => x.reduce((a, b) => a + b, 0) / x.length, sd = (x: number[]) => Math.sqrt(mean(x.map((v) => (v - mean(x)) ** 2)));
console.log(`strong traits each ${mean(strong).toFixed(1)}   parent-child: born ${corr(nat).toFixed(2)}, grown ${corr(kin).toFixed(2)}   life moves a trait by ${mean(drift).toFixed(3)}   follows teacher ${corr(tut).toFixed(2)}`);
console.log(`spread between houses ${sd(between).toFixed(3)}, inside them ${sd(within).toFixed(3)}   radically unlike their parents in something: ${((odd / n) * 100).toFixed(0)}%`);
