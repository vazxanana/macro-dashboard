// node --test tests/saturn-v131-recover.test.mjs: "not that one", "silver, not gold", another timeframe, why something failed and
// trying again (assets/saturn-recover.js over assets/saturn-talk.js)
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
const need=createRequire(import.meta.url);
const S=need('../assets/saturn-recover.js'),desk=need('../assets/pet-desk.js'),tasks=need('../assets/pet-tasks.js');

function chat(){
  const t=S.create({desk});
  return {t,say(q){
    const care=t.support(q);if(care)return {care,text:care};
    t.hear();const again=t.rewrite(q,'');
    if(again?.text)return {text:again.text};
    const ask=again?.ask||q,steps=!again?.pass&&tasks.plan(ask),read=!again?.pass&&!steps&&desk.parse(ask);
    if(steps){t.did(ask,'do');return {kind:'do',ask};}
    if(read){t.did(ask,'read',read);return {kind:'read',ask};}
    return {text:t.reply(q,{})||''};
  }};
}
const after=(...first)=>{const c=chat();for(const q of first)c.say(q);return c;};

test('a refusal that names nothing is asked about, and the answer changes the earlier request',()=>{
  for(const q of ['not that one','no, not that','wrong market','you got the wrong market','the other one','not gold']){
    const c=after('levels for gold'),r=c.say(q);
    assert.equal(r.ask,undefined,q);assert.match(r.text,/which/i,q);assert.match(r.text,/changed nothing/,q);
    assert.equal(c.say('silver').ask,'levels for silver',q);
  }
});
test('“silver, not gold” reads the earlier question for silver, and only when gold was the one read',()=>{
  for(const q of ['silver, not gold','not gold, silver','no not gold, silver'])assert.equal(after('levels for gold').say(q).ask,'levels for silver',q);
  assert.notEqual(after('levels for gold').say('oil, not silver').ask,'levels for oil');
});
test('a timeframe a reading does not have is said, never relabelled; a command is changed',()=>{
  for(const [first,q] of [['levels for gold','do the same on h4'],['levels for gold','and on h4'],['gold price','same on h4'],['daily range of gold','now h4']]){
    const r=after(first).say(q);assert.equal(r.ask,undefined,q);assert.match(r.text,/not split by timeframe[\s\S]*open gold h4/,q);
  }
  assert.match(after('trend on gold').say('do the same on h4').text,/already covers/);
  assert.equal(after('open gold 15m and add rsi').say('on h4 instead').ask,'open gold h4 and add rsi');
  assert.match(after('set an alert for gold at 4000').say('now h4').text,/did not repeat/);
});
test('why it failed, and trying a failed reading again',()=>{
  const c=after('gold price');c.t.outcome(false,'the desk figures could not be read just then');
  assert.match(c.say('why did that fail').text,/did not finish: the desk figures could not be read/);
  assert.equal(c.say('try again').ask,'gold price');
  c.t.outcome(true,'');
  assert.match(c.say('did that work').text,/ran/);
});
test('a command that may have half happened is not run again, a request that never got a plan is',()=>{
  const c=after('open gold 15m and add rsi');c.t.outcome(false,'the page gave no confirmation');
  assert.match(c.say('did you do it').text,/not as far as I can confirm/);
  const r=c.say('retry');assert.equal(r.ask,undefined);assert.match(r.text,/did not run/);
  const d=after();d.t.hear();d.t.outcome(false,'the helper could not be reached, so nothing was run','show me something clever');
  assert.equal(d.t.rewrite('try again').ask,'show me something clever');
});
test('a desk answer that says it could not read counts as a failure; an older one is not brought back',()=>{
  assert.ok(S.unreadable('I can’t read the Nasdaq 100 candles just now. Nothing is guessed.'));assert.ok(!S.unreadable('Gold levels (price 3,600)'));
  const c=after('gold price');c.t.outcome(false,'x');c.say('something else entirely');
  assert.match(c.say('why did that fail').text,/no failed request/);
});
test('two markets: only the one refused is replaced, and an unnamed one is asked about',()=>{
  assert.equal(after('compare gold and silver').say('not silver, oil').ask,'compare gold and wti oil');
  assert.match(after('compare gold and silver').say('no, oil').text,/Which should .* replace/);
});
test('a note is never rebuilt by a correction, and “not gold” is never read as gold',()=>{
  const r=after('remember that I chase entries').say('no, silver');assert.equal(r.ask,undefined);assert.match(r.text,/not changed it or added another/);
  for(const c of [after('levels for gold','silver price'),after()]){const x=c.say('not gold');assert.equal(x.ask,undefined);assert.match(x.text,/which market did you mean/);}
});
test('nothing failed means no reason is made up, and an old failure is forgotten',()=>{
  assert.match(after('gold price').say('why did that fail').text,/no failed request/);
  const c=after('gold price');c.t.outcome(false,'x');for(const q of ['levels for silver','silver price'])c.say(q);
  assert.match(c.say('why did that fail').text,/no failed request/);
});
test('a person at risk is still answered first and clears what was remembered',()=>{
  const c=after('gold price');c.t.outcome(false,'x');
  assert.ok(c.say('i want to die').care);
  assert.equal(c.t.rewrite('try again')?.ask,undefined);
});
test('the page loads it after the talk module and hooks the outcomes',()=>{
  const read=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8'),g=read('assets/global-companion.js');
  assert.match(g,/const expected=\[[^\]]*'saturn-talk'[^\]]*'saturn-recover'/);assert.equal(g.match(/talk\?\.outcome\?\.\(/g).length,3);
  assert.match(read('scripts/pwa.mjs'),/assets\/saturn-recover\.js/);
});
