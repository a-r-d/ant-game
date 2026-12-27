const deepDistrictNames=['Usual routes','Whole trip','Local first'];

// Both legs follow the very same child-to-parent edges as the worker.
// Shared segments retain the solid color of the selected route.
function deepDistrictMap(canvas,rooms,trip){
  const g=canvas.getContext('2d');
  function tree(from,to){
    const chain=id=>{
      const a=[];
      while(id>0){a.push(id);id=rooms[id].parent}
      return a;
    };
    const a=chain(from),b=chain(to);
    while(a.length&&a.at(-1)===b.at(-1)){a.pop();b.pop()}
    return a.concat(b.reverse());
  }
  const cut=rooms.find(r=>r.join!=null&&r.open&&r.openedAt<=trip.bookedAt);
  function leg(from,to){
    const direct=tree(from,to);
    if(!cut)return direct;
    const via=(a,b)=>tree(from,a).concat(cut.id,tree(b,to));
    const length=path=>path.reduce((d,id)=>d+rooms[id].length,0);
    return [direct,via(cut.parent,cut.join),via(cut.join,cut.parent)].sort((a,b)=>length(a)-length(b))[0];
  }
  const path=(src,dst)=>leg(trip.from,src).concat(leg(src,dst));
  const chosen=path(trip.source,trip.room),usual=path(trip.ordinarySource,trip.ordinaryRoom);
  const points=chosen.concat(usual).flatMap(id=>rooms[id].points);
  const xs=points.map(p=>p.x),ys=points.map(p=>p.y);
  const x=Math.min(...xs),y=Math.min(...ys),w=Math.max(...xs)-x,h=Math.max(...ys)-y;
  const scale=Math.min(700/Math.max(w,1),212/Math.max(h,1));
  const X=p=>374+(p.x-x-w/2)*scale,Y=p=>130+(p.y-y-h/2)*scale;
  function edges(ids,color,width,dash=[]){
    g.beginPath();g.lineCap='round';g.lineJoin='round';
    for(const id of ids){
      const r=rooms[id];
      g.moveTo(X(r.points[0]),Y(r.points[0]));
      for(const p of r.points)g.lineTo(X(p),Y(p));
    }
    g.lineWidth=width;g.strokeStyle=color;g.setLineDash(dash);g.stroke();
  }
  g.clearRect(0,0,748,260);
  edges(rooms.filter(r=>r.open&&r.id&&r.type!=='patch').map(r=>r.id),'#f5e7c735',5);
  edges(usual,'#ffb077',8,[13,12]);
  edges(chosen,'#d6ff83',7);
  for(const [id,symbol] of [[trip.from,'A'],[trip.source,'G'],[trip.room,'N']]){
    const r=rooms[id];
    g.beginPath();g.arc(X(r),Y(r),19,0,Math.PI*2);
    g.fillStyle='#d6ff83';g.fill();
    g.fillStyle='#19251b';g.textAlign='center';g.font='bold 24px system-ui';
    g.fillText(symbol,X(r),Y(r)+8);
  }
}

function deepDistrict(world,pause,follow){
  const panel=document.createElement('dialog');
  panel.id='district';panel.setAttribute('aria-labelledby','districtTitle');
  panel.innerHTML=`
    <div><small>Supply routes</small><button aria-label="Close">×</button></div>
    <h2 id="districtTitle">Where to work?</h2>
    <section aria-label="Dispatch policy"></section>
    <figure>
      <small></small>
      <canvas width="748" height="260" aria-label="Nurse route comparison"></canvas>
      <figcaption></figcaption>
    </figure>
    <footer></footer>`;
  document.body.append(panel);
  const policy=world.district,figure=panel.querySelector('figure');
  panel.querySelector('button').onclick=()=>panel.close();
  const options=panel.querySelector('section');
  for(const [i,text] of [
    'Pick a source, then find a destination.',
    'Weigh the walk to pickup and the loaded trip together with demand and free stock.',
    'Try nearby jobs for 20 seconds before looking farther. Distant workers may wait for food.'
  ].entries()){
    const button=document.createElement('button');
    button.innerHTML='<strong>'+deepDistrictNames[i]+'</strong><span>'+text+'</span>';
    button.onclick=()=>{world.setDistrict(i);panel.close();follow()};
    options.append(button);
  }
  return ()=>{
    pause();
    for(const [i,b] of Array.from(options.children).entries())b.setAttribute('aria-pressed',String(policy.mode===i));
    const trip=policy.first;
    figure.hidden=!trip;
    if(trip){
      figure.querySelector('small').textContent='First shortcut · '+deepDistrictNames[trip.mode]+' · '+clockTime(trip.bookedAt);
      deepDistrictMap(figure.querySelector('canvas'),world.rooms,trip);
      figure.querySelector('figcaption').innerHTML=
        '<b>Nurse #'+trip.ant+' → Garden '+trip.source+' → Nursery '+trip.room+' · '+trip.distance+' units</b>'+
        '<span>Usual via garden '+trip.ordinarySource+' to '+trip.ordinaryRoom+' · '+trip.ordinaryDistance+' units</span>';
    }
    const s=world.stats;
    panel.querySelector('footer').textContent=world.renewal.active.toLocaleString('en-US')+' active · '+s.tired+' tired · '+s.born+' born\n'+
      s.meals+' brood meals · '+s.adultMeals+' adult meals';
    panel.showModal();
  };
}
