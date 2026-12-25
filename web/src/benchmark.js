// Render-only test. No worker or simulation is started. Sample the previous
// submission's interval at the next animation callback, including the final one.
function runBenchmark({api,canvas,backend,submit,params}){
  const smoke=params.get('benchmark')==='smoke';
  const [width,height,warmup,seconds,repeats]=smoke?[960,540,1.5,6,1]:[1920,1080,15,60,3];
  canvas.width=width;canvas.height=height;
  canvas.setAttribute('aria-label','1,000 miniature workers on a scripted camera route');
  document.body.classList.add('testing');
  $('benchmark').hidden=false;
  const status=$('benchStatus'),save=$('benchSave');
  const label=backend+' · '+width+' × '+height+(smoke?' · Smoke test':'');
  if(params.get('benchmark')==='frame'){
    const time=Math.min(60,Math.max(0,Number(params.get('time'))||0));
    const counts=submit(api.benchmark(time));
    $('message').hidden=true;
    status.textContent=label+'\n'+time+' s · '+(counts[3]+counts[4])+' drawn · H hides controls';
    addEventListener('keydown',event=>{
      if(event.key.toLowerCase()==='h')$('benchmark').hidden=!$('benchmark').hidden;
    });
    return;
  }
  const result={
    build:'/*BENCHMARK_BUILD*/', browser:navigator.userAgent, backend, width, height,
    seed:2027, workers:1000, tracked:1, warmup, seconds, smoke,
    gpuMs:null, simulationMs:null, snapshotAgeMs:null, runs:[],
  };
  const round=x=>Math.round(x*100)/100;
  const summary=values=>{
    values.sort((a,b)=>a-b);
    const at=q=>round(values[Math.ceil(values.length*q)-1]);
    return {min:round(values[0]),mean:round(values.reduce((a,b)=>a+b,0)/values.length),
      p50:at(.5),p95:at(.95),p99:at(.99),max:at(1)};
  };
  let start=null,last=null,warming=true,samples=[],updated=-Infinity;
  function interrupted(){
    if(document.hidden){
      status.textContent=label+'\nInterrupted. Reload to restart the test.';
      cancelAnimationFrame(request);
    }
  }
  function finish(){
    const intervals=samples.map(s=>s.intervalMs);
    const run={
      frames:samples.length, fps:round(1000*samples.length/intervals.reduce((a,b)=>a+b,0)),
      elapsedMs:round(intervals.reduce((a,b)=>a+b,0)),
      over16_7ms:intervals.filter(v=>v>16.7).length,
      wideMin:Math.min(...samples.filter(s=>s.time<10).map(s=>s.drawn)),
    };
    for(const metric of ['intervalMs','mainMs','rustMs','submitMs','drawn','detailed','low','drawCalls','uploadBytes']){
      run[metric]=summary(samples.map(s=>s[metric]));
    }
    result.runs.push(run);
    if(result.runs.length===repeats){
      document.removeEventListener('visibilitychange',interrupted);
      status.textContent=label+'\n'+result.runs.map((r,i)=>
        'Run '+(i+1)+'   '+r.fps+' fps   ·   p95 '+r.intervalMs.p95+' ms').join('\n');
      save.href=URL.createObjectURL(new Blob([JSON.stringify(result,null,2)],{type:'application/json'}));
      save.hidden=false;
      return true;
    }
    samples=[];
    return false;
  }
  function paint(){
    let now=performance.now();
    if(start===null)start=now;
    if(samples.length)samples.at(-1).intervalMs=now-last;
    let elapsed=(now-start)/1000;
    if(elapsed>=(warming?warmup:seconds)){
      if(!warming&&finish())return;
      warming=false;
      elapsed=0;now=start=performance.now();
    }
    const time=60*elapsed/(warming?warmup:seconds);
    const before=performance.now();
    const ptr=api.benchmark(time);
    const built=performance.now();
    const counts=submit(ptr);
    const sent=performance.now();
    const detailed=counts[3],low=counts[4],drawn=detailed+low;
    if(!result.firstSubmitMs){
      result.firstSubmitMs=round(sent);
      result.firstFrameCpuMs=round(sent-before);
      $('message').hidden=true;
    }
    if(time<10&&drawn!==1000)throw Error('Wide shot submitted '+drawn+' of 1,000 workers');
    if(!warming){
      // Each opaque batch draws to sun and scene. Sprites only draw to scene.
      // One final fullscreen lens draw. Synthetic traffic has no wing passes.
      const drawCalls=2*counts.reduce((n,c)=>n+Number(c>0),0);
      const uploadBytes=64*counts.reduce((a,b)=>a+b,0);
      samples.push({time,drawn,detailed,low,drawCalls,uploadBytes,
        rustMs:built-before,submitMs:sent-built,mainMs:sent-before});
    }
    if(now-updated>=500){
      const phase=warming?'Warm-up':'Run '+(result.runs.length+1)+' / '+repeats;
      status.textContent=label+'\n'+phase+' · '+Math.ceil((warming?warmup:seconds)-elapsed)+' s left\n'+
        drawn+' drawn · '+detailed+' detailed';
      updated=now;
    }
    last=now;
    request=requestAnimationFrame(paint);
  }
  document.addEventListener('visibilitychange',interrupted);
  let request=requestAnimationFrame(paint);
}
