// Two parts of the Journal (24 Dec 2026, owner: improvements 8 and 9 of 10), used by assets/ms-tj.js. Notes and display only: nothing here places,
// sizes or closes a trade.
//   1. Import: reads a broker's history file on the member's own device (CSV, Excel, a MetaTrader or cTrader HTML report) and turns its closed
//      trades into journal entries. The file never leaves the browser; only the trades the member confirms are saved, by api/trade-journal.js.
//   2. "What costs you money": the results of the journal's trades by market, setup, hour, weekday, mistake, plan and mood, the losing groups first,
//      each with its number of trades. A description of the past, never a rule and never called an edge.
(function (root) {
  'use strict';
  const r2 = (v) => Math.round(v * 100) / 100;

  // ── numbers, dates, text ──
  const tidy = (v) => String(v == null ? '' : v).replace(/[\u00a0\u202f\u2009]/g, ' ').replace(/\s+/g, ' ').trim();
  // decimal comma or point is decided for the whole file, from the values that can only be read one way
  function commaFile(cells) {
    let c = 0, p = 0;
    for (const v of cells) { const s = tidy(v).replace(/[^\d.,]/g, ''); if (/^\d{1,3}(\.\d{3})+,\d+$/.test(s) || /^\d+,(\d{1,2}|\d{4,})$/.test(s)) c++; else if (/^\d{1,3}(,\d{3})+\.\d+$/.test(s) || /^\d+\.\d+$/.test(s)) p++; }
    return c > p;
  }
  function num(v, comma) {
    if (typeof v === 'number') return Number.isFinite(v) ? v : null;
    let s = tidy(v).replace(/[\u2212\u2013]/g, '-'); if (!/\d/.test(s)) return null;
    const neg = /^\(.*\)$/.test(s) || /^[^\d]*-/.test(s) || /\d\s*-$/.test(s);
    s = s.replace(/[^\d.,]/g, ''); s = comma ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
    if (!/^\d*\.?\d+$|^\d+\.$/.test(s)) return null;
    const n = parseFloat(s); return Number.isFinite(n) ? (neg ? -n : n) : null;
  }
  // day/month or month/day: from the file's own dates; null = both are possible, the member says
  function dayFirst(list) {
    let d = 0, m = 0, seen = 0;
    for (const v of list) { const x = /^(\d{1,2})[./-](\d{1,2})[./-]\d{2,4}/.exec(tidy(v)); if (!x) continue; seen++; if (+x[1] > 12) d++; if (+x[2] > 12) m++; if (tidy(v)[x[1].length] === '.') d += 0.5; }
    return !seen ? true : d > m ? true : m > d ? false : null;
  }
  const MON = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
  // the wall-clock parts of a date as written in the file, no zone yet; { z } when the text names its own
  function when(v, dmy) {
    if (typeof v === 'number' || /^\d{5}(\.\d+)?$/.test(tidy(v))) { const n = +v; if (!(n > 30000 && n < 80000)) return null; const t = new Date(Math.round((n - 25569) * 86400) * 1000); return { t: t.getTime(), z: null }; }   // an Excel day number
    const s = tidy(v); let y, mo, d, x, rest;
    if ((x = /^(\d{4})[./-](\d{1,2})[./-](\d{1,2})(.*)$/.exec(s))) { [y, mo, d, rest] = [+x[1], +x[2], +x[3], x[4]]; }
    else if ((x = /^(\d{1,2})[./-](\d{1,2})[./-](\d{4}|\d{2})(.*)$/.exec(s))) { [d, mo] = dmy === false ? [+x[2], +x[1]] : [+x[1], +x[2]]; y = +x[3] < 100 ? 2000 + +x[3] : +x[3]; rest = x[4]; }
    else if ((x = /^(\d{1,2})[ -]([A-Za-z]{3})[A-Za-z]*[ ,-]+(\d{4})(.*)$/.exec(s))) { d = +x[1]; mo = MON[x[2].toLowerCase()]; y = +x[3]; rest = x[4]; }
    else if ((x = /^([A-Za-z]{3})[A-Za-z]* (\d{1,2}),? (\d{4})(.*)$/.exec(s))) { mo = MON[x[1].toLowerCase()]; d = +x[2]; y = +x[3]; rest = x[4]; }
    else return null;
    if (!mo || mo > 12 || d < 1 || d > 31) return null;
    let h = 0, mi = 0, se = 0; const c = /(\d{1,2}):(\d{2})(?::(\d{2}))?(?:[.,]\d+)?\s*([ap]\.?m\.?)?/i.exec(rest || '');
    if (c) { h = +c[1]; mi = +c[2]; se = +(c[3] || 0); if (c[4]) h = h % 12 + (/^p/i.test(c[4]) ? 12 : 0); }
    const z = /(Z|UTC|GMT)?\s*([+-])(\d{1,2}):?(\d{2})?\s*$/i.exec((rest || '').replace(/^.*?\d{1,2}:\d{2}(:\d{2})?([.,]\d+)?/, '')), zero = /(Z|UTC|GMT)\s*$/i.test(rest || '');
    const t = Date.UTC(y, mo - 1, d, h, mi, se), back = new Date(t); if (back.getUTCDate() !== d || h > 23 || mi > 59) return null;
    return { t, z: z ? (z[2] === '-' ? -1 : 1) * (+z[3] * 60 + +(z[4] || 0)) : zero ? 0 : null };
  }
  function nyOffset(t) { const p = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', timeZoneName: 'longOffset' }).formatToParts(t).find((q) => q.type === 'timeZoneName').value; const m = /([+-])(\d\d):(\d\d)/.exec(p); return m ? (m[1] === '-' ? -1 : 1) * (+m[2] * 60 + +m[3]) : 0; }
  // zone: 'local', 'ny7' (the clock of most MetaTrader servers: midnight is 17:00 in New York) or minutes ahead of UTC
  function toIso(w, zone) {
    if (!w) return null;
    if (w.z != null) return new Date(w.t - w.z * 60e3).toISOString();
    if (zone === 'ny7') { let u = w.t - 120 * 60e3; for (let i = 0; i < 2; i++) u = w.t - (nyOffset(u) + 420) * 60e3; return new Date(u).toISOString(); }
    if (zone === 'local') { const a = new Date(w.t); return new Date(a.getUTCFullYear(), a.getUTCMonth(), a.getUTCDate(), a.getUTCHours(), a.getUTCMinutes(), a.getUTCSeconds()).toISOString(); }
    return new Date(w.t - (+zone || 0) * 60e3).toISOString();
  }

  // ── a file as rows of cells ──
  function csv(text) {
    const s = String(text).replace(/^\ufeff/, ''), head = s.split(/\r?\n/).slice(0, 12).join('\n'), cnt = (c) => head.split(c).length;
    const m = /^sep=(.)\r?\n/i.exec(s), sep = m ? m[1] : [';', '\t', ','].sort((a, b) => cnt(b) - cnt(a))[0], src = m ? s.slice(m[0].length) : s;
    const rows = []; let row = [], cell = '', q = false;
    for (let i = 0; i < src.length; i++) { const c = src[i];
      if (q) { if (c === '"') { if (src[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
      else if (c === '"' && !cell) q = true;
      else if (c === sep) { row.push(cell); cell = ''; }
      else if (c === '\n') { row.push(cell.replace(/\r$/, '')); rows.push(row); row = []; cell = ''; }
      else cell += c; }
    if (cell || row.length) { row.push(cell); rows.push(row); }
    return rows;
  }
  function htmlRows(text) {   // parsed as an inert document: no script runs, nothing is fetched, only the words of its cells are read
    const d = new DOMParser().parseFromString(String(text), 'text/html');
    return [...d.querySelectorAll('tr')].map((tr) => [...tr.children].filter((c) => /^(TD|TH)$/.test(c.tagName) && !/\bhidden\b/.test(c.className)).flatMap((c) => { const n = Math.min(20, +c.getAttribute('colspan') || 1); return [c.textContent].concat(tr.children.length > 3 ? Array(n - 1).fill('') : []); }));
  }
  async function unzip(buf, want) {
    const v = new DataView(buf), u8 = new Uint8Array(buf), out = {}; let e = -1;
    for (let i = u8.length - 22; i >= Math.max(0, u8.length - 66000); i--) if (v.getUint32(i, true) === 0x06054b50) { e = i; break; }
    if (e < 0) throw new Error('This Excel file could not be opened.');
    let p = v.getUint32(e + 16, true), total = 0;
    for (let k = 0, n = v.getUint16(e + 10, true); k < n && v.getUint32(p, true) === 0x02014b50; k++) {
      const how = v.getUint16(p + 10, true), size = v.getUint32(p + 20, true), nl = v.getUint16(p + 28, true), at = v.getUint32(p + 42, true), name = new TextDecoder().decode(u8.subarray(p + 46, p + 46 + nl));
      p += 46 + nl + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
      if (!want.test(name)) continue;
      const a = at + 30 + v.getUint16(at + 26, true) + v.getUint16(at + 28, true), raw = u8.subarray(a, a + size);
      if (how === 0) { out[name] = new TextDecoder().decode(raw); continue; }
      const rd = new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(), parts = [];
      for (;;) { const { done, value } = await rd.read(); if (done) break; total += value.length; if (total > 60e6) { rd.cancel(); throw new Error('This Excel file is too large.'); } parts.push(value); }
      out[name] = await new Blob(parts).text();
    }
    return out;
  }
  function sheetRows(files) {
    const xml = (s) => new DOMParser().parseFromString(s, 'application/xml'), T = (n) => [...n.getElementsByTagName('t')].map((t) => t.textContent).join('');
    const shared = files['xl/sharedStrings.xml'] ? [...xml(files['xl/sharedStrings.xml']).getElementsByTagName('si')].map(T) : [], rows = [];
    for (const f of Object.keys(files).filter((n) => /worksheets\/sheet\d+\.xml$/.test(n)).sort((a, b) => a.length - b.length || (a < b ? -1 : 1))) {
      for (const r of xml(files[f]).getElementsByTagName('row')) { const row = [];
        for (const c of r.getElementsByTagName('c')) { const ref = /^([A-Z]+)/.exec(c.getAttribute('r') || ''), t = c.getAttribute('t'), val = c.getElementsByTagName('v')[0];
          const i = ref ? [...ref[1]].reduce((a, ch) => a * 26 + ch.charCodeAt(0) - 64, 0) - 1 : row.length; if (i > 200) continue;
          row[i] = t === 's' ? shared[+(val && val.textContent)] || '' : t === 'inlineStr' ? T(c) : val ? (t === 'str' || t === 'b' ? val.textContent : isNaN(+val.textContent) ? val.textContent : +val.textContent) : ''; }
        rows.push(Array.from(row, (x) => (x == null ? '' : x))); }
      rows.push([]);
    }
    return rows;
  }
  async function readFile(file) {
    if (file.size > 15e6) throw new Error('This file is over 15 MB. Export a shorter period.');
    const buf = await file.arrayBuffer(), b = new Uint8Array(buf, 0, Math.min(4, buf.byteLength));
    if (b[0] === 0x50 && b[1] === 0x4b) return sheetRows(await unzip(buf, /^xl\/(sharedStrings\.xml|worksheets\/sheet\d+\.xml)$/));
    if (b[0] === 0xd0 && b[1] === 0xcf) throw new Error('This is an old Excel file (.xls). Save it as .xlsx or .csv and choose it again.');
    if (b[0] === 0x25 && b[1] === 0x50) throw new Error('A PDF cannot be read. Export the history as CSV, Excel or HTML.');
    const enc = b[0] === 0xff && b[1] === 0xfe ? 'utf-16le' : b[0] === 0xfe && b[1] === 0xff ? 'utf-16be' : b[1] === 0 && b[0] ? 'utf-16le' : 'utf-8', text = new TextDecoder(enc).decode(buf);
    return /<t(able|r)[\s>]/i.test(text.slice(0, 200000)) ? htmlRows(text) : csv(text);
  }

  // ── which column is which ──
  const FIELDS = [['closed', 'Closed', /clos\w* (date|time)|(date|time) clos|exit (date|time)|closed( at)?$|sold timestamp|close date|time close/], ['symbol', 'Market', /symbol|instrument|^item$|^market$|^pair$|^ticker|^epic|^asset|contract/],
    ['side', 'Side', /^(opening )?(direction|side)$|^type$|^action$|buy ?\/ ?sell|trade type|^b\/s$|position type|market pos/], ['exit', 'Exit price', /clos\w* price|exit price|price clos|sell ?price|avg.? ?exit|close rate/],
    ['entry', 'Entry price', /entry price|open\w* price|price open|avg.? ?entry|buy ?price|open rate|^entry$/], ['net', 'Net result', /^net\b|net (p|r)|net profit|net usd|realized p|realised p|^p ?[&/]? ?l( |$|\()/], ['profit', 'Profit before costs', /^(gross )?profit|gross|^result$|^pnl|^p&l/],
    ['commission', 'Commission', /commission|^fees?$|^comm\b/], ['swap', 'Swap', /swap|rollover|financing|overnight/], ['tax', 'Taxes', /^tax/], ['lots', 'Lots', /lots|^volume|^size|quantity|^qty|closed vol|contracts/], ['stop', 'Stop', /^s ?\/ ?l$|stop ?loss|^stop( price)?$|^sl$/],
    ['opened', 'Opened', /open\w* (date|time)|(date|time) open|entry (date|time)|opened( at)?$|bought timestamp|time open/], ['id', 'Ticket', /^(ticket|order|deal|position|trade)? ?(id|#|no\.?|number)$|^ticket$|^position$|^deal$|^#$/]];
  const low = (h) => tidy(h).toLowerCase().replace(/_/g, ' ');
  function mapHeader(row) {
    const h = row.map(low), map = {}, used = new Set();
    const take = (k, i) => { if (i >= 0 && map[k] == null && !used.has(i)) { map[k] = i; used.add(i); } };
    // MetaTrader writes "Time" and "Price" twice: the first is the opening, the second the closing
    for (const [w, a, b] of [['time', 'opened', 'closed'], ['price', 'entry', 'exit'], ['open time', 'opened', ''], ['close time', 'closed', '']]) { const at = h.map((x, i) => (x === w ? i : -1)).filter((i) => i >= 0); if (at.length === 2 && b) { take(a, at[0]); take(b, at[1]); } else if (at.length && !b) take(a, at[0]); }
    // MetaTrader 4: "Open Time ... Price ... Close Time ... Price" is the pair above; one lone "Price" beside a closing time is not guessed
    for (const [k, , re] of FIELDS) take(k, h.findIndex((x, i) => !used.has(i) && x && x.length < 60 && re.test(x) && !(k === 'side' && x === 'type' && h.some((y) => /^(opening )?direction$|^side$/.test(y)))));
    return map;
  }
  const enough = (m) => m.symbol != null && m.side != null && m.closed != null && (m.net != null || m.profit != null || m.exit != null);
  // the header row: the first that names enough columns, else the best one seen (the member then picks)
  function findTable(rows) {
    let best = null;
    for (let i = 0; i < Math.min(rows.length, 3000); i++) { const r = rows[i]; if (!r || r.length < 4) continue; if (r.filter((c) => /[a-z]/i.test(tidy(c))).length < 4) continue;
      const map = mapHeader(r), n = Object.keys(map).length; if (enough(map)) return { at: i, header: r.map(tidy), map, sure: true }; if (n >= 2 && (!best || n > Object.keys(best.map).length)) best = { at: i, header: r.map(tidy), map, sure: false }; }
    return best;
  }
  function hash(s) { let a = 0xdeadbeef, b = 0x41c6ce57; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); } a = Math.imul(a ^ a >>> 16, 2246822507) ^ Math.imul(b ^ b >>> 13, 3266489909); b = Math.imul(b ^ b >>> 16, 2246822507) ^ Math.imul(a ^ a >>> 13, 3266489909); return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36); }
  const zoneOf = (h) => { const m = /(?:utc|gmt)\s*(?:([+-])\s*(\d{1,2})(?::?(\d{2}))?)?/i.exec(h || ''); return m ? (m[1] ? (m[1] === '-' ? -1 : 1) * (+m[2] * 60 + +(m[3] || 0)) : 0) : null; };
  const ccyOf = (h) => { const m = /\b(USD|EUR|GBP|CHF|JPY|AUD|CAD|NZD|PLN|SGD|ZAR|SEK|NOK|DKK|CZK|HUF)\b/.exec(h || ''); return m ? m[1] : null; };
  // the rows under the header as journal entries. opt: { map, zone, dmy, ccy }
  function trades(rows, tbl, opt = {}) {
    const map = opt.map || tbl.map, body = [], out = [], skipped = { notTrades: 0, unread: 0 }, seen = new Map();
    for (let i = tbl.at + 1; i < rows.length; i++) { const r = rows[i]; if (r && r.filter((c) => tidy(c) !== '').length > 3) { if (mapHeader(r).symbol != null && !/\d/.test(r.join(''))) break; body.push(r); } else if (body.length && r && r.filter((c) => tidy(c) !== '').length === 1 && !/\d/.test(r.join(''))) break; }   // the next section of a report ends the table
    const get = (r, k) => (map[k] == null ? '' : r[map[k]]), nums = ['entry', 'exit', 'net', 'profit', 'lots', 'commission'];
    const comma = commaFile(body.slice(0, 400).flatMap((r) => nums.map((k) => get(r, k)))), dmy = opt.dmy != null ? opt.dmy : dayFirst(body.map((r) => get(r, 'closed')));
    const zone = zoneOf(tbl.header[map.closed]) ?? (opt.zone == null ? 'local' : opt.zone), ccy = opt.ccy || ccyOf(tbl.header[map.net] || '') || ccyOf(tbl.header[map.profit] || '') || null;
    for (const r of body) {
      const sd = low(get(r, 'side')), side = /^(buy|long|b)\b/.test(sd) ? 'buy' : /^(sell|short|s)\b/.test(sd) ? 'sell' : null;
      if (!side || /limit|stop|balance|credit|deposit|withdraw/.test(sd)) { skipped.notTrades++; continue; }
      const symbol = tidy(get(r, 'symbol')).toUpperCase().replace(/\s/g, '').slice(0, 20), closedAt = toIso(when(get(r, 'closed'), dmy !== false), zone);
      const profit = num(get(r, 'profit'), comma), extra = ['commission', 'swap', 'tax'].map((k) => num(get(r, k), comma) || 0).reduce((a, b) => a + b, 0), given = num(get(r, 'net'), comma);
      const net = given != null ? r2(given) : profit != null ? r2(profit + extra) : null, exit = num(get(r, 'exit'), comma);
      if (!symbol || !closedAt || (net == null && exit == null)) { skipped.unread++; continue; }
      const pos = (k) => { const v = num(get(r, k), comma); return v != null && v > 0 ? v : null; }, unit = low(tbl.header[map.lots]), e = { src: 'manual', symbol, side, lots: /unit/.test(unit) ? null : pos('lots'), entry: pos('entry'), exit: exit > 0 ? exit : null, stop: pos('stop'), net, ccy, openedAt: toIso(when(get(r, 'opened'), dmy !== false), zone), closedAt };
      const base = tidy(get(r, 'id')) ? 'id|' + tidy(get(r, 'id')) + '|' + symbol + '|' + closedAt + '|' + net : [symbol, side, closedAt, e.entry, exit, e.lots, net].join('|'), k = (seen.get(base) || 0) + 1; seen.set(base, k);
      e.ref = 'f' + hash(base + (k > 1 ? '#' + k : '')); out.push(e);
    }
    return { trades: out.sort((a, b) => (a.closedAt < b.closedAt ? 1 : -1)), skipped, dmy, zone, zoneKnown: zoneOf(tbl.header[map.closed]) != null, ccy, comma };
  }
  // left out before saving: already imported, or the same trade already here through the cTrader link
  function fresh(list, have) {
    const refs = new Set((have || []).map((x) => x.ref).filter(Boolean)), ct = (have || []).filter((x) => x.src === 'ct'), out = [], dup = { before: 0, linked: 0 };
    for (const t of list) { if (refs.has(t.ref)) { dup.before++; continue; }
      if (ct.some((x) => x.symbol === t.symbol && x.side === t.side && x.net != null && t.net != null && Math.abs(x.net - t.net) < 0.011 && Math.abs(Date.parse(x.closedAt) - Date.parse(t.closedAt)) < 90e3)) { dup.linked++; continue; } out.push(t); }
    return { list: out, dup };
  }

  // ── what costs money ──
  const MISTAKES = ['moved my stop', 'chased the entry', 'too big', 'too early', 'too late', 'closed too soon', 'held too long', 'against my plan', 'revenge trade', 'traded the news'];
  const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'], FEW = 10;
  const hh = (h) => String(h % 24).padStart(2, '0') + ':00';
  // the groups of the trades with a result in one currency: { dim, k, n, net, lost (its losing trades alone), wins, losses, exp, few }, the dearest first, groups under FEW trades after the others. One trade can stand in several
  function costs(rows, ccy) {
    const R = (rows || []).filter((x) => x && x.net != null && Number.isFinite(+x.net) && (x.ccy || '') === (ccy || '')), at = (x) => new Date(x.closedAt), M = new Map();
    const add = (dim, k, x) => { if (!k) return; const id = dim + '\0' + k, g = M.get(id) || { dim, k, n: 0, net: 0, lost: 0, wins: 0, losses: 0 }; g.n++; g.net = r2(g.net + +x.net); if (+x.net > 0) g.wins++; else if (+x.net < 0) { g.losses++; g.lost = r2(g.lost - x.net); } M.set(id, g); };
    for (const x of R) { const d = at(x), ok = isFinite(d);
      add('Market', x.symbol, x); add('Setup', (x.setup || '').trim(), x); add('Side', x.side === 'buy' ? 'Long' : x.side === 'sell' ? 'Short' : '', x);
      if (ok) { add('Closing hour', `${hh(d.getHours())} to ${hh(d.getHours() + 1)}`, x); add('Weekday', DAYS[d.getDay()], x); }
      add('Plan', x.plan === 'no' ? 'Went off plan' : x.plan === 'partly' ? 'Partly on plan' : x.plan === 'yes' ? 'Followed my plan' : '', x); add('Mood', x.mood, x);
      for (const t of x.tags || []) add(MISTAKES.includes(t) ? 'Mistake' : 'Tag', t, x); }
    const all = [...M.values()].map((g) => ({ ...g, exp: r2(g.net / g.n), few: g.n < FEW }));
    return { n: R.length, groups: all, losing: all.filter((g) => g.net < 0 && g.n < R.length).sort((a, b) => a.few - b.few || a.net - b.net || b.n - a.n) };   // a group that holds every trade says nothing
  }

  const api = { num, commaFile, dayFirst, when, toIso, csv, mapHeader, findTable, trades, fresh, costs, MISTAKES, FIELDS, FEW };
  if (typeof module === 'object' && module.exports) { module.exports = api; return; }
  root.tjMore = { ...api, readFile };
})(typeof window !== 'undefined' ? window : globalThis);
