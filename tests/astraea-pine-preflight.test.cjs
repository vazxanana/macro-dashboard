'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const gate=require('../assets/astraea-pine-preflight');
const runner=require('../assets/ms-script');
const htf=require('../assets/astraea-htf');
const preflight=(code,kind='strategy')=>gate.check({code,kind},runner,htf);
const strategy='//@version=6\nstrategy("Draft")\nif bar_index % 12 == 1\n    strategy.entry("buy", strategy.long, qty=1)\nif bar_index % 12 == 6\n    strategy.close("buy")';

test('same broker interpreter checks two candle regimes without calling markets',()=>{
 assert.deepEqual(preflight(strategy),{code:null,fills:200,recorded:0,finitePlots:0,fixtures:2});
 assert.deepEqual(preflight('//@version=6\nstrategy("No fill")'),{code:null,fills:0,recorded:0,finitePlots:0,fixtures:2});
 const withStops=preflight('//@version=6\nstrategy("Brackets")\nif bar_index % 12 == 1 and strategy.position_size == 0\n    strategy.entry("buy", strategy.long, qty=1)\n    strategy.exit("bracket","buy",stop=close-0.1,limit=close+0.1)');
 assert.ok(withStops.fills>0);
 assert.equal(withStops.recorded,withStops.fills);
});

test('normalization changes only whole reply wrappers; no semantic editing',()=>{
 const indicator='//@version=6\nindicator("a quote ‘does not change’")\nplot(ta.sma(close,9)) // trailing space  ';
 assert.equal(gate.normalize('comments\n'+indicator), 'comments\n'+indicator);
 assert.equal(gate.normalize('\uFEFF'+indicator), indicator);
 assert.equal(gate.normalize('```pine\n'+indicator+'\n```'),indicator);
 const accepted=preflight('\uFEFF```pine\n'+indicator+'\n```','indicator');
 assert.equal(accepted.code,indicator);assert.equal(accepted.finitePlots,2);
});

test('wrong kind, syntax and missing dependency do not pass; finite evidence is reported separately',()=>{
 assert.throws(()=>preflight(strategy,'indicator'),/does not match/);
 assert.throws(()=>preflight('indicator("broken")\nplot(not_defined)','indicator'),/not_defined/);
 assert.throws(()=>preflight('//@version=6\nindicator("DXY")\nplot(request.security("DXY","60",close))','indicator'),/needs extra symbol/);
 assert.throws(()=>preflight('//@version=6\nimport other/code/1 as lib\nindicator("Library")\nplot(close)','indicator'),/needs library/);
 assert.equal(preflight('//@version=6\nindicator("Volume")\nplot(volume)','indicator').finitePlots,2);
});

test('built worker packages the exact interpreter and adapter and uses one stamped URL',()=>{
 const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
 const root=path.resolve(__dirname,'..'), read=p=>fs.readFileSync(path.join(root,p),'utf8');
 const worker=read('out/assets/astraea-pine-preflight-worker.js');
 assert.ok(worker.includes(read('assets/ms-script.js')));
 assert.ok(worker.includes(read('assets/astraea-htf.js')));
 assert.doesNotMatch(worker,/\bimportScripts\s*\(/);
 const hash=crypto.createHash('sha256').update(worker).digest('hex').slice(0,10);
 assert.ok(read('out/tester.html').includes('data-worker-src="/assets/astraea-pine-preflight-worker.js?v='+hash+'"'));
});

test('built Astraea indicator preflight accepts matrix vector products through the editor worker entry point',()=>{
 const fs=require('node:fs'),vm=require('node:vm');
 const messages=[],context=vm.createContext({postMessage:m=>messages.push(m)});
 vm.runInContext(fs.readFileSync(require.resolve('../out/assets/astraea-pine-preflight-worker.js'),'utf8'),context);
 context.onmessage({data:{kind:'indicator',code:'//@version=6\nindicator("Vector preflight")\na=matrix.new<float>(1,2,2.0)\nr=a.mult(array.from(2.0,3.0))\nplot(r.get(0))'}});
 assert.deepEqual(JSON.parse(JSON.stringify(messages)),[{ok:true,result:{code:null,fills:0,recorded:0,finitePlots:2,fixtures:2}}]);
});
