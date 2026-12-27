// A visitor at worker height. The walk alone owns distance, junctions
// and steering. Keep the lens over its exact path even on a blind turn.
function deepWalkEye(rooms,raised=false){
  const clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
  const smooth=t=>t*t*(3-2*t);
  const sites=rooms.filter(r=>r.type==='patch');
  const water=sites.find(r=>r.ford)?.ford;
  const crowns=new Map();
  const ease=t=>smooth(clamp(t,0,1));
  const delta=a=>Math.atan2(Math.sin(a),Math.cos(a));
  // Use the same gap in the branches as deepFlora. Cache coordinates,
  // never stock or survey state. Approaching a fork is not an arrival.
  function crown(r){
    if(!crowns.has(r.id)){
      const a=sites.length>3?deepStand(sites,r).yaw:Math.atan2(r.y,r.x);
      crowns.set(r.id,[r.x+56*Math.cos(a),r.y+56*Math.sin(a)]);
    }
    return crowns.get(r.id);
  }
  let yaw=0,pitch=0,magnification=1,grade,bearing,lift=0;
  function orbit(dx,dy){
    // Same drag units as the chase camera: 100 CSS px gives about 45°.
    yaw+=.78*dx;
    pitch=clamp(pitch+.098*dy,-.85,.94);
  }
  function zoom(k){
    magnification=clamp(magnification*k,.78,2.25);
  }
  function reset(){
    yaw=pitch=0;magnification=1;grade=bearing=undefined;lift=0;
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
    // The route passes under the root lip at -24. Never offset the eye
    // sideways. A low horizon reveals the canopy beyond the sill.
    const outside=sites.length?ease((-y-5)/74):0;
    const ford=water?.level?water.level*ease((148-Math.hypot(x-water.x,y-water.y))/93):0;
    const deck=water?.timber?deepDeckHeight(water,x,y):0;
    const height=(raised?deepButtress(x,y):0)+4.65+1.48*opening-.49*outside+Math.max(2.35*ford,deck);
    let heading=angle,up=0;
    const goal=rooms[walk.destination];
    if(goal?.type==='patch'&&goal.known&&walk.remaining<108){
      const [cx,cz]=crown(goal),dx=cx-x,dz=cz-y;
      const look=ease((108-walk.remaining)/92);
      heading+=look*delta(Math.atan2(dz,dx)-angle);
      up=look*Math.atan2(29,Math.hypot(dx,dz));
    }
    // No orbit, bob or independent clock on arrival. Ease back to the
    // observer's course when leaving a flowering stand or turning back.
    if(bearing===undefined||dt>=.5){
      bearing=heading;lift=up;
    }else{
      const step=clamp(dt,0,.15);
      // Release the tighter surface turn limit through the whole portal,
      // never by snapping to a lagging heading at the mouth.
      const turn=(2.65-1.2*outside)*step;
      if(!outside&&Math.abs(delta(heading-bearing))<=turn+1e-7)bearing=heading;
      else bearing+=clamp(delta(heading-bearing),-turn,turn);
      lift+=clamp(up-lift,-.63*step,.63*step);
    }
    const eye=[x,height,y];
    const u=Math.cos(bearing+yaw),v=Math.sin(bearing+yaw);
    // Follow the mean grade under the next few strides. Dampen changes
    // in slope without lagging the steering or the player's drag.
    const pitchRise=raised?26*v*deepButtressSlope(x,y):0;
    const slope=Math.atan((deepGrade(y+26*v)-deepGrade(y-6*v))/32+pitchRise/26);
    if(grade===undefined||dt>=.5)grade=slope;
    else grade+=(slope-grade)*(1-Math.exp(-clamp(dt,0,.2)*9));
    // At a swollen ford, trade the canopy view for the waterline. Never
    // move across the stop or guess what is beyond a survey boundary.
    const elevation=clamp(grade+.032-.054*opening+.084*outside+lift-.316*ford+pitch,-1.27,1.31);
    // ID zero identifies no worker. The renderer protects only these
    // first two units, fading whole bodies and carried leaves crossing
    // the lens without clearing a long corridor through the traffic.
    const z=y+2*v;
    const focus=[x+2*u,height+deepGrade(y)-deepGrade(z)+2*Math.tan(elevation),z];
    const base=aspect<.8?1.52+.09*outside:1.16+.115*outside;
    const fov=2*Math.atan(Math.tan(base*.5)/magnification);
    return {eye,focus,tracked:0,vp:deepProjection(deepLift(eye),deepLift(focus),aspect,fov,330)};
  }
  return {frame,orbit,zoom,reset};
}
