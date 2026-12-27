// Each device-local snapshot is independent. The manual expedition and
// creek saves are deliberately outside this namespace. No writes on reads.
function deepArchive(storage){
  const observed=new WeakMap();
  function key(slot){
    deepRequire(deepInt(slot,1,6),'Choose an archive slot from 1 to 6.');
    return 'leafcutters.archive.v1.'+slot;
  }
  function slot(params){
    const values=params.getAll('slot');
    deepRequire(values.length===1&&/^[1-6]$/.test(values[0]),'Invalid archive link.');
    return Number(values[0]);
  }
  function device(){
    // Accessing the property itself may throw in a restricted browser.
    return storage===undefined?localStorage:storage;
  }
  function fetchSlot(id){
    const k=key(id);
    try{return device().getItem(k)}
    catch{throw Error('Archive storage is unavailable on this device.')}
  }
  function title(name){
    deepRequire(typeof name==='string'&&name.trim().length>0&&name.trim().length<=32&&
      !/[\u0000-\u001f\u007f-\u009f\u2028-\u202e\u2066-\u2069]/.test(name),'Use a name of 1 to 32 characters.');
    return name.trim();
  }
  function decode(id,text){
    deepRequire(typeof text==='string'&&text.length<=36000);
    const data=JSON.parse(text);
    deepRequire(deepShape(data,['version','slot','name','savedAt','raw','check']));
    const {version,slot,name,savedAt,raw,check}=data;
    deepRequire(version===1&&slot===id&&title(name)===name&&deepInt(savedAt,0,8640000000000000));
    deepRequire(deepCheck({version,slot,name,savedAt,raw})===check);
    // Summaries validate the envelope only. Resume still replays the world
    // and checks its ledger before it can become the current expedition.
    return {raw,name,savedAt,record:deepEnvelope(raw)};
  }
  function describe(slot,text){
    let row={slot,status:'empty'};
    if(text!==null){
      try{
        const {name,savedAt,record}=decode(slot,text);
        const {time,mode,seed,view:{ant,room,branch},pins}=record;
        // Render user names via textContent, never as HTML.
        row={slot,status:'valid',name,savedAt,time,mode,seed,ant,room,branch,pins:pins?.length??0,record};
      }catch{row={slot,status:'broken'}}
    }
    observed.set(row,text);
    return Object.freeze(row);
  }
  function list(){
    return Array.from({length:6},(_,i)=>{
      const slot=i+1;
      try{return describe(slot,fetchSlot(slot))}
      catch{return Object.freeze({slot,status:'unavailable'})}
    });
  }
  function read(slot){
    const text=fetchSlot(slot);
    deepRequire(text!==null,'This archive slot is empty.');
    try{return decode(slot,text).raw}
    catch{throw Error('This snapshot is damaged or incompatible.')}
  }
  // Pass the same row shown in the confirmation prompt. Refuse stale
  // decisions if another tab changed the bytes while the sheet was open.
  function unchanged(slot,row){
    const current=fetchSlot(slot);
    if(row===undefined&&current===null)return;
    deepRequire(row?.slot===slot&&observed.has(row)&&observed.get(row)===current,
      'This archive slot changed. Reopen the archive and try again.');
  }
  function save(slot,name,raw,row){
    const k=key(slot);
    const data={version:1,slot,name:title(name),savedAt:Date.now(),raw};
    deepEnvelope(raw);
    const text=JSON.stringify({...data,check:deepCheck(data)});
    const saved=describe(slot,text);
    deepRequire(saved.status==='valid');
    unchanged(slot,row);
    // One atomic setItem. Never remove a snapshot to make space.
    try{device().setItem(k,text)}
    catch{throw Error('Cannot save here. Check device storage and permissions.')}
    return saved;
  }
  function remove(slot,row){
    const k=key(slot);
    deepRequire(row?.status==='valid'||row?.status==='broken','Select a snapshot to delete.');
    unchanged(slot,row);
    try{device().removeItem(k)}
    catch{throw Error('Cannot delete this snapshot. Check device permissions.')}
    return true;
  }
  return {slot,list,read,save,remove};
}
