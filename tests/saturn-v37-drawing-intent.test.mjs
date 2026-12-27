import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {chartDrawingIntent}=createRequire(import.meta.url)('../assets/pet-tasks.js');
test('Marking a previous setup requires a standalone command',()=>{
  for(const text of ['mark that setup','Draw that setup!'])
    assert.deepEqual(chartDrawingIntent(text),{do:'chartDrawing',kind:'markSetup'});
  for(const text of ['do not mark that setup','draw that setup and approve drawing','mark that setup then apply','draw that setup now'])
    assert.equal(chartDrawingIntent(text),null);
});
test('Range and box commands distinguish their candle counts',()=>{
  for(const [prefix,kind] of [['Mark the highs and lows of the last','range'],['draw a box around the last','box']])
    for(const count of [5,20,300])assert.deepEqual(chartDrawingIntent(prefix+' '+count+' candles.'),{do:'chartDrawing',kind,count});
});
test('Trend lines distinguish swing highs and lows and require at least ten candles',()=>{
  for(const [side,kind] of [['highs','highTrend'],['lows','lowTrend']]){
    const prefix='draw a trend line through the last two swing '+side+' over ';
    for(const count of [10,50,300])assert.deepEqual(chartDrawingIntent(prefix+count+' candles'),{do:'chartDrawing',kind,count});
    for(const count of [9,301])assert.equal(chartDrawingIntent(prefix+count+' candles'),null);
  }
});
test('Drawing approval is standalone and invalid counts are rejected',()=>{
  assert.deepEqual(chartDrawingIntent('APPROVE drawing!'),{do:'chartDrawing',kind:'approve'});
  for(const input of [null,{},'do not approve drawing','approve drawing then apply','mark the highs and lows of the last 20 candles and approve drawing',
    ...['0','4','05','301','5.5','-10'].map(n=>'draw a box around the last '+n+' candles')])
    assert.equal(chartDrawingIntent(input),null);
});
test('Supply and demand requests default to 50 candles and support either order',()=>{
  for(const [side,kind] of [['supply','supply'],['demand','demand'],['supply and demand','zones'],['demand and supply','zones']]){
    assert.deepEqual(chartDrawingIntent('mark '+side),{do:'chartDrawing',kind,count:50});
    assert.deepEqual(chartDrawingIntent('Mark '+side+' zones over the last 10 candles!'),{do:'chartDrawing',kind,count:10});
    assert.deepEqual(chartDrawingIntent('mark '+side+' over 300 candles'),{do:'chartDrawing',kind,count:300});
  }
});
test('Zone commands reject malformed windows, duplicate sides and extra actions',()=>{
  for(const text of ['mark demand and demand','mark supply and approve drawing','do not mark demand','mark supply zones now',
    ...['9','010','301','4.5','-20'].map(n=>'mark supply and demand zones over the last '+n+' candles')])
    assert.equal(chartDrawingIntent(text),null);
});
test('Blend crossing review and marking default to 20 candles and allow bounded windows',()=>{
  for(const [verb,kind] of [['Review','reviewCross'],['Mark','markCross']]){
    const prefix=verb+' blend crossings';
    assert.deepEqual(chartDrawingIntent(prefix),{do:'chartDrawing',kind,count:20});
    for(const count of [5,50,300])
      assert.deepEqual(chartDrawingIntent(prefix+' over the last '+count+' candles.'),{do:'chartDrawing',kind,count});
    for(const count of [0,4,301,'05','10.5'])
      assert.equal(chartDrawingIntent(prefix+' over the last '+count+' candles'),null);
  }
});
test('Blend crossing requests reject incomplete, negated and chained instructions',()=>{
  for(const text of ['review blend crossings over the last','do not mark blend crossings','review blend crossings then mark blend crossings',
    'mark blend crossings over the last 20 candles and approve drawing'])assert.equal(chartDrawingIntent(text),null);
});
test('Reviewing and refreshing zones require distinct standalone commands',()=>{
  assert.deepEqual(chartDrawingIntent('Review my zones?'),{do:'chartDrawing',kind:'reviewZones'});
  assert.deepEqual(chartDrawingIntent('REFRESH my zones.'),{do:'chartDrawing',kind:'refreshZones'});
  for(const text of ['do not refresh my zones','review my zones then refresh my zones','refresh my zones and approve drawing','review my zones now'])
    assert.equal(chartDrawingIntent(text),null);
});
test('Fibonacci zone comparisons and marking preserve an unspecified lookback or explicit window',()=>{
  for(const [command,kind] of [['Compare my zones with Fibonacci','zoneFibReview'],['Mark Fibonacci levels in my zones','zoneFibMark']]){
    assert.deepEqual(chartDrawingIntent(command),{do:'chartDrawing',kind,count:null});
    for(const count of [10,50,300])
      assert.deepEqual(chartDrawingIntent(command+' over the last '+count+' candles.'),{do:'chartDrawing',kind,count});
    for(const count of [0,9,301,'010','10.5'])
      assert.equal(chartDrawingIntent(command+' over the last '+count+' candles'),null);
    assert.equal(chartDrawingIntent(command+' and approve drawing'),null);
  }
});
test('Supply and demand maps add support and resistance only on request',()=>{
  for(const includeSR of [false,true]){
    const command='Map supply and demand with Fibonacci'+(includeSR?' and support and resistance':'');
    assert.deepEqual(chartDrawingIntent(command),{do:'chartDrawing',kind:'zoneMap',count:50,includeSR});
    for(const count of [10,100,300])
      assert.deepEqual(chartDrawingIntent(command+' over the last '+count+' candles!'),{do:'chartDrawing',kind:'zoneMap',count,includeSR});
    for(const count of [0,9,301,'010','10.5'])
      assert.equal(chartDrawingIntent(command+' over the last '+count+' candles'),null);
    assert.equal(chartDrawingIntent(command+' and approve drawing'),null);
  }
});
test('Shortest complete zone map defaults to 100 candles and bounds the requested search',()=>{
  const command='Find the shortest complete zone map';
  assert.deepEqual(chartDrawingIntent(command),{do:'chartDrawing',kind:'shortMap',count:100});
  for(const count of [10,50,300])
    assert.deepEqual(chartDrawingIntent(command+' within '+count+' candles?'),{do:'chartDrawing',kind:'shortMap',count});
  for(const count of [0,9,301,'010','10.5'])
    assert.equal(chartDrawingIntent(command+' within '+count+' candles'),null);
  assert.equal(chartDrawingIntent(command+' within 50 candles and approve drawing'),null);
});
test('Closest map preview accepts only a standalone request',()=>{
  assert.deepEqual(chartDrawingIntent('Preview the closest map.'),{do:'chartDrawing',kind:'closestMap'});
  for(const text of ['preview closest map','do not preview the closest map','preview the closest map and approve drawing'])
    assert.equal(chartDrawingIntent(text),null);
});
test('Panel zone comparisons and shared zone marking preserve panel and window',()=>{
  for(const [action,kind] of [['Compare zones','comparePanelZones'],['Mark shared zones','sharedZones']]){
    const prefix=action+' with panel ';
    assert.deepEqual(chartDrawingIntent(prefix+'2'),{do:'chartDrawing',kind,panel:2,count:50});
    for(const [panel,count] of [[1,10],[3,80],[4,300]])
      assert.deepEqual(chartDrawingIntent(prefix+panel+' over the last '+count+' candles.'),{do:'chartDrawing',kind,panel,count});
    for(const suffix of ['0','5','02','2 over the last 9 candles','2 over the last 301 candles','2 and approve drawing'])
      assert.equal(chartDrawingIntent(prefix+suffix),null);
  }
});
test('Zone consensus distinguishes review and marking with bounded lookbacks',()=>{
  for(const [command,kind] of [['Review zone consensus','reviewConsensus'],['Mark zone consensus','markConsensus']]){
    assert.deepEqual(chartDrawingIntent(command),{do:'chartDrawing',kind,count:50});
    for(const count of [10,75,300])
      assert.deepEqual(chartDrawingIntent(command+' over the last '+count+' candles.'),{do:'chartDrawing',kind,count});
    for(const count of [0,9,301,'010','10.5'])
      assert.equal(chartDrawingIntent(command+' over the last '+count+' candles'),null);
    assert.equal(chartDrawingIntent(command+' and approve drawing'),null);
  }
});
test('Zone retest review and marking require standalone requests',()=>{
  assert.deepEqual(chartDrawingIntent('Review zone retests?'),{do:'chartDrawing',kind:'reviewRetests'});
  assert.deepEqual(chartDrawingIntent('MARK zone retests.'),{do:'chartDrawing',kind:'markRetests'});
  for(const text of ['do not mark zone retests','review zone retests then mark zone retests','mark zone retests and approve drawing','review zone retests now'])
    assert.equal(chartDrawingIntent(text),null);
});
test('Drawing focus and chart view restoration require standalone requests',()=>{
  assert.deepEqual(chartDrawingIntent('Focus on my last drawing!'),{do:'chartDrawing',kind:'focusDrawing'});
  assert.deepEqual(chartDrawingIntent('RESTORE my chart view.'),{do:'chartDrawing',kind:'restoreView'});
  for(const text of ['do not restore my chart view','focus on my last drawing and restore my chart view','restore my chart view now','focus on my drawing'])
    assert.equal(chartDrawingIntent(text),null);
});
test('Marker inspection accepts one explicit direction',()=>{
  for(const direction of ['latest','previous','next'])
    assert.deepEqual(chartDrawingIntent('Inspect '+direction+' marker.'),{do:'chartDrawing',kind:'inspectMarker',direction});
  for(const text of ['inspect marker','inspect previous or next marker','do not inspect latest marker','inspect next marker and restore my chart view'])
    assert.equal(chartDrawingIntent(text),null);
});
test('Marker outcome inspection and comparison support windows of one to 100 candles',()=>{
  for(const [command,window,kind] of [['What happened after this marker',' over the next ','markerOutcome'],['Compare marker outcomes',' over ','compareOutcomes']]){
    assert.deepEqual(chartDrawingIntent(command+'?'),{do:'chartDrawing',kind,count:5});
    for(const count of [1,20,100])
      assert.deepEqual(chartDrawingIntent(command+window+count+(count===1?' candle':' candles')),{do:'chartDrawing',kind,count});
    for(const count of [0,101,'01','1.5','-1'])
      assert.equal(chartDrawingIntent(command+window+count+' candles'),null);
    assert.equal(chartDrawingIntent(command+' and approve drawing'),null);
  }
  assert.equal(chartDrawingIntent('what happened after this marker over 5 candles'),null);
  assert.equal(chartDrawingIntent('compare marker outcomes over the next 5 candles'),null);
});
test('Volatility bands accept bounded periods and half-step deviation multipliers',()=>{
  for(const multiplier of [0.5,1,1.5,2,2.5,3,3.5,4])
    assert.deepEqual(chartDrawingIntent('create 20 candle volatility bands at '+multiplier+' standard deviations'),{do:'chartDrawing',kind:'deviation',count:20,multiplier});
  for(const count of [5,300])
    assert.deepEqual(chartDrawingIntent('Create '+count+'-candle volatility bands at 2.5 standard deviations.'),{do:'chartDrawing',kind:'deviation',count,multiplier:2.5});
  for(const n of [0,0.25,1.2,2.75,4.5,-1])
    assert.equal(chartDrawingIntent('create 20 candle volatility bands at '+n+' standard deviations'),null);
  for(const count of [4,301,'05','5.5'])
    assert.equal(chartDrawingIntent('create '+count+' candle volatility bands at 2 standard deviations'),null);
});
test('Band break review defaults to 20 candles and rejects invalid or chained commands',()=>{
  assert.deepEqual(chartDrawingIntent('Review band breaks?'),{do:'chartDrawing',kind:'reviewBands',count:20});
  for(const count of [5,30,300])
    assert.deepEqual(chartDrawingIntent('review band breaks over the last '+count+' candles'),{do:'chartDrawing',kind:'reviewBands',count});
  for(const count of [4,301,'05','5.5'])
    assert.equal(chartDrawingIntent('review band breaks over the last '+count+' candles'),null);
  assert.equal(chartDrawingIntent('review band breaks and approve drawing'),null);
  assert.equal(chartDrawingIntent('create 20-candle volatility bands at 2 standard deviations then apply'),null);
});
test('Volatility band fitting keeps period, break target and observation window distinct',()=>{
  assert.deepEqual(chartDrawingIntent('fit 20 candle volatility bands to 2 breaks over 50 candles'),{do:'chartDrawing',kind:'fitBands',count:20,target:2,window:50});
  for(const [count,target,window] of [[5,0,300],[300,1,5],[5,300,300]])
    assert.deepEqual(chartDrawingIntent('Fit '+count+'-candle volatility bands to '+target+(target===1?' break':' breaks')+' over '+window+' candles.'),
      {do:'chartDrawing',kind:'fitBands',count,target,window});
});
test('Band fitting rejects invalid periods, impossible targets and chained requests',()=>{
  for(const [count,target,window] of [[4,1,5],[301,1,5],[5,1,4],[5,1,301],[20,6,5],[20,-1,50],[20,1.5,50],[20,'01',50]])
    assert.equal(chartDrawingIntent('fit '+count+' candle volatility bands to '+target+' breaks over '+window+' candles'),null);
  assert.equal(chartDrawingIntent('fit 20 candle volatility bands to 2 breaks over 50 candles and approve drawing'),null);
});
test('Trend line break review and marking require standalone requests',()=>{
  assert.deepEqual(chartDrawingIntent('Review trend line breaks?'),{do:'chartDrawing',kind:'reviewTrend'});
  assert.deepEqual(chartDrawingIntent('MARK trend line breaks.'),{do:'chartDrawing',kind:'markTrend'});
  for(const text of ['do not mark trend line breaks','review trend line breaks then mark trend line breaks','mark trend line breaks and approve drawing','review trend line breaks now'])
    assert.equal(chartDrawingIntent(text),null);
});
test('Box breaks and returns have distinct standalone commands',()=>{
  assert.deepEqual(chartDrawingIntent('Review box breaks?'),{do:'chartDrawing',kind:'reviewBox'});
  assert.deepEqual(chartDrawingIntent('MARK box breaks.'),{do:'chartDrawing',kind:'markBox'});
  assert.deepEqual(chartDrawingIntent('mark returns into the box'),{do:'chartDrawing',kind:'markReturns'});
  for(const text of ['do not mark box breaks','review box breaks then mark box breaks','mark returns into the box and approve drawing','mark returns into a box'])
    assert.equal(chartDrawingIntent(text),null);
});
test('Tightest range lookup and drawing require a shorter period than the search window',()=>{
  for(const [verb,kind] of [['Find','findRange'],['Draw','tightBox']]){
    const prefix=verb+' the tightest ';
    assert.deepEqual(chartDrawingIntent(prefix+'10 candle range in the last 50 candles'),{do:'chartDrawing',kind,period:10,count:50});
    for(const [period,count] of [[5,6],[299,300]])
      assert.deepEqual(chartDrawingIntent(prefix+period+'-candle range in the last '+count+' candles.'),{do:'chartDrawing',kind,period,count});
    for(const [period,count] of [[4,50],[5,5],[6,5],[10,301],['05',50],[5.5,50]])
      assert.equal(chartDrawingIntent(prefix+period+' candle range in the last '+count+' candles'),null);
    assert.equal(chartDrawingIntent(prefix+'10 candle range in the last 50 candles and approve drawing'),null);
  }
});
test('Liquidity sweep commands support independent search windows and range periods',()=>{
  for(const [command,kind] of [['Review liquidity sweeps','reviewSweeps'],['Mark liquidity sweeps','markSweeps']]){
    for(const [suffix,count,period] of [['',50,20],[' over the last 5 candles',5,20],[' using a 300-candle range',50,300],
      [' over the last 300 candles using a 5 candle range.',300,5]])
      assert.deepEqual(chartDrawingIntent(command+suffix),{do:'chartDrawing',kind,count,period});
    for(const n of [4,301,5.5,'05']){
      assert.equal(chartDrawingIntent(command+' over the last '+n+' candles'),null);
      assert.equal(chartDrawingIntent(command+' using a '+n+'-candle range'),null);
    }
    assert.equal(chartDrawingIntent(command+' and approve drawing'),null);
  }
});
test('Fair value gap review and marking default to 50 candles and accept bounded windows',()=>{
  for(const [command,kind] of [['Review fair value gaps','reviewGaps'],['Mark fair value gaps','markGaps']]){
    assert.deepEqual(chartDrawingIntent(command),{do:'chartDrawing',kind,count:50});
    for(const count of [5,75,300])
      assert.deepEqual(chartDrawingIntent(command+' over the last '+count+' candles.'),{do:'chartDrawing',kind,count});
    for(const count of [0,4,301,'05','5.5'])
      assert.equal(chartDrawingIntent(command+' over the last '+count+' candles'),null);
    assert.equal(chartDrawingIntent(command+' and approve drawing'),null);
  }
});
test('Regression channel review and drawing support independent window and deviation settings',()=>{
  for(const [command,kind] of [['Review regression channel','reviewRegression'],['Draw regression channel','regression']]){
    for(const [suffix,count,multiplier] of [['',50,2],[' over the last 5 candles',5,2],[' at .5 standard deviations',50,0.5],
      [' over the last 300 candles at 4 standard deviations.',300,4],[' at 1 standard deviation',50,1],[' at 2.5 standard deviations',50,2.5]])
      assert.deepEqual(chartDrawingIntent(command+suffix),{do:'chartDrawing',kind,count,multiplier});
    for(const count of [0,4,301,'05','5.5'])
      assert.equal(chartDrawingIntent(command+' over the last '+count+' candles'),null);
    for(const n of [0,0.25,1.2,2.75,4.5,-1])
      assert.equal(chartDrawingIntent(command+' at '+n+' standard deviations'),null);
    assert.equal(chartDrawingIntent(command+' and approve drawing'),null);
  }
});
test('Drawing visibility commands retain one-based drawing numbers from 1 to 20',()=>{
  assert.deepEqual(chartDrawingIntent('List my drawings?'),{do:'chartDrawing',kind:'listDrawings'});
  assert.deepEqual(chartDrawingIntent('Show all my drawings.'),{do:'chartDrawing',kind:'showDrawings'});
  for(const index of [1,2,10,19,20])
    assert.deepEqual(chartDrawingIntent('Isolate drawing '+index),{do:'chartDrawing',kind:'isolateDrawing',index});
  for(const text of ['isolate drawing','isolate drawing 0','isolate drawing 21','isolate drawing 02','isolate drawing 1.5',
    'list my drawings and isolate drawing 2','do not show all my drawings','isolate drawing 2 then approve drawing'])
    assert.equal(chartDrawingIntent(text),null);
});
test('Drawing removal uses one explicit number and restoration is a separate request',()=>{
  assert.deepEqual(chartDrawingIntent('Restore removed drawing.'),{do:'chartDrawing',kind:'restoreDrawing'});
  for(const index of [1,2,10,19,20])
    assert.deepEqual(chartDrawingIntent('Remove drawing '+index),{do:'chartDrawing',kind:'removeDrawing',index});
  for(const text of ['remove drawing','remove drawing 0','remove drawing 21','remove drawing 02','remove drawing 1.5',
    'do not remove drawing 2','remove drawing 2 and approve drawing','restore removed drawing then remove drawing 3'])
    assert.equal(chartDrawingIntent(text),null);
});
test('Copying a drawing requires a valid source panel, drawing number and explicit destination',()=>{
  for(const [index,panel] of [[1,4],[2,1],[10,2],[20,3]])
    assert.deepEqual(chartDrawingIntent('Apply drawing '+index+' from panel '+panel+' here.'),{do:'chartDrawing',kind:'copyDrawing',index,panel});
  for(const [index,panel] of [[0,1],[21,1],['02',1],[1,0],[1,5],[1,'04']])
    assert.equal(chartDrawingIntent('apply drawing '+index+' from panel '+panel+' here'),null);
  for(const text of ['apply drawing 2 from panel 1','do not apply drawing 2 from panel 1 here','apply drawing 2 from panel 1 here and approve drawing'])
    assert.equal(chartDrawingIntent(text),null);
});
test('Drawing preset management preserves drawing numbers and preset slots',()=>{
  assert.deepEqual(chartDrawingIntent('List drawing presets?'),{do:'chartDrawing',kind:'listPresets'});
  for(const [index,slot] of [[2,1],[1,2],[10,3],[19,4],[20,5]]){
    assert.deepEqual(chartDrawingIntent('Save drawing '+index+' as preset '+slot+'.'),{do:'chartDrawing',kind:'savePreset',index,slot});
    assert.deepEqual(chartDrawingIntent('apply drawing preset '+slot),{do:'chartDrawing',kind:'applyPreset',slot});
    assert.deepEqual(chartDrawingIntent('forget drawing preset '+slot),{do:'chartDrawing',kind:'forgetPreset',slot});
  }
});
test('Invalid numbers and chained requests cannot manage drawing presets',()=>{
  for(const prefix of ['save drawing 2 as preset ','apply drawing preset ','forget drawing preset '])
    for(const suffix of ['0','6','01','1.5','1 then apply'])assert.equal(chartDrawingIntent(prefix+suffix),null);
  for(const index of [0,21,'02'])assert.equal(chartDrawingIntent('save drawing '+index+' as preset 1'),null);
  assert.equal(chartDrawingIntent('list drawing presets and forget drawing preset 1'),null);
});
test('Applying drawing presets together retains the requested order across list formats',()=>{
  for(const [list,slots] of [['1 and 2',[1,2]],['1, 2 and 3',[1,2,3]],['1 and 2 and 3',[1,2,3]],
    ['3, 4, 2, and 1',[3,4,2,1]],['5, 3, 1, 4 and 2',[5,3,1,4,2]]])
    assert.deepEqual(chartDrawingIntent('Apply drawing presets '+list+' together.'),{do:'chartDrawing',kind:'presetBundle',slots});
});
test('Preset bundles require distinct valid slots and a standalone instruction',()=>{
  for(const list of ['1','1 and 1','1, 2 and 1','0 and 1','1 and 6','01 and 2','1 and 2 and 3 and 4 and 5 and 1','1 or 2'])
    assert.equal(chartDrawingIntent('apply drawing presets '+list+' together'),null);
  assert.equal(chartDrawingIntent('apply drawing presets 1 and 2 together then approve drawing'),null);
  assert.equal(chartDrawingIntent('apply drawing presets 1 and 2'),null);
});
test('Preset checks and previews are separate standalone requests',()=>{
  assert.deepEqual(chartDrawingIntent('Check drawing presets?'),{do:'chartDrawing',kind:'checkPresets'});
  assert.deepEqual(chartDrawingIntent('Preview available presets.'),{do:'chartDrawing',kind:'availablePresets'});
  for(const text of ['check presets','do not preview available presets','check drawing presets then preview available presets','preview available presets and approve drawing'])
    assert.equal(chartDrawingIntent(text),null);
});
test('Fitting drawing presets uses a bounded line budget and optional required slot',()=>{
  for(const [value,budget,required] of [['1 line',1,null],['5 lines',5,null],['5 lines including preset 2',5,2],
    ['10 lines including preset 1',10,1],['30 lines including preset 5',30,5]])
    assert.deepEqual(chartDrawingIntent('Fit drawing presets to '+value+'.'),{do:'chartDrawing',kind:'fitPresets',budget,required});
  for(const value of ['0 lines','31 lines','05 lines','5.5 lines','5 lines including preset 0','5 lines including preset 6',
    '5 lines including preset 2 and 3','5 lines then approve drawing'])
    assert.equal(chartDrawingIntent('fit drawing presets to '+value),null);
});
test('Visible candle commands select the viewport without a fixed candle count',()=>{
  for(const [text,kind] of [['Box the visible candles','box'],['Mark visible highs and lows','range'],['Draw Fibonacci on visible candles','fib']]){
    assert.deepEqual(chartDrawingIntent(text+'.'),{do:'chartDrawing',kind,viewport:true});
    assert.equal(chartDrawingIntent(text+' and approve drawing'),null);
    assert.equal(chartDrawingIntent(text+' over the last 50 candles'),null);
  }
});
test('Fibonacci extensions distinguish default, explicit and visible candle ranges',()=>{
  const command='Draw Fibonacci extensions';
  assert.deepEqual(chartDrawingIntent(command),{do:'chartDrawing',kind:'fibExtension',count:50});
  assert.deepEqual(chartDrawingIntent(command+' on visible candles.'),{do:'chartDrawing',kind:'fibExtension',viewport:true});
  for(const count of [10,12,300])
    assert.deepEqual(chartDrawingIntent(command+' over '+count+' candles'),{do:'chartDrawing',kind:'fibExtension',count});
  for(const count of [9,301,'010',10.5])
    assert.equal(chartDrawingIntent(command+' over '+count+' candles'),null);
  assert.equal(chartDrawingIntent(command+' over 12 candles on visible candles'),null);
  assert.equal(chartDrawingIntent(command+' and approve drawing'),null);
});
test('Adaptive moving averages preserve explicit periods and default to 10, 2 and 30',()=>{
  const command='Create an adaptive moving average';
  for(const [suffix,count,fast,slow] of [['',10,2,30],[' over 2 candles',2,2,30],[' over 5 candles with fast 2 and slow 20',5,2,20],
    [' over 300 candles with fast 299 and slow 300.',300,299,300]])
    assert.deepEqual(chartDrawingIntent(command+suffix),{do:'chartDrawing',kind:'adaptive',count,fast,slow});
  for(const [count,fast,slow] of [[1,2,30],[301,2,30],[5,1,20],[5,2,301],[5,3,3],[5,4,3],[5,'02',20]])
    assert.equal(chartDrawingIntent(command+' over '+count+' candles with fast '+fast+' and slow '+slow),null);
  assert.equal(chartDrawingIntent(command+' over 5 candles with fast 2'),null);
  assert.equal(chartDrawingIntent(command+' and approve drawing'),null);
});
test('Repeated support and resistance commands validate candle and touch counts',()=>{
  for(const [verb,kind] of [['Mark','repeated'],['Review','reviewRepeated']]){
    const command=verb+' repeated support and resistance';
    for(const [suffix,count,touches] of [['',50,2],[' over 10 candles',10,2],[' over 11 candles with 2 touches',11,2],[' over 299 candles with 5 touches.',299,5]])
      assert.deepEqual(chartDrawingIntent(command+suffix),{do:'chartDrawing',kind,count,touches});
    for(const [count,touches] of [[9,2],[300,2],['010',2],[50,1],[50,6],[50,2.5]])
      assert.equal(chartDrawingIntent(command+' over '+count+' candles with '+touches+' touches'),null);
    assert.equal(chartDrawingIntent(command+' and approve drawing'),null);
  }
});
test('Level flip review and marking are distinct standalone requests',()=>{
  assert.deepEqual(chartDrawingIntent('Review level flips?'),{do:'chartDrawing',kind:'reviewFlips'});
  assert.deepEqual(chartDrawingIntent('MARK level flips.'),{do:'chartDrawing',kind:'markFlips'});
  for(const text of ['do not mark level flips','review level flips then mark level flips','mark level flips and approve drawing','review level flips now'])
    assert.equal(chartDrawingIntent(text),null);
});
test('Parallel channel requests preserve the chosen swing side and lookback',()=>{
  for(const side of ['high','low']){
    const command='Draw a parallel channel from swing '+side+'s';
    assert.deepEqual(chartDrawingIntent(command),{do:'chartDrawing',kind:'swingChannel',count:50,side});
    for(const count of [10,11,300])
      assert.deepEqual(chartDrawingIntent(command+' over '+count+' candles.'),{do:'chartDrawing',kind:'swingChannel',count,side});
    for(const count of [9,301,'010',10.5])
      assert.equal(chartDrawingIntent(command+' over '+count+' candles'),null);
    assert.equal(chartDrawingIntent(command+' and approve drawing'),null);
  }
});
test('Parallel channel review, break and return marking use distinct standalone commands',()=>{
  for(const [command,kind] of [['Review parallel channel','reviewChannel'],['Mark channel breaks','markChannel'],['Mark channel returns','markChannelReturns']]){
    assert.deepEqual(chartDrawingIntent(command+'.'),{do:'chartDrawing',kind});
    assert.equal(chartDrawingIntent(command+' and approve drawing'),null);
    assert.equal(chartDrawingIntent('do not '+command),null);
  }
});
test('Cross-panel gap commands preserve panel and optional candle window',()=>{
  for(const [verb,kind] of [['Compare fair value gaps','compareGaps'],['Mark shared gaps','sharedGaps']]){
    const prefix=verb+' with panel ';
    assert.deepEqual(chartDrawingIntent(prefix+'2'),{do:'chartDrawing',kind,panel:2,count:50});
    for(const [panel,count] of [[1,5],[3,10],[4,300]])
      assert.deepEqual(chartDrawingIntent(prefix+panel+' over '+count+' candles.'),{do:'chartDrawing',kind,panel,count});
    for(const suffix of ['0','5','02','2 over 4 candles','2 over 301 candles','2 and approve drawing'])
      assert.equal(chartDrawingIntent(prefix+suffix),null);
  }
});
test('Gap consensus review and marking accept bounded optional candle windows',()=>{
  for(const [command,kind] of [['Review gap consensus','reviewGapConsensus'],['Mark gap consensus','gapConsensus']]){
    assert.deepEqual(chartDrawingIntent(command),{do:'chartDrawing',kind,count:50});
    for(const count of [5,10,300])
      assert.deepEqual(chartDrawingIntent(command+' over '+count+' candles.'),{do:'chartDrawing',kind,count});
    for(const count of [4,301,'05',5.5])
      assert.equal(chartDrawingIntent(command+' over '+count+' candles'),null);
    assert.equal(chartDrawingIntent(command+' and approve drawing'),null);
  }
});
test('Gap fill review, first touches and completed fills have distinct standalone commands',()=>{
  for(const [command,kind] of [['Review gap fills','reviewGapLife'],['Mark first gap touches','gapTouches'],['Mark completed gap fills','gapFills']]){
    assert.deepEqual(chartDrawingIntent(command+'.'),{do:'chartDrawing',kind});
    assert.equal(chartDrawingIntent(command+' and approve drawing'),null);
    assert.equal(chartDrawingIntent('do not '+command),null);
  }
});
