// The two weapons in the built game: they come up on their own, jump into the hand, turn Strike into their
// own blow and have their replays. Keyboard, simulated gamepad and touch, wide and tall, solo and local.
import {session} from './testing.mjs';
import {weapons} from './techniques.js';
import assert from 'node:assert/strict';
const wide=[1280,720],tall=[412,915],flat=[915,412];
const state=page=>page.evaluate(()=>{
  const {duel:d,replay:r}=game;
  return {reel:r&&{name:r.name,by:r.take.f.side,line:r.line,at:r.at,contactAt:r.contactAt,length:r.length,finish:r.finish},phase:d.phase,items:d.items.map(({kind,side,x,t})=>({kind,side,x,t})),stars:d.stars.length,
    f:d.f.map(({x,hp,weapon,uses,move,charge,guarding})=>({x,hp,weapon,uses,move:move?.name||'',charge,guarding}))};
});
const start=async(t,solo,touch)=>{
  await t.click(solo?'solo':'local',touch);await t.click('start',touch);await t.click('skip',touch);
  if(solo)await t.page.evaluate(()=>{game.ai.think=()=>({held:{},tap:{}})});
};
// Puts the men where a picture needs them. Every blow still comes from a real key, button or finger.
const place=(page,gap,o={})=>page.evaluate(([gap,o])=>{
  const d=game.duel;d.f.forEach((f,i)=>{f.x=(i?.5:-.5)*gap;f.vx=0;f.stun=f.lockout=f.numb=0;f.move=f.buffer=null;if(o.hp?.[i]!=null)f.hp=o.hp[i]});
},[gap,o]);
const until=async(t,ok,limit=400,step=2)=>{for(let n=0;n<limit;n+=step){const s=await state(t.page);if(ok(s))return s;await t.skim(step)}throw Error('Never happened: '+ok)};
const press={key:(t,by)=>t.key(by?'j':'f'),pad:(t,by)=>t.button(by,0),touch:(t,by)=>t.mouse('[data-player="'+by+'"][data-move="strike"]',true)};
const jobs=[];
for(const [device,size,solo,by] of [['key',wide,true,0],['touch',tall,true,0],['touch',flat,false,1],['pad',wide,false,1],['key',tall,false,1]])jobs.push(async t=>{
  const {page,skim,step,shot}=t,touch=device==='touch',name=[device,size[0]>size[1]?'landscape':'portrait',solo?'solo':'local'].join('-');
  await t.size(...size,touch);if(device==='pad'){await t.pad(0);await t.pad(1)}
  await start(t,solo,touch);
  assert.equal((await state(page)).items.length,0);
  // Nobody touches anything: a weapon still arrives and ends up in the man's hand.
  let s=await until(t,s=>s.items.some(i=>i.side===by));
  assert.equal(s.items.find(i=>i.side===by).kind,'beef');
  if(solo)assert(!s.items.some(i=>i.side),'The solo opponent waits for his');else assert.equal(s.items.length,2,'Local Versus gives both men one');
  await skim(40);await shot(name+'-beef-rises');
  s=await until(t,s=>s.f[by].weapon);assert.equal(s.f[by].weapon,'beef');assert.equal(s.f[by].uses,weapons.beef.uses);
  await step(6);await shot(name+'-beef-held');
  assert.match(await page.locator('.side'+by+' .arm').innerText(),/wagyu beef/i);
  if(touch)assert.match(await page.locator('[data-player="'+by+'"][data-move="strike"]').innerText(),/clobber x2/i);
  else assert.match(await page.locator('.hint.side'+by+' [data-act="strike"]').innerText(),/clobber/i);
  // The swing.
  await place(page,262);await skim(1);
  await press[device](t,by);s=await state(page);assert.equal(s.f[by].move,'beef');
  await until(t,s=>s.f[1-by].hp<100,60,1);await step(1);await shot(name+'-beef-contact');await step(3);await shot(name+'-beef-follow');
  s=await until(t,s=>s.reel,60,1);assert.equal(s.reel.name,'beef');assert.equal(s.reel.by,by);assert.match(s.reel.line,/-hit$/);
  assert.equal(await page.locator('.credit b').textContent(),weapons.beef.label);
  await skim(Math.round((s.reel.contactAt-.12)*60));await step(1);await shot(name+'-beef-replay-swing');await step(11);await shot(name+'-beef-replay-contact');
  await until(t,s=>!s.reel);
  // The second and last swing, then the next weapon.
  await place(page,262);await skim(8);await press[device](t,by);await until(t,s=>!s.f[by].weapon,60,1);
  assert.equal((await state(page)).reel,null);
  await until(t,s=>s.items.some(i=>i.side===by&&i.kind==='star'),500);await skim(36);await shot(name+'-star-rises');
  s=await until(t,s=>s.f[by].weapon);assert.equal(s.f[by].weapon,'star');assert.equal(s.f[by].uses,6);
  await place(page,430,{hp:[100,100]});await step(3);await shot(name+'-star-held');
  await press[device](t,by);await until(t,s=>s.stars,40,1);await step(5);await shot(name+'-star-flight');
  await until(t,s=>s.f[1-by].hp<100,60,1);await step(3);await shot(name+'-star-hit');
  s=await state(page);assert.equal(s.f[by].uses,5);assert.equal(s.reel,null,'One star is no replay');
  // The star that ends a round always has one.
  await place(page,360,{hp:by?[4,100]:[100,4]});await skim(20);await press[device](t,by);
  s=await until(t,s=>s.reel,90,1);assert.equal(s.reel.name,'star');assert(s.reel.finish);
  await skim(Math.round((s.reel.contactAt-.3)*60));await step(1);await shot(name+'-star-replay-flight');await step(20);await shot(name+'-star-replay-contact');
  await step(36);await shot(name+'-star-replay-end');
  await until(t,s=>!s.reel);console.log(name,'passed');
});
jobs.push(async t=>{ // Settings saved by an older version: only the two sound switches exist. Everyone gets the new Normal.
  const {page,click,go,step,skim,key}=t;
  await page.evaluate(()=>{localStorage.setItem('blackCord.music','off');localStorage.setItem('blackCord.effects','on')});
  await go();assert.match(await page.locator('[data-id=music]').innerText(),/OFF/);
  await click('solo');assert.match(await page.locator('[data-id=level]').innerText(),/Normal/i);
  await t.shot('setup');await click('start');await click('skip');
  const rules=await page.evaluate(()=>game.duel.rules);
  assert(rules.dealt[0]>1&&rules.dealt[1]<1&&rules.first[0]<rules.first[1]&&rules.assist[0]);
  await page.evaluate(()=>{game.ai.think=()=>({held:{},tap:{}})});await skim(100);
  // Both halves of the keyboard move the one man, and Moves stops the fight without doing anything by itself.
  for(const [k,move] of [['Space','jab'],['j','jab'],['f','jab']]){await skim(50);await page.evaluate(()=>{const [a,b]=game.duel.f;a.weapon='';a.x=-300;b.x=300});await key(k);assert.equal((await state(page)).f[0].move,move,k)}
  for(const k of ['e','p']){await skim(50);await key(k);assert(await page.locator('#picker0').isVisible(),k);assert.equal((await state(page)).f[0].move,'');await key('Escape');assert(!await page.locator('#picker0').isVisible())}
  assert.equal(await page.evaluate(()=>game.screen),'play');
  // Holding Strike charges it, and it lets go by itself. Hammering Strike never skips a replay.
  await page.evaluate(()=>{const d=game.duel;d.items=[];d.f[0].drop=99;d.f[0].weapon=''});
  await place(page,250);await t.down('f');await until(t,s=>s.f[0].charge>.3,80,1);await until(t,s=>s.f[0].move==='skill',120,1);await t.up('f');await skim(70);
  await place(page,170);await key('g');await until(t,s=>s.reel,120,1);
  for(let i=0;i<5;i++){await key('Space');await key('f');await step(3)}
  assert((await state(page)).reel,'Strike cut the replay');await key('Enter');await until(t,s=>!s.reel,20,1);
  await key('Escape');await click('help');await t.shot('controls');await t.size(...tall,true);await t.shot('controls-portrait');await t.size(...flat,true);await t.shot('controls-landscape-phone');
  console.log('Saved settings, simple keys, charge, skip and controls page passed');
});
await session('weapons',...jobs);
