// A guided trip observes one real cutting. Seeking steps the whole world,
// including diggers and any earlier priorities, until the selected event.
function deepStory({trace,world,focus,seek}){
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
  let branch='food',following=true,last=null;
  const phrases={harvest:'Leaf on the move',store:'Leaf store',collect:'Bound for fungus',process:'Processed in garden',
    cleaner:'Scrap in transit',dump:'Scrap delivered',compost:'Composted',nurse:'Nurse on the move',
    feed:'Food delivered',meal:'Meal consumed'};
  function current(){
    return trace.events.findLast(e=>e.branch==='leaf'||e.branch===branch);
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
    const text=phrases[e.kind]+suffix;
    const note=t+(ahead==null?(carried?' → room '+e.to:''):' · '+ahead+' ahead');
    if(title.textContent!==text)title.textContent=text;
    if(queue.textContent!==note)queue.textContent=note;
    $('storyNext').hidden=done;
    const r=world.rooms[68];
    $('storyOrder').hidden=divided||r.open||r.work+r.crew>=r.need||!world.rooms[r.parent].open;
    const ordered=world.priority===68;
    const order=ordered?'Clear priority':'Dig #68 first';
    if($('storyOrder').textContent!==order)$('storyOrder').textContent=order;
    if(force||following&&e!==last){
      focus(carried?world.ants[e.ant-1]:null,world.rooms[e.room]);
      following=true;
    }
    last=e;
  }
  for(const button of buttons)button.onclick=()=>{branch=button.dataset.product;update(true)};
  $('storyFocus').onclick=()=>update(true);
  $('storyOrder').onclick=()=>{
    world.prioritize(world.priority===68?-1:68);
    update();
  };
  $('storyNext').onclick=()=>{
    const before=current();
    seek(()=>before!==current());
    update(true);
  };
  return {update,release(){following=false}};
}
