import { P, H } from "../sim/realm";
import type { DeathHow, Happening, Id } from "../sim/types";
import { BLOOD, CREAM, GOLD, HOUSE_COLOURS, INK, LOVE, POISON, alpha, mix } from "./palette";
import { easeIn, easeOut } from "./fx";
import type { Stage, Pt } from "./stage";
import type { IconName } from "./icons";

/** How each kind of happening is staged. The simulation knows nothing of this. */
export function perform(st: Stage, e: Happening, secs: number) {
  const s = st.realm!, fx = st.fx;
  const [a, b, d] = e.who;
  const at = (id: Id | undefined): Pt => (id === undefined ? { x: st.cam.x, y: st.cam.y } : st.pos(id));
  const col = (id: Id | undefined) => (id === undefined ? HOUSE_COLOURS[0] : HOUSE_COLOURS[H(s, P(s, id).house).color]);
  const A = at(a), B = at(b);
  const toward = (from: Pt, to: Pt, v: number): [number, number] => { const l = Math.hypot(to.x - from.x, to.y - from.y) || 1; return [((to.x - from.x) / l) * v, ((to.y - from.y) / l) * v]; };
  const lunge = (id: Id, to: Pt, v = 420) => { const [x, y] = toward(st.pos(id), to, v); st.kick(id, x, y, x > 0 ? 3 : -3); };
  const confetti = (p: Pt, cs: string[], n = 34) => fx.emit("rect", p.x, p.y - 20, n, { colours: cs, speed: 260, up: 190, g: 420, life: 2.2, size: 5, drag: 1.3 });
  const speech = (p: Pt, text: string, bg = CREAM, fg = INK) => fx.act(Math.max(1, secs * 0.8), (c, k, age) => {
    const z = Math.min(1, age / 0.14) * (k > 0.88 ? (1 - k) / 0.12 : 1);
    c.translate(p.x + 34, p.y - 48); c.scale(z, z); c.rotate(Math.sin(age * 30) * 0.03 * Math.exp(-age * 3));
    c.font = '17px "Archivo Black", sans-serif'; const w = c.measureText(text).width + 20;
    c.beginPath(); c.moveTo(0, -32); c.lineTo(w, -32); c.lineTo(w, 0); c.lineTo(22, 0); c.lineTo(2, 15); c.lineTo(9, 0); c.lineTo(0, 0); c.closePath();
    c.lineWidth = 6; c.strokeStyle = INK; c.lineJoin = "miter"; c.stroke(); c.fillStyle = bg; c.fill(); c.fillStyle = fg; c.textBaseline = "middle"; c.fillText(text, 10, -15);
  });

  switch (e.type) {
    case "birth": case "lovechild": {
      if (e.secret) { // the audience notices the likeness
        const F = at(d);
        fx.act(1.8, (c, k) => { c.setLineDash([4, 8]); c.lineWidth = 4; c.strokeStyle = LOVE; c.beginPath(); c.moveTo(F.x, F.y); c.lineTo(F.x + (A.x - F.x) * easeOut(k), F.y + (A.y - F.y) * easeOut(k)); c.stroke(); });
        st.emote(b, "fear"); st.emote(d, "sly"); st.flash(a, LOVE);
        break;
      }
      const c0 = col(a);
      
      fx.emit("star", A.x, A.y, 9, { colours: [c0.light, GOLD, c0.main], speed: 150, life: 1, size: 6 });
      st.emote(a, "glad", 4); st.emote(b, "glad"); if (d !== undefined) st.emote(d, "glad");
      if (e.heat > 4.5 && e.type === "birth") { confetti(A, [GOLD, c0.main, CREAM], 26); fx.ring(A.x, A.y, GOLD, 110); }
      break;
    }
    case "wedding": case "elope": {
      const m = { x: (A.x + B.x) / 2, y: (A.y + B.y) / 2 };
      st.emote(a, "glad", 4); st.emote(b, "glad", 4); st.pop(a, 4); st.pop(b, 4);
      fx.fly("ring", { x: m.x, y: m.y - 150 }, () => ({ x: (st.pos(a).x + st.pos(b).x) / 2, y: st.pos(a).y }), 0.6, { size: 34, fill: GOLD, arc: 0, spin: 6.28, hit: () => {
        const q = { x: (st.pos(a).x + st.pos(b).x) / 2, y: st.pos(a).y };
        confetti(q, [col(a).main, col(b).main, CREAM, GOLD], e.heat > 5 ? 60 : 30);
        fx.emit("petal", q.x, q.y - 90, 18, { colours: ["#ffd3de", "#fff", LOVE], speed: 60, g: 40, life: 3, size: 6, spread: 190, drag: 1 });
        fx.ring(q.x, q.y, GOLD, 90);
      } });
      break;
    }
    case "courtship": case "rival": {
      const T = B;
      st.emote(a, "love", 3);
      fx.fly("heart", A, () => st.pos(b), 0.75, { size: 28, fill: LOVE, arc: 80, hit: () => { fx.emit("heart", T.x, T.y - 20, 6, { colours: [LOVE, "#ffb0c5"], speed: 60, up: 70, life: 1.3, size: 9 }); st.pop(b, 3); } });
      if (e.type === "rival" && d !== undefined) { st.emote(d, "angry", 3); st.kick(d, 0, 0, 5); }
      break;
    }
    case "affair":
      st.emote(a, "love", 4); st.emote(b, "love", 4);
      for (const p of [A, B]) fx.emit("heart", p.x, p.y - 30, 5, { colours: [LOVE], speed: 40, up: 60, life: 1.6, size: 9 });
      break;
    case "exposed": {
      fx.bump(7); st.emote(a, "angry", 5); st.emote(b, "fear", 5); st.emote(d, "fear", 5);
      
      st.flash(b, "#ffffff"); st.flash(d, "#ffffff");
      fx.slam("broken", A.x, A.y - 58, 40, LOVE, () => fx.emit("shard", A.x, A.y - 50, 10, { colours: [LOVE, "#a81e52"], speed: 150, g: 400, life: 0.9, size: 6 }));
      break;
    }
    case "annul": case "jilt": {
      const m = { x: (A.x + B.x) / 2, y: (A.y + B.y) / 2 };
      st.kick(a, A.x < B.x ? -260 : 260, 0, 4); st.kick(b, A.x < B.x ? 260 : -260, 0, -4);
      fx.emit("shard", m.x, m.y, 24, { colours: [CREAM, "#d8cfbd", col(a).main, col(b).main], speed: 210, g: 260, life: 1.6, size: 8 });
      fx.slam("broken", m.x, m.y - 10, 44, BLOOD, () => fx.bump(5)); st.emote(b, "grief", 5); st.emote(a, "angry", 2);
      break;
    }
    case "insult":
      lunge(a, B, 150); speech(A, ["#!*?!", "HA!", "TURNIP!", "PFF."][e.id % 4]); st.emote(a, "glad", 2.4); st.emote(b, "angry", 5);
      fx.act(1, () => undefined, { hitAt: 0.3, hit: () => { st.kick(b, 0, 0, 4); st.flash(b, "#e0202e", 0.7); fx.emit("smoke", B.x, B.y - 34, 5, { colours: ["#e0202e"], speed: 30, up: 60, life: 0.9, size: 8 }); } });
      break;
    case "friends": case "pact":
      if (e.type === "pact") { st.emote(a, "sly", 4); st.emote(b, "sly", 4); } else { st.emote(a, "glad", 3); st.emote(b, "glad", 3); }
      lunge(a, B, 170); lunge(b, A, 170);
      fx.slam("hands", (A.x + B.x) / 2, (A.y + B.y) / 2, 40, e.type === "pact" ? "#6b6657" : "#4fc98a", () => fx.ring((A.x + B.x) / 2, (A.y + B.y) / 2, e.type === "pact" ? INK : "#4fc98a", 60), { dy: -60, from: 1.6 });
      break;
    case "plot": st.emote(a, "sly", 6); st.kick(a, 0, 0, 1.5); break;
    case "foiled":
      fx.bump(4); st.emote(a, "fear", 5); st.emote(b, "angry", 4);
      fx.fly("letter", d !== undefined ? at(d) : A, () => st.pos(b), 0.5, { size: 28, fill: CREAM, arc: 50, hit: () => speech(st.pos(b), "!", BLOOD, CREAM) });
      fx.emit("drop", A.x, A.y - 30, 26, { colours: ["#4d9fe0", "#9ed0f5"], speed: 190, up: 90, g: 600, life: 0.9, size: 5 });
      fx.emit("smoke", B.x - 30, B.y + 20, 12, { colours: ["#8d867a", "#cfc7b8"], speed: 40, up: 40, life: 1.5, size: 11 });
      break;
    case "death": case "murder": case "execute": case "wrongcup": case "survived": death(st, e, secs); break;
    case "whisper": {
      st.emote(a, "sly", 4); st.emote(b, "fear", 2);
      fx.fly("letter", B, () => st.pos(a), 0.8, { size: 26, fill: "#fff7e0", arc: 90, spin: 0.7, hit: () => { speech(st.pos(a), "...", INK, CREAM); st.pop(a, 3); } });
      break;
    }
    case "hint":
      if (b === undefined) { st.emote(a, "grief", 5); break; }
      st.emote(a, e.secret ? "fear" : "calm", 5); if (e.secret) st.emote(b, "fear", 4);
      fx.fly("heart", A, () => st.pos(b), 1.1, { size: 18, fill: LOVE, arc: 60 });
      break;
    case "owned":
      st.emote(a, "glad", 4); st.emote(b, "glad", 5); lunge(a, B, 110); st.pop(b, 5); fx.ring(B.x, B.y, col(a).main, 90);
      break;
    case "blackmail":
      st.emote(a, "sly", 4); st.emote(b, "fear", 4);
      for (let i = 0; i < 5; i++) fx.fly("coin", { x: B.x + (i % 3) * 8 - 8, y: B.y }, () => st.pos(a), 0.6, { size: 18, fill: GOLD, arc: 60 + i * 6, spin: 9, delay: i * 0.07 });
      break;
    case "reveal": case "confess": {
      const X = e.type === "reveal" ? B : A;
      fx.bump(8); st.emote(a, e.type === "reveal" ? "angry" : "grief", 4); st.emote(b, "fear", 5);
      spotlight(st, X, Math.max(1.8, secs)); 
      fx.slam("horn", A.x - 46, A.y - 40, 40, GOLD, () => undefined, { dx: -120, dy: 0, from: 1.5 }); st.kick(e.type === "reveal" ? b : a, 0, 0, 10);
      break;
    }
    case "disinherit": case "law": case "legitimise":
      st.emote(a, "calm", 3);
      if (e.type === "disinherit") { st.emote(b, "grief", 6); st.kick(b, 0, 180, 6); if (d !== undefined) st.emote(d, "glad", 3); fx.emit("shard", B.x - 30, B.y - 30, 14, { colours: [GOLD, CREAM], speed: 150, g: 420, life: 1.1, size: 6 }); }
      else { st.emote(b, "glad", 4); st.pop(b, 5); if (d !== undefined) st.emote(d, "angry", 5); fx.ring(B.x, B.y, GOLD, 80, 0.4); }
      fx.slam("scroll", A.x, A.y - 60, 52, CREAM, () => fx.bump(5), { hold: 1.4 });
      break;
    case "cloister":
      fx.act(Math.max(1.8, secs), (c, k) => { const q = st.pos(a); c.globalAlpha = Math.sin(k * Math.PI) * 0.75; c.fillStyle = "#fff3c4"; c.beginPath(); c.moveTo(q.x - 14, q.y - 420); c.lineTo(q.x + 14, q.y - 420); c.lineTo(q.x + 58, q.y + 40); c.lineTo(q.x - 58, q.y + 40); c.fill(); });
      fx.emit("feather", A.x, A.y - 120, 9, { colours: ["#fff", CREAM], speed: 30, g: 46, life: 2.8, size: 7, spread: 120 });
      break;
    case "exile": case "escape": {
      const away = A.x > st.cam.x ? 1 : -1;
      st.emote(a, e.type === "exile" ? "grief" : "glad", 5); st.kick(a, away * 330, 40, away * 6); if (b !== undefined && e.type === "exile") st.emote(b, "angry", 3);
      fx.fly(e.type === "exile" ? "boat" : "tower", { x: A.x, y: A.y }, () => ({ x: A.x + away * 420, y: A.y + 50 }), 1.8, { size: 46, fill: CREAM, arc: 24 });
      fx.emit("drop", A.x, A.y + 30, 18, { colours: ["#4d9fe0", "#9ed0f5"], speed: 150, up: 60, g: 420, life: 1, size: 5 });
      break;
    }
    case "return": {
      const side = A.x > st.cam.x ? 1 : -1;
      fx.fly("boat", { x: A.x + side * 460, y: A.y + 40 }, () => st.pos(a), 0.9, { size: 54, fill: CREAM, arc: 20, hit: () => { fx.bump(9); fx.ring(A.x, A.y, BLOOD, 130); fx.emit("drop", A.x, A.y + 20, 24, { colours: ["#4d9fe0", "#9ed0f5"], speed: 230, up: 120, g: 600, life: 1, size: 6 }); st.pop(a, 7); } });
      st.emote(a, "angry", 6); if (b !== undefined) st.emote(b, "fear", 4);
      break;
    }
    case "pretender":
      fx.emit("smoke", A.x, A.y, 26, { colours: ["#b9b2c9", "#7d7596", "#fff"], speed: 90, up: 20, life: 2.2, size: 17 });
      fx.slam("question", A.x, A.y - 70, 54, LOVE, () => fx.bump(6)); st.pop(a, 8); st.emote(b, "fear", 5);
      break;
    case "rebel": st.emote(a, "angry", 5); fx.slam("flag", A.x, A.y - 60, 52, col(a).main, () => { fx.bump(6); fx.ring(A.x, A.y, col(a).main); }); break;
    case "war": {
      fx.bump(13);
      if (s.monarch === null || st.crown.mode === "float") st.crown.mode = "float";
      for (const id of e.who) { const p = at(id); st.emote(id, "angry", 6); st.pop(id, 3); fx.ring(p.x, p.y, col(id).main, 110, 0.1, 8); }
      break;
    }
    case "battle": {
      const mid = { x: (A.x + B.x) / 2, y: (A.y + B.y) / 2 };
      lunge(a, B, 260); lunge(b, A, 200);
      fx.slam("swords", mid.x, mid.y, 66, CREAM, () => {
        fx.bump(8); fx.emit("spark", mid.x, mid.y, 14, { colours: ["#fff3c4", GOLD], speed: 240, life: 0.6, size: 4 });
        st.kick(b, ...toward(mid, st.pos(b), 240), 4); st.emote(b, "fear", 3); st.emote(a, "glad", 3);
      }, { delay: 0.35 });
      break;
    }
    case "raid": case "seize":
      if (b !== undefined && e.type === "raid") { lunge(a, B, 170); fx.slam("swords", (A.x + B.x) / 2, (A.y + B.y) / 2, 40, CREAM, () => { fx.bump(3); st.emote(b, "angry", 4); }, { delay: 0.25 }); }
      st.emote(a, "glad", 3); st.pop(a, 3); break;
    case "revolt": st.emote(a, e.land ? "grief" : "angry", 4); st.kick(a, 150, 0); if (b !== undefined) st.emote(b, "glad", 4); break;
    case "secede": fx.bump(8); fx.ring(A.x, A.y, col(a).main, 110, 0, 7); st.pop(a, 7); st.emote(a, "glad", 5); if (b !== undefined && s.people[b].died === null) st.emote(b, "angry", 5); break;
    case "unbound": fx.bump(5); fx.ring(A.x, A.y, col(a).main, 90, 0, 6); fx.slam("broken", A.x, A.y - 56, 40, CREAM, () => fx.bump(2)); st.pop(a, 5); st.emote(a, "glad", 4); if (b !== undefined) st.emote(b, "angry", 4); break;
    case "feud": st.emote(a, "angry", 5); if (b !== undefined) { st.emote(b, "angry", 5); fx.slam("swords", (A.x + B.x) / 2, (A.y + B.y) / 2, 52, CREAM, () => fx.bump(4), { delay: 0.2 }); } break;
    case "peace": st.emote(a, "glad", 5); if (b !== undefined) { st.emote(b, "glad", 5); fx.slam("hands", (A.x + B.x) / 2, (A.y + B.y) / 2, 48, CREAM, () => fx.bump(2), { delay: 0.2 }); } break;
    case "duke": fx.ring(A.x, A.y, GOLD, 70, 0, 5); st.pop(a, 4); st.emote(a, "glad", 4); break;
    case "kneel": st.kick(a, 0, 240); if (b !== undefined) st.emote(b, "glad", 4); break;
    case "defect": st.emote(a, "sly", 4); if (b !== undefined) st.emote(b, "glad", 4); if (d !== undefined) st.emote(d, "angry", 4); break;
    case "betray":
      fx.bump(6); st.emote(a, "sly", 5); if (b !== undefined) st.emote(b, "angry", 5); if (d !== undefined) st.emote(d, "glad", 4);
      fx.slam("mask", A.x, A.y - 56, 46, col(a).main, () => fx.ring(A.x, A.y, col(a).main)); if (d !== undefined) fx.fly("flag", B, () => st.pos(d), 0.9, { size: 34, fill: col(a).main, arc: 110 });
      break;
    case "warend": for (const [i, id] of e.who.entries()) st.emote(id, i === 0 && e.who.length > 1 ? "glad" : i === 0 && e.heat > 6 ? "glad" : "grief", 4); if (e.heat > 6) confetti(A, [col(a).main, GOLD, CREAM], 30); break;
    case "coronation": {
      const dur = Math.min(1.25, secs * 0.45);
      st.sendCrown(a, dur, () => {
        const p = st.pos(a);
        fx.bump(11); st.pop(a, -7); st.kick(a, 0, 260); st.mood.gold = 1; st.flash(a, GOLD); st.emote(a, "glad", 4);
        fx.ring(p.x, p.y, GOLD, 130, 0, 9); 
        confetti(p, [GOLD, "#fff3c4", col(a).main, col(a).light], 40);
        for (const n of st.nodes.values()) if (n.id !== a && n.stone < 0.5) st.kick(n.id, 0, 90 * Math.exp(-Math.hypot(n.x - p.x, n.y - p.y) / 500), 0);
      });
      break;
    }
    case "abdicate": st.crown.mode = "float"; st.emote(a, "glad", 4); fx.emit("feather", A.x, A.y - 60, 8, { colours: ["#fff", CREAM], speed: 50, g: 50, life: 2.4, size: 7 }); break;
    case "usurp": st.emote(a, "sly", 5); st.emote(b, "grief", 5); lunge(a, B, 520); st.crown.mode = "float"; fx.bump(9); fx.emit("smoke", B.x, B.y, 18, { colours: [INK, "#3a2f3a"], speed: 90, life: 1.6, size: 15 }); break;
    case "regency": st.emote(a, "glad", 3); fx.fly("hands", A, () => st.pos(b), 0.7, { size: 30, fill: GOLD, arc: 50 }); break;
    case "cadet": case "newhouse": {
      const h = e.houses[0], cr = st.crests.get(h), p = e.type === "newhouse" && cr ? cr : A, hc = HOUSE_COLOURS[H(s, h).color];
      if (e.type === "newhouse" && cr) { cr.scale = 2.2; cr.vs = -9; cr.rot = 0.3; }
      fx.act(1, () => undefined, { hitAt: 0.16, hit: () => { fx.bump(8); fx.ring(p.x, p.y, hc.main, 130); fx.emit("smoke", p.x, p.y + 30, 16, { colours: ["#cfc7b8", "#a79d8a"], speed: 130, life: 1.1, size: 13, front: false }); fx.emit("rect", p.x, p.y, 24, { colours: [hc.main, hc.light, CREAM], speed: 260, up: 90, g: 420, life: 1.5, size: 5 }); } });
      if (e.type === "cadet") { fx.slam("shield", A.x, A.y, 74, hc.main, () => { st.pop(a, 7); st.flash(a, hc.light); }); st.emote(a, "glad", 4); }
      break;
    }
    case "extinct": {
      const cr = st.crests.get(P(s, a).birthHouse), p = cr ?? A, hc = HOUSE_COLOURS[H(s, e.houses[0]).color];
      if (cr) { cr.vr = 6; cr.vs = -3; }
      fx.bump(6); fx.emit("shard", p.x, p.y, 30, { colours: [hc.main, hc.dark, "#8d867a"], speed: 200, up: 60, g: 520, life: 1.6, size: 9 });
      fx.emit("smoke", p.x, p.y, 14, { colours: ["#6b6057", "#3b332d"], speed: 60, up: 40, life: 2.2, size: 17 }); fx.emit("spark", p.x, p.y, 24, { colours: ["#ff7a2a", GOLD], speed: 110, up: 90, life: 1.6, size: 4 });
      break;
    }
    case "tourney": {
      const m = { x: (A.x + B.x) / 2, y: (A.y + B.y) / 2 };
      lunge(a, B, 620); lunge(b, A, 420); st.emote(a, "glad", 3); st.emote(b, "fear", 1.6);
      fx.fly("lance", A, () => m, 0.35, { size: 40, fill: col(a).main, arc: 0, point: true, hit: () => { fx.bump(5); fx.emit("shard", m.x, m.y, 20, { colours: ["#c99a5b", "#8a6238", CREAM], speed: 300, g: 420, life: 1, size: 6 }); st.kick(b, ...toward(m, st.pos(b), 480), 12); } });
      fx.fly("lance", B, () => m, 0.35, { size: 40, fill: col(b).main, arc: 0, point: true });
      break;
    }
    case "duel": {
      const m = { x: (A.x + B.x) / 2, y: (A.y + B.y) / 2 };
      st.emote(a, "angry", 4); st.emote(b, "angry", 4);
      for (let i = 0; i < 3; i++) fx.act(0.3, () => undefined, { delay: 0.15 + i * 0.32, hitAt: 0.4, hit: () => { lunge(a, B, 300); lunge(b, A, 300); fx.bump(5); fx.emit("spark", m.x, m.y, 16, { colours: ["#fff", GOLD], speed: 340, life: 0.45, size: 4 }); } });
      fx.slam("swords", m.x, m.y - 10, 58, "#d9dde2", () => undefined, { hold: 1.1 });
      break;
    }
    case "squabble": lunge(a, B, 130); st.emote(a, "angry", 3); st.emote(b, "angry", 4); speech(A, ["MINE!", "LIAR!", "HA!", "NO!"][e.id % 4]); break;
    case "favoured": st.emote(a, "glad", 3); st.emote(b, "glad", 4); st.pop(b, 3); if (d !== undefined) st.emote(d, "grief", 5); break;
    case "claim": st.emote(a, "sly", 5); if (d !== undefined) st.emote(d, "sly", 5); st.pop(a, 2); break;
    case "backing": case "oath": case "homecoming": st.emote(a, "calm", 3); lunge(a, B, 110); fx.fly("flag", A, () => st.pos(b), 0.7, { size: 24, fill: col(a).main, arc: 46 }); break;
    case "challenge": st.emote(a, "angry", 6); st.emote(b, "fear", 5); lunge(a, B, 240); fx.ring(A.x, A.y, col(a).main, 110); fx.bump(6); break;
    case "deposed": st.emote(a, "grief", 6); st.emote(b, "calm", 4); st.crown.mode = "float"; st.kick(a, 0, 150, 3); break;
    case "accord": st.emote(a, "calm", 4); st.emote(b, "glad", 4); if (d !== undefined) st.emote(d, "angry", 6); fx.slam("scroll", A.x, A.y - 60, 48, CREAM, () => undefined, { hold: 1.4 }); break;
    case "betrothal": fx.fly("ring", A, () => st.pos(b), 0.8, { size: 22, fill: CREAM, arc: 46 }); break;
    case "oathbreak": case "slighted": case "default": st.emote(a, e.type === "slighted" ? "angry" : "sly", 5); st.emote(b, "angry", 5); fx.slam("broken", (A.x + B.x) / 2, (A.y + B.y) / 2, 34, "#8d867a", () => undefined); break;
    case "raven": {
      // The first of the pair is somebody opening it. The second is what they made of it.
      if (d === undefined) { st.emote(a, "calm", 4); if (b !== undefined) st.emote(b, "fear", 4); fx.emit("smoke", A.x, A.y - 30, 7, { colours: ["#55504a", INK], speed: 30, up: 60, life: 1.2, size: 8 }); break; }
      raven(st, a, Math.min(1.5, secs * 0.6), () => { st.pop(a, 4); st.emote(a, a === d ? "fear" : "sly", 4); fx.emit("feather", st.pos(a).x, st.pos(a).y - 30, 6, { colours: [INK, "#3a3530"], speed: 70, up: 20, g: 60, life: 1.6, size: 7 }); st.flash(a, LOVE, 0.6); });
      break;
    }
    case "coin": for (let i = 0; i < 6; i++) fx.fly("coin", { x: A.x + 260 - i * 14, y: A.y + 220 }, () => st.pos(a), 0.7, { size: 16, fill: GOLD, arc: 90 + i * 8, spin: 6, delay: i * 0.08, hit: i === 5 ? () => { st.pop(a, 4); st.emote(a, "glad", 4); } : undefined }); break;
    case "paid": case "snub": {
      const n = e.type === "paid" ? 12 : 3;
      st.emote(a, e.type === "paid" ? "glad" : "sly", 4);
      for (let i = 0; i < n; i++) fx.fly("coin", A, () => ({ x: A.x + 260 - i * 10, y: A.y + 240 }), 0.8, { size: 16, fill: GOLD, arc: 80 + i * 8, spin: 6, delay: i * 0.06 });
      break;
    }
    case "sway": case "puppet":
      st.emote(a, "sly", 7); st.emote(b, "calm", 6);
      fx.slam("strings", B.x, B.y - 74, 52, CREAM, () => { st.kick(b, 0, -40, 1.5); fx.ring(B.x, B.y, INK, 60); }, { from: 1.7, hold: 1.6, dy: -90 });
      break;
    case "outdone": st.emote(a, "sly", 5); st.emote(b, "angry", 5); st.kick(b, ...toward(A, B, 170), 2); lunge(a, d !== undefined ? st.pos(d) : B, 130); break;
    case "flatter": st.emote(a, "glad", 4); st.emote(b, "glad", 4); lunge(a, B, 100); speech(A, ["HA HA!", "SO TRUE", "GENIUS", "BRAVO"][e.id % 4], INK, CREAM); fx.emit("petal", B.x, B.y - 34, 7, { colours: [GOLD, CREAM], speed: 50, up: 40, life: 1.5, size: 6 }); break;
    case "isolate": st.emote(a, "sly", 5); if (d !== undefined) st.emote(d, "grief", 5); lunge(a, B, 110); speech(A, "PSST", INK, CREAM); break;
    case "defy": st.emote(a, "angry", 6); st.emote(b, "fear", 6); st.kick(b, ...toward(A, B, 260), 3); speech(A, "NO.", "#e0202e", CREAM); fx.slam("strings", (A.x + B.x) / 2, (A.y + B.y) / 2 - 20, 46, "#8d867a", () => { fx.bump(6); fx.emit("smoke", (A.x + B.x) / 2, (A.y + B.y) / 2, 8, { colours: [CREAM, "#8d867a"], speed: 90, up: 20, life: 0.8, size: 7 }); }, { rot: 0.5 }); break;
    case "reckon": st.emote(a, "angry", 5); st.emote(b, "fear", 6); fx.slam("scroll", B.x, B.y - 60, 44, CREAM, () => fx.bump(4), { hold: 1.2 }); break;
    case "forge": st.emote(a, "sly", 7); fx.slam("quill", A.x, A.y - 62, 48, CREAM, () => fx.emit("smoke", A.x, A.y - 40, 6, { colours: [INK], speed: 60, up: -10, g: 120, life: 0.9, size: 5 }), { rot: -0.3, hold: 1.4 }); break;
    case "fooled": st.emote(a, "grief", 6); st.emote(b, "fear", 5); fx.slam("scroll", A.x, A.y - 60, 40, "#8d867a", () => undefined, { rot: 0.4 }); break;
    case "longing": st.emote(a, "love", 6); if (d !== undefined && b !== undefined) st.emote(b, "glad", 4); fx.act(1.6, (c, k) => { const p = st.pos(a); c.globalAlpha = 1 - k; fx.icon(c, "heart", p.x + Math.sin(k * 7) * 8, p.y - 46 - k * 34, 22 + k * 6, LOVE); }); break;
    case "jealous": st.emote(a, "angry", 6); if (d !== undefined) { st.emote(d, "glad", 5); st.emote(b, "love", 4); } fx.emit("smoke", A.x, A.y - 34, 7, { colours: ["#4fa35c", "#2e6b3a"], speed: 30, up: 60, life: 1.1, size: 9 }); st.kick(a, 0, 0, 3); break;
    case "choose": if (d !== undefined) { st.emote(a, "love", 5); st.emote(b, "love", 6); st.emote(d, "grief", 7); lunge(a, B, 170); lunge(b, A, 170); st.kick(d, ...toward(A, st.pos(d), 170), 1.5); fx.slam("heart", (A.x + B.x) / 2, (A.y + B.y) / 2 - 24, 34, LOVE, () => undefined, { dy: -50 }); fx.slam("broken", st.pos(d).x, st.pos(d).y - 58, 30, "#8d867a", () => undefined, { delay: 0.5 }); } break;
    case "found": st.emote(a, "angry", 5); if (b !== undefined) st.emote(b, "fear", 5); fx.slam("letter", b !== undefined ? B.x : A.x, (b !== undefined ? B.y : A.y) - 60, 42, CREAM, () => fx.bump(4), { hold: 1 }); break;
    case "aim": case "takeup": st.emote(a, "angry", 5); st.pop(a, 3); if (b !== undefined && e.type === "aim") st.flash(b, "#ffffff", 0.6); if (e.type === "takeup") fx.fly("flag", B, () => st.pos(a), 0.8, { size: 26, fill: col(b).main, arc: 60 }); break;
    case "ally": st.emote(a, "sly", 4); if (b !== undefined) { st.emote(b, "sly", 4); lunge(a, B, 150); lunge(b, A, 150); fx.slam("hands", (A.x + B.x) / 2, (A.y + B.y) / 2, 34, "#4fc98a", () => undefined, { dy: -50 }); } break;
    case "confront": st.emote(a, "angry", 6); st.emote(b, "fear", 4); lunge(a, B, 220); speech(A, "YOU!", "#e0202e", CREAM); fx.bump(3); break;
    case "amends": case "mend": st.emote(a, "calm", 5); if (b !== undefined) { st.emote(b, "glad", 4); lunge(a, B, 110); lunge(b, A, 110); } fx.emit("petal", (A.x + B.x) / 2, (A.y + B.y) / 2 - 20, 10, { colours: [CREAM, "#4fc98a"], speed: 50, up: 40, life: 1.8, size: 6 }); break;
    case "renounce": case "sated": st.emote(a, e.type === "sated" ? "grief" : "calm", 5); fx.emit("petal", A.x, A.y - 24, 6, { colours: [CREAM], speed: 40, up: 30, life: 1.6, size: 6 }); break;
    case "inquire": st.emote(a, "sly", 4); speech(A, "?", INK, CREAM); break;
    case "suspect": st.emote(a, "angry", 5); st.emote(b, "fear", 5); speech(A, "?!", "#e0202e", CREAM); break;
    case "loan": case "repaid": case "reward": for (let i = 0; i < 5; i++) fx.fly("coin", e.type === "loan" ? B : A, () => st.pos(e.type === "loan" ? a : b), 0.6, { size: 15, fill: GOLD, arc: 50 + i * 6, spin: 6, delay: i * 0.08 }); st.emote(e.type === "loan" ? a : b, "glad", 3); break;
    case "favourite": st.emote(a, "love", 4); st.emote(b, "glad", 5); st.pop(b, 4); break;
    case "ward": st.emote(a, "grief", 5); st.emote(b, "calm", 3); st.kick(a, ...toward(A, B, 200), 2); break;
    case "rumour": st.emote(a, "sly", 5); st.emote(b, "fear", 4); speech(A, "PSST", INK, CREAM); if (d !== undefined) st.emote(d, "angry", 5); break;
    case "parley": st.emote(a, "calm", 4); st.emote(b, "calm", 4); fx.slam("goblet", (A.x + B.x) / 2, (A.y + B.y) / 2, 36, GOLD, () => undefined); break;
    case "ambush": st.emote(a, "sly", 7); st.emote(b, "fear", 6); spotlight(st, { x: (A.x + B.x) / 2, y: (A.y + B.y) / 2 }, Math.max(2, secs)); fx.slam("dagger", B.x, B.y - 60, 44, "#d9dde2", () => fx.bump(8), { rot: 3.14 }); break;
    case "changed": case "grown": { const turned = P(s, a).turned; st.pop(a, 3); if (e.type === "changed" && turned) st.emote(a, turned.drive === "mercy" || turned.drive === "temper" ? (turned.high === (turned.drive === "temper") ? "angry" : "glad") : "calm", 5); if (b !== undefined) st.emote(b, "glad", 3); break; }
    case "inherit": st.emote(a, "glad", 3); st.pop(a, 3); if (e.who.length > 2) st.emote(b, "angry", 5); fx.slam("shield", A.x, A.y - 60, 40, col(a).main, () => undefined); break;
    case "unite": {
      st.emote(a, "glad", 5); if (P(s, b).died === null) st.emote(b, "glad", 5);
      const hc = HOUSE_COLOURS[H(s, e.houses[1]).color];
      fx.fly("shield", B, () => st.pos(a), 0.8, { size: 40, fill: hc.main, arc: 70, hit: () => { fx.ring(st.pos(a).x, st.pos(a).y, hc.main, 120); st.pop(a, 5); confetti(st.pos(a), [col(a).main, hc.main, CREAM], 26); } });
      break;
    }
    case "maimed": slash(st, A); st.emote(a, "grief", 3); st.kick(a, 120, -60, 7); fx.splat(A.x + 12, A.y - 6, BLOOD, 17, 1.4); break;
    case "plague": plagueWind(st); st.sick = Math.max(7, secs * 3); fx.bump(6); break;
    case "prophecy": case "fulfilled": case "unfulfilled": if (e.type !== "unfulfilled") greatEye(st, e.type === "fulfilled" ? GOLD : "#8f6bff", Math.max(2, secs)); break;
    case "madness": st.emote(a, "angry", 5); if (b !== undefined) st.emote(b, "fear", 4); fx.act(Math.max(1.8, secs), (c, k, age) => { const q = st.pos(a); c.globalAlpha = Math.sin(k * Math.PI); fx.icon(c, "spiral", q.x, q.y - 66, 48, "#8f6bff", age * 5); }); st.kick(a, 0, 0, 14); break;
    case "jail": st.emote(b, "calm"); fx.bump(6); fx.act(0.5, () => undefined, { hitAt: 0.5, hit: () => { fx.emit("smoke", A.x, A.y + 34, 9, { colours: ["#8d867a"], speed: 90, life: 0.8, size: 9 }); st.kick(a, 0, 150); } }); break;
    case "pardon": st.emote(a, "calm", 3); st.emote(b, "glad", 4); fx.emit("feather", B.x, B.y - 70, 10, { colours: ["#fff", CREAM], speed: 50, g: 60, life: 2.4, size: 7, spread: 80 }); fx.ring(B.x, B.y, "#4fc98a", 70); break;
    case "haunt": {
      st.emote(a, "fear", 5);
      const dead = b !== undefined ? P(s, b) : null, img = dead ? st["sprite"](st.faceOf(dead, "dead"), dead.id) : null;
      fx.act(Math.max(2.4, secs), (c, k, age) => { const q = st.pos(a); c.globalAlpha = Math.sin(k * Math.PI) * 0.72; c.translate(q.x + 62 + Math.sin(age * 2) * 8, q.y - 34 - k * 26); c.rotate(Math.sin(age * 1.7) * 0.12); if (img) { c.beginPath(); for (let i = 0; i <= 8; i++) c.lineTo(-28 + i * 7, 26 + (i % 2 ? 9 : 0) + Math.sin(age * 6 + i) * 3); c.lineTo(28, -30); c.lineTo(-28, -30); c.closePath(); c.fillStyle = "#cfe0ee"; c.fill(); c.clip(); c.globalCompositeOperation = "luminosity"; c.drawImage(img, -30, -30, 60, 60); } });
      break;
    }
    case "illness": st.emote(a, "ill", 3); fx.emit("smoke", A.x, A.y - 20, 6, { colours: [POISON], speed: 30, up: 30, life: 1.4, size: 9 }); break;
    case "recover": st.emote(a, "glad", 3); fx.emit("star", A.x, A.y, 10, { colours: [GOLD, "#fff3c4"], speed: 120, up: 40, life: 1.2, size: 6 }); fx.act(1.4, (c, k) => { c.globalAlpha = Math.sin(k * Math.PI); fx.icon(c, "sun", A.x, A.y - 58, 34, GOLD, k * 2); }); break;
    case "quiet": birds(st); break;
    case "saga": stitch(st, e.who.length ? e.who : [...new Set(e.causes.flatMap((c) => s.log[c].who))].slice(0, 5), Math.max(2.2, secs)); break;
  }
}

