import { useContext, useMemo, useState, type CSSProperties, type PointerEvent } from "react";
import { annals, crownsOf, endOf, headsOf, landAt, landFrom } from "../sim/annals";
import { manner } from "../sim/nature";
import { called, H, P, yearOf } from "../sim/realm";
import type { Id, Realm } from "../sim/types";
import { Crest, houseColour, Icon, Portrait, Prose, Shield, useTitle } from "./bits";
import { Line, span, type Go } from "./Line";
import { When } from "./when";
import e from "./Epilogue.module.css";
import s from "./Houses.module.css";

const regions = (n: number) => (n === 0 ? "No land" : `${n} ${n === 1 ? "region" : "regions"}`);
const paint = (r: Realm, id: Id) => { const c = houseColour(H(r, id)); return { "--c": c.main, "--cd": c.dark, "--cl": c.light } as CSSProperties; };

/** How much land a house held, year by year, as a silhouette. */
function Land({ realm: r, id, from, to, top }: { realm: Realm; id: Id; from: number; to: number; top: number }) {
  const h = H(r, id), end = endOf(r, id), first = landFrom(r, id);
  let d = "", edge = "", was = 0;
  h.land.forEach((n, i) => {
    const x = i === 0 ? h.founded : first + i * 12;
    if (n !== was || i === 0) { edge += `${edge ? `H${x}` : `M${x} ${top - n}`}V${top - n}`; was = n; }
  });
  if (edge) { edge += `H${end}`; d = `${edge}V${top}H${h.founded}Z`; }
  return <svg className={s.land} viewBox={`${from} 0 ${Math.max(1, to - from)} ${top}`} preserveAspectRatio="none" aria-hidden="true"><path d={d} /><path d={edge} /></svg>;
}

