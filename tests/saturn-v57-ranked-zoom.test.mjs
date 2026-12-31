import {test} from 'node:test';
import assert from 'node:assert/strict';
import {historyPage} from './helpers/setupHistory55.mjs';

async function pair(side){
 const p=historyPage();
 const scale=p.cx.chart.timeScale(),initial={from:35.5,to:165.25},writes=[];
 let visible={...initial};
 scale.getVisibleLogicalRange=()=>({...visible});
 scale.setVisibleLogicalRange=r=>{visible={...r};writes.push({...r});};
 assert.equal((await p.ask('highlight the previous two '+side+' retests')).ok,true);
 assert.equal((await p.ask('approve drawing')).ok,true);
 return {...p,initial,writes,view:scale.getVisibleLogicalRange};
}

for(const [side,criterion,marker,range,reason] of [
 ['supply','biggest move',1,{from:175,to:189},/supply.*high 15.*bearish.*11/i],
 ['supply','largest drop',1,{from:175,to:189},/supply.*high 15.*bearish.*11/i],
 ['supply','smallest move',2,{from:187,to:200},/supply.*high 13.*bearish.*10/i],
 ['demand','largest rise',2,{from:178,to:192},/demand.*low 5.*bullish.*9/i]
]) test('Direct ranked zoom for '+criterion+' sets the selected retest and preserves the original view',async()=>{
 const p=await pair(side),layer=p.layers[0];
 const result=await p.ask('zoom to the retest with the '+criterion+' after one candle');
 assert.equal(result.ok,true,result.text);
 assert.match(result.text,new RegExp('marker '+marker+'\\b','i'));
 assert.deepEqual(p.writes,[range]);
 assert.match((await p.ask('why did it qualify')).text,reason);
 assert.equal((await p.ask('restore my chart view')).ok,true);
 assert.deepEqual(p.view(),p.initial);
 assert.equal(p.layers.length,1);
 assert.equal(p.layers[0],layer);
});

for(const [question,reason] of [
 ['biggest move after twenty candles',/not enough|pending|insufficient/i],
 ['largest rise after one candle',/no .*rise|none .*rose/i],
 ['biggest move after five candles',/tie|choose a marker/i]
]) test('Direct ranked zoom leaves the view untouched for '+question,async()=>{
 const p=await pair('supply');
 const result=await p.ask('zoom to the retest with the '+question);
 assert.match(result.text,reason);
 assert.deepEqual(p.writes,[]);
 assert.deepEqual(p.view(),p.initial);
});
