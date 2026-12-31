import {test} from 'node:test';
import assert from 'node:assert/strict';
import {historyPage} from './helpers/setupHistory55.mjs';

async function rankedChart(){
 const p=historyPage();
 const scale=p.cx.chart.timeScale(),initial={from:31.5,to:142.25},writes=[];
 let visible={...initial};
 scale.getVisibleLogicalRange=()=>({...visible});
 scale.setVisibleLogicalRange=range=>{visible={...range};writes.push({...range});};
 async function ask(q){
  const r=await p.ask(q);
  assert.equal(r.ok,true,q+' — '+r.text);
  return r.text;
 }
 await ask('highlight the previous two supply retests');
 await ask('approve drawing');
 assert.match(await ask('which one had the biggest move after one candle'),/Marker 1/i);
 assert.deepEqual(writes,[]);
 return {p,ask,initial,writes,view:scale.getVisibleLogicalRange,pan:range=>{visible=range;}};
}

test('Focus the ranked winner, move to the second retest, explain it and restore the original chart',async()=>{
 const {p,ask,initial,writes,view}=await rankedChart();
 const layer=p.layers[0];
 await ask('zoom in on that one');
 assert.deepEqual(view(),{from:175,to:189});
 await ask('zoom to marker two');
 assert.deepEqual(view(),{from:187,to:200});
 assert.match(await ask('why did it qualify'),/supply.*high 13.*bearish.*at 10/i);
 await ask('restore my chart view');
 assert.deepEqual(view(),initial);
 assert.equal(writes.length,3);
 assert.equal(p.layers.length,1);
 assert.equal(p.layers[0],layer);
});

test('Restoring after a manual pan keeps the current chart view',async()=>{
 const {p,ask,writes,pan,view}=await rankedChart();
 await ask('zoom in on that one');
 const manual={from:105,to:132};
 pan(manual);
 assert.equal((await p.ask('restore my chart view')).ok,false);
 assert.deepEqual(view(),manual);
 assert.equal(writes.length,1);
});
