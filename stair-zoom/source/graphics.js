// Shared ink and paint primitives. Only immutable vector outlines are cached.
export function brushes(g){
  const ink='#302344',cream='#fff6d4',pi=Math.PI;
  const paths=new Map();
  function paint(fill,edge,width,path){
    if(fill){g.fillStyle=fill;path?g.fill(path):g.fill()}
    if(edge){g.strokeStyle=edge;g.lineWidth=width||2;path?g.stroke(path):g.stroke()}
  }
  function path(data,fill,edge,w){
    if(!paths.has(data))paths.set(data,new Path2D(data));
    paint(fill,edge,w,paths.get(data));
  }
  function box(x,y,w,h,f,r=0,s,b){
    if(!r&&!s){g.fillStyle=f;g.fillRect(x,y,w,h);return}
    g.beginPath();g.roundRect(x,y,w,h,r);paint(f,s,b);
  }
  function oval(x,y,w,h,f,s,b,a=0){
    g.beginPath();g.ellipse(x,y,w,h,a,0,2*pi);paint(f,s,b);
  }
  function poly(points,f,s,b){
    g.beginPath();g.moveTo(points[0],points[1]);
    for(let i=2;i<points.length;i+=2)g.lineTo(points[i],points[i+1]);
    if(f)g.closePath();paint(f,s,b);
  }
  function line(x,y,u,v,s,b=2){poly([x,y,u,v],null,s,b)}
  function start(x,y,a=0,k=1,ky=k){g.save();g.translate(x,y);if(a)g.rotate(a);g.scale(k,ky)}
  function end(){g.restore()}
  function blend(y,h,...colors){
    const a=g.createLinearGradient(0,y,0,y+h);
    colors.forEach((c,i)=>a.addColorStop(i/(colors.length-1),c));return a;
  }
  function glow(x,y,r,c){
    const a=g.createRadialGradient(x,y,0,x,y,r);a.addColorStop(0,c);a.addColorStop(1,c.slice(0,7)+'00');
    box(x-r,y-r,r*2,r*2,a);
  }
  function glint(x,y,r,c='#fffde4',a=0){
    start(x,y,a,r);path('M0 -1 Q.12 -.12 .79 0 Q.12 .12 0 1 Q-.12 .12 -.79 0 Q-.12 -.12 0 -1',c);end();
  }
  function star(x,y,r,t=0,face=true){
    if(face)glow(x,y,r*1.8,'#fff68eae');
    start(x,y,Math.sin(t*4+x)*.11,r/24);
    const shape='M-5 -19 Q0 -29 5 -19 L10 -10 L20 -8 Q29 -6 22 2 L15 9 L16 18 Q17 27 8 23 L0 19 L-9 23 Q-18 26 -16 17 L-15 9 L-22 1 Q-29 -6 -20 -8 L-10 -10Z';
    path(shape,'#eb7022','#fffde9',5);
    path(shape,null,'#973e21',2.3);
    start(0,-2,0,.93);path(shape,blend(-21,39,'#fffca9','#ffdf24','#ffac05'));end();
    path('M-20 -4 L-8 -7 L-1 -20 L0 -15 L-6 -4 L-16 -1Z','#fffed9');
    if(face){
      for(let j of [-1,1])oval(j*5,3,1.8,3.7,'#6c341d');
      glint(16,-10,6+3*Math.sin(5*t+x));
    }
    end();
  }
  return {g,ink,cream,pi,box,path,oval,line,poly,start,end,blend,glow,glint,star};
}
