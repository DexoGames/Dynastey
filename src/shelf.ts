import type { Asking } from "./player";
import { outdated, realmName, rechristen } from "./sim/names";
import type { Id, Realm } from "./sim/types";

/**
 * Every realm that has been played, kept in the browser. There are two copies
 * of each: the whole thing, and a cover with just enough to draw it on a shelf.
 * `account/sync.ts` keeps the shelf in step with the player's account.
 */
export interface Game { id: number; realm: Realm; blame: [Id, number][]; asking: Asking[] }
export interface Cover {
  id: number;
  at: number;
  /** Only the monarchs and their houses are in it, and the map as it is now. Older ones have no map until the realm is opened. */
  realm: Realm;
  /** Whose account it belongs to, if it was played by somebody signed in. */
  owner?: string;
  /** How far the account's copy has got, in months. */
  up?: number;
  /** The account's copy has got further than the one here, if there is one here at all. */
  away?: boolean;
  /** A favourite, which stays until it is deleted. */
  fav?: boolean;
  /** The account has not been told yet that they changed their mind about it. */
  owed?: boolean;
}
/** How many realms stay without being asked to, and how many favourites there can be. The database counts too. */
export const RECENT = 3, FAVOURITES = 10;
/** Years before a realm can take the place of another one. Until then it is on the shelf as well as the rest. */
const GROWN = 10;
export const young = (c: { realm: { t: number } }) => c.realm.t < GROWN * 12;

const latest = (a: Cover, b: Cover) => b.at - a.at;
const wait = <T>(r: IDBRequest<T>) => new Promise<T>((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });

/** Everything was kept before there were favourites, and nobody should lose any of it. */
async function carryOver(db: IDBDatabase) {
  if (localStorage.getItem("dynastey:favourites")) return;
  const t = db.transaction("covers", "readwrite"), covers = t.objectStore("covers"), all = covers.getAll();
  all.onsuccess = () => { for (const c of (all.result as Cover[]).sort(latest).slice(RECENT, RECENT + FAVOURITES)) covers.put({ ...c, fav: true, owed: true }); };
  await new Promise<void>((ok, no) => { t.oncomplete = () => ok(); t.onerror = t.onabort = () => no(t.error); });
  localStorage.setItem("dynastey:favourites", "1");
}

let opened: Promise<IDBDatabase> | null = null;
const open = () => (opened ??= new Promise((ok, no) => {
  const r = indexedDB.open("dynastey", 1);
  r.onupgradeneeded = () => { r.result.createObjectStore("covers", { keyPath: "id" }); r.result.createObjectStore("games", { keyPath: "id" }); };
  r.onsuccess = () => carryOver(r.result).then(() => ok(r.result), () => ok(r.result));
  r.onerror = () => no(r.error);
}));
/** Reads the cover of a realm and writes in the same breath, so nothing else can get in between. */
async function change(id: number, f: (old: Cover | undefined, covers: IDBObjectStore, games: IDBObjectStore) => void): Promise<void> {
  const t = (await open()).transaction(["covers", "games"], "readwrite"), covers = t.objectStore("covers"), ask = covers.get(id);
  ask.onsuccess = () => f(ask.result as Cover | undefined, covers, t.objectStore("games"));
  await new Promise<void>((ok, no) => { t.oncomplete = () => ok(); t.onerror = t.onabort = () => no(t.error); });
}

// ---- whose shelf it is. Remembered, because the page is up long before the account is.
const WHO = "dynastey:who";
let who: string | null = null;
try { who = localStorage.getItem(WHO); } catch { /* then nobody in particular */ }
export function readFor(id: string | null) {
  who = id;
  try { if (id) localStorage.setItem(WHO, id); else localStorage.removeItem(WHO); } catch { /* asked again next time */ }
}

/** Somebody else's are left out. */
const theirs = (c: Cover) => !c.owner || c.owner === who || (who === null && !c.away);

/** People and houses are looked up by number, so a list with gaps in it works as well as a full one. */
export function cover({ id, realm: r }: Game, at = Date.now()): Cover {
  const people: Realm["people"] = [], houses: Realm["houses"] = [];
  for (const x of r.reigns) { const p = r.people[x.who]; people[p.id] = p; houses[p.house] = r.houses[p.house]; }
  // Whoever else has land only has to be recognised on the map.
  for (const { holder: h } of r.regions) if (h !== null && !houses[h]) houses[h] = { ...r.houses[h], land: [], heads: [] };
  const regions = r.regions.map((x) => ({ ...x, near: [], wild: 0 }));
  return { id, at, realm: { seed: r.seed, t: r.t, name: r.name, startYear: r.startYear, reigns: r.reigns, people, houses, regions, capital: r.capital } as unknown as Realm };
}

let kept: (id: number) => void = () => {};
/** Calls back whenever a realm has been put on the shelf. */
export const onStore = (f: (id: number) => void) => { kept = f; };

