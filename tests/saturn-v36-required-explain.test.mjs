import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {explainDurationGap}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const chart=(market,frame,ema=[],size=ema.length)=>({market,frame,families:{ema,sma:[],wma:[],hma:[]},state:{indicators:Array(size).fill('private')}});
const source=chart('xau','1h',[10]);
test('Duration gap report counts only missing destination periods and recognizes full charts that already match',()=>{
 const reply=explainDurationGap(source,[chart('xag','30m',[20],11),chart('wtico','15m')],'EMA 10');
 assert.match(reply,/EMA 10.*600 nominal minutes.*silver 30m, EMA 20 already present.*oil 15m, needs EMA 40.*additions needed, 1/i);
 assert.doesNotMatch(reply,/private/i);
});
test('Duration gap report distinguishes fractional conversion, range limits and occupied slots',()=>{
 const reply=explainDurationGap(source,[chart('xag','4h'),chart('wtico','1m'),chart('xau','30m',[],11)],'EMA 10');
 assert.match(reply,/silver 4h.*fractional.*oil 1m.*outside.*2 to 500.*gold 30m.*no spare slot for EMA 20/i);
 assert.doesNotMatch(reply,/additions needed/i);
});
test('Duration gap report rejects non-source or invalid labels and chart metadata',()=>{
 for(const label of ['EMA 20','SMA 10','EMA 0','EMA 500 private','RSI 10',null]){
  assert.match(explainDurationGap(source,[source],label),/could not verify/i);
 }
 assert.match(explainDurationGap(source,[chart('private','1h')],'EMA 10'),/could not verify/i);
});
