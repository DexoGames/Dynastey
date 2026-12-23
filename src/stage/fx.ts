import { iconPath, type IconName } from "./icons";
import { BLOOD, CREAM, INK } from "./palette";

type C = CanvasRenderingContext2D;
export type Bit = "rect" | "heart" | "spark" | "smoke" | "drop" | "petal" | "star" | "spore" | "coin" | "feather" | "shard";

interface Particle {
  kind: Bit; x: number; y: number; vx: number; vy: number; g: number; drag: number;
  age: number; life: number; size: number; rot: number; vr: number; colour: string; front: boolean;
}
interface Act { age: number; life: number; delay: number; draw: (c: C, k: number, age: number) => void; hit?: () => void; hitAt: number; screen: boolean }

export const easeOut = (k: number) => 1 - (1 - k) ** 3;
export const easeIn = (k: number) => k * k * k;
export const easeInOut = (k: number) => (k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2);
export const backOut = (k: number) => 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2;
const R = Math.random;

/** Purely decorative, so it is allowed Math.random. Nothing here feeds the simulation. */
export class Fx {
  bits: Particle[] = [];
  acts: Act[] = [];
  shake = 0;
  calm = typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;

  clear() {
    this.bits = [];
    this.acts = [];
    this.shake = 0;
  }
  bump(n: number) {
    if (!this.calm) this.shake = Math.min(16, Math.max(this.shake, n));
  }
  emit(kind: Bit, x: number, y: number, n: number, o: { colours: string[]; speed?: number; up?: number; g?: number; size?: number; life?: number; spread?: number; drag?: number; front?: boolean; angle?: number; cone?: number }) {
    if (this.bits.length > 900) return;
    for (let i = 0; i < (this.calm ? n / 3 : n); i++) {
      const a = o.angle !== undefined ? o.angle + (R() - 0.5) * (o.cone ?? 0.6) : R() * Math.PI * 2;
      const v = (o.speed ?? 120) * (0.35 + R() * 0.8);
      const s = o.spread ?? 6;
      this.bits.push({
        kind, x: x + (R() - 0.5) * s, y: y + (R() - 0.5) * s, vx: Math.cos(a) * v, vy: Math.sin(a) * v - (o.up ?? 0), g: o.g ?? 0, drag: o.drag ?? 1.6,
        age: 0, life: (o.life ?? 1.2) * (0.6 + R() * 0.7), size: (o.size ?? 5) * (0.6 + R() * 0.8), rot: R() * 6.28, vr: (R() - 0.5) * 10, colour: o.colours[Math.floor(R() * o.colours.length)], front: o.front ?? true,
      });
    }
  }
  act(life: number, draw: Act["draw"], o: { delay?: number; hit?: () => void; hitAt?: number; screen?: boolean } = {}) {
    this.acts.push({ age: 0, life, delay: o.delay ?? 0, draw, hit: o.hit, hitAt: o.hitAt ?? 1, screen: o.screen ?? false });
  }

  // ---- reusable gestures ---------------------------------------------------

