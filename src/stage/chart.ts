import { CREAM, HOUSE_COLOURS, INK, mix, alpha } from "./palette";
import { drawArms, shine } from "./heraldry";
import { drawCoronet, drawCrown } from "./portrait";
import { H, P } from "../sim/realm";
import type { Id, Realm, Region, Terrain } from "../sim/types";

/** Draws the realm the way a clerk with a steady hand might: shared borders, a wandering coast, and marks for the kind of country it is. */
type V = [number, number];
type C = CanvasRenderingContext2D;
export interface Mark { x: number; y: number; k: number }
export interface Edge { path: Path2D; a: Id; b: Id | null }
export interface Chart { w: number; h: number; z: number; shape: Path2D[]; edges: Edge[]; at: V[]; marks: Mark[][] }
export interface Look {
  land: (Id | null)[];
  /** Houses that answer to a second crown, by the person wearing it. */
  crowns: { king: Id; houses: Id[] }[];
  /** Everybody else with land. `to` is whoever they answer to. */
  lords: { house: Id; rank: "duke" | "lord"; to: Id | null }[];
  holder: Id | null;
  house: Id | null;
  hover: Id | null;
  names: boolean;
  wash: Map<Id, { from: Id | null; x: number; y: number; k: number }>;
  /** Looking back, when nobody remembers where the trouble was. */
  past?: boolean;
  /** Only the land and the crown, on whatever it is drawn over. */
  bare?: boolean;
}

const hash = (a: number, b: number, c = 0) => { const x = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return x - Math.floor(x); };

export function survey(s: Realm, w: number, h: number): Chart {
  const pts: V[] = [];
  // Two regions must agree exactly on where their corner is.
  const snap = (p: V): V => { const q = pts.find((o) => Math.hypot(o[0] - p[0], o[1] - p[1]) < 0.05); if (q) return q; pts.push(p); return p; };
  const polys = s.regions.map((r) => r.poly.map(snap));
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const pad = Math.min(w, h) * 0.075, z = Math.min((w - pad * 2) / (x1 - x0), (h - pad * 2) / (y1 - y0));
  const to = (p: V): V => [w / 2 + (p[0] - (x0 + x1) / 2) * z, h / 2 + (p[1] - (y0 + y1) / 2) * z];
  const lines = new Map<string, V[]>();
  const line = (p: V, q: V, sea: boolean): V[] => {
    const i = pts.indexOf(p), j = pts.indexOf(q), flip = i > j, key = flip ? `${j},${i}` : `${i},${j}`;
    let l = lines.get(key);
    if (!l) {
      l = flip ? [q, p] : [p, q];
      for (let d = 0; d < 4; d++) {
        const n: V[] = [l[0]];
        for (let k = 1; k < l.length; k++) {
          const a = l[k - 1], b = l[k], v = (hash(a[0] + b[0], a[1] + b[1], d + s.seed % 97) - 0.5) * (sea ? 0.42 : 0.32);
          n.push([(a[0] + b[0]) / 2 - (b[1] - a[1]) * v, (a[1] + b[1]) / 2 + (b[0] - a[0]) * v], b);
        }
        l = n;
      }
      lines.set(key, l);
    }
    return flip ? [...l].reverse() : l;
  };
  const trace = (path: Path2D, l: V[], move: boolean) => {
    const t = l.map(to);
    if (move) path.moveTo(...t[0]); else path.lineTo(...t[0]);
    for (let k = 1; k < t.length - 1; k++) path.quadraticCurveTo(t[k][0], t[k][1], (t[k][0] + t[k + 1][0]) / 2, (t[k][1] + t[k + 1][1]) / 2);
    path.lineTo(...t[t.length - 1]);
  };
  const edges: Edge[] = [];
  const shape = polys.map((poly, i) => {
    const path = new Path2D();
    poly.forEach((p, k) => {
      const q = poly[(k + 1) % poly.length], b = s.regions[i].across[k];
      if (p === q) return;
      const l = line(p, q, b === null);
      trace(path, l, k === 0);
      if (b === null || b > i) { const e = new Path2D(); trace(e, l, true); edges.push({ path: e, a: i, b }); }
    });
    path.closePath();
    return path;
  });
  const inside = (poly: V[], x: number, y: number) => poly.reduce((v, p, k) => { const q = poly[(k + 1) % poly.length]; return (p[1] > y) !== (q[1] > y) && x < ((q[0] - p[0]) * (y - p[1])) / (q[1] - p[1]) + p[0] ? !v : v; }, false);
  const marks = s.regions.map((r, i) => {
    const out: Mark[] = [];
    for (let k = 0; k < 90 && out.length < 11; k++) {
      const a = hash(r.x, k, 1) * 6.283, d = 3.4 + hash(r.y, k, 2) * 9, x = r.x + Math.cos(a) * d, y = r.y + Math.sin(a) * d * 0.9;
      if (![[0, 0], [2, 0], [-2, 0], [0, 2], [0, -2]].every(([u, v]) => inside(polys[i], x + u, y + v))) continue;
      const [mx, my] = to([x, y]);
      if (out.every((o) => Math.hypot(o.x - mx, o.y - my) > 3.3 * z)) out.push({ x: mx, y: my, k: hash(x, y) });
    }
    return out.sort((a, b) => a.y - b.y);
  });
  return { w, h, z, shape, edges, at: s.regions.map((r) => to([r.x, r.y])), marks };
}

