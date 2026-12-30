import test from 'node:test';
import assert from 'node:assert/strict';
import proactive from '../assets/saturn-proactive.js';

const day=86400000;
const account=(p,d)=>({id:'secret-'+p,k:'xau',u:'alice',p,d,active:true,muted:false});
function fixture(close=100){
 const disk=new Map([['ms-acct',JSON.stringify({u:'alice'})]]);
 const state={now:Date.UTC(2026,4,5,12),device:[],account:[],reads:0};
 const world={
  alerts:()=>state.device,lines:()=>[],journal:()=>[],events:()=>[],
  accountAlerts:()=>({u:'alice',alerts:state.account}),
  candles(k,frame){
   state.reads++;
   if(frame==='1m')return [{close,time:state.now/1000-30}];
   state.duringDaily?.();
   return Array(10).fill({high:130,low:70});
  }
 };
 const c=proactive.create({u:'alice',world,now:()=>state.now,
  desk:{key:k=>k,name:()=> 'gold'},
  store:()=>({getItem:k=>disk.get(k)??null,setItem:(k,v)=>disk.set(k,v)})});
 return {state,disk,c,suggest:()=>c.suggest({market:'xau'})};
}

test('target-relative distance ranks across verified device and account rows',async()=>{
 for(const swap of [false,true]){
  const {state,disk,suggest,c}=fixture();
  // 10/110 is less than 9.5/90.5 even though the absolute gap is larger.
  const lower=account(90.5,'b'),upper=account(110,'a');
  state.device.push(swap?upper:lower);
  state.account.push(swap?lower:upper);
  const message=await suggest();
  assert.match(message,/10\.0 from your price alert at 110\.0/);
  assert.match(c.heard('why that').text,/110\.0/);
  assert.doesNotMatch(message,/secret-/);
  assert.equal(state.reads,2);
  assert.equal(await suggest(),'');
  state.now+=day;
  assert.equal(await suggest(),'');
  assert.equal([...disk.values()].join('').includes(state.account[0].id),false);
  state.now+=6*day;
  assert.match(await suggest(),/alert at 110\.0/);
 }
});

test('equal relative gaps retain first eligible order in either direction',async()=>{
 for(const first of [110,90]){
  const {state,suggest}=fixture(99);
  const pair=[account(110,'a'),account(90,'b')];
  state.account=first===110?pair:pair.reverse();
  assert.ok((await suggest()).includes('alert at '+first+'.0'));
 }
});

test('closer unowned, muted, crossed, deleted and off-chart rows cannot win',async()=>{
 const {state,suggest}=fixture();
 state.device.push({k:'xau',p:101,d:'a'},{...account(102,'a'),u:'other'});
 state.account.push({...account(103,'a'),muted:true},account(104,'b'),
  {...account(105,'a'),k:'btc'},account(106,'a'),account(93,'b'));
 state.duringDaily=()=>{state.account=state.account.filter(r=>r.p!==106);};
 assert.match(await suggest(),/alert at 93\.0/);
});

test('stale quotes and muted rows suppress the winner without using the daily allowance',async()=>{
 const {state,suggest}=fixture();
 state.account.push(account(90.5,'b'),account(110,'a'));
 state.duringDaily=()=>{state.now+=day/24;};
 assert.equal(await suggest(),'');
 state.duringDaily=null;
 state.account.forEach(r=>r.muted=true);
 assert.equal(await suggest(),'');
 state.account.forEach(r=>r.muted=false);
 assert.match(await suggest(),/alert at 110\.0/);
});
