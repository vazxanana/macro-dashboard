import test from 'node:test';
import assert from 'node:assert/strict';
import map from '../assets/saturn-market.js';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {historyPage} from './helpers/setupHistory55.mjs';
import tasks from '../assets/pet-tasks.js';
function fixture(){
 const p=historyPage();p.state.market='btc';
 p.bars.splice(0,p.bars.length,...Array.from({length:60},(_,i)=>({time:1700000000+i*3600,open:10,close:10,high:11,low:9,
   ...({52:{open:12,close:11,high:15,low:10},54:{close:9},55:{open:8,close:9,high:10,low:5},57:{close:11},58:{low:7,open:9,close:10}})[i]})));
 p.direct=q=>tasks.run(tasks.directDrawing(q,p.env),p.env);
 return p;
}
for(const q of ['mark it','draw that','mark that setup','mark the retest candle','draw that one','show the confirmation candle']){
 test(q+' binds to the confirmed setup and draws exactly once',async t=>{
  const old=globalThis.AureumSaturnMap;globalThis.AureumSaturnMap=map;t.after(()=>{globalThis.AureumSaturnMap=old;});
  const p=fixture();
  assert.match((await p.ask('show a trade opportunity')).text,/mark that setup.*to draw the zone/);
  const r=await p.direct(q);assert.ok(r.ok,r.text);assert.equal(p.layers.length,1);
  assert.doesNotMatch(r.text,/approve drawing/);assert.match(r.text,/demand 5 to 8/);
  assert.ok((await p.direct('undo Saturn drawing')).ok);assert.equal(p.layers.length,0);
  assert.equal((await p.direct(q)).ok,false);
 });
}
test('a different setup cannot use a pending request',async()=>{
 for(const change of [p=>p.state.market='eth',p=>p.bars[58].low=4,p=>p.setNow(999999999)]){
  const p=fixture();await p.ask('show a trade opportunity');
  const step=tasks.directDrawing('draw that',p.env);
  change(p);assert.equal((await tasks.run(step,p.env)).ok,false);assert.equal(p.layers.length,0);
 }
});
for(const q of ['mark supply then mark demand','draw a trend line from high six candles ago to low two candles ago',
  'draw a rectangle','draw fibonacci over 50 candles','draw fibonacci extension','mark highs','mark lows']){
 test(q+' requires one undo and no confirmation',async()=>{
  const p=fixture(),r=await p.direct(q);assert.ok(r.ok,r.text);assert.equal(p.layers.length,1);
  if(q==='mark highs'||q==='mark lows'){
    p.paint();const strokes=p.ops.filter(row=>row[0]==='lineTo');
    assert.equal(strokes.length,1);assert.equal(strokes[0][2],q==='mark highs'?85:95);
  }
  await p.direct('undo Saturn drawing');assert.equal(p.layers.length,0);
 });
}
test('stop and timeout unlock reads even with an unresponsive transport',async()=>{
 const source=readFileSync(new URL('../assets/global-companion.js',import.meta.url),'utf8');
 for(const reason of ['stop','timeout']){
  let timer,cancelled=0,resolve;
  const ctx={setTimeout(fn){timer=fn;return fn;},clearTimeout(){timer=null;},status:{},stop:{hidden:true},planning:null};
  const api=vm.runInNewContext(source.slice(source.indexOf(' let activeStop=null;'),source.indexOf(' function runChartTask('))+';({stopActive,interruptibleRead})',ctx);
  const pending=api.interruptibleRead(new Promise(r=>{resolve=r;}),50,()=>cancelled++);
  assert.equal(ctx.stop.hidden,false);
  if(reason==='stop')assert.equal(api.stopActive(),true);else timer();
  assert.equal((await pending).reason,reason);resolve('late result');
  assert.equal(timer,null);assert.equal(cancelled,1);assert.ok(ctx.stop.hidden);
  assert.equal((await api.interruptibleRead(Promise.resolve(12),100)).value,12);
 }
});
test('chart and settings menus clear only Saturn marks and preserve unsent drafts',()=>{
 const source=readFileSync(new URL('../assets/global-companion.js',import.meta.url),'utf8');
 const element=(_tag,_style,textContent)=>({textContent,children:[],setAttribute(){},focus(){},classList:{add(){},remove(){}},
  append(x){this.children.push(x)},prepend(x){this.children.unshift(x)},replaceChildren(...xs){this.children=xs},click(){this.onclick()}});
 const sent=[],ctx={element,chartPage:true,window:{AureumSaturnMap:{}},conversationTools:element(),shortcuts:element(),
  busy:false,disposed:false,identityReady:true,input:{value:'draft',focus(){}},options:{open:true},localOnly:{checked:false},status:{},ask:q=>sent.push(q)};
 vm.runInNewContext(source.slice(source.indexOf(' if(chartPage&&window.AureumSaturnMap){'),source.indexOf(' const nextIdea=')),ctx);
 const button=ctx.conversationTools.children.find(x=>x.textContent==='Clear Saturn marks');
 button.click();assert.equal(ctx.input.value,'draft');assert.deepEqual(sent,[]);
 ctx.input.value='';ctx.localOnly.checked=true;button.click();assert.deepEqual(sent,[]);
 ctx.localOnly.checked=false;button.click();
 const pick=label=>ctx.shortcuts.children.find(x=>x.textContent===label).click();
 pick('Mark chart');pick('Clear Saturn marks');pick('Mark chart');pick('Undo drawing');
 assert.deepEqual(sent,['clear Saturn drawings','clear Saturn drawings','undo Saturn drawing']);
});
