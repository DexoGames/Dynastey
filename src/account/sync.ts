import { cover, covers, discard, fetchGame, heeded, mark, note, onStore, others, readFor, receive, retitle, young, type Cover, type Game } from "../shelf";
import type { Player } from "../player";
import { follow as keepScore } from "./stats";
import { loadAccount } from "./useAccount";
import { unzip, zip } from "./zip";

/**
 * Keeps the shelf in step with the player's dexo.games account. The browser
 * always has the realm being played, and the account catches up every few
 * minutes and whenever the page is left. If two copies differ, the one that has
 * got further wins. A realm played elsewhere is only a cover here until it is opened.
 * The account decides which realms make way for new ones.
 */
const EVERY = 3 * 60e3;
/** What the database takes for one realm. Only somebody who goes on for a thousand years gets there. */
const MOST = 800000, MOST_COVER = 60000;

interface Row { id: number; month: number; played: number; gone: boolean; fav: boolean; aged: boolean; cover: string | null }

type Account = Awaited<ReturnType<typeof loadAccount>>;

let account: Account | null = null, me: string | null = null, player: Player | null = null, open: (id: number) => void = () => {};
let heard = () => {};
/** Settles once it is known whether anybody is signed in. */
const known = new Promise<void>((ok) => { heard = ok; });
const sent = new Map<number, number>();
const subs = new Set<() => void>();
const changed = () => { for (const f of subs) f(); };

export const cloud = {
  /** The account has no room for all of them. */
  full: false,
  subscribe: (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; },
};

// One thing at a time, so a realm cannot be on its way up while it is being thrown away.
let last: Promise<unknown> = Promise.resolve();
const inTurn = <T>(f: () => Promise<T>): Promise<T> => { const p = last.then(f, f); last = p.catch(() => {}); return p; };

let started = false;
export async function start() {
  if (started) return;
  started = true;
  try { account = await loadAccount(); } catch { return heard(); } // offline: the shelf works without it
  if (!account.configured) return heard();
  account.onUser((u) => {
    const id = u?.id ?? null;
    if (id !== me || !id) { me = id; readFor(id); cloud.full = false; sent.clear(); changed(); if (id) catchUp(); }
    heard();
  });
}
let begun = false;
/** Starts keeping the shelf in step, whether or not anybody is playing yet. */
export function begin() {
  if (begun) return;
  begun = true;
  // The one being watched goes up now and then. Anything else has just been put away.
  onStore((id) => { if (document.hidden || !player || player.done || id !== player.id || Date.now() - (sent.get(id) ?? 0) > EVERY) leave(id); });
  document.addEventListener("visibilitychange", () => { if (!document.hidden) catchUp(); else if (player) leave(player.id); });
  void start();
  keepScore();
}
/** Follows a player, until it is told to stop. `resume` opens a realm that has got further somewhere else. */
export function follow(p: Player, resume: (id: number) => void) {
  player = p;
  open = resume;
  begin();
  return () => { if (player === p) { player = null; open = () => {}; } };
}
const leave = (id: number) => { if (me) void inTurn(async () => { if (await send(id)) await sync(); }).catch(() => {}); };
const catchUp = () => { if (me) void inTurn(sync).catch(() => {}); }; // offline: tried again next time

