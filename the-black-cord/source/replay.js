import {named,weapons} from './techniques.js';
import {WALL,clamp,roster} from './combat.js';

// Replay rules. Times are seconds on the round clock, which stops during close moves.
//  - The first close move to land in a round is replayed.
//  - After that, one more at most, at least `gap` later and never the same move twice.
//  - A close move that ends the round is always replayed.
//  - The wagyu counts as a close move. Karaage counts once three stars have hit in a row, or when it ends the round.
//  `beat` is how long the live blow is seen before a weapon's replay cuts in, in fight steps of 1/120 second.
export const replayRules={gap:20,perRound:2,volley:3,beat:36};
// Cutting back to the fight. Inputs stay locked until this has finished.
export const replayFade=.2;
// The defender speaks this long after the replay opens, and has finished this long before the cut back.
// A replay is stretched, never the voice, when its line needs more time than the pictures.
export const voiceLead=.25,voiceGap=.05;

// A shot is a camera over a slice of the real move.
//  len   seconds on screen          t     move time at the start and end (see techniques.js)
//  at    camera centre, in stage units from the midpoint of the pair. +x is toward the defender, -y is up.
//  box   the width and height that must stay in frame. Portrait is held by width, landscape by height.
//  roll  camera tilt in degrees     blur  soft background for a long lens     tall  how far a tall frame follows `at`
const eyes={kind:'eyes',len:.5};
const duel={kind:'duel',len:.56};
const two=(len,t0,t1,o={})=>({kind:'two',len,t:[t0,t1],at:[[-10,-168],[4,-172]],box:[[408,336],[382,312]],roll:[-1.6,-.4],...o});
const near=(len,t0,t1,from,to,o={})=>({kind:'near',len,t:[t0,t1],at:[from,to],box:[[284,176],[244,154]],roll:[3.2,1.4],blur:true,...o});
const wide=(len,t0,t1,o={})=>({kind:'wide',len,t:[t0,t1],at:[[2,-176],[0,-190]],box:[[384,324],[424,388]],roll:[1.5,0],...o});
const reels={
  hair:[eyes,two(.46,.03,.25),near(.92,.26,.5,[12,-246],[22,-250]),wide(.62,.5,.67)],
  noogie:[eyes,two(.46,.04,.3),near(1,.4,.74,[44,-250],[50,-256]),wide(.58,.74,.8)],
  flick:[duel,near(1.06,.045,.16,[34,-272],[58,-274],{roll:[2.4,1]}),wide(.7,.16,.28)],
  burn:[duel,two(.42,.03,.22),near(.94,.3,.62,[-8,-232],[-12,-236]),wide(.6,.62,.73)],
  wedgie:[eyes,near(.62,.09,.27,[48,-190],[42,-206],{box:[[290,206],[258,190]]}),
    wide(1.16,.27,.64,{at:[[8,-158],[4,-214]],box:[[352,306],[410,424]],roll:[-3.4,.4]})],
  wet:[{...eyes,len:.42},near(.62,.06,.36,[-70,-250],[-72,-254],{box:[[250,150],[224,136]],roll:[-2,-1]}),
    near(.96,.44,.76,[58,-252],[84,-256],{roll:[2.6,1.2]}),wide(.5,.76,.9)],
  dead:[duel,two(.36,.03,.13),near(.92,.14,.29,[58,-222],[88,-216]),wide(.62,.29,.42)],
  horse:[eyes,two(.4,.03,.15,{at:[[-6,-150],[8,-140]]}),near(.94,.16,.32,[20,-152],[34,-140],{box:[[290,212],[256,186]],roll:[-3,-1.2]}),wide(.62,.32,.48)],
  beef:[eyes,two(.44,.05,.19,{at:[[-34,-176],[-24,-180]],box:[[486,344],[452,330]]}),
    near(.96,.215,.44,[58,-236],[96,-254],{box:[[330,216],[292,192]],roll:[-3.4,1.6],tall:.74}),wide(.7,.44,.76,{at:[[24,-190],[44,-196]],box:[[566,384],[600,420]]})],
  star:[duel,near(.44,.05,.2,[-92,-226],[-60,-232],{box:[[300,190],[290,184]],roll:[-2.4,-1]}),
    near(.98,.2,.6,[-40,-238],[136,-236],{box:[[310,196],[268,176]],tall:1}),wide(.6,.6,.8,{at:[[10,-176],[4,-180]],box:[[560,350],[580,372]]})],
  belly:[duel,two(.36,.03,.12),near(.92,.13,.29,[34,-212],[52,-208],{box:[[286,196],[250,176]]}),wide(.64,.29,.43)]
};
// The last shot of the round holds on both men against the title's red sun.
const curtain=last=>({...last,kind:'curtain',len:last.len+.5,blur:false,
  at:[last.at[0],[0,-186]],box:[last.box[0],[430,404]],roll:[last.roll[0],0]});

// The recording that belongs to a landed move: the defender's own line for it.
// The weapons have none, so he says what he always says after a heavy blow.
export const lineFor=({m,e})=>weapons[m.name]?roster[e.id].name.toLowerCase()+'-hit':m.name+'-'+roster[e.id].name.toLowerCase();

