// The whole realm is one plain JSON object, so it can be cloned, forked and
// replayed. Nothing in src/sim touches the DOM, the clock or Math.random.

export type Id = number;
export type Sex = "m" | "f";

export type Drive =
  | "ambition" | "guile" | "valour" | "charm" | "mercy" | "temper" | "passion" | "faith" | "vigour";

/** Each gene is 0..1. The portrait painter reads these; children inherit them. */
export interface Genes {
  skin: number; hair: number; eye: number; face: number; jaw: number; nose: number;
  brow: number; mouth: number; curl: number; freckle: number; beard: number; ear: number;
}

export type Standing = "free" | "exile" | "jail" | "cloister"
  /** Living quietly in the country, off the stage. */
  | "away";

export interface Person {
  id: Id;
  name: string;
  sex: Sex;
  born: number;
  died: number | null;
  how?: DeathHow;
  killer?: Id;
  house: Id;
  birthHouse: Id;
  /** What the court believes. */
  father: Id | null;
  mother: Id | null;
  /** What actually happened, when it differs. */
  trueFather: Id | null;
  trueMother: Id | null;
  /** Who they were thought to belong to, before the truth came out. */
  raised?: { father: Id | null; mother: Id | null };
  /** Publicly known to be born out of wedlock. */
  bastard: boolean;
  disinherited: boolean;
  standing: Standing;
  union: Id | null;
  genes: Genes;
  /** Who they are now. */
  drives: Record<Drive, number>;
  /** Who they were born as. This is the part that can be passed on. */
  nature: Record<Drive, number>;
  /** How hard they are to change, 0..1. */
  will: number;
  /** Who taught them what, and how much of it stuck. */
  taught: { by: Id; drive: Drive; v: number }[];
  /** Who they were when they were last taken stock of. */
  grown: Record<Drive, number> | null;
  /** The last time life changed them. */
  turned?: { drive: Drive; high: boolean; event: Id };
  /** Regnal number, once crowned. */
  regnal: number;
  crowned: number | null;
  /** Wore the crown once, and lived to see somebody else in it. */
  former?: boolean;
  /** What the land they hold makes them, if they lead a family that has any. */
  rank?: "duke" | "lord";
  /** Calls themself monarch, whatever the other one says. */
  rival?: boolean;
  epithet?: string;
  scar: boolean;
  /** How well the audience knows them. The director prefers a known cast. */
  fame: number;
  /** Somebody who came back from the dead and may not be who they say. */
  returned?: number;
  kills: number;
  /** What their word is worth, 0..1. Kept promises raise it, broken ones do not. */
  honour: number;
  /** How widely it is whispered that their father is somebody else. */
  doubt: number;
  /** A reason to be crowned that somebody made up. They may not know that. */
  paper?: { by: Id; str: number };
  /** Crowned on a claim everybody now knows was false, and when they found out. */
  hollow?: Id;
  /** The house raising them as a guest who may not leave. */
  ward: Id | null;
}

export type DeathHow =
  | "age" | "illness" | "plague" | "childbirth" | "poison" | "dagger" | "fall" | "hunt" | "axe"
  | "battle" | "duel" | "tourney" | "pie" | "drown" | "vanished" | "goose" | "bath";

export interface Union {
  id: Id;
  /** The partner whose branch the couple lives on. */
  a: Id;
  b: Id;
  start: number;
  end: number | null;
  endHow?: "death" | "annulled";
  love: number;
  /** The wedding, so that children can be traced back to it. */
  event: Id | null;
}

/** What is painted on the shield. */
export interface Arms { color: number; sigil: number; pattern: number }

export interface House {
  id: Id;
  name: string;
  /** Index into the palette. */
  color: number;
  sigil: number;
  pattern: number;
  tongue: number;
  founded: number;
  fallen: number | null;
  power: number;
  /** Cadet houses remember where they split from. */
  parent: Id | null;
  /** Whoever inherited it last. Read it through headOf, which copes with the dead. */
  head: Id | null;
  /** The name before any other was stitched on to it. */
  base: string;
  /** What its people are like, on the whole. Drifts with them. */
  ways: Record<Drive, number>;
  /** Houses that have been joined to this one, oldest first. */
  arms: Arms[];
  /** Whoever walked out and started it. */
  founder: Id | null;
  /** How widely it is felt that this family ought to rule, 0..1. */
  right: number;
  /** The day it stopped answering to any crown, as an event. */
  free: Id | null;
  /** The house this one was joined to, if it did not simply die out. */
  joined: Id | null;
  /** Everybody who has led it, and since when. */
  heads: { who: Id; t: number }[];
  /** How many regions it held, every January since it was founded. */
  land: number[];
}

