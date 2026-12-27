// A common vertical profile for all columns keeps crossing branches joined.
// The slope eases from zero on each landing to 30% mid-descent. All local
// y values remain heights above the floor until the projection step.
function deepGrade(z){
  const a=Math.max(0,z-16)*Math.PI/150;
  return 45*(Math.sin(a)-a)/(2*Math.PI);
}
function deepLift([x,y,z]){return [x,y+deepGrade(z),z]}
const deepRamp=`
  float gradePhase(float z){return max(0.,z-16.)*.020943951024;}
  vec3 liftPoint(vec3 p){
    float a=gradePhase(p.z);
    p.y+=7.161972439*(sin(a)-a);
    return p;
  }
  vec3 liftNormal(vec3 n,float z){
    n.z+=.15*(1.-cos(gradePhase(z)))*n.y;
    return n;
  }`;

// One projected canopy for the soil, living leaves, workers and both
// thresholds. A point and its shadow sample exactly the same gap in
// the branches. Coordinates here are the local ones before deepGrade.
const deepSun=`
  uniform highp sampler2D uCanopyMask;
  uniform highp vec4 uSunlight; // replay time, rain, east mouth X, forest
  vec3 sunDirection(){return normalize(vec3(-.43,.83,-.25));}
  float sunExposure(vec3 p){
    if(uSunlight.w<.5)return 0.;
    float side=min(abs(p.x),abs(p.x-uSunlight.z));
    float lip=(1.-smoothstep(66.,113.,side))*(1.-smoothstep(-21.,77.,p.z));
    return mix(1.,lip,smoothstep(-43.,-10.,p.z));
  }
  float sunGap(vec3 p){
    vec3 key=sunDirection();
    vec2 q=p.xz-p.y*key.xz/key.y;
    // Slow branch flex, locked to the same clock as individual leaves.
    vec2 bend=sin(q.yx*.027+uSunlight.x*vec2(.49,.37));
    vec2 uv=(q+2.75*bend)/358.;
    float broad=textureLod(uCanopyMask,vec2(-uv.y,uv.x)*.48+.28,4.2).r;
    // The crowns above the trail sit at different heights. Blend
    // their penumbrae so a single leaflet never cuts a sharp edge.
    float fine=textureLod(uCanopyMask,uv,2.52).r;
    float lace=textureLod(uCanopyMask,vec2(uv.y,-uv.x)*1.85+.37,1.8).r;
    float gap=smoothstep(.21,.91,.47*fine+.30*broad+.23*lace);
    return gap*(1.-.78*uSunlight.y);
  }
  vec3 sunTint(float gap){
    vec3 light=mix(vec3(.851,.929,1.061),vec3(1.142,1.046,.914),gap);
    return light*mix(vec3(1.),vec3(.94,.967,1.),uSunlight.y);
  }
  vec3 sunTint(vec3 p){return sunTint(sunGap(p));}
`;

// A small, tileable transmission plate. Individual leaflets, their
// rachises and larger bent twigs soften through the hardware mip chain.
function deepSunMask(gl){
  const plate=document.createElement('canvas'),n=512;
  plate.width=plate.height=n;
  const c=plate.getContext('2d',{alpha:false});
  c.fillStyle='#fff';c.fillRect(0,0,n,n);
  let seed=904631;
  const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  c.lineCap='round';
  for(let j=0;j<35;j++){
    const x=rnd()*n,y=rnd()*n,angle=rnd()*Math.PI*2,fern=j%3===0;
    const stem=83+rnd()*78,bend=44*(rnd()-.5);
    const blades=fern?12:5;
    const leaf=[];
    for(let i=0;i<blades;i++){
      const t=.16+.81*i/blades,len=(.65+.45*rnd())*(fern?43:65)*(1-.22*t);
      leaf.push({t,len,r:len*(fern?.094:.214),a:.66+.63*rnd()-.36*t});
    }
    for(const dx of [-n,0,n])for(const dy of [-n,0,n]){
      const u=x+dx,v=y+dy;
      if(u< -235||u>n+235||v< -235||v>n+235)continue;
      c.save();c.translate(u,v);c.rotate(angle);
      c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(stem*.47,bend,stem,0);
      c.strokeStyle='#111';c.lineWidth=fern?1.8:4.6;c.stroke();
      c.fillStyle=fern?'#393939dc':'#191919dc';
      for(const {t,len,r,a} of leaf)for(const side of [-1,1]){
        c.save();c.translate(stem*t,2*bend*t*(1-t));c.rotate(side*a);
        c.beginPath();c.moveTo(-2,0);
        c.bezierCurveTo(.26*len,r*1.68,.69*len,r*.95,len,-.42*r);
        c.bezierCurveTo(.53*len,-1.04*r,.32*len,-1.6*r,-2,0);
        c.fill();c.restore();
      }
      c.restore();
    }
  }
  const texture=gl.createTexture();
  gl.activeTexture(gl.TEXTURE6);gl.bindTexture(gl.TEXTURE_2D,texture);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,plate);
  // Blend adjacent texels within each mip. The WebGL default samples
  // nearest neighbours, leaving sharp rectangular patches in soft shade.
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  gl.generateMipmap(gl.TEXTURE_2D);gl.activeTexture(gl.TEXTURE0);
}
function deepSunBinding(gl,program){
  const mask=gl.getUniformLocation(program,'uCanopyMask');
  const state=gl.getUniformLocation(program,'uSunlight');
  const twilightLight=deepNightBinding(gl,program);
  const indoors=[0,0,0,0];
  return sunlight=>{
    twilightLight(sunlight?.twilight);
    gl.uniform1i(mask,6);
    gl.uniform4fv(state,sunlight||indoors);
  };
}

