import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import BT from '../assets/backtest-engine.js';
const src=readFileSync(new URL('../assets/ms-paper.js',import.meta.url),'utf8');
function engine(hint='alice'){
 const store=new Map(), localStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)};
 if(hint)store.set('ms-acct',JSON.stringify({u:hint}));
 const pane={dataset:{},contains:()=>false,addEventListener(){}};
 const document={documentElement:{dataset:{role:'member'}},getElementById:id=>id==='ms-pp'?pane:null,querySelector:()=>null,addEventListener(){}};
 const bar={time:Math.floor(Date.now()/60000)*60,open:100,high:100,low:100,close:100};
 const cell={k:'xau',tf:'1m',replay:false},chart={act:0,cells:[cell]};
 const host={account:'alice',key:'xau',canManage:u=>u==='alice',TZ:0,insts:{xau:{label:'Gold',dec:2}},m1:()=>[bar],atr:()=>[],since:async()=>[]};
 let enabled=true;
 const env={document,BT,localStorage,msPaperHost:host,cpState:()=>chart,msPaperOn:v=>v===undefined?enabled:(enabled=v),
  setInterval(){},setTimeout(){},dispatchEvent(){},addEventListener(){},Event,getComputedStyle:()=>({getPropertyValue:()=>''})};
 env.window=env;
 runInNewContext(src,env);
 const ask=(action,x={})=>env.msPaperCommand({action,...x});
 const yes=(action,x)=>{const r=ask(action,x);assert.equal(r.ok,true,r.text);return r;};
 return {env,store,host,cell,chart,bar,ask,yes,document};
}
test('paper ledger uses the signed-in host on direct arrival, and does not accept a conflicting account',()=>{
 const {yes,ask,store}=engine(null);
 const draft=yes('draft',{side:'buy',stop:99,target:102});
 assert.equal(store.has('ms-paper-me'),false);
 const placed=yes('place',{revision:draft.revision});
 assert.equal(placed.positions.length,1);
 assert.equal(JSON.parse(store.get('ms-paper-alice')).acct.positions.length,1);
 assert.equal(ask('place',{revision:draft.revision}).ok,false);
 store.set('ms-acct','{"u":"bob"}');
 assert.equal(ask('status').ok,false);
 assert.equal(ask('close',{id:1}).ok,false);
 assert.equal(engine('bob').ask('status').ok,false);
});
test('paper mode, signed-in account, chart and replay guard all read and write operations',()=>{
 for(const mutate of [x=>x.cell.replay=true,x=>x.chart.pop=true,x=>x.document.documentElement.dataset.role='public',
  x=>x.host.canManage=()=>false,x=>x.store.delete('ms-acct'),x=>x.cell.k='es']){
  const x=engine();
  x.yes('draft',{side:'sell'});
  mutate(x);
  for(const op of ['place','status','open','hide','discard','csv'])assert.equal(x.ask(op).ok,false);
  assert.equal(x.env.msPaper().positions.length,0);
 }
 const x=engine();
 x.yes('hide');
 assert.equal(x.ask('draft',{side:'buy'}).off,true);
 x.yes('open');
 assert.equal(x.ask('reset').ok,false);
});
test('closed prices and invalid or replaced drafts cannot create paper trades',()=>{
 const {ask,yes,bar,env}=engine();
 for(const params of [{stop:102},{target:99},{at:0},{stop:Infinity},{side:'both'},{side:'buy',market:'es'}])
  assert.equal(ask('draft',{side:'buy',...params}).ok,false);
 const d=yes('draft',{side:'buy',stop:99,target:103});
 assert.equal(ask('draft',{side:'sell'}).ok,false);
 bar.time-=3600;
 assert.match(ask('place').text,/closed/);
 assert.equal(env.msPaper().positions.length,0);
 bar.time+=3600;
 yes('discard');
 yes('draft',{side:'buy',stop:99,target:103});
 assert.equal(ask('place',{revision:d.revision}).ok,false);
 bar.close=0;
 assert.equal(ask('place').ok,false);
});
test('paper pending orders remain separate from positions, cannot flip type and require the correct ID',()=>{
 const {ask,yes,bar}=engine();
 yes('draft',{side:'sell',at:105,stop:110,target:95});
 bar.close=106;
 assert.equal(ask('place').ok,false);
 bar.close=100;
 const res=yes('place');
 assert.equal(res.orders[0].type,'limit');
 const id=res.orders[0].id;
 assert.equal(ask('close',{id}).ok,false);
 assert.equal(ask('cancel',{id:id+1}).ok,false);
 assert.equal(yes('cancel',{id}).orders.length,0);
 assert.equal(ask('cancel',{id}).ok,false);
});
test('paper trade edits, break-even and partial closes use current prices and stale buttons expire',()=>{
 const {ask,yes,bar}=engine();
 yes('draft',{side:'buy',stop:97,target:104});
 const {positions,revision}=yes('place'),id=positions[0].id;
 assert.equal(ask('be',{id}).ok,false);
 assert.equal(ask('stop',{id,value:101}).ok,false);
 assert.equal(ask('target',{id,value:99}).ok,false);
 yes('stop',{id,value:98});
 yes('target',{id,value:null});
 assert.equal(ask('close',{id,revision}).ok,false);
 bar.close=101;
 assert.equal(yes('be',{id}).positions[0].stop,100);
 const half=yes('half',{id});
 assert.equal(half.positions.length,1);
 assert.equal(yes('close',{id,revision:half.revision}).positions.length,0);
 assert.match(yes('history').text,/1 closed/);
});

test('paper defaults use only native choices and cannot change a pending review',()=>{
 const {yes,ask,store}=engine();
 const old=yes('settings');
 old.options.risk.push(40);
 assert.equal(ask('configure',{field:'risk',value:40}).ok,false);
 assert.equal(ask('configure',{field:'balance',value:1}).ok,false);
 const now=yes('configure',{field:'risk',value:0.5,revision:old.revision});
 assert.equal(now.settings.risk,0.5);
 assert.equal(JSON.parse(store.get('ms-paper-alice')).risk,0.5);
 assert.equal(ask('configure',{field:'tgtR',value:3,revision:old.revision}).ok,false);
 yes('configure',{field:'tgtR',value:3});
 yes('draft',{side:'buy',stop:99});
 assert.equal(ask('configure',{field:'stopAtr',value:1.5}).ok,false);
 const p=yes('place').positions[0];
 assert.equal(p.target,103);
 const state=yes('configure',{field:'tgtR',value:0});
 assert.equal(state.settings.tgtR,0);
 assert.equal(state.positions[0].target,103);
});
