// Observe one cutting without allocating a history for the rest of the nest.
// Stores already keep real leaf IDs. Processing converts a leaf into a pooled
// fungus portion and a pooled scrap. Attribute those two pools in FIFO order.
// Neither product has a transport serial until a worker actually picks it up.
function deepTrace(id,worker=0){
  if(!Number.isSafeInteger(id)||id<0)throw RangeError('Invalid cutting ID');
  const events=[];
  let shelf=null;
  const food={room:-1,rank:null,cargoId:0},waste={room:-1,rank:null,cargoId:0};
  function ahead(branch){
    if(branch==='leaf')return shelf?shelf.indexOf(id):null;
    if(branch==='food')return food.rank;
    if(branch==='waste')return waste.rank;
    return null;
  }
  function record(kind,t,a,room){
    events.push({kind,t,ant:a.id,cargoId:a.cargoId,branch:a.cargo,room,to:a.dst.id});
  }
  // After pickup has assigned a cargo ID, before the carrier sets out.
  function pickup(a,t){
    if(!id&&a.id===worker&&a.job==='forager'&&a.cargo==='leaf')id=a.cargoId;
    if(a.cargo==='leaf'&&a.cargoId===id){
      shelf=null;
      record(a.job==='forager'?'harvest':'collect',t,a,a.src.id);
    }else if(a.cargo==='food'||a.cargo==='waste'){
      const p=a.cargo==='food'?food:waste;
      if(p.room!==a.src.id||p.rank===null)return;
      if(p.rank>0){p.rank--;return}
      p.cargoId=a.cargoId;p.rank=null;
      record(a.job,t,a,a.src.id);
    }
  }
  // Immediately before a deposit. All existing units are ahead of this
  // one, even reserved ones. Reservations leave the pool only at pickup.
  function deposit(a,t){
    const r=a.dst;
    if(a.cargo==='leaf'&&a.cargoId===id){
      if(a.job==='forager'){
        shelf=r.leaves;
        record('store',t,a,r.id);
      }else{
        food.room=waste.room=r.id;
        food.rank=r.stock;waste.rank=r.waste;
        record('process',t,a,r.id);
      }
    }else if(a.cargo==='food'||a.cargo==='waste'){
      const p=a.cargo==='food'?food:waste;
      if(p.cargoId!==a.cargoId)return;
      p.room=r.id;p.rank=r.stock;
      record(p===food?'feed':'dump',t,a,r.id);
    }
  }
  // Nurses withdraw portions at pickup; diners eat directly from the
  // same FIFO. A garden meal ends the food branch without a cargo serial.
  function consume(r,t,diner){
    const p=r.type==='waste'?waste:food;
    if(p.room!==r.id||p.rank===null)return;
    if(p.rank>0){p.rank--;return}
    p.rank=null;
    events.push({kind:diner?'workerMeal':p===food?'meal':'compost',t,ant:diner?.id??0,cargoId:p.cargoId,
      branch:p===food?'food':'waste',room:r.id,to:r.id});
  }
  function choose(value){if(!id&&!worker)id=value}
  return {get id(){return id},choose,events,ahead,pickup,deposit,consume};
}