/** Something one person owes another. Breaking it is remembered for longer than keeping it. */
export interface Vow {
  /** fealty: to support `about` for the crown. debt: money. favour: thanks for a crown. */
  kind: "fealty" | "debt" | "favour";
  by: Id;
  to: Id;
  about: Id | null;
  size: number;
  due: number | null;
  event: Id;
}

/** For a while, the guests are under somebody else's roof. */
export interface Feast { host: Id; guests: Id[]; until: number; event: Id; truce: boolean }

export type Ground = "old" | "child" | "elder" | "twin" | "son" | "nearer" | "parent" | "deposed" | "blood" | "spouse" | "hidden" | "paper" | "false";

/** `sway`: to rule through `about`. `solve`: to know who killed `about`. `raise`: to see `about` crowned. `restore`: to hold region `about` again. */
export type AimKind = "crown" | "avenge" | "solve" | "raise" | "guard" | "ruin" | "restore" | "wed" | "sway";
/** The one thing somebody wants, and whoever is in the way of it. */
export interface Aim {
  who: Id;
  kind: AimKind;
  about: Id | null;
  foe: Id | null;
  /** How much it matters to them, 0..1. */
  grip: number;
  since: number;
  cause: Id;
  tried: number;
  /** When they last did something about it. */
  last: number;
  /** Whoever left it to them, or talked them into it. */
  from?: Id;
  /** They have the wrong person. */
  wrong?: boolean;
}

export interface Bond {
  a: Id;
  b: Id;
  kind: "love" | "grudge" | "friend";
  str: number;
  cause: Id;
}

export interface Secret {
  id: Id;
  kind: "bastard" | "murder" | "impostor" | "forgery";
  /** Who the secret would ruin. */
  subject: Id;
  other: Id | null;
  known: Id[];
  event: Id;
  open: boolean;
  /** The audience has been let in on it. */
  told?: boolean;
  /** Loose talk and odd behaviour that point at the truth, 0..1. */
  clue?: number;
  /** Who suspects, and how strongly. At 1 they are sure. */
  hunch?: Record<Id, number>;
}

export interface WarSide {
  claimant: Id;
  /** Whoever it was when it started. Sides outlive people. */
  first: Id;
  houses: Id[];
  str: number;
  start: number;
}

export type Thread = {
  id: Id;
  start: number;
  cause: Id;
  progress: number;
} & (
  | { kind: "courtship"; target: Id; suitors: { who: Id; score: number }[]; motive: "love" | "crown" | "peace" }
  | { kind: "plot"; by: Id; victim: Id; allies: Id[]; motive: PlotMotive; pace: number }
  /** Somebody thinks the wrong person is on the throne, and is counting friends. */
  | { kind: "claim"; by: Id; against: Id; maker: Id | null; ground: Ground; str: number; backers: Id[]; pace: number }
  /** Two families have promised each other a wedding. */
  | { kind: "betrothal"; a: Id; b: Id }
  | { kind: "affair"; a: Id; b: Id }
  | { kind: "pregnancy"; mother: Id; father: Id; due: number;
      /** Her husband was locked up or overseas at the time. */ apart?: boolean;
      way?: "named" | "silent" | "given"; to?: Id; aware?: boolean }
  | { kind: "illness"; who: Id; fatal: boolean; pace: number }
  | { kind: "war"; reason: WarReason; sides: WarSide[]; next: number; rounds: number }
  /** A second crown, and the houses that kneel to it. */
  | { kind: "schism"; king: Id; houses: Id[] }
  | { kind: "regency"; regent: Id; child: Id }
  /** Two families who will not forgive each other. `lost`: their dead. `heads`: everybody who has led it, on each side. */
  | { kind: "feud"; houses: [Id, Id]; lost: [number, number]; heads: [Id[], Id[]]; /** The latest thing done. */ last: Id | null }
  /** Somebody has the monarch's ear, and is working on the rest. `progress` is how much of the crown is theirs. */
  | { kind: "sway"; by: Id; over: Id; /** The court has noticed. */ known: boolean; /** The audience has. */ shown: boolean }
  | { kind: "prophecy"; text: string; test: Prophecy; expires: number }
);

