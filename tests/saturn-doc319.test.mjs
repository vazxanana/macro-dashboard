import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import tools from '../assets/pet-tasks.js';
import core from '../assets/cp-core.js';
const window={};
vm.runInNewContext(readFileSync(new URL('../assets/companion-library.js',import.meta.url),'utf8'),{window});
const {checkComparedSetups:check,compareDocumentSetups:compare}=window.AureumCompanionLibrary;
const market='gbpusd';
const sides=(a='above 10',b='below 10')=>{
 const text='Timeframe: M15\nBullish setup\nIf close '+a+' then add EMA 20\nBearish setup\nIf close '+b+' then add WMA 10';
 return compare({text},[],tools).sides.map(({branch})=>({branch,plan:{frame:'15m'}}));
};
const bars=(closed,live)=>Array.from({length:10},(_,i)=>({time:1700000000+i*900,close:i===9?live:closed}));
test('only the completed candle determines a result, with no tie-breaking',async()=>{
 const cases=[[11,1,'one'],[9,20,'one'],[10,100,'neither']];
 for(const [closed,live,expected] of cases){
  const result=await check(sides(),market,'15m',bars(closed,live),core);
  assert.equal(result.outcome,expected);
  assert.equal(result.results[0].status,closed>10?'match':'miss');
  assert.equal(result.results[1].status,closed<10?'match':'miss');
  assert.match(result.results[0].reason,new RegExp(closed+' vs 10'));
 }
 assert.equal((await check(sides('above 5','below 15'),market,'15m',bars(10,20),core)).outcome,'both');
});
test('a missing market, unfinished candle or unavailable interval cannot declare a winner',async()=>{
 const plans=sides();
 plans[1].plan.market='xau';
 const result=await check(plans,market,'15m',bars(11,1),core);
 assert.equal(result.outcome,'unknown');
 assert.equal(result.results[1].status,'unknown');
 const incomplete=bars(11,1);incomplete.at(-2).complete=false;
 assert.equal((await check(sides(),market,'15m',incomplete,core)).outcome,'unknown');
 assert.equal((await check(sides(),market,'1h',bars(11,1),core,async()=>null)).outcome,'unknown');
});
test('two setups use one aligned secondary feed and ignore bars beyond the chart boundary',async()=>{
 const data=bars(11,1),chart=data.slice(0,-1);
 data.at(-2).close=2;
 let loads=0;
 const result=await check(sides(),market,'1h',chart,core,async tf=>{loads++;assert.equal(tf,'15m');return data;});
 assert.equal(loads,1);
 assert.equal(result.results[0].status,'match');
 assert.equal(result.results[0].time,chart.at(-1).time);
 const controller=new AbortController();controller.abort();
 assert.equal(await check(sides(),market,'15m',data,core,null,controller.signal),null);
});
