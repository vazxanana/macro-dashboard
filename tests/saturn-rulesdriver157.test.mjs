import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import C from '../assets/cp-core.js';
import CPR from '../assets/cp-rules.js';
const source=readFileSync(new URL('../assets/charts-pro.js',import.meta.url),'utf8');
const body=source.slice(source.indexOf('  function petDriver(){'),source.indexOf('  // what assets/saturn-control.js reads'));
const all=[{a:{t:'ind',i:'rsi',p:{n:14},o:0},op:'down',b:{t:'num',v:30}},{a:{t:'px'},op:'above',b:{t:'ind',i:'ema',p:{n:20},o:0}}];
const rule=(id,more={})=>({id,k:'xau',tf:'1h',all,every:false,on:true,...more});
function fixture(initial=[]){
 const logs=[],writes=[],native=[],cell={i:0,token:2};
 const server={rows:initial};
 const env={C,window:{CPR,msConfirm:async()=>true},ACCT_U:'test',VT:'',GUEST:false,POP:false,VIEW:null,CONDS:null,
  S:{act:0,n:1,cells:[{k:'xau',tf:'1h'}]},act:()=>cell,setTimeout,clearTimeout,$:id=>id,
  openLog:a=>native.push([a]),openCond:(...args)=>native.push(args),
  condApi:async cmd=>{
   logs.push(cmd);
   if(cmd){
    writes.push(cmd);
    if(cmd.op==='rule')server.rows.unshift({...cmd.rule,id:'created',on:true});
    if(cmd.op==='rule-on'){
     const r=server.rows.find(r=>r.id===cmd.id);r.on=cmd.on;
     if(r.on&&r.end<Date.now()/1000)delete r.end;
    }
    if(cmd.op==='rule-off')server.rows=server.rows.filter(r=>r.id!==cmd.id);
   }
   return structuredClone(server.rows);
  }};
 const run=runInNewContext(body+';petDriver().chartRules',env);
 const ask=(action,fields,signal)=>run({action,...fields},signal);
 const yes=async(action,fields)=>{const r=await ask(action,fields);assert.ok(r.ok,r.text);return r;};
 return {ask,yes,server,env,cell,logs,writes,native};
}
test('preview is local, preserves inputs, and binds create to the reviewed chart and expiry',async()=>{
 const {yes,ask,env,writes,logs}=fixture();
 const spec={all,tf:'4h',days:7,every:true};
 const {revision,text}=await yes('preview',spec);
 assert.match(text,/4h.*RSI.*EMA.*7 days/i);assert.equal(logs.length,0);
 assert.equal((await ask('create',{...spec,revision,days:1})).ok,false);
 assert.equal((await ask('create',spec)).ok,false);
 assert.equal(logs.length,0);
 const saved=await yes('create',{...spec,revision});
 assert.equal(saved.items[0].on,true);assert.equal(saved.items[0].index,1);
 assert.equal(env.CONDS[0].every,true);assert.equal(writes.length,1);
 assert.ok(Math.abs(writes[0].rule.end-Date.now()/1000-7*86400)<3);
 assert.equal((await ask('create',{...spec,revision})).ok,false);
 const review=await yes('preview',spec);
 assert.match((await yes('create',{...spec,revision:review.revision})).text,/already exists/);
 assert.equal(writes.length,1);
});
test('invalid periods, outputs, unsupported intervals, conditions or silent coercions are rejected',async()=>{
 const {ask,env,logs}=fixture();
 for(const fields of [{days:2},{every:'true'},{tf:'15s'},{all:[]},{all:[...all,...all]},{all:[{...all[0],op:'unknown'}]},
  ...[{p:{n:99999}},{p:{n:1.2}},{p:{x:14}},{o:10},{i:'private'}].map(x=>({all:[{...all[0],a:{...all[0].a,...x}}]}))])
  assert.equal((await ask('preview',{all,...fields})).ok,false,JSON.stringify(fields));
 env.S.cells[0].k='btc';
 assert.equal((await ask('preview',{all,tf:'30m'})).ok,false);
 assert.equal(logs.length,0);
});
test('one-based list buttons preflight the exact order, account and state before every mutation',async()=>{
 const {yes,ask,writes,server}=fixture([rule('a'),rule('b')]);
 const {revision}=await yes('list');
 assert.equal((await ask('pause',{index:0,revision})).ok,false);
 server.rows.reverse();
 assert.equal((await ask('pause',{index:1,revision})).ok,false);
 assert.equal(writes.length,0);
 const list=await yes('list');
 const paused=await yes('pause',{index:2,revision:list.revision});
 assert.equal(writes[0].id,'a');assert.equal(paused.items[1].on,false);
 const resumed=await yes('resume',{index:2,revision:paused.revision});
 assert.equal(resumed.items[1].on,true);
 const removed=await yes('delete',{index:1,revision:resumed.revision});
 assert.equal(removed.items.length,1);assert.equal(server.rows[0].id,'a');
});
test('declined deletion and expired renewal are non-mutating, and confirmation rechecks service state',async()=>{
 const {env,yes,ask,writes,server}=fixture([rule('a',{end:10})]);
 let shown='';
 env.window.msConfirm=async text=>{shown=text;return false;};
 const list=await yes('list');
 assert.equal(list.items[0].expired,true);assert.equal(list.items[0].on,false);
 const cancelled=await yes('resume',{revision:list.revision,index:1});
 assert.match(shown,/without an expiry/);
 const kept=await yes('delete',{revision:cancelled.revision,index:1});
 assert.equal(writes.length,0);
 env.window.msConfirm=async()=>{server.rows[0].fired=100;return true;};
 assert.equal((await ask('delete',{revision:kept.revision,index:1})).ok,false);
 assert.equal(writes.length,0);
});
test('aborting an unanswered confirmation releases the driver and a late answer cannot delete',async()=>{
 const {env,yes,ask,writes}=fixture([rule('a')]);
 const ctl=new AbortController();
 let approve,ready;
 const opened=new Promise(resolve=>{ready=resolve;});
 env.window.msConfirm=()=>new Promise(resolve=>{approve=resolve;ready();});
 const {revision}=await yes('list');
 const result=ask('delete',{revision,index:1},ctl.signal);
 await opened;
 assert.equal((await ask('list')).ok,false);
 ctl.abort();
 assert.equal((await result).ok,false);
 await yes('list');approve(true);
 assert.equal(writes.length,0);
});
test('replay, shared charts, guest and account changes reject reads and writes',async()=>{
 const {ask,yes,env,cell,writes}=fixture([rule('a')]);
 for(const key of ['VT','VIEW','GUEST','POP']){
  env[key]=true;assert.equal((await ask('list')).ok,false);env[key]=false;
 }
 cell.replay=true;assert.equal((await ask('list')).ok,false);cell.replay=false;
 const {revision}=await yes('list');
 env.window.msConfirm=async()=>{env.ACCT_U='another';return true;};
 assert.equal((await ask('delete',{revision,index:1})).ok,false);
 env.window.localStorage={getItem:()=>'{"u":"test"}'};
 assert.equal((await ask('list')).ok,false);
 assert.equal(writes.length,0);
});
test('blocked fetch, late replies and unverified POST responses cannot be mistaken for success',async()=>{
 const {env,ask,yes,writes}=fixture([rule('a')]);
 const {revision}=await yes('list');
 const original=env.condApi;
 env.condApi=async()=>[rule('a')];
 const rejected=await ask('pause',{revision,index:1});
 assert.equal(rejected.ok,false);assert.match(rejected.text,/verify/);
 let deliver;
 env.condApi=()=>new Promise(resolve=>{deliver=resolve;});
 const ctl=new AbortController();
 const pending=ask('list',{},ctl.signal);ctl.abort();
 assert.equal((await pending).ok,false);
 deliver([]);env.condApi=original;
 assert.equal((await yes('list')).items.length,1);
 assert.equal(writes.length,0);
});
test('history, prefilled editor and screener use native controls without writing alerts',async()=>{
 const {yes,native,logs}=fixture();
 await yes('history');
 await yes('editor',{all,days:30});
 await yes('screener',{all,tf:undefined});
 assert.equal(native[0][0],'#cp-b-shot');
 assert.equal(native[1][1],false);assert.equal(native[1][2].till,'30');
 assert.equal(native[2][1],true);assert.equal(native[2][2].tf,'1h');
 assert.equal(native[2][2].all.length,2);
 assert.equal(logs.length,0);
});
