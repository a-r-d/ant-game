// Field notebook. Opening the atlas never moves the camera,
// books a worker or advances time. Only explicit travel leaves this view.
function deepAtlas({rooms,world,visit,ride,close,policyChanged,walkable}){
  const types={
    gate:['Entrance','#fff6d7'],junction:['Gallery','#c09870'],patch:['Stand','#71dec4'],
    store:['Store','#bce572'],garden:['Garden','#ffba50'],nursery:['Nursery','#ffe6cb'],waste:['Waste','#ee805f']
  };
  const bank=r=>deepBankName(r,world.giant);
  const title=r=>world.city&&r.id===62?'Gilled vault 62':world.city&&r.id===78?'Hanging garden 78':r.east?'East entrance':world.giant&&r.id===76?'Taproot gallery':r.queen?'Queen’s nursery':r.type==='patch'?r.name:types[r.type][0]+(r.id?' '+r.id:'');
  const visible=r=>r.open&&(r.type!=='patch'||r.known&&visible(rooms[r.parent]));
  const panel=document.createElement('dialog');
  panel.id='deepAtlas';panel.setAttribute('aria-labelledby','atlasTitle');
  panel.innerHTML=`
    <div class="atlasBar">
      <h2 id="atlasTitle">Field atlas</h2>
      <span id="atlasPopulation"></span>
      <button id="atlasLeaf" title="Select the next destination receiving a leaf"></button>
      <button id="atlasExit" aria-label="Close atlas">×</button>
    </div>
    <div class="atlasField"><canvas tabindex="0" aria-label="Colony map. Arrow keys preview a room. Enter visits it. Home selects the entrance."></canvas></div>
    <div class="atlasTools">
      <div id="atlasGuide" aria-label="Cycle through chambers of a type"></div>
      <div class="atlasDetails">
        <small id="atlasLevel"></small>
        <select id="atlasRoom" aria-label="Preview a destination"></select>
        <div id="atlasStock"></div>
        <div id="atlasTransit"></div>
      </div>
      <div class="atlasGo">
        <button id="atlasVisit">Visit</button>
        <button id="atlasRide">Ride</button>
      </div>
      <div class="atlasHint">Numbers show stock. Green dots carry leaves.<span id="atlasMissed"> Red dots mark missed meals.</span><br><br>Use the arrow keys to preview a room. Enter to visit.</div>
    </div>`;
  document.body.append(panel);
  const get=s=>panel.querySelector(s);
  const map=get('canvas'),g=map.getContext('2d'),select=get('#atlasRoom');
  const leaf=get('#atlasLeaf'),rideButton=get('#atlasRide');
  let current=rooms[0],carrier=null,sites=[],nodes=[],lastTime,lastWidth,lastHeight;
  const history=world.sustain&&world.history?deepAtlasHistory({
    panel,world,rooms,policyChanged,
    back:r=>{choose(r||current);map.focus({preventScroll:true})},
    ride:a=>{hide();ride(a)}
  }):null;
  const guides=[];
  for(const key of ['store','garden','nursery','waste','patch']){
    const b=document.createElement('button');
    b.style.setProperty('--ink',types[key][1]);b.textContent=types[key][0];
    b.title='Next '+types[key][0].toLowerCase();b.onclick=()=>cycle(r=>r.type===key);
    guides.push([key,b]);get('#atlasGuide').append(b);
  }
  if(world.giant&&rooms[23]?.open){
    const b=document.createElement('button');
    b.style.setProperty('--ink','#85d5ff');
    b.id='atlasGeode';b.textContent='Crystal';b.title='Crystal nursery · Level 8';
    b.onclick=()=>choose(rooms[23]);
    get('#atlasGuide').append(b);
  }
  if(world.giant&&rooms[76]?.open){
    const b=document.createElement('button');
    b.style.setProperty('--ink','#ebac64');
    b.id='atlasRoot';b.textContent='Root';b.title='Taproot gallery · Level 2';
    b.onclick=()=>choose(rooms[76]);
    get('#atlasGuide').append(b);
  }
  function cycle(test){
    const i=sites.indexOf(current);
    for(let j=1;j<=sites.length;j++){
      const r=sites[(i+j)%sites.length];
      if(test(r)){choose(r);break}
    }
  }
  function choose(r){
    if(!panel.open||!r||!visible(r))return;
    current=r;carrier=null;lastTime=undefined;
    draw();
  }
  const carriesForRoom=a=>current.type==='patch'?a.cargo==='leaf'&&a.src===current:
    a.cargo&&a.target===current.id&&a.dst===current;
  function details(){
    const r=current,n=r.stock;
    const waiting=r.hungrySince!=null?' · Hungry for '+(world.time-r.hungrySince)+'s':'';
    const qty=(k,word,plural=word+'s')=>k+' '+(k===1?word:plural);
    const stock={
      patch:r.flush&&!r.flush.reportedAt?'Awaiting fresh report':r.nextFlushAt?'Resting · '+(r.nextFlushAt-world.time)+'s':
        (r.flush?'Crop '+r.flush.number+' · ':'')+qty(n,'cutting')+' left',store:qty(n,'leaf','leaves')+' stored',garden:qty(n,'portion')+' · '+qty(r.waste,'scrap'),
      nursery:r.queen?r.clutch.length+' eggs in clutch · '+r.brood+' brood':r.brood+' brood · '+qty(n,'meal')+waiting,waste:qty(n,'scrap')+' · '+qty(r.spoil,'soil load'),
      gate:r.east?world.east.crossed+' cuttings through · '+world.east.delivered+' stored':sites.filter(p=>p.level&&p.type!=='junction').length+' chambers open',
      junction:qty(r.traffic,'crossing')
    };
    const arrivals=world.ants.filter(carriesForRoom);
    if(!carrier||!carriesForRoom(carrier))carrier=arrivals[0];
    get('#atlasLevel').textContent=r.level?bank(r)+'  /  Level '+r.level:'Surface';
    get('#atlasStock').textContent=stock[r.type];
    const load={twig:'Twig',water:'Water',compost:'Compost',egg:'Egg',leaf:'Leaf',soil:'Soil',food:'Fungus',waste:'Scrap'};
    get('#atlasTransit').textContent=carrier?arrivals.length+(r.type==='patch'?' heading home · Leaf #'+carrier.cargoId:' inbound · '+load[carrier.cargo]+' on #'+carrier.id):
      r.type==='patch'?'No leaves on the way home':
      r.type==='gate'||r.type==='junction'?'Passage':'No deliveries en route';
    const visitButton=get('#atlasVisit');
    const blocked=walkable&&!walkable(r.id);
    visitButton.disabled=!!blocked;
    visitButton.textContent=blocked?'Ford closed':visitButton.dataset.walking==='1'?'Walk to':'Visit';
    rideButton.disabled=!carrier;
    rideButton.textContent=carrier?'Ride #'+carrier.id:'Ride';
    select.value=r.id;
    select.style.color=types[r.type][1];
  }
  function draw(){
    if(!panel.open)return;
    if(history?.active){history.draw();return}
    const w=map.clientWidth,h=map.clientHeight;
    if(!w||!h||lastTime===world.time&&w===lastWidth&&h===lastHeight)return;
    lastTime=world.time;lastWidth=w;lastHeight=h;
    const shown=rooms.filter(r=>r.join==null&&visible(r));
    if(shown.length!==sites.length){
      sites=shown;
      select.replaceChildren(...sites.map(r=>new Option(title(r)+(r.level?' · '+bank(r)+' L'+r.level:''),r.id)));
      for(const [type,b] of guides)b.hidden=!sites.some(r=>r.type===type);
    }
    const leaves=world.ants.filter(a=>a.cargo==='leaf'&&visible(rooms[a.edge]));
    get('#atlasPopulation').textContent=(world.renewal?.active??world.ants.length).toLocaleString()+' workers';
    get('#atlasMissed').hidden=!sites.some(r=>r.hungrySince!=null);
    leaf.textContent=leaves.length+(leaves.length===1?' leaf moving':' leaves moving');
    leaf.disabled=!leaves.length;
    details();
    const dpr=Math.min(2,devicePixelRatio||1);
    if(map.width!==Math.round(w*dpr)||map.height!==Math.round(h*dpr)){
      map.width=Math.round(w*dpr);map.height=Math.round(h*dpr);
    }
    g.setTransform(dpr,0,0,dpr,0,0);
    g.clearRect(0,0,w,h);
    const low=Math.min(0,...sites.map(r=>r.y)),high=Math.max(...sites.map(r=>r.y));
    const pad=w<500?23:34;
    const sx=(w-2*pad)/(world.giant?6010:3920),sy=(h-2*pad)/(high-low);
    const X=x=>w*.5+sx*x,Y=y=>pad+(y-low)*sy;
    const radius=Math.max(5,Math.min(15,138*sx,105*sy));
    nodes=sites.map(r=>({r,x:X(r.x),y:Y(r.y)}));
    // Contour traces follow the soil strata. Both roads and workers use
    // the exact same projection as the room hit targets.
    const soil=g.createLinearGradient(0,0,0,h),edge=Y(0)/h;
    soil.addColorStop(0,'#18392f');soil.addColorStop(edge,'#203124');
    soil.addColorStop(Math.min(1,edge+.085),'#36291d');soil.addColorStop(1,'#1b1614');
    g.fillStyle=soil;g.fillRect(0,0,w,h);
    g.lineCap='round';g.lineJoin='round';
    g.lineWidth=.7;g.strokeStyle='#e8c78a13';
    for(let i=-2;i<h/10+2;i++){
      g.beginPath();
      for(let x=0;x<=w+6;x+=6)g.lineTo(x,i*10+6*Math.sin(.023*x+i*.23)+9*Math.sin(.009*x-i*.16));
      g.stroke();
    }
    const path=new Set();
    for(let r=current;r.id;r=rooms[r.parent])path.add(r);
    for(const {r} of nodes)if(r.id){
      g.beginPath();
      for(const p of r.points)g.lineTo(X(p.x),Y(p.y));
      g.lineWidth=radius*.48+2;g.strokeStyle='#120e0b9c';g.stroke();
      g.lineWidth=path.has(r)?3:1.6;
      g.strokeStyle=path.has(r)?'#f1f9b4':r.type==='patch'?'#76b899':'#bd9374a0';g.stroke();
    }
    if(world.east){
      const spur=rooms[world.east.spur];
      if(spur.open){
        g.beginPath();
        for(const p of spur.points)g.lineTo(X(p.x),Y(p.y));
        g.lineWidth=2.4;g.strokeStyle='#99db9a';g.stroke();
      }
    }
    const cut=rooms[world.link?.room];
    if(cut?.progress){
      g.beginPath();
      for(const p of cut.points)if(cut.open||p.d<=cut.progress*cut.length)g.lineTo(X(p.x),Y(p.y));
      g.lineWidth=3;g.strokeStyle=cut.open?'#8ceada':'#ffa866';g.stroke();
    }
    function dot(x,y,d,ink){
      g.beginPath();g.arc(x,y,d,0,Math.PI*2);g.fillStyle=ink;g.fill();
    }
    for(const a of leaves){
      const x=X(a.x),y=Y(a.y);
      dot(x,y,2.35,'#182814');dot(x,y,1.67,'#ceff5c');
    }
    if(carrier&&visible(rooms[carrier.edge])){
      const x=X(carrier.x),y=Y(carrier.y);
      dot(x,y,5,'#fffbc1');dot(x,y,3.2,'#497e47');
    }
    g.textAlign='center';g.textBaseline='middle';
    for(const {r,x,y} of nodes){
      const tint=r.nextFlushAt?'#cf9769':r.flush&&!r.flush.reportedAt?'#e4c9a7':types[r.type][1],junction=r.type==='junction';
      const d=junction?radius*.43:radius;
      const selected=r===current;
      if(selected){
        dot(x,y,d+6,'#0b150ed9');
        g.strokeStyle='#f0ffbf';g.lineWidth=2;g.stroke();
      }
      dot(x,y,d+1.6,'#1a150f');
      dot(x,y,d,tint);
      if(junction)continue;
      const stock=r.type==='patch'||r.type==='gate'?null:r.stock;
      if(stock!=null&&d>=8.2){
        g.font='700 '+Math.min(13,d*(stock>=100 ? .77 : 1))+'px system-ui';
        g.fillStyle='#231d12';g.fillText(stock,x,y+.4,d*1.78);
      }else if(stock===0)dot(x,y,d*.63,'#37241b');
      else if(r.type==='patch'){
        g.beginPath();g.ellipse(x,y,d*.67,d*.31,-.76,0,Math.PI*2);g.fillStyle='#135741';g.fill();
      }else if(r.type==='gate')dot(x,y,d*.58,'#614c2a');
      if(r.type==='patch'&&w>440&&y>15){
        g.font='600 12px system-ui';g.fillStyle='#c3f9df';g.fillText(title(r),x,y-d-10);
      }
      if(r.hungrySince!=null){
        dot(x+d*.73,y-d*.73,4.7,'#321509');dot(x+d*.73,y-d*.73,3,'#ff673d');
      }
    }
  }
  function open(initial,showHistory=false){
    history?.reset();
    if(!panel.open)panel.showModal();
    const r=typeof initial==='number'?rooms[initial]:initial;
    choose(r&&rooms[r.id]===r&&visible(r)?r:rooms[0]);
    if(history&&showHistory)history.show();
    else map.focus({preventScroll:true});
  }
  function hide(){if(panel.open)panel.close()}
  function dismiss(){hide();close?.()}
  function go(){if(!walkable||walkable(current.id)){hide();visit(current)}}
  get('#atlasExit').onclick=dismiss;
  panel.oncancel=e=>{e.preventDefault();dismiss()};
  get('#atlasVisit').onclick=go;
  rideButton.onclick=()=>{
    if(!carrier||!carriesForRoom(carrier)){lastTime=undefined;draw();return}
    const worker=carrier;hide();ride(worker);
  };
  leaf.onclick=()=>cycle(r=>world.ants.some(a=>a.cargo==='leaf'&&a.target===r.id&&a.dst===r));
  select.onchange=()=>choose(rooms[+select.value]);
  map.onclick=e=>{
    const b=map.getBoundingClientRect();
    let distance=24,hit;
    for(const {r,x,y} of nodes){
      const d=Math.hypot(x-e.clientX+b.left,y-e.clientY+b.top);
      if(d<distance){distance=d;hit=r}
    }
    if(hit)choose(hit);
  };
  panel.onkeydown=e=>{
    e.stopPropagation();
    if(e.target!==map)return;
    if(e.key==='Enter'){e.preventDefault();go();return}
    if(e.key==='Home'){e.preventDefault();choose(rooms[0]);return}
    const dir={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]}[e.key];
    if(!dir)return;
    e.preventDefault();
    const start=nodes.find(n=>n.r===current);
    let best=Infinity,hit;
    for(const {x,y,r} of nodes){
      const dx=x-start.x,dy=y-start.y;
      const forward=dx*dir[0]+dy*dir[1],cross=Math.abs(dx*dir[1]-dy*dir[0]);
      const cost=forward+cross*1.9;
      if(forward>1&&cost<best){best=cost;hit=r}
    }
    if(hit)choose(hit);
  };
  new ResizeObserver(()=>draw()).observe(map);
  function selectRoom(id){
    const r=rooms[id];
    if(!panel.open||!r||!visible(r))return false;
    history?.reset();choose(r);
    map.focus({preventScroll:true});
    return true;
  }
  return {open,hide,draw,select:selectRoom};
}

