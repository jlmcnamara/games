# The Black Cord art and rebuild

The arcade plays one file, `the-black-cord/index.html`. Everything needed to make that file is in this folder, and the folder is kept in the arcade repository as `the-black-cord/source`. The page never loads anything from it, so the offline copy stays a single file.

- **The repository copy is the one that lasts.** Commit `the-black-cord/source` together with `the-black-cord/index.html`.
- A working copy can also sit beside the checkout (`build/` next to `games/`). Every build there copies its source, art and generated clips into the repository folder.
- If the repository copy is newer, the build stops and names the files. Copy them over, or use `node build.mjs --replace-source` to overwrite them on purpose.

## Rebuild

Node 20 or later, plus FFmpeg with ffprobe and libwebp.

```sh
node build.mjs
node --test --test-isolation=none combat.test.mjs
```

`casual.mjs` plays hundreds of matches without a browser and prints how often a beginner wins. See [CONTROLS.md](CONTROLS.md).

The browser tests need Playwright (`PLAYWRIGHT_PATH`) and Chrome. Run one at a time: `moves.mjs`, `weapons.mjs`, `replays.mjs moves`, `replays.mjs flow`, `clipcheck.mjs`, `inputs.mjs`, `verify.mjs`, `match.mjs`, `touch.mjs`, `shots.mjs`, `voicecheck.mjs`. A rebuild has no network requests and does not change posters.

## Generated replay clips (Runpod or any other source)

Generated animation lives in `clips/`, apart from the hand-placed art. Each clip is a folder of frames plus one line in `clips/clips.json`. Every build picks them up, so they carry over to all later versions of the game. Nothing else has to change.

1. Make a folder named `<attacker>-<move>`, for example `clips/kuroda-wedgie/`. Attackers are `kuroda` and `takeda`. Moves are `hair`, `noogie`, `flick`, `burn`, `wedgie`, `wet`, `dead`, `horse` and `belly`, and the two weapons `beef` and `star`.
2. Put up to 24 PNG or WebP frames in it, in name order (`01.webp`, `02.webp`). Draw both men together, attacker on the left facing right, on a transparent background. Keep the size, camera and ground line the same in every frame. The game mirrors the clip when the attacker stands on the right.
3. Add the clip to `clips/clips.json`:

```json
{
  "clips": [
    { "attacker": "kuroda", "move": "wedgie", "contact": 7, "height": 360, "ground": 690, "center": 512, "focus": [540, 150] }
  ]
}
```

| Field | Needed | Meaning |
| --- | --- | --- |
| `attacker`, `move` | yes | Which replay it replaces. |
| `contact` | yes | Number of the frame where the move lands, counting from 1. Camera, splash and sound meet it there. |
| `height` | no | Height of the whole frame in game units. A standing man is about 300. Default 330. |
| `ground` | no | Pixel row of the ground line. Default is the bottom edge. |
| `center` | no | Pixel column halfway between the two men. Default is the middle. |
| `focus` | no | Pixel `[x, y]` of the contact, for the close-up. Default is the built-in point for that move. |
| `folder` | no | Another folder name inside `clips/`. |

4. Run `node build.mjs`. It prints each clip it packed. Then look at the replay in a wide and a tall window.

**Fallback.** A move without a clip uses the current animation. So does a listed clip whose folder is empty, one that is damaged, and one that a slow phone has not decoded in time. Clips can arrive one move at a time. To remove one, delete its folder and its line.

**Memory and size.** The page holds clips encoded and decodes one at a time, only around its own replay, at no more than 16 MB. The build scales large frames down to fit. Source frames stay as they are. Keep the whole page under 8 MB so phones still save it for offline play. The build warns above that. High quality WebP frames keep the repository small:

```sh
# Green-screen video to twelve transparent frames
ffmpeg -i take.mp4 -vf "chromakey=0x00ff00:0.16:0.06,fps=12,scale=-2:720" -frames:v 12 -c:v libwebp -quality 95 clips/kuroda-wedgie/%02d.webp
```

Save raw takes, prompts and seeds somewhere lasting, such as Google Drive, and commit only the frames the game uses.

`node clipcheck.mjs` tests this path with throwaway art in a throwaway folder.

Clips are for replays. To change the live fight as well, see "Replace a close move with pre-rendered frames" below. Replays also use those frames unless a clip exists.

## Replays

- Rules: `replayRules` in `replay.js`. The wagyu counts as a close move. Karaage counts from the third star in a row, or when it ends the round. The first close move to land in a round is replayed, then at most one more, at least 20 seconds later on the round clock and never the same move twice. A close move that ends the round is always replayed.
- Length: 2.5 to 4 seconds. The defender speaks his recorded line for the move (after a weapon, his line for a heavy blow), and the shots stretch evenly when the line needs more time. A generated clip stretches with them, because its frames follow the move's own clock.
- Shots: the `reels` table in `replay.js`. Each shot has a length, a slice of the move's own time, a camera path, a frame size and a tilt.
- Look: `reelview.js` (camera, splash, letterbox, portraits) and `doves.js` (the birds, drawn in code). Splash and contact points are in `plans`.

