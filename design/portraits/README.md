# Portrait styles

Every style tried for the portraits. The game uses **G30**, from `8-from-g21.webp`, with skin halfway between the original's and a cleaner version. `chosen-g30-in-the-game.webp` has every house colour from birth to old age.

| Picture | What is in it | See it live |
| --- | --- | --- |
| `1-first-ideas` | The first set of styles | `/styles.html` |
| `2-more-character` | The same, with more going on in the faces | `/styles.html?2` |
| `3-in-between` | Between those two | `/styles.html?3` |
| `4-shorter-heads` | The same with shorter heads, including 2d and 7d | `/styles.html?4` |
| `5-first-glass-and-2d` | 2d again, and the first stained glass, G1 to G7 | `/styles.html?5` |
| `6-paper` | Paper cut, 2e to 2j | `/styles.html?6=paper` |
| `6-glass` | Glass with moving light, G8 to G14 | `/styles.html?6=glass` |
| `7-glass-bars`, `7-glass-rays` | Ways of lighting glass, G15 to G24 | `/styles.html?7=bars`, `/styles.html?7=rays` |
| `8-from-g11` | G25 to G29 | `/styles.html?8=sun` |
| `8-from-g21` | G30 to G34 | `/styles.html?8=day` |

The two `moving-light` pages open straight in a browser. The light follows the mouse.

To see a style live, run `npm run dev` and open the address. The code is in `scripts/styles`, and none of it goes into the game: `fourth.ts` has everything from sheet 4 on, and `original.ts` is how the game drew people before the glass.
