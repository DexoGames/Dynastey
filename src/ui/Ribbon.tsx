import { useContext, useEffect, useRef } from "react";
import { SPAN, type Player } from "../player";
import { called, H, P, yearOf } from "../sim/realm";
import { roman } from "../sim/names";
import type { Id } from "../sim/types";
import { HOUSE_COLOURS, CREAM, mix } from "../stage/palette";
import { cx } from "./bits";
import { When } from "./when";
import s from "./Ribbon.module.css";

/** Two and a half centuries on one strip: whose cloth, and how loud it was. */
export function Ribbon({ player, at, onGo }: { player: Player; /** The month being looked back at. */ at: number | null; onGo: (t: number, id: Id) => void }) {
  const r = player.realm, ref = useRef<HTMLCanvasElement>(null), { peek } = useContext(When), drawn = useRef<{ realm: unknown; key: string }>({ realm: null, key: "" });
  const wide = ref.current?.clientWidth ?? innerWidth, need = (letters: number) => 12 + letters * 7.4;
  const span = Math.max(SPAN, r.t), shown = player.now?.t ?? r.t;
  const reigns = r.reigns.filter((x) => x.start < shown || x.start === 0 || player.stage?.crown.holder === x.who);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const d = Math.min(2, devicePixelRatio || 1), w = el.clientWidth, h = el.clientHeight;
    // The bars only change with the month, the news and the crown.
    const key = [w, h, d, span, shown, at, r.pulse.length, r.director.tension, ...reigns.map((x) => `${x.who},${x.house},${H(r, x.house).color},${x.start},${x.end}`)].join();
    if (drawn.current.realm === r && drawn.current.key === key) return;
    drawn.current = { realm: r, key };
    if (el.width !== Math.round(w * d) || el.height !== Math.round(h * d)) { el.width = Math.round(w * d); el.height = Math.round(h * d); }
    const c = el.getContext("2d")!;
    c.setTransform(d, 0, 0, d, 0, 0);
    c.clearRect(0, 0, w, h);
    const X = (t: number) => (t / span) * w;
    c.fillStyle = "rgba(244,227,200,.1)";
    for (let y = 0; y < span / 12; y += 25) c.fillRect(X(y * 12), h - 6, 1, 6);
    for (const x of reigns) {
      const col = HOUSE_COLOURS[H(r, x.house).color], a = x.start, b = Math.min(shown, x.end ?? shown);
      for (let y = Math.floor(a / 12); y < Math.max(b / 12, a / 12 + 0.4); y++) {
        const x1 = Math.max(X(a), X(y * 12)), x2 = Math.min(X(Math.max(b, a + 5)), X((y + 1) * 12));
        const v = r.pulse[y] ?? r.director.tension, top = h - 13 - (v / 10) * (h - 16);
        c.fillStyle = v > 6 ? mix(col.main, CREAM, 0.22) : col.main;
        c.fillRect(x1, top, x2 - x1 + 0.6, h - top);
      }
      c.fillStyle = "#151e47";
      c.fillRect(X(a), 0, 2, h);
    }
    c.fillStyle = CREAM;
    c.fillRect(X(at ?? shown) - 1, 0, 3, h);
  });
  return (
    <nav className={cx(s.ribbon, player.done && s.scrub)} aria-label="Reigns" onPointerMove={player.done ? (e) => { const b = e.currentTarget.getBoundingClientRect(); peek(Math.floor(Math.max(0, Math.min(r.t, ((e.clientX - b.left) / b.width) * span)) / 12) * 12); } : undefined} onPointerLeave={player.done ? (e) => { if (e.pointerType === "mouse") peek(null); } : undefined}>
      <canvas ref={ref} aria-hidden="true" />
      {reigns.map((x) => {
        const a = x.start / span, b = Math.min(shown, x.end ?? shown) / span, p = P(r, x.who);
        const room = (b - a) * wide, whole = p.regnal > 1 ? `${p.name} ${roman(p.regnal)}` : p.name;
        // Everybody down here wore the crown, so the name is enough. The number goes too if there is no room for it.
        const short = [whole, p.name].find((n) => room > need(n.length));
        const label = `${called(p)}${x.epithet && x.end !== null && x.end <= shown ? ` ${x.epithet}` : ""}, ${yearOf(r, x.start)}${x.end !== null && x.end <= shown ? `-${yearOf(r, x.end)}` : ""}`;
        return <button key={x.start + "-" + x.who} style={{ left: `${a * 100}%`, width: `${Math.max(0.5, (b - a) * 100)}%` }} onClick={() => onGo(x.start, x.who)} aria-label={label} data-tip={label}>{short && <span>{short}</span>}</button>;
      })}
    </nav>
  );
}
