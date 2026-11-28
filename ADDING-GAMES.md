# Adding or changing a game

The launcher (`index.html`) and the offline worker (`sw.js`) read every game from `games.json`. Neither file lists games by hand, so you never edit them to add, rename, move or retire a game.

## Add a game

1. Put the build in its own folder: `<slug>/index.html` (for example `snow-fort/index.html`). The slug is lowercase letters, numbers and dashes.
2. Make its poster from a good screenshot with no menus on it:
   `python3 tools/make_poster.py snow-fort shot.png`
   That writes `posters/snow-fort.webp` (tile) and `posters/snow-fort-wide.webp` (backdrop).
3. Add one entry to the `games` list in `games.json`:

```json
{
  "slug": "snow-fort",
  "title": "Snow Fort",
  "shelf": "kids",
  "kind": "3D building game",
  "players": [1, 2],
  "tagline": "One sentence, under 150 characters, that says what you do.",
  "updated": "2026-12-05",
  "poster": "posters/snow-fort.webp",
  "backdrop": "posters/snow-fort-wide.webp",
  "tint": "#1d2f46",
  "accent": "#7cc8ff"
}
```

4. Check it: `node tools/check-catalog.mjs`. Fix anything marked ERROR.
5. Push to `main`. The launcher and the offline list pick it up on the next load.

## The fields

| Field | Needed | What it does |
| --- | --- | --- |
| `slug` | yes | Folder name and the game's id. Never change it once played, or Keep playing loses it. |
| `title` | yes | Name on the tile and in the big header. |
| `shelf` | yes | One of the `id` values in `shelves`. Order in the file is order on screen. |
| `kind` | yes | Two to four words under the title, like "3D pickleball". |
| `tagline` | yes | One sentence for the big header. No long dashes. |
| `players` | no | `[min, max]`. A max of 2 or more puts the game in Play together. |
| `updated` | no | Date of the last real change. Within 45 days it gets an Updated badge, and two or more recent dates open a New and updated row. |
| `status` | no | `"concept"` for ideas that are not full games yet. |
| `poster`, `backdrop` | no | Image paths. Without them the tile shows the title on a color card. |
| `tint`, `accent` | no | The page glow and focus ring color for this game. |
| `url` | no | Use when the game lives somewhere else (a full https link) or at another path. |
| `hidden` | no | `true` keeps the entry in the file but off the launcher. |

## Change, move or retire a game

- New version: replace the folder's `index.html`, set `updated` to today, swap the poster if it looks different.
- Move shelves: change `shelf`.
- Feature it in the big header on first load: set `"featured"` at the top of the file to its slug.
- Retire it: delete its entry (or set `"hidden": true`). The folder can stay.
- New shelf: add `{ "id": "racing", "title": "Racing" }` to `shelves` where you want it to appear.

## Rows the launcher builds by itself

Keep playing (from this device's history), New and updated (two or more recent dates), Play together (max players 2 or more), then your shelves in order.
