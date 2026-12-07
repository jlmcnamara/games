# The Envelope Under the Cow

A short, branching story in The Saturday Call. The Cadillac scene opens the game. Going through the lobby or to the butcher door changes what Nicky admits and who sees him. The paper placemat leads to Rose’s envelope. The last choice plays out quietly, on the PA, or in Auntie Jo’s office. Rewind to the booth to try another ending.

The chapter runs from one standalone HTML file. It opens with sound off. Turn on sound for a 60-second loop from the first Suno version of [Cadillac in the Snow](https://suno.com/song/dd02fe66-d79e-41ed-be00-52198f4359f0). The alternate is [here](https://suno.com/song/a87671d4-0245-401b-b818-9036d944c102). The music recedes under spoken lines and cuts out at the PA ending. Dialogue uses browser speech with local voice selection and always has printed lines. The cue was made and downloaded on the owner’s paid Suno plan.

## Run or edit

Open `index.html` or serve this directory with any static server. Edit the files in `source/`, then run `node build.mjs` from this folder. The builder reuses the original Cactus Lantern exterior, parking-lot illustration and WebGL2 renderer from the parent game’s `source/`. It embeds those assets and this chapter’s booth art and music locally. No external requests are needed to play.

`source/plot.js` contains the story and decisions. `source/player.js` manages navigation, music, voice playback, and WebGL2. Arrow Up and Down select controls, Enter activates, and Escape pauses. A standard gamepad uses D-pad or stick, the bottom face button to activate, and the right face button or Menu to pause. A browser without WebGL2 shows the printed exterior for the approach to the lobby.

Both entrances and all six route/ending combinations were checked against the story graph. Desktop and 390-pixel browser playthroughs exercised both entrances, the placemat reveal and the public PA ending. Rewind and the Suno cue’s playback and PA cut were observed. Physical controllers, phone touch and intelligibility of the accent on the owner’s device still need a playtest.
