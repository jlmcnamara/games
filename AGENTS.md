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

## Repository Snapshot

- **Live Arcade:** https://jlmcnamara.github.io/games/
- **GitHub Repo:** https://github.com/jlmcnamara/games.git
- **Local Workspace:** `C:\Users\John\.gemini\antigravity\scratch\games`
