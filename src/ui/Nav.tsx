import { SPEEDS, type Player } from "../player";
import { yearOf } from "../sim/realm";
import { cx, Icon } from "./bits";
import s from "./Nav.module.css";

export function Nav({ player, onNew, director, onDirector }: { player: Player; onNew: () => void; director: boolean; onDirector: () => void }) {
  const r = player.realm;
  return (
    <header className={s.nav}>
      <h1 className={s.brand}>Dynastey<span>.</span></h1>
      <p className={s.date}><span className={s.realm}>{r.name}</span><b>{yearOf(r, player.now?.t ?? r.t)}</b></p>
      <div className={s.tools}>
        <div className={s.speed} role="group" aria-label="Speed">
          <button className={cx(player.paused && s.on)} onClick={() => player.toggle()} aria-label={player.paused ? "Play" : "Pause"} title={player.paused ? "Play (space)" : "Pause (space)"}>
            <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">{player.paused ? <path d="M2 0l10 6-10 6z" fill="currentColor" /> : <path d="M1 0h4v12H1zM7 0h4v12H7z" fill="currentColor" />}</svg>
          </button>
          {SPEEDS.map((n, i) => (
            <button key={n} className={cx(!player.paused && player.speed === n && s.on)} onClick={() => player.setSpeed(n)} aria-label={`Speed ${n}x`} title={`${n}x (${i + 1})`}>{n}x</button>
          ))}
        </div>
        <button className={cx(s.square, director && s.on)} onClick={onDirector} aria-pressed={director} aria-label="Director's view" title="Director's view (D)"><Icon name="eye" size={18} /></button>
        <button className={s.cta} onClick={onNew}>New realm</button>
      </div>
    </header>
  );
}
