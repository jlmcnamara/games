// Four buttons and a way to walk. Rows: action, Player 1, Player 2, gamepad.
export const keys=[
  ['Move','A  D','←  →','Stick or D-pad'],['Jump','W','↑','Up'],['Crouch','S','↓','Down'],
  ['Strike','F or Space','J','A or X'],['Grab','G','K','B or Y'],['Guard','H','L','LB or LT'],['Moves','E','P','RB']
];
// Shortcuts from the first version. All of it is in the Moves panel too.
export const shortcuts=[['Dodge','R','U','Guard + side'],['Throw','T','I','In Moves'],['Charge','Y','O','RT']];
// Codes for each player. In Solo Duel both halves of the keyboard move the same man.
const map={
  KeyA:[0,'left'],KeyD:[0,'right'],KeyW:[0,'jump'],KeyS:[0,'down'],KeyF:[0,'strike'],Space:[0,'strike'],KeyG:[0,'close'],KeyH:[0,'block'],
  KeyE:[0,'moves'],KeyR:[0,'dodge'],KeyT:[0,'grab'],KeyY:[0,'special'],
  ArrowLeft:[1,'left'],ArrowRight:[1,'right'],ArrowUp:[1,'jump'],ArrowDown:[1,'down'],KeyJ:[1,'strike'],KeyK:[1,'close'],KeyL:[1,'block'],
  KeyP:[1,'moves'],KeyU:[1,'dodge'],KeyI:[1,'grab'],KeyO:[1,'special']
};
const menuMap={ArrowUp:'up',ArrowDown:'down',ArrowLeft:'left',ArrowRight:'right',
  KeyW:'up',KeyS:'down',KeyA:'left',KeyD:'right',Enter:'ok',NumpadEnter:'ok',
  Space:'ok',Escape:'back',Backspace:'back',Tab:'down'};
const padMap=['strike','close','strike','close','block','moves','block','special',null,null,null,null,'jump','down','left','right'];
const padMenu=['ok','back',null,null,null,null,null,null,'back','pause',null,null,'up','down','left','right'];
// What the on-screen reminder shows for each device.
export const caps={key:[['F','G','H','E'],['J','K','L','P']],pad:[['A','B','LB','RB'],['A','B','LB','RB']]};
const steps={left:[-1,0],right:[1,0],jump:[0,-1],down:[0,1]};

