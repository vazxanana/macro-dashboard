import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import C from '../assets/cp-core.js';

const js=readFileSync(new URL('../assets/charts-pro.js',import.meta.url),'utf8');
const driver=js.slice(js.indexOf('  function petDriver(){'),js.indexOf('  // what assets/saturn-control.js reads'));
function chart(initial=[]){
 const bars=Array.from({length:900},(_,i)=>{
  const close=2050+Math.sin(i/6)*7+i*.03;
  return {time:1700000000+i*3600,open:close-.5,high:close+1,low:close-2,close,volume:200+i%31};
 });
 const cell={i:0,token:1,key:'xau|1h',studyKey:'xau|1h',bars,fresh:true};
 const S={act:0,n:1,cells:[{k:'xau',tf:'1h'}],ind:C.cleanInd(initial)};
 const state={activeChart:1,layout:1,market:'xau',frame:'1h'};
 const noop=()=>{},ctx={window:{},C,S,CELLS:[cell],act:()=>cell,save:noop,sessSoon:noop,bar:noop,legend:noop,
  inds(c){
   let panes=0;
   c.rows=S.ind.filter(x=>!x.off&&(C.IND[x.t].on!=='osc'||++panes<=4)).map(x=>({
    x,vals:C.IND[x.t].out(c.bars,x.p,x)
   }));
  }};
 ctx.inds(cell);
 const api=runInNewContext(driver+';petDriver()',ctx);
 return {cell,S,apply:list=>api.chartBatchStudies(list,state),snapshot:()=>JSON.parse(JSON.stringify(S.ind))};
}

const studies='lsma alma env gator piv ppo trix tsi uo cmo crsi copp kst rvgi elder vortex bbp bbw sd mass ad cho pvt force eom'.split(' ');
const native=t=>({t,...C.cleanInd([{t}])[0].p});
for(const t of studies){
 test(t+' keeps native settings, verifies every output and can be undone',()=>{
  const study=native(t),p=chart([{t:'ema',p:{n:20},w:2}]),before=p.snapshot();
  const result=p.apply([study]);
  assert.ok(result.ok,result.text);
  const {x,vals}=p.cell.rows.at(-1);
  assert.deepEqual({t:x.t,...x.p},study);
  assert.ok(vals.length&&vals.every(line=>Number.isFinite(line.v.at(-1))));
  assert.equal(p.apply([study]).undo,undefined);
  assert.equal(result.undo(),true);
  assert.deepEqual(p.snapshot(),before);
  // Hide the final native line. Earlier members of this group must roll back too.
  const hidden=chart([{t,p:x.p,off:true,on:vals.map((_,i)=>i<vals.length-1)}]);
  const snapshot=hidden.snapshot();
  assert.equal(hidden.apply([{t:'ema',n:12},study]).ok,false);
  assert.deepEqual(hidden.snapshot(),snapshot);
 });
}
test('preserve exact non-default parameters across the group and in the receipt',()=>{
 const p=chart();
 const list=[{t:'env',n:16,k:0.1},{t:'piv',a:2},{t:'gator',a:18,b:11,c:4},{t:'bbp',n:22,k:1.4},
  {t:'bbw',n:12,k:2.5},{t:'cho',f:4,s:15},{t:'copp',a:20,b:14,n:8}];
 const result=p.apply(list);
 assert.ok(result.ok,result.text);
 assert.deepEqual(p.snapshot().map(x=>({t:x.t,...x.p})),list);
 assert.ok(result.text.includes('Envelope 16/0.1%, Pivot points month, Alligator 18/11/4, Bollinger %B 22/1.4, Bollinger width 12/2.5, Chaikin oscillator 4/15, Coppock 20/14/8'),result.text);
});
test('reject ambiguous, out-of-bounds and incomplete parameters without adding earlier studies',()=>{
 const p=chart();
 const invalid=[{t:'env',n:10,k:0},{t:'env',n:20,k:50.1},{t:'env',n:15,k:1.01},{t:'bbw',n:14,k:0.5},
  {t:'bbp',n:20,k:11},{t:'piv',a:'0'},{t:'piv',a:3},{t:'ad',n:14},{t:'pvt',k:2},{t:'cho',f:10,s:10},
  {t:'gator',a:14,b:5,c:5},{t:'uo',a:7,b:28,c:14},{t:'crsi',a:2,b:3},{t:'copp',a:10,b:14,n:11},
  {t:'ppo',f:21,s:20,g:9},{t:'tsi',a:10,b:10,g:9},{t:'kst',n:1},{t:'force',n:501},{t:'eom',n:'12'},
  {t:'__proto__'},{t:['ad']},{t:'constructor'}];
 for(const item of invalid){
  assert.equal(p.apply([{t:'ema',n:15},item]).ok,false,JSON.stringify(item));
  assert.deepEqual(p.snapshot(),[]);
 }
});
test('do not report pivots until the chart spans a previous period',()=>{
 const p=chart();
 p.cell.bars.length=12;
 assert.equal(p.apply([{t:'lsma',n:5},{t:'piv',a:2}]).ok,false);
 assert.deepEqual(p.snapshot(),[]);
});
