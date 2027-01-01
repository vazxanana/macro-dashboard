import test from 'node:test';
import assert from 'node:assert/strict';
import P from '../assets/saturn-planner.js';

const now=1800000000;
const bars=Array.from({length:1250},(_,i)=>{
  const close=100+Math.sin(i/7)*2+i/11;
  return {time:now-(1250-i)*3600,open:close+0.1,high:close+1,low:close-1,close};
});
const options={market:'xau',sec:3600,ref:now,fmt:String};
test('standalone weighted and Hull values agree with the corresponding crossover series',()=>{
  for(const type of ['hma','wma'])for(const n of [2,3,7,10,20,55,200,999,1000]){
    const item={kind:'ma',type,n},required=n+(type==='hma'?Math.round(Math.sqrt(n))-1:0);
    for(const count of [required,required+1,bars.length]){
      const b=bars.slice(-count);
      assert.equal(P.solve(item,b,options).levels[0].price,P.average(b,type,n).at(-1));
    }
    const short=P.solve(item,bars.slice(1-required),options);
    assert.equal(short.need,'history');
    assert.ok(short.blocked.includes('needs '+required+' closed candles'));
  }
});
test('zone pruning preserves boundary touches and uses only closing breaks',()=>{
  const rows=Array.from({length:40},(_,i)=>({time:now+i*3600,open:10,high:11,low:9,close:10}));
  Object.assign(rows[8],{low:8,close:9});
  Object.assign(rows[9],{high:17,close:16});
  Object.assign(rows[38],{low:7,close:8});
  const reflect=b=>({time:b.time,open:30-b.open,high:30-b.low,low:30-b.high,close:30-b.close});
  for(const side of ['demand','supply']){
    const sample=side==='demand'?rows.map(x=>({...x})):rows.map(reflect);
    const r=P.solve({kind:'zone',side},sample,options);
    assert.equal(r.proof[0].time,rows[8].time);
    const atr=P.trueRange(sample.slice(0,9)).at(-1);
    assert.equal(r.proof[0].threshold,side==='demand'?8+1.5*atr:22-1.5*atr);
    sample[38].close=side==='demand'?7.5:22.5;
    assert.equal(P.zones(sample,side).some(x=>x.time===rows[8].time),false);
  }
});
test('selected level confirmations share the primary request queue with direct studies',async()=>{
  const requests=[],state={activeChart:1,market:'xau',frame:'1h',layout:1,ready:true};
  const env={now:()=>now*1000,chartState:()=>state,deskCan:()=>false,
    drawingChart:()=>({market:()=>state.market,interval:()=>state.frame,bars:()=>bars}),
    candles:(_,frame)=>new Promise(resolve=>requests.push({frame,resolve}))};
  const pending=P.propose(env,{frame:'4h',items:[
    {kind:'sr',side:'support',selected:{frames:['4h','1d','15m']}},
    {kind:'ma',type:'ema',frame:'1d',n:20}]});
  assert.deepEqual(requests.map(x=>x.frame),['4h','1d','15m']);
  P.drop(env);
  for(const r of requests)r.resolve(bars);
  assert.equal((await pending).ok,false);
});
