import { useEffect, useRef } from "react";
import { covers } from "../shelf";
import { configured } from "./dexo-account-config.js";
import { loadAccount, useAccount } from "./useAccount";
import s from "./Account.module.css";

/** As many as the database keeps for one player. */
const ROOM = 20;

/** The account panel's part for this site: how many realms are in it. */
async function fillRecord(box: HTMLElement) {
  const n = ((await covers()) ?? []).filter((c) => c.up !== undefined).length;
  if (!n) return;
  const make = (tag: string, name: string, text = "") => Object.assign(document.createElement(tag), { className: name, textContent: text });
  const row = make("div", s.row), bar = make("div", s.bar), full = make("i", "");
  full.style.width = `${Math.min(1, n / ROOM) * 100}%`;
  bar.append(full);
  row.append(make("span", "", "Realms"), make("span", s.count, `${n} of ${ROOM}`), bar);
  box.append(row);
}

/** Friends (once signed in) and the account, for the header. */
export function AccountButtons({ className }: { className?: string }) {
  const friends = useRef<HTMLDivElement>(null), account = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!configured) return;
    let off = () => {}, gone = false;
    void loadAccount().then((m) => {
      if (gone || !friends.current || !account.current) return;
      const offs = [
        m.mountFriends(friends.current, { app: "dynastey" }),
        m.mountAccount(account.current, { why: "Keep your realms on every device.", extra: (box) => void fillRecord(box) }),
      ];
      off = () => offs.forEach((f) => f());
    }).catch(() => {});
    return () => { gone = true; off(); };
  }, []);
  if (!configured) return null;
  return <><div ref={friends} className={className} hidden /><div ref={account} className={className} /></>;
}

/** Offered under a guest's realms. */
export function SignInPrompt() {
  if (useAccount() !== null) return null;
  return <button type="button" className={s.prompt} onClick={() => void loadAccount().then((m) => m.openPanel())}>Sign in to keep these on every device</button>;
}
