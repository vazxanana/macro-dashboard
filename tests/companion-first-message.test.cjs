'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {service} = require('../api/_companion-library');

function setup() {
  const values = new Map(), writes = [];
  const store = {
    async get(path) {return values.has(path) ? structuredClone(values.get(path)) : null;},
    async put(path, data, prior) {
      assert.equal(values.get(path)?.etag, prior?.etag);
      writes.push(path);
      values.set(path,{etag:`"${writes.length}"`,value:structuredClone(data)});
    },
  };
  return {writes, call:(u, b)=>service({u}, b, {}, {companionStore:store})};
}

test('first prompt is saved with the new private chat in one atomic write', async () => {
  const {writes, call} = setup();
  const {chat} = await call('macro', {action:'companionChatNew', initialMessage:'  Inspect my strategy  '});
  assert.equal(writes.length, 1);
  assert.equal(chat.revision, 1);
  assert.equal(chat.title, 'Inspect my strategy');
  assert.deepEqual(chat.messages.map(({role,text})=>[role,text]), [['user','Inspect my strategy']]);
  assert.deepEqual((await call('macro',{action:'companionList',resume:chat.id})).resumed,chat);
  assert.equal((await call('fred',{action:'companionList',resume:chat.id})).resumed,null);
  await assert.rejects(call('owner',{action:'companionChatRead',id:chat.id}),{status:404});
  await assert.rejects(call('macro',{action:'companionChatAppend',id:chat.id,revision:0,messages:[{role:'assistant',text:'Stale'}]}),{status:409});
  const result = await call('macro',{action:'companionChatAppend',id:chat.id,revision:1,messages:[{role:'assistant',text:'Ready'}]});
  assert.equal(result.chat.revision,2);
  assert.deepEqual(result.chat.messages.map(({text})=>text),['Inspect my strategy','Ready']);
});

test('legacy empty chat creation works and invalid initial messages write nothing', async () => {
  const {writes, call} = setup();
  const {chat} = await call('owner',{action:'companionChatNew'});
  assert.equal(chat.revision,0);
  assert.deepEqual(chat.messages,[]);
  for (const initialMessage of [null, '', '  ', 7, 'x'.repeat(2001)]) {
    await assert.rejects(call('owner',{action:'companionChatNew',initialMessage}),{status:400});
  }
  assert.equal(writes.length,1);
});
