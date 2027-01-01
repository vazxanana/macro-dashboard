import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const source=readFileSync(new URL('../assets/saturn-market.js',import.meta.url),'utf8');
const snapshot=(ts,s='BTCUSDT',u=10)=>({topic:'orderbook.50.'+s,ts,type:'snapshot',data:{s,u,a:[['102','2']],b:[['100','3']]}});
function page(){
  let time=1800000000000;
  const sockets=[],timers=new Map(),events={};
  const schedule=(fn,ms)=>{timers.set(fn,ms);return fn;};
  const clear=fn=>timers.delete(fn);
  class Socket {
    constructor(url){this.url=url;this.sent=[];this.readyState=0;sockets.push(this);}
    open(){this.readyState=1;this.onopen();}
    send(payload){this.sent.push(JSON.parse(payload));}
    close(){this.readyState=3;this.onclose?.();}
    emit(data){this.onmessage({data:JSON.stringify(data)});}
  }
  const root=vm.createContext({Date:{now:()=>time},WebSocket:Socket,setTimeout:schedule,setInterval:schedule,
    clearInterval:clear,clearTimeout:clear,addEventListener:(name,fn)=>{events[name]=fn;}});
  vm.runInContext(source,root);
  const api=root.AureumSaturnMap;
  const st={ready:true,market:'btc'},cx={market:()=>st.market,visible:()=>!st.hidden,replay:()=>st.replay};
  const env={chartState:()=>st,drawingChart:()=>cx};
  return {st,api,timers,events,sockets,now:()=>time,advance:ms=>{time+=ms;},ask:(q='show live liquidity')=>api.turn(q,env),
    fire:ms=>{for(const [fn,delay] of timers)if(delay===ms)fn();}};
}
test('first request waits for real depth, shares one socket and does not confuse acknowledgements or prints for depth',async()=>{
  const p=page();
  assert.equal(p.ask('show a trade opportunity'),null);
  const first=p.ask(),other=p.ask('show me the order book');
  assert.equal(first,other);
  assert.equal(p.sockets.length,1);
  const [s]=p.sockets;
  assert.equal(s.url,'wss://stream.bybit.com/v5/public/linear');
  s.open();
  assert.deepEqual(s.sent,[{op:'subscribe',args:['orderbook.50.BTCUSDT','allLiquidation.BTCUSDT']}]);
  s.emit({success:true});s.onmessage({data:'not-json'});
  s.emit({topic:'allLiquidation.BTCUSDT',ts:p.now(),data:[{T:p.now(),S:'Buy',s:'BTCUSDT',p:'99',v:'1'}]});
  s.emit(snapshot(p.now(),'ETHUSDT'));
  s.emit(snapshot(p.now()-11000));
  assert.equal(p.timers.size,2);
  s.emit(snapshot(p.now()));
  assert.match(await first,/BTCUSDT.*bid.*300 USDT at 100.*ask.*204 USDT at 102.*Long.*99 USDT/s);
  assert.equal(p.timers.size,1);
  assert.equal(p.ask(),await first);
  p.fire(15000);
  assert.deepEqual(s.sent.at(-1),{op:'ping'});
  p.events.pagehide({});
  assert.equal(p.timers.size,0);
});
test('a market switch or replay cancels pending data and isolates delayed callbacks',async()=>{
  const p=page(),btc=p.ask(),old=p.sockets[0];
  p.st.market='eth';
  const eth=p.ask(),next=p.sockets[1];
  assert.match(await btc,/chart changed/);
  old.onerror();old.emit(snapshot(p.now()));
  next.open();next.emit(snapshot(p.now(),'ETHUSDT'));
  assert.match(await eth,/Bybit ETHUSDT.*displayed bid/s);
  p.st.hidden=true;
  assert.match(p.ask(),/Select a live/);
  assert.equal(next.readyState,3);
  p.st.hidden=false;
  const replay=p.ask();
  p.st.replay=true;
  p.sockets.at(-1).emit(snapshot(p.now(),'ETHUSDT'));
  assert.match(await replay,/chart changed/);
  assert.equal(p.timers.size,0);
});
test('timeout, subscription failure, disconnect and manual stop settle all pending reads and allow retry',async()=>{
  const p=page();
  for(const [action,message] of [
    [()=>p.fire(3000),/3 seconds/],
    [s=>s.emit({success:false}),/subscription unavailable/],
    [s=>s.onerror(),/feed is unavailable/],
    [s=>s.close(),/feed is unavailable/],
    [()=>p.ask('stop live liquidity'),/tracking is off/],
    [()=>{p.advance(300000);p.fire(15000);},/session ended/]
  ]){
    const pending=p.ask(),s=p.sockets.at(-1);
    s.open();action(s);
    assert.match(await pending,message);
    assert.equal(s.readyState,3);
    assert.equal(p.timers.size,0);
  }
});
test('stale data waits for the next depth update and invalid books cannot be reused',async()=>{
  const p=page(),first=p.ask(),s=p.sockets[0];
  s.open();s.emit(snapshot(p.now()));await first;
  p.advance(10000);
  const second=p.ask();
  assert.equal(typeof second.then,'function');
  const delta=(u,a,b)=>s.emit({topic:'orderbook.50.BTCUSDT',ts:p.now(),type:'delta',data:{s:'BTCUSDT',u,a,b}});
  delta(9,[],[['99','6']]); // out of order
  assert.equal(p.timers.size,2);
  delta(11,[],[['100','0'],['99','6']]);
  assert.match(await second,/594 USDT at 99/);
  delta(12,[['98','8']],[]); // crossed
  const third=p.ask();
  delta(13,[['102',null]],[]);
  delta(14,[['102','3']],[]);
  assert.equal(p.timers.size,2);
  s.emit(snapshot(p.now()));
  assert.match(await third,/300 USDT at 100/);
  p.api.stop();
});
test('a day of observations is opt-in, separated by side, limited to received prints and expires with the chart',async()=>{
  const p=page();
  assert.match(p.ask('show liquidation totals'),/No full observation/);
  assert.equal(p.sockets.length,0);
  const pending=p.ask('track liquidations for 24 hours'),s=p.sockets[0];
  s.open();s.emit(snapshot(p.now()));
  assert.match(await pending,/Tracking up to 24 hours.*No historical backfill/s);
  const emit=(side,price)=>s.emit({topic:'allLiquidation.BTCUSDT',ts:p.now(),
    data:[{s:'BTCUSDT',S:side,T:p.now(),p:String(price),v:'2'}]});
  emit('Buy',100);
  p.advance(3600000);p.fire(15000);
  assert.equal(s.readyState,1);
  emit('Sell',120);
  assert.match(p.ask('show liquidation totals'),/1h 0m 0s.*long 200 USDT .*short 240 USDT/s);
  p.advance(23*3600000);p.fire(15000);
  assert.equal(s.readyState,3);
  assert.equal(p.timers.size,0);
  assert.match(p.ask('show 24h liquidations'),/Observation ended.*24h 0m 0s.*long 200 USDT/s);
  p.st.market='eth';
  assert.match(p.ask('show liquidation totals'),/No full observation/);
  p.ask('stop liquidation tracking');p.st.market='btc';
  assert.match(p.ask('show liquidation summary'),/No full observation/);
});
test('an explicit longer observation reuses the current socket and stops on replay',async()=>{
  const p=page(),pending=p.ask(),s=p.sockets[0];
  s.open();s.emit(snapshot(p.now()));await pending;
  assert.match(p.ask('monitor liquidations for 24h'),/Tracking up to 24 hours/);
  assert.equal(p.sockets.length,1);
  p.st.replay=true;p.fire(15000);
  assert.equal(s.readyState,3);
  assert.equal(p.timers.size,0);
});
