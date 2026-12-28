// The nine close moves. The Moves panel performs any of them by name, in this order, three to a row.
// The Grab button picks one by itself, see `closeOrder`. The AI picks freely.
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
// The other six moves in the panel. `move` is the name in combat.js.
export const extras={
  light:  {label:'Punch', move:'jab'},
  heavy:  {label:'Kick',  move:'kick'},
  sweep:  {label:'Sweep', move:'sweep'},
  grab:   {label:'Throw', move:'grab'},
  dodge:  {label:'Dodge', move:'dodge'},
  special:{label:'Charge',move:'skill'}
};
export const choices={...techniques,...extras};
// Grab works through this list, so every close move turns up without anyone choosing from a menu.
export const closeOrder=['wedgie','wet','noogie','belly','hair','dead','burn','horse','flick'];

// Weapons rise out of the mud on their own and are picked up by touch. Strike then uses them.
//  uses             blows or throws before it is spent
//  start to stun    as in `moves` in combat.js. A star has its own flight, so it has no reach.
//  contact,duration the replay's clock, as for the close moves
//  spread           half the distance between the men in a replay
export const weapons={
  beef:{label:'Wagyu Clobber',title:'Wagyu Beef Roundhouse',tip:'Two heavy swings with a long reach.',item:'Wagyu Beef',use:'Clobber',uses:2,
    start:.20,active:.15,recovery:.26,reach:322,damage:20,force:1080,stun:.62,contact:.34,duration:.80,spread:131},
  star:{label:'Karaage Star',title:'Karaage Throwing Stars',tip:'Six to throw from any distance.',item:'Karaage Stars',use:'Throw',uses:6,
    start:.09,active:.05,recovery:.12,reach:0,damage:6,force:130,stun:.30,contact:.50,duration:.84,spread:165}
};
export const weaponOrder=Object.keys(weapons);
// Everything that can earn a replay, by name.
export const named={...techniques,...weapons};
