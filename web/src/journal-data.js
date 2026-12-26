// A view of one committed packet. No history to replay on a bank switch,
// a skipped tick or a load. Only reports and deposits have durable dates.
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
  const rows=[];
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
  return {side,rows};
}
