// Recorded audio in the built page, in real time and with the real decoder. It listens to the page's output,
// so "stopped" means silent. One browser. Run some parts with "node voicecheck.mjs pause,mutes".
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {mkdirSync,readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {gameUrl} from './locate.mjs';
import {grid,techniques} from './techniques.js';
import {roster} from './combat.js';
import {recordingList} from './recording-build.mjs';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH||'playwright');
process.chdir(fileURLToPath(new URL('.',import.meta.url)));
mkdirSync('voices',{recursive:true});
const only=process.argv[2];
const list=recordingList(),text=Object.fromEntries(list.map(r=>[r.id,r.en]));
const sign=b=>{let h=2166136261;for(const n of b)h=Math.imul(h^n,16777619);return h>>>0};
const names=Object.fromEntries(list.map(r=>[sign(readFileSync('recordings/'+r.file)),r.id]));
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const errors=[],browser=await chromium.launch({channel:'chrome',args:['--autoplay-policy=user-gesture-required']});
const wide=[1280,720],tall=[412,915],flat=[915,412];
const dirs=[['w','a'],['w'],['w','d'],['a'],[],['d'],['s','a'],['s'],['s','d']];
const arrows={w:'ArrowUp',a:'ArrowLeft',s:'ArrowDown',d:'ArrowRight'};

