'use strict';
// Dedicated private probe only. _t is the Academy transport's existing test
// seam. This does not call, configure, or change the product's paid routes.
const { unwrapCode } = require('../../api/_tester-reply.js');
const { request, send, parse } = require('../../api/_academy-llm.js')._t;
const URL = 'https://integrate.api.nvidia.com/v1/chat/completions';
const MODEL = 'nvidia/nemotron-3.5-lightning-30b-a3b';
const PROMPT = 'Return only three lines of Pine v6 (no Markdown): the version directive, indicator("Close Probe"), then plot(close).';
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
    const reply = await send(config, request(config, { prompt: PROMPT, maxOut: 96 }), {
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
    const candidate = unwrapCode(text).trim();
    if (!candidate) return out('empty');
    const valid = /^\/\/@version=6[ \t]*\r?\n[ \t]*indicator\([ \t]*"Close Probe"[ \t]*\)[ \t]*\r?\n[ \t]*plot\([ \t]*close[ \t]*\)[ \t]*$/.test(candidate);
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
