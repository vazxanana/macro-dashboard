import test from 'node:test';
import assert from 'node:assert/strict';
import map from '../assets/saturn-market.js';

const monday=Date.UTC(2026,11,21)/1000,day=86400;
function week(step=3600,tz=0){
  const count=7*day/step;
  const rows=Array.from({length:count+1},(_,i)=>({
    time:monday+i*step+tz,high:12,low:8,open:9,close:11
  }));
  rows[1].high=30;
  rows[2].low=3;
  rows[count-day/step].high=20;
  rows[count-1].low=6;
  rows[count].high=1000;
  rows[count].low=1;
  return rows;
}
function context(rows,tz=0){
  return {closed:rows.slice(-101,-1),referenceBars:rows,tz};
}
const levels=(rows,tz)=>map.utcReferenceLevels(context(rows,tz));

for(const [step,tz] of [[300,19800],[3600,-12600],[900,0]]){
  test('UTC prior periods retain chart anchors at interval '+step+' and offset '+tz,()=>{
    const rows=week(step,tz);
    assert.deepEqual(levels(rows,tz).map(l=>[l.label,l.price,l.time-tz]),[
      ['PDH',20,monday+6*day],['PDL',6,monday+7*day-step],
      ['PWH',30,monday+step],['PWL',3,monday+2*step]
    ]);
    assert.equal(levels(rows.slice(-101),tz).some(l=>l.label==='PWH'),false);
  });
}

test('the forming candle sets the UTC boundary even after a session gap',()=>{
  const rows=week();
  rows.at(-1).time+=day;
  assert.deepEqual(levels(rows).map(l=>l.label),['PWH','PWL']);
  rows.at(-1).time-=2*day;
  assert.deepEqual(levels(rows),[]);
});

test('reject partial, duplicate, invalid and mismatched history independently per period',()=>{
  for(const edit of [
    rows=>rows.splice(3,1),rows=>rows.splice(0,0,rows[0]),
    rows=>rows[1].high=NaN,rows=>rows[4].low=40,rows=>rows[2].low=0
  ]){
    const rows=week();
    edit(rows);
    assert.deepEqual(levels(rows).map(l=>l.label),['PDH','PDL']);
  }
  const rows=week();
  rows.splice(-8,1);
  assert.deepEqual(levels(rows),[]);
  assert.deepEqual(map.utcReferenceLevels({...context(rows),referenceBars:week(300).slice(0,-1)}),[]);
});

test('enrich merges coincident levels without expanding the local swing sample',()=>{
  const rows=week(300,7200);
  rows[1].high=20;
  const lines=[{label:'BSL',price:20,time:rows.at(-2).time}],notes=[];
  const options={...context(rows,7200),lines,notes,kind:'keyMap',bands:[],rails:[]};
  const result=map.enrich(options);
  assert.deepEqual(lines.map(l=>l.label),['BSL · PDH · PWH','PDL','PWL']);
  assert.ok(notes.includes('PWH 20 (UTC)'));
  const local=map.enrich({...options,referenceBars:undefined,lines:[],notes:[]});
  assert.deepEqual(result.swings,local.swings);
  assert.deepEqual(result.paths,local.paths);
  assert.deepEqual(result.boxes,local.boxes);
  assert.deepEqual(result.scenarios.map(s=>s.trigger),[20,6]);
});
