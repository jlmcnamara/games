import {Renderer,ellipse,TAU} from './render.js';
import {techniques,weapons} from './techniques.js';
import {clamp,floorAt} from './combat.js';

const easeAt=(t,a,b)=>{const p=clamp((t-a)/(b-a),0,1);return p*p*(3-2*p)};
function line(c,points,color,width){
  c.strokeStyle=color;c.lineWidth=width;c.lineCap='round';c.beginPath();
  points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.stroke();
}
function flare(c,x,y,amount,wet=false){
  if(amount<=0)return;
  c.save();c.translate(x,y);c.globalAlpha*=Math.min(1,amount*2);
  const color=wet?'#bdeaff':'#ffdf98';
  for(let j=0;j<11;j++){
    c.rotate(TAU/11);
    const d=12+(1-amount)*27;
    if(wet)ellipse(c,d,0,4*amount,1.7,color);
    else{
      c.fillStyle=j%2?color:'#fff7da';c.beginPath();c.moveTo(d,-1.4);
      c.lineTo(d+amount*(j%3?22:40),0);c.lineTo(d,1.4);c.fill();
    }
  }
  c.restore();
}
// The punching pose supplies a shoulder, two forearm sections and a gloved hand.
// Only the band that holds the arm is removed. Keep the pouches, hip and forward leg intact.
Object.assign(Renderer.prototype,{
  torso(id){
    const {c}=this,cell=this.art.boxes[id].punch;
    const k=cell.size/cell.h,[sx,sy]=this.art.arms[id].shoulder,x=(sx-cell.foot)*k,y=(sy-cell.h)*k;
    // The sleeve ends in a round shoulder that the arm turns on.
    ellipse(c,x,y,16.4,16.4,'#15140f');ellipse(c,x,y,15.2,15.2,id?'#38383c':'#4b4a39');
    c.save();c.beginPath();c.arc(x,y,18,0,TAU);c.rect(-150,-340,150+x,134);c.rect(-150,-206,300,209);c.clip();
    this.sprite(id,'punch');c.restore();
  },
  arm(id,x,y,tx,ty,hand='fist',twist=0,bend=1){
    const {c}=this,s=this.art.boxes[id].punch;
    const {shoulder:[sx,sy],elbow:[ex,ey],wrist:[wx,wy],fist:[fx,fy]}=this.art.arms[id];
    const a=Math.atan2(ty-y,tx-x),d=Math.hypot(tx-x,ty-y);
    const curl=bend*clamp((122-d)*.36,1,34);
    const mx=x+(tx-x)*.47-Math.sin(a)*curl,my=y+(ty-y)*.47+Math.cos(a)*curl;
    const part=(u,v,to,tv,ax,ay,bx,by,margin,thick,lower=false)=>{
      const rot=Math.atan2(by-ay,bx-ax)-Math.atan2(tv-v,to-u);
      const len=Math.hypot(bx-ax,by-ay)/Math.hypot(to-u,tv-v);
      c.save();c.translate(ax,ay);c.rotate(rot);
      // Blend both crops through a rounded elbow so a flexed arm has no cut edge.
      if(lower){
        c.beginPath();c.arc(0,0,11,0,TAU);c.moveTo(0,-11);c.lineTo(19,-25);c.lineTo(210,-25);c.lineTo(210,25);c.lineTo(19,25);c.lineTo(0,11);c.closePath();c.clip();
      }
      else{c.beginPath();c.arc(9,0,17,0,TAU);c.rect(9,-27,210,54);c.clip()}
      c.scale(len,thick);
      c.drawImage(this.art.sheets[id],s.x+u-margin,s.y+v-26,to-u+margin+2,51,-margin,-26,to-u+margin+2,51);
      c.restore();
    };
    part(sx,sy,ex,ey,x,y,mx,my,8,.9);
    if(curl>8)ellipse(c,mx,my,11.7,11.7,'#674936');
    ellipse(c,mx,my-1,11.4,11.1,'#bd9070');
    part(ex-7,ey,wx,wy,mx,my,tx,ty,14,.91,true);
    c.save();c.translate(tx,ty);c.rotate(a+twist);
    c.drawImage(this.art.sheets[id],s.x+wx-3,s.y+fy-21,s.w-wx+3,42,-3,-20,(s.w-wx+3)*.92,39);
    if(hand==='point'||hand==='open'||hand==='flick'){
      const open=hand==='open';
      for(let j=0;j<(open?4:1);j++){
        const base=hand==='flick'?-5:-8+j*5;
        const tip=open?40-(j-1)**2:46;
        const path=[[17,base+1],[28,base-1],[tip,base+(open?(j-1.5)*1.8:-2)]];
        line(c,path,'#301e19',6.7);line(c,path,'#cb9b7a',4.8);
        line(c,[[29,base-2],[tip-2,path[2][1]-1]],'#f5cfaa',1.15);
        line(c,[[15,base+2],[25,base]],'#19191b',6);
      }
      if(hand==='point'){
        ellipse(c,44,-6,1.9,3.4,'#98d8ef');ellipse(c,44,-7,1,.9,'#fff');
      }
    }
    c.restore();
  },
  tousle(x,y,z){
    const {c}=this;c.save();c.translate(x,y);c.scale(z,z);
    for(let i=0;i<9;i++){
      const u=i*4-21,r=(i*7)%11;
      c.beginPath();c.moveTo(u,6);c.quadraticCurveTo(u-2,-8,u+r-11,-12-r);
      c.quadraticCurveTo(u+9,-7,u+5,5);c.fillStyle=i%2?'#dec8a6':'#bc9f7b';c.fill();
      c.strokeStyle='#69523a';c.lineWidth=.74;c.stroke();
    }
    c.restore();
  },
  belt(x,y,hx,hy,id){
    const {c}=this;
    // The stitched waistband is pulled up from the back of the trousers.
    c.beginPath();c.moveTo(x-17,y+8);c.quadraticCurveTo(x-20,y-11,hx-6,hy-6);
    c.lineTo(hx+11,hy-3);c.quadraticCurveTo(x+11,y-14,x+26,y+1);
    c.lineTo(x+23,y+8);c.closePath();
    c.fillStyle=id?'#39373a':'#595344';c.strokeStyle='#130f0d';c.lineWidth=2.5;c.fill();c.stroke();
    line(c,[[x-16,y+3],[hx,hy-2],[hx+7,hy-2],[x+17,y+3]],'#171416',7);
    line(c,[[x-16,y],[hx,hy-5],[hx+7,hy-5],[x+17,y]],'#b59b72',1.4);
    line(c,[[x-9,y+4],[hx+4,hy+4],[x+1,y+3]],'#292425',2);
    c.setLineDash([2,3]);line(c,[[x-13,y+3],[hx+1,hy],[x+14,y+4]],'#a0845c',1);c.setLineDash([]);
  },
  pair(q){
    if(weapons[q.m.name])return this.weaponPair(q);
    const {c}=this,{m,f,e,t}=q,k=m.name,def=techniques[k];
    const frames=this.art.clips[f.id][k];
    if(frames){
      const frame=frames[Math.min(frames.length-1,Math.floor(t*frames.length/def.duration))];
      c.save();c.translate((f.x+e.x)/2,4-floorAt((f.x+e.x)/2));c.scale(f.dir,1);
      this.sprite(f.id,frame);c.restore();return;
    }
    const wet=k==='wet',belt=k==='wedgie',burn=k==='burn',hair=k==='hair',rub=k==='noogie';
    const dir=f.dir,hit=def.contact;
    const arrive=easeAt(t,0,.11),lift=easeAt(t,.21,.46)*(1-easeAt(t,.61,.87));
    const reach=easeAt(t,wet?.38:0,wet?.62:Math.min(hit,.2));
    const recoil=easeAt(t,hit,hit+.1),rubTime=Math.sin(t*43);
    // Long-lens replays stand the pair slightly further apart so a bent arm stays clear of the head.
    const room=q.replay?hair?40:rub?12:0:0;
    const gap0=Math.abs(f.x-e.x),gap=gap0+((belt?181:burn?219:wet?195:192)+room-gap0)*arrive;
    const target=gap+(belt?lift*9:hair?-42*lift:rub?-18*arrive:recoil*(k==='belly'?29:wet?3:11));
    const y=floorAt(f.x)-floorAt(e.x)-(belt?lift*53:0);
    const sy=1-(hair?.25*lift:rub?.14*arrive:k==='horse'?.09*recoil:0);
    const tilt=belt?.3*lift:hair?.23*lift:rub?.15*arrive:wet?-.05*recoil:-.10*recoil;
    c.save();c.translate((f.x+e.x)/2-dir*gap/2,4-floorAt(f.x));c.scale(dir,1);
    c.save();c.translate(target,y);c.scale(belt?1:-1,sy);c.translate(0,-157);c.rotate(tilt);c.translate(0,157);
    if(burn)this.sprite(e.id,'punch');
    else this.sprite(e.id,'idle');
    this.drips(e,burn?'punch':'idle');
    if(rub&&t>.19)this.tousle(9,-289,1+.19*rubTime);
    c.restore();
    if(wet&&t<.38){
      c.save();c.translate(6,0);c.rotate(.017*Math.sin(t*10));
      this.sprite(f.id,'lick');
      const dx=f.id?17:14,dy=f.id?-266:-265;
      line(c,[[dx-4,dy],[dx+2,dy+1],[dx+5+Math.sin(t*9)*2,dy+3]],'#501f1d',3.2);
      line(c,[[dx-3,dy],[dx+5+Math.sin(t*9)*2,dy+3]],'#bf7164',1.9);
      ellipse(c,dx+6,dy+6+Math.max(0,t-.26)*100,1.55,2.5,'#bfe3fe');
      c.restore();c.restore();return;
    }
    const crouch=k==='horse'?.21*reach:belt?.095*(1-lift):0;
    const sh=f.id?37:48,shift=k==='horse'?36*reach:burn?0:belt?7:24*reach;
    c.save();c.transform(1,0,-shift/236,1-crouch,0,0);
    this.torso(f.id);
    c.restore();
    const ax=sh+shift,ay=-236*(1-crouch);
    let hx=target-32,hy=y-181,hand='fist',turn=0;
    if(belt){
      const bx=target-32,by=y-163;
      hx=bx-7-48*lift;hy=by-4-78*lift;
      this.belt(bx,by,hx,hy,e.id);
    }else if(burn){
      const twist=Math.sin(t*25);
      const fy=y-236;
      this.arm(f.id,ax,ay,108,fy+3*twist,'fist',-.53*twist);
      this.arm(f.id,-44,-218,69,fy-3*twist,'fist',.53*twist);
      for(let i=0;i<2;i++){
        c.strokeStyle='#ffe1a3';c.lineWidth=1.7;
        c.beginPath();c.ellipse(i?132:91,fy,9,25,.17,twist+i*3.14,twist+i*3.14+3.4);c.stroke();
      }
      flare(c,90,fy,1-Math.abs(t-hit)*9);
      c.restore();return;
    }else if(wet){
      hx=target-(e.id?2:0);hy=y-269;hand='point';
    }else if(hair||rub){
      const headX=target-10-134*tilt,headY=y-294*sy;
      hx=headX+(hair?-24*lift:rubTime*11);
      hy=headY+(hair?-32*lift:-9+Math.cos(t*43)*3);
      if(hair){
        for(let j=0;j<13;j++){
          const u=headX+j*2.5-16;
          line(c,[[u,headY+9],[u-6,headY-3],[hx+j-6,hy]],['#695338','#ceba92','#edd3ac'][j%3],2.6);
        }
      }
    }else if(k==='horse'){hx=target-54;hy=y-105}
    else if(k==='dead'){hx=target+29;hy=y-211}
    else if(k==='flick'){hx=target-31;hy=y-280;hand='flick';turn=(1-reach)*.9-.5*recoil}
    else if(k==='belly'){hx=target-32;hy=y-184;hand='open'}
    const extended=hand!=='fist',len=extended?45:21;
    const ang=Math.atan2(hy-ay,hx-ax),off=extended&&hand!=='open'?9:0;
    const tx=hx-len*Math.cos(ang)-off*Math.sin(ang),ty=hy-len*Math.sin(ang)+off*Math.cos(ang);
    const amt=belt?easeAt(t,0,.17):reach;
    this.arm(f.id,ax,ay,ax+36+(tx-ax-36)*amt,ay+23+(ty-ay-23)*amt,hand,turn);
    if(wet&&t>.61){
      const rad=8+(t-.61)*69;
      c.strokeStyle='#e1f7ff';c.lineWidth=1.4;c.beginPath();c.arc(hx,hy,rad,-1.83,1.98);c.stroke();
    }
    flare(c,hx,hy,1-Math.abs(t-hit)*10,wet);
    c.restore();
  }
});