export class Input {
  // `mode` returns 'fight', 'replay' or 'menu'. During a replay the fight controls only record
  // what is still held, so a guard carries on afterwards but no press can reach the fight.
  // Skip has buttons of its own (Enter, Start), so hammering Strike never cuts a replay short.
  // `panel` draws the Moves panels (picker.js) and says whether one may open. `picks` holds who has one open:
  // the move it points at, the press that opened it, and whether he has aimed since.
  constructor(action,wake,mode,panel){
    this.action=action;this.wake=wake;this.mode=mode;this.panel=panel;this.picks=[null,null];this.device='key';this.used=['key','key'];this.solo=true;
    this.sources=new Map();this.taps=[{},{}];this.prev=new Map();this.slots=[];
    const onKey=(e,press)=>{
      if(press&&!e.repeat){wake();this.device='key'}
      if(e.altKey||e.ctrlKey||e.metaKey)return;
      const code=e.code||e.key, nav=menuMap[code];
      if(!nav&&!map[code])return;
      e.preventDefault();
      if(!press){this.release(code);return}
      if(e.repeat)return;
      if(nav==='back'&&this.picks.some(Boolean)){this.shut(0);this.shut(1);return}
      const mode=this.mode();
      if(mode==='replay'&&nav==='ok'&&!map[code])action('skip');
      else if(mode==='menu'||nav==='back'){
        if(nav)action(nav==='down'&&e.shiftKey?'up':nav);
      }else if(map[code]){
        const [i,key]=map[code],who=this.solo?0:i;
        this.used[who]='key';this.press(code,who,key);
      }
    };
    window.addEventListener('keydown',e=>onKey(e,true));
    window.addEventListener('keyup',e=>onKey(e,false));
    window.addEventListener('pointerdown',e=>{
      wake();if(e.pointerType==='touch')this.device='touch';
      if(e.pointerType==='touch'&&!document.body.classList.contains('touch')){
        document.body.classList.add('touch');window.dispatchEvent(new Event('resize'));
      }
    },{capture:true});
    // A finger may slide from one button to the next.
    const zone=document.getElementById('pads');
    const touch=(e,start)=>{
      const id='finger'+e.pointerId;
      // The panel covers his own buttons. A finger that was already down keeps what it holds.
      if(!start&&(!zone.hasPointerCapture(e.pointerId)||this.picks[this.sources.get(id)?.player]))return;
      const at=document.elementFromPoint(e.clientX,e.clientY),tile=at?.closest('[data-pick]');
      // A touch on a picture does that move. Anywhere else in the panel closes it.
      if(tile&&start){e.preventDefault();this.shut(+tile.dataset.player,tile.dataset.pick);return}
      const el=tile?null:at?.closest('[data-move]');
      if(!el){this.release(id);return}
      if(start)zone.setPointerCapture(e.pointerId);
      e.preventDefault();this.press(id,+el.dataset.player,el.dataset.move,el);
    };
    zone.onpointerdown=e=>touch(e,true);
    // A tap would be followed by a click on whatever is there once the panel has closed, such as Pause.
    zone.addEventListener('touchstart',e=>e.preventDefault(),{passive:false});
    zone.onpointermove=e=>touch(e,false);
    for(const type of ['pointerup','pointercancel','lostpointercapture'])
      zone.addEventListener(type,e=>this.release('finger'+e.pointerId));
    if(navigator.maxTouchPoints||matchMedia('(pointer:coarse)').matches)document.body.classList.add('touch');
  }
  press(id,player,key,el){
    const current=this.sources.get(id);
    if(current?.key===key&&current.player===player)return;
    this.release(id);
    const source={key,player,el},pick=this.picks[player];
    this.sources.set(id,source);
    el?.classList.add('pressed');
    if(this.mode()==='replay')return;
    if(pick){
      // While the panel is open the same buttons aim, choose and close, and none of it reaches the man.
      if(steps[key]){source.old=true;pick.aimed=true;pick.key=this.panel.aim(player,pick.key,...steps[key]);return}
      this.shut(player,key==='strike'?pick.key:'');
      if(['strike','close','moves'].includes(key)){source.old=true;return}
    }else if(key==='moves'){
      if(this.panel.ready())this.picks[player]={key:this.panel.open(player),id,aimed:false};
      return;
    }
    // The throw needs a man in reach, so its shortcut is carried out like a pick.
    if(key==='grab')this.taps[player].pick=key;
    else this.taps[player][key]=true;
  }
  // Closes a panel, and performs `key` if there is one.
  shut(player,key=''){
    if(!this.picks[player])return;
    this.picks[player]=null;this.panel.close(player,key);
    if(key)this.taps[player].pick=key;
  }
  release(id){
    const source=this.sources.get(id);
    if(!source)return;
    source.el?.classList.remove('pressed');this.sources.delete(id);
    // The first version's way still works: hold Moves, aim, let go.
    const pick=this.picks[source.player];
    if(pick?.id===id&&pick.aimed)this.shut(source.player,pick.key);
  }
  clear(){
    this.shut(0);this.shut(1);
    for(const id of this.sources.keys())this.release(id);
    this.settle();
  }
  // Forget presses, and keep whatever is physically held. A Strike that was already down when the picture
  // changed has to be pressed again, so it never turns into a charged blow by accident.
  settle(){
    this.shut(0);this.shut(1);this.taps=[{},{}];
    for(const source of this.sources.values())if(source.key==='strike')source.old=true;
  }
  read(i){
    const held={};
    // Someone choosing a move stands still. A guard he was holding stays up.
    for(const source of this.sources.values())if(source.player===i&&!source.old&&(!this.picks[i]||source.key==='block'))held[source.key]=true;
    const tap=this.taps[i];this.taps[i]={};
    return {held,tap};
  }
  poll(solo){
    this.solo=solo;
    // One mode for the whole poll. A button pressed together with Skip is dropped.
    const mode=this.mode();
    const pads=Array.from(navigator.getGamepads?.()||[]).filter(Boolean);
    for(const [i,id] of this.slots.entries())if(id!=null&&!pads.some(p=>p.index===id)){
      this.slots[i]=null;this.prev.delete(id);
      for(const src of this.sources.keys())if(src.startsWith('pad'+id+'-'))this.release(src);
      if(mode!=='menu')this.action('pause');
    }
    for(const pad of pads.slice(0,2)){
      if(!this.slots.includes(pad.index))this.slots[this.slots[0]==null?0:1]=pad.index;
      const i=solo?0:this.slots.indexOf(pad.index), before=this.prev.get(pad.index)||[];
      const [x,y]=pad.axes;
      const buttons=padMap.map((_,n)=>!!pad.buttons[n]?.pressed||
        (n===12&&y<-.55)||(n===13&&y>.55)||(n===14&&x<-.4)||(n===15&&x>.4));
      for(let n=0;n<buttons.length;n++){
        const id='pad'+pad.index+'-'+n;
        if(!buttons[n]){this.release(id);continue}
        if(before[n])continue;
        this.wake();this.device=this.used[i]='pad';
        if(mode==='replay'&&n===9)this.action('skip');
        else if(mode==='menu'||n===9||n===8){
          if(padMenu[n])this.action(padMenu[n]);
        }else if(padMap[n]&&this.mode()===mode)this.press(id,i,padMap[n]);
      }
      this.prev.set(pad.index,buttons);
    }
  }
}
