import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const src=readFileSync(new URL('../assets/saturn-market.js',import.meta.url),'utf8');
function page(){
  let now=1800000000000;
  const timers=new Map(),calls=[],state={ready:true,market:'btc',frame:'1h'};
  const root=vm.createContext({Date:class extends Date{static now(){return now;}},AbortController,
    setTimeout(fn,ms){timers.set(fn,ms);return fn;},clearTimeout(fn){timers.delete(fn);},
    fetch:(url,options)=>new Promise(resolve=>calls.push({url,options,reply:data=>resolve(Response.json(data))}))});
  vm.runInContext(src,root);
  const api=root.AureumSaturnMap;
  const cx={market:()=>state.market,interval:()=>state.frame,replay:()=>state.replay};
  const env={chartState:()=>state,drawingChart:()=>cx};
  const ask=(q='show liquidation history')=>api.turn(q,env);
  const data=()=>({market:'btc',at:now,venues:[
    {venue:'Gate',unit:'USDT',partial:false,from:now-86400000,to:now,count:1,long:120,short:0,
      peaks:[{side:'long',value:120,price:60,at:now-5000}]},
    {venue:'Deribit',unit:'USD',partial:true,from:now-60000,to:now,count:1,long:0,short:123,
      peaks:[{side:'short',value:123,price:70,at:now-4500}]}]});
  function paint(){
    const labels=[];
    const c=new Proxy({fillText:text=>labels.push(text)},{get:(o,k)=>o[k]||(()=>{})});
    api.paint(c,{extra:{market:'btc',boxes:[],paths:[]}},()=>0,x=>x,{width:500,height:300},cx);
    return labels;
  }
  return {ask,state,calls,data,paint,timers,advance(ms){now+=ms;}};
}
test('history keeps venues, units and samples separate and removes stale marks',async()=>{
  const p=page(),answer=p.ask();
  assert.equal(answer,p.ask('compare liquidations across exchanges'));
  const [call]=p.calls;
  assert.equal(call.url,'/api/saturn-liquidations?market=btc');
  assert.equal(call.options.credentials,'omit');
  call.reply(p.data());
  assert.match(await answer,/Gate .24h.*120 USDT.*Deribit .recent trades only.*123 USD/s);
  assert.equal(p.calls.length,1);
  assert.equal(p.paint().length,2);
  p.state.replay=true;assert.equal(p.paint().length,0);
  p.state.replay=false;p.advance(300001);assert.equal(p.paint().length,0);
  for(const fn of p.timers.keys())fn();
  assert.equal(p.timers.size,0);
});
test('late responses cannot cross chart boundaries or restore cleared results',async()=>{
  for(const change of [p=>p.state.market='eth',p=>p.state.frame='5m',p=>p.ask('clear liquidation history')]){
    const p=page(),answer=p.ask();
    change(p);p.calls[0].reply(p.data());
    assert.match(await answer,/changed|cancelled/);
    assert.equal(p.timers.size,0);assert.deepEqual(p.paint(),[]);
  }
});
test('unsupported charts, bad data and stale snapshots cannot produce a report',async()=>{
  for(const mutate of [d=>d.market='eth',d=>d.at-=301000,d=>d.venues[0].unit='USD',d=>d.venues[0].peaks[0].value=800]){
    const p=page(),answer=p.ask(),data=p.data();
    mutate(data);p.calls[0].reply(data);assert.match(await answer,/unavailable/);
    assert.equal(p.timers.size,0);
    p.state.market='gold';assert.match(p.ask(),/BTC or ETH/);assert.equal(p.calls.length,1);
  }
});
