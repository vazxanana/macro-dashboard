import {test} from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';
import {talk35} from './helpers/talk.mjs';
import {historyPage} from './helpers/setupHistory55.mjs';

async function pair(t){
 const p=historyPage(),writes=[],plans=[];
 let view={from:38,to:160};
 const scale=p.cx.chart.timeScale();
 scale.getVisibleLogicalRange=()=>({...view});
 scale.setVisibleLogicalRange=r=>{view={...r};writes.push({...r});};
 assert.equal((await p.ask('highlight the previous two supply retests')).ok,true);
 assert.equal((await p.ask('approve drawing')).ok,true);
 const f=await talk35(false,{speechChart:()=>p.state,receipt:async q=>{
  const plan=tasks.planContext(q,p.env)||tasks.plan(q);
  plans.push(plan);
  if(!plan)return {ok:false,text:'Unknown command.'};
  return tasks.run(plan,p.env);
 }});
 t.after(()=>f.live.dispose());
 return {...p,...f,writes,plans};
}
const first={from:175,to:189},second={from:187,to:200};

for(const phrase of ['zoom to marker two sorry marker one','zoom to marker two, I meant one']){
 test('only final marker is focused for '+phrase,async t=>{
  const p=await pair(t);
  await p.voice(phrase);
  assert.deepEqual(p.writes,[first]);
  assert.match(await p.voice('why did it qualify'),/high 15/i);
  assert.equal(p.layers.length,1);
 });
}
test('spoken correction after zoom moves to first retest and restores pre-zoom range',async t=>{
 const p=await pair(t);
 await p.voice('zoom to marker two');
 assert.deepEqual(p.writes,[second]);
 await p.voice('sorry, I meant the first one');
 assert.deepEqual(p.writes,[second,first]);
 assert.match(await p.voice('why did it qualify'),/high 15/i);
 await p.voice('restore my chart view');
 assert.deepEqual(p.writes.at(-1),{from:38,to:160});
});
test('corrected voice answer breaks a tie with one chart movement',async t=>{
 const p=await pair(t);
 assert.match(await p.voice('zoom to the retest with the biggest move after five candles'),/tie/i);
 assert.deepEqual(p.writes,[]);
 await p.voice('marker two, sorry, one');
 assert.deepEqual(p.writes,[first]);
 assert.match(await p.voice('why did it qualify'),/high 15/i);
});
for(const phrase of ['zoom to marker two or marker one','zoom to marker two sorry marker one then approve drawing','zoom to marker two, I meant one and approve drawing']){
 test('no zoom or approval for '+phrase,async t=>{
  const p=await pair(t);
  const original=p.layers[0];
  await p.voice(phrase);
  assert.deepEqual(p.writes,[]);
  assert.equal(p.layers.length,1);
  assert.equal(p.layers[0],original);
  assert.ok(!p.plans.some(plan=>plan?.some(s=>s.kind==='approve')));
 });
}

test('spoken correction respects a manual pan',async t=>{
 const p=await pair(t);
 await p.voice('zoom to marker two');
 const manual={from:18,to:82};
 p.cx.chart.timeScale().setVisibleLogicalRange(manual);
 await p.voice('sorry, I meant the first one');
 assert.deepEqual(p.writes,[second,manual]);
});
test('polite ordinal request and correction preserve the original view',async t=>{
 const p=await pair(t);
 await p.voice('could you please zoom in on the second marker');
 await p.voice('I meant marker number one');
 assert.deepEqual(p.writes,[second,first]);
 await p.voice('restore my chart view');
 assert.deepEqual(p.writes.at(-1),{from:38,to:160});
});

for(const [start,finish,target,tie] of [
 ['zoom to marker two, sorry','marker one',first,false],
 ['zoom to marker two I meant','one',first,false],
 ['zoom to marker','two',second,false],
 ['marker one, sorry','two',second,true]
]) test('hold the partial marker command until the correction arrives for '+start,async t=>{
 const p=await pair(t);
 if(tie)assert.match(await p.voice('zoom to the retest with the biggest move after five candles'),/tie/i);
 const before=p.asked.length;
 assert.equal(await p.voice(start),'');
 assert.equal(p.asked.length,before);
 assert.equal(p.plans.length,before);
 assert.deepEqual(p.writes,[]);
 assert.equal(p.scheduled.has(1800),true);
 await p.voice(finish);
 assert.equal(p.asked.length,before+1);
 assert.equal(p.plans.length,before+1);
 assert.deepEqual(p.writes,[target]);
 assert.equal(p.scheduled.has(1800),false);
 assert.match(await p.voice('why did it qualify'),target===first?/high 15/i:/high 13/i);
});

