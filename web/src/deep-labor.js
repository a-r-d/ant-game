// One row per current assignment, never per inherited role. Motion is a
// last-tick observation: an ant can just have arrived and become available.
function deepLabor(world){
  const groups=[
    ['harvest','Harvesting'],['transport','Bringing leaves home'],
    ['garden','Growing food'],['nurse','Feeding brood'],['brood','Egg couriers'],
    ['water','Collecting rain'],['clean','Removing waste'],['build','Site work'],
    ['scout','Scouting'],['dine','Finding a meal'],['standby','Waiting at queen'],
    ['rest','Off task']
  ].map(([id,label])=>({id,label,count:0,moving:0,loaded:0,tired:0,ant:0}));
  const rows=Object.fromEntries(groups.map(r=>[r.id,r]));
  const {ants,rooms,time}=world;
  function row(a){
    // A completed delivery can leave the old job label behind. The final
    // few steps out of the cradle or off the bed still count as work.
    if(!a.src&&!a.route&&!a.local&&!a.cargo)return rows.rest;
    switch(a.job){
      case 'forager':return a.cargo?rows.transport:rows.harvest;
      case 'gardener':case 'tender':case 'planter':return rows.garden;
      case 'nurse':return rows.nurse;
      case 'returning':return a.shuttle?.returnedAt!=null&&!a.route?rows.standby:rows.brood;
      case 'courier':return rows.brood;
      case 'collector':return rows.water;
      case 'cleaner':return rows.clean;
      case 'digger':case 'carver':case 'builder':case 'clearer':case 'backtrack':return rows.build;
      case 'scout':return rows.scout;
      case 'diner':return rows.dine;
      default:return rows.rest;
    }
  }
  const score=a=>(a.cargo?4:0)+(a.moving?2:0)+(a.route?1:0);
  let active=0,retired=0,moving=0,loaded=0,tired=0,minims=0;
  for(const a of ants){
    if(a.retiredAt!=null||a.job==='retired'){retired++;continue}
    active++;
    const r=row(a);
    r.count++;
    if(a.moving){moving++;r.moving++}
    if(a.cargo){loaded++;r.loaded++}
    if(a.tired){tired++;r.tired++}
    if(a.minim)minims++;
    if(!r.ant||score(a)>score(ants[r.ant-1]))r.ant=a.id;
  }
  const nursery={rooms:0,brood:0,stock:0,incoming:0,capacity:0,hungry:0,full:0,oldest:-1,wait:0};
  const garden={rooms:0,stock:0,reserved:0,free:0,stored:0,available:0,incoming:0,waste:0,blocked:0,growing:0};
  let tight=-1,blocked=-1;
  for(const r of rooms){
    if(!r.open)continue;
    if(r.type==='nursery'){
      const n=nursery,cap=r.pantry?.openedAt?32:16,full=r.stock+r.incoming>=cap;
      n.rooms++;n.brood+=r.brood;n.stock+=r.stock;n.incoming+=r.incoming;n.capacity+=cap;
      if(full)n.full++;
      if(r.brood&&!r.stock&&r.hungrySince!=null){
        const age=time-r.hungrySince;
        n.hungry++;
        if(n.oldest<0||age>n.wait){n.oldest=r.id;n.wait=age}
        if(full&&(tight<0||r.hungrySince<rooms[tight].hungrySince))tight=r.id;
      }
    }else if(r.type==='garden'){
      const g=garden;
      g.rooms++;g.stock+=r.stock;g.reserved+=r.reserved;g.free+=r.stock-r.reserved;
      g.incoming+=r.incoming;g.waste+=r.waste;g.growing+=r.growing||0;
      // Each delivered leaf needs both a food slot and a waste slot.
      if(r.stock+r.incoming>=48||r.waste+r.incoming>=32){
        g.blocked++;if(blocked<0)blocked=r.id;
      }
    }else if(r.type==='store'){
      garden.stored+=r.stock;garden.available+=r.stock-r.reserved;
    }
  }
  const queue=q=>(q?.inbound.length||0)+(q?.outbound.length||0);
  const traffic={narrows:queue(world.narrows),ford:queue(world.crossing),
    water:world.catchment?.basins.reduce((n,b)=>n+b.queue.length,0)||0};
  const signals=[];
  const note=(id,text,room=-1,ant=0)=>signals.push({id,text,room,ant});
  if(tight>=0)note('shelves','Nursery '+tight+' is empty. All '+rooms[tight].incoming+' slots are booked.',tight);
  if(nursery.hungry&&!garden.free)note('shortage','No free garden portions for '+nursery.hungry+' waiting '+(nursery.hungry===1?'nursery.':'nurseries.'),nursery.oldest);
  else if(nursery.hungry&&tight!==nursery.oldest)note('hunger','Nursery '+nursery.oldest+' has waited '+nursery.wait+'s for food.',nursery.oldest);
  if(traffic.narrows)note('narrows',traffic.narrows+' waiting at the pod.',-1,world.narrows.inbound[0]||world.narrows.outbound[0]);
  if(traffic.ford)note('ford',traffic.ford+' waiting at the ford.',-1,world.crossing.inbound[0]||world.crossing.outbound[0]);
  if(blocked>=0&&garden.available){
    const r=rooms[blocked],where=r.waste+r.incoming>=32?'waste':'food';
    note('garden','Garden '+blocked+' has no free '+where+' slots.',blocked);
  }
  if(traffic.water)note('water',traffic.water+' waiting for rainwater.',-1,world.catchment.basins.find(b=>b.queue.length).queue[0]);
  return {active,retired,moving,loaded,tired,minims,groups,nursery,garden,traffic,signals};
}
