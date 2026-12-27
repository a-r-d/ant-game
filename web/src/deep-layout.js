// Each excavated passage has one centerline, shared by the illustrator,
// the route planner, the survey map and the pursuit camera.
function deepLayout(seed=2027,grove=false,fork=false,range=false,giant=false,wild=false){
  if(wild)giant=true;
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
  if(wild)deepWildNest(rooms,seed);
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

// A second stream sculpts only the buried tree. All stand surveys,
// surface trails, room identities and parent relationships survive.
function deepWildNest(rooms,seed){
  let state=(seed^0xa534b4ac)>>>0;
  function pick(lo,hi){
    state=Math.imul(state,1664525)+1013904223>>>0;
    return lo+(hi-lo)*state/4294967296;
  }
  const clamp=(v,lo,hi)=>Math.min(hi,Math.max(lo,v));
  const bounds=new Map();
  // Sample smooth cubic arcs densely enough for both the soil union
  // and the length table used by a walking worker.
  function route(r,segments){
    const from=rooms[r.parent];
    let u=from.x,v=from.y,length=0;
    let l=u,h=u,t=v,b=v;
    const points=[{x:u,y:v,d:0}];
    for(const [ax,ay,bx,by,x,y] of segments){
      const n=Math.ceil(Math.max(Math.hypot(ax-u,ay-v),Math.hypot(bx-ax,by-ay),Math.hypot(x-bx,y-by))*3/8);
      for(let i=1;i<=n;i++){
        const k=i/n,s=1-k;
        const X=u*s**3+3*ax*s*s*k+3*bx*s*k*k+x*k**3;
        const Y=v*s**3+3*ay*s*s*k+3*by*s*k*k+y*k**3;
        const prev=points[points.length-1];
        length+=Math.hypot(X-prev.x,Y-prev.y);
        points.push({x:X,y:Y,d:length});
        l=Math.min(l,X);h=Math.max(h,X);t=Math.min(t,Y);b=Math.max(b,Y);
      }
      u=x;v=y;
    }
    r.points=points;r.length=length;
    bounds.set(r,{l,h,t,b});
  }
  // The inner, middle and outer gallery leave the gate at separate
  // angles. Each bends down into its bank below the crossing above.
  function fan(r,col){
    const side=Math.sign(r.x),y=r.y;
    if(col===2||col===3){
      route(r,[[side*46,134,side*69,210,side*130,245],
        [side*191,280,r.x,271,r.x,y]]);
    }else if(col===1||col===4){
      route(r,[[side*225,173,side*468,160,side*822,194],
        [side*1060,217,r.x,136,r.x,y]]);
    }else{
      route(r,[[side*481,6,side*1370,67,side*1810,97],
        [side*2080,115,r.x,94,r.x,y]]);
    }
  }
  // Test the padded envelopes of rooms, and the actual sampled
  // centerlines, against each other before accepting a new branch.
  function intrudes(r,path){
    const box=bounds.get(path),w=1.15*r.rx+40,h=1.15*r.ry+40;
    if(r.x+w<box.l||r.x-w>box.h||r.y+h<box.t||r.y-h>box.b)return false;
    return path.points.some(p=>((p.x-r.x)/w)**2+((p.y-r.y)/h)**2<1);
  }
  function clear(r,placed){
    const a=bounds.get(r);
    for(const q of placed){
      const dx=(r.x-q.x)/(1.16*(r.rx+q.rx)+12),dy=(r.y-q.y)/(1.16*(r.ry+q.ry)+12);
      if(dx*dx+dy*dy<1||intrudes(r,q)||r.parent!==q.id&&intrudes(q,r))return false;
      const b=bounds.get(q);
      if(a.h+73<b.l||b.h+73<a.l||a.b+73<b.t||b.b+73<a.t)continue;
      const shared=r.parent===q.id||r.parent===q.parent;
      for(const p of r.points){
        if(p.x+73<b.l||p.x-73>b.h||p.y+73<b.t||p.y-73>b.b)continue;
        for(const o of q.points){
          if((p.x-o.x)**2+(p.y-o.y)**2>=73**2)continue;
          // Overlap is intentional only inside the common throat.
          if(!shared||p.d>90||(r.parent===q.id?q.length-o.d:o.d)>90)return false;
        }
      }
    }
    return true;
  }
  for(let col=0;col<6;col++){
    const center=(col-2.5)*990;
    const bank=rooms.slice(1+36*col,37+36*col);
    const stems=bank.filter(r=>r.type==='junction');
    const phase=pick(0,6.28),freq=pick(1.08,1.79);
    const first=pick(392,463),last=pick(3450,3610);
    const gaps=stems.slice(1).map(()=>pick(.69,1.35));
    const sum=gaps.reduce((a,b)=>a+b);
    // Rarely a large meander crowds out a chamber. Reduce just this
    // bank's swing and retry, keeping the wide gaps along other shafts.
    for(let attempt=0;attempt<5;attempt++){
      const swing=1-attempt*.25;
      let y=first;
      for(const [i,r] of stems.entries()){
        if(i)y+=(last-first)*((1-swing)/11+swing*gaps[i-1]/sum);
        r.x=center+swing*(Math.sin(i*freq+phase)*129+pick(-34,34));
        r.y=y;r.rx=pick(53,80);r.ry=pick(37,54);
        if(i===0)fan(r,col);
        else{
          const q=stems[i-1],dy=y-q.y;
          const bend=pick(-126,126)*swing;
          const shift=x=>clamp(x,center-208,center+208);
          route(r,[[shift(q.x+bend),q.y+dy*.39,shift(r.x-bend*.78),y-dy*.43,r.x,y]]);
        }
      }
      const placed=stems.slice();
      for(const r of bank){
        if(r.type==='junction')continue;
        const q=rooms[r.parent],side=r.id%3===2?-1:1;
        for(let j=0;j<36;j++){
          const f=swing*(1-j/35);
          r.rx=pick(98,146);r.ry=pick(53,85);
          const offset=clamp(301+pick(-69,68)*f+(q.x-center)*side*.31,
            Math.max(228,(q.x-center)*side+209),477-1.16*r.rx);
          r.x=center+side*offset;
          r.y=clamp(q.y+pick(-177,177)*f,375,3700);
          const dx=r.x-q.x,dy=r.y-q.y;
          const bend=pick(-135,135)*f;
          route(r,[[q.x+.38*dx,q.y+.21*dy+bend,r.x-.35*dx,r.y-.12*dy-bend*.69,r.x,r.y]]);
          if(clear(r,placed)){placed.push(r);break}
        }
      }
      if(placed.length===bank.length)break;
    }
  }
}
