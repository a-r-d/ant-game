// An optional crosscut between the two inner banks. Keep the old room
// indexes and seed stream untouched. Its far endpoint is an existing room,
// not another chamber. Only the extra arc is new.
function deepLink(rooms){
  if(rooms.length!==228||rooms[216]?.level!==12)return null;
  // Prefer a direct route for cleaners, with a garden on the west bank
  // and a waste chamber on the east. Try other facing pairs on tight seeds.
  const pairs=[];
  for(let i=0;i<8;i++)for(let j=0;j<8;j++){
    const a=rooms[75+i*3],b=rooms[110+j*3];
    if(!a.open||!b.open||Math.abs(a.y-b.y)>.48*(b.x-a.x))continue;
    const score=(a.type==='garden'?0:30)+(b.type==='waste'?0:20)+
      Math.abs(i-3)+Math.abs(j-4)+Math.abs(a.y-b.y)/300;
    pairs.push({a,b,score});
  }
  pairs.sort((p,q)=>p.score-q.score);
  for(const {a,b} of pairs){
    const dx=b.x-a.x,dy=b.y-a.y;
    // Flat tangents through both work aisles. Allow two gentle opposing
    // bends in the middle, with a straighter fallback for narrow gaps.
    for(const bow of [1,-1,0]){
      const points=[{x:a.x,y:a.y,d:0}];
      const n=Math.ceil(dx/5);
      let length=0;
      for(let i=1;i<=n;i++){
        const t=i/n,u=t*t*(3-2*t);
        const wave=Math.sin(t*Math.PI)**2*Math.sin(t*2*Math.PI);
        const x=i===n?b.x:a.x+dx*t;
        const y=i===n?b.y:a.y+dy*u+bow*dx*.045*wave;
        const prev=points[i-1];
        length+=Math.hypot(x-prev.x,y-prev.y);
        points.push({x,y,d:length});
      }
      if(clear(points,length,a,b))return {
        id:rooms.length,type:'junction',parent:a.id,join:b.id,
        x:b.x,y:b.y,rx:b.rx,ry:b.ry,level:b.level,open:false,progress:0,length,points
      };
    }
  }
  return null;

  function clear(points,length,a,b){
    // Check unopened branches too. Half a sample on either path costs
    // at most eight units together. Reserve at least 73 between unrelated
    // centerlines, and a 23-unit half-vault plus intact rock around rooms.
    for(const r of rooms){
      if(r.type==='patch')continue;
      if(r!==a&&r!==b&&r.x>a.x-r.rx-130&&r.x<b.x+r.rx+130){
        const outer=1+40/Math.min(r.rx,r.ry);
        for(const p of points){
          if(((p.x-r.x)/r.rx)**2+((p.y-r.y)/r.ry)**2<outer**2)return false;
        }
      }
      for(const q of r.points){
        if(q.x<a.x-81||q.x>b.x+81)continue;
        for(const p of points){
          if(Math.abs(q.x-p.x)>=81||Math.abs(q.y-p.y)>=81)continue;
          if((q.x-p.x)**2+(q.y-p.y)**2>=81**2)continue;
          if(r.length-q.d<90&&(r===a&&p.d<90||r===b&&length-p.d<90))continue;
          return false;
        }
      }
    }
    return true;
  }
}
