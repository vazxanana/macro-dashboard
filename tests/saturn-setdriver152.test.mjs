import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import C from '../assets/cp-core.js';
const source=readFileSync(new URL('../assets/charts-pro.js',import.meta.url),'utf8');
const part=(start,end)=>source.slice(source.indexOf(start),source.indexOf(end,source.indexOf(start)));
const code=part('  function useSet(','  async function addSet(')+part('  function petDriver(){','  // what assets/saturn-control.js reads');
function fixture(){
 const noop=()=>{},CELLS=[{i:0,bars:[{}]},{i:1,bars:[{}]}];
 const S={n:2,act:1,lay:'2x1',syn:{type:false},sets:[],type:'candles',cells:[{k:'nq',tf:'5m'},{k:'es',tf:'1h',type:'line'}],
  ind:[{t:'rsi',p:{n:14}}],col:{bg:'#334455',grid:true}};
 const c={S,C,CELLS,ACCT_U:'member',lookLayoutRevision:0,saves:0,panels:[],act:()=>CELLS[S.act],
   ty:cell=>S.cells[cell.i].type||S.type,save(){if(c.failSave)throw Error();c.saves++;},
   relook(){if(c.failPaint)throw Error();},bar:noop,cmpLoad:noop,inds(cell){c.panels.push(cell.i);},legend:noop,sessSoon:noop,note:noop};
 const go=runInNewContext(code+';petDriver().chartSetup',c);
 return {S,c,go,save:()=>go({action:'save',name:'London'}),load:()=>go({action:'load',name:'LONDON'}),undo:()=>go({action:'undo'})};
}
test('named setup saves the active type and detached studies and colours, lists, inspects and renames',()=>{
 const {go,S,c,save}=fixture();
 assert.deepEqual([...go({action:'list'}).names],[]);
 assert.equal(save().ok,true);
 S.ind[0].p.n=36;S.col.bg='#000000';
 assert.equal(S.sets[0].ind[0].p.n,14);assert.equal(S.sets[0].col.bg,'#334455');assert.equal(S.sets[0].type,'line');
 assert.match(go({action:'inspect',name:'london'}).text,/line.*grid.*RSI.*14/);
 assert.deepEqual([...go({action:'rename',name:'LONDON',to:'US Open'}).names],['US Open']);
 assert.equal(c.saves,2);
});
test('setup load and undo restore panel-specific types, preserving absent overrides and market data',()=>{
 const {S,c,save,load,undo}=fixture();save();S.ind=[{t:'ema',p:{n:23}}];S.col={up:'#ffee00'};
 const prior=JSON.stringify(S);
 assert.equal(load().ok,true);
 assert.equal(S.type,'line');assert.equal(S.ind[0].t,'rsi');assert.equal(S.col.bg,'#334455');
 assert.ok(S.cells.every(x=>!Object.hasOwn(x,'type')));
 assert.equal(undo().ok,true);assert.equal(JSON.stringify(S),prior);assert.equal(undo().ok,false);
 assert.deepEqual(c.panels,[0,1,0,1]);
});
test('manual changes, layouts, replaced state and account changes invalidate setup undo',()=>{
 for(const change of [p=>p.S.col.grid=false,p=>p.S.ind[0].p.n++,p=>p.S.cells[1].type='line',p=>p.S.cells[0].tf='1m',
  p=>p.c.lookLayoutRevision++,p=>p.S.cells=p.S.cells.slice(),p=>p.c.ACCT_U='someone else']){
  const p=fixture();p.save();p.load();change(p);
  const before=JSON.stringify(p.S);assert.equal(p.undo().ok,false);assert.equal(JSON.stringify(p.S),before);
 }
});
test('no overwrite, truncation, deletion, ambiguous match or partial save',()=>{
 const {S,c,save,go,load}=fixture();save();
 for(const command of [null,{action:'save',name:'lOnDon'},{action:'save',name:'a'.repeat(25)},{action:'save',name:'<A>'},
   {action:'rename',name:'London',to:''},{action:'delete',name:'London'},{action:'load',name:'London',trade:true},
   {action:'load',name:'Lond'},{action:'list',name:'test'}])assert.equal(go(command).ok,false);
 S.sets.push({...S.sets[0],name:'london'});assert.equal(load().ok,false);S.sets.pop();
 for(let i=0;i<7;i++)assert.equal(go({action:'save',name:'Set '+i}).ok,true);
 assert.equal(go({action:'save',name:'Overflow'}).ok,false);
 assert.equal(go({action:'rename',name:'London',to:'SET 3'}).ok,false);
 assert.equal(S.sets.length,8);assert.equal(c.saves,8);
});
test('no writes in shared or popup windows, and failures roll back',()=>{
 for(const key of ['VT','VIEW','POP','failSave']){
  const p=fixture();p.c[key]=true;assert.equal(p.save().ok,false);assert.equal(p.S.sets.length,0);
 }
 const p=fixture();p.save();const before=JSON.stringify(p.S);
 p.c.failPaint=true;assert.equal(p.load().ok,false);assert.equal(JSON.stringify(p.S),before);
});
