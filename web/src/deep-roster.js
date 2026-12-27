// One paused census. The time step and rides operate on the existing world.
function deepRoster(world,{pause,resume,advance,ride,projects}){
  const dialog=document.createElement('dialog');
  dialog.id='roster';
  dialog.setAttribute('aria-labelledby','rosterHeading');
  document.body.append(dialog);
  const digits=n=>n.toLocaleString('en-US');
  let prior=0;
  function leave(rate=prior){dialog.close();resume(rate)}
  dialog.oncancel=e=>{e.preventDefault();leave()};
  function snapshot(){
    const {groups,active,retired,minims,moving,loaded,tired,nursery:n,garden:g,signals}=deepLabor(world);
    const now=clockTime(world.time);
    const list=groups.map(r=>{
      const share=(100*r.count/active)||0;
      return '<button data-ant="'+r.ant+'" data-group="'+r.id+'"'+(r.ant?'':' disabled')+'>'+
        deepBadge(r.id)+'<span>'+r.label+'<b>'+digits(r.count)+'</b></span>'+
        '<small>'+digits(r.loaded)+' loaded · '+digits(r.tired)+' tired</small>'+
        '<i style="--share:'+share+'%"></i></button>';
    }).join('');
    const notes=signals.map(s=>'<button data-room="'+s.room+'" data-ant="'+s.ant+'">'+s.text+' <span>Visit ›</span></button>').join('');
    dialog.innerHTML=`
      <header>
        <div><small>Worker census · ${now}</small>
          <h2 id="rosterHeading">${digits(active)} workers</h2></div>
        ${deepBadge('queen')}
        <button id="rosterExit" aria-label="Return to the colony">×</button>
      </header>
      <div id="rosterCounts">${digits(moving)} moving · ${digits(loaded)} carrying · ${digits(tired)} tired${minims?' · '+digits(minims)+' small nurses':''} · ${digits(retired)} retired</div>
      <div id="rosterScroll">
        <section><h3>Assignments <span>Pick a worker to ride</span></h3>
          <div id="jobList">${list}</div>
        </section>
        <aside>
          <h3>Food supply</h3>
          <p><b>${digits(g.stored)} leaves</b> in stores<br>${digits(g.available)} available for gardens</p>
          <p><b>${digits(g.free)} free portions</b> in gardens<br>${digits(g.reserved)} reserved · ${digits(g.growing)} growing</p>
          <p><b>${digits(n.stock)} meals</b> in nurseries<br>${digits(n.incoming)} on the way · ${digits(n.capacity)} total slots</p>
          ${world.dispatch?'<p><b>Garden policy</b><br>'+(world.reserveBrood?'Reserve four for brood':world.dispatch.enabled?'Share the last two':'Fill all nursery slots')+'</p>':''}
          <h3>On the ground</h3>
          <div id="jobNotes">${notes||'<p>No queues or missed feeds to inspect right now.</p>'}</div>
        </aside>
      </div>
      <footer><button id="rosterProjects">Projects</button><button id="rosterStep"${world.time>=10800?' disabled':''}>+1 min</button>
        <button id="rosterClose">Return</button></footer>`;
    dialog.querySelector('#rosterClose').onclick=dialog.querySelector('#rosterExit').onclick=()=>leave();
    dialog.querySelector('#rosterProjects').onclick=()=>{leave();projects()};
    dialog.querySelector('#rosterStep').onclick=async()=>{
      const scroll=dialog.querySelector('#rosterScroll').scrollTop;
      leave(0);
      try{await advance(Math.min(10800,world.time+60))}
      finally{
        snapshot();
        dialog.querySelector('#rosterScroll').scrollTop=scroll;
        dialog.querySelector('#rosterStep').focus({preventScroll:true});
      }
    };
    for(const b of dialog.querySelectorAll('[data-ant]'))b.onclick=()=>{
      const subject=(+b.dataset.ant?world.ants[b.dataset.ant-1]:world.rooms[b.dataset.room]);
      if(subject){leave(0);ride(subject)}
    };
    dialog.showModal();
  }
  return ()=>{prior=pause();snapshot()};
}
