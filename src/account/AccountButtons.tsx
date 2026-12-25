import { useEffect, useRef } from "react";
import { covers, FAVOURITES } from "../shelf";
import type { Friend } from "./dexo-account.js";
import { configured } from "./dexo-account-config.js";
import { addUp, LINES, mine } from "./stats";
import { loadAccount, useAccount } from "./useAccount";
import s from "./Account.module.css";

const make = (tag: string, name: string, text = "") => Object.assign(document.createElement(tag), { className: name, textContent: text });

/** The account panel's part for this site: how the betting has gone, and how many favourites are in it. */
async function fillRecord(box: HTMLElement) {
  const n = ((await covers()) ?? []).filter((c) => c.fav && c.up !== undefined).length, me = mine();
  if (me.realms) {
    const list = make("div", s.stats);
    for (const x of LINES) list.append(make("span", "", x.label), make("b", "", x.of(me)));
    box.append(list);
  }
  if (!n) return;
  const row = make("div", s.row), bar = make("div", s.bar), full = make("i", "");
  full.style.width = `${Math.min(1, n / FAVOURITES) * 100}%`;
  bar.append(full);
  row.append(make("span", "", "Favourite realms"), make("span", s.count, `${n} of ${FAVOURITES}`), bar);
  box.append(row);
}

/** A friend's page: their betting next to mine, with the better of the two in gold. */
async function fillFriend(friend: Friend, box: HTMLElement) {
  try {
    const { rpc } = await loadAccount();
    const them = addUp(await rpc<Record<string, unknown> | null>("dynastey_against", { friend: friend.id }) ?? {}), me = mine();
    if (!them.realms) return box.append(make("p", s.none, "No realms finished yet"));
    const list = make("div", `${s.stats} ${s.two}`);
    list.append(make("span", ""), make("i", "", "Them"), make("i", "", "You"));
    for (const x of LINES) {
      const d = x.by(them) - x.by(me);
      list.append(make("span", "", x.label), make("b", d > 0 ? s.ahead : "", x.of(them)), make("b", d < 0 ? s.ahead : "", x.of(me)));
    }
    box.append(list);
  } catch { box.append(make("p", s.none, "Couldn't load their realms")); }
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
        m.mountFriends(friends.current, { app: "dynastey", view: (friend, box) => void fillFriend(friend, box) }),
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
