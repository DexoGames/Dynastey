import type { CSSProperties } from "react";
import { DEATH_ICON, iconOf } from "../stage/icons";
import { H, P, called, threadsOf, yearOf } from "../sim/realm";
import { words } from "../sim/meddle";
import type { Happening, Id, Question, Realm, Word } from "../sim/types";
import { betOn } from "../sim/bets";
import { isScene, type Player } from "../player";
import { colourOf, cx, houseColour, Icon, Portrait, Prose, Shield, Worn, useTitle } from "./bits";
import s from "./Scene.module.css";

interface Props { player: Player; realm: Realm; holder: Id | null; event: Happening | null; onPick: (id: Id) => void; onSkip: () => void; beside?: boolean; onWrite?: (w: Word) => void; onBet?: (q: Question) => void }

/** Small beats get a subtitle. Large ones get a title card cut for the occasion. */
export function Scene({ player, realm, holder, event: e, onPick, onSkip, beside, onWrite, onBet }: Props) {
  if (!e) return null;
  const w = onWrite && e.secret ? words(realm).find((x) => x.event === e.id) : undefined;
  const quill = w && <button className={s.quill} onClick={(q) => { q.stopPropagation(); onWrite!(w); }} aria-label="Tell somebody" title="Tell somebody"><Icon name="raven" size={24} /></button>;
  // A war or a new reign is a question, and this is the moment to answer it.
  const q = onBet && player.purse > 0 ? player.asking.find((a) => a.t === e.t && (a.q.kind === "war" ? e.type === "war" && a.q.cause === e.id : a.q.kind === "reign" && e.type === "coronation" && a.q.king === e.who[0]))?.q : undefined;
  const wager = q && !betOn(realm, q) && <button className={s.wager} onClick={(x) => { x.stopPropagation(); onBet!(q); }}><b>Bet</b></button>;
  if (!isScene(e)) {
    const icon = iconOf(e);
    return (
      <div className={cx(s.dock, beside && s.beside)} key={e.id}>
        <div className={cx(s.sub, e.secret && s.secret)}>
          <span className={s.chip}><Icon name={e.secret ? "mask" : icon} size={17} /></span>
          <p><Prose realm={realm} text={e.text} onPick={onPick} /></p>
          {quill}
        </div>
      </div>
    );
  }
  return <div className={cx(s.dock, beside && s.beside)} key={e.id} onClick={onSkip}><Card realm={realm} holder={holder} e={e} onPick={onPick} />{quill}{wager}</div>;
}

const COLD: Partial<Record<Happening["type"], string>> = {
  sway: "Behind the throne", puppet: "Who rules", outdone: "Replaced", defy: "No", reckon: "The bill", forge: "The ink is wet", fooled: "Made of paper", jealous: "Three people", choose: "One of them",
  raven: "A letter", found: "A letter is found", takeup: "Taken up", suspect: "The wrong name", confront: "Said out loud", ally: "Two of them now", mend: "Forgiven", amends: "Forgiven",
  murder: "Murder", wrongcup: "The wrong cup", execute: "The block", exposed: "Caught", annul: "Set aside", usurp: "Usurped", foiled: "Foiled",
  exile: "Banished", jail: "To the tower", escape: "Escaped", betray: "Betrayal", madness: "Madness", warend: "The war is over", death: "Dead", survived: "Missed", confess: "Confession", secede: "Two crowns", kneel: "One crown again", defect: "A change of flag", unbound: "Nobody's vassal", feud: "A feud", peace: "Peace", duke: "A new title", raid: "A raid", revolt: "Revolt", reveal: "The truth is out", pretender: "A stranger", abdicate: "The crown is put down", disinherit: "Cut off", haunt: "Haunted", blackmail: "A quiet word", duel: "A duel", pardon: "Forgiven", rebel: "Revolt", law: "A new law", lovechild: "Born in secret", ambush: "The doors are locked", challenge: "A challenge", deposed: "Dethroned", accord: "A bargain", oathbreak: "An oath broken", claim: "A better claim", jilt: "Jilted", inherit: "An inheritance", favourite: "The favourite", squabble: "Family", oath: "An oath", ward: "Hostage", rumour: "A rumour", owned: "Family", hint: "Curious",
};

