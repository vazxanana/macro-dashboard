import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import test from 'node:test';

const source=readFileSync(new URL('../assets/cp-trade.js',import.meta.url),'utf8');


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
      if(body.action!=='chart-book')return new Promise(()=>{});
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
  const pick=(filter='all',other={})=>run({action:'pick',filter,...other});
  const review=(res,row,action)=>run(row.select(action),{pickCurrent:t=>res.current()&&row.matches(t)});
  const readsOnly=()=>assert.ok(calls.every(c=>['chart-book','chart-accounts','obsidian-v3-all'].includes(c)));
  return {state,cell,scrolled,run,pick,review,readsOnly,trades,html:()=>nodes[0].innerHTML};
}
test('current market picker respects side, states and per-ticket actions',async()=>{
 const p=panel(), all=await p.pick();
 assert.ok(all.ok,all.text);
 assert.equal(all.choices.length,3);
 const [a,b,c]=all.choices;
 assert.match(a.label,/buy limit pending.*95.*AAAAAA/);
 assert.doesNotMatch(a.label,/KKKKKK/);
 assert.equal(a.select('close'),null);assert.equal(c.select('cancel'),null);
 assert.deepEqual({...b.select('cancel')},{action:'cancel',market:'nq',ticket:'B'.repeat(16),picked:true});
 assert.deepEqual([...c.actions],['close','half','breakeven','modify']);
 assert.equal((await p.pick('resting')).choices.length,2);
 assert.equal((await p.pick('open',{side:'buy'})).choices.length,0);
 assert.equal((await p.pick('all',{side:'sell'})).choices.length,1);
 p.readsOnly();
});
test('selection rechecks copies and only highlights or opens an unmodified editor',async()=>{
 for(const action of ['cancel','half','close','breakeven','modify']){
  const p=panel(),r=await p.pick();
  const row=r.choices[action==='cancel'?1:2];
  p.trades[2].copies[0].pnl=25;
  const outcome=await p.review(r,row,action);
  assert.ok(outcome.ok,outcome.text);
  assert.equal(p.scrolled.length,1);
  if(action==='modify')assert.match(p.html(),/data-a="save"/);
  p.readsOnly();
 }
});
test('ambiguous cancel and modify retain only requested action and original levels',async()=>{
 for(const action of ['cancel','modify']){
  const p=panel();
  if(action==='modify')for(const t of p.trades.slice(0,2))t.copies[0].state='open';
  const request={action,unique:true,side:'buy',...(action==='modify'?{target:115}:{})};
  const r=await p.run(request);
  assert.equal(r.ok,false); assert.equal(r.choices.length,2);
  const row=r.choices[1];
  assert.deepEqual([...row.actions],[action]);
  request.target=127;
  if(action==='modify')assert.equal(row.select(action).target,115);
  const result=await p.review(r,row,action);
  assert.ok(result.ok,result.text);
  p.readsOnly();
 }
});
test('expired or replaced panel state and altered tickets fail closed',async()=>{
 for(const change of [p=>p.state.expired=true,p=>p.cell.token++,p=>p.cell.replay=true,p=>p.state.key='eth']){
  const p=panel(),r=await p.pick();
  change(p);assert.equal(r.current(),false);assert.equal(r.choices[0].select('cancel'),null);
 }
 for(const change of [p=>p.trades[0].at++,p=>p.trades[0].side='sell',p=>p.trades[0].copies[0].key='L'.repeat(43),
  p=>p.trades[0].copies[0].lots++,p=>p.trades[0].copies[0].target++,p=>p.trades[0].copies[0].stop++,
  p=>p.trades[0].copies[0].price++,p=>p.trades[0].copies[0].state='open',p=>p.trades[3].ticket=p.trades[0].ticket,
  p=>p.trades[0].copies.push({...p.trades[0].copies[0],key:'L'.repeat(43)}),p=>p.state.data.incomplete=true]){
  const p=panel(),r=await p.pick();change(p);
  assert.equal((await p.review(r,r.choices[0],'cancel')).ok,false,String(change));assert.deepEqual(p.scrolled,[]);p.readsOnly();
 }
});
test('picker rejects incomplete books, extra parameters and unguarded selections',async()=>{
 for(const change of [p=>p.state.data.checkedGroups=false,p=>p.state.data.incomplete=true,p=>p.state.data.bad.push({}),
  p=>p.trades[0].copies[0].state='unread',p=>p.trades[0].copies[0].lots=0,p=>p.trades[0].copies=[],
  p=>p.trades[0].copies.push({...p.trades[0].copies[0],state:'open',key:'L'.repeat(43)})]){
  const p=panel();change(p);assert.equal((await p.pick()).ok,false);p.readsOnly();
 }
 const p=panel();
 assert.equal((await p.pick('all',{ticket:'a'.repeat(16)})).ok,false);
 const row=(await p.pick()).choices[0];
 assert.equal((await p.run(row.select('cancel'))).ok,false);assert.deepEqual(p.scrolled,[]);p.readsOnly();
});
