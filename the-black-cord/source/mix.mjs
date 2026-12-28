import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {gameUrl} from './locate.mjs';
import {writeFileSync} from 'node:fs';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH||'playwright');
process.chdir(fileURLToPath(new URL('.',import.meta.url)));
const browser=await chromium.launch({channel:'chrome'});
try{
  const page=await browser.newPage({viewport:{width:864,height:486}});
  await page.addInitScript(()=>{
    const connect=AudioNode.prototype.connect;
    AudioNode.prototype.connect=function(...args){
      if(args[0]===this.context.destination){
        const output=this.context.createMediaStreamDestination();
        connect.call(this,output);
        window.capture=async ms=>{
          const recorder=new MediaRecorder(output.stream,{mimeType:'audio/webm;codecs=opus',audioBitsPerSecond:192000});
          const parts=[];
          recorder.ondataavailable=e=>parts.push(e.data);
          const done=new Promise(resolve=>recorder.onstop=resolve);
          recorder.start();await new Promise(r=>setTimeout(r,ms));recorder.stop();await done;
          const reader=new FileReader();
          return new Promise(r=>{reader.onload=()=>r(reader.result.split(',')[1]);reader.readAsDataURL(new Blob(parts))});
        };
      }
      return connect.apply(this,args);
    };
  });
  await page.goto(gameUrl);
  const click=id=>page.locator('[data-id="'+id+'"]').click();
  await click('effects');
  await page.waitForTimeout(250);
  const record=async (file,ms)=>{
    writeFileSync(file+'.webm',Buffer.from(await page.evaluate(n=>window.capture(n),ms),'base64'));
    const {stderr}=await promisify(execFile)('ffmpeg',['-nostats','-i',file+'.webm','-filter:a','ebur128=peak=true','-f','null','-']);
    console.log(file,stderr.slice(stderr.lastIndexOf('Summary:')));
  };
  await record('title-score',55000);
  await click('local');await click('start');await click('skip');
  await page.waitForTimeout(2000);
  await record('fight-score',39800);
}finally{await browser.close()}
