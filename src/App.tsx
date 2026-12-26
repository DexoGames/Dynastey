import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type CSSProperties } from "react";
import { newSeed, playable, seedFromHash, SPEEDS, type Player } from "./player";
import { bring, follow as keepUp } from "./account/sync";
import { Stage } from "./stage/stage";
import { HOUSE_COLOURS } from "./stage/palette";
import { called, H, P } from "./sim/realm";
import type { Happening, Id, Person, Word } from "./sim/types";
import { cx, Titles, Unsaid, Worn } from "./ui/bits";
import { Bets, Slip, type Slipped } from "./ui/Bets";
import { Booth } from "./ui/Booth";
import { Dossier, HouseCard } from "./ui/Dossier";
import { Desk } from "./ui/Desk";
import { Epilogue, type Page } from "./ui/Epilogue";
import { Hand } from "./ui/Hand";
import { Library } from "./ui/Library";
import { Map } from "./ui/Map";
import { Nav } from "./ui/Nav";
import { Ribbon } from "./ui/Ribbon";
import { Scene } from "./ui/Scene";
import { Side } from "./ui/Side";
import s from "./App.module.css";

export function App({ player }: { player: Player }) {
  useSyncExternalStore(player.subscribe, player.snapshot);
  const canvas = useRef<HTMLCanvasElement>(null), box = useRef<HTMLDivElement>(null);
  const [picked, setPicked] = useState<Id | null>(null);
  const [house, setHouse] = useState<Id | null>(null);
  const [big, setBig] = useState(false);
  const [free, setFree] = useState(false);
  const [booth, setBooth] = useState(false);
  const [tail, setTail] = useState<Id | null>(null);
  /** The letter being written, starting from whatever was clicked on. */
  const [desk, setDesk] = useState<Word | true | null>(null);
  /** The bet or gift being made. */
  const [slip, setSlip] = useState<Slipped | null>(null);
  const [library, setLibrary] = useState(false);
  /** Where they have got to in the review, and whose tree they are looking at instead. Nobody in particular means everybody's. */
  const [page, setPage] = useState<Page>(null);
  const [tree, setTree] = useState<{ who: Id | null } | null>(null);
  const stage = player.stage;

  useEffect(() => {
    const st = new Stage(canvas.current!, { pick: (id) => { setPicked(id); setHouse(null); }, house: (h) => { setHouse(h); setPicked(null); }, free: setFree });
    const fit = () => st.resize(box.current!.clientWidth, box.current!.clientHeight);
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(box.current!);
    player.attach(st);
    player.start();
    if (import.meta.env.DEV) void import("./dev").then((m) => m.devtools(player));
    return () => { player.stop(); ro.disconnect(); st.destroy(); };
  }, [player]);

  const clear = useCallback((seed: number) => {
    setPicked(null);
    setHouse(null);
    setTail(null);
    setDesk(null);
    setSlip(null);
    setLibrary(false);
    setPage(null);
    setTree(null);
    if (player.stage) player.stage.tail = null;
    history.replaceState(null, "", `#${seed.toString(36)}`);
  }, [player]);
  const fresh = useCallback((seed = newSeed()) => { clear(seed); player.reseed(seed); }, [player, clear]);
  const shelf = useCallback((on: boolean) => { setLibrary(on); setDesk(null); setSlip(null); player.hold(on); }, [player]);
  const resume = useCallback(async (id: number) => {
    const g = await bring(id);
    if (!g || !playable(g)) return false;
    clear(g.realm.seed);
    player.resume(g);
    return true;
  }, [player, clear]);
  useEffect(() => keepUp(player, (id) => void resume(id)), [player, resume]);
  const pick = useCallback((id: Id | null) => {
    setPicked(id);
    setHouse(null);
    if (player.stage) { player.stage.selected = id; player.stage.house = null; }
  }, [player]);
  const lordOf = useCallback((h: Id) => { setHouse(h); setPicked(null); if (player.stage) { player.stage.house = h; player.stage.selected = null; } }, [player]);
  const leaf = useCallback((to: { who: Id | null } | null) => {
    setTree(to);
    pick(null);
    player.stage?.browse(to);
  }, [player, pick]);
  const show = useCallback((id: Id) => {
    // Somebody from outside the family has a tree of their own.
    if (player.stage?.album && !player.stage.layout?.spots.has(id)) leaf({ who: id });
    pick(id);
    player.stage?.find(id);
  }, [player, pick, leaf]);
  const see = useCallback((e: Happening) => { const w = e.who.find((id) => player.stage?.layout?.spots.has(id)); player.stage?.gotoMonth(e.t, w); }, [player]);
  const write = useCallback((w: Word | true | null) => { setDesk(w); setSlip(null); player.hold(w !== null); }, [player]);
  const stake = useCallback((x: Slipped | null) => { setSlip(x); setDesk(null); player.hold(x !== null, x && "q" in x ? x.q : null); }, [player]);
  // The war can end, or the king can die, while somebody is still making up their mind.
  const lost = !!slip && "q" in slip && player.over(slip.q);
  useEffect(() => { if (lost) stake(null); }, [lost, stake]);
  const follow = useCallback((id: Id | null) => {
    setTail(id);
    if (player.stage) { player.stage.tail = id; player.stage.follow(); }
  }, [player]);

  const slipped = useRef(slip);
  slipped.current = slip;
  const treed = useRef(tree), chosen = useRef(false);
  treed.current = tree;
  chosen.current = picked !== null || house !== null || big;
  useEffect(() => {
    if (!location.hash) history.replaceState(null, "", `#${player.realm.seed.toString(36)}`);
    const onHash = () => { const n = seedFromHash(); if (n && n !== player.realm.seed) fresh(n); };
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || document.querySelector("dialog[open]")) return;
      if (e.key === " " && !(e.target instanceof HTMLButtonElement)) { e.preventDefault(); player.toggle(); }
      else if (e.key >= "1" && e.key <= String(SPEEDS.length)) player.setSpeed(SPEEDS[+e.key - 1]);
      else if (e.key === "Escape") { if (slipped.current) stake(null); else if (treed.current && !chosen.current) leaf(null); else { pick(null); setBig(false); write(null); } }
      else if (e.key.toLowerCase() === "m") setBig((b) => !b);
      else if (e.key.toLowerCase() === "r") { if (player.ready) write(true); }
      else if (e.key.toLowerCase() === "b") stake(slipped.current ? null : { q: player.asking.find((a) => a.q.kind === "war")?.q ?? { kind: "next" } });
      else if (e.key.toLowerCase() === "d") setBooth((b) => !b);
      else if (e.key.toLowerCase() === "l") shelf(true);
    };
    addEventListener("hashchange", onHash);
    addEventListener("keydown", onKey);
    return () => { removeEventListener("hashchange", onHash); removeEventListener("keydown", onKey); };
  }, [player, fresh, pick, write, stake, shelf, leaf]);

  useEffect(() => { if (stage) stage.docked = picked !== null || house !== null; }, [stage, picked, house]);

  const covered = library || player.done && !tree;
  useEffect(() => stage?.hide(covered), [stage, covered]);

  const r = player.realm, holder = stage?.crown.holder ?? r.monarch;
  const col = holder !== null ? HOUSE_COLOURS[H(r, P(r, holder).house).color] : null;
  const titles = useCallback((p: Person) => (stage ? stage.title(p) : called(p)), [stage]);
  const accent = col ? { "--accent": col.main, "--accent-light": col.light } as CSSProperties : undefined;

  return (
    <Unsaid.Provider value={stage?.undead ?? null}><Worn.Provider value={stage?.worn ?? null}><Titles.Provider value={titles}><div className={s.app} style={accent}>
      <Nav player={player} onNew={() => fresh()} director={booth} onDirector={() => setBooth(!booth)} library={library} onLibrary={() => shelf(!library)} />
      <main className={s.stage} ref={box}>
        <canvas ref={canvas} aria-label={`The family tree of ${r.name}`} />
        {booth && <Booth player={player} />}
        <div className={cx(s.corner, booth && s.aside, (picked !== null || house !== null) && s.under, tree && s.past)}>
          {tree && <button className={s.back} onClick={() => leaf(null)}>Back to the review</button>}
          {!tree && (free || tail !== null) && <button className={s.back} onClick={() => follow(null)}>Back to the present</button>}
          {!slip && !desk && !player.done && <Bets player={player} onSlip={stake} onPick={show} />}
        </div>
        {picked !== null && picked < r.people.length
          && <Dossier player={player} id={picked} following={tail === picked} onFollow={() => follow(tail === picked ? null : picked)} onPick={show} onSee={see} onSlip={stake} onClose={() => pick(null)} onTree={tree ? () => leaf({ who: picked }) : undefined} onLife={tree ? () => { setPage({ who: picked }); leaf(null); } : undefined} />}
        {picked === null && house !== null && house < r.houses.length && <HouseCard player={player} id={house} onPick={show} onClose={() => pick(null)} />}
        {desk && <Desk key={desk === true ? "new" : JSON.stringify(desk)} player={player} start={desk === true ? null : desk} onClose={() => write(null)} />}
        {slip && <Slip key={JSON.stringify(slip)} player={player} on={slip} onClose={() => stake(null)} />}
        <Scene onWrite={player.ready && !desk && !slip ? write : undefined} beside={picked !== null || house !== null} realm={r} holder={holder} event={desk || slip ? null : player.now} onPick={show} onSkip={() => player.skip()} />
        {big && <Map player={player} house={house} onHouse={lordOf} big onBig={() => setBig(false)} />}
        {player.done && <Epilogue key={player.id} player={player} open={page} setOpen={setPage} away={tree !== null} onTree={(who) => leaf({ who })} onNew={() => fresh()} />}
        {library && <Library player={player} onOpen={resume} onNew={() => fresh()} onClose={() => shelf(false)} />}
      </main>
      <Side player={player} onPick={show} onSee={see} onWrite={write} map={<Map player={player} house={house} onHouse={lordOf} onBig={() => setBig(!big)} />} />
      <Ribbon player={player} onGo={(t, id) => stage?.gotoMonth(t, id)} />
      <Hand player={player} onBet={(id) => stake({ q: { kind: "next" }, pick: id })} onWrite={() => write(desk ? null : true)} writing={desk !== null} />
      <p className="sr" aria-live="polite">{player.now && player.now.heat > 6 ? player.now.text.replace(/\[[phr]\d+\|([^\]]+)\]/g, "$1") : ""}</p>
    </div></Titles.Provider></Worn.Provider></Unsaid.Provider>
  );
}
