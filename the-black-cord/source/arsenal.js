import {Renderer,ellipse,gradient,layer,rng,TAU} from './render.js';
import {weapons} from './techniques.js';
import {clamp,floorAt} from './combat.js';

// The two weapons, drawn once in code at start. Sizes below are stage units, a man is 300.
const steakSize=[236,139],starSize=72,traySize=[176,126];

// Outline of a rib eye around (620,262). `k` shrinks it toward the middle.
function ribEye(s,k,dy=0){
  s.beginPath();
  for(let i=0;i<=72;i++){
    const a=i/72*TAU,bite=.13*Math.exp(-(((a-2.62)/.34)**2))+.07*Math.exp(-(((a-5.5)/.3)**2));
    const r=k*(1+.055*Math.sin(2*a+.5)+.05*Math.sin(3*a+1.3)-bite);
    s.lineTo(620+Math.cos(a)*262*r,262+dy+Math.sin(a)*214*r);
  }
  s.closePath();
}
// A raw tomahawk of wagyu. The rib bone is the grip, on the left at (70,300).
function steakArt(){
  const s=layer(920,540),r=rng(52),ink='#1b0807';
  s.lineJoin=s.lineCap='round';
  const bone=()=>{s.beginPath();s.moveTo(420,250);s.bezierCurveTo(300,262,190,268,96,262);s.bezierCurveTo(70,232,22,246,30,284);
    s.bezierCurveTo(8,306,34,350,70,334);s.bezierCurveTo(170,322,300,326,430,340);s.closePath()};
  bone();s.strokeStyle=ink;s.lineWidth=16;s.stroke();
  s.fillStyle=gradient(s,240,110,[[0,'#fff8e6'],[.45,'#ecd9b4'],[1,'#a8845a']]);s.fill();
  for(let i=0;i<26;i++){s.strokeStyle=i%2?'#8d673f55':'#fffdf266';s.lineWidth=1+r()*2.4;const y=262+r()*62,x=60+r()*250;s.beginPath();s.moveTo(x,y);s.lineTo(x+40+r()*90,y+r()*8-4);s.stroke()}
  // Cut edge underneath gives the slab its weight.
  ribEye(s,1,24);s.strokeStyle=ink;s.lineWidth=20;s.stroke();ribEye(s,1,0);s.stroke();
  ribEye(s,1,24);s.fillStyle=gradient(s,300,220,[[0,'#9c3b3a'],[.6,'#c79a72'],[1,'#7a4a34']]);s.fill();
  ribEye(s,1);s.fillStyle=gradient(s,50,440,[[0,'#fffaf0'],[.55,'#f7e2c4'],[1,'#dcb488']]);s.fill();
  s.save();ribEye(s,.89);s.fillStyle=gradient(s,60,420,[[0,'#dd5560'],[.5,'#c22f42'],[1,'#8f1a2c']]);s.fill();s.clip();
  for(let i=0;i<60;i++){s.globalAlpha=.16;ellipse(s,380+r()*480,60+r()*410,20+r()*60,12+r()*34,i%2?'#7d1023':'#f0808a')}
  s.globalAlpha=1;
  // Snowflake marbling: branching threads of fat over the whole face.
  const vein=(x,y,a,n,w)=>{
    s.beginPath();s.moveTo(x,y);
    for(let j=0;j<n;j++){
      a+=(r()-.5)*1.15;x+=Math.cos(a)*13;y+=Math.sin(a)*11;s.lineTo(x,y);
      if(w>1.6&&r()<.3)forks.push([x,y,a+(r()<.5?1:-1)*(.6+r()*.7),2+r()*4|0,w*.6]);
    }
    s.lineWidth=w;s.strokeStyle='rgba(255,'+(232+r()*18|0)+','+(218+r()*24|0)+','+(.72+r()*.26)+')';s.stroke();
  };
  const forks=[];
  for(let i=0;i<215;i++)vein(370+r()*500,50+r()*430,r()*TAU,2+r()*6|0,2+r()**1.6*8.5);
  while(forks.length)vein(...forks.pop());
  for(let i=0;i<420;i++)ellipse(s,370+r()*500,50+r()*430,.8+r()*2.6,.7+r()*1.7,'#fff0e6c8');
  // The seam between the cap and the eye.
  s.strokeStyle='#fff0dc';s.lineWidth=19;s.beginPath();s.moveTo(470,40);s.bezierCurveTo(600,150,770,120,850,300);s.stroke();
  s.lineWidth=11;s.beginPath();s.moveTo(690,150);s.bezierCurveTo(680,210,730,230,716,290);s.stroke();
  ellipse(s,520,400,30,17,'#fff0dc');ellipse(s,526,404,14,7,'#e9b9a4');
  s.restore();
  ribEye(s,.89);s.strokeStyle='#a03a3a99';s.lineWidth=4;s.stroke();
  // Wet light along the upper edge.
  s.save();ribEye(s,.95);s.clip();s.strokeStyle='#ffffff8c';s.lineWidth=13;s.beginPath();s.arc(640,330,236,3.55,4.6);s.stroke();
  s.lineWidth=6;s.beginPath();s.arc(640,330,206,3.7,4.2);s.stroke();s.restore();
  return s.canvas;
}
// One piece of karaage, fried into four blunt points with a hole to throw it by.
function starArt(seed){
  const s=layer(320,320),r=rng(seed),rough=Array.from({length:88},()=>r());
  const crust=(k)=>{
    s.beginPath();
    for(let i=0;i<=88;i++){
      const a=i/88*TAU,n=rough[i%88],radius=k*(74+58*Math.abs(Math.cos(2*a))**2.1+n*13+(i%3?0:5));
      s.lineTo(160+Math.cos(a)*radius,160+Math.sin(a)*radius);
    }
    s.closePath();
  };
  s.lineJoin='round';
  crust(1.02);s.strokeStyle='#240d05';s.lineWidth=13;s.stroke();
  const g=s.createRadialGradient(140,130,10,160,160,150);
  for(const [at,color] of [[0,'#f3b45c'],[.45,'#d5822d'],[.8,'#a3531b'],[1,'#6a2f10']])g.addColorStop(at,color);
  s.fillStyle=g;s.fill();
  s.save();crust(1);s.clip();
  // Crags of fried starch: a shadow, a lump and its lit edge.
  for(let i=0;i<330;i++){
    const a=r()*TAU,d=r()**.6*140,x=160+Math.cos(a)*d,y=160+Math.sin(a)*d,q=3+r()**2*13,t=r()*3;
    s.save();s.translate(x,y);s.rotate(t);
    ellipse(s,2,q*.3,q*1.06,q*.78,'#5b260bb0');
    ellipse(s,0,0,q,q*.7,['#e39a3f','#c8772a','#f0b35a','#b2631f','#dc8f36'][i%5]);
    ellipse(s,-q*.25,-q*.22,q*.5,q*.24,i%4?'#ffd58b9c':'#fff1cda8');s.restore();
  }
  s.restore();
  ellipse(s,160,160,25,25,'#ffcf83');ellipse(s,160,162,21,21,'#3a1607');ellipse(s,160,164,16,16,'#120603');
  // A blade's glint on every point.
  for(let i=0;i<4;i++){
    s.save();s.translate(160,160);s.rotate(i*TAU/4);
    s.fillStyle='#fff7e2d8';s.beginPath();s.moveTo(139,-1);s.lineTo(104,-13);s.lineTo(116,-3);s.fill();s.restore();
  }
  return s.canvas;
}
// How the karaage arrives: a lacquer bowl with greens and lemon.
function trayArt(stars){
  const s=layer(528,378),r=rng(18);
  for(let i=0;i<46;i++){const x=60+r()*408,y=190-Math.sin((x-60)/408*Math.PI)*62+r()*34;s.save();s.translate(x,y);s.rotate(r()*3);ellipse(s,0,0,34+r()*18,11+r()*8,'#16300f');ellipse(s,0,-2,31+r()*16,8+r()*7,['#5f9a35','#7fb845','#47802c'][i%3]);s.restore()}
  for(const [i,x,y,d,a] of [[0,86,62,170,.3],[1,268,58,172,1.1],[2,176,6,184,.7]]){s.save();s.translate(x+d/2,y+d/2);s.rotate(a);s.drawImage(stars[i],-d/2,-d/2,d,d);s.restore()}
  s.save();s.translate(420,176);s.rotate(-.5);
  s.beginPath();s.arc(0,0,66,0,Math.PI);s.closePath();s.fillStyle='#f2c81c';s.strokeStyle='#2b1d05';s.lineWidth=8;s.stroke();s.fill();
  s.beginPath();s.arc(0,0,54,0,Math.PI);s.closePath();s.fillStyle='#fff6b8';s.fill();
  for(let i=0;i<5;i++){s.beginPath();s.moveTo(0,3);s.arc(0,3,47,i*.63+.05,i*.63+.55);s.closePath();s.fillStyle='#fbdc4a';s.fill()}
  s.restore();
  s.beginPath();s.moveTo(20,214);s.bezierCurveTo(48,330,130,368,264,368);s.bezierCurveTo(398,368,480,330,508,214);s.bezierCurveTo(400,252,128,252,20,214);s.closePath();
  s.strokeStyle='#0a0403';s.lineWidth=10;s.stroke();s.fillStyle=gradient(s,210,160,[[0,'#4a120d'],[.35,'#a3251a'],[1,'#3a0b08']]);s.fill();
  s.strokeStyle='#e9bd6c';s.lineWidth=6;s.beginPath();s.moveTo(22,218);s.bezierCurveTo(130,256,398,256,506,218);s.stroke();
  s.strokeStyle='#ffd9c06e';s.lineWidth=7;s.beginPath();s.moveTo(70,270);s.bezierCurveTo(90,312,130,336,176,346);s.stroke();
  return s.canvas;
}
// Where the front fist is in each pose, for Kuroda and Takeda.
const fists={idle:[[88,-240],[67,-238]],guard:[[97,-232],[84,-254]],punch:[[148,-241],[138,-247]],cross:[[140,-241],[138,-247]],jab:[[140,-241],[120,-240]],
  kick:[[47,-246],[56,-240]],hurt:[[40,-250],[50,-196]]};
