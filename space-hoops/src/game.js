import {Round} from './round.js'
import {render} from './scene.js'
import {startAudio,play,mute} from './audio.js'

const $=id=>document.getElementById(id)
const dialog=document.querySelector('dialog')
const storage='spaceHoops.best.v1'
let best=0
try{best=Number(localStorage.getItem(storage))||0}catch{}
let game, deadline, muted=false, clearFeedback
function effect(name,message){
  play(name)
  if(message){
    $('feedback').textContent=message
    clearTimeout(clearFeedback)
    clearFeedback=setTimeout(()=>$('feedback').textContent='',950)
  }
  if(game.score>best){
    best=game.score
    try{localStorage.setItem(storage,best)}catch{}
  }
}
function reset(){
  game=new Round(effect)
  deadline=0
  dialog.close()
  $('feedback').textContent=''
  $('again').blur()
}
reset()
const remaining=()=>deadline?Math.max(0,Math.ceil((deadline-performance.now())/1000)):60
function begin(input){
  if(game.flight||game.input||dialog.open||!remaining())return
  if(!deadline)deadline=performance.now()+60000
  game.input=input
  game.power=game.aim=0
  $('feedback').textContent=''
}
function charge(){
  const cycle=((pausedAt ?? performance.now())-game.input.start)/1150%2
  game.power=1-Math.abs(1-cycle)
}
function press(key){
  if(dialog.open){reset();return}
  if(game.input?.key===key){
    charge()
    game.shoot()
  }else begin({key,start:performance.now()})
}
function release(key){
  if(game.input?.key===key){
    charge()
    game.shoot()
  }
}
addEventListener('keydown',e=>{
  if(court.dataset.lastLoss)return
  const key=e.keyCode===13?'Enter':e.code
  if(!['Enter','Space','ArrowLeft','ArrowRight','KeyA','KeyD','KeyM'].includes(key))return
  if(!dialog.open&&e.target.closest?.('a,button')&&['Enter','Space'].includes(key))return
  e.preventDefault()
  startAudio()
  if(e.repeat)return
  if(key==='KeyM')toggle()
  else if(key==='Space'||key==='Enter')press(key)
  else if(!dialog.open)game.move(['ArrowLeft','KeyA'].includes(key)?-1:1)
})
addEventListener('keyup',e=>release(e.keyCode===13?'Enter':e.code))
addEventListener('pointerdown',startAudio,{capture:true})
const court=$('court')
court.onpointerdown=e=>{
  if(e.clientY<innerHeight*.33||!e.isPrimary)return
  court.setPointerCapture(e.pointerId)
  begin({id:e.pointerId,x:e.clientX,y:e.clientY,start:performance.now()})
}
function drag(e){
  const input=game.input
  if(input?.id!==e.pointerId)return
  const dy=Math.max(0,input.y-e.clientY)
  const dx=e.clientX-input.x
  const speed=dy/Math.max(80,(pausedAt ?? performance.now())-input.start)
  game.power=Math.min(1,dy/innerHeight*1.58+Math.min(.105,speed*.09))
  game.aim=Math.max(-3,Math.min(3,dx/Math.max(40,dy)*3))
  return {dx,dy}
}
court.onpointermove=drag
court.onpointerup=e=>{
  const swipe=drag(e)
  if(!swipe)return
  if(swipe.dy<15||Math.abs(swipe.dx)>swipe.dy*1.6){
    game.input=null
    game.resetBall()
    if(Math.abs(swipe.dx)>36)game.move(Math.sign(swipe.dx))
  }else game.shoot()
}
court.onpointercancel=e=>{
  if(game.input?.id===e.pointerId){game.input=null;game.resetBall()}
}
function toggle(){
  muted=!muted
  mute(muted)
  $('mute').setAttribute('aria-label',muted?'Enable sound':'Mute sound')
  $('waves').setAttribute('d',muted?'M16 9L22 15M16 15L22 9':'M16 8Q20 12 16 16M19 5Q26 12 19 19')
}
for(const [id,action] of Object.entries({left:()=>game.move(-1),right:()=>game.move(1),mute:toggle,again:reset})){
  $(id).onclick=()=>{action();$(id).blur()}
}
dialog.oncancel=e=>e.preventDefault()
let held=false, direction=0
let pollEnabled=!!navigator.getGamepads
function pollPad(){
  if(!pollEnabled)return
  let pad
  try{pad=navigator.getGamepads()[0]}catch{
    // Some embedded browsers disallow the Gamepad API.
    pollEnabled=false
    return
  }
  if(!pad)return
  const down=pad.buttons[0]?.pressed
  const dir=pad.buttons[14]?.pressed||pad.axes[0]<-.55?-1:pad.buttons[15]?.pressed||pad.axes[0]>.55?1:0
  if(down&&!held){startAudio();press('pad')}
  if(!down&&held)release('pad')
  if(dir&&dir!==direction&&!dialog.open)game.move(dir)
  direction=dir
  held=down
}
let lastHud=''
function hud(){
  const t=remaining()
  const snapshot=[t,game.score,best,game.index,game.power,game.fire,game.streak,!!game.flight].join('/')
  if(snapshot===lastHud)return
  lastHud=snapshot
  $('score').textContent=game.score
  $('best').textContent=best
  $('time').textContent=t===60?'1:00':'0:'+String(t).padStart(2,'0')
  $('spot').textContent=game.spot.points+' PT · '+(game.index+1)+'/5'
  $('power').textContent=game.perfect?'PERFECT':'POWER'
  $('sweet').style.left=(game.spot.target-.062)*100+'%'
  $('sweet').style.width='12.4%'
  $('fill').style.width=$('pin').style.left=game.power*100+'%'
  $('streak').textContent=game.fire?'ON FIRE ×2':game.streak?'Perfect '+game.streak+' / 3':''
  if(!t&&!game.flight&&!dialog.open){
    game.input=null
    play('end')
    $('result').textContent='Score '+game.score+'   ·   Best '+best
    dialog.showModal()
  }
}
window.__spaceHoops=Object.freeze({state:()=>({
  score:game.score,timeLeft:remaining(),shots:game.shots,makes:game.makes,
  phase:dialog.open?'over':deadline?'playing':'ready',ballInFlight:!!game.flight,
  power:game.power,spot:game.index+1,fire:game.fire,best
})})
let pausedAt
let last=performance.now()
let started=false
function frame(now){
  if(court.dataset.lastLoss || (started && !$('graphics').hidden))return
  pollPad()
  if(game.input?.key)charge()
  game.update(Math.min(.25,Math.max(0,now-last)/1000))
  last=now
  hud()
  render(game,now)
  if(!started){
    started=true
    document.dispatchEvent(new Event('courtready'))
  }
  frameId=requestAnimationFrame(frame)
}
let frameId=requestAnimationFrame(frame)
court.addEventListener('webglcontextlost',()=>{
  pausedAt=performance.now()
  cancelAnimationFrame(frameId)
})
// Registered after Three.js so the renderer has rebuilt its state first.
court.addEventListener('webglcontextrestored',()=>{
  if(court.dataset.lastLoss || pausedAt===undefined)return
  last=performance.now()
  const elapsed=last-pausedAt
  if(deadline)deadline+=elapsed
  if(game.input)game.input.start+=elapsed
  pausedAt=undefined
  frameId=requestAnimationFrame(frame)
})