test('post-zoom correction waits for the ordinal across two turns',async t=>{
 const p=await pair(t);
 await p.voice('zoom to marker two');
 assert.deepEqual(p.writes,[second]);
 assert.equal(await p.voice('sorry, I meant'),'');
 assert.equal(p.asked.length,1);
 assert.deepEqual(p.writes,[second]);
 assert.equal(p.scheduled.has(1800),true);
 await p.voice('the first one');
 assert.equal(p.asked.length,2);
 assert.deepEqual(p.writes,[second,first]);
 assert.equal(p.scheduled.has(1800),false);
 assert.match(await p.voice('why did it qualify'),/high 15/i);
});
test('three fragments focus the corrected marker only once',async t=>{
 const p=await pair(t);
 for(const fragment of ['zoom to marker','two, sorry']){
  assert.equal(await p.voice(fragment),'');
  assert.equal(p.asked.length,0);
  assert.deepEqual(p.writes,[]);
  assert.equal(p.scheduled.has(1800),true);
 }
 await p.voice('one');
 assert.equal(p.asked.length,1);
 assert.deepEqual(p.writes,[first]);
 assert.equal(p.scheduled.has(1800),false);
 assert.match(await p.voice('why did it qualify'),/high 15/i);
});

for(const [start,finish] of [
 ['zoom to marker','marker one'],
 ['zoom to marker number','marker number one'],
 ['zoom to marker two, I meant','I meant the first marker'],
 ['zoom to marker two, sorry','focus on marker one']
]) test('recover repeated speech at the pause in '+start+' / '+finish,async t=>{
 const p=await pair(t);
 await p.voice(start);
 assert.deepEqual(p.asked,[]);
 await p.voice(finish);
 assert.equal(p.asked.length,1);
 assert.deepEqual(p.writes,[first]);
});

for(const [phrase,number,answer] of [
 ['zoom to marker too',2,'yes'],
 ['zoom to marker won',1,'no, the second one']
]) test('confirm or correct a misheard marker before focusing for '+phrase,async t=>{
 const p=await pair(t);
 const prompt=await p.voice(phrase);
 assert.match(prompt,new RegExp('marker '+number+'\\b','i'));
 assert.deepEqual(p.writes,[]);
 await p.voice(answer);
 assert.deepEqual(p.writes,[second]);
 assert.match(await p.voice('why did it qualify'),/high 13/i);
});
test('a misheard tie choice requires confirmation before zoom',async t=>{
 const p=await pair(t);
 assert.match(await p.voice('zoom to the retest with the biggest move after five candles'),/tie/i);
 assert.match(await p.voice('marker too'),/marker 2\b/i);
 assert.deepEqual(p.writes,[]);
 await p.voice('yes');
 assert.deepEqual(p.writes,[second]);
 assert.match(await p.voice('why did it qualify'),/high 13/i);
});
test('a misheard number completing a split zoom waits for confirmation',async t=>{
 const p=await pair(t);
 assert.equal(await p.voice('zoom to marker'),'');
 assert.equal(p.asked.length,0);
 assert.equal(p.scheduled.has(1800),true);
 assert.match(await p.voice('too'),/marker 2\b/i);
 assert.equal(p.scheduled.has(1800),false);
 assert.deepEqual(p.writes,[]);
 await p.voice('yes');
 assert.deepEqual(p.writes,[second]);
 assert.match(await p.voice('why did it qualify'),/high 13/i);
});

test('explain an uncertain marker before confirming exactly one zoom',async t=>{
 const p=await pair(t);
 assert.match(await p.voice('zoom to marker too'),/marker 2\b/i);
 assert.deepEqual(p.writes,[]);
 assert.match(await p.voice('which one is that'),/marker 2.*supply retest/i);
 assert.deepEqual(p.writes,[]);
 await p.voice('yes');
 assert.deepEqual(p.writes,[second]);
 assert.match(await p.voice('why did it qualify'),/high 13/i);
 assert.deepEqual(p.writes,[second]);
});
