import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {routineComparison}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const chart=(market,frame)=>({market,frame});
const pattern={source:chart('xau','1h'),targets:[chart('xag','30m'),chart('wtico','1h')],limit:3,tolerance:0};
const view={...chart('xag','30m'),families:{ema:[20],sma:[30],wma:[],hma:[]}};
test('Routine comparison shows original and adapted destinations with derived periods in order',()=>{
 const adapted={targets:[chart('xau','15m'),chart('wtico','30m')],limit:3,tolerance:0};
 const reply=routineComparison(pattern,view,adapted);
 assert.match(reply,/original route from gold 1h to silver 30m, then .*oil 1h.*up to 3 additions/i);
 assert.match(reply,/adapted route from silver 30m.*gold 15m, EMA 40, SMA 60.*oil 30m, EMA 20, SMA 30.*actual additions depend/i);
 assert.doesNotMatch(reply,/added|applied/i);
});
test('Routine comparison uses the requested tolerance and flags incompatible periods independently',()=>{
 const source={...view,families:{...view.families,ema:[21]}};
 const adapted={targets:[chart('xau','1h'),chart('wtico','30m')],limit:1,tolerance:0};
 assert.match(routineComparison(pattern,source,adapted),/gold 1h, incompatible.*oil 30m, EMA 21, SMA 30/i);
 const reply=routineComparison(pattern,source,{...adapted,tolerance:5});
 assert.match(reply,/5% tolerance, up to 1 addition\..*gold 1h, EMA 1[01], SMA 15/i);
});
test('Routine comparison explains an unavailable adaptation without projecting changes',()=>{
 const reply=routineComparison(pattern,view,null);
 assert.match(reply,/original route from gold 1h.*no compatible route from silver 30m.*interval ratios/i);
 assert.doesNotMatch(reply,/projected|EMA|SMA/i);
});
