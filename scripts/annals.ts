import { createRealm, step } from "../src/sim/sim";
import { H, P, yearOf } from "../src/sim/realm";
import { annals } from "../src/sim/annals";

/** Read the history of every house in a realm. npx tsx scripts/annals.ts 7 */
const s = createRealm(+(process.argv[2] ?? 7)), plain = (t: string) => t.replace(/\[[phr]\d+\|([^\]]+)\]/g, "$1");
while (s.t < 3000) step(s);
for (const h of s.houses) {
  const a = annals(s, h.id);
  console.log(`\n${h.name.toUpperCase()} ${yearOf(s, h.founded)}-${h.fallen !== null ? yearOf(s, h.fallen) : ""}\n${plain(a.story)}\n  led by ${a.heads.map((x) => P(s, x.who).name).join(", ")}\n  land ${h.land.join("")}\n  enemies ${a.foes.map((x) => H(s, x).name).join(", ")}  branches ${a.branches.map((x) => H(s, x).name).join(", ")}  took in ${a.took.map((x) => H(s, x).name).join(", ")}`);
  for (const e of a.marks) console.log(`  ${yearOf(s, e.t)} ${e.type.padEnd(10)} ${plain(e.text)}`);
}
