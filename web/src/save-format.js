// Shared by the storage UI and the worker. Only free play has
// this replay format. Both validation and replay have hard work limits.
const SAVE_DAY=86400, SAVE_ACTIONS=4096;
const saveInt=(value,max)=>Number.isInteger(value)&&value>=0&&value<=max;

function saveAction(row){
  if(!Array.isArray(row)||row.length<4||row.length>5||!saveInt(row[2],1))return false;
  if(row[1]==='order'){
    return row.length===5&&saveInt(row[3],7)&&(row[4]===0||(row[3]>0&&row[4]===60));
  }
  return row.length===4&&['dig','store','garden','soil'].includes(row[1])&&saveInt(row[3],1);
}

// Detect accidental edits, even to orders later overridden in the same
// second. This is a checksum, not authentication. Resume also runs the
// entire history in a fresh instance and compares every snapshot word.
function saveChecksum(value){
  const text=JSON.stringify(value);
  let hash=2166136261;
  for(let i=0;i<text.length;i++)hash=Math.imul(hash^text.charCodeAt(i),16777619);
  return hash>>>0;
}
function saveCheck({format,version,seed,start,second,actions,words,search}){
  const values=[format,version,seed,start,second,actions,words];
  if(format===2)values.push(search);
  return saveChecksum(values);
}

function validateSave(record,expectedVersion){
  const fields=['format','version','seed','start','second','actions','words','check'];
  if(record?.format===2)fields.push('search');
  if(!record||typeof record!=='object'||Array.isArray(record)||
      Object.keys(record).length!==fields.length||!fields.every(k=>Object.hasOwn(record,k))){
    throw Error('This save is incomplete.');
  }
  const {format,version,seed,start,second,actions,words,check}=record;
  if((format!==1&&format!==2)||version!==expectedVersion)throw Error('This save needs a different version of Leafcutters.');
  if(!saveInt(seed,0xffffffff)||!saveInt(start,7200)||!saveInt(second,SAVE_DAY)||second<start){
    throw Error('Invalid seed or colony age.');
  }
  if(format===2&&(!Array.isArray(record.search)||record.search.length!==2||
      !saveInt(record.search[0],second)||!saveInt(record.search[1],second))){
    throw Error('Invalid scout reports.');
  }
  if(!Array.isArray(actions)||actions.length>SAVE_ACTIONS)throw Error('Invalid order history.');
  let at=start;
  for(const row of actions){
    if(!saveAction(row)||!saveInt(row[0],second)||row[0]<at)throw Error('Invalid order history.');
    at=row[0];
  }
  // ant_protocol::snapshot header, then up to 256 six-word trips.
  const header=2570;
  if(!Array.isArray(words)||words.length<header||words.length>header+6*256||
      (words.length-header)%6!==0||words[0]!==version||words[1]!==second||
      words[2]!==words.length||words[2523]!==1)throw Error('Invalid colony snapshot.');
  for(const word of words)if(!saveInt(word,0xffffffff))throw Error('Invalid colony snapshot.');
  if(check!==saveCheck(record))throw Error('The saved data has changed or is damaged.');
}
