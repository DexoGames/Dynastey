import type { Player } from "../player";
import { PURSE } from "../sim/meddle";
import { H, P, yearOf } from "../sim/realm";
import type { Id } from "../sim/types";
import { colourOf, Icon, Portrait, Shield } from "./bits";
import s from "./Epilogue.module.css";

/** The curtain: every head that wore it, and the stories nobody planned. */
export function Epilogue({ player, onNew, onPick }: { player: Player; onNew: () => void; onPick: (id: Id) => void }) {
  const r = player.realm;
  const sagas = [...r.sagas].sort((a, b) => b.size + b.events.length * 0.2 - a.size - a.events.length * 0.2 || a.t - b.t);
  // The biggest stories, but no more than two of a kind and never the same title twice.
  const kinds = new Map<string, number>(), titles = new Set<string>();
  const top = sagas.filter((g) => {
    const k = g.key.split("-")[0], n = kinds.get(k) ?? 0;
    if (n >= 2 || titles.has(g.title)) return false;
    kinds.set(k, n + 1);
    titles.add(g.title);
    return true;
  }).slice(0, 8);
  // What the audience did to them all.
  const h = player.hand, dead = [...new Set(player.told.filter((e) => e.how && player.blame.has(e.id)).map((e) => e.who[0]))];
  return (
    <section className={s.end} aria-label="Epilogue">
      <h2>{r.name}, {r.startYear}-{yearOf(r)}</h2>
      <ol className={s.heads}>
        {r.reigns.map((x, i) => (
          <li key={i}><Portrait realm={r} id={x.who} size={64} crown expr="calm" onPick={onPick} /><b style={{ color: colourOf(r, x.who).light }}>{P(r, x.who).name}</b><span>{x.epithet ?? ""}</span></li>
        ))}
      </ol>
      {(h.sent > 0 || h.purse !== PURSE) && <div className={s.yours}>
        {h.sent > 0 && <p title="Letters sent"><Icon name="raven" size={24} />{h.sent}</p>}
        {dead.length > 0 && <p title="Dead because of you"><Icon name="skull" size={22} />{dead.slice(0, 8).map((id) => <Portrait key={id} realm={r} id={id} size={34} onPick={onPick} />)}{dead.length > 8 && <span>+{dead.length - 8}</span>}</p>}
        <p title="Your coins" className={s.gold}><Icon name="coin" size={22} />{h.purse}</p>
      </div>}
      <ul className={s.sagas}>
        {top.map((g) => <li key={g.id}><div>{!g.who.length && g.houses.slice(0, 2).map((h) => <Shield key={h} house={H(r, h)} size={28} />)}{g.who.slice(0, 3).map((id) => <Portrait key={id} realm={r} id={id} size={30} />)}</div><b>{g.title}</b><span>{yearOf(r, g.t)}</span></li>)}
      </ul>
      <div className={s.go}><button className={s.main} onClick={onNew}>New realm</button><button onClick={() => player.goOn()}>Keep watching</button></div>
    </section>
  );
}
