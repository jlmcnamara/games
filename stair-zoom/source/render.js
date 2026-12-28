import {clamp} from './physics.js';
import {brushes} from './graphics.js';
import {house} from './house.js';
import {character} from './kid.js';
import {trackArt} from './track-art.js';

export function renderer(canvas){
  // Ask Chrome for a CPU-backed surface. This avoids uploading each small
  // vector path to the phone GPU or a software GPU on headless hosts.
  const b=brushes(canvas.getContext('2d',{alpha:false,willReadFrequently:true}));
  const {g,start,end,glow,glint,star,oval,poly,line,box,pi,blend}=b;
  const home=house(b),kid=character(b),art=trackArt(b);
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let W,H,D,vertical,camera,particles=[];
  function size(){
    W=innerWidth;H=innerHeight;D=Math.min(devicePixelRatio||1,2);
    vertical=H>W;
    canvas.width=Math.round(W*D);canvas.height=Math.round(H*D);
    g.lineJoin=g.lineCap='round';camera=null;
  }
  size();
  function begin(k){
    g.setTransform(D*k,0,0,D*k,0,0);
  }
  function streaks(p,t,slope,force=1){
    if(reduced.matches&&p.loop)return;
    if(p.loop){
      const r=p.loop.r;
      start(0,-r);
      for(let i=0;i<9;i++){
        const radius=r-13-i*7,tail=(t*3+i*.31)%1;
        g.beginPath();g.arc(0,0,radius,pi/2+.16,pi/2+.24+tail*1.1);
        g.strokeStyle=['#ffbe22bb','#fff6aa','#fffdf5'][i%3];
        g.lineWidth=5*(1-tail)+1;g.stroke();
      }
      end();return;
    }
    start(0,-38,Math.atan(slope));
    g.globalAlpha*=force;
    glow(-32,0,79,'#fff27785');
    for(let i=0;i<14;i++){
      const y=Math.sin(i*12.37)*39;
      const len=(t*(p.rail?4:2.7)+i*.207)%1;
      const x=-42-len*188,thick=(1-len)*5+.35;
      poly([x-65,y,x+3,y-thick,-15,y,x+4,y+thick],['#fffbd8','#ffb51f','#fff8a0','#ffffff'][i%4]);
      if(i%3===0)glint(x,y+11,6*(1-len)+1);
    }
    end();
  }
  function rider(p,t,slope,hurt,charge,demo=false){
    start(p.x,p.y,p.loop?-p.angle:0,p.facing,1);
    if(p.ground||p.loop){
      start(0,3,Math.atan(slope*p.facing));
      oval(0,0,p.roll?49:39,9,'#54203156');end();
    }
    if((p.roll||p.rail)&&Math.abs(p.vx)>240){
      streaks(p,t,slope*p.facing,clamp((Math.abs(p.vx)-200)/490,.28,1));
      for(let i=0;i<9;i++){
        const life=(t*3+i*.134)%1;
        const u=-18-life*(88+i*11);
        glint(u,u*slope*p.facing-5-Math.sin(life*pi)*(5+i*5),13*(1-life),i%2?'#fffed3':'#ffbe23',life*4);
      }
    }
    if(hurt>0)g.globalAlpha=.8+.2*Math.cos(t*27);
    kid(p,t,hurt>1.34,charge,demo);
    end();
  }
  function burst(type,x,y,t){
    if(reduced.matches)return;
    const count=({star:7,clear:85,checkpoint:28,pop:16,spring:11,bump:6,rail:12,jump:6,roll:7})[type]||0;
    for(let i=0;i<count;i++){
      const a=i*2.4+t,mag=75+i%6*47;
      particles.push({x,y,t,vx:Math.cos(a)*mag,vy:Math.sin(a)*mag-71,life:.29+.037*(i%6),dust:type==='jump'||type==='roll',i});
    }
  }
  function confetti(t){
    particles=particles.filter(a=>t-a.t<a.life);
    for(const a of particles){
      const d=t-a.t,r=(1-d/a.life)*10,x=a.x+a.vx*d,y=a.y+a.vy*d+355*d*d;
      if(a.dust)oval(x,y-8,r*1.4,r,'#fff4db9c');
      else glint(x,y,r*1.6,['#fff','#ffed57','#ff9b2c'][a.i%3],d*9);
    }
  }
  function reset(){camera=null;particles=[]}
  function play(run,dt,poster=false){
    const p=run.hero,c=run.course,t=run.time;
    const speed=clamp((Math.abs(p.vx)-275)/660,0,1);
    const ease=f=>1-Math.exp(-dt*f);
    const follow=camera||(camera={lead:.32,zoom:speed,y:p.y});
    const near=c.loops.find(q=>Math.abs(q.x-p.x)<825);
    const loopWeight=near?clamp((825-Math.abs(near.x-p.x))/585,0,1):0;
    follow.zoom+=((reduced.matches?.65:speed)-follow.zoom)*ease(4);
    const k=poster?H/335:vertical?W/(585+202*follow.zoom):Math.min(W/(975+285*follow.zoom),H/(550+123*follow.zoom));
    const w=W/k,h=H/k;
    const lead=.41-clamp(p.vx/950,-1,1)*(vertical?.185:.137);
    follow.lead+=(lead-follow.lead)*ease(5);
    let left=p.x-follow.lead*w;
    if(near){
      const approachX=near.x-.5*w;
      // Pin the camera through the inversion and ease back into forward tracking.
      const f=Math.abs(near.x-p.x)/825;
      left+=(approachX-left)*(1-f*f*(3-2*f));
      left=clamp(left,p.x-w*.69,p.x-w*.225);
      if(p.loop)left=approachX;
    }
    const ground=c.floor(p.x),upcoming=c.floor(p.x+Math.min(420,w*.36))-ground;
    let goalY=ground+Math.min(0,p.y-ground)*.75+upcoming*.59;
    if(p.rail)goalY=p.y+upcoming*.52;
    if(near)goalY+=(near.y-near.r-goalY)*loopWeight;
    if(!follow.ready){follow.y=goalY;follow.ready=true}
    follow.y+=(goalY-follow.y)*ease(10);
    const rest=vertical ? .493 : .615;
    let top=follow.y-h*(rest+loopWeight*(.47-rest));
    top=clamp(top,p.y-h*(.78+loopWeight*.08),p.y-172);
    if(p.loop){follow.y=near.y-near.r;top=follow.y-h*.47}
    if(poster){left=p.x-w*.435;top=p.y-41-h*.45}
    begin(k);
    home.roomArt(w,h,left,top,c,t,poster);
    start(-left,-top);
    art.course(c,left,left+w,top+h,t);
    const slope=p.rail?p.rail.slope:p.ground?c.part(p.x).slope:p.loop?0:clamp(p.vy/(p.vx||1),-.8,.8);
    for(const a of run.scatters)star(a.x,a.y,15,t);
    confetti(t);rider(p,t,slope,run.inv,run.charge||run.wind);
    end();
  }
  function demo(t){
    if(reduced.matches)t=0;
    const k=vertical?Math.min(W/309,H/515):Math.min(W/680,H/358);
    const w=W/k,h=H/k,px=w*(vertical?.414:.624),py=h*(vertical?.55:.512)+42;
    const slope=.48,scroll=260*t;
    begin(k);
    home.wall(w,h,scroll*.26,scroll*.18,()=>0,0,t,true);
    const drift=13*Math.sin(t*pi/5);
    if(vertical){
      home.windowPane(w*.945+drift,h*.387);
      home.frame(w*.205+drift,h*.312,1,.67);
    }else{
      start(w*.855+drift,h*.344,0,.78);home.windowPane(0,0);end();
      home.frame(w*.584+drift,h*.086,0,.56);
      home.frame(w*.096+drift,h*.19,2,.78);
    }
    home.rays(w,h,-scroll*.17,-scroll*.21,t);
    const sx=-146-scroll%73,sy=py+(sx-px)*slope;
    const n=Math.ceil((w+300)/73);
    art.stairs(sx,sy,n*73,n*73*slope,n,0,w,h,true);
    for(let i=0;i<5;i++){
      const dx=82+(i*86+430-scroll%430)%430;
      const y=py+dx*slope-56-22*Math.sin(dx/74);
      star(px+dx,y,24,t);
    }
    for(let i=0;i<10;i++){
      const dx=(i*47-t*98)%425;
      glint(px+dx,py+dx*slope-89+21*Math.cos(i*4+t),7+3*Math.sin(i+t));
    }
    rider({x:px,y:py,ground:true,roll:true,facing:1,vx:770},t,slope,0,0,true);
    box(0,0,w,h,blend(0,h,'#74202514','#ffffff00','#ffffff00','#49153665'));
  }
  return {size,play,demo,burst,reset};
}
