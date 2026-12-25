import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import type { Player } from "../player";
import { DEATH_ICON, EVENT_ICON } from "../stage/icons";
import { biography } from "../sim/biography";
import { kin, moments, records, stories, type Feat, type Story } from "../sim/legend";
import { PURSE } from "../sim/meddle";
import { roman } from "../sim/names";
import { called, H, P, traitsOf, yearOf } from "../sim/realm";
import type { Happening, Id, Realm } from "../sim/types";
import { colourOf, cx, Icon, Portrait, Prose, Shield } from "./bits";
import s from "./Epilogue.module.css";

const iconOf = (e: Happening) => (e.how ? DEATH_ICON[e.how] : EVENT_ICON[e.type]);
const span = (a: number, b: number) => (a === b ? `${a}` : `${a}-${b}`);

/** The curtain: every head that wore it, and the stories nobody planned. */
export function Epilogue({ player, onNew }: { player: Player; onNew: () => void }) {
  const r = player.realm, [open, setOpen] = useState<Id | null>(null), box = useRef<HTMLElement>(null);
  const feats = useMemo(() => records(r), [r, r.t]), best = useMemo(() => stories(r, null, 6), [r, r.t]);
  // What the audience did to them all.
  const h = player.hand, dead = [...new Set(player.told.filter((e) => e.how && player.blame.has(e.id)).map((e) => e.who[0]))];
  const heads = r.reigns.filter((x, i) => r.reigns.findIndex((y) => y.who === x.who) === i);
  useEffect(() => { box.current?.scrollTo({ top: 0 }); }, [open]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (open === null) return;
      if (e.key === "Escape") return setOpen(null);
      const at = heads.findIndex((x) => x.who === open), to = e.key === "ArrowRight" ? at + 1 : e.key === "ArrowLeft" ? at - 1 : -1;
      if (at >= 0 && heads[to]) setOpen(heads[to].who);
    };
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  });
  return (
    <section className={cx(s.end, open !== null && s.reading)} aria-label="Epilogue" ref={box}>
      {open === null && <h2>{r.name}, {r.startYear}-{yearOf(r)}</h2>}
      <ol className={s.heads}>
        {(open === null ? r.reigns : heads).map((x, i) => (
          <li key={i} className={cx(open === x.who && s.here)}><Portrait realm={r} id={x.who} size={open === null ? 64 : 40} crown expr="calm" onPick={(id) => setOpen(id === open ? null : id)} />{open === null && <><b style={{ color: colourOf(r, x.who).light }}>{P(r, x.who).name}</b><span>{x.epithet ?? ""}</span></>}</li>
        ))}
      </ol>
      {open !== null ? <Life key={open} realm={r} id={open} onPick={setOpen} onClose={() => setOpen(null)} /> : <>
        {(h.sent > 0 || h.purse !== PURSE || h.score[0] + h.score[1] > 0) && <div className={s.yours}>
          {h.sent > 0 && <p title="Letters sent"><Icon name="raven" size={24} />{h.sent}</p>}
          {dead.length > 0 && <p title="Dead because of you"><Icon name="skull" size={22} />{dead.slice(0, 8).map((id) => <Portrait key={id} realm={r} id={id} size={34} onPick={setOpen} />)}{dead.length > 8 && <span>+{dead.length - 8}</span>}</p>}
          {h.score[0] + h.score[1] > 0 && <p title="Bets won">{h.score[0]} of {h.score[0] + h.score[1]} bets won</p>}
          <p title="Your coins" className={s.gold}><Icon name="coin" size={22} />{h.purse}</p>
        </div>}
        <Feats realm={r} feats={feats} onPick={setOpen} />
        <Shelf realm={r} list={best} onPick={setOpen} />
      </>}
      <div className={s.go}><button className={s.main} onClick={onNew}>New realm</button><button onClick={() => player.goOn()}>Keep watching</button></div>
    </section>
  );
}

function Feats({ realm: r, feats, onPick }: { realm: Realm; feats: Feat[]; onPick: (id: Id) => void }) {
  return (
    <ul className={s.feats}>
      {feats.map((f) => (
        <li key={f.label}>
          <span>{f.label}</span>
          <div>{f.who !== undefined ? <Portrait realm={r} id={f.who} size={52} expr="calm" crown={P(r, f.who).crowned !== null} onPick={onPick} /> : f.houses!.map((h) => <Shield key={h} house={H(r, h)} size={f.houses!.length > 1 ? 38 : 46} />)}</div>
          <b>{f.who !== undefined ? P(r, f.who).name : f.houses!.map((h) => H(r, h).name).join(" and ")}</b>
          <em>{f.value}</em>
        </li>
      ))}
    </ul>
  );
}

/** Closed, it is a shelf of titles. Any of them can be taken down and read. */
function Shelf({ realm: r, list, onPick }: { realm: Realm; list: Story[]; onPick: (id: Id) => void }) {
  const [open, setOpen] = useState(0);
  return (
    <ul className={s.shelf}>
      {list.map((g, i) => (
        <li key={g.title} className={cx(open === i && s.out)}>
          <button className={s.spine} onClick={() => setOpen(open === i ? -1 : i)} aria-expanded={open === i}>
            <span>{g.who.map((id) => <Portrait key={id} realm={r} id={id} size={32} expr="calm" />)}</span><b>{g.title}</b><i>{span(yearOf(r, g.beats[0].t), yearOf(r, g.beats[g.beats.length - 1].t))}</i>
          </button>
          {open === i && <Beats realm={r} beats={g.beats} onPick={onPick} />}
        </li>
      ))}
    </ul>
  );
}

