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
 assert.match((await H.plan('Does Astraea support DXY?',{})).reply,/DXY requires independently supplied comparison candles/);
 assert.equal(K.localHelp('delete all strategies'),null);
});
test('reference records distinguish local subset from upstream language and security limits',()=>{
 const by=id=>K.docs.find(d=>d.id===id).body;
 assert.match(by('pine-htf'),/not the standalone Pine parser/);
 assert.match(by('pine-orders'),/implements market, limit, stop and stop-limit orders, pyramiding, partial exits, trailing exits/);
 assert.match(by('pine-orders'),/not verified native parity/);
 assert.match(by('pine-core'),/Bounded array\/map\/matrix operations and user-defined types are implemented/);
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

test('deep references guide actual Pine questions without spending any credits',async()=>{
 for(const [question,id,expected] of [
  ['Does Astraea support exported constants?','pine-libraries',/never fetches library code automatically/i],
  ['Explain Pine v6 migration','pine-migration',/not proof of full Astraea parity/i],
  ['Can Astraea use request.security?','pine-htf',/barmerge\.gaps_on\/off/],
 ]){
  const r=await H.plan(question,{});
  assert.equal(r.source,'knowledge-local');
  assert.deepEqual(r.actions,[]);
  assert.equal(r.knowledge[0].id,id);
  assert.match(r.reply,expected);
 }
 assert.equal(K.retrieve('import library exported constant alias version pinned dependencies',{language:'pine'})[0].id,'pine-libraries');
 assert.equal(K.retrieve('Pine v5 to v6 migration boolean lazy dynamic requests',{language:'pine'})[0].id,'pine-migration');
});


test('the exact market-structure starter is a causal, two-sided Pine strategy',()=>{
 const G=require('../api/_astraea-generation'),P=require('../assets/ms-script');
 const prompt='Market structure mapping and trade supply and demand.';
 const d=G.template(prompt,'pine','strategy');
 assert.equal(d.source,'local-template');
 assert.equal(d.requiresReview,true);
 assert.match(d.explanation,/latest confirmed opposite pivot candle/);
 assert.equal(G.template(prompt+' add an M15 filter','pine','strategy'),null);
 assert.equal(G.template(prompt,'pine','indicator'),null);
 assert.equal(G.template(prompt,'python','strategy'),null);
 const points=[[100,103,99,102],[102,105,101,103],[102,104,97,101],[101,104,99,103],[103,107,102,106],[106,107,103,105],[105,108,102,105],[105,120,104,119],[119,122,118,121],[121,121,117,118],[118,120,109,110],[110,112,106,108],[109,111,105,107],[107,120,105,110],[110,113,106,108],[108,109,75,79],[79,107,78,101],[101,102,60,62]];
 const B=points.map(([open,high,low,close],i)=>({open,high,low,close,time:1700000040+60*i}));
 const code=d.code.replace('input.int(3,','input.int(1,');
 const result=P.run('pine',code,B);
 assert.deepEqual(result.strategy.trades.map(t=>[t.id,t.i,t.j,t.entry,t.stop,t.target,t.exit]),[
  ['Demand',5,8,105,97,121,121],
  ['Supply',16,17,101,120,63,63]
 ]);
 assert.equal(result.plots[0].v[1],null);
 assert.equal(result.plots[0].v[2],105);
 for(let n=5;n<B.length;n++)P.run('pine',code,B.slice(0,n)).plots.forEach((p,i)=>{
  assert.deepEqual(p.v,result.plots[i].v.slice(0,n));
 });
 const invalidated=B.map((c,i)=>i===5?{...c,low:95,close:96}:c);
 assert.ok(P.run('pine',code,invalidated).strategy.trades.every(t=>t.id!=='Demand'));
});
