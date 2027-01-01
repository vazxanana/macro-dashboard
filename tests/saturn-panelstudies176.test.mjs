import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import C from '../assets/cp-core.js';

const source=readFileSync(new URL('../assets/charts-pro.js',import.meta.url),'utf8');
const code=source.slice(source.indexOf('  function petDriver(){'),source.indexOf('  // what assets/saturn-control.js reads'));
const targets=[{market:'xau',frame:'1h'},{market:'btc',frame:'4h'},{market:'eth',frame:'15m'},{market:'xau',frame:'4h'}];
const bb={t:'bb',n:18,k:3},macd={t:'macd',f:9,s:25,g:7},vwap={t:'vwap',a:1},ema={t:'ema',n:20};
const hidden={t:'ema',p:{n:20},w:3,off:true};

async function grid(count=2,initial=[]){
 const S=C.normState({});S.n=1;S.act=0;S.lay='1x1';S.cells[0]={k:'nq',tf:'1h'};S.ind=C.cleanInd(initial);
 const CELLS=[],renders=[],focus=[];
 function inds(c){
  renders.push(c.i);
  let panes=0;
  c.rows=S.ind.filter(x=>!x.off&&(C.IND[x.t].on!=='osc'||++panes<=4)).map(x=>({
   x,vals:C.IND[x.t].out(c.bars,x.p,x).map((line,i)=>({...line,hid:!C.lineOn(x,i,line)}))
  }));
 }
 function load(i){
  const c=CELLS[i]??={i,token:0},slot=S.cells[i];
  c.token++;c.key=slot.k+'|'+slot.tf;c.studyKey=c.key;c.fresh=true;c.stale=false;
  c.bars=Array.from({length:165},(_,j)=>{
   const close=3000+i*100+Math.sin(j/6)*8+j*.04;
   return {time:1700000000+j*3600,open:close-.5,high:close+1+j%3,low:close-1-j%5,close,volume:80+j%17};
  });
  inds(c);
 }
 load(0);
 const ctx={C,S,CELLS,window:{},document:{hidden:false},WIDE:{matches:true},ACCT_U:'member',GUEST:false,VT:false,VIEW:false,POP:false,
  lookLayoutRevision:0,allowed:true,act:()=>CELLS[S.act],bar(){},wl(){},save(){},sessSoon(){},legend(){},setTimeout,inds,
  layout(n){S.n=n;S.lay=C.layFor(n);ctx.lookLayoutRevision++;for(let i=0;i<n;i++)load(i);},
  market1(i,k){S.cells[i].k=k;load(i);},tf1(i,tf){S.cells[i].tf=tf;load(i);},
  setAct(i){focus.push(i);S.act=i;}
 };
 const driver=runInNewContext(code+';petDriver()',ctx);
 const view=await driver.chartBatchPanels(targets.slice(0,count),()=>ctx.allowed);
 assert.ok(view.ok,view.text);
 renders.length=0;
 return {ctx,driver,S,CELLS,renders,focus,view,settings:()=>JSON.parse(JSON.stringify(S.ind))};
}

for(const count of [2,3,4])test('one shared group has independent values on '+count+' panels without focus changes',async()=>{
 const {driver,S,CELLS,renders,focus,view,settings}=await grid(count);
 const result=view.studies([ema,bb,macd,vwap]);
 assert.ok(result.ok,result.text);
 assert.match(result.text,/EMA 20/);
 assert.match(result.text,/MACD 9\/25\/7/);
 assert.match(result.text,new RegExp(count+' panels'));
 assert.deepEqual(renders,CELLS.map(c=>c.i));
 assert.equal(S.act,0);assert.deepEqual(focus,[]);
 assert.equal(driver.can('studies'),false);
 assert.equal(driver.studies,undefined);
 assert.equal(settings().length,4);
 for(const c of CELLS){
  assert.equal(c.rows.length,4);
  for(const row of c.rows){
   const ref=C.IND[row.x.t].out(c.bars,row.x.p,row.x);
   for(const [i,line] of row.vals.entries())if(!line.hid){
    assert.ok(Number.isFinite(line.v.at(-1)));
    assert.equal(line.v.at(-1),ref[i].v.at(-1));
   }
  }
 }
 assert.equal(new Set(CELLS.map(c=>c.rows[0].vals[0].v.at(-1))).size,count);
 assert.ok(view.select(count-1));assert.ok(view.current(count-1));
});