/** Every house there ever was, side by side: how much it held, when it ruled, and where it went. */
export function Families({ realm: r, go }: { realm: Realm; go: Go }) {
  const name = useTitle(r);
  const top = useMemo(() => Math.max(1, ...r.houses.flatMap((h) => h.land)), [r]);
  const [at, setAt] = useState<{ id: Id; t: number } | null>(null), { peek } = useContext(When);
  const pos = (t: number) => `${(t / r.t) * 100}%`;
  const ticks = Array.from({ length: Math.floor(r.t / 600) + 1 }, (_, i) => i * 600);
  const point = (id: Id) => (q: PointerEvent<HTMLElement>) => { const b = q.currentTarget.getBoundingClientRect(); const t = Math.max(0, Math.min(r.t, ((q.clientX - b.left) / b.width) * r.t)); setAt({ id, t }); peek(Math.floor(t / 12) * 12); };
  const lead = at && headsOf(r, at.id).find((x) => at.t >= x.from && at.t < x.to), here = at !== null && at.t >= H(r, at.id).founded && at.t <= endOf(r, at.id);
  return (
    <div className={s.families} onPointerLeave={() => { setAt(null); peek(null); }}>
      <div className={s.years} aria-hidden="true">{ticks.map((t) => <span key={t} style={{ left: pos(t) }}>{yearOf(r, t)}</span>)}</div>
      <ul>
        {r.houses.map((h) => {
          const crowns = crownsOf(r, h.id);
          return (
            <li key={h.id} style={paint(r, h.id)}>
              <button onClick={() => go.house(h.id)} aria-label={`${h.name}, ${span(yearOf(r, h.founded), yearOf(r, endOf(r, h.id)))}${crowns.length ? `, ${crowns.length} ${crowns.length === 1 ? "monarch" : "monarchs"}` : ""}`}>
                <span className={s.name}><Shield house={h} size={24} /><b>{h.name}</b></span>
                <span className={s.plot} onPointerMove={point(h.id)}>
                  {ticks.map((t) => <u key={t} style={{ left: pos(t) }} />)}
                  <Land realm={r} id={h.id} from={0} to={r.t} top={top} />
                  <i style={{ left: pos(h.founded), width: pos(endOf(r, h.id) - h.founded) }} />
                  {crowns.map((x) => <i key={x.from} className={s.gold} style={{ left: pos(x.from), width: pos(x.to - x.from) }} />)}
                  {h.joined !== null && <span className={s.into} style={{ left: pos(h.fallen!) }}><Shield house={H(r, h.joined)} size={15} /></span>}
                  {at && <s style={{ left: pos(at.t) }} />}
                  {at?.id === h.id && here && <em style={at.t > r.t * 0.6 ? { right: `calc(100% - ${pos(at.t)} + 8px)` } : { left: `calc(${pos(at.t)} + 8px)` }}><b>{yearOf(r, Math.floor(at.t))}</b> {lead ? `${name(lead.who)}, ` : ""}{lead ? regions(landAt(r, h.id, at.t)).toLowerCase() : regions(landAt(r, h.id, at.t))}</em>}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** One house, from one end to the other. */
export function House({ realm: r, id, go, onClose }: { realm: Realm; id: Id; go: Go; onClose: () => void }) {
  const name = useTitle(r), { peek } = useContext(When);
  const h = H(r, id), a = useMemo(() => annals(r, id), [r, id]), end = endOf(r, id), top = Math.max(1, ...h.land), peak = h.land.indexOf(top);
  const first = Math.max(0, a.marks.findIndex((m) => m.type === "coronation" && m.houses[0] === id));
  const ruled = new Set(a.crowns.map((x) => x.who)), at = landFrom(r, id) + peak * 12, k = (at - h.founded) / Math.max(12, end - h.founded);
  const kin: [string, Id[]][] = [["Came from", a.parent !== null ? [a.parent] : []], ["Split into", a.branches], ["Took in", a.took], ["Became", h.joined !== null ? [h.joined] : []], ["Feuds", a.foes]];
  return (
    <article className={e.life} style={paint(r, id)} aria-label={h.name}>
      <header>
        <Shield house={h} size={92} />
        <div>
          <h2>{h.name}</h2>
          <p className={e.when}><b>{span(yearOf(r, h.founded), yearOf(r, end))}</b>{a.crowns.length > 0 && <span><Icon name="crown" size={15} />{a.crowns.length}</span>}</p>
          <div className={e.traits}>{manner(h, 3).map((t) => <span key={t.label}>{t.label}</span>)}</div>
        </div>
        <button className={e.close} onClick={onClose} aria-label="Back to everyone"><svg width="14" height="14" viewBox="0 0 12 12"><path d="M1 1l10 10M11 1L1 11" stroke="currentColor" strokeWidth="2.2" /></svg></button>
      </header>
      <div className={e.who}>
        <p className={e.about}><Prose realm={r} text={a.story} onPick={go.who} onHouse={go.house} /></p>
        <div className={e.kin}>{kin.filter(([, xs]) => xs.length > 0).map(([label, xs]) => <div key={label}><span>{label}</span>{xs.map((x) => <span key={x} className={s.other}><Crest realm={r} id={x} size={30} onHouse={go.house} /></span>)}</div>)}</div>
      </div>
      {a.marks.length > 0 && <Line realm={r} from={h.founded} to={end} first={first} go={go} crowns={a.crowns} marks={a.marks.map((m) => ({ e: m, under: `${yearOf(r, m.t)}`, label: `${yearOf(r, m.t)}` }))}>
        {h.land.some((n) => n > 0) && <div className={s.held}>
          <Land realm={r} id={id} from={h.founded} to={Math.max(end, h.founded + 12)} top={top} />
          <b style={k > 0.75 ? { right: `${(1 - k) * 100}%` } : { left: `${Math.max(0, k) * 100}%` }}>{regions(top)}</b>
        </div>}
      </Line>}
      <ol className={s.led} aria-label="Everybody who led it" style={{ "--row": Math.ceil(a.heads.length / Math.ceil(a.heads.length / 12)) } as CSSProperties}>
        {a.heads.map((x) => <li key={x.from} onMouseEnter={() => peek(x.from)} onMouseLeave={() => peek(null)}><Portrait realm={r} id={x.who} size={52} expr="calm" crown={ruled.has(x.who)} label={called(P(r, x.who))} onPick={go.who} /><b>{name(x.who)}</b><span>{span(yearOf(r, x.from), yearOf(r, x.to))}</span></li>)}
      </ol>
    </article>
  );
}
