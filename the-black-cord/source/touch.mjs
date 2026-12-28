import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {gameUrl} from './locate.mjs';
import {mkdirSync} from 'node:fs';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH||'playwright');
process.chdir(fileURLToPath(new URL('.',import.meta.url)));
mkdirSync('touch',{recursive:true});
const browser=await chromium.launch({channel:'chrome'}),errors=[];
try{
  const page=await browser.newPage({hasTouch:true,isMobile:true,deviceScaleFactor:2,viewport:{width:412,height:915},userAgent:'Mozilla/5.0 (Linux; Android 14; Pixel 8 Pro) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Mobile Safari/537.36'});
  page.setDefaultTimeout(5500);
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  const wait=t=>page.waitForTimeout(t);
  const tap=id=>page.tap('[data-id="'+id+'"]');
  const move=(id,i=0)=>'[data-player="'+i+'"][data-move="'+id+'"]';
  const hp=()=>page.locator('.life b').evaluateAll(els=>els.map(el=>parseFloat(el.style.transform.slice(7))*100));
  const screenshot=async name=>{
    await wait(100);await page.screenshot({path:'touch/'+name+'.png',scale:'css'});
    const lum=await page.evaluate(()=>{
      const el=document.querySelector('canvas'),ctx=el.getContext('2d');
      const a=ctx.getImageData(0,0,el.width,el.height*.55).data;
      let sum=0;for(let i=0;i<a.length;i+=32)sum+=a[i];return sum*32/a.length;
    });
    console.log(name,'brightness',lum.toFixed(1));
    assert(lum>6,'Blank frame');
  };
  const cdp=await page.context().newCDPSession(page);
  const touches=async(...buttons)=>{
    const points=[];
    for(const selector of buttons){
      const b=await page.locator(selector).boundingBox();
      points.push({x:b.x+b.width/2,y:b.y+b.height/2,id:points.length});
    }
    await cdp.send('Input.dispatchTouchEvent',{type:points.length?'touchStart':'touchEnd',touchPoints:points});
  };
  // Read the running duel, as in testing.mjs.
  await page.addInitScript(()=>Object.defineProperty(Object.prototype,'duel',{configurable:true,set(value){
    Object.defineProperty(this,'duel',{get(){return value},set(v){value=v;window.duelNow=v},configurable:true,enumerable:true});window.duelNow=value;
  }}));
  await page.goto(gameUrl);
  await tap('solo');await screenshot('setup');await tap('start');await wait(3400);await screenshot('intro');
  await tap('skip');await wait(1720);
  assert.equal(await page.locator('#pads section').count(),1);
  await screenshot('solo-portrait');
  await touches(move('right'),move('block'));await wait(240);await touches();
  await page.tap(move('strike'));await wait(260);await screenshot('solo-fight');
  await tap('pause');await tap('title');await tap('local');await tap('start');await tap('skip');await wait(1850);
  assert.equal(await page.locator('#pads section').count(),2);
  await screenshot('versus-portrait');
  await touches(move('right'),move('left',1));await wait(840);await touches();
  await screenshot('close');await page.evaluate(()=>{for(const f of duelNow.f){f.weapon='';f.drop=99}duelNow.items=[]});await page.tap(move('close'));
  await wait(480);await screenshot('lift');await wait(1400);assert((await hp())[1]<100);await screenshot('replay-portrait');await page.tap('.cut');await wait(700);assert.equal(await page.locator('body.reel').count(),0);
  await page.setViewportSize({width:915,height:412});await screenshot('versus-landscape');
  await touches(move('right'),move('left',1));await wait(790);await touches();
  await page.evaluate(()=>duelNow.closeAt[1]=1);await page.tap(move('close',1));
  await wait(646);await screenshot('wet');await wait(540);assert((await hp())[0]<100);await wait(3200);assert.equal(await page.locator('body.reel').count(),0);
  await page.setViewportSize({width:412,height:915});await screenshot('rotated-back');
  await tap('pause');await tap('restart');await wait(250);await screenshot('restart');
  console.log('Errors',errors);assert.deepEqual(errors,[]);
}finally{await browser.close()}
