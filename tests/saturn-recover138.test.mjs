import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

// Match the page's script order, including the recovery module replacing create().
function load(){
  const window={};
  for(const name of ['saturn-talk','saturn-recover']){
    const source=readFileSync(new URL('../assets/'+name+'.js',import.meta.url),'utf8');
    runInNewContext(source,{window},{filename:name+'.js'});
  }
  return window.AureumSaturnTalk.create({name:'Saturn'});
}

test('the recovery-enabled page answers greetings synchronously',()=>{
  const talk=load();
  assert.equal(typeof talk.outcome,'function');
  talk.hear();
  assert.match(talk.instant('hello'),/on your mind/i);
  talk.hear();
  assert.match(talk.instant('How are you?'),/how.s your day/i);
  talk.hear();
  assert.match(talk.instant('thanks'),/welcome/i);
});

test('quick replies leave chart requests and recovery follow-ups alone',()=>{
  const talk=load();
  talk.hear();
  assert.equal(talk.instant('mark the highs'),null);
  talk.did('mark the highs','do');
  talk.outcome(false,'chart unavailable');
  talk.hear();
  assert.equal(talk.instant('why did that fail?'),null);
  assert.match(talk.rewrite('why did that fail?','').text,/chart unavailable/i);
  talk.reset();
  assert.equal(talk.instant('hello'),null);
  talk.hear();
  assert.match(talk.instant('hello'),/on your mind/i);
});
