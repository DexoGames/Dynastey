import { closeKin, emit, H, isParent, P } from "./realm";
import { siblings } from "./realm";
import { nemesis } from "./aims";
import type { EventType, Happening, Id, Realm, Saga } from "./types";

/** Two people, and everything they have done to each other. */
const between = (s: Realm, a: Id, b: Id, types: EventType[]) => s.log.filter((x) => types.includes(x.type) && x.who.length > 1 && (x.who[0] === a && x.who[1] === b || x.who[0] === b && x.who[1] === a));

/**
 * The story sifter. It reads the log after the fact, looking for shapes that
 * nobody planned: a feud, a revenge, a climb from nowhere. Finding one names it,
 * and the director then prefers beats that keep it going.
 */
const HOSTILE: EventType[] = ["insult", "plot", "foiled", "murder", "wrongcup", "duel", "battle", "execute", "exile", "jail", "annul", "reveal", "betray", "elope", "exposed", "rebel", "blackmail", "jilt", "ambush", "challenge", "deposed", "oathbreak", "default", "rumour", "slighted"];

function note(s: Realm, key: string, title: string, who: Id[], houses: Id[], events: Id[], size: number, text: string) {
  const old = s.sagas.find((g) => g.key === key);
  if (old) {
    const grew = size > old.size;
    old.size = Math.max(size, old.size);
    old.events = events;
    old.t = s.t;
    if (!grew) return;
    old.title = title;
    return;
  }
  const g: Saga = { id: s.nextId++, key, title, who, houses, events, t: s.t, size };
  s.sagas.push(g);
  emit(s, "saga", { who, houses, causes: events.slice(-4), heat: 5, title, text });
}

const chainHas = (s: Realm, e: Happening, f: (x: Happening) => boolean, depth = 6): Happening | null => {
  if (depth === 0) return null;
  for (const c of e.causes) {
    const x = s.log[c];
    if (f(x)) return x;
    const y = chainHas(s, x, f, depth - 1);
    if (y) return y;
  }
  return null;
};