test('matching hidden defaults revive once without overwriting distinct studies',async()=>{
 const {settings,view,renders}=await grid(2,[hidden,{t:'bb',p:{n:18,k:2}},{t:'vwap',p:{a:1,k:3},w:2,off:true}]);
 assert.ok(view.studies([ema,vwap,bb]).ok);
 const after=settings();
 assert.deepEqual(after,[{t:'ema',p:{n:20},w:3},{t:'bb',p:{n:18,k:2}},{t:'vwap',p:{a:1,k:3},w:2},{t:'bb',p:{n:18,k:3}}]);
 assert.ok(view.select(1));
 assert.ok(view.studies([ema,bb,vwap]).ok);
 assert.deepEqual(settings(),after);
 assert.deepEqual(renders,[0,1]);
});

test('missing or invalid output on the second panel restores all panels and settings',async()=>{
 for(const fail of [c=>c.rows.pop(),c=>c.rows[1].bad=true,c=>c.rows[1].vals[2].hid=true,
   c=>c.rows[1].vals[1].v.fill(null),c=>c.stale=true,c=>c.token++]){
  const {ctx,settings,view,CELLS}=await grid(3,[hidden]),before=settings(),render=ctx.inds;
  ctx.inds=c=>{render(c);if(c.i===1&&c.rows.length)fail(c);};
  assert.equal(view.studies([ema,bb]).ok,false,String(fail));
  assert.deepEqual(settings(),before);
  assert.ok(CELLS.every(c=>c.rows.length===0));
 }
});

test('unavailable data in just one panel fails the entire indicator group',async()=>{
 for(const fail of [c=>c.bars.forEach(b=>b.volume=0),c=>c.bars.length=6]){
  const {CELLS,view,settings}=await grid(4);fail(CELLS.at(-1));
  assert.equal(view.studies([vwap,bb]).ok,false);
  assert.deepEqual(settings(),[]);
  assert.ok(CELLS.every(c=>!c.rows.length));
 }
});

test('stale panel, wrong account and expired request cannot start a shared study update',async()=>{
 for(const change of [c=>c.allowed=false,c=>c.ACCT_U='different',c=>c.document.hidden=true,c=>c.S.act=1,
   c=>c.CELLS[1].replay=true,c=>c.CELLS[1].studyKey='other',c=>c.CELLS[1].stale=true,c=>c.S.cells[1].tf='1h']){
  const {ctx,view,renders,settings}=await grid();change(ctx);
  assert.equal(view.studies([ema]).ok,false,String(change));
  assert.deepEqual(renders,[]);assert.deepEqual(settings(),[]);
 }
});

test('foreign keys, overflow and missing oscillator space cannot leak a partial study',async()=>{
 const full=await grid(2,[hidden,...Array.from({length:6},(_,i)=>({t:'wma',p:{n:i+10}}))]),before=full.settings();
 for(const batch of [null,[],[ema,{...macd,account:'other'}],[ema,{...vwap,panel:1}],[ema,bb,macd]]){
  assert.equal(full.view.studies(batch).ok,false);
  assert.deepEqual(full.settings(),before);
 }
 const panes=await grid(2,['rsi','adx','atr','cci'].map(t=>({t,p:{n:14}}))),start=panes.settings();
 assert.equal(panes.view.studies([bb,macd]).ok,false);
 assert.deepEqual(panes.settings(),start);
 assert.ok(panes.CELLS.every(c=>c.rows.length===4));
});

test('already configured indicators are still checked on inactive charts',async()=>{
 const {CELLS,view,settings,renders}=await grid(3,[{t:'bb',p:{n:18,k:3}}]),before=settings();
 CELLS[2].rows[0].vals[1].hid=true;
 assert.equal(view.studies([bb]).ok,false);
 assert.deepEqual(settings(),before);
 assert.deepEqual(renders,[]);
});
