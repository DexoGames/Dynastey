import { Logo } from "./Logo";
import { SPEEDS, type Player } from "../player";
import { yearOf } from "../sim/realm";
import { AccountButtons } from "../account/AccountButtons";
import { cx, Icon } from "./bits";
import s from "./Nav.module.css";

export function Nav({ player, away, phone, onNew, onHome, onRealms }: { player: Player; /** Under another page, which has these buttons itself. */ away: boolean; /** The start page has the rest of the buttons, and there is no room for them here. */ phone: boolean; onNew: () => void; onHome: () => void; onRealms: () => void }) {
  const r = player.realm;
  return (
    <header className={s.nav}>
      <h1 className={s.brand}><button onClick={onHome} title="Start page">{phone && <svg width="9" height="14" viewBox="0 0 9 14" aria-hidden="true"><path d="M8 1L2 7l6 6" fill="none" stroke="currentColor" strokeWidth="2.4" /></svg>}<Logo /></button></h1>
      <p className={s.date}><span className={s.realm}>{r.name}</span><b>{yearOf(r, player.now?.t ?? r.t)}</b></p>
      <div className={s.tools}>
        {!(phone && player.done) && <div className={s.speed} role="group" aria-label="Speed">
          <button className={cx(player.paused && s.on)} onClick={() => player.toggle()} aria-label={player.paused ? "Play" : "Pause"} title={player.paused ? "Play (space)" : "Pause (space)"}>
            <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">{player.paused ? <path d="M2 0l10 6-10 6z" fill="currentColor" /> : <path d="M1 0h4v12H1zM7 0h4v12H7z" fill="currentColor" />}</svg>
          </button>
          <button className={s.cycle} onClick={() => player.setSpeed(player.paused ? player.speed : SPEEDS[(SPEEDS.indexOf(player.speed as never) + 1) % SPEEDS.length])} aria-label={`Speed ${player.speed}x`}>{player.speed}x</button>
          {SPEEDS.map((n, i) => (
            <button key={n} className={cx(s.each, !player.paused && player.speed === n && s.on)} onClick={() => player.setSpeed(n)} aria-label={`Speed ${n}x`} title={`${n}x (${i + 1})`}>{n}x</button>
          ))}
        </div>}
        {!phone && <><button className={s.square} onClick={onRealms} aria-label="Saved realms" title="Saved realms (L)"><Icon name="books" size={18} /></button>
        {!away && <AccountButtons className={s.account} />}
        <button className={s.cta} onClick={onNew} aria-label="New realm" title="New realm"><span>New realm</span><svg width="14" height="14" viewBox="0 0 12 12" aria-hidden="true"><path d="M6 1v10M1 6h10" stroke="currentColor" strokeWidth="2.4" /></svg></button></>}
      </div>
    </header>
  );
}