  ring(x: number, y: number, colour: string, r = 90, delay = 0, w = 7) {
    this.act(0.7, (c, k) => {
      c.beginPath();
      c.arc(x, y, 20 + easeOut(k) * r, 0, 6.283);
      c.lineWidth = w * (1 - k);
      c.strokeStyle = colour;
      c.stroke();
    }, { delay });
  }
  /** Hard radiating strokes, like the lines around a shout in a woodcut. */
  burst(x: number, y: number, colour: string, n = 14, r1 = 48, r2 = 100, delay = 0) {
    const off = R();
    this.act(0.55, (c, k) => {
      c.strokeStyle = colour;
      c.lineCap = "butt";
      const a0 = easeOut(k), a1 = easeOut(Math.max(0, k * 1.35 - 0.35));
      for (let i = 0; i < n; i++) {
        const a = ((i + off) / n) * 6.283, long = i % 2 ? 1 : 0.72;
        c.lineWidth = (i % 2 ? 5 : 3) * (1 - k * 0.6);
        c.beginPath();
        c.moveTo(x + Math.cos(a) * (r1 + (r2 - r1) * a1 * long), y + Math.sin(a) * (r1 + (r2 - r1) * a1 * long));
        c.lineTo(x + Math.cos(a) * (r1 + (r2 - r1) * a0 * long), y + Math.sin(a) * (r1 + (r2 - r1) * a0 * long));
        c.stroke();
      }
    }, { delay });
  }
  splat(x: number, y: number, colour = BLOOD, size = 40, hold = 2.2, delay = 0) {
    const pts = Array.from({ length: 22 }, (_, i) => ({ a: (i / 22) * 6.283 + R() * 0.16, r: i % 2 ? 0.45 + R() * 0.18 : 0.7 + R() * 0.55 }));
    const drops = Array.from({ length: 7 }, () => ({ a: R() * 6.283, d: 1.05 + R() * 0.75, s: 0.05 + R() * 0.1 }));
    this.act(hold, (c, k, age) => {
      const g = size * Math.max(0, backOut(Math.min(1, age / 0.16)));
      c.globalAlpha = k > 0.75 ? (1 - k) * 4 : 1;
      c.fillStyle = colour;
      c.beginPath();
      pts.forEach((p, i) => (i ? c.lineTo : c.moveTo).call(c, x + Math.cos(p.a) * p.r * g, y + Math.sin(p.a) * p.r * g));
      c.fill();
      for (const d of drops) {
        c.beginPath();
        c.arc(x + Math.cos(d.a) * d.d * g, y + Math.sin(d.a) * d.d * g + age * 5, d.s * g, 0, 6.283);
        c.fill();
      }
      c.globalAlpha = 1;
    }, { delay });
  }
  icon(c: C, name: IconName, x: number, y: number, size: number, fill: string, rot = 0, outline: string | null = INK) {
    c.save();
    c.translate(x, y);
    c.rotate(rot);
    c.scale(size / 24, size / 24);
    c.translate(-12, -12);
    if (outline) {
      c.lineWidth = Math.min(4, (24 / size) * 7);
      c.lineJoin = "round";
      c.strokeStyle = outline;
      c.stroke(iconPath(name));
    }
    c.fillStyle = fill;
    c.fill(iconPath(name));
    c.restore();
  }
  /** Something heavy drops out of nowhere and lands. */
  slam(name: IconName, x: number, y: number, size: number, fill: string, hit: () => void, o: { rot?: number; from?: number; hold?: number; delay?: number; dx?: number; dy?: number } = {}) {
    const fall = 0.24, hold = o.hold ?? 0.9, life = fall + hold;
    const rot = o.rot ?? 0;
    this.act(life, (c, _k, age) => {
      const k = Math.min(1, age / fall), e = easeIn(k), out = Math.max(0, (age - fall - hold * 0.7) / (hold * 0.3));
      c.globalAlpha = Math.min(1, k * 2) * (1 - out);
      const wob = age > fall ? Math.sin((age - fall) * 46) * Math.exp(-(age - fall) * 9) * 0.16 : 0;
      this.icon(c, name, x + (o.dx ?? 0) * (1 - e), y + (o.dy ?? -140) * (1 - e), size * ((o.from ?? 2.4) - ((o.from ?? 2.4) - 1) * e), fill, rot + (1 - e) * (o.dx ? 0 : -0.7) + wob);
      c.globalAlpha = 1;
    }, { hit, hitAt: fall / life, delay: o.delay });
  }
  fly(name: IconName, a: { x: number; y: number }, b: () => { x: number; y: number }, dur: number, o: { size?: number; fill?: string; arc?: number; spin?: number; point?: boolean; hit?: () => void; delay?: number; trail?: string } = {}) {
    let px = a.x, py = a.y;
    this.act(dur, (c, k) => {
      const e = easeInOut(k), q = b();
      const x = a.x + (q.x - a.x) * e, y = a.y + (q.y - a.y) * e - Math.sin(e * Math.PI) * (o.arc ?? 60);
      const rot = o.point ? Math.atan2(y - py, x - px) + Math.PI / 4 : (o.spin ?? 0) * e;
      if (o.trail && R() < 0.5) this.emit("spark", x, y, 1, { colours: [o.trail], speed: 14, life: 0.5, size: 3 });
      px = x;
      py = y;
      this.icon(c, name, x, y, o.size ?? 26, o.fill ?? CREAM, rot);
    }, { hit: o.hit, hitAt: 0.99, delay: o.delay });
  }

