import {test} from 'node:test';
import assert from 'node:assert/strict';
import talk from '../assets/saturn-talk.js';
import desk from '../assets/pet-desk.js';

test('repeated transcription fragments are looked up once per scan and never cached across requests',()=>{
 const calls=[];
 const session=talk.create({desk:{...desk,marketIn(word){calls.push(word);return desk.marketIn(word)}}});
 session.hear();session.reply('not ,, '.repeat(200)+'x');
 assert.ok(calls.length>0&&calls.length<15,JSON.stringify(calls.slice(0,20)));
 const first=calls.slice();
 calls.length=0;
 session.hear();session.reply('not ,, '.repeat(200)+'x');
 assert.deepEqual(calls,first);
});
