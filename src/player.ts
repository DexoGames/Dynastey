import { createRealm, step } from "./sim/sim";
import { P, threadsOf } from "./sim/realm";
import { crownOver, schisms } from "./sim/land";
import { isFree, powers } from "./sim/lords";
import type { Happening, Id, Realm, Word } from "./sim/types";
import { back, hand, tell, words } from "./sim/meddle";
import { Bookie } from "./bookie";
import type { Stage } from "./stage/stage";

/**
 * Plays the simulation to an audience. The realm can settle a month in a
 * millisecond; the player holds the results back and reveals them one beat at a
 * time, so nobody sees a crown move before they have seen the last head fall.
 */
export const SPEEDS = [1, 3, 8] as const;
export const SPAN = 250 * 12;
const MONTH = 0.15;

/** How long a beat deserves, in seconds at normal speed. */
export function beat(e: Happening): number {
  if (e.type === "war" || e.type === "coronation") return e.heat > 8 ? 4.8 : 3.9;
  if (royalWedding(e)) return 3.6;
  const h = e.heat;
  return h < 1 ? 1.2 : h < 1.9 ? 0.45 : h < 3 ? 1.5 : h < 4.3 ? 2 : h < 5.6 ? 2.6 : h < 7 ? 3.1 : 3.9;
}
const royalWedding = (e: Happening) => (e.type === "wedding" || e.type === "elope") && e.heat >= 4.9;
export const isScene = (e: Happening) => e.heat >= 6.4 || !!e.title || royalWedding(e);

export interface Lord { who: Id; house: Id; rank: "duke" | "lord"; to: Id | null }
/** Anything that changes who counts for something. */
const POWER = new Set<Happening["type"]>(["secede", "kneel", "defect", "coronation", "inherit", "unbound", "duke", "cadet", "newhouse", "unite", "warend"]);

export class Player {
  realm: Realm;
  stage: Stage | null = null;
  told: Happening[] = [];
  /** The map as announced: who holds each region, and who kneels to a second crown. */
  land: (Id | null)[] = [];
  crowns: { king: Id; houses: Id[] }[] = [];
  /** Everybody with land and no crown, as announced. `to` is whoever they kneel to, if anybody. */
  lords: Lord[] = [];
  now: Happening | null = null;
  speed: number = 1;
  paused = false;
  done = false;
  endless = false;
  version = 0;
  bookie = new Bookie(() => this.changed());
  /** How much of each event is the audience's own fault, 0..1. */
  blame = new Map<Id, number>();
  private heard = new Set<Id>();
  private wishes: (() => void)[] = [];
  private held = false;
  private queue: Happening[] = [];
  private left = 0;
  private month = 0;
  private raf = 0;
  private last = 0;
  private subs = new Set<() => void>();

  constructor(seed: number) {
    this.realm = createRealm(seed);
    hand(this.realm);
    this.queue = [...this.realm.log];
    this.left = 1.8;
    this.redraw();
  }
  get hand() { return hand(this.realm); }
  get ready() { return this.realm.t >= this.hand.back && !this.wishes.length; }

  /** Send a raven, or a purse. If there is still something to be said, it waits until that has been said. */
  send(to: Id, w: Word) { this.wish(() => tell(this.realm, to, w)); }
  back(who: Id, gold: number, odds: number) { this.wish(() => back(this.realm, who, gold, odds)); }
  private wish(f: () => void) { this.wishes.push(f); if (!this.queue.length) this.grant(); this.changed(); }
  private grant() {
    const from = this.realm.log.length;
    for (const f of this.wishes.splice(0)) f();
    this.stageUp(this.realm.log.slice(from));
  }
  /** Stop for a moment, without forgetting whether it was stopped already. */
  hold(on: boolean) {
    if (on && !this.paused) { this.paused = this.held = true; this.changed(); }
    else if (!on && this.held) { this.paused = this.held = false; this.last = performance.now(); this.changed(); }
  }
  /** What the audience has been shown, and could write to somebody about. The juiciest first. */
  known(): Word[] {
    const r = this.realm, w = (x: Word) => (x.kind === "blood" ? 1.2 : x.kind === "murder" ? 2 : 3) - (r.t - r.log[x.event].t) / 240 + (x.about === r.monarch ? 1.5 : 0) + P(r, x.about).fame * 0.1;
    return words(r).filter((x) => this.heard.has(x.event)).sort((a, b) => w(b) - w(a)).slice(0, 7);
  }
  private redraw() { this.land = this.realm.regions.map((r) => r.holder); this.recrown(); }
  private recrown() {
    this.crowns = schisms(this.realm).map((t) => ({ king: t.king, houses: [...t.houses] }));
    const r = this.realm;
    this.lords = powers(r).filter((p) => !p.rival).map((p) => ({ who: p.id, house: p.house, rank: p.rank ?? "lord", to: isFree(r, p.house) ? null : crownOver(r, p.house)?.king ?? r.monarch }));
    if (this.stage) { this.stage.rivals = new Set(this.crowns.map((t) => t.king)); this.stage.lords = new Map(this.lords.map((l) => [l.who, l])); }
  }
  subscribe = (f: () => void) => { this.subs.add(f); return () => { this.subs.delete(f); }; };
  snapshot = () => this.version;
  private changed() { this.version++; for (const f of this.subs) f(); }

  start() { this.last = performance.now(); this.raf = requestAnimationFrame(this.tick); }
  stop() { cancelAnimationFrame(this.raf); }
  attach(stage: Stage) { this.stage = stage; stage.load(this.realm); this.recrown(); }

