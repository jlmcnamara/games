import {grid,techniques} from './techniques.js';
// What each difficulty means.
//  think   seconds between decisions        see     chance to answer an attack it can see coming
//  follow  chance to carry on a combo       rest    chance to step back instead of attacking
//  close   chance of a close move in reach  arm     chance to use a weapon it is holding
//  rules   what the fight itself gives each side, player first. See `versusRules` in combat.js.
export const levels=[
  {name:'Easy',think:.52,see:.12,follow:.12,rest:.42,close:.14,arm:.3,
    rules:{dealt:[1.2,.6],first:[1.2,Infinity],every:[2.4,Infinity]}},
  {name:'Normal',think:.395,see:.24,follow:.28,rest:.31,close:.21,arm:.5,
    rules:{dealt:[1.05,.8],first:[1.4,13],every:[2.4,14]}},
  {name:'Hard',think:.29,see:.4,follow:.46,rest:.22,close:.27,arm:.6,
    rules:{dealt:[1,.92],first:[2,8],every:[3.4,10]}}
];
for(const l of levels)Object.assign(l.rules,{assist:[true,false],steal:false});
// The opponent samples the stage on a reaction clock. It never reads human input.
export class Rival {
  constructor(level){this.level=levels[level];this.wait=.35;this.held={};this.hold=0}
  think(duel,dt){
    const tap={},[p,me]=duel.f;
    if(duel.phase!=='fight'||duel.sequence)return {held:{},tap};
    this.wait-=dt;this.hold-=dt;
    if(this.hold<=0)this.held={};
    if(this.wait>0||duel.freeze>0||me.stun)return {held:this.held,tap};
    const {think,see,follow,rest,close,arm}=this.level,roll=()=>Math.random(),gap=Math.abs(me.x-p.x);
    const toward=me.x>p.x?'left':'right',back=toward==='left'?'right':'left';
    let next=think*(.81+.46*roll());
    const held={};
    const closing=()=>!me.lockout&&!me.move&&!p.y&&!p.stun&&gap<199&&roll()<(p.guarding?Math.min(.81,close*2.1):close);
    const technique=()=>{
      const options=grid.filter(k=>techniques[k].reach+6>=gap&&(!p.guarding||techniques[k].grab));
      if(options.length)tap[options[Math.floor(roll()*options.length)]]=true;
      else held[toward]=true;
    };
    if(closing())technique();
    else if(me.weapon&&!me.move&&(me.weapon==='star'?gap>190:gap<300)&&roll()<arm)tap.weapon=true;
    else if((p.move&&!p.move.spent||p.ready||duel.stars.some(s=>!s.side))&&gap<(duel.stars.length?900:330)&&roll()<see){
      if(closing())technique();
      else if((p.move?.name==='grab'||techniques[p.move?.name]?.grab||roll()<.18)&&!me.dodgeCD){tap.dodge=true;held[back]=true}
      else{held.block=true;held.down=p.move?.name==='sweep'}
      next+=.13;
    }else if(me.move?.hit&&me.chain&&roll()<follow){
      tap[me.chain===1&&roll()<.61?'light':'heavy']=true;
    }else if(roll()<rest){
      held[back]=true;
    }else if(gap>300){
      held[toward]=true;
      if(gap<405&&roll()<.17){
        held.special=tap.special=true;next=me.style.charge+.085;
      }else if(gap<470&&roll()<.14){tap.jump=true}
      else if(!me.dodgeCD&&gap>440&&roll()<.24)tap.dodge=true;
    }else if(gap<176&&p.y===0&&(p.guarding||roll()<.23)){
      tap.grab=true;
    }else if(gap>163&&(p.guarding||roll()<.32)){
      held[toward]=true;
    }else if(gap<235&&roll()<.26){
      held.block=true;next+=.1;
    }else{
      if(gap>205)held[toward]=true;
      const heavy=me.numb||gap>219||roll()<.48||p.duck;
      held.down=heavy&&p.guarding&&roll()<.75;
      tap[heavy?'heavy':'light']=true;
    }
    this.wait=this.hold=next;this.held=held;
    return {held,tap};
  }
}