export type WarReason = "succession" | "rebellion" | "return" | "pretender" | "claim" | "reunite" | "conquest";
export type PlotMotive = "throne" | "grudge" | "love" | "fear" | "heir";
export type ThreadKind = Thread["kind"];
export type ThreadOf<K extends ThreadKind> = Extract<Thread, { kind: K }>;

export type Prophecy =
  | { kind: "house"; house: Id }
  | { kind: "kin"; who: Id }
  | { kind: "never"; who: Id }
  | { kind: "crowns"; count: number; since: number }
  | { kind: "outcast" };

export type EventType =
  | "founding" | "birth" | "lovechild" | "death" | "wedding" | "courtship" | "rival" | "duel" | "elope" | "jilt"
  | "affair" | "exposed" | "annul" | "insult" | "friends" | "plot" | "foiled" | "murder" | "survived"
  | "wrongcup" | "whisper" | "blackmail" | "reveal" | "disinherit" | "law" | "cloister" | "exile" | "return"
  | "rebel" | "war" | "battle" | "betray" | "warend" | "coronation" | "regency" | "usurp" | "cadet"
  | "newhouse" | "extinct" | "tourney" | "plague" | "prophecy" | "fulfilled" | "unfulfilled" | "pretender"
  | "legitimise" | "madness" | "abdicate" | "jail" | "escape" | "execute" | "pardon" | "confess" | "haunt"
  | "quiet" | "illness" | "recover" | "maimed" | "saga" | "pact"
  | "unite" | "inherit" | "squabble" | "favoured" | "claim" | "backing" | "challenge" | "deposed" | "accord"
  | "betrothal" | "oath" | "oathbreak" | "loan" | "repaid" | "default" | "reward" | "slighted" | "favourite"
  | "ward" | "homecoming" | "rumour" | "parley" | "ambush" | "changed" | "grown" | "hint" | "owned"
  | "duke" | "unbound" | "feud" | "peace"
  | "raid" | "seize" | "revolt" | "grant" | "decree" | "secede" | "kneel" | "defect"
  | "raven" | "coin" | "found"
  | "aim" | "ally" | "confront" | "amends" | "mend" | "renounce" | "inquire" | "suspect" | "takeup" | "sated"
  | "sway" | "puppet" | "outdone" | "flatter" | "isolate" | "defy" | "reckon" | "forge" | "fooled" | "longing" | "jealous" | "choose";

export interface Happening {
  id: Id;
  t: number;
  type: EventType;
  who: Id[];
  houses: Id[];
  /** Earlier events this one grew out of. This is what makes it a story. */
  causes: Id[];
  /** Dramatic weight, 0..10. */
  heat: number;
  /** Prose with [p12|Name] and [h3|Name] references. */
  text: string;
  /** The audience knows; the court does not. */
  secret?: boolean;
  /** Too small to mention. It happened, but nobody is told. */
  quiet?: boolean;
  how?: DeathHow;
  title?: string;
  /** Land that changed hands because of this. */
  land?: { region: Id; to: Id | null }[];
  /** Where it happened, as a region id plus one. */
  at?: number;
  /** Somebody's parents have just changed. This is who they were until now. */
  was?: { child: Id; father: Id | null; mother: Id | null };
  /** Houses that kneel to the crown that was raised here, besides its own. */
  sworn?: Id[];
  /** Which side of a war this settles, by whoever started that side, and whether it won. */
  side?: { id: Id; won: boolean };
}

export interface Reign {
  who: Id;
  house: Id;
  start: number;
  end: number | null;
  epithet?: string;
}

export interface Saga {
  key: string;
  title: string;
  who: Id[];
  houses: Id[];
  events: Id[];
  size: number;
}

export type Phase = "calm" | "build" | "peak" | "fallout";

