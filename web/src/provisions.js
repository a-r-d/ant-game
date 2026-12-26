// Read one free-play packet. A second of upkeep costs one ration for
// each adult and winged ant. Only a completed press adds 300 rations.
function foodData(f,side){
  const t=f[1],n=3+10*side,r=reportAt(side),port=portAt(side),slots=storageAt(side);
  const winged=f[r+1],mouths=f[n]+winged,reserve=f[n+4],seconds=mouths?Math.floor(reserve/mouths):null;
  const delivered=f[n+5],processed=f[PROCESSED+side],stored=f[r+2];
  const target=f[n+7],preference=f[n+8],left=f[r];
  let next=null,outbound=0,loaded=0,lifted=0;
  // Earliest possible food from work already assigned or stored. A
  // pickup occupies its slot through age zero. It is never two leaves.
  const offer=item=>{if(!next||item.due<next.due)next=item};
  let picking=false;
  for(let i=0;i<f[slots+36];i++){
    const k=slots+37+5*i,start=f[k+4],due=start+5+2*f[k+3];
    if(due<=t)continue;
    if(start===t)picking=true;else lifted++;
    offer({kind:'job',id:f[k+1],worker:f[k],due});
  }
  // Earliest possible pickup next second, then five seconds on the
  // shorter garden walk. Queueing can only make this bound later.
  const garden=1+5;
  if(stored>Number(picking)){
    offer({kind:'store',id:delivered-stored+1+Number(picking),due:t+garden});
  }
  // Three seconds to descend, two to unload. A waiting worker cannot
  // claim a slot until the next tick. Empty returners have no cutting.
  for(let i=0;i<f[port];i++){
    const k=port+4+7*i,phase=f[k+4],since=f[k+5];
    if(phase===3)continue;
    const drop=phase===0?since+5:phase===1?t+3:since+2;
    offer({kind:'tunnel',id:f[k],patch:f[k+1],phase,due:drop+garden});
  }
  for(let k=TRIPS;k<f.length;k+=6){
    if(f[k]!==side||f[k+3])continue;
    const entrance=f[k+5],carrying=2*t>=f[k+4]+entrance;
    if(carrying)loaded++;else outbound++;
    if(!next||entrance+5+garden<next.due){
      offer({kind:'trip',id:f[k+1],patch:f[k+2],carrying,entrance,due:entrance+5+garden});
    }
  }
  // Feeding happens after garden credit. Covering the preceding full
  // seconds is enough to reach that tick at today's rate. Never infer a
  // missed meal from zero stock or assume a future trip will depart.
  const wait=next?next.due-t:null;
  const gap=seconds!==null&&wait!==null&&seconds<wait-1;

  // Prefer only a shorter reported route with unclaimed stock and a
  // scout sample large enough for a switch (Settings::switch_stock).
  // Actual stock and the age of the sample are distinct observations.
  const routes=[];
  for(let id=1;id<=PATCHES;id++){
    if(!trailKnown(f,side,id-1))continue;
    const at=r+6+5*(id-1),root=rootAt(side);
    const closed=id===4&&f[root+5]&&!f[root+2];
    const both=id===4&&soilReady(f,side)&&!!f[root+2]&&!f[root+5];
    const available=f[STOCK+(id-1)*STOCK_STRIDE];
    routes.push({id,available,reported:f[at],age:f[at+1],hauling:f[at+2],duration:f[at+4],closed,both});
  }
  const active=routes.find(route=>route.id===target);
  const shorter=routes.filter(route=>!route.closed&&route.available&&route.reported>=30&&
    active&&route.duration<active.duration).sort((a,b)=>a.duration-b.duration)[0];
  const option=preference?0:shorter?.id||0;
  // A switch leaves the earlier carriers on their original trips. Keep
  // the busiest such trail visible until the last worker comes home.
  const other=routes.filter(route=>route.id!==target&&route.hauling)
    .sort((a,b)=>b.hauling-a.hauling)[0];
  const alternate=option||(preference&&preference!==target?preference:other?.id);
  return {reserve,mouths,winged,seconds,delivered,processed,outbound,loaded,tunnel:f[port+3],stored,lifted,
    next,wait,gap,target,preference,left,option,alternate,routes};
}

// An indoor carrier cannot be selected by surface trip ID. Visit the
// store until a deposit actually creates a traceable cutting.
function foodTarget(next){
  if(!next)return {kind:'room',id:2};
  if(next.kind==='trip')return {kind:'worker',id:next.id};
  if(next.kind==='tunnel')return {kind:'room',id:1};
  return {kind:'cutting',id:next.id};
}

