import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const T=createRequire(import.meta.url)('../assets/pet-tasks.js');
function setup(){
  const data=new Map(), storage={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};
  let time=new Date(2026,11,22,12).getTime();
  const open=(id='owner')=>T.brain(id,()=>storage,()=>storage,()=>time);
  const say=q=>open().respond(q)?.text;
  return {open,say,data,advance:n=>time+=n*60000};
}
const cases=[
 [
  "Call me Alex",
  "Alex"
 ],
 [
  "Set greeting to Welcome back",
  "Greeting saved"
 ],
 [
  "Preview greeting",
  "Welcome back, Alex"
 ],
 [
  "Hide personal greeting",
  "hidden"
 ],
 [
  "Use warm tone",
  "warm"
 ],
 [
  "Brief recaps",
  "brief"
 ],
 [
  "Disable session recap",
  "disabled"
 ],
 [
  "Show profile",
  "Alex"
 ],
 [
  "Forget my name",
  "cleared"
 ],
 [
  "Reset personality",
  "reset"
 ],
 [
  "Quiet hours 22 to 7",
  "22-07"
 ],
 [
  "Coaching status",
  "22-07"
 ],
 [
  "Clear quiet hours",
  "cleared"
 ],
 [
  "Snooze coaching 45 minutes",
  "45 minutes"
 ],
 [
  "Cancel coaching snooze",
  "cancelled"
 ],
 [
  "Remember about me I like lists",
  "saved"
 ],
 [
  "Show personal memories",
  "I like lists"
 ],
 [
  "Find memory lists",
  "I like lists"
 ],
 [
  "Edit memory 1 I like short lists",
  "updated"
 ],
 [
  "Recall memory 1",
  "short lists"
 ],
 [
  "Pin memory 1",
  "Pinned"
 ],
 [
  "Show pinned memory",
  "short lists"
 ],
 [
  "Unpin memory 1",
  "Unpinned"
 ],
 [
  "Remove memory 1",
  "removed"
 ],
 [
  "Forget personal memories",
  "cleared"
 ],
 [
  "Rename goal 1 Journal daily",
  "Journal daily"
 ],
 [
  "Next step for goal 1 Write the first line",
  "Write the first line"
 ],
 [
  "Set deadline for goal 1 2026-12-22",
  "2026-12-22"
 ],
 [
  "Goals due today",
  "Journal daily"
 ],
 [
  "Worked on goal 1",
  "1 active day"
 ],
 [
  "Progress for goal 1",
  "2026-12-22"
 ],
 [
  "Streak for goal 1",
  "1 consecutive"
 ],
 [
  "Goal dashboard",
  "first line"
 ],
 [
  "Undo progress for goal 1",
  "0 active"
 ],
 [
  "Clear next step for goal 1",
  "Journal daily"
 ],
 [
  "Overdue goals",
  "Journal daily"
 ],
 [
  "Clear deadline for goal 1",
  "Journal daily"
 ],
 [
  "Completed goals",
  "Journal daily"
 ],
 [
  "Reopen goal 1",
  "Reopened"
 ],
 [
  "Clear completed goals",
  "cleared"
 ],
 [
  "Plan today Read notes",
  "Added"
 ],
 [
  "Show daily plan",
  "Read notes"
 ],
 [
  "Edit task 1 Review notes",
  "updated"
 ],
 [
  "Prioritize task 2",
  "1. ○ Stretch"
 ],
 [
  "Next task",
  "Stretch"
 ],
 [
  "Finish task 1",
  "✓ Stretch"
 ],
 [
  "Daily progress",
  "1 of 2"
 ],
 [
  "Reopen task 1",
  "○ Stretch"
 ],
 [
  "Save daily template",
  "saved"
 ],
 [
  "Show daily template",
  "Stretch"
 ],
 [
  "Remove task 1",
  "Review notes"
 ],
 [
  "Yesterday's plan",
  "Review notes"
 ],
 [
  "Carry unfinished tasks",
  "Added 1"
 ],
 [
  "Use daily template",
  "Added 1"
 ],
 [
  "Clear daily template",
  "cleared"
 ],
 [
  "Clear daily plan",
  "cleared"
 ],
 [
  "Log win Stayed patient",
  "Saved win"
 ],
 [
  "Log lesson Check the calendar",
  "Saved lesson"
 ],
 [
  "Log challenge Distractions",
  "Saved challenge"
 ],
 [
  "Log gratitude Time to review",
  "Saved gratitude"
 ],
 [
  "Log reflection Quiet morning",
  "Saved reflection"
 ],
 [
  "Show reflections",
  "Quiet morning"
 ],
 [
  "Find reflection distractions",
  "Distractions"
 ],
 [
  "Edit reflection 5 Quiet afternoon",
  "updated"
 ],
 [
  "Daily reflection",
  "Quiet afternoon"
 ],
 [
  "Remove reflection 5",
  "removed"
 ],
 [
  "When I rush, remind me to read my checklist",
  "exact mistake"
 ],
 [
  "Show responses",
  "read my checklist"
 ],
 [
  "Log mistake rush",
  "Your reminder"
 ],
 [
  "Mistake history",
  "rush"
 ],
 [
  "Correct mistake 1 late start",
  "corrected"
 ],
 [
  "Mistakes without responses",
  "late start"
 ],
 [
  "Remove mistake 1",
  "removed"
 ],
 [
  "Remove response 1",
  "removed"
 ],
 [
  "Clear responses",
  "cleared"
 ],
 [
  "Review trade limits",
  "3 vs 2"
 ],
 [
  "Dismiss limit record 1",
  "dismissed"
 ],
 [
  "Show chart history",
  "Gold"
 ],
 [
  "Market breakdown",
  "Gold"
 ],
 [
  "Timeframe breakdown",
  "15m"
 ],
 [
  "Habit evidence",
  "Gold 15m"
 ],
 [
  "Remove chart record 1",
  "removed"
 ],
 [
  "Daily review",
  "Today"
 ],
 [
  "Weekly review",
  "Last seven"
 ],
 [
  "Monthly review",
  "Last 30"
 ],
 [
  "Compare weeks",
  "Previous seven"
 ],
 [
  "Review wins",
  "Stayed patient"
 ],
 [
  "Review lessons",
  "calendar"
 ],
 [
  "Feeling breakdown",
  "calm"
 ],
 [
  "Planning streak",
  "planning days"
 ],
 [
  "Reflection streak",
  "reflection days"
 ],
 [
  "Memory inventory",
  "reflections • 4"
 ],
 [
  "Clear reflections",
  "cleared"
 ],
 [
  "Forget plan history",
  "cleared"
 ],
 [
  "Forget goal progress",
  "cleared"
 ],
 [
  "Forget goals",
  "cleared"
 ],
 [
  "Clear recent topic",
  "cleared"
 ],
 [
  "Coaching help",
  "call me"
 ],
 [
  "Review yesterday",
  "Yesterday"
 ],
 [
  "Morning coaching brief",
  "calendar"
 ]
];
test('100 V4 improvements persist through reloads in a single local workflow',async t=>{
  const {open,say,advance}=setup();
  for(const [i,[cmd,expected]] of cases.entries()){
    await t.test((i+1)+' '+cmd,()=>{
      if(cmd.startsWith('Rename goal'))say('add goal Journal');
      if(cmd==='Overdue goals')advance(1440);
      if(cmd==='Completed goals')say('complete goal 1');
      if(cmd==='Prioritize task 2')say('plan today Stretch');
      if(cmd.startsWith('Yesterday'))advance(1440);
      if(cmd==='Review trade limits'){say('learn my habits');open().overLimit(3,2);}
      if(cmd==='Show chart history')open().observe(T.plan('open gold 15m'));
      if(cmd==='Feeling breakdown')say('check-in calm');
      if(cmd==='Morning coaching brief')say('log lesson Check the calendar');
      const brain=open();
      if(cmd==='Forget goals')assert.match(brain.respond(cmd).text,/confirm forget all my goals/);
      const response=brain.respond(cmd==='Forget goals'?'confirm forget all my goals':cmd);
      assert.ok(response?.private,cmd+' must be handled locally');
      assert.ok(response.text.includes(expected),response.text+' expected '+expected);
    });
  }
});
test('quiet windows suppress coaching, preserve manual access and resume on schedule',()=>{
  const {say,open,advance}=setup();
  say('add goal Journal');say('quiet hours 22 to 7');
  assert.match(open().recap(true),/Journal/);
  advance(600);
  assert.equal(open().recap(true),'');
  assert.match(open().recap(),/Journal/);
  advance(540);
  assert.match(open().recap(true),/Journal/);
  say('snooze coaching 5 minutes');assert.equal(open().recap(true),'');
  advance(5);assert.match(open().recap(true),/Journal/);
  say('disable session recap');assert.equal(open().recap(true),'');
});
test('name, memories, reminder rules and plans are isolated and erasable',()=>{
  const {say,open,data}=setup();
  say('call me Alex');say('remember about me Keep the checklist visible');say('pin memory 1');
  say('plan today Review');say('when I rush, remind me to pause');
  assert.match(open().recap(),/checklist.*\nNext task/);
  assert.equal(open('guest').recap(),'');
  assert.equal(open('guest').greeting('Hello'),'Hello');
  say('hide personal greeting');assert.equal(open().greeting('Hi'),'Hello');
  say('forget all learning');assert.equal(data.size,0);
});
test('invalid dates, list indices and instructions cannot mutate saved data',()=>{
  const {say,data}=setup();
  say('add goal Review');
  const before=JSON.stringify([...data]);
  for(const cmd of ['set deadline for goal 1 2026-02-29','remove task 0','edit memory 15 X','quiet hours 22 to 22','snooze coaching 9999 minutes','call me '+ 'A'.repeat(60)])assert.ok(say(cmd));
  assert.equal(JSON.stringify([...data]),before);
});
test('daily checklist, goal metadata and responses survive normal learning writes',()=>{
  const {say,open,advance}=setup();
  say('add goal Review');say('worked on goal 1');say('next step for goal 1 Study');
  say('plan today Task');say('finish task 1');say('learn my habits');say('check-in calm');
  open().observe(T.plan('open gold 15m'));
  advance(1440);say('worked on goal 1');
  assert.match(say('streak for goal 1'),/2 consecutive/);
  assert.match(say('carry unfinished tasks'),/Added 0/);
  assert.match(open().recap(),/Study/);
  advance(31*1440);assert.match(say('progress for goal 1'),/No days/);
  assert.match(say('goal dashboard'),/Study/);
});
