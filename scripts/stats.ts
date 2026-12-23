import { createRealm, step } from "../src/sim/sim";
import { living, livingHouses, ageOf } from "../src/sim/realm";
// Balance check over many seeds: npx tsx scripts/stats.ts [seeds] [years]
const [n = 40, years = 250] = process.argv.slice(2).map(Number);
const tot: Record<string, number> = {}; const how: Record<string, number> = {}; const saga: Record<string, number> = {};
const pop: number[] = [], hs: number[] = [], reigns: number[] = [], ev: number[] = [], dyn: number[] = [], wars: number[] = []; let caused = 0, all = 0, maxPop = 0, minPop = 99, interreg = 0;
const t0 = performance.now();
for (let k = 1; k <= n; k++) {
  const s = createRealm(k * 7919);
  let w = 0;
  while (s.t < years * 12) { step(s); if (s.monarch === null) interreg++; if (s.t % 60 === 0) { const l = living(s).length; pop.push(l); maxPop = Math.max(maxPop, l); minPop = Math.min(minPop, l); hs.push(livingHouses(s).length); } }
  for (const e of s.log) { tot[e.type] = (tot[e.type] ?? 0) + 1; if (e.heat > 3) { all++; if (e.causes.length) caused++; } if (e.how) how[e.how] = (how[e.how] ?? 0) + 1; if (e.type === "war") w++; }
  for (const g of s.sagas) { const c = g.key.split("-")[0]; saga[c] = (saga[c] ?? 0) + 1; }
  wars.push(w); reigns.push(s.reigns.length); ev.push(s.log.length); dyn.push(s.reigns.filter((r, i) => i && r.house !== s.reigns[i - 1].house).length);
  for (const p of s.people) for (const u of s.unions) if ((u.a === p.id || u.b === p.id) && u.start - p.born < 18 * 12) throw new Error("underage marriage " + ageOf(s, p));
}
const avg = (x: number[]) => +(x.reduce((a, b) => a + b, 0) / x.length).toFixed(1);
const per = (o: Record<string, number>) => Object.entries(o).sort((a, b) => b[1] - a[1]).map(([a, b]) => `${a} ${(b / n).toFixed(1)}`).join(", ");
console.log(`pop avg ${avg(pop)} (${minPop}-${maxPop})  houses ${avg(hs)}  events ${avg(ev)}  reigns ${avg(reigns)}  dynasty changes ${avg(dyn)}  wars ${avg(wars)}  months without monarch ${(interreg / n).toFixed(0)}`);
console.log(`with a cause: ${((caused / all) * 100).toFixed(0)}% of notable events;  ${((performance.now() - t0) / n).toFixed(0)}ms per run\n`);
console.log("events:", per(tot), "\n\ndeaths:", per(how), "\n\nsagas:", per(saga));
