// Headless acceptance tests. Serve the actual bundle, adding a test clock and
// inspection handle to the in-memory response only. No hooks in the release.
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {readFileSync,mkdirSync} from 'node:fs';
import {dirname,join,basename,resolve} from 'node:path';
import assert from 'node:assert/strict';
import {pilot} from './replay.mjs';

const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH||'playwright');
const here=dirname(fileURLToPath(import.meta.url)),parent=dirname(here);
const build=basename(parent)==='stair-zoom'?parent:join(parent,'repo/stair-zoom');
const folder=resolve(process.argv[2]||'shots');
mkdirSync(folder,{recursive:true});
const html=readFileSync(join(build,'index.html'),'utf8').replace('drawMenu();screen(\'title\');',`
  window.probe={get run(){return run},get mode(){return mode},sound,controls,view,pilot:${pilot.toString()}};
  drawMenu();screen('title');`);
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,args:['--disable-gpu','--autoplay-policy=user-gesture-required']});
const errors=[];
async function open(width,height,mobile,scale=1,reduced=false){
  const page=await browser.newPage({hasTouch:true,isMobile:mobile,viewport:{width,height},deviceScaleFactor:scale,reducedMotion:reduced?'reduce':'no-preference'});
  page.on('pageerror',e=>errors.push(String(e)));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  page.setDefaultTimeout(4500);
  await page.route('http://localhost:8753/**',route=>route.fulfill({contentType:'text/html',body:html}));
  await page.addInitScript(()=>{
    let next,stamp=1;
    window.requestAnimationFrame=f=>{next=f;return 1};
    const pad={connected:true,index:0,axes:[0,0],buttons:Array.from({length:16},()=>({pressed:false,value:0}))};
    Object.defineProperty(navigator,'getGamepads',{value:()=>[pad]});
    window.advance=(n=1,draw=true)=>{
      const restore=probe.view.play;
      if(!draw)probe.view.play=()=>{};
      for(let i=0;i<n;i++)next(stamp+=1000/120);
      probe.view.play=restore;
    };
    window.press=(i,on)=>{pad.buttons[i].pressed=on;advance()};
    window.padTap=i=>{press(i,true);press(i,false)};
    window.axis=x=>{pad.axes[0]=x;advance()};
  });
  await page.goto('http://localhost:8753/stair-zoom/');
  await page.evaluate(async()=>{await document.fonts.ready;advance()});
  return page;
}
async function shot(p,name,full=false){
  await p.screenshot({path:join(folder,name+'.png'),scale:full?'device':'css'});
}
async function runTo(p,frame,rail=false){
  await p.evaluate(({frame,rail})=>{
    const send=(key,down)=>window.dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{key,code:key}));
    if(probe.run.ticks===0)send('ArrowRight',true);
    while(probe.run.ticks<frame&&probe.mode==='play'){
      const i=probe.run.ticks;
      if(rail&&i===160)send('ArrowUp',true);
      if(rail&&i===225)send('ArrowUp',false);
      // Advance camera in the same elapsed time when skipping intermediate paints.
      if(i%6===0&&i>=frame-168)probe.view.play(probe.run,5/120);
      advance(1,i%6===0&&i>=frame-168||i===frame-1);
    }
  },{frame,rail});
}
async function captures(){
  for(const [label,w,h,mobile] of [['portrait',412,915,true],['landscape',915,412,true],['short',915,340,true],['desktop',1280,720,false],['tv',1920,1080,false]]){
    const p=await open(w,h,mobile,mobile?2:1);
    const state=()=>p.evaluate(()=>probe.mode);
    const test=await p.evaluate(()=>{
      const a=document.querySelector('[data-start]'),v=a.getBoundingClientRect();
      return [document.querySelectorAll('[data-start]').length, v.top>=0&&v.left>=0&&v.right<=innerWidth&&v.bottom<=innerHeight,
        a.contains(document.elementFromPoint(v.x+v.width/2,v.y+v.height/2)),document.documentElement.scrollHeight<=innerHeight,
        document.getElementById('hud').hidden&&document.getElementById('pads').hidden];
    });
    assert.deepEqual(test,[1,true,true,true,true]);
    await shot(p,label+'-title');
    for(const key of ['music','effects'])await p.tap('#'+key);
    await p.reload();await p.evaluate(()=>advance());
    assert.deepEqual(await p.evaluate(()=>[probe.sound.music,probe.sound.effects]),[false,false]);
    for(const key of ['music','effects'])await p.tap('#'+key);
    if(label==='tv')await p.evaluate(()=>padTap(0));
    else if(label==='short')await p.keyboard.press('Enter');
    else await p.tap('[data-start]');
    assert.equal(await state(),'play');
    const cdp=await p.context().newCDPSession(p);
    async function touches(...keys){
      const touchPoints=[];
      for(const key of keys){
        const v=await p.locator('[data-key="'+key+'"]').boundingBox();
        touchPoints.push({x:v.x+v.width/2,y:v.y+v.height/2,id:touchPoints.length});
      }
      await cdp.send('Input.dispatchTouchEvent',{type:keys.length?'touchStart':'touchEnd',touchPoints});
    }
    await touches('right','jump');await p.evaluate(()=>advance(12,false));
    assert(await p.evaluate(()=>!probe.run.hero.ground&&probe.run.hero.vx>0));
    await touches();await touches('left','roll');await p.evaluate(()=>advance(12,false));
    assert(await p.evaluate(()=>probe.run.hero.roll&&probe.run.hero.vx<300));
    await touches();
    await p.keyboard.press('Escape');assert.equal(await state(),'pause');
    await p.tap('#music');await p.tap('#effects');
    assert.deepEqual(await p.evaluate(()=>[probe.sound.music,probe.sound.effects]),[false,false]);
    await p.tap('#music');await p.tap('#effects');
    await p.keyboard.press('Enter');assert.equal(await state(),'play');
    await p.evaluate(()=>{axis(1);advance(12,false);axis(0);padTap(1);padTap(2);padTap(9)});
    assert.equal(await state(),'pause');
    await p.evaluate(()=>{padTap(15);padTap(0)});
    assert.equal(await p.evaluate(()=>probe.run.ticks),2);
    await p.evaluate(()=>{padTap(9);padTap(9)});assert.equal(await state(),'play');
    await p.evaluate(()=>window.dispatchEvent(new Event('blur')));assert.equal(await state(),'pause');
    await p.evaluate(()=>window.dispatchEvent(new Event('focus')));
    await shot(p,label+'-pause');
    await p.getByText('AGAIN',{exact:true}).click();
    assert.equal(await p.evaluate(()=>probe.run.ticks),0);
    await runTo(p,326);
    assert(await p.evaluate(()=>probe.run.hero.roll&&probe.run.course.part(probe.run.hero.x).kind==='stairs'));
    await shot(p,label+'-stairs',mobile);
    if(label==='landscape'){await p.evaluate(()=>advance(2));await shot(p,'landscape-stairs-next',true)}
    if(['portrait','landscape'].includes(label)){
      await runTo(p,678);
      assert(await p.evaluate(()=>!!probe.run.hero.loop));await shot(p,label+'-loop',true);
      await p.tap('#pause');await p.getByText('AGAIN',{exact:true}).tap();await runTo(p,359,true);
      assert(await p.evaluate(()=>!!probe.run.hero.rail));await shot(p,label+'-rail',true);
    }
    if(label==='desktop'){
      await p.evaluate(()=>{probe.view.play(probe.run,0,true);document.getElementById('hud').hidden=true;document.getElementById('pads').hidden=true});
      await shot(p,'poster',true);
    }
    console.log(label,'CTA/topmost, audio switches & reload, touch, keyboard, pad, pause, blur, restart OK');
    await p.close();
  }
}
async function replay(){
  const p=await open(915,412,true);
  await p.tap('[data-start]');
  for(let i=0;i<4;i++){
    const result=await p.evaluate(()=>{
      const pilot=probe.pilot(),r=probe.run;
      const send=(key,on)=>window.dispatchEvent(new KeyboardEvent(on?'keydown':'keyup',{code:key,key}));
      send('ArrowRight',true);let old=false;
      while(probe.mode==='play'&&r.time<123){
        const jump=pilot(r).jump;
        if(jump!==old){
          send(jump?'ArrowRight':'ArrowUp',false);
          send(jump?'ArrowUp':'ArrowRight',true);
        }
        old=jump;
        advance(1,false);
      }
      send('ArrowRight',false);
      if(old)send('ArrowUp',false);
      probe.view.reset();probe.view.play(r,0);
      return [probe.mode,r.course.name,r.time,r.score,r.laps,r.falls,r.ticks];
    });
    console.log('Remote',result);
    assert.equal(result[0],'clear');assert.equal(result[5],0);
    assert.equal(result[6],[7243,8060,8345,9558][i]);
    await shot(p,'result-'+(i+1));
    if(i<3)await p.keyboard.press('Enter');
  }
  await p.getByText('LEVELS',{exact:true}).tap();await shot(p,'levels');
  for(let i=1;i<=3;i++){
    await p.locator('#choices button').nth(i).tap();await runTo(p,118);
    await shot(p,'room-'+(i+1));
    await p.tap('#pause');await p.getByText('LEVELS',{exact:true}).tap();
  }
  await p.reload();
  assert(await p.evaluate(()=>[0,1,2,3].every(i=>!!localStorage.getItem('stair-zoom.best.'+i))));
  await p.tap('canvas',{force:true});assert.equal(await p.evaluate(()=>probe.mode),'play');
  await p.close();
  const quiet=await open(412,915,true,1,true);
  const a=await quiet.locator('canvas').screenshot();await quiet.evaluate(()=>advance(3));
  assert(a.equals(await quiet.locator('canvas').screenshot()));
  await quiet.keyboard.press('KeyG');assert.equal(await quiet.evaluate(()=>probe.mode),'play');await quiet.close();
}
try{
  if(!process.argv.includes('--replay-only'))await captures();
  if(!process.argv.includes('--capture-only'))await replay();
  console.log('Errors',errors);
  assert.deepEqual(errors,[]);
}finally{await browser.close()}
