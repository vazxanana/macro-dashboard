// The Aureum Desk chatbot's knowledge layer, stage 1 (9 Dec 2026, owner: "add cycles halving, possible targets, institutions,
// headlines, of each currency ... chatbot aureum desk ... core fundamental parts and financial world"; "do yourself" = drafted here,
// the owner corrects it). Pure and offline: no network, no model, no store. The chat endpoint (stage 2) picks facts from here and from
// the desk's own data, hands them to the language-model adapter and checks the answer against them.
//
// What is written here is stable background only: who runs a currency's policy, how often the bank meets, what usually moves the
// currency, which institutions and releases matter, and which cycle facts are plain calendar arithmetic. It holds NO current rate,
// price, forecast or date of a coming meeting: those come from the desk's live data (macro/*.json), never from this file.
// Cycles are readings of the past, never a forecast and never an edge (rule 4). Nothing here places an order or moves a stop.
'use strict';

const DAY = 86400000;

// Meetings a year are the usual count; the bank's own calendar is the source for any date.
const CURRENCIES = {
  USD: { name: 'US dollar', bank: 'Federal Reserve (the Fed)', body: 'FOMC', meets: 8, asset: 'currency',
    drivers: ['the Fed\'s policy rate and what the market expects it to do next', 'US inflation (CPI, PCE) and jobs (non-farm payrolls, unemployment, wages)', 'US growth (GDP, retail sales, ISM surveys)', 'Treasury yields, mainly the 2-year and the 10-year', 'safe-haven demand: the dollar usually firms when markets are afraid'],
    institutions: ['Federal Reserve and its FOMC', 'US Treasury', 'Bureau of Labor Statistics (jobs, CPI)', 'Bureau of Economic Analysis (GDP, PCE)', 'foreign holders of US Treasuries and large asset managers'],
    releases: ['FOMC decision and minutes', 'non-farm payrolls', 'CPI', 'PCE', 'GDP', 'retail sales', 'ISM'],
    cycle: 'The dollar has moved in long swings of several years, often following the gap between US and foreign interest rates. A swing is a past pattern, not a timetable.' },
  EUR: { name: 'euro', bank: 'European Central Bank (ECB)', body: 'Governing Council', meets: 8, asset: 'currency',
    drivers: ['the ECB\'s deposit rate and its guidance', 'euro-area inflation (HICP), led by Germany, France, Italy and Spain', 'growth surveys (PMIs, Ifo, ZEW) and German industry', 'energy prices, because the area imports most of its energy', 'the gap between US and euro-area yields'],
    institutions: ['European Central Bank', 'Eurostat (area-wide data)', 'national banks such as the Bundesbank', 'the European Commission (budget rules)'],
    releases: ['ECB decision and press conference', 'flash HICP inflation', 'PMIs', 'Ifo', 'ZEW', 'GDP'],
    cycle: 'EUR/USD tends to follow the rate gap between the two banks; a change in who is expected to cut or hike first has been the usual turning point.' },
  GBP: { name: 'pound sterling', bank: 'Bank of England (BoE)', body: 'Monetary Policy Committee', meets: 8, asset: 'currency',
    drivers: ['the BoE\'s Bank Rate and how the vote splits', 'UK inflation, especially services inflation and wages', 'UK growth and the housing market, which reacts quickly to rates', 'UK government borrowing and gilt yields', 'the trade balance with the EU'],
    institutions: ['Bank of England and its MPC', 'Office for National Statistics (ONS)', 'HM Treasury and the Office for Budget Responsibility', 'UK pension funds and insurers (large gilt holders)'],
    releases: ['BoE decision and vote split', 'CPI', 'labour market and wages', 'GDP', 'retail sales'],
    cycle: 'Sterling has swung with the BoE\'s rate path against the Fed\'s; a surprise in UK services inflation has often moved it most.' },
  JPY: { name: 'Japanese yen', bank: 'Bank of Japan (BoJ)', body: 'Policy Board', meets: 8, asset: 'currency',
    drivers: ['the BoJ\'s policy rate and how fast it cuts its bond purchases (it ended its yield-curve control in March 2024); a higher rate and smaller purchases usually support the yen, a lower rate and larger purchases usually weigh on it', 'the very wide gap between US and Japanese yields, which makes the yen a funding currency', 'safe-haven flows: the yen has often risen when risk assets fall', 'the Ministry of Finance, which has stepped in to sell dollars and buy yen when moves were too fast', 'Japanese inflation and wage talks (the spring "shunto" round)'],
    institutions: ['Bank of Japan', 'Ministry of Finance (the intervention authority)', 'Japan\'s Government Pension Investment Fund and large life insurers', 'Statistics Bureau of Japan'],
    releases: ['BoJ decision and outlook report', 'Tokyo CPI', 'national CPI', 'Tankan survey', 'GDP'],
    cycle: 'Carry trades (borrow yen, hold higher-yielding assets) build slowly and unwind fast; sharp yen rallies have often come when they unwound.' },
  AUD: { name: 'Australian dollar', bank: 'Reserve Bank of Australia (RBA)', body: 'Monetary Policy Board', meets: 8, asset: 'currency',
    drivers: ['the RBA\'s cash rate and its inflation outlook', 'commodity prices, mainly iron ore, coal and gas, and demand from China', 'Chinese growth and policy: the Australian dollar is often traded as a proxy for it', 'global risk appetite: it usually rises when risk assets rise', 'Australian jobs and monthly CPI'],
    institutions: ['Reserve Bank of Australia', 'Australian Bureau of Statistics', 'Australian Treasury', 'large miners and their export receipts'],
    releases: ['RBA decision and statement', 'monthly CPI', 'employment', 'China activity data and PMIs'],
    cycle: 'The Australian dollar has moved in step with commodity cycles and Chinese growth, and with global risk appetite.' },
  CAD: { name: 'Canadian dollar', bank: 'Bank of Canada (BoC)', body: 'Governing Council', meets: 8, asset: 'currency',
    drivers: ['the BoC\'s policy rate and its guidance', 'oil prices (Canada is a large exporter, mostly to the US)', 'US growth, since most Canadian exports go there', 'Canadian jobs and CPI', 'Canadian household debt and housing'],
    institutions: ['Bank of Canada', 'Statistics Canada', 'Department of Finance Canada', 'Canadian pension funds and oil producers'],
    releases: ['BoC decision and Monetary Policy Report', 'Labour Force Survey', 'CPI', 'GDP', 'oil inventories (weekly)'],
    cycle: 'USD/CAD has followed oil and the US-Canada rate gap; the pair often moves in the minutes around both countries\' jobs reports.' },
  CHF: { name: 'Swiss franc', bank: 'Swiss National Bank (SNB)', body: 'Governing Board', meets: 4, asset: 'currency',
    drivers: ['the SNB\'s policy rate, which is low, and its willingness to act in the currency market', 'safe-haven demand: the franc usually rises when markets are afraid', 'the gap between euro-area and Swiss rates (the euro is the main trade partner)', 'Swiss inflation, which has stayed low', 'Swiss current-account surplus'],
    institutions: ['Swiss National Bank', 'Federal Statistical Office', 'Swiss Federal Finance Administration'],
    releases: ['SNB quarterly decision', 'CPI', 'KOF indicator', 'foreign-currency reserves (monthly)'],
    cycle: 'The franc has risen in long steps over decades, with the SNB leaning against the moves that were too fast.' },
  NZD: { name: 'New Zealand dollar', bank: 'Reserve Bank of New Zealand (RBNZ)', body: 'Monetary Policy Committee', meets: 7, asset: 'currency',
    drivers: ['the RBNZ\'s official cash rate and its path', 'dairy prices (the Global Dairy Trade auctions) and other farm exports', 'China\'s demand and global risk appetite', 'New Zealand jobs and inflation', 'the gap with Australian rates'],
    institutions: ['Reserve Bank of New Zealand', 'Stats NZ', 'The Treasury (New Zealand)', 'dairy exporters'],
    releases: ['RBNZ decision', 'Global Dairy Trade auction', 'quarterly CPI', 'quarterly jobs', 'GDP'],
    cycle: 'The New Zealand dollar behaves much like the Australian one, with dairy prices in place of iron ore.' },
  XAU: { name: 'gold', bank: null, body: null, meets: 0, asset: 'metal',
    drivers: ['real yields (Treasury yield minus expected inflation): gold usually weakens when they rise', 'the US dollar, because gold is priced in dollars', 'central-bank buying, which has been a large source of demand', 'fear: war, banking stress or inflation scares bring haven demand', 'investment flows through gold funds, and positioning in futures (COT)'],
    institutions: ['central banks (the largest official holders and, lately, buyers)', 'the World Gold Council (demand and supply statistics)', 'COMEX / CME (futures)', 'London bullion market (physical trading)', 'gold funds such as the large ETFs'],
    releases: ['US CPI and jobs (they move real yields)', 'FOMC decision', 'central-bank reserve updates (IMF, World Gold Council)', 'COT report (weekly)'],
    cycle: 'Gold has moved in multi-year bull and bear phases that followed real yields and the dollar. There is no halving or scheduled supply event; its supply grows slowly from mining.' },
  BTC: { name: 'bitcoin', bank: null, body: null, meets: 0, asset: 'crypto',
    drivers: ['global liquidity and interest rates: bitcoin has traded as a risk asset', 'flows through spot bitcoin funds (ETFs) and their daily reports', 'the supply schedule: the block reward halves about every four years', 'leverage in futures and perpetuals (funding rates, liquidations)', 'regulation and large holders\' selling'],
    institutions: ['spot bitcoin funds and their managers', 'large exchanges', 'miners', 'regulators such as the US SEC and CFTC'],
    releases: ['ETF daily flows', 'halving (about every four years)', 'US CPI and FOMC (they move liquidity)'],
    cycle: 'The halving cycle is described by HALVINGS and cycleOf below. Past highs came roughly 12 to 18 months after a halving in three cases; that is a small sample and not a forecast.' },
};
const ORDER = ['USD', 'EUR', 'GBP', 'JPY', 'AUD', 'CAD', 'CHF', 'NZD', 'XAU', 'BTC'];

