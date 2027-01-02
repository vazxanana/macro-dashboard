import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import test from 'node:test';

const source=readFileSync(new URL('../assets/cp-trade.js',import.meta.url),'utf8');
const id='Trade_Case-54321';
const draft={action:'draft',market:'nq',side:'buy',kind:'market',stop:90,target:120,lots:0.25};
function panel(){
  const noop=()=>{},calls=[],scrolled=[],nodes=[],previews=[];
  function element(){
    const children=new Map();
    const node={dataset:{},style:{},classList:{toggle:noop},hidden:false,innerHTML:'',
      append:noop,prepend:noop,contains:()=>false,focus:noop,addEventListener(type,fn){if(type==='click')node.click=fn},setAttribute:noop,removeAttribute:noop,
      querySelector(q){
        if(q==='input:focus'||q==='.ct-plan')return null;
        if(!children.has(q)){
          const item=element();
          item.scrollIntoView=()=>scrolled.push(q);children.set(q,item);
        }
        return children.get(q);
      }};
    return node;
  }
  const cell={token:1,i:0},state={key:'nq',px:100,book:'resting',incomplete:false};
  const document={hidden:false,createElement:()=>{const n=element();n.lastElementChild=element();nodes.push(n);return n;},
    body:element(),documentElement:element(),querySelector:()=>null,getElementById:()=>null,addEventListener:noop};
  document.getElementById=q=>q==='cp-grid'?document.body:null;
  const window={navigator:{onLine:true},addEventListener:noop};
  const ctx={window,document,AbortController,setInterval:noop,clearInterval:noop,setTimeout:noop,clearTimeout:noop,
    getComputedStyle:()=>({getPropertyValue:()=>''}),fetch:async(url,init)=>{
      const body=JSON.parse(init.body);calls.push(body.action==='account-prefs' && Object.keys(body).length>1?'account-prefs-write':body.action);
      if(body.action==='chart-set' && state.settings){
        state.saved=body;
        return {ok:true,json:async()=>({...state.settings,accounts:[{...state.settings.accounts[0],riskBps:body.riskBps}]})};
      }
      if(body.action==='chart-accounts' && state.settings){
        if(state.settingsPending)await state.settingsPending;
        return {ok:true,json:async()=>structuredClone(state.settings)};
      }
      if(body.action==='account-prefs' && state.settings && Object.keys(body).length===1)
        return {ok:true,json:async()=>({accounts:state.names||[]})};
      if(body.action==='chart-preview'){
        previews.push(body);
        if(state.previewPending)await state.previewPending;
        if(state.reply)return {ok:true,json:async()=>state.reply};
        return {ok:true,json:async()=>({state:'ok',ticket:'checked-'+previews.length,
          plans:[{ok:true,key:'a'.repeat(43),lots:0.25,risk:3,ccy:'USD'}]})};
      }
      if(body.action!=='chart-book'){
        if(state.settings && body.action!=='obsidian-v3-all')throw Error('Unexpected account request');
        return new Promise(()=>{});
      }
      if(state.pending)await state.pending;
      const copies=[state.book,...(state.extra?[state.extra]:[])].map((value,i)=>({state:value,key:'demo'+i,price:95,stop:90,target:110}));
      return {ok:true,json:async()=>({trades:[{ticket:id,market:'nq',side:'buy',kind:'limit',copies},...(state.others||[])],done:[],bad:state.bad||[],incomplete:state.incomplete})};
    }};
  runInNewContext(source,ctx);
  const api=window.CPTrade;
  api.mount({S:{act:0,cells:[{get k(){return state.key;}}]},C:{BY:{nq:{dec:2},eth:{dec:2}},fmtPx:v=>String(v),labelOf:k=>k},
    act:()=>cell,shown:()=>[{close:state.px}],cells:()=>[]});
  function confirmAccount(approve,isTrusted=true){
    window.msConfirm=approve;
    const button=nodes[0].querySelector('[data-a="account-review"]');
    button.dataset.a='account-review';
    return nodes[0].click({target:{closest:()=>button},isTrusted});
  }
  return {api,state,cell,scrolled,calls,previews,confirmAccount,html:()=>nodes[0].innerHTML,readsOnly:()=>assert.ok(calls.every(x=>['chart-book','chart-accounts','obsidian-v3-all'].includes(x)),calls.join(','))};
}
const demoAccount={tail:'1234',kind:'demo',key:'a'.repeat(43),on:true,riskBps:25,dayBps:300};
const accountCommand=(field,value)=>({action:'account',market:'nq',tail:'1234',field,...(value===undefined?{}:{value})});
function accountPanel(...accounts){
 const p=panel();
 p.state.settings={state:'ok',settingsVersion:'v'.repeat(22),master:null,
  limits:{risk:{min:5,max:100},day:{min:50,max:1000},accounts:12},
  accounts:accounts.length?accounts:[{...demoAccount}]};
 p.assertAccountReads=()=>assert.ok(p.calls.every(x=>['chart-book','chart-accounts','account-prefs','obsidian-v3-all'].includes(x)),p.calls.join(','));
 return p;
}

