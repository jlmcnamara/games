// An original 16-bar score. Timing is scheduled on the audio clock, independent of hit stop.
export class Sound {
  constructor(){
    this.music=this.effects=true;
    try{
      for(const k of ['music','effects'])this[k]=localStorage.getItem('blackCord.'+k)!=='off';
    }catch{}
    this.beat=0;this.battle=false;
    this.wake();
  }
  setup(){
    const c=this.ctx=new AudioContext();
    const out=c.createDynamicsCompressor();out.threshold.value=-12;out.ratio.value=4;
    out.connect(c.destination);
    for(const k of ['music','effects']){
      const bus=this[k+'Bus']=c.createGain();bus.connect(out);bus.gain.value=+this[k];
    }
    // Recorded voices sit beside the made effects under one switch, so speech can press the effects down.
    // The cue has its own two gates. The score's bus also carries the score's level, which the cue must not follow.
    for(const [k,to,level] of [['voiceBus',this.effectsBus,1.25],['fxBus',this.effectsBus,1],['cueBus',out,.62]]){
      const bus=this[k]=c.createGain();bus.connect(to);bus.gain.value=level;
    }
    for(const [k,on] of [['cueScore','music'],['cueHit','effects']]){
      const bus=this[k]=c.createGain();bus.connect(this.cueBus);bus.gain.value=+this[on];
    }
    this.mix();
    this.echo=c.createDelay(.7);this.echo.delayTime.value=.336;
    const feedback=c.createGain();feedback.gain.value=.23;
    this.echo.connect(feedback);feedback.connect(this.echo);feedback.connect(this.musicBus);
    this.noise=c.createBuffer(1,c.sampleRate,c.sampleRate);
    const d=this.noise.getChannelData(0);
    for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
    c.onstatechange=()=>this.notice();
    this.next=c.currentTime+.04;
    this.interval=setInterval(()=>this.compose(),80);
  }
  mix(){
    // Match the measured integrated levels in the two full score loops.
    if(this.ctx)this.musicBus.gain.setTargetAtTime(this.music?(this.battle?1.06:1.72)*(this.quiet?.34:1)*(this.ducked?.42:1):0,this.ctx.currentTime,.08);
  }
  // The score drops back under a replay. Everything a replay makes goes through one bus of its own.
  cinema(on){
    this.quiet=on;this.mix();
    this.cutScene(on?.012:.35);
  }
  openScene(){
    const bus=this.ctx.createGain();bus.connect(this.fxBus);this.scene={bus,made:new Set()};
  }
  // Stop all of it, with the notes that are only scheduled so far.
  cutScene(fade=.012){
    const scene=this.scene;if(!scene)return;
    this.scene=null;
    const t=this.ctx.currentTime,{gain}=scene.bus;
    gain.setValueAtTime(1,t);gain.linearRampToValueAtTime(0,t+fade);
    for(const src of scene.made)src.stop(t+fade+.004);
    setTimeout(()=>scene.bus.disconnect(),fade*1000+80);
  }
  // Speech presses the score, the effects and the cue down.
  duck(on){
    if(on===!!this.ducked)return;
    this.ducked=on;if(!this.ctx)return;
    this.mix();
    const t=this.ctx.currentTime;
    this.fxBus.gain.setTargetAtTime(on?.5:1,t,.07);this.cueBus.gain.setTargetAtTime(on?.36:.62,t,.07);
  }
  notice(){
    document.getElementById('soundNotice').hidden=(!this.music&&!this.effects)||this.ctx?.state==='running';
  }
  wake(){
    try{
      if(!this.ctx)this.setup();
      if(this.ctx.state!=='running')this.ctx.resume().then(()=>this.notice()).catch(()=>{});
    }catch{}
    this.notice();
  }
  toggle(k){
    this[k]=!this[k];
    try{localStorage.setItem('blackCord.'+k,this[k]?'on':'off')}catch{}
    if(this.ctx)this[k==='music'?'cueScore':'cueHit'].gain.setTargetAtTime(+this[k],this.ctx.currentTime,.014);
    if(k==='music')this.mix();
    else if(this.ctx)this[k+'Bus'].gain.setTargetAtTime(+this[k],this.ctx.currentTime,.014);
    this.notice();this.fx('choose');
  }
  voice(t,f,hz,len,level,shape='sine',bus=this.fxBus,rise=.004,echo=false){
    const c=this.ctx,g=c.createGain();
    let src;
    if(shape==='noise'){
      src=c.createBufferSource();src.buffer=this.noise;
      const filter=c.createBiquadFilter();filter.type='bandpass';filter.Q.value=.7;
      filter.frequency.setValueAtTime(f,t);filter.frequency.exponentialRampToValueAtTime(hz,t+len);
      src.connect(filter);filter.connect(g);
    }else{
      src=c.createOscillator();src.type=shape;
      src.frequency.setValueAtTime(f,t);src.frequency.exponentialRampToValueAtTime(hz,t+len);
      src.connect(g);
    }
    g.gain.setValueAtTime(.0001,t);
    g.gain.linearRampToValueAtTime(level,t+rise);
    g.gain.exponentialRampToValueAtTime(.0001,t+len);
    g.connect(bus);if(echo)g.connect(this.echo);
    src.start(t);src.stop(t+len+.01);
    if(bus===this.scene?.bus){const {made}=this.scene;made.add(src);src.onended=()=>made.delete(src)}
  }
  drum(t,v,bus){
    this.voice(t,106,36,.76,.45*v,'sine',bus);
    this.voice(t,197,52,.154,.21*v,'triangle',bus);
    this.voice(t,850,88,.24,.24*v,'noise',bus);
  }
  compose(){
    const c=this.ctx;if(c.state!=='running')return;
    if(this.next<c.currentTime)this.next=c.currentTime+.02;
    while(this.next<c.currentTime+.21){
      const i=this.beat++%128,t=this.next,b=i%8,bar=i>>3;
      const pace=this.battle?.31:.43;this.next+=pace;
      if(!this.music)continue;
      const base=[0,0,-2,-5,0,3,-2,-2,0,0,5,3,-5,-5,-2,0][bar];
      const freq=step=>73.416*Math.pow(2,step/12), bus=this.musicBus;
      if(!b){
        const f=freq(base);
        this.voice(t,f,f*.996,pace*14,.112,'triangle',bus,.35,true);
        this.voice(t,f*1.502,f*1.5,pace*13,.073,'sine',bus,.52);
      }
      if(!b&&(this.battle||bar%2===0))this.drum(t,.59,bus);
      if(this.battle&&[3,5,7].includes(b)&&(b!==7||bar%2))this.drum(t,b===5?.42:.23,bus);
      const phrase=[
        [7,null,null,12,14,null,null,15],[14,null,12,null,7,null,null,null],
        [5,null,null,null,10,7,null,5],[2,null,null,null,null,null,null,null],
        [0,null,7,null,null,14,12,null],[15,null,19,null,null,15,null,null],
        [14,null,null,12,null,7,5,null],[7,null,null,null,null,null,null,null]
      ][bar%8][b];
      if(phrase!=null){
        const f=freq(phrase+(bar>=8?12:0)+12);
        this.voice(t,f*1.008,f,1.94,.11,'triangle',bus,.01,true);
        this.voice(t,f*2.003,f*2,.67,.039,'sine',bus,.009,true);
        this.voice(t,f*3,f*3,.24,.016,'sine',bus,.004);
      }
    }
  }
  fx(event,heavy,name){
    if(!this.effects||!this.ctx||this.ctx.state!=='running')return;
    const reel=event.startsWith('reel');
    if(reel){if(!this.quiet)return;if(!this.scene)this.openScene()}
    const t=this.ctx.currentTime,bus=reel?this.scene.bus:this.fxBus;
    const sound=(f,hz,len,level,shape='sine',to=bus,rise=.004)=>this.voice(t,f,hz,len,level,shape,to,rise);
    const mud=v=>{
      sound(490,88,.36,v*.59,'noise');
      for(let i=0;i<6;i++){
        const f=120+Math.random()*420;
        this.voice(t+i*.029,f*.6,f,.075+Math.random()*.09,v*(.09+Math.random()*.12));
      }
    };
    // Fried coating breaking: a handful of very short, bright cracks.
    const crunch=(v,at=0)=>{
      for(let i=0;i<9;i++)this.voice(t+at+i*.013+Math.random()*.012,2600+Math.random()*3800,900+Math.random()*900,.022+Math.random()*.03,v*(.34+Math.random()*.4),'noise',bus,.001);
    };
    // A cold slab of beef: a flat wet slap over a deep body.
    const slab=v=>{
      sound(1900,240,.09,v,'noise',bus,.001);sound(760,96,.3,v*.7,'noise',bus,.002);sound(128,34,.5,v*.85);
      this.voice(t+.05,540,130,.16,v*.35,'noise',bus,.004);
    };
    if(name==='beef'){
      if(event==='swing'){sound(210,1250,.2,.4,'noise',bus,.12);sound(96,52,.3,.2,'triangle',bus,.06);return}
      if(event==='hit'||event==='block'){slab(event==='hit'?.95:.5);this.drum(t,event==='hit'?1.15:.5,bus);if(event==='hit')mud(.6);return}
    }else if(name==='star'){
      if(event==='swing'){sound(2300,5200,.11,.2,'noise',bus,.02);sound(1870,2490,.16,.045,'triangle',bus,.004);return}
      if(event==='hit'||event==='block'){crunch(event==='hit'?.62:.4);sound(260,70,.12,.3,'triangle');return}
    }
    switch(event){
      case 'pop':mud(.72);sound(98,294,.62,.22,'triangle',bus,.2);
        for(const [i,f] of [587,880,1175].entries())this.voice(t+.2+i*.075,f*1.004,f,.7,.075,'sine',bus,.005);break;
      case 'armed':this.drum(t,.7,bus);sound(1175,1168,.75,.13);sound(1762,1755,.5,.07);sound(4200,900,.12,.16,'noise');break;
      case 'step':case 'leap':mud(.21);break;
      case 'land':case 'fall':mud(.84);this.drum(t,.5,bus);break;
      case 'technique':sound(1110,156,.27,.18,'noise');break;
      case 'contact':this.drum(t,.74,bus);sound(690,102,.22,.45,'noise');mud(.39);break;
      case 'release':mud(.38);break;
      case 'swing':case 'dodge':sound(1650,150,.17,.21,'noise',bus,.043);break;
      case 'hit':case 'wall':case 'throw':
        sound(185,42,.32,heavy?.76:.57);sound(3600,212,.17,.61,'noise');
        sound(312,36,.23,.25,'triangle');mud(heavy?.71:.4);break;
      case 'block':case 'parry':case 'break':
        sound(1750,460,.13,.35,'noise');sound(233,67,.19,.34,'triangle');
        if(event==='parry')sound(923,911,.61,.17);break;
      case 'focus':sound(69,188,.64,.2,'triangle',bus,.47);break;
      case 'charged':sound(585,610,.55,.125);sound(875,880,.37,.09);break;
      case 'special':case 'finish':case 'fight':
        this.drum(t,1.3,bus);sound(3430,180,.76,.37,'noise');sound(148,51,1.38,.31);break;
      // Slow motion: a long intake of air, wings, one heavy heartbeat, then the blow at half speed.
      case 'reel':
        sound(150,1900,.5,.17,'noise',bus,.4);sound(62,41,1.5,.34,'sine',bus,.05);
        for(let i=0;i<7;i++)this.voice(t+.3+i*.115,900-i*40,260,.1,.15-i*.013,'noise',bus,.03);break;
      case 'reel-cut':
        sound(58,40,.5,.5);this.voice(t+.17,52,37,.55,.34,'sine',bus);sound(2100,320,.34,.07,'noise',bus,.12);break;
      case 'reel-contact':
        if(name==='star'){crunch(.7);crunch(.55,.13);crunch(.5,.27)}else if(name==='beef')slab(.8);
        this.drum(t,1.05,bus);sound(92,27,1.5,.6);sound(1500,70,1.05,.4,'noise');
        for(let i=0;i<9;i++){const f=70+Math.random()*230;this.voice(t+.07+i*.068,f*.6,f,.16,.13,'sine',bus)}break;
      case 'round':sound(290,287,1.47,.16);sound(436,431,1.27,.088);break;
      case 'nav':sound(310,155,.097,.092,'triangle');break;
      case 'choose':this.drum(t,.46,bus);sound(441,439,.43,.06);break;
    }
  }
}
