import { useCallback, useEffect, useRef, useState } from "react";
import { App, type Table } from "./App";
import { begin, bring } from "./account/sync";
import { playable, Player, seedFromHash } from "./player";
import { covers, fetchGame, type Game } from "./shelf";
import { Home } from "./ui/Home";
import { Realms } from "./ui/Realms";

/** Pick up where they left off, if the realm in the link is one of theirs. */
async function last(seed: number): Promise<Game | null> {
  // Nobody should have to wait for a browser that has trouble finding its own storage, or for a slow connection.
  const c = (await within(1500, covers()))?.find((x) => x.realm.seed === seed);
  if (!c) return null;
  const g = (c.away && await within(4000, bring(c.id))) || await within(1500, fetchGame(c.id));
  return g && playable(g) ? g : null;
}
const within = <T,>(ms: number, p: Promise<T>) => Promise.race([p, new Promise<null>((ok) => setTimeout(ok, ms, null))]);

/** The pages that are not a realm. */
export type Page = "home" | "realms";
const pageOf = (): Page | null => (location.hash === "#realms" ? "realms" : seedFromHash() ? null : "home");

/** The front door, the shelf, and whichever realm is on the table. The realm stays where it is while a page is open over it. */
export function Root() {
  const [player, setPlayer] = useState<Player | null>(null);
  // Everybody comes in by the front door. If they followed a link to a realm, that is the one waiting for them.
  const [page, setPage] = useState<Page | null>(() => pageOf() ?? "home"), [link] = useState(() => { const n = seedFromHash(); if (n) history.replaceState(null, "", location.pathname + location.search); return n; });
  const table = useRef<Table>(null), live = useRef(player);
  live.current = player;
  useEffect(begin, []);

  const put = useCallback((x: number | Game) => {
    if (table.current) table.current.load(x); else setPlayer(new Player(x));
    setPage(null);
  }, []);
  const go = useCallback((to: Page | null) => {
    const p = live.current;
    if (to) p?.save();
    history.pushState(null, "", to === "realms" ? "#realms" : to || !p ? location.pathname + location.search : `#${p.realm.seed.toString(36)}`);
    setPage(to ?? (p ? null : "home"));
  }, []);
  const play = useCallback((x: number | Game) => { history.pushState(null, "", `#${(typeof x === "number" ? x : x.realm.seed).toString(36)}`); put(x); }, [put]);
  const open = useCallback(async (id: number) => {
    if (id === live.current?.id) { go(null); return true; }
    const g = await bring(id);
    if (!g || !playable(g)) return false;
    play(g);
    return true;
  }, [go, play]);

  // Back, forward, and links typed in by hand.
  useEffect(() => {
    const moved = () => {
      const to = pageOf(), seed = seedFromHash();
      if (to) { live.current?.save(); return setPage(to); }
      if (seed === live.current?.realm.seed) return setPage(null);
      void last(seed).then((g) => { if (seedFromHash() === seed && live.current?.realm.seed !== seed) put(g ?? seed); });
    };
    addEventListener("popstate", moved);
    addEventListener("hashchange", moved);
    return () => { removeEventListener("popstate", moved); removeEventListener("hashchange", moved); };
  }, [put]);

  return (
    <>
      {player && <App key="table" ref={table} player={player} away={page !== null} onPage={go} />}
      {page === "home" && <Home player={player} link={link} onOpen={open} onNew={play} onRealms={() => go("realms")} />}
      {page === "realms" && <Realms player={player} onOpen={open} onNew={play} onBack={() => go(player ? null : "home")} onHome={() => go("home")} onGone={() => setPlayer(null)} />}
    </>
  );
}