function death(st: Stage, e: Happening, secs: number) {
  const fx = st.fx, [a, b, d] = e.who, how: DeathHow = e.how ?? (e.text.includes("violently ill") ? "poison" : e.text.includes("railing") ? "fall" : e.text.includes("arrow") ? "hunt" : "dagger");
  const lived = e.type === "survived", A = st.pos(a), s = st.realm!;
  if (b !== undefined && e.secret) st.emote(b, "sly", 4);
  if (e.type === "wrongcup" && d !== undefined) st.emote(d, "fear", 4);
  // Whoever loved them looks up.
  for (const x of s.people) if (st.nodes.has(x.id) && x.died === null && (x.father === a || x.mother === a || P(s, a).father === x.id || P(s, a).mother === x.id)) st.emote(x.id, "grief", secs + 2);
  if (P(s, a).crowned !== null && st.crown.holder === a && !lived) { st.crown.mode = "float"; fx.bump(8); }
  const soot = () => fx.emit("smoke", A.x, A.y - 10, 9, { colours: ["#8d867a", "#5c574e"], speed: 40, up: 46, life: 1.8, size: 11 });
  const jolt = (v = 8) => { fx.bump(v); st.flash(a, "#ffffff"); st.kick(a, (Math.random() - 0.5) * 200, 120, 8); };
  const drop = (icon: IconName, fill: string, then: () => void, o = {}) => fx.slam(icon, A.x, A.y - 6, 58, fill, () => { jolt(); then(); }, o);
  if (lived) {
    st.emote(a, "fear", 4);
    if (how === "poison") { fx.emit("smoke", A.x, A.y, 14, { colours: [POISON, "#b9d46a"], speed: 70, life: 1.6, size: 12 }); st.kick(a, 0, 0, 10); st.flash(a, POISON); }
    else fx.fly(how === "hunt" ? "arrow" : how === "fall" ? "fall" : "dagger", { x: A.x - 320, y: A.y - 120 }, () => ({ x: A.x + 340, y: A.y - 20 }), 0.7, { size: 38, fill: "#d9dde2", arc: 0, point: how === "hunt", spin: 9 });
    return;
  }
  switch (how) {
    case "axe":
      st.emote(a, "fear", 1); if (b !== undefined) st.emote(b, "calm", 3);
      fx.slam("axe", A.x + 4, A.y + 8, 92, "#d9dde2", () => { fx.bump(15); fx.splat(A.x, A.y + 16, BLOOD, 52, 2.4); fx.emit("drop", A.x, A.y + 14, 18, { colours: [BLOOD, "#7d0e1b"], speed: 280, up: 120, g: 700, life: 1, size: 5 }); }, { rot: 0.5, dy: -230, from: 2.2, hold: 1.2 });
      break;
    case "dagger": drop("dagger", "#d9dde2", () => { fx.splat(A.x + 6, A.y + 4, BLOOD, 38); fx.emit("drop", A.x, A.y, 10, { colours: [BLOOD], speed: 200, up: 80, g: 600, life: 0.8, size: 4 }); }, { rot: 3.5 }); break;
    case "poison":
      fx.act(1.7, (c, k) => { const q = Math.min(1, k * 2.2); c.globalAlpha = k > 0.8 ? (1 - k) * 5 : 1; fx.icon(c, "goblet", A.x - 46 + q * 8, A.y - 52, 48, GOLD, easeIn(q) * 2.1); if (q >= 0.7) { c.fillStyle = POISON; c.beginPath(); c.moveTo(A.x - 22, A.y - 44); c.lineTo(A.x - 10, A.y - 44); c.lineTo(A.x - 4, A.y + 20); c.lineTo(A.x - 14, A.y + 20); c.fill(); } }, { hitAt: 0.45, hit: () => { st.flash(a, POISON, 1.2); st.emote(a, "ill", 1.6); fx.bump(4); fx.emit("spore", A.x, A.y, 16, { colours: [POISON, "#b9d46a", "#3f5c12"], speed: 90, up: 70, life: 1.7, size: 5 }); } });
      break;
    case "fall": case "vanished": case "bath": case "pie": case "goose": case "hunt": case "drown": case "tourney": {
      if (how === "fall") { st.kick(a, 60, -420, 14); fx.act(0.9, () => undefined, { hitAt: 0.7, hit: () => { jolt(13); fx.emit("smoke", A.x, A.y + 36, 16, { colours: ["#a79d8a", "#cfc7b8"], speed: 170, life: 0.9, size: 12 }); } }); break; }
      if (how === "vanished") { fx.emit("smoke", A.x, A.y, 24, { colours: ["#b9b2c9", "#7d7596", "#d8d4e4"], speed: 70, up: 16, life: 2.6, size: 18 }); fx.slam("question", A.x, A.y - 6, 50, CREAM, () => undefined, { dy: -40, from: 1.2, hold: 1.4 }); break; }
      if (how === "hunt") { fx.fly("arrow", { x: A.x + 480, y: A.y - 260 }, () => st.pos(a), 0.32, { size: 46, fill: "#c99a5b", arc: 0, point: true, hit: () => { jolt(9); fx.splat(A.x, A.y, BLOOD, 30); } }); break; }
      if (how === "drown") { fx.act(2, (c, k) => { const q = st.pos(a), y = q.y + 40 - easeOut(Math.min(1, k * 1.7)) * 84; c.globalAlpha = k > 0.75 ? (1 - k) * 4 : 0.85; c.save(); c.beginPath(); c.rect(q.x - 48, q.y - 44, 96, 88); c.clip(); c.fillStyle = "#2c6fd1"; c.beginPath(); c.moveTo(q.x - 50, q.y + 60); for (let x = -50; x <= 50; x += 6) c.lineTo(q.x + x, y + Math.sin(x * 0.14 + k * 16) * 5); c.lineTo(q.x + 50, q.y + 60); c.fill(); c.restore(); }); fx.emit("coin", A.x, A.y, 0, { colours: [CREAM] }); break; }
      const ic: IconName = how === "goose" ? "goose" : how === "pie" ? "pie" : how === "bath" ? "bath" : "lance";
      fx.fly(ic, { x: A.x - 420, y: A.y - 60 }, () => st.pos(a), 0.45, { size: how === "goose" ? 74 : 60, fill: how === "goose" ? "#fff" : how === "pie" ? "#d99a35" : CREAM, arc: 110, spin: 0.8, hit: () => { jolt(10); if (how === "goose") fx.emit("feather", A.x, A.y, 26, { colours: ["#fff", CREAM], speed: 200, g: 60, life: 2.4, size: 8 }); else if (how === "bath") fx.emit("drop", A.x, A.y, 30, { colours: ["#4d9fe0", "#9ed0f5"], speed: 260, up: 130, g: 600, life: 1.1, size: 6 }); else fx.emit("shard", A.x, A.y, 24, { colours: ["#d99a35", "#8a5636", "#a3202a"], speed: 240, up: 60, g: 500, life: 1.2, size: 7 }); } });
      break;
    }
    case "battle": case "duel": drop("swords", "#d9dde2", () => { slash(st, A); fx.splat(A.x, A.y, BLOOD, 36); }); break;
    case "plague": fx.emit("spore", A.x, A.y, 16, { colours: ["#3f5c12", POISON, INK], speed: 90, life: 1.7, size: 5 }); st.flash(a, POISON); soot(); break;
    default: // the quiet ways: the candle simply goes out
      soot();
      fx.act(Math.min(2, secs + 0.4), (c, k) => { const q = st.pos(a); c.globalAlpha = (1 - k) * 0.9; fx.icon(c, how === "childbirth" ? "cradle" : "candle", q.x, q.y - 52 - k * 34, 34, CREAM); });
  }
}

