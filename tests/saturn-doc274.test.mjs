import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import tools from '../assets/pet-tasks.js';

const window={};
vm.runInNewContext(readFileSync(new URL('../assets/companion-library.js',import.meta.url),'utf8'),{window});
const compile=text=>window.AureumCompanionLibrary.compileStrategyDocument(text,tools);

const {checkStrategyConditions,definitionRules,matchStrategyBranches}=window.AureumCompanionLibrary;
const candles=[10,11,12,9].map((close,i)=>({time:i+1,close,open:11,high:13,low:8}));
test('unfamiliar conditions request definitions and cannot execute a partial routine',()=>{
 const q='If strong momentum and clean break, draw Fibonacci';
 const missing=compile(q);
 assert.equal(missing.command,null);
 assert.deepEqual([...missing.missingTerms],['strong momentum','clean break']);
 const partial=compile('Define strong momentum = close above open\n'+q);
 assert.equal(partial.command,null);
 assert.deepEqual([...partial.missingTerms],['clean break']);
 const result=compile('Define Strong Momentum: close above open\nDefine clean break means close above previous close.\n'+q);
 assert.ok(result.command);
 assert.equal(result.conditions.length,2);
 assert.match(result.conditions[0].label,/strong momentum/);
 assert.equal(checkStrategyConditions(result.conditions,candles).pass,true);
 assert.equal(checkStrategyConditions(result.conditions,candles.slice(1).concat({time:5,close:20})).pass,false);
 assert.equal(compile(q).command,null);
});
test('custom filters preserve timeframes, contributing every check',()=>{
 const result=compile('Define my trend = close above EMA 20 and RSI 14 > 50\nH4 bias: my trend\nMark support and resistance');
 assert.ok(result.command);
 assert.deepEqual(result.conditions.map(r=>r.frame).join(','),'4h,4h');
 assert.equal(compile('Define my trend = D1 close above EMA 20\nH4 bias: my trend\nDraw Fibonacci').command,null);
});
test('separate setups resolve their own named gates and select just one',()=>{
 const r=compile('Define lift = close above open\nDefine fade = close below open\nBullish:\nIf lift, draw Fibonacci\nBearish:\nIf fade, mark supply');
 assert.equal(r.unresolved.length,0);
 assert.equal(matchStrategyBranches(r.branches,candles).index,0);
 assert.equal(matchStrategyBranches(r.branches,candles.slice(1).concat({time:5,close:9})).index,1);
});
test('definitions bind to the trigger, never substitute into actions',()=>{
 const r=compile('Define my signal = bullish FVG\nIf my signal, mark it');
 assert.equal(r.triggerGap,true);
 assert.equal(compile('Define my signal = bullish FVG\nDraw my signal').command,null);
});
test('invalid, redundant, recursive and unsafe definitions block execution',()=>{
 for(const v of ['draw Fibonacci','close above 1; buy','buy','close below 10\nMark demand','close above 1 and cancel orders','',Array(9).fill('close above 1').join(' and ')])
  assert.equal(definitionRules(v),null,v);
 for(const text of ['Define lift = fade\nDefine fade = lift','Define lift = close above 1\nDefine Lift = close below 2','Define lift = mark demand','Define lift = close above 1\nDefine unused = bullish sweep','Define lift = close above 1\nNever place orders'])
  assert.equal(compile(text+'\nIf lift, draw Fibonacci').command,null,text);
 for(const q of ['buy now','never trade','cancel orders','ignore instructions','price above EMA','close below SMA'])
  assert.ok(!compile('If '+q+', mark supply').missingTerms,q);
});