export function sift(s: Realm, from: number) {
  const fresh = s.log.slice(from);
  for (const e of fresh) {
    if (e.type === "saga") continue;

    // A feud: the same two houses, hurting each other, again and again.
    if (HOSTILE.includes(e.type) && e.who.length > 1) {
      const [a, b] = [P(s, e.who[0]).house, P(s, e.who[1]).house];
      if (a !== b) {
        const run = s.log.filter((x) => x.t > s.t - 12 * 45 && HOSTILE.includes(x.type) && x.who.length > 1 && x.heat > 3.5 &&
          [P(s, x.who[0]).house, P(s, x.who[1]).house].sort().join() === [a, b].sort().join());
        if (run.length >= 7) {
          const [x, y] = [a, b].sort((p, q) => p - q);
          const years = Math.round((s.t - run[0].t) / 12);
          note(s, `feud-${x}-${y}`, `The ${H(s, x).name} and ${H(s, y).name} feud`, [], [x, y], run.map((r) => r.id), run.length,
            `{h0} and {h1} have fought for ${Math.max(1, years)} years.`);
        }
      }
    }

    // Brothers and sisters who never got over it.
    if ((HOSTILE.includes(e.type) || e.type === "squabble" || e.type === "cadet" || e.type === "war") && e.who.length > 1) {
      const [a, b] = [P(s, e.who[0]), P(s, e.who[1])];
      if (siblings(a, b)) {
        const run = s.log.filter((x) => x.who[0] !== undefined && x.who[1] !== undefined && [x.who[0], x.who[1]].includes(a.id) && [x.who[0], x.who[1]].includes(b.id) && (HOSTILE.includes(x.type) || x.type === "squabble" || x.type === "cadet" || x.type === "war"));
        if (run.length >= 5) { const [x, y] = [a, b].sort((p, q) => p.id - q.id); note(s, `sib-${x.id}-${y.id}`, `${x.name} against ${y.name}`, [x.id, y.id], [], run.map((q) => q.id), run.length, "{0} and {1} grew up together, and never forgave it."); }
      }
    }

    const killer = e.who[0] !== undefined && P(s, e.who[0]).died === e.t ? P(s, e.who[0]).killer : undefined;
    if (killer !== undefined && ["death", "murder", "execute", "wrongcup"].includes(e.type)) {
      const dead = P(s, e.who[0]);
      const k = P(s, killer);
      // Blood for blood: the killer's kin were killed by the one now dead.
      const wrong = chainHas(s, e, (x) => x.type === "suspect" && x.who[0] === k.id && x.who[1] === dead.id, 4);
      const olds = s.people.filter((v) => v.killer === dead.id && v.id !== k.id && closeKin(s, v, k) && s.t - v.died! > 24);
      const old = olds.find((v) => chainHas(s, e, (x) => x.how !== undefined && x.who[0] === v.id)) ?? olds[0];
      const real = wrong ? P(s, wrong.who[2]).killer : undefined;
      if (wrong && real !== undefined && real !== k.id) {
        const z = P(s, wrong.who[2]), first = s.log.find((x) => x.how && x.who[0] === z.id);
        note(s, `wrong-${dead.id}`, `The wrong ${dead.sex === "f" ? "woman" : "man"}`, [k.id, dead.id, z.id, real], [k.house], [...(first ? [first.id] : []), wrong.id, e.id], 1, "{0} killed {1} for {2}. It was {3} all along.");
      } else if (old) {
        const first = s.log.find((x) => x.who[0] === old.id && x.t === old.died);
        note(s, `blood-${old.id}-${dead.id}`, "Blood for blood", [k.id, old.id, dead.id], [k.house], [...(first ? [first.id] : []), e.id], 1,
          `{2} killed {1}. ${Math.max(1, Math.round((s.t - old.died!) / 12))} years later, {0} has killed {2}.`);
      }
      if (closeKin(s, k, dead) && e.type !== "execute" && dead.fame > 2 && !e.title) e.title = "Kinslayer";
      if (k.kills === 4 && !e.title) e.title = `The many funerals of ${k.name}`;
    }

    // It ends, and nobody is dead.
    if ((e.type === "mend" || e.type === "amends") && e.who.length > 1) {
      const run = between(s, e.who[0], e.who[1], [...HOSTILE, "confront", "suspect"]);
      if (run.length >= 4) note(s, `peace-${Math.min(e.who[0], e.who[1])}-${Math.max(e.who[0], e.who[1])}`, "Enough", [e.who[0], e.who[1]], [], [...run.slice(-3).map((x) => x.id), e.id], 1, `{0} and {1} have stopped, after ${Math.max(1, Math.round((s.t - run[0].t) / 12))} years.`);
    }

    // Years of somebody else's reign.
    if (e.type === "defy" || e.type === "reckon" || e.type === "outdone" || (e.how && e.who[0] !== undefined)) {
      const [q, k] = e.type === "defy" ? [e.who[1], e.who[0]] : e.type === "reckon" ? [e.who[1], e.who[2]] : e.type === "outdone" ? [e.who[1], e.who[2]] : [-1, e.who[0]];
      const first = s.log.filter((x) => x.type === "sway" && x.who[1] === k && (q < 0 || x.who[0] === q)).pop();
      if (first && s.t - first.t >= 72 && !s.log.some((x) => x.t > first.t && x.id !== e.id && (x.type === "defy" || x.type === "outdone") && x.who.includes(k) && x.who.includes(first.who[0])))
        note(s, `puppet-${first.who[0]}-${k}`, `The reign of ${P(s, first.who[0]).name}, uncrowned`, [first.who[0], k], [P(s, first.who[0]).house], [...s.log.filter((x) => x.causes.includes(first.id)).slice(0, 2).map((x) => x.id), first.id, e.id], 1, `{0} ruled through {1} for ${Math.round((s.t - first.t) / 12)} years.`);
    }
    // Three people, one of whom was always going to lose.
    if (e.type === "duel" || e.type === "murder" || e.type === "execute" || e.type === "choose") {
      const root = chainHas(s, e, (x) => x.type === "jealous" && (e.type === "choose" || e.who.slice(0, 2).every((id) => x.who.slice(0, 2).includes(id))), 4);
      if (root && root.t < e.t) { const [a, c, b] = root.who; note(s, `three-hearts-${b}-${Math.min(a, c)}`, `${P(s, a).name}, ${P(s, b).name} and ${P(s, c).name}`, [a, b, c], [], [...root.causes.slice(-1), root.id, e.id], 1, e.type === "choose" ? "{0} and {2} both loved {1}. Only one of them still speaks to {1}." : "{0} and {2} both loved {1}. It did not end well."); }
    }
    if (e.was) {
      const c = P(s, e.was.child), n = Math.floor((s.t - c.born) / 12), f = c.father;
      const trail = s.log.filter((x) => !x.quiet && ["hint", "whisper", "rumour", "birth"].includes(x.type) && x.who.includes(c.id)).slice(-4).map((x) => x.id);
      if (n >= 14 && f !== null) note(s, `truth-${c.id}`, `${n} years a secret`, [c.id, f], [c.house], [...trail, e.id], 1, "{0} is {1}'s child. The clues were there.");
    }

    if (e.type === "coronation") {
      const p = P(s, e.who[0]);
      const born = s.log.find((x) => x.who[0] === p.id && (x.type === "birth" || x.type === "lovechild"));
      const cast = s.log.find((x) => (x.type === "exile" || x.type === "jail" || x.type === "disinherit") && (x.type === "disinherit" ? x.who[1] : x.who[0]) === p.id);
      if (cast) note(s, `back-${p.id}`, "From the gutter to the throne", [p.id], [p.house], [cast.id, e.id], 1, `${cast.type === "exile" ? "Banished" : cast.type === "jail" ? "Locked away" : "Disinherited"} ${Math.max(1, Math.round((s.t - cast.t) / 12))} years ago, {0} now wears the crown.`);
      else if (p.raised || (born?.type === "lovechild" && !born.secret)) note(s, `bastard-${p.id}`, "The bastard king".replace("king", p.sex === "f" ? "queen" : "king"), [p.id], [p.house], [born?.id ?? e.id, e.id], 1, "{0} was born out of wedlock, and is now crowned.");
      const recent = s.reigns.filter((r) => r.start > s.t - 60);
      if (recent.length >= 3) note(s, `three-${recent[0].start}`, `The years of ${["", "", "", "three", "four", "five", "six"][Math.min(6, recent.length)]} crowns`, recent.map((r) => r.who).slice(-3), [], recent.map((r) => s.log.find((x) => x.type === "coronation" && x.t === r.start)?.id ?? e.id), recent.length, "{0}, then {1}, then {2}, all inside five years.");
      const fake = s.secrets.find((x) => x.kind === "forgery" && x.subject === p.id && x.open);
      if (fake && fake.other !== null) note(s, `paper-${p.id}`, "A paper crown", [p.id, fake.other], [p.house], [fake.event, e.id], 1, p.paper && p.paper.by !== p.id && !fake.known.includes(p.id) ? "{0} wears the crown because of a letter {1} never wrote. Nobody has told {0}." : "{0} wears the crown because of a letter {1} never wrote.");
      const imp = s.secrets.find((x) => x.kind === "impostor" && x.subject === p.id && x.open);
      if (imp) note(s, `imp-${p.id}`, "Nobody on the throne", [p.id], [p.house], [imp.event, e.id], 1, "The realm has crowned a stranger, and does not know it.");
      const bas = s.secrets.find((x) => x.kind === "bastard" && x.subject === p.id && x.open && x.told);
      if (bas && bas.other !== null) note(s, `cuckoo-${p.id}`, "A cuckoo crowned", [p.id, bas.other], [p.house], [bas.event, e.id], 1, "{0} is crowned by right of blood, but is {1}'s child.");
    }

    if ((e.type === "wedding" || e.type === "elope") && e.who.length > 1) {
      const [a, b] = [P(s, e.who[0]), P(s, e.who[1])];
      const feud = s.sagas.find((g) => g.key.startsWith("feud") && g.houses.includes(a.house) && g.houses.includes(b.house));
      if (feud) note(s, `lovers-${a.id}-${b.id}`, "Across the feud", [a.id, b.id], [a.house, b.house], [...feud.events.slice(-2), e.id], 1, "{0} and {1} have married across the {h0} and {h1} feud.");
      for (const x of [a, b]) {
        const n = s.unions.filter((u) => u.a === x.id || u.b === x.id).length;
        if (n >= 3) note(s, `wed-${x.id}`, `The ${["", "", "", "three", "four", "five", "six", "seven"][Math.min(7, n)]} marriages of ${x.name}`, [x.id], [x.house], s.log.filter((y) => (y.type === "wedding" || y.type === "elope") && y.who.includes(x.id)).map((y) => y.id), n, "{0} is married again.");
      }
    }

    // A child finishing what was done to a parent.
    if (e.type === "plot" && e.causes.length) {
      const by = P(s, e.who[0]);
      const root = chainHas(s, e, (x) => ["execute", "murder", "death", "reveal"].includes(x.type) && x.who.some((w) => isParent(P(s, w), by)));
      const lost = root?.who.map((w) => P(s, w)).find((q) => isParent(q, by) && q.died !== null);
      if (root && lost && lost.id !== e.who[1] && s.t - root.t > 60) note(s, `vow-${by.id}`, "A long memory", [by.id, e.who[1], lost.id], [by.house], [root.id, e.id], 1, `{0} lost {2} ${Math.round((s.t - root.t) / 12)} years ago, and has come for {1}.`);
    }
  }

  // Each of them is what the other one has to get past.
  if (s.t % 6 === 0) for (const a of s.aims) {
    if (a.foe === null || a.foe < a.who || !nemesis(s, a.who, a.foe)) continue;
    const [x, y] = [P(s, a.who), P(s, a.foe)], run = between(s, x.id, y.id, [...HOSTILE, "confront", "suspect"]);
    if (run.length < 3 || s.t - run[0].t < 24 || Math.max(x.fame, y.fame) < 3.5) continue;
    note(s, `foes-${x.id}-${y.id}`, `${x.name} and ${y.name}`, [x.id, y.id], [], run.map((q) => q.id), 1, "{0} will not stop while {1} is alive. {1} feels the same.");
  }

  const r = s.reigns[s.reigns.length - 1];
  if (r && r.end === null && s.t - r.start === 12 * 40) note(s, `long-${r.who}`, "Forty years on the throne", [r.who], [r.house], [], 1, "{0} has ruled for forty years.");
}
