import { createRealm, fork, step } from "./sim/sim";
import { called, LIMIT, P, SPAN, threadsOf } from "./sim/realm";
import { crownOver, schisms } from "./sim/land";
import { isFree, powers } from "./sim/lords";
import type { Happening, Id, Question, Realm, Word } from "./sim/types";
import { bet, betOn, hear, lapse, same, till, type Settled } from "./sim/bets";
import { callHome, give, hand, tell, words } from "./sim/meddle";
import { Bookie } from "./bookie";
import { count } from "./account/dexo-count.js";
import { finish } from "./account/stats";
import { shelved, store, type Game } from "./shelf";
import { realmName } from "./sim/names";
import type { Stage } from "./stage/stage";

/**
 * Plays the simulation to an audience. The realm can settle a month in a
 * millisecond; the player holds the results back and reveals them one beat at a
 * time, so nobody sees a crown move before they have seen the last head fall.
 */
export const SPEEDS = [1, 3, 8] as const;
export { LIMIT, SPAN };
const MONTH = 0.15;
/** Seconds between one save and the next. */
const EVERY = 5;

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

/** Anything else that gives people another name. */
const NAMING = new Set<Happening["type"]>(["cadet", "unite", "inherit", "owned", "reveal"]);

/** A question going round the court, for as long as it is worth asking. `who` is everybody it could be, and `now` is whoever has taken over from them since. */
export interface Asking { q: Question; who: Id[]; now: Id[]; t: number; hushed?: boolean }

/** The questions going round once a piece of news is out, and whoever last fell with a crown on. */
function heed(r: Realm, asking: Asking[], e: Happening, fallen: Id | null) {
  const war = (q: Question) => q.kind === "war" && e.causes.includes(q.cause);
  if (e.type === "war") asking.push({ q: { kind: "war", cause: e.id }, who: [...e.who], now: [...e.who], t: e.t });
  else if (e.type === "warend" && e.side && !e.side.won) for (const a of asking) { const i = a.q.kind === "war" ? a.who.indexOf(e.side.id) : -1; if (i >= 0) { a.who.splice(i, 1); a.now.splice(i, 1); } }
  else if (e.type === "warend" || e.type === "secede") asking = asking.filter((a) => !war(a.q));
  // An heir takes over the crown and the war that came with it. A child takes over a lost cause.
  else if (e.type === "rebel" || e.type === "coronation") for (const a of asking) if (a.q.kind === "war" && !a.now.includes(e.who[0])) a.now = a.now.map((x) => (P(r, x).died === e.t && (e.type === "coronation" ? x === fallen : x === e.who[1]) ? e.who[0] : x));
  if (e.how && P(r, e.who[0]).crowned !== null) fallen = e.who[0];
  if (e.type === "coronation" || e.type === "founding") { asking = asking.filter((a) => a.q.kind !== "reign"); asking.push({ q: { kind: "reign", king: e.who[0], until: till(e.t) }, who: [e.who[0]], now: [e.who[0]], t: e.t }); }
  else if (e.how) asking = asking.filter((a) => !(a.q.kind === "reign" && a.q.king === e.who[0]));
  return { asking, fallen };
}
/** Without the ones that ended without a word. So can one side of a war. */
function current(s: Realm, asking: Asking[]): Asking[] {
  asking = asking.filter((a) => (a.q.kind === "war" ? s.threads.some((t) => t.kind === "war" && t.cause === (a.q as { cause: Id }).cause) : a.q.kind === "reign" && a.q.king === s.monarch));
  for (const a of asking) {
    const w = a.q.kind === "war" ? threadsOf(s, "war").find((t) => t.cause === (a.q as { cause: Id }).cause) : undefined;
    if (!w) continue;
    const on = a.who.map((id) => w.sides.some((x) => x.first === id));
    a.who = a.who.filter((_, i) => on[i]);
    a.now = a.now.filter((_, i) => on[i]);
  }
  return asking;
}
/** How much of a piece of news is the audience's own doing. */
const fault = (blame: Map<Id, number>, e: Happening) => (e.type === "raven" || e.type === "coin" ? 1 : Math.max(0, ...e.causes.map((c) => blame.get(c) ?? 0)) * (e.type === "saga" ? 1 : 0.78));

