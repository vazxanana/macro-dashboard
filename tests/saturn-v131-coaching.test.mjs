import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const Coach=createRequire(import.meta.url)('../assets/saturn-coach.js');

function setup(u='amy',map=new Map()){
 let now=Date.UTC(2026,11,29,12);
 const c=Coach.create({u,store:()=>({getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,String(v)),removeItem:k=>map.delete(k)}),now:()=>now});
 // the page calls heard() on every message before turn()
 const say=(t,ctx)=>{c.heard(t);return c.turn(t,ctx)?.text??null;};
 const rec=()=>JSON.parse(map.get('aureum.saturn.coach.v1:'+u)||'{"items":[]}');
 return {c,say,map,rec,texts:()=>rec().items.map(i=>i.text),next:ms=>now+=ms,time:()=>now};
}
const three=()=>{const p=setup();for(const t of ['I chase entries','I revenge trade after a loss','I move my stop away'])p.say('remember that '+t);return p;};
const loss=p=>({session:{on:true,plan:{},n:1,open:{},closed:[{mine:true,net:-5,closedAt:p.time()-60000}]}});

test('forget, said many ways, removes the right line and only it',()=>{
 for(const q of ['please forget what I told you about revenge','can you forget that I revenge trade','forget about revenge trading','forget revenge trading',
  'erase the revenge one','could you delete number 2 please','take number 2 off your list','stop remembering the revenge thing','forget the second one','clear my revenge trading habit','remove #2']){
  const p=three();p.say('what do you know about me');
  let out=p.say(q)||'';if(/Should I forget/.test(out))out=p.say('yes');
  assert.match(out,/Forgotten/,q);assert.deepEqual(p.texts(),['I chase entries','I move my stop away'],q);
 }
});

test('forgetting several asks first, and no keeps them',()=>{
 const p=three();
 assert.match(p.say('forget all my mistakes'),/3 lines/);p.say('no');assert.equal(p.texts().length,3);
 p.say('delete all of my habits');assert.match(p.say('yes'),/Forgotten: 3 lines/);assert.equal(p.texts().length,0);
});

test('a forget that names nothing says so, and screen words are left alone',()=>{
 const p=three();
 assert.match(p.say('forget number 9'),/no number 9/i);
 assert.match(p.say('forget what you know about my journalling'),/nothing was removed/);
 for(const q of ['remove the RSI','delete the alert','drop the stop','clear all drawings','remove the last one','forget the gold line','delete the 2650 level','stop tracking gold','focus on the chart'])
  assert.equal(p.say(q),null,q);
 assert.equal(p.texts().length,3);
});

test('"I no longer do it" asks before anything is removed',()=>{
 const p=three();
 assert.match(p.say("I don't chase entries any more"),/Should I forget/);assert.equal(p.texts().length,3);
 assert.match(p.say('yes'),/Forgotten: “I chase entries”/);
});

test('everything can be forgotten in other words, only after a yes',()=>{
 for(const q of ['forget all you know about me','delete everything you have saved about me','wipe everything about me','please reset your memory','can you forget everything']){
  const p=three();assert.match(p.say(q)||'',/cannot be undone/,q);assert.equal(p.texts().length,3);
  p.say('yes please');assert.equal(p.map.size,0,q);
 }
});

test('the view shows the lines and how the coach behaves',()=>{
 const p=three();p.say('remind me once a week');p.say('focus on number 2');
 const out=p.say('can you show me everything you have saved about me');
 assert.match(out,/chase entries/);assert.match(out,/once a week; focus on “I revenge trade after a loss”/);
 assert.match(p.say('how do you coach me'),/once a week/);
});

test('frequency the member chose is kept',()=>{
 const p=three();assert.match(p.say('remind me less often'),/once every 3 days/);
 assert.match(p.c.suggest(loss(p)),/Reminder/);
 for(const d of [1,2]){p.next(864e5);assert.equal(p.c.suggest(loss(p)),'',String(d));}
 p.next(864e5);assert.match(p.c.suggest(loss(p)),/Reminder/);
});

