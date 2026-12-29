import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
const Coach=createRequire(import.meta.url)('../assets/saturn-coach.js');

function setup(extra={},u='amy',map=new Map()){
 let now=Date.UTC(2026,11,29,12);
 const store={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,String(v)),removeItem:k=>map.delete(k)};
 const c=Coach.create({u,store:()=>store,now:()=>now,...extra});
 const ask=(t,ctx)=>c.turn(t,ctx)?.text??null;
 return {c,ask,map,next:ms=>now+=ms,time:()=>now};
}
const session=(over={})=>({on:true,at:0,plan:{},n:0,open:{},closed:[],...over});
const held=map=>JSON.parse(map.get('aureum.saturn.coach.v1:amy')||'{"items":[]}').items;

test('nothing is kept from a passing remark until the person says yes',()=>{
 const p=setup();
 assert.match(p.ask('I keep chasing entries'),/Should I remember/);
 assert.equal(held(p.map).length,0);
 assert.match(p.ask('no'),/did not keep/);
 assert.equal(p.ask('yes'),null);
 p.ask('I always move my stop when it gets close');
 assert.match(p.ask('yes'),/Kept as a recurring mistake/);
 assert.equal(held(p.map).length,1);
});

test('a later message withdraws the question, and a correction rewords it',()=>{
 const p=setup();
 p.ask('I tend to overtrade on Fridays');p.c.heard('what is the gold price');
 assert.equal(p.ask('yes'),null);
 p.ask('I keep chasing');
 assert.match(p.ask('actually chasing breakouts on gold'),/chasing breakouts on gold/);
 p.ask('yes');assert.equal(held(p.map)[0].text,'chasing breakouts on gold');
});

test('ordinary talk is left to the rest of the companion',()=>{
 const p=setup();
 for(const q of ['I keep getting a blank chart','I want to buy gold, stop five','how am i doing today','forget that','yes','that helped','remember gold 15m','remember that I prefer dark mode','delete number 1','what is the trend on gold','my limit is three trades'])
  assert.equal(p.ask(q),null,q);
});

test('the person can see, change, forget one, and forget all after confirming',()=>{
 const p=setup();
 p.ask('remember that I revenge trade after a loss');p.ask('my goal is to journal every trade');p.ask('yes');
 assert.match(p.ask('what do you know about me'),/1\. recurring mistake[\s\S]*2\. goal/);
 assert.match(p.ask('change number 2 to journal the same day'),/Changed/);
 assert.match(p.ask('forget the mistake about revenge'),/Forgotten/);
 assert.equal(held(p.map).length,1);
 assert.match(p.ask('forget everything about me'),/cannot be undone/);
 assert.equal(held(p.map).length,1);
 assert.match(p.ask('yes'),/I forgot/);
 assert.equal(p.map.size,0);
});

test('undo belongs to the coach only straight after its own change',()=>{
 const p=setup();p.ask('remember that I chase entries');p.c.heard('show nasdaq');
 assert.equal(p.ask('undo'),null);assert.equal(held(p.map).length,1);
});

test('paused memory keeps, counts and says nothing',()=>{
 const p=setup();p.ask('remember that I chase entries');
 p.ask('pause your memory');
 assert.match(p.ask('remember that I move my stop'),/paused/);
 assert.match(p.ask('I chased again today'),/paused/);
 assert.equal(p.ask('I keep moving my stop'),null);
 assert.equal(p.c.suggest({session:session()}),'');
 assert.equal(held(p.map)[0].days.length,0);
 p.ask('resume memory');assert.match(p.ask('I chased again today'),/1 day /);
});

test('days are counted once, undone on request, and a bot or a protective stop move is not counted',()=>{
 const p=setup();p.ask('remember that I move my stop away');
 assert.match(p.ask('I moved my stop again today'),/1 day /);
 assert.match(p.ask('I moved my stop again today'),/already counted/);
 p.ask('undo that');assert.equal(held(p.map)[0].days.length,0);
 assert.equal(p.ask('the bot moved my stop again today'),null);
 assert.equal(p.ask('I moved my stop to breakeven today'),null);
 assert.match(p.ask("I didn't move my stop today"),/held/);
 assert.equal(held(p.map)[0].days.length,0);
});

test('one proactive message a day, only when it fits, and it says why',()=>{
 const p=setup();p.ask('remember that I revenge trade after a loss');
 assert.equal(p.c.suggest({}),'');
 const loss=session({n:1,closed:[{mine:true,net:-5,closedAt:p.time()-60000}]});
 const note=p.c.suggest({session:loss});
 assert.match(note,/revenge trade[\s\S]*Why now: your last trade closed at a loss/);
 assert.match(p.ask('why did you say that'),/you told me on 29 Dec/i);
 assert.equal(p.c.suggest({session:loss}),'');
 p.next(864e5);
 const botOnly=session({n:0,closed:[{mine:false,net:-5,closedAt:p.time()-60000}]});
 assert.doesNotMatch(p.c.suggest({session:botOnly}),/last trade/);
 p.next(864e5);p.ask('stop reminders');
 assert.equal(p.c.suggest({session:session({closed:[{mine:true,net:-5,closedAt:p.time()-60000}]})}),'');
});

