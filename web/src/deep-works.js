// Read the four construction records. A stop keeps its identity across
// ticks, so Next can advance the actual world without guessing a duration.
function deepWorksGuide(world){
  const {works,rooms}=world,events=new Map();
  const end=works.sites.at(-1).room;
  function stop(kind,t,room,text,detail,ant=0){
    const key=kind+'-'+room+'-'+t;
    if(!events.has(key))events.set(key,{kind,t,room,text,detail,ant,to:ant?-1:room,branch:'leaf'});
    return events.get(key);
  }
  function current(){
    const i=works.sites.findIndex(s=>s.room===works.stage);
    if(i<0){
      const leaf=works.leaf;
      if(!leaf)return stop('open',rooms[end].openedAt,end,'Garden '+end+' opened','Waiting for a cutting');
      if(!leaf.deliveredAt)return stop('load',leaf.pickupAt,end,'Cutting #'+leaf.cargoId,'Gardener #'+leaf.ant,leaf.ant);
      return stop('end',leaf.deliveredAt,end,'Cutting #'+leaf.cargoId,'Delivered by #'+leaf.ant);
    }
    const {room,first,arrival,pickup}=works.sites[i];
    if(pickup?.deliveredAt)return stop('vault',pickup.deliveredAt,pickup.to,'Soil #'+pickup.cargoId,'At vault '+pickup.to);
    if(pickup)return stop('soil',pickup.pickupAt,room,'Soil #'+pickup.cargoId,'To vault '+pickup.to,pickup.ant);
    if(arrival)return stop('bite',arrival.t,room,'Digger #'+arrival.ant,'At the work face',arrival.ant);
    if(i){
      const prev=works.sites[i-1];
      return stop('open',rooms[prev.room].openedAt,prev.room,'Gallery '+prev.room+' opened','Next site '+room);
    }
    if(first)return stop('crew',first.bookedAt,room,'Digger #'+first.ant,'Heading to gallery '+room,first.ant);
    return stop('plan',0,rooms[room].parent,'Garden '+end+' · Level 12','Excavate three galleries');
  }
  function status(){
    const r=rooms[works.stage];
    if(r)return r.work+' / '+r.need+' loads · '+r.crew+' assigned';
    const {stock,deliveries}=rooms[end];
    return stock+(stock===1?' portion':' portions')+' · '+deliveries+(deliveries===1?' delivery':' deliveries');
  }
  return {current,status};
}
