import { describe, expect, it } from "vitest";
import { createRealm, fork, step } from "../src/sim/sim";
import { ageOf, DRIVES, H, headOf, isParent, livingHouses, P, siblings } from "../src/sim/realm";
import { crownOver, holdings, schisms } from "../src/sim/land";
import { biography } from "../src/sim/biography";
import { computeLayout, SPOUSE } from "../src/stage/layout";
import type { Realm } from "../src/sim/types";

const run = (seed: number, months: number) => { const r = createRealm(seed); while (r.t < months) step(r); return r; };
const facts = (r: Realm) => JSON.stringify([r.log, r.people, r.reigns, r.houses, r.regions]);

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

  const plain = (x: string) => x.replace(/\[[ph]\d+\|([^\]]+)\]/g, "$1");
  it("can be read at a glance", () => {
    for (const r of realms) for (const e of r.log) if (e.type !== "prophecy") expect(plain(e.text).length, plain(e.text)).toBeLessThan(125);
    const all = realms.flatMap((r) => r.log.map((e) => plain(e.text).length));
    expect(all.reduce((a, b) => a + b, 0) / all.length).toBeLessThan(55);
  });

  it("can sum up anybody's life in a few lines", () => {
    for (const r of realms.slice(0, 8)) for (const p of r.people) {
      const t = plain(biography(r, p.id, r.log));
      expect(t).not.toMatch(/undefined|NaN|null|[{}]|\.\./);
      expect(t.length, t).toBeLessThan(230);
    }
  });

  it("never lets a summary mention what has not been shown", () => {
    const r = realms[3], told = r.log.slice(0, 400);
    for (const p of r.people.filter((q) => q.born < told[399].t).slice(0, 60)) {
      const names = [...biography(r, p.id, told, { undead: new Set(r.people.map((q) => q.id)) }).matchAll(/\[p(\d+)\|/g)].map((m) => +m[1]);
      for (const id of names) if (!r.threads.some((t) => JSON.stringify(t).includes(String(id)))) expect(P(r, id).born).toBeLessThanOrEqual(told[399].t);
    }
  });

  it("gives every living house a head of its own", () => {
    for (const r of realms) for (const h of livingHouses(r)) if (r.people.some((p) => p.died === null && p.house === h.id && p.standing !== "cloister")) expect(headOf(r, h.id)?.house).toBe(h.id);
  });

  it("passes temperament down, but not perfectly", () => {
    const pairs = realms.flatMap((r) => r.people.filter((p) => p.grown && p.mother !== null && p.father !== null).flatMap((p) => DRIVES.map((d) => [(P(r, p.mother!).nature[d] + P(r, p.father!).nature[d]) / 2, p.nature[d]])));
    const mean = (i: number) => pairs.reduce((a, x) => a + x[i], 0) / pairs.length, [a, b] = [mean(0), mean(1)];
    let n = 0, p = 0, q = 0;
    for (const x of pairs) { n += (x[0] - a) * (x[1] - b); p += (x[0] - a) ** 2; q += (x[1] - b) ** 2; }
    expect(n / Math.sqrt(p * q)).toBeGreaterThan(0.25);
    expect(n / Math.sqrt(p * q)).toBeLessThan(0.8);
    expect(realms.some((r) => r.people.some((x) => x.taught.some((t) => Math.abs(t.v) > 0.15)))).toBe(true);
  });

  it("keeps the court to a readable size without ending the families", () => {
    const now = realms.map((r) => r.people.filter((p) => p.died === null && p.standing !== "away").length);
    expect(now.reduce((a, b) => a + b, 0) / now.length).toBeLessThan(22);
    expect(Math.max(...now)).toBeLessThan(40);
    for (const r of realms) {
      expect(P(r, r.monarch ?? r.reigns[r.reigns.length - 1].who).standing).not.toBe("away");
      for (const t of r.threads) if (t.kind === "plot" || t.kind === "claim") expect(P(r, t.by).standing).not.toBe("away");
    }
    const wars = realms.map((r) => r.log.filter((e) => e.type === "war").length);
    expect(wars.reduce((a, b) => a + b, 0) / wars.length).toBeLessThan(16);
  });

  it("hides some parents, and lets the truth out slowly", () => {
    let hidden = 0, out = 0, late = 0;
    for (const r of realms) {
      for (const x of r.secrets) if (x.kind === "bastard") {
        const c = P(r, x.subject), e = r.log.find((q) => q.was?.child === c.id);
        hidden++;
        if (x.open) expect(c.trueFather).toBe(x.other);
        if (!e) continue;
        out++;
        if (e.t - c.born > 12 * 12) late++;
        // They have moved to their real parents, and the old ones are remembered.
        expect(c.father).toBe(x.other);
        expect(c.raised).toEqual({ father: e.was!.father, mother: e.was!.mother });
        expect([x.open, x.told, c.trueFather, c.trueMother]).toEqual([false, true, null, null]);
      }
      for (const u of r.unions) for (const [a, b] of [[u.a, u.b], [u.b, u.a]]) {
        const p = P(r, a);
        for (const q of [p.father, p.mother, p.trueFather, p.trueMother]) expect(q).not.toBe(b);
      }
    }
    expect(hidden / realms.length).toBeGreaterThan(3);
    expect(out).toBeGreaterThan(0);
    expect(late / out).toBeGreaterThan(0.4);
  });

  it("lets families fight, split and join without being told to", () => {
    const n = (k: string) => realms.reduce((a, r) => a + r.log.filter((e) => e.type === k).length, 0) / realms.length;
    for (const k of ["squabble", "claim", "challenge", "cadet", "unite", "betrothal", "ward", "oath", "grown", "changed"]) expect(n(k), k).toBeGreaterThan(1);
    expect(n("ambush")).toBeLessThan(2.5);
    expect(realms.some((r) => r.log.some((e) => e.type === "war" && e.who.length > 1 && siblings(P(r, e.who[0]), P(r, e.who[1]))))).toBe(true);
    for (const r of realms) for (const h of r.houses) if (h.joined !== null) expect(H(r, h.joined).arms.length).toBeGreaterThanOrEqual(0);
  });

  it("keeps the dead quiet", () => {
    for (const r of realms) for (const p of r.people) {
      if (p.died === null) continue;
      expect(p.died).toBeGreaterThanOrEqual(p.born);
      expect(ageOf(r, p)).toBeLessThan(115);
    }
  });
});