test('focus picks what is coached and reminded, until cleared',()=>{
 const p=three();assert.match(p.say('focus on my stop'),/Focus set: “I move my stop away”/);
 assert.match(p.say('coach me'),/move my stop/);
 assert.equal(p.c.suggest(loss(p)),'');
 assert.match(p.say('clear my focus'),/No single focus/);
 assert.match(p.c.suggest(loss(p)),/Reminder/);
});

test('what is only inferred from feedback changes nothing without a yes',()=>{
 const p=three();p.c.suggest(loss(p));
 assert.match(p.say('too often'),/Should I remind you/);assert.equal(p.rec().every,1);
 p.say('no');assert.equal(p.rec().every,1);
 p.say('coach me');p.say('that helped');p.say('coach me');
 assert.match(p.say('that helped'),/your focus\?/);assert.equal(p.rec().focus,0);
 p.say('yes');assert.ok(p.rec().focus);
});

test('reset brings the style back and keeps the lines',()=>{
 const p=three();p.say('remind me weekly');p.say('focus on number 1');
 assert.match(p.say('reset coaching style'),/once a day; focus none/);assert.equal(p.texts().length,3);
});

test('more ways of naming a mistake are asked about, never saved outright',()=>{
 for(const q of ['my biggest weakness is revenge trading','one of my bad habits is chasing entries','I have trouble waiting for confirmation',"lately I've been overtrading",'I find it hard not to move my stop','I revenge trade after a loss']){
  const p=setup();assert.match(p.say(q)||'',/Should I remember/,q);assert.equal(p.texts().length,0,q);
  p.say('yes, save it');assert.equal(p.texts().length,1,q);
 }
 const p=setup();assert.equal(p.say("I've been journaling every day"),null);
 p.say('my biggest weakness is moving my stop');p.say('yes');assert.equal(p.texts()[0],'moving my stop');
 assert.match(setup().say('forget about chasing'),/nothing was removed/);
});

test('one member never sees or forgets another’s lines',()=>{
 const map=new Map(),a=setup('amy',map),b=setup('bob',map);
 a.say('remember that I chase entries');a.say('remind me weekly');
 assert.match(b.say('what do you know about me'),/Nothing yet/);
 assert.match(b.say('forget number 1'),/nothing to remove/);assert.equal(b.say('focus on number 1'),null);
 b.say('forget everything about me');b.say('yes');
 assert.equal(a.texts().length,1);assert.equal(a.rec().every,7);
});

test('a delete that does not name the saved lines asks first',()=>{
 for(const q of ['forget it','forget that','erase the revenge one','forget revenge trading','forget the second one','remove the stop one','forget the stop line',"that's not true any more"]){
  const p=three();p.say('what do you know about me');p.say('coach me on '+(q.includes('stop')?'my stop':'revenge'));p.say('show nasdaq');
  assert.match(p.say(q)||'',/Should I forget/,q);assert.equal(p.texts().length,3,q);
  p.say('no');assert.equal(p.texts().length,3,q);
 }
 const p=three();p.say('coach me on my stop');
 for(const q of ['remove the stop loss line','remove the stop line','delete the stop line','take the stop line off'])assert.equal(p.say(q),null,q);
 assert.equal(p.texts().length,3);
});

test('what is hard to do is not saved inverted',()=>{
 for(const [q,text] of [['I find it hard not to move my stop','move my stop'],['I find it hard to wait for confirmation','finding it hard to wait for confirmation'],
  ['I have trouble not chasing entries','chasing entries'],['I have trouble waiting for confirmation','trouble waiting for confirmation'],['I struggle to wait for confirmation','struggling to wait for confirmation']]){
  const p=setup();p.say(q);p.say('yes');assert.deepEqual(p.texts(),[text],q);
 }
});
