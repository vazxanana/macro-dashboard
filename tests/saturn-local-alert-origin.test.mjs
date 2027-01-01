import {test} from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';
import proactive from '../assets/saturn-proactive.js';

function fixture(){
 const disk=new Map(),now=Date.UTC(2026,1,3,14);
 const state={user:'amy',alerts:[],saved:{},writes:0,day:{high:2050,low:1950}};
 const store=()=>({getItem:k=>k==='ms-acct'?JSON.stringify({u:state.user}):disk.get(k),setItem:(k,v)=>disk.set(k,v)});
 const env={now:()=>now,alerts:()=>structuredClone(state.alerts),saveAlerts:a=>{state.writes++;if(!state.failed)state.alerts=structuredClone(a);c.claim()},
  price:async()=>{if(state.switch)state.user='bob';return 2000},load:()=>state.saved,save:s=>state.saved=s,
  alertUserReady:()=>state.user==='amy',recordCreatedAlerts:a=>c.recordCreatedAlerts(a),
  lines:()=>[],events:()=>[],journal:()=>[],candles:(k,f)=>f==='1m'?[{time:now/1000-30,close:2000}]:Array(10).fill(state.day)};
 const create=()=>proactive.create({u:'amy',store,world:env,now:env.now,desk:{key:k=>k,name:()=> 'gold'}});
 const c=create();
 return {state,c,disk,create,add:()=>tasks.run(tasks.plan('alert me when gold hits 2010'),env),suggest:(x=c)=>x.suggest({market:'xau'})};
}
test('only the verified creation path can enable an accountless browser row',async()=>{
 const p=fixture();const answer=await p.add();assert.ok(answer.ok,answer.text);
 assert.equal(p.state.writes,1);assert.equal(p.state.alerts[0].u,undefined);
 assert.equal(await p.suggest(p.create()),'');
 assert.match(await p.suggest(),/2,?010/);
 assert.match(p.c.heard('why this alert?').text,/below/);
 assert.ok(!JSON.stringify([...p.disk]).includes(p.state.alerts[0].id));
 p.state.alerts=[];assert.equal(p.c.heard('why this alert?'),null);
});
for(const change of ['mute','account','remove','price','duplicate','owner'])test(change+' invalidates the receipt even after restoration',async()=>{
 const p=fixture();await p.add();const a=p.state.alerts[0],copy=structuredClone(a);
 if(change==='mute')a.muted=true;
 if(change==='account')p.state.user='bob';
 if(change==='remove')p.state.alerts=[];
 if(change==='price')a.p=2011;
 if(change==='duplicate')p.state.alerts.push(copy);
 if(change==='owner')a.u='bob';
 p.c.claim();p.state.user='amy';p.state.alerts=[copy];p.c.claim();
 assert.equal(await p.suggest(),'');
});
test('account changes during price lookup prevent the write',async()=>{
 const p=fixture();p.state.switch=true;assert.equal((await p.add()).ok,false);assert.equal(p.state.writes,0);
});
test('failed readback does not enable a later copy',async()=>{
 const p=fixture();p.state.failed=true;assert.equal((await p.add()).ok,false);
 p.state.alerts=[{id:'xaua2010-'+Date.UTC(2026,1,3,14),k:'xau',p:2010,d:'a'}];p.c.claim();
 assert.equal(await p.suggest(),'');
});
test('malformed daily ranges do not consume a reminder',async()=>{
 const p=fixture();await p.add();
 for(const day of [null,{high:Infinity,low:100},{high:100,low:null},{high:100,low:101}]){
  p.state.day=day;assert.equal(await p.suggest(),'');
 }
 p.state.day={high:2050,low:1950};assert.match(await p.suggest(),/2,?010/);
});
test('leaving the page invalidates receipts without changing the saved alerts',async()=>{
 const p=fixture();await p.add();p.c.clearSession();p.c.claim();
 assert.equal(p.state.alerts.length,1);assert.equal(await p.suggest(),'');
});
