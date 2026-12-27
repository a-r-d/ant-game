// Display only what the two nests have learned. Unreported stock is not zero.
// The worker owns all orders, their duration and the outcome of a race.
const races = [
  {name:'The crowded tree', seed:29, start:1066},
  {name:'Across the creek', seed:24, start:540},
  {name:'A dwindling harvest', seed:43, start:540},
];
const sites = ['Nest entrance', 'Guava', 'Cecropia', 'Vine', 'Creek crossing', 'Fan maidenhair','Heliconia','Root crossing','Piper','Inga','Cacao','Creek crossing','Cacao grove','Buttress roots','On the twig','Blue morpho','Creek beetle','Cacao flower'];
// Site 4 is the original crossing bookmark and 5 is the fern.
const plantCamera=id=>id>4?id+3:id===4?6:id;
const plants = [
  '<path fill="#85b568" d="M7 32Q-3 13 29 3Q37 31 7 32Z"/><path d="M3 37 26 8M10 29l1-12m5 6 10-4m-6-1v-7M9 30l10-2"/>',
  '<path fill="#83af75" d="M17 32 1 26 11 23 0 12 13 17 17 1 21 17 34 10 24 23 34 26Z"/><path d="M17 39V10m0 18 12-14M17 28 5 16m12 12 11-2M17 28l-11-2"/>',
  '<path fill="#b0bf58" d="M10 30Q-7 16 9 13Q12 1 31 4Q32 23 10 30Z"/><path d="M4 38q8-3 7-11L28 7M13 25l-4-8m7 5 9-4m-6 0-2-8"/>',
  '<path fill="#72a75a" d="M16 39Q3 33 2 17Q16 21 16 39M18 32Q19 18 35 14Q35 30 18 32"/><path stroke="#eccc73" fill="#e46236" d="M18 30Q6 26 4 14L17 19L17 12Q10 9 12 1L20 8L20 14L31 5Q29 17 20 20Z"/>',
  '<path fill="#72ab57" d="M20 36Q-1 27 7 8Q29 9 20 36Z"/><path d="M11 13 21 38m-6-13-6-5m7 6 2-7"/><path stroke="#f7d990" stroke-width="3" d="M21 32Q35 14 23 4"/>',
  '<path fill="#80b34d" d="M17 29Q2 32 2 17Q13 16 17 29M18 31Q19 18 34 19Q32 31 18 31M17 16Q6 16 7 3Q18 4 17 16M19 17Q18 3 29 4Q31 13 19 17"/><path d="M18 39V10"/>',
  '<path fill="#7ca052" d="M16 16Q1 16 3 2Q16 3 16 16M18 12Q24 0 35 5Q30 16 18 12"/><path d="M18 24Q20 13 15 3"/><path fill="#e99b35" stroke="#fcd778" d="M17 13Q32 15 23 33L17 39Q4 31 9 20Q11 14 17 13Z"/><path stroke="#9a5422" d="M17 14Q10 25 17 37M18 14Q24 23 18 37"/>'
];

