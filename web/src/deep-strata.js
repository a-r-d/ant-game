// An oblique section through the live galleries. The first component
// keeps tunnels visible on shallow landings. The second is the same
// vertical grade that the worker-height lens uses.
function deepStrata(rooms,world){
  const nest=rooms.filter(r=>r.type!=='patch'&&!r.spur),life=deepLife(rooms);
  const tau=2*Math.PI,{sin,cos}=Math,clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
  const X=(x,y)=>x+.084*y;
  const Y=(x,y)=>.53*y-2.36*deepGrade(y)-.017*x;
  const ground=x=>-.017*x-64+9*sin(x*.024)+5*cos(x*.055);
  const ink={store:'#b0db69',garden:'#ffbc60',nursery:'#ffedcd',waste:'#ed8060',
    gate:'#f1efbd',junction:'#e4a87b'};
  const loads={leaf:'#bcf568',water:'#68eaff',egg:'#fff8e8',food:'#ffd16b',
    waste:'#fa875e',soil:'#dfa770'};
  const visible=r=>r.open||r.progress>0;
  const track=p=>({x:X(p.x,p.y),y:Y(p.x,p.y)});
  const arcs=nest.map(r=>({r,path:r.points.map(track)}));
  const edge=Math.max(...nest.map(r=>Math.abs(X(r.x,r.y))+r.rx))+142;
  const bottom=Math.max(...nest.map(r=>Y(r.x,r.y)+r.ry))+180;
  function ellipse(c,x,y,w,h,color,angle=0){
    c.fillStyle=color;c.beginPath();c.ellipse(x,y,w,h,angle,0,tau);c.fill();
  }
  function stroke(c,col,width,path){
    c.strokeStyle=col;c.lineWidth=width;
    if(path)c.stroke(path);else c.stroke();
  }
  function glow(c,x,y,a,b,color){
    c.save();c.translate(x,y);c.scale(a,b);
    const g=c.createRadialGradient(0,0,0,0,0,1);
    g.addColorStop(0,color);g.addColorStop(1,color.slice(0,7)+'00');
    c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore();
  }
  function ramp(c,y,h,...colors){
    const g=c.createLinearGradient(0,y,0,y+h);
    colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));
    return g;
  }
  // Bake only inert rock, roots and the forest skyline. Room openings,
  // supplies and every worker are evaluated separately from the live state.
  function stone(){
    const plate=document.createElement('canvas');
    const w=edge*2+1200,h=bottom+1830;
    plate.width=2640;plate.height=Math.ceil(2640*h/w);
    const c=plate.getContext('2d');
    c.scale(plate.width/w,plate.height/h);c.translate(w/2,1030);c.lineCap='round';
    let state=97321;
    const rnd=()=>((state=Math.imul(1664525,state)+1013904223>>>0)/4294967296);
    c.fillStyle=ramp(c,-530,546,'#0a151e','#294647','#88ad83','#dab165');
    c.fillRect(-w/2,-1030,w,1180);
    glow(c,-290,-142,1160,381,'#ffe399b0');
    for(let i=0;i<184;i++){
      const x=(rnd()-.5)*w,y=ground(x),k=8+62*rnd(),a=rnd()*290-145;
      const dark=i>154?'#101d1a':'#17342b70';
      c.beginPath();c.moveTo(x,y+60);c.quadraticCurveTo(x-a,y-250,x+a,y-610);
      stroke(c,dark,k);
      for(let j=0;j<12;j++){
        const u=(rnd()-.5)*220;
        ellipse(c,x+u,y-rnd()*311,34+rnd()*94,7+26*rnd(),dark,u*.004);
      }
    }
    for(let i=0;i<950;i++){
      const x=(rnd()-.5)*w;
      ellipse(c,x,ground(x)-5,9+32*rnd(),18+88*rnd(),i%3?'#213c21':'#48602a',rnd()*2-1);
    }
    c.beginPath();
    for(let x=-w/2;x<=w/2;x+=4)c.lineTo(x,ground(x)-rnd()*10);
    c.lineTo(w/2,h);c.lineTo(-w/2,h);c.closePath();
    c.fillStyle=ramp(c,-60,bottom+40,'#211517','#854124','#a44a28','#74362a','#532625','#433038','#283445','#182730');
    c.fill();stroke(c,'#b18b46',9);c.clip();
    for(let i=0;i<128;i++){
      const d=(i/118)*(h-650)-108;
      c.beginPath();
      for(let x=-w/2;x<=w/2;x+=18){
        const f=x*.002+d*.0008;
        c.lineTo(x,d+68*sin(f)+26*cos(f*2.41+d*.003)+19*sin(f*8+d*.006)+rnd()*11);
      }
      stroke(c,i%4?'#170d1540':d>bottom*.65?'#b1d8c641':'#eb955948',5+43*rnd());
      if(i%6===1)stroke(c,'#ffbf812e',3.6);
    }
    for(let i=0;i<11500;i++){
      const x=(rnd()-.5)*w,y=rnd()*(h-500)-90,a=rnd()-.5;
      const s=1+26*rnd()**6;
      ellipse(c,x,y,s,s*(.18+.61*rnd()),i%3?'#170e1a54':'#ffc28439',a);
      if(s>14)ellipse(c,x-2,y-4,s*.61,1.8,'#eeae7952',a);
    }
    function root(x,y,angle,size,steps){
      for(let i=0;i<steps;i++){
        const length=size*1.2+23,wide=size*(1-i/steps);
        angle=angle*.81+.71*(rnd()-.5);
        const u=x+sin(angle)*length,v=y+cos(angle)*length;
        c.beginPath();c.moveTo(x,y);c.lineTo(u,v);
        stroke(c,'#241419c9',wide+6);stroke(c,'#865035',wide);
        if(wide>4)stroke(c,'#d9905085',wide*.22);
        if(i%5===2&&size>8)root(x,y,angle+(rnd()>.5?1:-1),size*.34,9);
        x=u;y=v;
      }
    }
    for(let i=0;i<39;i++){
      const x=(rnd()-.5)*w;
      root(x,ground(x)-3,rnd()*3-1.5,8+rnd()*23,7+Math.floor(12*rnd()));
    }
    const data=c.getImageData(0,0,plate.width,plate.height);
    for(let i=0;i<data.data.length;i+=4){
      const shade=(rnd()-.5)*21;
      for(let j=0;j<3;j++)data.data[i+j]+=shade;
    }
    c.putImageData(data,0,0);
    return {plate,w,h};
  }
  let rock,w=0,h=0,base=1,ratio=1,cy=0,sx=1,sy=1;
  let x=0,y=0,k=1,lock=null,mode='fit',fresh=true;
  let selected=[],workers=[];
  const site=r=>r.open?r:deepPoint(r,r.progress*r.length);
  function fit(){
    mode='fit';lock=null;fresh=true;
  }
  function focus(target){
    if(!target)return fit();
    mode='focus';lock=target;fresh=true;
  }
  function level(n,worker){
    const options=nest.filter(r=>r.join==null&&visible(r)&&r.level===n);
    if(!options.length){fit();return null}
    const score=r=>1000*r.level+(r.type==='junction'?0:40)+(r.queen||r.id===23||r.id===76?51:0)
      +(r.type==='garden'?15:0)-Math.abs(r.x-(worker?.x??0))*.02;
    const r=options.reduce((a,b)=>score(a)>=score(b)?a:b,rooms[0]);
    mode='level';lock=r;fresh=true;return r;
  }
  function pan(dx,dy){
    mode='free';lock=null;x-=dx/sx;y-=dy/sy;
  }
  function scale(){
    sy=k;sx=k*(ratio+(1-ratio)*clamp((k/base-1)*.47,0,1));
  }
  function zoom(f,u=w/2,v=cy){
    if(!(f>0))return;
    const a=(u-w/2)/sx,b=(v-cy)/sy;
    mode='free';lock=null;k=clamp(k*f,base,4.7);scale();
    x+=a-(u-w/2)/sx;y+=b-(v-cy)/sy;
  }
  function pick(u,v){
    let found=null,best=Infinity;
    for(const r of selected){
      const d=Math.hypot((r.x-u)/r.w,(r.y-v)/r.h);
      if(d<=1&&d<best){found=r.room;best=d}
    }
    if(found&&(Math.min(sx,sy)<.55||best<.2&&lock?.type))return found;
    let a=null,close=clamp(6*sx,6,16);
    for(const p of workers){
      const d=Math.hypot(p.x-u,p.y-v);
      if(d<close||d===close&&p.a===lock){close=d;a=p.a}
    }
    return a||found;
  }
  function draw(c,poses,time=0,dt=1){
    const width=c.canvas.clientWidth,height=c.canvas.clientHeight;
    if(!width||!height)return;
    const portrait=width<height;
    const sky=64,footer=portrait?117:65;
    if(w!==width||h!==height){fresh=true;w=width;h=height}
    const span=Math.max(120,h-sky-footer);
    cy=sky+span*.5;
    const active=arcs.filter(a=>visible(a.r));
    let last=0;
    for(const {r} of active){
      const p=site(r);
      last=Math.max(last,Y(p.x,p.y)+(r.open?r.ry:38));
    }
    // Fit the full depth. Phones compress the horizontal scale at the
    // widest view, resolving back to natural proportions on inspection.
    const top=-183,limit=last+83;
    base=Math.min(span/(limit-top),w/(2*edge)*(portrait?3.6:1.22));
    ratio=Math.min(1,w/(2*edge*base));
    if(mode==='fit'){x=0;y=(top+limit)*.5;k=base}
    if(lock){
      let p=lock.type?site(lock):poses[lock.id]||lock;
      if(p.y< -24||lock.type==='patch')p=rooms[0];
      const tx=X(p.x,p.y),ty=Y(p.x,p.y);
      const f=fresh?1:1-Math.exp(-9*dt);
      x+=(tx-x)*f;y+=(ty-y)*f;
      k=mode==='level'?Math.min(w/(portrait?630:1070),span/680):
        lock.type?Math.min(w/466,span/264):Math.min(4.1,w/178,span/125);
      k=Math.max(base,k);
    }
    fresh=false;scale();
    if(!lock&&mode==='free'){x=clamp(x,-edge,edge);y=clamp(y,-41,limit)}
    const px=u=>w*.5+(u-x)*sx,py=v=>cy+(v-y)*sy;
    const on=(u,v,pad)=>u>-pad&&u<w+pad&&v>-pad&&v<h+pad;
    c.save();c.fillStyle='#11191d';c.fillRect(0,0,w,h);
    c.save();c.translate(w*.5-x*sx,cy-y*sy);c.scale(sx,sy);
    rock??=stone();
    c.drawImage(rock.plate,-rock.w/2,-1030,rock.w,rock.h);
    c.lineJoin=c.lineCap='round';
    const tubes=new Path2D(),faces=[];
    for(const {r,path} of active){
      if(!r.length)continue;
      const d=r.open?r.length:r.length*r.progress;
      tubes.moveTo(path[0].x,path[0].y);
      for(let i=1;i<path.length&&r.points[i].d<=d;i++)tubes.lineTo(path[i].x,path[i].y);
      if(!r.open){
        const m=track(site(r));tubes.lineTo(m.x,m.y);faces.push(m);
      }
    }
    for(const [color,size] of [['#1a0d16a1',69],['#85452b',60],['#c38052',51],
      ['#3b201f',46],['#190f19',39],['#312025',28],['#603733',12]]){
      stroke(c,color,size,tubes);
    }
    for(const {r,path} of active){
      if(r.join==null||!r.open)continue;
      const tint=c.createLinearGradient(path[0].x,0,r.x,0);
      tint.addColorStop(0,'#5dd9b1');tint.addColorStop(1,'#ffa854');
      const p=new Path2D();for(const t of path)p.lineTo(t.x,t.y);
      stroke(c,tint,46,p);stroke(c,'#272028',33,p);
    }
    for(const m of faces){
      glow(c,m.x,m.y,84,77,'#ffab438e');
      for(let j=0;j<12;j++)ellipse(c,m.x+19*sin(j*5),m.y+16*cos(j*2.1),5+j%7,5+j%4,
        j%2?'#885338':'#efa35c',j);
    }
    selected=[];workers=[];
    for(const {r} of active){
      if(!r.open||r.join!=null)continue;
      const p=track(r),cx=px(p.x),cz=py(p.y);
      if(!on(cx,cz,Math.max(r.rx*sx,r.ry*sy)*1.6))continue;
      const rx=r.rx,ry=r.ry;
      selected.push({room:r,x:cx,y:cz,w:Math.max(8,rx*sx),h:Math.max(8,ry*sy)});
      c.save();c.translate(p.x,p.y);
      const hue=r.queen?'#ffc570':r.id===23&&world.giant?'#86eafd':ink[r.type];
      const small=r.type==='junction';
      glow(c,0,2,rx*1.57,ry*1.68,hue+(small?'34':'73'));
      c.beginPath();
      for(let i=0;i<42;i++){
        const a=i*tau/42,d=1+.035*sin(5*a+r.id)+.068*cos(3*a+r.id)+.024*sin(13*a);
        c.lineTo(rx*d*cos(a),ry*d*sin(a));
      }
      c.closePath();
      stroke(c,'#361b1b',13);stroke(c,hue+'b9',sx<.39?6.5:4);
      c.fillStyle=ramp(c,-ry,2*ry,'#100d16','#302022','#57312a','#19131b');c.fill();
      c.clip();
      glow(c,0,ry*.26,rx*1.23,ry*1.14,hue+'99');
      for(let j=0;j<14;j++)ellipse(c,rx*cos(j*2.4),ry*.85*sin(j*2.4),10+j%7,4+j%6,'#251a1d8a',j);
      const units=r.type==='nursery'?r.brood:r.stock;
      // A compact side view of the inventory. Mounds are packed from
      // the middle outwards, with the front row lowest in the section.
      for(let j=0;j<Math.min(96,units||0);j++){
        const i=j%9,row=j/9|0,s=j*2.41+r.id;
        const col=(i%2?1:-1)*Math.ceil(i*.5);
        const dx=rx*(.15*col+.034*sin(s));
        const dy=ry*(.68-.105*row-.012*col*col+.047*cos(s));
        const a=rx*(.087+.018*sin(s*2)),b=ry*(.098+.025*cos(s*3));
        if(sx<.33){ellipse(c,dx,dy,a,b,hue,sin(s)*.41);continue}
        c.save();c.translate(dx,dy);c.rotate(sin(s)*.42);
        ellipse(c,0,2,a*1.18,b*1.18,'#1f0d1691');
        if(r.type==='garden'){
          ellipse(c,0,0,a,b,'#9f4b27');
          for(let q=-1;q<=1;q++){
            const v=(Math.abs(q)*.39-.58)*b;
            ellipse(c,q*a*.58,v,a*.52,b*.77,q===0?'#ffdf98':'#eca94f');
            ellipse(c,q*a*.58-.6,v-b*.47,a*.27,b*.22,'#fff3bc');
          }
        }else if(r.type==='store'){
          c.beginPath();c.moveTo(-a*1.33,0);c.quadraticCurveTo(0,-2*b,a*1.33,0);
          c.quadraticCurveTo(0,1.41*b,-1.33*a,0);c.fillStyle=j%2?'#a0bf44':'#668033';c.fill();
          c.beginPath();c.moveTo(-a,0);c.lineTo(a,0);stroke(c,'#d6f28e',1.3);
        }else if(r.type==='nursery'){
          ellipse(c,0,0,a,b,'#dbac7d');
          ellipse(c,0,-b*.24,a*.93,b*.78,'#fff0c7');
          ellipse(c,-a*.26,-b*.53,a*.52,b*.28,'#fffef5');
        }else{
          ellipse(c,0,0,a,b,'#bc5e39');
          ellipse(c,0,-b*.47,a*.84,b*.41,'#f18a53');
          ellipse(c,a*.28,0,a*.36,b*.61,'#873526',s);
        }
        c.restore();
      }
      if(r.id===23&&world.giant){
        for(let j=0;j<8;j++){
          const a=(j-3.5)*.164;
          c.save();c.translate(rx*.53,ry*.64);c.rotate(a);
          c.beginPath();c.moveTo(-8,0);c.lineTo(-5,-ry*.76);c.lineTo(0,-ry*(1+.16*sin(j)));
          c.lineTo(7,-ry*.75);c.lineTo(7,0);c.closePath();
          c.fillStyle=j%2?'#46afc8':'#7be9eb';c.fill();stroke(c,'#bcfdff',1.6);c.restore();
        }
      }
      if(r.id===76&&world.giant)for(const side of [-1,1]){
        c.beginPath();c.moveTo(0,-ry);c.bezierCurveTo(side*rx*1.11,-ry*.14,side*rx*.3,ry*.2,-side*rx*.46,ry);
        stroke(c,'#512212',15);stroke(c,'#b8682b',11);stroke(c,'#eba258',2);
      }
      if(r.queen){
        ellipse(c,-31,1,18,10,'#4c1f13');ellipse(c,-10,0,7,7,'#9c4724');
        ellipse(c,2,-1,6,5,'#6d2812');
      }
      c.restore();
    }
    c.restore();
    // Small silhouettes use the same ID, position, direction and load as
    // close views. Draw carried items last in the most crowded chambers.
    const convoy=[];
    let subject=null;
    for(const a of world.ants){
      const p=poses[a.id];
      if(!p||p.y< -24||rooms[p.edge]?.type==='patch'&&p.y<0)continue;
      const u=px(X(p.x,p.y)),v=py(Y(p.x,p.y));
      if(!on(u,v,15*sy+10))continue;
      const unit={x:u,y:v,a,p};workers.push(unit);
      if(!lock?.type&&lock?.id===a.id){subject=unit;continue}
      if(p.cargo)convoy.push(unit);
      else paint(unit);
    }
    function paint({x:u,y:v,a,p},hero=false){
      const color=loads[p.cargo];
      if(sx<.39&&!hero){
        const r=Math.max(.89,sx*3.8);
        c.fillStyle=p.moving?'#ffb873':'#bd6e45';c.fillRect(u-r,v-r*.65,r*2,r*1.3);
        if(color){
          c.fillStyle=color;const d=r*1.56;
          c.fillRect(u-d+1.46*r*cos(p.angle),v-d+1.46*r*sin(p.angle),d*2,d*2);
        }
        return;
      }
      const dx=cos(p.angle),dy=sin(p.angle);
      const turn=Math.atan2((Y(p.x+dx,p.y+dy)-Y(p.x,p.y))*sy,(dx+.084*dy)*sx);
      if(hero){
        glow(c,u,v,47,47,'#cbeeb396');
        c.beginPath();c.arc(u,v,Math.max(18,9.7*sx),0,tau);
        stroke(c,'#e4ffe8ce',1.1);
      }
      c.save();c.translate(u,v);c.rotate(turn);
      const z=Math.max(.51,sx);c.scale(z,z);
      if(z>=1.12||hero)life.ant(c,{...p,x:0,y:0,angle:0},time,z);
      else{
        ellipse(c,-3,0,3.5,2.48,'#a14c29');
        ellipse(c,1,0,2.36,1.6,'#db7242');
        ellipse(c,4,0,1.85,1.86,'#e3a060');
        if(color)ellipse(c,7,-1,3.16,2.4,color,-.57);
      }
      c.restore();
    }
    for(const item of convoy)paint(item);
    if(subject)paint(subject,true);
    if(lock?.type&&lock.open){
      const p=track(lock);
      c.beginPath();c.ellipse(px(p.x),py(p.y),lock.rx*sx+8,lock.ry*sy+8,0,0,tau);
      stroke(c,'#fffadba6',1.25);
    }
    const vignette=c.createRadialGradient(w*.5,cy,.13*Math.min(w,h),w*.5,cy,Math.hypot(w,h)*.6);
    vignette.addColorStop(0,'#120d1600');vignette.addColorStop(.67,'#090c160b');vignette.addColorStop(1,'#050a17aa');
    c.fillStyle=vignette;c.fillRect(0,0,w,h);
    c.restore();
  }
  return {draw,pick,focus,pan,zoom,fit,level};
}
