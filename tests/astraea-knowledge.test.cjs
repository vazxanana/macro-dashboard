'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const K=require('../api/_astraea-knowledge'),H=require('../api/_hyperion');
test('retrieval identifies specific current engine contracts, not generic language docs',()=>{
 for(const [q,id] of [['request.security DXY lookahead','pine-htf'],['python indicator plots NaN values','python-indicator'],['pyramiding partial trailing orders','pine-orders'],['python strategy signals dictionary generator','python-signals'],['engulfing failure wick reversal','native-strategy'],['prefix invariance overfit unseen walk forward','bias-validation']]){
   const hits=K.retrieve(q,{limit:3});assert.ok(hits.some(x=>x.id===id),q+' => '+hits.map(x=>x.id));
 }
});
test('knowledge is deterministic, bounded and source-attributed',()=>{
 const x=K.retrieve('pine python indicators strategy limits syntax', {limit:999});
 assert.ok(x.length<=6&&x.every(d=>d.source&&d.body));
 assert.deepEqual(K.retrieve('PINE EMA'),K.retrieve('pine ema'));
 assert.ok(K.context('request.security lookahead DXY').includes('[pine-htf | assets/astraea-htf.js]'));
 assert.ok(K.context('python', {language:'python',limit:2}).length<4000);
});
test('instant local help works without AI provider and cannot mutate workspace',async()=>{
 for(const q of ['Does Astraea support DXY?','What is the Python strategy format?','Does Astraea support pyramiding?']){
   const r=await H.plan(q,{});assert.equal(r.source,'knowledge-local');assert.deepEqual(r.actions,[]);assert.ok(r.knowledge.length===1&&r.reply.length>50);
 }
 assert.match((await H.plan('Does Astraea support DXY?',{})).reply,/DXY is not available/);
 assert.equal(K.localHelp('delete all strategies'),null);
});
test('reference records distinguish local subset from upstream language and security limits',()=>{
 const by=id=>K.docs.find(d=>d.id===id).body;
 assert.match(by('pine-htf'),/not the standalone Pine parser/);
 assert.match(by('pine-orders'),/pyramiding is not implemented/);
 assert.match(by('runtime'),/production sandbox parity must be independently verified/);
 assert.match(by('workspace'),/not persistent training/);
});
