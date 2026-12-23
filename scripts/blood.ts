import { createRealm, step } from "../src/sim/sim";
import { adult, alive, P } from "../src/sim/realm";

/** How children come into the world, who knows about it, and what comes of it. Pass a seed to read the stories. */
const N = 40, YEARS = 250, one = Number(process.argv[2]);
const c: Record<string, number> = {}, bump = (k: string, n = 1) => (c[k] = (c[k] ?? 0) + n), ages: number[] = [];
const strip = (x: string) => x.replace(/\[[phr]\d+\|([^\]]+)\]/g, "$1");
for (let k = 1; k <= (one ? 1 : N); k++) {
  const s = createRealm(one || k * 7919);
  while (s.t < YEARS * 12) step(s);
  for (const e of s.log) if (!e.quiet && ["birth", "lovechild", "hint", "owned", "reveal", "confess", "whisper", "rumour", "legitimise", "exposed", "affair", "newhouse", "war"].includes(e.type)) bump(e.type);
  for (const x of s.secrets) if (x.kind === "bastard") {
    const p = P(s, x.subject), e = s.log.find((q) => q.was?.child === p.id);
    bump("HIDDEN"); bump(p.trueMother !== null || (p.raised && p.raised.mother !== p.mother) ? "=raised by another family" : s.log[x.event].type === "lovechild" ? "=father not named" : "=passed off as the husband's");
    bump(e ? "+came out" : !x.open && p.died !== null && x.told && s.log.some((q) => q.type === "hint" && q.who[1] === p.id && q.t >= p.died!) ? "+told at the grave" : !x.open && s.log.some((q) => q.type === "owned" && q.who[1] === p.id) ? "+stood by" : alive(p) ? "+still open" : adult(s, p) ? "+never known" : "+died young");
    if (e) ages.push((e.t - p.born) / 12);
    if (!x.told) bump("+audience never told");
    if (p.crowned !== null) bump("+crowned");
    if (one) {
      console.log(`\n${p.name}, really ${P(s, x.other!).name}'s`);
      for (const q of s.log) if (q.id >= x.event && q.who.includes(p.id) && (q.id === x.event || ["hint", "whisper", "reveal", "owned", "confess", "rumour", "lovechild", "legitimise", "claim", "challenge", "coronation", "homecoming", "blackmail"].includes(q.type) || (q.how && q.who[0] === p.id))) console.log(`  ${s.startYear + Math.floor(q.t / 12)} ${q.quiet ? "(unseen) " : ""}${strip(q.text)}`);
    }
  }
}
ages.sort((a, b) => a - b);
if (!one) console.log(Object.entries(c).map(([k, v]) => `${k} ${(v / N).toFixed(1)}`).join(", "), `\nage when it came out: median ${ages[ages.length >> 1]?.toFixed(0)}, p10 ${ages[Math.floor(ages.length * 0.1)]?.toFixed(0)}, p90 ${ages[Math.floor(ages.length * 0.9)]?.toFixed(0)}`);