describe("the land", () => {
  it("draws a map in one piece, with every border shared", () => {
    for (let seed = 1; seed < 60; seed++) {
      const { regions } = createRealm(seed);
      expect(regions.length).toBeGreaterThan(11);
      expect(new Set(regions.map((r) => r.name)).size).toBe(regions.length);
      for (const r of regions) for (const n of r.near) expect(regions[n].near).toContain(r.id);
      const seen = new Set([0]);
      for (const i of seen) for (const n of regions[i].near) seen.add(n);
      expect(seen.size).toBe(regions.length);
    }
  });

  it("lets houses fight over it, and sometimes over the crown itself", () => {
    let split = 0, months = 0, royal = 0;
    for (let seed = 1; seed <= 12; seed++) {
      const r = createRealm(seed * 131);
      while (r.t < 3000) {
        step(r);
        months++;
        if (schisms(r).length) split++;
        for (const t of schisms(r)) { expect(t.king).not.toBe(r.monarch); expect(t.houses.every((h) => crownOver(r, h) === t)).toBe(true); }
        for (const x of r.regions) if (x.holder !== null) expect(H(r, x.holder).fallen === null || H(r, x.holder).fallen === r.t).toBe(true);
        for (const p of r.people) if (p.died === null && p.born === r.t) expect(H(r, p.house).fallen).toBe(null);
        if (r.monarch !== null) royal += holdings(r, P(r, r.monarch).house).length / r.regions.length / 3000 / 12;
      }
      expect(r.log.filter((e) => e.land?.length).length).toBeGreaterThan(20);
    }
    expect(split / months).toBeGreaterThan(0.08);
    expect(split / months).toBeLessThan(0.4);
    expect(royal).toBeLessThan(0.45);
  });
});

describe("the tree", () => {
  it("places everyone alive, and nobody on top of anybody else", () => {
    for (const seed of [3, 21, 404, 9001]) {
      const r = createRealm(seed), sides = new Map<number, number>();
      while (r.t < 3000) {
        step(r);
        if (r.t % 50) continue;
        const { spots, couples, branches } = computeLayout(r, sides);
        for (const c of couples) if (c.kids && !c.arch) expect(Math.abs(spots.get(c.a)!.x - spots.get(c.b)!.x)).toBeLessThan(SPOUSE * 1.05);
        for (const b of branches) if (b.from !== null) expect(isParent(P(r, b.from), P(r, b.child)) && (b.other === null || isParent(P(r, b.other), P(r, b.child)))).toBe(true);
        for (const u of r.unions) if (u.endHow === "annulled" && spots.has(u.a) && spots.has(u.b) && r.people.some((p) => isParent(P(r, u.a), p) && isParent(P(r, u.b), p))) expect(Math.abs(spots.get(u.a)!.y - spots.get(u.b)!.y)).toBeLessThan(20);
        for (const p of r.people) if (p.died === null && p.standing !== "away") expect(spots.has(p.id)).toBe(true);
        const xs = [...spots.values()];
        for (const s of xs) expect(Number.isFinite(s.x + s.y)).toBe(true);
        for (let i = 0; i < xs.length; i++) for (let j = 0; j < i; j++) expect(Math.abs(xs[i].x - xs[j].x) > 40 || Math.abs(xs[i].y - xs[j].y) > 60).toBe(true);
      }
    }
  });
});
