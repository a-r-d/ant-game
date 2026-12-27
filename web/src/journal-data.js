// A view of one committed packet. No history to replay on a bank switch,
// a skipped tick or a load. Only reports and deposits have durable dates.
// A short expedition has 27 seconds each way. A returning scout is
// still in the field. Only her arrival can publish a result at the nest.
// Only a returned local sample distinguishes these two expeditions.
function rivalSearch(frame,side){
  const id='search',bare=frame.bare[side],piper=frame[trailAt(side,4)+2];
  const plant=bare?6:5,at=trailAt(side,plant-1),report=frame[at+2],delivery=frame[at+4];
  const history=bare?clockTime(bare)+' · Piper stripped':'';
  if(piper||delivery){
    const title=piper?'Piper found at '+clockTime(piper):'Inga delivered at '+clockTime(delivery);
    const stock=frame[reportAt(side)+6+5*4];
    const detail=history||(stock===1?'One piece left on the near branch':'Scout found food on the near branch');
    return {id,title,detail,done:true,target:{kind:'plant',id:plant},link:'Visit '+paths[plant],
      cue:piper&&stock===1?'Piper · One piece left':title,until:(piper||delivery)+40};
  }
  let trip=0;
  for(let k=TRIPS;k<frame.length;k+=6){
    if(frame[k]!==side||frame[k+2]!==plant||!!frame[k+3]===!!report)continue;
    if(!trip||frame[k+5]<frame[trip+5])trip=k;
  }
  if(!trip&&!bare)return null;
  const title=report?'Inga found at '+clockTime(report):bare?'Piper stripped · Search farther':'Piper scout';
  const home=trip&&2*frame[1]>=frame[trip+4]+frame[trip+5];
  const action=report?(home?'Carrying Inga':'Heading to Inga'):home?'Returning to nest':bare?'Far branch':'Near branch';
  const detail=trip?action+' · Home in '+(frame[trip+5]-frame[1])+' s':report?'Waiting for delivery':'Awaiting scout';
  const worker=trip&&frame[trip+1];
  return {id,title,detail:report?history:detail,active:true,target:trip?{kind:'worker',id:worker}:null,
    link:trip?'Follow #'+worker:'',cue:report&&home?'Carrying Inga':bare?title:action,until:Infinity};
}

function scoutSearch(frame,side){
  if(frame?.bare)return rivalSearch(frame,side);
  if(!frame?.search)return null;
  const id='search',miss=frame.search[side],reported=frame[trailAt(side,4)+2];
  const history=miss?clockTime(miss)+' · No food in the clearing':'';
  if(reported){
    return {id,title:'Piper found at '+clockTime(reported),detail:history||'First search found food',
      done:true,target:{kind:'plant',id:5},link:'Visit Piper',cue:'Piper found',until:reported+20};
  }
  for(let k=TRIPS;k<frame.length;k+=6){
    if(frame[k]!==side||frame[k+2]!==5||!frame[k+3])continue;
    const worker=frame[k+1],out=frame[k+4],home=frame[k+5],turn=(out+home)/2;
    const returning=frame[1]>=turn,short=home-out===54;
    const area=short?'Near clearing':'Far trail';
    const title=(returning?'Returning from the ':'Searching the ')+area.toLowerCase();
    const remaining=(returning?home:turn)-frame[1];
    const cue=returning?area+' · Home in '+remaining+' s':area+' · '+remaining+' s to turn';
    return {id,title,detail:history||cue,active:true,target:{kind:'worker',id:worker},
      link:'Follow #'+worker,cue,until:home};
  }
  if(miss){
    return {id,title:'Next search goes farther',detail:history,link:'',
      cue:'No food in the clearing · Search farther next',until:miss+40};
  }
  return null;
}

