import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';

const source=fs.readFileSync(new URL('../assets/saturn-control.js',import.meta.url),'utf8');
function fixture(loaded=false){
 const window={},state={act:1,n:2,k:'nas100',tf:'1h',bars:98,to:90.1,type:'candles',replay:null};
 const fail=()=>assert.fail('An availability check must not dispatch a task or operate the page');
 const connect=()=>{window.AureumPetTasks={chartRequest:fail,run:fail};};
 if(loaded)connect();
 vm.runInNewContext(source,{window});
 const c=window.AureumSaturnControl;
 const env={previewScope:{},page:{hands:{state:()=>state,scroll:fail,layout:fail},pet:{do:fail}},go:fail};
 const ask=q=>{const t=c.turn(q,env);assert.equal(t?.actions.length,0,q);return t.run();};
 return {env,c,state,connect,ask};
}
test('keep a missing setup reader from falling through to unrelated tools on X Charts',async()=>{
 const f=fixture();
 for(const q of ['show a trade opportunity','show a trade oppurtunity','show a trade oppertunity','scan this chart for a trade opportunity','check for a trade setup']){
  const r=await f.ask(q);
  assert.equal(r.ok,false);
  assert.match(r.text,/haven’t connected.*Selected panel 2 of 2.*nas100.*1h.*didn’t run a scan/s);
  assert.doesNotMatch(r.text,/open astraea|not executed/i);
 }
});
test('preserve reader ownership and pass through explicit retries, reports and private instructions',()=>{
 const f=fixture(true);
 for(const q of ['show a trade opportunity','show a trade oppurtunity','scan this chart for a trade opportunity',
   'check setup data','retry the original scan','retry the setup scan','I wanted chart analysis, not a note'])
  assert.equal(f.c.turn(q,f.env),null,q);
 const p=fixture();
 for(const q of ['save a note about a trade opportunity','show my setup','show a trade opportunity on EURUSD',
  'show a trade opportunity then buy','do not show a trade opportunity','show a trade opportunity\nthen send it'])
  assert.equal(p.c.turn(q,p.env),null,q);
 assert.equal(p.c.turn('show a trade opportunity',{page:p.env.page}),null);
});
test('inspect the selected panel without equating loaded display bars with validated candle history',async()=>{
 const f=fixture(true);
 assert.match((await f.ask('which timeframe would you scan?')).text,/Selected panel 2 of 2.*7 newer loaded bars.*doesn’t verify completed candles.*check setup data/s);
 f.state.replay={playing:false};
 assert.match((await f.ask('would the scan use replay?')).text,/Replay is paused/);
 f.state.replay.playing=true;
 f.state.type='renko';
 assert.match((await f.ask('check my view before the opportunity scan')).text,/Replay is playing.*generated bars/s);
 f.state.type='candles';f.state.bars=0;
 assert.match((await f.ask('check loaded bars before the scan')).text,/No display bars/);
});
test('a note report is not evidence of execution and cannot trigger another request',async()=>{
 const f=fixture(true);
 const r=await f.ask('Why did my opportunity scan go to a note?');
 assert.match(r.text,/can’t verify whether anything was saved.*check for a trade setup.*didn’t run a scan/s);
});
test('late connection, unreadable state and interrupted turns cannot dispatch a pending scan',async()=>{
 const f=fixture();
 const turn=f.c.turn('show a trade opportunity',f.env);
 f.connect();
 assert.equal((await turn.run()).ok,false);
 f.env.page.hands.state=()=>{throw Error('private error');};
 const r=await f.ask('is the chart scanner loaded?');
 assert.equal(r.ok,false);
 assert.doesNotMatch(r.text,/private error|nas100/);
 assert.match(r.text,/can’t identify the selected panel/);
 f.env.cancelled=()=>true;
 assert.match((await f.ask('check the scanner connection')).text,/interrupted/);
});
