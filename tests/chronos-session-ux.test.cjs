'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const X=require('../assets/bt-session-ux.js');
const markets=[['xau','Gold',2]], frames={'15m':900,'15s':15,'1w':604800};
const session=()=>({sym:'xau',tf:'15m',from:1000,to:5000,startAt:1100,idx:1,mom:3000,acct:{start:10,balance:8,nextId:1,closed:[{id:7}],positions:[],orders:[]}});
test('preserves imported balances, supports old session fields and normalizes decimal places and next trade ID',()=>{
  const result=X.importedSession({...session(),dec:99,name:'  copy  '},markets,frames);
  assert.equal(result.acct.start,10); assert.equal(result.acct.balance,8);
  assert.equal(result.acct.nextId,8); assert.equal(result.dec,2);assert.equal(result.name,'copy');
});
test('refuses unsupported market, weekly context and oversize seconds windows',()=>{
  for(const s of [{...session(),sym:'unavailable'},{...session(),tf:'1w'}])assert.throws(()=>X.importedSession(s,markets,frames),/supported market and timeframe/);
  assert.throws(()=>X.importedSession({...session(),tf:'15s',to:1000+120*86400},markets,frames),/too large/);
});
test('refuses impossible cursor, missing trade arrays and a challenge without its rules',()=>{
  assert.throws(()=>X.importedSession({...session(),mom:6001},markets,frames),/outside/);
  assert.throws(()=>X.importedSession({...session(),acct:{start:10,balance:10}},markets,frames),/valid paper account/);
  assert.throws(()=>X.importedSession({...session(),ch:{status:'live'}},markets,frames),/challenge rules/);
});
test('CSV preserves numeric loss, UTC and notes but neutralizes spreadsheet-prefixed text',()=>{
  const s=X.tradeCSV([{id:1,side:'buy',openedAt:60,closedAt:120,net:-59.4, tags:['@review'],note:'=1+1, followup'}]);
  assert.match(s,/1970-01-01T00:01:00.000Z,1970-01-01T00:02:00.000Z/);
  assert.match(s,/,-59.4,/);assert.match(s,/'@review,"'=1\+1, followup"\r\n/);
  assert.equal(X.csvCell('  +plan'),"'  +plan"); assert.equal(X.csvCell(-12),'-12');
});
test('replay keys leave inputs, contenteditable, IME, and modal UI alone',()=>{
  const doc={querySelector:s=>s==='dialog[open]'?{}:null};
  const typing={closest:q=>q.includes('contenteditable')?{}:null};
  assert.equal(X.shortcutEvent({target:typing},doc,{allowGuide:true}),false);
  assert.equal(X.shortcutEvent({},doc),false);assert.equal(X.shortcutEvent({},doc,{allowGuide:true}),true);
  assert.equal(X.shortcutEvent({isComposing:true},doc,{allowGuide:true}),false);
  assert.equal(X.nativeKeyTarget({closest:q=>q.includes('summary')?{}:null}),true);
});
test('jump messages stay specific for unloaded, invalid, backwards and out-of-range requests',()=>{
  assert.match(X.moveCursor(1,2,3,false),/Load a replay/);
  assert.match(X.moveCursor(1,NaN,3,true),/valid UTC/);
  assert.match(X.moveCursor(2,1,3,true),/forward only/);
  assert.match(X.moveCursor(1,4,3,true),/outside/);
  assert.equal(X.moveCursor(1,2,3,true),'');
});
test('saved-session shelf supports multiword market and timeframe filtering without mutating its input',()=>{
  const first={name:'London opens',sym:'xau',tf:'15m',savedAt:1,acct:{closed:[]}};
  const last={name:'NY reversal',sym:'xau',tf:'5m',savedAt:2,acct:{closed:[]}};
  const rows=[first,last,{name:'broken'}], title=s=>s.sym==='xau'?'Gold':'';
  assert.deepEqual(X.matchingSessions(rows,' gold 15M ',title),[first]);
  assert.deepEqual(X.matchingSessions(rows,'',title),[last,first]);
  assert.deepEqual(rows.slice(0,2),[first,last]);
});
