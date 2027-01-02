import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import test from 'node:test';

const source=readFileSync(new URL('../assets/cp-trade.js',import.meta.url),'utf8');
function panel(){
  const noop=()=>{},calls=[],scrolled=[],nodes=[];
  function element(){
    const children=new Map();
    const node={dataset:{},style:{},classList:{toggle:noop},hidden:false,innerHTML:'',
      append:noop,prepend:noop,closest:()=>({open:false}),contains:()=>false,focus:noop,addEventListener(type,fn){if(type==='click')node.click=fn},setAttribute:noop,removeAttribute:noop,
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

  const cell={token:1,i:0};
  const state={key:'nq',px:100,labels:new Map(),writes:[],prefs:[],confirm:true};
  const document={hidden:false,createElement:()=>{const n=element();n.lastElementChild=element();nodes.push(n);return n;},
    body:element(),documentElement:element(),querySelector:()=>null,getElementById:()=>null,addEventListener:noop};
  document.getElementById=q=>q==='cp-grid'?document.body:null;
  const window={navigator:{onLine:true},addEventListener:noop};
  const localStorage={getItem:k=>state.labels.get(k)??null,setItem:(k,v)=>state.labels.set(k,v),removeItem:k=>state.labels.delete(k)};
  const ctx={window,document,localStorage,AbortController,setInterval:noop,clearInterval:noop,setTimeout:noop,clearTimeout:noop,
    getComputedStyle:()=>({getPropertyValue:()=>''}),fetch:async(url,init)=>{
      const body=JSON.parse(init.body);calls.push(body.action);
      if(body.action==='chart-accounts')return {ok:true,json:async()=>state.settings};
      if(body.action==='account-prefs'){
       if(body.account){state.writes.push(body);if(state.confirm)state.prefs=[{key:body.account,label:body.label}];}
       return {ok:true,json:async()=>({accounts:state.prefs})};
      }
      if(body.action==='chart-book')return {ok:true,json:async()=>({trades:[],done:[],bad:[]})};
      if(body.action==='obsidian-v3-all')return new Promise(()=>{});
      throw Error('Unexpected request');
    }};
  runInNewContext(source.replace('  function labelChange(', '  window.setFeed = v=>{snapshot=v;feed=new AbortController();}; function labelChange('),ctx);
  const api=window.CPTrade;
  api.mount({S:{act:0,cells:[{get k(){return state.key;}}]},C:{BY:{nq:{dec:2},eth:{dec:2}},fmtPx:v=>String(v),labelOf:k=>k},
    act:()=>cell,shown:()=>[{close:state.px}],cells:()=>[]});
  function confirmAccount(approve,isTrusted=true){
    window.msConfirm=approve;
    const button=nodes[0].querySelector('[data-a="account-review"]');
    button.dataset.a='account-review';
    return nodes[0].click({target:{closest:()=>button},isTrusted});
  }

  state.settings={state:'ok',settingsVersion:'v'.repeat(22),master:null,limits:{risk:{min:5,max:100},day:{min:50,max:1000},accounts:12},
    accounts:[{tail:'1234',kind:'demo',key,on:true,riskBps:25,dayBps:300}]};
  state.positions=[{ref,side:'buy',symbol:'NQ'}];
  state.stream={state:'verified',at:new Date().toISOString(),accounts:[{key,kind:'demo',tail:'1234',positions:state.positions}]};
  window.setFeed(state.stream);
  const guard={current:()=>true,reviewCurrent:()=>true,signal:new AbortController().signal};
  const review=(patch={})=>api.saturn({action:'label',market:'nq',scope:'account',tail:'1234',value:'London',...patch},guard);
  return {state,cell,calls,review,guard,confirmAccount,html:()=>nodes[0].innerHTML,check:()=>assert.ok(calls.every(x=>['chart-book','chart-accounts','account-prefs','obsidian-v3-all'].includes(x)),calls.join(','))};
}
const key='a'.repeat(43),ref='p'.repeat(16),storageKey='cp:label:'+key+':'+ref;
test('demo account labels require explicit confirmation and save only the selected label',async()=>{
 for(const value of ['London & NY',null]){
  const p=panel();
  if(value===null)p.state.prefs=[{key,label:'Before'}];
  const r=await p.review({value});
  assert.equal(r.ok,true,r.text);
  assert.match(p.html(),/Account label/);
  assert.equal(p.state.writes.length,0);
  await p.confirmAccount(()=>true,false);
  assert.equal(p.state.writes.length,0);
  await p.confirmAccount(()=>true);
  await p.confirmAccount(()=>true);
  assert.deepEqual(p.state.writes,[{action:'account-prefs',account:key,label:value??''}]);
  assert.match(p.html(),/Saved/);p.check();
 }
});
test('invalid label, mixed controls, ambiguous tail, live account or missing guard cannot write',async()=>{
 for(const patch of [{value:''},{value:' '.repeat(4)},{value:'a'.repeat(37)},{value:'a\nb'},{value:'a\u202eb'},
   {side:'sell'},{scope:'position',side:'long'},{scope:'all'},{account:key},{field:'role'},{dayBps:200},{tail:1234},{tail:'123'}]){
   const p=panel();assert.equal((await p.review(patch)).ok,false,JSON.stringify(patch));p.check();
 }
 for(const mode of ['double','live','guard']){
  const p=panel(),a=p.state.settings.accounts[0];
  if(mode==='double')p.state.settings.accounts.push({...a,key:'b'.repeat(43)});
  if(mode==='live')a.kind='live';
  if(mode==='guard')delete p.guard.reviewCurrent;
  assert.equal((await p.review()).ok,false,mode);p.check();
 }
});
test('declined, expired or superseded labels stay untouched',async()=>{
 for(const mode of ['decline','token','key','label','hidden']){
  const p=panel();assert.ok((await p.review()).ok);
  await p.confirmAccount(()=>{
   if(mode==='token')p.cell.token++;
   if(mode==='key')p.state.settings.accounts[0].key='b'.repeat(43);
   if(mode==='label')p.state.prefs=[{key,label:'Updated elsewhere'}];
   if(mode==='hidden')p.guard.reviewCurrent=()=>false;
   return mode!=='decline';
  });
  assert.equal(p.state.writes.length,0,mode);p.check();
 }
});
test('unverified account write never reports success',async()=>{
 const p=panel();p.state.confirm=false;
 assert.ok((await p.review()).ok);
 await p.confirmAccount(()=>true);
 assert.doesNotMatch(p.html(),/Saved/);p.check();
});
test('a unique position gets a per-device label and may clear it without account writes',async()=>{
 for(const value of ['London',null]){
  const p=panel();
  if(!value)p.state.labels.set(storageKey,'Previous');
  p.state.positions.push({symbol:'NQ',side:'sell',ref:'s'.repeat(16)});
  assert.equal((await p.review({scope:'position'})).ok,false);
  const result=await p.review({scope:'position',side:'buy',value});
  assert.ok(result.ok,result.text);
  assert.match(p.html(),/NQ buy position label/);
  await p.confirmAccount(()=>true);
  assert.equal(p.state.labels.get(storageKey),value??undefined);
  assert.equal(p.state.writes.length,0);p.check();
 }
});
test('stale, replaced or ambiguous positions fail closed before the write',async()=>{
 for(const mode of ['replace','account','age','error','symbol','side','double','local']){
  const p=panel();assert.ok((await p.review({scope:'position'})).ok);
  await p.confirmAccount(()=>{
   const a=p.state.stream.accounts[0];
   if(mode==='replace')a.positions[0].ref='b'.repeat(16);
   if(mode==='account')a.kind='live';
   if(mode==='age')p.state.stream.at=new Date(Date.now()-60000).toISOString();
   if(mode==='error')a.error=true;
   if(mode==='symbol')a.positions[0].symbol='ES';
   if(mode==='side')a.positions[0].side='sell';
   if(mode==='double')a.positions.push({...a.positions[0],ref:'z'.repeat(16)});
   if(mode==='local')p.state.labels.set(storageKey,'Other');
   return true;
  });
  assert.equal(p.state.labels.get(storageKey),mode==='local'?'Other':undefined,mode);
  assert.equal(p.state.writes.length,0);p.check();
 }
});
