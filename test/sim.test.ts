import { describe, expect, it } from "vitest";
import { createRealm, fork, step } from "../src/sim/sim";
import { ageOf, called, childrenOf, DRIVES, fond, freshGenes, H, headOf, isParent, living, livingHouses, mixGenes, P, siblings, titled } from "../src/sim/realm";
import { crownOver, holdings, schisms } from "../src/sim/land";
import { addUp } from "../src/account/stats";
import { unzip, zip } from "../src/account/zip";
import { biography } from "../src/sim/biography";
import { annals } from "../src/sim/annals";
import { atlas, ruledBy, sheetAt } from "../src/sim/atlas";
import { appraise } from "../src/sim/aims";
import { Bookie } from "../src/bookie";
import { amounts, bet, hear, lapse, pays } from "../src/sim/bets";
import { believes, callHome, fare, give, hand, hearers, lies, tell, words } from "../src/sim/meddle";
import { battles, believed, tally } from "../src/sim/odds";
import { deed } from "../src/sim/biography";
import { habit, outdated, REALMS, realmName } from "../src/sim/names";
import { cover, crowded, named, retitle, type Cover } from "../src/shelf";
import { movers } from "../src/sim/influence";
import { kin, moments, records, stories } from "../src/sim/legend";
import { feuds, isFree } from "../src/sim/lords";
import { lineOfSuccession } from "../src/sim/succession";
import { kill } from "../src/sim/acts";
import { Player } from "../src/player";
import { sees, strings } from "../src/sim/sway";
import { clearing } from "../src/stage/clearing";
import { computeLayout, SPOUSE, weigh } from "../src/stage/layout";
import { computePedigree, lineBetween, tie } from "../src/stage/pedigree";
import { HOUSE_COLOURS } from "../src/stage/palette";
import { SIGILS } from "../src/stage/sigils";
import { COLOUR_COUNT, kinOf, SIGIL_COUNT } from "../src/sim/shields";
import { allure, looks, pull } from "../src/sim/allure";
import type { Person, Realm, Word } from "../src/sim/types";

const run = (seed: number, months: number) => { const r = createRealm(seed); while (r.t < months) step(r); return r; };
const facts = (r: Realm) => JSON.stringify([r.log, r.people, r.reigns, r.houses, r.regions]);
const realms = Array.from({ length: 25 }, (_, i) => run(1000 + i * 17, 3000));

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
      expect(t.length, t).toBeLessThan(400);
    }
  });

  it("never lets a summary mention what has not been shown", () => {
    const r = realms[3], told = r.log.slice(0, 400), now = told[399].t;
    // What the stage keeps back: every thread that nobody has heard the start of.
    const hidden = { undead: new Set(r.people.map((q) => q.id)), threads: new Set(r.threads.filter((t) => t.cause >= told.length).map((t) => t.id)) };
    for (const p of r.people.filter((q) => q.born < now)) {
      const names = [...biography(r, p.id, told, hidden).matchAll(/\[p(\d+)\|/g)].map((m) => +m[1]);
      for (const id of names) expect(P(r, id).born, `${p.id} names ${id}`).toBeLessThanOrEqual(now);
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
    for (const k of ["squabble", "claim", "challenge", "cadet", "betrothal", "ward", "oath", "grown", "changed"]) expect(n(k), k).toBeGreaterThan(1);
    expect(n("unite")).toBeGreaterThan(0.2);
    expect(n("ambush")).toBeLessThan(2.5);
    expect(realms.some((r) => r.log.some((e) => e.type === "war" && e.who.length > 1 && siblings(P(r, e.who[0]), P(r, e.who[1]))))).toBe(true);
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
    for (let seed = 1; seed <= 24; seed++) {
      const r = createRealm(seed * 131);
      while (r.t < 3000) {
        step(r);
        months++;
        if (schisms(r).length) split++;
        for (const t of schisms(r)) { expect(t.king).not.toBe(r.monarch); expect(t.houses.every((h) => crownOver(r, h) === t)).toBe(true); }
        for (const x of r.regions) if (x.holder !== null) expect(H(r, x.holder).fallen === null || H(r, x.holder).fallen === r.t).toBe(true);
        for (const p of r.people) if (p.died === null && p.born === r.t) expect(H(r, p.house).fallen).toBe(null);
        if (r.monarch !== null) royal += holdings(r, P(r, r.monarch).house).length / r.regions.length / 3000 / 24;
      }
      expect(r.log.filter((e) => e.land?.length).length).toBeGreaterThan(20);
    }
    expect(split / months).toBeGreaterThan(0.05);
    expect(split / months).toBeLessThan(0.4);
    expect(royal).toBeLessThan(0.45);
  });
});

describe("names", () => {
  it("keeps good ones in the family, and never gives the same one to two living people", () => {
    let numbered = 0, crowned = 0;
    for (let i = 0; i < 12; i++) {
      const r = createRealm(700 + i);
      while (r.t < 3000) { step(r); if (r.t % 240 === 0) { const now = r.people.filter((p) => p.died === null).map((p) => p.name); expect(new Set(now).size).toBeGreaterThan(now.length - 2); } }
      for (const q of r.reigns) { crowned++; if (P(r, q.who).regnal > 1) numbered++; }
    }
    expect(numbered / crowned).toBeGreaterThan(0.12);
    expect(numbered / crowned).toBeLessThan(0.55);
  });
  it("start out different in every house, and mix when families do", () => {
    const most = (r: Realm, h: number) => { const m = habit(r, h); return m.indexOf(Math.max(...m)); };
    let mixed = 0, houses = 0, apart = 0, joined = 0;
    for (let i = 0; i < 8; i++) {
      const r = createRealm(900 + i * 77), first = livingHouses(r);
      expect(new Set(first.map((h) => most(r, h.id))).size).toBe(first.length);
      let seen = 0;
      while (r.t < 2400) {
        step(r);
        for (; seen < r.log.length; seen++) { const e = r.log[seen]; if (e.type === "unite" && H(r, e.houses[0]).name.endsWith(`-${H(r, e.houses[1]).base}`)) { joined++; const m = habit(r, e.houses[0]); expect(m[H(r, e.houses[1]).tongue], r.log[seen].text).toBeGreaterThan(0); } }
      }
      const now = livingHouses(r);
      for (const h of now) { houses++; if (habit(r, h.id).filter((x) => x > 0.15).length > 1) mixed++; }
      apart += new Set(now.map((h) => most(r, h.id))).size;
    }
    expect(joined).toBeGreaterThan(0);
    expect(mixed / houses).toBeGreaterThan(0.5);
    expect(apart / 8).toBeGreaterThan(2.5);
  });
});

