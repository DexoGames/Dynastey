// Solid 24x24 glyphs, cut like linocuts. Shared by the canvas (Path2D) and the
// React chrome (<path d>), so a dagger is the same dagger everywhere.
export const ICONS = {
  crown: "M3.600 18.500L2.500 9.600a2.200 2.200 0 1 1 2.200-.3C6 11.600 7.900 11.700 8.900 10.400L10.900 6.300a2.500 2.500 0 1 1 2.200 0L15.100 10.400c1 1.300 2.900 1.200 4.200-1.100a2.200 2.200 0 1 1 2.200.3L20.400 18.500zM3 20.300h18V23H3z",
  dagger: "M12 1l2.6 4v9H9.4V5zM5 14h14v2.6H5zM10.4 17h3.2v4.4h-3.2zM9.4 21h5.2v2.4H9.4z",
  goblet: "M4 2h16c0 7-2.6 10.6-6.4 11.4V19H18v3H6v-3h4.4v-5.6C6.600 12.600 4 9 4 2zM6.500 4.500c.2 1.500.5 2.700.9 3.700h9.200c.4-1 .7-2.200.9-3.700z",
  axe: "M10.700 1h2.600v3.500C15.500 4 18 2.800 19.500 1c3 4.500 3 10.500 0 15-1.500-1.800-4-3-6.200-3.500V23h-2.600V12.500C8.500 13 6 14.200 4.500 16c-3-4.500-3-10.500 0-15C6 2.800 8.500 4 10.700 4.500z",
  swords: "M2 2l4.500.800L14 11l-3 3L2.800 6.500zM22 2l-4.500.8L4.600 16.400 3 15l-1.500 1.500 2.300 2.300L1.500 21 3 22.500l2.200-2.300 2.300 2.300L9 21l-1.500-1.500L21.200 6.500zM13.600 15.800l3 3L15 20.500 16.500 22l2.300-2.300L21 22l1.500-1.500-2.200-2.200 2.200-2.300L21 14.500 19.400 16l-3-3z",
  skull: "M12 1.500C6.500 1.500 3 5.200 3 10c0 3 1.300 5.200 3.500 6.500V20H9v-2h1.500v2h3v-2H15v2h2.500v-3.500C19.700 15.200 21 13 21 10c0-4.800-3.500-8.500-9-8.500zM8 9a2.300 2.300 0 110 4.600A2.300 2.300 0 018 9zm8 0a2.300 2.300 0 110 4.600A2.300 2.300 0 0116 9zm-4 4.500l1.400 2.700h-2.800zM6.500 21h11v2h-11z",
  candle: "M12 1c2.600 3 3.200 4.300 3.200 5.600A3.200 3.200 0 0112 10a3.200 3.200 0 01-3.200-3.400C8.800 5.300 9.400 4 12 1zM8.500 11h7v8h-7zM5 19.500h14V23H5z",
  heart: "M12 22L2.500 12C-1 7.500 2 2 6.500 2 9 2 11 3.500 12 5.500 13 3.500 15 2 17.500 2 22 2 25 7.500 21.500 12z",
  broken: "M10.500 20.500L2.500 12C-1 7.500 2 2 6.500 2 8.300 2 9.800 2.700 10.900 3.900L8.500 8l3.500 3-2.500 4zM13 21l-1.200-5 2.700-5-3.500-3.200 2-4C14.200 2.700 15.800 2 17.500 2 22 2 25 7.500 21.500 12z",
  ring: "M9 1h6l2.500 3L12 9 6.500 4zM12 8.500A7.200 7.200 0 1112 23a7.200 7.200 0 010-14.500zm0 3a4.200 4.200 0 100 8.500 4.200 4.200 0 000-8.500z",
  cradle: "M3 5c4 0 6 2 6.500 5H21c0 4-2 7-5 8.200 1.500.4 3.200.2 4.500-.6L22 20c-5.500 3.500-14.500 3.500-20 0l1.500-2.400c1.300.8 3 1 4.500.6C5 17 3 14 3 10z",
  tower: "M4 2h3.500v3h3V2h3v3h3V2H20v7l-2 2v12h-4v-5h-4v5H6V11L4 9z",
  bars: "M3 2h18v3H3zM3 19h18v3H3zM5 5h2.500v14H5zM10.700 5h2.600v14h-2.600zM16.500 5H19v14h-2.500z",
  boat: "M11 1.500h2.500V4L21 13h-7.500v2H22c-.8 3.600-3 6-6 7H8c-3-1-5.200-3.400-6-7h9v-2H4z",
  cross: "M9.800 1h4.400v6H20v4.200h-5.800V23H9.800V11.200H4V7h5.800z",
  scroll: "M5 2h14v3h-2v14h3v3H5a3 3 0 01-3-3v-1h4V5H3V4a2 2 0 012-2zm4 5v2h5V7zm0 4v2h5v-2z",
  eye: "M12 4.500c5 0 8.700 3.300 11 7.500-2.300 4.200-6 7.500-11 7.500S3.300 16.200 1 12c2.300-4.200 6-7.500 11-7.500zm0 3a4.500 4.500 0 100 9 4.500 4.500 0 000-9zm0 2.500a2 2 0 110 4 2 2 0 010-4z",
  mask: "M2 3c6 2.500 14 2.500 20 0 .5 9-3 16-10 19C5 19 1.500 12 2 3zm3.500 6.500c.8 2.200 3 3 5 2.200-.6-1.800-2.600-2.800-5-2.200zm13 0c-2.400-.6-4.400.4-5 2.200 2 .8 4.200 0 5-2.200zM8 16c2.500 1.600 5.500 1.600 8 0-2-.8-6-.8-8 0z",
  letter: "M2 4h20v16H2zm2.500 3L12 12.500 19.500 7l-1-1.200L12 10 5.500 5.800z",
  shout: "M2 3h20v13h-9l-6 6v-6H2zm9 2.500v5.500h2.500V5.500zm0 6.800v2.200h2.500v-2.200z",
  hands: "M1 7l5-2 6 2.500L18 5l5 2v8l-3 1-6 5.500-3-1.500-3-1-4-4-3-1zm6 1.500V14l4.500 4 1.200-.6L10 14.500l1.500-1.600 3.500 3.300 2.500-2.200-5-4-2.500 1.500L8.500 10l2-1z",
  shield: "M12 1l10 3v8c0 5.500-4 9.500-10 11.500C6 21.500 2 17.500 2 12V4z",
  flag: "M4 1h3v1.500C11 .5 14 4.500 21 2l-2.500 5.500L21 13c-7 2.500-10-1.500-14 .5V23H4z",
  arrow: "M14 2h8v8l-2.700-2.700L10 16.600l1.200 3.400L7 23l-1.500-4.500L1 17l3-4.200 3.400 1.200L16.700 4.700z",
  lance: "M22 1l1 1L13 14l3.500 1-3 3.500-3.500-.5L3 23l-2-2 6-6.800-.5-3.700L10 7.500l1 3.500z",
  pie: "M12 4c5 0 9 2.500 10.500 6.500l-2 1.500 1.500 2-3 1-1.500 5h-11L5 15l-3-1 1.500-2-2-1.500C3 6.500 7 4 12 4zM8 7.500l1 3h1.500l-1-3zm5 0l-.5 3H14l.5-3zM11 1h2v2.500h-2z",
  goose: "M6 1c3 0 4.500 2 4.500 4.500 0 3-1.500 4-1.500 6 4-2 9-1 14-3-.5 6-4 11-10 11v2h2.500V23H8v-1.500h2.500v-2.200C5.500 18.500 4 15 5 11c.5-2 1-3 1-4.500L1 6.500 3.500 3C4 1.800 5 1 6 1z",
  wave: "M1 8c3-4 6-4 8-1 2 2.500 4 2.500 6 0 2-3 5-3 8 1l-2 2.500c-2-2-3-2-4.500 0-3 3.500-6.500 3.500-9.500 0-1.500-2-2.500-2-4 0zM1 16c3-4 6-4 8-1 2 2.500 4 2.500 6 0 2-3 5-3 8 1l-2 2.500c-2-2-3-2-4.500 0-3 3.500-6.500 3.500-9.500 0-1.500-2-2.500-2-4 0z",
  question: "M6 8.500C6 4 8.500 1.500 12.200 1.500 16 1.500 18.500 4 18.500 7.200c0 4.300-4.500 5-4.500 8.800h-4c0-5.300 4.200-5.800 4.200-8.500 0-1.300-.8-2.200-2-2.200S10 6.300 10 8.500zM9.800 18.500h4.400v4H9.800z",
  fall: "M9 1h6v11h5l-8 9.500L4 12h5zM3 21.500h18V24H3z",
  bath: "M5 2h4v2.500H7.500V12H23v3c0 3-2 5-4.500 5.500l1 2.500h-3l-.7-2.200H8.200L7.500 23h-3l1-2.500C3 20 1 18 1 15v-3h4z",
  horn: "M22 3v13c-2-1.500-4-2.500-7-2.700V17a4 4 0 01-8 .5V13H2V6h8c5 0 9-1 12-3zM9.500 13.200v4a1.500 1.500 0 003 0v-4z",
  coin: "M12 2a10 10 0 110 20 10 10 0 010-20zm0 3.500L8 9v6l4 3.500 4-3.500V9z",
  ghost: "M12 1c5 0 8 3.500 8 9v13l-3-2.500L14.500 23 12 20.500 9.500 23 7 20.500 4 23V10c0-5.500 3-9 8-9zM8.500 8a2 2.500 0 100 5 2 2.500 0 000-5zm7 0a2 2.500 0 100 5 2 2.500 0 000-5z",
  spiral: "M12 2a10 10 0 11-10 10h3a7 7 0 107-7c-3 0-5.500 2.500-5.500 5.500S9 16 12 16s4.500-2 4.500-4-1.500-3.500-3.500-3.500S10 10 10 11.500s1 2 2 2v2.500c-2.500 0-4.500-2-4.500-4.500S9.500 6 12.500 6 19 8.500 19 12s-3 7-7 7-9.500-3-9.500-8",
  leaf: "M21 2c1 9-1 16-9 17-2 .3-4 0-5.500-.8L4 22l-2-1.500 3-4C2 9 8 3 21 2zM8 15c3-1 6-4 8-8-4 2-7 5-8 8z",
  thread: "M4 2h12v3h-2v3h2v2h-2v3h2v2h-2v3h2v3H4v-3h2V5H4zm14 11c3 0 4.500 1.500 4.500 4S21 22 18 22v-2c1.700 0 2.500-1 2.500-3S19.700 15 18 15z",
  sun: "M12 7a5 5 0 110 10 5 5 0 010-10zM10.700 1h2.600v4h-2.600zM10.700 19h2.600v4h-2.600zM1 10.700h4v2.600H1zM19 10.700h4v2.600h-4zM3.300 5.100l1.800-1.800L8 6.200 6.200 8zM16 17.800l1.800-1.800 2.900 2.900-1.800 1.800zM3.300 18.900L6.200 16 8 17.800l-2.900 2.900zM16 6.200l2.900-2.900 1.800 1.800L17.800 8z",
  // A crossbar and what hangs from it.
  strings: "M10.300 1h3.400v3.300H22v3.400h-1.800V15h-2.400V7.700h-4.600V11h-2.400V7.700H6.200V15H3.800V7.700H2V4.300h8.300zM12 11.500a3.200 3.200 0 1 1 0 6.400 3.200 3.200 0 0 1 0-6.400zM3 15.500h4v3.500H3zM17 15.500h4v3.500h-4zM9.800 18.700h4.400l1.600 4.300H8.200z",
  quill: "M22 1C12.500 1.500 7 6.500 5.600 14.200L2 21.500l1.700 1.200 3.200-5C15 17 20.500 11 22 1zM17.500 5.300L8.200 14.900l-1-.2C8.800 9.900 12.500 6.800 17.500 5.300zM11 20.500h11V23H9.500z",
  // Three on a shelf, and one that has slumped against them.
  books: "M2 3h4v16H2zM7 1h4.500v18H7zM12.500 5h3.500v14h-3.500zM16.600 6.300l3-.8L23 18.100l-3 .8zM1 20.500h22V23H1z",
  // A screen of its own.
  lone: "M3 4h18v12H3zM5.500 6.500v7h13v-7zM1 17.500h22V20H1z",
  star: "M12 1l3.200 7.100 7.800.8-5.800 5.200L18.800 22 12 17.900 5.200 22l1.600-7.900L1 8.900l7.800-.8z",
  bin: "M9 1h6v2h6v3H3V3h6zM4.500 7.500h15L18 23H6z",
  raven: "M23 6.600l-3.500-.7C18.700 4.300 17.100 3.600 15.500 4.200c-1.300.5-2 1.600-2.200 3L1 4.200c.8 1.700 2 2.800 3.500 3.400l-2.400.1c1.300 1.600 3 2.500 4.900 2.700l-1.900.6c1.500 1.300 3.200 1.700 5 1.500L2 21l6-1.800L9.500 21l1.800-3.200C15.600 17.500 19 14 19.200 9.200zM16.300 6a.9.9 0 110 1.800.9.9 0 010-1.800z",
} as const;
export type IconName = keyof typeof ICONS;

