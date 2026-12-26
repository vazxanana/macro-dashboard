import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const T=createRequire(import.meta.url)('../assets/pet-tasks.js');
function setup(){
  const storage=()=>{const data=new Map();return {getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k),data};};
  const disk=storage(), tab=storage();
  let now=Date.parse('2026-12-22T07:50Z');
  const open=(u='owner',s=tab)=>T.brain(u,()=>disk,()=>s,()=>now);
  return {b:open(),open,disk,tab,advance:m=>now+=60000*m};
}
test('only explicit preferences persist and opening the usual chart is a normal task',()=>{
  const {b,open,disk}=setup();
  assert.equal(b.respond('I trade gold 15m'),null);
  assert.equal(disk.data.size,0);
  b.respond('remember gold 15m');
  assert.deepEqual(open().respond('open my usual chart').steps,T.plan('open gold 15m'));
  assert.match(open('other').respond('show memory').text,/none/);
  assert.match(b.respond('remember gold and silver 15m').text,/one market/);
  assert.match(b.respond('show memory').text,/Gold 15m/);
  b.respond('forget my preferences');
  assert.equal(disk.data.size,0);
});
test('same question for another symbol, explicit chart, and manual chart change',()=>{
  const {b,open}=setup();
  b.remember({intent:'trend',market:'xau',private:'secret'},'EUR/USD');
  assert.deepEqual(open().respond('and silver?', 'EUR/USD').ask,{intent:'trend',market:'xag'});
  assert.equal(b.respond('levels?', 'EUR/USD').ask.market,'xau');
  assert.equal(b.respond('levels on this chart?', 'EUR/USD').ask.market,'eurusd');
  assert.equal(b.respond('levels?', 'silver').ask.market,'xag');
  assert.equal(b.respond('buy gold now'),null);
  assert.equal(b.respond('what about CPI?'),null);
});
test('context expires, resets and never serializes private fields',()=>{
  const {b,advance,tab,disk}=setup();
  b.remember({market:'xau',intent:'trend',account:123456,notes:'secret'});
  assert.doesNotMatch([...tab.data.values()].join(),/123456|secret/);
  assert.equal(disk.data.size,0);
  advance(30);
  assert.match(b.respond('where were we?').text,/No recent/);
  b.remember({market:'xau',intent:'levels'});
  b.remember(null);
  assert.equal(tab.data.size,0);
  b.remember({market:'xau',intent:'size',account:123456});
  assert.equal(tab.data.size,0);
  assert.equal(b.respond('news'),null);
});
test('opt-in reminder uses the session clock, avoids repeat on reload and can be stopped',()=>{
  const {b,open,advance}=setup();
  assert.equal(b.nudge(),undefined);
  b.respond('remember gold 15m');
  b.respond('give me a London heads-up');
  advance(-6);
  assert.equal(b.nudge(),undefined);
  advance(6);
  assert.match(b.nudge(),/London opens in 10 minutes.*Gold 15m/);
  assert.equal(open().nudge(),undefined);
  advance(1440);
  assert.match(b.nudge(),/London/);
  b.respond('stop session heads-ups');
  advance(1440);
  assert.equal(open().nudge(),undefined);
});
test('blocked storage never falsely confirms saving and invalid data is ignored',()=>{
  const bad=()=>{throw Error('blocked')};
  const b=T.brain('owner',bad,bad,Date.now);
  assert.match(b.respond('remember gold 15m').text,/couldn’t save/);
  const {disk,open}=setup();
  disk.setItem('aureum.saturn.focus.v1:owner','{"market":"__proto__","frame":"5m","city":"bad"}');
  assert.equal(open().nudge(),undefined);
  assert.match(open().respond('show memory').text,/none/);
});
test('chart habits require opt-in and three different days, then age out',()=>{
  const {b,advance,open}=setup();
  const chart=T.plan('open gold 15m');
  b.observe(chart);
  b.respond('learn my habits');
  for(let i=0;i<8;i++)b.observe(chart);
  advance(1440);b.observe(chart);
  assert.doesNotMatch(b.respond('show habits').text,/Gold/);
  advance(1440);open().observe(chart);
  assert.match(b.respond('show habits').text,/Gold 15m on 3 days/);
  assert.match(b.respond('show memory').text,/preference: none/);
  b.respond('pause learning');
  advance(1440);b.observe(chart);
  assert.match(b.respond('show habits').text,/3 days/);
  advance(30*1440);
  assert.doesNotMatch(b.respond('show habits').text,/Gold/);
});
test('goals survive reloads, respect account boundaries and support prioritizing and completion',()=>{
  const {b,open}=setup();
  assert.ok(b.respond('my goal is Review every entry').private);
  b.respond('add goal: Keep a journal');
  b.respond('prioritize goal 2');
  assert.match(open().recap(),/Keep a journal/);
  assert.doesNotMatch(open('other').recap(),/journal/);
  b.respond('complete goal 1');
  assert.match(open().recap(),/Review every entry/);
  assert.doesNotMatch(open().respond('show goals').text,/Keep a journal/);
  b.respond('remove goal 1');
  assert.equal(b.recap(),'');
});
test('manual mistakes are dated, case-insensitive and counted once per day',()=>{
  const {b,advance}=setup();
  b.respond('log mistake: Chasing entries');
  b.respond('log mistake chasing entries');
  assert.equal(b.recap(),'');
  advance(1440);b.respond('log mistake chasing entries');
  assert.match(b.recap(),/Chasing entries.*2 days/);
  assert.match(b.respond('show mistakes').text,/2026-12-22, 2026-12-23/);
  b.respond('forget mistakes');
  assert.equal(b.recap(),'');
});
test('real session watcher excludes bots, pre-session positions, losses and repeated polls',()=>{
  const S=createRequire(import.meta.url)('../assets/companion-session.js');
  const {b,advance,disk}=setup();
  const dayRun=at=>{
    const s=S.fresh(at,{trades:1});
    const pos=(id,offset=1)=>({id,symbol:'XAUUSD',openedAt:new Date(at+offset).toISOString(),pnl:-5});
    const poll=positions=>S.watch(s,[{id:'private-account',balance:123456,positions}],at+5000,b.overLimit);
    const one=[pos(1,-10000),{...pos(2),bot:true},pos(3)];
    poll(one);poll(one);
    assert.equal(s.n,1);
    const two=[...one,pos(4)];poll(two);poll(two);
  };
  const at=Date.parse('2026-12-22T07:50Z');
  dayRun(at);
  assert.doesNotMatch(b.respond('show mistakes').text,/2 vs 1/);
  b.respond('learn my habits');
  dayRun(at);dayRun(at);
  assert.equal(b.recap(),'');
  advance(1440);dayRun(at+86400000);
  assert.match(b.recap(),/trade count on 2 days/);
  assert.match(b.respond('show mistakes').text,/2026-12-23 \(2 vs 1\)/);
  assert.doesNotMatch([...disk.data.values()].join(),/private-account|123456|XAUUSD|pnl/);
  b.respond('forget all learning');
  assert.equal(b.recap(),'');
  assert.equal(disk.data.size,0);
});
test('storage failures are reported and goal data stays separate from V1',()=>{
  const failed=()=>{throw Error('blocked')};
  assert.match(T.brain('owner',failed,failed,Date.now).respond('add goal journal').text,/couldn’t save/);
  const {b}=setup();
  b.respond('remember gold 15m');b.respond('add goal Journal');
  b.respond('forget all learning');
  assert.match(b.respond('show memory').text,/Gold 15m/);
});
test('check-ins require opt-in, stay silent on pause and never guess a mood',()=>{
  const {b,advance,open}=setup();
  assert.equal(b.checkIn(),'');
  assert.match(b.respond('enable check-ins').text,/learn my habits/);
  b.respond('learn my habits');
  assert.equal(b.checkIn(),'');
  b.respond('enable check-ins');
  assert.match(b.checkIn(),/apparent loss/);
  assert.equal(open().checkIn(),'');
  b.respond('skip check-in');
  assert.match(b.respond('show check-ins').text,/No feelings/);
  advance(1440);b.respond('pause learning');
  assert.equal(b.checkIn(),'');
  b.respond('resume learning');assert.ok(b.checkIn());
  assert.equal(open('other').checkIn(),'');
  b.respond('stop check-ins');advance(1440);assert.equal(b.checkIn(),'');
});
test('feedback snoozes prompts for a week and changes the next prompt across reloads',()=>{
  const {b,open,advance}=setup();
  b.respond('learn my habits');b.respond('enable check-ins');b.checkIn();
  assert.match(b.respond('check-in not helpful').text,/seven days/);
  advance(6*1440);assert.equal(open().checkIn(),'');
  advance(1440);assert.match(open().checkIn(),/Quick check-in/);
  b.respond('check-in helpful');advance(1440);assert.match(open().checkIn(),/apparent loss/);
});
test('only user-selected feelings persist, corrections replace the daily label and expire',()=>{
  const {b,advance,open,disk}=setup();
  b.respond('learn my habits');b.respond('enable check-ins');
  b.respond('check-in: rushed');b.respond('check in calm');
  assert.match(b.respond('show check-ins').text,/calm —/);
  assert.doesNotMatch(b.respond('show check-ins').text,/rushed —/);
  b.respond("remove today's check-in");
  assert.match(b.respond('show check-ins').text,/No feelings/);
  for(let i=0;i<3;i++){advance(1440);assert.ok(b.respond('check-in rushed').private);}
  assert.match(open().recap(),/rushed on 3 days/);
  assert.doesNotMatch(open('other').recap(),/rushed/);
  b.respond('check-in my secret reason');
  assert.doesNotMatch([...disk.data.values()].join(),/secret reason/);
  advance(30*1440);assert.equal(open().recap(),'');
  b.respond('add goal Test');b.respond('forget check-ins');
  assert.match(b.respond('show check-ins').text,/off/);
  assert.match(b.recap(),/Test/);
  b.respond('forget all learning');assert.equal(disk.data.size,0);
});
test('watcher needs a new user trade after a same-account estimated loss within ten minutes',()=>{
  const S=createRequire(import.meta.url)('../assets/companion-session.js');
  const at=Date.parse('2026-12-22T07:50Z');
  function run({acc='1',delay=120000,net=-1,mine=true,bot=false,missing=false,win=false}={}){
    const s=S.fresh(at,{}), opened=at+60000+delay;
    s.closed.push({id:1,acc,closedAt:at+60000,net,mine});
    if(win)s.closed.push({id:2,acc,closedAt:at+65000,net:1,mine});
    const p={id:3,symbol:'XAUUSD',side:'buy',sl:123,bot,openedAt:missing?undefined:new Date(opened).toISOString()};
    const poll=t=>S.watch(s,[{id:'1',balance:10000,positions:[p]}],t,null,()=>'CHECK');
    poll(opened);return [...poll(opened+4000),...poll(opened+6000)].join(' ');
  }
  assert.equal(run().split('CHECK').length,2);
  for(const flags of [{acc:'2'},{delay:-10000},{delay:600000},{net:2},{mine:false},{bot:true},{missing:true},{win:true}]){
    assert.doesNotMatch(run(flags),/CHECK|winning it back/);
  }
});
