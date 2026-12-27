// Live side study. Keep pose and pigment on the simulation clock, including
// while paused. Retired workers keep their row in world.ants.
function deepWorkerPortrait(canvas,world,id){
  const w=canvas.clientWidth,h=canvas.clientHeight;
  if(!w||!h)return;
  const d=Math.min(2,window.devicePixelRatio||1);
  canvas.width=Math.round(w*d);canvas.height=Math.round(h*d);
  const a=world.ants[id-1];
  if(!a||a.id!==id)return;
  const c=canvas.getContext('2d'),s=Math.min(canvas.width/116,canvas.height/75);
  c.translate(canvas.width/2,canvas.height/2);c.scale(s,s);c.translate(-58,-37.5);
  c.lineCap=c.lineJoin='round';
  function path(ink,fill,line=0,stroke='#301812'){
    const p=new Path2D(ink);
    if(fill){c.fillStyle=fill;c.fill(p)}
    if(line){c.lineWidth=line;c.strokeStyle=stroke;c.stroke(p)}
  }
  function dot(x,y,r,b,color,angle=0){
    c.beginPath();c.ellipse(x,y,r,b,angle,0,Math.PI*2);c.fillStyle=color;c.fill();
  }
  function glow(x,y,r,...colors){
    const g=c.createRadialGradient(x,y,0,x,y,r);
    colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));return g;
  }
  const retired=a.retiredAt!=null,load=a.cargo,age=a.bornAt==null?90:world.time-a.bornAt;
  const folded=retired?1:Math.max(0,1-age/4);
  const work=!load&&(a.bed?.rounds.at(-1)?.arrivedAt||a.piece?.arrivedAt||
    world.time-a.lastMealAt<4||a.job==='digger'&&!a.route&&a.src?.id===a.edge&&a.wait<3);
  const gait=a.moving?Math.sin(a.stride*1.1):0;
  const drop=folded*10+(retired?0:a.tired?4:!a.moving?2:0);
  const body=40+drop-Math.abs(gait),neck=body+(work?7:load?-4:folded*2);
  const seed=a.id%5,scale=(11.6+.21*seed)/12;
  dot(58,38,58,38,glow(57,37,39,'#e6dea02b','#6cc69a10','#63837200'));
  dot(51,62,42,3.1,'#06090680');
  if(retired){c.filter='grayscale(1)';c.globalAlpha=.62}
  c.translate(55,62);c.scale(scale,scale);c.translate(-55,-62);
  const adult=Math.min(1,Math.max(0,(age-5)/85));
  function tone(baby,gold,dark){
    return 'rgb('+dark.map((x,i)=>Math.round(adult*x+(1-adult)*(gold[i]+
      (baby[i]-gold[i])*Math.max(0,1-age/9)))).join(',')+')';
  }
  const gem=tone([255,252,232],[255,228,151],[255,169,96]);
  const base=tone([249,212,168],[238,157,58],[192+seed*6,70+seed*5,31]);
  const deep=tone([179,126,85],[156,78,29],[83,23,18]);
  const pitch=tone([102,69,52],[100,43,15],[31,11,15]);
  const coat=(x,y,r)=>glow(x,y,r,gem,base,deep,pitch);
  // Two opposed tripods. Knees rise and feet land at the shared baseline.
  function legs(far){
    for(let j=0;j<3;j++){
      const t=gait*(far?-1:1)*(j===1?-1:1),side=j===0?-1:1;
      const x=46+j*5,k=[31,44,64][j]+(far?5:-2)+2*t;
      const toe=[18,42,77][j]+(far?7:-4)+5*t-(j-1)*folded*9;
      const y=body+4,bend=y-[10,8,7][j]+folded*6,foot=61-3*Math.max(0,t)-(far?2:0);
      const seg='M'+x+' '+y+'L'+k+' '+bend+'L'+toe+' '+foot;
      path(seg,null,2.5,pitch);path(seg,null,1.55,far?deep:base);
      path('M'+toe+' '+foot+'l'+(side*3)+' 1.2h'+side*3,null,1.3,far?deep:base);
      dot(k,bend,1.3,1.2,far?base:gem);
      if(!far)path('M'+k+' '+bend+'l'+((toe-k)*.6)+' '+((foot-bend)*.6),null,.65,gem);
    }
  }
  legs(true);
  c.save();c.translate(26,body-2+folded*2);c.rotate(.15+.11*gait);
  path('M-15 -1Q-9 -12 4 -10Q14 -8 13 0C10 12 -10 12 -15 -1',coat(-3,-8,18),.9,pitch);
  for(let i=-10;i<=4;i+=7){
    c.save();c.translate(i,0);c.scale(1,i===-10?.66:1);
    path('M0 -8Q-4 0 1 8',null,1.3,pitch);path('M1 -8Q-2 -3 0 2',null,.55,gem);c.restore();
  }
  dot(-3,-7,4,.8,'#fff5cdaf',-.2);c.restore();
  c.save();c.translate(0,body);
  for(const x of [39,43])dot(x,0,3.6,3.9,coat(x,-3,7));
  path('M43 0L40 -7L46 -5L46 -11L51 -6L54 -12L56 -6L61 -8Q66 -3 61 3Q50 9 43 0',coat(51,-7,14),.8,pitch);
  path('M49 -6Q47 -1 50 2M56 -6Q53 -1 57 3',null,.75,deep);
  c.restore();legs(false);
  c.save();c.translate(69,neck);c.rotate(work?.48:load?-.13:.09+folded*.32);
  path('M-10 -3Q-8 -14 3 -10Q12 -7 10 5L6 9Q-8 11 -10 -3',coat(-3,-8,19),.85,pitch);
  dot(3,-3,2.6,2.9,'#1c1010');dot(3.6,-4,1,.85,'#fff8db');
  path('M-7 -6Q-4 -10 1 -9M-6 -3L-4 -5',null,.9,'#fff5c396');
  const up=folded*12+(a.tired?5:0);
  path('M6 -6L14 '+(-19+up)+'q6 -3 11 3M7 -4L19 '+(-13+up)+'q7 -2 13 4',null,1.25,base);
  dot(25,-16+up,1.5,.8,gem,.63);dot(32,-9+up,1.5,.8,gem,.74);
  path('M6 4L17 4L14 7L18 9Q10 11 6 4',deep,.65,gem);
  c.translate(15,6);
  const n=a.cargoId%7;
  if(load==='leaf'){
    c.rotate(.12+(n-3)*.036);
    path('M0 1Q-22 -19 -9 -32Q-1 -28 3 -32L10 -30Q8 -25 15 -26Q23 -11 0 1',
      glow(-4,-28,30,'#f0ff82','#a4ce38','#3e801e','#245223'),1,'#b4ec68');
    path('M0 1Q-5 -16 1 -29M-2 -9L-10 -16M-2 -16L-10 -24M-2 -21L-7 -28M-2 -7L11 -13M-2 -13L14 -20M-2 -20L8 -26',null,.85,'#f3ff979e');
  }else if(load==='twig'){
    for(const [v,col] of [[5,'#562710'],[3.7,'#b86925'],[1,'#ffd187']])
      path('M-2 12L8 -12L12 -27M8 -11L19 -18',null,v,col);
    dot(12,-27,2,1,'#ffe0a3');dot(19,-18,1.8,1,'#efb161');
  }else if(load==='egg'||load==='water'){
    const egg=load==='egg';
    dot(7,1,egg?10:8,egg?5.6:8,egg?glow(4,-2,12,'#ffffff','#ffefdb','#d9b8a6'):
      glow(5,-2,11,'#ecffff','#67d9ff','#1d7dbe','#beffff'),-.33);
    dot(4,-2,2.5,1.2,'white',-.48);
    if(!egg)path('M9 7Q13 6 14 1',null,1.5,'#a8ffff');
  }else if(load==='waste'){
    path('M0 1L-1 -10L7 -8L10 -15L17 -10L14 -1L7 5Z','#a15139',1,'#e39357');
    path('M0 1L10 -6L14 -4M5 -3L3 -9M8 -5L11 -13',null,1.3,'#51291f');
  }else if(load==='compost'){
    dot(8,0,8,6.7,glow(6,-4,11,'#934729','#542317','#1d100b'));
    for(let j=0;j<18;j++){
      const a=j*2.4+n*.3,d=8-j*.31;
      const x=8+d*Math.cos(a),y=d*Math.sin(a);
      dot(x,y,3.2,2.9,glow(x-.7,y-1.9,4.3,'#b56736','#5a2816','#23110d'));
      if(j%3===0)dot(x,y-.59,1.89,.53,'#fdc16d',a);
    }
  }else if(load==='food'||load==='soil'){
    const food=load==='food';
    c.scale(food?.74:1,food?.74:1);
    for(const [x,y,r] of [[6,0,7],[5,-5,5],[12,-1,6],[9,4,4],[3,2,3],[8,0,3],[11,-6,3]]){
      dot(x,y,r,r*.91,food?glow(x-1,y-2,r*1.6,'#fffddf','#ffd881','#a3582b'):
        glow(x-1,y-2,r*1.6,'#febe79','#995636','#47281c'));
    }
  }
  path('M-7 0Q-2 5 3 2L0 5Q-7 5 -7 0',base,.6,pitch);
  c.restore();
}
