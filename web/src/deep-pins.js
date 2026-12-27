// The roster is paused while open. Picking a card only moves the camera
// once the player asks to ride. Pins live in the expedition save.
function deepPins(session,{halt,resume,watch,save,name,jobs,cargo}){
  const w=session.world,{ants,rooms}=w;
  const panel=document.createElement('dialog');
  panel.id='pinPanel';
  panel.setAttribute('aria-labelledby','pinTitle');
  panel.innerHTML=`
    <div class="pinBar"><div><small></small><h2 id="pinTitle">Worker book</h2></div>
      <button id="pinClose" aria-label="Close worker book">×</button></div>
    <form id="pinFind">
      <input type="text" inputmode="numeric" placeholder="Worker number" aria-label="Worker number" maxlength="8" autocomplete="off">
      <button>Find</button><button id="pinBusy" type="button">On duty</button>
    </form>
    <div class="pinPage">
      <section id="pinCard"></section>
      <section><h3 id="pinHeading"></h3><div id="pinList"></div></section>
    </div>
    <p role="status" id="pinNote"></p>
    <div class="pinButtons"><button id="pinSave">Save expedition</button><button id="pinWatch">Ride</button></div>`;
  document.body.append(panel);
  const $=id=>panel.querySelector('#pin'+id);
  const input=panel.querySelector('input');
  const where=n=>n==null?'':name(rooms[n]);
  const role=d=>jobs[d.role]||'Worker';
  const job=d=>d.active?jobs[d.job]||'Resting':'Retired';
  const load=d=>d.cargo?(cargo[d.cargo]||d.cargo)+' #'+d.cargoId:'';
  const leg=d=>d.next!=null?'Next · '+where(d.next):where(d.room)||'On the trail';
  const live=d=>d.active?[load(d),leg(d)].filter(Boolean).join(' · '):'Retired at '+clockTime(d.retiredAt);
  const link=(id,label)=>'<button data-id="'+id+'">'+label+' #'+id+' ›</button>';
  let id=1,prior=0;
  function render(note=''){
    const d=deepWorkerRecord(w,id),pins=session.pins,star=pins.includes(id);
    panel.querySelector('small').textContent=clockTime(w.time)+' · '+(w.renewal?.active??ants.length).toLocaleString('en-US')+' active';
    const born=d.bornAt==null?'Founder':'Emerged '+clockTime(d.bornAt)+(d.nursery!=null?' · Nursery '+d.nursery:'');
    const rows=[];
    function line(label,value){
      if(value)rows.push('<div><dt>'+label+'</dt><dd>'+value+'</dd></div>');
    }
    line('Usual role',role(d));
    line('Started',born);
    if(d.previous)line('Replaced',link(d.previous,'Worker'));
    if(d.active){
      if(d.source!=null||d.destination!=null)line('Assignment',[...new Set([where(d.source),where(d.destination)].filter(Boolean))].join(' → '));
      if(d.lastDrop!=null&&d.lastRoom!=null)line('Last delivery',clockTime(d.lastDrop)+' · '+where(d.lastRoom));
      if(d.shiftEnd!=null)line('Shift',d.time>=d.shiftEnd?'Finishing up':'Ends after '+clockTime(d.shiftEnd));
    }else{
      const egg=d.successorEgg!=null?'Egg #'+d.successorEgg:'';
      if(d.successor)line('Successor',link(d.successor,'Worker'));
      else if(d.eggStage){
        line('Successor',({pending:'Waiting for an egg',clutch:egg+' · With queen',booked:egg+' · Assigned',carried:egg+' · In transit',brood:egg+' · '+d.meals+' of 8 meals'})[d.eggStage]);
        if(d.courier&&['booked','carried'].includes(d.eggStage))line('Handoff',link(d.courier,'Courier'));
      }
      if(d.cradle!=null)line('Nursery',String(d.cradle));
    }
    $('Card').innerHTML=`<div class="pinPortrait"><canvas aria-hidden="true"></canvas><div>
        <small>Worker #${id}</small><strong>${job(d)}</strong>
        <p>${live(d)}</p></div></div>
      <dl>${rows.join('')}</dl><button id="pinStar" aria-pressed="${star}">${star?'★ Unpin':'☆ Pin'} #${id}</button>`;
    deepWorkerPortrait(panel.querySelector('canvas'),w,id);
    $('Heading').textContent='Pinned · '+pins.length+' / '+deepPinLimit;
    $('List').innerHTML=pins.map(n=>{
      const p=deepWorkerRecord(w,n);
      return '<button data-id="'+n+'" aria-pressed="'+(n===id)+'"><b>#'+n+' · '+job(p)+'</b><span>'+live(p)+'</span></button>';
    }).join('')||'<p>Pin a worker to find her again after a walk, a change of cargo or the end of her shift.</p>';
    $('Note').textContent=note||'Save the expedition to keep these pins on this device.';
    $('Watch').disabled=!d.active;
    $('Watch').textContent=d.active?'Ride #'+id:'Retired';
    $('Star').onclick=()=>{
      if(session.togglePin(id))render();else render('Unpin a worker first. All eight places are taken.');
      $('Star').focus({preventScroll:true});
    };
  }
  function choose(n){
    if(!deepWorkerRecord(w,n)){
      $('Note').textContent='Enter a worker number from 1 to '+ants.length+'.';
      input.select();return;
    }
    id=n;input.value='';input.blur();render();panel.querySelector('.pinPage').scrollTop=0;
  }
  panel.onclick=e=>{
    const n=e.target.closest('[data-id]')?.dataset.id;
    if(n)choose(+n);
  };
  $('Find').onsubmit=e=>{
    e.preventDefault();
    const v=input.value.trim().replace(/^#/,'');
    choose(/^\d+$/.test(v)?Number(v):0);
  };
  $('Busy').onclick=()=>{
    for(const carried of [true,false])for(let i=0;i<ants.length;i++){
      const a=ants[(id+i)%ants.length];
      if(!a.retiredAt&&a.moving&&(!carried||a.cargo)){choose(a.id);return}
    }
    $('Note').textContent='No one is moving yet. Let the clock run for a moment.';
  };
  function close(){panel.close();resume(prior)}
  panel.oncancel=e=>{e.preventDefault();close()};
  $('Close').onclick=close;
  $('Watch').onclick=()=>{close();watch(ants[id-1])};
  $('Save').onclick=()=>{close();save()};
  return current=>{
    if(panel.open)return;
    prior=halt();
    panel.showModal();
    choose(current?.id??session.pins[0]??id);
  };
}

// Icons use CSS pixels even when the whole nest fits in the cutaway.
function pinOffset(scale){return Math.max(15,10*scale+12)}
function deepPinFlag(ctx,p,scale){
  ctx.save();
  ctx.translate(p.x,p.y);ctx.scale(1/scale,1/scale);
  ctx.translate(0,-pinOffset(scale));
  const label=scale>=1?'#'+p.id:'★';
  ctx.font='bold 12px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';
  const w=Math.max(20,ctx.measureText(label).width+12);
  ctx.fillStyle='#152013';ctx.strokeStyle='#e6ff9c';ctx.lineWidth=1.5;
  ctx.beginPath();ctx.roundRect(-w/2,-10,w,20,10);ctx.fill();ctx.stroke();
  ctx.fillStyle='#e6ff9c';ctx.fillText(label,0,0);
  ctx.beginPath();ctx.moveTo(-4,10);ctx.lineTo(0,15);ctx.lineTo(4,10);ctx.fill();
  ctx.restore();
}
