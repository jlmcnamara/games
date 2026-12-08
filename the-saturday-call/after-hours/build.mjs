import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = fileURLToPath(new URL(".", import.meta.url));
const original = process.argv[2] ? resolve(process.argv[2]) : resolve(here, "../source");
const read = file => readFileSync(join(here, "source", file), "utf8");
const fromGame = file => readFileSync(join(original, file), "utf8");
const inline = (file, mime, folder = join(here, "source")) =>
  "data:" + mime + ";base64," + readFileSync(join(folder, file)).toString("base64");
const base64 = (file, folder = join(here, "source")) => readFileSync(join(folder, file)).toString("base64");
// Every recorded line is one small MP3 in source/voice, named for the take plot.js asks for. Drop a file in and rebuild.
const voiceFolder = join(here, "source", "voice");
const voice = Object.fromEntries(readdirSync(voiceFolder).filter(file => file.endsWith(".mp3")).sort()
  .map(file => [file.slice(0, -4), base64(file, voiceFolder)]));
const media = {
  pictures: {
    exterior: inline("route-1-postcard.webp", "image/webp", original),
    interior: inline("kansas-city.webp", "image/webp")
  },
  track: base64("cadillac-in-the-snow.mp3"),
  voice
};
// A line in plot.js that names a take with no recording would play as silence: stop the build instead.
await import(new URL("./source/plot.js", import.meta.url));
const story = globalThis.CadillacStory;
const takes = new Set();
const collect = lines => { for (const entry of Array.isArray(lines) ? lines : []) if (entry.voice) takes.add(entry.voice); };
for (const id of ["title", "parking", "lobby", "butcher", "booth"]) { const scene = story.read(id); collect(scene.lines); collect(scene.aside); }
for (const door of ["front", "side"]) {
  const choice = story.read("decision", { door }); collect(choice.lines); collect(choice.aside);
  for (const end of ["mic", "quiet", "favor"]) { const last = story.read("ending", { door, end }); collect(last.lines); collect(last.aside); }
}
story.gossip.forEach(collect); collect(story.calls);
const missing = [...takes].filter(take => !voice[take]);
if (missing.length) throw new Error("No recording in source/voice for: " + missing.join(", "));
const unused = Object.keys(voice).filter(take => !takes.has(take));
if (unused.length) console.warn("Recorded but never spoken: " + unused.join(", "));
const scripts = [
  "window.storyMedia = " + JSON.stringify(media) + ";",
  fromGame("lot-art.js"),
  fromGame("scene.js"),
  read("plot.js"),
  read("sound.js"),
  read("player.js")
].map(code => "<script>\n" + code.replaceAll(/<\/script/gi, "<\\/script") + "\n</script>").join("\n");
const html = read("story.html")
  .replace("<!-- STYLE -->", () => "<style>\n" + read("story.css") + "\n</style>")
  .replace("<!-- SCRIPTS -->", () => scripts);
writeFileSync(join(here, "index.html"), html);
console.log("Bundled " + Buffer.byteLength(html) + " bytes, " + Object.keys(voice).length + " recorded lines");
