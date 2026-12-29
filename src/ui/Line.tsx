import { useContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { iconOf } from "../stage/icons";
import { yearOf } from "../sim/realm";
import type { Happening, Id, Realm } from "../sim/types";
import { cx, Icon, Prose } from "./bits";
import { When } from "./when";
import s from "./Epilogue.module.css";

export const span = (a: number, b: number) => (a === b ? `${a}` : `${a}-${b}`);
/** Where to read more, about a person or a house. */
export interface Go { who: (id: Id) => void; house: (id: Id) => void }

/** Keeps marks in order and off each other, moving them as little as it can. */
function spread(at: number[], gap: number, width: number): number[] {
  const x = [...at];
  for (let i = 1; i < x.length; i++) x[i] = Math.max(x[i], x[i - 1] + gap);
  for (let i = x.length - 1; i >= 0; i--) x[i] = Math.min(x[i], i === x.length - 1 ? width : x[i + 1] - gap);
  return x;
}

/** The turning points of something, from one end of it to the other. Gold is time on the throne. */
export function Line({ realm: r, from, to, marks, crowns, first, go, children }: { realm: Realm; from: number; to: number; marks: { e: Happening; under: string; label: string }[]; crowns: { from: number; to: number }[]; first: number; go: Go; children?: ReactNode }) {
  const [at, setAt] = useState(first), now = marks[at], long = Math.max(12, to - from);
  const { stay } = useContext(When), then = now?.e.t ?? null;
  useEffect(() => { stay(then); return () => stay(null); }, [stay, then]);
  const track = useRef<HTMLDivElement>(null), [wide, setWide] = useState(900);
  useLayoutEffect(() => {
    const fit = () => { if (track.current) setWide(track.current.clientWidth); };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(track.current!);
    return () => ro.disconnect();
  }, []);
  const spots = spread(marks.map((m) => ((m.e.t - from) / long) * wide), wide < 600 ? 31 : 40, wide);
  const pos = (t: number) => `${Math.max(0, Math.min(100, ((t - from) / long) * 100))}%`;
  return (
    <div className={s.line}>
      {children}
      <div className={s.track} ref={track}>
        {crowns.map((x) => <i key={x.from} style={{ left: pos(x.from), right: `calc(100% - ${pos(x.to)})` }} />)}
        {marks.map((m, i) => <button key={m.e.id} className={cx(i === at && s.on)} style={{ left: spots[i] }} onClick={() => setAt(i)} onMouseEnter={() => setAt(i)} onFocus={() => setAt(i)} aria-label={m.label}><Icon name={iconOf(m.e)} size={17} /><small>{m.under}</small></button>)}
      </div>
      {now && <p><b>{yearOf(r, now.e.t)}</b><span><Prose realm={r} text={now.e.text} onPick={go.who} onHouse={go.house} /></span></p>}
    </div>
  );
}
