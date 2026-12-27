// The observer follows a route without controlling the expedition clock.
// The caller handles canvas drags and steps the route at zero speed on hold.
function deepWalkUI({world,walker,leave,atlas,home,recenter,paused,toggleTime,refresh}){
  const frame=document.getElementById('deepFrame');
  const panel=document.createElement('section');
  panel.id='deepWalk';panel.hidden=true;
  panel.setAttribute('aria-label','Walk the nest');
  panel.innerHTML=`
    <div class="walkPlace">
      <small id="walkLevel"></small>
      <strong id="walkName"></strong>
    </div>
    <div class="glass walkNav">
      <button id="walkTime" title="Pause or resume the colony"></button>
      <button id="walkAtlas" title="Open atlas (A)">Atlas</button>
      <button id="walkHome" title="Return to overview (Home)">Overview</button>
      <button id="walkLeave" title="Leave the walk (Esc)">Leave</button>
    </div>
    <div class="walkFoot">
      <div class="walkHint">Drag to look around<span> · R to recenter · W to walk · S to reverse</span></div>
      <div class="glass walkBar">
        <button id="walkCenter" aria-label="Recenter view" title="Recenter view (R)">
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="7"/><path d="M12 2v5m0 10v5M2 12h5m10 0h5"/><circle cx="12" cy="12" r="1"/></svg>
        </button>
        <button id="walkReverse" title="Turn back (S or down arrow)">Reverse</button>
        <div class="walkRoute">
          <select id="walkChoice" aria-label="Choose next chamber" title="Choose a passage with the left and right arrows"></select>
          <div id="walkTrip" hidden>
            <span id="walkTarget"></span>
            <div class="walkTrack"><i></i></div>
          </div>
        </div>
        <button id="walkForward" class="hot"></button>
      </div>
    </div>`;
  frame.append(panel);
  const get=s=>panel.querySelector(s),choice=get('#walkChoice'),trip=get('#walkTrip');
  const forward=get('#walkForward'),reverse=get('#walkReverse');
  const level=get('#walkLevel'),place=get('#walkName'),target=get('#walkTarget'),fill=get('.walkTrack i');
  const {rooms}=world;
  const labels={gate:'Entrance',junction:'Gallery',garden:'Garden',nursery:'Nursery',store:'Leaf store',waste:'Waste vault'};
  function name(r){
    if(r.queen)return 'Queen’s nursery';
    if(world.giant&&r.id===23)return 'Crystal nursery';
    return labels[r.type]+(r.id?' '+r.id:'');
  }
  function depth(r){return r.level?'Level '+r.level+' · '+deepBankName(r,world.giant):'Surface'}
  function put(el,value){if(el.textContent!==value)el.textContent=value}
  let held=false,choices='',lastRoom=-1;
  function update(){
    if(panel.hidden)return;
    put(get('#walkTime'),(paused()?'Play · ':'Pause · ')+clockTime(world.time));
    const p=walker.pose(),here=rooms[p.room],next=rooms[p.next];
    if(!p.moving)held=false;
    if(choice.hidden!==p.moving){
      if(p.moving&&document.activeElement===choice)forward.focus({preventScroll:true});
      choice.hidden=p.moving;trip.hidden=!p.moving;
    }
    if(p.moving){
      // The active edge is identified by its child, also on a return trip.
      const edge=rooms[p.edge],dest=rooms[p.destination];
      const fraction=Math.min(1,Math.max(0,p.distance/Math.max(edge.length,1)));
      fill.style.transform='scaleX('+(p.dir>0?fraction:1-fraction)+')';
      put(level,(held?'Holding · ':'')+depth(next));
      put(place,'To '+name(next));
      const origin=rooms[p.dir>0?edge.parent:edge.id];
      put(target,next===dest?'From '+name(origin):'Goal · '+name(dest));
      trip.title=target.textContent;
      choices='';
    }else{
      put(level,depth(here));put(place,name(here));
      const options=walker.neighbors();
      const signature=here.id+':'+options.map(r=>r.id).join(',');
      if(choices!==signature){
        const keep=lastRoom===here.id&&choices?+choice.value:-1;
        // Match the path the eye faces on a fresh start at the entrance.
        const shafts=options.filter(r=>r.type==='junction'&&r.parent===here.id);
        const facing=p.previous<0&&shafts[Math.floor(shafts.length/2)];
        const preferred=options.find(r=>r.id===keep)||facing||
          options.find(r=>r.id!==p.previous&&r.type==='junction'&&r.level>here.level)||
          options.find(r=>r.id!==p.previous)||options[0];
        choice.replaceChildren(...options.map(r=>{
          const note=r.level?' · L'+r.level+(here.id===0?' '+deepBankName(r,world.giant):''):'';
          return new Option(name(r)+note,r.id);
        }));
        if(preferred)choice.value=preferred.id;
        else choice.add(new Option('No open passages',''));
        choice.disabled=!preferred;
        choices=signature;lastRoom=here.id;
      }
    }
    reverse.disabled=!p.moving&&!(p.previous>=0);
    forward.disabled=!p.moving&&choice.disabled;
    put(forward,p.moving?(held?'Resume':'Hold'):'Walk');
    forward.title=p.moving&&!held?'Hold position (Space)':'Walk forward (W or up arrow)';
  }
  function changed(){update();refresh?.()}
  function resume(){held=false;changed()}
  function move(){
    if(walker.pose().moving)held=!held;
    else if(!choice.disabled){walker.go(+choice.value);held=false}
    changed();
  }
  function turn(){
    if(walker.reverse())held=false;
    changed();
  }
  get('#walkTime').onclick=()=>{toggleTime();changed()};
  forward.onclick=move;
  reverse.onclick=turn;
  get('#walkLeave').onclick=()=>leave();
  get('#walkAtlas').onclick=()=>atlas();
  get('#walkHome').onclick=()=>home();
  get('#walkCenter').onclick=()=>{recenter();refresh?.()};
  function key(e){
    if(panel.hidden||e.metaKey||e.ctrlKey||e.altKey||e.defaultPrevented)return false;
    const k=e.key.toLowerCase();
    // Preserve native selection, keyboard focus and button activation.
    if(e.target===choice&&['arrowup','arrowdown','arrowleft','arrowright',' ','enter'].includes(k))return true;
    if(k===' '&&panel.contains(e.target)&&e.target.tagName==='BUTTON')return true;
    if(!['w','s','a','r',' ','arrowup','arrowdown','arrowleft','arrowright','escape','home'].includes(k))return false;
    e.preventDefault();
    if(e.repeat)return true;
    if(k==='escape')leave();
    else if(k==='home')home();
    else if(k==='a')atlas();
    else if(k==='r'){recenter();refresh?.()}
    else if(k==='s'||k==='arrowdown')turn();
    else if(k===' ')move();
    else if(k==='w'||k==='arrowup'){
      if(!walker.pose().moving||held)move();
    }else if(!choice.hidden&&!choice.disabled){
      const n=choice.options.length;
      choice.selectedIndex=(choice.selectedIndex+(k==='arrowright'?1:-1)+n)%n;
    }
    return true;
  }
  function show(){
    choices='';held=false;panel.hidden=false;frame.classList.add('walking');
    update();
  }
  function hide(){panel.hidden=true;held=false;frame.classList.remove('walking')}
  return {show,hide,update,key,resume,get held(){return held}};
}
