import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {explanationIntent}=createRequire(import.meta.url)('../assets/pet-tasks.js');
test('Explanation requests distinguish route tradeoffs from optional interval matching',()=>{
 assert.deepEqual(explanationIntent('Why this route?'),{action:'tradeoffs'});
 assert.deepEqual(explanationIntent('Explain the match for Silver 30m'),{action:'mapping',target:{market:'xag',frame:'30m'}});
 assert.deepEqual(explanationIntent('explain the match for gold'),{action:'mapping',target:{market:'xau',frame:null}});
 assert.deepEqual(explanationIntent('explain the match for oil at four hours'),{action:'mapping',target:{market:'wtico',frame:'4h'}});
});
test('Explanation what-ifs enforce explicit addition and tolerance limits',()=>{
 for(let limit=0;limit<=8;limit++)assert.deepEqual(explanationIntent('What if I allow '+limit+(limit===1?' addition':' additions')),{action:'budget',limit});
 for(const tolerance of [0,2.5,5,25])assert.deepEqual(explanationIntent('What if I allow '+tolerance+' percent tolerance?'),{action:'tolerance',tolerance});
 assert.deepEqual(explanationIntent('What if I allow 5% tolerance'),{action:'tolerance',tolerance:5});
 for(const tail of ['9 additions','-1 addition','2.5 additions','26 percent tolerance','25.1% tolerance','-2% tolerance','5 percent'])
  assert.equal(explanationIntent('what if I allow '+tail),null);
});
test('Explanation requests reject incomplete destinations and extra commands',()=>{
 for(const text of [null,{},'why this route then apply','explain the match for 30m','explain the match for this chart',
  'explain the match for silver 30m and gold 1h','explain the match for gold then run','what if I allow 2 additions and apply',
  'what if I allow 5 percent tolerance then proceed','please explain the match for gold'])assert.equal(explanationIntent(text),null);
});
