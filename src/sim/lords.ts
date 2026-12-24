import { addBond, addThread, adult, alive, bond, dropThread, emit, H, headOf, houseRel, isParent, livingHouses, opinion, P, shiftRel, threadsOf } from "./realm";
import { chance, clamp } from "./rng";
import { say } from "./acts";
import { authority, crownOver, holdings, hops, r$, seatOf } from "./land";
import { sworn } from "./vows";
import type { Add } from "./storylets";
import type { EventType, Happening, Id, Person, Realm, ThreadOf } from "./types";

/**
 * Everybody between the crown and the country. Whoever leads a family with land
 * is a lord, and with enough of it a duke. They answer to the crown for as long
 * as that seems like a good idea. Families also keep count of what has been done
 * to them, and the count is left to the children along with the land.
 */
export type Feud = ThreadOf<"feud">;
const DUKE = 3;

/** Answers to no crown at all. */
export const isFree = (s: Realm, h: Id) => H(s, h).free !== null;
/** Pays the monarch, at least in theory. */
export const loyal = (s: Realm, h: Id) => !isFree(s, h) && !crownOver(s, h);
export const feuds = (s: Realm) => threadsOf(s, "feud");
export const feudOf = (s: Realm, a: Id, b: Id): Feud | null => feuds(s).find((f) => f.houses.includes(a) && f.houses.includes(b)) ?? null;
export const otherSide = (f: Feud, h: Id): Id => (f.houses[0] === h ? f.houses[1] : f.houses[0]);

/** Give the head of a house the title that goes with its land. */
export function dub(s: Realm, h: Id): Person | null {
  const p = headOf(s, h), n = holdings(s, h).length;
  if (!p) return null;
  // A title is easier to get than to lose.
  if (n) p.rank = n >= DUKE || (p.rank === "duke" && n === DUKE - 1) ? "duke" : "lord"; else delete p.rank;
  return p;
}

// ---- keeping count ---------------------------------------------------------

const key = (a: Id, b: Id) => (a < b ? `${a}-${b}` : `${b}-${a}`);
/** What one family can do to another, and how long it takes to live down. */
const HARM: Partial<Record<EventType, number>> = {
  raid: 0.24, jilt: 0.24, annul: 0.26, betray: 0.22, foiled: 0.2, ambush: 0.3, deposed: 0.3, usurp: 0.3, rebel: 0.18, secede: 0.18, war: 0.2, cadet: 0.26, exile: 0.16, jail: 0.12, challenge: 0.14,
  oathbreak: 0.14, elope: 0.14, exposed: 0.12, blackmail: 0.12, duel: 0.1, default: 0.1, reveal: 0.1, insult: 0.06, survived: 0.2,
};
const BALM: Partial<Record<EventType, number>> = { wedding: 0.36, amends: 0.24, mend: 0.24, accord: 0.24, betrothal: 0.1 };

export function tally(s: Realm, e: Happening) {
  if (e.secret || e.who.length < 2) return;
  const [a, b] = [P(s, e.who[0]), P(s, e.who[1])], killed = e.how !== undefined && a.killer === b.id;
  const [x, y] = e.type === "cadet" ? [e.houses[0], e.houses[1]] : [a.house, b.house];
  if (x === y || H(s, x).fallen !== null || H(s, y).fallen !== null) return;
  const hurt = killed ? 0.42 : HARM[e.type] ?? 0, heal = BALM[e.type] ?? 0, k = key(x, y);
  if (!hurt && !heal) return;
  const f = feudOf(s, x, y);
  s.wrongs[k] = clamp((s.wrongs[k] ?? 0) + hurt - heal, 0, 1.4);
  if (f) {
    f.progress = clamp(f.progress + hurt * 0.7 - heal);
    if (hurt) { f.last = e.id; if (killed) f.lost[f.houses.indexOf(x) as 0 | 1]++; }
    else if (f.progress < 0.24) settle(s, f, e.id, e.type === "wedding" ? "wed" : "talk");
    return;
  }
  const [p, q] = [headOf(s, x), headOf(s, y)];
  if (!hurt || s.wrongs[k] < 0.62 || !p || !q || !holdings(s, x).length || !holdings(s, y).length || isParent(p, q) || isParent(q, p)) return;
  const past = s.log.filter((o) => o.id !== e.id && !o.secret && s.t - o.t < 12 * 30 && o.who.length > 1 && (HARM[o.type] !== undefined || o.how) && key(P(s, o.who[0]).house, P(s, o.who[1]).house) === k).slice(-2).map((o) => o.id);
  const n = emit(s, "feud", { who: [q, p], houses: [y, x], causes: [...past, e.id], heat: 5.2, text: say(s, [
    "{h0} and {h1} are enemies now.", "{0} forbids the name {h1} at dinner. It is a feud now.", "{0} and {1} stop pretending. {h0} and {h1} are at each other's throats.", "{h0} takes down every gift {h1} ever sent. The feud is official.",
  ]) });
  addThread(s, { kind: "feud", houses: [y, x], lost: [0, killed ? 1 : 0], heads: [[q.id], [p.id]], last: e.id, cause: n.id, progress: clamp(0.4 + s.wrongs[k] * 0.3) });
}

