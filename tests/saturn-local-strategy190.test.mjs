import test from 'node:test';
import assert from 'node:assert/strict';
import S from '../assets/saturn-strategy.js';

const start='show source evidence for conflict one';
async function fixture(text='Gold, 1h.\n- Long when RSI is above 70\n- Long when RSI is below 30'){
 let t=3000,writes=0,data={};
 const env={now:()=>t,load:()=>structuredClone(data),save:d=>{writes++;data=structuredClone(d);},
  candles:()=>assert.fail('source comparisons never need a chart')};
 const api=async q=>q.action==='companionList'?{files:[{id:'doc',name:'strategy.md',indexed:true}]}:{id:'doc',text};
 const prepare=q=>S.turn(q,env,api),ask=q=>prepare(q)?.run();
 await ask('read my strategy');
 return {ask,prepare,writes:()=>writes,advance:ms=>t+=ms,revise:()=>text+='\nEdited later.'};
}

test('trace the conflicting condition numbers to private source cards without choosing a winner',async()=>{
 const f=await fixture(),before=f.writes();
 const result=await f.ask(start);
 assert.match(result.text,/Rule 1, check 1.*RSI 14 above 70.*Rule 2, check 1.*RSI 14 below 30.*No RSI value/s);
 assert.equal(result.view.rows.length,2);
 assert.deepEqual(result.view.actions,[]);
 const left=await f.ask('quote the left passage');
 assert.equal(left.view.rows.length,1);
 assert.match(left.view.rows[0].head,/Rule 1.*text line 2/);
 assert.match(left.view.rows[0].quote,/above 70/);
 const right=await f.ask('show the second source');
 assert.match(right.view.rows[0].head,/Rule 2.*text line 3/);
 assert.equal((await f.ask('show both sources')).view.rows.length,2);
 assert.match((await f.ask('show open conflicts')).text,/Still open/);
 assert.equal(f.writes(),before);
});

test('scope, assumptions and missing input are distinguished from an actual chart test',async()=>{
 const f=await fixture();await f.ask(start);
 assert.match((await f.ask('show conflict assumptions')).text,/assumes RSI length 14/);
 assert.match((await f.ask('compare their scopes')).text,/1h.*1h.*same candle/s);
 assert.match((await f.ask('show conflict gaps')).text,/Missing details do not establish/);
 assert.match((await f.ask('what do these rules agree on?')).text,/Identical check labels • none/);
 assert.match((await f.ask('can more data resolve this?')).text,/cannot establish.*No chart was read/s);
 assert.match((await f.ask('what should I ask the author?')).text,/lines 2 and 3.*alternatives.*cannot choose/s);
});

test('strict RSI equality, intermediate and out-of-range examples are read-only',async()=>{
 const f=await fixture(),before=f.writes();await f.ask(start);
 assert.match((await f.ask('does equality count?')).text,/at 30.*fails.*fails.*at 70.*fails.*fails/s);
 assert.match((await f.ask('what if RSI was 72.5?')).text,/Hypothetical RSI 14 at 72.5.*check 1 passes.*check 1 fails/s);
 assert.match((await f.ask('what if RSI were 20')).text,/check 1 fails.*check 1 passes/s);
 assert.equal((await f.ask('what if RSI were 101')).ok,false);
 assert.match((await f.ask('what did I actually choose?')).text,/Actual review • unanswered/);
 assert.equal(f.writes(),before);
});

test('an explanation retains the simulation, its pin and the original deadline',async()=>{
 const f=await fixture();await f.ask('compare choices for conflict one');
 await f.ask('simulate keeping rule 1');await f.ask('pin this conflict preview');
 await f.ask('simulate keeping rule 2');
 assert.match((await f.ask('what did I actually choose?')).text,/Actual review • unanswered.*Current preview • rule 2 retained/s);
 await f.ask('which conditions conflict?');
 assert.match((await f.ask('compare both previews')).text,/pinned rule 1 → current rule 2/);
 f.advance(119000);await f.ask('show both sources');f.advance(1000);
 assert.match((await f.ask('show conflict gaps')).text,/expired/);
});

test('explicit lengths are not attributed to defaults and missing timeframes are flagged',async()=>{
 const f=await fixture('Gold.\n- Long when RSI 10 is above 70\n- Long when RSI 10 is below 30');
 await f.ask(start);
 assert.doesNotMatch((await f.ask('which values were assumed?')).text,/assumes RSI length/);
 assert.match((await f.ask('show conflict gaps')).text,/timeframe missing/);
});

test('superseded or modified sources never return earlier quotations',async()=>{
 const f=await fixture();await f.ask(start);
 const pending=f.prepare('show both sources');
 await f.ask('why do they disagree?');
 assert.equal((await pending.run()).ok,false);
 f.revise();
 const result=await f.ask('show both sources');
 assert.equal(result.ok,false);
 assert.match(result.text,/document changed/);
 assert.equal(result.view,null);
});
