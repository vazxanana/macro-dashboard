import test from 'node:test';
import assert from 'node:assert/strict';
import {historyPage} from './helpers/setupHistory55.mjs';

async function review(){
 const p=historyPage();
 p.say=async(q,re)=>assert.match((await p.ask(q)).text,re,q);
 p.append=(values={},spacing=3600)=>{
   const b=p.bars.at(-1);
   Object.assign(b,{open:9,low:9,high:11,close:10},values);
   p.bars.push({time:b.time+spacing,open:10,low:9,high:11,close:10});
 };
 await p.ask('show a trade opportunity');
 p.append();
 await p.say('show near miss recoveries for demand within two candles since the scan',/1 incomplete/);
 await p.say('first incomplete near miss',/candle 1/);
 return p;
}
async function approved(){
 const p=await review();
 p.append();p.append({low:7});
 await p.ask('refresh the recovery review');
 await p.say('mark recoveries with a failed touch check',/Preview.*1 → 3.*2 → 3/s);
 await p.ask('approve drawing');
 assert.equal(p.layers.length,1);
 return p;
}
async function selected(){
 const p=await approved();
 await p.say('what if we waited one fewer candle?',/1 changed/);
 await p.say('first lost recovery',/demand miss 1/);
 return p;
}
async function scenario(cmd='box the scenario path'){
 const p=await selected();
 await p.say(cmd,/Preview/);
 await p.ask('approve drawing');
 assert.equal(p.layers.length,2);
 return p;
}
test('separate the price path from confirmation and retain the drawing after breakout review',async()=>{
 const p=await scenario();
 await p.say('which candles set the path range?',/full scenario path, candles 1 through 2 .*low 9, high 11.*Low at 1, 2.*High at 1, 2/s);
 p.append({high:14,close:13});
 p.append({low:8,close:8});
 await p.say('did price break out of that path?',/2 observed breakout runs.*1 close before approval and 2 after approval/s);
 await p.say('compare closes before and after approval',/before approval .*0 above, 0 below, 1 inside.*After approval .*1 above, 1 below.*First outside close 13/s);
 await p.say('return to the scenario drawing',/Back to drawing 2/);
 await p.say('why those candles?',/Approved candles 1, 2 .*scenario path/s);
 assert.equal(p.layers.length,2);
});
test('preserve an empty follow-up and exclude the live bar',async()=>{
 const p=await scenario('box the original window path');
 p.bars.at(-1).high=90;
 await p.say('what happened after that path?',/No later completed candle yet/);
 await p.say('what happened after that path within 201 bars?',/1 to 200/);
 p.append({high:20,close:11});
 await p.say('what happened after that path within two bars?',/No completed candle closed outside.*1 extensions.*1 of 2 requested/s);
 await p.say('what happened after approval?',/0 above, 0 below, 1 inside/);
});
test('freeze a shorter sample and extend it against the original extremes',async()=>{
 const p=await scenario();
 p.append({high:15,close:13});
 await p.say('show breakouts after the scenario path within one candle',/Only the first close/);
 await p.say('did it break after approval?',/After approval .*no completed candles.*Later closes available/s);
 await p.say('refresh the breakout scan',/1 new breakout run.*Original levels 9 to 11/s);
 await p.say('compare breakouts before and after approval',/After approval .*1 above/);
 p.bars.at(-2).high++;
 await p.say('did it break after approval?',/candles after this marker changed/);
});
test('reject altered source history and avoid extending the original lifetime',async()=>{
 const p=await scenario();
 await p.ask('what happened after that path?');
 p.bars.at(-4).high++;
 await p.say('return to the scenario drawing',/candles behind the scenario drawing changed/);
 const q=await scenario();
 q.setNow(110000);
 await q.ask('what happened after that path?');
 q.setNow(121001);
 await q.say('compare closes before and after approval',/expired/);
});
