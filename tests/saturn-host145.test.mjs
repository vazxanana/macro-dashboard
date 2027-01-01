import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const read=name=>readFileSync(new URL('../assets/'+name+'.js',import.meta.url),'utf8');
const section=(s,a,b)=>s.slice(s.indexOf(a),s.indexOf(b,s.indexOf(a)));
const chart=read('charts-pro'),chat=read('global-companion');
const guard={current:()=>true,signal:new AbortController().signal};
function setup(change=()=>{}){
 const noop=()=>{},calls=[];
 const c={ACCT_OWN:true,VT:false,ACCT_U:'owner',C:{},act:noop,shown:noop,note:noop,document:{hidden:false},
  CELLS:[{token:1,fresh:true,key:'nq|1m',studyKey:'nq|1m',bars:[{}]}],S:{act:0,n:1,cells:[{k:'nq',tf:'1m'}]},
  need:async()=>{change(c);return {mount:noop,saturn:q=>{calls.push(q);return {ok:true}}}}};
 const driver=runInNewContext(section(chart,'  function petDriver(){','  // what assets/saturn-control.js reads')+
  section(chart,'  const canTrade =','  function ideaHost()')+';petDriver()',c);
 return {driver,c,calls};
}
test('only the active chart can supply the demo market',async()=>{
 const {driver,calls}=setup();
 for(const q of [{action:'send'},{action:'draft',market:'es'}])assert.equal((await driver.saturnTrade(q,guard)).ok,false);
 await driver.saturnTrade({action:'draft'},guard);
 await driver.saturnTrade({action:'show',tab:'open',ticket:'discard'},guard);
 assert.deepEqual(JSON.parse(JSON.stringify(calls)),[{action:'draft',market:'nq'},{action:'show',tab:'open'}]);
});
test('changes during panel loading invalidate review',async()=>{
 for(const change of [c=>c.ACCT_OWN=false,c=>c.VT=true,c=>c.ACCT_U='other',c=>c.document.hidden=true,
  c=>c.S.n++,c=>c.CELLS[0].token++,c=>c.CELLS[0].fresh=false,c=>c.CELLS[0].replay=true,
  c=>c.CELLS[0].stale=true,c=>c.S.cells[0].k='es',c=>c.S.cells[0].tf='5m']){
  const {driver,calls}=setup(change);
  assert.equal((await driver.saturnTrade({action:'cancel'},guard)).ok,false,String(change));
  assert.equal(calls.length,0);
 }
});
function conversation(){
 const messages=[],work=[],calls=[];
 const pet={saturnTrade:(q,g)=>{calls.push(g);return new Promise(()=>{})}};
 const c={window:{AureumPageCompanion:{pet}},input:{},clearRecovery(){},clearPageRun(){},localOnly:{checked:false},
  disposed:false,identityReady:true,planning:null,status:{},stop:{},AbortController,setTimeout,clearTimeout,
  message:(...args)=>messages.push(args),working:b=>work.push(b)};
 runInNewContext(section(chat,' let activeStop=null;',' function runChartTask(')+section(chat,' async function tradeTurn(',' async function ask('),c);
 return {c,messages,work,calls};
}
test('stop releases a hung order review and keeps ticket details private',async()=>{
 const {c,messages,work,calls}=conversation();
 const pending=c.tradeTurn({action:'cancel',ticket:'AbCd1234EfGh5678'},()=>false,false);
 assert.ok(c.stopActive());await pending;
 assert.ok(calls[0].signal.aborted);
 assert.deepEqual(work,[true,false]);
 assert.doesNotMatch(JSON.stringify(messages),/AbCd/);
 assert.match(messages.at(-1)[1],/Stopped/);
});
test('voice review and local-only mode cannot reach the account',async()=>{
 const {c,calls}=conversation();
 await c.tradeTurn({action:'draft'},()=>false,true);
 c.localOnly.checked=true;
 await c.tradeTurn({action:'cancel'},()=>false,false);
 assert.equal(calls.length,0);
});

test('every planner drawing tool activates and the cursor clears it independently of Explore',async()=>{
 const {driver,c}=setup();
 c.C={labelOf:()=> 'NQ',TF:{'1m':{l:'1m'}}};
 const planner=section(read('saturn-planner'),'  const TOOLS=[[','  const BARE=');
 const tools=runInNewContext(planner+';TOOLS.map(t=>t[0])');
 assert.ok(tools.length>=27);
 let selected,photos=0;
 c.window={MSDraw:{tool:id=>{selected=id},state:()=>({tool:selected})}};
 c.picture=()=>photos++;
 for(const id of [...tools,'']){
  assert.equal(await driver.do({do:'tool',id}),'ok');
  assert.equal(selected,id||null);
 }
 await driver.do({do:'tool',k:'picture'});
 assert.equal(photos,1);
 for(const a of [{id:'img'},{id:undefined},{id:'r',k:'picture'}])await assert.rejects(driver.do({do:'tool',...a}),/supported/);
 c.window.MSDraw.tool=()=>{};
 await assert.rejects(driver.do({do:'tool',id:'f'}),/did not switch/);
});

test('order help stays local and mixed requests never forward an exact ticket to the planner',async()=>{
 const {c,calls,messages}=conversation();
 runInNewContext(section(chat,' function demoTradeRequest(',' async function tradeTurn('),c);
 const help=c.demoTradeRequest('How do I cancel an order?');
 assert.equal(help.action,'help');
 await c.tradeTurn(help,()=>false,false);
 assert.match(messages.at(-1)[1],/cancel my pending order/);
 assert.equal(calls.length,0);
 for(const q of ['cancel order AbCd1234EfGh5678 then buy','What is ticket AbCd1234EfGh5678?']){
  const r=c.demoTradeRequest(q);
  assert.equal(r.action,'clarify');
  assert.doesNotMatch(r.text,/AbCd1234/);
 }
 assert.equal(c.demoTradeRequest('draw trade idea then plot fibonacci'),undefined);
});
