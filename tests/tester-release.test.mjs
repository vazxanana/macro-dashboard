import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {spawnSync} from 'node:child_process';
const require=createRequire(import.meta.url), S=require('../assets/cp-strategy.js');
const bars=Array.from({length:500},(_,i)=>{const c=100+Math.sin(i/7)*4;return {time:i*60,open:c-.1,close:c,high:c+.2,low:c-.2}});
const py=(code,input)=>{
 const r=spawnSync(process.env.PYTHON||'python3',['-I','-c',code+'\nimport json,sys\nprint(json.dumps(signals(json.load(sys.stdin))))'],{input:JSON.stringify(input),encoding:'utf8',timeout:10000});
 assert.equal(r.status,0,r.stderr);return JSON.parse(r.stdout);
};
test('Python grid passes only the prefix and reuses signals for exit variants',async()=>{
 const spec={rule:'donch',p:{n:5},oos:30}, code=S.pythonSource(spec);
 const axes=[{key:'p.n',values:[5,12]},{key:'targetR',values:[1,2,3]}];
 let calls=0;
 const r=await S.optimisePython(bars,spec,axes,'mean',code,(src,B)=>{
   calls++;assert.equal(B.length,350);return py(src,B);
 });
 assert.equal(calls,2);assert.equal(r.rows.length,6);
 assert.deepEqual(r.rows,S.optimise(bars,spec,axes).rows);
 await assert.rejects(S.optimisePython(bars,spec,axes,'mean',code,()=>[],()=>false),/changed/);
 assert.throws(()=>S.pythonVariant(code,{n:'5\npass'}));
});
test('combined Python respects same-direction confirmation and expiry',()=>{
 const a={rule:'cross',p:{fast:3,slow:7}}, b={rule:'donch',p:{n:5}};
 const x=S.RULES.cross.sig(bars,a.p),y=S.RULES.donch.sig(bars,b.p);
 for(const mode of ['both','either','then']){
   const events=py(S.composePython(a,b,mode,8),bars);
   assert.equal(events.length,bars.length);
   if(mode==='both')assert.deepEqual(events,x.map((v,i)=>v===y[i]?v:0));
   if(mode==='either')assert.deepEqual(events,x.map((v,i)=>v && y[i] && v!==y[i]?0:v||y[i]));
   if(mode==='then'){assert.ok(events.some(Boolean));events.forEach((v,i)=>{if(v)assert.ok(v===y[i]&&x.slice(Math.max(0,i-8),i).includes(v));});}
 }
});
test('closed-balance challenge stops on first limit and skips synthetic exits',()=>{
 const cfg={daily:5,overall:10,target:10,days:2,zone:'UTC',trailing:false};
 const simulation=(list,c={})=>S.challenge({spec:{startBal:10000},trades:list.map((money,i)=>({t0:i*86400,t1:i*86400+1,money,why:i===2?'end':'stop'}))},{...cfg,...c});
 assert.equal(simulation([-500,3000]).status,'Daily loss limit reached');
 assert.equal(simulation([800,300]).status,'Target reached on closed trades');
 assert.equal(simulation([900,-1100],{daily:20,trailing:true}).status,'Overall loss limit reached');
 assert.equal(simulation([0,0,2000]).balance,10000);
});
test('cTrader sources include only signals and reject unsupported contexts',()=>{
 assert.throws(()=>S.pythonSource({rule:'psar',p:{k:.02}}),/not exported/);
 for(const rule of S.EXPORTS){
   const cs=S.cTraderSource({rule,p:S.defaults(rule)},'1m');
   assert.match(cs,/AccessRights.None/); assert.match(cs,/Bars.Count-1/);
   assert.doesNotMatch(cs,/ExecuteMarketOrder|PlaceLimitOrder|ModifyPosition/);
 }
 assert.throws(()=>S.cTraderSource({rule:'engulf',p:{},trendSec:3600},'15m'));
});
test('server status needs a configured adapter, explicit activation and positive limits',()=>{
 const {enabled}=require('../api/_tester-draft.js');
 const env={TESTER_AI:'on',TESTER_AI_DAILY_USD:1,TESTER_AI_MONTHLY_USD:5,TESTER_AI_MAX_CALLS_DAY:2,TESTER_GEMINI_API_KEY:'test',TESTER_GEMINI_MODEL:'test',TESTER_GEMINI_PAID_MODEL:'test',TESTER_GEMINI_USD_PER_MTOK_IN:'0.01',TESTER_GEMINI_USD_PER_MTOK_OUT:'0.01'};
 assert.ok(enabled(env));assert.ok(!enabled({...env,TESTER_AI_DAILY_USD:0}));assert.ok(!enabled({...env,ACADEMY_LLM_STOP:'on'}));
});
