import test from 'node:test';
import assert from 'node:assert/strict';
import M from '../assets/saturn-mtf.js';

function fixture(){
  const zone=(low,high)=>({low,high,time:1799900000,visits:2});
  const row=(f,demand,support,resistance)=>({f,r:{relevant:{demand,supply:zone(103,106)},
    levels:{support:{price:support,touches:3},resistance:{price:resistance,touches:2}}}});
  const d={price:100,fmt:String,reads:[
    row('4h',zone(91,96),94,104),row('1h',zone(95,99),96,103),
    row('15m',zone(81,83),90,107),{f:'1d',r:{short:12}},{f:'5m',r:{delayed:true}}
  ]};
  let prior;
  function ask(q){
    const req=M.zoneLevelQuestion(q,prior);
    assert.ok(req,q);
    const result=M.zoneLevelReview(d,req,prior);
    if(result.ok)prior=result.scope;
    return result;
  }
  return {d,ask};
}
test('retain ordered zone pair, intersection width, edges and per-zone percentages',()=>{
  const {ask}=fixture();
  assert.match(ask('compare h1 and h4 demand zones').text,/H1 and H4.*Intersection • 95 to 96 • width 1.*H1 • 25%.*H4 • 20%/s);
  assert.match(ask('which edges define the overlap?').text,/Lower edge from H1.*Upper edge from H4/);
  assert.match(ask('which levels sit in both zones?').text,/H1 support 96 • in both zones.*H4 support 94 • outside/s);
  assert.match(ask('which zone is closer?').text,/H1 is closer by 3/);
  assert.match(ask('compare their levels').text,/Distance between levels • 2.*counts can share/s);
});
test('reverse the level and zone sources without switching markets or sides',()=>{
  const {ask}=fixture();
  assert.match(ask('does h one support sit inside h four demand?').text,/H1 support 96 .*on the upper edge.*H4 demand/);
  assert.match(ask('reverse the comparison').text,/H4 support 94 .*1 below.*H1 demand/);
  assert.match(ask('what about the other side?').text,/H4 resistance 104 .*inside.*H1 supply/);
  assert.match(ask('show the intersection').text,/entire zone shared.*entire zone shared/s);
  assert.match(ask('who sets the edges?').text,/Lower edge from both.*Upper edge from both/);
});
test('correct one timeframe, reject ambiguous substitutions and undo the correction',()=>{
  const {ask}=fixture();
  ask('compare 4h demand with 1h demand');
  assert.match(ask('i meant m15 instead of h1').text,/H4 and M15.*Separate zones.*8/s);
  assert.equal(ask('replace h4 with m15').ok,false);
  assert.equal(ask('replace daily with h1').ok,false);
  assert.match(ask('review the zone pair').text,/H4 and M15/);
  assert.match(ask('undo pair correction').text,/H4 and H1.*Intersection/s);
  assert.equal(ask('undo pair correction').ok,false);
});
test('edge-only contact, containment and exact shared repeated levels are distinct',()=>{
  const {ask,d}=fixture(),low=d.reads[1].r.relevant.demand;
  low.low=96;
  d.reads[0].r.levels.support.price=96;
  assert.match(ask('compare h4 and h1 demand zones').text,/touch at 96 without shared width/);
  assert.match(ask('show shared levels').text,/in both zones.*in both zones.*same level/s);
  low.low=92;low.high=95;
  assert.match(ask('is one inside the other?').text,/H4 • 60%.*H1 • entire zone shared/s);
  d.price=94;
  assert.match(ask('is the close inside both?').text,/H4 inside, H1 inside.*equally close/);
});
test('missing timeframe, short history, delayed data and absent zone cannot be silently substituted',()=>{
  const {ask,d}=fixture();
  assert.equal(ask('compare weekly and h1 supply zones').ok,false);
  assert.equal(ask('compare h1 and h1 demand zones').ok,false);
  assert.equal(ask('compare h1 demand with h4 supply').ok,false);
  assert.match(ask('compare daily and m5 demand zones').text,/Daily • 12\/60.*M5 • delayed.*No other timeframe/s);
  delete d.reads[0].r.relevant.demand;
  assert.match(ask('check h1 support against h4 demand').text,/H4 • no remaining demand/);
  assert.match(ask('how far apart are the levels?').text,/Distance between levels • 2/);
  assert.match(ask('what is missing?').text,/H4 • no remaining demand/);
});
