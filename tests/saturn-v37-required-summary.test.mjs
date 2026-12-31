import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {describeMarketRequirements}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const clear={missing:[],conflicts:[]};
test('Required markets use display names and omit empty requirements',()=>{
  assert.match(describeMarketRequirements(clear,['xau','xag']),/required destinations include gold, silver/i);
  assert.equal(describeMarketRequirements(clear,[]),'');
});
test('Missing and conflicting markets get separate explanations before comparison',()=>{
  const result=describeMarketRequirements({missing:['xag'],conflicts:['xau']},['xau','xag']);
  assert.match(result,/no eligible due chart for silver.*required and excluded, gold.*revise/i);
  assert.doesNotMatch(describeMarketRequirements({...clear,missing:['xau']},['xau']),/excluded/i);
  assert.doesNotMatch(describeMarketRequirements({...clear,conflicts:['xau']},['xau']),/eligible/i);
});
test('Malformed or unrelated market identifiers never appear in the reply',()=>{
  for(const [check,required] of [[null,['xau']],[clear,['private']],[clear,['constructor']],
    [{...clear,missing:['private']},['xau']],[{...clear,conflicts:['xag']},['xau']],[clear,[['xau']]]]){
    const result=describeMarketRequirements(check,required);
    assert.match(result,/could not verify/);
    assert.doesNotMatch(result,/private|constructor|silver|gold/i);
  }
});
