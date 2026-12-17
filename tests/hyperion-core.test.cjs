'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),H=require('../api/_hyperion');
test('only Macro and owner can use their private companions',()=>{for(const u of ['fred','guest','Macro'])assert.equal(H.authorize({u}),false);assert.equal(H.authorize(null),false);assert.equal(H.authorize({u:'macro'}),true);assert.equal(H.authorize({u:'owner'}),true);});
test('local commands do not require provider',async()=>{assert.deepEqual(await H.plan('Add a 200 EMA',{}),{actions:[{type:'chart',settings:{ma:true,period:200,maType:'ema'}}],source:'local'});assert.equal(H.parseLocal('run backtest')[0].type,'backtest');});
test('unsupported or unsafe actions rejected',()=>{for(const a of [{type:'exec',code:'x'},{type:'chart',settings:{period:501}},{type:'chart',settings:{levels:[Infinity]}},{type:'focus',enabled:true,user:'owner'},{type:'chart',settings:{url:'https://example.com'}}])assert.throws(()=>H.validateAction(a));assert.throws(()=>H.validatePlan(Array(13).fill({type:'backtest'})));});
test('valid multi-step plans normalize Fibonacci',()=>{assert.deepEqual(H.validatePlan([{type:'chart',settings:{fib:true,levels:[1,0,.618,1]}},{type:'focus',enabled:true}]),[{type:'chart',settings:{fib:true,levels:[0,.618,1]}},{type:'focus',enabled:true}]);});
test('unsupported request fails without configured providers',async()=>{await assert.rejects(H.plan('make a custom widget',{}),e=>e.status===503);});

test('risk calculator parameters are bounded and data-only',()=>{const a={type:'riskWidget',balance:100000,riskPct:.25,stopDistance:20,valuePerPoint:5};assert.deepEqual(H.validateAction(a),a);for(const bad of [{...a,riskPct:101},{...a,stopDistance:0},{...a,valuePerPoint:Infinity},{...a,code:'eval()'}])assert.throws(()=>H.validateAction(bad));});

test('casual greetings require no AI provider or workspace mutation',async()=>{const r=await H.plan('how are you?',{});assert.deepEqual(r.actions,[]);assert.equal(r.source,'local');assert.match(r.reply,/ready to help/);});

test('code drafts accept plain or fenced JSON without accepting arbitrary prose',()=>{const {parseCodeReply}=require('../api/_tester-code');const raw=JSON.stringify({code:'def signals(bars):\n return [0]*len(bars)',explanation:'Example'});assert.equal(parseCodeReply(raw).ok,true);assert.equal(parseCodeReply('```json\n'+raw+'\n```').ok,true);assert.equal(parseCodeReply('prose '+raw).ok,false);});

test('shared response parser accepts fenced strategy plans and rejects malformed braces safely',()=>{const {parseRaw}=require('../assets/cp-quant-schema');assert.deepEqual(parseRaw('```json\n{"actions":[]}\n```'),{ok:true,value:{actions:[]}});assert.equal(parseRaw('}{"x":1}').ok,false);assert.equal(parseRaw('{"x":1,"x":2}').ok,false);});

test('engulfing failure request uses the exact timeframe and risk-reward, not current generic setup',async()=>{const x=await H.plan('1 minute engulfing fail trade it and target 1:1',{});assert.equal(x.source,'local');assert.deepEqual(x.actions,[{type:'setup',rule:'engulffail',frame:'1m',targetR:1,expiry:5},{type:'backtest'}]);assert.match(x.reply,/opposite wick/);assert.throws(()=>H.validateAction({type:'setup',rule:'cross',frame:'1m',targetR:1,expiry:5}));});
