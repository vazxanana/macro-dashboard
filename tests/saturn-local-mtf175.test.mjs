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
test('compare ranked intervals without moving the selection, then choose by recorded evidence',()=>{
 const p=page();p.d.reads[1].r.relevant.demand.time+=3600;
 p.ask('rank demand zones by width');
 const pair=p.ask('compare the first ranked zone with the third zone');
 assert.match(pair.text,/H4 demand.*H1 demand.*Overlap • 95 to 98.*Reference close outside.*closer • H1.*wider • H4.*newer • H1.*more visits • tie/s);
 assert.equal(p.focus(),'4h');
 assert.match(p.ask('which one is narrower?').text,/narrower • H1/);
 assert.match(p.ask('do they overlap?').text,/Overlap • 95 to 98/);
 assert.match(p.ask('select the newer one').text,/H1 demand.*selected/);
 assert.equal(p.focus(),'1h');
 assert.match(p.ask('undo ranking change').text,/H4 demand.*selected/);
});
test('tied leaders can be compared without inventing a unique winner',()=>{
 const p=page();
 p.ask('rank demand zones by visits');
 assert.match(p.ask('compare tied leaders').text,/H4 demand.*H1 demand/s);
 assert.match(p.ask('which has more visits?').text,/more visits • tie/);
 assert.equal(p.ask('select the older one').ok,false);
 assert.match(p.ask('select the latter').text,/H1 demand.*selected/);
 assert.equal(p.focus(),'1h');
});
test('distinguish touching and separated ranges and leave unknown visits unresolved',()=>{
 const p=page();
 delete p.d.reads[0].r.relevant.supply.visits;
 p.ask('rank supply zones by distance');
 assert.match(p.ask('compare the selected zone with the next one').text,/touch at 103.*more visits • unknown/s);
 assert.match(p.ask('compare the first and last zones').text,/No overlap. Gap 2/);
 assert.equal(p.ask('compare the first zone with the previous zone').ok,false);
 assert.match(p.ask('compare them again').text,/No overlap. Gap 2/);
});
test('scope edits retire comparisons and ambiguous or compound commands remain unclaimed',()=>{
 const p=page();
 p.ask('rank demand zones by width');const pair=p.ask('compare first and second zones');
 assert.equal(M.zoneLensQuestion('use the wider one and approve',pair.lens),null);
 const revised=p.ask('drop H1');
 assert.equal(M.zoneLensQuestion('select the latter',revised.lens),null);
 assert.equal(p.ask('compare first and third zones').ok,false);
});
