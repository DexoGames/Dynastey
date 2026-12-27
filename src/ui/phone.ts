import { useSyncExternalStore } from "react";

const narrow = matchMedia("(max-width: 900px)");
/** Held in one hand, or a window about that size. The tree gets the screen, and everything else waits along the bottom. */
export const usePhone = () => useSyncExternalStore((f) => { narrow.addEventListener("change", f); return () => narrow.removeEventListener("change", f); }, () => narrow.matches);
