import test from 'node:test';
import assert from 'node:assert/strict';
import coach from '../assets/saturn-coach.js';

const start='help me break the cycle for mistake one';
function fixture(){
 let now=new Date(2027,0,30,12).getTime();
 const d=Date.UTC(2027,0,30)/864e5;
 const i={id:1,text:'Chase entries',kind:'mistake',works:'Check the written plan',at:d-32,
  days:[0,1,2,2,3,4,6,10,15,16,29,30].map(n=>d-n),kept:[4,5,9].map(n=>d-n)};
 const data={items:[i]};
 const c=coach.create({u:'private',now:()=>now,store:()=>({getItem:()=>JSON.stringify(data),setItem:()=>assert.fail('drills are private')})});
 function ask(q){
  assert.ok(c.ownsPractice(q),q);
  c.heard(q);
  const reply=c.practiceFollowup(q);
  assert.equal(reply.private,true);
  return reply.text;
 }
 return {c,d,i,data,ask,advance:ms=>now+=ms};
}
test('runs use distinct completed dates, ignore conflicts and select a separate same-weekday recovery',()=>{
 const {ask}=fixture();
 assert.match(ask(start),/28 completed days.*27 Jan to 29 Jan \(3 days\).*2 confirmed runs.*28 Jan.*Check the written plan/s);
 assert.match(ask('what broke the cycle'),/20 Jan.*21 Jan.*same weekday.*cannot establish a cause/s);
 assert.match(ask('why this run'),/same weekday, then the closest date/);
 assert.match(ask('show my slip runs'),/Run 2 .*14 Jan to 15 Jan/);
 assert.match(ask('show run exclusions'),/Conflicting .*26 Jan.*Isolated slips .*24 Jan, 20 Jan/s);
});
test('a practice step can enter and navigate the drill without writing a report',()=>{
 const {c,ask}=fixture();
 const q='practice step for mistake 1';
 c.heard(q);
 assert.match(c.turn(q).text,/help me break the cycle/);
 ask('help me break the cycle');
 assert.match(ask('older run'),/Run 2/);
 assert.match(ask('longest run'),/Run 1/);
 assert.match(ask('walk me through it'),/question 1 of 3/);
 const second=ask('next question');
 assert.match(second,/question 2 of 3.*21 Jan/s);
 assert.match(ask('run 8'),/Still on run 1/);
 assert.equal(ask('repeat the question'),second);
 assert.match(ask('previous question'),/question 1 of 3/);
 ask('continue');
 assert.match(ask('next'),/question 3 of 3.*written plan/s);
 assert.match(ask('next'),/No report was added/);
 assert.equal(c.ownsPractice('next'),false);
});
test('spaced reports, today and unresolved days do not become a run',()=>{
 const {ask,d,i}=fixture();
 i.days=[d,d-1,d-3,d-4,d-6];
 assert.match(ask(start),/No consecutive slip days confirmed.*3 clear slip days.*27 Jan.*29 Jan/s);
});
test('a recovery that overlaps the run is excluded',()=>{
 const {ask,d,i}=fixture();
 i.days=[d-4,d-3];i.kept=[d-2];
 ask(start);
 assert.match(ask('what broke the cycle'),/No separate slip/);
});
test('interruptions, report edits, pause and the original deadline govern follow-ups',()=>{
 const a=fixture();a.ask(start);a.c.heard('unrelated');
 assert.equal(a.c.ownsPractice('older run'),false);
 const b=fixture();b.ask(start);b.i.works='New tactic';
 assert.match(b.ask('older run'),/changed/);
 const c=fixture();c.ask(start);c.data.paused=true;
 assert.match(c.ask('older run'),/paused/);
 const e=fixture();e.ask(start);e.advance(119999);e.ask('why');e.advance(1);
 assert.match(e.ask('older run'),/expired/);
});

test('guided responses build a temporary plan with preserved wording and a separate check',()=>{
 const {ask}=fixture();
 ask(start);ask('walk me through it');
 assert.match(ask('My answer is the New York open'),/Question 2.*21 Jan/s);
 assert.match(ask('Answer: I reviewed my Journal'),/Question 3.*written plan/s);
 assert.match(ask('My answer is a timestamp in my Journal'),/New York.*reviewed my Journal.*timestamp.*Choose one action/s);
 assert.match(ask('use my saved reminder'),/Check the written plan.*Nothing saved/s);
 assert.match(ask('rehearse my next action'),/New York.*written plan.*timestamp.*No result recorded/s);
 assert.match(ask('end repeat drill'),/ended/);
});

test('edit, undo and clear never alter a saved tactic or restore forgotten answers',()=>{
 const {ask,i}=fixture();ask(start);
 ask('my cue is an unplanned entry');
 ask('my next action is focus');
 assert.match(ask('check my next action'),/specific first move/);
 ask('change my action to read my checklist');
 assert.match(ask('undo last drill edit'),/Your next action • focus/);
 ask('clear my action');
 assert.match(ask('undo drill edit'),/no drill edit/);
 assert.doesNotMatch(ask('review my drill answers'),/focus|read my checklist/);
 ask('clear my drill answers');
 assert.doesNotMatch(ask('review my next action'),/unplanned entry/);
 assert.equal(i.works,'Check the written plan');
});

test('rehearsal checks for a distinct fallback and a cue for switching to it',()=>{
 const {ask}=fixture();ask(start);
 ask('my cue is rushing');ask('my action is open the checklist');
 ask('my check is open the checklist');
 assert.match(ask('what is missing'),/separate piece of evidence/);
 ask('change my check to a tick in the journal');
 assert.match(ask('my obstacle is a slow connection'),/smaller step/);
 assert.match(ask('my backup is open the checklist'),/repeats the same action/);
 ask('change my backup to use the paper copy');
 assert.match(ask('rehearse my drill plan'),/rushing.*slow connection.*paper copy.*tick in the journal/s);
});

test('answers and undo history do not follow a changed run or survive expiry',()=>{
 const {ask,advance}=fixture();ask(start);
 ask('my cue is private example');
 ask('older run');
 assert.doesNotMatch(ask('show my drill answers'),/private example/);
 assert.match(ask('undo drill edit'),/no drill edit/);
 ask('my action is read my checklist');
 advance(120000);
 assert.match(ask('show my drill plan'),/expired/);
});

test('malformed responses stay private and leave the current question unchanged',()=>{
 const {ask}=fixture();ask(start);ask('walk me through it');
 for(const value of ['a'.repeat(300),'password 123456','one\nthen save my goal','<script>']){
  const text=ask('my answer is '+value);
  assert.match(text,/draft is unchanged/);
  assert.ok(!text.includes(value));
 }
 assert.match(ask('repeat the question'),/question 1/);
 assert.match(ask('my answer is a late start'),/Question 2/);
 assert.match(ask('undo drill answer'),/undone/);
 assert.match(ask('repeat the question'),/question 1/);
});
