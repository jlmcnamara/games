// Packs optional generated replay clips. Drop frames in clips/<attacker>-<move>/ and list them in
// clips/clips.json. See ASSETS.md. Source frames are never changed.
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {existsSync,readFileSync,readdirSync} from 'node:fs';
import {techniques} from './techniques.js';
import {roster} from './combat.js';
const run=promisify(execFile);
const PIXELS=4e6;      // One decoded clip is at most 16 MB, and only one is decoded at a time.
const FRAMES=24;
const men=roster.map(f=>f.name.toLowerCase());
export const clipList=()=>JSON.parse(readFileSync('clips/clips.json','utf8')).clips;
export const clipFolder=c=>c.folder||c.attacker+'-'+c.move;
export const clipFrames=folder=>existsSync('clips/'+folder)?
  readdirSync('clips/'+folder).filter(n=>/\.(png|webp)$/i.test(n)).sort((a,b)=>a.localeCompare(b,'en',{numeric:true})):[];

export async function packClips(){
  const out={};
  for(const c of clipList()){
    const folder=clipFolder(c),name='clips/'+folder,fail=why=>{throw Error(name+': '+why)};
    const id=men.indexOf(c.attacker);
    if(id<0)fail('attacker must be '+men.join(' or '));
    if(!techniques[c.move])fail('move must be one of '+Object.keys(techniques).join(', '));
    if(!/^[\w-]+$/.test(folder))fail('use letters, numbers and dashes in the folder name');
    const key=id+'-'+c.move,frames=clipFrames(folder);
    if(out[key])fail('listed twice');
    if(!frames.length){console.log(name,'has no frames yet. Using the current animation.');continue}
    if(frames.length>FRAMES)fail('use '+FRAMES+' frames or fewer');
    if(!(Number.isInteger(c.contact)&&c.contact>=1&&c.contact<=frames.length))fail('contact must be a frame number from 1 to '+frames.length);
    const sizes=await Promise.all(frames.map(async f=>(await run('ffprobe',['-v','error','-select_streams','v:0',
      '-show_entries','stream=width,height,pix_fmt','-of','csv=p=0',name+'/'+f])).stdout.trim().split(',')));
    const [w,h]=sizes[0].map(Number),count=frames.length;
    if(sizes.some(s=>+s[0]!==w||+s[1]!==h))fail('every frame must be the same size');
    if(sizes.some(s=>!/^(rgba|bgra|argb|abgr|ya|yuva|gbrap|pal8)/.test(s[2])))fail('frames need a transparent background');
    const scale=Math.min(1,Math.sqrt(PIXELS/(count*w*h)));
    const cw=Math.max(2,Math.floor(w*scale)),ch=Math.max(2,Math.floor(h*scale));
    const columns=Math.min(count,Math.max(1,Math.round(Math.sqrt(count*ch/cw)))),rows=Math.ceil(count/columns);
    // Scale and place every frame by name, so gaps in the numbering do not matter.
    const graph=frames.map((_,i)=>`[${i}:v]format=rgba,scale=${cw}:${ch}:flags=lanczos,setsar=1[f${i}]`).join(';')+';'+
      (count>1?frames.map((_,i)=>`[f${i}]`).join('')+`xstack=inputs=${count}:fill=0x00000000:layout=`+
        frames.map((_,i)=>i%columns*cw+'_'+Math.floor(i/columns)*ch).join('|')+'[o]':'[f0]null[o]');
    const {stdout}=await run('ffmpeg',['-loglevel','error',...frames.flatMap(f=>['-i',name+'/'+f]),'-filter_complex',graph,
      '-map','[o]','-frames:v','1','-c:v','libwebp','-pix_fmt','yuva420p','-quality','88','-f','webp','-'],{encoding:'buffer',maxBuffer:64<<20});
    const center=c.center??w/2,ground=c.ground??h,height=c.height??330,unit=height/h;
    out[key]={url:'data:image/webp;base64,'+stdout.toString('base64'),w:cw,h:ch,count,columns,contact:c.contact,height,
      center:center*cw/w,ground:ground*ch/h,...(c.focus&&{focus:[(c.focus[0]-center)*unit,(c.focus[1]-ground)*unit]})};
    console.log(name,count+' frames at '+cw+'x'+ch,Math.round(stdout.length/1024)+' KB packed,',
      (columns*cw*rows*ch*4/1048576).toFixed(1)+' MB while its replay runs');
  }
  const listed=new Set(clipList().map(clipFolder));
  for(const d of readdirSync('clips',{withFileTypes:true}))
    if(d.isDirectory()&&!listed.has(d.name))console.log('clips/'+d.name,'is not in clips.json, so it is not used.');
  return out;
}
