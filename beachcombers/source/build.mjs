// Bundles src/main.js with three.js and planck into one self-contained page: dist/index.html. No network needed to play it.
import { build } from 'esbuild';
import fs from 'node:fs';
const dev = process.argv.includes('--dev');
const r = await build({ entryPoints: ['src/main.js'], bundle: true, minify: !dev, format: 'iife', target: 'es2019', write: false, legalComments: 'none', define: { BUILD_STAMP: JSON.stringify(new Date().toISOString().slice(0, 10)) } });
const js = r.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const css = fs.readFileSync('src/style.css', 'utf8');
let fonts = '';
const face = (family, weight, file) => { const b64 = fs.readFileSync(file).toString('base64'); fonts += `@font-face{font-family:"${family}";font-style:normal;font-weight:${weight};font-display:swap;src:url(data:font/woff2;base64,${b64}) format("woff2")}\n`; };
face('Bowlby One', 400, 'node_modules/@fontsource/bowlby-one/files/bowlby-one-latin-400-normal.woff2');
for (const w of [600, 700]) face('Barlow Condensed', w, `node_modules/@fontsource/barlow-condensed/files/barlow-condensed-latin-${w}-normal.woff2`);
const html = fs.readFileSync('src/index.html', 'utf8').replace('/*FONTS*/', () => fonts).replace('/*CSS*/', () => css).replace('/*JS*/', () => js);
fs.mkdirSync('dist', { recursive: true }); fs.writeFileSync('dist/index.html', html);
console.log('dist/index.html', (html.length / 1024).toFixed(0) + ' KB');
