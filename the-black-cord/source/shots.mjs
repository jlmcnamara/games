import {session} from './testing.mjs';
import assert from 'node:assert/strict';
import {techniques,grid} from './techniques.js';
const menus=async({page,step,click,down,up,key,shot,hp,size,live})=>{
  await shot('title');
  await size(412,915,true);await shot('mobile-title');
  await click('help',true);await shot('mobile-help');await click('back',true);
  await size(1280,720);await click('help');await shot('help');await click('back');
  await click('local');await shot('setup');await click('start');
  for(const [name,frames] of [['squirrel',38],['pit',95],['kuroda',112],['takeda',415],['vow',450]]){
    await step(frames);await shot(name);
  }
  await click('skip');await step(42);await shot('round');
  await step(72);await shot('stage');
  const close=async()=>{await down('d');await down('ArrowLeft');await step(36);await up('d');await up('ArrowLeft');await step(3)};
  const restart=async()=>{await key('Escape');await click('restart');await step(111)};
  await restart();await down('d');await step(44);await up('d');await page.evaluate(()=>game.duel.f[0].chain=2);await page.evaluate(()=>game.duel.f[0].chainLife=9);await key('f');await step(16);await shot('impact');await shot('poster',true);await step(1);await shot('motion');await step(5);await shot('recoil');
  await step(32);await page.evaluate(()=>{game.duel.f[0].weapon='';game.duel.f[0].drop=99;game.duel.items=[]});await down('f');await step(75);await up('f');await step(6);await shot('special');await step(3);await shot('strike',true);
  await restart();await size(412,915,true);await shot('phone-play');await close();await shot('phone-close');
  await size(915,412,true);await shot('landscape');
};
const moves=first=>async({page,skim,step,click,down,up,key,shot,hp,live,next})=>{
  await click('local');await click('start');await click('skip');await skim(111);
  const close=async()=>{await down('d');await down('ArrowLeft');await skim(36);await up('d');await up('ArrowLeft');await step(3)};
  const restart=async()=>{await key('Escape');await click('restart');await skim(111)};
  for(let i=first;i<first+3;i++){
    if(i>first)await restart();await close();
    const choice=grid[i],def=techniques[choice];
    await next(0,choice);await key('g');assert.equal(await page.evaluate(()=>game.duel.f[0].move?.name),choice);
    await step(Math.ceil(def.start*1.05*60)+1);
    let at=0;
    for(const [s,t] of (choice==='wet'?[['lick',.205],['wet',.69]]:choice==='wedgie'?[['belt',.209],['wedgie',.55]]:[[choice,def.contact+.038]])){
      await step(Math.round((t-at)*60));await shot(s);at=t;
    }
    await step(Math.ceil((def.duration-at)*60)+8);assert(await live(),'No replay for '+choice);await step(3);
    console.log(choice,await hp());assert((await hp())[1]<100);
    if(choice==='wet')await shot('stun');
  }
};
await session('shots',menus,moves(0),moves(3),moves(6));
