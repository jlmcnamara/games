# Beachcombers: project notes

Built January 1, 2027 by Claude (claude.ai chat, Fable 5.2) from John's ask: "Build an awesome game, beachcombers, kill
or be killed." One self-contained page, three.js and planck inside, no network needed to play.

- Lane: quick family game. Lead device: phone (touch), with controller and keyboard from the first build.
- Reading of the ask: British Columbia log salvage. All original cast and boats. It does not use the characters, boat
  or cafe of the CBC series The Beachcombers.
- Not yet played on a real device or checked by ear. Everything below was run in Node and headless Chrome.

## The look (chosen before the kit, rule 3)

A British Columbia cove in storm light: a low gold sun under a slate cloud deck, dark green water with scattered gold
glints and foam lace at the rocks, fir-black islands, a far shore with the poachers' rusty barge, and paint as loud as
a 1970s marine catalogue. The camera sits high to the south and never turns, so up the screen is always north and the
stick points where the boat goes. A phone held upright sees all the way up the cove to the far shore; a wide screen
sees more to the sides. Mood: a cosy Sunday-night postcard with demolition-derby manners. Boats sink with a blub and
the skipper pops up in a life ring shaking a fist (PG).

## The loop

You drive a jet boat. Pass close to a floating log and the stern hook takes it; it trails on an 8 m tow line.

- Buzz a rival and swerve at the last second: the log keeps going and slams them (reach is about the line's length).
- Or swerve early and press SLING: the log flies straight, with a little aim help, and clears your own hull.
- BOOST rams. A bow-first hit hurts them about three times what it costs you.
- Tow a log into your boom (south, ring of orange floats) to bank it: +$100 and +22 hull. That is the trade: the log on
  your line is either your weapon or your repair kit.
- Five tides of rivals. Sink them all to clear a tide (+$200 per tide number, +15 hull). Sink and the run is over.
- Rivals use your rules: they hook logs, swerve or throw them at you, and rammers rev first (red rings and a red lane
  on the water, about 0.6 s, 1.0 s for the tug) then charge in a straight line, so a sidestep works. Hurt rivals tow a
  log to the poachers' boom (north) for +10 hull. A hard hit snaps a tow line (yours too).
- Deadheads (bobbing stumps) cost 12 hull and a spin to anyone who runs one over at speed.
- No hit takes more than 30 of your 100 hull (34 from the tug), and there is a 0.9 s mercy window after each.
- After a sinking the rivals hit 8 percent softer next run (floor 0.6); after a win, 10 percent harder (cap 1.15).

Cast: Gumboot Gus, Rammin' Rhonda, Skookum Sal, Boomstick Bev, Sawbill Sid and Sue, Deadhead Doug, Old Widowmaker (the
tug, tide 5). Each roof carries its skipper's color and mark. Skippers yell from pools of six to eight lines per
occasion and never the same line twice running (text, no voices).

## Controls

| | Steer | Boost | Sling | Pause |
| --- | --- | --- | --- | --- |
| Touch | thumb anywhere (a stick appears) | BOOST | SLING | button, top right |
| Keys | WASD or arrows | Space or J | Shift, K, X or E | P or Escape |
| Controller | left stick or D-pad | bottom face button, RB, RT | right or left face button, LB, LT | Start or Select |

Menus: touch, arrows plus Enter, or D-pad or stick plus either lower face button. Prompts name the buttons printed on
the pad (Nintendo B and A, Xbox A and B, PlayStation Cross and Circle). A button held across a screen change does
nothing until it is let go. Losing the controller, leaving the tab or losing the graphics context pauses the game.
SLING with no log on the line honks the horn.

## Sound

All made in the page (`src/audio.js`), no files, no voices, no device text-to-speech. MUSIC ON/OFF and VOICE & EFFECTS
ON/OFF on the title and on pause. Sound starts at load where the browser allows; otherwise TAP OR PRESS ANY BUTTON FOR
SOUND shows until the first press. The score is an original surf-guitar tune at 152 BPM in E Phrygian dominant:
plucked-string guitar, bass, kit and organ stabs, with four lead lines for the A part and two for the B part picked so
no loop repeats the last one, a stop and a drum roll into each part, and three intensities the fight switches at bar
lines (calm, fight, danger when the hull is under 30 percent or the tug is out). Pause muffles it.

Mix, measured on the built page with `node tools/mix.mjs` (BS.1770 integrated loudness of an offline render through the
real desk): menu -19.9 LUFS (target -20), fight -22.4 (target -22.5), calm -24.5, danger -21.6. Effect peaks sit
between -7 and -15 dBFS. Not yet checked by ear.

## Files

