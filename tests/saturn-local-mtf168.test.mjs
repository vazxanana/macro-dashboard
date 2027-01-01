import test from 'node:test';
import assert from 'node:assert/strict';
import M from '../assets/saturn-mtf.js';

function page(sides=['supply','demand']){
 const zone=(low,high,visits)=>({low,high,time:1799900000,visits});
 const row=(f,demand,supply)=>({f,r:{relevant:{demand,supply}}});
 const d={market:'xau',price:100,fmt:String,ref:1800000000,reads:[
   row('4h',zone(90,98,2),zone(103,105,3)),
   row('1h',zone(95,99,2),zone(100,103,0)),
   row('15m',zone(95,100,1),zone(105,112,1))
 ]};
 let prev;
 const ask=q=>{
  const req=M.zoneLensQuestion(q,prev);
  assert.ok(req,q);
  const r=M.zoneLens(d,sides,prev,req);
  if(r.ok)prev=r.lens;
  return r;
 };
 return {ask,d,focus:()=>prev.focus};
}
test('correct timeframe filters and side on the same recorded comparison',()=>{
 const p=page();
 assert.match(p.ask('rank demand zones by width').text,/H4 demand.*M15 demand.*H1 demand/s);
 assert.match(p.ask('just aitch one and fifteen minutes').text,/M15 demand.*H1 demand/s);
 assert.doesNotMatch(p.ask('use supply instead').text,/H4 supply/);
 assert.match(p.ask('reverse the order').text,/H1 supply.*M15 supply/s);
 assert.match(p.ask('undo ranking change').text,/M15 supply.*H1 supply/s);
 assert.match(p.ask('include H4').text,/H4 supply/);
});
test('visit ties require a concrete selection and preserve position on invalid navigation',()=>{
 const p=page();
 assert.match(p.ask('which demand zone has the most visits?').text,/Tied leaders • H4 demand, H1 demand/);
 assert.equal(p.ask('preview the selected zone').ok,false);
 assert.match(p.ask('select the second zone').text,/H1 demand/);
 assert.match(p.ask('show next zone').text,/M15 demand/);
 assert.equal(p.ask('show next zone').ok,false);
 assert.equal(p.focus(),'15m');
});
test('missing, delayed and out-of-scope zones never substitute another feed',()=>{
 const p=page(['demand']);
 p.d.reads[0].r.delayed=true;
 p.d.reads[1].r.short=12;
 assert.match(p.ask('rank zones by distance').text,/M15 demand.*inside.*H4 • delayed.*H1 • insufficient/s);
 assert.equal(p.ask('use supply instead').ok,false);
 assert.equal(p.ask('just daily').ok,false);
 assert.equal(p.ask('exclude M15').ok,false);
 assert.equal(p.focus(),'15m');
});
test('a question or mixed command cannot authorize a fresh drawing preview',()=>{
 assert.equal(M.zoneLensQuestion('mark the first zone?',{}).preview,false);
 assert.equal(M.zoneLensQuestion('mark the first zone',{}).preview,true);
 assert.equal(M.zoneLensQuestion('mark the first zone then approve',{}),null);
 assert.equal(M.zoneLensQuestion('just H1 and buy',{}),null);
});
