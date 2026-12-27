// A visitor at worker height. The walk alone owns distance, junctions
// and steering. Keep the lens over its exact path even on a blind turn.
function deepWalkEye(rooms){
  const clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
  const smooth=t=>t*t*(3-2*t);
  let yaw=0,pitch=0,magnification=1,grade;
  function orbit(dx,dy){
    // Same drag units as the chase camera: 100 CSS px gives about 45°.
    yaw+=.78*dx;
    pitch=clamp(pitch+.098*dy,-.85,.94);
  }
  function zoom(k){
    magnification=clamp(magnification*k,.78,2.25);
  }
  function reset(){
    yaw=pitch=0;magnification=1;grade=undefined;
  }
  function frame(walk,aspect,dt=0){
    const {x,y,angle}=walk;
    // Rise gently out of the passing traffic at a landing. Start just
    // outside the door and let the flanks of the vault open in frame.
    let opening=0;
    for(const id of [walk.room,walk.next]){
      const r=rooms[id];
      if(!r?.open||r.type==='patch')continue;
      const distance=Math.hypot((x-r.x)/r.rx,(y-r.y)/r.ry);
      opening=Math.max(opening,smooth(clamp((1.38-distance)/.97,0,1)));
    }
    const height=4.65+1.48*opening;
    const eye=[x,height,y];
    const u=Math.cos(angle+yaw),v=Math.sin(angle+yaw);
    // Follow the mean grade under the next few strides. Dampen changes
    // in slope without lagging the steering or the player's drag.
    const slope=Math.atan((deepGrade(y+26*v)-deepGrade(y-6*v))/32);
    if(grade===undefined||dt>=.5)grade=slope;
    else grade+=(slope-grade)*(1-Math.exp(-clamp(dt,0,.2)*9));
    const elevation=grade+.032-.054*opening+pitch;
    // ID zero identifies no worker. The renderer protects only these
    // first two units, fading whole bodies and carried leaves crossing
    // the lens without clearing a long corridor through the traffic.
    const z=y+2*v;
    const focus=[x+2*u,height+deepGrade(y)-deepGrade(z)+2*Math.tan(elevation),z];
    const base=aspect<.8?1.52:1.16;
    const fov=2*Math.atan(Math.tan(base*.5)/magnification);
    return {eye,focus,tracked:0,vp:deepProjection(deepLift(eye),deepLift(focus),aspect,fov,330)};
  }
  return {frame,orbit,zoom,reset};
}
