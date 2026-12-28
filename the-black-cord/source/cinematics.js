import {clamp} from './combat.js';
export const shots=[
  {end:2.6,place:'Granville Street',sub:'Vancouver, BC'},
  {line:'intro-1',id:0,who:'Captain Kuroda',jp:'武田。おぬし、我が誇りたるこの黄金の髪に泥を塗ったな。',
    sub:'Takeda. You have smeared mud upon my golden hair, my pride and glory.'},
  {line:'intro-2',id:1,who:'Sergeant Takeda',jp:'そのお言葉、聞き捨てなりませぬ。拙者、断じてそのような真似はいたしておりませぬ。',
    sub:'I cannot let that insult pass. I swear I did no such thing.'},
  {line:'intro-3',id:1,who:'Sergeant Takeda',jp:'己の名誉は己で守る。それが武田の家に生まれし者の務めにござる。',
    sub:'I must defend my honour. I owe that duty to the House of Takeda.'}
];
// Each spoken shot lasts as long as its recording, with a breath on both sides.
export const introLead=.35;
export function timeIntro(length){
  shots.forEach((s,i)=>{if(s.line)s.end=shots[i-1].end+introLead+Math.max(3,length(s.line))+.45});
}
export const introShot=t=>shots.findIndex(s=>s.end>t);
export function introFrame(r,t){
  const {c,w,h,portrait}=r;
  const i=introShot(t);
  if(i<0)return false;
  const shot=shots[i],start=shots[i-1]?.end||0,k=(t-start)/(shot.end-start);
  if(i===0){
    // Slow hold on the watching squirrel, then track the branch down into the pit.
    const p=clamp((k-.21)/.74,0,1),ease=p*p*(3-2*p);
    r.scenery(1+(1-ease)*(portrait?.72:1.86),.24+(portrait?.47:.26)*ease,.132+.46*ease);
  }else{
    const dir=i===1?1:-1;
    const rest=i===3;
    r.scenery(1.35+k*.13,i===1?(portrait?.41:.22):.78,.42+.065*k);
    c.fillStyle='#07121c4a';c.fillRect(0,0,w,h);
    const base=Math.min(w/(portrait?384:835),h/446);
    const size=base*(rest?1.65+.195*k:.94+.14*k);
    const x=w*(.5-dir*(portrait?.065:rest?.11:.158)+k*.051*dir);
    r.portraitArt(shot.id,x,h*(rest?.355:.34)+k*7,size,dir);
  }
  r.vignette(h,.9);r.atmosphere(h,true);
  c.fillStyle='#080b0e';c.fillRect(0,0,w,.071*h);c.fillRect(0,h*.92,w,.08*h);
  c.globalAlpha=Math.max(0,1-Math.min(k,1-k)*14);c.fillRect(0,0,w,h);c.globalAlpha=1;
  const el=document.getElementById('caption');
  if(el.dataset.shot!==String(i)){
    el.dataset.shot=i;
    el.innerHTML=i?'<b>'+shot.who+'</b><div lang="ja">'+shot.jp+'</div>'+shot.sub:
      '<b>'+shot.place+'</b>'+shot.sub;
  }
  return true;
}
