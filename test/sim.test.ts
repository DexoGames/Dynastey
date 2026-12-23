import { describe, expect, it } from "vitest";
import { createRealm, fork, step } from "../src/sim/sim";
import { ageOf, P } from "../src/sim/realm";
import { computeLayout } from "../src/stage/layout";
import type { Realm } from "../src/sim/types";

const run = (seed: number, months: number) => { const r = createRealm(seed); while (r.t < months) step(r); return r; };
const facts = (r: Realm) => JSON.stringify([r.log, r.people, r.reigns, r.houses]);

describe("the realm", () => {
  it("tells the same story twice from the same seed", () => {
    expect(facts(run(77, 1200))).toBe(facts(run(77, 1200)));
    expect(facts(run(77, 1200))).not.toBe(facts(run(78, 1200)));
  });

  it("can be forked mid-story without the copies touching", () => {
    const a = run(5, 900), before = facts(a), b = fork(a);
    while (b.t < 1500) step(b);
    expect(facts(a)).toBe(before);
    while (a.t < 1500) step(a);
    expect(facts(a)).toBe(facts(b));
  });

  it("survives a save and load", () => {
    const a = run(9, 700), b = JSON.parse(JSON.stringify(a)) as Realm;
    while (a.t < 1400) { step(a); step(b); }
    expect(facts(b)).toBe(facts(a));
  });
});

describe("two and a half centuries, many times over", () => {
  const realms = Array.from({ length: 25 }, (_, i) => run(1000 + i * 17, 3000));

  it("never empties the palace", () => {
    for (const r of realms) {
      expect(r.people.filter((p) => p.died === null).length).toBeGreaterThan(3);
      expect(r.reigns.length).toBeGreaterThan(4);
    }
  });

  it("only marries adults", () => {
    for (const r of realms) for (const u of r.unions) for (const id of [u.a, u.b]) expect((u.start - P(r, id).born) / 12).toBeGreaterThanOrEqual(16);
  });

  it("only lets causes point backwards", () => {
    for (const r of realms) for (const e of r.log) for (const c of e.causes) expect(c).toBeLessThan(e.id);
  });

  it("never leaves a hole in the prose", () => {
    for (const r of realms) for (const e of r.log) expect(e.text).not.toMatch(/\b(undefined|NaN|null)\b|\{\w+\}/);
  });

  it("keeps the dead quiet", () => {
    for (const r of realms) for (const p of r.people) {
      if (p.died === null) continue;
      expect(p.died).toBeGreaterThanOrEqual(p.born);
      expect(ageOf(r, p)).toBeLessThan(115);
    }
  });
});

describe("the tree", () => {
  it("places everyone alive, and nobody on top of anybody else", () => {
    for (const seed of [3, 21, 404, 9001]) {
      const r = createRealm(seed), sides = new Map<number, number>();
      while (r.t < 3000) {
        step(r);
        if (r.t % 50) continue;
        const { spots } = computeLayout(r, sides);
        for (const p of r.people) if (p.died === null) expect(spots.has(p.id)).toBe(true);
        const xs = [...spots.values()];
        for (const s of xs) expect(Number.isFinite(s.x + s.y)).toBe(true);
        for (let i = 0; i < xs.length; i++) for (let j = 0; j < i; j++) expect(Math.abs(xs[i].x - xs[j].x) > 40 || Math.abs(xs[i].y - xs[j].y) > 60).toBe(true);
      }
    }
  });
});
