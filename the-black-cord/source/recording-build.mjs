// Packs recordings/ into the page: every line in recordings/manifest.json, with where its speech starts and
// ends and how far to turn it up or down so all lines sit at one level. See AUDIO.md. Files are never changed.
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {existsSync,readFileSync} from 'node:fs';
import {techniques} from './techniques.js';
import {roster} from './combat.js';
const run=promisify(execFile),RATE=16000,BLOCK=160;
const LEVEL=-17;       // Loudness of the spoken parts, in dB below full scale.
export const recordingList=()=>JSON.parse(readFileSync('recordings/manifest.json','utf8'));
export const recordingFiles=()=>['recordings/manifest.json',...recordingList().flatMap(r=>
  ['recordings/'+r.file,'recordings/masters/'+r.id+'.flac'].filter(existsSync))];
const round=n=>Math.round(n*1000)/1000;

export async function packRecordings(){
  const out={},list=recordingList();
  await Promise.all(list.map(async r=>{
    const file='recordings/'+r.file;
    if(!existsSync(file))throw Error(file+' is in the manifest but missing');
    const {stdout}=await run('ffmpeg',['-v','error','-i',file,'-ac','1','-ar',String(RATE),'-f','s16le','-'],{encoding:'buffer',maxBuffer:64<<20});
    const rms=[];
    for(let i=0;i+BLOCK*2<=stdout.length;i+=BLOCK*2){
      let sum=0;for(let j=0;j<BLOCK;j++)sum+=(stdout.readInt16LE(i+j*2)/32768)**2;
      rms.push(Math.sqrt(sum/BLOCK));
    }
    const top=Math.max(...rms),live=n=>n>Math.max(.006,top*.03);
    const from=rms.findIndex(live)*.01,to=(rms.findLastIndex(live)+1)*.01;
    const loud=rms.filter(n=>n>top*.1),level=10*Math.log10(loud.reduce((s,n)=>s+n*n,0)/loud.length);
    out[r.id]={url:'data:audio/mpeg;base64,'+readFileSync(file).toString('base64'),
      ...(r.speaker?{who:r.speaker,en:r.en,from:round(Math.max(0,from-.02)),to:round(to+.04),gain:round(Math.min(1.4,10**((LEVEL-level)/20)))}:{duration:r.duration})};
  }));
  const need=['replay','intro-1','intro-2','intro-3',...roster.flatMap(f=>['attack','hit','victory'].map(k=>f.name.toLowerCase()+'-'+k)),
    ...Object.keys(techniques).flatMap(k=>roster.map(f=>k+'-'+f.name.toLowerCase()))];
  const gone=need.filter(id=>!out[id]);
  if(gone.length)console.log('No recording for',gone.join(', ')+'. The game stays silent there.');
  // Manifest order, so an unchanged folder always builds an identical page.
  return Object.fromEntries(list.map(r=>[r.id,out[r.id]]));
}
