// How long feuds and independent lords last: npx tsx scripts/lords.ts
import { createRealm, step } from "../src/sim/sim";
import { livingHouses, headOf, threadsOf } from "../src/sim/realm";
import type { ThreadOf } from "../src/sim/types";
const N = 30; let n = 0, fr = 0, free = 0, anyFree = 0, months = 0, act = 0, anyFeud = 0, dukes = 0, lords = 0; const len: number[] = [], gen: number[] = [], dead: number[] = [], how: Record<string, number> = {}, ev: Record<string, number> = {}, spell: number[] = [];
for (let i = 1; i <= N; i++) { const s = createRealm(i * 7919); const seen = new Map<number, ThreadOf<"feud">>(); const start = new Map<number, number>();
  for (let m = 0; m < 3000; m++) { step(s); months++;
    const f = threadsOf(s, "feud"); act += f.length; if (f.length) anyFeud++;
    for (const t of f) seen.set(t.id, t);
    for (const [id, t] of seen) if (!f.includes(t)) { seen.delete(id); n++; len.push((s.t - t.start) / 12); gen.push(Math.max(t.heads[0].length, t.heads[1].length)); dead.push(t.lost[0] + t.lost[1]); }
    const hs = livingHouses(s), k = hs.filter((h) => h.free !== null); free += k.length; if (k.length) anyFree++;
    for (const h of hs) { if (h.free !== null && !start.has(h.id)) { start.set(h.id, s.t); fr++; } if (h.free === null && start.has(h.id)) { spell.push((s.t - start.get(h.id)!) / 12); start.delete(h.id); } }
    for (const h of hs) { const p = headOf(s, h.id); if (!p || p.id === s.monarch) continue; if (p.rank === "duke") dukes++; else if (p.rank === "lord") lords++; } }
  for (const e of s.log) if (["duke", "unbound", "feud", "peace", "kneel", "secede", "raid", "war", "inherit", "wedding", "newhouse", "extinct"].includes(e.type)) ev[e.type] = (ev[e.type] ?? 0) + 1 / N;
  for (const e of s.log) if (e.type === "peace") { const t = e.text; const k = /wedding/.test(t) ? "wed" : /shake|make peace/.test(t) ? "talk" : /gone|outlived/.test(t) ? "gone" : "time"; how[k] = (how[k] ?? 0) + 1 / N; } }
const q = (x: number[], p: number) => [...x].sort((a, b) => a - b)[Math.floor(x.length * p)] ?? 0, a = (x: number[]) => x.reduce((p, c) => p + c, 0) / Math.max(1, x.length);
console.log("feuds/game", (n / N).toFixed(1), "running at once", (act / months).toFixed(2), "any", (anyFeud / months).toFixed(2), "| years med", q(len, .5).toFixed(0), "p90", q(len, .9).toFixed(0), "| heads avg", a(gen).toFixed(2), "3+ generations/game", (gen.filter((x) => x >= 3).length / N).toFixed(1), "| dead", a(dead).toFixed(2), "| ends", Object.fromEntries(Object.entries(how).map(([k, v]) => [k, +v.toFixed(1)])));
console.log("free lords at once", (free / months).toFixed(2), "any", (anyFree / months).toFixed(2), "spells/game", (fr / N).toFixed(1), "years med", q(spell, .5).toFixed(0), "| dukes", (dukes / months).toFixed(2), "lords", (lords / months).toFixed(2));
console.log(Object.fromEntries(Object.entries(ev).map(([k, v]) => [k, +v.toFixed(1)])));
