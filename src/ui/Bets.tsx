import { useRef, useState, type CSSProperties } from "react";
import type { Asking, Player } from "../player";
import { amounts, betOn, pays, same } from "../sim/bets";
import { yearOf } from "../sim/realm";
import type { Bet, Id, Question } from "../sim/types";
import { colourOf, Count, cx, Icon, Portrait, usePoint } from "./bits";
import s from "./Bets.module.css";

/** What is on the slip: one question, everything there is to bet on, or a gift. */
export type Slipped = { q: Question; pick?: Id | null } | { all: true } | { to: Id };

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

/** What goes down and what comes back. */
const Deal = ({ gold, back }: { gold: number; back: number }) => <b className={s.deal}><Icon name="coin" size={14} /><s>{gold}</s><Arrow />{back}</b>;
/** What they would most likely put down. */
const usual = (player: Player) => { const all = amounts(player.purse); return all[Math.min(1, all.length - 1)] ?? 0; };

/** The question most worth asking, if there is one. Nobody needs asking about a foregone conclusion. */
function pressing(player: Player): Asking | undefined {
  const r = player.realm;
  if (player.done || player.purse <= 0) return undefined;
  // One thing at a time, and a war comes first.
  return player.asking.filter((a) => { const p = a.who.map((id) => player.bookie.chance(a.q, id)); return !a.hushed && r.t - a.t < (a.q.kind === "war" ? 999 : 30) && !betOn(r, a.q) && p.every((x) => x !== null && x < 0.9) && (a.q.kind === "war" || p[0]! > 0.1); })
    .sort((a, b) => Number(b.q.kind === "war") - Number(a.q.kind === "war") || b.t - a.t)[0];
}

/** The purse, and the way to spend it. */
export function BetButton({ player, on, onBet }: { player: Player; on: boolean; onBet: () => void }) {
  return (
    <button className={cx(s.bank, on && s.pressed)} onClick={onBet} disabled={!player.purse} aria-pressed={on} aria-label={`Bet. You have ${player.purse} coins`} title="Bet (B)">
      <span className={s.purse}><Icon name="coin" size={15} /><Count to={player.purse} /></span>
      <b>Bet</b>
    </button>
  );
}

/** Questions worth money, and bets that are running. */
export function Bets({ player, onSlip, onPick }: { player: Player; onSlip: (x: Slipped) => void; onPick: (id: Id) => void }) {
  const open = player.hand.bets;
  const ask = pressing(player);
  if (!ask && !open.length) return null;
  return (
    <section className={s.bets} aria-label="Bets">
      {ask && <Ask key={JSON.stringify(ask.q)} player={player} a={ask} onSlip={onSlip} />}
      {open.map((b) => <Running key={JSON.stringify(b.on)} player={player} b={b} onPick={onPick} />)}
    </section>
  );
}

/** A bet that is still going, and how it is going. The notch is where it stood when the money went down. */
function Running({ player, b, onPick }: { player: Player; b: Bet; onPick: (id: Id) => void }) {
  const p = player.bookie.chance(b.on, b.pick), then = Math.min(1, 0.92 / (b.pays / b.gold)), last = useRef<number | null>(null);
  // While the odds are being worked out again, the last ones stand.
  if (p !== null) last.current = p;
  const now = last.current, up = now !== null && now > then - 0.02;
  return (
    <button className={s.open} onClick={() => onPick(face(player, b))} title={`${b.gold} coins down, ${b.pays} back if it happens`}>
      <Portrait realm={player.realm} id={face(player, b)} size={44} />
      <span>{says(player, b)}</span>
      <Deal gold={b.gold} back={b.pays} />
      {now !== null && <span className={cx(s.going, up && s.up)}><i style={{ "--p": now, "--was": then } as CSSProperties} /><em>{pc(now)}</em></span>}
    </button>
  );
}

/** A question in passing. It has to be small, because nobody asked for it. */
function Ask({ player, a, onSlip }: { player: Player; a: Asking; onSlip: (x: Slipped) => void }) {
  const r = player.realm, q = a.q, sides: (Id | null)[] = q.kind === "reign" ? [q.king, null] : a.who;
  return (
    <div className={s.ask}>
      <h3>{asks(player, q)}</h3>
      <Shut onClose={() => player.hush(q)} label="Not now" />
      <div className={s.sides}>{sides.map((id) => { const f = id === null ? null : player.face(q, id); return (
        <button key={String(id)} className={cx(id === null && s.nay)} style={{ "--c": f !== null ? colourOf(r, f).main : undefined } as CSSProperties} onClick={() => onSlip({ q, pick: id })}>
          {q.kind === "war" && <Portrait realm={r} id={f!} size={30} title={false} />}<span>{q.kind === "reign" ? (id === null ? "No" : "Yes") : player.name(f!)}</span><i>{pc(player.bookie.chance(q, id))}</i>
        </button>); })}</div>
    </div>
  );
}

/** How the last ones went, where nobody can miss it. */
export function Results({ player }: { player: Player }) {
  if (!player.settled.length || player.done) return null;
  return (
    <div className={s.results} role="status">
      {player.settled.map((x) => {
        const { bet: b, how } = x, id = face(player, b);
        return (
          <div key={`${b.pick}${b.t}${b.on.kind}`} className={cx(s.result, s[how])}>
            <Portrait realm={player.realm} id={id} size={76} expr={how === "won" && b.pick !== null ? "glad" : undefined} />
            <p><b>{how === "won" ? "You won" : how === "lost" ? "You lost" : "Money back"}</b><span>Your bet: {says(player, b)}</span></p>
            <strong><Icon name="coin" size={26} />{how === "won" ? <Count from={b.gold} to={b.pays} wait={350} /> : b.gold}</strong>
          </div>
        );
      })}
    </div>
  );
}

