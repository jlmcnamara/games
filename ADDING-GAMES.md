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
  "play": "1 or 2 players together",
  "controls": ["gamepad", "remote", "touch"],
  "tagline": "One sentence, under 150 characters, that says what you do.",
  "updated": "2026-12-05",
  "poster": "posters/snow-fort.webp",
  "backdrop": "posters/snow-fort-wide.webp",
  "tint": "#1d2f46",
  "accent": "#7cc8ff"
}
```

4. Check it: `node tools/check-catalog.mjs`. Fix anything marked ERROR.
5. Optional playtest shots: `node tools/playtest-shot.mjs snow-fort --click-play --out /tmp/playtest-snow-fort`. That captures desktop, 1080p TV, and phone frames and fails on console or page errors. See the header of `tools/playtest-shot.mjs` for flags. Needs Playwright.
6. Push to `main`. The launcher and the offline list pick it up on the next load.

If the game needs files beside `index.html` (scripts, styles, a `.wasm` engine), keep them in the same folder and point at them with relative paths. Save for offline stores those files too, and counts the game as saved only when every needed file is on the device.

## The fields

| Field | Needed | What it does |
| --- | --- | --- |
| `slug` | yes | Folder name and the game's id. Never change it once played, or Recently opened loses it. |
| `title` | yes | Name on the tile and in the big header. |
| `shelf` | yes | One of the `id` values in `shelves`. Order in the file is order on screen. |
| `kind` | yes | Two to four words under the title, like "3D pickleball". |
| `tagline` | yes | One sentence for the big header. No long dashes. |
| `players` | yes for games | `[min, max]` counting people only, never computer opponents or buddies. A max of 2 or more puts a 2P, 3P or 4P badge on the tile, and Search finds it under "together". |
| `play` | yes for games | Short phrase in the big header, like "1 player vs computer" or "1 to 4 players, take turns". Wins over the wording built from `players`. |
| `controls` | yes for games | Any of `gamepad`, `remote`, `touch`, `keyboard`, `mouse`, from what the game's code actually reads. Shown beside Play, for example "Plays with controller, TV remote or touch" or "No controller. Plays with touch, keyboard or mouse". |
| `needsController` | no | `true` when the game can't be played without a controller. Shows "Controller needed". |
| `updated` | no | Date of the last real change. Within 45 days it gets an Updated badge, and three or more recent dates open a New and updated row. |
| `status` | no | `"concept"` for ideas and projects that are not full games yet. They go to the Extras row at the end and never count as games. |
| `poster`, `backdrop` | no | Image paths. Without them the tile shows the title on a color card. |
| `tint`, `accent` | no | The page glow and focus ring color for this game. |
| `url` | no | Use when the game lives somewhere else (a full https link) or at another path. |
| `hidden` | no | `true` keeps the entry in the file but off the launcher. |
| `versionOf` | no | Slug of the main game when this is an earlier build or remake. It gets no tile of its own; Search still finds it. |

## Change, move or retire a game

- New version: replace the folder's `index.html`, set `updated` to today, swap the poster if it looks different.
- Keeping an older build playable: give it its own folder and entry with `"versionOf": "<main slug>"`. Never list two builds of one game as two tiles.
- Move shelves: change `shelf`.
- Feature it in the big header on first load: set `"featured"` at the top of the file to its slug.
- Retire it: delete its entry (or set `"hidden": true`). The folder can stay.
- New shelf: add `{ "id": "racing", "title": "Racing" }` to `shelves` where you want it to appear.

## Catalog rules

The launcher follows the same rules as a good streaming app. `node tools/check-catalog.mjs` enforces the ones marked (checked).

1. One tile per game. Rows claim games from the top down, so a game in Recently opened or New and updated leaves its shelf for that visit. Nothing shows twice.
2. One title per game (checked). Two entries with the same title, or one title that starts with another (Canyon Ball, Canyon Ball NELA), fail the check. Keep the newest build as the game and mark the older one `versionOf`.
3. Every game lives on exactly one shelf (checked). Shelves are genres. Cross-cutting facts, like how many can play or what is new, are badges, not extra rows.
4. New and updated needs three games to show, and a shelf with fewer than three gets a note to fold it into another one. Recently opened shows from the first game opened. It is a list of what was opened, not a resume point, so it never says Resume.
5. The big header previews whatever is in focus. It is not a listing, so the featured game also keeps its tile.
6. The featured game must be a main game, not an earlier version (checked).
7. Player counts are people only (checked as a warning when missing). A game against the computer is "1 player vs computer", with no 2P badge.
8. Every game says which controls work (checked as a warning when missing), so a family knows before pressing Play whether a controller will do anything.
9. Concepts live in Extras, never on a game shelf, and are counted as projects, not games.
10. Search finds shelves by name, so searching "kids" or "sports" lists that shelf's games, the same as Browse.

## Rows the launcher builds by itself

Recently opened (from this device's history, up to 10), then New and updated (three or more games updated in the last 45 days), then your shelves in order. Games on a shelf not in the list go to More games. Concepts go last, in Extras.
