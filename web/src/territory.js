// A field sketch of the crossing, reconstructed from the current snapshot.
// No discovery timers or UI-owned colony history. A first-time scout can
// trace her route home before the plant has a name in the nest's records.
function territory({visit,track,nest,enabled}){
  const panel=$('range'), chart=$('chart'), svg='http://www.w3.org/2000/svg';
  const exits=[[193,16],[217,51],[238,86],[208,121],[127,158],[29,134],[16,201]], fork=148;
  // The longer route takes the same turning as Vine, then branches again
  // at Z=27. Split the schematic line at the same fraction of the trip.
  const split=15/(52-27.4),spur=[fork+(238-fork)*split,51+35*split];
  const trunk=[27.4/30.8,27.4/40,27.4/52,42.4/68,1,1,1];
  const mark=(tag,attributes,parent)=>{
    const node=document.createElementNS(svg,tag);
    for(const key in attributes)node.setAttribute(key,attributes[key]);
    parent.append(node);
    return node;
  };
  // Contours, creek, the fallen branch and the entrance are common to
  // both colonies. Fit the three routes to one width, including on phones.
  chart.innerHTML=`<defs>
    <pattern id="terrain" width="102" height="44" patternUnits="userSpaceOnUse" patternTransform="rotate(-18)">
      <path d="M0 12Q25 -4 49 10T102 12M0 19Q25 2 49 17T102 19M0 31Q29 14 52 30T102 31" fill="none" stroke="#90ba8f" stroke-width=".6" opacity=".18"/>
    </pattern>
    <linearGradient id="woodland"><stop stop-color="#365337"/><stop offset="1" stop-color="#192d26"/></linearGradient>
  </defs>
  <rect width="300" height="233" fill="url(#woodland)"/>
  <rect width="300" height="233" fill="url(#terrain)"/>
  <path d="M82 -4C56 46 111 61 85 108Q74 130 88 146" stroke="#639c99" opacity=".48" stroke-width="28"/>
  <path d="M80 -4C54 46 109 61 83 108Q72 130 86 146M89 -4C63 46 118 61 92 108Q81 130 95 146" stroke="#c7f4df" opacity=".34" stroke-width="1"/>
  <path d="M52 51L117 51" stroke="#6d593c" stroke-width="11" stroke-linecap="round"/>
  <path d="M52 48L117 48" stroke="#c7a368" opacity=".5"/>
  <circle cx="22" cy="51" r="10" stroke="#f2d1a0" fill="#533e27"/>
  <circle cx="22" cy="51" r="5" fill="#201d14"/>
  <text x="22" y="76" text-anchor="middle">Nest</text>`;
  const base=mark('path',{d:'M32 51H148',pathLength:1,stroke:'#c7eaa0'},chart);
  const state=exits.map(([x,y],i)=>{
    const start=i>=4?exits[i-1]:i===3?spur:[fork,51];
    const branch=mark('path',{d:'M'+start.join(' ')+'L'+x+' '+y,pathLength:1},chart);
    const plant=mark('g',{transform:'translate('+x+' '+y+')'},chart);
    mark('path',{d:'M-7 6Q-11 -7 7 -9Q12 8 -7 6',fill:'#ccea88'},plant);
    mark('path',{d:'M-9 9L3 -5',stroke:'#396339','stroke-width':1.6},plant);
    if(i===3)mark('path',{d:'M-2 4Q-8 1 -9 -5L-2 -2L5 -10Q6 -1 -2 4',fill:'#ff8754'},plant);
    if(i===6)mark('path',{d:'M-5 -2Q0 -7 5 -1Q7 5 0 11Q-7 6 -5 -2',fill:'#f3b94e',stroke:'#79562c'},plant);
    mark('text',{x:i===4?5:12,y:i===4?15:i===5?-8:4},plant).textContent=paths[i+1];
    const button=$('branch'+i);
    button.style.left=(x-12)/3+'%';
    button.onclick=()=>visit(plantCamera(i+1));
    return {branch,plant,button};
  });
  // Open a loop beside the last branch. Root and soil workers share
  // the same trace up to the pool, then meet below the cutting margin.
  const forkPoint=t=>[0,1].map(i=>spur[i]+(exits[3][i]-spur[i])*t);
  const entry=forkPoint(11/25.6),exit=forkPoint(22/25.6);
  const loop=mark('path',{d:'M'+entry.join(' ')+'q-39 '+(exit[1]-entry[1])/2+' '+
    (exit[0]-entry[0])+' '+(exit[1]-entry[1]),fill:'none',pathLength:1},chart);
  const dots=[];
  let prior,bank=-1,last=-1,focus=0,extended=false,total=3;
  // The map is a sketch. Preserve its nest and the surveyed approach.
  // New turns reflect the seeded coordinates without moving old plants.
  function resizeChart(frame,side){
    let count=expanding(frame,side)?4:3;
    while(count>=4 && count<PATCHES && frame[trailAt(side,count)])count++;
    if(count===total&&bank===side)return;
    total=count;
    extended=count>=4;
    const h=count===7?229:count>4?184:extended?137:102;
    chart.setAttribute('viewBox','0 0 300 '+h);
    panel.classList.toggle('extended',extended);
    for(let i=4;i<count;i++){
      const index=SITES+(i-4)*SITE_STRIDE, travel=frame[reportAt(side)+6+5*i+4];
      const [x,z]=[frame[index+1],frame[index+2]];
      if(i===6){
        // Keep Inga fixed on the folded sketch. There is less room along
        // the western edge than on the eastern side of the river.
        const dx=x-frame[index-SITE_STRIDE+1];
        exits[i]=[exits[5][0]+dx*(dx<0?0.55:4.65),201+(z-103)*1.7];
      }else{
        exits[i]=[(i===4?127:29)+(x-(i===4?13:23))*2,(i===4?158:134)+(z-(i===4?69:85))*1.6];
      }
      const [u,v]=exits[i];
      state[i].plant.setAttribute('transform','translate('+u+' '+v+')');
      state[i].branch.setAttribute('d','M'+exits[i-1].join(' ')+'L'+u+' '+v);
      trunk[i]=(i===4?104:frame[reportAt(side)+6+5*(i-1)+4])/travel;
    }
    for(const [i,{button}] of state.entries()){
      const [x,y]=exits[i];
      button.style.left=(x-12)/3+'%';
      button.style.top=(y-16)*100/h+'%';
      button.style.height=32*100/h+'%';
    }
    $('rangeNest').style.top=26*100/h+'%';
    $('rangeNest').style.height=50*100/h+'%';
  }
  function show(value){
    enabled=value;
    panel.hidden=!value;
    last=-1;
    $('mapToggle').setAttribute('aria-pressed',String(value));
  }
  $('foldMap').onclick=()=>show(false);
  $('rangeNest').onclick=$('growth').onclick=nest;
  $('watchTrail').onclick=()=>{if(focus)track(focus)};
  const toggle=forceOpen=>show(forceOpen||!enabled);
  show(enabled);
  function update(frame,side,inside,now,selected){
    const hidden=!enabled || inside || !!selected || document.body.classList.contains('bare');
    if(panel.hidden!==hidden)panel.hidden=hidden;
    // Trails can cover a paused map during a colony switch. Update behind
    // the drawer as there may be no new frame when it closes.
    if(hidden)return;
    if(frame===prior && bank===side && Math.abs(last-now)<.08)return;
    const report=reportAt(side),known=i=>trailKnown(frame,side,i);
    resizeChart(frame,side);
    const n=3+side*10,target=frame[n+7]-1;
    const history=i=>trailAt(side,i);
    const reach=new Array(PATCHES).fill(0);
    const root=rootAt(side),charted=!!frame[root+2];
    let rootScout=0,rootReach=0,expedition=0,beyond=0;
    let expeditionHome=false;
    let scout=0,returning=0,hauler=0,carrier=0,count=0;
    // Show only the section actually walked, including while the next
    // scout retraces it. A miss never exposes the stand or unlocks it.
    const survey=frame[report+6+5*4+4];
    if(frame.bare?.[side])reach[4]=1;
    if(frame.search?.[side]&&survey)reach[4]=108/survey;
    for(let k=TRIPS;k<frame.length;k+=6){
      if(frame[k]!==side)continue;
      const i=frame[k+2]-1,id=frame[k+1],searching=frame[k+3],duration=frame[k+5]-frame[k+4];
      const progress=Math.min(2,Math.max(0,(now-frame[k+4])*2/duration));
      const detour=viaRoot(frame,k),arc=(Math.min(progress,2-progress)*72-53.4)/15;
      if(detour){
        rootReach=Math.max(rootReach,Math.min(1,arc));
        if(searching&&!charted)rootScout=id;
      }
      // Convert the longer arc back to the shared map's branch scale.
      const limit=i===4&&searching&&survey?Math.min(1,2*duration/survey):1;
      const distance=detour?(Math.min(progress,2-progress)*72-4*Math.min(1,Math.max(arc,0)))/68:
        Math.min(progress,2-progress)*limit;
      reach[i]=Math.max(reach[i],progress>=1?limit:distance);
      const home=progress>=1,loaded=home&&!searching;
      if(i>=4&&searching&&!known(i)){expedition=id;beyond=i;expeditionHome=home}
      if(searching && !known(i)){
        if(home)returning ||= id;
        else scout ||= id;
      }else if(i===target && !searching){
        if(home)carrier ||= id;
        else hauler ||= id;
      }
      // Project the part shared with Heliconia onto its trunk. Beyond
      // that point use the distance already earned by each prior leg.
      const travelled=i>=4?distance*frame[report+6+5*i+4]:0;
      let leg=travelled>104?4:0;
      while(leg && leg<i && travelled>frame[report+6+5*leg+4])leg++;
      const path=Math.min(3,i),fraction=i>=4?Math.min(1,travelled/104):distance;
      const far=path===3 && fraction>trunk[3];
      const span=path===3?fraction*68:fraction*27.4/trunk[i];
      const along=Math.min(1,span/27.4);
      const branch=leg?(travelled/frame[report+6+5*leg+4]-trunk[leg])/(1-trunk[leg]):
        far?(fraction-trunk[3])/(1-trunk[3]):
        Math.max(0,span-27.4)/(27.4/trunk[Math.min(i,2)]-27.4);
      const [x0,y0]=leg?exits[leg-1]:far?spur:[22+(fork-22)*along,51];
      const [x1,y1]=exits[leg||(far?3:Math.min(i,2))];
      const bend=detour&&arc>0&&arc<1?arc*(1-arc)*(78+exit[0]-entry[0]):0;
      const x=x0+(x1-x0)*branch-bend;
      const y=y0+(y1-y0)*branch+(home?3:-3);
      const dot=dots[count]??=mark('circle',{stroke:'#14291e','stroke-width':.8},chart);
      count++;
      dot.setAttribute('cx',x.toFixed(1));
      dot.setAttribute('cy',y.toFixed(1));
      dot.setAttribute('r',searching?3.4:loaded?2.9:2.1);
      dot.setAttribute('fill',searching?'#ffbe62':loaded?'#c4f674':'#fff9de');
    }
    for(let i=count;i<dots.length;i++)dots[i].setAttribute('r',0);
    last=now;
    let extent=0,heaviest=0,found=0;
    for(const [i,{branch,plant,button}] of state.entries()){
      const a=history(i),open=known(i),wear=frame[a+5]/255;
      if(open)found++;
      const explored=open||frame[a+1]?1:reach[i];
      extent=Math.max(extent,explored/trunk[i]);
      heaviest=Math.max(heaviest,wear);
      const stripped=finitePlant(frame,i+1)&&!frame[STOCK+STOCK_STRIDE*i+1];
      plant.style.opacity=stripped?'.36':'1';
      if(open)button.title=paths[i+1]+(stripped?' · Stripped':' · '+frame[STOCK+STOCK_STRIDE*i]+' available');
      plant.style.display=open||(i===4&&frame.bare?.[side])?'':'none';
      button.hidden=!open;
      branch.setAttribute('stroke',i===3&&frame[root+5]?'#db8b68':open?'#cee695':'#ffc76c');
      branch.setAttribute('stroke-width',1.3+3*wear);
      branch.setAttribute('stroke-dasharray',(i>=total?0:Math.max(0,(explored-trunk[i])/(1-trunk[i])))+' 1');
    }
    loop.setAttribute('stroke',charted?'#b6e882':'#ffc76c');
    loop.setAttribute('stroke-width',1.5+2.5*Math.min(1,frame[root+4]/50));
    loop.setAttribute('stroke-dasharray',(frame[root+1]?1:rootReach)+' 1');
    loop.style.display=frame[root+1]||rootReach?'':'none';
    base.setAttribute('stroke-dasharray',Math.min(1,extent)+' 1');
    base.setAttribute('stroke-width',1.3+3*heaviest);
    if(frame===prior && bank===side)return;
    bank=side;prior=frame;
    $('mapped').textContent=found+' / '+total+' plants';
    $('mapName').textContent=(side?'East':'West')+' trails';
    const site=paths[target+1],a=history(target),p=report+6+target*5;
    let caption;
    if(expedition){
      focus=expedition;
      caption='Scout '+focus+(expeditionHome?' returning':' · Beyond '+paths[beyond]);
    }else if(rootScout){
      focus=rootScout;
      caption='Scout '+focus+(frame[root+1]?' · Root report':' · Root search');
    }else if(extended&&!known(3)&&(returning||scout)){
      focus=returning||scout;
      caption='Scout '+focus+(returning?' returning':' · Beyond Vine');
    }else if(target<0){
      focus=returning||scout;
      caption=returning?'Scout '+returning+' returning':scout?'Scout '+scout+' exploring':'At the nest';
    }else{
      focus=carrier||hauler;
      caption=!frame[a+3]?site+' found':!frame[a+4]?
        site+(carrier?' · first load returning':' · '+frame[p+2]+' recruited'):
        site+' · '+frame[p+3]+' delivered';
      if(!focus&&(returning||scout)){
        focus=returning||scout;
        caption=!frame[a+3]?site+' found · Scout '+focus:
          'Scout '+focus+(returning?' returning':' exploring');
      }
    }
    if(target>=0&&finitePlant(frame,target+1)&&carrier&&focus===carrier){
      caption=site+' · '+frame[STOCK+STOCK_STRIDE*target+1]+' left on plant';
    }
    $('watchTrail').disabled=!focus;
    $('watchTrail').textContent=caption+(focus?'  ↗':'');
    $('growth').textContent=frame[PROCESSED+side]+' processed';
  }
  // The same number of discovered stands can hide a different seeded fork.
  function reset(){
    bank=-1;prior=undefined;focus=0;show(false);
  }
  return {update,toggle,close:()=>show(false),reset};
}

