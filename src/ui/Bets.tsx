import { useRef, useState, type CSSProperties } from "react";
import type { Asking, Player } from "../player";
import { amounts, betOn, pays, same } from "../sim/bets";
import { yearOf } from "../sim/realm";
import type { Bet, Id, Question } from "../sim/types";
import type { Expr } from "../stage/portrait";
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
/** Whoever an answer is about, looking the way it would leave them. A king who is gone by then has faded. */
function Mug({ player, q, pick, size, expr }: { player: Player; q: Question; pick: Id | null; size: number; expr?: Expr }) {
  const r = player.realm, id = pick !== null ? player.face(q, pick) : q.kind === "reign" ? q.king : 0;
  if (pick === null) return <span className={s.gone}><Portrait realm={r} id={id} size={size} expr="grief" title={false} /></span>;
  return <Portrait realm={r} id={id} size={size} expr={expr ?? (q.kind === "war" ? "angry" : "calm")} crown={q.kind === "reign" || expr === "glad" && q.kind === "next" || player.stage?.crown.holder === id} title={false} />;
}
const SIGN = { war: "swords", next: "crown", reign: "candle" } as const;
/** What sort of question it is, at a glance. */
const Sign = ({ q, size = 14 }: { q: Question; size?: number }) => <span className={s.sign}><Icon name={SIGN[q.kind]} size={size} /></span>;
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
      <span className={s.purse}><Icon name="coin" size={17} /><Count to={player.purse} /></span>
      <b>Bet</b>
    </button>
  );
}

/** A question worth money, while there is one. */
export function Bets({ player, onSlip }: { player: Player; onSlip: (x: Slipped) => void }) {
  const ask = pressing(player);
  return ask ? <section className={s.bets} aria-label="Bets"><Ask key={JSON.stringify(ask.q)} player={player} a={ask} onSlip={onSlip} /></section> : null;
}

/** How a bet is going. The notch is where it stood when the money went down. */
function useGoing(player: Player, b: Bet) {
  const p = player.bookie.chance(b.on, b.pick), then = Math.min(1, 0.92 / (b.pays / b.gold)), last = useRef<number | null>(null);
  // While the odds are being worked out again, the last ones stand.
  if (p !== null) last.current = p;
  const now = last.current;
  return { now, up: now !== null && now > then - 0.02, bar: now !== null && <i style={{ "--p": now, "--was": then } as CSSProperties} /> };
}
/** Every bet that is still going, side by side in the corner, or one under another with more room. */
export function Riding({ player, onPick, tall }: { player: Player; onPick: (id: Id) => void; tall?: boolean }) {
  const all = player.hand.bets, One = tall ? Running : Chip, won = player.hand.score[0], of = won + player.hand.score[1];
  return all.length ? <div className={tall ? s.stack : cx(s.strip, all.length === 1 && s.alone)}>{all.map((b) => <One key={JSON.stringify(b.on)} player={player} b={b} onPick={onPick} />)}</div> : <p className={s.none}>{of ? `${won} of ${of} ${of === 1 ? "bet" : "bets"} won` : player.done ? "No bets" : "No bets yet"}</p>;
}
/** Small enough for a few of them to share the corner. There is only room for the words if it is on its own. */
function Chip({ player, b, onPick }: { player: Player; b: Bet; onPick: (id: Id) => void }) {
  const { now, up, bar } = useGoing(player, b), what = says(player, b);
  return (
    <button className={cx(s.chip, up && s.up)} onClick={() => onPick(face(player, b))} title={`${what}: ${b.gold} coins down, ${b.pays} back if it happens`} aria-label={`${what}, ${pc(now)}, pays ${b.pays}`}>
      <span className={s.on}><Mug player={player} q={b.on} pick={b.pick} size={35} expr="calm" /><Sign q={b.on} size={10} /></span>
      <span className={s.what}>{what}</span>
      <span className={s.pay}><b>{pc(now)}</b><span><Icon name="coin" size={11} />{b.pays}</span></span>
      {bar}
    </button>
  );
}
function Running({ player, b, onPick }: { player: Player; b: Bet; onPick: (id: Id) => void }) {
  const { now, up, bar } = useGoing(player, b);
  return (
    <button className={s.open} onClick={() => onPick(face(player, b))} title={`${b.gold} coins down, ${b.pays} back if it happens`}>
      <span className={s.on}><Mug player={player} q={b.on} pick={b.pick} size={46} expr="calm" /><Sign q={b.on} size={12} /></span>
      <span>{says(player, b)}</span>
      <Deal gold={b.gold} back={b.pays} />
      {bar && <span className={cx(s.going, up && s.up)}>{bar}<em>{pc(now)}</em></span>}
    </button>
  );
}
/** Whoever the money is on, for a very small space. */
export const Backed = ({ player, size }: { player: Player; size: number }) => <span className={s.backed}>{player.hand.bets.slice(0, 3).map((b) => <Mug key={JSON.stringify(b.on)} player={player} q={b.on} pick={b.pick} size={size} expr="calm" />)}</span>;

