---
name: verify
description: Prove a McNamara Arcade change end to end before calling it done. Use after editing a game, the launcher, games.json, sw.js, posters, or tools. Covers catalog checks, playtest shots, real inputs, pause, sound, saves, and honest reporting. Not a substitute for AGENTS.md.
---

# Verify

Follow `AGENTS.md`. Do not load a full `<game>/index.html` into context. Run from the repo root. If Playwright is missing: `npm install -D playwright && npx playwright install chromium` (do not commit that install). Or set `PLAYWRIGHT_PATH`.

## One game (`<slug>/`)

1. Read that slug in `games.json` for `controls`, `players`, and `needsController`. Grep the game for pause, restart, sound labels, and save keys. Do not read the whole HTML.
2. `node tools/check-catalog.mjs` — fix every ERROR. If `tools/game-kit/` changed: `node --test tools/game-kit/target-run.test.mjs`.
3. `node tools/playtest-shot.mjs <slug> --out /tmp/playtest-<slug>`
   Add `--click-play` only when the game has a Play or Start button. Some games start on the first shot, tap, or key; `--click-play` then fails with `no Play/Start button found`. The tool serves the repo, shots desktop 1280x720, TV 1920x1080, and phone 412x915, and fails on `console.error`, page errors, or HTTP 404s. Open the PNGs. A loaded court is not yet proof of play.
4. For hands-on play: `python3 -m http.server 8000` and open `http://127.0.0.1:8000/<slug>/`. Start with a real click, tap, key, or pad button. Reach actual play (score, timer, movement, or the game's own loop), not only the menu.
5. Use every control the catalog lists: keyboard, touch, mouse, remote keys, and gamepad. A simulated pad is allowed; say it was simulated, and reinstall the mock after any navigation. Cover pause and resume, restart, the sound switches, and saved progress across reload, when the game has them. Repeat at each size the game claims (the three playtest-shot sizes unless the catalog or `AGENTS.md` names fewer).
6. If a listed control, pause, restart, save, back link, or `MUSIC ON/OFF` / `VOICE & EFFECTS ON/OFF` is missing or broken, report it. Do not skip the rest of the list.

## Launcher or catalog (`index.html`, `games.json`, `sw.js`)

1. `node tools/check-catalog.mjs` — fix every ERROR.
2. If a game, poster, or catalog row changed: `node tools/playtest-shot.mjs <slug> --out /tmp/playtest-<slug>` for each touched slug, adding `--click-play` only when that game has Play/Start. Use `--all-smoke` only when many games changed. `playtest-shot.mjs` does not open the launcher.
3. Serve the repo root and open `http://127.0.0.1:8000/`. At desktop, TV, and phone sizes: Down from the hero Play button into the rows, Left/Right to browse, Play to open a game, then the game's Arcade link or the browser Back button. Search, and confirm Recently opened after a play. Use tap on the phone size. Drive the launcher with a pad if one is connected or simulated (Down, Right, A). Left/Right on the hero Play button does not browse.
4. If `sw.js` changed, or to confirm the worker still lists games: reload twice and confirm tiles still come from `games.json`. Bump `CACHE_NAME` only when the worker's own logic changed (`AGENTS.md`).

## Report

Name the commands, sizes, inputs, and what happened. Give screenshot paths. Say plainly what you did not or could not test (real Pixel, real controller, real TV, mix loudness, offline install). A simulated phone or browser preview is never a real-device test (`AGENTS.md` rule 10).