describe("leverage", () => {
  const realms = Array.from({ length: 16 }, (_, i) => run(400 + i * 31, 3000));
  const n = (k: string) => realms.reduce((a, r) => a + r.log.filter((e) => e.type === k).length, 0) / realms.length;

  it("gives people reasons, and lets them end", () => {
    expect(n("aim")).toBeGreaterThan(40);
    for (const r of realms) {
      expect(new Set(r.aims.map((a) => a.who)).size).toBe(r.aims.length);
      for (const a of r.aims) expect(P(r, a.who).died).toBeNull();
    }
  });

  it("puts somebody behind the throne now and then, and not always", () => {
    expect(n("sway")).toBeGreaterThan(1.5);
    expect(n("sway")).toBeLessThan(14);
    expect(n("defy")).toBeGreaterThan(0.5);
    for (const r of realms) for (const e of r.log) if (e.type === "sway") {
      // Whoever it is never wears the crown themself, and always has something to hold on to.
      expect(e.who[0]).not.toBe(r.reigns.filter((q) => q.start <= e.t).pop()!.who);
    }
    for (const r of realms) for (const t of r.threads) if (t.kind === "sway") {
      expect(t.over).toBe(r.monarch);
      const k = P(r, t.over), q = P(r, t.by);
      if (t.progress > 0.5) { expect(strings(r, q, k).length).toBeGreaterThan(0); expect(sees(r, k, q)).toBeGreaterThan(0); }
    }
  });

  it("only lets paper hold until somebody reads it", () => {
    expect(n("forge")).toBeGreaterThan(1);
    expect(n("forge")).toBeLessThan(12);
    for (const r of realms) for (const x of r.secrets) if (x.kind === "forgery" && !x.open && P(r, x.subject).died === null) expect(P(r, x.subject).paper).toBeUndefined();
  });

  it("lets three people want two things", () => {
    for (const k of ["longing", "jealous", "choose"]) { expect(n(k), k).toBeGreaterThan(0.4); expect(n(k), k).toBeLessThan(12); }
    for (const r of realms) for (const e of r.log) if (e.type === "choose" || e.type === "jealous") expect(new Set(e.who).size).toBe(3);
  });

  it("judges the same thing done twice the same way", () => {
    const a = run(33, 1500), b = fork(a), e = a.log[a.log.length - 1];
    appraise(a, e); appraise(b, b.log[b.log.length - 1]);
    expect(JSON.stringify(a.aims)).toBe(JSON.stringify(b.aims));
  });
});

describe("lords", () => {
  const realms = Array.from({ length: 16 }, (_, i) => run(700 + i * 29, 3000));
  const n = (k: string) => realms.reduce((a, r) => a + r.log.filter((e) => e.type === k).length, 0) / realms.length;

  it("gives titles to whoever leads a family with land, and to nobody else", () => {
    for (const r of realms) for (const p of r.people) if (p.died === null && p.rank) {
      expect(headOf(r, p.house)?.id).toBe(p.id);
      expect(r.regions.some((x) => x.holder === p.house)).toBe(true);
    }
    expect(called({ ...realms[0].people[0], sex: "f", crowned: null, rival: undefined, rank: "duke", name: "Maud" })).toBe("Duchess Maud");
  });

  it("lets some of them stop kneeling, for a while", () => {
    expect(n("unbound")).toBeGreaterThan(3);
    expect(n("unbound")).toBeLessThan(18);
    for (const r of realms) for (const h of r.houses) if (h.free !== null) {
      expect(h.fallen).toBeNull();
      expect(h.id).not.toBe(r.monarch !== null ? P(r, r.monarch).house : null);
      expect(crownOver(r, h.id)).toBeNull();
    }
    // Nobody wears a second crown without having managed on their own first, unless they won it in a war.
    for (const r of realms) for (const e of r.log) if (e.type === "secede" && / kneel to|orders a crown|stops sending/.test(e.text) && e.heat > 8.1) expect(r.log.some((x) => x.type === "unbound" && x.t < e.t && x.houses[0] === e.houses[0])).toBe(true);
  });

  it("hands quarrels down with the land, and lets them end", () => {
    expect(n("feud")).toBeGreaterThan(3);
    expect(n("feud")).toBeLessThan(14);
    expect(n("peace")).toBeGreaterThan(2);
    let old = 0;
    for (const r of realms) for (const e of r.log) if (e.type === "peace") { const from = r.log.find((x) => x.type === "feud" && e.causes.includes(x.id)); expect(from).toBeDefined(); if (e.t - from!.t > 12 * 25) old++; }
    expect(old / realms.length).toBeGreaterThan(1);
    for (const r of realms) for (const f of feuds(r)) for (const h of f.houses) expect(H(r, h).fallen).toBeNull();
  });
});

