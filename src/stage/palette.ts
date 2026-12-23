// One place for every colour the stage and the chrome share.
export const INK = "#14130f";
export const CREAM = "#ece6db";
export const GOLD = "#e8b923";
export const GOLD_DARK = "#a87a10";
export const BLOOD = "#c4182b";
export const LOVE = "#ff5c8a";
export const POISON = "#7fb12f";

export interface HouseColour { main: string; dark: string; light: string }
const c = (main: string, dark: string, light: string): HouseColour => ({ main, dark, light });
/** Order matters: neighbours in this list are easy to tell apart. */
export const HOUSE_COLOURS: HouseColour[] = [
  c("#d6333f", "#8e1824", "#f27a6f"), // crimson
  c("#2c6fd1", "#173f86", "#79aef2"), // royal blue
  c("#2f8f57", "#185534", "#77c791"), // forest
  c("#8547c9", "#4f2285", "#bd8df0"), // violet
  c("#ee7424", "#a34508", "#ffb072"), // orange
  c("#159c98", "#0a5c5e", "#6cd3cb"), // teal
  c("#d4478f", "#8a2058", "#f594c1"), // rose
  c("#7d8f1f", "#4a560c", "#b9ca5b"), // moss
  c("#8a5636", "#523019", "#c18e6a"), // walnut
  c("#34437f", "#1a2450", "#7c8bcb"), // midnight
  c("#5d6b75", "#363f47", "#a0adb6"), // slate
];

export const hex = (h: string) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)] as const;
export function mix(a: string, b: string, t: number): string {
  const [x, y] = [hex(a), hex(b)];
  const k = Math.max(0, Math.min(1, t));
  return "#" + x.map((v, i) => Math.round(v + (y[i] - v) * k).toString(16).padStart(2, "0")).join("");
}
export const alpha = (h: string, a: number) => {
  const [r, g, b] = hex(h);
  return `rgba(${r},${g},${b},${a})`;
};
