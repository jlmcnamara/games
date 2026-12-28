// Row-major order is shared by the help screen, both touch pads and the AI.
// A successful technique owns both actors until release. A miss has normal recovery.
export const techniques={
  hair:   {label:'Hair pull',      effect:'Pull down',     start:.16, reach:186, damage:12,force:205,stun:.43, duration:.70, contact:.41,grab:true},
  noogie: {label:'Noogie',         effect:'Ruffle hair',   start:.14, reach:176, damage:10,force:246,stun:.38, duration:.81, contact:.56,grab:true},
  flick:  {label:'Forehead flick', effect:'Interrupt',     start:.044,reach:215, damage:4, force:139,stun:.37, duration:.29, contact:.13},
  burn:   {label:'Indian burn',    effect:'Twist arm',     start:.13, reach:190, damage:11,force:193,stun:.45, duration:.74, contact:.49,grab:true},
  wedgie: {label:'Wedgie',         effect:'Lift by belt',  start:.131,reach:180, damage:14,force:329,stun:.50, duration:.82, contact:.45,grab:true},
  wet:    {label:'Wet willy',      effect:'Stun',          start:.155,reach:194, damage:5, force:54, stun:.69, duration:.92, contact:.65,grab:true},
  dead:   {label:'Dead arm',       effect:'Stop light',    start:.131,reach:222, damage:8, force:216,stun:.30, duration:.43, contact:.22},
  horse:  {label:'Charley horse',  effect:'Slow movement', start:.145,reach:206, damage:8, force:186,stun:.28, duration:.49, contact:.25},
  belly:  {label:'Pink belly',     effect:'Push back',     start:.12, reach:215, damage:9, force:851,stun:.37, duration:.44, contact:.22}
};
export const grid=Object.keys(techniques);
export const gridChoice=(x,y)=>grid[4+x+3*y];