function Beats({ realm: r, beats, onPick }: { realm: Realm; beats: Happening[]; onPick: (id: Id) => void }) {
  return (
    <ol className={s.beats}>
      {beats.map((e, i) => <li key={e.id}><i>{i === 0 || yearOf(r, beats[i - 1].t) !== yearOf(r, e.t) ? yearOf(r, e.t) : ""}</i><span><Icon name={iconOf(e)} size={13} /></span><p><Prose realm={r} text={e.text} onPick={onPick} /></p></li>)}
    </ol>
  );
}

/** Keeps marks in order and off each other, moving them as little as it can. */
function spread(at: number[], gap: number, width: number): number[] {
  const x = [...at];
  for (let i = 1; i < x.length; i++) x[i] = Math.max(x[i], x[i - 1] + gap);
  for (let i = x.length - 1; i >= 0; i--) x[i] = Math.min(x[i], i === x.length - 1 ? width : x[i + 1] - gap);
  return x;
}

/** One person, from one end to the other. */
function Life({ realm: r, id, onPick, onClose }: { realm: Realm; id: Id; onPick: (id: Id) => void; onClose: () => void }) {
  const p = P(r, id), c = colourOf(r, id), reigns = r.reigns.filter((x) => x.who === id), end = p.died ?? r.t, long = Math.max(12, end - p.born);
  const [marks, tales, about, family] = useMemo(() => [moments(r, id), stories(r, id), biography(r, id, r.log.filter((e) => !e.quiet)), kin(r, id)], [r, id]);
  const first = Math.max(0, marks.findIndex((m) => m.e.type === "coronation" && m.e.who[0] === id));
  const [at, setAt] = useState(first), now = marks[at];
  const track = useRef<HTMLDivElement>(null), [wide, setWide] = useState(900);
  useLayoutEffect(() => {
    const fit = () => { if (track.current) setWide(track.current.clientWidth); };
    fit();
    addEventListener("resize", fit);
    return () => removeEventListener("resize", fit);
  }, []);
  const spots = spread(marks.map((m) => ((m.e.t - p.born) / long) * wide), wide < 600 ? 31 : 40, wide);
  const pos = (t: number) => `${Math.max(0, Math.min(100, ((t - p.born) / long) * 100))}%`;
  const name = p.crowned !== null ? `${p.sex === "f" ? "Queen" : "King"} ${p.name}${p.regnal > 1 ? ` ${roman(p.regnal)}` : ""}` : called(p);
  const epithet = reigns.find((x) => x.epithet)?.epithet ?? p.epithet;
  const face = (q: Id, size: number) => <Portrait key={q} realm={r} id={q} size={size} expr="calm" crown={P(r, q).crowned !== null} onPick={onPick} />;
  return (
    <article className={s.life} style={{ "--c": c.main, "--cd": c.dark, "--cl": c.light } as CSSProperties} aria-label={name}>
      <header>
        <Portrait realm={r} id={id} size={112} crown={p.crowned !== null} expr="calm" />
        <div>
          <h2>{name}</h2>
          {epithet && <em>{epithet}</em>}
          <p className={s.when}><Shield house={H(r, p.house)} size={22} /><b>{H(r, p.house).name}</b>{reigns.map((x) => <span key={x.start}><Icon name="crown" size={15} />{span(yearOf(r, x.start), yearOf(r, x.end ?? r.t))}</span>)}</p>
          <div className={s.traits}>{traitsOf(p, 4).map((t) => <span key={t.label}>{t.label}</span>)}</div>
        </div>
        <button className={s.close} onClick={onClose} aria-label="Back to everyone"><svg width="14" height="14" viewBox="0 0 12 12"><path d="M1 1l10 10M11 1L1 11" stroke="currentColor" strokeWidth="2.2" /></svg></button>
      </header>
      <div className={s.who}>
        <p className={s.about}><Prose realm={r} text={about} onPick={onPick} /></p>
        <div className={s.kin}>
          {family.parents.length > 0 && <div><span>Parents</span>{family.parents.map((q) => face(q, 38))}</div>}
          {family.spouses.length > 0 && <div><span>Married</span>{family.spouses.map((q) => face(q, 38))}</div>}
          {family.children.length > 0 && <div><span>Children</span>{family.children.map((q) => face(q, 38))}</div>}
        </div>
      </div>
      {marks.length > 0 && <div className={s.line}>
        <div className={s.track} ref={track}>
          {reigns.map((x) => <i key={x.start} style={{ left: pos(x.start), right: `calc(100% - ${pos(x.end ?? r.t)})` }} />)}
          {marks.map((m, i) => <button key={m.e.id} className={cx(i === at && s.on)} style={{ left: spots[i] }} onClick={() => setAt(i)} onMouseEnter={() => setAt(i)} onFocus={() => setAt(i)} aria-label={`${yearOf(r, m.e.t)}, aged ${m.age}`}><Icon name={iconOf(m.e)} size={17} /><small>{m.age}</small></button>)}
        </div>
        {now && <p><b>{yearOf(r, now.e.t)}</b><span><Prose realm={r} text={now.e.text} onPick={onPick} /></span></p>}
      </div>}
      {tales.length > 0 && <div className={s.tales}>
        {tales.map((g) => <section key={g.title}><h3><span>{g.who.slice(1, 3).map((q) => face(q, 36))}</span>{g.title}</h3><Beats realm={r} beats={g.beats} onPick={onPick} /></section>)}
      </div>}
    </article>
  );
}
