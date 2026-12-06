// The Edge lab's one-file summary (9 Nov 2026, performance pass): /edge-lab.html used to download every study's full
// result.json on each load and again every two minutes (about 7 MB decoded, 57 requests). `slimStudy` keeps exactly the
// fields the page reads (system, variantsTried, verdict, best, baseline, years, notes and per candidate rule / verdict /
// IS and OOS stats / years, plus a sampled equity curve where the study lists its trades); research/edge/build.mjs writes them for every study into <out>/research/edge/lab.json.
// The full result.json files are still published for "Open raw" and anything else that reads them.
const STAT = ['exp', 'R', 'n', 'wr', 'maxDD', 't'];
const VKEYS = ['verdict', 'primary', 'label', 'status', 'decision'];
const pick = (o, keys) => { const r = {}; for (const k of keys) if (o[k] !== undefined) r[k] = o[k]; return r; };
const obj = (o) => o && typeof o === 'object' && !Array.isArray(o);

function stat(s) { return obj(s) ? pick(s, STAT) : undefined; }
function years(y) {
  if (!y || typeof y !== 'object') return undefined;
  const one = (s) => (typeof s === 'number' || typeof s === 'string') ? s : obj(s) ? pick(s, ['year', 'y', ...STAT]) : null;
  if (Array.isArray(y)) return y.map(one).filter((s) => s != null);
  const r = {}; for (const k of Object.keys(y)) { const s = one(y[k]); if (s != null) r[k] = s; } return r;
}
function verdict(v) { return obj(v) ? pick(v, VKEYS) : v; }
function side(b) {
  if (!obj(b)) return undefined;
  const r = {}; if (b.is) r.is = stat(b.is); if (b.oos) r.oos = stat(b.oos); if (b.years) r.years = years(b.years); return r;
}
export function slimCandidate(c) {
  if (!obj(c)) return c;
  const r = {}; if (c.rule != null) r.rule = c.rule; if (c.verdict !== undefined) r.verdict = verdict(c.verdict);
  if (c.is) r.is = stat(c.is); if (c.oos) r.oos = stat(c.oos); if (c.years) r.years = years(c.years); return r;
}
function baseline(bl) {
  if (!obj(bl)) return undefined;
  if (bl.is || bl.oos) return side(bl);
  const r = {}; for (const k of Object.keys(bl)) { const v = bl[k]; if (obj(v) && (v.is || v.oos)) r[k] = side(v); } return r;
}
// Equity curve (9 Nov 2026 design pass): only when the study publishes its own per-trade list (a top-level `trades` array of
// objects with a numeric R, in time order). Cumulative R is sampled to at most EQ_POINTS points (always keeping the last);
// the max drawdown and the low are taken from the full series, so a sampled curve cannot hide them. No list, no curve.
export const EQ_POINTS = 48;
const r2 = (v) => Math.round(v * 100) / 100;
const when = (t) => { const v = t.d ?? t.date ?? t.exit ?? t.entry ?? t.at; return typeof v === 'string' ? v.slice(0, 10) : undefined; };
export function equityOf(trades) {
  if (!Array.isArray(trades) || trades.length < 10) return undefined;
  const rs = trades.map((t) => (obj(t) && typeof t.R === 'number' && isFinite(t.R) ? t.R : null));
  if (rs.some((v) => v === null)) return undefined;
  let cum = 0, peak = 0, dd = 0, lo = 0; const curve = rs.map((v) => { cum += v; if (cum > peak) peak = cum; if (peak - cum > dd) dd = peak - cum; if (cum < lo) lo = cum; return cum; });
  const n = curve.length, k = Math.min(EQ_POINTS, n), pts = [];
  for (let i = 0; i < k; i++) pts.push(r2(curve[Math.round((i + 1) * n / k) - 1]));
  const r = { n, total: r2(cum), maxDD: r2(dd), low: r2(lo), pts };
  const a = when(trades[0]), z = when(trades[n - 1]); if (a) r.from = a; if (z) r.to = z;
  return r;
}
// A study's description in plain words (6 Dec 2026): the grey line under each study's name showed file paths and code names
// ("council/engine.mjs buildSetup", "api/_ictlab.js runMarket (the desk's signals / isASetup / ...)"). Only those are taken out:
// a path or file name (council/x.mjs, frozen.mjs, backtest.json, council-data ...) and the camelCase code names that sit with
// one, with the separator or preposition that tied them in and any bracket left empty. A description with no path is returned
// exactly as stored; one with nothing readable left becomes '' (the page then shows no line). Wording only: no number changes.
const SYS_FILE = /(?:[\w.@-]+\/)*[\w.@-]*[\w-]\.(?:mjs|cjs|js|json|md|py|cs|mq5|csv|html|txt)\b/g;
const SYS_DIR = /\b(?:council-data|council|ict|api|assets|research|scripts|tests)\/[\w./@-]*|\bcouncil-data\b/g;
const SYS_IDENT = /\b[a-z][a-z0-9]+(?:[A-Z][A-Za-z0-9]*)+\b/g;
const M = '\u0000', SEP = '(?:[/+×=&]|\\bx\\b)';
const re = (s) => new RegExp(s, 'g');
export function plainSystem(s) {
  if (typeof s !== 'string') return s;
  const t = s.replace(SYS_FILE, M).replace(SYS_DIR, M);
  return t.includes(M) ? readable(unmark(t, false)) : s;
}
// The same for a study's verdict line (headline) and its notes (6 Dec 2026), which are sentences, not a label:
// - the pre-registration file is said in words ("Pre-registered in PREREGISTRATION.md" → "Pre-registered", "before
//   PREREGISTRATION.md was written" → "before the pre-registration was written"), RESULT.md is "the report" (the page's
//   Report button), a backtest file is "the backtest", and "council-data's HistData files" are "the stored HistData files";
// - a clause whose subject was a file ("api/bars.js asks for …", "… was not changed") goes whole, and so does one that only
//   pointed at a file ("so there is no proposal.md", "see run.mjs for details");
// - everything else as in plainSystem. Wording only: no number, n, t or verdict word is changed.
const PREREG = '(?:PREREGISTRATION|preregistration|PLAN)\\.md';
const VERB = '(?:shows?|asks?|was|is|are|were|has|have|gives?|reads?|writes?|carries|holds?|names?|says?|runs?|keeps?|lists?)';
export function plainText(s) {
  if (typeof s !== 'string') return s;
  if (!new RegExp(SYS_FILE.source).test(s) && !new RegExp(SYS_DIR.source).test(s)) return s;
  let t = s
    .replace(new RegExp('(pre-?regist\\w*(?: bar)?),? (?:in )?`?' + PREREG + '`?', 'gi'), '$1')
    .replace(re('\\b(in|before|after|until) `?' + PREREG + '`?'), '$1 the pre-registration')
    .replace(/'s `?RESULT\.md`?/g, '\'s report').replace(/\b(in|see|from|per) (?:the )?`?RESULT\.md`?/g, '$1 the report')
    .replace(/\b(?:the )?`?backtest[\w-]*\.json`?/g, (m) => (m.startsWith('the ') ? 'the ' : '') + 'backtest')
    .replace(/\s*\(`tradeT`[^()]*\)/g, '').replace(/`tradeT`/g, 'the trade t')
    .replace(/\bunder ict\/(?=[\s,.;)])/g, 'in the ICT desk\'s code')
    .replace(/\bcouncil-data's (?:[\w.@-]+\/)+[\w.@-]*[\w-]/g, 'a stored file')
    .replace(/\bcouncil-data's\b/g, 'the stored');
  t = t.replace(SYS_FILE, M).replace(SYS_DIR, M).replace(re('`\\s*' + M + '\\s*`'), M);
  if (!t.includes(M)) return t;
  // a code name goes only when it is quoted or sits with a file (maxDD or signalAt alone are the study's own words)
  const id = SYS_IDENT.source;
  t = t.replace(re('`' + id + '`'), M).replace(re(M + '\\s+' + id), M).replace(re(id + '\\s+' + M), M)
    .replace(re('\\s*,?\\s*\\b(?:so\\s+)?(?:there is no|see|for details see)\\s+' + M + '(?:\\s+for (?:the )?details)?(?=\\s*[.;,)]|$)'), '')
    .replace(re('(^|[(;:]\\s*|[.]\\s+)' + M + '(?:\\s*[\\w\'-]*\\s*' + M + ')*\\s+' + VERB + '\\b(?:[^;:()]|\\([^()]*\\))*?(?=[;:)]|\\.\\s|\\.$|$)'), '$1')
    .replace(re('\\s*\\b(?:against|with|from|to|by|than|via|under)\\s+' + M), M);
  t = unmark(t, true)
    .replace(/\(\s*[;:,]?\s*\)/g, '').replace(/\s*[:;,]\s*(?=\.(?:\s|$))/g, '').replace(/\(\s*[;:,]\s*/g, '(')
    .replace(/\s+([.,;:)])/g, '$1').replace(/\s{2,}/g, ' ').trim();
  return /[A-Za-z]{2}/.test(t) ? t : '';
}
function unmark(t, text) {
  const run = re(M + '(?:\\s*(?:' + SEP + '|\\band\\b)?\\s*' + M + ')+');
  if (!text) t = t.replace(SYS_IDENT, M);
  return t.replace(run, M)
    .replace(re(M + '(?:\\s*,\\s*' + M + ')+(?=\\s*\\w)'), M + ',')
    .replace(re(M + '(?:\\s*,\\s*' + M + ')+'), M)
    .replace(re('\\s*(' + SEP + ')\\s*' + M + '\\s*' + SEP + '\\s*'), ' $1 ')
    .replace(re('(\\w)\\s*(' + SEP + ')\\s*' + M + '\\s+(?=[A-Za-z])'), '$1 $2 ')
    .replace(re('\\s*(?:' + SEP + '|\\b(?:and|on|in|of|over)\\b)\\s*' + M), M).replace(run, M)
    .replace(re(M + '\\s*' + SEP + '\\s*(?=[,;:.)]|$)'), M)
    .replace(re('([.;:]\\s*)' + M + '\\s*' + SEP + '\\s*'), '$1')
    .replace(re('\\s*\\(\\s*' + M + '\\s*\\)'), '')
    .replace(re('\\(\\s*' + M + '\\s*(?:[,;:]|' + SEP + ')?\\s*'), '(')
    .replace(re('\\s*[,;:]\\s*' + M + '\\s*(?=[,;:.)]|$)'), '')
    .replace(re('\\s*' + M + '\\s*(?=[,;:.)]|$)'), '')
    .replace(re('^\\s*' + M + '\\s*(?:[,;:]|' + SEP + ')?\\s*'), '')
    .replace(re('\\s*' + M + '\\s*'), ' ')
    .trim();
}
// plainSystem's result: '' when nothing readable is left
const readable = (t) => (/[A-Za-z]{2}/.test(t) ? t : '');

export function slimStudy(d) {
  if (!obj(d)) return {};
  const r = {};
  if (d.system != null) { const sys = plainSystem(d.system); if (sys !== '') r.system = sys; }
  if (d.variantsTried != null) r.variantsTried = d.variantsTried;
  if (d.verdict !== undefined) r.verdict = verdict(d.verdict);
  if (Array.isArray(d.candidates)) r.candidates = d.candidates.map(slimCandidate);
  if (d.best != null) r.best = obj(d.best) ? slimCandidate(d.best) : d.best;
  if (d.baseline) r.baseline = baseline(d.baseline);
  if (d.years) r.years = years(d.years);
  if (d.notes) r.notes = Array.isArray(d.notes) ? d.notes.map(plainText).filter((s) => s !== '') : typeof d.notes === 'string' ? plainText(d.notes) : d.notes;
  if (r.notes === '' || (Array.isArray(r.notes) && !r.notes.length)) delete r.notes;
  const eq = equityOf(d.trades); if (eq) r.equity = eq;
  return r;
}

// A study's plain title for the Edge lab (6 Dec 2026): the first "# " heading of its RESULT.md, without what the page shows
// elsewhere (a "Result:" lead, the folder name as a lead, "(result, 24 Nov 2026)" / "(from 2026-11-13)" / "(edge research: `x`)"
// asides, a trailing ": result"). Wording only: a verdict written in the heading ("FAIL, 0 of 35 survive") is kept as written.
// Returns '' when nothing readable is left; the page then falls back to its own name for the folder.
const MONTHS = 'Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec';
export function studyTitle(md, topic) {
  const line = String(md || '').split('\n').slice(0, 8).find((l) => /^#\s+\S/.test(l));
  if (!line) return '';
  let t = line.replace(/^#\s+/, '').replace(/`([^`]*)`/g, '$1').replace(/\*\*?|__/g, '').trim();
  const id = String(topic || '');
  t = t.replace(/^result\s*[:—-]\s*/i, '');
  if (id && t.toLowerCase().startsWith(id.toLowerCase())) t = t.slice(id.length).replace(/^\s*[:—-]\s*/, '');
  const dated = new RegExp('\\b(19|20)\\d{2}-\\d{2}-\\d{2}\\b|\\b\\d{1,2} (' + MONTHS + ')[a-z]* (19|20)\\d{2}\\b', 'i');
  t = t.replace(/\s*\(([^()]*)\)/g, (m, inner) => (/\bresults?\b|edge research/i.test(inner) || dated.test(inner)) ? '' : m);
  t = t.replace(/\s*[:—-]\s*results?\s*$/i, '').replace(/([?!])\s*results?\s*$/i, '$1').replace(/^results?\s*$/i, '').replace(/[\s:;,—-]+$/, '').trim();
  if (!t) return '';
  t = t.charAt(0).toUpperCase() + t.slice(1);
  return t.length > 140 ? t.slice(0, 139).replace(/\s+\S*$/, '') + '…' : t;
}

// Market names for the Edge lab (6 Dec 2026), from the site's instrument table (the Desk's @ms-inst block in
// market-structure.html, the one Charts Pro copies): code → name, so a rule written as "long SPX500" reads "long S&P 500".
// Codes: the table's key and its label without the slash (XAU, XAUUSD, NAS100, SPX500, US500, EURUSD ...). Names: a currency
// pair as its label (EUR/USD), a metal in lower case (gold, silver), an index or a coin by its name (Nasdaq 100, Bitcoin).
export function marketNames(html) {
  const s = String(html || ''), a = s.indexOf('// @ms-inst:start'), b = s.indexOf('// @ms-inst:end');
  if (a < 0 || b < a) return {};
  let inst;
  try { inst = new Function(s.slice(a, b) + '\nreturn INSTRUMENTS;')(); } catch (e) { return {}; }
  const out = {};
  for (const [key, v] of Object.entries(inst || {})) {
    if (!obj(v) || typeof v.label !== 'string') continue;
    const name = v.group === 'Forex' ? v.label : v.group === 'Metals' && v.name ? v.name.toLowerCase() : v.name || v.label;
    for (const c of [key, v.label.replace('/', '')]) { const u = c.toUpperCase(); if (/^[A-Z][A-Z0-9]{2,7}$/.test(u)) out[u] = name; }
  }
  return out;
}
