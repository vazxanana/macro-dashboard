'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const MS=require('../assets/ms-script');
const rows=[[105,110,104,105],[98,103,96,101],[105,108,94,105],[105,108,94,105],...[0,1,2,3].map(()=>[105,108,94,105])];
const bars=rows.map(([open,high,low,close],i)=>({time:1704067200+i*60,open,high,low,close}));
function run(body,orders=''){
 const source='//@version=6\nstrategy("Price groups",pyramiding=1,'+ (orders||'overlay=true') +')\n'+body+'\nplot(strategy.position_size)';
 return MS.run('pine',source,bars,{baseSec:60,scriptFirst:true,pointValue:1,mintick:.01,executionModel:'tradingview-ohlc',preserveOpenPositions:true});
}
const entry=(name,extras='')=>'strategy.entry("'+name+'",strategy.long,qty=1'+extras+')';
const pair=(a,b)=>'if bar_index==0\n    '+a+'\n    '+b;
const lots=r=>r.strategy.terminal.openTrades.map(t=>[t.id,t.qty,t.entry,t.i]);
test('price orders placed together and triggered at the same event survive the cap together',()=>{
 assert.deepEqual(lots(run(pair(entry('A',',limit=100'),entry('B',',limit=100')))),[['A',1,98,1],['B',1,98,1]]);
 assert.deepEqual(lots(run(pair(entry('A',',stop=106'),entry('B',',stop=106')))),[['A',1,106,2],['B',1,106,2]]);
});
test('ordinary market orders and different price events still respect the cap',()=>{
 assert.deepEqual(lots(run(pair(entry('A'),entry('B')))),[['A',1,98,1]]);
 assert.deepEqual(lots(run(pair(entry('A',',limit=100'),entry('B',',limit=95')))),[['A',1,98,1]]);
});
test('a pre-filled position prevents price-based groups from creating new headroom',()=>{
 const body='if bar_index==0\n    '+entry('A')+'\nif bar_index==1\n    '+entry('B',',limit=100')+'\n    '+entry('C',',limit=100');
 assert.deepEqual(lots(run(body)),[['A',1,98,1]]);
});
test('simultaneous eligibility does not bypass OCA cancellation or position-size rules',()=>{
 const oca=',limit=100,oca_name="one",oca_type=strategy.oca.cancel';
 assert.deepEqual(lots(run(pair(entry('A',oca),entry('B',oca)))),[['A',1,98,1]]);
 const sized='strategy.risk.max_position_size(1)\n'+pair(entry('A',',limit=100'),entry('B',',limit=100'));
 assert.deepEqual(lots(run(sized)),[['A',1,98,1]]);
});
test('marketable price orders with process-on-close share a single close event',()=>{
 assert.deepEqual(lots(run(pair(entry('A',',limit=106'),entry('B',',limit=106')),'process_orders_on_close=true')),[['A',1,105,0],['B',1,105,0]]);
});
test('stop-limits that activate before the same limit event fill together',()=>{
 const same=',stop=106,limit=104';
 assert.deepEqual(lots(run(pair(entry('A',same),entry('B',same)))),[['A',1,104,2],['B',1,104,2]]);
});
test('orders submitted on different calculations do not share a cap exception',()=>{
 const body='if bar_index==0\n    '+entry('A',',limit=95')+'\nif bar_index==1\n    '+entry('B',',limit=95');
 assert.deepEqual(lots(run(body)),[['A',1,95,2]]);
});
