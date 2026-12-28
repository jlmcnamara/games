// Renders the embedded recordings through browser audio buses at 48 kHz.
// ffmpeg measures the resulting stereo stream without writing audio files.
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {dirname,join,basename} from 'node:path';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
const parent=dirname(dirname(fileURLToPath(import.meta.url)));
const dir=basename(parent)==='stair-zoom'?parent:join(parent,'repo/stair-zoom');
const html=readFileSync(join(dir,'index.html'),'utf8').replace("drawMenu();screen('title');","window.bus=sound; drawMenu();screen('title');");
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH||'playwright');
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,args:['--disable-gpu','--autoplay-policy=document-user-activation-required']});
try{
  const p=await browser.newPage({viewport:{width:412,height:915},hasTouch:true,reducedMotion:'reduce'});
  await p.route('http://localhost:8753/**',route=>route.fulfill({contentType:'text/html',body:html}));
  await p.goto('http://localhost:8753/stair-zoom/');
  await p.waitForTimeout(165);
  console.log('Autoplay',await p.evaluate(()=>[bus.ctx.state,document.getElementById('soundTip').hidden]));
  assert(await p.evaluate(()=>bus.ctx.state==='running'||!document.getElementById('soundTip').hidden));
  await p.tap('[data-start]');
  await p.waitForTimeout(430);
  assert(await p.evaluate(()=>bus.ctx.state==='running'&&document.getElementById('soundTip').hidden));
  await p.keyboard.press('Escape');
  await p.evaluate(async()=>{
    await Promise.all(Object.keys(bus.clips).map(async id=>{
      const buffer=await bus.decode(id);
      if(!buffer)throw Error('No recording '+id);
    }));
  });
  await p.waitForTimeout(1600);
  const duck=await p.evaluate(async()=>{
    bus.paused=false;bus.mix();
    await new Promise(r=>setTimeout(r,640));
    const high=bus.musicBus.gain.value;
    await bus.voice('clear');
    await new Promise(r=>setTimeout(r,300));
    const low=bus.musicBus.gain.value;
    return 20*Math.log10(low/high);
  });
  console.log('Duck',duck.toFixed(2),'dB');assert(Math.abs(duck+8)<.2);
  const ids=await p.evaluate(()=>Object.keys(bus.clips).filter(id=>!id.startsWith('sfx-')));
  for(const id of ids){
    // Use the page's buffer source and master settings with an offline clock.
    const seconds=await p.evaluate(async id=>{
      const clip=await bus.decode(id),ctx=new OfflineAudioContext(2,Math.floor(clip.duration*48000),48000);
      const output=ctx.createDynamicsCompressor();
      const master=bus.master;
      for(const param of ['threshold','knee','ratio','attack','release'])output[param].value=master[param].value;
      output.connect(ctx.destination);
      const src=bus.source.call({ctx,clips:bus.clips},id,clip,output);src.start();
      window.rendered=await ctx.startRendering();
      return rendered.length;
    },id);
    const samples=[];
    for(let start=0;start<seconds;start+=240000){
      const bytes=await p.evaluate(start=>{
        const a=rendered.getChannelData(0),b=rendered.getChannelData(1);
        const f=new Float32Array(Math.min(a.length-start,240000)*2);
        for(let i=0;i<f.length/2;i++){f[2*i]=a[start+i];f[2*i+1]=b[start+i]}
        const u=new Uint8Array(f.buffer);let str='';
        for(let i=0;i<u.length;i+=16384)str+=String.fromCharCode(...u.subarray(i,i+16384));
        return btoa(str);
      },start);
      samples.push(Buffer.from(bytes,'base64'));
    }
    const r=spawnSync('ffmpeg',['-hide_banner','-f','f32le','-ac','2','-ar','48000','-i','pipe:0','-af','ebur128=peak=true','-f','null','-'],{input:Buffer.concat(samples),encoding:'utf8'});
    const summary=r.stderr.split('Summary:').at(-1);
    const lufs=parseFloat(summary.match(/I:\s+(-?[\d.]+) LUFS/)?.[1]);
    const target=id==='title-music'?-20:id.startsWith('level')?-22.5:-16;
    console.log(id,lufs,'LUFS');
    assert(Math.abs(lufs-target)<1.25);
  }
}finally{await browser.close()}
