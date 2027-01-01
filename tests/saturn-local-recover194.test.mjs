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

test('group independent failures without storing sensitive wording or implying a common cause',()=>{
 const {read,view}=session();
 read('network private error');read('offline','xag');
 assert.match(view('what next'),/connection.*2 separate requests.*gold price.*silver price.*shared cause/i);
 assert.match(view('show shared reading problems'),/connection.*2 separate requests/);
 assert.doesNotMatch(view('show reading history for xauusd'),/silver|private/i);
 assert.match(view('show reading history for gold or silver'),/Name one market/);
 assert.match(view('show repeated reading problems for gold'),/No matching/);
});
test('retry chains count once, with successful recovery distinct from a new reading',()=>{
 const {read,say,view}=session();
 read('offline');
 assert.equal(say('try again').ask,'private wording');
 read(null,'xau','price',true);
 assert.match(view('show reading history'),/connection → success/);
 assert.match(view('show recovered readings'),/succeeded on retry/);
 assert.match(view('show repeated reading problems'),/No matching/);
 read('offline','xag');read(null,'xag');
 assert.match(view('show recovered readings for silver'),/later request succeeded/);
 read('access denied','xag');
 assert.match(view('show reading changes'),/silver price.*connection → success → access/i);
 assert.match(view('show unresolved readings'),/silver price.*access/i);
 assert.doesNotMatch(view('show recovered readings'),/silver/i);
});
test('scope recovery to the same market and topic, keep mute separate from clearing',()=>{
 const {read,view}=session();
 read('stale');read(null,'xau','trend');
 assert.match(view('show unresolved readings'),/gold price.*freshness/i);
 assert.match(view('show recovered readings'),/No matching/);
 view('mute reading warnings');read('stale');
 assert.doesNotMatch(view('what next'),/separate requests/);
 view('resume reading warnings');read('stale');
 assert.match(view('what next'),/3 separate requests/);
 view('clear reading history?');
 assert.match(view('show reading problems'),/freshness/);
 view('clear reading history');
 assert.match(view('show reading history'),/No matching/);
});
test('bound memory by capacity, clock, session and known reading type',()=>{
 const {read,view,t,set}=session();
 read('offline','xag');
 for(let i=0;i<24;i++)read(null);
 assert.doesNotMatch(view('show reading history'),/silver/i);
 set(601000);
 assert.match(view('show reading history'),/No matching/);
 read('offline');set(600000);
 assert.match(view('show reading history'),/No matching/);
 read('offline','private');read('offline','xau','private');
 assert.match(view('show reading history'),/No matching/);
 read('network');t.reset();
 assert.match(view('show reading history'),/No matching/);
});
test('a recovery reply still clears old comparison rows when replay is disabled',()=>{
 const {t}=session(),rows='1. Indigo\n2. Amber\n3. Jade';
 t.hear();
 assert.match(t.rewrite('compare first and second',rows).text,/Indigo.*Amber/s);
 t.hear();
 t.rewrite('show reading history',rows,{replayAllowed:false});
 t.hear();
 assert.doesNotMatch(t.rewrite('repeat the current pair','')?.text||'',/Indigo|Amber/);
});
