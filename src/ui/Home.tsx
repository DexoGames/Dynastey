import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { AccountButtons } from "../account/AccountButtons";
import { newSeed, SPAN, type Player } from "../player";
import { ruledBy } from "../sim/atlas";
import { createRealm } from "../sim/sim";
import { lettered } from "../lettering";
import { cloth, cx, Icon, Portrait } from "./bits";
import { Logo } from "./Logo";
import { Country } from "./Country";
import { How } from "./How";
import { Spine, useOpen, useShelf } from "./Realms";
import s from "./Pages.module.css";

/** The front door: a realm nobody has seen yet, the one they left, and how it all works. */
export function Home({ player, link, onOpen, onNew, onRealms }: { player: Player | null; /** The realm in the address they came by. */ link: number; onOpen: (id: number) => Promise<boolean>; onNew: (seed: number) => void; onRealms: () => void }) {
  const [list] = useShelf(), { broken, busy, take } = useOpen(onOpen);
  const [seed, setSeed] = useState(() => link || newSeed()), realm = useMemo(() => createRealm(seed), [seed]);
  const rule = useMemo(() => ruledBy(realm, [{ t: 0, land: realm.regions.map((x) => x.holder), crowns: [], free: [] }], 0), [realm]);
  // Whatever is on the table comes first, then the one they came for, then whatever they left half way through.
  const mine = list ?? [], on = mine.find((c) => c.id === player?.id) ?? mine.find((c) => c.realm.seed === link) ?? mine.find((c) => c.realm.t < SPAN);
  // It is already theirs, so there is something else on offer.
  const theirs = !!on && on.realm.seed === seed;
  useEffect(() => { if (theirs) setSeed(newSeed()); }, [theirs]);
  // With a realm to go back to, the page wears the colours of whoever rules it.
  const worn = on && cloth(on.realm, on.realm.reigns[on.realm.reigns.length - 1].who);
  return (
    <main className={cx(s.page, s.home)} aria-label="Dynastey" style={(worn ?? {}) as CSSProperties}>
      <div className={s.left}>
        <h1 className={s.title}><Logo /></h1>
        <div className={s.under}>
          {on
            ? <section className={s.yours}><h2>Continue</h2><Spine big cover={on} note={broken?.id === on.id ? broken.why : undefined} busy={busy === on.id} onOpen={() => void take(on)} /></section>
            : player && <button className={s.plain} onClick={() => void onOpen(player.id)}>Back to {player.realm.name}</button>}
          <div className={s.start}>
            <button className={s.main} onClick={() => onNew(seed)}>{on || player ? "New Game" : "Play Game"}</button>
            <button className={s.books} onClick={onRealms}><Icon name="books" size={20} />Saved realms</button>
          </div>
        </div>
      </div>
      <section className={s.offer} style={lettered(realm.name) as CSSProperties} aria-label="New realm">
        <span className={s.corner}><AccountButtons className={s.account} /></span>
        <h2>{realm.name}<span>{realm.startYear}</span><button className={s.swap} onClick={() => setSeed(newSeed())} aria-label="Swap for a different realm" title="Swap for a different realm"><svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M2 7h4c5 0 7 10 12 10h3M2 17h4c1.800 0 3.200-1.300 4.400-3M13.500 10C14.800 8.300 16.200 7 18 7h3M18 3.500L21.500 7 18 10.500M18 13.500l3.500 3.500-3.500 3.500" fill="none" stroke="currentColor" strokeWidth="2.6" /></svg></button></h2>
        <Country realm={realm} rule={rule} />
        <div className={s.court}>
          {rule.holder !== null && <Portrait key={rule.holder} realm={realm} id={rule.holder} size={78} crown expr="calm" />}
          {rule.lords.slice(0, 5).map((l) => <Portrait key={l.who} realm={realm} id={l.who} size={58} rank={l.rank} expr="calm" />)}
        </div>
      </section>
      <How realm={realm} />
    </main>
  );
}
