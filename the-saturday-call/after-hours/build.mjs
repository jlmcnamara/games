import { readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = fileURLToPath(new URL(".", import.meta.url));
const original = process.argv[2] ? resolve(process.argv[2]) : resolve(here, "../source");
const read = file => readFileSync(join(here, "source", file), "utf8");
const fromGame = file => readFileSync(join(original, file), "utf8");
const inline = (file, mime, folder = join(here, "source")) =>
  "data:" + mime + ";base64," + readFileSync(join(folder, file)).toString("base64");
const media = {
  pictures: {
    exterior: inline("route-1-postcard.webp", "image/webp", original),
    interior: inline("kansas-city.webp", "image/webp")
  },
  track: inline("cadillac-in-the-snow.mp3", "audio/mpeg")
};
const scripts = [
  "window.storyMedia = " + JSON.stringify(media) + ";",
  fromGame("lot-art.js"),
  fromGame("scene.js"),
  read("plot.js"),
  read("player.js")
].map(code => "<script>\n" + code.replaceAll(/<\/script/gi, "<\\/script") + "\n</script>").join("\n");
const html = read("story.html")
  .replace("<!-- STYLE -->", () => "<style>\n" + read("story.css") + "\n</style>")
  .replace("<!-- SCRIPTS -->", () => scripts);
writeFileSync(join(here, "index.html"), html);
console.log("Bundled " + Buffer.byteLength(html) + " bytes");
