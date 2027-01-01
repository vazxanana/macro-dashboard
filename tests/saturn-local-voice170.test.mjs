import test from 'node:test';
import assert from 'node:assert/strict';
import voice from '../assets/saturn-voice.js';
import {historyPage} from './helpers/setupHistory55.mjs';

test('follow the actual scan edits and roll back one field without resampling',async()=>{
 const p=historyPage();
 p.state.layout=2;
 let reads=0;
 p.cx.bars=()=>{reads++;return p.bars;};
 const ask=async q=>(await p.ask(voice.fix(q))).text;
 await ask('how close are we to a supply retest on gold?');
 await ask('I meant silver');
 await ask('I meant panel two');
 assert.match(await ask('Hey Saturn, um, walk me through my scan changes'),/1 edit ago.*2 edits ago/s);
 assert.match(await ask('Which old scan fits the chart I have open?'),/2 edits ago/);
 assert.match(await ask('What did we last change about the ticker for this scan?'),/Market xau → xag/);
 assert.match(await ask('Show me the scan from two steps back'),/Would use panel 1/);
 assert.match(await ask('Could we roll back just the market on this scan'),/Would use panel 2.*xag → xau/);
 assert.match(await ask('For this scan, revert the last change to the market'),/Requested panel 2.*xag → xau/);
 assert.match(await ask('Bring back the scan from one edit ago'),/Requested panel 2.*xau → xag/);
 assert.equal(reads,1);
 assert.equal(p.state.activeChart,1);
});
test('mixed sources and preview language remain scoped to the scan',()=>{
 assert.equal(voice.fix('For my scan, bring back the original time frame but keep the current pannel'),
  'restore original timeframe and current panel for this scan');
 assert.equal(voice.fix('What happens if we use the prior ticker and the active interval for that scan'),
  'preview previous market and active timeframe for this scan');
 assert.equal(voice.fix('Go back to my scan three changes back？'),'preview the scan target from 3 edits ago');
 assert.equal(voice.fix('Take me back to the scan six edits ago'),'restore the scan target from 6 edits ago');
});
test('refuse conflicting fields, broad actions or unrelated rollbacks',()=>{
 for(const q of ['Roll back the market','Revert the scan market and execute','For this scan, restore original market and prior ticker',
  'Take me back to the scan seven edits ago','Go back to the scan from two edits ago and approve',
  'Bring back the first panel for my scan','Undo my scan correction','For this scan,\nrevert the panel']){
   assert.equal(voice.fix(q),q);
 }
});
