import test from 'node:test';
import assert from 'node:assert/strict';
import voice from '../assets/saturn-voice.js';
const cases=rows=>{for(const [spoken,want] of rows)assert.equal(voice.fix(spoken),want,spoken);};

test('read a paused plan receipt and distinguish verification from availability',()=>cases([
 ['Hey Saturn, read my interrupted chart plan check point','show plan checkpoint'],
 ['Where did we stop in this chart plan?','show plan checkpoint'],
 ['What ran before the plan paused?','show plan checkpoint'],
 ['Explain my paused plan recovery options','compare recovery options'],
 ['Show my interrupted plan dependencies','show remaining dependencies'],
 ['Read my paused chart plan retries','show plan retry history'],
 ['Which plan steps are still pending?','show pending steps'],
 ['What actions have been verified?','show verified steps'],
 ['Which steps were skipped in the plan?','show skipped steps'],
 ['Which plan steps are unavailable?','which steps are unavailable'],
 ['Walk me through the next pending action','show next remaining step']
]));
test('inspect numbered steps and preserve the recovery topic across a correction',()=>cases([
 ['Which controls did the third step require?','show dependencies for step 3'],
 ['Explain the prerequisites for action number two, sorry I meant step five','show dependencies for step 5'],
 ['What was verified for the second step before the pause?','verify step 2'],
 ['Explain retries for the first plan step','show failed attempts for step 1'],
 ['What do we need through step four, actually six?','what is missing through step 6'],
 ['What would happen if we reconnected the drawing tools?','what if we restore drawing tools'],
 ['How far could we get if I restored the original chart?','what if we restore original chart']
]));
test('history and alternative questions stay inspections',()=>cases([
 ['Show my chart plan revision history','show plan history'],
 ['Read the third chart plan version','show plan version 3'],
 ['Compare my latest two plan versions','compare the last two versions'],
 ['What do I keep changing in this chart plan?','show repeated plan edits'],
 ['Walk me through the plan calculations','list calculations'],
 ['Show my hypothetical plan options','show calculation alternatives'],
 ['Compare calculation alternatives two versus option three','compare calculation options 2 and 3']
]));
test('hypothetical indicator replacements retain calculation scope and explicit question',()=>cases([
 ['What would happen if I replaced calculation two with E M A fifty?','what if we change calculation 2 to EMA 50?'],
 ['Simulate changing the third calculation to relative strength index fourteen','what if we change calculation 3 to RSI 14?'],
 ['What if we changed calculation number one to a simple moving average two hundred?','what if we change calculation 1 to SMA 200?']
]));
test('do not infer permissions or repair partial, uncertain and mixed requests',()=>{
 for(const text of [
  'Show my plan checkpoint and approve','Never check the second step','Remember my paused plan retries',
  'Where did we stop in the plan then continue','What if we reconnected the drawing tools and execute',
  'What did action one or two need?','Show dependencies for step one, sorry two, actually three',
  'Verify the second step, actually calculation three','Show plan version zero','Compare plan options one and one',
  'What if I changed calculation two to RSI two hundred and one?','Simulate changing step two to EMA twenty',
  'What if I changed calculation one to EMA twenty and RSI fourteen?','Read my plan history\nthen approve'
 ])assert.equal(voice.fix(text),text,text);
});
