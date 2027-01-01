import test from 'node:test';
import assert from 'node:assert/strict';
import S from '../assets/saturn-recover.js';
import desk from '../assets/pet-desk.js';

function session(){
 let time=1000;
 const t=S.create({desk,now:()=>time});
 const read=(error,market='xau',intent='price',retry=false)=>{
  if(!retry)t.hear();
  t.did('private wording','read',{market,intent});
  t.outcome(!error,error);
 };
 const say=q=>{t.hear();return t.rewrite(q,'');};
 const view=q=>{const r=say(q);assert.equal(r?.ask,undefined);return r?.text||'';};
 return {t,read,say,view,set:n=>{time=n;}};
}
test('carry the question across market changes and the selected market across questions',()=>{
 const {read,view}=session();
 read('offline');read('offline','xag');read(null);read('access denied','xau','trend');
 assert.match(view('show reading problems'),/connection.*2 separate requests/i);
 assert.doesNotMatch(view('just gold'),/silver/i);
 assert.match(view('which came back?'),/gold price.*later request succeeded/i);
 assert.match(view("what's still failing?"),/gold trend.*access/i);
 assert.match(view('what about silver?'),/silver price.*connection/i);
 assert.match(view('across all markets'),/silver price.*gold trend/is);
 assert.match(view('which problems are shared?'),/connection.*2 separate requests/i);
 assert.match(view('what keeps happening?'),/connection.*2 separate requests/i);
 assert.match(view('what changed since then?'),/gold price.*connection → success/i);
});
test('retain changes inside a retry chain without counting it as independent requests',()=>{
 const {read,say,view,set}=session();
 read('offline');
 for(const [i,error] of ['access denied','timeout',null].entries()){
  set(2000+i*1000);
  assert.equal(say('try again').ask,'private wording');
  read(error,'xau','price',true);
 }
 assert.match(view('show reading history'),/connection → access → connection → success/);
 assert.match(view('when did it start?'),/connection.*3s ago.*access.*2s ago/s);
 assert.match(view('what keeps happening?'),/No matching/);
 read('stale');
 assert.match(view('show reading relapses'),/gold price.*freshness/i);
 assert.match(view('show the evidence'),/connection → access → connection → success/);
 assert.doesNotMatch(view('show reading problems'),/private wording/);
});
test('prioritise the widest unresolved signal, break ties by recency and omit later successes',()=>{
 const {read,view,set}=session();
 read('offline');read('offline','xag');
 set(2000);read('permission denied','xau','trend');
 assert.match(view('show reading priorities'),/connection • .*access • /s);
 set(3000);read(null);
 const pending=view('show reading priorities');
 assert.match(pending,/access • .*connection • /s);
 assert.doesNotMatch(pending,/gold price/i);
 assert.match(view('what came back and failed again?'),/No matching/);
});
test('distinguish a stated wait from no guidance, and avoid replay from a market summary',()=>{
 const {read,view,set}=session();
 read('Rate limit. Retry in 30 seconds.');
 read('429','xag');
 set(2500);
 assert.match(view('show reading waits'),/29s left.*No stated interval/s);
 set(31000);
 assert.match(view('how long should i wait?'),/Stated wait elapsed/);
 assert.match(view('try again'),/Name one market/);
 assert.match(view('repeat them'),/Name one market/);
});
test('follow-ups do not extend the original review deadline or cross a clock reversal',()=>{
 const {read,view,set}=session();
 read('offline');view('show reading history');
 set(120999);view('just gold');
 set(121000);assert.match(view('which came back'),/expired/);
 view('show reading history');set(120999);
 assert.match(view('what keeps happening'),/expired/);
 assert.match(view('show reading history'),/No matching/);
});
