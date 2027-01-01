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
      append:noop,prepend:noop,contains:()=>false,focus:noop,addEventListener:noop,setAttribute:noop,removeAttribute:noop,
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
      const body=JSON.parse(init.body);calls.push(body.action);
      if(body.action==='chart-preview'){
        previews.push(body);
        if(state.previewPending)await state.previewPending;
        if(state.reply)return {ok:true,json:async()=>state.reply};
        return {ok:true,json:async()=>({state:'ok',ticket:'checked-'+previews.length,
          plans:[{ok:true,key:'a'.repeat(43),lots:0.25,risk:3,ccy:'USD'}]})};
      }
      if(body.action!=='chart-book')return new Promise(()=>{});
      if(state.pending)await state.pending;
      const copies=[state.book,...(state.extra?[state.extra]:[])].map((value,i)=>({state:value,key:'demo'+i,price:95,stop:90,target:110}));
      return {ok:true,json:async()=>({trades:[{ticket:id,market:'nq',side:'buy',kind:'limit',copies},...(state.others||[])],done:[],bad:state.bad||[],incomplete:state.incomplete})};
    }};
  runInNewContext(source,ctx);
  const api=window.CPTrade;
  api.mount({S:{act:0,cells:[{get k(){return state.key;}}]},C:{BY:{nq:{dec:2},eth:{dec:2}},fmtPx:v=>String(v),labelOf:k=>k},
    act:()=>cell,shown:()=>[{close:state.px}],cells:()=>[]});
  return {api,state,cell,scrolled,calls,previews,html:()=>nodes[0].innerHTML,readsOnly:()=>assert.ok(calls.every(x=>['chart-book','chart-accounts','obsidian-v3-all'].includes(x)),calls.join(','))};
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

