import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import C from '../assets/cp-core.js';

const src=readFileSync(new URL('../assets/charts-pro.js',import.meta.url),'utf8');
const code=src.slice(src.indexOf('  function petDriver(){'),src.indexOf('  // what assets/saturn-control.js reads'));
const pair=[{market:'xau',frame:'1h'},{market:'btc',frame:'4h'}];

function fixture(){
 const S=C.normState({});S.n=1;S.act=0;S.lay='1x1';S.cells[0]={k:'nq',tf:'1h'};
 const CELLS=[],events=[];
 const load=i=>{
  const c=CELLS[i],s=S.cells[i];
  c.token++;c.key=s.k+'|'+s.tf;c.studyKey=c.key;c.bars=Array(100);c.fresh=true;c.stale=false;
 };
 function ensure(i){if(!CELLS[i]){CELLS[i]={i,token:0};load(i);}}
 ensure(0);
 const ctx={C,S,CELLS,window:{},document:{hidden:false},WIDE:{matches:true},ACCT_U:'member',GUEST:false,VT:false,VIEW:false,POP:false,
  lookLayoutRevision:0,allowed:true,act:()=>CELLS[S.act],bar(){},wl(){},setTimeout,
  layout(n){events.push('layout');S.n=n;S.lay=C.layFor(n);ctx.lookLayoutRevision++;for(let i=0;i<n;i++)ensure(i);},
  market1(i,k){events.push('market'+i);S.cells[i].k=k;load(i);},
  tf1(i,tf){events.push('frame'+i);S.cells[i].tf=tf;load(i);},
  setAct(i){events.push('active'+i);S.act=i;}
 };
 const driver=runInNewContext(code+';petDriver()',ctx);
 return {ctx,S,CELLS,events,run:(targets=pair)=>driver.chartBatchPanels(targets,()=>ctx.allowed)};
}

