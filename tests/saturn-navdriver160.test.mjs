import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import C from '../assets/cp-core.js';

const src=readFileSync(new URL('../assets/charts-pro.js',import.meta.url),'utf8');
const cut=(start,end)=>{const a=src.indexOf(start),b=src.indexOf(end,a);assert.ok(a>=0&&b>a);return src.slice(a,b);};
const code=[cut('  function petDriver(){','  // what assets/saturn-control.js reads'),
 cut('  function sizeGrid(L)','  function gutters()'),cut('  function wlStep(d)','  // the side panel'),
 cut('  function sayPrice()', '  // the market and timeframe written large'),
 'petDriver().chartDesktop'].join('\n');
const plain=v=>JSON.parse(JSON.stringify(v));
function fixture(lay='2x2'){
 const n=C.layOf(lay).n,cells=Array.from({length:n},()=>({k:'nq',tf:'1m'}));
 const S={act:0,n,lay,cells,wl:true,watch:['xau','es','nq'],syn:{k:false}};
 const CELLS=cells.map((x,i)=>({i,bars:[{close:100}]})),style={setProperty(k,v){style[k]=v;}};
 const elements={'#cp-wl-grip':{setAttribute(k,v){this[k]=v;},classList:{contains:()=>false}},'#cp-say':{},
  '#cp-grid':{querySelector:()=>null,style}};
 const env={S,CELLS,C,style,elements,act:()=>CELLS[S.act],mk:c=>C.BY[S.cells[c.i].k],ACCT_U:'owner',
  window:{},document:{querySelector:()=>null,body:{style}},GUEST:false,POP:false,VT:'',VIEW:null,WIDE:{matches:true},
  $:k=>elements[k],wlOrder:()=>C.sortWatch(S.watch,S.wsort,()=>0),calls:0,sizes:0,
  setMarket:(j,k)=>{for(const i of S.syn.k?cells.map((v,i)=>i):[j])S.cells[i].k=k;},
  save:()=>{env.calls++;},sizeCells:()=>{env.sizes++;},gutters:()=>{},
  chartTutorial:()=>{elements['#cp-tutorial']={open:true};}};
 const driver=runInNewContext(code,env);
 const call=async(action,args={})=>plain(await driver({action,...args}));
 const ok=async(...args)=>{const r=await call(...args);assert.equal(r.ok,true,r.text);return r;};
 return {S,env,call,ok,style,elements};
}

