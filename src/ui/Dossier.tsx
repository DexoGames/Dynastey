import type { CSSProperties } from "react";
import type { Player } from "../player";
import { DEATH_ICON, EVENT_ICON } from "../stage/icons";
import { ageOf, called, H, P, spouseOf, traitsOf, yearOf } from "../sim/realm";
import type { Happening, Id } from "../sim/types";
import { colourOf, cx, Icon, Portrait, Prose, Shield } from "./bits";
import s from "./Dossier.module.css";

/** Everything the audience knows about one person, including what the court does not. */
export function Dossier({ player, id, following, onFollow, onPick, onSee, onClose }: { player: Player; id: Id; following: boolean; onFollow: () => void; onPick: (id: Id) => void; onSee: (e: Happening) => void; onClose: () => void }) {
  const r = player.realm, p = P(r, id), c = colourOf(r, id), st = player.stage;
  const told = (x: Id) => !st?.unborn.has(x);
  const life = player.told.filter((e) => e.who.includes(id) && e.heat >= 2 && e.type !== "saga").slice(-7).reverse();
  const ties = r.bonds.filter((b) => b.a === id && b.str > 0.22 && P(r, b.b).died === null && told(b.b)).sort((a, b) => b.str - a.str);
  // Feelings can be mixed. Show only the strongest one for each person.
  const row = (k: "love" | "friend" | "grudge") => ties.filter((t, i) => t.kind === k && ties.findIndex((q) => q.b === t.b) === i).slice(0, 5);
  const sp = spouseOf(r, p);
  const kids = r.people.filter((q) => (q.father === id || q.mother === id) && told(q.id)).slice(0, 7);
  const dead = p.died !== null && !st?.undead.has(id);
  const real = r.secrets.find((x) => x.kind === "bastard" && x.subject === id && x.open);
  const imp = r.secrets.find((x) => x.kind === "impostor" && x.subject === id && x.open);
  return (
    <section className={s.dossier} style={{ "--c": c.main, "--cd": c.dark, "--cl": c.light } as CSSProperties} aria-label={p.name}>
      <header>
        <Portrait realm={r} id={id} size={92} crown={r.monarch === id} />
        <div>
          <h2>{st ? st.title(p) : called(p)}</h2>
          {p.epithet && <em>{p.epithet}</em>}
          <p className={s.span}><Shield house={H(r, p.house)} size={20} /><b>{H(r, p.house).name}</b>{dead ? `${yearOf(r, p.born)}-${yearOf(r, p.died!)}` : Math.floor(ageOf(r, p))}{dead && p.how && <Icon name={DEATH_ICON[p.how]} size={15} />}</p>
        </div>
        <button className={s.close} onClick={onClose} aria-label="Close"><svg width="12" height="12" viewBox="0 0 12 12"><path d="M1 1l10 10M11 1L1 11" stroke="currentColor" strokeWidth="2.4" /></svg></button>
      </header>
      {ageOf(r, p) >= 3 && <div className={s.traits}>{traitsOf(p, 4).map((t) => <span key={t.label}>{t.label}</span>)}</div>}
      {(sp || kids.length > 0) && <div className={s.kin}>{sp && <><Portrait realm={r} id={sp.id} size={38} onPick={onPick} /><Icon name="ring" size={18} /></>}{kids.map((k) => <Portrait key={k.id} realm={r} id={k.id} size={30} onPick={onPick} />)}</div>}
      {ties.length > 0 && <div className={s.bonds}>{(["love", "friend", "grudge"] as const).map((k) => row(k).length > 0 && (
        <div key={k} className={cx(s.ties, s[k])}><Icon name={k === "love" ? "heart" : k === "friend" ? "hands" : "dagger"} size={17} /><span className="sr">{k === "love" ? "Loves" : k === "friend" ? "Trusts" : "Hates"}</span>{row(k).map((t) => <Portrait key={t.b} realm={r} id={t.b} size={34} onPick={onPick} />)}</div>
      ))}</div>}
      {real && real.other !== null && <div className={cx(s.ties, s.secret)}><Icon name="mask" size={17} /><span>Father:</span><Portrait realm={r} id={real.other} size={34} onPick={onPick} /></div>}
      {imp && <div className={cx(s.ties, s.secret)}><Icon name="mask" size={17} /><span>Impostor</span></div>}
      {life.length > 0 && <ol className={s.life}>{life.map((e) => <li key={e.id}><button onClick={() => onSee(e)} aria-label={`Go to ${yearOf(r, e.t)}`}><Icon name={e.how ? DEATH_ICON[e.how] : EVENT_ICON[e.type]} size={13} />{yearOf(r, e.t)}</button><p><Prose realm={r} text={e.text} onPick={onPick} /></p></li>)}</ol>}
      {!dead && <button className={cx(s.follow, following && s.on)} onClick={onFollow} aria-pressed={following}>{following ? "Following" : "Follow"}</button>}
    </section>
  );
}
