// Camera-only observations. Keep the operator's history separate from the
// colony, including the room and worker objects used by replay verification.
function deepDirector(world){
  const {rooms,ants}=world,checks=new WeakMap(),last=new Map();
  const captions={
    forager:['To the leaf store','Cutting','store'],
    gardener:['Feeding the garden','Cutting','garden'],
    nurse:['A meal for the brood','Portion','nursery'],
    cleaner:['Clearing the comb','Scrap','waste chamber'],
    digger:['Out of the earth','Soil load','waste chamber'],
    collector:['Rain for the comb','Drop','garden'],
    clearer:['Clearing the trail','Debris','waste chamber'],
    builder:['Building the bridge','Twig','ford'],
    courier:['An egg in transit','Egg','nursery']
  };
  let count=0,previous=null,lastWide=-10;
  // Establish scale with public trails and real traffic. The same
  // crew may be seen at three scales, but snapshots never reroute her.
  function pulse(offer){
    const ford=world.grove.ford,river=rooms.find(r=>r.ford===ford);
    const bridge=world.timber,road=world.highway;
    const traffic=new Uint16Array(rooms.length);
    let moving=0,levels=0;
    for(const r of rooms)if(r.open&&!r.join)levels=Math.max(levels,r.level);
    for(const a of ants){
      if(a.retiredAt!=null)continue;
      if(a.moving)moving++;
      if(a.job==='scout')continue;
      const r=rooms[a.route?a.edge:a.room];
      const carry=a.cargoId;
      if(r?.type==='patch'&&r.known&&a.route&&a.moving)traffic[r.id]++;
      // Capture the job as well as the worker. A later pickup by this
      // same worker must not keep an old cargo caption alive.
      function worker(kind,rank,title,text,valid,seconds=14){
        offer(kind,rank,a,()=>[a.id,-1,title,text,seconds,valid]);
      }
      if(a.eastTrip&&a.cargo==='leaf'){
        const t=a.eastTrip;
        if((r.spur||r.east)&&!t.enteredAt){
          const near=r.east||a.distance<360;
          worker('east',near?128:73,near?'The east entrance':'The Cassia shortcut',
            'Cutting #'+carry+' takes a route '+(t.oldLength-t.length).toLocaleString('en-US')+' units shorter.',
            ()=>a.eastTrip===t&&!t.enteredAt);
        }
      }
      if(a.twig&&a.cargo==='twig'){
        const p=a.twig;
        worker('timber',132,'Building across the flood',
          'Worker #'+a.id+' carries twig '+p.id+' to the leading edge of the deck.',
          ()=>a.twig===p&&!p.laidAt);
      }
      if(r===river&&r.known&&a.job==='forager'&&a.route){
        if(a.bankAt&&a.cargo==='leaf'&&a.distance<=ford.d+70){
          worker('held',65,'Holding the cutting',
            'Worker #'+a.id+' waits on the far bank with cutting #'+carry+'.',
            ()=>!!a.bankAt&&a.cargoId===carry,10);
        }else if(bridge?.openedAt&&!a.bankAt&&Math.abs(a.distance-ford.d)<150&&
                 (a.distance-ford.d)*a.dir<35){
          const direction=a.dir;
          worker('deck',direction<0?121:104,'Over the new bridge',
            direction<0?'Cutting #'+carry+' crosses on twelve twigs laid by workers.':
              'Worker #'+a.id+' crosses to collect a reserved cutting.',
            ()=>a.edge===r.id&&a.dir===direction&&!!a.route&&(a.distance-ford.d)*direction<130,12);
        }
      }
      if(a.job==='clearer'&&a.piece&&r.id===road?.room){
        const p=a.piece;
        worker('clear',105,'Clearing the Piper trail',
          'Piece '+p.id+' must reach the waste chamber before this section can open.',
          ()=>a.piece===p);
      }
      if(road?.opened&&r.id===road.room&&a.cargo&&a.route&&a.dir<0&&
         a.distance>=68&&a.distance<=road.sections[road.opened-1].end+90){
        worker('fast',79,'On the cleared lane',
          'The crew cleared this stretch. Workers here travel 35% faster.',
          ()=>a.edge===r.id&&a.cargoId===carry&&!!a.route,12);
      }
      if(a.job==='collector'&&a.drop&&a.src?.known){
        const d=a.drop,basin=a.src.name;
        if(a.cargo==='water'&&r.type==='patch'){
          worker('water',89,'Rain for the gardens',
            'Worker #'+a.id+' carries water from '+basin+' to garden '+a.dst.id+'.',
            ()=>a.drop===d&&a.cargo==='water');
        }else if(!a.cargo&&d.queuedAt&&!d.pickupAt){
          worker('cup',69,'At the leaf cup',
            'Worker #'+a.id+' waits for a drop collected at '+basin+'.',
            ()=>a.drop===d&&!d.pickupAt,11);
        }
      }
      if(a.job==='digger'&&a.src?.east&&r===a.src){
        const site=a.src;
        worker('shaft',87,'Digging toward daylight',
          'Each load of soil taken to the vault extends the east entrance.',
          ()=>a.src===site&&!site.open);
      }
      if(a.job==='tender'&&a.bed&&a.wait>=6&&a.bed.rounds.at(-1)?.arrivedAt){
        const bed=a.bed;
        worker('tend',45+a.wait,'In the fungus comb',
          'Worker #'+a.id+' tends a growing bed in garden '+a.src.id+'.',
          ()=>a.bed===bed,11);
      }
      if(a.bornAt!=null&&a.firstDrop===undefined){
        if(world.time-a.bornAt<=4&&a.room===a.nursery){
          worker('birth',67,'A new adult',
            'Worker #'+a.id+' just emerged in nursery '+a.nursery+'.',
            ()=>!a.firstDrop&&world.time-a.bornAt<17);
        }else if(a.route&&a.cargo&&carry===a.firstCargoId&&captions[a.job]){
          worker('first',57,'The first load',
            'Worker #'+a.id+' emerged in nursery '+a.nursery+'. Her first load is '+captions[a.job][1].toLowerCase()+' #'+carry+'.',
            ()=>a.cargoId===carry&&!a.firstDrop);
        }
      }
    }
    if(count-lastWide<5)return;
    const wide=(kind,room,rank,title,text,trail)=>{
      const built=bridge?.openedAt;
      offer(kind,rank,room,()=>[0,room.id,title,text,14,()=>room.open&&
        (kind!=='bridge'||!!built||ford.closed&&!bridge.openedAt),kind,trail?.id]);
    };
    let trail;
    for(const r of rooms){
      if(r.type!=='patch'||r.parent!==0||!r.known)continue;
      if(!trail||traffic[r.id]>traffic[trail.id])trail=r;
    }
    if(river?.known&&bridge&&(ford.closed||bridge.openedAt))
      wide('bridge',river,76,'The Guava ford',bridge.openedAt?
        'The workers built a crossing with twelve twigs.':'Rising water has cut off the trail between Piper and Guava.');
    if(trail){
      wide('aerial',rooms[0],!count&&world.time>=30&&!(bridge&&ford.closed&&river?.known)?110:41,'The '+trail.name+' trail',
        'Above the nest, this trail runs from the main entrance to '+trail.name+'.',trail);
      wide('overlook',rooms[0],43,'At the forest floor',
        'Workers travel between the nest and '+trail.name+' along this trail.',trail);
    }
    if(moving>0)wide('strata',rooms[0],52,'The underground city',
      'Open galleries reach level '+levels+'. '+moving.toLocaleString('en-US')+' workers moved in the last second.');
  }
  function next(){
    let best=-Infinity,pick;
    function offer(kind,score,subject,make){
      // Rotate subjects even with the clock paused. A rare event gets
      // priority, but a procession of leaves can't monopolize the lens.
      const age=count-(last.get(kind)??-10);
      score-=Math.max(0,12-age)*11+(subject===previous?120:0);
      if(score>best){best=score;pick={kind,subject,make}}
    }
    if(world.cistern||world.timber)pulse(offer);
    for(const r of rooms){
      if(r.join!=null)continue;
      if(!r.open||r.type==='patch')continue;
      const chamber=(kind,weight,title,detail,active=()=>true)=>{
        offer(kind,weight,r,()=>[0,r.id,title,detail,12,()=>r.open&&active()]);
      };
      if(r.queen)chamber('queen',!count&&world.time<30?120:25,
        'The queen’s chamber','Couriers collect eggs here for the other nurseries.');
      else if(r.type==='nursery'&&r.brood)
        chamber('nursery',23+Math.min(5,r.incoming+r.level/4),'Among the brood',
          'Nurses bring food from the gardens to level '+r.level+'.',()=>r.brood>0);
      else if(r.type==='store'&&(r.stock||r.incoming))
        chamber('store',21+Math.min(5,r.incoming),'The leaf shelves',
          'Cuttings stop here on their way to the gardens.',()=>r.stock+r.incoming>0);
      else if(r.type==='junction'&&r.traffic)
        chamber('gallery',15+r.level,'Deep galleries','A traffic junction on level '+r.level+'.');
      else if(r.type==='gate')chamber('gate',-100,'The entrance','The galleries branch out below this opening.');
    }
    for(const a of ants){
      if(!a.route||a.retiredAt)continue;
      const edge=rooms[a.edge],pace=a.tired ? .7*a.speed : a.speed;
      if(a.job==='diner'){
        const dst=a.dst;
        offer('diner',41,a,()=>[a.id,-1,'A worker’s meal',
          'Worker #'+a.id+' has a portion reserved in garden '+dst.id+'.',14,
          ()=>a.job==='diner'&&a.dst===dst]);
        continue;
      }
      if(a.job==='scout'){
        // Follow the departure, never the destination or the private result.
        if(a.dir===1&&edge.type==='patch'&&edge.parent===0){
          const left=()=>(edge.length-a.distance)/pace;
          if(left()>14)offer('scout',52,a,()=>[a.id,-1,'Into the understory',
            'Scout #'+a.id+' is leaving the nest to survey a trail.',Math.min(18,left()-5),
            ()=>a.job==='scout'&&a.edge===edge.id&&a.dir===1&&!!a.route&&left()>5]);
        }
        continue;
      }
      if(!a.cargo||!a.dst?.open||!captions[a.job]||a.dst.type==='patch')continue;
      const id=a.cargoId,target=a.dst,loaded=()=>a.cargoId===id&&a.dst===target;
      const speed=.88*pace;
      if(edge.spur)continue;
      if(edge.type==='patch'){
        if(a.dir===-1&&edge.parent===0&&a.cargo==='leaf'){
          const eta=a.distance/speed;
          if(eta>=8&&eta<=19)offer('crossing',47-Math.abs(eta-13),a,()=>[
            a.id,-1,'Across the threshold','Worker #'+a.id+' brings cutting #'+id+' underground.',
            eta+2,()=>loaded()&&a.gateCargo!==id]);
        }
        continue;
      }
      let distance=a.dir>0?edge.length-a.distance:a.distance;
      for(let i=a.step+1;i<a.route.length;i++)distance+=rooms[Math.abs(a.route[i])].length;
      const eta=distance/speed;
      if(eta<8)continue;
      const score=(eta<=19?32:16)+Math.min(4,edge.level*.4)
        +(a.job==='courier'?7:0)-Math.min(7,Math.abs(eta-14));
      offer(a.job,score,a,()=>{
        const [title,item,place]=captions[a.job];
        return [a.id,-1,title,item+' #'+id+' travels to the '+place+' on level '+target.level+'.',eta+2,loaded];
      });
    }
    last.set(pick.kind,count++);
    previous=pick.subject;
    const [ant,room,title,detail,duration,valid,kind,trail]=pick.make();
    const shot={ant,room,title,detail,seconds:Math.max(9,Math.min(20,Math.ceil(duration)))};
    if(kind){shot.kind=kind;lastWide=count-1}
    if(trail!==undefined)shot.trail=trail;
    checks.set(shot,valid);
    return shot;
  }
  return {next,stillValid:shot=>checks.get(shot)?.()??false};
}
