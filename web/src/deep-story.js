// A guided trip observes one real cutting. Seeking steps the whole world,
// including diggers and any earlier priorities, until the selected event.
function deepStory({trace,world,focus,seek,scout}){
  const field=world.grove;
  const [near,far,lastPatch]=world.rooms.filter(r=>r.type==='patch');
  // Stable markers let the same seek loop observe real arrivals even when
  // several workers book jobs in the tick the scout reports.
  const stops={};
  function expedition(){
    const key=far.reportedAt?'report':far.surveyedAt?'survey':far.departedAt?'search':
      near.exhaustedAt?'wait':near.strippedAt?'bare':near.cutAt?'first':'start';
    if(!stops[key]){
      const [t,ant,room,text]={
        start:[0,0,near.id,'Piper · near the nest'],
        first:[near.cutAt,near.firstAnt,near.id,'First Piper cutting'],
        bare:[near.strippedAt,near.lastAnt,near.id,'Last Piper cutting'],
        wait:[near.exhaustedAt,0,0,'Piper exhausted'],
        search:[far.departedAt,far.scout,0,'Scout #'+far.scout+' sent'],
        survey:[far.surveyedAt,far.scout,far.id,'Inga found · returning'],
        report:[far.reportedAt,0,0,'Scout #'+far.scout+' returned'],
      }[key];
      stops[key]={kind:key,t,ant,room,text,branch:'leaf',to:ant?-1:room};
    }
    return stops[key];
  }
  const panel=document.createElement('section');
  panel.id='leafStory';panel.className='glass';
  panel.innerHTML=`
    <button id="storyFocus" title="Return to this cutting">
      <small>Cutting #${trace.id}</small>
      <strong></strong><span></span>
    </button>
    <div id="storySplit" hidden>
      <small>Oldest first</small>
      <button data-product="food">Food</button><button data-product="waste">Scrap</button>
    </div>
    <button id="storyNext" class="hot">Next stop ›</button>
    <button id="storyOrder" title="Send the next available diggers to branch 68" hidden>Dig #68 first</button>`;
  $('deepFrame').append(panel);
  const split=$('storySplit'),title=panel.querySelector('strong'),queue=panel.querySelector('span');
  const buttons=panel.querySelectorAll('[data-product]');
  const badge=panel.querySelector('small');
  const orderButton=$('storyOrder');
  let status;
  if(field){
    status=document.createElement('button');
    status.id='groveStatus';panel.append(status);
    orderButton.title='Control the next search after Piper runs out';
    status.onclick=()=>{
      const scout=field.scout;
      focus(scout,scout?null:!far.known?near:!lastPatch.known?far:lastPatch);
      following=false;
    };
  }
  let branch='food',following=true,last=null;
  const phrases={gate:'Through the gate',harvest:'Leaf on the move',store:'Leaf store',collect:'Bound for fungus',process:'Processed in garden',
    cleaner:'Scrap in transit',dump:'Scrap delivered',compost:'Composted',nurse:'Nurse on the move',
    feed:'Food delivered',meal:'Meal consumed'};
  function current(){
    const e=trace.events.findLast(e=>e.branch==='leaf'||e.branch===branch);
    if(field&&!e)return expedition();
    if(field&&e.kind==='harvest'&&far.gateAt)
      return stops.gate??={...e,kind:'gate',room:0,t:far.gateAt};
    return e;
  }
  function update(force=false){
    const e=current();
    if(!e)return;
    const divided=e.kind==='process'||e.branch!=='leaf';
    split.hidden=!divided;
    for(const b of buttons)b.setAttribute('aria-pressed',String(branch===b.dataset.product));
    const carried=e.room!==e.to;
    const ahead=trace.ahead(divided?branch:'leaf');
    const done=e.kind==='meal'||e.kind==='compost';
    const t=e.t<0?'Before start':clockTime(e.t);
    const suffix=' · #'+(carried?e.ant:e.room);
    const text=e.text||phrases[e.kind]+suffix;
    const detail={start:near?.capacity+' cuttings',first:'Heading underground',bare:'Waiting for gate count',
      wait:field?.pending?'Dispatch queued':'Send a scout to resume',search:'Piper exhausted',survey:'No recruitment yet',
      report:field?.reports[0]?.stock+' cuttings at Inga'};
    const note=e.text?t+' · '+detail[e.kind]:t+(ahead==null?(carried?' → room '+e.to:''):' · '+ahead+' ahead');
    if(title.textContent!==text)title.textContent=text;
    if(queue.textContent!==note)queue.textContent=note;
    $('storyNext').hidden=done||e.kind==='wait'&&!field.auto&&!field.pending;
    if(field){
      const caption=trace.id?'Inga · cutting #'+trace.id:'Surface expedition';
      if(badge.textContent!==caption)badge.textContent=caption;
      const active=lastPatch.known?lastPatch:far.known?far:near;
      const remaining=active.stock;
      const supply=field.scout?'Follow scout #'+field.scout.id:
        active.name+' · '+remaining+' left · '+field.crossed+' through gate';
      if(status.textContent!==supply)status.textContent=supply;
      orderButton.hidden=!!far.departedAt||field.pending;
      const action=field.auto?'Hold scout':field.canSearch()?'Send scout':'Auto scout';
      if(orderButton.textContent!==action)orderButton.textContent=action;
    }else{
      const r=world.rooms[68];
      orderButton.hidden=divided||r.open||r.work+r.crew>=r.need||!world.rooms[r.parent].open;
      const order=world.priority===68?'Clear priority':'Dig #68 first';
      if(orderButton.textContent!==order)orderButton.textContent=order;
    }
    if(force||following&&e!==last){
      focus(carried?world.ants[e.ant-1]:null,world.rooms[e.room]);
      following=true;
    }
    last=e;
  }
  for(const button of buttons)button.onclick=()=>{branch=button.dataset.product;update(true)};
  $('storyFocus').onclick=()=>update(true);
  $('storyOrder').onclick=()=>{
    if(field)scout();
    else world.prioritize(world.priority===68?-1:68);
    update();
  };
  $('storyNext').onclick=()=>{
    const before=current();
    seek(()=>before!==current());
    update(true);
  };
  return {
    update,release(){following=false},
    get branch(){return branch},get following(){return following},
    restore(view){
      branch=view.branch;
      // Preserve the exact selection even if the worker has since
      // finished her leg. The next event can still take over normally.
      following=false;update();following=view.following;
    }
  };
}
