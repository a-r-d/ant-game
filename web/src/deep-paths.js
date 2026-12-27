// Ranking is computed by the colony. Only label the known junction.
// Rechecking after a report cannot reveal the next unvisited stand.
function deepPaths({world,openMenu,pause,order,scout}){
  const paths=world.expedition,field=world.grove;
  const panel=document.createElement('dialog');
  panel.id='paths';panel.setAttribute('aria-labelledby','pathsTitle');
  panel.innerHTML=`
    <div><small>Field orders</small><button id="pathsClose" aria-label="Close">×</button></div>
    <h2 id="pathsTitle">Where to scout?</h2>
    <p id="pathsDue"></p>
    <section id="pathsRoutes"></section>
    <button id="pathsAuto">Let the colony decide</button>
    <p class="pathsHint">Lower scores go first. A longer trip costs more. Recent reports and floods steer scouts elsewhere. A choice applies to one departure.</p>
    <section id="pathsReports" aria-label="Latest reports"></section>`;
  document.body.append(panel);
  const name=i=>i?world.rooms[i].name:'Entrance';
  const get=s=>panel.querySelector('#paths'+s);
  function choose(parent){
    if(paths.preferred!==parent&&!paths.mark(parent))return;
    if(!field.auto&&!field.pending)scout();
    panel.close();order();
  }
  function show(){
    openMenu(false);pause();
    const choices=paths.choices();
    get('Due').textContent=field.scout?'Scout #'+field.scout.id+' is away. Choose the next departure.':
      choices.length?'Choose a known fork. Press Next stop to follow the scout.':'No new forks available. Fresh crops still require a scout report.';
    const routes=get('Routes');
    routes.replaceChildren();
    for(const [i,c] of choices.entries()){
      const row=document.createElement('button');
      row.dataset.parent=c.parent;
      row.setAttribute('aria-pressed',String(c.parent===paths.preferred));
      const label=document.createElement('strong'),score=document.createElement('b'),detail=document.createElement('span');
      label.textContent='Via '+name(c.parent);
      score.textContent=(i===0?'First · ':'Score ')+c.score;
      detail.textContent=c.distance.toLocaleString('en-US')+' units · '+clockTime(c.age)+' since check'+(c.penalty?' · Flood +'+c.penalty:'');
      row.append(label,score,detail);
      row.onclick=()=>choose(c.parent);
      routes.append(row);
    }
    const reports=get('Reports');
    reports.replaceChildren();
    for(const e of field.reports.slice(-3).reverse()){
      const line=document.createElement('p');
      line.textContent=clockTime(e.t)+' · '+(e.blocked?'Ford blocked':name(e.room)+' · '+e.stock.toLocaleString('en-US')+' reported')+' · #'+e.ant;
      reports.append(line);
    }
    panel.showModal();
  }
  get('Auto').onclick=()=>choose(-1);
  get('Close').onclick=()=>panel.close();
  return show;
}
