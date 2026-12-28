// Recorded lines and the replay cue. One line at a time, always with its subtitle.
// Files stay encoded in the page. Only what is about to be heard is decoded, within `budget` bytes.
const budget=6e6;
// Time a subtitle stays after the last word.
const linger=.3;

// Combat lines are rare. Seconds of fight time between any two, between two from one man, and a limit per round.
export const barkRules={gap:9,own:18,perRound:3};
export class Barks{
  constructor(){this.now=0;this.last=-99;this.own=[-99,-99];this.count=0}
  round(){this.count=0}
  // The line for a fight event, or ''. `f` is the man the event happened to.
  pick(event,f,m){
    const kind=event==='charged'?'attack':(event==='hit'||event==='throw')&&m?.damage>=11&&f.hp>0?'hit':'';
    if(!kind||this.count>=barkRules.perRound||this.now-this.last<barkRules.gap||this.now-this.own[f.side]<barkRules.own)return '';
    return f.style.name.toLowerCase()+'-'+kind;
  }
  said(side){this.count++;this.last=this.own[side]=this.now}
}

export class Voices{
  constructor(sound,list,element){
    this.sound=sound;this.list=list;this.el=element;
    this.ready=new Map();this.line=this.cue=null;this.held=false;
  }
  // Spoken seconds of a line, without the silence around it.
  length(id){const r=this.list[id];return r?r.to-r.from:0}
  get busy(){return !!this.line}
  prepare(...ids){for(const id of ids)this.load(id)}
  load(id){
    const {ctx}=this.sound,item=this.list[id];
    if(!ctx||!item)return Promise.resolve(null);
    let entry=this.ready.get(id);
    if(entry)this.ready.delete(id);
    else{
      const text=atob(item.url.slice(item.url.indexOf(',')+1)),bytes=new Uint8Array(text.length);
      for(let i=0;i<bytes.length;i++)bytes[i]=text.charCodeAt(i);
      entry={size:0};
      entry.job=ctx.decodeAudioData(bytes.buffer).then(buffer=>{
        entry.size=buffer.length*buffer.numberOfChannels*4;this.trim();return buffer;
      },()=>null);
    }
    this.ready.set(id,entry);
    return entry.job;
  }
  // Drop what was used longest ago. A recording that is playing keeps its own hold on the sound.
  trim(){
    let sum=0;for(const e of this.ready.values())sum+=e.size;
    for(const [id,e] of this.ready){
      if(sum<=budget)return;
      if(e.size){sum-=e.size;this.ready.delete(id)}
    }
  }
  // `delay` waits before the first word. `slack` is how late a slow decode may still start it. Past that
  // the subtitle carries the line alone, so nothing is ever cut off to catch up.
  say(id,{delay=0,slack=.4,caption=false}={}){
    const item=this.list[id];if(!item)return false;
    this.quiet();
    this.line={id,item,at:-delay,length:item.to-item.from,slack,caption,out:[this.sound.voiceBus],on:()=>this.sound.effects};
    this.start(this.line);this.update(0);
    return true;
  }
  // The replay cue plays from the point that puts its blow at `contact` seconds from now. What comes before
  // the blow is score and follows MUSIC. The blow is an effect and follows VOICE & EFFECTS.
  playCue(contact,impact=4.69){
    const item=this.list.replay;if(!item)return;
    this.stop(this.cue);
    this.cue={id:'replay',item,at:Math.max(0,impact-contact),hit:impact,length:item.duration,slack:0,cue:true,
      out:[this.sound.cueScore,this.sound.cueHit],on:()=>this.sound.music||this.sound.effects};
    this.start(this.cue);
  }
  start(take){
    const {ctx}=this.sound;
    if(!ctx||this.held||!take.on())return;
    const asked=take.at;
    this.load(take.id).then(buffer=>{
      // A skip, a pause or a new screen may have come while this was decoding.
      if(!buffer||take.dead||take.src||this.held||!take.on()||ctx.state!=='running')return;
      if(!take.cue&&asked<=0&&take.at>0){
        if(take.at>take.slack)return;
        take.at=0;
      }
      const from=Math.max(0,take.at),now=ctx.currentTime,t=now+Math.max(0,-take.at),left=take.length-from;
      if(left<.03)return;
      const src=take.src=ctx.createBufferSource();src.buffer=buffer;
      take.gains=take.out.map((bus,i)=>{
        const g=ctx.createGain(),level=take.item.gain||1;
        src.connect(g);g.connect(bus);g.gain.setValueAtTime(0,now);
        if(take.cue){
          // Hand over from score to effect just as the blow lands, then ease the end of the file out.
          const hit=t+Math.max(.01,take.hit-from),end=t+left;
          if(i){g.gain.setValueAtTime(0,Math.max(t,hit-.03));g.gain.linearRampToValueAtTime(level,hit);g.gain.setValueAtTime(level,Math.max(hit,end-.14));g.gain.linearRampToValueAtTime(0,end)}
          else{const up=Math.min(t+.25,Math.max(t+.005,hit-.04));g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(level,up);g.gain.setValueAtTime(level,Math.max(up,hit-.03));g.gain.linearRampToValueAtTime(0,hit)}
        }else{
          g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(level,t+.012);
        }
        return g;
      });
      const {gains}=take;src.onended=()=>{for(const g of gains)g.disconnect()};
      src.start(t,(take.item.from||0)+from,left);
    });
  }
  // Silence one recording now. The few milliseconds of fade only prevent a click.
  halt(take,fade=.012){
    const {ctx}=this.sound,src=take?.src;if(!src)return;
    const t=ctx.currentTime;
    for(const g of take.gains){
      const v=g.gain.value;g.gain.cancelScheduledValues(0);g.gain.setValueAtTime(v,t);g.gain.linearRampToValueAtTime(0,t+fade);
    }
    src.stop(t+fade+.004);take.src=null;
  }
  stop(take,fade){if(take){take.dead=true;this.halt(take,fade)}}
  quiet(fade){
    this.stop(this.line,fade);this.line=null;
    if(!this.el.hidden)this.el.hidden=true;
    this.sound.duck(false);
  }
  // Everything off, with whatever is only scheduled or still decoding: a skip, a restart, a new screen.
  hush(){this.quiet();this.stop(this.cue);this.cue=null;this.held=false;this.sound.cutScene()}
  // The end of a replay that was watched. The blow may ring on for a moment.
  close(){this.quiet();this.stop(this.cue,.3);this.cue=null}
  // A pause keeps the place in each recording, and `resume` carries on from there.
  hold(){
    this.held=true;this.halt(this.line);this.halt(this.cue);
    this.el.hidden=true;this.sound.cutScene();this.sound.duck(false);
  }
  resume(){
    if(!this.held)return;
    this.held=false;
    for(const take of [this.line,this.cue])if(take)this.start(take);
    this.update(0);
  }
  update(dt){
    if(this.held)return;
    const {line,cue,el}=this;
    if(cue&&(cue.at+=dt)>=cue.length)this.cue=null;
    if(!line)return;
    line.at+=dt;
    if(line.at>line.length+linger){this.quiet();return}
    this.sound.duck(line.at>-.12&&line.at<line.length);
    if(line.at>=-.05&&el.hidden){
      if(el.dataset.line!==line.id){
        el.dataset.line=line.id;el.innerHTML='<b></b><span></span>';
        el.firstChild.textContent=line.item.who;el.lastChild.textContent=line.item.en;
      }
      el.hidden=line.caption;
    }
  }
}