export class Player {
  realm!: Realm;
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
  /** What could be bet on, as far as the audience has been told. */
  asking: Asking[] = [];
  /** Bets that have just been settled, for as long as they are worth showing. */
  settled: Settled[] = [];
  /** On its way to somebody, and not there yet. */
  private sending = 0;
  private heard = new Set<Id>();
  private wishes: ((r: Realm) => void)[] = [];
  private held = false;
  private queue: Happening[] = [];
  private left = 0;
  private month = 0;
  private raf = 0;
  private last = 0;
  private subs = new Set<() => void>();

  /** Which saved game this is. The same realm can be played twice, and go differently. */
  id = Date.now();
  private savedAt = 0;
  private savedT = -1;
  /** Thrown away, so it is not to be saved again on the way out. */
  binned = false;
  /** The browser would not take the last save. */
  unsaved = false;

  constructor(start: number | Game) {
    this.realm = typeof start === "number" ? createRealm(start) : start.realm;
    if (typeof start === "number") this.fresh(); else this.recall(start);
    this.redraw();
  }
  get hand() { return hand(this.realm); }
  get ready() { return this.realm.t >= this.hand.back && !this.wishes.length; }

  get purse() { return this.hand.purse - this.sending; }

  /** Send a raven, or a purse. If there is still something to be said, it waits until that has been said. */
  send(to: Id, w: Word) { count("raven", "realm", "realm", w.kind); this.wish((r) => tell(r, to, w)); }
  give(who: Id, gold: number) { count("raven", "realm", "realm", "purse"); this.sending += gold; this.wish((r) => give(r, who, gold)); }
  callHome() { if (callHome(this.realm)) { this.savedT = -1; this.changed(); } }

