import test from 'node:test';
import assert from 'node:assert/strict';
import proactive from '../assets/saturn-proactive.js';

const day=86400000;
const alert={id:'private-id',u:'alice',k:'xau',p:105,d:'a',active:true,muted:false};
function rig(rows=[{...alert}]){
 const state={now:Date.UTC(2026,4,5,12),reads:0,snapshot:{u:'alice',alerts:rows}};
 const disk=new Map([['ms-acct',JSON.stringify({u:'alice'})]]);
 const world={
  alerts:()=>[],lines:()=>[],events:()=>[],journal:()=>[],
  accountAlerts:u=>{assert.equal(u,'alice');return state.snapshot;},
  candles(k,tf){
   state.reads++;
   state.change?.();
   return tf==='1m'?[{time:state.now/1000-30,close:100}]:Array(10).fill({high:120,low:80});
  }
 };
 const create=()=>proactive.create({u:'alice',world,now:()=>state.now,
  desk:{key:k=>k==='xau'?k:null,name:()=>'gold'},
  store:()=>({getItem:k=>disk.get(k)??null,setItem:(k,v)=>disk.set(k,v)})});
 const c=create(),suggest=()=>c.suggest({market:'xau'});
 return {state,disk,world,c,create,suggest};
}

test('pre-open account alerts use the nearest untriggered level and existing daily and weekly limits',async()=>{
 const {state,disk,suggest,c,create}=rig([alert,{...alert,id:'lower',p:98,d:'b'},{...alert,p:99}]);
 assert.match(await suggest(),/your price alert at 98\.0/);
 assert.match(c.heard('why that').text,/98\.0/);
 assert.doesNotMatch([...disk.values()].join(''),/private-id|lower/);
 assert.equal(await suggest(),'');
 state.now+=day;
 assert.equal(await create().suggest({market:'xau'}),'');
 state.now+=6*day;
 assert.match(await suggest(),/98\.0/);
});

test('reject malformed, inactive, muted, foreign and off-chart rows before candle reads',async()=>{
 const invalid=[{u:'bob'},{u:undefined},{id:''},{active:false},{active:undefined},{muted:true},
  {muted:undefined},{paused:true},{fired:true},{k:'eurusd'},{p:'105'},{p:Infinity},{p:-1},{d:'?'}];
 const {state,suggest}=rig(invalid.map(x=>({...alert,...x})));
 assert.equal(await suggest(),'');
 for(const snapshot of [null,{u:'bob',alerts:[alert]},{u:'alice',muted:true,alerts:[alert]},{u:'alice',alerts:{}}]){
  state.snapshot=snapshot;
  assert.equal(await suggest(),'');
 }
 assert.equal(state.reads,0);
});

test('shared rows, legacy claims and push signatures do not prove account ownership after failed startup',async()=>{
 const {world,create,disk,state}=rig();
 delete world.accountAlerts;
 world.alerts=()=>{throw Error('initializing');};
 disk.set('aureum.saturn.proactive.v1:alice',JSON.stringify({mine:['a|xau|105|private-id']}));
 disk.set('mxPushSync:markets','alice[["xau","a",105,"private-id"]]');
 const c=create();
 world.alerts=()=>[alert];
 await Promise.resolve();
 assert.equal(await c.suggest({market:'xau'}),'');
 assert.equal(state.reads,0);
 world.alerts=()=>[alert,{...alert,id:'fresh',p:104}];
 c.claim();
 assert.match(await create().suggest({market:'xau'}),/104\.0/);
});

test('account switch, deletion, mute and opt-out during candle reads suppress the remark',async()=>{
 for(const action of ['switch','logout','delete','mute','stop']){
  const {state,disk,c,suggest}=rig();
  state.change=()=>{
   if(action==='switch')disk.set('ms-acct','{"u":"bob"}');
   if(action==='logout')disk.delete('ms-acct');
   if(action==='delete')state.snapshot.alerts=[];
   if(action==='mute')state.snapshot.alerts[0].muted=true;
   if(action==='stop')c.heard('stop volunteering');
  };
  assert.equal(await suggest(),'',action);
  assert.equal(c.heard('why that'),null);
 }
});

test('dismissal stays scoped to alert remarks and the account feed never supplies release context',async()=>{
 const {state,c,create,world,suggest}=rig();
 world.events=()=>[{at:new Date(state.now+7200000).toISOString(),key:'USD|CPI'}];
 assert.equal(await c.suggest({}),'');
 assert.match(await suggest(),/price alert/);
 c.heard('not helpful');
 state.now+=8*day;
 assert.doesNotMatch(await create().suggest({market:'xau'}),/price alert/);
});

test('persisted mute and missing identity fail closed before any account reads',async()=>{
 for(const muted of [true,false]){
  const {disk,world,suggest}=rig();
  if(muted)disk.set('aureum.saturn.proactive.v1:alice','{"muted":true}');
  else disk.delete('ms-acct');
  let calls=0;
  world.accountAlerts=()=>{calls++;return {u:'alice',alerts:[alert]};};
  assert.equal(await suggest(),'');
  assert.equal(calls,0);
 }
});