- `src/sim.js` the rules: cove map, boats, logs, rope joints, hits, tides, rival brains, and the stand-in that drives
  your boat on the title screen and in tests. No page needed. `TUNE` and `CLASSES` at the top hold every number.
- `src/world.js` sky, water shader, islands, far shore, mountains, booms. `src/boats.js` the fleet and logs.
  `src/geo.js` the triangle kit everything is modelled with. `src/render.js` per-frame drawing, spray, foam, camera.
- `src/audio.js`, `src/input.js`, `src/ui.js`, `src/style.css`, `src/main.js` (loop, screens, save, hints).
- Reused from the Brewery Roof Club kit: the controller and touch pattern in `input.js`, the one-file build recipe
  (`build.mjs`, fonts from @fontsource), the procedural sky folded into a light probe, and the headless Chrome helper.
- Save key `beachcombers_v1`: best haul, the two switches, run count, ease, which hints are learned.

## Build and test

```
npm install
node build.mjs                      # dist/index.html, about 0.9 MB (add --dev for readable code)
sh tools/ship.sh /path/to/games     # copy into the arcade repo and inline the arcade's WebGL guard
node --test tests/sim.test.mjs      # 12 rules tests, including stand-in players who must be able to win and to lose
node tools/play.mjs                 # plays the built page by touch, keys and a simulated controller
node tools/mix.mjs                  # loudness
node tools/sizes.mjs /tmp/out       # every screen at five sizes; fails if words or buttons fall off the screen
node tools/shots.mjs /tmp/out       # title, start, towing, fight at desktop and phone size (add "all" for a phone on
                                    # its side and a Google TV as well)
node tools/film.mjs /tmp/out 1280 720 high clean 77 3 0.6   # photographs real fight moments (posters)
node tests/probe.mjs 24             # 24 stand-in games with a line each, for tuning
```

Page flags: `?lite=1` or `0`, `?seed=N`, `?tide=N`, `?auto=1`, `?harness=1`, `?clean=1`, `?zoom=0.6`, `?shadows=0`,
`?bloom=0`.

## What was checked, and how

- Rules: 12 tests pass. Stand-in players win about half their runs (13 of 24), reach tide 4 or 5 almost every time,
  and a winning run takes about 4.5 to 9 minutes.
- Page: `tools/play.mjs` passes 54 checks in headless Chrome on software WebGL: title, switches, PLAY, stick,
  hooking a log, BOOST with the stick held, SLING, pause and resume, sinking, result card, PLAY AGAIN, a second run not
  inheriting the first, keyboard menus and play, a simulated Nintendo-labelled pad (menus, play, held button, unplug),
  graphics context loss and return, winning, best haul saved and shown after reload. No page errors.
- Layout: `tools/sizes.mjs` opens the title (with the sound prompt showing), play, pause and the result card at five
  sizes: phone upright 412x915, phone on its side 850x360 and 740x340, desktop 1280x720, Google TV 960x540. Nothing
  falls off the screen. On its side the title packs into one row of buttons, cards go wide, and tips sit at the bottom
  so they stay off the boat. On big wide screens words keep 4.6 percent clear of the edges for TVs.
- Arcade tools: `check-catalog.mjs` 0 errors, Pixel WebGL check passes; `playtest-shot.mjs beachcombers --click-play`
  clean at 1280x720, 1920x1080 and 412x915; `devtools-check.mjs beachcombers --quick` no hard failures, no text under
  18 px, no contrast fails, one warning (main thread blocked 3.4 s at load under 4x CPU slowdown on software WebGL) and
  one note: the tilted name's line box on the title reaches into the outer 4 percent at 1920x1080. Its ink does not.
- Not checked: a real Pixel, real touch feel, a real controller over Bluetooth, frame rate on any real GPU, the sound
  by ear. A simulated phone does not count.

## Two settings

High: sharpness up to 2, bloom, soft 2048 shadows, 900 particles. Phone (the arcade guard's lite mode, on by default on
Android): sharpness 1, no bloom, 1024 shadows, 420 particles, fewer trees, no texture mipmaps, title drawn at half
rate. Same art direction. `?lite=0` shows the high setting on a phone.

## Known limits and next steps

- Feel is tuned by stand-in play and arithmetic, not by a hand on a phone. First thing to tune after a real play:
  hull drag and turn rate (`TUNE.CF`, `CL`, `CLASSES.jet.turn`), rope length, and how long rivals rev.
- One cove, one player. Natural next steps: a second boat on the same screen (two controllers), a second cove, a
  recorded marine-radio voice for the tide calls (the voice switch is already there), Suno score in place of the
  synthesized one.
- On Android the picture is soft because the arcade renders at sharpness 1 there.

Licences: three.js (MIT), planck.js (MIT), Bowlby One and Barlow Condensed (SIL Open Font License). Everything else is
original to this project.
