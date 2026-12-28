// Only recorded audio. A missing or undecodable clip is a silent cue.
export class Recordings {
  constructor(clips,notice){
    this.clips=clips;this.buffers=new Map();this.notice=notice;
    for(const key of ['music','effects']){
      this[key]=true;
      try{this[key]=localStorage.getItem('stair-zoom.'+key)!=='off'}catch{}
    }
    this.starCount=0;this.cooldown=0;this.nextLine={};this.lastStar=-10;
    try{
      const c=this.ctx=new AudioContext();
      const out=this.master=c.createDynamicsCompressor();
      out.threshold.value=-2;out.knee.value=2;out.ratio.value=18;out.attack.value=.002;out.release.value=.09;
      out.connect(c.destination);
      for(const name of ['musicBus','fxBus']){
        const gain=this[name]=c.createGain();gain.connect(out);
      }
      c.onstatechange=()=>this.changed();
      this.mix();this.changed();this.wake();
    }catch{notice.hidden=true}
  }
  changed(){
    const ready=this.ctx.state==='running';
    this.notice.hidden=ready||(!this.music&&!this.effects);
    if(ready){
      this.score();
      if(this.pendingGo){this.pendingGo=false;this.voice('go')}
      if(this.theme==='title-music'&&!this.saidTitle){this.saidTitle=true;this.voice('title')}
    }
  }
  wake(){
    const c=this.ctx;
    if(c&&c.state!=='running')c.resume().then(()=>this.changed()).catch(()=>{});
  }
  toggle(key){
    this[key]=!this[key];
    try{localStorage.setItem('stair-zoom.'+key,this[key]?'on':'off')}catch{}
    if(key==='effects'&&!this.effects)this.speaker?.stop();
    this.mix();if(this.ctx)this.changed();
  }
  mix(){
    if(!this.musicBus)return;
    const t=this.ctx.currentTime;
    this.musicBus.gain.setTargetAtTime(this.music&&!this.hidden?(this.speaker?10**(-8/20):1)*(this.paused ? .52 : 1):0,t,this.speaker ? .025 : .1);
    this.fxBus.gain.setTargetAtTime(this.effects&&!this.hidden?1:0,t,.014);
  }
  async decode(id){
    if(!this.ctx||!this.clips[id])return null;
    if(!this.buffers.has(id)){
      const bytes=Uint8Array.from(atob(this.clips[id].bytes),a=>a.charCodeAt(0));
      this.buffers.set(id,this.ctx.decodeAudioData(bytes.buffer).catch(()=>null));
    }
    return this.buffers.get(id);
  }
  source(id,buffer,bus){
    const s=this.ctx.createBufferSource(),gain=this.ctx.createGain();
    // Compensate for the master compressor's measured +0.8 dB makeup gain.
    s.buffer=buffer;gain.gain.value=this.clips[id].gain*10**(-.8/20);
    s.connect(gain);gain.connect(bus);return s;
  }
  themeFor(index){
    const id=index<0?'title-music':'level-music-'+(1+index%2);
    if(index<0)this.pendingGo=false;
    if(id===this.theme)return;
    this.song?.stop();this.song=null;
    if(this.theme)this.buffers.delete(this.theme);
    this.theme=id;
    if(this.ctx?.state==='running'){
      this.score();
      if(index<0&&!this.saidTitle){this.saidTitle=true;this.voice('title')}
    }
  }
  async score(){
    const id=this.theme;
    if(!id||!this.music||this.song||!this.clips[id])return;
    const buffer=await this.decode(id);
    if(!buffer||this.song||id!==this.theme||!this.music)return;
    const meta=this.clips[id],rate=buffer.sampleRate;
    // Crossfade the tail over the beginning once, before starting a sample-accurate loop.
    const from=Math.round(meta.loopStart*rate),to=Math.min(buffer.length,Math.round((meta.loopEnd||buffer.duration)*rate));
    const fade=Math.min(Math.round(.18*rate),Math.floor((to-from)/4));
    if(fade<=0)return;
    for(let i=0;i<buffer.numberOfChannels;i++){
      const a=buffer.getChannelData(i);
      for(let n=0;n<fade;n++){
        const f=n/fade*Math.PI*.5;
        a[to-fade+n]=a[to-fade+n]*Math.cos(f)+a[from+n]*Math.sin(f);
      }
    }
    const s=this.song=this.source(id,buffer,this.musicBus);
    s.loop=true;s.loopStart=(from+fade)/rate;s.loopEnd=to/rate;s.start();
  }
  async voice(kind){
    if(!this.effects||this.hidden)return;
    if(this.ctx?.state!=='running'){
      this.pendingGo=kind==='go';
      return;
    }
    const important=['go','clear'].includes(kind);
    if(!important&&(this.speaker||this.ctx.currentTime<this.cooldown))return;
    const pool=Object.keys(this.clips).filter(id=>id.startsWith('voice-'+kind+'-'));
    if(!pool.length)return;
    const i=(this.nextLine[kind]||0)%pool.length,id=pool[i];
    if(id===this.lastLine)return;
    this.nextLine[kind]=i+1;
    this.lastLine=id;
    this.cooldown=this.ctx.currentTime+(kind==='go'?4:7.6);
    const buf=await this.decode(id);
    if(!buf||this.lastLine!==id||!this.effects)return;
    this.speaker?.stop();
    const s=this.speaker=this.source(id,buf,this.fxBus);
    s.onended=()=>{if(s===this.speaker){this.speaker=null;this.mix()}};
    this.mix();s.start(this.ctx.currentTime+.052);
  }
  async event(kind){
    if(!this.effects||this.ctx?.state!=='running'||this.hidden)return;
    if(kind==='star'&&this.ctx.currentTime-this.lastStar<.112)return;
    if(kind==='star')this.lastStar=this.ctx.currentTime;
    if(kind==='return')kind='bump';
    if(kind==='pop')kind='roll';
    if(kind!=='star'||++this.starCount%11===0)this.voice(kind);
    const id='sfx-'+kind,buf=await this.decode(id);
    if(buf&&this.effects)this.source(id,buf,this.fxBus).start();
  }
}
