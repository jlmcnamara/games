// Distances in world pixels. A room is a sequence of runs, not a tile map.
// Stairs and ramps have continuous contact surfaces. Objects use local offsets.
export const rooms = [
  {name:'The Big Staircase', course:[
    ['run',850], ['stairs',1780,920], ['run',1680,'loop'],
    ['hill',900,-270], ['run',1050,'lift'], ['stairs',1240,625],
    ['run',1380,'bounce'], ['hill',1100,-350], ['run',1400,'block'],
    ['run',1320,'bridge'], ['stairs',1950,1030], ['run',1820,'loop'],
    ['run',1350,'basket'], ['hill',1040,-345], ['run',1520,'vault'],
    ['stairs',1100,535], ['run',1300,'ball'], ['run',1500,'lift'],
    ['hill',900,-255], ['run',1300,'bridge'], ['stairs',2150,1060],
    ['run',1600,'loop'], ['run',1420,'finish']
  ]},
  {name:'Upstairs Hall',course:[
    ['run',940],['stairs',1410,700],['run',1430,'lift'],['hill',900,-320],
    ['run',1210,'block'],['run',1520,'bridge'],['run',1230,'basket'],
    ['stairs',2020,1050],['run',1600,'loop'],['hill',1160,-440],
    ['run',1300,'leap'],['run',1330,'bounce'],['run',1440,'ball'],
    ['stairs',1280,650],['run',1340,'vault'],['hill',790,-320],
    ['run',1460,'shelf'],['run',1270,'block'],['run',1350,'leap'],
    ['hill',880,272],['stairs',1800,955],['run',1750,'loop'],
    ['run',1560,'basket'],['run',1610,'finish']
  ]},
  {name:'Living Room',course:[
    ['run',850],['stairs',1820,920],['run',1440,'bounce'],['run',1500,'shelf'],
    ['hill',1130,-385],['run',1270,'basket'],['run',1260,'leap'],
    ['run',1460,'bounce'],['stairs',1630,790],['run',1720,'loop'],
    ['run',1550,'vault'],['hill',1250,-425],['run',1190,'ball'],
    ['run',1460,'shelf'],['run',1360,'bridge'],['stairs',1300,635],
    ['run',1300,'block'],['hill',930,-390],['run',1260,'leap'],
    ['run',1440,'bounce'],['hill',1070,336],['stairs',1510,860],
    ['run',1840,'loop'],['run',1450,'vault'],['run',1550,'finish']
  ]},
  {name:'Kitchen',course:[
    ['run',900],['stairs',2150,1090],['run',1650,'loop'],['run',1610,'loop'],
    ['hill',1180,-493],['run',1450,'shelf'],['run',1250,'ball'],
    ['run',1350,'leap'],['hill',1050,320],['run',1550,'bridge'],
    ['run',1170,'block'],['stairs',1590,840],['run',1500,'vault'],
    ['hill',920,-390],['run',1200,'basket'],['run',1260,'leap'],
    ['run',1280,'lift'],['run',1370,'bounce'],['stairs',1820,930],
    ['run',1730,'loop'],['hill',1100,-460],['run',1340,'leap'],
    ['run',1250,'ball'],['run',1440,'vault'],['stairs',2070,1090],
    ['run',1660,'loop'],['run',1590,'finish']
  ]}
];

export function track(index){
  const room=rooms[index], parts=[], stars=[], rails=[], springs=[], toys=[], loops=[], flags=[], movers=[], signs=[];
  let x=0,y=0;
  const star=(u,h=46)=>stars.push({x:u,y:y-h});
  const line=(a,b,n,h=46,arc=0)=>{
    for(let i=0;i<n;i++)star(x+a+(b-a)*i/(n-1),h+arc*Math.sin(Math.PI*i/(n-1)));
  };
  const add=(kind,width,rise=0)=>{
    parts.push({kind,x,y,end:x+width,dy:rise,slope:rise/width});
    x+=width;y+=rise;
  };
  const save=offset=>flags.push({x:x+offset,y});
  for(const [kind,w,arg] of room.course){
    if(kind==='stairs'){
      const s=arg/w;
      rails.push({x:x+10,end:x+w-20,y:y-134,slope:s});
      const n=Math.floor(w/190);
      for(let i=0;i<n;i++){
        const dx=(i+.55)*w/n;
        star(x+dx,45-dx*s);
        star(x+dx,189-dx*s);
      }
      signs.push({x:x-145,y,style:'rail'});
      add(kind,w,arg);continue;
    }
    if(kind==='hill'){
      for(let i=1;i<=5;i++)star(x+w*i/6,46-arg*i/6);
      add(kind,w,arg);continue;
    }
    switch(arg){
      case 'loop': {
        const r=186, cx=x+w*.5;
        loops.push({x:cx,y,r});
        for(let i=1;i<12;i++){
          const a=i*Math.PI/6;
          star(cx+(r-36)*Math.sin(a),r-(r-36)*Math.cos(a));
        }
        line(110,w*.5-300,4);line(w*.5+300,w-110,4);
        break;
      }
      case 'shelf':
        for(let i=0;i<3;i++){
          const mid=x+300+i*410;
          movers.push({x:mid,y:y-110-i*73,dx:i===1?0:46,dy:i===1?58:0,width:245});
          for(const offset of [-74,0,74])star(mid+offset,164+i*73);
        }
        line(110,w-110,6);break;
      case 'lift':
        movers.push({x:x+w*.5,y:y-116,dx:126,dy:40,width:315});
        line(110,w-110,7,50,190);line(w*.5-85,w*.5+85,3);
        break;
      case 'basket': case 'ball': case 'block':
        toys.push({kind:arg,x:x+w*.52,y});
        line(145,w-145,9,44,167);break;
      case 'bounce':
        springs.push({x:x+215,y});
        line(305,w-175,9,133,231);break;
      case 'vault': case 'bridge': case 'leap': {
        const gap=arg==='leap'?205:arg==='vault'?350:276;
        save(85);
        if(arg!=='leap')springs.push({x:x+510,y});
        else signs.push({x:x+395,y,style:'jump'});
        line(195,360,3);
        if(arg==='bridge')movers.push({x:x+660+gap/2,y:y-12,dx:75,dy:35,width:216});
        line(610,Math.min(w-90,1290),7,arg==='leap'?64:143,arg==='leap'?104:212);
        add('run',660);add('gap',gap);
        if(arg==='leap')parts.at(-1).retrySpring={x:x-gap-150,y};
        add('run',w-660-gap);continue;
      }
      case 'finish':line(120,w-470,8);break;
      default:
        if(!x)signs.push({x:90,y,style:'go'});
        line(!x?330:140,w-95,Math.ceil(w/200));
    }
    add('run',w);
  }
  function part(u){
    let a=0,b=parts.length-1;
    while(a<b){const m=(a+b)>>1;if(parts[m].end<=u)a=m+1;else b=m}
    return parts[a];
  }
  function floor(u){const p=part(u);return p.y+Math.max(0,u-p.x)*p.slope}
  return {index,name:room.name,parts,stars,rails,springs,toys,loops,flags,movers,signs,part,floor,end:x,goal:x-335};
}