/** `has` is how far the account's copy has got, if it has just said. Whether an older realm may have made way for it. */
async function send(id: number, has?: number): Promise<boolean> {
  const who = me, c = (await covers())?.find((x) => x.id === id);
  if (!who || !account || !c || c.away || c.realm.t <= (has ?? c.up ?? -1)) return false;
  // The account makes room for whatever it is sent, so it only hears about realms that have got somewhere.
  if (young(c) && !c.fav) return false;
  const g = await fetchGame(id);
  if (!g) return false;
  const front = cover(g).realm, [full, whole] = await Promise.all([zip(front), zip(g)]);
  // The map is the first thing to go if there is no room for it.
  const small = full.length > MOST_COVER ? await zip({ ...front, regions: undefined }) : full;
  if (whole.length > MOST || who !== me) return false;
  const fresh = id === player?.id && (has ?? c.up ?? -1) < 0;
  sent.set(id, Date.now());
  try { await account.rpc("store_realm", { realm_id: id, at_month: g.realm.t, played_at: c.at, cover_data: small, game_data: whole, keep: !!c.fav, fresh }); }
  catch (e) {
    if ((e as Error).message !== "no room") throw e;
    if (!cloud.full) { cloud.full = true; changed(); }
    return false;
  }
  await note(id, who, g.realm.t);
  return fresh;
}

/** Tells the account which realms they have started or stopped keeping. */
async function settle() {
  for (const c of (await covers()) ?? []) {
    if (!me || !account || !c.owed || c.up === undefined) continue;
    const want = !!c.fav;
    let is = want;
    try { await account.rpc("keep_realm", { realm_id: c.id, keep: want }); }
    catch (e) { if ((e as Error).message !== "no room") throw e; is = false; } // ten already, chosen somewhere else
    await heeded(c.id, want, is);
  }
}
/** Shown straight away, and the account hears about it when it can. */
export async function favour(c: Cover, fav: boolean) {
  await mark(c.id, fav);
  if (me) void inTurn(settle).then(changed, () => {});
}

async function sync() {
  // Somebody else was playing here. This is a copy of their realm from now on, and theirs stays as it was.
  if (player && await others(player.id)) player.id = Date.now();
  await settle();
  const who = me, here = await covers();
  if (!who || !account || !here) return;
  const mine = new Map(here.map((c) => [c.id, c]));
  const rows = await account.rpc<Row[]>("my_realms", { known: Object.fromEntries(here.map((c) => [c.id, c.realm.t])) });
  if (who !== me) return;
  const up = new Map<number, number>();
  for (const x of rows) {
    up.set(x.id, x.month);
    if (x.gone) {
      up.set(x.id, Infinity);
      // It made way for newer ones while it was open here. If they go on with it, it is a new one.
      if (x.aged && x.id === player?.id) player.id = Date.now();
      if (mine.has(x.id) && x.id !== player?.id) await discard(x.id);
    }
    else if (x.cover) await receive({ id: x.id, at: x.played, realm: await unzip<Cover["realm"]>(x.cover), owner: who, up: x.month, away: true, fav: x.fav });
    else await note(x.id, who, x.month, x.fav);
  }
  changed();
  if (!document.hidden && (await covers())?.some((c) => c.away && c.id === player?.id)) open(player!.id);
  cloud.full = false;
  let fresh = false;
  for (const c of here) if (!c.away && (up.get(c.id) ?? -1) < c.realm.t && (!cloud.full || up.has(c.id))) fresh = await send(c.id, up.get(c.id) ?? -1) || fresh;
  changed();
  if (fresh) catchUp(); // to hear what made way
}

/** A realm from the shelf, sent for if the account has the better copy. */
export async function bring(id: number): Promise<Game | null> {
  const c = (await covers())?.find((x) => x.id === id);
  if (!c?.away) return fetchGame(id);
  void start();
  await known;
  if (!me || !account) return null;
  try {
    const s = await account.rpc<string | null>("load_realm", { realm_id: id });
    if (!s) return null;
    const g = retitle(await unzip<Game>(s), c);
    await receive({ ...cover(g, c.at), owner: me, up: g.realm.t, fav: c.fav }, g);
    return g;
  } catch { return null; }
}
/** Off the shelf, and out of the account. Whether it worked. */
export async function remove(c: Cover): Promise<boolean> {
  try {
    await inTurn(async () => { if (me && account) await account.rpc("drop_realm", { realm_id: c.id }); await discard(c.id); });
    if (cloud.full) catchUp(); // room for another
    return true;
  } catch { return false; }
}
