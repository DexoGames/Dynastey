import type { ReactNode } from "react";
import type { Player } from "../player";
import type { Id } from "../sim/types";
import { Backed, BetButton, Riding } from "./Bets";
import { cx, Icon } from "./bits";
import { Raven } from "./Hand";
import s from "./Dock.module.css";

/** What can be slid up over the tree on a phone. */
export type Sheet = "map" | "story" | "bets";
const Fold = () => <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M2 5l6-3v17l-6 3zM9.500 2l5 3v17l-5-3zM16 5l6-3v17l-6 3z" fill="currentColor" /></svg>;
const Tree = () => <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 1h8v7h-3v3h7v5h2v7h-7v-7h3v-3H6v3h3v7H2v-7h2v-5h7V8H8z" fill="currentColor" /></svg>;

/** Along the bottom of a phone, under the thumb. */
export function Dock({ player, sheet, onSheet, betting, onBet, writing, onWrite, tree, onTree, onNew }: { player: Player; sheet: Sheet | null; onSheet: (to: Sheet | null) => void; betting: boolean; onBet: () => void; writing: boolean; onWrite: () => void; tree: boolean; onTree: () => void; onNew: () => void }) {
  const tab = (to: Sheet, name: string, icon: ReactNode) => <button className={cx(s.tab, sheet === to && s.on)} aria-pressed={sheet === to} onClick={() => onSheet(sheet === to ? null : to)}>{icon}{name}</button>;
  return (
    <section className={s.dock} aria-label="Realm">
      {tab("map", "Map", <Fold />)}
      {tab("story", "Story", <Icon name="scroll" size={22} />)}
      {player.done ? <>
        <button className={cx(s.tab, tree && s.on)} aria-pressed={tree} onClick={onTree}><Tree />Tree</button>
        <button className={s.tab} onClick={onNew}><svg width="22" height="22" viewBox="0 0 12 12" aria-hidden="true"><path d="M6 1v10M1 6h10" stroke="currentColor" strokeWidth="2.4" /></svg>New</button>
      </> : <>
        <BetButton player={player} on={betting} onBet={onBet} />
        {tab("bets", "My bets", player.hand.bets.length ? <Backed player={player} size={26} /> : <Icon name="coin" size={22} />)}
        <Raven player={player} onWrite={onWrite} writing={writing} />
      </>}
    </section>
  );
}

/** Everything they have money on. */
export const Mine = ({ player, onPick }: { player: Player; onPick: (id: Id) => void }) => <section className={s.mine} aria-label="Your bets"><h2>My bets</h2><Riding player={player} onPick={onPick} tall /></section>;