export class Reel{
  constructor(take,finish=false,spoken=0){
    this.take=take;this.finish=finish;this.name=take.m.name;
    const list=reels[this.name];
    const shots=finish?[...list.slice(0,-1),curtain(list.at(-1))]:list,sum=shots.reduce((n,s)=>n+s.len,0);
    const pace=spoken?Math.max(1,(voiceLead+spoken+voiceGap+replayFade)/sum):1;
    this.shots=shots.map(s=>({...s,len:s.len*pace}));this.length=sum*pace;
    // How late the line may start and still finish in time.
    this.line=lineFor(take);this.speaks=spoken>0;this.slack=this.length-voiceLead-spoken-voiceGap/2-replayFade;
    // Seconds from the opening to the blow, which the recorded cue is lined up with.
    this.contactAt=0;const hit=named[this.name].contact;
    for(const s of this.shots){
      if(s.t&&s.t[1]>=hit){this.contactAt+=s.len*clamp((hit-s.t[0])/(s.t[1]-s.t[0]),0,1);break}
      this.contactAt+=s.len;
    }
    this.at=0;this.skipped=false;this.index=0;
    this.q={...take,t:0,replay:true};
    this.seek();
  }
  get done(){return this.at>=this.length}
  // 0 while the reel plays, rising to 1 over the cut back to the fight.
  get fade(){return clamp((this.at-this.length+replayFade)/replayFade,0,1)}
  seek(){
    let start=0,i=0;
    while(i<this.shots.length-1&&this.at>=start+this.shots[i].len)start+=this.shots[i++].len;
    const shot=this.shots[i],k=clamp((this.at-start)/shot.len,0,1);
    this.index=i;this.shot=shot;this.k=k;
    if(shot.t)this.q.t=shot.t[0]+(shot.t[1]-shot.t[0])*k;
  }
  // Moves the reel on and reports sound cues that were crossed: 'cut' and 'contact'.
  advance(dt){
    const cues=[],{index}=this,before=this.shot.t?this.q.t:0;
    this.at=Math.min(this.length,this.at+dt);this.seek();
    if(this.skipped)return cues;
    const hit=named[this.name].contact;
    if(this.index!==index)cues.push('cut');
    if(before<hit&&this.shot.t&&this.q.t>=hit)cues.push('contact');
    return cues;
  }
  skip(){
    const end=this.length-replayFade;
    if(this.skipped||this.at>=end)return;
    // Jump to the closing moment and its short fade.
    this.skipped=true;this.at=end;
  }
}

export class Director{
  // `spoken` gives the length of a recorded line in seconds.
  constructor(spoken=()=>0){this.spoken=spoken;this.round()}
  round(){this.shown=[];this.last=0;this.take=null;this.landed=false;this.wait=0}
  // The engine emits 'technique' only when a move connects unblocked, and 'release' when its
  // damage has been applied. Everything on screen comes from that pair of fighters.
  event(name,f,m,duel){
    if(name==='round')this.round();
    if(name==='technique'){
      this.take={m:{name:m.name},f:{...f,move:null},e:{...duel.f[1-f.side],move:null}};
      this.landed=false;this.wait=0;
    }
    // A weapon lands without holding the fight still. Both men take the same places for its replay.
    if(name==='hit'&&weapons[m?.name]){
      const by=duel.f[1-f.side],dir=m.dir||by.dir,{spread}=weapons[m.name],mid=clamp((f.x+by.x)/2,spread-WALL,WALL-spread);
      this.take={m:{name:m.name},f:{...by,x:mid-dir*spread,y:0,dir,move:null,weapon:''},e:{...f,x:mid+dir*spread,y:0,dir:-dir,move:null}};
      this.landed=true;this.wait=replayRules.beat;
    }
    if(name==='release'&&this.take&&!weapons[this.take.m.name])this.landed=true;
  }
  allows(name,timer){
    if(!this.shown.length)return true;
    return this.shown.length<replayRules.perRound&&!this.shown.includes(name)&&this.last-timer>=replayRules.gap;
  }
  // Whether the weapon blow that has just landed will be replayed.
  get pending(){return this.wait>0?this.take:null}
  // True while a close move that will probably earn a replay is under way.
  expects(duel){
    const q=duel.sequence;
    return !!q&&(this.allows(q.m.name,duel.timer)||q.e.hp<=q.m.damage*q.f.style.power+1);
  }
  // Call after every combat step. Returns a reel once per landed move at most.
  next(duel){
    if(!this.landed)return null;
    if(this.wait>0&&--this.wait)return null;
    const {take}=this,finish=duel.phase==='over';
    this.take=null;this.landed=false;
    if(!finish&&(!this.allows(take.m.name,duel.timer)||take.m.name==='star'&&take.f.combo<replayRules.volley))return null;
    this.shown.push(take.m.name);this.last=duel.timer;
    return new Reel(take,finish,this.spoken(lineFor(take)));
  }
}
