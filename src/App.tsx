import { forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties } from "react";
import { newSeed, playable, SPEEDS, type Player } from "./player";
import { bring, follow as keepUp } from "./account/sync";
import type { Page as Elsewhere } from "./Root";
import type { Game } from "./shelf";
import { atlas, ruledBy } from "./sim/atlas";
import { Stage } from "./stage/stage";
import { HOUSE_COLOURS } from "./stage/palette";
import { called, H, P } from "./sim/realm";
import type { Happening, Id, Person, Word } from "./sim/types";
import { cx, Titles, Unsaid, Worn } from "./ui/bits";
import { BetButton, Bets, Results, Slip, type Slipped } from "./ui/Bets";
import { Dossier, HouseCard } from "./ui/Dossier";
import { Desk } from "./ui/Desk";
import { Dock, Mine, type Sheet } from "./ui/Dock";
import { Epilogue, type Page } from "./ui/Epilogue";
import { Hand } from "./ui/Hand";
import { Map } from "./ui/Map";
import { Nav } from "./ui/Nav";
import { Ribbon } from "./ui/Ribbon";
import { Scene } from "./ui/Scene";
import { same } from "./sim/bets";
import { lettered } from "./lettering";
import { usePhone } from "./ui/phone";
import { Side } from "./ui/Side";
import { When } from "./ui/when";
import s from "./App.module.css";

/** Puts another realm on the table: a new one, or one from the shelf. */
export interface Table { load: (x: number | Game) => void }

/** Asking for the same bet again, whoever it was on if nobody in particular was asked for. */
const alike = (a: Slipped, b: Slipped) => ("to" in a ? "to" in b && a.to === b.to : "all" in a ? "all" in b : "q" in b && same(a.q, b.q) && (a.pick === undefined || a.pick === b.pick));

