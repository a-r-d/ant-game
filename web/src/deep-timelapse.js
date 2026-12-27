// A time-lapse of the actual colony as a deep link advances. Sample
// whole ticks only, without changing who is working or which rooms open.
function deepTimeLapse(panel,world){
  const canvas=panel.querySelector('canvas'),g=canvas.getContext('2d');
  const {rooms,ants}=world;
  const w=canvas.width,h=canvas.height;
  const scale=Math.min((w-60)/(world.giant?6240:4360),(h-24)/(world.giant?5750:4490));
  const X=x=>w*.5+x*scale,Y=z=>18+(z+1830)*scale;
  const soil=g.createLinearGradient(0,0,0,h);
  const horizon=Y(0)/h;
  soil.addColorStop(0,'#101c18');soil.addColorStop(horizon,'#334530');
  soil.addColorStop(horizon+.002,'#72462f');soil.addColorStop(.73,'#40251d');soil.addColorStop(1,'#1b1412');
  const roads={junction:'#b78050',store:'#bcd354',garden:'#ffcf72',nursery:'#ffefd8',waste:'#c07650',patch:'#84cb7c'};
  const loads={water:'#71deff',leaf:'#caff65',food:'#fcd87d',egg:'#fff9cf',waste:'#e4915d',soil:'#de8452'};
  let last=-Infinity;
  function paint(){
    const t=performance.now();
    if(t-last<135)return;
    last=t;
    g.fillStyle=soil;g.fillRect(0,0,w,h);
    g.lineCap='round';g.lineJoin='round';
    for(const r of rooms){
      if(!r.id||!r.open&&!r.progress||r.known===false)continue;
      g.beginPath();
      for(const p of r.points){
        if(!r.open&&p.d>r.length*r.progress)break;
        g.lineTo(X(p.x),Y(p.y));
      }
      g.lineWidth=r.open?5:3;
      g.strokeStyle=r.type==='patch'||r.spur?'#73955388':r.open?'#1a120ec9':'#e19860';
      g.stroke();
      if(!r.open||r.join!=null)continue;
      g.beginPath();
      g.ellipse(X(r.x),Y(r.y),Math.max(2,r.rx*scale),Math.max(2,r.ry*scale),0,0,7);
      g.fillStyle=roads[r.type]||'#f4c873';g.fill();
    }
    let moving=0,carrying=0;
    for(const a of ants)if(a.moving){
      moving++;
      if(a.cargo)carrying++;
      g.fillStyle=loads[a.cargo]||'#e4b78c91';
      g.fillRect(X(a.x)-1,Y(a.y)-1,a.cargo?3:2,2);
    }
    panel.querySelector('b').textContent=moving.toLocaleString('en-US')+' moving · '+carrying.toLocaleString('en-US')+' carrying';
  }
  return paint;
}
