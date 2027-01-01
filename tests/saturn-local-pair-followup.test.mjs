import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const S=require('../assets/saturn-talk.js'),desk=require('../assets/pet-desk.js'),tasks=require('../assets/pet-tasks.js');
function fixture(){
 let time=1000;
 const t=S.create({desk,now:()=>time});
 const record=(q,market,intent='trend')=>{t.hear();t.did(q,'read',{intent,market});};
 const ask=q=>{t.hear();return t.rewrite(q);};
 return {t,record,ask,expire(){time+=300000;}};
}
test('an adjacent pair becomes one canonical desk comparison without earlier wording',()=>{
 const {record,ask}=fixture();
 record('private text about gold','xau');
 record('trend on silver','xag');
 const r=ask('compare them');
 assert.equal(r.ask,'gold versus silver');
 assert.doesNotMatch(r.note,/private/);
 assert.equal(tasks.plan(r.ask),null);
 assert.deepEqual(desk.parse(r.ask),{intent:'versus',market:'xau',other:'xag'});
});
test('an incomplete comparison accepts a single market answer',()=>{
 const {record,ask}=fixture();
 record('gold price','xau','price');
 assert.match(ask('compare those two').text,/other market/);
 assert.equal(ask('silver').ask,'gold versus silver');
});
test('ordinal references keep the original order across follow-up readings',()=>{
 const {t,ask}=fixture();
 t.hear();t.did('gold versus silver','read',{intent:'versus',market:'xau',other:'xag'});
 const first=ask('trend for the first one');
 assert.equal(first.ask,'trend on gold');
 t.did(first.ask,'read',{intent:'trend',market:'xau'});
 const second=ask('levels for the second one');
 assert.equal(second.ask,'levels for silver');
 t.did(second.ask,'read',{intent:'levels',market:'xag'});
 assert.equal(ask('what about the other market').ask,'levels for gold');
});
test('duplicates, expired pairs, intervening commands and mixed requests never repeat a comparison',()=>{
 for(const mode of ['duplicate','expired','action','mixed','reset','negated']){
  const {t,record,ask,expire}=fixture();
  record('gold price','xau','price');
  record('trend on silver','xag');
  if(mode==='expired')expire();
  if(mode==='action'){t.hear();t.did('set an alert on gold','do');}
  if(mode==='reset')t.reset();
  const q={mixed:'compare them and place an order',negated:'do not compare them',duplicate:'compare it with silver'}[mode]||'compare them';
  assert.equal(ask(q)?.ask,undefined,mode);
 }
});