// The normal HUD and Trails show tenths. Don't round a small balance
// down to an empty reserve, especially on the last tick before a press.
function foodAmount(rations,digits=1){
  const value=(rations/300).toFixed(digits);
  return rations&&!Number(value)?'<'+(10**-digits).toFixed(digits):value;
}

function foodPage({jump,order}){
  const panel=$('journalSupply');
  const set=(id,value)=>{if($(id).textContent!==String(value))$(id).textContent=value};
  // Use the trail book's illustrations. Keep the buttons stable while
  // counts, preference and the earliest known cutting change.
  const buttons=plants.map((art,i)=>{
    const button=document.createElement('button');
    button.type='button';
    button.innerHTML='<svg aria-hidden="true" viewBox="0 0 36 40" stroke="#e4edab">'+art+'</svg>'+
      '<strong>'+paths[i+1]+'</strong><span></span><b></b>';
    button.onclick=()=>jump('trail',i+1);
    $('foodRoutes').append(button);
    return button;
  });
  $('foodFollow').onclick=()=>jump('food');
  $('foodTrails').onclick=()=>$('trails').click();
  $('foodOrder').onclick=()=>order(+$('foodOrder').dataset.patch);
  $('foodAuto').onclick=()=>order(0);
  function describe(next,now){
    const {kind,id,patch}=next;
    if(kind==='trip')return ['Worker #'+id+' · '+paths[patch],
      (next.carrying?'Carrying':'Outbound')+' · entrance in '+(next.entrance-now)+' s'];
    if(kind==='tunnel')return ['Worker #'+id+' · '+paths[patch],
      ['Descending','Waiting to unload','Unloading'][next.phase]+' · visit store'];
    if(kind==='store')return ['Cutting #'+id,'In the store · awaiting pickup'];
    return ['Cutting #'+id,'Gardener #'+next.worker+' · food in '+(next.due-now)+' s'];
  }
  return ({reserve,mouths,winged,seconds,next,wait,gap,delivered,processed,loaded,outbound,
    tunnel,stored,lifted,target,preference,left,option,alternate,routes},now)=>{
    panel.classList.toggle('short',gap||!reserve);
    set('foodState',!reserve?'Empty reserve':gap?'Reserve at risk':'Food reserve');
    set('foodStock',foodAmount(reserve,2)+' food · '+mouths+' to feed'+(winged?' ('+winged+' winged)':''));
    $('foodStock').title=reserve+' rations · 300 per processed cutting';
    set('foodTime',seconds===null?'No upkeep':reserve&&!seconds?'<1 s':seconds+' s');
    set('foodWait',next?wait+' s':'None yet');
    const scale=Math.max(1,seconds||0,wait||0);
    $('upkeepBar').style.width=100*(seconds||0)/scale+'%';
    $('waitBar').style.width=100*(wait||0)/scale+'%';
    const [title,detail]=next?describe(next,now):['No cutting on the way','Visit the fungus garden'];
    set('foodSource',title);
    set('foodStage',detail);
    const counts={Out:outbound,Back:loaded,Tunnel:tunnel,Stored:stored,Lifted:lifted};
    for(const [name,count] of Object.entries(counts))set('food'+name,count);
    set('foodTotals',delivered+' delivered · '+processed+' processed');
    for(const [i,button] of buttons.entries()){
      const id=i+1,route=routes.find(r=>r.id===id);
      const show=route&&(id===target||id===alternate);
      if(!show&&button===document.activeElement)$('foodTrails').focus();
      button.hidden=!show;
      if(!show)continue;
      const duration=route.both?'104 / 112':route.duration;
      const status=route.closed?'Closed':route.available+' free · '+duration+' s trip';
      button.querySelector('span').textContent=status;
      const mode=id===preference?left?left+' s left':'Standing':id===target?'Active':
        id===option?'Shorter':route.hauling+' on trail';
      button.querySelector('b').textContent=mode;
      button.title=paths[id]+' · '+route.reported+' reported '+route.age+' s ago';
      button.setAttribute('aria-label','Visit '+paths[id]+'. '+status+'. '+mode+'. '+route.reported+' reported '+route.age+' s ago');
    }
    const favor=$('foodOrder'),auto=$('foodAuto');
    const focus=document.activeElement;
    favor.hidden=!option;
    favor.dataset.patch=option;
    if(option)set('foodOrder','Favor '+paths[option]+' for 60 s');
    auto.hidden=!preference;
    if((focus===favor&&favor.hidden)||(focus===auto&&auto.hidden)){
      // After a paused order, keep the next step and its effect in view
      // even when the routes are below the fold on a phone.
      const step=$('foodStep');
      (step.hidden?$('foodTrails'):step).focus();
    }
  };
}
