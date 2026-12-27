// Natural-history vignettes for the census. All geometry is local to
// each SVG so several cards can share a page without paint-server IDs.
function deepBadge(id){
  const queen=id==='queen',rest=id==='rest',scout=id==='scout';
  const small=id==='nurse',idle=id==='standby';
  const w=queen?150:64,h=queen?64:48;
  const ink='#291711',shine='#ffe195',gold='#f5aa4f',rust='#c75328';
  const p=(d,f='none',s='none',b=1)=>`<path d="${d}" fill="${f}" stroke="${s}" stroke-width="${b}"/>`;
  const line=(d,s,b)=>p(d,'none',s,b);
  const g=(t,a)=>`<g transform="${t}">${a}</g>`;
  const dot=(x,y,a,b,c)=>`<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}" fill="${c}"/>`;
  function egg(x,y,r,k){
    return g(`translate(${x} ${y}) rotate(${r}) scale(${k})`,
      dot(0,0,6.6,3.9,'#665945')+dot(0,-.4,6.2,3.6,'#d7cba1')+
      dot(-.6,-1,5.2,2.75,'#fff9dd')+line('M-4 -1Q-1 -4 3 -2','#fff',1)+
      line('M-2 2Q1 1 2 -1M1 0l2 1','#e8d4b4',.55));
  }
  // A small fan of gongylidia, distinct from a single smooth egg.
  function food(x,y,k){
    return g(`translate(${x} ${y}) scale(${k})`,
      p('M-8 2Q-4 -6 4 -4L9 1L5 4L0 3L-4 5Z','#963e17',gold,.8)+
      line('M-5 2L-6 -3M-2 1L-2 -6M1 1L4 -5M4 1L7 -2','#f2ad43',2)+
      [[-6,-3],[-2,-6],[3,-5],[6,-2],[.2,-1]].map(([a,b])=>
        dot(a,b,2.4,2.6,'#c57f30')+dot(a,b-.55,2.2,2.1,'#ffe59c')+dot(a-.6,b-1.2,1.2,1,'#fffad6')).join(''));
  }
  function leaf(x,y,a,k){
    return g(`translate(${x} ${y}) rotate(${a}) scale(${k})`,
      p('M0 0C-9 -3 -13 -15 -5 -22Q0 -26 0 -31Q3 -26 7 -24Q4 -18 10 -18C12 -10 6 -4 0 0','#478545','#bce974',.75)+
      p('M0 0C-9 -3 -13 -15 -5 -22Q0 -26 0 -31Q-3 -17 0 0','#8bc241')+
      line('M0 2Q-3 -16 0 -29M-1 -7Q5 -10 7 -15M-1 -7L-8 -14M-1 -14L5 -20M-1 -14L-6 -20M-1 -20L2 -24','#dbed73',.93));
  }
  function ant(x,y,size,lift,stride,tilt){
    // Hind, middle and front legs on both sides with jointed tarsi.
    function legs(far){
      const steps=far?-stride:stride,k=rest?7:11;
      const stroke=(d)=>line(d,far?'#ab633b':ink,far?1.1:2.55)+
        (far?'':line(d,'#e48c43',1.35));
      return stroke(`M-4 1L${-9-steps} 5L${-18-steps} ${k+(far?-2:0)}l-4 1M0 1L${-3-steps} 7L${-2-steps*2} ${k+1}l-4 1M4 1L${8+steps} 6L${13+steps} ${k+(far?-1:1)}h4`);
    }
    const abdomen=g(`translate(-8 -.7) rotate(${tilt}) scale(${queen?'1.89 1.68':'1 1'})`,
      p('M0 1C-2 -6 -11 -9 -15 -3Q-18 2 -15 4C-10 9 -2 6 0 1','#4b2119','#eea967',.83)+
      p('M-15 -2Q-10 -10 -2 -1Q-5 4 -13 3Z',queen?'#8f3820':'#b24822')+
      p('M-14 -3Q-10 -7 -4 -3L-7 -1L-13 0Z','#df7031')+
      line('M-11 -5Q-7 -2 -12 5M-6 -4Q-2 1 -7 5','#55241a',1.15)+
      line('M-14 -2L-11 -4M-9 -4L-7 -3M-5 -3L-3 -1',shine,1));
    const thorax=g(queen?'scale(1.29 1.31)':'',
      p('M-10 0Q-8 -5 -6 -2L-4 -3Q-1 -6 2 -4L4 -6L5 -4L7 -3L8 1Q6 5 1 4L-6 1L-9 2Z','#7c2a17',gold,.85)+
      p('M-5 -2Q1 -6 6 -3L3 1L-1 -1L-4 0Z',small?gold:rust)+
      line('M-4 -2L-2 -3M1 -3L4 -3M3 2L6 0',shine,1));
    const feel=id==='transport'?'M-1 -4L-2 -10L2 -17M2 -3L6 -10L7 -14':rest?'M2 -3L9 -7L14 0M1 -4L5 -9L12 -6':
      scout?'M1 -2L3 -13L14 -19M2 -3L12 -10L20 -7':
      'M0 -3L4 -12L13 -15M2 -2L10 -9L17 -9';
    const head=g(`translate(${queen?14:12} ${lift}) rotate(${lift*5})`,
      line(feel,ink,2.15)+line(feel,gold,1.18)+
      p('M4 1L10 1L7 3L10 5Q5 6 3 3Z',ink,gold,.85)+
      p('M-5 -4Q0 -10 5 -4L6 2Q4 6 0 5Q-6 6 -6 0Z','#81301b',gold,.9)+
      p('M-5 -3Q1 -9 5 -3L3 2L0 3L-4 0Z',small?'#ef993e':rust)+
      line('M-4 -3Q-2 -6 1 -5M4 0L4 2',shine,1.25)+
      dot(1,-1,2.16,2.14,ink)+dot(1.53,-1.73,.84,.84,'#fff5c7'));
    return g(`translate(${x} ${y}) scale(${size})`,legs(true)+abdomen+thorax+legs(false)+head);
  }
  let art='';
  if(queen){
    art=dot(72,54,69,5,'#0d170f')+
      line('M4 53Q30 40 66 56T145 49M12 58Q40 47 60 53','#74482a',1.2)+
      [[111,42,-28],[128,39,27],[138,48,-42],[103,51,34],[119,53,24],[135,55,-12]].map(
        ([x,y,r])=>egg(x,y,r,1.38)).join('')+
      ant(76,32,1.81,0,2,-4)+egg(112,56,-6,1.19)+egg(127,46,-41,1.2);
  }else{
    const low=id==='dine'||id==='garden';
    const tilt=rest?-19:idle?2:low?16:9;
    const lift=low?4:scout?-3:idle?-2:rest?2:-1;
    art=dot(30,41,26,2.3,'#0d170f');
    if(id==='harvest'){
      art+=line('M57 43Q48 27 58 5','#b9cf62',1.8)+
        leaf(53,27,-19,.78)+leaf(53,33,19,.47);
    }else if(id==='transport'){
      art+=leaf(49,28,8,.79);
    }else if(id==='build'){
      art+=line('M34 10L49 28L59 37M43 20L57 14','#6c331c',5.3)+
        line('M34 9L49 27L59 36M43 20L57 13','#c88b50',3.9)+
        line('M35 8L44 19L56 12M47 23L56 33','#ffe2a1',1.14)+
        dot(34,9,2.4,2.1,'#f4cc80');
    }else if(id==='scout'){
      art+=leaf(15,39,-19,.68)+leaf(11,39,28,.54);
    }else if(rest){
      art+=p('M5 39Q18 24 32 35T61 33Q46 50 5 39','#42633f','#91aa61',.84);
    }
    art+=ant(small?30:27,rest?31:28,small ? .79 : rest ? .88 : 1,lift,rest?0:scout?3.4:idle?1:2.6,tilt);
    if(id==='water'){
      art+=p('M48 28Q47 23 55 13C55 19 65 21 61 30C58 37 47 34 48 28','#359fae','#a9faff',1.2)+
        p('M50 27Q55 31 61 26Q59 34 52 32Z','#6ee4dc')+
        line('M50 26Q50 23 54 20M56 31L58 30','#efffff',1.75);
    }else if(id==='brood'){
      art+=egg(53,27,-44,1.28);
    }else if(id==='clean'){
      art+=p('M47 27L54 18L59 19L56 23L62 25L61 31L55 35L49 32Z','#934729','#eabb73',1.2)+
        p('M47 27L54 19L56 23L62 25L58 28L54 25Z','#db8644')+
        line('M48 28L58 29L60 25M52 28L55 34','#f4d393',1.1);
    }else if(small){
      art+=food(53,27,.96);
    }else if(id==='garden'){
      art+=leaf(52,40,16,.51)+food(50,37,1.01)+food(57,40,.58);
    }else if(id==='dine'){
      art+=food(49,39,.66);
    }
  }
  return `<svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" stroke-linejoin="round" stroke-linecap="round">${art}</svg>`;
}
