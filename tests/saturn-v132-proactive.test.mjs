import test from 'node:test';
import assert from 'node:assert/strict';
import P from '../assets/saturn-proactive.js';

function rig(user='alice'){
 const now=new Date(2026,4,5,10).getTime(),disk=new Map(),rows=[];
 const sign=u=>u?disk.set('ms-acct',JSON.stringify({u})):disk.delete('ms-acct');
 sign(user);
 const state={time:now/1000-30,reads:0};
 const world={
  alerts:()=>rows,lines:()=>[],journal:()=>[],events:()=>[],
  candles(k,tf){
   state.reads++;
   return tf==='1m'?[{time:state.time,close:100}]:Array(10).fill({high:120,low:80});
  }
 };
 const c=P.create({u:'alice',now:()=>now,world,desk:{key:k=>k,name:()=> 'gold'},
  store:()=>({getItem:k=>disk.get(k)??null,setItem:(k,v)=>disk.set(k,v)})});
 const add=(extra={})=>rows.push({id:'new',k:'xau',p:105,d:'a',u:'alice',...extra});
 const event={key:'USD|CPI',at:new Date(now+7200000).toISOString()};
 return {c,disk,sign,state,world,add,rows,event,near:()=>c.suggest({market:'xau'})};
}

test('a claim while Bob is active cannot transfer an unowned alert to Alice',async()=>{
 const {sign,c,rows,near,disk}=rig();
 sign('bob');
 rows.push({k:'xau',p:105,id:'bob-row'});
 c.claim();
 sign('alice');
 assert.equal(await near(),'');
 assert.doesNotMatch(JSON.stringify([...disk]),/bob-row/);
});

test('missing startup marker cannot authorize a named account claim',async()=>{
 const {c,add,near,disk}=rig(null);
 add();c.claim();
 assert.equal(await near(),'');
 assert.equal(disk.has('aureum.saturn.proactive.v1:alice'),false);
});

test('tomorrow’s minute candle is not a current quote',async()=>{
 const {add,state,near}=rig();
 add();state.time+=86400;
 assert.equal(await near(),'');
 state.time-=86400;
 assert.match(await near(),/your price alert/);
});

test('a mute during calendar loading invalidates the release source',async()=>{
 const {c,add,world,rows,event}=rig();
 add();
 world.events=async()=>{rows[0].muted=true;return [event];};
 assert.equal(await c.suggest({}),'');
 assert.equal(c.heard('why that'),null);
});

test('a shared below target already crossed is ineligible',async()=>{
 const {add,near}=rig();
 add({d:'b'});
 assert.equal(await near(),'');
});

test('an explicit current owner can claim an untriggered below alert',async()=>{
 const {add,c,near}=rig();
 add({d:'b',p:95});c.claim();
 assert.match(await near(),/your price alert at 95/);
});

test('a new shared row alone is not evidence of creation by this account',async()=>{
 const {rows,c,near}=rig();
 rows.push({id:'unknown',k:'xau',p:105,d:'a'});
 c.claim();
 assert.equal(await near(),'');
});

test('changed ownership or direction during quote loading invalidates the source',async()=>{
 for(const change of [{u:'bob'},{d:'b'},{muted:true},{active:false}]){
  const {add,world,rows,near}=rig();
  add();
  const candles=world.candles;
  world.candles=(...args)=>{Object.assign(rows[0],change);return candles(...args);};
  assert.equal(await near(),'');
 }
});

test('a deleted alert leaves only the independent open-chart release context',async()=>{
 const {add,world,rows,event,near}=rig();
 add({p:150});
 world.events=async()=>{rows.length=0;return [event];};
 const text=await near();
 assert.match(text,/chart open/);
 assert.doesNotMatch(text,/price alert/);
});

test('switching accounts after the minute read stops further source reads',async()=>{
 const {add,world,sign,near,state}=rig();
 add();
 const candles=world.candles;
 world.candles=(...args)=>{sign('bob');return candles(...args);};
 let otherReads=0;
 world.events=world.journal=()=>{otherReads++;return [];};
 assert.equal(await near(),'');
 assert.equal(state.reads,1);
 assert.equal(otherReads,0);
});

test('a final mute vetoes delivery without consuming the daily allowance',async()=>{
 const {add,c,rows,near}=rig();
 add();
 assert.equal(await c.suggest({market:'xau',free(){rows[0].muted=true;return true;}}),'');
 rows[0].muted=false;
 assert.match(await near(),/your price alert/);
});
