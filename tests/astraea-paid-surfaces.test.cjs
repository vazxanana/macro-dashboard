'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const Draft=require('../api/_tester-draft');
const Hyperion=require('../api/_hyperion');
const Review=require('../api/_tester-run-review');
const Probe=require('../api/_tester-live-probe');
const Evidence=require('../assets/astraea-review-evidence');
const raw={n:200,trades:[{},{}],scriptFirst:true,unratedTrades:[{}],companionRun:{engine:'pine'},stats:{mean:.015,maxDD:-2.347},outSample:{n:1,mean:-2},inSample:{mean:2}};
const r=()=>({status(n){this.n=n;return this;},json(body){this.body=body;return this;}});
const free={TESTER_AI:'on',TESTER_AI_CREDIT_FENCE:'on',TESTER_AI_FUNDED_ROUTES:'requesty',testerrequesty:'fixture',TESTER_REQUESTY_MODEL:'google/gemma-4-31b-it',
 TESTER_REQUESTY_PAID_MODEL:'google/gemma-4-31b-it',TESTER_REQUESTY_USD_PER_MTOK_IN:'1',TESTER_REQUESTY_USD_PER_MTOK_OUT:'1',
 ACADEMY_LLM_MODEL:'other-provider',ACADEMY_LLM_PAID_MODEL:'other-provider',ACADEMY_LLM_URL:'https://fixture.invalid',ACADEMY_LLM_PAID_URL:'https://fixture.invalid',ACADEMY_LLM_KEY:'other-key',
 ACADEMY_LLM_USD_PER_MTOK_IN:'1',ACADEMY_LLM_USD_PER_MTOK_OUT:'1'};
const question='Summarise the macro research hypothesis in new language.';
test('explicitly attested published free routes never invoke draft, companion, review or probe transport',async()=>{
 let calls=0,reservations=0;
 const deps={draftStore:{},complete:async()=>{calls++;throw Error('must never contact a free provider');},creditFence:{reserve:async()=>{reservations++;return {state:'reserved'};}}};
 const draft=r();await Draft.draft('An EMA strategy please',free,draft,deps);
 assert.equal(draft.n,503);
 const review=r();await Review.review({action:'aiRunReview',evidence:Evidence.fromRun(raw)},free,review,deps);
 assert.equal(review.n,503);
 await assert.rejects(Hyperion.plan(question,free,deps),{status:503});
 assert.equal((await Hyperion.plan('Open Charts Pro',free,deps)).source,'local');
 assert.equal((await Probe.probe(free,deps)).passed,false);
 assert.equal(calls,0);assert.equal(reservations,0);
});
test('paid Requesty still serves drafts and reviews but cannot serve owner companion chat',async()=>{
 const paid={...free,TESTER_REQUESTY_MODEL:'vendor/metered-model',TESTER_REQUESTY_PAID_MODEL:'vendor/metered-model'};
 const calls=[];
 const drafts=[
  {draft:{rule:'cross',p:{fast:9,slow:21},side:'long',stopK:1.5,targetR:3,riskPct:.25,maxBars:50}},
  {review:{checks:['missing-risk','train-holdout-gap']}},
 ];
 const ctx={draftStore:{},creditFence:{reserve:async()=>({state:'reserved'})},complete:async(q,d)=>{
  calls.push(d.env);assert.equal(typeof d.reserve,'function');assert.equal((await d.reserve({usd:.001})).state,'reserved');
  const next=Object.values(drafts.shift())[0];return {text:JSON.stringify(next),stop:'end'};
 }};
 const draft=r();await Draft.draft('An EMA strategy please',paid,draft,ctx);assert.equal(draft.n,200);
 await assert.rejects(Hyperion.plan(question,paid,{...ctx,saturnStrictOrigin:true},undefined,{u:'owner'}),{status:503});
 assert.equal(calls.length,1,'paid transport was not called for companion chat');
 const review=r();await Review.review({action:'aiRunReview',evidence:Evidence.fromRun(raw)},paid,review,ctx);assert.equal(review.n,200);
 assert.equal(calls.length,2);
 assert.ok(calls.every(e=>e.ACADEMY_LLM_MODEL==='vendor/metered-model'&&e.ACADEMY_LLM_PAID_MODEL===e.ACADEMY_LLM_MODEL&&e.ACADEMY_LLM_PAID_URL===e.ACADEMY_LLM_URL));
});
