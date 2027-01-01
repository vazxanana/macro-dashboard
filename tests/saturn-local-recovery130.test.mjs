import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const S=require('../assets/saturn-recover.js');
const desk=require('../assets/pet-desk.js');

function conversation(){
  const t=S.create({desk});
  const ask=q=>{t.hear();return t.rewrite(q,'');};
  function read(reason,market='gold'){
    t.did('latest quote','read',{intent:'price',market});
    t.outcome(!reason,reason);
  }
  t.hear();
  return {t,ask,read};
}

test('questions leave the count unchanged, and a successful retry reports the full chain',()=>{
  const {ask,read}=conversation();
  read('Network timeout');
  assert.match(ask('same error?').text,/one failed attempt/);
  assert.equal(ask('retry').ask,'latest quote');
  read('Network timeout');
  assert.match(ask('how many times did you try?').text,/2 failed attempts.*same message/);
  assert.match(ask('what next?').text,/other desk data/);
  assert.match(ask('try again').note,/Attempt 3/);
  read('');
  assert.match(ask('how many tries?').text,/worked on attempt 3 after 2 failed attempts/);
});

test('a changed failure guides the user according to the latest report',()=>{
  const {ask,read}=conversation();
  read('Connection failed');
  ask('retry');read('429 Too many requests');
  assert.match(ask('why does it keep failing?').text,/differs.*429.*Pause retries/);
  assert.match(ask('what else can we try?').text,/provider/);
  ask('retry');read('Access denied');
  assert.match(ask('what next?').text,/account owner/);
});

test('switching the implicit market, starting a new request, or resetting drops the chain',()=>{
  const {ask,read,t}=conversation();
  read('Offline');
  ask('retry');read('Offline','silver');
  assert.match(ask('same error?').text,/one failed attempt/);
  t.hear();read('Offline','silver');
  assert.match(ask('how many attempts?').text,/one failed attempt/);
  t.reset();
  assert.doesNotMatch(ask('same error?')?.text||'',/failed attempt/);
});

test('planner outage recovery suggests a smaller step and command alternatives stay private',()=>{
  const {ask,t}=conversation();
  t.outcome(false,'Planner offline','explain my setup');
  assert.equal(ask('retry').ask,'explain my setup');
  t.outcome(false,'Planner offline','explain my setup');
  assert.match(ask('what next?').text,/2 failed attempts.*first step/);
  t.hear();t.did('remember private phrase cinnabar','do');t.outcome(false,'cinnabar not saved');
  const reply=ask('what else should I try?');
  assert.equal(reply.ask,undefined);
  assert.match(reply.text,/private request/);
  assert.doesNotMatch(reply.text,/cinnabar/);
});

test('matching truncated messages are insufficient evidence of the same error',()=>{
  const {ask,read}=conversation();
  read('x'.repeat(240)+' network');
  ask('retry');read('x'.repeat(240)+' account');
  assert.match(ask('same error?').text,/can’t compare/);
});
