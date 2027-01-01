import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import C from '../assets/cp-core.js';
const src=readFileSync(new URL('../assets/charts-pro.js',import.meta.url),'utf8');
const section=(a,b)=>src.slice(src.indexOf(a),src.indexOf(b,src.indexOf(a)));
const code=[section('  const chgOf =','  function wlHead('),section('  const lists =','  async function wlDo('),
  section('  function wlMove(', "  $('#cp-wl-pick').addEventListener"),section('  function petDriver(){','  // what assets/saturn-control.js reads')].join('\n');
function fixture(){
 const S={watch:['nq','es','xau']},c={S,C,ACCT_U:'owner',POP:false,VT:'',GUEST:false,window:{},WLED:false,
  Q:{nq:{px:99,prev:100},es:{px:103,prev:100}},saves:0,wl(){if(c.broken)throw Error()},wlQuotes(){},
  save(){if(S.wls)S.wls.l[S.wls.a].k=S.watch.slice();c.saves++;},$:()=>c.dom};
 const go=runInNewContext(code+';petDriver().chartLists',c);
 const yes=async(action,args={})=>{const result=await go({action,...args});assert.ok(result.ok,action+' '+result.text);return result;};
 return {go,yes,c,S};
}
test('read single list without writes, create empty, rename, copy independently and switch',async()=>{
 const {S,c,yes}=fixture();
 const first=await yes('list');
 assert.equal(c.saves,0);assert.equal(S.wls,undefined);
 assert.deepEqual([...first.rows],['NQ','ES',C.BY.xau.label]);
 assert.equal(first.items[0].count,3);
 await yes('create',{name:'  New   York '});assert.equal(S.watch.length,0);
 assert.equal(S.wls.l[1].n,'New York');
 await yes('rename',{name:'London'});assert.equal(S.wls.l[1].n,'London');
 await yes('switch',{name:'watchLIST'});assert.equal(S.watch.length,3);
 await yes('copy',{name:'Asia'});assert.equal(S.wls.a,2);
 await yes('move',{from:1,to:'bottom'});assert.equal(S.watch[2],'nq');
 const list=await yes('switch',{index:0});
 assert.equal(list.items[0].active,true);assert.equal(S.watch[0],'nq');
 assert.equal(S.wls.l[2].k[2],'nq');
 assert.deepEqual(JSON.parse(JSON.stringify(S.wls)),C.cleanLists(JSON.parse(JSON.stringify(S.wls))));
});
test('sort modes follow native market ordering and manual move freezes the seen order',async()=>{
 const {yes,S}=fixture();
 for(const [sort,first] of [['up','ES'],['dn','NQ'],['az','ES'],['za',C.BY.xau.label],['manual','NQ']]){
  const r=await yes('sort',{sort});assert.equal(r.sort,sort);assert.equal(r.rows[0],first);
 }
 await yes('sort',{sort:'up'});
 const r=await yes('move',{from:3,to:'top'});
 assert.equal(r.sort,'manual');assert.deepEqual([...S.watch],['xau','es','nq']);
 await yes('move',{from:1,to:2});assert.deepEqual([...S.watch],['es','xau','nq']);
});
test('reject stale buttons after membership, identity or quote reordering and stale painted rows',async()=>{
 const {yes,go,c,S}=fixture();
 const {revision}=await yes('sort',{sort:'up'});
 c.Q.nq.px=104;
 assert.equal((await go({action:'move',from:2,to:1,revision})).ok,false);
 c.dom={querySelectorAll:()=>[{dataset:{k:'es'}},{dataset:{k:'nq'}},{dataset:{k:'xau'}}]};
 assert.equal((await go({action:'move',from:2,to:1})).ok,false);
 for(const mutate of [()=>S.watch.pop(),()=>c.ACCT_U='other',()=>S.watch=S.watch.slice()]){
  const r=await yes('list');mutate();
  assert.equal((await go({action:'sort',sort:'manual',revision:r.revision})).ok,false);
 }
 assert.equal(c.saves,1);
});
test('reject invalid commands, duplicate names, ambiguous switch, and excess lists',async()=>{
 const {yes,go,c,S}=fixture();
 for(const q of [null,{}, {action:'create',name:'b'.repeat(25)},{action:'create',name:'watchlist'},
  {action:'create',name:' '},{action:'move',from:0,to:1},{action:'sort',sort:'constructor'},
  {action:'delete',name:'Watchlist'},{action:'delete'},{action:'list',extra:true},{action:'switch',name:'Watchlist',index:0},
  {action:'switch',index:'0'},{action:'move',from:1,to:4},{action:'move',from:'2',to:1}])assert.equal((await go(q)).ok,false);
 assert.equal(c.saves,0);
 for(let i=1;i<C.MAX_LISTS;i++)await yes('create',{name:'L'+i});
 assert.equal((await go({action:'copy',name:'Other'})).ok,false);
 S.wls.l[2].n='L1';
 assert.equal((await go({action:'switch',name:'L1'})).ok,false);
 await yes('switch',{index:2});assert.equal(S.wls.a,2);
});
test('private lists are unavailable in guest, popout, shared and signed-out contexts',async()=>{
 for(const pair of [{GUEST:true},{VIEW:{}},{POP:true},{VT:'live'},{ACCT_U:''}]){
  const {c,go}=fixture();Object.assign(c,pair);
  assert.equal((await go({action:'list'})).ok,false);
  assert.equal((await go({action:'create',name:'A'})).ok,false);
  assert.equal(c.saves,0);
 }
});
test('native deletion protects the final list, requires approval and disallows concurrent edits',async()=>{
 const {yes,S,c,go}=fixture();let confirm;
 await yes('create',{name:'London'});
 assert.equal((await go({action:'delete'})).ok,false);
 c.window.msConfirm=(message,o)=>{assert.match(message,/London/);assert.ok(o.danger);return new Promise(resolve=>confirm=resolve);};
 const first=go({action:'delete'});
 assert.equal((await go({action:'delete'})).ok,false);
 assert.equal((await go({action:'switch',index:0})).ok,false);
 confirm(false);assert.equal((await first).ok,false);assert.equal(S.wls.l.length,2);
 const next=yes('delete');confirm(true);await next;
 assert.equal(S.wls.l.length,1);assert.equal(S.watch[0],'nq');
 assert.equal((await go({action:'delete'})).ok,false);
});
test('a changed account, list, or view after opening confirmation aborts deletion',async()=>{
 for(const change of [(S,c)=>c.ACCT_U='guest',(S,c)=>c.VIEW={},S=>S.watch.push('es'),S=>S.wls.a=0,
  S=>S.wls.l[1]={...S.wls.l[1]},S=>S.wls.l[1].n='New',S=>S.wls={...S.wls}]){
  const {yes,go,c,S}=fixture();await yes('create',{name:'Desk'});
  c.window.msConfirm=async()=>{change(S,c);return true;};
  assert.equal((await go({action:'delete'})).ok,false);assert.equal(S.wls.l.length,2);assert.equal(c.saves,1);
 }
});
test('render failure restores membership and sort state',async()=>{
 const {yes,go,c,S}=fixture();
 await yes('copy',{name:'FX'});await yes('sort',{sort:'az'});
 const before=JSON.stringify(S);c.broken=true;
 assert.equal((await go({action:'create',name:'broken'})).ok,false);
 assert.deepEqual(JSON.parse(JSON.stringify(S)),JSON.parse(before));
});
