// An independent visitor to the open galleries. Distances use the same
// parent-to-child arc tables as the workers, even on the return journey.
function deepWalk(rooms){
  let room=0,previous=-1,path=[],edge=0,distance=0,dir=0;
  let angle=0,speed=0,remaining=0,fresh=true;
  const open=id=>Number.isInteger(id)&&rooms[id]?.open&&rooms[id].type!=='patch'&&
    rooms[id].known!==false&&!rooms[id].blocked;
  function lineage(id){
    if(id===-1)return null;
    const ids=[];
    while(id!==-1){
      if(!open(id)||ids.length>=rooms.length)return null;
      ids.push(id);id=rooms[id].parent;
    }
    return ids;
  }
  function neighbors(id=room){
    if(!lineage(id))return [];
    return rooms.filter(r=>open(r.id)&&(r.id===rooms[id].parent||r.parent===id));
  }
  const child=(from,to)=>rooms[to].parent===from?to:from;
  const left=()=>dir>0?rooms[edge].length-distance:distance;
  const delta=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
  // Straddle polyline vertices to avoid a stair-step turn each time the
  // eye enters another segment. The eye itself stays exactly on the path.
  function tangent(id,d,sign){
    const r=rooms[id],a=deepPoint(r,d-sign*9),b=deepPoint(r,d+sign*20);
    return Math.atan2(b.y-a.y,b.x-a.x);
  }
  function leaving(from,to){
    const id=child(from,to);
    return id===to?tangent(id,0,1):tangent(id,rooms[id].length,-1);
  }
  function start(id=0){
    if(!lineage(id))return false;
    room=id;previous=-1;path=[];edge=distance=dir=speed=remaining=0;
    const exits=neighbors(),down=exits.filter(r=>r.parent===room&&r.type==='junction');
    const exit=down[Math.floor(down.length/2)]||exits[0];
    angle=exit?leaving(room,exit.id):Math.PI/2;
    fresh=true;
    return true;
  }
  function depart(){
    edge=child(room,path[0]);dir=edge===path[0]?1:-1;
    distance=dir===1?0:rooms[edge].length;
  }
  function go(id){
    const a=lineage(room),b=lineage(id);
    if(!a||!b||a.at(-1)!==b.at(-1))return false;
    // Remove the shared ancestry, retaining the common junction exactly once.
    while(a.length>1&&b.length>1&&a.at(-2)===b.at(-2)){a.pop();b.pop()}
    b.pop();
    const route=a.slice(1).concat(b.reverse());
    if(edge&&distance>0&&distance<rooms[edge].length){
      // A new destination can require doubling back to the last room.
      // Only change the direction, never the current arc coordinate.
      const far=edge===room?rooms[edge].parent:edge;
      if(route[0]!==far)route.unshift(room);
      dir=route[0]===edge?1:-1;
      path=route;
    }else if(!route.length){
      if(!path.length)return false;
      edge=distance=dir=speed=remaining=0;path=[];
      return true;
    }else{
      path=route;depart();
    }
    remaining=left();
    for(let i=1;i<path.length;i++)remaining+=rooms[child(path[i-1],path[i])].length;
    if(fresh)angle=tangent(edge,distance,dir);
    return true;
  }
  function reverse(){
    return edge?go(dir>0?rooms[edge].parent:edge):go(previous);
  }
  function pose(){
    const {x,y}=edge?deepPoint(rooms[edge],distance):rooms[room];
    return {x,y,angle,moving:!!edge,edge,distance,dir,room,previous,
      next:path[0]??room,destination:path.at(-1)??room,remaining,speed};
  }
  function update(dt,rate=20){
    if(!Number.isFinite(dt)||dt<=0)return pose();
    fresh=false;
    speed=edge&&Number.isFinite(rate)?Math.max(0,rate):0;
    let travel=dt*speed;
    while(edge&&travel>0){
      const span=left(),budget=Math.min(2,travel);
      const arrive=budget+1e-8>=span;
      const step=arrive?span:budget;
      distance+=dir*step;travel-=step;remaining=Math.max(0,remaining-step);
      let aim=tangent(edge,distance,dir);
      if(path.length>1&&left()<34){
        // Anticipate the exit while inside the wider junction. Interpolate
        // angles instead of aiming a chord through the wall of a fork.
        const t=1-left()/34;
        aim+=delta(leaving(path[0],path[1]),aim)*t*t*(3-2*t);
      }
      const elapsed=step/speed,limit=2.65*elapsed;
      angle+=Math.max(-limit,Math.min(limit,delta(aim,angle)*(1-Math.exp(-elapsed*11))));
      if(!arrive)continue;
      previous=dir>0?rooms[edge].parent:edge;
      room=path.shift();
      if(path.length)depart();
      else edge=distance=dir=speed=remaining=0;
    }
    return pose();
  }
  start();
  return {start,go,reverse,neighbors,update,pose,get room(){return room}};
}
