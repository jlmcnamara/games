// Replays in the built game: all nine moves on keyboard, gamepad and touch, both orientations, solo and
// local, from either side, then the awkward moments. Run one part with "node replays.mjs moves|flow".
import {session} from './testing.mjs';
import {grid,techniques} from './techniques.js';
import {roster} from './combat.js';
import assert from 'node:assert/strict';
const part=process.argv[2]||'all';
const wide=[1280,720],tall=[412,915],flat=[915,412];
const dirs=[['up','left'],['up'],['up','right'],['left'],[],['right'],['down','left'],['down'],['down','right']];
const keysFor=[{open:'e',up:'w',left:'a',down:'s',right:'d'},{open:'p',up:'ArrowUp',left:'ArrowLeft',down:'ArrowDown',right:'ArrowRight'}];
const padFor={up:12,down:13,left:14,right:15};
function tools(t){
  const {page,skim,step,click,down,up,mouse,pad}=t;
  const state=()=>page.evaluate(()=>{
    const {duel:d,replay:r,screen}=game;
    return {screen,reel:r&&{name:r.name,by:r.take.f.id,side:r.take.f.side,dir:r.take.f.dir,at:r.at,length:r.length,finish:r.finish,index:r.index},
      phase:d.phase,timer:d.timer,elapsed:d.elapsed,round:d.round,score:[...d.score],
      f:d.f.map(({id,side,x,dir,hp,stun,vx,dodge,charge,guarding,move,buffer})=>({id,side,x,dir,hp,stun,vx,dodge,charge,guarding,move:move?.name||null,buffer:buffer?.key||null})),
      css:document.body.classList.contains('reel'),fx:game.render.fx.length,live:!!game.render.live};
  });
  // Stand the men within reach. The move itself always comes from real input.
  const place=(o={})=>page.evaluate(o=>{
    const d=game.duel,at=o.at||0;
    d.f.forEach((f,i)=>{f.x=at+(i?77:-77);f.vx=0;f.stun=f.lockout=0;f.move=f.buffer=null;f.guarding=false;if(o.hp?.[i]!=null)f.hp=o.hp[i]});
    if(o.swap){d.f[0].x=at+77;d.f[1].x=at-77}
    if(o.timer!=null)d.timer=o.timer;
  },o);
  const quiet=()=>page.evaluate(()=>{if(game.ai)game.ai.think=()=>({held:{},tap:{}})});
  const start=async(solo,touch=false)=>{
    await click(solo?'solo':'local',touch);await click('start',touch);await click('skip',touch);
    if(solo)await quiet();
    await skim(100);assert.equal((await state()).phase,'fight');
  };
  const perform=async(k,by,device)=>{
    const d=dirs[grid.indexOf(k)];
    if(device==='key'){
      const map=keysFor[by];await down(map.open);for(const x of d)await down(map[x]);await step(1);
      await up(map.open);for(const x of d)await up(map[x]);
    }else if(device==='pad'){await pad(by,5,...d.map(x=>padFor[x]));await pad(by)}
    else{await mouse('[data-player="'+by+'"][data-move="moves"]',true);await mouse('#moves'+by+' [data-pick="'+k+'"]',true)}
  };
  const untilReel=async(limit=130)=>{for(let n=0;n<limit;n++){const s=await state();if(s.reel)return s;await skim(1)}return null};
  const untilLive=async(limit=260)=>{let n=0;for(;n<limit;n++){if(!(await state()).reel)return n;await skim(1)}throw Error('Replay never ended')};
  return {state,place,start,perform,untilReel,untilLive,quiet};
}
const jobs=[];
// Nine moves, each on every input device. Side, orientation and mode rotate so that every
// device meets both orientations, both modes and both sides.
if(part!=='flow')for(const [di,device] of ['key','pad','touch'].entries())for(const portrait of [false,true])jobs.push(async t=>{
  const {page,step,skim,size,shot,down,up,pad,key,click,mouse}=t,h=tools(t),touch=device==='touch';
  let solo=null;
  if(device==='pad'){await pad(0);await pad(1)}
  await size(...(portrait?tall:touch?flat:wide),touch);
  for(const [i,k] of grid.entries()){
    const wantSolo=(i+di+portrait)%2===0,by=wantSolo?0:(i+portrait)%4<2?1:0,swap=i%3===2;
    if(solo!==wantSolo){
      if(solo!==null){await key('Escape');await click('title')}
      await h.start(wantSolo,touch);solo=wantSolo;
    }else{await key('Escape');await click('restart');if(solo)await h.quiet();await skim(100)}
    await h.place({swap});await step(2);
    const label=[device,portrait?'portrait':'landscape',solo?'solo':'local','P'+(by+1),k].join(' ');
    await h.perform(k,by,device);
    const a=await h.untilReel();assert(a,'No replay: '+label);
    // The right move, man and direction.
    assert.equal(a.reel.name,k,label);assert.equal(a.reel.side,by,label);assert.equal(a.reel.finish,false);
    assert.equal(a.reel.dir,Math.sign(a.f[1-by].x-a.f[by].x),label);
    assert.equal(await page.locator('.credit b').textContent(),techniques[k].label);
    assert.equal(await page.locator('.credit span').textContent(),roster[a.f[by].id].name);
    assert(a.f[1-by].hp<100&&a.f[by].hp===100,label);assert(a.reel.length>=2&&a.reel.length<=4.01,label);
    const chip=await page.locator('.cut kbd').count()?await page.locator('.cut kbd').textContent():'';
    assert.equal(chip,{key:'Space',pad:'A',touch:''}[device],label);
    const box=await page.locator('.cut').boundingBox();assert(box.height>=44&&box.width>=88,label+' skip target');
    // Nothing in the fight moves while the reel runs.
    await skim(22);
    let b=await h.state();assert(b.reel&&b.reel.at>a.reel.at,label);
    assert.deepEqual([b.timer,b.elapsed,b.f],[a.timer,a.elapsed,a.f],label);
    if(i%3===(di+portrait)%3){
      // Every third one runs to the end on its own. The full set of lengths is covered by unit tests.
      const frames=22+await h.untilLive();assert(Math.abs(frames/60-a.reel.length)<.1,label+' '+frames);
    }else{
      if(!touch&&i%2)await shot([device,portrait?'portrait':'landscape',k].join('-'));
      // Press Skip together with an attack, and keep Skip held through the cut back to the fight.
      if(device==='key'){await down(i%2?'Enter':'Space');await down('f');await step(1);await up('f')}
      else if(device==='pad')await pad(by,0,2);
      else await mouse('.cut',true);
      const n=await h.untilLive();assert(n<=14,label+' skip took '+n);
      for(let j=0;j<5;j++){
        await skim(4);b=await h.state();
        assert(!b.f[0].move&&!b.f[0].buffer&&!b.f[0].dodge&&!b.f[1].move&&!b.f[1].dodge,label+' input leaked');
      }
      if(device==='key')await up(i%2?'Enter':'Space');else if(device==='pad')await pad(by);
    }
    const c=await h.state();
    assert(!c.css&&!c.live&&c.screen==='play',label);
    assert.deepEqual(c.f.map(f=>f.hp),a.f.map(f=>f.hp),label+' damage changed');
    await skim(30);assert((await h.state()).timer<a.timer,label+' clock did not resume');
    // The controls are live again.
    await page.evaluate(()=>game.duel.f.forEach(f=>{f.stun=f.lockout=0;f.move=null;f.x=f.side?300:-300}));
    if(device==='key')await down(by?'j':'f');else if(device==='pad')await pad(by,2);else await mouse('[data-player="'+by+'"][data-move="light"]',true);
    await step(1);assert.equal((await h.state()).f[by].move,'jab',label+' control lost');
    if(device==='key')await up(by?'j':'f');else if(device==='pad')await pad(by);
  }
  console.log(device,portrait?'portrait':'landscape','nine replays passed');
});
if(part!=='moves')jobs.push(
  async t=>{ // Pause, blur, rotation, restart and leaving, all during a replay.
    const {page,skim,step,size,key,click,shot,button}=t,h=tools(t);
    await h.start(false);await h.place();await step(1);await h.perform('noogie',0,'key');
    const a=await h.untilReel();await skim(40);
    await key('Escape');let s=await h.state();assert.equal(s.screen,'pause');const at=s.reel.at;
    await skim(60);s=await h.state();assert.equal(s.reel.at,at);assert.equal(s.timer,a.timer);await shot('paused');
    await click('help');await click('back');await click('resume');await skim(3);
    s=await h.state();assert(s.css&&s.reel.at>at&&s.reel.at<at+.1);
    await page.evaluate(()=>window.dispatchEvent(new Event('blur')));assert.equal((await h.state()).screen,'pause');
    await size(...tall);await click('resume');await skim(20);await shot('rotated');
    await size(...flat);await skim(4);await size(...wide);
    await h.untilLive();s=await h.state();assert.deepEqual(s.f.map(f=>f.hp),a.f.map(f=>f.hp));await skim(40);assert((await h.state()).timer<a.timer);
    // Restart drops the replay and starts a clean duel.
    await key('Escape');await click('restart');await skim(100);await h.place();await h.perform('belly',1,'key');
    assert.equal((await h.untilReel()).reel.name,'belly');await skim(30);await key('Escape');await click('restart');await skim(2);
    s=await h.state();assert(!s.reel&&!s.css&&!s.live);assert.deepEqual(s.f.map(f=>f.hp),[100,100]);assert.equal(s.round,1);assert.equal(s.phase,'ready');
    await skim(100);await h.place();await h.perform('flick',0,'key');assert(await h.untilReel(),'First move after a restart');
    // Leaving for the menu from a paused replay.
    await button(0,9);await click('title');await skim(3);
    assert.equal(await page.evaluate(()=>document.body.dataset.view+game.replay+document.body.classList.contains('reel')),'titlenullfalse');
    await h.start(true);await h.place();await h.perform('dead',0,'key');assert(await h.untilReel(),'New duel after leaving');
    // Losing a controller pauses, and Start resumes the same reel.
    await button(0,9);assert.equal((await h.state()).screen,'pause');await button(0,9);s=await h.state();assert(s.reel&&s.screen==='play');
    await page.evaluate(()=>controllers.length=0);await step(1);assert.equal((await h.state()).screen,'pause');
    console.log('Pause, blur, rotation, restart, menu and lost controller passed');
  },
  async t=>{ // Misses and blocks, the cooldown, and holding a guard across the cut.
    const {page,skim,step,down,up,key,click}=t,h=tools(t);
    await h.start(false);
    await h.place();await page.evaluate(()=>{game.duel.f[1].x=260});await h.perform('dead',0,'key');assert.equal(await h.untilReel(80),null,'A miss was replayed');
    for(const k of ['dead','horse','belly','flick']){
      await h.place();await down('l');await skim(22);await h.perform(k,0,'key');
      assert.equal(await h.untilReel(70),null,'A blocked '+k+' was replayed');await up('l');await skim(30);
    }
    await page.evaluate(()=>game.duel.f.forEach(f=>{f.hp=100;f.guard=100}));
    await h.place({timer:50});await down('l');await skim(4);await h.perform('hair',0,'key');
    const a=await h.untilReel();assert.equal(a?.reel.name,'hair','Grab through a guard');
    await skim(30);await key('Space');await h.untilLive();await skim(50);
    assert((await h.state()).f[1].guarding,'Held guard was dropped');await up('l');
    const land=async(k,by,timer)=>{await h.place({timer,hp:[100,100]});await skim(2);await h.perform(k,by,'key');const s=await h.untilReel(90);if(s){await key('Space');await h.untilLive()}await skim(20);return !!s};
    assert.equal(await land('dead',0,38),false,'Inside the cooldown');
    assert.equal(await land('hair',0,24),false,'Same move twice');
    assert.equal(await land('horse',1,24),true,'After the cooldown');
    assert.equal(await land('belly',0,3),false,'Third in a round');
    console.log('Miss, block, guard, cooldown and round limit passed');
  },
  async t=>{ // Touch: a finger that holds Block keeps holding it, other taps during a replay do nothing.
    const {page,skim,size,step}=t,h=tools(t);
    const cdp=await page.context().newCDPSession(page);
    const spot=async s=>{const b=await page.locator(s).boundingBox();return {x:b.x+b.width/2,y:b.y+b.height/2}};
    for(const shape of [tall,flat]){
      await size(...shape,true);
      if(shape===tall)await h.start(false,true);else{await t.key('Escape');await t.click('restart',true);await skim(100)}
      const block={...await spot('[data-player="1"][data-move="block"]'),id:1},light=await spot('[data-player="0"][data-move="light"]');
      const moves=await spot('[data-player="0"][data-move="moves"]');
      const fingers=(type,...touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
      const tap=async at=>{await fingers('touchStart',block,{...at,id:2});await fingers('touchEnd',{...at,id:2});await step(1)};
      await h.place();await fingers('touchStart',block);await skim(20);assert((await h.state()).f[1].guarding);
      await tap(moves);await tap(await spot('#moves0 [data-pick="noogie"]'));
      const a=await h.untilReel();assert.equal(a?.reel.name,'noogie');await skim(20);
      await tap(light);await tap(moves);assert((await h.state()).reel);
      await tap(await spot('.cut'));assert(await h.untilLive()<=14);
      for(let i=0;i<8;i++){const s=await h.state();assert(!s.f[0].move&&!s.f[0].buffer,'A tap leaked');assert(await page.locator('#moves0').isHidden());await skim(5)}
      assert((await h.state()).f[1].guarding,'Held Block was dropped');
      await fingers('touchEnd');await skim(6);assert(!(await h.state()).f[1].guarding,'Block stuck');
    }
    console.log('Held finger and stray taps passed');
  },
  async t=>{ // Finishers, round end and match end.
    const {page,skim,step,shot,key,click,size}=t,h=tools(t);
    await size(...(process.argv[3]==='tall'?tall:wide));
    await h.start(false);await h.place();await h.perform('noogie',0,'key');await h.untilReel();await key('Space');await h.untilLive();await skim(60);
    // Straight after another replay, well inside the cooldown and with the same move.
    await h.place({hp:[60,6]});await h.perform('noogie',0,'key');
    let a=await h.untilReel();assert(a?.reel.finish);assert.equal(a.phase,'over');assert.equal(a.f[1].hp,0);assert.deepEqual(a.score,[1,0]);assert(a.reel.length<=4.01);
    await skim(125);await step(1);await shot('finish-noogie');await skim(26);await step(1);await shot('finish-noogie-late');
    await h.untilLive();let s=await h.state();assert.equal(s.elapsed,a.elapsed);assert.deepEqual(s.score,[1,0]);
    await skim(30);assert.match(await page.locator('.banner').textContent(),/K\.O\./);await step(1);await shot('after-finish');
    await skim(200);s=await h.state();assert.equal(s.round,2);assert.deepEqual(s.f.map(f=>f.hp),[100,100]);assert.equal(s.reel,null);
    // The clock running out on the same blow, then the last round.
    await h.place({hp:[50,4]});await h.perform('wedgie',0,'key');a=await h.untilReel();assert(a.reel.finish);assert.deepEqual(a.score,[2,0]);
    await skim(110);await step(1);await shot('finish-wedgie');await key('Enter');await h.untilLive();
    await skim(20);assert.equal((await h.state()).screen,'play','Skip reached the menu');
    await skim(130);s=await h.state();assert.equal(s.screen,'result');assert.deepEqual(s.score,[2,0]);await shot('result');
    await click('rematch');await skim(100);await h.place({timer:.5,hp:[80,80]});await h.perform('belly',1,'key');
    a=await h.untilReel();assert.equal(a.reel.finish,false);await h.untilLive();await skim(60);
    s=await h.state();assert.equal(s.phase,'over');assert.deepEqual(s.score,[0,1]);
    // An ordinary knockout has no replay.
    await skim(200);await h.place({hp:[100,3]});await page.evaluate(()=>game.duel.f.forEach(f=>f.x*=1.4));await key('g');await skim(40);
    s=await h.state();assert.equal(s.f[1].hp,0);assert.equal(s.reel,null);
    console.log('Finishers, round end, result, rematch and plain knockout passed');
  }
);
await session('replays',...jobs);
