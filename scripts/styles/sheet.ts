// A sheet of ways to draw the same people: npm run dev, then /styles.html
import { createRealm } from "../../src/sim/sim";
import { freshGenes, mixGenes } from "../../src/sim/realm";
import { card, drawFace } from "./original";
import { HOUSE_COLOURS, INK, CREAM } from "../../src/stage/palette";
import { drawProfile, drawShapes } from "./others";
import { drawLook, drawPieces, drawSide, LOOKS, MIDDLE } from "./second";
import { drawFourth, GLASS, GLASS2, GLASS3, GLASS4, GLASS5, GLASS6, LIGHT, PAPERS, PAPERS2, PENS } from "./fourth";
import { drawPerson, STYLES, type Expr, type Face, type Rest } from "./people";

type Frame = "ink" | "own" | "none";
const ALL: { name: string; frame: Frame; draw: (x: CanvasRenderingContext2D, f: Face) => void }[] = [
  { name: "Now", frame: "ink", draw: (x, f) => drawFace(x, f, true) },
  ...STYLES.map((q) => ({ name: q.name, frame: q.frame, draw: (x: CanvasRenderingContext2D, f: Face) => drawPerson(x, f, q) })),
  { name: "Shapes", frame: "none", draw: drawShapes },
  { name: "Side on", frame: "own", draw: drawProfile },
];
const third = new URLSearchParams(location.search).has("3"), second = third || new URLSearchParams(location.search).has("2");
if (second) ALL.splice(1, ALL.length - 1, ...(third ? MIDDLE : LOOKS).map((q) => ({ name: q.name, frame: q.frame, draw: (x: CanvasRenderingContext2D, f: Face) => drawLook(x, f, q) })), { name: "Shapes", frame: "none" as const, draw: (x: CanvasRenderingContext2D, f: Face) => drawPieces(x, f, third) }, { name: "Side on", frame: "ink" as const, draw: (x: CanvasRenderingContext2D, f: Face) => drawSide(x, f, third) });
if (second && !third) ALL.shift();
const fourth = new URLSearchParams(location.search).has("4");
if (fourth) ALL.splice(1, ALL.length - 1, ...PENS.map((q) => ({ name: q.name, frame: q.frame, draw: (x: CanvasRenderingContext2D, f: Face) => drawFourth(x, f, q) })));
const fifth = new URLSearchParams(location.search).has("5"), pens = (qs: typeof PENS) => qs.map((q) => ({ name: q.name, frame: q.frame, draw: (x: CanvasRenderingContext2D, f: Face) => drawFourth(x, f, q) }));
if (fifth) ALL.splice(0, ALL.length, ...pens([{ ...PENS[6], name: "7d  Chiselled, as before" }, { ...PENS[1], name: "2d  Paper cut, as before" }, ...PAPERS, ...GLASS]));
const sixth = new URLSearchParams(location.search).get("6"), kept = (q: (typeof PENS)[number]) => ({ ...q, name: q.name + ", as before" });
if (sixth) ALL.splice(0, ALL.length, ...pens(sixth === "paper" ? [kept(PAPERS[0]), kept(PAPERS[2]), ...PAPERS2] : [kept(GLASS[6]), kept(GLASS[0]), ...GLASS2]));
const seventh = new URLSearchParams(location.search).get("7");
if (seventh) ALL.splice(0, ALL.length, ...pens(seventh === "bars" ? [kept(GLASS[6]), kept(GLASS2[2]), ...GLASS3] : [kept(GLASS[0]), kept(GLASS2[3]), ...GLASS4]));
const eighth = new URLSearchParams(location.search).get("8");
if (eighth) ALL.splice(0, ALL.length, ...pens(eighth === "sun" ? [kept(GLASS2[3]), ...GLASS5] : [kept(GLASS4[1]), ...GLASS6]));
const only = +(new URLSearchParams(location.search).get("s") ?? -1);
const s = createRealm(5), rests: Rest[] = ["warm", "stern", "smirk", "wistful", "haughty", "wary", "plain"];
const ma = freshGenes(s), pa = freshGenes(s);
const who = (i: number, o: Partial<Face>): Face => ({ genes: freshGenes(s), sex: i % 2 ? "f" : "m", age: 30, colour: HOUSE_COLOURS[(i * 3) % 11], pattern: i % 6, expr: "calm", dress: "noble", scar: false, seed: i * 13 + 1, rest: rests[i % 7], ...o });
// The same people every time: a father, a mother and two of their children, then some others.
const kin = HOUSE_COLOURS[1];
const cast = [who(0, { genes: pa, age: 45, colour: kin }), who(1, { genes: ma, age: 38 }), who(2, { genes: mixGenes(s, ma, pa), age: 19, colour: kin }), who(3, { genes: mixGenes(s, ma, pa), age: 8, colour: kin }), who(4, { age: 34, dress: "royal" }), who(5, { age: 26 }), who(6, { age: 52, scar: true }), who(7, { age: 74 })];
const faces: Expr[] = ["glad", "angry", "sly", "grief", "fear", "love", "ill", "dead"];
const Z = 118, G = 12, rows = only < 0 ? [...ALL.keys()] : [only], H = Z * 2 + G * 2 + 62;
const c = document.getElementById("c") as HTMLCanvasElement, W = 8 * (Z + G) + 28, d = 2;
c.width = W * d; c.height = (H * rows.length + 8) * d; c.style.width = W + "px";
const x = c.getContext("2d")!;
x.scale(d, d); x.fillStyle = CREAM; x.fillRect(0, 0, W, c.height);
const frame = (px: number, py: number, z: number, f: Face, k: number) => {
  const { frame, draw } = ALL[k], edge = frame === "ink" ? INK : f.colour.dark;
  if (frame === "none") { x.save(); x.shadowColor = "rgba(30,20,20,.35)"; x.shadowBlur = z / 7; x.shadowOffsetY = z / 14; x.fillStyle = f.colour.main; card(x, f.sex, px, py, z); x.fill(); x.restore(); }
  else { x.fillStyle = edge; card(x, f.sex, px + 5, py + 5, z); x.fill(); }
  // The hour goes by along the row.
  LIGHT.x = /dawn|G21/.test(ALL[k].name) ? -1 + ((px - 16) / (Z + G)) * (2 / 7) : -0.62; LIGHT.t = px * 0.013 + py * 0.007;
  if (z < 60) LIGHT.x = /dawn|G21/.test(ALL[k].name) ? -1 + (px - W + 230) / 88 : -0.62;
  x.save(); x.translate(px, py); x.scale(z / 100, z / 100); draw(x, f); x.restore();
  if (frame !== "none") { x.lineWidth = 3; x.strokeStyle = edge; card(x, f.sex, px, py, z); x.stroke(); }
};
rows.forEach((k, r) => {
  const y = r * H + 44;
  x.fillStyle = INK; x.font = "700 24px Georgia"; x.fillText(fifth || sixth || seventh || eighth ? ALL[k].name : fourth ? (k ? `${k}d  ${ALL[k].name}` : "Now") : third ? (k ? `${k}c  ${ALL[k].name}` : "Now") : second ? `${k + 1}b  ${ALL[k].name}` : k ? `${k}  ${ALL[k].name}` : "Now", 16, y - 14);
  // As small as they are on the tree.
  cast.slice(0, 5).forEach((f, i) => frame(W - 230 + i * 44, y - 38, 30, f, k));
  cast.forEach((f, i) => frame(16 + i * (Z + G), y, Z, f, k));
  faces.forEach((e, i) => frame(16 + i * (Z + G), y + Z + G, Z, { ...cast[i % 2 ? 1 : 4], expr: e }, k));
});
document.title = "done";
