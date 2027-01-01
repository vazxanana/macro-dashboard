import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import test from 'node:test';

const source=readFileSync(new URL('../assets/cp-trade.js',import.meta.url),'utf8');
const id='Trade_Case-54321';
const draft={action:'draft',market:'nq',side:'buy',kind:'market',stop:90,target:120,lots:0.25};
function panel(){
  const noop=()=>{},calls=[],scrolled=[],nodes=[];
  function element(){
    const children=new Map();
    const node={dataset:{},style:{},classList:{toggle:noop},hidden:false,innerHTML:'',
      append:noop,prepend:noop,contains:()=>false,focus:noop,addEventListener:noop,setAttribute:noop,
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
    body:element(),documentElement:element(),getElementById:()=>null,addEventListener:noop};
  document.getElementById=q=>q==='cp-grid'?document.body:null;
  const window={navigator:{onLine:true},addEventListener:noop};
  const ctx={window,document,AbortController,setInterval:noop,clearInterval:noop,setTimeout:noop,clearTimeout:noop,
    getComputedStyle:()=>({getPropertyValue:()=>''}),fetch:async(url,init)=>{
      const body=JSON.parse(init.body);calls.push(body.action);
      if(body.action!=='chart-book')return new Promise(()=>{});
      if(state.pending)await state.pending;
      const copies=[state.book,...(state.extra?[state.extra]:[])].map((value,i)=>({state:value,key:'demo'+i,price:95,stop:90,target:110}));
      return {ok:true,json:async()=>({trades:[{ticket:id,market:'nq',side:'buy',kind:'limit',copies},...(state.others||[])],done:[],bad:state.bad||[],incomplete:state.incomplete})};
    }};
  runInNewContext(source,ctx);
  const api=window.CPTrade;
  api.mount({S:{act:0,cells:[{get k(){return state.key;}}]},C:{BY:{nq:{dec:2},eth:{dec:2}},fmtPx:v=>String(v),labelOf:k=>k},
    act:()=>cell,shown:()=>[{close:state.px}],cells:()=>[]});
  return {api,state,cell,scrolled,html:()=>nodes[0].innerHTML,readsOnly:()=>assert.ok(calls.every(x=>['chart-book','chart-accounts','obsidian-v3-all'].includes(x)),calls.join(','))};
}
test('native demo draft keeps stop, target and size for manual account check',async()=>{
 const p=panel();
 for(const [kind,entry] of [['market'],['limit',95],['stop',105]]){
  const result=await p.api.saturn({...draft,kind,...(entry?{entry}:{})});
  assert.ok(result.ok,result.text);assert.match(p.html(),/>Demo</);
  assert.match(p.html(),/data-f="stop" value="90"/);assert.match(p.html(),/data-f="target" value="120"/);
  assert.match(p.html(),/data-l value="0.25"/);assert.match(p.html(),/data-a="check"/);
  assert.doesNotMatch(p.html(),/data-a="send"/);
  if(entry)assert.ok(p.html().includes('data-f="entry" value="'+entry+'"'));
 }
 p.readsOnly();
});
test('no implied side, stop, market, coerced limit, live flag or invalid price',async()=>{
 const p=panel();
 for(const invalid of [{stop:undefined},{stop:101},{stop:-1},{stop:NaN},{stop:91.012},{lots:0},{side:'other'},
  {kind:'limit',entry:105},{kind:'stop',entry:95},{kind:'limit'},{entry:99},{market:'eth'},{live:true},{action:'send'}])
  assert.equal((await p.api.saturn({...draft,...invalid})).ok,false,JSON.stringify(invalid));
 p.cell.replay=true;assert.equal((await p.api.saturn(draft)).ok,false);
 assert.equal(p.html(),'');p.readsOnly();
});
test('each selected ticket action is review only with the exact visible ID',async()=>{
 for(const action of ['cancel','close','half','breakeven','modify']){
  const p=panel();p.state.book=action==='cancel'?'resting':'open';
  const result=await p.api.saturn({action,ticket:id,market:'nq',...(action==='modify'?{stop:94}:{})});
  assert.ok(result.ok,result.text);assert.match(p.html(),/Ticket Trade_Case-54321/);
  const selector=action==='modify'?'[data-a="save"]':'[data-act="'+action+'"]';
  assert.deepEqual(p.scrolled,[selector]);assert.ok(p.html().includes(selector.slice(1,-1)));
  if(action==='modify')assert.match(p.html(),/data-e="stop" value="94"/);
  p.readsOnly();
 }
});
test('stale or incompatible tickets cannot open a confirmation or editor',async()=>{
 const cancel={action:'cancel',market:'nq',ticket:id};
 for(const patch of [{ticket:id.toLowerCase()},{ticket:'all'},{ticket:'<malicious>'},{action:'close'},{action:'modify',stop:99}]){
  const p=panel();assert.equal((await p.api.saturn({...cancel,...patch})).ok,false);
  assert.equal(p.html(),'');p.readsOnly();
 }
 for(const mode of ['market','token','signal','guard','filled','mixed']){
  const p=panel(),ctl=new AbortController();let current=true,release;
  p.state.pending=new Promise(r=>release=r);
  const result=p.api.saturn(cancel,{current:()=>current,signal:ctl.signal});
  if(mode==='market')p.state.key='eth';
  if(mode==='token')p.cell.token++;
  if(mode==='signal')ctl.abort();
  if(mode==='guard')current=false;
  if(mode==='filled')p.state.book='open';
  if(mode==='mixed')p.state.extra='open';
  release();assert.equal((await result).ok,false,mode);assert.equal(p.html(),'');p.readsOnly();
 }
});
test('native tabs open without changing the account',async()=>{
 const p=panel();
 for(const tab of ['open','accounts','ticket']){
  const r=await p.api.saturn({action:'show',tab});assert.ok(r.ok,r.text);
  assert.ok(p.html().includes('aria-labelledby="ct-tab-'+tab+'"'));
 }
 p.readsOnly();
});

test('natural order review selects one fresh match on the active market without submitting',async()=>{
 for(const action of ['cancel','close','half','breakeven','modify']){
  const p=panel(),state=action==='cancel'?'resting':'open';
  p.state.book=state;
  const other={ticket:'Other_Case-54321',market:'nq',side:'buy',kind:'limit',copies:[{state,key:'demo3'}]};
  p.state.others=[{...other,side:'sell'},{...other,market:'eth',ticket:'Third_Case-54321'},
    {...other,ticket:'Final_Case-54321',copies:[{state:action==='cancel'?'open':'resting',key:'demo4'}]}];
  const cmd=Object.freeze({action,market:'nq',unique:true,side:'buy',...(action==='modify'?{target:115}:{})});
  const result=await p.api.saturn(cmd);
  assert.ok(result.ok,result.text);
  assert.equal(p.scrolled.length,1);p.readsOnly();
 }
});
test('natural cancellation never guesses between similar tickets or unreadable copies',async()=>{
 const cmd={action:'cancel',market:'nq',unique:true};
 const other={ticket:'Other_Case-54321',market:'nq',side:'buy',kind:'stop',copies:[{state:'resting',key:'demo2'}]};
 for(const patch of [{others:[other]},{others:[{...other,ticket:id}]},{extra:'open'},{extra:'unread'},
  {book:'open'},{incomplete:true},{incomplete:undefined},{bad:[{key:'demo1',why:'unavailable'}]},{others:[{...other,copies:[]}]},
  {others:[{...other,copies:Array(199).fill({state:'open',key:'demo2'})}]}]){
  const p=panel();Object.assign(p.state,patch);
  const result=await p.api.saturn(cmd);
  assert.equal(result.ok,false);assert.match(result.text,/Open/);
  assert.match(p.html(),/aria-labelledby="ct-tab-open"/);assert.deepEqual(p.scrolled,[]);p.readsOnly();
 }
 const p=panel();p.state.others=[other];
 assert.ok((await p.api.saturn({...cmd,kind:'limit'})).ok);p.readsOnly();
});
test('a natural selector cannot override an ID or bypass scope checks',async()=>{
 const cmd={action:'cancel',market:'nq',unique:true};
 for(const patch of [{ticket:id},{side:'long'},{kind:'all'},{unique:1},{market:'eth'},{market:undefined},{all:true}]){
  const p=panel();assert.equal((await p.api.saturn({...cmd,...patch})).ok,false);assert.equal(p.html(),'');p.readsOnly();
 }
 const p=panel();let release;p.state.pending=new Promise(r=>release=r);
 const result=p.api.saturn(cmd);p.cell.token++;release();
 assert.equal((await result).ok,false);assert.equal(p.html(),'');p.readsOnly();
});

test('exact ticket review also stops on an incomplete account refresh',async()=>{
 for(const patch of [{incomplete:true},{bad:[{key:'demo1',why:'unavailable'}]}]){
  const p=panel();Object.assign(p.state,patch);
  const result=await p.api.saturn({action:'cancel',ticket:id,market:'nq'});
  assert.equal(result.ok,false);assert.deepEqual(p.scrolled,[]);p.readsOnly();
 }
});
