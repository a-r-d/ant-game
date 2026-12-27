// Return plain values only. An observer can hold this snapshot through
// subsequent ticks without retaining a worker, its room or a cargo object.
function deepWorkerRecord(world,id){
  const {ants,rooms,time}=world;
  if(!Number.isSafeInteger(id)||id<1||id>ants.length)return null;
  const a=ants[id-1];
  if(a?.id!==id)return null;
  const active=a.retiredAt==null,job=!active?'retired':a.src?a.job:'resting';
  const role=a.minim?'minim':['forager','gardener','nurse','cleaner','digger'][a.role]??null;
  const visible=n=>{
    const r=rooms[n];
    if(!r||r.type==='patch'&&!r.known)return null;
    return r.id;
  };
  // room stays at the departure for an entire multi-edge trip. Conversely
  // edge and target survive arrival, sometimes into a much later rest.
  const path=a.route?.length?rooms[a.edge]:null;
  const edge=path?visible(path.id):null;
  const room=path&&(!a.local||a.local.kind==='shoulder')?null:visible(a.room);
  // A dig face, loose debris and the deck front end partway along an
  // edge. None of those outward routes reaches the room beyond it.
  const partial=path&&a.dir>0&&(!path.open||a.piece&&!a.cargo&&path===a.src||
    a.twig&&a.cargo&&path===a.dst||a.fordBlocked);
  const next=edge==null||partial?null:visible(a.dir<0?path.parent:(path.join??path.id));
  const returning=job==='backtrack';
  const source=returning?visible(a.dst?.id):visible(a.src?.id);
  const destination=returning?visible(a.target):visible(a.dst?.id);
  const target=path?visible(a.target):null;
  const phase=!active?'retired':job==='resting'?'idle':
    a.bankAt||a.drop?.queuedAt&&!a.drop.pickupAt?'queued':
    returning||job==='returning'||job==='scout'&&target===0?'returning':
    a.cargo?'hauling':path?'approach':job==='digger'?'digging':
    job==='tender'?'tending':job==='scout'?'survey':'pickup';

  // Only a real replacement booking connects the two shifts. While the
  // egg is in transit it belongs to the courier, not either nursery.
  const successor=a.replacement??null,successorEgg=a.replacementEgg??null;
  let egg=null,eggStage=null;
  if(!active&&world.renewal){
    if(successorEgg==null)eggStage='pending';
    else{
      const first=world.renewal.first?.egg;
      if(first?.id===successorEgg)egg=first;
      if(successor!=null)eggStage='adult';
      else{
        const match=e=>e.id===successorEgg;
        if(!egg)for(const r of rooms){
          egg=r.clutch?.find(match)??r.eggs?.find(match);
          if(egg)break;
        }
        if(!egg)egg=ants.find(v=>v.egg?.id===successorEgg)?.egg;
        if(egg)eggStage=egg.deliveredAt!=null?'brood':egg.pickupAt!=null?'carried':
          egg.ant!=null?'booked':'clutch';
      }
    }
  }
  return {id,time,role,job,phase,active,moving:!!a.moving,tired:!!a.tired,
    room,edge,next,source,destination,target,cargo:a.cargo??null,cargoId:a.cargo?a.cargoId:null,
    bornAt:a.bornAt??null,nursery:a.nursery??null,eggId:a.eggId??null,
    shiftEnd:a.shiftEnd??null,retiredAt:a.retiredAt??null,
    previous:a.replaces??null,successor,successorEgg,eggStage,
    courier:egg?.ant??null,cradle:egg?.room??(successor?ants[successor-1].nursery:null),
    meals:egg?.meals??(successor!=null?8:null),
    lastDrop:a.lastDrop??null,lastRoom:visible(a.lastRoom),lastCargo:a.lastCargo??null};
}
