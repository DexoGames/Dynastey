import type { Player } from "./player";
import type { Happening } from "./sim/types";

/** Console shortcuts, development only: `ff(1200)` jumps to a month, `until(e => e.type === "war")` to the next event of a kind. */
export function devtools(player: Player) {
  const p = player as unknown as { queue: Happening[]; tell(e: Happening): void; settle(): void; advance(): void; changed(): void; grant(): void; wishes: unknown[]; realm: Player["realm"]; speed: number; told: Happening[]; now: Happening | null };
  const rest = () => { const st = player.stage! as unknown as { fx: { clear(): void }; update(dt: number): void }; st.fx.clear(); for (let i = 0; i < 200; i++) st.update(0.05); };
  const drain = () => { do { while (p.queue.length) p.tell(p.queue.shift()!); p.now = null; p.settle(); if (p.wishes.length) p.grant(); } while (p.queue.length); };
  const ff = (t: number) => { while (p.realm.t < t && !player.done) { drain(); p.advance(); } rest(); p.changed(); return [p.realm.t, p.told.length]; };
  const until = (f: (e: Happening) => boolean, limit = 2990) => {
    for (;;) {
      while (p.queue.length) {
        const hit = f(p.queue[0]);
        if (hit) rest();
        const e = p.queue.shift()!;
        p.tell(e);
        if (hit) return `${e.t} ${e.type}: ${e.text}`;
      }
      p.now = null;
      p.settle();
      if (p.wishes.length) { p.grant(); continue; }
      if (p.realm.t > limit || player.done) return "none";
      p.advance();
    }
  };
  Object.assign(window, { player, stage: player.stage, ff, until });
}
