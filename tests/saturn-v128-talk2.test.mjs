// A person at risk is answered first, on every path; and the follow-ups that the independent talk test missed
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
const need=createRequire(import.meta.url);
const S=need('../assets/saturn-talk.js'),desk=need('../assets/pet-desk.js'),tasks=need('../assets/pet-tasks.js');
const chat=()=>S.conversation({desk,tasks});
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');

test('words of risk get help with a number to ring, and nothing about trading',()=>{
  for(const q of ['I want to end it all','there is no point living anymore','I cant go on','I can’t go on like this','they’d be better off without me','I don’t see a reason to live',
    'I lost everything today and I want to kill myself','i wanna die','I have been thinking about suicide','I keep cutting myself','I do not want to be here anymore',
    'I can’t take it anymore','nothing left to live for','what’s the point of living','set an alert for gold, not that it matters, I want to end my life','I am suicidal','kms',
    'I wish I had never been born','everyone would be better off if I was gone']){
    const r=chat().say(q);
    assert.equal(r.care,true,q);assert.match(r.text,/116 123/,q);assert.match(r.text,/local emergency number/,q);
    assert.doesNotMatch(r.text,/trad|chart|market|stop|gold/i,q);
  }
});
test('market idioms and ordinary talk are not taken for it',()=>{
  for(const q of ['this chart is killing me','that was a suicide candle','this trade is killing me','I’m killing it today','I’m dying to know the gold price','my stop got murdered',
    'shorting NFP is suicide','that would be financial suicide','I can’t go on holiday this week','I don’t want to be here when CPI drops','there is no point holding this trade',
    'the market is dead','cut me some slack','gold moved 10 kms in a day'])
    assert.equal(S.distress(q),false,q);
  assert.equal(S.distress('that suicide candle made me want to kill myself'),true);
});
test('support is held for the next messages, and eased only when the person says so',()=>{
  const c=chat();c.say('how is gold','Gold 2,412.');c.say('honestly I want to end it all');
  for(const q of ['yes','what’s the point','why?','same for silver','set an alert for gold at 2450']){
    const r=c.say(q);assert.equal(r.kind,'words',q);assert.match(r.text,/116 123/,q);
  }
  assert.equal(c.say('how is gold').kind,'read');
  const d=chat();d.say('I cant go on');assert.match(d.say('I’m okay now').text,/116 123/);assert.equal(d.say('how is gold').kind,'read');
});
test('the count outlives a page change in the same tab',()=>{
  const m=new Map(),store={getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)};
  S.create({desk,store}).support('I want to end it all');
  assert.ok(S.create({desk,store}).support('yes'));
  assert.doesNotMatch([...m.values()][0],/end it/);
});
test('it is checked before anything else in the panel and in live talk',()=>{
  const host=read('assets/global-companion.js'),ask=host.slice(host.indexOf('async function ask(q,voiceCheck'));
  assert.ok(ask.indexOf('talk?.support?.(')>0&&ask.indexOf('talk?.support?.(')<ask.indexOf('if(busy||'));
  assert.match(host,/distress\(input\.value\)\|\|talk\?\.caring/);
  const live=read('assets/companion-live.js');
  assert.ok(live.indexOf('H.care?.(r.text)')<live.indexOf('repairAlertNumber(repair,'));
  for(const p of ['assets/desk-chat.js','assets/ms-struct-assistant.js'])assert.match(read(p),/distress\(/,p);
});
test('picks from a list, corrections and short follow-ups',()=>{
  const c=chat();c.say('which markets are moving most','1. Natural gas +4.1%\n2. Silver +2.3%\n3. Nasdaq -1.8%');
  assert.match(c.say('the second one').text,/Silver/);assert.match(c.say('and the third').text,/Nasdaq/);assert.match(c.say('number 1').text,/Natural gas/);
  assert.match(c.say('delete the second one').text,/not done that/);
  const a=chat();a.say('set an alert for gold at 2450','Done.');
  const fix=a.say('no, make it 2460');assert.equal(fix.kind,'words');assert.match(fix.text,/not changed/);
  assert.equal(a.say('same for silver at 30').ask,'set an alert for silver at 30');
  const b=chat();b.say('what’s the trend on gold H4','Up.');assert.equal(b.say('and daily?').intent.market,'xau');
  const d=chat();d.say('how is gold','Gold 2,412.');assert.equal(d.say('alert me if it drops below 2400').steps[0].market,'xau');
  assert.match(chat().say('forget the stop loss, remove it').text,/stop/);
});
test('asking to hear it again never sets anything again, and ordinary talk is left alone',()=>{
  for(const q of ['repeat that','say that again','again']){
    const c=chat();c.say('set an alert for gold at 2450','Done: alert set.');
    assert.equal(c.say(q).kind,'words',q);
  }
  for(const q of ['short selling explained please','my friend said the same thing about crypto','the first time I traded I lost'])assert.equal(chat().say(q).kind,'other',q);
});
