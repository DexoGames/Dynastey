import { memo, useState, type CSSProperties, type ReactNode } from "react";
import type { Player } from "../player";
import { DEATH_ICON, EVENT_ICON } from "../stage/icons";
import { crownOver } from "../sim/land";
import { H, livingHouses, P, yearOf } from "../sim/realm";
import type { Happening, Id, Realm, Thread, Word } from "../sim/types";
import { colourOf, cx, Icon, Portrait, Prose, Shield } from "./bits";
import s from "./Side.module.css";

interface Props { player: Player; onPick: (id: Id) => void; onSee: (e: Happening) => void; onWrite: (w: Word) => void; map: ReactNode }

export function Side({ player, onPick, onSee, onWrite, map }: Props) {
  const r = player.realm, st = player.stage;
  const order: Thread["kind"][] = ["war", "schism", "claim", "plot", "sway", "illness", "prophecy", "courtship", "affair", "regency", "betrothal"];
  const open = r.threads.filter((t) => order.includes(t.kind) && !(t.kind === "sway" && !t.shown) && !st?.hiddenThreads.has(t.id) && !(t.kind === "regency" && P(r, t.regent).standing !== "free") && !(t.kind === "schism" && (r.monarch === null || r.threads.some((w) => w.kind === "war" && w.sides.some((x) => x.claimant === t.king))))).sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind) || b.progress - a.progress).slice(0, 5);
  const known = player.ready ? player.known() : [];
  return (
    <aside className={s.side} aria-label="Chronicle">
      {map}
      {open.length > 0 && <ul className={s.open} aria-label="Unfolding">{open.map((t) => { const w = known.find((x) => "thread" in x && x.thread === t.id); return <Brewing key={t.id} realm={r} t={t} onPick={onPick} onWrite={w && (() => onWrite(w))} />; })}</ul>}
      {/* What is on screen as a caption joins the record once it has been said. */}
      <Log realm={r} blame={player.blame} told={player.told} n={player.told.length - (player.now ? 1 : 0)} onPick={onPick} onSee={onSee} />
    </aside>
  );
}

/** A plotline in progress: who, how far along, and at whom. */
function Brewing({ realm, t, onPick, onWrite }: { realm: Realm; t: Thread; onPick: (id: Id) => void; onWrite?: () => void }) {
  const quill = onWrite && <button className={s.quill} onClick={onWrite} aria-label="Tell somebody" title="Tell somebody"><Icon name="raven" size={18} /></button>;
  const face = (id: Id, expr?: "sly" | "love" | "ill" | "angry") => <Portrait realm={realm} id={id} size={34} expr={expr} onPick={onPick} />;
  const pct = `${Math.round(Math.min(1, t.progress) * 100)}%`;
  switch (t.kind) {
    case "plot": return <li className={s.brew} title={`${P(realm, t.by).name} is plotting against ${P(realm, t.victim).name}`}>{face(t.by, "sly")}{t.allies.map((a) => <span key={a} className={s.ally}>{face(a, "sly")}</span>)}<span className={s.creep}><i style={{ width: pct }} /><b style={{ left: pct }}><Icon name="dagger" size={17} /></b></span>{face(t.victim)}{quill}</li>;
    case "claim": return <li className={s.brew} title={`${P(realm, t.by).name} wants ${P(realm, t.against).name}'s crown`}>{face(t.by, "sly")}<span className={s.climb} style={{ "--c": colourOf(realm, t.by).main } as CSSProperties}><i style={{ width: pct }} />{t.backers.slice(0, 4).map((h) => <Shield key={h} house={H(realm, h)} size={15} />)}</span><Portrait realm={realm} id={t.against} size={34} crown onPick={onPick} />{quill}</li>;
    case "sway": return t.shown ? <li className={s.brew} title={`${P(realm, t.by).name} rules through ${P(realm, t.over).name}`}>{face(t.by, "sly")}<span className={s.puppet} style={{ "--c": colourOf(realm, t.by).main } as CSSProperties}><i style={{ width: pct }} /><Icon name="strings" size={22} /></span><Portrait realm={realm} id={t.over} size={34} crown onPick={onPick} />{quill}</li> : null;
    case "betrothal": return <li className={s.brew} title={`${P(realm, t.a).name} is promised to ${P(realm, t.b).name}`}>{face(t.a)}<span className={s.vow} style={{ "--c": colourOf(realm, t.a).main, "--c2": colourOf(realm, t.b).main } as CSSProperties}><Icon name="ring" size={18} /></span>{face(t.b)}</li>;
    case "courtship": {
      const x = [...t.suitors].sort((a, b) => b.score - a.score);
      return <li className={s.brew} title={`Courting ${P(realm, t.target).name}`}><span className={s.stack}>{x.map((q) => <span key={q.who} className={s.lane}><Portrait realm={realm} id={q.who} size={x.length > 1 ? 26 : 34} expr="love" onPick={onPick} /><span className={s.court} style={{ "--c": colourOf(realm, q.who).main } as CSSProperties}><i style={{ width: `${Math.min(1, q.score) * 100}%` }} /><b style={{ left: `${Math.min(1, q.score) * 100}%` }}><Icon name="heart" size={15} /></b></span></span>)}</span>{face(t.target)}</li>;
    }
    case "affair": return <li className={s.brew} title={`${P(realm, t.a).name} and ${P(realm, t.b).name}, in secret`}>{face(t.a, "love")}<span className={s.secret}><Icon name="mask" size={18} /></span>{face(t.b, "love")}{quill}</li>;
    case "illness": return <li className={s.brew} title={`${P(realm, t.who).name} is ill`}>{face(t.who, "ill")}<span className={s.life}><i style={{ width: `${100 - Math.min(1, t.progress) * 100}%` }} /></span><Icon name="candle" size={20} /></li>;
    case "regency": return <li className={s.brew} title={`${P(realm, t.regent).name} rules for ${P(realm, t.child).name}`}>{face(t.regent)}<span className={s.grow}><i style={{ width: pct }} /></span>{face(t.child)}</li>;
    case "war": {
      const sum = t.sides.reduce((n, x) => n + x.str, 0);
      return <li className={cx(s.brew, s.war)} title="War">{t.sides.map((x) => <span key={x.claimant} className={s.host} style={{ flexGrow: x.str / sum + 0.25, "--c": colourOf(realm, x.claimant).main } as CSSProperties}>{face(x.claimant, "angry")}<span>{x.houses.filter((h) => h !== P(realm, x.claimant).house).map((h) => <Shield key={h} house={H(realm, h)} size={16} />)}</span></span>)}</li>;
    }
    case "schism": {
      const king = realm.monarch!, mine = livingHouses(realm).filter((h) => h.id !== P(realm, king).house && !crownOver(realm, h.id)).map((h) => h.id);
      const camp = (id: Id, hs: Id[]) => <span key={id} className={s.host} style={{ flexGrow: hs.length + 1, "--c": colourOf(realm, id).main } as CSSProperties}><Portrait realm={realm} id={id} size={34} crown onPick={onPick} /><span>{hs.map((h) => <Shield key={h} house={H(realm, h)} size={16} />)}</span></span>;
      return <li className={cx(s.brew, s.war, s.split)} title="Two crowns">{camp(king, mine)}{camp(t.king, t.houses.filter((h) => h !== P(realm, t.king).house))}</li>;
    }
    case "prophecy": return <li className={cx(s.brew, s.omen)}><Icon name="eye" size={20} /><p><Prose realm={realm} text={t.text} onPick={onPick} /></p></li>;
    default: return null;
  }
}

