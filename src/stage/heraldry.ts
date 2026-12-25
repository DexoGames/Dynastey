import type { Arms, House } from "../sim/types";
import { CREAM, HOUSE_COLOURS, mix } from "./palette";
import { drawField, drawSigil } from "./sigils";

type C = CanvasRenderingContext2D;
/** The outline of a shield, centred on the origin. */
export function shieldPath(c: C, dx = 0, dy = 0) {
  c.beginPath(); c.moveTo(-38 + dx, -42 + dy); c.lineTo(38 + dx, -42 + dy); c.lineTo(38 + dx, 4 + dy); c.lineTo(24 + dx, 28 + dy); c.lineTo(dx, 44 + dy); c.lineTo(-24 + dx, 28 + dy); c.lineTo(-38 + dx, 4 + dy); c.closePath();
}

/** The sun on a shield: brightest up in the middle, darker toward the lead, as it is on the portraits. Banners are cloth and go without. */
export function shine(c: C, w: number, h: number) {
  const l = c.createRadialGradient(w * 0.42, h * 0.3, 0, w * 0.42, h * 0.3, h * 0.85);
  l.addColorStop(0, "rgba(255,248,214,.42)"); l.addColorStop(0.45, "rgba(255,248,214,.08)"); l.addColorStop(0.6, "rgba(22,8,44,0)"); l.addColorStop(1, "rgba(22,8,44,.42)");
  c.fillStyle = l; c.fillRect(0, 0, w, h);
}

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