// This is a second page of the atlas. Scrubbing only inspects completed
// minutes. Travel and orders always target the present simulation.
function deepAtlasHistory({panel,world,rooms,policyChanged,back,ride}){
  const get=s=>panel.querySelector(s),history=world.history;
  const number=n=>n.toLocaleString('en-US');
  const toggle=document.createElement('button');
  toggle.id='atlasHistory';toggle.textContent='History';
  toggle.setAttribute('aria-controls','atlasJournal');
  get('#atlasExit').before(toggle);
  panel.classList.add('hasHistory');
  const page=document.createElement('section');
  page.id='atlasJournal';page.hidden=true;
  page.innerHTML=`
    <div class="historyChart">
      <div class="historyHead"><h3>Colony history</h3><time id="historyClock"></time></div>
      <div id="historyNow"></div>
      <div class="historyHead"><strong>Minute ending</strong><output for="historyMinute" id="historyStamp"></output></div>
      <div id="historyRows"></div>
      <input type="range" id="historyMinute" aria-label="Minute ending" step="60">
      <div id="historyAxis"></div>
      <div id="historyOrders" tabindex="0" aria-label="Recent reserve changes"></div>
    </div>
    <div class="historyActions">
      <div>
        <h3>Garden portions</h3>
        <div id="historyFood"></div>
        <button id="historyReserve"></button>
      </div>
      <div>
        <h3>Longest wait</h3>
        <div id="historyWait"></div>
        <button id="historyFind">Find on map</button>
        <button id="historyRide"></button>
      </div>
    </div>`;
  panel.append(page);
  const slider=get('#historyMinute'),reserve=get('#historyReserve');
  const find=get('#historyFind'),board=get('#historyRide');
  const rows=[
    ['population','Workers','#dff89c'],['tired','Tired workers','#ffbd73'],['hungry','Nurseries waiting','#ff8765'],
    ['delivered','Leaves delivered','#b6e368'],['adultMeals','Worker meals','#70d8c6'],['broodMeals','Brood meals','#ffdfa9']
  ];
  const metrics=get('#historyRows');
  for(const [i,[,name,color]] of rows.entries()){
    if(i%3===0)metrics.insertAdjacentHTML('beforeend','<div class="historyGroup">'+(i?'During the minute':'At minute end')+'</div>');
    metrics.insertAdjacentHTML('beforeend',`<div class="historyRow" style="--ink:${color}"><span>${name}</span><div aria-hidden="true"></div><b></b></div>`);
  }
  let last=-1,minute=null,charted=-1,oldest,carrier;
  function plot(){
    const samples=history.samples,end=samples.at(-1),start=samples[0];
    const full=samples.length>1;
    const t=full?Math.max(minute??end.t,start.t+60):0;
    slider.min=full?start.t+60:0;slider.max=end.t;slider.value=t;
    slider.disabled=!full;
    slider.setAttribute('aria-valuetext',clockTime(t));
    get('#historyStamp').textContent=full?clockTime(t):'First count at 01:00';
    const intervals=samples.slice(1);
    const index=intervals.findIndex(s=>s.t===t);
    const values=Array.from(metrics.querySelectorAll('.historyRow'));
    for(const [i,[key]] of rows.entries()){
      const series=intervals.map((s,j)=>i<3?s[key]:s[key]-samples[j][key]);
      const max=Math.max(1,...series);
      const row=values[i],bars=row.querySelector('div');
      row.querySelector('b').textContent=full?number(series[index]):'–';
      bars.innerHTML=intervals.map((s,j)=>
        `<i class="${s.t===t?'selected':''}" style="--amount:${100*series[j]/max}%"></i>`).join('');
    }
    const axis=get('#historyAxis');
    axis.innerHTML=full?`<span>${clockTime(start.t)}</span><span>Each row has its own scale</span><span>${clockTime(end.t)}</span>`:'';
    charted=end.t;
  }
  slider.oninput=()=>{
    minute=+slider.value===history.samples.at(-1).t?null:+slider.value;
    plot();
  };
  function draw(force=false){
    if(page.hidden||!force&&last===world.time)return;
    const n=history.current();
    last=n.t;
    get('#historyClock').textContent='Now · '+clockTime(n.t);
    get('#historyNow').innerHTML=rows.map(([key,name],i)=>
      `<span><b>${number(n[key])}</b>${name}${i>=3?' total':''}</span>`).join('');
    if(charted!==history.samples.at(-1).t)plot();
    const changes=history.orders.filter(o=>o.t>=history.samples[0].t);
    const note=changes.length?changes.map(o=>clockTime(o.t)+(o.reserve?' Reserve 4':' Share all')).join('  ·  '):'No reserve changes in this window';
    const orders=get('#historyOrders');
    if(orders.textContent!==note){orders.textContent=note;orders.scrollTop=orders.scrollHeight}
    const held=n.reserve?n.protectedCount:0;
    get('#historyFood').textContent=(n.free-held)+' available to workers · '+n.dining+' going to eat. '+
      (n.reserve?held+' set aside for nurses.':'A reserve would protect '+n.protectedCount+' for nurses.');
    reserve.textContent=n.reserve?'Share all':'Reserve 4 per garden';
    reserve.setAttribute('aria-pressed',String(n.reserve));
    oldest=rooms[n.oldest];
    carrier=oldest&&world.ants.find(a=>a.cargo==='food'&&a.dst===oldest&&a.target===oldest.id);
    get('#historyWait').textContent=oldest?'Nursery '+oldest.id+' · '+clockTime(n.wait)+(carrier?' · Portion #'+carrier.cargoId:' · No food en route'):'No nursery is waiting for a meal';
    find.disabled=!oldest;board.disabled=!carrier;
    board.textContent=carrier?'Ride #'+carrier.id:'Ride with food';
  }
  function reset(){
    page.hidden=true;panel.classList.remove('readingHistory');
    toggle.textContent='History';toggle.setAttribute('aria-expanded','false');
  }
  function show(){
    panel.classList.add('readingHistory');page.hidden=false;
    toggle.textContent='Map';toggle.setAttribute('aria-expanded','true');
    minute=null;charted=-1;page.scrollTop=0;
    draw(true);toggle.focus({preventScroll:true});
  }
  toggle.onclick=()=>{if(page.hidden)show();else{reset();back()}};
  reserve.onclick=()=>{
    if(world.setReserveBrood(!world.reserveBrood))policyChanged?.();
    draw(true);
  };
  find.onclick=()=>{if(oldest){reset();back(oldest)}};
  board.onclick=()=>{
    if(carrier&&carrier.cargo==='food'&&carrier.dst===oldest&&carrier.target===oldest.id)ride(carrier);
    else draw(true);
  };
  reset();
  return {reset,show,draw,get active(){return !page.hidden}};
}
