import test from 'node:test';
import assert from 'node:assert/strict';
import I from '../assets/saturn-indicators.js';

async function fixture(){
 let now=10000;
 const chart={market:'NAS100',frame:'1h',activeChart:1};
 const env={now:()=>now,chartState:()=>({...chart}),deskCan:()=>true,desk:()=>assert.fail('no chart writes')};
 const queue=q=>I.turn(q,env),ask=q=>queue(q).run();
 await ask('make an indicator of EMA 20 and SMA 50');
 await ask('make plot 1 34');
 await ask('make plot 1 20');
 await ask('show me');
 return {env,ask,queue,chart,tick:ms=>now+=ms};
}
const resume='resume the indicator comparison';
test('resume the recommended pair after interruption without carrying an approval',async()=>{
 const {env,ask,queue}=await fixture();
 assert.match((await ask('pause the indicator comparison')).text,/Comparison paused/);
 assert.equal(I.ownsComparison('compare them',env),false);
 assert.equal(queue('what time is it'),null);
 assert.equal(I.ownsComparison(resume,env),true);
 assert.match((await ask(resume)).text,/Version 2 .*Version 3 \(current\).*pending version has not changed/s);
 assert.match((await ask('why that setting?')).text,/Version 2 used 34/);
 assert.match((await ask('yes')).text,/Nothing applied/);
});
test('resume a manually selected pair in its requested order and distinguish earlier from first',async()=>{
 const {ask}=await fixture();
 await ask('compare versions 3 and 1');
 await ask('list plots');
 assert.match((await ask(resume)).text,/Version 3 \(current\).*Version 1/s);
 assert.match((await ask('why that pair?')).text,/You selected versions 3 and 1/);
 assert.match((await ask('show the first one')).text,/Version 3 \(current\)/);
 assert.match((await ask('show the earlier one')).text,/Version 1 /);
});
test('resuming repeatedly cannot renew the original two minute window',async()=>{
 const {ask,tick}=await fixture();
 tick(119999);
 assert.equal((await ask(resume)).ok,true);
 tick(1);
 assert.equal((await ask(resume)).ok,false);
});
test('discard only the comparison and leave versions intact',async()=>{
 const {ask}=await fixture();
 assert.equal((await ask('forget the indicator comparison?')).ok,false);
 assert.equal((await ask(resume)).ok,true);
 assert.equal((await ask('discard the indicator comparison')).ok,true);
 assert.equal((await ask(resume)).ok,false);
 assert.match((await ask('list indicator versions')).text,/Version 3 \(current\)/);
});
for(const cause of ['panel','timeframe','release','preview','newer request'])test('reject queued resume after '+cause,async()=>{
 const {env,ask,queue,chart}=await fixture();
 const old=queue(resume);
 if(cause==='panel')chart.activeChart=2;
 if(cause==='timeframe')chart.frame='4h';
 if(cause==='release')I.release(env);
 if(cause==='preview')await ask('make plot 2 55');
 if(cause==='newer request')await ask('compare versions 1 and 2');
 assert.equal((await old.run()).ok,false);
 if(cause==='newer request')assert.match((await ask(resume)).text,/Version 1 .*Version 2 /s);
 else assert.equal((await ask(resume)).ok,false);
});