function mark(c: C, kind: Terrain, m: Mark, u: number) {
  const { x, y, k } = m, q = u * (0.85 + k * 0.4);
  c.beginPath();
  if (kind === "hill") { c.moveTo(x - q * 1.1, y + q * 0.6); c.lineTo(x - q * 0.1, y - q * 0.9); c.lineTo(x + q * 1.1, y + q * 0.6); c.moveTo(x - q * 0.1, y - q * 0.9); c.lineTo(x + q * 0.25, y + q * 0.35); }
  else if (kind === "forest") { c.moveTo(x, y + q); c.lineTo(x, y + q * 0.3); c.moveTo(x - q * 0.7, y + q * 0.35); c.lineTo(x, y - q); c.lineTo(x + q * 0.7, y + q * 0.35); c.closePath(); }
  else if (kind === "marsh") { for (const d of [-0.5, 0, 0.5]) { c.moveTo(x + d * q * 0.6, y + q * 0.3); c.lineTo(x + d * q * 1.3, y - q * (0.7 - Math.abs(d) * 0.6)); } c.moveTo(x - q, y + q * 0.55); c.lineTo(x + q, y + q * 0.55); }
  else if (kind === "moor") { c.moveTo(x - q, y + q * 0.2); c.quadraticCurveTo(x, y - q * 0.8, x + q, y + q * 0.2); }
  else if (kind === "plain") { for (const d of [-0.45, 0, 0.45]) { c.moveTo(x - q * 0.8, y + d * q); c.lineTo(x + q * 0.8, y + d * q - q * 0.25); } }
  else { c.moveTo(x - q, y); c.quadraticCurveTo(x - q * 0.5, y - q * 0.7, x, y); c.quadraticCurveTo(x + q * 0.5, y + q * 0.7, x + q, y); }
  c.stroke();
}

const shields = new Map<string, HTMLCanvasElement>();
function shield(c: C, s: Realm, id: Id, x: number, y: number, size: number) {
  const h = H(s, id), key = `${s.seed}|${id}|${h.name}`;
  let v = shields.get(key);
  if (!v) {
    if (shields.size > 80) shields.clear();
    v = document.createElement("canvas"); v.width = 86; v.height = 96;
    const g = v.getContext("2d")!, path = () => { g.beginPath(); g.moveTo(5, 4); g.lineTo(81, 4); g.lineTo(81, 50); g.lineTo(67, 74); g.lineTo(43, 90); g.lineTo(19, 74); g.lineTo(5, 50); g.closePath(); };
    g.save(); path(); g.clip(); g.translate(5, 4); drawArms(g, h, 76, 82); shine(g, 76, 86); g.restore();
    path(); g.lineWidth = 9; g.strokeStyle = CREAM; g.stroke(); g.lineWidth = 4.5; g.strokeStyle = INK; g.stroke();
    shields.set(key, v);
  }
  c.drawImage(v, x - size / 2, y - size * 0.56, size, size * 1.116);
}

const fill = (s: Realm, h: Id | null) => (h === null ? "#dcc7a4" : mix(HOUSE_COLOURS[H(s, h).color].main, CREAM, 0.14));
export const seat = (s: Realm, land: (Id | null)[], h: Id): Region | null =>
  s.regions.filter((r) => land[r.id] === h).sort((a, b) => Number(b.id === s.capital) - Number(a.id === s.capital) || Number(b.heart === h) - Number(a.heart === h) || a.since - b.since || b.wealth - a.wealth)[0] ?? null;

