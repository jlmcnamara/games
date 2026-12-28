import {track} from './levels.js';

export const STEP=1/120, MAX=950, RUN=385;
export const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const approach=(x,y,d)=>x+clamp(y-x,-d,d);
export function platform(m,t){
  return {x:m.x+m.dx*Math.sin(t*2),y:m.y+m.dy*Math.sin(t*2.35),width:m.width};
}
export function toy(o,t){
  return {x:o.x+(o.kind==='block'?80*Math.sin(t*2):0),y:o.y-34-(o.kind==='ball'?132*Math.abs(Math.sin(t*3.7)):0)};
}
export const railY=(rail,x)=>rail.y+(x-rail.x)*rail.slope;
export function clockText(t){return Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0')}

export class Run {
  constructor(index,signal=()=>{}){
    this.course=track(index);
    this.signal=signal;
    this.ticks=this.time=this.score=this.buffer=this.grace=this.inv=this.charge=this.lock=0;
    this.jumpHeld=this.rollHeld=this.cuttable=this.done=false;
    this.start={x:195,y:0};
    this.hero={...this.start,vx:235,vy:0,spin:0,stride:0,facing:1,ground:true,roll:false};
    this.assist=true;
    this.burst=0;
    this.wind=0;
    this.falls=this.bumps=this.laps=0;
    this.scatters=[];
  }
  emit(type,x=this.hero.x,y=this.hero.y-42){
    this.signal(type,x,y);
  }
  bump(){
    const p=this.hero;
    if(this.inv>0||this.time<8)return;
    this.bumps++;this.inv=1.75;
    const count=Math.min(3,this.score);
    this.score-=count;
    for(let i=0;i<count;i++)this.scatters.push({x:p.x,y:p.y-53,vx:100+i*110,vy:-515+i*60,life:2.1});
    p.vx*=.57;p.vy=-375;p.ground=false;p.mover=null;
    this.cuttable=false;
    this.emit('bump');
  }
  launch(v,why){
    const p=this.hero;
    p.ground=false;p.mover=p.rail=null;
    p.vy=-v;this.grace=0;this.buffer=0;
    this.cuttable=why==='jump';this.emit(why,p.x,p.y);
  }
  step(keys={}){
    if(this.done)return;
    const p=this.hero,c=this.course,d=STEP;
    this.time=++this.ticks*d;
    const t=this.time,ox=p.x,oy=p.y;
    for(const k of ['buffer','grace','inv','burst','lock'])this[k]=Math.max(0,this[k]-d);
    if(keys.jump&&!this.jumpHeld)this.buffer=.135;
    this.jumpHeld=!!keys.jump;
    if(keys.left||keys.right||keys.roll||t>3.25)this.assist=false;
    const dir=(keys.right?1:0)-(keys.left?1:0)||(this.assist?1:0);
    if(p.loop){
      // Follow arc length instead of resolving discrete contacts on the ceiling.
      const q=p.loop;
      p.vx=clamp(p.vx-485*Math.sin(p.angle)*d,550,MAX);
      p.angle+=p.vx*d/q.r;
      if(p.angle>=Math.PI*2){
        p.x=q.x+(p.angle-Math.PI*2)*q.r;p.y=q.y;p.loop=null;
        p.ground=true;this.laps++;this.burst=.55;
      }else{
        p.x=q.x+q.r*Math.sin(p.angle);
        p.y=q.y-q.r+q.r*Math.cos(p.angle);
      }
    }else{
      const m=p.mover,segment=c.part(ox);
      if(m){
        const a=platform(m,t-d),b=platform(m,t);
        p.x+=b.x-a.x;p.y=b.y;
      }
      const slope=p.rail?p.rail.slope:p.ground&&!m?segment.slope:0;
      if(p.ground)this.grace=.105;
      if(keys.roll&&!this.rollHeld){
        if(p.ground&&!p.rail&&Math.abs(p.vx)<126)this.charge=.01;
        else{this.burst=.55;this.emit('roll')}
      }
      if(keys.roll&&!this.charge&&!p.rail)this.wind=Math.min(1,this.wind+d*1.4);
      if(!keys.roll&&this.wind){
        if(this.wind>.22&&p.ground&&!p.rail){
          p.vx=p.facing*Math.min(MAX,Math.max(440,Math.abs(p.vx))+this.wind*470);
          this.burst=.78;this.emit('roll');
        }
        this.wind=0;
      }
      this.rollHeld=!!keys.roll;
      if(this.charge){
        if(dir)p.facing=dir;
        p.vx=0;
        this.charge=Math.min(1,this.charge+d*1.55);
        if(!keys.roll||this.buffer){
          p.vx=(545+405*this.charge)*p.facing;
          this.charge=0;this.burst=1.1;this.buffer=0;this.emit('roll');
        }
      }else{
        if(this.buffer&&this.grace)this.launch(915,'jump');
        if(!keys.jump&&this.cuttable&&p.vy< -408){p.vy=-408;this.cuttable=false}
        const auto=p.ground&&slope>.25&&p.vx>85;
        if(auto&&!p.roll&&!p.rail)this.emit('roll');
        p.roll=!p.rail&&(!!keys.roll||auto||this.burst>0||Math.abs(p.vx)>RUN+60);
        if(dir){
          const drive=dir*p.vx;
          if(drive<RUN)p.vx=approach(p.vx,dir*RUN,d*(drive<0?2050:p.ground?1370:780));
          else if(!this.burst)p.vx=approach(p.vx,dir*RUN,d*(p.roll?154:440));
        }else if(!this.burst)p.vx=approach(p.vx,0,d*(p.roll?204:p.ground?1160:90));
        if(p.ground&&p.roll)p.vx+=slope*1260*d;
        if(p.rail)p.vx=approach(p.vx,dir<0?-RUN:MAX,1050*d);
        p.vx=clamp(p.vx,-MAX,MAX);
        if(Math.abs(p.vx)>12)p.facing=Math.sign(p.vx);
      }
      if(this.charge)p.roll=true;
      p.x=clamp(p.x+p.vx*d,38,c.end);
      const seg=c.part(p.x),floor=c.floor(p.x);
      if(p.rail){
        if(p.x>p.rail.end||p.x<p.rail.x){p.rail=null;p.ground=false;p.vy=60}
        else p.y=railY(p.rail,p.x);
      }else if(m){
        const pos=platform(m,t);
        if(Math.abs(p.x-pos.x)>m.width*.5+12){p.mover=null;p.ground=false}
      }else if(p.ground){
        if(seg.kind==='gap'){p.ground=false;p.vy=0}
        else p.y=floor;
      }
      if(!p.ground){
        p.vy=Math.min(1450,p.vy+2150*d);
        p.y+=p.vy*d;
        // Compare previous and current feet against each moving surface.
        for(const r of c.rails)if(p.x>=r.x&&p.x<=r.end&&oy<=railY(r,ox)+2&&p.y>=railY(r,p.x)&&p.vy>=0){
          p.rail=r;p.y=railY(r,p.x);p.ground=true;p.roll=false;
          this.emit('rail');break;
        }
        if(!p.ground)for(const lift of c.movers){
          const pos=platform(lift,t);
          if(Math.abs(p.x-pos.x)<=pos.width/2+10&&oy<=platform(lift,t-d).y+1&&p.y>=pos.y){
            p.mover=lift;p.ground=true;p.y=pos.y;break;
          }
        }
        if(seg.kind!=='gap'&&p.y>=floor){
          if(segment.kind==='gap'&&oy>floor+36){
            // Below the lip: stay in the pit, never pass through the landing.
            p.x=ox;p.vx=0;
          }else{p.y=floor;p.ground=true;p.mover=p.rail=null}
        }
        if(p.ground)p.vy=0;
        if(p.y>floor+405){
          // A missed jump earns a spring on the next try. No lives or lost progress.
          const gap=c.part(p.x);
          if(gap.retrySpring){
            c.springs.push(gap.retrySpring);
            gap.retrySpring=null;
          }
          this.falls++;this.inv=1.65;this.wind=this.charge=this.burst=0;
          Object.assign(p,this.start,{ground:true,vx:0,vy:0,roll:false,rail:null,mover:null,facing:1});
          this.emit('return');return;
        }
      }
      for(const s of c.springs)if(p.ground&&Math.abs(s.x-p.x)<54&&Math.abs(s.y-p.y)<12&&!this.lock){
        this.lock=.42;p.vx=clamp(Math.abs(p.vx),555,765);this.burst=.62;
        this.launch(1210,'spring');
      }
      for(const q of c.loops)if(ox<q.x&&p.x>=q.x&&p.ground&&p.y===q.y){
        p.loop=q;p.angle=0;p.x=q.x;p.vx=Math.max(750,p.vx);p.roll=true;
        this.grace=this.buffer=0;this.emit('loop');
      }
    }
    p.spin+=(p.loop?p.vx*d:p.x-ox)/41+this.charge*d*19;
    p.stride+=(p.x-ox)/23;
    const hx=p.x+(p.loop?-Math.sin(p.angle)*37:0),hy=p.y-39*(p.loop?Math.cos(p.angle):1);
    for(const a of c.stars){
      if(a.got||Math.abs(a.x-hx)>62)continue;
      if(Math.hypot(a.x-hx,a.y-hy)<62){a.got=true;this.score++;this.emit('star',a.x,a.y)}
    }
    for(const a of this.scatters){
      a.life-=d;a.x+=a.vx*d;a.vy+=1300*d;a.y+=a.vy*d;
      if(a.y>c.floor(a.x)-20){a.y=c.floor(a.x)-20;a.vy*=-.6}
      if(a.life<1.8&&Math.hypot(a.x-hx,a.y-hy)<61){this.score++;this.emit('star',a.x,a.y);a.life=0}
    }
    if(this.scatters.length)this.scatters=this.scatters.filter(a=>a.life>0);
    for(const a of c.toys){
      const b=toy(a,t);
      if(!a.out&&Math.hypot(hx-b.x,hy-b.y)<62){
        if(p.roll||(!p.ground&&p.vy>0&&hy<b.y-26)){
          a.out=t;this.emit('pop',b.x,b.y);
          if(!p.ground)p.vy=-660;
        }else this.bump();
      }
    }
    for(const a of c.flags)if(p.x>=a.x&&!a.got){
      this.start={x:a.x,y:a.y};a.got=true;this.emit('checkpoint',a.x,a.y-90);
    }
    if(p.x>=c.goal){this.done=true;this.emit('clear')}
  }
}
