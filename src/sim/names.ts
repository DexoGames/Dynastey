import { hash, pick, rnd } from "./rng";
import type { Realm, Sex } from "./types";

// Each house draws from one tongue, so a name alone hints at a bloodline. Short, easy to say,
// and none of them mistakable for another at a glance.
const TONGUES: Record<Sex, string[]>[] = [
  {
    m: ["Alfred", "Bertram", "Cedric", "Dunstan", "Edmund", "Godwin", "Harold", "Merrick", "Osric", "Rufus", "Wulfric", "Stig"],
    f: ["Audrey", "Bess", "Tilly", "Edith", "Goldie", "Agnes", "Ivy", "Linnet", "Maud", "Nell", "Rowena", "Willa"],
  },
  {
    m: ["Armand", "Baldwin", "Felix", "Gaston", "Hugo", "Jules", "Pascal", "Emile", "Odo", "Raoul", "Remy", "Guy"],
    f: ["Adele", "Blanche", "Celeste", "Elise", "Fleur", "Isabel", "Lucille", "Margot", "Valerie", "Odette", "Simone", "Yvonne"],
  },
  {
    m: ["Bran", "Cade", "Dylan", "Gareth", "Howell", "Idris", "Lloyd", "Madoc", "Owen", "Pryce", "Rhys", "Tristan"],
    f: ["Bronwyn", "Carys", "Dilys", "Enid", "Gwen", "Isolde", "Lowri", "Morgana", "Nesta", "Rhian", "Seren", "Tamsin"],
  },
  {
    m: ["Axel", "Bjorn", "Erik", "Gunnar", "Ivar", "Leif", "Magnus", "Viggo", "Ragnar", "Sven", "Torvald", "Ulf"],
    f: ["Astrid", "Britta", "Dagny", "Freya", "Greta", "Helga", "Inga", "Karin", "Embla", "Runa", "Thora", "Ylva"],
  },
  {
    m: ["Bruno", "Cosmo", "Dario", "Enzo", "Inigo", "Leon", "Marco", "Paolo", "Rafael", "Silvio", "Tito", "Vasco"],
    f: ["Allegra", "Bianca", "Carmen", "Elena", "Gemma", "Delia", "Fabia", "Paloma", "Ramona", "Sofia", "Viola", "Zita"],
  },
  {
    m: ["Ambrose", "Basil", "Crispin", "Ezra", "Jasper", "Linus", "Percy", "Quentin", "Rupert", "Silas", "Toby", "Victor"],
    f: ["Agatha", "Beatrix", "Clara", "Daphne", "Florence", "Hester", "Juno", "Matilda", "Phoebe", "Rosalind", "Sybil", "Tabitha"],
  },
];
export const TONGUE_COUNT = TONGUES.length;

