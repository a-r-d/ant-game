function deepRelief(world,pause,follow){
  const panel=document.createElement('dialog');
  panel.id='relief';
  panel.setAttribute('aria-labelledby','reliefTitle');
  panel.innerHTML=`
    <div><small>Worker assignments</small><button aria-label="Close">×</button></div>
    <h2 id="reliefTitle">Nursery relief</h2>
    <p>Send rested workers to hungry brood. Every portion they take leaves one less for tired adults.</p>
    <section aria-label="Incoming portions"></section>
    <p>Call for help when fewer than this many portions are on the way. Regular nurses keep working. Turning relief off lets existing trips finish.</p>
    <footer></footer>`;
  document.body.append(panel);
  panel.querySelector('button').onclick=()=>panel.close();
  const section=panel.querySelector('section');
  for(const n of [0,1,4,8]){
    const btn=document.createElement('button');
    btn.textContent=n||'Off';btn.value=n;
    btn.onclick=()=>{world.setBalance(n);panel.close();follow()};
    section.append(btn);
  }
  return ()=>{
    pause();
    for(const btn of section.children)btn.setAttribute('aria-pressed',String(+btn.value===world.balance.limit));
    const rooms=world.rooms.filter(r=>r.type==='nursery'&&r.open);
    const worst=Math.max(0,...rooms.map(r=>r.longestWait));
    const missed=rooms.reduce((sum,r)=>sum+r.missedMeals,0);
    panel.querySelector('footer').textContent=world.balance.sent+(world.balance.sent===1?' call · ':' calls · ')+world.balance.switches+' outside the nursing crew\n'+
      clockTime(worst)+' longest wait · '+missed+' missed feeds\n'+world.stats.adultMeals+' adult meals · '+world.stats.tired+' tired';
    panel.showModal();
  };
}
