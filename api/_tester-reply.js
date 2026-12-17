'use strict';
// Reading a model's reply (17 Dec 2026). Chat models often wrap the JSON they were asked for in a code fence or a sentence.
// This finds the one JSON object in the reply (a fence or a sentence around it sits outside the braces, so it is simply skipped) and hands it to the strict parser; it repairs nothing (a trailing comma or single
// quotes still fail) and never passes provider text on. A reply with no object, or with more than one, is named as such.
const schema = require('../assets/cp-quant-schema.js');
const WHY = {
  empty: 'The AI returned nothing. Try again.',
  not_json: 'The AI reply could not be read. Try again, or ask for something simpler.',
  several: 'The AI returned more than one answer. Ask for one.',
};
function extract(text) {
  if (typeof text !== 'string' || !text.trim()) return { ok: false, reason: 'empty' };
  const s = text.trim();
  const objects = []; let depth = 0, start = -1, inStr = false, esc = false;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (inStr) { if (esc) esc = false; else if (ch === '\\') esc = true; else if (ch === '"') inStr = false; continue; }
    if (ch === '"') { if (depth > 0) inStr = true; continue; }
    if (ch === '{') { if (depth === 0) start = i; depth++; }
    else if (ch === '}' && depth > 0) { depth--; if (depth === 0) objects.push(s.slice(start, i + 1)); }
  }
  if (!objects.length) return { ok: false, reason: 'not_json' };
  if (objects.length > 1) return { ok: false, reason: 'several' };
  return { ok: true, text: objects[0] };
}
function parse(text) {
  const e = extract(text); if (!e.ok) return e;
  const p = schema.parseRaw(e.text);
  return p.ok ? { ok: true, value: p.value } : { ok: false, reason: 'not_json' };
}
// code a model put inside the "code" field: a surrounding markdown fence and curly quotes are not part of the program
function cleanCode(code) {
  let s = String(code).replace(/\r\n/g, '\n').trim();
  const f = s.match(/^```[a-zA-Z0-9_-]*[ \t]*\n([\s\S]*?)\n?```$/);
  if (f) s = f[1];
  return s.replace(/[\u201C\u201D]/g, '"').replace(/[\u2018\u2019]/g, "'");
}
const CEILING = 'The daily limit is too small for one request at the configured prices. If this provider is free, set its prices to 0; otherwise raise the limit.';
module.exports = { extract, parse, cleanCode, WHY, CEILING };