  // ---- bets. They change nothing in the realm, so they never have to wait.
  bet(q: Question, pick: Id | null, gold: number, pays: number) {
    if (this.purse < gold || !bet(this.realm, q, pick, gold, pays)) return;
    count("bet", "realm", "realm", q.kind);
    this.savedT = -1;
    this.tag();
    const id = pick !== null ? this.face(q, pick) : q.kind === "reign" ? q.king : null;
    if (id !== null) this.stage?.coins(id, true);
    this.changed();
  }
  /** What there is to ask about somebody: the war they are in, the crown they are wearing, or the one they are not. */
  question(id: Id): Question {
    const w = this.warOf(id);
    if (w) return w.q;
    const king = this.stage?.crown.holder ?? this.realm.monarch;
    return king !== id ? { kind: "next" } : this.reign(id);
  }
  private reign(id: Id): Question { return betOn(this.realm, { kind: "reign", king: id, until: 0 })?.on ?? this.asking.find((a) => a.q.kind === "reign" && a.q.king === id && this.realm.t - a.t < 30)?.q ?? { kind: "reign", king: id, until: till(this.realm.t) }; }
  /** Everything there is to bet on today. */
  questions(): Question[] {
    const king = this.stage ? this.stage.crown.holder : this.realm.monarch, wars = this.asking.filter((a) => a.q.kind === "war" && a.who.length > 1).map((a) => a.q);
    return [...wars.reverse(), { kind: "next" }, ...(king !== null && !this.gone(king) ? [this.reign(king)] : [])];
  }
  private warOf(id: Id) { return this.asking.find((a) => a.q.kind === "war" && a.now.includes(id)); }
  /** Whoever stands for one side of a question today, and which side somebody stands for. */
  face(q: Question, pick: Id): Id { const a = q.kind === "war" ? this.asking.find((x) => same(x.q, q)) : undefined; return a?.now[a.who.indexOf(pick)] ?? pick; }
  side(id: Id): Id { const a = this.warOf(id); return a ? a.who[a.now.indexOf(id)] : id; }
  /** Everybody a question could be about, the likeliest first. */
  runners(q: Question): Id[] {
    if (q.kind === "war") return this.asking.find((a) => same(a.q, q))?.who ?? [];
    const r = this.realm, st = this.stage;
    return Object.keys(this.bookie.odds).map(Number).filter((id) => id < r.people.length && !st?.unborn.has(id) && (P(r, id).died === null || !!st?.undead.has(id)) && id !== (st ? st.crown.holder : r.monarch)).sort((a, b) => this.bookie.odds[b] - this.bookie.odds[a]);
  }
  hush(q: Question) { for (const a of this.asking) if (same(a.q, q)) a.hushed = true; this.changed(); }
  private fallen: Id | null = null;
  /** What this piece of news does to the questions going round. */
  private wonder(e: Happening) {
    ({ asking: this.asking, fallen: this.fallen } = heed(this.realm, this.asking, e, this.fallen));
    if (e.type === "battle" || e.type === "betray" || e.how && this.warOf(e.who[0])) { this.bookie.doubt("war"); this.loud = true; }
    if (e.how && e.who[0] === this.stage?.crown.holder) { this.bookie.doubt("crown"); this.loud = true; }
  }
  private cash(xs: Settled[]) {
    if (!xs.length) return;
    for (const x of xs) if (x.bet.pick !== null) x.bet = { ...x.bet, pick: this.face(x.bet.on, x.bet.pick) };
    for (const x of xs) { const id = x.bet.pick ?? (x.bet.on.kind === "reign" ? x.bet.on.king : null); if (id !== null && x.how !== "lost") this.stage?.coins(id, false); }
    this.settled.push(...xs);
    this.tag();
    setTimeout(() => { this.settled = this.settled.filter((x) => !xs.includes(x)); this.changed(); }, 6500);
  }
  /** Where the audience's money is, on the people themselves. */
  /** What to call somebody, going by what has been announced. */
  name = (id: Id) => (this.stage ? this.stage.title(P(this.realm, id)) : called(P(this.realm, id)));
  private tag() { if (this.stage) this.stage.stakes = new Map(this.hand.bets.map((b) => [b.pick !== null ? this.face(b.on, b.pick) : (b.on.kind === "reign" ? b.on.king : -1), { gold: b.gold, against: b.pick === null }])); }
  private wish(f: (r: Realm) => void) { this.savedT = -1; this.wishes.push(f); if (!this.queue.length) this.grant(); this.changed(); }
  private grant() {
    const from = this.realm.log.length;
    for (const f of this.wishes.splice(0)) f(this.realm);
    this.sending = 0;
    this.stageUp(this.realm.log.slice(from));
  }
  /** What somebody is trying to bet on. The odds come once the news has been told, so the telling has to finish even though time has stopped. */
  private wants: Question[] = [];
  private owed() { return (!!this.now || this.queue.length > 0) && this.wants.some((q) => !this.over(q) && this.bookie.chance(q, q.kind === "war" ? this.runners(q)[0] ?? null : q.kind === "reign" ? q.king : null) === null); }
  /** Nothing left to bet on: the war has ended, or the reign has. */
  over(q: Question): boolean {
    if (q.kind === "next") return false;
    return q.kind === "war" ? !this.asking.some((a) => same(a.q, q)) : (this.stage?.crown.holder ?? this.realm.monarch) !== q.king || this.gone(q.king);
  }
  /** Can somebody still be picked? */
  stands(q: Question, pick: Id): boolean { return q.kind === "war" ? this.runners(q).includes(pick) : !this.gone(pick) && (q.kind === "reign" || pick !== (this.stage?.crown.holder ?? this.realm.monarch)); }
  private gone(id: Id) { return P(this.realm, id).died !== null && !this.stage?.undead.has(id); }
  /** Stop for a moment, without forgetting whether it was stopped already. */
  hold(on: boolean, about: Question[] = []) {
    this.wants = on ? about : [];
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
    this.lords = powers(r).filter((p) => !p.rival).map((p) => ({ who: p.id, house: p.house, rank: p.rank ?? "lord", to: isFree(r, p.house) ? null : crownOver(r, p.house)?.king ?? r.monarch ?? r.reigns[r.reigns.length - 1].who }));
    if (this.stage) { this.stage.rivals = new Set(this.crowns.map((t) => t.king)); this.stage.lords = new Map(this.lords.map((l) => [l.who, l])); }
  }
  subscribe = (f: () => void) => { this.subs.add(f); return () => { this.subs.delete(f); }; };
  snapshot = () => this.version;
  private changed() { this.version++; for (const f of this.subs) f(); }

