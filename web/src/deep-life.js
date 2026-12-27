// A clutch keeps stable slots even while couriers collect eggs out of
// the queue. Only eggs still present at the queen are shown here.
function deepClutch(r,e,time){
  const slot=e.slot??r.clutch.indexOf(e);
  const lane=slot%4-1.5,row=Math.floor(slot/4)-1;
  const t=Math.min(1,Math.max(0,(time-e.laidAt-.095*(slot%4))/1.12));
  const slide=t*t*(3-2*t);
  const x=-.27*r.rx-20+slide*(-8+lane*3.61+.17*Math.sin(slot*3.7));
  const z=-.02*r.ry+2.4+slide*(2.6+row*6.37+.24*Math.sin(slot*1.76));
  return {x,z,y:3.56*(1-slide),angle:Math.PI*.5+.181*Math.sin(4.3*slot)};
}
function deepLaying(r,time){
  if(!r.queen||r.lastLaidAt==null)return 0;
  const dt=time-r.lastLaidAt;
  return dt>=0&&dt<2.2?Math.sin(Math.PI*dt/2.2)**2:0;
}

function deepDigPhase(a,phase){
  return a.job==='digger'&&!a.cargo&&!a.route&&a.src?.id===a.edge&&a.wait<3?
    (2-a.wait+phase)/3:-1;
}

// Match deepClay's two strikes at .10 and .41, then lift the loosened
// plug into the loaded jaw socket. The dig clock belongs to the worker.
function deepBite(t){
  const ramp=x=>x<=0?0:x>=1?1:x*x*(3-2*x);
  const pry=.42*ramp((t-.1)*4)+.58*ramp((t-.43)*4);
  const lift=ramp((t-.63)/.37);
  const first=ramp(t/.1)*(1-ramp((t-.14)/.18));
  const second=ramp((t-.29)/.12)*(1-ramp((t-.47)/.19));
  const open=ramp(t/.07)*(1-ramp((t-.075)/.064))+
    ramp((t-.29)/.10)*(1-ramp((t-.39)/.066));
  const reach=ramp(t/.094)*2.1*(1-pry)-.21*Math.sin(Math.PI*lift);
  const pitch=.205*first+.154*second+.062*pry*(1-lift);
  return [reach,pitch,open,lift];
}

// The portion is consumed at arrival. Use only her four resting ticks
// to lean toward the shelf, work the mandibles twice and lift clear.
function deepMealPose(a){
  const t=a.meal;
  if(!(t>=0&&t<4)||a.cargo)return null;
  const ramp=x=>x<=0?0:x>=1?1:x*x*(3-2*x);
  const bow=ramp(t/.94)*ramp((4-t)/1.08);
  const chew=bow*Math.sin(Math.PI*(t-.65)/1.16)**2;
  return [.93*bow,.27*bow-.049*chew,.43*chew,0];
}

// Both cameras use the same two banks. Each serving has a stable place
// just inside the brood, out of the traffic lane. Fill from the middle.
function deepCradle(r,i,time){
  const side=i%2?-1:1,pair=Math.floor(i/2);
  const rank=(pair%2?-1:1)*(.5+Math.floor(pair/2));
  const x=rank*.181,arc=Math.sqrt(1-x*x);
  const phase=2.4*i+r.id;
  const age=r.hungrySince==null?0:Math.max(0,time-r.hungrySince);
  const record=r.eggs?.[i];
  const ovum=record?.id>0&&record.meals<3;
  const egg=record?.id>0?ovum:i%3===1;
  // After a missed feed, the head and front segments lift in short
  // asynchronous pulses. The next successful meal clears the signal.
  const reach=egg?0:Math.min(1,age/12)*(.5+.5*Math.sin(age*1.84+phase))**3;
  return {x:r.rx*x,z:side*r.ry*arc*(.644+.034*Math.sin(phase)),
    angle:(side===1?0:Math.PI)-.19+.27*Math.sin(phase),egg,ovum,reach,
    size:.88+.062*Math.cos(phase),mealX:r.rx*x+side*3,mealZ:side*r.ry*arc*(.38+.022*Math.cos(phase))};
}