  // ---- the loop ------------------------------------------------------------

  step(dt: number) {
    this.shake *= Math.exp(-dt * 7);
    if (this.shake < 0.15) this.shake = 0;
    for (const p of this.bits) {
      p.age += dt;
      p.vy += p.g * dt;
      const d = Math.exp(-p.drag * dt);
      p.vx *= d;
      p.vy *= d;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vr * dt;
      if (p.kind === "petal" || p.kind === "feather") p.x += Math.sin(p.age * 5 + p.size) * 22 * dt;
    }
    this.bits = this.bits.filter((p) => p.age < p.life);
    for (const a of [...this.acts]) {
      if (a.delay > 0) { a.delay -= dt; continue; }
      const before = a.age / a.life;
      a.age += dt;
      if (a.hit && before < a.hitAt && a.age / a.life >= a.hitAt) { const h = a.hit; a.hit = undefined; h(); }
    }
    this.acts = this.acts.filter((a) => a.age < a.life);
  }
  drawActs(c: C, screen: boolean) {
    for (const a of this.acts) if (a.delay <= 0 && a.screen === screen) {
      c.save();
      a.draw(c, Math.min(1, a.age / a.life), a.age);
      c.restore();
    }
  }
  drawBits(c: C, front: boolean) {
    for (const p of this.bits) {
      if (p.front !== front) continue;
      const k = p.age / p.life, fade = k > 0.6 ? (1 - k) / 0.4 : 1;
      c.save();
      c.translate(p.x, p.y);
      c.rotate(p.rot);
      c.globalAlpha = fade;
      c.fillStyle = p.colour;
      const s = p.size;
      switch (p.kind) {
        case "rect": c.scale(1, Math.cos(p.age * 9 + p.size)); c.fillRect(-s, -s * 0.55, s * 2, s * 1.1); break;
        case "heart": c.rotate(-p.rot + Math.sin(p.age * 3 + s) * 0.3); c.scale(s / 11, s / 11); c.translate(-12, -12); c.fill(iconPath("heart")); break;
        case "spark": c.rotate(-p.rot + Math.atan2(p.vy, p.vx)); c.fillRect(-s * 1.5, -s * 0.28, s * 3, s * 0.56); break;
        case "smoke": c.globalAlpha = fade * 0.55; c.beginPath(); c.arc(0, 0, s * (0.6 + k * 1.8), 0, 6.283); c.fill(); break;
        case "drop": c.rotate(-p.rot + Math.atan2(p.vy, p.vx) + Math.PI / 2); c.beginPath(); c.moveTo(0, -s * 1.5); c.lineTo(s * 0.7, s * 0.3); c.lineTo(0, s); c.lineTo(-s * 0.7, s * 0.3); c.fill(); break;
        case "petal": c.beginPath(); c.moveTo(-s, 0); c.lineTo(0, -s * 0.6); c.lineTo(s, 0); c.lineTo(0, s * 0.6); c.fill(); break;
        case "star": c.beginPath(); for (let i = 0; i < 8; i++) { const r = i % 2 ? s * 0.36 : s; c.lineTo(Math.cos((i / 8) * 6.283) * r, Math.sin((i / 8) * 6.283) * r); } c.fill(); break;
        case "spore": c.beginPath(); c.arc(0, 0, s, 0, 6.283); c.fill(); c.fillRect(-s * 1.5, -s * 0.2, s * 3, s * 0.4); c.fillRect(-s * 0.2, -s * 1.5, s * 0.4, s * 3); break;
        case "coin": c.scale(Math.cos(p.age * 10), 1); c.beginPath(); c.arc(0, 0, s, 0, 6.283); c.fill(); c.fillStyle = INK; c.fillRect(-s * 0.2, -s * 0.5, s * 0.4, s); break;
        case "feather": c.beginPath(); c.moveTo(-s * 1.6, 0); c.quadraticCurveTo(0, -s, s * 1.6, 0); c.quadraticCurveTo(0, s * 0.6, -s * 1.6, 0); c.fill(); break;
        case "shard": c.beginPath(); c.moveTo(-s, -s * 0.4); c.lineTo(s * 0.8, -s * 0.8); c.lineTo(s * 0.3, s); c.fill(); break;
      }
      c.restore();
    }
    c.globalAlpha = 1;
  }
}
