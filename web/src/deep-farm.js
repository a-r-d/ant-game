function deepFarm(world,pause,focus,ride){
  const panel=document.createElement('dialog');
  panel.id='farm';panel.setAttribute('aria-labelledby','farmTitle');
  panel.innerHTML=`
    <div><small>Fungus gardens</small><button aria-label="Close">×</button></div>
    <h2 id="farmTitle">Tend fresh leaves</h2>
    <p>How many extra harvests should workers try for each new bed?</p>
    <section aria-label="Harvest limit"></section>
    <p>Each harvest needs a tender and time to grow. Workers already assigned to beds finish their jobs. Only new beds use the new limit.</p>
    <footer></footer>
    <nav aria-label="Visit a garden"></nav>`;
  document.body.append(panel);
  const section=panel.querySelector('section'),nav=panel.querySelector('nav');
  panel.querySelector('button').onclick=()=>panel.close();
  for(const n of [0,1,2]){
    const btn=document.createElement('button');
    btn.textContent=n||'Off';btn.value=n;
    btn.onclick=()=>{world.setTending(n);panel.close();focus()};
    section.append(btn);
  }
  return ()=>{
    pause();
    const {level,started,extra,tended,expired}=world.mature;
    for(const btn of section.children)btn.setAttribute('aria-pressed',String(+btn.value===level));
    const fmt=n=>n.toLocaleString('en-US');
    const total=world.rooms.reduce((n,r)=>n+(r.beds?.length||0),0);
    panel.querySelector('footer').textContent=fmt(total)+' beds · '+fmt(started-tended)+' tending jobs · '+fmt(expired)+' expired\n'+
      fmt(tended)+' treatments · '+fmt(extra)+' extra portions\n'+
      fmt(world.renewal.active)+' active · '+fmt(world.stats.tired)+' tired · '+fmt(world.stats.born)+' born';
    nav.replaceChildren();
    const a=world.ants.find(a=>a.bed?.rounds.at(-1).arrivedAt)||world.ants.find(a=>a.bed);
    if(a){
      const btn=document.createElement('button');
      btn.textContent='Visit tender #'+a.id;
      btn.onclick=()=>{panel.close();ride(a)};
      nav.append(btn);
    }
    panel.showModal();
  };
}
