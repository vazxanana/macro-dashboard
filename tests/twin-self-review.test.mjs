import test from 'node:test';
import assert from 'node:assert/strict';
import {decisionCheck,forecastStats,auditWindows,usableLog,routeStudy,stopStudy,pullbackEntry,journalPattern,peerCheck} from '../assets/aureum-twin.mjs';
import api from '../api/twin-pressure.js';

const t=1800000000;
const bar=(time,close=100)=>({time,open:100,close,high:close+1,low:close-1});
const a={at:t,h:15,band:.2,unit:1,hi:102,lo:98,counts:[3,1,0],baseline:[.3,.4,.3],
  matches:[
    [{hi:3,lo:-3,close:1}],
    [{hi:0,lo:-3,close:-1},{hi:3,lo:-1,close:1}],
    [{hi:1,lo:-1,close:-.6},{hi:3,lo:0,close:1}],
    [{hi:0,lo:0,close:0}]
  ].map(path=>({path,last:path.at(-1).close}))};
test('count first touches separately from ambiguous minutes and detect stop then recovery',()=>{
  assert.deepEqual(routeStudy(a,{levels:[]},100).counts,[1,1,1,1]);
  assert.deepEqual(stopStudy(a,100,0,1,98,102),{clearStops:1,recovery:1,ambiguous:1});
  assert.equal(routeStudy(a,{levels:[]},104),null);
  const pull=pullbackEntry(a,100,0,1,98,102,0);
  assert.equal(pull.n,1);
  assert.ok(Math.abs(pull.mean-.325)<1e-8);
});
test('freeze forecasts on five-minute boundaries and score exactly once, even after reopening',()=>{
  const log=[];
  const record=(at,mid)=>auditWindows(log,'xau',{...a,at},mid,at,[],{reason:'Example'});
  record(t,100);record(t,500);record(t+60,900);record(t+300,120);
  assert.equal(log.length,2);
  assert.equal(log[0].mid,100);
  const restored=usableLog(JSON.parse(JSON.stringify(log)));
  const rows=Array.from({length:20},(_,i)=>bar(t+i*60,102));
  auditWindows(restored,'xag',null,0,t+900,rows);
  assert.equal(restored[0].status,'pending');
  auditWindows(restored,'xau',null,0,t+900,rows);
  assert.equal(restored[0].score,.125);
  assert.equal(restored[0].actual,0);
  assert.equal(restored[1].status,'pending');
  rows[10].time+=10;
  auditWindows(restored,'xau',null,0,t+1200,rows);
  assert.equal(restored[0].score,.125);
  assert.equal(restored[1].status,'gap');
  assert.equal(forecastStats(restored,'xau',15).gaps,1);
  assert.equal(usableLog([{...restored[0],p:[-1,2,0]}]).length,0);
});
test('an underperforming record blocks a positive read only after 20 non-overlapping periods',()=>{
  const history=Array.from({length:58},(_,i)=>({market:'xau',at:t+i*300,until:t+i*300+900,
    status:'scored',score:.7,base:.6,actual:1,p:[.7,.2,.1],h:15}));
  assert.equal(forecastStats(history.slice(1),'xau',15).weak,false);
  const f=forecastStats(history,'xau',15);
  assert.ok(f.weak&&f.independent===20&&f.bins[2].hits===0);
  const x={calendar:true,tested:24,better:true,direction:1,weak:f.weak};
  assert.equal(decisionCheck(x)[0],'Wait');
  assert.equal(decisionCheck({...x,risk:0})[0],'Pause');
  assert.equal(decisionCheck({...x,weak:false,peerConflict:true})[0],'Mixed evidence');
  assert.equal(decisionCheck({...x,weak:false,flowConflict:true})[0],'Mixed evidence');
  const rows=[.2,.1,.4].map(mean=>({n:18,mean,withoutBest:.1}));
  assert.equal(decisionCheck({...x,side:1,rows,weak:false})[0],'Wait for a pullback');
});
test('personal comparison ignores unrelated markets and future trades, peers require aligned rows',()=>{
  const trade={at:t,end:t,side:1,key:'xau',setup:'London',r:-1};
  const p=journalPattern([trade,{...trade,key:'xag'},{...trade,end:t+30}],'xau',1,t,0);
  assert.equal(p.n,1);
  const rows=Array.from({length:61},(_,i)=>bar(t+60*i,100+i+i%2));
  assert.ok(peerCheck(rows,rows).rho>.99);
  assert.equal(peerCheck(rows,rows.slice(1)),null);
});
test('venue pressure rejects gaps and missing book data never implies balance',()=>{
  const data=Array.from({length:61},(_,i)=>[(t+(i-60)*60)*1000,0,0,0,100,10,(t+(i-60)*60)*1000+59999,0,0,8]);
  const book={bids:Array(10).fill([99,3]),asks:Array(10).fill([101,1]),T:t*1000};
  const m=api.venueMetrics(data,book,t,t*1000,{time:t-60,imbalance:.2});
  assert.equal(m.imbalance,.5);assert.equal(m.shift,.3);
  assert.equal(m.path.at(-1),90);
  assert.equal(api.venueMetrics(data,book,t,t*1000+12000).imbalance,null);
  assert.equal(api.venueMetrics(data.slice(2),book,t,t*1000),null);
});
