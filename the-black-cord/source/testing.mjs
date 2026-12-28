import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {gameUrl} from './locate.mjs';
import {mkdirSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {closeOrder} from './techniques.js';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH||'playwright');
process.chdir(fileURLToPath(new URL('.',import.meta.url)));
export const url=gameUrl;
// One browser. Each job gets its own page, and the pages run side by side.
export async function session(dir,...jobs){
  const browser=await chromium.launch({channel:'chrome'});
  const errors=[];
  mkdirSync(dir,{recursive:true});
  const run=async fn=>{
    const page=await browser.newPage({hasTouch:true,viewport:{width:1280,height:720}});
    page.setDefaultTimeout(4500);
    page.on('pageerror',e=>{console.error(e.stack);errors.push(e.message)});
    page.on('console',m=>{if(m.type()==='error'){console.error(m.text());errors.push(m.text())}});
    await page.addInitScript(()=>{
      // Deterministic RAF, one browser. Game logic still runs at 120 Hz.
      const frames=[];
      window.requestAnimationFrame=fn=>frames.push(fn);
      let now;
      window.advance=async n=>{
        now??=performance.now();
        for(let j=0;j<n;j++){
          now+=1000/60;
          for(const next of frames.splice(0))next(now);
        }
      };
      // Fast forward. Every tick of the game runs, only the painting is left out until the last two frames.
      window.skim=async n=>{
        const proto=CanvasRenderingContext2D.prototype,kept={};
        for(const k of ['drawImage','fill','stroke','fillRect','createRadialGradient','createLinearGradient'])kept[k]=proto[k];
        const nothing={addColorStop(){}};
        for(const k in kept)proto[k]=k.startsWith('create')?()=>nothing:()=>{};
        const style=Object.getOwnPropertyDescriptor(proto,'fillStyle');
        Object.defineProperty(proto,'fillStyle',{...style,set(){}});
        try{await advance(Math.max(0,n-2))}finally{Object.assign(proto,kept);Object.defineProperty(proto,'fillStyle',style)}
        await advance(Math.min(n,2));
      };
      // Read the running game without changing the shipped file: `game.duel` is first set at the start of a duel.
      Object.defineProperty(Object.prototype,'duel',{configurable:true,set(value){
        window.game=this;Object.defineProperty(this,'duel',{value,writable:true,configurable:true,enumerable:true});
      }});
      window.controllers=[];
      Object.defineProperty(navigator,'getGamepads',{value:()=>controllers});
      Object.defineProperty(navigator,'maxTouchPoints',{value:0});
      window.matchMedia=new Proxy(window.matchMedia,{apply(fn,self,args){return args[0]==='(pointer:coarse)'?{matches:false}:Reflect.apply(fn,self,args)}});
    });
    const go=async()=>{
      await page.goto(url);
      await page.waitForFunction(()=>document.querySelector('[data-id=solo]'),null,{polling:25});
      await page.evaluate(()=>document.fonts.ready);
      await step(2);
    };
    const step=n=>page.evaluate(n=>advance(n),n);
    const skim=n=>page.evaluate(n=>window.skim(n),n);
    const mouse=async(selector,touch=false)=>{
      const el=page.locator(selector).first(),b=await el.boundingBox();
      assert(b,'Missing '+selector);
      const coords=[b.x+b.width/2,b.y+b.height/2];
      if(touch)await page.touchscreen.tap(...coords);else await page.mouse.click(...coords);
      await step(1);
    };
    const click=(id,t=false)=>mouse('[data-id="'+id+'"]',t);
    const down=k=>page.keyboard.down(k),up=k=>page.keyboard.up(k);
    const key=async k=>{await page.keyboard.press(k);await step(1)};
    const shot=async(name,canvas=false)=>{
      if(canvas)writeFileSync(dir+'/'+name+'.png',Buffer.from(await page.evaluate(()=>document.querySelector('canvas').toDataURL('image/png').split(',')[1]),'base64'));
      else await page.screenshot({path:dir+'/'+name+'.png',timeout:5000});
    };
    const hp=()=>page.locator('.life b').evaluateAll(els=>els.map(el=>parseFloat(el.style.transform.slice(7))*100));
    const screen=()=>page.evaluate(()=>document.body.dataset.view);
    const size=async(width,height,touch=false)=>{
      await page.setViewportSize({width,height});await page.waitForTimeout(80);
      await page.evaluate(t=>{document.body.classList.toggle('touch',t);window.dispatchEvent(new Event('resize'))},touch);
      await step(3);
    };
    // Skip a replay if one is running, so older tests can carry on with the fight.
    const live=async()=>{
      const on=()=>page.evaluate(()=>document.body.classList.contains('reel'));
      if(!await on())return false;
      await key('Enter');for(let i=0;i<30&&await on();i++)await step(1);
      assert(!await on(),'Replay did not end');return true;
    };
    // Which close move Grab will pick next. The press itself always comes from real input.
    const next=(by,name)=>page.evaluate(([by,n])=>{game.duel.closeAt[by]=n;for(const f of game.duel.f){f.weapon='';f.drop=999}game.duel.items=[]},[by,closeOrder.indexOf(name)]);
    const pad=async(i,...pressed)=>{
      await page.evaluate(([i,keys])=>controllers[i]={index:i,axes:[0,0],buttons:Array.from({length:16},(_,j)=>({pressed:keys.includes(j)}))},[i,pressed]);
      await step(2)
    };
    const button=async (i,...b)=>{await pad(i,...b);await pad(i)};
    await go();
    await fn({page,go,step,skim,mouse,click,down,up,key,shot,hp,screen,size,pad,button,live,next});
  };
  try{
    await Promise.all(jobs.map(run));
    console.log('Errors',errors.length);
    assert.deepEqual(errors,[]);
  }finally{await browser.close()}
}
