import {grid,techniques} from './techniques.js';
// The opponent samples the stage on a reaction clock. It never reads human input.
export class Rival {
  constructor(level){this.level=level;this.wait=.35;this.held={};this.hold=0}
  think(duel,dt){
    const tap={},[p,me]=duel.f;
    if(duel.phase!=='fight'||duel.sequence)return {held:{},tap};
    this.wait-=dt;this.hold-=dt;
    if(this.hold<=0)this.held={};
    if(this.wait>0||duel.freeze>0||me.stun)return {held:this.held,tap};
    const level=this.level,roll=()=>Math.random(),gap=Math.abs(me.x-p.x);
    const toward=me.x>p.x?'left':'right',back=toward==='left'?'right':'left';
    let next=[.31,.193,.119][level]*(.81+.46*roll());
    const held={};
    if(!me.lockout&&!me.move&&!p.y&&!p.stun&&gap<199&&roll()<(p.guarding?.81:.38)){
      const options=grid.filter(k=>techniques[k].reach+6>=gap&&(!p.guarding||techniques[k].grab));
      if(options.length)tap[options[Math.floor(roll()*options.length)]]=true;
      else held[toward]=true;
    }else if((p.move&&!p.move.spent||p.ready)&&gap<330&&roll()<[.22,.58,.81][level]){
      if(!me.lockout&&!me.move&&!p.y&&!p.stun&&gap<199&&roll()<(p.guarding?.81:.38)){
      const options=grid.filter(k=>techniques[k].reach+6>=gap&&(!p.guarding||techniques[k].grab));
      if(options.length)tap[options[Math.floor(roll()*options.length)]]=true;
      else held[toward]=true;
    }else if((p.move?.name==='grab'||techniques[p.move?.name]?.grab||roll()<.18)&&!me.dodgeCD){tap.dodge=true;held[back]=true}
      else{held.block=true;held.down=p.move?.name==='sweep'}
      next+=.13;
    }else if(me.move?.hit&&me.chain&&roll()<[.21,.74,.95][level]){
      tap[me.chain===1&&roll()<.61?'light':'heavy']=true;
    }else if(roll()<[.31,.15,.055][level]){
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