const preview={action:'preview',market:'nq'}, discard={action:'discard',market:'nq'};
const adjust=fields=>({action:'adjust',market:'nq',...fields});
const guard=()=>({current:()=>true,reviewCurrent:()=>true,signal:new AbortController().signal});
async function accept(p,cmd){
 const r=await p.api.saturn(Object.freeze({...cmd}),guard());
 assert.equal(r.ok,true,JSON.stringify(cmd)+' '+r.text);
}
function noWrites(p){
 assert.ok(p.calls.every(x=>['chart-preview','chart-book','chart-accounts','obsidian-v3-all'].includes(x)),p.calls.join(','));
}
test('sizing checks and rechecks the current draft without submitting a ticket',async()=>{
 const p=panel();
 await accept(p,draft);
 for(const count of [1,2]){
  await accept(p,preview);
  assert.equal(p.previews.length,count);
  assert.deepEqual(p.previews.at(-1),{action:'chart-preview',market:'nq',kind:'now',side:'buy',px:100,entry:null,stop:90,target:120,lots:0.25});
  assert.match(p.html(),/data-a="send"/);
  assert.doesNotMatch(p.html(),/checked-/);
 }
 await accept(p,adjust({stop:95}));
 assert.doesNotMatch(p.html(),/data-a="send"/);
 assert.match(p.html(),/data-f="stop" value="95"/);
 await accept(p,preview);
 assert.equal(p.previews.at(-1).stop,95);
 await accept(p,discard);
 assert.doesNotMatch(p.html(),/data-a="send"|data-f="stop"/);
 assert.equal((await p.api.saturn(preview,guard())).ok,false);
 assert.equal(p.previews.length,3);noWrites(p);
});
test('adjusting pending entries, reward multiples, lot size and automatic sizing preserves order type',async()=>{
 for(const [kind,entry,next] of [['limit',95,96],['stop',105,106]]){
  const p=panel();
  await accept(p,{...draft,kind,entry});
  await accept(p,adjust({entry:next}));
  await accept(p,adjust({lots:0.5}));
  for(const r of [1,2,3]){
   await accept(p,adjust({r}));
   await accept(p,preview);
   assert.deepEqual(p.previews.at(-1),{action:'chart-preview',market:'nq',kind,side:'buy',px:100,entry:next,stop:90,target:next+(next-90)*r,lots:0.5});
  }
  await accept(p,adjust({target:131}));
  await accept(p,preview);
  assert.equal(p.previews.at(-1).target,131);
  await accept(p,adjust({lots:null}));
  await accept(p,adjust({target:null}));
  await accept(p,preview);
  assert.equal(p.previews.at(-1).target,null);
  assert.equal(Object.hasOwn(p.previews.at(-1),'lots'),false);noWrites(p);
 }
});
test('invalid corrections never overwrite the active ticket or start a size check',async()=>{
 const p=panel();await accept(p,draft);
 const fields=()=>p.html().match(/<input[^>]+>/g),original=fields();
 for(const cmd of [{...preview,send:true},{...discard,all:true},{...preview,market:'eth'},
  ...[{}, {stop:101},{target:99},{target:0},{stop:null},{entry:95},{stop:95.001},{stop:NaN},{stop:'95'},
   {lots:0},{lots:Infinity},{lots:1001},{r:0},{r:4},{r:1.5},{r:'2'},{side:'sell'},{stop:92,target:110},
   {market:'eth',stop:95},{stop:95,send:true}].map(adjust)]){
  assert.equal((await p.api.saturn(cmd,guard())).ok,false,JSON.stringify(cmd));
  assert.deepEqual(fields(),original);
 }
 p.readsOnly();
 const pending=panel();await accept(pending,{...draft,kind:'limit',entry:95});
 assert.equal((await pending.api.saturn(adjust({entry:105}),guard())).ok,false);
 assert.match(pending.html(),/data-f="entry" value="95"/);
 pending.readsOnly();
});
test('draft actions require the matching ticket in view',async()=>{
 for(const setup of ['empty','switched','hidden','market','replay']){
  const p=panel();
  if(setup!=='empty')await accept(p,draft);
  if(setup==='switched')await accept(p,{action:'show',tab:'accounts'});
  if(setup==='hidden')p.api.toggle();
  if(setup==='market')p.state.key='eth';
  if(setup==='replay')p.cell.replay=true;
  // Only adjustments and sizing consume a price. Discard just clears local fields.
  for(const q of [adjust({stop:95}),preview,...(setup==='replay'?[]:[discard])])
   assert.equal((await p.api.saturn(q,guard())).ok,false,setup+' '+q.action);
  p.readsOnly();
 }
});
test('late sizing replies cannot enable submission after abort, chart changes or invalid pending prices',async()=>{
 for(const mode of ['signal','guard','token','market','replay','crossed']){
  const p=panel(),ctl=new AbortController();
  await accept(p,{...draft,kind:'limit',entry:95});
  let resolve,current=true;
  p.state.previewPending=new Promise(r=>resolve=r);
  const result=p.api.saturn(preview,{current:()=>current,reviewCurrent:()=>current,signal:ctl.signal});
  await Promise.resolve();
  assert.equal(p.previews.length,1,mode);
  if(mode==='signal')ctl.abort();
  if(mode==='guard')current=false;
  if(mode==='token')p.cell.token++;
  if(mode==='market')p.state.key='eth';
  if(mode==='replay')p.cell.replay=true;
  if(mode==='crossed')p.state.px=94;
  resolve();assert.equal((await result).ok,false,mode);
  assert.doesNotMatch(p.html(),/data-a="send"/);noWrites(p);
 }
});

test('a combined draft and sizing request still requires manual confirmation',async()=>{
 const p=panel();await accept(p,{...draft,preview:true});
 assert.equal(p.previews.length,1);
 assert.match(p.html(),/data-a="send"/);noWrites(p);
});
test('a failed recheck never leaves the previous checked ticket available to send',async()=>{
 for(const reply of [{plans:[]},{plans:[{ok:false,key:'a'.repeat(43),why:'Disabled'}]},{ticket:'invalid',plans:[]},{}]){
  const p=panel();await accept(p,{...draft,preview:true});
  p.state.reply=reply;
  assert.equal((await p.api.saturn(preview,guard())).ok,false);
  assert.doesNotMatch(p.html(),/data-a="send"/);noWrites(p);
 }
});
