import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import BT from '../assets/backtest-engine.js';
import C from '../assets/cp-core.js';

const src=readFileSync('assets/charts-pro.js','utf8');
const code=src.slice(src.indexOf('  function petDriver(){'),src.indexOf('  // what assets/saturn-control.js reads'))+'\npetDriver().chartMarks';
const native=readFileSync('assets/ms-draw.js','utf8');
const line=price=>({type:'h',price});
const own=price=>({...line(price),saturnOwned:true});
function fixture(seed=[line(100),own(100),own(200)]){
  const store=new Map([['ms-dr-nq',JSON.stringify(seed)]]);
  const localStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)};
  const S={act:0,n:2,cells:[{k:'nq',tf:'1m'},{k:'nq',tf:'1m'}]};
  const list=S.cells.map((_,i)=>({id:'cp'+i,market:()=>S.cells[i].k,visible:()=>true,interval:()=>S.cells[i].tf}));
  const window={BT,localStorage};
  const document={readyState:'loading',addEventListener(){},getElementById(){},querySelector(){}};
  const cells=[{i:0},{i:1}];
  const env={S,C,window,document,localStorage,addEventListener(){},setInterval(){},setTimeout(){},requestAnimationFrame(){},
    act:()=>cells[S.act],ACCT_U:'owner',GUEST:false,POP:false,VT:'',VIEW:null,WIDE:{matches:true}};
  runInNewContext(native,env);window.msCharts={list};
  const call=runInNewContext(code,env);
  const status=()=>call({action:'status'});
  const remove=(r,index=1)=>call({action:'remove',index,revision:r.revision});
  return {call,status,remove,store,env,S,draw:window.MSDraw,saved:()=>JSON.parse(store.get('ms-dr-nq'))};
}
test('only saved Saturn shapes get numbered, even alongside identical manual shapes',async()=>{
  const {status,draw,remove,saved,store}=fixture();
  const r=await status();
  assert.equal(r.ok,true);assert.equal(r.items.length,2);
  assert.match(r.items[0].label,/Horizontal line.*100/);
  assert.equal(JSON.stringify(r.items.map(x=>x.index)),'[1,2]');
  assert.equal(r.revision,(await status()).revision);
  draw.apply('eth',[line(200)],[]);
  const before=store.get('ms-dr-eth');
  const result=await remove(r);
  assert.equal(result.ok,true);assert.equal(result.items.length,1);
  assert.notEqual(r.revision,result.revision);
  assert.equal((await remove(r)).ok,false);
  assert.deepEqual(saved(),[line(100),own(200)]);
  assert.equal(store.get('ms-dr-eth'),before);
  assert.ok(draw.undo());assert.deepEqual(saved(),[line(100),own(100),own(200)]);
  assert.equal((await status()).items.length,2);
  assert.equal((await remove(r)).ok,false);
});
test('edited lines disappear from the list and stale rows never advance to the next mark',async()=>{
  const {status,remove,draw}=fixture();
  const r=await status();
  draw.saved('nq')[1].price++;
  assert.equal((await remove(r)).ok,false);
  const next=await status();
  assert.equal(next.items.length,1);assert.match(next.items[0].label,/200/);
  assert.equal(draw.saved('nq').length,3);
});
test('locked marks and alerts including fired alerts are protected',async()=>{
  const {status,remove,saved}=fixture([{...own(10),lock:true},{...own(20),alert:true},{...own(30),fired:123}]);
  const r=await status();
  assert.equal(r.items.length,3);
  for(const item of r.items){
    assert.equal(item.removable,false);
    assert.equal((await remove(r,item.index)).ok,false);
  }
  assert.equal(saved().length,3);
});
test('account, panel, timeframe, market and manual edits invalidate earlier selections',async()=>{
  for(const change of [f=>f.S.act++,f=>f.S.cells[0].tf='1h',f=>f.S.cells[0].k='es',
    f=>f.env.ACCT_U='other',f=>f.draw.saved('nq')[0].price++,f=>f.draw.reload(['nq']),
    f=>f.store.set('ms-acct','{"u":"other"}')]){
    const f=fixture(),r=await f.status();change(f);
    assert.equal((await f.remove(r)).ok,false);assert.equal(f.saved().length,3);
  }
});
test('cross-tab updates and failed writes preserve saved drawings and undo history',async()=>{
  const f=fixture(),r=await f.status();
  f.store.set('ms-dr-nq',JSON.stringify([line(321)]));
  assert.equal((await f.remove(r)).ok,false);assert.deepEqual(f.saved(),[line(321)]);
  const g=fixture(),b=await g.status();
  g.env.localStorage.setItem=()=>{throw Error('quota')};
  assert.equal((await g.remove(b)).ok,false);
  assert.equal(g.draw.saved('nq').length,3);assert.equal(g.saved().length,3);
});
test('empty list returns success while malformed or unreviewed commands fail closed',async()=>{
  const f=fixture([line(50)]);
  assert.equal((await f.status()).items.length,0);
  const g=fixture(),r=await g.status();
  for(const index of [0,'1',false,1.1,3,NaN])assert.equal((await g.remove(r,index)).ok,false);
  for(const cmd of [{action:'remove',index:1},{action:'clear'},null,{action:'status',index:1},
    {action:'remove',index:1,revision:r.revision,trade:true}])assert.equal((await g.call(cmd)).ok,false);
  assert.equal(g.saved().length,3);
});
test('shared views, narrow screens, guest charts and popouts cannot manage marks',async()=>{
  for(const opt of [{WIDE:{matches:false}},{VIEW:{}},{VT:'share'},{GUEST:true},{POP:true},{ACCT_U:''}]){
    const f=fixture();Object.assign(f.env,opt);
    assert.equal((await f.status()).ok,false);
  }
});
test('hidden items cannot be selected and focus never mutates saved drawings',async()=>{
  const f=fixture([{...own(100),hid:true}]),r=await f.status();
  const focus=await f.call({action:'focus',index:1,revision:r.revision});
  assert.equal(focus.ok,false);assert.match(focus.summary,/Show/);
  assert.deepEqual(f.saved(),[{...own(100),hid:true}]);
});
