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
   append(child){this.children.push(child);if(child.dataset.draftButtons)controls=child;},
   remove(){this.isConnected=false;for(const b of this.children)b.isConnected=false;controls=null;}};
 }
 const log={querySelector:()=>controls};
 Object.assign(c,{element,log,live:null,moods:null,busy:false,scrollLatest:noop,clearBacktest:noop,
  input:{value:'',focus:noop},message(...m){messages.push(m);log.lastElementChild=element('div');log.lastElementChild.dataset.role=m[0];}});
 c.window.AureumPageCompanion.pet.saturnTrade=(q,g)=>{
  calls.push({q,g});
  return {ok:true,kind:q.kind||'market',text:'private 19800',current:()=>valid};
 };
 return {c,calls,work,messages,button:key=>controls?.children.find(b=>b.dataset.draftAction===key),
  open:()=>c.tradeTurn({action:'inspect'},()=>false,false),expire:()=>valid=false};
}
test('review offers only alternate draft types and sizing, with private prices',async()=>{
 const {button,open,calls,messages}=fixture();
 await open();
 assert.equal(button('market'),undefined);
 assert.ok(button('limit')&&button('stop')&&button('preview'));
 assert.equal(button('send'),undefined);
 assert.equal(messages.at(-1)[8].private,true);
 assert.ok(!messages.at(-1)[7].includes('19800'));
 const limit=button('limit');
 await limit.onclick();await limit.onclick();
 assert.equal(calls.length,2);
 assert.equal(calls[1].q.kind,'limit');
 assert.equal(calls[1].q.action,'adjust');
 assert.ok(calls[1].g.draftCurrent());
 assert.ok(button('market'));
 await button('preview').onclick();
 assert.equal(calls[2].q.action,'preview');
 assert.equal(button('limit'),undefined);
});
test('old ticket replies and unfinished messages cannot change a draft',async()=>{
 for(const mode of ['draft','input','chat','driver','local']){
  const {button,open,calls,c,expire}=fixture();
  await open();
  if(mode==='draft')expire();
  if(mode==='input')c.input.value='new message';
  if(mode==='chat')c.message('user','other');
  if(mode==='driver')c.window.AureumPageCompanion.pet={};
  if(mode==='local')c.localOnly.checked=true;
  await button('stop').onclick();
  assert.equal(calls.length,1,mode);
 }
});
test('driver rechecks original draft and market after loading the trade panel',async()=>{
 let kept=true;
 const {driver,calls}=setup(()=>{kept=false;});
 const q={action:'adjust',kind:'limit'};
 assert.equal((await driver.saturnTrade(q,{...guard,draftCurrent:()=>kept})).ok,false);
 assert.equal(calls.length,0);
 assert.equal((await driver.saturnTrade({action:'inspect'},guard)).ok,true);
 assert.equal(calls[0].market,'nq');
});