  reseed(seed: number) {
    this.realm = createRealm(seed);
    hand(this.realm);
    this.queue = [...this.realm.log];
    this.told = [];
    this.heard.clear();
    this.wishes = [];
    this.blame.clear();
    this.bookie.reset();
    this.redraw();
    this.now = null;
    this.left = 1.8;
    this.month = 0;
    this.done = this.endless = this.paused = false;
    this.stage?.load(this.realm);
    this.recrown();
    this.changed();
  }
  setSpeed(n: number) { this.speed = n; this.paused = this.held = false; this.changed(); }
  toggle() { this.paused = !this.paused; this.held = false; this.changed(); }
  skip() { this.left = 0; if (this.paused) this.toggle(); }
  goOn() { this.endless = true; this.done = false; this.paused = false; this.changed(); }

  private tick = (t: number) => {
    this.raf = requestAnimationFrame(this.tick);
    const dt = Math.min(0.1, (t - this.last) / 1000);
    this.last = t;
    if (this.paused || this.done || !this.stage) return;
    if (this.left > 0) {
      this.left -= dt * this.speed;
      if (this.left > 0) return;
      if (!this.queue.length && this.now) { this.now = null; this.stage.covered = 0; this.settle(); this.changed(); }
    }
    if (!this.queue.length && this.wishes.length) this.grant();
    if (this.queue.length) { this.tell(this.queue.shift()!); return; }
    this.month += dt * this.speed;
    if (this.month < MONTH) return;
    this.month = 0;
    this.advance();
  };

  private advance() {
    const s = this.realm, st = this.stage!;
    if (s.t >= SPAN && !this.endless) { this.done = true; this.changed(); return; }
    const all = step(s);
    this.stageUp(all);
    if (!this.queue.length) this.redraw();
    if (this.queue.length || s.t % 6 === 0) st.sync();
    if (this.queue.length || s.t % 3 === 0) this.changed();
    if (!this.queue.length && this.bookie.stale(s, false)) this.bookie.ask(s);
  }

  /** It has happened. Nobody has been told yet. */
  private stageUp(all: Happening[]) {
    const s = this.realm, st = this.stage!, es = all.filter((e) => !e.quiet);
    if (es.length) {
      for (const e of es) {
        if ((e.type === "birth" || e.type === "lovechild") && !e.secret) st.unborn.add(e.who[0]);
        if (e.was) st.before.set(e.was.child, e.was);
        if (e.type === "newhouse") for (const p of s.people) if (p.birthHouse === e.houses[0]) st.unborn.add(p.id);
      }
      for (const p of s.people) if (p.died === s.t && !all.some((e) => e.quiet && e.who[0] === p.id)) st.undead.add(p.id);
      const fresh = new Set(es.map((e) => e.id));
      for (const t of s.threads) if (fresh.has(t.cause) && t.kind !== "pregnancy") st.hiddenThreads.add(t.id);
      this.queue.push(...es);
      st.behind = true;
    }
  }

  private tell(e: Happening) {
    const st = this.stage!, s = this.realm;
    this.now = e;
    this.told.push(e);
    this.heard.add(e.id);
    const b = e.type === "raven" || e.type === "coin" ? 1 : Math.max(0, ...e.causes.map((c) => this.blame.get(c) ?? 0)) * (e.type === "saga" ? 1 : 0.78);
    if (b > 0.25) this.blame.set(e.id, b);
    if (e.heat >= 5) this.loud = true;
    if (e.type === "birth" || e.type === "lovechild") st.unborn.delete(e.who[0]);
    // The branch lets go of one family and grows from another.
    if (e.was) { st.before.delete(e.was.child); st.grown.set(e.was.child, 0); }
    if (e.type === "newhouse") for (const p of s.people) if (p.birthHouse === e.houses[0]) st.unborn.delete(p.id);
    for (const id of [...st.undead]) if (e.who[0] === id && e.how) st.undead.delete(id);
    for (const t of s.threads) if (t.cause === e.id) st.hiddenThreads.delete(t.id);
    for (const x of e.land ?? []) this.land[x.region] = x.to;
    if (POWER.has(e.type)) this.recrown();
    if (e.type === "founding") st.fx.bump(5);
    st.sync();
    const real = beat(e) / this.speed;
    this.left = beat(e);
    st.play(e, Math.max(0.5, real));
    this.changed();
  }

  /** Everything has been said. Make sure what is drawn is what is true. */
  private settle() {
    const st = this.stage!, s = this.realm;
    st.behind = false;
    this.redraw();
    st.unborn.clear();
    st.before.clear();
    st.undead.clear();
    st.hiddenThreads.clear();
    if (s.monarch !== null && st.crown.mode !== "fly") { st.crown.mode = "on"; st.crown.holder = s.monarch; }
    st.sync();
    if (this.bookie.stale(s, this.loud)) { this.bookie.ask(s); this.loud = false; }
  }
  private loud = false;
  get contested(): boolean { return this.realm.monarch === null && threadsOf(this.realm, "war").length > 0; }
  byWho(id: Id) { return this.told.filter((e) => e.who.includes(id)); }
}
export const seedFromHash = () => { const n = parseInt(location.hash.slice(1), 36); return Number.isFinite(n) && n > 0 ? n % 2147483647 : 0; };
export const newSeed = () => 1 + Math.floor(Math.random() * 60466175);
