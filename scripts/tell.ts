import { createRealm, step } from "../src/sim/sim";
import { living, livingHouses, yearOf } from "../src/sim/realm";
// npm run tell -- <seed> <years> [min heat]
const [seed = 7, years = 60, heat = 0] = process.argv.slice(2).map(Number);
const s = createRealm(seed);
const plain = (t: string) => t.replace(/\[[phr]\d+\|([^\]]+)\]/g, "$1");
const show = (es: typeof s.log) => es.forEach((e) => e.heat >= heat && console.log(`${yearOf(s, e.t)}  ${e.type.padEnd(11)} ${e.heat.toFixed(1).padStart(4)} ${e.secret ? "(secret) " : ""}${plain(e.text)}${e.causes.length ? `  <${e.causes.map((c) => s.log[c].type).join(",")}>` : ""}`));
show(s.log);
while (s.t < years * 12) show(step(s));
console.log(`\n${s.reigns.map((r) => `${s.people[r.who].name} ${r.epithet ?? ""} (${s.houses[r.house].name}) ${yearOf(s, r.start)}-${r.end ? yearOf(s, r.end) : ""}`).join("\n")}`);
console.log(`living ${living(s).length}, houses ${livingHouses(s).length}, events ${s.log.length}, sagas:\n${s.sagas.map((g) => "  " + g.title).join("\n")}`);
