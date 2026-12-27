import * as T from '../lib/three/build/three.module.js'

const scene = new T.Scene()
const camera = new T.PerspectiveCamera(48,1,.05,70)
let court=document.getElementById('court')
const safe=court.hasAttribute('data-safe')
const lightMode=safe || matchMedia('(pointer: coarse)').matches
const LitMaterial=lightMode ? T.MeshLambertMaterial : T.MeshStandardMaterial
function createRenderer(){
  const minimal={antialias:false,alpha:false,depth:true,stencil:false,powerPreference:'default'}
  for(let attempt=1;attempt<=3;attempt++){
    if(attempt>1){
      const fresh=court.cloneNode(false)
      court.replaceWith(fresh)
      court=fresh
    }
    court.dataset.attempt=attempt
    try{
      const options=attempt===1 ? {antialias:!safe} : minimal
      const renderer=new T.WebGLRenderer({canvas:court,...options})
      if(renderer.getContext().isContextLost())throw new Error('WebGL context already lost')
      court.dataset.rendererAttempt=attempt
      return renderer
    }catch(error){
      if(attempt===3)throw error
      console.warn('Renderer attempt',attempt,error)
    }
  }
}
const renderer=createRenderer()

// Attach only complete effects. Keep track of them for lazy GPU upload failures.
const extras=[]
function optional(name,parent,build){
  const group=new T.Group()
  try{
    const result=build(group)
    parent.add(group)
    extras.push(group)
    return result
  }catch(error){
    console.warn('Skipping '+name,error)
  }
}
const pi = Math.PI, white=0xe4f5ff, blue=0x155198, dark=0x101f40
const flat = color => new T.MeshBasicMaterial({color})
const cyan = flat(0x62faff), amber = flat(0xffad36)
function mesh(parent,geo,texture,x,y,z){
  const obj = new T.Mesh(geo,texture.isMaterial ? texture : new LitMaterial({color:texture}))
  obj.position.set(x,y,z)
  parent.add(obj)
  return obj
}
const cube = new T.BoxGeometry(), globe = new T.SphereGeometry(1,32,20)
function box(p,c,x,y,z,w,h,d){
  const obj=mesh(p,cube,c,x,y,z)
  obj.scale.set(w,h,d)
  return obj
}
function oval(p,c,x,y,z,w,h=w,d=w){
  const obj=mesh(p,globe,c,x,y,z)
  obj.scale.set(w,h,d)
  return obj
}
function texture(w,h,paint){
  const canvas=document.createElement('canvas')
  const scale=lightMode ? Math.min(1,1024/w) : 1
  canvas.width=w*scale
  canvas.height=h*scale
  const ctx=canvas.getContext('2d',{willReadFrequently:true})
  ctx.scale(scale,scale)
  paint(ctx)
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  if(lightMode){
    map.generateMipmaps=false
    map.minFilter=map.magFilter=T.LinearFilter
    map.anisotropy=1
  }else map.anisotropy=4
  return map
}
function panel(p,map,x,y,z,w,h){
  return mesh(p,new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map,transparent:true}),x,y,z)
}
function glow(c,x,y,r,color){
  const g=c.createRadialGradient(x,y,0,x,y,r)
  g.addColorStop(0,color)
  g.addColorStop(1,color+'00')
  c.fillStyle=g
  c.fillRect(x-r,y-r,2*r,2*r)
}
let lightMap
function strip(x,y,z,w,h){
  box(scene,cyan,x,y,z,w,h,.06)
  if(!safe)optional('strip glow',scene,group=>{
    lightMap ??= texture(128,128,c=>glow(c,64,64,64,'#26eaff'))
    const shine=panel(group,lightMap,x,y,z+.04,w*1.55,h*15)
    shine.material.opacity=.6
    shine.material.depthWrite=false
    shine.material.blending=T.AdditiveBlending
  })
}
const space=optional('sky',scene,group=>{
  const sky=texture(2048,768,c=>{
    c.fillStyle='#0a1036'
    c.fillRect(0,0,2048,768)
    glow(c,620,470,575,'#7034b0')
    glow(c,1420,625,630,'#185ea7')
    for(let i=0;i<2600;i++){
      const x=Math.random()*2048,y=Math.random()*768,r=Math.random()**5*1.8+.35
      c.fillStyle='#e8f8ff'
      c.fillRect(x,y,r,r)
      if(i%50===0){
        glow(c,x,y,14,'#708bff')
        c.fillStyle='white'
        c.fillRect(x-4,y,9,1)
        c.fillRect(x,y-4,1,9)
      }
    }
    function planet(x,y,r,colors,rings){
      c.save()
      c.translate(x,y)
      c.scale(r,r)
      c.rotate(-.3)
      glow(c,0,0,1.45,colors[0])
      function ring(start){
        for(const [width,size] of [[.11,1.64],[.025,1.78],[.04,1.49]]){
          c.beginPath()
          c.ellipse(0,0,size,size*.19,0,start,start+pi)
          c.strokeStyle='#ffcfabbf'
          c.lineWidth=width
          c.stroke()
        }
      }
      if(rings)ring(pi)
      c.save()
      c.beginPath()
      c.arc(0,0,1,0,2*pi)
      c.clip()
      const g=c.createLinearGradient(0,-1,0,1)
      colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color))
      c.fillStyle=g
      c.fillRect(-1,-1,2,2)
      for(let i=0;i<36;i++){
        c.strokeStyle=i%2?'#ffffff22':'#44176622'
        c.lineWidth=Math.random()*.1
        c.beginPath()
        c.ellipse(0,i/16-1.4,1.4,.26,0,0,pi)
        c.stroke()
      }
      const shade=c.createRadialGradient(-.35,.65,0,-.35,.65,1.65)
      shade.addColorStop(0,'#100e46')
      shade.addColorStop(.64,'#20115a55')
      shade.addColorStop(1,'#ffffff77')
      c.fillStyle=shade
      c.fillRect(-1,-1,2,2)
      c.restore()
      if(rings)ring(0)
      c.restore()
    }
    planet(646,449,120,['#ffd780','#fa7562','#aa3b9e','#42248b'],true)
    planet(1410,456,62,['#a4fdff','#438aff','#221464'])
  })
  const space=panel(group,sky,0,5,-5,32,12)
  space.material.transparent=false
  return space
})
scene.background=new T.Color(0x0a1036)
if(!safe)optional('stars',scene,group=>{
  const horizon=[]
  for(let i=0;i<3000;i++){
    horizon.push(Math.random()*90-45,Math.random()*28-7,-6-Math.random()*4)
  }
  const stars=new T.BufferGeometry()
  stars.setAttribute('position',new T.Float32BufferAttribute(horizon,3))
  group.add(new T.Points(stars,new T.PointsMaterial({color:white,size:.035})))
})
box(scene,dark,0,-.18,3,65,.34,14)
box(scene,dark,0,8.8,-3,64,2,1)

