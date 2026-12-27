// A census of physical positions. A worker's room stays at her departure
// until the entire route is over, and edge stays set after arrival.
function deepStrataStats(world){
  const {rooms,ants}=world;
  const count=1+Math.max(...rooms.map(r=>r.level));
  const chambers=rooms.filter(r=>['garden','nursery','store','waste'].includes(r.type));
  const functional=new Uint8Array(rooms.length);
  for(const r of chambers)functional[r.id]=1;
  let snapshot;
  function edge(a){return a.route&&!a.local?rooms[a.edge]:null}
  function near(a,r){
    // distance is measured from the parent even on the return trip.
    return r?rooms[a.distance*2<r.length?r.parent:(r.join??r.id)]:rooms[a.room];
  }
  function level(a){
    return a.retiredAt!=null?-1:near(a,edge(a)).level;
  }
  function read(){
    if(snapshot?.time===world.time)return snapshot;
    const levels=Array.from({length:count},(_,level)=>({
      level,active:0,moving:0,carrying:0,digging:0,ramps:0,retired:0,
      cargo:{twig:0,leaf:0,food:0,water:0,soil:0,waste:0,egg:0},
      open:0,total:0,busy:0,brood:0,food:0,stock:0,ant:0,room:level?-1:0
    }));
    const visitors=new Uint32Array(rooms.length),rank=new Uint8Array(count);
    for(const a of ants){
      const r=edge(a),at=near(a,r),s=levels[at.level];
      if(a.retiredAt!=null){s.retired++;continue}
      s.active++;
      if(a.moving)s.moving++;
      if(a.cargo){s.carrying++;s.cargo[a.cargo]++}
      // During a bite room is the unopened face. Count only the actual
      // three working beats, matching deepDigPhase in the close-up.
      const bite=a.job==='digger'&&!a.cargo&&!a.route&&a.src?.id===a.edge&&a.wait<3;
      if(bite||a.carving?.arrivedAt&&!a.cargo)s.digging++;
      const ramp=r&&rooms[r.parent].level!==r.level;
      if(ramp)s.ramps++;
      if(functional[at.id]&&at.open&&
        ((a.x-at.x)/at.rx)**2+((a.y-at.y)/at.ry)**2<=1)visitors[at.id]++;
      // Stable ties in worker order. Never send a viewer after a scout
      // on a private survey, or mistake a sleeping adult for a trip.
      if(a.job==='scout'||!(a.moving||bite||a.cargo))continue;
      const score=bite?8:(a.moving?4:0)+(a.cargo?2:0)+(ramp?1:0);
      if(score>rank[s.level]){rank[s.level]=score;s.ant=a.id}
    }
    for(const r of chambers){
      const s=levels[r.level];
      s.total++;
      if(!r.open)continue;
      s.open++;
      if(visitors[r.id])s.busy++;
      if(s.room<0||visitors[r.id]>visitors[s.room])s.room=r.id;
      s.stock+=r.stock;
      if(r.type==='nursery')s.brood+=r.brood;
      if(r.type==='garden'||r.type==='nursery')s.food+=r.stock;
    }
    snapshot={time:world.time,levels,visitors,active:0,moving:0,carrying:0,digging:0,ramps:0,retired:0};
    for(const s of levels){
      snapshot.active+=s.active;snapshot.moving+=s.moving;snapshot.carrying+=s.carrying;
      snapshot.digging+=s.digging;snapshot.ramps+=s.ramps;snapshot.retired+=s.retired;
    }
    return snapshot;
  }
  function ride(i){return ants[read().levels[i]?.ant-1]??null}
  return {read,level,ride};
}
