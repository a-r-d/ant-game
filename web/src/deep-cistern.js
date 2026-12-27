// Reservations and deliveries belong to the colony. This panel only
// reads its live ledger and issues a new assignment limit.
function deepCistern(world,pause,focus,ride,visit){
  const panel=document.createElement('dialog');
  panel.id='cistern';panel.setAttribute('aria-labelledby','cisternTitle');
  panel.innerHTML=`
    <div><small>Storm collection</small><button aria-label="Close">×</button></div>
    <h2 id="cisternTitle">Catch the rain</h2>
    <p>How many spare workers can carry drops from the surface?</p>
    <section aria-label="Water crew limit"></section>
    <p>Promised drops stay safe. Surplus drains after the storm. One drop gives a bed one more harvest if a tender arrives in time.</p>
    <footer></footer>
    <nav aria-label="Inspect the water supply"></nav>`;
  document.body.append(panel);
  const section=panel.querySelector('section'),nav=panel.querySelector('nav');
  panel.querySelector('button').onclick=()=>panel.close();
  for(const n of [0,600,1500,3000]){
    const btn=document.createElement('button');
    btn.textContent=n||'Off';btn.value=n;
    btn.onclick=()=>{world.setCistern(n);panel.close();focus()};
    section.append(btn);
  }
  return ()=>{
    pause();
    const c=world.cistern;
    for(const btn of section.children)btn.setAttribute('aria-pressed',String(+btn.value===c.limit));
    panel.querySelector('footer').textContent=
      c.collected+' caught · '+c.overflow+' spilled · '+c.evaporated+' drained\n'+
      (c.stock-c.reserved)+' free · '+c.reserved+' promised · '+(c.picked-c.delivered)+' carried\n'+
      (c.delivered-c.used)+' stored · '+c.used+' used · '+c.expired+' expired\n'+
      c.fruited+' portions harvested · '+world.ants.filter(a=>a.moving).length+' moving';
    nav.replaceChildren();
    function button(text,action){
      const btn=document.createElement('button');
      btn.textContent=text;btn.onclick=()=>{panel.close();action()};
      nav.append(btn);
    }
    for(const b of world.catchment?.basins??[c]){
      const r=world.rooms[b.source];
      if(r.known)button(r.name+' basin',()=>{focus();visit(r)});
    }
    const a=world.ants.find(a=>a.cargo==='water')||world.ants.find(a=>a.drop);
    if(a)button('Ride #'+a.id,()=>ride(a));
    if(c.arrival)button('Garden '+c.arrival.room,()=>visit(world.rooms[c.arrival.room]));
    panel.showModal();
  };
}
