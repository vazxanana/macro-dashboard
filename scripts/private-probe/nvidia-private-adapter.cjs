'use strict';
// Dedicated private probe only. _t is the Academy transport's existing test
// seam. This does not call, configure, or change the product's paid routes.
const { buildDraftPrompt, decodeDraft } = require('../../api/_tester-code-draft.js');
const { request, send, parse } = require('../../api/_academy-llm.js')._t;
const URL = 'https://integrate.api.nvidia.com/v1/chat/completions';
const MODEL = 'nvidia/nemotron-3.5-lightning-30b-a3b';
const TASK = Object.freeze({
  operation: 'generate', language: 'pine', kind: 'indicator',
  prompt: 'Write a tiny Pine v6 indicator that plots close as its only series. Use exactly a version directive, an indicator declaration with a short title, and plot(close).',
});
const MAX_OUT = 144; // Allows the tiny indicator, short explanation and JSON syntax.
const CANCEL_MS = 25_000;

async function smoke(key, fetchOnce, cancel) {
  let count = 0, status = null;
  const out = classification => ({ http_status: status, valid_completion: classification === 'validated', classification });
  if (!key || typeof fetchOnce !== 'function' || cancel?.aborted) return out('not_sent');
  const config = {
    key, url: URL, model: MODEL, retries: 0, timeoutMs: CANCEL_MS, format: 'chat',
    authHeader: 'Authorization', body: { chat_template_kwargs: { enable_thinking: false } },
  };
  try {
    const { groundedSystem, input } = buildDraftPrompt(TASK);
    const reply = await send(config, request(config, { system: groundedSystem, prompt: input, maxOut: MAX_OUT }), {
      fetch: async (target, init) => {
        if (++count !== 1 || target !== URL || init.method !== 'POST' || init.redirect !== 'manual') {
          throw Error('Unexpected probe transport.');
        }
        const signal = cancel ? AbortSignal.any([init.signal, cancel]) : init.signal;
        signal.throwIfAborted();
        const r = await fetchOnce(target, { ...init, signal });
        status = r.status;
        return r;
      },
    });
    if (count !== 1) return out('not_sent');
    if (!reply.ok || status !== 200) {
      if (reply.timeout || cancel?.aborted) return out('interrupted');
      if (status === 200) return out('unreadable');
      return out(status == null ? 'transport_error' : 'http_error');
    }
    const { text, stop } = parse(reply.j);
    if (stop === 'length') return out('truncated');
    if (stop === 'refusal') return out('refused');
    if (stop === 'other') return out('stopped');
    if (!text) return out('empty');
    const draft = decodeDraft(text, TASK.operation, undefined);
    if (!draft.ok) return out('invalid_draft');
    // Static assertion only: never compile, interpret or execute provider output.
    // Accept safe title variation but no additional statements or series.
    const valid = draft.candidate.length <= 256 &&
      /^\/\/@version=6[ \t]*\r?\n[ \t]*indicator\([ \t]*(?:title[ \t]*=[ \t]*)?"[A-Za-z0-9 _.-]{1,48}"[ \t]*\)[ \t]*\r?\n[ \t]*plot\([ \t]*close[ \t]*\)[ \t]*$/.test(draft.candidate.trim());
    return out(valid ? 'validated' : 'unexpected_pine');
  } catch {
    return out('internal_error');
  }
}

if (require.main === module) {
  // Existing isolated runner only; the key is never read on local invocation.
  const allowed = process.env.GITHUB_ACTIONS === 'true' &&
    process.env.GITHUB_REF === 'refs/heads/dot/nvidia-private-probe-1219' &&
    process.env.GITHUB_EVENT_NAME === 'push' && process.env.GITHUB_RUN_ATTEMPT === '1' &&
    process.env.GITHUB_WORKFLOW === 'NVIDIA one-shot private test';
  if (!allowed) process.exitCode = 1;
  else smoke(String(process.env.NVIDIA_TEST_API_KEY || '').trim(), globalThis.fetch).then(result => {
    console.log(JSON.stringify(result));
    if (!result.valid_completion) process.exitCode = 1;
  }).catch(() => {
    console.log('{"http_status":null,"valid_completion":false,"classification":"internal_error"}');
    process.exitCode = 1;
  });
}
module.exports = { smoke };
