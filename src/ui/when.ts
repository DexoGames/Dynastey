import { createContext } from "react";
import type { Rule } from "../sim/atlas";

/** Looking back, the map shows the year being read about. */
export interface Past {
  /** Settle on a month until something else is opened. Nothing in particular means the end. */
  stay: (t: number | null) => void;
  /** Only for as long as it is pointed at. */
  peek: (t: number | null) => void;
}
export const When = createContext<Past>({ stay: () => {}, peek: () => {} });
/** The month being looked at, and who ruled what in it. */
export interface Then { t: number; rule: Rule }
