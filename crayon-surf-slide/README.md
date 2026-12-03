# Crayon Surf Slide

`index.html` is the playable standalone build. It embeds its code, Three.js,
Howler, models, textures, fonts, music, sound effects, and touch controls. Runtime
play requires no CDN or companion file.

## Rebuild

Use Node.js 20 or newer:

```sh
cd crayon-surf-slide/source
npm ci
npm run build
```

The build writes `../index.html`. Dependencies and the build tool are pinned in
`package.json` and `package-lock.json`: Three.js 0.186.1, Howler 2.2.4, and
esbuild 0.25.12. Asset URLs are embedded once; source maps are omitted. Rebuilding
with the same inputs produces the same output.

## Source and provenance

Imported from `crayon-surf-slide-8badaecb-29a0-4e8f-8859-dbc16107db14.zip`.
Original archive SHA-256:

```text
71e9ef4db5a3510e405460ebd058af2a9c7cb77b1c6de49411f9122ca114bbf5
```

`source/` preserves the supplied editable TypeScript, HTML template, assets,
Pillowfort type declarations, and attribution files. The original compiled bundle
is replaced by the reproducible build. The touch helper's exact retrieved source
and hash are recorded in `source/vendor/PROVENANCE.md`.

## Compatibility changes

- Bundled the original Three.js version and Howler version with all game assets.
- Removed the unused Rapier import map and the hosted storage helper. The supplied
  localStorage fallback stores best score, selected board, and sound preference
  without requiring a Pillowfort parent. Existing storage key names are retained.
  Invalid saved board IDs and nonfinite scores fall back safely.
- Added start, board selection, sound, pause, resume, and replay controls for
  standard-mapped Gamepad API controllers. Pause selects Resume first; selecting
  New Run with a controller requires a second confirmation.
- Added a neutral-input gate after screen transitions and reconnects. Holding the
  start button cannot consume boost in the new run. Unknown raw controller
  layouts are identified as unsupported rather than guessed.
- Clear keyboard, touch, and controller state on blur, hidden page, and controller
  loss. Active play pauses on focus/device loss. Pointer cancel and capture loss
  release drag steering; independent pointer IDs preserve simultaneous controls.
- Added compact controller hints and visible pause-menu selection. Nintendo and
  PlayStation labels follow browser standard physical button positions.
- The HUD boost meter handles touch/pen release directly, so a preceding drag
  or simultaneous steering finger cannot suppress boost by preventing a click.
  Compatibility clicks are consumed once; its phone hint reads "READY! TAP".

Art, music, sound effects, score rules, wave behavior, boards, and encounter
patterns are preserved.

## Controls

- Keyboard: A/D or left/right to steer, S/down to tuck, Space/W/up to boost,
  Enter/Space to start, and P/Escape to pause or resume.
- Touch: drag the wave or use the embedded joystick; tap Boost and Pause.
- Standard controller: stick/D-pad steering, bottom face button or right trigger
  boost, Start/Menu/Options/+ pause, left face button sound. On title/results,
  left/right chooses the board and the bottom face button starts/replays. In
  pause, directions choose Resume/New Run and the bottom button confirms.

The original debugging interface remains at `window.game`, including `state`,
`sim(seconds)`, `startRun`, `pause`, `resume`, `setBoard`, and `triggerBoost`.

## Import verification, December 3, 2026

The tested standalone is 8,509,244 bytes, SHA-256
`aa48aca83db9adcc4b9a141787aea552543e8fa1fcfa8514df3639b435034050`.

- Chromium 158 with software WebGL2 rendered desktop and 390 by 844 touch views.
  All three boards, steering, boost, pause/resume, wipeout, and restart passed.
- Music/sound playback was scheduled through a running AudioContext; mute,
  board choice, and best score survived reload. No page/console errors or
  external runtime requests were recorded.
- Injected standard controller input passed board selection, start, steering,
  boost, pause/resume, disconnect/reconnect, and results replay. Holding start
  did not spend boost. This is simulated input, not physical controller testing.
- The same file opened and started from `file://` with external requests blocked.
  Gameplay screenshots generated both arcade posters. Catalog validation passed
  with 46 entries, five shelves, zero errors, and zero notes.

Physical Pixel, controller, and Chromecast/Google TV checks remain unverified.
