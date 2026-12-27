// Camera positions and collision tests are in the cutaway's units, with
// its positive Y axis running into +Z and a vertical Y axis in the tunnel.
function deepCamera(rooms){
  const tau=2*Math.PI;
  const difference=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
  const clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
  // Only test path samples near the target. Keep a margin for the crown
  // of each arch and never put the eye beyond an active excavation.
  const samples=rooms.flatMap(r=>r.points.map(p=>({p,r})));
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
    const digging=target.dig>=0;
    const radius=digging?19:chamber?Math.min(target.ry*.78,58):aspect<.8?35:28;
    const wanted=zoom*radius;
    const near=rooms.filter(r=>r.open&&Math.abs(r.x-x)<r.rx+95&&Math.abs(r.y-y)<r.ry+95);
    const line=samples.filter(({p,r})=>Math.abs(p.x-x)<105&&Math.abs(p.y-y)<105&&
      (r.open||p.d<=r.progress*r.length));
    function clear(cx,cy){
      for(const r of near)if(((cx-r.x)/r.rx)**2+((cy-r.y)/r.ry)**2<.69)return true;
      for(const {p} of line)if((cx-p.x)**2+(cy-p.y)**2<18.8**2)return true;
      return false;
    }
    function reach(a){
      const u=Math.cos(a),v=Math.sin(a);
      for(let d=2;d<=wanted;d+=2)if(!clear(x+d*u,y+d*v))return d-2;
      return wanted;
    }
    const ideal=(chamber?Math.PI*.56:target.angle+Math.PI+(digging?-1.32:.6))+turn;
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
    heading+=difference(aim,heading)*(1-Math.exp(-dt*8));
    if(reach(heading)<13)heading=aim;
    const range=Math.max(6,reach(heading));
    const eye=[x+Math.cos(heading)*range,clamp((chamber?16:10)+height,5,17),y+Math.sin(heading)*range];
    const focus=[x,chamber?5:target.cargo==='leaf'?6:3.4,y];
    const fov=aspect<.8?1.42:1.12;
    return {eye,focus,vp:deepProjection(eye,focus,aspect,fov)};
  }
  return {frame,orbit,zoom:k=>{zoom=clamp(zoom/k,.56,1.48)}};
}

function deepProjection(eye,focus,aspect,fov){
  const normalize=v=>{const n=Math.hypot(...v);return v.map(k=>k/n)};
  const back=normalize(eye.map((v,i)=>v-focus[i]));
  const right=normalize([back[2],0,-back[0]]);
  const up=[back[1]*right[2],back[2]*right[0]-back[0]*right[2],-back[1]*right[0]];
  const dot=v=>v.reduce((sum,x,i)=>sum+eye[i]*x,0);
  const near=.35,far=210,f=1/Math.tan(fov/2);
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
  const camera=deepCamera(rooms),cave=deepCave(gl,rooms),props=deepFurnish(gl,rooms),spoil=deepSpoil(gl,rooms),rig=deepRig(gl,rooms);
  let frame;
  function draw(target,ants,time,dt){
    const w=canvas.width,h=canvas.height;
    frame={...camera.frame(target,w/h,dt),time,ants,tracked:target.type?null:target.id};
    gl.viewport(0,0,w,h);
    gl.clearColor(.066,.038,.029,1);
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    cave(frame);props(frame);spoil(frame);rig(frame);
  }
  function pick(clientX,clientY){
    if(!frame)return;
    const {vp,eye}=frame,box=canvas.getBoundingClientRect();
    let best=Infinity,id;
    for(const a of rig.visible){
      // Project the rendered thorax, ignoring ants behind the camera.
      const point=[a.x,2.1,a.y,1];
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
        clear=rooms.some(r=>(r.open&&((x-r.x)/r.rx)**2+((z-r.y)/r.ry)**2<1)||
          (r.progress>0&&r.points.some(p=>p.d<=r.progress*r.length&&(p.x-x)**2+(p.y-z)**2<23**2)));
      }
      if(clear){best=distance;id=a.id}
    }
    return id;
  }
  return {draw,pick,ready:Promise.resolve(rig.ready),orbit:camera.orbit,zoom:camera.zoom};
}
