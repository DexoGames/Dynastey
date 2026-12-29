import { memo, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { best as bestBut } from "../account/stats";
import { LIMIT, type Player } from "../player";
import { biography, deed } from "../sim/biography";
import { movers, type Mover } from "../sim/influence";
import { kin, moments, records, stories, type Feat, type Story } from "../sim/legend";
import { roman } from "../sim/names";
import { called, H, P, traitsOf, yearOf } from "../sim/realm";
import type { Happening, Id, Realm } from "../sim/types";
import { colourOf, Crest, cx, Icon, Portrait, Prose, Shield, useTitle } from "./bits";
import { Families, House } from "./Houses";
import { iconOf } from "../stage/icons";
import { Line, span, type Go } from "./Line";
import { When } from "./when";
import s from "./Epilogue.module.css";

/** From when to when, or only since when if they are still about. */
const lived = (r: Realm, id: Id) => { const p = P(r, id); return p.died === null ? `Born ${yearOf(r, p.born)}` : span(yearOf(r, p.born), yearOf(r, p.died)); };

/** The curtain: every head that wore it, and the stories nobody planned. */
export type Page = { who: Id } | { house: Id } | null;
export const Epilogue = memo(function Epilogue({ player, open, setOpen, away, onTree, onNew }: { player: Player; /** The person or the house being read about. */ open: Page; setOpen: (to: Page) => void; /** They are looking at the tree behind it. */ away: boolean; onTree: (who: Id | null) => void; onNew: () => void }) {
  const r = player.realm, name = useTitle(r), box = useRef<HTMLElement>(null), { peek } = useContext(When);
  const who = open && "who" in open ? open.who : null, house = open && "house" in open ? open.house : null;
  const feats = useMemo(() => records(r), [r, r.t]), best = useMemo(() => stories(r, null, 6), [r, r.t]), moved = useMemo(() => movers(r), [r, r.t]);
  // What the audience did to them all.
  const h = player.hand, dead = [...new Set(player.told.filter((e) => e.how && player.blame.has(e.id)).map((e) => e.who[0]))];
  const bets = h.score[0] + h.score[1], won = h.won ?? 0, record = useMemo(() => bestBut(player.id), [player]);
  const heads = r.reigns.filter((x, i) => r.reigns.findIndex((y) => y.who === x.who) === i);
  // Coming back to the front, find the same place again.
  const place = useRef(0);
  const turn = (to: typeof open) => { peek(null); if (open === null) place.current = box.current?.scrollTop ?? 0; setOpen(to); };
  const go: Go = { who: (id) => turn({ who: id }), house: (id) => turn({ house: id }) };
  // A page that is only a little too tall for the window is drawn that much smaller, instead of scrolling by a sliver.
  useLayoutEffect(() => {
    const el = box.current, page = el?.querySelector("article");
    if (!el || !page) return;
    const fit = () => {
      page.style.zoom = "";
      if (innerWidth <= 900) return;
      const tall = page.getBoundingClientRect().height, over = el.scrollHeight - el.clientHeight;
      if (over <= 0 || over > tall * 0.15) return;
      let z = (tall - over) / tall;
      for (let i = 0; i < 4; i++, z -= 0.01) { page.style.zoom = z.toFixed(3); if (el.scrollHeight <= el.clientHeight) return; }
      page.style.zoom = "";
    };
    let on = true;
    fit();
    void document.fonts?.ready.then(() => { if (on) fit(); });
    addEventListener("resize", fit);
    return () => { on = false; removeEventListener("resize", fit); };
  }, [open]);
  useLayoutEffect(() => { box.current?.scrollTo({ top: open === null ? place.current : 0 }); }, [open]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (open === null || away) return;
      if (e.key === "Escape") return setOpen(null);
      const row = house !== null ? r.houses.map((h) => h.id) : heads.map((x) => x.who), at = row.indexOf((house ?? who)!), to = row[e.key === "ArrowRight" ? at + 1 : e.key === "ArrowLeft" ? at - 1 : -1];
      if (at >= 0 && to !== undefined) setOpen(house !== null ? { house: to } : { who: to });
    };
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  });
  return (
    <section className={cx(s.end, open !== null && s.reading, away && s.away)} aria-label="Epilogue" aria-hidden={away} ref={box}>
      {open === null && <h2>{r.name}, <span>{r.startYear}-{yearOf(r)}</span></h2>}
      {house !== null ? <ol className={s.heads}>{r.houses.map((h) => <li key={h.id} className={cx(house === h.id && s.here)}><Crest realm={r} id={h.id} size={34} onHouse={(id) => (id === house ? setOpen(null) : go.house(id))} /></li>)}</ol> : <ol className={s.heads}>
        {(open === null ? r.reigns : heads).map((x, i) => (
          <li key={i} className={cx(who === x.who && s.here)} onMouseEnter={() => peek(x.start)} onMouseLeave={() => peek(null)}><Portrait realm={r} id={x.who} size={open === null ? 64 : 40} crown expr="calm" onPick={(id) => (id === who ? setOpen(null) : go.who(id))} />{open === null && <><b style={{ color: colourOf(r, x.who).light }}>{name(x.who)}</b><span>{x.epithet ?? ""}</span></>}</li>
        ))}
      </ol>}
      {who !== null ? <Life key={who} realm={r} id={who} go={go} onTree={() => onTree(who)} onClose={() => setOpen(null)} /> : house !== null ? <House key={house} realm={r} id={house} go={go} onClose={() => setOpen(null)} /> : <>
        {bets > 0 && h.won !== undefined && <div className={s.won}>
          <p><Icon name="coin" size={34} /><b>{won.toLocaleString("en-GB")}</b> won</p>
          <span>{h.score[0]} of {bets} {bets === 1 ? "bet" : "bets"} went your way</span>
          {record !== null && <em className={cx(won > record && s.top)}>{won > record ? "Your best yet" : `Your best is ${record.toLocaleString("en-GB")}`}</em>}
        </div>}
        {(h.sent > 0 || dead.length > 0) && <div className={s.yours}>
          {h.sent > 0 && <p title="Letters sent"><Icon name="raven" size={24} />{h.sent}</p>}
          {dead.length > 0 && <p title="Dead because of you"><Icon name="skull" size={22} />{dead.slice(0, 8).map((id) => <Portrait key={id} realm={r} id={id} size={34} onPick={go.who} />)}{dead.length > 8 && <span>+{dead.length - 8}</span>}</p>}
        </div>}
        <Feats realm={r} feats={feats} go={go} />
        {moved.length > 0 && <Movers realm={r} list={moved} go={go} />}
        <Families realm={r} go={go} />
        <Shelf realm={r} list={best} go={go} />
      </>}
      <div className={s.go}><button className={s.main} onClick={onNew}>New realm</button>{open === null && <button onClick={() => onTree(null)}>Family tree</button>}{r.t < LIMIT && <button onClick={() => player.goOn()}>Keep watching</button>}</div>
    </section>
  );
});

