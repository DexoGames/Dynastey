# Dynastey

A royal family tree that grows, schemes and murders itself while you watch. 250 years per realm, a different story every time, nothing to click unless you want to.

```bash
npm install
npm run dev        # play it
npm test           # determinism, forking, marriages, prose, tree layout
npm run tell -- 21 250 5   # read a realm as text: seed, years, minimum drama
npm run build
```

The seed is in the URL (`/#mira`), so a link always replays the same realm.

| Key | |
| --- | --- |
| Space | pause |
| 1 2 3 | speed |
| D | director's view: what could have happened, and what was picked |
| Esc | close a person |

Drag and scroll to explore, click a person to open their file, click **Follow** to keep them in shot, click a mark in the chronicle to see what led to it, click the strip along the bottom to visit a reign.

## How the story is made

Nobody writes the plot. Three layers do, each in `src/sim`:

1. **Overgenerate** (`storylets.ts`). People have inherited drives, loves, grudges and secrets. Every month, everything anyone might plausibly do is listed.
2. **Curate** (`director.ts`). A drama manager scores the list on pacing, callbacks to earlier events, stakes, novelty and who we already know, then picks one. It only chooses between things the characters already wanted. It never invents or rigs.
3. **Sift** (`sifter.ts`). Patterns are spotted after the fact (feuds, revenge, three crowns in five years), named, and fed back so the director can build on them.

Every event stores the events that caused it.

## Where things are

- `src/sim`: the realm. No DOM, plain JSON state with its own random stream, so `fork(realm)` runs a possible future without touching the real one. That is the piece betting odds would need.
- `src/stage`: the canvas tree. `layout.ts` places people, `acting.ts` choreographs each kind of event, `portrait.ts` draws faces from genes.
- `src/player.ts`: holds back results and reveals them one beat at a time. Pace lives in `beat()`.
- `src/ui`: everything around the tree.
- `/lab.html` (dev only): contact sheet of portraits, crests and icons.
- In dev, the console has `ff(1200)` to jump to a month and `until(e => e.type === "war")` to jump to an event.
