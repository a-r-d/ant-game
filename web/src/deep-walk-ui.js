// The observer follows a route without controlling the expedition clock.
// The caller handles canvas drags and steps the route at zero speed on hold.
function deepWalkUI({world,walker,archive,leave,atlas,home,recenter,paused,toggleTime,refresh}){
  const frame=document.getElementById('deepFrame');
  const panel=document.createElement('section');
  panel.id='deepWalk';panel.hidden=true;
  panel.setAttribute('aria-label','Walk the colony trails');
  panel.innerHTML=`
    <div class="walkPlace">
      <small id="walkLevel"></small>
      <strong id="walkName"></strong>
      <span id="walkTrail" hidden></span>
      <div id="walkLine" hidden></div>
      <div id="walkNotice" role="status"></div>
    </div>
    <div class="glass walkNav">
      <button id="walkTime" title="Pause or resume the colony"></button>
      <button id="walkAtlas" title="Open atlas (A)">Atlas</button>
      <button id="walkHome" title="Return to overview (Home)">Overview</button>
      <button id="walkLeave" title="Leave the walk (Esc)">Leave</button>
    </div>
    <div class="walkFoot">
      <div class="walkHint">
        <select id="walkNear" class="glass" aria-label="Walk to the nearest reachable destination">
          <option value="">Walk to nearest…</option>
          <option value="gate">Entrance</option>
          <option value="nursery">Nursery with brood</option>
          <option value="garden">Garden with food</option>
          <option value="store">Store with leaves</option>
        </select>
        <button id="walkArchive" class="glass" title="Save this walk in your colony archive">Archive</button>
        <span>Drag to look around · R to recenter</span>
      </div>
      <div class="glass walkBar">
        <button id="walkCenter" aria-label="Recenter view" title="Recenter view (R)">
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="7"/><path d="M12 2v5m0 10v5M2 12h5m10 0h5"/><circle cx="12" cy="12" r="1"/></svg>
        </button>
        <button id="walkReverse" title="Turn back (S or down arrow)">Reverse</button>
        <div class="walkRoute">
          <select id="walkChoice" aria-label="Choose next passage or trail" title="Choose a passage with the left and right arrows"></select>
          <div id="walkTrip" hidden>
            <span id="walkTarget"></span>
            <div class="walkTrack"><i></i></div>
          </div>
        </div>
        <button id="walkForward" class="hot"></button>
      </div>
    </div>`;
  frame.append(panel);
  panel.querySelector('#walkArchive').onclick=archive;
  const get=s=>panel.querySelector(s),choice=get('#walkChoice'),trip=get('#walkTrip');
  const forward=get('#walkForward'),reverse=get('#walkReverse');
  const level=get('#walkLevel'),place=get('#walkName'),target=get('#walkTarget'),fill=get('.walkTrack i');
  const {rooms}=world,trail=get('#walkTrail');
  const labels={gate:'Entrance',junction:'Gallery',garden:'Garden',nursery:'Nursery',store:'Leaf store',waste:'Waste vault'};
  function name(r){
    if(world.city&&r.id===78)return 'Hanging garden';
    if(r.east)return 'East entrance';
    if(r.type==='patch')return r.known?r.name:'Trail';
    if(r.queen)return 'Queen’s nursery';
    if(world.giant&&r.id===76)return 'Taproot gallery';
    if(world.giant&&r.id===23)return 'Crystal nursery';
    return labels[r.type]+(r.id?' '+r.id:'');
  }
  function depth(r){return r.level?'Level '+r.level+' · '+deepBankName(r,world.giant):'Surface'}
  // Knowing the way back to a plant does not reveal a new crop.
  function stock(r){
    if(!r.known)return '';
    if(r.flush&&r.flush.reportedAt==null)return 'Awaiting fresh report';
    if(r.nextFlushAt!=null)return 'Resting · No cuttings left';
    const count=r.stock.toLocaleString('en-US');
    return count+(r.stock===1?' cutting left':' cuttings left')+
      (r.stock?' · '+(r.stock-r.reserved).toLocaleString('en-US')+' unclaimed':'');
  }
  function trailInfo(p,here,next,options){
    let text='';
    if(p.flooded){
      text=paused()?'Ford flooded · Play to let the water fall, or reverse':
        held?'Ford flooded · Resume to wait, or reverse':'Ford flooded · Waiting for the water to fall';
    }else if(p.moving){
      if(rooms[p.edge].ford?.timber?.openedAt)text='Twig bridge · '+(rooms[p.edge].ford.closed?'High water':'Water receded');
      else if(p.fordClosed)text='Ford closed ahead';
      else if(rooms[p.edge].type==='patch'||rooms[p.edge].join!=null){
        const edge=rooms[p.edge],from=rooms[p.dir>0?edge.parent:(edge.join??edge.id)];
        text=name(from)+' → '+name(next);
      }
    }else if(here.type==='patch'){
      text=stock(here);
      if(p.fordClosed)text+=' · Ford closed';
    }else if(here.east){
      text=world.east.crossed+' passed · '+world.east.delivered+' stored';
    }else if(here.id===0){
      const count=options.filter(r=>r.type==='patch').length;
      if(count)text=count+(count===1?' forest trail':' forest trails')+' open';
    }
    put(trail,text);trail.hidden=!text;
    trail.classList.toggle('flood',!!(p.flooded||p.fordClosed));
  }
  function put(el,value){if(el.textContent!==value)el.textContent=value}
  let held=false,choices='',lastRoom=-1;
  const nearby=get('#walkNear'),line=get('#walkLine'),notice=get('#walkNotice');
  let announced=0;
  function announce(text){
    put(notice,text);clearTimeout(announced);
    announced=setTimeout(()=>put(notice,''),3500);
  }
  nearby.onchange=()=>{
    const type=nearby.value;nearby.selectedIndex=0;
    if(!type)return;
    let best=null,d=Infinity;
    for(const r of rooms){
      if(r.type!==type||!r.open||r.join!=null)continue;
      if(type==='nursery'?!r.brood:type!=='gate'&&!r.stock)continue;
      const distance=walker.distanceTo(r.id);
      if(distance!=null&&distance<d){best=r;d=distance}
    }
    if(!best){announce('None reachable right now');return}
    if(!d&&!walker.pose().moving){announce('Already here');return}
    if(!walker.go(best.id)){announce('Route unavailable');return}
    announce('');recenter();resume();
  };
  function showRoute(p){
    line.hidden=!p.moving;
    if(!p.moving)return;
    const {nodes,turn,remaining,blocked}=walker.route();
    const leg=nodes[0],next=nodes[1];
    const arrow=turn==null?'':Math.abs(turn)<.45?'Then toward':turn>0?'Right to':'Left to';
    const via={bridge:'Bridge',ford:'Ford',crosscut:'Crosscut',spur:'East trail'}[leg?.via];
    const where=blocked?'Route interrupted':nodes.length===1?'Final approach':
      arrow+' '+name(rooms[next.id]);
    const eta=blocked||held?'':clockTime(Math.ceil(remaining/20));
    put(line,[via,where,nodes.length>1?nodes.length+' legs':'',eta].filter(Boolean).join(' · '));
    const description=nodes.map(n=>name(rooms[n.id])).join(' → ');
    if(line.title!==description){line.title=description;line.setAttribute('aria-label',description||where)}
  }
  function update(){
    if(panel.hidden)return;
    put(get('#walkTime'),(paused()?'Play · ':'Pause · ')+clockTime(world.time));
    const p=walker.pose(),here=rooms[p.room],next=rooms[p.next];
    if(!p.moving)held=false;
    const options=p.moving?null:walker.neighbors().filter(r=>r.type!=='patch'||r.known);
    trailInfo(p,here,next,options);
    showRoute(p);
    if(choice.hidden!==p.moving){
      if(p.moving&&document.activeElement===choice)forward.focus({preventScroll:true});
      choice.hidden=p.moving;trip.hidden=!p.moving;
    }
    if(p.moving){
      // The active edge is identified by its child, also on a return trip.
      const edge=rooms[p.edge],dest=rooms[p.destination];
      reverse.disabled=walker.canGo?.(p.dir>0?edge.parent:(edge.join??edge.id))===false;
      const fraction=Math.min(1,Math.max(0,p.distance/Math.max(edge.length,1)));
      fill.style.transform='scaleX('+(p.dir>0?fraction:1-fraction)+')';
      const heading=p.flooded?'At the ford':p.surface?'Forest trail':depth(next);
      put(level,(held?'Holding · ':'')+heading);
      put(place,'To '+name(next));
      const origin=rooms[p.dir>0?edge.parent:(edge.join??edge.id)];
      put(target,next===dest?'From '+name(origin):'Goal · '+name(dest));
      trip.title=target.textContent;
      choices='';
    }else{
      reverse.disabled=!options.some(r=>r.id===p.previous);
      const stand=here.type==='patch';
      put(level,stand?'Forest · via '+name(rooms[here.parent]):depth(here));
      put(place,name(here));
      const signature=here.id+':'+options.map(r=>r.id).join(',');
      if(choices!==signature){
        const keep=lastRoom===here.id&&choices?+choice.value:-1;
        // Match the path the eye faces on a fresh start at the entrance.
        const shafts=options.filter(r=>r.type==='junction'&&r.parent===here.id);
        const facing=p.previous<0&&shafts[Math.floor(shafts.length/2)];
        const outward=stand&&options.find(r=>r.parent===here.id&&r.id!==p.previous);
        const preferred=options.find(r=>r.id===keep)||facing||outward||
          options.find(r=>r.id!==p.previous&&r.type==='junction'&&r.level>here.level)||
          options.find(r=>r.id!==p.previous)||options[0];
        choice.replaceChildren(...options.map(r=>{
          const note=r.parent!==here.id&&here.parent!==r.id?' · Shortcut':r.type==='patch'?(r.id===here.parent?' · Back':' · Trail'):r.level?' · L'+r.level+(here.id===0?' '+deepBankName(r,world.giant):''):'';
          return new Option(name(r)+note,r.id);
        }));
        if(preferred)choice.value=preferred.id;
        else choice.add(new Option('No open passages',''));
        choice.disabled=!preferred;
        choices=signature;lastRoom=here.id;
      }
    }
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
    if(e.target===nearby)return true;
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
  function show(note='',holding=false){
    announce(note);
    choices='';held=!!holding;panel.hidden=false;frame.classList.add('walking');
    update();
  }
  function hide(){panel.hidden=true;held=false;frame.classList.remove('walking')}
  return {show,hide,update,key,resume,get held(){return held}};
}