// Deck panels, painted key and three-point arc share one surface.
optional('deck paint',scene,group=>{
  const deck=texture(2048,2048,c=>{
    for(let i=0;i<16;i++)for(let j=0;j<16;j++){
      const x=i*128,y=j*128
      c.fillStyle=(i+j)%2?'#203e66':'#1f395f'
      c.fillRect(x,y,128,128)
      c.strokeStyle='#122847'
      c.lineWidth=2
      c.strokeRect(x,y,128,128)
      c.fillStyle='#42628a'
      for(const u of [5,121])for(const v of [5,121])c.fillRect(x+u,y+v,2,2)
    }
    for(const x of [413,1635]){
      glow(c,x,460,470,'#0a9fd6')
      glow(c,x,1100,320,'#3c4dba')
    }
    glow(c,1024,540,370,'#2967a2')
    c.translate(1024,410)
    c.shadowBlur=12
    c.shadowColor='#00caff'
    c.scale(102.4,102.4)
    c.fillStyle='#167db688'
    c.fillRect(-2,-1,4,5)
    c.lineWidth=.06
    c.strokeStyle='#91ebff'
    c.strokeRect(-6,-1,12,11)
    c.strokeRect(-2,-1,4,5)
    function arc(y,r,a,b){
      c.beginPath()
      c.arc(0,y,r,a,b)
      c.stroke()
    }
    arc(4,1.35,0,pi)
    arc(0,1.25,0,pi)
    c.setLineDash([.28,.18])
    arc(4,1.35,pi,pi*2)
    c.strokeRect(-5.8,-.8,11.6,10.6)
    c.setLineDash([])
    c.shadowColor='#ff7025'
    c.strokeStyle='#ffaf3f'
    c.lineWidth=.095
    arc(0,6,0,pi)
  })
  const floor=panel(group,deck,0,0,6,20,20)
  floor.rotation.x=-pi/2
  floor.material.transparent=false
})
box(scene,dark,0,.42,-3,64,.84,.6)
for(const s of [-1,1]){
  strip(s*5,.82,-2.67,9.8,.06)
  box(scene,blue,s*7,.1,4,.24,.2,14)
  box(scene,cyan,s*6.86,.14,4,.04,.08,14)
  for(const x of [2.9,8.4]){
    box(scene,dark,s*x,4,-3, .42,10,.55).rotation.z=-s*.16
    box(scene,cyan,s*x,4,-2.7,.055,8,.05).rotation.z=-s*.16
  }
  for(let i=0;i<3;i++){
    const x=s*(5.6+i%2*1.55), y=.76+1.52*Math.floor(i/2),z=-1.4
    box(scene,dark,x,y,z,1.5,1.5,1.5)
    const paint=i===1?0x4578af:0xf18625
    box(scene,paint,x,y,z,1.39,1.39,1.55)
    box(scene,dark,x,y,z+.78,1.16,1.16,.02)
    for(const a of [-1,1])box(scene,paint,x,y,z+.81,1.52,.14,.04).rotation.z=a*pi/4
    for(const a of [-1,1]){
      box(scene,dark,x+a*.61,y+.63,z+.81,.24,.19,.07)
      box(scene,dark,x+a*.61,y-.63,z+.81,.24,.19,.07)
    }
    box(scene,amber,x,y+.5,z+.84,.38,.07,.05)
  }
}
box(scene,dark,0,7.65,-3,64,.8,1)
box(scene,cyan,0,7.25,-2.5,62,.07,.06)

