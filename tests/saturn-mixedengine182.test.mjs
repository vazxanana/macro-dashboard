import assert from 'node:assert/strict';
import test from 'node:test';
import {panel} from './helpers/saturn-review-panel.mjs';

const limit={mode:'cancel',side:'buy',orderKind:'limit'};
const stop={mode:'cancel',side:'sell',orderKind:'stop'};
const shorts={mode:'positions',side:'sell'},longs={mode:'positions',side:'buy'};
const request=(actions=[limit,shorts],scope='chart')=>({action:'bulk',mode:'combined',scope,actions:structuredClone(actions)});
const key='K'.repeat(43),other='B'.repeat(43),id=c=>c.repeat(16);
const approve=()=>true;
function book(){
 const p=panel(),{state,trades}=p;
 // A and D are pending buy limits in two markets. B is a sell stop.
 // C and E are an open short and long. F is an unrelated sell limit.
 Object.assign(trades[1],{side:'sell',kind:'stop'});
 Object.assign(trades[1].copies[0],{price:95,stop:110,target:90});
 const e=structuredClone(trades[2]);
 Object.assign(e,{ticket:id('E'),side:'buy'});
 Object.assign(e.copies[0],{stop:90,target:110});
 const f=structuredClone(trades[1]);
 Object.assign(f,{ticket:id('F'),kind:'limit'});
 f.copies[0].price=105;
 trades.push(e,f);
 state.accounts.push({key:other,tail:'1234',kind:'demo'});
 trades[0].copies.push({...trades[0].copies[0],key:other});
 return p;
}
const writes=ids=>[...ids].map(c=>({action:'chart-manage',trade:id(c),
 act:'CE'.includes(c)?'close-open':'cancel',expectedKeys:c==='A'?[other,key]:[key]}));
async function card(p,q=request()){
 const r=await p.run(q);
 assert.ok(r.review?.valid(),r.text);
 assert.deepEqual(p.state.writes,[]);
 return r.review;
}
for(const [actions,scope,ids] of [
 [[limit,shorts],'chart','AC'],
 [[shorts,limit],'all','CAD'],
 [[stop,limit],'chart','BA'],
 [[longs,shorts,stop],'chart','ECB'],
 [[shorts,stop,limit,longs],'chart','CBAE'],
 [[{mode:'cancel',orderKind:'stop'},{mode:'positions'}],'chart','BCE'],
 [[shorts,{mode:'cancel'}],'all','CABDF']
]){
 test('combined demo review and receipt follow the requested order '+ids,async()=>{
  const p=book(),r=await card(p,request(actions,scope));
  const text=r.lines.join(' ');
  assert.match(text,new RegExp('\\b'+ids.length+' tickets\\b'));
  assert.match(text,new RegExp('\\b'+(ids.length+Number(ids.includes('A')))+' account copies\\b'));
  assert.match(text,scope==='all'?/all markets/i:/\bnq\b/i);
  assert.equal(text.includes(key)||text.includes(other),false);
  for(const t of p.trades)assert.equal(text.includes(t.ticket),ids.includes(t.ticket[0]));
  for(let i=1;i<ids.length;i++)assert.ok(text.indexOf(id(ids[i-1]))<text.indexOf(id(ids[i])));
  const first=r.execute(approve);
  await r.execute(approve);
  assert.match(await first,/confirmed/i);
  assert.equal(r.valid(),false);
  await r.execute(approve);
  assert.deepEqual(p.state.writes,writes(ids));
 });
}

test('zero matches in any clause prevents the entire review',async()=>{
 for(const index of [0,2]){
  const p=book();
  p.trades.splice(index,1);
  const r=await p.run(request());
  assert.equal(r.ok,false);
  assert.ok(!r.review);
  assert.deepEqual(p.state.writes,[]);
 }
});

test('overlapping filters are invalid even when their intersection contains no ticket',async()=>{
 for(const actions of [
  [limit,limit],[shorts,{mode:'positions'}],[limit,shorts,{mode:'cancel'}],
  [{mode:'cancel',side:'buy'},{mode:'cancel',orderKind:'stop'}],
  [{mode:'cancel',orderKind:'limit'},shorts,{mode:'cancel',side:'sell'}]
 ]){
  const p=book(),r=await p.run(request(actions));
  assert.equal(r.ok,false,JSON.stringify(actions));
  assert.ok(!r.review);
  assert.deepEqual(p.state.writes,[]);
 }
});

test('malformed nested filters, scope overrides and unsupported modes never open a card',async()=>{
 for(const fields of [
  {side:'buy'},{orderKind:'limit'},{actions:[]},{actions:[shorts]},
  {actions:[limit,stop,longs,shorts,{mode:'cancel',side:'sell',orderKind:'limit'}]},
  {actions:null},{actions:'cancel'},{actions:[null,shorts]},{actions:[[],shorts]},
  ...[{mode:'combined'},{mode:'flatten'},{mode:'close'},{mode:'positions',orderKind:'limit'},
   {...limit,side:undefined},{...limit,side:'long'},{...limit,orderKind:'market'},
   {...limit,scope:'all'},{...limit,market:'eth'},{...limit,action:'bulk'}]
   .map(x=>({actions:[x,shorts]}))
 ]){
  const p=book(),r=await p.run({...request(),...fields});
  assert.equal(r.ok,false,JSON.stringify(fields));
  assert.ok(!r.review);
  assert.deepEqual(p.state.writes,[]);
 }
});

test('a change to either clause or the linked account blocks all submissions before the first ticket',async()=>{
 for(const change of [
  p=>p.trades[0].kind='stop',p=>p.trades[2].side='buy',p=>p.trades[2].copies[0].lots++,
  p=>p.trades[2].copies[0].state='resting',p=>p.trades[2].copies[0].price++,
  p=>p.trades[3].market='nq',p=>p.trades[4].side='sell',p=>p.trades[5].side='buy',
  p=>p.trades[0].copies.pop(),p=>p.state.accounts[0].kind='live',p=>p.state.data.incomplete=true
 ]){
  const p=book(),r=await card(p);
  change(p);
  await r.execute(approve);
  assert.deepEqual(p.state.writes,[],String(change));
 }
});

test('editing the source command cannot redirect the reviewed actions',async()=>{
 const p=book(),q=request(),r=await card(p,q);
 q.actions[0].side='sell';
 q.actions[1].side='buy';
 q.actions.reverse();
 await r.execute(approve);
 assert.ok(!p.state.writes.length||p.state.writes.length===2);
 if(p.state.writes.length)assert.deepEqual(p.state.writes,writes('AC'));
});

test('a missing copy receipt in the second clause stops later actions and cannot be retried',async()=>{
 const p=book(),r=await card(p,request([shorts,limit,stop]));
 p.state.results=body=>[{key,state:body.act==='cancel'?'cancelled':'closed'}];
 const receipt=await r.execute(approve);
 assert.match(receipt,/1 (?:of|out of) 3|1\/3/);
 await r.execute(approve);
 assert.deepEqual(p.state.writes,writes('CA'));
});

test('a lost response or a chart switch stops at the first clause without retrying',async()=>{
 for(const lost of [true,false]){
  const p=book(),r=await card(p);
  p.state.lost=lost;
  p.state.results=body=>{p.cell.token++;return body.expectedKeys.map(key=>({key,state:'cancelled'}));};
  await r.execute(approve);
  await r.execute(approve);
  assert.deepEqual(p.state.writes,writes('A'));
 }
});
