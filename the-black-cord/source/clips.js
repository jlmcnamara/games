import {techniques} from './techniques.js';

// Optional generated animations for replays, packed by clip-build.mjs from the clips folder.
// The page keeps them encoded. At most one is decoded at a time, and only around its own replay.
// A clip that is absent, damaged or still decoding leaves the current animation in place.
export class ClipStore{
  constructor(list={}){this.list=list;this.key='';this.image=null}
  prepare(id,move){
    const key=id+'-'+move;
    if(this.key===key)return;
    this.release();
    const clip=this.list[key];
    if(!clip)return;
    const image=new Image();this.key=key;image.src=clip.url;
    image.decode().then(()=>{if(this.key===key)this.image=image},()=>{});
  }
  // The clip for a reel, or null. The answer is fixed at the first picture that needs it.
  choose(id,move){
    const key=id+'-'+move;
    return this.image&&this.key===key?{...this.list[key],image:this.image}:null;
  }
  release(){
    if(this.image)this.image.src='';
    this.key='';this.image=null;
  }
}
// Frames before the contact frame fill the time up to contact, the rest fill the release,
// so the camera, splash and sound stay in step with any number of frames.
export function clipFrame(clip,move,t){
  const {contact,duration}=techniques[move],hit=clip.contact-1;
  const n=t<contact?hit*t/contact:hit+(clip.count-hit)*(t-contact)/(duration-contact);
  return Math.max(0,Math.min(clip.count-1,Math.floor(n+1e-6)));
}
