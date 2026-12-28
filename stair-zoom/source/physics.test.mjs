import test from 'node:test';
import assert from 'node:assert/strict';
import {STEP,Run,MAX,platform} from './physics.js';
import {rooms} from './levels.js';
import {pilot} from './replay.mjs';

function replay(i,hz){
  const keys=pilot(),events={};
  const r=new Run(i,e=>events[e]=(events[e]||0)+1);
  let accumulator=0;
  for(let frame=0;frame<130*hz&&!r.done;frame++){
    accumulator+=1/hz;
    while(accumulator+1e-9>=STEP&&!r.done){
      r.step(keys(r));
      const p=r.hero;
      assert(Math.abs(p.vx)<=MAX);
      assert(Number.isFinite(p.x+p.y+p.vx+p.vy));
      if(r.course.part(p.x).kind!=='gap')assert(p.y<=r.course.floor(p.x)+1e-6);
      accumulator-=STEP;
    }
  }
  assert(r.done);assert.equal(r.falls,0);assert(r.score>90);
  assert.equal(r.laps,r.course.loops.length);
  assert(events.spring>0);assert(events.rail>=1);assert(events.checkpoint>0);
  return {seconds:+r.time.toFixed(3),stars:r.score,loops:r.laps,rails:events.rail,bumps:r.bumps,falls:r.falls,x:r.hero.x,ticks:r.ticks};
}
for(const [i,room] of rooms.entries())test(room.name+' at 60 and 120 Hz',()=>{
  const a=replay(i,60);assert.deepEqual(a,replay(i,120));console.log(room.name,JSON.stringify(a));
});
test('safe opening, early stars and main action without holding a key',()=>{
  const r=new Run(0);
  while(r.time<1)r.step();assert(r.score>0);
  while(r.time<2)r.step();assert(r.hero.roll);
  while(r.time<8)r.step();assert.equal(r.laps,1);assert.equal(r.bumps+r.falls,0);
});
test('continuous stair slope and acceleration, uphill rolling resistance',()=>{
  const r=new Run(0),s=r.course.rails[0];
  while(r.hero.x<s.x)r.step({right:true});
  let last=r.hero.vx;
  while(r.hero.x<s.end-9){
    const {x,y}=r.hero;r.step({right:true});
    assert(r.hero.ground&&r.hero.roll);
    assert(Math.abs((r.hero.y-y)/(r.hero.x-x)-s.slope)<1e-8);
    assert(r.hero.vx>=last);last=r.hero.vx;
  }
  assert.equal(last,MAX);
  const a=r.course.parts.find(a=>a.kind==='hill'&&a.slope<0);
  Object.assign(r.hero,{x:a.x,y:a.y,vx:MAX});
  for(let i=0;i<30;i++)r.step({right:true,roll:true});
  assert(r.hero.vx<MAX-60);
});
test('max-speed falling bodies land on flat, sloped and moving surfaces',()=>{
  for(const kind of ['run','stairs','hill','mover']){
    const r=new Run(0),a=r.course.parts.find(a=>a.kind===kind);
    const target=a||platform(r.course.movers[0],0);
    const x=target.x+(a?92:0),y=a?r.course.floor(x):target.y;
    Object.assign(r.hero,{x,y:y-4,ground:false,vy:1450,vx:MAX});
    r.step({right:true});assert(r.hero.ground);
    if(a)assert.equal(r.hero.y,r.course.floor(r.hero.x));
    else assert.equal(r.hero.mover,r.course.movers[0]);
  }
});
test('fastest loop stays on the full circle through inversion and exit',()=>{
  const r=new Run(0),p=r.hero,q=r.course.loops[0];
  Object.assign(p,{x:q.x-2,y:q.y,vx:MAX});r.step({right:true,roll:true});assert(p.loop);
  let top=false,count=0;
  while(p.loop&&count++<500){
    assert(Math.abs(Math.hypot(p.x-q.x,p.y-q.y+q.r)-q.r)<1e-6);
    if(p.y<q.y-q.r*1.99)top=true;
    r.step({right:true});
  }
  assert(top&&p.ground);assert.equal(r.laps,1);assert.equal(p.y,q.y);
});
test('variable jump and hold-release charge',()=>{
  function peak(n){
    const r=new Run(0);let y=0;
    for(let i=0;i<130;i++){r.step({jump:i<n,left:true});y=Math.min(y,r.hero.y)}
    return y;
  }
  assert(peak(60)<peak(4)-95);
  const r=new Run(0);r.hero.vx=0;
  for(let i=0;i<95;i++)r.step({roll:true});
  assert.equal(r.hero.x,195);r.step();assert.equal(r.hero.vx,MAX);
});
test('checkpoint return and bump grace',()=>{
  const r=new Run(1);
  while(!r.falls&&r.time<90)r.step({right:true});
  assert.equal(r.falls,1);assert(r.start.x>1000);assert.equal(r.hero.x,r.start.x);assert(r.inv>0);
  r.inv=0;const stars=r.score;r.bump();r.bump();assert.equal(r.score,stars-3);
});
test('a missed gap adds exactly one retry spring so a child can keep moving',()=>{
  for(let level=1;level<rooms.length;level++){
    const r=new Run(level);
    const initial=r.course.springs.length;
    const jumps=r.course.signs.filter(s=>s.style==='jump').length;
    while(!r.done&&r.time<120)r.step({right:true});
    assert(r.done);assert(r.falls>0&&r.falls<=jumps);
    assert.equal(r.course.springs.length,initial+r.falls);
  }
});
