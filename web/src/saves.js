// Keep the exact slot the player saw through confirmation. A different
// tab may replace it before the player decides.
function saveMenu({enabled,paused,setPaused,current,read,save,load}){
  if(!enabled)return {open(){},sync(){}};
  const dialog=$('saveMenu'),write=$('saveNow'),resume=$('loadNow');
  const close=$('saveClose'),cancel=$('saveCancel'),confirm=$('saveConfirm');
  let slot,wasPaused,busy=false,choice=null;
  $('saves').prepend($('clock'));
  $('saves').hidden=$('guideSaves').hidden=false;
  $('saves').onclick=$('guideSaves').onclick=()=>open();

  function describe({seconds,seed}){
    const parts=[Math.floor(seconds/3600),Math.floor(seconds/60)%60,seconds%60];
    if(!parts[0])parts.shift();
    return parts.map(n=>String(n).padStart(2,'0')).join(':')+' · Seed '+seed;
  }
  function status(text,warning=false){
    $('saveStatus').textContent=text;
    $('saveStatus').classList.toggle('warning',warning);
  }
  function sync(){
    if(!dialog.open)return;
    const game=current();
    $('saveCurrent').textContent=game?describe(game):'Starting…';
  }
  function refresh(message='',warning=false){
    const game=current();
    const limit=game.seconds>SAVE_DAY?'This game exceeds the 24-hour save limit.':'';
    $('saveCurrent').textContent=describe(game);
    let blocked=false;
    try{slot=read()}
    catch(error){
      blocked=true;
      slot={error:error.message||'This browser blocked access to local saves.'};
    }
    $('slotTitle').textContent=blocked?'Storage unavailable':!slot?'No saved game':
      slot.error?'Unreadable save':'Saved game';
    $('saveSlot').classList.toggle('warning',!!slot?.error);
    $('saveSlot').textContent=slot?.error||(slot?describe(slot):'One slot available');
    $('saveDate').textContent=slot?.savedAt?new Date(slot.savedAt).toLocaleString(undefined,{
      dateStyle:'medium',timeStyle:'short'
    }):'';
    choice=null;
    $('saveQuestion').hidden=true;
    write.disabled=blocked||!!limit;
    resume.disabled=!slot||!!slot.error;
    write.classList.toggle('primary',resume.disabled);
    status(message||limit,warning||!!limit);
  }
  function open(){
    if(dialog.open||!current())return;
    if($('guide').open)$('guide').close();
    wasPaused=paused();
    setPaused(true);
    refresh();
    dialog.showModal();
  }
  function dismiss(){
    if(busy)return;
    dialog.close();
    if(!wasPaused)setPaused(false);
  }
  function ask(action){
    if(busy||choice)return;
    choice=action;
    write.disabled=resume.disabled=true;
    status(action===save
      ?'Replace the saved game? You won’t be able to recover the previous save.'
      :'Resume the saved game? You’ll lose any unsaved progress in the current game.',true);
    confirm.textContent=action===save?'Replace save':'Resume game';
    $('saveQuestion').hidden=false;
    cancel.focus();
  }
  function back(){
    if(busy)return;
    const button=choice===save?write:resume;
    refresh();
    (button.disabled?close:button).focus();
  }
  async function run(action){
    if(!action||busy)return;
    busy=true;
    for(const button of dialog.querySelectorAll('button'))button.disabled=true;
    status(action===save?'Saving both colonies…':'Restoring both colonies…');
    try{
      await action(slot);
      if(action===load){
        // The new game has its own clock, paused at normal speed.
        dialog.close();
      }else{
        refresh('Game saved in this browser.');
      }
    }catch(error){
      refresh(error.message||'Couldn’t complete that action. Your game is still open.',true);
    }finally{
      busy=false;
      close.disabled=confirm.disabled=cancel.disabled=false;
      if(dialog.open)$('saveTitle').focus();
    }
  }
  write.onclick=()=>slot?ask(save):run(save);
  resume.onclick=()=>ask(load);
  confirm.onclick=()=>run(choice);
  cancel.onclick=back;
  close.onclick=dismiss;
  dialog.oncancel=e=>{
    e.preventDefault();
    if(choice)back();else dismiss();
  };
  return {open,sync};
}