export function drawChart(c: C, s: Realm, m: Chart, o: Look) {
  const { w, h, z } = m, free = new Set(o.lords.filter((l) => l.to === null).map((l) => l.house)), sworn = (id: Id | null) => (id === null ? -2 : free.has(id) ? -10 - id : o.crowns.find((t) => t.houses.includes(id))?.king ?? -1);
  if (!o.bare) { c.fillStyle = CREAM; c.fillRect(0, 0, w, h); }
  c.lineJoin = c.lineCap = "round";
  // Water, engraved: the coast again and again, fainter as it goes.
  const coast = m.edges.filter((e) => e.b === null);
  if (o.bare) { c.lineWidth = z * 4.4; c.strokeStyle = "#34312c"; for (const e of coast) c.stroke(e.path); }
  else for (const [lw, col] of [[z * 4.6, "#e3cfae"], [z * 4.6 - 2, CREAM], [z * 2.7, "#cdb793"], [z * 2.7 - 2, CREAM]] as [number, string][]) { c.lineWidth = lw; c.strokeStyle = col; for (const e of coast) c.stroke(e.path); }
  s.regions.forEach((r, i) => {
    const own = o.land[i], wash = o.wash.get(i), dim = o.house !== null && own !== o.house;
    c.save();
    c.clip(m.shape[i]);
    c.fillStyle = fill(s, wash ? wash.from : own);
    c.fillRect(0, 0, w, h);
    if (wash) { c.fillStyle = fill(s, own); c.beginPath(); c.arc(wash.x, wash.y, wash.k * z * 34, 0, 7); c.fill(); }
    c.strokeStyle = own === null ? "rgba(20,19,15,.34)" : alpha(HOUSE_COLOURS[H(s, own).color].dark, 0.72);
    c.lineWidth = Math.max(1, z * 0.32);
    if (!o.bare) for (const q of m.marks[i]) mark(c, r.kind, q, z * 1.25);
    // Trouble shows as hatching, closer to black the closer it is to boiling over.
    if (own !== null && !o.past && r.unrest > 0.42) {
      c.strokeStyle = alpha(INK, Math.min(0.6, (r.unrest - 0.38) * 2.2));
      c.lineWidth = Math.max(1.1, z * 0.42);
      c.beginPath();
      for (let x = -h; x < w; x += z * 2.1) { c.moveTo(x, h); c.lineTo(x + h, 0); }
      c.stroke();
    }
    if (dim) { c.fillStyle = alpha(CREAM, 0.68); c.fillRect(0, 0, w, h); }
    if (o.hover === i) { c.fillStyle = "rgba(255,255,255,.2)"; c.fillRect(0, 0, w, h); }
    c.restore();
  });
  for (const e of m.edges) {
    if (e.b === null) continue;
    const a = o.land[e.a], b = o.land[e.b];
    if (a === b) { c.setLineDash([z * 0.5, z * 1.1]); c.lineWidth = Math.max(1, z * 0.3); c.strokeStyle = alpha(INK, 0.5); }
    else { c.setLineDash([]); c.lineWidth = Math.max(1.6, z * 0.55); c.strokeStyle = INK; }
    c.stroke(e.path);
  }
  c.setLineDash([]);
  // Where one crown's word stops and another's starts.
  if (o.crowns.length || free.size) for (const e of m.edges) {
    if (e.b === null || o.land[e.a] === null || o.land[e.b] === null || sworn(o.land[e.a]) === sworn(o.land[e.b])) continue;
    c.lineWidth = Math.max(4.5, z * 1.7); c.strokeStyle = INK; c.stroke(e.path);
    c.setLineDash([z * 1.6, z * 1.6]); c.lineCap = "butt"; c.lineWidth = Math.max(1.6, z * 0.6); c.strokeStyle = CREAM; c.stroke(e.path); c.setLineDash([]); c.lineCap = "round";
  }
  c.lineWidth = Math.max(2.2, z * 0.8);
  c.strokeStyle = INK;
  for (const e of coast) c.stroke(e.path);

  const size = Math.max(o.bare ? 15 : w < 220 ? 14 : 19, z * 5.6), wearing = new Map<Id, true>([...(o.holder !== null ? [P(s, o.holder).house] : []), ...o.crowns.map((t) => P(s, t.king).house)].map((x) => [x, true]));
  for (const id of new Set(o.land)) {
    if (id === null) continue;
    const r = seat(s, o.land, id);
    if (!r) continue;
    const [x, y0] = m.at[r.id], y = Math.max(y0, wearing.has(id) ? size * 1.15 : size * 0.6);
    const l = o.lords.find((q) => q.house === id && (o.names || q.to === null));
    c.globalAlpha = o.house !== null && o.house !== id ? 0.4 : 1;
    if (o.bare) { if (wearing.has(id)) { c.save(); c.translate(x, y + size * 0.3); drawCrown(c, size * 1.3, HOUSE_COLOURS[H(s, id).color].main); c.restore(); } continue; }
    shield(c, s, id, x, y + (wearing.has(id) ? size * 0.22 : 0), size);
    if (l && !wearing.has(id)) { c.save(); c.translate(x, y - size * 0.52); drawCoronet(c, size * 0.86, l.rank, HOUSE_COLOURS[H(s, id).color].main); c.restore(); }
    if (wearing.has(id)) { c.save(); c.translate(x, y - size * 0.34); drawCrown(c, size * 0.92, HOUSE_COLOURS[H(s, id).color].main); c.restore(); }
    c.globalAlpha = 1;
  }
  if (o.names) s.regions.forEach((r, i) => label(c, r.name, m.at[i][0], m.at[i][1] + size * (seat(s, o.land, o.land[i] ?? -1) === r ? 0.98 : 0.1), Math.min(13, z * 1.9), w));
}

export function label(c: C, text: string, x: number, y: number, size: number, w: number) {
  c.font = `700 ${size}px "Nunito", system-ui, sans-serif`;
  const t = c.measureText(text).width, bx = Math.max(3, Math.min(w - t - 11, x - t / 2 - 4));
  c.fillStyle = INK;
  c.fillRect(bx, y - size * 0.75, t + 8, size * 1.5);
  c.fillStyle = CREAM;
  c.textAlign = "left";
  c.textBaseline = "middle";
  c.fillText(text, bx + 4, y + size * 0.05);
}