/** In from the corner the letter was written in, and away again. */
function raven(st: Stage, to: Id, secs: number, land: () => void) {
  let done = false;
  st.fx.act(secs * 1.9, (c, k, age) => {
    const z = st.cam.z, n = st.pos(to), tx = (n.x - st.cam.x) * z + st.w / 2 + 26, ty = (n.y - st.cam.y) * z + st.h / 2 - 46 * z, sx = st.w + 30, sy = st.h + 20;
    const q = Math.min(1, k * 1.9), out = Math.max(0, (k - 0.6) / 0.4), e = easeOut(q), g = out * out;
    const x = sx + (tx - sx) * e - g * (tx + 80), y = sy + (ty - sy) * e - Math.sin(q * Math.PI) * 60 - g * (st.h * 0.35);
    if (q >= 1 && !done) { done = true; land(); }
    const flap = q >= 1 && out <= 0 ? 1 : 0.72 + Math.sin(age * 17) * 0.3;
    c.translate(x, y); c.scale(-1, 1); c.rotate(q < 1 ? -0.25 : 0.12);
    c.save(); c.scale(1, flap); st.fx.icon(c, "raven", 0, 0, 46, INK, 0, CREAM); c.restore();
    if (!done) { c.fillStyle = LOVE; c.strokeStyle = INK; c.lineWidth = 2; c.beginPath(); c.rect(12, -2, 13, 9); c.fill(); c.stroke(); }
  }, { screen: true });
}
function slash(st: Stage, p: Pt) {
  st.fx.act(0.5, (c, k) => { c.lineCap = "round"; for (const [w, col] of [[15, INK], [9, "#fff"]] as [number, string][]) { c.lineWidth = w * (1 - k); c.strokeStyle = col; const q = easeOut(Math.min(1, k * 2.4)); c.beginPath(); c.moveTo(p.x - 48, p.y - 44); c.lineTo(p.x - 48 + 96 * q, p.y - 44 + 88 * q); c.stroke(); } });
}
function spotlight(st: Stage, p: Pt, secs: number) {
  st.fx.act(secs, (c, k) => {
    const z = st.cam.z, x = (p.x - st.cam.x) * z + st.w / 2, y = (p.y - st.cam.y) * z + st.h / 2, r = 78 * z + 20 + (1 - Math.min(1, k * 5)) * 300;
    c.globalAlpha = Math.min(1, k * 6) * (k > 0.82 ? (1 - k) / 0.18 : 1) * 0.42;
    c.fillStyle = "#0b0908"; c.beginPath(); c.rect(0, 0, st.w, st.h); c.arc(x, y, r, 0, 6.283, true); c.fill("evenodd");
  }, { screen: true });
}
function plagueWind(st: Stage) {
  const v = st["view"](0);
  for (let i = 0; i < 7; i++) st.fx.act(0.1, () => undefined, { delay: i * 0.35, hit: () => st.fx.emit("spore", v.x1, (v.y1 + v.y2) / 2, 26, { colours: ["#3f5c12", POISON, "#22330a"], angle: 0, cone: 0.5, speed: (v.x2 - v.x1) * 0.42, drag: 0.1, life: 3.4, size: 9, spread: v.y2 - v.y1 }), hitAt: 0.5 });
}
/** Something overhead opens, and looks. */
function greatEye(st: Stage, colour: string, secs: number) {
  st.fx.act(secs, (c, k, age) => {
    const x = st.w / 2, y = st.h * 0.3, w = Math.min(st.w * 0.2, 150), open = Math.min(1, easeOut(Math.min(1, age / 0.5))) * (k > 0.85 ? (1 - k) / 0.15 : 1), h = w * 0.5 * open;
    c.globalAlpha = 0.75 * Math.min(1, open * 2);
    c.save(); c.translate(x, y); c.rotate(age * 0.1); c.fillStyle = alpha(colour, 0.22);
    for (let i = 0; i < 24; i++) { c.rotate(6.283 / 24); c.beginPath(); c.moveTo(-6, -w * 0.62); c.lineTo(6, -w * 0.62); c.lineTo(0, -w * (i % 2 ? 0.98 : 0.8)); c.fill(); }
    c.restore();
    c.beginPath(); c.moveTo(x - w, y); c.quadraticCurveTo(x, y - h * 1.9, x + w, y); c.quadraticCurveTo(x, y + h * 1.9, x - w, y);
    c.fillStyle = "#fffaf0"; c.fill(); c.lineWidth = 5; c.strokeStyle = INK; c.stroke(); c.save(); c.clip();
    const gx = Math.sin(age * 1.3) * w * 0.2;
    c.fillStyle = colour; c.beginPath(); c.arc(x + gx, y, w * 0.36, 0, 6.283); c.fill(); c.stroke();
    c.strokeStyle = mix(colour, INK, 0.45); c.lineWidth = 3; for (let i = 0; i < 26; i++) { const a = (i / 26) * 6.283; c.beginPath(); c.moveTo(x + gx + Math.cos(a) * w * 0.17, y + Math.sin(a) * w * 0.17); c.lineTo(x + gx + Math.cos(a) * w * 0.32, y + Math.sin(a) * w * 0.32); c.stroke(); }
    c.fillStyle = INK; c.beginPath(); c.ellipse(x + gx, y, w * 0.07, w * 0.2, 0, 0, 6.283); c.fill(); c.restore();
  }, { screen: true });
}
function birds(st: Stage) {
  const y0 = st.h * (0.25 + Math.random() * 0.2), dir = Math.random() < 0.5 ? 1 : -1;
  st.fx.act(4.5, (c, _k, age) => {
    c.strokeStyle = mix(INK, CREAM, st.mood.dark); c.lineWidth = 2.6; c.lineCap = "round"; c.globalAlpha = 0.8;
    for (let i = 0; i < 9; i++) {
      const row = Math.ceil(i / 2) * (i % 2 ? 1 : -1), x = dir > 0 ? -60 + age * (st.w + 260) / 4.2 - Math.abs(row) * 26 : st.w + 60 - age * (st.w + 260) / 4.2 + Math.abs(row) * 26, y = y0 + row * 15 + Math.sin(age * 2 + i) * 6, f = Math.sin(age * 11 + i * 1.3) * 7;
      c.beginPath(); c.moveTo(x - 10, y - f); c.quadraticCurveTo(x - 4, y - 3, x, y); c.quadraticCurveTo(x + 4, y - 3, x + 10, y - f); c.stroke();
    }
  }, { screen: true });
}
/** A saga is a thread pulled tight through everyone it happened to. */
function stitch(st: Stage, ids: Id[], secs: number) {
  const pts = ids.filter((i) => st.nodes.has(i)).map((i) => st.pos(i));
  if (!pts.length) return;
  for (const p of pts) st.fx.ring(p.x, p.y, "#e0202e", 60, 0.2);
  st.fx.act(secs, (c, k) => {
    const q = Math.min(1, k * 2.2) * (pts.length - 1);
    c.globalAlpha = k > 0.85 ? (1 - k) / 0.15 : 1; c.lineJoin = "round"; c.lineCap = "round";
    for (const [w, col] of [[8, INK], [4.500, "#e0202e"]] as [number, string][]) {
      c.lineWidth = w; c.strokeStyle = col; c.beginPath(); c.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) { const t = Math.max(0, Math.min(1, q - i + 1)); if (t <= 0) break; const a = pts[i - 1], b = pts[i]; c.quadraticCurveTo((a.x + b.x) / 2, Math.max(a.y, b.y) + 60 * t, a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t); }
      c.stroke();
    }
    for (const p of pts) { c.fillStyle = "#e0202e"; c.strokeStyle = INK; c.lineWidth = 3; c.beginPath(); c.arc(p.x, p.y, 8, 0, 6.283); c.fill(); c.stroke(); }
  });
}
