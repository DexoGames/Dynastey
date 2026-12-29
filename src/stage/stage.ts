import { lettering } from "../lettering";
import { clearing, type Box } from "./clearing";
import { hash, clamp } from "../sim/rng";
import { ageOf, alive, called, H, headOf, livingHouses, P, threadsOf } from "../sim/realm";
import { lineOfSuccession } from "../sim/succession";
import type { Happening, Id, Person, Realm, Thread } from "../sim/types";
import { computePedigree, lineBetween, tie, type Line } from "./pedigree";
import { computeLayout, knotX, PX_YEAR, weigh, yearY, type Branch, type Couple, type Layout } from "./layout";
import { easeInOut, Fx } from "./fx";
import { DEATH_ICON, type IconName } from "./icons";
import { BLOOD, CREAM, GOLD, GOLD_DARK, HOUSE_COLOURS, INK, LOVE, alpha, mix } from "./palette";
import { card, drawCoronet, drawCrown, drawEyes, drawFace, hourOf, restOf, type Dress, type Expr, type Face } from "./portrait";
import { drawArms, shieldPath, shine } from "./heraldry";
import { perform } from "./acting";

type C = CanvasRenderingContext2D;
export interface Pt { x: number; y: number }

export interface Node extends Pt {
  id: Id; vx: number; vy: number; tx: number; ty: number;
  scale: number; vs: number; ts: number; rot: number; vr: number; alpha: number; ta: number;
  /** 0 alive .. 1 gone to stone */
  stone: number;
  expr: Expr | null; exprFor: number; gx: number; gy: number; blinkAt: number;
  bars: number; flash: number; flashColour: string;
}
interface Crest extends Pt { id: Id; tx: number; ty: number; vx: number; vy: number; scale: number; vs: number; ts: number; crack: number; rot: number; vr: number }

const FACE = 66;
/** Sizes a finished face is kept at, so it is never shrunk by much. */
const LOOKS = [48, 64, 90, 128, 180, 256, 360, 512];
const TEXT = '"Nunito", system-ui, sans-serif';

export interface StageEvents { /** Somebody has been clicked, or nobody has. Says whether that has been dealt with already. */ tap: (id: Id | null) => boolean; pick: (id: Id | null) => void; house: (id: Id | null) => void; free: (manual: boolean) => void; /** How far down everybody's tree they are, in months, while that is open. */ year: (t: number | null) => void }

export class Stage {
  c: C;
  fx = new Fx();
  realm: Realm | null = null;
  layout: Layout | null = null;
  nodes = new Map<Id, Node>();
  crests = new Map<Id, Crest>();
  grown = new Map<Id, number>();
  /** People who do not matter just now, and how small they are drawn. */
  small = new Map<Id, number>();
  /** Children whose real parents are out, but have not been announced. */
  before = new Map<Id, { father: Id | null; mother: Id | null }>();
  tied = new Map<Id, number>();
  /** Marriages that ended with both of them still standing. */
  frayed = new Map<Id, number>();
  sides = new Map<Id, number>();
  /** Not yet announced, so not yet drawn. */
  unborn = new Set<Id>();
  /** Already dead in the record, but the audience has not been told. */
  undead = new Set<Id>();
  hiddenThreads = new Set<Id>();
  /** Whose name people still wear, until it has been announced that they changed it. */
  worn = new Map<Id, Id>();
  line: Id[] = [];
  private pairs = new Map<string, Couple>();
  fertile = new Set<Id>();
  /** Whoever else says they are the monarch. */
  rivals = new Set<Id>();
  /** Whoever holds land without a crown, and whom they answer to. */
  lords = new Map<Id, { rank: "duke" | "lord"; to: Id | null; house: Id }>();
  /** The audience's money, sitting on whoever it is about. */
  stakes = new Map<Id, { gold: number; against: boolean }>();
  /** Coins on their way from the purse to somebody, or back. */
  coins(id: Id, out: boolean) {
    const n = 7, purse = () => { const q = this.w < 700 ? this.toWorld(this.w / 2, this.h + 20) : this.toWorld(this.w - 66, 66); return { x: q.x, y: q.y }; }, z = Math.max(0.5, this.cam.z);
    for (let i = 0; i < n; i++) {
      const o = { size: 20 / z, fill: GOLD, arc: (70 + i * 9) / z, spin: 6, delay: i * 0.06, hit: i === n - 1 && out ? () => this.pop(id, 4) : undefined };
      if (out) this.fx.fly("coin", purse(), () => this.pos(id), 0.65, o); else this.fx.fly("coin", { ...this.pos(id) }, purse, 0.75, o);
    }
  }
  crown = { mode: "on" as "on" | "fly" | "float", holder: null as Id | null, x: 0, y: 0, rot: 0, from: { x: 0, y: 0 }, k: 0, dur: 1, land: null as null | (() => void) };
  cam = { x: 0, y: 0, z: 0.8 };
  camTo = { x: 0, y: 0, z: 0.8 };
  manual = false;
  shot: { ids: Id[]; until: number; z: number } | null = null;
  attention: { ids: Id[]; until: number } | null = null;
  selected: Id | null = null;
  /** Somebody the viewer has asked to keep in shot. */
  tail: Id | null = null;
  house: Id | null = null;
  hover: Id | null = null;
  /** The parents of whoever is being pointed at, as far as anybody has been told, and the colour of the line to them. */
  private parents = new Map<Id, string>();
  /** Whoever is being written about, or bet on. The rest of the tree steps back, and the camera finds them, unless the viewer would rather look elsewhere. */
  private topic: { ids: Id[]; lead: boolean; back: { x: number; y: number; z: number } | null; on: boolean; k: number } = { ids: [], lead: false, back: null, on: false, k: 0 };
  /** On somebody's own tree, how whoever is being pointed at comes to be on it. The rest steps back the same way. */
  private kin: { line: Line | null; eye: Id | null; of: Layout | null; k: number } = { line: null, eye: null, of: null, k: 0 };
  /** Looking back once it is over: everybody there ever was, or one person's own tree. */
  album: { who: Id | null } | null = null;
  mood = { dark: 0, sick: 0, gold: 0 };
  sick = 0;
  w = 1; h = 1; dpr = 1;
  now = 0;
  clock = 0;
  private dt = 0;
  /** Smoothly advancing month, so the present glides rather than ticks. */
  month = 0;
  /** How much of the bottom a caption card is covering right now. */
  covered = 0;
  /** There are no caption cards, so nothing has to keep clear of them. */
  wordless = false;
  /** Somebody's file is open down the left side. */
  docked = false;
  /** The large map is open, right where the banners hang. */
  mapped = false;
  /** The record has moved on, but the audience has not caught up yet. */
  behind = false;
  inset = { top: 130, bottom: 110, left: 30, right: 30 };
  private sprites = new Map<string, HTMLCanvasElement>();
  private spare: HTMLCanvasElement[] = [];
  private raf = 0;
  private power = new Map<Id, number>();
  private bannerSprites = new Map<string, HTMLCanvasElement>();
  /** Everybody's face as it was last drawn, eyes and all. */
  private looks = new Map<Id, { key: string; v: HTMLCanvasElement }>();
  /** Shields and badges, painted once. */
  private stamps = new Map<string, HTMLCanvasElement>();
  private pointers = new Map<number, Pt>();
  private dragged = false;
  private pinch = 0;

  constructor(private canvas: HTMLCanvasElement, private on: StageEvents) {
    this.c = canvas.getContext("2d")!;
    canvas.addEventListener("pointerdown", this.down);
    canvas.addEventListener("pointermove", this.move);
    canvas.addEventListener("pointerup", this.up);
    canvas.addEventListener("pointercancel", this.up);
    canvas.addEventListener("pointerleave", this.leave);
    canvas.addEventListener("wheel", this.wheel, { passive: false });
    this.raf = requestAnimationFrame(this.frame);
  }
  destroy() {
    cancelAnimationFrame(this.raf);
    const c = this.canvas;
    c.removeEventListener("pointerdown", this.down);
    c.removeEventListener("pointermove", this.move);
    c.removeEventListener("pointerup", this.up);
    c.removeEventListener("pointercancel", this.up);
    c.removeEventListener("pointerleave", this.leave);
    c.removeEventListener("wheel", this.wheel);
  }
  resize(w: number, h: number) {
    this.w = w;
    this.h = h;
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = Math.round(w * this.dpr);
    this.canvas.height = Math.round(h * this.dpr);
    // That wiped it, and it still shows through a little.
    if (this.under) this.under = this.now + 0.1;
    const small = w < 700;
    this.inset = small ? { top: 86, bottom: 92, left: 14, right: 14 } : { top: 138, bottom: 104, left: 40, right: 40 };
  }

  /** What this realm is lettered in. */
  face = lettering("");
  load(r: Realm) {
    this.realm = r;
    this.face = lettering(r.name);
    // Anything lettered before it arrives has to be painted again.
    const font = `20px ${this.face}`;
    if (document.fonts && !document.fonts.check(font)) void document.fonts.load(font).then(() => { if (this.realm === r) { this.sprites.clear(); this.bannerSprites.clear(); this.widths.clear(); } }, () => {});
    for (const v of [...this.sprites.values(), ...this.bannerSprites.values(), ...this.stamps.values(), ...[...this.looks.values()].map((x) => x.v)]) v.width = 0;
    for (const m of [this.nodes, this.crests, this.grown, this.before, this.tied, this.frayed, this.sides, this.sprites, this.power, this.bannerSprites, this.looks, this.stamps]) m.clear();
    this.unborn.clear();
    this.undead.clear();
    this.hiddenThreads.clear();
    this.worn.clear();
    this.small.clear();
    this.album = null;
    this.line = [];
    this.behind = false;
    this.fx.clear();
    this.month = r.t;
    this.selected = this.house = null;
    this.manual = false;
    this.tail = null;
    this.on.free(false);
    this.shot = null;
    this.sick = 0;
    this.crown.mode = "on";
    this.crown.holder = r.monarch;
    this.sync();
    this.overview();
    Object.assign(this.cam, this.camTo);
    // Curtain up: each generation arrives a beat after the last.
    [...this.nodes.values()].sort((a, b) => a.ty - b.ty).forEach((n, i) => { n.scale = -0.2 - i * 0.09; });
    for (const k of this.grown.keys()) this.grown.set(k, -0.2 - Math.max(0, -(this.nodes.get(k)?.scale ?? 0)) * 0.8);
  }

  // ---- keeping up with the realm -------------------------------------------

  /** Sizes only change once everything has been said, and not back and forth. */
  private sizes(s: Realm, held: Set<Id>): Map<Id, number> {
    if (!this.behind) return weigh(s, this.small, held, this.undead);
    for (const id of held) this.small.delete(id);
    return this.small;
  }
  /** Open somebody's file, wherever they are, even if nobody has thought of them in a hundred years. */
  find(id: Id) {
    this.selected = id;
    this.house = null;
    if (!this.layout?.spots.has(id)) this.sync();
    this.gotoMonth(P(this.realm!, id).born, id);
  }

  /** Open the album, or close it. */
  browse(album: Stage["album"]) {
    this.album = album;
    this.year = null;
    this.selected = this.house = this.tail = null;
    this.shot = this.attention = null;
    this.follow();
    this.sync();
    // A different page, not everybody running to a new place.
    for (const n of [...this.nodes.values()]) {
      if (n.ta === 0) { this.nodes.delete(n.id); this.grown.delete(n.id); this.forget(n.id); continue; }
      Object.assign(n, { x: n.tx, y: n.ty, vx: 0, vy: 0, scale: n.ts, vs: 0, alpha: 1, stone: P(this.realm!, n.id).died !== null && !album ? 1 : 0 });
    }
    for (const o of [...this.crests.values()]) { if (o.ts === 0) this.crests.delete(o.id); else Object.assign(o, { x: o.tx, y: o.ty, vx: 0, vy: 0, scale: 1, vs: 0 }); }
    for (const m of [this.grown, this.tied]) for (const k of m.keys()) m.set(k, 1);
    this.overview();
    Object.assign(this.cam, this.camTo);
  }