/** Which realms have to go to make room for this one. */
export const crowded = (all: Cover[], g: { id: number; realm: { t: number } }) => all.filter((c) => !c.fav && c.id !== g.id).sort((a, b) => +young(a) - +young(b) || latest(a, b)).slice(RECENT - 1).filter((c) => !young(g) || young(c));

/** Whether it worked. A browser can refuse, in private windows or when it is full, and the game goes on without. */
export async function store(g: Game): Promise<boolean> {
  try {
    await change(g.id, (old, covers, games) => {
      if (old && old.realm.t > g.realm.t) return; // another tab or device has taken it further
      covers.put({ ...cover(g), owner: old?.owner ?? who ?? undefined, up: old?.up, fav: old?.fav, owed: old?.owed });
      games.put(g);
      // A new one takes the place of the oldest once it has got somewhere, and of anything that has only just started. What is in the account is for the account to clear out: it knows about every device.
      if (old && (!young(old) || young(g))) return;
      const all = covers.getAll();
      all.onsuccess = () => {
        for (const c of crowded((all.result as Cover[]).filter(theirs), g))
          if (who === null || c.up === undefined) { covers.delete(c.id); games.delete(c.id); }
      };
    });
    kept(g.id);
    return true;
  } catch { return false; }
}
/** Puts a realm from the account on the shelf, or only its cover until somebody wants to read it. */
export const receive = (c: Cover, g?: Game) => change(c.id, (old, covers, games) => { if (old && old.realm.t > c.realm.t) return; covers.put({ ...c, ...(old?.owed && { fav: old.fav, owed: true }) }); if (g) games.put(g); });
/** Writes down that the account has it too, and whether it is a favourite there. */
export const note = (id: number, owner: string, up: number, fav?: boolean) => change(id, (old, covers) => { if (old) covers.put({ ...old, owner, up, fav: old.owed ? old.fav : fav ?? old.fav }); });
/** Makes it a favourite, or stops. */
export const mark = (id: number, fav: boolean) => change(id, (old, covers) => { if (old) covers.put({ ...old, fav, owed: true }); });
/** The account has heard, and this is how it left it. They may have changed their mind again since. */
export const heeded = (id: number, asked: boolean, fav: boolean) => change(id, (old, covers) => { if (old && !!old.fav === asked) covers.put({ ...old, fav, owed: undefined }); });

/** Realms from when there were only ten names get better ones, the oldest choosing first. */
export function named(all: Cover[]): Cover[] {
  const taken = new Set(all.map((c) => c.realm.name).filter((n) => !outdated(n))), names = new Map<number, string>();
  for (const c of [...all].sort((a, b) => a.id - b.id)) if (outdated(c.realm.name)) { const n = realmName(c.realm.seed, taken); taken.add(n); names.set(c.id, n); }
  return all.map((c) => (names.has(c.id) ? { ...c, realm: { ...c.realm, name: names.get(c.id)! } } : c));
}
/** What is on the shelf, as far as anybody has looked. */
export let shelved: ReadonlySet<string> = new Set();

/** The latest first, or nothing if this browser does not keep anything. */
export async function covers(): Promise<Cover[] | null> {
  try {
    const all = await wait<Cover[]>((await open()).transaction("covers").objectStore("covers").getAll());
    const list = named(all.filter(theirs)).sort(latest);
    shelved = new Set(list.map((c) => c.realm.name));
    return list;
  } catch { return null; }
}
export async function fetchGame(id: number): Promise<Game | null> {
  try {
    const g = (await wait<Game | undefined>((await open()).transaction("games").objectStore("games").get(id))) ?? null;
    return g && outdated(g.realm.name) ? retitle(g, (await covers())?.find((c) => c.id === id)) : g;
  } catch { return null; }
}
/** Makes sure a realm is called what its cover says. */
export function retitle(g: Game, c?: Cover): Game {
  if (outdated(g.realm.name)) rechristen(g.realm, c && !outdated(c.realm.name) ? c.realm.name : realmName(g.realm.seed));
  return g;
}
/** Draws the map for covers from before they had one. Whether there were any. */
export async function chartOld(all: Cover[]): Promise<boolean> {
  let some = false;
  for (const c of all) {
    if (c.away || c.realm.regions) continue;
    const g = await fetchGame(c.id);
    if (!g?.realm.regions) continue;
    try { await change(c.id, (old, covers) => { if (old && !old.realm.regions && old.realm.t === g.realm.t) covers.put({ ...old, realm: cover(g).realm }); }); some = true; } catch { /* it does without */ }
  }
  return some;
}
/** Whether a realm on this shelf is in somebody else's account. */
export async function others(id: number): Promise<boolean> {
  try { const c = await wait<Cover | undefined>((await open()).transaction("covers").objectStore("covers").get(id)); return !!c?.owner && who !== null && c.owner !== who; } catch { return false; }
}
export const discard = (id: number) => change(id, (_, covers, games) => { covers.delete(id); games.delete(id); });
