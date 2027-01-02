import test from 'node:test';
import assert from 'node:assert/strict';
import hyperion from '../api/_hyperion.js';
import care from '../api/_care.js';

const owner={u:'owner'};
test('Saturn text answers lead with the point and allow requested depth and formatting',()=>{
  const prompt=hyperion.talkSystem({now:'Fixture data'},owner);
  assert.match(prompt,/Answer first in their language/);
  assert.match(prompt,/Default to one or two short sentences/);
  assert.match(prompt,/ask for details, steps, examples, a comparison or a list, give the full explanation or format/);
  assert.doesNotMatch(prompt,/No lists|no headings|spoken conversation/i);
  assert.ok(prompt.includes('Fixture data'));
  assert.ok(prompt.includes(care.RULE));
  assert.ok(prompt.includes('Return only JSON: {"reply":"your words"}'));
});

test('spoken responses retain the voice-specific instructions and existing limits',()=>{
  const spoken=hyperion.talkSystem({aloud:true},owner);
  assert.match(spoken,/spoken conversation.*One or two short sentences.*misheard word/);
  assert.match(spoken,/No lists, no headings/);
  assert.doesNotMatch(spoken,/Default to one or two/);
  assert.ok(spoken.includes(care.RULE));
});

test('longer requested replies pass through intact and other companion prompts stay unchanged',()=>{
  const reply='1. Check the interval.\n2. Select the chart.\n3. Add the drawing.\n4. Verify the result.';
  assert.equal(hyperion.decodeTalk(JSON.stringify({reply})),reply);
  for(const u of ['fred','macro']){
    const prompt=hyperion.talkSystem({},{u});
    assert.match(prompt,/one to four short sentences/);
    assert.doesNotMatch(prompt,/Default to one or two/);
  }
});