async function open(shape=wide,touch=false){
  const page=await browser.newPage({hasTouch:true,viewport:{width:shape[0],height:shape[1]}});
  page.setDefaultTimeout(6000);
  page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  await page.addInitScript(names=>{
    const sign=b=>{let h=2166136261;for(const n of b)h=Math.imul(h^n,16777619);return h>>>0};
    window.log=[];window.lag=0;
    const decode=BaseAudioContext.prototype.decodeAudioData;
    BaseAudioContext.prototype.decodeAudioData=async function(bytes){
      window.ctx=this;const id=names[sign(new Uint8Array(bytes))],buffer=await decode.call(this,bytes);
      if(lag)await new Promise(r=>setTimeout(r,lag));
      buffer.id=id;return buffer;
    };
    const {start,stop}=AudioBufferSourceNode.prototype;
    AudioBufferSourceNode.prototype.start=function(when=0,offset=0,length){
      if(this.buffer?.id){
        const item=this.item={id:this.buffer.id,at:when,offset,length,cut:false,over:0};log.push(item);
        this.addEventListener('ended',()=>item.over=ctx.currentTime);
      }
      return start.call(this,when,offset,length);
    };
    AudioBufferSourceNode.prototype.stop=function(t){if(this.item&&!this.item.over)this.item.cut=t??0;return stop.call(this,t)};
    const connect=AudioNode.prototype.connect;
    AudioNode.prototype.connect=function(to,...rest){
      if(to===this.context.destination){window.ctx=this.context;window.ear=this.context.createAnalyser();ear.fftSize=1024;connect.call(this,ear)}
      return connect.call(this,to,...rest);
    };
    window.loud=()=>{const a=new Float32Array(1024);ear.getFloatTimeDomainData(a);return Math.sqrt(a.reduce((s,v)=>s+v*v,0)/1024)};
    // Milliseconds until the output has gone quiet and then stayed quiet for 350.
    window.hushed=async()=>{
      const t=performance.now();let since=0;
      for(;;){
        const now=performance.now();
        if(loud()>2e-4)since=0;else since||=now;
        if(since&&now-since>350)return since-t;
        if(now-t>3000)return Infinity;
        await new Promise(r=>setTimeout(r,5));
      }
    };
    Object.defineProperty(Object.prototype,'duel',{configurable:true,set(value){
      window.game=this;Object.defineProperty(this,'duel',{value,writable:true,configurable:true,enumerable:true});
    }});
    window.controllers=[];Object.defineProperty(navigator,'getGamepads',{value:()=>controllers});
    Object.defineProperty(navigator,'maxTouchPoints',{value:0});
  },names);
  await page.goto(gameUrl);await page.waitForSelector('[data-id=solo]');await page.evaluate(()=>document.fonts.ready);
  if(touch)await page.evaluate(()=>{document.body.classList.add('touch');dispatchEvent(new Event('resize'))});
  const click=id=>touch?page.tap('[data-id="'+id+'"]'):page.click('[data-id="'+id+'"]');
  const pad=async(...on)=>{await page.evaluate(on=>controllers[0]={index:0,axes:[0,0],buttons:Array.from({length:16},(_,i)=>({pressed:on.includes(i)}))},on);await wait(50)};
  const until=(fn,arg,timeout=9000)=>page.waitForFunction(fn,arg,{timeout,polling:15});
  const log=()=>page.evaluate(()=>log.map(x=>({...x})));
  const clear=()=>page.evaluate(()=>{log.length=0});
  const shot=name=>page.screenshot({path:'voices/'+name+'.png'});
  const begin=async solo=>{
    await click(solo?'solo':'local');await click('start');await click('skip');
    await page.evaluate(()=>{if(game.ai)game.ai.think=()=>({held:{},tap:{}})});
    await until(()=>game.duel.phase==='fight');
  };
  // Stand the men in reach on a fresh round clock. The move itself comes from real input.
  const ready=(o={})=>page.evaluate(o=>{
    const d=game.duel;d.f.forEach((f,i)=>{Object.assign(f,{x:i?77:-77,y:0,vx:0,vy:0,stun:0,lockout:0,move:null,buffer:null,toss:0,hp:o.hp?.[i]??100})});
    if(o.score)d.score=o.score;d.timer=55;
  },o);
  const perform=async(k,by=0)=>{
    if(touch){await page.tap('[data-player="'+by+'"][data-move="moves"]');await page.tap('#moves'+by+' [data-pick="'+k+'"]');return}
    const d=dirs[grid.indexOf(k)].map(x=>by?arrows[x]:x),key=by?'p':'e';
    await page.keyboard.down(key);for(const x of d)await page.keyboard.down(x);await wait(40);
    await page.keyboard.up(key);for(const x of d)await page.keyboard.up(x);
  };
  const reel=()=>until(()=>game.replay);
  const over=()=>until(()=>!game.replay);
  // Subtitle on screen, inside the picture, clear of Skip and of the touch pads.
  const subtitle=async(id,label)=>{
    await until(()=>!document.getElementById('line').hidden);
    assert.equal(await page.locator('#line span').textContent(),text[id],label);
    const [a,v,...others]=await page.evaluate(()=>{
      const box=e=>{const b=e.getBoundingClientRect();return {l:b.left,t:b.top,r:b.right,b:b.bottom}};
      return [box(document.getElementById('line')),{l:0,t:0,r:innerWidth,b:innerHeight},...[...document.querySelectorAll('.reel .cut,.reel .credit,body:not(.reel) #pads:not([hidden]),.stack button')].map(box).filter(b=>b.r>b.l&&b.b>b.t)];
    });
    assert(a.l>=0&&a.t>=0&&a.r<=v.r&&a.b<=v.b,label+' subtitle off screen');
    for(const b of others)assert(a.r<=b.l||a.l>=b.r||a.b<=b.t||a.t>=b.b,label+' subtitle covers a control '+JSON.stringify([a,b]));
  };
  const alone=async()=>{ // No two voices at once, ever.
    const lines=(await log()).filter(x=>x.id!=='replay').map(x=>[x.at,x.over||1e9,x.id]).sort((a,b)=>a[0]-b[0]);
    for(let i=1;i<lines.length;i++)assert(lines[i][0]>=lines[i-1][1]-.03,'Overlap '+lines[i-1]+' '+lines[i]);
  };
  return {page,click,pad,until,log,clear,shot,begin,ready,perform,reel,over,subtitle,alone,close:()=>page.close()};
}
const worst={skip:0,intro:0};
const jobs={
  async intro(){
    const t=await open(),{page,until,log}=t;
    await t.click('music');await t.click('solo');await t.click('start');
    for(const id of ['intro-1','intro-2','intro-3']){
      await until(id=>log.at(-1)?.id===id&&ctx.currentTime>log.at(-1).at+1,id,12000);
      assert((await page.locator('#caption').textContent()).includes(text[id]),id);
      assert(await page.locator('#line').isHidden());
      // Within a second, because the lines have pauses in them.
      await until(()=>loud()>1e-3,null,1000);
      await t.shot(id);
    }
    await until(()=>document.body.dataset.view==='play',null,12000);
    const played=await log();assert.deepEqual(played.map(x=>x.id),['intro-1','intro-2','intro-3']);
    assert(played.every(x=>x.cut===false&&x.over),'An intro line was cut off');await t.alone();
    console.log('Intro: three lines heard in full, in order');await t.close();
  },
  async skipintro(){
    for(const how of ['key','pad','touch']){
      const t=await open(how==='touch'?tall:wide,how==='touch'),{page,until,log}=t;
      await t.click('music');if(how==='pad')await t.pad();await t.click('solo');await t.click('start');
      await until(()=>log.at(-1)?.id==='intro-1'&&ctx.currentTime>log.at(-1).at+.8);
      if(how==='touch')await t.shot('intro-portrait');
      // Both times are on the audio clock: the input reaching the page, and the voice reaching silence.
      await page.evaluate(()=>{for(const e of ['keydown','pointerup'])addEventListener(e,()=>window.pressed??=ctx.currentTime,true)});
      if(how==='pad')await page.evaluate(()=>{const b=controllers[0].buttons[0];Object.defineProperty(b,'pressed',{get(){window.pressed??=ctx.currentTime;return true}})});
      const press=()=>page.evaluate(()=>pressed);
      if(how==='key')await page.keyboard.press('Enter');else if(how==='touch')await page.tap('[data-id=skip]');
      await until(()=>document.body.dataset.view==='play');await until(()=>log[0].over);
      const [x]=await log();assert(x.cut);worst.intro=Math.max(worst.intro,x.cut-await press());
      await wait(1500);assert.equal((await log()).length,1,'A later intro line started');await t.close();
    }
    console.log('Intro skip on keyboard, gamepad and touch: voice gone at most',Math.round(worst.intro*1000),'ms after the press');
  },
  ...Object.fromEntries([[wide,false,false],[tall,true,false],[flat,true,true],[tall,false,true]].map(([shape,touch,solo],part)=>['moves'+(part+1),async()=>{
    let n=0;
    {
      const t=await open(shape,touch),{page,log}=t;
      await t.click('music');await t.begin(solo);
      for(const [i,k] of grid.entries())for(const by of solo?[0]:[0,1]){
        // Every line once by each defender, over four layouts. Solo has only one human attacker.
        if(!solo&&(i+by)%2!==(touch?1:0))continue;
        if(solo&&i%2!==(touch?0:1))continue;
        await page.evaluate(()=>{game.start();if(game.ai)game.ai.think=()=>({held:{},tap:{}})});
        await t.until(()=>game.duel.phase==='fight');await t.ready();await t.clear();
        const how=['key','pad','touch'][(n+++part)%3],label=[k,'P'+(by+1),shape.join('x'),how].join(' ');
        if(how==='pad')await t.pad();
        await t.perform(k,by);await t.reel();
        const id=k+'-'+roster[await page.evaluate(by=>game.duel.f[1-by].id,by)].name.toLowerCase();
        await t.subtitle(id,label);await wait(500);
        const now=await log();
        assert.deepEqual(now.map(x=>x.id).sort(),['replay',id].sort(),label);
        await t.until(()=>loud()>1e-3,null,1000);
        await t.shot(['sub',shape[0]>shape[1]?'landscape':'portrait',k,'p'+(by+1)].join('-'));
        // The fight itself is held still here, so that its own splashes do not count as leftovers.
        const silent=page.evaluate(()=>new Promise(r=>{
          const go=()=>{for(const e of ['keydown','pointerdown'])removeEventListener(e,go,true);clearInterval(poll);game.duel.step=()=>{};r(hushed())};
          for(const e of ['keydown','pointerdown'])addEventListener(e,go,true);
          const poll=setInterval(()=>{if(controllers[0]?.buttons[0].pressed)go()},4);
        }));
        await wait(20);
        if(how==='key')await page.keyboard.press(i%2?'Enter':'Space');else if(how==='pad')await t.pad(0);else await page.tap('.cut');
        const ms=await silent;assert(ms<=130,label+' took '+ms+' ms to fall silent');worst.skip=Math.max(worst.skip,ms);
        if(how==='pad')await t.pad();
        assert(await page.locator('#line').isHidden());assert((await log()).every(x=>x.over||x.cut));
        assert.equal((await log()).length,2,label+' started something late');await t.over();
      }
      await t.alone();await t.close();
    }
    console.log(shape.join('x'),solo?'solo':'local',n,'replays: the right line and subtitle, skipped on keyboard, gamepad and touch. Whole output silent at most',Math.round(worst.skip),'ms after the press');
  }])),
  async full(){ // Watched to the end: no line is cut, for every move and both men, finishers included.
    const t=await open(tall),{page,log}=t;await t.begin(false);
    const all=await page.evaluate(()=>{const {voices:v}=game;return Object.keys(v.list).filter(id=>/-(kuroda|takeda)$/.test(id)).map(id=>[id,v.length(id)])});
    console.log('Longest line',Math.max(...all.map(x=>x[1])).toFixed(2)+'s');
    for(const [k,by,hp] of [['noogie',1],['hair',0],['wet',1],['belly',0,[100,5]]]){
      await page.evaluate(()=>game.start());await t.until(()=>game.duel.phase==='fight');await t.ready({hp});await t.clear();
      await t.perform(k,by);await t.reel();
      const {length,contactAt,at}=await page.evaluate(()=>({length:game.replay.length,contactAt:game.replay.contactAt,at:ctx.currentTime-game.replay.at}));
      await t.over();const end=await page.evaluate(()=>ctx.currentTime);await wait(350);
      const lines=await log(),voice=lines.find(x=>x.id!=='replay'),cue=lines.find(x=>x.id==='replay');
      assert.equal(voice.cut,false,k+' line cut off');assert(voice.over<=end+.02,k+' line outlived its replay');
      const blow=cue.at+4.69-cue.offset-at;assert(Math.abs(blow-contactAt)<.09,k+' cue is off by '+(blow-contactAt));
      assert(length<=4.01);console.log(k,'replay',length.toFixed(2)+'s, contact',contactAt.toFixed(2)+'s, cue blow',blow.toFixed(2)+'s');
    }
    await t.alone();await t.close();
  },
  async mutes(){
    const t=await open(),{page,log}=t;await t.begin(false);
    for(const [music,effects] of [[true,true],[false,true],[true,false],[false,false]]){
      await page.evaluate(([m,e])=>{const s=game.sound;if(s.music!==m)s.toggle('music');if(s.effects!==e)s.toggle('effects');game.start()},[music,effects]);
      await t.until(()=>game.duel.phase==='fight');await t.ready();await t.clear();
      await t.perform('burn');await t.reel();await t.subtitle('burn-takeda','muted');await wait(900);
      const ids=(await log()).map(x=>x.id).sort(),s=await page.evaluate(()=>({score:game.sound.cueScore.gain.value,hit:game.sound.cueHit.gain.value,loud:loud(),saved:[localStorage['blackCord.music'],localStorage['blackCord.effects']]}));
      assert.deepEqual(ids,[...(effects?['burn-takeda']:[]),...(music||effects?['replay']:[])],'music '+music+' effects '+effects);
      if(process.env.SHOW)console.log({music,effects},s);
      // A gate only reports its value while something plays through it.
      if(ids.includes('replay'))assert(Math.abs(s.score-music)<.01&&Math.abs(s.hit-effects)<.01,'Cue gates '+JSON.stringify(s));
      if(!music&&!effects)assert(s.loud<1e-5,'Sound with both controls off');
      assert.deepEqual(s.saved.map(v=>v!=='off'),[music,effects]);
      await page.keyboard.press('Space');await t.over();
    }
    // Saved for next time, and nothing is heard from the first line on.
    await page.reload();await page.waitForSelector('[data-id=solo]');
    assert.equal(await page.locator('[data-id=music]').textContent(),'MUSIC OFF');assert.equal(await page.locator('[data-id=effects]').textContent(),'VOICE & EFFECTS OFF');
    await t.click('effects');await t.click('effects');await t.click('solo');await t.click('start');await wait(4200);
    assert.equal((await log()).length,0);assert((await page.locator('#caption').textContent()).includes(text['intro-1']));
    console.log('Both mute controls, saved preferences and cue routing passed');await t.close();
  },
  async stale(){ // A slow decoder must never start a sound after its moment has gone.
    const t=await open(),{page,log}=t;await t.click('music');await t.begin(false);
    const slow=async()=>{await page.evaluate(()=>{game.start()});await t.until(()=>game.duel.phase==='fight');await t.ready();await page.evaluate(()=>{game.voices.ready.clear();lag=1500});await t.clear();await t.perform('dead');await t.reel()};
    await slow();await wait(200);await page.keyboard.press('Space');await t.over();await wait(1900);assert.deepEqual(await log(),[],'After a skip');
    await slow();await page.keyboard.press('Escape');await wait(1900);assert.deepEqual(await log(),[],'During a pause');
    await t.click('title');await wait(500);assert.deepEqual(await log(),[],'After leaving');
    await t.begin(false);await slow();await wait(200);await page.keyboard.press('Escape');await t.click('restart');await wait(1900);
    assert.deepEqual((await log()).map(x=>x.id),[],'After a restart');
    await page.evaluate(()=>{lag=0});console.log('Late decodes after skip, pause, menu and restart stay silent');await t.close();
  },
  async pause(){
    const t=await open(),{page,log}=t;await t.click('music');await t.begin(false);
    await t.ready();await t.clear();await t.perform('noogie',1);await t.reel();await wait(1300);
    await page.keyboard.press('Escape');await wait(120);
    let a=await log();assert(a.length===2&&a.every(x=>x.over),'Still sounding in the pause');assert(await page.locator('#line').isHidden());
    await wait(900);assert(await page.evaluate(()=>loud())<2e-4);assert.equal((await log()).length,2);
    await t.click('resume');await wait(200);a=await log();assert.equal(a.length,4);
    const [one,two]=a.filter(x=>x.id!=='replay'),heard=one.offset+one.over-one.at;
    assert(Math.abs(two.offset-heard)<.12,'Resumed at '+two.offset+' after '+heard);
    assert(await page.locator('#line').isVisible());await t.over();assert.equal((await log()).filter(x=>x.id!=='replay')[1].cut,false);
    for(const way of ['restart','title']){
      await page.evaluate(()=>game.start());await t.until(()=>game.duel.phase==='fight');await t.ready();await t.perform('hair',0);await t.reel();await wait(700);
      await page.keyboard.press('Escape');await t.clear();await t.click(way);await wait(1200);
      assert.deepEqual(await log(),[],way);assert(await page.locator('#line').isHidden());
    }
    console.log('Pause, resume from the same word, restart and menu passed');await t.close();
  },
  async fight(){ // Combat lines, the victory line, and what stays in memory.
    const t=await open(tall,true),{page,log}=t;await t.click('music');await t.begin(false);
    const place=()=>page.evaluate(()=>game.duel.f.forEach((f,i)=>{Object.assign(f,{x:i?220:-220,vx:0,stun:0,move:null,hp:100})}));
    const charge=async who=>{await place();await page.keyboard.down(who?'o':'y');await wait(1000);await page.keyboard.up(who?'o':'y');await wait(500)};
    await t.clear();await place();await page.keyboard.down('y');await t.until(()=>log.length);
    const id=(await log())[0].id;assert.equal(id,roster[await page.evaluate(()=>game.duel.f[0].id)].name.toLowerCase()+'-attack');
    await t.subtitle(id,'combat');await t.shot('combat-portrait');await page.keyboard.up('y');await wait(700);
    await charge(1);await charge(0);assert.equal((await log()).length,1,'Cooldown');
    await page.evaluate(()=>{for(let i=0;i<2;i++)game.duel.f[i].hp=100});
    // The match point: the replay's line, then the winner's, which carries into the result.
    await page.evaluate(()=>game.start());await t.until(()=>game.duel.phase==='fight');await t.ready({hp:[100,4],score:[1,0]});await t.clear();
    await t.perform('horse');await t.reel();await t.until(()=>/victory/.test(log.at(-1)?.id));
    const win=(await log()).at(-1).id;assert.equal(win,roster[await page.evaluate(()=>game.duel.f[0].id)].name.toLowerCase()+'-victory');
    await t.until(()=>document.body.dataset.view==='result');await t.subtitle(win,'victory');await t.shot('victory-portrait');
    await t.until(()=>log.at(-1).over);assert.equal((await log()).at(-1).cut,false,'Victory line cut off');
    // Leaving the result at once stops it.
    await t.click('rematch');await t.until(()=>game.duel.phase==='fight');await t.ready({hp:[100,4],score:[1,0]});await t.clear();
    await t.perform('belly');await t.reel();await page.tap('.cut');await t.until(()=>document.body.dataset.view==='result');
    await t.click('title');await wait(80);assert((await log()).every(x=>x.over),'Victory line in the menu');
    await t.alone();
    const memory=await page.evaluate(()=>[...game.voices.ready.values()].reduce((s,e)=>s+e.size,0)/1e6);
    assert(memory<=6);console.log('Combat, cooldown and victory lines passed. Decoded audio kept:',memory.toFixed(1),'MB');await t.close();
  }
};
try{
  // Independent pages of the one browser, a few at a time so that the sound keeps up.
  const queue=Object.entries(jobs).filter(([name])=>!only||only.split(',').includes(name));
  await Promise.all(Array.from({length:5},async()=>{
    for(let next;next=queue.shift();){
      try{await next[1]()}catch(e){errors.push(next[0]+': '+e.message);console.error(next[0],e.stack.split('\n').slice(0,4).join('\n'))}
    }
  }));
  console.log('Errors',errors.length);assert.deepEqual(errors,[]);
}finally{await browser.close()}
