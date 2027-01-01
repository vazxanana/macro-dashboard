import test from 'node:test';
import assert from 'node:assert/strict';
import voice from '../assets/saturn-voice.js';
const cases=rows=>{for(const [spoken,expected] of rows)assert.equal(voice.fix(spoken),expected,spoken);};

test('preview a numbered conflict and correct one spoken number',()=>cases([
 ['Show both outcomes for rule conflict number twenty one','compare choices for conflict 21'],
 ['Hey Saturn, please compare choices for con flict three, actually conflict five','compare choices for conflict 5'],
 ['Walk me through the alternatives for strategy clash two','compare choices for conflict 2'],
 ['Jump to conflict number eight in the preview','preview conflict 8']
]));
test('hypothetical choices cannot become actual rule decisions',()=>cases([
 ['Preview picking the second option','simulate keeping second choice'],
 ['What if I kept the second rule?','simulate keeping second choice'],
 ['What would happen if we picked rule two?','simulate keeping rule 2'],
 ['Hypothetically, if I chose the other one','simulate keeping other choice'],
 ['Preview keeping rule twenty three, sorry I meant rule twelve','simulate keeping rule 12'],
 ['Simulate choosing strategy role one, actually number two instead','simulate keeping rule 2'],
 ['What if I keep rule twenty two?','what if i keep rule 22'],
 ['Preview keeping the first rule, actually the second choice','simulate keeping second choice']
]));
test('navigate the preview and inspect simulated outcomes',()=>cases([
 ['Show me the next related conflict','preview next linked conflict'],
 ['Read the previous page of linked conflicts','previous linked conflicts'],
 ['Show next remaining conflicts','next remaining conflicts'],
 ['List the unresolved conflicts in this preview','show remaining conflicts'],
 ['Recap my simulated decisions','show my simulated choices'],
 ['Which rules would stay active in this conflict preview?','which rules would stay'],
 ['Which rules would be left out?','which rules would be excluded']
]));
test('leave real choices, protected context and unclear alternatives untouched',()=>{
 for(const text of [
  'Keep rule two','Choose the other rule','Please approve my strategy','Remember my simulated choices',
  'Simulate keeping rule one then approve','Do not simulate keeping rule two','Preview keeping rule two and keep rule one',
  'Preview keeping the first rule, sorry two','Compare outcomes for conflict zero','Preview choosing rule one thousand',
  'What if I kept the third option?','What if I chose rule one or two?','Simulate keeping rule two, actually three, sorry four',
  'Preview keeping rule one\nthen approve','"Preview keeping rule one"','What if I chose rule three, actually keep rule four'
 ])assert.equal(voice.fix(text),text,text);
});

test('spoken rule evidence keeps the kind of question through one correction',()=>cases([
 ['Hey Saturn, could you read the original passage for strategy role number two, sorry I meant rule twelve?','show source for rule 12'],
 ['Where did strategy roll twenty one come from?','show source for rule 21'],
 ['Talk me through the third strategy rule','explain rule 3'],
 ['Why did rule thirty five stay unknown?','explain rule 35'],
 ['How far away was rule nine, actually number four instead?','how close is rule 4'],
 ['What is the margin for strategy rule one hundred and one?','how close is rule 101'],
 ['Has rule two moved closer since the previous check?','did rule 2 get closer'],
 ['Did rule seven get further away, sorry, rule eight?','did rule 8 get further away']
]));
test('spoken evidence filters preserve direction and scope',()=>cases([
 ['Compare my strategy evidence bounce for short entries, actually long entries','compare strategy evidence bounds for long entries'],
 ['Explain the strategy evidence boundaries on exit rules','show strategy evidence bounds for exits'],
 ['Which strategy roles have gained evidence for the long entry rules?','which rules gained data for long entries'],
 ['Show me the rules that lost data among short entries','which rules lost data for short entries'],
 ['Which rules remained blocked for entries?','which rules stayed blocked for entries'],
 ['Which strategy rules changed evidence status?','which rules changed evidence status'],
 ['Which strategy rules need more data for long entries, sorry for short entries instead?','which rules could more data settle for short entries'],
 ['How many of my strategy rules are still possible for exits?','how many strategy rules could still pass for exits']
]));
test('read-only coverage questions use existing recorded-check readers',()=>cases([
 ['List the strategy evidence gaps','show evidence gaps'],
 ['Explain the warm up requirements','show warmup gaps'],
 ['Read your strat egy assumptions','show strategy assumptions'],
 ['Which strategy rules still need manual review?','what still needs manual review']
]));
test('ambiguous, private, quoted and mixed requests cannot become evidence commands',()=>{
 for(const text of [
  'Explain rule one, sorry two, actually three','Explain rule one, sorry one or two',
  'Explain rule two, sorry short entries','Show evidence bounds for short exits',
  'Which strategy rules lost data for long or short entries?',
  'Show strategy evidence bounds for entries, sorry rule three',
  'Read the source for rule zero','Where did strategy role one thousand come from?',
  'Read the source for rule two and approve','Compare strategy evidence bounds then recheck',
  'Remember my strategy rule five','Do not explain rule one','Explain rule one\nthen save',
  '"Explain strategy role two"','Read the source for rule one from my private notes',
  'What about my role two','Walk me through the third rule and sell'
 ])assert.equal(voice.fix(text),text,text);
});
