import {techniques} from './techniques.js';
import {clamp,floorAt} from './combat.js';

export const TAU=Math.PI*2;
export function ellipse(c,x,y,rx,ry,color){
  c.fillStyle=color;c.beginPath();c.ellipse(x,y,rx,ry,0,0,TAU);c.fill();
}
export function gradient(c,y,h,stops){
  const g=c.createLinearGradient(0,y,0,y+h);
  for(const [at,color] of stops)g.addColorStop(at,color);
  return g;
}
export function layer(w,h){
  const el=document.createElement('canvas');el.width=w;el.height=h;return el.getContext('2d');
}
export function rng(seed){
  return ()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
}
function inkSun(){
  const s=layer(600,600),r=rng(3);
  s.fillStyle=gradient(s,66,485,[[0,'#e43f29'],[.6,'#bb231b'],[1,'#541713']]);
  s.beginPath();s.arc(300,300,247,0,TAU);s.fill();
  for(let n=0;n<130;n++){
    const a=r()*TAU;
    s.strokeStyle=n%3?'#ac211790':'#ef482b94';s.lineWidth=r()*5+.3;
    s.beginPath();s.arc(300,300,241+r()*22,a,a+r()*.85);s.stroke();
  }
  for(let n=0;n<1050;n++){
    const a=r()*TAU,d=242+r()**4*55;
    ellipse(s,300+Math.cos(a)*d,300+Math.sin(a)*d,r()*2.7,r()*2.3,'#df311dc0');
  }
  s.globalCompositeOperation='destination-out';
  for(let n=0;n<6500;n++){
    const x=r()*600,y=r()*600;
    ellipse(s,x,y,r()**4*6+.3,.24+r()*.75,'#0006');
  }
  return s.canvas;
}
export class Renderer {
  constructor(canvas,art){
    this.canvas=canvas;this.c=canvas.getContext('2d',{alpha:false});this.art=art;
    this.time=0;this.fx=[];this.shake=0;this.flash=0;this.burst=0;this.cam=0;this.zoom=0;
    this.sun=inkSun();const r=rng(89);
    this.specks=Array.from({length:window.__arcadeGL?.lite?62:120},()=>[r(),r(),r(),r()]);
    const tex=layer(164,164);
    for(let i=0;i<8200;i++) {
      tex.fillStyle=i%2?'#fff2':'#0003';tex.fillRect(r()*164,r()*164,1,1);
    }
    this.grain=this.c.createPattern(tex.canvas,'repeat');
  }
  resize(){
    this.w=innerWidth;this.h=innerHeight;this.portrait=this.w/this.h<.94;
    this.dpr=Math.min(devicePixelRatio||1,Math.sqrt(2350000/(this.w*this.h)),2);
    // Reallocating clears the surface. Commit both dimensions at the start of a
    // painted frame, even if a second resize arrives after orientation change.
    this.nextW=Math.round(this.w*this.dpr);this.nextH=Math.round(this.h*this.dpr);
    this.padH=document.getElementById('pads').getBoundingClientRect().height;
    this.zoom=0;
  }
  frame(dt){
    if(this.canvas.width!==this.nextW)this.canvas.width=this.nextW;
    if(this.canvas.height!==this.nextH)this.canvas.height=this.nextH;
    this.time+=dt;
    this.shake=Math.max(0,this.shake-dt*68);
    this.flash=Math.max(0,this.flash-dt*2.4);
    this.burst=Math.max(0,this.burst-dt);
    const c=this.c;
    c.setTransform(this.dpr,0,0,this.dpr,0,0);
    c.fillStyle='#111619';c.fillRect(0,0,this.w,this.h);
    for(let i=this.fx.length-1;i>=0;i--){
      const p=this.fx[i];p.age+=dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=p.gravity*dt;
      if(p.age>p.life||p.y>14)this.fx.splice(i,1);
    }
  }
  vignette(height,opacity=.76){
    const {c,w}=this;
    c.save();c.scale(w,height);
    const g=c.createRadialGradient(.5,.4,.21,.5,.4,.76);
    g.addColorStop(0,'#040a0c00');g.addColorStop(1,'rgba(3,6,8,'+opacity+')');
    c.fillStyle=g;c.fillRect(0,0,1,1);c.restore();
  }
  atmosphere(h,accent){
    const {c,w,time}=this;
    for(const [u,v,s,f] of this.specks){
      const x=((u+time*.013*s)%1)*w,y=((v+100-time*.033*(s+.33))%1)*h;
      const size=(.45+s*s*1.6)*Math.min(w/640,h/720);
      c.globalAlpha=(.3+.24*Math.sin(time*.8+f*120))*Math.min(1,(h-y)/58);
      if(accent&&s>.55){
        ellipse(c,x,y,size*2.5,size*1.9,'#fa36182f');
        ellipse(c,x,y,size*1.33,size*.64,'#ff6931');
      }else ellipse(c,x,y,size,size*.65,'#f5e7cb');
    }
    c.globalAlpha=1;
  }
  scenery(z=1,u=.5,v=.5,h=this.h){
    const {c,w}=this;
    const scale=Math.max(w/1280,h/720)*z;
    const x=clamp(w*.5-u*1280*scale,w-1280*scale,0);
    const y=clamp(h*.5-v*720*scale,h-720*scale,0);
    c.drawImage(this.art.bg,x,y,1280*scale,720*scale);
  }
  sprite(id,pose,x=0,y=0,tilt=0){
    const cell=this.art.boxes[id][pose];
    const {c}=this,{x:u,y:v,w,h,size,foot,flip}=cell;
    const s=size/h;
    c.save();c.translate(x,y);c.scale(flip?-s:s,s);
    // Pivot around the hips. The soles keep their ground contact.
    c.translate(0,-h*.5);c.rotate(tilt);c.translate(0,h*.5);
    c.drawImage(this.art.sheets[id],u,v,w,h,-foot,-h,w,h);
    c.restore();
  }
  portraitArt(id,x,y,s,dir){
    const {c,time}=this;
    c.save();c.translate(x,y);c.scale(-dir*s,s);
    c.translate(id?-324:-325,id?-195:-191);
    c.drawImage(this.art.faces,id*640,0,640,720,0,0,640,720);
    const amount=.6+.4*Math.sin(time*2.5+id);
    for(const [u,v] of (id?[[324,195],[234,211]]:[[325,191],[235,206]])){
      const glow=c.createRadialGradient(u,v,0,u,v,11);
      glow.addColorStop(0,id?'#87ffbe66':'#99d8ff6b');glow.addColorStop(1,'#d9ffff00');
      ellipse(c,u,v,11,5,glow);
      ellipse(c,u+2+amount,v-2,1+amount,.98+amount,'#fcfffe');
      ellipse(c,u-3,v+1,.8,.7,'#bfeef6');
    }
    if(!id){
      // Follow the painted strings of clay all the way down the vest.
      for(let i=0;i<7;i++){
        const k=(time*(.49+i*.016)+i*.293)%1;
        const a=[157,164,172,177,188,195,204][i],b=[366,419,465,379,339,386,334][i];
        const len=19+89*k,fall=280*Math.max(0,k-.7)**2*6;
        const x=a-5*k,y=b+len;
        c.beginPath();c.moveTo(a-2,b);c.lineTo(x-1,y);c.lineTo(x+1,y);c.lineTo(a+3,b);
        c.fillStyle='#39200ef5';c.fill();
        ellipse(c,x,y,2.1,3.2,'#512f1a');
        ellipse(c,x,y+fall,2.2+k*1.1,4+2*k,'#392010');
        ellipse(c,x-.83,y+fall-1,.72,1.6,'#d3a470');
        ellipse(c,a+1,b+8,.65,4,'#bc8856ab');
      }
    }
    c.restore();
  }
  title(selected=-1){
    const {c,w,h,time,portrait:port}=this;
    this.scenery(1.045+.008*Math.sin(time*.23),.5,.5);
    c.fillStyle='#0d182150';c.fillRect(0,0,w,h);
    const size=port?Math.min(w/695,h/1250):Math.min(w/1090,h/610);
    for(let i=0;i<2;i++){
      const dir=1-2*i,x=port?w*(i?.772:.228):w*.5-dir*(.316*w);
      const y=(port?.204:.374)*h+Math.sin(time*1.4+2*i)*size*2;
      c.globalAlpha=selected<0||i===selected?1:.65;
      this.portraitArt(i,x,y,size,dir);
    }
    c.globalAlpha=1;
    const mid=c.createRadialGradient(.5*w,h*.6,0,w*.5,h*.6,Math.min(w*.33,h*.64));
    mid.addColorStop(0,'#060a0ef2');mid.addColorStop(.54,'#0b11158a');mid.addColorStop(1,'#0d101400');
    c.fillStyle=mid;c.fillRect(0,0,w,h);
    c.fillStyle=gradient(c,0,h,[[0,'#07090ce8'],[port?.123:.235,'#080b0e00'],[port?.31:.56,'#080b0e00'],
      [port?.48:.93,'#080b0edf'],[1,'#040709']]);
    c.fillRect(0,0,w,h);this.vignette(h,.55);
    if(selected<0){
      const d=port?Math.min(w*.81,h*.371):Math.min(w*.317,h*.504);
      c.save();c.translate(w*.5,h*(port?.444:.319));c.rotate(-.16+Math.sin(time*.13)*.034);
      c.globalAlpha=.92;c.drawImage(this.sun,-d/2,-d/2,d,d);c.restore();
    }
    c.globalAlpha=.26;c.fillStyle=this.grain;c.fillRect(0,0,w,h);c.globalAlpha=1;
    this.atmosphere(h,true);
  }
  event(type,f,m){
    if(type==='round'){this.fx=[];this.zoom=0;this.cam=0;this.burst=0;return}
    if(!f)return;
    const hit=['hit','throw','block','parry','wall','finish'].includes(type),beef=m?.name==='beef',star=m?.name==='star';
    const sparking=['charged','special','parry','armed'].includes(type);
    const floor=-floorAt(f.x);
    if(type==='contact'){this.shake=5;this.flash=.08}
    if(type==='pop')this.shake=Math.max(this.shake,3);
    if(type==='special'){this.cutin=f;this.burst=.48;this.shake=4;this.flash=.15}
    if(hit){
      this.shake=type==='finish'?13:type==='block'?3:beef?15:star?3:m?.damage>10?9:5;
      this.flash=type==='finish'?.38:beef&&type==='hit'?.2:star?.03:.104;
    }
    if(hit||sparking){
      const color=type==='parry'||type==='block'?'#a0dbff':type==='armed'?'#ffd071':sparking?'#ff5428':'#ffc16c';
      const height=m?.name==='sweep'?86:f.duck||m?.name==='low'?148:m?.name==='kick'?252:225;
      const x=f.x+f.dir*(m?.name==='kick'?38:48),y=floor-f.y-height;
      for(let i=0;i<26;i++){
        const a=Math.random()*TAU,power=65+Math.random()*525;
        this.fx.push({x,y,vx:power*Math.cos(a),vy:power*Math.sin(a),age:0,life:.09+Math.random()*.21,
          gravity:340,r:1+Math.random()*2,color:i%2?color:'#fff7d5',kind:'spark'});
      }
    }
    // Fried coating flies off where a star lands.
    if(star&&(type==='hit'||type==='block'))for(let i=0;i<24;i++){
      const a=Math.random()*TAU,power=70+Math.random()*390;
      this.fx.push({x:f.x+f.dir*42,y:floor-f.y-205,vx:power*Math.cos(a),vy:power*Math.sin(a)-90,age:0,life:.3+Math.random()*.4,gravity:1100,
        r:1.2+Math.random()**2*5.4,color:['#e7a042','#c4702a','#f4bf68','#9c4f1a'][i%4],kind:'mud'});
    }
    if(star&&hit)return;
    if(!hit&&!['pop','land','step','fall','dodge','leap','special','release'].includes(type))return;
    const gravel=floor<0;
    const strength=type==='step'?.38:type==='fall'||type==='finish'||beef||type==='pop'?1.53:1;
    const base=f.x+(type==='step'?Math.cos(f.foot)*66:0);
    if(!gravel)this.fx.push({x:base,y:floor,vx:0,vy:0,age:0,life:.85,gravity:0,r:strength,kind:'ring'});
    for(let i=0;i<strength*34;i++){
      const s=Math.sign(Math.random()-.5),v=Math.random();
      this.fx.push({x:base+Math.random()*83-40,y:floor-(hit&&i%3===0?115+Math.random()*106:Math.random()*14),
        vx:s*(68+Math.random()*261)*strength-f.vx*.26,vy:-(76+v*388)*strength,age:0,
        life:.32+Math.random()*.52,gravity:1270,r:1+Math.random()**2*6*strength,
        color:(gravel?['#49443f','#272727','#73695b']:['#684837','#a27853','#443022','#866144'])[i% (gravel?3:4)],kind:'mud'});
    }
    if(this.fx.length>460)this.fx.splice(0,this.fx.length-460);
  }
  droplets(){
    const c=this.c;
    for(const p of this.fx){
      const t=p.age/p.life;
      c.save();c.translate(p.x,p.y);c.globalAlpha=Math.min(1,(1-t)*2);
      if(p.kind==='ring'){
        c.strokeStyle='#fbd6a391';c.lineWidth=1.9*(1-t);c.beginPath();
        c.ellipse(0,0,20+t*175*p.r,2+t*18*p.r,0,0,TAU);c.stroke();
      }else{
        c.rotate(Math.atan2(p.vy,p.vx));
        if(p.kind==='spark'){
          c.fillStyle=p.color;c.beginPath();c.moveTo(4,0);c.lineTo(-22*(1-t),p.r);c.lineTo(-33*(1-t),0);c.fill();
        }else{
          c.fillStyle=p.color;c.beginPath();
          c.moveTo(-p.r*2.05,0);c.bezierCurveTo(p.r,-p.r*2,p.r*2.4,-p.r*.6,p.r*1.4,p.r*.37);
          c.quadraticCurveTo(p.r*.7,p.r*1.45,-p.r*2.05,0);c.fill();
          ellipse(c,p.r*.3,p.r*.4,p.r*.49,p.r*.2,'#fce5b0ae');
        }
      }
      c.restore();
    }
  }
  stance(f){
    const m=f.move,t=m?.t;
    if(f.fallen)return 'kneel';
    if(f.hurt>.114&&!f.toss&&!f.dazed&&f.hp>0)return 'idle';
    if(f.stun||f.hurt)return 'hurt';
    if(f.dodge||f.guarding||f.charge||f.blockStun)return 'guard';
    if(!m)return f.duck?'guard':'idle';
    if(m.name!=='beef'&&t<m.start*.77||techniques[m.name]&&t<m.start+m.active)return 'guard';
    if(t>m.end-.086)return 'idle';
    if(m.name!=='beef'&&t>m.start+m.active+.066)return 'guard';
    if(m.name==='beef')return 'punch';
    if(['kick','air','sweep'].includes(m.name)||m.name==='skill'&&f.id)return 'kick';
    return m.name==='cross'?'cross':m.name==='jab'&&f.id?'jab':'punch';
  }
  // A moving stance alternately plants the front and back boot.
  stride(f,step){
    const {c}=this,cell=this.art.boxes[f.id].idle;
    const {x,y,w,h,foot,size}=cell,s=size/h;
    const split=Math.round(h*.60),lift=12*Math.abs(Math.sin(step));
    c.save();c.scale(s,s);c.translate(-foot,-h);
    c.drawImage(this.art.sheets[f.id],x,y,w,split+1,0,lift,w,split+1-lift);
    for(const d of [-1,1]){
      const phase=step+(d<0?Math.PI:0),shift=-Math.cos(phase)*23;
      const left=d<0?0:foot-6,width=d<0?foot-6:w-left;
      // Shear each leg below the hip. The knee stays over the advancing boot.
      c.save();c.translate(left,split);
      c.transform(1,0,shift/(h-split),1-Math.max(0,Math.sin(phase))*.12,0,0);
      c.drawImage(this.art.sheets[f.id],x+left,y+split,width,h-split,0,0,width,h-split);
      c.restore();
    }
    c.restore();
  }
  drawMan(f,reflection=false){
    const {c,time}=this,pose=this.stance(f),m=f.move;
    const running=pose==='idle'&&!m&&Math.abs(f.vx)>34&&!f.y;
    const breathing=Math.sin(time*3+f.side*2)*.008;
    c.save();c.translate(f.x,-floorAt(f.x)+5);c.scale(f.dir,reflection?-1:1);c.translate(0,-f.y);
    if(!f.fallen){
      if(f.toss)c.rotate(-Math.sin(f.toss/.48*Math.PI)*1.04);
      else if(f.dodge){c.transform(1,0,-Math.sign(f.vx*f.dir)*.29,.74,0,0)}
      else if(f.duck)c.scale(1,m?.name==='sweep'?.54:.73);
      else if(f.y>0){c.rotate(f.vx*f.dir*.00039);c.scale(.95,.88)}
      else if(f.charge)c.rotate(-.085+Math.sin(time*47)*.01);
      else if(f.grapple)c.rotate(.18);
      else if(pose==='hurt')c.rotate(-f.hurt*.59+(f.dazed?Math.sin(time*14)*.065:0));
      else if(pose==='guard'&&m)c.rotate(-.048);
      else if(m?.swung&&!m.spent||m?.hit){
        const lunge=m.name==='cross'?53:m.name==='jab'?34:28;
        c.transform(1,0,-lunge*(1-clamp((m.t-m.start-m.active)*12,0,1))/285,1,0,0);
      }else if(pose==='idle')c.scale(1,1+breathing);
    }
    const glow=f.ready||m?.name==='skill';
    if(!reflection&&glow){
      const pulse=c.createRadialGradient(0,-158,21,0,-158,199);
      pulse.addColorStop(0,'#ffd587db');pulse.addColorStop(1,'#f5471600');
      c.fillStyle=pulse;c.fillRect(-210,-363,420,420);
    }
    if(!reflection&&(f.dodge||glow&&m)){
      const alpha=c.globalAlpha;
      for(let i=1;i<=3;i++){
        c.globalAlpha=.31/i;this.sprite(f.id,pose,-i*34*Math.sign(f.dir*f.vx||1));
      }
      c.globalAlpha=alpha;
    }
    const swinging=m?.name==='beef'&&pose==='punch';
    if(f.weapon&&!swinging)this.carry(f,pose);
    if(swinging)this.clobber(f);
    else if(running)this.stride(f,f.walk/25);
    else this.sprite(f.id,pose);
    if(!reflection){
      if(m?.swung&&m.t<m.start+m.active+.04&&pose==='kick'){
        c.lineWidth=glow?8:2.5;c.strokeStyle=glow?'#ffb05df0':'#ffedbf79';
        c.beginPath();c.arc(26,-145,203,-.63,.45);c.stroke();
      }
      if(pose==='hurt'||pose==='guard'&&f.id)this.locks(f.id,pose);
      if(f.ruffle&&pose==='idle')this.tousle(f.id?8:12,-291,.9);
      this.drips(f,pose);
    }
    c.restore();
  }
  locks(id,pose){
    const {c}=this,up=pose==='hurt';
    const x=up?-84:21,y=-270;
    c.save();c.translate(x,y);
    // Match the layered ends to the larger portrait's hair texture.
    c.rotate(up?-.48:.18);c.scale(-.232,.215);
    c.beginPath();c.moveTo(0,-34);c.quadraticCurveTo(49,-89,66,-45);
    c.lineTo(170,153);c.lineTo(98,148);c.lineTo(44,190);
    c.lineTo(51,135);c.lineTo(34,202);c.lineTo(20,209);
    c.lineTo(23,130);c.lineTo(-7,197);c.lineTo(-2,125);
    c.lineTo(-12,165);c.quadraticCurveTo(1,50,0,-34);c.clip();
    c.drawImage(this.art.faces,640*id+405,149,191,296,-17,-78,191,296);
    c.restore();
  }
  drips(f,pose){
    const {c,time}=this;
    const anchors={
      idle:f.id?[[-3,-246],[-45,-193],[66,-201]]:[[-7,-247],[-32,-191],[78,-190]],
      punch:[[-4,-248],[-32,-190],[136,-228]],cross:[[1,-248],[-28,-183],[102,-228]],
      jab:[[16,-245],[-34,-191],[113,-215]],kick:[[-32,-251],[-45,-190],[-4,-173]],
      guard:[[5,-240],[-31,-191],[60,-193]],hurt:[[-79,-252],[-32,-201],[-49,-182]],
      kneel:[[16,-169],[-15,-114],[24,-96]]
    }[pose];
    for(let i=0;i<3;i++){
      const [x,y]=anchors[i];
      const t=(time*.77+i*.33+f.side*.5)%1,len=8+t*19+f.wet*19;
      const drop=clamp((t-.81)*5.3,0,1),r=1.5+f.wet*1.28;
      ellipse(c,x,y,r*1.45,r*2,'#463022');
      ellipse(c,x,y+len*.5,r*.63,len*.57,'#573924');
      ellipse(c,x-.29,y+len*.58,.32,len*.38,'#d0a46e99');
      ellipse(c,x,y+len+drop*drop*55,r,r*1.77,'#64452b');
      ellipse(c,x-.35,y+len+drop*drop*55,r*.32,r*.76,'#e2bc7f');
    }
  }
  eyeCut(H){
    const {w,c,cutin:f}=this;
    const p=1-this.burst/.48,fade=Math.min(1,p*9,(1-p)*6);
    const x=f.side?w:0,d=f.side?-1:1,wide=this.portrait?w*.74:w*.405;
    const y=this.portrait?H*.22:H*.19,h=H*.127;
    c.save();c.translate(x,y);c.scale(d,1);
    c.globalAlpha=fade;
    c.beginPath();c.moveTo(0,-h*.5);c.lineTo(wide,-h*.68);
    c.lineTo(wide*.86,h*.43);c.lineTo(0,h*.62);c.closePath();
    c.strokeStyle='#fbb267';c.lineWidth=2;c.stroke();c.clip();
    c.fillStyle='#3e1511';c.fillRect(0,-h,wide,2*h);
    this.portraitArt(f.id,wide*(.41+p*.12),-h*.09,wide/316,1);
    c.restore();
  }
  // Refract thin slices of the painted pool, staying below the far waterline.
  pool(bx,by,scale,bottom){
    const {c,time}=this;
    for(let y=Math.max(0,by+541*scale);y<bottom;y+=window.__arcadeGL?.lite?9:5){
      const u=(y-by)/scale;
      c.drawImage(this.art.bg,0,u,1280,4/scale,bx+Math.sin(time*1.84+y*.27)*2.7,y,1280*scale,4);
    }
  }
  gravel(){
    const {c}=this;
    for(const dir of [-1,1]){
      c.save();c.scale(dir,1);
      const r=rng(dir+74);
      // Gravel from the real painted slope, following the collision line.
      c.beginPath();c.moveTo(355,0);
      for(let x=355;x<1013;x+=7)c.lineTo(x,-floorAt(x)-r()*9);
      for(let x=1013;x>=355;x-=7)c.lineTo(x,(x-355)*.14+r()*8);
      c.clip();
      c.drawImage(this.art.bg,976,422,304,118,352,-139,679,244);
      c.fillStyle='#34251a55';c.fillRect(340,-144,710,280);
      c.restore();
    }
  }
  stage(duel,dt){
    const {w,h,c,time}=this,H=h-this.padH;
    const [a,b]=duel.f,span=Math.abs(a.x-b.x);
    const intro=duel.phase==='ready'?Math.max(0,1-duel.elapsed/1.38):0;
    const end=duel.phase==='over'||duel.phase==='result';
    const peak=Math.max(a.y,b.y);
    const q=duel.sequence;
    const cut=q?Math.min(1,q.t*8,(techniques[q.m.name].duration-q.t)*8):0;
    let scale=Math.min(H/(527+peak*.89),w/(span+278));
    scale*=1+intro*.08+(end?.066+Math.max(0,.16-duel.elapsed*.19):this.burst*.16);
    if(q){
      const space=q.m.name==='wedgie'?425:389;
      const limit=this.portrait?Math.min(w/(q.m.name==='wedgie'?425:445),
        (H*.846-this.h*.114)/(q.m.name==='wedgie'?357:310)):Math.min(H/space,w/Math.max(span+154,338));
      scale+=(limit-scale)*cut;
    }
    const target=(a.x+b.x)/2;
    if(!this.zoom){this.zoom=scale;this.cam=target}
    this.zoom+=(scale-this.zoom)*Math.min(1,dt*(q?20:scale<this.zoom?17:7));
    if(this.portrait)this.zoom=Math.min(this.zoom,(H*(.754+cut*.092)-h*.101)/(314+peak+Math.max(floorAt(a.x),floorAt(b.x))));
    this.cam+=(target-this.cam)*Math.min(1,dt*12);
    const shake=this.shake*Math.min(1,H/680);
    const cx=w*.5+Math.sin(time*202)*.52*shake;
    const floor=H*((this.portrait?.754:.844)+cut*(this.portrait?.092:.112))+Math.cos(time*151)*.48*shake;
    const bgScale=Math.max(w/1130,H/670)*(1.01+intro*.09+this.burst*.065+cut*.14+(end?.043:0));
    const bx=clamp(cx-640*bgScale-this.cam*bgScale*.38,w-1280*bgScale,0);
    const by=clamp(floor-599*bgScale,H-720*bgScale,0);
    c.drawImage(this.art.bg,bx,by,1280*bgScale,720*bgScale);
    this.pool(bx,by,bgScale,H);
    c.fillStyle=gradient(c,0,H,[[0,'#0a101784'],[.46,'#2b3a4508'],[.73,'#ffdfb011'],[1,'#20140e7f']]);
    c.fillRect(0,0,w,H);
    this.vignette(H,.6);this.atmosphere(H,false);
    c.save();c.translate(cx-this.cam*this.zoom,floor);c.scale(this.zoom,this.zoom);
    this.gravel();
    for(const f of [a,b]){
      if(!q&&floorAt(f.x)===0){
        c.globalAlpha=.16;this.drawMan(f,true);c.globalAlpha=1;
      }
      const y=-floorAt(f.x);
      ellipse(c,f.x,y,132-f.y*.15,12,'#1c130e73');
      if(y)continue;
      for(let j=0;j<3;j++){
        c.strokeStyle='#f2dab16c';c.lineWidth=1.25;
        c.beginPath();c.ellipse(f.x,y,83+j*20+5*Math.sin(time*3+j),7+j*4,0,.06+j,2.9+j);c.stroke();
      }
    }
    if(q&&!floorAt(a.x)&&!floorAt(b.x)){
      c.save();c.scale(1,-1);c.globalAlpha=.125;this.pair(q);c.restore();
    }
    const order=duel.sequence?[]:a.move||a.y?[b,a]:[a,b];
    for(const f of order){
      c.save();c.beginPath();c.rect(f.x-470,-800,940,800-floorAt(f.x));c.clip();
      this.drawMan(f);c.restore();
      const y=-floorAt(f.x);
      if(!f.y&&!y)for(let j=0;j<11;j++)
        ellipse(c,f.x+(j-5)*20,y+Math.sin(time*3+j)*2,10+7*Math.sin(j*6),.7+(j%3)*.55,j%2?'#573d2dde':'#c7a27b87');
    }
    for(const item of duel.items)this.relic(item);
    if(duel.sequence)this.pair(duel.sequence);
    for(const s of duel.stars)this.missile(s);
    this.droplets();c.restore();
    if(this.flash){c.fillStyle='rgba(255,222,168,'+this.flash+')';c.fillRect(0,0,w,H)}
    if(this.burst&&this.cutin&&!q)this.eyeCut(H);
    if(this.padH){
      c.fillStyle=gradient(c,H-33,33,[[0,'#080a0d00'],[1,'#080a0d']]);
      c.fillRect(0,H-33,w,33);c.fillStyle='#080a0d';c.fillRect(0,H,w,this.padH);
    }
  }
}
