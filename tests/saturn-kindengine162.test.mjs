import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const source=readFileSync(new URL('../assets/cp-trade.js',import.meta.url),'utf8');
const draft={action:'draft',kind:'market',side:'buy',stop:90,target:120,lots:0.25};
const inspect={action:'inspect'},preview={action:'preview'};
const change=(kind,entry)=>({action:'adjust',kind,...(entry===undefined?{}:{entry})});

function panel(){
 const noop=()=>{},nodes=[],requests=[],cell={i:0,token:1},state={px:100,market:'nq',allowed:true};
 function node(){
  return {dataset:{},style:{},classList:{toggle:noop},hidden:false,innerHTML:'',
   append:noop,prepend:noop,contains:()=>false,focus:noop,addEventListener:noop,setAttribute:noop,
   removeAttribute:noop,scrollIntoView:noop,querySelector:q=>q==='input:focus'||q==='.ct-plan'?null:node()};
 }
 const document={hidden:false,body:node(),documentElement:node(),createElement(){
   const n=node();n.lastElementChild=node();nodes.push(n);return n;
 },querySelector:()=>null,getElementById:q=>q==='cp-grid'?document.body:null,addEventListener:noop};
 const window={navigator:{onLine:true},addEventListener:noop};
 runInNewContext(source,{window,document,AbortController,setInterval:noop,clearInterval:noop,setTimeout:noop,clearTimeout:noop,
  getComputedStyle:()=>({getPropertyValue:()=>''}),fetch:async(url,init)=>{
   const data=JSON.parse(init.body);requests.push(data);
   if(data.action!=='chart-preview')return new Promise(()=>{});
   return {ok:true,json:async()=>({state:'ok',ticket:'checked',plans:[{ok:true,key:'a'.repeat(43),lots:0.25,risk:3,ccy:'USD'}]})};
  }});
 const api=window.CPTrade;
 api.mount({S:{act:0,cells:[{get k(){return state.market;}}]},C:{BY:{nq:{dec:2}},fmtPx:v=>String(v),labelOf:k=>k},
  act:()=>cell,shown:()=>[{close:state.px}],cells:()=>[],allowed:()=>state.allowed});
 const send=(cmd,guard)=>api.saturn({market:'nq',...cmd},guard);
 async function ok(cmd,guard){
  const reply=await send(cmd,guard);assert.equal(reply.ok,true,reply.text);return reply;
 }
 return {state,cell,document,send,ok,html:()=>nodes[0].innerHTML,requests};
}

test('switching from market to pending and back preserves fixed fields and invalidates preview without sending',async()=>{
 const p=panel();await p.ok(draft);await p.ok(preview);
 const html=p.html(),before=p.requests.length,initial=await p.ok(inspect);
 assert.equal(initial.current(),true);assert.equal(initial.kind,'market');
 assert.match(initial.text,/buy market.*market price 100.*stop 90.*target 120.*0.25 lots.*Sizes checked/);
 assert.equal(p.html(),html);assert.match(html,/data-a="send"/);
 const result=await p.ok(change('pending',96));
 assert.equal(initial.current(),false);assert.equal(result.current(),true);
 assert.match(result.text,/buy limit.*entry 96.*stop 90.*target 120.*0.25 lots/);
 assert.doesNotMatch(p.html(),/data-a="send"/);
 const market=await p.ok(change('market'));
 assert.equal(result.current(),false);assert.equal(market.kind,'market');
 assert.doesNotMatch(p.html(),/data-f="entry"/);
 assert.equal(p.requests.length,before);
 await p.ok(preview);
 assert.equal(market.current(),false);
 assert.deepEqual(p.requests.at(-1),{action:'chart-preview',market:'nq',kind:'now',side:'buy',px:100,entry:null,stop:90,target:120,lots:0.25});
});
test('literal waiting types preserve side locks and generic waiting follows the actual entry',async()=>{
 for(const side of ['buy','sell']){
  const p=panel(),buy=side==='buy';
  await p.ok({...draft,side,stop:buy?90:110,target:buy?120:80});
  for(const kind of ['limit','stop']){
   const below=buy===(kind==='limit'),price=below?97.5:102.5;
   const typed=await p.ok(change(kind));
   assert.equal(typed.kind,kind);assert.ok(typed.text.includes('entry '+price));
   assert.equal((await p.send({action:'adjust',entry:below?105:95})).ok,false);
   assert.equal((await p.send(change(kind,below?105:95))).ok,false);
   const generic=await p.ok(change('pending'));
   assert.ok(generic.text.includes('entry '+price));
   assert.equal((await p.ok(change('pending',below?105:95))).kind,kind==='limit'?'stop':'limit');
   await p.ok(change('market'));
  }
  assert.ok(!p.requests.some(r=>r.action==='chart-preview'||r.action==='chart-send'));
 }
});
test('automatic sizing and R follow the new entry, explicit none stays empty',async()=>{
 const p=panel();await p.ok(draft);
 await p.ok({action:'adjust',r:2});await p.ok({action:'adjust',lots:null});
 assert.match((await p.ok(change('limit',96))).text,/target 108 \(2R\).*automatic sizing/);
 assert.match((await p.ok(change('market'))).text,/target 120 \(2R\)/);
 await p.ok({action:'adjust',target:null});await p.ok(change('stop',105));
 await p.ok(preview);assert.equal(p.requests.at(-1).target,null);
 assert.equal(p.requests.at(-1).kind,'stop');assert.equal('lots' in p.requests.at(-1),false);
});
test('invalid adjustments preserve preview, inputs, and precise draft binding',async()=>{
 const p=panel();await p.ok(draft);await p.ok(preview);
 const initial=await p.ok(inspect),html=p.html(),n=p.requests.length;
 for(const cmd of [change('market',96),change('stop',95),change('limit',110),change('pending',100),
  change('pending',120),change('pending',90),change('pending',97.555),change('pending','95'),change('pending',NaN),
  change('limit',null),change('now'),{...change('pending'),stop:80},{...change('market'),send:true},
  {...inspect,send:true},{...inspect,market:'eth'}]){
  assert.equal((await p.send(cmd)).ok,false,JSON.stringify(cmd));
  assert.equal(p.html(),html);assert.equal(initial.current(),true);
 }
 assert.equal(p.requests.length,n);
});
test('draft controls expire on chart, review or ticket changes and fail closed in replay',async()=>{
 const p=panel();assert.equal((await p.send(inspect)).ok,false);
 await p.ok(draft);
 let live=true,chat=true;
 const read=await p.ok(inspect,{current:()=>chat,reviewCurrent:()=>live});
 chat=false;assert.equal(read.current(),true);live=false;assert.equal(read.current(),false);
 const old=await p.ok(inspect);await p.ok(draft);assert.equal(old.current(),false);
 const fresh=await p.ok(inspect);p.cell.token++;assert.equal(fresh.current(),false);
 for(const [obj,key,value] of [[p.cell,'replay',true],[p.cell,'stale',true],[p.state,'px',0],[p.state,'allowed',false],[p.document,'hidden',true]]){
  const v=obj[key],before=await p.ok(inspect);obj[key]=value;
  assert.equal(before.current(),false);
  for(const cmd of [inspect,change('limit')])assert.equal((await p.send(cmd)).ok,false);
  obj[key]=v;
 }
});