// Camera positions and collision tests are in the cutaway's units, with
// its positive Y axis running into +Z and a vertical Y axis in the tunnel.
function deepCamera(rooms,raised=false){
  const tau=2*Math.PI;
  const difference=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
  const clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
  // Only test path samples near the target. Keep a margin for the crown
  // of each arch and never put the eye beyond an active excavation.
  // A surface trail guides ants but has no tunnel walls. The portal is
  // the only place a sightline can cross between these two open spaces.
  const grove=rooms.some(r=>r.type==='patch');
  const nest=rooms.filter(r=>r.type!=='patch'&&!r.spur);
  const east=nest.find(r=>r.east),water=rooms.find(r=>r.ford?.timber)?.ford;
  const inGate=u=>Math.abs(u)<92||east?.open&&Math.abs(u-east.x)<92;
  const samples=nest.flatMap(r=>r.points.map(p=>({p,r})));
  let taproot;
  let heading,zoom=1,turn=0,height=0,lastId;
  let lastShot=0,boom,look;
  function orbit(dx,dy){
    turn+=dx;
    if(heading!=null)heading+=dx;
    height=clamp(height+dy,-5,5);
  }
  function frame(target,aspect,dt,cinema=0){
    const chamber=target.type!==undefined;
    const {x,y}=target;
    const id=target.parade?-10000-target.parade.trail:chamber?-target.id-1:target.id;
    if(lastId!==id){heading=null;turn=height=0;zoom=1;lastId=id}
    const film=cinema>0;
    if(film!==(lastShot>0)||cinema<lastShot)heading=null;
    if(heading==null)boom=look=undefined;
    const previous=lastShot;lastShot=cinema;
    // One slow sweep and a settling push-in. All motion is indexed to
    // shot time, never to simulation speed or an independent wall clock.
    const seconds=cinema-1;
    const sweep=film?Math.sin(seconds*.159-1.11):0;
    const wide=film ? .5+.5*Math.cos(seconds*.208) : 0;
    const rise=film?1.8*Math.cos(seconds*.193-.25):0;
    function bankView(cx,cz,angle,distance,up,aim,fov){
      // The origin and focus lie in the same convex chamber. Intersect
      // the ray with its inner ellipse before the ceiling falls away.
      const dx=Math.cos(angle),dz=Math.sin(angle);
      const u=(cx-x)/target.rx,v=(cz-y)/target.ry;
      const a=(dx/target.rx)**2+(dz/target.ry)**2;
      const b=u*dx/target.rx+v*dz/target.ry;
      const limit=(Math.sqrt(Math.max(0,b*b+a*(.67-u*u-v*v)))-b)/a;
      const range=Math.min(distance,limit);
      const eye=[cx+dx*range,clamp(up+rise+height,6,20),cz+dz*range];
      const focus=[cx,aim,cz];
      return {eye,focus,vp:deepProjection(deepLift(eye),deepLift(focus),aspect,fov,330)};
    }
    // A seasonal stand is a destination on the trail. The actual crown
    // grows in a gap beside it. Look up from that trail at the new crop.

    // A live establishing shot and an inbound flight. Use the observed
    // trail chosen by the director for this entire take. No resampling
    // the busiest route during a flight, even when two streams cross.
    if(grove&&(target.pulse==='overlook'||target.pulse==='aerial')){
      const portrait=aspect<.8;
      const route=target.trail;
      const trail=route?.type==='patch'&&route.parent===0&&route.known!==false?
        route:rooms.find(r=>r.name==='Piper');
      // Cinema sends zero for reduced motion. Hold a still composition
      // partway through the descent while the colony itself keeps moving.
      const t=film?clamp(seconds/Math.max(9,target.duration||14),0,1):.53;
      const ease=t*t*(3-2*t);
      const flight=.19*t+.81*ease;
      if(target.pulse==='overlook'){
        // Start high over the three-way split. Crane down on the actual
        // arrivals without flying through the root wall at z = -24.
        const approach=deepPoint(trail,176-53*flight);
        const aim=deepPoint(trail,75-27*flight);
        const eye=[approach.x*(.86-.23*flight),117-42*flight,
          Math.min(-91,approach.y-10)];
        const focus=[aim.x*.89,5,Math.min(-40,aim.y-13)];
        return {eye,focus,panorama:true,vp:deepProjection(eye,focus,aspect,portrait?1.32:1.01,330)};
      }
      // Ride the bend from above the foliage to the level of the fern
      // fronds. Average neighboring samples through the curve so the
      // orientation doesn't step between polyline segment headings.
      function center(d){
        const a=deepPoint(trail,d-14),b=deepPoint(trail,d),c=deepPoint(trail,d+14);
        return [(a.x+2*b.x+c.x)/4,(a.y+2*b.y+c.y)/4];
      }
      const d=356-232*flight;
      const [x0,z0]=center(d),[x1,z1]=center(d-(92-51*ease));
      const cross=(10-17*ease)/Math.hypot(x1-x0,z1-z0);
      const eye=[x0+(z1-z0)*cross,110-90*ease,Math.min(-44,z0-(x1-x0)*cross)];
      const focus=[x1,3.2,z1];
      return {eye,focus,panorama:true,vp:deepProjection(eye,focus,aspect,portrait?1.28:1.01,330)};
    }
    if(grove&&target.parade){
      const {trail,at}=target.parade;
      const r=rooms[trail];
      if(r?.type==='patch'&&r.known&&r.open&&Number.isFinite(at)){
        const c=deepPoint(r,at),a=deepPoint(r,at-53),b=deepPoint(r,at+53);
        // Bank across the lanes on wide displays. On phones let the
        // road run up the longer axis, with laden workers approaching.
        const portrait=aspect<.84;
        const heading=Math.atan2(a.y-b.y,a.x-b.x);
        const angle=heading+(portrait?.092:1.124)+turn;
        const reach=(portrait?61:64)*zoom;
        const eye=[c.x+Math.cos(angle)*reach,
          clamp(103*zoom+6*height,34,129),
          Math.min(-55,c.y+Math.sin(angle)*reach)];
        const focus=[c.x,3.1,c.y];
        return {eye,focus,panorama:true,vp:deepProjection(eye,focus,aspect,portrait?1.32:1.04,330)};
      }
    }
    if(target.panorama&&grove){
      // Cruise the actual inbound Piper trail. The camera is on the
      // forest side of the cliff even when orbiting around the workers.
      const piper=rooms.find(r=>r.name==='Piper');
      const portrait=aspect<.8;
      const t=((target.seconds??0)+(portrait?2:39))*.104;
      const goal=deepPoint(piper,112+28*Math.sin(t));
      const angle=.92+turn+.34*Math.sin(t-.54);
      const radius=(portrait?98:113)*zoom;
      const eye=[goal.x-radius*Math.cos(angle),
        clamp((portrait?67:76)*zoom+5*height+11*Math.sin(t+.7),42,115),
        Math.min(-46,goal.y-16,goal.y-radius*Math.sin(angle))];
      const focus=[goal.x,3,goal.y];
      return {eye,focus,panorama:true,vp:deepProjection(eye,focus,aspect,portrait?1.21:.91,330)};
    }
    if(target.cup){
      const {x:cx,z:cz,size}=target.cup;
      // Approach Inga from the clear center of the trail. A tall
      // trunk stands just beyond the back rim on the east side.
      const inga=target.name==='Inga';
      const angle=inga?Math.atan2(y-cz,x-cx)+.84*Math.sin(turn):1.3+turn;
      const dist=(aspect<.8?26:22)*size*(inga?Math.min(1.24,zoom):zoom);
      if(target.type==='garden'){
        const inward=Math.atan2(y-cz,x-cx)+.35+.86*Math.sin(turn);
        return bankView(cx,cz,inward,Math.max(15,dist),14,2.6,aspect<.8?1.44:1.08);
      }
      const eye=[cx+dist*Math.cos(angle),(inga?18:13)*size+height,cz+dist*Math.sin(angle)];
      const focus=[cx,3*size,cz];
      return {eye,focus,vp:deepProjection(eye,focus,aspect,aspect<.8?1.47:1.12,330)};
    }
    if(target.bridge&&water){
      const portrait=aspect<.8;
      const a=water.angle+Math.PI+(portrait?.14:.95)+turn+sweep*.21;
      const range=(portrait?89:74)*zoom;
      const eye=[water.x+range*Math.cos(a),height+rise+(portrait?42:33)*zoom,water.y+range*Math.sin(a)];
      const focus=[water.x,2.5,water.y];
      return {eye,focus,vp:deepProjection(eye,focus,aspect,portrait?1.43:1.13,330)};
    }
    if(target.queue){
      // Look back from over the water. Keep the head of the line low
      // in frame so the bends and the approaching traffic remain visible.
      const a=target.angle,angle=a+turn+(aspect<.8 ? -.32 : .42);
      const back=aspect<.8?13:17;
      const focus=[x-back*Math.cos(a),4,y-back*Math.sin(a)];
      const range=(aspect<.8?51:43)*zoom;
      const eye=[focus[0]+range*Math.cos(angle),height+(aspect<.8?36:27)*zoom,focus[2]+range*Math.sin(angle)];
      return {eye,focus,vp:deepProjection(eye,focus,aspect,aspect<.8?1.37:1.05,330)};
    }
    if(target.huskCenter){
      const {angle}=target,portrait=aspect<.8;
      const dx=-Math.sin(angle),dz=Math.cos(angle);
      const focus=[x+6*dx,6,y+6*dz];
      const a=angle-Math.PI*.5+(portrait?.99:.14)+turn;
      const d=zoom*(portrait?54:40);
      const eye=[focus[0]+d*Math.cos(a),clamp((portrait?60:41)*zoom+height,8,88),focus[2]+d*Math.sin(a)];
      return {eye,focus,vp:deepProjection(eye,focus,aspect,portrait?1.35:1.08,330)};
    }
    if(target.cathedral){
      const portrait=aspect<.8,span=zoom*(portrait?73:53);
      const a=.81*Math.sin(turn)+(portrait?.014:.095);
      const eye=[x-102+span*Math.cos(a),clamp(7+height,5,23),y+span*Math.sin(a)];
      const focus=[x-102,19,y];
      return {eye,focus,vp:deepProjection(deepLift(eye),deepLift(focus),aspect,portrait?1.24:1.03,330)};
    }
    if(target.shelf){
      const side=Math.sign(x-target.points[0].x)||1;
      const portrait=aspect<.8;
      // Keep the visitor inside the ellipse as the camera sweeps the bays.
      return bankView(x+side*.78*target.rx,y,(side>0?Math.PI:0)+
        .64*Math.sin(turn)-side*.11,zoom*(portrait?81:47),12,8,portrait?1.37:1.02);
    }
    if(target.seedlings){
      const portrait=aspect<.95;
      const bed=target.shoots.clusters[0];
      const focus=[portrait?bed.x:x,4,bed.y-2];
      const angle=turn+(portrait?.27:.12);
      const range=zoom*(portrait?24:Math.max(33,49/aspect));
      const eye=[focus[0]+range*Math.sin(angle),height+rise+(portrait?7:10),focus[2]+range*Math.cos(angle)];
      return {eye,focus,vp:deepProjection(eye,focus,aspect,portrait?1.26:1.07,330)};
    }
    if(target.type==='patch'&&target.flushes){
      const {yaw}=deepStand(rooms.filter(r=>r.type==='patch'),target);
      const cx=x+56*Math.cos(yaw),cz=y+56*Math.sin(yaw);
      const angle=yaw+Math.PI+turn+.13+.27*sweep;
      const range=zoom*(aspect<.8?123:96)*(1+.13*wide);
      const platform=raised?deepButtress(x,y):0;
      const eye=[cx+range*Math.cos(angle),platform+13+height+rise,cz+range*Math.sin(angle)];
      const focus=[cx,platform+40,cz];
      return {eye,focus,crown:target,vp:deepProjection(eye,focus,aspect,aspect<.8?1.39:1.1,330)};
    }
    if(target.id===76&&target.type==='junction'&&rooms.length>216&&typeof deepTaproot==='function'){
      taproot??=deepTaproot(rooms);
      if(taproot?.scale){
        // Rotate around the open aisle, never behind the root.
        const portrait=aspect<.8,angle=taproot.angle+turn+.19*sweep;
        const dx=Math.cos(angle),dz=Math.sin(angle);
        const span=Math.hypot(taproot.x-x,taproot.z-y)*.81;
        const range=clamp(span-zoom*(portrait?46:36),-17,17);
        const eye=[x+dx*range,clamp(10+rise+height,6,20),y+dz*range];
        const focus=[x+dx*span,15,y+dz*span];
        return {eye,focus,vp:deepProjection(deepLift(eye),deepLift(focus),aspect,portrait?1.35:1.07,330)};
      }
    }
    if(raised&&target.id===78&&target.type==='garden'&&!target.culture&&!target.cup){
      // Stay inside the aisle. Close in on the gills as the lens zooms.
      const portrait=aspect<.8;
      const a=turn+(portrait?-.27:-.12)+.16*sweep;
      const dx=Math.cos(a),dz=Math.sin(a);
      const dist=clamp((portrait?67:99)*zoom,31,105);
      const span=portrait?80:56;
      const center=portrait?-11:-7;
      const focus=[x+span*dx,26+Math.max(0,60-dist)*.24,y+center+span*.54*(dz+(portrait?.27:.12))];
      const eye=[x+(span-dist)*dx,clamp(height+rise+10,7,20),y+center+(span*.54-dist)*dz+span*.54*(portrait?.27:.12)];
      return {eye,focus,vp:deepProjection(deepLift(eye),deepLift(focus),aspect,portrait?1.25:1.07,330)};
    }
    const bed=target.culture||(target.working?target.bed:null);
    if(bed){
      // Both the visitor and the worker face the same bank. Stay on
      // the aisle side so turning cannot put the camera in the wall.
      const room=rooms[bed.room];
      const angle=Math.atan2(room.y-bed.y,room.x-bed.x)+.44+.88*Math.sin(turn);
      const distance=clamp(zoom*(aspect<.8?29:24),20,40);
      const eye=[bed.x+distance*Math.cos(angle),clamp(13+height,8,19),bed.y+distance*Math.sin(angle)];
      const focus=[bed.x+.02*(room.x-bed.x),4,bed.y+.02*(room.y-bed.y)];
      return {eye,focus,vp:deepProjection(deepLift(eye),deepLift(focus),aspect,aspect<.8?1.38:1.09,330)};
    }
    if(target.comb){
      const [u,v]=target.comb;
      return bankView(x+u+2,y+v+2,Math.atan2(-v,-u)+turn-.32,
        zoom*(aspect<.8?47:39),15,6,aspect<.8?1.32:1.02);
    }
    if(target.cradle){
      // The brood queue advances as older occupants leave. Look out
      // from the aisle towards this egg's actual bank and current slot.
      const {x:dx,z:dz}=target.cradle,cx=x+dx,cz=y+dz;
      const angle=Math.atan2(-dz,-dx)+turn-.29;
      const range=(aspect<.8?38:31)*zoom;
      if(film)return {...bankView(cx,cz,angle+.22*sweep,range*(.92+.15*wide),13,3,
        aspect<.8?1.23:.93),cradle:true};
      const eye=[cx+range*Math.cos(angle),14+height,cz+range*Math.sin(angle)];
      const focus=[cx,3,cz];
      return {eye,focus,cradle:true,vp:deepProjection(deepLift(eye),deepLift(focus),aspect,aspect<.8?1.23:.93,330)};
    }
    if(target.queen){
      // Face the clutch just behind the queen. A tracked courier returns
      // to normal pursuit geometry, including the narrow chamber exit.
      const cx=x-.27*target.rx-8;
      if(film){
        // From the aisle, keep the clutch and the queen's head together
        // in portrait, then open out to her broadside on a wide display.
        const portrait=aspect<.8;
        return bankView(cx,y,(portrait ? .76 : 1.55)+turn+.255*sweep,
          zoom*(portrait?52:41)*(1+.16*wide),16,4,portrait?1.42:.91);
      }
      const range=(aspect<.8?58:43)*zoom,angle=1.782+turn;
      const eye=[cx+range*Math.cos(angle),17+height,y+range*Math.sin(angle)];
      const focus=[cx,4,y];
      return {eye,focus,vp:deepProjection(deepLift(eye),deepLift(focus),aspect,aspect<.8?1.34:.84,330)};
    }
    if(target.job==='clearer'&&target.dig>=0){
      const a=target.angle+Math.sign(Math.sin(target.angle))*1.26+turn;
      const distance=(aspect<.8?26:22)*zoom;
      const eye=[x+Math.cos(a)*distance,clamp(15+height,8,21),y+Math.sin(a)*distance];
      const focus=[x,1.65,y];
      return {eye,focus,vp:deepProjection(eye,focus,aspect,aspect<.8?1.36:1.06,330)};
    }
    if(target.east&&target.open){
      // Outside the east lip, looking inward at the traffic split.
      // Retain an ordinary orbit at close quarters inside the mouth.
      const swivel=turn+.15*sweep;
      const ray=Math.PI*-.5+swivel;
      const t=clamp((Math.cos(swivel)-.3)/.45,0,1),outside=t*t*(3-2*t);
      const boom=zoom*(28+outside*(aspect<.8?98:94));
      const eye=[x+boom*Math.cos(ray),14+height+rise-4*outside,y+boom*Math.sin(ray)];
      const focus=[x,9+15*outside,-19*outside];
      return {eye,focus,vp:deepProjection(deepLift(eye),deepLift(focus),aspect,aspect<.8?1.43:1.15,330)};
    }
    if(water&&target.cargo==='twig'){
      // See the fork held across both mandibles. Avoid an end-on view
      // when a builder pivots at the paid edge of the floating deck.
      const a=target.angle+Math.PI+.42+turn+.14*sweep;
      const range=(aspect<.8?48:30)*zoom;
      const lift=deepDeckHeight(water,x,y);
      const eye=[x+Math.cos(a)*range,15+height+rise+lift,y+Math.sin(a)*range];
      const focus=[x+Math.cos(target.angle)*3,3.8+lift,y+Math.sin(target.angle)*3];
      return {eye,focus,vp:deepProjection(eye,focus,aspect,aspect<.8?1.52:1.12,330)};
    }
    const digging=target.dig>=0;
    const light=grove?clamp((-y-4)/44,0,1):0;
    const deck=water&&!chamber?deepDeckHeight(water,x,y):0;
    // Offset the camera along the bend even when a shoulder orbit puts
    // the eye outside the root. The worker always sets the local horizon.
    function liftBoom(eye,focus){
      if(!raised||y> -950)return;
      const h=deepButtress(x,y);
      if(!h&&deepButtress(eye[0],eye[2])===0)return;
      const z=eye[2],dz=z-y;
      const floor=deepButtress(eye[0],z);
      const tangent=h+dz*deepButtressSlope(x,y);
      eye[1]=Math.max(eye[1]+tangent,floor+4);
      focus[1]+=h;
    }
    const radius=target.minim?(aspect<.8?26:20):digging?19:chamber?Math.min(target.ry*.78,58):
      aspect<.8?35-3*light:28-2*light;
    const wanted=film?zoom*radius*(chamber?1.02+.19*wide:1+.14*wide):zoom*radius;
    const near=nest.filter(r=>r.open&&Math.abs(r.x-x)<r.rx+95&&Math.abs(r.y-y)<r.ry+95);
    const line=samples.filter(({p,r})=>Math.abs(p.x-x)<105&&Math.abs(p.y-y)<105&&
      (r.open||p.d<=r.progress*r.length));
    function clear(cx,cy){
      if(grove){
        if((cy<-24)!==(y<-24)){
          const across=x+(cx-x)*(-24-y)/(cy-y);
          if(!inGate(across))return false;
        }
        if(cy<-24)return true;
        if(cy<0&&inGate(cx))return true;
      }
      for(const r of near)if(((cx-r.x)/r.rx)**2+((cy-r.y)/r.ry)**2<(film ? .84 : .69))return true;
      for(const {p} of line)if((cx-p.x)**2+(cy-p.y)**2<18.8**2)return true;
      return false;
    }
    function reach(a){
      const u=Math.cos(a),v=Math.sin(a);
      if(grove&&y+wanted<-24)return wanted;
      // A lane can briefly graze the lip as it enters a chamber.
      // Start outside the body radius so the eye never flips through
      // the worker while seeking a safe shoulder.
      for(let d=film?8:2;d<wanted;d+=2)if(!clear(x+d*u,y+d*v))return d-2;
      if(!clear(x+wanted*u,y+wanted*v))return Math.max(0,wanted-2);
      return wanted;
    }
    if(film&&chamber){
      // A wide crane shot crosses the central aisle. Keep the camera in
      // the same navigable volume as manual inspection, even at the gate.
      const angle=Math.PI*.53+turn+.37*sweep;
      if(target.type!=='patch')return bankView(x,y,angle,wanted,18,4.5,aspect<.8?1.47:1.19);
      const range=reach(angle);
      const eye=[x+Math.cos(angle)*range,clamp(18+rise+height,9,20),y+Math.sin(angle)*range];
      const focus=[x,4.5,y];
      return {eye,focus,vp:deepProjection(deepLift(eye),deepLift(focus),aspect,aspect<.8?1.47:1.19,grove?330:210)};
    }
    // Look along the inbound trail so the face of the cutting and the
    // approaching arch remain visible together.
    const shoulder=grove&&target.cargo==='leaf'?.6-1.24*clamp((35-y)/60,0,1):.6+.25*light;
    const ideal=(chamber?Math.PI*.56:target.angle+Math.PI+(digging?-1.32:shoulder))+turn+.155*sweep;
    // Prefer a clear three-quarter view. On a bend, slide towards the
    // passage center instead of letting the camera pass through the bank.
    let best=-Infinity,aim=ideal;
    for(let i=-12;i<12;i++){
      const yaw=ideal+tau*i/24;
      const range=reach(yaw);
      const score=range-1.05*Math.abs(i)-(heading==null?0:1.6*Math.abs(difference(yaw,heading)));
      if(score>best){best=score;aim=yaw}
    }
    if(heading==null)heading=aim;
    if(film){
      // Rate-limit pursuit through turns. The boom retracts immediately
      // at a wall but returns to its full length slowly after a bend.
      const step=clamp(cinema-previous,0,.1);
      const ease=1-Math.exp(-step*4.5);
      heading+=clamp(difference(aim,heading)*ease,-1.17*step,1.17*step);
      let space=reach(heading);
      if(space<8){
        // When turning into the near wall, use the nearest safe angle
        // instead of spinning all the way to the preferred shoulder.
        const sign=difference(aim,heading)>=0?1:-1;
        for(let j=1;j<=64&&space<8;j++){
          for(const side of [sign,-sign]){
            const candidate=heading+side*j*tau/128;
            const room=reach(candidate);
            if(room>=8){heading=candidate;space=room;break}
          }
        }
      }
      space=Math.max(8,space);
      boom=boom==null?space:Math.min(space,boom+(space-boom)*ease);
      const leaf=target.cargo==='leaf';
      const aimHeight=deck+(leaf?6.4-light:3.4);
      look=look==null?aimHeight:look+(aimHeight-look)*ease;
      const eye=[x+Math.cos(heading)*boom,deck+clamp(10.4+rise*.63-2.4*light+height,5,15),
        y+Math.sin(heading)*boom];
      const focus=[x,look,y];
      liftBoom(eye,focus);
      return {eye,focus,vp:deepProjection(deepLift(eye),deepLift(focus),aspect,aspect<.8?1.42:1.12,grove?330:210)};
    }
    // Endpoint scatter can reverse an ant in a single tick at the gate.
    // Ease the pursuit angle through the bend without lagging her position.
    const step=difference(aim,heading)*(1-Math.exp(-dt*8));
    const limit=grove&&dt<1&&y<55?dt*1.85:tau;
    heading+=clamp(step,-limit,limit);
    if(reach(heading)<13)heading=aim;
    const range=Math.max(6,reach(heading));
    const eye=[x+Math.cos(heading)*range,deck+clamp((target.minim?7:chamber?16:10-2.5*light)+height,5,17),y+Math.sin(heading)*range];
    const focus=[x,deck+(target.minim?2.3:chamber?5:target.cargo==='leaf'?6-light:3.4),y];
    liftBoom(eye,focus);
    const fov=aspect<.8?1.42:1.12;
    return {eye,focus,vp:deepProjection(deepLift(eye),deepLift(focus),aspect,fov,grove?330:210)};
  }
  return {frame,orbit,zoom:k=>{zoom=clamp(zoom/k,.56,1.48)}};
}