function Feats({ realm: r, feats, go }: { realm: Realm; feats: Feat[]; go: Go }) {
  const name = useTitle(r);
  return (
    <ul className={s.feats}>
      {feats.map((f) => (
        <li key={f.label}>
          <span>{f.label}</span>
          <div>{f.who !== undefined ? <Portrait realm={r} id={f.who} size={52} expr="calm" crown={P(r, f.who).crowned !== null} onPick={go.who} /> : f.houses!.map((h) => <Crest key={h} realm={r} id={h} size={f.houses!.length > 1 ? 38 : 46} onHouse={go.house} />)}</div>
          <b>{f.who !== undefined ? name(f.who) : f.houses!.map((h) => H(r, h).name).join(" and ")}</b>
          <em>{f.value}</em>
        </li>
      ))}
    </ul>
  );
}

/** The people who never wore it, and changed things anyway. */
function Movers({ realm: r, list, go }: { realm: Realm; list: Mover[]; go: Go }) {
  const name = useTitle(r), { peek } = useContext(When), full = (text: string) => text.replace(/\[p(\d+)\|[^\]]*\]/g, (_, id) => `[p${id}|${name(Number(id))}]`);
  return (
    <section className={s.movers}>
      <h3>Influential people</h3>
      <ul>
        {list.map(({ who, deeds }) => (
          <li key={who}>
            <Portrait realm={r} id={who} size={64} expr="calm" onPick={go.who} />
            <div>
              <p><button onClick={() => go.who(who)} style={{ color: colourOf(r, who).light }}>{name(who)}</button><i>{lived(r, who)}</i></p>
              {deeds.map((e) => <span key={e.id} onMouseEnter={() => peek(e.t)} onMouseLeave={() => peek(null)}><Icon name={iconOf(e)} size={14} /><em><Prose realm={r} text={full(deed(r, e, who)!)} onPick={go.who} onHouse={go.house} /></em></span>)}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Closed, it is a shelf of titles. Any of them can be taken down and read. */
function Shelf({ realm: r, list, go }: { realm: Realm; list: Story[]; go: Go }) {
  const [open, setOpen] = useState(0);
  return (
    <ul className={s.shelf}>
      {list.map((g, i) => (
        <li key={g.title} className={cx(open === i && s.out)}>
          <button className={s.spine} onClick={() => setOpen(open === i ? -1 : i)} aria-expanded={open === i}>
            <span>{g.who.map((id) => <Portrait key={id} realm={r} id={id} size={32} expr="calm" />)}</span><b>{g.title}</b><i>{span(yearOf(r, g.beats[0].t), yearOf(r, g.beats[g.beats.length - 1].t))}</i>
          </button>
          {open === i && <Beats realm={r} beats={g.beats} go={go} />}
        </li>
      ))}
    </ul>
  );
}

function Beats({ realm: r, beats, go }: { realm: Realm; beats: Happening[]; go: Go }) {
  const { peek } = useContext(When);
  return (
    <ol className={s.beats}>
      {beats.map((e, i) => <li key={e.id} onMouseEnter={() => peek(e.t)} onMouseLeave={() => peek(null)}><i>{i === 0 || yearOf(r, beats[i - 1].t) !== yearOf(r, e.t) ? yearOf(r, e.t) : ""}</i><span><Icon name={iconOf(e)} size={13} /></span><p><Prose realm={r} text={e.text} onPick={go.who} onHouse={go.house} /></p></li>)}
    </ol>
  );
}

/** One person, from one end to the other. */
function Life({ realm: r, id, go, onTree, onClose }: { realm: Realm; id: Id; go: Go; onTree: () => void; onClose: () => void }) {
  const p = P(r, id), c = colourOf(r, id), reigns = r.reigns.filter((x) => x.who === id);
  const [marks, tales, about, family] = useMemo(() => [moments(r, id), stories(r, id), biography(r, id, r.log.filter((e) => !e.quiet)), kin(r, id)], [r, id]);
  const first = Math.max(0, marks.findIndex((m) => m.e.type === "coronation" && m.e.who[0] === id));
  const name = p.crowned !== null ? `${p.sex === "f" ? "Queen" : "King"} ${p.name}${p.regnal > 1 ? ` ${roman(p.regnal)}` : ""}` : called(p);
  const epithet = reigns.find((x) => x.epithet)?.epithet ?? p.epithet;
  const face = (q: Id, size: number) => <Portrait key={q} realm={r} id={q} size={size} expr="calm" crown={P(r, q).crowned !== null} onPick={go.who} />;
  return (
    <article className={s.life} style={{ "--c": c.main, "--cd": c.dark, "--cl": c.light } as CSSProperties} aria-label={name}>
      <header>
        <Portrait realm={r} id={id} size={112} crown={p.crowned !== null} expr="calm" />
        <div>
          <h2>{name}<small>{lived(r, id)}</small></h2>
          {epithet && <em>{epithet}</em>}
          <p className={s.when}><button className={s.home} onClick={() => go.house(p.house)}><Shield house={H(r, p.house)} size={22} /><b>{H(r, p.house).name}</b></button>{reigns.map((x) => <span key={x.start}><Icon name="crown" size={15} />{span(yearOf(r, x.start), yearOf(r, x.end ?? r.t))}</span>)}</p>
          <div className={s.traits}>{traitsOf(p, 4).map((t) => <span key={t.label}>{t.label}</span>)}</div>
        </div>
        <button className={s.close} onClick={onClose} aria-label="Back to everyone"><svg width="14" height="14" viewBox="0 0 12 12"><path d="M1 1l10 10M11 1L1 11" stroke="currentColor" strokeWidth="2.2" /></svg></button>
      </header>
      <div className={s.who}>
        <p className={s.about}><Prose realm={r} text={about} onPick={go.who} onHouse={go.house} /></p>
        <div className={s.kin}>
          {family.parents.length > 0 && <div><span>Parents</span>{family.parents.map((q) => face(q, 38))}</div>}
          {family.spouses.length > 0 && <div><span>Married</span>{family.spouses.map((q) => face(q, 38))}</div>}
          {family.children.length > 0 && <div><span>Children</span>{family.children.map((q) => face(q, 38))}</div>}
          <button className={s.tree} onClick={onTree}>Family tree</button>
        </div>
      </div>
      {marks.length > 0 && <Line realm={r} from={p.born} to={p.died ?? r.t} first={first} go={go} crowns={reigns.map((x) => ({ from: x.start, to: x.end ?? r.t }))}
        marks={marks.map((m) => ({ e: m.e, under: `${m.age}`, label: `${yearOf(r, m.e.t)}, aged ${m.age}` }))} />}
      {tales.length > 0 && <div className={s.tales}>
        {tales.map((g) => <section key={g.title}><h3><span>{g.who.slice(1, 3).map((q) => face(q, 36))}</span>{g.title}</h3><Beats realm={r} beats={g.beats} go={go} /></section>)}
      </div>}
    </article>
  );
}
