// Validate the small visitor record without starting an expedition. The
// largest current map ends at edge 230. Eligibility is checked on restore.
function deepWalkShape(s){
  const keys=['room','previous','path','edge','distance','dir','angle','speed','fresh'];
  if(!s||typeof s!=='object'||Array.isArray(s)||Object.keys(s).length!==keys.length||
     !keys.every(k=>Object.hasOwn(s,k)))return false;
  const id=n=>Number.isInteger(n)&&n>=0&&n<=230;
  const {room,previous,path,edge,distance,dir,angle,speed,fresh}=s;
  if(!id(room)||previous===room||previous!==-1&&!id(previous)||!id(edge)||
     !Array.isArray(path)||path.length>230||new Set(path).size!==path.length||
     !Number.isFinite(distance)||distance<0||distance>10000||
     !Number.isFinite(speed)||speed<0||speed>10000||
     !Number.isFinite(angle)||Math.abs(angle)>1e6||typeof fresh!=='boolean'||
     fresh&&(previous!==-1||speed!==0))return false;
  for(const n of path)if(!id(n))return false;
  if(!edge)return !path.length&&dir===0&&distance===0&&speed===0;
  return path.length>0&&(dir===1||dir===-1);
}

// An independent visitor to the open galleries. Distances use the same
// parent-to-child arc tables as the workers, even on the return journey.
function deepWalk(rooms,field=null){
  let room=0,previous=-1,path=[],edge=0,distance=0,dir=0;
  let angle=0,speed=0,remaining=0,fresh=true;
  // The extra arc is a path between existing rooms, never a place
  // to visit. Read its open flag live, without rerouting a trip in progress.
  const links=rooms.filter(r=>r.join!=null);
  const connects=(a,b)=>links.find(link=>((a===link.parent&&b===link.join)||(b===link.parent&&a===link.join)));
  const usable=link=>link?.open&&!link.blocked&&open(link.parent)&&open(link.join);
  // Only a returned survey (or the starting trail) puts a patch on the
  // route map. A new crop doesn't erase knowledge of an old path.
  const open=id=>Number.isInteger(id)&&rooms[id]?.open&&rooms[id].join==null&&!rooms[id].blocked&&
    (rooms[id].type==='patch'?!!field&&rooms[id].known===true:rooms[id].known!==false);
  const ford=field?.ford&&rooms.find(r=>r.ford===field.ford);
  const closed=()=>!!(ford?.known&&ford.ford.closed&&!ford.ford.timber?.openedAt);
  function beyond(id){
    while(id!==-1){
      if(id===ford.id)return true;
      id=rooms[id].parent;
    }
    return false;
  }
  function across(id){
    if(!closed())return false;
    const far=edge===ford.id?distance>ford.ford.d:beyond(room);
    return far!==beyond(id);
  }
  const canGo=id=>!!lineage(id)&&!across(id);
  // Signed distance to this bank. If the water rises around the visitor,
  // ease back to the nearer shore without crossing the channel or warping.
  function bank(){
    if(edge!==ford?.id||!closed())return Infinity;
    const {d,stop}=ford.ford;
    if(dir>0&&distance<=d)return stop-distance;
    if(dir<0&&distance>d)return distance-(2*d-stop);
    return Infinity;
  }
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
    if(!canGo(id))return [];
    // Give the chooser names and connections, never survey results, new
    // growth, a scout assignment or a count of unreported cuttings.
    return rooms.filter(r=>open(r.id)&&!across(r.id)&&
      (r.id===rooms[id].parent||r.parent===id||usable(connects(id,r.id))))
      .map(r=>r.type==='patch'?{id:r.id,type:r.type,name:r.name,level:r.level,parent:r.parent,known:true}:r);
  }
  const arc=(from,to)=>connects(from,to)?.id??(rooms[to].parent===from?to:from);
  const end=id=>rooms[id].join??id;
  function length(route){
    let total=0;
    for(let i=1;i<route.length;i++)total+=rooms[arc(route[i-1],route[i])].length;
    return total;
  }
  function tree(from,to){
    const a=lineage(from),b=lineage(to);
    if(!a||!b||a.at(-1)!==b.at(-1))return null;
    while(a.length>1&&b.length>1&&a.at(-2)===b.at(-2)){a.pop();b.pop()}
    b.pop();
    return a.concat(b.reverse());
  }
  // Check each orientation and order of the two optional extra arcs.
  // With positive walking distances no shortest route repeats an arc.
  function shortest(from,to){
    let route=tree(from,to);
    if(!route||from===to)return route;
    function via(prefix,at,remaining){
      for(const link of remaining)for(const a of [link.parent,link.join]){
        const b=a===link.parent?link.join:link.parent;
        const before=tree(at,a),after=tree(b,to);
        if(!before||!after)continue;
        const path=prefix.concat(before);
        const option=path.concat(after);
        if(length(option)<length(route))route=option;
        via(path,b,remaining.filter(r=>r!==link));
      }
    }
    via([],from,links.filter(usable));
    return route;
  }
  const left=()=>dir>0?rooms[edge].length-distance:distance;
  const delta=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
  // Straddle polyline vertices to avoid a stair-step turn each time the
  // eye enters another segment. The eye itself stays exactly on the path.
  function tangent(id,d,sign){
    const r=rooms[id],a=deepPoint(r,d-sign*9),b=deepPoint(r,d+sign*20);
    return Math.atan2(b.y-a.y,b.x-a.x);
  }
  function leaving(from,to){
    const id=arc(from,to);
    return end(id)===to?tangent(id,0,1):tangent(id,rooms[id].length,-1);
  }
  function start(id=0){
    if(!lineage(id)||closed()&&beyond(id))return false;
    room=id;previous=-1;path=[];edge=distance=dir=speed=remaining=0;
    const exits=neighbors(),down=exits.filter(r=>r.parent===room&&r.type==='junction');
    const exit=down[Math.floor(down.length/2)]||exits[0];
    angle=exit?leaving(room,exit.id):Math.PI/2;
    fresh=true;
    return true;
  }
  function depart(){
    edge=arc(room,path[0]);dir=end(edge)===path[0]?1:-1;
    distance=dir===1?0:rooms[edge].length;
  }
  function go(id){
    if(!canGo(id))return false;
    if(edge&&distance>0&&distance<rooms[edge].length){
      // Either endpoint can now be on the way. Include the unwalked
      // fraction of the current arc in the comparison, even on reversal.
      const a=shortest(rooms[edge].parent,id),b=shortest(end(edge),id);
      if(!a||!b)return false;
      const diff=distance+length(a)-(rooms[edge].length-distance+length(b));
      if(diff!==0)dir=diff<0?-1:1;
      path=dir>0?b:a;
    }else{
      const route=shortest(room,id);
      if(!route)return false;
      if(route.length===1){
        if(!path.length)return false;
        edge=distance=dir=speed=remaining=0;path=[];
        return true;
      }
      path=route.slice(1);depart();
    }
    remaining=left()+length(path);
    if(fresh)angle=tangent(edge,distance,dir);
    return true;
  }
  function reverse(){
    return edge?go(dir>0?rooms[edge].parent:end(edge)):go(previous);
  }
  function pose(){
    const {x,y}=edge?deepPoint(rooms[edge],distance):rooms[room];
    const destination=path.at(-1)??room;
    const surface=rooms[edge||room].type==='patch'||!!rooms[edge]?.spur,flooded=bank()===0;
    const fordClosed=edge?across(destination):closed()&&(room===ford.id||room===ford.parent);
    return {x,y,angle,moving:!!edge,edge,distance,dir,room,previous,
      next:path[0]??room,destination,remaining,speed:flooded?0:speed,
      ...(field?{surface,flooded,fordClosed}:{})};
  }
  // Snapshot only the chosen path. An unopened link or a closed ford
  // never reveals the next landing beyond it. Distances follow the arcs,
  // including any partial first leg and a retreat to a flooded bank.
  function route(){
    const nodes=[];
    let total=0,blocked=false,turn=null,bearing=null,progress=edge?0:1,visible=0;
    const here=canGo(room)?room:-1;
    for(let i=0;i<path.length;i++){
      const id=path[i],key=i?arc(path[i-1],id):edge,r=rooms[key];
      const sign=id===end(key)?1:-1;
      const span=i?r.length:left();
      const crossing=key===ford?.id;
      if(!open(r.parent)||!open(end(key))||r.join!=null&&!usable(r)){blocked=true;break}
      if(!i){
        visible=key;
        progress=Math.max(0,Math.min(1,1-span/r.length));
        bearing=delta(tangent(key,distance,bank()<0?-dir:dir),angle);
      }
      if(crossing&&closed()&&across(id)){
        const {d,stop}=r.ford;
        const limit=sign>0?stop:r.length-(2*d-stop);
        total+=i?limit:Math.abs(bank());
        blocked=true;
        break;
      }
      if(!canGo(id)){blocked=true;break}
      const via=crossing?(r.ford.timber?.openedAt?'bridge':'ford'):r.spur?'spur':
        r.join!=null?'crosscut':r.type==='patch'?'trail':'gallery';
      total+=span;
      nodes.push(Object.freeze({id,edge:key,via,distance:total}));
    }
    if(nodes.length>1){
      const incoming=tangent(edge,dir>0?rooms[edge].length:0,dir);
      turn=delta(leaving(nodes[0].id,nodes[1].id),incoming);
    }
    return Object.freeze({room:here,edge:visible,progress,remaining:total,
      nodes:Object.freeze(nodes),turn,bearing,blocked});
  }
  // For destination pickers only. Never replan the current walk.
  function distanceTo(id){
    if(!canGo(id))return null;
    if(!edge||distance===0||distance===rooms[edge].length){
      const plan=shortest(room,id);
      return plan?length(plan):null;
    }
    const r=rooms[edge];
    if(!open(r.parent)||!open(end(edge))||r.join!=null&&!usable(r))return null;
    function via(node,partial){
      const plan=canGo(node)&&shortest(node,id);
      return plan?partial+length(plan):Infinity;
    }
    const best=Math.min(via(r.parent,distance),via(end(edge),r.length-distance));
    return Number.isFinite(best)?best:null;
  }
  // Keep the chosen itinerary, including a path planned before a shortcut
  // opened. On reversal, the first landing may be the last room visited.
  function capture(){
    return {room,previous,path:path.slice(),edge,distance,dir,angle,speed,fresh};
  }
  function restore(s){
    if(!deepWalkShape(s)||!lineage(s.room)||!s.path.every(id=>lineage(id)))return false;
    function joined(a,b){
      return rooms[a].parent===b||rooms[b].parent===a||usable(connects(a,b));
    }
    if(s.previous!==-1&&(!lineage(s.previous)||!joined(s.previous,s.room)))return false;
    let d=s.distance,leftToWalk=0;
    if(s.edge){
      const r=rooms[s.edge];
      if(!r?.open||r.blocked||!lineage(r.parent)||!lineage(end(s.edge)))return false;
      const from=s.dir>0?r.parent:end(s.edge),to=s.dir>0?end(s.edge):r.parent;
      if(s.path[0]!==to||s.room!==from&&s.room!==to||s.path.includes(from))return false;
      // Arc length can vary by the last few bits between JS engines.
      if(Math.abs(d-r.length)<1e-8)d=r.length;
      if(d>r.length)return false;
      const atStart=d===(s.dir>0?0:r.length);
      if(d===(s.dir>0?r.length:0)||atStart&&s.room!==from||s.fresh&&!atStart)return false;
      for(let i=1;i<s.path.length;i++)if(!joined(s.path[i-1],s.path[i]))return false;
      leftToWalk=(s.dir>0?r.length-d:d)+length(s.path);
    }
    // No stored coordinates, crossing permission or water level. A route
    // already in progress meets today's bank in update(), from either side.
    room=s.room;previous=s.previous;path=s.path.slice();edge=s.edge;
    distance=d;dir=s.dir;angle=s.angle;speed=s.speed;fresh=s.fresh;
    remaining=leftToWalk;
    return true;
  }
  function update(dt,rate=20){
    if(!Number.isFinite(dt)||dt<=0)return pose();
    fresh=false;
    speed=edge&&Number.isFinite(rate)?Math.max(0,rate):0;
    let travel=dt*speed;
    while(edge&&travel>0){
      const limitToBank=bank();
      if(limitToBank===0){speed=0;break}
      const span=left(),budget=Math.min(2,travel,Math.abs(limitToBank));
      const arrive=budget+1e-8>=span;
      const step=limitToBank<0?-budget:arrive?span:budget;
      distance+=dir*step;travel-=Math.abs(step);remaining=Math.max(0,remaining-step);
      let aim=tangent(edge,distance,dir);
      if(path.length>1&&left()<34){
        // Anticipate the exit while inside the wider junction. Interpolate
        // angles instead of aiming a chord through the wall of a fork.
        const t=1-left()/34;
        aim+=delta(leaving(path[0],path[1]),aim)*t*t*(3-2*t);
      }
      const elapsed=Math.abs(step)/speed,limit=2.65*elapsed;
      angle+=Math.max(-limit,Math.min(limit,delta(aim,angle)*(1-Math.exp(-elapsed*11))));
      if(!arrive)continue;
      previous=dir>0?rooms[edge].parent:end(edge);
      room=path.shift();
      if(path.length)depart();
      else edge=distance=dir=speed=remaining=0;
    }
    return pose();
  }
  start();
  return {capture,restore,start,go,canGo,reverse,neighbors,update,pose,route,distanceTo,get room(){return room}};
}
