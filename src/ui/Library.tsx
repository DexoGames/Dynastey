import { useEffect, useState } from "react";
import { SignInPrompt } from "../account/AccountButtons";
import { cloud, remove } from "../account/sync";
import { SPAN, type Player } from "../player";
import { covers, type Cover } from "../shelf";
import { yearOf } from "../sim/realm";
import { cx, Icon, Portrait, Unsaid, Worn } from "./bits";
import s from "./Library.module.css";

/** Has nowhere to go: the account has no room for it. */
const stuck = (c: Cover) => cloud.full && !c.away && c.up === undefined;

/** Every realm that has been watched for a while, finished or not. */
export function Library({ player, onOpen, onClose }: { player: Player; onOpen: (id: number) => Promise<boolean>; onClose: () => void }) {
  const [list, setList] = useState<Cover[] | null | undefined>(undefined);
  /** About to be thrown away, if they mean it. */
  const [sure, setSure] = useState<number | null>(null);
  const [broken, setBroken] = useState<{ id: number; why: string } | null>(null);
  const [busy, setBusy] = useState<number | null>(null);
  useEffect(() => { const look = () => void covers().then(setList); player.save(); look(); return cloud.subscribe(look); }, [player]);
  useEffect(() => {
    // Nothing behind this should hear what is typed here.
    const key = (e: KeyboardEvent) => { if (e.metaKey || e.ctrlKey || e.altKey) return; e.stopPropagation(); if (document.querySelector("dialog[open]")) return; if (e.key === "Escape" || e.key.toLowerCase() === "l") onClose(); };
    addEventListener("keydown", key, true);
    return () => removeEventListener("keydown", key, true);
  }, [onClose]);
  const drop = async (c: Cover) => { setSure(null); setBroken((await remove(c)) ? null : { id: c.id, why: "Couldn't delete" }); setList(await covers()); };
  const take = async (c: Cover) => {
    if (c.id === player.id) return onClose();
    setBusy(c.id);
    if (!(await onOpen(c.id))) setBroken({ id: c.id, why: c.away ? "Couldn't fetch it" : "Too old to open" });
    setBusy(null);
  };
  return (
    <Unsaid.Provider value={null}><Worn.Provider value={null}><section className={s.library} aria-label="Saved realms">
      <h2>Saved realms</h2>
      {(list === null || player.unsaved) && <p>This browser is not letting the game save.</p>}
      {list?.length === 0 && !player.unsaved && <p>None yet. A realm is saved once it is 10 years old.</p>}
      {list?.some(stuck) && <p>Your account is full. Marked realms are only in this browser.</p>}
      {!!list?.length && <ul>
        {list.map((c) => {
          const { id, realm: r } = c;
          const heads = [...new Set(r.reigns.map((x) => x.who))].slice(-7), here = id === player.id;
          return (
            <li key={id} className={cx(here && s.here, busy === id && s.busy)}>
              <button className={s.open} onClick={() => void take(c)}>
                <span className={s.heads}>{heads.map((w) => <Portrait key={w} realm={r} id={w} size={38} expr="calm" />)}</span>
                <b>{r.name}{stuck(c) && <span title="Only in this browser"><Icon name="lone" size={15} /></span>}</b>
                <span className={s.years}>{broken?.id === id ? broken.why : `${r.startYear}-${yearOf(r)}`}<i><i style={{ width: `${Math.min(1, r.t / SPAN) * 100}%` }} /></i></span>
              </button>
              {!here && (sure === id
                ? <button key="sure" className={cx(s.bin, s.sure)} onClick={(e) => { if (e.detail < 2) void drop(c); /* the second half of a double click is not an answer */ }} onBlur={() => setSure(null)} autoFocus>Delete</button>
                : <button key="bin" className={s.bin} onClick={() => setSure(id)} aria-label={`Delete ${r.name}`} title="Delete"><Icon name="bin" size={18} /></button>)}
            </li>
          );
        })}
      </ul>}
      <SignInPrompt />
      <button className={s.close} onClick={onClose} aria-label="Close"><svg width="14" height="14" viewBox="0 0 12 12"><path d="M1 1l10 10M11 1L1 11" stroke="currentColor" strokeWidth="2.2" /></svg></button>
    </section></Worn.Provider></Unsaid.Provider>
  );
}
