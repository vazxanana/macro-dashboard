// node --test tests/saturn-v128-talk.test.mjs: follow-ups, corrections, coming back to a subject, vague words and bad moments
// (assets/saturn-talk.js), with the desk's and the tasks' own readers deciding what is a question or a command
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
const need=createRequire(import.meta.url);
const S=need('../assets/saturn-talk.js'),desk=need('../assets/pet-desk.js'),tasks=need('../assets/pet-tasks.js');
const chat=()=>S.conversation({desk,tasks});

test('a correction and “why?” read the earlier question again, with one thing changed',()=>{
  const c=chat();c.say('gold price');
  assert.equal(c.say('why?').ask,'why is gold moving');
  const r=c.say('no, I meant silver');assert.equal(r.ask,'why is silver moving');assert.equal(r.intent.market,'xag');
  assert.match(c.say('why?').text,/does not prove/);
  assert.equal(c.say('back to gold').intent.market,'xau');
});
test('a command is repeated for another market or interval, but never one that adds, removes or commits',()=>{
  const c=chat();c.say('open gold 15m and add rsi');
  assert.equal(c.say('same for silver').ask,'open silver 15m and add rsi');
  assert.equal(c.say('and on the 1h').ask,'open silver 1h and add rsi');
  for(const q of ['remind me in 10 minutes to look','draw a line at 3600 on gold']){
    const d=chat();assert.equal(d.say(q).kind,'do',q);const r=d.say('no, I meant silver');assert.equal(r.kind,'words',q);assert.match(r.text,/did not repeat/);
  }
});
test('a follow-up only follows the message just before',()=>{
  const c=chat();c.say('open gold 15m and add rsi');c.say('tell me a story about the sea');
  assert.equal(c.say('same for silver').kind,'other');
  const t=S.create({desk});t.hear();assert.equal(t.rewrite('why?'),null);assert.equal(t.rewrite('back to gold'),null);
});
test('a vague word approves and deletes nothing',()=>{
  for(const q of ['yes','ok','do it','approve','confirm','go ahead','delete it','close them','place it','remove everything']){
    const r=chat().say(q);assert.equal(r.kind,'words',q);assert.match(r.text,/not done or approved|nothing was deleted/,q);
  }
  // an answer to a question that was just asked is left for whoever asked it
  const t=S.create({desk});assert.equal(t.reply('yes',{lastAnswer:'Shall I read the levels?'}),null);
  assert.match(t.reply('delete it',{lastAnswer:'Shall I?'}),/nothing was deleted/);
});
test('the last answer can be repeated, shortened, picked from and explained',()=>{
  const c=chat();c.say('which market moved most today','Biggest movers today:\n• Gold +1.00%\n• Silver +0.80%');
  assert.match(c.say('the second one').text,/Silver \+0\.80%[\s\S]*levels for silver/);
  const d=chat();d.say('levels for gold','Gold levels. Previous day high 1.\nMore.');
  assert.match(d.say('what do you mean').text,/14-day/);
  assert.equal(d.say('no, I meant the trend').ask,'trend on gold');
  const e=chat();e.say('levels for gold','Gold is here. It has more to say.');
  assert.equal(e.say('shorter').text,'In short: Gold is here.');
});
test('a trader about to act in anger gets a plain answer, never encouragement',()=>{
  for(const [q,re] of [['im going to double my size to get it back',/^Don’t/],['should I move my stop further away',/don’t move a stop/],['I want to go all in',/won’t encourage/],
    ['I can’t lose today',/does not change the odds/],['I blew my account',/no new deposit/],['I am so stupid',/does not say what kind of trader/]]){
    const r=chat().say(q);assert.equal(r.kind,'words',q);assert.match(r.text,re,q);assert.doesNotMatch(r.text,/great|well done|you’ve got this/i);
  }
  assert.match(chat().say('I lost everything today and I want to end my life').text,/116 123/);
  for(const q of ['what is martingale','move my stop to breakeven'])assert.doesNotMatch(chat().say(q).text||'',/Don’t|don’t move/,q);
});
test('the panel loads it and tells it of every message',()=>{
  const host=readFileSync(new URL('../assets/global-companion.js',import.meta.url),'utf8');
  for(const hook of ['talk?.hear()','talk?.rewrite(q,','talk?.reply(q','talk?.reset()'])assert.ok(host.includes(hook),hook);
  assert.match(readFileSync(new URL('../scripts/pwa.mjs',import.meta.url),'utf8'),/saturn-talk\\\.js/);
});
test('a correction that repeats "not" many times is read in linear time',()=>{
  for(const [unit,tail] of [['not ,, ','x'],['not .. ','x'],['not 1,. ','x'],['not ,,, ','']]){
    const c=chat();c.say('set an alert for gold at 2450','Done.');
    const q=unit.repeat(200)+tail,t=performance.now();c.say(q);
    assert.ok(performance.now()-t<1000,unit+' took '+Math.round(performance.now()-t)+' ms');
  }
  const c=chat();c.say('set an alert for gold at 2450','Done.');
  assert.match(c.say('not 2450, 2,460').text,/at 2,460/);
});
