import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const I=createRequire(import.meta.url)('../assets/saturn-indicators.js');

async function fixture(request='EMA 20 and SMA 50'){
 let now=10000;
 const actions=[];
 const env={now:()=>now,deskCan:()=>true,desk:async x=>{actions.push(x);return 'study';}};
 const ask=q=>I.turn(q,env).run();
 assert.ok((await ask('make an indicator of '+request)).ok);
 return {env,actions,ask,tick:ms=>now+=ms};
}

test('follow a plot through its inputs, other line and limitations without touching the chart',async()=>{
 const {ask,actions}=await fixture();
 const second=await ask('what data does the second plot use?');
 assert.match(second.text,/Plot 2.*SMA 50.*in blue/);
 assert.match(second.text,/Allow 50 complete candles/);
 assert.match((await ask('and the other one?')).text,/Plot 1.*EMA 20.*in orange/);
 const limits=await ask('does that plot repaint?');
 assert.match(limits.text,/open candle/);
 assert.match(limits.text,/Smoothed values/);
 assert.match((await ask('what data does it use?')).text,/Allow 50 complete candles/);
 assert.deepEqual(actions,[]);
});

test('multiple periods require clarification by preview number',async()=>{
 const {ask,actions}=await fixture('EMA 20 and EMA 50');
 assert.match((await ask('explain the EMA')).text,/Which plot/);
 assert.match((await ask('plot two')).text,/Plot 2.*EMA 50/);
 assert.match((await ask('explain EMA 20')).text,/Plot 1.*EMA 20/);
 assert.deepEqual(actions,[]);
});

test('colour lookup includes implicit colours and deliberate overrides',async()=>{
 const {ask,actions}=await fixture();
 assert.match((await ask('explain the blue line')).text,/Plot 2/);
 assert.ok((await ask('make plot 2 orange')).ok);
 assert.match((await ask('explain the orange line')).text,/Which plot/);
 assert.match((await ask('the first one')).text,/Plot 1/);
 assert.deepEqual(actions,[]);
});

test('an expired or edited reference cannot answer for the prior plot',async()=>{
 const {ask,tick}=await fixture();
 await ask('explain EMA 20');
 tick(120000);
 assert.equal((await ask('does that plot repaint?')).ok,false);
 await ask('explain plot 2');
 assert.ok((await ask('change plot 2 to 89')).ok);
 assert.equal((await ask('does that plot repaint?')).ok,false);
});

test('releasing the preview prevents a queued explanation from setting focus',async()=>{
 const {env,actions}=await fixture();
 const queued=I.turn('explain plot 2',env);
 I.release(env);
 assert.equal((await queued.run()).ok,false);
 assert.deepEqual(actions,[]);
});
