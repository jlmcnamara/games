// Every move of the first version, chosen on purpose in the built game: all fifteen pictures of the Moves panel with bare
// hands, wagyu and karaage, then crouch, low punch, sweep, dodge, throw, held charge and flying kick on their own buttons.
// Keyboard, simulated gamepad and touch, wide and tall, solo and local, both players. "node moves.mjs touch" runs one device.
import {session} from './testing.mjs';
import {choices,extras,weapons} from './techniques.js';
import assert from 'node:assert/strict';
const wide=[1280,720],tall=[412,915],flat=[915,412],all=Object.keys(choices),armory=['','beef','star'];
const codes=[{left:'a',right:'d',jump:'w',down:'s',strike:'f',close:'g',block:'h',moves:'e',dodge:'r',grab:'t',special:'y'},
  {left:'ArrowLeft',right:'ArrowRight',jump:'ArrowUp',down:'ArrowDown',strike:'j',close:'k',block:'l',moves:'p',dodge:'u',grab:'i',special:'o'}];
const pads={strike:0,close:1,block:4,moves:5,special:7,jump:12,down:13,left:14,right:15};
function tools(t,device,solo){
  const {page,step,skim,down,up,pad,mouse}=t,held=[[],[]],spot=(i,k)=>'[data-player="'+i+'"][data-move="'+k+'"]';
  const cdp=page.context().newCDPSession(page);
  // Press or release for one player. Several fingers can be down at once.
  const fingers=async()=>{
    const points=[];
    for(const i of [0,1])for(const k of held[i]){const b=await page.locator(spot(i,k)).boundingBox();points.push({x:b.x+b.width/2,y:b.y+b.height/2,id:i*20+Object.keys(pads).indexOf(k)+1})}
    return points;
  };
  const hold=async(i,k)=>{
    held[i].push(k);
    if(device==='key')await down(codes[i][k]);else if(device==='pad')await pad(i,...held[i].map(k=>pads[k]));
    else await (await cdp).send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:await fingers()});
    await step(1);
  };
  const free=async(i,k)=>{
    held[i]=held[i].filter(n=>n!==k);
    if(device==='key')await up(codes[i][k]);else if(device==='pad')await pad(i,...held[i].map(k=>pads[k]));
    else{await (await cdp).send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:await fingers()})}
    await step(1);
  };
  const press=async(i,k)=>{await hold(i,k);await free(i,k)};
  const state=()=>page.evaluate(()=>({screen:game.screen,reel:game.replay?.name,timer:game.duel.timer,phase:game.duel.phase,log:window.log,
    open:[0,1].map(i=>{const el=document.getElementById('picker'+i);return !!el&&!el.hidden}),
    f:game.duel.f.map(f=>({x:f.x,hp:f.hp,weapon:f.weapon,uses:f.uses,duck:f.duck,guarding:f.guarding,charge:f.charge,ready:f.ready,vx:f.vx,move:f.move?.name,choice:f.choice?.key}))}));
  const start=async()=>{
    const touch=device==='touch';
    await t.click(solo?'solo':'local',touch);await t.click('start',touch);await t.click('skip',touch);
    await page.evaluate(()=>{
      if(game.ai)game.ai.think=()=>({held:{},tap:{}});
      window.log=[];const {emit}=game.duel;
      game.duel.emit=(name,f,m)=>{log.push([name,f?.side,m?.name]);return emit(name,f,m)};
    });
    await skim(100);assert.equal((await state()).phase,'fight');
  };
  // Clean positions, and the weapon in hand. The move itself always comes from real input.
  const ready=(by,weapon,gap,o={})=>page.evaluate(([by,weapon,uses,gap,o])=>{
    const d=game.duel;d.items=[];d.stars=[];d.timer=60;d.freeze=0;log.length=0;
    d.f.forEach((f,i)=>Object.assign(f,{x:(i?.5:-.5)*gap,y:0,vx:0,vy:0,hp:100,trail:100,guard:100,stun:0,hurt:0,lockout:0,numb:0,limp:0,dazed:0,toss:0,combo:0,dodge:0,dodgeCD:0,evade:0,charge:0,ready:false,
      move:null,buffer:null,choice:null,weapon:i===by?weapon:'',uses:i===by?uses:0,drop:999},o));
  },[by,weapon,weapon?weapons[weapon].uses:0,gap,o]);
  const picked=i=>page.locator('#picker'+i+' .picked').getAttribute('data-pick');
  // Aims at a picture with the direction buttons, the way a player would.
  const aim=async(i,key)=>{
    const where=await page.evaluate(i=>Object.fromEntries([...document.querySelectorAll('#picker'+i+' .sheet button:not(.shut)')].map(b=>{const r=b.getBoundingClientRect();return [b.dataset.pick,[Math.round(r.x),Math.round(r.y)]]})),i);
    for(let n=0,at;n<9&&(at=await picked(i))!==key;n++){
      const [x,y]=where[at],[tx,ty]=where[key];
      await press(i,Math.abs(ty-y)>4?(ty>y?'down':'jump'):tx>x?'right':'left');
    }
    assert.equal(await picked(i),key,'aim');
  };
  const open=async i=>{await press(i,'moves');assert((await state()).open[i],'The panel did not open')};
  const choose=async(i,key)=>{
    await open(i);
    if(device==='touch')await mouse('#picker'+i+' [data-pick="'+key+'"]',true);
    else{await aim(i,key);await press(i,'strike')}
    assert(!(await state()).open[i],'The panel stayed open');
  };
  const until=async(ok,limit=300)=>{for(let n=0;n<limit;n+=5){const s=await state();if(ok(s))return s;await skim(5)}return state()};
  return {hold,free,press,state,start,ready,open,choose,aim,picked,until};
}
const first=(s,by)=>{const e=s.log.find(([n,side])=>side===by&&['technique','swing','dodge'].includes(n));return e&&(e[0]==='dodge'?'dodge':e[2])};
const jobs=[];
for(const [device,size,solo,players] of [['key',wide,true,[0]],['key',tall,true,[0]],['key',tall,false,[1,0]],['key',wide,false,[1,0]],['pad',wide,false,[1,0]],['pad',tall,true,[0]],['pad',wide,true,[0]],['pad',tall,false,[0,1]],
  ['touch',tall,true,[0]],['touch',flat,false,[1,0]],['touch',tall,false,[0,1]],['touch',flat,true,[0]]]){
  if(process.argv[2]&&process.argv[2]!==device)continue;
  jobs.push(async t=>{
    const h=tools(t,device,solo),{page,skim,step,shot}=t,touch=device==='touch',name=[device,size[0]>size[1]?'landscape':'portrait',solo?'solo':'local'].join('-');
    await t.size(...size,touch);if(device==='pad'){await t.pad(0);if(!solo)await t.pad(1)}
    await h.start();
    // The panel itself: nothing cut off, nothing on top of anything else, big enough for a thumb.
    for(const i of players)await h.open(i);
    await step(2);await shot(name+'-panel');
    for(const i of players){
      const flaws=await page.evaluate(([i,least])=>{
        const all=[...document.querySelectorAll('#picker'+i+' .sheet button')].filter(b=>b.offsetWidth),box=b=>b.getBoundingClientRect(),bad=[];
        for(const b of all){
          const r=box(b),label=b.querySelector('span'),what=b.dataset.pick||'close';
          if(r.left<0||r.top<0||r.right>innerWidth||r.bottom>innerHeight)bad.push(what+' leaves the screen');
          if(what!=='close'&&(r.width<least||r.height<least)||r.width<32)bad.push(what+' is '+r.width+' by '+r.height);
          if(label&&(label.scrollWidth>label.clientWidth+1||label.offsetHeight>r.height))bad.push(what+' label is cut');
          if(what!=='close'){const c=b.querySelector('canvas');if(!c||new Set(c.getContext('2d').getImageData(0,0,c.width,c.height).data).size<60)bad.push(what+' has no picture')}
          for(const o of all)if(o!==b){const q=box(o);if(r.left<q.right-1&&q.left<r.right-1&&r.top<q.bottom-1&&q.top<r.bottom-1)bad.push(what+' overlaps '+o.dataset.pick)}
        }
        // Nothing else on screen may be half hidden behind it.
        const panel=box(document.getElementById('picker'+i)),call=document.querySelector('.banner'),said=call.textContent;
        call.textContent='FIGHT';
        for(const el of document.querySelectorAll('.banner,.skill:not(:empty),.meter,.clock,.pause,.hint')){
          const r=box(el);
          if(r.width&&getComputedStyle(el).visibility!=='hidden'&&r.left<panel.right-1&&panel.left<r.right-1&&r.top<panel.bottom-1&&panel.top<r.bottom-1)bad.push(el.className+' is behind the panel');
        }
        call.textContent=said;
        return all.length<15?['missing pictures']:bad;
      },[i,touch?44:40]);
      assert.deepEqual(flaws,[],name);
    }
    const before=await h.state();await skim(30);const after=await h.state();
    if(solo)assert.equal(after.timer,before.timer,'Alone, the fight waits');else assert(after.timer<before.timer,'Two players never stop each other');
    for(const i of players)if(touch)await t.mouse('#picker'+i+' .shut',true);else await h.press(i,'close');
    let s=await h.state();assert.deepEqual(s.open,[false,false]);assert(s.f.every(f=>!f.move&&!f.choice),'Closing did something');
    // Every picture with every weapon, turn and turn about for the two players.
    let done=0;
    for(const [w,weapon] of armory.entries())for(const [k,key] of all.entries()){
      const by=players[(k+w)%players.length],label=[name,'P'+(by+1),weapon||'bare hands',key].join(' ');
      await h.ready(by,weapon,k%2?380:210);await skim(1);await h.choose(by,key);
      const want=extras[key]?.move||key;
      s=await h.until(s=>first(s,by)&&(key==='dodge'||s.f[1-by].hp<100));
      assert.equal(first(s,by),want,label);if(key!=='dodge')assert(s.f[1-by].hp<100,label+' missed');
      assert.deepEqual([s.f[by].weapon,s.f[by].uses],[weapon,weapon?weapons[weapon].uses:0],label+' lost the weapon');
      done++;await h.until(s=>!s.f[by].move,60);await t.live();
    }
    // The buttons that need no panel.
    for(const weapon of armory)for(const by of players){
      const go=async gap=>{await skim(6);await t.live();await h.ready(by,weapon,gap);await step(1)},label=[name,'P'+(by+1),weapon||'bare hands'].join(' ');
      const kept=s=>assert.deepEqual([s.f[by].weapon,s.f[by].uses],[weapon,weapon?weapons[weapon].uses:0],label+' lost the weapon');
      for(const [button,want] of [['strike','low'],['close','sweep']]){
        await go(170);await h.hold(by,'down');await step(2);assert((await h.state()).f[by].duck,label+' crouch');
        await h.press(by,button);s=await h.until(s=>s.f[1-by].hp<100,60);await h.free(by,'down');assert.equal(first(s,by),want,label);assert(s.f[1-by].hp<100);kept(s);
      }
      for(const [side,sign] of [['left',-1],['right',1]]){
        await go(400);await h.hold(by,'block');await step(4);assert((await h.state()).f[by].guarding,label+' guard');
        await h.press(by,side);s=await h.state();await h.free(by,'block');assert.equal(first(s,by),'dodge',label);assert.equal(Math.sign(s.f[by].vx),sign,label);kept(s);await skim(30);
      }
      await go(200);await h.press(by,'jump');await skim(9);await h.press(by,weapon==='star'?'close':'strike');s=await h.until(s=>first(s,by),30);assert.equal(first(s,by),'air',label);kept(s);await skim(40);
      if(device==='key'){
        await go(400);await h.press(by,'dodge');s=await h.state();assert.equal(first(s,by),'dodge',label);await skim(30);
        await go(260);await h.press(by,'grab');s=await h.until(s=>s.f[1-by].hp<100,80);assert.equal(first(s,by),'grab',label);kept(s);await skim(50);
      }
      if(!touch){await go(240);await h.hold(by,'special');await h.until(s=>s.f[by].ready,90);await h.free(by,'special');s=await h.until(s=>s.f[1-by].hp<100,60);assert.equal(first(s,by),'skill',label);kept(s);await skim(50)}
      else if(!weapon){await go(240);await h.hold(by,'strike');s=await h.until(s=>first(s,by)==='skill',130);await h.free(by,'strike');assert(s.log.some(l=>l[2]==='skill'),label);await skim(50)}
      // Light, light, heavy, by tapping. With a weapon in hand Strike is the weapon and nothing else.
      await go(160);
      if(!weapon){for(let i=0;i<9;i++){await h.press(by,'strike');await skim(6)}s=await h.state();assert.deepEqual(s.log.filter(l=>l[0]==='swing'&&l[1]===by).map(l=>l[2]).slice(0,3),['jab','cross','kick'],label)}
      else{await h.press(by,'strike');assert.equal((await h.state()).f[by].move,weapon,label);await skim(60)}
    }
    if(touch&&!solo){
      // One thumb keeps its Guard while the other man taps his panel, and the phone is turned with the panel open.
      const cdp=await page.context().newCDPSession(page),at=async(q,id)=>{const b=await page.locator(q).first().boundingBox();return {x:b.x+b.width/2,y:b.y+b.height/2,id}};
      const send=(type,...touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
      await t.live();await h.ready(0,'star',300);
      const guard=await at('[data-player="1"][data-move="block"]',1),tap=async q=>{const p=await at(q,2);await send('touchStart',guard,p);await send('touchEnd',p);await step(2)};
      await send('touchStart',guard);await step(3);await tap('[data-player="0"][data-move="moves"]');s=await h.state();assert(s.open[0]&&!s.open[1]&&s.f[1].guarding,name+' the other thumb');
      await tap('#picker0 [data-pick="burn"]');s=await h.until(s=>first(s,0),200);assert.equal(first(s,0),'burn');assert.equal(s.f[0].weapon,'star');
      await send('touchEnd');await h.until(s=>!s.f[0].move,60);await t.live();await skim(60);await t.live();
      await h.ready(1,'beef',300);await h.open(1);await t.size(size[1],size[0],true);assert((await h.state()).open[1]);await step(1);await shot(name+'-turned');
      await t.mouse('#picker1 [data-pick="noogie"]',true);s=await h.until(s=>first(s,1),200);assert.equal(first(s,1),'noogie');assert.equal(s.screen,'play');
    }
    assert.equal(done,all.length*armory.length);console.log(name,'passed:',done,'picks, no substitutes');
  });
}
if(!process.argv[2]||process.argv[2]==='rest')jobs.push(async t=>{ // The smallest phone, two players: every button and picture stays on the glass.
  const h=tools(t,'touch',false);await t.size(360,640,true);await h.start();
  const lost=()=>t.page.evaluate(()=>[...document.querySelectorAll('#pads button')].filter(b=>{const r=b.getBoundingClientRect();return r.width&&(r.left<0||r.right>innerWidth||r.bottom>innerHeight||r.height<30)}).map(b=>b.dataset.player+(b.dataset.move||b.dataset.pick)));
  await t.shot('small-phone-buttons');assert.deepEqual(await lost(),[]);
  await h.open(0);await h.open(1);await t.shot('small-phone-panels');assert.deepEqual(await lost(),[]);
  await t.mouse('#picker1 [data-pick="special"]',true);const s=await h.until(s=>first(s,1),300);assert.equal(first(s,1),'skill');
  console.log('Small phone passed');
});
if(!process.argv[2]||process.argv[2]==='rest')jobs.push(async t=>{ // Two men choosing at the same time, and everything that closes a panel.
  const h=tools(t,'key',false),{page,skim,step,key,down,up,shot,click}=t;
  await t.size(...wide);await h.start();await h.ready(0,'beef',400);
  await h.open(0);await h.open(1);await h.aim(0,'horse');await h.aim(1,'sweep');assert.equal(await h.picked(0),'horse','Each aims for himself');
  await step(1);await shot('both-choosing');
  await h.press(1,'strike');let s=await h.until(s=>first(s,1),200);assert.equal(first(s,1),'sweep');assert(s.open[0],'The other panel closed');
  await skim(80);await h.ready(0,'beef',300);await h.press(0,'strike');s=await h.until(s=>first(s,0),200);assert.equal(first(s,0),'horse');assert.equal(s.f[0].weapon,'beef');
  await h.until(s=>s.reel,120);assert(await t.live(),'The replay of a picked move');await skim(60);
  // One chooses behind a guard while the other fights on.
  await h.ready(0,'',200);await down('h');await step(3);await key('e');await key('d');await key('j');await skim(30);s=await h.state();
  assert(s.open[0]&&s.f[0].guarding);assert(s.log.some(l=>l[0]==='block'||l[0]==='parry'));assert(s.f[0].hp>=98);await up('h');
  // Escape closes the panels first and pauses second. Guard closes it and guards at once.
  await key('Escape');s=await h.state();assert.deepEqual([s.screen,...s.open],['play',false,false]);await key('Escape');assert.equal((await h.state()).screen,'pause');await click('resume');
  await h.open(0);await down('h');await step(3);s=await h.state();assert(!s.open[0]&&s.f[0].guarding);await up('h');
  // The first version's way: hold Moves, aim, let go.
  await skim(20);await h.ready(0,'star',250);await down('e');await step(1);const from=await h.picked(0);await key('w');await up('e');await step(1);
  s=await h.until(s=>first(s,0),200);assert(!s.open[0]);assert.notEqual(from,first(s,0));assert.equal(s.f[0].weapon,'star');await skim(30);await t.live();
  // A replay, a pause and the end of a round all put the panel away, and a held Strike never becomes a charge.
  await skim(120);await h.ready(1,'',150);await page.evaluate(()=>{game.duel.f[0].hp=3});await h.open(0);await h.choose(1,'wedgie');
  await h.until(s=>s.reel,200);s=await h.state();assert.equal(s.reel,'wedgie');assert(!s.open[0],'Panel over a replay');await key('e');assert(!(await h.state()).open[0]);
  await key('Enter');await h.until(s=>!s.reel,40);assert.equal((await h.state()).phase,'over');await key('e');assert(!(await h.state()).open[0],'Panel after the bell');
  await h.until(s=>s.phase==='fight',500);await h.ready(0,'',400);await key('e');await down('f');await skim(60);s=await h.state();assert(!s.f[0].charge);await up('f');await t.live();
  await key('e');await key('Escape');await key('Escape');await click('help');await shot('controls');
  console.log('Both at once, guard, Escape, hold and release, replay and round end passed');
});
await session('moves',...jobs);
