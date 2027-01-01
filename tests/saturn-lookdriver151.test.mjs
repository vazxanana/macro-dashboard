import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import C from '../assets/cp-core.js';
const src=readFileSync(new URL('../assets/charts-pro.js',import.meta.url),'utf8');
const section=(a,b)=>src.slice(src.indexOf(a),src.indexOf(b,src.indexOf(a)));
const code=section('  function auSolid(','  const handset=')+section('  function look()','  function skin(')+
  section('  const hexOf =','\n')+section('  function petDriver(){','  // what assets/saturn-control.js reads');
function setup(phone=false){
 const c={C,ACCT_U:'owner',lookLayoutRevision:0,PHONE:{matches:phone},phoneCanvas:()=>phone,
  getComputedStyle:()=>({getPropertyValue:()=>''}),document:{documentElement:{style:{setProperty(){}}}},
  S:{col:{},n:2,lay:'2x1',act:0,cells:[{},{}]},CELLS:[{},{}],saves:[],paints:0,
  save(){if(c.failSave)throw Error('save');c.saves.push(C.cleanCol(c.S.col));},
  relook(){c.paints++;if(c.failPaint)throw Error('paint');if(!c.noPaint)c.LK=c.look();}};
 const {chartLook}=runInNewContext(code+';globalThis.LK=look();petDriver()',c);
 return {c,go:chartLook,col:()=>C.cleanCol(c.S.col)};
}
test('each native chart preset respects an existing grid and a grid override',()=>{
 const {c,go,col}=setup();
 assert.equal(go({action:'apply',patch:{grid:true}}).ok,true);
 for(const p of C.PRESETS){
  assert.ok(go({action:'list'}).text.includes(p.name));
  assert.equal(go({action:'apply',preset:p.id,patch:{}}).ok,true,p.id);
  assert.deepEqual(col(),C.cleanCol({...p.col,grid:true}));
 }
 assert.match(go({action:'apply',preset:'eclipse',patch:{grid:false}}).text,/2 chart panels/);
 assert.equal(c.LK.grid,null);
 assert.equal(go({action:'reset'}).ok,true);assert.deepEqual(col(),{});
 assert.equal(go({action:'undo'}).ok,true);assert.equal(c.LK.bg,'#0e1624');
});
for(const phone of [true,false])test('partial colours preserve the rendered palette, phone='+phone,()=>{
 const {c,go,col}=setup(phone);
 const base=c.LK;
 assert.equal(go({action:'apply',patch:{wUp:'#AA33EE',bg:'#009966'}}).ok,true);
 assert.match(go({action:'inspect'}).text,/#aa33ee/);
 for(const k of ['up','dn','bUp','bDn','wDn'])assert.equal(c.LK[k],base[k]);
 assert.equal(go({action:'undo'}).ok,true);assert.deepEqual(col(),{});
 assert.equal(go({action:'apply',patch:{grid:false}}).ok,true);
 assert.match(go({action:'inspect'}).text,/grid lines off/);
 if(phone){
  assert.equal(col().bg,base.bg);assert.equal(go({action:'undo'}).ok,true);
  assert.match(go({action:'inspect'}).text,/horizontal only/);
 }
});
test('incomplete or unrecognised look requests cannot change settings',()=>{
 const {c,go}=setup();
 for(const input of [null,{},[],{action:'reset',extra:1},{action:'apply',preset:'missing'},{action:'apply',patch:[]},
   ...[{}, {grid:0},{up:'#abcd'},{down:'#123455'},{bg:'red'},{grid:true,trade:true}].map(patch=>({action:'apply',patch}))])
  assert.equal(go(input).ok,false);
 assert.equal(c.paints,0);assert.equal(c.saves.length,0);
});
test('undo cannot overwrite manual, account or layout changes',()=>{
 for(const mutate of [c=>c.S.col.up='#112233',c=>c.S.col={...c.S.col},c=>c.S.cells=[...c.S.cells],
   c=>c.ACCT_U='other',c=>c.lookLayoutRevision++,c=>c.S.lay='1x2',c=>c.S.n=1]){
  const {go,c}=setup();
  assert.equal(go({action:'apply',preset:'paper'}).ok,true);
  mutate(c);assert.equal(go({action:'undo'}).ok,false);assert.equal(c.saves.length,1);
 }
});
test('failed repaint, verification or persistence restores previous preferences',()=>{
 for(const key of ['failSave','failPaint','noPaint']){
  const {go,c,col}=setup();
  c[key]=true;assert.equal(go({action:'apply',preset:'night'}).ok,false);
  assert.deepEqual(col(),{});assert.equal(go({action:'undo'}).ok,false);
 }
});
test('history excludes no-ops and retains the last ten valid changes',()=>{
 const {go,c}=setup();
 for(let n=0;n<12;n++){
  const cmd={action:'apply',patch:{bg:'#1234'+(10+n)}};
  assert.ok(go(cmd).ok);assert.ok(go(cmd).ok);
 }
 assert.equal(c.saves.length,12);
 for(let i=0;i<10;i++)assert.ok(go({action:'undo'}).ok);
 assert.equal(go({action:'undo'}).ok,false);
});
test('single-field edits retain default Eclipse candles and explain hollow or hidden bodies',()=>{
 for(const patch of [{wUp:'#ffffff'},{bg:'#112233'}]){
  const {c,go}=setup();const base=c.LK;
  assert.equal(base.up,C.PRESETS.find(p=>p.id==='eclipse').col.up);
  assert.equal(go({action:'apply',patch}).ok,true);
  for(const k of C.COL_KEYS)assert.equal(c.LK[k],patch[k]||base[k]);
  c.S.type='line';assert.match(go({action:'apply',preset:'lagoon'}).text,/Switch to candles/);
  c.S.type='hollow';assert.match(go({action:'apply',preset:'night'}).text,/stay hollow/);
 }
});
