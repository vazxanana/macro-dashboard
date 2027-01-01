import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import C from '../assets/cp-core.js';

const source=readFileSync(new URL('../assets/charts-pro.js',import.meta.url),'utf8');
const code=source.slice(source.indexOf('  function petDriver(){'),source.indexOf('  // what assets/saturn-control.js reads'));
function fixture(n=2){
 const S=C.normState({}),events=[];
 S.n=n;S.act=n-1;S.lay=n===2?'1x2':C.layFor(n);
 S.cells=[{k:'xau',tf:'1h'},{k:'btc',tf:'4h'},{k:'eth',tf:'15m'},{k:'xau',tf:'4h'}];
 const CELLS=S.cells.map(({k,tf},i)=>({i,token:4,key:k+'|'+tf,studyKey:k+'|'+tf,fresh:true,bars:Array(50)}));
 const ctx={S,C,CELLS,window:{},document:{hidden:false},WIDE:{matches:true},ACCT_U:'account',GUEST:false,VT:false,VIEW:false,POP:false,
  lookLayoutRevision:2,act:()=>CELLS[S.act],layout:()=>events.push('layout'),bar:()=>events.push('bar'),wl:()=>events.push('wl'),
  market1:()=>events.push('market'),tf1:()=>events.push('tf'),setAct:i=>{events.push(i);S.act=i;}};
 const driver=runInNewContext(code+';petDriver()',ctx);
 const snapshot=driver.chartVisiblePanels();
 const run=(targets=snapshot.panels,guard=()=>true)=>driver.chartBatchPanels(targets,guard,snapshot);
 return {driver,ctx,S,CELLS,snapshot,run,events};
}

for(const n of [2,3,4])test('reuse '+n+' charts in their existing layout without reloading or changing focus',async()=>{
 const {snapshot,run,S,events}=fixture(n);
 assert.deepEqual(JSON.parse(JSON.stringify(snapshot)),{activeChart:n,panels:S.cells.slice(0,n).map(({k,tf})=>({market:k,frame:tf}))});
 assert.ok(Object.isFrozen(snapshot)&&Object.isFrozen(snapshot.panels)&&snapshot.panels.every(Object.isFrozen));
 const view=await run();
 assert.ok(view.ok,view.text);
 assert.ok(view.current(n-1));
 assert.deepEqual(events,[]);
 assert.ok(view.select(0));
 assert.deepEqual(events,[0]);
 assert.equal((await run()).ok,false);
 assert.deepEqual(events,[0]);
});
test('do not describe unavailable, restricted, stale or replay charts',()=>{
 assert.equal(fixture(1).snapshot,null);
 for(const change of [c=>c.VT=true,c=>c.GUEST=true,c=>c.VIEW=true,c=>c.POP=true,c=>c.WIDE.matches=false,c=>c.ACCT_U=null,
   c=>c.window.localStorage={getItem:()=>'{"u":"other"}'},c=>c.document.hidden=true,c=>c.S.act=2,c=>c.CELLS[0].pick=true,
   c=>c.CELLS[0].replay=true,c=>c.CELLS[0].past=true,c=>c.CELLS[0].fresh=false,c=>c.CELLS[0].stale=true,
   c=>c.CELLS[0].studyKey='btc|4h',c=>c.CELLS[0].bars=[],c=>c.S.cells[1].tf='bad']){
  const {ctx,driver}=fixture();
  change(ctx);
  assert.equal(driver.chartVisiblePanels(),null,String(change));
 }
});
test('refuse stale grid references even if the same symbols are back on screen',async()=>{
 for(const change of [c=>c.ACCT_U='new',c=>c.S.act=0,c=>c.lookLayoutRevision++,c=>c.S.lay='2x1',c=>c.CELLS[0].token++,
   c=>c.CELLS[1]={...c.CELLS[1]},c=>c.S.cells[0]={...c.S.cells[0]},c=>c.CELLS[0].stale=true,
   c=>{c.S.cells[0].tf='4h';c.CELLS[0].key=c.CELLS[0].studyKey='xau|4h';}]){
  const {run,ctx,events}=fixture();
  change(ctx);
  assert.equal((await run()).ok,false,String(change));
  assert.deepEqual(events,[]);
 }
});
test('copied or incorrect targets cannot replace the original grid',async()=>{
 const {snapshot,driver,run,events}=fixture();
 for(const value of [null,{...snapshot},fixture().snapshot]){
  assert.equal((await driver.chartBatchPanels(snapshot.panels,()=>true,value)).ok,false);
 }
 assert.equal((await run([...snapshot.panels].reverse())).ok,false);
 assert.equal((await run(snapshot.panels,()=>false)).ok,false);
 assert.deepEqual(events,[]);
});
test('a change while awaiting the chart or after selection stops follow-up execution',async()=>{
 const {run,CELLS,events}=fixture();
 const pending=run();
 CELLS[0].token++;
 assert.equal((await pending).ok,false);
 assert.deepEqual(events,[]);
 const f=fixture();
 let allowed=true;
 const view=await f.run(f.snapshot.panels,()=>allowed);
 assert.ok(view.select(0));
 allowed=false;
 assert.equal(view.select(1),false);
 assert.deepEqual(f.events,[0]);
});