// Self-contained botanical plates for the cutaway. Keep visual variation
// independent of the colony RNG, including when the user changes zoom.
// The rain cup is a cut leaf at Piper. Only delivered droplets count
// toward a garden's reserve. Booked water still at Piper stays in the cup.
function deepWaterCup(r,tank){
  if(tank)return {x:r.x+(r.name==='Inga'?20:-9),z:r.y+40,size:1.8,fill:tank.stock/tank.capacity,
    held:tank.stock?tank.reserved/tank.stock:0};
  return {x:r.x+.60*r.rx,z:r.y+.17*r.ry,size:.79,fill:r.water.length/128,held:0};
}
function deepLife(rooms){
  const queen=rooms.find(r=>r.type==='nursery'&&r.open);
  const tau=Math.PI*2, plates=new Map();
  function random(seed){
    let x=seed|0;
    return ()=>((x=Math.imul(1664525,x)+1013904223|0)>>>0)/4294967296;
  }
  function stamp(c,key,w,h,density,draw){
    let image=plates.get(key);
    if(!image){
      image=document.createElement('canvas');
      image.width=Math.ceil(w*density);
      image.height=Math.ceil(h*density);
      const brush=image.getContext('2d');
      brush.translate(image.width/2,image.height/2);
      brush.scale(image.width/w,image.height/h);
      brush.lineCap=brush.lineJoin='round';
      draw(brush);
      plates.set(key,image);
    }
    c.drawImage(image,-w/2,-h/2,w,h);
  }
  function oval(c,x,y,w,h,color,tilt=0){
    c.beginPath();c.ellipse(x,y,w,h,tilt,0,tau);
    c.fillStyle=color;c.fill();
  }
  function bead(c,x,y,w,h,colors,tilt=0){
    c.save();c.translate(x,y);c.rotate(tilt);c.scale(w,h);
    const g=c.createRadialGradient(-.33,-.46,.03,-.1,-.12,1.18);
    colors.forEach((col,i)=>g.addColorStop(i/(colors.length-1),col));
    oval(c,0,0,1,1,g);c.restore();
  }
  function wash(c,x,y,w,h,color,tilt=0){
    c.save();c.translate(x,y);c.rotate(tilt);c.scale(w,h);
    const g=c.createRadialGradient(0,0,0,0,0,1);
    g.addColorStop(0,color);g.addColorStop(1,color.slice(0,7)+'00');
    oval(c,0,0,1,1,g);
    c.restore();
  }
  function line(c,color,width,...points){
    c.beginPath();
    for(let i=0;i<points.length;i+=2)c.lineTo(points[i],points[i+1]);
    c.lineWidth=width;c.strokeStyle=color;c.stroke();
  }
  function leaf(c,n,dry){
    // A ragged cut across one end, two faces and a raised midrib.
    c.save();
    const fresh=['#d9f867','#72b543','#9ad639','#abd548','#75ce6b'];
    wash(c,1,1.2,10,5.5,'#100904c9',-.08);
    oval(c,.7,.84,7.3,3.2,'#160c0a6a',-.08);
    const g=c.createLinearGradient(0,-3,0,3.4);
    g.addColorStop(0,dry?'#e8a363':fresh[n%5]);
    g.addColorStop(.5,dry?'#984e36':['#97ae38','#5a9530','#64a949','#659426','#489445'][n%5]);
    g.addColorStop(.52,dry?'#542c30':'#306438');
    g.addColorStop(1,dry?'#914732':'#598c31');
    c.beginPath();
    c.moveTo(-7,1);
    c.lineTo(-6,-1.7);c.lineTo(-4.6,-1.7);c.lineTo(-4.1,-2.6);
    if(n%3===1){
      c.quadraticCurveTo(-3,-3.1,-2,-3.25);
      c.quadraticCurveTo(-1,-1.4,.4,-3.1);
      c.quadraticCurveTo(4,-2.8,7.6,-.5);
    }else c.quadraticCurveTo(1,-4.8,7.6,-.5);
    c.quadraticCurveTo(2.9,3.5,-1,3.4);
    c.lineTo(-2,2.7);c.lineTo(-3,3.3);c.lineTo(-6.9,2);c.closePath();
    c.fillStyle=g;c.fill();
    c.lineWidth=.24;c.strokeStyle=dry?'#efa65991':'#ddfc8c91';c.stroke();
    c.clip();
    for(let j=-5;j<5;j+=2.3){
      const y=.25-j*.1;
      line(c,'#fffbaf69',.18,j+3,-3,j,y,j+3,3.4);
      oval(c,j+1,Math.sin(n+j)*2,.33,.19,'#31150045');
    }
    line(c,dry?'#e09c5c':'#e4f68d',.32,-7,.92,1,0,7.6,-.5);
    c.restore();
  }
  function fungus(c,n){
    const rnd=random(7128+n*107);
    wash(c,.5,1.5,12.5,8.5,'#240b05f4');
    for(let i=0;i<16;i++){
      const x=rnd()*19-9,y=rnd()*12-7;
      line(c,'#ffe4a063',.32,x,y,x*.7,y*.8+2,0,4);
      line(c,'#e8d9a273',.22,x*.7,y*.8+2,x-3,y+1);
    }
    for(let i=0;i<15;i++){
      const a=i*2.4,r=Math.sqrt((15-i)/15),x=Math.cos(a)*r*8,y=Math.sin(a)*r*5;
      const w=1.8+rnd()*2.2;
      bead(c,x,y,w,w*.87,i<6?['#f5bc58','#aa5d27','#462018']:['#fffdd6','#ffce62','#945026']);
      for(let j=0;j<5;j++){
        const t=j*2.4;
        oval(c,x+w*.6*Math.cos(t),y+w*.5*Math.sin(t),.46,.35,j%2?'#fffbd6b5':'#924d2c87');
      }
    }
    for(let i=0;i<7;i++){
      const x=rnd()*11-6,y=rnd()*5-5;
      line(c,'#fff0ae',.44,x,y+2,x-.6,y);
      oval(c,x-.6,y,1,.78,'#fffcdc');
    }
  }
  function brood(c,n){
    wash(c,1,1.3,12,6.8,'#130809e3',.19);
    const silk=['#fffef3','#ffeed0','#be8969'];
    if(n%4===0){
      for(let i=0;i<6;i++)bead(c,-6+i*2.4,(i%2)*4-2,3.6,2,silk,i*.34);
    }else{
      // Curl the larva around a warm, translucent belly.
      const sign=n%2?-1:1;
      for(let i=0;i<10;i++){
        const a=-1.72+.32*i,x=Math.sin(a)*8,y=sign*(Math.cos(a)*4-1.7);
        const w=2.6+Math.sin(i*.33);
        bead(c,x,y,w*.8,w,silk,-sign*a*.6);
        oval(c,x,y+sign*1.8,.27,.28,'#b8754f');
      }
      bead(c,8.8,sign*-2,1.75,1.45,['#ffefc0','#cd8655','#743a30']);
    }
  }
  function cradle(c,r,time,q){
    for(let i=0;i<r.brood;i++){
      const {x,z,angle,egg,ovum,reach,size}=deepCradle(r,i,time);
      c.save();c.translate(x,z);c.rotate(angle);c.scale(size,size);
      if(ovum){
        const k=(1+.47*r.eggs[i].meals)/size;
        c.scale(k,k);pearlEgg(c);
      }else if(egg){
        stamp(c,'egg'+q,20,13,q,b=>{
          wash(b,0,.9,9,5,'#140b09ec');
          for(let j=0;j<9;j++){
            const a=j*2.4;
            line(b,'#deab6c',.25,8*Math.cos(a),4*Math.sin(a),6*Math.cos(a+1),4*Math.sin(a+1));
          }
          bead(b,0,0,6.7,3.58,['#fffffa','#ffefd6','#c09371']);
          oval(b,-2,-1.6,2,.51,'#ffffff98',-.17);
        });
      }else{
        // The abdomen remains settled while the amber head reaches
        // towards the feeding bank. Cache only the stationary portion.
        stamp(c,'grub'+q,24,16,q,b=>{
          wash(b,0,1,12,7,'#130809e3');
          for(let j=0;j<10;j++){
            const a=j*.306-1.38,u=Math.sin(a)*7.4,v=Math.cos(a)*6-3;
            const h=1.38+1.89*Math.cos(a);
            bead(b,u,v,2.38,h*.91,['#fffef3','#ffeed0','#be8969'],-a*.45);
            oval(b,u,v+h*.64,.24,.24,'#b8754f');
          }
        });
        c.translate(7.25+.59*reach,-3.5-1.28*reach);
        for(const sign of [-1,1])line(c,'#884e21',.38,sign,-.21,sign*(.41+.64*reach),-2.23);
        bead(c,0,0,1.69,1.76,['#ffefc0','#cd8655','#743a30']);
      }
      c.restore();
    }
    for(let i=0;i<r.stock;i++){
      const {mealX,mealZ}=deepCradle(r,i,time);
      c.save();c.translate(mealX,mealZ);c.rotate(i*2.4);
      stamp(c,'ration'+q,15,15,q,b=>{
        wash(b,0,.5,7,7,'#1b0b08ed');
        for(let j=0;j<7;j++){
          const a=2.4*j,d=3.53*Math.sqrt(1-j/6),u=d*Math.cos(a),v=d*Math.sin(a);
          bead(b,u,v,2.18,2.02,['#fff881','#fca729','#8f3916']);
          for(let k=0;k<3;k++)oval(b,u+.86*Math.cos(k*2.1),v+.86*Math.sin(k*2.1),.41,.4,'#fff8c9');
        }
      });
      c.restore();
    }
  }
  function scrap(c,n){
    leaf(c,n,true);
    bead(c,-2,1,3,1.7,['#d28249','#783531','#241822'],-.45);
    line(c,'#e69e65',.39,-5,2,-2,.6,-1,-1,1,-3);
    for(let j=0;j<5;j++)oval(c,j-2,Math.sin(j+n)*2,.8,.6,'#2b1620b5');
  }
  function clod(c,n){
    for(let i=0;i<6;i++){
      const a=n+i*2.4;
      bead(c,Math.cos(a)*1.6,Math.sin(a)*1.25,2,1.7,['#ffcb71','#bf6238','#59271b']);
    }
  }
  const pieces={leaf,soil:clod,waste:scrap,food:fungus,brood};
  function piece(c,kind,n,quality){
    stamp(c,kind+n+'-'+quality,26,20,quality,b=>pieces[kind](b,n));
  }

  // Leave a central corridor between two banks. The nth deposit always
  // occupies the same place, even after a camera jump or a long advance.
  const piles=new Map();
  function bank(r){
    const rnd=random(531+nSeed(r.id));
    const sites=[],phase=rnd()*tau,cupping=rnd()*.18-.15;
    for(let i=0;i<72;i++){
      const side=i%2?1:-1, angle=i*2.39996+phase;
      const spread=Math.sqrt((i%24+1)/24);
      const x=Math.cos(angle)*spread*.64;
      const y=side*(.43+.21*Math.sin(angle)*spread+cupping*x*x)+.083*Math.sin(phase+5*x);
      sites.push({x:x*r.rx,y:y*r.ry,a:(rnd()-.5)*1.65+(rnd()>.5?3.14:0),s:.75+rnd()*.51});
    }
    return sites;
  }
  function nSeed(n){return Math.imul(10301,n)}
  function bed(c,type,n){
    const rnd=random(8493+nSeed(n));
    const light={garden:'#ffac39',store:'#a7cf48',nursery:'#ffe9bc',waste:'#cf6749',gate:'#e0c055'}[type];
    for(const s of [-1,1]){
      c.save();c.translate(0,29*s);
      wash(c,0,0,103,34,light+'5b');
      for(let i=0;i<160;i++){
        const x=(rnd()-.5)*164,y=(rnd()-.5)*(36-.003*x*x);
        const w=rnd()*4+.8;
        oval(c,x,y,w,w*.55,'#1e0d0b52',rnd()*3);
        oval(c,x,y-1,w*.65,w*.36,i%2?light+'44':'#b7916440',rnd()*3);
      }
      if(type==='garden'||type==='nursery'){
        for(let i=0;i<54;i++){
          const x=rnd()*140-70,y=(rnd()-.5)*20;
          c.beginPath();c.moveTo(x,y);
          c.bezierCurveTo(x-8,y+4,x+2,y-8,x+17,y+rnd()*16-8);
          c.strokeStyle=light+'5b';c.lineWidth=.45;c.stroke();
        }
      }
      c.restore();
    }
  }
  function cup(c,r,tank,time){
    const {x,z,size,fill,held}=deepWaterCup(r,tank);
    c.save();c.translate(x,z);c.scale(size,size);
    wash(c,.25,.9,14,13,'#120b05e1');
    bead(c,0,0,10,10,['#b8e363','#617e32','#3f681d','#92b447']);
    for(let i=0;i<16;i++){
      const a=i*tau/16;
      line(c,'#c6e565ae',.28,3*Math.cos(a),3*Math.sin(a),9.85*Math.cos(a),9.85*Math.sin(a));
    }
    if(fill>0){
      const d=3.7+5.8*Math.sqrt(fill);
      bead(c,0,0,d,d,['#bff9ff','#64d8ee','#22749e','#a8edfd']);
      if(held>0){
        c.beginPath();c.arc(0,0,d,-tau/4,tau*(held-.25));
        c.arc(0,0,.73*d,tau*(held-.25),-tau/4,true);c.closePath();
        c.fillStyle='#5345abd1';c.fill();
      }
      const f=(time*.57)%1;
      c.beginPath();c.arc(0,0,d*(.26+.74*f),0,tau);
      c.strokeStyle='rgba(203,251,255,'+(.62*(1-f))+')';c.lineWidth=.31;c.stroke();
      oval(c,-d*.36,-d*.51,d*.22,d*.063,'#f7ffffd8',-.54);
      oval(c,d*.49,d*.42,.46,.48,'#dcfeff');
    }
    c.restore();
  }
  function room(c,r,time,scale){
    if(r.type==='junction'||!r.open)return;
    c.save();c.translate(r.x,r.y);
    const q=scale<.65?1:scale<2?3:8;
    c.save();c.scale(r.rx/120,r.ry/68);
    stamp(c,'bed'+r.type+(r.id%3),228,134,1.6,b=>bed(b,r.type,r.id%3));
    c.restore();
    if(!piles.has(r.id))piles.set(r.id,bank(r));
    const sites=piles.get(r.id);
    function heap(type,count,sz,start=0){
      for(let i=0;i<count&&i<sites.length;i++){
        const p=sites[(i+start)%sites.length];
        c.save();c.translate(p.x,p.y);c.rotate(type==='food'?p.a%Math.PI*.47:p.a);
        const size=sz*p.s;
        c.scale(size,size);piece(c,type,(i+r.id)%8,q);c.restore();
      }
    }
    if(r.type==='garden'){
      heap('food',r.stock,1.32);
      heap('waste',r.waste,.58,43);
      // Fresh leaf pads and growing fruit are outside the edible pile.
      for(const b of r.beds||[]){
        const round=b.rounds.at(-1);
        const grow=round?.tendedAt&&!round.readyAt?
          Math.min(1,Math.max(0,(time-round.tendedAt)/(round.fruitAt-round.tendedAt))):0;
        c.save();
        c.translate(b.x-r.x,b.y-r.y);c.rotate(b.slot*Math.PI/16);c.scale(.67,.67);
        piece(c,'leaf',b.slot%8,q);
        if(round?.arrivedAt&&!round.readyAt){
          c.scale(.27+.55*grow,.27+.55*grow);
          piece(c,'food',b.slot%8,q);
        }
        c.restore();
      }
      if(r.water){
        c.save();c.translate(-r.x,-r.y);cup(c,r,null,time);c.restore();
      }
    }else if(r.type==='nursery'){
      if('hungrySince' in r)cradle(c,r,time,q);
      else{
        heap('food',r.stock,.6,28);
        heap('brood',r.brood,1.15);
      }
      if(r===queen){
        if(r.queen)for(const e of r.clutch){
          const {x,z,y,angle}=deepClutch(r,e,time);
          c.save();c.translate(x,z-y*.22);c.rotate(angle);pearlEgg(c);c.restore();
        }
        c.save();c.translate(-.27*r.rx,-.02*r.ry);c.rotate(-.12);
        c.scale(3.3,3.3);worker(c,0,time,0,true);c.restore();
      }
    }else if(r.type==='store')heap('leaf',r.stock,1.38);
    else if(r.type==='waste')heap('waste',r.stock,1.46);
    c.restore();
  }

  function ramp(age,start,end){
    const t=Math.max(0,Math.min(1,(age-start)/(end-start)));
    return t*t*(3-2*t);
  }
  // A shed cuticle splits head first, leaving six scalloped fragments.
  function exuvia(c,age){
    c.save();c.globalAlpha*=1-ramp(age,3.18,4);
    for(const side of [-1,1])for(let panel=0;panel<3;panel++){
      const t=(panel+.5)/3,part=ramp(age,.18+.65*(1-t),1.78+.68*(1-t));
      const x=-7.68+t*16.32+part*(Math.sign(t-.5)+side*.6);
      const y=side*part*6.7,h=(1-.64*part)*2.87;
      oval(c,x,y+.6,2.82,h,'#1d0d0b65');
      const g=c.createLinearGradient(0,y,0,y+h*side);
      g.addColorStop(0,'#fff4d2');g.addColorStop(.37,'#eac596');g.addColorStop(1,'#aa6539');
      c.beginPath();
      for(let j=0;j<=16;j++){
        const k=(panel+j/16)/3;
        c.lineTo(x+(j-8)*.34,y+side*h*Math.sin(k*Math.PI)**.39*(1+.05*Math.sin(k*57)));
      }
      for(let j=16;j>=0;j--)c.lineTo(x+(j-8)*.34,y+side*(.09*Math.sin(j*1.5)-.05));
      c.closePath();c.fillStyle=g;c.fill();c.lineWidth=.08;c.strokeStyle='#fff6ca';c.stroke();
    }
    c.restore();
  }

  function shell(c,royal,bite,age=90,lay=0){
    const abdomen=['#dd8754','#8e3d28','#3f1720','#200e18'];
    const copper=['#ffb664','#bf4a22','#69201b','#351521'];
    const chitin=['#fff0ad','#e96829','#9e301a','#491517'];
    if(age<90){
      const gold=ramp(age,.68,9),dark=ramp(age,5,90);
      for(const colors of [abdomen,copper,chitin])for(let i=0;i<4;i++){
        const rgb=parseInt(colors[i].slice(1),16),shade=[1,.91,.7,.47][i];
        const tint=(v,a,b)=>Math.round(shade*(a+(b-a)*gold)*(1-dark)+v*dark);
        colors[i]='rgb('+[tint(rgb>>16,255,252),tint(rgb>>8&255,233,144),tint(rgb&255,175,47)]+')';
      }
    }
    // Interlocking plates on the gaster.
    c.save();
    c.translate(-4.2,0);
    if(royal)c.scale(1.68-.14*lay,1.52+.12*lay);
    bead(c,0,0,2.24,1.59,abdomen);
    for(let i=0;i<3;i++){
      c.beginPath();
      c.ellipse(i*.75+.4,0,2.07-i*.24,1.68,0,2.16,4.13);
      c.strokeStyle='#ffbb755f';c.lineWidth=.085;c.stroke();
    }
    oval(c,-.67,-.85,.61,.18,'#ffeba57a',-.28);
    c.restore();
    // The petiole has two nodes. Spines flank each thoracic plate.
    bead(c,-2.16,0,.51,.61,copper);
    bead(c,-1.49,0,.46,.54,chitin);
    for(const s of [-1,1]){
      for(let i=0;i<3;i++){
        const x=i*.91-.76;
        line(c,'#e89249',.21,x,.61*s,x-.46,(1.44+i*.09)*s);
        line(c,'#773523',.24,x,.58*s,x-.3,1.2*s);
      }
    }
    c.save();
    if(age<4){
      c.translate(2,0);c.scale(.86+.14*ramp(age,.92,2.95),1);c.translate(-2,0);
    }
    if(bite){
      // Foreshorten the bowed head and draw the lower plates apart.
      c.translate(2,-.19*bite[3]);c.scale(Math.cos(bite[1]),1);c.translate(-2,0);
    }
    for(const s of [-1,1]){
      if(bite){
        c.save();c.translate(4.76,s*.72);
        c.rotate(s*.7*bite[2]);c.translate(-4.76,-s*.72);
      }
      line(c,'#2d1012',.52,4.76,s*.72,5.84,s*.66,6.21,s*.17);
      line(c,'#ee873c',.13,4.86,s*.89,5.83,s*.77,6.21,s*.19);
      if(bite)c.restore();
    }
    bead(c,-.42,0,1,.94,copper);
    bead(c,.88,0,1.15,1.11,chitin);
    bead(c,1.98,0,.64,.62,copper);
    // Paired occipital lobes and lacquered black compound eyes.
    bead(c,3.83,0,1.79,1.56,copper);
    for(const s of [-1,1]){
      bead(c,3.43,s*.83,1.25,1.03,copper,-s*.3);
      bead(c,4.16,s*1.34,.48,.37,['#54352b','#180e13','#090b0d'],s*.27);
      oval(c,4.28,s*1.34-.1,.12,.085,'#fff9d6');
      for(let i=0;i<4;i++){
        line(c,'#ffd991a0',.054,2.8+i*.34,1.65*s,2.63+i*.34,(1.89-.04*i)*s);
      }
    }
    bead(c,4.56,0,1.07,.96,chitin);
    line(c,'#ffba567a',.1,3.74,0,4.26,0,5.06,-.1);
    c.restore();
  }
  function worker(c,id,time,phase,royal=false,bite=null,age=90,tired=false){
    const push=bite?bite[0]:0;
    const wax=age<30?1-ramp(age,1,30):0;
    const limb=wax?'rgb('+[223+26*wax,120+96*wax,60+87*wax]+')':'#df783c';
    const tipColor=wax?'rgb('+[206+26*wax,105+90*wax,61+58*wax]+')':'#ce693d';
    oval(c,push-.38,.74,6.45,2.06,'#0e0709a8');
    c.lineCap=c.lineJoin='round';
    for(const s of [-1,1]){
      // Alternating tripod. Opposite knees advance a half cycle apart.
      for(let leg=-1;leg<=1;leg++){
        const t=phase+((leg===0)===(s>0)?Math.PI:0);
        const stride=1.41*Math.sin(t),lift=Math.max(0,Math.cos(t));
        const hip=.25+leg*.89+push;
        const knee=.14+leg*2+.56*stride+.63*push;
        const pair=1-leg;
        const unfold=age<4?ramp(age,.65+pair*.29,1.85+pair*.29):1;
        const toe=(.34+leg*4.16+stride)*(.76+.24*unfold);
        const joint=s*(1.04+1.51*unfold+(tired?.49:0));
        const spread=s*(.38+.62*unfold)*(4.82-.76*Math.abs(leg)-.45*lift);
        const tip=toe+(leg||-.35)*1.15;
        const heel=spread+s*.37;
        line(c,'#160c1199',.6,hip,.53*s+.42,knee,joint+.59,toe,spread+.59,tip,heel+.59);
        line(c,'#541a19',.51,hip,.53*s,knee,joint,toe,spread);
        line(c,limb,.26,hip,.55*s,knee,joint,toe,spread);
        line(c,'#ffa94f',.15,hip,.55*s,knee,joint);
        line(c,tipColor,.23,toe,spread,tip,heel,tip+.1,heel+s*.23);
        oval(c,knee,joint,.18,.15,'#ffd68a');
      }
      const wave=Math.sin(id+time*4.1+s*2)*(tired?.38:1);
      const reach=age<4?.34*ramp(age,.41,.94)+.66*ramp(age,1.44,3.28):1;
      const end=6.3+2.99*reach-(tired?.93:0),elbow=5.3+1.38*reach;
      const bend=s*(.32+.68*reach)*(3.11+.45*wave+(bite ? .92*bite[2]+bite[1]*2 : 0));
      if(bite){c.save();c.translate(push,-.19*bite[3])}
      line(c,'#713122',.28,4.92,s*.77,elbow,bend,end,bend+s*wave*reach);
      line(c,'#ffc576',.13,4.92,s*.77,elbow,bend,end,bend+s*wave*reach);
      oval(c,end,bend+s*wave*reach,.28,.13,'#eb9a4e');
      if(bite)c.restore();
    }
    if(bite){
      c.save();c.translate(push,0);shell(c,false,bite,age);c.restore();
    }else if(age<4){
      shell(c,false,null,age);exuvia(c,age);
    }else if(age<90){
      const stage=Math.round(age/3)*3;
      stamp(c,'callow'+stage,18,7,18,b=>shell(b,false,null,stage));
    }else if(royal&&queen?.queen){
      shell(c,true,null,90,deepLaying(queen,time));
    }else stamp(c,'worker'+royal,18,7,18,b=>shell(b,royal));
  }

  // At overview zoom the legs project to fractions of a pixel. Bake a
  // small moving silhouette including its load, keeping the same ID.
  // One egg, in the worker's grip or in the royal nursery.
  function pearlEgg(c){
    stamp(c,'royalEgg',10,9,16,b=>{
      wash(b,.16,.66,4.6,3.6,'#0f1218a3');
      wash(b,0,0,4.77,3.18,'#fff1ab68');
      bead(b,0,0,2.86,1.42,['#ffffff','#fff6d2','#efc18d','#768ba6']);
      for(let j=-2;j<=2;j++){
        b.beginPath();b.moveTo(-2.64,0);
        b.bezierCurveTo(-1.36,j*.71,1.21,j*.92,2.64,0);
        b.lineWidth=.064;b.strokeStyle='#fffefaa6';b.stroke();
      }
      oval(b,-.83,-.65,.78,.19,'#ffffffd6',-.15);
    });
  }
  function cargo(c,kind,n,t){
    c.save();
    if(kind==='twig'){
      c.translate(7.1,0);c.rotate(.07*Math.sin(t));c.lineCap='round';
      for(const [x,w,ink] of [[1,3.6,'#261c1699'],[0,3,'#b86a28'],[-.7,.71,'#ffd187']]){
        c.lineWidth=w;c.strokeStyle=ink;c.beginPath();
        c.moveTo(x,-10);c.lineTo(x,10);c.moveTo(x,4);c.lineTo(x+2,8);c.stroke();
      }
    }else if(kind==='compost'){
      c.translate(7.77,0);c.rotate(.12*Math.cos(t));
      wash(c,.21,.47,3.4,3.22,'#100704c9');
      bead(c,0,0,1.88,1.59,['#884432','#41201a','#21120e']);
      for(let j=0;j<14;j++){
        const a=j*2.4+n*.3,d=1.83-.078*j;
        const x=d*Math.cos(a),y=d*Math.sin(a);
        bead(c,x,y,.78,.69,['#b56736','#5a2816','#23110d']);
        if(j%3===0)oval(c,x,y-.16,.44,.13,'#fdc16d',a);
      }
    }else if(kind==='water'){
      c.translate(7.65,0);
      wash(c,.17,.58,3.43,3.07,'#122d39b8');
      bead(c,0,0,2.34,2.19,['#eeffff','#7fddfe','#2877ae','#abefff']);
      oval(c,-.99,-.97,.69,.31,'#ffffff',-.63);
      oval(c,.87,1.33,.52,.15,'#cbffff',-.39);
    }else if(kind==='egg'){
      c.translate(7.51,0);c.rotate(Math.PI/2+.037*Math.cos(t));
      pearlEgg(c);
    }else if(kind==='leaf'){
      c.translate(6.14,0);
      c.rotate(-.8+.14*Math.sin(t));
      c.translate(6.4,0);
      piece(c,kind,n,10);
    }else{
      c.translate(7.77,0);
      c.rotate(.1*Math.cos(t));
      const size=kind==='soil'?.78:kind==='waste'?.52:.31;
      c.scale(size,size);piece(c,kind,n,10);
    }
    c.restore();
  }
  function heldCargo(b,a,n,t){
    // Keep the portion full-size. Seat the nearest cluster at the
    // mandibles so its broad cap clears the smaller head.
    if(a.minim&&a.cargo==='food'){
      b.translate(6.14,0);b.scale(1/.7,1/.7);b.translate(-5.46,0);
    }
    cargo(b,a.cargo,n,t);
  }
  // Overlay the amber plate edges on the actual gaster, including the
  // forward movement of the body while bowing to a meal or culture.
  function minimBands(c,age=90,push=0){
    c.save();c.translate(push-4.2,0);c.globalAlpha*=ramp(age,6,74);
    for(let i=0;i<2;i++){
      c.beginPath();c.ellipse(.77+i*.86,0,1.86,1.61,0,2.09,4.2);
      c.strokeStyle='#ffbe5ed9';c.lineWidth=.26;c.stroke();
    }
    c.restore();
  }
  function ant(c,a,time,scale){
    c.save();c.translate(a.x,a.y);c.rotate(a.angle);
    const growth=a.minim?.7:1;
    const size=(.93+(a.id%5)*.035)*growth;
    c.scale(size,size);
    const moving=a.moving!==false;
    const phase=moving?(a.stride==null?time*19:a.stride*1.11)/growth+a.id:0;
    const meal=deepMealPose(a);
    if(scale<.57){
      // Extend a clean rim below one pixel so the live streams can be read.
      const w=Math.max(1.7,1.05/scale);
      c.lineCap='round';
      line(c,a.minim?'#ffcb68':'#f7a963',w,-4.4,0,4.4,0);
      if(a.cargo){
        if(a.cargo==='water'){
          const d=Math.max(2.35,w*.92);
          oval(c,7.65,0,d,d,'#91edff');
        }else if(a.cargo==='compost'){
          const d=Math.max(2.35,w*.93);
          oval(c,7.77,0,d,d,'#ea9e57');
          oval(c,7.77,0,d*.71,d*.71,'#4d2014');
        }else if(a.cargo==='egg'){
          oval(c,7.51,0,Math.max(1.42,w*.64),Math.max(2.86,w*1.12),'#fff8da');
        }else{
          const color={twig:'#ffc278',leaf:'#c3f367',food:'#ffdf91',waste:'#ea8d6d',soil:'#ffc381'}[a.cargo];
          line(c,color,w*1.42,5,0,12,-3);
        }
      }
    }else if(meal){
      worker(c,a.id,time,0,false,meal,a.age);
      if(a.minim)minimBands(c,a.age,meal[0]);
      const size=.27*(1-a.meal/4);
      c.translate(7+meal[0],0);c.scale(size,size);
      piece(c,'food',a.id%8,10);
    }else if(a.age>=0&&a.age<90){
      const bite=!a.cargo&&a.dig>=0&&a.dig<=1?deepBite(a.dig):null;
      worker(c,a.id,time,bite?0:phase,false,bite,a.age);
      if(a.minim)minimBands(c,a.age,bite?.[0]);
      if(a.cargo)heldCargo(c,a,a.id%8,phase);
    }else if(!a.cargo&&a.dig>=0&&a.dig<=1){
      worker(c,a.id,time,0,false,deepBite(a.dig));
    }else if(scale<2){
      const pose=Math.floor(phase*8/tau)&7;
      stamp(c,(a.minim?'minim':'march')+a.cargo+pose,38,30,2.5,b=>{
        worker(b,0,pose*.07,pose*tau/8);
        if(a.minim)minimBands(b);
        if(a.cargo)heldCargo(b,a,0,pose*tau/8);
      });
    }else{
      worker(c,a.id,time,phase,false,null,90,a.tired);
      if(a.minim)minimBands(c);
      if(a.cargo)heldCargo(c,a,a.id%8,phase);
    }
    c.restore();
  }
  return {room,ant,cup};
}
