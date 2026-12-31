// The list the companion searches by meaning (25 Dec 2026, api/ai-tools.js `find`): every published study, every readable document of the macro
// library and the site's pages, each with a title, a short text and its address. Built from out/ files that are already public.
// Usage: node scripts/search-list.mjs out   (part of scripts/build.sh, after the studies and the library)
import fs from 'node:fs';
import path from 'node:path';
const OUT = path.resolve(process.argv[2] || 'out'), rd = (p) => fs.readFileSync(path.join(OUT, p), 'utf8');
const tidy = (t, n) => String(t || '').replace(/^---[\s\S]*?\n---\n/, '').replace(/https?:\/\/\S+/g, ' ').replace(/[#*`>|_\[\]()]+/g, ' ').replace(/-{3,}/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
const VERDICT = { pass: 'passed its test', fail: 'did not pass', inc: 'not decided' };
const studies = JSON.parse(rd('research/edge/lab.json')).topics.map((t) => ({ id: 's:' + t.topic, kind: 'study', title: tidy(t.title || t.topic.replace(/-/g, ' '), 160), text: tidy(t.headline, 220), url: '/edge-lab.html#' + t.topic, note: VERDICT[t.verdict] || undefined }));
const docs = JSON.parse(rd('veteran/index.json')).docs.filter((d) => /\.md$/.test(d.path) && d.bytes > 300).map((d) => { const named = /\.md$/i.test(d.title) ? path.basename(d.path, '.md').replace(/[-_]+/g, ' ') : d.title; return { id: 'm:' + d.path, kind: 'macro', title: tidy(named, 160), text: tidy(rd('veteran/' + d.path).replace(/^#\s+.*$/m, ''), 260), url: '/macro-desk#tab-library', note: d.group }; });
const PAGES = [['/pro', 'X Charts', 'charts, candles, indicators, drawings, alerts, replay, strategy tester, Pine scripts, markup of market structure'], ['/markets', 'Markets', 'one currency or market: price, central bank rate, inflation, headlines, positioning, calendar, price alerts, watchlist'],
  ['/macro-desk', 'Macro desk', 'week ahead, releases, Fed odds, gold score, veteran briefing, positioning, COT, calls'], ['/backtest', 'ChronosTrade', 'replay old candles, practise trades, backtest by hand, battles, journal of the replay'], ['/toolbox', 'Toolbox', 'calculators: position size, lot size, pip value, risk of ruin, margin, compounding, drawdown'],
  ['/edge-lab.html', 'Edge lab', 'studies and backtests, verdicts, forward records'], ['/#journal', 'Trade Journal', 'your trades, notes, mistakes, import a broker file, connect cTrader, what costs you money'], ['/morning', 'Morning page', 'overnight moves, today’s releases, open trades, levels near the price'], ['/challenge', 'Chart of the Day', 'guess what came next on an old chart'],
  ['/studio', 'Studio', 'live sessions, screen and voice, recordings'], ['/privacy', 'Privacy', 'what the site keeps about you, who sees it, cookies, how to delete your account'], ['/terms', 'Terms of use', 'the rules, not financial advice, paper and real accounts'], ['/#profile', 'Profile', 'password, theme and colours, notifications, phone alerts, linked accounts']].map(([url, title, text]) => ({ id: 'p:' + url, kind: 'page', title, text, url }));
const list = [...PAGES, ...studies, ...docs];
fs.writeFileSync(path.join(OUT, 'research/edge/search.json'), JSON.stringify(list));
console.log(`search list: ${list.length} entries (${studies.length} studies, ${docs.length} macro documents)`);
