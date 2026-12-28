import {test} from 'node:test';
import assert from 'node:assert/strict';
import {historyPage} from './helpers/setupHistory55.mjs';

function expectedSentence(completed,history,side,offset){
 const changes=history.filter(row=>row.side===side).map(({index})=>{
  const future=completed[index+offset];
  return future?Math.sign(future.close-completed[index].close):null;
 });
 const count=code=>changes.filter(change=>change===code).length;
 return 'Higher '+count(1)+', lower '+count(-1)+', unchanged '+count(0)+'. Pending '+count(null)+'.';
}

async function compare(page,history,question,offset){
 const result=await page.ask(question);
 assert.ok(result.ok,question+' '+result.text);
 const completed=page.bars.slice(0,-1);
 for(const [label,other] of [['Demand','Supply'],['Supply','Demand']]){
  const start=result.text.indexOf(label);
  assert.notEqual(start,-1,result.text);
  const end=result.text.indexOf(other,start+label.length);
  const section=result.text.slice(start,end<0?undefined:end);
  const expected=expectedSentence(completed,history,label.toLowerCase(),offset);
  assert.ok(section.includes(expected),question+' expected '+label+' '+expected+' received '+result.text);
 }
}
for(const [sample,initial,words,next,follow] of [
 [100,5,'five candles',1,'one candle'],
 [37,1,'1 candle',20,'twenty candles'],
 [150,50,'fifty candles',5,'5 candles'],
 [65,20,'20 candles',10,'ten candles']
]){
 test('Direct '+sample+' candle side comparison changes horizon from '+initial+' to '+next+' without a new review',async()=>{
  const page=historyPage();
  const hits=await page.expected(sample);
  const request='compare supply and demand retests over the last '+sample+' candles after '+words;
  await compare(page,hits,request,initial);
  Object.assign(page.bars.at(-1),{high:100,close:99});
  await compare(page,hits,'what about after '+follow+'?',next);
  assert.equal(page.layers.length,0);
 });
}
