import {test} from 'node:test';
import assert from 'node:assert/strict';
import coach from '../assets/saturn-coach.js';

const question='what patterns do you see in my mistakes?';
function setup(){
 const map=new Map();
 let writes=0,now=Date.UTC(2026,1,1,12);
 const store=()=>({
   getItem:k=>map.get(k)??null,
   setItem(k,v){writes++;map.set(k,v);},
   removeItem(k){writes++;map.delete(k);}
 });
 const open=()=>coach.create({u:'member',store,now:()=>now});
 let c=open();
 function ask(q){c.heard(q);return c.turn(q,{})?.text;}
 ask('I keep chasing entries');
 assert.match(ask('yes'),/Kept as a recurring mistake/i);
 return {
  ask,
  suggest:(session={n:0})=>c.suggest({session}),
  advance:days=>now+=days*86400000,
  reopen(){c=open();},
  report(){
   const before=writes;
   const answer=ask(question);
   assert.equal(writes,before,'a report must not touch stored memory');
   assert.ok(answer,'coach should answer the pattern question');
   return answer;
  }
 };
}

test('two reports today do not establish a repeated pattern',()=>{
 const p=setup();
 assert.match(p.ask('I did it again'),/noted for today/i);
 assert.match(p.ask('same mistake again'),/already counted/i);
 const answer=p.report();
 assert.match(answer,/no repeat|not enough|only one|at least two|no .*pattern|not .*repeat|haven.t .*repeat|fewer than two/i);
 assert.doesNotMatch(answer,/chasing entries.{0,50}2 days/i);
});

test('the latest seven days and the previous seven are counted separately',()=>{
 const p=setup();
 p.ask('I did it again'); // day -14, outside both windows
 p.advance(7);p.ask('I did it again'); // day -7, previous window
 p.advance(1);p.ask('I did it again'); // day -6, current window
 p.advance(6);p.ask('I did it again'); // today
 p.ask('same mistake again');
 p.reopen();
 const answer=p.report();
 assert.match(answer,/chasing entries/i);
 assert.match(answer,/2 (?:distinct )?days/i);
 assert.match(answer,/last (?:7|seven) days|past (?:7|seven) days/i);
 assert.match(answer,/(?:previous|prior|before|preceding).{0,40}\b1\b|\b1\b.{0,40}(?:previous|prior|before|preceding)/i);
 assert.match(p.ask('forget my mistake about chasing entries'),/forgotten/i);
 assert.doesNotMatch(p.report(),/chasing entries/i);
 p.reopen();
 assert.doesNotMatch(p.report(),/chasing entries/i);
});
test('session reminders explain repeated reports and respect daily limits',()=>{
 const p=setup();
 p.ask('I did it again');assert.equal(p.suggest(),'');
 p.advance(1);p.ask('I did it again');
 assert.match(p.suggest(),/chasing entries[\s\S]*2 days in the last 7 days/i);
 assert.equal(p.suggest(),'');
 assert.match(p.ask('why did you say that'),/2 days in the last 7 days/i);
 p.advance(1);p.ask('I did not chase today');
 assert.equal(p.suggest(),'');
 p.advance(1);p.ask('stop reminders');assert.equal(p.suggest(),'');
});
test('weekly progress distinguishes avoidance from a slip',()=>{
 const p=setup();p.ask('I did it again');p.advance(1);p.ask('I did not chase today');
 assert.match(p.ask('how am I doing this week?'),/happened 1 against 0, held 1 against 0/);
});
test('active session evidence takes priority over a generic recurring reminder',()=>{
 const p=setup();
 p.ask('I did it again');p.advance(1);p.ask('I did it again');
 p.ask('I keep moving my stop');p.ask('yes');
 const reminder=p.suggest({n:0,open:{a:{mine:true,sl:null,said:true,seen:Date.UTC(2026,1,2,11)}}});
 assert.match(reminder,/moving my stop[\s\S]*one of your open trades has no stop/i);
 assert.doesNotMatch(reminder,/chasing entries/);
});
