import {test} from 'node:test';
import assert from 'node:assert/strict';
import {historyPage} from './helpers/setupHistory55.mjs';

async function selected(){
  const p=historyPage();
  p.say=async(q,re)=>{
    const answer=await p.ask(q);
    assert.match(answer?.text||'',re,q+' → '+answer?.text);
    return answer;
  };
  await p.say('review setup streak over last twenty bars',/Last 20 completed/);
  await p.say('select candles 1 to 5',/Selected candles 1, 2, 3, 4, 5/);
  return p;
}

// Fixture timestamps map to hourly indices and prices to 100 - price.
function paint(p){
  const ops=[];
  const context={measureText:s=>({width:s.length*6})};
  for(const name of ['save','restore','beginPath','closePath','clip','lineTo','moveTo','arc','rect','fillRect','fillText','fill','stroke','setLineDash'])
    context[name]=(...args)=>ops.push([name,...args]);
  p.layers.at(-1).paneViews()[0].renderer().draw({useMediaCoordinateSpace:f=>f({context,mediaSize:{width:500,height:300}})});
  return ops;
}

test('edited sample box excludes the removed high and renders separate runs',async()=>{
  const p=await selected();
  const preview=await p.say('draw a box around them',/Upper edge 15 at #3/);
  assert.doesNotMatch(preview.text,/\.\. Candle/);
  await p.say('remove candle 3 from the box',/Upper edge 11.*Skipped 1 unselected candle/);
  assert.equal(p.layers.length,0);
  await p.say('approve drawing',/Added a temporary overlay/);
  assert.equal(p.layers.length,1);
  const boxes=paint(p).filter(([op,,top,,height])=>op==='rect'&&top===89&&height===2);
  assert.equal(boxes.length,2);
  assert.ok(boxes[0][1]+boxes[0][3]<182&&boxes[1][1]>182);
  await p.say('review the last box',/First 15 of 15.*Full range 9 to 11/);
  await p.say('show breaks',/0 new closing breaks/);
  await p.say('mark the last event',/no events to mark/);
  assert.equal(p.layers.length,1);
});

test('trend line projects from selected highs, marker approval and undo are separate',async()=>{
  const p=await selected();
  await p.say('connect their highs',/High line flat at 11/);
  assert.equal(p.layers.length,0);
  await p.say('approve drawing',/Added a temporary overlay/);
  const ops=paint(p);
  for(const x of [180,184])assert.ok(ops.some(([op,a,b])=>op==='arc'&&a===x&&b===89));
  await p.say('review trendline',/First 15 of 15.*extended high line/);
  await p.say('show touches',/projection — 14/);
  await p.say('explain event one',/Line touch at 11.*2023-11-22 16:13:20/);
  await p.say('mark selected event',/Preview.*Event 1/);
  assert.equal(p.layers.length,1);
  await p.say('approve drawing',/Added a temporary overlay/);
  assert.equal(p.layers.length,2);
  assert.ok(paint(p).some(([op,a,b])=>op==='arc'&&a===186&&b===89));
  await p.say('undo Saturn drawing',/Removed my last overlay/);
  assert.equal(p.layers.length,1);
  await p.say('undo Saturn drawing',/Removed my last overlay/);
  assert.equal(p.layers.length,0);
});

test('reversed Fibonacci uses extrema but starts review after final selected bar',async()=>{
  const p=await selected();
  await p.say('draw fibonacci on them',/61\.8% · 12\.708/);
  await p.say('reverse it',/Reversed Fibonacci[\s\S]*61\.8% · 11\.292/);
  assert.equal(p.layers.length,0);
  await p.say('approve drawing',/Reversed Fibonacci/);
  assert.ok(paint(p).some(([op,x,y])=>op==='moveTo'&&x===180&&Math.abs(y-88.708)<1e-8));
  await p.say('review fibonacci at 61.8%',/First 15 of 15[\s\S]*61\.8% at 11\.292/);
  await p.say('show touches',/1 touching bar in 1 visit\./);
  await p.say('explain event one',/61\.8% touch at 11\.292/);
});

test('unavailable Fibonacci percentage preserves the previous review and event selection',async()=>{
  const p=await selected();
  await p.say('draw fibonacci on them',/Preview/);
  await p.say('approve drawing',/Added/);
  await p.say('review fibonacci at 61.8%',/61\.8% at 12\.708/);
  await p.say('explain event one',/61\.8% touch at 12\.708/);
  const invalid=await p.say('what about 45 percent',/Available levels/);
  assert.equal(invalid.ok,false);
  await p.say('mark selected event',/Preview.*61\.8% touch at 12\.708/);
  await p.say('approve drawing',/Added/);
  assert.ok(paint(p).some(([op,x,y])=>op==='arc'&&x===194&&Math.abs(y-87.292)<1e-8));
});

test('cancelled preview cannot be approved',async()=>{
  const p=await selected();
  await p.say('connect their highs',/Preview/);
  await p.say('cancel preview',/Cancelled/);
  await p.say('approve drawing',/expired|changed/i);
  assert.equal(p.layers.length,0);
});

test('forming updates stay out of reviews and completed changes block marker approval',async()=>{
  const p=await selected();
  await p.say('draw a box around them',/Preview/);
  p.bars.at(-1).high=50;
  await p.say('approve drawing',/Added/);
  await p.say('review box',/First 15 of 15/);
  await p.say('mark the last event',/Preview/);
  p.bars.at(-2).high=20;
  await p.say('approve drawing',/changed/i);
  assert.equal(p.layers.length,1);
});
