// The two lenses use the same developing leaf at each harvest rank.
// A new flush can be visible before its stock has been reported.
const deepYoungLeaves=[
  ['#501b19','#de5923','#ffbf66','#982d15'], // copper
  ['#3e4e0b','#a1cc24','#effd77','#708918'], // lime
  ['#681f40','#ed5271','#ffb799','#aa2e52']  // rose
];
function deepFlushGrowth(r,rank,time){
  if(!r.flush)return null;
  const age=time-r.flush.grewAt;
  if(!(age>=0&&age<120))return null;
  const seed=rank*17+r.id*13+r.flush.number*7;
  function smooth(t){
    t=Math.min(1,Math.max(0,t));
    return t*t*(3-2*t);
  }
  const open=smooth((age-seed%7)/24);
  const young=1-smooth((age-20)/100);
  const palette=deepYoungLeaves[(seed%5===0?1:(seed%2)*2)];
  return {length:.42+.58*open,width:.19+.81*open,fold:1-open,young,palette};
}

// Cutaway and pursuit cameras grow the same species on the same bank.
// A stand can be a junction. Choose a gap between its incoming and
// outgoing branches so the trunk never blocks the new through trail.
function deepStand(sites,r){
  const start=Math.atan2(r.y,r.x);
  let yaw=start,clearance=0;
  for(let i=0;i<24;i++){
    const a=start+i*Math.PI/12,x=r.x+56*Math.cos(a),z=r.y+56*Math.sin(a);
    let d=56**2;
    for(const s of sites)for(const p of s.points)d=Math.min(d,(p.x-x)**2+(p.y-z)**2);
    if(d>clearance){clearance=d;yaw=a}
    if(d>51**2)break;
  }
  // Half-width, foliage, blossom or fruit.
  const profile={
    Guava:[.29,'#79b435','#fff5cc'],Cassia:[.195,'#90bf3a','#ffc31e'],
    Cecropia:[.26,'#49a67f','#dcb77c'],Mango:[.158,'#437a28','#ff7e27'],
    Fig:[.35,'#91ad3d','#a54270'],Avocado:[.275,'#358946','#6d9c22'],
    Hibiscus:[.31,'#629d36','#f32745'],Kapok:[.185,'#338b65','#fff3d5']
  }[r.name];
  return {yaw,profile};
}

// These picked-up leaves are the finite clearing jobs, separate from
// the decorative litter in the undergrowth. Keep signed offsets identical
// in both lenses, even as the real workers turn around at the site.
function deepRoadLitter(piper){
  return piper.highway.sections.flatMap((s,j)=>s.pieces.map((piece,i)=>{
    const p=deepPoint(piper,piece.d),n=j*8+i;
    const x=p.x-Math.sin(p.angle)*piece.side,z=p.y+Math.cos(p.angle)*piece.side;
    const angle=p.angle+Math.sign(piece.side)*(.23+.37*Math.cos(n*9.1));
    return {piece,x,z,angle,n,length:16+3.2*Math.sin(3.92*n)};
  }));
}
function deepRoadWear(section){
  if(section.openedAt!=null)return 1;
  const cleared=section.pieces.filter(p=>p.pickupAt!=null).length;
  return .52*cleared/section.pieces.length;
}