// Basket faces positive Z.
box(scene,dark,0,1.53,-1.45,.38,3.06,.48)
box(scene,blue,0,.65,-1.45,.86,1.3,.8)
box(scene,cyan,0,1.6,-1.19,.08,1.5,.05)
box(scene,dark,0,3.03,-1,.3,.3,1)
const glass = new T.MeshBasicMaterial({color:0x2468aa,transparent:true,opacity:.64})
box(scene,glass,0,3.78,-.69,2.9,1.75,.08)
for(const s of [-1,1]){
  box(scene,white,s*1.45,3.78,-.65,.095,1.86,.15)
  box(scene,white,0,3.78+s*.875,-.65,2.9,.11,.15)
  strip(0,3.78+s*.875,-.56,2.93,.035)
  box(scene,white,s*.55,3.52,-.59,.05,.8,.05)
  box(scene,white,0,3.52+s*.4,-.59,1.15,.05,.05)
}
box(scene,0xff4314,0,3.1,-.55,.38,.11,.26)
mesh(scene,new T.TorusGeometry(.48,.047,10,48),flat(0xff521c),0,3.1,0).rotation.x=pi/2
const net=new T.Group()
scene.add(net)
net.position.y=3.08
const lines=[]
for(let i=0;i<14;i++)for(const s of [-1,1]){
  for(let j=0;j<5;j++){
    const a=(i+j*s*.5)*pi/7,r=[.47,.41,.345,.31,.33][j]
    const point=new T.Vector3(r*Math.cos(a),-j*.16,r*Math.sin(a))
    lines.push(point)
    if(j>0&&j<4)lines.push(point)
  }
}
net.add(new T.LineSegments(new T.BufferGeometry().setFromPoints(lines),new T.LineBasicMaterial({color:white})))

