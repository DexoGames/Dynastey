# Dynastey

A royal family tree that grows, schemes and murders itself while you watch. 250 years per realm, a different story every time. Watch it, back somebody, or send a raven and see what they do with it.

Play it at [dynastey.dexo.games](https://dynastey.dexo.games). Every push to `main` publishes it.

```bash
npm install
npm run dev        # play it
npm test           # determinism, forking, marriages, prose, tree layout, leverage, ravens
npm run tell -- 21 250 5   # read a realm as text: seed, years, minimum drama
npm run build
npx tsx scripts/stats.ts     # how often everything happens
npx tsx scripts/people.ts    # how different people and houses are
npx tsx scripts/crowd.ts     # how crowded the tree gets, and what starts wars
npx tsx scripts/blood.ts     # hidden children, and how the truth came out (add a seed to read them)
npx tsx scripts/rivals.ts    # who fights whom, who holds the land (add a seed to read it)
npx tsx scripts/lords.ts     # how long feuds and independent lords last
npx tsx scripts/lives.ts 7   # read some life stories
npx tsx scripts/annals.ts 7  # read the history of every house
npx tsx scripts/drama.ts 40  # is it any good: focus, rivalries, endings, surprise, causes
npx tsx scripts/modes.ts     # the same moment meddled with in different ways, and what came of it
npx tsx scripts/play.ts      # whole games, played by bots with different ideas
```

It always opens on the start page: a new realm to begin, the one you left, your saved realms and how it works. The seed of a realm is in the URL (`/#mira`), so a link always offers the same one, and saved realms are at `/#realms`.

| Key | |
| --- | --- |
| Space | pause |
| 1 2 3 | speed |
| R | write a letter |
| B | everything there is to bet on |
| L | saved realms |
| Esc | close a person |
| ← → | next monarch or house, on the end screen |

On a phone the tree has the screen, and the map, the story, your coins, your bets and the raven wait along the bottom. The news is only in the story there.

Drag and scroll to explore, click a person for their story so far, click a banner to see what a house is like, click **Follow** to keep them in shot, click a mark in the chronicle to see what led to it, click the strip along the bottom to visit a reign.

When the 250 years are up, you can keep watching until 500. The end screen says how much you won from betting (losses are not taken off, so a bold late bet still counts), and has the records, the best stories of the realm, every monarch and every house. Click any face to read their life and the stories they were part of, or any shield to read the history of a house: where it came from, how much land it held and when, who led it, and what became of it. The map in the corner shows the year you are reading about: point at the strip along the bottom, the chart of families, a story or a monarch, or scroll down the family tree.

## Your realms

Realms save themselves, and carry on where you left them when you open them again. **L** (or the books in the corner) opens the page with all of them. The last 3 stay by themselves, and a new one takes the place of the oldest once it is ten years old. Star a realm to keep it for good, up to 10. They are stored in your browser. Sign in with the account shared by every dexo.games site and they follow you to other devices too, with your betting record, which friends can see next to theirs.

## Your hand in it

You are nobody in particular, with a purse and one raven. Everything in `meddle.ts` goes through the same rules the characters live by, so nothing you do is guaranteed.

- **Ravens.** Tell one person one thing you have seen. Swap the face on the letter and it becomes a lie. Whether they believe it depends on who they love, and what they do about it depends on who they are. Then the bird is away for 16 months.
- **Bets** (`bets.ts`). The **Bet** button by your purse opens everything there is to bet on, and wars and coronations have one of their own. Three questions: who wins this war, will this monarch still rule in ten years, and who is crowned next. A bet always says what it pays and always pays it. Bets that are still going wait in the bottom corner, with their chances now against their chances then. Betting never changes the story. It pays out on news, as you hear it, and it stays on a side even if somebody's heir takes over the fight.
- **Sending money.** Makes somebody stronger, and nothing comes back. So you can bet on somebody and then help them, or lie about whoever is in their way. Being generous can get people talking.
- **Calling the raven home** early costs a coin for every month it had left.
- **Odds** (`odds.ts`, run in `bookie.worker.ts`) are the simulation itself, played forward many times from what is common knowledge: no hidden plots, forgeries or fathers. If you have been paying attention, you know better.

## How the story is made

Nobody writes the plot. Three layers do, each in `src/sim`:

1. **Overgenerate** (`storylets.ts`). People have inherited drives, loves, grudges and secrets. Every month, everything anyone might plausibly do is listed.
2. **Curate** (`director.ts`). A drama manager scores the list on pacing, callbacks to earlier events, stakes, novelty and who we already know, then picks one. It only chooses between things the characters already wanted. It never invents or rigs.
3. **Sift** (`sifter.ts`). Patterns are spotted after the fact (revenge, love across a feud, three crowns in five years), named, and fed back so the director can build on them.

Every event stores the events that caused it.

## Where characters come from

`nature.ts`. People are born with a nature, mostly from one parent or the other with a surprise or two. Until 17, whoever is actually raising them pulls on it: parents, a regent, or the lord holding them hostage. A loved carer is copied, a hated one is defied, and stubborn children ignore both. Houses have ways of their own, a slow average of their people. After that, betrayals, wars and deaths leave marks, and time wears them down.

## What lets the big stories happen

None of these is a scripted plot. They are rules that anyone can end up caught in.

- `houses.ts`: who inherits a house, and when houses split, join or die out. A close relative of the last monarch who has another surname takes the royal one with the crown, so a dynasty only ends when the crown really leaves the family.
- `land.ts`: the map, and the only source of a house's power. Regions differ in wealth and temper, remember old families, and slip away from lords who are cruel, distant or own too much. Neighbours take what is empty or badly held. A lord who has managed without a king for long enough can put on a second crown, and other houses choose who to kneel to.
- `lords.ts`: everybody between the crown and the country. Whoever leads a house with land is a lord, and with three regions a duke. Under a weak crown they can stop answering to it: no taxes, no royal justice, no fighting in its wars, until they are beaten or won back. Houses also keep count of what has been done to them. Enough of it is a feud, which each new head inherits with the land, and which ends in a wedding, a handshake, forgetting, or one family left.
- `claims.ts`: anyone with a better case than the monarch can gather backers and say so. The monarch can back down, bargain or fight.
- `vows.ts`: oaths, debts, betrothals and hostages, and what breaking them costs.
- `aims.ts`: what somebody wants more than anything else, and who is in the way. Events give people aims, aims bend what they do next, and an aim can be inherited, given up or finished.
- `right.ts`: how much the realm thinks a house deserves to rule. It is earned and lost by behaviour, and it is a different thing from power.
- `sway.ts`: whose decisions the crown's decisions really are. Love, debt, friendship, childhood and secrets are all strings on a monarch, set against how much spine they have. With enough of them, somebody else judges, gives and forgives, and the crown takes the blame.
- `paper.ts`: claims somebody made up. A forgery works as well as the real thing until it is held up to the light, and whoever finds out and says nothing has a string on whoever is wearing the crown. The one being crowned may not know.
- `hearts.ts`: love that goes one way, or to somebody who is looking at somebody else.
- `intrigue.ts`: sibling rivalry, favourites, rumours, kingmakers and peace talks that may not be meant.
- `names.ts`: short names in six tongues. A house starts with one, and takes on others as people marry in, or when two houses join. Children are called after the dead of their family, and most of all after its kings and queens, so numerals build up.
- `relevance.ts`: who the story is about. People who stop mattering are drawn small, then retire to the country with their household. They still age and die there, and are sent for if the crown or their house comes down to them.
- `blood.ts`: who somebody's parents are, and who knows it. A mother in trouble picks whatever suits her (name him, stay silent, marry fast, give the child away). Looks, odd kindness and gossip make people suspect, and what they do about it depends on who they are.
- `biography.ts`: turns a life into a few short sentences, using only what has been shown: where they came from, up to six turning points, who they could not let go of, how it ended and what came of it.
- `annals.ts`: the same for a house, from the books it keeps as it goes: who has led it, and how much land it held each year.
- `atlas.ts`: works out the map of any month from what happened, so realms saved before it existed have one too.
- `legend.ts`: looks back when it is over. It follows causes backwards from the biggest events to find the stories that led to them, for the whole realm or for one person, and keeps the records.

## Where things are

- `src/sim`: the realm. No DOM, plain JSON state with its own random stream, so `fork(realm)` runs a possible future without touching the real one. The odds are made with it.
- `src/stage`: the canvas tree. `layout.ts` keeps parents side by side and hangs children from their own couple, `acting.ts` choreographs each kind of event, `portrait.ts` draws faces from genes, as stained glass (men are square cards and women are arched, and the sun behind them moves with their age), `chart.ts` draws the map, `clearing.ts` finds the part of the screen that no panel is covering, for the camera to put people in (anything that opens over the tree carries `data-over`).
- `src/Root.tsx`: the start page, the saved realms and the realm being played, and which of them the address points to. The realm stays where it is while a page is open over it.
- `src/player.ts`: holds back results and reveals them one beat at a time. Pace lives in `beat()`.
- `src/lettering.ts`: which of five display fonts (all under the SIL Open Font License) a realm is lettered in, going by its name.
- `src/shelf.ts`: saved realms, in IndexedDB. A save is the whole realm plus how much of it you have been told, taken every few seconds and whenever you leave.
- `src/account`: the dexo.games account. `sync.ts` keeps the shelf in step with it: the browser always has the realm being played, and the account catches up every three minutes and whenever the page is left. If two copies differ, the one that has got further wins. The account decides which realms make way for new ones, because it hears about favourites from every device. The `dexo-account` files are built by the Accounts project, which also has the database (`realms`), so don't edit them here. To try it without the real one, see "Trying it locally" in the Accounts README.
- `src/ui`: everything around the tree.
- `/lab.html` (dev only): contact sheet of portraits, crests and icons.
- `design/portraits`: the portrait styles that were tried before the stained glass, and how to see them.
- In dev, the console has `ff(1200)` to jump to a month and `until(e => e.type === "war")` to jump to an event.
