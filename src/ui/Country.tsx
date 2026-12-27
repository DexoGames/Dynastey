import { useEffect, useRef } from "react";
import { drawChart, survey, type Look } from "../stage/chart";
import type { Realm } from "../sim/types";

/** A map of the whole country, standing still. `rule` is who is in charge of what, or it is only the land, in the colours of whoever has it, on whatever is behind it. */
export function Country({ realm: r, rule, className }: { realm: Realm; rule?: Pick<Look, "land" | "crowns" | "lords" | "holder">; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const el = ref.current!, now = rule ?? { land: r.regions.map((x) => x.holder), crowns: [], lords: [], holder: r.reigns.find((x) => x.end === null)?.who ?? null };
    const draw = () => {
      const w = el.clientWidth, h = el.clientHeight, d = Math.min(2, devicePixelRatio || 1);
      if (!w || !h) return;
      el.width = w * d;
      el.height = h * d;
      const c = el.getContext("2d")!;
      c.scale(d, d);
      drawChart(c, r, survey(r, w, h), { ...now, house: null, hover: null, names: w > 560, wash: new Map(), past: !rule, bare: !rule });
    };
    const ro = new ResizeObserver(draw);
    ro.observe(el);
    void document.fonts?.ready.then(draw);
    return () => ro.disconnect();
  }, [r, rule]);
  return <canvas ref={ref} className={className} role="img" aria-label={`Map of ${r.name}`} />;
}
