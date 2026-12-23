import { createRealm, step } from "../src/sim/sim";
import { livingHouses, P } from "../src/sim/realm";
import { authority, holdings, schisms, vacant } from "../src/sim/land";
import { lineOfSuccession } from "../src/sim/succession";

/** Is power contested by different houses, or kept in one family? Pass a seed to read a realm's fight for land. */
const one = Number(process.argv[2]), N = one ? 1 : 30, c: Record<string, number> = {}, bump = (k: string, n = 1) => (c[k] = (c[k] ?? 0) + n);
const avg: Record<string, number[]> = {}, note = (k: string, v: number) => (avg[k] ??= []).push(v);
const strip = (x: string) => x.replace(/\[[phr]\d+\|([^\]]+)\]/g, "$1");
for (let k = 1; k <= N; k++) {
  const s = createRealm(one || k * 7919);
  const seen = new Set<number>(), split = new Map<number, number>();
  while (s.t < 3000) {
    step(s);
    for (const t of s.threads) if (t.kind === "war" && !seen.has(t.id)) {
      seen.add(t.id); bump("wars"); bump("  " + t.reason);
      bump(new Set(t.sides.map((x) => P(s, x.claimant).house)).size > 1 ? "between houses" : "inside one house");
    }
    if (schisms(s).length) bump("years with two crowns", 1 / 12);
    if (schisms(s).length > 1) bump("years with three", 1 / 12);
    for (const t of schisms(s)) split.set(t.id, t.id);
    if (s.t % 12 || s.monarch === null) continue;
    const king = P(s, s.monarch), hs = livingHouses(s), n = hs.map((h) => holdings(s, h.id).length).sort((a, b) => b - a), line = lineOfSuccession(s);
    note("heirs in line", line.length); note("houses", hs.length); note("houses with land", n.filter(Boolean).length); note("royal regions", holdings(s, king.house).length);
    note("biggest house regions", n[0]); note("empty regions", vacant(s).length); note("unrest", s.regions.reduce((a, r) => a + r.unrest, 0) / s.regions.length); note("authority", authority(s));
    note("royal house strongest", Number(hs.every((h) => h.power <= hs.find((q) => q.id === king.house)!.power)));
  }
  for (const e of s.log) if (["unite", "extinct", "cadet", "newhouse", "raid", "seize", "revolt", "grant", "decree", "secede", "kneel", "defect"].includes(e.type)) bump(e.type);
  bump("land changing hands", s.log.reduce((n, e) => n + (e.land?.length ?? 0), 0));
  let last = -1; for (const r of s.reigns) { bump("reigns"); if (r.house !== last && last >= 0) bump("crown changes house"); last = r.house; }
  if (one) for (const e of s.log) if (e.land || ["secede", "kneel", "war", "warend", "defect", "coronation"].includes(e.type)) console.log(`${s.startYear + Math.floor(e.t / 12)} ${e.type.padEnd(10)} ${strip(e.text)}${e.land ? `  (${e.land.map((l) => `${s.regions[l.region].name} to ${l.to === null ? "nobody" : s.houses[l.to].name}`).join(", ")})` : ""}`);
}
console.log(Object.entries(c).map(([k, v]) => `${k} ${(v / N).toFixed(1)}`).join(", "));
console.log(Object.entries(avg).map(([k, v]) => `${k} ${(v.reduce((a, b) => a + b, 0) / v.length).toFixed(2)}`).join(", "));
