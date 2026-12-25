import { useEffect, useState } from "react";
import type { Player } from "./dexo-account.js";

/** Loads the shared sign-in module (built in the Accounts project) on its own, after the page. */
export const loadAccount = () => import("./dexo-account.js");

/** The signed-in player, null while signed out, or undefined until we know. */
export function useAccount(): Player | null | undefined {
  const [player, setPlayer] = useState<Player | null | undefined>(undefined);
  useEffect(() => {
    let off = () => {}, gone = false;
    void loadAccount().then((m) => { if (!gone && m.configured) off = m.onUser(setPlayer); }).catch(() => {});
    return () => { gone = true; off(); };
  }, []);
  return player;
}
