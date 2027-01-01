import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import C from '../assets/cp-core.js';
import A from '../assets/cp-script-alerts.js';
import R from '../assets/cp-rules.js';
const src=readFileSync(new URL('../assets/charts-pro.js',import.meta.url),'utf8');
const cut=(a,b)=>src.slice(src.indexOf(a),src.indexOf(b,src.indexOf(a)));
const code=cut('  const salOf =','  const salCtx =')+cut('  let FAR =','  const farSend =')+
 cut('  function petDriver(){','  // what assets/saturn-control.js reads')+';petDriver().chartScriptAlerts';
function fixture(){
 const x={t:'custom',sid:'scrA'},record={id:x.sid,name:'Cross',lang:'pine',code:'private indicator source',at:12};
 const S={act:0,n:1,cells:[{k:'xau',tf:'5m'}],sal:[],ind:[x]};
 const P={get:id=>id===x.sid?record:null,drawn:id=>record,libraries:()=>({})};
 const c={i:0,bars:Array(10).fill({close:2}),key:'xau|5m',studyKey:'xau|5m',token:5};
 const server=[],calls=[],seen={};
 const env={C,S,act:()=>c,CELLS:[c],ACCT_U:'a',GUEST:false,VT:false,POP:false,VIEW:null,setTimeout,clearTimeout,
  ls:{get:()=>JSON.stringify(seen)},built:()=>false,shown:v=>v.bars,inds:()=>env.draws++,save:()=>env.saved++,draws:0,saved:0,
  chartPineContext:()=>({mintick:0.01,pointValue:1}),salRun:()=>({a:{defs:[{title:'Up'},{title:'Down'}]}}),
  window:{CPS:P,CPSA:A,CPR:R,msConfirm:async()=>true,MXPush:{scripts:async body=>{
   if(body){
    calls.push(body);
    if(body.op==='script-off')server.splice(server.findIndex(r=>r.id===body.id),1);
    else server.splice(0,server.length,{id:'watch1',s:body.s,k:body.k,tf:body.tf,h:body.h,name:body.name,w:[...body.w],on:true});
   }
   return {scripts:structuredClone(server),devices:1};
  }}}};
 const run=runInNewContext(code,env);
 const ask=(action,review,index=1,signal)=>run({action,...(review?{revision:review.revision,index}:{})},signal);
 const yes=async(...a)=>{const r=await ask(...a);assert.ok(r.ok,r.text);return r;};
 return {env,c,S,x,record,run,ask,yes,server,calls};
}
test('chart choices are private, indexed, reversible and local by default',async()=>{
 const {yes,ask,calls,S,env,run}=fixture();
 const list=await yes('list');
 assert.equal(list.items.length,2);
 assert.equal(JSON.stringify(list).includes('private indicator source'),false);
 assert.equal((await ask('enable')).ok,false);
 const added=await yes('enable',list);
 assert.equal(S.sal[0].w,'c:Up');
 assert.equal(added.items[0].canBackground,true);
 assert.equal(env.draws,1);
 assert.equal((await ask('disable',list)).ok,false);
 await yes('disable',added);
 assert.equal(S.sal.length,0);
 assert.equal(calls.length,0);
 assert.equal((await run({action:'sound',on:false})).sound,false);
 assert.equal(env.window.msAlertSnd,false);
 assert.equal((await run({action:'sound',on:'false'})).ok,false);
});
test('private copy needs consent and tracks subsequent choices until the final one is disabled',async()=>{
 const {yes,env,calls,server}=fixture();
 const added=await yes('enable',await yes('list'));
 env.window.msConfirm=async()=>false;
 const declined=await yes('background',added);
 assert.equal(calls.length,0);
 env.window.msConfirm=async prompt=>prompt.includes('private copy');
 const active=await yes('background',declined);
 assert.equal(active.items[0].canBackground,false);
 assert.equal(calls[0].code,'private indicator source');
 const second=await yes('enable',active,2);
 assert.equal(server[0].w.join(','),'c:Up,c:Down');
 const one=await yes('disable',second);
 assert.equal(server[0].w.join(','),'c:Down');
 await yes('disable',one,2);
 assert.equal(server.length,0);
 assert.equal(calls.at(-1).op,'script-off');
});
test('separate server list rejects reordering and stops only remote monitoring',async()=>{
 const {yes,ask,S,server}=fixture();
 const local=await yes('background',await yes('enable',await yes('list')));
 assert.equal((await ask('stopBackground',local)).ok,false);
 const remote=await yes('backgroundList');
 assert.equal(remote.backgroundList,true);
 server[0].id='replaced';
 assert.equal((await ask('stopBackground',remote)).ok,false);
 assert.equal(server.length,1);
 const stopped=await yes('stopBackground',await yes('backgroundList'));
 assert.equal(stopped.items.length,0);
 assert.equal(S.sal.length,1);
});
test('no upload after edits, context switches or aborted approval',async()=>{
 for(const change of [x=>x.record.code='new',x=>x.x.in={n:5},x=>x.c.token++,x=>x.env.ACCT_U='other',x=>x.S.cells[0].tf='15m']){
  const x=fixture();
  const on=await x.yes('enable',await x.yes('list'));
  x.env.window.msConfirm=async()=>{change(x);return true;};
  assert.equal((await x.ask('background',on)).ok,false);
  assert.equal(x.calls.length,0);
 }
 const x=fixture(),ctl=new AbortController();
 const on=await x.yes('enable',await x.yes('list'));
 x.env.window.msConfirm=()=>new Promise(()=>{});
 const op=x.ask('background',on,1,ctl.signal);ctl.abort();
 assert.equal((await op).ok,false);
 await x.yes('list');
 assert.equal(x.calls.length,0);
});
test('ineligible timeframes and off-chart choices cannot create background copies',async()=>{
 const x=fixture();
 x.S.cells[0].tf='1m';x.c.key=x.c.studyKey='xau|1m';
 const on=await x.yes('enable',await x.yes('list'));
 assert.equal(on.items[0].canBackground,false);
 assert.equal((await x.ask('background',on)).ok,false);
 x.S.ind=[];
 const away=await x.yes('list');
 assert.equal(away.items[0].away,true);
 await x.yes('disable',away);
 assert.equal(x.S.sal.length,0);
});
test('local activation tolerates an offline server, but an unverified write never reports success',async()=>{
 const x=fixture();
 x.env.window.MXPush.scripts=async()=>{throw Error('offline');};
 const local=await x.yes('enable',await x.yes('list'));
 assert.match(local.text,/could not be checked/);
 x.env.window.MXPush.scripts=async()=>({scripts:[]});
 assert.equal((await x.ask('background',local)).ok,false);
 assert.equal(x.S.sal.length,1);
});
test('read-only sessions, mismatched hints and replay have no access',async()=>{
 for(const patch of [{ACCT_U:''},{VT:true},{VIEW:true},{POP:true},{GUEST:true}]){
  const x=fixture();Object.assign(x.env,patch);
  assert.equal((await x.ask('list')).ok,false);
 }
 const x=fixture();x.c.replay=true;
 assert.equal((await x.ask('list')).ok,false);
 x.c.replay=false;x.env.window.localStorage={getItem:()=>'{"u":"b"}'};
 assert.equal((await x.ask('list')).ok,false);
});