function settle(s: Realm, f: Feud, cause: Id, how: "wed" | "talk" | "time" | "gone") {
  dropThread(s, f);
  const [a, b] = f.houses, years = Math.max(1, Math.round((s.t - f.start) / 12)), n = Math.max(f.heads[0].length, f.heads[1].length), dead = f.lost[0] + f.lost[1];
  s.wrongs[key(a, b)] = 0.1;
  if (how === "gone") {
    const [lost, left] = H(s, a).fallen !== null ? [a, b] : [b, a], q = headOf(s, left);
    if (H(s, left).fallen !== null || !q) return;
    emit(s, "peace", { who: [q], houses: [left, lost], causes: [f.cause, cause], heat: years > 25 ? 6.2 : 4.6, title: years > 25 ? `The ${H(s, a).name} and ${H(s, b).name} feud` : undefined,
      text: say(s, [`{h1} is gone. After ${years} ${years === 1 ? "year" : "years"}, {0} has nobody left to hate.`, `{h0} has outlived {h1}. It took ${years} ${years === 1 ? "year" : "years"}.`]) });
    return;
  }
  if (houseRel(s, a, b) < 0) shiftRel(s, a, b, -houseRel(s, a, b) + (how === "time" ? 0 : 0.2));
  const [p, q] = [headOf(s, a), headOf(s, b)];
  if (!p || !q) return;
  const long = n > 1 ? `, after ${years} ${years === 1 ? "year" : "years"} and ${dead ? `${dead} ${dead === 1 ? "death" : "deaths"}` : "no winner"}` : `, after ${years} ${years === 1 ? "year" : "years"}`;
  emit(s, "peace", { who: [p, q], houses: [a, b], causes: [f.cause, cause], heat: years > 25 ? 6 : 4.4, title: years > 25 ? `The ${H(s, a).name} and ${H(s, b).name} feud` : undefined, text: how === "wed" ? `The wedding ends the feud between {h0} and {h1}${long}.`
    : how === "talk" ? say(s, [`{0} and {1} shake hands. The feud is over${long}.`, `{h0} and {h1} make peace${long}.`])
    : say(s, ["Nobody at {h0} can remember what {h1} did. The feud is over.", `{h0} and {h1} forget to hate each other${long}.`]) });
}

/** The land comes with a title, a debt, and a list of people not to forgive. */
export function inheritFeuds(s: Realm, next: Person, dead: Person, cause: Id): Feud | null {
  let worst: Feud | null = null;
  for (const f of feuds(s)) {
    if (!f.houses.includes(next.house)) continue;
    const foe = headOf(s, otherSide(f, next.house)), us = f.heads[f.houses.indexOf(next.house)];
    if (!us.includes(next.id)) us.push(next.id);
    if (!foe) continue;
    // Whether they mean it depends on them, and on how they felt about whoever left it to them.
    const hot = f.progress * 0.55 + next.drives.temper * 0.25 + next.drives.valour * 0.1 - next.drives.mercy * 0.3 + opinion(s, next, dead) / 400;
    if (hot > 0.18) { addBond(s, next.id, foe.id, "grudge", clamp(0.2 + hot * 0.6), f.last ?? cause); f.progress = clamp(f.progress + 0.06); if (!worst || f.progress > worst.progress) worst = f; }
    else f.progress = clamp(f.progress - 0.08);
  }
  return worst;
}

