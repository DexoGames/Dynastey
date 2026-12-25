// The glass portraits under a light that moves: point at them, or leave them and it drifts like the sun.
import { createRealm } from "../../src/sim/sim";
import { freshGenes, mixGenes } from "../../src/sim/realm";
import { HOUSE_COLOURS, INK } from "../../src/stage/palette";
import { drawFourth, GLASS2, GLASS4, GLASS5, GLASS6, LIGHT, type Pen } from "./fourth";
import { card, type Expr, type Face, type Rest } from "./people";

const s = createRealm(5), rests: Rest[] = ["warm", "stern", "smirk", "wistful", "haughty", "wary", "plain"], ma = freshGenes(s), pa = freshGenes(s), kin = HOUSE_COLOURS[1];
const who = (i: number, o: Partial<Face>): Face => ({ genes: freshGenes(s), sex: i % 2 ? "f" : "m", age: 30, colour: HOUSE_COLOURS[(i * 3) % 11], pattern: i % 6, expr: "calm", dress: "noble", scar: false, seed: i * 13 + 1, rest: rests[i % 7], ...o });
const cast = [who(0, { genes: pa, age: 45, colour: kin }), who(1, { genes: ma, age: 38 }), who(2, { genes: mixGenes(s, ma, pa), age: 19, colour: kin }), who(3, { genes: mixGenes(s, ma, pa), age: 8, colour: kin }), who(4, { age: 34, dress: "royal" }), who(5, { age: 26 }), who(6, { age: 52, scar: true }), who(7, { age: 74 })];
const moods: Expr[] = ["calm", "glad", "angry", "sly", "grief", "fear", "love", "ill", "dead"], shown = [4, 1, 0, 5, 6, 7];
const now = new Map(shown.map((i) => [i, 0]));

interface Tile { c: HTMLCanvasElement; pen: Pen; who: number; seen: boolean; at: string }
const tiles: Tile[] = [], root = document.getElementById("rows")!;
const watch = new IntersectionObserver((es) => es.forEach((e) => { tiles.find((t) => t.c === e.target)!.seen = e.isIntersecting; }), { rootMargin: "80px" });
for (const pen of [GLASS4[1], ...GLASS6, GLASS2[3], ...GLASS5]) {
  const row = document.createElement("section"), h = document.createElement("h2"), line = document.createElement("div");
  const [code, name] = pen.name.split(/  /), tag = document.createElement("b"); tag.textContent = code; h.append(tag, name); row.append(h, line); root.append(row);
  for (const i of shown) {
    const b = document.createElement("button"), c = document.createElement("canvas");
    b.ariaLabel = "Change their mood"; b.append(c); line.append(b);
    b.onclick = () => now.set(i, (now.get(i)! + 1) % moods.length);
    tiles.push({ c, pen, who: i, seen: false, at: "" }); watch.observe(c);
  }
}

const sun = { x: innerWidth * 0.2, y: innerHeight * 0.15 }, aim = { ...sun }, still = matchMedia("(prefers-reduced-motion: reduce)").matches;
let touched = -1e9;
addEventListener("pointermove", (e) => { aim.x = e.clientX; aim.y = e.clientY; touched = performance.now(); });
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
function paint(t: Tile): boolean {
  const r = t.c.getBoundingClientRect(), d = Math.min(1.5, devicePixelRatio), px = Math.round(r.width * d); if (!px) return false;
  // One light for the whole page, so everybody is lit from where it really is. It never drops below them.
  const li = t.pen.glass?.light, lx = li?.day ? clamp((sun.x / innerWidth) * 2 - 1, -1, 1) : clamp((sun.x - r.left - r.width / 2) / (innerWidth * 0.42), -1, 1), ly = -0.95 + 0.6 * clamp((sun.y - r.top) / innerHeight + 0.2, 0, 1);
  const alive = !still && !!(li?.panes || li?.candle || li?.moon || li?.ripple), lit = !!li, at = `${px} ${now.get(t.who)} ${lit ? `${Math.round(lx * 70)} ${Math.round(ly * 70)}` : ""} ${alive ? Math.floor(LIGHT.t * 20) : ""}`;
  if (at === t.at) return false;
  t.at = at; if (t.c.width !== px) t.c.width = t.c.height = px;
  LIGHT.x = lx; LIGHT.y = ly;
  const x = t.c.getContext("2d")!, f = { ...cast[t.who], expr: moods[now.get(t.who)!] }, k = px / 108;
  x.setTransform(k, 0, 0, k, 0, 0); x.clearRect(0, 0, 108, 108);
  x.fillStyle = INK; card(x, f.sex, 6, 6, 100); x.fill();
  x.save(); x.translate(2, 2); drawFourth(x, f, t.pen); x.restore();
  x.lineWidth = 2.6; x.strokeStyle = INK; card(x, f.sex, 2, 2, 100); x.stroke();
  return true;
}
let from = 0, last = 0, most = 4;
function tick(ms: number) {
  if (ms - touched > 2500 && !still) { aim.x = innerWidth * (0.5 + 0.48 * Math.sin(ms / 2600)); aim.y = innerHeight * (0.3 + 0.25 * Math.cos(ms / 3700)); }
  LIGHT.t = still ? 1 : ms / 1000;
  sun.x += (aim.x - sun.x) * 0.12; sun.y += (aim.y - sun.y) * 0.12;
  // As many as fit in a frame, taking turns: fewer when frames come late, more when they come on time.
  if (ms - last < 500) most = clamp(most + (ms - last > 42 ? -(ms - last) / 40 : 0.1), 1.5, 16); last = ms;
  const t0 = performance.now(); let n = 0, done = 0;
  for (; n < tiles.length && performance.now() - t0 < 8 && done < most; n++) { const t = tiles[(from + n) % tiles.length]; if (t.seen && paint(t)) done++; }
  from = (from + n) % tiles.length;
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);