function deepProjection(eye,focus,aspect,fov,far=210){
  const normalize=v=>{const n=Math.hypot(...v);return v.map(k=>k/n)};
  const back=normalize(eye.map((v,i)=>v-focus[i]));
  const right=normalize([back[2],0,-back[0]]);
  const up=[back[1]*right[2],back[2]*right[0]-back[0]*right[2],-back[1]*right[0]];
  const dot=v=>v.reduce((sum,x,i)=>sum+eye[i]*x,0);
  const near=.35,f=1/Math.tan(fov/2);
  const result=new Float32Array(16);
  for(let i=0;i<4;i++){
    result[4*i]=(i===3?-dot(right):right[i])*f/aspect;
    result[4*i+1]=(i===3?-dot(up):up[i])*f;
    result[4*i+3]=i===3?dot(back):-back[i];
    result[4*i+2]=(result[4*i+3]*(far+near)-(i===3?2*far*near:0))/(far-near);
  }
  return result;
}

function deepLens(canvas,rooms,packed=false,cistern=null,split=null,raised=false){
  const gl=(rooms.some(r=>r.type==='patch')&&canvas.getContext('webgl2',{alpha:false,antialias:true,stencil:true}))||
    canvas.getContext('webgl2',{alpha:false,antialias:true});
  if(!gl)throw Error('WebGL 2 unavailable');
  const nest=rooms.filter(r=>r.type!=='patch'&&!r.spur),grove=nest.length!==rooms.length;
  const camera=deepCamera(rooms,raised),cave=deepCave(gl,nest,grove),props=deepFurnish(gl,nest,cistern,rooms[cistern?.source],split?.basins.map(cup=>({room:rooms[cup.source],cup})));
  const ford=rooms.find(r=>r.ford?.timber)?.ford;
  const bridge=ford?deepBridge(gl,ford,rooms.some(r=>r.east)):null;
  const spoil=deepSpoil(gl,nest),rig=deepRig(gl,nest,grove,packed,ford,raised);
  const weather=rooms.some(r=>r.ford)?deepWeather(gl,rooms):null;
  const geode=deepGeode(gl,nest),veil=raised?deepVeil(gl,nest):null;
  const salt=deepSalt(gl,nest);
  const cathedral=raised?deepCathedral(gl,nest):null;
  let fireflies;
  const logs=grove?deepDeadwood(rooms):null;
  const outside=grove?[deepCanopy(gl,rooms),deepMouth(gl,nest.find(r=>r.east)),deepLoam(gl,rooms,split),deepForestFloor(gl,logs),deepFlora(gl,rooms,logs.pieces,raised)]:[];
  if(raised)outside.push(deepRoot(gl,rooms));
  if(rooms[217]?.narrows)outside.push(deepHusk(gl,rooms));
  if(rooms.some(r=>r.shoots))outside.push(deepSprouts(gl,rooms));
  deepSunMask(gl);
  const rain=rooms.find(r=>r.ford)?.ford,east=nest.find(r=>r.east);
  const observer=deepWalkEye(rooms,raised);
  let frame,active=camera;
  function draw(target,ants,time,dt,cinema=0,walking=false,sky='day'){
    const w=canvas.width,h=canvas.height;
    active=walking?observer:camera;
    frame={...active.frame(target,w/h,dt,cinema),time,ants,culture:target.culture||(target.working?target.bed:null),tracked:walking?0:target.type?null:target.id};
    frame.sunlight=[time,rain?.level||0,east?.open?east.x:0,grove?1:0];
    frame.twilight=frame.sunlight.twilight=deepTwilight(sky,time);
    const glowing=grove&&frame.eye[2]<110&&(frame.twilight[0]||frame.twilight[1]);
    if(glowing){
      fireflies??=deepFireflies(gl,rooms);
      fireflies.light?.(frame);
    }
    gl.viewport(0,0,w,h);
    gl.clearColor(.066,.038,.029,1);
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    // The forest and galleries share a camera, depth buffer and worker pass.
    if(frame.eye[2]<310)for(const draw of outside)draw(frame);
    if(!grove||frame.eye[2]>-354){cave(frame);salt(frame);props(frame);spoil(frame)}
    else if(cistern)props(frame);
    bridge?.(frame);rig(frame);geode(frame);veil?.(frame);cathedral?.(frame);
    weather?.(frame);
    if(glowing)fireflies(frame);
  }
  function pick(clientX,clientY){
    if(!frame)return;
    const {vp,eye}=frame,box=canvas.getBoundingClientRect();
    let best=Infinity,id;
    for(const a of rig.visible){
      // Project the rendered thorax, ignoring ants behind the camera.
      const point=[a.x,2.1+deepGrade(a.y)+(raised?deepButtress(a.x,a.y):0)+(ford?deepDeckHeight(ford,a.x,a.y):0),a.y,1];
      const axis=j=>point.reduce((s,x,i)=>s+x*vp[4*i+j],0);
      const depth=axis(3);
      if(depth<1||depth>(frame.panorama?236:148))continue;
      const dx=clientX-box.left-(1+axis(0)/depth)*box.width*.5;
      const dy=clientY-box.top-(1-axis(1)/depth)*box.height*.5;
      const distance=Math.hypot(dx,dy);
      if(distance>Math.max(14,2.4*box.height*vp[5]/depth)||distance>=best)continue;
      // A farther passage can project over solid soil. Reject a sightline
      // that crosses the bank even when the worker passed frustum culling.
      const n=Math.ceil(depth/5);
      let clear=true;
      for(let i=1;i<n&&clear;i++){
        const x=eye[0]+(a.x-eye[0])*i/n,z=eye[2]+(a.y-eye[2])*i/n;
        clear=grove&&z< -24||nest.some(r=>(r.open&&((x-r.x)/r.rx)**2+((z-r.y)/r.ry)**2<1)||
          (r.progress>0&&r.points.some(p=>p.d<=r.progress*r.length&&(p.x-x)**2+(p.y-z)**2<23**2)));
      }
      if(clear){best=distance;id=a.id}
    }
    return id;
  }
  return {draw,pick,ready:Promise.resolve(rig.ready),orbit:(x,y)=>active.orbit(x,y),zoom:k=>active.zoom(k),centerWalk:observer.reset};
}
