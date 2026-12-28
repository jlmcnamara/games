import {Input,caps} from './input.js';
import {Sound} from './audio.js';
import {Duel} from './combat.js';
import {Rival,levels} from './ai.js';
import {Renderer} from './render.js';
import {Panels} from './picker.js';
import {UI} from './ui.js';
import {introFrame,introLead,introShot,shots,timeIntro} from './cinematics.js';
import {Barks,Voices} from './voices.js';
import {Director,lineFor,voiceLead} from './replay.js';
import {ClipStore} from './clips.js';
import {prepareReels} from './reelview.js';
import {prepareArsenal} from './arsenal.js';

async function loadImage(url){
  const image=new Image();image.src=url;await image.decode();return image;
}
async function boot(resources){
  const sound=new Sound();
  const [bg,faces,kuroda,takeda]=await Promise.all([resources.background,resources.faces,...resources.sheets.map(s=>s.url)].map(loadImage));
  const render=new Renderer(document.getElementById('scene'),{bg,faces,sheets:[kuroda,takeda],boxes:resources.sheets.map(s=>s.cells),arms:resources.sheets.map(s=>s.arm),clips:resources.sheets.map(s=>s.clips)});
  const voices=new Voices(sound,resources.recordings,document.getElementById('line')),barks=new Barks();
  const clips=new ClipStore(resources.clips),director=new Director(id=>voices.length(id));
  timeIntro(id=>voices.length(id));
  prepareReels(render,clips);prepareArsenal(render);
  const game={sound,voices,render,replay:null,player:0,level:1,solo:true,screen:'title',
    start(){
      voices.hush();this.endReplay();director.round();this.champion='';
      voices.prepare('kuroda-attack','takeda-attack','kuroda-hit','takeda-hit','replay');
      this.ai=new Rival(this.level);
      this.duel=new Duel(this.player,(name,f,m)=>{
        director.event(name,f,m,this.duel);
        render.event(name,f,m);sound.fx(name,m?.damage>=11,m?.name);ui.cue(name,f,m);this.talk(name,f,m);
      },this.solo?levels[this.level].rules:{});
      ui.show('play');
    },
    // Who speaks during a fight. A combat line breaks off when a man is seized or the round ends.
    talk(name,f,m){
      if(name==='round')barks.round();
      else if(name==='technique'||name==='finish'){
        voices.quiet(.16);
        const {score,winner,f:men}=this.duel;
        if(name==='finish'&&score.includes(2))this.champion=men[winner].style.name.toLowerCase()+'-victory';
      }else if(!voices.busy){
        // The replay is about to say this very line.
        if(name==='hit'&&m.name==='beef'&&director.allows('beef',this.duel.timer))return;
        const id=barks.pick(name,f,m);
        if(id&&voices.say(id))barks.said(f.side);
      }
    },
    // The fight stays exactly where it is: no step runs until the reel is over.
    startReplay(reel){
      this.replay=reel;bank=0;
      input.settle();render.openReel(reel);voices.hush();sound.cinema(true);sound.fx('reel');ui.reel(reel);
      voices.playCue(reel.contactAt);voices.say(reel.line,{delay:voiceLead,slack:reel.slack});
    },
    // Sound stops with the press. Only the picture takes a moment to cut back.
    skipReplay(){
      if(!this.replay)return;
      this.replay.skip();voices.hush();
    },
    endReplay(){
      if(!this.replay)return;
      const played=this.replay.done;
      this.replay=null;bank=0;
      input.settle();render.closeReel();voices.close();sound.cinema(false);ui.reel(null);clips.release();
      if(played)render.flash=.4;
    }
  };
  let last=performance.now(),bank=0;
  const ui=new UI(game),panels=game.panels=new Panels(game,caps);
  const input=game.input=new Input(key=>ui.command(key),()=>sound.wake(),()=>game.screen!=='play'?'menu':game.replay?'replay':'fight',panels);
  ui.show('title');
  window.addEventListener('resize',()=>{
    render.resize();ui.fit();
  });
  const pause=()=>{
    input.clear();
    if(game.screen==='play')ui.show('pause');
  };
  window.addEventListener('blur',pause);
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden){pause();sound.ctx?.suspend().catch(()=>{})}
    else sound.wake();
  });
  window.addEventListener('contextmenu',e=>e.preventDefault());
  const tick=1/120;
  function loop(now){
    const passed=Math.max(0,(now-last)/1000),dt=Math.min(.083,passed);last=now;
    input.poll(game.solo);
    const {screen,duel}=game,rolling=game.replay;
    if(screen==='setup'||screen==='intro')panels.warm();
    if(!panels.ready())input.shut(0),input.shut(1);
    // Alone, the fight waits while the player looks at the pictures. Two players never stop each other.
    const choosing=screen==='play'&&game.solo&&!!input.picks[0];
    const frozen=screen==='pause'||screen==='help'||screen==='result'||choosing;
    render.frame(frozen||rolling?0:dt);
    voices.update(Math.min(.25,passed));
    if(screen==='title'||screen==='setup'||screen==='help'&&ui.returnTo==='title'){
      render.title(screen==='setup'?game.player:-1);
    }else if(screen==='intro'){
      // A shot waits for its line if the recording started late.
      if(!voices.busy||introShot(game.intro+dt)===introShot(game.intro))game.intro+=dt;
      const i=introShot(game.intro);
      if(i!==game.introAt){
        game.introAt=i;
        if(shots[i]?.line)voices.say(shots[i].line,{delay:introLead,slack:9,caption:true});
      }
      if(!introFrame(render,game.intro))game.start();
    }else{
      if(screen==='play'&&rolling){
        // Real time, so a slow phone drops pictures and a replay keeps its length.
        for(const cue of rolling.advance(Math.min(.25,passed)))sound.fx('reel-'+cue,false,rolling.name);
        if(rolling.done)game.endReplay();
      }else if(screen==='play'){
        if(!choosing)bank+=dt;
        while(bank>=tick&&!game.replay){
          barks.now+=tick;
          duel.step(tick,[input.read(0),game.solo?game.ai.think(duel,tick):input.read(1)]);
          bank-=tick;
          if(duel.sequence){
            if(duel.sequence.t===0&&director.expects(duel)){
              clips.prepare(duel.sequence.f.id,duel.sequence.m.name);voices.prepare('replay',lineFor(duel.sequence));
            }
          }else{
            const reel=director.next(duel);
            if(reel)game.startReplay(reel);
            else if(director.pending){const {f,m}=director.pending;clips.prepare(f.id,m.name)}
            else if(clips.key)clips.release();
          }
        }
        if(game.champion&&!game.replay&&duel.phase==='over'&&duel.elapsed>.7){voices.say(game.champion);game.champion=''}
        ui.update();
        if(duel.phase==='result')ui.show('result');
      }
      if(game.replay)render.reel(game.replay,frozen?0:dt);
      else render.stage(duel,frozen||rolling?0:dt);
    }
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
}
