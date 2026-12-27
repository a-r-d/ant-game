// Each excavated passage has one centerline, shared by the illustrator,
// the route planner, the survey map and the pursuit camera.
function deepLayout(seed=2027,grove=false,fork=false,range=false,giant=false){
  if(giant)range=true;
  if(range){grove=true;fork=false}
  let state=seed>>>0;
  function jitter(n){
    state=(Math.imul(state,1664525)+1013904223)>>>0;
    return n*(state/2147483648-1);
  }
  const rooms=[];
  function add(parent,level,type,x,y,rx,ry,open){
    const id=rooms.length,points=[];
    let length=0;
    if(parent>=0){
      const {x:u,y:v}=rooms[parent];
      const dx=x-u,dy=y-v;
      const stem=type==='junction',fan=level===1&&stem;
      const meander=jitter(stem?72:60);
      const a=fan?(Math.abs(dx)>850 ? .51 : .18):stem?.18:.28;
      const b=fan?.94:stem?.8:.77;
      const high=type==='patch'&&parent===0&&y<-700;
      const x1=high?-100:u+dx*a+(stem&&!fan?meander:0);
      const y1=high?-500:v+dy*(fan?.02:.25)+(stem?0:meander);
      const x2=u+dx*b-(stem&&!fan?meander*.8:0);
      const y2=high?-670:v+dy*(fan?.22:.78)-(stem?0:meander*.7);
      const count=Math.ceil(Math.hypot(dx,dy)/8);
      for(let i=0;i<=count;i++){
        const t=i/count,s=1-t,w=Math.sin(t*Math.PI);
        const bend=7*w*Math.sin(t*10+id);
        const px=u*s**3+3*x1*s*s*t+3*x2*s*t*t+x*t**3+(stem?bend:0);
        const py=v*s**3+3*y1*s*s*t+3*y2*s*t*t+y*t**3+(stem?0:bend);
        if(i)length+=Math.hypot(px-points[i-1].x,py-points[i-1].y);
        points.push({x:px,y:py,d:length});
      }
    }else points.push({x,y,d:0});
    rooms.push({id,parent,level,type,x,y,rx,ry,open,progress:+open,length,points});
    return id;
  }
  add(-1,0,'gate',0,0,108,52,true);
  const types=['store','garden','nursery','waste'];
  const banks=giant?6:4,levels=giant?12:8,openLevels=giant?8:5;
  for(let column=0;column<banks;column++){
    let parent=0;
    const spine=(column-(banks-1)/2)*990;
    for(let level=1;level<=levels;level++){
      const x=spine+Math.sin(level*1.48+column*4)*68+jitter(44);
      const y=270+300*(level-1)+(column%2?44:-24)+jitter(29);
      parent=add(parent,level,'junction',x,y,62+jitter(14),43+jitter(8),level<=openLevels+1);
      for(let i=0;i<2;i++){
        const type=types[(column+(level-1)*2+i)%4];
        const xx=spine+(i?1:-1)*(313+jitter(31))+jitter(14);
        const yy=Math.max(level>1?rooms[rooms.length-3].y+195:0,
          y+(i?1:-1)*(level%2?66:-65)+jitter(29));
        add(parent,level,type,xx,yy,124+jitter(20),69+jitter(13),level<=openLevels);
      }
    }
  }
  const firstStand=rooms.length;
  if(grove){
    // The first two trails diverge at the mouth. The last runs high
    // above Piper. Keep the original underground room indices stable.
    for(const [name,x,y,capacity] of [['Piper',-420,-285,24],['Inga',650,-565,92],['Cacao',-890,-800,164]]){
      const r=rooms[add(0,0,'patch',x,y,60,45,true)];
      const known=name==='Piper';
      Object.assign(r,{name,capacity:fork&&!known?null:giant?capacity*2:capacity,known,crossed:0});
    }
  }
  // Beyond the first stands, a trail starts at an older stand. Keep all
  // new edges after the original grove to preserve its seeded geometry.
  if(range){
    // Store parents as offsets from Piper so both maps keep their full
    // underground graph contiguous before the surface trails.
    const branches=[
      [0,'Guava',-989,-375,640],[1,'Cassia',1190,-389,704],
      [2,'Cecropia',-567,-1350,768],[1,'Mango',610,-1290,800],
      [2,'Fig',-1490,-1080,840],[3,'Avocado',-1760,-482,880],
      [4,'Hibiscus',1730,-847,960],[5,'Kapok',0,-1700,1024],
    ];
    for(const [parent,name,x,y,capacity] of branches){
      const r=rooms[add(firstStand+parent,0,'patch',x,y,60,45,true)];
      Object.assign(r,{name,capacity:giant?capacity*2.5:capacity,known:false,crossed:0});
    }
  }
  return rooms;
}

// A survey reads a fixed stand, independent of dispatch order, elapsed
// time or the colony's random stream. Disjoint dry ranges leave at least
// one viable stand. null means unseen, while a reported zero is final.
function deepPatchYield(seed,room){
  const season=Math.imul(seed,0x9e3779b9)>>>24;
  if(room.name==='Inga')return season>=192?0:1+((Math.imul(seed,0x85ebca6b)>>>0)%112);
  return season<48?0:116+((Math.imul(seed,0x27d4eb2d)>>>0)%104);
}

// Before a survey the canopy is unexplored. A stripped plant keeps
// its woody scaffold. The worker’s count becomes public only at home.
function deepCrown(r){
  return r.capacity===null?24:r.capacity?Math.ceil(24*r.stock/r.capacity):0;
}

function deepPoint(room,distance){
  const {points,length}=room;
  if(!length)return {x:room.x,y:room.y,angle:0};
  const d=Math.min(length,Math.max(0,distance));
  let lo=0,hi=points.length-1;
  while(hi-lo>1){
    const mid=(lo+hi)>>1;
    if(points[mid].d<=d)lo=mid;
    else hi=mid;
  }
  const a=points[lo],b=points[hi],k=(d-a.d)/(b.d-a.d);
  return {x:a.x+(b.x-a.x)*k,y:a.y+(b.y-a.y)*k,angle:Math.atan2(b.y-a.y,b.x-a.x)};
}

function deepBankName(room,giant){
  const names=giant?['Far west','West','Inner west','Inner east','East','Far east']:
    ['West','Inner west','Inner east','East'];
  return names[Math.floor((room.id-1)/(giant?36:24))];
}
