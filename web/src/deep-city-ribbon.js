// A live miniature from the project board. The horizontal scale is
// shared by the forest, workers and galleries. Compress the far canopy
// and deeper shafts to give the entrance and the ford more headroom.
function deepCityRibbon(canvas,world){
  const w=canvas.clientWidth,h=canvas.clientHeight;
  if(!w||!h)return;
  const dpr=Math.min(2,window.devicePixelRatio||1);
  canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
  const c=canvas.getContext('2d');
  c.setTransform(canvas.width/w,0,0,canvas.height/h,0,0);
  c.lineJoin=c.lineCap='round';
  const {sin,cos,PI}=Math,tau=2*PI,s=Math.min(1.2,h/148,w/723);
  const {rooms,ants}=world,ford=world.grove?.ford;
  const X=x=>w*(.5+x/6140);
  const ground=h*.555;
  const Y=y=>ground+h*(y<0?-.39*Math.log1p(-y/350)/1.79:.45*y/1050);
  let seed=23018;
  const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  function stroke(col,size){
    c.lineWidth=size;c.strokeStyle=col;c.stroke();
  }
  function spot(x,y,a,b,col,angle=0){
    c.beginPath();c.ellipse(x,y,a,b,angle,0,tau);c.fillStyle=col;c.fill();
  }
  function glow(x,y,r,tint){
    const g=c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,tint);g.addColorStop(1,tint.slice(0,7)+'00');
    c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);
  }
  function gradient(y,length,...colors){
    const g=c.createLinearGradient(0,y,0,y+length);
    colors.forEach((col,i)=>g.addColorStop(i/(colors.length-1),col));
    return g;
  }
  function blade(x,y,a,len,b,col){
    c.save();c.translate(x,y);c.rotate(a);
    c.beginPath();c.moveTo(0,0);
    c.quadraticCurveTo(-b*1.6,-len*.54,b*.74,-len);
    c.quadraticCurveTo(b*1.61,-len*.39,0,0);
    c.fillStyle=col;c.fill();
    c.beginPath();c.moveTo(0,0);c.lineTo(b*.41,-len*.8);
    stroke('#faffb341',.67*s);c.restore();
  }
  // Distant light, crooked trunks and a broken fringe of fronds.
  c.fillStyle=gradient(0,ground,'#182f36','#557665','#567143','#2a482c','#152622');
  c.fillRect(0,0,w,ground+2);
  glow(w*.39,h*.09,h*1.68,'#f6d87e8c');
  glow(w*.76,h*.11,h*1.24,'#adc3a462');
  for(let i=0;i<75;i++){
    const x=rnd()*w,y=ground*(.4+.41*rnd()),a=(rnd()-.5)*42*s;
    const r=(3+14*rnd())*s;
    const color=i%4?'#102e2c71':'#102322b2';
    c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+a,y*.42,x+a*.48,-5);
    stroke(color,r);
    for(let j=0;j<7;j++){
      spot(x+(.5-rnd())*49*s,y*rnd()*.31,r*(.6+rnd()),r*.46,color,rnd()-.5);
    }
  }
  for(let i=0;i<170;i++){
    const x=w*rnd(),y=ground*(.53+.45*rnd());
    const len=(7+26*rnd())*s;
    for(let j=0;j<6;j++)blade(x,y,.53*j-1.35,len*(.48+.6*rnd()),len*.16,
      ['#153527','#1a3f33','#31512c','#536328','#254c40'][i%5]);
  }
  c.fillStyle=gradient(0,ground,'#08191627','#18282000','#091e16b5');
  c.fillRect(0,0,w,ground+1);
  for(let i=0;i<17;i++){
    const x=w*rnd();
    c.beginPath();c.moveTo(x,0);c.lineTo(x+h*.056,0);
    c.lineTo(x-h*.34,ground);c.lineTo(x-h*.7,ground);
    c.fillStyle=gradient(0,ground,'#ffe7a529','#e9fa8e00');c.fill();
  }
  // Iron-rich layers in the cut bank. Use fixed randomness so an
  // order changes the works and traffic, never the surroundings.
  c.fillStyle=gradient(ground,h-ground,'#231416','#764229','#562c24','#33232b','#181b22');
  c.fillRect(0,ground,w,h-ground);
  for(let j=0;j<20;j++){
    c.beginPath();
    for(let i=0;i<=125;i++){
      const x=i*w/125,y=ground+j*.024*h+s*(2.5*sin(.055*x+.26*j)+1.9*cos(.13*x+j*.13)+2*rnd());
      c.lineTo(x,y);
    }
    stroke(j%3?'#160c1266':'#f7985045',(1+3*rnd())*s);
  }
  for(let i=0;i<1550;i++){
    const x=rnd()*w,y=ground+(h-ground)*rnd(),k=(.36+3.1*rnd()**4)*s;
    spot(x,y,k,k*.52,i%3?'#08071057':'#ffcd8949',rnd()-.5);
  }
  for(let i=0;i<56;i++){
    const x=rnd()*w,g=ground-s*rnd()*5;
    const l=(7+31*rnd())*s;
    c.beginPath();c.moveTo(x,g);c.bezierCurveTo(x-l*.47,g+l*.41,x+l*.25,g+l*.62,x-l*.15,g+l);
    stroke('#170f12aa',3*s);stroke('#b97c4291',1.2*s);
    spot(x,g,6*s,2*s,'#101c13');
  }
  function route(r,start,end){
    c.beginPath();
    const p=deepPoint(r,start);c.moveTo(X(p.x),Y(p.y));
    for(const q of r.points)if(q.d>start&&q.d<end)c.lineTo(X(q.x),Y(q.y));
    const q=deepPoint(r,end);c.lineTo(X(q.x),Y(q.y));
    return q;
  }
  const faces=[];
  for(const r of rooms){
    if(!r.length||r.type==='patch'||r.spur||!r.open&&!r.progress)continue;
    const q=route(r,0,r.length*(r.open?1:r.progress));
    stroke('#d98951a1',7*s);stroke('#180f17',5*s);stroke('#462224',2.4*s);
    if(!r.open&&Y(q.y)<h)faces.push(q);
  }
  for(const r of rooms){
    if(!r.open||!r.level||r.join!=null||Y(r.y)>h+12)continue;
    const x=X(r.x),y=Y(r.y);
    const hue={garden:'#ffc160',nursery:'#ffe9ba',waste:'#ff8254',store:'#bbdc57',junction:'#c7855c'}[r.type];
    const a=r.rx*w/7100,b=Math.min(a*.73,r.ry*h/1280);
    glow(x,y,1.7*a,hue+'82');
    spot(x,y,a+1,b+.79,hue+'95');spot(x,y,a,b,'#28151b');
    spot(x,y+b*.26,a*.81,b*.55,hue+'65');
  }
  for(const r of rooms){
    if(!r.spur&&r.type!=='patch'||!r.open||r.known===false)continue;
    route(r,0,r.length);
    stroke('#0b1712de',6.8*s);stroke('#8d6239',4.2*s);stroke('#d69b52',1.36*s);
    if(r.highway)for(const section of r.highway.sections){
      if(section.openedAt==null)continue;
      route(r,section.start,section.end);
      stroke('#f7bf68',6*s);stroke('#9d5525',3.5*s);
    }
    if(r.spur)continue;
    const x=X(r.x),y=Y(r.y);
    const size=r.name==='Piper'?22:14;
    glow(x,y-6*s,29*s,'#f3e95277');
    for(let i=0;i<7;i++){
      blade(x,y,-1.34+.45*i,s*size*(.9+.29*sin(r.id+i)),s*size*.21,
        ['#7aad2c','#518734','#a7c74b','#345e2d'][i%4]);
    }
    if(r.name==='Piper')for(let i=-1;i<2;i++){
      spot(x+6*s*i,y-s*(15-3*i*i),1.35*s,5*s,'#ebcd66',i*.28);
    }
  }
  if(ford?.level>0||ford?.timber?.laid){
    const x=X(ford.x),y=Y(ford.y),a=(4+13*ford.level)*s;
    c.save();c.translate(x,y);c.rotate(-.18);
    c.save();c.globalAlpha=Math.min(1,ford.level*2);
    glow(0,0,a*1.72,'#55c4ed88');
    spot(0,0,a,20*s,'#195664');
    spot(0,0,.82*a,18*s,'#257e91');
    for(let j=0;j<17;j++){
      const v=16*s*sin(29*j);
      spot(.54*a*cos(j*8),v,.19*a,.64*s,j%2?'#6ddde3':'#438ca4');
    }
    c.restore();
    const bridge=ford.timber;
    if(bridge)for(let j=0;j<bridge.laid;j++){
      const u=(15.4-2.8*j)*s;
      c.fillStyle='#482612';c.fillRect(u-1.48*s,-6*s,3*s,12*s);
      c.fillStyle='#fac373';c.fillRect(u-s,-5.6*s,1.92*s,11.2*s);
    }
    c.restore();
  }
  for(const g of rooms){
    if(g.type!=='gate')continue;
    const x=X(g.x),y=Y(g.y);
    c.save();c.translate(x,y);
    if(g.open){
      glow(0,0,36*s,'#ffd26bb1');
      spot(0,1,16*s,9*s,'#e1a566');spot(0,1,14*s,7*s,'#1a100f');
      for(let i=0;i<4;i++){
        c.beginPath();c.moveTo(-19*s,s);c.bezierCurveTo(-15*s,-(8+i*3)*s,12*s,-(11+i*3)*s,18*s,s);
        stroke('#221914',3*s);stroke(i%2?'#9c672d':'#627928',1.84*s);
      }
      if(g.east)for(let i=0;i<4;i++)spot(s*(4+3*i),s*(-10+i),2*s,1.6*s,'#ff9c4b');
    }else{
      for(let i=-2;i<=2;i++)spot(i*5*s,-2*s,(5+i*.3)*s,(7-i*i)*s,'#854928',i*.18);
    }
    c.restore();
  }
  const cargo={leaf:'#c4f658',twig:'#ffe682',soil:'#ff955a',water:'#64f3ff',
    waste:'#ed7252',egg:'#fff8df',food:'#ffd390'};
  // Keep the brightest loads on top where both directions share pixels.
  for(const loaded of [false,true])for(const a of ants){
    if(!!a.cargo!==loaded||Y(a.y)>h+2)continue;
    const x=X(a.x),y=Y(a.y);
    const k=Math.max(.45,s*(a.moving?.93:.7));
    spot(x,y,1.44*k,k,a.moving?'#f19654':'#903f26',a.angle);
    if(loaded)spot(x+1.2*k*cos(a.angle),y+1.2*k*sin(a.angle),
      1.74*k,1.05*k,cargo[a.cargo]||'#efb859',a.angle-.27);
  }
  for(const p of faces){
    const x=X(p.x),y=Y(p.y);
    glow(x,y,14*s,'#ff9327dc');
    for(let i=0;i<9;i++)spot(x+5*s*sin(7*i),y+3*s*cos(i),1.5*s,.86*s,i%2?'#ffb24f':'#ffec9e',i);
  }
  c.fillStyle=gradient(0,h,'#0816144d','#08161400','#08161400','#08161400','#08161455');
  c.fillRect(0,0,w,h);
}