function journalData(frame,side){
  if(!frame?.[WASTE_BAY])return null;
  const delivered=frame[8+10*side],processed=frame[PROCESSED+side];
  let latest=0,plant=0,reports=0,first=0;
  for(let i=0;i<PATCHES;i++){
    const at=trailAt(side,i),report=frame[at+2],deposit=frame[at+4];
    if(report)reports++;
    if(report>latest){latest=report;plant=i+1}
    if(deposit&&(!first||deposit<first))first=deposit;
  }
  // Only surface trips can be selected by worker ID. Pick a returning
  // carrier before an outbound one, then prefer the earliest arrival.
  const returning=k=>2*frame[1]>=frame[k+4]+frame[k+5];
  let scout=0,outbound=0,loaded=0,phase=-1;
  if(!delivered){
    for(let k=TRIPS;k<frame.length;k+=6){
      if(frame[k]!==side)continue;
      if(frame[k+3]){
        if(!scout||frame[k+5]<frame[scout+5])scout=k;
      }else if(returning(k)){
        if(!loaded||frame[k+5]<frame[loaded+5])loaded=k;
      }else if(!outbound||frame[k+5]<frame[outbound+5])outbound=k;
    }
    const port=portAt(side);
    for(let i=0;i<frame[port];i++){
      const state=frame[port+4+i*7+4];
      if(state<3)phase=Math.max(phase,state);
    }
  }
  const search=scoutSearch(frame,side);
  const rows=search?[search]:[];
  function entry(id,title,detail,done,active,target,link){
    rows.push({id,title,detail,done:!!done,active:!done&&!!active,target,link});
  }
  function trip(id,title,detail,k){
    const target=k?{kind:'worker',id:frame[k+1]}:null;
    entry(id,title,detail,false,k,target,target?'Follow #'+target.id:'');
  }
  const room=id=>({kind:'room',id});
  if(latest){
    entry('report',reports===1?'First scout report':'Newest stand report',
      clockTime(latest)+' · '+reports+(reports===1?' stand':' stands')+' mapped',true,false,
      {kind:'plant',id:plant},'Visit '+paths[plant]);
  }else{
    const detail=!scout?'Waiting for a scout':returning(scout)?'Scout returning home':'Scout exploring';
    trip('report','First scout report',detail,scout);
  }
  if(delivered||phase>=0){
    const detail=delivered?(first?clockTime(first)+' · ':'')+delivered+' delivered so far':
      ['Entering the nest','Waiting to unload','Unloading at the store'][phase];
    entry('delivery','First delivery',detail,delivered,phase>=0,room(1),'Visit leaf store');
  }else{
    const detail=loaded?'Carrying a cutting home':outbound?'Heading out to cut':'Waiting for a carrier';
    trip('delivery','First delivery',detail,loaded||outbound);
  }

  const at=secondAt(side),work=frame[at],crew=frame[at+1],used=frame[at+4];
  const open=work===gardenWork,allowed=frame[digAt(side)+3];
  const store=storageAt(side);
  let gardener=0,annexJob=false;
  if(!processed||!used){
    for(let i=0;i<frame[store+36];i++){
      const job=store+37+i*5;
      if(frame[job+1]===1)gardener=frame[job];
      if(frame[job+3]===1)annexJob=true;
    }
  }
  if(delivered&&!processed&&(gardener||frame.subarray(store,store+36).includes(1))){
    entry('processed','First garden feeding',gardener?'Gardener has cutting #1':'Cutting #1 in the store',
      false,true,{kind:'cutting',id:1},gardener?'Follow #'+gardener:'Trace cutting #1');
  }else{
    entry('processed','First garden feeding',processed?processed+' processed so far':delivered?'Awaiting processing':'Awaiting delivery',
      processed,delivered,room(2),'Visit garden');
  }
  // A full work counter can still include the final digging crew. Opening
  // the room, bringing in the first cutting and feeding it are distinct.
  const digging=allowed&&crew;
  const progress=!allowed?'On hold':digging?crew+' digging':work||frame[at+3]?'Waiting for crew':'Sealed';
  const detail=used?'Open · '+used+' processed here':
    open?(annexJob?'Open · first cutting on its way':'Open · awaiting first cutting'):
    progress+' · '+work+' / '+gardenWork;
  entry('annex','Second garden',detail,used,open?annexJob:digging,room(6),'Visit annex');
  return {side,now:frame[1],rows,digging:diggingData(frame,side),food:foodData(frame,side)};
}

