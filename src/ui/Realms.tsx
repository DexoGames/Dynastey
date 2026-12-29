import { Logo } from "./Logo";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from "react";
import { AccountButtons, SignInPrompt } from "../account/AccountButtons";
import { LINES, mine, onStats } from "../account/stats";
import { cloud, favour, remove } from "../account/sync";
import { newSeed, SPAN, type Player } from "../player";
import { chartOld, covers, FAVOURITES, RECENT, type Cover } from "../shelf";
import { called, H, P, yearOf } from "../sim/realm";
import type { Realm } from "../sim/types";
import { lettered } from "../lettering";
import { cloth, cx, houseColour, Icon, Portrait } from "./bits";
import { Country } from "./Country";
import s from "./Pages.module.css";

/** Has nowhere to go: the account has no room for it. */
const stuck = (c: Cover) => cloud.full && !c.away && c.up === undefined;

/** What is on the shelf, and every change to it. */
export function useShelf() {
  const [list, setList] = useState<Cover[] | null | undefined>(undefined);
  const look = useCallback(async () => { const all = await covers(); setList(all); if (all && await chartOld(all)) setList(await covers()); }, []);
  useEffect(() => { void look(); return cloud.subscribe(() => void look()); }, [look]);
  return [list, look] as const;
}
/** Opens one, and says so if it cannot. */
export function useOpen(onOpen: (id: number) => Promise<boolean>) {
  const [broken, setBroken] = useState<{ id: number; why: string } | null>(null), [busy, setBusy] = useState<number | null>(null);
  const take = async (c: Cover) => {
    setBusy(c.id);
    if (!(await onOpen(c.id))) setBroken({ id: c.id, why: c.away ? "Couldn't fetch it" : "Too old to open" });
    setBusy(null);
  };
  return { broken, setBroken, busy, take };
}

/** Every reign it has had, in the colours of whoever had it, and how much is still to come. */
function Reigns({ realm: r }: { realm: Realm }) {
  return (
    <span className={s.reigns} aria-hidden="true">
      {r.reigns.map((x) => <i key={x.start} style={{ flexGrow: Math.max(6, (x.end ?? r.t) - x.start), background: houseColour(H(r, x.house)).main }} />)}
      {r.t < SPAN && <u style={{ flexGrow: SPAN - r.t }} />}
    </span>
  );
}

/** A realm on the shelf: whoever wore the crown last, everybody before them, and how far it has got. */
export function Spine({ cover: c, note, busy, big, onOpen, children }: { cover: Cover; /** Something went wrong with it. */ note?: string; busy?: boolean; big?: boolean; onOpen: () => void; children?: ReactNode }) {
  const r = c.realm, heads = [...new Set(r.reigns.map((x) => x.who))], last = heads.pop()!, king = P(r, last);
  return (
    <div className={cx(s.spine, big && s.big, busy && s.busy)} style={{ ...cloth(r, last), ...lettered(r.name) } as CSSProperties}>
      <button className={s.open} onClick={onOpen}>
        <Portrait realm={r} id={last} size={big ? 104 : 84} crown expr="calm" label={called(king)} />
        <span className={s.about}>
          <b>{r.name}{stuck(c) && <span title="Only in this browser"><Icon name="lone" size={15} /></span>}</b>
          <span>{note ?? `${r.startYear}-${yearOf(r)}`}</span>
          <span className={s.before}>{heads.length > 3 && <em title={`${heads.length + 1} monarchs so far`}>+{heads.length - 3}</em>}{heads.slice(-3).map((id) => <Portrait key={id} realm={r} id={id} size={28} expr="calm" />)}</span>
        </span>
        {r.regions && <Country realm={r} className={s.map} />}
        <Reigns realm={r} />
      </button>
      {children}
    </div>
  );
}