test('the named market on the screen is context too',()=>{
 const p=setup();p.ask('remember that I chase gold breakouts');
 assert.equal(p.c.suggest({market:'eurusd'}),'');
 assert.match(p.c.suggest({market:'xau'}),/the chart you are on/);
});

test('what is seen in the own trades is asked about, never written, and a no is remembered',()=>{
 const p=setup();const over=session({n:4,plan:{trades:3}});
 assert.match(p.c.suggest({session:over}),/Should I remember “going over my trade limit”/);
 assert.equal(held(p.map).length,0);
 p.ask('no');p.next(864e5);
 assert.doesNotMatch(p.c.suggest({session:over}),/Should I remember/);
 const q=setup();q.c.suggest({session:over});q.ask('yes');
 assert.equal(held(q.map)[0].days.length,1);
});

test('feedback the person gives changes the coaching',()=>{
 const p=setup();p.ask('remember that I chase entries');p.ask('what helps is waiting for the close');
 assert.match(p.ask('coach me'),/What you said helps: waiting for the close/);
 p.ask('be shorter');p.ask('be more direct');
 const short=p.ask('coach me');
 assert.match(short,/Do this: waiting for the close/);assert.doesNotMatch(short,/last 14/);
 assert.match(p.ask("that didn't help"),/One more/);
 p.ask('coach me');assert.match(p.ask('not helpful'),/Should I stop bringing up/);
 assert.match(p.ask('yes'),/will not bring up/);
 assert.equal(p.c.suggest({session:session({closed:[{mine:true,net:-1,closedAt:p.time()-1000}]})}),'');
});

test('coaching never assumes a mistake the person did not report',()=>{
 const p=setup();
 assert.match(p.ask('coach me'),/have not told me/);
 assert.match(p.ask('help me stop overtrading'),/will not assume/);
});

test('each account has its own memory, and the older learning is listed and cleared with it',()=>{
 const map=new Map();let cleared=0;
 const a=setup({other:()=>['goal • wait'],forgetOther:()=>{cleared++;return true;}},'owner',map),b=setup({},'bob',map);
 a.ask('remember that I chase entries');
 assert.match(b.ask('what do you know about me'),/Nothing yet/);
 assert.match(a.ask('what do you know about me'),/chase entries[\s\S]*goal • wait/);
 a.ask('forget everything');a.ask('yes');assert.equal(cleared,1);
});

test('the page loads the module and hands it each message',()=>{
 const read=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8');
 assert.match(read('scripts/pwa.mjs'),/assets\/saturn-coach\.js/);
 const g=read('assets/global-companion.js');
 assert.match(g,/'saturn-planner','saturn-talk','saturn-coach'/);
 assert.match(g,/coach\?\.turn\(q,coachContext\(\)\)/);
 assert.match(g,/coach\.suggest\(coachContext\(\)\)/);
});

// the page calls heard() on every message before turn()
const talk=p=>t=>{p.c.heard(t);return p.ask(t);};

test('a stated goal asks first; saying remember saves it',()=>{
 const p=setup(),say=talk(p);
 assert.match(say('my goal is to take two trades a day'),/Should I remember/);
 assert.equal(held(p.map).length,0);
 assert.match(say("don't save that"),/did not keep/);
 assert.match(say('my goal is to journal, remember that'),/Kept as a goal/);
 assert.equal(say('my goal is to blow the account lol'),null);
});

test('"no" or "undo that" straight after a save takes it back',()=>{
 for(const word of ['no',"don't save that",'undo that']){
  const p=setup(),say=talk(p);say('I keep chasing entries');say('yes');say('thanks');
  assert.match(say(word),/Forgotten/,word);assert.equal(held(p.map).length,0,word);
 }
 const p=setup(),say=talk(p);say('remember that I chase entries');say('show nasdaq');
 assert.equal(say('no'),null);assert.equal(held(p.map).length,1);
});

test('everyday wording forgets, corrects and lists',()=>{
 const p=setup(),say=talk(p);
 say('my goal is max 3 trades a day');say('yes');
 assert.match(say('actually make that 2 trades a day'),/max 2 trades a day/);
 say('I have a bad habit of adding to losers');say('yes');
 assert.match(say("what's my goal?"),/max 2 trades/);
 assert.match(say('what are my habits?'),/adding to losers/);
 assert.match(say('forget my goal about meditation'),/nothing was removed/);
 assert.match(say("I've dropped that goal"),/Forgotten: “max 2/);
 say('remember my session is New York');
 assert.match(say("no that's wrong, I trade London not New York"),/session is London/);
 assert.equal(say('delete the alert'),null);assert.equal(say('remove the gold one'),null);
});

test('stopping the coach names what stays on, and a broken goal is logged',()=>{
 const p=setup(),say=talk(p);say('remember that my goal is no trades after 3pm');
 assert.match(say('I broke it today, took one at 4pm'),/Noted for today/);
 assert.match(say('how am I doing on my goal?'),/broken 1/);
 assert.match(say('stop nagging me'),/Session warnings have their own switches/);
 assert.match(say('keep it short'),/short/);
});
