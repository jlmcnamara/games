import {session} from './testing.mjs';
import {grid,techniques} from './techniques.js';
import assert from 'node:assert/strict';
const one=(i,test)=>async({page,step,click,mouse,down,up,key,shot,hp,screen,size,pad})=>{
  await size(412,915,true);await click('local',true);await click('start',true);await click('skip',true);
  if(test==='pad'){await size(1280,720,false);await pad(0)}
  const move=(id,i)=>mouse('[data-player="'+i+'"][data-move="'+id+'"]',true);
  {
    for(let j=0;j<grid.length;j++){
      const k=grid[j],def=techniques[k];
      await step(87);await down('d');await down('ArrowLeft');await step(38);await up('d');await up('ArrowLeft');
      if(test==='touch'){
        await move('moves',i);await mouse('#moves'+i+' [data-pick="'+k+'"]',true);
      }else{
        const directions=[[12,14],[12],[12,15],[14],[],[15],[13,14],[13],[13,15]];
        await pad(i,5,...directions[j]);assert.equal(await page.getAttribute('#moves1 .picked','data-pick'),k);await pad(i);
      }
      await step(13);
      assert.equal(await page.locator('.side'+i+' .call').textContent(),def.label);
      if(['wedgie','wet','burn'].includes(k)){
        await step(Math.floor(def.contact*60)-3);
        await shot(test+'-'+k);
      }
      await step(59);
      const life=await hp();assert(life[1-i]<100&&life[i]===100);
      await key('Escape');await click('restart');
    }
    console.log(test,'all nine landed');
  }
};
await session('inputs',one(0,'touch'),one(1,'pad'));
