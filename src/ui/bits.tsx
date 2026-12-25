import { createContext, Fragment, useContext, useEffect, useRef, type CSSProperties } from "react";
import { ICONS, type IconName } from "../stage/icons";
import { card, drawCoronet, drawFace, drawCrown, type Expr } from "../stage/portrait";
import { drawArms, shieldPath } from "../stage/heraldry";
import { HOUSE_COLOURS, INK, mix } from "../stage/palette";
import { ageOf, H, P } from "../sim/realm";
import type { House, Id, Realm } from "../sim/types";
import s from "./bits.module.css";

export const cx = (...xs: (string | false | null | undefined)[]) => xs.filter(Boolean).join(" ");
export const colourOf = (r: Realm, id: Id) => HOUSE_COLOURS[H(r, P(r, id).house).color];
export const houseColour = (h: House) => HOUSE_COLOURS[h.color];

/** Dead, but nobody has been told yet. */
export const Unsaid = createContext<Set<Id> | null>(null);
/** Whose name people are still wearing, for the same reason. */
export const Worn = createContext<Map<Id, Id> | null>(null);

export function Icon({ name, size = 16 }: { name: IconName; size?: number }) {
  return <svg className={s.icon} width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"><path d={ICONS[name]} fill="currentColor" /></svg>;
}

function useCanvas(size: number, h: number, key: string, draw: (c: CanvasRenderingContext2D) => void) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const el = ref.current!, d = Math.min(2, devicePixelRatio || 1);
    el.width = size * d;
    el.height = h * d;
    const c = el.getContext("2d")!;
    c.scale(d, d);
    draw(c);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [size, h, key]);
  return ref;
}

export function Portrait({ realm, id, size = 40, expr, crown, rank, label, onPick, title = true }: { realm: Realm; id: Id; size?: number; expr?: Expr; crown?: boolean; rank?: "duke" | "lord"; label?: string; onPick?: (id: Id) => void; title?: boolean }) {
  const p = P(realm, id), h = H(realm, useContext(Worn)?.get(id) ?? p.house), unsaid = useContext(Unsaid);
  const e: Expr = expr ?? (p.died !== null && !unsaid?.has(id) ? "dead" : "calm");
  const age = ageOf(realm, p);
  const key = [realm.seed, id, e, crown, h.color, age < 4 ? -Math.floor(age) : Math.floor(age / 4), p.scar, p.standing, p.returned].join();
  const ref = useCanvas(size, size, key, (c) => {
    c.save();
    c.scale(size / 100, size / 100);
    drawFace(c, { genes: p.genes, sex: p.sex, age, colour: HOUSE_COLOURS[h.color], pattern: h.pattern, expr: e, dress: crown ? "royal" : p.standing === "cloister" ? "cloister" : "noble", scar: p.scar, seed: id }, true);
    c.restore();
    if (e === "dead" && expr === undefined) { card(c, p.sex, 0, 0, size); c.clip(); c.globalCompositeOperation = "saturation"; c.globalAlpha = 0.88; c.fillStyle = "#808080"; c.fillRect(0, 0, size, size); }
  });
  const body = <><canvas ref={ref} style={{ width: size, height: size }} aria-hidden="true" />{crown && <Crown size={size * 0.62} jewel={HOUSE_COLOURS[h.color].main} />}{rank && !crown && <Coronet size={size * 0.58} rank={rank} jewel={HOUSE_COLOURS[h.color].main} />}</>;
  return onPick
    ? <button className={s.face} data-card={p.sex} style={{ width: size, height: size }} onClick={() => onPick(id)} aria-label={label ?? p.name} title={title ? label ?? p.name : undefined}>{body}</button>
    : <span className={s.face} data-card={p.sex} style={{ width: size, height: size }}>{body}</span>;
}

export function Crown({ size, jewel }: { size: number; jewel: string }) {
  const ref = useCanvas(size, size, jewel, (c) => { c.translate(size / 2, size * 0.92); drawCrown(c, size * 0.82, jewel); });
  return <canvas ref={ref} className={s.crown} style={{ width: size, height: size }} aria-hidden="true" />;
}

function Coronet({ size, rank, jewel }: { size: number; rank: "duke" | "lord"; jewel: string }) {
  const ref = useCanvas(size, size, rank + jewel, (c) => { c.translate(size / 2, size * 0.92); drawCoronet(c, size * 0.86, rank, jewel); });
  return <canvas ref={ref} className={s.crown} style={{ width: size, height: size }} aria-hidden="true" />;
}

export function Shield({ house, size = 40 }: { house: House; size?: number }) {
  const h = size * 1.12;
  const ref = useCanvas(size, h, `${house.id}${house.name}${house.fallen}`, (c) => {
    c.scale(size / 86, size / 86);
    c.translate(43, 46);
    c.save(); shieldPath(c); c.clip(); c.translate(-38, -42); drawArms(c, house, 76, house.arms.length ? 80 : 74, house.fallen === null || house.joined !== null ? 0 : 0.75); c.restore();
    shieldPath(c); c.lineWidth = 5; c.strokeStyle = INK; c.stroke();
  });
  return <canvas ref={ref} style={{ width: size, height: h, display: "block" }} aria-hidden="true" />;
}

/** A shield that opens the history of its house. */
export function Crest({ realm, id, size, onHouse }: { realm: Realm; id: Id; size: number; onHouse: (id: Id) => void }) {
  const h = H(realm, id);
  return <button className={s.crest} onClick={() => onHouse(id)} aria-label={h.name} title={h.name}><Shield house={h} size={size} /></button>;
}
export const Shut = ({ className, onClose }: { className: string; onClose: () => void }) => <button className={className} onClick={onClose} aria-label="Close"><svg width="12" height="12" viewBox="0 0 12 12"><path d="M1 1l10 10M11 1L1 11" stroke="currentColor" strokeWidth="2.4" /></svg></button>;

/** Renders [p12|Name] and [h3|Name] as links in their house's colours. [r5|Name] is a place. */
export function Prose({ realm, text, onPick, onHouse, dark = true }: { realm: Realm; text: string; onPick?: (id: Id) => void; onHouse?: (id: Id) => void; dark?: boolean }) {
  const parts = text.split(/(\[[phr]\d+\|[^\]]+\])/g);
  return (
    <>
      {parts.map((t, i) => {
        const m = t.match(/^\[([phr])(\d+)\|([^\]]+)\]$/);
        if (!m) return <Fragment key={i}>{t}</Fragment>;
        if (m[1] === "r") return <b key={i} className={s.name}>{m[3]}</b>;
        const id = +m[2], c = m[1] === "p" ? colourOf(realm, id) : houseColour(H(realm, id));
        const style: CSSProperties = { color: dark ? mix(c.light, "#ffffff", 0.18) : c.dark };
        const go = m[1] === "p" ? onPick : onHouse;
        return go
          ? <span key={i} role="button" tabIndex={0} className={s.ref} style={style} onClick={(e) => { e.stopPropagation(); go(id); }} onKeyDown={(e) => { if (e.key === "Enter") go(id); }}>{m[3]}</span>
          : <b key={i} className={s.name} style={style}>{m[3]}</b>;
      })}
    </>
  );
}
