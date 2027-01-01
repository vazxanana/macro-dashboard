import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import C from '../assets/cp-core.js';
const src=readFileSync(new URL('../assets/charts-pro.js',import.meta.url),'utf8');
const code=src.slice(src.indexOf('  function petDriver(){'),src.indexOf('  // what assets/saturn-control.js reads'));
function fixture(rows=[{t:'ema',p:{n:20}},{t:'rsi'},{t:'ema',p:{n:50}}]){
 const S={act:0,n:2,cells:[{k:'nq',tf:'1m'},{k:'es',tf:'5m'}],favInd:[],indDef:{},ind:C.cleanInd(rows)};
 const noop=()=>{},c={C,S,window:{},ACCT_U:'owner',lookLayoutRevision:0,CELLS:[{i:0,bars:[{}],el:{}},{i:1,bars:[{}]}],
  saves:0,paints:0,save(){c.saves++},inds(){c.paints++;if(c.broken)throw Error()},legend:noop,bar:noop,sessSoon:noop,
  pop:{hidden:true,classList:{contains:k=>['ind1','indp'].includes(k)},querySelector:q=>q==='[data-icopy][data-j="'+c.index+'"]'},
  $:()=>({}),openInd(a,i){c.index=i;c.pop.hidden=false},closePop(){c.pop.hidden=true}};
 const go=runInNewContext(code+';petDriver().chartStudy',c);
 const yes=q=>{const r=go(q);assert.ok(r.ok,JSON.stringify(q)+' '+r.text);return r;};
 return {S,c,go,yes};
}
const target=({index,t,revision})=>({index,t,revision});
test('disambiguate matching periods, inspect rows and reject stale controls',()=>{
 const {go,S,yes,c}=fixture();
 const list=yes({action:'list'});
 assert.equal(list.items[0].label,'EMA 20');
 assert.equal(list.canUndo,false);
 assert.equal(go({action:'hide',t:'ema'}).ok,false);
 const q={...target(list.items[2]),action:'hide'};
 assert.equal(yes(q).selected,2);
 assert.equal(S.ind[2].off,true);assert.equal(S.ind[0].off,undefined);
 assert.equal(go(q).ok,false);
 const moved=yes({action:'up',t:'ema',period:50});
 assert.equal(moved.selected,1);
 assert.match(yes({action:'inspect',t:'ema',period:50}).text,/hidden/);
 yes({action:'show',t:'ema',period:50});
 assert.equal(c.paints,6);
 assert.equal(S.ind[1].off,undefined);
});
test('indexed settings open the correct duplicate or custom script without running edits',()=>{
 const {yes,go,c}=fixture([{t:'ema'},{t:'ema'},{t:'custom',sid:'abcd'}]);
 const list=yes({action:'list'}).items;
 for(const item of list){
  yes({action:'settings',...target(item)});
  assert.equal(c.index,item.index);
 }
 assert.ok(list[2].custom);
 assert.equal(go({action:'edit',...target(list[2]),patch:{c:'#123456'}}).ok,false);
 assert.equal(c.saves,0);
 yes({action:'edit',...target(list[1]),patch:{w:2}});
 assert.equal(c.S.ind[0].w,undefined);
 assert.equal(c.S.ind[1].w,2);
});
test('style every line, including existing width and style overrides, retaining unrelated fields',()=>{
 const {S,yes}=fixture([{t:'bb',lw:[2,1,2],lt:['dot','step','pts'],fill:{c:'#aaaaaa',a:0.24},on:[false,true,true]}]);
 const initial=JSON.stringify(S.ind);
 yes({action:'edit',t:'bb',patch:{c:'#123ABC',ls:'dash',w:3,p:{k:2.5}}});
 const b=S.ind[0];
 assert.equal(b.p.k,2.5);assert.equal(b.c.join(),'#123abc,#123abc,#123abc');
 assert.equal(b.lw.join(),'3,3,3');assert.equal(b.lt.join(),'dash,dash,dash');
 assert.equal(b.fill.a,0.24);assert.equal(b.on[0],false);
 yes({action:'hide',t:'bb'});
 yes({action:'edit',t:'bb',patch:{w:1,ls:'solid'}});
 assert.equal(S.ind[0].off,true);assert.equal(S.ind[0].lw.join(),'1,1,1');assert.equal(S.ind[0].lt.join(),',,');
 for(let i=0;i<3;i++)yes({action:'undo'});
 assert.equal(JSON.stringify(S.ind),initial);
});
test('native inputs, price source, oscillator levels, MACD histogram and factory reset',()=>{
 const {S,yes}=fixture([{t:'rsi'},{t:'ema'},{t:'macd'}]);
 yes({action:'edit',t:'rsi',patch:{p:{n:21},lvs:[25,75]}});
 assert.equal(S.ind[0].p.n,21);assert.equal(S.ind[0].lvs.join(),'25,75');
 yes({action:'edit',t:'ema',patch:{src:'hlc3'}});
 assert.equal(S.ind[1].src,'hlc3');
 yes({action:'edit',t:'macd',patch:{p:{f:10},w:2,c:'#abcdef'}});
 assert.equal(S.ind[2].p.f,10);assert.equal(S.ind[2].c.length,3);
 assert.equal(S.ind[2].lw[2],null);
 yes({action:'reset',t:'rsi'});
 assert.equal(S.ind[0].p.n,14);assert.equal(S.ind[0].lvs,undefined);
});
test('defaults are clean, detached and reversible, favourites may be off chart',()=>{
 const {S,yes}=fixture([{t:'ema',p:{n:45},off:true}]);
 yes({action:'favourite',t:'bb'});
 assert.equal(yes({action:'favourites'}).favourites.join(),'bb');
 yes({action:'saveDefault',t:'ema'});
 assert.equal(S.indDef.ema.off,undefined);
 yes({action:'reset',t:'ema'});
 assert.equal(S.ind[0].p.n,20);
 yes({action:'applyDefault',t:'ema'});
 assert.equal(S.ind[0].p.n,45);assert.notEqual(S.ind[0],S.indDef.ema);
 yes({action:'forgetDefault',t:'ema'});assert.equal(S.indDef.ema,undefined);
 yes({action:'undo'});assert.equal(S.indDef.ema.p.n,45);
 yes({action:'unfavourite',t:'bb'});assert.equal(S.favInd.length,0);
});
test('invalid or partial patches have no side effects',()=>{
 const {S,c,go}=fixture([{t:'ema'},{t:'macd'},{t:'rsi'},{t:'vprof'}]);
 const before=JSON.stringify(S);
 for(const [t,patch] of [['ema',{p:{n:'21'}}],['ema',{p:{n:20.5}}],['ema',{p:{x:1}}],['ema',{w:0}],['ema',{ls:'dashed'}],
  ['ema',{c:'orange'}],['ema',{src:'bogus'}],['ema',{ls:'dash',off:true}],['macd',{p:{f:30}}],['rsi',{lvs:[2]}],
  ['rsi',{lvs:[75,25]}],['rsi',{lvs:[null,25]}],['vprof',{w:3}],['toString',{w:3}],['ema',{}]])
  assert.equal(go({action:'edit',t,patch}).ok,false,JSON.stringify(patch));
 assert.equal(JSON.stringify(S),before);assert.equal(c.saves,0);
});
test('undo cannot cross manual edits, chart changes, identities, or shared views',()=>{
 for(const mutate of [f=>f.c.ACCT_U='other',f=>f.c.VT=true,f=>f.c.lookLayoutRevision++,f=>f.S.ind[0].p.n++,f=>f.S.favInd.push('bb'),f=>f.S.cells[0].tf='5m']){
  const f=fixture();f.yes({action:'hide',t:'rsi'});mutate(f);
  const state=JSON.stringify(f.S);
  assert.equal(f.go({action:'undo'}).ok,false);
  assert.equal(JSON.stringify(f.S),state);
 }
});
test('failed chart refresh rolls back the indicator change',()=>{
 const {c,go,S}=fixture();const before=JSON.stringify(S);
 c.broken=true;assert.equal(go({action:'hide',t:'rsi'}).ok,false);assert.equal(JSON.stringify(S),before);
});
