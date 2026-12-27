import { useEffect, useRef, useState } from "react";
import type { Player } from "../player";
import { drawChart, label, survey, type Chart, type Look } from "../stage/chart";
import { ICONS, type IconName } from "../stage/icons";
import { BLOOD, CREAM, INK } from "../stage/palette";
import { yearOf } from "../sim/realm";
import type { Happening, Id, Realm } from "../sim/types";
import { cx } from "./bits";
import type { Then } from "./when";
import s from "./Map.module.css";

const SIGN: Partial<Record<Happening["type"], [IconName, string]>> = { battle: ["swords", CREAM], raid: ["swords", CREAM], revolt: ["flag", BLOOD], seize: ["flag", CREAM], grant: ["scroll", CREAM], decree: ["scroll", CREAM], newhouse: ["shield", CREAM], cadet: ["shield", CREAM] };

/** Who holds what. It only ever shows what has been announced. */
export function Map({ player, then, house, onHouse, big = false, onBig }: { player: Player; /** The year being looked back at, instead of the last one. */ then: Then | null; house: Id | null; onHouse: (id: Id) => void; big?: boolean; onBig: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const mem = useRef<{ chart: Chart | null; realm: Realm | null; was: (Id | null)[]; wash: globalThis.Map<Id, { from: Id | null; x: number; y: number; t: number }>; ping: { at: Id; icon: [IconName, string] | null; t: number } | null; said: number; raf: number; key: string }>({ chart: null, realm: null, was: [], wash: new globalThis.Map(), ping: null, said: -1, raf: 0, key: "" });
  const [hover, setHover] = useState<Id | null>(null);
  const draw = useRef<() => void>(() => undefined);

  draw.current = () => {
    const el = ref.current, o = mem.current, r = player.realm;
    if (!el || !el.clientWidth) return;
    const w = el.clientWidth, h = el.clientHeight, d = Math.min(2, devicePixelRatio || 1), now = performance.now(), { land, crowns, lords } = then?.rule ?? player;
    if (o.realm !== r || !o.chart || o.chart.w !== w || o.chart.h !== h) {
      if (o.realm !== r) { o.was = [...land]; o.wash.clear(); o.ping = null; }
      o.realm = r;
      o.chart = survey(r, w, h);
      el.width = w * d;
      el.height = h * d;
      o.key = "";
    }
    const m = o.chart;
    land.forEach((to, i) => {
      if (o.was[i] === to) return;
      // New colour comes in from whichever side its owner did.
      const door = r.regions[i].near.find((n) => land[n] === to), a = m.at[i], b = door === undefined ? a : m.at[door];
      o.wash.set(i, { from: o.was[i], x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, t: now });
      o.was[i] = to;
    });
    const e = player.now;
    if (e && e.id !== o.said) { o.said = e.id; o.ping = e.at ? { at: e.at - 1, icon: SIGN[e.type] ?? null, t: now } : null; }
    if (!e) o.ping = null;
    const wash: Look["wash"] = new globalThis.Map();
    for (const [i, q] of o.wash) { const k = (now - q.t) / 900; if (k >= 1) o.wash.delete(i); else wash.set(i, { from: q.from, x: q.x, y: q.y, k: 1 - (1 - k) ** 2 }); }
    const holder = then ? then.rule.holder : player.stage?.crown.mode === "float" ? null : player.stage?.crown.holder ?? null;
    // Most of the time nothing on it has changed since it was last drawn.
    const still = !wash.size && !(o.ping && now - o.ping.t < 300), key = still ? JSON.stringify([w, h, d, land, crowns, lords, holder, house, hover, big, o.ping?.at, !!then, r.regions.map((x) => [Math.max(0.42, x.unrest), x.name, x.heart, x.since, x.wealth]), r.capital, r.houses.map((x) => [x.color, x.fallen, x.joined, x.arms.length, x.name]), document.fonts?.status]) : "";
    if (still && key === o.key) return;
    o.key = key;
    const c = el.getContext("2d")!;
    c.setTransform(d, 0, 0, d, 0, 0);
    drawChart(c, r, m, { land, crowns, lords, holder, house, hover, names: big, wash, past: !!then });
    const at = hover ?? o.ping?.at ?? null;
    if (o.ping && r.regions[o.ping.at]) {
      const k = Math.min(1, (now - o.ping.t) / 260), z = (big ? 46 : w < 220 ? 22 : 32) * (1.9 - 0.9 * k), [x, y] = m.at[o.ping.at];
      if (o.ping.icon) {
        c.save(); c.translate(x, y - (big ? 34 : 0)); c.globalAlpha = k; c.scale(z / 24, z / 24); c.translate(-12, -12);
        const p = new Path2D(ICONS[o.ping.icon[0]]);
        c.lineJoin = "round"; c.lineWidth = 4.5; c.strokeStyle = INK; c.stroke(p); c.fillStyle = o.ping.icon[1]; c.fill(p); c.restore();
      }
    }
    if (at !== null && !big && w > 220 && r.regions[at]) label(c, r.regions[at].name, m.at[at][0], m.at[at][1] + 25, 10.5, w);
    cancelAnimationFrame(o.raf);
    if (wash.size || (o.ping && now - o.ping.t < 300)) o.raf = requestAnimationFrame(() => draw.current());
  };
  useEffect(() => { draw.current(); });
  useEffect(() => {
    const ro = new ResizeObserver(() => draw.current()), o = mem.current;
    ro.observe(ref.current!);
    void document.fonts?.ready.then(() => draw.current());
    return () => { ro.disconnect(); cancelAnimationFrame(o.raf); };
  }, []);

  const hit = (e: React.MouseEvent): Id | null => {
    const el = ref.current!, b = el.getBoundingClientRect(), m = mem.current.chart, c = el.getContext("2d")!;
    if (!m) return null;
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0);
    const x = (e.clientX - b.left) * (el.clientWidth / b.width), y = (e.clientY - b.top) * (el.clientHeight / b.height), i = m.shape.findIndex((p) => c.isPointInPath(p, x, y));
    c.restore();
    return i < 0 ? null : i;
  };
  return (
    <div className={cx(s.map, big && s.big)}>
      <canvas ref={ref} role="img" aria-label={`Map of ${player.realm.name}`} style={{ cursor: hover !== null ? "pointer" : undefined }}
        onMouseMove={(e) => { const i = hit(e); if (i !== hover) setHover(i); }} onMouseLeave={() => setHover(null)}
        onClick={(e) => { const i = hit(e), h = i === null ? null : (then?.rule ?? player).land[i]; if (h !== null) onHouse(h); }} />
      {player.done && <b className={s.year}>{yearOf(player.realm, then?.t ?? player.realm.t)}</b>}
      <button onClick={onBig} aria-label={big ? "Close the map" : "Bigger map"}>
        <svg width="13" height="13" viewBox="0 0 13 13"><path d={big ? "M2 2l9 9M11 2l-9 9" : "M8 1.500h3.500V5M5 11.500H1.500V8M11 2L7.500 5.500M2 11l3.500-3.500"} stroke="currentColor" strokeWidth="2" fill="none" /></svg>
      </button>
    </div>
  );
}
