import { createRealm, step } from "./sim/sim";
import { threadsOf } from "./sim/realm";
import { schisms } from "./sim/land";
import type { Happening, Id, Realm } from "./sim/types";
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

export class Player {
  realm: Realm;
  stage: Stage | null = null;
  told: Happening[] = [];
  /** The map as announced: who holds each region, and who kneels to a second crown. */
  land: (Id | null)[] = [];
  crowns: { king: Id; houses: Id[] }[] = [];
  now: Happening | null = null;
  speed: number = 1;
  paused = false;
  done = false;
  endless = false;
  version = 0;
  private queue: Happening[] = [];
  private left = 0;
  private month = 0;
  private raf = 0;
  private last = 0;
  private subs = new Set<() => void>();

  constructor(seed: number) {
    this.realm = createRealm(seed);
    this.queue = [...this.realm.log];
    this.left = 1.8;
    this.redraw();
  }
  private redraw() { this.land = this.realm.regions.map((r) => r.holder); this.recrown(); }
  private recrown() {
    this.crowns = schisms(this.realm).map((t) => ({ king: t.king, houses: [...t.houses] }));
    if (this.stage) this.stage.rivals = new Set(this.crowns.map((t) => t.king));
  }
  subscribe = (f: () => void) => { this.subs.add(f); return () => { this.subs.delete(f); }; };
  snapshot = () => this.version;
  private changed() { this.version++; for (const f of this.subs) f(); }

  start() { this.last = performance.now(); this.raf = requestAnimationFrame(this.tick); }
  stop() { cancelAnimationFrame(this.raf); }
  attach(stage: Stage) { this.stage = stage; stage.load(this.realm); }

  reseed(seed: number) {
    this.realm = createRealm(seed);
    this.queue = [...this.realm.log];
    this.told = [];
    this.redraw();
    this.now = null;
    this.left = 1.8;
    this.month = 0;
    this.done = this.endless = this.paused = false;
    this.stage?.load(this.realm);
    this.changed();
  }
  setSpeed(n: number) { this.speed = n; this.paused = false; this.changed(); }
  toggle() { this.paused = !this.paused; this.changed(); }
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
    if (this.queue.length) { this.tell(this.queue.shift()!); return; }
    this.month += dt * this.speed;
    if (this.month < MONTH) return;
    this.month = 0;
    this.advance();
  };

  private advance() {
    const s = this.realm, st = this.stage!;
    if (s.t >= SPAN && !this.endless) { this.done = true; this.changed(); return; }
    const all = step(s), es = all.filter((e) => !e.quiet);
    if (es.length) {
      for (const e of es) {
        if ((e.type === "birth" || e.type === "lovechild") && !e.secret) st.unborn.add(e.who[0]);
        if (e.was) st.before.set(e.was.child, e.was);
        if (e.type === "newhouse") for (const p of s.people) if (p.birthHouse === e.houses[0]) st.unborn.add(p.id);
      }
      for (const p of s.people) if (p.died === s.t && !all.some((e) => e.quiet && e.who[0] === p.id)) st.undead.add(p.id);
      const fresh = new Set(es.map((e) => e.id));
      for (const t of s.threads) if (fresh.has(t.cause) && t.kind !== "pregnancy") st.hiddenThreads.add(t.id);
      this.queue = es;
      st.behind = true;
    } else this.redraw();
    if (es.length || s.t % 6 === 0) st.sync();
    if (es.length || s.t % 3 === 0) this.changed();
  }

  private tell(e: Happening) {
    const st = this.stage!, s = this.realm;
    this.now = e;
    this.told.push(e);
    if (e.type === "birth" || e.type === "lovechild") st.unborn.delete(e.who[0]);
    // The branch lets go of one family and grows from another.
    if (e.was) { st.before.delete(e.was.child); st.grown.set(e.was.child, 0); }
    if (e.type === "newhouse") for (const p of s.people) if (p.birthHouse === e.houses[0]) st.unborn.delete(p.id);
    for (const id of [...st.undead]) if (e.who[0] === id && e.how) st.undead.delete(id);
    for (const t of s.threads) if (t.cause === e.id) st.hiddenThreads.delete(t.id);
    for (const x of e.land ?? []) this.land[x.region] = x.to;
    if (e.type === "secede" || e.type === "kneel" || e.type === "defect" || e.type === "coronation") this.recrown();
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
  }
  get contested(): boolean { return this.realm.monarch === null && threadsOf(this.realm, "war").length > 0; }
  byWho(id: Id) { return this.told.filter((e) => e.who.includes(id)); }
}
export const seedFromHash = () => { const n = parseInt(location.hash.slice(1), 36); return Number.isFinite(n) && n > 0 ? n % 2147483647 : 0; };
export const newSeed = () => 1 + Math.floor(Math.random() * 60466175);
