# The Envelope Under the Cow

A short, branching story in The Saturday Call. The Cadillac scene opens the game. Going through the lobby or to the butcher door changes what Nicky admits and who sees him. The paper placemat leads to Rose’s envelope. The last choice plays out quietly, on the PA, or in Auntie Jo’s office. Rewind to the booth to try another ending. Sully and Carmine, two regulars, hold the next booth and talk about everybody in the building. Each visit to the booth plays two of their eight exchanges, and none repeats until all eight have been heard.

## Sound

The chapter runs from one standalone HTML file and follows the Arcade sound standard in `AGENTS.md`.

- **Sound starts by itself.** The audio context is made and resumed when the page loads. Coming from the Arcade launcher it plays at once. If a browser holds sound back, the picture shows `TAP OR PRESS ANY BUTTON FOR SOUND` and the first tap, key or controller button starts it.
- **Two switches.** `MUSIC ON/OFF` and `VOICE & EFFECTS ON/OFF` sit in the header and in the pause dialog. Each works alone, each is remembered, and both are reachable with a controller.
- **Every voice is a recording.** There is no device text-to-speech and no synthesized effect anywhere in the chapter. A scene’s lines play by themselves in order, the line being spoken is marked, and the ♪ button beside a line plays it again. Every line is also printed. “You” lines are printed only.
- **Auntie Jo’s microphone sounds like one.** Lines she speaks into the house microphone were run through a model of the dining-room speakers (band-limited, a little grit, two short echoes). Her line in the lot comes off the roof horn. Everything said face to face is left natural. On the title, at the butcher door and at the booth she calls ticket numbers from the other room, from a set of ten, never the same call twice running.
- **Mix, measured on the built page.** Voices −16 LUFS. Music −19.9 LUFS on the title and −22.5 in the story, 8 dB lower while anyone is talking, and out for the PA ending. A soft ceiling at the output keeps a voice peak over music from clipping.

The music is a 60-second loop from the first Suno version of [Cadillac in the Snow](https://suno.com/song/dd02fe66-d79e-41ed-be00-52198f4359f0). The alternate is [here](https://suno.com/song/a87671d4-0245-401b-b818-9036d944c102). The cue was made and downloaded on the owner’s paid Suno plan.

### How the voices were made

The voices come from ElevenLabs (Text to Speech, model Eleven Multilingual v2) on the owner’s free plan. That plan is for non-commercial use and asks for `elevenlabs.io` in the title, which is why the page title carries it. A paid plan removes both conditions.

| Character | Voice in the ElevenLabs library | Notes |
| --- | --- | --- |
| Auntie Jo | Shelly (“Boston Native”) | Stability 0.45, similarity 0.9, speed 0.97 |
| Rose | Shelly | Same takes, shifted younger: formants +7%, pitch to about 205 Hz |
| Nicky | Shaun - Boston | Library defaults |
| Carmine | Shaun - Boston | Same speaker, shifted older: formants −8%, pitch to about 112 Hz, 7% slower |
| Sully | Jerry B. - Boston Accent Conversational Voice | Stability 0.7, similarity 0.8, style 0.89, speed 0.88 |

Shelly and Shaun are clones of real Boston speakers. Jerry B. is a voice actor’s Boston character, used only for Sully. Earlier tries with Suno speech and with the library’s “Dan” voice came out with every r pronounced and were thrown away.

What made the accent hold:

- Spell the dropped r the way it sounds in the text you send: `pahked`, `bettah mannahs`, `undah`, `Satahday`, `meetah`, `Mahblehead`, `foah`. Printed captions keep a lighter touch.
- Some respellings are misread. `theah` came out “thee-ah”, `Whoevah’s` came out “who-ee-vahs”, and `yaw` came out “y’all”. Reword the line instead.
- Put `<break time="1.3s" />` between lines so one generation holds many lines and still cuts cleanly.
- Check every take before anyone hears it. Each take here was transcribed with Whisper and compared with the script, and words spelled with an r after a vowel were measured for a lowered third formant, which is what a pronounced r looks like. Two takes come back per generation; the better one was kept line by line.

Each finished line is one MP3 in `source/voice/`, named for the take that `source/plot.js` asks for (`n_` Nicky, `j_` Jo, `r_` Rose, `s_` Sully, `c_` Carmine). Lines were trimmed, leveled to −16 LUFS with peaks held under −1.8 dBFS, and encoded mono at 80 kbps (56 kbps for the microphone lines). To add or replace a line, drop an MP3 with the right name into that folder and rebuild. The build stops if `plot.js` names a take that has no recording.

## Run or edit

Open `index.html` or serve this directory with any static server. Edit the files in `source/`, then run `node build.mjs` from this folder. The builder reuses the original Cactus Lantern exterior, parking-lot illustration and WebGL2 renderer from the parent game’s `source/`. It embeds those assets and this chapter’s booth art, music and voices locally. No external requests are needed to play.

`source/plot.js` contains the story, the regulars’ gossip and Auntie Jo’s calls. `source/sound.js` is the mixer: music, recorded lines, the two switches and the start rule. `source/player.js` manages navigation, which lines a scene speaks, and WebGL2. Arrow Up and Down select controls, Enter activates, and Escape pauses. A standard gamepad uses D-pad or stick, the bottom face button to activate, and the right face button or Menu to pause. A browser without WebGL2 shows the printed exterior for the approach to the lobby.

## Verification

- Headless Chrome played all six route and ending combinations to the end. In each, every recorded line was spoken in script order, the row being spoken was marked, the PA ending took the music out, and a rewind to the booth brought new gossip. No console errors.
- With sound allowed, music and a call from the house microphone started with no input. With sound held back, the notice showed, and one tap started both.
- The output of the built page was recorded and measured: title music −19.9 LUFS, story music −22.5 LUFS, voices −16 LUFS, music 8 dB down under speech, peak under full scale.
- All 60 finished lines were transcribed again after processing and matched the script.
- Still to do on real hardware: a listen on the owner’s phone, Chromecast and controllers. Nobody with a North Shore ear has signed off on the accents yet.
