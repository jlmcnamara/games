import {techniques,grid,closeOrder,extras,weapons,weaponOrder} from './techniques.js';
// All distances use the same stage units as the art (a standing man is 300).
export const WALL = 548;
export const floorAt = x => Math.max(0, Math.abs(x)-355)*.19;
export const clamp = (x,min,max) => Math.max(min, Math.min(max,x));
export const roster = [
  {name:'Kuroda',full:'Isao Kuroda',rank:'Captain',age:42,style:'Power',speed:223,tempo:1.05,power:1.09,charge:.74,skill:'Iron Fist'},
  {name:'Takeda',full:'Ren Takeda',rank:'Sergeant',age:35,style:'Speed',speed:267,tempo:.91,power:.93,charge:.62,skill:'Gale Kick'}
];
// startup, active time, recovery, contact distance, damage, impulse, stun
const moves = {
  jab:   [.081,.07,.18,240, 6, 99,.235],
  cross: [.094,.08,.22,253, 8,145,.265],
  kick:  [.195,.11,.31,285,15,449,.36],
  low:   [.105,.08,.20,210, 6,132,.215],
  sweep: [.182,.11,.33,268,12,356,.38],
  air:   [.093,.16,.18,251,11,280,.28],
  grab:  [.106,.05,.42,169,16,490,.52],
  skill: [.127,.19,.42,283,24,660,.53]
};
// Per side. The defaults are the fair rules of Local Versus. Solo play passes its own, see ai.js.
//  dealt   damage multiplier            assist  guard covers every height, with a wider parry
//  first   seconds until a side's first weapon of the round      every  and between later ones
//  steal   a weapon may be taken by the other man
export const versusRules={dealt:[1,1],assist:[true,true],first:[1.8,1.8],every:[4,4],steal:true};
// How far Strike and Grab step in by themselves when the other man is just out of reach.
export const stepIn=130;
// A move picked from the Moves panel is remembered this long. Until then he runs in, waits for an opening and tries again.
export const choiceTime=3;
// Distance at which a weapon jumps into the hand. After `drift` seconds it slides to its man.
export const pickup={radius:92,ready:.42,drift:1};
function soldier(id,side,drop){
  return {id,style:roster[id],side,x:side?205:-205,dir:side?-1:1,y:0,vy:0,vx:0,
    hp:100,trail:100,guard:100,guarding:false,duck:false,parry:0,parryCD:0,
    dodge:0,evade:0,dodgeCD:0,charge:0,ready:false,stun:0,blockStun:0,
    move:null,buffer:null,chain:0,chainLife:0,combo:0,comboTime:0,
    numb:0,limp:0,ruffle:0,weapon:'',uses:0,drop,held:0,charger:'',choice:null,dazed:0,lockout:0,walk:0,foot:0,hurt:0,fallen:false,toss:0,grapple:0,wet:0,win:false};
}
export class Duel {
  constructor(player,emit,rules={}){
    this.player=player;this.emit=emit;this.rules={...versusRules,...rules};
    this.closeAt=[0,0];this.given=[0,0];
    this.score=[0,0];this.round=0;this.startRound();
  }
  startRound(){
    this.f=[soldier(this.player,0,this.rules.first[0]),soldier(1-this.player,1,this.rules.first[1])];
    this.items=[];this.stars=[];
    this.round++;this.phase='ready';this.elapsed=0;this.timer=60;this.freeze=0;
    this.sequence=null;this.winner=-1;this.emit('round');
  }
  step(dt,inputs){
    this.elapsed+=dt;
    if(this.phase==='ready'||this.phase==='fight')for(const f of this.f)this.choose(f,inputs[f.side].tap);
    if(this.phase==='ready'){
      if(this.elapsed>1.38){this.phase='fight';this.elapsed=0;this.emit('fight')}
      return;
    }
    if(this.phase==='over'){
      this.fly(dt);
      if(this.elapsed>.32)for(const f of this.f){
        if(f.win&&this.elapsed>.52)f.move=null;
        this.moveBody(f,dt*.75);
        if(!f.win&&!f.fallen&&this.elapsed>.55&&f.y===0){
          f.fallen=true;this.emit('fall',f);
        }
      }
      if(this.elapsed>2.25){
        if(this.score.includes(2)) this.phase='result';
        else this.startRound();
      }
      return;
    }
    if(this.phase!=='fight')return;
    if(this.sequence){
      const q=this.sequence,def=techniques[q.m.name];
      q.t+=dt;
      if(!q.contact&&q.t>=def.contact){
        q.contact=true;this.emit('contact',q.e,q.m);
      }
      if(q.t>=def.duration){
        this.sequence=null;
        this.strike(q.f,q.e,q.m,true);
        q.f.move=null;q.f.lockout=.85;
        this.checkFinish();
      }
      return;
    }
    this.f.forEach((f,i)=>{
      for(const key of ['light','heavy','jump','dodge','grab','special','weapon',...grid])
        if(inputs[i].tap[key])f.buffer={key,life:.17};
      // A tap to the side behind a raised guard dodges that way.
      if(f.guarding&&(inputs[i].tap.left||inputs[i].tap.right))f.buffer={key:'dodge',life:.17};
      // The two attack buttons are remembered for longer, so an early press still counts.
      for(const key of ['strike','close'])if(inputs[i].tap[key])f.buffer={key,life:.36};
      f.held=inputs[i].held.strike?f.held+dt:0;
    });
    if(this.freeze>0){this.freeze-=dt;return}
    this.timer=Math.max(0,this.timer-dt);
    this.supply(dt);
    const [a,b]=this.f;
    for(const f of this.f){
      const enemy=this.f[1-f.side];
      if(!f.move&&!f.dodge&&!f.stun)f.dir=f.x<enemy.x?1:-1;
      this.act(f,inputs[f.side].held,dt);
      this.moveBody(f,dt);
    }
    // Pass overhead, but keep two grounded stances from occupying one spot.
    const gap=Math.abs(a.x-b.x);
    if(gap<132 && Math.abs(a.y-b.y)<105){
      const [l,r]=a.x<b.x?[a,b]:[b,a];
      l.x=Math.max(-WALL,l.x-(132-gap)/2);
      r.x=Math.min(WALL,l.x+132);l.x=r.x-132;
    }
    // A simultaneous strike trades. Check both active windows before interrupting.
    const hits=this.f.filter(f=>this.connects(f,this.f[1-f.side])).map(f=>[f,f.move]);
    // A strike stuffs a simultaneous grapple. Two techniques break apart.
    if(hits.length===2&&hits.some(([,m])=>techniques[m.name])){
      if(hits.every(([,m])=>techniques[m.name])){
        for(const f of this.f){f.move=null;f.stun=.2;f.vx=-f.dir*350}
        this.emit('parry',a);this.freeze=.065;
      }else{
        const [f,m]=hits.find(([,m])=>!techniques[m.name]);
        this.strike(f,this.f[1-f.side],m);
      }
    }else for(const [f,m] of hits)this.strike(f,this.f[1-f.side],m);
    if(!this.sequence){this.fly(dt);this.checkFinish()}
  }
  // A move picked from the panel replaces the last one. Any other press, or a step back, calls it off.
  choose(f,tap){
    if(tap.pick)f.choice={key:tap.pick,life:choiceTime};
    else if(f.choice&&(['strike','close','block','jump','dodge','grab','special'].some(k=>tap[k])||tap[f.dir>0?'left':'right']))f.choice=null;
  }
  // One weapon at a time for each man. It comes up beside him, and slides to him if he does not fetch it.
  supply(dt){
    for(const f of this.f){
      if(f.weapon||this.items.some(i=>i.side===f.side)||(f.drop-=dt)>0)continue;
      const gap=Math.abs(this.f[1-f.side].x-f.x),kind=weaponOrder[this.given[f.side]++%weaponOrder.length];
      // In front of him if there is room, otherwise at his back. Two weapons never come up side by side.
      let away=f.dir*(gap>(this.items.length||this.rules.steal?520:320)?140:-150);
      if(Math.abs(f.x+away)>WALL-30)away=-away;
      const item={kind,side:f.side,x:f.x+away,y:0,vx:0,dir:1,t:0};
      this.items.push(item);this.emit('pop',item);
    }
    for(const item of this.items){
      item.t+=dt;
      const owner=this.f[item.side],d=owner.x-item.x;
      if(item.t>pickup.drift)item.x+=Math.sign(d)*Math.min(Math.abs(d),(170+240*(item.t-pickup.drift))*dt);
      if(item.t<pickup.ready)continue;
      const man=[owner,this.f[1-item.side]].find((f,i)=>Math.abs(f.x-item.x)<pickup.radius&&(!i||this.rules.steal&&item.t>pickup.drift));
      if(!man)continue;
      item.taken=true;man.weapon=item.kind;man.uses=weapons[item.kind].uses;if(man.charger==='strike'){man.charge=0;man.ready=false}
      this.emit('armed',man,{name:item.kind});
    }
    this.items=this.items.filter(i=>!i.taken);
  }
  spend(f){
    if(--f.uses>0)return;
    f.weapon='';f.uses=0;f.drop=this.rules.every[f.side];this.emit('spent',f);
  }
  // Karaage in flight. It dips toward its target, and a guard raised in time sends it back.
  fly(dt){
    for(const s of this.stars){
      s.t+=dt;s.x+=s.vx*dt;
      const e=this.f[1-s.side],f=this.f[s.side],feet=e.y+floorAt(e.x);
      if(Math.abs(s.x)>WALL+420){s.gone=true;continue}
      if(this.phase!=='fight'||this.sequence)continue;
      s.y+=(feet+(e.duck?150:205)-s.y)*(1-Math.exp(-4*dt));
      if(e.evade||e.toss||Math.abs(s.x-e.x)>58||s.y<feet||s.y>feet+(e.duck?215:300))continue;
      if(e.guarding&&e.parry){
        s.side=e.side;s.vx*=-1.1;s.t=0;e.parry=0;this.freeze=.05;this.emit('parry',e,s.m);continue;
      }
      s.gone=true;this.strike(f,e,{...s.m,dir:Math.sign(s.vx)});
      if(this.freeze)break;
    }
    this.stars=this.stars.filter(s=>!s.gone);
  }
  checkFinish(){
    const [a,b]=this.f;
    if(!a.hp||!b.hp||this.timer===0){
      this.phase='over';this.elapsed=0;this.items=[];
      this.winner=a.hp===b.hp?-1:a.hp>b.hp?0:1;
      if(this.winner>=0)this.score[this.winner]++;
      for(const f of this.f){
        f.win=f.side===this.winner;
        f.guarding=f.duck=f.ready=false;f.charge=f.dodge=0;
        if(!f.win)f.move=null;
        else f.vx=0;
      }
      this.emit('finish',this.f[1-this.winner]||a);
    }
  }
  moveBody(f,dt){
    const wasAir=f.y>0;
    const last=f.x;
    f.x=clamp(f.x+f.vx*dt,-WALL,WALL);
    if(f.y>0||f.vy>0){
      f.vy-=1750*dt;f.y=Math.max(0,f.y+f.vy*dt);
    }
    if(f.y===0){
      f.vy=0;
      if(wasAir){this.emit('land',f);f.toss=0}
      const gravel=floorAt(f.x)>0;
      if(f.stun||this.phase==='over'||f.move&&!f.dodge) f.vx*=Math.exp(-(gravel?9:5)*dt);
      if(Math.abs(f.x)===WALL&&Math.abs(f.vx)>172&&f.stun){
        f.vx*=-.36;f.stun+=.085;this.emit('wall',f);
      }
      f.walk+=Math.abs(f.x-last);
      if(f.walk-f.foot>76){f.foot=f.walk;this.emit('step',f)}
    }
  }
  act(f,held,dt){
    for(const k of ['stun','hurt','blockStun','parry','parryCD','dodge','evade','dodgeCD','comboTime','chainLife','toss','grapple','numb','limp','ruffle','dazed','lockout'])
      f[k]=Math.max(0,f[k]-dt);
    f.trail=Math.max(f.hp,f.trail-(f.hurt?0:30*dt));
    if(!f.comboTime)f.combo=0;
    if(!f.chainLife)f.chain=0;
    if(f.buffer&&(f.buffer.life-=dt)<0)f.buffer=null;
    if(f.choice&&!f.charge&&(f.choice.life-=dt)<0)f.choice=null;
    if(f.stun||f.dodge)return;
    if(f.blockStun){f.vx*=Math.exp(-6*dt);return}
    if(!f.guarding)f.guard=Math.min(100,f.guard+dt*18);
    let key=this.plan(f,f.buffer?.key,held);
    if(key==='light'&&f.numb||techniques[key]&&f.lockout){
      this.emit(key==='light'?'numb':'wait',f);f.buffer=null;key=null;
    }
    if(f.move){
      const m=f.move;
      m.t+=dt;
      if(m.t>=m.start&&!m.swung){
        m.swung=true;this.emit('swing',f,m);
        if(m.name==='skill')f.vx=720*f.dir;
        else if(m.lunge)f.vx=90*f.dir;
        if(m.name==='star'){
          this.stars.push({side:f.side,x:f.x+f.dir*82,y:f.y+floorAt(f.x)+232,vx:f.dir*1120,t:0,m});this.spend(f);
        }
      }else if(m.lunge&&!m.swung)f.vx=m.lunge*f.dir;
      const cancel=m.hit&&['jab','cross','low'].includes(m.name)&&m.t>=m.start+m.active*.8&&
        (key==='heavy'||key==='weapon'||(key==='light'&&m.name==='jab'));
      if(m.t<m.end&&!cancel)return;
      f.move=null;
    }
    const grounded=f.y===0;
    const h=Number(!!held.right)-Number(!!held.left);
    f.duck=!!(grounded&&held.down);
    // Another press calls a picked charge off.
    if(f.charge&&f.charger==='pick'&&!f.choice){f.charge=0;f.ready=false}
    if(f.charge){
      // Picked from the panel, he keeps after the other man while it builds, and lets go when it can land.
      const picked=f.charger==='pick',e=this.f[1-f.side],gap=Math.abs(e.x-f.x);
      f.vx+=((picked&&gap>245?f.dir*f.style.speed*1.15:0)-f.vx)*(1-Math.exp(-14*dt));
      f.charge+=dt;
      if(!f.ready&&f.charge>=f.style.charge){f.ready=true;this.emit('charged',f)}
      // Strike lets go by itself once it is charged and the other man is near enough.
      const near=f.charger!=='special'&&f.ready&&f.charge>f.style.charge+(picked?0:.1)&&gap<(picked?315:340)&&
        !(picked&&(e.guarding||e.y||e.toss||e.evade));
      if((picked||held[f.charger])&&f.charge<(picked?2.4:1.5)&&!near)return;
      this.attack(f,f.ready?'skill':'jab');if(picked)f.move.choice=f.choice;
      f.charge=0;f.ready=false;return;
    }
    if(f.choice&&!f.buffer&&this.follow(f,dt))return;
    if(grounded&&techniques[key]){
      f.duck=false;this.attack(f,key);return;
    }
    if(key==='dodge'&&grounded&&!f.dodgeCD){
      this.dodge(f,h);return;
    }
    if(key==='jump'&&grounded){
      f.vy=674;f.vx=h*(f.limp?133:276);f.buffer=null;f.duck=f.guarding=false;this.emit('leap',f);return;
    }
    if(grounded&&key==='special'){
      this.focus(f,'special',dt);return;
    }
    if(key==='weapon'){
      if(f.weapon&&(grounded||f.weapon==='star'))this.attack(f,f.weapon);
      return;
    }
    // Keep Strike down with empty hands to charge, or with karaage to go on throwing.
    if(held.strike&&!f.buffer&&grounded&&f.held>.26){
      if(f.weapon==='star'){this.attack(f,'star');return}
      if(!f.weapon){this.focus(f,'strike',dt);return}
    }
    if(key==='light'||key==='heavy'||(grounded&&key==='grab')){
      this.attack(f,key==='grab'?'grab':!grounded?'air':key==='light'?
        (f.duck?'low':f.chain===1?'cross':'jab'):(f.duck?'sweep':'kick'));
      return;
    }
    const guard=!!(held.block&&grounded);
    if(guard&&!f.guarding&&!f.parryCD){f.parry=this.rules.assist[f.side]?.2:.117;f.parryCD=.43}
    f.guarding=guard;
    const slope=floorAt(f.x)>0;
    const speed=f.style.speed*(f.limp?.48:1)*(slope?.82:1)*(f.duck?.21:guard?.19:h===f.dir?1:.77);
    const friction=grounded?(slope?26:h?15:7):3.2;
    f.vx+=(speed*h-f.vx)*(1-Math.exp(-dt*friction));
  }
  dodge(f,h=0){
    f.vx=(h||-f.dir)*545;f.evade=.21;f.dodge=.294;f.dodgeCD=.67;
    f.buffer=null;f.guarding=false;this.emit('dodge',f);
  }
  // `charger` is what keeps the charge going: a held button, or a pick from the panel.
  focus(f,charger,dt){
    f.buffer=null;f.guarding=f.duck=f.ready=false;f.charge=dt;f.charger=charger;this.emit('focus',f);
  }
  // Carries out the picked move, never another one. He runs in and waits for an opening. If the blow is stopped or
  // misses, he tries again until it has landed or `choiceTime` is up. True while this decides what he does.
  follow(f,dt){
    const {key,life}=f.choice,e=this.f[1-f.side],kind=techniques[key],name=kind?key:extras[key].move,gap=Math.abs(e.x-f.x);
    const run=()=>{f.guarding=f.duck=false;f.vx+=(f.dir*f.style.speed*(f.limp?1.2:2.1)-f.vx)*(1-Math.exp(-dt*15));return true};
    if(f.y){
      if(name!=='jab'&&name!=='kick')return false;
      f.choice=null;this.attack(f,'air');return true;
    }
    if(name==='dodge'){
      if(f.dodgeCD)return false;
      f.choice=null;this.dodge(f);return true;
    }
    if(name==='jab'&&f.numb){f.choice=null;this.emit('numb',f);return false}
    if(name==='skill'){
      if(gap>330)return run();
      this.focus(f,'pick',dt);return true;
    }
    const seize=kind||name==='grab',reach=kind?kind.reach:moves[name][3];
    if(gap>reach+stepIn*.75)return run();
    // The last moment is always used, so the move he was asked for is seen even if a guard stops it.
    const covered=e.guarding&&!kind?.grab&&name!=='grab'||e.duck&&(name==='flick'||name==='jab');
    if(f.lockout&&kind||e.toss||e.evade||seize&&(e.y||e.stun>.03)||name==='sweep'&&e.y||covered&&life>.35){
      f.guarding=f.duck=false;f.vx*=Math.exp(-14*dt);return true;
    }
    f.duck=name==='sweep';this.attack(f,name);f.move.choice=f.choice;return true;
  }
  // The pick this blow came from is done. One made in the meantime stays.
  settle(f,m){if(m.choice&&m.choice===f.choice)f.choice=null}
  // Turns the two attack buttons into a move that suits the moment. Every other key passes through.
  // `undefined` leaves the press waiting for a better one.
  plan(f,key,held){
    // Crouching, the same two buttons are the low punch and the sweep, also with a weapon in hand.
    if(held.down&&!f.y&&(key==='strike'||key==='close'))return key==='close'||f.numb?'heavy':'light';
    if(key==='strike'){
      if(f.weapon&&(!f.y||f.weapon==='star'))return 'weapon';
      return !f.y&&(f.chain>1||f.numb)?'heavy':f.numb?undefined:'light';
    }
    if(key!=='close')return key;
    const e=this.f[1-f.side],gap=Math.abs(e.x-f.x);
    // Strike throws karaage in the air as well, so Grab keeps the flying kick.
    if(f.y&&f.weapon==='star')return 'light';
    if(f.y||e.stun>.1||e.toss||e.y)return undefined;
    if(f.lockout)return e.guarding&&gap<=moves.grab[3]?'grab':f.numb?'heavy':'light';
    if(e.move&&!e.move.swung&&!e.guarding&&gap<techniques.flick.reach)return 'flick';
    const from=this.closeAt[f.side],fits=k=>!e.guarding||techniques[k].grab;
    for(let i=0;i<closeOrder.length;i++)if(fits(closeOrder[(from+i)%closeOrder.length]))return closeOrder[(from+i)%closeOrder.length];
  }
  attack(f,name){
    const kind=techniques[name],arm=weapons[name],asked=f.buffer?.key||f.choice&&'pick';
    const [start,active,recovery,reach,damage,force,stun]=kind?
      [kind.start,.062,.30,kind.reach,kind.damage,kind.force,kind.stun]:arm?
      [arm.start,arm.active,arm.recovery,arm.reach,arm.damage,arm.force,arm.stun]:moves[name],s=f.style.tempo;
    let first=start*s,lunge=0;
    if(['strike','close','pick'].includes(asked)&&!f.y&&name!=='star'&&name!=='skill'){
      const short=Math.min(stepIn,Math.abs(this.f[1-f.side].x-f.x)-reach+26);
      if(short>0){first=Math.max(first,short/780);lunge=short/first}
      if(kind&&asked==='close')this.closeAt[f.side]=(closeOrder.indexOf(name)+1)%closeOrder.length;
    }
    f.move={name,t:0,start:first,active,end:first+(active+recovery)*s,reach,damage,force,stun,lunge};
    f.guarding=false;f.buffer=null;
    if(!f.y)f.vx=f.dir*(name==='cross'?190:name==='grab'?102:name==='skill'?0:83);
    if(name==='skill')this.emit('special',f);
  }
  connects(f,e){
    const m=f.move;
    if(!m||m.spent||m.name==='star'||m.t<m.start||m.t>m.start+m.active||e.evade||e.toss)return false;
    const dx=(e.x-f.x)*f.dir,dy=e.y+floorAt(e.x)-f.y-floorAt(f.x);
    if(dx<0||dx>m.reach)return false;
    if(techniques[m.name])return e.y===0&&!e.stun&&!(e.duck&&m.name==='flick');
    if(m.name==='grab')return e.y===0&&!e.stun;
    if(m.name==='beef')return Math.abs(dy)<200;
    if((m.name==='jab'||m.name==='cross')&&e.duck&&!e.guarding)return false;
    if(m.name==='sweep'||m.name==='low')return dy<52;
    return dy<166&&dy> (e.duck?-83:-144);
  }
  strike(f,e,m,releasing=false){
    const kind=techniques[m.name],beef=m.name==='beef',star=m.name==='star',dir=m.dir||f.dir;
    m.spent=true;
    if(beef)this.spend(f);
    const grab=m.name==='grab', heavy=m.damage>=11;
    const blocked=!releasing&&e.guarding&&!kind?.grab&&!grab&&
      (this.rules.assist[e.side]||(m.name!=='sweep'||e.duck)&&(m.name!=='air'||!e.duck));
    if(blocked&&e.parry){
      f.move=null;f.stun=.43;f.vx=-f.dir*290;f.hurt=.15;
      e.parry=0;e.guard=Math.min(100,e.guard+23);
      this.freeze=.095;this.emit('parry',e,m);return;
    }
    if(blocked){
      e.guard=Math.max(0,e.guard-m.damage*2.1);
      if(e.guard>0){
        e.blockStun=.128;e.vx=dir*m.force*.6;
        e.hp=Math.max(1,e.hp-(heavy?2:0));
        this.freeze=.04;this.emit('block',e,m);return;
      }
      e.guard=45;this.emit('break',e,m);
    }
    if(kind&&!releasing){
      this.sequence={f,e,m,t:0,contact:false};this.settle(f,m);
      e.dir=-f.dir;f.vx=e.vx=0;e.move=e.buffer=null;
      e.blockStun=e.dodge=e.charge=e.parry=0;
      e.duck=e.guarding=e.ready=false;
      this.emit('technique',f,m);return;
    }
    m.hit=true;if(!releasing)this.settle(f,m);
    if(kind){
      if(m.name==='wet')e.dazed=.69;
      if(m.name==='dead')e.numb=3.2;
      if(m.name==='horse')e.limp=3.2;
      if(m.name==='noogie'||m.name==='hair')e.ruffle=6;
      if(m.name==='wedgie'){e.y=34;e.vy=175}
      if(m.name==='hair'){e.vy=98}
    }
    f.chain=m.name==='jab'?1:m.name==='cross'?2:0;f.chainLife=.435;
    f.combo++;f.comboTime=m.stun+.18;
    const damage=Math.max(1,Math.round(m.damage*f.style.power*this.rules.dealt[f.side]*Math.max(.63,1-.09*(f.combo-1))));
    e.hp=Math.max(0,e.hp-damage);e.wet=Math.min(1,e.wet+damage*.015);
    e.combo=e.comboTime=e.charge=e.chain=e.dodge=e.parry=e.blockStun=0;
    e.move=e.buffer=null;e.duck=e.guarding=e.ready=false;
    e.vx=dir*m.force;e.hurt=.15;e.stun=blocked?.57:m.stun;
    if(grab){e.toss=.48;e.vy=386;f.grapple=.26}
    else if(beef){e.toss=.48;e.vy=402}
    else if(m.name==='skill'||m.name==='sweep'){e.vy=226}
    if(Math.abs(e.x)>WALL-40&&!star)f.vx=-f.dir*170;
    this.freeze=kind?.032:beef?.15:star?.03:heavy?.083:.05;this.emit(kind?'release':grab?'throw':'hit',e,m);
  }
}
