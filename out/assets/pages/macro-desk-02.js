(async function () {
  // members only (9 Nov security fix): /api/me reads the HttpOnly session cookie set by the desk's sign-in; the council files
  // behind /cdata answer only signed-in sessions. GitHub Pages / local copies read the public raw files as before (no check there).
  if (/^https?:$/.test(location.protocol) && !/github\.io$/.test(location.hostname)) {
    var me = null; try { var mr = await fetch('/api/me', { cache: 'no-store', credentials: 'same-origin' }); me = mr.ok ? (await mr.json()).account : null; } catch (e) {}
    if (!me) { document.querySelector('main.wrap').style.display = 'none'; document.getElementById('md-gate').hidden = false; var sw = document.querySelector('.hdr-sw'); if (sw) sw.hidden = true; var w = document.getElementById('when'); if (w) w.textContent = 'Signed out'; return; }
    if (me.role === 'owner') document.querySelectorAll('[data-mx-owner]').forEach(function (el) { el.hidden = false; });
  }
  var BASE = (/^https?:$/.test(location.protocol) && !/github\.io$/.test(location.hostname) ? location.origin + '/cdata/' : 'https://raw.githubusercontent.com/vazxanana/macro-dashboard/council-data/');
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var num = function (v) { return v != null && isFinite(+v); };
  var sg = function (v, d) { return !num(v) ? '—' : (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(+v).toFixed(d == null ? 2 : d); };
  var pct = function (v) { return num(v) ? Math.round(v * 100) + '%' : '—'; };
  var ago = function (iso) { if (!iso) return ''; var m = Math.round((Date.now() - Date.parse(iso)) / 60000); return m < 1 ? 'just now' : m < 60 ? m + ' min ago' : m < 1440 ? Math.round(m / 60) + ' h ago' : Math.round(m / 1440) + ' d ago'; };
  // 6 Dec 2026: ISO dates inside the council's sentences ("positions as of 2026-12-01", "(2026-12-03)") read "1 Dec" like the rest of
  // the page; a date in another year keeps its year ("27 Dec 2025"). Clock times stay as written (the times say UTC where they are UTC)
  // 6 Dec 2026: "50-day average (= the 10-week average)" wrapped to two lines in the This week card on a phone; where room is short the
  // label drops its "(= …)" equivalence (the level table keeps the full name)
  var lvShort = function (t) { return String(t == null ? '' : t).replace(/\s*\(= [^()]*\)/g, ''); };
  // 6 Dec 2026: a council sentence that names its study by path ("(research/edge/rulebook-stress C5: after such days …)") reads
  // "(the rule book's stress study, C5: …)"; no file or folder names on the page
  // 6 Dec 2026: "Brier 0.2461" meant nothing to a reader; each score now says in words how it stands against the base rate it is
  // quoted with, or against a coin flip (0.25) when no base is given. Lower is better; within 0.005 counts as the same
  // 6 Dec 2026: the strategist's lines in the page's words: a real minus sign before a number, and the score's AUCTION label as "no macro edge"
  var mdPlain = function (t) { return String(t == null ? '' : t).replace(/AUCTION \(no macro edge\)/g, 'no macro edge').replace(/ Speaks\b/g, ' speaks').replace(/\bthe 10Y real yield moved (\d+(?:\.\d+)?) bp on average \(absolute\) vs (\d+(?:\.\d+)?) bp on matched days; (\d+) of (\d+) events above their controls\./g, 'the 10-year real yield moved $1 bp on average, up or down, against $2 bp on comparable days without the release; $3 of the $4 release days moved more than their comparison days.').replace(/(^|\. )10Y TIPS moved /g, '$1The 10-year real yield (TIPS) moved ').replace(/\(IC \+0\.15, > \+0\.25 up 69%\)/g, '(a rank correlation of +0.15 with the next 4 weeks; above +0.25, gold was higher 4 weeks later 69% of the time)').replace(/\b(?:EUR|GBP|JPY|CHF|AUD|NZD|CAD|USD) (ECB|BoE|BOE|BoJ|BOJ|SNB|RBA|RBNZ|BoC|BOC|FOMC|Fed)\b/g, '$1').replace(/\(AUCTION\)/g, '(no macro edge)').replace(/\bAUCTION\b/g, 'no macro edge').replace(/(^|[\s(\[])-(?=\d)/g, '$1\u2212')
    .replace(/\b(real yield|DXY|2Y|curve) (\d+)w z ([\u2212+-]?)(\d+(?:\.\d+)?)/g, function (m, k, w, sg, v) { var neg = sg === '\u2212' || sg === '-', cv = k === 'curve', nm = { 'real yield': 'real yields', DXY: 'the dollar', '2Y': 'the 2-year yield', curve: 'the yield curve' }[k] + ' over ' + w + ' weeks'; if (+v === 0) return nm + ' at its usual pace (neutral)'; return nm + ' ' + v + ' standard deviations on the ' + (cv ? (neg ? 'flattening' : 'steepening') : (neg ? 'rising' : 'falling')) + ' side of usual (' + (neg ? 'against gold' : 'supports gold') + ')'; })
    .replace(/\bnext-day P\(up\) /g, 'chance of a higher close the next day ')
        .replace(/(\d+% chance it is higher by [^,()]+), base (\d+%)\)/g, '$1; usually $2)')
        // 6 Dec 2026: an older odds line kept each market's own label ("Kalshi Hike 25bps 97%, Polymarket 25 bps increase 97%"); one wording, as council/hard-data.mjs oddsLine now writes it
        .replace(/\b(Kalshi|Polymarket) (Hike (\d+) ?bps|Cut (\d+) ?bps|(\d+) bps increase|(\d+) bps decrease|Fed maintains rate|No change) (\d+%)/g, function (m, src, lab, h1, c1, h2, c2, p) { var n = h1 || h2 || c1 || c2; return src + ' ' + p + ' on ' + (n ? 'a ' + n + ' bp ' + (h1 || h2 ? 'hike' : 'cut') : 'no change'); })
        // 6 Dec 2026: the veteran's lines in the page's words: no "auction", a gold price and the 10-week average in dollars, the move models' error measures named
        .replace(/\bno edge: auction\b/g, 'no edge')
        .replace(/\bgold (\d{4,5})\.\d{1,2}(?=,)/g, function (m, v) { return 'gold $' + (+v).toLocaleString('en-US'); })
        .replace(/\b(10-week average) (\d{4,5})\b/g, function (m, k, v) { return k + ' $' + (+v).toLocaleString('en-US'); })
        .replace(/\bon both MAE and QLIKE\b/g, 'on both error measures (MAE and QLIKE)')
        .replace(/\b(Mon|Tue|Wed|Thu|Fri|Sat|Sun), 0?(\d{1,2}) (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\b/g, '$1 $2 $3')
        .replace(/\b10Y real ([\u2212+]?\d+(?:\.\d+)?) bp\b/g, 'the 10-year real yield $1 bp').replace(/\bHY ([\u2212+]?\d+(?:\.\d+)?) bp\b/g, 'high-yield bond spreads $1 bp')
        .replace(/\bVIX ([\u2212+]?\d+(?:\.\d+)?) on the week\b/g, 'the VIX $1 points on the week')
        .replace(/(^|[\s(,·])2Y ([\u2212+]\d+(?:\.\d+)?) bp\b/g, '$1the 2-year yield $2 bp').replace(/(^|[\s(,·])curve ([\u2212+]\d+(?:\.\d+)?) bp\b/g, '$1the yield curve $2 bp')
        .replace(/(^|[\s(,·])(?:10Y )?breakeven ([\u2212+]\d+(?:\.\d+)?) bp\b/g, '$1the 10-year breakeven $2 bp')
        .replace(/\bon the (\d+)-day walk-forward replay the gold calls\b/g, 'on $1 days of replay that use only what was known each day, the gold calls')
        .replace(/ \(Brier (\d(?:\.\d+)?) vs (\d(?:\.\d+)?) for a coin flip, Pesaran-Timmermann ([\u2212+]?\d+(?:\.\d+)?|n\/a)\)/g, function (m, b, c, pt) { return ' (error score ' + b + ', 0 is perfect, against ' + c + ' for a coin flip' + (pt === 'n/a' ? '' : '; timing test ' + pt + ', where above 1.96 would mean real skill') + ')'; })
    .replace(/ \(vote (up|down|flat)\)/g, function (m, d) { return d === 'up' ? ' (counts for gold)' : d === 'down' ? ' (counts against gold)' : ' (neutral for gold)'; })
    .replace(/; score z \((\d+)-week (fall|rise)\) ([\u2212+-]?)(\d+(?:\.\d+)?)/g, function (m, w, d, sg, v) { var neg = sg === '\u2212' || sg === '-', side = neg === (d === 'fall') ? 'rising' : 'falling', helps = !neg; return '; in the score, its ' + w + '-week change sits ' + v + ' standard deviations on the ' + side + ' side of usual, which ' + (+v === 0 ? 'is neutral' : helps ? 'supports gold' : 'counts against gold'); })
    .replace(/\bmacro tilt (up|down) (\d+) pts?\b/g, function (m, d, n) { return 'macro tilt ' + d + ' ' + n + (n === '1' ? ' point' : ' points'); })
    .replace(/\b(\d+(?:st|nd|rd|th)) pct\b/g, '$1 percentile')
    .replace(/(^|[.:!?] )?\bUSD (?:Federal Funds Rate|FOMC Statement)\b/g, function (m, st, off) { return st || off === 0 ? (st || '') + 'The Fed decision' : 'the Fed decision'; })
    // 6 Dec 2026, the morning report's Markets tab as written before the writer's fix: a yield's weekly change in points with no unit,
    // the other majors at five decimals, a level's label with its own bracket
    .replace(/\b(real yield \d+(?:\.\d+)?%) \(([+\u2212-]?)(\d+(?:\.\d+)?) on the week\)/g, function (m, l, sg, v) { var bp = Math.round(parseFloat(v) * 100); return l + ' (' + (bp === 0 ? '' : sg === '-' || sg === '\u2212' ? '\u2212' : '+') + bp + ' bp on the week)'; })
    .replace(/\b((?:GBP|AUD|NZD|EUR)\/USD|USD\/(?:CAD|CHF)) (\d\.\d{5})\b/g, function (m, k, v) { return k + ' ' + parseFloat(v).toFixed(4); })
    .replace(/\(([^()]+) \(= ([^()]+)\)\)/g, '($1, the same as $2)'); };
  var gsLab = function (l) { var t = mdPlain(l); return t.charAt(0).toUpperCase() + t.slice(1); };
  // 6 Dec 2026: the channel table's market shorthands carry their meaning on hover (and for a screen reader, the abbr's title)
  var MD_AB = [['HY OAS', 'high-yield bond spread over Treasuries: wider means more credit stress'], ['SOFR−EFFR', 'overnight repo rate minus the Fed funds rate: a funding-stress gauge'],
    ['10Y−3M', '10-year yield minus the 3-month bill yield: the yield curve'], ['VIX3M', 'the three-month VIX'], ['TIPS', 'inflation-protected Treasuries: their yield is the real yield'], ['10Y breakeven', 'the 10-year breakeven: the inflation rate bonds price in, the 10-year yield minus the TIPS yield'],
    ['COT', 'the CFTC Commitments of Traders report'], ['DXY', 'the US dollar index against six major currencies'], ['H.4.1', 'the Fed\'s weekly balance-sheet release']];
  var mdAbbr = function (h) { MD_AB.forEach(function (x) { h = h.split(x[0]).join('<abbr title="' + x[1] + '">' + x[0] + '</abbr>'); }); return h; };
  // 6 Dec 2026: the US rate decision reads "Fed decision" everywhere, as the Red folder card names it (the calendar's "USD FOMC
  // Statement" / "USD Federal Funds Rate" were the same event under two codes)
  // `list`: a calendar list, where the Statement and the rate are two entries; it keeps the calendar's title, only shortened (no "(…)" cut,
  // no "Fed decision")
  var evName = function (country, title, list) { var t = String(title || ''); if (!list) t = t.replace(/\s*\(.*\)$/, ''); if (!list && country === 'USD' && /federal funds rate|fomc statement|fed interest rate decision/i.test(t)) return 'Fed decision';
    // 6 Dec 2026: "EUR ECB President-Designate Hernandez de Cos Speaks": a title that names its central bank needs no currency in
    // front, and a speech reads "speaks"
    t = t.replace(/ Speaks$/, ' speaks'); return (country && !/^(ECB|BOE|BoE|BOJ|BoJ|SNB|RBA|RBNZ|BOC|BoC|FOMC|Fed|Federal Reserve|Bank of|Reserve Bank)\b/.test(t) ? country + ' ' : '') + t; };
  // 6 Dec 2026: a prediction market's own outcome label ("Hike 25bps", "25 bps increase", "Fed maintains rate") in one wording, as
  // council/hard-data.mjs outcomeWords writes it ("A 25 bp hike", "No change")
  // 6 Dec 2026: the study's own shorthand in words (FAIL, H4-1w, IC, IS / OOS); the hypotheses are those of
  // research/edge/cot-positioning/preregistration.md
  var COT_H = { 1: '1-year crowding', 2: '3-year crowding', 3: 'weekly flow', 4: 'extremes', 5: 'extremes with commercials opposite' };
  // 6 Dec 2026: a week's change in net positions against its usual size, in words (was "+2.22 sd")
  // 6 Dec 2026: a feed's numeric character codes ("Don&#x2019;t") read as the characters they stand for
  var unEnt = function (t) { return String(t == null ? '' : t).replace(/&(?:amp;)+(#x?[0-9a-f]+;)/gi, '&$1').replace(/&#x([0-9a-f]{1,6});/gi, function (m, h) { var c = parseInt(h, 16); return c > 0 && c < 0x110000 ? String.fromCodePoint(c) : m; }).replace(/&#(\d{1,7});/g, function (m, d) { var c = +d; return c > 0 && c < 0x110000 ? String.fromCodePoint(c) : m; }); };
  // 6 Dec 2026: the news wire keeps macro headlines first (the same words as council/daily-report.mjs MACRO_WORDS)
  var MD_MACRO = /\b(fed|fomc|powell|ecb|lagarde|boe|boj|snb|rba|central bank|rates?|rate (?:cut|hike)s?|interest|inflation|cpi|pce|prices?|yields?|bonds?|treasur(?:y|ies)|gilts?|bunds?|dollar|usd|euro|yen|sterling|currenc(?:y|ies)|forex|gold|bullion|silver|oil|crude|opec|jobs?|payrolls?|labou?r market|unemployment|wages?|gdp|growth|recession|economy|economic|tariffs?|trade war|deficit|debt|stocks?|markets?|wall street|nasdaq|s&p|equities)\b/i;
  // a rate decision's expected move in words (6 Dec 2026): "Expected 4.25% · previous 4.00%" read as a pair of numbers; now "(a 25 bp hike)"
  var rateMove = function (title, cons, prev) {
    if (!/decision|rate/i.test(String(title || ''))) return '';
    var c = /^\s*(-?\d+(?:\.\d+)?)\s*%\s*$/.exec(String(cons == null ? '' : cons)), p = /^\s*(-?\d+(?:\.\d+)?)\s*%\s*$/.exec(String(prev == null ? '' : prev));
    if (!c || !p) return '';
    var bp = Math.round((parseFloat(c[1]) - parseFloat(p[1])) * 100);
    return bp > 0 ? ' (a ' + bp + ' bp hike)' : bp < 0 ? ' (a ' + (-bp) + ' bp cut)' : ' (no change)';
  };
  var cotZ = function (z) { z = +z; if (!isFinite(z)) return ''; var v = Math.abs(z), w = v >= 2 ? 'an unusually large week' : v >= 1 ? 'a larger week than usual' : 'an ordinary week'; return w + ' (' + v.toFixed(1) + ' standard deviations)'; };
  var cotPlain = function (t) { return String(t || '').replace(/\bnone \(pre-registered test IS ([\d-]+), OOS ([\d-]+): nothing passed in and out of sample\)/, 'none (no rule of the pre-registered test held on both the years it was fitted on, $1, and the unseen years, $2)')
      .replace(/, (\d)w: OOS IC ([\u2212+-]?\d*\.\d+) \(t ([\u2212+-]?\d*\.\d+), (\d+) weeks\)/g, ', $1-week: on the unseen years a rank correlation of $2 over $4 weeks (t $3)').replace(/, (\d)w: OOS (\d+) cases/g, ', $1-week: on the unseen years $2 cases')
      .replace(/^FAIL: /, 'Failed: ').replace(/^PASS: /, 'Passed: ').replace(/\bno pooled positioning signal\b/, 'no positioning rule across all the markets together').replace(/passed in and out of sample/g, 'passed on both the fitted and the unseen years').replace(/single-market cells that passed/g, 'single markets where one rule passed')
    .replace(/\(H(\d)-(\d)w\)/g, function (m, h, w) { return '(' + (COT_H[h] || 'H' + h) + ', ' + w + '-week)'; })
    .replace(/\b(\d)-week IC (-?\d*\.\d+) in sample, (-?\d*\.\d+) out of sample \(prior ([+\-]?\d*\.\d+)\)/g, function (m, w, a, b, c) { var mi = function (x) { return x.replace(/^-/, '−'); };
      return 'against the next ' + w + ' weeks: a rank correlation of ' + mi(a) + ' on the years it was fitted on and ' + mi(b) + ' on the unseen years (0 is none; the earlier estimate was ' + mi(c) + ')'; })
    .replace(/\bIS (\d{4}(?:-\d{2,4})?), OOS (\d{4}(?:-\d{2,4})?)/, 'fitted on $1, checked on unseen $2'); };
  var mdOdds = function (s) { s = String(s || ''); var n = /(\d+)\s*\+?\s*bps?/i.exec(s), up = /hike|increase|raise/i.test(s), dn = /cut|decrease|lower/i.test(s), more = /[>+]|more than|or more|at least/i.test(s), t;
    if (n && (up || dn)) t = more ? (up ? 'a hike' : 'a cut') + ' of ' + (/\+|or more|at least/i.test(s) ? n[1] + ' bp or more' : 'more than ' + n[1] + ' bp') : 'a ' + n[1] + ' bp ' + (up ? 'hike' : 'cut');
    else if (/maintain|no change|hold|unchanged/i.test(s)) t = 'no change'; else return s;
    return t.charAt(0).toUpperCase() + t.slice(1); };
  var brN = function (b) { b = +b; return isFinite(b) ? b.toFixed(2) : 'n/a'; };
  var brierSays = function (b, base) { if (b == null || b === '') return ''; b = +b; if (!isFinite(b)) return ''; var hasB = base != null && base !== '' && isFinite(+base), ref = hasB ? +base : 0.25, d = b - ref, who = hasB ? 'the base rate' : 'a coin flip';
    return ' (' + (Math.abs(d) < 0.005 ? 'no better than ' + who : d < 0 ? 'better than ' + who : 'worse than ' + who) + ')'; };
  var noPath = function (t) { return String(t == null ? '' : t).replace(/research\/edge\/([a-z0-9-]+)\/?(?:[\w.-]+\.(?:json|md))?/g, function (m, k) { return 'the ' + k.replace(/-/g, ' ').replace(/^rulebook /, 'rule book\u2019s ') + ' study'; }); };
  // 6 Dec 2026: study slugs and data file names written into the members' text ("(study: gold-release-quotes)", "macro/forecast.json
  // playbook", "veteran-expectations.json") read as names of the study or the source, and tidyText() runs noPath, noFile and dIso over
  // every text node of a section once it is drawn (the Week ahead plan, the Why tab's insights)
  var noFile = function (t) { return String(t == null ? '' : t).replace(/\(study: ([a-z0-9-]+)\)/g, function (m, k) { return '(the ' + k.replace(/-/g, ' ') + ' study)'; })
    .replace(/\bmacro\/forecast\.json\b/g, 'the strategist’s').replace(/\bveteran-expectations\.json\b/g, 'the veteran’s captured expectations').replace(/[;,]?\s*\b[\w\/-]+\.json\b/g, ''); };
  var tidyText = function (root) { if (!root || !document.createTreeWalker) return; var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), n;
    while ((n = w.nextNode())) { var t = n.nodeValue, u = dIso(noFile(noPath(t))); if (u !== t) n.nodeValue = u; } };
  // 6 Dec 2026: every drawn part of the page gets the same pass as it lands, so a part that redraws itself (the ladder on a resize, a
  // Red folder tab) stays plain. A date inside an id or a file name ("xau-4w-2026-12-05", "brief-2026-11-07.md") is left as written,
  // and so is anything under [data-raw] (the owner's library, his research list)
  var tidyLive = function (t) { return noFile(noPath(t)).replace(/(^|[^\w-])(\d{4}-\d{2}-\d{2})(?![\w-]|\.\w)/g, function (m, a, d) { return a + dIso(d); }); };
  var tidyNode = function (n) { var p = n.parentElement; if (!p || p.closest('[data-raw], script, style, textarea, input')) return; var t = n.nodeValue, u = tidyLive(t); if (u !== t) n.nodeValue = u; };
  (function () { var M = document.querySelector('main'); if (!M || !window.MutationObserver || !document.createTreeWalker) return;
    new MutationObserver(function (ms) { ms.forEach(function (m) { m.addedNodes.forEach(function (a) { if (a.nodeType === 3) tidyNode(a);
      else if (a.nodeType === 1) { var w = document.createTreeWalker(a, NodeFilter.SHOW_TEXT), n; while ((n = w.nextNode())) tidyNode(n); } }); }); }).observe(M, { childList: true, subtree: true }); })();
  var dIso = function (t) { var Y = new Date().getUTCFullYear(); return String(t == null ? '' : t).replace(/\b(\d{4})-(\d{2})-(\d{2})\b/g, function (m, y, mo, d) { return +d + ' ' + ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][+mo - 1] + (+y === Y ? '' : ' ' + y); }); };
  var when = function (iso) { return iso ? new Date(iso).toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : ''; };
  // 23 Dec 2026: a read that fails hands back the last copy (one failed refresh emptied the whole page); the page's own "last update" line shows its age
  var GOT = {};
  // and an unchanged file is not downloaded again: its ETag goes with the question, a 304 answers with no body (the text is kept, so each load parses its own copy)
  function get(p) { var had = GOT[p], own = BASE.indexOf(location.origin + '/') === 0, o = { cache: 'no-store' }; if (own && had && had.tag) o.headers = { 'If-None-Match': had.tag };
    return fetch(BASE + p + '?v=' + Math.floor(Date.now() / 300000), o).then(function (r) { if (r.status === 304 && had) return had.t; if (r.ok) return r.text().then(function (t) { GOT[p] = { t: t, tag: (own && r.headers.get('ETag')) || '' }; return t; }); if (r.status < 500) { delete GOT[p]; return null; } throw 0; })
      .catch(function () { return had ? had.t : null; }).then(function (t) { try { return t == null ? null : JSON.parse(t); } catch (e) { return null; } }); }

  // the veteran's source registry, condensed: cadence, lag, what it cannot establish (research/macro-veteran/references)
  var SOURCES = [
    ['CFTC Commitments of Traders', 'Weekly, Friday, for Tuesday positions (3-day lag). Reportable futures by trader class: managed money, swap dealers, producers.', 'Crowding and fragility context, never direction. Not the physical market, not who or why.', 'https://www.cftc.gov/MarketReports/CommitmentsofTraders/index.htm'],
    ['CFTC Bank Participation Report', 'Monthly, first Tuesday. Gross long and short futures of US and non-US banks in gold.', 'Shows the banks’ futures book, not whether it hedges OTC, client or inventory exposure.', 'https://www.cftc.gov/MarketReports/BankParticipationReports/index.htm'],
    ['LBMA London vault holdings', 'Monthly, one month in arrears. Tonnes of gold in London-area vaults including the Bank of England.', 'Custody stock, not free float or investor-owned metal; ETF bars sit inside it.', 'https://www.lbma.org.uk/prices-and-data/london-vault-data'],
    ['COMEX warehouse stocks and deliveries', 'Daily. Registered and eligible inventories, delivery notices.', 'Not global inventory; eligible metal is not necessarily deliverable.', 'https://www.cmegroup.com/clearing/operations-and-deliveries/registrar-reports.html'],
    ['Shanghai Gold Exchange delivery and withdrawal', 'Monthly highlights. Delivery, withdrawal and delivery ratio in kilograms, as separate measures.', 'Not Chinese consumption: delivery is not withdrawal, withdrawal is not use.', 'https://en.sge.com.cn/'],
    ['SHFE gold warrants', 'Weekly. Registered warehouse warrants in kg; futures volume and open interest.', 'Exchange-registered stock only; not all Chinese gold or end-user demand.', 'https://www.shfe.com.cn/eng/reports/'],
    ['Swiss customs gold flows (FOCBS)', 'Monthly, about three weeks after month end. Imports and exports of unwrought gold by partner country; refined vs mined since 2021.', 'Border movement, not ownership or net demand; doré gross weight is not fine gold.', 'https://www.bazg.admin.ch/en/swiss-foreign-trade-statistics-gold-silver-and-coins'],
    ['World Gold Council reserves and ETF data', 'Reserves monthly, about two months in arrears; ETF holdings and flows monthly.', 'Reported reserve values rise with the price; value growth is not purchases. Quarterly demand is partly estimated.', 'https://www.gold.org/goldhub/data/gold-reserves-by-country'],
    ['US Treasury TIC', 'Monthly, about six weeks lag. Foreign holdings and transactions in US securities by custody country.', 'Custody attribution, not beneficial owner; the 2023 series break matters for comparisons.', 'https://home.treasury.gov/data/treasury-international-capital-tic-system'],
    ['NY Fed ACM term premium', 'Daily model estimate of the term premium in Treasury yields.', 'A model, not a traded price: decomposes a yield move into expectations and premium.', 'https://www.newyorkfed.org/research/data-indicators/term-premia-tabs'],
    ['Fed H.4.1, RRP and TGA (dollar liquidity)', 'Weekly balance sheet, daily reverse repo and Treasury account.', 'Net liquidity is an accounting identity; the market impact depends on who holds the reserves.', 'https://www.federalreserve.gov/releases/h41/'],
    ['Financial Times', 'Continuous. Headlines from its free global-economy and markets feeds, read at every strategist run (last 3 days kept).', 'Headlines only: the articles need a subscription, and a headline is news, not a signal; no rule reads it.', 'https://www.ft.com/global-economy'],
    ['News wire: CNBC, MarketWatch, BBC, Guardian, FXStreet', 'Continuous. Their free RSS headline feeds, read at every strategist run.', 'Headlines, not analysis; at most four an outlet are kept, so one busy feed never fills the list.', 'https://www.fxstreet.com/news'],
    ['GDELT', 'Every 15 minutes. A free, keyless index of world news; the strategist asks it for the last day on gold, the Fed, inflation, central banks, yields and the dollar.', 'Which stories were written, not whether they matter: volume and wording, never a price signal.', 'https://www.gdeltproject.org/'],
    ['Finnhub and Marketaux', 'Market news through free accounts (keys kept as GitHub secrets); Marketaux adds a sentiment score per story.', 'A machine sentiment score of a headline, not the market’s reaction; read only once its key is set.', 'https://www.marketaux.com/'],
    ['CME FedWatch / OIS pricing', 'Live. The policy path the market has priced.', 'A priced cut is not a dovish surprise; the reaction to a decision is the signal, not the decision.', 'https://www.cmegroup.com/markets/interest-rates/cme-fedwatch-tool.html'],
  ];

  // the veteran's dated calls and his summary of the registry data (council/outlook.mjs)
  function renderCalls(v) {
    var o = v && v.outlook, sec = $('c-calls-d'), tr = $('c-calls'); if (!o || !o.week) { sec.hidden = true; tr.hidden = true; return; } sec.hidden = false; tr.hidden = false;
    var li = function (c) { var p = Math.round(c.p * 100); return '<li><b>' + p + '%</b><span>' + esc(c.claim) + '</span><i><s style="width:' + p + '%"></s></i></li>'; };
    $('calls-wk').textContent = 'This week · to ' + o.week.by; $('calls-w').innerHTML = o.week.list.map(li).join('');
    $('calls-mo').textContent = 'This month · to ' + o.month.by; $('calls-m').innerHTML = o.month.list.map(li).join('');
    $('calls-cot').innerHTML = o.cot && o.cot.length ? '<h4>From positioning <small>COT signals that passed the pre-registered test</small></h4><ul class="pcall">' + o.cot.map(li).join('') + '</ul>' : '';
    $('calls-sub').textContent = (o.week.list.length + o.month.list.length + (o.cot ? o.cot.length : 0)) + ' calls · this week, this month' + (o.cot && o.cot.length ? ', from positioning' : '');
    var R = o.record;
    $('calls-take').innerHTML = !R ? 'No track record yet.' : !R.n ? '<b>' + R.open + ' calls on the record, none due yet.</b> Each one is scored on its date.'
      : '<b>' + Math.round(R.hitRate * 100) + '% came true</b> against <b>' + Math.round(R.expected * 100) + '% expected</b> over ' + R.n + ' scored calls · ' + R.open + ' still open.';
    $('calls-rec').innerHTML = !R || !R.n ? '' : '<details class="fold"><summary>Scores and the latest calls <small>Brier, by confidence band</small></summary><p class="note">Error score (Brier, 0 is perfect) ' + (+R.brier).toFixed(2) + brierSays(R.brier)
        + (R.high ? ' · calls at 60%+ came true ' + Math.round(R.high.hit * 100) + '% (' + R.high.n + ')' : '') + (R.low ? ' · calls at 40% or less ' + Math.round(R.low.hit * 100) + '% (' + R.low.n + ')' : '') + '.</p>'
        + (o.recent && o.recent.length ? '<ul class="pcall rec">' + o.recent.map(function (r) { return '<li><b>' + (r.hit ? '✓' : '✗') + '</b><span>' + esc(r.claim) + ' <small>(' + Math.round(r.p * 100) + '%, ' + (r.hit ? 'came true' : 'did not') + ')</small></span></li>'; }).join('') + '</ul>' : '') + '</details>';
    var due = (o.week && o.week.by) || null; draw('calls-hist', function (w) { return hitRateSvg(R, due, w); });
    $('calls-note').textContent = (o.anchor && o.anchor.asOf ? 'Issued once a week, from the ' + o.anchor.asOf + ' close (the last close before the week began), and scored on the daily closes after. The levels and last close elsewhere on this page are from the latest close. ' : '') + o.method + (o.tilt ? ' Council tilt now ' + (o.tilt > 0 ? '+' : '') + Math.round(o.tilt * 100) + ' points.' : ' Council tilt now zero: the strategist sees no tested edge, so these are the honest base rates.') + ' Paper only, not advice.';
    var d = o.digest || { list: [] }; $('dig').innerHTML = d.list.map(function (r) { return '<li><b>' + mdAbbr(esc(r.src)) + ':</b> ' + mdAbbr(esc(mdPlain(r.read))) + ' → <b>' + esc(mdPlain(r.says)) + '</b><small>' + esc(r.limit || '') + '</small></li>'; }).join('') + (d.missing && d.missing.length ? '<li><small>Not observed by the council yet: ' + esc(d.missing.join(', ')) + '. The veteran does not guess them.</small></li>' : '');
  }
  // ---- the glance (9 Nov 2026, owner: "be the best of all time veteran, more visual, simpler"): council/glance.mjs → veteran.json.summary
  var usd = function (x) { return '$' + Math.round(+x).toLocaleString('en-US'); };
  // levels are computed from complete daily candles; veteran.json stamps each block with `fresh` (which close, how many
  // trading days old: council/glance.mjs closeAge) and `mark` (the strategist's latest price, when later than that close)
  function lvFresh(L) { var f = L && L.fresh; return f && f.text ? f.text : 'last close ' + ((L && L.asOf) || NA); }
  function lvStale(L) { var f = L && L.fresh; return f && f.stale ? '<p class="lv-stale" role="status"><b>' + esc(f.text) + '.</b> These levels are from that close: newer closes have not reached the veteran.</p>' : ''; }
  function hmUtc(iso) { var d = new Date(iso); return isFinite(d.getTime()) ? d.toISOString().slice(11, 16) + ' UTC' : NA; }
  // 6 Dec 2026: an event whose every case reads "Little direct effect" on gold (another central bank, a speech abroad) is not the
  // one to plan around: What to do names the week's event instead, and Next release says none of its events moves gold directly
  var minorGold = function (x) { var S = x && x.scenarios; return !!(S && S.length) && S.every(function (r) { return /^little\b/i.test(String(r.gold || '')); }); }, GL_EVENT = null;
  // 6 Dec 2026: the self-calibration line in words ("Self-calibration: widening (k = 1.248)" said nothing to a reader)
  function calWords(cal) { if (!cal) return ''; if (cal.status !== 'active') return 'His chances are used as computed until ' + ((cal.need && cal.need.scored) || 30) + ' calls are scored (' + cal.n + ' so far).';
    var k = num(+cal.k) ? (+cal.k).toFixed(2) : NA;
    return cal.state === 'widening' ? 'His record so far is underconfident, so his chances are moved further from the base rate (factor ' + k + ').'
      : cal.state === 'shrinking' ? 'His record so far is overconfident, so his chances are pulled toward the base rate (factor ' + k + ').'
      : 'His record so far is calibrated: his chances are used as computed.'; }
  // a release with no number (a speech, a press conference): its cases are a tone, not a print against a consensus
  function caseWhen(when, noNum) { if (!noNum) return when || ''; return { 'above consensus': 'hawkish tone', 'near consensus': 'as expected', 'below consensus': 'dovish tone' }[String(when || '').trim()] || when || ''; }
  function renderGlance(v) {
    var s = v && v.summary, sec = $('c-glance'); GL_EVENT = s && s.event || null; if (!s) { sec.hidden = true; return; } sec.hidden = false;
    $('g-at').textContent = 'built ' + ago(v.at) + ' · paper only';
    $('g-sent').textContent = mdPlain(s.sentence);   // 6 Dec 2026: "USD Federal Funds Rate (Wed 9 Dec…)" reads "The Fed decision", as elsewhere
    var b = s.bias;
    if (b) { var cls = b.lean === 'supportive' ? 'sup' : b.lean === 'against' ? 'ag' : '', name = b.lean.charAt(0).toUpperCase() + b.lean.slice(1), ci = ['low', 'medium', 'high'].indexOf(b.confidence);
      var pos = Math.max(2, Math.min(98, 50 + (+b.meter || 0) * 48));
      $('g-meter').innerHTML = '<span class="lab">Gold bias</span><div class="hero ' + cls + '"><span class="dot" aria-hidden="true"></span>' + esc(name) + '</div>'
        + '<div class="meter" role="img" aria-label="' + esc(name) + ': ' + pct(b.p) + ' chance higher, usually ' + pct(b.base) + '"><i></i><i></i><i></i><s style="left:' + pos + '%"></s></div>'
        + '<div class="mlab" aria-hidden="true"><span class="' + (b.lean === 'against' ? 'on' : '') + '">Against</span><span class="' + (b.lean === 'neutral' ? 'on' : '') + '">Neutral</span><span class="' + (b.lean === 'supportive' ? 'on' : '') + '">Supportive</span></div>'
        + '<p class="sub"><b>' + pct(b.p) + '</b> chance gold is higher' + (b.by ? ' by ' + esc(dIso(b.by)) : '') + ' · <span class="nw" title="How often gold was higher over the same span in the past">usually <b>' + pct(b.base) + '</b></span></p>'
        + '<p class="sub">Confidence ' + esc(b.confidence) + '<span class="pips" aria-hidden="true">' + [0, 1, 2].map(function (k) { return '<i class="' + (k <= ci ? 'on' : '') + '"></i>'; }).join('') + '</span> · ' + esc(b.why) + '</p>'
        + (b.channels ? '<p class="sub gx">Channels: ' + b.channels.up + ' support · ' + b.channels.down + ' against · ' + b.channels.flat + ' flat' + (b.channels.unobserved ? ' · ' + b.channels.unobserved + ' not observed' : '') + '</p>' : '');
    } else $('g-meter').innerHTML = '<span class="lab">Gold bias</span><p class="empty">No read yet.</p>';
    var e = s.event, loc = function (iso) { return new Date(iso).toLocaleString('en-GB', { weekday: 'short', hour: '2-digit', minute: '2-digit' }); };
    if (e) { var hrs = (Date.parse(e.at) - Date.now()) / 36e5, rel = hrs > 0 ? 'in ' + (hrs >= 48 ? Math.round(hrs / 24) + ' days' : hrs < 1 ? Math.max(1, Math.round(hrs * 60)) + ' min' : Math.round(hrs) + ' h') : 'released';
      $('g-event').innerHTML = '<span class="lab">The event that matters most</span><div class="hero">' + esc(evName(e.country, e.title)) + '</div>'
        + '<p class="sub"><b>' + esc(e.when) + '</b> · ' + esc(rel) + (new Date(e.at).getTimezoneOffset() === 0 ? '' : '<br><small>your time: ' + esc(loc(e.at)) + '</small>') + '</p>'
        + '<p class="sub">' + (e.consensus != null ? 'Expected <b>' + esc(e.consensus) + '</b>' + esc(rateMove(e.title, e.consensus, e.previous)) : 'No consensus yet') + (e.previous != null ? ' · previous ' + esc(e.previous) : '') + (num(e.goldMovePct) ? ' · gold typically moves ±' + esc(e.goldMovePct) + '% that day' : '') + '</p>'
        + (v.events && v.events.length ? '<p class="sub gx"><a class="jump" href="#s-next">The release playbook <span aria-hidden="true">↓</span></a></p>' : ''); }
    // 6 Dec 2026: over a weekend "this week" is over while the next one holds the FOMC and CPI; with no event left this week, the next
    // scheduled one from the playbook (within 8 days) is shown as the coming week's, never "None scheduled"
    var NX = (v.events || []).filter(function (x) { return !x.released && Date.parse(x.at) > Date.now() && Date.parse(x.at) - Date.now() < 8 * 864e5; })[0];
    if (!NX && WA_LAST) (WA_LAST.days || []).some(function (d) { return (d.releases || []).some(function (r) { var at = r.t * 1000; if (r.impact === 'high' && at > Date.now() && at - Date.now() < 8 * 864e5) { NX = { country: r.country, title: r.title, at: new Date(at).toISOString() }; return true; } return false; }); });   // the week-ahead file's next high-impact release
    if (!e && NX) { var hN = (Date.parse(NX.at) - Date.now()) / 36e5;
      $('g-event').innerHTML = '<span class="lab">Nothing left this week · next</span><div class="hero">' + esc(evName(NX.country, NX.title)) + '</div>'
        + '<p class="sub"><b>' + esc(utcWhen(NX.at)) + '</b> · in ' + esc(hN >= 48 ? Math.round(hN / 24) + ' days' : Math.max(1, Math.round(hN)) + ' h') + (new Date(NX.at).getTimezoneOffset() === 0 ? '' : '<br><small>your time: ' + esc(loc(NX.at)) + '</small>') + '</p>'
        + '<p class="sub"><a class="jump" href="#s-next">The release playbook <span aria-hidden="true">↓</span></a></p>'; }
    else if (!e) $('g-event').innerHTML = '<span class="lab">The event that matters most</span><div class="hero">None scheduled</div><p class="sub">No red-folder release this week: gold trades on rates and the dollar.</p>';
    var L = s.levels;
    if (L && (L.above || L.below)) { var row = function (cls, ar, x, txt) { return '<div><span class="ar ' + cls + '" aria-hidden="true">' + ar + '</span><b>' + usd(x) + '</b><small>' + txt + '</small></div>'; };
      // the levels are from the last daily close: say which one, say when it is old, and mark a level price has crossed since
      var mk = L.mark && num(L.mark.px) ? L.mark : null, lt = function (l) { return esc(lvShort(l.label)) + ' · ' + sg(mk && num(l.distNow) ? l.distNow : l.dist, 1) + '%' + (l.crossed ? ' · <em class="brk">broken since the close</em>' : ''); };
      $('g-levels').innerHTML = '<span class="lab">Two levels to watch</span>' + lvStale(L) + '<div class="ldr">'
        + (L.above ? row('up', '▲', L.above.price, lt(L.above)) : '')
        + (mk ? row('now', '●', mk.px, 'price at ' + esc(hmUtc(mk.at)) + ' · ' + sg(mk.dist, 1) + '% since the close') : row('now', '●', L.px, esc(dIso(lvFresh(L)))))
        + (L.below ? row('dn', '▼', L.below.price, lt(L.below)) : '') + '</div>'
        + (mk ? '<p class="sub gx">Levels ' + esc(dIso(lvFresh(L)).replace(/^Stale: /, 'from the ')) + ': <b>' + usd(L.px) + '</b>. Distances are from the price now.</p>' : '')
        + (L.broken && !((L.above && L.above.crossed) || (L.below && L.below.crossed)) ? '<p class="sub"><em class="brk">Broken since the close:</em> ' + usd(L.broken.price) + ' ' + esc(String(L.broken.label).toLowerCase()) + ' (price traded ' + esc(L.broken.side) + ' it).</p>' : '')
        + '<p class="sub gx">A daily close beyond either is the week\'s first real move.</p>'; }
    else $('g-levels').innerHTML = '<span class="lab">Two levels to watch</span><p class="empty">No price history.</p>';
    // What to do (5 Dec 2026, owner: "with intended goal and action"): the read above turned into steps, from the same files: the next
    // release (the playbook's own rule: act after it, not before), the bias, the two levels. Context for the owner's plan, not a signal.
    var act = [], E = (v.events || []).filter(function (x) { return !x.released && Date.parse(x.at) > Date.now(); })[0], hE = E ? (Date.parse(E.at) - Date.now()) / 36e5 : null;
    var Emin = E && hE <= 24 && minorGold(E) && e && e.title !== E.title;
    if (E && hE <= 24 && !Emin) act.push('<b>' + esc(evName(E.country, E.title)) + '</b> in ' + esc(hE < 1 ? Math.max(1, Math.round(hE * 60)) + ' min' : Math.round(hE) + ' h') + ' (' + esc(utcWhen(E.at)) + '): open nothing new just before it; act on gold\'s reaction after the print, using <a class="jump" href="#s-next">the cases under Next release</a>.');
    else if (e) act.push('Mark ' + (evName(e.country, e.title) === 'Fed decision' ? 'the ' : '') + '<b>' + esc(evName(e.country, e.title)) + '</b>, ' + esc(e.when) + ': the week\'s biggest scheduled risk. Act after it, not before.'
      + (Emin ? ' Before it, <b>' + esc(evName(E.country, E.title)) + '</b> in ' + esc(hE < 1 ? Math.max(1, Math.round(hE * 60)) + ' min' : Math.round(hE) + ' h') + ': little direct effect on gold.' : ''));
    else if (!E && NX) act.push('Nothing red-folder is left this week. Next: <b>' + esc(evName(NX.country, NX.title)) + '</b>, ' + esc(utcWhen(NX.at)) + '. Mark it now; act after the print, not before.');
    else if (E && hE < 8 * 24) act.push('Nothing red-folder is left this week. Next: <b>' + esc(evName(E.country, E.title)) + '</b>, ' + esc(utcWhen(E.at)) + '. Mark it now; act after the print, not before.');
    else act.push('No red-folder release this week: gold trades on rates and the dollar; trade your system as usual.');
    if (b) act.push(b.lean === 'supportive' ? 'The macro read <b>supports gold</b>: your system\'s buys have the backdrop with them; it gives no reason to sell.'
      : b.lean === 'against' ? 'The macro read <b>leans against gold</b>: no extra reason to buy; take only your system\'s own signals, each with its stop.'
      : 'The macro read is <b>neutral</b>: no tilt either way; trade your system as usual.');
    if (L && (L.above || L.below)) act.push('Set alerts at ' + [L.above ? '<b>' + usd(L.above.price) + '</b> above' : '', L.below ? '<b>' + usd(L.below.price) + '</b> below' : ''].filter(Boolean).join(' and ') + ': a daily close beyond either is the week\'s first real move.');
    $('g-act').hidden = !act.length;
    $('g-act').innerHTML = '<span class="lab">What to do</span><ol>' + act.map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ol><p class="sub g-act-n">Context for your own plan, not a signal: none of these readings has passed a test as an edge here. Paper only.</p>';
    var cal = v.calibration; $('g-cal').textContent = calWords(cal);
  }
  function renderChanges(v) {
    var c = v && v.changes, sec = $('c-changes'); if (!c) { sec.hidden = true; return; } sec.hidden = false;
    // 6 Dec 2026: "vs 2026-12-04" read as a file stamp; the line now says since when, and how many went up and down
    var since = String(c.since || c.sinceWeek || '').slice(0, 10), its = c.items || [], nUp = its.filter(function (x) { return x.dir > 0; }).length, nDn = its.filter(function (x) { return x.dir < 0; }).length;
    $('chg-sub').textContent = c.first ? 'the comparison starts next week' : (its.length ? its.length + ' change' + (its.length === 1 ? '' : 's') + ' since ' : 'since ') + (/^\d{4}-\d{2}-\d{2}$/.test(since) ? WA_DAY(since) : since) + (nUp + nDn ? ' · ' + nUp + ' up, ' + nDn + ' down' + (its.length - nUp - nDn > 0 ? ', ' + (its.length - nUp - nDn) + ' with no direction' : '') : '');
    if (c.first || !c.items.length) { var s0 = v.summary || {}, b0 = s0.bias, br = v.briefing || {};
      $('chg').innerHTML = '<li class="first">' + esc(c.line) + '</li>' + (c.first ? '<li class="first"><small>Next week is compared against this one:</small></li>'
        + [b0 ? 'Bias ' + b0.lean + ' (' + pct(b0.p) + ')' : null, s0.levels ? 'Gold ' + usd(s0.levels.px) + ' (close ' + s0.levels.asOf + ')' : null, (br.insights || []).length + ' insights, top: ' + ((br.insights || [])[0] || {}).title, (br.hypotheses || []).length + ' hypotheses due ' + (((br.hypotheses || [])[0] || {}).by || '')]
          .filter(Boolean).map(function (t) { return '<li><span class="ic" aria-hidden="true">•</span><span><span class="tag">baseline</span>' + esc(t) + '</span></li>'; }).join('') : ''); return; }
    // 6 Dec 2026: one flat list of 17 lines, each tagged in capitals, became groups under a heading each: the levels by the size of
    // their move, last week's calls with their outcome as a word, this week's new calls apart; ISO dates read "4 Dec"
    var pc = function (x) { var m = /\(([+−-]?[\d.]+)%\)/.exec(x.text || ''); return m ? Math.abs(parseFloat(m[1].replace('−', '-'))) : 0; };
    var ic = function (x) { return '<span class="ic ' + (x.dir > 0 ? 'up' : x.dir < 0 ? 'dn' : '') + '" aria-hidden="true">' + (x.dir > 0 ? '▲' : x.dir < 0 ? '▼' : '•') + '</span>'; };
    // 6 Dec 2026: "H1 (55%)" reads "55% chance": the slot code means nothing to a reader
    var hyChance = function (s) { var q = /\((\d+%)\)/.exec(s); return q ? q[1] + ' chance' : s; };
    var line = function (x) { var t = mdPlain(hyClaim(x.area === 'level' ? lvShort(x.text) : x.text)), m = /^(Last week's H\d+ \(\d+%\)): ([^·]+?) · (.*)$/.exec(t), n = /^New (H\d+ \(\d+%\)): (.*)$/.exec(t);
      if (m) { var o = m[2].trim(), cls = /^did not/.test(o) ? 'no' : /^(came true|happened|hit)/.test(o) ? 'yes' : 'open';
        return '<li class="hy">' + ic(x) + '<span><b>' + esc(hyChance(m[1])) + '</b> <span class="chg-o ' + cls + '">' + esc(o.replace(/, due (.*)$/, ' · due $1')) + '</span><span class="chg-c">' + esc(hyClaim(m[3])) + '</span></span></li>'; }
      if (n) return '<li class="hy">' + ic(x) + '<span><b>' + esc(hyChance(n[1])) + '</b><span class="chg-c">' + esc(hyClaim(n[2])) + '</span></span></li>';
      return '<li>' + ic(x) + '<span>' + esc(t) + '</span></li>'; };
    var G = [['Bias and price', function (x) { return x.area === 'bias' || x.area === 'price'; }], ['What he sees', function (x) { return x.area === 'insight'; }],
      ['Levels', function (x) { return x.area === 'level'; }, true], ["Last week's calls", function (x) { return x.area === 'hypothesis' && /^Last week/.test(x.text || ''); }],
      ["This week's calls", function (x) { return x.area === 'hypothesis' && /^New /.test(x.text || ''); }]], used = [], html = '';
    G.forEach(function (g) { var xs = its.filter(function (x) { return used.indexOf(x) < 0 && g[1](x); }); if (!xs.length) return; used = used.concat(xs);
      if (g[2]) xs = xs.slice().sort(function (a, b) { return pc(b) - pc(a); });
      var u = xs.filter(function (x) { return x.dir > 0; }).length, d = xs.filter(function (x) { return x.dir < 0; }).length;
      // 6 Dec 2026: a call is not "up" or "down": the calls' head counts what happened (was "3 · 0 up, 2 down")
      var oc = /^Last week/.test(g[0]) ? xs.reduce(function (z, x) { var o = (/^Last week's H\d+ \(\d+%\): ([^·]+?) · /.exec(mdPlain(hyClaim(x.text || ''))) || [])[1] || ''; z[/^did not/.test(o) ? 1 : /^(came true|happened|hit)/.test(o) ? 0 : 2]++; return z; }, [0, 0, 0]) : null;
      html += '<li class="chg-h"><b>' + esc(g[0]) + '</b><small>' + xs.length + (oc ? ' · ' + [oc[0] && oc[0] + ' happened', oc[1] && oc[1] + ' did not', oc[2] && oc[2] + ' pending'].filter(Boolean).join(', ') : u + d ? ' · ' + u + ' up, ' + d + ' down' : '') + (g[2] ? ' · biggest move first' : '') + '</small></li>' + xs.map(line).join(''); });
    var rest = its.filter(function (x) { return used.indexOf(x) < 0; });
    if (rest.length) html += '<li class="chg-h"><b>Other</b><small>' + rest.length + '</small></li>' + rest.map(function (x) { return '<li>' + ic(x) + '<span><span class="tag">' + esc(x.area) + '</span>' + esc(mdPlain(hyClaim(x.text))) + '</span></li>'; }).join('');
    $('chg').innerHTML = html;
  }
  // reliability: stated probability (x) vs how often it came true (y), 10-point bins, 95% Wilson whiskers; dot area ~ number of calls
  function calibSvg(c) {
    var X = function (p) { return 58 + p * 192; }, Y = function (p) { return 222 - p * 212; }, g = '';   // 6 Dec 2026: room for the axis title clear of the 100% label
    for (var k = 0; k <= 4; k++) { var t = k / 4; g += '<line class="grid" x1="' + X(0) + '" x2="' + X(1) + '" y1="' + Y(t) + '" y2="' + Y(t) + '"/><text x="' + (X(0) - 6) + '" y="' + (Y(t) + 3) + '" text-anchor="end">' + (t * 100) + '%</text><text x="' + X(t) + '" y="238" text-anchor="middle">' + (t * 100) + '%</text>'; }
    g += '<line class="diag" x1="' + X(0) + '" y1="' + Y(0) + '" x2="' + X(1) + '" y2="' + Y(1) + '"/><line class="ax" x1="' + X(0) + '" y1="' + Y(0) + '" x2="' + X(1) + '" y2="' + Y(0) + '"/>';
    g += '<text x="' + X(0.5) + '" y="256" text-anchor="middle">he said (stated %)</text><text transform="translate(10 ' + Y(0.5) + ') rotate(-90)" text-anchor="middle">came true</text>';
    var any = false; (c.bins || []).forEach(function (b) { if (!b.n) return; any = true; var x = X(b.stated), y = Y(b.came), rr = Math.min(11, 4 + Math.sqrt(b.n) * 1.2), tip = Math.round(b.lo * 100) + '-' + Math.round(b.hi * 100) + '% calls: ' + b.n + ', said ' + pct(b.stated) + ' on average, came true ' + pct(b.came) + (b.ci && b.ci[0] != null ? ' (95% ' + pct(b.ci[0]) + '-' + pct(b.ci[1]) + ')' : '');
      if (b.ci && b.ci[0] != null) g += '<line class="ci" x1="' + x + '" x2="' + x + '" y1="' + Y(b.ci[0]) + '" y2="' + Y(b.ci[1]) + '"/>';
      g += '<g><title>' + esc(tip) + '</title><circle class="hit" cx="' + x + '" cy="' + y + '" r="16"/><circle class="pt" cx="' + x + '" cy="' + y + '" r="' + rr.toFixed(1) + '"/></g>'; });
    if (!any) g += '<text class="empty-t" x="' + X(0.4) + '" y="' + Y(0.66) + '" text-anchor="middle">No scored calls yet</text><text x="' + X(0.4) + '" y="' + Y(0.66) + '" dy="17" text-anchor="middle">dots appear as calls come due</text>';
    return '<svg viewBox="0 0 268 262" role="img" aria-label="Reliability chart: stated probability against how often the calls came true; on the dashed line means calibrated">' + g + '</svg>';
  }
  function renderCalib(v) {
    var c = v && v.calibration, sec = $('c-calib'); if (!c) { sec.hidden = true; return; } sec.hidden = false;
    var need = c.need || { scored: 30, weeks: 4 }, ready = c.status === 'active';
    $('calib-sub').textContent = ready ? 'adjusting: k = ' + c.k : 'waiting for ' + need.scored + ' scored calls';
    $('calib-chart').innerHTML = calibSvg(c);
    var src = c.bySource || {}, names = { call: 'dated calls', hypothesis: 'hypotheses', cot: 'COT calls', ledger: 'weekly ledger', event: 'event calls' };
    // 6 Dec 2026: past its threshold the meter said "67 of 30 scored"; once the need is met it says what was scored instead
    var met = c.n >= need.scored && c.weeks >= need.weeks;
    $('calib-side').innerHTML = (met ? '<div class="cbig">' + c.n + '<small>calls scored over ' + c.weeks + ' weeks</small></div><p class="cal-met">Enough to adjust: it needs ' + need.scored + ' scored calls over ' + need.weeks + ' weeks.</p>'
        : '<div class="cbig">' + c.n + '<small>of ' + need.scored + ' scored · ' + Math.min(c.weeks, need.weeks) + ' of ' + need.weeks + ' weeks</small></div>'
          + '<div class="prog" role="img" aria-label="' + c.n + ' of ' + need.scored + ' scored calls"><i style="width:' + Math.min(100, Math.round(c.n / need.scored * 100)) + '%"></i></div>')
      + (c.inTheLarge ? '<p>Overall: said <b>' + pct(c.inTheLarge.stated) + '</b>, came true <b>' + pct(c.inTheLarge.came) + '</b>.</p>' : '')
      + (c.brier != null ? '<p>Error score (Brier, 0 is perfect) ' + brN(c.brier) + (c.brierBase != null ? ' against ' + brN(c.brierBase) + ' for the base rates' + brierSays(c.brier, c.brierBase) : brierSays(c.brier)) + (c.brierAdjusted != null ? ' · ' + brN(c.brierAdjusted) + ' after the in-sample adjustment' : '') + ' <small>(lower is better; 0.25 = coin flip)</small></p>' : '')
      + (Object.keys(src).length ? '<table class="vt cal-src"><caption>By kind of call</caption><thead><tr><th>Kind</th><th class="num">Calls</th><th class="num">Said</th><th class="num">True</th><th class="num">Gap</th></tr></thead><tbody>'
        + Object.keys(src).sort(function (a, b) { return src[b].n - src[a].n; }).map(function (k) { var x = src[k], gap = num(x.hit) && num(x.stated) ? Math.round((x.hit - x.stated) * 100) : null;
          return '<tr><td>' + esc(names[k] || k) + '</td><td class="num">' + x.n + '</td><td class="num">' + pct(x.stated) + '</td><td class="num">' + pct(x.hit) + '</td><td class="num cal-gap' + (gap == null || x.n < 5 ? '' : Math.abs(gap) >= 10 ? ' off' : ' ok') + '">' + (gap == null ? '' : x.n < 5 ? 'too few' : (gap > 0 ? '+' : gap < 0 ? '−' : '±') + Math.abs(gap) + ' pts') + '</td></tr>'; }).join('')
        + '</tbody></table>' : '');
    $('calib-take').textContent = c.line || '';
    $('calib-method').textContent = c.method || '';
  }
  // the veteran's briefing (council/briefing.mjs → veteran.json.briefing): insights → hypotheses → levels → analogs
  function renderBrief(v) {
    var b = v && v.briefing, sec = $('c-brief'); if (!b) { sec.hidden = true; $('c-ins').hidden = true; HY_ONE = ''; return; } sec.hidden = false; $('c-ins').hidden = false;
    $('brief-at').textContent = 'built ' + ago(b.at) + ' · paper only';
    $('brief-pub').textContent = b.publicOnly || '';
    var leanTag = function (l) { return l > 0 ? '<span class="lean up">supports gold</span>' : l < 0 ? '<span class="lean dn">weighs on gold</span>' : '<span class="lean">no lean</span>'; };
    $('brief-ins').innerHTML = (b.insights || []).map(function (i) {
      return '<li class="ins"><details><summary><span class="rk">' + i.rank + '</span><span>' + esc(mdPlain(i.title)) + leanTag(i.lean) + '</span></summary><div class="ib"><ul>' + i.evidence.map(function (e) { return '<li>' + esc(e.text) + ' <small>· as of ' + esc(e.asOf) + ' · ' + esc(e.source) + '</small></li>'; }).join('') + '</ul>'
        + '<p><em>Why for gold:</em> ' + esc(i.why) + '</p>' + (i.fx ? '<p><em>Dollar and majors:</em> ' + esc(i.fx) + '</p>' : '') + '<p><em>What would change the view:</em> ' + esc(i.change) + '</p></div></details></li>';
    }).join('') || '<li class="empty">No insights yet.</li>';
    tidyText($('brief-ins'));
    var hy = b.hypotheses || [];
    var dues = hy.map(function (h) { return h.by; }).filter(function (x, i, A) { return x && A.indexOf(x) === i; });
    // 6 Dec 2026: the folded line names the call furthest from its base rate, in a few words, with both numbers; "69% vs 49% base"
    // read as "69% (49% in a usual week)": the base is how often it happened in all weeks since 2007
    var hyShort = hyShortOf;
    var hyB = function (h) { return h.base && num(h.base.all) ? h.base.all : null; }, lead = hy.filter(function (h) { return num(h.p); }).sort(function (a, b) { return Math.abs(b.p - (hyB(b) == null ? b.p : hyB(b))) - Math.abs(a.p - (hyB(a) == null ? a.p : hyB(a))); })[0];
    HY_ONE = lead ? '<b>' + esc(hyShort(lead)) + '</b> by ' + esc(WA_DAY(lead.by)) + ': ' + Math.round(lead.p * 100) + '%' + (hyB(lead) != null ? ' <small>(' + Math.round(hyB(lead) * 100) + '% in a usual week)</small>' : '') + (hy.length > 1 ? ' · ' + (hy.length - 1) + ' more' : '') : '';
    $('hyp-take').innerHTML = hy.length ? '<b>' + hy.length + ' hypothes' + (hy.length === 1 ? 'is' : 'es') + '</b>, due ' + esc(dues.map(WA_DAY).join(' and ')) + '.<span class="tk-x"> The bar is his chance; the tick is how often it happened in all weeks since 2007.</span>' : 'No hypothesis this run: too little history for the analogs.';
    $('brief-hyp').innerHTML = hy.length ? hypBars(hy)
      + (b.record ? '<p class="note" style="grid-column:1/-1">' + (b.record.n ? 'Hypotheses scored: ' + b.record.n + ', <b>' + pct(b.record.hitRate) + ' came true</b>, against the ' + pct(b.record.expected) + ' his chances implied, error score (Brier, 0 is perfect) ' + brN(b.record.brier) + brierSays(b.record.brier) + '; ' + b.record.open + ' open.' : 'Track record: ' + (b.record.open || 0) + ' hypotheses on the record, none due yet.') + '</p>' : '')
      : '';   // the line above says why; it was said twice
    var lv = b.levels || {};
    var ladder = function (L) { if (!L) return ''; var rows = [], placed = false, fmt = function (x) { return (L.unit || '') + (+x).toLocaleString('en-US', { minimumFractionDigits: L.dp, maximumFractionDigits: L.dp }); };
      L.list.forEach(function (l) { if (!placed && l.price < L.px) { rows.push('<tr class="now"><td>' + fmt(L.px) + '</td><td>Last close (' + esc(L.asOf) + ')</td><td>0.00%</td></tr>'); placed = true; }
        rows.push('<tr class="' + (l.near ? 'cf ' : '') + (l.kind === 'analog' || l.kind === 'range60' ? 'dv' : '') + '"><td>' + fmt(l.price) + '</td><td>' + esc(l.label) + (l.crossed ? ' · <em class="brk">broken since the close</em>' : '') + '<small>' + esc(l.why) + '</small></td><td>' + sg(l.dist, 2) + '%</td></tr>'); });
      if (!placed) rows.push('<tr class="now"><td>' + fmt(L.px) + '</td><td>Last close (' + esc(L.asOf) + ')</td><td>0.00%</td></tr>');
      return '<div><b>' + esc(L.name) + '</b> <small>' + esc(dIso(lvFresh(L))) + (L.mark && num(L.mark.px) ? ' · price ' + fmt(L.mark.px) + ' at ' + esc(hmUtc(L.mark.at)) : '') + '</small><table class="lvt">' + rows.join('') + '</table></div>'; };
    $('brief-lv').innerHTML = (ladder(lv.gold) + ladder(lv.dxy)) || '<p class="empty">No price history.</p>';
    $('brief-lv').querySelectorAll('.lvt tr').forEach(function (tr) { tr.addEventListener('click', function () { tr.classList.toggle('open'); }); });
    var a = b.analogs; if (!a) { $('brief-an-sub').textContent = ''; $('brief-an').innerHTML = '<p class="empty">Not enough history for analogs.</p>'; return; }
    $('brief-an-sub').textContent = a.k + ' closest weeks since ' + a.since + ' · fingerprint as of ' + a.asOf;
    var cls = function (x) { return num(x) ? (x > 0 ? 'up' : x < 0 ? 'dn' : '') : ''; }, cell = function (x) { return '<td class="' + cls(x) + '">' + (num(x) ? sg(x, 2) + '%' : '—') + '</td>'; };
    var st = function (lab, s, base) { return !s || !s.n ? '' : '<div><small>' + esc(lab) + '</small><b>' + sg(s.median, 2) + '%</b>median · up ' + pct(s.up) + ' (all weeks ' + pct(base && base.up) + ')<br><small>range ' + sg(s.min, 1) + '% to ' + sg(s.max, 1) + '%, middle half ' + sg(s.q25, 1) + '% to ' + sg(s.q75, 1) + '% · n ' + s.n + '</small></div>'; };
    var fp = (a.features || []).map(function (F) { var x = a.now[F.k], z = a.zNow && a.zNow[F.k]; return '<li>' + esc(F.label) + ': <b>' + (num(x) ? (F.k === 'pos13w' || F.k === 'eqVol' ? (+x).toFixed(F.d) : sg(x, F.d)) + F.unit : '—') + '</b>' + (num(z) ? ' <small>(z ' + sg(z, 1) + ')</small>' : '') + '</li>'; }).join('');
    $('brief-an').innerHTML = '<div class="anst">' + st('Gold, next 5 sessions', a.stats.gold5, a.base.gold5) + st('Gold, next 20 sessions', a.stats.gold20, a.base.gold20) + st('DXY, next 20 sessions', a.stats.dxy20, a.base.dxy20) + '</div>'
      + '<div class="vz" id="an-mult"></div>'
      + '<details><summary>Today’s fingerprint (what “similar” means)</summary><ul class="dig">' + fp + '</ul></details>'
      + '<details><summary>The closest weeks as a table</summary><div class="anw"><table class="ant"><thead><tr><th>Week of</th><th>Similarity</th><th>Gold +5</th><th>Gold +20</th><th>Worst / best in 20</th><th>DXY +20</th></tr></thead><tbody>'
      + a.top.slice(0, 10).map(function (t) { return '<tr><td>' + esc(t.date) + '</td><td>' + t.sim + '%</td>' + cell(t.gold5) + cell(t.gold20) + '<td>' + sg(t.min20, 1) + '% / ' + sg(t.max20, 1) + '%</td>' + cell(t.dxy20) + '</tr>'; }).join('') + '</tbody></table></div></details>'
      + '<p class="note">' + esc(a.note) + (a.recent && a.recent.n ? ' The ' + a.recent.n + ' analogs from 2020 on: gold +20 median ' + sg(a.recent.gold20.median, 2) + '%, up ' + pct(a.recent.gold20.up) + '.' : '') + ' ' + esc(b.method) + '</p>';
    draw('an-mult', function (w) { return analogMultiples(a, w); });
  }
  // COT positioning desk (council/cot.mjs)
  function renderCot(c) {
    $('cot-gauges').innerHTML = cotGauges(c);
    var ms = (c && c.markets) || [], by = { tested: [], none: [], untested: [] }; ms.forEach(function (m) { var E = edgeWords(m); (by[E.st] || by.untested).push(m.name); });
    var S = c && c.study;
    $('cot-edge').innerHTML = !ms.length ? '' : '<p><b>Tested edge?</b> ' + (S && S.verdict ? 'The pre-registered study' + (S.window ? ' (' + esc(cotPlain(S.window)) + ')' : '') + ': <b>' + esc(S.verdict === 'FAIL' ? 'failed overall' : S.verdict === 'PASS' ? 'passed' : S.verdict) + '</b>. ' : '')
      + (by.tested.length ? esc(by.tested.join(', ')) + ': one rule of that market alone passed on both the fitted and the unseen years. ' : '') + (by.none.length ? '<b>No tested edge</b> for ' + esc(by.none.join(', ')) + '. ' : '') + (by.untested.length ? 'Not in the study: ' + esc(by.untested.join(', ')) + '.' : '') + '</p>'
      + (S && S.headline ? '<p class="vz-note">' + esc(cotPlain(S.headline)) + (S.link ? ' <a href="' + esc(S.link) + '">The study in the Edge lab</a>.' : '') + '</p>' : '');
    var b = $('cot-b'); if (!c || !c.markets) { b.innerHTML = '<tr><td colspan="7" class="empty">No COT data yet: the council fetches it on its next macro round.</td></tr>'; return; }
    var k = function (x) { return x == null ? '—' : (Math.abs(x) >= 1000 ? (x / 1000).toFixed(1) + 'k' : String(x)); }, sgn = function (x) { return x == null ? '—' : '<span class="' + (x > 0 ? 'up' : x < 0 ? 'dn' : '') + '">' + (x > 0 ? '+' : '') + k(x) + '</span>'; };
    var ed = function (t) { return !t ? '' : t.edge ? ' · <b>tested edge</b> (' + t.n + ' cases, ' + Math.round(t.win * 100) + '% right)' : ' · no tested edge yet (' + t.n + ' cases' + (t.win != null ? ', ' + Math.round(t.win * 100) + '% right' : '') + ')'; };
    b.innerHTML = c.markets.map(function (m) {
      if (m.missing) return '<tr><td>' + esc(m.name) + '</td><td colspan="6" class="empty">no data this week</td></tr>';
      var sig = m.signals && m.signals.length ? m.signals.map(function (s) { return esc(s.text) + ed(s.tested); }).join('<br>') : '<small>Nothing unusual</small>';
      var best = m.tests ? Object.keys(m.tests).filter(function (x) { return m.tests[x].edge; }) : [];
      return '<tr><td><b>' + esc(m.name) + '</b><small>' + esc(m.who) + ' · ' + esc(m.asOf) + '</small>' + (m.quote ? '<small>' + esc(m.quote) + '</small>' : '') + '<small>' + esc(edgeWords(m).long) + '</small></td>'
        + '<td>' + sgn(m.net) + '<small>' + (m.longShare != null ? m.longShare + '% of positions long' : '') + '</small></td><td>' + sgn(m.chg1) + (m.z != null ? '<small>' + esc(cotZ(m.z)) + '</small>' : '') + '</td><td>' + sgn(m.chg4) + '</td>'
        + '<td>' + (m.tL != null ? m.tL + ' / ' + m.tS + '<small>' + (m.tLchg != null ? (m.tLchg >= 0 ? '+' : '') + m.tLchg + ' / ' + (m.tSchg >= 0 ? '+' : '') + m.tSchg + ' on the week' : '') + '</small>' : '—') + '</td>'
        + '<td>' + (m.pct != null ? m.pct + ([11, 12, 13].indexOf(m.pct % 100) < 0 && ['th', 'st', 'nd', 'rd'][m.pct % 10] || 'th') + ' percentile<div class="rng"><s style="left:calc(' + m.pct + '% - 2px)"></s></div>' : '—') + '</td>'
        + '<td>' + sig + (best.length ? '<small>Passed in the pre-registered test: ' + esc(best.join(', ')) + '</small>' : '') + '</td></tr>';
    }).join('');
    $('cot-sub').textContent = 'positions as of ' + dIso((c.markets.find(function (m) { return m.asOf; }) || {}).asOf || '—') + ' · updated ' + ago(c.at);
    $('cot-note').textContent = c.method + ' Paper only, not advice.';
  }
  // Market pulse (6 Dec 2026): gold and the four series the tested Gold Macro Score reads, plus the VIX, each with its last value,
  // its move over 20 sessions and a 60-session line. Context, not a signal: the tags say which way each series leans on gold.
  function pulseSpark(vals) {
    var n = vals.length, lo = Math.min.apply(null, vals), hi = Math.max.apply(null, vals), sp = (hi - lo) || 1, W = 120, H = 32;
    var pts = vals.map(function (v, i) { return [(i / (n - 1)) * W, H - 3 - ((v - lo) / sp) * (H - 6)]; });
    var d = pts.map(function (p, i) { return (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1); }).join(' '), l = pts[n - 1];
    return '<svg class="pu-sp" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" aria-hidden="true" focusable="false">'
      + '<path class="pu-a" d="' + d + ' L' + W + ' ' + H + ' L0 ' + H + ' Z"/><path class="pu-l" d="' + d + '"/>'
      + '<circle class="pu-d" cx="' + l[0].toFixed(1) + '" cy="' + l[1].toFixed(1) + '" r="2.4"/></svg>';
  }
  // 6 Dec 2026: the VIX tile's change read "▼ −9.7 20 sessions" (no unit, and the period ran into the number); a change now says
  // "in 20 sessions", the VIX's carries "pts" (index points), and the tile's spoken label gives the date in words, not ISO
  function renderPulse(cache) {
    var el = $('pulse'); if (!el) return;
    var F = (cache && cache.fred) || {}, xau = (((cache && cache.daily) || {}).days || {}).xau || [];
    var fred = function (k) { return (F[k] || []).filter(function (r) { return r && Number.isFinite(+r[1]); }).map(function (r) { return { d: String(r[0]), v: +r[1] }; }); };
    var dayOf = function (t) { return new Date(t * 1000).toISOString().slice(0, 10); };
    var S = [
      { k: 'gold', name: 'Gold', s: xau.filter(function (r) { return r && Number.isFinite(+r[4]); }).map(function (r) { return { d: dayOf(r[0]), v: +r[4] }; }), fmt: function (v) { return '$' + Math.round(v).toLocaleString('en-US'); }, ch: 'pct' },
      { k: 'ry', name: '10-year real yield', s: fred('DFII10'), fmt: function (v) { return v.toFixed(2) + '%'; }, ch: 'bp', lean: -1 },
      { k: 'usd', name: 'Dollar, broad', s: fred('DTWEXBGS'), fmt: function (v) { return v.toFixed(1); }, ch: 'pct', lean: -1 },
      { k: 'y2', name: '2-year yield', s: fred('DGS2'), fmt: function (v) { return v.toFixed(2) + '%'; }, ch: 'bp', lean: -1 },
      { k: 'be', name: '10-year breakeven', s: fred('T10YIE'), fmt: function (v) { return v.toFixed(2) + '%'; }, ch: 'bp', lean: 1 },
      { k: 'vix', name: 'VIX', s: fred('VIXCLS'), fmt: function (v) { return v.toFixed(1); }, ch: 'pt' }];
    var tiles = S.map(function (x) {
      var s = x.s.slice(-60); if (s.length < 21) return '';
      var last = s[s.length - 1], ago = s[s.length - 21], dv = last.v - ago.v;
      var chg = x.ch === 'bp' ? Math.round(dv * 100) + ' bp' : x.ch === 'pct' ? (dv / ago.v * 100).toFixed(1) + '%' : dv.toFixed(1) + ' pts';
      var up = dv > 0, flat = x.ch === 'bp' ? Math.abs(dv) < 0.05 : x.ch === 'pct' ? Math.abs(dv / ago.v) < 0.005 : Math.abs(dv) < 1;
      var arrow = flat ? '' : up ? '▲ ' : '▼ ';
      var tag = '';
      if (x.lean && !flat) { var good = (up ? 1 : -1) * x.lean > 0; tag = '<span class="pu-t ' + (good ? 'up' : 'dn') + '">' + (good ? 'supports gold' : 'weighs on gold') + '</span>'; }
      else if (x.k === 'vix') tag = '<span class="pu-t">' + (last.v >= 30 ? 'stress' : last.v >= 20 ? 'jumpy' : 'calm') + '</span>';
      else if (flat) tag = '<span class="pu-t">flat</span>';
      var sign = dv > 0 ? '+' : dv < 0 ? '−' : '';
      return '<div class="pu-c" data-k="' + x.k + '" aria-label="' + esc(x.name + ' ' + x.fmt(last.v) + ', ' + sign + chg.replace('-', '') + ' over 20 sessions, as of ' + dIso(last.d)) + '">'
        + '<span class="pu-n">' + esc(x.name) + '</span><b class="pu-v">' + esc(x.fmt(last.v)) + '</b>'
        + '<span class="pu-ch ' + (flat ? '' : up ? 'up' : 'dn') + '">' + arrow + sign + esc(chg.replace('-', '')) + ' <small>in 20 sessions</small></span>'
        + pulseSpark(s.map(function (r) { return r.v; })) + tag + '</div>';
    }).filter(Boolean);
    el.hidden = tiles.length < 3; if (el.hidden) return;
    var asOf = S.map(function (x) { return x.s.length ? x.s[x.s.length - 1].d : ''; }).filter(Boolean).sort().pop();
    var gN = Math.min(60, S[0].s.length);
    el.innerHTML = '<div class="pu-g">' + tiles.join('') + '</div><p class="pu-f">Each line shows the last 60 sessions' + (gN && gN < 60 ? ' (' + gN + ' for gold)' : '') + ', up to ' + esc(dIso(asOf)) + ', from FRED and the council\'s daily candles. The tags say which way each series leans on gold by the macro rule book: context for your plan, not a signal.</p>';
  }
  function renderStrip(fc, v) {
    var out = [], vd = v && v.verdict, gs = fc && fc.goldScore;
    if (vd) out.push('<span class="pill ' + (vd.bias === 'BUY' ? 'buy' : '') + '">Consensus <b>' + esc(gsLab(vd.bias)) + (vd.conviction ? ' ' + esc(vd.conviction) : '') + '</b><small>' + vd.agree + ' agree · ' + vd.qualify + ' qualify · ' + vd.disagree + ' disagree</small></span>');
    if (gs && gs.ok) out.push('<span class="pill ' + (gs.bias === 'BUY' ? 'buy' : '') + '">Gold Macro Score <b>' + esc(sg(gs.score)) + '</b><small>' + esc(gsLab(gs.label)) + '</small></span>');
    if (v && v.shock) out.push('<span class="pill">Shock <b>' + esc(v.shock.shock) + '</b><small>' + esc(v.shock.confidence) + ' confidence</small></span>');
    if (fc && fc.regime && fc.regime.label) String(fc.regime.label).split(' · ').forEach(function (t) { out.push('<span class="pill' + (/stress|draining|inverted|carry|high/i.test(t) ? ' warn' : '') + '">' + esc(t) + '</span>'); });
    if (vd && vd.eventWithin72h) out.push('<span class="pill warn">Event within 72 h <b>' + esc(evName(vd.eventWithin72h.country, vd.eventWithin72h.title, 1)) + '</b><small>' + esc(when(vd.eventWithin72h.at)) + '</small></span>');
    $('strip').innerHTML = out.join('') || '<span class="empty">The macro data could not be read. The page keeps trying.</span>';
  }
  function spark(path) { if (!path || !path.length) return ''; var m = Math.max.apply(null, path.map(function (x) { return Math.abs(x); })) || 1; return '<span class="spark" aria-hidden="true">' + path.map(function (x) { return '<i class="' + (x > 0.25 ? 'p' : x < -0.25 ? 'n' : '') + '" style="height:' + Math.max(8, Math.round(Math.abs(x) / m * 26)) + 'px"></i>'; }).join('') + '</span>'; }
  function renderStrat(fc) {
    var el = $('strat'); if (!fc || !fc.assets) { el.innerHTML = '<p class="empty">The strategist\'s forecast could not be read. The page keeps trying.</p>'; return; }
    $('strat-at').textContent = 'built ' + ago(fc.at) + ' · for ' + dIso(fc.target || '');
    var gs = fc.goldScore, h = '';
    if (gs && gs.ok) h += '<p><span class="big ' + (gs.bias === 'BUY' ? 'buy' : '') + '">' + esc(sg(gs.score)) + '</span> ' + spark(gs.path) + '<br><b>' + esc(gsLab(gs.label)) + '</b> · <span title="Each input as a z-score: how far its move sits from its usual size, in standard deviations">each input against its usual move:</span> ' + esc(mdPlain('real yield 4w z ' + sg(gs.z.ry4w) + ', DXY 4w z ' + sg(gs.z.dxy4w) + ', 2Y 13w z ' + sg(gs.z.y2_13w) + ', curve 13w z ' + sg(gs.z.curve13w))) + ' · week to ' + esc(dIso(gs.asOf)) + (gs.trend ? ' · gold ' + (gs.trend.above10w ? 'above' : 'below') + ' its 10-week average' : '') + '</p>';
    else h += '<p>Gold Macro Score: <b>n/a</b>' + (gs && gs.why ? ' (' + esc(gs.why) + ')' : '') + '</p>';
    h += '<h3>Next day, per market</h3><div class="mk"><span>Market</span><span>Chance up</span><span class="mk-b">Base</span><span>Exp. move</span>';
    Object.keys(fc.assets).forEach(function (k) { var a = fc.assets[k]; if (!a) return; var base = a.fit ? a.fit.base : 0.5, t = num(a.pUp) ? a.pUp - base : 0;
      h += '<div><b style="font-weight:500">' + esc(a.label || k) + '</b><div class="bar"><i class="' + (t < 0 ? 'dn' : '') + '" style="' + (t < 0 ? 'right:50%;left:auto;' : '') + 'width:' + Math.min(50, Math.abs(t) * 400) + '%"></i></div></div><b>' + pct(a.pUp) + '</b><span class="mk-b">' + pct(base) + '</span><b>' + (num(a.expMovePct) ? '±' + a.expMovePct + '%' : '—') + '</b>'; });
    h += '</div>';
    var g = fc.assets.gold; if (g && g.drivers && g.drivers.length) { h += '<h3>Gold drivers today</h3><p>' + g.drivers.slice(0, 6).map(function (d) { return '<b>' + (d.dir === 'up' ? '▲' : '▼') + '</b> ' + esc(d.name.replace(/\s*\(.*\)$/, '')) + ' <span style="color:var(--ink-faint)">' + esc(d.detail) + '</span>'; }).join('<br>') + '</p>'; }
    if (fc.learned) { var a = fc.learned.active || []; h += '<p class="note">Lessons from the veteran: ' + (a.length ? '<b>' + a.join(', ') + '</b> adopted' : 'no challenger has beaten its incumbent on the replay yet') + '.</p>'; }
    h += '<details><summary>The strategist’s brief</summary>' + briefHtml(fc.brief) + '</details>';
    el.innerHTML = h;
  }
  function renderVet(v) {
    var el = $('vet'); if (!v || !v.debate) { el.innerHTML = '<p class="empty">The veteran\'s notes could not be read. The page keeps trying.</p>'; return; }
    $('vet-at').textContent = 'built ' + ago(v.at);
    var vd = v.verdict, h = '<p><span class="big ' + (vd.bias === 'BUY' ? 'buy' : '') + '">' + esc(gsLab(vd.bias)) + (vd.conviction ? ' ' + esc(vd.conviction) : '') + '</span></p><p>' + esc(mdPlain(vd.note)) + '</p>';
    h += '<h3>Shock fingerprint</h3><p><b>' + esc(v.shock.shock) + '</b> (' + esc(v.shock.confidence) + ' confidence) · ' + esc(mdPlain(dIso(v.shock.clues.join(' · ')))) + '</p><p>' + esc(v.shock.goldTest) + '</p><p><span style="color:var(--ink-faint)">Strongest competing explanation:</span> ' + esc(v.shock.competing) + '</p>';
    h += '<h3>Gold driver channels <button type="button" class="lim" id="lim-btn" aria-pressed="false">show what each cannot tell you</button></h3><table class="ch"><tr><th>Channel</th><th>Observation</th><th>Lean</th></tr>' + v.channels.map(function (c) { return '<tr><td>' + esc(c.name) + (c.stale ? '<span class="stale">stale</span>' : '') + '</td><td>' + mdAbbr(esc(mdPlain(dIso(c.obs)))) + (c.asOf ? ' <span style="color:var(--ink-faint);white-space:nowrap">(' + esc(dIso(c.asOf)) + ')</span>' : '') + '<div class="cannot">' + esc(c.cannot) + '</div></td><td class="lean ' + (c.lean > 0 ? 'up' : c.lean < 0 ? 'dn' : 'z') + '">' + (c.lean == null ? 'no reading' : c.lean > 0 ? '▲ for gold' : c.lean < 0 ? '▼ against' : 'flat') + '</td></tr>'; }).join('') + '</table>';
    if (vd.invalidation && vd.invalidation.length) h += '<h3>Fails if</h3><ul class="fails">' + vd.invalidation.map(function (x) { return '<li>' + esc(mdPlain(dIso(x))) + '</li>'; }).join('') + '</ul>';   // 6 Dec 2026: one line a condition
    // 6 Dec 2026: the releases were one run-on paragraph with ISO stamps, and the same study note repeated under each CPI line; now one
    // row a release (soonest first, "Thu 10 Dec 13:30"), and every note shown once under the list with the releases it belongs to
    if (v.releases && v.releases.length) { var WK = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], notes = [], noteOf = function (t, ev) { var n = notes.filter(function (x) { return x.t === t; })[0]; if (!n) notes.push(n = { t: t, ev: [] }); if (n.ev.indexOf(ev) < 0) n.ev.push(ev); return notes.indexOf(n) + 1; };
      var whenOf = function (u) { var d = new Date(String(u || '').replace(' ', 'T').replace(/Z?$/, 'Z')); return isNaN(d) ? String(u || '') : WK[d.getUTCDay()] + ' ' + d.getUTCDate() + ' ' + MONS[d.getUTCMonth()] + ' ' + String(d.getUTCHours()).padStart(2, '0') + ':' + String(d.getUTCMinutes()).padStart(2, '0'); };
      var rows = v.releases.slice().sort(function (a, b) { return String(a.scheduledUtc).localeCompare(String(b.scheduledUtc)); }).map(function (r) { var bad = (r.checks || []).filter(function (c) { return c.ok === false && !(c.k === 'expectation' && r.consensus == null); }), refs = [];   // "no forecast" already says it
        bad.forEach(function (c) { refs.push(noteOf(c.text, r.event)); }); if (r.rates) refs.push(noteOf(r.rates.read + '. ' + r.rates.study, r.event));
        return '<li><span class="rl-e"><b>' + esc(r.event) + '</b>' + (refs.length ? '<sup>' + refs.join(',') + '</sup>' : '') + '</span><span class="rl-w">' + esc(whenOf(r.scheduledUtc)) + '</span><span class="rl-x">' + (r.consensus == null ? '<span class="na">no forecast</span>' : 'exp. ' + esc(mdPlain(r.consensus))) + ' · ' + (r.firstPrint == null ? '<span class="na">pending</span>' : 'print <b>' + esc(r.firstPrint) + '</b>' + (r.surprise != null ? ' (' + (r.surprise > 0 ? '+' : '') + r.surprise + ' pp)' : ' <span class="stale">not scored</span>')) + '</span></li>'; });
      h += '<h3>Releases: expectation first, first print kept <small class="rl-n">' + v.releases.length + ', all times UTC</small></h3><ul class="rl">' + rows.join('') + '</ul>'
        + (notes.length ? '<ol class="rl-notes">' + notes.map(function (n) { return '<li>' + esc(mdPlain(n.t.replace(/^pending the print\. /i, ''))) + ' <span class="rl-for">(' + esc(n.ev.join(', ')) + ')</span></li>'; }).join('') + '</ol>' : ''); }
    if (v.card) h += '<details><summary>Hypothesis card</summary><dl class="kv">' + Object.keys(v.card).map(function (k) { var KN = { claimType: 'kind of claim', nextReview: 'next review', falsifier: 'proved wrong if' };   // 6 Dec 2026: no camelCase keys on the page
        // 6 Dec 2026: the record id is the store's key, not a reading; the confidence line in words (cardConf)
        return v.card[k] == null || k === 'forecastId' ? '' : '<dt>' + esc(KN[k] || k) + '</dt><dd>' + esc((k === 'confidence' ? cardConf : gsLab)(v.card[k]).replace(/(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2}) UTC/g, function (m, d, t) { return WA_DAY(d) + ' ' + t + ' UTC'; })) + '</dd>'; }).join('') + '</dl></details>';
    el.innerHTML = h;
    var lb = document.getElementById('lim-btn'); if (lb) lb.addEventListener('click', function () { var c = document.getElementById('c-vet'), on = c.classList.toggle('limits'); lb.setAttribute('aria-pressed', String(on)); lb.textContent = on ? 'hide the limits' : 'show what each cannot tell you'; });
  }
  // 6 Dec 2026: the brief was one 40-line paragraph; it is cut at its own section starts (each market, the score, what is coming up,
  // the honesty check, the move size) into short paragraphs led by the section's name, and "Coming up" into one line an event
  // 6 Dec 2026: "none; 1 of 8 channels unobserved (official); base rate 57% up over 20 days (2016-12-09..2026-12-04, n 2573)" read as
  // "None. 1 of 8 channels has no reading (official). Base rate: gold was up over 20 days 57% of the time (9 Dec 2016 to 4 Dec 2026, 2,573 days)."
  function cardConf(t) { t = String(t); var m = t.match(/^([^;]*); (\d+) of (\d+) channels unobserved \(([^)]*)\); base rate (?:(\d+)% up over (\d+) days \((\d{4}-\d{2}-\d{2})\.\.(\d{4}-\d{2}-\d{2}), n (\d+)\)|n\/a)$/);
    if (!m) return t; var c = m[1] || 'none', o = c.charAt(0).toUpperCase() + c.slice(1) + '. ';
    o += m[2] === '0' ? 'Every channel has a reading. ' : m[2] + ' of ' + m[3] + ' channels ' + (m[2] === '1' ? 'has' : 'have') + ' no reading' + (m[4] && m[4] !== 'none' ? ' (' + m[4] + ')' : '') + '. ';
    return o + (m[5] ? 'Base rate: gold was higher ' + m[6] + ' days later ' + m[5] + '% of the time (' + m[7] + ' to ' + m[8] + ', ' + (+m[9]).toLocaleString('en-GB') + ' days).' : 'No base rate.'); }
  function briefHtml(t) {
    t = dIso(String(t || '').trim()); if (!t) return '';
    var K = ['Gold Macro Score', 'Gold', 'EUR/USD', 'USD/JPY', 'NQ \\(Nasdaq 100\\)', 'ES \\(S&P 500\\)', 'DXY', 'Coming up', 'Honesty check', 'Move size'];
    var re = new RegExp('(^|[.;)] )(' + K.join('|') + ')(:| →| -)', 'g'), cuts = [0], m;
    while ((m = re.exec(t))) { var at = m.index + m[1].length; if (at > 0 && cuts.indexOf(at) < 0) cuts.push(at); }
    cuts.push(t.length);
    return '<div class="sbrief">' + cuts.slice(0, -1).map(function (a, i) { var part = t.slice(a, cuts[i + 1]).trim(), h = /^([^:]{1,40}):\s*/.exec(part);
      if (h && /^Coming up$/.test(h[1])) { var ev = part.slice(h[0].length).replace(/\.$/, '').split(/;\s+(?=[A-Z]{2,4} )/);   // "; gold usually moves ±1.66%" stays with its event
        // 6 Dec 2026: every event repeated "gold usually moves ±1.66%" and many "if hot, gold mixed, USD mixed, NQ mixed"; a tail all
        // events share is said once in the heading, and an all-mixed effect reads "no clear lean"
        var tl = /;\s*(gold usually moves [^;]+)$/, t0 = ev.length > 1 && tl.exec(ev[0]), same = t0 && ev.every(function (e) { var x = tl.exec(e); return x && x[1] === t0[1]; });
        ev = ev.map(function (e) { if (same) e = e.replace(tl, ''); return e.replace(/: if [\w-]+, gold mixed, USD mixed, NQ mixed$/, ': no clear lean for gold, the dollar or the Nasdaq'); });
        return '<p><b>Coming up</b>' + (same ? ' <small>' + esc(t0[1]) + ' on each</small>' : '') + '</p><ul>' + ev.map(function (e) { var c = /^(.*?)( (?:Mon|Tue|Wed|Thu|Fri|Sat|Sun) \d{1,2} \w{3}(?: \d{2}:\d{2} UTC)?)(.*)$/.exec(e);
          var cc = c && /^([A-Z]{3}) (.+)$/.exec(c[1]);
          return '<li>' + (c ? '<b>' + esc(cc ? evName(cc[1], cc[2], 1) : c[1]) + '</b>' + esc(c[2] + c[3]) : esc(e)) + '</li>'; }).join('') + '</ul>'; }
      if (/^Gold Macro Score /.test(part)) return '<p><b>Gold Macro Score</b> ' + esc(mdPlain(part.slice(17))) + '</p>';
      if (h && i > 0) return '<p><b>' + esc(h[1]) + '</b> ' + esc(mdPlain(part.slice(h[0].length))) + '</p>';
      return '<p>' + esc(mdPlain(part)) + '</p>'; }).join('') + '</div>';
  }
  function renderDebate(v) {
    var el = $('debate'); if (!v || !v.debate) { el.innerHTML = ''; $('deb-foot').textContent = ''; return; }
    $('deb-sum').textContent = v.verdict.agree + ' agree · ' + v.verdict.qualify + ' qualify · ' + v.verdict.disagree + ' disagree'; $('deb-n').textContent = v.verdict.disagree ? '· ' + v.verdict.disagree + ' open' : '';
    el.innerHTML = v.debate.map(function (t) { return '<li><span class="st ' + esc(t.stance) + '">' + esc(t.stance) + '</span><div><b>' + esc(t.topic) + '</b><div class="side"><small>Strategist</small><span>' + mdAbbr(esc(mdPlain(dIso(t.macro)))) + '</span></div><div class="side"><small>Veteran</small><span>' + mdAbbr(esc(mdPlain(dIso(t.veteran)))) + '</span></div>' + (t.why ? '<div class="why">' + esc(mdPlain(dIso(t.why))) + '</div>' : '') + '</div></li>'; }).join('');
    var sb = v.scoreboard, tl = v.teaching;
    // 6 Dec 2026: the teaching line printed the series' code names ("v_ry4w hit 52%, t 0.82 vs ry hit 52%, t 1.24"); each challenger is
    // now one row in words: what it reads, its record against the reading it would replace, and what it still needs (t ≥ 3, n ≥ 30)
    var TN = { ry: 'the 5-day real-yield vote', v_ry4w: 'Real yields over 4 weeks', dgs2: 'the 5-day 2-year vote', v_d2_4w: 'The 2-year yield over 4 weeks', dxymom: 'the 5-day dollar vote', v_dxy4w: 'The dollar over 4 weeks' };
    var tn = function (k) { return TN[k] || k; }, rec = function (x) { return x && num(x.hit) ? Math.round(x.hit * 100) + '% right' + (num(x.t) ? ', test score ' + (+x.t).toFixed(2).replace('-', '−') : '') : 'no record yet'; };
    var pend = tl && Array.isArray(tl.pending) ? tl.pending : null, adopted = tl && Array.isArray(tl.adopted) ? tl.adopted : [];
    $('deb-foot').innerHTML = (sb ? (sb.weeks ? 'Scoreboard over ' + sb.weeks + ' resolved week' + (sb.weeks === 1 ? '' : 's') + ': <b>veteran ' + pct(sb.veteran.hit) + '</b> against <b>strategist ' + pct(sb.strategist.hit) + '</b> right on direction per topic' : 'Scoreboard: no resolved week yet') + (sb.pending ? ', ' + sb.pending + ' pending' : '') + '. ' : '')
      + (pend ? (adopted.length ? 'The strategist runs the veteran\'s ' + esc(adopted.map(function (k) { return tn(k).toLowerCase(); }).join(', ')) + '.' : 'The strategist runs none of the veteran\'s readings yet.')
          + (pend.length ? ' Waiting to be proven on the replay (a test score of 3 or more, on at least 30 cases) and to beat the reading it would replace:<ul class="tch">' + pend.map(function (x) { var c = x.challenger || {}, ok = num(c.t) && c.t >= 3;
            return '<li><span><b>' + esc(tn(x.k)) + '</b> ' + esc(rec(c)) + ' <span style="color:var(--ink-faint)">against ' + esc(tn(x.vs)) + ' ' + esc(rec(x.incumbent)) + '</span></span><span class="tg' + (ok ? ' ok' : '') + '">' + (ok ? 'proven' : num(c.t) ? 'needs a score of 3' : 'no record') + '</span></li>'; }).join('') + '</ul>' : '')
        : (tl && tl.line ? esc(tl.line) : ''));
  }
  function renderInsights(fc, v, cache) {
    var L = [], gs = fc && fc.goldScore, vd = v && v.verdict;
    if (gs && gs.ok && gs.path && gs.path.length >= 2) { var d = gs.path[gs.path.length - 1] - gs.path[gs.path.length - 2]; L.push('<b>Score path:</b> ' + gs.path.map(function (x) { return sg(x); }).join(' → ') + (Math.abs(d) >= 0.2 ? (d > 0 ? ', rising' : ', falling') + ' fast' : ', steady') + (gs.score > 0.25 ? '. Above +0.25 the tested rule has gold up 69% of the time over 4 weeks.' : '. Under +0.25 the macro layer has no direction edge: the technical systems lead.')); }
    if (v && v.shock) L.push('<b>The week’s shock:</b> ' + esc(v.shock.shock) + '. ' + esc(v.shock.goldTest));
    if (v && v.debate) { var dis = v.debate.filter(function (t) { return t.stance === 'disagree'; }); if (dis.length) L.push('<b>Where the two disagree:</b> ' + dis.map(function (t) { return esc(t.topic) + ' (' + esc(dIso(t.why)) + ')'; }).join('; ')); else L.push('<b>No open disagreement</b> between the strategist and the veteran this round.'); }
    if (vd && vd.eventWithin72h) L.push('<b>Event risk:</b> ' + esc(evName(vd.eventWithin72h.country, vd.eventWithin72h.title, 1)) + ' at ' + esc(when(vd.eventWithin72h.at)) + '. The bias is conditional until the print; read real yields and the dollar after it, not the headline.');
    if (fc && fc.regime) { var r = fc.regime; if (num(r.sofrEffrBps) && r.sofrEffrBps >= 15) L.push('<b>Funding stress:</b> SOFR−EFFR ' + r.sofrEffrBps + ' bp. Gold can be sold for cash first in a squeeze.'); if (num(r.vixTermRatio) && r.vixTermRatio > 1) L.push('<b>VIX curve inverted</b> (' + r.vixTermRatio + '): stress, not a direction; stocks tend to bounce the next day.'); if (r.liquidity && num(r.liquidity.chg)) L.push('<b>Dollar liquidity</b> ' + (r.liquidity.chg >= 0 ? 'up' : 'down') + ' $' + Math.abs(r.liquidity.chg) + 'bn over 4 weeks (Fed balance sheet − RRP − TGA).'); }
    if (cache && cache.cot && cache.cot.length > 5) { var c = cache.cot, last = c[c.length - 1], m4 = c[Math.max(0, c.length - 5)], s = c.slice(-60).map(function (r) { return r.net; }).sort(function (a, b) { return a - b; }), pctl = Math.round(Math.max(0, s.findIndex(function (x) { return x >= last.net; })) / Math.max(1, s.length - 1) * 100); L.push('<b>Positioning:</b> managed money ' + Math.round(last.net / 1000) + 'k contracts net, ' + sg((last.net - m4.net) / 1000, 0) + 'k over 4 weeks, ' + pctl + 'th percentile of the last 60 weeks (positions as of ' + new Date(last.t * 1000).toISOString().slice(0, 10) + '). Crowding context only; it never directs.'); }
    if (v && v.ledger && v.ledger.lastProbability != null) L.push('<b>Ledger:</b> chance gold is higher in 20 trading days ' + pct(v.ledger.lastProbability) + (v.base ? ' against a base rate of ' + pct(v.base.upRate) : '') + '. ' + v.ledger.resolved + (+v.ledger.resolved === 1 ? ' forecast' : ' forecasts') + ' resolved' + (v.ledger.brier != null ? ', error score (Brier, 0 is perfect) ' + brN(v.ledger.brier) + ' against ' + brN(v.ledger.brierBase) + ' for the base rate' + brierSays(v.ledger.brier, v.ledger.brierBase) : '') + '.');
    if (fc && fc.learned && fc.learned.active && fc.learned.active.length) L.push('<b>The strategist learned:</b> ' + fc.learned.active.join(', ') + ' adopted from the veteran’s challengers.');
    $('insights').innerHTML = L.length ? L.map(function (x) { return '<li>' + dIso(x) + '</li>'; }).join('') : '<li class="empty">' + (fc || v ? 'Nothing yet.' : 'Nothing to show until the macro data can be read.') + '</li>';
  }
  function renderSource(fc, cache) {
    var r = fc && fc.regime || {}, g = [['SOFR − EFFR', num(r.sofrEffrBps) ? r.sofrEffrBps + ' bp' : '—', 'repo vs policy rate: funding scarcity when it widens'], ['VIX / VIX3M', num(r.vixTermRatio) ? r.vixTermRatio.toFixed(2) : '—', 'above 1 = inverted, stress'], ['VIX', num(r.vix) ? r.vix.toFixed(1) : '—', 'below 20 risk-on, 20–39 fear, 40+ panic'], ['10Y TIPS real', r.realYield ? r.realYield.level.toFixed(2) + '%' : '—', 'gold’s opportunity cost'], ['10Y − 3M curve', num(r.curve10y3m) ? r.curve10y3m.toFixed(2) + '%' : '—', 'inverted = recession watch'], ['Net liquidity 4w', r.liquidity && num(r.liquidity.chg) ? sg(r.liquidity.chg, 0) + 'bn' : '—', 'Fed balance sheet − RRP − TGA'], ['US − EU 2Y', num(r.usEu2ySpread) ? r.usEu2ySpread.toFixed(2) + '%' : '—', 'rate gap behind EUR/USD'], ['DXY', num(r.dxyProxy) ? r.dxyProxy.toFixed(2) : '—', num(r.dxy5d) ? sg(r.dxy5d) + ' pts in 5 sessions' : '']];
    $('gauges').innerHTML = g.map(function (x) { return '<div><small>' + esc(x[0]) + '</small><b>' + esc(x[1]) + '</b><small>' + esc(x[2]) + '</small></div>'; }).join('');
    var news = fc && fc.news || []; $('news').innerHTML = news.length ? news.slice(0, 8).map(function (n) { return '<li><time>' + esc(n.at ? when(n.at) : '') + '</time><span>' + (n.policy ? '<span class="pol">policy</span> ' : '') + esc(n.src) + ': ' + (n.link && /^https?:\/\//.test(n.link) ? '<a href="' + esc(n.link) + '" rel="noopener" target="_blank">' + esc(unEnt(n.title)) + '</a>' : esc(unEnt(n.title))) + '</span></li>'; }).join('') : '<li class="empty">No central-bank items in the last week.</li>';
    var pr0 = fc && fc.press || [], prM = pr0.filter(function (n) { return MD_MACRO.test(unEnt(n.title)); }), prO = pr0.filter(function (n) { return prM.indexOf(n) < 0; }), pr = prM.length >= 6 ? prM : prM.concat(prO.slice(0, 6 - prM.length)), prRest = pr0.length - Math.min(pr.length, 14); $('press').innerHTML = pr.length ? pr.slice(0, 14).map(function (n) { var src = n.src === 'FT' ? 'Financial Times' : n.src, se = typeof n.sent === 'number' && n.sent !== 0 ? ' <span class="' + (n.sent > 0 ? 'up' : 'dn') + '" title="Marketaux sentiment, −1 to +1">' + (n.sent > 0 ? '+' : '') + n.sent.toFixed(2) + '</span>' : ''; return '<li><time>' + esc(n.at ? when(n.at) : '') + '</time><span>' + esc(src) + (n.via && n.via !== n.src ? ' <small>via ' + esc(n.via) + '</small>' : '') + ': ' + (n.link && /^https:\/\//.test(n.link) ? '<a href="' + esc(n.link) + '" rel="noopener noreferrer" target="_blank">' + esc(unEnt(n.title)) + '</a>' : esc(unEnt(n.title))) + se + '</span></li>'; }).join('') : '<li class="empty">No headlines from the strategist\'s last run yet.</li>';
    if (prRest > 0 && pr.length) $('press').insertAdjacentHTML('beforeend', '<li class="note">' + prRest + ' other headline' + (prRest === 1 ? '' : 's') + ' (personal finance, companies, general news) left out: the wire keeps those about rates, prices, the dollar, gold, bonds, jobs, growth, trade, markets and central banks.</li>');
    var ev = fc && fc.playbook || []; $('events').innerHTML = ev.length ? ev.slice(0, 8).map(function (e) { return '<li><time>' + esc(when(e.at)) + '</time><span><b>' + esc(evName(e.country, e.title, 1)) + '</b>' + (e.consensus ? ' · consensus ' + esc(e.consensus) : '') + (e.previous ? ', previous ' + esc(e.previous) : '') + (e.expMovePct && num(e.expMovePct.gold) ? ' · gold typically ±' + e.expMovePct.gold + '%' : '') + '</span></li>'; }).join('') : '<li class="empty">No high-impact release in the calendar window.</li>';
    $('src').innerHTML = SOURCES.map(function (s) { return '<article><h4><a href="' + esc(s[3]) + '" rel="noopener" target="_blank">' + esc(s[0]) + '</a></h4><p>' + esc(s[1]) + '</p><p class="lag">Cannot tell you: ' + esc(s[2]) + '</p></article>'; }).join('');
  }
  // 6 Dec 2026: the ledger's forecast text is the record's own ("The daily close 20 trading days after 4 Dec is above 3794.59 (the close
  // of 4 Dec)"); the page says it as gold, a dollar price and "that day's close"
  function ledDesc(t) { return String(t == null ? '' : t).replace(/^The daily close\b/, 'Gold\u2019s close').replace(/\b(\d{3,})\.(\d+)\b/g, function (m) { return '$' + Math.round(+m).toLocaleString('en-US'); }).replace(/\(the close of [^()]*\)/, '(that day\u2019s close)'); }
  function renderLedger(v, L) {
    var el = $('ledger'); if (!v || !v.ledger) { el.innerHTML = '<p class="empty">No ledger yet.</p>'; return; }
    var lg = v.ledger, rows = (L || []).filter(function (r) { return r.record_type === 'issued'; }).slice(-8).reverse(), res = {}; (L || []).forEach(function (r) { if (r.record_type === 'resolved') res[r.forecast_id] = r; });
    var b2 = function (x) { return num(+x) ? (+x).toFixed(2) : NA; };
    var h = '<p>' + lg.issued + (+lg.issued === 1 ? ' forecast' : ' forecasts') + ' issued, ' + lg.resolved + ' resolved.' + (lg.brier != null ? ' Error score (Brier, 0 is perfect, lower is better): his <b>' + b2(lg.brier) + '</b> against ' + b2(lg.brierBase) + ' for the base rate' + brierSays(lg.brier, lg.brierBase) + (lg.brierScore != null ? ' and ' + b2(lg.brierScore) + ' for the Gold Macro Score alone' : '') + '.' : '') + ' ' + esc(String(lg.note || '').replace(/^\d+ resolved: too few to judge calibration \((\d+) weekly forecasts is the minimum the playbook asks for\)$/, 'Too few to judge yet: the playbook asks for $1 resolved weekly forecasts first')) + '.</p>';
    if (rows.length) h += '<table class="ch"><tr><th>Week</th><th>Forecast</th><th>P</th><th>Base</th><th>Outcome</th></tr>' + rows.map(function (r) { var o = res[r.forecast_id]; return '<tr><td>' + esc(r.week) + '</td><td style="color:var(--ink-dim)">' + esc(ledDesc(r.forecast.target.outcome_description)) + '</td><td class="lean">' + pct(r.forecast.distribution.event_probability) + '</td><td>' + (r.forecast.base_rate ? pct(r.forecast.base_rate.probability) : '—') + '</td><td>' + (o ? (o.resolution.outcome ? '<span class="lean up">up</span>' : '<span class="lean dn">down</span>') + ' ' + sg(o.resolution.return_pct) + '% · error ' + b2(o.resolution.scores.brier) : '<span style="color:var(--ink-faint)">open</span>') + '</td></tr>'; }).join('') + '</table>';
    el.innerHTML = h;
  }
  // 6 Dec 2026: a level's name that does not fit the ladder drops its bracketed aside first ("50-day average (= the 10-week
  // average)" → "50-day average"), then ends at a whole word; the tooltip keeps the full name
  function ldFit(t, n) { t = String(t == null ? '' : t); if (t.length <= n) return t; var u = t.replace(/\s*\([^()]*\)\s*$/, ''); if (u && u.length <= n) return u;
    var c = u.slice(0, Math.max(1, n - 1)), sp = /\s/.test(u.charAt(c.length)) ? c.length : c.lastIndexOf(' '); return (sp > n * 0.5 ? c.slice(0, sp) : c).replace(/[\s,;:·(=-]+$/, '') + '…'; }
  // ---- charts (9 Nov 2026, owner: "go harder… more visual… more simpler"). Inline SVG drawn at the host's pixel width so text stays
  // 12 px or more; one shared tooltip (hover, tap, keyboard focus; Escape closes); a table or text twin for each; a missing field reads
  // n/a and nothing is drawn for it. Every colour has a word or a glyph beside it.
  var NA = 'n/a', DRAW = {};
  var money = function (x, unit, dp) { return num(x) ? (unit || '') + (+x).toLocaleString('en-US', { minimumFractionDigits: dp || 0, maximumFractionDigits: dp || 0 }) : NA; };
  var tip = function (t) { return ' data-tip="' + esc(t) + '"'; };
  var ord = function (n) { return n + ([11, 12, 13].indexOf(n % 100) < 0 && ['th', 'st', 'nd', 'rd'][n % 10] || 'th'); };
  var k1 = function (x) { return !num(x) ? NA : (x > 0 ? '+' : x < 0 ? '−' : '') + (Math.abs(x) >= 1000 ? (Math.abs(x) / 1000).toFixed(1) + 'k' : String(Math.abs(x))); };
  // draw(id, fn): fn(width) returns markup; redrawn on resize and when a folded section opens (a closed one has no width)
  function draw(id, fn) { var el = $(id); if (!el) return; DRAW[id] = fn; var w = el.clientWidth; if (w > 0) el.innerHTML = fn(Math.max(260, w)); else el.dataset.pending = '1'; }
  function redraw(root) { Object.keys(DRAW).forEach(function (id) { var el = $(id); if (el && (!root || root.contains(el)) && el.clientWidth > 0) { el.innerHTML = DRAW[id](Math.max(260, el.clientWidth)); delete el.dataset.pending; } }); }
  var rzT = null; window.addEventListener('resize', function () { clearTimeout(rzT); rzT = setTimeout(function () { tipHide(); redraw(); }, 150); });
  document.addEventListener('toggle', function (e) { if (e.target && e.target.open) redraw(e.target); }, true);
  // the shared tooltip: values come from the council files and go in with textContent
  var TIP = $('vz-tip'), tipFor = null;
  function tipShow(el, x, y) { var t = el.getAttribute('data-tip'); if (!t) return; if (tipFor && tipFor !== el) tipFor.classList.remove('tip-on'); tipFor = el; TIP.textContent = '';
    t.split('\n').forEach(function (line, i) { var d = document.createElement(i ? 'span' : 'b'); d.textContent = line; TIP.appendChild(d); }); TIP.hidden = false; el.classList.add('tip-on');
    var r = el.getBoundingClientRect(), tw = TIP.offsetWidth, th = TIP.offsetHeight, px = x != null ? x : r.left + Math.min(r.width / 2, 120), py = y != null ? y : r.top;
    var L = Math.max(8, Math.min(window.innerWidth - tw - 8, px - tw / 2)), T = py - th - 14; if (T < 8) T = (y != null ? y : r.bottom) + 16;
    TIP.style.left = L + 'px'; TIP.style.top = Math.min(T, window.innerHeight - th - 8) + 'px'; }
  function tipHide() { if (tipFor) tipFor.classList.remove('tip-on'); tipFor = null; if (TIP) TIP.hidden = true; }
  var tipOf = function (e) { return e.target && e.target.closest ? e.target.closest('[data-tip]') : null; };
  document.addEventListener('pointerover', function (e) { if (e.pointerType !== 'mouse') return; var el = tipOf(e); if (el) tipShow(el, e.clientX, e.clientY); else if (tipFor) tipHide(); });
  document.addEventListener('pointermove', function (e) { if (e.pointerType === 'mouse' && tipFor && tipFor.contains(e.target)) tipShow(tipFor, e.clientX, e.clientY); });
  document.addEventListener('click', function (e) { var el = tipOf(e); if (!el) { tipHide(); return; } if (e.pointerType !== 'mouse' && tipFor === el) { tipHide(); return; } tipShow(el, e.clientX || null, e.clientY || null); });
  document.addEventListener('focusin', function (e) { var el = tipOf(e); if (el) tipShow(el); });
  document.addEventListener('focusout', function () { tipHide(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') tipHide(); });
  window.addEventListener('scroll', function () { if (tipFor) tipHide(); }, { passive: true });

  // 1. Gold Macro Score: its weekly path with the tested thresholds, and the four drivers as a diverging bar
  var scoreCard = function (s) { return !num(s) ? NA : s > 0.5 ? 'BUY · High' : s > 0.25 ? 'BUY · Medium' : 'No macro edge (auction)'; };
  function scorePoints(gs) {
    if (gs.hist && gs.hist.length >= 2) return gs.hist.map(function (x) { return { d: x[0], s: num(x[1]) ? +x[1] : null }; });
    var end = Date.parse((gs.asOf || '') + 'T00:00:00Z'), P = gs.path || [];   // the 6-week path ends at the score week; weeks are Fridays 7 days apart
    return P.map(function (s, i) { return { d: isFinite(end) ? new Date(end - (P.length - 1 - i) * 7 * 864e5).toISOString().slice(0, 10) : null, s: num(s) ? +s : null }; });
  }
  function sparkSvg(gs, w) {
    var P = scorePoints(gs), vals = P.filter(function (p) { return p.s != null; }).map(function (p) { return p.s; });
    if (vals.length < 2) return '<p class="empty">Score history: n/a.</p>';
    var H = 220, top = 14, bot = H - 26, x0 = 4, x1 = w - 58, lo = Math.min(-0.5, Math.min.apply(null, vals)) - 0.1, hi = Math.max(0.5, Math.max.apply(null, vals)) + 0.1;
    if (0.25 / (hi - lo) * (bot - top) < 22) lo = hi - 0.25 * (bot - top) / 22;   // a wide range would squeeze the two threshold labels: keep them 22 px apart
    var X = function (i) { return x0 + (P.length === 1 ? 0 : i / (P.length - 1)) * (x1 - x0); }, Y = function (v) { return top + (hi - v) / (hi - lo) * (bot - top); }, g = '', lab = '';
    g += '<rect class="zone" x="' + x0 + '" y="' + Y(hi) + '" width="' + (w - x0) + '" height="' + (Y(0.25) - Y(hi)) + '"/>';
    [[0.5, '+0.5 BUY · High'], [0.25, '+0.25 BUY · Medium (tested edge above)']].forEach(function (t) { g += '<line class="thr" x1="' + x0 + '" x2="' + w + '" y1="' + Y(t[0]) + '" y2="' + Y(t[0]) + '"/>'; lab += '<text x="' + (x0 + 2) + '" y="' + (Y(t[0]) - 4) + '">' + esc(t[1]) + '</text>'; });
    g += '<line class="zero" x1="' + x0 + '" x2="' + w + '" y1="' + Y(0) + '" y2="' + Y(0) + '"/>'; lab += '<text x="' + (x0 + 2) + '" y="' + (Y(0) + 15) + '">0 · below +0.25: no edge, never a sell</text>';
    var d = '', pen = false; P.forEach(function (p, i) { if (p.s == null) { pen = false; return; } d += (pen ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(p.s).toFixed(1); pen = true; });
    g += '<path class="ln" d="' + d + '"/>' + lab;   // the threshold names are drawn after the line (their halo then covers it): on a phone the path ran through them
    var li = -1; P.forEach(function (p, i) { if (p.s != null) li = i; }); var last = P[li];
    g += '<circle class="dot" cx="' + X(li) + '" cy="' + Y(last.s) + '" r="5"/><text class="ink big mono" x="' + (X(li) + 9) + '" y="' + (Y(last.s) + 4) + '">' + esc(sg(last.s)) + '</text>';
    var fmtD = function (s) { return s ? new Date(s + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }) : NA; };
    g += '<text x="' + x0 + '" y="' + (H - 6) + '">' + esc(fmtD(P[0].d)) + '</text><text x="' + x1 + '" y="' + (H - 6) + '" text-anchor="end">' + esc(fmtD(P[P.length - 1].d)) + '</text>';
    if (P.length > 8) g += '<text x="' + X(Math.floor((P.length - 1) / 2)) + '" y="' + (H - 6) + '" text-anchor="middle">' + esc(fmtD(P[Math.floor((P.length - 1) / 2)].d)) + '</text>';
    var cw = (x1 - x0) / Math.max(1, P.length - 1);
    P.forEach(function (p, i) { g += '<rect class="hc"' + tip('Week to ' + (p.d || NA) + (i === P.length - 1 && gs.partial ? ' (not closed)' : '') + '\nScore ' + (p.s == null ? NA : sg(p.s)) + ' · ' + scoreCard(p.s)) + ' x="' + Math.max(0, X(i) - cw / 2) + '" y="' + top + '" width="' + cw + '" height="' + (bot - top) + '"/>'; });
    return '<svg width="' + w + '" height="' + H + '" viewBox="0 0 ' + w + ' ' + H + '" role="img" aria-label="Gold Macro Score, ' + P.length + ' weeks to ' + esc(P[P.length - 1].d || NA) + ': from ' + esc(sg(vals[0])) + ' to ' + esc(sg(last.s)) + '. BUY above +0.25 (medium) and +0.5 (high).">' + g + '</svg>';
  }
  var DRV = [
    ['ry4w', 'Real yield (10Y TIPS)', function (r) { return sg(-r * 100, 0) + ' bp in 4 weeks'; }, 'a fall in real yields supports gold'],
    ['dxy4w', 'Dollar (DXY)', function (r) { return sg((Math.exp(-r) - 1) * 100, 2) + '% in 4 weeks'; }, 'a weaker dollar supports gold'],
    ['y2_13w', '2-year yield (Fed path)', function (r) { return sg(-r * 100, 0) + ' bp in 13 weeks'; }, 'a falling 2Y (cuts priced) supports gold'],
    ['curve13w', 'Curve (10Y − 2Y)', function (r) { return sg(r * 100, 0) + ' bp in 13 weeks'; }, 'a steepening curve supports gold']];
  function driversHtml(gs) {
    var z = gs.z || {}, raw = gs.raw || {};
    return DRV.map(function (D) { var v = z[D[0]], r = raw[D[0]], ch = num(r) ? D[2](+r) : NA, w = num(v) ? Math.min(50, Math.abs(v) / 3 * 50) : 0, side = !num(v) ? NA : v > 0.05 ? 'supports gold' : v < -0.05 ? 'weighs on gold' : 'neutral';
      return '<div class="drv" tabindex="0"' + tip(D[1] + '\nz ' + (num(v) ? sg(v) : NA) + ' · ' + side + '\nChange: ' + ch + '\nRule: ' + D[3] + '. z is against its own history since 2007, clipped at ±3.') + '>'
        + '<div class="drv-t"><span>' + esc(D[1]) + '</span><small>' + esc(ch) + '</small><span class="v">' + (num(v) ? esc(sg(v)) : NA) + '<small>' + esc(side) + '</small></span></div>'
        + '<div class="dbar" aria-hidden="true"><s></s>' + (num(v) && w ? '<i class="' + (v > 0 ? 'up' : 'dn') + '" style="width:' + w.toFixed(1) + '%"></i>' : '') + '</div></div>'; }).join('')
      + '<div class="dax" aria-hidden="true"><span>−3 weighs on gold</span><span>0</span><span>+3 supports gold</span></div>';
  }
  function renderScore(fc) {
    var gs = fc && fc.goldScore, sec = $('c-score'); if (!gs) { sec.hidden = true; return; } sec.hidden = false;
    if (!gs.ok) { $('sc-sub').textContent = ''; $('sc-top').innerHTML = '<span class="v">n/a</span><p>' + esc(gs.why || 'The score could not be computed this run.') + '</p>'; $('score-spark').innerHTML = ''; $('score-drv').innerHTML = ''; $('score-tbl').innerHTML = ''; return; }
    $('sc-sub').textContent = 'week to ' + dIso(gs.asOf) + (gs.partial ? ' (not closed)' : '') + ' · tested 2007-26';
    $('sc-top').innerHTML = '<span class="v">' + esc(sg(gs.score)) + '</span><span class="lb">' + esc(gsLab(gs.label)) + '</span><p>' + (gs.score > 0.25 ? 'Above +0.25 the tested rule had gold up 69% of the time over the next 4 weeks.' : 'Under +0.25 the macro layer has no direction edge: the technical systems lead. A negative score is not a sell.')
      + (gs.trend ? '<span class="tk-x"> Gold is ' + (gs.trend.above10w ? 'above' : 'below') + ' its 10-week average (' + money(gs.trend.avg10w, '$') + ').</span>' : '') + (gs.stale && gs.stale.length ? ' Stale input: ' + esc(gs.stale.map(function (x) { return x.name; }).join(', ')) + '.' : '') + '</p>';
    draw('score-spark', function (w) { return sparkSvg(gs, w); });
    $('score-drv').innerHTML = driversHtml(gs);
    var P = scorePoints(gs).slice().reverse();
    $('score-tbl').innerHTML = '<table class="vt"><thead><tr><th>Week to</th><th>Score</th><th>Reading</th></tr></thead><tbody>' + P.map(function (p) { return '<tr><td>' + esc(p.d || NA) + '</td><td class="num">' + (p.s == null ? NA : esc(sg(p.s))) + '</td><td>' + esc(scoreCard(p.s)) + '</td></tr>'; }).join('') + '</tbody></table>'
      + (gs.hist ? '' : '<p class="note">Six weeks shown: the longer history appears after the strategist\'s next run.</p>');
  }

  // 2. the levels ladder: the briefing's structural levels on one vertical price scale, the close marked, distance in % and $
  var LADDER_KINDS = { swing: 1, sma: 1, week: 1, month: 1 };
  // 6 Dec 2026: with the council's daily closes (macro/cache.json), the levels sit on a price chart of the last 60 sessions:
  // each level a line across it at its true height, the label on the right joined by a lead (labels are pushed apart, lines are not)
  function ladderSvg(L, w, closes) {
    var pick = (L.list || []).filter(function (l) { return LADDER_KINDS[l.kind] && num(l.price); }), seen = {};
    pick = pick.filter(function (l) { var k = Math.round(l.price); if (seen[k]) return false; seen[k] = 1; return true; });
    if (!pick.length || !num(L.px)) return '<p class="empty">Levels: n/a.</p>';
    var rows = pick.map(function (l) { return { price: +l.price, label: l.label, why: l.why, dist: num(l.dist) ? +l.dist : (l.price / L.px - 1) * 100, usd: l.price - L.px }; });
    var mk = L.mark && num(L.mark.px) ? L.mark : null;
    rows.forEach(function (r, i) { r.crossed = !!pick[i].crossed; });
    rows.push({ price: +L.px, now: true, label: 'Last close ' + (L.asOf || NA) }); if (mk) rows.push({ price: +mk.px, mk: true, label: 'Price at ' + hmUtc(mk.at) });
    rows.sort(function (a, b) { return b.price - a.price; });
    var cl = (closes || []).filter(function (c) { return c && num(c[1]); }), chart = cl.length >= 10 && w >= 300;
    var GAP = 36, top = 14, H = Math.max(rows.length * GAP + 22, 260) + (chart ? 18 : 0), bot = H - (chart ? 36 : 18);
    var hiP = rows[0].price, loP = rows[rows.length - 1].price;
    if (chart) cl.forEach(function (c) { if (c[1] > hiP) hiP = c[1]; if (c[1] < loP) loP = c[1]; });
    var span = (hiP - loP) || 1, Y = function (p) { return top + (hiP - p) / span * (bot - top); };
    rows.forEach(function (r) { r.y = Y(r.price); r.ly = r.y; });
    for (var i = 1; i < rows.length; i++) if (rows[i].ly < rows[i - 1].ly + GAP) rows[i].ly = rows[i - 1].ly + GAP;   // push labels apart, then pull back inside
    for (var j = rows.length - 1; j >= 0; j--) { var lim = j === rows.length - 1 ? bot : rows[j + 1].ly - GAP; if (rows[j].ly > lim) rows[j].ly = lim; }
    var LW = chart ? Math.min(250, Math.max(200, Math.round(w * 0.46))) : 0, cx0 = 4, cx1 = chart ? w - LW - 18 : 0;
    var rx = chart ? cx1 : 16, lx = chart ? cx1 + 26 : 46, dp = L.dp || 0, unit = L.unit || '', g = '', ni = rows.findIndex(function (r) { return mk ? r.mk : r.now; });   // the band sits around the latest price when there is one
    var lvl = function (r) { return r && !r.now && !r.mk; }, above = rows.slice(0, ni).reverse().find(lvl), below = rows.slice(ni + 1).find(lvl);
    var lab = function (r) { return ldFit(r.label, Math.floor((w - lx) / 6.6)); };
    if (chart) {
      if (above && below) g += '<rect class="now-band" x="' + cx0 + '" y="' + above.y + '" width="' + (cx1 - cx0) + '" height="' + Math.max(2, below.y - above.y) + '"/>';
      rows.forEach(function (r) { if (lvl(r)) g += '<line class="lv-l' + (r === above || r === below ? ' near' : '') + '" x1="' + cx0 + '" x2="' + cx1 + '" y1="' + r.y.toFixed(1) + '" y2="' + r.y.toFixed(1) + '"/>'; });
      var X = function (k) { return cx0 + k / (cl.length - 1) * (cx1 - cx0); };
      var d = cl.map(function (c, k) { return (k ? 'L' : 'M') + X(k).toFixed(1) + ' ' + Y(c[1]).toFixed(1); }).join(' ');
      g += '<path class="lv-a" d="' + d + ' L' + cx1 + ' ' + bot + ' L' + cx0 + ' ' + bot + ' Z"/><path class="ln" d="' + d + '"/>';
      g += '<line class="gl" x1="' + cx0 + '" x2="' + cx1 + '" y1="' + bot + '" y2="' + bot + '"/>';
      var dd = function (t) { var x = new Date(t * 1000); return x.getUTCDate() + ' ' + ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][x.getUTCMonth()]; };
      g += '<text x="' + cx0 + '" y="' + (bot + 16) + '">' + esc(dd(cl[0][0])) + '</text><text x="' + cx1 + '" y="' + (bot + 16) + '" text-anchor="end">' + esc(dd(cl[cl.length - 1][0])) + '</text>';
      if (cx1 - cx0 >= 240) g += '<text x="' + ((cx0 + cx1) / 2) + '" y="' + (bot + 16) + '" text-anchor="middle">' + cl.length + ' daily closes</text>';
    } else g += '<line class="rail" x1="' + rx + '" x2="' + rx + '" y1="' + top + '" y2="' + bot + '"/>';
    if (!chart && above && below) g += '<rect class="now-band" x="' + (rx - 7) + '" y="' + above.y + '" width="14" height="' + Math.max(2, below.y - above.y) + '" rx="4"/>';
    rows.forEach(function (r) {
      if (r.now) { g += '<g tabindex="0"' + tip('Last close ' + money(r.price, unit, dp) + '\n' + (L.asOf || NA) + (above ? '\nNext above: ' + above.label + ' ' + sg(above.dist, 2) + '%' : '') + (below ? '\nNext below: ' + below.label + ' ' + sg(below.dist, 2) + '%' : '')) + '>'
          + '<rect class="lab-bg" x="' + (lx - 4) + '" y="' + (r.ly - 14) + '" width="' + (w - lx) + '" height="32" rx="6"/>'
          + '<path class="lead" d="M' + rx + ' ' + r.y + ' L' + (lx - 8) + ' ' + r.ly + '"/><circle class="dot" cx="' + rx + '" cy="' + r.y + '" r="' + (chart ? 5 : 7) + '"/>'
          + '<text class="gold big mono" x="' + lx + '" y="' + (r.ly + 1) + '">' + esc(money(r.price, unit, dp)) + '</text><text class="dim" x="' + lx + '" y="' + (r.ly + 16) + '">◆ ' + esc(lvShort(r.label)) + '</text></g>'; return; }
      if (r.mk) { g += '<g tabindex="0"' + tip('Price at the strategist\'s last run: ' + money(r.price, unit, dp) + '\n' + hmUtc(mk.at) + ' · ' + sg(mk.dist, 2) + '% since the ' + (L.asOf || NA) + ' close\nThe levels do not move intraday: they are from that close.') + '>'
          + '<rect class="lab-bg" x="' + (lx - 4) + '" y="' + (r.ly - 14) + '" width="' + (w - lx) + '" height="32" rx="6"/>'
          + '<path class="lead" d="M' + rx + ' ' + r.y + ' L' + (lx - 8) + ' ' + r.ly + '"/><circle class="dot2" cx="' + rx + '" cy="' + r.y + '" r="6"/>'
          + '<text class="ink mono" x="' + lx + '" y="' + (r.ly + 1) + '">' + esc(money(r.price, unit, dp)) + '</text><text class="dim mono" x="' + (lx + 62) + '" y="' + (r.ly + 1) + '">' + esc(sg(mk.dist, 1)) + '% since the close</text>'
          + '<text class="dim" x="' + lx + '" y="' + (r.ly + 16) + '">○ ' + esc(lvShort(r.label)) + '</text></g>'; return; }
      var up = r.price > L.px, arrow = up ? '▲' : '▼', dist = r.crossed ? (w - lx - 62 >= 180 ? 'broken since the close' : 'broken') : sg(r.dist, 1) + '% · ' + (r.usd >= 0 ? '+' : '−') + money(Math.abs(r.usd), unit, dp);   // a crossed level: the words, the distance stays in its tooltip; where the label has under 180 px (a phone, 10 Dec 2026: it ran 10 px past a 390 px screen) the word "broken" alone, the sentence stays in the tooltip
      g += '<g tabindex="0"' + tip(r.label + ' ' + money(r.price, unit, dp) + '\n' + sg(r.dist, 2) + '% · ' + (r.usd >= 0 ? '+' : '−') + money(Math.abs(r.usd), unit, dp) + ' from the close (' + (up ? 'above' : 'below') + ')' + (r.crossed ? '\nBroken since the close: price has traded through it.' : '') + '\n' + (r.why || '')) + '>'
        + '<rect class="lab-bg" x="' + (lx - 4) + '" y="' + (r.ly - 14) + '" width="' + (w - lx) + '" height="32" rx="6"/>'
        + (chart ? '' : '<line class="tick" x1="' + (rx - 6) + '" x2="' + (rx + 6) + '" y1="' + r.y + '" y2="' + r.y + '"/>') + '<path class="lead" d="M' + (chart ? rx : rx + 6) + ' ' + r.y + ' L' + (lx - 8) + ' ' + r.ly + '"/>'
        + '<text class="ink mono" x="' + lx + '" y="' + (r.ly + 1) + '">' + esc(money(r.price, unit, dp)) + '</text><text class="' + (r.crossed ? 'brk' : 'dim') + ' mono" x="' + (lx + 62) + '" y="' + (r.ly + 1) + '">' + arrow + ' ' + esc(dist) + '</text>'
        + '<text x="' + lx + '" y="' + (r.ly + 16) + '">' + esc(lab(r)) + '</text></g>';
    });
    return '<svg width="' + w + '" height="' + H + '" viewBox="0 0 ' + w + ' ' + H + '" role="img" aria-label="' + esc(L.name || 'Gold') + ' levels, ' + esc(dIso(lvFresh(L))) + (chart ? ', on a chart of the last ' + cl.length + ' daily closes' : '') + ': ' + rows.map(function (r) { return r.label + ' ' + money(r.price, unit, dp) + (r.crossed ? ' (broken since the close)' : ''); }).join('; ') + '">' + g + '</svg>';
  }
  var LD_ONE = '', HY_ONE = '';
  function renderLadder(v, cache) {
    var L = v && v.briefing && v.briefing.levels && v.briefing.levels.gold, sec = $('c-ladder'); if (!L) { sec.hidden = true; LD_ONE = ''; return; } sec.hidden = false;
    var xau = ((((cache && cache.daily) || {}).days || {}).xau || []).map(function (r) { return [r[0], +r[4]]; });
    $('ld-sub').textContent = lvFresh(L);
    var st = $('ld-stale'), f = L.fresh; st.hidden = !(f && f.stale); st.innerHTML = f && f.stale ? '<b>' + esc(f.text) + '.</b> These levels are from that close: newer closes have not reached the veteran.' : '';
    // next above / below: from the latest price when the strategist has one after the close (a crossed level is said to be broken)
    var mk = L.mark && num(L.mark.px) ? L.mark : null, ref = mk ? +mk.px : +L.px;
    var lv = (L.list || []).filter(function (l) { return LADDER_KINDS[l.kind] && num(l.price); }), up = lv.filter(function (l) { return l.price > ref; }).sort(function (a, b) { return a.price - b.price; })[0], dn = lv.filter(function (l) { return l.price < ref; }).sort(function (a, b) { return b.price - a.price; })[0];
    var lvTxt = function (l) { return '<b>' + esc(money(l.price, L.unit, L.dp)) + '</b> ' + esc(lvShort(l.label)) + ' (' + esc(sg((l.price / ref - 1) * 100, 1)) + '%' + (l.crossed ? ', <em class="brk">broken since the close</em>' : '') + ')'; };
    $('ld-take').innerHTML = 'Gold closed at <b>' + esc(money(L.px, L.unit, L.dp)) + '</b> on ' + esc(L.asOf || NA) + (mk ? ' and was near <b>' + esc(money(mk.px, L.unit, L.dp)) + '</b> at ' + esc(hmUtc(mk.at)) + ' (' + esc(sg(mk.dist, 1)) + '%)' : '') + '<span class="tk-x">' + (up ? '; next above ' + lvTxt(up) : '') + (dn ? '; next below ' + lvTxt(dn) : '') + '</span>.';
    // 6 Dec 2026: the folded line carries the answer (the price and the nearest level each way), not only the close
    var lvOne = function (l, a) { return a + ' <b>' + esc(money(l.price, L.unit, L.dp)) + '</b> ' + esc(String(l.label).replace(/\s*\(.*\)$/, '').replace(/^[A-Z](?=[a-z])/, function (c) { return c.toLowerCase(); })) + ' ' + esc(sg((l.price / ref - 1) * 100, 1)) + '%'; };
    LD_ONE = 'Gold <b>' + esc(money(mk ? mk.px : L.px, L.unit, L.dp)) + '</b>' + (up ? ' · ' + lvOne(up, '▲') : '') + (dn ? ' · ' + lvOne(dn, '▼') : '');
    $('ld-note').textContent = (xau.length >= 10 ? 'The line is gold\'s last ' + xau.length + ' daily closes; each level is drawn across it at its own price. ' : '') + 'Nearest swing high and low, the 20/50/200-day averages, last week\'s and last month\'s high and low, all from complete daily candles (a level does not move intraday). ▲ above the close, ▼ below; tap a level for why it matters.';
    draw('ladder', function (w) { return ladderSvg(L, w, xau); });
  }

  // 3. hypotheses as his chance against the base rate (all weeks since 2007)
  // 6 Dec 2026: a hypothesis in a few words by kind (the card's headline and the folded line), shared
  function hyShortOf(h) { var m = function (x) { return '$' + Math.round(x).toLocaleString('en-US'); };
      if (/^firstTouch/.test(h.kind) && num(h.level)) return 'Gold to ' + m(h.level) + ' first';
      if ((h.kind === 'stayInside' || h.kind === 'range') && num(h.lo) && num(h.hi)) return 'Gold stays ' + m(h.lo) + '–' + m(h.hi);
      var c = String(h.claim || '').replace(/\s*\([^)]*\)+/g, '').replace(/ closes \d{4}-\d{2}-\d{2}/, ' closes').replace(/ by \d{4}-\d{2}-\d{2}.*$/, '').replace(/^DXY\b/, 'Dollar index'); return c.length > 64 ? c.slice(0, 62) + '…' : c; }
  // the claim as written, its ISO dates as "11 Dec" and a doubled bracket ("(50-day average (= the 10-week average))") cut to one
  var hyClaim = function (t) { return String(t || '').replace(/\(([^()]*?) \(= [^()]*\)\)/g, '($1)').replace(/\b(\d{4})-(\d{2})-(\d{2})\b/g, function (m) { return WA_DAY(m); }).replace(/^DXY\b/, 'The dollar index (DXY)'); };
  function hypBars(hy) {
    return hy.map(function (h) { var bs = h.base || {}, p = num(h.p) ? Math.round(h.p * 100) : null, b = num(bs.all) ? Math.round(bs.all * 100) : null, st = h.hit === true ? 'came true' : h.hit === false ? 'did not happen' : 'open';
      var diff = p != null && b != null ? p - b : null;
      return '<article><div class="hy-h"><span class="p">' + (p == null ? NA : p + '%') + '</span><small>' + esc(h.slot) + ' · ' + esc(h.horizon) + '</small><span class="d">' + (diff == null ? 'base n/a' : (diff > 0 ? '▲ +' : diff < 0 ? '▼ −' : '= ') + Math.abs(diff) + ' pts vs base') + '</span></div>'
        + '<p class="hy-t">' + esc(hyShortOf(h)) + '</p><p class="hy-c">' + esc(hyClaim(h.claim)) + '</p>'
        + '<div class="pbar" tabindex="0" role="img" aria-label="' + (p == null ? NA : p + '%') + ' stated; base rate ' + (b == null ? NA : b + '%') + '"' + tip(h.slot + ': ' + (p == null ? NA : p + '%') + ' stated\nBase rate ' + (b == null ? NA : b + '% of all ' + (bs.allN ? bs.allN + ' ' : '') + 'weeks since 2007') + '\nAnalogs: ' + (bs.n ? (num(bs.k) ? bs.k : num(bs.analog) ? Math.round(bs.analog * bs.n) : '?') + ' of ' + bs.n + ' (' + pct(bs.analog) + ')' : NA) + (num(h.pRaw) && h.pRaw !== h.p ? '\nBefore calibration ' + pct(h.pRaw) : '')) + '>'
        + (p != null ? '<i style="width:' + p + '%"></i>' : '') + (b != null ? '<s style="left:' + b + '%"></s>' : '') + '</div>'
        + '<div class="pbl" aria-hidden="true"><span>0%</span>' + (b != null ? '<span class="b" style="left:' + Math.max(14, Math.min(86, b)) + '%">base ' + b + '%</span>' : '') + '<span class="r">100%</span></div>'
        + '<p><em>Due ' + esc(WA_DAY(h.by)) + (h.hit == null && Date.parse(h.by + 'T23:59:59Z') > Date.now() ? ' (in ' + Math.max(1, Math.round((Date.parse(h.by + 'T00:00:00Z') - Date.parse(new Date().toISOString().slice(0, 10) + 'T00:00:00Z')) / 864e5)) + ' d)' : '') + ' · ' + st + '</em>' + (num(h.pRaw) && h.pRaw !== h.p ? ' <em>· ' + pct(h.pRaw) + ' before calibration</em>' : '') + '</p>'
        + '<details><summary>Why, and what breaks it</summary>'
        // 6 Dec 2026: the briefing stores the analog share and the count, not the hits ("undefined of 20 analogs"); the hits are worked out
        + '<p><em>Base:</em> ' + (bs.n ? (num(bs.k) ? bs.k : num(bs.analog) ? Math.round(bs.analog * bs.n) : '?') + ' of ' + bs.n + ' analogs (' + pct(bs.analog) + ') vs ' + pct(bs.all) + ' of all ' + (bs.allN ? bs.allN + ' ' : '') + 'weeks' : NA) + '. ' + esc(h.why || (h.live ? 'The reasons given on the day it was recorded are not kept; the live reading is below.' : '')) + '</p>'
        + '<p><em>Invalidated by:</em> ' + esc(h.invalid) + '</p>'
        + '<p><em>On the record:</em> ' + (h.issued ? 'issued ' + esc(h.issued) : 'recorded on the next run') + ', due ' + esc(h.by) + (h.live ? ' · live reading now: ' + esc(h.live.claim) + ' (' + pct(h.live.p) + ')' : '') + '</p></details></article>'; }).join('');
  }

  // 4. analogs: small multiples of gold's path after each of the closest past weeks (one shared scale); without paths, their ranges
  function analogMultiples(a, w) {
    var T = (a.top || []).slice(0, 8);
    if (!T.length) return '<p class="empty">Analogs: n/a.</p>';
    if (T.every(function (t) { return t.path && t.path.length; })) {
      var cols = w >= 700 ? 4 : 2, gap = 12, pw = (w - gap * (cols - 1)) / cols, ph = 104, rowsN = Math.ceil(T.length / cols), H = rowsN * (ph + gap), all = [0];
      T.forEach(function (t) { t.path.forEach(function (x) { if (num(x)) all.push(+x); }); });
      var lo = Math.min.apply(null, all), hi = Math.max.apply(null, all), g = '';
      T.forEach(function (t, i) { var ox = (i % cols) * (pw + gap), oy = Math.floor(i / cols) * (ph + gap), t0 = oy + 22, b0 = oy + ph - 6, X = function (j) { return ox + 4 + j / t.path.length * (pw - 60); }, Y = function (v) { return t0 + (hi - v) / ((hi - lo) || 1) * (b0 - t0); };
        var d = 'M' + X(0).toFixed(1) + ' ' + Y(0).toFixed(1); t.path.forEach(function (v, j) { if (num(v)) d += 'L' + X(j + 1).toFixed(1) + ' ' + Y(v).toFixed(1); });
        var end = t.path[t.path.length - 1];
        g += '<g tabindex="0"' + tip('Week of ' + t.date + ' · ' + t.sim + '% similar\nGold +5 sessions ' + (num(t.gold5) ? sg(t.gold5, 2) + '%' : NA) + ' · +20 sessions ' + (num(t.gold20) ? sg(t.gold20, 2) + '%' : NA) + '\nWorst ' + (num(t.min20) ? sg(t.min20, 1) + '%' : NA) + ', best ' + (num(t.max20) ? sg(t.max20, 1) + '%' : NA) + ' within 20 sessions\nDescriptive, not a tested edge') + '>'
          + '<rect class="lab-bg" x="' + ox + '" y="' + oy + '" width="' + pw + '" height="' + ph + '" rx="6"/>'
          + '<text class="dim" x="' + (ox + 4) + '" y="' + (oy + 13) + '">' + esc(t.date) + ' · ' + t.sim + '%</text>'
          + '<line class="zero" x1="' + (ox + 4) + '" x2="' + (ox + pw - 56) + '" y1="' + Y(0) + '" y2="' + Y(0) + '"/>'
          + '<path class="ln" d="' + d + '"/><circle class="dot" cx="' + X(t.path.length) + '" cy="' + Y(end) + '" r="4"/>'
          + '<text class="ink mono" x="' + (X(t.path.length) + 7) + '" y="' + (Y(end) + 4) + '">' + esc(num(end) ? sg(end, 1) + '%' : NA) + '</text></g>'; });
      return '<svg width="' + w + '" height="' + H + '" viewBox="0 0 ' + w + ' ' + H + '" role="img" aria-label="Gold over the 20 sessions after each of the ' + T.length + ' closest past weeks, percent from the next close, one shared scale (' + sg(lo, 1) + '% to ' + sg(hi, 1) + '%)">' + g + '</svg>'
        + '<p class="an-key">One shared scale, ' + esc(sg(lo, 1)) + '% to ' + esc(sg(hi, 1)) + '%; the line is 0 at the next close after that week; the label is where gold stood 20 sessions later. Descriptive, not a tested edge.</p>';
    }
    // fallback (an older veteran.json without the paths): each analog's worst-to-best range in 20 sessions, +5 and +20 marked
    var R = (a.top || []).slice(0, 10), mins = R.map(function (t) { return num(t.min20) ? +t.min20 : 0; }), maxs = R.map(function (t) { return num(t.max20) ? +t.max20 : 0; });
    var lo2 = Math.min.apply(null, mins.concat([0])), hi2 = Math.max.apply(null, maxs.concat([0])), lx = 92, rx = w - 16, RH = 26, H2 = R.length * RH + 30, X2 = function (v) { return lx + (v - lo2) / ((hi2 - lo2) || 1) * (rx - lx); }, g2 = '';
    g2 += '<line class="zero" x1="' + X2(0) + '" x2="' + X2(0) + '" y1="4" y2="' + (H2 - 22) + '"/><text x="' + X2(0) + '" y="' + (H2 - 6) + '" text-anchor="middle">0%</text><text x="' + lx + '" y="' + (H2 - 6) + '">' + esc(sg(lo2, 1)) + '%</text><text x="' + rx + '" y="' + (H2 - 6) + '" text-anchor="end">' + esc(sg(hi2, 1)) + '%</text>';
    R.forEach(function (t, i) { var y = 14 + i * RH;
      g2 += '<g tabindex="0"' + tip('Week of ' + t.date + ' · ' + t.sim + '% similar\n+5 sessions ' + (num(t.gold5) ? sg(t.gold5, 2) + '%' : NA) + ' · +20 sessions ' + (num(t.gold20) ? sg(t.gold20, 2) + '%' : NA) + '\nRange in 20 sessions ' + (num(t.min20) ? sg(t.min20, 1) : NA) + '% to ' + (num(t.max20) ? sg(t.max20, 1) : NA) + '%\nDescriptive, not a tested edge') + '><rect class="lab-bg" x="0" y="' + (y - 12) + '" width="' + w + '" height="' + RH + '" rx="4"/>'
        + '<text class="dim mono" x="0" y="' + (y + 4) + '">' + esc(t.date) + '</text>'
        + (num(t.min20) && num(t.max20) ? '<line class="wh" x1="' + X2(t.min20) + '" x2="' + X2(t.max20) + '" y1="' + y + '" y2="' + y + '"/>' : '')
        + (num(t.gold5) ? '<circle class="dot2" cx="' + X2(t.gold5) + '" cy="' + y + '" r="4.5"/>' : '') + (num(t.gold20) ? '<circle class="dot" cx="' + X2(t.gold20) + '" cy="' + y + '" r="5"/>' : '') + '</g>'; });
    return '<svg width="' + w + '" height="' + H2 + '" viewBox="0 0 ' + w + ' ' + H2 + '" role="img" aria-label="The closest past weeks: gold\'s worst-to-best range over the next 20 sessions, with the +5 and +20 session outcomes">' + g2 + '</svg>'
      + '<p class="an-key"><span><i class="w"></i>worst to best within 20 sessions</span><span><i class="o"></i>after 5 sessions</span><span><i class="f"></i>after 20 sessions</span><span>Descriptive, not a tested edge.</span></p>';
  }

  // 5. COT: each market's net position as a percentile of its 3-year range, with the week's change
  // the pre-registered COT study's verdict per market (council/cot.mjs edgeStatus / edgeText): said plainly, never implied by colour
  function edgeWords(m) { var st = m.edgeStatus || (m.edge && m.edge.status) || 'untested', t = m.edgeText || (m.edge && m.edge.text) || '';
    var short = st === 'tested' ? 'passed one test cell' : st === 'none' ? 'no tested edge' : 'not tested';
    t = cotPlain(t);
    return { st: st, short: short, long: t ? t.charAt(0).toUpperCase() + t.slice(1) : short.charAt(0).toUpperCase() + short.slice(1) }; }
  function edgeTag(m) { var E = edgeWords(m); return '<p class="cg-e ' + E.st + '"><span class="eg-i" aria-hidden="true">' + (E.st === 'tested' ? '✓' : E.st === 'none' ? '○' : '–') + '</span>' + esc(E.short) + '</p>'; }
  function cotGauges(c) {
    if (!c || !c.markets) return '<p class="empty">No COT data yet.</p>';
    return c.markets.map(function (m) {
      if (m.missing || !num(m.pct)) return '<div class="cg"><div class="cg-h"><b>' + esc(m.name) + '</b><small>' + esc(m.who || '') + '</small><span class="ch">n/a</span></div><p class="empty" style="margin:6px 0 0">No data this week.</p>' + edgeTag(m) + '</div>';
      var ch = num(m.chg1) ? +m.chg1 : null, ar = ch == null ? '' : ch > 0 ? '▲ ' : ch < 0 ? '▼ ' : '■ ', zone = m.pct >= 90 ? 'crowded long' : m.pct <= 10 ? 'crowded short' : 'mid-range';
      return '<div class="cg" tabindex="0"' + tip(m.name + ' · ' + (m.who || '') + '\nNet ' + k1(m.net) + ' contracts · ' + ord(m.pct) + ' percentile of 3 years (' + zone + ')\nWeek ' + (ch == null ? NA : k1(ch)) + (num(m.z) ? ' (' + cotZ(m.z) + ')' : '') + ' · 4 weeks ' + k1(m.chg4) + '\nPositions as of ' + (m.asOf || NA) + '\n' + edgeWords(m).long) + '>'
        + '<div class="cg-h"><b>' + esc(m.name) + '</b><small>' + esc(m.who || '') + ' · net ' + esc(k1(m.net)) + '</small><span class="ch">' + (ch == null ? NA : ar + esc(k1(ch))) + '<small>on the week</small></span></div>'
        + '<div class="cg-g" role="img" aria-label="' + ord(m.pct) + ' percentile"><i class="lo"></i><i class="hi"></i><s style="left:' + Math.max(1, Math.min(99, m.pct)) + '%"></s></div>'
        + '<div class="cg-l" aria-hidden="true"><span>0 short</span><b>' + ord(m.pct) + ' percentile</b><span>100 long</span></div>' + edgeTag(m) + '</div>';
    }).join('');
  }

  // 6. the calls' track record over time: running share that came true vs the mean stated chance (an empty state until scored)
  function hitRateSvg(R, firstDue, w) {
    var W = R && R.weekly || [], H = 196, x0 = 40, x1 = w - 12, top = 12, bot = H - 30, Y = function (p) { return top + (1 - p) * (bot - top); }, g = '';
    [0, 0.5, 1].forEach(function (t) { g += '<line class="gl" x1="' + x0 + '" x2="' + x1 + '" y1="' + Y(t) + '" y2="' + Y(t) + '"/><text x="' + (x0 - 6) + '" y="' + (Y(t) + 4) + '" text-anchor="end">' + (t * 100) + '%</text>'; });
    if (!W.length) { g += '<text class="ink" x="' + ((x0 + x1) / 2) + '" y="' + (Y(0.62)) + '" text-anchor="middle">No calls scored yet</text><text x="' + ((x0 + x1) / 2) + '" y="' + (Y(0.62) + 18) + '" text-anchor="middle">' + esc((R && R.open ? R.open + ' on the record' : 'None on the record') + (firstDue ? '; the first is due ' + firstDue : '')) + '</text>';
      return '<svg width="' + w + '" height="' + H + '" viewBox="0 0 ' + w + ' ' + H + '" role="img" aria-label="Track record over time: no calls scored yet">' + g + '</svg>'; }
    var X = function (i) { return W.length === 1 ? (x0 + x1) / 2 : x0 + 26 + i / (W.length - 1) * (x1 - x0 - 52); }, path = function (k) { return W.map(function (r, i) { return (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(r[k]).toFixed(1); }).join(''); };
    var cw = (x1 - x0) / Math.max(1, W.length), bw = Math.max(8, Math.min(34, cw * 0.42));
    // 6 Dec 2026: each due week as a bar (its own share that came true, how many calls under it) behind the running line
    W.forEach(function (r, i) { if (!num(r.hit)) return; g += '<rect class="wk" x="' + (X(i) - bw / 2).toFixed(1) + '" y="' + Y(r.hit).toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + Math.max(1, bot - Y(r.hit)).toFixed(1) + '" rx="2"/>'
      + (r.n ? '<text class="wkn" x="' + X(i).toFixed(1) + '" y="' + (bot - 5) + '" text-anchor="middle">' + r.n + '</text>' : ''); });
    g += '<path class="ln2" d="' + path('cumExpected') + '"/><path class="ln" d="' + path('cumHit') + '"/>';
    W.forEach(function (r, i) { g += '<circle class="dot" cx="' + X(i) + '" cy="' + Y(r.cumHit) + '" r="4"/><rect class="hc"' + tip('Due week of ' + r.week + '\n' + r.n + ' scored that week: ' + pct(r.hit) + ' came true, against ' + pct(r.expected) + ' his chances implied\nRunning: ' + pct(r.cumHit) + ' of ' + r.cumN + ', against ' + pct(r.cumExpected) + ' implied') + ' x="' + (X(i) - cw / 2) + '" y="' + top + '" width="' + cw + '" height="' + (bot - top) + '"/>'; });
    var wd = function (d) { var t = new Date(d + 'T12:00:00Z'); return isNaN(t) ? d : t.getUTCDate() + ' ' + MONS[t.getUTCMonth()]; };
    if (W.length <= 8 && cw >= 56) W.forEach(function (r, i) { g += '<text x="' + X(i).toFixed(1) + '" y="' + (H - 10) + '" text-anchor="middle">' + esc(wd(r.week)) + '</text>'; });
    else g += '<text x="' + X(0) + '" y="' + (H - 10) + '"' + (W.length > 1 ? '' : ' text-anchor="middle"') + '>' + esc(wd(W[0].week)) + '</text>' + (W.length > 1 ? '<text x="' + X(W.length - 1) + '" y="' + (H - 10) + '" text-anchor="end">' + esc(wd(W[W.length - 1].week)) + '</text>' : '');
    var Lr = W[W.length - 1];
    return '<svg width="' + w + '" height="' + H + '" viewBox="0 0 ' + w + ' ' + H + '" role="img" aria-label="Running share of calls that came true, ' + pct(Lr.cumHit) + ' of ' + Lr.cumN + ', against ' + pct(Lr.cumExpected) + ' expected">' + g + '</svg>'
      + '<p class="an-key"><span><i></i>came true (running)</span><span><i class="d"></i>expected: his average stated chance</span><span><i class="b"></i>each week\'s own share (the number: calls scored)</span><span>Weeks are the calls\' due weeks.</span></p>';
  }
  // 1b. the next release (council/playbook.mjs → veteran.json.events): countdown in UTC and local time, what is expected, the
  // hot / in-line / cool table, past releases as a strip of dots, his dated call; detail folded. n/a where a field is missing.
  var NX = null, MONS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], WDS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  var utcWhen = function (iso) { var d = new Date(iso); return WDS[d.getUTCDay()] + ' ' + d.getUTCDate() + ' ' + MONS[d.getUTCMonth()] + ', ' + String(d.getUTCHours()).padStart(2, '0') + ':' + String(d.getUTCMinutes()).padStart(2, '0') + ' UTC'; };
  var locWhen = function (iso) { try { return new Date(iso).toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZoneName: 'short' }); } catch (e) { return when(iso); } };
  function cdText(iso) { var ms = Date.parse(iso) - Date.now(); if (!isFinite(ms)) return NA; if (ms <= 0) return 'released ' + ago(iso);
    var m = Math.max(1, Math.round(ms / 60000)), d = Math.floor(m / 1440), h = Math.floor((m % 1440) / 60), mm = m % 60; return 'in ' + (d ? d + ' d ' : '') + (d || h ? h + ' h ' : '') + mm + ' min'; }
  var pc2 = function (x) { return !num(x) ? NA : (x > 0 ? '+' : x < 0 ? '−' : '') + Math.abs(+x).toFixed(2) + '%'; };
  var numOf = function (x) { var m = /(-?\d+(?:\.\d+)?)/.exec(String(x == null ? '' : x)); return m ? +m[1] : null; };
  // the expectation scale: one row per number (consensus, the forecast cluster, previous) on one axis, the hot / cool bands behind
  function expScale(e, w) {
    var x0 = e.expectations[0] || {}, B = e.bands || {}, rows = [];
    var um = /-?\d+(?:\.\d+)?\s*([%KMBT]|bp)?/i.exec(String(x0.consensus || x0.previous || '')), U = um && um[1] ? um[1] : '', uv = function (v) { return v + U; };
    (x0.cluster && x0.cluster.length ? x0.cluster : num(numOf(x0.consensus)) ? [{ label: 'Calendar consensus', value: numOf(x0.consensus) }] : []).forEach(function (c, i) { rows.push({ l: c.label, v: +c.value, cls: i === 0 ? 'mk' : i === 1 ? 'mk2' : 'mk3' }); });
    if (num(numOf(x0.previous))) rows.push({ l: 'Previous print', v: numOf(x0.previous), cls: 'mk3' });
    if (!rows.length) return '<p class="empty">No expectation captured: n/a.</p>';
    var vals = rows.map(function (r) { return r.v; }).concat([B.cool, B.hot].filter(num)), lo = Math.min.apply(null, vals), hi = Math.max.apply(null, vals), pad = Math.max(0.05, (hi - lo) * 0.25); lo -= pad; hi += pad;
    var L = 8, R = w - 8, RH = 34, top = 6, H = top + rows.length * RH + 30, X = function (v) { return L + (v - lo) / (hi - lo) * (R - L); }, g = '', bot = top + rows.length * RH;
    if (num(B.cool)) g += '<rect class="z-cool" x="' + L + '" y="' + top + '" width="' + (X(B.cool) - L) + '" height="' + (bot - top) + '"/>';
    if (num(B.hot)) g += '<rect class="z-hot" x="' + X(B.hot) + '" y="' + top + '" width="' + (R - X(B.hot)) + '" height="' + (bot - top) + '"/>';
    if (num(B.cool) && num(B.hot)) g += '<rect class="z-in" x="' + X(B.cool) + '" y="' + top + '" width="' + (X(B.hot) - X(B.cool)) + '" height="' + (bot - top) + '"/>';
    var short = function (l) { l = l.replace(/ \(.*$/, ''); return w >= 520 ? l : l.replace('Calendar consensus', 'Consensus').replace('Veteran batch pilot forecast', 'Batch pilot').replace('Cleveland Fed core nowcast', 'Cleveland nowcast').replace('Previous print', 'Previous'); };
    rows.forEach(function (r, i) { var y = top + i * RH + 24, x = X(r.v), tw = short(r.l).length * 6.6 + 12, right = x + tw > R ? true : x - tw < L ? false : x > (L + R) / 2;
      g += '<g tabindex="0"' + tip(r.l + '\n' + uv(r.v)) + '><rect class="lab-bg" x="' + L + '" y="' + (top + i * RH) + '" width="' + (R - L) + '" height="' + RH + '"/><circle class="' + r.cls + '" cx="' + x.toFixed(1) + '" cy="' + y + '" r="6"/>'
        + '<text class="dim" x="' + (right ? x - 10 : x + 10).toFixed(1) + '" y="' + (y - 9) + '"' + (right ? ' text-anchor="end"' : '') + '>' + esc(short(r.l)) + '</text><text class="ink mono" x="' + (right ? x - 10 : x + 10).toFixed(1) + '" y="' + (y + 5) + '"' + (right ? ' text-anchor="end"' : '') + '>' + esc(uv(r.v)) + '</text></g>'; });
    var ax = bot + 16;
    if (num(B.cool)) g += '<text x="' + (X(B.cool) - 4) + '" y="' + ax + '" text-anchor="end">≤ ' + esc(uv(B.cool)) + ' cool</text>';
    if (num(B.hot)) g += '<text x="' + (X(B.hot) + 4) + '" y="' + ax + '">hot ≥ ' + esc(uv(B.hot)) + '</text>';
    if (num(B.cool) && num(B.hot) && X(B.hot) - X(B.cool) > 70) g += '<text x="' + ((X(B.cool) + X(B.hot)) / 2) + '" y="' + (ax + 14) + '" text-anchor="middle">in line</text>';
    return '<svg width="' + w + '" height="' + (H + 6) + '" viewBox="0 0 ' + w + ' ' + (H + 6) + '" role="img" aria-label="' + esc(rows.map(function (r) { return r.l + ' ' + uv(r.v); }).join('; ')) + '">' + g + '</svg>';
  }
  // past releases: gold's first hour on each, one lane per dollar read, the median marked; dots coloured by direction with the word in the key
  function stripSvg(st, w) {
    var F = st.firstHour, lanes = [['hot', 'Hot read', 'dollar up ≥ 0.05% in 5 min'], ['inline', 'In line', 'dollar within ±0.05%'], ['cool', 'Cool read', 'dollar down ≥ 0.05% in 5 min']];
    var CL = 1.5, L = 10, R = w - 10, LH = 58, top = 4, X = function (v) { return L + (Math.max(-CL, Math.min(CL, v)) + CL) / (2 * CL) * (R - L); }, g = '', H = top + lanes.length * LH + 26;
    [-1.5, -1, -0.5, 0, 0.5, 1, 1.5].forEach(function (t) { var narrow = w < 480; if (narrow && Math.abs(t) === 0.5) return; g += '<line class="' + (t ? 'gl' : 'zero') + '" x1="' + X(t) + '" x2="' + X(t) + '" y1="' + top + '" y2="' + (top + lanes.length * LH) + '"/>';
      if (!(narrow && Math.abs(t) === CL)) g += '<text x="' + X(t) + '" y="' + (H - 8) + '" text-anchor="' + (t === -CL ? 'start' : t === CL ? 'end' : 'middle') + '">' + (t > 0 ? '+' : t < 0 ? '−' : '') + Math.abs(t) + '%</text>'; });
    lanes.forEach(function (ln, i) { var c = F[ln[0]] || { n: 0, pts: [] }, y0 = top + i * LH, yc = y0 + 38;
      g += '<rect class="lane" x="' + L + '" y="' + (y0 + 26) + '" width="' + (R - L) + '" height="24" rx="4"/>';
      g += '<text class="ink" x="' + L + '" y="' + (y0 + 16) + '">' + esc(ln[1]) + (w >= 560 ? '<tspan class="dim"> · ' + esc(ln[2]) + '</tspan>' : '') + '</text>';
      g += '<text class="mono" x="' + R + '" y="' + (y0 + 16) + '" text-anchor="end">' + (c.n ? 'n ' + c.n + ' · med ' + esc(pc2(c.median)) + ' · up ' + pct(c.up) : 'n 0') + '</text>';
      (c.pts || []).forEach(function (p, k) { var v = p[1], jy = yc + ((k * 7) % 5 - 2) * 3; g += '<circle class="' + (v > 0 ? 'pu' : v < 0 ? 'pd' : 'pz') + '" cx="' + X(v).toFixed(1) + '" cy="' + jy + '" r="4.5"' + tip(p[0] + ' · ' + ln[1] + '\nGold ' + pc2(v) + ' in the first hour' + (Math.abs(v) > CL ? ' (beyond the ±' + CL + '% axis)' : '')) + '/>'; });
      if (c.n) g += '<line class="med" x1="' + X(c.median) + '" x2="' + X(c.median) + '" y1="' + (y0 + 24) + '" y2="' + (y0 + 52) + '"' + tip(ln[1] + ': median ' + pc2(c.median) + ', up ' + pct(c.up) + ' of ' + c.n) + '/>'; });
    return '<svg width="' + w + '" height="' + H + '" viewBox="0 0 ' + w + ' ' + H + '" role="img" aria-label="Gold in the first hour after past ' + esc(st.type) + ' releases, by the dollar\'s first read: ' + lanes.map(function (ln) { var c = F[ln[0]] || {}; return ln[1] + ' n ' + (c.n || 0) + ', median ' + pc2(c.median) + ', up ' + pct(c.up); }).join('; ') + '">' + g + '</svg>'
      + '<p class="nx-key"><span><i class="u"></i>gold up that hour</span><span><i class="d"></i>gold down</span><span><i class="m"></i>median</span><span>Moves beyond ±' + CL + '% sit on the edge.</span></p>';
  }
  var dirCls = function (t) { return /^Up/.test(t) ? 'up' : /^Down/.test(t) ? 'dn' : ''; };
  function cellRow(c) { return c && c.n ? '<td class="num">' + c.n + '</td><td class="num">' + pc2(c.median) + '</td><td class="num">' + pct(c.up) + '</td>' : '<td>0</td><td>' + NA + '</td><td>' + NA + '</td>'; }
  function splitTable(head, obj, names) { return '<table class="vt"><thead><tr><th>' + esc(head) + '</th><th>n</th><th>median</th><th>up</th></tr></thead><tbody>' + names.map(function (nm) { return '<tr><td>' + esc(nm[1]) + '</td>' + cellRow(obj && obj[nm[0]]) + '</tr>'; }).join('') + '</tbody></table>'; }
  // 19 Nov 2026: the owner's briefs, research maps and news register, their own conditions checked on today's data
  // (council/research-watch.mjs → veteran.json research); display only
  // 6 Dec 2026: this section printed its documents by file name ("Source: gold-market-brief-2026-11-07.md (2026-11-07)") and kept the
  // council's ISO dates ("as of 2026-12-01", "Survey of Market Expectations, 2026-09"); a document now reads by its title and date
  // ("Source: your gold market brief of 7 Nov") and every line goes through dIso, noPath and resYm
  var RES_AC = { boj: 'BoJ', ecb: 'ECB', fed: 'Fed', nyfed: 'NY Fed', fomc: 'FOMC', cpi: 'CPI', ppi: 'PPI', pce: 'PCE', nfp: 'NFP', us: 'US', uk: 'UK', cot: 'COT', etf: 'ETF', pboc: 'PBoC', gdp: 'GDP', ism: 'ISM', japan: 'Japan', china: 'China', europe: 'Europe', euro: 'euro' };
  function resDoc(t) { t = String(t == null ? '' : t); var m = /^([\w-]+?)(?:[-_](\d{4}-\d{2}(?:-\d{2})?))?\.(?:md|json|txt|pdf|csv)$/.exec(t.trim()); if (!m) return dIso(t);
    var nm = m[1].split(/[-_]+/).map(function (w) { return RES_AC[w.toLowerCase()] || w.toLowerCase(); }).join(' ');
    return 'your ' + nm + (m[2] ? ' of ' + resYm(dIso(m[2])) : ''); }
  var resYm = function (t) { return String(t).replace(/\b(20[2-9]\d)-(0[1-9]|1[0-2])\b(?!-\d)/g, function (x, y, mo) { return ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][+mo - 1] + ' ' + y; }); };
  var resT = function (t) { return resYm(dIso(noPath(t))); };
  function renderResearch(v) {
    var R = v && v.research, sec = $('c-res'), it = (R && R.items) || [];
    if (!it.length) { sec.hidden = true; return; } sec.hidden = false;
    var lead = it.filter(function (x) { return x.k === 'gold'; })[0] || it[0];
    $('res-sub').textContent = it.length + ' of your documents read against today\'s data';
    $('res-take').innerHTML = esc(resT(lead.text));
    $('res-list').innerHTML = it.map(function (x) {
      var h = '<li><details class="res-d"><summary>' + esc(resT(x.text)) + '</summary><div class="res-b">';
      if (x.checks) h += '<br><small>' + x.checks.map(function (c) { return esc(resT(c.text)) + ' → ' + esc(c.ok); }).join(' · ') + '</small>'
        + (x.weaken ? '<br><small>What would weaken it (the brief): ' + esc(resT(x.weaken)) + '</small>' : '');
      if (x.readings) h += '<br><small>' + x.readings.map(function (c) { return esc(resT(c.text)) + (c.on ? ' (flagged)' : ''); }).join(' · ') + '</small>' + (x.caution ? '<br><small>' + esc(resT(x.caution)) + '</small>' : '');
      if (x.watch) h += '<br><small>' + esc(resT(x.watch)) + '</small>';
      if (x.caveat) h += '<br><small>' + esc(resT(x.caveat)) + '</small>';
      return h + '<br><small class="res-doc">Source: ' + esc(resDoc(x.doc)) + (x.also ? ', ' + esc(resDoc(x.also)) : '') + (x.asOf && !/\d{4}-\d{2}/.test(x.doc) ? ' (' + esc(resYm(dIso(x.asOf))) + ')' : '') + '</small></div></details></li>'; }).join('');
    $('res-note').textContent = R.label + (R.register ? ' Your news-trading register (' + R.register.n + ' hypotheses) is shown on each release it covers.' : '');
  }
  // 19 Nov 2026: the two daily reports (macro/daily-report.json, council/daily-report.mjs); display only
  var DR = null, DRK = 'world', DRD = 0, DRB = null;
  // the summary lives on the site's server (api/daily.js), not in council-data; asked once per load
  function loadBrief() { fetch('/api/daily?brief=1', { credentials: 'same-origin', cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) { DRB = j && j.brief ? j : null; if (DR) renderDaily(DR); }).catch(function () {}); }
  try { DRK = localStorage.getItem('mdDaily') === 'markets' ? 'markets' : 'world'; } catch (e) {}
  // 6 Dec 2026: news feeds hand over headlines with HTML entities still in them ("Huang&#x2019;s"); decode them to plain text
  // before esc() so the reader sees the character, not the code
  var deEnt = function (t) { return String(t == null ? '' : t).replace(/&#x([0-9a-f]{1,6});/gi, function (m, h) { var c = parseInt(h, 16); return c > 0 && c < 0x110000 ? String.fromCodePoint(c) : m; })
    .replace(/&#(\d{1,7});/g, function (m, n) { var c = +n; return c > 0 && c < 0x110000 ? String.fromCodePoint(c) : m; }).replace(/&(quot|apos|lt|gt|nbsp|amp);/g, function (m, k) { return { quot: '"', apos: "'", lt: '<', gt: '>', nbsp: ' ', amp: '&' }[k]; }); };
  // 6 Dec 2026: a report written before the writer kept the macro headlines first (council/daily-report.mjs) still listed a CEO's
  // hearing among "What happened". The page applies the same rule to the wire's lines: when two or more touch rates, prices, the
  // dollar, gold or the economy (MD_MACRO, the writer's own words), the others are left out. Central-bank and release lines are kept
  var DR_WIRE = /^(Financial Times|FT|CNBC|MarketWatch|BBC|Guardian|FXStreet|Reuters|Bloomberg|[a-z0-9-]+(?:\.[a-z0-9-]+)+): /i;
  var drMacroOnly = function (lines) {
    var L = (lines || []).map(String), w = L.filter(function (l) { return DR_WIRE.test(l); }), hot = w.filter(function (l) { return MD_MACRO.test(l.replace(DR_WIRE, '')); });
    return hot.length >= 2 ? L.filter(function (l) { return !DR_WIRE.test(l) || MD_MACRO.test(l.replace(DR_WIRE, '')); }) : L;
  };
  // 23 Dec 2026: a report of another day (an older one picked, or today's not written yet) says that day, not "today"
  function drDay(t, old) { t = String(t == null ? '' : t); return old ? t.replace(/^Today, /, '').replace(/\bToday: /g, 'That day: ') : t; }
  function renderDaily(D) {
    DR = D; var card = $('c-daily'), reps = (D && D.reports) || [], now = Date.now();
    reps = reps.filter(function (r) { return r && r.world && r.markets && Date.parse(r.publishAt) <= now + 30 * 60e3; });
    if (!reps.length) { card.hidden = true; return; } card.hidden = false; if (DRD >= reps.length) DRD = 0;
    var r = reps[DRD], rep = r[DRK], d = new Date(Date.parse(r.publishAt)), old = !!r.day && r.day !== new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/London' }).format(new Date());
    $('dr-sub').textContent = 'published ' + d.toLocaleDateString('en-GB', { timeZone: 'Europe/London', weekday: 'short', day: 'numeric', month: 'short' }) + ', 06:30 London' + (old && DRD === 0 ? ' · the newest one, not today\'s' : '');
    $('dr-day').innerHTML = reps.map(function (x, i) { return '<option value="' + i + '"' + (i === DRD ? ' selected' : '') + '>' + esc(new Date(Date.parse(x.publishAt)).toLocaleDateString('en-GB', { timeZone: 'Europe/London', weekday: 'short', day: 'numeric', month: 'short' })) + (i === 0 ? ' (latest)' : '') + '</option>'; }).join('');
    document.querySelectorAll('#dr-tabs [data-dr]').forEach(function (b) { var on = b.dataset.dr === DRK; b.setAttribute('aria-selected', on); if (on) b.removeAttribute('tabindex'); else b.setAttribute('tabindex', '-1'); });
    $('dr-body').setAttribute('aria-labelledby', 'dr-t-' + DRK);
    $('dr-lead').textContent = drDay(deEnt(rep.lead), old);
    var B = DRB && DRB.brief && DRB.day === r.day ? DRB.brief : null, ai = B ? B[DRK] : null, hd = B && typeof B.headline === 'string' ? B.headline : '', pts = B && Array.isArray(B.points) ? B.points.filter(function (x) { return typeof x === 'string' && x; }).slice(0, 5) : [];
    $('dr-ai').hidden = !(ai || hd || pts.length); $('dr-ai-t').textContent = ai || ''; $('dr-ai-h').textContent = hd; $('dr-ai-h').hidden = !hd;
    var ul = $('dr-ai-l'); ul.textContent = ''; pts.forEach(function (x) { var li = document.createElement('li'); li.textContent = x; ul.appendChild(li); }); ul.hidden = !pts.length;
    // 6 Dec 2026: the first three sections (the picture, what happened, today) stay in view; the rest fold under one summary that
    // says what is in it (on a phone the whole report ran to about 2,500 px); the fold keeps its state across tabs and days
    var SEC = (rep.sections || []).map(function (s) { return { h: drDay(s.h, old), lines: s.lines }; }), secH = function (s) { return '<div class="dr-sec"><h4 role="heading" aria-level="3">' + esc(deEnt(s.h)) + '</h4><ul>' + (/^What happened/.test(s.h || '') ? drMacroOnly(s.lines) : (s.lines || [])).map(function (l) { return '<li>' + esc(mdPlain(dIso(deEnt(l)))) + '</li>'; }).join('') + '</ul></div>'; };
    var keep = SEC.length > 4 ? 3 : SEC.length, rest = SEC.slice(keep), nL = rest.reduce(function (n, s) { return n + (s.lines || []).length; }, 0);
    $('dr-body').innerHTML = SEC.slice(0, keep).map(secH).join('');
    $('dr-more').hidden = !rest.length; $('dr-more-b').innerHTML = rest.map(secH).join('');
    $('dr-more-s').textContent = rest.length ? rest.map(function (s) { return s.h; }).join(' · ') + ' · ' + nL + ' lines' : '';
    $('dr-note').textContent = (r.note || '') + (r.builtAt ? ' Built ' + new Date(Date.parse(r.builtAt)).toLocaleTimeString('en-GB', { timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit' }) + ' London.' : '');
  }
  $('dr-tabs').addEventListener('click', function (e) { var b = e.target.closest('button[data-dr]'); if (!b) return; DRK = b.dataset.dr; try { localStorage.setItem('mdDaily', DRK); } catch (x) {} renderDaily(DR); });
  $('dr-tabs').addEventListener('keydown', function (e) { if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return; DRK = DRK === 'world' ? 'markets' : 'world'; renderDaily(DR); var b = document.querySelector('#dr-tabs [aria-selected="true"]'); if (b) b.focus(); });
  $('dr-day').addEventListener('change', function () { DRD = +this.value || 0; renderDaily(DR); });
  // 19 Nov 2026: the Red folder study (macro/redfolder.json, council/redfolder.mjs); display only
  var RF = null, RFK = null;
  // 6 Dec 2026: the release table printed "▼ -0.24%" and "vs consensus -12k" with a hyphen, "vs consensus 0" for a print on the
  // consensus, and "n/a" 36 times in the minutes column for releases before the minute data begins. Negatives now carry a real minus
  // sign (rfN), a print on the consensus says "on consensus", and the minutes cell reads "no minute data" in the faint ink
  var rfN = function (x) { return x < 0 ? '\u2212' + String(x).replace(/^-/, '') : String(x); };
  function rfPct(x, sign) { if (x == null) return NA; return (sign && x > 0 ? '+' : '') + rfN(x) + '%'; }
  function rfMove(x) { if (x == null) return '<span>' + NA + '</span>'; return '<span class="' + (x > 0 ? 'up' : x < 0 ? 'dn' : '') + '">' + (x > 0 ? '▲ +' : x < 0 ? '▼ ' : '') + rfN(x) + '%</span>'; }
  function rfVal(f, x) { if (x == null) return NA; return f.unit === 'k' ? (x > 0 ? '+' : '') + rfN(x) + 'k' : rfN(x) + (f.unit === '' ? '' : '%'); }
  // 6 Dec 2026: an expected figure the council has no record of read "n/a" between the printed and prior values ("4% · n/a · 4%");
  // it now says "none on file" in the faint ink, as the table's caption explains which years have a consensus
  function rfSur(f) { if (f.surprise == null) return ''; return '<small>' + (+f.surprise === 0 ? 'on consensus' : 'vs consensus ' + (f.surprise > 0 ? '+' : '') + rfN(f.surprise) + (f.unit === 'k' ? 'k' : '')) + '</small>'; }
  // 6 Dec 2026: gold's move on every past release day as one bar each, oldest left, with the typical (median) size either way:
  // the number the card's action asks for ("compare gold's usual move on a surprise with your stop"), seen before the table
  function rfChart(S, w) {
    var rows = (S.rows || []).filter(function (r) { return num(r.goldDay); }).slice().reverse(); if (rows.length < 6) return '';
    var v = rows.map(function (r) { return +r.goldDay; }), ab = v.map(Math.abs).sort(function (a, b) { return a - b; }), med = ab[Math.floor(ab.length / 2)], mx = Math.max(ab[ab.length - 1], med * 2, 0.5);
    var H = 170, L = 44, Rr = w - 8, top = 10, bot = H - 26, mid = (top + bot) / 2, sc = (mid - top) / mx, step = (Rr - L) / rows.length, bw = Math.max(1.5, Math.min(9, step * 0.7)), g = '';
    var Y = function (x) { return mid - x * sc; }, f1 = function (x) { return (x > 0 ? '+' : x < 0 ? '−' : '') + Math.abs(x).toFixed(1) + '%'; };
    g += '<rect class="rf-band" x="' + L + '" y="' + Y(med).toFixed(1) + '" width="' + (Rr - L) + '" height="' + (2 * med * sc).toFixed(1) + '"/><line class="gl" x1="' + L + '" x2="' + Rr + '" y1="' + mid + '" y2="' + mid + '"/>';
    [mx, -mx].forEach(function (t) { g += '<text x="' + (L - 6) + '" y="' + (Y(t) + 4).toFixed(1) + '" text-anchor="end">' + f1(t) + '</text>'; });
    g += '<text x="' + (L - 6) + '" y="' + (mid + 4) + '" text-anchor="end">0</text>';
    rows.forEach(function (r, i) { var x = +r.goldDay, cx = L + i * step + (step - bw) / 2, h = Math.max(1, Math.abs(x) * sc);
      g += '<rect class="' + (x >= 0 ? 'up' : 'dn') + '" x="' + cx.toFixed(1) + '" y="' + (x >= 0 ? mid - h : mid).toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + h.toFixed(1) + '"' + tip(r.day + '\nGold ' + f1(x) + ' on the day' + (num(r.usdDay) ? ', dollar ' + f1(+r.usdDay) : '')) + '/>'; });
    g += '<text x="' + L + '" y="' + (H - 6) + '">' + esc(rows[0].day.slice(0, 7)) + '</text><text x="' + Rr + '" y="' + (H - 6) + '" text-anchor="end">' + esc(rows[rows.length - 1].day.slice(0, 7)) + '</text>';
    var up = v.filter(function (x) { return x > 0; }).length;
    return '<h4 class="vz-h">Gold on each ' + esc(S.name) + ' day <small>' + rows.length + ' releases · typical move ±' + med.toFixed(1) + '% (median) · up on ' + up + ' of ' + rows.length + '</small></h4>'
      + '<svg width="' + w + '" height="' + H + '" viewBox="0 0 ' + w + ' ' + H + '" role="img" aria-label="' + esc('Gold on each ' + S.name + ' release day, ' + rows.length + ' releases: typical move ' + med.toFixed(1) + '% either way, largest ' + ab[ab.length - 1].toFixed(1) + '%, up on ' + up) + '">' + g + '</svg>'
      + '<p class="an-key"><span><i class="b"></i>the shaded band: a typical release day either way</span><span>If your stop is inside the band, a normal ' + esc(S.name) + ' day can reach it.</span></p>';
  }
  // 6 Dec 2026: the folded card and a first visit follow the soonest release of any kind (the Fed decision on Wednesday came after
  // "Next: CPI Thu" because CPI is the first tab); a tab the member picked is kept
  function rfSoonest(R, now) { var best = null, bt = Infinity; ((R && R.types) || []).forEach(function (k) { var n = R.study[k] && R.study[k].next, t = n && Date.parse(n.at); if (t && t > now - 3600e3 && t < bt) { bt = t; best = k; } }); return best; }
  function renderRed(R) {
    RF = R; var sec = $('c-red'), types = (R && R.types) || [];
    if (!types.length) { sec.hidden = true; return; } sec.hidden = false;
    var soon = rfSoonest(R, Date.now());
    try { RFK = RFK || localStorage.getItem('mdRed'); } catch (e) {} if (types.indexOf(RFK) < 0) RFK = soon || types[0];
    $('rf-tabs').innerHTML = types.map(function (k) { var on = k === RFK; return '<button type="button" role="tab" data-rf="' + esc(k) + '" aria-selected="' + on + '"' + (on ? '' : ' tabindex="-1"') + '>' + esc(R.study[k].name) + '</button>'; }).join('');
    var rt = $('rf-tabs'), rb = rt.querySelector('[aria-selected="true"]'); if (rb && rt.scrollWidth > rt.clientWidth) rt.scrollLeft = Math.max(0, rb.offsetLeft - rt.offsetLeft - 24);
    var S = R.study[RFK], nx = S.next;
    $('rf-next').innerHTML = nx ? '<span class="lab">Next ' + esc(S.name) + '</span><b>' + esc(utcWhen(nx.at)) + '</b> <small>(' + esc(cdText(nx.at)) + ' · your time ' + esc(locWhen(nx.at)) + ')</small><br>'
        + nx.items.map(function (i) { return esc(i.name) + ': expected <b>' + esc(i.exp || NA) + '</b>, previous ' + esc(i.prev || NA); }).join(' · ')
        + (nx.fromSchedule ? '<br><small>Date from the council\'s release calendar; the consensus appears once the week\'s calendar lists it.</small>' : '')
      : '<span class="lab">Next ' + esc(S.name) + '</span>Not on the calendar yet.';
    $('rf-prep').innerHTML = (S.prep || []).map(function (l) { return '<li>' + esc(l) + '</li>'; }).join('');
    var head = '<thead><tr><th>Release</th>' + S.fields.map(function (f) { return '<th>' + esc(f.name) + '<small>printed · expected · prior</small></th>'; }).join('') + '<th>Gold, day</th><th>Dollar, day</th><th>Gold, first 5 / 60 min</th></tr></thead>';
    var body = (S.rows || []).map(function (r, ri) {
      return '<tr' + (ri >= 18 ? ' class="rf-x rf-y"' : ri >= 6 ? ' class="rf-x"' : '') + '><td><b>' + esc(r.day) + '</b></td>' + r.fields.map(function (f) {
          var sur = rfSur(f);
          return '<td data-l="' + esc(f.name) + '"><b>' + esc(rfVal(f, f.actual)) + '</b> · ' + (f.exp ? esc(f.exp) : f.model != null ? esc(f.model + '% (model)') : '<span class="rf-nd" title="No consensus on file for this release">none on file</span>') + ' · ' + esc(rfVal(f, f.prev)) + sur + (f.revision != null ? '<small>prior two months revised ' + (f.revision > 0 ? '+' : '') + rfN(f.revision) + 'k</small>' : '') + (f.actSrc === 'first print' ? '<small>first print</small>' : '') + '</td>'; }).join('')
        + '<td data-l="Gold, day">' + rfMove(r.goldDay) + '</td><td data-l="Dollar, day">' + rfMove(r.usdDay) + '</td>'
        + '<td data-l="Gold, first 5 / 60 min">' + (r.react ? rfPct(r.react.g5 == null ? null : +r.react.g5.toFixed(2), true) + ' / ' + rfPct(r.react.g60 == null ? null : +r.react.g60.toFixed(2), true) : '<small class="rf-nd">no minute data</small>') + '</td></tr>'; }).join('');
    var eb = S.expBasis, cap = eb ? '<caption>Expected: ' + [eb.hist ? eb.hist + ' releases from ' + esc(eb.histSrc) + ' (2018 to April 2025)' : '', eb.captured ? eb.captured + ' captured by the council before the release (from November 2026)' : '', eb.model ? eb.model + ' from the Cleveland Fed model (a model, not a consensus)' : ''].filter(Boolean).join('; ') + (eb.hist || eb.captured ? '. A calendar consensus, not a verified survey; none on file between April 2025 and November 2026.' : 'none on file.') + '</caption>' : '';
    $('rf-table').innerHTML = cap + head + '<tbody>' + body + '</tbody>';
    draw('rf-ch', function (w) { return rfChart(S, w); });
    $('rf-all').hidden = (S.rows || []).length <= 6; $('rf-all').textContent = 'Show all ' + (S.rows || []).length + ' releases'; $('rf-all').classList.toggle('rf-more', (S.rows || []).length > 18); $('c-red').classList.remove('rf-open');
    $('rf-note').textContent = R.label + ' ' + R.sources;
    var SN = soon && R.study[soon], sx = SN && SN.next;   // the folded line names the soonest release of any kind, not the open tab's
    $('one-s-red') && ($('one-s-red').innerHTML = sx ? 'Next: <b>' + esc(SN.name) + '</b> ' + esc(utcWhen(sx.at)) : nx ? 'Next: <b>' + esc(S.name) + '</b> ' + esc(utcWhen(nx.at)) : esc(S.name));
  }
  $('rf-all').addEventListener('click', function () { $('c-red').classList.add('rf-open'); this.hidden = true; });
  $('rf-tabs').addEventListener('click', function (e) { var b = e.target.closest('button[data-rf]'); if (!b) return; RFK = b.dataset.rf; try { localStorage.setItem('mdRed', RFK); } catch (x) {} renderRed(RF); });
  $('rf-tabs').addEventListener('keydown', function (e) { if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return; var t = (RF && RF.types) || [], i = t.indexOf(RFK); RFK = t[(i + (e.key === 'ArrowRight' ? 1 : t.length - 1)) % t.length]; renderRed(RF); var b = document.querySelector('#rf-tabs [aria-selected="true"]'); if (b) b.focus(); });
  // 20 Nov 2026: the Week ahead plan (macro/week-ahead.json, council/week-ahead.mjs); display only
  var WA_DAY = function (ymd) { var d = new Date(ymd + 'T12:00:00Z'); return d.getUTCDate() + ' ' + MONS[d.getUTCMonth()]; };
  var WA_V = { pass: 'Passed its test', fail: 'Tested: failed', inc: 'Inconclusive' };
  // a study link stays on this site: a page of the site and an optional anchor, never another host (20 Nov 2026)
  var WA_HREF = function (l) { l = String(l || '').replace(/^\/+/, ''); return /^[\w-]+\.html(#[\w-]+)?$/.test(l) ? '/' + l : ''; };
  // 20 Nov 2026 (browser check): display only. The day's range line loses its echo of the label and the caveat every day repeated
  // (said once under the days); the frame's positioning lines share one caveat; a viewer on UTC is not told the same time twice.
  var WA_RG_TAIL = 'A size for planning, not a forecast of direction.';
  var WA_RG = function (t) { t = String(t || '').replace(/^A typical day's move is\s+/i, ''); if (t.slice(-WA_RG_TAIL.length) === WA_RG_TAIL) t = t.slice(0, -WA_RG_TAIL.length).trim(); return t; };
  var WA_POS_TAIL = /\s*(Positioning, not a tested signal:[^.]*\.)$/;
  var WA_LOC = function (iso) { return new Date(iso).getTimezoneOffset() === 0 ? '' : ' <small>(your time ' + esc(locWhen(iso)) + ')</small>'; };
  // 6 Dec 2026: the Week ahead files a release under its New York day, so an Asian release (RBA 03:30 UTC Tuesday) sits under Monday;
  // say so where its UTC date is the next day: "(Monday 22:30 in New York)"
  var WA_NY = function (day, iso) { if (!day || String(iso).slice(0, 10) === day) return '';
    try { var p = {}; new Intl.DateTimeFormat('en-GB', { timeZone: 'America/New_York', weekday: 'long', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(iso)).forEach(function (x) { p[x.type] = x.value; });
      return ' <small>(' + esc(p.weekday + ' ' + p.hour + ':' + p.minute) + ' in New York)</small>'; } catch (e) { return ''; } };
  // 20 Nov 2026: the week in review (macro/week-review.json, council/week-review.mjs); display only, every value as text
  var WR_PCT = function (x, d) { return x == null || !isFinite(x) ? 'n/a' : (x > 0 ? '+' : x < 0 ? '\u2212' : '') + Math.abs(x).toFixed(d == null ? 1 : d) + '%'; };
  var WR_CLS = function (x) { return x > 0 ? 'up' : x < 0 ? 'dn' : 'fl'; };
  var WR_ARW = function (x) { return x > 0 ? '\u25B2 ' : x < 0 ? '\u25BC ' : ''; };
  var WR_PX = function (m, v) { return v == null || !isFinite(v) ? 'n/a' : (m.money ? '$' : '') + Number(v).toLocaleString('en-US', { minimumFractionDigits: m.dec, maximumFractionDigits: m.dec }); };
  // 6 Dec 2026: the weeks as a small chart: bars on a zero line, the faint band a normal week's size either way, this week (the last bar) in
  // full ink and the earlier weeks lighter, so "against a normal week" can be seen as well as read
  function wrSpark(past, normal) {
    var n = past.length, nm = isFinite(normal) && normal > 0 ? normal : 0, mx = Math.max.apply(null, past.map(function (p) { return Math.abs(p.pct) || 0; }).concat([nm * 1.15, 0.01]));
    var W = 132, H = 40, mid = H / 2, sc = (mid - 2) / mx, step = W / n, bw = Math.max(4, Math.min(11, step - 4)), h = '';
    if (nm) h += '<rect class="nb" x="0" y="' + (mid - nm * sc).toFixed(1) + '" width="' + W + '" height="' + (2 * nm * sc).toFixed(1) + '"/>';
    h += '<line class="z" x1="0" x2="' + W + '" y1="' + mid + '" y2="' + mid + '"/>';
    past.forEach(function (p, i) { var v = +p.pct || 0, bh = Math.max(1.5, Math.abs(v) * sc), x = i * step + (step - bw) / 2;
      h += '<rect class="' + (v < 0 ? 'dn' : 'up') + (i === n - 1 ? ' now' : '') + '" x="' + x.toFixed(1) + '" y="' + (v < 0 ? mid : mid - bh).toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + bh.toFixed(1) + '" rx="1.5"/>'; });
    return '<svg class="wr-sp" viewBox="0 0 ' + W + ' ' + H + '" width="' + W + '" height="' + H + '" role="img" aria-label="' + esc('The last ' + n + ' weeks, this week last: ' + past.map(function (p) { return WR_PCT(p.pct); }).join(', ') + (nm ? '; a normal week moves about ' + nm.toFixed(1) + '%' : '')) + '">' + h + '</svg>';
  }
  function renderReview(R) {
    var sec = $('c-review'); if (!R || !Array.isArray(R.markets) || !R.markets.length) { sec.hidden = true; $('one-s-review').innerHTML = ''; return; } sec.hidden = false;
    $('wr-sub').textContent = WA_DAY(R.from) + ' to ' + WA_DAY(R.to) + (R.complete ? '' : ' \u00B7 so far, through the ' + WA_DAY(R.last) + ' close');
    $('wr-lines').innerHTML = (R.lines || []).map(function (l) { return '<li>' + esc(mdPlain(l)) + '</li>'; }).join('');
    $('wr-t').innerHTML = '<thead><tr><th scope="col">Market</th><th scope="col">Week</th><th scope="col">From \u2192 to</th><th scope="col">Against a normal week</th><th scope="col">High / low</th><th scope="col">Last ' + ((R.markets[0].past || []).length) + ' weeks <small class="wr-spk">this week in full ink · band = a normal week</small></th></tr></thead><tbody>' +
      R.markets.map(function (m) {
        var nrm = m.times == null ? 'n/a' : m.times.toFixed(1) + '\u00D7 (normal ' + m.normal.toFixed(1) + '%)';
        return '<tr><th scope="row">' + esc(m.name) + '</th><td class="' + WR_CLS(m.pct) + '">' + WR_ARW(m.pct) + esc(WR_PCT(m.pct)) + '</td><td>' + esc(WR_PX(m, m.from) + ' \u2192 ' + WR_PX(m, m.to)) + '</td><td>' + esc(nrm) + '</td><td>' + esc(WR_PX(m, m.high) + ' / ' + WR_PX(m, m.low)) + (m.highLow === 'closes' ? ' <small>closes</small>' : '') + '</td><td>' + ((m.past || []).length ? wrSpark(m.past, m.normal) : '') + '</td></tr>';
      }).join('') + '</tbody>';
    // 6 Dec 2026: the days as one row of columns: gold's and the dollar's move as bars on a shared zero line (one scale for both, the
    // largest move full height), the numbers under them, the day's releases below; the biggest gold day is marked
    var DS = R.days || [], mxG = Math.max.apply(null, DS.map(function (d) { return Math.abs(+d.gold || 0); }).concat([0.0001])), mxD = Math.max(mxG, Math.max.apply(null, DS.map(function (d) { return Math.abs(+d.dxy || 0); }).concat([0.0001]))); mxG = mxD;   // one scale for both: the dollar's moves are smaller and should look it
    var bigI = DS.reduce(function (b, d, i) { return d.gold != null && (b < 0 || Math.abs(d.gold) > Math.abs(DS[b].gold)) ? i : b; }, -1);
    var bar = function (v, mx, k) { if (v == null) return '<span class="wb ' + k + ' na"></span>'; var h = Math.max(2, Math.round(Math.abs(v) / mx * 100)); return '<span class="wb ' + k + (v >= 0 ? ' up' : ' dn') + '"><i style="height:' + (h / 2) + '%"></i></span>'; };
    $('wr-strip').hidden = !DS.length; document.querySelector('.wr-key').hidden = !DS.length;
    $('wr-strip').innerHTML = DS.map(function (d, i) {
      return '<li class="wr-c' + (i === bigI ? ' big' : '') + '"><span class="wr-cw">' + esc(String(d.dow).slice(0, 3)) + ' <b>' + esc(String(+String(d.day).slice(8))) + '</b></span>'
        + '<span class="wr-bars" aria-hidden="true">' + bar(d.gold, mxG, 'g') + bar(d.dxy, mxD, 'd') + '</span>'
        + '<span class="wr-cv"><span>Gold <b class="' + WR_CLS(d.gold) + '">' + (d.gold != null ? esc(WR_PCT(d.gold)) : NA) + '</b></span><span>Dollar <b class="' + WR_CLS(d.dxy) + '">' + (d.dxy != null ? esc(WR_PCT(d.dxy, 2)) : NA) + '</b></span></span>'
        + ((d.releases || []).length ? '<span class="wr-cr">' + d.releases.map(function (r) { return esc(String(r.text || '').replace(/^([^:]{3,40}): \1\b\s*/, '$1: ')); }).join('<br>') + '</span>' : '')
        + (i === bigI ? '<span class="ws-b">Gold\'s biggest day</span>' : '') + '</li>';
    }).join('');
    $('wr-days').innerHTML = DS.length ? '' : (R.days || []).map(function (d) {
      return '<div class="wa-day"><div class="wr-dh"><b>' + esc(d.dow) + ' ' + esc(WA_DAY(d.day)) + '</b>' +
        (d.gold != null ? '<span>Gold <span class="' + WR_CLS(d.gold) + '">' + WR_ARW(d.gold) + esc(WR_PCT(d.gold)) + '</span></span>' : '') +
        (d.dxy != null ? '<span>Dollar <span class="' + WR_CLS(d.dxy) + '">' + WR_ARW(d.dxy) + esc(WR_PCT(d.dxy, 2)) + '</span></span>' : '') + '</div>' +
        ((d.releases || []).length ? '<ul>' + d.releases.map(function (r) { return '<li>' + esc(r.text) + '</li>'; }).join('') + '</ul>' : '') + '</div>';
    }).join('');
    var C = R.calls, cd = $('wr-calls'); cd.hidden = !(C && C.items && C.items.length);
    if (!cd.hidden) { $('wr-calls-s').textContent = C.hits + ' of ' + C.n + ' came true';
      $('wr-calls-b').innerHTML = C.items.map(function (c) { return '<li><span class="ic ' + (c.hit ? 'up' : 'dn') + '">' + (c.hit ? '\u2713' : '\u2715') + '</span><span>' + esc(c.claim) + ' <small>(his odds ' + Math.round(c.p * 100) + '%; ' + (c.hit ? 'came true' : 'did not') + ')</small></span></li>'; }).join(''); }
    $('wr-note').textContent = R.note || '';
    var g = R.markets.filter(function (m) { return m.k === 'gold'; })[0] || R.markets[0], u = R.markets.filter(function (m) { return m.k === 'dxy'; })[0];
    $('one-s-review').innerHTML = esc(WA_DAY(R.from) + ' to ' + WA_DAY(R.to)) + ': <b>' + esc(g.name) + '</b> ' + esc(WR_PCT(g.pct)) + (g.times != null && g.times >= 1.5 ? esc(', ' + g.times.toFixed(1) + '\u00D7 a normal week') : '') + (u && u !== g ? ' \u00B7 <b>Dollar</b> ' + esc(WR_PCT(u.pct)) : '');
  }
  var WA_LAST = null;   // the week-ahead file, kept for the glance's next event (6 Dec 2026)
  // 6 Dec 2026: "Before the print" gave the same nowcast sentence four times, once for each of CPI y/y, CPI m/m, Core CPI y/y and
  // Core CPI m/m; the releases that share a sentence now share one line ("CPI y/y, CPI m/m, Core CPI y/y and Core CPI m/m (Thursday): …")
  function waNow(l) {
    var m = /^Before the print: (.*)\.$/.exec(String(l || '')); if (!m) return String(l || '');
    var parts = m[1].split(/; (?=[^;]*? \((?:Mon|Tues|Wednes|Thurs|Fri|Satur|Sun)day\): )/), g = [], by = {};
    for (var i = 0; i < parts.length; i++) { var x = /^(.+?) \(((?:Mon|Tues|Wednes|Thurs|Fri|Satur|Sun)day)\): (.*)$/.exec(parts[i]); if (!x) return String(l);
      var k = x[2] + '|' + x[3]; if (!by[k]) { by[k] = { d: x[2], t: x[3], n: [] }; g.push(by[k]); } by[k].n.push(x[1]); }
    var and = function (a) { return a.length < 2 ? a[0] : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]; };
    return 'Before the print: ' + g.map(function (x) { return and(x.n) + ' (' + x.d + '): ' + x.t; }).join('; ') + '.';
  }
  function renderAhead(A) {
    WA_LAST = A || null;
    var sec = $('c-ahead'); if (!A || !Array.isArray(A.days) || !A.days.length) { sec.hidden = true; $('one-s-ahead').innerHTML = ''; return; } sec.hidden = false;
    $('wa-sub').textContent = (A.next ? 'next week' : 'the rest of this week') + ', ' + WA_DAY(A.from) + ' to ' + WA_DAY(A.to) + ' · paper only';
    // the notes: the first three stay in view, the rest fold (6 Dec 2026: eight paragraphs stood before the first day)
    // a file written before 23 Dec 2026 can still quote the odds of a Fed meeting that is over
    var oOld = A.frame && A.frame.odds && Date.parse(A.frame.odds.meeting + 'T19:00:00Z') < Date.now(); if (oOld) A.frame.odds = null;
    var WL = (A.lines || []).filter(function (l) { return !(oOld && /^Prediction markets on the /.test(l)); }).concat(A.calNote ? [A.calNote] : []), li = function (l) { return '<li>' + esc(mdPlain(waNow(l))) + '</li>'; };
    $('wa-lines').innerHTML = WL.slice(0, 3).map(li).join('');
    $('wa-more').hidden = WL.length <= 3; $('wa-more-b').innerHTML = WL.slice(3).map(li).join(''); $('wa-more-s').textContent = WL.length > 3 ? (WL.length - 3) + ' more' : '';
    // the week at a glance: each day's top release (high impact first), its time in UTC, and what else is on
    var IMP = { high: 3, medium: 2, low: 1 }, busy = null;
    var WS_RANK = function (r) { return (r.country === 'USD' ? 2 : 0) + (/\bspeaks?\b|\bspeech\b|\btestif|press conference/i.test(r.title || '') ? 0 : 1); };
    var cols = A.days.map(function (d, i) {
      // 6 Dec 2026: among the day's high-impact rows the US one leads (gold's market), and a speech comes after a number or a decision
      var rs = (d.releases || []).slice().sort(function (a, b) { return (IMP[b.impact] || 0) - (IMP[a.impact] || 0) || WS_RANK(b) - WS_RANK(a) || a.t - b.t; }), top = rs[0], hi = rs.filter(function (r) { return r.impact === 'high'; }).length;
      if (hi && (!busy || hi > busy.hi)) busy = { i: i, hi: hi };
      var nR = rs.length - (top ? 1 : 0), nF = (d.fed || []).length, nA = (d.auctions || []).length - (top ? 0 : Math.min(1, (d.auctions || []).length));   // with no release, the day's line names its first auction
      var pl = function (n, one, many) { return n + ' ' + (n === 1 ? one : many); }, more = [nR ? pl(nR, 'release', 'releases') : '', nF ? pl(nF, 'Fed event', 'Fed events') : '', nA > 0 ? pl(nA, 'auction', 'auctions') : ''].filter(Boolean).join(', ');
      return { d: d, i: i, top: top, hi: hi, more: more };
    });
    var ws = $('wa-strip'); if (!ws.dataset.on) { ws.dataset.on = '1'; ws.addEventListener('click', function (e) { var a = e.target.closest('a[href^="#wa-d-"]'); if (!a) return; var t = document.getElementById(a.getAttribute('href').slice(1)); if (!t) return; e.preventDefault();
      t.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' }); t.focus({ preventScroll: true }); }); }
    $('wa-strip').innerHTML = cols.map(function (c) {
      var d = c.d, t = c.top, tIso = t ? new Date(t.t * 1000).toISOString() : '', when = t ? (tIso.slice(0, 10) !== d.day ? WDS[new Date(tIso).getUTCDay()] + ' ' : '') + tIso.slice(11, 16) + ' UTC' : '';   // the next UTC day is named
      var what = t ? evName(t.country, t.title.replace(/\s*\(.*\)$/, ''), 1) : (d.line ? d.line.charAt(0).toUpperCase() + d.line.slice(1) : 'Quiet');
      return '<li class="ws-d' + (c.hi ? ' hi' : '') + (busy && busy.i === c.i && busy.hi > 0 ? ' busy' : '') + '"><a href="#wa-d-' + esc(d.day) + '">'
        + '<span class="ws-w">' + esc(String(d.dow).slice(0, 3)) + ' <b>' + esc(String(+d.day.slice(8))) + '</b></span>'
        + '<span class="ws-t">' + esc(what) + '</span>'
        + (when ? '<span class="ws-h">' + esc(when) + (c.hi ? ' · high impact' : '') + '</span>' : '')
        + (c.more ? '<span class="ws-m">+ ' + esc(c.more) + '</span>' : '')
        + (busy && busy.i === c.i && busy.hi > 0 ? '<span class="ws-b">Busiest day</span>' : '') + '</a></li>';
    }).join('');
    // the Fed's calendar text can carry numeric entities ("&#10;" for a line break) in files written before the parser decoded them
    function unent(t) { return String(t || '').replace(/&#(\d+);/g, function (m, n) { return String.fromCharCode(+n); }).replace(/\s+/g, ' ').trim(); }
    $('wa-days').innerHTML = A.days.map(function (d) {
      var h = '<div class="wa-day" id="wa-d-' + esc(d.day) + '" tabindex="-1"><h3>' + esc(d.dow) + ' ' + esc(WA_DAY(d.day)) + ' <small><span class="wa-dot">· </span>' + esc(d.line) + '</small></h3>';
      if (d.range && d.range.text) h += '<p class="wa-rg"><b>Gold, typical move:</b> ' + esc(WA_RG(d.range.text)) + '</p>';
      if (d.market) h += '<p class="wa-mk">' + esc(d.market.text) + '</p>';
      if ((d.releases || []).length) h += '<ul>' + d.releases.map(function (r) {
        var iso = new Date(r.t * 1000).toISOString();
        return '<li><b>' + esc(evName(r.country, r.title, 1)) + '</b> · ' + esc(utcWhen(iso)) + WA_NY(d.day, iso) + WA_LOC(iso)
          + (r.exp || r.prev ? '<span class="wa-r">Expected <b>' + esc(r.exp || NA) + '</b>, previous ' + esc(r.prev || NA) + '</span>' : r.src === 'schedule' ? '<span class="wa-r">From the council\'s release schedule: the consensus appears once the week\'s calendar lists it.</span>' : '')
          + (r.nowcast ? '<span class="wa-r wa-nc"><b>Nowcast:</b> ' + esc(r.nowcast.text) + '</span>' : '')
          + (r.priced && r.priced.text ? '<span class="wa-r wa-nc"><b>Priced on a prediction market:</b> ' + esc(r.priced.text) + '</span>' : '')
          + (r.prep && r.prep.text ? '<span class="wa-r wa-nc"><b>Nowcast beside the consensus:</b> ' + esc(r.prep.text) + '</span>' : '')
          + (r.record ? r.record.lines.map(function (l) { return '<span class="wa-r">' + esc(l) + '</span>'; }).join('') : '') + '</li>'; }).join('') + '</ul>';
      else h += '<p class="wa-quiet">No major release on the files read so far.</p>';
      if ((d.auctions || []).length) h += '<ul class="wa-auc">' + d.auctions.map(function (a) { return '<li><b>' + esc(a.text) + '</b><span class="wa-r">Supply the bond market has to absorb: a weak auction can lift yields, a strong one ease them. Context, not a signal.</span></li>'; }).join('') + '</ul>';
      if ((d.fed || []).length) h += '<ul>' + d.fed.map(function (e) { return '<li><b>Fed: ' + esc(e.title) + '</b>' + (e.time ? ' · ' + esc(e.time) + ' New York' : '') + (e.topic ? '<span class="wa-r">' + esc(unent(e.topic)) + '</span>' : '') + '</li>'; }).join('') + '</ul>';
      if ((d.rules || []).length) h += '<ul>' + d.rules.map(function (r) {
        var f = r.forward && r.forward.verdict && r.forward.verdict !== r.headline ? '<span class="wa-r">Forward record: ' + esc(r.forward.verdict) + '</span>' : '';
        return '<li><span class="wa-chip' + (WA_V[r.verdict] ? ' ' + r.verdict : '') + '">' + esc(WA_V[r.verdict] || r.verdict) + '</span><b>' + esc(r.what) + '</b> <small>(' + esc(r.when) + ')</small>'
          + '<span class="wa-r">' + esc(r.headline) + '</span>' + f + (WA_HREF(r.link) ? '<span class="wa-r"><a class="wa-st" href="' + esc(WA_HREF(r.link)) + '">The study</a></span>' : '') + '</li>'; }).join('') + '</ul>';
      return h + '</div>'; }).join('')
      + (A.days.some(function (d) { return d.range && d.range.text && String(d.range.text).indexOf(WA_RG_TAIL) >= 0; }) ? '<p class="wa-rgn wa-quiet">Typical moves are close to close: a size for planning, not a forecast of direction.</p>' : '');
    var F = A.frame || {}, pos = (F.positioning || []).map(function (p) { return p && p.text; }).filter(Boolean);
    var fb = (F.lines || []).filter(function (l) { return pos.length < 2 || pos.indexOf(l) < 0; }).map(function (l) { return '<li>' + esc(mdPlain(l)) + '</li>'; });
    if (pos.length >= 2) { var tails = [], rows = pos.map(function (t) { var m = WA_POS_TAIL.exec(t); if (m && tails.indexOf(m[1]) < 0) tails.push(m[1]); return '<span class="wa-r">' + esc(m ? t.replace(WA_POS_TAIL, '') : t) + '</span>'; });
      fb.push('<li><b>Positioning (CFTC)</b>' + rows.join('') + tails.map(function (t) { return '<span class="wa-r">' + esc(t) + '</span>'; }).join('') + '</li>'); }
    (F.rulebook || []).forEach(function (r) { fb.push('<li><b>Your rule book:</b> ' + esc(r.text) + (r.caveat ? ' <span class="wa-r">' + esc(r.caveat) + '</span>' : '') + '</li>'); });
    var O = F.odds; if (O) { var row = function (src, l) { return (l || []).length ? '<span class="wa-r">' + esc(src) + ': ' + l.map(function (m) { return esc(mdOdds(m.label)) + ' <b>' + Math.round(m.p * 100) + '%</b>'; }).join(' · ') + '</span>' : ''; };
      fb.unshift('<li><b>Prediction markets on the ' + esc(WA_DAY(O.meeting)) + ' Fed decision</b>' + row('Kalshi', O.kalshi) + row('Polymarket', O.polymarket) + '<span class="wa-r">What traders pay, not a forecast of ours.</span></li>'); }
    if ((F.normalDays || []).length) fb.push('<li><b>A normal day now</b>' + F.normalDays.map(function (m) { return '<span class="wa-r">' + esc(m.text) + '</span>'; }).join('') + '<span class="wa-r">A range for planning, not a forecast of direction.</span></li>');
    var C = A.calls || {}; if ((C.list || []).length) fb.push('<li><b>The veteran\'s calls for the week:</b>' + C.list.map(function (c) { return '<span class="wa-r">' + esc(c.claim) + ': ' + Math.round(c.p * 100) + '% (base ' + Math.round(c.base * 100) + '%)</span>'; }).join('') + '</li>');
    else if (C.note) fb.push('<li>' + esc(C.note) + '</li>');
    $('wa-frame-b').innerHTML = '<ul class="pl-list nx-bl">' + fb.join('') + '</ul>';
    // 20 Nov 2026: the hard-to-find data, group by group, each with its source and date; every string as text
    var HG = Array.isArray(A.hard) ? A.hard.filter(function (g) { return g && Array.isArray(g.lines) && g.lines.length; }) : [];
    $('wa-hard').hidden = !HG.length;
    $('wa-hard-b').innerHTML = HG.length ? '<ul class="pl-list nx-bl">' + HG.map(function (g) {
      return '<li><b>' + esc(g.title) + '</b>' + g.lines.map(function (l) { return '<span class="wa-r">' + esc(l) + '</span>'; }).join('')
        + '<span class="wa-r wa-src">Source: ' + esc(g.src || 'public data') + (g.at ? ' · read ' + esc(g.at) : '') + '</span></li>'; }).join('') + '</ul>' : '';
    // 20 Nov 2026: the plan (game-plan.mjs): the release cards, the scorecard's line, the routine
    var PL = A.plan || {}, PC = Array.isArray(PL.cards) ? PL.cards : [], PRt = Array.isArray(PL.routine) ? PL.routine : [];
    $('wa-plan').hidden = !(PC.length || PRt.length);
    var stepL = function (name, l) { return (l || []).length ? '<span class="wa-stg"><span class="wa-r"><b>' + name + '</b></span>' + l.map(function (x) { return '<span class="wa-r wa-st2">' + esc(x) + '</span>'; }).join('') + '</span>' : ''; };
    // 6 Dec 2026: a speech has no number to print; its card reads the tone (an older file still says "prints above / below")
    var waSpk = function (c) { return /\bspeaks?\b|\bspeech\b|\btestif/i.test(String(c.title || '')) ? {
      before: ['A speech has no number to print: what moves the market is the tone on rates and inflation.',
        'Decide now which side you take if the tone is hawkish (firmer rates, usually gold down) and if it is dovish (usually gold up).'],
      at: ['Headlines come out during the speech: treat the first move as noise until a candle has closed.'],
      after: ['Then write down what was said beside how gold moved: no scorecard is kept for speeches.'], sp: 1 } : c; };
    $('wa-plan-b').innerHTML = (PC.length ? '<ul class="pl-list nx-bl">' + PC.map(function (c0) {
        var c = waSpk(c0);
        return '<li><b>' + esc(c0.dow + ': ' + String(c0.title).replace(/ Speaks$/, ' speaks')) + '</b> · ' + esc(utcWhen(new Date(c0.t * 1000).toISOString()))
          + '<span class="wa-stgs">' + stepL('Before', c.before) + stepL(c.sp ? 'During the speech' : 'At the print', c.at) + stepL('After', c.after) + '</span></li>'; }).join('') + '</ul>'
        : '<p class="wa-quiet">No top US release is on the files read so far: a quiet week is a week for levels, not for news.</p>')
      + (A.sources && A.sources.text ? '<p class="wa-sc"><b>Scorecard:</b> ' + esc(String(A.sources.text).replace(/^Source scorecard:?\s*/, '').replace(/^./, function (c) { return c.toUpperCase(); })) + '</p>' : '')
      + (PRt.length ? '<details class="fold wa-rt"><summary>The routine <small>what to read, and when</small></summary><ul class="pl-list nx-bl">' + PRt.map(function (s) {
        return '<li><b>' + esc(s.when) + '</b><span class="wa-r">' + esc(s.what) + '</span><span class="wa-r wa-src">' + esc(s.where) + '</span></li>'; }).join('') + '</ul></details>' : '')
      + (PL.note ? '<p class="wa-quiet">' + esc(PL.note) + '</p>' : '');
    $('wa-note').textContent = (A.label || '') + (A.prepRecord && A.prepRecord.text ? ' ' + A.prepRecord.text : '');
    var top = A.days.filter(function (d) { return d.releases.some(function (r) { return r.impact === 'high'; }) || d.market; });
    // 6 Dec 2026: the folded line names the week's one big release (US and high impact first; the Fed, CPI and payrolls ahead of
    // the rest) with its day and time, then counts the rest, in place of a day-by-day list that ran off a phone's line
    var WT = function (t) { return /federal funds|fomc statement|rate decision/i.test(t) ? 4 : /\bcpi\b|consumer price/i.test(t) ? 3 : /non-?farm|payroll/i.test(t) ? 3 : /\bpce\b|\bgdp\b|retail sales|ism/i.test(t) ? 2 : 1; };
    var allR = [], nHi = 0, nAu = 0; A.days.forEach(function (d) { nAu += (d.auctions || []).length; (d.releases || []).forEach(function (r) { if (r.impact === 'high' && r.country === 'USD') nHi++; allR.push({ d: d, r: r }); }); });
    var big = allR.filter(function (x) { return x.r.impact === 'high'; }).sort(function (x, y) { return ((y.r.country === 'USD') - (x.r.country === 'USD')) || WT(y.r.title) - WT(x.r.title) || x.r.t - y.r.t; })[0];
    var bigT = big ? String(big.d.dow).slice(0, 3) + ' ' + evName(big.r.country, big.r.title) : '', bigH = big ? new Date(big.r.t * 1000).toISOString().slice(11, 16) + ' UTC' : '';
    $('one-s-ahead').innerHTML = esc(WA_DAY(A.from) + ' to ' + WA_DAY(A.to)) + (big ? ': <b>' + esc(bigT) + '</b>, ' + esc(bigH)
      + (nHi - (big.r.country === 'USD' ? 1 : 0) > 0 || nAu ? ' · ' + [nHi - (big.r.country === 'USD' ? 1 : 0) > 0 ? (nHi - (big.r.country === 'USD' ? 1 : 0)) + ' more US high-impact' : '', nAu ? nAu + ' auction' + (nAu === 1 ? '' : 's') : ''].filter(Boolean).join(', ') : '')
      : top.length ? ': ' + top.slice(0, 3).map(function (d) { return '<b>' + esc(d.dow) + '</b> ' + esc(d.line); }).join(' · ') : ': no high-impact release on the calendar');
  }
  // releases at the same minute: the US one first (council/playbook.mjs upcoming does the same; this covers a file written before it)
  function usFirst(v) { if (v && Array.isArray(v.events)) v.events.sort(function (a, b) { return Date.parse(a.at) - Date.parse(b.at) || (b.country === 'USD' ? 1 : 0) - (a.country === 'USD' ? 1 : 0); }); }
  function renderNext(v) {
    var E = (v && v.events) || [], sec = $('c-next'), e = E.filter(function (x) { return !x.released; })[0] || E[0];
    if (!e) { sec.hidden = true; NX = null; return; } sec.hidden = false; NX = e;
    var x0 = e.expectations[0] || {}, st = e.stats, c = e.call;
    // 6 Dec 2026: a speech or a statement has no consensus and no previous print; say so once instead of six "n/a"s
    var noNum = x0.consensus == null && x0.previous == null && x0.actual == null && !(x0.cluster && x0.cluster.length), noSt = function (t) { return String(t || '').replace(/\s*\(strategist: n\/a\)/g, ''); };
    $('nx-sub').textContent = 'the veteran\'s event playbook · within 72 h · paper only';
    var nxMin = !e.released && E.filter(function (x) { return !x.released; }).every(minorGold) && GL_EVENT && GL_EVENT.title !== e.title;   // 6 Dec 2026: said first, so a folded card on a phone still shows it
    $('nx-take').innerHTML = (nxMin ? '<span class="nx-minor">None of the releases in the next 72 hours moves gold directly. The week\'s event is <b>' + esc(evName(GL_EVENT.country, GL_EVENT.title)) + '</b>, ' + esc(GL_EVENT.when || utcWhen(GL_EVENT.at)) + '.</span><br>' : '') + '<b>' + esc(evName(e.country, e.title)) + '</b>, ' + esc(utcWhen(e.at)) + (e.released ? ' (released)' : '') + (noNum ? '. No number to forecast: the reaction to what is said is the event.' : '. Expected <b>' + esc(x0.consensus == null ? NA : x0.consensus) + '</b>, previous ' + esc(x0.previous == null ? NA : x0.previous) + '.')
      + (c ? ' His call: <b>' + Math.round(c.p * 100) + '%</b> gold up on the day, against ' + Math.round((c.baseP || 0) * 100) + '% on a usual day.' : '') + ' Act after the release, not before.';
    $('nx-ev').innerHTML = '<span class="lab">' + (e.released ? 'Just released' : 'Red-folder release') + '</span><div class="hero">' + esc(evName(e.country, e.title)) + '</div>'
      + (e.titles && e.titles.length > 1 ? '<p class="sub">with ' + esc(e.titles.slice(1).join(', ')) + '</p>' : '')
      + '<div class="nx-cd" id="nx-cd" aria-live="off">' + esc(cdText(e.at)) + '</div>'
      + '<p class="sub"><b>' + esc(utcWhen(e.at)) + '</b>' + (new Date(e.at).getTimezoneOffset() === 0 ? '' : '<br><small>your time: ' + esc(locWhen(e.at)) + '</small>') + '</p>';
    $('nx-exp').innerHTML = noNum ? '<span class="lab">What is expected</span><p class="sub">No number to forecast. The calendar lists no consensus and no previous print: a speech, a statement or a press conference moves on what is said, so there is no hot or cool against a figure.</p><p class="sub">Read the first reaction in the dollar and yields, then let your own system decide.</p>' : '<span class="lab">What is expected</span>'
      + '<p class="sub">Consensus <b>' + esc(x0.consensus == null ? NA : x0.consensus) + '</b> · previous <b>' + esc(x0.previous == null ? NA : x0.previous) + '</b>' + (x0.actual != null ? ' · printed <b>' + esc(x0.actual) + '</b>' : '') + '</p>'
      + '<div class="vz" id="nx-scale"></div>'
      + '<p class="sub"><small>' + esc(x0.captured ? 'Captured ' + x0.captured.slice(0, 16).replace('T', ' ') + ' UTC, before the release; calendar consensus, not a verified survey.' : (x0.source || 'No consensus captured.')) + ' Forecast range: ' + esc(x0.range || 'n/a (the calendar publishes none)') + '.</small></p>'
      + e.expectations.slice(1).map(function (y) { return '<p class="sub">' + esc(y.title) + ': consensus <b>' + esc(y.consensus == null ? NA : y.consensus) + '</b> · previous ' + esc(y.previous == null ? NA : y.previous) + '</p>'; }).join('');
    if (!noNum) draw('nx-scale', function (w) { return expScale(e, w); });
    if (c) { var p = Math.round(c.p * 100), b = Math.round((c.baseP || 0) * 100), res = c.hit == null ? '' : c.hit ? '<span class="nx-tag ok">✓ came true</span>' : '<span class="nx-tag no">✗ did not</span>';
      $('nx-call').innerHTML = '<span class="lab">His call</span><div class="big">' + p + '%<small>gold up on the day</small></div>'
        + '<div class="pbar" tabindex="0"' + tip('P(gold up on ' + c.by + ') ' + p + '%\nBase rate ' + b + '%: every weekday over 10 years\n' + (c.why || '')) + '><i style="width:' + p + '%"></i><s style="left:' + b + '%"></s></div>'
        + '<div class="pbl"><span>0%</span><span class="b" style="left:' + b + '%">base ' + b + '%</span><span class="r">100%</span></div>'
        + '<p class="sub">' + esc(c.claim) + '. ' + (c.recorded ? 'On the record since ' + esc(dIso(c.issued)) + '; ' : '') + 'scored on the ' + esc(dIso(c.by)) + ' UTC close' + (c.live != null ? ' (today\'s reading ' + Math.round(c.live * 100) + '%; the first one counts)' : '') + '. ' + res + '</p>'; }
    else $('nx-call').innerHTML = '<span class="lab">His call</span><p class="sub">' + esc(String(e.callNote || 'No call.').replace('No release history for this event in the repository: no call.', 'No past releases of this kind on record (a speech or a first-time event): no call.')) + '</p>';
    // visible: the three cases in one row (what prints, the dollar, gold); the full table with the action and history sits in the detail
    // 6 Dec 2026: a speech or statement has no number to print, yet its cases read "If it prints… Hot / In line / Cool"; with no
    // consensus and no previous they read "If it sounds… Hawkish / As expected / Dovish", and the table's "Fed path" is the policy path
    var cName = function (r) { return noNum ? ({ Hot: 'Hawkish', 'In line': 'As expected', Cool: 'Dovish' }[r.name] || r.name) : r.name; }, ifW = noNum ? 'If it sounds' : 'If it prints';
    $('nx-sc-h') && ($('nx-sc-h').firstChild.nodeValue = ifW + '… ');
    $('nx-sc').innerHTML = '<div class="nx-3">' + e.scenarios.map(function (r) { return '<div class="nx-c ' + esc(r.k) + '"><b><span class="sw" aria-hidden="true"></span>' + esc(cName(r)) + '</b><small>' + esc(noNum && r.path ? r.path : r.when) + '</small>'
        + '<p>Dollar: ' + esc(r.usd) + '</p><p>Gold: <span class="dir ' + dirCls(r.gold) + '">' + esc(noSt(r.gold)) + '</span></p></div>'; }).join('') + '</div>'
      + '<p class="vz-note">Prop and funded accounts: flat or at breakeven through the release (rule G). ' + esc(e.note || '') + '</p>';
    // 6 Dec 2026: with no past release on record for any case the "Past releases" column said "none on record" three times; it is left
    // out and the heading says so once. The cases' text passes noPath() (no repository path on the page)
    var anyHist = e.scenarios.some(function (r) { return r.history; });
    var scT = '<h4 class="vz-h">' + ifW + ', in full <small>' + (noNum ? 'policy path' : 'Fed path') + ', dollar, gold, ' + (anyHist ? 'past releases, what to do' : 'what to do · no past releases of this kind on record') + '</small></h4><table class="nx-sc"><thead><tr><th>' + ifW + '</th><th>' + (noNum ? 'Policy path' : 'Fed path') + '</th><th>Dollar</th><th>Gold</th>' + (anyHist ? '<th>Past releases, this read</th>' : '') + '<th>What to do</th></tr></thead><tbody>'
      + e.scenarios.map(function (r) { return '<tr class="' + esc(r.k) + '"><td><b' + (String(cName(r) || '').length > 14 ? ' class="long"' : '') + '><span class="sw" aria-hidden="true"></span>' + esc(cName(r)) + '</b><small>' + esc(caseWhen(r.when, noNum)) + '</small></td><td data-l="' + (noNum ? 'Policy path' : 'Fed path') + '">' + esc(r.path) + '</td><td data-l="Dollar">' + esc(r.usd) + '</td><td data-l="Gold"><span class="dir ' + dirCls(r.gold) + '">' + esc(noSt(r.gold)) + '</span></td>' + (anyHist ? '<td data-l="Past">' + esc(r.history || 'none on record') + '</td>' : '') + '<td data-l="Do">' + esc(noPath(r.action)) + '</td></tr>'; }).join('') + '</tbody></table>';
    // 19 Nov 2026: what the veteran's 2022-24 first-print record says about this release (council/news-context.mjs)
    var bx = $('nx-batch'), B = e.batch, NA7 = (v.newsAhead && v.newsAhead.items || []).filter(function (y) { return y.at !== e.at || y.title !== e.title; });
    if (B && B.points && B.points.length) { bx.hidden = false;
      bx.innerHTML = '<h4 class="vz-h">What the 2022-24 record says <small>' + esc(B.label) + '</small></h4><ul class="pl-list nx-bl">' + B.points.map(function (p) { return '<li>' + (p.kind === 'lead' ? '<b>' + esc(p.text) + '</b>' : esc(p.text)) + '</li>'; }).join('') + '</ul>'
        + '<p class="vz-note">' + esc(B.noSurprise) + '</p>'
        + (NA7.length ? '<h4 class="vz-h">Later this week <small>one fact each from the same record</small></h4><ul class="pl-list nx-bl">' + NA7.map(function (y) { return '<li><b>' + esc(y.title) + '</b> · ' + esc(utcWhen(y.at)) + '<br><small>' + esc(y.point) + '</small></li>'; }).join('') + '</ul>' : ''); }
    else { bx.hidden = true; bx.innerHTML = ''; }
    if (e.cpiPlan) { var P = e.cpiPlan; bx.hidden = false;
      bx.innerHTML += '<h4 class="vz-h">Your CPI plan <small>how to read it, from your pre-release plan</small></h4>'
        + (P.confounders.length ? '<p class="sub"><b>Watch for:</b> ' + P.confounders.map(esc).join(' ') + '</p>' : '<p class="sub">No same-day auction, Fed statement or same-hour release on the calendar: a cleaner CPI window.</p>')
        + '<table class="nx-sc"><thead><tr><th>If it prints</th><th>First read</th><th>What must confirm it</th></tr></thead><tbody>' + P.matrix.map(function (r) { return '<tr><td><b' + (String(r.outcome || '').length > 14 ? ' class="long"' : '') + '>' + esc(r.outcome) + '</b></td><td data-l="First read">' + esc(r.read) + '</td><td data-l="Confirm">' + esc(r.need) + '</td></tr>'; }).join('') + '</tbody></table>'
        + '<p class="vz-note">Windows: ' + P.windows.map(esc).join(' · ') + '. ' + esc(P.rule) + ' ' + esc(P.classify) + '</p>'
        + (P.benchmark ? '<h4 class="vz-h">Your CPI model benchmark <small>' + esc(P.benchmark.label) + '</small></h4><ul class="pl-list nx-bl">' + P.benchmark.lines.map(function (l) { return '<li>' + esc(l) + '</li>'; }).join('') + '</ul>' : '');
    }
    if (e.gdpCase) { bx.hidden = false;
      bx.innerHTML += '<h4 class="vz-h">Your GDP case <small>2023 Q3 worked example: revisions and annualization</small></h4><ul class="pl-list nx-bl">' + e.gdpCase.lines.map(function (l) { return '<li>' + esc(l) + '</li>'; }).join('') + '</ul>'; }
    if (e.gate) { bx.hidden = false;
      bx.innerHTML += '<h4 class="vz-h">Consensus gate <small>your expectation timing rules</small></h4><p class="sub">' + esc(String(e.gate.text || '').replace(/\bconsensus_missing\b/g, '"consensus missing"')) + (e.gate.nowcast ? ' ' + esc(e.gate.nowcast) : '') + '</p>'; }
    if (e.research && e.research.items && e.research.items.length) { bx.hidden = false;
      bx.innerHTML += '<h4 class="vz-h">What your news register says to test <small>' + esc(e.research.status) + '</small></h4><ul class="pl-list nx-bl">' + e.research.items.map(function (h) { return '<li><b>' + esc(h.id + ' · ' + h.title) + '</b> <small>(' + esc(h.priority) + ' priority)</small><br><small>Test: ' + esc(h.rule) + '</small><br><small>Fails if: ' + esc(h.gate) + '</small></li>'; }).join('') + '</ul>'; }
    if (st) { $('nx-st-h').innerHTML = 'What past ' + esc(st.type) + ' releases did <small>gold\'s first hour, by the dollar\'s first 5-minute read · ' + st.n + ' releases ' + esc(st.from.slice(0, 4)) + '-' + esc(st.to.slice(0, 4)) + ' · ' + esc(st.label) + '</small>';
      draw('nx-chart', function (w) { return stripSvg(st, w); }); }
    else { $('nx-st-h').innerHTML = 'What past releases did'; $('nx-chart').innerHTML = '<p class="empty">No past releases of this kind on record yet: a speech or a first-time event has none.</p>'; }
    var also = E.filter(function (y) { return y !== e; }); $('nx-also').innerHTML = also.length ? 'Also within 72 h: ' + also.map(function (y) { var z = y.expectations[0] || {}; return '<b>' + esc(evName(y.country, y.title, 1)) + '</b> ' + esc(utcWhen(y.at)) + (z.consensus != null ? ' (expected ' + esc(z.consensus) + ')' : ''); }).join(' · ') + '.' : '';
    var RN = [['hot', 'Hot read (dollar up)'], ['inline', 'In line'], ['cool', 'Cool read (dollar down)'], ['all', 'All releases']], d = scT;
    if (st) { d += '<h4 class="vz-h">Gold on the release day <small>UTC daily close vs the close before; the quantity his call is scored on</small></h4>' + splitTable('Dollar\'s read', st.day, RN) + '<p class="vz-note">Median absolute release-day move ' + (num(st.day.absMedian) ? st.day.absMedian + '%' : NA) + (num(e.expMovePct) ? ' · the strategist\'s naive 20-day expectation ±' + e.expMovePct + '%' : '') + '.</p>';
      d += '<h4 class="vz-h">After the first spike <small>gold from 5 to 60 minutes after the release</small></h4>' + splitTable('Dollar\'s read', st.after5, RN);
      if (st.nowcast) d += '<h4 class="vz-h">CPI 2022-24 by the print against the Cleveland nowcast <small>' + st.nowcast.n + ' releases · first hour</small></h4>' + splitTable('Core print vs nowcast', st.nowcast, [['hot', 'Hot (≥ +0.05)'], ['inline', 'In line'], ['cool', 'Cool (≤ −0.05)']]) + '<p class="vz-note">' + esc(st.nowcast.note) + '.</p>';
      if (st.test) d += '<h4 class="vz-h">The pre-registered test</h4><p class="vz-note">' + esc(st.type) + ': does gold keep going the dollar\'s first-read way from 5 to 60 minutes? ' + st.test.hits + ' of ' + st.test.n + ' (' + pct(st.test.hit) + ', one-sided p ' + st.test.p + ') · 2018-21 ' + (st.test.halves.a.n ? pct(st.test.halves.a.hit) + ' of ' + st.test.halves.a.n : NA) + ' · 2022-26 ' + (st.test.halves.b.n ? pct(st.test.halves.b.hit) + ' of ' + st.test.halves.b.n : NA) + ' → <b>' + (st.test.pass ? 'passed' : 'failed') + '</b>' + (st.test.primary ? '' : ' (a secondary cell, never a pass route)') + '. ' + esc(st.label) + ' Bar: n ≥ 30, hit ≥ 60%, p < 0.05, both halves above 50% (research/edge/event-reaction).</p>';
      d += '<p class="vz-note">' + esc(st.readNote) + '</p>'; }
    if (c && c.why) d += '<p class="vz-note"><b>The call:</b> ' + esc(c.why) + ' Kept once on the calls ledger with its base rate; the self-calibration scores it.</p>';
    if (v.eventsRecord && v.eventsRecord.n) d += '<p class="vz-note"><b>Event calls so far:</b> ' + v.eventsRecord.n + ' scored, ' + pct(v.eventsRecord.hitRate) + ' came true, against the ' + pct(v.eventsRecord.expected) + ' his chances implied · error score (Brier, 0 is perfect) ' + brN(v.eventsRecord.brier) + brierSays(v.eventsRecord.brier) + '.</p>';
    d += '<p class="vz-note">Public data only: the strategist\'s calendar, the veteran\'s captured expectations, HistData 1-minute gold and dollar index bars, the council\'s daily closes. Paper only; no rule, size or trade changes.</p>';
    $('nx-detail').innerHTML = d;
  }
  setInterval(function () { var el = $('nx-cd'); if (NX && el) el.textContent = cdText(NX.at); }, 30e3);
  // ---- the "last updated" stamp: the older of the two members' files decides; the council writes both about every 25 minutes
  var LAST = null, STALE_MIN = 90, OLD_MIN = 360;
  function renderStamp() {
    var el = $('stamp'), t = $('stamp-t'), fc = LAST && LAST.fc, v = LAST && LAST.v, ts = [fc && fc.at, v && v.at].map(function (x) { return Date.parse(x || ''); }).filter(isFinite);
    if (!ts.length) { el.className = 'stamp old'; t.textContent = 'The macro data could not be loaded. The page keeps trying.'; return; }
    var oldest = Math.min.apply(null, ts), newest = Math.max.apply(null, ts), age = (Date.now() - oldest) / 60000, iso = new Date(oldest).toISOString();
    var at = new Date(newest).toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
    if (age <= STALE_MIN) { el.className = 'stamp ok'; t.innerHTML = '<b>Updated ' + esc(ago(new Date(newest).toISOString())) + '</b> · ' + esc(at) + ' your time · refreshes about every 25 min'; }
    else { el.className = 'stamp ' + (age > OLD_MIN ? 'old' : 'stale'); t.innerHTML = '<b>Stale: last update ' + esc(ago(iso)) + '</b> · ' + esc(new Date(oldest).toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })) + ' your time. The council normally writes every 25 min; read every number as of then.'; }
  }
  setInterval(function () { if (LAST) renderStamp(); }, 60e3);
  // a story section shows when any of its cards has data; the table of contents follows

  // ---- Your read (18 Nov 2026): today / this week / this month. Pure reading on window.MD_PLAN (tests/macro-plan.test.mjs),
  // drawn by renderPlan. Reads only what load() already has; every probability is shown beside its base rate.
  var MD_PLAN = window.MD_PLAN = (function () {
    var NAME = { gold: 'Gold', eurusd: 'EUR/USD', usdjpy: 'USD/JPY', nq: 'Nasdaq 100', es: 'S&P 500' };
    var CCY = { gold: ['USD'], eurusd: ['USD', 'EUR'], usdjpy: ['USD', 'JPY'], nq: ['USD'], es: ['USD'] };
    var COT = { gold: ['gold', 1], eurusd: ['eur', 1], usdjpy: ['jpy', -1], nq: ['nq', 1], es: ['es', 1] };   // council/cot.mjs `sign`
    var DP = { gold: 0, eurusd: 4, usdjpy: 2, nq: 0, es: 0 };
    var LEAN = 0.03, NEAR_H = 1, AFTER_H = 0.5;
    var n = function (v) { return v != null && v !== '' && isFinite(+v); };
    function fmt(m, v) { if (!n(v)) return '—'; var s = (+v).toLocaleString('en-US', { minimumFractionDigits: DP[m] || 0, maximumFractionDigits: DP[m] || 0 }); return m === 'gold' ? '$' + s : s; }
    function events(fc, v) {   // the veteran's grouped cards and the strategist's calendar, once each
      var seen = {}, out = [];
      ((v && v.events) || []).forEach(function (e) { out.push({ at: e.at, country: e.country, title: (e.titles && e.titles.length > 1 ? e.titles.join(', ') : e.title), released: !!e.released, move: e.expMovePct }); });
      ((fc && fc.playbook) || []).forEach(function (e) { out.push({ at: e.at, country: e.country, title: e.title, released: e.actual != null, move: e.expMovePct && e.expMovePct.gold }); });
      return out.filter(function (e) { if (!e || !e.at || isNaN(Date.parse(e.at))) return false; var k = e.at + '|' + e.country; if (seen[k]) return false; seen[k] = 1; return true; })
        .sort(function (a, b) { return Date.parse(a.at) - Date.parse(b.at); });
    }
    function reaches(country) { var c = String(country || '').toUpperCase(); return Object.keys(CCY).filter(function (m) { return CCY[m].indexOf(c) >= 0; }); }
    function within(fc, v, now, h0, h1) { return events(fc, v).map(function (e) { var h = (Date.parse(e.at) - now) / 36e5; return { at: e.at, country: e.country, title: e.title, released: e.released, move: e.move, h: h, markets: reaches(e.country) }; })
      .filter(function (e) { return e.h >= h0 && e.h <= h1; }); }
    function inH(h) { return h < 0 ? Math.round(-h * 60) + ' min ago' : h < 1 ? 'in ' + Math.max(1, Math.round(h * 60)) + ' min' : h < 48 ? 'in ' + Math.round(h) + ' h' : 'in ' + Math.round(h / 24) + ' days'; }
    function lean(a) { if (!a || !n(a.pUp)) return null; var d = a.pUp - 0.5; return d >= LEAN ? 'up' : d <= -LEAN ? 'down' : 'flat'; }
    function cotOf(m, cot) { var k = COT[m]; if (!k || !cot || !cot.markets) return null; var x = cot.markets.filter(function (c) { return c.k === k[0]; })[0];
      if (!x || !n(x.pct1y)) return null; var p = +x.pct1y, side = p >= 90 ? (k[1] > 0 ? 'buy' : 'sell') : p <= 10 ? (k[1] > 0 ? 'sell' : 'buy') : null;
      return { pct: p, crowded: side, asOf: x.asOf, who: x.who, chg1: n(x.chg1) ? +x.chg1 : null, sign: k[1] }; }
    function goldPx(fc, v) { var L = v && v.summary && v.summary.levels; return L && L.mark && n(L.mark.px) ? +L.mark.px : (fc && fc.assets && fc.assets.gold && n(fc.assets.gold.last) ? +fc.assets.gold.last : (L && n(L.px) ? +L.px : null)); }
    function levels(v) { var g = v && v.briefing && v.briefing.levels && v.briefing.levels.gold; return (g && g.list || []).filter(function (l) { return l && n(l.price); }); }
    function nearest(list, px) {   // the nearest level on each side of the price NOW (not of the close the list was built on)
      var up = null, dn = null; list.forEach(function (l) { if (l.price > px && (!up || l.price < up.price)) up = l; if (l.price < px && (!dn || l.price > dn.price)) dn = l; });
      return { above: up, below: dn };
    }
    function calls(v, h) { var o = v && v.outlook && v.outlook[h]; return { by: o && o.by, from: o && o.from, asOf: v && v.outlook && v.outlook.anchor && v.outlook.anchor.asOf, list: ((o && o.list) || []).filter(function (c) { return c && n(c.p); }).map(function (c) {
      return { claim: c.claim, p: +c.p, base: n(c.baseP) ? +c.baseP : null, asset: c.asset, kind: c.kind, lo: n(c.lo) ? +c.lo : null, hi: n(c.hi) ? +c.hi : null, level: n(c.level) ? +c.level : null, pct: n(c.pct) ? +c.pct : null, by: c.by || (o && o.by), stretch: /stretch/.test(c.claim || '') }; }) }; }
    function hyps(v, h) { return ((v && v.briefing && v.briefing.hypotheses) || []).filter(function (x) { return x && x.horizon === h && n(x.p); }).map(function (x) {
      return { slot: x.slot, claim: x.claim, p: +x.p, base: x.base && n(x.base.all) ? +x.base.all : null, by: x.by, invalid: x.invalid, asset: x.asset, kind: x.kind,
        level: n(x.level) ? +x.level : null, guard: n(x.guard) ? +x.guard : null, lo: n(x.lo) ? +x.lo : null, hi: n(x.hi) ? +x.hi : null }; }); }
    function scoreHist(fc) { var g = fc && fc.goldScore; if (!g || !g.ok) return []; var h = (g.hist && g.hist.length ? g.hist : []).filter(function (x) { return x && n(x[1]); });
      if (!h.length && g.path) h = g.path.map(function (s, i) { return [null, s]; }).filter(function (x) { return n(x[1]); });
      return h.map(function (x) { return { at: x[0], s: +x[1] }; }); }
    // Where a call stands NOW: the price now (gold: the strategist's mark; the DXY: the strategist's proxy) against the call's
    // level. A reading of the price, not a close: the record is scored on daily closes (council/outlook.mjs resolveCall).
    function status(x, gpx, dpx) {
      var dxy = x.asset === 'dxy', px = dxy ? dpx : gpx, L = x.level; if (px == null) return null;
      var f = function (v) { return dxy ? (+v).toFixed(2) : fmt('gold', v); }, pc = function (a, b) { return (b / a - 1) * 100; };
      var sg = function (v) { return (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(1) + '%'; };
      switch (x.kind) {
        // 6 Dec 2026: within 0.05% of the level the price sits on it: "Off track now … needs +0.0%" read as a contradiction
        case 'closeAbove': case 'pairUp': case 'pairDown': if (L == null) return null; if (Math.abs(pc(px, L)) < 0.05) return { ok: null, text: 'On ' + f(L) + ' now: the next close decides' };
          if (x.kind === 'pairDown') return px < L ? { ok: true, text: 'Below ' + f(L) + ' now' } : { ok: false, text: 'Above ' + f(L) + ' now: needs ' + sg(pc(px, L)) };
          return px > L ? { ok: true, text: 'Above ' + f(L) + ' now' } : { ok: false, text: 'Below ' + f(L) + ' now: needs ' + sg(pc(px, L)) };
        case 'touchUp': if (L == null) return null; return px >= L ? { ok: true, text: 'At or above ' + f(L) + ' now' } : { ok: null, text: f(L) + ' is ' + sg(pc(px, L)) + ' away' };
        case 'touchDown': if (L == null) return null; return px <= L ? { ok: true, text: 'At or below ' + f(L) + ' now' } : { ok: null, text: f(L) + ' is ' + sg(pc(px, L)) + ' away' };
        case 'range': case 'stayInside': if (x.lo == null || x.hi == null) return null;
          if (px >= x.lo && px <= x.hi) return { ok: true, text: 'Inside ' + f(x.lo) + '–' + f(x.hi) + ' now' };
          return { ok: x.kind === 'stayInside' ? false : null, text: (px < x.lo ? Math.abs(pc(x.lo, px)).toFixed(1) + '% below the band' : Math.abs(pc(x.hi, px)).toFixed(1) + '% above the band') + (x.kind === 'stayInside' ? ': a daily close out there ends it' : ' now') };
        case 'bigMove': if (L == null || x.pct == null) return null; var mv = Math.abs(px / L - 1) * 100, need = x.pct * 100;
          return mv >= need ? { ok: true, text: 'Moved ' + mv.toFixed(1) + '% so far' } : { ok: null, text: 'Moved ' + mv.toFixed(1) + '% of the ' + need.toFixed(1) + '% needed' };
        case 'firstTouchUp': case 'firstTouchDown': if (L == null || x.guard == null) return null; var up = L > x.guard;   // geometry, not the name
          if (up ? px <= x.guard : px >= x.guard) return { ok: false, text: (up ? 'Below' : 'Above') + ' the guard ' + f(x.guard) + ' now: a daily close there ends it' };
          if (up ? px >= L : px <= L) return { ok: true, text: 'At the target ' + f(L) + ' now' };
          return { ok: null, text: 'Target ' + sg(pc(px, L)) + ' away, guard ' + sg(pc(px, x.guard)) };
      }
      return null;
    }
    // daily closes still to come up to the due date's (weekdays, gold's 17:00 New York close taken as 22:00 UTC); today's counts until it is in
    function daysLeft(by, now) {
      var due = Date.parse(String(by || '') + 'T22:00:00Z'); if (isNaN(due)) return null; if (due < now) return -1;
      var d = new Date(now), k = 0; d.setUTCHours(22, 0, 0, 0); if (d.getTime() < now) d.setUTCDate(d.getUTCDate() + 1);
      while (d.getTime() <= due) { var w = d.getUTCDay(); if (w > 0 && w < 6) k++; d.setUTCDate(d.getUTCDate() + 1); } return k;
    }
    function leftText(k) { return k == null ? '' : k <= 0 ? 'its last close is in: scored on the next run' : k === 1 ? '1 daily close left' : k + ' daily closes left'; }
    function withStatus(list, gpx, dpx, now) { return list.map(function (x) { var o = {}; for (var k in x) o[k] = x[k]; o.now = status(x, gpx, dpx); o.left = leftText(daysLeft(x.by, now)); return o; }); }
    // the next release with its hot / in-line / cool cases (council/playbook.mjs, veteran.json events), within 72 hours
    function nextRelease(v, now) { var e = ((v && v.events) || []).filter(function (e) { return e && !e.released && e.scenarios && e.scenarios.length && Date.parse(e.at) >= now - 30 * 60e3; })
        .sort(function (a, b) { return Date.parse(a.at) - Date.parse(b.at); })[0]; if (!e) return null; var x = (e.expectations || [])[0] || {};
      return { title: (e.titles && e.titles.length > 1 ? e.titles.join(', ') : e.title), country: e.country, at: e.at, h: (Date.parse(e.at) - now) / 36e5, consensus: x.consensus || null, previous: x.previous || null,
        move: e.expMovePct, scenarios: e.scenarios.map(function (c) { return { name: c.name, when: c.when, path: c.path, usd: c.usd, gold: c.gold, action: c.action }; }), label: e.label || 'Descriptive, not a tested edge.' }; }
    // TODAY: leans, today's range, releases in 24 h, the mood, gold's nearest levels
    function day(fc, v, cot, now) {
      var mk = Object.keys(NAME).filter(function (m) { return fc && fc.assets && fc.assets[m]; }), ev = within(fc, v, now, -AFTER_H, 24);
      var rows = mk.map(function (m) { var a = fc.assets[m], mv = n(a.expMovePct) ? +a.expMovePct : null, last = m === 'gold' ? goldPx(fc, v) : (n(a.last) ? +a.last : null);
        var nx = ev.filter(function (e) { return e.markets.indexOf(m) >= 0; })[0] || null;
        return { m: m, name: NAME[m], lean: lean(a), pUp: n(a.pUp) ? +a.pUp : null, move: mv, last: last, lo: last != null && mv != null ? last * (1 - mv / 100) : null, hi: last != null && mv != null ? last * (1 + mv / 100) : null,
          volRatio: n(a.volRatio) ? +a.volRatio : null, next: nx, wait: !!(nx && nx.h <= NEAR_H), cot: cotOf(m, cot) }; });
      var rg = (fc && fc.regime) || {}, vix = n(rg.vix) ? +rg.vix : null, inv = n(rg.vixTermRatio) && +rg.vixTermRatio >= 1, hotM = rows.filter(function (r) { return r.volRatio != null && r.volRatio >= 1.3; }).map(function (r) { return r.name; });
      var mood = { vix: vix, inverted: inv, hot: (vix != null && vix >= 25) || inv || hotM.length > 0, wide: hotM };
      var px = goldPx(fc, v), lv = px != null ? nearest(levels(v), px) : { above: null, below: null };
      if (px != null && !lv.below) lv.below = { price: Math.floor((px - 0.01) / 50) * 50, label: 'Round number (price is under every level he tracks)', made: true };
      if (px != null && !lv.above) lv.above = { price: Math.ceil((px + 0.01) / 50) * 50, label: 'Round number (price is over every level he tracks)', made: true };
      var ups = rows.filter(function (r) { return r.lean === 'up'; }).length, dns = rows.filter(function (r) { return r.lean === 'down'; }).length, w = rows.filter(function (r) { return r.wait; }).length;
      var take = (ups + dns ? 'Macro leans ' + [ups ? 'up on ' + ups : '', dns ? 'down on ' + dns : ''].filter(Boolean).join(' and ') + ' of ' + rows.length + ' markets today' : 'No macro lean on any market today')
        + (ev.length ? '; ' + ev.length + ' release' + (ev.length > 1 ? 's' : '') + ' in the next 24 hours' + (w ? ' (' + w + ' market' + (w > 1 ? 's' : '') + ': wait for the print)'
          : ev.every(function (e) { return !e.markets.length; }) ? ' (' + ev.map(function (e) { return e.country || '?'; }).filter(function (c, i, a) { return a.indexOf(c) === i; }).join(', ') + ': none of these five markets directly)' : '') : '; no release in the next 24 hours')
        + (mood.hot ? '; stress is up' : '') + '. Leans, not calls.';
      return { rows: rows, events: ev, mood: mood, gold: { px: px, above: lv.above, below: lv.below }, release: nextRelease(v, now), take: take };
    }
    // THIS WEEK: the veteran's week calls and hypotheses, the week's releases, what changed, positioning, the score against last week
    function week(fc, v, cot, now) {
      var c = calls(v, 'week'), hy = hyps(v, 'week'), ev = within(fc, v, now, -12, 7 * 24), sh = scoreHist(fc), gp = goldPx(fc, v), dp = fc && fc.regime && n(fc.regime.dxyProxy) ? +fc.regime.dxyProxy : null;
      c.list = withStatus(c.list, gp, dp, now); hy = withStatus(hy, gp, dp, now);
      var px = goldPx(fc, v), wk = levels(v).filter(function (l) { return l.kind === 'week' || (l.kind === 'range60' && /^Week/.test(l.label || '')); }).sort(function (a, b) { return b.price - a.price; });
      var pos = Object.keys(COT).map(function (m) { var x = cotOf(m, cot); return x ? { m: m, name: NAME[m], pct: x.pct, crowded: x.crowded, chg1: x.chg1, sign: x.sign, who: x.who, asOf: x.asOf } : null; }).filter(Boolean);
      var sNow = sh.length ? sh[sh.length - 1].s : null, sPrev = sh.length > 1 ? sh[sh.length - 2].s : null;
      var up = c.list.filter(function (x) { return x.asset === 'gold' && x.kind === 'closeAbove'; })[0], rng = c.list.filter(function (x) { return x.asset === 'gold' && x.kind === 'range'; })[0];
      var take = (up ? 'This week (to ' + c.by + '): ' + Math.round(up.p * 100) + '% chance gold closes above ' + (c.from || 'the anchor') + (up.base != null ? ' (base ' + Math.round(up.base * 100) + '%)' : '') : 'No week call on file')
        + (rng ? '; 60% range ' + fmt('gold', rng.lo || numFrom(rng.claim, 0)) + '–' + fmt('gold', rng.hi || numFrom(rng.claim, 1)) : '')
        + '; ' + (ev.length ? ev.length + ' release' + (ev.length > 1 ? 's' : '') + ' on the calendar' : 'no release on the calendar') + '.';
      return { by: c.by, from: c.from, asOf: c.asOf, calls: c.list.filter(function (x) { return x.asset === 'gold' && !x.stretch; }), stretch: c.list.filter(function (x) { return x.asset === 'gold' && x.stretch; }),
        other: c.list.filter(function (x) { return x.asset !== 'gold'; }), hyps: hy, events: ev, changes: ((v && v.changes && v.changes.items) || []).slice(0, 8),
        since: v && v.changes && v.changes.sinceWeek, news: (v && v.newsAhead && v.newsAhead.items) || [], positioning: pos, score: { now: sNow, prev: sPrev }, levels: wk, px: px, take: take };
    }
    function numFrom(claim, i) { var m = String(claim || '').match(/\$([\d,]+(?:\.\d+)?)/g); return m && m[i] ? +m[i].replace(/[$,]/g, '') : null; }
    // THIS MONTH: the veteran's month calls and hypotheses, the slower levels, the score path, the record so far
    function month(fc, v, now) {
      var c = calls(v, 'month'), hy = hyps(v, 'month'), sh = scoreHist(fc).slice(-8), px = goldPx(fc, v), dp = fc && fc.regime && n(fc.regime.dxyProxy) ? +fc.regime.dxyProxy : null;
      c.list = withStatus(c.list, px, dp, now); hy = withStatus(hy, px, dp, now);
      var lv = levels(v).filter(function (l) { return l.kind === 'month' || l.kind === 'sma' || l.kind === 'range' || (l.kind === 'range60' && /^Month/.test(l.label || '')); }).sort(function (a, b) { return b.price - a.price; });
      var cal = (v && v.calibration) || {}, led = (v && v.ledger) || {}, need = cal.need && n(cal.need.scored) ? +cal.need.scored : 30, scored = n(cal.n) ? +cal.n : 0;
      var track = { scored: scored, need: need, judged: scored >= need && cal.state !== 'waiting', issued: n(led.issued) ? +led.issued : null, resolved: n(led.resolved) ? +led.resolved : null };
      var up = c.list.filter(function (x) { return x.asset === 'gold' && x.kind === 'closeAbove'; })[0], first = sh.length ? sh[0].s : null, last = sh.length ? sh[sh.length - 1].s : null;
      var take = (up ? 'This month (to ' + c.by + '): ' + Math.round(up.p * 100) + '% chance gold closes above ' + (c.from || 'the anchor') + (up.base != null ? ' (base ' + Math.round(up.base * 100) + '%)' : '') : 'No month call on file')
        + (first != null && last != null && sh.length > 1 ? '; Gold Macro Score ' + sgn(last) + ' (' + sgn(first) + ' ' + (sh.length - 1) + ' weeks ago)' : '')
        + '; ' + (track.judged ? 'the record is large enough to judge' : 'record: ' + scored + ' of ' + need + ' calls scored, too few to judge') + '.';
      return { by: c.by, from: c.from, asOf: c.asOf, calls: c.list.filter(function (x) { return x.asset === 'gold' && !x.stretch; }), stretch: c.list.filter(function (x) { return x.asset === 'gold' && x.stretch; }),
        other: c.list.filter(function (x) { return x.asset !== 'gold'; }), hyps: hy, levels: lv, px: px, score: sh, track: track, take: take };
    }
    function sgn(x) { return (x > 0 ? '+' : x < 0 ? '−' : '') + Math.abs(x).toFixed(2); }
    // the view as plain text, to paste into a note or a message (Copy as text)
    function text(view, r, now) {
      var d = new Date(now).toISOString().slice(0, 16).replace('T', ' ') + ' UTC', L = ['Aureum Desk · Macro read · ' + (view === 'day' ? 'Today' : view === 'week' ? 'This week' : 'This month') + ' · ' + d, '', r.take, ''];
      var pct = function (x) { return Math.round(x.p * 100) + '%' + (x.base != null ? ' (base ' + Math.round(x.base * 100) + '%)' : ''); };
      var callLines = function (list) { list.forEach(function (x) { L.push('- ' + pct(x) + ' ' + x.claim + (x.now ? ' · now: ' + x.now.text : '') + (x.left ? ' · ' + x.left : '')); }); };
      if (view === 'day') {
        r.rows.forEach(function (x) { L.push('- ' + x.name + ': ' + (x.lean === 'up' ? 'leans up ' + Math.round(x.pUp * 100) + '%' : x.lean === 'down' ? 'leans down ' + Math.round(100 - x.pUp * 100) + '%' : 'no lean')
          + (x.move != null ? ' · normal day ±' + x.move + '%' + (x.lo != null ? ' (' + fmt(x.m, x.lo) + '–' + fmt(x.m, x.hi) + ')' : '') : '') + (x.next ? ' · ' + (x.wait ? 'WAIT: ' : 'next: ') + (x.next.country ? x.next.country + ' ' : '') + x.next.title + ' ' + inH(x.next.h) : '') + (x.cot && x.cot.crowded ? ' · crowded ' + x.cot.crowded : '')); });
        if (r.gold.px != null) L.push('', 'Gold ' + fmt('gold', r.gold.px) + ': above ' + (r.gold.above ? fmt('gold', r.gold.above.price) + ' (' + r.gold.above.label + ')' : 'none') + ', below ' + (r.gold.below ? fmt('gold', r.gold.below.price) + ' (' + r.gold.below.label + ')' : 'none'));
        if (r.release) { L.push('', 'Next release: ' + (typeof evName === 'function' ? evName(r.release.country, r.release.title) : (r.release.country ? r.release.country + ' ' : '') + r.release.title) + ' ' + inH(r.release.h) + (r.release.consensus ? ' · consensus ' + r.release.consensus : '') + (r.release.previous ? ' · previous ' + r.release.previous : ''));
          r.release.scenarios.forEach(function (c) { L.push('- ' + c.name + ' (' + c.when + '): ' + c.usd + '; gold: ' + c.gold); }); }
      } else {
        L.push((view === 'week' ? 'Week' : 'Month') + ' calls to ' + (r.by || '?') + ', issued from the ' + (r.asOf || 'last') + ' close (' + (r.from || '?') + '):'); callLines(r.calls);
        if (r.hyps.length) { L.push('', 'Hypotheses:'); callLines(r.hyps); }
        if (r.other && r.other.length && view === 'month') { L.push('', 'The dollar:'); callLines(r.other); }
        if (view === 'week' && r.events.length) { L.push('', 'Releases:'); r.events.forEach(function (e) { L.push('- ' + new Date(e.at).toISOString().slice(0, 16).replace('T', ' ') + ' UTC ' + (e.country ? e.country + ' ' : '') + e.title); }); }
        if (view === 'week' && r.news && r.news.length) { L.push('', 'What the 2022-24 record says (facts, not forecasts):'); r.news.forEach(function (y) { L.push('- ' + y.title + ': ' + y.point); }); }
      }
      L.push('', 'Context, not a signal: none of these readings has passed a test as an edge. Paper only.');
      return L.join('\n');
    }
    return { day: day, week: week, month: month, text: text, status: status, daysLeft: daysLeft, lean: lean, cotOf: cotOf, events: events, inH: inH, fmt: fmt, sgn: sgn, nearest: nearest, NAME: NAME, MARKETS: Object.keys(NAME) };
  })();
  var PL = { view: 'day', data: null };
  try { var pl0 = localStorage.getItem('mdPlan'); if (pl0 === 'week' || pl0 === 'month') PL.view = pl0; } catch (e) {}
  function plChip(state, word) { return '<span class="tc-st ' + state + '">' + esc(word) + '</span>'; }
  function plOrd(x) { x = Math.round(x); var t = x % 100, u = x % 10; return x + (t >= 11 && t <= 13 ? 'th' : u === 1 ? 'st' : u === 2 ? 'nd' : u === 3 ? 'rd' : 'th'); }
  function plPct(p, b) { return '<b>' + Math.round(p * 100) + '%<span class="d">' + (b != null ? 'base ' + Math.round(b * 100) + '%' + (Math.round((p - b) * 100) ? ' · ' + (p > b ? '+' : '−') + Math.abs(Math.round((p - b) * 100)) + ' pts' : '') : 'no base') + '</span></b>'; }
  function plNow(x) { return (x.now ? '<br>' + plChip(x.now.ok === true ? 'with' : x.now.ok === false ? 'against' : 'neutral', x.now.ok === true ? 'On track now' : x.now.ok === false ? 'Off track now' : 'Open') + ' <small>' + esc(x.now.text) + '</small>' : '') + (x.left ? ' <small>· ' + esc(x.left) + '</small>' : ''); }
  function plCalls(list) { return '<ul class="pl-list">' + list.map(function (x) { return '<li class="pl-call">' + plPct(x.p, x.base) + '<span>' + esc(x.claim) + plNow(x) + '</span></li>'; }).join('') + '</ul>'; }
  function plHyps(list) { return list.length ? '<ul class="pl-list">' + list.map(function (x) { return '<li class="pl-call">' + plPct(x.p, x.base) + '<span>' + esc(x.claim) + plNow(x) + (x.invalid ? '<br><small>Wrong if: ' + esc(x.invalid) + '</small>' : '') + '</span></li>'; }).join('') + '</ul>' : ''; }
  var PL_NOWNOTE = '<p class="note">"Now" reads the price now, not a close: the record is scored on daily closes.</p>';
  function plEvents(list, now) { var M = MD_PLAN; return list.length ? '<ul class="pl-list">' + list.map(function (e) {
      var d = new Date(e.at), when = d.toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
      return '<li><b>' + esc(when) + '</b><span>' + (e.h <= 1 && e.h >= -0.5 ? plChip('wait', 'Wait') + ' ' : '') + esc(evName(e.country, e.title, 1)) + ' <span class="d">' + esc(M.inH(e.h)) + (e.released ? ' · printed' : '') + (e.markets.length ? ' · reaches ' + e.markets.map(function (m) { return M.NAME[m]; }).join(', ') : '') + (e.move != null ? ' · gold ±' + e.move + '% on a typical day like it' : '') + '</span></span></li>'; }).join('') + '</ul>'
    : '<p class="note">No release on the calendar the strategist read.</p>'; }
  // 6 Dec 2026: two levels at the same price ("November low" and "13-week low", both $3,427) are one row with both names
  function plMerge(list) { var out = []; (list || []).forEach(function (l) { var d = out.find(function (o) { return Math.round(o.price) === Math.round(l.price); });
    if (d) { d.label += ' = ' + String(l.label).charAt(0).toLowerCase() + String(l.label).slice(1); if (l.why && d.why !== l.why) d.why = (d.why ? d.why + ' ' : '') + l.why; } else out.push({ price: l.price, label: String(l.label), why: l.why }); }); return out; }
  function plLevels(list, px) { var M = MD_PLAN; return '<ul class="pl-list">' + plMerge(list).map(function (l) { return '<li><b>' + esc(M.fmt('gold', l.price)) + '</b><span>' + esc(l.label) + ' <span class="d">' + (px ? (l.price > px ? '▲ ' : '▼ ') + Math.abs((l.price - px) / px * 100).toFixed(1) + '% from the price now' : '') + '</span>' + (l.why ? '<br><small>' + esc(l.why) + '</small>' : '') + '</span></li>'; }).join('') + '</ul>'; }
  function renderPlan(fc, v, cot) {
    var card = $('c-plan'); if (!fc || !fc.assets) { card.hidden = true; return; } card.hidden = false; PL.data = { fc: fc, v: v, cot: cot }; drawPlan();
  }
  function drawPlan() {
    var D = PL.data; if (!D) return; var M = MD_PLAN, now = Date.now(), r, h = '';
    if (PL.view === 'day') { r = M.day(D.fc, D.v, D.cot, now);
      // 6 Dec 2026: with no release in the next 24 hours the column said "None" five times; it is left out, and the heading says so once
      var anyNx = r.rows.some(function (x) { return x.next; });
      h = '<h4 role="heading" aria-level="3">Market by market <small>the strategist\'s lean for the next close, and today\'s normal range around the price' + (anyNx ? '' : ' · no release in the next 24 hours') + '</small></h4><div class="tc-tw" role="region" tabindex="0" aria-label="Today, market by market"><table><thead><tr><th scope="col">Market</th><th scope="col">Lean</th><th scope="col">A normal day</th>' + (anyNx ? '<th scope="col">Next release, 24 h</th>' : '') + '<th scope="col">Positioning</th></tr></thead><tbody>'
        + r.rows.map(function (x) { var le = x.lean === 'up' ? plChip('with', 'Up ' + Math.round(x.pUp * 100) + '%') : x.lean === 'down' ? plChip('against', 'Down ' + Math.round(100 - x.pUp * 100) + '%') : plChip('neutral', 'No lean');
          var nx = x.next ? (x.wait ? plChip('wait', 'Wait') : plChip('caution', 'Watch')) + ' ' + esc(evName(x.next.country, x.next.title)) + ' <small>' + esc(M.inH(x.next.h)) + '</small>' : plChip('clear', 'None');
          return '<tr><th scope="row">' + esc(x.name) + '</th><td>' + le + '</td><td class="n">' + (x.move != null ? '±' + x.move + '%' : '—') + (x.lo != null ? '<br><small>' + esc(M.fmt(x.m, x.lo)) + ' – ' + esc(M.fmt(x.m, x.hi)) + '</small>' : '') + (x.volRatio != null && x.volRatio >= 1.3 ? '<br><small>' + x.volRatio.toFixed(1) + '\u00D7 usual</small>' : '') + '</td>' + (anyNx ? '<td>' + nx + '</td>' : '') + '<td>' + (x.cot ? '<span title="Where speculators\' net position sits in its 3-year range: 0 is the most short, 100 the most long">' + plOrd(x.cot.pct) + ' percentile</span>' + (x.cot.crowded ? ' · <b>crowded ' + x.cot.crowded + '</b>' : '') : '<span class="rf-nd">no report</span>') + '</td></tr>'; }).join('') + '</tbody></table></div>'
        + (r.gold.px != null ? '<h4>Gold\'s nearest levels <small>from the price now, ' + esc(M.fmt('gold', r.gold.px)) + '</small></h4><div class="pl-lv"><div>Above' + (r.gold.above ? '<b>' + esc(M.fmt('gold', r.gold.above.price)) + '</b>' + esc(r.gold.above.label) + ' · ' + ((r.gold.above.price - r.gold.px) / r.gold.px * 100).toFixed(1) + '% away' : '<b>—</b>none on his list') + '</div><div>Below' + (r.gold.below ? '<b>' + esc(M.fmt('gold', r.gold.below.price)) + '</b>' + esc(r.gold.below.label) + ' · ' + ((r.gold.px - r.gold.below.price) / r.gold.px * 100).toFixed(1) + '% away' : '<b>—</b>none on his list') + '</div></div>' : '')
        + (r.release ? '<h4>Next release: ' + esc(evName(r.release.country, r.release.title)) + ' <small>' + esc(M.inH(r.release.h)) + (r.release.consensus ? ' · consensus ' + esc(r.release.consensus) : '') + (r.release.previous ? ' · previous ' + esc(r.release.previous) : '') + (r.release.move != null ? ' · gold ±' + r.release.move + '% on a normal day' : '') + '</small></h4><ul class="pl-list">'
          + r.release.scenarios.map(function (c) { var nn = !r.release.consensus && !r.release.previous; return '<li><b>' + esc(c.name) + '<span class="d">' + esc(caseWhen(c.when, nn)) + '</span></b><span>' + esc([c.path, c.usd, 'gold: ' + String(c.gold || '').replace(/\s*\(strategist: n\/a\)/g, '')].filter(Boolean).join(' · ')) + '<br><small>' + esc(c.action || '') + '</small></span></li>'; }).join('') + '</ul><p class="note">' + esc(r.release.label) + ' The playbook\'s reading of each case, from past releases of the same kind where there are any.</p>' : '')
        + '<h4>Releases in the next 24 hours <small>the playbook acts after the print, not before</small></h4>' + plEvents(r.events, now)
        + '<h4>Mood</h4><p class="note" style="margin-top:0">' + (r.mood.vix != null ? 'VIX ' + r.mood.vix.toFixed(1) + (r.mood.inverted ? ', its curve inverted (stress)' : '') + '. ' : '') + (r.mood.wide.length ? 'Moving more than usual: ' + esc(r.mood.wide.join(', ')) + '. ' : '') + (r.mood.hot ? 'Moves can run larger than usual: a stop of the usual size is hit more easily.' : 'Calm by these measures.') + '</p>';
    } else if (PL.view === 'week') { r = M.week(D.fc, D.v, D.cot, now);
      h = PL_NOWNOTE.replace('<p class="note">', '<p class="note" style="margin:0">') + '<h4>The veteran\'s week calls <small>to ' + esc(r.by || '—') + ' · issued once a week from the ' + esc(r.asOf || 'last') + ' close, ' + esc(r.from || '—') + ' ("today\'s close" in a call means that close) · his chance against the base rate of all weeks since 2007</small></h4>' + (r.calls.length ? plCalls(r.calls) : '<p class="note">No week call on file.</p>')
        + (r.hyps.length ? '<h4>His hypotheses for the week <small>and what proves them wrong</small></h4>' + plHyps(r.hyps) : '')
        + (r.levels.length ? '<h4>The week\'s levels</h4>' + plLevels(r.levels, r.px) : '')
        + '<h4>Releases this week</h4>' + plEvents(r.events, now)
        + (r.news.length ? '<h4>What the 2022-24 record says about them <small>facts from the veteran\'s release ledgers, not forecasts</small></h4><ul class="pl-list">' + r.news.map(function (y) { return '<li><b>' + esc(y.title) + '<span class="d">' + esc(new Date(y.at).toISOString().slice(0, 16).replace('T', ' ')) + ' UTC</span></b><span>' + esc(y.point) + '</span></li>'; }).join('') + '</ul>' : '')
        + (r.changes.length ? '<h4>What changed since last week <small>' + esc(r.since ? 'since the week of ' + r.since : '') + '</small></h4><ul class="pl-list">' + r.changes.map(function (c) { return '<li><b>' + esc(String(c.area || '').replace(/^./, function (x) { return x.toUpperCase(); })) + '</b><span>' + esc(c.text) + '</span></li>'; }).join('') + '</ul>' : '')
        + (r.score.now != null ? '<h4>Gold Macro Score</h4><p class="note" style="margin-top:0">Now ' + M.sgn(r.score.now) + (r.score.prev != null ? ', last week ' + M.sgn(r.score.prev) + ' (' + (Math.abs(r.score.now - r.score.prev) < 0.05 ? 'about unchanged' : r.score.now > r.score.prev ? 'more support for a buy' : 'less support for a buy') + ')' : '') + '. Read for buys only (above +0.25 supports one); in sample, not proven.</p>' : '')
        + (r.positioning.length ? '<h4>Positioning <small>speculators, 3-year percentile, and the week\'s change in their net</small></h4><ul class="pl-list">' + r.positioning.map(function (p) { return '<li><b>' + esc(p.name) + '</b><span>' + plOrd(p.pct) + ' percentile' + (p.crowded ? ' · <b>crowded ' + p.crowded + '</b>' : '') + (p.chg1 != null ? ' · net ' + (p.chg1 >= 0 ? '+' : '−') + Math.abs(p.chg1).toLocaleString('en-US') + ' contracts this week' + (p.sign < 0 ? ' (yen futures)' : '') : '') + ' <span class="d">' + esc(p.who || '') + (p.asOf ? ' · report of ' + esc(p.asOf) : '') + '</span></span></li>'; }).join('') + '</ul><p class="note">Context only: the pre-registered positioning test found no edge.</p>' : '');
    } else { r = M.month(D.fc, D.v, now);
      h = PL_NOWNOTE.replace('<p class="note">', '<p class="note" style="margin:0">') + '<h4>The veteran\'s month calls <small>to ' + esc(r.by || '—') + ' · issued from the ' + esc(r.asOf || 'last') + ' close, ' + esc(r.from || '—') + ' · his chance against the base rate</small></h4>' + (r.calls.length ? plCalls(r.calls) : '<p class="note">No month call on file.</p>')
        + (r.hyps.length ? '<h4>His hypotheses for the month</h4>' + plHyps(r.hyps) : '')
        + (r.other.length ? '<h4>The dollar</h4>' + plCalls(r.other) : '')
        + (r.levels.length ? '<h4>The slower levels <small>monthly extremes, averages, the quarter\'s range</small></h4>' + plLevels(r.levels, r.px) : '')
        + (r.score.length ? '<h4>Gold Macro Score, week by week</h4><ul class="pl-sc">' + r.score.map(function (x, i) { return '<li' + (i === r.score.length - 1 ? ' class="now"' : '') + '><b>' + M.sgn(x.s) + '</b>' + esc(x.at ? new Date(x.at + 'T00:00:00Z').toLocaleDateString([], { day: 'numeric', month: 'short', timeZone: 'UTC' }) : '') + '</li>'; }).join('') + '</ul><p class="note">Above +0.25 supports a buy; a negative score is never a sell. In sample, not proven out of sample.</p>' : '')
        + '<h4>The record so far</h4><p class="note" style="margin-top:0">' + r.track.scored + ' calls scored; calibration needs ' + r.track.need + (r.track.judged ? ': enough to judge (see Track record).' : ': too few to judge, so read every percentage above as the base rate plus a small tilt.') + (r.track.issued != null ? ' Weekly ledger: ' + r.track.issued + ' issued, ' + (r.track.resolved || 0) + ' resolved.' : '') + '</p>';
    }
    $('pl-take').textContent = r.take; PL.r = r;
    ['day', 'week', 'month'].forEach(function (k) { var p = $('pl-' + k), t = $('pl-t-' + k), on = k === PL.view; p.hidden = !on; if (on) p.innerHTML = dIso(noPath(h)); else p.innerHTML = ''; t.setAttribute('aria-selected', String(on)); t.tabIndex = on ? 0 : -1; });
    if (typeof syncOne === 'function') syncOne();
  }
  $('pl-copy').addEventListener('click', function () { if (!PL.r) return; var t = MD_PLAN.text(PL.view, PL.r, Date.now()), b = this;
    var done = function (ok) { b.textContent = ok ? 'Copied' : 'Copy failed'; setTimeout(function () { b.textContent = 'Copy as text'; }, 1800); };
    var fb = function () { try { var a = document.createElement('textarea'); a.value = t; a.setAttribute('readonly', ''); a.style.position = 'fixed'; a.style.opacity = '0'; document.body.appendChild(a); a.select(); var ok = document.execCommand('copy'); a.remove(); done(ok); } catch (e) { done(false); } };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(function () { done(true); }, fb); else fb(); });
  document.querySelector('.pl-tabs').addEventListener('click', function (e) { var b = e.target.closest('button[data-pl]'); if (!b) return; PL.view = b.dataset.pl; try { localStorage.setItem('mdPlan', PL.view); } catch (x) {} drawPlan(); });
  document.querySelector('.pl-tabs').addEventListener('keydown', function (e) { if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return; var k = ['day', 'week', 'month'], i = (k.indexOf(PL.view) + (e.key === 'ArrowRight' ? 1 : 2)) % 3;
    PL.view = k[i]; try { localStorage.setItem('mdPlan', PL.view); } catch (x) {} drawPlan(); $('pl-t-' + PL.view).focus(); });
  function renderEcon(d) { var ok = !!(d && window.MXEcon && window.MXEcon.mount($('econ-b'), d)); $('c-econ').hidden = !ok; $('one-s-econ').innerHTML = ok ? window.MXEcon.one(d) : ''; }
  function syncStory() {
    document.querySelectorAll('main .story').forEach(function (sx) { var cards = sx.querySelectorAll('.card, details.deep'), any = false; cards.forEach(function (c) { if (!c.hidden) any = true; }); sx.hidden = !any; });
    document.querySelectorAll('#toc a').forEach(function (a) { var t = document.querySelector(a.getAttribute('href')); a.hidden = !t || t.hidden; });
    if (window.mdSpy) requestAnimationFrame(window.mdSpy);   // the sections moved: mark the one in view again
  }
  // the contents chips: the section in view is marked (aria-current), on wide screens only (CSS hides the bar on phones)
  // 6 Dec 2026: the chip marked the FIRST section touching a band under the bar, so the tail of "Next release" kept its chip lit while
  // "Your read" filled the screen; the marked section is now the last one, in the bar's order, whose top has passed 45 % of the
  // window (the one being read), checked once a frame while scrolling
  var spyT = 0, spy = function () { spyT = 0; var cur = null, line = Math.max(150, innerHeight * 0.45); document.querySelectorAll('#toc a').forEach(function (a) { var sx = document.querySelector(a.getAttribute('href')); if (!sx || sx.hidden || !sx.offsetParent) return; if (!cur || sx.getBoundingClientRect().top <= line) cur = sx.id; });
      document.querySelectorAll('#toc a').forEach(function (a) { if (cur && a.getAttribute('href') === '#' + cur) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); }); };
  window.mdSpy = spy; window.addEventListener('scroll', function () { if (!spyT) spyT = requestAnimationFrame(spy); }, { passive: true }); window.addEventListener('resize', function () { if (!spyT) spyT = requestAnimationFrame(spy); }); setTimeout(spy, 0);
  $('toc').addEventListener('click', function (e) { var a = e.target.closest('a'); if (!a) return; var t = document.querySelector(a.getAttribute('href')); if (t && t.id === 's-deep') $('deep').open = true; });
  $('g-event').addEventListener('click', function (e) { if (e.target.closest('a[href="#s-next"]')) foldSet($('s-next'), true); });   // the glance's link into a folded section opens it
  function load() {
    Promise.all([get('macro/forecast.json'), get('macro/veteran.json'), get('macro/cache.json'), get('macro/veteran-ledger.json'), get('macro/cot.json'), get('macro/redfolder.json'), get('macro/daily-report.json'), get('macro/week-ahead.json'), get('macro/week-review.json'), get('macro/us-economy.json')]).then(function (x) {
      var fc = x[0], v = x[1], cache = x[2], L = x[3], cot = x[4], rf = x[5], dr = x[6], wa = x[7], wr = x[8];
      ((v && v.events) || []).forEach(function (e) { (e.scenarios || []).forEach(function (c) { var m = /^>\s*(.+?)\s+and\s+<\s*(.+)$/.exec(String(c.when || '')); if (m && m[1] === m[2]) c.when = 'at ' + m[1] + ' (one reporting step)'; }); });
      $('when').textContent = fc && fc.at ? 'strategist ' + ago(fc.at) + (v && v.at ? ' · veteran ' + ago(v.at) : '') : 'The macro data could not be read';
      LAST = { fc: fc, v: v }; renderStamp();
      renderEcon(x[9]); renderAhead(wa); tidyText($('c-ahead')); renderReview(wr); usFirst(v); renderGlance(v); renderNext(v); renderScore(fc); renderLadder(v, cache); renderChanges(v); renderCalib(v); renderStrip(fc, v); renderPulse(cache); renderStrat(fc); renderVet(v); renderDebate(v); renderInsights(fc, v, cache); renderResearch(v); renderSource(fc, cache); renderLedger(v, L); renderCalls(v); renderBrief(v); renderCot(cot); ['tab-source', 'tab-cot', 'tab-ledger', 'c-brief'].forEach(function (id) { tidyText($(id)); }); renderPlan(fc, v, cot); renderRed(rf); renderDaily(dr); loadBrief();
      syncStory(); syncOne();
      // the story is display:none while main[data-loading] is set, so a chart drawn above had no width and stayed blank until a
      // resize or the 5-minute reload (the score path, the level ladder, the expectation scale): show the story, then draw
      var m = document.querySelector('main.wrap'); if (m) delete m.dataset.loading;
      redraw();
      // 4 Dec 2026: a #tab-… address (the /veteran/ library link) opened its tab but left the reader at the top, ~14,000 px above it
      if (hashGo) { hashGo = false; var tabT = /^#tab-/.test(location.hash), ht = (simple() || tabT) && openHash(); if (tabT) ht = document.querySelector('.tabs') || ht; if (ht) ht.scrollIntoView({ behavior: 'instant' }); }
      $('foot').textContent = 'Paper only. The strategist and the veteran change no rule, size or trade; the owner decides. Data: the latest runs of the strategist and the veteran, and their record of calls.';
    }).finally(function () { var m = document.querySelector('main.wrap'); if (m) delete m.dataset.loading; });   // the story shows once its cards know whether they have data
  }
  // ---- Veteran library (owner, 8 Nov: "this is our updated veteran macro, insert on the system and deploy it on the website") ----
  // The batch is published at /veteran/ by scripts/veteran-index.mjs; the index lists every document with a title and group.
  var LIB = (/^https?:$/.test(location.protocol) && !/github\.io$/.test(location.hostname) ? '/veteran/' : 'https://raw.githubusercontent.com/vazxanana/macro-dashboard/main/research/macro-veteran/'), LIBI = null, libBusy = false;
  function mdInline(t) { return t.replace(/`([^`]+)`/g, function (m, c) { return '<code>' + c + '</code>'; }).replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<i>$2</i>').replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, function (m, txt, href) { if (/^https?:/.test(href)) return '<a href="' + href + '" target="_blank" rel="noopener">' + txt + '</a>'; return '<a href="#" data-doc="' + href.replace(/^\.\//, '') + '">' + txt + '</a>'; }); }
  // a small Markdown renderer: headings, lists, tables, quotes, fenced code, paragraphs; the text is escaped first
  function md(src, base) { var lines = esc(src).split('\n'), out = [], i = 0, para = [];
    function flush() { if (para.length) { out.push('<p>' + mdInline(para.join(' ')) + '</p>'); para = []; } }
    while (i < lines.length) { var l = lines[i];
      if (/^```/.test(l)) { flush(); var code = []; i++; while (i < lines.length && !/^```/.test(lines[i])) code.push(lines[i++]); i++; out.push('<pre><code>' + code.join('\n') + '</code></pre>'); continue; }
      var h = /^(#{1,4})\s+(.*)$/.exec(l); if (h) { flush(); out.push('<h' + (h[1].length + 2) + ' class="lh' + h[1].length + '">' + mdInline(h[2]) + '</h' + (h[1].length + 2) + '>'); i++; continue; }
      if (/^\s*(-{3,}|\*{3,})\s*$/.test(l)) { flush(); out.push('<hr>'); i++; continue; }
      if (/^\|/.test(l) && i + 1 < lines.length && /^\|?\s*:?-{2,}/.test(lines[i + 1])) { flush(); var head = l.split('|').slice(1, -1), rows = []; i += 2; while (i < lines.length && /^\|/.test(lines[i])) rows.push(lines[i++].split('|').slice(1, -1));
        out.push('<table><thead><tr>' + head.map(function (c) { return '<th>' + mdInline(c.trim()) + '</th>'; }).join('') + '</tr></thead><tbody>' + rows.map(function (r) { return '<tr>' + r.map(function (c) { return '<td>' + mdInline(c.trim()) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table>'); continue; }
      var li = /^\s*([-*]|\d+\.)\s+(.*)$/.exec(l); if (li) { flush(); var ol = /\d/.test(li[1]), items = []; while (i < lines.length && (li = /^\s*([-*]|\d+\.)\s+(.*)$/.exec(lines[i]))) { var it = li[2]; i++; while (i < lines.length && /^\s{2,}\S/.test(lines[i]) && !/^\s*([-*]|\d+\.)\s+/.test(lines[i])) it += ' ' + lines[i++].trim(); items.push('<li>' + mdInline(it) + '</li>'); } out.push((ol ? '<ol>' : '<ul>') + items.join('') + (ol ? '</ol>' : '</ul>')); continue; }
      if (/^>\s?/.test(l)) { flush(); var q = []; while (i < lines.length && /^>\s?/.test(lines[i])) q.push(lines[i++].replace(/^>\s?/, '')); out.push('<blockquote>' + mdInline(q.join(' ')) + '</blockquote>'); continue; }
      if (!l.trim()) { flush(); i++; continue; }
      para.push(l.trim()); i++; }
    flush(); return out.join('\n'); }
  // 6 Dec 2026: the library's own chrome (its header line, What's new, the CPI pilot card) in the page's words: a plain date, no code
  // path in brackets, "12 of 12 pass"; the documents themselves stay as delivered ([data-raw])
  function libLine(t) { return dIso(String(t == null ? '' : t).replace(/\s*\((?:council|api|scripts|research)\/[\w.\/-]+\)/g, '')); }
  function libSub(I) { var T = I && I.validation && I.validation.tests;
    return 'the owner\u2019s research batch, revision ' + (I.version || '?') + (I.prepared ? ' · prepared ' + libLine(I.prepared) : '') + ' · ' + I.docs.length + ' files' + (T && num(+T.tests) ? ' · its own tests: ' + T.passed + ' of ' + T.tests + ' pass' : ''); }
  function libCpi(c) { if (!c || !c.length) { $('vlib-cpi').hidden = true; return; } var p = c[0], rel = new Date(p.releaseUtc);
    $('vlib-cpi').innerHTML = '<div style="color:var(--ink-faint)">Real forecast on the record · core CPI m/m, ' + esc(p.reference) + '</div><b>' + (p.point == null ? 'n/a' : (+p.point).toFixed(3) + '%') + '</b><div>Issued ' + esc(libLine(String(p.issuedAt).slice(0, 16).replace('T', ', '))) + ' UTC · BLS first print ' + (isNaN(rel) ? 'n/a' : esc(libLine(p.releaseUtc.slice(0, 16).replace('T', ', '))) + ' UTC') + '</div><div style="margin-top:4px"><span class="st">' + esc(p.status) + (p.outcome != null ? ' · actual ' + esc(String(p.outcome)) : p.pending ? ' · ' + p.pending + ' resolution attempt' + (p.pending > 1 ? 's' : '') + ' on file, no qualifying first print yet' : '') + '</span></div><div style="margin-top:6px;color:var(--ink-faint)">Scored against the exact one-decimal first-release value; never a revision. One case, so no skill claim.</div>'; }
  function libOpen(pth) { var d = LIBI && LIBI.docs.filter(function (x) { return x.path === pth || x.path === 'references/' + pth || x.path === 'notes/' + pth; })[0]; if (!d) { $('vlib-doc').innerHTML = '<p class="note">Not in the library: ' + esc(pth) + '</p>'; return; }
    document.querySelectorAll('#vlib-nav button').forEach(function (b) { b.setAttribute('aria-current', String(b.dataset.p === d.path)); }); try { localStorage.setItem('mdLibDoc', d.path); } catch (e) {}
    if (d.kind !== 'doc') { $('vlib-doc').innerHTML = '<h3 class="lh1">' + esc(d.title) + '</h3><p class="meta">' + esc(d.kind) + ' · ' + Math.round(d.bytes / 1024) + ' KB</p><p><a href="' + LIB + d.path + '" target="_blank" rel="noopener">Open the file</a>' + (d.kind === 'script' ? ' · a Node tool from the batch; run it from a checkout, never from the browser.' : '') + '</p>'; return; }
    $('vlib-doc').innerHTML = '<p class="note">Loading…</p>';
    fetch(LIB + d.path, { cache: 'no-store' }).then(function (r) { return r.ok ? r.text() : Promise.reject(new Error('HTTP ' + r.status)); }).then(function (t) { $('vlib-doc').innerHTML = '<p class="meta">' + esc(d.path) + (d.date ? ' · ' + esc(d.date) : '') + ' · ' + Math.round(d.bytes / 1024) + ' KB</p>' + md(t); $('vlib-doc').scrollTop = 0;
      $('vlib-doc').querySelectorAll('a[data-doc]').forEach(function (a) { a.addEventListener('click', function (e) { e.preventDefault(); libOpen(a.dataset.doc.split('#')[0]); }); }); }).catch(function (e) { $('vlib-doc').innerHTML = '<p class="note">Could not load: ' + esc(e.message) + '</p>'; }); }
  function loadLib() { if (LIBI || libBusy) return; libBusy = true;
    fetch(LIB + 'index.json', { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (I) { LIBI = I; libBusy = false;
      $('lib-sub').textContent = libSub(I);
      libCpi(I.cpiPilot);
      var wn = $('vlib-new'); if (I.whatsNew && I.whatsNew.length) { wn.hidden = false; wn.innerHTML = '<summary>What’s new in ' + esc(I.newIn || I.version || '') + '</summary><ul>' + I.whatsNew.map(function (l) { return '<li>' + esc(libLine(l)) + '</li>'; }).join('') + '</ul>'; } else wn.hidden = true;
      $('vlib-nav').innerHTML = I.groups.map(function (g) { return '<h4>' + esc(g) + '</h4>' + I.docs.filter(function (d) { return d.group === g; }).map(function (d) { return '<button type="button" data-p="' + esc(d.path) + '">' + esc(d.title) + (d.kind !== 'doc' ? ' <small>' + esc(d.kind) + '</small>' : '') + '</button>'; }).join(''); }).join('');
      $('vlib-nav').querySelectorAll('button').forEach(function (b) { b.addEventListener('click', function () { libOpen(b.dataset.p); }); });
      var first = null; try { first = localStorage.getItem('mdLibDoc'); } catch (e) {} libOpen(first && I.docs.some(function (d) { return d.path === first; }) ? first : (I.docs.filter(function (d) { return /latest-research-batch-status/.test(d.path); }).map(function (d) { return d.path; }).sort().pop() || 'SKILL.md'));
    }).catch(function (e) { libBusy = false; $('vlib-doc').innerHTML = '<p class="note">The library is not published yet (' + esc(e.message) + ').</p>'; }); }
  // tabs (the owner: "i dont like to scroll down all the time"): one lower section at a time, remembered per browser
  var tabs = document.querySelectorAll('.tabs [data-t]'); function showTab(t) { tabs.forEach(function (b) { b.setAttribute('aria-selected', String(b.dataset.t === t)); }); ['debate', 'source', 'cot', 'ledger', 'library'].forEach(function (k) { $('tab-' + k).hidden = k !== t; }); if (t === 'library') loadLib(); try { localStorage.setItem('mdTab', t); } catch (e) {} }
  tabs.forEach(function (b) { b.addEventListener('click', function () { showTab(b.dataset.t); }); }); try { var t0 = /^#tab-(library|cot|ledger|source|debate)$/.test(location.hash) ? location.hash.slice(5) : localStorage.getItem('mdTab'); if (t0 && $('tab-' + t0)) showTab(t0); } catch (e) {}
  window.addEventListener('hashchange', function () { var m = /^#tab-(library|cot|ledger|source|debate)$/.exec(location.hash); if (!m || !$('tab-' + m[1])) return; showTab(m[1]); openHash(); var de = document.documentElement, go = function () { var tb = document.querySelector('.tabs'); if (tb) tb.scrollIntoView({ behavior: 'instant' }); }; de.style.scrollBehavior = 'auto'; go(); setTimeout(go, 60); setTimeout(function () { go(); de.style.scrollBehavior = ''; }, 400); });   // smooth scrolling off for the jump: the browser's own smooth jump to the address would carry the page away   // #tab-library: where /veteran/ sends the visitor (4 Dec 2026)
  // ---- Simple phone view (11 Nov 2026): the head script sets html[data-phone="simple"] on a screen up to 640 px unless this
  // device chose the full view. Sections 2 to 6 (.sfold) then show their title and ONE line, copied from the line the open card
  // already prints (no new number, no new wording), and open on tap. A closed section has no width, so draw() leaves its charts
  // undrawn; foldSet draws them when it opens, at the width they have then, and again on every later opening (a 5-minute
  // reload in between changes the data). Outside the simple view the classes do nothing.
  function simple() { return document.documentElement.dataset.phone === 'simple'; }
  function foldSet(sx, open) { if (!sx || !sx.classList.contains('sfold')) return; sx.classList.toggle('open', !!open); var b = sx.querySelector('.st-go'); if (b) b.setAttribute('aria-expanded', String(!!open)); if (open) redraw(sx); else { var o1 = sx.querySelector('.st-one[data-full]'); if (o1) fitOne(o1); } }
  function takeOf(id) { var el = typeof id === 'string' ? $(id) : id; if (!el || el.closest('[hidden]')) return ''; var c = el.cloneNode(true); c.querySelectorAll('.tk-x').forEach(function (x) { x.remove(); }); return c.innerHTML.trim(); }
  // 6 Dec 2026: when none of the next releases moves gold, the folded Next release card says that sentence alone (the full take,
  // cut at its clamp, ended mid-name: "EUR ECB President-Designate Hernandez…"); nxm below
  function syncOne() {
    var st = $('ld-stale'), stb = st && !st.hidden && st.querySelector('b'), sc = !$('c-score').hidden && $('sc-top'), scv = sc && sc.querySelector('.v'), scl = sc && sc.querySelector('.lb'), scp = sc && sc.querySelector('p');
    var nxm = $('nx-take') && $('nx-take').querySelector('.nx-minor');
    var one = { 's-plan': takeOf('pl-take'), 's-next': nxm ? takeOf(nxm) : takeOf('nx-take'),
      's-why': scv ? 'Gold Macro Score <b>' + esc(scv.textContent) + '</b>' + (scl ? ' · ' + esc(scl.textContent) : '') + (scp ? '. ' + takeOf(scp) : '') : '',
      's-price': (stb ? '<b>' + esc(stb.textContent) + '</b> ' : '') + (!$('c-ladder').hidden && LD_ONE ? LD_ONE : takeOf('ld-take')),
      's-expect': (!$('c-brief').hidden && HY_ONE) || takeOf('hyp-take'),
      's-track': takeOf('calls-take') || takeOf('calib-take'),
      's-red': (function () { var o = $('one-s-red'); return o ? o.innerHTML : ''; })(),
      's-ahead': (function () { var o = $('one-s-ahead'); return o ? o.innerHTML : ''; })(),
      's-econ': (function () { var o = $('one-s-econ'); return o ? o.innerHTML : ''; })(),
      's-review': (function () { var o = $('one-s-review'); return o ? o.innerHTML : ''; })() };
    Object.keys(one).forEach(function (id) { var o = $('one-' + id), m = $(id).querySelector('.st-h .st-m'); if (o) { o.innerHTML = one[id]; if (FIT_ONE[id]) { o.dataset.full = one[id]; fitOne(o); } } if (m) m.classList.toggle('has-one', !!one[id]); });
    requestAnimationFrame(function () { document.querySelectorAll('.st-one[data-full]').forEach(fitOne); });   // laid out only once the story shows
  }
  // a folded line that runs past its clamp ends at the last whole sentence or " · " part that fits, not mid-word with "…"
  // (6 Dec 2026: Why read "Under +0.25 the macro layer has no direction…"); the three lines drawn elsewhere are short already
  var FIT_ONE = { 's-plan': 1, 's-next': 1, 's-why': 1, 's-price': 1, 's-expect': 1, 's-track': 1 };
  function onePieces(h) { return String(h).split(/(\.\s+(?=[A-Z0-9<\u2212+$])|\s\u00b7\s)/); }
  function fitOne(o) {
    var full = o.dataset.full; if (full == null) return; o.innerHTML = full;
    if (!o.clientHeight || o.scrollHeight <= o.clientHeight + 1) return;
    var p = onePieces(full); if (p.length < 3) return;
    for (var k = p.length - 2; k >= 1; k -= 2) {   // p = [text, sep, text, sep, …]: keep the first parts and end on a full stop
      o.innerHTML = p.slice(0, k).join('') + (/^\./.test(p[k]) ? '.' : '');
      if (o.scrollHeight <= o.clientHeight + 1) return;
    }
    o.innerHTML = p[0];
  }
  var fitT = 0; window.addEventListener('resize', function () { clearTimeout(fitT); fitT = setTimeout(function () { document.querySelectorAll('.st-one[data-full]').forEach(fitOne); }, 150); });
  document.querySelectorAll('.st-go').forEach(function (b) { b.addEventListener('click', function () { var sx = b.closest('.sfold'); foldSet(sx, !sx.classList.contains('open')); }); });
  // the whole folded row opens it, not only its one-line button (5 Dec 2026): the title and the goal / action line too
  document.querySelectorAll('main .sfold[data-dfold]').forEach(function (sx) { sx.addEventListener('click', function (e) {
    var t = e.target; if (t.closest('.st-go, a, button, select, input, summary, details')) return;
    var row = t.closest('.st-h, .st-goal'); if (!row || row.parentNode !== sx) return;
    if (row.classList.contains('st-goal') && sx.classList.contains('open')) return;
    if (window.getSelection && String(window.getSelection())) return;   // selecting text is not a click
    foldSet(sx, !sx.classList.contains('open')); }); });
  $('g-more').addEventListener('click', function () { var on = $('c-glance').classList.toggle('more'); this.setAttribute('aria-expanded', String(on)); });
  function syncSw() { var s = simple(); document.querySelectorAll('#ps-sw button[data-v]').forEach(function (b) { b.setAttribute('aria-pressed', String((b.dataset.v === 'simple') === s)); }); }
  $('ps-sw').addEventListener('click', function (e) { var b = e.target.closest('button[data-v]'); if (b && window.msPhoneView) { window.msPhoneView(b.dataset.v); window.scrollTo({ top: 0, behavior: 'instant' }); } });
  document.addEventListener('ms:phone', function () { syncSw(); redraw(); document.querySelectorAll('.st-one[data-full]').forEach(fitOne); }); syncSw();   // the other view lays the charts out at other widths
  // a link to a section (the address, or a link on the page) opens it when it is folded
  function openHash() { var t = null; try { t = location.hash.length > 1 ? document.querySelector(location.hash) : null; } catch (e) {} t = t && t.closest('.sfold'); if (t) foldSet(t, true); return t; }
  window.addEventListener('hashchange', openHash); openHash();
  var hashGo = true;   // the first load only: the story was hidden when the browser looked for the address's section, so go there now
  var deep = $('deep'); try { if (localStorage.getItem('mdDeep') === '1' && !simple()) deep.open = true; } catch (e) {} deep.addEventListener('toggle', function () { try { localStorage.setItem('mdDeep', deep.open ? '1' : '0'); } catch (e) {} });
  load(); setInterval(load, 5 * 60e3);
})();
