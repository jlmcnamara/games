import {toy,platform} from './physics.js';
export function trackArt(b){
  const {g,ink,cream,pi,path,box,oval,line,poly,start,end,blend,glow,glint,star}=b;
  const brown='#73332b',dark='#502637',teal='#16888f';
  function banister(x,y,w,s,n,ends=true){
    // Turned spindles sit behind the play plane. Newel caps indicate jump targets.
    for(let i=0;i<n;i++){
      start(x+(i+.5)*w/n,y+s*(i+.5)*w/n);
      box(-13,5,27,161,'#deb89b',5,'#b16b46',2);
      box(-11,4,19,162,'#fff4d7',5);
      box(-7,10,6,145,'#ffffff',3);
      for(let j of [33,101]){
        box(-17,j,34,12,'#eccba6',4,'#b37957',1.4);
        box(-16,j,30,7,'#fffbe7',3);
      }
      oval(0,72,17,22,'#f6dfc0','#c68e67',2);
      oval(-4,69,11,18,'#fff9e6');
      end();
    }
    start(x,y);g.transform(1,s,0,1,0,0);
    box(-9,6,w+18,27,'#5d2e2b38',8);
    box(-7,1,w+14,25,brown,9,dark,4);
    box(-7,-2,w+14,20,blend(-2,23,'#ffb55d','#cd692c','#a64120'),7,brown,3.5);
    line(-2,2,w,2,'#ffd787',3.5);
    end();
    if(ends)for(const i of [0,w]){
      start(x+i,y+i*s);
      box(-20,-5,40,153,'#f8dfb4',6,brown,4);box(-14,-3,13,140,'#fff6db',4);
      box(-26,-8,52,25,'#cc5e28',7,brown,4);line(-21,-3,21,-3,'#ffbe65',6);
      oval(0,-25,19,20,blend(-49,40,'#ffb451','#91321d'),brown,4);
      oval(-6,-33,7,5,cream);
      end();
    }
  }
  function tread(x,y,w,h,i){
    start(x,y);
    box(0,0,w+1,h+8,blend(0,h,'#71291c','#bb5525','#da783b'),0);
    line(0,h,w,h,'#f69448',3);
    line(0,6,w,6,'#7e301e',6);
    const a=12+Math.sin(i*3)*6;
    line(a,17,w*.62,17,'#91381f83',2);
    line(w*.53,h-6,w-6,h-6,'#feaf513d',2);
    line(w,4,w,h,brown,4);
    box(-3,-6,w+13,16,blend(-6,16,'#ffbd62','#e28538','#d15d2e'),6,brown,3.4);
    line(1,-3,w+4,-3,'#ffdb8c',3);
    end();
  }
  function stairs(x,y,w,d,n,left,right,bottom,show=false){
    const s=d/w,sw=w/n,sh=d/n,offset=sh*.49;
    banister(x,y-(show?149:134),w,s,n,!show);
    start(x,y);g.transform(1,s,0,1,0,0);
    box(0,offset,w+1,Math.max(40,bottom-y+100),blend(20,390,'#ae4926','#7b3428','#452439'));
    box(0,42,w,11,'#823022');
    box(0,54,w,31,'#cb6432');
    box(0,54,w,6,'#ff9c4b');box(0,82,w,7,'#60252b');
    for(let i=0;i<n;i++){
      const u=(i+.5)*sw;
      if(x+u<left-100||x+u>right+100)continue;
      oval(u,68,5,5,'#73322d');oval(u-1,67,3.8,3.8,'#ffb357');
      if(i%2===0){
        box(u-sw+6,115,sw*2-13,440,'#65233270',14,'#da713e75',4);
        box(u-sw+20,132,sw*2-40,440,'#d56a3836',8);
      }
    }
    end();
    for(let i=n-1;i>=0;i--){
      const u=x+i*sw;
      if(u>right+12||u<left-sw-10)continue;
      tread(u,y+i*sh+offset,sw,sh,i);
    }
  }
  function boards(a,w,h,level){
    box(0,0,w+1,Math.max(90,h),blend(0,395,'#c66830','#8f3527','#4b2234'));
    for(let j=0;j<6;j++){
      const v=42+j*75;
      line(0,v,w,v,'#71312b',4);
      line(0,v+4,w,v+4,'#ffb05352',3);
      for(let i=0;i<w;i+=257){
        const u=i+(j%2)*128+30;
        if(u>w)continue;
        line(u,v,u,v+72,'#69293880',4);
        if(u+119<w){
          line(u+28,v+14,u+100,v+14,'#ffb05330',4);
          oval(u+52,v+44,24,5,null,'#69293850',2);
          oval(u+52,v+44,9,3,'#69293850');
        }
      }
    }
    box(0,9,w,28,'#95391e');box(0,16,w,11,'#db662d');
    box(0,-5,w+1,25,'#f18f41',5,brown,4);
    box(0,-6,w+1,12,'#ffcf78',4);
    line(2,-3,w-1,-3,'#fff3bc',4);
    for(let u=120;u<w;u+=188)line(u,-4,u+5,5,'#b86632',2.5);
    if(level===1&&w>400){
      box(93,-10,w-190,36,'#b53954',7,brown,4);
      box(95,-11,w-191,12,'#fa7280',6);
      for(let u=114;u<w-104;u+=32)poly([u,5,u+8,13,u,21,u-8,13],'#ffc461');
    }
    if(level===3){
      for(let u=0;u<w;u+=75){
        for(let j=0;j<4;j++)box(u,32+75*j,Math.min(74,w-u),74,j%2===Math.floor(u/75)%2?'#71b7ac':'#ffeabe',6,brown,2);
      }
    }
  }
  function loop(q,t){
    start(q.x,q.y-q.r);
    const r=q.r;
    for(let i of [-1,1]){
      poly([i*83,r-106,i*216,r-12,i*290,r,i*54,r],'#c05230',brown,5);
      line(i*105,r-67,i*194,r-13,'#f98f42',10);
    }
    for(const [offset,w,color] of [[19,52,dark],[20,41,'#be432e'],[26,24,'#ed7a33'],[15,11,'#8f3c2c'],[4,11,'#ffb830'],[0,4,'#fff09b']]){
      oval(0,0,r+offset,r+offset,null,color,w);
    }
    for(let i=0;i<32;i++){
      start(0,0,i*pi/16);
      if(i%4===0){
        path('M11 -219 L-4 -211 L11 -203 L3 -203 L-12 -211 L3 -219Z',cream);
      }else{
        oval(0,-211,5,5,brown);oval(-1,-212,3,3,'#f8b561');
      }
      end();
    }
    end();
  }
  function sign(x,y,style){
    start(x,y);
    box(-9,-101,18,103,'#e69a50',5,brown,4);
    box(-46,-123,92,68,teal,14,ink,4);box(-40,-117,80,55,null,11,'#81e5c1',3);
    start(0,-88,style==='jump'?-pi/2:style==='rail'?-.66:0);
    path('M-24 -8 L0 -8 L0 -22 L27 0 L0 22 L0 8 L-24 8Z',cream);
    end();end();
  }
  function flag(x,y,t,finish,on){
    start(x,y,0,finish?1.45:1);
    box(-8,-157,16,162,'#fff7d0',6,brown,4);
    box(-26,-14,52,20,'#ef703e',7,brown,4);
    oval(0,-160,13,13,'#ffbc2c',brown,4);
    start(8,-149,Math.sin(t*6)*.045);
    path('M0 0 Q24 9 48 0 Q69 -7 97 -1 L83 34 L94 66 Q71 58 48 65 Q24 74 0 66Z',on?'#17b9aa':finish?'#ea3b4d':'#5894da',brown,3);
    star(41,34,19,t,false);end();end();
  }
  function spring(x,y,room,t){
    start(x,y);
    if(room===2){
      box(-76,-45,152,54,'#d62f52',23,brown,4);box(-70,-46,140,34,'#ff7c74',16,brown,3);
      line(-46,-34,46,-34,'#ffd29a',4);
    }else{
      path('M-37 0 L30 -10 L-32 -21 L28 -32',null,ink,13);
      path('M-37 0 L30 -10 L-32 -21 L28 -32',null,'#8dddd4',7);
      box(-50,-40,100,19,'#f74440',7,ink,4);line(-43,-37,43,-37,'#ffb87e',4);
    }
    start(0,-63+4*Math.sin(6*t));path('M-20 6 L0 -9 L20 6',null,brown,13);
    path('M-20 6 L0 -9 L20 6',null,cream,7);end();end();
  }
  function obstacle(o,t){
    if(o.out&&t-o.out>.42)return;
    const {x,y}=toy(o,t);
    start(x,y-(o.out?(t-o.out)*340:0),o.out?(t-o.out)*12:0,o.out?Math.max(.001,1-(t-o.out)*2.38):1);
    if(o.kind==='block'){
      g.rotate(Math.sin(2*t)*1.8);
      box(-34,-34,68,68,'#e64450',9,ink,4);box(-26,-26,52,52,'#ffb66b',5,'#ffefb0',4);
      path('M-14 14 L0 -15 L14 14 M-7 3 L7 3',null,'#ce364b',8);
    }else if(o.kind==='basket'){
      for(let i=-1;i<=1;i++)oval(i*26,-25-i%2*10,25,30,i===0?'#ff7372':'#c5a0e9',ink,4);
      path('M-54 -22 L-41 32 L41 32 L54 -22Z','#3cb8c4',ink,4);
      for(let i=-2;i<=2;i++)line(i*16,-11,i*14,17,'#254661',7);
      box(-56,-32,112,17,'#9befdc',6,ink,4);
    }else{
      g.rotate(t*3);
      oval(0,0,35,35,'#fa5765',ink,4);
      path('M-33 -6 Q0 -27 33 -6 L33 6 Q0 -15 -33 6Z',cream);
      oval(-12,-22,9,5,'#fffabe');
    }
    end();
  }
  function course(c,left,right,bottom,t){
    const visible=o=>o.x>left-320&&o.x<right+320;
    for(let j=0;j<c.parts.length;j++){
      const a=c.parts[j];
      if(a.end<left||a.x>right||a.kind==='gap')continue;
      if(a.kind==='stairs'){
        stairs(a.x,a.y,a.end-a.x,a.dy,Math.round((a.end-a.x)/70),left,right,bottom);
      }else{
        const x=j===0?Math.min(left-50,0):a.x;
        start(x,a.y);g.transform(1,a.slope,0,1,0,0);
        boards(a,a.end-x,bottom-a.y+Math.abs(a.dy)+200,c.index);end();
      }
    }
    for(const q of c.loops)if(visible(q))loop(q,t);
    for(const o of c.signs)if(visible(o))sign(o.x,o.y,o.style);
    for(const o of c.flags)if(visible(o))flag(o.x,o.y,t,false,o.got);
    if(c.goal<right+50)flag(c.goal,c.floor(c.goal),t,true);
    for(const o of c.movers)if(visible(o)){
      const {x,y,width}=platform(o,t);
      start(x,y);
      box(-width/2,0,width,31,teal,14,ink,4);
      box(-width/2,-3,width,14,'#62e8cc',6,ink,3);
      for(let i=-2;i<=2;i++)oval(i*36,20,5,5,'#ffe491');
      end();
    }
    for(const o of c.springs)if(visible(o))spring(o.x,o.y,c.index,t);
    for(const o of c.toys)if(visible(o))obstacle(o,t);
    for(const a of c.stars)if(!a.got&&a.x>left-40&&a.x<right+40)star(a.x,a.y+4*Math.sin(t*4+a.x*.01),21,t);
  }
  return {course,stairs};
}