const Log = memo(function Log({ realm, told, n, blame, onPick, onSee }: { realm: Realm; blame: Map<Id, number>; told: Happening[]; n: number; onPick: (id: Id) => void; onSee: (e: Happening) => void }) {
  const [open, setOpen] = useState<Id | null>(null);
  const list = told.slice(Math.max(0, n - 90), n).reverse();
  let year = -1;
  return (
    <ol className={s.log}>
      {list.map((e) => {
        const y = yearOf(realm, e.t), head = y !== year;
        year = y;
        return (
          <li key={e.id} className={cx(s.entry, e.heat >= 6.4 && s.big, e.secret && s.hush, e.heat < 2 && s.small)}>
            {head && <span className={s.year}>{y}</span>}
            <Entry realm={realm} e={e} mine={blame.has(e.id)} onPick={onPick} open={open === e.id} onOpen={() => { setOpen(open === e.id ? null : e.id); onSee(e); }} />
            {open === e.id && e.causes.length > 0 && <Causes realm={realm} e={e} depth={0} onPick={onPick} onSee={onSee} seen={new Set([e.id])} />}
          </li>
        );
      })}
    </ol>
  );
}, (a, b) => a.n === b.n && a.realm === b.realm);

function Entry({ realm, e, mine, onPick, onOpen, open }: { realm: Realm; e: Happening; mine: boolean; onPick: (id: Id) => void; onOpen: () => void; open: boolean }) {
  const c = e.who.length ? colourOf(realm, e.who[0]).main : "#55504a";
  return (
    <div className={s.row} style={{ "--c": c } as CSSProperties}>
      <button className={s.mark} onClick={onOpen} aria-expanded={open} aria-label={e.causes.length ? "Show what led to this" : "Show on the tree"} title={e.causes.length ? "What led to this?" : undefined}>
        <Icon name={e.how ? DEATH_ICON[e.how] : EVENT_ICON[e.type]} size={16} />
        {e.causes.length > 0 && <i>{e.causes.length}</i>}
        {mine && e.type !== "raven" && <b title="Your doing"><Icon name="raven" size={13} /></b>}
      </button>
      <div>
        {e.title && e.type !== "newhouse" && e.type !== "cadet" && <h3>{e.title}</h3>}
        <p><Prose realm={realm} text={e.text} onPick={onPick} /></p>
      </div>
    </div>
  );
}

/** Follow the thread back: every event remembers what it grew out of. */
function Causes({ realm, e, depth, onPick, onSee, seen }: { realm: Realm; e: Happening; depth: number; onPick: (id: Id) => void; onSee: (e: Happening) => void; seen: Set<Id> }) {
  if (depth > 5) return null;
  return (
    <ul className={s.causes}>
      {e.causes.filter((c) => !seen.has(c)).slice(-3).map((c) => {
        seen.add(c);
        const x = realm.log[c];
        return (
          <li key={c}>
            <button className={s.causeYear} onClick={() => onSee(x)}>{yearOf(realm, x.t)}</button>
            <p><Prose realm={realm} text={x.text} onPick={onPick} /></p>
            {x.causes.length > 0 && <Causes realm={realm} e={x} depth={depth + 1} onPick={onPick} onSee={onSee} seen={seen} />}
          </li>
        );
      })}
    </ul>
  );
}
