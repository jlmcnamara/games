import {execFile} from 'node:child_process';
function run(cmd,args,input){
  return new Promise((resolve,reject)=>{
    const child=execFile(cmd,args,{encoding:'buffer',maxBuffer:16<<20},(err,data)=>err?reject(err):resolve(data));
    child.stdin.end(input);
  });
}

import {files,poses,arms,pairedClips} from './manifest.mjs';
const ff = (args,input) => run('ffmpeg',['-loglevel','error','-threads','1',...args],input);
const encode=async(rgba,w,h,quality)=>'data:image/webp;base64,'+(await ff(['-f','rawvideo','-pix_fmt','rgba','-s',w+'x'+h,'-i','-','-frames:v','1','-c:v','libwebp','-quality',quality,'-f','webp','-'],rgba)).toString('base64');
async function load(key){
  const file='assets/'+files[key];
  const [w,h]=(await run('ffprobe',['-v','error','-show_entries','stream=width,height','-of','csv=p=0',file])).toString().trim().split(',').map(Number);
  const pixels=await ff(['-i',file,'-frames:v','1','-pix_fmt','rgba','-f','rawvideo','-']);
  if(!/\.png$/i.test(file)){
    // Remove JPEG paper and unmatte the edge pixels. Keep the ink outlines.
    const mask=new Uint8Array(w*h);
    for(let i=0;i<w*h;i++){
      const j=i*4;
      mask[i]=255-Math.min(pixels[j],pixels[j+1],pixels[j+2]);
    }
    const threshold=key==='faces'?18:33;
    for(let i=0;i<w*h;i++){
      const j=i*4;
      if(mask[i]<=threshold){pixels[j+3]=0;continue}
      if(mask[i]<198 && (mask[i+1]<=threshold||mask[i-1]<=threshold||mask[i-w]<=threshold||mask[i+w]<=threshold)){
        const alpha=Math.min(1,(mask[i]-threshold)/155);
        for(let c=j;c<j+3;c++)pixels[c]=Math.max(0,255-(255-pixels[c])/alpha);
        pixels[j+3]=Math.round(alpha*255);
      }
    }
  }
  return {pixels,w,h};
}
export async function portraits(){
  const {pixels,w,h}=await load('faces');
  if(w!==1280||h!==720)throw Error('Portrait art must be two adjoining 640x720 panels.');
  return encode(pixels,w,h,96);
}
// The two rows on the JPEGs intersect. A rectangular crop alone can include
// boot soles from the neighbouring pose. Keep only the connected fighter.
function isolate(atlas,stride,x,y,w,h){
  const index=i=>((y+Math.floor(i/w))*stride+x+i%w)*4+3;
  const groups=new Int32Array(w*h),queue=new Int32Array(w*h);
  let largest=0,keep=0,group=0;
  for(let i=0;i<w*h;i++){
    if(groups[i]||!atlas[index(i)])continue;
    groups[i]=++group;queue[0]=i;
    let length=1;
    for(let n=0;n<length;n++){
      const current=queue[n],u=current%w;
      for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++){
        const j=current+dy*w+dx;
        if(u+dx<0||u+dx>=w||j<0||j>=w*h||groups[j]||!atlas[index(j)])continue;
        groups[j]=group;queue[length++]=j;
      }
    }
    if(length>largest){keep=group;largest=length}
  }
  if(!largest)throw Error('Empty fighter cell');
  for(let i=0;i<w*h;i++)if(groups[i]!==keep)atlas[index(i)]=0;
}
export async function sheet(id){
  const w=1024,h=2048,atlas=Buffer.alloc(w*h*4),cells={},images={};
  let x=2,y=2,row=0;
  for(const [name,[key,[u,v,sw,sh],foot,size,flip=false]] of Object.entries(poses[id])){
    const src=images[key]??=await load(key);
    if(x+sw>w){y+=row+4;x=2;row=0}
    if(x+sw>w||y+sh+2>h||u+sw>src.w||v+sh>src.h||u<0||v<0||foot<0||foot>sw||size<=0)throw Error('Out of bounds '+name);
    for(let j=0;j<sh;j++){
      const p=((j+v)*src.w+u)*4;
      src.pixels.copy(atlas,((y+j)*w+x)*4,p,p+sw*4);
    }
    if(/\.jpe?g$/i.test(files[key])&&!Object.values(pairedClips[id]).some(clip=>clip.includes(name)))
      isolate(atlas,w,x,y,sw,sh);
    cells[name]={x,y,w:sw,h:sh,foot,size,flip};
    x+=sw+4;row=Math.max(row,sh);
  }
  const clips=pairedClips[id];
  for(const [key,frames] of Object.entries(clips)){
    if(!frames.length||frames.some(frame=>!cells[frame]))throw Error('Unknown frame in '+key);
  }
  const height=y+row+2;
  return {url:await encode(atlas.subarray(0,w*height*4),w,height,96),cells,arm:arms[id],clips};
}
