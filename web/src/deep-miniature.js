// Illustrated frontispiece. The ledger has no worker positions. Choose an
// environment from the saved room or story and frame it by camera mode.
function deepMiniature(canvas,record){
  const {mode,seed,time,view:{inside,room,ant,branch,wide}}=record;
  const w=canvas.clientWidth,h=canvas.clientHeight;
  if(!w||!h)return;
  const d=Math.min(2,window.devicePixelRatio||1);
  canvas.width=Math.round(w*d);canvas.height=Math.round(h*d);
  const c=canvas.getContext('2d'),{sin,cos,PI}=Math;
  const s=Math.max(canvas.width/150,canvas.height/100);
  c.translate(canvas.width/2,canvas.height/2);c.scale(s,s);c.translate(-75,-50);
  c.lineCap=c.lineJoin='round';
  let key=(seed^Math.imul(room+2,53)^ant^Math.floor(time/120))>>>0;
  for(const ch of mode+branch)key=Math.imul(key^ch.charCodeAt(0),16777619);
  const rand=()=>((key=Math.imul(key,1664525)+1013904223>>>0)/4294967296);
  const small=['nest','trace','grove','fork','emerge','range','rain'].includes(mode);
  const cave=room>0?room<=(small?96:216):room<0&&(
    mode==='nest'||mode==='trace'||['egg','care','diner','mature','district','passage','works','waste'].includes(branch));
  const cool=mode.startsWith('rain')&&(!cave||branch==='passage');
  const passage=cave&&branch==='passage';
  const nursery=cave&&(branch==='egg'||branch==='care');
  if(rand()>.5){c.translate(150,0);c.scale(-1,1)}
  const sky=passage?'#172c4a':cave?'#502437':cool?'#155452':'#3c5931';
  const black=cave?'#1d101a':'#091c1b';
  function grad(g,...ink){
    ink.forEach((v,i)=>g.addColorStop(i/(ink.length-1),v));return g;
  }
  const halo=(x,y,r,...ink)=>grad(c.createRadialGradient(x,y,0,x,y,r),...ink);
  const wash=(y,b,...ink)=>grad(c.createLinearGradient(0,y,0,b),...ink);
  function oval(x,y,w,h,color,a=0){
    c.fillStyle=color;c.beginPath();c.ellipse(x,y,w,h,a,0,2*PI);c.fill();
  }
  function path(color,p,width=0){
    const shape=new Path2D(p);
    if(width){c.lineWidth=width;c.strokeStyle=color;c.stroke(shape)}
    else{c.fillStyle=color;c.fill(shape)}
  }
  function place(x,y,a,k=1){
    c.save();c.translate(x,y);c.rotate(a);c.scale(k,k);
  }
  function leaf(x,y,a,k,tone){
    place(x,y,a,k);
    path(tone,'M0 0Q6 -15 25 -5L34 -3Q16 12 0 0');
    path('#ffe77545','M0 0Q19 1 34 -3Q16 12 0 0');
    path('#ffed9994','M0 0Q15 1 33 -3M8 0L13 -7M14 0L21 -6M11 0L17 4M19 -1L23 1',.61);
    c.restore();
  }
  const x=60+rand()*33;
  c.fillStyle=halo(x,40,95,'#fffbc6',passage?'#6bbfd0':nursery?'#ff9063':cave?'#f7a250':cool?'#a1d7bb':'#e6d976',sky,black);
  c.fillRect(0,0,150,100);
  if(cave){
    for(let i=0;i<4;i++){
      place(0,-9*i,0);
      const bands=passage?['#23769085','#174959','#152b42',black]:['#b7522c70','#7d382e','#522532',black];
      path(bands[i],
        'M0 0H150V84L125 72C107 60 117 22 82 19S52 37 38 53L0 78Z');
      c.restore();
    }
    for(let i=0;i<23;i++){
      place(rand()*150,-6,rand()*.6-.3,.23+rand()*.94);
      path(i%2?'#351b20':'#522630','M0 0C9 24 -13 31 4 57Q-5 39 6 20L9 0M0 29L-9 42L1 32Z');
      c.restore();
    }
  }else{
    for(let j=0;j<3;j++){
      c.fillStyle=['#5c733d55','#27533e93','#143d2eeb'][j];
      for(let i=0;i<11;i++){
        const u=rand()*158-4;if(Math.abs(u-x)<17+j*11)continue;
        place(u,85,(rand()-.5)*.43,.53+j*.48);
        path(c.fillStyle,'M-8 0Q1 -21 -4 -102H4L2 -62L19 -84L2 -54Q0 -20 10 0');
        c.restore();
      }
      for(let i=0;i<34;i++){
        const u=rand()*150;
        oval(u,66+rand()*9-17*j*Math.abs(u-x)/88,5+rand()*11,3+rand()*5,c.fillStyle,rand()-.5);
      }
    }
    oval(x,31,8,8,'#ffffdaa6');
    for(let j=0;j<12;j++)leaf(rand()*155,1,rand()*PI,.41+rand()*.88,j%2?sky:'#25412c');
  }
  place(x,0,0);
  path('#ffe69833','M-3 0L-61 86L-28 80L4 0M8 0L-18 63L-5 71Z');
  c.restore();
  for(let i=0;i<45;i++){
    const r=.27+rand()*.8;
    oval(rand()*150,rand()*83,r,r,'#fff6b18c');
  }
  path(wash(57,98,'#da7338','#693627',black),'M-4 64Q38 81 90 70L155 50V108H-4');
  for(let i=0;i<44;i++){
    const u=rand()*150;
    oval(u,73+rand()*23,rand()*6,rand()*1.8,i%3?'#f4a15563':black,-.2);
  }
  // A curling leaf or a splintered bark ledge under the feet.
  path('#ffcc62','M-5 91Q43 68 107 66L156 61V102H-4');
  path(wash(68,103,cave?'#a34520':'#69792c',black,'#071313'),'M-5 93Q43 69 107 67L156 62V102H-4');
  path('#e9b65463','M14 91L40 79L92 72M36 91L80 76M64 95L101 74M110 80L129 68',.83);
  if(nursery){
    for(let i=0;i<10;i++){
      const u=36+rand()*66,v=79+rand()*18;
      oval(u,v+1,7,3.1,'#150f1680');
      oval(u,v,6.4,3.4,halo(u-2,v-2,7,'#fffce4','#ffdfad','#b66b4f'),rand()-.5);
      oval(u-2,v-1.6,1.65,.61,'#ffffe4');
    }
  }
  const size=inside?1.18:ant?1.04:wide?.67:.86;
  place(73,70,-.12,size);
  oval(-3,0,28,2.2,'#21111caf');
  // Amber rims, a segmented waist, and the alternating tripods.
  for(let j=0;j<2;j++){
    place(j?0:7,j?0:-1.2,0);
    const leg='M-3 -12L-18 -21L-28 -1H-32M0 -11L-6 -19L-10 -1H-13M4 -11L15 -16L23 -1H26';
    path('#ffc779',leg,2.08);path(j?'#210e11':'#7f361e',leg,1.54);c.restore();
  }
  function shell(a,b,w,h,t){
    oval(a,b-.52,w+.34,h+.25,'#ffbd56',t);
    oval(a,b,w,h,halo(a-2,b-h*.84,h*1.54,'#cc6329','#5a1918','#210f17','#120d15'),t);
    oval(a-1,b-h*.78,w*.34,.45,'#ffcf8eac',t-.2);
  }
  shell(-18,-15,10,7,.19);shell(-8,-13,3.1,3,0);
  shell(.1,-13,7.6,4.1,-.14);shell(12,-16,7.3,6.9,-.25);
  path('#30121a','M-5 -15L-7 -22L0 -16L2 -22L5 -15M16 -15L24 -13L21 -10L17 -11');
  oval(15,-18,1.9,2.1,black);oval(15.6,-18.7,.64,.64,'#fff4c7');
  path('#49151c','M15 -20L23 -29Q28 -32 33 -27M17 -18L29 -23L37 -19',1.06);
  if(!cave)leaf(22,-12,-1.36,.98,cool?'#88b72d':'#467925');
  c.restore();
  // Luminous shelf fungi and the wet rim of the foreground.
  for(let side=0;side<2;side++){
    c.save();if(side){c.translate(150,0);c.scale(-1,1)}
    if(passage){
      for(let j=0;j<8;j++){
        place(rand()*24,97+rand()*9,.8*rand(),.3+rand()*.81);
        path(wash(-46,-4,'#c4fff9','#2491b6','#14293f'),'M-6 1V-36L0 -46L6 -38V2');
        path('#baf8ff98','M-6 0V-36L0 -46L-3 -33L-4 -2');
        path('#063c777a','M0 -46L6 -38V1H0');
        c.restore();
      }
    }else if(side&&!cave){
      for(let i=0;i<7;i++)leaf(0,103,-.3-i*.23,.77+rand()*.89,i%2?'#15413c':'#416125');
    }else{
      path(black,'M0 47L10 69L21 87L37 101H0');
      for(let i=0;i<5;i++){
        const u=5+i*3,v=60+i*8+rand()*4,b=6+rand()*9;
        oval(u,v,b,4.4,'#491411',-.22);
        oval(u,v-1.3,b,3.4,'#ffd481',-.22);
        oval(u-1,v-2.3,b-1,3.1,wash(v-6,v+1,'#76251c','#ef6021','#ffb02c'),-.22);
      }
    }
    for(let i=0;i<14;i++){
      const u=rand()*37,v=86+rand()*17;
      oval(u,v,3+rand()*4,2.6,black);
      if(i%3===0)oval(u,v-2,1.9,.76,cool||cave?'#86dfe7':'#c8d559',-.34);
    }
    c.restore();
  }
  c.fillStyle=halo(75,53,87,'#120f1800','#120f1800','#050c128c');
  c.fillRect(0,0,150,100);
}
