// Simulated casual play, without a browser: how often does somebody who is new to the game win?
//   node casual.mjs                      this version, all difficulties
//   node casual.mjs --before <folder>    the same player on an older copy of the source as well
// The player is the same in both versions. He sees the fight .3 seconds late, decides about twice a second,
// walks in, presses whatever attack button he fancies and raises his guard now and then, often too late.
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
const dt=1/120;
function seeded(seed){return ()=>{seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/2**32}}
class Casual{
  constructor(r,buttons){this.r=r;this.buttons=buttons;this.wait=.4;this.held={};this.past=[];this.after=null}
  think(d){
    const {r}=this,tap={},[me,e]=d.f;
    this.past.push([e.x-me.x,!!e.move||e.ready]);
    const [far,danger]=this.past.length>36?this.past.shift():this.past[0];
    if(d.sequence||d.phase!=='fight')return {held:{},tap};
    this.wait-=dt;
    if(this.after&&this.wait<=this.after.at){tap[this.after.key]=true;this.after=null}
    if(this.wait>0)return {held:this.held,tap};
    const gap=Math.abs(far),toward=far>0?'right':'left',away=far>0?'left':'right';
    this.held={};this.wait=.36+.3*r();
    if(danger&&r()<.3)this.held.block=true;
    else if(gap>250&&r()<.78)this.held[toward]=true;
    else if(r()<.12)this.held[r()<.5?away:toward]=true;
    else if(r()<.08){}
    else{
      let pick=r();const [key,,o]=this.buttons.find(([,share])=>(pick-=share)<0)||this.buttons[0];
      if(o==='hold'){this.held[key]=true;tap[key]=true;this.wait=.55+.7*r()}
      // Opening the old grid, aiming and letting go takes one more moment than pressing a button.
      else if(o==='grid'){const all=['hair','noogie','flick','burn','wedgie','wet','dead','horse','belly'];this.after={key:all[Math.floor(r()*9)],at:this.wait-.25}}
      else tap[key]=true;
    }
    return {held:this.held,tap};
  }
}
const before=[['light',.34],['heavy',.26],['grab',.1],['special',.1,'hold'],['menu',.2,'grid']];
const now=[['strike',.62],['close',.28],['strike',.1,'hold']];
export async function run(folder,fresh=true,matches=400){
  const buttons=fresh?now:before;
  const from=f=>import(pathToFileURL(resolve(folder,f)));
  const {Duel}=await from('combat.js'),ai=await from('ai.js');
  const rows={};
  for(const [level,name] of ['Easy','Normal','Hard'].entries()){
    const r=seeded(4021+level),real=Math.random;Math.random=r;
    let won=0,rounds=0,played=0,hp=0,time=0;const weapon={beef:0,star:0,armed:0};
    try{for(let m=0;m<matches;m++){
      const d=new Duel(m%2,(n,f,mv)=>{
        if(n==='armed'&&!f.side)weapon.armed++;
        if(n==='hit'&&f.side&&weapon[mv?.name]!=null)weapon[mv.name]++;
        if(n==='finish'){played++;if(d.winner===0){rounds++;hp+=d.f[0].hp}}
      },fresh?ai.levels[level].rules:undefined);
      const rival=new ai.Rival(level),me=new Casual(r,buttons);
      let steps=0;while(d.phase!=='result'&&steps++<120*900)d.step(dt,[me.think(d),rival.think(d,dt)]);
      time+=steps*dt;won+=d.score[0]===2;
    }}finally{Math.random=real}
    rows[name]={'matches won %':+(100*won/matches).toFixed(1),'rounds won %':+(100*rounds/played).toFixed(1),'health left in won rounds':Math.round(hp/Math.max(1,rounds)),
      'seconds a match':Math.round(time/matches),...(fresh?{'weapons a round':+(weapon.armed/played).toFixed(1),'beef hits a round':+(weapon.beef/played).toFixed(1),'star hits a round':+(weapon.star/played).toFixed(1)}:{})};
  }
  return rows;
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
  const count=+process.argv.find(a=>/^\d+$/.test(a))||400,old=process.argv.indexOf('--before');
  if(old>0){console.log('Before,',count,'matches a level');console.table(await run(process.argv[old+1],false,count))}
  const rows=await run('.',true,count);console.log('Now,',count,'matches a level');console.table(rows);
}
