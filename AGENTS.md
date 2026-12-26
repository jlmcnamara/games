# McNamara Arcade (`jlmcnamara/games`) — Studio Agent Rules

These rules apply equally to **Claude Code**, **ChatGPT Codex**, and **Antigravity**. `CLAUDE.md` is an exact mirror of `AGENTS.md` — keep both identical when updating.

## Studio Backbone (Read First)

Before searching this repository, Google Drive, or the web, read the studio's shared source of truth:

- **Studio State & Handoffs:** `G:\My Drive\Beelink-Outputs\Cowork\Game Studio Toolkit\START-HERE.md` ([Google Drive folder](https://drive.google.com/drive/folders/1-tOCGjUlntGu3BISNB5FZrFNXa0vkTiS))
- **3D Tools & Assets Database:** [Google Sheets catalog](https://docs.google.com/spreadsheets/d/1ZSm0BprY4J-zJMLrW3uF4165v7pY_yQx5PA1seT66pU)
- **Design system:** [`DESIGN.md`](DESIGN.md) in this repo. Read it before building or changing any game or launcher screen (TV text sizes, safe margins, no CSS filter or blend on a WebGL canvas, Web Audio synth only).

Do **not** create duplicate studio status or architecture docs; consolidate state into `START-HERE.md`.

## Operating Rules

1. **Never load multi-MB standalone HTML files into context.**
   Each `<game>/index.html` is a bundled single-file playable build (e.g., `whistler/index.html` is 4.69 MB). Do not read full game HTML files into model context. Use targeted header/metadata reads, `grep`/regex queries, or the editable source archives in Google Drive instead.
2. **Any AI may push directly to `main`** (John, December 23, 2026).
   This repository deploys directly from `main` to GitHub Pages (`https://jlmcnamara.github.io/games/`), so a push is a release. Pull/fast-forward `origin/main` before committing, push directly to `main`, and do not commit untracked local scratch scripts (such as `audit_cards.py`).
3. **Update `START-HERE.md` on every build or deployment change.**
   Whenever a game build, launcher update, or Chromecast/deployment milestone lands, update the **Live Arcade Deployment (`jlmcnamara/games`)** section in `G:\My Drive\Beelink-Outputs\Cowork\Game Studio Toolkit\START-HERE.md` with the new commit hash, version/size, and status.
4. **Preserve browser game standards.**
   Follow the studio rules in `START-HERE.md`: single-file standalone HTML deployments, no React Three Fiber in live games, no separate Godot production track, and record physical-device checks separately from browser previews. A browser preview never stands in for rule 10 of the Game rulebook below.
5. **Verify before done.** Follow `.agents/skills/verify/SKILL.md`.

## Game rulebook (approved by John, December 23, 2026)

Make fewer games, make each one great on one device first, and prove it before release. Where an older studio rule conflicts, this section wins.

**Before building**

1. **Pick a lane.** A flagship gets weeks and must clear the quality bar. A quick family game gets a day or two and only has to be fun. One flagship is open at a time.
2. **Name one lead device:** phone, computer or TV. Finish the game there first, including a full controller path. Other devices come after it is fun.
3. **Choose the look before the kit.** Write one paragraph on the world, camera and mood, and pick reference images. Then reuse shared plumbing: input, sound, saves, tests and the one-file build.
4. **Pull only the tools that fit.** Search the catalog for what this game needs. Reading every row is optional.

**While building**

5. **Get one minute right first,** at finished quality, before any second level, mode or menu.
6. **Build the high setting first, then scale down.** Every 3D game has a high and a phone setting. The phone setting may cut resolution, shadows and effects, never the art direction.
7. **Use the graphics system the game needs.** three.js stays the default. A new game may try WebGPU if it falls back cleanly to WebGL. Existing games keep the system they have.
8. **One builder at a time, separate judges.** Judges see screenshots and clips with no labels and no history.

**Before release**

9. **Flagships clear the bar.** The game wins a blind comparison against a named peer game, or John overrules. Stop after five rounds, or after two rounds with no gain, and show John.
10. **Push first, John plays it after.** No real-device play test is needed before a push (John, December 23, 2026). After the push, tell John it is live and ready to play: ten minutes on the lead device, with sound and a controller, plus ten minutes on the Pixel 8 Pro for a flagship. Record his result in one line. Until then, say it has not been played on a real device. A simulated phone does not count.
11. **No errors on screen.** `tools/playtest-shot.mjs` runs clean on every size the game claims to support.
12. **Then ship it.** Any AI may push to `main` once rules 9 and 11 pass. No separate yes and no play test from John is needed first.

Current flagship: Brewery Roof Run. Lead device: computer with a controller. Peer game: Tiny Skies.

## Sound standard

- Sound starts by itself at page load. If the browser holds it back, show `TAP OR PRESS ANY BUTTON FOR SOUND` and start on the first tap, key or controller button.
- Two switches in these exact words, at the start and on pause: `MUSIC ON/OFF` and `VOICE & EFFECTS ON/OFF`.
- Every voice is a recording, never device text-to-speech. An announcer on a microphone goes through a speaker model; every other voice stays natural.
- Write about four times the lines you think you need, and never play one twice in a row.
- Measure the mix on the built page: voice near -16 LUFS, music near -20 on menus and -22.5 in play, 8 dB lower under a voice.

## Device checks (`tools/devtools-check.mjs`)

- Runs real Chrome (no npm install) against a local server of the repo: phone load and LCP with 4x CPU and Fast 4G, JS heap growth over about 60 s of idle and attract play, console errors, WebGL context loss, text under the `DESIGN.md` size floor at 1920x1080, contrast, and any CSS filter or blend on a canvas.
- One game: `node tools/devtools-check.mjs skyguard-vanguard`. Everything: `node tools/devtools-check.mjs --all --out report.md`. Add `--quick` for about 20 s per game, `--shots dir/` for screenshots, `--headed` on a machine with a real GPU.
- Exit code 1 means a hard failure (CSS filter or blend on a WebGL canvas or its parent, context loss, or a crash). Headless Chrome uses software GL, so load time and heap numbers are approximate; confirm on the Pixel and Chromecast.
- Run it on any game you change, and fix every FAIL before opening a PR.

## Launcher and catalog (`games.json`)

- `games.json` is the only list of games. `index.html` and `sw.js` read it; never hard-code a game in either.
- Adding or changing a game: follow `ADDING-GAMES.md`, then run `node tools/check-catalog.mjs` and fix every ERROR before pushing.
- Playtest screenshots: `node tools/playtest-shot.mjs <slug>` (or `--all-smoke`) captures desktop 1280x720, 1080p TV 1920x1080, and phone 412x915 frames, and fails on `console.error`, page errors, or HTTP 404s. Use `--click-play` for a post-start frame, `--out <dir>` for the folder, and `--url` if a static server is already running. Needs Playwright.
- Posters live in `posters/<slug>.webp` (640x360) and `posters/<slug>-wide.webp` (1280x720). Make them with `python3 tools/make_poster.py`.
- One tile per game on the home screen. No game appears in two rows, and an older build of a game goes in as `"versionOf": "<main slug>"`, never as a second tile. See Catalog rules in `ADDING-GAMES.md`.
- Never rename a slug that has shipped; Recently opened and saved progress key off it.
- Bump `CACHE_NAME` in `sw.js` only when the worker's own logic changes, not when games change.
- Storage keys stay as they are: `mcnamara_arcade_played_v1`, `mcnamara_arcade_recent_v1` (local), `mcnamara_arcade_last_slug` (session).

## Repository Snapshot

- **Live Arcade:** https://jlmcnamara.github.io/games/
- **GitHub Repo:** https://github.com/jlmcnamara/games.git
- **Local Workspace:** `C:\Users\John\.gemini\antigravity\scratch\games`
