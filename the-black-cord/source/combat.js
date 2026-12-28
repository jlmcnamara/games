import {techniques,grid} from './techniques.js';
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
function soldier(id,side){
  return {id,style:roster[id],side,x:side?205:-205,dir:side?-1:1,y:0,vy:0,vx:0,
    hp:100,trail:100,guard:100,guarding:false,duck:false,parry:0,parryCD:0,
    dodge:0,evade:0,dodgeCD:0,charge:0,ready:false,stun:0,blockStun:0,
    move:null,buffer:null,chain:0,chainLife:0,combo:0,comboTime:0,
    numb:0,limp:0,ruffle:0,dazed:0,lockout:0,walk:0,foot:0,hurt:0,fallen:false,toss:0,grapple:0,wet:0,win:false};
}
export class Duel {
  constructor(player,emit){
    this.player=player;this.emit=emit;
    this.score=[0,0];this.round=0;this.startRound();
  }
  startRound(){
    this.f=[soldier(this.player,0),soldier(1-this.player,1)];
    this.round++;this.phase='ready';this.elapsed=0;this.timer=60;this.freeze=0;
    this.sequence=null;this.winner=-1;this.emit('round');
  }
  step(dt,inputs){
    this.elapsed+=dt;
    if(this.phase==='ready'){
      if(this.elapsed>1.38){this.phase='fight';this.elapsed=0;this.emit('fight')}
      return;
    }
    if(this.phase==='over'){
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
      for(const key of ['light','heavy','jump','dodge','grab','special',...grid])
        if(inputs[i].tap[key])f.buffer={key,life:.17};
    });
    if(this.freeze>0){this.freeze-=dt;return}
    this.timer=Math.max(0,this.timer-dt);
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
    if(!this.sequence)this.checkFinish();
  }
  checkFinish(){
    const [a,b]=this.f;
    if(!a.hp||!b.hp||this.timer===0){
      this.phase='over';this.elapsed=0;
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
    if(f.stun||f.dodge)return;
    if(f.blockStun){f.vx*=Math.exp(-6*dt);return}
    if(!f.guarding)f.guard=Math.min(100,f.guard+dt*18);
    let key=f.buffer?.key;
    if(key==='light'&&f.numb||techniques[key]&&f.lockout){
      this.emit(key==='light'?'numb':'wait',f);f.buffer=null;key=null;
    }
    if(f.move){
      const m=f.move;
      m.t+=dt;
      if(m.t>=m.start&&!m.swung){
        m.swung=true;this.emit('swing',f,m);
        if(m.name==='skill')f.vx=720*f.dir;
      }
      const cancel=m.hit&&['jab','cross','low'].includes(m.name)&&m.t>=m.start+m.active*.8&&
        (key==='heavy'||(key==='light'&&m.name==='jab'));
      if(m.t<m.end&&!cancel)return;
      f.move=null;
    }
    const grounded=f.y===0;
    const h=Number(!!held.right)-Number(!!held.left);
    f.duck=!!(grounded&&held.down);
    if(f.charge){
      f.vx*=Math.exp(-14*dt);
      f.charge+=dt;
      if(!f.ready&&f.charge>=f.style.charge){f.ready=true;this.emit('charged',f)}
      if(held.special&&f.charge<1.5)return;
      this.attack(f,f.ready?'skill':'jab');
      f.charge=0;f.ready=false;return;
    }
    if(grounded&&techniques[key]){
      f.duck=false;this.attack(f,key);return;
    }
    if(key==='dodge'&&grounded&&!f.dodgeCD){
      f.vx=(h||-f.dir)*545;f.evade=.21;f.dodge=.294;f.dodgeCD=.67;
      f.buffer=null;f.guarding=false;this.emit('dodge',f);return;
    }
    if(key==='jump'&&grounded){
      f.vy=674;f.vx=h*(f.limp?133:276);f.buffer=null;f.duck=f.guarding=false;this.emit('leap',f);return;
    }
    if(grounded&&key==='special'){
      f.buffer=null;f.guarding=f.duck=false;f.charge=dt;this.emit('focus',f);return;
    }
    if(key==='light'||key==='heavy'||(grounded&&key==='grab')){
      this.attack(f,key==='grab'?'grab':!grounded?'air':key==='light'?
        (f.duck?'low':f.chain===1?'cross':'jab'):(f.duck?'sweep':'kick'));
      return;
    }
    const guard=!!(held.block&&grounded);
    if(guard&&!f.guarding&&!f.parryCD){f.parry=.117;f.parryCD=.43}
    f.guarding=guard;
    const slope=floorAt(f.x)>0;
    const speed=f.style.speed*(f.limp?.48:1)*(slope?.82:1)*(f.duck?.21:guard?.19:h===f.dir?1:.77);
    const friction=grounded?(slope?26:h?15:7):3.2;
    f.vx+=(speed*h-f.vx)*(1-Math.exp(-dt*friction));
  }
  attack(f,name){
    const kind=techniques[name];
    const [start,active,recovery,reach,damage,force,stun]=kind?
      [kind.start,.062,.30,kind.reach,kind.damage,kind.force,kind.stun]:moves[name],s=f.style.tempo;
    f.move={name,t:0,start:start*s,active,end:(start+active+recovery)*s,reach,damage,force,stun};
    f.guarding=false;f.buffer=null;
    if(!f.y)f.vx=f.dir*(name==='cross'?190:name==='grab'?102:name==='skill'?0:83);
    if(name==='skill')this.emit('special',f);
  }
  connects(f,e){
    const m=f.move;
    if(!m||m.spent||m.t<m.start||m.t>m.start+m.active||e.evade||e.toss)return false;
    const dx=(e.x-f.x)*f.dir,dy=e.y+floorAt(e.x)-f.y-floorAt(f.x);
    if(dx<0||dx>m.reach)return false;
    if(techniques[m.name])return e.y===0&&!e.stun&&!(e.duck&&m.name==='flick');
    if(m.name==='grab')return e.y===0&&!e.stun;
    if((m.name==='jab'||m.name==='cross')&&e.duck&&!e.guarding)return false;
    if(m.name==='sweep'||m.name==='low')return dy<52;
    return dy<166&&dy> (e.duck?-83:-144);
  }
  strike(f,e,m,releasing=false){
    const kind=techniques[m.name];
    m.spent=true;
    const grab=m.name==='grab', heavy=m.damage>=11;
    const blocked=!releasing&&e.guarding&&!kind?.grab&&!grab&&(m.name!=='sweep'||e.duck)&&(m.name!=='air'||!e.duck);
    if(blocked&&e.parry){
      f.move=null;f.stun=.43;f.vx=-f.dir*290;f.hurt=.15;
      e.parry=0;e.guard=Math.min(100,e.guard+23);
      this.freeze=.095;this.emit('parry',e,m);return;
    }
    if(blocked){
      e.guard=Math.max(0,e.guard-m.damage*2.1);
      if(e.guard>0){
        e.blockStun=.128;e.vx=f.dir*m.force*.6;
        e.hp=Math.max(1,e.hp-(heavy?2:0));
        this.freeze=.04;this.emit('block',e,m);return;
      }
      e.guard=45;this.emit('break',e,m);
    }
    if(kind&&!releasing){
      this.sequence={f,e,m,t:0,contact:false};
      e.dir=-f.dir;f.vx=e.vx=0;e.move=e.buffer=null;
      e.blockStun=e.dodge=e.charge=e.parry=0;
      e.duck=e.guarding=e.ready=false;
      this.emit('technique',f,m);return;
    }
    m.hit=true;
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
    const damage=Math.round(m.damage*f.style.power*Math.max(.63,1-.09*(f.combo-1)));
    e.hp=Math.max(0,e.hp-damage);e.wet=Math.min(1,e.wet+damage*.015);
    e.combo=e.comboTime=e.charge=e.chain=e.dodge=e.parry=e.blockStun=0;
    e.move=e.buffer=null;e.duck=e.guarding=e.ready=false;
    e.vx=f.dir*m.force;e.hurt=.15;e.stun=blocked?.57:m.stun;
    if(grab){e.toss=.48;e.vy=386;f.grapple=.26}
    else if(m.name==='skill'||m.name==='sweep'){e.vy=226}
    if(Math.abs(e.x)>WALL-40)f.vx=-f.dir*170;
    this.freeze=kind?.032:heavy?.083:.05;this.emit(kind?'release':grab?'throw':'hit',e,m);
  }
}
