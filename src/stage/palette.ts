// One place for every colour the stage and the chrome share.
export const INK = "#1d110b";
export const CREAM = "#f4e3c8";
export const GOLD = "#f0b53a";
export const GOLD_DARK = "#a8690c";
export const BLOOD = "#c4182b";
export const LOVE = "#ff5c8a";
export const POISON = "#7fb12f";

export interface HouseColour { main: string; dark: string; light: string }
const c = (main: string, dark: string, light: string): HouseColour => ({ main, dark, light });
/** Saved realms hold these by number, so only ever add to the end. Which look alike is in sim/shields.ts. */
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
  c("#3f9dd6", "#1c5f8c", "#93cff2"), // sky
  c("#7a1c3c", "#470c20", "#bd5b7b"), // wine
  c("#bd8a0c", "#785503", "#e6bf55"), // mustard
  c("#5f2a6b", "#37143f", "#a46fb1"), // plum
  c("#62a62a", "#386413", "#a6d873"), // grass
  c("#17594b", "#0a332a", "#63a794"), // bottle
  c("#9483d2", "#594a93", "#c7bcf0"), // lavender
  c("#e27d93", "#9c435a", "#f8b9c6"), // blush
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
