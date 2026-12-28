import {test} from 'node:test';
import assert from 'node:assert/strict';
import {historyPage} from './helpers/setupHistory55.mjs';
async function review(trim=0){
 const p=historyPage();
 if(trim)p.bars.splice(0,trim);
 assert.match((await p.ask('show a trade opportunity')).text,/possible demand/i);
 return async(q,re)=>assert.match((await p.ask(q))?.text||'',re);
}
test('compare demand to a previous instance and return to the current setup',async()=>{
 const ask=await review();
 await ask('has this happened before?',/10 demand retests.*14 completed candles ago/);
 await ask('compare with current setup',/14 candles apart.*change \+1 price units/);
 await ask('older retest',/20 completed candles ago/);
 await ask('newer one',/14 completed candles ago/);
 await ask('newer retest',/No newer/);
 await ask('compare with current setup',/14 candles apart/);
 await ask('back to current setup',/Back to the current setup/);
 await ask('mark it',/approve drawing/);
});
test('selected supply candle keeps its context across details and side changes',async()=>{
 const ask=await review();
 await ask('show the previous supply retest',/5 completed candles ago/);
 await ask('why did it qualify?',/high 13 touched/);
 await ask('how wide is it?',/00:13:20 chart time.*Supply 12 to 15.*Width 3/);
 await ask('what checks passed?',/bearish body passed/);
 await ask('how long were the wicks?',/Upper wick 2, lower wick 1/);
 await ask('what about the other side',/Demand.*low 9 missed/);
 await ask('how wide is it?',/Demand 5 to 8/);
 await ask('older retest',/17 completed candles ago/);
 await ask('how wide is it?',/Supply 12 to 15/);
 await ask('back to current setup',/current setup/);
 await ask('how wide is it?',/Demand 5 to 8/);
});
test('latest pair and side specific pair',async()=>{
 const ask=await review();
 await ask('compare the last two retests',/supply.*demand.*5 candles apart/);
 await ask('compare the last two supply retests',/17 completed.*5 completed.*12 candles apart.*change -1/);
 await ask('show the latest retest',/latest completed/);
 await ask('compare with current setup',/already the current setup/);
 await ask('show the previous retest',/5 completed candles ago/);
});
test('short history and no earlier match',async()=>{
 const ask=await review(150);
 await ask('compare the last two retests',/Only one match.*1 of 100 requested/);
 await ask('older retest',/No older/);
 await ask('has this happened before',/need earlier completed/);
 await ask('count supply retests',/0 supply retests/);
});
test('spoken limits and invalid requests',async()=>{
 const ask=await review();
 await ask('how many supply retests in the last twenty bars',/2 supply retests.*20 completed/);
 await ask('count retests over the last 1 candle',/1 retest\. Checked 1 completed candle\./);
 for(const n of ['201','0','many'])await ask('count retests in the last '+n+' bars',/1 to 200/);
});
