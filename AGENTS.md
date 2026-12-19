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
2. **Push directly to `main`.**
   This repository deploys directly from `main` to GitHub Pages (`https://jlmcnamara.github.io/games/`). Pull/fast-forward `origin/main` before committing, push directly to `main`, and do not commit untracked local scratch scripts (such as `audit_cards.py`).
3. **Update `START-HERE.md` on every build or deployment change.**
   Whenever a game build, launcher update, or Chromecast/deployment milestone lands, update the **Live Arcade Deployment (`jlmcnamara/games`)** section in `G:\My Drive\Beelink-Outputs\Cowork\Game Studio Toolkit\START-HERE.md` with the new commit hash, version/size, and status.
4. **Preserve browser game standards.**
   Follow the studio rules in `START-HERE.md`: single-file standalone HTML deployments, no React Three Fiber in live games, no separate Godot production track, and record physical Pixel / Chromecast checks separately from browser previews.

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
