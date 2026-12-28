// node build.mjs [recordings-directory]. Standalone, also works in stair-zoom/source/.
import {readFileSync,existsSync,mkdirSync,writeFileSync} from 'node:fs';
import {execFileSync,spawnSync} from 'node:child_process';
import {dirname,basename,resolve,join} from 'node:path';
import {fileURLToPath} from 'node:url';
const here=dirname(fileURLToPath(import.meta.url));
const parent=dirname(here),inRepo=basename(parent)==='stair-zoom'&&basename(here)==='source';
const out=inRepo?parent:join(parent,'repo','stair-zoom');
const input=resolve(process.argv.slice(2).find(x=>!x.startsWith('--'))||join(parent,'audio'));
const local=join(here,'recordings');
const read=file=>readFileSync(join(here,file),'utf8');
const manifest=join(input,'manifest.json');
const index=join(local,'manifest.json');
const pack={};
if(!process.argv.includes('--cached')&&existsSync(manifest)){
  const clips=[];
  mkdirSync(local,{recursive:true});
  const list=JSON.parse(readFileSync(manifest,'utf8'));
  for(const clip of list.clips||list){
    const {id,kind}=clip;
    if(!/^(title-music|level-music-[12]|sfx-[a-z]+|voice-[a-z]+-\d+)$/.test(id))continue;
    const file=join(input,id+'.wav'),dest=join(local,id+'.ogg');
    if(!existsSync(file))continue;
    const isMusic=kind==='music';
    execFileSync('ffmpeg',['-v','error','-y','-i',file,'-map_metadata','-1','-ac',isMusic?'2':'1','-c:a','libopus','-b:a',isMusic?'94k':'52k',dest]);
    const reading=spawnSync('ffmpeg',['-hide_banner','-i',dest,'-af','ebur128=peak=true','-f','null','-'],{encoding:'utf8'});
    const summary=reading.stderr.split('Summary:').at(-1);
    // Mono clips reach two speakers, so their measured bus loudness rises by 3 dB.
    const lufs=parseFloat(summary.match(/I:\s+(-?[\d.]+) LUFS/)?.[1]);
    const target=isMusic?(id==='title-music'?-20:-22.5):kind==='voice'?-19:id==='sfx-star'?-31:-26;
    const gain=Number.isFinite(lufs)?Math.pow(10,Math.min(16,target-lufs)/20):1;
    const entry={id,kind,gain:+gain.toFixed(4)};
    if(isMusic)Object.assign(entry,{loopStart:clip.loopStart||0,loopEnd:clip.loopEnd||clip.duration});
    if(clip.text)entry.text=clip.text;
    clips.push(entry);
    console.log(id,lufs,'LUFS',entry.gain);
  }
  writeFileSync(index,JSON.stringify(clips,null,2)+'\n');
}
if(existsSync(index))for(const meta of JSON.parse(readFileSync(index,'utf8'))){
  const path=join(local,meta.id+'.ogg');
  if(existsSync(path))pack[meta.id]={...meta,bytes:readFileSync(path).toString('base64')};
}
if(process.argv.includes('--pack-only'))process.exit(0);
const modules=['levels','physics','graphics','house','kid','track-art','render','audio','input','main'];
const code=modules.map(f=>'// '+f+'\n'+read(f+'.js').replace(/^import .*;$/gm,'').replace(/^export /gm,'')).join('\n');
new Function(code);
if(/<\/script/i.test(code))throw Error('Unsafe inline script');
const font=readFileSync(join(here,'TitanOne-Regular.ttf')).toString('base64');
const html=read('index.template.html')
  .replace('/* STYLE */',()=>read('style.css').replace('FONT_DATA',()=>font))
  .replace('<!-- LICENSE -->',()=>'<!--\n'+read('OFL.txt')+'-->')
  .replace('/* GAME */',()=>code+'\nboot('+JSON.stringify(pack)+');');
if(Buffer.byteLength(html)>8e6)throw Error('Build over 8 MB');
mkdirSync(out,{recursive:true});
writeFileSync(join(out,'index.html'),html);
console.log(out,Buffer.byteLength(html),'bytes,',Object.keys(pack).length,'recordings');