// ---- time passing ----------------------------------------------------------

export function tickLords(s: Realm) {
  for (const h of livingHouses(s)) {
    const p = headOf(s, h.id), was = p?.rank;
    dub(s, h.id);
    if (p && h.id !== (s.monarch !== null ? P(s, s.monarch).house : -1) && !p.rival && was === "lord" && p.rank === "duke")
      emit(s, "duke", { who: [p], houses: [h], causes: [s.log.filter((e) => e.land?.some((l) => l.to === h.id)).pop()?.id], heat: 3.2, text: say(s, [`{h0} holds ${holdings(s, h.id).length} regions now. {0} orders new stationery.`, `{0} has enough land to be called that now, and insists on it.`, "That makes a duchy. {0} has done the sums.", "{0} has every gate repainted, with a bigger coronet.", "The neighbours start bowing lower to {0}, just in case."]) });
  }
  for (const p of s.people) if (p.rank && p.died === null && headOf(s, p.house)?.id !== p.id) delete p.rank;
  const royal = s.monarch !== null ? P(s, s.monarch).house : null;
  for (const h of s.houses) if (h.free !== null && (h.fallen !== null || h.id === royal || crownOver(s, h.id) || !holdings(s, h.id).length)) h.free = null;
  for (const f of feuds(s)) {
    if (f.houses.some((h) => H(s, h).fallen !== null)) { settle(s, f, f.last ?? f.cause, "gone"); continue; }
    if (s.t % 12) continue;
    f.progress *= 0.966;
    const [a, b] = f.houses, cold = -0.25 - f.progress * 0.45;
    if (houseRel(s, a, b) > cold) shiftRel(s, a, b, (cold - houseRel(s, a, b)) * 0.4);
    if (f.progress < 0.15) settle(s, f, f.last ?? f.cause, "time");
  }
  if (s.t % 12 === 0) for (const k in s.wrongs) if ((s.wrongs[k] *= 0.968) < 0.03) delete s.wrongs[k];
}

// ---- what lords do about it --------------------------------------------------

const since = (s: Realm, months: number, f: (e: Happening) => boolean) => { for (let i = s.log.length - 1; i >= 0 && s.t - s.log[i].t < months; i--) if (f(s.log[i])) return true; return false; };

/** They stop answering letters from the crown, or start again. */
export function bow(s: Realm, l: Person, king: Person, causes: (Id | null | undefined)[], beaten = false) {
  const seat = seatOf(s, l.house), h = H(s, l.house);
  const e = emit(s, "kneel", { who: [l, king], houses: [l.house, king.house], causes: [h.free, ...causes], heat: 5.2, text: beaten ? say(s, ["{0} has lost, and kneels to {1}.", "{0} kneels to {1}. {1} takes {his1} time about saying rise."])
    : say(s, ["{0} kneels to {1}, and starts paying again.", seat ? `{0} brings ${r$(seat)} back under {1}'s crown.` : "{0} kneels to {1}."]) });
  h.free = null;
  shiftRel(s, l.house, king.house, beaten ? -0.05 : 0.25);
  return e;
}

