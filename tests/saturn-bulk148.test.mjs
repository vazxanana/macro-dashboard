import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const source=readFileSync(new URL('../assets/cp-trade.js',import.meta.url),'utf8');
const code=source.slice(source.indexOf('  let group = null'),source.indexOf('  function openTab()'));
const copy=(key,state)=>({key:key.repeat(43),state,lots:1,price:100,stop:90,target:110});
const trade=(id,market,state)=>({market,side:'buy',kind:'limit',ticket:id.repeat(16),copies:[copy('a',state)]});
function review(mode='cancel',scope='chart'){
 const book={bad:[],checkedGroups:true,incomplete:false,trades:[trade('c','eth','resting'),trade('b','nq','open'),trade('a','nq','resting')]};
 const writes=[];
 const ctx={AbortController,setTimeout,clearTimeout,H:{C:{BY:{nq:{},eth:{}}},},busy:'',offline:false,el:{hidden:false},small:false,document:{hidden:false},tab:'open',BK:book,
  root:{msConfirm:async()=>true},run:async(_,fn)=>fn(),readBook:async()=>{},ask:async(action,payload)=>{
   if(action==='chart-book')return book;
   assert.equal(action,'chart-manage');writes.push(payload);
   return {results:payload.expectedKeys.map(key=>({key,state:ctx.fail?'gone':payload.trade.startsWith('b')?'closed':'cancelled'}))};
  }};
 runInNewContext(code+';globalThis.activate=g=>{group=g};globalThis.notice=()=>groupNotice',ctx);
 const q={mode,scope,market:'nq',summary:'review',current:()=>true};
 const rows=ctx.groupRows(book,q);
 const g={...q,rows};ctx.activate(g);
 return {book,writes,ctx,g,confirm:()=>ctx.confirmGroup(g)};
}
test('confirmed group applies exactly the displayed accounts in the selected scope once',async()=>{
 for(const [mode,scope,act,ids] of [['positions','chart','close-open','b'],['cancel','chart','cancel','a'],['flatten','chart','close','ab'],['cancel','all','cancel','ac'],['flatten','all','close','abc']]){
  const {writes,confirm}=review(mode,scope);
  assert.equal(writes.length,0);
  await Promise.all([confirm(),confirm()]);
  assert.equal(writes.map(x=>x.trade[0]).join(''),ids);
  assert.ok(writes.every(x=>x.act===act && x.expectedKeys.length===1 && x.expectedKeys[0]==='a'.repeat(43)));
 }
});
test('review refuses incomplete, incompatible, duplicate or mixed copies',()=>{
 const {ctx,book,g}=review();
 for(const patch of [{checkedGroups:false},{incomplete:true},{bad:[{}]},{trades:[book.trades[0],book.trades[1],book.trades[1]]}])
  assert.throws(()=>ctx.groupRows({...book,...patch},g));
 const t=book.trades[2];
 for(const c of [copy('a','resting'),copy('b','open'),copy('b','unconfirmed')]){
  assert.throws(()=>ctx.groupRows({...book,trades:[{...t,copies:t.copies.concat(c)}]},g));
 }
});
test('declining or changing the account or chart during confirmation never submits',async()=>{
 for(const change of [r=>r.g.current=()=>false,r=>r.ctx.el.hidden=true,r=>r.ctx.document.hidden=true,r=>r.ctx.offline=true,
  r=>r.book.trades[2].copies[0].lots++,r=>r.book.trades[2].copies.push(copy('b','resting')),
  r=>r.book.trades[2].copies[0].state='open',r=>r.book.trades[2].copies[0].target++,
  r=>r.book.trades.push(trade('d','nq','resting'))]){
  const r=review();r.ctx.root.msConfirm=async()=>{change(r);return true};
  await assert.rejects(r.confirm(),/review|changed/i);
  assert.equal(r.writes.length,0);
 }
 const r=review();r.ctx.root.msConfirm=async()=>false;
 await r.confirm();await r.confirm();assert.equal(r.writes.length,0);
});
test('unconfirmed broker result stops the group with no automatic retries',async()=>{
 const r=review('flatten','all');r.ctx.fail=true;
 await r.confirm();assert.equal(r.writes.length,1);assert.match(r.ctx.notice(),/Stopped/);
});