/** Somebody to send money to. */
function Gift({ player, to, onClose }: { player: Player; to: Id; onClose: () => void }) {
  const [gold, setGold] = useState(usual(player)), panel = usePoint(player.stage ?? null, [to]), name = player.name(to);
  return (
    <section ref={panel} className={s.slip} aria-label={`Send money to ${name}`}>
      <Shut onClose={onClose} />
      <div className={s.gift}><Portrait realm={player.realm} id={to} size={52} expr="glad" crown={player.stage?.crown.holder === to} /><div><h3>Send money to {name}</h3><p>Makes them stronger. You will not get it back.</p></div></div>
      <Amounts player={player} gold={gold} onGold={setGold} />
      <button className={s.go} disabled={!gold} onClick={() => { player.give(to, gold); onClose(); }}>Send {gold}</button>
    </section>
  );
}
const Amounts = ({ player, gold, onGold }: { player: Player; gold: number; onGold: (n: number) => void }) => {
  const all = amounts(player.purse);
  return <div className={s.amounts} role="group" aria-label="How much">{all.map((n) => <button key={n} aria-pressed={n === gold} onClick={() => onGold(n)}><Icon name="coin" size={13} />{n}</button>)}{!all.length && <p>Your purse is empty.</p>}</div>;
};

export const Slip = ({ player, on, onClose }: { player: Player; on: Slipped; onClose: () => void }) => ("to" in on ? <Gift player={player} to={on.to} onClose={onClose} /> : <Book player={player} on={on} onClose={onClose} />);

/** Everything there is to bet on, or the one thing they asked about. Pick an answer, pick an amount, see what comes back. */
function Book({ player, on, onClose }: { player: Player; on: { q: Question; pick?: Id | null } | { all: true }; onClose: () => void }) {
  const r = player.realm, one = "q" in on ? on : null, [gold, setGold] = useState(usual(player));
  const [chose, setChose] = useState<{ q: Question; pick: Id | null } | null>(one && one.pick !== undefined ? { q: one.q, pick: one.pick } : null);
  const list = one ? [one.q] : player.questions();
  // Whoever it was may have died, or the war may be over, while they were making up their mind.
  const at = chose && list.some((q) => same(q, chose.q)) && (chose.pick === null || player.stands(chose.q, chose.pick)) && !betOn(r, chose.q) ? chose : null;
  const p = at && player.bookie.chance(at.q, at.pick), back = p === null ? 0 : pays(gold, p);
  const who = !at ? [] : at.q.kind === "war" ? player.runners(at.q).map((id) => player.face(at.q, id)) : [at.pick ?? (at.q.kind === "reign" ? at.q.king : 0)];
  const panel = usePoint(player.stage ?? null, who);
  const row = (q: Question) => {
    const mine = betOn(r, q);
    if (mine) return <p className={s.placed}><span>{says(player, mine)}</span><Deal gold={mine.gold} back={mine.pays} /></p>;
    const run = player.runners(q), picks: (Id | null)[] = q.kind === "reign" ? [q.king, null] : q.kind === "war" ? run : [...new Set([...run.slice(0, 5), ...(one && at && at.pick !== null ? [at.pick] : [])])];
    if (!picks.length) return <p className={s.placed}>Working out the odds</p>;
    return (
      <div className={q.kind === "next" ? s.many : s.two} role="group">
        {picks.map((id) => {
          const f = id === null ? null : player.face(q, id), sel = !!at && same(at.q, q) && at.pick === id;
          return (
            <button key={String(id)} className={cx(s.pick, sel && s.on)} aria-pressed={sel} style={{ "--c": f !== null ? colourOf(r, f).main : "#6d665b" } as CSSProperties} onClick={() => setChose({ q, pick: id })}>
              {q.kind !== "reign" && <Portrait realm={r} id={f!} size={q.kind === "next" ? 40 : 34} expr={sel ? "glad" : "calm"} crown={q.kind === "war" && player.stage?.crown.holder === f} title={false} />}
              <span>{q.kind === "reign" ? (id === null ? "No" : "Yes") : player.name(f!)}</span><i>{pc(player.bookie.chance(q, id))}</i>
            </button>
          );
        })}
      </div>
    );
  };
  const label = !at ? "" : at.q.kind === "reign" ? (at.pick === null ? "no" : "yes") : player.name(player.face(at.q, at.pick!));
  return (
    <section ref={panel} className={s.slip} aria-label="Bet">
      <Shut onClose={onClose} />
      {list.map((q) => <div key={JSON.stringify(q)} className={s.q}><h3>{asks(player, q)}</h3>{row(q)}</div>)}
      {at && <>
        <Amounts player={player} gold={gold} onGold={setGold} />
        <button className={s.go} disabled={p === null || !gold} onClick={() => { player.bet(at.q, at.pick, gold, back); onClose(); }}>{p === null ? "Working out the odds" : <><span>Bet {gold} on {label}</span><b>Get <Icon name="coin" size={15} /><Count to={back} /></b></>}</button>
      </>}
    </section>
  );
}
