// Sources stay independent so lifting one finger never releases another action.
export class Controls {
  constructor(handle,wake){
    this.handle=handle;
    this.wake=wake;
    this.held=new Map();
    this.taps=new Set();
    this.pad=new Set();
    this.zone=document.getElementById('pads');
    const keyMap={ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right',
      Space:'jump',KeyZ:'jump',ArrowUp:'up',KeyW:'up',KeyX:'roll',KeyS:'down',ArrowDown:'down',
      Enter:'ok',NumpadEnter:'ok',Select:'ok',Accept:'ok',MediaPlayPause:'pause',
      KeyP:'pause',Escape:'back',Backspace:'back',BrowserBack:'back',GoBack:'back',Tab:'tab'};
    const legacy={13:'Enter',19:'MediaPlayPause',27:'Escape',37:'ArrowLeft',38:'ArrowUp',39:'ArrowRight',40:'ArrowDown',10009:'GoBack'};
    const code=e=>keyMap[e.code]?e.code:keyMap[e.key]?e.key:legacy[e.keyCode]||e.code||e.key;
    addEventListener('keydown',e=>{
      if(e.ctrlKey||e.metaKey||e.altKey)return;
      const k=code(e),name=keyMap[k];
      if(name)e.preventDefault();
      if(e.repeat)return;
      wake();
      this.press(k,name||'any');
    });
    addEventListener('keyup',e=>this.release(code(e)));
    addEventListener('pointerdown',e=>{
      document.body.classList.remove('nav');
      if(e.pointerType==='touch')document.body.classList.add('touch');
    },true);
    addEventListener('pointerup',wake,true);
    const pointer=(e,first)=>{
      const id='ptr'+e.pointerId;
      if(!first&&!this.zone.hasPointerCapture(e.pointerId))return;
      const el=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-key]');
      if(!el){this.release(id);return}
      e.preventDefault();
      if(first)this.zone.setPointerCapture(e.pointerId);
      if(this.held.get(id)!==el.dataset.key){
        this.release(id);this.press(id,el.dataset.key);el.classList.add('held');
      }
    };
    this.zone.onpointerdown=e=>pointer(e,true);
    this.zone.onpointermove=e=>pointer(e,false);
    for(const event of ['pointerup','pointercancel','lostpointercapture'])
      this.zone.addEventListener(event,e=>this.release('ptr'+e.pointerId));
  }
  press(id,name){
    if(this.held.has(id))return;
    const key=this.handle(name);
    if(key){this.held.set(id,key);this.taps.add(key)}
  }
  release(id){
    const name=this.held.get(id);this.held.delete(id);
    if(name&&![...this.held.values()].includes(name))this.zone.querySelector('[data-key="'+name+'"]')?.classList.remove('held');
  }
  clear(){
    this.held.clear();this.taps.clear();
    this.zone.querySelectorAll('.held').forEach(el=>el.classList.remove('held'));
  }
  read(){
    const keys={};
    for(const key of this.held.values())keys[key]=true;
    for(const key of this.taps)keys[key]=true;
    this.taps.clear();return keys;
  }
  poll(){
    if(!navigator.getGamepads)return;
    let pads;
    try{pads=navigator.getGamepads()}catch{return}
    const now=new Map();
    for(const pad of pads)if(pad?.connected!==false&&pad){
      const mapping=['ok','roll','roll','any','any','any','any','any','back','pause','any','any','up','down','left','right'];
      const button=(id,key)=>now.set('pad'+pad.index+'.'+id,key);
      pad.buttons.forEach((b,i)=>{if(b.pressed||b.value>.54)button(i,mapping[i]||'any')});
      if(Math.abs(pad.axes[0])>.46)button(pad.axes[0]<0?'L':'R',pad.axes[0]<0?'left':'right');
      if(Math.abs(pad.axes[1])>.58)button(pad.axes[1]<0?'U':'D',pad.axes[1]<0?'up':'down');
    }
    for(const id of this.pad)if(!now.has(id))this.release(id);
    for(const [id,key] of now)if(!this.pad.has(id)){this.wake();this.press(id,key)}
    this.pad=new Set(now.keys());
  }
}
