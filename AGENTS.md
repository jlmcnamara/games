# McNamara Arcade (`jlmcnamara/games`) — Studio Agent Rules

These rules apply equally to **Claude Code**, **ChatGPT Codex**, and **Antigravity**. `CLAUDE.md` is an exact mirror of `AGENTS.md` — keep both identical when updating.

## Studio Backbone (Read First)

Before searching this repository, Google Drive, or the web, read the studio's shared source of truth:

- **Studio State & Handoffs:** `G:\My Drive\Beelink-Outputs\Cowork\Game Studio Toolkit\START-HERE.md` ([Google Drive folder](https://drive.google.com/drive/folders/1-tOCGjUlntGu3BISNB5FZrFNXa0vkTiS))
- **3D Tools & Assets Database:** [Google Sheets catalog](https://docs.google.com/spreadsheets/d/1ZSm0BprY4J-zJMLrW3uF4165v7pY_yQx5PA1seT66pU)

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

## Sound standard (every game, every assistant)

John's rules from November 30 and December 2026. A game that breaks one of these is not finished.

1. **Sound starts by itself.** Make and resume the audio context when the page loads. If the browser holds it back, start on the first tap, key or controller button, keep asking each frame, and show `TAP OR PRESS ANY BUTTON FOR SOUND` until it runs. No game opens with sound off, and no game hides sound behind a button the player has to find.
2. **Two switches, in these exact words:** `MUSIC ON/OFF` and `VOICE & EFFECTS ON/OFF`. Each works alone and is remembered. Show both at the start and on pause, make both reachable with a controller, and make OFF look off.
3. **Voices are recordings.** Never use device text-to-speech (`speechSynthesis`) for a character, announcer or narrator. Record every line with a voice service, check each take for the right words and the right accent before John hears it, and write the recipe (voice names, settings, respellings) in the game's README. A regional accent needs a speaker from that region. The Boston recipe is in `the-saturday-call/after-hours/README.md`.
4. **A PA sounds like a PA.** An announcer on a microphone goes through a speaker model: band-limited, a little grit, a short echo. Everyone who is not on a microphone keeps a natural voice.
5. **Variety.** Write about four times the lines you think the game needs, and never play the same line twice in a row.
6. **Mix, measured on the built page:** voice near -16 LUFS, music near -20 on menus and -22.5 in play, music 8 dB lower while a voice is speaking, and a soft ceiling so nothing clips.

Working plumbing to copy: `the-saturday-call/after-hours/source/sound.js` (one MP3 per line, queue, ducking, both switches, the start rule) and the `Sound` module in `wheres-my-gate/index.html` (voice sprite and a live PA chain; its single SOUND switch predates rule 2).

## Launcher and catalog (`games.json`)

- `games.json` is the only list of games. `index.html` and `sw.js` read it; never hard-code a game in either.
- Adding or changing a game: follow `ADDING-GAMES.md`, then run `node tools/check-catalog.mjs` and fix every ERROR before pushing.
- Posters live in `posters/<slug>.webp` (640x360) and `posters/<slug>-wide.webp` (1280x720). Make them with `python3 tools/make_poster.py`.
- One tile per game on the home screen. No game appears in two rows, and an older build of a game goes in as `"versionOf": "<main slug>"`, never as a second tile. See Catalog rules in `ADDING-GAMES.md`.
- Never rename a slug that has shipped; Recently opened and saved progress key off it.
- Bump `CACHE_NAME` in `sw.js` only when the worker's own logic changes, not when games change.
- Storage keys stay as they are: `mcnamara_arcade_played_v1`, `mcnamara_arcade_recent_v1` (local), `mcnamara_arcade_last_slug` (session).

## Repository Snapshot

- **Live Arcade:** https://jlmcnamara.github.io/games/
- **GitHub Repo:** https://github.com/jlmcnamara/games.git
- **Local Workspace:** `C:\Users\John\.gemini\antigravity\scratch\games`
