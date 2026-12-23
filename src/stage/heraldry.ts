import type { Arms, House } from "../sim/types";
import { CREAM, HOUSE_COLOURS, mix } from "./palette";
import { drawField, drawSigil } from "./sigils";

type C = CanvasRenderingContext2D;
/** A coat of arms in a w by h box. Joined houses are quartered, the way real ones are. */
export function drawArms(c: C, house: House, w: number, h: number, grey = 0) {
  const cell = (a: Arms, x: number, y: number, cw: number, ch: number, z: number) => {
    const col = HOUSE_COLOURS[a.color], main = mix(col.main, "#8d867a", grey), dark = mix(col.dark, "#5c574e", grey);
    c.save();
    c.beginPath(); c.rect(x, y, cw, ch); c.clip();
    c.fillStyle = main; c.fillRect(x, y, cw, ch);
    c.save(); c.translate(x, y); c.scale(cw / 100, ch / 100); drawField(c, a.pattern, mix(main, dark, 0.45)); c.restore();
    c.translate(x + (cw - z) / 2, y + (ch - z) / 2); c.scale(z / 100, z / 100); drawSigil(c, a.sigil, CREAM, dark);
    c.restore();
  };
  if (!house.arms.length) return cell(house, 0, 0, w, h, Math.min(w, h) * 0.76);
  const [b, d] = [house.arms[0], house.arms[1] ?? house.arms[0]], z = Math.min(w, h) * 0.42;
  cell(house, 0, 0, w / 2, h / 2, z); cell(b, w / 2, 0, w / 2, h / 2, z);
  cell(d, 0, h / 2, w / 2, h / 2, z); cell(house, w / 2, h / 2, w / 2, h / 2, z);
}