  start() { this.last = performance.now(); this.raf = requestAnimationFrame(this.tick); document.addEventListener("visibilitychange", this.away); }
  stop() { cancelAnimationFrame(this.raf); document.removeEventListener("visibilitychange", this.away); this.bookie.close(); }
  attach(stage: Stage) { this.stage = stage; stage.load(this.realm); this.recrown(); }

  reseed(seed: number) { this.begin(createRealm(seed), null); }
  /** Take a saved game down from the shelf, exactly where it was left. */
  resume(g: Game) { this.begin(g.realm, g); }

  private begin(realm: Realm, g: Game | null) {
    this.save();
    this.realm = realm;
    this.queue = [];
    this.wishes = [];
    this.settled = [];
    this.sending = 0;
    this.wants = [];
    this.bookie.reset();
    this.now = null;
    this.month = 0;
    this.binned = false;
    this.done = this.endless = this.paused = this.held = false;
    if (g) this.recall(g); else this.fresh();
    this.tag();
    this.redraw();
    this.stage?.load(realm);
    this.recrown();
    this.changed();
  }
  private fresh() {
    visit(this.realm.name);
    count("start", "realm", "realm");
    hand(this.realm);
    this.id = Date.now();
    this.savedT = -1;
    this.savedAt = -Infinity;
    this.queue = [...this.realm.log];
    this.told = [];
    this.heard.clear();
    this.blame.clear();
    this.asking = [];
    this.left = 1.8;
  }
  private recall(g: Game) {
    this.id = g.id;
    this.savedT = g.realm.t;
    // Whatever had not been said yet when it was saved is already in the record.
    this.told = g.realm.log.filter((e) => !e.quiet);
    this.heard = new Set(this.told.map((e) => e.id));
    this.blame = new Map(g.blame);
    this.asking = g.asking;
    this.left = 0;
    this.done = g.realm.t >= SPAN;
    if (!this.done) count("continue", "realm", "realm");
    this.bookie.askWar(g.realm);
    this.bookie.ask(g.realm);
  }

  // ---- saving. It happens by itself every few seconds, and whenever they go somewhere else.
  save() {
    if (this.binned) return;
    this.savedAt = performance.now();
    this.savedT = this.realm.t;
    // Copied now, because the realm will have moved on by the time the browser gets round to it.
    const id = this.id, realm = fork(this.realm), blame = new Map(this.blame);
    let asking = structuredClone(this.asking);
    if (this.queue.length || this.now || this.wishes.length) {
      // They are leaving in the middle of the news. In the copy, all of it has been said and every letter has arrived.
      const from = realm.log.length;
      for (const f of this.wishes) f(realm);
      let fallen = this.fallen;
      for (const e of [...this.queue, ...realm.log.slice(from).filter((x) => !x.quiet)]) {
        hear(realm, e);
        ({ asking, fallen } = heed(realm, asking, e, fallen));
        const b = fault(blame, e);
        if (b > 0.25) blame.set(e.id, b);
      }
      lapse(realm);
      asking = current(realm, asking);
    }
    void store({ id, realm, blame: [...blame], asking }).then((ok) => { if (id === this.id && this.unsaved === ok) { this.unsaved = !ok; this.changed(); } });
  }
  /** Leaving the page is the last chance. */
  private away = () => { if (document.hidden && this.realm.t !== this.savedT) this.save(); };

  setSpeed(n: number) { this.speed = n; this.paused = this.held = false; this.changed(); }
  toggle() { this.paused = !this.paused; this.held = false; this.changed(); }
  skip() { this.left = Math.min(this.left, 1e-6); if (this.paused) this.toggle(); }
  goOn() { this.endless = true; this.done = false; this.paused = false; this.changed(); }

