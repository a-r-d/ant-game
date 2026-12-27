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
    courier:['An egg in transit','Egg','nursery']
  };
  let count=0,previous=null;
  function next(){
    let best=-Infinity,pick;
    function offer(kind,score,subject,make){
      // Rotate subjects even with the clock paused. A rare event gets
      // priority, but a procession of leaves can't monopolize the lens.
      const age=count-(last.get(kind)??-10);
      score-=Math.max(0,12-age)*11+(subject===previous?120:0);
      if(score>best){best=score;pick={kind,subject,make}}
    }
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
      if(!a.route)continue;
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
      if(!a.cargo||!a.dst?.open)continue;
      if(!captions[a.job])continue;
      const id=a.cargoId,target=a.dst,loaded=()=>a.cargoId===id&&a.dst===target;
      const speed=.88*pace;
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
    const [ant,room,title,detail,duration,valid]=pick.make();
    const shot={ant,room,title,detail,seconds:Math.max(9,Math.min(20,Math.ceil(duration)))};
    checks.set(shot,valid);
    return shot;
  }
  return {next,stillValid:shot=>checks.get(shot)?.()??false};
}
