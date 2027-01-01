import test from 'node:test';
import assert from 'node:assert/strict';
import M from '../assets/saturn-mtf.js';

function fixture(){
  const ref=1800000000;
  function source(f,step,low,high,lag=0,side='demand'){
    const time=ref-lag-2*step;
    return {f,closed:[{time},{time:time+step,close:110}],
      r:{relevant:{[side]:{low,high,time,confirmed:time+step}}}};
  }
  const d={market:'xau',price:110,ref,fmt:String,reads:[source('4h',14400,90,105,14400),
    source('1h',3600,98,108),source('15m',900,92,109)]};
  const pick=(q,side='demand')=>M.overlapMarkup(d,{side,position:0},M.overlapMarkupQuestion(q));
  return {d,source,pick};
}
test('retain the source boundaries and let the planner check each original timeframe',()=>{
  const {pick}=fixture();
  const r=pick('preview the source zones for this overlap');
  assert.deepEqual(r.items.map(i=>[i.kind,i.frame,i.zone.low,i.zone.high]),[
    ['mtf','4h',90,105],['mtf','1h',98,108],['mtf','15m',92,109]]);
  assert.match(r.notes[0],/shared prices 98 to 105/);
  assert.deepEqual(pick('mark the edge zones for the nearest overlap').items.map(i=>i.frame),['4h','1h']);
  assert.equal(pick('mark the lower edge source zone for this overlap').items[0].frame,'1h');
  assert.equal(pick('box the interior zones in that overlap').items[0].frame,'15m');
});
test('rank by interval, source width or verified confirmation and keep ties',()=>{
  const {pick,d}=fixture();
  assert.equal(pick('mark the highest timeframe zone for this overlap').items[0].frame,'4h');
  assert.equal(pick('preview the narrowest source zone in the first overlap').items[0].frame,'1h');
  assert.deepEqual(pick('list the last confirmed zones for this overlap').items.map(i=>i.frame),['1h','15m']);
  d.reads[0].closed[0].time--;
  assert.match(pick('mark first confirmed zone for this overlap').error,/confirming candles/);
});
test('a touch remains two real source zones with separate sides',()=>{
  const {d,source,pick}=fixture();
  d.reads=[d.reads[0],source('1h',3600,105,107,0,'supply')];
  const r=pick('mark the supply zone for this overlap','opposing');
  assert.match(r.notes[0],/touch only/);
  assert.equal(r.items.length,1);
  assert.equal(r.items[0].zone.side,'supply');
  assert.match(pick('mark m15 zone for this overlap','opposing').error,/No source/);
});
test('recognize only a bounded request and invalidate a changed group even when its chosen edge is identical',()=>{
  const {pick,d}=fixture();
  const q='mark upper edge zone for this overlap',old=pick(q);
  d.reads[2].r.relevant.demand.low++;
  assert.notEqual(pick(q).stamp,old.stamp);
  assert.equal(M.overlapMarkupQuestion(q+' and approve'),null);
  assert.equal(M.overlapMarkupQuestion('mark supply'),null);
  assert.equal(M.overlapMarkupQuestion('what would you draw for the zones in this overlap?').info,true);
});