// Halvings: the block reward is cut in half every 210,000 blocks (about four years). Dates are the days the halving block was mined.
// The next one is an ESTIMATE from the block rate: the real date moves with how fast blocks are found.
const HALVINGS = [
  { n: 1, date: '2012-11-28', block: 210000, reward: 25 },
  { n: 2, date: '2016-07-09', block: 420000, reward: 12.5 },
  { n: 3, date: '2020-05-11', block: 630000, reward: 6.25 },
  { n: 4, date: '2024-04-20', block: 840000, reward: 3.125 },
];
const NEXT_HALVING = { n: 5, block: 1050000, reward: 1.5625, estimate: '2028-04-17', estimated: true };
// Past cycle highs, for what they say about the past only: the day count from the halving to the cycle's closing high.
const PAST_HIGHS = [{ after: 1, date: '2013-12-04' }, { after: 2, date: '2017-12-17' }, { after: 3, date: '2021-11-10' }];

const t = (d) => Date.parse(d + 'T00:00:00Z');
const days = (a, b) => Math.round((t(b) - t(a)) / DAY);
const isoDay = (ms) => new Date(ms).toISOString().slice(0, 10);

// Where a date sits in the halving cycle: the last halving, the days since, the next one (an estimate), and what the three earlier
// cycles did over the same stretch. Plain arithmetic; the history is a count of three, so it is told as such and never as a forecast.
function cycleOf(on) {
  const ms = on == null ? Date.now() : +on, day = typeof on === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(on) ? on : Number.isFinite(ms) ? isoDay(ms) : '';
  if (!Number.isFinite(t(day))) return null;
  const done = HALVINGS.filter((h) => t(h.date) <= t(day)), last = done[done.length - 1] || null;
  if (!last) return { day, before: true, note: 'before the first halving' };
  const since = days(last.date, day), toNext = days(day, NEXT_HALVING.estimate), span = days(last.date, NEXT_HALVING.estimate);
  const highs = PAST_HIGHS.map((h) => ({ after: h.after, date: h.date, daysAfterHalving: days(HALVINGS[h.after - 1].date, h.date) }));
  const months = Math.round(since / 30.44);
  // the stage in plain words, by months since the halving, matched to the span the past highs took (12 to 18 months)
  const stage = months < 12 ? 'the first year after the halving: in the past, the part before the cycle high' : months <= 18 ? 'twelve to eighteen months after the halving: the stretch in which the three past cycle highs came' : months < 36 ? 'more than eighteen months after the halving: in the past, the stretch after the cycle high' : 'close to the next halving: in the past, the quiet stretch before it';
  return { day, last: { n: last.n, date: last.date, reward: last.reward }, daysSince: since, monthsSince: months, next: { ...NEXT_HALVING, daysAway: toNext, cycleDays: span }, stage, pastHighs: highs,
    note: 'A reading of three past cycles (a small sample), not a forecast and not a trading rule.' };
}

