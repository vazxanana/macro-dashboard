import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import C from '../assets/cp-core.js';

const js=readFileSync(new URL('../assets/charts-pro.js',import.meta.url),'utf8');
const driver=js.slice(js.indexOf('  function petDriver(){'),js.indexOf('  // what assets/saturn-control.js reads'));
function chart(initial=[]){
 const bars=Array.from({length:180},(_,i)=>{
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
const st={t:'st',n:12,k:2.5},kc={t:'kc',n:16,k:1.4},ichi={t:'ichi',a:8,b:25,c:49},stoch={t:'stoch',n:15,d:4};
const list=[st,kc,ichi,stoch,{t:'vwma',n:23},{t:'roc',n:12},{t:'mom',n:11},{t:'obv'}];

test('all eight native studies fit together and undo preserves an existing hidden style',()=>{
 const p=chart([{t:'kc',p:{n:16,k:1.4},off:true,w:3}]),before=p.snapshot();
 const result=p.apply(list);
 assert.ok(result.ok,result.text);
 assert.match(result.text,/SuperTrend 12\/2.5, Keltner Channel 16\/1.4, Ichimoku 8\/25\/49, Stochastic 15\/4, VWMA 23, ROC 12, MOM 11, OBV/);
 assert.equal(p.cell.rows.length,8);
 assert.equal(p.S.ind[0].w,3);
 for(const [i,{t,...params}] of list.entries()){
  const {x,vals}=p.cell.rows.find(row=>row.x.t===t);
  assert.deepEqual(x.p,params);
  assert.equal(vals.length,[1,3,4,2,1,1,1,1][i]);
  for(const line of vals)assert.ok(Number.isFinite(line.v.at(-1)),line.t);
 }
 assert.equal(p.apply(list).undo,undefined);
 assert.equal(result.undo(),true);
 assert.deepEqual(p.snapshot(),before);
 assert.equal(result.undo(),false);
});

test('reject extra, rounded, missing and invalid settings before changing any study',()=>{
 const p=chart();
 for(const bad of [
  {...st,k:.9},{...st,k:'2.5'},{...st,k:Infinity},{...kc,k:1.01},{...kc,k:10.1},{...kc,n:501},
  {...ichi,a:25},{...ichi,c:24},{...ichi,b:25.5},{...ichi,c:501},{...stoch,d:1},{...stoch,n:0},
  {t:'obv',n:20},{t:'obv',off:false},{t:'vwma',n:1},{t:'mom',n:501},{t:'roc',n:'12'}
 ]){
  assert.equal(p.apply([{t:'ema',n:20},bad]).ok,false,JSON.stringify(bad));
  assert.deepEqual(p.snapshot(),[]);
 }
});

for(const [study,last] of [[st,0],[kc,2],[ichi,3],[stoch,1]]){
 test(study.t+' requires every native output and rolls back the group if one is hidden',()=>{
  const p=chart([{t:study.t,p:study,on:Array(last).fill(true).concat(false),off:true}]),before=p.snapshot();
  assert.equal(p.apply([{t:'obv'},study]).ok,false);
  assert.deepEqual(p.snapshot(),before);
 });
}
test('incomplete history cannot silently omit the cloud span',()=>{
 const p=chart();
 p.cell.bars.length=40;
 assert.equal(p.apply([st,ichi]).ok,false);
 assert.deepEqual(p.snapshot(),[]);
});
test('undo leaves subsequent manual edits intact',()=>{
 const p=chart(),result=p.apply([{...st,k:1},{...kc,k:10}]);
 assert.ok(result.ok,result.text);
 p.S.ind[1].w=2;
 assert.equal(result.undo(),false);
 assert.equal(p.S.ind[1].w,2);
});
