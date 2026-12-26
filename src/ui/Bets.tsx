import { useState, type CSSProperties } from "react";
import type { Asking, Player } from "../player";
import { amounts, betOn, pays, type Settled } from "../sim/bets";
import { P, yearOf } from "../sim/realm";
import type { Bet, Id, Question } from "../sim/types";
import { colourOf, cx, Icon, Portrait, usePoint } from "./bits";
import s from "./Bets.module.css";

/** What is on the slip: a bet, or a gift. */
export type Slipped = { q: Question; pick?: Id | null } | { to: Id };

const pc = (p: number | null) => (p === null ? "..." : `${Math.max(1, Math.min(99, Math.round(p * 100)))}%`);
const asks = (player: Player, q: Question) => (q.kind === "war" ? "Who wins the war?" : q.kind === "next" ? "Who is crowned next?" : `Will ${player.name(q.king)} still rule in ${yearOf(player.realm, q.until)}?`);
/** The bet, in as few words as will do. */
function says(player: Player, b: Bet): string {
  const r = player.realm, q = b.on;
  if (q.kind === "reign") return `${player.name(q.king)} ${b.pick === null ? "gone by" : "rules until"} ${yearOf(r, q.until)}`;
  return `${player.name(player.face(q, b.pick!))} ${q.kind === "war" ? "wins the war" : "is crowned next"}`;
}
const face = (player: Player, b: Bet): Id => (b.pick !== null ? player.face(b.on, b.pick) : b.on.kind === "reign" ? b.on.king : 0);
const Arrow = () => <svg width="10" height="9" viewBox="0 0 12 10"><path d="M0 5h10M6 1l4 4-4 4" fill="none" stroke="currentColor" strokeWidth="2" /></svg>;
const Shut = ({ onClose, label = "Close" }: { onClose: () => void; label?: string }) => <button className={s.close} onClick={onClose} aria-label={label}><svg width="11" height="11" viewBox="0 0 12 12"><path d="M1 1l10 10M11 1L1 11" stroke="currentColor" strokeWidth="2.4" /></svg></button>;

/** Questions worth money, bets that are running, and how the last ones went. */
export function Bets({ player, onSlip, onPick }: { player: Player; onSlip: (x: Slipped) => void; onPick: (id: Id) => void }) {
  const r = player.realm, open = player.hand.bets;
  // Nobody needs asking about a foregone conclusion.
  const fresh = player.purse > 0 ? player.asking.filter((a) => { const p = a.who.map((id) => player.bookie.chance(a.q, id)); return !a.hushed && r.t - a.t < (a.q.kind === "war" ? 999 : 30) && !betOn(r, a.q) && p.every((x) => x !== null && x < 0.9) && (a.q.kind === "war" || p[0]! > 0.1); }) : [];
  // One thing at a time, and a war comes first.
  const ask = [...fresh].sort((a, b) => Number(b.q.kind === "war") - Number(a.q.kind === "war") || b.t - a.t)[0];
  if (!ask && !open.length && !player.settled.length) return null;
  return (
    <section className={s.bets} aria-label="Bets">
      {player.settled.map((x) => <Done key={`${x.bet.pick}${x.bet.t}${x.bet.on.kind}`} player={player} x={x} />)}
      {ask && <Ask key={JSON.stringify(ask.q)} player={player} a={ask} onSlip={onSlip} />}
      {open.map((b) => (
        <button key={JSON.stringify(b.on)} className={s.open} onClick={() => onPick(face(player, b))} title={`${b.gold} coins down, ${b.pays} back if it happens`}>
          <Portrait realm={r} id={face(player, b)} size={30} />
          <span>{says(player, b)}</span>
          <b><Icon name="coin" size={13} /><s>{b.gold}</s><Arrow />{b.pays}</b>
        </button>
      ))}
    </section>
  );
}

function Ask({ player, a, onSlip }: { player: Player; a: Asking; onSlip: (x: Slipped) => void }) {
  const r = player.realm, q = a.q, chance = (id: Id | null) => player.bookie.chance(q, id);
  return (
    <div className={s.ask}>
      <h3>{asks(player, q)}</h3>
      <Shut onClose={() => player.hush(q)} label="Not now" />
      {q.kind === "reign"
        ? <div className={s.pair}><Portrait realm={r} id={q.king} size={44} crown />{[q.king, null].map((id) => <button key={String(id)} className={s.say} onClick={() => onSlip({ q, pick: id })}>{id === null ? "No" : "Yes"}<i>{pc(chance(id))}</i></button>)}</div>
        : <div className={s.pair}>{a.who.map((x) => [x, player.face(q, x)]).map(([x, id]) => <button key={x} className={s.side} style={{ "--c": colourOf(r, id).main } as CSSProperties} onClick={() => onSlip({ q, pick: x })} aria-label={`${player.name(id)}, ${pc(chance(x))}`}><Portrait realm={r} id={id} size={44} crown={player.stage?.crown.holder === id} /><span>{player.name(id)}<i>{pc(chance(x))}</i></span></button>)}</div>}
    </div>
  );
}