describe("the player", () => {
  const start = () => { for (let seed = 50; ; seed++) for (let m = 240; m < 1500; m += 120) { const r = run(seed, m); if (words(r).some((w) => w.kind === "murder" && hearers(r, w).length)) return r; } };
  const a = start();

  it("sends ravens that always land the same way", () => {
    const go = () => { const r = fork(a), w = words(r).find((q) => q.kind === "murder" && hearers(r, q).length)!; tell(r, hearers(r, w)[0], w); while (r.t < a.t + 240) step(r); return r; };
    expect(facts(go())).toBe(facts(go()));
    const still = fork(a); while (still.t < a.t + 240) step(still);
    expect(facts(go())).not.toBe(facts(still));
  });

  it("will not carry a letter to somebody who already knows, or two at once", () => {
    // Somebody who laughs at a letter still does not know. This is about the ones who take it seriously.
    const r = fork(a), takes = (q: Word) => hearers(r, q).find((h) => believes(r, P(r, h), q)), w = words(r).find((q) => q.kind === "murder" && takes(q) !== undefined)!, to = takes(w)!;
    expect(tell(r, to, w)).not.toBeNull();
    expect(hearers(r, w)).not.toContain(to);
    expect(words(r).some((q) => hearers(r, q).some((h) => tell(r, h, q) !== null))).toBe(false);
  });

  it("tells lies that nobody in the realm has marked as lies", () => {
    const x = a.secrets.find((q) => q.kind === "murder" && q.open)!, by = a.people.find((p) => p.died === null && p.id !== x.subject && lies(a, p.id).length);
    if (by) for (const l of lies(a, by.id)) expect(P(a, l.kind === "lie" ? l.dead : -1).killer).not.toBe(by.id);
  });

  it("pays from a purse that cannot go below nothing", () => {
    const r = fork(a), p = r.people.find((q) => q.died === null && q.id !== r.monarch && q.standing === "free")!;
    expect(give(r, p.id, 1000)).toBeNull();
    expect(give(r, p.id, 60)).not.toBeNull();
    expect(bet(r, { kind: "next" }, p.id, 60, 90)).toBeNull();
    expect(bet(r, { kind: "next" }, p.id, 25, 90)).not.toBeNull();
    expect(bet(r, { kind: "next" }, p.id, 5, 90)).toBeNull();
    expect(hand(r).purse).toBe(15);
    hand(r).back = r.t + 16;
    expect(fare(r)).toBe(16);
    expect(callHome(r)).toBe(false);
    hand(r).back = r.t + 10;
    expect(callHome(r)).toBe(true);
    expect([hand(r).purse, fare(r)]).toEqual([5, 0]);
  });

  it("never changes the story by betting on it", () => {
    const go = (betting: boolean) => {
      const r = fork(a);
      hand(r).purse = 1e6;
      while (r.t < a.t + 1200) {
        for (const e of step(r)) hear(r, e);
        lapse(r);
        if (betting && r.monarch !== null) { bet(r, { kind: "reign", king: r.monarch, until: r.t + 60 }, r.t % 2 ? r.monarch : null, 10, 20); for (const w of r.threads) if (w.kind === "war") bet(r, { kind: "war", cause: w.cause }, w.sides[0].claimant, 10, 20); const p = r.people.find((q) => q.died === null && q.id !== r.monarch)!; bet(r, { kind: "next" }, p.id, 10, 100); }
      }
      return r;
    };
    expect(facts(go(true))).toBe(facts(go(false)));
  });

  it("settles every bet, and pays exactly what it said", () => {
    const seen = { war: 0, reign: 0, next: 0 }, how = new Set<string>();
    for (const seed of [11, 12, 13]) {
      const r = createRealm(seed), h = hand(r);
      h.purse = 1e6;
      while (r.t < 3000) {
        const news = step(r);
        for (const x of [...news.flatMap((e) => { const was = h.purse, xs = hear(r, e); expect(h.purse - was).toBe(xs.reduce((n, y) => n + (y.how === "won" ? y.bet.pays : y.how === "void" ? y.bet.gold : 0), 0)); return xs; }), ...lapse(r)]) {
          seen[x.bet.on.kind]++;
          how.add(x.how);
          if (x.bet.on.kind === "next" && x.how === "won") expect(r.reigns.some((q) => q.who === x.bet.pick && q.start >= x.bet.t)).toBe(true);
          if (x.bet.on.kind === "reign") { const q = x.bet.on, held = !r.reigns.some((y) => y.start > x.bet.t && y.start < q.until && y.who !== q.king) && (P(r, q.king).died ?? 1e9) >= q.until && r.t >= q.until; expect(x.how === "won").toBe(held === (x.bet.pick !== null)); }
        }
        for (const w of r.threads) if (w.kind === "war" && w.rounds === 0) bet(r, { kind: "war", cause: w.cause }, w.sides[r.t % 2].claimant, 10, 21);
        for (const b of h.bets) if (b.on.kind === "war") { const c = b.on.cause; expect(r.threads.some((t) => t.kind === "war" && t.cause === c)).toBe(true); }
        if (r.monarch !== null) { bet(r, { kind: "reign", king: r.monarch, until: r.t + 120 }, r.t % 2 ? r.monarch : null, 10, 14); const p = r.people.filter((q) => q.died === null && q.id !== r.monarch)[r.t % 3]; if (p) bet(r, { kind: "next" }, p.id, 10, 77); }
      }
      expect(h.bets.length).toBeLessThan(4);
    }
    expect(Math.min(seen.war, seen.reign, seen.next)).toBeGreaterThan(8);
    expect(how.has("won") && how.has("lost")).toBe(true);
  });

  it("lets the odds be worked out before asking again", () => {
    const sent: { id: number; what: string }[] = [], was = globalThis.Worker;
    globalThis.Worker = class { onmessage: unknown; postMessage(m: { id: number; what: string }) { sent.push(m); } } as never;
    const r = fork(a), b = new Bookie(() => undefined), months = (n: number) => { for (let i = 0; i < n; i++) { r.t += 5; if (b.stale(r, true)) b.ask(r); } };
    months(20);
    expect(sent.length).toBe(1);
    b.doubt("crown");
    months(20);
    expect(sent.length).toBe(2);
    (b as unknown as { work: { onmessage: (m: unknown) => void } }).work.onmessage({ data: { id: sent[1].id, what: "crown", n: 20, into: {}, falls: [] } });
    months(1);
    expect(sent.length).toBe(3);
    globalThis.Worker = was;
  });

  it("always offers something sensible to put down", () => {
    expect(amounts(100)).toEqual([10, 25, 50]);
    expect(amounts(0)).toEqual([]);
    for (let n = 1; n < 400; n++) { const x = amounts(n); expect(x.length).toBeGreaterThan(0); for (const g of x) { expect(g).toBeLessThanOrEqual(n); for (const p of [0, 0.01, 0.3, 0.9, 1]) expect(pays(g, p)).toBeGreaterThan(g); } }
  });

  it("knows roughly who is winning a war", () => {
    const r = run(5000, 0);
    while (!r.threads.some((t) => t.kind === "war")) step(r);
    const w = r.threads.find((t) => t.kind === "war")!, q = battles(r, 12)[w.cause] ?? {};
    for (const id of Object.keys(q)) expect(w.kind === "war" && w.sides.some((x) => x.claimant === +id)).toBe(true);
  });

  it("sets odds from what the realm knows, not from what is true", () => {
    const f = believed(a);
    expect(f.secrets).toEqual([]);
    expect(f.people.some((p) => p.paper)).toBe(false);
    expect(f.threads.some((t) => (t.kind === "plot" || t.kind === "sway") && a.log[t.cause]?.secret)).toBe(false);
    const q = tally(a, 6);
    expect(Object.values(q).reduce((x, y) => x + y, 0)).toBe(6);
    expect(a.secrets.length).toBeGreaterThan(0);
  });
});