const lookup={action:'findLabel',market:'nq',value:'london'};
const london={key:demoAccount.key,label:'London'};
test('name lookup highlights a unique demo row and makes read requests only',async()=>{
 const p=accountPanel({...demoAccount},{...demoAccount,key:'b'.repeat(43)});
 p.state.names=[london,{key:'b'.repeat(43),label:'London B'}];
 const r=await p.api.saturn(lookup);
 assert.ok(r.ok,r.text);
 assert.match(p.html(),/London/);
 assert.ok(p.scrolled.includes('[data-acc="'+demoAccount.key+'"]'));
 assert.doesNotMatch(p.html(),/data-a="account-review"/);
 p.assertAccountReads();
});
test('no fuzzy, duplicate, missing, real or malformed account may be selected',async()=>{
 for(const mode of ['duplicate','missing','live','malformed','partial','repeated','extra']){
  const p=accountPanel({...demoAccount},{...demoAccount,key:'b'.repeat(43)});
  p.state.names=[{...london}];
  if(mode==='duplicate')p.state.names.push({key:'b'.repeat(43),label:'LONDON'});
  if(mode==='missing')p.state.names=[];
  if(mode==='live')p.state.settings.accounts[0].kind='live';
  if(mode==='malformed')p.state.names[0].key=p.state.settings.accounts[0].key='broken';
  if(mode==='partial')p.state.names[0].label='London desk';
  if(mode==='repeated')p.state.names.push(london);
  const r=await p.api.saturn(mode==='extra'?{...lookup,role:'master'}:lookup);
  assert.equal(r.ok,false,mode);
  assert.equal(p.scrolled.length,0);
  p.assertAccountReads();
 }
});
test('changed charts invalidate a lookup before selection',async()=>{
 const p=accountPanel();
 p.state.names=[london];
 let resume;
 p.state.settingsPending=new Promise(r=>resume=r);
 const result=p.api.saturn(lookup);
 p.cell.token++;resume();
 assert.equal((await result).ok,false);
 assert.equal(p.scrolled.length,0);
 p.assertAccountReads();
});
import tasks from '../assets/pet-tasks.js';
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

test('label commands remain private, local and chart-bound',async()=>{
 const {c,messages}=conversation(),{driver,calls}=setup();
 c.window.AureumPageCompanion.pet=driver;
 c.window.AureumPetTasks=tasks;
 runInNewContext(section(chat,' function demoTradeRequest(',' async function tradeTurn('),c);
 for(const q of ['rename demo 1234 to London','show demo account named London','label my buy position on demo 1234 as Breakout']){
  await c.tradeTurn(c.demoTradeRequest(q),()=>false,false);
  assert.equal(calls.at(-1).market,'nq');
  assert.equal(messages.at(-1)[8].private,true);
  assert.doesNotMatch(JSON.stringify(messages),/1234|London|Breakout/);
 }
 assert.equal(calls.length,3);
 assert.equal(c.demoTradeRequest('rename demo to London').action,'clarify');
 assert.equal(c.demoTradeRequest('show live account named Private').action,'clarify');
});
