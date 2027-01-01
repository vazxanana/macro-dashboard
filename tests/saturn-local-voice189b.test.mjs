import test from 'node:test';
import assert from 'node:assert/strict';
import voice from '../assets/saturn-voice.js';
import coach from '../assets/saturn-coach.js';

test('spoken completed-day windows reach the coach with exact supported widths',()=>{
 for(const [q,n] of [
  ['Hey Saturn, could you please show me my mistake clusters over the last seven days?',7],
  ['Find days when I made more than one mistake during the past two weeks',14],
  ['Review my clusters of mistakes in the last twenty-eight days',28],
  ['When did I make multiple mistakes over the past fourteen completed days?',14],
  ['When did my mistakes pile up over the last four weeks?',28]
 ]){
  assert.equal(voice.fix(q),'show my mistake clusters in the last '+n+' days',q);
  assert.equal(voice.complete(q),true,q);
 }
 assert.equal(voice.fix('When did my mistakes pile up?'),'show my mistake clusters');
});
test('context aliases are inert when another conversation or a failed owner check intervenes',()=>{
 for(const q of ['Show cluster number eleven','Show the third cluster pair','What happened the day before that cluster?',
  'Show my biggest mistake cluster','Compare cluster rates','Show the first cluster weekday match']){
  assert.equal(voice.fix(q),q);
  assert.equal(voice.spokenCoach(q),null);
  assert.equal(voice.spokenCoach(q,()=>false),null);
  assert.equal(voice.spokenCoach(q,()=>{throw Error('unavailable');}),null);
 }
});
test('only the fixed target text is offered to the active private review',()=>{
 for(const [q,want] of [
  ['Show me cluster number twenty one','show cluster 21'],
  ['Review the fourth cluster','show cluster 4'],
  ['Read the dates for cluster pair number five','show cluster pair 5'],
  ['Show me the dates of my mistake clusters','list cluster dates'],
  ['Show the earlier cluster','older cluster'],['The next cluster','newer cluster'],
  ['Show my biggest mistake cluster','show the largest cluster'],
  ['Show repeated cluster pairs','show repeated pairs'],
  ['Which goals did I miss on that cluster day?','show my goals that day'],
  ['What happened the day before this cluster?','what happened the day before'],
  ['What happened the day after that cluster?','what happened the next day'],
  ['Show me the excluded cluster days','show excluded days'],
  ['What can I practice for this cluster?','what can i practise'],
  ['Compare my mistake cluster rates','compare cluster rates'],
  ['Compare clusters over the last fourteen days against the previous 14 days','compare last 14 days with previous 14 days'],
  ['Show the second cluster weekday match','show weekday match 2'],
  ['Compare just the current cluster mistakes','compare only the selected cluster mistakes'],
  ['Show the cluster comparison rules','show comparison rules']
 ]){
  const calls=[];
  assert.equal(voice.spokenCoach(q,command=>{calls.push(command);return true;}),want,q);
  assert.deepEqual(calls,[want]);
 }
});
test('mixed, speculative, private dictation and unsupported targets never reach the owner',()=>{
 for(const q of ['Show my mistake clusters then buy gold','Maybe show cluster four','Show cluster eleven or twelve',
  'Show the third cluster and send it','Do not show my mistake clusters','Remember show cluster three',
  'Show my mistake clusters in the last three weeks','Compare clusters last seven days with previous 14 days',
  'Show cluster twenty nine','Show cluster pair six','Show cluster won','Show my mistake clusters\nplease',
  'Show my mistake clusters, actually never mind','Review “show cluster one”','show goals','what happened the next day',
  'compare the last seven days with the previous seven days','show cluster 1.5']){
  let called=false;
  assert.equal(voice.spokenCoach(q,()=>{called=true;return true;}),null,q);
  assert.equal(called,false,q);
 }
});
test('the real cluster review owns only contextual choices and returns private read-only replies',()=>{
 const now=new Date(2027,0,30,12).getTime(),d=Date.UTC(2027,0,30)/864e5;
 const items=['Skip checklist','Rush review'].map((text,id)=>({id:id+1,text,kind:'mistake',at:d-28,days:[d-1,d-4],kept:[]}));
 const c=coach.create({u:'private',now:()=>now,store:()=>({getItem:()=>JSON.stringify({items}),setItem:()=>assert.fail('unexpected coaching write')})});
 const command=q=>voice.spokenCoach(q,c.ownsPractice);
 assert.equal(command('Review the second cluster'),null);
 for(const q of ['Show mistake clusters over the past seven days','Review the second cluster',
   'Read the first cluster pair','Show the biggest mistake cluster','What happened the day after this cluster?']){
  const text=command(q);assert.ok(text,q);c.heard(text);
  assert.equal(c.practiceFollowup(text).private,true,q);
 }
 c.release();
 assert.equal(command('Review the second cluster'),null);
});