export const App = forwardRef<Table, { player: Player; /** Another page is open over it. */ away: boolean; onPage: (to: Elsewhere) => void }>(function App({ player, away, onPage }, table) {
  useSyncExternalStore(player.subscribe, player.snapshot);
  const canvas = useRef<HTMLCanvasElement>(null), box = useRef<HTMLDivElement>(null);
  const [picked, setPicked] = useState<Id | null>(null);
  const [house, setHouse] = useState<Id | null>(null);
  const [big, setBig] = useState(false);
  const [free, setFree] = useState(false);
  const [tail, setTail] = useState<Id | null>(null);
  /** The letter being written, starting from whatever was clicked on. */
  const [desk, setDesk] = useState<Word | true | null>(null);
  /** The bet or gift being made. */
  const [slip, setSlip] = useState<Slipped | null>(null);
  /** Where they have got to in the review, and whose tree they are looking at instead. Nobody in particular means everybody's. */
  const [page, setPage] = useState<Page>(null);
  const [tree, setTree] = useState<{ who: Id | null } | null>(null);
  /** The month being looked at in the review: what is open, where the pointer is, and how far down the family tree they are. */
  const [stay, setStay] = useState<number | null>(null);
  const [peek, setPeek] = useState<number | null>(null);
  const [deep, setDeep] = useState<number | null>(null);
  /** What has been slid up over the tree, on a phone. */
  const phone = usePhone(), [sheet, setSheet] = useState<Sheet | null>(null);
  const stage = player.stage, gone = useRef(away);
  gone.current = away;
  /** What to do about a click on the tree while something is open over it. */
  const tapped = useRef<(id: Id | null) => boolean>(() => false);

  useEffect(() => {
    const st = new Stage(canvas.current!, { tap: (id) => tapped.current(id), pick: (id) => { setPicked(id); setHouse(null); }, house: (h) => { setHouse(h); setPicked(null); }, free: setFree, year: setDeep });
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
    setSheet(null);
    setStay(null);
    setPeek(null);
    setDeep(null);
    setPage(null);
    setTree(null);
    if (player.stage) player.stage.tail = null;
    if (!gone.current) history.replaceState(null, "", `#${seed.toString(36)}`);
  }, [player]);
  const load = useCallback((x: number | Game) => {
    clear(typeof x === "number" ? x : x.realm.seed);
    if (typeof x === "number") player.reseed(x); else player.resume(x);
    // Nothing happens until somebody is looking.
    if (gone.current) player.hold(true);
  }, [player, clear]);
  useImperativeHandle(table, () => ({ load }), [load]);
  const fresh = useCallback(() => load(newSeed()), [load]);
  useEffect(() => { if (away) { setDesk(null); setSlip(null); } player.hold(away); }, [player, away]);
  const resume = useCallback(async (id: number) => {
    const g = await bring(id);
    if (g && playable(g)) load(g);
  }, [load]);
  useEffect(() => keepUp(player, (id) => void resume(id)), [player, resume]);
  const pick = useCallback((id: Id | null) => {
    setPicked(id);
    setHouse(null);
    if (player.stage) { player.stage.selected = id; player.stage.house = null; }
  }, [player]);
  const lordOf = useCallback((h: Id) => { if (player.stage?.house === h) return pick(null); setHouse(h); setPicked(null); if (player.stage) { player.stage.house = h; player.stage.selected = null; } }, [player, pick]);
  const leaf = useCallback((to: { who: Id | null } | null) => {
    setTree(to);
    pick(null);
    player.stage?.browse(to);
  }, [player, pick]);
  /** Whatever last took them somewhere else, and whether they had already wandered off by themselves. */
  const trip = useRef<{ key: string; free: boolean } | null>(null), loose = useRef(free);
  loose.current = free;
  /** Goes and looks at something. The same thing twice goes back to where they were. */
  const visit = useCallback((key: string, go: () => void) => {
    const was = loose.current ? trip.current : null;
    if (was?.key === key) { trip.current = null; if (!was.free) player.stage?.follow(); return; }
    trip.current = { key, free: was ? was.free : loose.current };
    go();
  }, [player]);
  const show = useCallback((id: Id) => {
    // Somebody from outside the family has a tree of their own.
    if (player.stage?.album && !player.stage.layout?.spots.has(id)) leaf({ who: id });
    pick(id);
    player.stage?.find(id);
  }, [player, pick, leaf]);
  /** The same, from a list of people. Picking somebody who is already open puts them away. */
  const face = useCallback((id: Id) => {
    if (player.stage?.selected !== id) return visit(`p${id}`, () => show(id));
    pick(null);
    if (trip.current?.key === `p${id}`) visit(`p${id}`, () => undefined);
  }, [player, visit, show, pick]);
  const see = useCallback((e: Happening) => { setStay((t) => (t === e.t ? null : e.t)); visit(`e${e.id}`, () => player.stage?.gotoMonth(e.t, e.who.find((id) => player.stage?.layout?.spots.has(id)))); }, [player, visit]);
  const asked = useRef<Slipped | null>(null), letter = useRef<Word | true | null>(null);
  const write = useCallback((w: Word | true | null) => {
    // Asking for the letter that is already open puts it away.
    const to = letter.current && w && JSON.stringify(w) === JSON.stringify(letter.current) ? null : w;
    setDesk((letter.current = to)); setSlip((asked.current = null)); player.hold(to !== null);
  }, [player]);
  const stake = useCallback((to: Slipped | null) => {
    // The same goes for a bet, going by who has been chosen on it since.
    const x = to && asked.current && alike(to, asked.current) ? null : to;
    setSlip((asked.current = x)); setDesk((letter.current = null)); player.hold(x !== null, !x || "to" in x ? [] : "q" in x ? [x.q] : player.questions());
  }, [player]);
  useEffect(() => { if (!slip) asked.current = null; if (!desk) letter.current = null; }, [slip, desk]);
  // The war can end, or the king can die, while somebody is still making up their mind.
  const lost = !!slip && "q" in slip && player.over(slip.q);
  useEffect(() => { if (lost) stake(null); }, [lost, stake]);
  const follow = useCallback((id: Id | null) => {
    setTail(id);
    if (player.stage) { player.stage.tail = id; player.stage.follow(); }
  }, [player]);

  const slipped = useRef(slip);
  slipped.current = slip;
  /** Opens everything there is to bet on, or puts it away again. */
  const wager = useCallback(() => stake(slipped.current ? null : { all: true }), [stake]);
  // Anything that opens over the tree takes the place of whatever was there.
  useEffect(() => { if (slip || desk || picked !== null || house !== null || page) setSheet(null); }, [slip, desk, picked, house, page]);
  tapped.current = (id) => {
    const on = asked.current, about = !on || "all" in on ? null : "to" in on ? on.to : typeof on.pick === "number" ? player.face(on.q, on.pick) : on.q.kind === "reign" ? on.q.king : null;
    if (on && (id === null || id === about)) { stake(null); return true; }
    if (letter.current && id === null) { write(null); return true; }
    if (id === null && (sheet || big)) { setSheet(null); setBig(false); return true; }
    return false;
  };
  const treed = useRef(tree), chosen = useRef(false);
  treed.current = tree;
  chosen.current = picked !== null || house !== null || big;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (gone.current || e.metaKey || e.ctrlKey || e.altKey || document.querySelector("dialog[open]")) return;
      if (e.key === " " && !(e.target instanceof HTMLButtonElement)) { e.preventDefault(); player.toggle(); }
      else if (e.key >= "1" && e.key <= String(SPEEDS.length)) player.setSpeed(SPEEDS[+e.key - 1]);
      else if (e.key === "Escape") { setSheet(null); if (slipped.current) stake(null); else if (treed.current && !chosen.current) leaf(null); else { pick(null); setBig(false); write(null); } }
      else if (e.key.toLowerCase() === "m") setBig((b) => !b);
      else if (e.key.toLowerCase() === "r") { if (letter.current) write(null); else if (player.ready) write(true); }
      else if (e.key.toLowerCase() === "b") { if (!player.done) wager(); }
      else if (e.key.toLowerCase() === "l") onPage("realms");
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [player, pick, write, stake, wager, onPage, leaf]);

  useEffect(() => { if (stage) stage.docked = picked !== null || house !== null; }, [stage, picked, house]);

  useEffect(() => { if (stage) stage.wordless = phone; }, [stage, phone]);

  useEffect(() => { if (stage) stage.mapped = big; }, [stage, big]);

  const covered = away || player.done && !tree;
  useEffect(() => stage?.hide(covered), [stage, covered]);

  const r = player.realm, done = player.done;
  // A realm saved long ago might be missing something. Then the map only knows how it ended.
  const sheets = useMemo(() => { try { return done ? atlas(r) : null; } catch { return null; } }, [done, r]);
  const when = done ? peek ?? (tree?.who === null ? deep : null) ?? stay : null;
  const then = useMemo(() => (sheets && when !== null ? { t: when, rule: ruledBy(r, sheets, when) } : null), [sheets, r, when]);
  // Whatever was being pointed at has gone with its page.
  useEffect(() => setPeek(null), [page]);
  const past = useMemo(() => ({ stay: setStay, peek: setPeek }), []);
  /** While looking back, everybody on the map or beside it has a page to read. */
  const reading = done && !tree;
  const who = useCallback((id: Id) => setPage((p) => (p && "who" in p && p.who === id ? null : { who: id })), []), family = useCallback((id: Id) => setPage((p) => (p && "house" in p && p.house === id ? null : { house: id })), []);
  const branch = useCallback((id: Id | null) => { setPeek(null); setDeep(null); leaf({ who: id }); }, [leaf]);

  const holder = stage?.crown.holder ?? r.monarch;
  const col = holder !== null ? HOUSE_COLOURS[H(r, P(r, holder).house).color] : null;
  const titles = useCallback((p: Person) => (stage ? stage.title(p) : called(p)), [stage]);
  const accent = { ...lettered(r.name), ...(col && { "--accent": col.main, "--accent-light": col.light }) } as CSSProperties;

  return (
    <Unsaid.Provider value={stage?.undead ?? null}><Worn.Provider value={stage?.worn ?? null}><Titles.Provider value={titles}><When.Provider value={past}><div className={cx(s.app, away && s.away, player.done && s.done, slip && s.asking, desk && s.writing)} style={accent} onClick={(e) => { if ((slip || desk) && !(e.target as Element).closest("main, button, a, input, canvas, [role=button]")) stake(null); }}>
      <Nav player={player} away={away} phone={phone} onNew={fresh} onHome={() => onPage("home")} onRealms={() => onPage("realms")} />
      <main className={s.stage} ref={box}>
        <canvas ref={canvas} aria-label={`The family tree of ${r.name}`} />
        <Results player={player} />
        <div data-over className={cx(s.corner, (picked !== null || house !== null) && s.under, tree && s.past)}>
          {!phone && !player.done && <BetButton player={player} on={slip !== null && !("to" in slip)} onBet={wager} />}
          {tree && <button className={s.back} onClick={() => leaf(null)}>Back to the review</button>}
          {!tree && !slip && !player.done && (free || tail !== null) && <button className={s.back} onClick={() => follow(null)}>Back to the present</button>}
          {!slip && !desk && !sheet && !big && !player.done && <Bets player={player} onSlip={stake} />}
        </div>
        {picked !== null && picked < r.people.length
          && <Dossier player={player} id={picked} following={tail === picked} onFollow={() => follow(tail === picked ? null : picked)} onPick={show} onSee={see} onSlip={stake} onClose={() => pick(null)} onTree={tree ? () => leaf({ who: picked }) : undefined} onLife={tree ? () => { setPage({ who: picked }); leaf(null); } : undefined} />}
        {picked === null && house !== null && house < r.houses.length && <HouseCard player={player} id={house} onPick={show} onClose={() => pick(null)} />}
        {desk && <Desk key={desk === true ? "new" : JSON.stringify(desk)} player={player} start={desk === true ? null : desk} onClose={() => write(null)} />}
        {slip && <Slip key={JSON.stringify(slip)} player={player} on={slip} onChoose={(x) => { asked.current = x; }} onClose={() => stake(null)} />}
        {/* On a phone the tree does the telling, and the words are in the story. */}
        {!phone && <Scene onWrite={player.ready && !desk && !slip ? write : undefined} beside={picked !== null || house !== null} onBet={desk || slip ? undefined : (q) => stake({ q })} player={player} realm={r} holder={holder} event={desk || slip ? null : player.now} onPick={show} onSkip={() => player.skip()} />}
        {big && <Map player={player} then={then} house={house} onHouse={reading ? family : lordOf} big onBig={() => setBig(false)} />}
        {player.done && <Epilogue key={player.id} player={player} open={page} setOpen={setPage} away={tree !== null} onTree={branch} onNew={fresh} />}
      </main>
      {!phone && <Side player={player} then={then} onPick={reading ? who : face} onSee={see} onWrite={write} map={<Map player={player} then={then} house={house} onHouse={reading ? family : lordOf} onBig={() => setBig(!big)} />} />}
      {phone && sheet && (
        <div data-over className={s.sheet}>
          {sheet === "bets"
            ? <Mine player={player} onPick={face} />
            : <Side player={player} only={sheet} then={then} onPick={reading ? who : face} onSee={(e) => { see(e); if (!reading) setSheet(null); }} onWrite={write} map={<Map player={player} then={then} house={house} onHouse={reading ? family : lordOf} onBig={() => {}} />} />}
          <button className={s.shut} onClick={() => setSheet(null)} aria-label="Close"><svg width="13" height="13" viewBox="0 0 12 12"><path d="M1 1l10 10M11 1L1 11" stroke="currentColor" strokeWidth="2.4" /></svg></button>
        </div>
      )}
      {(!phone || !done || sheet === "map") && <Ribbon player={player} at={when} onGo={(t, id) => (phone ? undefined : reading ? who(id) : visit(`r${t}`, () => stage?.gotoMonth(t, id)))} />}
      {phone
        ? <Dock player={player} sheet={sheet} onSheet={(to) => { setSheet(to); if (to) { stake(null); write(null); pick(null); } }} betting={slip !== null && !("to" in slip)} onBet={wager} writing={desk !== null} onWrite={() => write(desk ? null : true)} tree={tree !== null} onTree={() => (tree ? leaf(null) : branch(null))} onNew={fresh} />
        : <Hand player={player} onPick={face} onWrite={() => write(desk ? null : true)} writing={desk !== null} />}
      <p className="sr" aria-live="polite">{player.now && player.now.heat > 6 ? player.now.text.replace(/\[[phr]\d+\|([^\]]+)\]/g, "$1") : ""}</p>
    </div></When.Provider></Titles.Provider></Worn.Provider></Unsaid.Provider>
  );
});
