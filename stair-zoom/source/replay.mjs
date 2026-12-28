// One remote path. Up is pressed as the kid passes each sign, before the edge.
// No position edits, item grants or collision exceptions.
export function pilot(){
  let clearAt=0;
  const seen=new Set();
  return run=>{
    for(const sign of run.course.signs){
      if(sign.style==='go'||seen.has(sign))continue;
      const trigger=sign.x+(sign.style==='rail'?-6:166);
      if(run.hero.x>=trigger){
        seen.add(sign);clearAt=run.ticks+67;
      }
    }
    return {right:run.ticks>=clearAt,jump:run.ticks<clearAt};
  };
}
