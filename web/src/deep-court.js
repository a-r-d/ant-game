// The pool counts workers walking back, waiting at the queen and carrying
// an egg on a repeat trip. Ride buttons always point to a live worker.
function deepCourt(world,pause,follow,ride){
  const panel=document.createElement('dialog');
  panel.id='court';
  panel.setAttribute('aria-labelledby','courtTitle');
  panel.innerHTML=`
    <div><small>Egg transport</small><button aria-label="Close">×</button></div>
    <h2 id="courtTitle">Queen’s couriers</h2>
    <p>After a delivery, how many workers can return to the queen for another egg?</p>
    <section aria-label="Crew limit"></section>
    <p>Couriers walk back empty. They can wait up to 48 seconds at the clutch. More eggs mean more mouths to feed. Reduce the crew to free workers as trips finish.</p>
    <div id="courtBar" aria-hidden="true"><i></i><b></b></div>
    <footer></footer>
    <nav aria-label="Ride with a courier"></nav>`;
  document.body.append(panel);
  panel.querySelector('button').onclick=()=>panel.close();
  const section=panel.querySelector('section'),nav=panel.querySelector('nav');
  for(const n of [0,12,48,96]){
    const btn=document.createElement('button');
    btn.textContent=n||'Off';btn.value=n;
    btn.onclick=()=>{world.setShuttle(n);panel.close();follow()};
    section.append(btn);
  }
  return ()=>{
    pause();
    const {crew,limit,reused,returned}=world.shuttle;
    for(const btn of section.children)btn.setAttribute('aria-pressed',String(+btn.value===limit));
    nav.replaceChildren();
    const team=crew.map(id=>world.ants[id-1]);
    for(const [label,test] of [
      ['Returning',a=>a.job==='returning'&&a.route],
      ['At clutch',a=>a.job==='returning'&&!a.route],
      ['Carrying',a=>a.cargo==='egg']
    ]){
      const a=team.find(test);
      if(!a)continue;
      const btn=document.createElement('button');
      btn.textContent=label+' · Ride #'+a.id;
      btn.onclick=()=>{panel.close();ride(a)};
      nav.append(btn);
    }
    const {laying}=world.queen;
    const rooms=world.rooms.filter(r=>r.open&&r.type==='nursery');
    const total=16*rooms.length;
    const sum=key=>rooms.reduce((n,r)=>n+r[key],0);
    const brood=sum('brood'),incoming=sum('eggIncoming');
    const waiting=rooms.filter(r=>r.brood&&r.hungrySince!=null).length;
    panel.querySelector('#courtBar i').style.width=100*brood/total+'%';
    panel.querySelector('#courtBar b').style.width=100*incoming/total+'%';
    panel.querySelector('footer').textContent=(laying?'':'Queen resting · ')+
      brood+' / '+total+' cradles filled · '+incoming+' reserved\n'+
      waiting+' rooms hungry · '+sum('missedMeals').toLocaleString('en-US')+' missed feeds\n'+
      crew.length+' on duty · '+returned+(returned===1?' return · ':' returns · ')+reused+(reused===1?' repeat':' repeats');
    panel.showModal();
  };
}
