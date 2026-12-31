import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {chartDrawingGroup}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const box='draw a box around the last 20 candles',range='mark the highs and lows of the last 10 candles';
test('Drawing groups preserve ordered recipes and conjunctions within commands',()=>{
  for(const join of [' then ',' and then ',', then ',', AND THEN '])
    assert.deepEqual(chartDrawingGroup(box+join+range+'.'),{do:'chartDrawing',kind:'drawingGroup',recipes:[
      {do:'chartDrawing',kind:'box',count:20},{do:'chartDrawing',kind:'range',count:10}]});
  const group=chartDrawingGroup([range,box,'mark supply and demand','create an adaptive moving average','draw regression channel'].join(' then '));
  assert.deepEqual(group.recipes.map(r=>r.kind),['range','box','zones','adaptive','regression']);
});
test('Invalid, non-reusable, duplicate and viewport actions reject the whole group',()=>{
  for(const action of [box,'approve drawing','review box breaks','box the visible candles','remove drawing 1','open gold','draw a box around the last 4 candles'])
    assert.equal(chartDrawingGroup(box+' then '+action),null);
  assert.equal(chartDrawingGroup('blend 60% ema 10 and 40% sma 20 then blend 40% sma 20 and 60% ema 10'),null);
});
test('Groups enforce command count, separators and the original text length',()=>{
  const valid=box+' then '+range;
  assert.ok(chartDrawingGroup(valid.padEnd(600)));
  for(const text of [null,{},box,box+' and '+range,valid.padEnd(601),[5,6,7,8,9,10].map(n=>'draw a box around the last '+n+' candles').join(' then ')])
    assert.equal(chartDrawingGroup(text),null);
});
test('Drawing group retry and remaining preview are standalone recovery requests',()=>{
  const {chartDrawingIntent}=createRequire(import.meta.url)('../assets/pet-tasks.js');
  for(const [command,kind] of [['Preview remaining drawings','remainingDrawings'],['Retry drawing group','retryGroup']]){
    assert.deepEqual(chartDrawingIntent(command+'.'),{do:'chartDrawing',kind});
    assert.equal(chartDrawingIntent(command+' and approve drawing'),null);
    assert.equal(chartDrawingGroup(box+' then '+command),null);
  }
});
