// A camera operator on the running world. No clock or save ownership.
function deepCinema({world,show,pause,paused,home}){
  const director=deepDirector(world);
  const frame=document.getElementById('deepFrame');
  const panel=document.createElement('section');
  panel.id='deepCinema';panel.hidden=true;
  panel.setAttribute('aria-label','Live colony tour');
  panel.innerHTML=`
    <div class="filmMark"><i></i>Leafcutters <span></span></div>
    <div class="filmCaption">
      <small></small>
      <h2></h2>
      <p></p>
    </div>
    <div class="glass">
      <button id="filmPause">Pause</button>
      <button id="filmNext">Next ›</button>
      <button id="filmStay" class="hot">Stay here</button>
      <button id="filmMap">Overview</button>
    </div>
    <button id="filmClean" title="Hide controls (H)" aria-label="Hide controls">
      <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M3 9V4h5m8 0h5v5m0 6v5h-5m-8 0H3v-5M9 12h6" stroke="currentColor" stroke-width="1.8" fill="none"/></svg>
    </button>
    <button id="showFilm" hidden title="Show controls (H)" aria-label="Show controls">
      <svg viewBox="0 0 24 24" width="19" height="19" aria-hidden="true"><path d="M4 8h16M4 16h16M9 5v6m6 2v6" stroke="currentColor" stroke-width="1.8" fill="none"/></svg>
    </button>
    <div class="filmCurtain"></div>`;
  frame.append(panel);
  const get=s=>panel.querySelector(s);
  const mark=get('.filmMark span'),heading=get('h2'),caption=get('p'),line=get('small');
  const freeze=get('#filmPause');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let shot,age=0,last=-1,wasPaused,ended;
  function label(){
    const still=paused();
    if(last===world.time&&wasPaused===still)return;
    last=world.time;wasPaused=still;
    panel.classList.toggle('filmPaused',still);
    mark.textContent=(still?'Paused':'Live')+' · '+clockTime(world.time);
    freeze.textContent=still?'Play':'Pause';
    const worker=shot.ant&&world.ants[shot.ant-1];
    const site=world.rooms[worker?(worker.edge||worker.room):shot.room];
    const where=shot.kind==='strata'?'Below ground':site?.level?'Level '+site.level+'  /  '+deepBankName(site,world.giant):'Surface';
    line.textContent=where+(worker?'  ·  #'+worker.id:'')+'  ·  '+(world.renewal?.active??world.ants.length).toLocaleString('en-US')+' workers';
  }
  function next(){
    age=0;last=-1;ended=null;
    shot=director.next();
    show(shot);
    heading.textContent=shot.title;caption.textContent=shot.detail;
    label();
    if(!reduced.matches){
      get('.filmCurtain').animate([{opacity:.56},{opacity:0}],{duration:550,easing:'ease-out'});
    }
  }
  function clean(on){
    frame.classList.toggle('cleanFilm',on);
    get('#showFilm').hidden=!on;
  }
  function toggleClean(){clean(get('#showFilm').hidden)}
  get('#showFilm').onclick=toggleClean;
  get('#filmClean').onclick=toggleClean;
  function start(){
    panel.hidden=false;frame.classList.add('cinema');
    next();
  }
  function stop(){
    if(panel.hidden)return;
    clean(false);panel.hidden=true;frame.classList.remove('cinema');shot=null;
  }
  function tick(dt){
    if(!shot)return;
    if(!paused()&&!document.hidden){
      age+=dt;
      if(ended===null&&!director.stillValid(shot))ended=age;
      // Let the viewer see the deposit or the threshold crossing.
      if(age>=shot.seconds||ended!==null&&age-ended>=1.5)next();
    }
    label();
  }
  get('#filmNext').onclick=next;
  get('#filmStay').onclick=stop;
  get('#filmMap').onclick=()=>{stop();home()};
  freeze.onclick=()=>{pause();label()};
  return {start,stop,tick,clean,toggleClean,get shot(){return shot},get on(){return !!shot},
    get motion(){return shot&&!reduced.matches?age+1:0}};
}
