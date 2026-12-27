import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=['layout','world','trace','memory'].map(n=>
  readFileSync(new URL('./src/deep-'+n+'.js',import.meta.url),'utf8')).join('\n');
const {deepMemory,deepResume}=new Function(source+'\nreturn {deepMemory,deepResume}')();

// Created by the pre-atlas sustain adapter. The display must be derivable
// from orders already in this save, without a new field or ledger change.
const historical='{"version":1,"mode":"rangeSustain","seed":2027,"manual":false,"time":121,"orders":[[0,"reserve"],[60,"share"],[60,"reserve"],[121,"triage"],[121,"share"]],"view":{"ant":0,"room":-1,"inside":false,"branch":"diner","following":false,"wide":false},"state":3036929053,"check":93997025}';
const game=deepMemory({mode:'rangeSustain'}),w=game.world,h=w.history;
function advance(t){while(w.time<t)w.tick()}
function inspect(){
  const gardens=w.rooms.filter(r=>r.type==='garden'&&r.open);
  const waiting=w.rooms.filter(r=>r.hungrySince!=null).sort((a,b)=>a.hungrySince-b.hungrySince);
  const free=gardens.reduce((sum,r)=>sum+r.stock-r.reserved,0);
  const available=gardens.reduce((sum,r)=>sum+Math.max(0,r.stock-r.reserved-4),0);
  assert.deepEqual(h.current(),{t:w.time,population:w.ants.length,delivered:w.stats.delivered,
    adultMeals:w.stats.adultMeals,broodMeals:w.stats.meals,tired:w.stats.tired,
    hungry:waiting.length,oldest:waiting[0]?.id??-1,wait:waiting.length?w.time-waiting[0].hungrySince:0,
    free,protectedCount:free-available,dining:w.stats.dining,reserve:w.reserveBrood});
  if(w.time%60===0)assert.deepEqual(h.samples.at(-1),h.current());
}
inspect();
assert.equal(h.current().oldest,-1);
assert(w.setReserveBrood(true));
assert(!w.setReserveBrood(true));
assert(!w.setReserveBrood('false'));
inspect();
advance(59);inspect();assert.equal(h.samples.length,1);
advance(60);inspect();
assert(w.setReserveBrood(false));inspect();
assert(w.setReserveBrood(true));inspect();
advance(120);inspect();
advance(121);assert(w.care(true));assert(w.setReserveBrood(false));inspect();
assert.deepEqual(h.samples.map(x=>[x.t,x.reserve]),[[0,true],[60,true],[120,true]]);
assert.deepEqual(h.orders,[{t:0,reserve:true},{t:60,reserve:false},{t:60,reserve:true},{t:121,reserve:false}]);
assert.equal(game.save({branch:'diner'}),historical);
function compare(raw){
  const resumed=deepResume(raw),rebuilt=resumed.world.history;
  assert.deepEqual(rebuilt.orders,h.orders);
  assert.deepEqual(rebuilt.samples,h.samples);
  assert.deepEqual(rebuilt.current(),h.current());
  assert.equal(resumed.save(resumed.view),raw);
}
compare(historical);
assert.equal(deepMemory({mode:'rangeQueen'}).world.history,undefined);
const rain=deepMemory({mode:'rainSustain',seed:77});
assert.equal(rain.world.history.samples[0].t,0);
for(let i=0;i<514;i++)assert(rain.world.setReserveBrood(i%2===0));
assert.equal(rain.world.history.samples.length,1);
assert.equal(rain.world.history.orders.length,512);
assert.throws(()=>rain.save(),/Too many orders/);
if(process.argv.includes('--long')){
  advance(1260);inspect();
  assert.deepEqual(h.samples.map(s=>s.t),Array.from({length:21},(_,i)=>60*(i+1)));
  assert(w.setReserveBrood(true));inspect();
  assert.equal(h.samples.length,21);
  compare(game.save());
}
console.log('Feeding history, paused orders and byte-identical replay passed.');
