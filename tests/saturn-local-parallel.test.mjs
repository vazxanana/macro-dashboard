import {test} from 'node:test';
import assert from 'node:assert/strict';
import {setImmediate as tick} from 'node:timers/promises';
import S from '../assets/saturn-strategy.js';

const now=Date.UTC(2026,1,11,15);
const secs={'1m':60,'5m':300,'15m':900,'1h':3600,'4h':14400};
const bars=f=>[{time:now/1000-secs[f],open:10,low:10,high:11,close:11}];
const base=S.study('1h.\nBuy when the candle closes bullish.');
const rule=(id,frame)=>({...base.rules[0],id,frame});
const clock=(id,frame)=>({...rule(id,frame),conditions:[{kind:'weekday',days:[3]}]});
const check=(rules,env)=>S.check({...base,rules},{now:()=>now,...env},{market:'btc'});

test('concurrent reads have a three-frame bound, deduplicate and preserve rule order',async()=>{
 const rules=[rule(1,'1h'),rule(2,'1m'),rule(3,'5m'),rule(4,'15m'),rule(5,'4h'),rule(6,'1h'),clock(7,'1h')];
 const started=[],release=new Map();
 let active=0,peak=0,times=0;
 const result=check(rules,{now(){times++;return now;},async strategyCandles(market,f){
   started.push(f);active++;peak=Math.max(active,peak);
   await new Promise(resolve=>release.set(f,resolve));active--;
   return bars(f);
 }});
 await tick();
 assert.deepEqual(started,['1h','1m','5m']);
 release.get('1m')();await tick();
 assert.deepEqual(started,['1h','1m','5m','15m']);
 release.get('15m')();await tick();
 assert.deepEqual(started,['1h','1m','5m','15m','4h']);
 for(const f of ['4h','5m','1h'])release.get(f)();
 const output=await result;
 assert.equal(times,1);
 assert.equal(peak,3);
 assert.deepEqual(output.rows.map(r=>r.id),rules.map(r=>r.id));
 assert.deepEqual(output.rows.map(r=>r.status),rules.map(()=>'met'));
 assert.equal(output.rows[6].at,null);
 assert.equal(output.rows[0].at,output.rows[5].at);
 assert.equal(started.length,5);
});
test('clock conditions consume no candle requests',async()=>{
 let n=0;
 const output=await check([clock(1,'1m'),clock(2,'1h')],{candles(){n++;}});
 assert.equal(n,0);
 assert.deepEqual(output.rows.map(r=>r.status),['met','met']);
});
test('failed frame is shared without blocking the remaining frames',async()=>{
 const calls=[];
 const output=await check(['1h','5m','15m','1h','1m'].map((f,i)=>rule(i,f)),{async candles(m,f){
   calls.push(f);
   if(f==='1h')throw Error('private');
   return bars(f);
 }});
 assert.deepEqual(calls,['1h','5m','15m','1m']);
 assert.deepEqual(output.rows.map(r=>r.status),['unknown','met','met','unknown','met']);
 assert.match(output.rows[0].parts[0].why,/request failed/);
 assert.doesNotMatch(JSON.stringify(output),/private/);
});
