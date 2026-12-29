import { createContext, Fragment, useContext, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { ICONS, type IconName } from "../stage/icons";
import { card, drawCoronet, drawFace, drawCrown, hourOf, restOf, type Expr } from "../stage/portrait";
import { drawArms, shieldPath, shine } from "../stage/heraldry";
import { HOUSE_COLOURS, INK, mix } from "../stage/palette";
import { ageOf, called, H, P } from "../sim/realm";
import type { House, Id, Person, Realm } from "../sim/types";
import type { Stage } from "../stage/stage";
import s from "./bits.module.css";

export const cx = (...xs: (string | false | null | undefined)[]) => xs.filter(Boolean).join(" ");
export const colourOf = (r: Realm, id: Id) => HOUSE_COLOURS[H(r, P(r, id).house).color];
export const houseColour = (h: House) => HOUSE_COLOURS[h.color];
/** A house's colour as a background for writing. The paler ones are taken down until cream shows up on them. */
export function cloth(r: Realm, id: Id): { "--c": string; "--c-dark": string } {
  const c = colourOf(r, id), part = (x: string, i: number) => { const v = parseInt(x.slice(i, i + 2), 16) / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  let main = c.main;
  for (let t = 0.1; t < 1 && 0.2126 * part(main, 1) + 0.7152 * part(main, 3) + 0.0722 * part(main, 5) > 0.145; t += 0.1) main = mix(c.main, c.dark, t);
  return { "--c": main, "--c-dark": mix(main, "#000000", 0.45) };
}

/** Dead, but nobody has been told yet. */
export const Unsaid = createContext<Set<Id> | null>(null);
/** Whose name people are still wearing, for the same reason. */
export const Worn = createContext<Map<Id, Id> | null>(null);

/** What to call people, going by what has been announced. */
export const Titles = createContext<(p: Person) => string>(called);
export const useTitle = (r: Realm) => { const f = useContext(Titles); return (id: Id) => f(P(r, id)); };

export function Icon({ name, size = 16 }: { name: IconName; size?: number }) {
  return <svg className={s.icon} width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"><path d={ICONS[name]} fill="currentColor" /></svg>;
}

/** A number that runs to where it is going. */
export function Count({ to, from = to, wait = 0 }: { to: number; from?: number; wait?: number }) {
  const [n, setN] = useState(from), at = useRef(from);
  useEffect(() => {
    const a = at.current, start = performance.now() + wait;
    if (a === to) return;
    let raf = requestAnimationFrame(function go(t) {
      const k = Math.max(0, Math.min(1, (t - start) / 700));
      setN((at.current = Math.round(a + (to - a) * (1 - (1 - k) ** 3))));
      if (k < 1) raf = requestAnimationFrame(go);
    });
    return () => cancelAnimationFrame(raf);
  }, [to, wait]);
  return <>{n.toLocaleString("en-GB")}</>;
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
  // Hundreds of these come and go, and browsers are slow to let go of the memory.
  useEffect(() => { const el = ref.current; return () => { if (el) el.width = 0; }; }, []);
  return ref;
}

export function Portrait({ realm, id, size = 40, expr, crown, rank, label, onPick, title = true }: { realm: Realm; id: Id; size?: number; expr?: Expr; crown?: boolean; rank?: "duke" | "lord"; label?: string; onPick?: (id: Id) => void; title?: boolean }) {
  const p = P(realm, id), h = H(realm, useContext(Worn)?.get(id) ?? p.house), unsaid = useContext(Unsaid), say = useTitle(realm), name = label ?? say(id);
  const e: Expr = expr ?? (p.died !== null && !unsaid?.has(id) ? "dead" : "calm");
  const age = ageOf(realm, p), rest = restOf(p.drives);
  const key = [realm.seed, id, e, crown, h.color, age < 4 ? -Math.floor(age) : Math.floor(age / 4), hourOf(age), rest, p.scar, p.standing, p.returned].join();
  const ref = useCanvas(size, size, key, (c) => {
    c.save();
    c.scale(size / 100, size / 100);
    drawFace(c, { genes: p.genes, sex: p.sex, age, colour: HOUSE_COLOURS[h.color], expr: e, dress: crown ? "royal" : p.standing === "cloister" ? "cloister" : "noble", scar: p.scar, seed: id, rest }, true);
    c.restore();
    if (e === "dead" && expr === undefined) { card(c, p.sex, 0, 0, size); c.clip(); c.globalCompositeOperation = "saturation"; c.globalAlpha = 0.88; c.fillStyle = "#808080"; c.fillRect(0, 0, size, size); }
  });
  const body = <><canvas ref={ref} style={{ width: size, height: size }} aria-hidden="true" />{crown && <Crown size={size * 0.62} jewel={HOUSE_COLOURS[h.color].main} />}{rank && !crown && <Coronet size={size * 0.58} rank={rank} jewel={HOUSE_COLOURS[h.color].main} />}</>;
  return onPick
    ? <button className={s.face} data-card={p.sex} style={{ width: size, height: size }} onClick={() => onPick(id)} aria-label={name} title={title ? name : undefined}>{body}</button>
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
    c.save(); shieldPath(c); c.clip(); c.translate(-38, -42); drawArms(c, house, 76, house.arms.length ? 80 : 74, house.fallen === null || house.joined !== null ? 0 : 0.75); shine(c, 76, 86); c.restore();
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

/** Lights up whoever a panel is about, on the tree behind it, for as long as it is open. */
export function usePoint(stage: Stage | null, ids: Id[]) {
  const who = ids.join();
  // One panel can take over from another, so the old one has to let go before the new one takes hold.
  useLayoutEffect(() => () => stage?.point([]), [stage]);
  useLayoutEffect(() => { if (stage && who) stage.point(who.split(",").map(Number)); }, [stage, who]);
}
