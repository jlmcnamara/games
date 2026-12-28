import {session} from './testing.mjs';
import assert from 'node:assert/strict';
await session('match',async({page,step,click,down,up,key,shot,hp,screen})=>{
  await click('local');await click('start');
  // The whole story, at the length of its recordings.
  for(let i=0;i<60&&await screen()==='intro';i++)await step(60);
  assert.equal(await screen(),'play');await step(100);
  for(let round=1;round<=2;round++){
    await down('d');
    for(let n=0;n<12;n++){
      await step(41);await key('g');await step(15);
      if((await hp())[1]===0)break;
    }
    await up('d');assert.equal((await hp())[1],0);await step(3);
    await shot('ko'+round);await step(61);await shot('kneel'+round);
    if(round===1){await step(83);assert.deepEqual(await hp(),[100,100]);await step(100)}
  }
  await step(80);assert.equal(await screen(),'result');await shot('result');
  await click('rematch');await step(12);assert.deepEqual(await hp(),[100,100]);
  await key('Escape');await click('title');assert.equal(await screen(),'title');
  console.log('Full intro, 2 rounds, knockout, result, rematch and exit passed');
});