  private tick = (t: number) => {
    this.raf = requestAnimationFrame(this.tick);
    const dt = Math.min(0.1, (t - this.last) / 1000);
    this.last = t;
    // Nor while they are busy with the account panel.
    const owed = this.paused && this.owed();
    if (this.paused && !owed || this.done || !this.stage || document.querySelector("dialog[open]")) return;
    if (this.left > 0) {
      this.left -= dt * (owed ? Math.max(3, this.speed) : this.speed);
      if (this.left > 0) return;
      if (!this.queue.length && this.now) { this.now = null; this.stage.covered = 0; this.settle(); this.changed(); }
    }
    if (!owed && !this.queue.length && this.wishes.length) this.grant();
    if (this.queue.length) { this.tell(this.queue.shift()!); return; }
    if (owed) return;
    this.month += dt * this.speed;
    if (this.month < MONTH) return;
    this.month = 0;
    this.advance();
  };

  private advance() {
    const s = this.realm, st = this.stage!;
    if (s.t >= (this.endless ? LIMIT : SPAN)) { this.done = true; if (!this.endless) { finish(this.id, this.hand); count("finish", "realm", "realm"); } this.save(); this.changed(); return; }
    if (performance.now() - this.savedAt > EVERY * 1000) this.save();
    const were = s.people.map((p) => p.house), all = step(s);
    if (s.t % (50 * 12) === 0 && s.t < SPAN) count("reach", "realm", "realm", s.t / 12);
    if (all.some((e) => !e.quiet)) were.forEach((h, id) => { if (P(s, id).house !== h) st.worn.set(id, h); });
    this.stageUp(all);
    if (!this.queue.length) { this.redraw(); this.cash(lapse(s)); }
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
      for (const p of s.people) if (p.died === s.t && es.some((e) => e.how && e.who[0] === p.id)) st.undead.add(p.id);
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
    this.cash(hear(s, e));
    this.wonder(e);
    this.tag();
    const b = fault(this.blame, e);
    if (b > 0.25) this.blame.set(e.id, b);
    if (e.heat >= 5) this.loud = true;
    if (e.type === "birth" || e.type === "lovechild") st.unborn.delete(e.who[0]);
    // The branch lets go of one family and grows from another.
    if (e.was) { st.before.delete(e.was.child); st.grown.set(e.was.child, 0); }
    if (e.type === "newhouse") for (const p of s.people) if (p.birthHouse === e.houses[0]) st.unborn.delete(p.id);
    for (const id of [...st.undead]) if (e.who[0] === id && e.how) st.undead.delete(id);
    for (const t of s.threads) if (t.cause === e.id) st.hiddenThreads.delete(t.id);
    for (const x of e.land ?? []) this.land[x.region] = x.to;
    // A coronation waits for the crown to land.
    if (NAMING.has(e.type)) for (const h of e.houses) st.rename(h);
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
    st.worn.clear();
    if (s.monarch !== null && st.crown.mode !== "fly") { st.crown.mode = "on"; st.crown.holder = s.monarch; }
    st.sync();
    this.cash(lapse(s));
    this.asking = current(s, this.asking);
    if (this.loud) this.bookie.askWar(s);
    if (this.bookie.stale(s, this.loud)) { this.bookie.ask(s); this.loud = false; }
  }
  private loud = false;
}
/** A game saved by an older version might be missing something. Better to find out before it is on the table. */
export function playable(g: Game): boolean { try { step(fork(g.realm)); return true; } catch { return false; } }
export const seedFromHash = () => { if (location.hash === "#realms") return 0; const n = parseInt(location.hash.slice(1), 36); return Number.isFinite(n) && n > 0 ? n % 2147483647 : 0; };
/** Somewhere they have not just been, and do not have on the shelf. */
export function newSeed() {
  const been = new Set([...shelved, ...lately()]);
  let n = 0;
  for (let i = 0; i < 60; i++) { n = 1 + Math.floor(Math.random() * 60466175); if (!been.has(realmName(n))) break; }
  return n;
}
/** The last few realms they were in, saved or not. */
const BEEN = "dynastey:been";
const lately = (): string[] => { try { return JSON.parse(localStorage.getItem(BEEN) ?? "[]"); } catch { return []; } };
const visit = (name: string) => { try { localStorage.setItem(BEEN, JSON.stringify([name, ...lately().filter((n) => n !== name)].slice(0, 25))); } catch { /* then they might come back sooner */ } };
