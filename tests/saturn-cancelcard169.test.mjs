import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import test from 'node:test';

const source=readFileSync(new URL('../assets/cp-trade.js',import.meta.url),'utf8').replace(
 'function attachDemoReview(outcome,review) {',
 'function attachDemoReview(outcome,review) {return {...outcome,review};');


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
  const cell={token:1,i:0},state={key:'nq',px:100,writes:[],accounts:[{key:'K'.repeat(43),tail:'1234',kind:'demo'}]};
  const document={hidden:false,createElement:()=>{const n=element();n.lastElementChild=element();nodes.push(n);return n;},
    body:element(),documentElement:element(),querySelector:()=>null,getElementById:()=>null,addEventListener:noop};
  document.getElementById=q=>q==='cp-grid'?document.body:null;
  const window={navigator:{onLine:true},addEventListener:noop};
  const ctx={window,document,AbortController,setInterval:noop,clearInterval:noop,setTimeout:noop,clearTimeout:noop,
    getComputedStyle:()=>({getPropertyValue:()=>''}),fetch:async(url,init)=>{
      const body=JSON.parse(init.body);calls.push(body.action==='account-prefs' && Object.keys(body).length>1?'account-prefs-write':body.action);
      if(body.action==='chart-accounts')return {ok:true,json:async()=>({accounts:structuredClone(state.accounts)})};
      if(body.action==='chart-manage'){
        state.writes.push(body);
        if(state.lost)throw Error('network offline');
        const results=state.results??body.expectedKeys.map(key=>({key,state:body.act==='cancel'?'cancelled':'closed'}));
        return {ok:true,json:async()=>({results})};
      }
      if(body.action!=='chart-book')return {ok:true,json:async()=>({accounts:[]})};
      if(state.pending)await state.pending;
      return {ok:true,json:async()=>structuredClone(state.data)};
    }};
  runInNewContext(source,ctx);
  const api=window.CPTrade;
  api.mount({S:{act:0,cells:[{get k(){return state.key;}}]},C:{BY:{nq:{dec:2},eth:{dec:2}},fmtPx:v=>String(v),labelOf:k=>k},
    act:()=>cell,shown:()=>[{close:state.px}],cells:()=>[]});
  const ticket=(c,side='buy',status='resting',market='nq')=>({
    ticket:c.repeat(16),market,side,kind:status==='resting'?'limit':'now',at:1,
    copies:[{state:status,key:'K'.repeat(43),lots:0.15,price:status==='resting'?95:100,stop:side==='buy'?90:110,target:side==='buy'?110:90}]});
  const trades=[ticket('A'),ticket('B'),ticket('C','sell','open'),ticket('D','buy','resting','eth')];
  state.data={trades,checkedGroups:true,bad:[],done:[],incomplete:false};
  const guard={reviewCurrent:()=>!state.expired};
  const run=(q,extra={})=>api.saturn({market:'nq',...q},{...guard,...extra});
  const review=(action='cancel')=>run({action,ticket:trades[action==='close'?2:0].ticket});
  return {state,cell,run,review,trades,calls};
}
const yes=()=>true;
test('only confirmation sends the selected ticket and exact expected keys once',async()=>{
 for(const action of ['cancel','close']){
  const {state,review,trades,calls}=panel();
  const t=trades[action==='close'?2:0];
  t.copies.push({...t.copies[0],key:'B'.repeat(43)});
  state.accounts.push({key:'B'.repeat(43),tail:'5678',kind:'demo'});
  const r=await review(action);
  assert.ok(r.review.valid(),r.text);
  assert.equal(state.writes.length,0);
  assert.ok(r.review.lines.some(line=>line.includes(t.ticket)));
  const first=r.review.execute(yes);
  await r.review.execute(yes);
  assert.match(await first,action==='cancel'?/Cancelled 2/:/Closed 2/);
  assert.deepEqual(state.writes,[{action:'chart-manage',trade:t.ticket,act:action==='close'?'close-open':'cancel',expectedKeys:['B'.repeat(43),'K'.repeat(43)]}]);
  assert.equal(r.review.valid(),false);
  assert.ok(calls.filter(c=>c==='chart-book').length>=2);
  assert.ok(calls.filter(c=>c==='chart-accounts').length>=2);
 }
});
test('changes to any reviewed copy, status, account or ticket stop the write',async()=>{
 for(const change of [
  (t,s)=>s.data.incomplete=true,(t,s)=>s.data.bad.push('bad'),(t,s)=>s.data.checkedGroups=false,
  (t,s)=>s.data.trades.push({...t}),(t,s)=>s.accounts[0].kind='live',(t,s)=>s.accounts.length=0,
  (t,s)=>s.accounts.push({...s.accounts[0]}),t=>t.at++,t=>t.market='eth',t=>t.side='sell',t=>t.kind='stop',
  t=>t.copies[0].state='open',t=>t.copies[0].price++,t=>t.copies[0].stop++,t=>t.copies[0].target++,
  t=>t.copies[0].lots=1,t=>t.copies[0].key='B'.repeat(43),t=>t.copies.push({...t.copies[0]})
 ]){
  const p=panel(),r=await p.review();
  change(p.trades[0],p.state);
  assert.match(await r.review.execute(yes),/Nothing sent/,String(change));
  assert.equal(p.state.writes.length,0);
 }
});
test('hidden or expired review, second chat request, changed panel and post-read changes stop execution',async()=>{
 for(const change of [p=>p.state.expired=true,p=>p.cell.token++,p=>p.state.key='eth',p=>p.cell.replay=true,p=>p.state.dismissed=true]){
  const p=panel(),r=await p.review();
  let resume;p.state.pending=new Promise(resolve=>resume=resolve);
  const sent=r.review.execute(()=>!p.state.dismissed);
  change(p);resume();
  assert.match(await sent,/Nothing sent/);
  assert.equal(p.state.writes.length,0);
 }
 const p=panel(),r=await p.review();
 await p.review();assert.equal(r.review.valid(),false);
 assert.equal(p.state.writes.length,0);
});
test('unknown responses and unverified copies never claim completion or retry',async()=>{
 for(const results of [null,[],[{key:'K'.repeat(43),state:'open',why:'filled'}],[{key:'Y'.repeat(43),state:'cancelled'}]]){
  const p=panel(),r=await p.review();
  p.state.results=results;p.state.lost=results===null;
  assert.match(await r.review.execute(yes),/Check Open and cTrader/);
  await r.review.execute(yes);
  assert.equal(p.state.writes.length,1);
 }
});
test('no inline confirmation without a complete checked book or on unsupported actions',async()=>{
 const p=panel();p.state.data.checkedGroups=false;
 assert.equal((await p.review()).review,undefined);
 const other=panel();
 assert.equal((await other.run({action:'half',ticket:other.trades[2].ticket})).review,undefined);
 assert.equal(other.state.writes.length,0);
});