function trailBook({race,order,visit,switchSide}){
  const drawer=$('routes');
  const scenario=races[race-1];
  const choices=[0,0];
  let previous,side=0;
  const set=(id,value)=>{if($(id).textContent!==String(value))$(id).textContent=value};
  const age=s=>s<60?s+'s':Math.floor(s/60)+'m';
  const name=()=>side?'East':'West';
  function open(show){
    drawer.hidden=!show;
    document.body.classList.toggle('trailOpen',show);
    $('trails').setAttribute('aria-expanded',String(show));
    if(show&&previous)showReport(previous);
  }
  $('trails').onclick=()=>open(drawer.hidden);
  $('dismiss').onclick=()=>{open(false);$('trails').focus()};
  $('directive').onclick=()=>open(true);
  $('switchNest').onclick=switchSide;
  $('races').onclick=()=>$('raceMenu').showModal();
  $('exitRace').onclick=()=>$('raceMenu').close();
  $('leaveRace').hidden=!scenario;
  if(scenario){
    $('score').hidden=false;
    set('season','0'+race+'  /  '+scenario.name.toUpperCase());
    $('again').href='?race='+race;
    $('next').href='?race='+(race%races.length+1);
  }
  // Only static, authored botanical illustrations go into this template.
  $('plants').innerHTML=plants.map((art,i)=>{
    const id=i+1;
    const name=sites[plantCamera(id)];
    return `<div class="plant" id="plant${id}">
      <button class="pick" data-pick="${id}" aria-pressed="false">
        <svg aria-hidden="true" viewBox="0 0 36 40" stroke="#e4edab">${art}</svg>
        <span><b>${name}</b><i id="who${id}"></i><small id="summary${id}"></small></span>
      </button>
      <button class="visit" data-visit="${id}" title="Visit ${name}" aria-label="Visit ${name}">
        <svg viewBox="0 0 24 24"><path d="M2 12Q12-2 22 12Q12 26 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>
      </button>
    </div>`;
  }).join('');
  drawer.querySelectorAll('[data-visit]').forEach(b=>b.onclick=()=>{
    visit(b.closest('.plant')?plantCamera(+b.dataset.visit):+b.dataset.visit);open(false);
  });
  drawer.querySelectorAll('[data-pick]').forEach(b=>b.onclick=()=>{
    choices[side]=+b.dataset.pick;
    if(previous)showReport(previous);
  });
  function send(patch,seconds){
    if(!previous||(scenario&&side))return;
    if(patch)choices[side]=patch;
    order(patch,seconds);
  }
  $('minute').onclick=()=>send(choices[side],60);
  $('hold').onclick=()=>send(choices[side],0);
  $('release').onclick=()=>send(0,0);
  $('prefer').onchange=e=>send(+e.target.value,0);
  function showReport(frame){
    const n=3+side*10, b=reportAt(side);
    const target=frame[n+7],other=frame[3+(1-side)*10+7],pref=frame[n+8];
    const known=i=>i>0 && trailKnown(frame,side,i-1);
    const chosen=[choices[side],pref,target,1,2,3,4,5,6,7].find(known)||1;
    choices[side]=chosen;
    set('nestName',name()+' colony');
    $('visitRoot').hidden=!known(4);
    set('food',foodAmount(frame[n+4]));
    set('brood',frame[n+9]);
    set('winged',frame[b+1]+'/16');
    set('flights',frame[n+6]);
    for(let i=1;i<=PATCHES;i++){
      const p=b+6+5*(i-1);
      const row=$('plant'+i),shared=i===target&&i===other;
      const surveying=frame[trailAt(side,i-1)]>0;
      row.hidden=i>=4&&!surveying;
      if(row.hidden)continue;
      row.classList.toggle('unseen',!known(i));
      row.querySelector('b').textContent=known(i)?paths[i]:i===5&&frame.bare?.[side]?'Piper':'Uncharted';
      row.querySelector('.pick').disabled=!known(i);
      const look=row.querySelector('.visit');
      look.disabled=!known(i);
      look.title=known(i)?'Visit '+paths[i]:'Awaiting scout report';
      look.setAttribute('aria-label',look.title);
      row.classList.toggle('chosen',known(i)&&i===chosen);
      row.querySelector('.pick').setAttribute('aria-pressed',String(known(i)&&i===chosen));
      if(!known(i)){
        set('who'+i,'');
        set('summary'+i,i===5&&frame.bare?.[side]?'Stripped':surveying?'Scout searching':'No scout yet');
        continue;
      }
      $('who'+i).classList.toggle('shared',shared);
      set('who'+i,shared?'Both colonies':i===target?'Active':i===other?(side?'West':'East'):'');
      const root=rootAt(side);
      let length=frame[p+4]+'s';
      if(i===4){
        if(frame[root+5]&&!frame[root+2])length='Closed';
        else if(soilReady(frame,side)&&frame[root+2])length='104/112s';
      }
      const spent=finitePlant(frame,i)&&!frame[STOCK+(i-1)*STOCK_STRIDE+1];
      set('summary'+i,(spent?'Stripped':length)+' · '+frame[p+2]+' hauling · '+frame[p+3]+' delivered');
    }
    const p=b+6+5*(chosen-1);
    let description=frame[p]===0xffffffff?'Waiting for the first scout.':
      frame[p]+' fragments reported '+age(frame[p+1])+' ago.';
    if(chosen===target&&frame[b+4])description+=' Lost '+frame[b+4]+' cuts to the rival.';
    else if(chosen===pref&&pref!==target)description+=' Next dispatch depends on available leaves.';
    else if(chosen===other)description+=' Both nests can compete for the same leaves.';
    set('report',known(chosen)?paths[chosen]+' · '+description:'Orders unlock when a scout reports food.');
    $('minute').disabled=$('hold').disabled=!known(chosen);
    $('actions').hidden=$('prefer').disabled;
    $('rival').hidden=!$('actions').hidden;
    $('release').hidden=!pref;
    set('mode',pref?paths[pref]+' · '+(frame[b]?frame[b]+'s left':'Standing order'):'Automatic · Scouts choose the trail');
  }
  function update(frame,currentSide){
    if(frame===previous&&currentSide===side)return;
    previous=frame;side=currentSide;
    const n=3+side*10,b=reportAt(side),pref=frame[n+8];
    $('farKey').hidden=!trailKnown(frame,side,3);
    set('farKey',trailKnown(frame,side,6)?' · 4 · 5 · 6 · 7':trailKnown(frame,side,5)?' · 4 · 5 · 6':trailKnown(frame,side,4)?' · 4 · 5':' · 4');
    $('prefer').disabled=!!(scenario&&side);
    $('prefer').value=String(pref);
    for(let i=1;i<=PATCHES;i++){
      const option=$('prefer').options[i];
      option.hidden=i>=4&&!frame[trailAt(side,i-1)];
      option.disabled=!trailKnown(frame,side,i-1);
      option.textContent=option.disabled?'Uncharted':paths[i];
    }
    $('directive').hidden=!pref;
    set('directive',pref?'Favoring '+paths[pref]+' · '+(frame[b]?frame[b]+'s':'Hold'):'');
    if(!drawer.hidden)showReport(frame);
    if(!scenario||frame[WINNER])return;
    for(const [id,base] of [['west',23],['east',reportAt(1)]]){
      $(id).value=frame[base+1];
      set(id+'Count',frame[base+1]+' / 16');
    }
  }
  function finish(winner){
    open(false);
    $('standings').hidden=true;$('replay').hidden=false;
    set('outcome',['','West wins!','East wins','A tie!'][winner]);
    set('objective',winner===3?'Both colonies launched together.':
      (winner===1?'Your colony':'The rival colony')+' launched 16 winged ants first.');
  }
  return {update,open,finish,reset(){choices.fill(0);previous=undefined;open(false)}};
}
