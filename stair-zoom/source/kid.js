// The same face, plush and sneakers are articulated for running, gliding and tucking.
export function character(b){
  const {g,ink,cream,pi,box,path,oval,line,poly,start,end,blend,glow,glint}=b;
  const skin='#ffbf87',gold='#ffce35',sleeve='#28253b',shirt='#e8eff4';
  function head(x,y,a,t,hurt){
    start(x,y,a);
    oval(-4,-5,33,30,'#e27c15',ink,3.4);
    path('M-20 -16 Q-6 -32 22 -18 Q32 -14 31 1 Q40 12 29 22 Q23 29 7 29 Q-17 29 -22 13Z',skin,ink,3.2);
    path('M-15 5 Q-6 28 21 25 Q-4 33 -17 15Z','#ef8460');
    oval(-19,8,8,8,skin,ink,2.5);
    path('M-22 9 Q-19 3 -16 9',null,'#c65a48',1.8);
    oval(1,14,5.5,3,'#ff8669');
    oval(30,12,3,2.3,'#ff9067');
    const blink=t%3.74>3.61;
    for(const dx of [7,25]){
      start(dx,4);
      if(blink||hurt)path('M-4 1 Q0 -5 4 1',null,ink,2.4);
      else{
        oval(0,0,dx>10?4.6:5.7,7.7,'#fffdf5');
        oval(1.2,.6,dx>10?3.9:4.7,7,ink);
        oval(2,-2.4,1.5,2,'white');
      }
      end();
    }
    path('M2 -6 Q4 -10 10 -8 M21 -8 Q24 -11 27 -8',null,'#70392f',2.1);
    if(hurt)oval(17,17,3,3,ink);
    else{
      path('M9 14 Q16 17 24 13 Q22 25 15 22 Q11 21 9 14Z','#752741',ink,1.8);
      path('M13 20 Q16 17 21 19 Q17 24 13 20','#ff6b73');
      path('M11 15 Q16 17 22 14 L21 16 Q16 19 12 17','#fff');
    }
    // A windswept fringe and three tufts keep the head legible upside down.
    const hair='M-19 2 Q-29 -1 -32 8 Q-44 5 -38 -7 Q-52 -15 -39 -24 Q-41 -36 -25 -34 Q-30 -45 -14 -41 Q-7 -53 5 -42 Q21 -50 23 -37 Q41 -36 34 -22 Q43 -11 32 -6 Q27 -3 21 -13 Q17 -5 10 -7 Q6 -8 5 -15 Q-3 -3 -12 -6 Q-11 1 -16 5Z';
    path(hair,blend(-44,48,'#fff497','#ffda40','#f38417'),ink,3.5);
    path('M-38 -16 Q-35 -26 -26 -22 Q-25 -36 -11 -31 Q-6 -39 3 -34 Q13 -43 22 -34 Q9 -37 6 -28 Q-9 -33 -12 -23 Q-27 -28 -29 -16 Q-30 -10 -38 -16','#fff8b3');
    path('M-36 -2 Q-28 -14 -22 -8 Q-24 -19 -12 -19 Q-7 -12 4 -21 Q12 -11 18 -20 Q27 -12 32 -14 Q30 -7 22 -16 Q15 -6 6 -17 Q-3 -5 -15 -10 L-16 -2 Q-24 -8 -36 -2','#ffca26');
    oval(23,-26,5,2.8,cream);oval(-21,-21,3,2,'white');
    end();
  }
  function buddy(x,y,k,a){
    start(x,y,a,k);
    const plush='#bc6d39';
    oval(0,10,10,11,plush,ink,2.5);
    for(let i of [-1,1]){
      oval(i*10,-8,5.3,5.5,plush,ink,2.5);
      oval(i*10,-8,2.8,2.8,'#ffd298');
    }
    oval(0,0,12.5,11,'#d88a4a',ink,2);
    for(let i of [-1,1])oval(i*5,-1,1.6,2,ink);
    oval(0,4,6.5,4.5,'#fff2c9');oval(0,2,2.6,1.7,ink);
    path('M-3 11 L-8 9 L-8 15 L0 13 L7 16 L8 10 L2 11Z','#2cddd4',ink,1.4);
    end();
  }
  function shoe(x,y,a,k=1){
    start(x,y,a,k);
    path('M-11 -7 L2 -8 L5 -4 Q17 -5 17 6 Q15 12 -12 9Z','#f34939',ink,3);
    path('M-11 4 Q6 7 16 2 L16 7 Q10 11 -11 8Z',cream,ink,1.5);
    line(-2,-4,-4,0,cream,2);line(2,-3,0,1,cream,2);
    end();
  }
  function draw(p,t,hurt,charging,show=false){
    const roll=p.roll,slide=p.rail,phase=Math.sin(p.stride),moving=Math.min(1,Math.abs(p.vx)/155);
    const bob=p.ground?moving*(Math.cos(p.stride*2)*3-2)+Math.sin(t*4)*1.3:0;
    if(roll){
      const turn=Math.min(1,Math.max(0,((t%2.5)-1.42)/.79));
      const angle=-.17+Math.sin(t*4)*.24+turn*turn*(3-2*turn)*pi*2;
      start(0,-42,show?angle:p.spin);
      oval(0,0,44,44,'#ffb629',ink,3);
      path('M-43 -3 Q-31 -26 -7 -12 Q23 -12 39 14 Q24 51 -13 42 Q-43 34 -43 -3Z','#22253b',ink,3);
      path('M-36 -12 Q-46 20 -11 34 Q10 43 28 28 L18 6Z',shirt,ink,3.2);
      start(1,-8,.07,.91);head(0,0,-.04,t,hurt);end();
      path('M-32 8 Q-23 19 -1 18 L6 29 Q-9 39 -26 28 Q-37 23 -32 8',sleeve,ink,2.4);
      shoe(24,27,-.52,.88);
      buddy(-2,21,.89,.16);oval(-12,28,6,5,skin,ink,2);
      end();
      start(0,-42,t*10);
      for(let i=0;i<3;i++){
        g.rotate(2*pi/3);
        path('M-45 0 Q-47 -33 -12 -46 Q-42 -29 -45 0','#fff8ae');
        path('M-49 5 Q-53 -27 -29 -40',null,i===2?'#ffbe36':'#fffce0',2.5);
      }
      end();
      if(charging)for(let i=0;i<6;i++)glint(64*Math.cos(i+t*7),-42+60*Math.sin(i+t*7),8*charging);
      return;
    }
    start(0,bob-(slide?0:1),slide?.21:0);
    if(slide){
      line(-10,-27,-19,-10,ink,16);line(6,-25,24,-14,ink,16);
      shoe(-20,-10,.08);shoe(25,-12,-.34);
    }else{
      for(const i of [-1,1]){
        const stride=p.ground?phase*moving:1;
        const u=i*(9+stride*16),v=p.ground?-10-Math.max(0,-i*Math.cos(p.stride))*moving*12:-16+i*5;
        line(i*7,-31,u,v,ink,15);line(i*7,-30,u,v,'#22677f',9);
        shoe(u,v,i*stride*-.39);
      }
    }
    start(0,-34,slide?-.45:moving*.17);
    line(-10,-20,-31,-5+phase*7,ink,15);oval(-31,-4+phase*7,7,7,skin,ink,2.5);
    path('M-9 -30 Q-22 -23 -20 1 Q-3 8 15 0 Q17 -20 9 -30Z',shirt,ink,3);
    path('M-18 -14 Q-9 0 13 -6 L13 0 Q-3 5 -18 0Z','#b5cbd8');
    head(0,-49,slide?.16:-.11,t,hurt);
    buddy(19,-13,1,.19);
    line(-6,-15,7,-5,ink,15);line(-6,-15,7,-5,sleeve,10);
    oval(10,-5,7,6,skin,ink,2);
    end();end();
  }
  return draw;
}
