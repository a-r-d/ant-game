// One origin-local slot. Access storage only when a player opens the
// menu. An unreadable slot still has an identity for explicit replacement.
function localSlot({version,capture,restore,phase},browser=window){
  const key='leafcutters.free-play';
  const limit=256*1024;
  function contents(){
    try{return browser.localStorage.getItem(key)}
    catch{throw Error('Local storage is unavailable. Enable site storage to use saves.')}
  }
  function read(){
    const raw=contents();
    if(raw===null)return null;
    try{
      if(raw.length>limit)throw Error('This save is too large to open.');
      let slot;
      try{slot=JSON.parse(raw)}
      catch{throw Error('This save is damaged.')}
      // The last pre-search build used the same ordinary rules and packet.
      // Resume still reconstructs and compares every word before switching.
      const legacy=slot?.build==='3d748862f84ea0f64d4ec2d60c85549f35bb773f5cd14e3cc9f1ed8513e038da'||
        slot?.build==='a61b16f28fa93471162361855c2f1c749f54db2b096e971eb7be42c284e550fa'
        &&slot.record?.format===1;
      if(!slot||slot.format!==1||(!legacy&&slot.build!==simulationBuild))
        throw Error('This save needs a different version of Leafcutters.');
      const {record,savedAt,phase,check}=slot;
      validateSave(record,version);
      if(!Number.isSafeInteger(savedAt)||savedAt<=0||savedAt>8640000000000000||
         !Number.isFinite(phase)||phase<0||phase>=1||
         check!==saveChecksum([record.check,savedAt,phase]))throw Error('This save is damaged.');
      return {raw,savedAt,phase,seed:record.seed,seconds:record.second,record};
    }catch(error){return {raw,error:error.message}}
  }
  function unchanged(slot){
    if(contents()!==(slot?.raw??null))throw Error('The slot changed in another tab. Reopen this menu to check it.');
  }
  async function save(slot){
    // The worker processes the request after any in-flight ticks or
    // commands. The modal holds the clock until storage has committed.
    const {saved:record}=await capture();
    validateSave(record,version);
    const savedAt=Date.now(),fraction=phase();
    const raw=JSON.stringify({format:1,build:simulationBuild,record,savedAt,phase:fraction,
      check:saveChecksum([record.check,savedAt,fraction])});
    if(raw.length>limit)throw Error('This colony exceeds the local save limit.');
    function write(){
      unchanged(slot);
      // A single setItem is atomic on quota failure. Never erase first.
      try{browser.localStorage.setItem(key,raw)}
      catch{throw Error('Could not write to local storage. Check free space and site permissions.')}
    }
    if(browser.navigator.locks){
      // Some browsers report throws from a synchronous lock callback
      // as uncaught page errors. Deliver them to the dialog instead.
      const failure=await browser.navigator.locks.request(key,()=>{
        try{write()}catch(error){return error}
      });
      if(failure)throw failure;
    }else write();
  }
  async function load(slot){
    unchanged(slot);
    if(!slot?.record)throw Error('There is no compatible colony to resume.');
    await restore(slot.record,slot.phase);
  }
  return {read,save,load};
}
