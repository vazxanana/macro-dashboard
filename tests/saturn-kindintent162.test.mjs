import test from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';
const parse=tasks.tradeControlIntent;

test('draft order types retain explicit stop and limit constraints',()=>{
 for(const [q,kind,entry] of [
  ['switch my draft to a market order','market'],
  ['change this ticket to a pending order at 19500','pending',19500],
  ['switch draft to limit','limit'],
  ['Saturn, please switch my demo ticket to a limit order at 19,420.25.','limit',19420.25],
  ['change draft type to stop','stop'],
  ['convert the draft ticket into a stop order with entry price at 1.235','stop',1.235],
  ['turn this draft into a waiting order','pending'],
  ['switch this draft order to at price','pending'],
  ['set my unsent order to at price 120','pending',120],
  ['switch trade ticket to pending @ .9123','pending',.9123]
 ])assert.deepEqual(parse(q),{action:'adjust',kind,...(entry?{entry}:{})},q);
});
test('read-only draft queries remain separate from sizing and opening the ticket',()=>{
 for(const q of ['show my draft','what is in my draft ticket','read my unsent ticket','What’s in my draft?',
  'show me the demo draft order','inspect this order draft','Saturn, please read back my draft details.'])
  assert.deepEqual(parse(q),{action:'inspect'},q);
 assert.deepEqual(parse('show order ticket'),{action:'show',tab:'ticket'});
 assert.deepEqual(parse('check my ticket'),{action:'preview'});
 assert.deepEqual(parse('change my draft stop to 120'),{action:'adjust',stop:120});
});
test('switches require an unsent subject, exact prices and one unambiguous request',()=>{
 for(const q of ['switch to market','change my trade to pending','switch my position to limit',
  'change my order to market','switch ticket to stop limit','set draft to market at 100',
  'switch my draft to a pending order at 0','switch draft to limit at 1,23','switch ticket to limit at -10',
  'switch draft to pending at 20 lots','switch draft to stop at 1234567890123456',
  'change draft to market and buy','switch draft to market then cancel all orders',
  'switch draft to market and send','set draft to stop at 100 and set target to 125',
  'show my draft and cancel all','read my unsent ticket then buy','switch the draft to market?',
  'never switch my draft to market','switch draft to pending on NQ','switch the draft to market and check the size'])
  assert.ok([undefined,'clarify'].includes(parse(q)?.action),q);
});
