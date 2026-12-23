import { createRealm, step } from "../src/sim/sim";
import { H, headOf, livingHouses, P } from "../src/sim/realm";
import { lineOfSuccession } from "../src/sim/succession";

/** Is the throne contested by different houses, or kept in one family? */
const N = 30, c: Record<string, number> = {}, bump = (k: string, n = 1) => (c[k] = (c[k] ?? 0) + n);
let months = 0, own = 0, heirs = 0, top = 0, n = 0, fam = 0;
for (let k = 1; k <= N; k++) {
  const s = createRealm(k * 7919);
  let seen = new Set<number>();
  while (s.t < 3000) {
    step(s); months++;
    for (const t of s.threads) if (t.kind === "war" && !seen.has(t.id)) {
      seen.add(t.id); bump("wars"); bump("war: " + t.reason);
      const hs = new Set(t.sides.map((x) => P(s, x.claimant).house));
      bump(hs.size > 1 ? "between houses" : "inside one house"); bump("sides", t.sides.length);
    }
    if (s.t % 12 === 0 && s.monarch !== null) {
      n++; const k = P(s, s.monarch), line = lineOfSuccession(s); heirs += line.length; own += line.filter((i) => P(s, i).house === k.house).length;
      const ps = livingHouses(s).map((h) => h.power).sort((a, b) => b - a), all = ps.reduce((a, b) => a + b, 0); top += H(s, k.house).power / all;
      fam += s.people.filter((p) => p.died === null && p.standing !== "away" && p.house === k.house).length / s.people.filter((p) => p.died === null && p.standing !== "away").length;
      bump("royal house is strongest", H(s, k.house).power >= ps[0] ? 1 / 250 : 0);
    }
  }
  for (const e of s.log) if (["unite", "extinct", "cadet", "newhouse", "inherit"].includes(e.type)) bump(e.type);
  let last = -1; for (const r of s.reigns) { bump("reigns"); if (r.house !== last && last >= 0) bump("crown changes house"); last = r.house; }
  void headOf;
}
console.log(Object.entries(c).map(([k, v]) => `${k} ${(v / N).toFixed(2)}`).join(", "));
console.log(`heirs in line ${(heirs / n).toFixed(1)}, of the royal house ${(own / n).toFixed(1)}; royal share of power ${(top / n).toFixed(2)}, of people at court ${(fam / n).toFixed(2)}`);
