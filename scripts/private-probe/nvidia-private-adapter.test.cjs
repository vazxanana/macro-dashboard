'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const { smoke } = require('./nvidia-private-adapter.cjs');
const key = 'not-a-real-key';
const endpoint = 'https://integrate.api.nvidia.com/v1/chat/completions';
const pine = '//@version=6\nindicator("Close Probe")\nplot(close)';
function completion(content, finish_reason = 'stop') {
  return Response.json({ choices: [{ message: { content }, finish_reason }] });
}
test('calls the actual transport exactly once with a bounded synthetic Pine prompt', async () => {
  let calls = 0;
  const result = await smoke(key, async (target, init) => {
    calls++;
    assert.equal(target, endpoint);
    assert.equal(init.redirect, 'manual');
    assert.equal(new Headers(init.headers).get('authorization'), 'Bearer ' + key);
    const body = JSON.parse(init.body);
    assert.deepEqual(body, {
      model: 'nvidia/nemotron-3.5-lightning-30b-a3b', max_tokens: 96,
      chat_template_kwargs: { enable_thinking: false },
      messages: [{ role: 'user', content: 'Return only three lines of Pine v6 (no Markdown): the version directive, indicator("Close Probe"), then plot(close).' }],
    });
    assert.equal(init.signal.aborted, false);
    return completion(pine);
  });
  assert.equal(calls, 1);
  assert.deepEqual(result, { http_status: 200, valid_completion: true });
});
test('rejects truncation, malformed content, provider failure, and redirects without replay', async () => {
  for (const [status, response] of [[200, completion(pine, 'length')], [200, completion('OK')], [429, Response.json({}, { status: 429 })], [302, Response.redirect(endpoint)]]) {
    let calls = 0;
    assert.deepEqual(await smoke(key, async () => { calls++; return response; }), { http_status: status, valid_completion: false });
    assert.equal(calls, 1);
  }
});
test('cancellation aborts the single request; missing key and pre-cancel send nothing', async () => {
  const controller = new AbortController();
  let calls = 0;
  const probe = smoke(key, async (_, { signal }) => {
    calls++;
    return new Promise((resolve, reject) => signal.addEventListener('abort', () => reject(signal.reason), { once: true }));
  }, controller.signal);
  controller.abort();
  const failure = { http_status: null, valid_completion: false };
  assert.deepEqual(await probe, failure);
  assert.deepEqual(await smoke(key, () => { calls++; }, controller.signal), failure);
  assert.deepEqual(await smoke('', () => { calls++; }), failure);
  assert.equal(calls, 1);
});
