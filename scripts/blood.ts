import { createRealm, step } from "../src/sim/sim";
import { alive, P, ageOf, adult } from "../src/sim/realm";

/** How children come into the world, who knows about it, and what comes of it. */
const N = 40, YEARS = 250;
const c: Record<string, number> = {}, bump = (k: string, n = 1) => (c[k] = (c[k] ?? 0) + n);
for (let k = 1; k <= N; k++) {
  const s = createRealm(k * 7919);
  while (s.t < YEARS * 12) step(s);
  for (const e of s.log) if (!e.quiet && ["birth", "lovechild", "reveal", "confess", "whisper", "rumour", "legitimise", "exposed", "affair", "newhouse", "war"].includes(e.type)) bump(e.type);
  for (const x of s.secrets) if (x.kind === "bastard") {
    const p = P(s, x.subject), out = !x.open;
    bump("hidden"); bump(out ? "came out" : alive(p) ? "still open" : adult(s, p) ? "taken to the grave" : "died young");
    if (p.crowned !== null) bump("crowned");
  }
}
console.log(Object.entries(c).map(([k, v]) => `${k} ${(v / N).toFixed(1)}`).join(", "));
void ageOf;
