import {Vector3} from '../vendor/three/build/three.module.js'

const spots=[[-3.3,6.3],[-2.3,5.1],[0,4.9],[2.3,5.1],[3.3,6.3]].map(([x,z])=>{
  const distance=Math.hypot(x,z)
  return {x,z,points:distance>6?3:2,target:.52+(distance-4.9)*.115}
})
export class Round {
  gravity=17
  score=0
  shots=0
  makes=0
  streak=0
  fire=false
  index=2
  pos=new Vector3()
  age=0
  power=0
  aim=0
  flight=null
  input=null
  constructor(effect){
    this.effect=effect
    this.resetBall()
  }
  get spot(){return spots[this.index]}
  get perfect(){return Math.abs(this.power-this.spot.target)<=.062}
  resetBall(){
    this.pos.set(this.spot.x,1.46,this.spot.z-.35)
    this.flight=null
    this.age=this.aim=this.power=0
  }
  move(dir){
    if(this.flight)return
    if(this.input){
      this.aim=Math.max(-2,Math.min(2,this.aim+.14*dir))
    }else{
      this.index=(this.index+dir+spots.length)%spots.length
      this.resetBall()
      this.effect('dribble')
    }
  }
  velocity(){
    // Solve for a descending crossing at rim height at ideal power.
    const t=1.08+(this.spot.target-.52)*.65
    const delta=this.power-this.spot.target
    const error=delta*(.22+Math.min(.88,Math.abs(delta)*2.2))
    const scale=1+error*.64
    const v=new Vector3(-this.pos.x,0,-this.pos.z).multiplyScalar(scale/t)
    v.x+=this.aim/t
    v.y=(3.1-this.pos.y)/t+this.gravity*t/2+error*3
    return v
  }
  shoot(){
    if(!this.input||this.flight)return
    this.input=null
    this.shots++
    this.flight={v:this.velocity(),perfect:this.perfect,history:[],after:0,age:0}
    this.effect(this.perfect?'perfect':'dribble')
  }
  update(seconds){
    const f=this.flight
    if(!f)return
    while(seconds>0&&this.flight){
      const dt=Math.min(seconds,1/180)
      this.step(dt)
      seconds-=dt
    }
  }
  step(dt){
    const f=this.flight,p=this.pos,v=f.v
    if(Math.floor(f.age*55)!==Math.floor((f.age+dt)*55)){
      f.history.unshift(p.clone())
      if(f.history.length>12)f.history.pop()
    }
    this.age+=dt
    f.age=this.age
    const lastY=p.y
    p.addScaledVector(v,dt)
    p.y-=this.gravity*dt*dt/2
    v.y-=this.gravity*dt
    if(f.made||f.missed){
      f.after+=dt
      if(f.made){p.x*=.94;p.z*=.94}
      if(f.after>.37)this.resetBall()
      return
    }
    if(Math.abs(p.x)<1.68&&p.y>2.67&&p.y<4.88&&p.z<-.415&&p.z>-.83&&v.z<0){
      p.z=-.415
      v.z*=-.63
      this.effect('board')
    }
    // Nearest point on the circular rim, expanded by the ball radius.
    const r=Math.hypot(p.x,p.z)
    if(Math.hypot(r-.48,p.y-3.1)<.282){
      const normal=new Vector3(p.x*(1-.48/r),p.y-3.1,p.z*(1-.48/r))
      const depth=.282-normal.length()
      normal.normalize()
      p.addScaledVector(normal,depth)
      const speed=v.dot(normal)
      if(speed<0){
        v.addScaledVector(normal,-1.58*speed)
        if(!f.rim)this.effect('rim')
        f.rim=true
      }
    }
    if(lastY>=3.1&&p.y<3.1&&Math.hypot(p.x,p.z)<.48){
      f.made=true
      this.makes++
      const points=(this.spot.points+(f.rim?0:1))*(this.fire?2:1)
      this.score+=points
      this.streak=f.perfect?this.streak+1:0
      if(this.streak===3&&!this.fire){
        this.fire=true
        this.effect('fire')
      }
      v.set(0,-4,0)
      this.effect('swish',(f.rim?'Bucket':'Swish!')+' +'+points)
    }else if(p.y<.24||f.age>2.15||p.z<-1.4){
      f.missed=true
      this.streak=0
      this.fire=false
      v.y=Math.abs(v.y)*.42
      this.effect('dribble',Math.abs(this.aim)>.3?'Off target':this.power<this.spot.target?'Too short':'Too strong')
    }
  }
}