const HOUSES = [
  "Marrow", "Quill", "Stoat", "Cask", "Gaunt", "Crake", "Ruddock", "Vane", "Flint", "Sterling",
  "Tarrant", "Bramble", "Loveday", "Lusk", "Kestrel", "Fennick", "Mortlake", "Blackwood", "Wolfe", "Ashdown",
  "Penrose", "Redfern", "Swann", "Tallow", "Underhill", "Whitlock", "Nettle", "Ironside", "Jessop", "Foxley",
  "Bellamy", "Cutler", "Grimble", "Orrery", "Hobday", "Dunmore", "Thistle", "Holloway", "Oakes", "Pettigrew",
];
/** All there used to be. Realms saved back then are given a new one when they come off the shelf. */
const OLD_REALMS = ["Estmere", "Wendland", "Harrowmark", "Oldmoor", "Brennick", "Lorne Vale", "Tamsey", "Cinderholt", "Averland", "Skerrow"];
/** No two alike in sound or shape, so a shelf of them can be told apart. */
export const REALMS = [
  "Abberlyn", "Amberlough", "Arkovia", "Ashkettle", "Aurelune", "Bastravia", "Bellwether", "Brindle Hills", "Bryndis", "Caldervale",
  "Candlemarch", "Corvenna", "Crowsfoot", "Dovrenia", "Dragomere", "Drumlin", "Dusk Harbour", "Eastering", "Eisenmark", "Elderwick",
  "Emberlund", "Fallowdeep", "Farthing Isles", "Fenwyn", "Florinelle", "Gildermoor", "Glimmerfen", "Gossamer Coast", "Grauberg", "Halcyon",
  "Hartsong", "Hollin", "Hvitland", "Illyrande", "Inkwell", "Iskarra", "Ivorhold", "Jackdaw Isles", "Jorvania", "Juniper Reach",
  "Karolinde", "Kestovia", "Koravy", "Lanternhead", "Larkspur", "Lindisholm", "Lumarre", "Maravel", "Mistlethorn", "Montjoie",
  "Moonrake", "Nachtwald", "Nightingale", "Nine Rivers", "Norrovia", "Old Saltire", "Orlaith", "Osterwyn", "Oxlip Vale", "Palisande",
  "Pellucine", "Pomerelle", "Puddingstone", "Quesnay", "Quillon", "Quince Hollow", "Rimewater", "Rookhaven", "Rosmarin", "Roskelde",
  "Sable Shore", "Saltmarch", "Sarabande", "Sunder Isles", "Sverrland", "Tarn Hollow", "Thornish", "Tintamarre", "Tremontaine", "Ulverholt",
  "Umberside", "Valdoro", "Velmora", "Verdigris", "Vintermark", "Westering", "Whalebone Bay", "Wintergreen", "Wyrmsey", "Yarrowdale",
  "Yewbarrow", "Ysmark", "Zarandel", "Zephyrine",
];
const PLACE_A = ["Crow", "Mill", "Black", "Goose", "Wether", "Hollow", "Stag", "Long", "Kettle", "Raven", "Thorn", "Widow's ", "Pike", "Ember", "Marl", "Fools' "];
const PLACE_B = ["ford", "moor", "bridge", "field", "wick", "marsh", "gate", "hill", "mere", "down", "cross", "end"];

/** The same seed is always the same place, unless the shelf has one of those already. */
export function realmName(seed: number, taken?: ReadonlySet<string>): string {
  const at = Math.floor(hash(seed, 4141) * REALMS.length);
  for (let i = 0; i < REALMS.length; i++) { const n = REALMS[(at + i * 37) % REALMS.length]; if (!taken?.has(n)) return n; }
  return REALMS[at];
}
export const outdated = (name: string) => OLD_REALMS.includes(name);
/** Calls a saved realm something else, everywhere it says so. Nothing that has happened in it changes. */
export function rechristen(r: Realm, name: string) {
  const old = r.name;
  r.name = name;
  for (const e of r.log) if (e.type === "founding") { if (e.title === old) e.title = name; e.text = e.text.replace(old, name); }
}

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

/** Nobody shares a name with the living. `forebears` are names worth keeping: repeat one to make it likelier. */
export function personName(s: Realm, sex: Sex, tongue: number, forebears: string[], pride: number): string {
  const living = new Set(s.people.filter((p) => p.died === null).map((p) => p.name));
  const honour = forebears.filter((n) => !living.has(n));
  if (honour.length && rnd(s) < pride) return pick(s, honour);
  const used = new Set(s.people.slice(-60).map((p) => p.name)), initials = new Set([...living].map((n) => n[0]));
  const free = (xs: string[]) => xs.filter((n) => !living.has(n));
  const pool = free(TONGUES[tongue % TONGUES.length][sex]), fresh = pool.filter((n) => !used.has(n));
  // Two people at the same table should not start with the same letter, if it can be helped.
  for (const xs of [fresh.filter((n) => !initials.has(n[0])), fresh, pool, free(TONGUES.flatMap((t) => t[sex]))]) if (xs.length) return pick(s, xs);
  return pick(s, TONGUES[tongue % TONGUES.length][sex]);
}

export const roman = (n: number) =>
  ["", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII", "XIII", "XIV"][n] ?? String(n);
