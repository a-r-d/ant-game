// The grove shares a plane with the gate. Trails are the actual routing
// polylines. Ground and understory are baked once, then only each plant's
// harvestable canopy changes as workers cut it down.
function deepGrove(rooms){
  const sites=rooms.filter(r=>r.type==='patch');
  if(!sites.length)return ()=>{};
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
  function leaf(c,x,y,a,l,w,p,detail=false){
    c.save();c.translate(x,y);c.rotate(a);c.scale(l,w);
    const [dark,mid,lit,under]=tones[p];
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
    c.fillStyle=pattern;c.fillRect(-1200,-1100,2400,1100);
    bough(c,-560,-1110,1.16,418,62);
    bough(c,1200,-425,3.3,333,52);
    bough(c,-1030,20,-.33,490,47);
    bough(c,340,20,-1.02,284,48);
    for(const r of sites)trail(c,r);
    for(const r of sites){
      glow(c,r.x,r.y,130,'#fce19bc9');
      glow(c,r.x,r.y,83,'#9a532b');
    }
    // Dappled shafts fall diagonally through breaks in the canopy.
    for(let i=0;i<95;i++){
      const x=rand()*2400-1200,y=-rand()*1100;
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
    c.fillRect(-1200,-1100,2400,1100);
    c.scale(4,4);c.globalAlpha=.54;c.fillRect(-300,-275,600,275);
    c.restore();
    // Return to the cutaway at the entrance and darken distant undergrowth.
    c.fillStyle=color(c.createLinearGradient(0,-1050,0,-840),'#0d201cee','#10221c00');
    c.fillRect(-1200,-1100,2400,270);
    c.save();c.globalCompositeOperation='destination-in';
    c.fillStyle=color(c.createLinearGradient(0,-58,0,0),'#000','transparent');
    c.fillRect(-1200,-1100,2400,1100);
    c.fillStyle=color(c.createLinearGradient(0,-1100,0,-965),'transparent','#000');
    c.fillRect(-1200,-1100,2400,1100);
    for(const s of [-1,1]){
      c.fillStyle=color(c.createLinearGradient(s*1200,0,s*1040,0),'transparent','#000');
      c.fillRect(-1200,-1100,2400,1100);
    }
    c.restore();
    return pattern;
  }
  // Stems and flowers survive when the last leaf goes. Each specimen has
  // the same branches at every stock level, including after a camera jump.
  function crown(c,r,index,count){
    state=764395+index*233;
    c.save();c.translate(r.x,r.y);
    c.rotate(Math.atan2(r.y,r.x));
    glow(c,53,4,103,'#111a11de');
    for(let i=0;i<24;i++){
      const a=(i*2.4)%tau+(rand()-.5)*.33;
      const x=49+(4+rand()*28)*cos(a),y=(7+rand()*31)*sin(a);
      const l=37+rand()*39,w=l*[.39,.21,.29][index];
      const dx=cos(a),dy=sin(a);
      c.beginPath();c.moveTo(50,0);
      c.quadraticCurveTo(40,y,x+dx*9,y+dy*9);
      ink(c,'#301d0c',3.4);ink(c,'#8b7033',1.25);
      if(i<count){
        const seed=state;
        const tint=index===2&&i%3===0?5:index===1?4:i%4===0?1:3;
        leaf(c,x,y,a+rand()*.78-.39,l,w,tint,true);
        state=seed;
      }else dot(c,x+dx*9,y+dy*9,1.37,'#ffdd85');
    }
    for(let j=0;j<3;j++){
      c.save();c.translate(39+j*6,23-j*23);c.rotate(1.45-j*1.68);
      if(index===0){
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
  const floor=sheet(3600,1650);
  floor.setTransform(1.5,0,0,1.5,1800,1650);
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
  const foliage=new Map();
  return (c,{left,right,top,bottom,scale})=>{
    if(top>=0)return;
    c.save();
    if(left<-1040||right>1040||top<-965){
      const h=Math.max(0,Math.min(-58,bottom)-top);
      c.fillStyle=far;c.fillRect(left,top,right-left,h);
      c.fillStyle='#0a1d18ae';c.fillRect(left,top,right-left,h);
      if(bottom>-58){
        c.save();
        for(let x=Math.floor(left/640)*640;x<right;x+=640){
          if(x>=-1040&&x+640<=1040)continue;
          if(x+640<=-1200||x>=1200){
            c.globalAlpha=1;c.drawImage(seam.canvas,x,-58);continue;
          }
          for(let u=0;u<640;u+=10){
            const alpha=(Math.abs(x+u+5)-1040)/160;
            if(alpha<=0)continue;
            c.globalAlpha=Math.min(1,alpha);
            c.drawImage(seam.canvas,u,0,10,58,x+u,-58,10,58);
          }
        }
        c.restore();
      }
    }
    c.drawImage(floor.canvas,-1200,-1100,2400,1100);
    for(const [i,r] of sites.entries()){
      if(r.x<left-170||r.x>right+170||r.y<top-170||r.y>bottom+170)continue;
      const n=Math.ceil(24*r.stock/r.capacity);
      const brush=foliage.get(r)??sheet(960,960);
      if(brush.level!==n){
        brush.resetTransform();brush.clearRect(0,0,960,960);
        brush.setTransform(3,0,0,3,480-r.x*3,480-r.y*3);
        brush.lineJoin=brush.lineCap='round';
        crown(brush,r,i,n);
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
