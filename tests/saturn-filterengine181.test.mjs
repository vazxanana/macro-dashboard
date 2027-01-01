import assert from 'node:assert/strict';
import test from 'node:test';
import {panel} from './helpers/saturn-review-panel.mjs';

const approve=()=>true;
const first='K'.repeat(43),second='B'.repeat(43);
const ticket=id=>id.repeat(16);
const base={action:'bulk',mode:'cancel',scope:'chart'};
const buyLimits={...base,side:'buy',orderKind:'limit'};

function book(){
 const p=panel(),{state,trades}=p;
 // A and D are buy limits in NQ and ETH. C is an open NQ short.
 trades[1].kind='stop';
 Object.assign(trades[1].copies[0],{price:105,stop:100,target:110});
 const add=(id,index,patch,copy)=>{
  const row=structuredClone(trades[index]);
  Object.assign(row,{ticket:ticket(id)},patch);
  Object.assign(row.copies[0],copy);
  trades.push(row);
 };
 add('E',0,{side:'sell'},{price:105,stop:110,target:90});
 add('F',1,{side:'sell'},{price:95,stop:110,target:90});
 add('G',2,{side:'buy'},{stop:90,target:110});
 add('H',2,{market:'eth'},{});
 state.accounts.push({key:second,tail:'5678',kind:'demo'});
 trades[0].copies.push({...trades[0].copies[0],key:second});
 return p;
}
const writes=(ids,act='cancel')=>[...ids].map(id=>({
 action:'chart-manage',trade:ticket(id),act,expectedKeys:id==='A'?[second,first]:[first]
}));

for(const [criteria,ids] of [
 [{side:'buy'},'AB'],[{side:'sell'},'EF'],[{orderKind:'limit'},'AE'],[{orderKind:'stop'},'BF'],
 [{side:'buy',orderKind:'limit'},'A'],[{side:'sell',orderKind:'stop'},'F'],
 [{side:'buy',orderKind:'limit',scope:'all'},'AD'],
 [{mode:'positions',side:'buy'},'G'],[{mode:'positions',side:'sell'},'C'],
 [{mode:'positions',side:'sell',scope:'all'},'CH']
]){
 test('filtered demo review and submission match '+JSON.stringify(criteria),async()=>{
  const p=book(),result=await p.run({...base,...criteria});
  assert.ok(result.review?.valid(),result.text);
  const {review}=result;
  const summary=review.lines[0];
  assert.match(summary,criteria.scope==='all'?/all markets/i:/\bnq\b/i);
  assert.match(summary,new RegExp('\\b'+ids.length+' tickets?\\b'));
  const copies=ids.length+Number(ids.includes('A'));
  assert.match(summary,new RegExp('\\b'+copies+' account cop(?:y|ies)\\b'));
  if(criteria.side)assert.match(summary,criteria.side==='buy'?/\b(?:buy|long)s?\b/i:/\b(?:sell|short)s?\b/i);
  if(criteria.orderKind)assert.match(summary,new RegExp('\\b'+criteria.orderKind+'s?\\b','i'));
  const lines=review.lines.join(' ');
  for(const t of p.trades)assert.equal(lines.includes(t.ticket),ids.includes(t.ticket[0]),t.ticket);
  assert.deepEqual(p.state.writes,[]);
  const resultText=await review.execute(approve);
  assert.match(resultText,/confirmed/i);
  await review.execute(approve);
  assert.deepEqual(p.state.writes,writes(ids,criteria.mode==='positions'?'close-open':'cancel'));
 });
}

test('changes to the matching subset after review stop the entire group',async()=>{
 for(const change of [
  t=>t[0].side='sell',t=>t[0].kind='stop',t=>t[0].copies[1].lots++,
  t=>t[1].kind='limit',t=>t[4].side='buy',t=>t[3].market='nq',
  t=>t.push({...t[0],ticket:ticket('Z')})
 ]){
  const p=book(),{review}=await p.run(buyLimits);
  assert.ok(review?.valid());
  change(p.trades);
  assert.match(await review.execute(approve),/nothing sent/i,String(change));
  assert.deepEqual(p.state.writes,[],String(change));
 }
});

test('updates outside the selected side, type, state or market do not change the reviewed group',async()=>{
 const p=book(),{review}=await p.run(buyLimits);
 assert.ok(review?.valid());
 for(const i of [1,3,4,6])p.trades[i].copies[0].lots++;
 p.trades.reverse();
 await review.execute(approve);
 assert.deepEqual(p.state.writes,writes('A'));
});

test('no matching tickets never broadens to all pending orders',async()=>{
 const p=book();
 p.trades.shift();
 const result=await p.run(buyLimits);
 assert.equal(result.ok,false);
 assert.match(result.text,/no matching/i);
 assert.ok(!result.review);
 assert.deepEqual(p.state.writes,[]);
});

test('invalid filters cannot silently broaden demo actions',async()=>{
 for(const fields of [
  {side:'both'},{side:'long'},{side:null},{side:undefined},{side:['sell']},
  {orderKind:'now'},{orderKind:'stop limit'},{orderKind:null},{orderKind:undefined},{kind:'limit'},
  {mode:'positions',orderKind:'limit'},{mode:'positions',side:'sell',orderKind:'stop'},
  {mode:'flatten',orderKind:'stop'},{mode:'flatten',side:'buy'}
 ]){
  const p=book(),result=await p.run({...base,...fields});
  assert.equal(result.ok,false,JSON.stringify(fields));
  assert.ok(!result.review);
  assert.deepEqual(p.state.writes,[]);
 }
});
