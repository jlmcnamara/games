---
version: alpha
name: McNamara Arcade
description: A dark, lean-back family arcade of single-file 3D and 2D games. Made for a TV across the room first (Chromecast with a controller), then a Pixel phone. Kid-friendly. Extracted from the launcher (index.html) and the title screens of the live games.
colors:
  background: "#090a14"
  surface: "#11131f"
  on-background: "#f6f3ec"
  on-surface: "#f6f3ec"
  on-surface-muted: "#b3b5c8"
  on-surface-dim: "#7d809c"
  outline: "rgba(255, 255, 255, 0.10)"
  chip: "#1b1d29"
  scrim: "rgba(9, 10, 20, 0.62)"
  focus-ring: "#ffffff"
  primary: "#ffffff"
  on-primary: "#0d0e18"
  accent: "#ffd34d"
  on-accent: "#12131c"
  tint: "#1a1d33"
  success: "#4ade80"
  danger: "#ff6b6b"
typography:
  display:
    fontFamily: Bricolage Grotesque
    fontSize: 72px
    fontWeight: "800"
    lineHeight: 1
    letterSpacing: -0.03em
  headline:
    fontFamily: Bricolage Grotesque
    fontSize: 40px
    fontWeight: "600"
    lineHeight: 1.15
    letterSpacing: -0.01em
  title:
    fontFamily: Inter
    fontSize: 28px
    fontWeight: "600"
    lineHeight: 1.25
  body:
    fontFamily: Inter
    fontSize: 24px
    fontWeight: "400"
    lineHeight: 1.4
  label:
    fontFamily: Inter
    fontSize: 20px
    fontWeight: "600"
    lineHeight: 1.3
    letterSpacing: 0.04em
  tv-floor:
    fontFamily: Inter
    fontSize: 18px
    fontWeight: "500"
    lineHeight: 1.3
  phone-body:
    fontFamily: Inter
    fontSize: 16px
    fontWeight: "400"
    lineHeight: 1.4
  phone-floor:
    fontFamily: Inter
    fontSize: 14px
    fontWeight: "500"
    lineHeight: 1.3
rounded:
  sm: 6px
  md: 14px
  lg: 16px
  full: 9999px
spacing:
  unit: 8px
  safe-margin: 4%
  tile-gap: 22px
  section-gap: 32px
  touch-target: 48px
  tv-focus-ring: 4px
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.title}"
    rounded: "{rounded.full}"
    height: 64px
    padding: 0 40px
  button-primary-focus:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
  pill-button:
    backgroundColor: "{colors.chip}"
    textColor: "{colors.on-surface}"
    typography: "{typography.label}"
    rounded: "{rounded.full}"
    height: 48px
    padding: 0 20px
  game-tile:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.on-surface}"
    typography: "{typography.title}"
    rounded: "{rounded.md}"
    width: 334px
  badge:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.on-accent}"
    typography: "{typography.tv-floor}"
    rounded: "{rounded.sm}"
    padding: 2px 10px
  badge-soft:
    backgroundColor: "{colors.chip}"
    textColor: "{colors.on-surface}"
    typography: "{typography.tv-floor}"
    rounded: "{rounded.sm}"
  toast:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.label}"
    rounded: "{rounded.full}"
    padding: 12px 24px
  hud-text:
    backgroundColor: "{colors.scrim}"
    textColor: "{colors.on-background}"
    typography: "{typography.label}"
    rounded: "{rounded.md}"
    padding: 8px 16px
  tile-subtitle:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.on-surface-muted}"
    typography: "{typography.tv-floor}"
  focus-state:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.focus-ring}"
  page-glow:
    backgroundColor: "{colors.tint}"
    textColor: "{colors.on-background}"
  status-good:
    backgroundColor: "{colors.background}"
    textColor: "{colors.success}"
    typography: "{typography.label}"
  status-bad:
    backgroundColor: "{colors.background}"
    textColor: "{colors.danger}"
    typography: "{typography.label}"
  text-field:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.on-surface}"
    typography: "{typography.title}"
    rounded: "{rounded.md}"
    padding: 16px 24px
---

## Overview