test('desktop track changes reach the grid and survive normalization without changing other layouts',async()=>{
 const {S,style,ok,env}=fixture();
 S.gs={'3x1':{c:[2,1,1]}};
 assert.deepEqual((await ok('status')).rows,[50,50]);
 const r=await ok('size',{axis:'column',index:1,value:65});
 assert.deepEqual(r.columns,[65,35]);
 assert.match(style['--gc'],/6.5fr.*3.5fr/);
 const a=await ok('size',{axis:'row',index:2,value:60,revision:r.revision});
 assert.deepEqual(a.rows,[40,60]);
 assert.deepEqual(a.columns,[65,35]);
 assert.deepEqual(plain(C.normState(S).gs),plain(S.gs));
 assert.equal(env.sizes,2);
 await ok('reset');
 assert.deepEqual(plain(S.gs),{'3x1':{c:[2,1,1]}});
 assert.equal(style['--gc'],C.layOf('2x2').c);
});
test('two to four tracks respect native minima and mixed layout defaults',async()=>{
 const {S,ok,call}=fixture('4x1');
 S.gs={'4x1':{c:[1,3,1,5]}};
 const r=await ok('size',{axis:'column',index:2,value:60});
 assert.deepEqual(r.columns,[12,60,12,16]);
 assert.deepEqual((await ok('size',{axis:'column',index:1,value:64})).columns,[64,12,12,12]);
 assert.equal((await call('size',{axis:'column',index:1,value:65})).ok,false);
 const m=fixture('l12');
 await m.ok('size',{axis:'column',index:2,value:50});
 assert.deepEqual((await m.ok('reset')).columns,[58.3,41.7]);
 assert.ok(!('gs' in m.S));
});
test('reject malformed sizes, missing rows, stale clicks and a drag in progress',async()=>{
 const {S,call,ok,env,elements}=fixture('2x1');
 for(const args of [{axis:'row',index:1,value:50},{axis:'column',index:3,value:60},{axis:'column',index:1,value:11},
  {axis:'column',index:1,value:89},{axis:'column',index:2,value:30.5},{axis:'columns',index:2,value:50}]){
  assert.equal((await call('size',args)).ok,false);
 }
 const {revision}=await ok('status');
 S.cells[0].tf='1h';
 assert.equal((await call('reset',{revision})).ok,false);
 elements['#cp-grid'].querySelector=()=>true;
 assert.equal((await call('reset')).ok,false);
 assert.equal(env.calls,0);
});
test('failed grid painting restores the old proportions',async()=>{
 const {S,env,call}=fixture();
 S.gs={'2x2':{r:[2,1]}};
 env.gutters=()=>{throw Error('render');};
 assert.equal((await call('reset')).ok,false);
 assert.deepEqual(S.gs,{'2x2':{r:[2,1]}});
});
test('sidebar size updates CSS and accessibility values, and reset removes the preference',async()=>{
 const {S,style,call,ok,elements}=fixture();
 for(const value of [239,561,320.5,'320'])assert.equal((await call('sidebar',{value})).ok,false);
 S.wl=false;
 const r=await ok('sidebar',{value:360});
 assert.match(r.text,/hidden/);
 assert.equal(style['--wlw'],'360px');
 assert.equal(elements['#cp-wl-grip']['aria-valuenow'],'360');
 assert.equal(S.wl,false);
 await ok('sidebar',{value:null});
 assert.equal(style['--wlw'],'308px');
 assert.ok(!('wlw' in S));
});
test('watchlist step follows sorted keyboard order and does not exit linked replay',async()=>{
 const {S,env,ok,call}=fixture();
 S.syn.k=true;S.wsort='az';
 env.CELLS[1].replay={};
 assert.equal((await call('step',{value:1})).ok,false);
 assert.equal(S.cells[0].k,'nq');
 env.CELLS[1].replay=null;
 await ok('step',{value:1});
 assert.ok(S.cells.every(c=>c.k==='xau'));
 await ok('step',{value:1});
 assert.equal(S.cells[0].k,'es');
 await ok('step',{value:-1});
 assert.equal(S.cells[0].k,'xau');
 S.watch=[];
 assert.equal((await call('step',{value:1})).ok,false);
});
test('screen reader price announcement and the native tutorial are explicitly controlled',async()=>{
 const {env,ok,call,elements}=fixture();
 env.CELLS[0].past={};
 assert.equal((await call('readout',{on:true})).ok,false);
 env.CELLS[0].past=null;
 assert.equal((await ok('readout',{on:true})).readout,true);
 assert.match(elements['#cp-say'].textContent,/NQ 100/);
 await ok('readout',{on:false});
 assert.equal(elements['#cp-say'].textContent,'');
 await ok('tutorial');
 assert.equal(elements['#cp-tutorial'].open,true);
});
test('guest, shared, narrow, conflicting account and modal views never change layout settings',async()=>{
 for(const change of [{GUEST:true},{POP:true},{VT:'live'},{VIEW:{}},{ACCT_U:''},{WIDE:{matches:false}},
  {window:{localStorage:{getItem:()=>'{"u":"other"}'}}},{document:{querySelector:()=>true}}]){
  const {env,call}=fixture();
  Object.assign(env,change);
  assert.equal((await call('sidebar',{value:250})).ok,false);
  assert.equal(env.calls,0);
 }
});