// The grove shares a plane with the gate. Trails are the actual routing
// polylines. Ground and understory are baked once, then only each plant's
// harvestable canopy changes as workers cut it down.
function deepGrove(rooms){
  const sites=rooms.filter(r=>r.type==='patch');
  if(!sites.length)return ()=>{};
  const wide=sites.length>3;
  const span=rooms.length>200?3180:wide?2080:1200,depth=wide?2020:1100;
  const {sin,cos,PI}=Math,tau=PI*2;
  let state=49893;
  const rand=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296);
  function sheet(w,h){
    const canvas=document.createElement('canvas');
    canvas.width=w;canvas.height=h;
    return canvas.getContext('2d');
  }
  function color(g,...stops){
    stops.forEach((s,i)=>g.addColorStop(i/(stops.length-1),s));
    return g;
  }
  function glow(c,x,y,r,tint){
    c.fillStyle=color(c.createRadialGradient(x,y,0,x,y,r),tint,'transparent');
    c.fillRect(x-r,y-r,2*r,2*r);
  }
  function dot(c,x,y,r,tint){
    c.beginPath();c.arc(x,y,r,0,tau);c.fillStyle=tint;c.fill();
  }
  function ink(c,tint,w){
    c.lineWidth=w;c.strokeStyle=tint;c.stroke();
  }
  const tones=[
    ['#141f18','#39543a','#657332','#293a19'],
    ['#112520','#386047','#6e9151','#183e2b'],
    ['#311d13','#925133','#ca8d38','#51311b'],
    ['#0e3a1e','#82af36','#dced67','#386716'],
    ['#12322f','#48964a','#bcec84','#18623c'],
    ['#4a2518','#bd5921','#fdbe54','#812916']
  ];
  // Rolled edges, an off-centre fold and a shadow under the blade.
  function leaf(c,x,y,a,l,w,p,detail=false,growth=null){
    c.save();c.translate(x,y);c.rotate(a);c.scale(l,w);
    const [dark,mid,lit,under]=growth?tones[p].map((tone,i)=>{
      const mature=parseInt(tone.slice(1),16),fresh=parseInt(growth.palette[i].slice(1),16);
      const rgb=[16,8,0].map(k=>Math.round((mature>>k&255)*(1-growth.young)+(fresh>>k&255)*growth.young));
      return 'rgb('+rgb+')';
    }):tones[p];
    c.beginPath();c.moveTo(0,0);
    c.bezierCurveTo(-.05,-.83,.35,-1.57,1,-.13);
    c.bezierCurveTo(.65,-.24,.28,1.72,0,0);
    c.save();c.translate(-.03,.17);c.fillStyle='#0e0d11a1';c.fill();c.restore();
    c.fillStyle=color(c.createLinearGradient(0,-1,.08,1),dark,mid,lit,under,mid,dark);
    c.fill();c.clip();
    c.scale(1/l,1/w);
    if(detail){
      c.beginPath();
      for(let i=1;i<16;i++){
        const u=l*(i*.049+.03);
        for(const side of [-1,1]){
          c.moveTo(u,-w*.13*u/l);
          c.quadraticCurveTo(u+.23*l,side*w*.36,u+l*.19,side*w);
        }
      }
      ink(c,'#f5ffbe4d',l*.005);
      for(let i=0;i<46;i++)dot(c,l*rand(),w*(rand()*2-1),rand()*.6,'#19291555');
      if(rand()<.38){
        const dx=(.26+.36*rand())*l,dy=(rand()-.5)*.8*w,r=(.05+.08*rand())*w;
        dot(c,dx,dy+.6*r,r,'#15271a99');dot(c,dx,dy,r,'#c7edce7a');
        dot(c,dx,dy,r*.78,'#143c236e');dot(c,dx-r*.24,dy-r*.5,.32*r,'#fffddd');
      }
    }
    c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(l*.52,-w*.06,l,-.13*w);
    ink(c,'#f6f49d8c',l*.015);c.restore();
  }
  function rosette(c,x,y,r){
    glow(c,x,y+r*.22,r*1.15,'#070e0dd9');
    const phase=rand()*tau;
    for(let i=0;i<8;i++){
      const l=(1-i*.072)*r;
      leaf(c,x,y,phase+i*2.4,l,l*(.14+rand()*.15),i<4?0:1);
    }
  }
  // A repeatable forest floor underneath the larger landscape. Wrap the
  // silhouette of every object that straddles the edge of the tile.
  function litter(){
    const n=640,c=sheet(n,n);
    c.fillStyle='#253023';c.fillRect(0,0,n,n);
    for(let i=0;i<1500;i++){
      const x=rand()*n,y=rand()*n,r=i<80?68+rand()*64:i<1330?4+rand()**3*35:12+rand()*33;
      const seed=state;
      for(const dx of [0,x<n/2?n:-n])for(const dy of [0,y<n/2?n:-n]){
        if(x+dx<-r*1.4||x+dx>n+r*1.4||y+dy<-r*1.4||y+dy>n+r*1.4)continue;
        state=seed;
        if(i<80)glow(c,x+dx,y+dy,r,i%2?'#915023a8':'#091c1efe');
        else if(i<1330)leaf(c,x+dx,y+dy,rand()*tau,r,r*.33,i%3);
        else rosette(c,x+dx,y+dy,r);
      }
    }
    return c.canvas;
  }
  // Swept fine gravel and ochre along each side of the passage.
  function trail(c,r){
    const path=new Path2D();
    for(const p of r.points)path.lineTo(p.x,p.y);
    for(const [w,col] of [[95,'#23170c55'],[82,'#503422a3'],[70,'#704028cc'],[57,'#955735'],[47,'#ad7142'],[28,'#f0bd692c']]){
      c.lineWidth=w;c.strokeStyle=col;c.stroke(path);
    }
    for(let i=1;i<r.points.length;i++){
      const p=r.points[i],q=r.points[i-1],a=Math.atan2(p.y-q.y,p.x-q.x);
      for(let j=0;j<18;j++){
        const d=(rand()-.5)*13,s=(rand()<.5?-1:1)*(16+rand()*31);
        const x=p.x+d*cos(a)-s*sin(a),y=p.y+d*sin(a)+s*cos(a);
        const size=rand()**2*Math.abs(s)*.11;
        dot(c,x,y+size*.48,size,'#28171794');
        dot(c,x,y,size,j%2?'#855131':'#60452c');
        dot(c,x,y-size*.55,size*.43,'#f1bc7e98');
        if(Math.abs(s)>34&&j===0)leaf(c,x,y,a+rand()*3,10+rand()*18,5,i%3);
      }
      if(i%5===0){
        const x=p.x-57*sin(a),y=p.y+57*cos(a);
        rosette(c,x,y,18+rand()*23);
      }
    }
  }
  function bough(c,x,y,a,l,w){
    c.save();c.translate(x,y);c.rotate(a);
    function rib(s){
      c.beginPath();
      c.moveTo(-1,w*s);
      c.bezierCurveTo(l*.32,w*(s-.7),l*.64,w*(s*.42+1.15),l,w*(s*.05+.31));
    }
    rib(.27);ink(c,'#080c0db5',w*1.92);
    for(let j=0;j<25;j++){
      const s=1-j/12;
      rib(s);ink(c,['#251712','#372218','#573221','#855738','#542f20','#352114'][Math.floor(j*.23)],w*.27);
      for(let i=0;i<3;i++){
        rib(s+rand()*.09);
        ink(c,rand()<.5?'#190e0c47':'#e1af7529',w*rand()*.09);
      }
    }
    if(w>14)for(const side of [-1,1])bough(c,l*.68,.74*w,side*.51,l*.58,w*.36);
    for(let j=0;j<7;j++)rosette(c,l*rand(),w*(rand()-.5),rand()*w*1.2);
    c.restore();
  }
  function landscape(c){
    const pattern=c.createPattern(litter(),'repeat');
    c.fillStyle=pattern;c.fillRect(-span,-depth,2*span,depth);
    bough(c,-560,-1110,1.16,418,62);
    bough(c,1200,-425,3.3,333,52);
    bough(c,-1030,20,-.33,490,47);
    bough(c,340,20,-1.02,284,48);
    if(wide){
      bough(c,-span,-1050,.41,658,68);
      bough(c,span,-1430,2.96,827,79);
      bough(c,-1000,-depth,1.27,594,61);
      bough(c,920,-depth,1.64,455,45);
    }
    for(const r of sites)trail(c,r);
    for(const r of sites){
      glow(c,r.x,r.y,130,'#fce19bc9');
      glow(c,r.x,r.y,83,'#9a532b');
    }
    // Dappled shafts fall diagonally through breaks in the canopy.
    for(let i=0;i<(wide?294:95);i++){
      const x=rand()*2*span-span,y=-rand()*depth;
      c.save();c.translate(x,y);c.rotate(.61);c.scale(1,.48);
      glow(c,0,0,140+rand()*145,i%3?'#07141575':'#f3d38566');
      if(i%3===0)for(let j=0;j<30;j++){
        glow(c,rand()*260-130,rand()*170-85,7+rand()*34,'#ffeaad4a');
      }
      c.restore();
    }
    // Bake two scales of grit. Keep the fine tile for close cameras too.
    c.save();c.globalCompositeOperation='overlay';
    c.fillStyle=grain;
    c.fillRect(-span,-depth,2*span,depth);
    c.scale(4,4);c.globalAlpha=.54;c.fillRect(-span/4,-depth/4,span/2,depth/4);
    c.restore();
    // Return to the cutaway at the entrance and darken distant undergrowth.
    c.fillStyle=color(c.createLinearGradient(0,50-depth,0,260-depth),'#0d201cee','#10221c00');
    c.fillRect(-span,-depth,2*span,270);
    c.save();c.globalCompositeOperation='destination-in';
    c.fillStyle=color(c.createLinearGradient(0,-58,0,0),'#000','transparent');
    c.fillRect(-span,-depth,2*span,depth);
    c.fillStyle=color(c.createLinearGradient(0,-depth,0,135-depth),'transparent','#000');
    c.fillRect(-span,-depth,2*span,depth);
    for(const s of [-1,1]){
      c.fillStyle=color(c.createLinearGradient(s*span,0,s*(span-160),0),'transparent','#000');
      c.fillRect(-span,-depth,2*span,depth);
    }
    c.restore();
    return pattern;
  }
  // Stems and flowers survive when the last leaf goes. Each specimen has
  // the same branches at every stock level, including after a camera jump.
  function crown(c,r,index,count,time){
    state=764395+index*233;
    c.save();c.translate(r.x,r.y);
    const {yaw,profile}=wide?deepStand(sites,r):{yaw:Math.atan2(r.y,r.x)};
    c.rotate(yaw);
    glow(c,53,4,103,'#111a11de');
    for(let i=0;i<24;i++){
      const a=(i*2.4)%tau+(rand()-.5)*.33;
      const x=49+(4+rand()*28)*cos(a),y=(7+rand()*31)*sin(a);
      const l=37+rand()*39,w=l*(profile?.[0]??[.39,.21,.29][index]);
      const dx=cos(a),dy=sin(a);
      c.beginPath();c.moveTo(50,0);
      c.quadraticCurveTo(40,y,x+dx*9,y+dy*9);
      ink(c,'#301d0c',3.4);ink(c,'#8b7033',1.25);
      if(i<count){
        const seed=state;
        const tint=profile?(i%4===0?3:['Mango','Avocado','Cecropia','Kapok'].includes(r.name)?4:1):index===2&&i%3===0?5:index===1?4:i%4===0?1:3;
        const growth=deepFlushGrowth(r,i,time),angle=a+rand()*.78-.39;
        if(growth){
          leaf(c,x,y,angle+.24*growth.fold*Math.sin(i*2.4),l*growth.length,w*growth.width,tint,true,growth);
        }else leaf(c,x,y,angle,l,w,tint,true);
        state=seed;
      }else dot(c,x+dx*9,y+dy*9,1.37,'#ffdd85');
    }
    for(let j=0;j<3;j++){
      c.save();c.translate(39+j*6,23-j*23);c.rotate(1.45-j*1.68);
      if(profile){
        const tone=profile[2];
        if(['Guava','Cassia','Hibiscus','Kapok'].includes(r.name)){
          for(let n=0;n<5;n++){
            c.rotate(tau/5);
            c.fillStyle=color(c.createLinearGradient(0,0,17,0),'#9a2d13',tone,tone,'#fff6c8');
            c.beginPath();c.ellipse(9,0,10,7,.14,0,tau);c.fill();
          }
          for(let n=0;n<21;n++){
            const x=cos(n*2.4)*Math.sqrt(n),y=sin(n*2.4)*Math.sqrt(n);
            dot(c,x,y,1.3,'#ffcd2e');
          }
        }else if(r.name==='Cecropia'){
          for(let n=-2;n<=2;n++){
            c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(23,n,28,8*n);
            ink(c,'#502f1a',5);ink(c,tone,3);
          }
        }else{
          c.scale(r.name==='Fig'?1:1.56,1);
          c.fillStyle=color(c.createRadialGradient(8,-4,1,11,0,14),'#fff5b0',tone,'#461c10');
          c.beginPath();c.ellipse(11,0,13,10,.17,0,tau);c.fill();
        }
      }else if(index===0){
        for(let k=0;k<20;k++){
          const x=k*2,y=6*sin(k*.12),w=2+2*sin(k*.14);
          dot(c,x,y,w,'#9b8024');dot(c,x,y-1,w*.72,'#f3d476');
          dot(c,x,y-2,w*.31,'#fffaba');
        }
      }else if(index===1){
        // The long cream stamens of Inga.
        for(let k=0;k<68;k++){
          const a=rand()*2.9-1.45,l=14+rand()*15,x=cos(a)*l,y=sin(a)*l;
          c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(14,y*.36,x,y);
          ink(c,'#fff8dba5',.61);dot(c,x,y,.85,'#ffd290');
        }
        glow(c,4,0,15,'#ffd761');
      }else{
        for(let k=-4;k<=4;k++){
          c.beginPath();c.moveTo(0,0);
          c.bezierCurveTo(4,4*k,31,5*k,40,0);
          ink(c,'#5d2417',6);
          ink(c,k<1?'#f99b21':'#be401b',4.5);ink(c,'#ffd37c',.84);
        }
      }
      c.restore();
    }
    c.restore();
  }
  const grit=sheet(384,384),image=grit.createImageData(384,384);
  for(let i=0;i<image.data.length;i+=4){
    const v=128+(rand()-.5)*101;
    image.data[i]=image.data[i+1]=image.data[i+2]=v;image.data[i+3]=255;
  }
  grit.putImageData(image,0,0);
  const grain=grit.createPattern(grit.canvas,'repeat');
  // Limit the new atlas to 4096 pixels on the longest side.
  const floor=wide?sheet(4096,1990):sheet(3600,1650);
  floor.setTransform(floor.canvas.width/(span*2),0,0,floor.canvas.height/depth,
    floor.canvas.width/2,floor.canvas.height);
  floor.lineJoin=floor.lineCap='round';
  const far=landscape(floor);
  // Continue the distant understory into the same soft soil transition
  // when the camera can see beyond the baked terrain's lateral extent.
  const seam=sheet(640,58);
  seam.translate(0,58);seam.fillStyle=far;seam.fillRect(0,-58,640,58);
  seam.fillStyle='#0a1d18ae';seam.fillRect(0,-58,640,58);
  seam.globalCompositeOperation='destination-in';
  seam.fillStyle=color(seam.createLinearGradient(0,-58,0,0),'#000','transparent');
  seam.fillRect(0,-58,640,58);
  const spur=rooms.find(r=>r.spur);
  let side;
  function eastTrail(c){
    if(!side){
      const left=Math.min(...spur.points.map(p=>p.x))-80;
      const top=Math.min(...spur.points.map(p=>p.y))-80;
      const right=Math.max(...spur.points.map(p=>p.x))+80;
      const s=sheet(Math.ceil(right-left),Math.ceil(-top));
      s.translate(-left,-top);s.lineJoin=s.lineCap='round';
      trail(s,spur);
      s.globalCompositeOperation='destination-in';
      s.fillStyle=color(s.createLinearGradient(0,-48,0,0),'#000','transparent');
      s.fillRect(left,top,right-left,-top);
      side={left,top,canvas:s.canvas};
    }
    c.drawImage(side.canvas,side.left,side.top);
  }
  const piper=sites.find(r=>r.highway);
  const debris=piper?deepRoadLitter(piper):[];
  function highway(c){
    // Lay the twin berms along the same arc table as the workers.
    c.save();c.lineCap='round';c.lineJoin='round';
    for(const s of piper.highway.sections){
      const work=deepRoadWear(s);
      if(!work)continue;
      c.globalAlpha=work;
      const opened=s.openedAt!=null;
      const lo=piper.highway.sections[0].start;
      const hi=opened?piper.highway.sections[piper.highway.opened-1].end:s.end;
      const width=d=>18+7*(opened?Math.max(0,Math.min(1,(d-lo)/40,(hi-d)/40)):0);
      const points=[];
      for(let d=s.start;d<s.end;d+=4)points.push({...deepPoint(piper,d),d});
      points.push({...deepPoint(piper,s.end),d:s.end});
      function track(offset,weight,color){
        c.beginPath();
        for(const p of points){
          const h=width(p.d)*offset;
          c.lineTo(p.x-sin(p.angle)*h,p.y+cos(p.angle)*h);
        }
        ink(c,color,weight);
      }
      function swath(extra,tint){
        c.beginPath();
        for(const side of [-1,1])for(let i=0;i<points.length;i++){
          const p=points[side<0?i:points.length-1-i],h=side*(width(p.d)+extra);
          c.lineTo(p.x-sin(p.angle)*h,p.y+cos(p.angle)*h);
        }
        c.closePath();c.fillStyle=tint;c.fill();
      }
      swath(3,'#55301fe0');
      swath(0,'#b37039e6');
      swath(-2.5,'#c88a50');
      for(const side of [-1,1]){
        track(side,1.6,'#efbc72ad');
        track(side*.42,8,'#f8c67d61');
        track(side*.48,1.3,'#f8d49d50');
        for(let i=0;i<42;i++){
          const p=points[i*13%points.length];
          const v=sin(i*13.34+s.start),q=cos(i*7.65+side);
          const across=side*(width(p.d)+2+3*v);
          dot(c,p.x-sin(p.angle)*across+q,p.y+cos(p.angle)*across+v,
            1.24+.85*q,i%3?'#694223ab':'#f3cf918a');
        }
      }
    }
    c.globalAlpha=1;
    for(const {piece,x,z,angle,length} of debris){
      if(piece.pickupAt!=null)continue;
      c.save();c.translate(x,z);c.rotate(angle);
      glow(c,0,1,11,'#22170bdb');
      leaf(c,-length*.5,0,0,length,length*.31,5);
      c.beginPath();c.moveTo(-length*.58,0);
      c.quadraticCurveTo(0,length*.04,length*.45,-length*.045);
      ink(c,'#ffdf86',.68);
      c.restore();
    }
    c.restore();
  }
  const foliage=new Map();
  return (c,{left,right,top,bottom,scale,time=0})=>{
    if(top>=0)return;
    c.save();
    if(left<160-span||right>span-160||top<135-depth){
      const h=Math.max(0,Math.min(-58,bottom)-top);
      c.fillStyle=far;c.fillRect(left,top,right-left,h);
      c.fillStyle='#0a1d18ae';c.fillRect(left,top,right-left,h);
      if(bottom>-58){
        c.save();
        for(let x=Math.floor(left/640)*640;x<right;x+=640){
          if(x>=160-span&&x+640<=span-160)continue;
          if(x+640<=-span||x>=span){
            c.globalAlpha=1;c.drawImage(seam.canvas,x,-58);continue;
          }
          for(let u=0;u<640;u+=10){
            const alpha=(Math.abs(x+u+5)-(span-160))/160;
            if(alpha<=0)continue;
            c.globalAlpha=Math.min(1,alpha);
            c.drawImage(seam.canvas,u,0,10,58,x+u,-58,10,58);
          }
        }
        c.restore();
      }
    }
    c.drawImage(floor.canvas,-span,-depth,2*span,depth);
    if(spur?.open)eastTrail(c);
    if(piper&&left<70&&right>piper.x-65&&bottom>piper.y-65)highway(c);
    for(const [i,r] of sites.entries()){
      if(r.x<left-170||r.x>right+170||r.y<top-170||r.y>bottom+170)continue;
      const n=deepCrown(r);
      const brush=foliage.get(r)??sheet(960,960);
      // Refresh only the visible crown, faster while the blade unrolls.
      const age=time-r.flush?.grewAt;
      const step=n&&age>=0&&age<120?(age<30?Math.floor(age):Math.floor(age/5)*5):-1;
      const stage=step<0?0:r.flush.number*128+step;
      if(brush.level!==n||brush.stage!==stage){
        brush.resetTransform();brush.clearRect(0,0,960,960);
        brush.setTransform(3,0,0,3,480-r.x*3,480-r.y*3);
        brush.lineJoin=brush.lineCap='round';
        crown(brush,r,i,n,stage?r.flush.grewAt+step:time);
        brush.stage=stage;
        brush.level=n;foliage.set(r,brush);
      }
      c.drawImage(brush.canvas,r.x-160,r.y-160,320,320);
    }
    if(scale>1){
      c.globalAlpha=Math.min(.56,(scale-1)*.14);
      c.globalCompositeOperation='overlay';
      c.scale(.22,.22);c.fillStyle=grain;
      c.fillRect(left/.22,top/.22,(right-left)/.22,(Math.min(bottom,0)-top)/.22);
    }
    c.restore();
  };
}

