import {Renderer,layer,TAU} from './render.js';
import {choices,extras,grid,techniques} from './techniques.js';
import {Duel} from './combat.js';

// The Moves panel: one picture for each move, nine close moves and six others. Input opens, aims and closes it.
const tile=(i,k)=>'<button data-player="'+i+'" data-pick="'+k+'" aria-label="'+choices[k].label+'"><span>'+choices[k].label+'</span></button>';
export const pickerPanel=i=>'<div hidden class="picker side'+i+'" id="picker'+i+'" data-player="'+i+'" data-pick=""><div class="sheet">'+
  '<div class="nine">'+grid.map(k=>tile(i,k)).join('')+'</div><div class="six">'+Object.keys(extras).map(k=>tile(i,k)).join('')+'</div>'+
  '<p><kbd></kbd> Do it<kbd></kbd> Close</p><button class="shut" data-player="'+i+'" data-pick="" aria-label="Close"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button></div></div>';

// What each picture shows, in stage units from the midpoint of the two men: centre, then width.
const crops={hair:[26,-240,262],noogie:[44,-246,256],flick:[56,-262,236],burn:[4,-226,262],wedgie:[26,-206,372],wet:[70,-256,256],
  dead:[84,-222,290],horse:[44,-150,320],belly:[46,-200,280],
  light:[40,-226,320],heavy:[28,-190,372],sweep:[34,-104,392],grab:[36,-205,490],dodge:[-10,-156,340],special:[0,-196,330]};
Object.assign(Renderer.prototype,{
  // Painted from the game's own art, once for each man, and kept.
  picture(id,key){
    const store=this.pictures??={},name=id+key;
    if(store[name])return store[name];
    const w=300,h=236,s=layer(w,h),own=[this.c,this.time],[x,y,wide]=crops[key],kind=techniques[key],k=w/wide;
    s.imageSmoothingQuality='high';
    const back=s.createRadialGradient(w/2,h*.46,10,w/2,h*.46,w*.62);
    back.addColorStop(0,kind?'#6a3a26':'#3c5363');back.addColorStop(1,'#0c0f12');s.fillStyle=back;s.fillRect(0,0,w,h);
    if(kind){s.globalAlpha=.94;s.drawImage(this.sun,w/2-104,h*.47-104,208,208);s.globalAlpha=1}
    else{s.fillStyle='#8fb0c455';s.beginPath();s.arc(w/2,h*.47,88,0,TAU);s.fill()}
    s.translate(w/2,h/2);s.scale(k,k);s.translate(-x,-y);
    this.c=s;this.time=.4;
    if(kind)this.pair({m:{name:key},f:{id,side:0,x:-96,dir:1},e:{id:1-id,side:1,x:96},t:kind.contact+.012,replay:true});
    else{
      const men=new Duel(id,()=>{}).f,blow=name=>({name,t:.12,start:.1,active:.1,end:.5,swung:true});
      const [f,e]=[{...men[0],x:-86},{...men[1],x:104,stun:.3,hurt:.1}];
      if(key==='light'){f.move=blow('jab');f.x=-92}
      if(key==='heavy'){f.move=blow('kick');f.x=-104}
      if(key==='sweep'){f.move=blow('sweep');f.duck=true;f.x=-104;Object.assign(e,{y:30,toss:.36,x:96})}
      if(key==='grab')Object.assign(f,{grapple:.2,x:-112}),Object.assign(e,{y:158,toss:.24,x:-10});
      if(key==='dodge')Object.assign(f,{dodge:.2,vx:-520,x:-34});
      if(key==='special')Object.assign(f,{charge:1,ready:true,x:0});
      if(key!=='dodge'&&key!=='special')this.drawMan(e);
      this.drawMan(f);
    }
    [this.c,this.time]=own;
    return store[name]=s.canvas;
  }
});
export class Panels {
  constructor(game,caps){this.game=game;this.caps=caps;this.last=['wedgie','wedgie']}
  root(i){return document.getElementById('picker'+i)}
  // Only while there is somebody to do it to.
  ready(){return ['ready','fight'].includes(this.game.duel?.phase)}
  // One picture a frame while the fighters are chosen and introduced, so the duel opens without a stop.
  warm(){
    const {render}=this.game,done=render.pictures||{};
    for(const id of [0,1])for(const k in choices)if(!done[id+k]){render.picture(id,k);return}
  }
  // Pictures show the man who is choosing. Whatever is not painted yet is painted here.
  fill(){
    for(const f of this.game.duel.f)for(const b of this.root(f.side)?.querySelectorAll('.sheet button:not(.shut)')||[])
      b.prepend(this.game.render.picture(f.id,b.dataset.pick));
  }
  open(i){
    const el=this.root(i),device=this.game.input.used[i];
    el.hidden=false;
    el.querySelectorAll('kbd').forEach((k,n)=>k.textContent=this.caps[device][i][n]);
    this.mark(i,this.last[i]);this.game.sound.fx('nav');
    return this.last[i];
  }
  mark(i,key){for(const b of this.root(i).querySelectorAll('.sheet button'))b.classList.toggle('picked',b.dataset.pick===key)}
  // The nearest picture on that side, or round to the far end of the row or column.
  aim(i,key,dx,dy){
    const all=[...this.root(i).querySelectorAll('.sheet button:not(.shut)')].map(b=>{const r=b.getBoundingClientRect();return {key:b.dataset.pick,x:r.x+r.width/2,y:r.y+r.height/2,w:r.width,h:r.height}});
    const from=all.find(t=>t.key===key),ahead=t=>(t.x-from.x)*dx+(t.y-from.y)*dy;
    const line=all.filter(t=>t!==from&&(dx?Math.abs(t.y-from.y)<from.h/2:Math.abs(t.x-from.x)<from.w/2));
    const next=line.filter(t=>ahead(t)>1).sort((a,b)=>ahead(a)-ahead(b))[0]||line.sort((a,b)=>ahead(a)-ahead(b))[0]||from;
    this.mark(i,next.key);this.game.sound.fx('nav');
    return next.key;
  }
  close(i,key){
    const el=this.root(i);if(el)el.hidden=true;
    if(key){this.last[i]=key;this.game.sound.fx('choose')}
  }
}
