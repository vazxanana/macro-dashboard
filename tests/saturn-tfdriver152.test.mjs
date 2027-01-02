import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import C from '../assets/cp-core.js';
const src=readFileSync(new URL('../assets/charts-pro.js',import.meta.url),'utf8');
const part=(a,b)=>src.slice(src.indexOf(a),src.indexOf(b,src.indexOf(a)));
const code=part('  function tf1(','  // ---- layout and sync')+part('  function petDriver(){','  // what assets/saturn-control.js reads');
function fixture(markets=['xau']){
 const S={n:markets.length,act:0,syn:{tf:false},favTf:[],myTf:[],cells:markets.map(k=>({k,tf:'1m'}))};
 const CELLS=markets.map((k,i)=>({i,key:k+'|1m',bars:[{close:42}]}));
 const ctx={window:{},S,C,CELLS,ACCT_U:'tester',VT:false,VIEW:false,POP:false,lookLayoutRevision:0,saves:0,paints:0,loads:[],
  keep(){},bar(){},load(c){ctx.loads.push(c.i);},
  save(){ctx.saves++;if(ctx.offline)throw Error('save');},
  favAll(){ctx.paints++;if(ctx.broken)throw Error('paint');}};
 const driver=runInNewContext(code+';petDriver()',ctx);
 ctx.run=(action,tf)=>driver.chartIntervals(tf===undefined?{action}:{action,tf});
 ctx.driver=driver;return ctx;
}
test('custom minutes, months, favourites and removal are independent of displayed candles',()=>{
 const p=fixture(),{run,S}=p;
 assert.equal(run('create','7m').ok,true);
 assert.equal(run('pin','7m').ok,true);
 assert.equal(run('pin','3M').ok,true);
 assert.equal(run('pin','1m').ok,true);
 const listed=run('list');
 assert.deepEqual([...listed.favourites],['7m','3M','1m']);
 assert.deepEqual([...listed.custom],['7m','3M']);
 listed.custom.length=0;
 assert.equal(run('pin','1m').ok,true);assert.equal(p.saves,4);
 assert.equal(run('unpin','7m').ok,true);assert.equal(S.myTf.length,2);
 assert.equal(run('remove','3M').ok,true);
 assert.deepEqual([...S.favTf],['1m']);assert.deepEqual([...S.myTf],['7m']);
 assert.equal(run('undo').ok,true);assert.deepEqual([...S.myTf],['7m','3M']);
 assert.equal(run('undo').ok,true);assert.deepEqual([...S.favTf],['7m','3M','1m']);
 assert.equal(S.cells[0].tf,'1m');assert.equal(p.loads.length,0);assert.equal(p.saves,p.paints);
});
test('invalid requests and capacity failures never partially pin or save',()=>{
 const p=fixture(),{run,S}=p;
 for(const q of [null,{action:'list',tf:'1m'},{action:'pin',tf:'1m',live:true},{action:'pin',tf:'constructor'},
   {action:'pin',tf:'60m'},{action:'remove'},{action:'create',tf:'5m'},{action:'select',tf:'5m'}])
  assert.equal(p.driver.chartIntervals(q).ok,false,JSON.stringify(q));
 S.favTf=C.TFS.slice(0,8).map(t=>t.id);
 assert.equal(run('pin','7m').ok,false);assert.equal(S.myTf.length,0);
 S.favTf=[];S.myTf=Array.from({length:C.MY_TF},(_,i)=>(i+31)+'m');
 assert.equal(run('pin','7m').ok,false);assert.equal(S.favTf.length,0);
 assert.equal(run('create','7m').ok,false);assert.equal(p.saves,0);
});
test('unsupported futures intervals cannot be added but existing favourites can be unpinned',()=>{
 const {run,S}=fixture(['nq']);
 assert.equal(run('pin','15s').ok,false);assert.equal(run('create','7m').ok,false);
 S.favTf=['7m'];S.myTf=['7m'];
 assert.match(run('list').text,/unavailable/);
 assert.equal(run('unpin','7m').ok,true);assert.equal(run('remove','7m').ok,true);
});
test('undo stops at manual edits, layout switches and identity changes',()=>{
 for(const change of [p=>p.S.myTf.push('9m'),p=>p.S.favTf=['1m'],p=>p.ACCT_U='other',p=>p.lookLayoutRevision++,p=>p.S.cells=p.S.cells.slice()]){
  const p=fixture();p.run('pin','1m');change(p);
  assert.equal(p.run('undo').ok,false);assert.equal(p.saves,1);
 }
});
test('failure to repaint or save restores both lists',()=>{
 for(const issue of ['broken','offline']){
  const p=fixture();p[issue]=true;assert.equal(p.run('pin','7m').ok,false);
  assert.deepEqual(p.S.favTf,[]);assert.deepEqual(p.S.myTf,[]);
  assert.equal(p.run('undo').ok,false);
 }
});
test('native selector handles active and synced panels and reports pending data',()=>{
 for(const sync of [false,true]){
  const p=fixture(['xau','xau']);p.S.syn.tf=sync;p.run('pin','7m');
  const answer=p.run('select','7m');
  assert.equal(answer.ok,true);assert.match(answer.text,/loading/);
  assert.deepEqual(p.loads,sync?[0,1]:[0]);
  assert.deepEqual(p.S.cells.map(x=>x.tf),sync?['7m','7m']:['7m','1m']);
  assert.equal(p.S.act,0);assert.equal(p.CELLS[0].bars.length,0);
 }
});
test('replay, unloaded data and a linked unsupported market prevent partial timeframe changes',()=>{
 for(const issue of ['replay','past','loading','mismatch','unsupported']){
  const p=fixture(['xau',issue==='unsupported'?'nq':'xau']);p.S.syn.tf=true;p.run('create','7m');
  if(issue==='loading')p.CELLS[1].bars=[];
  else if(issue==='mismatch')p.CELLS[1].key='xau|1h';
  else if(issue!=='unsupported')p.CELLS[1][issue]=true;
  assert.equal(p.run('select','7m').ok,false,issue);
  assert.deepEqual(p.loads,[]);assert.deepEqual(p.S.cells.map(x=>x.tf),['1m','1m']);
 }
 const p=fixture();p.run('pin','7m');p.setTf=()=>{};
 assert.equal(p.run('select','7m').ok,false);
});
