import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import C from '../assets/cp-core.js';

const read=name=>readFileSync(new URL('../assets/'+name+'.js',import.meta.url),'utf8');
const source=read('charts-pro'),chat=read('global-companion');
const code=source.slice(source.indexOf('  function petDriver(){'),source.indexOf('  // what assets/saturn-control.js reads'));
const display=runInNewContext(chat.slice(chat.indexOf('function displayContext(raw)'),chat.indexOf('function element(tag,cls,text)'))+';displayContext');
const rsi={t:'rsi',n:14},ema={t:'ema',n:20},sma={t:'sma',n:50};

function fixture(initial=[]){
 const S={act:1,n:2,cells:[{k:'nq',tf:'1m'},{k:'xau',tf:'1h'}],ind:C.cleanInd(initial)};
 const bars=Array.from({length:85},(_,i)=>({time:1700000000+i*3600,close:3440+i%7}));
 const cell={i:1,token:12,key:'xau|1h',studyKey:'xau|1h',bars,fresh:true,replay:false};
 // Ready is absent from native context when cells exist. Cell indexes there are 1-based.
 const state=display({page:'X Charts',activeChart:S.act+1,layout:S.n,market:S.cells[S.act].k,frame:S.cells[S.act].tf});
 const noop=()=>{},ctx={window:{},C,S,CELLS:[{bars:[]},cell],act:()=>cell,save:noop,sessSoon:noop,bar:noop,legend:noop,
  inds:c=>{c.rows=S.ind.filter(x=>!x.off).map(x=>({x,vals:C.IND[x.t].out(c.bars,x.p,x)}));}};
 ctx.inds(cell);
 const api=runInNewContext(code+';petDriver()',ctx);
 return {S,cell,state,ctx,api,apply:list=>api.chartBatchStudies(list,state),rows:()=>JSON.parse(JSON.stringify(S.ind))};
}

test('current Gold panel shows real computed studies, reuses visible entries and restores hidden settings',()=>{
 const initial=[{t:'rsi',p:{n:14},w:3},{t:'ema',p:{n:20},off:true,c:['#2468ac']}];
 const p=fixture(initial),result=p.apply([ema,sma,rsi,ema]);
 assert.ok(result.ok,result.text);
 assert.equal(result.text,'Showing EMA 20, SMA 50, RSI 14.');
 assert.deepEqual(p.rows(),[initial[0],{t:'ema',p:{n:20},c:['#2468ac']},{t:'sma',p:{n:50}}]);
 assert.equal(p.cell.rows.length,3);
 assert.ok(p.cell.rows.every(row=>Number.isFinite(row.vals[0].v.at(-1))));
 const before=p.rows();
 assert.ok(p.apply([rsi,ema]).ok);
 assert.deepEqual(p.rows(),before);
 assert.equal(p.api.can('chartBatchStudies'),false);
});

test('wrong active panel, stale data, replay and changed market never add studies',()=>{
 for(const change of [p=>p.state.activeChart=1,p=>p.state.market='nq',p=>p.state.frame='5m',p=>p.state.layout=1,
  p=>p.state.ready=false,p=>p.cell.fresh=false,p=>p.cell.stale=true,p=>p.cell.past={},p=>p.cell.replay=true,
  p=>p.cell.key='nq|1h',p=>p.cell.studyKey=null,p=>p.cell.bars=[],p=>p.S.act=0]){
  const p=fixture();change(p);
  assert.equal(p.apply([ema,sma]).ok,false,String(change));
  assert.deepEqual(p.rows(),[]);
 }
});

test('an unsupported request, overflowing indicator limit or incomplete render preserves original list',()=>{
 const p=fixture([{t:'ema',p:{n:20},off:true}]),before=p.rows();
 for(const batch of [null,[],Array(2),[ema,{t:'macd',n:25}],[ema,{...sma,n:501}],[ema,{...rsi,off:true}],
   Array(9).fill(ema),[ema,{...sma,n:200}]]){
  assert.equal(p.apply(batch).ok,false);
  assert.deepEqual(p.rows(),before);
 }
 const full=fixture(Array.from({length:8},(_,i)=>({t:'ema',p:{n:20+i},off:i===0})));
 const old=full.rows();
 assert.equal(full.apply([ema,rsi]).ok,false);
 assert.deepEqual(full.rows(),old);
 assert.equal(full.apply([ema]).ok,true);
});

test('a late reload or invalid visible line rolls the group back together',()=>{
 for(const fail of [c=>c.token++,c=>c.fresh=false,c=>c.rows[0].bad=true,c=>c.rows[0].vals[0].hid=true]){
  const p=fixture(),update=p.ctx.inds;
  p.ctx.inds=c=>{update(c);if(c.rows.length)fail(c);};
  assert.equal(p.apply([ema,rsi]).ok,false);
  assert.deepEqual(p.rows(),[]);
 }
});
