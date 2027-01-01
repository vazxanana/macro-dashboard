import test from 'node:test';
import assert from 'node:assert/strict';
import S from '../assets/saturn-strategy.js';

async function fixture(rules,heading='Gold, 1h.'){
 let text=heading+'\n'+rules.map(x=>'- '+x).join('\n'),now=15000,saved={},writes=0;
 const env={now:()=>now,load:()=>structuredClone(saved),save:v=>{writes++;saved=structuredClone(v);},
  candles:()=>assert.fail('no candle reads during a source comparison')};
 const api=async q=>q.action==='companionList'?{files:[{id:'a',name:'playbook.md',indexed:true}]}:{id:'a',text};
 const ask=async q=>{const result=S.turn(q,env,api);assert.ok(result,q);return result.run();};
 await ask('read my strategy');
 const before=writes,comparison=await ask('compare rules one and two');
 assert.ok(comparison.ok);
 return {ask,env,comparison,advance:n=>now+=n,modify:()=>text+='\nRevised.',writes:()=>writes-before};
}
test('one-way coverage keeps references to checks, source lines and private quotes',async()=>{
 const p=await fixture(['Buy when RSI 14 is above 65 and the close is above the 20 EMA.','Buy when RSI is above 50.']);
 assert.ok(S.hasFollowup('which rule is stricter?',p.env));
 const r=await p.ask('which rule is stricter?');
 assert.match(r.text,/Rule 1 covers every supported check in rule 2.*tighter threshold/s);
 assert.doesNotMatch(r.text,/Buy when/);
 assert.match(r.view.rows[0].quote,/Buy when/);
 assert.deepEqual(r.view.actions,[]);
 assert.match((await p.ask('show uncovered checks')).text,/Rule 1, check 2/);
 assert.match((await p.ask('what did you assume for these rules?')).text,/inherited from document context.*assumed RSI length 14/s);
 assert.match((await p.ask('reverse the rule comparison')).text,/Rule 2 · text line 3.*Rule 1 · text line 2/s);
 assert.match((await p.ask('what does the first rule add?')).text,/Rule 2, check 1/);
 assert.equal(p.writes(),0);
});
test('a cross includes its final ordering and costs one extra closed bar',async()=>{
 const p=await fixture(['Buy when the close crosses above the 20 EMA.','Buy when the close is above the 20 EMA.']);
 assert.match((await p.ask('show rule coverage')).text,/cross also requires this final ordering/);
 assert.match((await p.ask('compare their candle requirements')).text,/21 closed candles minimum.*20 closed candles minimum.*Shared 1h history • at least 21/s);
 assert.equal(p.writes(),0);
});
test('an inclusive lower endpoint cannot prove a strict lower threshold',async()=>{
 const p=await fixture(['Buy when RSI 14 is between 40 and 60.','Buy when RSI 14 is above 40.','Buy when RSI 14 is above 39.']);
 assert.match((await p.ask('which rule is stricter?')).text,/Neither direction/);
 await p.ask('compare rules 1 and 3');
 assert.match((await p.ask('does either rule imply the other?')).text,/full range clears the strict threshold/);
});
test('contradiction and trade direction are different reasons to withhold coverage',async()=>{
 const p=await fixture(['Buy when the candle closes bullish.','Buy when the candle closes bearish.','Sell when the candle closes bearish.']);
 assert.match((await p.ask('which rule is stricter?')).text,/checks conflict.*above and below its open/s);
 await p.ask('compare rules 2 and 3');
 assert.match((await p.ask('are these rules equivalent?')).text,/Different directions/);
});
test('an unset timeframe keeps the existing question and does not establish equivalence',async()=>{
 const p=await fixture(['Buy when RSI is above 60.','Buy when RSI is above 50.'],'Gold.');
 assert.match((await p.ask('which one is stricter?')).text,/unresolved.*Still open/s);
 assert.match((await p.ask('compare their rule scopes')).text,/interval unresolved/);
 assert.equal(p.writes(),0);
});
test('identical labels on separate intervals require separate history',async()=>{
 const p=await fixture(['Buy when RSI 14 is above 50 on 1h.','Buy when RSI 14 is above 50 on 4h.'],'Gold.');
 assert.match(p.comparison.text,/different or unresolved intervals/);
 assert.match((await p.ask('which rule is stricter?')).text,/Different timeframes/);
 assert.match((await p.ask('compare their history needs')).text,/Shared 1h history • at least 42.*Shared 4h history • at least 42/s);
});
test('comparison scope expires, never accepts appended commands and rechecks the file',async()=>{
 const rules=['Buy when RSI 14 is above 60.','Buy when RSI 14 is above 50.'];
 const p=await fixture(rules);
 assert.equal(S.hasFollowup('show rule coverage and approve',p.env),false);
 p.advance(299999);await p.ask('show rule coverage');p.advance(1);
 assert.equal((await p.ask('quote both rules')).ok,false);
 const changed=await fixture(rules);changed.modify();
 assert.match((await changed.ask('show rule coverage')).text,/document changed/i);
 const retired=await fixture(rules);S.release(retired.env);
 assert.equal(S.hasFollowup('show rule coverage',retired.env),false);
});
