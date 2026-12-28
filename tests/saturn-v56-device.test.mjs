import {test} from 'node:test';
import assert from 'node:assert/strict';
import {historyPage} from './helpers/setupHistory55.mjs';

const save='remember this comparison on this device',run='run my saved comparison';
const forget='forget my saved comparison',local='remember this comparison';
function device(){
 const store={value:null,reject:null,writes:[]};
 function prefs(mode,settings){
  if(mode===store.reject)return false;
  if(mode==='read')return structuredClone(store.value);
  if(mode!=='save'&&mode!=='clear')throw Error('Unexpected storage operation '+mode);
  store.writes.push(mode);
  store.value=mode==='save'?JSON.parse(JSON.stringify(settings)):null;
  return true;
 }
 store.page=()=>{
  const p=historyPage();
  p.env.retestPrefs=prefs;
  return p;
 };
 store.review=async()=>{
  const p=store.page();
  const r=await p.ask('compare both retests');
  assert.equal(r.ok,true,r.text);
  return p;
 };
 return store;
}

test('explicit device save stores only settings and reruns the calculation on a new page',async()=>{
 const d=device(),p=await d.review();
 const saved=await p.ask(save);
 assert.equal(saved.ok,true,saved.text);
 assert.deepEqual(d.writes,['save']);
 assert.equal(d.value.count,100);
 assert.equal(d.value.horizon,5);
 for(const [key,value] of Object.entries(d.value)){
  assert.ok(['count','skip','side','split','aggregate','horizon','metric','exclude'].includes(key),key);
  assert.ok(value===null||['number','string','boolean'].includes(typeof value));
 }
 const next=d.page();
 next.setNow(75000);
 for(const bar of next.bars)if(bar.high===13)bar.high=11;
 const result=await next.ask(run);
 assert.equal(result.ok,true,result.text);
 assert.match(result.text,/Supply .*unchanged 5\b/i);
 assert.equal(next.layers.length,0);
 assert.deepEqual(d.writes,['save']);
});
test('forget on a fresh page clears device memory for later pages',async()=>{
 const d=device(),p=await d.review();
 assert.equal((await p.ask(save)).ok,true);
 const next=d.page();
 assert.equal((await next.ask(forget)).ok,true);
 assert.equal(d.value,null);
 assert.equal((await next.ask(run)).ok,false);
 assert.equal((await d.page().ask(run)).ok,false);
});
test('plain save stays on this page even when device storage is available',async()=>{
 const d=device(),p=await d.review();
 assert.equal((await p.ask(local)).ok,true);
 assert.equal((await p.ask(run)).ok,true);
 assert.equal((await d.page().ask(run)).ok,false);
 assert.deepEqual(d.writes,[]);
});
test('explicitly promote the same page settings to device storage',async()=>{
 const d=device(),p=await d.review();
 assert.equal((await p.ask(local)).ok,true);
 assert.equal((await p.ask(save)).ok,true);
 assert.deepEqual(d.writes,['save']);
 assert.equal((await d.page().ask(run)).ok,true);
});
for(const mode of ['read','save','clear'])test('storage rejection is reported for '+mode,async()=>{
 const d=device(),p=await d.review();
 if(mode!=='save')assert.equal((await p.ask(save)).ok,true);
 const before=structuredClone(d.value);
 d.reject=mode;
 const current=mode==='save'?p:d.page();
 const result=await current.ask(mode==='save'?save:mode==='clear'?forget:run);
 assert.equal(result.ok,false,result.text);
 assert.deepEqual(d.value,before);
 assert.equal(current.layers.length,0);
});
for(const [event,change] of [
 ['expiry',p=>p.setNow(31000)],
 ['clock reversal',p=>p.setNow(999)],
 ['replay',p=>p.cx.replay=()=>true],
 ['changed chart',p=>p.state.activeChart++],
 ['earlier revision',p=>p.bars[81].high++],
 ['recent revision',p=>p.bars[193].high++]
])test('no device writes after '+event,async()=>{
 const d=device(),p=await d.review();
 change(p);
 assert.equal((await p.ask(save)).ok,false);
 assert.deepEqual(d.writes,[]);
 assert.equal((await d.page().ask(run)).ok,false);
});