export function barons(s: Realm, add: Add) {
  if (s.monarch === null) return;
  const king = P(s, s.monarch), rule = authority(s), war = threadsOf(s, "war").length > 0, cap = s.regions[s.capital];
  const reign = s.reigns[s.reigns.length - 1], young = reign && s.t - reign.start < 36 ? 0.08 : 0;
  const lords = livingHouses(s).map((h) => headOf(s, h.id)).filter((p): p is Person => !!p && p.id !== king.id && adult(s, p) && p.standing === "free");
  if (!war) for (const l of lords) {
    const seat = seatOf(s, l.house), g = bond(s, l.id, king.id, "grudge");
    if (!seat || l.house === king.house || crownOver(s, l.house)) continue;
    const gap = (H(s, l.house).power - H(s, king.house).power) / 120, like = opinion(s, l, king);
    if (!isFree(s, l.house)) {
      if (holdings(s, l.house).length < 2 || isParent(king, l) || isParent(l, king) || since(s, 12 * 10, (e) => (e.type === "unbound" || e.type === "kneel") && e.who[0] === l.id)) continue;
      const v = l.drives.ambition * 0.4 + l.drives.valour * 0.16 + (g?.str ?? 0) * 0.25 - like / 260 + gap + hops(s, seat, cap) * 0.06 + young - rule * 0.46 - (sworn(s, l.id, king.id) ? l.honour * 0.3 : 0) + 0.14;
      add("unbound", [l, king], v, 6, [g?.cause], () => {
        const e = emit(s, "unbound", { who: [l, king], houses: [l.house, king.house], causes: [g?.cause], heat: 6.4, title: `${seat.name} answers to nobody`, text: say(s, [
          `{0} stops paying {1}. ${r$(seat)} rules itself now.`, `{1}'s tax man comes back from ${r$(seat)} without his trousers. {0} is done paying.`,
          `{0} keeps this year's taxes, and next year's. {1} no longer rules ${r$(seat)}.`, `${r$(seat)} takes down {1}'s flag. {0} had one ready.`,
          `{0} kneels to nobody now. {1} is welcome to come to ${r$(seat)} and ask.`, `{0} sends {1}'s crown a bill for the last ten years. ${r$(seat)} rules itself now.`]) });
        e.at = seat.id + 1;
        H(s, l.house).free = e.id;
        addBond(s, king.id, l.id, "grudge", 0.45, e.id);
        shiftRel(s, l.house, king.house, -0.3);
      });
    } else if (s.t - s.log[H(s, l.house).free!].t > 72) {
      const v = rule * 0.45 - gap * 0.8 + like / 240 + king.drives.charm * 0.15 - l.drives.ambition * 0.3 - l.drives.valour * 0.1 - 0.04;
      add("kneel", [l, king], v, 5, [H(s, l.house).free], () => { bow(s, l, king, []); });
    }
  }
  // Somebody gets tired of it.
  for (const f of feuds(s)) {
    const [p, q] = f.houses.map((h) => headOf(s, h));
    if (!p || !q || !adult(s, p) || !adult(s, q) || p.standing !== "free" || q.standing !== "free" || since(s, 12 * 16, (e) => e.type === "parley" && e.who.includes(p.id) && e.who.includes(q.id))) continue;
    const soft = (x: Person, y: Person) => x.drives.mercy * 0.5 + x.drives.faith * 0.2 - x.drives.temper * 0.35 - (bond(s, x.id, y.id, "grudge")?.str ?? 0) * 0.4 - f.progress * 0.25 + Math.min(0.2, (s.t - f.start) / 2400);
    const [a, b] = soft(p, q) > soft(q, p) ? [p, q] : [q, p];
    add("peace", [a, b], soft(a, b) - 0.08, 4.4, [f.cause, f.last], () => {
      if (chance(s, clamp(0.2 + soft(b, a) + Math.min(0.25, (s.t - f.start) / 1800)))) { settle(s, f, f.last ?? f.cause, "talk"); return; }
      const e = emit(s, "parley", { who: [a, b], houses: [a.house, b.house], causes: [f.cause, f.last], heat: 3.8, text: say(s, ["{0} offers {1} peace. {1} sends the letter back in pieces.", ...(f.lost[0] + f.lost[1] ? ["{0} asks {1} what it would take to stop. {1} asks for the dead back."] : ["{0} invites {1} to dinner. {1} sends a dog instead."])]) });
      f.progress = clamp(f.progress + 0.05);
      f.last = e.id;
      addBond(s, a.id, b.id, "grudge", 0.2, e.id);
    });
  }
}
/** The living heads of every family with land, the strongest first. */
export const powers = (s: Realm): Person[] => livingHouses(s).filter((h) => holdings(s, h.id).length).map((h) => headOf(s, h.id)).filter((p): p is Person => !!p && alive(p) && p.id !== s.monarch).sort((a, b) => holdings(s, b.house).length - holdings(s, a.house).length || H(s, b.house).power - H(s, a.house).power);
