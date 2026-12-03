import { build } from 'esbuild';
import { readFile, writeFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

const root = path.dirname(fileURLToPath(import.meta.url));
const output = path.resolve(root, '../index.html');
const mime = {
  '.png': 'image/png', '.glb': 'model/gltf-binary', '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav', '.ttf': 'font/ttf',
};
const assetPattern = /(['"])(assets\/[\w/.-]+)\1/g;
const assets = new Map();

async function assetData(relative) {
  if (!assets.has(relative)) {
    const full = path.resolve(root, relative);
    if (!full.startsWith(path.join(root, 'assets') + path.sep)) {
      throw new Error(`Asset outside source assets: ${relative}`);
    }
    const type = mime[path.extname(relative)];
    if (!type) throw new Error(`Unknown asset type: ${relative}`);
    assets.set(relative, `data:${type};base64,${(await readFile(full)).toString('base64')}`);
  }
  return assets.get(relative);
}

async function filesIn(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const results = await Promise.all(entries.map(entry => entry.isDirectory()
    ? filesIn(path.join(directory, entry.name)) : [path.join(directory, entry.name)]));
  return results.flat().sort();
}

// One shared embedded URL per runtime asset, even when several modules use it.
const runtimeAssets = new Set();
for (const filename of await filesIn(path.join(root, 'src'))) {
  if (!filename.endsWith('.ts')) continue;
  const contents = await readFile(filename, 'utf8');
  for (const match of contents.matchAll(assetPattern)) runtimeAssets.add(match[2]);
}
for (const name of [...runtimeAssets].sort()) await assetData(name);
const runtimeTable = Object.fromEntries([...runtimeAssets].sort().map(name => [name, assets.get(name)]));

const compiled = await build({
  absWorkingDir: root,
  entryPoints: ['src/main.ts'],
  bundle: true,
  write: false,
  format: 'iife',
  platform: 'browser',
  target: ['es2020'],
  minify: true,
  sourcemap: false,
  legalComments: 'inline',
  plugins: [{
    name: 'embedded-game-assets',
    setup(builder) {
      builder.onResolve({ filter: /^inline-game-assets$/ }, () => ({ path: 'assets', namespace: 'game-assets' }));
      builder.onLoad({ filter: /.*/, namespace: 'game-assets' }, () => ({
        contents: `const assets=${JSON.stringify(runtimeTable)};export const asset=(path)=>assets[path];`,
        loader: 'js',
      }));
      builder.onLoad({ filter: /\.ts$/ }, async args => {
        const original = await readFile(args.path, 'utf8');
        let changed = false;
        const contents = original.replace(assetPattern, (_, quote, relative) => {
          changed = true;
          return `asset(${JSON.stringify(relative)})`;
        });
        return {
          contents: `${changed ? 'import { asset } from "inline-game-assets";\n' : ''}${contents}`,
          loader: 'ts',
          resolveDir: path.dirname(args.path),
        };
      });
    },
  }],
});

const escapeScript = value => value.replace(/<\/script/gi, '<\\/script');
let html = await readFile(path.join(root, 'index.html'), 'utf8');
html = html.replace(/\s*<script src="https:\/\/www\.gstatic\.com\/pillowfort\/storage\/v1\.js"[^>]*><\/script>/, '');
html = html.replace(/\s*<script type="importmap">[\s\S]*?<\/script>/, '');
const touchScript = escapeScript(await readFile(path.join(root, 'vendor/pillowfort-touch-gamepad-v1.js'), 'utf8'));
html = html.replace(/<script src="https:\/\/www\.gstatic\.com\/pillowfort\/touch-gamepad\/v1\.js"[^>]*><\/script>/,
  () => `<script>\n${touchScript}\n</script>`);
for (const match of [...html.matchAll(/url\((['"]?)(assets\/[\w/.-]+)\1\)/g)]) {
  html = html.replace(match[0], `url('${await assetData(match[2])}')`);
}
const entry = '<script type="module" src="dist/bundle.js"></script>';
if (!html.includes(entry)) throw new Error('Expected source template entry point is missing');
html = html.replace(entry, () => `<script>\n${escapeScript(compiled.outputFiles[0].text)}\n</script>`);

// Preserve the upload's attributions and pinned dependency notices in the build.
const licenseFiles = [
  'LICENSES.txt', 'assets/fonts/OFL.txt',
  'node_modules/three/LICENSE', 'node_modules/howler/LICENSE.md',
  'vendor/PROVENANCE.md',
];
const notices = await Promise.all(licenseFiles.map(async filename =>
  `===== ${filename} =====\n${await readFile(path.join(root, filename), 'utf8')}`));
html = html.replace('</body>', () => `<script type="text/plain" id="third-party-notices">\n${escapeScript(notices.join('\n\n'))}\n</script>\n</body>`);
for (const script of html.matchAll(/<script\b([^>]*)>[\s\S]*?<\/script>/gi)) {
  if (/\bsrc\s*=/i.test(script[1])) throw new Error('External script remains in standalone build');
}
if (/sourceMappingURL=/.test(html)) throw new Error('Source map unexpectedly included');
await writeFile(output, html);
console.log(`${path.relative(root, output)}: ${Buffer.byteLength(html)} bytes`);
console.log(`SHA-256: ${createHash('sha256').update(html).digest('hex')}`);
