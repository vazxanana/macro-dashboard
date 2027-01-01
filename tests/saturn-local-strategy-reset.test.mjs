import {test} from 'node:test';
import assert from 'node:assert/strict';
import strategy from '../assets/saturn-strategy.js';
import planner from '../assets/saturn-planner.js';

function session(){
 const chart={activeChart:1,market:'xau',frame:'1h',ready:true};
 let data={},reads=0,block;
 const env={now:()=>1730000000000,load:()=>structuredClone(data),save:v=>data=structuredClone(v),chartState:()=>chart};
 const api=async b=>{
  if(b.action==='companionText')reads++;
  if(block?.action===b.action){block.started();await block.gate;}
  return b.action==='companionList'?{files:[{id:'f',indexed:true,name:'plan.md'}]}:
   {id:'f',text:'Gold, 1h.\n- Buy when close is above the 20 EMA.'};
 };
 const say=q=>strategy.turn(q,env,api)?.run();
 return {chart,env,say,reads:()=>reads,pause(action){
  const b=block={action};
  b.gate=new Promise(resolve=>b.resume=resolve);
  b.ready=new Promise(resolve=>b.started=resolve);
  return b;
 }};
}
for(const action of ['companionList','companionText'])test('release during '+action+' cannot restore a private draft',async()=>{
 const p=session(),b=p.pause(action),pending=p.say('read my strategy');
 await b.ready;strategy.release(p.env);b.resume();
 assert.equal((await pending).ok,false);
 assert.equal(await p.say('approve'),undefined);
 assert.equal(p.env.load().saturnStrategy,undefined);
 if(action==='companionList')assert.equal(p.reads(),0);
});
for(const change of ['release','panel'])test(change+' during strategy lookup prevents a late chart proposal',async t=>{
 const p=session();
 await p.say('read my strategy');assert.ok((await p.say('approve the rules')).ok);
 const propose=t.mock.method(planner,'propose',async()=>({ok:true,text:'preview'}));
 const b=p.pause('companionText'),pending=p.say('apply my strategy');
 await b.ready;
 if(change==='release')strategy.release(p.env);else p.chart.activeChart=2;
 b.resume();assert.equal((await pending).ok,false);assert.equal(propose.mock.callCount(),0);
});
