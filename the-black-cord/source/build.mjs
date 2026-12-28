// Run "node build.mjs" with Node 20+ and ffmpeg/ffprobe. The supplied JPEGs
// stay editable. Rebuild to pick up new sheets or a revised painted arena.
import {readFileSync,writeFileSync,statSync} from 'node:fs';
import {sheet,portraits} from './sprites.mjs';
import {files} from './manifest.mjs';
import {packClips} from './clip-build.mjs';
import {packRecordings} from './recording-build.mjs';
import {checkMirror} from './mirror.mjs';
import {arcade,gameFile,here,inRepository} from './locate.mjs';
process.chdir(here);
// Stops here if the copy in the repository is newer than this folder.
const mirror=inRepository?null:checkMirror(process.argv.includes('--replace-source'));
const read=file=>readFileSync(file,'utf8');
const data=file=>readFileSync(file).toString('base64');
const art={background:'data:image/jpeg;base64,'+data('assets/'+files.arena),faces:await portraits(),
  sheets:[await sheet(0),await sheet(1)],clips:await packClips(),recordings:await packRecordings()};
const fonts=['Display','Interface','Japan'].map((family,i)=>{
  const file=['title','ui','jp'][i];
  return '@font-face{font-family:'+family+';src:url(data:font/woff2;base64,'+data('fonts/'+file+'.woff2')+') format("woff2");font-display:swap}';
}).join('\n');
// The source uses named ES exports, no aliases or third-party runtime.
const modules=['techniques','combat','ai','render','choreography','arsenal','replay','clips','doves','reelview','picker','input','audio','voices','cinematics','ui','main'];
const code=modules.map(id=>'// '+id+'.js\n'+read(id+'.js').replace(/^import .*;$/gm,'').replace(/^export /gm,'')).join('\n');
new Function(code);
if(/<\/script/i.test(code))throw Error('Unsafe inline script');
const guard=read(arcade+'/tools/webgl-guard.js').trim();
const html=read('template.html')
  .replace('<!-- GUARD -->',()=>'<script id="arcade-webgl-guard" data-home="../" data-optional>\n'+guard+'\n</script>')
  .replace('/* STYLE */',()=>fonts+'\n'+read('style.css'))
  .replace('/* GAME */',()=>code+'\nboot('+JSON.stringify(art)+');')
  .replace('<!-- FONTLICENSE -->',()=>'<!--\n'+read('fonts/OFL.txt')+'\n-->');
writeFileSync(gameFile,html);
const {size}=statSync(gameFile);
console.log(gameFile,size,'bytes');
// The arcade saves pages up to 8 MB for offline play in the background.
if(size>8*1024*1024)console.warn('Warning: over 8 MB. Use fewer or smaller clips so phones keep saving the game for offline play.');
mirror?.();
