// Freeze the busiest visible stretch when the visitor opens the shot.
// This is view-local data only. There are no worker, route or cargo
// references to keep in a save, and no simulation state is modified.
function deepParade(rooms,ants){
  const trails=new Map();
  for(const r of rooms)if(r.type==='patch'&&r.known&&r.open){
    trails.set(r.id,{r,stream:[]});
  }
  for(const a of ants){
    if(a.retiredAt!=null||!(a.moving||a.cargo)||a.y> -25)continue;
    const road=trails.get(a.edge);
    if(road)road.stream.push(a);
  }
  let best=null,score=-1;
  for(const {r,stream} of trails.values()){
    // Leave end stands out of the center of the frame: their trunks
    // and leaf crowns obstruct a high view down the last few metres.
    const inset=Math.min(137,r.length*.32);
    const n=Math.max(1,Math.round((r.length-2*inset)/22));
    for(let i=0;i<=n;i++){
      const at=inset+(r.length-2*inset)*i/n;
      let count=0;
      for(const a of stream){
        const d=Math.abs(a.distance-at);
        if(d<114)count+=(a.cargo==='leaf'?3:a.cargo?2:1)*Math.min(1,(114-d)/41);
      }
      if(count>score){best={trail:r.id,at};score=count}
    }
  }
  return best;
}
