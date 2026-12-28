import assert from 'node:assert/strict';
import test from 'node:test';
import {Duel,WALL,pickup,stepIn} from './combat.js';
import {Rival,levels} from './ai.js';
import {techniques,grid,closeOrder,weapons,named} from './techniques.js';
import {Director,Reel,replayRules,replayFade} from './replay.js';
import {clipFrame} from './clips.js';
import {Barks,barkRules} from './voices.js';
import {voiceGap,voiceLead} from './replay.js';
const dt=1/120;
function play(player=0,gap=147){
  const events=[];
  const d=new Duel(player,(name,f,m)=>events.push({name,who:f?.side,move:m?.name}));
  const run=(n=1,a={},b={})=>{for(let i=0;i<n;i++)d.step(dt,[a,b].map(keys=>({held:keys,tap:i?{}:keys})))};
  run(170);d.f[0].x=-gap/2;d.f[1].x=gap/2;
  return {d,events,run,a:d.f[0],b:d.f[1]};
}
for(const [key,k] of Object.entries(techniques)){
  test(k.label+' connects for both fighters and either side',()=>{
    for(const id of [0,1])for(const side of [0,1]){
      const {d,run,events}=play(id),a=side?{}:{[key]:true},b=side?{[key]:true}:{};
      run(1,a,b);run(22);
      assert.equal(d.sequence?.m.name,key);assert.equal(d.sequence.f.side,side);
      while(d.sequence)run();
      const target=d.f[1-side];assert(target.hp<100);assert(target.stun>0);
      assert.equal(events.filter(e=>e.name==='contact').length,1);
      if(key==='wet')assert(target.dazed>.6);
      if(key==='hair'||key==='noogie')assert(target.ruffle>0);
      if(key==='wedgie')assert(target.y>0);
      if(key==='belly')assert(Math.abs(target.vx)>800);
      if(key==='dead'){
        run(60);run(1,side?{light:1}:{},side?{}:{light:1});
        assert.equal(target.move,null);assert(target.numb>0);
        run(360);run(1,side?{light:1}:{},side?{}:{light:1});assert.equal(target.move.name,'jab');
      }
      if(key==='horse'){
        run(51);run(38,side?{right:1}:{},side?{}:{left:1});
        assert(target.limp>0);assert(Math.abs(target.vx)<target.style.speed*.51);
      }
    }
    const {run,b}=play(1,319);run(1,{[key]:1});run(170);assert.equal(b.hp,100);
  });
}
test('AI can initiate every move at all levels',()=>{
  const random=Math.random;
  try{
    let seed=791;
    Math.random=()=>((seed=1664525*seed+1013904223>>>0)/2**32);
    for(let level=0;level<3;level++){
      const {d}=play(),seen=new Set();
      for(let i=0;i<500;i++){
        const tap=new Rival(level).think(d,.41).tap;
        for(const k of Object.keys(tap))if(techniques[k])seen.add(k);
      }
      assert.equal(seen.size,9);
    }
  }finally{Math.random=random}
});
test('flick interrupts a heavy and parry stops a jab',()=>{
  const {run,a,b}=play();run(79,{flick:1},{heavy:1});assert.equal(a.hp,100);assert(b.hp<100);
  const p=play();p.run(20,{light:1},{block:1});assert(p.a.stun>0);assert.equal(p.b.hp,100);
});
test('light, light, heavy chains, no damage while dodging, throw beats guard',()=>{
  const p=play();p.run(23,{light:true});p.run(30,{light:true});p.run(42,{heavy:true});
  assert.equal(p.a.combo,3);
  const d=play();d.run(15,{light:true},{dodge:true});assert.equal(d.b.hp,100);
  const g=play();g.run(30,{grab:true},{block:true});assert(g.b.toss>0);
});
test('charged attacks, jump, crouch, sweep, slope and wall',()=>{
  const p=play(0,236);p.run(99,{special:1});assert(p.a.ready);p.run(25);assert(p.b.hp<77);
  const d=play();d.run(18,{jump:1},{down:1});assert(d.a.y>0);assert(d.b.duck);
  const g=play();g.run(37,{down:1,heavy:1});assert(g.b.vy>0);
  const w=play();w.a.x=WALL-162;w.b.x=WALL-6;w.run(90,{heavy:1});
  assert(w.events.some(e=>e.name==='wall'));
});
test('draw resets round, timer and KO resolve first to two, then result',()=>{
  const {d,run}=play();d.timer=.001;run();assert.equal(d.winner,-1);run(450);
  d.f[1].hp=3;d.timer=.001;run();assert.equal(d.winner,0);run(450);
  d.f[1].x=-50;d.f[1].hp=5;run(405,{wedgie:true});
  assert.deepEqual(d.score,[2,0]);assert.equal(d.phase,'result');
});
// Replays. The director hears the same events as the page and is asked after every step.
function film(player=0,gap=147){
  const director=new Director(),reels=[];
  let d;d=new Duel(player,(name,f,m)=>director.event(name,f,m,d));
  const run=(n=1,a={},b={})=>{for(let i=0;i<n;i++){
    d.step(dt,[a,b].map(keys=>({held:keys,tap:i?{}:keys})));
    const reel=director.next(d);if(reel)reels.push(reel);
  }};
  const ready=(timer=d.timer)=>{d.timer=timer;d.f.forEach((f,i)=>{Object.assign(f,{x:(i?1:-1)*gap/2,y:0,vx:0,vy:0,stun:0,lockout:0,move:null,buffer:null,guard:100,guarding:false,parry:0,toss:0})})};
  run(170);ready();
  return {d,run,reels,ready};
}
const land=(p,side,key)=>{const n=p.reels.length;p.run(1,side?{}:{[key]:true},side?{[key]:true}:{});p.run(150);return p.reels.length>n};
test('a landed close move is replayed once, with the right move, man and direction',()=>{
  for(const key of grid)for(const id of [0,1])for(const side of [0,1])for(const swap of [false,true]){
    const p=film(id);if(swap)[p.d.f[0].x,p.d.f[1].x]=[p.d.f[1].x,p.d.f[0].x];
    const dir=Math.sign(p.d.f[1-side].x-p.d.f[side].x);
    assert(land(p,side,key));p.run(400);assert.equal(p.reels.length,1);
    const {take,name,finish}=p.reels[0];
    assert.equal(name,key);assert.equal(finish,false);
    assert.deepEqual([take.f.side,take.f.id,take.e.side,take.f.dir],[side,side?1-id:id,1-side,dir]);
    assert.equal(take.e.hp,100,'The picture starts before the damage');
  }
});
test('misses, blocks, parries, dodges and ordinary blows are not replayed',()=>{
  for(const key of grid){const p=film();p.d.f[1].x=300;assert(!land(p,0,key))}
  for(const key of grid.filter(k=>!techniques[k].grab)){
    for(const wait of [30,0]){const p=film();p.run(wait,{},{block:true});p.run(1,{[key]:true},{block:true});p.run(90,{},{block:true});assert.equal(p.reels.length,0,key)}
  }
  const dodge=film();dodge.run(12,{dead:true},{dodge:true});dodge.run(80);assert.equal(dodge.reels.length,0);
  for(const key of ['light','heavy','grab']){const p=film();p.run(1,{[key]:true});p.run(120);assert(p.d.f[1].hp<100);assert.equal(p.reels.length,0)}
});
test('replay frequency: first of the round, one more after the gap, never the same move, always the finish',()=>{
  const p=film();
  assert(land(p,0,'dead'));p.ready(replayRules.gap+36);assert(!land(p,1,'horse'),'inside the gap');
  p.ready(30);assert(!land(p,0,'dead'),'same move');p.ready(30);assert(land(p,1,'horse'));
  p.ready(4);assert(!land(p,0,'belly'),'third');p.ready(3);p.d.f[1].hp=5;
  assert(land(p,0,'dead'),'finish');assert(p.reels.at(-1).finish);assert.equal(p.d.f[1].hp,0);
  p.run(400);assert.equal(p.d.round,2);p.ready();assert(land(p,0,'dead'),'new round');assert(!p.reels.at(-1).finish);
});
test('every reel is short, passes through contact once and can be skipped cleanly',()=>{
  const take=k=>({m:{name:k},f:{id:0,side:0,x:-70,dir:1},e:{id:1,side:1,x:70}});
  for(const k of grid)for(const finish of [false,true]){
    const r=new Reel(take(k),finish),cues=[];
    assert(r.length>=2&&r.length<=(finish?3.1:2.6),k+r.length);
    let last=-1,steps=0;
    while(!r.done){cues.push(...r.advance(1/60));steps++;assert(r.q.t>=last-1e-9,k+' runs backwards');last=r.shot.t?r.q.t:last;assert(r.q.t<techniques[k].duration)}
    assert.equal(cues.filter(c=>c==='contact').length,1,k);assert(Math.abs(steps/60-r.length)<.03);
    const s=new Reel(take(k),finish);s.advance(.7);const {index}=s;s.skip();s.skip();
    let n=0,sound=0;while(!s.done){sound+=s.advance(1/60).length;n++}
    assert(n/60<=replayFade+.02);assert.equal(sound,0);assert.equal(index<=s.index,true);
  }
});
test('generated clip frames meet the contact frame on time',()=>{
  for(const k of grid)for(const [count,contact] of [[1,1],[2,1],[8,5],[24,24],[12,3]]){
    const c={count,contact},{contact:hit,duration}=techniques[k];
    assert.equal(clipFrame(c,k,hit),contact-1);assert.equal(clipFrame(c,k,duration),count-1);
    if(contact>1)assert(clipFrame(c,k,hit-.02)<contact-1);
    let last=0;for(let t=0;t<=duration;t+=.01){const n=clipFrame(c,k,t);assert(n>=last&&n<count);last=n}
  }
});
test('a replay makes room for its line and stays within four seconds',()=>{
  for(const k of grid)for(const id of [0,1])for(const finish of [false,true])for(const spoken of [1.5,2.4,3.5]){
    const take={m:{name:k},f:{id:1-id,side:0,x:-70,dir:1},e:{id,side:1,x:70}},r=new Reel(take,finish,spoken);
    assert.equal(r.line,k+'-'+['kuroda','takeda'][id],'The defender speaks');
    assert(r.length<=4.001&&r.length>=voiceLead+spoken+voiceGap+replayFade-1e-9);assert(r.slack>0);
    // The cue is lined up with the moment the picture reaches contact.
    let at=0;while(!r.advance(1/240).includes('contact'))at=r.at;assert(Math.abs(at-r.contactAt)<.01,k);
  }
});
test('combat lines keep their distance and their limit',()=>{
  const b=new Barks(),f=side=>({side,hp:50,style:{name:side?'Takeda':'Kuroda'}}),heavy={damage:15};
  assert.equal(b.pick('hit',f(0),{damage:6}),'');assert.equal(b.pick('hit',{...f(0),hp:0},heavy),'');assert.equal(b.pick('step',f(0)),'');
  assert.equal(b.pick('charged',f(0)),'kuroda-attack');b.said(0);
  b.now=barkRules.gap-.1;assert.equal(b.pick('hit',f(1),heavy),'');
  b.now=barkRules.gap;assert.equal(b.pick('hit',f(0),heavy),'','same man');assert.equal(b.pick('throw',f(1),heavy),'takeda-hit');b.said(1);
  b.now=40;b.said(0);b.now=80;assert.equal(b.pick('charged',f(1)),'','round limit');b.round();assert.equal(b.pick('charged',f(1)),'takeda-attack');
});
// Weapons, the two attack buttons and the difficulty levels.
const armed=(kind,gap=300,o={})=>{const p=play(o.player||0,gap);for(const f of p.d.f)f.drop=999;p.d.items=[];if(kind)Object.assign(p.a,{weapon:kind,uses:weapons[kind].uses});return p};
test('weapons come up on their own, are taken by touch and find a man who stands still',()=>{
  const {d,events,run,a,b}=play(0,410);run(225);assert.equal(events.filter(e=>e.name==='pop').length,2,'one each in Local Versus');
  assert.deepEqual(d.items.map(i=>[i.kind,i.side]),[['beef',0],['beef',1]]);assert(Math.abs(d.items[0].x-d.items[1].x)>250,'never side by side');
  assert(d.items.every(i=>Math.abs(i.x)<WALL));assert.equal(a.weapon,'');
  run(240);assert.equal(a.weapon,'beef');assert.equal(b.weapon,'beef');assert.equal(d.items.length,0);assert.equal(events.filter(e=>e.name==='armed').length,2);
  // Walking into it is faster than waiting.
  const p=play(0,410);while(!p.d.items.length)p.run();const item=p.d.items[0];let n=0;
  while(!p.a.weapon){p.run(1,item.x>p.a.x?{right:1}:{left:1});n++}
  assert(n/120<pickup.drift,'took '+n/120);
  // Nothing more while he holds it. The other kind follows once it is spent.
  p.b.x=540;p.run(1200);assert.equal(p.events.filter(e=>e.name==='pop'&&!e.who).length>0,true);assert.equal(p.a.weapon,'beef');
  p.a.weapon='';p.a.drop=.1;for(let i=0;i<400&&!p.a.weapon;i++)p.run();assert.equal(p.a.weapon,'star');
});
test('wagyu: Strike clobbers from long range, launches, is spent after two and can be guarded',()=>{
  for(const player of [0,1]){
    const p=armed('beef',310,{player});p.run(1,{strike:1});assert.equal(p.a.move.name,'beef');p.run(52);
    assert(p.b.hp<=82&&p.b.hp>=78);assert(p.b.y>0&&p.b.toss>0);assert.equal(p.a.uses,1);
    p.run(200);p.a.x=-150;p.b.x=150;p.b.stun=0;p.run(1,{strike:1});p.run(50);
    assert.equal(p.a.weapon,'');assert(p.events.some(e=>e.name==='spent'));p.run(60);p.run(1,{strike:1});assert.equal(p.a.move.name,'jab','bare hands again');
  }
  const miss=armed('beef',700);miss.run(1,{strike:1});miss.run(90);assert.equal(miss.b.hp,100);assert.equal(miss.a.uses,2,'A swing at the air costs nothing');
  const g=armed('beef',250);g.run(40,{},{block:1});g.run(1,{strike:1},{block:1});g.run(45,{},{block:1});assert(g.b.hp>=98);assert.equal(g.a.uses,1);
});
test('karaage: six stars, any distance, held Strike keeps throwing, a late guard stops them and a timely one returns them',()=>{
  const p=armed('star',900);p.run(1,{strike:1});p.run(30);assert.equal(p.d.stars.length,1);assert.equal(p.a.uses,5);p.run(120);
  assert(p.b.hp<100&&p.b.hp>=90);assert.equal(p.d.stars.length,0);
  const h=armed('star',500);h.run(400,{strike:1});assert.equal(h.a.weapon,'');assert(h.b.hp<82&&h.b.hp>60);assert.equal(h.events.filter(e=>e.name==='swing'&&e.move==='star').length,6);
  const g=armed('star',500);g.run(60,{},{block:1});g.run(1,{strike:1},{block:1});g.run(90,{},{block:1});assert.equal(g.b.hp,100);
  const r=armed('star',420);r.run(1,{strike:1});while(!(r.d.stars[0]?.x>60))r.run();r.run(60,{},{block:1});
  assert(r.events.some(e=>e.name==='parry'));assert(r.a.hp<100,'sent back');assert.equal(r.b.hp,100);
  const gone=armed('star',300);gone.b.y=280;gone.b.vy=700;gone.run(1,{strike:1});gone.run(260);assert.equal(gone.d.stars.length,0,'A miss leaves the pit');
});
test('two attack buttons: Strike chains and steps in, Grab brings all nine moves, a hold charges',()=>{
  const c=armed('',160);for(let i=0;i<130;i++)c.run(1,i%14?{}:{strike:1});
  const swings=c.events.filter(e=>e.name==='swing').map(e=>e.move);assert.deepEqual(swings.slice(0,3),['jab','cross','kick']);
  const far=armed('',240+stepIn-34);far.run(1,{strike:1});far.run(40);assert(far.b.hp<100,'Strike steps in');
  const grab=armed('',290);grab.run(1,{close:1});grab.run(30);assert(grab.d.sequence,'Grab steps in');
  const seen=[];const g=armed('',150);
  for(let i=0;i<9;i++){for(const f of g.d.f)Object.assign(f,{x:f.side?75:-75,y:0,vy:0,vx:0,stun:0,toss:0,lockout:0,numb:0,move:null,buffer:null,hp:100});g.run(1,{close:1});g.run(28);seen.push(g.d.sequence?.m.name);while(g.d.sequence)g.run()}
  assert.deepEqual(seen,closeOrder);assert.deepEqual([...closeOrder].sort(),[...grid].sort());
  const w=armed('',150);w.d.closeAt[0]=closeOrder.indexOf('belly');w.run(30,{},{block:1});w.run(1,{close:1},{block:1});w.run(30,{},{block:1});assert(techniques[w.d.sequence?.m.name]?.grab,'Grab beats a guard');
  const early=armed('',150);early.b.stun=.3;early.run(1,{close:1});early.run(60);assert(early.d.sequence,'An early press waits for its moment');
  const h=armed('',250);h.run(220,{strike:1});assert(h.events.some(e=>e.name==='charged'));assert(h.events.some(e=>e.name==='swing'&&e.move==='skill'),'lets go by itself');
  const low=armed('',200);low.run(40,{block:1},{});low.run(60,{block:1},{down:1,heavy:1});assert(low.a.hp>=97,'One guard covers every height');
});
test('weapon replays: the first clobber, a third star in a row, and every finish',()=>{
  const go=(kind,o={})=>{const p=film(0,o.gap||300);for(const f of p.d.f)f.drop=999;p.d.items=[];Object.assign(p.d.f[0],{weapon:kind,uses:weapons[kind].uses});if(o.hp)p.d.f[1].hp=o.hp;return p};
  const b=go('beef');b.run(1,{strike:1});b.run(30);assert.equal(b.reels.length,0,'the live blow is seen first');b.run(60);assert.equal(b.reels.length,1);
  const [r]=b.reels;assert.equal(r.name,'beef');assert.equal(r.line,'takeda-hit');assert.equal(r.take.e.x-r.take.f.x,weapons.beef.spread*2);b.run(300);assert.equal(b.reels.length,1);
  const s=go('star');s.run(1,{strike:1});s.run(90);assert.equal(s.reels.length,0,'one star');s.run(200,{strike:1});assert.deepEqual(s.reels.map(r=>r.name),['star']);
  const f=go('star',{hp:4});f.run(1,{strike:1});f.run(90);assert(f.reels[0].finish&&f.reels[0].name==='star');assert.equal(f.d.phase,'over');
  for(const k of Object.keys(weapons))for(const finish of [false,true])for(const spoken of [0,1.5,2.4]){
    const r=new Reel({m:{name:k},f:{id:0,side:0,x:-100,dir:1},e:{id:1,side:1,x:100}},finish,spoken),cues=[];
    assert(r.length>=2&&r.length<=(spoken?4.01:finish?3.2:2.7),k+r.length);if(spoken)assert(r.slack>0);let last=-1;
    while(!r.done){cues.push(...r.advance(1/60));if(r.shot.t){assert(r.q.t>=last-1e-9);last=r.q.t;assert(last<named[k].duration)}}
    assert.equal(cues.filter(c=>c==='contact').length,1,k);
  }
});
test('difficulty: solo favours the player by default, Local Versus is even',()=>{
  const {rules}=levels[1];assert.equal(levels[1].name,'Normal');assert(rules.dealt[0]>rules.dealt[1]&&rules.dealt[1]<1);assert(rules.first[0]<4&&rules.first[1]>10);assert.deepEqual(rules.assist,[true,false]);
  for(let i=1;i<3;i++){const [a,b]=[levels[i-1],levels[i]];assert(a.think>b.think&&a.see<b.see&&a.follow<b.follow&&a.rest>b.rest&&a.close<b.close&&a.rules.dealt[1]<b.rules.dealt[1],b.name)}
  const v=new Duel(0,()=>{}).rules;for(const k of ['dealt','assist','first','every'])assert.equal(v[k][0],v[k][1],k);
  // The solo opponent on Easy never gets a weapon, and cannot take the player's.
  const d=new Duel(0,()=>{},levels[0].rules);for(let i=0;i<900;i++)d.step(dt,[{held:{},tap:{}},{held:{left:1},tap:{}}]);assert.equal(d.f[1].weapon,'');assert.equal(d.f[0].weapon,'beef');
});
test('casual play: Normal is won more often than not and still lost sometimes, and the levels stay in order',async()=>{
  const {run}=await import('./casual.mjs');const rows=await run('.',true,120),won=k=>rows[k]['matches won %'];
  assert(won('Easy')>=95,'Easy '+won('Easy'));assert(won('Normal')>=65&&won('Normal')<=95,'Normal '+won('Normal'));assert(won('Hard')<won('Normal')-25,'Hard '+won('Hard'));
});