## The weapons

`arsenal.js` draws the wagyu, the karaage, its bowl and the small pictures for the buttons, once, in code. There are no image files for them.

- `steakArt` is a raw tomahawk rib eye on a 920 by 540 canvas. The bone is the grip. `starArt(seed)` is one piece of karaage with four blunt points. `trayArt` is the bowl it arrives in.
- `fists` holds the front hand of every pose, for both men, in stage units. Update it when a pose changes.
- `turnAt` is the roundhouse as an angle over time. `wield` draws the man, his arm and the steak for one angle, in the live fight and in the replay.
- `weaponPair` is the replay animation for both weapons. A generated clip in `clips/` replaces it like any other move. Beef meets at .34 seconds of a .80 second move, karaage at .50 of .84.
- To use finished art instead, return an image of the same proportions from `steakArt` or `starArt`, with the grip in the same place.

## The pictures in the Moves panel

`picker.js` paints them from the game's own art while the fighters are chosen and introduced, once for each man, so there are no image files. A close move is its own animation at the moment of contact. A new pose or a paired clip in `manifest.mjs` shows up in its picture by itself. Clips in `clips/` belong to replays and do not. `crops` holds the centre and width of each picture in stage units. Keep the contact in the middle, because tall phones cut the sides.

## Replace a pose

`manifest.mjs` is the art list. Its names are relative to `assets/`.

1. Put a transparent PNG or a white-paper JPEG in `assets/`. PNG preserves separate strands and motion blur. The JPEG cleanup keeps the largest connected silhouette for individual poses so neighbouring boots cannot leak into a frame. Add its file name to `files` in `manifest.mjs`.
2. Edit the relevant entry of `poses`. Index 0 is Kuroda and 1 is Takeda. Each entry holds the sheet key, pixel rectangle `[left, top, width, height]`, horizontal foot anchor measured from the cell's left edge, drawn height in game units, and an optional horizontal flip. For example, Kuroda's current idle is `['green',[80,4,256,348],124,300]`. Place each foot on the bottom of the crop. A standing soldier is about 300 units tall. Prepare art facing right or use the flip flag.
3. The named poses include `idle`, `punch`, `kick`, `guard`, `cross`, `kneel`, `hurt`, `lick` and Takeda's `jab`. The current set uses the v2 sheets, earlier hurt and guard cells with matching hair, and two finger-to-mouth poses from the wet willy sheet. The waistband and hand work use the articulated punching arm in `choreography.js`.
4. When changing `punch`, update `arms` in the manifest. Measure shoulder, elbow, wrist and fist centres from the cell's top left. The grip animations use these landmarks. For a substantially different silhouette, align the clay and hair anchors in `Renderer.drips` and `Renderer.locks` in `render.js`.
5. Run the build and look at a wide and a tall fight frame. Each fighter packs into one transparent WebP atlas with 4 pixels between cells. The build limits each atlas to 1024 by 2048 and trims unused height. Keep individual source sheets modest in size.

## Replace a close move with pre-rendered frames

Draw both men together on one transparent layer per frame, with the attacker on the left. Use the same crop size, centre and ground line throughout. Add each frame as a named pose in the attacker's manifest, then list those names in `pairedClips`. For example, after adding a sheet key `lift` and the source art, these entries would replace Kuroda's lift.

```js
// In poses[0]
pull1:['lift',[0,0,400,360],200,360],
pull2:['lift',[400,0,400,360],200,360],
pull3:['lift',[800,0,400,360],200,360],

// In pairedClips[0]
wedgie:['pull1','pull2','pull3','pull3','pull2']
```

Frame names play in order over the move duration. Repeat a name for a longer hold. Empty entries retain the current animation. The keys are `hair`, `noogie`, `flick`, `burn`, `wedgie`, `wet`, `dead`, `horse` and `belly`. Match contact to the timing in `techniques.js`. Damage, input, the camera and the AI stay independent of the artwork.

## Portraits and arena

- `faces` is a 1280 by 720 image with two equal panels. Kuroda is on the left, Takeda on the right. Both source faces look left. The title and cut-ins mirror them as needed. Adjust eye glints, drips and hair crops in `render.js` if the new features move.
- `arena` is a 1280 by 720 JPEG. The current squirrel sits near (310, 100) and water begins near row 541. Adjust the opening pan in `cinematics.js` and the pool and gravel samples in `Renderer.stage` if the composition changes.
- The recorded Japanese voices and the replay cue live in `recordings/`. See [AUDIO.md](AUDIO.md). The score and the other effects are made in code in `audio.js`.

## Refresh the posters

Capture the game canvas during an actual fight, without the overlaid controls. `shots.mjs` writes one to `shots/poster.png`. From the games checkout run the following.

```sh
python3 tools/make_poster.py the-black-cord <path to poster.png>
node tools/check-catalog.mjs
node tools/playtest-shot.mjs the-black-cord --out /tmp/playtest-black-cord
```
