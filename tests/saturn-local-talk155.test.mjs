import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const S=require('../assets/saturn-talk.js'),desk=require('../assets/pet-desk.js');

function fixture(){
  let at=1000;
  const talk=S.create({desk,now:()=>at});
  const read=(market,intent,q)=>{talk.hear();talk.did(q,'read',{market,intent});};
  const ask=q=>{talk.hear();return talk.rewrite(q);};
  read('xau','trend','gold trend private detail');
  at+=120000;
  read('xag','news','silver news');
  read('xau','levels','gold levels');
  const menu=ask('show my recent readings');
  assert.match(menu.text,/1\. levels for gold.*2\. news for silver.*3\. trend for gold/s);
  return {ask,talk,advance:ms=>{at+=ms;}};
}
test('narrow and backtrack the spoken options without renumbering or replaying the request',()=>{
  const {ask}=fixture();
  const gold=ask('only the gold ones');
  assert.equal(gold.ask,undefined);
  assert.match(gold.text,/1\. levels for gold.*3\. trend for gold/s);
  assert.doesNotMatch(gold.text,/silver|private detail/);
  assert.match(ask('two').text,/unambiguous/);
  assert.match(ask('exclude option one').text,/3\. trend for gold/);
  assert.match(ask('not three').text,/kept the list/);
  assert.match(ask('undo filter').text,/1\. levels for gold/);
  assert.match(ask('only trend').text,/3\. trend for gold/);
  assert.match(ask('clear the reading filter').text,/2\. news for silver/);
  assert.equal(ask('two').ask,'news for silver');
});
test('compare interpretations and combine canonical market and topic sources',()=>{
  const {ask}=fixture();
  assert.match(ask('compare readings one and three').text,/Same market, gold.*Different topics, levels and trend/s);
  assert.match(ask('use the market from two and the topic from three').text,/trend for silver/);
  assert.match(ask('swap the sources').text,/news for gold/);
  assert.match(ask('check that combination?').text,/Nothing refreshed/);
  assert.match(ask('topic from one').text,/levels for gold/);
  assert.equal(ask('refresh the combined reading').ask,'levels for gold');
});
test('complete a staged combination with a spoken number and cancel safely',()=>{
  const {ask}=fixture();
  assert.match(ask('topic from three').text,/Which number for the market/);
  assert.match(ask('second').text,/trend for silver/);
  assert.match(ask('explain that combination').text,/Market from 2, topic from 3/);
  assert.match(ask('cancel combination').text,/Combination cleared/);
  assert.equal(ask('check that combination').ask,undefined);
  assert.equal(ask('first').ask,'levels for gold');
});
test('use the original source lifetimes and never reuse a combined request after reset',()=>{
  const {ask,advance,talk}=fixture();
  ask('topic from three and market from two');
  advance(180000);
  const expired=ask('check that combination');
  assert.match(expired.text,/source is unavailable.*3\. expired/s);
  assert.equal(expired.ask,undefined);
  assert.match(ask('topic from one').text,/levels for silver/);
  talk.reset();
  assert.equal(ask('check that combination')?.ask,undefined);
});
