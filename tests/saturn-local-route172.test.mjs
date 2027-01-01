import {test} from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';

async function paused(completed=false){
 const state={ready:true,market:'xau',frame:'1h',indicators:['EMA 10','SMA 20']};
 let now=1000;
 const visits=[],writes=[];
 const env={now:()=>now,onDesk:()=>true,chartState:()=>state,load:()=>({}),alerts:()=>[],snap:()=>1,
  chart:(market,frame)=>{visits.push(market);Object.assign(state,{market,frame,indicators:market==='xag'?['EMA 20']:[]});return 'Opened.';},
  desk:s=>{writes.push(s);for(const x of s.list)state.indicators.push(x.t+' '+x.n);return 'OK';}};
 const plan=q=>tasks.planContext(q,env)||tasks.plan(q);
 const ask=q=>tasks.run(plan(q),env);
 for(const q of ['remember this chart as my study reference','carry my study reference to silver 30m, oil 1h and EURUSD 1h with up to 6 additions',
   ...(completed?['continue route','apply chart setup']:[]),'pause study route']){
   const r=await ask(q);assert.ok(r.ok,q+' '+r.text);
 }
 return {env,state,visits,writes,ask,plan,time:n=>now=n};
}
test('preview, change and navigate the remaining order without opening charts',async()=>{
 const p=await paused();
 const before=await p.ask('show paused stops');
 assert.match(before.text,/Next is stop 1.*30m.*6 additions/);
 assert.match((await p.ask('what if we move stop one last on my paused route?')).text,/would be.*3\..*30m.*unchanged/);
 const stale=p.plan('swap paused stops one and two');
 assert.ok((await p.ask('move paused route stop one last')).ok);
 assert.equal((await tasks.run(stale,p.env)).ok,false);
 assert.match((await p.ask('undo paused route edit')).text,/1\. .*30m/);
 assert.match((await p.ask('redo paused route edit')).text,/3\. .*30m/);
 assert.match((await p.ask('reset paused route order')).text,/1\. .*30m/);
 assert.deepEqual(p.visits,[]);assert.deepEqual(p.writes,[]);
});
test('protect completed receipts, recheck a local chart and preserve expiry',async()=>{
 const p=await paused(true);
 assert.match((await p.ask('check this chart against my paused route')).text,/was completed.*match now/);
 p.state.indicators.pop();
 assert.match((await p.ask('where is this chart in my paused route')).text,/Missing.*SMA 40.*recheck/);
 assert.equal((await p.ask('swap paused stops one and three')).ok,false);
 assert.ok((await p.ask('swap paused stops two and three')).ok);
 p.time(600000);assert.match((await p.ask('show paused stops')).text,/1 added.*Time left .*1 second/s);
 p.time(601000);assert.equal((await p.ask('undo paused route edit')).ok,false);
 assert.equal(p.writes.length,1);
});
test('reject a panel change between naming the chart and running the correction',async()=>{
 const p=await paused();
 Object.assign(p.state,{market:'wtico',frame:'1h',layout:2,activeChart:1});
 const old=p.plan('put this chart next on my paused route');
 p.state.activeChart=2;
 assert.equal((await tasks.run(old,p.env)).ok,false);
 assert.match((await p.ask('put this chart next on my paused route')).text,/1\. .*1h.*2\. .*30m/);
 assert.deepEqual(p.visits,[]);
});
