// Scenery uses a slower camera than the track. Warm shadows, no image assets.
export function house(b){
  const {g,ink,cream,pi,path,box,oval,line,poly,start,end,blend,glow,glint,star}=b;
  const trim='#fff1cc',amber='#b65d27',walnut='#663444',cherry='#d26633';
  function windowPane(x,y,curtain='#168f90'){
    start(x,y);
    box(-149,-206,308,412,'#903d2730',27);
    box(-155,-217,310,417,trim,21,'#cb8351',4);
    box(-138,-200,276,372,blend(-200,372,'#47bfe1','#9beaea','#ffffce'),13,'#d09f66',7);
    g.save();g.clip();
    for(let i of [-1,1]){
      start(60*i,65*i-.5*40,0,.94);
      oval(-44,0,75,21,'#fffce1');oval(-65,-17,29,29,'#fffce1');
      oval(-22,-7,37,25,'#fffce1');end();
    }
    oval(87,240,180,144,'#9ed760');oval(-95,234,177,109,'#55b884');
    for(let i=0;i<8;i++)oval(i*45-151,148,40,38+i%3*8,'#57b789');
    poly([-145,-201,-74,-201,95,172,28,172],'#ffffff50');
    poly([-58,-201,-34,-201,135,172,110,172],'#ffffff55');
    g.restore();
    box(-141,-18,282,15,trim);box(-8,-198,16,372,trim);
    line(-5,-193,-5,165,'white',4);line(-128,-15,128,-15,'white',4);
    box(-174,174,348,27,trim,9,'#d48b48',4);box(-168,176,337,9,'#fffceb',4);
    line(-189,-227,189,-227,walnut,13);
    for(const i of [-1,1]){
      start(0,0,0,i,1);
      oval(192,-227,13,13,'#fa9a44',walnut,4);
      for(let j=0;j<4;j++)box(39+j*40,-236,15,36,curtain,8);
      path('M19 -214 L179 -214 Q166 -61 151 7 Q180 63 184 157 Q147 180 109 156 Q109 65 124 9 Q47 -60 19 -214',curtain,'#27616b',3);
      path('M40 -204 Q87 -58 132 -12 Q109 -72 78 -204 M115 -203 L144 -5 L149 -203 M139 26 Q159 98 157 156 L173 151 Q166 78 139 26','#0f465936');
      path('M37 -202 Q50 -141 86 -78 M91 -202 L107 -125 M120 150 L129 55',null,'#ffffff55',7);
      box(117,-1,46,20,'#ffbe42',8,'#ad5a2d',3);line(124,4,156,4,cream,4);
      end();
    }
    end();
  }
  function frame(x,y,i,k=1){
    start(x,y,Math.sin(i*15)*.069,k);
    line(-51,-75,0,-115,amber,3);line(51,-75,0,-115,amber,3);oval(0,-115,6,6,walnut);
    box(-83,-79,184,185,'#8d392431',13);
    box(-92,-92,184,184,'#ab512e',13,'#8c4935',4);
    box(-87,-88,173,170,'#e58b42',9);
    box(-78,-78,156,156,trim,6,'#b55e2c',4);
    box(-63,-63,126,126,['#68cace','#fc9a78','#8ca9db'][i%3],4);
    g.save();g.clip();
    oval(-37,-33,42,12,'#ffffff62');oval(-13,-37,15,15,'#ffffff51');
    if(i%3===2){
      poly([-90,59,-14,-27,20,18,55,-13,87,55,82,80,-90,80],'#377794');
      poly([-37,0,-14,-27,4,-3,-8,-7,-19,2,-23,-6],cream);
      oval(-28,69,106,41,'#69b06b');oval(33,-33,15,15,'#ffda63');
    }else{
      const cat=i%3===1,c=cat?'#fcdd85':'#c3794a';
      for(let j of [-1,1]){
        start(0,0,0,j,1);
        if(cat)poly([12,-10,45,-47,48,9],c);
        else{oval(34,-14,19,21,c);oval(34,-14,11,12,'#ffd595')}
        end();
      }
      oval(0,70,52,40,c);oval(0,16,51,43,c);
      oval(0,28,25,17,'#ffeabc');
      for(let j of [-1,1]){oval(j*20,14,4,6,walnut);oval(j*30,23,8,4,'#f5896b')}
      oval(0,23,7,5,walnut);
      path('M-9 32 Q-2 37 0 30 Q3 37 9 32',null,walnut,2.6);
      box(-43,52,86,14,'#2d9fa3',5);
    }
    g.restore();end();
  }
  function plant(x,y,k=1){
    start(x,y,0,k);
    for(let i=-2;i<=2;i++){
      start(0,-79,i*.52,1,1-Math.abs(i)*.14);
      path('M0 0 Q-68 -74 -5 -170 Q62 -120 0 0',i%2?'#379772':'#5ab06b','#267c62',3);
      path('M0 0 Q-10 -32 -5 -135 M-6 -58 L22 -88',null,'#b2dc67',4);
      end();
    }
    path('M-66 -97 L-48 -9 Q0 7 48 -9 L66 -97Z','#e15f3f','#a74b33',4);
    box(-70,-109,140,29,'#ff9950',10,'#ac5436',4);
    box(-57,-72,114,10,'#bf5039',4);
    for(let i=-1;i<=1;i++)glint(i*30,-38,14,cream);
    end();
  }
  function door(x,y,open,color='#8ccfc0'){
    start(x,y);
    box(-151,-485,318,490,'#863d342c',13);
    box(-155,-496,310,510,trim,13,'#c18458',4);
    box(-166,-504,332,28,'#fffadc',7,'#ce955e',4);
    box(-130,-474,260,484,'#955132',4);
    if(open){
      box(-126,-465,252,465,blend(-465,465,'#458c99','#a4dac1','#ffcc85'));
      box(-126,-80,252,80,'#f4bb72');
      box(-126,-90,252,15,cream);
      frame(24,-300,2,.6);plant(68,-76,.46);
      poly([-126,-466,-51,-408,-51,-29,-126,0],'#935438');
      line(-73,-384,-73,-48,'#b9713c',13);
      oval(-62,-216,9,13,'#ffb32c');
    }else{
      box(-120,-464,240,464,color,5);
      for(let i of [-1,1])for(let j=0;j<2;j++){
        const a=i*52-40,d=-440+j*227;
        box(a,d,80,187,'#41284525',6,'#fffbdd76',5);
        box(a+11,d+12,58,162,color,4);
      }
      oval(90,-204,18,22,walnut);oval(88,-210,15,15,'#fcad29');oval(82,-217,6,6,cream);
    }
    end();
  }
  function wall(w,h,x,y,floor,room,t,demo=false){
    const colors=[
      ['#ed9f39','#ffda68','#f9b445'],['#78aacb','#b5e8e4','#78c4cc'],
      ['#cf6851','#ffa57c','#f49061'],['#379e98','#9bdfbe','#5fc4ad']
    ][room];
    const fx=-x*.32,fy=-y*.17;
    box(0,0,w,h,blend(0,h,...colors));
    const spacing=83;
    for(let u=fx%spacing-spacing;u<w+spacing;u+=spacing){
      box(u-4,0,8,h,'#fffcdb16');
      for(let v=fy%spacing;v<h+spacing;v+=spacing){
        if(room===3){line(u,v,u+spacing,v,'#fff5d964',5);continue}
        poly([u,v-12,u+8,v,u,v+12,u-8,v],'#fff7ca45');
        oval(u+41,v+42,4,4,'#80442819');
      }
    }
    if(!demo){
      // Paneled skirting descends with the stairwell.
      const base=floor(w*.5)-y;
      const sy=(floor(w)-floor(0))/w;
      start(0,base-136-sy*w*.5);
      g.transform(1,sy,0,1,0,0);
      box(0,0,w,h+440,'#eed2ab');
      for(let u=fx%115-115;u<w;u+=115){
        box(u+5,5,103,190,'#fff2cf',7);
        box(u+14,20,85,126,'#dbc098',4);
        box(u+18,26,81,126,'#fbe6c3',4);
      }
      box(0,-8,w,13,'#cd8851');box(0,-14,w,13,trim);box(0,-14,w,5,'white');
      end();
    }
  }
  function rays(w,h,ox,oy,t){
    for(let i=-1;i<3;i++){
      const x=i*960+ox%960;
      poly([x,0,x+215,0,x+215-h*.54,h,x-h*.54,h],'#fffce022');
      poly([x+233,0,x+267,0,x+267-h*.54,h,x+233-h*.54,h],'#fffce02a');
    }
    for(let i=0;i<34;i++){
      const x=((i*327.31+ox*.26+14*Math.sin(i+t))%w+w)%w,y=((i*251.4+oy*.26-9*t)%h+h)%h;
      oval(x,y,2+i%2,2+i%2,'#fffcdc86');
    }
  }
  function shelf(x,y,i){
    start(x,y);
    box(-191,-424,397,435,'#76233439',12);
    box(-182,-431,364,443,'#834038',7,'#742f2f',5);
    box(-164,-407,328,387,'#602d32',6);
    for(let j=0;j<3;j++){
      const v=-39-126*j;
      for(let n=0;n<9;n++){
        let h=60+Math.abs(Math.sin(i+n*331+j))*48;
        if(n>6&&j===2)break;
        const u=-152+n*33;
        start(u,v,n===8?.16:0);
        box(0,-h,31,h,['#26a49e','#ee6857','#efb934','#f7e0a6','#63b7c4','#8a6ca1'][(i+n+j+60)%6],4);
        box(4,9-h,23,6,'#fff8c371',3);box(4,-16,23,6,'#391e424a',3);end();
      }
      box(-170,v,340,15,'#cb713b',4);box(-170,v,340,5,'#ffa953');
    }
    box(-196,-438,392,31,'#bc6236',9,walnut,4);box(-191,-435,382,9,'#f49c55',6);
    box(-196,-31,392,31,'#bc6236',9,walnut,4);
    plant(58,-439,.64);end();
  }
  function couch(x,y){
    start(x,y);
    for(let u of [-185,165])box(u,-55,33,62,walnut,10);
    box(-221,-223,442,178,'#388e95',48,'#7d3b37',6);
    for(let u of [-205,4]){
      box(u,-209,202,144,'#66c3b7',33,'#388e95',5);
      box(u+10,-198,182,126,null,28,'#8bd5bd',3);
      oval(u+101,-148,10,9,'#41a09e');
    }
    box(-237,-88,474,75,'#2f8188',22,walnut,4);
    box(-221,-101,442,57,'#66c3b7',25,'#27697b',5);
    for(const j of [-1,1]){
      start(j*132,-156,j*.3);
      box(-58,-60,116,118,j>0?'#fbc356':'#ff8774',21,walnut,4);
      glint(0,0,36,cream);end();
      box(j*213-40,-137,80,120,'#54b2ae',33,'#27697b',4);
      oval(j*213,-100,30,25,'#7cd5bc');
    }
    end();
  }
  function toys(x,y){
    start(x,y);
    for(let i=0;i<3;i++){
      start(i*60,-35-i*2,i===2?.22:0);
      box(-32,-32,64,64,['#ec7959','#f6b738','#228d99'][i],7,walnut,3);
      box(-23,-23,46,46,null,4,cream,3);glint(0,0,18,cream);
      end();
    }
    start(-131,-55,-.12);
    box(-95,-10,191,32,'#de5a4b',11,walnut,4);
    box(-47,-49,94,42,'#ffa531',11,walnut,4);
    for(const j of [-1,1]){
      oval(j*55,27,21,21,ink);oval(j*55,27,11,11,'#8db1be');
    }
    end();end();
  }
  function bunting(x,y,t){
    start(x,y);
    let a=-267,d=0;
    for(let i=0;i<8;i++){
      const u=a+67,v=Math.sin((i+1)*pi/8)*65;
      line(a,d,u,v,'#74627a',3);
      poly([a+4,d+2,u-4,v+2,(u+a)/2+5*Math.sin(t*3+i),(v+d)/2+68],
        ['#f26462','#fff1ad','#278c9f','#f5b439'][i%4]);
      a=u;d=v;
    }
    end();
  }
  function counter(x,y,i){
    start(x,y);
    box(-242,-226,484,243,'#349492',9,'#26656d',5);
    for(let j of [-1,1]){
      const v=j*119;
      box(v-111,-203,222,193,'#71caba',10,'#246574',4);
      box(v-91,-185,182,155,null,8,'#a8e0bb',6);
      box(v-44,-160,88,18,'#155271',9);box(v-42,-164,84,14,'#ffbd62',7);
    }
    box(-256,-252,512,45,'#df8a54',12,walnut,4);
    box(-253,-254,506,23,'#ffedbd',9,'#ac6545',3);
    start(-118,-255);
    box(-61,-139,122,139,'#c9f0da',23,'#395d67',4);
    for(let j=0;j<6;j++){
      start(-25+j%2*47,-33-Math.floor(j/2)*37,j);
      oval(0,0,25,24,'#ffa84a','#8a4d33',3);
      for(let k=0;k<3;k++)oval(10*Math.cos(k*2),10*Math.sin(k*2),4,4,walnut);
      end();
    }
    box(29,-117,12,87,'#ffffff89',5);box(-62,-154,124,25,'#ec5c49',6,walnut,4);
    oval(0,-164,16,11,'#e94c42',walnut,3);end();
    if(i%2===0)plant(112,-254,.65);
    else{
      for(let n=0;n<6;n++){
        start(56+n*21,-295-(n%2)*24,n);
        oval(0,0,33,32,n%2?'#e73f39':'#ffb332','#9b412a',3);
        oval(1,-30,16,8,'#599343');oval(9,-12,7,10,cream);end();
      }
      path('M14 -321 L205 -321 Q194 -253 110 -253 Q30 -253 14 -321','#ffefe0',walnut,4);
      box(14,-320,191,12,'#419db0',5);
    }
    end();
  }
  function roomArt(w,h,left,top,c,t,poster){
    wall(w,h,left,top,u=>c.floor(left+u),c.index,t);
    if(poster){
      rays(w,h,-left*.56,-top,t);
      return;
    }
    const step=570;
    for(let i=Math.floor((left*.72-295)/step);i*step<left*.72+w+270;i++){
      const x=i*step-left*.72+160,idx=(i+1800)%6;
      const y=c.floor(left+x)-top;
      if(y< -50||y>h+900)continue;
      if(c.index===0){
        if(idx===0||idx===3)door(x,y,idx===3);
        if(idx===1||idx===4)windowPane(x,y-335);
        if(idx===2||idx===5){frame(x-75,y-409,i+90);frame(x+137,y-307,i+92,.72)}
        if(idx===1||idx===5)plant(x-181,y+8,.84);
      }else if(c.index===1){
        bunting(x,y-620,t);
        if(idx%2===0)door(x,y,false,['#ff9978',0,'#b88dd9',0,'#4db7ab'][idx]);
        else{frame(x,y-326,i+72,1.21);toys(x-33,y)}
      }else if(c.index===2){
        if(idx%3===0)shelf(x,y,i);
        else if(idx%3===1){couch(x,y);frame(x,y-431,i+92)}
        else{windowPane(x,y-337,'#ae5062');plant(x-104,y,.81)}
      }else{
        if(idx%2===0){counter(x,y,i);frame(x,y-621,2,.76)}
        else{windowPane(x,y-326,'#e96b53');plant(x+162,y,.75)}
      }
    }
    rays(w,h,-left*.56,-top,t);
  }
  return {roomArt,wall,rays,frame,windowPane,door,plant};
}
