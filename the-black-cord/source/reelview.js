import {Renderer,ellipse,gradient,layer,rng,TAU} from './render.js';
import {Doves} from './doves.js';
import {named} from './techniques.js';
import {clamp,floorAt} from './combat.js';
import {clipFrame} from './clips.js';

const blend=(a,b,k)=>a+(b-a)*k;
const smooth=k=>k*k*(3-2*k);

// Glossy slow-motion drops, painted once at 64 pixels. Two of water, two of mud, one out of focus.
function dropArt(){
  const s=layer(320,64);
  for(let i=0;i<4;i++){
    const mud=i>1,x=64*i+32;
    s.save();s.translate(x,32);
    s.beginPath();
    if(mud&&i%2){
      // A torn clod with a string behind it.
      s.moveTo(-27,3);s.bezierCurveTo(-18,-2,-13,-1,-9,-5);s.bezierCurveTo(-4,-14,2,-9,7,-13);s.bezierCurveTo(16,-17,17,-7,22,-3);
      s.bezierCurveTo(26,5,17,7,13,12);s.bezierCurveTo(5,16,3,8,-4,9);s.bezierCurveTo(-11,9,-15,4,-27,3);
    }else if(mud){
      s.moveTo(-18,-3);s.bezierCurveTo(-19,-13,-9,-12,-5,-16);s.bezierCurveTo(3,-21,6,-12,13,-12);s.bezierCurveTo(23,-9,16,-1,20,5);
      s.bezierCurveTo(22,15,11,12,6,16);s.bezierCurveTo(-3,21,-6,12,-12,11);s.bezierCurveTo(-21,7,-15,3,-18,-3);
    }else if(i%2){s.moveTo(-23,1);s.bezierCurveTo(-9,-7,3,-15,14,-11);s.bezierCurveTo(25,-6,24,9,13,12);s.bezierCurveTo(2,14,-10,6,-23,1)}
    else{s.moveTo(-17,-2);s.bezierCurveTo(-15,-17,7,-19,15,-10);s.bezierCurveTo(24,0,16,17,1,16);s.bezierCurveTo(-11,16,-19,8,-17,-2)}
    s.closePath();
    const g=s.createRadialGradient(-3,-6,1,1,1,22);
    for(const [at,color] of mud?[[0,'#8d6a4c'],[.4,'#5b4030'],[1,'#22160f']]:[[0,'#d9e6ea70'],[.55,'#8fa9b588'],[.86,'#48606dd0'],[1,'#22323ce8']])g.addColorStop(at,color);
    s.fillStyle=g;s.fill();
    s.strokeStyle=mud?'#1b100bd0':'#18262eb0';s.lineWidth=1.5;s.stroke();
    // Light comes in at the top and gathers again on the far side.
    s.beginPath();s.arc(1,0,11,.35,1.7);s.strokeStyle=mud?'#b98d6250':'#f4fbffc8';s.lineWidth=mud?1.6:3;s.lineCap='round';s.stroke();
    ellipse(s,-4,-7,mud?3.2:5,mud?1.2:2.7,mud?'#f3d9b4a8':'#ffffff');
    ellipse(s,4,-9,1.4,1,'#fffdf5');
    s.restore();
  }
  const g=s.createRadialGradient(288,32,0,288,32,30);
  g.addColorStop(0,'#cddbe0a0');g.addColorStop(.62,'#a4b7c08c');g.addColorStop(.82,'#e3edf0a8');g.addColorStop(1,'#dbe6ea00');
  s.fillStyle=g;s.fillRect(256,0,64,64);
  return s.canvas;
}
// The arena through a long lens: two reductions, then an average of shifted copies.
function farArena(bg){
  const a=layer(320,180),b=layer(160,90),out=layer(160,90);
  for(const s of [a,b,out])s.imageSmoothingQuality='high';
  a.drawImage(bg,0,0,320,180);b.drawImage(a.canvas,0,0,160,90);
  out.globalAlpha=1;out.drawImage(b.canvas,0,0);
  for(let i=1;i<24;i++){
    const t=i*2.4,d=Math.sqrt(i/24)*3.4;
    out.globalAlpha=1/(i+1);out.drawImage(b.canvas,Math.cos(t)*d,Math.sin(t)*d);
  }
  return out.canvas;
}
// Contact point and the crown of the other man's head at contact, from the landmarks in
// choreography.js. `burst` is thrown off by the blow: count, share of mud, speed, size.
// `trail` runs off over time: left, right, height, count, share of mud, first and last birth.
const plans={
  hair:  {spot:[18,-268],head:[78,-232],burst:[16,.2,300,4],spray:34},
  noogie:{spot:[48,-262],head:[82,-262],burst:[14,.2,330,4],spray:38},
  flick: {spot:[65,-280],head:[98,-284],burst:[48,.12,540,4.2],spray:26},
  burn:  {spot:[-19,-236],burst:[14,.5,260,4],trail:[-58,34,-222,40,.45,.24,.6]},
  wedgie:{spot:[13,-298],trail:[34,166,-44,54,.62,.24,.62]},
  wet:   {spot:[99,-269],head:[100,-276],burst:[16,0,270,3.2],spray:24},
  dead:  {spot:[126,-211],burst:[84,.62,640,6]},
  horse: {spot:[43,-105],burst:[84,.7,580,6]},
  belly: {spot:[66,-184],burst:[88,.66,660,6]},
  beef:  {spot:[106,-256],head:[118,-268],burst:[96,.3,720,6],spray:42},
  star:  {spot:[147,-250],head:[150,-262],burst:[26,.1,360,4],spray:22}
};
// Every drop has a birth time on the move's own clock, so a cut or a pause never disturbs it.
// Coordinates start from the midpoint of the pair, with +x toward the defender.
function splashFor(name){
  const {spot:[sx,sy],head,burst,spray,trail}=plans[name],hit=named[name].contact,list=[];
  const r=rng(name.length*37+name.charCodeAt(0));
  const add=(x,y,vx,vy,born,size,mud)=>list.push({x,y,vx,vy,born,size,kind:(mud?2:0)+(r()<.62?1:0)});
  if(burst)for(let i=0;i<burst[0];i++){
    // Fast drops start further out, so the first picture is already a crown and not a cluster.
    const a=-1.75+r()*2.9,u=r()**1.5,v=burst[2]*(.22+u),d=6+u*46;
    add(sx+Math.cos(a)*d,sy+Math.sin(a)*d*.9,v*Math.cos(a),v*Math.sin(a)-80,hit-.004+r()*.012,.8+burst[3]*r()**3*(1.1-u*.5),r()<burst[1]);
  }
  // Wet hair throws an arc of fine beads.
  if(spray)for(let i=0;i<spray;i++){
    const a=-2.75+i/spray*2.7+r()*.2,u=r();
    add(head[0]+Math.cos(a)*(22+u*26),head[1]+Math.sin(a)*(20+u*26),Math.cos(a)*(90+u*330),Math.sin(a)*(90+u*330),hit-.06+r()*.09,.8+r()**2.4*3.2,r()<.1);
  }
  if(trail)for(let i=0;i<trail[3];i++)
    add(trail[0]+r()*(trail[1]-trail[0]),trail[2]+r()*16-8,r()*60-30,r()*50,trail[5]+r()*(trail[6]-trail[5]),1+r()**2*3.6,r()<trail[4]);
  // Boots drive low crowns up out of the pool.
  for(let i=0;i<46;i++){
    const side=r()*2-1,v=130+r()**1.6*470;
    add([-62,28,68,150][i%4]+side*22,-1-r()*5,side*(70+r()*170),-v,hit-.09+r()*.07,1+r()**2*4.4,r()<.6);
  }
  return list;
}

