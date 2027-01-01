import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import C from '../assets/cp-core.js';
const src=readFileSync(new URL('../assets/charts-pro.js',import.meta.url),'utf8');
const section=(a,b)=>src.slice(src.indexOf(a),src.indexOf(b,src.indexOf(a)));
const code=[section('  const FLAGS =','  function rowMenu('),section('  function market1(','  function setTf('),section('  const chgOf =','  function wlHead('),section('  const lists =','  async function wlDo('),
  section('  function wlMove(', "  $('#cp-wl-pick').addEventListener"),section('  function petDriver(){','  // what assets/saturn-control.js reads')].join('\n');
function fixture(){
 const S={watch:['nq','es','xau'],act:0,n:1,lay:'1x1',cells:[{k:'xau',tf:'1m'}],syn:{k:false}},
 CELLS=[{i:0,key:'xau|1m',bars:[]}],c={S,C,CELLS,keep(){},bar(){},setAct(i){S.act=i;},
  load(x){x.key=S.cells[x.i].k+'|'+S.cells[x.i].tf;},
  layout(n){
   if(typeof n==='number'){S.n=n;S.lay=C.layFor(n);}
   while(CELLS.length<S.n)CELLS.push({i:CELLS.length,bars:[]});
   CELLS.slice(0,S.n).forEach(x=>c.load(x));
  },ACCT_U:'owner',POP:false,VT:'',GUEST:false,window:{},WLED:false,
  Q:{nq:{px:99,prev:100},es:{px:103,prev:100}},saves:0,wl(){if(c.broken)throw Error()},wlQuotes(){},
  save(){if(S.wls)S.wls.l[S.wls.a].k=S.watch.slice();c.saves++;},$:()=>c.dom};
 const go=runInNewContext(code+';petDriver().chartLists',c);
 const yes=async(action,args={})=>{const result=await go({action,...args});assert.ok(result.ok,action+' '+result.text);return result;};
 return {go,yes,c,S};
}
test('visible order identifies the market and private metadata follows it across lists',async()=>{
 const {yes,S,c}=fixture();
 await yes('sort',{sort:'up'});
 await yes('note',{from:1,note:'  Watch  London.  '});
 for(let color=1;color<=6;color++){
  const result=await yes('flag',{from:1,color});
  assert.equal(S.wf.es.c,color);assert.equal(S.wf.es.n,'Watch London.');
  assert.doesNotMatch(result.text,/London/);assert.doesNotMatch(result.revision,/London/);
 }
 await yes('copy',{name:'Second'});
 const shown=await yes('inspect',{from:1});
 assert.match(shown.text,/ES .*Purple flag .*Watch London\./);
 await yes('flag',{from:1,color:0});
 assert.equal(S.wf.es.c,undefined);assert.ok(S.wf.es.n);
 await yes('note',{from:1,note:''});
 assert.equal(S.wf,undefined);
 const before=c.saves;await yes('note',{from:1,note:''});assert.equal(c.saves,before);
});
test('invalid rows, payloads and stale visible order never touch the market',async()=>{
 const {c,go,S}=fixture();
 for(const cmd of [{action:'flag',color:7},{action:'flag',color:1.2},{action:'flag',color:'2'},
  {action:'note',note:42},{action:'note',note:' '},{action:'note',note:'a\nb'},{action:'note',note:'a'.repeat(141)},
  {action:'inspect',from:0},{action:'here',from:4},{action:'beside',from:'2'},{action:'here',note:'x'}])
  assert.equal((await go({from:1,...cmd})).ok,false);
 c.dom={querySelectorAll:()=>[{dataset:{k:'es'}}]};
 assert.equal((await go({action:'flag',color:1,from:1})).ok,false);
 assert.equal(c.saves,0);assert.equal(S.wf,undefined);
});
test('old choices expire after a private edit, sync change, panel change or identity change',async()=>{
 for(const mutate of [(S)=>S.wf={nq:{n:'private'}},S=>S.wf={es:{c:1}},S=>S.syn.k=true,
  S=>S.act=1,S=>S.cells[0].k='es',S=>S.cells[0].tf='1h',(_,c)=>c.ACCT_U='other',(_,c)=>c.VIEW={}]){
  const {S,c,go,yes}=fixture(),{revision}=await yes('inspect',{from:1});
  mutate(S,c);
  assert.equal((await go({action:'note',from:1,note:'test',revision})).ok,false);
  assert.equal(c.saves,0);
 }
});
test('native here follows linked markets, beside adds a panel then uses the next at four',async()=>{
 const {yes,S}=fixture();
 for(let i=1;i<=3;i++){
  await yes('beside',{from:i});assert.equal(S.n,i+1);assert.equal(S.act,i);
  assert.equal(S.cells[i].k,S.watch[i-1]);
 }
 await yes('beside',{from:2});assert.equal(S.n,4);assert.equal(S.act,0);
 assert.equal(S.cells[0].k,'es');assert.equal(S.cells[1].k,'nq');
 S.syn.k=true;
 await yes('here',{from:3});
 assert.ok(S.cells.every(x=>x.k==='xau'));
});
test('check all affected charts for replay or past candles before any market change',async()=>{
 for(const key of ['past','replay']){
  const {yes,S,c,go}=fixture();
  await yes('beside',{from:1});S.syn.k=true;c.CELLS[0][key]={};
  const before=JSON.stringify(S);
  assert.equal((await go({action:'here',from:2})).ok,false);
  assert.equal(JSON.stringify(S),before);
  c.CELLS[1][key]={};
  assert.equal((await go({action:'beside',from:2})).ok,false);
  assert.equal(JSON.stringify(S),before);
 }
});
test('a failed native render restores the previous chart configuration or annotations',async()=>{
 for(const cmd of [{action:'beside'},{action:'here'},{action:'note',note:''},{action:'flag',color:3}]){
  const {go,S,c}=fixture();S.wf={nq:{n:'existing'}};c.broken=true;
  const before=JSON.parse(JSON.stringify(S));
  assert.equal((await go({...cmd,from:1})).ok,false);
  assert.deepEqual(JSON.parse(JSON.stringify(S)),before);
 }
});
