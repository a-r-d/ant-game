// Pause one expedition while browsing independent local replay snapshots.
// Only explicit saves and confirmed replacement/deletion write storage.
function deepAlbum({save,close}={}){
  const store=deepArchive(),panel=document.createElement('dialog');
  panel.id='fieldAlbum';panel.setAttribute('aria-labelledby','albumTitle');
  panel.innerHTML=`
    <header><div><small>On this device · Six slots</small><h2 id="albumTitle">Colony archive</h2></div>
      <button type="button" aria-label="Close archive">×</button></header>
    <p>${save?'Save this moment or revisit another colony.':'Use Explore → Archive during an expedition to keep a moment.'} Your usual expedition save stays separate.</p>
    <div class="albumGrid"></div>
    <form hidden><label>Snapshot name<input required maxlength="32" autocomplete="off"></label>
      <button class="albumHot">Save</button><button type="button">Cancel</button></form>
    <div role="status"></div>`;
  document.body.append(panel);
  const grid=panel.querySelector('.albumGrid'),form=panel.querySelector('form');
  const entry=form.querySelector('input'),status=panel.querySelector('[role=status]');
  const submit=form.querySelector('button');
  panel.querySelector('header button').onclick=()=>panel.close();
  panel.onclose=()=>{panel.remove();close?.()};
  const label=row=>row.status==='valid'?row.name:'Slot '+row.slot;
  function element(parent,tag,text,action){
    const e=document.createElement(tag);
    e.textContent=text;
    if(action)e.onclick=action;
    parent.append(e);
    return e;
  }
  let target=null;
  function dismiss(){
    form.hidden=true;
    if(target)grid.querySelector('[data-slot="'+target.slot+'"] button')?.focus();
    target=null;
  }
  panel.oncancel=e=>{if(target){e.preventDefault();dismiss()}};
  form.lastElementChild.onclick=dismiss;
  function edit(row){
    target=row;status.textContent='';
    form.hidden=false;
    submit.textContent=(row.status==='empty'?'Save to ':'Replace ')+row.slot;
    entry.value=label(row);
    entry.focus();entry.select();
  }
  form.onsubmit=e=>{
    e.preventDefault();
    const row=target;
    if(!row||!save)return;
    try{
      const raw=save();
      if(row.status!=='empty'&&!confirm('Replace “'+label(row)+'” in slot '+row.slot+'?'))return;
      const saved=store.save(row.slot,entry.value,raw,row);
      dismiss();render('Saved “'+saved.name+'” at '+clockTime(saved.time));
    }catch(err){status.textContent=err.message}
  };
  function remove(row){
    if(!confirm('Delete “'+label(row)+'” from this device?'))return;
    try{store.remove(row.slot,row);dismiss();render('Slot '+row.slot+' is empty.')}
    catch(err){status.textContent=err.message}
  }
  function render(note=''){
    status.textContent=note;
    grid.replaceChildren();
    for(const row of store.list()){
      const card=element(grid,'article','');
      card.dataset.slot=row.slot;
      const valid=row.status==='valid';
      const title=element(card,'h3',valid?row.slot+' · '+row.name:label(row));
      title.dir='auto';
      if(valid){
        const canvas=element(card,'canvas','');
        canvas.setAttribute('aria-hidden','true');
        deepMiniature(canvas,row.record);
        const where=row.record.walk?.active?'Walk · '+(row.record.walk.held?'Holding':'On route'):row.ant?'Worker #'+row.ant:row.room>=0?'Room '+row.room:'Overview';
        element(card,'p',clockTime(row.time)+' · '+where+(row.pins?' · ★ '+row.pins:''));
        element(card,'small',new Date(row.savedAt).toLocaleString(undefined,{dateStyle:'medium',timeStyle:'short'}));
      }else element(card,'p',row.status==='empty'?'Empty':row.status==='broken'?'Unreadable snapshot':'Storage unavailable');
      const actions=element(card,'div','');
      if(valid){
        const a=element(actions,'a','Resume',e=>{
          if(save&&!confirm('Leave this expedition? Unsaved progress will be lost.')){e.preventDefault();return}
          try{store.read(row.slot)}catch(error){e.preventDefault();status.textContent=error.message}
        });
        a.href='?deep=resume&slot='+row.slot;
      }
      if(save&&row.status!=='unavailable')element(actions,'button',row.status==='empty'?'Save here':'Replace',()=>edit(row));
      if(valid||row.status==='broken')element(actions,'button','Delete',()=>remove(row));
    }
  }
  panel.showModal();render();
}