  sync() {
    const s = this.realm;
    if (!s) return;
    const held = new Set([this.selected, this.tail, ...(this.topic.on ? this.topic.ids : [])].filter((id): id is Id => id !== null && !this.unborn.has(id)));
    const book = this.album, own = book && book.who !== null ? computePedigree(s, book.who) : null, small = own?.sizes ?? this.sizes(s, held);
    const L = (this.layout = own ?? computeLayout(s, this.sides, this.undead, small, this.before, held, book ? new Set(s.people.map((p) => p.id)) : undefined));
    if (book) L.twigs.clear();
    // Shift the whole plan so that familiar faces move as little as possible.
    let d = 0, n = 0;
    for (const [id, p] of L.spots) {
      const o = this.nodes.get(id);
      if (o && alive(P(s, id))) { d += o.tx - p.x; n++; }
    }
    const dx = n ? d / n : 0;
    for (const p of L.spots.values()) p.x += dx;
    for (const p of L.crests.values()) p.x += dx;

    for (const [id, p] of L.spots) {
      if (this.unborn.has(id)) continue;
      let o = this.nodes.get(id);
      if (!o) {
        const person = P(s, id);
        const from = person.mother !== null ? this.nodes.get(person.mother) : undefined;
        o = {
          id, x: from ? from.x : p.x, y: from ? from.y + 30 : p.y, vx: 0, vy: 0, tx: p.x, ty: p.y, scale: 0, vs: 0, ts: 1, rot: 0, vr: 0, alpha: 1, ta: 1,
          stone: person.died !== null && !this.undead.has(id) ? 1 : 0, expr: null, exprFor: 0, gx: 0, gy: 0, blinkAt: 1 + Math.random() * 4,
          bars: 0, flash: 0, flashColour: CREAM,
        };
        this.nodes.set(id, o);
      }
      o.tx = p.x;
      o.ty = p.y;
      o.ta = 1;
      o.ts = small.get(id) ?? 1;
    }
    for (const o of this.nodes.values()) if (!L.spots.has(o.id)) o.ta = 0;
    for (const [id, p] of L.crests) {
      if (this.house0Hidden(id)) continue;
      const o = this.crests.get(id);
      if (o) { o.tx = p.x; o.ty = p.y; o.ts = 1; }
      else this.crests.set(id, { id, x: p.x, y: p.y, tx: p.x, ty: p.y, vx: 0, vy: 0, scale: 0, vs: 0, ts: 1, crack: H(s, id).fallen !== null && H(s, id).joined === null ? 1 : 0, rot: 0, vr: 0 });
    }
    for (const o of this.crests.values()) if (!L.crests.has(o.id)) o.ts = 0;
    this.pairs = new Map(L.couples.map((q) => [q.a < q.b ? `${q.a}-${q.b}` : `${q.b}-${q.a}`, q]));
    for (const b of L.branches) if (this.nodes.has(b.child) && !this.grown.has(b.child)) this.grown.set(b.child, 0);
    for (const { u } of L.couples) if (!this.tied.has(u.id)) { this.tied.set(u.id, 0); this.frayed.set(u.id, u.endHow === "annulled" ? 1 : 0); }

    // While news is still arriving, the old order stands.
    if (!this.behind) this.line = lineOfSuccession(s, s.monarch ?? this.crown.holder, 4);
    // Blood that still runs: every ancestor of somebody living.
    this.fertile = new Set();
    const mark = (id: Id) => {
      if (this.fertile.has(id)) return;
      this.fertile.add(id);
      const p = P(s, id);
      if (p.father !== null) mark(p.father);
      if (p.mother !== null) mark(p.mother);
    };
    for (const p of s.people) if (alive(p)) mark(p.id);
  }
  houseOf(p: Person): Id { return this.worn.get(p.id) ?? p.house; }
  /** Everybody who has just taken this name changes colour, now that it is known. */
  rename(h: Id) {
    for (const id of [...this.worn.keys()]) if (P(this.realm!, id).house === h) { this.worn.delete(id); this.flash(id, HOUSE_COLOURS[H(this.realm!, h).color].light); }
  }
  /** A house whose only members are still unannounced should not show its crest early. */
  private house0Hidden(id: Id) {
    const s = this.realm!;
    return s.people.filter((p) => p.birthHouse === id).every((p) => this.unborn.has(p.id));
  }

  pos(id: Id): Pt {
    const n = this.nodes.get(id);
    if (n) return n;
    const s = this.layout?.spots.get(id);
    return s ?? { x: this.cam.x, y: this.cam.y };
  }
  emote(id: Id, e: Expr, secs = 2.6) {
    const n = this.nodes.get(id);
    if (n) { n.expr = e; n.exprFor = secs; }
  }
  kick(id: Id, vx: number, vy: number, vr = 0) {
    const n = this.nodes.get(id);
    if (n) { n.vx += vx; n.vy += vy; n.vr += vr; }
  }
  pop(id: Id, v = 5) {
    const n = this.nodes.get(id);
    if (n) n.vs += v;
  }
  flash(id: Id, colour: string, k = 1) {
    const n = this.nodes.get(id);
    if (n) { n.flash = k; n.flashColour = colour; }
  }
  play(e: Happening, secs: number) {
    const ids = e.who.filter((id) => this.nodes.has(id) || this.layout?.spots.has(id));
    const tall = e.type === "war" ? 190 : e.type === "coronation" || ((e.type === "wedding" || e.type === "elope") && e.heat >= 4.9) ? 110 : e.heat >= 6.4 || e.title ? 62 : 0;
    this.covered = this.w < 700 ? tall * 0.6 : tall;
    perform(this, e, secs);
    if (ids.length) this.attention = { ids: ids.slice(0, 2), until: this.now + secs * 0.9 };
    if (e.heat >= 4.3 && ids.length && secs > 0.55) this.shot = { ids: ids.slice(0, 3), until: this.now + secs + 0.5, z: e.heat > 7 ? 1.4 : 1.12 };
  }

  // ---- camera --------------------------------------------------------------

  /** Everything in view, or as much as fits with one of them in it and no room wasted past the edges. */
  private fit(pts: Pt[], maxZ: number, minZ: number, pad: number, on?: Pt, /** Stand them at the bottom, with everybody who came before above, instead of in the middle. */ low = false) {
    const x1 = Math.min(...pts.map((p) => p.x)) - pad, x2 = Math.max(...pts.map((p) => p.x)) + pad;
    const y1 = Math.min(...pts.map((p) => p.y)) - pad, y2 = Math.max(...pts.map((p) => p.y)) + pad * 1.15;
    const i = { ...this.inset, top: this.bare ? 56 : this.inset.top, bottom: this.bare ? 14 : this.wordless ? 44 : this.inset.bottom + this.covered, left: this.docked && (this.album || this.selected === null) && this.w > 700 ? 350 : this.inset.left, right: this.inset.right }, vw = this.w - i.left - i.right, vh = this.h - i.top - i.bottom;
    const z = clamp(Math.min(vw / (x2 - x1), vh / (y2 - y1)), minZ, maxZ);
    const mid = (a: number, b: number, room: number, want?: number) => { const over = Math.max(0, (b - a - room / z) / 2), m = (a + b) / 2; return want === undefined ? m : clamp(want, m - over, m + over); };
    return { x: mid(x1, x2, vw, on?.x) - (i.left - i.right) / 2 / z, y: (low ? y2 - vh / z / 2 : mid(y1, y2, vh, on?.y)) - (i.top - i.bottom) / 2 / z, z };
  }
  /** Whatever is open over the tree, as last measured, and the banners. */
  private over: Box[] = [];
  private measured = -1;
  private hidden(): Box[] {
    if (this.now - this.measured > 0.15 || this.now < this.measured) {
      this.measured = this.now;
      const at = this.canvas.getBoundingClientRect(), gap = 8;
      this.over = [...document.querySelectorAll("[data-over]")].map((el) => el.getBoundingClientRect()).filter((r) => r.width && r.height).map((r) => ({ x1: r.left - at.left - gap, y1: r.top - at.top - gap, x2: r.right - at.left + gap, y2: r.bottom - at.top + gap }));
    }
    return this.bare || !this.hang.x ? this.over : [...this.over, { x1: 0, y1: 0, x2: this.hang.x, y2: this.hang.y + 8 }];
  }
  /** These people, in the largest part of the tree that nothing is covering. If they are too far apart for that, only the last of them. */
  private aim(pts: Pt[], maxZ: number, minZ: number, pad: number, /** How much of the bottom belongs to a caption. */ low = 0): Pt & { z: number } {
    const x1 = Math.min(...pts.map((p) => p.x)) - pad, x2 = Math.max(...pts.map((p) => p.x)) + pad, y1 = Math.min(...pts.map((p) => p.y)) - pad, y2 = Math.max(...pts.map((p) => p.y)) + pad;
    const over = low ? [...this.hidden(), { x1: 0, y1: this.h - low, x2: this.w, y2: this.h }] : this.hidden(), r = clearing(this.w, this.h, over, x2 - x1, y2 - y1, maxZ), last = pts[pts.length - 1];
    const most = Math.min((r.x2 - r.x1) / (x2 - x1), (r.y2 - r.y1) / (y2 - y1)), z = clamp(most, minZ, maxZ);
    if (most < minZ && pts.length > 1) return this.aim(pts.slice(1), maxZ, minZ, pad, low);
    const mid = (a: number, b: number, room: number, want: number) => { const spare = Math.max(0, (b - a - room / z) / 2), m = (a + b) / 2; return clamp(want, m - spare, m + spare); };
    return { x: mid(x1, x2, r.x2 - r.x1, last.x) - ((r.x1 + r.x2) / 2 - this.w / 2) / z, y: mid(y1, y2, r.y2 - r.y1, last.y) - ((r.y1 + r.y2) / 2 - this.h / 2) / z, z };
  }
  /** Moves only as far as it takes to see all of them, and leaves the zoom alone unless they are too small or too far apart. If they can't all be seen at once, the last of them. */
  private nudge(pts: Pt[]): void {
    const c = this.camTo, over = this.hidden(), sx = (x: number) => (x - c.x) * c.z + this.w / 2, sy = (y: number) => (y - c.y) * c.z + this.h / 2, r = 56 * c.z, pad = 95;
    const seen = (p: Pt) => { const x = sx(p.x), y = sy(p.y); return x >= r && x <= this.w - r && y >= r && y <= this.h - r && !over.some((o) => x + r > o.x1 && x - r < o.x2 && y + r > o.y1 && y - r < o.y2); };
    // Names are drawn larger from further away, so this is still close enough to read them.
    const near = 0.42;
    if (c.z >= near && pts.every(seen)) return;
    const x1 = Math.min(...pts.map((p) => p.x)), x2 = Math.max(...pts.map((p) => p.x)), y1 = Math.min(...pts.map((p) => p.y)), y2 = Math.max(...pts.map((p) => p.y)), wide = x2 - x1 + pad * 2, tall = y2 - y1 + pad * 2;
    const want = Math.max(c.z, near), at = { x: sx((x1 + x2) / 2), y: sy((y1 + y2) / 2) }, b = clearing(this.w, this.h, over, wide, tall, want, at), most = Math.min(want, (b.x2 - b.x1) / wide, (b.y2 - b.y1) / tall);
    if (most < 0.4 && pts.length > 1) return this.nudge(pts.slice(1));
    const z = Math.max(most, 0.3), into = (a: number, e: number, size: number, v: number) => { const half = Math.min(size * z, e - a) / 2; return clamp(v, a + half, e - half); };
    this.camTo = { x: (x1 + x2) / 2 - (into(b.x1, b.x2, wide, at.x) - this.w / 2) / z, y: (y1 + y2) / 2 - (into(b.y1, b.y2, tall, at.y) - this.h / 2) / z, z };
  }
  /** Somebody they have just gone to look at, until whatever that opened has settled. */
  private seek: { id: Id; until: number } | null = null;
  overview() {
    const s = this.realm;
    if (!s || !this.layout) return;
    if (this.album) {
      const who = this.album.who;
      this.camTo = this.fit([...this.layout.spots.values(), ...this.layout.crests.values()], 1.1, who === null ? 0.07 : 0.36, 60, who !== null ? this.layout.spots.get(who) : undefined);
      return;
    }
    const mine = this.tail !== null ? this.layout.spots.get(this.tail) : undefined;
    if (mine) {
      const near = [mine];
      for (const [id, p] of this.layout.spots) { const q = P(s, id); if (alive(q) && (q.father === this.tail || q.mother === this.tail) && Math.abs(p.x - mine.x) < 500) near.push(p); }
      this.camTo = this.fit(near, 1.25, 0.6, 190);
      return;
    }
    const pts: Pt[] = [];
    for (const [id, p] of this.layout.spots) if (alive(P(s, id)) && P(s, id).standing !== "away" || this.undead.has(id)) pts.push(p);
    if (!pts.length) return;
    const min = 0.42;
    const f = this.fit(pts, 1.08, min, 70, undefined, this.w < 700);
    const m = s.monarch ?? this.crown.holder;
    if (f.z <= min + 0.001 && m !== null && this.layout.spots.has(m)) {
      // Too many relations to fit. Lean towards the throne.
      f.x = f.x * 0.35 + this.layout.spots.get(m)!.x * 0.65;
    }
    this.camTo = f;
  }
  follow() {
    this.manual = false;
    this.seek = null;
    this.on.free(false);
  }
  /** Light up these people while there is a panel open about them. The camera finds them wherever the panel leaves room. Nobody at all puts everything back. */
  point(ids: Id[]) {
    const t = this.topic;
    if (!ids.length) {
      if (t.on && t.lead && this.manual && t.back) this.camTo = t.back;
      t.on = t.lead = false;
      return;
    }
    if (!t.on) t.back = { ...this.camTo };
    Object.assign(t, { ids, lead: true, on: true });
    this.measured = -1;
    if (ids.some((id) => !this.layout?.spots.has(id) || this.small.has(id))) this.sync();
  }
  private take() {
    this.topic.lead = false;
    this.seek = null;
    if (!this.manual) { this.manual = true; this.on.free(true); }
    this.shot = null;
    this.camTo = { ...this.cam };
  }
  gotoMonth(t: number, id?: Id) {
    // Years are nowhere in particular on somebody's own tree.
    if (this.album && this.album.who !== null && (id === undefined || !this.layout?.spots.has(id))) return;
    this.take();
    const p = id !== undefined ? this.layout?.spots.get(id) : undefined;
    if (!p) this.camTo = { x: this.cam.x, y: yearY(t), z: Math.max(0.7, this.cam.z) };
    else this.seek = { id: id!, until: this.now + 1.2 };
  }
  private toWorld(x: number, y: number): Pt {
    return { x: (x - this.w / 2) / this.cam.z + this.cam.x, y: (y - this.h / 2) / this.cam.z + this.cam.y };
  }