Object.assign(Renderer.prototype,{
  // Set the live camera and particles aside. They carry on from the same instant afterwards.
  openReel(reel){
    this.closeReel();
    this.live={time:this.time,fx:this.fx,shake:this.shake,flash:this.flash,burst:this.burst};
    this.fx=[];this.shake=this.flash=this.burst=0;
    this.splash=splashFor(reel.name);
  },
  closeReel(){
    if(!this.live)return;
    // The next painted frame finds its own framing for wherever the fighters are now.
    Object.assign(this,this.live,{live:null,splash:null,zoom:0});
  },
  drop(kind,x,y,size,angle,stretch=1,alpha=1){
    const {c}=this;
    c.save();c.translate(x,y);c.rotate(angle);c.globalAlpha=alpha;
    c.drawImage(this.drops,kind*64,0,64,64,-size*1.6*stretch,-size*1.6/Math.sqrt(stretch),size*3.2*stretch,size*3.2/Math.sqrt(stretch));
    c.restore();
  },
  splashes(t){
    for(const p of this.splash){
      const a=t-p.born;if(a<0)continue;
      const y=p.y+p.vy*a+635*a*a;
      if(y>5&&a>.02)continue;
      const vy=p.vy+1270*a,v=Math.hypot(p.vx,vy);
      this.drop(p.kind,p.x+p.vx*a,y,p.size,Math.atan2(vy,p.vx),1+Math.min(1.3,v/420),Math.min(1,.4+a*50));
    }
  },
  // Slow birds by depth. `set` picks the flight plan, `u` is seconds on the reel.
  flock(set,u,box,front,dir,seed=0){
    const {c,doves}=this,{w,top,ih}=box,unit=Math.min(w*(w<ih?.9:.62),ih),drift=((seed*.382)%1-.5)*.16;
    const bird=(x,y,size,i,tilt,blur,alpha,d=1)=>doves.draw(c,w*(dir>0?x:1-x),top+ih*(y+(front?0:drift*(i%2?1:-1))),unit*size,u*1.15+i*.29+seed*.17,dir*d,tilt,blur,alpha);
    if(set==='eyes'||set==='duel'){
      // One bird sweeps past the lens just as the camera cuts. `u` runs from the cut.
      if(front){if(Math.abs(u)<.42)bird(.5+u*3.1,.8-u*.5,1.25,0,-.2,true,.94)}
      else if(set==='eyes')for(let i=0;i<3;i++)bird(.99-i*.13-u*.16,.27+i*.17-u*.11,.27-i*.035,i,-.22,true,.7,-1);
    }else if(set==='two'){
      if(!front)for(let i=0;i<4;i++)bird([.07,.17,.9,.81][i]+u*(i<2?.03:-.03),[.5,.24,.4,.17][i]-u*.1,[.2,.14,.19,.13][i],i,-.26,false,1,i<2?1:-1);
    }else if(set==='near'){
      if(!front)for(let i=0;i<2;i++)bird(.12+i*.2+u*.1,.2+i*.2-u*.07,.36-i*.1,i,-.3,true,.62);
    }else if(set==='wide'||set==='curtain'){
      const many=set==='curtain'?11:7;
      if(!front)for(let i=0;i<many;i++){
        const [a,b,s,,q]=doves.birds[i],d=i%2?-1:1,row=(i>>1)/(many/2),edge=.5+d*(.17+.27*((i*.618)%1)+.05*a);
        bird(edge+d*u*(.05+.07*q),.66-row*.6-b*.06-u*(.12+.1*a),.13+s*.14,i*1.7,-.42,false,1,d);
      }
      else bird(1.24-u*.46,.94-u*.17,.92,3,-.24,true,.9,-1);
    }
  },
  // Lines of ink that close on the point of contact.
  focusLines(x,y,amount,seed){
    const {c,w,h}=this,r=rng(seed*991+7),far=Math.hypot(w,h);
    c.save();c.translate(x,y);
    for(let i=0;i<54;i++){
      const a=(i+r())/54*TAU,start=far*(.2+r()*.17+.22*(1-amount)),width=.004+r()*.011;
      c.beginPath();c.moveTo(Math.cos(a)*start,Math.sin(a)*start);
      c.lineTo(Math.cos(a-width)*far,Math.sin(a-width)*far);c.lineTo(Math.cos(a+width)*far,Math.sin(a+width)*far);
      c.fillStyle=i%4?'rgba(6,9,12,'+.62*amount+')':'rgba(255,238,207,'+.4*amount+')';c.fill();
    }
    c.restore();
  },
  arena(box,floor,scale,pan,soft,over){
    const {c,w}=this,bottom=box.top+box.ih+over;
    const bx=clamp(w/2-640*scale-pan*scale*.38,w+over-1280*scale,-over);
    const by=clamp(floor-599*scale,bottom-720*scale,box.top-over);
    // The live pool's moving slices are slow to paint under a tilted camera, and slow motion hides them.
    c.drawImage(soft?this.far:this.art.bg,bx,by,1280*scale,720*scale);
  },
  faces(reel,box){
    const {c,w,portrait}=this,{top,ih}=box,{f,e}=reel.q,k=reel.k,dir=f.dir;
    const s=portrait?w/318:ih/318;
    c.drawImage(this.far,-w*.1-w*.05*k*dir,top-ih*.2,Math.max(w*1.2,ih*2.5),ih*1.4);
    c.fillStyle='#07101a70';c.fillRect(0,top,w,ih);
    if(reel.shot.kind==='eyes'){
      this.flock('eyes',reel.at,box,false,dir,reel.seed);
      // The face belongs to the voice: the man about to be hit, or the attacker when there is no line.
      const [man,d]=reel.speaks?[e,-dir]:[f,dir];
      this.portraitArt(man.id,w*(.5-d*(portrait?.05:.1)+d*.03*k),top+ih*(portrait?.4:.43),s*(1.04+.09*k),d);
      return;
    }
    // Each man keeps his own side of the screen. The attacker takes the larger share.
    const slide=(1-smooth(clamp(k*3.4,0,1)))*.5,mid=portrait?.55:.5+dir*.06,lean=portrait?ih*.055:ih*.16;
    for(const [man,mine] of [[e,false],[f,true]]){
      const d=mine?dir:-dir,left=d>0,edge=w*mid;
      c.save();c.beginPath();
      if(portrait){
        const y=top+ih*mid;
        if(mine){c.moveTo(0,top);c.lineTo(w,top);c.lineTo(w,y-lean);c.lineTo(0,y+lean)}
        else{c.moveTo(0,y+lean);c.lineTo(w,y-lean);c.lineTo(w,top+ih);c.lineTo(0,top+ih)}
      }else if(left){c.moveTo(0,top);c.lineTo(edge+lean,top);c.lineTo(edge-lean,top+ih);c.lineTo(0,top+ih)}
      else{c.moveTo(edge+lean,top);c.lineTo(w,top);c.lineTo(w,top+ih);c.lineTo(edge-lean,top+ih)}
      c.closePath();c.clip();
      c.fillStyle=mine?'#3b130fc4':'#0a1722b0';c.fillRect(0,top,w,ih);
      const x=portrait?w*(.5-d*(.04+slide)+d*.03*k):left?edge*(.5-slide)+w*.02*k:edge+(w-edge)*(.5+slide)-w*.02*k;
      const y=portrait?top+ih*(mine?.27:.79):top+ih*.42;
      this.portraitArt(man.id,x,y,(portrait?w/390:Math.max(ih/430,w/1500))*(1.02+.07*k)*(mine?1.06:1),d);
      if(!mine){c.fillStyle='#07101a59';c.fillRect(0,top,w,ih)}
      c.restore();
    }
    c.save();c.beginPath();
    if(portrait){c.moveTo(-9,top+ih*mid+lean);c.lineTo(w+9,top+ih*mid-lean)}
    else{c.moveTo(w*mid+lean,top);c.lineTo(w*mid-lean,top+ih)}
    c.strokeStyle='#160806';c.lineWidth=9;c.stroke();c.strokeStyle='#ffe9c4';c.lineWidth=2.5;c.stroke();c.restore();
  },
  // The generated clip for this move, if one was packed and has finished decoding.
  drawClip({f,e,m,t},clip){
    const {c}=this,i=clipFrame(clip,m.name,t),mid=(f.x+e.x)/2,s=clip.height/clip.h;
    c.save();c.translate(mid,4-floorAt(mid));c.scale(f.dir*s,s);
    c.drawImage(clip.image,i%clip.columns*clip.w,Math.floor(i/clip.columns)*clip.h,clip.w,clip.h,-clip.center,-clip.ground,clip.w,clip.h);
    c.restore();
  },
  action(reel,box){
    const {c,w,portrait}=this,{q,shot,k,clip}=reel,{top,ih,cy}=box,{f,e}=q,dir=f.dir;
    const p=1-(1-k)**1.7,[[x0,y0],[x1,y1]]=shot.at,[b0,b1]=shot.box;
    let ax=blend(x0,x1,p)+Math.sin(reel.at*1.9)*1.6,ay=blend(y0,y1,p)+Math.cos(reel.at*1.5)*1.3;
    // A tall frame stays nearer the midpoint, so both faces remain in the close-up.
    if(portrait&&shot.kind==='near')ax*=shot.tall||.55;
    if(shot.kind==='near'&&clip?.focus){ax+=clip.focus[0]-(x0+x1)/2;ay+=clip.focus[1]-(y0+y1)/2}
    const zoom=Math.min(w/blend(b0[0],b1[0],p),ih/blend(b0[1],b1[1],p));
    const base=Math.min(w/408,ih/336),mid=(f.x+e.x)/2,ground=4-floorAt(f.x);
    const roll=blend(...shot.roll,p)*Math.PI/180*dir*(portrait?.8:1);
    const {contact:hit,spread=96}=named[q.m.name],since=q.t-hit;
    const flash=since>=0?Math.max(0,1-since*9):0,jolt=flash*flash*6;
    const over=Math.sin(Math.abs(roll))*Math.max(w,ih)*.6+14;
    c.save();
    c.translate(w/2+Math.sin(reel.at*97)*jolt,cy+Math.cos(reel.at*83)*jolt);c.rotate(roll);c.translate(-w/2,-cy);
    const floor=cy-ay*zoom;
    this.arena(box,floor,Math.max(w/1130,this.h/670)*1.06*(zoom/base)**.55,mid+dir*ax,shot.blur,over);
    c.fillStyle=gradient(c,top,ih,shot.kind==='curtain'?[[0,'#070b10d8'],[.6,'#1a1113a0'],[1,'#120b08c8']]:
      [[0,'#07101b9c'],[.5,'#22344440'],[.8,'#ffdca40d'],[1,'#170f0a90']]);
    c.fillRect(-over,top-over,w+2*over,ih+2*over);
    if(shot.kind==='curtain'){
      const d=Math.min(w*.92,ih*.9);
      c.save();c.globalAlpha=Math.min(1,k*5)*.96;c.translate(w/2,cy-ih*.045-k*ih*.02);c.rotate(-.16);
      c.drawImage(this.sun,-d/2,-d/2,d,d);c.restore();
    }
    this.flock(shot.kind,k*shot.len,box,false,dir,reel.seed);
    c.save();c.translate(w/2,cy);c.scale(zoom,zoom);c.translate(-mid-dir*ax,-ground-ay);
    if(!shot.blur)this.gravel();
    for(const man of [f,e]){
      const y=-floorAt(man.x),x=man===f?mid-dir*spread:mid+dir*spread;
      ellipse(c,x,y,132,12,'#140d0a86');
      if(y)continue;
      for(let j=0;j<4;j++){
        const u=((q.t*1.5+j*.25)%1);
        c.strokeStyle='rgba(246,224,190,'+.5*(1-u)+')';c.lineWidth=1.6*(1-u)+.4;
        c.beginPath();c.ellipse(x,y,70+u*120,6+u*14,0,0,TAU);c.stroke();
      }
    }
    if(!floorAt(f.x)&&!floorAt(e.x)&&!shot.blur){
      c.save();c.scale(1,-1);c.globalAlpha=.17;this.cast(q,clip,false);c.restore();
    }
    // A low light behind the point of contact lifts both outlines off the pit.
    const [sx,sy]=clip?.focus||plans[q.m.name].spot;
    if(shot.blur||flash){
      const a=(shot.blur?.2:0)+.55*flash,g=c.createRadialGradient(0,0,4,0,0,190);
      g.addColorStop(0,'rgba(255,214,150,'+a+')');g.addColorStop(1,'rgba(255,170,90,0)');
      c.save();c.translate(mid+dir*sx,ground+sy);c.globalCompositeOperation='lighter';c.fillStyle=g;c.fillRect(-190,-190,380,380);c.restore();
    }
    this.cast(q,clip);
    c.save();c.translate(mid,ground);c.scale(dir,1);this.splashes(q.t);c.restore();
    c.restore();
    if(shot.kind==='near'&&flash>0){
      const x=w/2+dir*(sx-ax)*zoom,y=cy+(sy-ay)*zoom;
      this.focusLines(x,y,flash,Math.floor(reel.at*15));
    }
    c.restore();
    // Beads hang between the lens and the men, drifting against the camera.
    const r=rng(shot.kind.length*13+reel.index*7),unit=Math.min(w,ih);
    for(let i=0;i<(shot.blur?15:9);i++){
      const z=r(),a=r(),b=r(),big=i<3;
      const x=((a-dir*k*(.03+.07*z)+1)%1)*w,y=top+((b+k*.05*(1+z))%1)*ih;
      if(big&&Math.hypot(x/w-.5,(y-top)/ih-.5)<.33)continue;
      this.drop(big?4:i%3?1:0,x,y,unit*(big?.034+z*.03:.004+z*.008),big?0:1.35+a*.4,1,big?.5:.9);
    }
    if(flash>0){c.fillStyle='rgba(255,232,196,'+.26*flash**3+')';c.fillRect(0,top,w,ih)}
  },
  // Only the men are worth the better, slower scaling. They are drawn well above their own size here.
  cast(q,clip,fine=true){
    const {c}=this;
    c.save();if(fine)c.imageSmoothingQuality='high';
    if(clip)this.drawClip(q,clip);else this.pair(q);
    c.restore();
  },
  reel(reel,dt){
    const {c,w,h,portrait}=this;
    this.time+=dt*.34;
    const bars=smooth(clamp(reel.at*6,0,1)),pad=portrait?[.15,.175]:[.115,.125];
    const top=h*pad[0]*bars,low=h*pad[1]*bars,ih=h-top-low,box={w,top,ih,cy:top+ih/2};
    const face=!reel.shot.t;
    // Decide once, on the first picture that shows the move, so the art never changes mid-replay.
    if(!face&&reel.clip===undefined)reel.clip=this.store.choose(reel.q.f.id,reel.name);
    const seed=reel.seed=reel.name.charCodeAt(0)+reel.name.length*3;
    c.save();c.beginPath();c.rect(0,top,w,ih);c.clip();
    if(face)this.faces(reel,box);else this.action(reel,box);
    this.flock('eyes',reel.at-reel.shots[0].len,box,true,reel.q.f.dir,seed);
    if(!face)this.flock(reel.shot.kind,reel.k*reel.shot.len,box,true,reel.q.f.dir,seed);
    c.save();c.translate(0,top);this.vignette(ih,.66);c.restore();
    c.restore();
    c.fillStyle='#040608';c.fillRect(0,0,w,top);c.fillRect(0,h-low,w,low);
    const flash=Math.max(.34*(1-reel.at/.16),reel.fade*.72);
    if(flash>0){c.fillStyle='rgba(255,236,206,'+flash+')';c.fillRect(0,top,w,ih)}
  }
});
export function prepareReels(render,store){
  render.store=store;render.doves=new Doves();render.drops=dropArt();render.far=farArena(render.art.bg);
}
