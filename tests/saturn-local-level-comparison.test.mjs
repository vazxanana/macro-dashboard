import test from 'node:test';
import assert from 'node:assert/strict';
import M from '../assets/saturn-mtf.js';

const row=(f,price,touches,extra={})=>({f,r:{levels:{support:{price,touches}},...extra}});
const data={fmt:x=>x.toFixed(2),price:100,reads:[row('1h',99,3),row('4h',98,6),row('15m',99,2)]};
test('closest and most touches answer different questions and ties remain visible',()=>{
 const nearest=M.levelReport(data,['support']);
 assert.match(nearest,/Nearest — H1 support at 99.00, 1.00 away/);
 assert.match(nearest,/Nearest — M15 support/);
 assert.doesNotMatch(nearest,/Nearest — H4/);
 assert.match(M.levelReport(data,['support'],'touches'),/Most touches — H4 support/);
});
test('delayed frames, wrong-side levels and insufficient history cannot win',()=>{
 const report=M.levelReport({...data,reads:[row('1h',99,3,{delayed:true}),row('4h',101,8),row('15m',99,6,{short:5})]},['support']);
 assert.match(report,/H1 excluded — delayed/);
 assert.match(report,/M15 excluded — insufficient/);
 assert.match(report,/No usable support/);
 assert.doesNotMatch(report,/Nearest —/);
 assert.match(M.levelReport({...data,reference:{delayed:true}},['support']),/can’t rank/);
});
function fixture(){
 const now=1800000000,st={ready:true,activeChart:1},seen=[];
 const bars=step=>Array.from({length:80},(_,i)=>({time:now-(80-i)*step,open:100,high:101,low:99,close:100}));
 const env={now:()=>now*1000,chartState:()=>st,engine:()=>({last:null}),
  drawingChart:()=>({market:()=> 'xau',interval:()=> '1h',bars:()=>bars(3600)}),
  candles:async(k,f)=>{seen.push(f);return bars(f==='4h'?14400:900);}};
 return {st,seen,env,ask:q=>M.turn(q,env).run()};
}
test('named scope and side survive follow-ups without authorizing a full chart drawing',async()=>{
 const {ask,seen}=fixture();
 await ask('analyse gold h1 m15');
 seen.length=0;
 assert.match((await ask('compare support on H4 and H1')).text,/H4 support/);
 assert.deepEqual(seen,['4h']);
 assert.match((await ask('and the other side?')).text,/H4 resistance/);
 assert.match((await ask('which one has the most touches?')).text,/H1 resistance/);
 assert.match((await ask('draw it')).text,/name the side/);
});
test('switching panel while queued prevents new reads and suppresses stale comparisons',async()=>{
 const {ask,seen,st,env}=fixture();
 await ask('analyse gold h1 h4');
 const job=M.turn('where is the nearest resistance?',env);
 st.activeChart=2;seen.length=0;
 assert.equal((await job.run()).ok,false);
 assert.deepEqual(seen,[]);
});
