// All voices share one stereo noise buffer. Web Audio handles filtering, mixing
// and envelopes, so the render loop never synthesizes individual audio samples.
function forestAudio() {
  let ctx, noise, master, water, air;
  let enabled=false, pulse, sleep, followed;
  let lastMix=-1, nextGust=0, nextRipple=0, nextLeaf=0;
  const random=(lo,hi)=>lo+Math.random()*(hi-lo);
  const gain=(destination,value)=>{
    const node=ctx.createGain();
    node.gain.value=value;
    node.connect(destination);
    return node;
  };

  // A continuous band or a single transient. Detuning the continuous streams
  // and varying the accents independently keeps the forest from marching in time.
  function band(bus,hz,q,level,rate,when=0,attack=0,length=0) {
    const source=ctx.createBufferSource(),filter=ctx.createBiquadFilter();
    const volume=gain(bus,length?0:level);
    source.buffer=noise;
    source.loop=true;
    source.playbackRate.value=rate;
    filter.type='bandpass';
    filter.frequency.value=hz;
    filter.Q.value=q;
    source.connect(filter).connect(volume);
    if(length){
      volume.gain.setValueAtTime(0,when);
      volume.gain.linearRampToValueAtTime(level,when+attack);
      volume.gain.exponentialRampToValueAtTime(.00001,when+length);
      source.onended=()=>{source.disconnect();filter.disconnect();volume.disconnect()};
    }
    source.start(when,random(0,noise.duration));
    if(length)source.stop(when+length);
  }

  function create() {
    ctx=new AudioContext();
    master=gain(ctx.destination,0);
    water=gain(master,.7);
    air=gain(master,.8);
    noise=ctx.createBuffer(2,Math.round(ctx.sampleRate*3.7),ctx.sampleRate);
    for(let channel=0;channel<2;channel++){
      const data=noise.getChannelData(channel);
      for(let i=0;i<data.length;i++)data[i]=random(-1,1);
    }
    band(water,470,.9,.094,.76);
    band(water,1860,1.3,.035,1.06);
    band(air,290,.84,.063,.58);
    band(air,3830,1.1,.009,.96);
  }

  function weather() {
    const now=ctx.currentTime;
    if(now>=nextRipple){
      nextRipple=now+random(.2,1.35);
      const count=Math.floor(random(1,4));
      for(let i=0;i<count;i++){
        band(water,random(660,2700),random(3,7),random(.046,.12),
          1,now+i*random(.041,.09),.009,random(.10,.30));
      }
    }
    if(now>=nextGust){
      nextGust=now+random(4,16);
      const span=random(1.8,5);
      band(air,random(580,1100),.93,.075,.69,now,span*.36,span);
      for(let i=0;i<6;i++){
        band(air,random(2300,5300),1.4,random(.007,.024),
          .85,now+random(0,span*.67),random(.04,.14),random(.24,.78));
      }
    }
  }

  async function wake(){
    clearTimeout(sleep);
    // Some browsers leave resume pending when no output device is available.
    // Let the sound button recover even on a headless display.
    let timer;
    try{
      await Promise.race([ctx.resume(),new Promise((_,reject)=>{
        timer=setTimeout(()=>reject(Error('Audio output unavailable')),3500);
      })]);
    }finally{clearTimeout(timer)}
    if(!enabled||document.hidden)return;
    master.gain.setTargetAtTime(.75,ctx.currentTime,.12);
    clearInterval(pulse);
    weather();
    pulse=setInterval(weather,180);
  }
  function rest(){
    clearInterval(pulse);
    clearTimeout(sleep);
    followed=null;
    if(!ctx)return;
    master.gain.setTargetAtTime(0,ctx.currentTime,.013);
    const suspend=()=>ctx.suspend().catch(()=>{});
    if(document.hidden)suspend();
    else sleep=setTimeout(suspend,120);
  }
  function disable(){
    enabled=false;
    rest();
  }
  document.addEventListener('visibilitychange',()=>{
    if(!enabled)return;
    if(document.hidden)rest();
    else wake().catch(disable);
  });

  function leaf(delivery){
    const now=ctx.currentTime;
    if(now<nextLeaf)return;
    nextLeaf=now+1.4;
    if(delivery){
      band(master,1490,1,.15,.91,now,.038,.32);
      band(master,3350,.88,.055,1,now+.071,.023,.21);
    }else{
      band(master,random(3400,4800),1.2,.18,.93,now,.003,.070);
      band(master,random(1650,2300),1,.23,1,now+.058,.004,.12);
    }
  }

  function update(frame,side,selected,camera,paused){
    if(!enabled||document.hidden||ctx.state!=='running')return;
    // Distance to the creek at the camera's point of focus, in body lengths.
    const focus=camera[15],time=camera[11];
    if(ctx.currentTime-lastMix>.2){
      lastMix=ctx.currentTime;
      const shore=Math.abs(camera[2]+camera[14]*focus);
      const near=1/(1+(shore/10)**2+(focus/30)**2);
      // The cutaway has its own local origin. Muffle the distant creek.
      const underground=camera[7]<0;
      water.gain.setTargetAtTime(underground ? .055 : .13+.9*near,lastMix,.45);
      air.gain.setTargetAtTime(underground ? .31 : .98-.42*near,lastMix,.55);
    }
    // Keep only the current trip. A return removes its record and can clear
    // selection in the same tick, so test the old arrival before replacing it.
    if(paused||focus>10||camera[7]<0){followed=null;return}
    if(followed&&followed.side===side&&time>=followed.last&&time-followed.last<=7){
      if(followed.last<followed.end&&time>=followed.end)leaf(true);
      else if(followed.id===selected&&followed.last<followed.cut&&time>=followed.cut)leaf(false);
    }
    if(followed&&followed.side===side&&followed.id===selected&&time<followed.end){
      followed.last=time;
      return;
    }
    followed=null;
    if(!selected)return;
    // v5 snapshot, six words per shared trip. Scouts carry nothing.
    for(let i=TRIPS;i<frame.length;i+=6){
      if(frame[i]!==side||frame[i+1]!==selected||frame[i+3])continue;
      const end=frame[i+5];
      followed={side,id:selected,cut:(frame[i+4]+end)/2,end,last:time};
      break;
    }
  }
  return {
    async enable(){
      if(!ctx)create();
      enabled=true;
      try{await wake()}catch(e){disable();throw e}
    },
    disable,update
  };
}
