# The Black Cord recorded audio

Every spoken line is a recording. The game never uses device speech. The page plays only what is in `recordings/`, embedded at build time, so it stays one offline file.

| Path | What it is |
| --- | --- |
| `recordings/*.mp3` | The files the game embeds. Dialogue is mono, the cue is stereo. |
| `recordings/masters/*.flac` | Lossless copies of the original takes, 3.7 MB in all. The build does not use them. |
| `recordings/manifest.json` | One line per recording: `id`, `speaker`, `use`, Japanese (`jp`), English (`en`), `file`, `duration`, `channels`, `voice_id`. |

This folder is part of the source, so each build copies it to `the-black-cord/source/recordings` in the arcade repository. Commit it with the game and it survives later rebuilds and other computers.

## What is recorded

28 files. Three intro lines, two combat lines and one victory line for each man (six), eighteen replay lines, and one replay cue.

- Replay lines are named `<move>-<defender>`, for example `noogie-kuroda` is what Kuroda says when the noogie lands on him.
- Combat and victory lines are `<man>-attack`, `<man>-hit` and `<man>-victory`.
- A missing recording leaves that moment silent and without a subtitle. The build names what is missing.

## When lines play

Rules are in `voices.js` (`barkRules`), `replay.js` (`voiceLead`, `voiceGap`) and `cinematics.js` (`timeIntro`).

- **Intro.** Each shot lasts as long as its own recording plus a short breath. Change a recording and the timing follows.
- **Replay.** The defender of the move that landed speaks .25 seconds in. If the line needs more time than the pictures, all shots stretch evenly. The voice is never sped up. With the current takes a replay runs 2.5 to 4 seconds. Keep new replay lines under 3.5 seconds of speech.
- **Weapon replays.** There are no separate recordings for the wagyu and the karaage. The defender says his existing `<man>-hit` line. The live bark stays silent when the replay is about to say the same words.
- **Combat.** `attack` when a charged strike is ready, `hit` after a heavy blow or throw. At least 9 seconds apart, 18 for the same man, 3 a round. A line breaks off with a short fade if a close move seizes someone or the round ends.
- **Victory.** Once, for the winner of the match. It carries over to the result.
- One voice at a time. Every line has an English subtitle, also when the voice is switched off.

## Weapon sounds

Made in code in `Sound.fx` (`audio.js`), like the other effects, and under VOICE & EFFECTS: a weapon coming up (`pop`), taken in hand (`armed`), the heavy whoosh and wet slap of the beef (`slab`), and the short whistle and crunch of the karaage (`crunch`). Nothing was generated or bought for them.

The Moves panel uses the menu's own two sounds, `nav` to open and aim and `choose` for the pick.

## Sound routing

| Sound | Follows |
| --- | --- |
| Voices | VOICE & EFFECTS |
| Replay cue up to its blow (first 4.69 seconds) | MUSIC |
| Replay cue from its blow on | VOICE & EFFECTS |
| Replay effects made in code | VOICE & EFFECTS |

- The cue is one mixed recording, so it is split in time, at the blow. The part before the blow is mostly score with some atmosphere in it. That atmosphere follows MUSIC too. With both switches off the cue is not started at all.
- Playback begins inside the cue so that its blow meets the contact in the picture. A new cue needs its own blow time: `impact` in `playCue` in `voices.js`.
- Score, effects and cue drop while a voice speaks.
- A skip silences voice, cue and every scheduled effect at the press, before the picture cuts back. A pause keeps the place and carries on from the same word. Restart, menu and a new screen drop everything. A recording that finishes decoding after its moment is not started.
- Recordings stay encoded in the page. At most 6 MB of decoded audio is kept.

## Voices and method (December 27, 2026)

Made with ChatGPT Sound (OpenAI; exact model version not disclosed) through the built-in Sound tools in Codex, signed in with a ChatGPT subscription. Dialogue used `sound.extend_audio`. No paid API.

| Man | Voice ID | Character |
| --- | --- | --- |
| Kuroda | `voice_vc_e73ffe29789c_e0e812a8a0644a36b5917e063fe1149b` | Adult man, lower and more anxious |
| Takeda | `voice_vc_e73ffe29789c_1fc15d2796284a5986bbff35fd85d21e` | Adult man, firmer and quicker |

- The voice previews are English with a light Osaka accent. No voice was labelled native Japanese. The dialogue itself was requested in Japanese only.
- Direction: dry close studio voice, archaic samurai Japanese, clear standard pronunciation, extremely melodramatic and neurotic, trembling outrage and anguish, delivered with total seriousness. No music or effects in the dialogue.
- Give a kana reading in the transcript so names and old forms are read correctly.
- The first batch was replaced by these takes. It is not in the repository.

## Add or replace a line

1. Reuse the voice ID and the direction above. Generate only the lines that change.
2. Keep the untouched take as `recordings/masters/<id>.flac`: `ffmpeg -i take.wav -compression_level 12 recordings/masters/<id>.flac`
3. Make the game file from it. Mix dialogue to mono, unless the two channels cancel out. In that case take the louder one. Trim to about .06 seconds before and .15 after the speech. Encode at 44.1 kHz, 64 kbit/s (96 for a stereo cue), and check that the decoded peak stays under .95: `ffmpeg -i take.wav -ac 1 -ar 44100 -b:a 64k recordings/<id>.mp3`
4. Update its line in `recordings/manifest.json`, with the exact Japanese and a short English subtitle.
5. Run `node build.mjs`. It finds where the speech starts and ends and evens out the loudness. Then run `node voicecheck.mjs`, which plays the page in real time and listens to its output.

Never commit signed download links, generation logs or anything private.