/** A question in passing. It has to be small, because nobody asked for it. */
function Ask({ player, a, onSlip }: { player: Player; a: Asking; onSlip: (x: Slipped) => void }) {
  const q = a.q, sides: (Id | null)[] = q.kind === "reign" ? [q.king, null] : a.who;
  return (
    <div className={s.ask}>
      <h3><Sign q={q} size={12} />{asks(player, q)}</h3>
      <Shut onClose={() => player.hush(q)} label="Not now" />
      <Duel player={player} q={q} picks={sides} size={38} onPick={(pick) => onSlip({ q, pick })} />
    </div>
  );
}

/** Two answers, face to face. */
function Duel({ player, q, picks, size, at, gold, onPick }: { player: Player; q: Question; picks: (Id | null)[]; size: number; /** The one they have gone for. */ at?: Id | null; gold?: number; onPick: (id: Id | null) => void }) {
  return (
    <div className={cx(s.duel, at !== undefined && s.settled)} role="group">
      {picks.map((id) => {
        const f = id === null ? null : player.face(q, id), sel = at === id;
        return (
          <button key={String(id)} className={cx(s.side, sel && s.sel)} aria-pressed={at === undefined ? undefined : sel} style={{ "--c": f !== null ? colourOf(player.realm, f).main : "#57514a" } as CSSProperties} onClick={() => onPick(id)}>
            <span className={s.on}><Mug player={player} q={q} pick={id} size={size} expr={sel ? "glad" : undefined} />{sel && gold && <em>{gold}</em>}</span>
            <span><span>{q.kind === "reign" ? (id === null ? "No" : "Yes") : player.name(f!)}</span><b>{pc(player.bookie.chance(q, id))}</b></span>
          </button>
        );
      })}
      {q.kind === "war" && picks.length === 2 && <span className={s.versus}><Icon name="swords" size={size > 40 ? 16 : 12} /></span>}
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
            <span className={s.on}>{b.pick === null ? <Mug player={player} q={b.on} pick={null} size={76} /> : <Portrait realm={player.realm} id={id} size={76} expr={how === "won" ? "glad" : undefined} crown={how === "won" && b.on.kind !== "war"} />}<Sign q={b.on} size={16} /></span>
            <p><b>{how === "won" ? "You won" : how === "lost" ? "You lost" : "Money back"}</b><span>Your bet: {says(player, b)}</span></p>
            <strong><Icon name="coin" size={28} />{how === "won" ? <Count from={b.gold} to={b.pays} wait={350} /> : b.gold}</strong>
          </div>
        );
      })}
    </div>
  );
}

/** Somebody to send money to. */
function Gift({ player, to, onClose }: { player: Player; to: Id; onClose: () => void }) {
  const [gold, setGold] = useState(usual(player)), name = player.name(to);
  usePoint(player.stage ?? null, [to]);
  return (
    <section data-over className={s.slip} aria-label={`Send money to ${name}`}>
      <Shut onClose={onClose} />
      <div className={s.gift}><Portrait realm={player.realm} id={to} size={52} expr="glad" crown={player.stage?.crown.holder === to} /><div><h3>Send money to {name}</h3><p>Makes them stronger. You will not get it back.</p></div></div>
      <Amounts player={player} gold={gold} onGold={setGold} />
      <button className={s.go} disabled={!gold} onClick={() => { player.give(to, gold); onClose(); }}>Send {gold}</button>
    </section>
  );
}
const Amounts = ({ player, gold, onGold }: { player: Player; gold: number; onGold: (n: number) => void }) => {
  const all = amounts(player.purse);
  return <div className={s.amounts} role="group" aria-label="How much">{all.map((n) => <button key={n} aria-pressed={n === gold} onClick={() => onGold(n)}><Icon name="coin" size={16} />{n}</button>)}{!all.length && <p>Your purse is empty.</p>}</div>;
};

