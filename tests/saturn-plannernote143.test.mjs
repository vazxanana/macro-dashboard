import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const src=readFileSync(new URL('../assets/global-companion.js',import.meta.url),'utf8');
const start=src.indexOf('   planReady=true;if(p.source===');
const end=src.indexOf("   status.textContent='Ready';moods?.outcome(unsupported",start);
assert.ok(start>=0&&end>start);
const draft='I drew supply and demand and enabled RSI.';
function host(){
 const messages=[],memory=[],runs=[];
 const state={location:{href:'/pro'},plannedUrl:'/pro',plannedTarget:'A',pageTarget:()=>'A',
  q:'draw supply and demand and enable RSI',planReady:false,who:{u:'owner'},talk:null,chartPage:true,
  disposed:false,identityReady:true,stale:()=>false,generation:1,pageGeneration:1,context(){},
  pageNotice:x=>messages.push(x),message:(_,x)=>messages.push(x),keepTalk:(_,x)=>memory.push(x),
  stageBacktest:()=>messages.push('Review the backtest'),startPageRun:steps=>runs.push(steps),
  window:{AureumPageCompanion:{execute:()=>null}}};
 const execute=runInNewContext('(async p=>{'+src.slice(start,end)+'})',state);
 return {state,messages,memory,runs,run:(actions,reply=draft)=>execute({source:'ai',actions,reply})};
}
test('a drawing claim is silent until the chart confirms the change',async()=>{
 const h=host();
 let finish;
 h.state.window.AureumPageCompanion.execute=()=>new Promise(resolve=>{finish=resolve;});
 const pending=h.run([{type:'draw'}]);
 assert.deepEqual(h.messages,[]);
 finish('Added one rectangle.');
 await pending;
 assert.deepEqual(h.messages,['Added one rectangle.']);
 assert.deepEqual(h.memory,[]);
});
test('stale and unsupported requests only report what happened',async()=>{
 const h=host();
 h.state.pageTarget=()=>'B';
 await h.run([{type:'draw'}]);
 assert.match(h.messages[0],/No steps applied/);
 h.state.pageTarget=()=>'A';
 await h.run([{type:'note'}]);
 assert.equal(h.messages.length,2);
 assert.match(h.messages[1],/confirm that action/);
 assert.deepEqual(h.memory,[]);
});
test('multiple steps and backtest reviews omit unverified chart claims',async()=>{
 const h=host(),steps=[{type:'draw'},{type:'ind'}];
 await h.run(steps);
 assert.deepEqual(h.runs,[steps]);
 await h.run([{type:'runChartBacktest'}]);
 assert.deepEqual(h.messages,['Review the backtest']);
 assert.deepEqual(h.memory,[]);
});
test('conversation-only replies remain available to chat and memory',async()=>{
 const h=host(),text='Which timeframe do you mean?';
 await h.run([],text);
 assert.deepEqual(h.messages,[text]);
 assert.deepEqual(h.memory,[text]);
});
