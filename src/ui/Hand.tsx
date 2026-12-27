import type { Player } from "../player";
import { AWAY, fare } from "../sim/meddle";
import type { Id } from "../sim/types";
import { ICONS } from "../stage/icons";
import { Riding } from "./Bets";
import { cx, Icon } from "./bits";
import s from "./Hand.module.css";

/** The one bird, and how long until it is back. */
export function Raven({ player, onWrite, writing }: { player: Player; onWrite: () => void; writing: boolean }) {
  const r = player.realm, h = player.hand, home = player.ready, news = home && player.known().length > 0, cost = home ? 0 : fare(r), call = cost > 0 && player.purse >= cost;
  return (
    <button className={cx(s.roost, writing && s.on)} onClick={home ? onWrite : () => player.callHome()} disabled={!home && !call} aria-label={home ? "Write a letter" : call ? `Call the raven home for ${cost} coins` : "The raven is away"} title={home ? "Write a letter (R)" : call ? `Call the raven home for ${cost} coins` : "The raven is away"}>
      <Roost home={home} news={news && !writing} left={home ? 0 : Math.max(0, Math.min(1, (h.back - r.t) / AWAY))} />
      {call && <span className={s.fare}><Icon name="coin" size={11} />{cost}</span>}
    </button>
  );
}

/** The other end of the timeline: what they have riding on it all, and the bird. */
export const Hand = ({ player, onPick, onWrite, writing }: { player: Player; onPick: (id: Id) => void; onWrite: () => void; writing: boolean }) => (
  <section className={s.hand} aria-label="Your bets"><Riding player={player} onPick={onPick} /><Raven player={player} onWrite={onWrite} writing={writing} /></section>
);

/** On the perch with a letter, or a speck on its way back. */
export function Roost({ home, news, left }: { home: boolean; news: boolean; left: number }) {
  return (
    <svg viewBox="0 0 64 60" aria-hidden="true">
      <path d="M0 47h64M50 47v13M14 47v13" stroke="#14130f" strokeWidth="4" fill="none" />
      {home ? (
        <g className={s.bird}>
          <path d="M29 38v8M35 38v8M26 46.500h6M32 46.500h7" stroke="#14130f" strokeWidth="2.4" fill="none" />
          <path d="M9 17.500l10-4.700C20.500 8 25 5.500 30 7c4.600 1.400 6.600 5.400 7.600 10 3.400 7.500 9.600 13 18.400 22.500l-8-1 2 5.500-9.600-6c-5 2.400-11.600 2-16-2.400-5-5-6.200-11.600-5.600-17.600z" fill="#14130f" />
          <path d="M28 20c.6 8 6 14 15.500 17" stroke="#55504a" strokeWidth="2" fill="none" strokeLinecap="round" />
          <circle cx="25.500" cy="12.800" r="1.900" fill="#ece6db" />
          {news && <g className={s.letter}><path d="M0 14.500h17v12H0z" fill="#ff5c8a" stroke="#14130f" strokeWidth="2" /><path d="M0 14.500l8.500 7 8.500-7" fill="none" stroke="#14130f" strokeWidth="2" /></g>}
        </g>
      ) : (
        <g transform={`translate(${52 - (1 - left) * 34} ${5 + left * 4}) scale(${0.45 + (1 - left) * 0.75})`}><path className={s.fly} d={ICONS.raven} fill="#14130f" /></g>
      )}
    </svg>
  );
}
