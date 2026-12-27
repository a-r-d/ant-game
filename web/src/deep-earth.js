// The gallery floor and the walkers share the same arc-length paths. Render
// beyond the viewport so following an ant doesn't re-bake the soil every frame.
function deepEarth(rooms){
  const deep=rooms.some(r=>r.level>8);
  const tau=2*Math.PI, sin=Math.sin, cos=Math.cos;
  function noise(seed){
    let state=seed|0;
    return ()=>((state=Math.imul(state,1664525)+1013904223|0)>>>0)/4294967296;
  }
  function surface(w,h){
    const image=document.createElement('canvas');
    image.width=w;image.height=h;
    return image;
  }
  function gradient(g,...colors){
    colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color));
    return g;
  }
  function dot(ctx,x,y,r,color){
    ctx.beginPath();ctx.arc(x,y,r,0,tau);ctx.fillStyle=color;ctx.fill();
  }
  function wash(ctx,x,y,r,color){
    const g=ctx.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,color);g.addColorStop(1,'transparent');
    ctx.fillStyle=g;ctx.fillRect(x-r,y-r,r*2,r*2);
  }
  function stroke(ctx,path,color,width){
    ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke(path);
  }
  // Toroidal value noise at several grain sizes. A slope term catches
  // highlights on the upper faces of crumbs, with a shadow on the lower face.
  function grit(){
    const n=512, tile=surface(n,n),ctx=tile.getContext('2d'),rand=noise(735);
    const image=ctx.createImageData(n,n),z=new Float32Array(n*n);
    for(let step=128;step;step>>=1){
      const size=n/step,mask=size-1,amplitude=step===1?12:9+Math.sqrt(step);
      const grid=Float32Array.from({length:size*size},()=>amplitude*(rand()-.5));
      for(let y=0,k=0;y<n;y++){
        const row=(y/step|0)*size,next=(row+size)%(size*size),v=y%step/step;
        for(let x=0;x<n;x++,k++){
          const i=x/step|0,j=(i+1)&mask,u=x%step/step;
          z[k]+=(grid[row+i]*(1-u)+grid[row+j]*u)*(1-v)+(grid[next+i]*(1-u)+grid[next+j]*u)*v;
        }
      }
    }
    for(let i=0;i<z.length;i++){
      const slope=z[i]-z[(i+n*n-n-1)%(n*n)];
      const v=128+z[i]*2.4+3.1*slope;
      const k=i*4;
      image.data[k]=v;image.data[k+1]=v-1;image.data[k+2]=v-3;image.data[k+3]=255;
    }
    ctx.putImageData(image,0,0);
    return tile;
  }
  const grain=grit();
  function texture(ctx,b,size,opacity){
    ctx.save();
    ctx.globalCompositeOperation='overlay';
    ctx.globalAlpha=opacity;
    ctx.scale(size,size);ctx.fillStyle=ctx.createPattern(grain,'repeat');
    ctx.fillRect(b.l/size,b.t/size,(b.r-b.l)/size,(b.b-b.t)/size);
    ctx.restore();
  }
  const ground=x=>-70+6*sin(x*.016)+2*cos(x*.04)+1.3*sin(x*.132);
  function forest(ctx,b){
    ctx.fillStyle=gradient(ctx.createLinearGradient(0,-350,0,-55),'#173a40','#769675','#efbf70');
    ctx.fillRect(b.l,b.t,b.r-b.l,-45-b.t);
    wash(ctx,-245,-166,205,'#ffe6a9cb');
    for(let i=Math.floor(b.l/80)-4;i<b.r/80+4;i++){
      const rand=noise(Math.imul(i,14877727)^58673),x=i*80+rand()*105;
      for(let k=0;k<3;k++){
        if(k&&rand()<.53)continue;
        const lean=rand()*150-75,w=7+rand()**2*32;
        ctx.fillStyle=['#1d433e57','#18373198','#132d26e0'][k];
        ctx.beginPath();ctx.moveTo(x-w,-54);
        ctx.quadraticCurveTo(x+lean-w*.55,-145,x+lean-w*.45,-420);
        ctx.lineTo(x+lean+w*.65,-420);
        ctx.quadraticCurveTo(x+lean+w*.6,-150,x+w*1.8,-54);
        ctx.fill();
      }
      for(let j=0;j<26;j++){
        const px=x+rand()*132-66,py=ground(px)-rand()*30;
        ctx.save();ctx.translate(px,py);ctx.rotate(2.6*rand()-1.3);
        const h=12+rand()*67;
        ctx.fillStyle=['#172e23','#455126','#26391b','#13291d'][j%4];
        ctx.beginPath();ctx.moveTo(0,10);
        ctx.quadraticCurveTo(-h*.32,-h*.4,0,-h);
        ctx.quadraticCurveTo(h*.3,-h*.28,0,10);ctx.fill();
        ctx.restore();
      }
    }
    if(b.t<-192){
      // Fade the distant crowns into the twilight above the cutaway.
      ctx.fillStyle=gradient(ctx.createLinearGradient(0,-404,0,-192),'#0c2227','#16333b91','#173a4000');
      ctx.fillRect(b.l,b.t,b.r-b.l,-192-b.t);
    }
  }
  // Four weathering horizons mirror the pursuit camera's mineral palette.
  function horizon(ctx,...inks){
    const tint=ctx.createLinearGradient(0,2500,0,3550);
    [0,100,250,320,520,640,830,940].forEach((z,i)=>tint.addColorStop(z/1050,inks[Math.ceil(i/2)]));
    return tint;
  }
  function seams(ctx,b){
    ctx.save();
    ctx.beginPath();ctx.rect(b.l,2500,b.r-b.l,Math.max(0,b.b-2500));ctx.clip();
    ctx.fillStyle=horizon(ctx,'#17262c','#522815','#53413b','#133632','#282035');
    ctx.fillRect(b.l,2500,b.r-b.l,b.b-2500);
    const ore=horizon(ctx,'#ffffff00','#faad53a3','#f2ddaeac','#83d5c3a9','#c7b1e2af');
    for(let i=Math.max(25,Math.floor(b.t/94)-2);i<=Math.min(b.b/94+3,46);i++){
      const p=new Path2D(),y=i*94;
      for(let j=Math.floor(b.l/6)-1;j<b.r/6+2;j++){
        const x=j*6;
        p.lineTo(x,y+67*sin(i+x*.005)+24*cos(x*.013+i*.6)+4*sin(x*.104+y)+2*sin(j*1.4));
      }
      stroke(ctx,p,'#0c0b1647',19);
      stroke(ctx,p,'#f4c8912a',8);
      stroke(ctx,p,ore,1.28);
    }
    ctx.restore();
  }
  function strata(ctx,b){
    ctx.fillStyle=gradient(ctx.createLinearGradient(0,-75,0,2600),
      '#45271d','#78432a','#733621','#5c3227','#45312b','#343039','#243139','#17262c');
    ctx.fillRect(b.l,b.t,b.r-b.l,b.b-b.t);
    if(deep&&b.b>2500)seams(ctx,b);
    // Folded clay beds and seams of silt.
    for(let i=Math.max(-6,Math.floor(b.t/42)-3);i<Math.min(deep?100:75,b.b/42+3);i++){
      const r=noise(i*15473+136),y=i*42;
      const p=new Path2D(),a=2+r()*23;
      for(let x=Math.floor(b.l/8)*8-8;x<=b.r+8;x+=8){
        p.lineTo(x,y+48*sin(x*.002+y*.0027)+14*cos(x*.007-i*.34)+a*sin(x*.014+y)+2*sin(x*.075+y));
      }
      stroke(ctx,p,'#170f1538',a*1.3);
      stroke(ctx,p,i%3?'#cb915b21':'#120e1540',a*.47);
      stroke(ctx,p,'#dca67423',.8);
    }
    if(b.t<-52){
      const edge=new Path2D();
      edge.moveTo(b.l,b.t);edge.lineTo(b.l,ground(b.l));
      for(let x=Math.floor(b.l/3)*3;x<b.r+3;x+=3)edge.lineTo(x,ground(x));
      edge.lineTo(b.r,b.t);edge.closePath();
      ctx.save();ctx.clip(edge);forest(ctx,b);ctx.restore();
    }
  }
  function stone(ctx,x,y,w,rand,cool){
    const tilt=rand()*.7-.35,h=w*(.25+.58*rand());
    const n=5+Math.floor(rand()*4),q=new Path2D();
    ctx.save();ctx.translate(x,y);ctx.rotate(tilt);
    for(let j=0;j<n;j++){
      const angle=tau*j/n,s=.7+rand()*.47;
      q.lineTo(w*s*cos(angle),h*s*sin(angle));
    }
    q.closePath();
    ctx.save();ctx.translate(.1*w,.34*h);ctx.fillStyle='#08081077';ctx.fill(q);ctx.restore();
    const color=cool?['#9b927c','#53535a','#2d2f39','#172128']:['#ce9863','#86543f','#573829','#2a1a19'];
    ctx.fillStyle=gradient(ctx.createLinearGradient(0,-h,0,h),...color);ctx.fill(q);
    ctx.clip(q);
    ctx.fillStyle='#0c0c1844';
    ctx.beginPath();ctx.moveTo(-w,.1*h);ctx.lineTo(.5*w,-.3*h);ctx.lineTo(w,-h);
    ctx.lineTo(w,h);ctx.lineTo(-w,h);ctx.fill();
    stroke(ctx,q,'#f7dba932',Math.min(1,w*.09));
    ctx.restore();
  }
  // Curved woody roots taper to paired filaments. The water beads below
  // the tips inherit their highlights from the same upper-left light.
  function root(ctx,x,y,angle,length,width,rand,depth){
    const p=new Path2D(),bend=(rand()-.5)*length*.65;
    ctx.save();ctx.translate(x,y);ctx.rotate(angle);
    p.moveTo(0,0);p.bezierCurveTo(-bend,length*.34,bend,length*.72,bend,length);
    ctx.save();ctx.translate(width*.4,width*.35);stroke(ctx,p,'#110b0b88',width*1.55);ctx.restore();
    stroke(ctx,p,'#48281c',width*1.1);
    stroke(ctx,p,depth?'#92603a':'#c1925e',width*.76);
    ctx.save();ctx.translate(-width*.23,0);stroke(ctx,p,'#f6c57985',width*.17);ctx.restore();
    if(depth){
      root(ctx,bend,length,angle*-.52+(rand()-.5)*.9,length*.78,width*.67,rand,depth-1);
      root(ctx,bend,length,(rand()<.5?-1:1)*(.49+rand()*.75),length*.58,width*.39,rand,depth-1);
    }else if(rand()<.24){
      const r=.65+rand()*1.9;
      dot(ctx,bend,length,r,'#93c8c798');dot(ctx,bend-.38*r,length-.32*r,r*.34,'#fffedb');
    }
    ctx.restore();
  }
  function druse(ctx,x,y,rand,size){
    const ink=y<2780?'#f3aa50':y<3100?'#ffedce':y<3400?'#75dfce':'#c8a7f1';
    ctx.save();ctx.translate(x,y);ctx.scale(size,size);
    wash(ctx,0,-2,12,ink+'4d');
    for(let k=-2;k<=2;k++){
      const h=k===0?11:3+6*rand(),r=h*(.13+.08*rand());
      ctx.save();ctx.translate(1.57*k,0);ctx.rotate(k*.34+rand()*.27);
      const q=new Path2D();
      q.moveTo(-r,0);q.lineTo(-r,-h*.73);q.lineTo(0,-h);q.lineTo(r,-h*.73);q.lineTo(r,0);q.closePath();
      ctx.fillStyle=gradient(ctx.createLinearGradient(0,0,0,-h),'#291d29',ink,'#ffffeb');
      ctx.fill(q);
      ctx.beginPath();ctx.moveTo(0,-.69*h);ctx.lineTo(r,-.73*h);ctx.lineTo(r,0);ctx.lineTo(0,0);
      ctx.fillStyle='#17162482';ctx.fill();
      stroke(ctx,q,'#fcf5d557',.33);ctx.restore();
    }
    ctx.restore();
  }
  function inclusions(ctx,b){
    const coarse=b.scale<.44;
    const size=200;
    for(let ix=Math.floor(b.l/size)-1;ix<=b.r/size+1;ix++){
      for(let iy=Math.max(-1,Math.floor(b.t/size)-1);iy<=Math.min(deep?21:16,b.b/size+1);iy++){
        const rand=noise((ix*12637)^(iy*98341)^0x6e61);
        const x0=ix*size,y0=iy*size;
        wash(ctx,x0+80,y0+110,120,rand()>.38?'#100a0f57':'#e4ac6726');
        for(let k=0;k<(coarse?6:17);k++){
          const x=x0+rand()*size,y=y0+rand()*size,w=3+rand()**4*26;
          if(y<ground(x)+8)continue;
          stone(ctx,x,y,w,rand,y>1500||rand()<.2);
        }
        if(deep&&y0>=2400){
          const ore=noise((ix*83651)^(iy*24617));
          const x=x0+ore()*size,y=y0+ore()*size;
          if(y>2520)druse(ctx,x,y,ore,1+ore()*1.5);
        }
        if(coarse)continue;
        for(let k=0;k<80;k++){
          const x=x0+rand()*size,y=y0+rand()*size;
          if(y<ground(x))continue;
          const w=rand()**2*2.2+.3;
          dot(ctx,x,y,w,'#0d080a88');
          dot(ctx,x,y-w*.45,w*.68,'#ebb77152');
        }
      }
    }
    // Roots are continuous across the boundaries of stone patches.
    if(b.t<1130)for(let i=Math.floor(b.l/290)-4;i<=b.r/290+4;i++){
      const rand=noise(Math.imul(i,1728637)^12213);
      const x=i*290+rand()*156;
      root(ctx,x,ground(x),(rand()-.5),140+rand()*132,9+rand()*14,rand,5);
      root(ctx,x+24,ground(x+24),(rand()-.5)*2,72+rand()*80,5+rand()*7,rand,4);
    }
    if(b.t<-34)for(let i=Math.floor(b.l/13)-5;i<=b.r/13+5;i++){
      const rand=noise(Math.imul(i,78531871)^51673),x=i*13,y=ground(x)+rand()*11;
      ctx.save();ctx.translate(x,y);ctx.rotate((rand()-.5)*.88);
      const n=13+rand()*25,path=new Path2D();
      path.moveTo(-n,0);path.quadraticCurveTo(0,-n*.8,n,0);path.quadraticCurveTo(-n*.35,n*.4,-n,0);
      ctx.fillStyle=gradient(ctx.createLinearGradient(0,-n*.35,0,n*.17),
        rand()>.6?'#8b9639':'#b37136','#3b2819');
      ctx.fill(path);
      const rib=new Path2D();
      rib.moveTo(-n-8,1);rib.lineTo(n,-1);
      for(let j=-1;j<=2;j++){
        rib.moveTo(j*n*.22,0);rib.lineTo(j*n*.22+n*.21,-n*.26);
      }
      stroke(ctx,rib,'#e3b55e7a',.94);ctx.restore();
    }
  }
  function extent(room){
    const box={l:room.x-room.rx-48,r:room.x+room.rx+48,t:room.y-room.ry-55,b:room.y+room.ry+48};
    for(const p of room.points){
      box.l=Math.min(box.l,p.x-56);box.r=Math.max(box.r,p.x+56);
      box.t=Math.min(box.t,p.y-56);box.b=Math.max(box.b,p.y+56);
    }
    return box;
  }
  // The ribbon and ellipse wind in the same direction. Nonzero fill keeps
  // complex intersections hollow instead of drawing walls across a fork.
  function carve(room,offset,limit){
    const {id,x,y,rx,ry,length,points}=room;
    const path=new Path2D();
    if(length){
      const end=deepPoint(room,limit),sides=[[],[]];
      function edge(a,b,d,angle){
        for(let j=0;j<2;j++){
          const r=23+offset+2.1*sin(.08*d+id+j)+1.7*sin(.172*d+j*1.8)+2.4*cos(d*.04+id*4+j);
          const w=j?-r:r;
          sides[j].push([a+w*sin(angle),b-w*cos(angle)]);
        }
      }
      for(let i=0;i<points.length&&points[i].d<limit;i++){
        const p=points[i],next=points[i+1],prev=points[Math.max(0,i-1)];
        edge(p.x,p.y,p.d,Math.atan2(next.y-prev.y,next.x-prev.x));
      }
      edge(end.x,end.y,limit,end.angle);
      for(const p of sides[0])path.lineTo(...p);
      for(const p of sides[1].reverse())path.lineTo(...p);
      path.closePath();
      path.moveTo(end.x+22+offset,end.y);path.arc(end.x,end.y,22+offset,0,tau);
    }else{
      path.moveTo(-28-offset,-66);path.lineTo(27+offset,-66);
      path.lineTo(20+offset,0);path.lineTo(-24-offset,0);path.closePath();
    }
    if(room.open&&room.join==null){
      const n=Math.ceil(rx*.76);
      for(let i=0;i<n;i++){
        const a=i*tau/n,s=1+.049*sin(3*a+id)+.047*sin(5*a-id)+.028*cos(9*a+id)+.018*cos(17*a-id)+.012*sin(39*a);
        const px=x+(rx*s+offset)*cos(a),py=y+(ry*s+offset)*sin(a);
        if(i)path.lineTo(px,py);else path.moveTo(px,py);
      }
      path.closePath();
    }
    return path;
  }
  const palette={gate:'#ffde91ab',junction:'#cd875561',store:'#b4b95566',garden:'#fccc747a',nursery:'#ffb07a75',waste:'#dc623a66'};
  function alcove(ctx,room,b){
    const {x,y,rx,ry,id,type}=room;
    if(x-rx-8>b.r||x+rx+8<b.l||y+ry+8<b.t||y-ry-8>b.b)return;
    ctx.save();ctx.translate(x,y);ctx.scale(rx,ry);
    wash(ctx,-.09,-.06,1.22,palette[type]);
    wash(ctx,.19,.58,.83,'#f6ae572a');
    ctx.restore();
    if(type==='gate'){
      ctx.save();ctx.translate(x,y);
      wash(ctx,0,-54,105,'#ffe3a5c4');
      const shaft=new Path2D();
      shaft.moveTo(-25,-70);shaft.lineTo(28,-70);shaft.lineTo(62,50);shaft.lineTo(-42,50);
      ctx.fillStyle=gradient(ctx.createLinearGradient(0,-70,0,45),'#fffbc48a','#ffe2ab00');
      ctx.fill(shaft);ctx.restore();
    }
    if(type==='junction'||b.scale<.45||deep&&y>2500)return;
    const rand=noise(id*7687+788);
    for(let j=0;j<8;j++){
      const a=-.68-rand()*1.74;
      root(ctx,rx*cos(a),ry*sin(a),rand()-.5,3+rand()*8,1+rand()*2,rand,2);
    }
  }
  // Angular gravel breaks the lip into shelves. When two passages merge,
  // leave the shared center clear by drawing the bank before the floor.
  function lip(ctx,room,b){
    const limit=room.open?room.length:room.progress*room.length;
    function shelf(x,y,a,j){
      if(x<b.l-60||x>b.r+60||y<b.t-60||y>b.b+60)return;
      const rand=noise((room.id*36549671)^(j*998913));
      const span=1+rand()**2*7;
      ctx.save();ctx.translate(x,y);ctx.rotate(a);
      stone(ctx,0,rand()*5-1,span,rand,y>1650);
      if(rand()<.47)stone(ctx,-span,rand()*6,1+span*.5,rand,y>1650);
      if(deep&&y>2500){
        if(rand()<.087){
          ctx.rotate(Math.PI);druse(ctx,0,0,rand,.43+.48*rand());
        }
      }else if(rand()<.065)root(ctx,rand()*5,-25,rand()-.6,8+rand()*12,2+rand()*4,rand,2);
      ctx.restore();
    }
    if(room.length)for(let d=8,j=0;d<limit;d+=5,j++){
      const p=deepPoint(room,d);
      const r=(j%2?-1:1)*(25+3*sin(d*.163));
      shelf(p.x+r*sin(p.angle),p.y-r*cos(p.angle),p.angle+(j%2?Math.PI:0),j);
    }
    if(!room.open||room.join!=null)return;
    for(let j=0;j<room.rx*.83;j++){
      const a=j*tau/(room.rx*.83);
      const s=1+.049*sin(3*a+room.id)+.047*sin(5*a-room.id)+.028*cos(9*a+room.id);
      shelf(room.x+(room.rx*s+3)*cos(a),room.y+(room.ry*s+3)*sin(a),a+Math.PI/2,j+250);
    }
  }
  // Filtered forest stands leave a gap before the crosscut ID.
  const boxes=[];
  for(const r of rooms)boxes[r.id]=extent(r);
  function galleries(ctx,b,active){
    const floor=new Path2D(),rough=new Path2D(),inside=[];
    for(const room of active){
      const limit=room.open?room.length:room.progress*room.length;
      floor.addPath(carve(room,0,limit));
      rough.addPath(carve(room,-6,limit));
      if(room.open&&room.join==null)inside.push(room);
    }
    const depth=(...colors)=>gradient(ctx.createLinearGradient(0,45,0,2350),...colors);
    // One continuous raised lip and undercut shadow across the whole network.
    stroke(ctx,floor,'#0e0b1229',33);
    stroke(ctx,floor,'#120b0e77',24);
    stroke(ctx,floor,depth('#7e482e','#884126','#4f3934','#31373b'),16);
    stroke(ctx,floor,depth('#c48953','#bb643f','#926350','#61717a'),8);
    stroke(ctx,floor,depth('#f4b568','#de844b','#ae7251','#7b888b'),2);
    if(deep&&b.b>2500){
      stroke(ctx,floor,horizon(ctx,'#ffffff00','#ce8749','#ffe2a8','#81cab8','#c49ddd'),4);
    }
    if(b.scale>.54)for(const room of active)lip(ctx,room,b);
    ctx.fillStyle=depth('#2c1415','#351b18','#251b20','#0e151d');
    ctx.fill(floor);
    ctx.save();ctx.clip(floor);
    const bands=b.scale>.5?[[11,'#9f5e3333'],[8,'#d5935636'],[5,'#eaab642e'],[2,'#eaab6426']]:[[7,'#d68f5466']];
    for(const [w,color] of bands){
      stroke(ctx,rough,color,w);
    }
    ctx.fillStyle=depth('#9e603a','#934b2d','#684339','#3f515c');
    ctx.fill(rough);
    if(deep&&b.b>2500){
      ctx.fillStyle=horizon(ctx,'#ffffff00','#a05b37bb','#a98262aa','#3c8e86aa','#846aa5ab');
      ctx.fill(rough);
    }
    for(const room of inside)alcove(ctx,room,b);
    for(const room of active){
      if(!room.length)continue;

      const limit=room.open?room.length:room.progress*room.length;
      if(b.scale>.45)for(let d=0;d<limit;d+=60){
        const p=deepPoint(room,d);
        if(p.x+55<b.l||p.x-55>b.r||p.y+55<b.t||p.y-55>b.b)continue;
        const rand=noise((room.id*237791)^(d*47991));
        wash(ctx,p.x,p.y+6,38,'#ffe19327');
        // Hair roots reach through a broken bank. Keep their ends
        // above the bidirectional lanes and off the chamber contents.
        const parent=rooms[room.parent];
        if(d>parent.rx&&d<room.length-room.rx&&rand()<(deep&&p.y>2500 ? .06 : .74)){
          const side=rand()<.5?1:-1;
          const x=p.x+sin(p.angle)*side*22,y=p.y-cos(p.angle)*side*22;
          root(ctx,x,y,p.angle+(side===1?0:Math.PI)+rand()*.6-.3,
            4+rand()*3,.9+rand()*1.5,rand,2);
        }
        for(let i=0;i<9;i++){
          const n=(rand()<.5?-1:1)*(14+rand()*8),s=rand()*45;
          const x=p.x+cos(p.angle)*s-sin(p.angle)*n,y=p.y+sin(p.angle)*s+cos(p.angle)*n;
          const w=rand()*1.9+.2;
          dot(ctx,x,y,w,'#140d1277');dot(ctx,x,y-w*.5,w*.7,'#ffda9466');
        }
      }
      if(!room.open){
        const rand=noise(room.id*732013);
        const p=deepPoint(room,limit);
        wash(ctx,p.x,p.y,35,'#f39f45b5');
        for(let i=0;i<14;i++)stone(ctx,p.x+rand()*23-12,p.y+rand()*22-11,1+rand()*4,rand,false);
      }
    }
    ctx.restore();
  }
  const earth=surface(1,1),bake=surface(1,1);
  let cache=null,stages=null;
  function prepare(left,top,w,h,scale){
    const sx=w*1.44,sy=h*1.44;
    const resolution=Math.min(scale*1.04,Math.sqrt(2700000/(sx*sy)));
    const width=Math.ceil(sx*resolution),height=Math.ceil(sy*resolution);
    const l=Math.floor((left-w*.22)*resolution)/resolution,t=Math.floor((top-h*.22)*resolution)/resolution;
    const b={l,t,r:l+width/resolution,b:t+height/resolution,scale:resolution,zoom:scale};
    earth.width=bake.width=width;earth.height=bake.height=height;
    const base=earth.getContext('2d');
    base.setTransform(resolution,0,0,resolution,-l*resolution,-t*resolution);
    base.lineCap=base.lineJoin='round';
    strata(base,b);inclusions(base,b);
    texture(base,b,1.42,.47);
    cache=b;stages=null;
  }
  return function draw(ctx,{left,top,right,bottom,scale,targetScale=scale}){
    const w=right-left,h=bottom-top;
    if(w<=0||h<=0)return;
    const easing=Math.abs(Math.log(targetScale/scale))>.075;
    const outside=!cache||left<cache.l||right>cache.r||top<cache.t||bottom>cache.b;
    // Camera transitions may traverse six levels in less than a second.
    // Reuse the wide plate until close to the target instead of producing
    // many intermediate zooms that would each last just a couple of frames.
    if(cache&&outside&&easing){
      const factor=Math.max(1,scale/targetScale);
      const sw=Math.max(deep?6240:4100,w*factor),sh=Math.max(deep?4120:2850,h*factor);
      const center=deep?1800:1200;
      const l=Math.min(left,-sw/2),t=Math.min(top,center-sh/2);
      prepare(l,t,Math.max(right,sw/2)-l,Math.max(bottom,center+sh/2)-t,Math.min(scale,targetScale,.3));
    }else if(outside||(!easing&&(scale>cache.zoom*1.45||scale<cache.zoom*.7))){
      prepare(left,top,w,h,scale);
    }
    const b=cache,c=bake.getContext('2d');
    const intersects=(a,v)=>a.l<=v.r&&a.r>=v.l&&a.t<=v.b&&a.b>=v.t;
    const active=rooms.filter(r=>(r.open||r.progress>0)&&intersects(boxes[r.id],b));
    function repaint(region){
      const s=b.scale;
      const x=Math.floor((region.l-b.l)*s),y=Math.floor((region.t-b.t)*s);
      const w=Math.ceil((region.r-region.l)*s)+1,h=Math.ceil((region.b-region.t)*s)+1;
      c.save();c.setTransform(1,0,0,1,0,0);
      c.beginPath();c.rect(x,y,w,h);c.clip();c.drawImage(earth,0,0);
      c.setTransform(s,0,0,s,-b.l*s,-b.t*s);
      c.lineJoin=c.lineCap='round';
      galleries(c,b,active.filter(r=>intersects(boxes[r.id],region)));
      texture(c,b,Math.max(.19,1/s),s<.5?.28:.5);
      c.restore();
    }
    // A spoil trip usually changes only the last few pixels of one gallery.
    // Repaint its face from undisturbed soil without rebuilding the tree.
    if(!stages){
      repaint(b);
      stages=[];
      for(const r of rooms)stages[r.id]=r.open?Infinity:r.progress*r.length;
    }else for(const room of active){
      const last=stages[room.id],next=room.open?Infinity:room.progress*room.length;
      if(last===next||Math.abs(last-next)*b.scale<.4)continue;
      stages[room.id]=next;
      let area=boxes[room.id];
      if(next!==Infinity&&next>=last){
        const p=deepPoint(room,last),r=54+next-last;
        area={l:p.x-r,t:p.y-r,r:p.x+r,b:p.y+r};
      }
      if(intersects(area,b))repaint(area);
    }
    ctx.drawImage(bake,b.l,b.t,b.r-b.l,b.b-b.t);
  };
}
