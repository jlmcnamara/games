# Space Hoops Arcade

From the repo root, run `python3 -m http.server 8000` and open
[Space Hoops](http://localhost:8000/space-hoops/). Keep the local modules and Three.js in `lib/three/` together. The first shot gesture starts the 60-second clock.

## Play

- Swipe or drag up from the lower court. Length and speed control power, sideways tilt controls aim. Try a quick flick about a quarter of the screen height at the center spot. Swipe horizontally or tap the arrows to move.
- Move with Left/Right or A/D. Hold Space or Enter/OK and release in green. While charging, use Left/Right to adjust aim. Press OK again if the remote drops key-up.
- Gamepad uses the left stick or D-pad and A. M or the speaker toggles sound.
- Outer spots pay 3, inner spots 2. A clean swish adds 1. Three consecutive perfect makes double subsequent baskets until a miss.

## Graphics recovery

A lost WebGL context is consistent with the reported white court and sad icon. The cause on the Pixel is still unconfirmed. Three.js and its license moved to `lib/three/`. No external downloads are required.

Coarse pointers and safe mode use Lambert lighting with hemisphere and directional lights only. The ball still glows through its emissive color. Canvas textures use a 2D context with `willReadFrequently`, linear filtering, no mipmaps and anisotropy 1 on these profiles. The deck is 1024 × 1024 and the sky is 1024 × 384. Desktop keeps Standard materials, the fire light and full-size mipmapped textures.

The pixel ratio cap is 1.25 for coarse pointers and 1.65 for desktop. Add `?safe=1` to cap it at 1, disable antialiasing and skip additive strip glows, the separate 3,000-star layer, fire trail and halo. Sky paint, deck markings and the core game remain.

On context loss the game pauses rendering and gives Three.js four seconds to restore the court. A timely restore resumes the same round with frame timing reset and the clock adjusted for the pause. On timeout the game reloads once with `?safe=1` and remembers safe mode for the tab when session storage works. If recovery times out in safe mode, the diagnostic stays visible with a **Try again** button for a manual reload.

Local checks used real Three.js scene objects with a mocked renderer, canvas and browser events. Desktop, coarse pointer, safe mode and blocked storage passed, including restore, timeout and manual retry. Chrome could not launch in the sandbox. Real WebGL restoration, visual quality and physical Pixel and Chromecast checks remain pending.

## Mobile startup retries

Three.js requires WebGL2. Startup tries the normal settings, then makes up to two attempts on fresh court canvases with antialiasing, alpha and stencil disabled, depth enabled and default power preference. Inspect `#court` for `data-renderer-attempt` (1–3) on success. Pointer handlers bind after scene creation. Document capture handles context events on the current court. The last loss status is recorded in `data-last-loss` and passed through the safe restart when session storage works.

Sky, deck paint, jersey number, glows, stars, halo and trail can fail independently. A render exception retries once without those extras in case GPU upload failed. The floor base, hoop, ball and player remain required.

The overlay includes a short error and attempt number when available. After renderer exhaustion it probes WebGL2 and WebGL1 on separate test canvases for diagnostics only. Startup error listeners ignore identifiable extension and foreign sources and retire after the first successful frame.

### Earlier startup checks

A Node simulation with local Three.js geometry and mocked DOM and renderer passed all three success paths and total failure. It checked distinct retry canvases, minimal settings, pointer binding, unavailable storage and 2D drawing, a simulated upload failure, startup errors and rejections, foreign and extension filtering, first-frame dismissal, late errors and context loss after replacement. Browser rendering, real GPU loss, Pixel and Chromecast remain unverified for this change.

## Earlier recovery checks

Node tests simulated loss, restoration, repeated loss, unavailable storage, the URL flag, failed imports, window errors and unhandled rejections. All passed. Scene setup and a frame ran with local Three.js, mocked canvas drawing and a mock renderer. All three pixel ratio caps, antialias settings and both texture sizes passed. The catalog check passed with 53 games and zero errors or notes.

The sandbox denied HTTP listening and headless Google Chrome with SwiftShader failed to start a working renderer. Desktop, phone and safe-mode visuals, console and request checks, and real `WEBGL_lose_context` recovery remain unverified for this change. Physical Pixel and Chromecast checks are also pending.

## Earlier gameplay checks

Headless Chrome with SwiftShader rendered desktop and portrait views without page console errors. The sandbox blocked HTTP listening, so tests used local files and a DevTools request handler serving the repo files at a localhost origin. All eight resources were local.

At 1280 × 720 from spot 3, a quick mouse drag from (640, 550) to (640, 361) scored 3 including the swish. Dragging to (640, 501) left it at 3 after two attempts. Inspect `window.__spaceHoops.state()` after the ball returns.

Also tested Space, Enter, second-press release, emulated touch, spot changes, a 4-point outer swish, 8 points while on fire, miss reset, timer expiry, replay and stored best. Node physics checks covered the green zone on all five spots. Catalog check passed with zero errors.

A live HTTP listener, physical Pixel, Chromecast remote, gamepad and audible sound quality remain unverified.

## Next improvement

Tune swipe sensitivity from measured short and long flicks on a physical Pixel.
