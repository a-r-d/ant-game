// Read only the live colony or its one recorded deadline. Each button
// delegates to a normal expedition order so resume reproduces the score.
function deepPreparation({world,advance,watch,pause,visit,seed,policyChanged}){
  const plan=world.preparation;
  const page=document.createElement('dialog');
  page.id='preparation';
  page.setAttribute('aria-labelledby','prepTitle');
  page.innerHTML=`
    <div class="prepRow"><small>Colony challenge</small><button id="prepClose" aria-label="Close challenge">×</button></div>
    <h2 id="prepTitle">Before the rain</h2>
    <p id="prepIntro">Meet all three goals at 20:00, before the ford floods. Tap a goal to see the work. Return via Explore → Before the rain.</p>
    <div id="prepScore" aria-live="polite">
      <button class="prepRow" data-place="dig"><b>Open gallery 103</b><span id="prepGallery"></span></button>
      <button class="prepRow" data-place="shift"><b>Keep 2,450 active adults</b><span id="prepAdults"></span></button>
      <button class="prepRow" data-place="scout"><b>Get a Guava report</b><span id="prepScout"></span></button>
    </div>
    <p id="prepNote"></p>
    <div id="prepOrders">
      <button id="prepCrew"><b>Digging crew</b><em></em></button>
      <button id="prepMeals"><b>Garden meals</b><em></em></button>
      <button id="prepRoute"><b>Send scouts</b><em></em></button>
    </div>
    <p id="prepTip">A dedicated crew delays other digs. Reserving food for brood can leave adults tired. Early scouts leave with 15% of a crop still free.</p>
    <div class="prepRow">
      <button id="prepWatch">Watch the colony</button>
      <button id="prepStep">+5 min</button>
      <button id="prepFinish">To 20:00</button>
      <a hidden id="prepAgain" href="?deep=living">Try again</a>
    </div>`;
  document.body.append(page);
  const el=id=>page.querySelector('#prep'+id);
  function mark(key,value,done){
    el(key).textContent=value;
    el(key).classList.toggle('met',done);
  }
  function update(){
    const final=plan.result,score=final||deepReadiness(world);
    const {open,active,guava,tired,passed,t}=score;
    el('Title').textContent=final?(passed?'Ready for the rain':'Time is up'):'Before the rain';
    if(final)el('Intro').textContent='At 20:00 you met '+[open,active>=2450,guava].filter(Boolean).length+' of 3 goals. Tap a goal to visit the live colony.';
    mark('Gallery',open?'Open':'Closed',open);
    mark('Adults',active.toLocaleString('en-US'),active>=2450);
    mark('Scout',guava?'Reported':'Awaiting scout',guava);
    el('Note').textContent=clockTime(t)+'  ·  '+tired.toLocaleString('en-US')+' tired adults';
    el('Crew').lastElementChild.textContent=world.works.enabled?'Level 12 route':'All sites';
    el('Meals').lastElementChild.textContent=world.reserveBrood?'Brood reserve':'Shared';
    el('Route').lastElementChild.textContent=world.proactive?'Early':'After last leaf';
    for(const k of ['Orders','Tip','Finish'])el(k).hidden=!!final;
    el('Step').hidden=t+300>=plan.deadline;
    el('Again').hidden=!final;
  }
  for(const button of page.querySelectorAll('[data-place]')){
    button.onclick=()=>{page.close();visit(button.dataset.place)};
  }
  el('Again').href='?deep=living&seed='+seed;
  function open(){
    pause();update();page.showModal();
  }
  function refresh(){policyChanged();update()}
  el('Crew').onclick=()=>{world.setProject(!world.works.enabled);refresh()};
  el('Meals').onclick=()=>{world.setReserveBrood(!world.reserveBrood);refresh()};
  el('Route').onclick=()=>{world.relay(!world.proactive);refresh()};
  el('Watch').onclick=()=>{page.close();watch()};
  el('Close').onclick=()=>page.close();
  async function step(end){
    page.close();
    await advance(end);
    open();
  }
  el('Step').onclick=()=>step(Math.min(plan.deadline,world.time+300));
  el('Finish').onclick=()=>step(plan.deadline);
  return open;
}
