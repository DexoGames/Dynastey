import type { CSSProperties, ReactNode } from "react";
import type { Id, Realm } from "../sim/types";
import { colourOf, Icon, Portrait } from "./bits";
import { Roost } from "./Hand";
import s from "./How.module.css";

/** How it is played, shown with the people from whichever realm is on offer. */
export function How({ realm: r }: { realm: Realm }) {
  const king = r.monarch!, of = (id: Id) => r.people.filter((p) => p.died === null && (p.father === id || p.mother === id)), kids = of(king);
  const match = r.unions.find((u) => u.end === null && (u.a === king || u.b === king)), wed = match ? (match.a === king ? match.b : match.a) : null;
  const others = r.people.filter((p) => p.died === null && p.id !== king && p.id !== wed && !kids.includes(p)), rival = others.find((p) => p.house !== r.people[king].house) ?? others[0];
  const heir = kids[0] ?? others.find((p) => p !== rival) ?? rival, face = (id: Id, size: number, crown = false) => <Portrait key={id} realm={r} id={id} size={size} crown={crown} expr="calm" title={false} />;
  const side = (id: Id, p: number, back: number) => <span className={s.side} style={{ "--c": colourOf(r, id).main } as CSSProperties}>{face(id, 46)}<i>{p}%</i><b><Icon name="coin" size={11} />{back}</b></span>;
  const steps: [string, string, ReactNode][] = [
    ["Watch", "A royal family grows, schemes and fights over the crown for 250 years. Nobody controls them, not even you.",
      <span className={s.tree}><span>{face(king, 50, true)}{wed !== null && <><u />{face(wed, 50)}</>}</span><em /><span>{(kids.length ? kids : [heir]).slice(0, 3).map((k) => face(k.id, 36))}</span></span>],
    ["Bet", "Put coins on who wins a war or who is crowned next. The less likely it is, the more you win.",
      <span className={s.odds}>{side(heir.id, 70, 33)}<Icon name="swords" size={22} />{side(rival.id, 30, 77)}</span>],
    ["Send ravens", "Tell somebody a secret, or a lie. What they do about it is up to them.",
      <span className={s.bird}><Roost home news left={0} />{face(rival.id, 50)}</span>],
    ["Look back", "At the end, see what you won and read anybody's life story.",
      <span className={s.lives}><span>{[king, heir.id, rival.id].map((id, i) => <span key={id} style={{ flexGrow: 3 - i, "--c": colourOf(r, id).main } as CSSProperties}>{face(id, 40, true)}</span>)}</span></span>],
  ];
  return (
    <section className={s.how} aria-label="How it works">
      <h2>How it works</h2>
      <ol>{steps.map(([name, text, picture]) => <li key={name}><div className={s.picture} aria-hidden="true">{picture}</div><div><h3>{name}</h3><p>{text}</p></div></li>)}</ol>
    </section>
  );
}
