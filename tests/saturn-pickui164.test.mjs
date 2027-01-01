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
  need:async()=>{change(c);return {mount:noop,saturn:(q,guard)=>{calls.push({q,guard});return {ok:true}}}}};
 const driver=runInNewContext(section(chart,'  function petDriver(){','  // what assets/saturn-control.js reads')+
  section(chart,'  const canTrade =','  function ideaHost()')+';petDriver()',c);
 return {driver,c,calls};
}
function conversation(){
 const messages=[],work=[],calls=[];
 const pet={saturnTrade:(q,g)=>{calls.push(g);return new Promise(()=>{})}};
 const c={window:{AureumPageCompanion:{pet}},input:{},clearRecovery(){},clearPageRun(){},localOnly:{checked:false},
  disposed:false,identityReady:true,planning:null,status:{},stop:{},AbortController,setTimeout,clearTimeout,
  message:(...args)=>messages.push(args),working:b=>work.push(b)};
 runInNewContext(section(chat,' let activeStop=null;',' function runChartTask(')+section(chat,' async function tradeTurn(',' async function ask('),c);
 return {c,messages,work,calls};
}

function fixture(){
 const {c,messages,work}=conversation();
 const calls=[];
 let controls,valid=true;
 const noop=()=>{};
 function element(tag){
  return {tag,dataset:{},children:[],isConnected:true,style:{},setAttribute:noop,
   append(child){this.children.push(child);if(child.dataset.pickButtons)controls=child;},
   replaceChildren(){for(const b of this.children)b.isConnected=false;this.children=[];},remove(){this.isConnected=false;for(const b of this.children)b.isConnected=false;controls=null;}};
 }
 const log={querySelector:key=>key==='[data-pick-buttons]'?controls:null};
 Object.assign(c,{element,log,live:null,moods:null,busy:false,scrollLatest:noop,clearBacktest:noop,
  input:{value:'',focus:noop},message(...m){messages.push(m);log.lastElementChild=element('div');log.lastElementChild.dataset.role=m[0];}});

 const choices=Array.from({length:5},(_,i)=>({
   label:'private order '+i,
   actions:i===2?['close','half','breakeven','modify']:['cancel','modify'],
   select:action=>({action,picked:true,market:'nq',ticket:'DemoTrade000000'+i}),
   matches:t=>t.ticket==='DemoTrade000000'+i
 }));
 c.window.AureumPageCompanion.pet.saturnTrade=(q,g)=>{
  calls.push({q,g});
  if(q.picked)return {ok:true,text:'Review in Trade'};
  return {ok:q.action==='pick',text:'Choose a ticket',choices:q.unique?choices.map(c=>({...c,actions:[q.action]})):choices,current:()=>valid};
 };
 const open=(q={action:'pick',filter:'all'})=>c.tradeTurn(q,()=>false,false);
 const buttons=key=>controls?.children.filter(b=>b.dataset.pickAction===key)||[];
 return {c,calls,messages,buttons,open,expire:()=>valid=false};
}
test('second pending ticket opens one review and keeps identifiers out of chat and speech',async()=>{
 const {calls,messages,buttons,open}=fixture();
 await open({action:'cancel',unique:true});
 const second=buttons('cancel')[1];
 await Promise.all([second.onclick(),second.onclick()]);
 assert.equal(calls.length,2);
 assert.equal(calls[1].q.ticket,'DemoTrade0000001');
 assert.equal(calls[1].q.action,'cancel');
 assert.equal(calls[1].g.pickCurrent({ticket:'DemoTrade0000001'}),true);
 assert.equal(calls[1].g.pickCurrent({ticket:'DemoTrade0000000'}),false);
 assert.ok(messages.filter(m=>m[0]==='assistant').every(m=>m[8].private));
 assert.doesNotMatch(JSON.stringify(messages),/DemoTrade|private order/);
});
test('paging and refreshing retain the requested filter and never reuse row numbers',async()=>{
 const {calls,buttons,open}=fixture();
 await open({action:'pick',filter:'resting',side:'sell'});
 const old=buttons('cancel')[0];
 buttons('next')[0].onclick();
 await old.onclick();
 assert.equal(calls.length,1);
 assert.equal(buttons('prev').length,1);
 await buttons('refresh')[0].onclick();
 assert.equal(calls[1].q.side,'sell');
 buttons('next')[0].onclick();
 await buttons('modify')[1].onclick();
 assert.equal(calls[2].q.ticket,'DemoTrade0000004');
 assert.equal(calls[2].q.action,'modify');
});
test('expired, detached, changed and local-only conversations cannot open reviews',async()=>{
 for(const key of ['expired','draft','later','local','driver','busy']){
  const {c,calls,buttons,open,expire}=fixture();
  await open();
  if(key==='expired')expire();
  if(key==='draft')c.input.value='test';
  if(key==='later')c.message('user','new');
  if(key==='local')c.localOnly.checked=true;
  if(key==='driver')c.window.AureumPageCompanion.pet={};
  if(key==='busy')c.busy=true;
  await buttons('half')[0].onclick();
  assert.equal(calls.length,1,key);
 }
});
test('host passes the verified choice callback only on a ready active chart',async()=>{
 const {driver,calls}=setup();
 const pickCurrent=()=>true;
 const q={action:'cancel',picked:true,ticket:'DemoTrade0000001'};
 assert.equal((await driver.saturnTrade(q,guard)).ok,false);
 assert.equal((await driver.saturnTrade(q,{...guard,pickCurrent})).ok,true);
 assert.equal(calls[0].guard.pickCurrent,pickCurrent);
 assert.equal(calls[0].q.market,'nq');
 const stale=setup(c=>c.CELLS[0].token++);
 assert.equal((await stale.driver.saturnTrade({action:'pick',filter:'all'},guard)).ok,false);
 assert.equal(stale.calls.length,0);
});

test('a numbered reply is limited to the visible page and the offered actions',async()=>{
 const {c,calls,open,buttons}=fixture();
 await open({action:'cancel',unique:true});
 buttons('next')[0].onclick();
 await c.ticketReply('Choose the second one.',()=>false,false);
 assert.equal(calls[1].q.ticket,'DemoTrade0000004');
 assert.equal(calls[1].q.action,'cancel');
 await open();
 await c.ticketReply('review chart ticket 3 for half close',()=>false,false);
 assert.equal(calls[3].q.ticket,'DemoTrade0000002');
 assert.equal(calls[3].q.action,'half');
});
test('a missing action, changed chart or mixed request never infers an order',async()=>{
 for(const q of ['choose the second one','review ticket 2 for half close','select the third one and buy','choose the first one?','review ticket 3 for full close']){
  const {c,calls,open,expire}=fixture();
  await open();
  if(q.endsWith('full close'))expire();
  await c.ticketReply(q,()=>false,false);
  assert.equal(calls.length,1,q);
 }
});
