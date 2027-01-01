import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const S=require('../assets/saturn-recover.js'),desk=require('../assets/pet-desk.js');
const footer=(numbers='1, 3')=>'Chart recovery • '+(numbers?'Completed chart steps '+numbers+'. Leave these out of the retry.':'No completed chart steps recorded.')+
  ' Say “show chart recovery report” for original numbers or “show chart recovery prerequisites” for the next safe order.\n'+
  'Say “preview unfinished chart steps” within two minutes to review 2 unfinished chart actions.';
function fixture(why,request='open gold, add EMA 20, draw supply and add RSI'){
  const talk=S.create({desk});
  talk.hear();talk.did(request,'do');talk.outcome(false,why);
  return {talk,ask(q){talk.hear();return talk.rewrite(q,'');}};
}
test('late footer distinguishes completed original numbers without inventing a failed number',()=>{
  const {ask}=fixture('Earlier output. '.repeat(50)+'\n'+footer());
  assert.match(ask('what worked?').text,/2 completed steps — 1, 3/);
  assert.match(ask('did step 3 work?').text,/step 3 as completed/);
  assert.match(ask('what about step 2?').text,/can’t tell whether it ran/);
  assert.match(ask('which steps failed?').text,/2 unfinished chart actions.*failed or skipped/);
  assert.match(ask('what next?').text,/show chart recovery prerequisites/);
});
test('no confirmed successes and no implied permission to rerun',()=>{
  const {ask}=fixture('No indicator confirmed.\n'+footer(''));
  for(const q of ['did you do it?', 'retry step 1', 'repeat only the failed parts', 'try again']){
    const response=ask(q);
    assert.equal(response.ask,undefined);
    assert.match(response.text,/no completed steps/);
  }
});
test('mixed completion totals, partial footers and conflicting indices never assign step success',()=>{
  for(const text of ['2 of 4 done.','Error\n'+footer('1, 1'),'Error\n'+footer('3, 1'),'Error\n'+footer().split('\n')[0]]){
    assert.match(fixture(text).ask('which steps worked?').text,/don’t have an itemised chart report/);
  }
});
test('private results and reset cannot supply chart history',()=>{
  const {talk,ask}=fixture('private words\n'+footer(),'remember private words');
  assert.doesNotMatch(ask('what remains?').text,/private words|1, 3/);
  talk.reset();
  assert.doesNotMatch(ask('what worked?')?.text||'',/completed steps|private words/);
});
