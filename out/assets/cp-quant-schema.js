/* Quant Lab draft schema, version 1 (21 Dec 2026, the owner's Quant Lab brief, section 4). A pure module for the page, a worker and Node
   tests. A draft is one of three branches: ready (a runnable native spec), clarify (questions, no spec) or unsupported (missing
   capabilities, no spec). validateDraft checks a draft STRICTLY and rejects rather than rewrites: unexpected keys at any depth, prototype
   keys, numeric strings, non-finite numbers, nulls, missing parameters, out-of-range values, fractional periods and fast >= slow. A spec
   that passes is also run through the engine's own cleanSpec and must come back identical, so the two can never disagree in silence.
   Nothing here runs a strategy, calls a model or sends an order. */
(function (root) {
  'use strict';
  const VERSION = 1;
  // the rules a draft may name, their inputs, limits and whether each must be a whole number: checked against CPSTRAT.RULES by a test
  const RULES = {
    cross: { p: { fast: [2, 200, 1], slow: [3, 400, 1] }, order: ['fast', 'slow'] },
    rsi: { p: { n: [2, 100, 1], lo: [5, 45, 0], hi: [55, 95, 0] } },
    macd: { p: { fast: [2, 100, 1], slow: [3, 200, 1], sig: [2, 100, 1] }, order: ['fast', 'slow'] },
    bb: { p: { n: [5, 200, 1], k: [0.5, 5, 0] } },
    engulf: { p: {} },
    engulffail: { p: { expiry: [1, 50, 1] } },
    sweep: { p: { n: [3, 300, 1] } },
    sequence: { p: { expiry: [10, 240, 1] } },
    donch: { p: { n: [3, 300, 1] } },
    // the 18 rules of 22 Dec 2026
    supertrend: { p: { n: [2, 100, 1], k: [0.5, 10, 0] } }, keltner: { p: { n: [5, 200, 1], k: [0.5, 6, 0] } }, squeeze: { p: { n: [5, 200, 1] } }, stoch: { p: { n: [3, 100, 1], lo: [5, 45, 0], hi: [55, 95, 0] } }, cci: { p: { n: [5, 200, 1], lvl: [50, 300, 0] } },
    adx: { p: { n: [3, 100, 1], min: [5, 60, 0] } }, psar: { p: { k: [0.005, 0.1, 0] } }, ichimoku: { p: { a: [3, 60, 1], b: [5, 120, 1] }, order: ['a', 'b'] }, heikin: { p: { n: [1, 20, 1] } }, inside: { p: {} }, pin: { p: { k: [1, 10, 0] } }, nr: { p: { n: [3, 50, 1] } },
    pullback: { p: { fast: [3, 100, 1], slow: [20, 400, 1] }, order: ['fast', 'slow'] }, prevday: { p: {} }, asia: { p: { end: [2, 14, 1] } }, stretch: { p: { n: [5, 300, 1], k: [1, 10, 0] } }, momentum: { p: { n: [3, 300, 1] } }, soldiers: { p: { n: [2, 8, 1] } },
  };
  // the spec's own keys: [min, max, whole number]; side is a word
  const SPEC = { atrN: [2, 100, 1], stopK: [0.3, 10, 0], targetR: [0.3, 20, 0], maxBars: [1, 1000, 1], costPct: [0, 100, 0], oos: [10, 60, 0], riskPct: [0.1, 5, 0] };
  const SIDES = ['long', 'short', 'both'];
  const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  const isObj = (o) => o !== null && typeof o === 'object' && !Array.isArray(o) && Object.getPrototypeOf(o) === Object.prototype;
  const BAD_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
  function keysOnly(o, allowed, path, errs) {
    for (const k of Object.keys(o)) if (BAD_KEYS.has(k) || !allowed.includes(k)) errs.push(`${path}.${k}: not allowed`);
    for (const k of allowed) if (!own(o, k)) errs.push(`${path}.${k}: missing`);
  }
  function numIn(v, [mn, mx, whole], path, errs) {
    if (typeof v !== 'number' || !Number.isFinite(v)) { errs.push(`${path}: must be a number`); return; }
    if (v < mn || v > mx) errs.push(`${path}: must be from ${mn} to ${mx}`);
    if (whole && !Number.isInteger(v)) errs.push(`${path}: must be a whole number`);
  }
  function strList(v, path, errs, max = 12) {
    if (!Array.isArray(v)) { errs.push(`${path}: must be a list`); return; }
    if (v.length > max) errs.push(`${path}: at most ${max}`);
    v.forEach((x, i) => { if (typeof x !== 'string' || x.length > 300) errs.push(`${path}[${i}]: must be text of at most 300 characters`); });
  }
  function validateSpec(spec, errs, path = 'spec') {
    if (!isObj(spec)) { errs.push(`${path}: must be an object`); return; }
    const R = RULES[spec.rule];
    keysOnly(spec, ['rule', 'p', 'side'].concat(Object.keys(SPEC)), path, errs);
    if (typeof spec.rule !== 'string' || !R || !own(RULES, spec.rule)) { errs.push(`${path}.rule: one of ${Object.keys(RULES).join(', ')}`); return; }
    if (!SIDES.includes(spec.side)) errs.push(`${path}.side: one of ${SIDES.join(', ')}`);
    for (const [k, lim] of Object.entries(SPEC)) if (own(spec, k)) numIn(spec[k], lim, `${path}.${k}`, errs);
    if (!isObj(spec.p)) { errs.push(`${path}.p: must be an object`); return; }
    keysOnly(spec.p, Object.keys(R.p), `${path}.p`, errs);
    for (const [k, lim] of Object.entries(R.p)) if (own(spec.p, k)) numIn(spec.p[k], lim, `${path}.p.${k}`, errs);
    if (R.order && typeof spec.p[R.order[0]] === 'number' && typeof spec.p[R.order[1]] === 'number' && !(spec.p[R.order[0]] < spec.p[R.order[1]])) errs.push(`${path}.p: ${R.order[0]} must be below ${R.order[1]}`);
  }
  // a draft: { version: 1, state: 'ready' | 'clarify' | 'unsupported', ... }; returns { ok, errors }
  function validateDraft(d, opts = {}) {
    const errs = [];
    if (!isObj(d)) return { ok: false, errors: ['draft: must be an object'] };
    if (d.version !== VERSION) errs.push(`version: must be ${VERSION}`);
    if (d.state === 'ready') {
      keysOnly(d, ['version', 'state', 'kind', 'spec', 'assumptions', 'unsupported'], 'draft', errs);
      if (d.kind !== 'strategy') errs.push("kind: must be 'strategy' (indicators come later)");
      validateSpec(d.spec, errs);
      if (own(d, 'assumptions')) strList(d.assumptions, 'assumptions', errs);
      if (own(d, 'unsupported')) { strList(d.unsupported, 'unsupported', errs); if (Array.isArray(d.unsupported) && d.unsupported.length) errs.push('unsupported: a ready draft has nothing unsupported'); }
      // the engine's own cleaning must not change a valid spec: no silent default
      const ST = opts.engine || (root && root.CPSTRAT);
      if (!errs.length && ST && ST.cleanSpec) { const c = ST.cleanSpec(d.spec); for (const k of Object.keys(d.spec)) if (JSON.stringify(c[k]) !== JSON.stringify(d.spec[k])) errs.push(`spec.${k}: the engine would read it as ${JSON.stringify(c[k])}`); }
    } else if (d.state === 'clarify') {
      keysOnly(d, ['version', 'state', 'questions'], 'draft', errs);
      if (!Array.isArray(d.questions) || !d.questions.length || d.questions.length > 8) errs.push('questions: one to eight');
      else d.questions.forEach((q, i) => { if (!isObj(q)) { errs.push(`questions[${i}]: must be an object`); return; } keysOnly(q, ['ask', 'choices'], `questions[${i}]`, errs); if (typeof q.ask !== 'string' || !q.ask || q.ask.length > 300) errs.push(`questions[${i}].ask: text`); strList(q.choices, `questions[${i}].choices`, errs, 8); });
    } else if (d.state === 'unsupported') {
      keysOnly(d, ['version', 'state', 'missing'], 'draft', errs);
      strList(d.missing, 'missing', errs); if (Array.isArray(d.missing) && !d.missing.length) errs.push('missing: say what is missing');
    } else errs.push("state: one of 'ready', 'clarify', 'unsupported'");
    return { ok: !errs.length, errors: errs };
  }
  // raw model text: parse it, refusing duplicate keys (JSON.parse keeps the last one silently) and anything over the size limit
  function parseRaw(text, maxBytes = 32768) {
    if (typeof text !== 'string') return { ok: false, errors: ['answer: not text'] };
    text = text.trim();
    const fenced = /^```(?:json)?[ \t]*\r?\n([\s\S]*?)\r?\n```$/i.exec(text);
    if (fenced) text = fenced[1].trim();
    if (text.length > maxBytes) return { ok: false, errors: ['answer: too long'] };
    const dup = /"((?:[^"\\]|\\.)*)"\s*:/g; let m; const stack = [new Set()];
    for (let i = 0; i < text.length; i++) { const ch = text[i];
      if (ch === '"') { dup.lastIndex = i; m = dup.exec(text); if (m && m.index === i) { const k = m[1]; if (stack[stack.length - 1].has(k)) return { ok: false, errors: [`answer: the key "${k}" appears twice`] }; stack[stack.length - 1].add(k); i = dup.lastIndex - 1; continue; }
        let j = i + 1; while (j < text.length && text[j] !== '"') { if (text[j] === '\\') j++; j++; } i = j; continue; }
      if (ch === '{') stack.push(new Set()); else if (ch === '}') { if (stack.length <= 1) return { ok: false, errors: ['answer: unmatched brace'] }; stack.pop(); } }
    try { return { ok: true, value: JSON.parse(text) }; } catch (e) { return { ok: false, errors: ['answer: not JSON'] }; }
  }
  // the plain words of a ready spec, built from the checked structure (so the words cannot describe a different test)
  function describe(spec) {
    const p = spec.p, side = { long: 'Buys only', short: 'Sells only', both: 'Buys and sells' }[spec.side];
    const entry = { cross: `the ${p.fast}-candle average crosses the ${p.slow}-candle average`, rsi: `RSI(${p.n}) comes back from below ${p.lo} or above ${p.hi}`, macd: `MACD(${p.fast}, ${p.slow}) crosses its ${p.sig}-candle signal line`, bb: `the close comes back inside the ${p.n}-candle bands at ${p.k} deviations`, donch: `the close breaks the highest high or lowest low of the last ${p.n} candles`, engulf: 'the current candle body engulfs the opposite prior body', engulffail: `the most recent engulfing setup fails beyond its opposite wick within ${p.expiry} candles`, sweep: `a prior ${p.n}-candle range extreme is swept and price closes back inside without sweeping both sides`, sequence: `the M15 tap, M5 engulf and opposite M1 break sequence completes within ${p.expiry} minutes on a one-minute chart`,
      supertrend: `the Supertrend line (${p.n}, ${p.k}) flips sides`, keltner: `the close moves outside the Keltner channel (${p.n}, ${p.k} ATR)`, squeeze: `a ${p.n}-candle volatility squeeze releases, on the close's side of the average`, stoch: `the Stochastic(${p.n}) comes back from below ${p.lo} or above ${p.hi}`, cci: `the CCI(${p.n}) comes back from beyond ${p.lvl} or minus ${p.lvl}`,
      adx: `the ${p.n}-candle direction lines cross with the ADX at ${p.min} or more`, psar: `the Parabolic SAR (step ${p.k}) flips sides`, ichimoku: `the ${p.a} and ${p.b} Ichimoku lines cross outside the cloud`, heikin: `the Heikin-Ashi candles change colour after ${p.n} or more of the other`, inside: 'the close breaks the candle that held an inside candle', pin: `a candle leaves a wick at least ${p.k} times its body and closes at the other end`,
      nr: `the close breaks the narrowest candle of the last ${p.n}`, pullback: `price touches the ${p.fast} average and closes back with the ${p.slow} trend`, prevday: "the first close of the day breaks the previous day's high or low", asia: `the first close breaks the 00:00 to ${p.end}:00 UTC range`, stretch: `price turns back from more than ${p.k} ATR away from the ${p.n} average`, momentum: `the close crosses the close ${p.n} candles ago`, soldiers: `${p.n} candles in a row close the same way` }[spec.rule];
    return [`${side}, when ${entry}, entering at the next candle's open.`, `Stop ${spec.stopK} x ATR(${spec.atrN}) from the entry; target ${spec.targetR} R; out after ${spec.maxBars} candles at most.`, `Cost ${spec.costPct}% of the stop distance on every trade; ${spec.riskPct}% of the account risked a trade; the newest ${spec.oos}% of candles kept unseen.`];
  }
  const api = { VERSION, RULES, SPEC, SIDES, validateDraft, validateSpec: (s, o) => { const e = []; validateSpec(s, e); return { ok: !e.length, errors: e }; }, parseRaw, describe };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.CPQUANT = api;
})(typeof window !== 'undefined' ? window : globalThis);