// Which currencies a headline is about: a currency's name, its country, its bank or its usual shorthand. Whole words only, a plural
// allowed (24 Dec 2026: they matched the start of a word, so France and San Francisco counted as the franc and Goldman Sachs as gold).
const WORDS = {
  USD: ['dollar', 'usd', 'fed', 'federal reserve', 'fomc', 'powell', 'treasury', 'treasuries', 'payroll', 'wall street', 'nasdaq', 'nas100', 'us100',
    'us inflation', 'us cpi', 'us jobs', 'us economy', 'us gdp', 'us yield', 'us stock', 'us retail sales'],
  EUR: ['euro', 'eur', 'ecb', 'lagarde', 'eurozone', 'euro zone', 'euro area', 'bundesbank', 'germany', 'german', 'eurostat'],
  GBP: ['sterling', 'pound', 'gbp', 'bank of england', 'boe', 'gilt', 'uk', 'britain', 'british', 'ons'],
  JPY: ['yen', 'jpy', 'bank of japan', 'boj', 'ueda', 'japan', 'japanese', 'nikkei', 'tokyo cpi'],
  AUD: ['aussie', 'aud', 'rba', 'reserve bank of australia', 'australia', 'australian', 'iron ore'],
  CAD: ['loonie', 'cad', 'bank of canada', 'boc', 'canada', 'canadian'],
  CHF: ['franc', 'chf', 'swiss', 'snb', 'switzerland'],
  NZD: ['kiwi', 'nzd', 'rbnz', 'new zealand', 'dairy'],
  XAU: ['gold', 'xau', 'bullion', 'precious metal'],
  BTC: ['bitcoin', 'btc', 'crypto', 'cryptocurrency', 'cryptocurrencies', 'halving'],
};
const WORD_RE = Object.fromEntries(Object.entries(WORDS).map(([c, W]) => [c, new RegExp(` (?:${W.join('|')})s? `)]));
function currenciesIn(text) {
  const s = ' ' + String(text == null ? '' : text).toLowerCase().replace(/\bu\.\s?([sk])\b\.?/g, 'u$1').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ') + ' ';
  return ORDER.filter((c) => WORD_RE[c].test(s));
}
// Headlines (the news wire's rows: { title, at?, source? }) grouped by currency, newest first, at most `per` each.
function headlinesBy(rows, per = 5) {
  const out = {}; for (const c of ORDER) out[c] = [];
  for (const r of Array.isArray(rows) ? rows : []) {
    if (!r || typeof r.title !== 'string') continue;
    for (const c of currenciesIn(r.title)) out[c].push({ title: r.title.slice(0, 200), at: r.at || null, source: typeof r.source === 'string' ? r.source.slice(0, 60) : null });
  }
  for (const c of ORDER) out[c] = out[c].sort((a, b) => (Date.parse(b.at) || 0) - (Date.parse(a.at) || 0)).slice(0, per);
  return out;
}

// The profile of one currency, with its cycle facts: what the chat endpoint hands the model as quoted facts.
function profile(code, on) {
  const c = String(code || '').toUpperCase(), p = CURRENCIES[c]; if (!p) return null;
  return { code: c, ...p, ...(c === 'BTC' ? { halving: cycleOf(on) } : {}) };
}
// The currencies a question names (by code, name or shorthand); several are allowed (a pair names two).
function aboutQuestion(q) {
  const s = String(q == null ? '' : q);
  // a code on its own, or a pair written as one word (EURUSD, xauusd) in the order it is written
  const pairs = [...s.toUpperCase().matchAll(/\b(USD|EUR|GBP|JPY|AUD|CAD|CHF|NZD|XAU|BTC)(USD|EUR|GBP|JPY|AUD|CAD|CHF|NZD)?\b/g)].flatMap((m) => [m[1], m[2]]).filter(Boolean);
  return [...new Set([...pairs, ...currenciesIn(s)])].filter((c) => CURRENCIES[c]).slice(0, 3);
}

module.exports = { CURRENCIES, ORDER, HALVINGS, NEXT_HALVING, PAST_HIGHS, cycleOf, currenciesIn, headlinesBy, profile, aboutQuestion };
