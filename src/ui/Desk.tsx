import { useState, type CSSProperties } from "react";
import type { Player } from "../player";
import { believes, deeds, hearers, lies, type Deed } from "../sim/meddle";
import { closeKin, headOf, living, opinion, P, spouseOf, traitsOf } from "../sim/realm";
import type { Id, Realm, Word } from "../sim/types";
import type { IconName } from "../stage/icons";
import type { Expr } from "../stage/portrait";
import { colourOf, cx, Icon, Portrait } from "./bits";
import s from "./Desk.module.css";

const SIGN: Record<Word["kind"], IconName> = { murder: "dagger", lie: "dagger", plot: "goblet", claim: "crown", affair: "heart", blood: "cradle", forgery: "quill", sway: "strings" };
const SAYS: Record<Word["kind"], (a: string, b: string) => string> = {
  murder: (a, b) => `${a} killed ${b}.`, lie: (a, b) => `${a} killed ${b}.`, plot: (a, b) => `${a} wants ${b} dead.`, claim: (a, b) => `${a} wants ${b}'s crown.`,
  forgery: (a, b) => `${a}'s letter from ${b} is a forgery.`, sway: (a, b) => `${a} is ruling through ${b}.`,
  affair: (a, b) => `${a} is in love with ${b}.`, blood: (a, b) => `${a} is ${b}'s child.`,
};
/** What they look as if they might do. It is only a look. */
const LOOK: Record<Deed, Expr> = { tell: "angry", duel: "angry", scheme: "sly", squeeze: "sly", join: "sly", claim: "glad", back: "glad", warn: "fear", bury: "calm" };

/** The person on the other end of it: the dead, the target, the lover, the father. */
function other(r: Realm, w: Word): Id {
  if (w.kind === "lie") return w.dead;
  if ("secret" in w) return r.secrets.find((x) => x.id === w.secret)?.other ?? w.about;
  const t = r.threads.find((x) => x.id === w.thread);
  return t?.kind === "sway" ? t.over : t?.kind === "plot" ? t.victim : t?.kind === "claim" ? t.against : t?.kind === "affair" ? (t.a === w.about ? t.b : t.a) : w.about;
}

/** One letter: what it says, and who gets it. */
export function Desk({ player, start, onClose }: { player: Player; start: Word | null; onClose: () => void }) {
  const r = player.realm, all = player.known();
  const [w, setW] = useState<Word | null>(start ?? all[0] ?? null);
  const [to, setTo] = useState<Id | null>(null);
  const [swap, setSwap] = useState(false);
  const st = player.stage, here = (id: Id) => !st?.unborn.has(id), king = st ? st.crown.holder : r.monarch;
  if (!w) return <section className={cx(s.desk, s.none)} aria-label="Letter"><Icon name="raven" size={30} /><p>No secrets to tell. Yet.</p><Shut onClose={onClose} /></section>;

  const b = other(r, w), A = P(r, w.about), B = P(r, b);
  const feels = (p: Id, q: Id): "love" | "hate" | null => { const v = opinion(r, P(r, p), P(r, q)); return p === q ? null : v > 34 ? "love" : v < -22 ? "hate" : null; };
  const care = (id: Id) => { const p = P(r, id); return (id === b ? 6 : 0) + (closeKin(r, p, B) ? 3 : 0) + (spouseOf(r, p)?.id === w.about ? 3 : 0) + (id === king ? 2.5 : 0) + (headOf(r, p.house)?.id === id ? 1.5 : 0) + p.fame * 0.22; };
  const readers = hearers(r, w).filter(here).sort((x, y) => care(y) - care(x)).slice(0, 10);
  const look = (id: Id): Expr => (believes(r, P(r, id), w) ? LOOK[deeds(r, P(r, id), w)[0].deed] : "glad");
  // Any murder can be blamed on somebody else.
  const dead = w.kind === "murder" || w.kind === "lie" ? b : null, truth = dead !== null ? P(r, dead).killer : undefined;
  const blame = dead === null ? [] : living(r).filter((p) => p.id !== truth && p.id !== w.about && here(p.id) && p.standing !== "away").sort((x, y) => y.fame - x.fame).slice(0, 9).map((p) => p.id);
  const accuse = (id: Id) => { const x = id === truth ? all.find((q) => q.kind === "murder" && other(r, q) === dead) : lies(r, id).find((q) => q.kind === "lie" && q.dead === dead); if (x) { setW(x); setTo(null); } setSwap(false); };
  const same = (x: Word) => x.event === w.event;
  const R = to !== null ? P(r, to) : null;

  return (
    <section className={s.desk} aria-label="Letter">
      {all.length > 1 && <ul className={s.shelf} aria-label="Secrets">
        {all.map((x) => <li key={`${x.kind}${x.event}`}><button className={cx(same(x) && s.on)} onClick={() => { setW(x); setTo(null); setSwap(false); }} aria-label={SAYS[x.kind](P(r, x.about).name, P(r, other(r, x)).name)}><Portrait realm={r} id={x.about} size={32} expr="calm" /><Icon name={SIGN[x.kind]} size={17} /><Portrait realm={r} id={other(r, x)} size={32} /></button></li>)}
      </ul>}
      <div className={cx(s.letter, w.kind === "lie" && s.false)}>
        <div className={s.pair}>
          <span className={s.who} style={{ "--c": colourOf(r, w.about).main } as CSSProperties}>
            <Portrait realm={r} id={w.about} size={78} expr={w.kind === "lie" ? "fear" : "sly"} />
            {dead !== null && <button className={cx(s.quill, swap && s.on)} onClick={() => setSwap(!swap)} aria-expanded={swap} aria-label="Blame somebody else" title="Blame somebody else"><Icon name="mask" size={18} /></button>}
          </span>
          <Icon name={SIGN[w.kind]} size={38} />
          <span className={s.who} style={{ "--c": colourOf(r, b).main } as CSSProperties}><Portrait realm={r} id={b} size={78} /></span>
        </div>
        {swap
          ? <div className={s.faces}>{[...(w.kind === "lie" && truth !== undefined && P(r, truth).died === null ? [truth] : []), ...blame].map((id) => <Portrait key={id} realm={r} id={id} size={38} expr="calm" onPick={accuse} />)}</div>
          : <p className={s.words}>{SAYS[w.kind](A.name, B.name)}</p>}
      </div>
      <div className={s.to}>
        <div className={s.faces} role="group" aria-label="Send it to">
          {readers.map((id) => { const f = feels(id, w.about); return <span key={id} className={cx(s.reader, to === id && s.on)}><Portrait realm={r} id={id} size={46} expr={look(id)} crown={id === king && P(r, id).died === null} onPick={setTo} />{f && <i className={s[f]}><Icon name={f === "love" ? "heart" : "dagger"} size={12} /></i>}</span>; })}
        </div>
        {R && <div className={s.about}>
          <b>{R.name}</b>
          {traitsOf(R, 3).map((t) => <span key={t.label}>{t.label}</span>)}
        </div>}
        <button className={s.send} disabled={to === null} onClick={() => { player.send(to!, w); onClose(); }}>{R ? `Send to ${R.name}` : "Send"}</button>
      </div>
      <Shut onClose={onClose} />
    </section>
  );
}

const Shut = ({ onClose }: { onClose: () => void }) => <button className={s.close} onClick={onClose} aria-label="Close"><svg width="12" height="12" viewBox="0 0 12 12"><path d="M1 1l10 10M11 1L1 11" stroke="currentColor" strokeWidth="2.4" /></svg></button>;
