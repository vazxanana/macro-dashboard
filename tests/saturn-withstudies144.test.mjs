import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import C from '../assets/cp-core.js';

const code=readFileSync(new URL('../assets/charts-pro.js',import.meta.url),'utf8');
const driver=code.slice(code.indexOf('  function petDriver(){'),code.indexOf('  // what assets/saturn-control.js reads'));
const rsi={t:'rsi',n:21},ema={t:'ema',n:50},sma={t:'sma',n:100};
function fixture(initial=[]){
 const S={act:0,n:1,cells:[{k:'nq',tf:'1m'}],ind:C.cleanInd(initial)};
 const cell={i:0,token:12,key:'nq|1m',studyKey:'nq|1m',bars:Array(90),replay:false};
 const state={activeChart:1,layout:1,market:'nq',frame:'1m',ready:true};
 const noop=()=>{};
 const ctx={window:{},C,S,CELLS:[cell],act:()=>cell,save:noop,sessSoon:noop,bar:noop,legend:noop,
  inds:c=>{c.rows=S.ind.filter(x=>!x.off).map(x=>({x,vals:[{v:[null,42]}]}));}};
 ctx.inds(cell);
 const api=runInNewContext(driver+';petDriver()',ctx);
 return {S,state,cell,ctx,api,apply:(list,cb)=>api.withStudies(list,state,cb),rows:()=>JSON.parse(JSON.stringify(S.ind))};
}
test('single synchronous attach and undo preserve a hidden study and reuse an existing one',()=>{
 const p=fixture([{t:'ema',p:{n:50},w:3},{t:'rsi',p:{n:21},off:true,c:['#336699']}]);
 const before=p.rows();let count=0;
 const result=p.apply([rsi,ema,sma],()=>{
  count++;assert.deepEqual(p.rows().map(x=>[x.t,x.p.n,!!x.off]),[['ema',50,false],['rsi',21,false],['sma',100,false]]);
  return true;
 });
 assert.ok(result.ok,result.text);assert.equal(count,1);
 assert.equal(result.undo(()=>{count++;return true;}),true);
 assert.equal(result.undo(()=>{count++;return true;}),false);
 assert.equal(count,2);assert.deepEqual(p.rows(),before);
});
test('failed attach and failed verification restore the old indicators',()=>{
 for(const mode of ['false','thrown','hidden','stale']){
  const p=fixture([{t:'sma',p:{n:7}}]),before=p.rows();let calls=0;
  if(mode==='hidden')p.ctx.inds=c=>{c.rows=[];};
  if(mode==='stale')p.ctx.inds=c=>{c.token++;};
  const result=p.apply([rsi],()=>{calls++;if(mode==='thrown')throw Error('drawing failed');return false;});
  assert.equal(result.ok,false);assert.equal(calls,['hidden','stale'].includes(mode)?0:1);
  assert.deepEqual(p.rows(),before);
 }
});
test('a failed detach is retryable without losing added indicators',()=>{
 const p=fixture(),result=p.apply([rsi],()=>true),before=p.rows();
 for(const detach of [()=>false,()=>{throw Error('still attached');}]){
  assert.equal(result.undo(detach),false);assert.deepEqual(p.rows(),before);
 }
 assert.equal(result.undo(()=>true),true);assert.deepEqual(p.rows(),[]);
});
test('foreign chart, feed and indicator changes block undo and keep manual edits',()=>{
 for(const change of [p=>p.S.ind.push({t:'ema',p:{n:9}}),p=>p.cell.token++,p=>p.cell.replay=true,p=>p.S.cells[0].tf='1h',p=>p.S.act++,p=>p.S.n++]){
  const p=fixture(),result=p.apply([rsi],()=>true);assert.ok(result.ok);
  change(p);const before=p.rows();let calls=0;
  assert.equal(result.undo(()=>{calls++;return true;}),false);assert.equal(calls,0);assert.deepEqual(p.rows(),before);
 }
});
test('unsupported, unready and over-capacity requests never invoke the drawing callback',()=>{
 const p=fixture(Array.from({length:8},(_,i)=>({t:'ema',p:{n:i+1}})));let calls=0;
 const before=p.rows();
 for(const list of [[rsi],[],[null],[{t:'macd',n:1}],[{t:'ema',n:501}],[{t:'sma',n:2.5}],[{t:'ema',n:'1'}]])
  assert.equal(p.apply(list,()=>{calls++;return true;}).ok,false);
 p.state.ready=false;assert.equal(p.apply([{t:'ema',n:2}],()=>{calls++;return true;}).ok,false);
 assert.deepEqual(p.rows(),before);assert.equal(calls,0);
});
test('an empty or hidden indicator series cannot verify successful installation',()=>{
 for(const line of [{v:[null,NaN]},{v:[50],hid:true}]){
  const p=fixture();p.ctx.inds=c=>{c.rows=p.S.ind.map(x=>({x,vals:[line]}));};
  let calls=0;
  assert.equal(p.apply([rsi],()=>{calls++;return true;}).ok,false);
  assert.equal(calls,0);assert.deepEqual(p.rows(),[]);
 }
});

test('saved indicator defaults survive direct and mixed requests with explicit periods',async()=>{
 const p=fixture();
 p.S.indDef=C.cleanDefs({rsi:{p:{n:18},c:['#2255ff'],w:3,lvs:[25,75]},ema:{p:{n:9},ls:'dash',src:'open'}});
 const start=JSON.stringify(p.S.indDef);
 await p.api.do({do:'ind',list:[{t:'rsi'}]});
 assert.deepEqual(p.rows(),[p.S.indDef.rsi]);
 await p.api.do({do:'ind',list:[{t:'ema',n:13}]});
 assert.deepEqual(p.rows()[1],{...p.S.indDef.ema,p:{n:13}});
 const before=p.rows();
 const result=p.apply([rsi],()=>true);
 assert.equal(result.ok,true,result.text);
 assert.deepEqual(p.rows()[2],{...p.S.indDef.rsi,p:{n:21}});
 assert.equal(result.undo(()=>true),true);
 assert.deepEqual(p.rows(),before);
 assert.equal(JSON.stringify(p.S.indDef),start);
});

test('a checklist requesting close uses factory settings instead of an alternate source or higher timeframe',async()=>{
 const p=fixture();
 p.S.indDef=C.cleanDefs({ema:{p:{n:9},src:'open',htf:'1h'}});
 await p.api.do({do:'ind',list:[{t:'ema',n:21}]},{factory:true});
 assert.deepEqual(p.rows(),[{t:'ema',p:{n:21}}]);
});
