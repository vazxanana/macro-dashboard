import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {answer} from '../cloudflare/src/ai-binding.mjs';
test('unapproved Workers AI inference and file conversion have no runtime entry point',async()=>{
  let calls=0;
  const response=await answer('{"model":"@cf/free-fixture","messages":[]}',{run:async()=>{calls++;}});
  assert.equal(response.status,503);assert.equal(calls,0);
  assert.equal((await response.json()).error.type,'paid_model_required');
  const src=readFileSync(new URL('../cloudflare/src/worker.mjs',import.meta.url),'utf8');
  const conf=readFileSync(new URL('../cloudflare/wrangler.jsonc',import.meta.url),'utf8');
  assert.doesNotMatch(src,/toMarkdown|installAiFetch|\benv\.AI\b/);
  assert.doesNotMatch(conf,/"ai"\s*:/);
  assert.match(src,/testerCreditFence\(env.STORE_DB\)/,'existing funded reservation stays wired');
});
