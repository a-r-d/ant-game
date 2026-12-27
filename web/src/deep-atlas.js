// Read-only field notebook. Opening the atlas never moves the camera,
// books a worker or advances time. Only explicit travel leaves this view.
function deepAtlas({rooms,world,visit,ride,close}){
  const types={
    gate:['Entrance','#fff6d7'],junction:['Gallery','#c09870'],patch:['Stand','#71dec4'],
    store:['Store','#bce572'],garden:['Garden','#ffba50'],nursery:['Nursery','#ffe6cb'],waste:['Waste','#ee805f']
  };
  const bank=r=>deepBankName(r,world.giant);
  const title=r=>r.queen?'Queen’s nursery':r.type==='patch'?r.name:types[r.type][0]+(r.id?' '+r.id:'');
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
  const guides=[];
  for(const key of ['store','garden','nursery','waste','patch']){
    const b=document.createElement('button');
    b.style.setProperty('--ink',types[key][1]);b.textContent=types[key][0];
    b.title='Next '+types[key][0].toLowerCase();b.onclick=()=>cycle(r=>r.type===key);
    guides.push([key,b]);get('#atlasGuide').append(b);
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
      gate:sites.filter(p=>p.level&&p.type!=='junction').length+' chambers open',
      junction:qty(r.traffic,'crossing')
    };
    const arrivals=world.ants.filter(carriesForRoom);
    if(!carrier||!carriesForRoom(carrier))carrier=arrivals[0];
    get('#atlasLevel').textContent=r.level?bank(r)+'  /  Level '+r.level:'Surface';
    get('#atlasStock').textContent=stock[r.type];
    const load={egg:'Egg',leaf:'Leaf',soil:'Soil',food:'Fungus',waste:'Scrap'};
    get('#atlasTransit').textContent=carrier?arrivals.length+(r.type==='patch'?' heading home · Leaf #'+carrier.cargoId:' inbound · '+load[carrier.cargo]+' on #'+carrier.id):
      r.type==='patch'?'No leaves on the way home':
      r.type==='gate'||r.type==='junction'?'Passage':'No deliveries en route';
    rideButton.disabled=!carrier;
    rideButton.textContent=carrier?'Ride #'+carrier.id:'Ride';
    select.value=r.id;
    select.style.color=types[r.type][1];
  }
  function draw(){
    if(!panel.open)return;
    const w=map.clientWidth,h=map.clientHeight;
    if(!w||!h||lastTime===world.time&&w===lastWidth&&h===lastHeight)return;
    lastTime=world.time;lastWidth=w;lastHeight=h;
    const shown=rooms.filter(visible);
    if(shown.length!==sites.length){
      sites=shown;
      select.replaceChildren(...sites.map(r=>new Option(title(r)+(r.level?' · '+bank(r)+' L'+r.level:''),r.id)));
      for(const [type,b] of guides)b.hidden=!sites.some(r=>r.type===type);
    }
    const leaves=world.ants.filter(a=>a.cargo==='leaf'&&visible(rooms[a.edge]));
    get('#atlasPopulation').textContent=world.ants.length.toLocaleString()+' workers';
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
  function open(initial){
    if(!panel.open)panel.showModal();
    const r=typeof initial==='number'?rooms[initial]:initial;
    choose(r&&rooms[r.id]===r&&visible(r)?r:rooms[0]);
    map.focus({preventScroll:true});
  }
  function hide(){if(panel.open)panel.close()}
  function dismiss(){hide();close?.()}
  function go(){hide();visit(current)}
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
  return {open,hide,draw};
}
