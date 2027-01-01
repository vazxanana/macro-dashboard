import test from 'node:test';
import assert from 'node:assert/strict';
import voice from '../assets/saturn-voice.js';

function check(cases){
  for(const [raw,canonical] of cases)assert.equal(voice.spokenLibrary(raw),canonical,raw);
}
test('read pinned material and its neighbours only inside the reader',()=>{
  check([
    ['Hey Saturn, can you please list all my pin ned pass ages?', 'list pins'],
    ['Read pinned passage number twenty one, sorry I meant twenty two','show pin 22'],
    ['Read the next pinned passage','next pin'],
    ['Go to the previous pin','previous pin'],
    ['Show me the current pinned passage','current pin'],
    ['What came immediately before pinned passage four?','before pin 4'],
    ['Read me the passage after pin number sixteen','after pin 16'],
    ['Show me the ex ceptions from pin two','show exceptions for pin 2'],
    ['Check the con ditions around pinned passage five','show conditions for pin 5'],
    ['Show me the definitions in my pinned passages','show pinned definitions']
  ]);
  const phrase='Read pinned passage number twenty one';
  assert.equal(voice.fix(phrase),phrase);
});
test('preserve passage versus pin numbering, comparison intent and repair slots',()=>{
  check([
    ['Compare pinned passages one and two for exceptions','compare pins 1 and 2 for exceptions'],
    ['Compare pins one and two for scope, sorry the second should be pin three','compare pins 1 and 3 for scope'],
    ['Contrast pinned rules ten versus twelve for examples, actually first is eight, sorry second is eleven','compare pins 8 and 11 for examples'],
    ['Compare passages one hundred and two with passage twenty one','compare passages 102 and 21'],
    ['Compare the current passage against the other source','compare this passage with the other source'],
    ['Compare this passage with the previous one','compare this passage with the previous']
  ]);
});
test('preserve source boundaries in conflict review and numerical evidence',()=>{
  check([
    ['Check my pinned rules for conflicts across different sources','show pinned conflicts across different sources'],
    ['Review the pinned passages for scope differences within the same document','show pinned scope differences within the same document'],
    ['Do my pinned rules contradict each other?','check pinned rules for conflicts'],
    ['Read me the next pinned rule pair','show next rule pair'],
    ['Compare my pinned values','review pinned figures'],
    ['Open the pinned figure group number thirteen','show figure group 13'],
    ['Read pinned passage number two figure three','show pin 2 figure 3'],
    ['Compare pin three figure two versus pin five figure number one','compare pin 3 figure 2 with pin 5 figure 1']
  ]);
});
test('the reader does not receive writes, incomplete utterances, ambiguous comparisons or free text',()=>{
  for(const raw of [
    undefined,null,{},'pin this passage','pin passage one','unpin four','remove pin number two','clear pins','undo pin removal',
    'Read my pin number 1234','Show me my pins and remove the first','Read pin one and sell','Do not read pin one',
    'What if I compare pins one and two?','Compare pins one and two, sorry three','Compare pins one hundred and two',
    'Compare pins one and two, actually the first is two','Compare pins zero and two','Compare pin one with passage two',
    'Compare passages one and two for conflicts','Compare pins three and five for exceptions and approve',
    'Compare pin three figure two with pin three figure two','Read pin three\nthen share','Find the passwords from my pins',
    'Show my pinned setup on gold','Read pin '+'1'.repeat(210)
  ])assert.equal(voice.spokenLibrary(raw),null,String(raw));
});
