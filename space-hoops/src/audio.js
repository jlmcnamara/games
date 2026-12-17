let ctx, master, beat=0
export function startAudio(){
  if(!window.AudioContext)return
  if(!ctx){
    ctx=new AudioContext()
    master=ctx.createGain()
    master.connect(ctx.destination)
    setInterval(()=>{
      if(ctx.state!=='running'||!master.gain.value)return
      tone([110,165,220,165,98,147,196,147][beat++%8],.22,.045)
      if(beat%2)tone(95,.15,.06,42)
    },440)
  }
  if(ctx.state==='suspended')ctx.resume()
}
export function mute(value){
  if(master)master.gain.value=value?0:1
}
function tone(freq,duration,volume,end=freq,type='sine'){
  if(!ctx)return
  const t=ctx.currentTime, gain=ctx.createGain()
  let source
  if(freq){
    source=ctx.createOscillator()
    source.type=type
    source.frequency.setValueAtTime(freq,t)
    source.frequency.exponentialRampToValueAtTime(end,t+duration)
    source.connect(gain)
  }else{
    source=ctx.createBufferSource()
    source.buffer=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*duration),ctx.sampleRate)
    const data=source.buffer.getChannelData(0)
    for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1
    const band=ctx.createBiquadFilter()
    band.type='bandpass'
    band.frequency.value=end
    source.connect(band).connect(gain)
  }
  gain.gain.setValueAtTime(volume,t)
  gain.gain.exponentialRampToValueAtTime(.0001,t+duration)
  gain.connect(master)
  source.start(t)
  source.stop(t+duration)
}
export function play(name){
  switch(name){
    case 'dribble': tone(150,.2,.21,46);break
    case 'board': tone(210,.18,.17,90,'triangle');break
    case 'rim': tone(615,.32,.11);tone(919,.16,.08);break
    case 'perfect': tone(660,.23,.1);tone(990,.35,.08);break
    case 'fire': tone(0,.95,.38,550);tone(100,.6,.17,430);break
    case 'swish': tone(0,.42,.26,4200);tone(880,.22,.08);break
    case 'end': tone(164,.8,.1,110,'sawtooth')
  }
}