export interface Pick {
  /** Heat the director was looking for. */
  want: number;
  options: { type: string; who: Id[]; score: number }[];
  chosen: number;
  total: number;
}

export interface Director {
  tension: number;
  phase: Phase;
  until: number;
  phaseStart: number;
  used: Record<string, number>;
  tired: Record<Id, number>;
  picks: Pick[];
}

export type Terrain = "plain" | "forest" | "hill" | "marsh" | "moor" | "coast";
export interface Region {
  id: Id;
  name: string;
  kind: Terrain;
  x: number;
  y: number;
  /** Its outline, and which region is over each edge. Null is the sea. */
  poly: [number, number][];
  across: (Id | null)[];
  near: Id[];
  wealth: number;
  /** How little it likes being ruled by anybody, 0..1. */
  wild: number;
  /** The house that rules it, if one does. */
  holder: Id | null;
  /** The house its people still think of as theirs. */
  heart: Id | null;
  since: number;
  unrest: number;
}

export type Law = "eldest" | "sons" | "youngest" | "chosen";

/** Something the audience can put money on. A war is known by the event that started it. */
export type Question =
  | { kind: "war"; cause: Id }
  | { kind: "reign"; king: Id; until: number }
  | { kind: "next" };
export interface Bet {
  on: Question;
  /** Who it is on. For a reign, nobody means it will not last. */
  pick: Id | null;
  gold: number;
  /** What comes back if it goes right, agreed when it was made. */
  pays: number;
  t: number;
}
/** Something that can be written down and sent. `about` is whoever it would hurt. */
export type Word =
  | { kind: "murder" | "blood" | "forgery"; secret: Id; about: Id; event: Id }
  | { kind: "plot" | "claim" | "affair" | "sway"; thread: Id; about: Id; event: Id }
  /** Not true. */
  | { kind: "lie"; about: Id; dead: Id; event: Id };
/** Somebody outside the story, with a purse and a raven. Nobody at court has met them. */
export interface Hand {
  purse: number;
  bets: Bet[];
  /** What somebody has been sent, for as long as it lasts. */
  gifts: Record<Id, number>;
  /** Letters that have been read, and not yet acted on. */
  minds: { who: Id; word: Word; cause: Id; t: number }[];
  /** Letters that said something untrue, and might yet be found out. */
  lies: { to: Id; about: Id; dead: Id; event: Id }[];
  /** When the raven is home again. */
  back: number;
  /** Who is holding a letter that could be found. */
  letters: Record<Id, number>;
  /** How sure the crown is that somebody is out there, 0..1. */
  heat: number;
  /** Bets that went right, and bets that did not. */
  score: [number, number];
  /** What bets have paid on top of their stakes, and the most any one did. What is lost is not taken off, so a bold bet late on can only help. */
  won?: number; // not there in realms from before it was counted
  big?: number;
  sent: number;
}

export interface Realm {
  /** Only there once somebody has started to meddle. */
  hand?: Hand;
  seed: number;
  rng: number;
  t: number;
  name: string;
  startYear: number;
  nextId: Id;
  people: Person[];
  regions: Region[];
  /** Whoever wears the crown holds this. */
  capital: Id;
  houses: House[];
  unions: Union[];
  bonds: Bond[];
  secrets: Secret[];
  threads: Thread[];
  vows: Vow[];
  aims: Aim[];
  /** How tired everybody is of fighting, 0..1. */
  weary: number;
  feast: Feast | null;
  /** Who fought for whom in the current war, for when the bill arrives. */
  owed: { maker: Id | null; houses: Id[][] } | null;
  log: Happening[];
  reigns: Reign[];
  sagas: Saga[];
  /** Monthly tension, for the ribbon. One entry per year. */
  pulse: number[];
  /** What two families have done to each other, before anybody calls it a feud. */
  wrongs: Record<string, number>;
  rel: Record<string, number>;
  monarch: Id | null;
  law: Law;
  chosenHeir: Id | null;
  director: Director;
  lastPlague: number;
  /** How much of the log has been taken in by the people in it. */
  heard: number;
  /** When each phrasing was last used, so the chronicler does not repeat himself. */
  said: Record<string, number>;
}