The arcade feels like a streaming app for games: a very dark, slightly blue-black stage, warm off-white text, one bright accent per game, and big rounded cards that grow when focused. Pictures (posters and game art) carry the color. The interface stays quiet so a kid across the room can read it and pick a game with a controller.

Read this file before you build or change any game, poster, or launcher screen. `AGENTS.md` and `CLAUDE.md` link here.

How the look is built today (`index.html`):

- A near-black background with a soft radial glow in the selected game's `tint` color (from `games.json`). The glow fades to the new tint in 0.8 s when focus moves.
- A billboard on top for the featured game, then horizontal rows of 16:9 poster tiles with the title and a one-line kind under each.
- One bright accent per game (`accent` in `games.json`). Whistler is red (#bf313d on tint #2d0f11), Skyguard sky blue (#7fd8ff on #12304f), Trading Places yellow (#ffd84d on #14213d). The accent colors the badge and the focus glow. It never colors body text.
- A white pill "Play" button is the main action on every screen.

Good models on a TV today: Trading Places (big centered logo, five full-width menu pills, the focused one filled with the accent, hints at the bottom) and Skyguard Vanguard. Cozy Hut shows how far a game can go with its own hand-drawn paper look and still keep a big, clear focused "Play" button.

Where games differ from the launcher, the rules below still apply. Most games have their own title-screen style (Whistler is a frosted card with condensed capitals, Crash Cymbal Kid is a neon rhythm menu). That is fine. Keep the type sizes, contrast, safe margins, focus ring, and the hard WebGL rule.

## Colors

- **Background (#090a14):** the stage. Use for page and full-screen menus. Never pure black.
- **Surface (#11131f):** cards, sheets, text fields.
- **On-background (#f6f3ec):** warm white for all primary text. 17.8:1 on the stage.
- **On-surface-muted (#b3b5c8):** subtitles, kinds, hints. 9.7:1 on the stage.
- **On-surface-dim (#7d809c):** counts and fine print on the dark stage only. 5.1:1 on #090a14 and 4.8:1 on surface. Never smaller than the TV floor, never over a picture.
- **Chip (#1b1d29):** the solid look of the launcher's translucent white 8% chip over the stage (the page uses `rgba(255,255,255,0.08)`).
- **Primary (#ffffff) with on-primary (#0d0e18):** the main button and toasts. 19:1.
- **Accent (#ffd34d) with on-accent (#12131c):** default accent, 12.9:1. Each game replaces it with its own `accent`. Check dark text on the accent, or white on it, to at least 4.5:1 before shipping a new accent.
- **Tint (#1a1d33):** the glow behind the page. Each game supplies a dark `tint`. Keep tints dark so text stays readable.
- **Focus ring (#ffffff):** always white, with the game accent as an outer glow.
- **Scrim (rgba(9,10,20,0.62)):** put this behind any text that sits on a 3D scene or photo. Use a plain semi-transparent color, not a blur.
- **Success (#4ade80) and danger (#ff6b6b):** score, health, and errors. Both are above 7:1 on the stage. Add an icon or word as well; never rely on color alone.

Contrast rules: body text at least 4.5:1 and large text (24 px or 18.66 px bold) at least 3:1. For anything on a TV, aim for 7:1. Text over a moving picture needs a scrim or a heavy shadow so it holds 4.5:1 on the lightest frame (Crash Cymbal Kid's title on its bright backdrop is the cautionary example).

## Typography

Launcher fonts are Bricolage Grotesque (headings, 600 and 800) and Inter (everything else, 400 to 600), with system fonts as the fallback. They load from Google Fonts only in `index.html`. Game fonts vary by title; the most common are Barlow Condensed, DM Sans, Manrope, and Fredoka for kid-friendly rounded type. The launcher uses fluid sizes (`clamp()` with `vw`) so one page works from a phone to a 4K TV.

Sizes for a 1920x1080 screen at 100% zoom, which is what a Chromecast sends to the TV:

- **tv-floor, 18 px:** the smallest text allowed anywhere on a TV: key hints, tags, fine print. `tools/devtools-check.mjs` reads this value and flags anything smaller.
- **label, 20 px:** HUD text, buttons, chips, tile subtitles.
- **body, 24 px:** instructions, story text, menu descriptions. Aim for this.
- **title, 28 px:** tile titles, menu items, button text.
- **headline, 40 px:** screen titles.
- **display, 72 px:** game logo and hero line.

Phones (Pixel, 412 px wide): body 16 px, nothing below 14 px. Do not shrink with `vw` below those floors; use `clamp(min, vw, max)`.

Use at most two font families per game. Games must work offline, so embed fonts as base64 `woff2` in the single HTML file with `font-display: swap`, and name a system fallback. Use weight and color, not extra sizes, to make hierarchy. Prefer sentence case; capitals are fine for short badges and logos only.

## Layout

- **Safe margin:** keep text and buttons at least 4% in from every screen edge (77 px left and right, 43 px top and bottom at 1080p). The launcher uses `max(16px, 4vw, env(safe-area-inset-*))`. TVs crop edges, and phones have notches.
- **Spacing:** an 8 px grid. Tile gap 22 px at 1080p (`clamp(10px, 1.15vw, 24px)`). Section gap 32 px.
- **Tiles:** 16:9 posters, 334 px wide on a TV (`17.4vw`), 168 to 240 px on a phone. Five and a half tiles show across a TV so the next one peeks in.
- **One thing in focus:** one big focused item with at most four other choices visible on a menu screen. Everyone can read it from the couch.
- **Landscape first.** Use `100dvh`, not `100vh`. A game that only plays in landscape shows a clear "Turn your phone sideways" screen in portrait (Skyguard does), never a squashed or blank view.
- **Gamepad hints** sit in a bottom strip (A Play, D-pad Browse, B Back) at 18 px or larger and fade when the pointer or touch is used.

## Elevation & Depth

Depth comes from picture and shadow, not blur. Cards have a soft shadow (`0 6px 18px rgba(0,0,0,.35)`) and lift on focus (`0 20px 44px rgba(0,0,0,.6)`). The glow behind the page is a radial gradient in the game tint. Blur and glass effects (`backdrop-filter`) are allowed on the launcher header only, because there is no WebGL canvas under it. In a game, do not put `backdrop-filter` or `mix-blend-mode` on anything above a canvas on a phone either. Use the scrim color.

## Shapes

Round and friendly: 14 to 16 px on cards and fields, 6 px on badges, full pills for buttons and chips. Focus rings follow the shape of the thing they surround.

## Motion & Micro-interaction

- Hover and focus: scale up 3% (hover) to 6 or 7% (controller focus) in 160 to 250 ms with ease-out.
- Focus must be visible without color alone: a 3 to 4 px white ring plus a 4 px accent glow. It must be visible on both the dark stage and a bright poster. Hover does not exist on a TV, so focus carries everything.
- Press: scale to 97%.
- Respect `prefers-reduced-motion` (the large majority of live games already do). Screen shake, camera bobbing, and flashing are off or reduced under it.
- Never flash faster than three times per second.
- Fade overlays with `opacity` on a plain element. Never fade by applying `filter`, `backdrop-filter`, or `mix-blend-mode`.

## Voice & Content Strategy

Plain, warm, short. Write for a ten-year-old and a parent in the same room. Menus use verbs ("Play", "Choose event", "Back"). The launcher's one-line `tagline` stays under 150 characters.

Kid-friendly always:

- No gore, no adult scenes, no real-person likenesses, no real brand logos.
- Persona and parody modes keep only the harmless part of the persona (for example the neurotic movie narrator only, no gore in a Tarantino-style mode, no likenesses and none of the film's adult scenes in Trading Places).
- Credits and jokes should be fine read aloud at the dinner table.

## Components

- **Primary button** (`button-primary`): white pill, dark text, 64 px tall on a TV. One per screen. Focus: scale to 106% with a 4 px white ring and an 8 px accent glow.
- **Pill button** (`pill-button`): translucent chip for search and offline. At least 48 px tall.
- **Game tile** (`game-tile`): 16:9 poster, title at 28 px (fluid 21 px on a TV in the launcher today), kind in muted text, badges top left, player count top right. Focus lifts and rings.
- **Badge** (`badge`, `badge-soft`): accent fill with dark text for "Updated"; translucent for "Concept". 18 px or larger on TV.
- **Toast** (`toast`): white pill that appears at the bottom, inside the safe margin.
- **HUD text** (`hud-text`): 20 px or larger, on the scrim color, inside the safe margin. Keep it short: score, time, lives.
- **Text field** (`text-field`): 28 px, 2 px outline that turns accent when focused.

## Arcade Rules

These are the hard rules for every game. `node tools/devtools-check.mjs` checks the ones marked (checked).

### Hard rule: no CSS filter or blend on a WebGL canvas

Never put `filter`, `mix-blend-mode`, or `backdrop-filter` on a `<canvas>` or on any ancestor of one. A CSS filter and blend on the canvas turned Skyguard's 3D view white on John's Pixel while the HUD still drew. Do color grading, fades, and vignettes inside the renderer (a shader, three.js post-processing, or a plain translucent overlay element). Fade screens with `opacity` on a plain element. Test every change on the real phone. (checked: fails the build on any filter or blend on a canvas or its ancestors, warns on blend, filter, or backdrop overlays above a canvas)

Also ship a `?safe` mode that turns off post-processing and extra effects, handle `webglcontextlost` and `webglcontextrestored`, and check shader compile results (Skyguard's white-screen fix is the model). (checked: context loss)

### 10-foot TV and Chromecast

- Design for 1920x1080 viewed from three meters. Text at the sizes in Typography, never below 18 px (checked).
- Safe margin 4% on every edge (checked, informational).
- Contrast at least 4.5:1, 7:1 for anything critical (checked for text on solid DOM backgrounds; text drawn in a canvas or over a picture needs a person's eye).
- Everything works with only a controller or a TV remote (arrow keys and Enter). No hover-only, no mouse-only, no tiny click targets.
- A visible focus ring on every selectable item. The first item is focused when a screen opens.
- Text drawn into the canvas follows the same size floor. Scale it from the canvas height, not a fixed 12 px.

### Gamepad, touch, keyboard

- Standard Gamepad API mapping. A confirms, B goes back, Start pauses, D-pad or left stick moves focus. Show button hints that match the last input used.
- Touch (Pixel, 412 x 915 CSS px): touch targets at least 48 px, virtual stick and buttons inside the safe area, `touch-action: none` on the play surface, no 300 ms delay, no page scroll or pull-to-refresh during play. Use `viewport-fit=cover` and `env(safe-area-inset-*)`.
- Keyboard: arrows, Space, Enter, Escape, P to pause. Never trap focus.
- Always offer a way back to the arcade.

### Single-file standalone HTML

- Each game is one `<slug>/index.html` with everything inline: three.js vendored and minified, fonts as base64, images as data URIs or files in the same folder. No CDN, no import maps, no build step needed to open it, no React Three Fiber. It must work offline from GitHub Pages.
- Do not read a whole game file into an AI's context (see `AGENTS.md`). Use targeted greps.
- Phone budget: load in under 10 s on Fast 4G with a 4x slower CPU (checked). The heaviest games are above that today; shrink textures and audio first.
- No memory leaks in idle or attract mode: heap should be flat over a minute (checked). Dispose of three.js geometries, materials, textures, and render targets you create.
- No console errors on load (checked).

### Sound

Music and sound effects are made with the Web Audio API (oscillators, noise, envelopes). No audio files, no streaming, no sampled recordings, no network calls. Start audio only after a first tap or key press, mute on `visibilitychange`, and keep a visible mute control.

### Do's and Don'ts

Do:
- Give every screen one clear focused item and a visible way back.
- Reuse `games.json` `accent` and `tint` so the launcher and the game match.
- Run `node tools/devtools-check.mjs <slug>` and `node tools/check-catalog.mjs` before you open a PR.

Don't:
- Don't put a CSS filter, blend mode, or backdrop filter on or over a WebGL canvas.
- Don't use text under 18 px on a TV or 14 px on a phone.
- Don't rely on hover, color alone, or tiny taps.
- Don't pull in a CDN script, an external font, or an audio file.
- Don't ship gore, adult content, or real-person likenesses.