test('opens a horizontal pair and revisits verified panels without changing the market',async()=>{
 const f=fixture(),result=await f.run();
 assert.equal(result.ok,true,result.text);
 assert.equal(f.S.lay,'2x1');
 assert.deepEqual(f.CELLS.map(c=>c.key),['xau|1h','btc|4h']);
 for(const i of [0,1,0]){assert.ok(result.select(i));assert.ok(result.current(i));assert.equal(f.S.act,i);}
 for(const i of [-1,2,1.1,'0',undefined])assert.equal(result.select(i),false);
 assert.equal(f.S.act,0);
});
test('requests every target before waiting and rejects stale cache until all have refreshed',async()=>{
 const f=fixture(),calls=[],pending=[];
 const set=f.ctx.tf1;
 f.ctx.tf1=(i,tf)=>{set(i,tf);calls.push(i);f.CELLS[i].stale=true;f.CELLS[i].fresh=false;};
 f.ctx.setTimeout=fn=>pending.push(fn);
 const result=f.run([...pair,{market:'xau',frame:'4h'},{market:'eth',frame:null}]);
 assert.deepEqual(calls,[0,1,2,3]);assert.equal(f.S.n,4);
 assert.equal(f.CELLS[3].key,'eth|1h');
 for(const c of f.CELLS.slice(0,3)){c.fresh=true;c.stale=false;}
 pending.shift()();await Promise.resolve();await Promise.resolve();
 assert.equal(pending.length,1);
 f.CELLS[3].fresh=true;f.CELLS[3].stale=false;
 pending.shift()();
 const view=await result;assert.ok(view.ok,view.text);assert.ok(view.select(3));
});
test('unknown, duplicated, unsupported and malformed requests never alter layout',async()=>{
 for(const targets of [[],[pair[0]],Array(5).fill(pair[0]),[pair[0],pair[0]],pair.concat([null]),
  [pair[0],{market:'btc',frame:'1s'}],[pair[0],{market:'xau',frame:'13h'}],
  [pair[0],{market:'constructor',frame:'1h'}],[pair[0],{market:'btc',frame:'1h',side:'buy'}]]){
  const f=fixture();
  assert.equal((await f.run(targets)).ok,false);assert.equal(f.events.length,0);
 }
});
test('a missing timeframe follows the active chart with a compatible default for crypto',async()=>{
 const f=fixture();f.S.cells[0].tf='1Y';
 const view=await f.run([{market:'xau',frame:null},{market:'btc',frame:null},{market:'nq',frame:null}]);
 assert.equal(view.ok,true,view.text);
 assert.deepEqual(f.CELLS.map(c=>c.key),['xau|1Y','btc|1h','nq|1h']);
});
test('replay, popout, guest, account change or user cancellation cannot start an operation',async()=>{
 for(const change of [c=>c.VT=true,c=>c.VIEW=true,c=>c.GUEST=true,c=>c.POP=true,c=>c.ACCT_U=null,c=>c.WIDE.matches=false,
  c=>c.document.hidden=true,c=>c.allowed=false,c=>c.CELLS[0].replay=true,c=>c.CELLS[0].past=true,c=>c.CELLS[0].pick=true,
  c=>c.window.localStorage={getItem:()=>'{"u":"different"}'}]){
  const f=fixture();change(f.ctx);assert.equal((await f.run()).ok,false);assert.equal(f.events.length,0);
 }
});
test('changed candles or manual intervention invalidate all later panel actions',async()=>{
 for(const change of [c=>c.S.act=1,c=>c.S.lay='1x2',c=>c.S.n=1,c=>c.S.cells[1].k='es',c=>c.CELLS[1].token++,
  c=>c.lookLayoutRevision++,c=>c.S.cells[1]={...c.S.cells[1]},c=>c.CELLS[1]={...c.CELLS[1]},
  c=>c.CELLS[1].replay=true,c=>c.CELLS[1].past=true,c=>c.CELLS[1].stale=true,c=>c.CELLS[1].studyKey='nq|1h',
  c=>c.CELLS[1].bars=[],c=>c.allowed=false,c=>c.ACCT_U='another']){
  const f=fixture(),view=await f.run();change(f.ctx);
  assert.equal(view.current(0),false);assert.equal(view.select(1),false);
  assert.ok(!f.events.includes('active1'));
 }
});
test('guard cancellation while waiting returns without moving focus',async()=>{
 const f=fixture();
 f.ctx.wl=()=>{f.CELLS[1].fresh=false;};
 f.ctx.setTimeout=fn=>{f.ctx.allowed=false;fn();};
 assert.equal((await f.run()).ok,false);assert.ok(!f.events.includes('active1'));
});

test('follow-up requests keep visible intervals by market even after a focus switch or reorder',async()=>{
 const f=fixture();
 await f.run();
 f.ctx.setAct(1);
 const next=pair.map(({market})=>({market,frame:null}));
 assert.ok((await f.run(next)).ok);
 assert.deepEqual(f.CELLS.map(c=>c.key),['xau|1h','btc|4h']);
 assert.ok((await f.run(next.reverse())).ok);
 assert.deepEqual(f.CELLS.map(c=>c.key),['btc|4h','xau|1h']);
 next[0].frame='1h';
 assert.ok((await f.run(next)).ok);
 assert.deepEqual(f.CELLS.map(c=>c.key),['btc|1h','xau|1h']);
});
test('hidden slots cannot supply an interval and ambiguous requests leave the layout untouched',async()=>{
 const f=fixture();
 f.S.cells[1]={k:'btc',tf:'4h'};
 assert.ok((await f.run([pair[0],{market:'btc',frame:null}])).ok);
 assert.equal(f.CELLS[1].key,'btc|1h');
 assert.ok((await f.run([...pair,{market:'xau',frame:'4h'}])).ok);
 f.events.length=0;
 const result=await f.run([pair[1],{market:'xau',frame:null}]);
 assert.equal(result.ok,false);
 assert.match(result.text,/multiple panels/);
 assert.deepEqual(f.events,[]);
});
