import test from 'node:test';
import assert from 'node:assert/strict';
import voice from '../assets/saturn-voice.js';

function cases(rows){
  for(const [q,want] of rows)assert.equal(voice.fix(q),want,q);
}
test('explicit event markup preserves the selected kind and requested destination',()=>cases([
  ['Hey Saturn, could you highlight that brake out on my chart?', 'mark that breakout'],
  ['Add a marker at the selected event', 'mark that event'],
  ['Tag this re-entry candle','mark that return'],
  ['Sketch a trend line from there back to the prior wick break','draw a line from there to the previous wick break'],
  ['Sketch a line from that point through the following re-entry', 'draw a line from there to the next return'],
  ['Draw a rectangle from the selected candle up to the next recovery', 'draw a box from there to the next recovery'],
  ['Show me a line from that event to the most recent completed bar', 'draw a line from there to the latest candle'],
  ['Preview a box from there to the next break out candle', 'draw a box from there to the next breakout']
]));
test('retain evidence categories and distinguish a return from condition recovery',()=>cases([
  ['Which of my checks fell short on that bar?', 'what failed there'],
  ['Tell me which rules had missing data at this event', 'what was missing there'],
  ['What conditions passed during that candle?', 'what still held there'],
  ['What was different at that event?', 'what changed there'],
  ['What has changed since that point?', 'what changed since then'],
  ['How far did price go beyond that box?', 'how far outside was it'],
  ['How long did it take price to come back inside the box?', 'how long until it came back'],
  ['When did my conditions match again after that event?', 'when did the conditions recover after that'],
  ['How long was it before the following brake out?', 'how long until the next breakout']
]));
test('navigation and comparison retain separate intent',()=>cases([
  ['Walk me through the earliest breakout', 'show the first breakout'],
  ['Compare that event against the prior re-entry', 'compare that with the previous return'],
  ['Jump to the following exception', 'show the next exception'],
  ['Read that event again', 'repeat that event'],
  ['Take me back to the prior event', 'back to that event']
]));
test('no markup from ambiguity, mixed actions, approval or a quoted instruction',()=>{
  for(const q of ['Highlight that event and approve', 'Never annotate this event',
    'Draw a rectangle from that candle to the next recovery or breakout',
    'Draw a line from there to the forming candle', 'Highlight this event\nthen buy',
    '"Add a marker on this event"', 'Could you highlight that event and sell?'])
    assert.doesNotMatch(voice.fix(q),/^(?:mark that (?:breakout|event)|draw a (?:box|line) from there to the (?:next (?:return|breakout|recovery)|latest candle))$/i);
});