scene.add(new T.HemisphereLight(0xe4faff,0x899aff,1.65))
const sun=new T.DirectionalLight(0xfff5e2,2.2)
sun.position.set(5,8,4)
scene.add(sun)
const flame=lightMode ? null : new T.PointLight(0xff7014,0,8)
if(flame)scene.add(flame)
const player=new T.Group()
scene.add(player)
const suit=new T.Group()
player.add(suit)
for(const s of [-1,1]){
  oval(player,dark,s*.22,.17,0,.21,.17,.31)
  oval(player,white,s*.19,.39,0,.18,.29,.18)
  oval(suit,white,s*.4,.99,0,.18,.23,.2)
  oval(suit,blue,s*.54,1.06,-.1,.155,.16,.17)
  oval(suit,white,s*.67,1.22,-.16,.16)
}
oval(suit,blue,0,.83,0,.43,.5,.32)
oval(suit,dark,0,1.25,0,.36,.14,.33)
oval(suit,white,0,1.68,0,.56,.5,.54)
oval(suit,dark,0,1.64,-.13,.565,.34,.5)
for(const s of [-1,1]){
  oval(suit,blue,s*.525,1.61,0,.11,.2,.2)
  oval(suit,cyan,s*.6,1.61,0,.05,.12,.12)
}
box(suit,dark,0,.91,.29,.6,.64,.24)
box(suit,blue,0,.91,.42,.54,.58,.06)
optional('jersey number',suit,group=>{
  panel(group,texture(128,128,c=>{
    c.fillStyle='white'
    c.font='900 88px sans-serif'
    c.fillText('07',4,98)
  }),0,.91,.46,.52,.52)
})
box(suit,cyan,0,1.61,.52,.35,.052,.06)
const shadow=mesh(player,new T.CircleGeometry(.58,36),new T.MeshBasicMaterial({color:0x06122f,transparent:true,opacity:.65}),0,.015,0)
shadow.rotation.x=-pi/2
const ball=oval(scene,0xff6209,0,0,0,.235)
for(let i=0;i<4;i++){
  const seam=mesh(ball,new T.TorusGeometry(1,.032,6,48),dark,0,0,0)
  if(i===1)seam.rotation.x=pi/2
  else seam.rotation.y=i*pi/4
}
const dots=Array.from({length:20},()=>oval(scene,flat(white),0,0,0,.042))
const trail=safe ? [] : optional('trail',scene,group=>{
  const ember=texture(64,64,c=>glow(c,32,32,32,'#ffffff'))
  const trail=Array.from({length:12},(_,i)=>{
    const material=new T.SpriteMaterial({
      map:ember,color:i<4?0xffb51a:0xff4109,
      blending:T.AdditiveBlending,depthWrite:false
    })
    const spark=new T.Sprite(material)
    spark.scale.setScalar(.69-i*.047)
    group.add(spark)
    return spark
  })
  return trail
}) ?? []
const halo=safe ? null : optional('halo',scene,group=>{
  const halo=panel(group,texture(128,128,c=>glow(c,64,64,64,'#ff8000')),0,0,0,1.55,1.55)
  halo.material.blending=T.AdditiveBlending
  halo.material.depthWrite=false
  return halo
})
function resize(){
  camera.aspect=innerWidth/innerHeight
  camera.fov=camera.aspect<1?59:48
  camera.updateProjectionMatrix()
  const cap=safe ? 1 : lightMode ? 1.25 : 1.65
  renderer.setPixelRatio(Math.min(devicePixelRatio,cap))
  renderer.setSize(innerWidth,innerHeight,false)
}
addEventListener('resize',resize)
resize()

export function render(g,now){
  const {x,z}=g.spot
  const portrait=camera.aspect<1
  player.position.set(x-.83,0,z)
  player.rotation.y=Math.atan2(x-.83,z)
  camera.position.set(x*(portrait?2:1.4),3.85,z+(portrait?6.9:7.8))
  camera.lookAt(0,portrait?1.85:1.46,0)
  if(space)space.position.x=(portrait?3.65:0)-x*.65
  suit.position.y=.025*Math.sin(now*.004)
  suit.rotation.x=g.flight ? -.15*Math.max(0,1-g.age*2) : 0
  ball.position.copy(g.pos)
  ball.rotation.x=-g.age*7
  ball.rotation.y=.5
  const burning=g.fire||g.flight?.perfect
  ball.material.emissive.setHex(burning?0xb63400:0)
  if(halo){
    halo.visible=!!burning
    halo.position.copy(g.pos)
    halo.material.opacity=.68
  }
  if(flame){
    flame.position.copy(g.pos)
    flame.intensity=burning?8:0
  }
  cyan.color.setHex(g.fire?0xff8122:0x62faff)
  net.scale.y=1+(g.flight?.made ? .26*Math.sin(g.flight.after*10) : 0)
  trail.forEach((p,i)=>{
    p.visible=!!burning&&!!g.flight?.history[i]
    if(p.visible){
      p.position.copy(g.flight.history[i])
      p.position.x+=.007*i*Math.sin(now*.021+i*2)
    }
  })
  dots.forEach((p,i)=>{
    p.visible=!!g.input
    if(p.visible){
      const t=(i+1)*.055
      p.position.copy(g.pos).addScaledVector(g.velocity(),t)
      p.position.y-=g.gravity*t*t/2
      p.visible=p.position.y>0
      p.material.color.setHex(g.perfect?0x51ff9a:0xffffff)
    }
  })
  try{
    renderer.render(scene,camera)
  }catch(error){
    if(renderer.getContext().isContextLost())return
    if(!extras.length)throw error
    console.warn('Retrying without visual extras',error)
    for(const group of extras)group.removeFromParent()
    extras.length=0
    renderer.render(scene,camera)
  }
}
