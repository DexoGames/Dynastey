import type { CSSProperties } from "react";
import type { Player } from "../player";
import { DEATH_ICON, iconOf, type IconName } from "../stage/icons";
import { ageOf, called, H, headOf, P, spouseOf, traitsOf, yearOf } from "../sim/realm";
import { feuds, isFree, otherSide } from "../sim/lords";
import { biography, madeBy } from "../sim/biography";
import { beauty } from "../sim/allure";
import { manner } from "../sim/nature";
import { aimOf } from "../sim/aims";
import { betOn } from "../sim/bets";
import type { Slipped } from "./Bets";
import type { AimKind, Happening, Id } from "../sim/types";
import { colourOf, cx, houseColour, Icon, Portrait, Prose, Shield, Shut } from "./bits";
import s from "./Dossier.module.css";

const WANTS: Record<AimKind, [IconName, string]> = {
  crown: ["crown", "Wants the crown"], avenge: ["dagger", "Wants revenge"], solve: ["question", "Wants the truth"], raise: ["crown", "Wants the crown for"], guard: ["shield", "Protects"],
  ruin: ["flag", "Wants to ruin"], restore: ["tower", "Wants back"], wed: ["ring", "Wants to marry"], sway: ["strings", "Wants to rule through"],
};

/** Everything the audience knows about one person, including what the court does not. */
export function Dossier({ player, id, following, onFollow, onPick, onSee, onSlip, onTree, onLife, onClose }: { player: Player; id: Id; following: boolean; /** Once it is over, there is only looking back. */ onTree?: () => void; onLife?: () => void; onFollow: () => void; onSlip: (x: Slipped) => void; onPick: (id: Id) => void; onSee: (e: Happening) => void; onClose: () => void }) {
  const r = player.realm, p = P(r, id), c = colourOf(r, id), st = player.stage;
  const told = (x: Id) => !st?.unborn.has(x);
  const life = player.told.filter((e) => e.who.includes(id) && e.heat >= 2 && e.type !== "saga").slice(-7).reverse();
  const story = biography(r, id, player.told, { unborn: st?.unborn, undead: st?.undead, threads: st?.hiddenThreads, title: st ? (q) => st.title(q) : undefined });
  const ties = r.bonds.filter((b) => b.a === id && b.str > 0.22 && P(r, b.b).died === null && told(b.b)).sort((a, b) => b.str - a.str);
  // Feelings can be mixed. Show only the strongest one for each person.
  const row = (k: "love" | "friend" | "grudge") => ties.filter((t, i) => t.kind === k && ties.findIndex((q) => q.b === t.b) === i).slice(0, 5);
  const sp = spouseOf(r, p);
  const kids = r.people.filter((q) => (q.father === id || q.mother === id) && told(q.id)).slice(0, 7);
  const dead = p.died !== null && !st?.undead.has(id);
  const real = r.secrets.find((x) => x.kind === "bastard" && x.subject === id && x.open && x.told);
  const imp = r.secrets.find((x) => x.kind === "impostor" && x.subject === id && x.open);
  const aim = dead ? undefined : aimOf(r, id), alive = (x: Id | null): x is Id => x !== null && P(r, x).died === null;
  // For most wants the person that matters is the one in the way. For some it is the one it is all for.
  const goal = aim && aim.kind !== "restore" && aim.about !== null ? aim.about : null, foe = aim && alive(aim.foe) && aim.foe !== goal ? aim.foe : null;
  const q = dead ? null : player.question(id), mine = q && betOn(r, q);
  // Said of the young and handsome, and of nobody in between.
  const face = ageOf(r, p) < 16 ? 0.5 : beauty(r, p), fair = face > 0.86 ? "Stunning" : face > 0.7 ? (p.sex === "f" ? "Beautiful" : "Handsome") : face < 0.12 && !p.scar ? "Plain" : null;
  const suitors = dead ? [] : r.bonds.filter((b) => b.b === id && b.kind === "love" && b.str > 0.3 && b.a !== sp?.id && P(r, b.a).died === null && told(b.a) && !row("love").some((t) => t.b === b.a)).sort((a, b) => b.str - a.str).slice(0, 5);
  const lord = dead ? undefined : player.lords.find((l) => l.who === id);
  return (
    <section data-over data-dossier className={s.dossier} style={{ "--c": c.main, "--cd": c.dark, "--cl": c.light } as CSSProperties} aria-label={player.name(id)}>
      <header>
        <Portrait realm={r} id={id} size={92} crown={r.monarch === id || st?.rivals.has(id)} rank={lord?.rank} />
        <div>
          <h2>{st ? st.title(p) : called(p)}</h2>
          {p.epithet && <em>{p.epithet}</em>}
          {lord && <em>{r.regions.filter((x) => player.land[x.id] === lord.house).map((x) => x.name).join(", ")}</em>}
          <p className={s.span}><span>{dead ? `${yearOf(r, p.born)}-${yearOf(r, p.died!)}` : Math.floor(ageOf(r, p))}</span>{dead && p.how && <Icon name={DEATH_ICON[p.how]} size={15} />}<Shield house={H(r, p.house)} size={20} /><b>{H(r, p.house).name}</b></p>
        </div>
        <Shut className={s.close} onClose={onClose} />
      </header>
      <div className={s.body} key={id}>
      {story && <p className={s.story}><Prose realm={r} text={story} onPick={onPick} /></p>}
      {ageOf(r, p) >= 3 && <div className={s.traits}>{traitsOf(p, 4).map((t) => {
        const from = madeBy(r, p, t.drive, t.high);
        const why = from && ("who" in from ? `${from.how === "blood" ? "Inherited from" : "Learned from"} ${player.name(from.who)}` : "Life did this");
        return <span key={t.label} title={why ?? undefined}>{t.label}{from && ("who" in from ? <Portrait realm={r} id={from.who} size={20} expr="calm" onPick={onPick} title={false} /> : <Icon name={iconOf(r.log[from.event])} size={13} />)}</span>;
      })}{fair && <span className={s.word}>{fair}</span>}{lord?.to === null && <span className={s.word}>Independent</span>}{ageOf(r, p) >= 18 && (p.honour < 0.28 || p.honour > 0.85) && <span className={s.word}>{p.honour < 0.28 ? "Faithless" : "True to their word"}</span>}</div>}
      {(sp || kids.length > 0) && <div className={s.kin}>{sp && <><Portrait realm={r} id={sp.id} size={38} onPick={onPick} /><Icon name="ring" size={18} /></>}{kids.map((k) => <Portrait key={k.id} realm={r} id={k.id} size={30} onPick={onPick} />)}</div>}
      {aim && aim.grip > 0.25 && <div className={cx(s.ties, s.aim)}>
        <Icon name={WANTS[aim.kind][0]} size={20} /><span className={goal !== null || foe !== null || aim.kind === "restore" ? "sr" : undefined}>{WANTS[aim.kind][1]}</span>
        {aim.kind === "restore" && <b>{r.regions[aim.about!].name}</b>}
        {goal !== null && <Portrait realm={r} id={goal} size={38} onPick={onPick} />}
        {foe !== null && <><Icon name="swords" size={15} /><Portrait realm={r} id={foe} size={38} expr="angry" onPick={onPick} /></>}
      </div>}
      {ties.length > 0 && <div className={s.bonds}>{(["love", "friend", "grudge"] as const).map((k) => row(k).length > 0 && (
        <div key={k} className={cx(s.ties, s[k])}><Icon name={k === "love" ? "heart" : k === "friend" ? "hands" : "dagger"} size={17} /><span className="sr">{k === "love" ? "Loves" : k === "friend" ? "Trusts" : "Hates"}</span>{row(k).map((t) => <Portrait key={t.b} realm={r} id={t.b} size={34} onPick={onPick} />)}</div>
      ))}</div>}
      {suitors.length > 0 && <div className={cx(s.ties, s.love)}><Icon name="heart" size={17} /><span>Loved by</span>{suitors.map((b) => <Portrait key={b.a} realm={r} id={b.a} size={34} expr="love" onPick={onPick} />)}</div>}
      {real && real.other !== null && <div className={cx(s.ties, s.secret)}><Icon name="mask" size={17} /><span>{p.trueMother !== null ? "Parents:" : "Father:"}</span>{p.trueMother !== null && <Portrait realm={r} id={p.trueMother} size={34} onPick={onPick} />}<Portrait realm={r} id={real.other} size={34} onPick={onPick} /></div>}
      {!real && !p.raised && !dead && p.doubt > 0.25 && <div className={cx(s.ties, s.secret)}><Icon name="mask" size={17} /><span>Father in doubt</span></div>}
      {imp && <div className={cx(s.ties, s.secret)}><Icon name="mask" size={17} /><span>Impostor</span></div>}
      {life.length > 0 && <ol className={s.life}>{life.map((e) => <li key={e.id}><button onClick={() => onSee(e)} aria-label={`Go to ${yearOf(r, e.t)}`}><Icon name={iconOf(e)} size={13} />{yearOf(r, e.t)}</button><p><Prose realm={r} text={e.text} onPick={onPick} /></p></li>)}</ol>}
      </div>
      {onLife ? <div className={s.do}><button className={s.follow} onClick={onLife}>Life story</button><button className={s.money} onClick={onTree}>Family tree</button></div> : !dead && <div className={s.do}>
        <button className={cx(s.follow, following && s.on)} onClick={onFollow} aria-pressed={following}>{following ? "Following" : "Follow"}</button>
        {q && !mine && <button className={s.money} disabled={player.purse <= 0} onClick={() => onSlip({ q, pick: q.kind === "reign" ? undefined : player.side(id) })}>Bet</button>}
        {p.standing !== "cloister" && <button className={s.money} disabled={player.purse <= 0} onClick={() => onSlip({ to: id })}>Send money</button>}
      </div>}
    </section>
  );
}

