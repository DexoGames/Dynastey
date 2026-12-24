import type { Player } from "../player";
import { P } from "../sim/realm";
import { EVENT_ICON } from "../stage/icons";
import type { EventType } from "../sim/types";
import { cx, Icon } from "./bits";
import s from "./Booth.module.css";

const NAMES: Record<string, string> = { unbound: "Break away", kneel: "Kneel", peace: "Offer peace", flatter: "Flatter", isolate: "Isolate", defy: "Say no", forge: "Forge a claim", longing: "Fall in love", jealous: "Grow jealous", choose: "Choose", ally: "Find an ally", confront: "Say it out loud", mend: "Forgive", renounce: "Let it go", inquire: "Ask questions", suspect: "Blame", newhouse: "New house", rival: "Rival suitor", return: "Exile returns", pretender: "Impostor", exposed: "Exposure", haunt: "Haunting", legitimise: "Make legal", cadet: "Split house", unite: "Join houses", favoured: "Favourite child", claim: "Rival claim", ward: "Hostage", ambush: "Betrayal at supper", parley: "Peace talks", hint: "Odd behaviour", owned: "Own a child" };

/** The control room: what the drama manager wanted, what it was offered, what it chose. */
export function Booth({ player }: { player: Player }) {
  const r = player.realm, d = r.director, k = d.picks[d.picks.length - 1];
  const pulse = [...r.pulse.slice(-59), d.tension];
  const pts = pulse.map((v, i) => `${(i / 59) * 260},${54 - (v / 10) * 50}`).join(" ");
  const best = k ? Math.max(...k.options.map((o) => o.score)) : 1;
  return (
    <section className={s.booth} aria-label="Director's view">
      <div className={s.phases}>{(["calm", "build", "peak", "fallout"] as const).map((p) => <span key={p} className={cx(d.phase === p && s.on)}>{p}</span>)}</div>
      <svg viewBox="0 0 260 56" role="img" aria-label={`Tension ${d.tension.toFixed(1)} of 10`}>
        <polygon points={`0,56 ${pts} ${((pulse.length - 1) / 59) * 260},56`} fill="#e8b92333" /><polyline points={pts} fill="none" stroke="#e8b923" strokeWidth="2.5" />
        {k && <line x1="0" x2="260" y1={54 - (k.want / 10) * 50} y2={54 - (k.want / 10) * 50} stroke="#ece6db" strokeDasharray="3 5" />}
      </svg>
      {k && <>
        <p className={s.count}>{k.total} possible, 1 chosen</p>
        <ol>{k.options.map((o, i) => (
          <li key={i} className={cx(i === k.chosen && s.pick)}>
            <Icon name={EVENT_ICON[o.type as EventType]} size={15} />
            <span><b>{NAMES[o.type] ?? o.type}</b> {o.who.slice(0, 2).map((w) => P(r, w).name).join(", ")}</span>
            <i style={{ width: `${Math.max(4, (o.score / best) * 100)}%` }} />
          </li>
        ))}</ol>
      </>}
    </section>
  );
}
