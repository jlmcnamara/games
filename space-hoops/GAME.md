# GAME.md: Space Hoops Arcade (McNamara Arcade prototype)

A working brief in the format of PJ Accetturo's GAME.md (Edition 1, December 2026): build the smallest version you can actually play, spend $0 on generation, prove it with two runs that diverge, and leave it recoverable.

## The one-sentence ask

Build a kid-friendly three.js basketball shooting game set in a space station cargo bay, inspired by kevintngo/space-hoops, that plays with a touch swipe on a Pixel phone and with keyboard, mouse or TV remote on desktop and Chromecast.

## The five lines that matter

1. **Fantasy.** Shoot hoops in zero-feel low gravity on a space station, and set the ball on fire with perfect shots.
2. **Decision.** Where to stand and how hard and straight to flick: a quick short flick for close shots, a longer, higher arc from farther out or from behind the three-point arc.
3. **Signal.** A swish gets a crisp net sound, a score popup and a point; a perfect release makes the ball glow and trail fire; a streak of perfect shots lights up the court; a miss clanks off the rim or backboard with a thud.
4. **Recovery.** After every shot the ball returns to the shooter within about a second, so the next try is instant. A round timer resets the score, best score is saved locally.
5. **Proof.** From the same spot: (A) a well-aimed flick of the right length goes in and the score goes up by 2 (or 3 from behind the arc); (B) a flick that is far too short, too long or sideways misses, and the score stays the same. If both give the same result, it is fake.

## Core loop

- 60-second shootout round. Move left and right along the shooting spots (three to five spots at different distances and angles, including at least one three-point spot).
- Aim and shoot with one gesture (see controls). The ball flies on a ballistic arc with gravity, bounces off rim and backboard, and drops through the hoop on a make.
- Scoring: 2 points inside the arc, 3 behind it, +1 bonus for a swish (clean, no rim). Perfect-release bonus: releasing the meter or swipe power in the sweet zone counts as perfect.
- Streak: 3 perfect makes in a row turns on "On Fire" (double points until a miss). Keep it readable with text, not color alone.
- Round ends: show score, best score, and a big "Play again" button. Fast reset.

## Controls (must all work)

- **Pixel phone, touch:** swipe up from the lower part of the screen to shoot. Swipe length and speed set shot power/arc, swipe sideways angle sets left/right aim. Show a dotted predicted arc while dragging if cheap. Swipe left/right on the lower corners or use on-screen arrows to move between spots. Prevent page scroll and pull-to-refresh (touch-action: none).
- **Desktop keyboard:** Left/Right (or A/D) move between spots; hold Space to charge the shot meter, release in the green zone for a perfect shot; Left/Right while aiming nudge aim.
- **Mouse:** click-drag up to shoot like the touch swipe.
- **Chromecast / TV remote:** arrow keys move and aim, Enter/OK (key code 13) holds to charge and releasing shoots; if key-up is not delivered reliably, a second press releases. Big readable text at TV distance.
- **Gamepad (nice to have):** left stick or d-pad moves, A button charges and releases.

## Visuals

- 100% procedural three.js geometry and materials (boxes, cylinders, spheres, canvas-generated textures are fine). Space station cargo bay: metal floor with court lines, hoop with rim, net (simple lines or tubes), backboard, a big window showing stars and a planet, crates, glowing light strips.
- Original chunky cartoon shooter character (simple shapes), no real people, no actor likenesses, no existing franchise characters.
- Keep it light for a Pixel and a Chromecast: modest pixel ratio (cap at 2), simple lighting, few shadows.
- **Never put CSS `filter`, `mix-blend-mode` or `backdrop-filter` on the WebGL canvas or any parent element.** Use in-scene glow (emissive materials, additive sprites) instead.

## Sound

- Web Audio synth only: generated oscillators and noise for dribble, swish, rim clank, backboard, buzzer, perfect chime, fire whoosh, and a simple looping synth beat for music. No audio files, no generated audio services.
- Start audio on the first user gesture. Include a mute toggle. Keep it quiet and pleasant.

## Repository rules for this build

- Folder: `space-hoops/`. Entry: `space-hoops/index.html`. Keep source readable: `space-hoops/index.html`, `space-hoops/style.css`, `space-hoops/src/*.js` ES modules.
- three.js r187 is already vendored at `space-hoops/vendor/three/` (MIT). Import it with a relative path or an import map. Do not load anything from a CDN or the network; the game must work fully offline from a static server.
- Register the game in `games.json` following `ADDING-GAMES.md`: slug `space-hoops`, shelf `sports`, players, play, controls, kind, a tagline under 150 characters with no long dashes, updated 2026-12-16, poster and backdrop.
- Make posters from a gameplay screenshot with no menus: `python3 tools/make_poster.py space-hoops <screenshot.png>` writes `posters/space-hoops.webp` and `posters/space-hoops-wide.webp`. If that fails, leave posters out rather than adding broken paths.
- Run `node tools/check-catalog.mjs` and fix every ERROR.
- Add a short "Arcade" back link to `../` like other games.
- Expose a small read-only debug handle for testing, e.g. `window.__spaceHoops = { state: () => ({ score, timeLeft, shots, makes, phase, ballInFlight }) }`, so headless checks can confirm input changed the game.
- **Never edit `sw.js`, `index.html` at the repo root, or other games.** Do not commit or push; the operator handles git.

## Hard limits

- Spend $0. No paid APIs, no fal, no generated assets, no uploads.
- Kid-friendly only: no gore, no violence beyond sport, no actor likenesses.
- No network requests at runtime.

## Done when

- `space-hoops/index.html` opens from a static server with zero console errors and renders a WebGL scene.
- The two proof runs (A make, B miss) diverge as described, using ordinary controls.
- Touch swipe, keyboard and Enter all shoot.
- Catalog check passes with 0 errors.
- Leave a short `space-hoops/NOTES.md`: how to launch, controls, what you verified, what was not verified (real Pixel and Chromecast), and the next single improvement.
