# The Saturday Call

An original one-player browser game about a dinner rush at the fictional Cactus Lantern Steak House in Saugus, 1968. Seat numbered parties in Kansas City and Sioux City. The tightest table, a requested room, quick service and a perfect-match streak earn points. A good host keeps a six-top empty when a big family is about to walk through the door.

## Play or rebuild

Open the standalone `index.html` or its [Arcade link](https://jlmcnamara.github.io/games/the-saturday-call/). Edit the files in `source/` and run `node build.mjs` from this folder to regenerate the standalone game. There are no dependencies, accounts or network calls during a shift. The history notes link to archival material online.

- Tap or click a slip, then a table. The game preselects the next slip and suggests a fitting table for keyboard or controller players.
- Arrow keys up and down select a slip. Left and right move between tables. Enter seats and Escape pauses. Press L for the parking-lot scene when it appears.
- On a standard gamepad, use the D-pad or left stick and the bottom face button. Use the right face or Menu button to back out or pause. The top face button opens the parking-lot scene when it appears. The left face button opens the placemat.
- Sound starts off. The score and effects are original Web Audio synthesis. Auntie Jo and Nicky use device text-to-speech with Boston phrasing and captions.
- The scene uses WebGL2. The same shift works with an illustrated backdrop when WebGL2 is unavailable. Reduced-motion settings freeze nonessential motion. Records and placemat cuts are saved locally.

## Files

| File | Responsibility |
| --- | --- |
| `source/game.js` | Seeded party schedule, game clock, seating, turnover, streak scoring, walkouts, parking-lot choice and final rank |
| `source/scene.js` | Raw WebGL2 shaders, instanced low-poly scenery, projected table anchors, traffic, weather and the outdoor queue |
| `source/app.js` | Screen flow, input, accessibility, subtitles, roadside cards, saves and overlays |
| `source/audio.js` | Jazz arrangement, vintage PA cues, dialogue and speech fallback |
| `source/lot-art.js` | Procedural print illustrations of Auntie Jo and the two men by the Cadillac |
| `source/route-1-postcard.webp` | Original 1950s travel-print-style roadside art generated for the game |
| `source/field-notes.html` and `hilltop-field-notes.md` | Hilltop research and direct source links |

## Handoff

The art reference is **Golden Hour · California Adventures**, specifically Angels Flight in DTLA and Confusion Hill. Carry forward the illustrated souvenir-print palette, memorable roadside objects, quick actions and finished scenery. Preserve the Cactus Lantern’s own characters and the dinner rush’s two-step input.

Auntie Jo should feel like she runs everything between the microphone and the parking lot. Play the lot scene, then test whether her hold over the house comes through in the lines, voices and rewards. Favor live playtesting and a sharper second use for the numbered slips over a longer tutorial. The current build uses two playable rooms. Dodge City, Carson City, Santa Fe and Virginia City come through the PA.

The real restaurant inspired the room names and the waiting ritual. Auntie Jo, Nicky, the Cactus Lantern and its story are fictional. The 1984 court record and what it establishes are described in the field notes.

## Verification

- The Node simulation exercised all three modes, multiple seeds, turn boundaries, pause and both parking-lot outcomes. All three modes can earn five stars.
- Mesa OpenGL ES compiled and rendered the scene shaders at desktop and phone canvas sizes. The cloud browser has no WebGL2 context and exercised the illustrated path, seating, PA captions, pause and placemat.
- Physical Pixel, controllers, Chromecast, and voice output on the user's device still need a live playtest. Browser speech quality depends on installed voices.
