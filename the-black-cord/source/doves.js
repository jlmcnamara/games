import {layer,rng,ellipse,TAU} from './render.js';

// White doves, drawn feather by feather from a small 3D wing model into one strip of flap frames.
// Blurred copies for the foreground are the same strip at a quarter of the size.
const FRAMES=14,CW=250,CH=280,OX=116,OY=164;
const YAW=.62,PITCH=-.26;
function project(x,y,z){
  const u=x*Math.cos(YAW)+z*Math.sin(YAW),d=-x*Math.sin(YAW)+z*Math.cos(YAW);
  return [u,-(y*Math.cos(PITCH)-d*Math.sin(PITCH))];
}
const mixTone=(a,b,k)=>'rgb('+a.map((v,i)=>Math.round(v+(b[i]-v)*k)).join(',')+')';
const LIT=[255,253,246],SHADE=[150,165,182];
function wing(c,side,phase){
  // The tip lags behind the shoulder, so it curls down on the way up and up on the way down.
  const root=.36+.98*Math.sin(phase),lag=-.62*Math.cos(phase),fold=1.04+.13*Math.sin(phase+.6);
  const at=(s,b)=>{
    const a=root+lag*(s/112)**1.35;
    // Walk along the bent wing in two pieces to keep its length.
    const mid=root+lag*.4*(s/112)**1.35,h=Math.min(s,46),r=s-h;
    return project(11-b-r*.14,5+h*Math.sin(mid)+r*Math.sin(a),side*(5+h*Math.cos(mid)+r*Math.cos(a)));
  };
  // Seen from underneath the wing is in shade. From above it catches the sky.
  const light=.5+.5*Math.sin(root+lag*.5)*(side>0?-1:1);
  const feather=(s,b,angle,len,w,tone,edge=.5)=>{
    const ds=Math.cos(angle),db=Math.sin(angle);
    const p=(k,o)=>at((s+ds*len*k-db*w*o)*fold,b+db*len*k+ds*w*o);
    c.beginPath();c.moveTo(...p(0,-.4));
    c.bezierCurveTo(...p(.4,-1),...p(.85,-1.05),...p(1,-.1));
    c.bezierCurveTo(...p(.97,.75),...p(.5,1),...p(0,.4));c.closePath();
    c.fillStyle=mixTone(LIT,SHADE,tone);c.fill();
    c.strokeStyle='rgba(58,70,86,'+edge+')';c.lineWidth=.8;c.stroke();
    c.beginPath();c.moveTo(...p(.08,0));c.lineTo(...p(.93,-.05));
    c.strokeStyle='rgba(84,98,116,'+edge*.42+')';c.lineWidth=.55;c.stroke();
  };
  const dim=.05+.4*(1-light)+(side<0?.12:0);
  for(let i=0;i<9;i++)feather(40-i*4.4,3,1.42+i*.028,43-i*.7,4.5,dim+.15+.015*i);
  for(let i=8;i>=0;i--)feather(43+(8-i)*1.7,1-(8-i)*.4,.17+i*.148,(i?74:69)-i*3.6,4.6,dim+.03+i*.017);
  for(let i=0;i<9;i++)feather(48-i*5.2,-1,1.02+i*.05,24,4.4,dim*.55,.26);
  for(let i=0;i<8;i++)feather(45-i*5.4,-4,1.05+i*.05,12,4,dim*.28,.2);
  // The leading edge of the arm.
  c.beginPath();c.moveTo(...at(0,-5));c.quadraticCurveTo(...at(26*fold,-9),...at(50*fold,-4));
  c.lineTo(...at(49*fold,1));c.quadraticCurveTo(...at(24*fold,-3),...at(0,3));c.closePath();
  c.fillStyle=mixTone(LIT,SHADE,dim*.2);c.fill();
  c.strokeStyle='rgba(58,70,86,.55)';c.lineWidth=.9;c.stroke();
}
function bird(c,phase){
  c.translate(OX,OY);c.translate(0,5*Math.sin(phase+2.6));
  wing(c,-1,phase);
  // Fanned tail.
  for(let i=0;i<7;i++){
    const a=Math.PI+(i-3)*.12+.1,len=43-Math.abs(i-3)*1.6;
    c.save();c.translate(-24,8);c.rotate(a);
    c.beginPath();c.moveTo(0,-1.6);c.bezierCurveTo(len*.5,-4,len*.96,-5,len,-.6);
    c.bezierCurveTo(len*.96,4.6,len*.5,4,0,1.6);c.closePath();
    c.fillStyle=mixTone(LIT,SHADE,.2+i*.06);c.fill();
    c.strokeStyle='#3a46568c';c.lineWidth=.8;c.stroke();c.restore();
  }
  // Breast, back and a small round head.
  const g=c.createLinearGradient(0,-14,4,21);
  g.addColorStop(0,'#fffdf7');g.addColorStop(.52,'#eef0ef');g.addColorStop(1,'#93a2b2');
  c.beginPath();c.moveTo(-31,8);c.bezierCurveTo(-17,-6,7,-14,25,-13);
  c.bezierCurveTo(29,-20,40,-20,43,-12);c.quadraticCurveTo(44.5,-9,42,-5.5);
  c.bezierCurveTo(38,0,36,5,29,12);c.bezierCurveTo(17,22,-7,17,-31,8);c.closePath();
  c.fillStyle=g;c.fill();c.strokeStyle='#36424fb3';c.lineWidth=1.1;c.stroke();
  c.beginPath();c.moveTo(42.6,-12.4);c.quadraticCurveTo(48,-12,51,-8.6);c.quadraticCurveTo(46,-8,42.8,-8.2);c.closePath();
  c.fillStyle='#b58a78';c.fill();c.strokeStyle='#4b3b38a0';c.lineWidth=.6;c.stroke();
  ellipse(c,37.8,-12.8,1.75,1.75,'#1a1c22');ellipse(c,38.3,-13.5,.55,.55,'#fff');
  for(const [x,y] of [[14,8],[6,10],[-3,9],[20,3]]){
    c.beginPath();c.arc(x,y-3,5,.5,2.1);c.strokeStyle='#7c8c9c66';c.lineWidth=.7;c.stroke();
  }
  wing(c,1,phase);
}
export class Doves{
  constructor(){
    const strip=layer(CW*FRAMES,CH);
    for(let i=0;i<FRAMES;i++){strip.save();strip.translate(CW*i,0);bird(strip,i/FRAMES*TAU);strip.restore()}
    // An average of shifted copies. Canvas filters are missing on some phones.
    const small=layer(CW*FRAMES/4,CH/4),soft=layer(CW*FRAMES/4,CH/4);
    small.imageSmoothingQuality='high';small.drawImage(strip.canvas,0,0,CW*FRAMES/4,CH/4);
    soft.globalCompositeOperation='lighter';soft.globalAlpha=1/21;
    for(let i=0;i<21;i++){
      const a=i*2.4,d=Math.sqrt(i/21)*2.6;
      soft.drawImage(small.canvas,Math.cos(a)*d,Math.sin(a)*d);
    }
    this.sharp=strip.canvas;this.soft=soft.canvas;
    const r=rng(411);
    this.birds=Array.from({length:14},()=>[r(),r(),r(),r(),r()]);
  }
  // `size` is the length of the cell in pixels. `beat` counts wing beats. `dir` is the heading.
  draw(c,x,y,size,beat,dir,tilt=0,blur=false,alpha=1){
    const i=Math.floor(((beat%1+1)%1)*FRAMES+1e-6)%FRAMES,k=blur?.25:1;
    c.save();c.translate(x,y);c.scale(dir*size/CW,size/CW);c.rotate(tilt);
    c.globalAlpha=alpha;
    c.drawImage(blur?this.soft:this.sharp,i*CW*k,0,CW*k,CH*k,-OX,-OY,CW,CH);
    c.restore();
  }
}
