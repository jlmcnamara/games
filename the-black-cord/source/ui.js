import {grid,techniques} from './techniques.js';
import {keys} from './input.js';
import {roster} from './combat.js';

const paths={
  back:'M21 12H3m7-7-7 7 7 7',
  note:'M9 17V5l11-2v12M9 17a3.5 3 0 1 1-7 0a3.5 3 0 1 1 7 0M20 15a3.5 3 0 1 1-7 0a3.5 3 0 1 1 7 0M9 9l11-2',
  audio:'M3 9h4l5-5v16l-5-5H3zM16 8q4 4 0 8m3-11q7 7 0 14',
  pad:'M8 6h8q4 0 5 5l1 6q-1 5-6-1H8q-5 6-6 1l1-6q1-5 5-5M6 11h4m-2-2v4m7-1h.3M18 10h.3',
  pause:'M8 5h2v14H8zM15 5h2v14h-2z',
  right:'M9 5l7 7-7 7',left:'M15 5l-7 7 7 7',jump:'M5 15l7-7 7 7',down:'M5 9l7 7 7-7',
  skip:'M5 5l10 7-10 7zM19 5v14'
};
const icon=name=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+paths[name]+'"/></svg>';
const btn=(id,label,cls='choice')=>'<button data-id="'+id+'" class="'+cls+'">'+label+'</button>';
const link='<a href="../" data-id="arcade">'+icon('back')+' Arcade</a>';
const crest='<div class="crest"><i></i><svg viewBox="0 0 72 26" aria-hidden="true"><path d="M2 13h16l11-9 14 18 11-9h16M2 13h16l11 9L43 4l11 9h16M25 13 36 3l11 10-11 10Z"/></svg><i></i></div>';
function pad(i){
  const parts=items=>items.map(([key,name])=>'<button aria-label="'+key+'" data-player="'+i+'" data-move="'+key+'">'+(name||icon(key))+'</button>').join('');
  return '<section><div class="dpad">'+parts([['jump'],['left'],['right'],['down']])+'</div><small>P'+(i+1)+'</small><div class="actions">'+
    parts([['dodge','Dodge'],['grab','Throw'],['special','Charge'],['moves','Moves'],['light','Light'],['heavy','Heavy'],['block','Block']])+'</div>'+
    '<div hidden class="moves" id="moves'+i+'">'+grid.map(k=>'<button data-player="'+i+'" data-move="pick" data-pick="'+k+'">'+techniques[k].label+'</button>').join('')+
    '<button data-move="pick" data-player="'+i+'" data-pick="cancel">Cancel</button></div></section>';
}
const tips='<p>Light, Light, Heavy chains. Block on impact to parry.<br>Hold Charge until it glows, then release.</p>';
function moveGuide(){
  return '<div class="guide"><h3>Close moves</h3><p>Hold Moves, aim, then release.<br>On touch, tap Moves and pick a name.</p><div>'+
    grid.map(k=>'<span>'+techniques[k].label+'<small>'+techniques[k].effect+'</small></span>').join('')+'</div></div>';
}
function manual(){
  return '<div class="manual"><h2>Controls</h2><div class="columns"><div><table><thead><tr><th>Action</th><th>P1</th><th>P2</th><th>Pad</th></tr></thead><tbody>'+
    [...keys,['Pause','Esc','Esc','Start'],['Skip replay','Space','Enter','A']].map(row=>'<tr>'+row.slice(0,4).map((item,i)=>'<td'+(i===1||i===2?' class="key"':'')+'>'+item+'</td>').join('')+'</tr>').join('')+
    '</tbody></table>'+tips+'</div>'+moveGuide()+'</div>'+btn('back','Back')+'</div>';
}
function meter(f,solo){
  const tag=f.side===1&&solo?'CPU':'P'+(f.side+1);
  return '<section class="meter side'+f.side+'"><div class="name"><b>'+tag+'</b>'+f.style.name+
    '<div class="marks"><i></i><i></i></div></div><div class="life"><i></i><b></b></div>'+
    '<div class="guard"><i></i></div><div class="call"></div></section>';
}
export class UI {
  constructor(game){
    this.game=game;this.root=document.getElementById('page');this.pads=document.getElementById('pads');
    this.root.onclick=e=>{
      const el=e.target.closest('[data-id]');
      if(!el||el.tagName==='A')return;
      this.choose(el.dataset.id,+e.target.closest('[data-step]')?.dataset.step||1);
    };
    // A second finger never gets a click, and the other player may be holding a button. Skip on the press.
    this.root.onpointerdown=e=>{if(e.target.closest('.cut'))this.command('skip')};
    this.root.onpointermove=e=>{
      const el=e.target.closest('[data-id]');
      if(el&&e.pointerType==='mouse'&&this.focused!==el)this.select(el);
    };
    this.root.onfocusin=e=>{if(e.target.dataset.id)this.select(e.target)};
  }
  top(){
    const {sound}=this.game;
    return '<header>'+link+'<div>'+btn('music',icon('note')+'MUSIC '+(sound.music?'ON':'OFF'),'sound')+
      '<i></i>'+btn('effects',icon('audio')+'VOICE &amp; EFFECTS '+(sound.effects?'ON':'OFF'),'sound')+'</div></header>';
  }
  show(screen,focus){
    const g=this.game;
    g.input?.clear();
    g.screen=screen;document.body.dataset.view=screen;
    g.sound.battle=screen==='play';g.sound.mix();
    // A pause keeps the place of a line. The victory line carries over to the result.
    if(screen==='pause')g.voices.hold();
    else if(screen==='play')g.voices.resume();
    else if(screen!=='help'&&screen!=='result')g.voices.hush();
    if(!['play','pause','help'].includes(screen))g.endReplay();
    this.pads.hidden=screen!=='play';
    let html='',defaultId='';
    if(screen==='title'){
      html=this.top()+'<div class="logo" aria-label="The Black Cord"><div class="the"><i></i>The<i></i></div>'+
        '<h1><span>Black</span><span>Cord</span></h1><div class="seal" lang="ja">黒<br>紐</div></div>'+
        '<nav>'+btn('solo','Solo Duel')+btn('local','Local Versus')+btn('help',icon('pad')+'Controls','plain')+'</nav>'+
        '<footer><i></i>Granville Street <b></b> Vancouver, BC<i></i></footer>';
      defaultId='solo';
    }else if(screen==='setup'){
      html=this.top()+'<div class="stack setup"><div class="eyebrow">'+(g.solo?'Solo Duel':'Local Versus')+
        '</div><h2>Choose Fighter</h2>'+crest+'<div class="setting">Player 1</div>'+
        btn('fighter',this.setting(roster[g.player].full),'selector')+
        '<div class="style">'+roster[g.player].rank+' · '+roster[g.player].style+' · '+roster[g.player].skill+'</div>'+
        (g.solo?'<div class="setting">Difficulty</div>'+btn('level',this.setting(['Easy','Normal','Hard'][g.level]),'selector'):
          '<div class="setting">Player 2</div><div class="opponent">'+roster[1-g.player].full+'</div>')+
        btn('start','Start Duel')+btn('back','Back','plain')+'</div>';
      defaultId='start';
    }else if(screen==='intro'){
      html='<div id="caption"></div>'+btn('skip','Skip '+icon('skip'),'plain skip');
      defaultId='skip';
    }else if(screen==='play'){
      this.pads.className=g.solo?'':'two';
      this.pads.innerHTML=pad(0)+(g.solo?'':pad(1));
      html='<div class="hud">'+meter(g.duel.f[0],g.solo)+'<div class="clock"></div>'+meter(g.duel.f[1],g.solo)+'</div>'+
        btn('pause',icon('pause'),'pause')+'<div class="banner"></div><div class="skill"></div>'+
        '<div class="credit"></div>'+btn('skipreel','','plain cut');
    }else if(screen==='pause'){
      html=this.top()+'<div class="stack"><h2>Paused</h2>'+crest+btn('resume','Resume')+
        btn('restart','Restart Duel')+btn('help','Controls')+btn('title','Main Menu')+'</div>';
      defaultId='resume';
    }else if(screen==='help'){
      html=manual();defaultId='back';
    }else if(screen==='result'){
      const d=g.duel;
      html='<div class="stack"><div class="eyebrow">'+d.score.join('  /  ')+'</div><h2>'+d.f[d.winner].style.name+' Wins</h2>'+
        crest+btn('rematch','Rematch')+btn('setup','Change Fighter')+btn('title','Main Menu')+'</div>';
      defaultId='rematch';
    }
    this.root.innerHTML=html;
    this.buttons=[...this.root.querySelectorAll('[data-id]')];
    this.select(this.buttons.find(el=>el.dataset.id===(focus||defaultId)));
    g.render.resize();this.fit();
    if(screen==='play'){
      this.meters=[...this.root.querySelectorAll('.meter')].map(el=>({
        bar:el.querySelector('.life b'),trail:el.querySelector('.life i'),guard:el.querySelector('.guard i'),
        marks:el.querySelectorAll('.marks i'),call:el.querySelector('.call'),until:0
      }));
      this.clock=this.root.querySelector('.clock');this.banner=this.root.querySelector('.banner');this.skill=this.root.querySelector('.skill');
      this.skillUntil=0;this.root.querySelector('.pause').ariaLabel='Pause';
      if(g.replay)this.reel(g.replay);
    }
  }
  // Height of the picture above the touch pads, for the banner and the subtitles.
  fit(){document.documentElement.style.setProperty('--stage',(innerHeight-this.game.render.padH)+'px')}
  // Letterbox credit and the one control on screen during a replay.
  reel(reel){
    document.body.classList.toggle('reel',!!reel);
    const credit=this.root.querySelector('.credit');
    if(!reel||!credit)return;
    credit.innerHTML='<small>Replay</small><span>'+roster[reel.take.f.id].name+'</span><b>'+techniques[reel.name].label+'</b>';
    const device=this.game.input.device;
    this.root.querySelector('.cut').innerHTML='Skip '+(device==='key'?'<kbd>Space</kbd>':device==='pad'?'<kbd>A</kbd>':'')+icon('skip');
  }
  setting(value){
    return '<span data-step="-1">'+icon('left')+'</span>'+value+'<span data-step="1">'+icon('right')+'</span>';
  }
  select(el){
    this.focused?.classList.remove('selected');
    this.focused=el;el?.classList.add('selected');
  }
  command(key){
    const g=this.game,s=g.screen;
    if(s==='play'){
      if(key==='skip')g.skipReplay();
      else if(key==='pause'||key==='back')this.show('pause');
      return;
    }
    if(s==='intro'){
      if(['ok','pause','back'].includes(key))this.choose('skip');
      return;
    }
    if(key==='back'||key==='pause'&&s==='pause'){
      if(s==='pause')this.choose('resume');
      else if(s==='setup'||s==='help')this.choose('back');
      else if(s==='result')this.choose('title');
      return;
    }
    const id=this.focused?.dataset.id;
    if(key==='ok'||key==='pause'){this.choose(id);return}
    const step=key==='left'||key==='up'?-1:1;
    if((key==='left'||key==='right')&&(id==='fighter'||id==='level'||id==='start')){
      this.choose(id==='start'?'fighter':id,step);return;
    }
    const i=this.buttons.indexOf(this.focused);
    this.select(this.buttons[(i+step+this.buttons.length)%this.buttons.length]);
    g.sound.fx('nav');
  }
  choose(id,step=1){
    const g=this.game;
    if(id==='arcade'){location.href='../';return}
    if(id==='music'||id==='effects'){
      g.sound.toggle(id);
      this.select(this.buttons.find(el=>el.dataset.id===id));
      this.focused.lastChild.nodeValue=(id==='music'?'MUSIC ':'VOICE & EFFECTS ')+(g.sound[id]?'ON':'OFF');
      return;
    }
    if(id==='skipreel'){this.command('skip');return}
    g.sound.fx('choose');
    switch(id){
      case 'solo':case 'local':g.solo=id==='solo';this.show('setup');break;
      case 'fighter':g.player=1-g.player;this.show('setup','fighter');break;
      case 'level':g.level=(g.level+step+3)%3;this.show('setup','level');break;
      case 'help':this.returnTo=g.screen;this.show('help');break;
      case 'back':if(g.screen==='help')this.show(this.returnTo,'help');else this.show('title',g.solo?'solo':'local');break;
      case 'start':g.intro=0;g.introAt=0;this.show('intro');g.voices.prepare('intro-1','intro-2','intro-3');break;
      case 'restart':case 'rematch':case 'skip':g.start();break;
      case 'pause':this.show('pause');break;
      case 'resume':this.show('play');break;
      case 'title':case 'setup':this.show(id);break;
    }
  }
  cue(type,f,move){
    if(this.game.screen!=='play'||!f)return;
    const now=this.game.render.time;
    if(type==='special'){
      this.skillUntil=now+.72;this.skill.textContent=f.style.skill;
    }
    if(type==='technique'){
      const meter=this.meters[f.side];
      meter.call.textContent=techniques[move.name].label;meter.until=now+techniques[move.name].duration+.4;
    }
    const text={wait:'Recovering',numb:'Dead arm',parry:'Parry',break:'Guard break',wall:'Wall hit',charged:'Ready',throw:'Throw'}[type];
    if(text){
      const meter=this.meters[type==='throw'?1-f.side:f.side];meter.call.textContent=text;meter.until=now+.74;
    }
  }
  update(){
    const d=this.game.duel,t=this.game.render.time;
    const write=(el,text)=>{if(el.textContent!==text)el.textContent=text};
    write(this.clock,String(Math.ceil(d.timer)).padStart(2,'0'));
    for(const f of d.f){
      const m=this.meters[f.side];
      m.bar.style.transform='scaleX('+f.hp/100+')';
      m.trail.style.transform='scaleX('+f.trail/100+')';
      m.guard.style.transform='scaleX('+(f.charge?Math.min(1,f.charge/f.style.charge):f.guard/100)+')';
      m.guard.classList.toggle('charging',!!f.charge);
      m.marks.forEach((mark,i)=>mark.classList.toggle('won',d.score[f.side]>i));
      if(t>m.until){
        const status=f.dazed?'Stunned':f.numb?'Light disabled':f.limp?'Slowed':'';
        write(m.call,status||(f.combo>=2?f.combo+' hits':''));
      }
    }
    let label='';
    if(d.phase==='ready')label='Round '+d.round;
    if(d.phase==='fight'&&d.elapsed<.41)label='Fight';
    if(d.phase==='over'&&d.elapsed>.32)label=d.winner<0?'Draw':!d.timer?'Time':'K.O.';
    write(this.banner,label);
    if(t>this.skillUntil||label)write(this.skill,'');
  }
}
