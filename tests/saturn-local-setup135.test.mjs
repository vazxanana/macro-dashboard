import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import T from '../assets/pet-tasks.js';
import R from '../assets/saturn-recover.js';
import {historyPage} from './helpers/setupHistory55.mjs';

test('setup variants stay with the local chart reader, without chart changes',async()=>{
 for(const q of ['show a trade opportunity','Any opportunities here?','Are we seeing any trade set ups right now?',
  'Is anything setting up on the active chart?', 'What opportunities are forming here?',
  'Scan this chart for a set-up','Show a trade opportunity, no orders',
  'Analysis only: show me a trading opportunity','Find a setup without drawing anything']){
  const p=historyPage(),route=T.chartRequest(q,p.env);
  assert.equal(route.owns(),true,q);
  const steps=route.setup();
  assert.equal(steps?.length,1,q);
  assert.equal(steps[0].kind,'setup',q);
  assert.match((await T.run(steps,p.env)).text,/Panel 1.*UTC/,q);
  assert.deepEqual(p.layers,[]);
 }
});
test('read-only qualifiers preserve the requested panel and reject mixed instructions',async()=>{
 const p=historyPage();
 let reads=0;
 p.cx.bars=()=>{reads++;return p.bars;};
 const chosen=T.chartRequest('Show a trade opportunity on panel two, analysis only',p.env).setup();
 assert.equal((await T.run(chosen,p.env)).ok,false);
 assert.equal(reads,0);
 for(const q of ['find a job opportunity','do not show a setup','show a trade opportunity then buy',
   'scan this chart for setups and sell, no orders','show setups on their chart','set up my chart']){
  assert.notEqual(T.chartRequest(q,p.env).setup()?.[0]?.kind,'setup',q);
 }
});
const source=readFileSync(new URL('../assets/global-companion.js',import.meta.url),'utf8');
const dispatch=source.slice(source.indexOf('   if(p.actions.length&&(plannedUrl'),source.indexOf('   if(!p.actions.length&&!p.reply)'));
function page(){
 const messages=[],calls=[],talk=R.create();
 talk.hear();
 const state={talk,location:{href:'/pro'},plannedUrl:'/pro',plannedTarget:'A',pageTarget:()=>'A',
  disposed:false,identityReady:true,generation:1,pageGeneration:1,stale:()=>false,who:{u:'owner'},
  q:'show a trade opportunity',chartPage:true,pageNotice:x=>messages.push(x),
  message:(_,x)=>messages.push(x),window:{AureumPageCompanion:{execute:a=>{calls.push(a.type);return '  ';}}}};
 const run=runInNewContext('(async p=>{'+dispatch+'})',state);
 return {state,messages,calls,go:()=>run({actions:[{type:'note'}]})};
}
test('unsupported note returns a relevant chart question without replaying actions',async()=>{
 const p=page();await p.go();
 assert.match(p.messages[0],/scan this chart for a trade opportunity/i);
 assert.doesNotMatch(p.messages[0],/Astraea|note/i);
 assert.deepEqual(p.calls,['note']);
});
test('a single action cannot follow a changed chart target',async()=>{
 const p=page();p.state.pageTarget=()=>'B';await p.go();
 assert.match(p.messages[0],/selection changed/i);
 assert.deepEqual(p.calls,[]);
});
test('a delayed result is suppressed once its request is superseded',async()=>{
 const p=page();
 p.state.window.AureumPageCompanion.execute=async()=>{p.state.pageGeneration++;return 'old result';};
 await p.go();
 assert.deepEqual(p.messages,[]);
});