// A priority is an instruction for the next assignment. The crew and work
// below come from the current packet, including on the last stroke of a dig.
function diggingData(frame,side){
  const beds=digAt(side),leaf=storeAt(side),bed=secondAt(side);
  const wing=wingAt(side),bay=bayAt(side),allowed=!!frame[beds+3];
  const capacity=frame[beds];
  const sites=[];
  function site(key,title,short,id,work,cost,crew,detail,waiting=false){
    // A full meter can also mean one more bed just opened. Keep the
    // nursery's priority until the last three places in its wing open.
    const open=key==='nursery'?capacity===13:work===cost;
    // Only report a queue for a latched demand. Nursery crowding can
    // subside even halfway through a bed, and the packet omits its timer.
    const status=crew?crew+' digging':open?'Open':!allowed?'Paused':waiting?'Waiting':'Idle';
    sites.push({key,title,short,target:{kind:'room',id},work,cost,crew,open,detail,status});
  }
  // A final stroke can open bed ten but still belong to the main nursery.
  const addingWing=capacity>=places&&!frame[beds+1];
  const nursery=frame[12+10*side]+' / '+capacity+' beds filled';
  if(addingWing){
    site('nursery','Nursery wing','Wing',3,frame[wing],270,frame[wing+1],
      capacity===13?nursery:'10 → 13 beds',frame[wing]>0);
  }else{
    const current=frame[beds+2]%perPlace;
    const progress=frame[beds+1]&&!current?perPlace:current;
    site('nursery','Nursery','Nursery',3,progress,perPlace,frame[beds+1],nursery);
  }
  let shelf=null,storage='20 → 36 slots';
  if(frame[leaf+2]===storeWork){
    const upper=frame.subarray(storageAt(side)+20,storageAt(side)+36);
    // A reserved slot has a carrier but no cutting number until deposit.
    const id=upper.find(Boolean);
    if(id){
      shelf={kind:'cutting',id};
      storage='Upper shelf · #'+id;
    }else{
      storage='36 slots · shelf empty';
      const port=portAt(side);
      for(let i=0;i<frame[port];i++){
        const k=port+4+i*7;
        if(frame[k+4]===2&&frame[k+6]>=20){
          storage='Worker #'+frame[k]+' unloading';
          break;
        }
      }
    }
  }
  site('store','Leaf store','Store',1,frame[leaf+2],storeWork,frame[leaf+1],storage,frame[leaf+2]>0);
  site('annex','Second garden','Garden',6,frame[bed],gardenWork,frame[bed+1],
    frame[bed]===gardenWork?frame[bed+4]+' fed here':'1 → 2 gardens',!!frame[bed+3]);
  site('waste','Waste bay','Bay',5,frame[bay],240,frame[bay+1],
    frame[bay+2]===12?'12 scrap slots':frame[bay+3]||frame[bay]?'8 → 12 slots':'Spare crew only',frame[bay+3]===2);
  // Annex first preserves the relative order of the nursery and store.
  // The bay can only spend the crew left over after these three projects.
  const order=frame[leaf+3]?[1,0]:[0,1];
  if(frame[bed+2])order.unshift(2);else order.push(2);
  const ranked=order.map(i=>sites[i]).filter(s=>!s.open);
  return {sites,shelf,allowed,crew:sites.reduce((n,s)=>n+s.crew,0),
    first:ranked[0]?.key,order:ranked.map(s=>s.short)};
}