// Twig positions are the same resource records that builders reserve.
function deepTimberMap(c,ford){
  const b=ford.timber;
  function stroke(x,y,u,v,w,ink){
    c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.lineWidth=w;c.strokeStyle=ink;c.stroke();
  }
  c.save();c.lineCap='round';
  for(const p of b.pieces){
    if(p.pickupAt)continue;
    c.save();c.translate(p.x,p.y);c.rotate(p.angle);
    stroke(-11,1,11,1,4,'#2a180eb5');stroke(-11,0,11,0,3,'#a56832');
    stroke(-10,-.65,11,-.65,.85,'#ffdb89');stroke(4,0,9,-3,1.2,'#e2ac54');
    c.restore();
  }
  c.translate(ford.x,ford.y);c.rotate(ford.angle);
  for(let i=0;i<b.laid;i++){
    const x=-38.5+7*i,offset=1.5*Math.sin(i*2.6);
    stroke(x+1,offset-21,x+1,offset+22,8,'#1a1310ad');
    const grain=c.createLinearGradient(x-3,0,x+3,0);
    ['#683015','#f7c56a','#bf7737','#73431c'].forEach((ink,j)=>grain.addColorStop(j/3,ink));
    stroke(x,offset-21,x,offset+21,6.2,grain);
    for(let j=0;j<6;j++){
      const y=-20+6*j+Math.sin(j+i);
      stroke(x-.25,y,x+Math.cos(j*3+i),y+4,.5,'#633617');
    }
    for(const side of [-1,1]){
      const y=side*16;
      stroke(x-3.5,y,x+3.5,y,2.2,'#392c16');
      stroke(x-3.5,y-.5,x+3.5,y-.5,1.1,'#9aa147');
      stroke(x-2,y-2,x+2,y+2,1,'#d0d16d');
      stroke(x+2,y-2,x-2,y+2,.74,'#fff5a3');
    }
  }
  c.restore();
}