const settle=k=>k*k*(3-2*k),along=(t,a,b)=>settle(clamp((t-a)/(b-a),0,1));
// The roundhouse travels level around the body, from behind the back, past the camera and into the other man.
// `hit` is the moment of contact. Angle 0 points at the opponent, a quarter turn points at the camera.
const turnAt=(t,back,hit,end)=>t<back?2.3+1.25*along(t,0,back):t<hit?3.55-3.43*((t-back)/(hit-back))**1.35:.12-.62*along(t,hit,end);

Object.assign(Renderer.prototype,{
  steak(x,y,angle,k=1,long=1,alpha=1){
    const {c}=this,[w,h]=steakSize;
    c.save();c.translate(x,y);c.rotate(angle);c.scale(k*long,k);c.globalAlpha*=alpha;
    c.drawImage(this.kit.steak,-w*.085,-h*.545,w,h);c.restore();
  },
  star(x,y,angle,k=1,i=0,alpha=1){
    const {c}=this,d=starSize*k;
    c.save();c.translate(x,y);c.rotate(angle);c.globalAlpha*=alpha;c.drawImage(this.kit.stars[i%3],-d/2,-d/2,d,d);c.restore();
  },
  // What a man has in his hand between blows. Drawn before him, so his fist closes over it.
  carry(f,pose){
    const at=fists[pose]?.[f.id];if(!at)return;
    const sway=Math.sin(this.time*2.4+f.side)*.03;
    if(f.weapon==='beef')this.steak(at[0]-3,at[1]+10,(pose==='hurt'?-2.1:-.76)+sway,.84);
    else for(let i=Math.min(3,f.uses)-1;i>=0;i--)this.star(at[0]+4+i*17-10,at[1]-34-Math.abs(i-1)*-9,i*.5+sway,.86,i);
  },
  // A man swinging the steak. `a` is the angle of the turn, `trail` how much of it is still in the air.
  wield(id,a,trail=0){
    const {c}=this,sh=id?37:48,sy=-236;
    const at=a=>{
      const u=Math.cos(a),v=Math.sin(a),rise=-30*(1-clamp(a/3,0,1));
      return {x:sh+u*70,y:sy+v*34+rise,angle:Math.atan2(v*.42+rise*.004,u),k:1+.3*v,long:clamp(Math.hypot(u,v*.5),.62,1)};
    };
    const grip=p=>[p.x+Math.cos(p.angle)*21,p.y+Math.sin(p.angle)*21];
    const blade=(p,alpha)=>{const [x,y]=grip(p);this.steak(x,y,p.angle,p.k,p.long,alpha)};
    const now=at(a),far=Math.sin(a)<0&&a>2,draw=()=>{blade(now,1);this.arm(id,sh,sy,now.x,now.y,'fist')};
    if(far)draw();
    this.torso(id);
    if(trail>0){
      // The sweep of the slab, then its own afterimages.
      const n=11;
      for(let i=0;i<n;i++){
        const p=at(a+i*.15),q=at(a+(i+1)*.15);if(a+(i+1)*.15>3.5)break;
        const tip=(p,d)=>[p.x+Math.cos(p.angle)*d*p.k*p.long,p.y+Math.sin(p.angle)*d*p.k*p.long];
        c.fillStyle='rgba(255,'+(222-i*9)+','+(196-i*12)+','+.5*trail*(1-i/n)**1.4+')';
        c.beginPath();c.moveTo(...tip(p,96));c.lineTo(...tip(p,248));c.lineTo(...tip(q,248));c.lineTo(...tip(q,96));c.closePath();c.fill();
      }
      for(let i=3;i>0;i--)if(a+i*.24<3.4)blade(at(a+i*.24),.26*trail/i);
    }
    if(!far)draw();
  },
  // The live blow. Contact is the first moment the move can land.
  clobber(f){
    const m=f.move,back=Math.max(.02,m.start-.11);
    this.wield(f.id,turnAt(m.t,back,m.start,m.start+m.active),m.t>back?1-along(m.t,m.start+m.active*.5,m.start+m.active+.08):0);
  },
  // Weapons that have come up out of the mud.
  relic(item){
    const {c,time}=this,up=1-(1-clamp(item.t/.42,0,1))**3,ground=4-floorAt(item.x);
    c.save();c.translate(item.x,ground);
    const beam=c.createLinearGradient(0,-430,0,0);
    beam.addColorStop(0,'#ffd98a00');beam.addColorStop(.6,'#ffce7a40');beam.addColorStop(1,'#fff0c4a8');
    c.fillStyle=beam;c.beginPath();c.moveTo(-30*up,0);c.lineTo(-84*up,-430);c.lineTo(84*up,-430);c.lineTo(30*up,0);c.fill();
    const glow=c.createRadialGradient(0,-135,8,0,-135,150);
    glow.addColorStop(0,'rgba(255,226,150,'+(.62+.14*Math.sin(time*7))+')');glow.addColorStop(1,'#ffb04a00');
    c.fillStyle=glow;c.fillRect(-160,-300,320,320);
    for(let i=0;i<3;i++){const u=(time*.8+i/3)%1;c.strokeStyle='rgba(255,224,160,'+.8*(1-u)+')';c.lineWidth=2.4;c.beginPath();c.ellipse(0,0,24+u*92,3+u*11,0,0,TAU);c.stroke()}
    c.beginPath();c.rect(-220,-600,440,602);c.clip();
    const lift=(1-up)*250+Math.sin(time*3)*5,sway=Math.sin(time*2.1)*.07;
    if(item.kind==='beef')this.steak(0,-34+lift,-Math.PI/2+sway,1.04);
    else{
      const [w,h]=traySize;c.save();c.translate(0,-118+lift);c.rotate(sway*.6);c.drawImage(this.kit.tray,-w/2,-h/2,w,h);c.restore();
      this.star(0,-226+lift+Math.sin(time*4)*4,time*3.2,.92,1);
    }
    const size=Math.max(27,17/this.zoom);
    c.globalAlpha=clamp((item.t-.25)*6,0,1);c.font=size+'px Display,serif';c.textAlign='center';c.lineJoin='round';
    c.strokeStyle='#120a07';c.lineWidth=size*.24;c.fillStyle='#ffe9bd';
    const label=weapons[item.kind].item.toUpperCase();c.strokeText(label,0,-306);c.fillText(label,0,-306);
    c.restore();
  },
  // Karaage in the air, with its line of speed and its shadow on the water.
  missile(s){
    const {c}=this,d=Math.sign(s.vx),y=4-s.y,spin=s.t*34*d;
    ellipse(c,s.x,-floorAt(s.x),34,5,'#1c130e66');
    const g=c.createLinearGradient(s.x-d*210,0,s.x,0);g.addColorStop(0,'#ffcf7a00');g.addColorStop(1,'#ffe6a8b0');
    c.fillStyle=g;c.beginPath();c.moveTo(s.x-d*210,y);c.lineTo(s.x,y-21);c.lineTo(s.x,y+21);c.fill();
    for(let i=3;i>0;i--)this.star(s.x-d*i*22,y,spin-i*.6*d,1,0,.2/i);
    this.star(s.x,y,spin,1.06);
  },
  crumbs(x,y,age,seed,n=26){
    if(age<0||age>.5)return;
    const {c}=this,r=rng(seed*77+5);
    for(let i=0;i<n;i++){
      const a=r()*TAU,v=60+r()**1.5*430,size=1.4+r()**2*6,px=x+Math.cos(a)*(8+v*age),py=y+Math.sin(a)*(8+v*age)+420*age*age;
      c.save();c.translate(px,py);c.rotate(a+age*14*(r()-.5));c.globalAlpha*=clamp((.5-age)*6,0,1);
      ellipse(c,.8,1,size*1.15,size*.8,'#3c1809');ellipse(c,0,0,size,size*.68,['#e7a042','#c4702a','#f4bf68','#a4561d'][i%4]);
      ellipse(c,-size*.3,-size*.25,size*.35,size*.2,'#fff0c8');c.restore();
    }
  },
  // Both weapons in a replay, on the same footing as the close moves: attacker at 0, facing right.
  weaponPair(q){
    const {c}=this,{f,e,m,t}=q,{contact:hit,duration,spread}=weapons[m.name],dir=f.dir,gap=spread*2,since=t-hit;
    c.save();c.translate((f.x+e.x)/2-dir*spread,4-floorAt(f.x));c.scale(dir,1);
    const beef=m.name==='beef',blow=since>0?1-(1-clamp(since/(duration-hit),0,1))**2:0,slope=floorAt(f.x)-floorAt(e.x);
    c.save();
    c.translate(gap+blow*(beef?92:26),slope-(beef?Math.sin(blow*Math.PI*.62)*62:0));c.scale(-1,1);
    c.translate(0,-150);c.rotate(beef?-.62*blow:-.09*blow+(since>0?Math.sin(t*60)*.018:0));c.translate(0,150);
    this.sprite(e.id,since>0?'hurt':'idle');if(since>0)this.locks(e.id,'hurt');this.drips(e,since>0?'hurt':'idle');
    c.restore();
    if(beef){
      const back=.17;
      c.save();c.transform(1,0,-.09*along(t,back,hit),1,0,0);
      this.wield(f.id,turnAt(t,back,hit,duration),t>back?1-along(t,hit+.05,hit+.22):0);c.restore();
    }else{
      const out=t>.13&&t<.5,pose=out?'punch':'guard';
      const left=[.15,.21,.27].filter(at=>t<at).length;
      if(left)this.carry({...f,weapon:'star',uses:left},pose);
      this.sprite(f.id,pose);this.drips(f,pose);
      for(let i=0;i<3;i++){
        const from=.15+i*.06,to=hit+i*.06,u=(t-from)/(to-from);if(u<0)continue;
        const x=150+(gap-18-150)*u,y=-244+[-22,24,62][i]*u;
        if(u<1){
          const g=c.createLinearGradient(x-120,0,x,0);g.addColorStop(0,'#ffcf7a00');g.addColorStop(1,'#ffe6a8a0');
          c.fillStyle=g;c.beginPath();c.moveTo(x-120,y);c.lineTo(x,y-19);c.lineTo(x,y+19);c.fill();
          this.star(x-13,y,t*26-.4,1,i,.22);this.star(x,y,t*26+i,1,i);
        }else this.crumbs(gap-18,-244+[-22,24,62][i],t-to,i+1,34);
      }
    }
    c.restore();
  }
});
export function prepareArsenal(render){
  const stars=[7,23,41].map(starArt);
  render.kit={steak:steakArt(),stars,tray:trayArt(stars)};
  // Small pictures for the health bars, the Strike button and the Controls page.
  const icon=paint=>{const s=layer(192,128);s.imageSmoothingQuality='high';paint(s);return s.canvas.toDataURL('image/png')};
  render.icons={beef:icon(s=>{s.translate(6,78);s.rotate(-.16);s.drawImage(render.kit.steak,0,-64,190,111)}),
    star:icon(s=>{s.drawImage(stars[1],4,34,92,92);s.drawImage(stars[2],96,34,92,92);s.drawImage(stars[0],46,0,100,100)})};
}
