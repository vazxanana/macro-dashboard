import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {frameSuggestionSummary}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const reference={market:'xau',frame:'1h',families:{ema:[20],sma:[40],wma:[],hma:[]}};
const target=(market,frame=null)=>({market,frame});
test('Frame suggestions only name unresolved markets and explain each distinct interval once',()=>{
 const targets=[target('xau','1h'),target('xag'),target('wtico'),target('eurusd')];
 const proposed=targets.map((t,i)=>({...t,frame:t.frame||(i===3?'4h':'30m')}));
 const reply=frameSuggestionSummary(reference,targets,proposed);
 assert.match(reply,/silver and .*oil at 30m.*EMA 40, SMA 80.*duration exactly/i);
 assert.match(reply,/4h.*EMA 5, SMA 10/i);
 assert.equal(reply.match(/EMA 40/g).length,1);
 assert.doesNotMatch(reply,/gold|1h|approve/i);
});
test('Frame suggestions never claim an impossible match is exact',()=>{
 const source={...reference,families:{...reference.families,ema:[21]}};
 assert.match(frameSuggestionSummary(source,[target('xag')],[target('xag','4h')]),/no exact study mapping/i);
});
test('Frame suggestions stay silent for fully specified routes',()=>{
 const targets=[target('xag','30m')];
 assert.equal(frameSuggestionSummary(reference,targets,targets),'');
});