function Card({ realm, holder, e, onPick }: { realm: Realm; holder: Id | null; e: Happening; onPick: (id: Id) => void }) {
  const name = useTitle(realm);
  const line = <p className={s.line}><Prose realm={realm} text={e.text} onPick={onPick} /></p>;
  const [a, b] = e.who;
  const A = a !== undefined ? P(realm, a) : null;
  const col = a !== undefined ? colourOf(realm, a) : null;
  const tint = { "--c": col?.main ?? "#e8b923", "--cd": col?.dark ?? "#5c430a" } as CSSProperties;

  if (e.type === "war") {
    const w = threadsOf(realm, "war").find((t) => t.cause === e.id);
    const total = w ? w.sides.reduce((n, x) => n + x.start, 0) : 1;
    return (
      <article className={cx(s.card, s.versus)}>
        <div className={s.sides}>
          {e.who.map((id) => {
            const c = colourOf(realm, id), side = w?.sides.find((x) => x.claimant === id);
            return (
              <div key={id} className={s.side} style={{ "--c": c.main, "--cd": c.dark, flexGrow: side ? 0.6 + side.start / total : 1 } as CSSProperties}>
                <Portrait realm={realm} id={id} size={92} expr="angry" crown={holder === id || P(realm, id).rival} />
                <h2>{name(id)}</h2>
                <div className={s.allies}>{side?.houses.map((h) => <Shield key={h} house={H(realm, h)} size={22} />)}</div>
              </div>
            );
          })}
        </div>
        <span className={s.vs} aria-hidden="true"><Icon name="swords" size={40} /></span>
        {line}
      </article>
    );
  }
  if ((e.type === "coronation" || e.type === "founding") && A) {
    // Under the name they are crowned with, whatever they do later in the month.
    const h = H(realm, e.houses[0]);
    return (
      <article className={cx(s.card, s.crowned)} style={tint}>
        <div className={s.rays} aria-hidden="true" />
        <Worn.Provider value={null}><Portrait realm={realm} id={A.id} size={104} expr="glad" crown /></Worn.Provider>
        <div className={s.body}>
          <h2>{e.type === "founding" ? realm.name : called(A)}</h2>
          {line}
        </div>
        <span className={s.swap}><Shield house={h} size={64} />{e.type === "coronation" && e.houses.length > 1 && <span className={s.shed}><Shield house={H(realm, e.houses[1])} size={64} /></span>}</span>
      </article>
    );
  }
  if (A && A.crowned !== null && e.how && A.died !== null) {
    const r = realm.reigns.filter((x) => x.who === A.id).pop();
    return (
      <article className={cx(s.card, s.knell)} style={tint}>
        <span className={s.how}><Icon name={DEATH_ICON[e.how]} size={54} /></span>
        <div className={s.body}>
          <h2><s>{called(A)}</s>{r?.epithet && <em>{r.epithet}</em>}</h2>
          {line}
        </div>
        {r && <p className={s.years}><b>{yearOf(realm, r.start)}</b><b>{yearOf(realm, r.end ?? e.t)}</b></p>}
      </article>
    );
  }
  if (e.type === "battle" && b !== undefined) {
    const w = threadsOf(realm, "war")[0], x = w?.sides.find((q) => q.claimant === a)?.str ?? 3, y = w?.sides.find((q) => q.claimant === b)?.str ?? 1;
    return (
      <article className={cx(s.card, s.battle)} style={{ "--c": col!.main, "--c2": colourOf(realm, b).main } as CSSProperties}>
        <Portrait realm={realm} id={a} size={62} expr="angry" />
        <div className={s.body}><h2>{e.title}</h2><div className={s.tug}><i style={{ width: `${(x / (x + y)) * 100}%` }} /></div>{line}</div>
        <Portrait realm={realm} id={b} size={62} expr="fear" />
      </article>
    );
  }
  if (e.type === "wedding" || e.type === "elope") {
    return (
      <article className={cx(s.card, s.wed)} style={{ "--c": col!.main, "--c2": colourOf(realm, b).main } as CSSProperties}>
        <Portrait realm={realm} id={a} size={84} expr="glad" crown={holder === a} />
        <Plait a={col!.main} b={colourOf(realm, b).main} />
        <Portrait realm={realm} id={b} size={84} expr="glad" crown={holder === b} />
        {line}
      </article>
    );
  }
  if (e.type === "prophecy" || e.type === "fulfilled") {
    return <article className={cx(s.card, s.omen, e.type === "fulfilled" && s.gilt)}><h2>{e.title}</h2>{line}</article>;
  }
  if (e.type === "unite") {
    const [x, y] = e.houses.map((h) => H(realm, h)), c = houseColour(x);
    return (
      <article className={cx(s.card, s.arms)} style={{ "--c": c.main, "--cd": c.dark } as CSSProperties}>
        <span className={s.joined}><Shield house={{ ...x, arms: x.arms.slice(0, -1) }} size={58} /><Shield house={y} size={58} /></span><div className={s.body}><h2>{x.name}</h2>{line}</div>
      </article>
    );
  }
  if ((e.type === "newhouse" || e.type === "cadet" || e.type === "extinct") && e.houses.length) {
    const h = H(realm, e.houses[0]), c = houseColour(h);
    return (
      <article className={cx(s.card, s.arms, e.type === "extinct" && s.fallen)} style={{ "--c": c.main, "--cd": c.dark } as CSSProperties}>
        <Shield house={h} size={92} /><div className={s.body}><h2>{h.name}</h2>{line}</div>
      </article>
    );
  }
  if (e.type === "saga") {
    return (
      <article className={cx(s.card, s.saga)}>
        <div className={s.cast}>{e.who.slice(0, 3).map((id) => <Portrait key={id} realm={realm} id={id} size={54} />)}</div>
        <div className={s.body}><h2>{e.title}</h2>{line}</div>
      </article>
    );
  }
  if (e.type === "plague") return <article className={cx(s.card, s.plague)}><h2>{e.title}</h2>{line}</article>;
  const icon = iconOf(e);
  return (
    <article className={cx(s.card, s.scandal, e.secret && s.hushed)} style={tint}>
      <span className={s.how}><Icon name={icon} size={46} /></span>
      <div className={s.body}><h2>{e.title ?? COLD[e.type] ?? (A && name(A.id))}</h2>{line}</div>
      <div className={s.cast}>{e.who.slice(0, 3).map((id) => <Portrait key={id} realm={realm} id={id} size={58} crown={holder === id || P(realm, id).rival} expr={P(realm, id).died === e.t && !(e.how && id === e.who[0]) ? "fear" : undefined} />)}</div>
    </article>
  );
}

function Plait({ a, b }: { a: string; b: string }) {
  const seg = (flip: boolean) => Array.from({ length: 5 }, (_, i) => `${i ? "" : `M0 ${flip ? 22 : 6}`} C${i * 22 + 11} ${(i % 2 === 0) !== flip ? 6 : 22} ${i * 22 + 11} ${(i % 2 === 0) !== flip ? 22 : 6} ${i * 22 + 22} ${(i % 2 === 0) !== flip ? 22 : 6}`).join("");
  return (
    <svg className={s.plait} viewBox="0 0 110 28" aria-hidden="true">
      {[[true, b], [false, a]].map(([f, c], i) => <g key={i} fill="none"><path pathLength={1} d={seg(f as boolean)} stroke="#14130f" strokeWidth="11" /><path pathLength={1} d={seg(f as boolean)} stroke={c as string} strokeWidth="6" /></g>)}
    </svg>
  );
}
