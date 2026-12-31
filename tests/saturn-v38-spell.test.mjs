import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {spelledTopic}=createRequire(import.meta.url)('../assets/companion-live.js');
test('Spoken corrections accept single English letters with spaces or hyphens',()=>{
 assert.equal(spelledTopic('I spell it S U P P O R T'),'SUPPORT');
 assert.equal(spelledTopic('it’s spelled S-U-P-P-O-R-T'),'SUPPORT');
 assert.equal(spelledTopic("IT'S SPELLED e - M - a"),'EMA');
 assert.equal(spelledTopic('  spelled E M A  '),'EMA');
});
test('Spelling requires two through twenty individual letters',()=>{
 assert.equal(spelledTopic('spelled a b'),'AB');
 assert.equal(spelledTopic('spelled '+Array(20).fill('z').join('-')),'Z'.repeat(20));
 assert.equal(spelledTopic('spelled '+Array(21).fill('z').join(' ')),null);
 assert.equal(spelledTopic('spelled A'),null);
});
test('No commands, joined words, digits or other characters pass through spelling',()=>{
 for(const text of [null,42,{},'E M A','spell E M A','spelled EMA','spelled E MA','spelled É M A','spelled 1 2',
  'spelled A--B','spelled E.M.A','spelled E M A 20','spelled A B then buy','open spelled R S I','spelled A\nB']){
  assert.equal(spelledTopic(text),null);
 }
});
