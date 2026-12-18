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

test('plain BOS request returns an actual causal Pine indicator, advanced requests do not use fixed template',()=>{
 const G=require('../api/_astraea-generation'),P=require('../assets/ms-script');
 const d=G.template('make a indicator that mark up break of structure on pine','pine','indicator');
 assert.ok(d&&d.requiresReview);assert.equal(G.template('make a BOS indicator with three timeframes','pine','indicator'),null);
 const B=Array.from({length:300},(_,i)=>{let c=100+Math.sin(i/8)*3+i*.03;return {time:1700000040+i*60,open:c-.1,high:c+.3,low:c-.3,close:c};});
 const full=P.run('pine',d.code,B),prefix=P.run('pine',d.code,B.slice(0,160));
 assert.equal(full.plots.length,4);assert.ok(full.plots.slice(0,2).every(p=>p.v.some(Number.isFinite)));assert.ok(full.plots.slice(2).some(p=>p.v.some(Number.isFinite)));
 prefix.plots.forEach((p,i)=>assert.deepEqual(p.v,full.plots[i].v.slice(0,160)));
});

test('structure and zone Pine starter has closed simulated trades and causal plots',()=>{
 const G=require('../api/_astraea-generation'),P=require('../assets/ms-script');
 const d=G.template('market structure mapping and trade supply and demand','pine','strategy');
 let seed=0x1234,last=100;
 const r=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/2**32);
 const bars=Array.from({length:5000},(_,i)=>{const o=last,c=o+3*(r()-.49);last=c;return {time:1700000040+60*i,open:o,close:c,high:Math.max(o,c)+.5*r(),low:Math.min(o,c)-.5*r()};});
 const full=P.run('pine',d.code,bars),prefix=P.run('pine',d.code,bars.slice(0,2000));
 assert.ok(full.strategy.trades.length>50);
 assert.equal(full.plots.length,6);
 prefix.plots.forEach((p,i)=>assert.deepEqual(p.v,full.plots[i].v.slice(0,2000)));
 assert.equal(G.template('market structure mapping and trade supply and demand with 5 minute confirmation','pine','strategy'),null);
});
