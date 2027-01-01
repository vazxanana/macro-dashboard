import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import C from '../assets/cp-core.js';

const read=name=>readFileSync(new URL('../assets/'+name+'.js',import.meta.url),'utf8');
const source=read('charts-pro'),chat=read('global-companion');
const code=source.slice(source.indexOf('  function petDriver(){'),source.indexOf('  // what assets/saturn-control.js reads'));
const display=runInNewContext(chat.slice(chat.indexOf('function displayContext(raw)'),chat.indexOf('function element(tag,cls,text)'))+';displayContext');
function fixture(initial=[]){
 const S={act:1,n:2,cells:[{k:'nq',tf:'1m'},{k:'xau',tf:'1h'}],ind:C.cleanInd(initial)};
 const bars=Array.from({length:240},(_,i)=>{
  const close=3440+Math.sin(i/6)*8+i*.04;
  return {time:1700000000+i*3600,open:close-.5,high:close+1+i%3,low:close-1-i%5,close,volume:80+i%17};
 });
 const cell={i:1,token:12,key:'xau|1h',studyKey:'xau|1h',bars,fresh:true,replay:false};
 // Ready is absent from native context when cells exist. Cell indexes there are 1-based.
 const state=display({page:'X Charts',activeChart:S.act+1,layout:S.n,market:S.cells[S.act].k,frame:S.cells[S.act].tf});
 const noop=()=>{},ctx={window:{},C,S,CELLS:[{bars:[]},cell],act:()=>cell,save:noop,sessSoon:noop,bar:noop,legend:noop,
  inds:c=>{
   let panes=0;
   c.rows=S.ind.filter(x=>!x.off&&(C.IND[x.t].on!=='osc'||++panes<=4)).map(x=>({
    x,vals:C.IND[x.t].out(c.bars,x.p,x).map((line,i)=>({...line,hid:!C.lineOn(x,i,line)}))
   }));
  }};
 ctx.inds(cell);
 const api=runInNewContext(code+';petDriver()',ctx);
 return {S,cell,state,ctx,api,apply:list=>api.chartBatchStudies(list,state),rows:()=>JSON.parse(JSON.stringify(S.ind))};
}

const macd={t:'macd',f:9,s:25,g:7},bb={t:'bb',n:18,k:3},vwap={t:'vwap',a:1};
for(const t of ['wma','hma','smma','dema','tema','atr','adx','cci','willr','mfi','donch']){
 test('native '+t+' calculates visible values with the requested period',()=>{
  const p=fixture(),result=p.apply([{t,n:17}]);
  assert.ok(result.ok,result.text);
  assert.deepEqual(p.rows(),[{t,p:{n:17}}]);
  assert.equal(p.cell.rows[0].vals.length,t==='adx'?3:t==='donch'?2:1);
  for(const line of p.cell.rows[0].vals)assert.ok(Number.isFinite(line.v.at(-1)),line.t);
 });
}

test('MACD, Bollinger Bands and weekly VWAP render exact requested inputs with native outputs',()=>{
 const p=fixture(),result=p.apply([macd,bb,vwap]);
 assert.ok(result.ok,result.text);
 assert.match(result.text,/MACD 9\/25\/7/);
 assert.match(result.text,/Bollinger Bands 18\/3/);
 assert.match(result.text,/VWAP week/i);
 assert.deepEqual(p.rows(),[
  {t:'macd',p:{f:9,s:25,g:7}},
  {t:'bb',p:{n:18,k:3}},
  {t:'vwap',p:{a:1,k:1}}
 ]);
 const [m,b,v]=p.cell.rows.map(row=>row.vals.map(line=>line.v.at(-1)));
 assert.ok([...m,...b,...v].every(Number.isFinite));
 assert.ok(Math.abs(m[0]-m[1]-m[2])<1e-9);
 assert.ok(b[1]>b[0]&&b[0]>b[2]);
 assert.ok(Math.abs(2*b[0]-b[1]-b[2])<1e-9);
 assert.equal(v[0],C.IND.vwap.out(p.cell.bars,{a:1,k:1})[0].v.at(-1));
 assert.notEqual(v[0],C.IND.vwap.out(p.cell.bars,{a:0,k:1})[0].v.at(-1));
 assert.equal(p.api.can('chartBatchStudies'),false);
});

test('distinct settings coexist and a second request reuses the matching rows',()=>{
 const p=fixture([{t:'macd',p:{f:9,s:25,g:6}},{t:'bb',p:{n:18,k:2}},{t:'vwap',p:{a:1,k:3},off:true,w:3}]);
 const initial=p.rows(),list=[macd,bb,vwap,{t:'vwap',a:0},{t:'vwap',a:2}];
 assert.ok(p.apply(list).ok);
 const after=p.rows();
 assert.equal(after.length,7);
 assert.deepEqual(after.slice(0,2),initial.slice(0,2));
 assert.deepEqual(after[2],{t:'vwap',p:{a:1,k:3},w:3});
 assert.ok(p.apply(list).ok);
 assert.deepEqual(p.rows(),after);
});

test('malformed or out-of-range settings cannot partially add other studies',()=>{
 const p=fixture([{t:'ema',p:{n:20},off:true}]),before=p.rows();
 for(const bad of [
  {t:'macd',n:25},{...macd,f:25},{...macd,s:8},{...macd,f:1},{...macd,g:1},{...macd,s:501},
  {...macd,g:7.5},{...macd,script:'custom'},Object.create(macd),
  {...vwap,a:3},{...vwap,a:-1},{...vwap,a:'0'},{...vwap,a:null},{...vwap,k:2},
  {...bb,k:11},{...bb,k:0},{...bb,k:1.5},{...bb,n:1},{...bb,n:Infinity},
  {t:'atr',n:1},{t:'mfi',n:'14'},{t:'cci',n:501},{t:'willr',n:NaN},{t:'donch',n:14,off:false}
 ]){
  assert.equal(p.apply([{t:'ema',n:20},bad]).ok,false,JSON.stringify(bad));
  assert.deepEqual(p.rows(),before);
 }
});

