import {gridChoice} from './techniques.js';
export const keys=[
  ['Left / Right','A  D','←  →','Stick / D-pad','left right'],
  ['Jump','W','↑','Up','jump'],['Crouch','S','↓','Down','down'],
  ['Light','F','J','X','light'],['Heavy','G','K','Y','heavy'],
  ['Block / Parry','H','L','LB','block'],['Dodge','R','U','A','dodge'],
  ['Throw','T','I','B','grab'],['Charge','Y','O','RT','special'],
  ['Moves','E','P','RB','moves']
];
const map={};
for(const row of keys){
  const actions=row[4].split(' ');
  for(let i=0;i<=1;i++)row[1+i].split(/ +/).forEach((key,n)=>{
    const code=({'←':'ArrowLeft','→':'ArrowRight','↑':'ArrowUp','↓':'ArrowDown'})[key]||'Key'+key;
    map[code]=[i,actions[n]];
  });
}
const menuMap={ArrowUp:'up',ArrowDown:'down',ArrowLeft:'left',ArrowRight:'right',
  KeyW:'up',KeyS:'down',KeyA:'left',KeyD:'right',Enter:'ok',NumpadEnter:'ok',
  Space:'ok',Escape:'back',Backspace:'back',Tab:'down'};
const padMap=['dodge','grab','light','heavy','block','moves','block','special',null,null,null,null,'jump','down','left','right'];
const padMenu=['ok','back',null,null,null,null,null,null,'back','pause',null,null,'up','down','left','right'];

export class Input {
  // `mode` returns 'fight', 'replay' or 'menu'. During a replay the fight controls only record
  // what is still held, so a guard carries on afterwards but no press can reach the fight.
  constructor(action,wake,mode){
    this.action=action;this.wake=wake;this.mode=mode;this.device='key';
    this.sources=new Map();this.picks=[null,null];this.taps=[{},{}];this.prev=new Map();this.slots=[];
    const onKey=(e,press)=>{
      if(press&&!e.repeat){wake();this.device='key'}
      if(e.altKey||e.ctrlKey||e.metaKey)return;
      const code=e.code||e.key, nav=menuMap[code];
      if(!nav&&!map[code])return;
      e.preventDefault();
      if(!press){this.release(code);return}
      if(e.repeat)return;
      const mode=this.mode();
      if(mode==='replay'&&nav==='ok')action('skip');
      else if(mode==='menu'||nav==='back'){
        if(nav)action(nav==='down'&&e.shiftKey?'up':nav);
      }else if(map[code])this.press(code,...map[code]);
    };
    window.addEventListener('keydown',e=>onKey(e,true));
    window.addEventListener('keyup',e=>onKey(e,false));
    window.addEventListener('pointerdown',e=>{
      wake();if(e.pointerType==='touch')this.device='touch';
      if(e.pointerType==='touch'&&!document.body.classList.contains('touch')){
        document.body.classList.add('touch');window.dispatchEvent(new Event('resize'));
      }
    },{capture:true});
    const zone=document.getElementById('pads');
    const touch=(e,start)=>{
      const id='finger'+e.pointerId;
      if(!start&&!zone.hasPointerCapture(e.pointerId))return;
      const el=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-move]');
      if(!el){if(this.sources.get(id)?.key!=='moves')this.release(id);return}
      if(el.dataset.pick){
        if(start){e.preventDefault();this.choose(+el.dataset.player,el.dataset.pick,true)}
        else {
          const source=this.sources.get(id);
          if(source?.key==='moves'&&source.player===+el.dataset.player&&
              Math.hypot(e.clientX-source.x,e.clientY-source.y)>12)
            this.choose(source.player,el.dataset.pick,false);
        }
        return;
      }
      if(!start&&this.sources.get(id)?.key==='moves')return;
      if(start)zone.setPointerCapture(e.pointerId);
      e.preventDefault();this.press(id,+el.dataset.player,el.dataset.move,el);
      const s=this.sources.get(id);
      if(start&&s){s.x=e.clientX;s.y=e.clientY}
    };
    zone.onpointerdown=e=>touch(e,true);
    zone.onpointermove=e=>touch(e,false);
    for(const type of ['pointerup','pointercancel','lostpointercapture'])
      zone.addEventListener(type,e=>this.release('finger'+e.pointerId,type==='pointercancel'));
    if(navigator.maxTouchPoints||matchMedia('(pointer:coarse)').matches)document.body.classList.add('touch');
  }
  press(id,player,key,el){
    const current=this.sources.get(id);
    if(current?.key===key&&current.player===player)return;
    this.release(id);
    const replay=this.mode()==='replay';
    if(replay&&key==='moves')return;
    this.sources.set(id,{key,player,el});
    if(replay){el?.classList.add('pressed');return}
    if(key==='moves'){
      this.picks[player]={choice:'wedgie',touch:!!el,drag:false};
      this.direction(player);
    }else if(this.picks[player])this.direction(player);
    else this.taps[player][key]=true;
    el?.classList.add('pressed');
  }
  direction(i){
    const has=key=>+Array.from(this.sources.values()).some(s=>s.player===i&&s.key===key);
    this.choose(i,gridChoice(has('right')-has('left'),has('down')-has('jump')),false,false);
  }
  choose(i,key,commit,drag=true){
    const p=this.picks[i];if(!p)return;
    p.choice=key;p.drag=drag;
    if(commit){if(key!=='cancel')this.taps[i][key]=true;this.picks[i]=null}
    const el=document.querySelector('#moves'+i);
    if(el){
      el.hidden=commit;
      for(const b of el.children)b.classList.toggle('picked',b.dataset.pick===key);
    }
  }
  release(id,cancel=false){
    const source=this.sources.get(id);
    if(source?.key==='moves'){
      const i=source.player,p=this.picks[i];
      if(p&&!cancel&&(!p.touch||p.drag))this.choose(i,p.choice,true);
      else if(cancel){
        this.picks[i]=null;
        const grid=document.getElementById('moves'+i);
        if(grid)grid.hidden=true;
      }
    }
    if(source){source.el?.classList.remove('pressed');this.sources.delete(id)}
  }
  clear(){
    for(const id of this.sources.keys())this.release(id,true);
    this.picks=[null,null];
    this.taps=[{},{}];
  }
  // Forget presses and open move grids, and keep whatever is physically held.
  settle(){
    for(const i of [0,1]){
      this.picks[i]=null;this.taps[i]={};
      const grid=document.getElementById('moves'+i);if(grid)grid.hidden=true;
    }
  }
  read(i){
    if(this.picks[i]){this.taps[i]={};return {held:{},tap:{}}}
    const held={};
    for(const source of this.sources.values())if(source.player===i)held[source.key]=true;
    const tap=this.taps[i];this.taps[i]={};
    return {held,tap};
  }
  poll(solo){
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
        (n===12&&y<-.55)||(n===13&&y>.55)||(n===14&&x<-.48)||(n===15&&x>.48));
      for(let n=0;n<buttons.length;n++){
        const id='pad'+pad.index+'-'+n;
        if(!buttons[n]){this.release(id);continue}
        if(before[n])continue;
        this.wake();this.device='pad';
        if(mode==='menu'||n===9||n===8){
          if(padMenu[n])this.action(padMenu[n]);
        }else if(mode==='replay'&&n===0)this.action('skip');
        else if(padMap[n]&&this.mode()===mode)this.press(id,i,padMap[n]);
      }
      this.prev.set(pad.index,buttons);
    }
  }
}
