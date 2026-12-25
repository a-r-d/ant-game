// A field sketch of the crossing, reconstructed from the current snapshot.
// No discovery timers or UI-owned colony history. A first-time scout can
// trace her route home before the plant has a name in the nest's records.
function territory({visit,track,nest,enabled}){
  const panel=$('range'), chart=$('chart'), svg='http://www.w3.org/2000/svg';
  const exits=[[193,16],[217,51],[238,86]], fork=148;
  const trunk=[27.4/30.8,27.4/40,27.4/52];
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
  <rect width="300" height="102" fill="url(#woodland)"/>
  <rect width="300" height="102" fill="url(#terrain)"/>
  <path d="M82 -4C56 46 111 61 85 108" stroke="#639c99" opacity=".48" stroke-width="28"/>
  <path d="M80 -4C54 46 109 61 83 108M89 -4C63 46 118 61 92 108" stroke="#c7f4df" opacity=".34" stroke-width="1"/>
  <path d="M52 51L117 51" stroke="#6d593c" stroke-width="11" stroke-linecap="round"/>
  <path d="M52 48L117 48" stroke="#c7a368" opacity=".5"/>
  <circle cx="22" cy="51" r="10" stroke="#f2d1a0" fill="#533e27"/>
  <circle cx="22" cy="51" r="5" fill="#201d14"/>
  <text x="22" y="76" text-anchor="middle">Nest</text>`;
  const base=mark('path',{d:'M32 51H148',pathLength:1,stroke:'#c7eaa0'},chart);
  const state=exits.map(([x,y],i)=>{
    const branch=mark('path',{d:'M148 51L'+x+' '+y,pathLength:1},chart);
    const plant=mark('g',{transform:'translate('+x+' '+y+')'},chart);
    mark('path',{d:'M-7 6Q-11 -7 7 -9Q12 8 -7 6',fill:'#ccea88'},plant);
    mark('path',{d:'M-9 9L3 -5',stroke:'#396339','stroke-width':1.6},plant);
    mark('text',{x:12,y:4},plant).textContent=sites[i+1];
    const button=$('branch'+i);
    button.style.left=(x-12)/3+'%';
    button.onclick=()=>visit(i+1);
    return {branch,plant,button};
  });
  const dots=[];
  let prior,bank=-1,last=-1,focus=0;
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
    const report=23+21*side,known=i=>frame[report+6+5*i]!==0xffffffff;
    const n=3+side*10,target=frame[n+7]-1;
    const history=i=>EXPLORATION+ROUTE*(3*side+i);
    const reach=[0,0,0];
    let scout=0,returning=0,hauler=0,carrier=0,count=0;
    for(let k=TRIPS;k<frame.length;k+=6){
      if(frame[k]!==side)continue;
      const i=frame[k+2]-1,id=frame[k+1],searching=frame[k+3],duration=frame[k+5]-frame[k+4];
      const progress=Math.min(2,Math.max(0,(now-frame[k+4])*2/duration));
      reach[i]=Math.max(reach[i],Math.min(progress,1));
      const home=progress>=1,loaded=home&&!searching;
      if(searching && !known(i)){
        if(home)returning ||= id;
        else scout ||= id;
      }else if(i===target && !searching){
        if(home)carrier ||= id;
        else hauler ||= id;
      }
      const distance=home?2-progress:progress;
      const along=Math.min(1,distance/trunk[i]), branch=(distance-along*trunk[i])/(1-trunk[i]);
      const x=22+(fork-22)*along+(exits[i][0]-fork)*branch;
      const y=51+(exits[i][1]-51)*branch+(home?3:-3);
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
      plant.style.display=open?'':'none';
      button.hidden=!open;
      branch.setAttribute('stroke',open?'#cee695':'#ffc76c');
      branch.setAttribute('stroke-width',1.3+3*wear);
      branch.setAttribute('stroke-dasharray',Math.max(0,(explored-trunk[i])/(1-trunk[i]))+' 1');
    }
    base.setAttribute('stroke-dasharray',Math.min(1,extent)+' 1');
    base.setAttribute('stroke-width',1.3+3*heaviest);
    if(frame===prior && bank===side)return;
    bank=side;prior=frame;
    $('mapped').textContent=found+' / 3 plants';
    $('mapName').textContent=(side?'East':'West')+' trails';
    const site=sites[target+1],a=history(target),p=report+6+target*5;
    let caption;
    if(target<0){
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
    $('watchTrail').disabled=!focus;
    $('watchTrail').textContent=caption+(focus?'  ↗':'');
    $('growth').textContent=frame[PROCESSED+side]+' processed';
  }
  return {update,toggle,close:()=>show(false)};
}
