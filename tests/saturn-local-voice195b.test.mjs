import test from 'node:test';
import assert from 'node:assert/strict';
import voice from '../assets/saturn-voice.js';

function check(cases){
  for(const [phrase,target] of cases)assert.equal(voice.spokenLibrary(phrase),target,phrase);
}
test('open a bounded pin checklist and review status without marking any rows',()=>{
  check([
    ['Could you open my pin check list?','show pin checklist'],
    ['Saturn, show me the checklist from my pins about risk management','show pin checklist for risk management'],
    ['Review the checklist for my pinned rules on position sizing','show pin checklist for position sizing'],
    ['How many checklist items are left?','show checklist progress'],
    ['Read the next outstanding checklist item','next pending check'],
    ['Show me my unreviewed pin checks','show pending pin checks'],
    ['Review all items on my pin checklist','show all pin checks']
  ]);
  for(const status of ['pending','reviewed','unclear','conditional','unqualified','all']){
    assert.equal(voice.spokenLibrary('List the '+status+' checklist items'),'show '+status+' pin checks');
  }
});
test('the identifier belongs to the pin even when spoken as a checklist item',()=>{
  check([
    ['Walk me through check list item number thirty seven','explain pin check 37'],
    ['Open pinned check number six, sorry I meant pin check nine instead','explain pin check 9'],
    ['Show me the related pins for check three','show related pins for check 3'],
    ['Find linked pins for checklist item number twenty one','show related pins for check 21'],
    ['What is the evidence behind pin check five?','show evidence for check 5'],
    ['Please read the supporting evidence for checklist item eight, actually check number eleven','show evidence for check 11'],
    ['What are the ex ceptions for check two?','show exceptions for check 2'],
    ['Explain the con ditions in the pin check four','show conditions for check 4'],
    ['Where are the figures for checklist item one hundred and five?','show figures for check 105'],
    ['Read the numbers from pin check thirteen','show figures for check 13']
  ]);
});
test('require reader language for evidence navigation',()=>{
  check([
    ['Go to the next checklist evidence','next evidence'],
    ['Read the previous piece of evidence for this check','previous evidence'],
    ['In my library, next evidence','next evidence'],
    ['Show me the previous evidence for the current pin check','previous evidence'],
    ['Go back to my pin checklist','back to checklist'],
    ['Back to checklist','back to checklist']
  ]);
  for(const phrase of ['next evidence','previous evidence','read the previous evidence','next','show check five','show the evidence for the last candle']){
    assert.equal(voice.spokenLibrary(phrase),null,phrase);
  }
});
test('checklist status changes and ambiguous corrections stay out of reader voice routing',()=>{
  for(const phrase of [
    'Mark checklist item four reviewed','Set pin check five as pending','Undo checklist change',
    'Could you mark check two as unclear?','Review checklist item nine as reviewed',
    'Read the figures for check two and clear the pins','Show evidence for check zero',
    'Show evidence for check one or three','Show evidence for check two, sorry I meant figure three',
    'Show evidence for check two, actually four, sorry five','Walk me through checklist item first',
    'Open the pin checklist for news and buy','What if I review pin check five?',
    'Next evidence on my chart','Read the next pending check\nthen approve',
    'Review checklist item 10000','Show pin checks for my account number 123'
  ])assert.equal(voice.spokenLibrary(phrase),null,phrase);
});
