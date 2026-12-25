import { createRoot } from "react-dom/client";
import { App } from "./App";
import { newSeed, playable, Player, seedFromHash, SPAN } from "./player";
import { bring } from "./account/sync";
import { covers, fetchGame, type Cover, type Game } from "./shelf";
import "./styles/globals.css";

/** Pick up where they left off: the realm in the link, or the last one played if it is not over yet. */
async function last(seed: number): Promise<Game | null> {
  // Nobody should have to wait for a browser that has trouble finding its own storage, or for a slow connection.
  const all = (await within(1500, covers())) ?? [], c: Cover | undefined = seed ? all.find((x) => x.realm.seed === seed) : all[0]?.realm.t < SPAN ? all[0] : undefined;
  if (!c) return null;
  const g = (c.away && await within(4000, bring(c.id))) || await within(1500, fetchGame(c.id));
  return g && playable(g) ? g : null;
}
const within = <T,>(ms: number, p: Promise<T>) => Promise.race([p, new Promise<null>((ok) => setTimeout(ok, ms, null))]);

const seed = seedFromHash();
void last(seed).then((g) => {
  createRoot(document.getElementById("root")!).render(<App player={new Player(g ?? (seed || newSeed()))} />);
});