  private down = (e: PointerEvent) => {
    this.canvas.setPointerCapture(e.pointerId);
    this.pointers.set(e.pointerId, this.local(e));
    this.dragged = false;
    this.pinch = 0;
  };
  private local(e: PointerEvent | WheelEvent): Pt {
    const r = this.canvas.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * this.w, y: ((e.clientY - r.top) / r.height) * this.h };
  }
  private move = (e: PointerEvent) => {
    const p = this.local(e), old = this.pointers.get(e.pointerId);
    if (!old) {
      const id = this.hitNode(p);
      this.hover = id;
      this.canvas.style.cursor = id !== null || this.hitBanner(p) !== null ? "pointer" : "grab";
      return;
    }
    if (this.pointers.size === 2) {
      this.pointers.set(e.pointerId, p);
      const [a, b] = [...this.pointers.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (this.pinch) this.zoomAt({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, d / this.pinch);
      this.pinch = d;
      this.dragged = true;
      return;
    }
    const dx = p.x - old.x, dy = p.y - old.y;
    if (!this.dragged && Math.hypot(dx, dy) < 5) return;
    if (!this.dragged) { this.dragged = true; this.take(); }
    this.pointers.set(e.pointerId, p);
    this.cam.x -= dx / this.cam.z;
    this.cam.y -= dy / this.cam.z;
    this.camTo = { ...this.cam };
    this.canvas.style.cursor = "grabbing";
  };
  private up = (e: PointerEvent) => {
    const p = this.local(e);
    const had = this.pointers.delete(e.pointerId);
    if (!had || this.dragged || e.type === "pointercancel") return;
    const b = this.hitBanner(p);
    if (b !== null) { this.house = this.house === b ? null : b; this.on.house(this.house); return; }
    // The tree can move when somebody is picked, so a quick second click is on whoever the first one was on.
    const last = this.tapped, now = performance.now(), twice = !!last && now - last.t < 400 && Math.hypot(p.x - last.x, p.y - last.y) < 10;
    if (twice && last.shut) return;
    const id = twice ? last.id : this.hitNode(p), over = this.on.tap(id);
    // Picking the same person again puts them back.
    const to = id === this.selected ? null : id;
    this.tapped = { id, x: p.x, y: p.y, t: now, shut: over || to === null };
    if (over) return;
    this.selected = to;
    this.house = null;
    if (to !== null && this.manual) this.seek = { id: to, until: this.now + 1.2 };
    this.on.pick(to);
  };
  private tapped: { id: Id | null; x: number; y: number; t: number; shut: boolean } | null = null;
  private leave = () => { this.hover = null; };
  private wheel = (e: WheelEvent) => {
    e.preventDefault();
    if (e.ctrlKey || Math.abs(e.deltaY) >= Math.abs(e.deltaX)) this.zoomAt(this.local(e), Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0016)));
  };
  zoomAt(p: Pt, f: number) {
    this.take();
    const w = this.toWorld(p.x, p.y);
    this.cam.z = clamp(this.cam.z * f, this.album ? 0.07 : 0.18, 2.6);
    this.cam.x = w.x - (p.x - this.w / 2) / this.cam.z;
    this.cam.y = w.y - (p.y - this.h / 2) / this.cam.z;
    this.camTo = { ...this.cam };
  }
  private hitNode(p: Pt): Id | null {
    const w = this.toWorld(p.x, p.y);
    let best: Id | null = null, d = this.album ? Math.max(48, 15 / this.cam.z) : 48;
    for (const n of this.nodes.values()) {
      if (n.alpha < 0.4) continue;
      const k = Math.max(Math.abs(n.x - w.x), Math.abs(n.y + 6 - w.y) * 0.85);
      if (k < d) { d = k; best = n.id; }
    }
    return best;
  }

  // ---- the frame -----------------------------------------------------------

  private frame = (ms: number) => {
    this.raf = requestAnimationFrame(this.frame);
    // Sixty times a second is plenty. Some screens ask for twice that.
    if (ms - this.clock * 1000 < 1000 / 60 - 3) return;
    const dt = this.dt = Math.min(0.05, Math.max(0.001, ms / 1000 - this.clock));
    this.clock = ms / 1000;
    this.now += dt;
    if (!this.realm || !this.layout) return;
    // Behind a page everything still comes to rest, and then there is nothing left to work out.
    if (this.under && this.now > this.under + 4) return;
    this.update(dt);
    if (this.under && this.now > this.under) return;
    const y = this.album?.who === null ? Math.round(clamp(this.cam.y / PX_YEAR, 0, this.realm.t / 12)) * 12 : null;
    if (y !== this.year) this.on.year(this.year = y);
    this.draw();
  };
  /** A whole page has opened over the tree, so there is no use painting it once that has faded in. */
  private under = 0;
  /** How far down everybody's tree they are looking. */
  private year: number | null = null;
  hide(on: boolean) { this.under = on ? this.under || this.now + 1 : 0; }

  private update(dt: number) {
    const s = this.realm!;
    this.month += (s.t - this.month) * (1 - Math.exp(-dt * 5));
    const war = threadsOf(s, "war")[0];
    const to = (k: "dark" | "sick" | "gold", v: number, r: number) => { this.mood[k] += (v - this.mood[k]) * (1 - Math.exp(-dt * r)); };
    this.sick = Math.max(0, this.sick - dt);
    to("dark", war && !this.hiddenThreads.has(war.id) ? 0.93 : this.crown.mode === "float" ? 0.5 : 0, 1.6);
    to("sick", this.sick > 0 ? 1 : 0, 1.4);
    to("gold", 0, 1.2);
    if (this.mood.dark > 0.7 && Math.random() < dt * 4 && !this.fx.calm) {
      const p = this.toWorld(Math.random() * this.w, this.h + 10);
      this.fx.emit("spark", p.x, p.y, 1, { colours: ["#ff8a3a", "#ffc83a", "#ff5a36"], angle: -Math.PI / 2, cone: 0.7, speed: 160 / this.cam.z, drag: 0.15, life: 3.4, size: 3 / this.cam.z, front: false });
    }

    const who = this.album?.who ?? null, eye = this.hover ?? this.selected, kin = this.kin;
    if (who === null) { kin.line = null; kin.eye = null; kin.k = 0; }
    else {
      const seen = eye !== null && eye !== who && this.layout!.spots.has(eye) ? eye : null;
      if (seen !== null && (seen !== kin.eye || kin.of !== this.layout)) kin.line = lineBetween(this.layout!, seen, who);
      // Keep the last one while everybody comes back.
      if (seen === null && kin.of !== this.layout) kin.line = null;
      kin.eye = seen; kin.of = this.layout;
      kin.k += ((seen !== null && kin.line ? 1 : 0) - kin.k) * (1 - Math.exp(-dt * (seen !== null ? 12 : 7)));
    }
    const about = this.topic;
    about.k += ((about.on ? 1 : 0) - about.k) * (1 - Math.exp(-dt * 7));
    if (about.lead) {
      const pts = about.ids.map((i) => this.layout!.spots.get(i)).filter((p): p is Pt => !!p);
      if (pts.length) this.nudge(pts);
    } else if (!this.manual) {
      if (this.shot && this.now < this.shot.until) {
        const pts = this.shot.ids.map((i) => this.layout!.spots.get(i) ?? this.nodes.get(i)).filter((p): p is Pt => !!p);
        if (pts.length) this.camTo = this.docked ? this.aim(pts, this.shot.z, 0.5, 120, this.wordless ? 0 : this.inset.bottom + this.covered) : this.fit(pts, this.shot.z, 0.5, 150);
      } else { this.shot = null; this.overview(); if (this.docked && this.selected !== null) { const p = this.layout!.spots.get(this.selected); if (p) this.nudge([p]); } }
    } else if (this.seek && this.now < this.seek.until) { const p = this.layout!.spots.get(this.seek.id); if (p) this.nudge([p]); }
    const k = 1 - Math.exp(-dt * (this.shot || about.lead ? 2.6 : 1.7));
    this.cam.x += (this.camTo.x - this.cam.x) * k;
    this.cam.y += (this.camTo.y - this.cam.y) * k;
    this.cam.z += (this.camTo.z - this.cam.z) * k;

    const eyes = this.attention && this.now < this.attention.until ? this.attention.ids.map((i) => this.pos(i)) : null;
    for (const n of [...this.nodes.values()]) {
      const p = P(s, n.id);
      const spring = (x: number, v: number, t: number, st: number, dm: number) => v + ((t - x) * st - v * dm) * dt;
      n.vx = spring(n.x, n.vx, n.tx, 34, 8);
      n.vy = spring(n.y, n.vy, n.ty, 34, 8);
      n.x += n.vx * dt;
      n.y += n.vy * dt;
      if (n.scale < 0) n.scale = Math.min(0, n.scale + dt * 1.5);
      else { n.vs = spring(n.scale, n.vs, n.ts, 170, 13); n.scale = Math.max(0, n.scale + n.vs * dt); }
      n.vr = spring(n.rot, n.vr, 0, 90, 8);
      n.rot += n.vr * dt + n.vx * 0.00006;
      n.alpha += (n.ta - n.alpha) * (1 - Math.exp(-dt * 3));
      if (n.ta === 0 && n.alpha < 0.03) { this.nodes.delete(n.id); this.grown.delete(n.id); this.forget(n.id); continue; }
      const gone = p.died !== null && !this.undead.has(n.id) && !this.album;
      n.stone += ((gone ? 1 : 0) - n.stone) * (1 - Math.exp(-dt * 2.2));
      n.bars += ((p.standing === "jail" && !gone ? 1 : 0) - n.bars) * (1 - Math.exp(-dt * 7));
      n.flash = Math.max(0, n.flash - dt * 2.4);
      if (n.exprFor > 0 && (n.exprFor -= dt) <= 0) n.expr = null;
      // Eyes: at the scandal if there is one, then at whoever is on their mind.
      const look = eyes ? eyes.find((q) => q !== n) ?? null : this.onMind(n.id);
      const tx = look ? clamp((look.x - n.x) / 130, -1, 1) : Math.sin(this.now * 0.31 + n.id * 2.1) > 0.55 ? Math.sign(Math.sin(n.id * 7 + Math.floor(this.now * 0.1))) * 0.8 : 0;
      const ty = look ? clamp((look.y - n.y) / 130, -1, 1) : 0;
      n.gx += (tx - n.gx) * (1 - Math.exp(-dt * 9));
      n.gy += (ty - n.gy) * (1 - Math.exp(-dt * 9));
      if ((n.blinkAt -= dt) < -0.13) n.blinkAt = 1.6 + Math.random() * 5;
    }
    for (const o of [...this.crests.values()]) {
      const sp = (x: number, v: number, t: number) => v + ((t - x) * 34 - v * 8) * dt;
      o.vx = sp(o.x, o.vx, o.tx); o.x += o.vx * dt;
      o.vy = sp(o.y, o.vy, o.ty); o.y += o.vy * dt;
      o.vs += ((o.ts - o.scale) * 150 - o.vs * 11) * dt;
      o.scale = Math.max(0, o.scale + o.vs * dt);
      o.vr += (-o.rot * 90 - o.vr * 7) * dt;
      o.rot += o.vr * dt;
      const fallen = H(s, o.id).fallen !== null && H(s, o.id).joined === null && !s.people.some((p) => p.house === o.id && this.undead.has(p.id));
      o.crack += ((fallen ? 1 : 0) - o.crack) * (1 - Math.exp(-dt * 2));
      if (o.ts === 0 && o.scale < 0.02) this.crests.delete(o.id);
    }
    for (const [k2, v] of this.grown) if (v < 1) this.grown.set(k2, Math.min(1, v + dt * 0.95));
    for (const [k2, v] of this.tied) if (v < 1) this.tied.set(k2, Math.min(1, v + dt * 0.7));
    if (!this.behind) for (const { u } of this.layout!.couples) if (u.endHow === "annulled") { const v = this.frayed.get(u.id) ?? 0; if (v < 1) this.frayed.set(u.id, Math.min(1, v + dt * 1.6)); }
    for (const h of livingHouses(s)) { const v = this.power.get(h.id) ?? 0; this.power.set(h.id, v + (h.power - v) * (1 - Math.exp(-dt * 2))); }
    this.moveCrown(dt);
    this.fx.step(dt);
  }

  private onMind(id: Id): Pt | null {
    for (const t of this.realm!.threads) {
      if (t.kind === "plot" && t.by === id) return this.nodes.get(t.victim) ?? null;
      if (t.kind === "claim" && t.by === id) return this.nodes.get(t.against) ?? null;
      if (t.kind === "affair" && (t.a === id || t.b === id)) return this.nodes.get(t.a === id ? t.b : t.a) ?? null;
      if (t.kind === "courtship") {
        if (t.suitors.some((q) => q.who === id)) return this.nodes.get(t.target) ?? null;
        if (t.target === id && t.suitors.length) return this.nodes.get([...t.suitors].sort((a, b) => b.score - a.score)[0].who) ?? null;
      }
    }
    return null;
  }

  // ---- the crown -----------------------------------------------------------

  private crownSeat(): Pt {
    const cr = this.crown;
    const s = this.realm!;
    if (cr.mode === "float") {
      const w = threadsOf(s, "war").find((t) => !this.hiddenThreads.has(t.id));
      if (w && w.sides.length > 1) {
        // It drifts towards whoever is winning. This is the whole war in one object.
        const sum = w.sides.reduce((a, z) => a + z.str ** 2, 0);
        let x = 0, y = 0;
        for (const z of w.sides) { const p = this.pos(z.claimant); x += (p.x * z.str ** 2) / sum; y += (p.y * z.str ** 2) / sum; }
        return { x, y: y - 96 };
      }
    }
    if (cr.holder === null) return { x: this.cam.x, y: this.cam.y - 100 };
    const p = this.pos(cr.holder);
    return { x: p.x, y: p.y - (cr.mode === "float" ? 110 : 40) };
  }
  sendCrown(id: Id, secs: number, land: () => void) {
    const c = this.crown;
    c.from = { x: c.x, y: c.y };
    c.holder = id;
    c.mode = "fly";
    c.k = 0;
    c.dur = secs;
    c.land = land;
  }
  private moveCrown(dt: number) {
    const c = this.crown, seat = this.crownSeat();
    if (c.mode === "fly") {
      c.k = Math.min(1, c.k + dt / c.dur);
      const e = easeInOut(c.k), d = Math.hypot(seat.x - c.from.x, seat.y - c.from.y);
      c.x = c.from.x + (seat.x - c.from.x) * e;
      c.y = c.from.y + (seat.y - c.from.y) * e - Math.sin(e * Math.PI) * Math.min(220, 70 + d * 0.3);
      c.rot = Math.sin(e * Math.PI) * (seat.x > c.from.x ? 1 : -1) * 0.9 + e * 6.283 * Math.sign(seat.x - c.from.x || 1);
      if (Math.random() < dt * 60) this.fx.emit("star", c.x, c.y - 10, 1, { colours: [GOLD, "#fff3c4"], speed: 30, life: 0.8, size: 5 });
      if (c.k >= 1) { c.mode = "on"; c.rot = 0; c.land?.(); c.land = null; }
      return;
    }
    const n = c.holder !== null ? this.nodes.get(c.holder) : undefined;
    const k = 1 - Math.exp(-dt * (c.mode === "on" ? 22 : 2.2));
    c.x += (seat.x - c.x) * k;
    c.y += (seat.y + (c.mode === "float" ? Math.sin(this.now * 1.7) * 9 : 0) - c.y) * k;
    c.rot += ((c.mode === "float" ? Math.sin(this.now * 1.1) * 0.16 : (n?.rot ?? 0) - 0.09) - c.rot) * (1 - Math.exp(-dt * 6));
  }

  // ---- drawing -------------------------------------------------------------

  private draw() {
    const c = this.c, s = this.realm!;
    const { dark, sick, gold } = this.mood;
    const paper = mix(mix(mix(CREAM, "#c9d2a0", sick * 0.75), "#fff0c0", gold * 0.6), "#0b1130", dark);
    const faint = mix(INK, CREAM, dark);
    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    c.fillStyle = paper;
    c.fillRect(0, 0, this.w, this.h);
    const sh = this.fx.shake;
    const sx = sh ? (Math.random() - 0.5) * sh : 0, sy = sh ? (Math.random() - 0.5) * sh : 0;
    if (!this.album || this.album.who === null) this.drawPaper(c, faint, paper, dark);
    c.save();
    c.translate(this.w / 2 + sx, this.h / 2 + sy);
    c.scale(this.cam.z, this.cam.z);
    c.translate(-this.cam.x, -this.cam.y);

    const v = this.view(90);
    this.drawBranches(c, paper, dark);
    this.drawCouples(c, dark);
    this.drawUndercurrents(c, dark);
    for (const o of this.crests.values()) if (o.x > v.x1 && o.x < v.x2 && o.y > v.y1 && o.y < v.y2) this.drawCrest(c, o, dark);
    this.fx.drawBits(c, false);
    this.fitPlates();
    const order = [...this.nodes.values()].sort((a, b) => a.y - b.y);
    for (const n of order) if (n.x > v.x1 && n.x < v.x2 && n.y > v.y1 && n.y < v.y2) {
      this.drawPerson(c, n, dark);
    }
    this.drawTies(c);
    this.drawThreadsAbove(c, dark);
    this.fx.drawActs(c, false);
    for (const id of this.rivals) {
      const n = this.nodes.get(id);
      if (!n || n.scale < 0.05 || id === this.crown.holder) continue;
      c.save(); c.translate(n.x, n.y - 36 * n.scale); c.rotate(n.rot - 0.09);
      drawCrown(c, 38 * Math.min(1.3, n.scale), HOUSE_COLOURS[H(s, P(s, id).house).color].main);
      c.restore();
    }
    for (const id of this.lords.keys()) this.drawRank(c, id);
    this.drawCrownNow(c);
    this.drawKin(c, paper, dark);
    this.drawTopic(c, paper, dark);
    this.fx.drawBits(c, true);
    c.restore();
    this.fx.drawActs(c, true);
    this.drawBanners(c, dark);
  }
  private drawPerson(c: C, n: Node, dark: number) {
    const s = this.realm!;
    this.drawNode(c, n, dark, this.album?.who === n.id ? 1 : 0);
    if (this.album && P(s, n.id).crowned !== null && n.id !== this.crown.holder && !this.rivals.has(n.id)) { c.save(); c.translate(n.x, n.y - 36 * n.scale); c.rotate(-0.09); drawCrown(c, 38 * n.scale, HOUSE_COLOURS[H(s, P(s, n.id).house).color].main); c.restore(); }
  }
  /** From whoever is being pointed at to whoever this tree is about, in front of everybody else. */
  private drawKin(c: C, paper: string, dark: number) {
    const { line, k } = this.kin;
    if (!line || k < 0.01) return;
    const v = this.view(20);
    c.globalAlpha = 0.72 * k;
    c.fillStyle = paper;
    c.fillRect(v.x1, v.y1, v.x2 - v.x1, v.y2 - v.y1);
    c.globalAlpha = 1;
    this.drawBranches(c, paper, dark, line.births);
    this.drawCouples(c, dark, line.couples);
    for (const n of line.people.map((id) => this.nodes.get(id)).filter((n) => n !== undefined).sort((a, b) => a.y - b.y)) {
      if (n.scale < 0.05) continue;
      this.drawPerson(c, n, dark);
      this.drawRank(c, n.id);
      if (n.id === this.crown.holder) this.drawCrownNow(c);
    }
  }
  /** The people a panel is about, in front of everybody else. */
  private drawTopic(c: C, paper: string, dark: number) {
    const { ids, k } = this.topic;
    if (k < 0.01) return;
    const v = this.view(20);
    c.globalAlpha = 0.72 * k;
    c.fillStyle = paper;
    c.fillRect(v.x1, v.y1, v.x2 - v.x1, v.y2 - v.y1);
    c.globalAlpha = 1;
    for (const id of ids) {
      const n = this.nodes.get(id);
      if (!n || n.scale < 0.05) continue;
      this.drawNode(c, n, dark, k);
      this.drawRank(c, id);
      if (id === this.crown.holder) this.drawCrownNow(c);
    }
  }
  private drawRank(c: C, id: Id) {
    const s = this.realm!, l = this.lords.get(id), n = this.nodes.get(id);
    if (!l || !n || n.scale < 0.05 || n.stone > 0.5 || id === this.crown.holder) return;
    c.save();
    c.globalAlpha = n.alpha * (this.house === null || this.house === l.house ? 1 : 0.25) * this.clear(n, 40);
    c.translate(n.x, n.y - (FACE / 2 - 1) * n.scale + (this.fx.calm ? 0 : Math.sin(this.now * 1.3 + n.id * 1.9) * 1.3));
    c.rotate(n.rot);
    drawCoronet(c, (l.rank === "duke" ? 36 : 30) * Math.min(1.3, n.scale), l.rank, HOUSE_COLOURS[H(s, l.house).color].main);
    c.restore();
  }
  private view(pad: number) {
    const a = this.toWorld(0, 0), b = this.toWorld(this.w, this.h);
    return { x1: a.x - pad, y1: a.y - pad, x2: b.x + pad, y2: b.y + pad };
  }

  private drawPaper(c: C, faint: string, paper: string, dark: number) {
    const s = this.realm!, z = this.cam.z;
    const yOf = (w: number) => (w - this.cam.y) * z + this.h / 2;
    const nowY = yOf(yearY(this.month));
    // Decades, huge and faint, as if printed on the sheet.
    const size = clamp(150 * z, 54, 130);
    // On a phone there is no room for that, so each one is a small label on its own line.
    const small = this.wordless;
    c.font = `${small ? 12 : size}px ${this.face}`;
    c.textBaseline = "top";
    const decade = PX_YEAR * 10 * z, every = [10, 20, 50].find((n) => decade * n / 10 >= size * 0.95) ?? 100;
    const first = Math.floor((((0 - this.h / 2) / z + this.cam.y) / PX_YEAR) / every) * every;
    for (let y = first; yOf(y * PX_YEAR) < Math.min(this.h, nowY); y += every) {
      const py = yOf(y * PX_YEAR);
      c.fillStyle = alpha(faint, small ? 0.45 : 0.06);
      c.fillText(String(s.startYear + y), small ? 6 : 14, py + (small ? 5 : 4));
      c.fillStyle = alpha(faint, 0.22);
      c.fillRect(0, Math.round(py), this.w, 1.5);
    }
    // The unwritten part of the page.
    if (nowY < this.h) {
      c.fillStyle = mix(paper, dark > 0.5 ? "#000000" : "#d3ccbd", 0.55);
      c.fillRect(0, nowY, this.w, this.h - nowY);
      c.beginPath();
      for (let x = 0; x <= this.w; x += 14) c.lineTo(x, nowY + Math.sin(x * 0.045 + this.now * 1.2) * 1.4);
      c.lineWidth = 4;
      c.strokeStyle = mix(INK, GOLD, 0.25 + dark * 0.75);
      c.stroke();
    }
  }

  /** A point on the cord between two partners. It goes over the heads of anyone sitting between them. */
  private cord(cp: Couple, t: number): Pt | null {
    const a = this.nodes.get(cp.a), b = this.nodes.get(cp.b);
    if (!a || !b) return null;
    const dir = Math.sign(b.x - a.x) || 1, inset = cp.arch ? 12 : 30, x1 = a.x + dir * inset * a.ts, x2 = b.x - dir * inset * b.ts;
    return { x: x1 + (x2 - x1) * t, y: a.y + (b.y - a.y) * t - (cp.arch ? 34 + Math.sin(Math.PI * t) ** 0.5 * 30 : 0) };
  }
  /** The knot a couple's children hang from. */
  private knot(cp: Couple): Pt | null {
    const a = this.nodes.get(cp.a), b = this.nodes.get(cp.b), m = this.nodes.get(cp.hub);
    if (!a || !b) return null;
    const x = knotX(a.x, b.x, m ? m.x : a.x), p = this.cord(cp, 0)!, q = this.cord(cp, 1)!;
    return { x, y: this.cord(cp, clamp((x - p.x) / (q.x - p.x || 1)))!.y };
  }

  /** Points along a branch, from the parents' knot, along the rail they share, down to the child. */
  private path(b: Branch): Pt[] | null {
    const n = this.nodes.get(b.child);
    if (!n) return null;
    let from: Pt | null = null, base = 0;
    if (b.crest !== null) { const o = this.crests.get(b.crest); if (o) { from = { x: o.x, y: o.y + 34 }; base = o.y; }
      else { const f = this.nodes.get(H(this.realm!, b.crest).founder ?? -1); if (f) { from = { x: f.x, y: f.y - 32 * f.ts - 17 }; base = from.y - b.rail; } } }
    else if (b.from !== null) {
      const p = this.nodes.get(b.from);
      const cp = b.other !== null ? this.pairs.get(b.from < b.other ? `${b.from}-${b.other}` : `${b.other}-${b.from}`) : undefined;
      if (p) { from = (cp && this.knot(cp)) ?? { x: p.x, y: p.y + 40 }; base = p.y; }
    }
    if (!from) return null;
    const end = { x: n.x, y: n.y - 32 * n.ts }, rail = Math.min(base + b.rail, end.y - 4);
    const pts: Pt[] = [];
    if (b.far) {
      const reach = Math.max(46, Math.abs(end.y - rail) * 0.55), a1 = { x: from.x, y: rail + reach }, a2 = { x: end.x, y: end.y - reach };
      pts.push(from);
      for (let i = 0; i <= 26; i++) { const t = i / 26, m = 1 - t; pts.push({ x: m * m * m * from.x + 3 * m * m * t * a1.x + 3 * m * t * t * a2.x + t * t * t * end.x, y: m * m * m * rail + 3 * m * m * t * a1.y + 3 * m * t * t * a2.y + t * t * t * end.y }); }
      return pts;
    }
    const dx = end.x - from.x, r = Math.min(20, Math.abs(dx) / 2, Math.max(2, end.y - rail)), sg = Math.sign(dx);
    const bend = (p0: Pt, p1: Pt, p2: Pt) => { for (let i = 1; i <= 5; i++) { const t = i / 5, m = 1 - t; pts.push({ x: m * m * p0.x + 2 * m * t * p1.x + t * t * p2.x, y: m * m * p0.y + 2 * m * t * p1.y + t * t * p2.y }); } };
    const go = (p: Pt) => { const o = pts[pts.length - 1], k = Math.max(1, Math.ceil(Math.hypot(p.x - o.x, p.y - o.y) / 22)); for (let i = 1; i <= k; i++) pts.push({ x: o.x + ((p.x - o.x) * i) / k, y: o.y + ((p.y - o.y) * i) / k }); };
    pts.push(from);
    go({ x: from.x, y: rail - r });
    if (r > 1) { bend({ x: from.x, y: rail - r }, { x: from.x, y: rail }, { x: from.x + sg * r, y: rail }); go({ x: end.x - sg * r, y: rail }); bend({ x: end.x - sg * r, y: rail }, { x: end.x, y: rail }, { x: end.x, y: rail + r }); }
    go(end);
    // Drawn by hand, not by ruler. The wobble depends only on place, so shared rails stay shared.
    return pts.map((p, i) => (i === 0 || i === pts.length - 1 ? p : { x: p.x + Math.sin(p.y * 0.06) * 1.3, y: p.y + Math.sin(p.x * 0.035) * 1.5 }));
  }
  private trace(c: C, pts: Pt[], k = 1) { c.beginPath(); this.extend(c, pts, k); }
  private extend(c: C, pts: Pt[], k = 1) {
    const last = (pts.length - 1) * clamp(k);
    c.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i <= Math.floor(last); i++) c.lineTo(pts[i].x, pts[i].y);
    const f = last % 1, i = Math.floor(last);
    if (f > 0 && pts[i + 1]) c.lineTo(pts[i].x + (pts[i + 1].x - pts[i].x) * f, pts[i].y + (pts[i + 1].y - pts[i].y) * f);
  }
  along(pts: Pt[], k: number): Pt {
    const f = clamp(k) * (pts.length - 1), i = Math.min(pts.length - 2, Math.floor(f)), t = f - i;
    return { x: pts[i].x + (pts[i + 1].x - pts[i].x) * t, y: pts[i].y + (pts[i + 1].y - pts[i].y) * t };
  }

  private drawBranches(c: C, paper: string, dark: number, only?: Set<string>) {
    const s = this.realm!, L = this.layout!;
    const heirPath = new Set<Id>();
    const top = this.crown.holder;
    if (top !== null && this.line.length) {
      // The road the crown will take: from monarch down to the heir.
      for (let id: Id | null = this.line[0], i = 0; id !== null && id !== top && i < 6; i++) { heirPath.add(id); const b = L.branches.find((q) => q.child === id); id = b ? (b.from) : null; const p = id !== null ? P(s, id) : null; if (p && p.id !== top && s.unions.some((u) => (u.a === p.id && u.b === top) || (u.b === p.id && u.a === top))) break; }
    }
    // Point at somebody, and their own parents and children stand out.
    const own = this.album !== null && this.album.who !== null, eye = own ? null : this.hover ?? this.selected;
    if (!only) this.parents.clear();
    if (!only && own && this.kin.eye !== null) for (const id of this.kin.line?.people ?? []) this.parents.set(id, HOUSE_COLOURS[H(s, this.houseOf(P(s, id))).color].main);
    const drawn: { b: Branch; pts: Pt[]; col: string; w: number; k: number; a: number }[] = [];
    const v = this.view(30), seen = (pts: Pt[]) => pts.some((p) => p.x > v.x1) && pts.some((p) => p.x < v.x2) && pts.some((p) => p.y > v.y1) && pts.some((p) => p.y < v.y2);
    for (const b of L.branches) {
      if (only && !only.has(`${b.child}|${b.from}`) && !only.has(`${b.child}|${b.other}`)) continue;
      const pts = this.path(b);
      if (!pts) continue;
      const n = this.nodes.get(b.child)!, p = P(s, b.child);
      const live = this.album !== null || this.fertile.has(b.child);
      const hc = HOUSE_COLOURS[H(s, this.houseOf(p)).color];
      const focus = this.house === null || this.houseOf(p) === this.house;
      const mine = only !== undefined || eye !== null && (b.child === eye || b.from === eye || b.other === eye);
      const col = mix(hc.main, mix("#b3aa98", "#4b423c", dark), live ? 0 : 0.8);
      if (b.child === eye) for (const q of [b.from, b.other]) if (q !== null) this.parents.set(q, hc.main);
      if (!seen(pts)) continue;
      drawn.push({ b, pts, col, w: b.far ? (mine ? 3.6 : live ? 2.8 : 2) : live ? 5 : 3, k: this.grown.get(b.child) ?? 0, a: n.alpha * (b.far ? (mine ? 1 : eye === null && live ? 0.7 : 0.34) : eye !== null && !mine ? 0.42 : 1) * (focus ? 1 : 0.22) });
    }
    // Whoever still carries the name goes on top, so the stem is the family's colour.
    drawn.sort((p, q) => (p.b.far ? 0 : 1) - (q.b.far ? 0 : 1) || p.a - q.a || p.w - q.w);
    c.lineCap = "round";
    c.lineJoin = "round";
    // Neighbours in the same ink go down in one stroke. Anything see-through has to go down on its own.
    let pen = "";
    const lift = () => { if (pen) c.stroke(); pen = ""; };
    const draw = (d: (typeof drawn)[number], width: number, col: string, dash = false) => {
      const want = d.a > 0.999 ? `${width}|${col}|${dash}` : "";
      if (!want || want !== pen) {
        lift();
        c.globalAlpha = d.a; c.lineWidth = width; c.strokeStyle = col; c.setLineDash(dash ? [9, 9] : []);
        c.beginPath();
      }
      this.extend(c, d.pts, d.k);
      pen = want;
      if (!want) c.stroke();
    };
    const edge = mix(INK, "#000000", dark);
    for (const d of drawn) if (d.k > 0) draw(d, d.w + (d.b.far ? 3 : 4), d.b.far ? paper : edge);
    lift();
    for (const d of drawn) if (d.k > 0) {
      const p = P(s, d.b.child), own = H(s, this.houseOf(p));
      draw(d, d.w, d.col, p.bastard || p.standing === "exile" || p.disinherited);
      const road = heirPath.has(d.b.child) && d.k >= 1 && this.crown.mode === "on", pinned = own.founder === p.id && !d.b.far && d.k >= 1 && this.crown.holder !== p.id;
      if (!road && !pinned && d.k >= 1) continue;
      lift();
      c.setLineDash([]);
      c.globalAlpha = d.a;
      if (road) {
        for (let i = 0; i < 3; i++) {
          const q = this.along(d.pts, (this.now * 0.42 + i / 3) % 1);
          c.fillStyle = GOLD;
          c.strokeStyle = INK;
          c.lineWidth = 1.5;
          c.beginPath();
          c.moveTo(q.x, q.y - 5.5); c.lineTo(q.x + 4.5, q.y); c.lineTo(q.x, q.y + 5.5); c.lineTo(q.x - 4.5, q.y);
          c.closePath();
          c.fill();
          c.stroke();
        }
      }
      if (pinned) this.pin(c, own.id, d.pts[d.pts.length - 1].x, d.pts[d.pts.length - 1].y - 17);
      if (d.k < 1) { const q = this.along(d.pts, d.k); c.fillStyle = CREAM; c.beginPath(); c.arc(q.x, q.y, 5, 0, 6.283); c.fill(); }
    }
    lift();
    c.setLineDash([]);
    c.globalAlpha = 1;
    if (only) return;
    // Where a line stopped, a bare twig.
    for (const [id, count] of L.twigs) {
      const n = this.nodes.get(id);
      if (!n) continue;
      c.strokeStyle = mix("#a79d8a", "#5a4f47", dark);
      c.lineWidth = 3;
      c.globalAlpha = n.alpha;
      for (let i = 0; i < Math.min(4, count); i++) {
        const x = n.x - 24 + i * 9, y = n.y + 46, l = 16 + hash(id, i) * 10;
        c.beginPath();
        c.moveTo(x, y); c.lineTo(x - 2 + hash(i, id) * 4, y + l * 0.6); c.lineTo(x - 5 + hash(i, id, 2) * 10, y + l);
        c.stroke();
      }
    }
    c.globalAlpha = 1;
  }

  /** A small shield on the branch: a new house starts here. */
  private pin(c: C, id: Id, x: number, y: number) {
    const h = H(this.realm!, id);
    c.save(); c.translate(x, y); c.scale(0.36, 0.36);
    this.stamp(c, `pin|${id}|${h.name}`, [-52, -56, 104, 116], (g) => {
      shieldPath(g);
      g.lineWidth = 14; g.strokeStyle = INK; g.stroke();
      g.clip(); g.translate(-38, -42); drawArms(g, h, 76, 86); shine(g, 76, 86);
    });
    c.restore();
  }

  /** Marriage is a cord plaited from both houses. A broken one hangs loose, but the children still hold on. */
  private drawCouples(c: C, dark: number, only?: Set<string>) {
    const s = this.realm!, v = this.view(80);
    for (const cp of this.layout!.couples) {
      if (only && !only.has(tie(cp.a, cp.b))) continue;
      const { u } = cp, a = this.nodes.get(cp.a), b = this.nodes.get(cp.b);
      if (!a || !b || a.scale <= 0.05 || b.scale <= 0.05) continue;
      if (Math.max(a.x, b.x) < v.x1 || Math.min(a.x, b.x) > v.x2 || Math.max(a.y, b.y) < v.y1 || Math.min(a.y, b.y) > v.y2) continue;
      const k = this.tied.get(u.id) ?? 1, cut = this.frayed.get(u.id) ?? 0, knot = this.knot(cp);
      const p = this.cord(cp, 0)!, q = this.cord(cp, 1)!, len = Math.abs(q.x - p.x);
      const over = u.end !== null && (cut > 0 || (u.endHow === "death" && !this.undead.has(u.a) && !this.undead.has(u.b)));
      const cols = [a, b].map((n) => mix(HOUSE_COLOURS[H(s, this.houseOf(P(s, n.id))).color].main, mix("#a79d8a", "#5a4f47", dark), over ? 0.7 : 0));
      const amp = 4.6 + (1 - u.love) * 2.4, turns = Math.max(2, Math.round((len / 38) * (0.7 + u.love)));
      // The knot belongs to the children. The tear is always on the far side of it.
      const at = knot ? clamp((knot.x - p.x) / (q.x - p.x || 1)) : 0.5, tear = at < 0.6 ? at + (1 - at) * 0.5 : at * 0.5, gap = cut * Math.min(0.2, 13 / Math.max(1, len));
      c.globalAlpha = Math.min(a.alpha, b.alpha) * (this.house === null ? 1 : 0.4);
      const N = Math.max(12, turns * 6);
      for (const w of [0, 1]) for (const strand of [0, 1]) for (const [from, to] of cut > 0 ? [[0, tear - gap], [tear + gap, 1]] : [[0, 1]]) {
        c.beginPath();
        for (let i = 0; i <= N; i++) {
          const t = i / N;
          if (t < from || t > to || t > k) continue;
          const o = this.cord(cp, t)!, loose = cut > 0 ? Math.max(0, 1 - Math.abs(t - tear) / 0.2) * cut : 0;
          c.lineTo(o.x, o.y + Math.sin(t * turns * Math.PI) * amp * (strand ? 1 : -1) + loose * (strand ? 9 : 3));
        }
        c.lineWidth = (w ? 3.6 : 6.8) - (over ? 1 : 0);
        c.strokeStyle = w ? cols[strand] : INK;
        c.stroke();
      }
      c.globalAlpha = 1;
    }
  }

  /** Anything sliding up behind the hanging banners fades, so the two never read as one. */
  private hang = { x: 0, y: 0 };
  private clear(p: Pt, r: number) {
    const x = (p.x - r - this.cam.x) * this.cam.z + this.w / 2, y = (p.y - r - this.cam.y) * this.cam.z + this.h / 2;
    return x > this.hang.x ? 1 : clamp((y - this.hang.y + 50) / 60, 0.1, 1);
  }

  private drawCrest(c: C, o: Crest, dark: number) {
    if (o.scale <= 0.01) return;
    const s = this.realm!, h = H(s, o.id);
    c.save();
    c.globalAlpha = (this.house === null || this.house === o.id ? 1 : 0.35) * this.clear(o, 60);
    c.translate(o.x, o.y);
    c.rotate(o.rot);
    c.scale(o.scale * 0.84, o.scale * 0.84);
    const crack = Math.round(o.crack * 20) / 20, night = dark > 0.5;
    this.stamp(c, `crest|${o.id}|${h.name}|${crack}|${night}`, [-44, -50, 92, 104], (g) => {
      shieldPath(g, 5, 5); g.fillStyle = night ? "#000" : INK; g.fill();
      g.save();
      shieldPath(g); g.clip();
      g.translate(-38, -42); drawArms(g, h, 76, h.arms.length ? 80 : 74, crack * 0.85); shine(g, 76, 86);
      g.restore();
      shieldPath(g); g.lineWidth = 5; g.strokeStyle = INK; g.stroke();
      if (crack > 0.1) {
        g.globalAlpha = crack; g.lineWidth = 4;
        g.beginPath(); g.moveTo(6, -44); g.lineTo(-6, -20); g.lineTo(9, -4); g.lineTo(-8, 16); g.lineTo(3, 44); g.stroke();
      }
    });
    this.tag(c, h.name.toUpperCase(), 0, 56, INK, CREAM, 13, 110);
    c.restore();
  }

  private tag(c: C, text: string, x: number, y: number, bg: string, fg: string, size: number, max: number, extra = "") {
    c.font = `${size}px ${this.face}`;
    c.textBaseline = "middle";
    let w = c.measureText(text).width;
    if (w > max) { size *= max / w; c.font = `${size}px ${this.face}`; w = max; }
    const small = extra ? size * 0.88 : 0;
    let ew = 0;
    if (extra) { c.save(); c.font = `700 ${small}px ${TEXT}`; ew = c.measureText(extra).width + 5; c.restore(); }
    const W = w + ew + 10, hh = size * 1.55;
    c.fillStyle = bg;
    c.fillRect(x - W / 2, y - hh / 2, W, hh);
    c.fillStyle = fg;
    c.textAlign = "left";
    c.fillText(text, x - W / 2 + 5, y + size * 0.05);
    if (extra) { c.font = `700 ${small}px ${TEXT}`; c.globalAlpha *= 0.72; c.fillText(extra, x - W / 2 + 5 + w + 5, y + size * 0.05); c.globalAlpha /= 0.72; }
  }

  faceOf(p: Person, expr: Expr): Face {
    const s = this.realm!;
    const dress: Dress = p.standing === "cloister" ? "cloister" : this.rivals.has(p.id) || this.crown.holder === p.id && this.crown.mode !== "float" || (p.crowned !== null && p.id === this.crown.holder) ? "royal"
      : p.returned !== undefined && s.t - p.returned < 60 ? "stranger" : this.line[0] === p.id && p.died === null ? "heir" : "noble";
    const h = H(s, this.houseOf(p));
    return { genes: p.genes, sex: p.sex, age: ageOf(s, p), colour: HOUSE_COLOURS[h.color], expr, dress, scar: p.scar, seed: p.id, rest: restOf(p.drives) };
  }
  private faceKey(f: Face, id: Id): string {
    const bucket = f.age < 3 ? 0 : f.age < 16 ? 1 + Math.floor(f.age / 3) : f.age < 48 ? 9 : 10 + Math.floor((f.age - 48) / 4);
    return `${id}|${bucket}|${hourOf(f.age)}|${f.rest}|${f.expr}|${f.dress}|${f.scar}|${f.colour.main}|${Math.round(f.genes.nose * 99)}`;
  }
  private sprite(f: Face, key: string): HTMLCanvasElement {
    let v = this.sprites.get(key);
    if (v) { this.sprites.delete(key); this.sprites.set(key, v); return v; }
    v = this.paint(f);
    this.keep(key, v);
    return v;
  }
  /** A face with its eyes in, `px` across on the screen. Only drawn again when they look somewhere else, blink, or change their mind. */
  private look(f: Face, n: Node, px: number): HTMLCanvasElement {
    const z = LOOKS.find((q) => q >= px) ?? LOOKS[LOOKS.length - 1], gx = Math.round(n.gx * 20) / 20, gy = Math.round(n.gy * 20) / 20, shut = n.blinkAt < 0 ? 1 : 0;
    const face = this.faceKey(f, n.id), key = `${face}|${z}|${gx}|${gy}|${shut}`, was = this.looks.get(n.id);
    if (was?.key === key) return was.v;
    const v = was?.v ?? document.createElement("canvas"), c = v.getContext("2d")!;
    // Eyes hardly ever stay still. Wiping it is far cheaper than having the browser make a new one.
    if (v.width !== z) v.width = v.height = z; else c.clearRect(0, 0, z, z);
    c.save();
    c.imageSmoothingQuality = "high";
    c.drawImage(this.sprite(f, face), 0, 0, z, z);
    card(c, f.sex, 0, 0, z); c.clip();
    c.scale(z / 100, z / 100);
    drawEyes(c, f, gx, gy, shut);
    c.restore();
    this.looks.set(n.id, { key, v });
    return v;
  }
  /** A canvas holds on to its memory until the browser gets round to it, which can be a long while. One with no size holds nothing. */
  private forget(id: Id) { const x = this.looks.get(id); if (x) { x.v.width = 0; this.looks.delete(id); } }
  /** Something that never changes, painted once at about the size it is wanted and stamped from then on. The box is where it sits around the origin. */
  private stamp(c: C, key: string, [x, y, w, h]: [number, number, number, number], make: (g: C) => void) {
    const m = c.getTransform(), k = 2 ** (Math.ceil(Math.log2(Math.max(0.1, Math.hypot(m.a, m.b))) * 2) / 2), id = `${key}|${k.toFixed(2)}`;
    let v = this.stamps.get(id);
    if (!v) {
      v = document.createElement("canvas"); v.width = Math.ceil(w * k); v.height = Math.ceil(h * k);
      const g = v.getContext("2d")!;
      g.scale(k, k); g.translate(-x, -y);
      make(g);
      if (this.stamps.size > 240) this.stamps.delete(this.stamps.keys().next().value!);
    } else this.stamps.delete(id);
    this.stamps.set(id, v);
    c.drawImage(v, x, y, v.width / k, v.height / k);
  }
  private paint(f: Face): HTMLCanvasElement {
    const z = 176, old = this.spare.pop(), v = old ?? document.createElement("canvas"), c = v.getContext("2d")!;
    if (old) c.clearRect(0, 0, z, z); else v.width = v.height = z;
    c.save();
    c.scale(z / 100, z / 100);
    drawFace(c, f);
    c.restore();
    return v;
  }
  private keep(key: string, v: HTMLCanvasElement) {
    this.sprites.set(key, v);
    // Enough for everybody on the tree and the faces they have just been pulling. The oldest is painted over.
    while (this.sprites.size > Math.max(120, this.nodes.size * 1.5)) { const [k, x] = this.sprites.entries().next().value!; this.sprites.delete(k); if (this.spare.length < 4) this.spare.push(x); else x.width = 0; }
  }

  /** The same portrait, carved: grey is baked in once, because live canvas filters are slow and Safari has none. */
  private carved(f: Face, id: Id): HTMLCanvasElement {
    const key = `${id}|stone|${Math.floor(f.age)}|${f.colour.main}`;
    let v = this.sprites.get(key);
    if (v) { this.sprites.delete(key); this.sprites.set(key, v); return v; }
    v = this.paint({ ...f, expr: "dead" });
    const c = v.getContext("2d")!;
    c.save();
    c.scale(v.width / 100, v.width / 100);
    drawEyes(c, { ...f, expr: "dead" }, 0, 0, 1);
    c.restore();
    c.save();
    card(c, f.sex, 0, 0, v.width);
    c.clip();
    c.globalCompositeOperation = "saturation";
    c.globalAlpha = 0.93;
    c.fillStyle = "#808080";
    c.fillRect(0, 0, v.width, v.height);
    c.globalCompositeOperation = "source-over";
    c.globalAlpha = 0.14;
    c.fillRect(0, 0, v.width, v.height);
    c.restore();
    this.keep(key, v);
    return v;
  }

  private mind(p: Person): Expr {
    const s = this.realm!;
    if (p.standing === "jail") return "grief";
    for (const t of s.threads) {
      if (t.kind === "illness" && t.who === p.id) return "ill";
      if (t.kind === "claim" && (t.by === p.id || t.maker === p.id) && !this.hiddenThreads.has(t.id)) return "sly";
      if ((t.kind === "plot" && (t.by === p.id || t.allies.includes(p.id)) || t.kind === "sway" && t.shown && t.by === p.id) && !this.hiddenThreads.has(t.id)) return "sly";
      if (t.kind === "affair" && (t.a === p.id || t.b === p.id)) return "love";
      if (t.kind === "courtship" && t.suitors.some((q) => q.who === p.id)) return "love";
      if (t.kind === "war" && t.sides.some((q) => q.claimant === p.id)) return "angry";
    }
    if (ageOf(s, p) < 14) return hash(p.id, Math.floor(s.t / 30)) > 0.4 ? "glad" : "calm";
    const g = s.bonds.find((b) => b.a === p.id && b.kind === "grudge" && b.str > 0.72);
    if (g && hash(p.id, Math.floor(s.t / 20)) > 0.5) return "angry";
    return "calm";
  }

  private drawNode(c: C, n: Node, dark: number, lit = 0) {
    if (n.scale <= 0.01) return;
    const s = this.realm!, p = P(s, n.id);
    const king = this.crown.holder === n.id && this.crown.mode !== "float";
    const gone = n.stone > 0.5, past = this.album !== null && p.died !== null, free = this.lords.get(n.id)?.to === null;
    const f = this.faceOf(p, gone ? "dead" : past ? "calm" : n.expr ?? this.mind(p));
    const size = king ? 80 : FACE;
    const bob = this.fx.calm || gone || past ? 0 : Math.sin(this.now * 1.3 + n.id * 1.9) * 1.3;
    c.save();
    const focus = this.house === null || this.houseOf(p) === this.house;
    c.globalAlpha = n.alpha * (focus || lit ? 1 : 0.25) * (lit ? 1 : 1 - n.stone * 0.22) * this.clear(n, 40);
    c.translate(n.x, n.y + bob);
    c.rotate(n.rot);
    const theirs = lit ? undefined : this.parents.get(n.id);
    const sc = n.scale * (1 - n.stone * 0.14) * (this.hover === n.id || this.selected === n.id || theirs ? 1.07 : 1);
    c.scale(sc, sc);
    const r = size / 2;

    if (lit) {
      const col = HOUSE_COLOURS[H(s, this.houseOf(p)).color], beat = this.fx.calm ? 0.5 : 0.5 + Math.sin(this.now * 3) * 0.5, was = c.globalAlpha;
      c.fillStyle = dark > 0.5 ? col.light : col.main;
      for (const [w, a] of [[14 + beat * 7, 0.3], [8, 1]]) { c.globalAlpha = was * a * lit; card(c, p.sex, -r - w, -r - w, size + w * 2); c.fill(); }
      c.globalAlpha = was;
    }
    if (king && this.mood.dark < 0.5) this.rays(c, r);
    // Hard offset shadow: gold for the crown, ink for the rest.
    c.fillStyle = theirs ?? (king ? GOLD : p.id === this.selected ? CREAM : dark > 0.5 ? "#000000" : INK);
    card(c, p.sex, -r + 5, -r + 5, size);
    c.fill();
    c.save();
    if (n.stone < 0.97) c.drawImage(this.look(f, n, size * sc * this.cam.z * this.dpr), -r, -r, size, size);
    if (n.stone > 0.03) { c.globalAlpha *= clamp(n.stone * 1.03); c.drawImage(this.carved(f, n.id), -r, -r, size, size); }
    c.restore();
    if (n.bars > 0.02) {
      c.save();
      card(c, p.sex, -r, -r, size); c.clip();
      const drop = (1 - n.bars) * -size;
      for (let i = 0; i < 4; i++) { const x = -r + 6 + i * (size - 12) / 3 - 2.5; c.fillStyle = INK; c.fillRect(x, -r + drop, 6, size); c.fillStyle = "#77736a"; c.fillRect(x + 1.2, -r + drop, 1.8, size); }
      c.fillStyle = INK; c.fillRect(-r, -r + 12 + drop, size, 6); c.fillRect(-r, r - 18 + drop, size, 6);
      c.restore();
    }
    if (n.flash > 0) { c.fillStyle = alpha(n.flashColour, n.flash * 0.75); card(c, p.sex, -r, -r, size); c.fill(); }
    c.lineWidth = king ? 4 : 3;
    c.strokeStyle = INK;
    if (p.standing === "exile" && !gone) c.setLineDash([7, 6]);
    card(c, p.sex, -r, -r, size);
    c.stroke();
    c.setLineDash([]);
    if (king) { c.lineWidth = 2; c.strokeStyle = GOLD; card(c, p.sex, -r + 4, -r + 4, size - 8); c.stroke(); }

    const { text, fs, max, extra } = this.plate(p, n), k = this.snug.get(n.id) ?? 1, y0 = r + (gone && !past ? 12 : 13);
    c.save();
    c.translate(0, y0); c.scale(k, k);
    if (this.album && this.album.who !== null) {
      // Side by side in rows, so the years go underneath, where there is room for them.
      this.tag(c, text, 0, 0, king ? GOLD : INK, king ? "#2a1e02" : CREAM, fs, max);
      const born = s.startYear + Math.floor(p.born / 12), years = past ? `${born}-${s.startYear + Math.floor(p.died! / 12)}` : `Born ${born}`;
      c.font = `700 ${fs * 0.86}px ${TEXT}`; c.textAlign = "center"; c.textBaseline = "middle";
      const w = c.measureText(years).width + 8, y = fs * 1.45;
      c.fillStyle = mix(CREAM, "#0b1130", dark); c.fillRect(-w / 2, y - fs * 0.6, w, fs * 1.2);
      c.fillStyle = mix(INK, CREAM, dark); c.fillText(years, 0, y);
    } else if (past) this.tag(c, text, 0, 0, INK, CREAM, fs, max, extra);
    else if (gone) this.tag(c, text, 0, 0, theirs || lit ? INK : mix("#cfc7b8", "#3a322d", dark), theirs || lit ? CREAM : mix("#4a453b", "#b5ab9b", dark), fs, max, extra);
    else this.tag(c, text, 0, 0, king ? GOLD : free ? CREAM : INK, king ? "#2a1e02" : free ? INK : CREAM, fs, max, extra);
    c.restore();
    this.badges(c, p, n, r, gone || past);
    c.restore();

  }

  /** What goes on somebody's name plate. It grows as the camera pulls back, so it stays legible. */
  private plate(p: Person, n: Node): { text: string; fs: number; max: number; extra: string } {
    const s = this.realm!, king = this.crown.holder === n.id && this.crown.mode !== "float", gone = n.stone > 0.5, past = this.album !== null && p.died !== null;
    const fs = clamp(8.2 / this.cam.z, 10.5, 15.5) * (n.ts < 1 ? 1.24 : 1), text = past || gone ? called(p) : this.title(p);
    const years = () => `${s.startYear + Math.floor(p.born / 12)}-${s.startYear + Math.floor(p.died! / 12)}`;
    if (this.album && this.album.who !== null) return { text, fs, max: 84, extra: "" };
    if (past) return { text, fs, max: 92, extra: this.cam.z > 0.6 ? years() : "" };
    if (gone) return { text, fs: fs * 0.9, max: 92, extra: this.cam.z > 0.75 ? years() : "" };
    return { text, fs: king ? fs * 1.12 : fs, max: king ? 120 : 84, extra: String(Math.floor(ageOf(s, p))) };
  }
  /** How much smaller some plates have to be, so that a couple's do not run into each other. */
  private snug = new Map<Id, number>();
  private widths = new Map<string, number>();
  private wide(text: string, font: string) {
    const key = font + text;
    let w = this.widths.get(key);
    if (w === undefined) {
      if (this.widths.size > 2000) this.widths.clear();
      this.c.font = font;
      this.widths.set(key, w = this.c.measureText(text).width / 10);
    }
    return w;
  }
  private fitPlates() {
    this.snug.clear();
    const s = this.realm!, half = (n: Node) => {
      const { text, fs, max, extra } = this.plate(P(s, n.id), n), w = this.wide(text, `10px ${this.face}`) * fs, size = w > max ? fs * max / w : fs;
      return (Math.min(w, max) + (extra ? this.wide(extra, `700 10px ${TEXT}`) * size * 0.88 + 5 : 0) + 10) / 2 * n.scale * (1 - n.stone * 0.14);
    };
    for (const { a, b, arch } of this.layout?.couples ?? []) {
      const m = this.nodes.get(a), n = this.nodes.get(b);
      if (arch || !m || !n || m.scale < 0.05 || n.scale < 0.05) continue;
      const k = (Math.abs(m.x - n.x) - 4) / (half(m) + half(n));
      if (k < 1) for (const id of [a, b]) this.snug.set(id, Math.max(0.6, Math.min(k, this.snug.get(id) ?? 1)));
    }
  }

  /** What to call somebody, going only by what has been announced. */
  title(p: Person): string {
    if (this.crown.holder === p.id) return called({ ...p, former: false });
    if (p.rival && !this.rivals.has(p.id)) return called({ ...p, rival: false });
    return p.died === null && p.id === this.realm!.monarch ? p.name : p.died === null && !this.lords.has(p.id) ? called({ ...p, rank: undefined }) : called(p);
  }

  private rays(c: C, r: number) {
    c.save();
    c.rotate(this.now * 0.12);
    c.globalAlpha *= 0.15;
    c.fillStyle = GOLD;
    for (let i = 0; i < 12; i++) {
      c.rotate(6.283 / 12);
      c.beginPath(); c.moveTo(-5, -r * 0.6); c.lineTo(5, -r * 0.6); c.lineTo(i % 2 ? 11 : 15, -r - (i % 2 ? 22 : 36)); c.lineTo(i % 2 ? -11 : -15, -r - (i % 2 ? 22 : 36)); c.fill();
    }
    c.restore();
  }

  private badge(c: C, icon: IconName, x: number, y: number, bg: string, fg: string, size = 22) {
    const o = size / 2;
    c.save(); c.translate(x, y);
    this.stamp(c, `badge|${icon}|${bg}|${fg}|${size}`, [-o - 3, -o - 3, size + 6, size + 6], (g) => {
      g.fillStyle = INK; g.fillRect(-o - 2, -o - 2, size + 4, size + 4);
      g.fillStyle = bg; g.fillRect(-o, -o, size, size);
      if (bg !== INK && bg !== CREAM) { g.save(); g.translate(-o, -o); shine(g, size, size); g.restore(); }
      this.fx.icon(g, icon, 0, 0, size * 0.72, fg, 0, null);
    });
    c.restore();
  }
  private badges(c: C, p: Person, n: Node, r: number, gone: boolean) {
    const s = this.realm!;
    if (gone) { if (p.how) this.badge(c, DEATH_ICON[p.how], r - 3, r - 6, INK, mix(CREAM, "#8d867a", 0.2), 19); return; }
    const bet = this.stakes.get(n.id);
    if (bet) {
      const text = String(bet.gold);
      c.save();
      c.translate(-r + 6, r - 9);
      c.font = `700 13px ${TEXT}`; c.textAlign = "center"; c.textBaseline = "middle";
      const w = Math.max(24, c.measureText(text).width + 14);
      c.beginPath(); c.roundRect(-w / 2, -12, w, 24, 12); c.fillStyle = bet.against ? "#c4182b" : GOLD; c.fill(); c.lineWidth = 3; c.strokeStyle = INK; c.stroke();
      c.fillStyle = bet.against ? "#fff" : INK; c.fillText(text, 0, 1);
      c.restore();
    }
    const rank = this.line.indexOf(n.id);
    if (rank >= 0 && rank < 3 && this.crown.mode === "on" && this.crown.holder !== n.id) {
      c.save();
      c.translate(-r + 1, -r + 1);
      c.rotate(-0.12);
      const z = rank === 0 ? 25 : 20;
      c.fillStyle = INK; c.fillRect(-z / 2 - 2, -z / 2 - 2, z + 4, z + 4);
      c.fillStyle = rank === 0 ? GOLD : CREAM; c.fillRect(-z / 2, -z / 2, z, z);
      c.fillStyle = INK; c.font = `${z * 0.72}px ${this.face}`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(String(rank + 1), 0, 1.5);
      c.restore();
    }
    let y = r - 6;
    const put = (i: IconName, bg: string, fg: string) => { this.badge(c, i, r - 2, y, bg, fg); y -= 26; };
    if (p.standing === "exile") put("boat", CREAM, INK);
    if (p.ward !== null) put("tower", HOUSE_COLOURS[H(s, p.ward).color].main, CREAM);
    if (p.returned !== undefined) put("question", LOVE, INK);
    for (const t of s.threads) {
      if (t.kind === "pregnancy" && t.mother === n.id) { c.save(); c.translate(0, Math.sin(this.now * 5) * 1.6); put("cradle", CREAM, INK); c.restore(); }
      if (t.kind === "illness" && t.who === n.id) this.candle(c, r + 11, r, 1 - t.progress);
      if (t.kind === "regency" && t.regent === n.id && p.standing === "free") put("hands", GOLD, INK);
    }
  }
  /** A life, burning down. */
  private candle(c: C, x: number, base: number, left: number) {
    const h = 8 + left * 40;
    c.lineWidth = 2.5; c.strokeStyle = INK;
    c.fillStyle = CREAM; c.fillRect(x - 5, base - h, 10, h); c.strokeRect(x - 5, base - h, 10, h);
    c.fillStyle = "#cbbf9f"; c.fillRect(x + 1, base - h + 1, 3, h - 2);
    c.fillStyle = INK; c.fillRect(x - 9, base, 18, 5);
    const f = 1 + Math.sin(this.now * 17 + x) * 0.14, w = Math.sin(this.now * 9) * 1.5;
    for (const [k, col] of [[1, "#ff7a2a"], [0.55, "#ffe27a"]] as [number, string][]) {
      c.fillStyle = col;
      c.beginPath(); c.moveTo(x - 5 * k, base - h - 5); c.quadraticCurveTo(x - 6 * k, base - h - 11 * k, x + w, base - h - 5 - 16 * k * f); c.quadraticCurveTo(x + 6 * k, base - h - 11 * k, x + 5 * k, base - h - 5); c.quadraticCurveTo(x, base - h, x - 5 * k, base - h - 5); c.fill();
      if (k === 1) c.stroke();
    }
  }

  // ---- what is going on between people --------------------------------------

  private arc(a: Pt, b: Pt, lift: number, n = 28): Pt[] {
    const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1;
    const m = { x: (a.x + b.x) / 2 + (dy / d) * lift, y: (a.y + b.y) / 2 - (dx / d) * lift };
    return Array.from({ length: n + 1 }, (_, i) => { const t = i / n, k = 1 - t; return { x: k * k * a.x + 2 * k * t * m.x + t * t * b.x, y: k * k * a.y + 2 * k * t * m.y + t * t * b.y }; });
  }
  private reach(t: Extract<Thread, { kind: "plot" }>): Pt[] | null {
    const a = this.nodes.get(t.by), b = this.nodes.get(t.victim);
    if (!a || !b) return null;
    const d = Math.hypot(b.x - a.x, b.y - a.y);
    return this.arc({ x: a.x, y: a.y + 14 }, { x: b.x + (a.x > b.x ? 40 : -40), y: b.y + 10 }, (hash(t.id) > 0.5 ? 1 : -1) * Math.min(90, 30 + d * 0.14), 30);
  }

  private drawUndercurrents(c: C, dark: number) {
    const s = this.realm!;
    c.lineCap = "round";
    // A child's real father, known only to a few and to you.
    for (const x of s.secrets) {
      if (x.kind !== "bastard" || !x.open || !x.told || x.other === null || this.unborn.has(x.subject)) continue;
      const a = this.nodes.get(x.other), b = this.nodes.get(x.subject);
      if (!a || !b || P(s, x.subject).died !== null) continue;
      c.setLineDash([2, 9]); c.lineDashOffset = -this.now * 14; c.lineWidth = 3; c.strokeStyle = alpha(LOVE, 0.75);
      this.trace(c, this.arc(a, b, 40)); c.stroke(); c.setLineDash([]);
    }
    // Parents who never married sit apart. The one the branch does not reach still gets a thread.
    for (const b of this.layout!.branches) {
      const p = P(s, b.child);
      if (p.died !== null || !p.bastard || p.father === null || p.mother === null || b.other !== null || this.before.has(p.id)) continue;
      const a = this.nodes.get(b.from === p.father ? p.mother : p.father), n = this.nodes.get(p.id);
      if (!a || !n) continue;
      c.setLineDash([2, 9]); c.lineWidth = 3; c.strokeStyle = alpha(LOVE, 0.45); this.trace(c, this.arc(a, n, 40)); c.stroke(); c.setLineDash([]);
    }
    for (const t of s.threads) {
      if (this.hiddenThreads.has(t.id)) continue;
      if (t.kind === "affair") {
        const a = this.nodes.get(t.a), b = this.nodes.get(t.b);
        if (!a || !b) continue;
        for (const w of [0, 1]) {
          const pts = this.arc(a, b, 46 + w * 9).map((p, i, xs) => ({ x: p.x, y: p.y + Math.sin(i * 0.55 + this.now * 3 + w * 3.1) * 7 * Math.sin((i / (xs.length - 1)) * Math.PI) }));
          c.lineWidth = 3.4; c.strokeStyle = alpha(w ? LOVE : "#a81e52", 0.9); this.trace(c, pts); c.stroke();
          if (w && Math.random() < this.dt * 2) { const q = this.along(pts, 0.2 + Math.random() * 0.6); this.fx.emit("heart", q.x, q.y, 1, { colours: [LOVE], speed: 8, up: 26, life: 1.8, size: 8, front: false }); }
        }
      } else if (t.kind === "courtship") {
        const b = this.nodes.get(t.target);
        t.suitors.forEach((q, i) => {
          const a = this.nodes.get(q.who);
          if (!a || !b) return;
          const col = HOUSE_COLOURS[H(s, P(s, q.who).house).color];
          const pts = this.arc(a, b, (i % 2 ? -1 : 1) * (44 + i * 16));
          c.setLineDash([5, 9]); c.lineWidth = 3; c.strokeStyle = alpha(mix(col.main, CREAM, dark * 0.4), 0.7); this.trace(c, pts); c.stroke(); c.setLineDash([]);
          this.trace(c, pts, q.score); c.lineWidth = 9; c.strokeStyle = INK; c.stroke();
          this.trace(c, pts, q.score); c.lineWidth = 5; c.strokeStyle = col.main; c.stroke();
        });
      } else if (t.kind === "betrothal") {
        const a = this.nodes.get(t.a), b = this.nodes.get(t.b);
        if (!a || !b) continue;
        const pts = this.arc(a, b, 38), m = this.along(pts, 0.5);
        c.lineWidth = 3; c.setLineDash([7, 13]);
        for (const [n, off] of [[a, 0], [b, 10]] as [Node, number][]) { c.lineDashOffset = off; c.strokeStyle = alpha(HOUSE_COLOURS[H(s, P(s, n.id).house).color].main, 0.8); this.trace(c, pts); c.stroke(); }
        c.setLineDash([]); this.fx.icon(c, "ring", m.x, m.y, 17, CREAM);
      } else if (t.kind === "claim") {
        // Whoever has promised to help.
        const a = this.nodes.get(t.by);
        if (a) for (const h of t.backers) {
          const q = headOf(s, h), b = q && q.id !== t.by ? this.nodes.get(q.id) : undefined;
          if (!b) continue;
          c.setLineDash([3, 8]); c.lineWidth = 3; c.strokeStyle = alpha(HOUSE_COLOURS[H(s, h).color].main, 0.75); this.trace(c, this.arc(b, a, 34)); c.stroke(); c.setLineDash([]);
        }
      } else if (t.kind === "regency") {
        const a = this.nodes.get(t.regent), b = this.nodes.get(t.child);
        if (!a || !b || P(s, t.regent).standing !== "free") continue;
        c.setLineDash([12, 7]); c.lineDashOffset = -this.now * 10; c.lineWidth = 3.5; c.strokeStyle = GOLD_DARK; this.trace(c, this.arc(a, b, -40)); c.stroke(); c.setLineDash([]);
      } else if (t.kind === "war") {
        t.sides.forEach((side) => {
          const b = this.nodes.get(side.claimant);
          if (!b) return;
          for (const h of side.houses) {
            const head = headOf(s, h), a = head && this.nodes.get(head.id);
            if (!a || a.id === b.id) continue;
            c.setLineDash([14, 12]); c.lineDashOffset = -this.now * 26; c.lineWidth = 4.5; c.strokeStyle = HOUSE_COLOURS[H(s, h).color].main; this.trace(c, this.arc(a, b, 30)); c.stroke(); c.setLineDash([]);
          }
        });
      }
    }
    c.lineDashOffset = 0;
  }

  /** Knives and tokens ride above the portraits: they are the thing to worry about. */
  private drawThreadsAbove(c: C, dark: number) {
    const s = this.realm!;
    for (const t of s.threads) {
      if (this.hiddenThreads.has(t.id)) continue;
      if (t.kind === "courtship") {
        const b = this.nodes.get(t.target);
        t.suitors.forEach((q, i) => {
          const a = this.nodes.get(q.who);
          if (!a || !b) return;
          const p = this.along(this.arc(a, b, (i % 2 ? -1 : 1) * (44 + i * 16)), q.score);
          const beat = 1 + Math.max(0, Math.sin(this.now * 5 + i)) * 0.16;
          this.fx.icon(c, q.score > 0.8 ? "ring" : "heart", p.x, p.y, 23 * beat, q.score > 0.8 ? GOLD : LOVE);
        });
      }
      if (t.kind === "sway") {
        // Three strings, from the hand to the crown. They pull tighter as it goes on.
        const a = this.nodes.get(t.by), b = this.nodes.get(t.over);
        if (!t.shown || !a || !b || a.scale < 0.4) continue;
        const ink = mix(INK, CREAM, dark * 0.85), tug = Math.sin(this.now * 1.7) * 5;
        c.lineCap = "round";
        for (const i of [-1, 0, 1]) { this.trace(c, this.arc({ x: a.x, y: a.y - 30 }, { x: b.x + i * 15, y: b.y - 40 }, 60 - t.progress * 34 + i * 7 + tug * i), 1); c.lineWidth = 1.7; c.strokeStyle = alpha(ink, 0.35 + t.progress * 0.5); c.stroke(); }
        this.fx.icon(c, "strings", a.x + 25, a.y - 34, 25, CREAM, Math.sin(this.now * 1.7) * 0.12);
        continue;
      }
      if (t.kind === "claim") {
        // An empty crown over the claimant, filling as their chances do.
        const a = this.nodes.get(t.by);
        if (!a || a.scale < 0.4) continue;
        const z = 34, y = a.y - 37;
        for (const full of [false, true]) {
          c.save();
          c.translate(a.x, y);
          if (full) { c.beginPath(); c.rect(-z, -z * clamp(t.progress) * 0.9 + 3, z * 2, z * 2); c.clip(); }
          c.globalAlpha = a.alpha * (full ? 1 : 0.3);
          drawCrown(c, z, HOUSE_COLOURS[H(s, P(s, t.by).house).color].main);
          c.restore();
        }
        continue;
      }
      if (t.kind !== "plot") continue;
      const pts = this.reach(t);
      if (!pts) continue;
      // A knife, on its way.
      const k = clamp(t.progress), ink = mix(INK, CREAM, dark * 0.85);
      c.lineCap = "round";
      c.setLineDash([2, 8]); this.trace(c, pts, 1); c.lineWidth = 2.5; c.strokeStyle = alpha(ink, 0.45); c.stroke(); c.setLineDash([]);
      this.trace(c, pts, k); c.lineWidth = 3; c.strokeStyle = mix(ink, BLOOD, k); c.stroke();
      const q = this.along(pts, k), o = this.along(pts, Math.min(1, k + 0.04)), p0 = this.along(pts, Math.max(0, k - 0.04));
      this.fx.icon(c, "dagger", q.x, q.y, 21, "#d9dde2", Math.atan2(o.y - p0.y, o.x - p0.x) + Math.PI / 2);
    }
  }

  /** Loves and grudges of whoever is selected or under the cursor. */
  private drawTies(c: C) {
    const s = this.realm!, id = this.hover ?? this.selected;
    if (id === null) return;
    const a = this.nodes.get(id);
    if (!a) return;
    // One line each, for the few people they mind about most.
    const most = new Map<Id, { kind: "love" | "grudge" | "friend"; str: number }>();
    for (const b of s.bonds) {
      if ((b.a !== id && b.b !== id) || b.str < 0.25) continue;
      const q = b.a === id ? b.b : b.a, was = most.get(q);
      if (P(s, q).died === null && this.nodes.has(q) && (!was || was.str < b.str)) most.set(q, b);
    }
    for (const [q, b] of [...most].sort((x, y) => y[1].str - x[1].str).slice(0, 5)) {
      const o = this.nodes.get(q)!, all = this.arc(a, o, b.kind === "grudge" ? 26 : -26, 40);
      // Stop short of both faces.
      const pts = all.filter((p) => Math.max(Math.abs(p.x - a.x), Math.abs(p.y - a.y)) > 46 && Math.max(Math.abs(p.x - o.x), Math.abs(p.y - o.y)) > 50);
      if (pts.length < 2) continue;
      const col = b.kind === "grudge" ? "#d3323d" : b.kind === "love" ? LOVE : "#2f9e6a";
      this.trace(c, pts); c.lineWidth = 1.6 + b.str * 1.6; c.strokeStyle = alpha(col, 0.85); c.stroke();
      const e = pts[pts.length - 1];
      this.fx.icon(c, b.kind === "grudge" ? "dagger" : b.kind === "love" ? "heart" : "hands", e.x, e.y, 17, col);
    }
  }

  private drawCrownNow(c: C) {
    const cr = this.crown;
    const n = cr.holder !== null ? this.nodes.get(cr.holder) : undefined;
    if (cr.mode === "on" && (!n || n.scale <= 0.05)) return;
    const s = this.realm!;
    const col = cr.holder !== null ? HOUSE_COLOURS[H(s, P(s, cr.holder).house).color].main : BLOOD;
    c.save();
    c.translate(cr.x, cr.y);
    c.rotate(cr.rot);
    const z = cr.mode === "on" ? 46 * Math.min(1.3, n!.scale) : 64;
    drawCrown(c, z, col);
    c.restore();
  }

  // ---- banners -------------------------------------------------------------

  /** Somebody's own tree is not about houses, and on a phone the whole tree needs the room the banners take. */
  private get bare() { return this.album !== null && (this.album.who !== null || this.w < 700); }
  private banners() {
    const s = this.realm!, small = this.w < 700;
    if (this.bare || this.mapped) return [];
    const w = small ? 30 : 50, gap = small ? 7 : 16;
    const cur = this.crown.holder !== null ? P(s, this.crown.holder).house : null, also = new Set([...this.rivals].map((id) => P(s, id).house)), frees = new Set([...this.lords.values()].filter((l) => l.to === null).map((l) => l.house));
    const hs = s.houses.filter((h) => (h.fallen === null || s.people.some((p) => p.house === h.id && this.undead.has(p.id))) && s.people.some((p) => p.house === h.id && !this.unborn.has(p.id)))
      .sort((a, b) => (a.id === cur ? -1 : b.id === cur ? 1 : a.id - b.id));
    return hs.map((h, i) => ({ h, x: (small ? 12 : 22) + i * (w + gap), w, len: (small ? 34 : 58) + (this.power.get(h.id) ?? 30) * (small ? 0.24 : 0.62), crown: h.id === cur || also.has(h.id), free: frees.has(h.id) }));
  }
  private hitBanner(p: Pt): Id | null {
    if (!this.realm) return null;
    for (const b of this.banners()) if (p.x > b.x - 4 && p.x < b.x + b.w + 4 && p.y < b.len + 14) return b.h.id;
    return null;
  }
  /** How long a banner hangs is how strong the house is. */
  private drawBanners(c: C, dark: number) {
    const hung = this.banners();
    this.hang = { x: hung.length ? hung[hung.length - 1].x + hung[0].w + 14 : 0, y: Math.max(0, ...hung.map((b) => b.len)) + 14 };
    for (const b of hung) {
      // Painted at the length it hangs, near enough, so that the badge is never squashed.
      const tall = Math.max(100, Math.round((120 * b.len) / b.w / 15) * 15), col = HOUSE_COLOURS[b.h.color], key = `${b.h.id}|${b.h.name}|${tall}`;
      let sp = this.bannerSprites.get(key);
      if (!sp) {
        sp = document.createElement("canvas"); sp.width = 120; sp.height = tall;
        const g = sp.getContext("2d")!;
        drawArms(g, b.h, 120, tall);
        g.fillStyle = CREAM; g.fillRect(8, 0, 4, tall); g.fillRect(108, 0, 4, tall);
        if (this.bannerSprites.size > 60) this.bannerSprites.delete(this.bannerSprites.keys().next().value!);
        this.bannerSprites.set(key, sp);
      }
      const { x, w, len } = b;
      const wave = (y: number) => this.fx.calm ? 0 : Math.sin(y * 0.055 - this.now * 2.3 + b.h.id) * (y / len) * 4.5;
      const outline = (ox: number, oy: number) => {
        c.beginPath(); c.moveTo(x + ox, oy);
        for (let y = 0; y <= len; y += 6) c.lineTo(x + ox + wave(y), y + oy);
        c.lineTo(x + w / 2 + ox + wave(len - 12), len - 12 + oy); c.lineTo(x + w + ox + wave(len), len + oy);
        for (let y = len; y >= 0; y -= 6) c.lineTo(x + w + ox + wave(y), y + oy);
        c.closePath();
      };
      c.globalAlpha = this.house === null || this.house === b.h.id ? 1 : 0.35;
      outline(4, 4); c.fillStyle = dark > 0.5 ? "#000" : alpha(INK, 0.9); c.fill();
      c.save(); outline(0, 0); c.clip();
      // Each length of cloth leans from where the last one ended to where the next begins.
      for (let y = 0; y < len; y += 12) {
        const from = wave(y), lean = (wave(y + 12) - from) / 12, h = Math.min(12.6, len - y);
        c.save(); c.transform(1, 0, lean, 1, from - lean * y, 0);
        c.drawImage(sp, 0, (y / len) * tall, 120, (h / len) * tall, x - 1, y, w + 2, h);
        c.restore();
      }
      // Folds of light.
      const folds = c.createLinearGradient(0, 0, 0, len), steps = Math.ceil(len / 8);
      for (let i = 0; i <= steps; i++) { const l = Math.cos((i / steps) * len * 0.055 - this.now * 2.3 + b.h.id) * (i / steps); folds.addColorStop(i / steps, l > 0 ? `rgba(255,255,255,${(l * 0.12).toFixed(4)})` : `rgba(0,0,0,${(-l * 0.16).toFixed(4)})`); }
      c.fillStyle = folds; c.fillRect(x - 6, 0, w + 12, len);
      c.restore();
      outline(0, 0); c.lineWidth = 2.6; c.strokeStyle = INK; c.stroke();
      c.fillStyle = INK; c.fillRect(x - 6, 0, w + 12, 6);
      if (b.crown) { c.save(); c.translate(x + w / 2 + wave(16), 20); drawCrown(c, w * 0.42, col.main); c.restore(); }
      // Their shields are on the tree with their names on. Up here there is only room to say who has the crown.
      if (this.w >= 700 || b.crown || this.house === b.h.id) b.h.name.toUpperCase().split("-").forEach((word, i) => this.tag(c, word, x + w / 2 + wave(len) * 0.6, len + 11 + i * (this.w < 700 ? 11 : 13), b.crown ? GOLD : b.free ? CREAM : INK, b.crown ? "#2a1e02" : b.free ? INK : CREAM, this.w < 700 ? 7.5 : 9, w + 10));
      c.globalAlpha = 1;
    }
  }
}
