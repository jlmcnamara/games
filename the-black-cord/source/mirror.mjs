// Keeps the-black-cord/source in the arcade repository equal to this working copy, so the source and any
// generated clips are committed with the game. It runs after every build from outside the repository.
import {createHash} from 'node:crypto';
import {copyFileSync,existsSync,mkdirSync,readFileSync,readdirSync,rmSync,rmdirSync,writeFileSync} from 'node:fs';
import {dirname,join} from 'node:path';
import {files} from './manifest.mjs';
import {clipFolder,clipFrames,clipList} from './clip-build.mjs';
import {recordingFiles} from './recording-build.mjs';
import {home} from './locate.mjs';
const code=['ASSETS.md','AUDIO.md','CONTROLS.md','.gitignore','template.html','style.css',
  ...['techniques','combat','ai','render','choreography','arsenal','replay','clips','doves','reelview','picker','input','audio','voices','cinematics','ui','main'].map(n=>n+'.js'),
  ...['build','locate','manifest','sprites','clip-build','recording-build','mirror','combat.test','testing','replays','shots','touch','verify','match','mix','performance','inputs','clipcheck','voicecheck','weapons','moves','casual'].map(n=>n+'.mjs')];
const fonts=['title.woff2','ui.woff2','jp.woff2','OFL.txt','generate.sh'].map(n=>'fonts/'+n);
export const sourceFiles=()=>[...code,...fonts,...Object.values(files).map(n=>'assets/'+n),'clips/clips.json',...recordingFiles(),
  ...[...new Set(clipList().map(clipFolder))].flatMap(d=>clipFrames(d).map(n=>'clips/'+d+'/'+n))];
const stamp='.mirror.json';
const hash=file=>existsSync(file)?createHash('sha256').update(readFileSync(file)).digest('hex'):null;
const walk=(dir,at='')=>existsSync(join(dir,at))?readdirSync(join(dir,at),{withFileTypes:true})
  .flatMap(e=>e.isDirectory()?walk(dir,join(at,e.name)):[join(at,e.name)]):[];

// `known` holds what this folder last wrote. A repository file that is neither that nor the same as the
// file here was changed by someone else, so stop before anything is overwritten or removed.
export function checkMirror(force){
  const known=existsSync(stamp)?JSON.parse(readFileSync(stamp,'utf8')):{};
  const list=sourceFiles(),mine=new Set(list);
  const changed=[],stale=[];
  for(const file of list){
    const there=hash(join(home,file));
    if(there&&there!==known[file]&&there!==hash(file))changed.push(file);
  }
  for(const file of Object.keys(known))if(!mine.has(file)&&existsSync(join(home,file)))
    (hash(join(home,file))===known[file]?stale:changed).push(file);
  // Clips that only the repository has are somebody's new art.
  for(const file of walk(home,'clips'))if(!mine.has(file)&&!known[file])changed.push(file);
  if(changed.length&&!force)throw Error('the-black-cord/source has newer files than this folder:\n  '+changed.join('\n  ')+
    '\nCopy them here first. To replace them with this folder, run "node build.mjs --replace-source".');
  return ()=>{
    const now={};
    for(const file of list){
      const to=join(home,file);now[file]=hash(file);
      if(hash(to)!==now[file]){mkdirSync(dirname(to),{recursive:true});copyFileSync(file,to)}
    }
    for(const file of stale){
      rmSync(join(home,file));
      try{rmdirSync(dirname(join(home,file)))}catch{}
    }
    writeFileSync(stamp,JSON.stringify(now,null,1)+'\n');
    console.log('Source copied to',home,list.length+' files'+(stale.length?', '+stale.length+' removed':''));
  };
}
