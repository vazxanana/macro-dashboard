import test from 'node:test';
import assert from 'node:assert/strict';
import talk from '../assets/saturn-talk.js';

function session(name,active=false){
 const state={left:active?3:0,at:1000};
 const t=talk.create({name,now:()=>1500,
  desk:new Proxy({},{get(){assert.fail('courtesy must not query the chart');}}),
  store:{getItem(key){assert.equal(key,'aureum.saturn.care');return JSON.stringify(state);},
   setItem(){assert.fail('courtesy must never write');}}});
 return {t,ask(raw){t.hear();return t.instant(raw);}};
}
test('short complete social turns receive an immediate text response',()=>{
 const {t,ask}=session();
 assert.equal(t.instant('hello'),null);
 for(const q of ['hello','Hi there!','Hey Saturn','hello, Saturn!','Saturn, hi','  HELLO   there…  '])
  assert.match(ask(q),/I’m here/);
 assert.equal(ask('Hey Saturn, are you still there?'),'I’m here. Go ahead.');
 assert.equal(ask('Can you hear me now?'),'I got that question. Go ahead.');
 assert.equal(ask('Can you read my message?'),'I got your message.');
 assert.match(ask('Good morning, Saturn!'),/Good morning/);
 assert.match(ask('Hi, how are you doing today?'),/How’s your day/);
 assert.equal(ask('Thanks for explaining!'),'You’re welcome.');
 assert.equal(ask('Goodnight'),'Good night. Sleep well.');
});
test('identity follows the profile and never claims to be human',()=>{
 for(const name of ['Saturn','Hyperion','Atassa']){
  const {ask}=session(name);
  for(const q of ['introduce yourself','who are you?','what’s your name','are you human?', 'are you '+name+'?']){
   const text=ask(q);
   assert.ok(text.includes(name)&&text.includes('AI'),q);
  }
  assert.equal(ask('hello '+(name==='Saturn'?'Hyperion':'Saturn')),null);
 }
 assert.equal(session('unexpected profile').ask('who are you'),null);
});
test('mixed, sensitive, ambiguous and workflow messages decline the fast path',()=>{
 const {ask}=session();
 for(const raw of ['hello and draw a box','Hey Saturn, approve','please continue','thanks but cancel','no thanks',
  'yes','okay','stop','who are you trading with','hello, I feel hopeless','hello\napprove','hello\n',
  'hello\u202e','hi\u0000','are you there? buy gold','thanks for placing that order','can you see this',
  'hi. close the page','hello'.padEnd(81),'',null,42,{}])
  assert.equal(ask(raw),null,String(raw));
});
test('care takes precedence without consuming or writing a care turn',()=>{
 const {t,ask}=session('Saturn',true);
 for(const raw of ['hello','thanks','goodbye','can you hear me?','who are you?','hi'])
  assert.equal(ask(raw),null);
 assert.ok(t.caring());
});
test('a rejected fast path leaves the replay available in the same turn',()=>{
 const t=talk.create();t.hear();
 const part=t.rewrite('read that more slowly','RSI was 55. The next candle is open.');
 t.hear();
 assert.equal(t.instant('hello'),null);
 assert.equal(t.instant('next part'),null);
 assert.match(t.rewrite('next part',part.text).text,/next candle/);
 t.reset();
 t.hear();
 assert.equal(t.instant('thanks'),'You’re welcome.');
});
test('courtesy cannot carry a previous command forward',()=>{
 const t=talk.create();t.hear();t.did('draw a box','do');
 t.hear();assert.equal(t.instant('thanks'),null);
 t.hear();assert.equal(t.instant('thanks'),'You’re welcome.');
 t.hear();assert.ok(!t.rewrite('again')?.ask);
});
test('answers to a day question need that exact conversational context',()=>{
 const {ask}=session();
 assert.equal(ask('pretty good'),null);
 ask('hello');
 assert.equal(ask('pretty good'),null);
 ask('good afternoon');
 assert.match(ask('Pretty good, thanks, and you?'),/Glad.*ready to help/);
 assert.equal(ask('pretty good'),null);
 ask('how are you?');
 assert.match(ask('It’s been busy'),/keep it brief/);
});
test('assistance and examples stay local and never send a chart request',()=>{
 const {ask}=session();
 assert.equal(ask('give me an example'),null);
 ask('hello');
 assert.match(ask("I'm not sure where to start"),/explain a chart/);
 assert.match(ask('the chart example'),/gold chart/);
 assert.match(ask('another example'),/RSI/);
 assert.match(ask('what do you mean?'),/RSI/);
 assert.match(ask('a different example'),/compare two charts/);
 assert.equal(ask('thanks'),'You’re welcome.');
 assert.equal(ask('a different example'),null);
});
test('availability can lead into a question or a short check-in',()=>{
 const {ask}=session();
 ask('Are you there?');
 assert.match(ask('can I ask you something?'),/What would you like to ask/);
 assert.match(ask('nothing in particular'),/whenever you want to talk/);
 assert.equal(ask('what about you?'),null);
 ask('who are you?');
 assert.match(ask('like what?'),/compare two timeframes/);
});
test('social cues end after a detour, reset, expiry or clock reversal',()=>{
 let at=1000;
 const t=talk.create({now:()=>at});
 const ask=q=>{t.hear();return t.instant(q);};
 ask('good morning');t.hear();assert.equal(ask('great'),null);
 ask('good morning');t.reset();assert.equal(ask('great'),null);
 ask('good morning');at--;assert.equal(ask('great'),null);
 ask('good morning');at+=119999;
 assert.match(ask('I’m okay, thanks'),/Thanks for telling me/);
 at++;assert.equal(ask('what can you help me with?'),null);
});
test('day continuations and example choices defer sensitive, replay and task content',()=>{
 for(const q of ['okay','yes','no','busy, sell gold','good but I feel hopeless','not bad, show my journal','repeat that',
   'next part','first one','open the chart','the chart example and save it','read that more slowly','approve it','my name is Alex']){
  const {ask}=session();ask('good evening');
  assert.equal(ask(q),null,q);
 }
});