function Done({ player, x }: { player: Player; x: Settled }) {
  return (
    <div className={cx(s.open, s.done, s[x.how])} role="status">
      <Portrait realm={player.realm} id={face(player, x.bet)} size={30} />
      <span>{x.how === "won" ? "You won" : x.how === "lost" ? "You lost" : "Nobody won. Your money is back"}</span>
      <b><Icon name="coin" size={13} />{x.how === "won" ? x.bet.pays : x.bet.gold}</b>
    </div>
  );
}

/** Pick somebody, pick an amount, see what comes back. */
export function Slip({ player, on, onClose }: { player: Player; on: Slipped; onClose: () => void }) {
  const r = player.realm, all = amounts(player.purse), gift = "to" in on;
  const [chose, setPick] = useState<Id | null | undefined>(gift ? on.to : on.pick);
  const pick = !gift && typeof chose === "number" && !player.stands(on.q, chose) ? undefined : chose;
  const [gold, setGold] = useState(all[Math.min(1, all.length - 1)] ?? 0);
  const q = gift ? null : on.q, mine = q && betOn(r, q), st = player.stage;
  // Whoever has been picked, or everybody there is to pick from. A war has two sides whatever happens.
  const among = !q ? [] : q.kind === "reign" ? [q.king] : pick !== undefined && pick !== null && q.kind !== "war" ? [player.face(q, pick)] : player.runners(q).slice(0, 6).map((id) => player.face(q, id));
  const panel = usePoint(st ?? null, gift ? [on.to] : among);
  const tray = (
    <div className={s.amounts} role="group" aria-label="How much">
      {all.map((n) => <button key={n} aria-pressed={n === gold} onClick={() => setGold(n)}><Icon name="coin" size={15} />{n}</button>)}
      {!all.length && <p>Your purse is empty.</p>}
    </div>
  );
  if (gift) {
    const p = P(r, on.to);
    return (
      <section ref={panel} className={s.slip} aria-label={`Send money to ${player.name(p.id)}`}>
        <h3>Send money to {player.name(p.id)}</h3>
        <Shut onClose={onClose} />
        <div className={s.faces}><span className={cx(s.face, s.on)} style={{ "--c": colourOf(r, on.to).main } as CSSProperties}><Portrait realm={r} id={on.to} size={70} expr="glad" crown={st?.crown.holder === on.to} /></span></div>
        {tray}
        <p className={s.back}><span>Makes {player.name(p.id)} stronger. You will not get it back.</span></p>
        <button className={s.go} disabled={!gold} onClick={() => { player.give(on.to, gold); onClose(); }}>Send {gold} to {player.name(p.id)}</button>
      </section>
    );
  }
  const run = player.runners(q!), who: (Id | null)[] = q!.kind === "reign" ? [q!.king, null] : q!.kind === "war" ? run : [...new Set([...run.slice(0, 6), ...(pick !== undefined && pick !== null ? [pick] : [])])];
  const p = pick === undefined ? null : player.bookie.chance(q!, pick), back = p === null ? 0 : pays(gold, p);
  const name = pick === undefined ? "" : q!.kind === "reign" ? player.name(q!.king) : player.name(player.face(q!, pick!));
  const what = pick === undefined ? "" : q!.kind === "reign" ? (pick === null ? `If ${name} is gone by then` : `If ${name} still rules`) : q!.kind === "war" ? `If ${name} wins` : `If ${name} is crowned next`;
  return (
    <section ref={panel} className={s.slip} aria-label="Bet">
      <h3>{asks(player, q!)}</h3>
      <Shut onClose={onClose} />
      {mine ? <p className={s.back}><span>{says(player, mine)}</span><b><Icon name="coin" size={20} />{mine.pays}</b></p> : <>
        <div className={s.faces} role="group" aria-label="On">
          {who.map((id) => {
            const f = id === null ? (q as { king: Id }).king : player.face(q!, id);
            return (
              <button key={String(id)} className={cx(s.face, pick === id && s.on, id === null && s.no)} aria-pressed={pick === id} style={{ "--c": colourOf(r, f).main } as CSSProperties} onClick={() => setPick(id)}>
                <Portrait realm={r} id={f} size={q!.kind === "next" ? 52 : 70} expr={id === null ? "grief" : pick === id ? "glad" : "calm"} crown={q!.kind === "reign" && id !== null || q!.kind === "war" && st?.crown.holder === f} />
                <span>{q!.kind === "reign" ? (id === null ? "No" : "Yes") : player.name(f)}</span><i>{pc(player.bookie.chance(q!, id))}</i>
              </button>
            );
          })}
        </div>
        {tray}
        {pick !== undefined && gold > 0 && <p className={s.back}><span>{p === null ? "Working out the odds" : `${what}, you get`}</span>{p !== null && <b><Icon name="coin" size={20} />{back}</b>}</p>}
        <button className={s.go} disabled={pick === undefined || p === null || !gold} onClick={() => { player.bet(q!, pick!, gold, back); onClose(); }}>{pick === undefined ? "Pick somebody" : `Bet ${gold}${q!.kind === "reign" ? ` on ${pick === null ? "no" : "yes"}` : ` on ${name}`}`}</button>
      </>}
    </section>
  );
}
