import { createRealm, step } from "../src/sim/sim";
import { biography, madeBy } from "../src/sim/biography";
import { P, traitsOf } from "../src/sim/realm";
// Read some life stories. npx tsx scripts/lives.ts 7
const s = createRealm(+(process.argv[2] ?? 7)); while (s.t < 1900) step(s);
const plain = (t: string) => t.replace(/\[[phr]\d+\|([^\]]+)\]/g, "$1");
const pool = s.people.filter((p) => p.fame > 3).slice(-26);
for (const p of pool) console.log(`${p.name}${p.died === null ? "" : " +"} (${traitsOf(p, 3).map((t) => { const m = madeBy(s, p, t.drive, t.high); return t.label + (m ? ` < ${"who" in m ? `${m.how} ${P(s, m.who).name}` : "life"}` : ""); }).join(", ")}): ${plain(biography(s, p.id, s.log))}`);
