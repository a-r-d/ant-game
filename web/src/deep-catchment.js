// Redirect only future rain. Existing assignments and the standing
// queues belong to the simulation and survive each change of policy.
function deepCatchment(world,{pause,focus,visit,ride,water,panorama}){
  const panel=document.createElement('dialog');
  panel.id='basins';panel.setAttribute('aria-labelledby','basinTitle');
  panel.innerHTML=`
    <div><small>Surface trails</small><button aria-label="Close">×</button></div>
    <h2 id="basinTitle">Divide the rain</h2>
    <p></p>
    <section aria-label="Catch future rain"></section>
    <article></article>
    <nav><button>Water crew</button><button>Trail overlook</button></nav>`;
  document.body.append(panel);
  const split=world.catchment,section=panel.querySelector('section'),rows=panel.querySelector('article');
  const close=()=>panel.close();
  panel.querySelector('button').onclick=close;
  const [crew,look]=panel.querySelectorAll('nav button');
  crew.onclick=()=>{close();water()};
  look.onclick=()=>{close();panorama()};
  for(const share of [0,50,100]){
    const b=document.createElement('button');
    b.value=share;b.textContent=['Piper','Both','Inga'][share/50];
    b.onclick=()=>{world.setCatchment(share);close();focus()};
    section.append(b);
  }
  return ()=>{
    pause();
    const over=world.time>=(world.monsoon?.end??world.grove.ford.end);
    for(const b of section.children){
      b.disabled=over;
      b.setAttribute('aria-pressed',String(+b.value===split.share));
    }
    panel.querySelector('p').textContent=over?'Rain stopped. Collectors finish promised trips.':
      split.openedAt==null?'Piper gets all the rain until a scout reports Inga. Set the plan for when the second trail opens.':
      'Each cup holds 1,200 drops. Split new rain equally or send it all to one cup. Existing claims stay put.';
    rows.replaceChildren();
    for(const [i,b] of split.basins.entries()){
      const item=document.createElement('section'),r=world.rooms[b.source];
      if(i&&split.openedAt==null){
        item.textContent='Inga · Awaiting a scout report';rows.append(item);continue;
      }
      const title=document.createElement('strong');
      title.textContent=r.name+' · '+b.stock+' drops · '+b.queue.length+' queued';
      const bar=document.createElement('progress');
      bar.max=b.capacity;bar.value=b.stock;bar.setAttribute('aria-label',r.name+' fill');
      const readout=document.createElement('small');
      readout.textContent=(b.stock-b.reserved)+' free · '+b.overflow+' spilled · '+b.delivered+' delivered · '+b.fruited+' portions';
      item.append(title,bar,readout);
      const cup=document.createElement('button');
      cup.textContent='Visit '+r.name;
      cup.onclick=()=>{close();visit(r)};item.append(cup);
      const a=world.ants[b.queue[0]-1]||world.ants.find(a=>a.drop?.source===b.source&&a.cargo)||world.ants.find(a=>a.drop?.source===b.source);
      if(a){
        const btn=document.createElement('button');
        btn.textContent='Ride #'+a.id;
        btn.onclick=()=>{close();ride(a)};item.append(btn);
      }
      rows.append(item);
    }
    panel.showModal();
  };
}