describe("looking back", () => {
  const realms = [101, 202, 303, 404].map((n) => run(n, 3000));

  it("tells true stories, in order, and never the same one twice", () => {
    for (const r of realms) for (const id of [null, ...r.reigns.map((x) => x.who)]) {
      const list = stories(r, id, 5);
      expect(new Set(list.map((g) => g.title)).size).toBe(list.length);
      const seen = new Map<number, number>();
      for (const g of list) {
        expect(g.beats.length).toBeGreaterThan(1);
        expect(g.beats.length).toBeLessThan(7);
        g.beats.forEach((e, i) => { expect(e.quiet).toBeFalsy(); if (i) expect(e.id).toBeGreaterThan(g.beats[i - 1].id); seen.set(e.id, (seen.get(e.id) ?? 0) + 1); });
        if (id !== null) expect(g.beats.filter((e) => e.who.includes(id)).length).toBeGreaterThan(1);
      }
      if (id === null) expect(list.length).toBe(5);
    }
  });

  it("has something to say about nearly every monarch", () => {
    const all = realms.flatMap((r) => r.reigns.map((x) => stories(r, x.who).length));
    expect(all.filter((n) => n > 0).length / all.length).toBeGreaterThan(0.9);
  });

  it("keeps a life between its own two ends", () => {
    for (const r of realms) for (const x of r.reigns) {
      const p = P(r, x.who), ms = moments(r, x.who);
      for (const m of ms) { expect(m.e.t).toBeGreaterThanOrEqual(p.born); if (p.died !== null) expect(m.e.t).toBeLessThanOrEqual(p.died); }
      expect(ms.some((m) => m.e.type === "coronation" || m.e.type === "founding")).toBe(true);
      expect(kin(r, x.who).children.every((c) => isParent(p, P(r, c)))).toBe(true);
    }
    for (const r of realms) expect(records(r).length).toBeGreaterThan(3);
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

describe("somebody's own tree", () => {
  it("has their parents and children in it, joined to the right people, and nobody on top of anybody else", () => {
    for (const r of realms.slice(0, 8)) for (const p of r.people) {
      const { spots, branches, couples } = computePedigree(r, p.id), xs = [...spots.values()];
      for (const q of r.people) if (isParent(p, q) || isParent(q, p)) expect(spots.has(q.id), `${q.name} on ${p.name}'s tree`).toBe(true);
      for (const b of branches) for (const q of [b.from, b.other]) if (q !== null) expect(spots.has(q) && isParent(P(r, q), P(r, b.child))).toBe(true);
      for (const c of couples) expect(spots.has(c.a) && spots.has(c.b)).toBe(true);
      for (const q of r.people) if (isParent(p, q)) expect(branches.some((b) => b.child === q.id && (b.from === p.id || b.other === p.id))).toBe(true);
      for (const c of spots.keys()) for (const q of [P(r, c).father, P(r, c).mother]) if (q !== null && spots.has(q)) expect(branches.some((b) => b.child === c && (b.from === q || b.other === q)), `${P(r, c).name} from ${P(r, q).name} on ${p.name}'s tree`).toBe(true);
      // All the way back, and all the way down.
      const back = (q: number) => [P(r, q).father, P(r, q).mother], on = (q: number) => childrenOf(r, q).map((c) => c.id);
      for (const next of [back, on]) for (let line: number[] = [p.id]; line.length;) {
        for (const q of line) expect(spots.has(q), `${P(r, q).name} on ${p.name}'s tree`).toBe(true);
        line = [...new Set(line.flatMap(next))].filter((q): q is number => q !== null);
      }
      for (const s of xs) expect(Number.isFinite(s.x + s.y)).toBe(true);
      for (let i = 0; i < xs.length; i++) for (let j = 0; j < i; j++) expect(Math.abs(xs[i].x - xs[j].x) > 60 || Math.abs(xs[i].y - xs[j].y) > 100, `${p.name} in ${r.name}`).toBe(true);
    }
  });

  it("can show how anybody on it is related, with nobody in between left out", () => {
    for (const r of realms.slice(0, 4)) for (const p of r.people) {
      const L = computePedigree(r, p.id), blood = new Set<number>([p.id]);
      for (const q of blood) for (const c of childrenOf(r, q)) blood.add(c.id);
      for (const q of L.spots.keys()) {
        const line = lineBetween(L, q, p.id)!, on = new Set(line?.people);
        expect(on.has(q) && on.has(p.id), `${P(r, q).name} on ${p.name}'s tree`).toBe(true);
        // Every step is somebody's child or somebody's spouse, and it all hangs together.
        const reached = new Set([q]);
        for (const x of reached) for (const y of on) if (line.births.has(`${x}|${y}`) || line.births.has(`${y}|${x}`) || line.couples.has(tie(x, y))) reached.add(y);
        expect(reached.size).toBe(on.size);
        for (const b of line.births) { const [c, o] = b.split("|").map(Number); expect(isParent(P(r, o), P(r, c)) && on.has(c) && on.has(o)).toBe(true); }
        // Whoever came from them is joined by blood, never through a marriage.
        if (blood.has(q)) expect(line.births.size).toBe(on.size - 1);
      }
    }
  });
});

describe("where people come from", () => {
  it("marries lords to somebody's child, not to a stranger, and never breaks a family to do it", () => {
    let known = 0, all = 0;
    for (const r of realms) for (const u of r.unions) for (const [p, o] of [[P(r, u.a), P(r, u.b)], [P(r, u.b), P(r, u.a)]]) {
      if (p.house === o.house && p.birthHouse === o.birthHouse) continue;
      all++;
      if (p.father !== null || p.mother !== null) known++;
      for (const q of [p.father, p.mother]) if (q !== null) expect(p.born - P(r, q).born, `${P(r, q).name} and ${p.name}`).toBeGreaterThan(15 * 12);
    }
    expect(known / all).toBeGreaterThan(0.7);
  });
  it("draws a line to somewhere for nearly everybody who has married away", () => {
    let lost = 0, all = 0;
    for (const r of realms) {
      const { spots, branches } = computeLayout(r, new Map()), from = new Set(branches.map((b) => b.child));
      for (const p of r.people) if (p.died === null && spots.has(p.id)) { all++; if (!from.has(p.id)) lost++; }
    }
    expect(lost / all).toBeLessThan(0.05);
  });
});

describe("who gets seen", () => {
  it("draws the living wherever they are, and anybody who is asked about, without a crush", () => {
    for (const seed of [5, 77, 1234]) {
      const r = createRealm(seed), sides = new Map<number, number>(), small = new Map<number, number>();
      while (r.t < 2400) {
        step(r);
        if (r.t % 100) continue;
        const id = Math.floor((r.t * 7) % r.people.length), held = new Set([id]), { spots } = computeLayout(r, sides, undefined, weigh(r, small, held), undefined, held);
        expect(spots.has(id)).toBe(true);
        expect(small.has(id)).toBe(false);
        for (const p of r.people) if (p.died === null) expect(spots.has(p.id)).toBe(true);
        const xs = [...spots.values()];
        for (let i = 0; i < xs.length; i++) for (let j = 0; j < i; j++) expect(Math.abs(xs[i].x - xs[j].x) > 30 || Math.abs(xs[i].y - xs[j].y) > 60).toBe(true);
      }
    }
  });
});

describe("being wanted", () => {
  it("runs in families, and can count for more than a crown", () => {
    const r = createRealm(8);
    let near = 0, far = 0;
    for (let i = 0; i < 300; i++) { const a = freshGenes(r), b = freshGenes(r), k = mixGenes(r, a, b), x = freshGenes(r), mid = (looks(a, "f") + looks(b, "f")) / 2; near += Math.abs(looks(k, "f") - mid); far += Math.abs(looks(x, "f") - mid); }
    expect(near).toBeLessThan(far);
    const king = P(r, r.monarch!), [judge, other] = r.people.filter((p) => p.died === null && p.id !== king.id && p.rank === undefined);
    king.drives.charm = 0.1; other.drives.charm = 1; other.genes = { ...other.genes, nose: 0.32, face: 0.4, mouth: 0.72, ear: 0.2, jaw: other.sex === "m" ? 0.68 : 0.34, brow: other.sex === "m" ? 0.6 : 0.34 };
    expect(allure(r, other)).toBeGreaterThan(allure(r, king));
    judge.drives.ambition = 0.05;
    expect(pull(r, judge, other)).toBeGreaterThan(pull(r, judge, king));
    judge.drives.ambition = 1;
    expect(pull(r, judge, king) - allure(r, king)).toBeGreaterThan(pull(r, judge, other) - allure(r, other));
  });
});

describe("titles", () => {
  it("never leaves a monarch with only a first name", () => {
    const r = run(12, 2400), q = P(r, r.reigns[0].who);
    expect(titled(r, `[p${q.id}|${q.name}] sleeps.`)).toMatch(/\|(King|Queen) /);
  });
});

describe("an account", () => {
  it("gives a realm back exactly as it was, in a size it has room for", async () => {
    const a = run(9, 3000), s = await zip(a), b = await unzip<Realm>(s);
    expect(s.length).toBeLessThan(300000);
    while (a.t < 3200) { step(a); step(b); }
    expect(facts(b)).toBe(facts(a));
  });
});

describe("names and the crown", () => {
  it("never changes a monarch's house while they are wearing the crown", () => {
    // In the first three, a parent used to walk out and take the monarch along.
    for (const seed of [39595, 47514, 316760, 7]) {
      const r = createRealm(seed);
      while (r.t < 2400) { step(r); if (r.monarch !== null) expect(r.reigns[r.reigns.length - 1].house).toBe(P(r, r.monarch).house); }
    }
  });
  it("says so whenever somebody changes house to be crowned", () => {
    let n = 0;
    for (const seed of [23757, 31676, 47514]) {
      const r = createRealm(seed);
      while (r.t < 3000) {
        const was = r.people.map((p) => p.house);
        const month = step(r);
        for (const e of month) if (e.type === "coronation" && e.who[0] in was && was[e.who[0]] !== e.houses[0]) {
          // Unless they had changed already: along with a parent crowned the same month, or by walking out to found their own.
          if (e.houses.length === 1) { expect(month.some((x) => x.id < e.id && (x.type === "cadet" || x.type === "coronation") && x.houses[0] === e.houses[0])).toBe(true); continue; }
          n++; expect(e.houses[1]).toBe(was[e.who[0]]);
          for (const h of e.houses) expect(e.text).toContain(`[h${h}|`);
        }
      }
    }
    expect(n).toBeGreaterThan(0);
  });
  it("lets whoever leads a house keep its name when they are crowned", () => {
    let n = 0;
    for (const seed of [31676, 47514, 63352, 7919]) {
      const r = createRealm(seed);
      while (r.t < 3000) {
        const led = new Map(livingHouses(r).map((h) => [headOf(r, h.id)?.id, h.id]));
        for (const e of step(r)) if (e.type === "coronation" && led.has(e.who[0]) && H(r, led.get(e.who[0])!).fallen === null && !e.houses.includes(led.get(e.who[0])!)) n++;
      }
    }
    expect(n).toBe(0);
  });
});

describe("winnings", () => {
  const paid = (gold: number, back: number, right: boolean, t = 100) => {
    const r = run(9, t), q = { kind: "reign", king: r.monarch!, until: t } as const;
    hand(r).purse = 1000;
    bet(r, q, right ? r.monarch : null, gold, back);
    lapse(r);
    return r;
  };
  it("counts what was won on top of the stake, and takes nothing off for losing", () => {
    const r = paid(50, 180, true), h = hand(r);
    expect([h.won, h.big, h.purse]).toEqual([130, 130, 1130]);
    bet(r, { kind: "reign", king: r.monarch!, until: 100 }, null, 1000, 2000);
    lapse(r);
    expect([h.won, h.big, h.purse, ...h.score]).toEqual([130, 130, 130, 1, 1]);
  });
  it("is judged at 250 years, however long they go on watching", () => {
    expect(hand(paid(50, 180, true, 3001)).won).toBe(0);
  });
  it("adds up a record, whatever a friend's browser sends", () => {
    expect(addUp({ 1: { won: 340, big: 200, right: 3, wrong: 1, t: 1 }, 2: { won: 60, big: 60, right: 1, wrong: 0, t: 1 }, 3: { won: "lots", big: -4 }, 4: null })).toEqual({ realms: 4, most: 340, big: 200, all: 400, right: 4, bets: 5 });
  });
});

describe("family shields", () => {
  const splits = realms.flatMap((r) => r.log.filter((e) => e.type === "cadet").map((e) => ({ h: H(r, e.houses[0]), from: H(r, e.houses[1]) })));

  it("keeps the badge on most branches, and lets a few be nothing like it", () => {
    const badge = splits.filter(({ h, from }) => [from, ...from.arms].some((a) => a.sigil === h.sigil || kinOf(a.sigil) === h.sigil)).length / splits.length;
    expect(splits.length).toBeGreaterThan(40);
    expect(badge).toBeGreaterThan(0.6);
    expect(badge).toBeLessThan(0.95);
  });
  it("never uses the same badge in the same colour twice, however long ago the other was", () => {
    for (const r of realms) expect(new Set(r.houses.map((h) => `${h.color}/${h.sigil}`)).size, String(r.seed)).toBe(r.houses.length);
  });
  it("can draw everything it can choose", () => {
    expect([HOUSE_COLOURS.length, SIGILS.length]).toEqual([COLOUR_COUNT, SIGIL_COUNT]);
    for (let i = 0; i < SIGIL_COUNT; i++) { expect(kinOf(kinOf(i))).toBe(i); expect(kinOf(i)).not.toBe(i); expect(kinOf(i)).toBeLessThan(SIGIL_COUNT); }
  });
  it("never puts two living houses in the same colour", () => {
    for (const r of realms) for (const a of r.houses) for (const b of r.houses) {
      if (a.id >= b.id || Math.max(a.founded, b.founded) >= Math.min(a.fallen ?? r.t, b.fallen ?? r.t)) continue;
      expect(a.color, `${r.seed}: ${a.name} and ${b.name}`).not.toBe(b.color);
    }
  });
});

describe("new houses", () => {
  const splits = realms.flatMap((r) => r.log.filter((e) => e.type === "cadet").map((e) => ({ r, e, x: P(r, e.who[0]) })));
  const wed = (r: Realm, id: number, t: number) => r.unions.some((u) => (u.a === id || u.b === id) && u.start <= t);
  const parent = (r: Realm, id: number, t: number) => r.people.some((c) => isParent(P(r, id), c) && c.born <= t);

  it("are only founded alone by somebody with a family and somewhere to keep it", () => {
    const alone = splits.filter(({ e }) => e.who.length === 1);
    expect(alone.length).toBeGreaterThan(20);
    for (const { r, e, x } of alone) {
      expect(wed(r, x.id, e.t) || parent(r, x.id, e.t), `${r.seed}: ${x.name}`).toBe(true);
      expect((e.t - x.born) / 12).toBeGreaterThanOrEqual(20);
    }
  });
  it("do not come out of the same family twice in a generation, unless there is a war", () => {
    for (const { r, e } of splits) {
      const war = (q: typeof e) => r.log.some((w) => w.type === "war" && w.t === q.t);
      if (!war(e)) expect(r.log.some((q) => q.type === "cadet" && q.id < e.id && q.houses[1] === e.houses[1] && e.t - q.t < 18 * 12), `${r.seed}: ${e.text}`).toBe(false);
    }
  });
});

describe("house histories", () => {
  it("can tell the story of every house, without gaps", () => {
    for (const r of realms) for (const h of r.houses) {
      const a = annals(r, h.id), end = h.fallen ?? r.t;
      expect(a.story).toMatch(/^\S.*\.$/);
      expect(a.story).not.toMatch(/undefined|null|NaN|\.\./);
      for (const e of a.marks) { expect(e.t).toBeGreaterThanOrEqual(h.founded); expect(e.t).toBeLessThanOrEqual(end); expect(e.quiet).toBeFalsy(); }
      if (end > h.founded + 1) expect(a.heads.length).toBeGreaterThan(0);
      for (const x of a.heads) expect(x.to).toBeGreaterThanOrEqual(x.from);
      expect(Math.abs(h.land.length - (end - h.founded) / 12)).toBeLessThanOrEqual(1);
    }
  });
});

describe("what gets told", () => {
  const realms = Array.from({ length: 24 }, (_, i) => run(1300 + i * 41, 3000));
  const events = (type: string) => realms.flatMap((r) => r.log.filter((e) => e.type === type).map((e) => ({ r, e })));

  it("numbers a monarch who comes back as before", () => {
    for (const r of realms) r.reigns.forEach((x, i) => {
      if (r.reigns.findIndex((y) => y.who === x.who) !== i) return;
      const p = P(r, x.who), same = new Set(r.reigns.slice(0, i).map((y) => y.who).filter((id) => P(r, id).name === p.name && P(r, id).sex === p.sex));
      expect(p.regnal, p.name).toBe(1 + same.size);
    });
  });

  it("keeps a chosen heir's children in the line", () => {
    for (const r of realms) {
      const fit = (p: Person) => p.died === null && !p.bastard && !p.disinherited && !p.rival && p.standing === "free";
      const heir = r.people.find((p) => fit(p) && p.id !== r.monarch && r.people.some((c) => isParent(p, c) && fit(c)));
      if (!heir || r.monarch === null) continue;
      r.law = "chosen";
      r.chosenHeir = heir.id;
      const line = lineOfSuccession(r, r.monarch, 999);
      for (const c of r.people) if (isParent(heir, c) && fit(c) && c.id !== r.monarch) expect(line).toContain(c.id);
    }
  });

  it("does not turn a confessed child into a confessed killing", () => {
    for (const { r, e } of events("confess")) if (e.who.length > 2) expect(biography(r, e.who[0], r.log)).not.toContain(`onfessed to killing [p${e.who[1]}|`);
  });

  it("never has the dead kneel", () => {
    for (const { r, e } of events("kneel")) expect(r.log.slice(0, e.id).some((x) => x.how && x.t === e.t && x.who[0] === e.who[0]), e.text).toBe(false);
  });

  it("counts one action as one attempt", () => {
    const r = createRealm(21);
    while (r.t < 3000) {
      const before = new Map(r.aims.map((a) => [a, a.tried]));
      step(r);
      for (const a of r.aims) expect(a.tried - (before.get(a) ?? a.tried)).toBeLessThanOrEqual(1);
    }
  });

  it("lets a widow take up a murder", () => {
    let tried = 0;
    for (const r of realms) for (const u of r.unions) {
      const [dead, widow] = [P(r, u.a), P(r, u.b)];
      if (u.end !== null || tried > 20 || [dead, widow].some((p) => p.died !== null || p.standing !== "free" || ageOf(r, p) < 18)) continue;
      const killer = r.people.find((p) => p.died === null && ageOf(r, p) >= 18 && p.house !== widow.house && p.house !== dead.house && p.id !== r.monarch && p.id !== widow.id);
      if (!killer || widow.id === r.monarch) continue;
      tried++;
      const s = fork(r);
      s.aims = s.aims.filter((a) => a.who !== widow.id);
      s.bonds = s.bonds.filter((b) => b.a !== widow.id);
      s.bonds.push({ a: widow.id, b: dead.id, kind: "love", str: 1, cause: 0 });
      const death = kill(s, P(s, dead.id), "dagger", { killer: P(s, killer.id) });
      if (fond(s, P(s, widow.id), P(s, dead.id)) < 0.3) continue;
      appraise(s, death);
      const aim = s.aims.find((a) => a.who === widow.id);
      expect(aim?.about === dead.id || aim?.foe === killer.id || aim?.from === dead.id, widow.name).toBe(true);
    }
    expect(tried).toBeGreaterThan(0);
  });

  it("swears nobody to independence while the throne is empty", () => {
    const player = new Player(1);
    let seen = 0;
    for (const seed of [7919, 15838, 23757, 31676, 39595, 47514]) {
      const r = createRealm(seed);
      while (r.t < 3000 && seen < 50) {
        step(r);
        if (r.monarch !== null) continue;
        player.realm = r;
        player["recrown"]();
        for (const l of player.lords) if (!isFree(r, l.house) && !crownOver(r, l.house)) { seen++; expect(l.to).not.toBeNull(); }
      }
    }
    expect(seen).toBeGreaterThan(0);
  });
});

describe("betting in the middle of the news", () => {
  /** A player with nobody watching, whose clock only moves when it is told to. */
  const seat = (stop: (p: Player) => boolean) => {
    const g = globalThis as unknown as Record<string, unknown>, was = [g.Worker, g.document, g.requestAnimationFrame], sent: string[] = [];
    let work: { onmessage: (m: unknown) => void };
    g.Worker = class { onmessage!: (m: unknown) => void; constructor() { work = this; } postMessage(m: { id: number; what: "crown" | "war"; realm: Realm }) { sent.push(m.what); queue.push(m); } };
    g.document = { querySelector: () => null, hidden: false };
    g.requestAnimationFrame = () => 0;
    const queue: { id: number; what: "crown" | "war"; realm: Realm }[] = [];
    const answer = () => { for (const m of queue.splice(0)) work.onmessage({ data: { id: m.id, what: m.what, n: 20, falls: Array(20).fill(50), into: m.what === "crown" ? { 1: 20 } : Object.fromEntries(m.realm.threads.flatMap((t) => (t.kind === "war" ? [[t.cause, { [t.sides[0].first]: 20 }]] : []))) } }); };
    const p = new Player(7919), sets = () => new Set<number>(), quiet = () => undefined;
    p.stage = { unborn: sets(), undead: sets(), before: new Map(), grown: new Map(), worn: new Map(), hiddenThreads: sets(), stakes: new Map(), crown: { mode: "on", holder: p.realm.monarch }, fx: { bump: quiet }, title: () => "", sync: quiet, play: quiet, coins: quiet, rename: quiet } as never;
    let now = 0;
    const run = (secs: number) => { for (let i = 0; i < secs * 10; i++) { p["tick"](now += 100); answer(); } };
    for (let i = 0; i < 400000 && !stop(p); i++) { p["tick"](now += 100); answer(); if (p.now && !stop(p)) p["left"] = 1e-6; }
    return { p, run, sent, done: () => { [g.Worker, g.document, g.requestAnimationFrame] = was; } };
  };
  const war = (p: Player) => p.asking.find((a) => a.q.kind === "war")?.q;

  it("works the odds out even though opening the bet stopped the clock", () => {
    const { p, run, done } = seat((x) => x.now?.type === "battle");
    const q = war(p)!, who = p.runners(q)[0], t = p.realm.t;
    expect(p.bookie.chance(q, who)).toBeNull();
    p.hold(true, [q]);
    run(60);
    expect(p.over(q) || p.bookie.chance(q, who) !== null).toBe(true);
    expect(p.realm.t).toBe(t);
    expect(p.paused).toBe(true);
    done();
  });

  it("stays stopped for anything that is not a bet", () => {
    const { p, run, done } = seat((x) => x.now?.type === "battle");
    const e = p.now;
    p.hold(true);
    run(60);
    expect(p.now).toBe(e);
    done();
  });

  it("works the odds out after the news is skipped", () => {
    const { p, run, sent, done } = seat((x) => x.now?.type === "battle" && !x["queue"].length);
    const n = sent.length;
    p.skip();
    run(0.1);
    expect(sent.slice(n)).toContain("war");
    done();
  });

  it("knows when there is nothing left to bet on", () => {
    const { p, done } = seat((x) => x.now?.type === "war");
    const q = war(p)!, side = p.runners(q)[0];
    expect(p.over(q)).toBe(false);
    expect(p.stands(q, side)).toBe(true);
    p.asking = [];
    expect(p.over(q)).toBe(true);
    expect(p.stands(q, side)).toBe(false);
    done();
  });
});

describe("shortcuts", () => {
  it("keeps the same answers as looking through everybody", () => {
    for (const seed of [7919, 23757]) {
      const r = createRealm(seed);
      while (r.t < 2400) {
        step(r);
        if (r.t % 7) continue;
        expect(living(r)).toEqual(r.people.filter((p) => p.died === null));
        for (const p of r.people) expect(childrenOf(r, p.id).map((c) => c.id)).toEqual(r.people.filter((c) => c.father === p.id || c.mother === p.id).map((c) => c.id));
      }
    }
  });

  it("never writes to what has already happened, so copies can share it", () => {
    const r = run(7919, 1200), was = JSON.stringify(r), f = fork(r);
    const freeze = (x: unknown): void => { if (x && typeof x === "object" && !Object.isFrozen(x)) { Object.freeze(x); Object.values(x).forEach(freeze); } };
    f.log.forEach(freeze);
    while (f.t < 2400) step(f);
    expect(JSON.stringify(r)).toBe(was);
  });
});

describe("what realms are called", () => {
  it("has plenty of names, all different, and uses them evenly", () => {
    expect(new Set(REALMS).size).toBe(REALMS.length);
    expect(REALMS.some(outdated)).toBe(false);
    const n: Record<string, number> = {};
    for (let i = 0; i < REALMS.length * 100; i++) { const x = realmName(1 + i * 6131); n[x] = (n[x] ?? 0) + 1; }
    expect(Object.keys(n).length).toBe(REALMS.length);
    expect(Math.max(...Object.values(n))).toBeLessThan(180);
  });

  it("finds the part of the screen that nothing is covering", () => {
    const banners = { x1: 0, y1: 0, x2: 340, y2: 130 }, corner = { x1: 750, y1: 0, x2: 933, y2: 70 }, letter = { x1: 56, y1: 210, x2: 877, y2: 600 };
    // Between the banners and the corner, above a tall letter.
    expect(clearing(933, 600, [banners, corner, letter], 200, 200, 1.1)).toEqual({ x1: 340, y1: 0, x2: 750, y2: 210 });
    expect(clearing(933, 600, [{ x1: 550, y1: 0, x2: 933, y2: 600 }], 200, 200, 1)).toEqual({ x1: 0, y1: 0, x2: 550, y2: 600 });
    expect(clearing(100, 100, [{ x1: -9, y1: -9, x2: 200, y2: 200 }], 10, 10, 1)).toEqual({ x1: 0, y1: 0, x2: 100, y2: 100 });
    // Either side would do, so it stays on the one it is already on, even though the other is roomier.
    const middle = [{ x1: 300, y1: 0, x2: 500, y2: 600 }];
    expect(clearing(933, 600, middle, 200, 200, 1, { x: 150, y: 300 })).toEqual({ x1: 0, y1: 0, x2: 300, y2: 600 });
    expect(clearing(933, 600, middle, 200, 200, 1)).toEqual({ x1: 500, y1: 0, x2: 933, y2: 600 });
  });

  it("never lets a realm that has only just started push out one that has got somewhere", () => {
    const c = (id: number, years: number, fav = false) => ({ id, at: id, fav, realm: { t: years * 12 } }) as Cover, gone = (all: Cover[], g: Cover) => crowded([...all, g], g).map((x) => x.id);
    const old = [c(1, 90), c(2, 250), c(3, 40), c(4, 120, true)];
    expect(gone(old, c(9, 0))).toEqual([]);
    expect(gone([...old, c(8, 3)], c(9, 0))).toEqual([8]);
    expect(gone([...old, c(8, 3)], c(9, 10))).toEqual([1, 8]);
    expect(gone([c(1, 90), c(8, 3)], c(9, 0))).toEqual([]);
  });

  it("gives old saves new names, never the same one twice, and changes nothing else", () => {
    const games = [1, 2, 3, 4, 5].map((id) => { const realm = run(7919, 24), now = realm.name; realm.name = "Lorne Vale"; for (const e of realm.log) if (e.type === "founding") { e.title = "Lorne Vale"; e.text = e.text.replace(now, "Lorne Vale"); } return { id, realm, blame: [] as [number, number][], asking: [] }; });
    const list = named(games.map((g) => cover(g, g.id)));
    expect(new Set(list.map((c) => c.realm.name)).size).toBe(5);
    expect(list.some((c) => outdated(c.realm.name))).toBe(false);
    expect(named([...list].reverse()).map((c) => c.realm.name).reverse()).toEqual(list.map((c) => c.realm.name));
    const was = structuredClone(games[3]), g = retitle(games[3], list[3]), at = g.realm.log.findIndex((e) => e.type === "founding");
    expect(g.realm.name).toBe(list[3].realm.name);
    expect(JSON.stringify(g)).not.toContain("Lorne Vale");
    expect(g.realm.log[at].text).toContain(g.realm.name);
    g.realm.name = was.realm.name;
    g.realm.log[at] = was.realm.log[at];
    expect(g).toEqual(was);
  });
});

describe("influential people", () => {
  it("finds people from all through the run, none of them ever a monarch, and says what they did", () => {
    const when: number[] = [];
    for (const seed of [7919, 15838, 23757, 31676, 39595, 47514]) {
      const r = run(seed, 3000), list = movers(r);
      expect(list.length).toBeGreaterThan(3);
      expect(new Set(list.map((m) => m.who)).size).toBe(list.length);
      for (const m of list) {
        expect(r.reigns.some((x) => x.who === m.who)).toBe(false);
        expect(m.deeds.length).toBeGreaterThan(0);
        for (const e of m.deeds) { expect(deed(r, e, m.who)).toBeTruthy(); expect(e.quiet).toBeFalsy(); }
        when.push(m.deeds[0].t);
      }
    }
    // Somebody whose child took a crown neither parent ever wore has mattered, whatever else they did.
    const all = [7919, 15838, 23757].flatMap((seed) => { const r = run(seed, 3000); return movers(r, 6).flatMap((m) => m.deeds.map((e) => deed(r, e, m.who)!)); });
    expect(all.some((x) => /^(Mother|Father) of /.test(x))).toBe(true);
    expect(new Set(all.map((x) => x.split(" [")[0])).size).toBeGreaterThan(6);
    // Early history has longer to matter, and must not crowd out everything after it.
    for (const [a, b] of [[0, 1000], [1000, 2000], [2000, 3000]]) expect(when.filter((t) => t >= a && t < b).length / when.length).toBeGreaterThan(0.12);
  });

  it("works out old maps from what happened", () => {
    for (const seed of [3, 11, 42]) {
      const r = createRealm(seed), was: { t: number; land: (number | null)[]; king: number | null; rivals: string; free: number[] }[] = [];
      while (r.t < 1800) { step(r); was.push({ t: r.t, land: r.regions.map((x) => x.holder), king: r.monarch, rivals: schisms(r).map((x) => x.king).sort().join(), free: r.houses.filter((h) => r.regions.some((x) => x.holder === h.id) && isFree(r, h.id)).map((h) => h.id) }); }
      const all = atlas(r);
      let land = 0, kings = 0, rivals = 0, free = 0;
      for (const w of was) {
        const a = sheetAt(all, w.t);
        land += Number(a.land.join() !== w.land.join());
        kings += Number(ruledBy(r, all, w.t).holder !== w.king);
        rivals += Number(a.crowns.map((c) => c.king).sort().join() !== w.rivals);
        free += Number([...a.free].sort((x, y) => x - y).join() !== w.free.join());
      }
      // A house with nobody left to lead it loses its land without a word, and that is only written down once a year.
      expect(land).toBeLessThan(25);
      expect(kings).toBe(0);
      expect(rivals).toBeLessThan(5);
      expect(free).toBeLessThan(90);
      // The last one is the one they were left with.
      expect(all[all.length - 1].land).toEqual(r.regions.map((x) => x.holder));
    }
  });
});
