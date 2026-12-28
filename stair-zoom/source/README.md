# Stair Zoom

This folder contains the editable game, its original Canvas drawings, the unmodified Titan One font and license, and the compressed recordings used in the standalone build.

## Build

Run `node build.mjs` with Node 24. From a working folder named `src` the output is `../repo/stair-zoom/index.html`. When this folder is copied to `stair-zoom/source` it builds `../index.html`. There are no runtime downloads.

- `node build.mjs --cached` rebuilds entirely from the local files with no other tools.
- If `../audio/manifest.json` exists, the default build reads that manifest and re-encodes its WAV files in `recordings/` using FFmpeg with libopus. You can also pass the audio folder as an argument. The JSON list contains `id`, `kind` (music, sfx, voice), optional voice `text`, and optional music `loopStart`, `loopEnd` and `duration` in seconds. WAV names are the IDs with a .wav extension.
- Each missing recording is silent. With no supplied manifest the build reuses the local encoded manifest. A copy without either recordings folder runs silently.

## Play

Move with the arrows or A and D. Jump with Up, W, Z or Space. Hold longer for a higher jump. Down, S or X curls the kid up. Hold to charge, then release. A jump while charging from rest also launches the roll. Jump onto the railing at the diagonal signs. On a touch screen use the arrows, JUMP and ROLL.

On a pad, use the stick or D-pad, A to jump, B or X to roll, and Start to pause. A remote uses the directional buttons, OK and Back. Keyboard pause is P or Escape. Choose LEVELS from pause or after a finish. Sound preferences and best scores stay in the browser.

## Test

- `node physics.test.mjs` runs the fixed-step simulation and input replays without a browser. Edit the course sequences in `levels.js` and the remote player in `replay.mjs`.
- `node browser.mjs path/to/shots` runs five viewport checks, control tests, captures and the full one-key-at-a-time replay. Only the in-memory test response gets a clock and inspection handle. The release contains neither. The frame counts should change only with intentional changes to the course or physics.
- `node mix.mjs` tests first-tap unlock, measures ducking, and renders the embedded tracks and voice clips through the browser's audio graph for FFmpeg loudness analysis.
- The browser tests use Playwright. Set `PLAYWRIGHT_PATH` to its package directory and `CHROME_PATH` to a local Chrome binary if needed. Run them one at a time.