/** A family: what they are like, who leads them, and who is left. */
export function HouseCard({ player, id, onPick, onClose }: { player: Player; id: Id; onPick: (id: Id) => void; onClose: () => void }) {
  const r = player.realm, st = player.stage, h = H(r, id), head = headOf(r, id), c = houseColour(h);
  const us = r.people.filter((p) => p.house === id && (p.died === null || st?.undead.has(p.id)) && !st?.unborn.has(p.id)).sort((a, b) => Number(b.id === head?.id) - Number(a.id === head?.id) || a.born - b.born);
  const lord = player.lords.find((l) => l.house === id), land = r.regions.filter((x) => player.land[x.id] === id), foes = h.fallen === null ? feuds(r).filter((f) => f.houses.includes(id) && !st?.hiddenThreads.has(f.id)) : [];
  const seats = r.reigns.filter((x) => x.house === id).length;
  return (
    <section data-over data-dossier className={cx(s.dossier, s.house)} style={{ "--c": c.main, "--cd": c.dark, "--cl": c.light } as CSSProperties} aria-label={h.name}>
      <header>
        <Shield house={h} size={62} />
        <div>
          <h2>{h.name}</h2>
          <p className={s.span}>{yearOf(r, h.founded)}{h.fallen !== null && `-${yearOf(r, h.fallen)}`}{seats > 0 && <span className={s.seats}><Icon name="crown" size={15} />{seats}</span>}</p>
        </div>
        <Shut className={s.close} onClose={onClose} />
      </header>
      {land.length > 0 && <p className={s.land}>{land.map((x) => x.name).join(", ")}</p>}
      <div className={s.traits}>{manner(h, 3).map((t) => <span key={t.label}>{t.label}</span>)}{isFree(r, id) && lord?.to === null && <span className={s.word}>Independent</span>}</div>
      {foes.length > 0 && <div className={cx(s.ties, s.grudge)}><Icon name="swords" size={18} /><span className="sr">Feuds with</span>{foes.map((f) => { const o = H(r, otherSide(f, id)); return <span key={f.id} className={s.foe}><Shield house={o} size={28} />{o.name}</span>; })}</div>}
      {us.length > 0 && <div className={s.kin}>{us.slice(0, 12).map((p) => <Portrait key={p.id} realm={r} id={p.id} size={p.id === head?.id ? 46 : 32} crown={r.monarch === p.id || st?.rivals.has(p.id)} rank={p.id === lord?.who ? lord.rank : undefined} onPick={onPick} />)}</div>}
    </section>
  );
}
