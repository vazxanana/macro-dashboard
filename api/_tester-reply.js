'use strict';

const { parseRaw } = require('../assets/cp-quant-schema.js');
const MAX_REPLY = 32768;
const WHY = Object.freeze({
  empty: 'The AI returned an empty reply. Try again.',
  tooLong: 'The AI reply was too long. Ask for a shorter answer.',
  unreadable: 'The AI reply did not contain a readable JSON object. Try a simpler request.',
  multiple: 'The AI returned more than one answer. Ask for a single answer.',
});
const CEILING = 'The configured AI spending limit cannot fit this request. Try a smaller request or check the provider pricing and limits.';

// Allow an explanatory sentence or a Markdown fence around one well-formed
// object. The strict parser still checks its contents; do not repair JSON,
// accept arrays, ignore a partial second object, or reflect provider text.
function parse(text) {
  if (typeof text !== 'string' || !text.trim()) return { ok:false, reason:'empty' };
  if (text.length > MAX_REPLY) return { ok:false, reason:'tooLong' };
  let depth = 0, start = -1, end = -1, inString = false, escaped = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (ch === '\\') escaped = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (depth && ch === '"') inString = true;
    else if (ch === '{') {
      if (depth === 0) {
        if (end !== -1) return { ok:false, reason:'multiple' };
        start = i;
      }
      depth++;
    } else if (ch === '}') {
      if (depth === 0) return { ok:false, reason:'unreadable' };
      if (--depth === 0) end = i + 1;
    } else if (depth === 0 && (ch === '[' || ch === ']')) {
      return { ok:false, reason:'unreadable' };
    }
  }
  if (start === -1 || end === -1 || depth !== 0) return { ok:false, reason:'unreadable' };
  const p = parseRaw(text.slice(start, end), MAX_REPLY);
  return p.ok ? { ok:true, value:p.value } : { ok:false, reason:'unreadable' };
}

function unwrapCode(code) {
  // Remove only an entire code fence. Preserve the code, including its
  // indentation, literals, comments and line endings, exactly as received.
  const fence = /^`{3}(?:python|py|pine|pinescript)?[ \t]*\r?\n(?:([\s\S]*?)\r?\n)?`{3}$/i.exec(code.trim());
  return fence ? (fence[1] || '') : code;
}

module.exports = { parse, unwrapCode, WHY, CEILING };
