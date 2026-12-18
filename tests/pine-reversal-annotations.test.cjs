'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),P=require('../assets/ms-script');
const base=1700006400;
const bars=Array.from({length:8},(_,i)=>({time:base+3600*i,open:i===3?107:100+i,high:104+i,low:96+i,close:101+i,volume:1}));
const opts={pointValue:1,scriptFirst:true,executionModel:'tradingview-ohlc',baseSec:3600,mintick:1};
const run=(lines,B=bars)=>P.run('pine','//@version=6\nstrategy("Fill attribution")\n'+lines,B,opts);
const compact=t=>[t.i,t.j,t.entry,t.exit,t.qty,t.why,t.id,t.exitId,t.entryComment,t.exitComment];
const start='if bar_index == 0\n    strategy.entry("Buy",strategy.long,qty=4,comment="First fill")\nif bar_index == 2\n    ';
const go='strategy.entry("Sell",strategy.short,qty=2,comment="Opposite fill")';
const flatten='strategy.close_all(comment="Flatten")';
const immediate='strategy.close_all(comment="Flatten",immediately=true)';
const last='\nif bar_index == 5\n    strategy.close_all()';
test('immediate close before reversal fills at close; reversal before close waits for next open',()=>{
 const forward=run(start+immediate+'\n    '+go+last);
 assert.deepEqual(forward.strategy.trades.map(compact),[
  [1,2,101,103,4,'script','Buy','Close position order','First fill','Flatten'],
  [3,6,107,106,2,'script','Sell','Close position order','Opposite fill',null]]);
 const reverse=run(start+go+'\n    '+immediate+last);
 assert.deepEqual(reverse.strategy.trades.map(compact),[
  [1,3,101,107,4,'reverse','Buy','Sell','First fill','Opposite fill'],
  [3,6,107,106,2,'script','Sell','Close position order','Opposite fill',null]]);
});

test('an earlier ordinary close consumes only its requested part of a same-open reversal',()=>{
 const x=run(start+'strategy.close("Buy",comment="Reduce",qty_percent=25)\n    '+go+last);
 assert.deepEqual(x.strategy.trades.slice(0,2).map(compact),[
  [1,3,101,107,1,'script','Buy','Close entry(s) order Buy','First fill','Reduce'],
  [1,3,101,107,3,'reverse','Buy','Sell','First fill','Opposite fill']]);
 assert.deepEqual(run(start+flatten+'\n    '+go+last).strategy.trades.map(t=>t.why),['script','script']);
});

test('positional immediate follows alert_message and trade getters inspect real fills',()=>{
 const x=run(start+'strategy.close("Buy","Done",4,100,"message",true)\nplot(strategy.opentrades.entry_comment(0) == "First fill" ? 1 : 0)\nplot(strategy.closedtrades.entry_comment(0) == "First fill" and strategy.closedtrades.exit_comment(0) == "Done" and strategy.closedtrades.exit_id(0) == "Close entry(s) order Buy" ? 1 : 0)');
 assert.equal(x.strategy.trades[0].j,2);
 assert.equal(x.strategy.trades[0].exit,103);
 assert.equal(x.plots[0].v[1],1);
 assert.equal(x.plots[1].v[3],1);
});

test('a bracket attributes target, stop, and trailing legs to their own comments',()=>{
 const original='if bar_index == 0\n    strategy.entry("Buy",strategy.long)\n    strategy.exit("Bracket","Buy",stop=98,limit=110,comment="fallback",comment_loss="stop hit",comment_profit="target hit")';
 const target=bars.map((b,i)=>i===1?{...b,high:111,low:100}:b);
 assert.deepEqual(run(original,target).strategy.trades.map(t=>[t.exitId,t.exitComment]),[['Bracket','target hit']]);
 assert.deepEqual(run(original).strategy.trades.map(t=>[t.exitId,t.exitComment]),[['Bracket','stop hit']]);
 const trailing='if bar_index == 0\n    strategy.entry("Buy",strategy.long)\n    strategy.exit("Trail","Buy",trail_points=3,trail_offset=1,comment="fallback",comment_trailing="trail hit")';
 assert.deepEqual(run(trailing,target).strategy.trades.map(t=>[t.exitId,t.exitComment]),[['Trail','trail hit']]);
});