export const Slip = ({ player, on, onChoose, onClose }: { player: Player; on: Slipped; /** They have gone for something else since it was opened. */ onChoose: (x: Slipped) => void; onClose: () => void }) => ("to" in on ? <Gift player={player} to={on.to} onClose={onClose} /> : <Book player={player} on={on} onChoose={onChoose} onClose={onClose} />);

/** Everything there is to bet on, or the one thing they asked about. Pick an answer, pick an amount, see what comes back. */
function Book({ player, on, onChoose, onClose }: { player: Player; on: { q: Question; pick?: Id | null } | { all: true }; onChoose: (x: Slipped) => void; onClose: () => void }) {
  const r = player.realm, one = "q" in on ? on : null, [gold, setGold] = useState(usual(player));
  const [chose, setChose] = useState<{ q: Question; pick: Id | null } | null>(one && one.pick !== undefined ? { q: one.q, pick: one.pick } : null);
  const choose = (q: Question, pick: Id | null) => { setChose({ q, pick }); onChoose({ q, pick }); };
  const list = one ? [one.q] : player.questions();
  // Whoever it was may have died, or the war may be over, while they were making up their mind.
  const at = chose && list.some((q) => same(q, chose.q)) && (chose.pick === null || player.stands(chose.q, chose.pick)) && !betOn(r, chose.q) ? chose : null;
  const p = at && player.bookie.chance(at.q, at.pick), back = p === null ? 0 : pays(gold, p);
  const who = !at ? [] : at.q.kind === "war" ? player.runners(at.q).map((id) => player.face(at.q, id)) : [at.pick ?? (at.q.kind === "reign" ? at.q.king : 0)];
  usePoint(player.stage ?? null, who);
  const row = (q: Question) => {
    const mine = betOn(r, q);
    if (mine) return <p className={s.placed}><Mug player={player} q={q} pick={mine.pick} size={36} expr="calm" /><span>{says(player, mine)}</span><Deal gold={mine.gold} back={mine.pays} /></p>;
    const run = player.runners(q), sel = at && same(at.q, q) ? at.pick : undefined;
    if (q.kind !== "next") return <Duel player={player} q={q} picks={q.kind === "reign" ? [q.king, null] : run} size={54} at={sel} gold={gold} onPick={(pick) => choose(q, pick)} />;
    const picks = [...new Set([...run.slice(0, 5), ...(one && typeof sel === "number" ? [sel] : [])])];
    if (!picks.length) return <p className={s.placed}>Working out the odds</p>;
    return (
      <div className={cx(s.steps, sel !== undefined && s.settled)} role="group">
        {picks.map((id) => (
          <button key={id} className={cx(s.step, sel === id && s.sel)} aria-pressed={sel === id} style={{ "--c": colourOf(r, id).main, "--p": player.bookie.chance(q, id) ?? 0 } as CSSProperties} onClick={() => choose(q, id)}>
            <span className={s.on}><Mug player={player} q={q} pick={id} size={46} expr={sel === id ? "glad" : undefined} />{sel === id && <em>{gold}</em>}</span>
            <b>{pc(player.bookie.chance(q, id))}</b><span>{player.name(id)}</span>
          </button>
        ))}
      </div>
    );
  };
  const label = !at ? "" : at.q.kind === "reign" ? (at.pick === null ? "no" : "yes") : player.name(player.face(at.q, at.pick!));
  return (
    <section data-over className={s.slip} aria-label="Bet">
      <Shut onClose={onClose} />
      {list.map((q) => <div key={JSON.stringify(q)} className={s.q}><h3><Sign q={q} />{asks(player, q)}</h3>{row(q)}</div>)}
      {at && <div className={s.foot}>
        <Amounts player={player} gold={gold} onGold={setGold} />
        <button className={s.go} disabled={p === null || !gold} onClick={() => { player.bet(at.q, at.pick, gold, back); onClose(); }}>{p === null ? "Working out the odds" : <><Mug player={player} q={at.q} pick={at.pick} size={32} expr="glad" /><span>Bet {gold} on {label}</span><b>Get <Icon name="coin" size={17} /><Count to={back} /></b></>}</button>
      </div>}
    </section>
  );
}
