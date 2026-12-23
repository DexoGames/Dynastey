import { pick, rnd } from "./rng";
import type { Realm, Sex } from "./types";

// Each house draws from one tongue, so a name alone hints at a bloodline.
const TONGUES: Record<Sex, string[]>[] = [
  {
    m: ["Aldric", "Osric", "Wulfric", "Edmund", "Godwin", "Leofric", "Cuthbert", "Dunstan", "Oswin", "Harold", "Egbert", "Wystan"],
    f: ["Edith", "Mildred", "Elfwyn", "Godiva", "Hilda", "Rowena", "Audrey", "Elfrida", "Maud", "Winnow", "Edda", "Goda"],
  },
  {
    m: ["Geoffroi", "Hugo", "Baldwin", "Renaud", "Thibault", "Guy", "Odo", "Lancel", "Raoul", "Fulk", "Gaspard", "Amaury"],
    f: ["Isabeau", "Adela", "Blanche", "Melisende", "Yolande", "Sibylla", "Odette", "Aveline", "Petronel", "Clemence", "Oriane", "Mahaut"],
  },
  {
    m: ["Rhys", "Gethin", "Emrys", "Idris", "Madoc", "Owain", "Bran", "Tegid", "Cadoc", "Ifor", "Taliesin", "Pryce"],
    f: ["Nesta", "Carys", "Gwenllian", "Angharad", "Tegwen", "Morwen", "Efa", "Seren", "Branwen", "Olwen", "Mabyn", "Heledd"],
  },
  {
    m: ["Ragnar", "Sigurd", "Torsten", "Ivar", "Halvard", "Knut", "Eskil", "Ulf", "Gunnar", "Orm", "Leif", "Skarde"],
    f: ["Astrid", "Sigrid", "Ingrid", "Ragnhild", "Thyra", "Solveig", "Gudrun", "Freydis", "Helga", "Yrsa", "Tove", "Signy"],
  },
  {
    m: ["Lorenzo", "Cosimo", "Ettore", "Ramiro", "Alonso", "Vasco", "Tancred", "Fabrizio", "Dario", "Nuno", "Ottavio", "Jacopo"],
    f: ["Lucrezia", "Beatriz", "Ximena", "Fiammetta", "Bianca", "Leonor", "Caterina", "Violante", "Elvira", "Simonetta", "Ginevra", "Allegra"],
  },
  {
    m: ["Cornelius", "Ignatius", "Barnaby", "Percival", "Ambrose", "Crispin", "Peregrine", "Tobias", "Septimus", "Mortimer", "Jasper", "Lucian"],
    f: ["Philippa", "Cordelia", "Prudence", "Ottoline", "Hestia", "Drusilla", "Rosamund", "Honora", "Perpetua", "Winifred", "Tabitha", "Lavinia"],
  },
];
export const TONGUE_COUNT = TONGUES.length;

const HOUSES = [
  "Marrow", "Quill", "Oxcombe", "Fennimore", "Belisard", "Corvane", "Drumlin", "Ruddock", "Sallow", "Brackwater",
  "Umberleigh", "Thistlewood", "Loveday", "Penhallow", "Garrick", "Stoat", "Wexcombe", "Pomfret", "Hexham", "Tarrant",
  "Mossop", "Cask", "Vellacott", "Gullane", "Harbottle", "Lusk", "Pettigrew", "Bellwether", "Crake", "Dunmow",
  "Eversholt", "Figgis", "Gaunt", "Hobday", "Inchbald", "Kestle", "Lammas", "Nettlebed", "Orrery", "Purslow",
];
const REALMS = ["Estmere", "Wendland", "Harrowmark", "Oldmoor", "Brennick", "Lorne Vale", "Tamsey", "Cinderholt", "Averland", "Skerrow"];
const PLACE_A = ["Crow", "Mill", "Black", "Goose", "Wether", "Hollow", "Stag", "Long", "Kettle", "Raven", "Thorn", "Widow's ", "Pike", "Ember", "Marl", "Fools' "];
const PLACE_B = ["ford", "moor", "bridge", "field", "wick", "marsh", "gate", "hill", "mere", "down", "cross", "end"];

export const realmName = (s: Realm) => pick(s, REALMS);

export function houseName(s: Realm): string {
  const taken = new Set(s.houses.map((h) => h.name));
  const free = HOUSES.filter((n) => !taken.has(n));
  return free.length ? pick(s, free) : `New ${pick(s, HOUSES)}`;
}

export function placeName(s: Realm): string {
  const a = pick(s, PLACE_A);
  const b = pick(s, PLACE_B);
  return a.endsWith(" ") ? a + b[0].toUpperCase() + b.slice(1) : a + b;
}

/** Avoids any name in use by the living; often honours a dead forebear instead. */
export function personName(s: Realm, sex: Sex, tongue: number, forebears: string[] = []): string {
  const living = new Set(s.people.filter((p) => p.died === null).map((p) => p.name));
  const honour = forebears.filter((n) => !living.has(n));
  if (honour.length && rnd(s) < 0.38) return pick(s, honour);
  const used = new Set(s.people.slice(-60).map((p) => p.name));
  const pool = TONGUES[tongue % TONGUES.length][sex];
  const fresh = pool.filter((n) => !living.has(n) && !used.has(n));
  if (fresh.length) return pick(s, fresh);
  const free = pool.filter((n) => !living.has(n));
  if (free.length) return pick(s, free);
  const all = TONGUES.flatMap((t) => t[sex]).filter((n) => !living.has(n));
  return pick(s, all.length ? all : pool);
}

export const roman = (n: number) =>
  ["", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII", "XIII", "XIV"][n] ?? String(n);