test('incomplete required outputs roll back all additions and hidden settings',()=>{
 for(const [study,index] of [[macd,2],[bb,1],[vwap,0],[{t:'donch',n:13},1],[{t:'adx',n:14},2]]){
  for(const fail of [l=>l.hid=true,l=>l.v.fill(null)]){
   const p=fixture([{t:'ema',p:{n:20},off:true,w:2}]),before=p.rows(),render=p.ctx.inds;
   p.ctx.inds=c=>{render(c);if(c.rows.length)fail(c.rows[1].vals[index]);};
   const result=p.apply([{t:'ema',n:20},study]);
   assert.equal(result.ok,false,study.t);
   assert.deepEqual(p.rows(),before);
   assert.equal(p.cell.rows.length,0);
  }
 }
});

test('insufficient history and changed market cannot leave a partial group',()=>{
 for(const mutate of [p=>p.cell.bars.length=6,p=>p.cell.replay=true,p=>p.state.market='nq']){
  const p=fixture();mutate(p);
  assert.equal(p.apply([vwap,bb,macd]).ok,false);
  assert.deepEqual(p.rows(),[]);
 }
});

test('a group that exceeds remaining slots cannot revive a hidden study',()=>{
 const p=fixture(Array.from({length:7},(_,i)=>({t:'wma',p:{n:i+10},off:i===0}))),before=p.rows();
 assert.equal(p.apply([{t:'wma',n:10},macd,bb]).ok,false);
 assert.deepEqual(p.rows(),before);
});

test('fifth oscillator omitted by native chart causes rollback',()=>{
 const p=fixture(['rsi','adx','atr','cci'].map(t=>({t,p:{n:14}}))),before=p.rows();
 assert.equal(p.apply([bb,macd]).ok,false);
 assert.deepEqual(p.rows(),before);
});
test('VWAP without volume cannot be reported as shown',()=>{
 const p=fixture();
 p.cell.bars.forEach(b=>b.volume=0);
 assert.equal(p.apply([bb,vwap]).ok,false);
 assert.deepEqual(p.rows(),[]);
});

test('undo restores the original hidden settings and visible rows only once',()=>{
 const p=fixture([{t:'ema',p:{n:20},w:3},{t:'vwap',p:{a:1,k:3},w:2,off:true}]);
 const initial=p.rows(),value=p.cell.rows[0].vals[0].v.at(-1);
 const result=p.apply([vwap,bb]);
 assert.ok(result.ok,result.text);
 assert.equal(p.cell.rows.length,3);
 const duplicate=p.apply([vwap,bb]);
 assert.ok(duplicate.ok,duplicate.text);
 assert.equal(duplicate.undo,undefined);
 assert.equal(result.undo(),true);
 assert.deepEqual(p.rows(),initial);
 assert.equal(p.cell.rows.length,1);
 assert.equal(p.cell.rows[0].vals[0].v.at(-1),value);
 assert.equal(result.undo(),false);
 assert.deepEqual(p.rows(),initial);
});

test('a newer group protects its changes until undone in reverse order',()=>{
 const p=fixture(),first=p.apply([macd]),middle=p.rows(),second=p.apply([bb,vwap]),last=p.rows();
 assert.equal(first.undo(),false);
 assert.deepEqual(p.rows(),last);
 assert.equal(second.undo(),true);
 assert.deepEqual(p.rows(),middle);
 assert.equal(first.undo(),true);
 assert.deepEqual(p.rows(),[]);
});

test('undo refuses manual edits, stale data, account switches and a different active chart',()=>{
 for(const change of [p=>p.S.ind[0].w=3,p=>p.S.ind[1].p.n++,p=>p.cell.token++,p=>p.cell.stale=true,
   p=>p.cell.fresh=false,p=>p.cell.replay=true,p=>p.cell.past=true,p=>p.S.act=0,p=>p.S.n=3,
   p=>p.S.cells[1].k='nq',p=>p.S.cells[0].tf='1h',p=>p.ctx.ACCT_U='another',p=>p.ctx.CELLS[1]={...p.cell},
   p=>p.ctx.window.localStorage={getItem:()=>JSON.stringify({u:'different'})},p=>p.cell.pick=true,
   p=>p.ctx.lookLayoutRevision=12,p=>p.ctx.window.document={hidden:true}]){
  const p=fixture([{t:'ema',p:{n:20}}]);
  p.ctx.ACCT_U='original';
  const result=p.apply([bb]);assert.ok(result.ok,result.text);
  change(p);
  const before=p.rows(),rows=p.cell.rows;
  assert.equal(result.undo(),false,String(change));
  assert.deepEqual(p.rows(),before);
  assert.equal(p.cell.rows,rows);
 }
});

test('if rendering fails during undo the applied indicator group remains intact',()=>{
 const p=fixture(),result=p.apply([bb,vwap]),after=p.rows(),render=p.ctx.inds;
 p.ctx.inds=c=>{if(!p.S.ind.length)throw Error('refresh failed');render(c);};
 assert.equal(result.undo(),false);
 assert.deepEqual(p.rows(),after);
 assert.equal(p.cell.rows.length,2);
});
