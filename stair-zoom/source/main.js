import {renderer} from './render.js';
import {Controls} from './input.js';
import {Run,STEP,clockText} from './physics.js';
import {rooms} from './levels.js';
import {Recordings} from './audio.js';

export function boot(clips){
  const el=id=>document.getElementById(id);
  const view=renderer(el('world'));
  const sound=new Recordings(clips,el('soundTip'));
  const cta=document.querySelector('[data-start]');
  const counter=el('road').querySelector('i'),modeTitle=document.querySelector('h2');
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  const touch=()=>navigator.maxTouchPoints||matchMedia('(pointer: coarse)').matches||document.body.classList.contains('touch');
  let mode='title',run,last=0,acc=0,attract=0,selection=0,previous='pause';
  const controls=new Controls(action,()=>sound.wake());
  function drawMenu(){
    for(const key of ['music','effects']){
      const btn=el(key);
      btn.setAttribute('aria-pressed',String(sound[key]));
      btn.querySelector('span').textContent=(key==='music'?'MUSIC':'VOICE & EFFECTS')+(sound[key]?' ON':' OFF');
    }
  }
  function choose(name,fn){
    const item=document.createElement('button');
    item.textContent=name;item.onclick=fn;el('choices').append(item);
  }
  function options(){
    const list=mode==='title'?[cta]:[...el('choices').children];
    if(!el('sound').hidden)list.push(el('music'),el('effects'));
    return list;
  }
  function focus(i){
    const list=options();selection=(i+list.length)%list.length;
    list[selection]?.focus({preventScroll:true});
  }
  function screen(next){
    controls.clear();acc=0;mode=next;
    const playing=mode==='play',title=mode==='title',paused=mode==='pause';
    el('intro').hidden=!title;el('hud').hidden=!playing;el('pads').hidden=!playing||!touch();
    el('sound').hidden=!(title||paused);el('menu').hidden=title||playing;
    el('go').hidden=!playing||run.time>=1.18;
    el('choices').replaceChildren();el('result').replaceChildren();
    el('choices').className=mode==='levels'?'levels':'';
    sound.paused=paused||mode==='levels';sound.mix();
    if(title){
      view.demo(attract);sound.themeFor(-1);
    }else if(paused){
      modeTitle.textContent='PAUSE';
      el('result').textContent=run.course.name;
      choose('PLAY',()=>screen('play'));choose('AGAIN',()=>start(run.course.index));
      choose('LEVELS',levels);choose('HOME',()=>screen('title'));
    }else if(mode==='levels'){
      modeTitle.textContent='LEVELS';
      rooms.forEach((room,i)=>{
        let best;
        try{best=JSON.parse(localStorage.getItem('stair-zoom.best.'+i))}catch{}
        choose((i+1)+'  '+room.name,()=>start(i));
        if(best){
          const mark=document.createElement('small');
          mark.innerHTML='<svg aria-label="Best stars"><use href="#gold"/></svg>'+Number(best.stars);
          el('choices').lastElementChild.append(mark);
        }
      });
      choose('BACK',()=>screen(previous));
    }else if(mode==='clear'){
      modeTitle.textContent=run.course.index===rooms.length-1?'YOU WIN!':'YAY!';
      el('result').innerHTML='<svg aria-label="Stars"><use href="#gold"/></svg>'+run.score+
        ' <svg aria-label="Time"><use href="#timer"/></svg>'+clockText(run.time);
      if(run.course.index<rooms.length-1)choose('NEXT',()=>start(run.course.index+1));
      else choose('HOME',()=>screen('title'));
      choose('AGAIN',()=>start(run.course.index));choose('LEVELS',levels);
      saveBest();
    }
    if(!playing)focus(0);
    else{document.activeElement?.blur();draw(0)}
  }
  function levels(){previous=mode;screen('levels')}
  function saveBest(){
    try{
      const k='stair-zoom.best.'+run.course.index;
      const best=JSON.parse(localStorage.getItem(k)||'{}');
      localStorage.setItem(k,JSON.stringify({stars:Math.max(best.stars||0,run.score),time:Math.min(best.time||Infinity,run.time)}));
    }catch{}
  }
  function start(i=0){
    view.reset();
    run=new Run(i,(kind,x,y)=>{
      if(kind==='return')view.reset();
      view.burst(kind,x,y,run.time);sound.event(kind);
    });
    sound.themeFor(i);sound.voice('go');screen('play');
  }
  function action(name){
    if(mode==='title'&&name!=='tab'){
      if(selection&&['ok','jump'].includes(name)){options()[selection].click();return}
      start();
      if(name==='left'||name==='right')return name;
      return;
    }
    if(mode==='play'){
      if(name==='back'||name==='pause'){screen('pause');return}
      if(name==='up'||name==='ok'||name==='jump')return 'jump';
      if(name==='down'||name==='roll')return 'roll';
      if(name==='left'||name==='right')return name;
      return;
    }
    if(name==='pause'||name==='back'||name==='roll'){
      if(mode==='levels')screen(previous);
      else if(mode==='pause')screen('play');
      else screen('title');
    }else if(name==='jump'||name==='ok')options()[selection].click();
    else{
      document.body.classList.add('nav');
      const grid=mode==='levels'&&innerWidth>innerHeight;
      focus(selection+({up:grid?-2:-1,down:grid?2:1,left:-1,right:1,tab:1}[name]||0));
    }
  }
  function draw(dt){
    view.play(run,dt);
    const label=clockText(run.time);
    if(el('time').textContent!==label)el('time').textContent=label;
    if(+el('score').textContent!==run.score)el('score').textContent=run.score;
    counter.style.transform='scaleX('+Math.min(1,run.hero.x/run.course.goal)+')';
    if(run.time>=1.18&&!el('go').hidden)el('go').hidden=true;
  }
  function frame(now){
    const dt=last?Math.min(.10,Math.max(0,(now-last)/1000)):0;
    last=now;
    if(!document.hidden&&!sound.hidden)controls.poll();
    if(mode==='title'&&!reduce.matches){
      attract+=dt;view.demo(attract);
    }else if(mode==='play'){
      acc+=dt;
      while(acc+1e-9>=STEP&&!run.done){
        run.step(controls.read());acc-=STEP;
      }
      draw(dt);
      if(run.done)screen('clear');
    }
    requestAnimationFrame(frame);
  }
  function blur(){
    controls.clear();
    if(mode==='play')screen('pause');
    sound.hidden=true;sound.mix();
  }
  function show(){sound.hidden=false;sound.mix();last=0}
  addEventListener('blur',blur);addEventListener('focus',show);
  document.addEventListener('visibilitychange',()=>document.hidden?blur():show());
  addEventListener('resize',()=>{
    view.size();
    if(mode==='title')view.demo(attract);
    else{view.play(run,0);el('pads').hidden=mode!=='play'||!touch()}
  });
  addEventListener('contextmenu',e=>e.preventDefault());
  el('pause').onclick=()=>screen('pause');
  el('intro').onclick=()=>{if(mode==='title'){sound.wake();start()}};
  for(const key of ['music','effects'])el(key).onclick=()=>{sound.wake();sound.toggle(key);drawMenu()};
  drawMenu();screen('title');
  requestAnimationFrame(frame);
}
