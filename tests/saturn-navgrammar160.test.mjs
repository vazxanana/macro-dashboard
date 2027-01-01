import test from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';
const parse=tasks.chartDesktopIntent;

test('desktop status and scoped resets never reset a chart or its content',()=>{
 for(const q of ['show chart panel sizes','what are my panel sizes?','show desktop controls','check the chart grid','show my watchlist width'])
  assert.deepEqual(parse(q),{action:'status'},q);
 for(const q of ['reset chart panel sizes','restore panel dividers to defaults','reset grid sizes'])
  assert.deepEqual(parse(q),{action:'reset'},q);
 for(const q of ['reset watchlist width','reset sidebar width','restore the data panel width to default'])
  assert.deepEqual(parse(q),{action:'sidebar',value:null},q);
 for(const q of ['reset charts','reset watchlist','reset panel','reset grid','reset all chart layouts'])assert.equal(parse(q),null,q);
});

test('laptop sizing commands use native pixel and percentage limits and one-based row or column',()=>{
 for(const [q,value] of [['set watchlist width to 360 pixels',360],['set the sidebar width to 240',240],['make my watch list 560px wide',560],['resize side panel to 320 px',320]])
  assert.deepEqual(parse(q),{action:'sidebar',value},q);
 for(const [q,axis,index,value] of [['set chart column 1 to 60%','column',1,60],['set chart row 1 to 55 percent','row',1,55],['make the first column 88% wide','column',1,88],['Saturn, please resize row two to 12 per cent.','row',2,12],['change grid row #4 height to 24%','row',4,24]])
  assert.deepEqual(parse(q),{action:'size',axis,index,value},q);
 for(const q of ['set watchlist width to 239px','set watchlist width to 561px','make watchlist 300','set row 1 to 89%','set row 1 to 11%','set column 0 to 50%','set column 5 to 50%','resize row 1 width to 25%','make chart column 2 30% tall','set panel 1 to 50%','make row 1 30','set chart column 1 to 66.5%'])
  assert.equal(parse(q),null,q);
});

test('keyboard watchlist navigation is distinct from changing a list or replay',()=>{
 for(const q of ['next watchlist market','show the next symbol on my watchlist','press Alt+ArrowDown','alt down arrow'])
  assert.deepEqual(parse(q),{action:'step',value:1},q);
 for(const q of ['previous watchlist market','switch to the previous market in the watch list','Alt + Up'])
  assert.deepEqual(parse(q),{action:'step',value:-1},q);
 for(const q of ['next watchlist','next market','step forward','open watchlist 2','next replay bar','alt+left','alt up then buy'])assert.equal(parse(q),null,q);
});

test('chart tutorial and minute price readout need explicit requests',()=>{
 for(const q of ['open chart tutorial','show me the X Charts guide','launch the charts tutorial'])assert.deepEqual(parse(q),{action:'tutorial'},q);
 for(const q of ['turn on price readout','set price readout to on','enable the chart price readout','read the price aloud every minute'])
  assert.deepEqual(parse(q),{action:'readout',on:true},q);
 for(const q of ['turn off price readout','switch the price readout off','disable price readout','stop reading the price aloud each minute'])
  assert.deepEqual(parse(q),{action:'readout',on:false},q);
 for(const q of ['read the price','show price','open tutorial','open chart tutorial then buy','can you resize row 1 to 20%?','turn on price readout and disable alerts','set risk to 15%','set row 1 to 25%\n','set chart column 1 to 25% then sell',false,{},null])assert.equal(parse(q),null,String(q));
});
