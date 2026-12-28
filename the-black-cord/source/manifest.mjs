// Per pose: sheet, [left,top,width,height], planted X from left, height in stage units.
// Each atlas can use different cells and registration points. See ASSETS.md.
export const files={
  arena:'background.jpg', faces:'portraits-v2.jpg', lick:'wet-willy-sheet.jpg',
  green:'kuroda-sheet-v2.jpg', charcoal:'takeda-sheet-v2.jpg',
  oldGreen:'kuroda-sheet.jpg', oldCharcoal:'takeda-sheet.jpg'
};
export const poses=[
  {
    idle:['green',[80,4,256,348],124,300],
    punch:['green',[441,4,321,348],130,300],
    kick:['green',[858,4,314,350],84,308],
    guard:['green',[62,354,271,342],129,292],
    cross:['green',[432,356,293,341],113,295],
    kneel:['green',[849,427,222,264],114,224],
    hurt:['oldGreen',[478,334,274,368],124,309],
    lick:['lick',[348,1,162,356],79,307,true]
  },{
    idle:['charcoal',[51,0,266,354],130,301],
    punch:['charcoal',[443,0,307,355],124,301],
    kick:['charcoal',[881,0,335,360],91,309],
    guard:['oldCharcoal',[45,345,235,355],105,296],
    jab:['charcoal',[45,360,275,342],126,293],
    cross:['charcoal',[448,361,302,341],123,297],
    kneel:['charcoal',[880,392,251,300],124,233],
    hurt:['oldCharcoal',[462,342,244,361],137,310],
    lick:['lick',[345,358,165,352],81,306,true]
  }
];
// Local anchors for the articulated punching arm, relative to its punch cell.
export const arms=[
  {shoulder:[186,74],elbow:[249,70],wrist:[279,68],fist:[302,68]},
  {shoulder:[165,72],elbow:[229,68],wrist:[253,65],fist:[284,62]}
];

// Optional pre-rendered two-fighter clips, by attacker and technique.
// Each frame name refers to a pose in that attacker's atlas. See ASSETS.md.
export const pairedClips=[{},{}];
