import { Fragment, useEffect, useRef, type CSSProperties } from "react";
import { ICONS, type IconName } from "../stage/icons";
import { drawFace, drawCrown, type Expr } from "../stage/portrait";
import { drawField, drawSigil } from "../stage/sigils";
import { CREAM, HOUSE_COLOURS, INK, mix } from "../stage/palette";
import { ageOf, H, P } from "../sim/realm";
import type { House, Id, Realm } from "../sim/types";
import s from "./bits.module.css";

export const cx = (...xs: (string | false | null | undefined)[]) => xs.filter(Boolean).join(" ");
export const colourOf = (r: Realm, id: Id) => HOUSE_COLOURS[H(r, P(r, id).house).color];
export const houseColour = (h: House) => HOUSE_COLOURS[h.color];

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

export function Portrait({ realm, id, size = 40, expr, crown, onPick, title = true }: { realm: Realm; id: Id; size?: number; expr?: Expr; crown?: boolean; onPick?: (id: Id) => void; title?: boolean }) {
  const p = P(realm, id), h = H(realm, p.house);
  const e: Expr = expr ?? (p.died !== null ? "dead" : "calm");
  const age = ageOf(realm, p);
  const key = [realm.seed, id, e, crown, h.color, Math.floor(age / 4), p.scar, p.standing, p.returned].join();
  const ref = useCanvas(size, size, key, (c) => {
    c.clearRect(0, 0, size, size);
    c.save();
    c.scale(size / 100, size / 100);
    drawFace(c, { genes: p.genes, sex: p.sex, age, colour: HOUSE_COLOURS[h.color], pattern: h.pattern, expr: e, dress: crown ? "royal" : p.standing === "cloister" ? "cloister" : "noble", scar: p.scar, seed: id }, true);
    c.restore();
    if (e === "dead" && expr === undefined) { c.globalCompositeOperation = "saturation"; c.globalAlpha = 0.88; c.fillStyle = "#808080"; c.fillRect(0, 0, size, size); }
  });
  const body = <><canvas ref={ref} style={{ width: size, height: size }} aria-hidden="true" />{crown && <Crown size={size * 0.62} jewel={HOUSE_COLOURS[h.color].main} />}</>;
  return onPick
    ? <button className={s.face} style={{ width: size, height: size }} onClick={() => onPick(id)} aria-label={p.name} title={title ? p.name : undefined}>{body}</button>
    : <span className={s.face} style={{ width: size, height: size }}>{body}</span>;
}

export function Crown({ size, jewel }: { size: number; jewel: string }) {
  const ref = useCanvas(size, size, jewel, (c) => { c.clearRect(0, 0, size, size); c.translate(size / 2, size * 0.92); drawCrown(c, size * 0.82, jewel); });
  return <canvas ref={ref} className={s.crown} style={{ width: size, height: size }} aria-hidden="true" />;
}

export function Shield({ house, size = 40 }: { house: House; size?: number }) {
  const col = HOUSE_COLOURS[house.color], h = size * 1.12;
  const ref = useCanvas(size, h, `${house.id}${house.name}${house.fallen}`, (c) => {
    c.clearRect(0, 0, size, h);
    c.scale(size / 86, size / 86);
    c.translate(43, 46);
    const main = house.fallen === null ? col.main : mix(col.main, "#6f6a60", 0.75);
    const path = () => { c.beginPath(); c.moveTo(-38, -42); c.lineTo(38, -42); c.lineTo(38, 4); c.lineTo(24, 28); c.lineTo(0, 44); c.lineTo(-24, 28); c.lineTo(-38, 4); c.closePath(); };
    c.save(); path(); c.clip(); c.fillStyle = main; c.fillRect(-40, -44, 80, 92);
    c.save(); c.translate(-40, -44); c.scale(0.8, 0.9); drawField(c, house.pattern, mix(main, col.dark, 0.45)); c.restore();
    c.translate(-31, -38); c.scale(0.62, 0.62); drawSigil(c, house.sigil, CREAM, col.dark); c.restore();
    path(); c.lineWidth = 5; c.strokeStyle = INK; c.stroke();
  });
  return <canvas ref={ref} style={{ width: size, height: h, display: "block" }} aria-hidden="true" />;
}

/** Renders [p12|Name] and [h3|Name] as links in their house's colours. */
export function Prose({ realm, text, onPick, dark = true }: { realm: Realm; text: string; onPick?: (id: Id) => void; dark?: boolean }) {
  const parts = text.split(/(\[[ph]\d+\|[^\]]+\])/g);
  return (
    <>
      {parts.map((t, i) => {
        const m = t.match(/^\[([ph])(\d+)\|([^\]]+)\]$/);
        if (!m) return <Fragment key={i}>{t}</Fragment>;
        const id = +m[2], c = m[1] === "p" ? colourOf(realm, id) : houseColour(H(realm, id));
        const style: CSSProperties = { color: dark ? mix(c.light, "#ffffff", 0.18) : c.dark };
        return m[1] === "p" && onPick
          ? <span key={i} role="button" tabIndex={0} className={s.ref} style={style} onClick={(e) => { e.stopPropagation(); onPick(id); }} onKeyDown={(e) => { if (e.key === "Enter") onPick(id); }}>{m[3]}</span>
          : <b key={i} className={s.name} style={style}>{m[3]}</b>;
      })}
    </>
  );
}