import type { DeathHow, EventType } from "../sim/types";

export const DEATH_ICON: Record<DeathHow, IconName> = {
  age: "candle", illness: "candle", plague: "skull", childbirth: "cradle", poison: "goblet", dagger: "dagger", fall: "fall", hunt: "arrow",
  axe: "axe", battle: "swords", duel: "swords", tourney: "lance", pie: "pie", drown: "wave", vanished: "question", goose: "goose", bath: "bath",
};
export const EVENT_ICON: Record<EventType, IconName> = {
  founding: "crown", birth: "cradle", lovechild: "cradle", death: "candle", wedding: "ring", courtship: "heart", rival: "heart", duel: "swords",
  elope: "ring", jilt: "broken", affair: "mask", exposed: "eye", annul: "broken", insult: "shout", friends: "hands", plot: "dagger",
  foiled: "letter", murder: "dagger", survived: "dagger", wrongcup: "goblet", whisper: "letter", blackmail: "coin", reveal: "horn",
  disinherit: "scroll", law: "scroll", cloister: "cross", exile: "boat", return: "boat", rebel: "flag", war: "swords", battle: "swords",
  betray: "mask", warend: "flag", coronation: "crown", regency: "hands", usurp: "crown", cadet: "shield", newhouse: "shield", extinct: "shield",
  tourney: "lance", plague: "skull", prophecy: "eye", fulfilled: "eye", unfulfilled: "eye", pretender: "question", legitimise: "scroll",
  madness: "spiral", abdicate: "crown", jail: "bars", escape: "tower", execute: "axe", pardon: "hands", confess: "shout", haunt: "ghost",
  quiet: "leaf", illness: "candle", recover: "sun", maimed: "swords", saga: "thread", pact: "hands",
  unite: "shield", inherit: "scroll", squabble: "shout", favoured: "sun", claim: "crown", backing: "flag", challenge: "crown", deposed: "crown", accord: "scroll",
  betrothal: "ring", oath: "hands", oathbreak: "broken", loan: "coin", repaid: "coin", default: "coin", reward: "coin", slighted: "shout", favourite: "sun",
  ward: "tower", homecoming: "boat", rumour: "letter", parley: "goblet", ambush: "dagger", changed: "mask", grown: "sun", hint: "eye", owned: "hands",
  duke: "shield", unbound: "broken", feud: "swords", peace: "leaf",
  raid: "swords", seize: "flag", revolt: "flag", grant: "scroll", decree: "scroll", secede: "crown", kneel: "hands", defect: "flag",
  raven: "raven", coin: "coin", found: "letter",
  sway: "strings", puppet: "strings", outdone: "strings", flatter: "sun", isolate: "mask", defy: "broken", reckon: "scroll", forge: "quill", fooled: "quill", longing: "heart", jealous: "goblet", choose: "heart",
  aim: "eye", ally: "hands", confront: "shout", amends: "hands", mend: "leaf", renounce: "leaf", inquire: "question", suspect: "question", takeup: "flag", sated: "candle",
};

export const iconOf = (e: { how?: DeathHow; type: EventType }): IconName => (e.how ? DEATH_ICON[e.how] : EVENT_ICON[e.type]);

const cache = new Map<string, Path2D>();
export function iconPath(n: IconName): Path2D {
  let p = cache.get(n);
  if (!p) cache.set(n, (p = new Path2D(ICONS[n])));
  return p;
}