// The fork lens follows one destination, with two ways to get there.
// Trips in progress belong to the path chosen at departure.
function rootCrossing({switchSide,track,order}){
  const panel=$('forkPanel'),soil=$('soilToggle'),watch=$('rootTrack');
  let previous,bank=-1,focus=0;
  $('rootSide').onclick=switchSide;
  soil.onclick=()=>order(previous[rootAt(bank)+5]?0:1);
  watch.onclick=()=>{if(focus)track(focus)};
  return (frame,side,visible)=>{
    panel.hidden=!visible;
    if(!visible || (frame===previous&&bank===side))return;
    previous=frame;bank=side;focus=0;
    const at=rootAt(side),known=frame[at+2]>0,closed=!!frame[at+5];
    const active=[0,0],scouting=[0,0];
    let best=Infinity,scout=false,returning=false;
    for(let k=TRIPS;k<frame.length;k+=6){
      if(frame[k]!==side||frame[k+2]!==4)continue;
      const path=+viaRoot(frame,k),searching=!!frame[k+3];
      if(searching)scouting[path]++;
      else active[path]++;
      if(!path)continue;
      // Prefer a worker on the arch, then one approaching it.
      const t=(frame[1]-frame[k+4])/(frame[k+5]-frame[k+4]);
      if(searching&&t>=.5)returning=true;
      const distance=Math.min(t,1-t)*144;
      const score=Math.abs(distance-60.9)+(t<.5?1:0);
      if(score<best){best=score;focus=frame[k+1];scout=searching}
    }
    $('rootSide').textContent=(side?'East':'West')+' ⇄';
    $('rootCount').textContent=known?frame[at+4]+' delivered via root':
      returning?'Scout returning':scouting[1]?'Scout exploring':closed?'Awaiting scout':'Root uncharted';
    const ready=soilReady(frame,side);
    $('soilLine').classList.toggle('unknown',!closed&&!ready);
    $('soilLine').classList.toggle('blocked',closed);
    $('rootLine').classList.toggle('unknown',!known);
    $('soilTrip').textContent=closed?'Closed':ready?'104 s':'?';
    $('rootTrip').textContent=known?'112 s':'?';
    for(const [i,id] of ['soilFlow','rootFlow'].entries()){
      $(id).textContent=active[i]?active[i]+' hauling':scouting[i]?'Scouting':'Idle';
    }
    soil.textContent=closed?'Reopen soil':'Close soil trail';
    watch.disabled=!focus;
    watch.textContent=focus?'Follow '+(scout?'scout':'worker')+' '+focus+' ↗':'No root traffic';
  };
}
