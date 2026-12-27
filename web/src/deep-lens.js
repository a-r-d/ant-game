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

// Camera positions and collision tests are in the cutaway's units, with
// its positive Y axis running into +Z and a vertical Y axis in the tunnel.
function deepCamera(rooms){
  const tau=2*Math.PI;
  const difference=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
  const clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
  // Only test path samples near the target. Keep a margin for the crown
  // of each arch and never put the eye beyond an active excavation.
  // A surface trail guides ants but has no tunnel walls. The portal is
  // the only place a sightline can cross between these two open spaces.
  const grove=rooms.some(r=>r.type==='patch');
  const nest=rooms.filter(r=>r.type!=='patch');
  const samples=nest.flatMap(r=>r.points.map(p=>({p,r})));
  let heading,zoom=1,turn=0,height=0,lastId;
  function orbit(dx,dy){
    turn+=dx;
    if(heading!=null)heading+=dx;
    height=clamp(height+dy,-5,5);
  }
  function frame(target,aspect,dt){
    const chamber=target.type!==undefined;
    const {x,y}=target;
    const id=chamber?-target.id-1:target.id;
    if(lastId!==id){heading=null;turn=height=0;zoom=1;lastId=id}
    // A seasonal stand is a destination on the trail. The actual crown
    // grows in a gap beside it. Look up from that trail at the new crop.
    if(target.type==='patch'&&target.flushes){
      const {yaw}=deepStand(rooms.filter(r=>r.type==='patch'),target);
      const cx=x+56*Math.cos(yaw),cz=y+56*Math.sin(yaw);
      const angle=yaw+Math.PI+turn+.13;
      const range=zoom*(aspect<.8?123:96);
      const eye=[cx+range*Math.cos(angle),13+height,cz+range*Math.sin(angle)];
      const focus=[cx,40,cz];
      return {eye,focus,crown:target,vp:deepProjection(eye,focus,aspect,aspect<.8?1.39:1.1,330)};
    }
    if(target.cradle){
      // The brood queue advances as older occupants leave. Look out
      // from the aisle towards this egg's actual bank and current slot.
      const {x:dx,z:dz}=target.cradle,cx=x+dx,cz=y+dz;
      const angle=Math.atan2(-dz,-dx)+turn-.29;
      const range=(aspect<.8?38:31)*zoom;
      const eye=[cx+range*Math.cos(angle),14+height,cz+range*Math.sin(angle)];
      const focus=[cx,3,cz];
      return {eye,focus,cradle:true,vp:deepProjection(deepLift(eye),deepLift(focus),aspect,aspect<.8?1.23:.93,330)};
    }
    if(target.queen){
      // Face the clutch just behind the queen. A tracked courier returns
      // to normal pursuit geometry, including the narrow chamber exit.
      const cx=x-.27*target.rx-8;
      const range=(aspect<.8?58:43)*zoom,angle=1.782+turn;
      const eye=[cx+range*Math.cos(angle),17+height,y+range*Math.sin(angle)];
      const focus=[cx,4,y];
      return {eye,focus,vp:deepProjection(deepLift(eye),deepLift(focus),aspect,aspect<.8?1.34:.84,330)};
    }
    const digging=target.dig>=0;
    const light=grove?clamp((-y-4)/44,0,1):0;
    const radius=digging?19:chamber?Math.min(target.ry*.78,58):
      aspect<.8?35-3*light:28-2*light;
    const wanted=zoom*radius;
    const near=nest.filter(r=>r.open&&Math.abs(r.x-x)<r.rx+95&&Math.abs(r.y-y)<r.ry+95);
    const line=samples.filter(({p,r})=>Math.abs(p.x-x)<105&&Math.abs(p.y-y)<105&&
      (r.open||p.d<=r.progress*r.length));
    function clear(cx,cy){
      if(grove){
        if((cy<-24)!==(y<-24)){
          const across=x+(cx-x)*(-24-y)/(cy-y);
          if(Math.abs(across)>92)return false;
        }
        if(cy<-24)return true;
        if(cy<0&&Math.abs(cx)<92)return true;
      }
      for(const r of near)if(((cx-r.x)/r.rx)**2+((cy-r.y)/r.ry)**2<.69)return true;
      for(const {p} of line)if((cx-p.x)**2+(cy-p.y)**2<18.8**2)return true;
      return false;
    }
    function reach(a){
      const u=Math.cos(a),v=Math.sin(a);
      if(grove&&y+wanted<-24)return wanted;
      for(let d=2;d<wanted;d+=2)if(!clear(x+d*u,y+d*v))return d-2;
      if(!clear(x+wanted*u,y+wanted*v))return Math.max(0,wanted-2);
      return wanted;
    }
    // Look along the inbound trail so the face of the cutting and the
    // approaching arch remain visible together.
    const shoulder=grove&&target.cargo==='leaf'?.6-1.24*clamp((35-y)/60,0,1):.6+.25*light;
    const ideal=(chamber?Math.PI*.56:target.angle+Math.PI+(digging?-1.32:shoulder))+turn;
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
    // Endpoint scatter can reverse an ant in a single tick at the gate.
    // Ease the pursuit angle through the bend without lagging her position.
    const step=difference(aim,heading)*(1-Math.exp(-dt*8));
    const limit=grove&&dt<1&&y<55?dt*1.85:tau;
    heading+=clamp(step,-limit,limit);
    if(reach(heading)<13)heading=aim;
    const range=Math.max(6,reach(heading));
    const eye=[x+Math.cos(heading)*range,clamp((chamber?16:10-2.5*light)+height,5,17),y+Math.sin(heading)*range];
    const focus=[x,chamber?5:target.cargo==='leaf'?6-light:3.4,y];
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

function deepLens(canvas,rooms){
  const gl=canvas.getContext('webgl2',{alpha:false,antialias:true});
  if(!gl)throw Error('WebGL 2 unavailable');
  const nest=rooms.filter(r=>r.type!=='patch'),grove=nest.length!==rooms.length;
  const camera=deepCamera(rooms),cave=deepCave(gl,nest,grove),props=deepFurnish(gl,nest);
  const spoil=deepSpoil(gl,nest),rig=deepRig(gl,nest,grove);
  const weather=rooms.some(r=>r.ford)?deepWeather(gl,rooms):null;
  const outside=grove?[deepMouth(gl),deepLoam(gl,rooms),deepFlora(gl,rooms)]:[];
  let frame;
  function draw(target,ants,time,dt){
    const w=canvas.width,h=canvas.height;
    frame={...camera.frame(target,w/h,dt),time,ants,tracked:target.type?null:target.id};
    gl.viewport(0,0,w,h);
    gl.clearColor(.066,.038,.029,1);
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    // The forest and galleries share a camera, depth buffer and worker pass.
    if(frame.eye[2]<310)for(const draw of outside)draw(frame);
    if(!grove||frame.eye[2]>-354){cave(frame);props(frame);spoil(frame)}
    rig(frame);
    weather?.(frame);
  }
  function pick(clientX,clientY){
    if(!frame)return;
    const {vp,eye}=frame,box=canvas.getBoundingClientRect();
    let best=Infinity,id;
    for(const a of rig.visible){
      // Project the rendered thorax, ignoring ants behind the camera.
      const point=[a.x,2.1+deepGrade(a.y),a.y,1];
      const axis=j=>point.reduce((s,x,i)=>s+x*vp[4*i+j],0);
      const depth=axis(3);
      if(depth<1||depth>148)continue;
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
  return {draw,pick,ready:Promise.resolve(rig.ready),orbit:camera.orbit,zoom:camera.zoom};
}
