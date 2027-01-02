import test from 'node:test';
import assert from 'node:assert/strict';
import {makeRes} from '../cloudflare/src/adapter.mjs';
import tester from '../api/tester.js';
import hyperion from '../api/_hyperion.js';
import chat from '../api/_saturn-free-chat.js';
import care from '../api/_care.js';

const owner={u:'owner'};
const system=(replyLength,aloud=false,account=owner)=>hyperion.talkSystem({replyLength,aloud},account);

test('Saturn text preferences change the default while preserving current instructions and caveats',()=>{
  const short=system('short'),detailed=system('detailed');
  assert.match(short,/Default to one short sentence\./);
  assert.match(detailed,/detailed answer when useful.*concrete example/);
  for(const prompt of [short,detailed]){
    assert.match(prompt,/explicit request in the current message for a different length or format/);
    assert.match(prompt,/Keep important caveats/);
    assert.doesNotMatch(prompt,/Default to one or two short sentences/);
    assert.ok(prompt.includes(care.RULE));
    assert.ok(prompt.includes('Return only JSON: {"reply":"your words"}'));
  }
});

test('voice, other companions and invalid preferences retain their original prompts',()=>{
  for(const mode of ['short','detailed']){
    assert.equal(system(mode,true),system(undefined,true));
    for(const u of ['fred','macro','member'])
      assert.equal(system(mode,false,{u}),system(undefined,false,{u}));
  }
  for(const invalid of [null,false,'SHORT','long','short with extra text',['short'],{length:'detailed'}])
    assert.equal(system(invalid),system(undefined));
});

test('the authenticated hyperionPlan route forwards only supported Saturn text preferences to hosted chat',async t=>{
  const calls=[];
  t.mock.method(chat,'complete',async (request,env,deps)=>{
    calls.push({request,talk:deps.talk});
    return {text:'{"reply":"All right."}'};
  });
  const headers={host:'aureumdesk.co.uk',origin:'https://aureumdesk.co.uk'};
  const send=async extra=>{
    const {res,done}=makeRes();
    const body={action:'hyperionPlan',prompt:'Tell me about your favourite colour',talk:true,...extra};
    const count=calls.length;
    await tester.handle({method:'POST',headers,body},res,{account:owner,env:{},store:{}});
    assert.equal((await done).status,200);
    assert.equal(calls.length,count+1);
    return calls.at(-1);
  };
  for(const replyLength of ['short','detailed']){
    const {request,talk}=await send({replyLength});
    assert.equal(talk.replyLength,replyLength);
    assert.equal(request.system,system(replyLength));
  }
  for(const extra of [{},{replyLength:'inject text'},{replyLength:['short']},{replyLength:'detailed',aloud:true}]){
    const {request,talk}=await send(extra);
    assert.equal(Object.hasOwn(talk,'replyLength'),false);
    assert.equal(request.system,system(undefined,extra.aloud));
  }
});
