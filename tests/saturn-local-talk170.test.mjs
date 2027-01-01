import test from 'node:test';
import assert from 'node:assert/strict';
import talk from '../assets/saturn-talk.js';
import desk from '../assets/pet-desk.js';

function fixture(){
 let at=1000;
 const t=talk.create({desk,now:()=>at,store:{setItem(){assert.fail('comparison must not persist');}}});
 function read(market,intent){
  t.hear();t.did((market==='xau'?'gold':'silver')+' '+intent+' private phrase','read',{market,intent});
  at+=1000;
 }
 read('xau','price');read('xau','trend');read('xag','price');read('xag','levels');read('xau','trend');
 const ask=q=>{t.hear();return t.rewrite(q);};
 const say=q=>{
  const answer=ask(q);
  assert.ok(answer?.text&&!answer.ask,q);
  assert.doesNotMatch(answer.text,/private phrase/);
  return answer.text;
 };
 const compare=()=>say('compare our recent checks for gold and silver');
 return {ask,say,compare,t,read,advance:n=>at+=n};
}

test('compare actual checks by topic, counting repeats separately',()=>{
 const p=fixture();
 assert.match(p.compare(),/Both • price.*Only for gold • trend.*Only for silver • levels/);
 assert.match(p.say('how many checks for each?'),/gold had 3 checks across 2 topics.*silver had 2 checks across 2 topics/);
 assert.match(p.say('what did we check for both?'),/both markets • price/);
 assert.match(p.say('only for the second market?'),/silver • levels/);
 assert.match(p.say('what about trend?'),/gold • 2 for trend.*silver • 0 for trend/);
 assert.match(p.say('preview the missing one'),/trend on silver/);
 assert.equal(p.ask('check the missing one').ask,'trend on silver');
});

test('unresolved gaps stay conversational and use the selected side',()=>{
 const p=fixture();p.compare();
 assert.match(p.say('check the missing one'),/Which missing check.*levels for gold.*trend for silver/);
 assert.match(p.say('show me the gaps on the first market'),/gold • levels/);
 assert.match(p.say('check the missing one？'),/No fresh reading/);
 assert.equal(p.ask('check the missing one').ask,'levels for gold');
});

test('do not invent gaps or accept duplicate markets',()=>{
 const p=fixture();
 assert.match(p.say('compare my readings on gold and gold'),/two different markets/);
 p.compare();
 assert.match(p.say('check missing news'),/No matching gap/);
 assert.match(p.say('check missing price'),/No matching gap/);
 assert.match(p.say('check missing trend for silver and open a trade'),/Choose gold or silver/);
 assert.match(p.say('cancel this reading comparison'),/dropped/);
 assert.ok(!p.ask('check the missing trend')?.ask);
});

test('selection cannot outlive its oldest supporting reading or conversation',()=>{
 const p=fixture();p.compare();
 p.advance(295000);
 assert.match(p.say('check the missing trend'),/comparison has expired/);
 p.compare();p.t.reset();
 assert.match(p.compare(),/no recent single-market/);
});
