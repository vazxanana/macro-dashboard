'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),H=require('../api/_hyperion');
test('only Macro, Fred and owner can use their private companions',()=>{for(const u of ['guest','Macro','Fred'])assert.equal(H.authorize({u}),false);assert.equal(H.authorize(null),false);assert.equal(H.authorize({u:'fred'}),true);assert.equal(H.authorize({u:'macro'}),true);assert.equal(H.authorize({u:'owner'}),true);});
test('local commands do not require provider',async()=>{assert.deepEqual(await H.plan('Add a 200 EMA',{}),{actions:[{type:'chart',settings:{ma:true,period:200,maType:'ema'}}],source:'local'});assert.equal(H.parseLocal('run backtest')[0].type,'backtest');});
test('unsupported or unsafe actions rejected',()=>{for(const a of [{type:'exec',code:'x'},{type:'chart',settings:{period:501}},{type:'chart',settings:{levels:[Infinity]}},{type:'focus',enabled:true,user:'owner'},{type:'chart',settings:{url:'https://example.com'}}])assert.throws(()=>H.validateAction(a));assert.throws(()=>H.validatePlan(Array(13).fill({type:'backtest'})));});
test('valid multi-step plans normalize Fibonacci',()=>{assert.deepEqual(H.validatePlan([{type:'chart',settings:{fib:true,levels:[1,0,.618,1]}},{type:'focus',enabled:true}]),[{type:'chart',settings:{fib:true,levels:[0,.618,1]}},{type:'focus',enabled:true}]);});
test('unsupported request fails without configured providers',async()=>{await assert.rejects(H.plan('make a custom widget',{}),e=>e.status===503);});

test('risk calculator parameters are bounded and data-only',()=>{const a={type:'riskWidget',balance:100000,riskPct:.25,stopDistance:20,valuePerPoint:5};assert.deepEqual(H.validateAction(a),a);for(const bad of [{...a,riskPct:101},{...a,stopDistance:0},{...a,valuePerPoint:Infinity},{...a,code:'eval()'}])assert.throws(()=>H.validateAction(bad));});

test('casual greetings require no AI provider or workspace mutation',async()=>{const r=await H.plan('how are you?',{});assert.deepEqual(r.actions,[]);assert.equal(r.source,'local');assert.match(r.reply,/ready to help/);});

test('code drafts accept one JSON object with or without a wrapper',()=>{const {parseCodeReply}=require('../api/_tester-code');const raw=JSON.stringify({code:'def signals(bars):\n return [0]*len(bars)',explanation:'Example'});assert.equal(parseCodeReply(raw).ok,true);assert.equal(parseCodeReply('```json\n'+raw+'\n```').ok,true);assert.equal(parseCodeReply('Here is the draft:\n'+raw).ok,true);assert.equal(parseCodeReply('no JSON reply').ok,false);});

test('shared response parser accepts fenced strategy plans and rejects malformed braces safely',()=>{const {parseRaw}=require('../assets/cp-quant-schema');assert.deepEqual(parseRaw('```json\n{"actions":[]}\n```'),{ok:true,value:{actions:[]}});assert.equal(parseRaw('}{"x":1}').ok,false);assert.equal(parseRaw('{"x":1,"x":2}').ok,false);});

test('engulfing failure request uses the exact timeframe and risk-reward, not current generic setup',async()=>{const x=await H.plan('1 minute engulfing fail trade it and target 1:1',{});assert.equal(x.source,'local');assert.deepEqual(x.actions,[{type:'setup',rule:'engulffail',frame:'1m',targetR:1,expiry:5},{type:'backtest'}]);assert.match(x.reply,/opposite wick/);assert.throws(()=>H.validateAction({type:'setup',rule:'cross',frame:'1m',targetR:1,expiry:5}));});

test('fast local chained commands configure exact market, timeframe, risk and then test',async()=>{
 const r=await H.plan('switch market to gold; set timeframe to 5m; set risk to 0.25%; run backtest',{});assert.equal(r.source,'local');
 assert.deepEqual(r.actions,[{type:'configure',settings:{market:'xau'}},{type:'configure',settings:{frame:'5m'}},{type:'configure',settings:{riskPct:.25}},{type:'backtest'}]);
});
test('native rule settings accept valid params and reject unknown or conflicting choices',()=>{
 assert.deepEqual(H.validateAction({type:'configure',settings:{rule:'cross',p:{fast:9,slow:21},frame:'15m',targetR:3}}).settings.p,{fast:9,slow:21});
 for(const settings of [{rule:'cross',p:{fast:100,slow:20}},{rule:'cross',p:{evil:1}},{rule:'sequence',frame:'1h'},{riskPct:50},{market:'unknown'},{side:'invalid'}])assert.throws(()=>H.validateAction({type:'configure',settings}));
});
test('review-only generation and navigation use deterministic supported actions',async()=>{
 assert.equal((await H.plan('make a indicator that mark up break of structure on pine',{})).actions[0].type,'generateCode');
 assert.deepEqual((await H.plan('show 4 charts',{})).actions,[{type:'layout',count:4}]);
 assert.deepEqual((await H.plan('open pine editor',{})).actions,[{type:'openTool',tool:'pineLab'}]);
 assert.throws(()=>H.validateAction({type:'openTool',tool:'arbitrary'}));assert.throws(()=>H.validateAction({type:'chart',settings:{fibColor:'url(x)'}}));
 assert.equal(H.validateAction({type:'chart',settings:{fibColor:'#abcdef',fibWidth:3}}).settings.fibWidth,3);
});

test('global navigation uses fixed internal routes only',async()=>{
 assert.deepEqual((await H.plan('open Charts Pro',{})).actions,[{type:'page',route:'/pro'}]);
 assert.deepEqual((await H.plan('open Astraea',{})).actions,[{type:'page',route:'/tester'}]);
 assert.throws(()=>H.validateAction({type:'page',route:'https://evil.example'}));
 assert.throws(()=>H.validateAction({type:'page',route:'/api/tester'}));
});

test('research suite is a deterministic bounded local command',async()=>{const p=await H.plan('run full research',{});assert.deepEqual(p.actions,[{type:'researchSuite'}]);assert.equal(p.source,'local');assert.throws(()=>H.validateAction({type:'researchSuite',code:'arbitrary'}));});

test('Atassa ICT research commands are identity scoped, write actions cannot be dispatched by planner',async()=>{assert.deepEqual((await H.plan('ict status',{}, {},'',{u:'fred'})).actions,[{type:'ictTool',tool:'ict_status',args:{}}]);assert.deepEqual((await H.plan('open ICT desk',{}, {},'',{u:'fred'})).actions,[{type:'ictDesk'}]);assert.throws(()=>H.validateAction({type:'ictTool',tool:'ict_apply_change',args:{}}));assert.throws(()=>H.validateAction({type:'ictTool',tool:'ict_status',args:{},user:'owner'}));});
