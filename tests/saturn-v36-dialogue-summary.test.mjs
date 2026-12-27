import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {describeDueDialogue}=createRequire(import.meta.url)('../assets/pet-tasks.js');
test('Due dialogue distinguishes an empty destination set from too many charts',()=>{
 assert.match(describeDueDialogue('targets',0,null),/no due charts/i);
 assert.match(describeDueDialogue('targets',7,null),/7 due charts.*up to four charts/i);
});
test('Due dialogue explains mixed intervals and preserves an existing addition limit',()=>{
 assert.match(describeDueDialogue('interval',3,1),/different intervals.*same period.*limit of 1 addition\..*use durations.*30 seconds/i);
 const reply=describeDueDialogue('interval',2,null);
 assert.match(reply,/use durations.*30 seconds/i);
 assert.doesNotMatch(reply,/limit of|null|undefined/i);
});
test('Due dialogue asks for a bounded budget and gives a time-limited example',()=>{
 const reply=describeDueDialogue('budget',2,null);
 assert.match(reply,/1 to 8.*30 seconds.*up to 3 additions/i);
 assert.doesNotMatch(reply,/applied|completed|changed/i);
});
