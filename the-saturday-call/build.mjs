import { readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Script } from 'node:vm';

const destination = dirname(fileURLToPath(import.meta.url));
const source = process.argv[2] ? resolve(process.argv[2]) : resolve(destination, 'source');
const scripts = ['scene.js', 'game.js', 'audio.js', 'lot-art.js', 'app.js'];
const read = (name, options = 'utf8') => readFile(resolve(source, name), options);
const [entry, style, notes, photo, ...code] = await Promise.all([
  read('index.html'),
  read('style.css'),
  read('field-notes.html'),
  read('route-1-postcard.webp', {}),
  ...scripts.map(name => read(name))
]);

function replaceOnce(input, match, replacement) {
  const index = input.indexOf(match);
  if (index < 0 || input.indexOf(match, index + match.length) >= 0) {
    throw new Error('Expected exactly one occurrence of ' + match);
  }
  return input.slice(0, index) + replacement + input.slice(index + match.length);
}

function inlineStyle(styleSource) {
  if (/<\/style\s*>/i.test(styleSource)) throw new Error('Unexpected closing tag in stylesheet');
  return '<style>\n' + styleSource + '\n</style>';
}

function inlineScript(scriptSource, name) {
  if (/<\/script\s*>/i.test(scriptSource)) throw new Error('Unexpected closing tag in ' + name);
  new Script(scriptSource, { filename: name });
  return '<script>\n' + scriptSource + '\n</script>';
}

function scriptString(value) {
  return JSON.stringify(value).replaceAll('<', '\\u003c');
}

const gameCss = replaceOnce(style, 'url(route-1-postcard.webp)', 'var(--saturday-postcard)');
const notesCss = style.split('\n').filter(line => /^(?:\.history-|\* \{|html \{|body \{)/.test(line)).join('\n');
const notesRoot = style.match(/^:root\s*\{[^}]+\}/)?.[0];
if (!notesRoot || !notesCss.includes('.history-paper')) throw new Error('Could not extract field-notes styling');

const archivePhoto = notes.match(/<img src="(https:\/\/tile\.loc\.gov\/[^"]+)"[^>]*>/);
if (!archivePhoto) throw new Error('The Hilltop archival photo reference is missing');

let archiveHtml = replaceOnce(notes, '<link rel="stylesheet" href="style.css">', inlineStyle(notesRoot + '\n' + notesCss));
archiveHtml = replaceOnce(archiveHtml, '<a class="back-link" href="./">The Saturday Call</a>', '<p>The Saturday Call · Research notes</p>');
archiveHtml = replaceOnce(archiveHtml, archivePhoto[0], '<a href="' + archivePhoto[1] + '">Open the 1984 archival photograph</a>');
archiveHtml = replaceOnce(archiveHtml, '</head>', '<link rel="icon" href="data:,"></head>');
if (/<(?:img|script|iframe|audio|video)\b[^>]+\bsrc\s*=/i.test(archiveHtml)) {
  throw new Error('Unexpected external resource in field notes');
}

const postcard = 'data:image/webp;base64,' + photo.toString('base64');
const assetsScript = [
  '(() => {',
  '  const postcard = ' + scriptString(postcard) + ';',
  '  const notes = ' + scriptString(archiveHtml) + ';',
  '  document.documentElement.style.setProperty("--saturday-postcard", "url(" + postcard + ")");',
  '  window.saturdayAssets = { postcard, notesUrl: URL.createObjectURL(new Blob([notes], { type: "text/html;charset=UTF-8" })) };',
  '})();'
].join('\n');

const appIndex = scripts.indexOf('app.js');
let app = replaceOnce(code[appIndex], 'src="route-1-postcard.webp"', 'src="${window.saturdayAssets.postcard}"');
app = replaceOnce(app, 'href="field-notes.html"', 'href="${window.saturdayAssets.notesUrl}"');
app = replaceOnce(app, 'archiveLink.href = "field-notes.html";', 'archiveLink.href = window.saturdayAssets.notesUrl;');
code[appIndex] = app;

let html = replaceOnce(entry, '<link rel="stylesheet" href="style.css">', '<link rel="icon" href="data:,">\n' + inlineStyle(gameCss));
for (const name of scripts) {
  html = replaceOnce(html, '<script defer src="' + name + '"></script>\n', '');
}
const bundledScripts = [inlineScript(assetsScript, 'bundled-assets.js'), ...code.map((sourceText, index) => inlineScript(sourceText, scripts[index]))];
html = replaceOnce(html, '</body>', bundledScripts.join('\n') + '\n</body>');
html = html.replace(/\n +<\/head>/, '\n</head>');

if ((html.match(/data:image\/webp;base64,/g) || []).length !== 1 || html.includes('route-1-postcard.webp') || html.includes('field-notes.html') || /<script\s+src=/i.test(html)) {
  throw new Error('The compiled game references a file outside index.html');
}

const output = resolve(destination, 'index.html');
await writeFile(output, html);
console.log('Bundled index.html (' + Buffer.byteLength(html) + ' bytes)');
