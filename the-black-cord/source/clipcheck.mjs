// Proves the generated clip path end to end with throwaway art in a throwaway arcade.
// The real clips folder, the shipped game and the repository are never touched.
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {copyFileSync,cpSync,mkdirSync,mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {arcade,gameFile,here,slug} from './locate.mjs';
import {sourceFiles} from './mirror.mjs';
process.chdir(here);
const run=promisify(execFile),root=mkdtempSync(join(tmpdir(),'black-cord-')),source=join(root,slug,'source');
const env={...process.env};delete env.ARCADE_ROOT;
const build=()=>run('node',[join(source,'build.mjs')],{env});
try{
  for(const file of ['games.json','tools/webgl-guard.js']){mkdirSync(dirname(join(root,file)),{recursive:true});copyFileSync(join(arcade,file),join(root,file))}
  for(const file of sourceFiles())cpSync(file,join(source,file));
  await build();
  const page=join(root,slug,'index.html'),plain=readFileSync(page);
  assert(plain.equals(readFileSync(gameFile)),'The repository source does not rebuild the shipped game. Run node build.mjs first.');
  console.log('Repository source alone rebuilds the shipped page byte for byte');
  // Eight frames, magenta attacker and cyan defender. The gap in the numbering is deliberate.
  const folder=join(source,'clips','kuroda-wedgie');mkdirSync(folder);
  await Promise.all(Array.from({length:8},(_,i)=>run('ffmpeg',['-loglevel','error','-f','lavfi','-i','color=black@0:s=720x480,format=rgba','-vf',
    `drawbox=x=150:y=60:w=90:h=420:color=0xff00ff@1:t=fill:replace=1,drawbox=x=${460-i*4}:y=${60-i*6}:w=90:h=400:color=0x00ffff@1:t=fill:replace=1`,
    '-frames:v','1',join(folder,'frame'+(i<4?i+1:i+3)+'.png')])));
  writeFileSync(join(source,'clips/clips.json'),JSON.stringify({clips:[
    {attacker:'kuroda',move:'wedgie',contact:5,height:340,center:350,focus:[350,80]},{attacker:'takeda',move:'noogie',contact:3}]}));
  const {stdout}=await build();console.log(stdout.split('\n').filter(l=>l.startsWith('clips/')).join('\n'));
  assert.match(stdout,/takeda-noogie has no frames yet/);
  const {session}=await import(pathToFileURL(join(source,'testing.mjs')).href);
  const keys={wedgie:[],noogie:['w'],dead:['s','a']};
  const attempt=(k,fighter,expect,name,harm)=>async({page,click,skim,step,down,up,shot})=>{
    await click('local');if(fighter)await click('fighter');await click('start');await click('skip');await skim(100);
    if(harm)await page.evaluate(()=>{for(const c of Object.values(game.render.store.list))c.url='data:image/webp;base64,AAAA'});
    await page.evaluate(()=>{game.duel.f[0].x=-77;game.duel.f[1].x=77});
    await down('e');for(const x of keys[k])await down(x);await step(1);await up('e');for(const x of keys[k])await up(x);
    // Real time for the decoder, as in play.
    for(let i=0;i<90&&!await page.evaluate(()=>!!game.replay);i++){await skim(1);await page.waitForTimeout(4)}
    assert.equal(await page.evaluate(()=>game.replay.name),k);
    await skim(96);await step(1);
    const seen=await page.evaluate(()=>{
      const el=document.querySelector('canvas'),d=el.getContext('2d').getImageData(0,0,el.width,el.height).data;
      let pink=0,blue=0,px=0,bx=0;
      for(let i=0;i<d.length;i+=4){
        if(d[i]>d[i+1]*2.2&&d[i+2]>d[i+1]*2.2&&d[i]>90){pink++;px+=i/4%el.width}
        if(d[i+1]>d[i]*2.2&&d[i+2]>d[i]*2.2&&d[i+1]>90){blue++;bx+=i/4%el.width}
      }
      return {used:!!game.replay.clip,pink,blue,order:px/pink<bx/blue,frame:game.replay.at};
    });
    if(expect)await shot('clip-'+name);
    assert.equal(seen.used,expect,name);assert.equal(seen.pink>4000&&seen.blue>4000,expect,name+JSON.stringify(seen));
    if(expect)assert(seen.order,'Attacker on the wrong side');
    for(let i=0;i<200&&await page.evaluate(()=>!!game.replay);i++)await skim(1);
    assert.equal(await page.evaluate(()=>game.render.store.image),null,'Clip kept in memory');
    console.log(name,'passed');
  };
  await session(join(here,'replays'),attempt('wedgie',0,true,'generated clip'),attempt('wedgie',1,false,'other fighter falls back'),
    attempt('noogie',1,false,'listed clip without frames falls back'),attempt('dead',0,false,'move without a clip falls back'),
    attempt('wedgie',0,false,'damaged clip falls back',true));
  rmSync(folder,{recursive:true});writeFileSync(join(source,'clips/clips.json'),readFileSync('clips/clips.json'));
  await build();assert(readFileSync(page).equals(plain));console.log('Removing the clip restores the same page');
}finally{rmSync(root,{recursive:true,force:true})}