/** The last few realms, finished or not, and the ones worth keeping. */
export function Realms({ player, onOpen, onNew, onBack, onHome, onGone }: { player: Player | null; onOpen: (id: number) => Promise<boolean>; onNew: (seed: number) => void; onBack: () => void; onHome: () => void; /** The realm on the table has been thrown away. */ onGone: () => void }) {
  const [list, look] = useShelf(), { broken, setBroken, busy, take } = useOpen(onOpen);
  /** About to be thrown away, if they mean it. */
  const [sure, setSure] = useState<number | null>(null), since = useRef(0), [going, setGoing] = useState<number | null>(null);
  // Pressing anything else means they do not.
  useEffect(() => {
    if (sure === null) return;
    const off = (e: PointerEvent) => { if (!(e.target as Element).closest("[data-sure]")) setSure(null); };
    addEventListener("pointerdown", off, true);
    return () => removeEventListener("pointerdown", off, true);
  }, [sure]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.metaKey || e.ctrlKey || e.altKey || document.querySelector("dialog[open]")) return; if (e.key === "Escape" || e.key.toLowerCase() === "l") onBack(); };
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  }, [onBack]);
  const drop = async (c: Cover) => {
    const here = c.id === player?.id;
    setSure(null);
    setGoing(c.id);
    if (here) player.binned = true;
    const ok = await remove(c);
    if (here && ok) onGone();
    else if (here) player.binned = false;
    setBroken(ok ? null : { id: c.id, why: "Couldn't delete" });
    await look();
    setGoing(null);
  };
  const favs = list?.filter((c) => c.fav) ?? [], rest = list?.filter((c) => !c.fav) ?? [];
  const star = async (c: Cover) => {
    if (!c.fav && favs.length >= FAVOURITES) return setBroken({ id: c.id, why: `${FAVOURITES} is the most` });
    setBroken(null);
    try { await favour(c, !c.fav); } catch { setBroken({ id: c.id, why: "Couldn't save" }); }
    await look();
  };
  const stats = useSyncExternalStore(onStats, mine);
  const one = (c: Cover) => (
    <li key={c.id}>
      <Spine cover={c} note={broken?.id === c.id ? broken.why : undefined} busy={busy === c.id || going === c.id} onOpen={() => void take(c)}>
        <span className={s.keep}>
          <button className={cx(s.star, c.fav && s.on)} onClick={() => void star(c)} aria-pressed={!!c.fav} aria-label={`Favourite ${c.realm.name}`} title={c.fav ? "Stop keeping" : "Keep"}><Icon name="star" size={20} /></button>
          {sure === c.id
            ? <button key="sure" className={s.sure} data-sure onClick={() => { if (performance.now() - since.current > 250) void drop(c); /* the second half of a double click is not an answer */ }} onBlur={(e) => { if (e.relatedTarget) setSure(null); /* Safari takes the focus away as soon as it is pressed */ }} autoFocus>Delete</button>
            : <button key="bin" onClick={() => { since.current = performance.now(); setSure(c.id); }} aria-label={`Delete ${c.realm.name}`} title="Delete"><Icon name="bin" size={18} /></button>}
        </span>
      </Spine>
    </li>
  );
  const group = (name: string, of: number, all: Cover[]) => all.length > 0 && <section className={s.group}><h2>{name}</h2>{all.length <= of && <p>{all.length} of {of}</p>}<ul>{all.map(one)}</ul></section>;
  return (
    <main className={cx(s.page, s.shelf)} aria-label="Saved realms">
      <header className={s.top}>
        <button className={s.brand} onClick={onHome} title="Start page"><Logo /></button>
        <span className={s.tools}>
          {player && <button className={s.plain} onClick={onBack} aria-label={`Back to ${player.realm.name}`}>Back<span>&nbsp;to {player.realm.name}</span></button>}
          <AccountButtons className={s.account} />
          <button className={s.cta} onClick={() => onNew(newSeed())}>New realm</button>
        </span>
      </header>
      <div className={s.inner}>
        <h1>Saved realms</h1>
        {stats.bets > 0 && <dl className={s.stats} aria-label="Your betting">{LINES.map((x) => <div key={x.label}><dt>{x.label}</dt><dd>{x.of(stats)}</dd></div>)}</dl>}
        {(list === null || player?.unsaved) && <p>This browser is not letting the game save.</p>}
        {list?.length === 0 && !player?.unsaved && <p>None yet.</p>}
        {list?.some(stuck) && <p>Your account is full. Marked realms are only in this browser.</p>}
        {group("Latest", RECENT, rest)}
        {group("Favourites", FAVOURITES, favs)}
        <SignInPrompt />
      </div>
    </main>
  );
}
