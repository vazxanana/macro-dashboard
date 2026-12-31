/* Built from the Pine interpreter, HTF adapter and preflight. */
globalThis.window=globalThis;
/* Custom indicators written by members (24 Nov 2026, owner: "users … do their own indicators in pine language and
   metatrader language"). Two small interpreters, written here: a subset of Pine Script (v4 / v5 style) and a subset of
   MQL4 / MQL5 custom indicators. Nothing is handed to eval or Function: the code is parsed to a tree and walked, with a
   step budget, so a script cannot reach the page, the network or storage, and cannot hang the tab.
   Display only: a script draws lines on a chart. It never places, changes or refuses an order and no council member reads it.
   Pure (no DOM): window.MS_SCRIPT in the page, module.exports in tests.
     MS_SCRIPT.run(lang, code, bars) -> { name, overlay, plots: [{ title, color, w, hist, dots, v: [], cols? }], hlines: [{ price, color, title }], notes: [] }
     bars = [{ time, open, high, low, close, volume }] oldest first. Errors are thrown as Error with .line (1-based) when known. */
(function (root) {
  'use strict';
  function newYork(t){var d=new Date(t*1000),y=d.getUTCFullYear(),sun=(m,k)=>{var w=new Date(Date.UTC(y,m,1)).getUTCDay();return 1+(7-w)%7+7*(k-1);};return t>=Date.UTC(y,2,sun(2,2),7)/1000&&t<Date.UTC(y,10,sun(10,1),6)/1000?-14400:-18000;}
  function sessionStart(t,sessionHour){
    var shift=sessionHour?newYork(t)+(24-sessionHour)*3600:0;
    return Math.floor((t+shift)/86400)*86400-shift;
  }
  var BUDGET = 6e6, DEFAULT_BUDGET = 6e6;
  function fail(msg, line) { var e = new Error(msg + (line ? ' (line ' + line + ')' : '')); e.line = line || null; e.script = true; return e; }
  var isNum = function (v) { return typeof v === 'number' && isFinite(v); };

  // ───────────────────────────── shared maths (arrays oldest first, null = no value) ─────────────────────────────
  var M = {
    sma: function (a, n) { var o = new Array(a.length).fill(null), s = 0, c = 0; for (var i = 0; i < a.length; i++) { if (a[i] == null) { s = 0; c = 0; continue; } s += a[i]; c++; if (c > n) { s -= a[i - n]; c = n; } if (c === n) o[i] = s / n; } return o; },
    ema: function (a, n, alpha) { var o = new Array(a.length).fill(null), k = alpha == null ? 2 / (n + 1) : alpha, v = null, s = 0, c = 0; for (var i = 0; i < a.length; i++) { if (a[i] == null) continue; if (v == null) { s += a[i]; c++; if (c === n) { v = s / n; o[i] = v; } } else { v = a[i] * k + v * (1 - k); o[i] = v; } } return o; },
    rma: function (a, n) { return M.ema(a, n, 1 / n); },
    wma: function (a, n) { var o = new Array(a.length).fill(null), d = n * (n + 1) / 2; for (var i = n - 1; i < a.length; i++) { var s = 0, ok = true; for (var j = 0; j < n; j++) { if (a[i - j] == null) { ok = false; break; } s += a[i - j] * (n - j); } if (ok) o[i] = s / d; } return o; },
    std: function (a, n) { var m = M.sma(a, n); return a.map(function (_, i) { if (m[i] == null) return null; var s = 0; for (var j = i - n + 1; j <= i; j++) s += (a[j] - m[i]) * (a[j] - m[i]); return Math.sqrt(s / n); }); },
    tr: function (B) { return B.map(function (b, i) { return i ? Math.max(b.high - b.low, Math.abs(b.high - B[i - 1].close), Math.abs(b.low - B[i - 1].close)) : b.high - b.low; }); },
    rsi: function (a, n) { var u = [null], d = [null]; for (var i = 1; i < a.length; i++) { var c = a[i] == null || a[i - 1] == null ? null : a[i] - a[i - 1]; u.push(c == null ? null : Math.max(c, 0)); d.push(c == null ? null : Math.max(-c, 0)); } var U = M.rma(u, n), D = M.rma(d, n); return a.map(function (_, i) { return U[i] == null || D[i] == null ? null : D[i] === 0 ? 100 : 100 - 100 / (1 + U[i] / D[i]); }); },
    hh: function (a, n) { return a.map(function (_, i) { if (i < n - 1) return null; var m = -Infinity; for (var j = i - n + 1; j <= i; j++) { if (a[j] == null) return null; if (a[j] > m) m = a[j]; } return m; }); },
    ll: function (a, n) { return a.map(function (_, i) { if (i < n - 1) return null; var m = Infinity; for (var j = i - n + 1; j <= i; j++) { if (a[j] == null) return null; if (a[j] < m) m = a[j]; } return m; }); },
    ma: function (a, n, method) { return method === 1 ? M.ema(a, n) : method === 2 ? M.rma(a, n) : method === 3 ? M.wma(a, n) : M.sma(a, n); },
    price: function (B, p) { return B.map(function (b) { return p === 1 ? b.open : p === 2 ? b.high : p === 3 ? b.low : p === 4 ? (b.high + b.low) / 2 : p === 5 ? (b.high + b.low + b.close) / 3 : p === 6 ? (b.high + b.low + 2 * b.close) / 4 : b.close; }); },
    cci: function (a, n) { var m = M.sma(a, n); return a.map(function (_, i) { if (m[i] == null) return null; var d = 0; for (var j = i - n + 1; j <= i; j++) d += Math.abs(a[j] - m[i]); d /= n; return d ? (a[i] - m[i]) / (0.015 * d) : 0; }); }
  };
  var COLORS = { red: '#f23645', green: '#089981', blue: '#2962ff', orange: '#ff9800', yellow: '#fdd835', purple: '#9c27b0', aqua: '#00bcd4', teal: '#00897b', lime: '#00e676', fuchsia: '#e040fb', maroon: '#880e4f', navy: '#311b92', olive: '#808000', silver: '#b2b5be', gray: '#787b86', white: '#ffffff', black: '#363a45', pink: '#e91e63', magenta: '#e040fb', gold: '#e0a526', brown: '#795548', violet: '#7e57c2', cyan: '#00bcd4' };
  // a colour is only ever a hex or rgb()/rgba() value: a script's string can hold quotes, and the legend writes colours into markup
  function okCol(c) { return typeof c === 'string' && c.length < 64 && /^(#[0-9a-f]{3,8}|rgba?\(\s*[\d.\s,%]+\))$/i.test(c); }
  function withAlpha(c,transp) {
    if(c===null||transp===null)return null;
    var hex=/^#([0-9a-f]{6})(?:[0-9a-f]{2})?$/i.exec(c||''),
      rgb=/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*(?:\d*\.)?\d+)?\s*\)$/i.exec(c||'');
    if(!hex&&!rgb)return c;
    var n=hex?parseInt(hex[1],16):0,ch=hex?[n>>16&255,n>>8&255,n&255]:rgb.slice(1,4).map(Number);
    if(transp<=0)return '#'+ch.map(v=>v.toString(16).padStart(2,'0')).join('');
    var alpha=Math.max(0,Math.min(1,1-transp/100)),encoded=alpha.toFixed(8).replace(/0+$/,'');
    if(encoded.endsWith('.'))encoded+='00';else if(encoded.split('.')[1]?.length===1)encoded+='0';
    return 'rgba('+ch.join(',')+','+encoded+')';
  }

  // ───────────────────────────────────────── tokens (both languages) ─────────────────────────────────────────
  function lex(src, line, pine) {
    var out = [], i = 0, n = src.length, ln = line;
    var numeric = pine ? /^((?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?)/ : /^(\d+\.?\d*(?:[eE][-+]?\d+)?|\.\d+)/;
    while (i < n) {
      var c = src[i];
      if (c === '\n') { ln++; i++; continue; }
      if (c === ' ' || c === '\t' || c === '\r' || c === '\u00a0' || c === '\ufeff' || c === '\u200b') { i++; continue; }
      if (c === '/' && src[i + 1] === '/') { while (i < n && src[i] !== '\n') i++; continue; }
      if (c === '/' && src[i + 1] === '*') { while (i < n && !(src[i] === '*' && src[i + 1] === '/')) { if (src[i] === '\n') ln++; i++; } i += 2; continue; }
      if (c === '"' || c === "'") {
        var j = i + 1, s = '';
        while (j < n && src[j] !== c) {
          if (src[j] === '\\') {
            j++;
            if (pine && (src[j] === 'n' || src[j] === 't')) { s += src[j] === 'n' ? '\n' : '\t'; j++; continue; }
          }
          if (src[j] !== undefined) s += src[j];
          j++;
        }
        if (pine && src[j] !== c) throw fail('Unterminated string. Add a closing ' + c, ln);
        out.push({ t: 'str', v: s, ln: ln }); i = j + 1; continue;
      }
      if (pine && c === '#' && /^#[0-9a-fA-F]{6}/.test(src.slice(i, i + 7))) { var h = /^#[0-9a-fA-F]{6,8}/.exec(src.slice(i, i + 9))[0]; out.push({ t: 'col', v: h.toLowerCase(), ln: ln }); i += h.length; continue; }
      var m = numeric.exec(src.slice(i, i + 400));
      if (pine && m && /^[eE]$/.test(src[i + m[1].length])) throw fail('Invalid exponent. Expected digits after e or its sign', ln);
      if (m) { out.push({ t: 'num', v: +m[1], ln: ln, intLiteral: pine && /^\d+$/.test(m[1]) && Number.isSafeInteger(+m[1]) }); i += m[1].length; continue; }
      m = /^[A-Za-z_][A-Za-z0-9_]*/.exec(src.slice(i, i + (pine ? 400 : 80)));
      if (m) { out.push({ t: 'id', v: m[0], ln: ln }); i += m[0].length; continue; }
      var three = src.slice(i, i + 3), two = src.slice(i, i + 2);
      if (pine && two === '%=' || ['==', '!=', '<=', '>=', ':=', '+=', '-=', '*=', '/=', '=>', '&&', '||', '++', '--'].indexOf(two) >= 0) { out.push({ t: 'op', v: two, ln: ln }); i += 2; continue; }
      if (pine && c === ';') throw fail('Unexpected ";". Put each Pine statement on a new line at the same indentation', ln);
      if ('+-*/%<>=!?:,()[]{}.;&'.indexOf(c) >= 0) { out.push({ t: 'op', v: c, ln: ln }); i++; continue; }
      throw fail('Unexpected character "' + c + '"', ln); void three;
    }
    return out;
  }

  // ════════════════════════════════════════════ PINE ════════════════════════════════════════════
  // Text over several lines, before the code is split into lines: three quote marks keep every character between them, line ends included;
  // ordinary text whose closing mark stands on a later, indented line is one line of text. Each becomes an ordinary one-line string and
  // the lines it used are left empty after it, so an error still names the right line.
  function pineText(code) {
    code = String(code).replace(/\r\n?|\u2028|\u2029/g, '\n').replace(/^\uFEFF/, '');
    // what a copy from a web page or a chat brings along: code fences around the script (the lines stay, so line numbers hold)
    code = code.replace(/^(\s*)```[\w-]*[ \t]*(?=\n)/, '$1').replace(/\n[ \t]*```[ \t]*(\s*)$/, '\n$1');
    var odd = /[\u00A0\u2000-\u200D\u2060\u202F\u3000\uFEFF\u2212\u2013\u201C\u201D\u2018\u2019]/.test(code);
    if (!odd && !/"|'/.test(code)) return code;
    var out = '', i = 0, n = code.length, owed = 0;
    var put = function (t) { return '"' + t.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, '\\n').replace(/\t/g, '\\t') + '"'; };
    while (i < n) {
      var c = code[i];
      if (c === '\n') { out += '\n'.repeat(owed + 1); owed = 0; i++; continue; }
      if (c === '/' && code[i + 1] === '/') { var stop = code.indexOf('\n', i); if (stop < 0) stop = n; out += code.slice(i, stop); i = stop; continue; }
      if (odd) { // spaces no one can see, a typographic minus and curly quotes, outside text only
        if (/[\u00A0\u2000-\u200A\u202F\u3000]/.test(c)) { out += ' '; i++; continue; }
        if (/[\u200B-\u200D\u2060\uFEFF]/.test(c)) { i++; continue; }
        if (c === '\u2212' || c === '\u2013') { out += '-'; i++; continue; }
        // “ … ” ends at the next curly quote; a straight one ends it only when no closing curly one follows
        var pair = /[\u201C\u201D]/.test(c) ? ['\u201C', '\u201D', '"'] : /[\u2018\u2019]/.test(c) ? ['\u2018', '\u2019', "'"] : null;
        if (pair) {
          var rest = code.slice(i + 1).split('\n', 1)[0], shut = rest.indexOf(pair[1]), again = rest.indexOf(pair[0]);
          if (shut < 0 || again >= 0 && again < shut) { shut = rest.indexOf(pair[2]); if (shut < 0) shut = again; }
          // an escape already there stays whole; a bare quote or a last lone backslash gets one
          if (shut >= 0) { out += '"' + rest.slice(0, shut).replace(/\\.|["\\]/g, function (m) { return m.length > 1 ? m : '\\' + m; }) + '"'; i += shut + 2; continue; }
        }
      }
      if (c !== '"' && c !== "'") { out += c; i++; continue; }
      var three = c + c + c;
      if (code.startsWith(three, i)) {
        var close = code.indexOf(three, i + 3);
        if (close >= 0) { var text = code.slice(i + 3, close); owed += text.split('\n').length - 1; out += put(text); i = close + 3; continue; }
      }
      var j = i + 1; while (j < n && code[j] !== c && code[j] !== '\n') j += code[j] === '\\' && code[j + 1] !== '\n' ? 2 : 1;
      if (code[j] === '\n') {
        var body = code.slice(i + 1, j).trimEnd(), at = j, lines = 0, done = false;
        while (code[at] === '\n' && /[ \t\n]/.test(code[at + 1] || '') && lines < 200) {
          lines++; var e = at + 1; while (e < n && code[e] !== c && code[e] !== '\n') e += code[e] === '\\' && code[e + 1] !== '\n' ? 2 : 1;
          body += ' ' + code.slice(at + 1, e).trim(); at = e; if (code[e] === c) { done = true; break; }
        }
        if (done && /^\s*(?:[),+\]:?=]|\/\/|and\b|or\b|\n|$)/.test(code.slice(at + 1, at + 40))) { out += c + body + c; owed += lines; i = at + 1; continue; }
      }
      out += code.slice(i, Math.min(n, j + (code[j] === c ? 1 : 0))); i = j + (code[j] === c ? 1 : 0);
    }
    return out;
  }
  var PINE_TYPES = { int: 1, float: 1, bool: 1, color: 1, string: 1, series: 1, simple: 1, const: 1, input: 1, var: 1, varip: 1 };
  const enumReservedNames=new Set(('int float bool string color line linefill label box table polyline chart array matrix map '+
    'ta math str request strategy syminfo timeframe session barstate input plot hline display format position location size shape '+
    'barmerge currency ticker log runtime alert text xloc yloc extend scale order dayofweek').split(' '));
  function enumTitle(expr,strings){
    const parts=[],todo=[expr];
    let length=0;
    while(todo.length){
      const item=todo.pop();
      if(item.k==='bin'&&item.o==='+'){todo.push(item.b,item.a);continue;}
      const value=item.k==='name'?strings.get(item.v):item.k==='lit'?item.v:null;
      if(typeof value!=='string'||(length+=value.length)>16384)return null;
      parts.push(value);
    }
    return parts.join('');
  }
  function pineParse(code, allowExportedMethods=false, version=5) {
    var topAssign = function (T) { var d = 0; for (var q = 0; q < T.length; q++) { var t = T[q]; if (t.t !== 'op') continue; if (t.v === '(' || t.v === '[') d++; else if (t.v === ')' || t.v === ']') d--; else if (d === 0 && ['=', ':=', '+=', '-=', '*=', '/=', '%=', '=>'].indexOf(t.v) >= 0) return q; } return -1; };
    code = pineText(code); var raw = code.split('\n'), lines = [], nid = 0;
    // Visit each token once, even when a call spans hundreds of physical lines.
    function joinGroup(tokens, start) {
      var stack = [];
      var pos = start;
      for (;;) {
        if (pos === tokens.length) {
          if (!stack.length) return;
          if (i + 1 === raw.length) {
            var last = stack[stack.length - 1];
            throw fail('Unclosed "' + last.v + '". Expected "' + (last.v === "(" ? ")" : "]") + '"', last.ln);
          }
          i++;
          var next = lex(raw[i], i + 1, true);
          for (var q = 0; q < next.length; q++) tokens.push(next[q]);
          continue;
        }
        var token = tokens[pos++];
        if (token.t !== 'op') continue;
        if (token.v === '(' || token.v === '[') stack.push(token);
        else if (token.v === ')' || token.v === ']') {
          var opener = stack.pop();
          if (!opener) throw fail('Unexpected "' + token.v + '". No matching opening delimiter', token.ln);
          var expected = opener.v === '(' ? ')' : ']';
          if (token.v !== expected) throw fail('Expected "' + expected + '" to close "' + opener.v + '" from line ' + opener.ln + ', found "' + token.v + '"', token.ln);
        }
      }
    }
    // logical lines: comments out, an open bracket joins the next line
    for (var i = 0; i < raw.length; i++) {
      var txt = raw[i], ln = i + 1; if (/^\s*\/\/@/.test(txt)) continue;
      var ind = 0, k = 0; while (k < txt.length && (txt[k] === ' ' || txt[k] === '\t')) { ind += txt[k] === '\t' ? 4 : 1; k++; }
      var toks = lex(txt, ln, true); if (!toks.length) { var cm = txt.indexOf('/*'), note = txt.indexOf('//'); if (cm >= 0 && (note < 0 || note > cm) && txt.indexOf('*/', cm) < 0) while (i + 1 < raw.length && raw[++i].indexOf('*/') < 0); continue; }
      joinGroup(toks, 0);
      // A wrapped line: this one ends on an operator, the next begins with one, or the next is indented by a width that is not a
      // multiple of four (the published wrapping rule). Comments and blank lines between them are skipped.
      for (;;) {
        var nx = i + 1; while (nx < raw.length && /^\s*(?:\/\/.*)?$/.test(raw[nx])) nx++;
        if (nx >= raw.length) break;
        var w = /^[ \t]*/.exec(raw[nx])[0], wid = 0; for (var q = 0; q < w.length; q++) wid += w[q] === '\t' ? 4 : 1;
        var tail = toks[toks.length - 1], open = tail.t === 'op' ? /^(?:[-+*\/%<>?:,=]|==|!=|<=|>=|:=|[-+*\/%]=)$/.test(tail.v) : tail.t === 'id' && /^(?:and|or|not)$/.test(tail.v);
        var lead = /^\s*(?:[?:+*\/%<>,)]|==|!=|(?:and|or)\b)/.test(raw[nx]) && !/^\s*\/\//.test(raw[nx]) && !/^\s*[-+]\s*[\d.]+\s*=>/.test(raw[nx]);
        if (tail.v === ',' && tail.t === 'op' && /=>/.test(raw[nx]) && toks.some(function (t) { return t.t === 'op' && t.v === '=>'; })) break;
        if (/^\s*[?:,]/.test(raw[nx]) && wid > 0) { /* no line starts with one of these: always a wrapped one */ }
        else if (/^\s*[+-]\s*[\d.]/.test(raw[nx]) && wid % 4 === 0 && wid > ind && (tail.v === '=>' || toks[0].t === 'id' && /^(?:if|else|for|while)$/.test(toks[0].v) || toks.some(function (q, i) { return i && q.t === 'id' && q.v === 'if' && toks[i - 1].t === 'op' && /^:?=$/.test(toks[i - 1].v); }))) break; // +1 under an if is its value
        else if (!(wid > ind && wid % 4) && !(open && wid > 0 && !(tail.v === ',' && tail.t === 'op' && wid <= ind)) && !(lead && wid > ind)) break;
        i = nx;
        var startAt = toks.length, continuation = lex(raw[i], i + 1, true);
        for (var idx = 0; idx < continuation.length; idx++) toks.push(continuation[idx]);
        joinGroup(toks, startAt);
      }
      // float[] x is the older spelling of array<float> x
      for (var z = 0; z + 5 < toks.length; z++) if (toks[z].t === 'id' && toks[z + 1].v === '.' && toks[z + 2].t === 'id' && toks[z + 3].v === '[' && toks[z + 4].v === ']' && toks[z + 5].t === 'id' && !/^(?:and|or|to|by)$/.test(toks[z + 5].v))
        toks.splice(z, 5, { t: 'id', v: 'array', ln: toks[z].ln }, { t: 'op', v: '<', ln: toks[z].ln }, toks[z], toks[z + 1], toks[z + 2], { t: 'op', v: '>', ln: toks[z].ln });
      for (var z = 0; z + 3 < toks.length; z++) if (toks[z].t === 'id' && toks[z + 1].v === '[' && toks[z + 1].t === 'op' && toks[z + 2].v === ']' && toks[z + 2].t === 'op' && toks[z + 3].t === 'id' && !/^(?:and|or|to|by)$/.test(toks[z + 3].v))
        toks.splice(z, 3, { t: 'id', v: 'array', ln: toks[z].ln }, { t: 'op', v: '<', ln: toks[z].ln }, toks[z], { t: 'op', v: '>', ln: toks[z].ln });
      // a = 1, b = 2 are two statements (a comma inside brackets or a <type, list> is not one)
      var part = [], parts = [part], dep = 0, ang = 0;
      toks.forEach(function (t, at) {
        if (t.t === 'op') {
          if (t.v === '(' || t.v === '[') dep++; else if (t.v === ')' || t.v === ']') dep--;
          else if (t.v === '<' && at && /^(?:array|map|matrix|new)$/.test(toks[at - 1].v)) ang++; else if (t.v === '>' && ang) ang--;
          else if (t.v === ',' && !dep && !ang) { part = []; parts.push(part); return; }
        }
        part.push(t);
      });
      while(parts.length>1&&!parts[parts.length-1].length)parts.pop();
      // cond => a := 1, b := 2 and f() => x = 1, x + 1: what stands after the arrow is a block of its own
      var arrow = -1, dp = 0, nest = 0; parts[0].forEach(function (t, at) { if (t.t !== 'op' || arrow >= 0) return; if (t.v === '(' || t.v === '[') dp++; else if (t.v === ')' || t.v === ']') dp--; else if (t.v === '=>' && !dp) arrow = at; });
      if (arrow >= 0 && arrow < parts[0].length - 1 && parts[0][arrow + 1].v !== 'for' && (parts.length > 1 || topAssign(parts[0].slice(arrow + 1)) >= 0)) {
        lines.push({ ind: Math.floor(ind / 4), toks: parts[0].slice(0, arrow + 1), ln: parts[0][0].ln || ln });
        parts[0] = parts[0].slice(arrow + 1); nest = 1;
      }
      parts.forEach(function (T) { if (T.length) lines.push({ ind: Math.floor(ind / 4) + nest, toks: T, ln: T[0].ln || ln }); });
    }
    // f(x) => switch x, with the branches under it: the switch is the function's block, so what is under it moves one step in
    for (var li = 0; li < lines.length; li++) {
      var LT = lines[li].toks, ar = -1, dd = 0;
      for (var lq = 0; lq < LT.length - 1; lq++) { if (LT[lq].t !== 'op') continue; if (LT[lq].v === '(' || LT[lq].v === '[') dd++; else if (LT[lq].v === ')' || LT[lq].v === ']') dd--; else if (LT[lq].v === '=>' && !dd) { ar = lq; break; } }
      if (ar < 0 || LT[ar + 1].t !== 'id' || !/^(?:switch|if|for|while)$/.test(LT[ar + 1].v) || !lines[li + 1] || lines[li + 1].ind <= lines[li].ind) continue;
      var li0 = lines[li].ind; for (var lj = li + 1; lj < lines.length && (lines[lj].ind > li0 || lines[lj].ind === li0 && lines[lj].toks[0].v === 'else'); lj++) lines[lj].ind++;
      lines.splice(li + 1, 0, { ind: li0 + 1, toks: LT.slice(ar + 1), ln: LT[ar + 1].ln || lines[li].ln }); lines[li].toks = LT.slice(0, ar + 1);
    }
    function P(toks) { // expression parser over one token list
      var p = 0, ln = toks.length ? toks[0].ln : 0;
      var peek = function () { return toks[p]; }, isOp = function (v) { return toks[p] && toks[p].t === 'op' && toks[p].v === v; }, isId = function (v) { return toks[p] && toks[p].t === 'id' && toks[p].v === v; };
      var eat = function (v) { if (!isOp(v)) throw fail('Expected "' + v + '"', (toks[p] || toks[toks.length - 1] || { ln: ln }).ln); p++; };
      var node = function (o) { o.id = ++nid; o.ln = (toks[Math.min(p, toks.length - 1)] || { ln: ln }).ln; return o; };
      function ternary() { var c = or(); if (isOp('?')) { p++; var a = ternary(); eat(':'); var b = ternary(); return node({ k: 'tern', c: c, a: a, b: b }); } return c; }
      function or() { var a = and(); while (isId('or')) { p++; a = node({ k: 'or', a: a, b: and() }); } return a; }
      function and() { var a = equality(); while (isId('and')) { p++; a = node({ k: 'and', a: a, b: equality() }); } return a; }
      function equality() { var a = relation(); while (isOp('==') || isOp('!=')) { var o = toks[p++].v; a = node({ k: 'bin', o: o, a: a, b: relation() }); } return a; }
      function relation() { var a = add(); while (isOp('<') || isOp('>') || isOp('<=') || isOp('>=')) { var o = toks[p++].v; a = node({ k: 'bin', o: o, a: a, b: add() }); } return a; }
      function arithmetic(o,a,b) {
        // Avoid inferring Pine qualifiers from runtime Number values. Decimal
        // and scientific literals, inputs, variables, and calls stay distinct.
        var constInt = version < 6 && a.constInt === true && b.constInt === true;
        return node({ k: 'bin', o: o, a: a, b: b, constInt, intDivide: constInt && o === '/' });
      }
      function add() { var a = mul(); while (isOp('+') || isOp('-')) { var o = toks[p++].v; a = arithmetic(o,a,mul()); } return a; }
      function mul() { var a = unary(); while (isOp('*') || isOp('/') || isOp('%')) { var o = toks[p++].v; a = arithmetic(o,a,unary()); } return a; }
      function unary() { if (isId('not')) { p++; return node({ k: 'not', a: unary() }); } if (isOp('-')) { p++; var a=unary(); return node({ k: 'neg', a, constInt:a.constInt }); } if (isOp('+')) { p++; return unary(); } return post(); }
      function post() {
        var a = prim();
        for (;;) {
          if (isOp('.')) {
            p++; var t = toks[p++];
            if(!t||t.t!=='id')throw fail('Expected a name after "."',ln);
            if(a.k==='name')a=node({k:'name',v:a.v+'.'+t.v});
            else if(a.k==='field'||a.k==='idx'&&a.parenthesized)a=node({k:'field',a,field:t.v});
            else if(a.k==='call')a=node({k:'field',a,field:t.v});
            else if(a.k==='idx')throw fail('Wrap an object history reference in parentheses before reading its field: (object[1]).field',ln);
            else if(['lit','bin','neg','tern','not','and','or'].includes(a.k))a=node({k:'field',a,field:t.v}); // (5 * 100).log(), 'USDT'.data()
            else throw fail('Unexpected "."',ln);
            continue;
          }
          if(isOp('<')&&a.k==='name'&&/^(array\.new|matrix\.new|map\.new)$/.test(a.v)){p++;var types=[];while(!isOp('>')){var typ=toks[p++];if(!typ||typ.t!=='id'||!/^[A-Za-z_]\w*$/.test(typ.v))throw fail('Unsupported collection element type',ln);while(isOp('.')){p++;var more=toks[p++];if(!more||more.t!=='id')throw fail('Unsupported collection element type',ln);typ={v:typ.v+'.'+more.v};}types.push(typ.v);if(isOp(','))p++;else if(!isOp('>'))throw fail('Expected >',ln);}p++;if(a.v==='array.new')a.arrayElement=types[0];if(a.v==='map.new')a.mapTypes=types;a.v+='_'+types.join('_').replaceAll('.','_');continue;}
          if (isOp('(')) {
            p++;
            var slots=a.k==='name' ? POSITIONAL_NAMES[a.v] : null, args=[], named=Object.create(null);
            while (!isOp(')')) {
              if (toks[p] && toks[p].t==='id' && toks[p+1] && toks[p+1].t==='op' && toks[p+1].v==='=') {
                var nm=toks[p].v, duplicate=Object.hasOwn(named,nm);
                if (duplicate && version>=6) throw fail('Duplicate named argument '+nm,toks[p].ln);
                var slot=slots ? slots.indexOf(nm) : -1;
                // The legacy close condition precedes the comment. Allow
                // the runtime to distinguish it from the newer string form.
                if (version<6 && slot>=0 && LEGACY_WHEN[a.v]!==undefined && slot>=LEGACY_WHEN[a.v]) slot++;
                if (slot>=0 && slot<args.length) {
                  if (version>=6) throw fail('Duplicate argument '+nm+' in '+a.v,toks[p].ln);
                  duplicate=true;
                }
                p+=2;
                var value=ternary();
                if (!duplicate) named[nm]=value;
              } else args.push(ternary());
              if (isOp(',')) p++;
              else if (!isOp(')')) throw fail('Expected "," or ")"',(toks[p] || {ln:ln}).ln);
            }
            p++; a=node({k:'call',f:a,args:args,named:named}); continue;
          }
          if (isOp('[')) { p++; var ix = ternary(); eat(']'); a = node({ k: 'idx', a: a, i: ix, hist: [], boolHistoryDefault: version >= 6 }); continue; }
          return a;
        }
      }
      function prim() {
        var t = toks[p]; if (!t) throw fail('Unexpected end of line', ln);
        if (t.t === 'num') { p++; return node({ k: 'lit', v: t.v, constInt: version < 6 && t.intLiteral }); }
        if (t.t === 'str') { p++; return node({ k: 'lit', v: t.v }); }
        if (t.t === 'col') { p++; return node({ k: 'lit', v: t.v, colorLiteral:true }); }
        if (t.t === 'id') { p++; if (t.v === 'true') return node({ k: 'lit', v: true }); if (t.v === 'false') return node({ k: 'lit', v: false }); if (t.v === 'na' && !isOp('(')) return node({ k: 'lit', v: null }); return node({ k: 'name', v: t.v }); }
        if (isOp('(')) { p++; var e = ternary(); eat(')'); if(e.k==='idx')e.parenthesized=true; return e; }
        if (isOp('[')) { p++; var it = []; while (!isOp(']')) { it.push(ternary()); if (isOp(',')) p++; } p++; return node({ k: 'tuple', items: it }); }
        throw fail('Unexpected "' + t.v + '"', t.ln);
      }
      return { expr: function () { var e = ternary(); if (p < toks.length) throw fail('Unexpected "' + toks[p].v + '"', toks[p].ln); return e; } };
    }
    function tupleNames(tokens,op,ln){
      if(op!=='=')throw fail('A tuple is declared with "="',ln);
      if(tokens.length<3||tokens.length%2===0||tokens.at(-1).v!==']'||
         !tokens.slice(1,-1).every((t,i)=>i%2?t.v===',':t.t==='id'))
        throw fail('Invalid tuple declaration: expected comma-separated identifiers',ln);
      return tokens.slice(1,-1).filter((_,i)=>i%2===0).map(t=>t.v);
    }
    function stmt(L) {
      var T = L.toks, ln = L.ln, first = T[0];
      if (version>=6&&first.t==='id'&&first.v==='once') return {k:'once',c:T.length>1?P(T.slice(1)).expr():null,body:[],ln,id:++nid};
      if (first.t === 'id' && first.v === 'if') return { k: 'if', c: P(T.slice(1)).expr(), body: [], els: null, ln: ln };
      if (first.t === 'id' && first.v === 'else') { if (T[1] && T[1].t === 'id' && T[1].v === 'if') return { k: 'elif', c: P(T.slice(2)).expr(), body: [], ln: ln }; return { k: 'else', body: [], ln: ln }; }
      if(first.t==='id'&&['break','continue'].includes(first.v)&&T.length===1)return {k:first.v,ln:ln};
      if (first.t === 'id' && first.v === 'for') {
        var eq=topAssign(T), inAt=T.findIndex(t=>t.t==='id'&&t.v==='in');
        if(inAt>1&&(eq<0||inAt<eq)){
          var lhs=T.slice(1,inAt),vars;
          if(lhs.length===1&&lhs[0].t==='id')vars=[lhs[0].v];
          else if(lhs.length===5&&lhs[0].v==='['&&lhs[1].t==='id'&&lhs[2].v===','&&lhs[3].t==='id'&&lhs[4].v===']')vars=[lhs[1].v,lhs[3].v];
          else throw fail('Expected for value in collection or for [index,value] in collection',ln);
          return {k:'forin',vars:vars,source:P(T.slice(inAt+1)).expr(),body:[],ln:ln};
        }
        var to=T.findIndex(t=>t.t==='id'&&t.v==='to'),by=T.findIndex(t=>t.t==='id'&&t.v==='by');
        if(eq===3&&T[1].t==='id'&&/^(?:int|float|var)$/.test(T[1].v)){T=[T[0]].concat(T.slice(2));eq--;to--;if(by>=0)by--;}
        if(eq!==2||T[1].t!=='id'||to<=eq+1)throw fail('for needs "for i = a to b"',ln);
        return {k:'for',v:T[1].v,a:P(T.slice(eq+1,to)).expr(),b:P(T.slice(to+1,by<0?T.length:by)).expr(),s:by<0?null:P(T.slice(by+1)).expr(),body:[],ln:ln};
      }
      if (first.t === 'id' && first.v === 'while') return { k: 'while', c: P(T.slice(1)).expr(), body: [], ln: ln };
      if (first.t === 'id' && first.v === 'switch' && !(T[1] && T[1].t === 'op' && /^:?=$/.test(T[1].v))) return {k:'switch',selector:T.length>1?P(T.slice(1)).expr():null,arms:[],ln:ln};
      if(first.t==='id'&&first.v==='type'&&!(T[1]&&T[1].t==='op')){if(T.length!==2||T[1].t!=='id')throw fail('Expected type name',ln);return {k:'type',name:T[1].v,fields:[],ln:ln};}
      if(first.t==='id'&&first.v==='enum'){if(T.length!==2||T[1].t!=='id')throw fail('Expected enum name',ln);return {k:'enum',name:T[1].v,members:[],ln:ln};}
      var exportedMethod=allowExportedMethods&&L.ind===0&&first.v==='export'&&T[1]?.v==='method'&&T[2]?.v!=='(';
      if(exportedMethod){T=T.slice(1);first=T[0];}
      if(first.t==='id'&&first.v==='export'&&L.ind===0&&/^\s*library\s*\(/m.test(code)){T=T.slice(1);first=T[0];}
      if (first.t === 'id' && (first.v === 'import' || first.v === 'export')) throw fail('"' + first.v + '" is not supported here', ln);
      var q = topAssign(T);
      if (q > 0) {
        var op = T[q].v, L0 = T.slice(0, q), R = T.slice(q + 1);
        if(op==='=>'){
          var method=L0[0].v==='method'&&!(L0[1]&&L0[1].v==='(');if(method)L0=L0.slice(1);
          if(L0.length<3||L0[0].t!=='id'||L0[1].v!=='('||L0[L0.length-1].v!==')')throw fail('A function is written name(a, b) => expression',ln);
          var args=L0.slice(2,-1),groups=[],part=[],depth=0,angle=0;
          for(var token of args){if(token.t==='str'){part.push(token);continue;}if(token.v===','&&!depth&&!angle){groups.push(part);part=[];continue;}part.push(token);if(token.v==='('||token.v==='[')depth++;else if(token.v===')'||token.v===']')depth--;else if(!depth&&token.v==='<'&&part.some(t=>['array','map','matrix'].includes(t.v))&&!part.some(t=>t.v==='='))angle++;else if(!depth&&token.v==='>'&&angle)angle--;}
          if(part.length)groups.push(part);var parameters=groups.map(function(group){var eq=topAssign(group),lhs=eq<0?group:group.slice(0,eq),name=lhs[lhs.length-1];if(!name||name.t!=='id'||lhs.some(t=>t.t!=='id'&&!['<','>',',','.'].includes(t.v)))throw fail('Invalid function parameter',ln);var type=lhs.slice(0,-1).map(t=>t.v).filter(v=>!['series','simple','const','input'].includes(v)).join('');return {name:name.v,type:type||null,defaultValue:eq<0?null:P(group.slice(eq+1)).expr()};});
          if(new Set(parameters.map(p=>p.name)).size!==parameters.length)throw fail('Duplicate parameter name',ln);
          if(method&&(!parameters.length||!parameters[0].type))throw fail('Method requires an explicitly typed receiver',ln);
          return {k:'fn',name:L0[0].v,params:parameters.map(p=>p.name),parameters,methodType:method?parameters[0].type:null,exportedMethod,e:R.length?P(R).expr():null,body:[],ln:ln};
        }
        if(version>=6&&R[0]?.t==='id'&&R[0].v==='once')throw fail('once cannot return a value',ln);
        if (R.length && R[0].t === 'id' && (['switch','if','for','while'].includes(R[0].v)) && !(R[0].v==='switch' && R[1] && R[1].t==='op' && R[1].v==='?')){
          var target;
          if(L0[0].v==='['){
            target={names:tupleNames(L0,op,ln),op:op};
          }else{
            const declaredType=L0.slice(0,-1).map(t=>t.v).join(' ');
            var typed=op==='='&&L0.length>3&&L0[L0.length-1].t==='id'&&L0[L0.length-2].t!=='op'||op==='='&&L0.length>3&&L0[L0.length-2].v==='>';
            if(op==='='&&L0.length>=4&&typed)L0=L0.filter((t,i)=>i===L0.length-1||/^(?:var|varip)$/.test(t.v));
            else if(op!=='='&&L0.length>=3&&L0.length%2===1&&L0.every((t,i)=>i%2?t.v==='.':t.t==='id'))L0=[{t:'id',v:L0.map(t=>t.v).join(''),ln:ln}];
            if(L0.some(t=>t.t!=='id')||!['=',':='].includes(op)&&!(L0.length===1&&['+=','-=','*=','/=','%='].includes(op)))throw fail('Invalid conditional assignment',ln);
            target={name:L0[L0.length-1].v,declarationType:declaredType,op:op,isVarip:L0.some(t=>t.v==='varip'),isVar:L0.some(t=>t.v==='var'||t.v==='varip'),isBool:L0.some(t=>t.v==='bool')};
          }
          var structure=stmt({toks:R,ln:ln});structure.target=target;structure.id=++nid;return structure;
        }
        if (L0[0].t === 'op' && L0[0].v === '[') return {k:'tup',names:tupleNames(L0,op,ln),e:P(R).expr(),ln};
        // points.get(1).price := 9 changes the object a call hands back
        if(op!=='='&&L0.length>3&&L0[L0.length-1].t==='id'&&L0[L0.length-2].v==='.'&&L0.some(t=>t.v==='('))return {k:'setfield',host:P(L0.slice(0,-2)).expr(),field:L0[L0.length-1].v,op,e:P(R).expr(),ln};
        var ids = L0.filter(function (t) { return t.t === 'id'; }), name = ids[ids.length - 1];
        if(L0.length>=3&&L0.length%2===1&&L0.every((t,i)=>i%2===0?t.t==='id':t.v==='.')&&op!== '=')return {k:'set',name:L0.map(t=>t.v).join(''),op,e:P(R).expr(),ln};
        if (!name || (L0.some(function(t){return t.t!=='id';})&&!/^(?:(?:var|varip) )?(?:(?:series|simple|const) )?(?:(?:array|map|matrix) < [A-Za-z_]\w*(?: \. [A-Za-z_]\w*){0,2}(?: , [A-Za-z_]\w*(?: \. [A-Za-z_]\w*)?)? >|[A-Za-z_]\w* \. [A-Za-z_]\w*(?: \. [A-Za-z_]\w*)?) [A-Za-z_]\w*$/.test(L0.map(t=>t.v).join(' ')))) throw fail('Cannot assign to this', ln);
        var isVar = ids.some(function (t) { return t.v === 'var' || t.v === 'varip'; });
        var declarationType=L0.slice(0,-1).map(t=>t.v).join(' ');
        return { k: op === '=' ? 'decl' : 'set', name: name.v, op: op, isVar: isVar, isVarip: ids.some(t=>t.v==='varip'), declarationType:declarationType, e: P(R).expr(), ln: ln, id: ++nid };
      }
      var expression=P(T).expr();if(expression.k==='call')expression.statementCall=true;
      return { k: 'expr', e: expression, ln: ln };
    }
    // blocks by indentation
    var pos = 0;
    const enumNames=new Set(),titleStrings=new Map();
    let titleCursor=0;
    function block(ind) {
      var out = [];
      while (pos < lines.length && lines[pos].ind >= ind) {
        if (lines[pos].ind > ind) throw fail('Unexpected indentation', lines[pos].ln);
        var s = stmt(lines[pos]); pos++;
        if(s.k==='enum'){
          if(ind!==0)throw fail('Enum declarations must be top-level',s.ln);
          if(enumReservedNames.has(s.name))throw fail('Enum name '+s.name+' conflicts with a built-in type or namespace',s.ln);
          if(enumNames.has(s.name))throw fail('Duplicate enum name '+s.name,s.ln);
          enumNames.add(s.name);
          while(titleCursor<out.length){
            const d=out[titleCursor++];
            if(d.k==='decl'&&!d.isVar&&/^(?:const )?string$|^$/.test(d.declarationType)){
              const value=enumTitle(d.e,titleStrings);
              if(value!==null)titleStrings.set(d.name,value);
            }else if(d.k==='set')titleStrings.delete(d.name);
          }
          while(pos<lines.length&&lines[pos].ind===ind+1){
            const line=lines[pos++],ft=line.toks,name=ft[0].v;
            if(ft[0].t!=='id'||(ft.length!==1&&(ft.length<3||ft[1].v!=='='))||s.members.some(m=>m.name===name))
              throw fail('Expected unique enum member with optional string title',line.ln);
            const title=ft.length===1?name:enumTitle(P(ft.slice(2)).expr(),titleStrings);
            if(title===null)throw fail('Enum title requires a constant string',line.ln);
            s.members.push({name,title});
          }
          if(!s.members.length||s.members.length>128)throw fail('Enum requires 1–128 members',s.ln);
        }
        if(s.k==='type'){
          if(ind!==0)throw fail('Type declarations must be top-level',s.ln);
          s.varipFields=Object.create(null);
          while(pos<lines.length&&lines[pos].ind===ind+1){
            var line=lines[pos++],ft=line.toks,eq=topAssign(ft),lhs=eq<0?ft:ft.slice(0,eq),varip=lhs[0]?.v==='varip';
            if(varip)lhs=lhs.slice(1);
            if(lhs.length>2){while(lhs.length>2&&/^(?:series|simple|const)$/.test(lhs[0].v))lhs=lhs.slice(1);if(lhs.slice(0,-1).every(t=>t.t==='id'||['<','>',',','.'].includes(t.v))&&lhs.at(-1).t==='id')lhs=[{t:'id',v:lhs.slice(0,-1).map(t=>t.v).join('')},lhs.at(-1)];}
            if(lhs.length===1&&eq>0)lhs=[{t:'id',v:''},lhs[0]]; // active = false: the value says what it is
            if(lhs.length!==2||lhs.some(t=>t.t!=='id')||s.fields.some(f=>f.name===lhs[1].v))throw fail('Expected unique typed field',line.ln);
            if(varip&&!['int','float','bool','string','color'].includes(lhs[0].v))throw fail('varip object fields currently require a scalar type',line.ln);
            if(varip)s.varipFields[lhs[1].v]=lhs[0].v;
            s.fields.push({type:lhs[0].v,name:lhs[1].v,e:eq<0?null:P(ft.slice(eq+1)).expr()});
          }
          if(!s.fields.length||s.fields.length>128)throw fail('Type requires 1–128 fields',s.ln);
        }
        if(s.k==='switch'){
          while(pos<lines.length&&lines[pos].ind===ind+1){var arm=lines[pos++],arrow=topAssign(arm.toks);if(arrow<0||arm.toks[arrow].v!=='=>')throw fail('Switch branch requires =>',arm.ln);var cond=arrow?P(arm.toks.slice(0,arrow)).expr():null,tail=arm.toks.slice(arrow+1),body=tail.length?null:block(ind+2);if(!tail.length&&!body.length)throw fail('Switch branch has no body',arm.ln);if(s.arms.some(a=>a.cond===null))throw fail('Default switch branch must be last',arm.ln);if(tail.length===1&&tail[0].t==='id'&&/^(?:break|continue)$/.test(tail[0].v)){body=[{k:tail[0].v,ln:tail[0].ln}];tail=[];}s.arms.push({cond:cond,e:tail.length?P(tail).expr():null,body:body});}
          if(!s.arms.length)throw fail('Switch needs branches',s.ln);
        }
        if (s.body && !(s.k === 'fn' && s.e)) { s.body = pos < lines.length && lines[pos].ind > ind ? block(ind + 1) : []; if (!s.body.length && s.k !== 'fn') throw fail('This line needs an indented block under it', s.ln); if (s.k === 'fn' && !s.body.length) throw fail('The function has no body', s.ln); }
        if (s.k === 'elif' || s.k === 'else') { var prev = out[out.length - 1]; while (prev && prev.els && prev.els.k === 'if') prev = prev.els; if (!prev || prev.k !== 'if' || prev.els) throw fail('"else" without an "if" above it', s.ln); prev.els = s.k === 'else' ? { k: 'block', body: s.body } : { k: 'if', c: s.c, body: s.body, els: null }; continue; }
        out.push(s);
      }
      return out;
    }
    var program=block(0);
    function validateFlow(body,depth,initial=[]){
      // Nested blocks may shadow outer bindings. A tuple always declares
      // new identifiers in this block, except for repeated discards.
      const locals=new Map(initial.map(name=>[name,false]));
      function declare(name,tuple,ln){
        if(name==='_')return;
        if(locals.has(name)&&(tuple||locals.get(name)))
          throw fail('Identifier "'+name+'" is already declared in this scope',ln);
        locals.set(name,tuple);
      }
      for(const st of body){
        if((st.k==='break'||st.k==='continue')&&!depth)throw fail(st.k+' is only valid inside a loop',st.ln);
        const binding=st.target||st;
        if(binding.names)for(const name of binding.names)declare(name,true,st.ln);
        else if(binding.op==='=')declare(binding.name,false,st.ln);
        const inner=st.k==='fn'?0:depth+(['for','forin','while'].includes(st.k)?1:0);
        if(st.body)validateFlow(st.body,inner,st.k==='fn'?st.params:st.k==='for'?[st.v]:st.k==='forin'?st.vars:[]);
        if(st.els)validateFlow([st.els],inner);
        if(st.arms)for(const arm of st.arms)if(arm.body)validateFlow(arm.body,inner);
      }
    }
    validateFlow(program,0);return program;
  }

  var PINE_ALIAS = { sma: 1, ema: 1, rma: 1, wma: 1, vwma: 1, rsi: 1, mfi: 1, cmo: 1, atr: 1, stdev: 1, variance: 1, correlation: 1, highest: 1, lowest: 1, highestbars: 1, lowestbars: 1, change: 1, crossover: 1, crossunder: 1, cross: 1, macd: 1, bb: 1, stoch: 1, cci: 1, mom: 1, roc: 1, cum: 1, barssince: 1, valuewhen: 1, tr: 1, vwap: 1, supertrend: 1, pivothigh: 1, pivotlow: 1, dev: 1, swma: 1, hma: 1, linreg: 1, rising: 1, falling: 1 };
  // Decimal half ticks can fall just below the midpoint after division.
  // Limit compensation to rounding noise, always below a millionth of a tick.
  function roundTickPrice(price,tick){
    var units=price/tick,mid=Math.floor(units)+0.5;
    var tolerance=Math.min(1e-6,2*Number.EPSILON*Math.abs(units));
    return Math.round(Math.abs(units-mid)<=tolerance?mid:units)*tick;
  }
  function roundDecimal(x,d){
    // Round the magnitude so negative ties still go away from zero.
    var precision=Math.min(16,Math.trunc(d)),magnitude=Math.abs(x);
    if(!precision)return Math.sign(x)*Math.round(magnitude)||0;
    var factor=10**precision,scaled=magnitude*factor;
    if(scaled>=Number.MAX_SAFE_INTEGER)return x;
    // Scaling a decimal price can move an exact half just below the
    // midpoint. Shift its decimal exponent only for ambiguous ties.
    if(Math.abs(scaled-Math.floor(scaled)-.5)<=Number.EPSILON*scaled){
      var [mantissa,exponent]=String(magnitude).split('e');
      scaled=Number(mantissa+'e'+(Number(exponent||0)+precision));
    }
    var rounded=Math.round(scaled)/factor;
    return x < 0 ? -rounded || 0 : rounded;
  }
  var PINE_MATH = Object.assign(Object.create(null), { abs: Math.abs, sqrt: Math.sqrt, log: Math.log, exp: Math.exp, floor: Math.floor, ceil: Math.ceil, sign: Math.sign, sin: Math.sin, cos: Math.cos, tan: Math.tan, log10: Math.log10, asin: Math.asin, acos: Math.acos, atan: Math.atan, todegrees: x=>x*180/Math.PI, toradians: x=>x*Math.PI/180 });
  // the published argument names, in order, for the built-ins that read their arguments by place
  var PINE_ARGS = Object.create(null); 'str.contains:source,str|str.startswith:source,str|str.endswith:source,str|str.pos:source,str|str.length:string|str.lower:source|str.upper:source|str.trim:source|str.tonumber:string|str.match:source,regex|str.repeat:source,repeat,separator|str.replace:source,target,replacement,occurrence|str.replace_all:source,target,replacement|str.split:string,separator|str.substring:source,begin_pos,end_pos|int:x|float:x|bool:x|string:x|color:x|line:x|label:x|box:x|table:x|linefill:x|polyline:x|ta.barssince:condition|ta.valuewhen:condition,source,occurrence|barssince:condition|valuewhen:condition,source,occurrence|array.new:size,initial_value|array.get:id,index|array.set:id,index,value|array.push:id,value|array.unshift:id,value|array.insert:id,index,value|array.remove:id,index|array.includes:id,value|array.indexof:id,value|array.lastindexof:id,value|array.concat:id1,id2|array.slice:id,index_from,index_to|array.fill:id,value,index_from,index_to|array.join:id,separator|array.sort:id,order,sort_field|array.sort_indices:id,order,sort_field|array.covariance:id1,id2,biased|array.percentrank:id,index|map.get:id,key|map.put:id,key,value|map.remove:id,key|map.contains:id,key|map.put_all:id,id2|matrix.new:rows,columns,initial_value|matrix.get:id,row,column|matrix.set:id,row,column,value|matrix.row:id,row|matrix.col:id,column|matrix.fill:id,value,from_row,to_row,from_column,to_column|matrix.add_row:id,row,array_id|matrix.add_col:id,column,array_id|matrix.remove_row:id,row|matrix.remove_col:id,column|matrix.swap_rows:id,row1,row2|matrix.swap_columns:id,column1,column2|matrix.submatrix:id,from_row,to_row,from_column,to_column|matrix.reshape:id,rows,columns|matrix.sort:id,column,order|matrix.concat:id1,id2|matrix.kron:id1,id2|matrix.pow:id,power'.split('|').forEach(function (q) { var at = q.indexOf(':'); PINE_ARGS[q.slice(0, at)] = q.slice(at + 1).split(','); });
  // Validate before evaluation, including calls inside inactive branches. Only use
  // stable positional slots. Overloads with shifting arguments need type resolution.
  var POSITIONAL_NAMES = Object.create(null);
  const LEGACY_WHEN = Object.assign(Object.create(null),{'strategy.entry':8,'strategy.order':8,'strategy.exit':13,'strategy.close':1,'strategy.close_all':0});
  for (const [name, params] of Object.entries(PINE_ARGS)) {
    if (/^(str|array|matrix|map|ta)\./.test(name)) POSITIONAL_NAMES[name] = params;
  }
  for (const group of [
    'hline:price,title,color,linestyle,linewidth,editable,display',
    'plot:series,title,color,linewidth,style,trackprice,histbase,offset,join,editable,show_last,display,format,precision,force_overlay,linestyle',
    'strategy.entry strategy.order:id,direction,qty,limit,stop,oca_name,oca_type,comment,alert_message,disable_alert',
    'strategy.exit:id,from_entry,qty,qty_percent,profit,limit,loss,stop,trail_price,trail_points,trail_offset,oca_name,comment,comment_profit,comment_loss,comment_trailing,alert_message,alert_profit,alert_loss,alert_trailing,disable_alert',
    'strategy.close:id,comment,qty,qty_percent,alert_message,immediately,disable_alert',
    'strategy.close_all:comment,alert_message,immediately,disable_alert',
    'strategy.cancel:id',
    'strategy.risk.max_drawdown strategy.risk.max_intraday_loss:value,type,alert_message',
    'strategy.risk.max_intraday_filled_orders strategy.risk.max_cons_loss_days:count,alert_message',
    'strategy.risk.max_position_size:contracts','strategy.risk.allow_entry_in:value',
    'request.security:symbol,timeframe,expression,gaps,lookahead,ignore_invalid_symbol,currency,calc_bars_count',
    'request.security_lower_tf:symbol,timeframe,expression,ignore_invalid_symbol,currency,ignore_invalid_timeframe,calc_bars_count',
    'math.pow:base,exponent', 'ta.sma ta.ema ta.wma ta.rma ta.rsi ta.vwma ta.hma:source,length',
    'ta.cross ta.crossover ta.crossunder:source1,source2', 'ta.atr:length'
  ]) {
    const [names, params] = group.split(':');
    for (const name of names.split(' ')) POSITIONAL_NAMES[name] = params.split(',');
  }
  var PINE_IGNORED = { bgcolor: 1, fill: 1, barcolor: 1, alertcondition: 1, alert: 1, plotchar: 1, plotarrow: 1, plotcandle: 1, plotbar: 1, 'label.new': 1, 'line.new': 1, 'box.new': 1, 'table.new': 1, 'log.info': 1 };

  // ── the broker of the strategy tester (15 Dec 2026, owner: the strategy tester "must be in pine code and or mq5/mq4"), shared by the Pine strategies and the
  // MetaTrader expert advisors. Rules: an order given on a candle's close fills at the NEXT candle's open (an expert advisor, run at each candle's open, fills at
  // that open); a limit / stop order when the candle reaches it; a stop counts before a target within a candle; a gap fills at the open; an opposite order reverses;
  // one position at a time. EVERY TRADE HAS A STOP: the script's own (strategy.exit / OrderSend sl), else the tester's safety stop (ATR × opts.stopK); a trade that can have
  // neither is not opened (counted in .skipped). Display only: nothing here reaches an order.
  function makeBroker(B, opts) {
    opts = opts || {};
    var BR = { on: false, bar: 0, pend: [], cur: null, lots: [], pyramiding:1, processOnClose:false, verifyTicks:0, exits: {}, trades: [], skipped: 0, cap: 10000, qty: 1, qtyType:'strategy.fixed', marginLong:0,marginShort:0, magnifier:null,activeCandle:null,ticket: 0, pineExitOrders: new Map(), feeType:null, fee:0, slipTicks:0, net:0, outcome:{wins:0,losses:0,even:0,gain:0,loss:0}, contractsHeld:{long:0,short:0}, MT: opts.mintick > 0 ? opts.mintick : 0.01 }, SAFE = null;
    // One execution can produce several trade rows or both close and open
    // exposure. Risk limits count the filled order once at its origin.
    BR.fills=0;BR.fillsAtOpen=0;BR.firstClosedIndex=0;
    // Record the cumulative number of closed trades just before each fill.
    // One reversal can close several tickets, and an entry may close none.
    const orderWindow=9000,closedBefore=[];
    function recordFill(before=BR.trades.length){
      const slot=BR.fills++%orderWindow;
      if(!BR.pineVersion)return;
      if(BR.fills>orderWindow&&BR.pineVersion<6)
        throw fail('Maximum number of orders (9000) reached');
      closedBefore[slot]=before;
      if(BR.fills>orderWindow)BR.firstClosedIndex=closedBefore[BR.fills%orderWindow];
    }
    BR.shares={all:0,win:0,loss:0};
    function atrAt(i) { if (!SAFE) SAFE = M.rma(M.tr(B), opts.atrN || 14); return i >= 0 ? SAFE[i] : null; }
    function exOf(c) { return pineOrders(c)[0] || BR.exits[c.id] || BR.exits['*'] || null; }
    function effStop(c) { if(c.sl!=null)return c.sl;var ex=exOf(c);return (ex&&levels(c,ex).stop)??c.safe; }
    function effLimit(c) { if(c.tp!=null)return c.tp;var ex=exOf(c);return ex?levels(c,ex).limit:null; }
    function feeFor(px,qty){if(!BR.fee)return 0;if(BR.feeType==='strategy.commission.cash_per_contract')return BR.fee*qty;if(BR.feeType==='strategy.commission.cash_per_order')return BR.fee;return Math.abs(px*qty*opts.pointValue)*BR.fee/100;}
    // The native historical market broker quantizes off-grid feed prices to
    // the known instrument tick; keep raw prices in Pine OHLC expressions.
    // Do not guess a tick for a contract with no supplied metadata.
    var nativeAccounting=opts.scriptFirst&&opts.executionModel==='tradingview-ohlc';
    // Sample only the path actually traversed while a position exists,
    // with realised equity as the reference peak. The independent marked
    // high-water metric is deliberately not labelled as TradingView's.
    var trackRisk=nativeAccounting&&opts.pointValue>0,riskPeak=null,markedPeak=null,intrabarDD=0,intrabarMarkedDD=0,riseFrom=null,intrabarRise=0,intrabarDDPct=0,intrabarRisePct=0;
    function observeIntrabar(px){
      if(!trackRisk||!isNum(px))return;
      var realized=BR.cap+BR.net,marked=equityAt(px),seen=markAt(px);
      if(BR.observeRiskEquity)BR.observeRiskEquity(marked);
      for(var l of BR.lots){var gone=(seen-l.entry)*l.dir;if(!(l.best>=gone))l.best=gone;if(!(l.worst<=gone))l.worst=gone;}
      riskPeak=Math.max(riskPeak??BR.cap,realized);
      markedPeak=Math.max(markedPeak??BR.cap,marked);
      intrabarDD=Math.max(intrabarDD,riskPeak-marked);
      if(riskPeak>0)intrabarDDPct=Math.max(intrabarDDPct,100*(riskPeak-marked)/riskPeak);
      if(riseFrom!=null){intrabarRise=Math.max(intrabarRise,marked-riseFrom);if(marked>0)intrabarRisePct=Math.max(intrabarRisePct,100*(marked-riseFrom)/marked);}
      intrabarMarkedDD=Math.max(intrabarMarkedDD,markedPeak-marked);
    }
    // The run-up starts at the lowest equity any entry was filled at (its fee taken, an open gain counted, an open loss not).
    function anchorRise(px){if(!trackRisk)return;var base=BR.cap+BR.net-activeEntryFees();riseFrom=Math.min(riseFrom??Infinity,Math.max(base,equityAt(px)));}
    BR.excursions=()=>trackRisk?{rise:intrabarRise,risePct:intrabarRisePct,fallPct:intrabarDDPct}:null;
    BR.intrabarRisk=()=>({
      maxIntrabarDrawdown:trackRisk?intrabarDD:null,
      maxIntrabarMarkedDrawdown:trackRisk?intrabarMarkedDD:null,
      intrabarDrawdownModel:trackRisk?(opts.realtimeStrategy?'explicit-updates-and-historical-ohlc-realised-peak':'historical-ohlc-realised-peak'):null
    });
    function markAt(px){return nativeAccounting&&opts.mintick>0?roundTickPrice(px,BR.MT):px;}
    function activeEntryFees(){return BR.lots.reduce((n,l)=>n+(l.entryFee||0)*(l.qty/l.initialQty),0);}
    function closeAt(px, why, amount, ex, stop, target, noSlip, exitFeeShare) { var c = BR.cur; if (!c) return; var qty=amount==null?c.qty:Math.min(c.qty,amount);if(!(qty>0))return;
      if(why==='script'||why==='reverse'||why==='order'&&!noSlip)px=markAt(px);
      if(why!=='target'&&!noSlip&&BR.slipTicks)px-=c.dir*BR.slipTicks*BR.MT;
      // Preserve the entry fee directly. Recovering it from a large outlay
      // can invent a nonzero excursion on a flat, commission-free trade.
      var entryFee=(c.entryFee||0)*(qty/c.initialQty);
      var fees=entryFee+feeFor(px,qty)*(exitFeeShare??1),pnl=opts.pointValue>0?c.dir*(px-c.entry)*qty*opts.pointValue-fees:null;var realized=pnl!=null?pnl:c.dir*(px-c.entry)*qty;
      observeIntrabar(px);
      BR.net+=realized;
      if(realized>0){BR.outcome.wins++;BR.outcome.gain+=realized;}
      else if(realized<0){BR.outcome.losses++;BR.outcome.loss-=realized;}
      else BR.outcome.even++;
      var outlay=c.entry*qty*(opts.pointValue||1)+entryFee,share=pnl!=null&&outlay>0?pnl/outlay:0;
      BR.shares.all+=share;if(realized>0)BR.shares.win+=share;else if(realized<0)BR.shares.loss-=share;
      BR.trades.push({ id: c.id, dir: c.dir, qty: qty, fees:fees, pnl:pnl, entryQty:c.initialQty||c.qty, ticket:c.ticket, entryComment:c.comment??c.id, exitId:ex?ex.id:null, exitComment:ex?.comment??null, i: c.i, j: BR.bar, entry: c.entry, exit: px, stop: c.stop0, finalStop: stop===undefined?effStop(c):stop, target: c.target0, finalTarget: target===undefined?effLimit(c):target, risk: c.risk, why: why, t0: c.fillTime==null?B[c.i].time:c.fillTime, t1: BR.activeCandle?BR.activeCandle.time:B[BR.bar].time });
      Object.defineProperties(BR.trades[BR.trades.length-1],{outlay:{value:outlay},entryFee:{value:entryFee},best:{value:c.best},worst:{value:c.worst}}); // what the entry cost, its fee included
      c.qty=quantityLeft(c.qty,qty);
      if(c.qty<=quantityTolerance(c.initialQty,2)){
        chargeOrderWork(BR.lots.length);
        BR.lots=BR.lots.filter(l=>l!==c);
        BR.cur=null;
        for(const [id,x] of BR.pineExitOrders){
          if(x.states)x.states.delete(c.ticket);
          // A wildcard expires with the position. A named bracket can
          // still be waiting on another entry placed before the exit call.
          if(x.from==='*'){
            if(!BR.lots.length)BR.pineExitOrders.delete(id);
          }else if(x.from===c.id&&!BR.lots.some(l=>l.id===x.from)&&
                   !BR.pend.some(o=>o.t==='entry'&&!o.cancelled&&o.id===x.from&&o.createdBar<=x.throughBar)){
            BR.pineExitOrders.delete(id);
          }
        }
      }
      observeIntrabar(px);
    }
    function priceExitAt(px,why,amount,ex,stop,target,trailing){
      var origin=BR.cur;
      if(origin&&amount>0)recordFill();
      if(ex)ex={id:ex.id,comment:(why==='target'?ex.commentProfit:trailing?ex.commentTrailing:ex.commentLoss)??ex.comment};
      if(!ex||!origin||BR.closeEntriesRule!=='FIFO'){closeAt(px,why,amount,ex,stop,target);return;}
      var left=Math.min(origin.qty,amount),total=left,tolerance=quantityTolerance(total,BR.lots.length);
      // The order's own lot determines trigger and reservation. The fill is
      // reported against oldest positions, without charging one fee per lot.
      for(var lot of BR.lots.slice()){
        if(left<=tolerance)break;
        var q=Math.min(left,lot.qty);
        BR.cur=lot;closeAt(px,why,q,ex,stop,target,false,BR.feeType==='strategy.commission.cash_per_order'?q/total:1);left=quantityLeft(left,q);
      }
      BR.cur=BR.lots.includes(origin)?origin:null;
    }
    // A named entry exit covers orders created through the call bar. A wildcard exit persists
    // for the open position. Keep the order creation bar, not its potentially delayed fill bar.
    function pineOrders(c){return Array.from(BR.pineExitOrders.values()).filter(x=>x.from==='*'||(x.from===c.id&&c.createdBar<=x.throughBar)).map(x=>{if(!x.states)x.states=new Map();var state=x.states.get(c.ticket);if(!state){state={ticket:c.ticket,filled:0,active:false,best:null};x.states.set(c.ticket,state);}Object.assign(state,{defer:x.defer,id:x.id,from:x.from,qty:x.qty,percent:x.percent,profit:x.profit,limit:x.limit,loss:x.loss,stop:x.stop,offset:x.offset,trailPrice:x.trailPrice,trailPoints:x.trailPoints,comment:x.comment,commentProfit:x.commentProfit,commentLoss:x.commentLoss,commentTrailing:x.commentTrailing});return state;});}
    function levels(c,x){
      // v5 uses absolute prices. In v6 choose the level reached first from
      // this specific fill (including slippage), independently for each pair.
      function pair(price,ticks,side){
        if(ticks==null)return price??null;
        var relative=c.entry+side*ticks*BR.MT;
        if(price==null)return relative;
        return BR.v6&&side*(relative-price)<0?relative:price;
      }
      return {stop:pair(x.stop,x.loss,-c.dir),limit:pair(x.limit,x.profit,c.dir),
        activation:pair(x.trailPrice,x.trailPoints,c.dir)};
    }
    function contractSize(qty){
      if(!nativeAccounting||opts.assumedQuantityStep||!(opts.quantityStep>0)||!Number.isFinite(qty))return qty;
      var units=qty/opts.quantityStep;
      var count=Math.floor(units+Number.EPSILON*4*units);
      // Avoid returning 0.30000000000000004 for three 0.1 contracts.
      var scale=1/opts.quantityStep;
      return Number.isSafeInteger(scale)?count/scale:count*opts.quantityStep;
    }
    // Subtract verified contracts in whole steps so e.g. 4.1 - 4.0
    // remains one tradable tenth when sized again on the next fill.
    function quantityLeft(size,filled){
      var left=size-filled,step=opts.quantityStep;
      if(!nativeAccounting||opts.assumedQuantityStep||!(step>0))return left;
      var count=Math.round(left/step),scale=1/step;
      if(!Number.isSafeInteger(count))return left;
      var exact=Number.isSafeInteger(scale)?count/scale:count*step;
      return Math.abs(exact-left)<=quantityTolerance(Math.max(size,filled),4)?exact:left;
    }
    // Bound decimal subtraction noise without discarding a real quantity step.
    function quantityTolerance(size,count){
      var tolerance=Number.EPSILON*size*(count+1);
      return opts.quantityStep>0&&!opts.assumedQuantityStep?Math.min(tolerance,opts.quantityStep/2):tolerance;
    }
    function reservations(c){
      var remaining=c.qty,out=[];
      for(var x of pineOrders(c)){
        if(x.ticket!==c.ticket){x.ticket=c.ticket;x.filled=0;x.active=false;x.best=null;}
        var requested=x.qty!=null?x.qty:x.percent!=null?c.initialQty*x.percent/100:c.initialQty;
        var size=requested>=c.initialQty?c.initialQty:contractSize(requested);
        var amount=Math.min(remaining,Math.max(0,size-x.filled));
        // The reserved order is exhausted even when FIFO books some of
        // the exit against older lots and leaves its originating lot open.
        if(amount>0){
          out.push({x,amount,size});
          remaining=quantityLeft(remaining,amount);
          // Fully reserved lots must not create another fill or trigger a risk halt.
          if(remaining<=quantityTolerance(c.initialQty,out.length))break;
        }
      }
      return out;
    }
    // Optional documented historical OHLC path, not a reconstruction of live ticks.
    function limitTrigger(px,dir){return px+dir*BR.verifyTicks*BR.MT;}
    function targetFirst(b,c,first){return opts.executionModel==='tradingview-ohlc'&&!first&&!BR.magnifier&&(c.dir>0?b.high-b.open<b.open-b.low:b.open-b.low<b.high-b.open);}
    function checkPineExits(b,c){
      var list=reservations(c),d=c.dir,first=BR.activeCandle?c.fillTime===BR.activeCandle.time:c.i===BR.bar;
      // Resolve opening gaps first; then stops before targets on an ambiguous OHLC candle.
      var phases=targetFirst(b,c,first&&c.pendingIntrabar)?[0,2,1]:[0,1,2];
      for(var phase of phases)for(var q of list){
        if(!BR.cur||BR.cur.ticket!==c.ticket||q.done)continue;
        var x=q.x,l=levels(c,x),st=l.stop,lim=l.limit,px=null,why='',trailing=false;
        if(x.active&&x.best!=null){var ts=x.best-d*x.offset*BR.MT;if(st==null||d*(ts-st)>0){st=ts;trailing=true;}}
        if(phase===0&&(!first||opts.scriptFirst&&!c.pendingIntrabar&&(st===c.entry||lim===c.entry))){if(st!=null&&(d>0?b.open<=st:b.open>=st)){px=b.open;why='stop';}else if(lim!=null&&(d>0?b.open>=limitTrigger(lim,d):b.open<=limitTrigger(lim,d))){px=BR.verifyTicks?lim:b.open;why='target';}}
        if(phase===1&&st!=null&&(d>0?b.low<=st:b.high>=st)){px=st;why='stop';}
        if(phase===2&&lim!=null&&(!first||!c.pendingIntrabar)&&(d>0?b.high>=limitTrigger(lim,d):b.low<=limitTrigger(lim,d))){px=lim;why='target';}
        if(px!=null){q.done=true;x.filled=q.size;priceExitAt(px,why,q.amount,x,st,lim,trailing);}
      }
      // A trail ratchets from a completed candle only. Do not assume intrabar ordering.
      if(BR.cur&&BR.cur.ticket===c.ticket)for(var q of list){var x=q.x;if(q.done||x.offset==null||first&&c.pendingIntrabar)continue;var activation=levels(c,x).activation,extreme=d>0?b.high:b.low;if(!x.active&&(d>0?extreme>=activation:extreme<=activation)){x.active=true;x.best=extreme;}else if(x.active)x.best=d>0?Math.max(x.best,extreme):Math.min(x.best,extreme);}
      if(BR.cur&&BR.cur.ticket===c.ticket&&!opts.scriptFirst&&opts.maxBars>0&&BR.bar-c.i+1>=opts.maxBars)closeAt(b.close,'time');
    }
    // Compute open P/L directly. Subtracting initial capital from equity can
    // turn a flat mark into a positive signal after a fractional reversal.
    function lotProfit(px, gross){
      px=markAt(px);
      return BR.lots.reduce((n,l)=>n+(px-l.entry)*l.dir*l.qty*(opts.pointValue||1)
        -(gross?0:(l.entryFee||0)*(l.qty/l.initialQty)),0);
    }
    function openProfit(px){return lotProfit(px,nativeAccounting&&opts.pointValue>0);}
    function equityAt(px){return BR.cap+BR.net+lotProfit(px,false);}
    function marginRatio(dir){return (dir>0?BR.marginLong:BR.marginShort)/100;}
    function liquidationPrice(){if(!BR.lots.length)return null;var dir=BR.lots[0].dir,r=marginRatio(dir),pv=opts.pointValue,qty=BR.lots.reduce((n,l)=>n+l.qty,0);if(!r||!(pv>0)||!qty||r===dir)return null;var avg=BR.lots.reduce((n,l)=>n+l.entry*l.qty,0)/qty,fees=BR.lots.reduce((n,l)=>n+(l.entryFee||0)*(l.qty/l.initialQty),0),p=(BR.cap+BR.net-fees-dir*avg*qty*pv)/((r-dir)*qty*pv);return Number.isFinite(p)&&p>0?p:null;}
    function marginAtClose(px){if(!BR.lots.length)return;var dir=BR.lots[0].dir,r=marginRatio(dir),pv=opts.pointValue;if(!r)return;if(!(px>0))throw fail('Margin simulation requires positive prices');var qty=BR.lots.reduce((n,l)=>n+l.qty,0),required=qty*px*pv*r,deficit=required-equityAt(px);if(deficit<=0)return;var step=opts.quantityStep,amount=Math.min(qty,4*Math.floor((deficit/(px*pv*r))/step+1e-10)*step);if(!(amount>0))return;recordFill();for(var lot of BR.lots.slice()){if(amount<=1e-10)break;BR.cur=lot;var q=Math.min(amount,lot.qty);closeAt(px,'margin',q,null,undefined,undefined,true);amount-=q;}BR.cur=BR.lots[0]||null;}
    function defaultQty(px){
      if(BR.qtyType==='strategy.fixed')return contractSize(BR.qty);
      if(!(opts.pointValue>0&&px>0))throw fail('Cash and equity sizing require verified contract point value and positive execution price');
      var cash=BR.qtyType==='strategy.cash'?BR.qty:equityAt(px)*BR.qty/100;
      var amount=Math.max(0,cash/(px*opts.pointValue));
      // An inferred placeholder increment must not suppress small positions.
      return contractSize(amount);
    }
    function openAt(o, px) {
      chargeOrderWork(BR.lots.length);
      if(!o.netting&&BR.allowedEntryDirection&&BR.allowedEntryDirection!==o.dir)return 0;
      // Size before netting so a sub-contract order cannot close an existing lot.
      var amount=o.qty==null?defaultQty(px):contractSize(o.qty);
      if(!(amount>0)){BR.skipped++;return 0;}
      if(amount!==o.qty)o=Object.assign({},o,{qty:amount});
      if(!o.netting&&BR.maxPositionSize!=null){
        var exposure=BR.lots.reduce((n,l)=>n+(l.dir===o.dir?l.qty:0),0);
        var room=Math.max(0,BR.maxPositionSize-exposure);
        if(o.qty>room||opts.quantityStep>0&&o.qty<opts.quantityStep){
          var qty=Math.min(o.qty,room);
          if(opts.quantityStep>0)qty=Math.floor(qty/opts.quantityStep+1e-10)*opts.quantityStep;
          if(!(qty>quantityTolerance(BR.maxPositionSize,BR.lots.length))){BR.skipped++;return 0;}
          o=Object.assign({},o,{qty});
        }
      }
      var entryFeeShare=1;
      if(o.netting&&BR.cur&&BR.cur.dir!==o.dir){
        // A single strategy.order can reduce multiple lots and open a remainder.
        var orderSize=o.qty,left=orderSize,flatFee=BR.feeType==='strategy.commission.cash_per_order';
        // If collateral only covers the reducing leg, allocate the entire
        // execution fee to that leg before closing any of its lots.
        if(flatFee&&marginRatio(o.dir)){
          var heldQty=BR.lots.reduce((n,l)=>n+l.qty,0);
          var fillPx=(o.limit==null&&o.stop==null?markAt(px):px)+(o.limit==null?o.dir*BR.slipTicks*BR.MT:0);
          var afterClose=BR.cap+BR.net+BR.lots.reduce((n,l)=>n+(fillPx-l.entry)*l.dir*l.qty*opts.pointValue-(l.entryFee||0)*(l.qty/l.initialQty),0);
          if(orderSize>heldQty&&(orderSize-heldQty)*fillPx*opts.pointValue*marginRatio(o.dir)+BR.fee>afterClose+1e-8){
            orderSize=left=heldQty;BR.skipped++;
          }
        }
        var netTolerance=quantityTolerance(orderSize,BR.lots.length);
        for(var lot of BR.lots.slice()){
          if(left<=netTolerance)break;
          BR.cur=lot;
          var amount=Math.min(left,lot.qty);
          closeAt(px,'order',amount,o,undefined,undefined,o.limit!=null,flatFee?amount/orderSize:1);
          left=quantityLeft(left,amount);
        }
        BR.cur=BR.lots[0]||null;
        if(left<=netTolerance)return 0;
        if(flatFee)entryFeeShare=left/orderSize;
        o=Object.assign({},o,{qty:left});
      }
      // strategy.order nets against the position independently of the
      // pyramiding setting. Account for work instead of dropping its fills.
      if(!o.netting&&BR.cur&&BR.cur.dir===o.dir&&BR.lots.length>=BR.pyramiding){
        // Price entries submitted together can all trigger, even if a sibling
        // filled first. Independent entries still consume pyramiding slots.
        if(!nativeAccounting||o.pricePass==null)return 0;
        var independent=0;
        for(const lot of BR.lots)if(lot.pricePass!==o.pricePass&&++independent>=BR.pyramiding)return 0;
      }
      if(o.limit==null&&o.stop==null)px=markAt(px);
      var rawPx=px;
      if(o.limit==null&&BR.slipTicks)px+=o.dir*BR.slipTicks*BR.MT;
      var ratio=marginRatio(o.dir);if(ratio){if(!(px>0))throw fail('Margin simulation requires positive prices');var same=BR.lots.filter(l=>l.dir===o.dir).reduce((n,l)=>n+l.qty,0),quantity=o.qty||BR.qty,required=(same+quantity)*px*opts.pointValue*ratio;if(required+feeFor(px,quantity)*entryFeeShare>equityAt(px)+1e-8){BR.skipped++;return 0;}}
      var a = atrAt(BR.bar - 1), c = { id: o.id, dir: o.dir, qty: o.qty || BR.qty, entry: px, i: BR.bar, createdBar: o.createdBar ?? BR.bar, sl: o.sl == null ? null : o.sl, tp: o.tp == null ? null : o.tp, safe: !opts.scriptFirst && a > 0 && opts.stopK > 0 ? px - o.dir * opts.stopK * a : null, ticket: ++BR.ticket };
      c.pricePass=o.pricePass;
      c.fillTime=BR.activeCandle?BR.activeCandle.time:BR.magnifier?B[BR.bar].time+BR.magnifier.base-BR.magnifier.sec:B[BR.bar].time;c.initialQty=c.qty;c.comment=o.comment;c.entryFee=feeFor(px,c.qty)*entryFeeShare;var orders=pineOrders(c);
      // A gap can make a pre-existing exit marketable at the new entry price.
      // Keep the entry and let the historical path execute the bracket there.
      var attached=nativeAccounting && orders.length>0;
      var initialStops=orders.map(x=>levels(c,x).stop).filter(isNum);var st=initialStops.length?(c.dir>0?Math.min(...initialStops):Math.max(...initialStops)):effStop(c); if (!isNum(st) || !(o.dir * (px - st) > 0)) { if(attached||opts.scriptFirst&&(st==null||st===px))st=null;else { BR.skipped++; return 0; } }   // no stop, no trade
      if(BR.recalc)c.awaitingBracket=true;
      c.stop0 = st; c.target0 = effLimit(c); if(!attached&&c.target0!=null&&!(o.dir*(c.target0-px)>0)&&!(opts.scriptFirst&&c.target0===px)){BR.skipped++;return 0;} c.pendingIntrabar=!!o.pendingIntrabar; c.risk = st==null?null:Math.abs(px - st); if(BR.cur&&BR.cur.dir!==o.dir){
        var reversed=BR.lots.slice();
        // One automatically enlarged entry order closes the opposite
        // position and opens the new one. Allocate the single per-order
        // commission across ledger rows by their share of execution size.
        var cashOrder=BR.feeType==='strategy.commission.cash_per_order';
        var orderQty=cashOrder?c.qty+reversed.reduce((total,lot)=>total+lot.qty,0):0;
        if(cashOrder)c.entryFee*=c.qty/orderQty;
        for(var lot of reversed){BR.cur=lot;closeAt(rawPx,'reverse',undefined,o,undefined,undefined,undefined,cashOrder?lot.qty/orderQty:1);}
      } BR.lots.push(c);BR.cur = c;anchorRise(c.entry);
      // Observe actual filled exposure, including intrabar fills invisible to
      // a closing-bar position_size sample. Reversal closes precede this step;
      // an unfilled order or only the closing leg cannot increase the peak.
      var side=c.dir>0?'long':'short',held=BR.lots.reduce((n,l)=>n+l.qty,0);
      BR.contractsHeld[side]=Math.max(BR.contractsHeld[side],held);
      return c.ticket; }
    function fillAt(o, b) { var d = o.dir;
      if(o.stop!=null&&o.limit!=null&&!o.activated){if(d>0?b.high>=o.stop:b.low<=o.stop)o.activated=true;return null;} // conservative: no same-bar stop-limit fill without known tick order
      if (o.stop != null&&!o.activated) { if (d > 0 ? b.open >= o.stop : b.open <= o.stop) return b.open; return (d > 0 ? b.high >= o.stop : b.low <= o.stop) ? o.stop : null; }
      var verified=limitTrigger(o.limit,-d);if (d > 0 ? b.open <= verified : b.open >= verified) return BR.verifyTicks?o.limit:b.open; return (d > 0 ? b.low <= verified : b.high >= verified) ? o.limit : null; }
    function checkExits(b) { var c = BR.cur; if (!c) return; if(pineOrders(c).length){checkPineExits(b,c);return;} var st = effStop(c), lm = effLimit(c), d = c.dir, first = BR.activeCandle?c.fillTime===BR.activeCandle.time:c.i===BR.bar, px = null, why = '';
      // The open precedes the candle's range. Only use stop-first for ambiguous intrabar touches.
      if (!first && st != null && (d > 0 ? b.open <= st : b.open >= st)) { px=b.open; why='stop'; }
      else if (!first && lm != null && (d > 0 ? b.open >= limitTrigger(lm,d) : b.open <= limitTrigger(lm,d))) { px=BR.verifyTicks?lm:b.open; why='target'; }
      else if (targetFirst(b,c,first&&c.pendingIntrabar)&&lm!=null&&(d>0?b.high>=limitTrigger(lm,d):b.low<=limitTrigger(lm,d))) { px=lm; why='target'; }
      else if (st != null && (d > 0 ? b.low <= st : b.high >= st)) { px=st; why='stop'; }
      else if (lm != null && (!first || !c.pendingIntrabar) && (d > 0 ? b.high >= limitTrigger(lm,d) : b.low <= limitTrigger(lm,d))) { px=lm; why='target'; }
      if (px == null && !opts.scriptFirst && opts.maxBars > 0 && BR.bar - c.i + 1 >= opts.maxBars) { px = b.close; why = 'time'; }
      if (px != null){recordFill();closeAt(px, why);} }
    function closeOrder(o,price){
      var eligible=BR.lots.filter(l=>l.ticket<=o.through),matched=o.all?eligible:eligible.filter(l=>l.id===o.id);
      var total=matched.reduce((n,l)=>n+l.qty,0),left=o.qty!=null?Math.min(o.qty,total):o.percent!=null?total*o.percent/100:total;
      // The requested ID controls order size; FIFO controls which lots fill it.
      if(left<total)left=contractSize(left);
      var fillQty=left;
      // Decimal FIFO subtraction (e.g. 0.4 - 0.1 - 0.3) can leave a
      // positive residue. Never let it book a phantom trade on the next lot.
      var tolerance=quantityTolerance(fillQty,eligible.length);
      if(fillQty>0)recordFill();
      var annotation=o.riskDirectionClose?null:{id:o.all?'Close position order':'Close entry(s) order '+o.id,comment:o.comment};
      for(var lot of BR.closeEntriesRule==='FIFO'?eligible:matched){
        if(left<=tolerance)break;BR.cur=lot;var amount=Math.min(left,lot.qty);
        closeAt(price,'script',amount,annotation,undefined,undefined,false,BR.feeType==='strategy.commission.cash_per_order'?amount/fillQty:1);
        left=quantityLeft(left,amount);
      }BR.cur=BR.lots[0]||null;
    }
    function executeEntry(o,px,P){
        var before=BR.trades.length,ticket=openAt(o,px),opened=ticket?BR.lots.find(l=>l.ticket===ticket):null,filled=BR.trades.slice(before).reduce((n,t)=>n+t.qty,0)+(opened?opened.initialQty:0);
        if(filled>0)recordFill(before);
        if(filled>0&&o.ocaName&&o.ocaType!=='strategy.oca.none')for(var sibling of P){if(sibling===o||sibling.cancelled||sibling.t!=='entry'||sibling.ocaName!==o.ocaName||sibling.ocaType!==o.ocaType)continue;if(o.ocaType==='strategy.oca.cancel')sibling.cancelled=true;else{if(sibling.qty==null&&BR.qtyType!=='strategy.fixed')throw fail('OCA reduce with cash/equity sizing requires explicit sibling quantity');var remaining=quantityLeft(sibling.qty??BR.qty,filled);if(remaining<=quantityTolerance(sibling.qty??BR.qty,2))sibling.cancelled=true;else sibling.qty=remaining;}}
        observeIntrabar(px);
    }
    // Historical path mode only. Each monotone leg begins at the last actual
    // trigger, not at a slipped fill price. No event can see an earlier extreme.
    var pathWork=0,point=0;
    function chargeOrderWork(units){
      pathWork+=units;
      if(pathWork>20000000)throw fail('Historical order processing limit reached. Reduce the number of bars or orders.');
    }
    function tickTolerance(a,b){return Math.min(BR.MT*1e-6,4*Number.EPSILON*Math.max(Math.abs(a),Math.abs(b)));}
    function ratchet(lot,x,price,activation){
      if(x.offset==null)return null;
      if(!x.active&&lot.dir*(price-activation)>=-tickTolerance(price,activation)){x.active=true;x.best=price;}
      if(!x.active)return null;
      if(lot.dir*(price-x.best)>0)x.best=price;
      return x.best-lot.dir*x.offset*BR.MT;
    }
    // Only the first evaluation after a new fill can define initial risk.
    // Partial protection or a later stop must not invent a full-position R.
    BR.captureBracket=function(){
      for(var lot of BR.lots){
        if(!lot.awaitingBracket)continue;
        lot.awaitingBracket=false;
        var orders=reservations(lot),covered=0,worst=null;
        for(var q of orders){
          var lv=levels(lot,q.x);
          if(lv.stop!=null&&lot.dir*(lot.entry-lv.stop)>0){
            covered+=q.amount;
            if(worst==null||lot.dir*(lv.stop-worst)<0)worst=lv.stop;
          }
        }
        if(lot.risk==null&&worst!=null&&covered>=lot.qty*(1-1e-10)){
          lot.stop0=worst;
          lot.risk=Math.abs(lot.entry-worst);
        }
        if(lot.target0==null)lot.target0=effLimit(lot);
      }
    };
    function historicalCandle(b,lastCandle){
      if(!BR.pend.length&&!BR.lots.length)return;
      // The documentation does not settle equal distances. Use low first on a tie.
      // Preserve the low-first tie rule when decimal subtraction makes
      // two equal tick distances appear slightly different.
      var highFirst=b.high-b.open+tickTolerance(b.high,b.low)<b.open-b.low;
      var points=highFirst?[b.open,b.high,b.low,b.close]:[b.open,b.low,b.high,b.close];
      var here=b.open;
      observeIntrabar(here);
      for(var leg=0;leg<points.length;leg++){
        var end=points[leg],changed=false;
        point++;
        while(changed||BR.pend.length||BR.lots.length){
          var next=null;
          const consider=(level,side,event)=>{
            if(level==null)return;
            // Decimal tick arithmetic can put a trigger a few floating-point
            // units beyond an exact touch. Snap only to the leg endpoints,
            // with a cap far below a tick even for large nominal prices.
            if(Math.abs(level-here)<=tickTolerance(level,here))level=here;
            else if(Math.abs(level-end)<=tickTolerance(level,end))level=end;
            var at=side*(here-level)>=0?here:level;
            // A newly marketable price order cannot consume its creation
            // tick. A fresh crossing away from here remains eligible.
            var defer=event.order?.defer??event.q?.x?.defer;
            if(at===here&&defer>=point){
              if(defer>point||side*(end-level)<0)return;
              at=end;
            }
            if(side*(end-at)<0&&at!==here)return;
            var distance=Math.abs(at-here);
            if(!next||distance<next.distance)next={at,distance,event};
          };
          // Stop-limit activation is a separate event. The limit cannot fill
          // from a previous leg. Equal-price orders retain placement order.
          for(var order of BR.pend){
            if(order.t==='close'||order.marketStop||(order.stop==null&&order.limit==null)){
              // A new market order must wait for the next available tick.
              if(order.defer>point)continue;
              if(order.defer===point)consider(end,end>=here?1:-1,{order});
              else consider(here,1,{order});
            }else if(order.stop!=null&&!order.activated){
              consider(order.stop,order.dir,{order,activate:order.limit!=null});
            }else{
              consider(limitTrigger(order.limit,-order.dir),-order.dir,{order,limit:true});
            }
          }
          chargeOrderWork(1+BR.pend.length+BR.lots.length*(1+BR.pineExitOrders.size));
          for(var lot of BR.lots){
            var d=lot.dir,orders=reservations(lot);
            if(!orders.length&&!pineOrders(lot).length){
              var stop=effStop(lot),target=effLimit(lot);
              consider(stop,-d,{lot,stop,target,why:'stop'});
              if(target!=null)consider(limitTrigger(target,d),d,{lot,stop,target,why:'target'});
            }
            for(var q of orders){
              var x=q.x,lv=levels(lot,x),stop=lv.stop,target=lv.limit;
              var trail=ratchet(lot,x,here,lv.activation),trailing=trail!=null&&(stop==null||d*(trail-stop)>0);
              if(trailing)stop=trail;
              consider(stop,-d,{lot,q,stop,target,trailing,why:'stop'});
              if(target!=null)consider(limitTrigger(target,d),d,{lot,q,stop,target,why:'target'});
            }
          }
          // Batch simultaneous executions. The final close already has a
          // normal script pass, so a fill there must not add another one.
          if(changed&&(!next||next.distance>0)){
            changed=false;
            if(!(lastCandle&&leg===3&&here===end)){
              BR.fillPrice=here;
              BR.defer=point+(here===end?1:0);
              BR.afterFill();
              if(BR.fills>=BR.fillCeiling)cancelAtFillCeiling();
              BR.captureBracket();
              BR.fillPrice=BR.defer=undefined;
              continue; // Order placement and cancellation invalidate next.
            }
          }
          if(!next)break;
          here=next.at;
          observeIntrabar(here);
          var e=next.event;
          // Marking the trigger price may have cancelled this candidate.
          if(BR.lossHalt&&e.order?.t!=='close')break;
          if(e.activate){e.order.activated=true;continue;}
          var ticket=BR.ticket,closed=BR.trades.length;
          if(e.order){
            BR.pend.splice(BR.pend.indexOf(e.order),1);
            if(e.order.t==='close')closeOrder(e.order,here);
            else{
              e.order.pendingIntrabar=here!==b.open;
              executeEntry(e.order,e.limit&&BR.verifyTicks?e.order.limit:here,BR.pend);
              BR.pend=BR.pend.filter(o=>!o.cancelled);
            }
          }else{
            BR.cur=e.lot;
            if(e.q)e.q.x.filled=e.q.size;
            priceExitAt(e.why==='target'&&BR.verifyTicks?e.target:here,e.why,e.q?.amount,e.q?.x,e.stop,e.target,e.trailing);
          }
          BR.cur=BR.lots[0]||null;
          if(BR.fills>=BR.fillCeiling)cancelAtFillCeiling();
          if(BR.recalc&&(closed!==BR.trades.length||BR.lots.some(l=>l.ticket>ticket)))changed=true;
        }
        here=end;
        observeIntrabar(here);
        // Price orders crossed on this leg already executed. Test remaining
        // collateral at each inferred tick, including the open after a gap.
        // brokerBar handles the close once, including on magnifier bars.
        if(leg<3 && (BR.marginLong || BR.marginShort)) marginAtClose(here);
      }
      // A new trailing high/low at the close must carry into the next gap.
      for(var lot of BR.lots.slice()){
        for(var q of reservations(lot)){
          var x=q.x;
          if(x.offset!=null)ratchet(lot,x,here,levels(lot,x).activation);
        }
        if(!opts.scriptFirst&&opts.maxBars>0&&BR.bar-lot.i+1>=opts.maxBars){
          BR.cur=lot;closeAt(b.close,'time');
        }
      }
      BR.cur=BR.lots[0]||null;
    }
    function cancelAtFillCeiling(){
      BR.pend.length=0;
      BR.pineExitOrders.clear();
    }
    function pending(atClose) { var b = BR.activeCandle||B[BR.bar], P = BR.pend; BR.pend = [];
      var alreadyCapped=BR.fills>=BR.fillCeiling;
      var closeRecalc=atClose&&BR.processOnClose&&BR.recalc,tickets=BR.ticket,trades=BR.trades.length;
      P.forEach(function (o) {
        if(o.cancelled)return;
        if(!alreadyCapped&&BR.fills>=BR.fillCeiling)return;
        if(atClose&&!BR.processOnClose){
          // A same-calculation reversal queued first gets the next opening
          // tick, even if the later close asks to execute immediately. Keep
          // the close behind it in case the reversal does not fill.
          var waitsForReversal=o.t==='close'&&o.immediately&&BR.pend.some(prior=>
            !prior.cancelled&&prior.t==='entry'&&!prior.netting&&prior.stop==null&&prior.limit==null&&prior.createdBar===BR.bar&&
            BR.lots.some(l=>l.dir===-prior.dir&&l.ticket<=o.through&&(o.all||l.id===o.id)));
          if(!o.immediately||waitsForReversal){BR.pend.push(o);return;}
        }
        var price=atClose?b.close:b.open;
        if(o.t==='close'){closeOrder(o,price);return;}
        var px;if(o.marketStop||o.limit==null&&o.stop==null)px=price;else if(atClose){if(o.stop!=null&&o.limit!=null&&!o.activated){if(o.dir>0?price>=o.stop:price<=o.stop)o.activated=true;px=null;}else if(o.stop!=null&&!o.activated)px=(o.dir>0?price>=o.stop:price<=o.stop)?price:null;else px=(o.dir>0?price<=limitTrigger(o.limit,-o.dir):price>=limitTrigger(o.limit,-o.dir))?(BR.verifyTicks?o.limit:price):null;}else px=fillAt(o,b);if(px==null){BR.pend.push(o);return;}o.pendingIntrabar=!!atClose||(o.limit!=null||o.stop!=null)&&px!==b.open;
        executeEntry(o,px,P);
      });BR.pend=BR.pend.filter(o=>!o.cancelled);
      if(closeRecalc&&(BR.ticket!==tickets||BR.trades.length!==trades)){
        // The closing price is already the final modeled tick of this
        // candle; never let a fill callback reuse its earlier extremes.
        BR.fillPrice=b.close;BR.defer=point+1;
        try{BR.afterFill();BR.captureBracket();}finally{BR.fillPrice=BR.defer=undefined;}
      }
      if(atClose&&BR.fills>=BR.fillCeiling&&(!alreadyCapped||closeRecalc)){
        // Close processing occurs after the regular risk pass. Carry only the
        // liquidation order across the session boundary, never pending entries.
        cancelAtFillCeiling();
        if(BR.lots.length)BR.pend.push({t:'close',all:true,through:BR.ticket,comment:'Risk limit'});
      }
    }
    BR.atrAt = atrAt; BR.openAt = openAt; BR.closeAt = closeAt; BR.checkExits = checkExits; BR.pending = pending; BR.effStop = effStop; BR.effLimit = effLimit;BR.equityAt=equityAt;BR.openProfit=openProfit;BR.defaultQty=defaultQty;BR.liquidationPrice=liquidationPrice;BR.marginAtClose=marginAtClose;BR.nativeAccounting=nativeAccounting;BR.markAt=markAt;BR.activeEntryFees=activeEntryFees;BR.feeFor=feeFor;
    BR.enableMagnifier=function(base){
      var sec=opts.magnifierSec,rows=opts.magnifierBars;
      if(!Number.isSafeInteger(base)||!Number.isSafeInteger(sec)||sec<=0||sec>=base||base%sec||!Array.isArray(rows))throw fail('Bar Magnifier needs a selected lower timeframe that divides the chart interval and real historical candles');
      if(rows.length>100000)throw fail('Bar Magnifier exceeds 100,000 lower timeframe candles');
      var byTime=new Map();for(var row of rows){if(!row||!Number.isSafeInteger(row.time)||row.time%sec||byTime.has(row.time)||![row.open,row.high,row.low,row.close].every(isNum)||row.high<Math.max(row.open,row.close)||row.low>Math.min(row.open,row.close))throw fail('Invalid Bar Magnifier candle');byTime.set(row.time,row);}
      var ratio=base/sec;if(ratio*B.length>100000)throw fail('Bar Magnifier requires more than 100,000 intrabars; reduce chart history');
      var eq=(a,b)=>Math.abs(a-b)<=1e-8*Math.max(1,Math.abs(a),Math.abs(b));
      var groups=B.map(function(c){if(!Number.isSafeInteger(c.time)||c.time%sec)throw fail('Unaligned Bar Magnifier chart candle');var sub=[];for(var j=0;j<ratio;j++){var row=byTime.get(c.time+j*sec);if(!row)throw fail('Incomplete Bar Magnifier data at '+c.time+'; no OHLC fallback is applied');sub.push(row);}
        if(!eq(sub[0].open,c.open)||!eq(sub[sub.length-1].close,c.close)||!eq(Math.max(...sub.map(r=>r.high)),c.high)||!eq(Math.min(...sub.map(r=>r.low)),c.low))throw fail('Bar Magnifier feed does not reconcile with chart OHLC at '+c.time);return sub;});
      BR.magnifier={base,sec,groups};
    };
    BR.brokerTick=function(price,time){
      chargeOrderWork(BR.lots.length);
      // An explicit observation is a single price, not another OHLC path.
      BR.activeCandle={time,open:price,high:price,low:price,close:price};
      try{observeIntrabar(price);pending(false);observeIntrabar(price);}finally{BR.activeCandle=null;}
    };
    // Wait until the calculation ends so a same-bar entry may follow its
    // exit. An unbound exit must not guard an unrelated future position.
    BR.discardUnboundExits=function(cancelledId){
      if(!BR.pineExitOrders.size)return;
      // A different open trade cannot keep the cancelled leg of an OCA
      // group alive. Match by entry ID and original order creation bar.
      const earliest=new Map();
      function remember(order){
        const bar=order.createdBar??BR.bar;
        if(bar<(earliest.get(order.id)??Infinity))earliest.set(order.id,bar);
      }
      for(const lot of BR.lots)remember(lot);
      for(const order of BR.pend)if(order.t==='entry'&&!order.cancelled)remember(order);
      for(const [key,exit] of BR.pineExitOrders){
        if(cancelledId!==undefined&&exit.from!=='*'&&exit.from!==cancelledId)continue;
        if(exit.from==='*'?!earliest.size:(earliest.get(exit.from)??Infinity)>exit.throughBar)
          BR.pineExitOrders.delete(key);
      }
    };
    BR.brokerBar = function () {
      BR.fillsAtOpen=BR.fills;
      if(BR.updateFillCeiling)BR.updateFillCeiling();
      var candles=BR.magnifier?BR.magnifier.groups[BR.bar]:[B[BR.bar]];
      for(var candle of candles){BR.activeCandle=BR.magnifier?candle:null;
        if(opts.executionModel==='tradingview-ohlc')historicalCandle(candle,candle===candles[candles.length-1]);
        else{
          pending(false);
          chargeOrderWork(BR.lots.length*(1+BR.pineExitOrders.size));
          for(var lot of BR.lots.slice()){if(!BR.lots.includes(lot))continue;BR.cur=lot;checkExits(candle);}
          BR.cur=BR.lots[0]||null;
        }
        marginAtClose(candle.close);
      }
      BR.activeCandle=null;
    };
    return BR; }
  const PINE_COMPARISONS=new Set(['==','!=','<','<=','>','>=']);
  function invalidCondition(ln){
    throw fail('Pine v6 requires a bool condition. Use a comparison, bool(value), or not na(value).',ln);
  }
  function markCondition(expr){
    if(!expr)return;
    if((expr.k==='lit'&&typeof expr.v!=='boolean') || expr.k==='neg' ||
       (expr.k==='bin'&&!PINE_COMPARISONS.has(expr.o)))invalidCondition(expr.ln);
    // Pivot functions return float even when there is no confirmed pivot on any bar.
    if(expr.k==='call' && /^ta\.pivot(high|low)$/.test(expr.f.v))invalidCondition(expr.ln);
    expr.requireBoolCondition=true;
  }
  function checkCondition(value,ln){
    // A missing history value may belong to a Boolean series before its first sample.
    if(value!=null && typeof value!=='boolean')invalidCondition(ln);
    return value;
  }
  // Recognize unambiguous Boolean expressions before branch selection. Unknown
  // variables and overloads are checked when the call executes.
  function knownBool(expr,scope){
    while(expr && expr.k==='idx')expr=expr.a;
    if(!expr)return false;
    switch(expr.k){
      case 'lit':return typeof expr.v==='boolean';
      case 'not':case 'and':case 'or':return true;
      case 'bin':return PINE_COMPARISONS.has(expr.o);
      case 'name':return (scope && scope[expr.v]===true) || /^barstate\.(isfirst|islast|ishistory|isrealtime|isnew|isconfirmed|islastconfirmedhistory)$/.test(expr.v);
      case 'call':return /^(bool|na|input\.bool|ta\.(cross|crossover|crossunder|rising|falling)|timeframe\.change)$/.test(expr.f.v);
      default:return false;
    }
  }
  function checkMissingValueArgs(node,scope){
    const fn=node.f.v, source=node.args[0] || node.named[fn==='na'?'x':'source'];
    const replacement=fn==='nz' && (node.args[1] || node.named.replacement);
    if(knownBool(source,scope)||knownBool(replacement,scope))
      throw fail(fn+'() does not accept bool in Pine v6',node.ln);
    // Only identifier arguments (possibly with history) need a second pass.
    return [source,replacement].some(arg=>{while(arg && arg.k==='idx')arg=arg.a;return arg && arg.k==='name';});
  }
  // Detect dependencies known to be stronger than "input" before the first
  // candle. Unknown return types are left to the normal expression checker.
  function checkInputActivity(body,version,scope=Object.create(null)){
    function dependsOnBars(expr,local){
      const pending=[expr];
      let strong=false;
      while(pending.length){
        const node=pending.pop();
        if(!node||typeof node!=='object')continue;
        if(node.k==='name'){
          const name=node.v;
          if(name in local?local[name]:/^(?:open|high|low|close|hl2|hlc3|ohlc4|hlcc4|volume|bar_index|last_bar_index|time|time_close|time_tradingday|timenow|last_bar_time|dayofweek|hour|minute|second|year|month|weekofyear|dayofmonth)$/.test(name)||/^(?:syminfo|timeframe|barstate)\.|^session\.is/.test(name))strong=true;
          continue;
        }
        if(node.k==='idx')strong=true;
        if(node.k==='call'){
          const f=node.f.v;
          if(/^input(?:\.|$)/.test(f)){
            const numeric=f==='input.int'||f==='input.float';
            const positional=numeric&&node.args[node.args[2]?.k==='tuple'?8:10];
            const active=node.named.active||positional;
            if(active){
              if(version!=null&&version<6)throw fail(f+' active requires Pine v6',node.ln);
              if(dependsOnBars(active,local))throw fail(f+' active requires an input bool or constant bool',node.ln);
            }
            if(f==='input.source')strong=true;
            continue;
          }
          if(/^(?:ta\.|request\.|time$|time_close$|timeframe\.change$)/.test(f))strong=true;
          pending.push(node.args,node.named);
          continue;
        }
        for(const child of Object.values(node))if(child&&typeof child==='object')pending.push(child);
      }
      return strong;
    }
    for(const stmt of body){
      const inner=Object.create(scope);
      if(stmt.k==='fn')for(const p of stmt.parameters)inner[p.name]=true;
      const strong=dependsOnBars(stmt.e,inner);
      if(stmt.k==='decl')scope[stmt.name]=strong||/\b(?:simple|series)\b/.test(stmt.declarationType);
      if(stmt.k==='set')scope[stmt.name]=true;
      for(const field of ['c','selector','source','a','b','s'])dependsOnBars(stmt[field],scope);
      if(stmt.body)checkInputActivity(stmt.body,version,inner);
      if(stmt.els)checkInputActivity([stmt.els],version,scope);
      if(stmt.arms)for(const arm of stmt.arms){
        dependsOnBars(arm.cond,scope);
        dependsOnBars(arm.e,scope);
        if(arm.body)checkInputActivity(arm.body,version,Object.create(scope));
      }
    }
  }
  // Keep the existing true marker for Boolean bindings. False means unknown.
  function bindingMarker(type){
    if(type==='bool')return true;
    if(type==='int'||type==='float')return 'number';
    return type==='string'||type==='color'?type:false;
  }
  function orderExpressionType(expr,scope,depth=0){
    if(!expr||depth>40)return false;
    while(expr.k==='idx')expr=expr.a;
    if(knownBool(expr,scope))return true;
    switch(expr.k){
      case 'lit':return expr.colorLiteral?'color':expr.v===null?'na':typeof expr.v;
      case 'name':
        if(expr.v in scope)return scope[expr.v];
        if(/^color\./.test(expr.v))return 'color';
        return /^(open|high|low|close|volume|bar_index|time|hl2|hlc3|ohlc4)$/.test(expr.v)?'number':false;
      case 'call':
        if(/^str\.(tostring|format|format_time)$/.test(expr.f.v))return 'string';
        return bindingMarker(expr.f.v?.replace(/^input\./,''));
      case 'neg':return 'number';
      case 'bin':case 'tern':{
        const a=orderExpressionType(expr.a,scope,depth+1),b=orderExpressionType(expr.b,scope,depth+1);
        if(expr.k==='tern')return a===b?a:false;
        if(a==='number'&&b==='number')return 'number';
        return expr.o==='+'&&a==='string'&&b==='string'?'string':false;
      }
      default:return false;
    }
  }
  function checkOrderArgumentTypes(node,scope){
    for(const [i,key] of POSITIONAL_NAMES[node.f.v].entries()){
      const flag=key==='disable_alert'||key==='immediately';
      if(!flag&&!/^(comment($|_)|alert_)/.test(key))continue;
      const value=node.args[i]??node.named[key];
      if(!value)continue;
      const pending=[value];
      while(pending.length){
        const expr=pending.pop();
        if(expr.k==='tern'){pending.push(expr.a,expr.b);continue;}
        const type=orderExpressionType(expr,scope);
        if(!type)continue;
        if(flag?type!==true:type!=='string'&&type!=='na')
          throw fail(node.f.v+' '+key+' must be a '+(flag?'boolean':'string'),node.ln);
      }
    }
  }
  function markV6ConditionsAndComparisons(ast) {
    // Check syntax regardless of which branches will execute. Only literal
    // `na` is disallowed; variables and typed expressions can be undefined.
    const pending=[ast];
    let scopedCalls=false;
    while(pending.length){
      const node=pending.pop();
      if(!node||typeof node!=='object')continue;
      if(node.k==='call' && /^(na|nz|fixnan)$/.test(node.f.v)){
        if(checkMissingValueArgs(node,null))scopedCalls=true;
      }
      if(node.k==='call'&&LEGACY_WHEN[node.f.v]!==undefined)scopedCalls=true;
      if(node.k==='if'||node.k==='while'||node.k==='tern')markCondition(node.c);
      if(node.k==='switch'&&!node.selector)for(const arm of node.arms)markCondition(arm.cond);
      if(node.k==='not'||node.k==='and'||node.k==='or'){
        markCondition(node.a);
        if(node.k!=='not')markCondition(node.b);
      }
      if(node.k==='bin'&&PINE_COMPARISONS.has(node.o)){
        if([node.a,node.b].some(operand=>operand.k==='lit'&&operand.v===null))
          throw fail('Pine v6 cannot compare directly with na. Use na(value) to check for undefined values.',node.ln);
        node.pineV6Comparison=true;
      }
      for(const value of Object.values(node))if(value&&typeof value==='object')pending.push(value);
    }
    inferBooleanReturns(ast,Object.create(null),scopedCalls);
  }
  // Visit expression trees only. Statement bodies and switch arms get their own
  // lexical context in inferBooleanReturns, including when never executed.
  function checkScopedCalls(expr,scope){
    if(!expr)return;
    const pending=[expr];
    while(pending.length){
      const node=pending.pop();
      if(node.k==='call'&&LEGACY_WHEN[node.f.v]!==undefined)checkOrderArgumentTypes(node,scope);
      if(node.k==='call' && /^(na|nz|fixnan)$/.test(node.f.v))checkMissingValueArgs(node,scope);
      for(const value of Object.values(node))if(value&&typeof value==='object')pending.push(value);
    }
  }
  // Resolve declarations in source order. A non-Boolean binding also has to
  // shadow its outer namesake. Never evaluate a branch to determine its type.
  function inferBooleanReturns(body,scope,scopedCalls){
    for(const node of body){
      if(scopedCalls){
        if(node.k!=='fn')checkScopedCalls(node.e,scope);
        if(node.k!=='if')checkScopedCalls(node.c,scope);
        checkScopedCalls(node.selector,scope);
        checkScopedCalls(node.source,scope);
        if(node.k==='for'){
          checkScopedCalls(node.a,scope);
          checkScopedCalls(node.b,scope);
          checkScopedCalls(node.s,scope);
        }
      }
      if(node.k==='decl'){
        const type=node.declarationType.replace(/\b(var|varip|series|simple|input|const)\b/g,'').trim();
        scope[node.name]=type?bindingMarker(type):orderExpressionType(node.e,scope);
      }else if(node.k==='tup'){
        for(const name of node.names)scope[name]=false;
      }else if(node.k==='if'){
        const chain=[];
        for(let branch=node;branch;branch=branch.els){
          if(scopedCalls)checkScopedCalls(branch.c,scope);
          branch.returnsBool=inferBooleanReturns(branch.body,Object.create(scope),scopedCalls);
          chain.push(branch);
        }
        let suffix=true;
        while(chain.length){
          const branch=chain.pop();
          suffix=branch.returnsBool=branch.returnsBool && suffix;
        }
      }else if(node.k==='switch'){
        let all=node.arms.length>0;
        for(const arm of node.arms){
          if(scopedCalls){checkScopedCalls(arm.cond,scope);checkScopedCalls(arm.e,scope);}
          const result=arm.e?knownBool(arm.e,scope):inferBooleanReturns(arm.body,Object.create(scope),scopedCalls);
          if(!result)all=false;
        }
        node.returnsBool=all;
      }else if(node.body){
        const local=Object.create(scope);
        if(node.k==='fn')for(const p of node.parameters)local[p.name]=bindingMarker(p.type);
        if(node.k==='for')local[node.v]='number';
        if(node.k==='forin')for(const name of node.vars)local[name]=false;
        if(scopedCalls&&node.k==='fn')checkScopedCalls(node.e,local);
        inferBooleanReturns(node.body,local,scopedCalls);
      }
      if(node.target && node.target.op==='='){
        if(node.target.names)for(const name of node.target.names)scope[name]=false;
        else scope[node.target.name]=node.target.isBool || node.returnsBool===true;
      }
    }
    const tail=body[body.length-1];
    return !!tail && (tail.k==='expr'?knownBool(tail.e,scope):tail.returnsBool===true);
  }
  function pineModulo(l,r){
    if(r===0)return null;
    // Pine uses a floored quotient. JS remainder uses truncation instead.
    var rem=l%r;
    return rem===0?0:(rem<0)!==(r<0)?rem+r:rem;
  }
  // The variables of one block, and the block around it. Vars has nothing of its own, so `name in vars` is only ever a variable.
  function Vars(){}
  Vars.prototype=Object.create(null);
  function Scope(v,up){this.v=v;this.up=up;this.persistent=undefined;this.localHistory=undefined;this.paramHistory=undefined;this.boolBindings=undefined;this.kinds=undefined;}
  // Check known enum identities after linking so two library versions with
  // the same exported name remain distinct. Unknown expressions stay unknown.
  function methodAcceptsArguments(fn,c){
    const rest=fn.parameters.slice(1),names=Object.keys(c.named);
    return c.args.length+names.length<=rest.length&&names.every(k=>rest.some(p=>p.name===k))
      &&rest.every((p,i)=>i<c.args.length||names.includes(p.name)||p.defaultValue);
  }
  function checkEnumBindings(program){
    const types=new Set(program.filter(s=>s.k==='enum').map(s=>s.name));
    if(!types.size)return;
    // Preserve enum identities in empty collections. Primitive checks are separate.
    const arrayType=t=>types.has(t)?'array<'+t+'>':'array<*>';
    const mapType=pair=>'map<'+pair.map(t=>types.has(t)?t:'*').join(',')+'>';
    function knownType(t){
      if(types.has(t))return t;
      if(t?.startsWith('array<'))return arrayType(t.slice(6,-1));
      if(t?.startsWith('map<'))return mapType(t.slice(4,-1).split(','));
    }
    // Defer ambiguous overloads to runtime. Distinct enum receivers can
    // disambiguate a method even when its result feeds another call.
    const functions=new Map(),methods=new Map(),returns=new Map();
    for(const s of program)if(s.k==='fn'){
      if(!s.methodType)functions.set(s.name,functions.has(s.name)?null:s);
      else if(!s.libraryMethodScope){
        const type=knownType(s.methodType);
        if(!type||type.includes('*'))continue;
        const key=type+'.'+s.name;
        methods.set(key,methods.has(key)?null:s);
      }
    }
    function argument(p,type,ln){
      const expected=knownType(p.type);
      if(type&&expected&&type!==expected)
        throw fail('Argument '+p.name+' requires '+p.type,ln);
    }
    function merge(a,b,ln){
      if(Array.isArray(a)&&Array.isArray(b)){
        if(a.length!==b.length)throw fail('Conditional tuple arity mismatch',ln);
        return a.map((type,i)=>merge(type,b[i],ln));
      }
      if(a&&b&&a!==b)throw fail('Incompatible enum types in assignment or conditional expression',ln);
      return a||b;
    }
    function infer(x,scope){
      if(!x)return;
      if(x.k==='name'){
        const root=x.v.split('.')[0];
        return root!==x.v&&types.has(root)?root:scope[x.v];
      }
      if(x.k==='idx')return infer(x.a,scope);
      if(x.k==='call'){
        if(x.f.v==='input.enum')return infer(x.args[0]||x.named.defval,scope);
        const [host,op]=x.f.k==='field'?[null,x.f.field]:String(x.f.v).split('.');
        const receiver=x.f.k==='field'?infer(x.f.a,scope):op?scope[host]:undefined;
        const candidate=receiver&&methods.get(receiver+'.'+op);
        const method=candidate&&methodAcceptsArguments(candidate,x)?candidate:null;
        const fn=method||functions.get(x.f.v);
        let first,element;
        for(const [i,arg] of x.args.entries()){
          const type=infer(arg,scope),p=fn?.parameters[i+(method?1:0)];
          if(i===0)first=type;
          if(types.has(type))element=type;
          if(p)argument(p,type,x.ln);
        }
        for(const [key,arg] of Object.entries(x.named)){
          const type=infer(arg,scope),p=fn?.parameters.find(p=>p.name===key);
          if(key==='id')first=type;
          if(p)argument(p,type,x.ln);
        }
        if(x.f.arrayElement)return arrayType(x.f.arrayElement);
        if(x.f.mapTypes)return mapType(x.f.mapTypes);
        if(x.f.v==='array.from'&&element)return arrayType(element);
        if(method)return returns.get(method);
        const owner=host==='array'||host==='map'?first:receiver;
        if(typeof owner==='string'&&owner.startsWith('map<')){
          const [key,value]=owner.slice(4,-1).split(',');
          if(op==='copy')return owner;
          if(op==='keys'||op==='values')return arrayType(op==='keys'?key:value);
          if(op==='get'||op==='remove'||op==='put')return knownType(value);
        }
        if(typeof owner==='string'&&owner.startsWith('array<')){
          if(op==='copy'||op==='slice'||op==='concat')return owner;
          if(/^(get|first|last|pop|shift|remove)$/.test(op))return knownType(owner.slice(6,-1));
        }
        return returns.get(fn);
      }
      if(x.k==='tern'){
        infer(x.c,scope);
        return merge(infer(x.a,scope),infer(x.b,scope),x.ln);
      }
      const left=infer(x.a,scope),right=infer(x.b,scope);
      if(x.k==='bin'&&PINE_COMPARISONS.has(x.o)&&left&&right&&left!==right)
        throw fail('Cannot compare members of different enum types',x.ln);
      if(x.k==='tuple')return x.items.map(item=>infer(item,scope));
    }
    function block(body,scope,used){
      let result;
      for(const s of body){
        if(s.k==='fn'){
          const local=Object.create(scope);
          for(const p of s.parameters){
            argument(p,infer(p.defaultValue,local),s.ln);
            local[p.name]=knownType(p.type);
          }
          returns.set(s,s.e?infer(s.e,local):block(s.body,local,true));
          continue;
        }
        const target=s.target||s;
        const assigned=target.names||target.op&&target.name;
        const need=assigned||used&&s===body[body.length-1];
        result=infer(s.e,scope);
        if(s.k==='if'){
          for(let branch=s;branch;branch=branch.els){
            infer(branch.c,scope);
            const value=block(branch.body,Object.create(scope),need);
            if(need)result=merge(result,value,s.ln);
          }
        }else if(s.k==='switch'){
          infer(s.selector,scope);
          for(const arm of s.arms){
            infer(arm.cond,scope);
            const value=arm.e?infer(arm.e,scope):block(arm.body,Object.create(scope),need);
            if(need)result=merge(result,value,s.ln);
          }
        }else if(s.body){
          const child=Object.create(scope);
          if(s.k==='forin'){
            const source=infer(s.source,scope);
            if(typeof source==='string'&&source.startsWith('map<')){
              const pair=source.slice(4,-1).split(',');
              s.vars.forEach((name,i)=>{if(name!=='_')child[name]=knownType(pair[i]);});
            }
          }
          block(s.body,child,false);
        }
        if(!assigned)continue;
        if(target.names){
          if(Array.isArray(result)&&target.names.length!==result.length)
            throw fail('Tuple arity mismatch in declaration',s.ln);
          target.names.forEach((name,i)=>{
            if(name!=='_')scope[name]=Array.isArray(result)?result[i]:undefined;
          });
          continue;
        }
        if(target.op==='='){
          const type=target.bindingType;
          scope[target.name]=merge(knownType(type),result,s.ln);
        }else merge(scope[target.name],result,s.ln);
      }
      return result;
    }
    block(program,Object.create(null),false);
  }
  function checkEnumPair(l,r,ln){
    if(l?.enumType&&r?.enumType&&l.enumType!==r.enumType)
      throw fail('Cannot compare members of different enum types',ln);
    return l===r;
  }
  function pineBinary(op,l,r,v6Comparison,intDivide,ln) {
    if(typeof l==='number'&&typeof r==='number'&&isFinite(l)&&isFinite(r))switch(op){ // two numbers, the usual case
      case '+':return l+r;case '-':return l-r;case '*':return l*r;
      case '<':case '>':case '<=':case '>=':case '==':case '!=':if(l===r)return op==='<='||op==='>='||op==='==';if(Math.abs(l-r)>=2e-9)return op==='!='||(op==='<'||op==='<='?l<r:op!=='=='&&l>r);
    }
    if(PINE_COMPARISONS.has(op))checkEnumPair(l,r,ln);
    if(v6Comparison&&(l==null||r==null))return false;
    // Pine v5/v6 round floating operands to nine decimal places for
    // comparison only. Farther apart values cannot round to the same bucket.
    if(PINE_COMPARISONS.has(op)&&isNum(l)&&isNum(r)&&l!==r&&Math.abs(l-r)<2e-9){
      l=Number(l.toFixed(9));r=Number(r.toFixed(9));
    }
    if(op==='==')return l===r;if(op==='!=')return l!==r;
    if(op==='+'&&(typeof l==='string'||typeof r==='string'))return (l==null?'':String(l))+(r==null?'':String(r)); // an empty (na) text adds nothing
    if(typeof l==='boolean')l=l?1:0;if(typeof r==='boolean')r=r?1:0;
    if(!isNum(l)||!isNum(r))return ['<','>','<=','>='].includes(op)?false:null;
    switch(op){case '+':return l+r;case '-':return l-r;case '*':return l*r;case '/':return r===0?null:intDivide&&Number.isSafeInteger(l)&&Number.isSafeInteger(r)?Math.trunc(l/r)||0:l/r;case '%':return pineModulo(l,r);case '<':return l<r;case '>':return l>r;case '<=':return l<=r;case '>=':return l>=r;}
    return null;
  }
  // Only compile time primitive expressions. No calls, bar series, inputs,
  // references, or conditional side effects can enter an imported module's globals.
  function libraryConstantValue(expr,constants,depth=0){
    function bad(){throw fail('Library globals must be immutable scalar constants from literals or earlier constants',expr.ln);}
    if(depth>64)bad();
    const value=x=>libraryConstantValue(x,constants,depth+1);
    let result;
    switch(expr.k){
      case 'lit':result=expr.v;break;
      case 'name':if(constants.has(expr.v))result=constants.get(expr.v);
        else if(expr.v==='math.pi')result=Math.PI;else if(expr.v==='math.e')result=Math.E;
        else if(expr.v.startsWith('color.')&&Object.prototype.hasOwnProperty.call(COLORS,expr.v.slice(6)))result=COLORS[expr.v.slice(6)];else bad();break;
      case 'bin':result=pineBinary(expr.o,value(expr.a),value(expr.b),expr.pineV6Comparison,expr.intDivide);break;
      case 'neg':{const a=value(expr.a);result=isNum(a)?-a:null;break;}
      case 'not':result=!value(expr.a);break;
      case 'and':case 'or':{const a=!!value(expr.a),b=!!value(expr.b);result=expr.k==='and'?a&&b:a||b;break;}
      case 'tern':{const cond=value(expr.c),a=value(expr.a),b=value(expr.b);result=cond?a:b;break;}
      default:bad();
    }
    if((typeof result==='number'&&!isNum(result))||(typeof result==='string'&&result.length>16384))bad();
    return result;
  }
  // Version-pinned source linking: never fetch or execute remote JavaScript, never invent missing library functions.
  const BUILTIN_RECEIVER=/^(?:array|map|matrix|int|float|bool|string|color|line|label|box|table|linefill|polyline|chart\.point|tile\.(?:table|chart))\b/;
  const PINE_SPACES=new Set(['ta','math','strategy','array','map','matrix','request','str','color','input','line','label','box','table','chart','ticker','timeframe','tile']);
  function linkLibraries(code, librarySources, openRun, ownLibrary, notInOwn){
    const prefix='__pine_lib_',modules=new Map(),loading=new Set(),linked=[];let total=0,serial=0,constantCount=0;
    function parseModule(source,id){
      source=pineText(source);
      if(new RegExp('\\b'+prefix).test(source))throw fail('Reserved library linker identifier');
      const aliases=new Map(),ownAliases=new Map();
      const selfAliases=new Set();
      const importLine=/^import\s+([A-Za-z_][\w-]*\/[A-Za-z_]\w*\/\d+)(?:\s+as\s+([A-Za-z_]\w*))?\s*(?:\/\/[^\n]*)?$/gm,bring=(_,dep,alias)=>{
        alias=alias||dep.split('/')[1];
        if(aliases.has(alias))throw fail('Duplicate or reserved library alias '+alias);
        if(openRun&&loading.has(dep)){selfAliases.add(alias);return '';} // a library's own example imports the library itself
        const part=load(dep);aliases.set(alias,part);if(ownLibrary?.includes(dep.replace(/\/\d+$/,'')))ownAliases.set(alias,dep);return '';
      };
      if(openRun)source=source.replace(/^import\s[^\n]*,[ \t]*import\s[^\n]*$/gm,line=>line.split(/,[ \t]*(?=import\s)/).map(x=>x.replace(importLine,bring)).join(''));
      source=source.replace(importLine,bring);
      const exports=new Set(),exportConstants=new Set();
      if(!id&&/^\s*library\s*\(/m.test(source))source=source.replace(/^export[ \t]+/gm,''); // a library opened as a script of its own
      if(id){
        source=source.replace(/^export[ \t]+const[ \t]+(int|float|bool|string|color)[ \t]+([A-Za-z_]\w*)(?=[ \t]*=)/gm,(_,kind,name)=>{
          if(!/^\s*\/\/@version\s*=\s*6\b/m.test(source))throw fail('Exported constants require a Pine v6 library');
          if(exportConstants.has(name))throw fail('Duplicate library constant export '+name);
          exportConstants.add(name);return 'const '+kind+' '+name;
        });
        source=source.replace(/^export\s+(type|enum)\s+([A-Za-z_]\w*)\s*$/gm,(_,kind,name)=>{exports.add(name);return kind+' '+name;});
        source=source.replace(/^export\s+([A-Za-z_]\w*)\s*(?=\()/gm,(_,name)=>{exports.add(name);return name;});
      }
      const declared=/^\s*\/\/@version\s*=\s*(\d+)/m.exec(source),version=declared?Number(declared[1]):null;
      const ast=pineParse(source,!!id,version??5),definitions=ast.filter(x=>['fn','type','enum'].includes(x.k)),local=new Map(),constants=new Map(),namedMethods=new Map(),typeNames=new Set(),ownedObjects=new Set(),publicTypes=new Set();
      const moduleMethods=definitions.filter(d=>d.methodType),publicMethods=moduleMethods.filter(d=>d.exportedMethod);
      let namespace=null,kept=[];
      if(version>=6)markV6ConditionsAndComparisons(ast);
      if(/\binput(?:\.|\s*\()/.test(source))checkInputActivity(ast,version);
      if(id){
        const topCall=(stmt)=>stmt.k==='expr'&&stmt.e.k==='call'?stmt.e.f.v:null;
        if(ast.filter(s=>topCall(s)==='library').length!==1)throw fail('Library '+id+' needs exactly one library() declaration');
        const examples=new Set(['library','plot','plotchar','plotshape','plotarrow','plotbar','plotcandle','hline','fill','bgcolor','barcolor']);
        const compileConstants=new Map();
        for(const [alias,items] of aliases)for(const [name,item] of items){
          if(item.constant)compileConstants.set(alias+'.'+name,item.value);
        }
        for(const decl of ast){
          if(['fn','type','enum'].includes(decl.k)||examples.has(topCall(decl)))continue;
          // A published library ends with demo code (inputs, tables, if blocks). It never runs in the importing script, so it is passed over.
          if(openRun&&decl.k!=='decl')continue;
          if(openRun){const plain=/^(?:const(?: (?:int|float|bool|string|color))?|int|float|bool|string|color)?$/.test(decl.declarationType||'')&&!constants.has(decl.name);if(!plain)continue;try{libraryConstantValue(decl.e,compileConstants);}catch(_){continue;}}
          if(decl.k!=='decl'||!/^(?:const(?: (?:int|float|bool|string|color))?|int|float|bool|string|color)?$/.test(decl.declarationType))throw fail('Library '+id+' supports only immutable scalar globals',decl.ln);
          if(constants.has(decl.name))throw fail('Duplicate library definition '+decl.name,decl.ln);
          if(++constantCount>512)throw fail('At most 512 immutable library constants per script',decl.ln);
          const v=libraryConstantValue(decl.e,compileConstants),kind=decl.declarationType.split(' ').at(-1);
          if(v!==null&&((kind==='int'&&!Number.isSafeInteger(v))||(kind==='float'&&!isNum(v))||(kind==='bool'&&typeof v!=='boolean')||(['string','color'].includes(kind)&&typeof v!=='string')))throw fail('Library constant '+decl.name+' does not match its declared type',decl.ln);
          constants.set(decl.name,v);compileConstants.set(decl.name,v);
        }
        for(const name of exportConstants)if(!constants.has(name)||exports.has(name)||publicMethods.some(m=>m.name===name)){
          throw fail('Invalid or duplicate library constant export '+name);
        }
        namespace=prefix+(++serial)+'_';
        for(const def of definitions){if(def.methodType)continue;if(constants.has(def.name)||local.has(def.name)&&(def.k!=='fn'||typeNames.has(def.name))&&!openRun)throw fail('Duplicate library definition '+def.name);local.set(def.name,namespace+def.name);if(def.k==='type'||def.k==='enum'){typeNames.add(def.name);if(def.k==='type')ownedObjects.add(def.name);if(exports.has(def.name))publicTypes.add(def.name);}}
        if((!exports.size&&!publicMethods.length&&!exportConstants.size)||[...exports].some(n=>!local.has(n)))throw fail('Library '+id+' has no supported exported definitions');
        if(openRun)keepGlobals();
        const methodVisibility=new Map();
        for(const m of moduleMethods){
          if(openRun&&local.has(m.name))m.plainName=namespace+m.name; // a function and a method of one name are overloads of each other
          if(BUILTIN_RECEIVER.test(m.methodType)){if(m.exportedMethod&&!local.has(m.name)&&!constants.has(m.name)){m.libraryCallable=namespace+m.name;namedMethods.set(m.name,{name:m.libraryCallable,isType:false});}continue;}
          if(openRun&&m.methodType.includes('.')){m.libraryCallable=namespace+m.name;if(!local.has(m.name)&&!constants.has(m.name))namedMethods.set(m.name,{name:m.libraryCallable,isType:false});continue;} // a method for another library's type
          if(openRun&&ownedObjects.has(m.methodType)&&m.exportedMethod&&!publicTypes.has(m.methodType))publicTypes.add(m.methodType);
          if(m.exportedMethod?!publicTypes.has(m.methodType):!ownedObjects.has(m.methodType))throw fail('Private library methods currently require a library-owned object receiver; exported methods need an exported receiver: '+m.name,m.ln);
          const key=m.methodType+'.'+m.name;
          if(methodVisibility.has(key)&&methodVisibility.get(key)!==m.exportedMethod)
            throw fail('Mixed private and exported library overloads are not yet supported for '+key,m.ln);
          methodVisibility.set(key,m.exportedMethod);
          if(m.exportedMethod){
            if(typeNames.has(m.name)&&!openRun||constants.has(m.name))throw fail('Duplicate library definition '+m.name,m.ln); // a function of the same name is an overload
            m.libraryCallable=namespace+m.name;if(!typeNames.has(m.name))namedMethods.set(m.name,{name:m.libraryCallable,isType:false});
          }else m.libraryMethodScope=namespace;
        }
      }
      // What a library's functions read from its own top level (var lists, inputs, worked-out prices) runs with the importing script, under
      // names of its own. Whatever they do not read is the library's demo and stays out.
      function keepGlobals(){
        const names=s=>s.k==='tup'?s.names:s.k==='decl'?[s.name]:s.target&&s.target.op==='='?(s.target.names||[s.target.name]):[],owner=new Map(),needed=new Set(),keep=new Set();
        for(const s of ast)for(const n of names(s))if(!owner.has(n)&&!constants.has(n)&&!local.has(n)&&!aliases.has(n))owner.set(n,s);
        if(!owner.size)return;
        const inner=fn=>{const out=new Set(fn.params);(function walk(x){if(!x||typeof x!=='object')return;if(Array.isArray(x)){x.forEach(walk);return;}names(x).forEach(n=>out.add(n));if(x.k==='for')out.add(x.v);if(x.k==='forin')x.vars.forEach(n=>out.add(n));for(const key in x)if(x[key]&&typeof x[key]==='object')walk(x[key]);})(fn.body);return out;};
        // every place a name stands: visit(name, put) with put(newName) to write it back
        const each=(x,hidden,visit)=>{
          if(!x||typeof x!=='object')return;if(Array.isArray(x)){x.forEach(y=>each(y,hidden,visit));return;}
          if(x.k==='fn')hidden=new Set([...hidden,...inner(x)]);
          const one=(name,put)=>{if(typeof name!=='string')return;const root=name.split('.')[0];if(owner.has(root)&&!hidden.has(root)&&!(name!==root&&PINE_SPACES.has(root)))visit(root,n=>put(n+name.slice(root.length)));};
          if(x.k==='name')one(x.v,n=>{x.v=n;});
          if(x.k==='decl'||x.k==='set')one(x.name,n=>{x.name=n;});
          if(x.k==='tup')x.names.forEach((n,i)=>one(n,z=>{x.names[i]=z;}));
          if(x.target){one(x.target.name,n=>{x.target.name=n;});(x.target.names||[]).forEach((n,i)=>one(n,z=>{x.target.names[i]=z;}));}
          for(const key in x)if(key!=='target'&&x[key]&&typeof x[key]==='object')each(x[key],hidden,visit);
        };
        const none=new Set(),read=x=>each(x,none,n=>needed.add(n));definitions.forEach(read);
        const changes=s=>{let hit=false;(function walk(x){if(hit||!x||typeof x!=='object')return;if(Array.isArray(x)){x.forEach(walk);return;}
          if(x.k==='set'&&needed.has(x.name.split('.')[0]))hit=true;
          if(x.k==='call'&&x.f&&x.f.k==='name'){const [root,op]=x.f.v.split('.');if(needed.has(root)&&!PINE_SPACES.has(root)||/^(?:array|map|matrix)$/.test(root)&&/^(?:set|push|unshift|insert|put|fill|concat|clear)$/.test(op||'')&&x.args[0]?.k==='name'&&needed.has(x.args[0].v))hit=true;}
          for(const key in x)if(x[key]&&typeof x[key]==='object')walk(x[key]);})(s);return hit;};
        for(let more=true;more;){more=false;for(const s of ast){if(keep.has(s)||['fn','type','enum'].includes(s.k))continue;if(names(s).some(n=>needed.has(n)&&owner.get(n)===s)||!names(s).length&&needed.size&&changes(s)){keep.add(s);read(s);more=true;}}}
        if(!keep.size)return;
        kept=ast.filter(s=>keep.has(s));
        const rename=x=>each(x,none,(n,put)=>{if(needed.has(n))put(namespace+'g_'+n);});definitions.forEach(rename);kept.forEach(rename);
      }
      function resolveName(name,node){
        const parts=name.split('.'),root=parts[0];
        if(parts.length>1&&selfAliases.has(root))return resolveName(parts.slice(1).join('.'),node);
        if(local.has(root)&&!(openRun&&parts.length>1&&!typeNames.has(root)))return [local.get(root),...parts.slice(1)].join('.');
        if(aliases.has(root)&&parts.length>1){ // the alias alone is a variable of the same name
          const exp=aliases.get(root).get(parts[1]);
          if(!exp&&PINE_SPACES.has(root))return name; // an alias may share a built-in namespace: the library adds to it
          // The site's own version of a library may lack a function. The script stops only if it gets there.
          if(!exp&&ownAliases.has(root)){notInOwn[name]=ownAliases.get(root);return name;}
          if(!exp)throw fail('Library export not found: '+name,node&&node.ln);
          if(parts.length>2&&!exp.isType)throw fail('Not a library type: '+name,node&&node.ln);
          return [exp.name,...parts.slice(2)].join('.');
        }
        return name;
      }
      function resolveType(type,node){if(!type)return type;return type.replace(/[A-Za-z_]\w*(?:\.[A-Za-z_]\w*)?/g,name=>resolveName(name,node));}
      function importedConstant(name){
        const parts=name.split('.');
        if(parts.length!==2)return null;
        const item=aliases.get(parts[0])?.get(parts[1]);
        return item?.constant?item:null;
      }
      function parameterHistoryNames(fn){
        // Recognize direct history reads of scalar and untyped parameters: their
        // past is kept at each call, so source[i] inside an if finds it. Collection
        // and object parameters are unchanged; runtime lexical lookup handles shadowing.
        const eligible=new Set(fn.parameters.filter(p=>!p.type||['int','float','string','color','bool'].includes(p.type)).map(p=>p.name));
        const needed=new Set(),pending=[fn.e,fn.body];
        while(eligible.size&&pending.length){
          const node=pending.pop();
          if(!node||typeof node!=='object')continue;
          if(node.k==='idx'&&node.a.k==='name'&&eligible.delete(node.a.v))needed.add(node.a.v);
          for(const value of Object.values(node))if(value&&typeof value==='object')pending.push(value);
        }
        return [...needed];
      }
      function resolve(node){
        if(!node||typeof node!=='object')return;
        if(node.arrayElement)node.arrayElement=resolveType(node.arrayElement,node);
        if(node.mapTypes)node.mapTypes=node.mapTypes.map(type=>resolveType(type,node));
        if(node.k==='name'&&node.v==='_')throw fail('Cannot read the discard identifier "_"',node.ln);
        // Linked functions keep the syntax and runtime rules of the module
        // they came from, not whichever version called them.
        if(['for','call','decl','fn','type','if','switch','while','forin'].includes(node.k))node.pineVersion=version??5;
        if(node.k==='call'&&namespace){node.libraryMethodScope=namespace;if(node.f&&node.f.k==='name')node.f.called=true;}
        if(version!==null){
          if(version===5&&node.k==='call'&&node.f.v==='strategy.close'&&
             /^strategy\.(long|short)$/.test(node.args[1]?.v))
            throw fail('strategy.close when requires a bool condition, not a direction constant',node.ln);
          if(node.k==='call'&&(node.f.v==='strategy.cancel'||node.f.v==='strategy.cancel_all')){
            const single=node.f.v==='strategy.cancel',count=single?1:0;
            for(const key of Object.keys(node.named)){
              if(key!=='when'&&!(single&&key==='id'))
                throw fail('Unknown argument '+key+' in '+node.f.v,node.ln);
            }
            if(single&&!node.args.length&&!node.named.id)throw fail('strategy.cancel requires an id',node.ln);
            if(node.args.length>count+1)throw fail('Too many arguments in '+node.f.v,node.ln);
            if(node.args.length===count+1){
              if(node.named.when===undefined)node.named.when=node.args[count];
              node.args.length=count;
            }
          }
          if(version<6&&node.k==='name'&&node.v==='strategy.closedtrades.first_index')
            throw fail('strategy.closedtrades.first_index requires Pine v6',node.ln);
          if(version>=6&&node.k==='call'&&node.f.v==='strategy.closedtrades.first_index')
            throw fail('strategy.closedtrades.first_index is a variable. Remove the parentheses',node.ln);
          if(version>=5&&node.k==='call'&&node.f.v==='strategy.exit'){
            // A series may be na on a particular bar. Validate the supplied
            // parameters here, independently of whether this branch runs.
            const supplied=(name,index)=>node.named[name]!==undefined||node.args.length>index;
            const fixed=['profit','limit','loss','stop'].some((name,i)=>supplied(name,4+i));
            const trailing=supplied('trail_offset',10)&&(supplied('trail_price',8)||supplied('trail_points',9));
            if(!fixed&&!trailing)
              throw fail('strategy.exit requires profit, limit, loss, stop, or trail_offset paired with trail_price or trail_points',node.ln);
          }
          if((node.k==='and'||node.k==='or')&&version<=5)node.eagerBoolean=true;
          if(node.k==='name'&&node.v==='timeframe.period')node.pineVersion=version;
          if(version>=6&&node.k==='idx'){
            if(node.a.k==='lit')throw fail('Pine v6 cannot use a history index on a literal. Assign it to a variable first.',node.ln);
            if(node.a.k==='field')throw fail('Pine v6 cannot index an object field directly. Use (object[1]).field or assign the field to a variable first.',node.ln);
            if(node.a.k==='name'&&node.a.v.includes('.'))node.requireObjectHistoryFirst=true;
          }
          if(version>=6 && node.k==='call'){
            if(node.f.v==='strategy.close_all'){
              const slots=POSITIONAL_NAMES[node.f.v];
              if(node.args.length>slots.length)throw fail('Too many arguments in strategy.close_all',node.ln);
              for(const key of Object.keys(node.named))if(key!=='when'&&!slots.includes(key))
                throw fail('Unknown argument '+key+' in strategy.close_all',node.ln);
            }
            if(node.named.transp && /^(bgcolor|fill|plot|plotarrow|plotchar|plotshape)$/.test(node.f.v))
              throw fail('Pine v6 removed transp from '+node.f.v+'(). Use color.new() to set transparency.',node.ln);
            if(node.f.v==='plot'||node.f.v==='hline'){
              const width=node.named.linewidth || node.args[node.f.v==='plot'?3:4];
              if(width){
                node.checkLinewidth=true;
                const value=width.k==='lit'?width.v:width.k==='neg'&&width.a.k==='lit'?-width.a.v:null;
                if(isNum(value)&&value<1)throw fail('Pine v6 requires linewidth of at least 1.',node.ln);
              }
            }
          }
          if(version>=6&&node.k==='call'&&node.named.when!==undefined&&
             /^strategy\.(?:entry|order|exit|close|close_all|cancel|cancel_all)$/.test(node.f.v)){
            throw fail('The when argument is not available in Pine v6. Wrap the strategy call in an if block.',node.ln);
          }
        }
        if(node.k==='name'&&typeof node.v==='string'){
          if(constants.has(node.v))node.libraryConstant={value:constants.get(node.v)};
          else {
            const constant=importedConstant(node.v);
            if(constant)node.libraryConstant={value:constant.value};
            // a library may export high(): inside it the plain word high is still the price
            else if(node.called||typeNames.has(node.v)||node.v.includes('.')||!local.has(node.v))node.v=resolveName(node.v,node);
          }
        }
        if(typeof node.name==='string'&&node.op&&node.op!=='='){
          if(importedConstant(node.name))throw fail('Cannot reassign immutable library constant '+node.name,node.ln);
          if(constants.has(node.name.split('.')[0]))node.libraryConstWrite=true;
        }
        if(node.k==='fn'){node.historyParameterNames=parameterHistoryNames(node);if(node.parameters)for(const p of node.parameters)p.type=resolveType(p.type,node);if(node.methodType)node.methodType=resolveType(node.methodType,node);}
        if(node.k==='type')for(const field of node.fields)field.type=resolveType(field.type,node);
        if(node.declarationType&&node.op==='='){
          const type=node.declarationType.replace(/\b(var|varip|series|simple|const)\b/g,'').replace(/\s+/g,'');
          if(typeNames.has(type)||type.startsWith('array<')||type.startsWith('map<')||aliases.has(type.split('.')[0]))node.bindingType=resolveType(type,node);
          else node.bindingType=type;
        }
        for(const key of Object.keys(node))resolve(node[key]);
      }
      resolve(ast);
      if(!id)return ast;
      for(const def of definitions){if(!def.methodType)def.name=local.get(def.name);linked.push(def);}
      linked.push(...kept);
      return new Map([...namedMethods,...[...exports].map(name=>[name,{name:local.get(name),isType:typeNames.has(name)}]),...[...exportConstants].map(name=>[name,{name,constant:true,value:constants.get(name)}])]);
    }
    function load(id){
      if(modules.has(id))return modules.get(id);
      if(loading.has(id))throw fail('Circular library dependency: '+id);
      const most=openRun?60:16;if(modules.size+loading.size>=most)throw fail('At most '+most+' library dependencies per run');
      const source=librarySources&&Object.prototype.hasOwnProperty.call(librarySources,id)?librarySources[id]:null;
      if(typeof source!=='string'||!source.trim())throw fail('Library import '+id+(openRun?' needs that library’s source. Open its page on TradingView, copy the text under Source code and add it once: on X Charts save it as a Pine script of its own (Save), in Astraea paste it under Pine library dependencies.':' requires its exact version source. Add it to Pine library dependencies.'));
      total+=source.length;if(total>(openRun?3000000:500000))throw fail('Library dependencies exceed '+(openRun?'3,000,000':'500,000')+' characters');
      loading.add(id);const exp=parseModule(source,id);loading.delete(id);modules.set(id,exp);return exp;
    }
    const main=parseModule(code,null),program=linked.concat(main);
    // Each parser invocation numbers nodes independently. Renumber linked ASTs to isolate indicator history and call sites.
    let next=0;function renumber(node){if(!node||typeof node!=='object')return;if(typeof node.id==='number')node.id=++next;for(const key of Object.keys(node))renumber(node[key]);}
    checkEnumBindings(program);
    renumber(program);return program;
  }
  function copyTree(x,done){
    if(x===null||typeof x!=='object')return x;
    var had=done.get(x);if(had!==undefined)return had;
    var out,k;
    if(Array.isArray(x)){out=new Array(x.length);done.set(x,out);for(k=0;k<x.length;k++)out[k]=copyTree(x[k],done);return out;}
    if(x instanceof Map){out=new Map();done.set(x,out);x.forEach((v,q)=>out.set(q,copyTree(v,done)));return out;}
    if(x instanceof Set){out=new Set(x);done.set(x,out);return out;}
    out=Object.getPrototypeOf(x)===null?Object.create(null):{};done.set(x,out);for(k of Object.keys(x))out[k]=copyTree(x[k],done);
    return out;
  }
  function pineRun(code, B, opts) {
    opts=opts||{};BUDGET=opts.budget>0?opts.budget:DEFAULT_BUDGET;var notInOwn=Object.create(null),prog = opts.treeOf?opts.treeOf(notInOwn):linkLibraries(code,opts.librarySources,opts.openScripts===true,opts.ownLibrary,notInOwn), n = B.length, steps = 0, bar = 0;
    if(opts.strictChartSyntax){
      const unsupported=new Set(['bgcolor','barcolor','fill','plotchar','plotarrow','plotcandle','plotbar','log.info']),pending=[prog];
      while(pending.length){
        const node=pending.pop();
        if(!node||typeof node!=='object')continue;
        if(node.k==='call'&&(unsupported.has(node.f?.v)||/^(?:table|tile)\./.test(node.f?.v||'')))
          throw fail(node.f.v+' is not supported',node.ln);
        for(const child of Object.values(node))if(child&&typeof child==='object')pending.push(child);
      }
    }
    var versionMatch=/^\s*\/\/@version\s*=\s*(\d+)/m.exec(code),loopBreak={},loopContinue={};
    var baseSec=opts.baseSec||B.slice(1).reduce(function(m,b,i){var delta=b.time-B[i].time;return delta>0?Math.min(m,delta):m;},Infinity);
    // Astraea supplies fixed candle durations, not tick or calendar-month data.
    // The chart interval menu represents 604800 seconds as a weekly bar.
    // Requests can share a duration without sharing Pine units (1440 and 1D).
    // Preserve the main script period separately from the expression context.
    var chartUnit=opts.capture?.unit??(baseSec===604800?'W':baseSec>=86400&&baseSec%86400===0?'D':baseSec%60===0?'':'S');
    var chartMultiplier=baseSec/({M:2592000,W:604800,D:86400,S:1,'':60}[chartUnit]);
    var mainPeriod=opts.capture?.mainPeriod??(String(chartMultiplier)+chartUnit);
    var chartFrameFlags={
      isticks:false,isseconds:chartUnit==='S',isminutes:chartUnit==='',
      isintraday:chartUnit===''||chartUnit==='S',isdaily:chartUnit==='D',
      isweekly:chartUnit==='W',ismonthly:chartUnit==='M',isdwm:chartUnit==='D'||chartUnit==='W'||chartUnit==='M'
    };
    // Calendar bars still use calendar boundaries. Only duration conversion
    // uses the Pine reference average for a month.
    const monthSeconds=2628003,secondIntervals=[1,5,10,15,30,45];
    function timeframeFromSeconds(sec){
      if(!isNum(sec))return null;
      if(sec<=45)return secondIntervals.find(n=>n>=sec)+'S';
      if(sec<86400)return String(Math.ceil(sec/60));
      if(sec>365*86400)return '12M';
      if(sec%604800===0)return (sec/604800)+'W';
      var days=Math.ceil(sec/86400),months=Math.ceil(sec/monthSeconds);
      return months*monthSeconds<=days*86400?months+'M':days+'D';
    }
    function timeframeParts(tf,ln){
      var match=typeof tf==='string'&&/^(?:([1-9][0-9]{0,3})([SDWM]?)|([SDWM]))$/.exec(tf);
      if(!match)throw fail('Unsupported timeframe: '+String(tf),ln);
      var mult=+(match[1]||1),unit=match[2]||match[3]||'';
      if(unit==='S'){
        if(!secondIntervals.includes(mult))throw fail('Unsupported timeframe: '+tf+'. Use 1, 5, 10, 15, 30 or 45 seconds',ln);
      }else{
        var limit={'':1440,D:365,W:52,M:12}[unit];
        if(mult>limit)throw fail('Unsupported timeframe: '+tf+'. Use 1 to '+limit+' '+({'':'minutes',D:'days',W:'weeks',M:'months'}[unit]),ln);
      }
      return {mult,unit};
    }
    function timeframeSeconds(tf,ln){
      if(tf==='')return chartUnit==='M'?chartMultiplier*monthSeconds:baseSec;
      var {mult,unit}=timeframeParts(tf,ln);
      return mult*({S:1,'':60,D:86400,W:604800,M:monthSeconds}[unit]);
    }
    // Deterministic indicator replay. Do not infer realtime updates from final OHLC.
    var updatesByBar=opts.realtimeBars, tick=null, tickIndex=-1, realtimeStart=n;
    var replayStrategy=opts.realtimeStrategy===true&&prog.some(s=>s.k==='expr'&&s.e?.k==='call'&&s.e.f?.v==='strategy');
    if(opts.realtimeStrategy===true&&!replayStrategy)throw fail('Explicit strategy replay needs a strategy() declaration');
    if(opts.realtimeTicks!==undefined){
      if(updatesByBar!==undefined)throw fail('Provide realtimeTicks or realtimeBars, not both');
      updatesByBar=[opts.realtimeTicks];
    }
    if(replayStrategy&&updatesByBar===undefined)throw fail('Explicit strategy replay requires supplied ordered price updates');
    if(updatesByBar!==undefined){
      if(!Array.isArray(updatesByBar)||!updatesByBar.length||updatesByBar.length>Math.min(n-1,128))throw fail('Realtime indicator replay needs a nonempty suffix of at most 128 chart bars after history');
      realtimeStart=n-updatesByBar.length;
      if(opts.externalSeries||opts.librarySources||opts.magnifierBars||(!replayStrategy&&opts.strategy))throw fail('Realtime indicator replay does not support external data, libraries, or broker settings');
      if(replayStrategy&&(!opts.scriptFirst||opts.executionModel!=='tradingview-ohlc'))throw fail('Explicit strategy replay requires Script first and TradingView-style historical order fills');
      if(B.some((row,i)=>!Number.isSafeInteger(row.time)||(i&&row.time<=B[i-1].time)||row.high<Math.max(row.open,row.close)||row.low>Math.min(row.open,row.close)||(row.volume!==undefined&&(!isNum(row.volume)||row.volume<0))))
        throw fail('Realtime indicator replay requires ordered, valid chart candles');
      var updateCount=0;
      for(var j=0;j<updatesByBar.length;j++){
        var b=B[realtimeStart+j],rows=updatesByBar[j],prev=null;
        if(!Array.isArray(rows)||!rows.length||(updateCount+=rows.length)>512)throw fail('Realtime indicator replay needs 1–512 explicit candle updates');
        for(var i=0;i<rows.length;i++){
          var q=rows[i],last=i===rows.length-1;
          if(!q||!['open','high','low','close'].every(k=>isNum(q[k]))||q.open!==b.open||q.high<Math.max(q.open,q.close)||q.low>Math.min(q.open,q.close)||
             (q.volume!==undefined&&(!isNum(q.volume)||q.volume<0))||(prev&&(q.high<prev.high||q.low>prev.low||(q.volume||0)<(prev.volume||0)))||
             typeof q.confirmed!=='boolean'||(q.confirmed&&!last)||(last&&j<updatesByBar.length-1&&!q.confirmed))throw fail('Malformed realtime candle update sequence');
          if(replayStrategy&&(q.high!==Math.max(prev?.high??b.open,q.close)||q.low!==Math.min(prev?.low??b.open,q.close)||(!prev&&q.close!==b.open)))
            throw fail('Explicit strategy replay needs the first observation at the open and every new high/low observed in order');
          prev=q;
        }
        if(['high','low','close'].some(k=>prev[k]!==b[k])||(prev.volume||0)!==(b.volume||0))throw fail('Final realtime update must match its chart candle');
      }
      // These effects and reference types need separate rollback and delivery semantics.
      function validateRealtime(node){
        if(!node||typeof node!=='object')return;
        if(node.k==='name'&&((!replayStrategy&&/^strategy(?:\.|$)/.test(node.v))||/^(line\.|label\.|box\.|table\.|tile\.|request\.|alertcondition$|log\.)/.test(node.v)))
          throw fail('Realtime indicator replay does not yet support strategies, alertcondition, drawings, requests, or logging',node.ln);
        if(replayStrategy&&node.k==='call'){
          var f=node.f?.v;
          if(f==='strategy.exit'||(['strategy.entry','strategy.order'].includes(f)&&(node.args.length>3||node.named.limit||node.named.stop)))
            throw fail('Explicit strategy replay currently supports market entries and market closes only; bracket, stop, limit and trailing orders are unsupported',node.ln);
          if((f==='strategy.close'&&(node.args.length>5||node.named.immediately))||(f==='strategy.close_all'&&(node.args.length>2||node.named.immediately)))
            throw fail('Immediate closes are unsupported in explicit strategy replay',node.ln);
        }
        for(var key of Object.keys(node))validateRealtime(node[key]);
      }
      validateRealtime(prog);
    }
    function barState(name,index){
      var rt=index>=realtimeStart, current=rt&&index===bar&&tick!==null;
      var rows=rt?updatesByBar[index-realtimeStart]:null;
      switch(name){
        case 'barstate.isfirst':return index===0;
        case 'barstate.islast':return rt||index===n-1;
        case 'barstate.islastconfirmedhistory':return index===realtimeStart-1;
        case 'barstate.isnew':return !rt||(current?tickIndex===0:rows.length===1);
        case 'barstate.ishistory':return !rt;
        case 'barstate.isrealtime':return rt;
        case 'barstate.isconfirmed':return !rt||(current?tick.confirmed:rows[rows.length-1].confirmed);
      }
    }
    var timeFormats = new Map(), calendarCache = new Map(), timestampCache = new Map();
    var calendarFields = new Set(['year','month','weekofyear','dayofmonth','dayofweek','hour','minute','second']);
    var weekdays = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
    function timezone(zone, ln) {
      if (opts.openScripts && zone === '') zone = opts.timezone || 'Etc/UTC';
      if (typeof zone !== 'string' || !zone || zone.length > 128) throw fail('Invalid Pine timezone', ln);
      if (timeFormats.has(zone)) return timeFormats.get(zone);
      var offset = /^(?:(?:UTC|GMT))?([+-])([0-9]{1,2})(?::?([0-9]{2}))?$/.exec(zone), format;
      if (offset) {
        var hr = +offset[2], min = +(offset[3] || 0);
        if (hr > 23 || min > 59) throw fail('Invalid Pine UTC offset: '+zone, ln);
        format = {offset:(offset[1]==='-'?-1:1)*(hr*60+min)*60000};
      } else if (zone==='UTC'||zone==='GMT'||zone==='Etc/UTC'||zone==='UTC0'||zone==='GMT0') format={offset:0};
      else {
        if (!/^[A-Za-z][A-Za-z0-9_+-]*(?:\/[A-Za-z0-9_+-]+)+$/.test(zone)&&!(opts.openScripts&&/^[A-Z][A-Za-z0-9]{1,14}$/.test(zone))) throw fail('Invalid Pine IANA timezone: '+zone, ln);
        try {
          format = {fmt:new Intl.DateTimeFormat('en-US',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23',weekday:'short'})};
        } catch (_) { throw fail('Invalid Pine IANA timezone: '+zone, ln); }
      }
      if (timeFormats.size >= 64) timeFormats.delete(timeFormats.keys().next().value);
      timeFormats.set(zone,format);
      return format;
    }
    function utcParts(t){
      var d = new Date(t);
      return {year:d.getUTCFullYear(),month:d.getUTCMonth()+1,day:d.getUTCDate(),hour:d.getUTCHours(),minute:d.getUTCMinutes(),second:d.getUTCSeconds(),weekday:weekdays[d.getUTCDay()]};
    }
    function localParts(t,z,ln){
      var f=timezone(z,ln), stamp=t+'|'+z;
      if (calendarCache.has(stamp)) return calendarCache.get(stamp);
      var p;
      if (f.fmt) {
        p={};
        f.fmt.formatToParts(new Date(t)).forEach(function(x){if(x.type!=='literal')p[x.type]=x.type==='weekday'?x.value:+x.value;});
      } else p=utcParts(t+f.offset);
      if (calendarCache.size >= 128) calendarCache.delete(calendarCache.keys().next().value);
      calendarCache.set(stamp,p);
      return p;
    }
    function calendarValue(field,t,z,ln){
      if (t===null) return null;
      if (!Number.isSafeInteger(t) || Math.abs(t)>8640000000000000) throw fail('Pine calendar fields require a Unix timestamp in milliseconds',ln);
      var p=localParts(t,z,ln);
      if (field==='dayofweek') return weekdays.indexOf(p.weekday)+1;
      if (field==='dayofmonth') return p.day;
      if (field==='weekofyear') {
        var thursday=new Date(0);
        thursday.setUTCFullYear(p.year,p.month-1,p.day+4-(weekdays.indexOf(p.weekday)||7));
        var jan1=new Date(thursday);jan1.setUTCMonth(0,1);
        return Math.floor((thursday-jan1)/604800000)+1;
      }
      return p[field];
    }
    function numericTimestamp(values,zone,ln){
      if(opts.openScripts){ // day 0 is the last day of the month before, month 13 the next January; na gives na
        if(values.some(x=>!isNum(x)))return null;
        values=values.map(Math.trunc);values[0]=Math.min(9999,values[0]);var rolled=new Date(0);rolled.setUTCFullYear(values[0],values[1]-1,values[2]);rolled.setUTCHours(values[3],values[4],values[5]);
        if(isNum(+rolled))values=[rolled.getUTCFullYear(),rolled.getUTCMonth()+1,rolled.getUTCDate(),rolled.getUTCHours(),rolled.getUTCMinutes(),rolled.getUTCSeconds()];
      }
      if (!values.every(Number.isInteger)||values[0]<(opts.openScripts?-9999:100)||values[0]>9999||values[1]<1||values[1]>12||values[2]<1||values[2]>31||values[3]<0||values[3]>23||values[4]<0||values[4]>59||values[5]<0||values[5]>59) throw fail('Invalid timestamp components',ln);
      var wall=Date.UTC(values[0],values[1]-1,values[2],values[3],values[4],values[5]);
      if(values[0]<100){var early=new Date(0);early.setUTCFullYear(values[0],values[1]-1,values[2]);early.setUTCHours(values[3],values[4],values[5]);return +early;}
      if (new Date(wall).getUTCDate()!==values[2]) throw fail('Invalid timestamp date',ln);
      var tz=timezone(zone,ln);
      if (!tz.fmt) return wall-tz.offset;
      var key=wall+'|'+zone;
      if(timestampCache.has(key))return timestampCache.get(key);
      // Recover candidate offsets on both sides of an ordinary zone transition,
      // then round-trip every candidate. Never guess the system's DST disambiguation.
      function localEpoch(at){var p=localParts(at,zone,ln);return Date.UTC(p.year,p.month-1,p.day,p.hour,p.minute,p.second);}
      var candidates=new Set([wall-86400000,wall,wall+86400000].map(at=>wall-(localEpoch(at)-at)));
      var matches=[...candidates].filter(at=>localEpoch(at)===wall);
      if (matches.length!==1&&opts.openScripts) matches=[matches.length?Math.min(...matches):Math.max(...candidates)]; // the repeated or skipped hour of a clock change
      if (matches.length!==1) throw fail('Timestamp is '+(matches.length?'ambiguous':'nonexistent')+' in '+zone+'; specify an explicit UTC offset',ln);
      if(timestampCache.size>=128)timestampCache.delete(timestampCache.keys().next().value);
      timestampCache.set(key,matches[0]);
      return matches[0];
    }
    var sessionSpecs=new Map(),sessionBoundaries=new Map(), DAY_MS=86400000;
    function rememberTime(cache,key,value,max){
      if(cache.size>=max)cache.delete(cache.keys().next().value);
      cache.set(key,value);return value;
    }
    function timeSession(value,ln,version){
      if(opts.openScripts&&typeof value==='string'){value=value.replace(/\s+/g,'');if(/^(?:session\.)?(?:regular|extended)$/.test(value)||value==='')value='0000-0000';value=value.replace(/2400/g,'0000');}
      if(typeof value!=='string'||value.length>256)throw fail('Session must be a Pine session string',ln);
      // Resolve defaults before caching. The 24x7 alias always includes weekends.
      if(value==='24x7')value='0000-0000:1234567';
      else if(value[0]===':')value='0000-0000'+value;
      else if(version<5&&!value.includes(':'))value+=':23456';
      if(sessionSpecs.has(value))return sessionSpecs.get(value);
      var spec=/^([0-9]{4}-[0-9]{4}(?:,[0-9]{4}-[0-9]{4})*)(?::([1-7]+))?$/.exec(value);
      if(!spec)throw fail('Unsupported session format: '+value,ln);
      var ranges=spec[1].split(',').map(pair=>pair.split('-').map(q=>{
        var h=+q.slice(0,2),m=+q.slice(2);
        if(h>23||m>59)throw fail('Invalid Pine session clock: '+q,ln);
        return h*60+m;
      }));
      return rememberTime(sessionSpecs,value,{ranges,days:spec[2]||'1234567'},64);
    }
    function sessionWallInstant(wall,zone,end,ln){
      var f=timezone(zone,ln);
      if(!f.fmt)return wall-f.offset;
      var key=zone+'|'+wall+'|'+Boolean(end);
      if(sessionBoundaries.has(key))return sessionBoundaries.get(key);
      function wallAt(at){var p=localParts(at,zone,ln);return Date.UTC(p.year,p.month-1,p.day,p.hour,p.minute,p.second);}
      var possible=[...new Set([wall-DAY_MS,wall,wall+DAY_MS].map(at=>wall-(wallAt(at)-at)))];
      var matches=possible.filter(at=>wallAt(at)===wall);
      if(!matches.length)throw fail('Pine session boundary does not exist in '+zone+' because of a clock change; choose another session time',ln);
      // A repeated opening wall time begins at the first occurrence; a
      // repeated closing wall time includes the second occurrence.
      return rememberTime(sessionBoundaries,key,end?Math.max(...matches):Math.min(...matches),128);
    }
    // Index only observed periods through the selected chart bar. No
    // future constituent is needed to look up a completed prior period.
    var timeHistories=new Map();
    function priorPeriod(fr,from,frames,end){
      var key=fr.months?'M'+fr.months:fr.sec;
      var h=timeHistories.get(key)||rememberTime(timeHistories,key,{slots:[],starts:[],ends:[]},16);
      steps+=Math.max(0,from+1-h.slots.length);
      if(steps>BUDGET)throw fail('The script takes too long to run');
      while(h.slots.length<=from){
        var b=B[h.slots.length],start=bucketStart(b.time,fr);
        if(h.starts[h.starts.length-1]!==start)h.starts.push(start);
        var slot=h.starts.length-1;
        h.slots.push(slot);
        var stop=periodClose(start,fr);
        if(fr.sec<86400&&Number.isSafeInteger(b.end)&&b.end>b.time&&b.end<b.time+baseSec)
          stop=Math.min(stop,b.end);
        h.ends[slot]=stop;
      }
      var target=h.slots[from]-frames;
      return target<0?null:(end?h.ends[target]:h.starts[target])*1000;
    }
    function pineTime(frame,session,zone,end,ln,back,frames,version){
      // An empty session uses the instrument's own schedule and bar ends.
      if(session==='')session=null;
      // bars_back counts chart candles: a negative number asks for the expected time of a candle still to come
      var from=bar-(back||0),here=back?B[from]?B[from].time:from<0?null:B[n-1].time+(from-n+1)*baseSec:B[bar].time;if(here===null)return null;
      if(session==null){
        var fr=opts.openScripts?timeframeOf(frame==null?'':frame,ln):{sec:timeframeSeconds(frame??'',ln)};
        if(fr.sec===baseSec&&!fr.months){
          // Both offsets count observed bars on the chart interval. A break
          // between sessions is not a sequence of missing clock intervals.
          var index=from-(frames||0);
          if(index<0)return null;
          var observed=B[index];
          var startTime=observed?observed.time:B[n-1].time+(index-n+1)*baseSec;
          return (end?(observed?.end??periodClose(startTime,fr)):startTime)*1000;
        }
        if(opts.openScripts||frames&&(!opts.timezone||['UTC','Etc/UTC','GMT'].includes(opts.timezone))){
          if(!opts.openScripts)fr=timeframeOf(frame,ln);
          if(frames>0&&fr.sec>baseSec&&from<n)return priorPeriod(fr,from,frames,end);
          var b0=bucketStart(here,fr);
          if(frames&&!dayOpens&&!fr.months&&86400%fr.sec===0)b0-=frames*fr.sec;
          else if(frames){
            steps+=Math.abs(frames);
            if(steps>BUDGET)throw fail('The script takes too long to run',ln);
            for(var k=0;k<Math.abs(frames);k++)b0=frames>0?bucketStart(b0-1,fr):bucketEnd(b0,fr);
          }
          return (end?periodClose(b0,fr):b0)*1000;
        }
      }
      var now=here*1000,z=zone==null?(opts.timezone||'UTC'):zone;
      var daily=frame==='D'||frame==='1D',sec=daily?86400:opts.openScripts?timeframeOf(frame==null?'':frame,ln).sec:timeframeSeconds(frame==null?'':frame,ln);
      if(!Number.isFinite(sec)||sec<=0)throw fail('Unsupported time() timeframe',ln);
      // Time() supports intraday and one-day approximations on raw OHLCV.
      // Higher period exchange calendars need trusted metadata beyond this feed.
      if(opts.openScripts&&session!=null&&!daily&&frame!=null&&frame!==''&&(sec>86400||!Number.isFinite(sec))){ // a week, a month: its opening time, while the candle is in the session
        return pineTime('',session,zone,end,ln,back,0,version)===null?null:pineTime(frame,null,zone,end,ln,back,frames,version);
      }
      if(!daily&&frame!=null&&frame!==''&&/[DW]$/.test(frame))throw fail('Unsupported time() timeframe: '+frame,ln);
      var span=sec*1000;
      if(session==null&&(z==='UTC'||z==='Etc/UTC'||z==='GMT'))
        return Math.floor(now/span)*span+(end?span:0);
      var p=localParts(now,z,ln),localDay=Date.UTC(p.year,p.month-1,p.day),minute=p.hour*60+p.minute;
      var day=weekdays.indexOf(p.weekday)+1;
      if(session==null){
        var start=sessionWallInstant(localDay,z,false,ln),finish=sessionWallInstant(localDay+DAY_MS,z,true,ln);
        if(daily)return end?finish:start;
        var bucket=start+Math.floor((now-start)/span)*span;
        return end?Math.min(bucket+span,finish):bucket;
      }
      var declared;try{declared=timeSession(session,ln,version);}catch(e){if(!opts.openScripts||typeof session!=='string')throw e;noteOnce('session:'+session,'"'+session.slice(0,40)+'" is not a session such as 0930-1600, so time() reads na for it.');return null;}
      // which clock these times were read on, for the settings; '' when one range was read on two clocks
      var clocks=out.zones||(out.zones={}),hours=session.split(':')[0];if(clocks[hours]!==z)clocks[hours]=hours in clocks?'':z;
      for(var [a,b] of declared.ranges){
        var overnight=a>=b&&!(a===0&&b===0),offset=0,sessionDay=day;
        if(overnight){
          if(minute>=a)sessionDay=day%7+1;
          else if(minute<b)offset=-DAY_MS;
          else continue;
        }else if(!(a===b||minute>=a&&minute<b))continue;
        if(!declared.days.includes(String(sessionDay)))continue;
        var openWall=localDay+offset+a*60000,closeWall=localDay+offset+b*60000+(a>=b?DAY_MS:0);
        var open=sessionWallInstant(openWall,z,false,ln),close=sessionWallInstant(closeWall,z,true,ln);
        if(now<open||now>=close)continue;
        if(daily)return end?close:open;
        // The chart offset selected "now" above. Apply the requested
        // interval offset on the session grid before clipping the last bar.
        var start0=open+(Math.floor((now-open)/span)-(frames||0))*span;
        if(start0<open||start0>=close)return null;
        return end?Math.min(start0+span,close):start0;
      }
      return null;
    }
    var out = { name: 'Pine script', overlay: false, plots: [], hlines: [], notes: [], inputs: opts.inputSink || [], historicalAlerts: [], drawings: [] }, plotOf = {}, hlineOf = {}, ignored = {};
    var drawings={line:[],box:[],label:[],table:[],linefill:[],polyline:[]},drawingLimits={line:50,box:50,label:50},drawingSerial=0;
    var G = Object.create(null), fns = Object.create(null), types=Object.create(null), enums=Object.create(null),methods=Object.create(null), sites = {}, path = '';   // G: name -> { v, hist, isVar, init }
    // On a fill, fork only the call sites actually used. Do not copy entire
    // series histories. The close is the single committed sample per bar.
    var transient=null,realtimeCollectionUndo=null,transientObjectUndo=null;
    function forkState(value){
      if(!value||typeof value!=='object')return value;
      // Keep aliases to the same object/collection across call sites. Mutation
      // is journaled on the reference, not by cloning each local value.
      if(value.udt||(realtimeCollectionUndo&&value.collection))return value;
      if(Array.isArray(value)){
        steps+=value.length;
        if(steps>BUDGET)throw fail('The script takes too long to run');
        return value.map(forkState);
      }
      var copy=Object.create(null);
      for(var k in value)copy[k]=forkState(value[k]);
      return copy;
    }
    function S(node,key){
      if(transient===null&&FAST){ // the same place in the script, reached the same way, keeps one state
        var kept=node.states,part=key||'';if(!kept)kept=keepOn(node,'states',Object.create(null));
        var byPath=kept[part]||(kept[part]=new Map()),had=byPath.get(path);if(had!==undefined)return had;
        var at=path+'/'+node.id+part;had=sites[at]||(sites[at]={});byPath.set(path,had);return had;
      }
      var id=path+'/'+node.id+(key||'');
      if(key==='/localVar'&&(node.isVarip||node.target?.isVarip)){
        var persistent=sites[id]||(sites[id]={});
        if(updatesByBar)persistent.replayVarip=true;
        return persistent;
      }
      if(!transient||key==='/historicalAlert'||key==='/overload')return sites[id]||(sites[id]={});
      return transient[id]||(transient[id]=sites[id]?forkState(sites[id]):{});
    }
    var num = function (v) { return isNum(v) ? v : null; };
    var arg = function (c, i, name, env, def) { if (c.args[i] !== undefined) return ev(c.args[i], env); if (name && c.named[name] !== undefined) return ev(c.named[name], env); var own = i >= 0 && PINE_ARGS[c.f.v]; if (own && own[i] && c.named[own[i]] !== undefined) return ev(c.named[own[i]], env); return def; };
    var src0 = function (name) { if(opts.externalSeries&&Object.prototype.hasOwnProperty.call(opts.externalSeries,name))return opts.externalSeries[name][bar]; var b = B[bar]; switch (name) { case 'open': return b.open; case 'high': return b.high; case 'low': return b.low; case 'close': return b.close; case 'volume': return b.volume || 0; case 'hl2': return (b.high + b.low) / 2; case 'hlc3': return (b.high + b.low + b.close) / 3; case 'ohlc4': return (b.open + b.high + b.low + b.close) / 4; case 'hlcc4': return (b.high + b.low + 2 * b.close) / 4; case 'time': return b.time * 1000; case 'bar_index': case 'n': return bar; } if(calendarFields.has(name))return calendarValue(name,b.time*1000,opts.timezone||'UTC');return undefined; };
    var SERIES = { open: 1, high: 1, low: 1, close: 1, volume: 1, hl2: 1, hlc3: 1, ohlc4: 1, hlcc4: 1, time: 1, bar_index: 1 };
    calendarFields.forEach(name=>{SERIES[name]=1;});
    if(opts.externalSeries)Object.keys(opts.externalSeries).forEach(function(k){if(!/^astraea_htf_(?:[0-9]|[1-3][0-9])$/.test(k)||!Array.isArray(opts.externalSeries[k])||opts.externalSeries[k].length!==n||opts.externalSeries[k].some(function(v){return Array.isArray(v)?v.length>10000||v.some(x=>x!==null&&!isNum(x)):v!==null&&!isNum(v);}))throw fail('Invalid closed higher timeframe series');SERIES[k]=1;});
    function windowLength(len){if(opts.openScripts){if(isNum(len))len=Math.trunc(len);if(!isNum(len)||len<1){noteOnce('length','A length is 0 or na on some candles; the study reads na there.');return 1e6;}if(len>5000)return Math.min(len,1e6);}if(!Number.isInteger(len)||len<1||len>5000)throw fail('Indicator length must be an integer from 1 to 5000');return len;}
    // Bound work done inside rolling calculations, not only interpreted AST steps.
    function chargeWindow(len){steps+=Math.min(windowLength(len),n);if(steps>BUDGET)throw fail('The script takes too long to run');return len;}
    // incremental studies, one state per call site
    var T = {
      win: function (st,v,len,fixed) {
        chargeWindow(len);
        // Static windows need no extra history or larger intrabar snapshots.
        if(fixed){var recent=st.q||(st.q=[]);recent.push(v);if(recent.length>len)recent.shift();return recent;}
        // Keep the input history even when the requested window shrinks.
        // Return exactly the newest samples, in chronological order.
        var q=T.pushHistory(st,v), size=Math.min(len,q.length), out=new Array(size);
        var start=(st.historyNext-size+5001)%5001;
        for(var i=0;i<size;i++){out[i]=q[start];if(++start===5001)start=0;}
        return out;
      },
      valid: function (st,v,len) { chargeWindow(len);var q=st.validValues||(st.validValues=[]);if(v!==null){var next=st.validNext||0;q[next]=v;st.validNext=(next+1)%5000;}if(q.length<len)return null;var end=st.validNext||0,out=new Array(len);for(var i=0;i<len;i++)out[i]=q[(end-len+i+5000)%5000];return out; },
      sma: function (st,v,len) {
        windowLength(len);if(++steps>BUDGET)throw fail('The script takes too long to run');
        var q=st.smaValues||(st.smaValues=[]), next=st.smaNext||0;
        var ready=st.smaLength===len&&q.length>=len&&isNum(st.smaSum)&&isNum(st.smaCorrection);
        function add(x){
          var prior=st.smaSum, sum=prior+x;
          st.smaCorrection+=Math.abs(prior)>=Math.abs(x)?(prior-sum)+x:(x-sum)+prior;
          st.smaSum=sum;
        }
        if(v!==null){
          // Remove the outgoing value before overwriting a full 5,000-slot ring.
          if(ready){add(-q[(next-len+5000)%5000]);add(v);}
          q[next]=v;next=(next+1)%5000;st.smaNext=next;
        }
        st.smaLength=len;
        if(q.length<len)return null;
        if(!ready){
          chargeWindow(len);st.smaSum=0;st.smaCorrection=0;
          for(var i=0;i<len;i++)add(q[(next-len+i+5000)%5000]);
        }
        return (st.smaSum+st.smaCorrection)/len;
      },
      // Both averages start as the plain average of their first `len` values, as on
      // TradingView, and skip a candle with no value. An explicit smoothing
      // coefficient selects Wilder's RMA.
      ema: function (st,v,len,alpha) {
        windowLength(len);
        if(v==null)return null;
        if(st.v==null){
          st.s=(st.s||0)+v;
          st.c=(st.c||0)+1;
          if(st.c<len)return null;
          return st.v=st.s/st.c;
        }
        var k=alpha??(2/(len+1));
        return st.v=alpha==null?st.v+k*(v-st.v):v*k+st.v*(1-k);
      },
      // Keep chronological history independent of the currently requested length.
      // Series lengths can expand again after any number of short windows.
      pushHistory: function (st,v) { var q=st.history||(st.history=[]),i=st.historyNext||0;q[i]=v;st.historyNext=(i+1)%5001;return q; },
      prev: function (st,v,len) { windowLength(len);var q=T.pushHistory(st,v);return q.length>len?q[(st.historyNext-1-len+5001)%5001]:null; },
      // The window is the last `len` candles that had a value; a candle without one
      // keeps the answer of the window as it stands.
      extreme: function (st,v,len,highest,offset) {
        chargeWindow(len);
        var vals=st.exValues||(st.exValues=[]),bars=st.exBars||(st.exBars=[]),next=st.exNext||0;
        if(v!==null){
          var last=(next+4999)%5000;
          if(vals.length&&bars[last]===bar)vals[last]=v;
          else{vals[next]=v;bars[next]=bar;st.exNext=next=(next+1)%5000;}
        }
        if(bar<len-1||!vals.length)return null;
        var edge=null,at=null;
        for(var i=1,most=Math.min(len,vals.length);i<=most;i++){
          var slot=(next-i+5000)%5000,x=vals[slot];
          if(edge===null||(highest?x>edge:x<edge)){edge=x;at=bars[slot]-bar;}
        }
        return offset?at:edge;
      },
      // Weighted average: a gap inside the window counts as the value before it.
      wma: function (st,v,len) {
        chargeWindow(len);
        if(v!==null){st.last=v;st.seen=(st.seen||0)+1;}
        var q=T.pushHistory(st,st.last===undefined?null:st.last);
        if(v===null||st.seen<len)return null;
        var total=0;
        for(var i=0;i<len;i++)total+=q[(st.historyNext-len+i+5001)%5001]*(i+1);
        return total/(len*(len+1)/2);
      },
      sub: function (st, k) { return st[k] || (st[k] = {}); }
    };
    // ── strategies: strategy.entry / exit / close and friends are recorded and filled by the shared broker (makeBroker, above), one candle at a time
    var BR = makeBroker(B, opts), MT = BR.MT;
    BR.pineVersion=versionMatch?+versionMatch[1]:null;
    BR.v6=BR.pineVersion>=6;
    // commission_type = "percent" is the text behind strategy.commission.percent
    function pineSetting(v,head){return opts.openScripts&&typeof v==='string'&&!v.startsWith('strategy.')?head+v:v;}
    function dirOf(v) { return v === 'strategy.long' || v === true || v === 'long' || opts.openScripts && isNum(v) && v !== 0 ? 1 : v === 'strategy.short' || v === false || v === 'short' || opts.openScripts && v === 0 ? -1 : 0; }
    function tradeField(name,index,node){
      var parts=name.split('.'),closed=parts[0]==='closedtrades',field=parts[1],list=closed?BR.trades:BR.lots;
      if(!['entry_id','entry_comment','entry_price','entry_bar_index','entry_time','size','profit','profit_percent','commission'].concat(['max_runup','max_drawdown','max_runup_percent','max_drawdown_percent'],closed?['exit_id','exit_comment','exit_price','exit_bar_index','exit_time']:[]).includes(field))throw fail('Unsupported trade inspection function strategy.'+name,node.ln);
      if(!Number.isInteger(index)||index<0||index>=list.length)return BR.nativeAccounting&&!list.length&&(!closed&&index===0&&['profit','profit_percent','commission'].includes(field)||closed&&index===-1&&['profit','commission'].includes(field))?0:null;
      if(closed&&index<BR.firstClosedIndex)return null;
      var t=list[index],price=closed?t.exit:BR.markAt(B[bar].close),fee=closed?t.fees:(t.entryFee||0)*t.qty/t.initialQty;
      switch(field){
        case 'max_runup':case 'max_drawdown':case 'max_runup_percent':case 'max_drawdown_percent':{
          var good=0,bad=0,to=closed?t.j:bar;if(isNum(t.best)&&isNum(t.worst)){good=Math.max(0,t.best);bad=Math.max(0,-t.worst);to=-1;}else steps+=to-t.i;for(var w=t.i;w<=to;w++){good=Math.max(good,t.dir>0?B[w].high-t.entry:t.entry-B[w].low);bad=Math.max(bad,t.dir>0?t.entry-B[w].low:B[w].high-t.entry);}
          if(!(opts.pointValue>0))return /percent/.test(field)?100*(/runup/.test(field)?good:bad)/t.entry:null;
          var worth=t.qty*opts.pointValue,paid=closed?t.entryFee:fee,dist=/runup/.test(field)?Math.max(0,good*worth-paid):bad*worth+paid; // the entry fee counts
          return /percent/.test(field)?100*dist/(t.entry*worth+paid):dist;
        }
        case 'entry_id':return t.id;
        case 'entry_comment':return t.entryComment??t.comment??t.id;
        case 'entry_price':return t.entry;
        case 'entry_bar_index':return t.i;
        case 'entry_time':return (closed?t.t0:t.fillTime==null?B[t.i].time:t.fillTime)*1000;
        case 'size':return t.dir*t.qty;
        case 'exit_id':return t.exitId;
        case 'exit_comment':return t.exitComment??t.exitId;
        case 'exit_price':return t.exit;
        case 'exit_bar_index':return t.j;
        case 'exit_time':return t.t1*1000;
        case 'commission':return fee;
        case 'profit':case 'profit_percent':
          if(!(opts.pointValue>0))throw fail('Trade profit inspection requires verified contract point value',node.ln);
          // Native open-trade profit estimates the complete round-trip fees;
          // strategy.openprofit, in contrast, is the gross mark-to-market P/L.
          var profit=closed?t.pnl:(price-t.entry)*t.dir*t.qty*opts.pointValue-fee-(BR.nativeAccounting?BR.feeFor(price,t.qty):0);
          return field==='profit'?profit:100*profit/(closed&&BR.nativeAccounting?t.outlay:Math.abs(t.entry*t.qty*opts.pointValue)+(!closed&&BR.nativeAccounting?fee:0));
      }
    }
    var riskRules=Object.create(null),risk={peak:null,day:null,start:null,filled:0,losing:0,stopped:false,dayStop:false,count:0,dayNet:0};
    // Constant risk declarations apply to the entire strategy. Only evaluate
    // self-contained arguments here, never a containing block or series call.
    var registeredRisk,riskAfterDeclaration,positionLimits=new WeakMap();
    function installRisk(call){
      strat(call.f.v.slice(9),call,null);
      registeredRisk.add(call);
    }
    function registerConstantRisk(){
      if(registeredRisk||inOther)return;
      registeredRisk=new Set();
      // Conservatively exclude writes anywhere in the script. A shadowed
      // assignment may defer a rule, but cannot freeze a changing series.
      const mutable=new Set(),pending=[prog];
      let hasRisk=false;
      while(pending.length){
        const body=pending.pop();
        for(const node of body){
          if(node.k==='set')mutable.add(node.name);
          if(node.target&&node.target.op!=='=')mutable.add(node.target.name);
          if(node.k==='expr'&&node.e.k==='call'&&/^strategy\.risk\./.test(node.e.f.v))hasRisk=true;
          if(node.k==='switch'){
            for(const arm of node.arms){
              if(arm.body)pending.push(arm.body);
              else if(arm.e?.k==='call'&&/^strategy\.risk\./.test(arm.e.f.v))hasRisk=true;
            }
          }else if(node.body)for(let part=node;part;part=part.els)pending.push(part.body);
        }
      }
      if(!hasRisk)return;
      const globals=Object.create(null);
      let after=null;
      function constant(x,scope){
        if(!x)return true;
        if(x.k==='lit')return true;
        if(x.k==='name'){
          if(/^strategy\.(cash|percent_of_equity|direction\.(all|long|short))$/.test(x.v))return true;
          if(!scope[x.v])return false;
          after=Math.max(after??0,scope[x.v]);
          return true;
        }
        if(x.k==='neg'||x.k==='not')return constant(x.a,scope);
        if(x.k==='tern')return constant(x.c,scope)&&constant(x.a,scope)&&constant(x.b,scope);
        return ['bin','and','or'].includes(x.k)&&constant(x.a,scope)&&constant(x.b,scope);
      }
      function register(call,scope){
        if(call?.k!=='call'||!/^strategy\.risk\.(allow_entry_in|max_position_size|max_drawdown|max_intraday_loss|max_intraday_filled_orders|max_cons_loss_days)$/.test(call.f.v))return;
        after=null;
        if(![...call.args,...Object.values(call.named)].every(x=>constant(x,scope)))return;
        if(after===null)return installRisk(call);
        // Let normal input evaluation assign keys, overrides and bounds in
        // source order. Read the resulting globals once, without replaying them.
        if(!riskAfterDeclaration)riskAfterDeclaration=new Map();
        const declaration=prog[after-1];
        if(!riskAfterDeclaration.has(declaration))riskAfterDeclaration.set(declaration,[]);
        riskAfterDeclaration.get(declaration).push(call);
      }
      function visit(body,scope){
        for(let i=0;i<body.length;i++){
          const node=body[i];
          if(node.k==='decl'){
            const scalarInput=node.e.k==='call'&&/^input\.(int|float|bool|string)$/.test(node.e.f.v);
            scope[node.name]=scope===globals&&!mutable.has(node.name)&&(scalarInput||constant(node.e,scope))?i+1:0;
          }
          if(node.k==='tup')for(const name of node.names)scope[name]=0;
          if(node.k==='expr')register(node.e,scope);
          if(node.k==='switch'){
            for(const arm of node.arms)if(arm.body)visit(arm.body,Object.create(scope));else register(arm.e,scope);
          }else if(node.body){
            for(let part=node;part;part=part.els){
              const local=Object.create(scope);
              if(node.k==='fn')for(const name of node.params)local[name]=0;
              if(node.k==='for')local[node.v]=0;
              if(node.k==='forin')for(const name of node.vars)local[name]=0;
              visit(part.body,local);
            }
          }
          if(node.target?.op==='='){
            for(const name of node.target.names||[node.target.name])scope[name]=0;
          }
        }
      }
      visit(prog,globals);
    }
    // strategy.risk.*: once a limit is reached the position is closed at the next price and nothing new opens (for the day, or for good)
    function updateFillCeiling(){
      const start=risk.day===dayKey(B[bar].time)?risk.filledFrom:BR.fillsAtOpen;
      BR.fillCeiling=start+riskRules.max_intraday_filled_orders.lim;
    }
    // Sample the equity of the position actually held at each modeled price.
    // A previous session's high cannot set the new session's percentage limit.
    function observeSessionEquity(equity){
      const session=baseSec>86400?bar:dayKey(B[bar].time);
      if(session!==risk.peakSession){
        risk.peakSession=session;
        risk.sessionPeak=risk.sessionOpen=equity;
        risk.sessionLoss=false;
      }
      risk.sessionPeak=Math.max(risk.sessionPeak,equity);
      const rule=riskRules.max_intraday_loss;
      if(rule.percent!=null){
        if(equity<=0)risk.stopped=true;
        if((risk.sessionPeak-equity)*100>=risk.sessionPeak*rule.percent)risk.sessionLoss=true;
      }
      if(BR.nativeAccounting&&rule.cash!=null&&risk.sessionOpen-equity>=rule.cash)risk.sessionLoss=true;
    }
    function observeRiskEquity(equity){
      const total=riskRules.max_drawdown;
      if(total){
        risk.peak=Math.max(risk.peak??BR.cap,equity);
        const loss=risk.peak-equity;
        if((total.percent!=null&&loss*100>=risk.peak*total.percent)||
           (total.cash!=null&&loss>=total.cash))risk.stopped=true;
      }
      const daily=riskRules.max_intraday_loss;
      if(daily&&(daily.percent!=null||BR.nativeAccounting))observeSessionEquity(equity);
      BR.lossHalt=risk.sessionLoss||risk.stopped;
      if(BR.lossHalt){
        if(BR.pend.length)BR.pend=BR.pend.filter(order=>order.t==='close');
        BR.pineExitOrders.clear();
      }
    }
    function riskCheck(){
      if(!Object.keys(riskRules).length||(!(opts.pointValue>0)&&!riskRules.max_intraday_filled_orders))return;
      var eq=BR.equityAt(B[bar].close),day=dayKey(B[bar].time),done=BR.trades.length+BR.lots.length,why=false;
      if(day!==risk.day){if(risk.day!==null){risk.losing=BR.net<risk.dayNet?risk.losing+1:BR.net>risk.dayNet?0:risk.losing;}risk.day=day;risk.start=risk.last??eq;risk.dayNet=BR.net;risk.filledFrom=BR.fillsAtOpen;risk.dayStop=false;}
      risk.last=eq;
      var R=riskRules;
      if(opts.pointValue>0&&R.max_cons_loss_days&&risk.losing>=R.max_cons_loss_days.lim)risk.stopped=why=true;
      if(BR.observeRiskEquity)observeRiskEquity(eq);
      const daily=R.max_intraday_loss;
      const lossHit=daily&&opts.pointValue>0&&
        (risk.sessionLoss||(!BR.nativeAccounting&&daily.cash!=null&&risk.start-eq>=daily.cash));
      if(lossHit||R.max_intraday_filled_orders&&BR.fills-risk.filledFrom>=R.max_intraday_filled_orders.lim)risk.dayStop=why=true;
      if(why||risk.stopped||risk.dayStop){BR.pend=BR.pend.filter(o=>o.t==='close');BR.pineExitOrders.clear();if(BR.lots.length&&!BR.pend.length)BR.pend.push({t:'close',defer:BR.defer,all:true,through:BR.ticket,comment:'Risk limit'});}void done;
    }
    function strat(name, c, env) {
      const slot=c.pineVersion<=5?LEGACY_WHEN[c.f.v]:undefined;
      const probe=slot!==undefined&&c.args.length>slot;
      const candidate=probe?ev(c.args[slot],env):undefined;
      function missingCondition(node){
        if(node.k!=='name')return false;
        for(let scope=env;scope;scope=scope.up){
          if(Object.hasOwn(scope.v,node.v))return (scope.boolBindings&&Object.hasOwn(scope.boolBindings,node.v))||
            scope.kinds?.some(p=>p.name===node.v&&p.type==='bool');
        }
        return G[node.v]?.declaredBool;
      }
      const legacy=probe&&(c.pineVersion<=4||typeof candidate==='boolean'||typeof candidate==='number'||
        (candidate==null&&missingCondition(c.args[slot])));
      const a=(i,nm,d)=>{
        if(!legacy)return probe&&i===slot?candidate:arg(c,i,nm,env,d);
        if(i<slot)return arg(c,i,nm,env,d);
        // In v4 the only argument after strategy.exit's condition is the
        // alert message. It must not become a target-specific comment.
        if(name!=='exit'&&c.args[i+1]!==undefined)return ev(c.args[i+1],env);
        return c.named[nm]!==undefined?ev(c.named[nm],env):d;
      };
      function note(i,key){
        const value=a(i,key);
        // Empty leg comments defer to the order comment, then the ID.
        if(value==null||value==='')return null;
        if(typeof value==='string')return value;
        if(c.pineVersion>=6||c.named[key]!==undefined)
          throw fail('strategy.'+name+' '+key+' must be a string',c.ln);
        return null;
      }
      var w = legacy?candidate:c.named.when !== undefined ? ev(c.named.when, env) : true;
      if(c.pineVersion<=4&&(w==='strategy.long'||w==='strategy.short'))w=w==='strategy.long';
      if(w!=null&&typeof w!=='boolean'&&typeof w!=='number')
        throw fail('strategy.'+name+' when requires a bool condition',c.ln);
      if(c.pineVersion>=6&&LEGACY_WHEN[c.f.v]!==undefined){
        const params=POSITIONAL_NAMES[c.f.v];
        for(let i=params.indexOf('alert_message');i<params.length;i++){
          const key=params[i];
          if(key==='immediately'||(i>=c.args.length&&c.named[key]===undefined))continue;
          const value=a(i,key);
          if(key==='disable_alert'){
            if(typeof value!=='boolean')throw fail(c.f.v+' disable_alert must be a boolean',c.ln);
          }else if(value!=null&&typeof value!=='string')throw fail(c.f.v+' '+key+' must be a string',c.ln);
        }
      }
      if(registeredRisk?.has(c))return null;
      if(/^(open|closed)trades\./.test(name))return tradeField(name,a(0,'trade_num'),c);
      switch (name) {
        case 'convert_to_account':case 'convert_to_symbol':return a(0,'value');
        case 'risk.max_drawdown':case 'risk.max_intraday_loss':case 'risk.max_intraday_filled_orders':case 'risk.max_cons_loss_days':{
          const lossRule=name==='risk.max_intraday_loss'||name==='risk.max_drawdown';
          var lim=num(a(0,lossRule?'value':'count')),kind=lossRule?a(1,'type'):null;
          if(lossRule&&kind!=='strategy.cash'&&kind!=='strategy.percent_of_equity')
            throw fail('strategy.'+name+' type must be strategy.cash or strategy.percent_of_equity',c.ln);
          if(lossRule&&kind==='strategy.percent_of_equity'){
            if(lim==null||lim<0||lim>100)throw fail('strategy.'+name+' percentage must be between 0 and 100',c.ln);
          }else if(!(lim>0))throw fail('strategy.'+name+' needs a positive number',c.ln);
          if(!lossRule&&!Number.isInteger(lim))throw fail('strategy.'+name+' count must be an integer',c.ln);
          const message=a(lossRule?2:1,'alert_message',null);
          if(message!=null&&typeof message!=='string')throw fail('strategy.'+name+' alert_message must be a string',c.ln);
          // A cash amount and a percentage can trade places as equity changes.
          // Retain the strictest limit in each unit and test both at each mark.
          const key=name.slice(5),rule=riskRules[key]||(riskRules[key]={});
          const unit=lossRule?(kind==='strategy.cash'?'cash':'percent'):'lim';
          rule[unit]=Math.min(rule[unit]??Infinity,lim);
          if(lossRule&&opts.pointValue>0)BR.observeRiskEquity=observeRiskEquity;
          if(name==='risk.max_intraday_filled_orders'&&opts.executionModel==='tradingview-ohlc'){
            BR.updateFillCeiling=updateFillCeiling;
            updateFillCeiling();
          }
          if(bar===0)noteOnce('risk','Risk liquidation is checked at candle close. Historical fill limits also cancel pending orders inside the candle.');
          return null;
        }
        case 'default_entry_qty': {
          var price=a(0,'fill_price');
          if(price===null)return null;
          if(!isNum(price)||price<=0)throw fail('strategy.default_entry_qty needs a positive fill price',c.ln);
          // Reports the configured entry quantity, not existing exposure,
          // pyramiding headroom, or the turnover of a reversing order.
          return BR.defaultQty(price);
        }
        case 'entry': case 'order': { if (!w) return null; var d = dirOf(c.named.long!==undefined?ev(c.named.long,env):a(1, 'direction')); if (!d) throw fail('strategy.' + name + ' needs strategy.long or strategy.short', c.ln);
          if(name==='entry'&&BR.allowedEntryDirection&&BR.allowedEntryDirection!==d){
            // A restricted opposite strategy.entry closes the existing
            // position at the next market tick; it never opens that direction.
            if(BR.lots.some(l=>l.dir===-d)){
              var closeId=String(a(0,'id'));
              BR.pend=BR.pend.filter(o=>!(o.riskDirectionClose&&o.id===closeId));
              if(BR.pend.length>=256)throw fail('Too many pending orders',c.ln);
              BR.pend.push({t:'close',id:closeId,all:true,through:BR.ticket,defer:BR.defer,riskDirectionClose:true});
            }
            return null;
          }
          var oca=a(6,'oca_type','strategy.oca.none'),ocaName=a(5,'oca_name',null);if(oca==null)oca='strategy.oca.none';if(!['strategy.oca.none','strategy.oca.cancel','strategy.oca.reduce'].includes(oca))throw fail('Unknown OCA type',c.ln);if(oca!=='strategy.oca.none'&&(typeof ocaName!=='string'||!ocaName))throw fail('OCA cancel/reduce requires a group name',c.ln);var id=String(a(0,'id')),qty=num(a(2,'qty')),limit=num(a(3,'limit')),stop=num(a(4,'stop')),previous=BR.pend.find(o=>o.t==='entry'&&o.id===id);if(qty!=null&&qty<=0){if(!opts.openScripts)throw fail('Invalid entry quantity',c.ln);noteOnce('noqty','Orders with a quantity of zero or less were skipped.');return null;}BR.pend=BR.pend.filter(o=>!(o.t==='entry'&&o.id===id));if(BR.pend.length>=256)throw fail('Too many pending orders',c.ln);BR.pend.push({t:'entry',defer:BR.defer,createdBar:previous?.createdBar??bar,id,dir:d,qty,limit,stop,ocaName,ocaType:oca,netting:name==='order',comment:note(7,'comment'),
            pricePass:name==='entry'&&(limit!=null||stop!=null)?submissionPass:null,
            marketStop:opts.executionModel==='tradingview-ohlc'&&stop!=null&&limit==null&&d*((BR.fillPrice??B[bar].close)-stop)>=0,
            activated:(opts.executionModel==='tradingview-ohlc'&&stop!=null&&limit!=null&&d*((BR.fillPrice??B[bar].close)-stop)>=0)||!!(previous&&previous.activated&&previous.dir===d&&previous.stop===stop&&previous.limit===limit)}); return null; }
        case 'exit': { if (!w) return null; var from=a(1,'from_entry'),id=String(a(0,'id')),key=JSON.stringify([from||'*',id]),old=BR.pineExitOrders.get(key),qty=num(a(2,'qty')),percent=num(a(3,'qty_percent')),offset=num(a(10,'trail_offset')),trailPrice=num(a(8,'trail_price')),trailPoints=num(a(9,'trail_points'));
          // Evaluate both arguments, but only validate and reserve the chosen size.
          if(qty!=null)percent=null;
          // A series activation can be na even when the call supplies the
          // complete pair. Keep any independent target or stop on that bar.
          if(offset!=null&&trailPrice==null&&trailPoints==null&&
             (opts.openScripts||c.pineVersion>=5))offset=null;
          if(offset!=null&&(!(opts.openScripts?offset>=0:offset>0)||(trailPrice==null&&trailPoints==null)))throw fail('Trailing exit requires a positive offset and an activation price or points',c.ln);
          if(opts.openScripts&&(qty!=null&&qty<=0||percent!=null&&percent<=0)){noteOnce('noqty','Orders with a quantity of zero or less were skipped.');return null;}
          if(qty!=null&&qty<=0||percent!=null&&(percent<=0||percent>100))throw fail('Invalid exit quantity',c.ln);
          var ex={id,defer:BR.defer,throughBar:bar,from:from||'*',qty,percent,profit:num(a(4,'profit')),limit:num(a(5,'limit')),loss:num(a(6,'loss')),stop:num(a(7,'stop')),offset,trailPrice,trailPoints,comment:note(12,'comment'),commentProfit:note(13,'comment_profit'),commentLoss:note(14,'comment_loss'),commentTrailing:note(15,'comment_trailing'),ticket:old&&old.ticket,filled:old&&old.filled||0,active:!!(old&&old.active),best:old&&old.best!=null?old.best:null,states:old&&old.states||new Map()};
          if(ex.stop==null&&ex.loss==null&&ex.limit==null&&ex.profit==null&&offset==null){if(!['stop','loss','limit','profit','trail_offset'].some(k=>c.named[k]!==undefined)&&c.args.length<5&&!opts.openScripts)throw fail('strategy.exit needs a stop, target or trailing order',c.ln);return null;}
          if(BR.pineExitOrders.size>=128&&!old)throw fail('Too many active exit orders',c.ln);
          // A fixed replacement ends the old trail. Retain each lot's
          // filled quantity, but never carry that peak into a later trail.
          if(old&&old.offset!=null&&offset==null){
            ex.active=false;ex.best=null;
            for(const state of ex.states.values()){state.active=false;state.best=null;}
          }
          BR.pineExitOrders.set(key,ex);return null; }
        case 'close': if(w){var qty=num(a(2,'qty')),percent=num(a(3,'qty_percent'));if(opts.openScripts&&(qty!=null&&qty<=0||percent!=null&&percent<=0)){noteOnce('noqty','Orders with a quantity of zero or less were skipped.');return null;}if(qty!=null&&qty<=0||percent!=null&&(percent<=0||percent>100))throw fail('Invalid close quantity',c.ln);var entryId=String(a(0,'id')),immediate=a(5,'immediately',false);
          if(BR.v6&&typeof immediate!=='boolean')throw fail('strategy.close immediately must be a boolean',c.ln);
          var now=immediate===true;
          if(now&&BR.recalc)throw fail('Immediate closes with calc_on_order_fills are unsupported',c.ln);
          if(BR.lots.some(l=>l.id===entryId))BR.pend.push({t:'close',defer:BR.defer,id:entryId,through:BR.ticket,qty,percent,immediately:now,comment:note(1,'comment')});}return null;
        case 'close_all': {
          if(!w)return null;
          const comment=note(0,'comment'),immediate=a(2,'immediately',false);
          if(c.pineVersion>=6&&typeof immediate!=='boolean')throw fail('strategy.close_all immediately must be a boolean',c.ln);
          if(!BR.lots.length)return null;
          if(immediate===true&&BR.recalc)throw fail('Immediate closes with calc_on_order_fills are unsupported',c.ln);
          BR.pend.push({t:'close',defer:BR.defer,all:true,through:BR.ticket,immediately:immediate===true,comment});
          return null;
        }
        case 'risk.allow_entry_in': {
          var direction=a(0,'value'),directions={'strategy.direction.all':0,'strategy.direction.long':1,'strategy.direction.short':-1};
          if(!Object.prototype.hasOwnProperty.call(directions,direction))throw fail('strategy.risk.allow_entry_in requires all, long or short',c.ln);
          if(BR.allowedEntryDirection!=null&&directions[direction]!==BR.allowedEntryDirection)throw fail('The Pine allowed entry direction must not change during the run',c.ln);
          BR.allowedEntryDirection=directions[direction];return null;
        }
        case 'risk.max_position_size': {
          var max=a(0,'contracts');
          if(!isNum(max)||max<=0)throw fail('Maximum position size must be a positive number',c.ln);
          if(positionLimits.has(c)&&max!==positionLimits.get(c))throw fail('The Pine maximum position size must not change during the run',c.ln);
          positionLimits.set(c,max);
          BR.maxPositionSize=Math.min(BR.maxPositionSize??Infinity,max);return null;
        }
        case 'cancel': {
          if(!w)return null;
          const value=a(0,'id');
          if(c.pineVersion>=5&&value!=null&&typeof value!=='string')throw fail('strategy.cancel id must be a string',c.ln);
          if(value==null)return null;
          const cid=String(value),removedEntry=BR.pend.some(o=>o.t==='entry'&&o.id===cid);
          BR.pend=BR.pend.filter(o=>o.id!==cid);
          for(const [key,x] of BR.pineExitOrders)if(x.id===cid)BR.pineExitOrders.delete(key);
          if(removedEntry)BR.discardUnboundExits(cid);
          return null;
        }
        case 'cancel_all': if(w){BR.pend=[];BR.pineExitOrders.clear();}return null;
      }
      throw fail('Unsupported strategy function strategy.'+name,c.ln); }
    function stratVar(name) { var lots=BR.lots,qty=lots.reduce((n,l)=>n+l.qty,0),o=BR.outcome,pv=opts.pointValue>0,entryFees=BR.nativeAccounting&&pv?BR.activeEntryFees():0,net=BR.net-entryFees,loss=o.loss+entryFees;
      // Native Pine books open-entry commission in net/gross loss before
      // close. The broker's closed ledger still includes complete round-trip
      // fees; subtract only the unallocated fees of remaining open lots here.

      if(name==='strategy.max_contracts_held_long')return BR.contractsHeld.long;
      if(name==='strategy.max_contracts_held_short')return BR.contractsHeld.short;
      if(name==='strategy.max_contracts_held_all')return Math.max(BR.contractsHeld.long,BR.contractsHeld.short);
      if(name==='strategy.position_entry_name')return lots.length?lots[0].id:'';
      if(name==='strategy.account_currency')return symbolName('syminfo.currency')||'USD';
      if(name==='strategy.closedtrades.first_index')return BR.firstClosedIndex;
      if(name==='strategy.max_runup'){var up=BR.excursions();return up?up.rise:null;}
      if(name==='strategy.max_runup_percent'){var up=BR.excursions();return up?up.risePct:null;}
      if(name==='strategy.max_drawdown_percent'){var up=BR.excursions();return up?up.fallPct:null;}
      if(name==='strategy.avg_trade_percent')return pv&&BR.trades.length?100*BR.shares.all/BR.trades.length:null;
      if(name==='strategy.avg_winning_trade_percent')return pv&&o.wins?100*BR.shares.win/o.wins:null;
      if(name==='strategy.avg_losing_trade_percent')return pv&&o.losses?100*BR.shares.loss/o.losses:null;
      if(name==='strategy.opentrades.capital_held')return pv?lots.reduce((n,l)=>n+l.qty*l.entry*opts.pointValue,0):null;
      if(name==='strategy.wintrades')return o.wins;
      if(name==='strategy.losstrades')return o.losses;
      if(name==='strategy.eventrades')return o.even;
      if(name==='strategy.grossprofit')return pv?o.gain:null;
      if(name==='strategy.grossloss')return pv?loss:null;
      // Closed percentages use initial capital; open P/L uses realized equity.
      if(name==='strategy.netprofit_percent')return pv&&BR.cap>0?100*net/BR.cap:null;
      if(name==='strategy.grossprofit_percent')return pv&&BR.cap>0?100*o.gain/BR.cap:null;
      if(name==='strategy.grossloss_percent')return pv&&BR.cap>0?100*loss/BR.cap:null;
      if(name==='strategy.openprofit_percent'){
        var realized=BR.cap+net;
        return pv&&realized>0?100*BR.openProfit(B[bar].close)/realized:null;
      }
      if(name==='strategy.avg_trade')return pv&&BR.trades.length?net/BR.trades.length:null;
      if(name==='strategy.avg_winning_trade')return pv&&o.wins?o.gain/o.wins:null;
      if(name==='strategy.avg_losing_trade')return pv&&o.losses?loss/o.losses:null;
      if(opts.requireVerifiedStrategyCash&&!pv&&['strategy.netprofit','strategy.equity','strategy.openprofit'].includes(name))return null;
      if(name==='strategy.max_drawdown')return BR.intrabarRisk().maxIntrabarDrawdown;
      switch (name) { case 'strategy.position_size': return lots.length?lots[0].dir*qty:0; case 'strategy.position_avg_price': return qty?lots.reduce((n,l)=>n+l.entry*l.qty,0)/qty:null; case 'strategy.netprofit': return net; case 'strategy.equity': return BR.equityAt(B[bar].close);
        case 'strategy.margin_liquidation_price': return BR.liquidationPrice(); case 'strategy.openprofit': return BR.openProfit(B[bar].close); case 'strategy.initial_capital': return BR.cap; case 'strategy.opentrades': return lots.length; case 'strategy.closedtrades': return BR.trades.length; case 'strategy.long': case 'strategy.short': return name; }
      return undefined; }
    function trueRange(handleNa){var b=B[bar];return bar?Math.max(b.high-b.low,Math.abs(b.high-B[bar-1].close),Math.abs(b.low-B[bar-1].close)):handleNa?b.high-b.low:null;}
    // Extrema and pivots take an optional leading source. Resolve named or
    // mixed arguments against both signatures, not just positional arity.
    function optionalSource(c,required,fn){
      if(c._explicitSource!==undefined)return c._explicitSource;
      var keys=Object.keys(c.named), supplied=c.args.length+keys.length;
      var names=supplied===required.length?required:supplied===required.length+1?['source'].concat(required):[];
      if(!names.length||keys.some(k=>!names.includes(k)||names.indexOf(k)<c.args.length)||
         names.slice(c.args.length).some(k=>!Object.prototype.hasOwnProperty.call(c.named,k)))
        throw fail('Invalid arguments for ta.'+fn,c.ln);
      return c._explicitSource=names[0]==='source';
    }
    function sortedPercentile(samples,percentage,nearest){
      // Multiply before dividing. For example, (14 / 100) * 50 rounds
      // above seven, which would select the eighth observation.
      const n=samples.length,rank=n*percentage/100;
      if(nearest){
        // 250 * 64.4 / 100 rounds just above 161. Compare in percentage
        // units so the exact boundary and its next larger value stay distinct.
        const base=Math.floor(rank);
        const member=percentage>base*100/n?base+1:base;
        return samples[Math.max(0,member-1)];
      }
      let position=Math.min(n-1,Math.max(0,rank-.5));
      if(Math.abs(position-Math.round(position))<1e-9)position=Math.round(position);
      const lower=Math.floor(position),upper=Math.ceil(position);
      if(lower===upper)return samples[lower];
      // The difference between two finite endpoints may overflow.
      const fraction=position-lower;
      return num(samples[lower]*(1-fraction)+samples[upper]*fraction);
    }
    function ta(name, c, env, node) {
      // length / 2 of an odd length is 4.5: TradingView counts whole candles, 4
      var st = S(node), a = function (i, nm, d) { var got = arg(c, i, nm, env, d); return opts.openScripts && typeof got === 'number' && nm && got % 1 && /len|smoothing|bars$/i.test(nm) ? Math.trunc(got) : got; }, b = B[bar], v, len, x, y;
      function fixedLength(i){var expr=c.args[i]??c.named.length??c.named.period;return !expr||expr.k==='lit';}
      switch (name) {
        case 'sma': return T.sma(st, num(a(0, 'source')), a(1, 'length'));
        case 'ema': return T.ema(st, num(a(0, 'source')), a(1, 'length'));
        case 'rma': len = a(1, 'length'); return T.ema(st, num(a(0, 'source')), len, 1 / len);
        case 'alma': {
          len = chargeWindow(a(1, 'length'));
          var offset = num(a(2, 'offset')), sigma = num(a(3, 'sigma'));
          if (offset == null || !(sigma > 0)) throw fail('ta.alma needs a finite offset and positive sigma', node.ln);
          var center = offset * (len - 1), width = len / sigma;
          if (a(4, 'floor', false) === true) center = Math.floor(center);
          // Keep the chronological bar window (including na), even if a series length shrinks.
          var history = st.almaHistory || (st.almaHistory = []), next = st.almaNext || 0;
          history[next] = num(a(0, 'series'));
          st.almaNext = (next + 1) % 5000;
          if (history.length < len) return null;
          var weighted = 0, weights = 0;
          for (var i = 0; i < len; i++) {
            var value = history[(st.almaNext - len + i + 5000) % 5000];
            if (value == null) return null;
            var z = (i - center) / width, weight = Math.exp(-0.5 * z * z);
            weighted += weight * value; weights += weight;
          }
          return weights > 0 ? weighted / weights : null;
        }
        case 'wma': return T.wma(st, num(a(0, 'source')), a(1, 'length'));
        case 'hma': {
          v = num(a(0, 'source')); len = windowLength(a(1, 'length'));
          x = T.wma(T.sub(st, 'a'), v, Math.max(1, Math.floor(len / 2))); y = T.wma(T.sub(st, 'b'), v, len);
          return T.wma(T.sub(st, 'c'), x === null || y === null ? null : 2 * x - y, Math.max(1, Math.floor(Math.sqrt(len))));
        }
        case 'swma': {
          var four = T.win(st, num(a(0, 'source')), 4, true);
          return four.length < 4 || four.some(function (z) { return z == null; }) ? null : (four[0] + 2 * four[1] + 2 * four[2] + four[3]) / 6;
        }
        case 'vwma': {
          len = a(1, 'length'); v = num(a(0, 'source'));
          var q = T.win(st, v == null || !isNum(b.volume) || b.volume < 0 ? null : [v, b.volume], len, fixedLength(1)); if (q.length < len) return null; var s = 0, d = 0;
          for (var i = 0; i < len; i++) { if (q[i] == null) return null; s += q[i][0] * q[i][1]; d += q[i][1]; }
          return d ? s / d : null;
        }
        case 'stdev': case 'variance': case 'dev': case 'range': {len=a(1,'length');var q2=T.valid(st,num(a(0,'source')),len);if(!q2)return null;if(name==='range')return Math.max(...q2)-Math.min(...q2);var mm=q2.reduce((sum,z)=>sum+z,0)/len;if(name==='dev')return q2.reduce((sum,z)=>sum+Math.abs(z-mm),0)/len;var denom=a(2,'biased',true)?len:len-1;if(!denom)return null;var variance=q2.reduce((sum,z)=>sum+(z-mm)*(z-mm),0)/denom;return name==='variance'?variance:Math.sqrt(variance);}
        case 'kc': case 'kcw': {
          v=num(a(0,'series'));len=a(1,'length');
          var multiple=num(a(2,'mult')), useTr=a(3,'useTrueRange',true);
          if(typeof useTr!=='boolean')throw fail('Keltner range selector must be a bool',node.ln);
          var center=T.ema(T.sub(st,'basis'),v,len);
          var span=T.ema(T.sub(st,'span'),useTr?trueRange(false):b.high-b.low,len);
          var band=span===null||multiple===null?null:span*multiple;
          return name==='kc'?[center,center===null||band===null?null:center+band,center===null||band===null?null:center-band]:
            center===null||center===0||band===null?null:2*band/center;
        }
        case 'cog': {
          var values=T.valid(st,num(a(0,'source')),a(1,'length'));
          if(!values)return null;
          var weightedTotal=0,total=0;
          for(var j=0;j<values.length;j++){total+=values[j];weightedTotal+=(values.length-j)*values[j];}
          return total===0?null:num(-weightedTotal/total);
        }
        case 'rci': {
          // Spearman correlation between chronological positions and average
          // price ranks. Use a bounded ring so series lengths can grow again.
          len=chargeWindow(a(1,'length'));v=num(a(0,'source'));
          var history=T.pushHistory(st,v);
          if(len<2||history.length<len)return null;
          var ranked=[];
          for(var i=0;i<len;i++){
            var price=history[(st.historyNext-len+i+5001)%5001];
            if(price===null)return null;
            ranked.push({price:price,index:i});
          }
          steps+=Math.ceil(len*Math.log2(len));
          if(steps>BUDGET)throw fail('The script takes too long to run',node.ln);
          ranked.sort(function(a,b){return a.price<b.price?-1:a.price>b.price?1:0;});
          var center=(len-1)/2,cov=0,spread=0;
          for(var first=0;first<len;){
            var end=first+1;while(end<len&&ranked[end].price===ranked[first].price)end++;
            var deviation=(first+end-1)/2-center;
            for(var j=first;j<end;j++){cov+=(ranked[j].index-center)*deviation;spread+=deviation*deviation;}
            first=end;
          }
          var timeSpread=len*(len*len-1)/12;
          return spread>0 ? Math.max(-100,Math.min(100,100*cov/Math.sqrt(timeSpread*spread))) : null;
        }
        case 'percentrank': {
          v=num(a(0,'source'));len=chargeWindow(a(1,'length'));
          var ranks=T.pushHistory(st,v);
          if(ranks.length<=len||v===null)return null;
          var rank=0;
          for(var j=2;j<=len+1;j++){
            var earlier=ranks[(st.historyNext-j+5001)%5001];
            if(earlier===null)return null;
            if(earlier<=v)rank++;
          }
          return 100*rank/len;
        }
        case 'median': case 'mode': case 'percentile_nearest_rank': case 'percentile_linear_interpolation': {
          v=num(a(0,'source'));len=windowLength(a(1,'length'));
          if(name==='mode'){
            var counts=new Map(),modeValues=T.valid(st,v,len);
            if(!modeValues)return null;
            var count=0,best=null;
            for(var item of modeValues){
              var frequency=(counts.get(item)||0)+1;counts.set(item,frequency);
              if(frequency>count||(frequency===count&&item<best)){count=frequency;best=item;}
            }
            return best;
          }
          var percentile=name==='median'?50:num(a(2,'percentage'));
          if(percentile===null||percentile<0||percentile>100)
            throw fail('Percentile must be a number from 0 to 100',node.ln);
          var samples;
          if(name==='percentile_linear_interpolation'){
            chargeWindow(len);
            var history=T.pushHistory(st,v);
            if(history.length<len)return null;
            samples=[];
            for(var j=len;j>=1;j--){
              var item=history[(st.historyNext-j+5001)%5001];
              if(item===null)return null;
              samples.push(item);
            }
          }else samples=T.valid(st,v,len);
          if(!samples)return null;
          steps+=len*Math.ceil(Math.log2(len));
          if(steps>BUDGET)throw fail('The script takes too long to run');
          samples.sort(function(x,y){return x-y;});
          return sortedPercentile(samples,percentile,name==='percentile_nearest_rank');
        }
        case 'correlation': {len=a(2,'length');x=num(a(0,'source1'));y=num(a(1,'source2'));var pairs=T.valid(st,x===null||y===null?null:[x,y],len);if(!pairs)return null;var mx=0,my=0;for(var pair of pairs){mx+=pair[0];my+=pair[1];}mx/=len;my/=len;var xx=0,yy=0,xy=0;for(var pair of pairs){var dx=pair[0]-mx,dy=pair[1]-my;xx+=dx*dx;yy+=dy*dy;xy+=dx*dy;}return xx>0&&yy>0?Math.max(-1,Math.min(1,xy/Math.sqrt(xx*yy))):null;}
        case 'highest': case 'lowest': case 'highestbars': case 'lowestbars': { var one = !optionalSource(c,['length'],name), high=name.startsWith('highest'); len = one ? a(0, 'length') : a(1, 'length'); v = one ? (high ? b.high : b.low) : num(a(0, 'source')); return T.extreme(st,v,len,high,name.endsWith('bars')); }
        case 'change': case 'mom': case 'roc': {
          var sourceValue = a(0,'source');
          if (name === 'change' && typeof sourceValue === 'boolean') {
            var prior = T.prev(st, sourceValue, a(1,'length',1));
            return prior === null ? (c.pineVersion>=6 ? sourceValue : null) : sourceValue !== prior;
          }
          v = num(sourceValue); len = a(1, 'length', 1); x = T.prev(st, v, len); if (v == null || x == null) return null; return name === 'roc' ? (x ? 100 * (v - x) / x : null) : v - x; }
        case 'rising': case 'falling': {
          v=num(a(0,'source'));len=windowLength(a(1,'length',1));
          if(v===null)return false;
          // The current sample is separate from the requested lookback.
          // Preserve 5000 previous valid observations even on sparse feeds.
          var q4=T.pushHistory(st,v);
          if(q4.length<=len)return false;
          chargeWindow(len);
          for(var r=1;r<=len;r++){
            var prior=q4[(st.historyNext-1-r+5001)%5001];
            if(name==='rising'?v<=prior:v>=prior)return false;
          }
          return true;
        }
        case 'mfi': case 'cmo': {
          v=num(a(0,c.named.series!==undefined?'series':'source'));len=a(1,'length');x=st.flowPrevious;
          var sample=null;
          if(v!==null){
            st.flowPrevious=v;
            if(x!=null){
              var delta=v-x;
              if(name==='cmo')sample=delta;
              else if(isNum(b.volume)&&b.volume>=0&&v>=0){var flow=v*b.volume;if(isNum(flow))sample=delta===0?0:delta>0?flow:-flow;}
            }
          }
          var flows=T.valid(st,sample,len);if(!flows)return null;
          var upFlow=0,downFlow=0;
          for(var flow of flows){if(flow>0)upFlow+=flow;else downFlow-=flow;}
          var totalFlow=upFlow+downFlow;
          return totalFlow>0&&isNum(totalFlow)?100*(name==='mfi'?upFlow:(upFlow-downFlow))/totalFlow:null;
        }
        case 'rsi': {
          v=num(a(0,'source'));len=a(1,'length');
          // A gap is not an observation. Keep the previous price until
          // the next valid update and advance both Wilder averages together.
          if(v==null)return null;
          x=st.p;st.p=v;
          if(x==null)return null;
          var u=T.ema(T.sub(st,'u'),Math.max(v-x,0),len,1/len);
          var dn=T.ema(T.sub(st,'d'),Math.max(x-v,0),len,1/len);
          return u==null||dn==null?null:dn===0?100:100-100/(1+u/dn);
        }
        case 'tr': return trueRange(c? a(0,'handle_na',false)===true:false);
        case 'atr': len = a(0, 'length'); return T.ema(st, trueRange(true), len, 1 / len);
        case 'crossover': case 'crossunder': case 'cross': {
          // measured against the last candle where both had a value; ta.cross needs a side to come from
          x = num(a(0,'source1')); y = num(a(1,'source2'));
          if (x == null || y == null) return false;
          var side = x > y ? 1 : x < y ? -1 : 0, was = st.side, from = st.from || 0;
          st.side = side; if (side) st.from = side;
          if (name === 'cross') return side !== 0 && from === -side;
          return was !== undefined && (name === 'crossover' ? side > 0 && was <= 0 : side < 0 && was >= 0);
        }
        case 'dmi': {var dl=windowLength(a(0,'diLength')),al=windowLength(a(1,'adxSmoothing'));if(!bar)return [null,null,null];var upMove=b.high-B[bar-1].high,downMove=B[bar-1].low-b.low;var tr=T.ema(T.sub(st,'tr'),trueRange(true),dl,1/dl),plus=T.ema(T.sub(st,'plus'),upMove>downMove&&upMove>0?upMove:0,dl,1/dl),minus=T.ema(T.sub(st,'minus'),downMove>upMove&&downMove>0?downMove:0,dl,1/dl);if(tr==null||plus==null||minus==null)return [null,null,null];var pd=tr?100*plus/tr:0,md=tr?100*minus/tr:0,dx=pd+md?100*Math.abs(pd-md)/(pd+md):0;return [pd,md,T.ema(T.sub(st,'adx'),dx,al,1/al)];}
        case 'macd': { v = num(a(0, 'source')); var f = T.ema(T.sub(st, 'f'), v, a(1, 'fastlen')), sl = T.ema(T.sub(st, 's'), v, a(2, 'slowlen')), mc = f == null || sl == null ? null : f - sl, sg = mc == null ? null : T.ema(T.sub(st, 'g'), mc, a(3, 'siglen')); return [mc, sg, mc == null || sg == null ? null : mc - sg]; }
        case 'bb': case 'bbw': {
          v = num(a(0, 'series')); len = a(1, 'length');
          var mult = num(a(2, 'mult', 2)), window = T.valid(st, v, len);
          if (!window || mult === null) return name === 'bb' ? [null, null, null] : null;
          var mean = 0, m2 = 0;
          for (var k = 0; k < window.length; k++) {
            var delta = window[k] - mean;
            mean += delta / (k + 1);
            m2 += delta * (window[k] - mean);
          }
          var spread = mult * Math.sqrt(Math.max(0, m2 / len));
          // The Pine function returns a ratio, not the percentage displayed by the chart study.
          return name === 'bbw' ? (mean === 0 ? null : 2 * spread / mean) : [mean, mean + spread, mean - spread];
        }
        case 'wpr': {
          len=a(0,'length');
          var hi=T.extreme(T.sub(st,'hi'),b.high,len,true,false);
          var lo=T.extreme(T.sub(st,'lo'),b.low,len,false,false);
          return hi===null||lo===null||hi===lo?null:-100*(hi-b.close)/(hi-lo);
        }
        case 'stoch': {
          v=num(a(0,'source'));
          len=a(3,c.named.period!==undefined?'period':'length');
          // Use the same sparse history as ta.highest and ta.lowest.
          // Math.min/max would silently turn a missing range bound into zero.
          var hi=T.extreme(T.sub(st,'h'),num(a(1,c.named.peak!==undefined?'peak':'high')),len,true,false);
          var lo=T.extreme(T.sub(st,'l'),num(a(2,c.named.valley!==undefined?'valley':'low')),len,false,false);
          if(v==null||hi==null||lo==null)return null;
          return hi>lo?100*(v-lo)/(hi-lo):null;
        }
        case 'cci': {
          v=num(a(0,'source'));len=a(1,'length');
          if(v==null){windowLength(len);return null;}
          var q6=T.valid(st,v,len);
          if(!q6)return null;
          var m6=q6.reduce((sum,z)=>sum+z,0)/len;
          var d6=q6.reduce((sum,z)=>sum+Math.abs(z-m6),0)/len;
          return d6?(v-m6)/(.015*d6):null;
        }
        case 'cum': v = num(a(0,'source')); st.s = (st.s || 0) + (v || 0); return st.s;
        case 'barssince': if (a(0)) st.c = 0; else if (st.c != null) st.c++; return st.c == null ? null : st.c;
        case 'valuewhen': {
          // Sample on the event, but evaluate the source on every invocation so
          // nested series (change, SMA, etc.) retain their own bar history.
          var matched = a(0), sample = a(1), occ = a(2, 'occurrence', 0), L2 = st.l || (st.l = []);
          if (matched) { L2.unshift(sample); if (L2.length > 50) L2.pop(); }
          return L2[occ] === undefined ? (typeof sample === 'boolean' && c && c.pineVersion >= 6 ? false : null) : L2[occ];
        }
        case 'vwap': {
          // Explicit anchors may span sessions. Wait for the first reset before accumulating.
          var anchored = c && (c.args.length > 1 || c.named.anchor !== undefined);
          var bands = c && (c.args.length > 2 || c.named.stdev_mult !== undefined);
          if (bands && !anchored) throw fail('VWAP bands require an anchor', node.ln);
          v = c ? num(a(0,'source')) : (b.high + b.low + b.close) / 3;
          var sessionDay = anchored ? null : dayKey(b.time);
          var reset = anchored ? a(1,'anchor') : sessionDay !== st.day;
          var mult = bands ? num(a(2,'stdev_mult')) : null;
          if (reset) {
            st.day = sessionDay;
            st.weight = 0; st.mean = 0; st.m2 = 0;
          }
          // Weighted online variance avoids subtracting two large squared prices.
          if (st.weight !== undefined && v !== null && isNum(b.volume) && b.volume > 0) {
            var diff = v - st.mean;
            st.weight += b.volume;
            st.mean += diff * (b.volume / st.weight);
            st.m2 += b.volume * diff * (v - st.mean);
          }
          var avg = st.weight > 0 ? st.mean : null;
          if (!bands) return avg;
          if (avg === null || mult === null) return [avg, null, null];
          var spread = mult * Math.sqrt(Math.max(0, st.m2 / st.weight));
          return [avg, avg + spread, avg - spread];
        }
        case 'supertrend': { var fac = a(0, 'factor'); len = a(1, 'atrPeriod'); var atr = T.ema(T.sub(st, 'a'), trueRange(true), len, 1 / len); if (atr == null) return [null, 1]; var mid = (b.high + b.low) / 2, ub = mid + fac * atr, lb = mid - fac * atr, pc = bar ? B[bar - 1].close : b.close; if (st.ub != null) { ub = ub < st.ub || pc > st.ub ? ub : st.ub; lb = lb > st.lb || pc < st.lb ? lb : st.lb; } var dir = st.dir == null ? 1 : st.dir === 1 ? (b.close > ub ? -1 : 1) : (b.close < lb ? 1 : -1); st.ub = ub; st.lb = lb; st.dir = dir; return [dir === -1 ? lb : ub, dir]; }
        case 'pivothigh': case 'pivotlow': {
          var explicit=optionalSource(c,['leftbars','rightbars'],name);
          var left=a(explicit?1:0,'leftbars'),right=a(explicit?2:1,'rightbars');
          if(opts.openScripts){if(left==null||right==null)return null;left=Math.trunc(left);right=Math.trunc(right);}
          if(!Number.isInteger(left)||left<0||!Number.isInteger(right)||right<0)throw fail('Pivot strengths must be non-negative integers',node.ln);
          var width=chargeWindow(left+right+1), highPivot=name==='pivothigh';
          var samples=T.pushHistory(st,explicit?num(a(0,'source')):highPivot?b.high:b.low);
          if(samples.length<width)return null;
          var pivot=samples[(st.historyNext-right-1+5001)%5001];
          if(pivot===null)return null;
          for(var i=0;i<width;i++){
            if(i===left)continue;
            var point=samples[(st.historyNext-width+i+5001)%5001];
            // Equal older pivots can be superseded; equal newer ones cannot.
            if(point===null||(highPivot?point>pivot:point<pivot)||(i>left&&point===pivot))return null;
          }
          return pivot;
        }
        case 'linreg': { len = a(1, 'length'); var off = a(2, 'offset', 0), q8 = T.win(st, num(a(0, 'source')), len, fixedLength(1)); if (q8.length < len || q8.some(function (z) { return z == null; })) return null; var sx = 0, sy = 0, sxy = 0, sxx = 0; for (var u2 = 0; u2 < len; u2++) { sx += u2; sy += q8[u2]; sxy += u2 * q8[u2]; sxx += u2 * u2; } var slope = (len * sxy - sx * sy) / (len * sxx - sx * sx || 1), ic = (sy - slope * sx) / len; return ic + slope * (len - 1 - off); }
      }
      switch(name){
        case 'obv':case 'accdist':case 'pvt':case 'nvi':case 'pvi':case 'iii':case 'wvad':case 'wad':return volumeStudy(name,bar);
        case 'max':case 'min':v=num(a(0,'source'));if(v!==null)st.edge=st.edge==null?v:Math[name](st.edge,v);return st.edge??null;
        case 'tsi':{
          v=num(a(0,'source'));var short=a(1,'short_length'),long=a(2,'long_length');
          if(v===null)return null;
          x=st.p;st.p=v;
          if(x==null)return null;
          var top=T.ema(T.sub(st,'b'),T.ema(T.sub(st,'a'),v-x,long),short),under=T.ema(T.sub(st,'d'),T.ema(T.sub(st,'c'),Math.abs(v-x),long),short);
          return under?top/under:null;
        }
        case 'sar':{
          var start=num(a(0,'start')),inc=num(a(1,'inc')),cap=num(a(2,'max'));if(start===null||inc===null||cap===null)return null;
          if(bar<1)return null;var p1=B[bar-1],p2=B[bar-2],turn=false;
          if(st.sar==null){st.up=b.close>p1.close;st.far=st.up?b.high:b.low;st.sar=st.up?p1.low:p1.high;st.acc=start;turn=true;}
          var out1=st.sar+st.acc*(st.far-st.sar);
          if(st.up&&out1>b.low){turn=true;st.up=false;out1=Math.max(b.high,st.far);st.far=b.low;st.acc=start;}
          else if(!st.up&&out1<b.high){turn=true;st.up=true;out1=Math.min(b.low,st.far);st.far=b.high;st.acc=start;}
          if(!turn){if(st.up?b.high>st.far:b.low<st.far){st.far=st.up?b.high:b.low;st.acc=Math.min(st.acc+inc,cap);}}
          out1=st.up?Math.min(out1,p1.low,p2?p2.low:Infinity):Math.max(out1,p1.high,p2?p2.high:-Infinity);
          return st.sar=out1;
        }
        case 'pivot_point_levels':{
          var type=a(0,'type'),anchor=!!a(1,'anchor'),developing=a(2,'developing',false)===true,run1=st.run;
          if(type==='Woodie'&&developing)throw fail('Woodie pivots depend on the opening price. Set developing=false in ta.pivot_point_levels',node.ln);
          if(anchor||!run1){if(run1&&anchor)st.done=run1;st.run=run1={o:b.open,h:b.high,l:b.low,c:b.close};st.open=b.open;}
          else{run1.h=Math.max(run1.h,b.high);run1.l=Math.min(run1.l,b.low);run1.c=b.close;}
          var src=developing?run1:st.done,L=new Array(11).fill(null);if(!src)return {collection:'array',v:L};
          var H=src.h,W=src.l,C=src.c,O=src.o,R=H-W,P=(H+W+C)/3;
          if(type==='Traditional')L=[P,2*P-W,2*P-H,P+R,P-R,2*P+H-2*W,2*P-(2*H-W),3*P+H-3*W,3*P-(3*H-W),4*P+H-4*W,4*P-(4*H-W)];
          else if(type==='Fibonacci')L=[P,P+.382*R,P-.382*R,P+.618*R,P-.618*R,P+R,P-R,null,null,null,null];
          else if(type==='Classic')L=[P,2*P-W,2*P-H,P+R,P-R,P+2*R,P-2*R,P+3*R,P-3*R,null,null];
          else if(type==='Camarilla'){var r5=W?H/W*C:null;L=[P,C+1.1*R/12,C-1.1*R/12,C+1.1*R/6,C-1.1*R/6,C+1.1*R/4,C-1.1*R/4,C+1.1*R/2,C-1.1*R/2,r5,r5===null?null:2*C-r5];}
          else if(type==='Woodie'){P=(H+W+2*st.open)/4;var r3=H+2*(P-W),s3=W-2*(H-P);L=[P,2*P-W,2*P-H,P+R,P-R,r3,s3,r3+R,s3-R,null,null];}
          else if(type==='DM'){var X=O===C?H+W+2*C:C>O?2*H+W+C:2*W+H+C;L=[X/4,X/2-W,X/2-H,null,null,null,null,null,null,null,null];}
          else throw fail('Unknown pivot type '+type,node.ln);
          return {collection:'array',v:L};
        }
      }
      throw fail('ta.' + name + ' is not supported', node.ln);
    }
    function color(name, c, env, node) {
      if (name === 'color.new') return withAlpha(arg(c, 0, 'color', env), arg(c, 1, 'transp', env, 0));
      if (name === 'color.rgb') { var h = '#' + [0, 1, 2].map(function (i) { return ('0' + Math.max(0, Math.min(255, Math.round(arg(c, i, null, env, 0)))).toString(16)).slice(-2); }).join(''); return withAlpha(h, arg(c, 3, 'transp', env, 0)); }
      var parts=v=>{var q=/^#([0-9a-f]{6})([0-9a-f]{2})?$/i.exec(v||''),w=/^rgba?\(([^)]*)\)$/i.exec(v||'');if(q){var u=parseInt(q[1],16);return [u>>16&255,u>>8&255,u&255,q[2]?100-parseInt(q[2],16)/2.55:0];}if(w){var z=w[1].split(',').map(Number);return [z[0],z[1],z[2],z[3]==null?0:100-z[3]*100];}return null;};
      if(name==='color.from_gradient'){
        var gv=num(arg(c,0,'value',env)),lo=num(arg(c,1,'bottom_value',env)),hi=num(arg(c,2,'top_value',env)),c1=parts(arg(c,3,'bottom_color',env)),c2=parts(arg(c,4,'top_color',env));
        if(gv===null||lo===null||hi===null||!c1||!c2)return null;
        var part=hi===lo?1:Math.max(0,Math.min(1,(gv-lo)/(hi-lo))),mix=c1.map((q,i)=>q+(c2[i]-q)*part);
        return withAlpha('#'+mix.slice(0,3).map(q=>Math.round(q).toString(16).padStart(2,'0')).join(''),mix[3]);
      }
      if(/^color\.[rgbt]$/.test(name)){var ch=parts(arg(c,0,'color',env));return ch?Math.round(ch['rgbt'.indexOf(name[6])]):null;}
      throw fail(name + ' is not supported', node.ln);
    }
    function lookup(name, env, node) {
      for (var e = env; e; e = e.up){var near=e.v[name];if(near!==undefined||name in e.v)return near;} // the maps have no prototype
      if(node.libraryConstant)return node.libraryConstant.value;
      var top=G[name];if(top!==undefined)return top.v;
      if(name.includes('.')){var parts=name.split('.'),root=parts.shift(),obj;if(enums[root]&&parts.length===1&&Object.prototype.hasOwnProperty.call(enums[root],parts[0]))return enums[root][parts[0]];for(var e=env;e;e=e.up)if(Object.prototype.hasOwnProperty.call(e.v,root)){obj=e.v[root];break;}if(obj===undefined&&Object.prototype.hasOwnProperty.call(G,root))obj=G[root].v;if(obj&&obj.udt){for(var field of parts){if(!obj||!obj.udt||!Object.prototype.hasOwnProperty.call(obj.fields,field))throw fail('Unknown object field '+field,node.ln);obj=obj.fields[field];}return obj;}}
      if(/^(line|box|label)\.all$/.test(name)&&drawings[name.split('.')[0]])return {collection:'array',v:drawings[name.split('.')[0]].slice()};
      var s = src0(name); if (s !== undefined) return s;
      if (name.indexOf('color.') === 0 && COLORS[name.slice(6)]) return COLORS[name.slice(6)];
      if (name === 'ta.tr') return trueRange(false); if (name === 'ta.vwap' || name === 'vwap') return ta('vwap', null, env, node);
      if (name === 'math.pi') return Math.PI; if (name === 'math.e') return Math.E;
      if(name==='order.ascending'||name==='order.descending')return name;
      if(['strategy.commission.percent','strategy.commission.cash_per_contract','strategy.commission.cash_per_order'].includes(name))return name;if(name.startsWith('timeframe.')){
        if(name==='timeframe.period'){
          var old=(node.pineVersion??(BR.v6?6:5))<6;
          return old&&chartMultiplier===1&&chartFrameFlags.isdwm?chartUnit:String(chartMultiplier)+chartUnit;
        }
        if(name==='timeframe.multiplier')return chartMultiplier;
        var flag=name.slice(10);if(Object.hasOwn(chartFrameFlags,flag))return chartFrameFlags[flag];
      } if(name==='syminfo.pointvalue'){if(!isNum(opts.pointValue)||opts.pointValue<=0)throw fail('Set the instrument contract point value before running this script',node.ln);return opts.pointValue;} if (name === 'syminfo.mintick') return MT; if (name.indexOf('strategy.') === 0 && BR.on) { var sv = stratVar(name); if (sv !== undefined) return sv;
        if(opts.openScripts&&!/^strategy\.(?:cash|fixed|percent_of_equity|long|short|direction\.(?:all|long|short)|oca\.(?:cancel|none|reduce)|commission\.\w+)$/.test(name))throw fail('Unknown name "'+name+'"',node.ln); }
      if(name.startsWith('syminfo.')){var known=symbolName(name);if(known!==undefined)return known;}
      if (/^(plot|shape|location|size|hline|display|format|scale|position|extend|xloc|yloc|line|label|text|barmerge|timeframe|syminfo|session|currency|order|alert|strategy|input|tile)\./.test(name)&&!/^(session\.is|line\.all$|label\.all$|table\.all$|timeframe\.main_period$)/.test(name)){if(opts.openScripts)oddConstant(name);return name;}
      if(name.startsWith('barstate.')){var bs=barState(name,bar);if(bs!==undefined)return bs;}
      var more=moreName(name,node);if(more!==undefined)return more;
      if(opts.openScripts&&name.includes('.')){ // a field of an object that is na here
        var first=name.split('.')[0],held;for(var up=env;up&&held===undefined;up=up.up)if(Object.prototype.hasOwnProperty.call(up.v,first))held=up.v[first];
        if(held===undefined&&Object.prototype.hasOwnProperty.call(G,first))held=G[first].v;
        if(held===null){noteOnce('nafield','The script reads '+name+' while '+first+' is na on some candles; those reads give na.');return null;}
      }
      throw fail('Unknown name "' + name + '"', node.ln);
    }
    // ── the rest of the published reference (22 Dec 2026, owner: every script from TradingView runs) ─────────────────────────────────
    var pineVer=versionMatch?+versionMatch[1]:/^\s*indicator\s*\(/m.test(code)?5:1, declared=null, noted=Object.create(null);
    // A mistyped option (size.hug) falls back to the default: say so, with the nearest real name.
    var CONSTS={size:'huge large normal small tiny auto',plot:'style_area style_areabr style_circles style_columns style_cross style_histogram style_line style_linebr style_stepline style_steplinebr style_stepline_diamond linestyle_solid linestyle_dashed linestyle_dotted',
      shape:'arrowdown arrowup circle cross diamond flag labeldown labelup square triangledown triangleup xcross',location:'abovebar absolute belowbar bottom top',extend:'both left none right',xloc:'bar_index bar_time',yloc:'price abovebar belowbar',
      label:'style_none style_xcross style_cross style_triangleup style_triangledown style_flag style_circle style_arrowup style_arrowdown style_label_up style_label_down style_label_left style_label_right style_label_lower_left style_label_lower_right style_label_upper_left style_label_upper_right style_label_center style_square style_diamond style_text_outline',
      text:'align_left align_center align_right align_top align_bottom format_bold format_italic format_none wrap_auto wrap_none',position:'bottom_center bottom_left bottom_right middle_center middle_left middle_right top_center top_left top_right',
      display:'all data_window none pane pine_screener price_scale status_line',line:'style_arrow_both style_arrow_left style_arrow_right style_dashed style_dotted style_solid',format:'inherit mintick percent price volume',
      alert:'freq_all freq_once_per_bar freq_once_per_bar_close',session:'regular extended',scale:'left none right',order:'descending ascending',barmerge:'gaps_off gaps_on lookahead_off lookahead_on',hline:'style_solid style_dotted style_dashed'};
    Object.keys(CONSTS).forEach(k=>{CONSTS[k]=CONSTS[k].split(' ');});
    var plainNames=Object.create(null);
    function oddConstant(name){
      if(plainNames[name])return;plainNames[name]=1;
      var at=name.indexOf('.'),list=CONSTS[name.slice(0,at)],own=name.slice(at+1);if(!list||list.includes(own))return;
      var same=q=>{var n=0;while(n<own.length&&q[n]===own[n])n++;return n;},best=list.slice().sort((p,q)=>same(q)-same(p))[0];
      noteOnce('const'+name,name+' is not a Pine name, so the default is used.'+(same(best)>2?' Did you mean '+name.slice(0,at+1)+best+'?':''));
    }
    function noteOnce(k,text){if(!noted[k]){noted[k]=1;out.notes.push(text);}}
    var dayKey=t=>{if(dayOpens)return bucketStart(t,{sec:86400});var q=localParts(t*1000,opts.timezone||'UTC');return q.year*400+q.month*32+q.day;};
    // cumulative volume studies depend on every candle up to this one, whichever branch asks for them
    var volumeRuns=Object.create(null),volumeChecked=false;
    function volumeStudy(name,at){
      if(name!=='wad'&&!volumeChecked){
        volumeChecked=true;
        if(!B.some(b=>b.volume>0))noteOnce('volume','This feed reports no positive volume. Volume studies may be flat or unavailable.');
      }
      var q=volumeRuns[name]||(volumeRuns[name]=[]);
      for(var i=Math.min(q.length,at);i<=at;i++){
        var b=B[i],p=i?B[i-1]:null,v=b.volume||0,last=i?q[i-1]:0,span=b.high-b.low,d=p?b.close-p.close:0,x;
        switch(name){
          case 'obv':x=last+Math.sign(d)*v;break;
          case 'accdist':x=last+(span?(2*b.close-b.low-b.high)/span*v:0);break;
          case 'pvt':x=last+(p&&p.close?d/p.close*v:0);break;
          case 'nvi':x=!p?1:p.close===0||b.close===0?last:v<(p.volume||0)?last+d/p.close*last:last;break;
          case 'pvi':x=!p?1:p.close===0||b.close===0?last:v>(p.volume||0)?last+d/p.close*last:last;break;
          case 'iii':x=span&&v?(2*b.close-b.high-b.low)/(span*v):null;break;
          case 'wvad':x=span?(b.close-b.open)/span*v:null;break;
          case 'wad':x=last+(!p?0:d>0?b.close-Math.min(p.close,b.low):d<0?b.close-Math.max(p.close,b.high):0);break;
        }
        q[i]=x;
      }
      return q[at];
    }
    var info=opts.syminfo||{},tickComponents;
    function symbolTickComponents(){
      // Keep exchange units when known. A tick alone only determines the ratio.
      var move=info.minmove,scale=info.pricescale;
      if(Number.isSafeInteger(move)&&move>0&&Number.isSafeInteger(scale)&&scale>0&&move/scale===MT)
        return {minmove:move,pricescale:scale};
      scale=Math.round(1/MT);
      if(Number.isSafeInteger(scale)&&scale>0&&1/scale===MT)return {minmove:1,pricescale:scale};
      for(scale=1;scale<=1e15;scale*=10){
        move=Math.round(MT*scale);
        if(!Number.isSafeInteger(move))break;
        if(move>0&&move/scale===MT){
          var a=move,b=scale;
          while(b){var rem=a%b;a=b;b=rem;}
          return {minmove:move/a,pricescale:scale/a};
        }
      }
      return {minmove:null,pricescale:null};
    }
    function moreName(name,node){
      var b=B[bar],m;
      if(/^ta\.(obv|accdist|pvt|nvi|pvi|iii|wvad|wad)$/.test(name))return volumeStudy(name.slice(3),bar);
      switch(name){
        case 'bid':case 'ask':noteOnce('bidask','bid and ask need price ticks, which are not loaded here; they read na.');return null;
        case 'math.phi':return 1.618033988749895;case 'math.rphi':return 0.618033988749895;
        case 'chart.fg_color':return '#d1d4dc';case 'chart.bg_color':return '#131722';
        case 'chart.left_visible_bar_time':return B[0].time*1000;case 'chart.right_visible_bar_time':return B[n-1].time*1000;
        case 'chart.is_standard':return true;
        case 'chart.is_heikinashi':case 'chart.is_kagi':case 'chart.is_linebreak':case 'chart.is_pnf':case 'chart.is_range':case 'chart.is_renko':return false;
        case 'time_close':return (b.end||periodClose(b.time,{sec:baseSec}))*1000;case 'last_bar_index':return n-1;case 'last_bar_time':return B[n-1].time*1000;
        case 'timenow':return (B[n-1].time+baseSec)*1000;
        case 'time_tradingday':if(dayOpens)return Math.floor((b.time+newYork(b.time)+(24-dayOpens)*3600)/86400)*86400000;return Math.floor(b.time/86400)*86400000;
        case 'timeframe.main_period':return mainPeriod;
        case 'session.ismarket':return true;case 'session.ispremarket':case 'session.ispostmarket':return false;
        case 'session.isfirstbar':case 'session.isfirstbar_regular':return bar===0||dayKey(b.time)!==dayKey(B[bar-1].time);
        case 'session.islastbar':case 'session.islastbar_regular':return dayKey(b.time+baseSec)!==dayKey(b.time);
        case 'polyline.all':return {collection:'array',v:drawings.polyline.slice()};case 'linefill.all':return {collection:'array',v:drawings.linefill.slice()};
        case 'aggressor.buy':return 1;case 'aggressor.sell':return 2;case 'aggressor_side':noteOnce('aggressor','Who is buying or selling is not known here (it needs single ticks), so aggressor_side reads na.');return null;
        case 'table.all':return {collection:'array',v:drawings.table.slice()};
      }
      if((m=/^dayofweek\.(\w+)$/.exec(name))){var wd=['sunday','monday','tuesday','wednesday','thursday','friday','saturday'].indexOf(m[1]);if(wd>=0)return wd+1;}
      if(/^(font|chart|adjustment|settlement_as_close|backadjustment|earnings|dividends|splits)\./.test(name))return name;
      if(!opts.strictNames){
        // versions 1 to 4 wrote many names without their namespace
        if(pineVer<5&&/^(?:sma|ema|tr|obv|accdist|pvt|nvi|pvi|iii|wvad|wad)$/.test(name)&&name!=='sma'&&name!=='ema')return name==='tr'?trueRange(false):volumeStudy(name,bar);
        if(pineVer<5){
          var sym={tickerid:'syminfo.tickerid',ticker:'syminfo.ticker',period:'timeframe.period',interval:'timeframe.multiplier',isintraday:'timeframe.isintraday',isdaily:'timeframe.isdaily',isweekly:'timeframe.isweekly',ismonthly:'timeframe.ismonthly',isdwm:'timeframe.isdwm',n:'bar_index'}[name];
          if(sym)return lookup(sym,null,node);
          if(Object.hasOwn(COLORS,name))return COLORS[name];
          if(/^(line|linebr|stepline|histogram|cross|circles|area|areabr|columns)$/.test(name))return 'plot.style_'+name;
          if(/^(dotted|dashed|solid)$/.test(name))return 'hline.style_'+name;
          if(/^(integer|float|bool|string|symbol|resolution|session|source|color|monday|tuesday|wednesday|thursday|friday|saturday|sunday)$/.test(name)){var wk=['sunday','monday','tuesday','wednesday','thursday','friday','saturday'].indexOf(name);return wk>=0?wk+1:name;}
        }
        // version 1 and 2 scripts read their own variable before it is declared; the first candle sees na
        if(pineVer<3){
          if(!declared){declared=new Set();(function walk(list){for(var q of list||[]){if(q.k==='decl')declared.add(q.name);if(q.k==='tup')q.names.forEach(z=>declared.add(z));if(q.body)walk(q.body);}})(prog);}
          if(declared.has(name))return null;
        }
      }
      return undefined;
    }
    var SYM_DEFAULT={ticker:'CHART',tickerid:'CHART',prefix:'',root:'CHART',currency:'USD',basecurrency:'',description:'Chart symbol',type:'cfd',timezone:'Etc/UTC',session:'24x7',country:'',sector:'',industry:'',volumetype:'tick'};
    function symbolName(name){
      var k=name.slice(8);
      if(k==='pricescale'||k==='minmove'){
        if(!tickComponents)tickComponents=symbolTickComponents();
        return tickComponents[k];
      }
      if(k==='mincontract')return opts.quantityStep||null;
      if(k==='main_tickerid')return info.main_tickerid??info.tickerid??SYM_DEFAULT.tickerid;
      if(Object.hasOwn(info,k))return info[k];
      if(opts.openScripts&&/^(?:target_price|recommendations|employees|shareholders|shares_outstanding|expiration_date|current_contract|isin)/.test(k)){noteOnce('facts','No company or economic figures are available here, so '+name+' reads na.');return null;}
      return opts.syminfo&&Object.hasOwn(SYM_DEFAULT,k)?SYM_DEFAULT[k]:undefined;
    }
    // an input the member can change without touching the code (15 Dec 2026): a number or a switch is listed in out.inputs (its title is its
    // key) and takes the value of opts.inputs[key] when one is given (an int is rounded, both kept inside minval / maxval)
    const pineInputPrices=['open','high','low','close','hl2','hlc3','ohlc4'];
    // Keep storage keys independent of display names, including duplicate titles.
    function inputCaption(title,name,key){
      if(typeof title==='string'&&!title.trim())return {bare:true,...(name?{label:name}:{})};
      const label=typeof title==='string'?title:name;
      return label&&label!==key?{label:label.slice(0,256)}:{};
    }
    function inputActivity(f,c,a,index=-1){
      if(!c.named.active&&!(index>=0&&c.args[index]))return {};
      const active=a(index,'active');
      if(typeof active!=='boolean')throw fail(f+' active requires a bool value',c.ln);
      return {active};
    }
    function inputLayout(a,meta){
      const tip=a(meta,'tooltip',null),line=a(meta+1,'inline',null),grp=a(meta+2,'group',null);
      return {...(typeof line==='string'&&line?{line:line.slice(0,60)}:{}),...(typeof grp==='string'&&grp.trim()?{group:grp.trim().slice(0,60)}:{}),...(typeof tip==='string'&&tip.trim()?{tip:tip.trim().slice(0,300)}:{})};
    }
    function enumInput(c,a){
      const def=a(0,'defval'),set=enums[def?.enumType];
      if(!set||set[def.name]!==def)throw fail('input.enum requires an enum member as its default',c.ln);
      if(!c._ek){
        const title=a(1,'title',null);
        const members=a(2,'options',Object.values(set));
        if(!Array.isArray(members)||!members.includes(def)||members.some(m=>!m||set[m.name]!==m))
          throw fail('input.enum options must be members of the same enum and include the default',c.ln);
        let key=typeof title==='string'&&title?title.slice(0,40):'Input '+(out.inputs.length+1);
        while(out.inputs.some(q=>q.k===key))key+=' ';
        c._ek=key;
        c._choices=members;
        out.inputs.push({k:key,...inputCaption(title,c.inputName,key),...inputActivity('input.enum',c,a),
          ...inputLayout(a,3),kind:'string',def:def.title,options:members.map(m=>m.title)});
      }
      // Settings store titles. Only listed members can replace the default.
      const pick=opts.inputs;
      return pick&&Object.hasOwn(pick,c._ek)?c._choices.find(m=>m.title===pick[c._ek])||def:def;
    }
    function pineInput(f,c,a) {
      var def=a(0,'defval',null), kind=f.slice(6);
      if(f==='input')kind=typeof def==='boolean'?'bool':typeof def==='string'?'string':isNum(def)?(Number.isInteger(def)?'int':'float'):null;
      var when=kind==='time';if(kind==='price')kind='float';if(when)kind='int';
      var text=['string','session','timeframe','symbol','color'].includes(kind);
      var source=kind==='source';
      if(source){
        var node=c.named.defval||c.args[0],ref=node?.k==='name'&&node.v;
        if(!pineInputPrices.includes(ref))return def; // local custom source: no chart selector
        def=ref;
      }
      if(opts.openScripts){if(kind==='bool'&&(isNum(def)||def==null))def=!!def;if((kind==='int'||kind==='float')&&def==null)return def;}
      if(text&&typeof def!=='string'||kind==='bool'&&typeof def!=='boolean'||['int','float'].includes(kind)&&!isNum(def))
        throw fail('Invalid default value for '+f,c.ln);
      if(!text&&!source&&!['int','float','bool'].includes(kind))return def;
      if(c._ik==null){
        var ttl=a(1,'title',null),key=typeof ttl==='string'&&ttl?ttl.slice(0,40):(kind==='timeframe'&&c.inputName?c.inputName:'Input '+(out.inputs.length+1));
        while(out.inputs.some(q=>q.k===key))key+=' ';
        var opt=source?pineInputPrices:c.named.options?a(-1,'options'):(c.args[2]?.k==='tuple'?a(2):null);
        var acceptable=v=>text?typeof v==='string'&&v.length<=(opts.openScripts?4096:256):source?pineInputPrices.includes(v):isNum(v);
        if(opt!=null&&(!Array.isArray(opt)||opt.length<1||opt.length>(opts.openScripts?2000:64)||!opt.every(acceptable)||!opt.includes(def)))
          throw fail('Invalid choices for '+f+'; options must contain the default value',c.ln);
        if(kind==='session'){
          // A saved selection must not hide an invalid declaration.
          for(const hours of opt||[def])if(hours!=='')timeSession(hours,c.ln,c.pineVersion);
        }
        var numeric=f==='input.int'||f==='input.float',bounded=numeric&&opt==null;
        if(numeric&&opt!=null&&(c.named.minval||c.named.maxval||c.named.step))
          throw fail(f+' options cannot be combined with minval, maxval or step',c.ln);
        var mn=a(bounded?2:-1,'minval',null),mx=a(bounded?3:-1,'maxval',null),st=a(bounded?4:-1,'step',null);
        var meta=bounded?5:numeric||['string','timeframe','session'].includes(kind)&&f!=='input'?3:2;

        c._ik=key;
        c._input={k:key,kind,def,...inputActivity(f,c,a,numeric?meta+5:-1),...(when?{when:true}:{}),...inputCaption(ttl,c.inputName,key),...inputLayout(a,meta),min:isNum(mn)?mn:null,max:isNum(mx)?mx:null,step:isNum(st)&&st>0?st:null,...(opt?{options:[...opt]}:{})};
        out.inputs.push(c._input);
      }
      var it=c._input,vals=opts.inputs,ov=vals&&Object.hasOwn(vals,c._ik)?vals[c._ik]:undefined;
      if(kind==='timeframe'&&c.inputName&&opts.timeframeInputs&&Object.hasOwn(opts.timeframeInputs,c.inputName))ov=opts.timeframeInputs[c.inputName];
      if(source)return src0(it.options.includes(ov)?ov:def);
      if(kind==='bool')return typeof ov==='boolean'?ov:def;
      if(text){
        var v=typeof ov==='string'&&ov.length<=256&&(!it.options||it.options.includes(ov))?ov:def;
        if(kind==='symbol')symbolTexts.add(v);
        if(kind==='session'&&v!==''){
          // Clock-only edits retain the days encoded in the declaration.
          // A dropdown selection already represents a complete session.
          if(!it.options&&v!==def&&!v.includes(':')&&v!=='24x7'){
            const mask=def.match(/:[1-7]+$/);
            if(mask)v+=mask[0];
          }
          timeSession(v,c.ln,c.pineVersion);
        }
        if(kind==='color'&&!okCol(v))throw fail('Invalid input color',c.ln);
        if(kind==='timeframe'&&v!==''&&!(it.options&&it.options.includes(v))&&!/^(?:[1-9]\d{0,3}[ST]?|(?:[1-9]\d{0,2})?[DWM])$/.test(v))throw fail('Invalid Pine timeframe input',c.ln);
        return v;
      }
      if(!isNum(ov)||it.options&&!it.options.includes(ov))return def;
      if(kind==='int')ov=Math.round(ov);
      if(it.min!=null&&ov<it.min)ov=it.min;if(it.max!=null&&ov>it.max)ov=it.max;
      return ov;
    }
    const arrayChanges=new Set(['set','push','unshift','pop','shift','clear','insert','remove','concat','reverse','sort','fill']);
    var NEW_OF=new Map();function newOf(f){var k=NEW_OF.get(f);if(k===undefined){k=f.replace(/^(\w+\.new)_.*/,'$1');NEW_OF.set(f,k);}return k;}
    function arrayMember(value,enumName,ln){
      if(value!=null&&enumName!==undefined&&(value.enumType||null)!==enumName)
        throw fail('Array element must match the declared enum type',ln);
      return value;
    }
    function collection(f,c,a){
      const names=PINE_ARGS[newOf(f)];if(names&&c.k==='call'){const plain=a;a=(i,nm,d)=>plain(i,i>=0&&names[i]&&c.named[names[i]]!==undefined?names[i]:nm,d);}
      if(transient&&!realtimeCollectionUndo)throw fail('Historical fill recalculation cannot roll back collection objects',c.ln);
      const open=opts.openScripts===true,limit=open?100000:10000,integer=(v,min,max)=>{if(open&&Number.isFinite(v))v=Math.trunc(v);if(!Number.isInteger(v)||v<min||v>max)throw fail('Collection index or size out of bounds',c.ln);return v;};
      const scalar=v=>{if(v!==null&&!['number','string','boolean'].includes(typeof v)&&(updatesByBar||!(v&&(v.udt||v.enumType||v.drawing))))throw fail('Unsupported collection value',c.ln);return v;};
      const charge=n=>{steps+=n;if(steps>BUDGET)throw fail('The script takes too long to run',c.ln);};
      const kind=f.split('.')[0],op=f.split('.')[1];
      if(kind==='array'&&(op==='from'||/^new(?:_|$)/.test(op))){
        let v,enumName;
        if(op==='from'){
          v=c.args.map((_,i)=>scalar(a(i)));
          enumName=v.find(x=>x?.enumType)?.enumType??(v.some(x=>x!=null)?null:undefined);
          if(enumName)for(const value of v)arrayMember(value,enumName,c.ln);
        }else{
          const size=integer(a(0,'size',0)??(open?0:null),0,limit);
          const initial=scalar(a(1,'initial_value',op==='new_bool'&&c.pineVersion>=6?false:null));
          const type=c.f?.arrayElement;
          enumName=type?(enums[type]?type:null):initial?.enumType;
          v=Array(size).fill(arrayMember(initial,enumName,c.ln));
        }
        if(v.length>limit)throw fail('Collection size limit exceeded',c.ln);
        charge(v.length);
        return {collection:'array',v,enumName};
      }
      if(kind==='map'&&/^new(?:_|$)/.test(op)){
        const mapTypes=c.f?.mapTypes;
        const [key,value]=mapTypes||[];
        if(mapTypes&&mapTypes.length!==2)throw fail('Map requires two types for keys and values',c.ln);
        if(key&&!/^(int|float|bool|string|color)$/.test(key)&&!enums[key])
          throw fail('Map key type must be a fundamental type or enum',c.ln);
        const enumFor=type=>type?(enums[type]?type:null):undefined;
        return {collection:'map',v:new Map(),mapTypes,keyEnum:enumFor(key),valueEnum:enumFor(value)};
      }
      if(kind==='matrix'&&/^new(?:_|$)/.test(op)){let rows=integer(a(0,'rows',0)??(open?0:null),0,limit),cols=integer(a(1,'columns',0)??(open?0:null),0,limit);if(rows*cols>limit)throw fail('Matrix size limit exceeded',c.ln);charge(rows*cols);return {collection:'matrix',rows,cols,v:Array(rows*cols).fill(scalar(a(2,'initial_value',null)))};}
      const q=a(0,op==='covariance'||['put_all','sum','diff','mult'].includes(op)&&kind!=='array'?'id1':'id');
      if(open&&(q===null||q===undefined)){noteOnce('nolist','The script read '+(kind==='array'?'an array':'a '+kind)+' that is na on some candles; those reads give na.');return null;}
      if(!q||q.collection!==kind)throw fail('Expected '+kind+' reference',c.ln);
      if(q.sliceOf&&arrayChanges.has(op)){ // a slice is a window on its list: a change in one is a change in the other
        const own={collection:'array',v:q.v,enumName:q.enumName},owner=q.sliceOf,before=own.v.length,answer=collection(f,c,(i,nm,d)=>i===0?own:a(i,nm,d));
        delete owner.verifiedSearchStore;q.v=own.v;charge(before);return answer;
      }
      const v=q.v;
      const writesArray=kind==='array'&&arrayChanges.has(op);
      if(writesArray)delete q.verifiedSearchStore;
      if(realtimeCollectionUndo&&!realtimeCollectionUndo.has(q)){
        const mutates=kind==='array'?writesArray:
          kind==='map'?['put','remove','clear','put_all'].includes(op):['set','fill'].includes(op);
        if(mutates){
          charge((kind==='map'?v.size:v.length)+1);
          realtimeCollectionUndo.set(q,kind==='map'?new Map(v):v.slice());
        }
      }
      if(kind==='array'){
        const member=value=>arrayMember(scalar(value),q.enumName,c.ln);
        // Choose bounded numeric statistics and stable numeric rankings. An
        // array statistic ignores missing observations, unlike a bar window.
        function numbers(){
          charge(v.length);
          if(v.some(x=>x!==null&&!isNum(x)))throw fail('Numeric array required',c.ln);
          return v.filter(isNum);
        }
        function sortCost(){charge(Math.max(1,v.length)*Math.max(1,Math.ceil(Math.log2(v.length+1))));}
        if(op==='binary_search'||op==='binary_search_leftmost'||op==='binary_search_rightmost'){
          const value=a(1,'val'),field=a(2,'sort_field',null);
          if(value!==null&&!isNum(value))throw fail('Binary search needs a numeric target',c.ln);
          if(field!==null&&(typeof field!=='string'||!/^[A-Za-z_]\w*$/.test(field)))throw fail('Binary search needs a numeric UDT field name',c.ln);
          function key(entry){
            if(field===null)return entry;
            if(!entry?.udt||!Object.hasOwn(entry.fields,field))throw fail('Unknown binary search object field '+field,c.ln);
            return entry.fields[field];
          }
          if(field!==null||q.verifiedSearchStore!==v){
            // Linked objects can change without an array write. Only cache
            // verification on scalar storage, by identity (rollback restores
            // a different storage object).
            charge(v.length);
            let earlier=-Infinity;
            for(const item of v){
              const current=key(item);
              if(opts.openScripts&&isNum(current)&&current<earlier){noteOnce('unsorted','array.binary_search was used on a list that is not sorted, so its answer means little.');break;}
              if(!isNum(current)||current<earlier)throw fail('Binary search requires ascending finite numeric values',c.ln);
              earlier=current;
            }
            if(field===null)q.verifiedSearchStore=v;
          }
          if(value===null)return op==='binary_search'?-1:0;
          let lo=0,hi=v.length-1,match=-1;
          while(lo<=hi){
            charge(1);
            const mid=Math.floor((lo+hi)/2),current=key(v[mid]);
            if(current===value){
              if(op==='binary_search')return mid;
              match=mid;
              if(op==='binary_search_leftmost')hi=mid-1;else lo=mid+1;
            }else if(current<value)lo=mid+1;
            else hi=mid-1;
          }
          if(op==='binary_search')return -1;
          if(match>=0)return match;
          return op==='binary_search_leftmost'?Math.max(0,lo-1):lo;
        }
        if(op==='slice'){let first=a(1,'index_from'),end=a(2,'index_to');if(open){first??=0;end??=v.length;}const from=integer(first,0,v.length),to=integer(end,from,v.length);charge(to-from);
          const depth=(q.sliceDepth||0)+1;if(!open||depth>3)return {collection:'array',v:v.slice(from,to),enumName:q.enumName};
          let size=to-from;const part={collection:'array',enumName:q.enumName,sliceOf:q,sliceDepth:depth};
          Object.defineProperty(part,'v',{enumerable:true,configurable:true,get(){return q.v.slice(from,from+size);},set(next){const whole=q.v;whole.splice(from,size,...next);if(q.sliceOf)q.v=whole;size=next.length;}});
          return part;}
        if(op==='every'||op==='some'){charge(v.length);return op==='every'?(!open||v.length>0)&&v.every(Boolean):v.some(Boolean);}
        if(op==='join'){charge(v.length);var sep=a(1,'separator',',');return v.map(x=>x===null?'NaN':x&&x.title!==undefined?x.title:String(x)).join(sep==null?',':sep).slice(0,40960);}
        if(op==='standardize'||op==='percentrank'||op==='percentile_linear_interpolation'||op==='percentile_nearest_rank'){
          const set=numbers();
          if(op==='percentrank'){
            let at=a(1,'index');
            if(open)at=at===null?0:Math.trunc(at);
            // Index the original array, then compare only observed peers.
            if(!Number.isInteger(at)||at<0||at>=v.length||v[at]===null||set.length<2)return null;
            let rank=-1;
            for(const x of set)if(x<=v[at])rank++;
            return 100*rank/(set.length-1);
          }
          if(op==='standardize'){
            if(!set.length)return {collection:'array',v:[]};
            // Shift before averaging to retain small differences on a large
            // baseline. Normalize before squaring to avoid overflow.
            let origin=set[0],scale=0;
            for(const x of set)scale=Math.max(scale,Math.abs(x-origin));
            if(!Number.isFinite(scale)){
              origin=0;
              scale=set.reduce((m,x)=>Math.max(m,Math.abs(x)),0);
            }
            const unit=x=>(x-origin)/(scale||1);
            const mean=set.reduce((sum,x)=>sum+unit(x),0)/set.length;
            const dev=Math.sqrt(set.reduce((sum,x)=>sum+(unit(x)-mean)**2,0)/set.length);
            return {collection:'array',v:v.map(x=>x===null?null:dev?(unit(x)-mean)/dev:1)};
          }
          const pc=a(1,'percentage');
          if(pc===null)return null;
          if(!isNum(pc)||pc<0||pc>100)throw fail('Percentile must be a number from 0 to 100',c.ln);
          if(!set.length)return null;
          sortCost();set.sort((x,y)=>x-y);
          return sortedPercentile(set,pc,op==='percentile_nearest_rank');
        }
        if(op==='lastindexof'){
          charge(v.length);
          return v.lastIndexOf(member(a(1,'value')));
        }
        if(op==='fill'){
          const value=member(a(1,'value'));
          let first=a(2,'index_from',0),end=a(3,'index_to',v.length);
          if(open){first??=0;end??=v.length;}
          const from=integer(first,0,v.length),to=integer(end,open?0:from,v.length);
          if(to<=from)return null;
          charge(to-from);v.fill(value,from,to);
          return null;
        }
        if(op==='abs'){
          numbers();
          return {collection:'array',v:v.map(x=>x===null?null:Math.abs(x))};
        }
        if(op==='min'||op==='max'){
          const requested=a(1,'nth',0);
          if(!v.length)return null;
          if(open&&requested>=v.length)return null;
          const nth=integer(requested===null?0:requested,0,v.length-1);
          const available=numbers();
          if(!available.length)return null;
          const direction=op==='min'?1:-1;
          if(nth===0){
            let best=available[0];
            for(const item of available)if(direction*item<direction*best)best=item;
            return best;
          }
          // Rank a detached set, counting duplicates without reordering the
          // shared array. Once valid values are exhausted, missing elements
          // do not create a new rank past the opposite numeric extreme.
          sortCost();available.sort((a,b)=>direction*(a-b));
          return available[Math.min(nth,available.length-1)];
        }
        if(op==='variance'||op==='stdev'||op==='covariance'){
          const covariance=op==='covariance';
          const right=covariance?a(1,'id2'):q;
          let biased=a(covariance?2:1,'biased',true);if(open&&typeof biased!=='boolean')biased=!!biased;
          if(!right||right.collection!=='array'||typeof biased!=='boolean')throw fail('Array statistics require numeric arrays and a boolean biased flag',c.ln);
          if(v.length!==right.v.length)return null;
          charge(v.length*(covariance?2:1)+1);
          // Update centered moments online, avoiding sum(x*x)-sum(x)^2
          // cancellation. For covariance only pairs with both entries count.
          let n=0,firstX=0,firstY=0,meanX=0,meanY=0,moment=0;
          for(let i=0;i<v.length;i++){
            const left=v[i],other=right.v[i];
            if(left!==null&&!isNum(left)||other!==null&&!isNum(other))throw fail('Numeric array required',c.ln);
            if(left===null||other===null)continue;
            if(!n){firstX=left;firstY=other;}
            const x=left-firstX,y=other-firstY,dx=x-meanX,dy=y-meanY;
            n++;meanX+=dx/n;meanY+=dy/n;moment+=dx*(y-meanY);
          }
          const divisor=biased?n:n-1;
          if(divisor<=0)return null;
          const value=moment/divisor;
          return op==='stdev'?num(Math.sqrt(value)):num(value);
        }
        if(op==='median'||op==='mode'||op==='range'){
          const values=numbers();
          if(!values.length)return null;
          if(op==='range'){
            let low=values[0],high=low;
            for(const x of values){if(x<low)low=x;if(x>high)high=x;}
            return high-low;
          }
          if(op==='mode'){
            const counts=new Map();
            for(const x of values)counts.set(x,(counts.get(x)||0)+1);
            let best=null,frequency=0;
            for(const [x,count] of counts)if(count>frequency||(count===frequency&&x<best)){best=x;frequency=count;}
            return best;
          }
          sortCost();values.sort((x,y)=>x-y);
          const mid=Math.floor(values.length/2);
          return values.length%2?values[mid]:values[mid-1]/2+values[mid]/2;
        }
        if(op==='sort'||op==='sort_indices'){
          const order=a(1,'order','order.ascending');
          if(order!=='order.ascending'&&order!=='order.descending')throw fail('Invalid array sort order',c.ln);
          sortCost();
          const field=open?a(2,'sort_field',null):null,texts=open&&v.some(x=>typeof x==='string'),objects=open&&v.some(x=>x&&x.udt);
          if(!texts&&!objects)numbers();
          const dir=order==='order.ascending'?1:-1,valueOf=x=>{if(!x||!x.udt)return x;if(field===null)return Object.values(x.fields)[0];if(Number.isInteger(field)&&field>=0&&field<Object.keys(x.fields).length)return Object.values(x.fields)[field];if(!Object.hasOwn(x.fields,field))throw fail('Unknown sort field '+field,c.ln);return x.fields[field];};
          const keys=v.map(valueOf),less=(x,y)=>typeof x==='string'||typeof y==='string'?(String(x)<String(y)?-1:String(x)>String(y)?1:0):x-y;
          const indices=v.map((_,i)=>i);
          indices.sort((i,j)=>{
            const x=keys[i],y=keys[j];
            // Pine places missing values last ascending and first descending.
            return x===null?(y===null?i-j:dir):y===null?-dir:dir*less(x,y)||i-j;
          });
          if(op==='sort_indices')return {collection:'array',v:indices};
          const sorted=indices.map(i=>v[i]);
          for(let i=0;i<sorted.length;i++)v[i]=sorted[i];
          return null;
        }
        const ix=(insert=false)=>{
          const index=integer(a(1),c.pineVersion>=6?-v.length:0,v.length-(insert?0:1));
          return index<0?v.length+index:index;
        };
        if(open&&(op==='get'||op==='set')&&a(1)==null){noteOnce('naindex','A list was read at an index that is na on some candles; those reads give na.');return null;}
        switch(op){case 'size':return v.length;case 'get':return v[ix()];case 'set':v[ix()]=member(a(2));return null;case 'push':case 'unshift':if(v.length>=limit)throw fail('Array size limit exceeded',c.ln);if(op==='push')v.push(member(a(1)));else{charge(v.length);v.unshift(member(a(1)));}return null;case 'pop':case 'shift':if(!v.length)throw fail('Empty array',c.ln);if(op==='shift')charge(v.length);return op==='pop'?v.pop():v.shift();case 'clear':v.length=0;return null;case 'first':case 'last':if(!v.length)throw fail('Empty array',c.ln);return v[op==='first'?0:v.length-1];case 'insert':if(v.length>=limit)throw fail('Array size limit exceeded',c.ln);charge(v.length);if(open&&a(1)===null){v.push(member(a(2)));return null;}v.splice(ix(true),0,member(a(2)));return null;case 'remove':charge(v.length);return v.splice(ix(),1)[0];case 'copy':charge(v.length);return {collection:'array',v:v.slice(),enumName:q.enumName};case 'reverse':charge(v.length);v.reverse();return null;case 'concat':{const other=a(1);if(!other||other.collection!=='array')throw fail('Expected second array reference',c.ln);if((q.enumName||other.enumName)&&q.enumName!==other.enumName)throw fail('Array enum types must match',c.ln);const length=other.v.length;if(v.length+length>limit)throw fail('Array size limit exceeded',c.ln);charge(length);for(let i=0;i<length;i++)v.push(other.v[i]);return q;}case 'includes':case 'indexof':charge(v.length);return op==='includes'?v.includes(member(a(1))):v.indexOf(member(a(1)));case 'sum':case 'avg':{charge(v.length);if(v.some(x=>x!==null&&!isNum(x)))throw fail('Numeric array required',c.ln);const z=v.filter(isNum);if(!z.length)return null;const total=z.reduce((s,x)=>s+x,0);return op==='sum'?total:total/z.length;}}
      }
      if(kind==='map'){
        if(op==='copy'){
          charge(v.size);
          return {collection:'map',v:new Map(v),mapTypes:q.mapTypes,keyEnum:q.keyEnum,valueEnum:q.valueEnum};
        }
        if(op==='put_all'){
          const other=a(1,'id2');
          if(!other||other.collection!=='map')throw fail('Expected second map reference',c.ln);
          if((q.keyEnum||null)!==(other.keyEnum||null)||(q.valueEnum||null)!==(other.valueEnum||null))
            throw fail('Map enum types must match',c.ln);
          if(q.mapTypes&&other.mapTypes&&q.mapTypes.some((type,i)=>type!==other.mapTypes[i]))
            throw fail('Map key and value types must match',c.ln);
          charge(other.v.size*2);
          let total=v.size;
          for(const key of other.v.keys())if(!v.has(key))total++;
          if(total>limit)throw fail('Map size limit exceeded',c.ln);
          for(const [key,value] of other.v)v.set(key,value);
          return null;
        }
        const [keyType,valueType]=q.mapTypes||[];
        const version=c.pineVersion??(BR.v6?6:5);
        const missing=version>=6&&valueType==='bool'?false:null;
        const checked=(value,expected,role,type)=>{
          value=scalar(value);
          if(value!=null&&expected!==undefined&&(value.enumType||null)!==expected)
            throw fail('Map '+role+' must match its declared enum type',c.ln);
          if(type==='bool'&&version<6&&isNum(value))return value!==0;
          if((type==='bool'&&version>=6&&value===null)||
             (/^(int|float|string|bool|color)$/.test(type)&&!typeMatches(value,type)))
            throw fail('Map '+role+' requires type '+type,c.ln);
          return value;
        };
        const k=()=>checked(a(1,'key'),q.keyEnum,'key',keyType);
        switch(op){
          case 'size':return v.size;
          case 'contains':return v.has(k());
          case 'get':{const key=k();return v.has(key)?v.get(key):missing;}
          case 'put':{
            const key=k();
            if(!v.has(key)&&v.size>=limit)throw fail('Map size limit exceeded',c.ln);
            const value=checked(a(2,'value'),q.valueEnum,'value',valueType);
            const previous=v.has(key)?v.get(key):missing;
            v.set(key,value);
            return previous;
          }
          case 'remove':{const key=k(),old=v.has(key)?v.get(key):missing;v.delete(key);return old;}
          case 'clear':v.clear();return null;
          case 'keys':case 'values':
            charge(v.size);
            return {collection:'array',v:Array.from(v[op]()),enumName:op==='keys'?q.keyEnum:q.valueEnum};
        }
      }
      if(kind==='matrix'){
        if(op==='row'||op==='col'){
          const row=op==='row',n=integer(a(1,row?'row':'column'),0,(row?q.rows:q.cols)-1);
          charge(row?q.cols:q.rows);
          const values=row?v.slice(n*q.cols,(n+1)*q.cols):Array.from({length:q.rows},(_,i)=>v[i*q.cols+n]);
          return {collection:'array',v:values};
        }
        if(op==='transpose'){
          charge(v.length);
          const values=new Array(v.length);
          if(values.length)for(let i=0;i<q.rows;i++)for(let j=0;j<q.cols;j++)values[j*q.rows+i]=v[i*q.cols+j];
          return {collection:'matrix',rows:q.cols,cols:q.rows,v:values};
        }
        if(op==='sum'||op==='diff'){
          const right=a(1,'id2'),matrix=right&&right.collection==='matrix';
          if(matrix&&(right.rows!==q.rows||right.cols!==q.cols))throw fail('Matrix dimensions must match',c.ln);
          if(!matrix&&right!==null&&!isNum(right))throw fail('Expected a numeric matrix or scalar',c.ln);
          charge(v.length);
          const values=v.map((left,i)=>{
            const r=matrix?right.v[i]:right;
            if(left===null||r===null)return null;
            if(!isNum(left)||!isNum(r))throw fail('Numeric matrix required',c.ln);
            const value=op==='sum'?left+r:left-r;
            return isNum(value)?value:null;
          });
          return {collection:'matrix',rows:q.rows,cols:q.cols,v:values};
        }
        if(op==='mult'){
          const method=c.f.v!=='matrix.mult',keys=method?['id2']:['id1','id2'];
          if(c.args.length>keys.length||Object.keys(c.named).some(k=>!keys.includes(k)||c.args[keys.indexOf(k)]!==undefined))
            throw fail('Invalid or duplicate matrix.mult arguments',c.ln);
          const right=a(1,'id2'),otherKind=right?.collection;
          const array=otherKind==='array',matrix=otherKind==='matrix';
          if(!matrix&&!array&&right!==null&&!isNum(right))throw fail('Expected a numeric matrix, vector or scalar',c.ln);
          if(q.rows===0||q.cols===0||matrix&&(right.rows===0||right.cols===0))throw fail('Matrix multiplication requires nonempty matrix operands',c.ln);
          if((matrix||array)&&q.cols!==(array?right.v.length:right.rows))
            throw fail('Matrix columns must match the right-hand matrix rows or vector length',c.ln);
          const cols=matrix?right.cols:array?1:q.cols,count=q.rows*cols;
          if(count>limit)throw fail('Matrix multiplication result exceeds collection size limit',c.ln);
          // Charge the full dot-product cost before allocating the output.
          charge(count*(matrix||array?q.cols:1)+v.length+(matrix||array?right.v.length:0));
          const usable=x=>x===null||isNum(x);
          if(!v.every(usable)||((matrix||array)&&!right.v.every(usable)))throw fail('Numeric matrix and vector elements required',c.ln);
          let values;
          if(!matrix&&!array)values=v.map(x=>x===null||right===null?null:num(x*right));
          else{
            values=new Array(count);
            for(let i=0;i<q.rows;i++)for(let j=0;j<cols;j++){
              let sum=0;
              for(let k=0;k<q.cols;k++){
                const x=v[i*q.cols+k],y=right.v[k*cols+j];
                if(x===null||y===null){sum=null;break;}
                sum+=x*y;
              }
              values[i*cols+j]=num(sum);
            }
          }
          return array?{collection:'array',v:values}:{collection:'matrix',rows:q.rows,cols,v:values};
        }
        if(op==='trace'){
          if(q.rows!==q.cols)throw fail('Matrix trace requires a square matrix',c.ln);
          charge(q.rows);
          let sum=0;
          for(let i=0;i<q.rows;i++){
            const element=v[i*(q.cols+1)];
            if(element===null)return null;
            if(!isNum(element))throw fail('Numeric matrix required',c.ln);
            sum+=element;
          }
          return isNum(sum)?sum:null;
        }
        const row=i=>v.slice(i*q.cols,(i+1)*q.cols),grid=()=>Array.from({length:q.rows},(_,i)=>row(i)),make=g=>{const wide=g.length?g[0].length:0,all=[];for(let i=0;i<g.length;i++){const line=g[i];for(let j=0;j<line.length;j++)all.push(line[j]);}return {collection:'matrix',rows:g.length,cols:wide,v:all};};
        const put=g=>{const m=make(g);if(m.v.length>limit)throw fail('Matrix size limit exceeded',c.ln);charge(m.v.length+1);q.rows=m.rows;q.cols=m.cols;q.v=m.v;return null;};
        const clean=()=>v.filter(isNum);
        // Gauss-Jordan with partial pivoting: the determinant and the inverse together
        const solve=()=>{if(q.rows!==q.cols||!q.rows)throw fail('A square matrix is needed',c.ln);if(!v.every(isNum))return null;const N=q.rows;charge(N*N*N);const m=grid().map((x,i)=>x.concat(Array.from({length:N},(_,j)=>+(i===j))));let det=1;for(let i=0;i<N;i++){let best=i;for(let j=i+1;j<N;j++)if(Math.abs(m[j][i])>Math.abs(m[best][i]))best=j;if(Math.abs(m[best][i])<1e-14)return {det:0,inv:null};if(best!==i){[m[i],m[best]]=[m[best],m[i]];det=-det;}det*=m[i][i];const f=m[i][i];m[i]=m[i].map(x=>x/f);for(let j=0;j<N;j++)if(j!==i&&m[j][i]){const g=m[j][i];m[j]=m[j].map((x,k)=>x-g*m[i][k]);}}return {det,inv:make(m.map(x=>x.slice(N)))};};
        switch(op){
          case 'is_binary':return v.every(x=>x===0||x===1);
          case 'is_antisymmetric':return q.rows===q.cols&&v.every((x,i)=>isNum(x)&&x===-v[(i%q.cols)*q.cols+Math.floor(i/q.cols)]);
          case 'is_antidiagonal':return q.rows===q.cols&&v.every((x,i)=>i%q.cols+Math.floor(i/q.cols)===q.cols-1||x===0);
          case 'is_triangular':return q.rows===q.cols&&(v.every((x,i)=>i%q.cols<=Math.floor(i/q.cols)||x===0)||v.every((x,i)=>i%q.cols>=Math.floor(i/q.cols)||x===0));
          case 'is_stochastic':{const g=grid(),one=rows=>rows.length>0&&rows.every(x=>Math.abs(x.reduce((p,y)=>p+y,0)-1)<1e-9);return v.every(x=>isNum(x)&&x>=0)&&(one(g)||one((g[0]||[]).map((_,j)=>g.map(x=>x[j]))));}
          case 'eigenvalues':case 'eigenvectors':{
            // Jacobi turns of a symmetric matrix, smallest value first. The complex pairs a lopsided matrix can have are not worked out.
            const N=q.rows;if(N!==q.cols||!N)throw fail('A square matrix is needed',c.ln);
            if(!v.every(isNum)||!v.every((x,i)=>Math.abs(x-v[(i%N)*N+Math.floor(i/N)])<=1e-12*Math.max(1,Math.abs(x)))){noteOnce('eigen','matrix.'+op+' is worked out for symmetric matrices only; others read na.');const none=Array(op==='eigenvalues'?N:N*N).fill(null);return op==='eigenvalues'?{collection:'array',v:none}:{collection:'matrix',rows:N,cols:N,v:none};}
            const m=grid(),w=m.map((x,i)=>x.map((_,j)=>+(i===j)));
            for(let turn=0;turn<100;turn++){charge(N*N*N);let off=0;for(let i=0;i<N;i++)for(let j=i+1;j<N;j++)off=Math.max(off,Math.abs(m[i][j]));if(off<1e-14)break;
              for(let i=0;i<N;i++)for(let j=i+1;j<N;j++){if(!m[i][j])continue;const th=(m[j][j]-m[i][i])/(2*m[i][j]),t=(th<0?-1:1)/(Math.abs(th)+Math.sqrt(th*th+1)),co=1/Math.sqrt(t*t+1),si=t*co;
                for(let k=0;k<N;k++){const x=m[k][i],y=m[k][j];m[k][i]=co*x-si*y;m[k][j]=si*x+co*y;}for(let k=0;k<N;k++){const x=m[i][k],y=m[j][k];m[i][k]=co*x-si*y;m[j][k]=si*x+co*y;}for(let k=0;k<N;k++){const x=w[k][i],y=w[k][j];w[k][i]=co*x-si*y;w[k][j]=si*x+co*y;}}}
            const by=m.map((_,i)=>i).sort((i,j)=>m[i][i]-m[j][j]);
            return op==='eigenvalues'?{collection:'array',v:by.map(i=>m[i][i])}:make(w.map(x=>by.map(i=>x[i])));}
          case 'elements_count':return v.length;case 'is_square':return q.rows===q.cols;case 'is_zero':return v.every(x=>x===0);
          case 'is_identity':return q.rows===q.cols&&v.every((x,i)=>x===+(i%(q.cols+1)===0));
          case 'is_symmetric':return q.rows===q.cols&&v.every((x,i)=>x===v[(i%q.cols)*q.cols+Math.floor(i/q.cols)]);
          case 'is_diagonal':return q.rows===q.cols&&v.every((x,i)=>i%(q.cols+1)===0||x===0);
          case 'avg':case 'min':case 'max':case 'median':case 'mode':{const set=clean().sort((x,y)=>x-y);charge(v.length);if(!set.length)return null;if(op==='avg')return set.reduce((x,y)=>x+y,0)/set.length;if(op==='min')return set[0];if(op==='max')return set.at(-1);if(op==='median')return (set[(set.length-1)>>1]+set[set.length>>1])/2;let best=set[0],most=0;for(let i=0,j;i<set.length;i=j){for(j=i;j<set.length&&set[j]===set[i];)j++;if(j-i>most){most=j-i;best=set[i];}}return best;}
          case 'det':{const x=solve();return x&&x.det;}case 'inv':{const x=solve();return x&&x.inv;}
          case 'pinv':{const x=q.rows===q.cols?solve():null;if(x&&x.inv)return x.inv;const g=grid(),t=make(g[0].map((_,j)=>g.map(z=>z[j]))),mul=(m,n)=>make(Array.from({length:m.rows},(_,i)=>Array.from({length:n.cols},(_,j)=>{let sum=0;for(let k=0;k<m.cols;k++)sum+=m.v[i*m.cols+k]*n.v[k*n.cols+j];return sum;}))),tall=q.rows>=q.cols,sq=tall?mul(t,q):mul(q,t),iv=collection('matrix.inv',c,(i,nm,d)=>i===0?sq:d);return iv&&(tall?mul(iv,t):mul(t,iv));}
          case 'pow':{const times=integer(a(1,'power'),0,64);if(q.rows!==q.cols)throw fail('A square matrix is needed',c.ln);let g=grid().map((x,i)=>x.map((_,j)=>+(i===j)));const base=grid();charge(times*q.rows**3);for(let z=0;z<times;z++)g=g.map(x=>x.map((_,j)=>x.reduce((sum,y,k)=>sum+y*base[k][j],0)));return make(g);}
          case 'kron':{const o=a(1,'id2'),g=[];if(!o||o.collection!=='matrix')throw fail('Expected second matrix reference',c.ln);if(v.length*o.v.length>limit)throw fail('Matrix size limit exceeded',c.ln);for(let i=0;i<q.rows*o.rows;i++){g.push([]);for(let j=0;j<q.cols*o.cols;j++)g[i].push(v[Math.floor(i/o.rows)*q.cols+Math.floor(j/o.cols)]*o.v[(i%o.rows)*o.cols+j%o.cols]);}return make(g);}
          case 'rank':{const m=grid().map(x=>x.map(Number));charge(v.length*Math.max(1,q.rows));let rank=0;for(let j=0;j<q.cols&&rank<q.rows;j++){let best=rank;for(let i=rank;i<q.rows;i++)if(Math.abs(m[i][j])>Math.abs(m[best][j]))best=i;if(Math.abs(m[best][j])<1e-12)continue;[m[rank],m[best]]=[m[best],m[rank]];for(let i=rank+1;i<q.rows;i++){const f=m[i][j]/m[rank][j];m[i]=m[i].map((x,k)=>x-f*m[rank][k]);}rank++;}return rank;}
          case 'add_row':case 'add_col':{const isRow=op==='add_row',size=isRow?q.rows:q.cols,given=a(1,isRow?'row':'column',null),at=given===null?size:integer(given,0,size),list=a(2,'array_id',null),other=isRow?q.cols:q.rows,inPlace=isRow&&!transient&&q.rows>0&&q.cols>0,g=inPlace?null:grid();if(list&&list.collection!=='array')throw fail('Expected array reference',c.ln);if(list&&v.length&&list.v.length!==other)throw fail('The array must have as many values as the matrix '+(isRow?'row':'column'),c.ln);const vals=list?list.v.slice():Array(other).fill(null);if(inPlace){if(v.length+q.cols>limit)throw fail('Matrix size limit exceeded',c.ln);charge(q.cols+(v.length>>4)+1);v.splice(at*q.cols,0,...vals);q.rows++;return null;}if(isRow){g.splice(at,0,vals);return put(g);}if(!g.length)return put(vals.map(x=>[x]));g.forEach((x,i)=>x.splice(at,0,vals[i]));return put(g);}
          case 'remove_row':case 'remove_col':{const isRow=op==='remove_row',size=isRow?q.rows:q.cols,given=a(1,isRow?'row':'column',null),at=given===null?size-1:integer(given,0,size-1);if(isRow&&!transient&&q.rows>1&&q.cols>0){charge(q.cols+(v.length>>4)+1);const out=v.splice(at*q.cols,q.cols);q.rows--;return {collection:'array',v:out};}const g=grid();let gone;if(isRow)gone=g.splice(at,1)[0];else gone=g.map(x=>x.splice(at,1)[0]);put(g);return {collection:'array',v:gone};}
          case 'swap_rows':case 'swap_columns':{const g=grid(),isRow=op==='swap_rows',i=integer(a(1),0,(isRow?q.rows:q.cols)-1),j=integer(a(2),0,(isRow?q.rows:q.cols)-1);if(isRow)[g[i],g[j]]=[g[j],g[i]];else g.forEach(x=>{[x[i],x[j]]=[x[j],x[i]];});return put(g);}
          case 'submatrix':{const r0=integer(a(1,'from_row',0),0,q.rows),r1=integer(a(2,'to_row',q.rows),r0,q.rows),c0=integer(a(3,'from_column',0),0,q.cols),c1=integer(a(4,'to_column',q.cols),c0,q.cols);charge(v.length);return make(grid().slice(r0,r1).map(x=>x.slice(c0,c1)));}
          case 'reshape':{const rows=integer(a(1,'rows'),0,limit),cols=integer(a(2,'columns'),0,limit);if(rows*cols!==v.length)throw fail('reshape must keep the number of elements',c.ln);q.rows=rows;q.cols=cols;return null;}
          case 'reverse':charge(v.length);v.reverse();return null;
          case 'concat':{const o=a(1,'id2');if(!o||o.collection!=='matrix')throw fail('Expected second matrix reference',c.ln);if(v.length&&o.cols!==q.cols)throw fail('Matrix columns must match',c.ln);put(grid().concat(Array.from({length:o.rows},(_,i)=>o.v.slice(i*o.cols,(i+1)*o.cols))));return q;}
          case 'sort':{const col=integer(a(1,'column',0),0,Math.max(0,q.cols-1)),dir=a(2,'order','order.ascending')==='order.descending'?-1:1;charge(v.length*8);return put(grid().sort((x,y)=>x[col]===null?1:y[col]===null?-1:dir*(x[col]-y[col])));}
        }
        if(opts.openScripts&&(op==='get'||op==='set')&&(a(1)==null||a(2)==null)){noteOnce('naindex','A list was read at an index that is na on some candles; those reads give na.');return null;}
        const ix=()=>integer(a(1),0,q.rows-1)*q.cols+integer(a(2),0,q.cols-1);switch(op){case 'rows':return q.rows;case 'columns':return q.cols;case 'get':return v[ix()];case 'set':v[ix()]=scalar(a(3));return null;case 'fill':{charge(v.length);const value=scalar(a(1)),r0=integer(a(2,'from_row',0),0,q.rows),r1=integer(a(3,'to_row',q.rows),r0,q.rows),c0=integer(a(4,'from_column',0),0,q.cols),c1=integer(a(5,'to_column',q.cols),c0,q.cols);for(let i=r0;i<r1;i++)v.fill(value,i*q.cols+c0,i*q.cols+c1);return null;}case 'copy':charge(v.length);return {...q,v:v.slice()};}}
      throw fail(f+' is not supported',c.ln);
    }
    var point=v=>v&&v.udt==='chart.point';
    function chartPoint(f,a,ln){
      var mk=(time,index,price)=>({udt:'chart.point',fields:Object.assign(Object.create(null),{time:time??null,index:index??null,price:price??null})});
      if(f==='chart.point.new')return mk(a(0,'time',null),a(1,'index',null),a(2,'price',null));
      if(f==='chart.point.from_index')return mk(null,a(0,'index',null),a(1,'price',null));
      if(f==='chart.point.from_time')return mk(a(0,'time',null),null,a(1,'price',null));
      if(f==='chart.point.now')return mk(B[bar].time*1000,bar,a(0,'price',B[bar].close));
      if(f==='chart.point.copy'){var o=a(0,'id');return o?mk(o.fields.time,o.fields.index,o.fields.price):null;}
      throw fail(f+' is not supported',ln);
    }
    // tables, fills between lines and polylines: kept as plain objects; a page draws what it can
    var PLAIN_CELL=new Set(['table_id','column','row','text','bgcolor','text_color','text_size','text_halign','text_valign','width','height','tooltip','text_font_family','text_formatting']);
    function panel(f,c,a){
      var parts=f.split('.'),kind=parts[0],op=parts[1];if(inOther&&kind==='table'&&op.startsWith('cell')&&opts.openScripts&&!Object.keys(c.named).some(k=>!PLAIN_CELL.has(k))&&c.args.length<4){for(var z=0;z<c.args.length;z++)a(z);for(var zk in c.named)a(-1,zk);return null;} // a run for request.security shows no table: what the cell says is still worked out, since that can change a list or a count
      var list=drawings[kind],col=v=>v!=null&&okCol(v)?v:null,obj;
      if(op==='new'){
        if(kind==='table')obj={drawing:kind,deleted:false,position:a(0,'position','position.top_right'),cols:a(1,'columns',1),rows:a(2,'rows',1),bgcolor:col(a(3,'bgcolor',null)),framecolor:col(a(4,'frame_color',null)),framewidth:a(5,'frame_width',0),bordercolor:col(a(6,'border_color',null)),borderwidth:a(7,'border_width',0),cells:Object.create(null)};
        else if(kind==='linefill')obj={drawing:kind,deleted:false,line1:a(0,'line1'),line2:a(1,'line2'),color:col(a(2,'color',null))};
        else{var pts=a(0,'points');if(!pts&&opts.openScripts)return null;if(!pts||pts.collection!=='array')throw fail('polyline.new needs an array of chart points',c.ln);var byTime=a(3,'xloc','xloc.bar_index')==='xloc.bar_time';steps+=pts.v.length;obj={drawing:kind,deleted:false,points:pts.v.filter(point).map(q=>({x:byTime?q.fields.time:q.fields.index,y:q.fields.price})),curved:a(1,'curved',false)===true,closed:a(2,'closed',false)===true,xloc:byTime?'xloc.bar_time':'xloc.bar_index',color:col(a(4,'line_color','#2962ff')),fill:col(a(5,'fill_color',null)),style:a(6,'line_style','line.style_solid'),width:a(7,'line_width',1)};}
        if(kind!=='linefill'&&opts.openScripts&&a(-1,'force_overlay',false)===true)obj.over=true;
        obj.id=++drawingSerial;list.push(obj);if(list.length>(kind==='table'?64:500)){var old=list.shift();old.deleted=true;}return obj;
      }
      obj=a(0,kind==='table'?'table_id':'id');if(obj===null||obj===undefined)return null;if(obj.drawing!==kind)throw fail('Expected '+kind+' reference',c.ln);
      if(op==='delete'){obj.deleted=true;var at=list.indexOf(obj);if(at>=0)list.splice(at,1);return null;}
      if(kind==='linefill'){if(op==='get_line1')return obj.line1;if(op==='get_line2')return obj.line2;if(op==='set_color'){obj.color=col(a(1,'color',null));return null;}}
      if(kind==='table'){
        if(op==='cell'){var key=a(1,'column')+','+a(2,'row'),names=['text','width','height','text_color','text_halign','text_valign','text_size','bgcolor','tooltip','text_font_family','text_formatting'],cell={};names.forEach((q,i)=>{cell[q]=a(i+3,q,null);});cell.text=cell.text==null?'':String(cell.text).slice(0,2000);cell.text_color=col(cell.text_color);cell.bgcolor=col(cell.bgcolor);if(Object.keys(obj.cells).length<10000||obj.cells[key])obj.cells[key]=cell;return null;}
        if(op.startsWith('cell_set_')){var q=obj.cells[a(1,'column')+','+a(2,'row')],field=op.slice(9),val=a(3,field);if(q)q[field]=field==='text'?String(val??''):field==='text_color'||field==='bgcolor'?col(val):val;return null;}
        if(op==='clear'){var x0=a(1,'start_column'),y0=a(2,'start_row'),x1=a(3,'end_column',x0),y1=a(4,'end_row',y0);for(var k of Object.keys(obj.cells)){var z=k.split(',').map(Number);if(z[0]>=x0&&z[0]<=x1&&z[1]>=y0&&z[1]<=y1)delete obj.cells[k];}return null;}
        if(op==='merge_cells'){(obj.merges||(obj.merges=[])).push([a(1,'start_column'),a(2,'start_row'),a(3,'end_column'),a(4,'end_row')]);return null;}
        if(op.startsWith('set_')){var name={frame_color:'framecolor',frame_width:'framewidth',border_color:'bordercolor',border_width:'borderwidth'}[op.slice(4)]||op.slice(4),got=a(1,op.slice(4));obj[name]=/color$/.test(name)?col(got):got;return null;}
      }
      throw fail(f+' is not supported',c.ln);
    }
    // Pine tiles (TradingView, December 2026): tables and charts with an x axis of their own, shown beside the chart and not on it.
    // Kept as plain values; assets/cp-tiles.js formats and draws them. Limits and rules are those of the Pine manual's Tiles page.
    var tiles=new Map(),TILE_FORMAT=/^tile\.format\.(?:price|volume|percent|date|time|datetime)$/;
    function tile(f,c,a,env){
      if(transient)throw fail('Historical fill recalculation cannot roll back drawing objects',c.ln);
      var bad=t=>{throw fail(t,c.ln);},ink=v=>v!=null&&okCol(v)?v:null,words=(v,name)=>{if(typeof v!=='string')bad(f+' needs a text for '+name);return v.replace(/\s+/g,' ').trim().slice(0,2000);};
      var whole=(v,lo,hi,name)=>{if(!Number.isInteger(v)||v<lo||v>hi)bad(f+': '+name+' must be from '+lo+' to '+hi);return v;};
      var form=(v,ok,name)=>{if(v==null&&ok.includes(null))return null;if(typeof v!=='string'||!TILE_FORMAT.test(v)||!ok.includes(v.slice(12)))bad(f+' cannot use that '+name);return v.slice(12);};
      if(f==='tile.table'||f==='tile.table.header_cell'||f==='tile.chart'){
        if(env)bad(f+'() works only in the global scope');
        if(tiles.has(c))return tiles.get(c);
        var made;
        if(f==='tile.table.header_cell')made={drawing:f,title:words(a(0,'title'),'title'),format:form(a(1,'format','tile.format.price'),['price','volume','percent','date','time','datetime'],'format'),sortable:a(2,'sortable',false)===true,hidden:a(3,'display','display.all')==='display.none'};
        else{
          if([...tiles.values()].filter(q=>q.drawing!=='tile.table.header_cell').length>=3)bad('A script can create up to three tiles');
          made={drawing:f,title:words(a(0,'title'),'title'),description:words(a(1,'description','')??'','description')};
          if(f==='tile.table'){
            var heads=a(3,'headers',null);
            if(heads!==null&&(!Array.isArray(heads)||!heads.length||heads.length>50||heads.some(q=>!q||q.drawing!=='tile.table.header_cell')))bad('headers takes 1 to 50 header cells in square brackets');
            made.grid=a(2,'grid',false)===true;made.headers=heads;made.cells=new Map();
          }else{
            made.xFormat=form(a(2,'x_format',null),[null,'date','time','datetime'],'x_format');made.yFormat=form(a(3,'y_format','tile.format.price'),['price','percent','volume'],'y_format');
            made.precision=whole(a(4,'y_precision',2),0,16,'y_precision');made.x=[];made.gone=0;made.plots=[];
          }
        }
        tiles.set(c,made);return made;
      }
      var kind=/^tile\.(?:table|chart\.plot(?=\.)|chart)/.exec(f)[0],op=f.slice(kind.length+1),t=a(0,kind==='tile.table'?'tile_id':'id');
      if(t===null||t===undefined)return null;
      if(t.drawing!==kind)bad(f+' needs a '+kind+' as its first argument');
      if(kind==='tile.table'){
        if(op==='cell'){
          var x=whole(a(1,'column'),0,t.headers?t.headers.length-1:49,'column'),y=whole(a(2,'row'),0,49,'row'),v=a(3,'text',null),tip=a(6,'tooltip',null);
          if(typeof v==='string')v=words(v,'text');else if(v&&v.enumType)v=v.title;else if(v!==null&&!isNum(v))bad(f+' shows a text or a number');
          t.cells.set(x+','+y,{x,y,v,ink:ink(a(4,'text_color',null)),bg:ink(a(5,'bgcolor',null)),tip:typeof tip==='string'&&tip?tip.slice(0,2000):null});return null;
        }
        if(op==='clear'){
          var x0=a(1,'start_column',null),y0=a(2,'start_row',null),x1=x0===null?null:a(3,'end_column',null)??x0,y1=y0===null?null:a(4,'end_row',null)??y0;
          if(x0!==null&&x0>x1||y0!==null&&y0>y1)bad('The start of the cleared cells comes after their end');
          steps+=t.cells.size;for(var [k,q] of t.cells)if((x0===null||q.x>=x0&&q.x<=x1)&&(y0===null||q.y>=y0&&q.y<=y1))t.cells.delete(k);return null;
        }
      }
      if(kind==='tile.chart'){
        if(op==='length')return t.gone+t.x.length;
        if(op==='push_x'){
          var at=a(1,'x');if(!isNum(at)||t.x.length&&at<=t.x[t.x.length-1])bad('Each x value of a tile chart must be greater than the one before');
          t.x.push(at);t.plots.forEach(q=>{q.y.push(null);q.cols.push(null);});
          if(t.x.length>2000){steps+=2000;t.gone+=200;t.x.splice(0,200);t.plots.forEach(q=>{q.y.splice(0,200);q.cols.splice(0,200);});}
          return null;
        }
        if(op==='clear'){t.plots.forEach(q=>{q.removed=true;});t.plots=[];t.x=[];t.gone=0;return null;}
        if(op==='plot'){
          var key=a(7,'plot_id',null),plot=key===null?null:t.plots.find(q=>q.key===key),style=a(4,'style','plot.style_line'),pen=a(3,'linewidth',1),dash=a(6,'linestyle','plot.linestyle_solid'),base=a(5,'histbase',null);
          if(!/^plot\.style_(?:line|stepline|columns|area)$/.test(style))bad('A tile chart draws lines, steplines, columns and areas');
          if(!(pen>0))bad('linewidth must be greater than 0');
          if(!plot){if(t.plots.length>=10)bad('A tile chart shows up to 10 plots. Create each one once, with var or a plot_id');steps+=t.x.length;plot={drawing:'tile.chart.plot',key,chart:t,y:t.x.map(()=>null),cols:t.x.map(()=>null)};t.plots.push(plot);}
          return Object.assign(plot,{title:words(a(1,'title','')??'','title'),color:ink(a(2,'color',COLORS.blue))||COLORS.blue,width:Math.min(10,pen),style:style.slice(11),base:isNum(base)?base:null,dash:String(dash).replace('plot.linestyle_','')});
        }
      }
      if(kind==='tile.chart.plot'){
        if(t.removed)return null;
        if(op==='set_y'){
          var n0=t.chart.gone,i=a(1,'position'),val=a(2,'y');if(!Number.isInteger(i)||i<n0||i>=n0+t.y.length)bad('That position is not on the tile chart');
          t.y[i-n0]=isNum(val)?val:null;t.cols[i-n0]=ink(a(3,'color',null));return null;
        }
        if(op==='reset'){steps+=t.y.length;t.y.fill(null);t.cols.fill(null);return null;}
      }
      throw fail(f+' is not supported',c.ln);
    }
    function tilesOut(){
      return [...tiles.values()].filter(t=>t.drawing!=='tile.table.header_cell').map(t=>t.drawing==='tile.table'
        ?{kind:'table',title:t.title,description:t.description,grid:t.grid,headers:t.headers&&t.headers.map(h=>({title:h.title,format:h.format,sortable:h.sortable,hidden:h.hidden})),cells:[...t.cells.values()].map(q=>({...q}))}
        :{kind:'chart',title:t.title,description:t.description,xFormat:t.xFormat,yFormat:t.yFormat,precision:t.precision,x:t.x.slice(),plots:t.plots.map(q=>({title:q.title,color:q.color,width:q.width,style:q.style,base:q.base,dash:q.dash,y:q.y.slice(),cols:q.cols.slice()}))});
    }
    function drawing(f,c,a){
      if(f.startsWith('tile.'))return tile(f,c,a,null);
      if(/^(table|linefill|polyline)\./.test(f))return panel(f,c,a);
      if(/\.(new|set_(?:first|second)_point|set_point|set_top_left_point|set_bottom_right_point)$/.test(f)){
        // the chart.point forms: line.new(first_point, second_point, …), label.new(point, …), box.new(top_left, bottom_right, …)
        var kind0=f.split('.')[0],op0=f.split('.')[1],memo=[],raw=a;
        a=function(i,nm,d){if(i<0)return raw(i,nm,d);if(!(i in memo))memo[i]=raw(i,undefined,undefined);return memo[i]!==undefined?memo[i]:raw(i>=0&&nm?9999:i,nm,d);};
        if(op0!=='new'){var target=a(0,'id'),pt=raw(1,'point');if(!target||!point(pt))return null;var keys=op0==='set_first_point'?['x1','y1']:op0==='set_second_point'?['x2','y2']:op0==='set_top_left_point'?['left','top']:op0==='set_bottom_right_point'?['right','bottom']:['x','y'];target[keys[0]]=target.xloc==='xloc.bar_time'?pt.fields.time:pt.fields.index;target[keys[1]]=pt.fields.price;return null;}
        var one=c.args.length?a(0):raw(-1,kind0==='line'?'first_point':kind0==='box'?'top_left':'point',null);
        // both corners na (a point asked for before it exists): nothing to draw, and the colour after them is not a coordinate
        if(opts.openScripts&&one==null&&kind0!=='label'&&c.args.length>1&&(a(1)==null||point(a(1)))&&(c.args.length<3||typeof a(2)==='string'))return null;
        if(point(one)){
          var pair=kind0!=='label',two=pair?(c.args.length>1?a(1):raw(-1,kind0==='line'?'second_point':'bottom_right',null)):null;if(pair&&!point(two))return null;
          var skip=pair?2:1,from=kind0==='label'?2:4,xl=raw(kind0==='box'?6:2,'xloc','xloc.bar_index'),xv=q=>xl==='xloc.bar_time'?q.fields.time:q.fields.index;
          var fixed=pair?[xv(one),one.fields.price,xv(two),two.fields.price]:[xv(one),one.fields.price];
          a=function(i,nm,d){return i>=0&&i<fixed.length?fixed[i]:nm==='xloc'?xl:raw(i<0?i:i-fixed.length+skip,nm,d);};void from;
        }
      }
      if(transient)throw fail('Historical fill recalculation cannot roll back drawing objects',c.ln);
      var parts=f.split('.'),kind=parts[0],op=parts[1],list=drawings[kind];
      var names=kind==='line'?['x1','y1','x2','y2']:kind==='box'?['left','top','right','bottom']:['x','y'];
      var coord=(name,value,xloc)=>{if(value===null||value===undefined)return null;if(!isNum(value))throw fail('Invalid drawing coordinate '+name,c.ln);if(['x','x1','x2','left','right'].includes(name)){value=Math.round(value);if(xloc==='xloc.bar_index'&&(value<bar-9999||value>bar+500)){if(!opts.openScripts)throw fail('Drawing bar index out of range',c.ln);return value>bar+500?bar+500:bar-9999;}}return value;};
      var color=v=>{if(v==null)return null;if(!okCol(v))throw fail('Invalid drawing color',c.ln);return v;};
      var word=(v,set)=>opts.openScripts&&typeof v==='string'&&Object.hasOwn(set,v)?set[v]:v,PLACE={bi:'xloc.bar_index',bt:'xloc.bar_time',bar_index:'xloc.bar_index',bar_time:'xloc.bar_time'},REACH={n:'extend.none',l:'extend.left',r:'extend.right',b:'extend.both',none:'extend.none',left:'extend.left',right:'extend.right',both:'extend.both'},PEN={sol:'line.style_solid',dot:'line.style_dotted',dsh:'line.style_dashed',solid:'line.style_solid',dotted:'line.style_dotted',dashed:'line.style_dashed'};
      var xMode=v=>{v=word(v,PLACE);if(!['xloc.bar_index','xloc.bar_time'].includes(v))throw fail('Unsupported drawing xloc',c.ln);return v;};
      var yMode=v=>{if(!['yloc.price','yloc.abovebar','yloc.belowbar'].includes(v))throw fail('Unsupported label yloc',c.ln);return v;};
      var size=v=>{if(Number.isSafeInteger(v)&&v>=1&&v<=100||['size.auto','size.tiny','size.small','size.normal','size.large','size.huge'].includes(v))return v;if(opts.openScripts){var plain='size.'+String(v??'normal').toLowerCase();if(['size.auto','size.tiny','size.small','size.normal','size.large','size.huge'].includes(plain))return plain;return 'size.normal';}throw fail('Unsupported Pine label size',c.ln);};
      var align=v=>{if(!['text.align_left','text.align_center','text.align_right'].includes(v))throw fail('Unsupported Pine label text alignment',c.ln);return v;};
      // a width of 0 hides the line or the box's border; na means the default, and a wide one is capped where the painter caps it
      var penWidth=v=>{if(v==null||v!==v)return 1;if(!isNum(v))throw fail('Drawing width must be a number',c.ln);return Math.max(0,Math.min(10,Math.trunc(v)));};
      var labelText=v=>{if(v===null)return '';if(typeof v!=='string')throw fail('Drawing text must be a string',c.ln);return v.slice(0,4096);};
      var add=o=>{o.id=++drawingSerial;list.push(o);if(list.length>drawingLimits[kind]){var oldest=list.shift();oldest.deleted=true;}return o;};
      if(op==='new'){
        var xloc=xMode(a(kind==='line'?4:kind==='box'?8:3,'xloc','xloc.bar_index'));
        var obj={drawing:kind,xloc,deleted:false};names.forEach((name,i)=>obj[name]=coord(name,a(i,name,null),xloc));
        var dress=(wrap,family,format)=>{var q;if(wrap>=0&&(q=a(wrap,'text_wrap',null)))obj.text_wrap=q;if((q=a(family,'text_font_family',null)))obj.text_font_family=q;if((q=a(format,'text_formatting',null)))obj.text_formatting=q;};
        if(kind==='line'){obj.extend=word(a(5,'extend','extend.none'),REACH);if(!['extend.none','extend.left','extend.right','extend.both'].includes(obj.extend))throw fail('Unsupported line extension',c.ln);obj.color=color(a(6,'color','#2196f3'));obj.style=word(a(7,'style','line.style_solid'),PEN);obj.width=a(8,'width',1);}
        if(kind==='box'){obj.color=color(a(4,'border_color','#2196f3'));obj.width=a(5,'border_width',1);obj.style=a(6,'border_style','line.style_solid');obj.bgcolor=color(a(9,'bgcolor','#2196f3'));obj.text=labelText(a(10,'text',''));obj.extend=a(7,'extend','extend.none');obj.text_size=a(11,'text_size','size.auto');obj.textcolor=color(a(12,'text_color','#ffffff'));obj.text_halign=a(13,'text_halign','text.align_center');obj.text_valign=a(14,'text_valign','text.align_center');dress(15,16,18);}
        if(kind==='label'){obj.text=labelText(a(2,'text',''));obj.yloc=yMode(a(4,'yloc','yloc.price'));obj.color=color(a(5,'color','#2196f3'));obj.style=a(6,'style','label.style_label_down');obj.textcolor=color(a(7,'textcolor','#ffffff'));obj.size=size(a(8,'size','size.normal'));obj.textalign=align(a(9,'textalign','text.align_center'));dress(-1,11,13);var tip=a(10,'tooltip',null);if(typeof tip==='string'&&tip)obj.tooltip=tip.slice(0,4096);}
        if(kind!=='label')obj.width=penWidth(obj.width);
        if(opts.openScripts&&a(-1,'force_overlay',false)===true)obj.over=true;
        return add(obj);
      }
      var obj=a(0,'id');if(obj===null)return null;if(!obj||obj.drawing!==kind)throw fail('Expected '+kind+' reference',c.ln);
      if(op==='delete'){obj.deleted=true;var ix=list.indexOf(obj);if(ix>=0)list.splice(ix,1);return null;}
      if(obj.deleted)return null;
      if(op==='copy')return add({...obj,deleted:false});
      if(op==='get_price'&&kind==='line'){if(obj.xloc!=='xloc.bar_index')throw fail('line.get_price requires bar_index coordinates',c.ln);var x=a(1,'x');if(![x,obj.x1,obj.x2,obj.y1,obj.y2].every(isNum)||obj.x1===obj.x2)return null;return obj.y1+(x-obj.x1)*(obj.y2-obj.y1)/(obj.x2-obj.x1);}
      var field=op.slice(4);if(op.startsWith('get_')&&[...names,'text'].includes(field))return obj[field]??null;
      if(op.startsWith('set_')){
        if(field==='xloc'&&(kind==='line'||kind==='label')){
          var mode=xMode(a(kind==='line'?3:2,'xloc'));
          if(kind==='line'){
            var x1=coord('x1',a(1,'x1'),mode),x2=coord('x2',a(2,'x2'),mode);
            obj.x1=x1;obj.x2=x2;
          }else obj.x=coord('x',a(1,'x'),mode);
          obj.xloc=mode;return null;
        }
        if(kind==='label'){
          if(field==='yloc'){obj.yloc=yMode(a(1,'yloc'));return null;}
          if(field==='size'){obj.size=size(a(1,'size'));return null;}
          if(field==='textalign'){obj.textalign=align(a(1,'textalign'));return null;}
        }
        if(names.includes(field)){obj[field]=coord(field,a(1,field),obj.xloc);return null;}
        if((kind==='line'&&['xy1','xy2'].includes(field))||(kind==='label'&&field==='xy')||(kind==='box'&&['lefttop','rightbottom'].includes(field))){var xy=kind==='box'?(field==='lefttop'?['left','top']:['right','bottom']):kind==='label'?['x','y']:field==='xy1'?['x1','y1']:['x2','y2'];obj[xy[0]]=coord(xy[0],a(1,'x'),obj.xloc);obj[xy[1]]=coord(xy[1],a(2,'y'),obj.xloc);return null;}
        if(['color','textcolor','bgcolor','border_color'].includes(field)){obj[field==='border_color'?'color':field]=color(a(1,field));return null;}
        if(field==='text'&&kind!=='line'){obj.text=labelText(a(1,'text'));return null;}
        if(field==='width'||field==='border_width'){obj.width=penWidth(a(1,field));return null;}
        if(field==='extend'&&kind==='line'){var v=word(a(1,'extend'),REACH);if(!['extend.none','extend.left','extend.right','extend.both'].includes(v))throw fail('Unsupported extension',c.ln);obj.extend=v;return null;}
        if(field==='xloc'&&kind==='box'){obj.xloc=xMode(a(3,'xloc'));obj.left=coord('left',a(1,'left'),obj.xloc);obj.right=coord('right',a(2,'right'),obj.xloc);return null;}
        if(['tooltip','text_font_family','text_formatting','text_halign','text_valign','text_size','text_wrap','extend'].includes(field)){obj[field]=a(1,field);return null;}
        if(field==='text_color'){obj.textcolor=color(a(1,'text_color'));return null;}
        if(field==='style'||field==='border_style'){obj.style=word(a(1,field),PEN);return null;}
      }
      throw fail('Unsupported drawing operation '+f,c.ln);
    }
    function strictBool(value,ln){if(typeof value!=='boolean')throw fail('Pine v6 requires a bool value; booleans cannot be na',ln);return value;}
    function boolBinding(env,name,enabled,declared=false){
      if(!env)return;
      // Presence records the declared type. Only v6 enforces non-na values.
      if(enabled||declared){if(!env.boolBindings)env.boolBindings=Object.create(null);env.boolBindings[name]=enabled;}
      else if(env.boolBindings)delete env.boolBindings[name];
    }
    // what TradingView turns by itself: a number into a bool (before v6), a fraction into an int, a value that is not a number into na
    function asType(value,type,version){
      if(!opts.openScripts||typeof value!=='number'||!type)return value;
      if(!Number.isFinite(value)&&(type==='float'||type==='int'||type==='bool'))return null;
      return type==='bool'&&!(version>=6)?value!==0:type==='int'?Math.trunc(value):value;
    }
    function typeMatches(value,type){
      if(!type||value===null)return true;
      if(type.startsWith('map<')){
        const [key,item]=type.slice(4,-1).split(',');
        if(value?.collection==='map'&&value.mapTypes)return value.mapTypes[0]===key&&value.mapTypes[1]===item;
        return value?.collection==='map'&&(value.keyEnum||null)===(enums[key]?key:null)
          &&(value.valueEnum||null)===(enums[item]?item:null);
      }
      if(type.startsWith('array<')){
        const element=type.slice(6,-1);
        return value?.collection==='array'&&(value.enumName||null)===(enums[element]?element:null);
      }
      if(type==='int')return Number.isInteger(value);if(type==='float')return isNum(value);if(type==='bool')return typeof value==='boolean';if(type==='string'||type==='color')return typeof value==='string';if(/^(array|map|matrix)(?:<.*>)?$/.test(type))return !!value&&value.collection===type.split('<')[0];return !!value&&(value.udt===type||value.enumType===type||value.drawing===type)||/^(?:array|map|matrix|line|label|box|table|linefill|polyline|chart\.point)\b/.test(type)&&value===false;}
    const parameterHistories=new Map(),localHistories=new Map(),localHistoryNames=new Set();
    // Bind histories at declaration time, not the first time a branch
    // happens to evaluate an index expression. Each call path owns its buffer.
    {
      const pending=[prog];
      while(pending.length){
        const node=pending.pop();
        if(!node||typeof node!=='object')continue;
        if(node.k==='idx'&&node.a.k==='name')localHistoryNames.add(node.a.v);
        for(const child of Object.values(node))if(child&&typeof child==='object')pending.push(child);
      }
    }
    function scalarHistoryValue(value){return value===null||['number','string','boolean'].includes(typeof value);}
    function rememberLocalHistory(history,value){
      if(!history||transient||!scalarHistoryValue(value))return;
      const i=history.bars.length-1;
      if(history.bars[i]===bar)history.values[i]=value;
      else{history.bars.push(bar);history.values.push(value);}
    }
    function bindLocalHistory(env,stmt,value){
      if(!localHistoryNames.has(stmt.name)||!scalarHistoryValue(value))return;
      const key=path+'/'+stmt.id;
      let history=localHistories.get(key);
      if(!history&&!transient){history={bars:[],values:[]};localHistories.set(key,history);}
      if(!env.localHistory)env.localHistory=Object.create(null);
      env.localHistory[stmt.name]=history;
      rememberLocalHistory(history,value);
    }
    function parameterHistoryAt(history,target){
      if(!history||target<0||!history.bars.length)return null;
      const {bars,values}=history;
      let low=0,high=bars.length;
      while(low<high){const mid=(low+high)>>>1;if(bars[mid]<=target)low=mid+1;else high=mid;}
      return low>0?values[low-1]:null;
    }
    // method get(map<string,color> m, string key) => m.get(key): inside a method of a built-in's name, that name is the built-in
    var symbolTexts=new Set(),running=[];function builtinInside(list,host,name){return opts.openScripts&&host&&(host.collection||host.drawing)&&running.length&&PINE_OBJECT.test(name)&&list.some(q=>running.includes(q));}
    function invoke(fn,c,env,receiver,values){
      if(!c.statementCall&&!fn.e&&fn.body.at(-1)?.k==='once')throw fail('A function ending in once cannot return a value',c.ln);
      var loc=new Scope(new Vars(),null),shift=receiver===undefined?0:1,params=fn.parameters||fn.params.map(name=>({name,type:null,defaultValue:null})),keep=path;
      if(opts.openScripts&&!c.renamed){c.renamed=true;for(const [k,q] of [['src','source'],['source','src'],['len','length'],['length','len']])if(c.named[k]&&!params.some(p=>p.name===k)&&params.some(p=>p.name===q)&&!c.named[q]){c.named[q]=c.named[k];delete c.named[k];}} // a newer version of a library renamed it
      if(c.args.length>params.length-shift||Object.keys(c.named).some(k=>!params.slice(shift).some(p=>p.name===k)))throw fail('Invalid arguments for '+fn.name,c.ln);
      params.forEach(function(p,i){var j=i-shift,value;if(j<0)value=receiver;else if(c.args[j]!==undefined){if(c.named[p.name]!==undefined)throw fail('Duplicate argument '+p.name,c.ln);value=values?values.pos[j]:ev(c.args[j],env);}else if(c.named[p.name]!==undefined)value=values?values.named[p.name]:ev(c.named[p.name],env);else if(p.defaultValue)value=ev(p.defaultValue,loc);else throw fail('Missing argument '+p.name,c.ln);value=asType(value,p.type,fn.pineVersion);if(!typeMatches(value,p.type))throw fail('Argument '+p.name+' requires '+p.type,c.ln);if(fn.pineVersion>=6&&p.type==='bool'){strictBool(value,c.ln);boolBinding(loc,p.name,true);}loc.v[p.name]=value;});loc.kinds=params;
      path=keep+'/'+c.id;
      if(fn.historyParameterNames?.length){
        loc.paramHistory=Object.create(null);
        for(const name of fn.historyParameterNames){
          const key=path+':'+name;
          let history=parameterHistories.get(key);
          // Transient replay/fill passes can read prior committed history,
          // but they never append, overwrite or train the historical buffer.
          if(!transient){
            if(!history){history={bars:[],values:[]};parameterHistories.set(key,history);}
            const i=history.bars.length-1,value=loc.v[name];
            if(history.bars[i]===bar)history.values[i]=value;
            else{history.bars.push(bar);history.values.push(value);}
          }
          loc.paramHistory[name]=history;
        }
      }
      running.push(fn);try{return fn.e?ev(fn.e,loc):run(fn.body,loc,true);}finally{running.pop();path=keep;}
    }
    function registerOverload(registry,key,fn){
      var list=registry[key]||(registry[key]=[]);if(list.includes(fn))return;
      var signature=f=>f.parameters.map(p=>p.type||'?').join(',');
      if(list.some(f=>signature(f)===signature(fn))){if(opts.openScripts)return;}if(list.some(f=>signature(f)===signature(fn)))throw fail('Duplicate overload signature: '+fn.name,fn.ln);
      if(list.length>=(opts.openScripts?256:32))throw fail('Too many overloads for '+fn.name,fn.ln);list.push(fn);
    }
    var FLOATS=/^(?:open|high|low|close|hl2|hlc3|ohlc4|hlcc4|math\.pi|math\.e|syminfo\.mintick)$/,FLOAT_CALL=/^(?:input\.float|input\.price|float|ta\.(?!barssince|highestbars|lowestbars|cross|rising|falling|valuewhen|change|cum|highest$|lowest$|max|min|mode|range|median|bb$|kc$|macd|dmi|supertrend|vwap|pivot_point)\w+|math\.(?:sqrt|log|log10|exp|avg|sin|cos|tan|atan|acos|asin|todegrees|toradians|random|round_to_mintick))$/;
    function readsFloat(x){
      if(!x)return false;
      switch(x.k){case 'name':return FLOATS.test(x.v);case 'neg':return readsFloat(x.a);case 'idx':return readsFloat(x.a);case 'bin':return /^[-+*\/%]$/.test(x.o)&&(x.o==='/'&&!x.intDivide||readsFloat(x.a)||readsFloat(x.b));
        case 'tern':return readsFloat(x.a)||readsFloat(x.b);case 'call':return !!x.f&&FLOAT_CALL.test(x.f.v);default:return false;}
    }
    var joint=Object.create(null),joined=Object.create(null);function bothOf(f){var key=fns[f].length+'/'+joint[f].length,had=joined[f];if(had&&had.key===key)return had.list;var list=fns[f].concat(joint[f].filter(q=>!fns[f].includes(q)));joined[f]={key,list};return list;}
    function overload(list,c,env,receiver){
      if(list.length===1)return invoke(list[0],c,env,receiver);
      var shift=receiver===undefined?0:1,values={pos:c.args.map(x=>ev(x,env)),named:Object.create(null)};
      for(var k of Object.keys(c.named))values.named[k]=ev(c.named[k],env);
      var candidates=[];
      for(var fn of list){var params=fn.parameters,score=0,ok=true;
        if(values.pos.length>params.length-shift||Object.keys(values.named).some(k=>!params.slice(shift).some(p=>p.name===k)))continue;
        for(var i=0;i<params.length;i++){var p=params[i],j=i-shift,v;
          if(j<0)v=receiver;else if(j<values.pos.length){if(Object.prototype.hasOwnProperty.call(values.named,p.name)){ok=false;break;}v=values.pos[j];}
          else if(Object.prototype.hasOwnProperty.call(values.named,p.name))v=values.named[p.name];else if(p.defaultValue){score-=1;continue;}else{ok=false;break;}
          if(!typeMatches(v,p.type)){ok=false;break;}
          if(opts.openScripts&&p.type==='int'&&j>=0&&readsFloat(c.args[j]||c.named[p.name])){ok=false;break;}
          if(p.type&&v!==null){score+=p.type==='float'&&Number.isInteger(v)?2:4;}
        }
        if(ok)candidates.push({fn,score});
      }
      candidates.sort((a,b)=>b.score-a.score);
      if(!candidates.length&&opts.openScripts)for(var fn of list){ // the same again with what TradingView turns by itself
        var ps=fn.parameters.slice(shift);if(values.pos.length>ps.length||Object.keys(values.named).some(k=>!ps.some(p=>p.name===k)))continue;
        if(ps.every((p,i)=>{var has=i<values.pos.length||Object.prototype.hasOwnProperty.call(values.named,p.name),v=i<values.pos.length?values.pos[i]:values.named[p.name];return has?typeMatches(asType(v,p.type,fn.pineVersion),p.type):!!p.defaultValue;})&&(!shift||typeMatches(receiver,fn.parameters[0].type)))candidates.push({fn,score:0});
      }
      if(!candidates.length){const miss=fail('No matching overload for '+list[0].name,c.ln);miss.noFit=true;throw miss;}
      if(candidates.length>1&&candidates[0].score===candidates[1].score&&!opts.openScripts)throw fail('Ambiguous overload for '+list[0].name,c.ln);
      var chosen=candidates[0].fn,state=S(c,'/overload');
      if(opts.openScripts&&state.fn&&state.fn!==chosen){var same=candidates.find(q=>q.fn===state.fn);if(same)chosen=same.fn;} // na, or a float that is whole on this candle
      else if(state.fn&&state.fn!==chosen)throw fail('Overload resolution changed during evaluation; static argument types are required',c.ln);
      if(!candidates.every(q=>q.score===candidates[0].score)||candidates.length===1)state.fn=chosen;return invoke(chosen,c,env,receiver,values);
    }
    var PINE_OBJECT=/^(?:set|get|delete|copy|cell|merge_cells|clear|push|pop|shift|unshift|size|remove|insert|put|contains|keys|values|cell_set|(?:set|get|cell_set)_\w+)$/;
    // a script's own push(array<line>, line, int) does not take the place of the built-in one for q.push(x) or for a list of another type
    function builtinFits(list,host,name,c){
      if(!opts.openScripts||!host||!(host.collection||host.drawing)||!PINE_OBJECT.test(name))return false;
      return !list.some(fn=>methodAcceptsArguments(fn,c)&&typeMatches(host,fn.parameters[0].type));
    }
    function onReceiver(host,name,c,env,a){
      if(host===false&&methods['bool.'+name])return overload(methods['bool.'+name],c,env,host);
      if(host===null||host===undefined||host===false){
        // na has no drawing to change: published scripts call x.delete() on it every candle
        if(/^(?:delete|set_|cell|merge_cells|clear|get_|copy)/.test(name))return null;
        var able=[];for(var key in methods)if(key.endsWith('.'+name))methods[key].forEach(q=>{if(!able.includes(q))able.push(q);});
        if(able.length)return overload(able,c,env,null);
        if(opts.openScripts){noteOnce('nahost','The script calls .'+name+'() on a value that is na on some candles; those calls give na.');return null;}
        throw fail('Cannot call .'+name+'() on an empty (na) value',c.ln);
      }
      var kind=host.udt||host.enumType||host.collection||host.drawing||(typeof host==='string'?'string':typeof host==='boolean'?'bool':Number.isInteger(host)?'int':'float'),fn=(opts.openScripts&&kind==='string'&&/^#[0-9a-f]{6}/i.test(host)&&methods['color.'+name])||methods[kind+'.'+name]||(kind==='int'&&methods['float.'+name]);
      if(fn&&!builtinInside(fn,host,name)&&!builtinFits(fn,host,name,c))return overload(fn,c,env,host);
      var shifted=function(i,nm,d){return i===0?host:i<0?a(i,nm,d):a(i-1,nm,d);};
      if(host.drawing)return drawing(host.drawing+'.'+name,c,shifted);
      if(host.collection)return collection(host.collection+'.'+name,c,shifted);
      if(host.udt&&name==='copy')return {udt:host.udt,fields:Object.assign(Object.create(null),host.fields)};
      throw fail('Unknown method "'+name+'"',c.ln);
    }
    // ── request.security and friends for any expression: the whole script is run once on the requested candles and the value of the
    // requested expression is read there, so every variable and function it uses is worked out in that context. A value reaches the
    // chart only when its candle has closed. ─────────────────────────────────────────────────────────────────────────────────────
    var secured=Object.create(null),inOther=opts.capture||null;
    function timeframeOf(tf,ln){
      if(tf===null||tf===undefined||tf===''||tf==='chart')return {sec:baseSec,key:String(baseSec),unit:chartUnit};
      var {mult:k,unit}=timeframeParts(String(tf).trim(),ln);
      if(unit==='M')return {sec:k*2592000,months:k,key:k+'M',unit};
      var sec=k*({S:1,'':60,D:86400,W:604800}[unit]);return {sec,key:String(sec),unit};
    }
    function symbolOf(v){
      var q=String(v??''),ha='',mark;while((mark=/^(HA|CT\[[^\]]*\])~/.exec(q))){ha=mark[0]+ha;q=q.slice(mark[0].length);}
      var own=[symbolName('syminfo.tickerid'),symbolName('syminfo.ticker'),'syminfo.tickerid','syminfo.ticker',''];
      if(own.includes(q)||q==='syminfo.prefix:syminfo.ticker')return {key:'self',ha,bricks:ha.includes('CT[')};
      var id=typeof opts.marketOf==='function'?opts.marketOf(q):q;
      return {key:id===null?null:id===opts.market?'self':id,ha,bricks:ha.includes('CT['),label:q};
    }
    // The trading day of FX, metals and index CFDs starts in the evening in New York (17:00 or 18:00), so their daily, weekly and 4-hour
    // candles are cut there, as TradingView cuts them; Sunday evening belongs to Monday. Crypto and an unknown market: midnight UTC.
    var dayOpens=opts.openScripts&&info.dayOpen>0?info.dayOpen:0;
    // Even intervals dividing 24 hours can be offset from UTC midnight,
    // e.g. hourly stock bars from 09:30 or 45-minute FX bars from 17:00.
    function bucketStart(t,tf,sessionHour=dayOpens){
      if(tf.sec<86400&&(86400%tf.sec||sessionHour&&(3600%tf.sec||(sessionHour*3600)%tf.sec))){
        var start=sessionStart(t,sessionHour);
        return start+Math.floor((t-start)/tf.sec)*tf.sec;
      }
      if(sessionHour&&(tf.months||tf.sec>=7200)){
        var shift=newYork(t)+(24-sessionHour)*3600,L=t+shift,at;
        if(tf.months){var q0=new Date(L*1000),m0=q0.getUTCFullYear()*12+q0.getUTCMonth();m0-=m0%tf.months;at=Date.UTC(Math.floor(m0/12),m0%12,1)/1000;}
        else if(tf.sec%604800===0){var d0=Math.floor(L/86400);at=(d0-(d0+3)%7)*86400;}
        else at=Math.floor(L/tf.sec)*tf.sec;
        return at-shift;
      }
      if(tf.months){var q=new Date(t*1000),mo=q.getUTCFullYear()*12+q.getUTCMonth();mo-=mo%tf.months;return Date.UTC(Math.floor(mo/12),mo%12,1)/1000;}
      if(tf.sec%604800===0){var d=Math.floor(t/86400);return (d-(d+3)%7)*86400;}
      return Math.floor(t/tf.sec)*tf.sec;
    }
    function bucketEnd(t,tf,sessionHour=dayOpens){
      if(tf.sec<86400&&86400%tf.sec)return Math.min(t+tf.sec,sessionStart(t,sessionHour)+86400);
      if(!tf.months)return t+tf.sec;
      if(sessionHour){var s0=newYork(t)+(24-sessionHour)*3600,q1=new Date((t+s0)*1000);return Date.UTC(q1.getUTCFullYear(),q1.getUTCMonth()+tf.months,1)/1000-s0;}var q=new Date(t*1000);return Date.UTC(q.getUTCFullYear(),q.getUTCMonth()+tf.months,1)/1000;}
    // A New York trading week ends on Friday at 17:00. Keep bucketEnd
    // separate for stepping to the next period across the weekend.
    function periodClose(t,tf,sessionHour=dayOpens){
      if(sessionHour && tf.sec===604800 && !tf.months){
        var local=t+newYork(t);
        if(new Date(local*1000).getUTCDay()===0 && local%86400===sessionHour*3600)
          return t+5*86400+(17-sessionHour)*3600;
      }
      return bucketEnd(t,tf,sessionHour);
    }
    function group(rows,tf,sessionHour){
      var res=[],head=null;
      for(var b of rows){
        var t=bucketStart(b.time,tf,sessionHour);
        if(!head||head.time!==t){
          var normalEnd=periodClose(t,tf,sessionHour);
          head={time:t,end:normalEnd,open:b.open,high:b.high,low:b.low,close:b.close,volume:b.volume||0};
          res.push(head);
        }else{
          head.high=Math.max(head.high,b.high);head.low=Math.min(head.low,b.low);head.close=b.close;head.volume+=b.volume||0;
        }
        // Only the last constituent may shorten a chart-derived intraday
        // period. Never publish a later row's OHLC at an earlier close.
        if(rows===B&&tf.sec<86400){
          head.end=Number.isSafeInteger(b.end)&&b.end>b.time&&b.end<b.time+baseSec?Math.min(normalEnd,b.end):normalEnd;
        }
      }
      return res;
    }
    function requestedInfo(sym){
      return sym.key==='self'||typeof opts.syminfoOf!=='function'?info:opts.syminfoOf(sym.key);
    }
    function contextRows(sym,tf){
      if(sym.key===null){noteOnce('feed:'+sym.label,'No candles for '+sym.label+' here, so that request reads na.');return null;}
      // Aggregate using the requested market's session even on a 24/7 chart.
      var sessionHour=requestedInfo(sym).dayOpen||0;
      var given=opts.security&&opts.security.rows||{},rows=given[sym.key+':'+tf.key];
      var hours=!rows&&tf.sec>=7200&&tf.sec%3600===0&&given[sym.key+':3600'];if(hours)return heikin(group(hours,tf,sessionHour),sym.ha);
      if(rows)rows=rows.map(b=>b.end?b:{...b,end:periodClose(b.time,tf,sessionHour)});
      else if(sym.key==='self'&&tf.sec===baseSec&&!tf.months)rows=B.map(b=>({...b,end:b.end||periodClose(b.time,tf,sessionHour)}));
      else{var day=tf.sec>=86400&&given[sym.key+':86400'];if(day)rows=group(day,tf,sessionHour);else if(sym.key==='self'&&tf.sec>baseSec)rows=group(B,tf,sessionHour);}
      if(!rows||!rows.length){noteOnce('rows:'+sym.key+tf.key,'No candles for '+(sym.key==='self'?'this market':sym.label)+' on that timeframe here, so the request reads na.');return null;}
      return heikin(rows,sym.ha);
    }
    function heikin(rows,kinds){
      if(kinds)for(var kind of kinds.split('~'))if(kind)rows=kind==='HA'?haCandles(rows):priceCandles(rows,JSON.parse(kind.slice(2)));
      return rows;
    }
    // Renko, line break, Kagi and point & figure candles from normal ones, by the usual definitions, on closes. Each stands at the end of the
    // candle that completed it, so several can share one candle and none is seen early. A size from the ATR or a percentage is the one known
    // at that candle: TradingView uses today's for the whole past, which an old candle could not know.
    function priceCandles(rows,q){
      var out=[],step=info.mintick>0?info.mintick:0,kind=q[0],style=q[1],param=q[2],first=rows[0];if(!first)return rows;
      var atr=null,sum=0,sized=style==='ATR',vol=0,hi=-Infinity,lo=Infinity,size=0,dir=0,open=null,close=null;
      function push(b,o,c,h,l){out.push({time:b.time,end:b.end,open:o,close:c,high:Math.max(o,c,h??o),low:Math.min(o,c,l??o),volume:vol});vol=0;}
      function sizeAt(b,i){
        if(sized){var before=i?rows[i-1].close:null,tr=before===null?b.high-b.low:Math.max(b.high-b.low,Math.abs(b.high-before),Math.abs(b.low-before));if(i<param){sum+=tr;atr=i===param-1?sum/param:null;}else atr=(atr*(param-1)+tr)/param;}
        var v=sized?atr:style==='PercentageLTP'?b.close*param/100:param;if(!isNum(v)||v<=0)return 0;
        return step?Math.max(step,Math.round(v/step)*step):v;
      }
      var near=1e-9*Math.max(1,Math.abs(first.close));
      rows.forEach((b,i)=>{
        steps++;vol+=b.volume||0;hi=Math.max(hi,b.high);lo=Math.min(lo,b.low);
        var c=b.close;
        if(kind==='linebreak'){
          if(open===null){open=c;return;}
          var last=out[out.length-1];
          if(!last){if(c!==open)push(b,open,c);return;}
          var up=last.close>last.open,part=out.slice(-param),top=Math.max(...part.map(x=>x.high)),bottom=Math.min(...part.map(x=>x.low));
          if(c>(up?last.close:top))push(b,up?last.close:last.open,c);else if(c<(up?bottom:last.close))push(b,up?last.open:last.close,c);
          return;
        }
        var now=sizeAt(b,i);if(!now)return;
        if(kind==='renko'){
          var prices=q[4]==='OHLC'?(b.high-b.open<b.open-b.low?[b.open,b.high,b.low,c]:[b.open,b.low,b.high,c]):[c];
          for(var price of prices){
            if(open===null){open=close=price;size=now;continue;}
            for(var n=0;n<5000;n++){
              var upFrom=Math.max(open,close),downFrom=Math.min(open,close),wayUp=price>=upFrom+size-near;
              if(!wayUp&&price>downFrom-size+near)break;
              var o=wayUp?upFrom:downFrom,e=o+(wayUp?size:-size);
              push(b,o,e,q[3]&&!wayUp?hi:undefined,q[3]&&wayUp?lo:undefined);open=o;close=e;size=now;hi=-Infinity;lo=Infinity;steps++;
            }
          }
          return;
        }
        // Kagi and point & figure: a line or column is handed out once the price has turned, because until then it still grows
        if(kind==='kagi'){
          if(open===null){open=close=c;return;}
          if(!dir){if(Math.abs(c-open)>=now-near){dir=c>open?1:-1;close=c;}return;}
          if((c-close)*dir>0)close=c;else if((close-c)*dir>=now-near){push(b,open,close);open=close;close=c;dir=-dir;}
          return;
        }
        var rev=q[4],cell=(v,up)=>(up?Math.floor(v/size+1e-9):Math.ceil(v/size-1e-9))*size,H=q[3]==='hl'?b.high:c,L=q[3]==='hl'?b.low:c;
        if(open===null){size=now;open=close=cell(c,true);return;}
        if(!dir){var h0=cell(H,true),l0=cell(L,false);if(h0>open+near){dir=1;close=h0;}else if(l0<open-near){dir=-1;close=l0;}return;}
        var ahead=cell(dir>0?H:L,dir>0),back=cell(dir>0?L:H,dir<0);
        if((ahead-close)*dir>near)close=ahead;
        else if((close-back)*dir>=rev*size-near){push(b,open,close);open=close-dir*size;size=now;close=back;dir=-dir;}
      });
      return out;
    }
    function haCandles(rows){
      {var o=null,cl=null;rows=rows.map(b=>{var c4=(b.open+b.high+b.low+b.close)/4,op=o===null?(b.open+b.close)/2:(o+cl)/2;o=op;cl=c4;return {...b,open:op,close:c4,high:Math.max(b.high,op,c4),low:Math.min(b.low,op,c4)};});}
      return rows;
    }
    // The script read once for all its request.security runs: each gets a fresh copy of the tree, because a run leaves its own marks on it.
    var readOnce=null;
    function freshTree(into){
      if(!readOnce){var not=Object.create(null);readOnce={tree:linkLibraries(code,opts.librarySources,true,opts.ownLibrary,not),not};}
      Object.assign(into,readOnce.not);return copyTree(readOnce.tree,new Map());
    }
    function runElsewhere(rows,tf,sym){
      // Resolve identity from the actual feed, including broker aliases.
      // Keep the main chart identifier stable across every capture and replay.
      var syminfo=info;
      if(sym.key!=='self'&&typeof opts.syminfoOf==='function'){
        syminfo={...requestedInfo(sym),main_tickerid:info.main_tickerid??symbolName('syminfo.tickerid')};
      }
      var budget=BUDGET,res;
      var timezone=syminfo===info?opts.timezone:syminfo.timezone||opts.timezone;
      try{res=pineRun(code,rows,{...opts,syminfo,timezone,baseSec:tf.sec,treeOf:opts.openScripts===true?opts.treeOf||freshTree:undefined,capture:{sites:Object.create(null),sec:tf.sec,unit:tf.unit,mainPeriod},security:undefined,magnifierBars:undefined,externalSeries:undefined,realtimeTicks:undefined,realtimeBars:undefined,realtimeStrategy:undefined,discover:undefined,budget});}
      finally{BUDGET=budget;}
      return {sites:res.captured,late:res.late||{}};
    }
    // A name of Pine's own that is read back in time (strategy.closedtrades[1]) and a request that stands inside an if or a loop are worked
    // out on every candle, whether or not that block runs on it, as TradingView does.
    var pastOf=Object.create(null),pastList=[],lateList=[],lateRows=Object.create(null);
    function everyBarList(){
      var rooted=(x,names)=>{var hit=false;(function look(q){if(hit||!q||typeof q!=='object')return;if(Array.isArray(q)){q.forEach(look);return;}if(q.k==='name'&&typeof q.v==='string'&&names.has(q.v.split('.')[0])){hit=true;return;}for(var key in q)if(key!=='histBy')look(q[key]);})(x);return hit;};
      (function walk(x,local,deep){
        if(!x||typeof x!=='object')return;
        if(Array.isArray(x)){
          if(deep)x.forEach(q=>{if(q&&q.k==='decl')local.add(q.name);if(q&&q.k==='tup')q.names.forEach(z=>local.add(z));if(q&&q.target)(q.target.names||[q.target.name]).forEach(z=>local.add(z));});
          x.forEach(q=>walk(q,local,deep));return;
        }
        if(x.k==='type'||x.k==='enum')return;
        if(x.k==='idx'&&x.a&&x.a.k==='name'&&!x.a.libraryConstant&&!SERIES[x.a.v]&&!x.a.v.startsWith('barstate.')&&!pastOf[x.a.v]){pastOf[x.a.v]=[];pastList.push({...x.a,id:'past:'+x.a.v});}
        var inner=local,below=deep;
        if(['fn','for','forin','while','if','switch'].includes(x.k)){inner=new Set(local);below=true;['name','key','item','index','value','v','i'].forEach(q=>{if(x.k!=='fn'&&typeof x[q]==='string')inner.add(x[q]);});(x.params||[]).forEach(q=>inner.add(typeof q==='string'?q:q.name));(x.names||x.vars||[]).forEach(q=>inner.add(q));if(x.target&&deep)(x.target.names||[x.target.name]).forEach(z=>inner.add(z));}
        if(inOther&&x.k==='call'&&x.f&&/^(?:request\.)?security(?:_lower_tf)?$/.test(x.f.v||'')){var e0=x.args[2]||x.named.expression;if(e0)lateList.push({c:x,e:e0,names:inner});}
        for(var key in x)if(key!=='histBy'&&key!=='target')walk(x[key],inner,below);
      })(prog,new Set(),false);
      lateList=lateList.filter(q=>!rooted(q.e,q.names));
    }
    function everyBar(){
      var keep=path;path='';
      try{
        for(var i=pastList.length-1;i>=0;i--){var q=pastList[i];if(G[q.v]){pastList.splice(i,1);delete pastOf[q.v];continue;}try{pastOf[q.v][bar]=lookup(q.v,null,q);}catch(_){pastList.splice(i,1);delete pastOf[q.v];}}
        for(var j=lateList.length-1;j>=0;j--){
          var late=lateList[j],site='/'+late.c.id,seen=inOther.sites[site];if(seen&&bar in seen)continue;
          try{var lateRow=lateRows[late.c.id]||(lateRows[late.c.id]=[]);lateRow[bar]=asItStood(ev(late.e,null),lateRow[bar-1],0);}catch(_){lateList.splice(j,1);}
        }
      }finally{path=keep;}
    }
    // what a run on other candles gave for one request: where its own block did not run, the value worked out on every candle
    function captured(res,site,id){
      var own=res.sites[site]||[],late=res.late[id];if(!late)return own;
      var all=late.slice();own.forEach((v,i)=>{all[i]=v;});return all;
    }
    // str.match for a pattern with a repeat inside a repeat, which the browser's own matcher can take for ever on. The pattern becomes a
    // small program and each step of it is tried once at each letter, first choice first, so the answer is the same and the time is bounded.
    // undefined = not handled (look-ahead, back references, a pattern too large).
    function steadyMatch(re,text){
      var i=0,made=0,no={};
      function add(prog,q){if(++made>4000)throw no;prog.push(q);return prog;}
      function one(src){var t=new RegExp('^(?:'+src+')$');return {op:'c',test:ch=>t.test(ch)};}
      function alt(){var L=[seq()];while(re[i]==='|'){i++;L.push(seq());}return L.length>1?{k:'alt',L}:L[0];}
      function seq(){var L=[];while(i<re.length&&re[i]!=='|'&&re[i]!==')'){var x=atom(),m;if((m=/^(?:([*+?])|\{(\d+)(,?)(\d*)\})(\??)/.exec(re.slice(i)))){i+=m[0].length;var lo=m[1]?(m[1]==='+'?1:0):+m[2],hi=m[1]?(m[1]==='?'?1:Infinity):m[3]?(m[4]?+m[4]:Infinity):+m[2];if(lo>200||(hi!==Infinity&&hi>200))throw no;x={k:'rep',x,lo,hi,lazy:!!m[5]};}L.push(x);}return {k:'seq',L};}
      function atom(){
        var ch=re[i];
        if(ch==='('){i++;if(re[i]==='?'){if(re[i+1]!==':')throw no;i+=2;}var g=alt();i++;return g;}
        if(ch==='['){var from=i;i++;if(re[i]==='^')i++;while(re[i]!==']'){if(re[i]==='\\')i++;i++;}i++;return one(re.slice(from,i));}
        if(ch==='\\'){var e=re[i+1];if(/[1-9kpPux]/.test(e)&&e!=='x'&&e!=='u')throw no;if(e==='b'||e==='B'){i+=2;return {op:e};}var n=e==='x'?4:e==='u'?6:e==='c'?3:2,src=re.slice(i,i+n);i+=n;return one(src);}
        i++;if(ch==='^'||ch==='$')return {op:ch};return ch==='.'?one('.'):{op:'c',test:q=>q===ch};
      }
      function emit(x,P){
        if(x.op){add(P,x);return;}
        if(x.k==='seq'){x.L.forEach(q=>emit(q,P));return;}
        if(x.k==='alt'){var ends=[];x.L.forEach((q,j)=>{if(j===x.L.length-1){emit(q,P);return;}var sp={op:'split'};add(P,sp);sp.a=P.length;emit(q,P);var jp={op:'jump'};add(P,jp);ends.push(jp);sp.b=P.length;});ends.forEach(q=>{q.a=P.length;});return;}
        for(var k=0;k<x.lo;k++)emit(x.x,P);
        var fork=(P)=>{var sp={op:'split'};add(P,sp);return sp;},set=(sp,inn,out)=>{sp.a=x.lazy?out:inn;sp.b=x.lazy?inn:out;};
        if(x.hi===Infinity){var top=P.length,sp=fork(P),inn=P.length;emit(x.x,P);add(P,{op:'jump',a:top});set(sp,inn,P.length);}
        else{var L=[];for(var m=x.lo;m<x.hi;m++){var s2=fork(P);L.push([s2,P.length]);emit(x.x,P);}L.forEach(q=>set(q[0],q[1],P.length));}
      }
      try{
        var tree=alt();if(i<re.length)throw no;var P=[];emit(tree,P);add(P,{op:'end'});if(P.length*(text.length+1)>4e6)throw no;
        var word=q=>q>=0&&q<text.length&&/\w/.test(text[q]),seen=new Uint8Array(P.length*(text.length+1));
        // a place that failed once fails from every later start as well, so one table serves them all
        for(var start=0;start<=text.length;start++){
          var stack=[[0,start]];
          while(stack.length){var top2=stack.pop(),pc=top2[0],at=top2[1],id=pc*(text.length+1)+at;if(seen[id])continue;seen[id]=1;var q=P[pc];
            if(q.op==='end')return text.slice(start,at);
            if(q.op==='split'){stack.push([q.b,at],[q.a,at]);}else if(q.op==='jump')stack.push([q.a,at]);
            else if(q.op==='c'){if(at<text.length&&q.test(text[at]))stack.push([pc+1,at+1]);}
            else if(q.op==='^'?at===0:q.op==='$'?at===text.length:(word(at-1)!==word(at))===(q.op==='b'))stack.push([pc+1,at]);}
        }
        return '';
      }catch(e){if(e===no)return undefined;throw e;}
    }
    // A list, map, matrix or object goes on changing after the candle it was asked on: keep it as it stood then, or an early candle would
    // show what later ones put in it. An unchanged one is not copied again.
    function asItStood(v,before,depth){
      if(v===null||typeof v!=='object'||depth>6)return v;
      var was=before&&typeof before==='object'?before:null;
      if(Array.isArray(v)){var same=Array.isArray(was)&&was.length===v.length,list=v.map((q,i)=>{var z=asItStood(q,was&&was[i],(depth||0)+1);if(same&&z!==was[i])same=false;return z;});return same?was:list;}
      if(v.udt&&v.fields){var f=Object.create(null),old=was&&was.udt===v.udt?was.fields:null,keep=!!old;for(var k in v.fields){f[k]=asItStood(v.fields[k],old&&old[k],(depth||0)+1);if(keep&&f[k]!==old[k])keep=false;}return keep?was:Object.assign({},v,{fields:f});}
      if(v.collection&&v.v instanceof Map){var m=new Map(),om=was&&was.v instanceof Map?was.v:null,eq=!!om&&om.size===v.v.size;v.v.forEach((q,k)=>{var z=asItStood(q,om&&om.get(k),(depth||0)+1);if(eq&&!(om.has(k)&&om.get(k)===z))eq=false;m.set(k,z);});return eq?was:Object.assign({},v,{v:m});}
      if(v.collection&&Array.isArray(v.v)){var o=was&&Array.isArray(was.v)?was.v:null,items=asItStood(v.v,o,(depth||0)+1);return o&&items===o&&was.rows===v.rows&&was.cols===v.cols?was:Object.assign({},v,{v:items});}
      return v;
    }
    // Narrow overloads only when syntax establishes an argument's type.
    // Unknown expressions must not execute merely to inspect a return shape.
    function lowerCandidate(fn,call){
      const params=fn.parameters;
      if(call.args.length>params.length||Object.keys(call.named).some(k=>!params.some(p=>p.name===k)))return false;
      return params.every((p,i)=>{
        const arg=call.args[i]||call.named[p.name];
        if(!arg)return !!p.defaultValue;
        if(call.args[i]&&call.named[p.name])return false;
        if(!p.type)return true;
        if(arg.k==='lit')return typeMatches(arg.v,p.type);
        if(arg.k==='name'&&FLOATS.test(arg.v))return p.type==='float';
        return true;
      });
    }
    // Without intrabars there is no sample value to inspect. Recover the
    // shape from the expression without running user code on the chart.
    function lowerWidth(expr,depth=0,seen=new Map()){
      if(!expr||depth>24)return undefined;
      const widthOf=x=>lowerWidth(x,depth+1,seen);
      if(expr.k==='expr')return widthOf(expr.e);
      if(expr.k==='if'||expr.k==='switch'){
        const tails=[];
        if(expr.k==='if'){
          for(let arm=expr;arm;arm=arm.els)tails.push(arm.body.at(-1));
        }else for(const arm of expr.arms)tails.push(arm.e||arm.body?.at(-1));
        let width;
        for(const tail of tails){
          const next=widthOf(tail);
          if(next===undefined)continue;
          if(width!==undefined&&width!==next)throw fail('Tuple arity mismatch between conditional branches',expr.ln);
          width=next;
        }
        return width;
      }
      if(expr.k==='tuple')return expr.items.length;
      if(['for','forin','while'].includes(expr.k))return widthOf(expr.body.at(-1));
      if(['decl','tup','once','break','continue'].includes(expr.k))return undefined;
      if(expr.k!=='call')return 0;
      const name=expr.f.v,defs=fns[name];
      if(defs?.length){
        const candidates=defs.length===1?defs:defs.filter(fn=>lowerCandidate(fn,expr));
        if(candidates.length!==1)return undefined;
        const fn=candidates[0];
        if(seen.has(fn))return seen.get(fn);
        seen.set(fn,undefined);
        const width=widthOf(fn.e||fn.body?.at(-1));
        seen.set(fn,width);
        return width;
      }
      if(/^ta\.(bb|kc|macd|dmi)$/.test(name))return 3;
      if(name==='ta.supertrend')return 2;
      return undefined;
    }
    function requestSecurity(c,a,lower,env){
      var site=path+'/'+c.id,exprNode=c.args[2]||c.named.expression;if(!exprNode)throw fail('request.security needs an expression',c.ln);
      if(inOther){
        var held=ev(exprNode,env),tf0=timeframeOf(a(1,'timeframe',''),c.ln);var heldList=inOther.sites[site]||(inOther.sites[site]=[]);heldList[bar]=asItStood(held,heldList[bar-1],0);
        var own0=tf0.sec===baseSec;
        if(lower)return Array.isArray(held)?held.map(q=>({collection:'array',v:own0?[q]:[]})):{collection:'array',v:own0?[held]:[]};
        return own0?held:blank(held);
      }
      var st=secured[site];
      if(!st||st.symArg!==a(0,'symbol')||st.tfArg!==a(1,'timeframe','')){
        var symArg=a(0,'symbol'),tfArg=a(1,'timeframe',''),sym=symbolOf(symArg),tf=timeframeOf(tfArg,c.ln),opt=(i,k)=>/_on$/.test(String(lower?'':a(i,k,'')));
        if(lower&&tf.sec>baseSec){
          if(a(5,'ignore_invalid_timeframe',false)!==true)
            throw fail('request.security_lower_tf requires a timeframe lower than or equal to the chart timeframe',c.ln);
          const width=lowerWidth(exprNode);
          return width?Array(width).fill(null):null;
        }
        if(!lower&&typeof a(3,'gaps','')==='string'&&/lookahead/.test(a(3,'gaps',''))){if(!opts.openScripts)throw fail('The fourth value of request.security is gaps; name lookahead = …',c.ln);noteOnce('gapslook','The fourth value of request.security is gaps. The lookahead given there is not used: only closed candles are read.');}
        st=secured[site]={symArg,tfArg,sym,tf,gaps:opt(3,'gaps'),ahead:opt(4,'lookahead')&&!(sym.bricks&&tf.sec>baseSec),at:-1};
        if(lower)st.width=lowerWidth(exprNode);
        if(opts.discover){opts.discover.push({symbol:sym.key,sec:tf.months?86400:tf.sec,key:tf.key,months:tf.months||0,lower});st.probe=true;}
        else{
          st.rows=contextRows(sym,tf);
          if(st.rows){
            var key=sym.key+':'+tf.key+':'+tf.unit+(sym.ha?':'+sym.ha:''),memo=secured['#'+key]||(secured['#'+key]={vals:runElsewhere(st.rows,tf,sym)});
            st.vals=captured(memo.vals,site,c.id);
            if(st.ahead&&tf.sec>baseSec){
              // lookahead_on shows a candle's value from its first moment. That is only honest when the value does not use the part of
              // the candle still to come, so change the end of a few candles and see whether the value moves.
              if(leaks(st.rows,tf,site,st.vals,c.id,sym)){st.ahead=false;noteOnce('ahead','lookahead_on without [1] would show each higher candle’s final values before it closed. Closed candles are used, so nothing looks into the future; TradingView’s history will look better than it traded.');}
            }
          }
        }
      }
      if(st.probe){var own=ev(exprNode,env);return lower?(Array.isArray(own)?own.map(()=>({collection:'array',v:[]})):{collection:'array',v:[]}):own;}
      var b=B[bar],stop=b.end||periodClose(b.time,{sec:baseSec}),rows=st.rows,wide=st.width;
      if(!rows){if(lower)return wide?Array.from({length:wide},()=>({collection:'array',v:[]})):{collection:'array',v:[]};return blank(ev(exprNode,env));}
      if(lower){
        // A fill recalculation can request the same chart bar more than once.
        var i0=st.cursor||0;
        while(i0<rows.length&&rows[i0].time<b.time)i0++;
        st.cursor=i0;
        var i1=i0;while(i1<rows.length&&rows[i1].end<=stop)i1++;steps+=i1-i0;
        var part=st.vals.slice(i0,i1);
        // A loop may skip every iteration on every intrabar. Each tuple
        // component still needs one missing element per available candle.
        if(st.sampleWidth===undefined){
          const first=st.vals.find(v=>v!=null);
          st.sampleWidth=Array.isArray(first)?first.length:first==null?wide||0:0;
        }
        return st.sampleWidth?Array.from({length:st.sampleWidth},(_,k)=>({collection:'array',v:part.map(v=>v?v[k]:null)})):{collection:'array',v:part.map(v=>v===undefined?null:v)};
      }
      if(st.bar!==bar){
        st.bar=bar;st.was=st.at;
        if(st.ahead&&st.tf.sec<baseSec){
          // First available intrabar, even if no candle opened on the boundary.
          // Carry the previous selection across a wholly empty chart interval.
          var ix=st.cursor||0;
          while(ix<rows.length&&rows[ix].time<b.time)ix++;
          st.cursor=ix;
          if(ix<rows.length&&rows[ix].end<=stop)st.at=ix;
        }else while(st.at+1<rows.length&&(st.ahead?rows[st.at+1].time<=b.time:rows[st.at+1].end<=stop))st.at++;
      }
      var value=st.at<0?undefined:st.vals[st.at],empty=st.vals.find(v=>v!=null);
      if(value===undefined||st.gaps&&st.at===st.was)return blank(value===undefined?empty===undefined?ev(exprNode,env):empty:value);
      return value;
    }
    // nothing there yet: na of the same shape; Pine v6 has no empty bool, so a condition reads false
    function blank(v){return Array.isArray(v)?v.map(blank):BR.v6&&typeof v==='boolean'?false:null;}
    function leaks(rows,tf,site,vals,id,sym){
      var N=rows.length,same=(x,y)=>Array.isArray(x)&&Array.isArray(y)?x.every((q,i)=>same(q,y[i])):x===y||isNum(x)&&isNum(y)&&Math.abs(x-y)<=1e-9*Math.max(1,Math.abs(x));
      for(var k=1;k<=6;k++){
        var at=Math.min(N-1,Math.max(1,Math.round(N*k/6)-1)),b=rows[at],span=(b.high-b.low||Math.abs(b.close)*.01)*3;
        for(var way of [1,-1]){
          var cut=rows.slice(0,at+1);cut[at]={...b,close:b.close+way*span,high:Math.max(b.high,b.close+way*span)+span,low:Math.min(b.low,b.close+way*span)-span,volume:(b.volume||0)*3+7};
          var got=captured(runElsewhere(cut,tf,sym),site,id)[at];if(!same(got===undefined?null:got,vals[at]===undefined?null:vals[at]))return true;
        }
      }
      return false;
    }
    function moreCall(f,c,env,a){
      var m;
      switch(f){
        case 'request.security':case 'security':case 'request.security_lower_tf':
          if(!opts.openScripts)return MISSING; // the plain runner has no candles of other timeframes to give
          return requestSecurity(c,a,f==='request.security_lower_tf',env);
        case 'request.currency_rate':var rateFrom=a(0,'from'),rateTo=a(1,'to');if(rateFrom===rateTo||(opts.openScripts&&(rateFrom===''||rateTo==='')))return 1;noteOnce('rate','Exchange rates are not requested here, so request.currency_rate reads na.');return null;
        case 'request.financial':case 'request.economic':case 'request.dividends':case 'request.earnings':case 'request.splits':case 'request.quandl':case 'request.seed':case 'request.footprint':case 'financial':case 'earnings':case 'dividends':case 'splits':case 'quandl':
          noteOnce('facts','No company or economic figures are available here, so '+f+' reads na.');var shape=f==='request.seed'?c.args[2]||c.named.expression:null;return shape&&shape.k==='tuple'?shape.items.map(()=>null):null;
        case 'syminfo.prefix':case 'syminfo.ticker':{var full=a(0,'symbol');if(typeof full!=='string')return null;var cut=full.indexOf(':');return f==='syminfo.prefix'?cut<0?'':full.slice(0,cut):full.slice(cut+1);}
        case 'ticker.new':case 'tickerid':{var exchange=a(0,'prefix');return (exchange?exchange+':':'')+a(1,'ticker');}case 'ticker.modify':case 'ticker.standard':return a(0,f==='ticker.modify'?'tickerid':'symbol',lookup('syminfo.tickerid',null,c));
        case 'ticker.inherit':return a(1,'symbol');case 'ticker.heikinashi':case 'heikinashi':return 'HA~'+a(0,'symbol');
        case 'ticker.renko':case 'ticker.linebreak':case 'ticker.kagi':case 'ticker.pointfigure':case 'renko':case 'linebreak':case 'kagi':case 'pointfigure':{
          var brick=f.replace('ticker.',''),pf=brick==='pointfigure',lined=brick==='linebreak'||brick==='kagi',how=lined?'':a(pf?2:1,'style','ATR'),amount=brick==='linebreak'?a(1,'number_of_lines',3):brick==='kagi'?a(1,'reversal',a(2,'param',null)):a(pf?3:2,'param',14),extra=brick==='renko'?[a(3,'request_wicks',false)===true,String(a(4,'source','Close')).toUpperCase()]:pf?[String(a(1,'source','close')).toLowerCase(),a(4,'reversal',3)]:[];
          if(!lined&&!['ATR','Traditional','PercentageLTP'].includes(how))throw fail(f+' style is "ATR", "Traditional" or "PercentageLTP"',c.ln);
          if(!isNum(amount)||amount<=0||(brick==='linebreak'||how==='ATR')&&(!Number.isInteger(amount)||amount>1000)||pf&&!(Number.isInteger(extra[1])&&extra[1]>0))throw fail(f+' needs a size above zero',c.ln);
          noteOnce('charttype','Renko, line break, Kagi and point & figure candles are built from the closes loaded here'+(how&&how!=='Traditional'?'; their size follows the '+(how==='ATR'?'ATR':'price')+' known at each candle, where TradingView uses today’s for the whole past':'')+', so their levels can differ from TradingView’s.');
          return 'CT'+JSON.stringify([brick,how,amount,...extra])+'~'+a(0,'symbol');}
        case 'max_bars_back':return null;
        case 'timeframe.from_seconds':return timeframeFromSeconds(a(0,'seconds'));
        case 'input.text_area':return opts.openScripts&&typeof a(0,'defval','')==='string'?pineInput('input.string',c,a):a(0,'defval','');
        case 'input.enum':return enumInput(c,a);
        case 'str.match':{var hay=a(0,'source'),re=a(1,'regex');if(hay==null||re==null)return '';if(re.length>200||String(hay).length>(opts.openScripts?20000:4096))throw fail('str.match text is too long',c.ln);if(/\([^)]*[+*][^)]*\)[+*{]/.test(re)){if(!opts.openScripts)throw fail('This regular expression can take unlimited time',c.ln);try{new RegExp(re);}catch(_){throw fail('Invalid regular expression',c.ln);}var slow=steadyMatch(re,String(hay));if(slow===undefined)throw fail('This regular expression can take unlimited time',c.ln);return slow;}try{var hit=new RegExp(re).exec(hay);return hit?hit[0]:'';}catch(_){throw fail('Invalid regular expression',c.ln);}}
        case 'str.format_time':{var when=a(0,'time');if(when==null&&opts.openScripts)when=0;return when==null?'NaN':dateText(when,a(1,'format',"yyyy-MM-dd'T'HH:mm:ssZ"),a(2,'timezone',null)||opts.timezone||'UTC',c.ln);}
        case 'log.info':case 'log.warning':case 'log.error':{if(!out.logs)out.logs=[];var said=c.args.length>1?formatText(String(a(0)),i=>a(i+1),c.ln):a(0,'message');out.logs.push({bar,time:B[bar].time,level:f.slice(4),text:String(said).slice(0,500)});if(out.logs.length>200)out.logs.shift();return null;}
        case 'library':return null;
        case 'color':case 'string':case 'line':case 'label':case 'box':case 'table':case 'linefill':case 'polyline':return c.args.length>1&&f==='color'?withAlpha(a(0),a(1)):a(0,'x',null);
        case 'bgcolor':case 'barcolor':{var tint=a(0,'color');if(c.named.transp&&okCol(tint))tint=withAlpha(tint,a(-1,'transp'));var row=(f==='bgcolor'?out.backgrounds||(out.backgrounds={}):out.barColors||(out.barColors={}));var id=path+'/'+c.id;if(f==='bgcolor'&&opts.openScripts&&a(-1,'force_overlay',false)===true)(out.overRows||(out.overRows={}))[id]=true;if(!row[id])row[id]=new Array(n).fill(null);var slide=opts.openScripts?a(1,'offset',0):0,spot=bar+(isNum(slide)?Math.trunc(slide):0);if(spot>=0&&spot<n)row[id][spot]=okCol(tint)?tint:null;return null;}
        case 'fill':{var one=a(0,'plot1',null)??a(-1,'hline1',null),two=a(1,'plot2',null)??a(-1,'hline2',null),fid=path+'/'+c.id,rec=(out.fills||(out.fills=[])).find(q=>q.id===fid);if(!one||!two)return null;var grad=c.args.length>=6||c.named.top_color,fc=grad?(a(4,'top_color',null)||a(5,'bottom_color',null)):a(2,'color',null);if(!rec){rec={id:fid,a:one.ref,b:two.ref,color:null,cols:new Array(n).fill(null)};out.fills.push(rec);}if(okCol(fc)){rec.color=rec.color||fc;rec.cols[bar]=fc;}if(grad&&opts.openScripts){var hiV=a(2,'top_value',null),loV=a(3,'bottom_value',null),hiC=a(4,'top_color',null),loC=a(5,'bottom_color',null);if(!rec.grad)rec.grad=new Array(n).fill(null);if(isNum(hiV)&&isNum(loV))rec.grad[bar]=[hiV,loV,okCol(hiC)?hiC:null,okCol(loC)?loC:null];else rec.cols[bar]=null;}return null;}
        case 'plotarrow':{var way=a(0,'series');return markPlot(c,a(1,'title',''),isNum(way)&&way!==0?(way>0?B[bar].low:B[bar].high):null,way>0?a(2,'colorup','#089981'):a(3,'colordown','#f23645'),way,a);}
        case 'plotcandle':case 'plotbar':{var q4=[a(0,'open'),a(1,'high'),a(2,'low'),a(3,'close')],cid=path+'/'+c.id,cd=(out.candles||(out.candles=[])).find(q=>q.id===cid),cc=a(5,'color',null);if(!cd){cd={id:cid,title:String(a(4,'title','')||'Candles').slice(0,40),v:new Array(n).fill(null),cols:new Array(n).fill(null)};if(opts.openScripts&&a(-1,'force_overlay',false)===true)cd.over=true;out.candles.push(cd);}var whole=q4.every(isNum);if(opts.openScripts){if(f==='plotbar')cd.bars=true;else for(var [side,place] of [['wickcolor',6],['bordercolor',10]]){var tone=a(place,side,null);if(okCol(tone)){(cd[side]||(cd[side]=new Array(n).fill(null)))[bar]=tone;}}}cd.v[bar]=whole?[q4[0],Math.max(...q4),Math.min(...q4),q4[3]]:null;cd.cols[bar]=okCol(cc)?cc:null;return null;}
      }
      if(pineVer<5||!versionMatch){
        if(f==='iff')return a(0)?a(1):a(2);
        if(f==='offset')return T.prev(S(c),num(a(0,'source')),a(1,'offset'))
        if(f==='random')return moreCall('math.random',c,env,a);
        if(f==='tonumber')return callAs('str.tonumber',c,env);
        if(/^(alma|percentile_nearest_rank|percentile_linear_interpolation|percentrank|cog|bbw|kc|kcw|dmi|wpr|median|mode|range|sar|tsi|obv|accdist|pvt|nvi|pvi|iii|wvad|wad|rci)$/.test(f))return ta(f,c,env,c);
        if(/^(avg|sum|sin|cos|tan|asin|acos|atan|log10|todegrees|toradians|round_to_mintick)$/.test(f))return callAs('math.'+f,c,env);
      }
      if(f==='math.random'){var rs=S(c),lo=num(a(0,'min',0))??0,hi=num(a(1,'max',1))??1,seed=num(a(2,'seed',null));if(rs.r==null)rs.r=((seed??(c.id*7919+17))|0)>>>0;rs.r=(rs.r+0x6D2B79F5)>>>0;var z=rs.r;z=Math.imul(z^z>>>15,z|1);z^=z+Math.imul(z^z>>>7,z|61);noteOnce('random','math.random gives a repeatable sequence here, not TradingView’s.');return lo+(hi-lo)*(((z^z>>>14)>>>0)/4294967296);}
      return MISSING;
    }
    var MISSING={};
    function callAs(name,c,env){var q=c._as||(c._as=Object.assign({},c,{f:Object.assign({},c.f,{v:name})}));return call(q,env);}
    function markPlot(c,title,val,col,way,a){var key=path+'/'+c.id,p=plotOf[key];if(!p){p=plotOf[key]={title:String(title||'').slice(0,40),color:null,w:1.5,hist:false,dots:true,v:new Array(n).fill(null),cols:null};out.plots.push(p);}if(opts.openScripts){if(!p.look){var off=a(4,'offset',0),lowest=a(5,'minheight',5),tallest=a(6,'maxheight',100);p.look={k:'arrow',off:isNum(off)?Math.trunc(off):0,min:isNum(lowest)?lowest:5,max:isNum(tallest)?tallest:100,mag:new Array(n).fill(null)};if(a(-1,'force_overlay',false)===true)p.look.over=true;}p.look.mag[bar]=isNum(way)&&way!==0?way:null;}p.v[bar]=val;if(val!==null&&okCol(col)){if(p.color==null)p.color=col;else if(col!==p.color&&!p.cols)p.cols=new Array(n).fill(p.color);if(p.cols)p.cols[bar]=col;}return null;}
    // The short name of a zone (EDT, BST, GMT); a zone without one shows its offset.
    function zoneName(t,zone,off){
      var plain=(off<0?'-':'+')+String(Math.floor(Math.abs(off)/60)).padStart(2,'0')+String(Math.abs(off)%60).padStart(2,'0');
      if(zone==='UTC'||zone==='GMT')return 'GMT';if(zone==='Etc/UTC')return 'UTC';
      if(!/\//.test(String(zone)))return off?'GMT'+plain.slice(0,3)+':'+plain.slice(3):'GMT';
      try{for(var lang of ['en-US','en-GB','en-AU']){var hit=new Intl.DateTimeFormat(lang,{timeZone:zone,timeZoneName:'short'}).formatToParts(new Date(t)).find(x=>x.type==='timeZoneName');if(hit&&/^[A-Z]{3,5}$/.test(hit.value))return hit.value;}}catch(e){}
      return ({'Asia/Tokyo':'JST','Asia/Kolkata':'IST','Asia/Hong_Kong':'HKT','Asia/Singapore':'SGT','Asia/Shanghai':'CST','Europe/Moscow':'MSK'})[zone]||plain;
    }
    function dateText(t,fmt,zone,ln){
      var q=localParts(t,zone,ln),off=Math.round((Date.UTC(q.year,q.month-1,q.day,q.hour,q.minute,q.second)-Math.floor(t/1000)*1000)/60000),two=x=>String(x).padStart(2,'0');
      var MN=['January','February','March','April','May','June','July','August','September','October','November','December'],DN={Sun:'Sunday',Mon:'Monday',Tue:'Tuesday',Wed:'Wednesday',Thu:'Thursday',Fri:'Friday',Sat:'Saturday'};
      return String(fmt).replace(/'([^']*)'|yyyy|yy|y|MMMM|MMM|MM|M|dd|d|HH|H|hh|h|mm|m|S+|ss|s|EEEE|EEE|EE|E|a|Z|zzz|zz|z/g,function(k,lit){
        if(lit!==undefined)return lit;
        if(k[0]==='S')return String(((t%1000)+1000)%1000).padStart(k.length,'0');
        switch(k){case 'yyyy':case 'y':return q.year;case 'yy':return two(q.year%100);case 'MMMM':return MN[q.month-1];case 'MMM':return MN[q.month-1].slice(0,3);case 'MM':return two(q.month);case 'M':return q.month;case 'dd':return two(q.day);case 'd':return q.day;case 'HH':return two(q.hour);case 'H':return q.hour;case 'hh':return two(q.hour%12||12);case 'h':return q.hour%12||12;case 'mm':return two(q.minute);case 'm':return q.minute;case 'ss':return two(q.second);case 's':return q.second;case 'EEEE':return DN[q.weekday];case 'EEE':case 'EE':case 'E':return q.weekday;case 'a':return q.hour<12?'AM':'PM';case 'z':case 'zz':case 'zzz':return zoneName(t,zone,off);default:return (off<0?'-':'+')+two(Math.floor(Math.abs(off)/60))+two(Math.abs(off)%60);}});
    }
    // An exact tie goes to the even digit (1.25 is 1.2, 1.35 is 1.4 because it is stored a little above the tie).
    function evenFixed(x,places){
      var t=x.toFixed(places);if(places>20||!/[13579]$/.test(t))return t;
      var exact=x.toFixed(Math.min(100,places+30)),tail=exact.slice(exact.indexOf('.')+1+places);
      if(!/^50*$/.test(tail))return t;
      return exact.slice(0,exact.indexOf('.')+(places?1+places:0));
    }
    // One number through one mask, as TradingView prints it: "#.##", "$0.00", "+#;-#", "#,##0 bars". java: str.format's
    // engine, which settles a tie on the exact value (2.675 is 2.67); str.tostring rounds the printed digits (2.68).
    function maskNumber(v,mask,java){
      var parts=String(mask).split(';'),neg=v<0||Object.is(v,-0)&&java,x=Math.abs(v),own=neg&&parts.length>1,chosen=own?parts[1]:parts[0];
      var m=/^((?:'[^']*'|[^#0.,'])*)([#0,]*(?:\.[#0]*)?)(?:E(0+))?((?:'[^']*'|[^'])*)$/.exec(chosen);if(!m)return null;
      var plain=q=>q.replace(/'([^']*)'/g,(_,z)=>z||"'"),core=/[#0]/.test(m[2])?m[2]:'#',power=0;
      if(m[3]&&x){power=Math.floor(Math.log10(x));x/=10**power;}else if(m[4].includes('%'))x*=100;
      var cut=core.split('.'),whole=cut[0],frac=cut[1]||'',need=(frac.match(/0/g)||[]).length,least=(whole.match(/0/g)||[]).length,places=Math.min(frac.length,100);
      var text;if(x>=1e21)text=BigInt(x).toString()+(places?'.'+'0'.repeat(places):'');
      else text=java?evenFixed(x,places):(places<=16?roundDecimal(x,places):x).toFixed(places);
      var bits=text.split('.'),dec=bits[1]||'',int=bits[0];while(dec.length>need&&dec.endsWith('0'))dec=dec.slice(0,-1);
      if(neg&&!java&&!/[1-9]/.test(int+dec))return maskNumber(0,mask,false); // rounded to nothing: no minus sign
      int=int.padStart(least,'0');if(!least&&need&&int==='0')int='';
      var group=whole.includes(',')?whole.length-whole.lastIndexOf(',')-1:0;if(group>0)int=int.replace(new RegExp('\\B(?=(\\d{'+group+'})+$)','g'),',');
      return (neg&&!own?'-':'')+plain(m[1])+int+(dec?'.'+dec:'')+(m[3]?'E'+(power<0?'-':'')+String(Math.abs(power)).padStart(m[3].length,'0'):'')+plain(m[4]);
    }
    // A number without a mask: up to ten decimals, and 1E21 / 1.5E-22 outside that range.
    function bareNumber(v){
      var x=Math.abs(v);if(!x)return '0';
      if(x>=1e21||x<=1e-21){var e=x.toExponential(10).split('e');return (v<0?'-':'')+String(+e[0])+'E'+Number(e[1]);}
      var t=evenFixed(x,10).replace(/\.?0+$/,'');return t==='0'?'0':(v<0?'-':'')+t;
    }
    function groupDigits(x){return x.replace(/^(-?\d+)/,q=>q.replace(/\B(?=(\d{3})+$)/g,','));}
    var noArgument={};
    function formatText(pattern,value,ln){
      return pattern.replace(/''/g,'\u0001').replace(/'([^']*)'/g,(q,z)=>z.replace(/\{/g,'\u0002').replace(/\}/g,'\u0003')).replace(/\{(\d+)(?:\s*,\s*(number|date|time)\s*(?:,\s*([^{}]+?))?\s*)?\}/g,function(q,i,kind,style){
        var v=value(+i);if(v===noArgument)return '\u0002'+(+i)+'\u0003';if(v&&v.enumType)return v.title;if(v===null||v===undefined)return 'NaN';
        if(kind==='date'||kind==='time'){if(!isNum(v))return String(v);return dateText(v,style&&!/^(short|medium|long|full)$/.test(style)?style:kind==='date'?'yyyy-MM-dd':'HH:mm:ss',opts.timezone||'UTC',ln);}
        if(v&&(v.collection==='array'||v.collection==='matrix')){var one=x=>x===null||x===undefined?'NaN':x.enumType?x.title:isNum(x)?opts.openScripts?String(x):groupDigits(String(+x.toFixed(3))):String(x),line=q=>'['+q.map(one).join(', ')+']';if(v.collection==='array')return line(v.v);var rows=[];for(var k=0;k<v.rows;k++)rows.push(line(v.v.slice(k*v.cols,(k+1)*v.cols)));return '['+rows.join(', ')+']';}
        if(!isNum(v))return String(v);
        if(opts.openScripts){var shown=!kind||!style?maskNumber(v,'#,##0.###',true):style==='integer'?maskNumber(v,'#,##0',true):style==='percent'?maskNumber(v,'#,##0%',true):style==='currency'?(v<0?'-$':'$')+maskNumber(Math.abs(v),'#,##0.00',false):maskNumber(v,style,true);return shown===null?String(v):shown;}
        if(!kind||!style)return groupDigits(String(+v.toFixed(3)));
        if(style==='integer')return groupDigits(String(Math.round(v)));if(style==='percent')return groupDigits(String(Math.round(v*100)))+'%';if(style==='currency')return '$'+groupDigits(v.toFixed(2));
        var m=/^([^#0]*)([#0,]*[#0](?:\.[#0]+)?|\.[#0]+)(%?)(.*)$/.exec(style);if(!m)return String(v);
        var frac=(m[2].split('.')[1]||''),x=(m[3]?v*100:v).toFixed(frac.length),need=(frac.match(/0/g)||[]).length,bits=x.split('.'),dec=bits[1]||'';while(dec.length>need&&dec.endsWith('0'))dec=dec.slice(0,-1);
        var min0=(m[2].split('.')[0].match(/0/g)||[]).length,neg=bits[0].startsWith('-'),whole=bits[0].replace('-','').padStart(min0,'0');
        return m[1]+(neg?'-':'')+(m[2].includes(',')?groupDigits(whole):whole)+(dec?'.'+dec:'')+m[3]+m[4];
      }).replace(/\u0001/g,"'").replace(/\u0002/g,'{').replace(/\u0003/g,'}');
    }
    // which kind of name a call uses never changes, so it is read once (this ran on every candle and was the slowest part of a long script)
    var CALL_KINDS=new Map();
    function kindOf(f){
      var k=CALL_KINDS.get(f);if(k)return k;
      k=typeof f!=='string'?{}:{dotted:f.indexOf('.')>0,drawn:/^(?:line|label|box|table|linefill|polyline)\.\w+$/.test(f),all:/^(?:line|label|box|table|linefill|polyline)\.all\.\w+$/.test(f),board:/^(?:table|linefill|polyline)\./.test(f),
        tile:/^tile\.(?:table|chart)(?:\.|$)/.test(f),point:f.startsWith('chart.point.'),mark:/^(?:line|box|label)\./.test(f),list:/^(?:array|map|matrix)\./.test(f),pair:/^[A-Za-z_]\w*\.[A-Za-z_]\w*$/.test(f)};
      CALL_KINDS.set(f,k);return k;
    }
    // The calls a long script makes most (list reads, plain math, its own functions) skip the search for what a name means: that is decided once.
    var ownNames=null;
    function quickOf(c){
      if(c.f.k!=='name'||Object.keys(c.named).length)return null;
      var f=c.f.v,n=c.args.length;
      if(!f.includes('.'))return fns[f]&&!notInOwn[f]&&!/^(?:__pine_lib_\d+_)?(?:nz|na|int|float|bool|string|color|fixnan)$/.test(f)?{own:f}:null;
      names();
      var dot=f.split('.');if(dot.length!==2||notInOwn[f]||fns[f])return null;
      var need={get:1,size:0,set:2,push:1}[dot[1]];
      if(dot[0]==='array'&&!ownNames.has('array'))return need!==undefined&&n===need+1?{list:true,op:dot[1],args:c.args}:null;
      if(dot[0]==='math'&&!ownNames.has('math')){var two={max:Math.max,min:Math.min}[dot[1]],one=dot[1]==='abs'?Math.abs:null;return two&&n===2||one&&n===1?{math:two||one,args:c.args}:null;}
      if(need!==undefined&&n===need&&ownNames.has(dot[0])&&!PINE_SPACES.has(dot[0]))return {host:dot[0],op:dot[1],args:c.args};
      return null;
    }
    // the same call with its arguments already worked out (nothing is worked out twice)
    function callOn(c,env,values){var held=c.held||(c.held=Object.assign({},c,{quick:null,args:c.args.map(()=>({k:'lit',v:null}))}));return call(Object.assign({},held,{args:values.map(v=>({k:'lit',v:v}))}),env);}
    function mathCall(f,c,env,a) {
        var mf=f.slice(5), first=c.args[0]!==undefined?null:mf==='pow'?'base':mf==='sum'?'source':
          mf==='toradians'?'degrees':mf==='todegrees'?'radians':
          /^(sin|cos|tan|asin|acos|atan)$/.test(mf)?'angle':'number';
        var x=a(0,first);
        if (PINE_MATH[mf]) {var mv=isNum(x)?PINE_MATH[mf](x):null;return isNum(mv)?mv:null;}
        if(mf==='round_to_mintick'){if(!(opts.mintick>0))throw fail('Set verified minimum tick size for math.round_to_mintick',c.ln);if(!isNum(x))return null;return (x<0?-1:1)*roundTickPrice(Math.abs(x),opts.mintick);}
        if (mf === 'max' || mf === 'min' || mf === 'avg') { var vs = c.args.concat(Object.values(c.named)).map(function (q) { return ev(q, env); }); if (vs.some(function (q) { return !isNum(q); })) return null; return mf === 'avg' ? vs.reduce(function (s, q) { return s + q; }, 0) / vs.length : Math[mf].apply(null, vs); }
        if (mf === 'pow') { var y = a(1, 'exponent'); return isNum(x) && isNum(y) ? Math.pow(x, y) : null; }
        if (mf === 'round') { var d = a(1, 'precision', 0); if (!isNum(x)) return null; if (!isNum(d) || d < 0) d = 0;
          return roundDecimal(x,d); }
        if (mf === 'sum') { var st = S(c), q = T.valid(st, num(x), a(1, 'length')); if (!q) return null; return q.reduce(function (s, z) { return s + z; }, 0); }
        if(mf==='random')return moreCall(f,c,env,a);
        throw fail(f + ' is not supported', c.ln);
    }
    function call(c, env) {
      if(notInOwn[c.f.v])throw fail(c.f.v+' is not in this site’s own version of '+notInOwn[c.f.v]+'. Open that library on TradingView, copy its source code and add it: on X Charts as a Pine script of its own, in Astraea under Pine library dependencies',c.ln);
      var how=kindOf(c.f.v);
      var f = c.f.v, a = function (i, nm, d) { return arg(c, i, nm, env, d); };
      if(opts.openScripts){
        var quick=c.quick;if(quick===undefined)quick=c.quick=quickOf(c);
        if(quick){
          if(quick.own){var mine=fns[quick.own];if(mine&&!joint[quick.own])return overload(mine,c,env);}
          else{
            var host0,at0=quick.args;
            if(quick.host){host0=undefined;for(var qe=env;qe;qe=qe.up)if(quick.host in qe.v){host0=qe.v[quick.host];break;}if(!qe&&G[quick.host])host0=G[quick.host].v;}
            else if(quick.list)host0=ev(at0[0],env);
            if(quick.math){
              var m0=ev(at0[0],env),m1=at0.length>1?ev(at0[1],env):0;
              if(typeof m0==='number'&&typeof m1==='number'&&isFinite(m0)&&isFinite(m1))return quick.math(m0,m1);
              if(m0===null||m1===null||m0===undefined||m1===undefined)return null;
              return callOn(c,env,[m0,m1].slice(0,at0.length));
            }
            if(host0&&host0.collection==='array'&&!methods['array.'+quick.op]&&!(c.libraryMethodScope&&methods[c.libraryMethodScope+':array.'+quick.op])){
              var from0=quick.host?0:1,i0=at0.length>from0?ev(at0[from0],env):null,v0=at0.length>from0+1?ev(at0[from0+1],env):null,L0=host0.v;
              if(++steps>BUDGET)throw fail('The script takes too long to run',c.ln);
              if(quick.op==='size')return L0.length;
              if(typeof i0==='number'&&i0>=0&&i0<L0.length&&quick.op==='get'){var hit=L0[Math.trunc(i0)];return hit===undefined?null:hit;}
              return collection('array.'+quick.op,c,(i,nm,d)=>i===0?host0:i===1&&at0.length>from0?i0:i===2&&at0.length>from0+1?v0:d);
            }
            if(quick.list)return callOn(c,env,[host0].concat(at0.slice(1).map(x=>ev(x,env))));
          }
        }
      }
      if(c.f.k==='field'){ // a.get(0).set_text(…), f(x).method(…)
        var host=ev(c.f.a,env);return onReceiver(host,c.f.field,c,env,a);
      }
      // var label = label.new(…) and then label.set_xy(label, …): the first argument names the object, so this is the built-in
      if(opts.openScripts&&how.drawn&&c.args[0]&&c.args[0].k==='name'&&c.args[0].v===f.split('.')[0]&&!f.endsWith('.new')){var self=lookup(c.args[0].v,env,c);if(self===null||self&&self.drawing)return drawing(f,c,a);}
      if(how.dotted){
        var dots=f.split('.'),last=dots.pop(),root=dots[0],owned=Object.prototype.hasOwnProperty.call(G,root);
        for(var sc=env;sc&&!owned;sc=sc.up)owned=Object.prototype.hasOwnProperty.call(sc.v,root);
        if(!owned&&dots.length===1&&!fns[f]&&!PINE_SPACES.has(root)&&!COLORS[root]&&Object.keys(methods).some(k=>k.endsWith('.'+last))){
          var plain;try{plain=lookup(root,env,c);}catch(_){plain=undefined;}
          if(plain!==undefined)return onReceiver(plain,last,c,env,a);
        }
        if(owned&&!fns[f]&&(dots.length>1||PINE_OBJECT.test(last)||Object.keys(methods).some(k=>k.endsWith('.'+last)))){
          var held=lookup(dots.join('.'),env,c);
          if(held===null||held===undefined){
            // na given to a typed parameter: the type says whose method is meant
            if(dots.length===1&&held===null)for(var tsc=env;tsc;tsc=tsc.up)if(Object.prototype.hasOwnProperty.call(tsc.v,root)){var said=tsc.kinds&&tsc.kinds.find(q=>q.name===root),whose=said&&said.type&&methods[said.type.split('<')[0]+'.'+last];if(whose&&!PINE_OBJECT.test(last))return overload(whose,c,env,null);break;}
            return onReceiver(null,last,c,env,a);}
          if(dots.length>1||held.drawing)return onReceiver(held,last,c,env,a);
        }
      }
      if(opts.openScripts&&!fns[f]&&/^color\.[a-z]+\.\w+$/.test(f)&&COLORS[f.split('.')[1]])return onReceiver(COLORS[f.split('.')[1]],f.split('.')[2],c,env,a);
      if(how.all)return onReceiver(lookup(f.slice(0,f.lastIndexOf('.')),null,c),f.slice(f.lastIndexOf('.')+1),c,env,a);
      if(how.board)return drawing(f,c,a);
      if(how.tile&&!fns[f])return tile(f,c,a,env);
      if(how.point)return chartPoint(f,a,c.ln);
      if(f==='astraea_htf_array'){var row=a(0);if(!Array.isArray(row))throw fail('Missing lower timeframe data',c.ln);steps+=row.length;if(steps>BUDGET)throw fail('The script takes too long to run',c.ln);return {collection:'array',v:row.slice()};}
      if(how.mark)return drawing(f,c,a);
      if(how.list)return collection(f,c,a);
      if(how.pair&&!(opts.openScripts&&f.endsWith('.new')&&types[f.slice(0,-4)])){
        var method=f.split('.'),receiver;for(var e=env;e;e=e.up)if(Object.prototype.hasOwnProperty.call(e.v,method[0])){receiver=e.v[method[0]];break;}
        if(receiver===undefined&&Object.prototype.hasOwnProperty.call(G,method[0]))receiver=G[method[0]].v;
        if(receiver||receiver===false||receiver===0||receiver===''){var receiverType=receiver.udt||receiver.enumType||receiver.collection||(typeof receiver==='string'?'string':typeof receiver==='boolean'?'bool':Number.isInteger(receiver)?'int':'float');var methodKey=receiverType+'.'+method[1],methodFn=(c.libraryMethodScope&&methods[c.libraryMethodScope+':'+methodKey])||methods[methodKey];if(methodFn&&!builtinInside(methodFn,receiver,method[1])&&!builtinFits(methodFn,receiver,method[1],c))return overload(methodFn,c,env,receiver);}
        if(receiver&&receiver.drawing)return drawing(receiver.drawing+'.'+method[1],c,function(i,nm,d){return i===0?receiver:a(i-1,nm,d);});
        if(receiver&&receiver.collection&&!(opts.openScripts&&/^(?:str|input|math|request|ta|color)$/.test(method[0])&&/^(?:to\w+|format\w*|split|length|contains|substring|replace\w*|repeat|upper|lower|trim|pos|match|startswith|endswith|int|float|bool|string|source|timeframe|session|symbol|color|time|price|text_area|enum|new|rgb|r|g|b|t|from_gradient|security\w*|round\w*|pow|sqrt|log\w*|exp|floor|ceil|sign|[sehrw]ma|rsi|atr|change|cross\w*|highest\w*|lowest\w*)$/.test(method[1])))return collection(receiver.collection+'.'+method[1],c,function(i,nm,d){return i===0?receiver:a(i-1,nm,d);});
      }
      if(f&&f.endsWith('.new')&&types[f.slice(0,-4)]){var type=types[f.slice(0,-4)],fields=Object.create(null);if(c.args.length>type.fields.length||Object.keys(c.named).some(k=>!type.fields.some(x=>x.name===k)))throw fail('Unknown constructor argument',c.ln);for(var i=0;i<type.fields.length;i++){var field=type.fields[i];var fv=a(i,field.name,field.e?ev(field.e,env):type.pineVersion>=6&&field.type==='bool'?false:null);if(type.pineVersion>=6&&field.type==='bool')strictBool(fv,c.ln);fv=asType(fv,field.type,type.pineVersion);if(!typeMatches(fv,field.type))throw fail('Field '+field.name+' requires '+field.type,c.ln);fields[field.name]=fv;}return {udt:type.name,fields};}
      if(f&&f.endsWith('.copy')){if(types[f.slice(0,-5)]){var original=a(0,'object');if(original===null)return null;if(original?.udt)return {udt:original.udt,fields:Object.assign(Object.create(null),original.fields)};}var obj=lookup(f.slice(0,-5),env,c);if(obj&&obj.udt)return {udt:obj.udt,fields:Object.assign(Object.create(null),obj.fields)};}
      if (f == null) throw fail('This cannot be called', c.ln);
      if (fns[f]) {
        var asBuilt=opts.openScripts&&/^(?:__pine_lib_\d+_)?(nz|na|int|float|bool|string|color|fixnan)$/.exec(f);if(!asBuilt)return overload(joint[f]?bothOf(f):fns[f],c,env);
        try{return overload(joint[f]?bothOf(f):fns[f],c,env);}catch(x){if(!x.noFit||!c.args.length)throw x;c.built=c.built||Object.assign({},c,{f:Object.assign({},c.f,{v:asBuilt[1]})});f=asBuilt[1];c=c.built;how=kindOf(f);}
      }
      if (f.indexOf('ta.') === 0) return ta(f.slice(3), c, env, c);
      if (PINE_ALIAS[f]) return ta(f, c, env, c);
      if (f.indexOf('math.') === 0) return mathCall(f,c,env,a);
      if (f.indexOf('color.') === 0) return color(f, c, env, c);
      switch (f) {
        case 'indicator': case 'study': case 'strategy': { var t = a(0, 'title'); if (typeof t === 'string') out.name = t.slice(0, 60);
          if(opts.openScripts){var shows=a(-1,'format',null),places=a(-1,'precision',null);if(isNum(places)&&places>=0&&places<=16)out.precision=Math.trunc(places);if(/^format\.(?:percent|volume|price|mintick)$/.test(shows))out.format=shows.slice(7);} var ov = c.named.overlay ? ev(c.named.overlay, env) : arg(c, 2, null, env, false); out.overlay = ov === true;
          if(bar===0&&f!=='strategy'&&opts.openScripts&&!opts.framed&&!inOther&&(c.named.timeframe||c.named.resolution)){
            // indicator(timeframe = "240"): the whole script belongs on those candles. Leave this run; run() starts it again there.
            var wanted=ev(c.named.timeframe||c.named.resolution,env),there=typeof wanted==='string'&&wanted?timeframeOf(wanted,c.ln):null;
            if(there&&(there.months||there.sec>baseSec)){
              if(opts.discover)opts.discover.push({symbol:'self',sec:there.months?86400:there.sec,key:there.key,months:there.months||0,lower:false});
              else{var onRows=contextRows(symbolOf(lookup('syminfo.tickerid',null,c)),there);if(onRows&&onRows.length>=2)throw {reframe:onRows,sec:there.sec,name:wanted,gaps:c.named.timeframe_gaps?ev(c.named.timeframe_gaps,env)!==false:false};}
            }else if(there&&there.sec<baseSec)noteOnce('lowerframe','The script asks to run on '+wanted+' candles, smaller than the chart’s, so it runs on the chart’s candles.');
          }
          if(bar===0){for(var kind of ['line','box','label']){var count=a(-1,'max_'+kind+'s_count',50);if(!Number.isInteger(count)||count<1||count>500)throw fail('Drawing count must be 1–500',c.ln);drawingLimits[kind]=count;}} if (f === 'strategy') { const headerPositions={pyramiding:6,calc_on_order_fills:7,calc_on_every_tick:8,backtest_fill_limits_assumption:10,default_qty_type:11,default_qty_value:12,initial_capital:13,slippage:15,commission_type:16,commission_value:17,process_orders_on_close:18,close_entries_rule:19,margin_long:20,margin_short:21}; const setup=(key,fallback)=>a(headerPositions[key]??-1,key,fallback); BR.on = true; if(bar===0){var py=setup('pyramiding',1);if(opts.openScripts&&isNum(py))py=Math.min(10000,Math.max(0,Math.trunc(py)));if(!Number.isInteger(py)||py<0||py>(opts.openScripts?10000:100))throw fail('Pyramiding must be 0–100',c.ln);BR.pyramiding=Math.max(1,py);BR.closeEntriesRule=setup('close_entries_rule','FIFO');if(!['FIFO','ANY'].includes(BR.closeEntriesRule))throw fail('close_entries_rule must be FIFO or ANY',c.ln);BR.processOnClose=setup('process_orders_on_close',false)===true;var verify=setup('backtest_fill_limits_assumption',0);if(!Number.isSafeInteger(verify)||verify<0)throw fail('Limit verification must be a nonnegative integer tick count',c.ln);if(verify&&!(opts.mintick>0))throw fail('Limit verification requires verified minimum tick size',c.ln);BR.verifyTicks=verify;var mag=a(-1,'use_bar_magnifier',opts.magnifierSec>0);if(typeof mag!=='boolean')throw fail('use_bar_magnifier must be a boolean',c.ln);if(mag&&opts.openScripts&&!Array.isArray(opts.magnifierBars)){mag=false;out.notes.push('The script asks for the Bar Magnifier. No smaller candles are loaded here, so orders fill on the chart’s own candles.');}if(mag){BR.enableMagnifier(baseSec);out.notes.push('Historical lower-candle broker replay; within each lower candle OHLC ordering remains approximate.');}}
          if(bar===0){
            if(BR.on)registerConstantRisk();
            var recalc=opts.noFillRecalc?false:setup('calc_on_order_fills',false);
            if(typeof recalc!=='boolean'&&recalc!==0)throw fail('calc_on_order_fills must be a boolean',c.ln);
            if(recalc){
              if(!opts.scriptFirst||opts.executionModel!=='tradingview-ohlc')throw fail('calc_on_order_fills requires Script first and TradingView-style historical order fills in Setup',c.ln);
              if(BR.processOnClose)out.notes.push('Closing fills recalculate once; orders created by that recalculation wait for the next modeled tick.');
              BR.recalc=true;
              out.notes.push('Historical fill recalculation uses inferred ticks and completed chart OHLC. Final candle values may introduce lookahead bias.');
            }
          }
          if(opts.scriptFirst&&bar===0){var historicalTicks=setup('calc_on_every_history_tick',false),everyTick=setup('calc_on_every_tick',false);
            if(historicalTicks===true&&opts.openScripts){historicalTicks=false;noteOnce('historytick','calc_on_every_history_tick needs price ticks, which are not loaded here; the script runs once a candle.');}
            if(historicalTicks!==false&&historicalTicks!==0)throw fail('calc_on_every_history_tick is unsupported',c.ln);
            if(everyTick!==true&&everyTick!==false&&everyTick!==0)throw fail('calc_on_every_tick must be a boolean',c.ln);
            if(replayStrategy){
              if(everyTick!==true)throw fail('Explicit strategy replay requires calc_on_every_tick=true',c.ln);
              if(BR.recalc||BR.processOnClose||BR.magnifier||BR.verifyTicks)throw fail('Explicit strategy updates do not yet support fill recalculation, close processing, Bar Magnifier or limit verification',c.ln);
              out.notes.push('Market orders on supplied realtime observations fill at the next supplied price. Timestamps are chart-bar times.');
            }else if(everyTick===true)out.notes.push('calc_on_every_tick has no effect on historical bars. No ordered realtime observations were supplied.'); var marginDefault=opts.versionedMarginDefaults===true&&BR.v6?100:0,ml=setup('margin_long',marginDefault),ms=setup('margin_short',marginDefault);if(!isNum(ml)||!isNum(ms)||ml<0||ms<0)throw fail('Invalid margin percentage',c.ln);if(BR.recalc&&(ml||ms))throw fail('Margin simulation with calc_on_order_fills is unsupported',c.ln);if(replayStrategy&&(ml||ms))throw fail('Margin simulation is unsupported in explicit strategy replay',c.ln);if((ml||ms)&&(!(opts.pointValue>0)||!(opts.quantityStep>0)))throw fail('Margin requires verified point value and minimum quantity increment',c.ln);BR.marginLong=ml;BR.marginShort=ms;var fee=setup('commission_value',0),ft=pineSetting(setup('commission_type','strategy.commission.percent'),'strategy.commission.'),slip=setup('slippage',0);if(opts.openScripts&&typeof ft==='string'&&/percent/i.test(ft))ft='strategy.commission.percent';if(!isNum(fee)||fee<0||!Number.isInteger(slip)||slip<0)throw fail('Invalid commission or slippage',c.ln);if(fee&&(!['strategy.commission.percent','strategy.commission.cash_per_contract','strategy.commission.cash_per_order'].includes(ft)||!(opts.pointValue>0)))throw fail('Commission requires a supported type and verified contract point value',c.ln);if(slip&&!(opts.mintick>0))throw fail('Set verified minimum tick size for script slippage',c.ln);BR.fee=fee;BR.feeType=ft;BR.slipTicks=slip;var qt=pineSetting(setup('default_qty_type','strategy.fixed'),'strategy.');if(!['strategy.fixed','strategy.cash','strategy.percent_of_equity'].includes(qt))throw fail('Unsupported default quantity type',c.ln);if(qt!=='strategy.fixed'&&!(opts.pointValue>0))throw fail('Cash and equity sizing require verified contract point value',c.ln);BR.qtyType=qt;} if(bar===0){var ic=setup('initial_capital',10000),dq=setup('default_qty_value',1);if(opts.openScripts){if(ic===0){ic=10000;out.notes.push('The script sets a capital of 0; 10,000 is used.');}if(dq===0)dq=1e-9;}if(!isNum(ic)||ic<=0||!isNum(dq)||dq<=0)throw fail('Strategy initial capital and default quantity must be positive',c.ln);BR.cap=ic;BR.qty=dq;} } return null; }
        case 'input': case 'input.int': case 'input.float': case 'input.bool': case 'input.string': case 'input.source': case 'input.color': case 'input.price': case 'input.time': case 'input.timeframe': case 'input.session': case 'input.symbol': return pineInput(f, c, a);
        case 'nz': {
          var v1=a(0,'source'), missing=v1==null||(typeof v1==='number'&&!isFinite(v1));
          if(!(c.pineVersion>=6))return missing?a(1,'replacement',0):v1;
          var fallback=a(1,'replacement',0);
          if(typeof v1==='boolean'||typeof fallback==='boolean')throw fail('nz() does not accept bool in Pine v6',c.ln);
          return missing?fallback:v1;
        }
        case 'na': { var v2 = a(0,'x'); if(c.pineVersion>=6&&typeof v2==='boolean')throw fail('na() does not accept bool in Pine v6',c.ln); return v2 == null || (typeof v2 === 'number' && isNaN(v2)); }
        case 'fixnan': { var st2 = S(c), v3 = a(0,'source'); if(c.pineVersion>=6&&typeof v3==='boolean')throw fail('fixnan() does not accept bool in Pine v6',c.ln); if (v3 != null) st2.v = v3; return st2.v == null ? null : st2.v; }
        case 'abs': case 'sqrt': case 'log': case 'exp': case 'floor': case 'ceil': case 'sign': { var v4 = a(0); return isNum(v4) ? PINE_MATH[f](v4) : null; }
        case 'max': case 'min': { var v5 = c.args.map(function (q) { return ev(q, env); }); return v5.some(function (q) { return !isNum(q); }) ? null : Math[f].apply(null, v5); }
        case 'pow': return Math.pow(a(0), a(1)); case 'round': return isNum(a(0)) ? Math.round(a(0)) : null;
        case 'int': { var v6 = a(0); return isNum(v6) ? Math.trunc(v6) : null; } case 'float': return a(0); case 'bool': return !!a(0);
        case 'str.tostring': case 'tostring': {
          var value=a(0,'value'),fmt=a(1,'format','#.########');
          var bare=opts.openScripts&&c.args.length<2&&c.named.format===undefined;
          function numeric(v, pattern){
            if(pattern==='format.mintick'){
              var tick=opts.mintick;
              if(!isNum(tick)||tick<=0){
                // X Charts can format display-only indicator labels at the
                // quote's visible precision. Never promote that to broker tick
                // metadata or accept it for strategy math, orders or slippage.
                if(!BR.on&&Number.isInteger(opts.indicatorDisplayDecimals)&&opts.indicatorDisplayDecimals>=0&&opts.indicatorDisplayDecimals<=12){
                  if(!Number.isFinite(v)||Math.abs(v)>=1e21)throw fail('Numeric formatting value out of range',c.ln);
                  if(!out.displayMintickFallback){out.displayMintickFallback=true;out.notes.push('Price labels use chart display precision; no verified contract tick is set.');}
                  return v.toFixed(opts.indicatorDisplayDecimals);
                }
                throw fail('Verified minimum tick size required for format.mintick',c.ln);
              }
              var digits=0;while(digits<12&&(tick*10**digits<0.5||Math.abs(tick*10**digits-Math.round(tick*10**digits))>1e-8))digits++;
              return roundTickPrice(v,tick).toFixed(digits);
            }
            if(opts.openScripts){
              if(pattern==='format.percent')return maskNumber(v,'0.00',false)+'%';
              if(pattern==='format.volume'){var size=Math.abs(v),step=size>=1e12?[1e12,'T']:size>=1e9?[1e9,'B']:size>=1e6?[1e6,'M']:size>=1e3?[1e3,'K']:null;return step?maskNumber(v/step[0],'#.###',false)+step[1]:maskNumber(v,'#',false);}
              if(typeof pattern==='string'&&pattern.length<=200&&!/^format\./.test(pattern)){var masked=maskNumber(v,pattern,false);if(masked!==null)return masked;}
            }
            if(pattern==='format.percent')return numeric(v,'0.##')+'%';
            if(pattern==='format.volume'){var big=Math.abs(v),unit=big>=1e12?[1e12,'T']:big>=1e9?[1e9,'B']:big>=1e6?[1e6,'M']:big>=1e3?[1e3,'K']:[1,''];return numeric(v/unit[0],'#.###')+(unit[1]&&' '+unit[1]);}
            if(pattern==='format.price'||pattern==='format.inherit')return numeric(v,'#.########');
            if(opts.openScripts&&pattern==null)pattern='#.##########';
            if(typeof pattern!=='string'||pattern.length>80||! /^(?=[#0,]*[#0])[#0,]+(?:\.[#0]{1,12})?%?$/.test(pattern))throw fail('Unsupported numeric formatting pattern: '+String(pattern),c.ln);
            var pct=pattern.endsWith('%');if(pct){v*=100;pattern=pattern.slice(0,-1);}
            if(!Number.isFinite(v)||Math.abs(v)>=1e21)throw fail('Numeric formatting value out of range',c.ln);
            var parts=pattern.split('.'),whole=parts[0],frac=parts[1]||'',required=(frac.match(/0/g)||[]).length,minwhole=(whole.match(/0/g)||[]).length;
            var result=roundDecimal(Math.abs(v),frac.length).toFixed(frac.length).split('.'),integer=result[0].padStart(minwhole,'0'),decimal=result[1]||'';
            while(decimal.length>required&&decimal.endsWith('0'))decimal=decimal.slice(0,-1);
            if(whole.includes(','))integer=integer.replace(/\B(?=(\d{3})+(?!\d))/g,',');
            return (v<0?'-':'')+integer+(decimal?'.'+decimal:'')+(pct?'%':'');
          }
          function scalar(v){if(v==null)return opts.openScripts&&fmt==='format.percent'?'NaN%':'NaN';if(bare&&isNum(v))return bareNumber(v);if(v.enumType)return v.title;if(isNum(v))return numeric(v,fmt);if(typeof v==='boolean'||typeof v==='string')return String(v);throw fail('Unsupported str.tostring value type',c.ln);}
          if(value&&value.collection==='array'){steps+=value.v.length;if(steps>BUDGET)throw fail('The script takes too long to run',c.ln);return '['+value.v.map(scalar).join(', ')+']';}
          if(value&&value.collection==='matrix'){steps+=value.v.length;if(steps>BUDGET)throw fail('The script takes too long to run',c.ln);var rows=[];for(var k=0;k<value.rows;k++)rows.push('['+value.v.slice(k*value.cols,(k+1)*value.cols).map(scalar).join(', ')+']');return opts.openScripts?rows.join('\n'):'['+rows.join(', ')+']';}
          return scalar(value);
        }
        case 'str.split': {var str=a(0,'string'),sep=a(1,'separator');if(opts.openScripts){str??='';sep??='';if(sep===':'&&symbolTexts.has(str)&&!str.includes(':'))str=':'+str;} // a symbol input reads EXCHANGE:NAME on TradingView; the exchange is not known here, the name is
         if(typeof str!=='string'||typeof sep!=='string')throw fail('Invalid str.split arguments',c.ln);var pieces=str===''?['']:str.split(sep,10001);if(pieces.length>10000)throw fail('Collection size limit exceeded',c.ln);steps+=pieces.length;if(steps>BUDGET)throw fail('The script takes too long to run',c.ln);return {collection:'array',v:pieces};}
        case 'str.repeat': {
          var str=a(0,'source'),count=a(1,'repeat'),between=a(2,'separator','');
          if(typeof str!=='string'||!Number.isInteger(count)||count<0||count>1000000)throw fail('Invalid repeat or string size limit exceeded',c.ln);
          if(typeof between!=='string')between='';
          if(str.length*count+between.length*Math.max(0,count-1)>1000000)throw fail('String size limit exceeded in str.repeat',c.ln);
          return count>1&&between ? str+(between+str).repeat(count-1) : str.repeat(count);
        }
        case 'str.format': {var pattern=a(0,'formatString');if(typeof pattern!=='string'||pattern.length>100000)throw fail('Invalid format string',c.ln);if(opts.openScripts||/[{}]/.test(pattern.replace(/\{\d+\}/g,''))){var said=formatText(pattern,k=>{if(k+1>=c.args.length){if(opts.openScripts)return noArgument;throw fail('Missing str.format argument',c.ln);}return a(k+1);},c.ln);if(said.length>1000000)throw fail('String size limit exceeded',c.ln);return said;}var outStr=pattern.replace(/\{(\d+)\}/g,(_,k)=>{var idx=+k+1;if(idx>=c.args.length)throw fail('Missing str.format argument',c.ln);var v=a(idx);if(v==null)return 'NaN';if(v.enumType)return v.title;if(v.collection&&opts.openScripts)return formatText('{0}',()=>v,c.ln);if(typeof v==='string'||typeof v==='boolean'||isNum(v))return String(v);throw fail('Unsupported str.format argument',c.ln);});if(outStr.length>1000000)throw fail('String size limit exceeded',c.ln);return outStr;}
        case 'str.length': {var str=a(0);if(str===null&&opts.openScripts)return 0;return typeof str==='string'?str.length:null;}
        case 'str.lower': return typeof a(0)==='string'?a(0).toLowerCase():null;
        case 'str.upper': return typeof a(0)==='string'?a(0).toUpperCase():null;
        case 'str.trim': return typeof a(0)==='string'?a(0).trim():null;
        case 'str.contains': {var str=a(0),needle=a(1);if(opts.openScripts){str??='';needle??='';}return typeof str==='string'&&typeof needle==='string'?str.includes(needle):false;}
        case 'str.startswith': {var str=a(0),needle=a(1);if(opts.openScripts){str??='';needle??='';}return typeof str==='string'&&typeof needle==='string'?str.startsWith(needle):false;}
        case 'str.endswith': {var str=a(0),needle=a(1);if(opts.openScripts){str??='';needle??='';}return typeof str==='string'&&typeof needle==='string'?str.endsWith(needle):false;}
        case 'str.tonumber': {var str=a(0);if(opts.openScripts&&typeof str==='string')str=str.trim();return typeof str==='string'&&/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(str)&&isNum(Number(str))?Number(str):null;}
        case 'str.substring': {var str=a(0),start=a(1),end=a(2,'end_pos',typeof str==='string'?str.length:0);if(opts.openScripts){if(typeof str!=='string')return null;if(end===null)end=str.length;if(start===null)start=0;if(isNum(start)&&isNum(end)){start=Math.max(0,Math.min(str.length,Math.trunc(start)));end=Math.max(start,Math.min(str.length,Math.trunc(end)));}}if(typeof str!=='string'||!Number.isInteger(start)||!Number.isInteger(end)||start<0||end<start||end>str.length)throw fail('Invalid substring bounds',c.ln);return str.slice(start,end);}
        case 'str.pos': {var str=a(0),needle=a(1);if(typeof str!=='string'||typeof needle!=='string')return null;var idx=str.indexOf(needle);return idx<0?null:idx;}
        case 'str.replace': case 'str.replace_all': {
          // Literal and non-overlapping, per the Pine strings reference.
          // Meter scans and allocations so generated strings cannot starve a worker.
          var str=a(0,'source'),needle=a(1,'target'),replacement=a(2,'replacement');
          var all=f==='str.replace_all',occurrence=all?0:a(3,'occurrence',0),limit=1000000;
          if(opts.openScripts){str??='';needle??='';replacement??='';occurrence??=0;}
          if(typeof str!=='string'||typeof needle!=='string'||typeof replacement!=='string'||!Number.isInteger(occurrence)||occurrence<0)throw fail('Invalid replacement arguments',c.ln);
          if(Math.max(str.length,needle.length,replacement.length)>limit)throw fail('String size limit exceeded',c.ln);
          function replacementWork(n){steps+=n;if(steps>BUDGET)throw fail('The script takes too long to run',c.ln);}
          replacementWork(Math.ceil((str.length+needle.length)/64));
          if(needle===''){
            if(replacement==='')return str;
            var count=0,offset=0;
            for(var character of str){
              if(!all&&count===occurrence)break;
              offset+=character.length;count++;
            }
            if(!all){
              if(count!==occurrence)return str;
              if(str.length+replacement.length>limit)throw fail('String size limit exceeded',c.ln);
              replacementWork(Math.ceil(replacement.length/64));
              return str.slice(0,offset)+replacement+str.slice(offset);
            }
            if(str.length+(count+1)*replacement.length>limit)throw fail('String size limit exceeded',c.ln);
            replacementWork(count+Math.ceil((count+1)*replacement.length/64));
            return replacement+Array.from(str).join(replacement)+(count?replacement:'');
          }
          var offset=0,index,count=0;
          while((index=str.indexOf(needle,offset))!==-1){
            replacementWork(1);
            if(!all&&count===occurrence){
              if(str.length-needle.length+replacement.length>limit)throw fail('String size limit exceeded',c.ln);
              replacementWork(Math.ceil(replacement.length/64));
              return str.slice(0,index)+replacement+str.slice(index+needle.length);
            }
            count++;offset=index+(all||!opts.openScripts?needle.length:1); // the nth occurrence counts overlapping ones
          }
          if(!all||count===0||needle===replacement)return str;
          var size=str.length+count*(replacement.length-needle.length);
          if(size>limit)throw fail('String size limit exceeded',c.ln);
          replacementWork(count+Math.ceil(size/64));
          return str.split(needle).join(replacement);
        }
        case 'runtime.error': if(inOther||opts.discover)return null; throw fail(String(a(0,'message','Pine runtime error')),c.ln);
        case 'timestamp': {
          var raw=a(0,'dateString');
          if(typeof raw==='string'&&((c.args.length===1&&!Object.keys(c.named).length)||(!c.args.length&&Object.keys(c.named).length===1&&c.named.dateString!==undefined))){
            var str=raw;if(/^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}(?::\d{2})?)?$/.test(str))str+=(str.includes('T')?'Z':'T00:00:00Z');
            // A date without a zone is UTC, never the zone of the computer that reads it.
            var zoned=/(?:Z|GMT|UTC|[+-]\d{2}:?\d{2})\s*$|(?:GMT|UTC)\s*[+-]\s*\d/i.test(str),t=Date.parse(zoned?str.replace(/(GMT|UTC)\s*([+-])\s*(\d)(?::?00)?$/i,'GMT$20$300'):str+' GMT');
            if(!Number.isFinite(t))t=Date.parse(str.replace(/(\d)T(\d)/,'$1 $2')+(zoned?'':' GMT'));
            if(!Number.isFinite(t))throw fail('Invalid timestamp',c.ln);return t;
          }
          var explicit=typeof raw==='string'||c.named.timezone!==undefined, i=typeof raw==='string'&&c.args.length>0?1:0;
          var z=c.named.timezone!==undefined?a(-1,'timezone'):explicit?raw:opts.timezone||'UTC';
          var values=[a(i,'year'),a(i+1,'month'),a(i+2,'day'),a(i+3,'hour',opts.openScripts?0:undefined),a(i+4,'minute',opts.openScripts?0:undefined),a(i+5,'second',0)];
          return numericTimestamp(values,z,c.ln);}
        case 'timeframe.in_seconds': {var asked=a(0,'timeframe','');if(opts.openScripts){if(asked==null||asked==='')return timeframeSeconds('',c.ln);var span=timeframeOf(asked,c.ln);return span.months?span.months*monthSeconds:span.sec;}return timeframeSeconds(asked,c.ln);}
        case 'timeframe.change': {
          var tf = a(0, 'timeframe');
          if (typeof tf !== 'string') throw fail('Expected a timeframe string', c.ln);
          var unit = /^(1?D|1?W|(?:[1-9]|1[0-2])?M)$/.test(tf) ? tf.slice(-1) : '';
          var openFrame=opts.openScripts?timeframeOf(tf,c.ln):null;
          function bucket(index) {
            var t = B[index].time;
            if(openFrame)return openFrame.sec<=baseSec&&!openFrame.months?t:bucketStart(t,openFrame);
            if (!unit) {
              var seconds = tf === '' ? baseSec : /^(1|5|10|15|30|45)?S$/.test(tf) ?
                Number(tf.slice(0,-1) || 1) : /^[1-9]\d{0,3}$/.test(tf) && +tf <= 1440 ? +tf * 60 : NaN;
              if (!Number.isFinite(seconds)) throw fail('Unsupported timeframe.change interval: ' + tf, c.ln);
              return Math.floor(t / seconds);
            }
            if ((!opts.timezone || opts.timezone === 'UTC') && unit !== 'M') {
              var utcDay = Math.floor(t / 86400);
              return unit === 'W' ? Math.floor((utcDay + 3) / 7) : utcDay;
            }
            var parts = localParts(t * 1000, opts.timezone || 'UTC');
            if (unit === 'M') return +parts.year * 12 + Math.floor((+parts.month - 1) / Number(tf.slice(0,-1) || 1));
            var day = Date.UTC(+parts.year, +parts.month - 1, +parts.day) / 86400000;
            return unit === 'W' ? Math.floor((day + 3) / 7) : day;
          }
          var key = bucket(bar), frameState = S(c,'/frame');
          var changed = bar === 0 || key !== (frameState.at === bar - 1 && frameState.tf === tf ? frameState.key : bucket(bar - 1));
          frameState.at = bar; frameState.tf = tf; frameState.key = key;
          return changed;
        }
        case 'time': case 'time_close': {
          var second=a(1,'session'),counted=opts.openScripts&&isNum(second)&&c.named.session===undefined;
          var zone=counted?a(-1,'timezone',null):a(2,'timezone');
          var shortForm=!counted&&c.args[2]!==undefined&&isNum(zone);
          var back=counted?second:shortForm?zone:a(3,'bars_back',0);
          var frames=a(counted?2:shortForm?3:4,'timeframe_bars_back',0);
          if(shortForm)zone=null;
          if(back!=null&&(!Number.isInteger(back)||back< -500||back>5000))throw fail(f+' bars_back must be an integer from -500 to 5000',c.ln);
          if(frames!=null&&(!Number.isInteger(frames)||frames< -500||frames>5000))throw fail(f+' timeframe_bars_back must be an integer from -500 to 5000',c.ln);
          return pineTime(a(0,'timeframe'),counted?null:second,zone,f==='time_close',c.ln,back||0,frames||0,c.pineVersion);}
        case 'year': case 'month': case 'weekofyear': case 'dayofmonth': case 'dayofweek': case 'hour': case 'minute': case 'second':
          return calendarValue(f,a(0,'time'),a(1,'timezone',opts.timezone||'UTC'),c.ln);
        case 'plot': case 'plotshape': case 'plotchar': {
          var p = plotOf[path + '/' + c.id]; if (!p) { if (out.plots.length >= 64) throw fail('Too many plots (64 at most)', c.ln); p = plotOf[path + '/' + c.id] = { title: '', color: null, w: 1.5, hist: false, dots: false, v: new Array(n).fill(null), cols: null }; out.plots.push(p); }
          var val = a(0, 'series'), ttl = a(1, 'title'), col = c.named.color ? ev(c.named.color, env) : arg(c, 2, null, env, null), lw = arg(c, 3, 'linewidth', env, null), sty = arg(c, 4, 'style', env, null);
          if (f !== 'plot') { var locn = c.named.location ? ev(c.named.location, env) : c.args[3] ? ev(c.args[3], env) : 'location.abovebar'; val = val ? (locn === 'location.belowbar' ? B[bar].low : locn === 'location.absolute' ? val : B[bar].high) : null; p.dots = true; col = c.named.color ? ev(c.named.color, env) : c.args[f==='plotchar'?4:4] ? ev(c.args[4], env) : null; ttl = c.named.title ? ev(c.named.title, env) : ttl; }
          if(c.checkLinewidth&&isNum(lw)&&lw<1)throw fail('Pine v6 requires linewidth of at least 1.',c.ln);
          if(c.named.display){
            var visibility=ev(c.named.display,env);
            if(visibility==='display.none')p.hidden=true;
            else if(visibility==='display.all')delete p.hidden;
            else if(!opts.strictChartSyntax){if(/^display\.(?:data_window|status_line|price_scale|price_line)$/.test(visibility))p.hidden=true;}
            else if(opts.strictChartSyntax)throw fail('X Charts supports display.all or display.none for this plot',c.ln);
          }
          if(f!=='plot'&&val!==null&&p.text===undefined){var words=opts.openScripts?a(6,'text',''):c.named.text?ev(c.named.text,env):f==='plotchar'?a(2,'char',''):'',inkOf=opts.openScripts?a(7,'textcolor',null):c.named.textcolor?ev(c.named.textcolor,env):null;p.text=typeof words==='string'?words.slice(0,200):'';p.below=locn==='location.belowbar';p.textcolor=okCol(inkOf)?inkOf:null;}
          // how it is drawn (assets/cp-pine-draw.js): the style, a shape or character and its place, a shift in candles
          if(opts.openScripts){
            var tail=q=>typeof q==='string'?q.replace(/^.*\./,'').replace(/^style_/,''):'',shift=a(f==='plot'?7:5,'offset',0),look=p.look||(p.look={k:f==='plot'?tail(sty)||'line':f==='plotshape'?'shape':'char'});
            if(a(-1,'force_overlay',false)===true)look.over=true;if(isNum(shift))look.off=Math.max(-5000,Math.min(5000,Math.trunc(shift)));
            if(f==='plot'){if(typeof sty==='string'&&look.k==='line')look.k=tail(sty);var base=a(6,'histbase',0),dash=a(-1,'linestyle',null);if(isNum(base)&&base)look.base=base;if(dash)look.dash=tail(dash).replace('linestyle_','');}
            else{var form=a(2,f==='plotshape'?'style':'char',f==='plotshape'?'shape.xcross':'◆');if(f==='plotshape')look.shape=tail(form)||'xcross';else look.chr=typeof form==='string'?form.slice(0,8):'◆';look.loc=tail(locn)||'abovebar';var big=a(9,'size','size.auto');look.size=isNum(big)?big:tail(big)||'auto';}
            var tailOnly=a(f==='plot'?10:f==='plotshape'?10:10,'show_last',null);if(isNum(tailOnly)&&tailOnly>0)look.last=Math.trunc(tailOnly);
          }
          if (typeof val === 'boolean') val = val ? 1 : 0;
          if(transient&&!tick)return null;
          p.v[bar] = isNum(val) ? val : null; if (typeof ttl === 'string') p.title = ttl.slice(0, 40); if (isNum(lw)) p.w = Math.max(1, Math.min(4, lw));
          if (typeof sty === 'string') { if (opts.openScripts ? /histogram|columns/.test(sty) : /histogram|columns|area/.test(sty)) p.hist = true; if (/circles|cross/.test(sty)) p.dots = true; }
          if (okCol(col)) { if (p.color == null) p.color = col; else if (col !== p.color && !p.cols) { p.cols = new Array(n).fill(p.color); } if (p.cols) p.cols[bar] = col; }
          return {ref:out.plots.indexOf(p),plotRef:true}; }
        case 'alert': case 'alertcondition': {
          if(f==='alertcondition'&&opts.openScripts&&!S(c,'/alertDef').told){S(c,'/alertDef').told=true;var name=a(1,'title',''),says=a(2,'message','');if(!out.alertDefs)out.alertDefs=[];if(out.alertDefs.length<100)out.alertDefs.push({title:typeof name==='string'?name.slice(0,200):'',message:typeof says==='string'?says.slice(0,4096):''});}
          var condition=f==='alert'||!!a(0,'condition');if(!condition)return null;
          var message=f==='alert'?a(0,'message'):a(2,'message',''),title=f==='alertcondition'?a(1,'title',''):'',freq=f==='alert'?a(1,'freq','alert.freq_once_per_bar'):'condition';
          if(opts.openScripts&&(message===null||message===undefined)){noteOnce('naalert','An alert whose message was na was skipped.');return null;}
          if(typeof message!=='string'||typeof title!=='string')throw fail('Alert title and message must be strings',c.ln);
          if(!['condition','alert.freq_once_per_bar','alert.freq_once_per_bar_close','alert.freq_all'].includes(freq))throw fail('Unsupported alert frequency',c.ln);
          if(updatesByBar){
            // Preserve simulated events outside transactional script state. No
            // chart alert, notification, webhook or other delivery is created.
            if(!tick||(freq==='alert.freq_once_per_bar_close'&&!tick.confirmed))return null;
            var alertSite=path+'/'+c.id, alertBar=replayAlertBars.get(alertSite);
            if(freq!=='alert.freq_all'&&alertBar===bar)return null;
            if(out.replayAlertEvents.length>=10000)throw fail('Realtime replay alert event limit exceeded',c.ln);
            replayAlertBars.set(alertSite,bar);
            out.replayAlertEvents.push({bar,time:B[bar].time,update:tickIndex,confirmed:tick.confirmed,line:c.ln,message:message.slice(0,4096),frequency:freq});
            return null;
          }
          if(transient&&freq==='alert.freq_once_per_bar_close')return null;
          var state=S(c,'/historicalAlert');if(freq!=='alert.freq_all'&&state.last===bar)return null;state.last=bar;
          if(out.historicalAlerts.length>=10000&&opts.openScripts)return null;
          if(out.historicalAlerts.length>=10000)throw fail('Historical alert limit exceeded',c.ln);
          out.historicalAlerts.push({bar,time:B[bar].time*1000,title:title.slice(0,200),message:message.slice(0,4096),frequency:freq,...(opts.openScripts?{site:path+'/'+c.id}:{})});if(opts.openScripts&&out.historicalAlerts.length>9000)out.historicalAlerts.splice(0,4000);return null;
        }
        case 'hline': { var hk = path + '/' + c.id; if (!hlineOf[hk] && out.hlines.length < (opts.openScripts ? 64 : 12)) { var pr = a(0, 'price'), hw=opts.openScripts||c.checkLinewidth?a(4,'linewidth',1):1;
          if(c.checkLinewidth&&isNum(hw)&&hw<1)throw fail('Pine v6 requires linewidth of at least 1.',c.ln);
          if (isNum(pr)) { hlineOf[hk] = { price: pr, title: typeof a(1, 'title') === 'string' ? a(1, 'title').slice(0, 30) : '', color: okCol(arg(c, 2, 'color', env, null)) ? arg(c, 2, 'color', env, null) : null }; if(opts.openScripts){var hs=a(3,'linestyle','hline.style_dashed');hlineOf[hk].dash=/solid$/.test(hs)?'solid':/dotted$/.test(hs)?'dotted':'dashed';hlineOf[hk].w=isNum(hw)?Math.max(1,Math.min(4,Math.round(hw))):1;if(a(-1,'display',null)==='display.none')hlineOf[hk].hidden=true;} out.hlines.push(hlineOf[hk]); } } return hlineOf[hk]?{ref:'h'+out.hlines.indexOf(hlineOf[hk]),plotRef:true}:null; }
      }
      if (f.indexOf('strategy.') === 0) { if (!BR.on && opts.openScripts && /^[ \t]*library[ \t]*\(/m.test(code)) return null; if (!BR.on) throw fail('Add a strategy("…") line at the top before using ' + f, c.ln); return inOther&&!/trades\./.test(f)?null:strat(f.slice(9), c, env); }
      if(!opts.strictChartSyntax||!PINE_IGNORED[f]){var extra=moreCall(f,c,env,a);if(extra!==MISSING)return extra;}
      if (PINE_IGNORED[f] || /^(strategy|label|line|box|table|array|matrix|map|str|request|ticker|alert|log)\./.test(f)) { if (opts.strictChartSyntax||/^(request|array|matrix|map)\./.test(f)) throw fail(f + ' is not supported', c.ln); ignored[f.split('.')[0]] = 1; return null; }
      if(opts.openScripts&&f.indexOf('.')>0){var owner;try{owner=lookup(f.slice(0,f.lastIndexOf('.')),env,c);}catch(_){owner=undefined;}if(owner===null)return onReceiver(null,f.slice(f.lastIndexOf('.')+1),c,env,a);}
      if(f&&!f.includes('.')){var plainMethod=[];for(var mk in methods)if(mk.endsWith('.'+f))methods[mk].forEach(q=>{if(!plainMethod.includes(q))plainMethod.push(q);});if(plainMethod.length)return overload(plainMethod,c,env);} // a method called as a function: show(box, 1)
      if(opts.openScripts&&f.includes('.')){ // css.lighter(20), close.calc(5), level.state(): the script's own method on a colour, a number or na
        var dot=f.lastIndexOf('.'),own=f.slice(dot+1),fits=[];for(var key in methods)if(key.endsWith('.'+own))methods[key].forEach(q=>{if(!fits.includes(q))fits.push(q);});
        if(fits.length)return overload(fits,c,env,lookup(f.slice(0,dot),env,c));
      }
      throw fail('Unknown function "' + f + '"', c.ln);
    }
    // ── open mode, made quick (25 Dec 2026) ─────────────────────────────────────────────────────────────────────────────────────────
    // The tree is still what runs. What a node means (which variable, which operator, which function) is worked out the first time it is
    // reached and kept on the node as a small ready-made step, `go`; there is no eval. walk() and step1() below stay the full rules: a
    // case that is not plain is handed to them, and strict mode and realtime replay use only them.
    var FAST=opts.openScripts===true&&!updatesByBar&&opts.plainWalk!==true; // plainWalk: the tests run a script both ways
    function keepOn(x,k,v){Object.defineProperty(x,k,{value:v,writable:true,configurable:true,enumerable:false});return v;} // a copied node starts without it
    function tooLong(ln){return fail('The script takes too long to run',ln);}
    function names(){if(!ownNames){ownNames=new Set();(function look(x){if(!x||typeof x!=='object')return;if(Array.isArray(x)){x.forEach(look);return;}if(typeof x.name==='string')ownNames.add(x.name);if(x.names)x.names.forEach(q=>ownNames.add(q));if(x.params)x.params.forEach(q=>ownNames.add(q));if(x.vars)x.vars.forEach(q=>ownNames.add(q));if(x.k==='for')ownNames.add(x.v);for(var k in x)if(k!=='quick'&&x[k]&&typeof x[k]==='object'&&!(x[k] instanceof Map))look(x[k]);})(prog);}return ownNames;}
    function ev(x,env){
      if(x.k==='lit'){if(++steps>BUDGET)throw tooLong();return x.v;}
      if(!FAST){const value=walk(x,env);return x.requireBoolCondition?checkCondition(value,x.ln):value;}
      return (x.go||keepOn(x,'go',ready(x)))(env);
    }
    function kid(x){return x.go||keepOn(x,'go',ready(x));}
    // Where a name lives. A node always finds its variable the same number of blocks up, so that is counted once.
    function placeOf(n,constant){
      var hops=-1,cell=null,of=null;
      return {
        // 1: a variable of a block (this.env), 2: a top-level one (this.cell), 0: neither
        env:null,cell:null,
        find(env){
          if(hops>=0){for(var e=env,i=hops;i>0;i--)e=e.up;this.env=e;return 1;}
          if(cell!==null&&of===G)return 2;
          var d=0;for(var e=env;e;e=e.up,d++)if(n in e.v){hops=d;this.env=e;return 1;}
          if(constant)return 0;
          var top=G[n];if(top!==undefined){cell=this.cell=top;of=G;return 2;}
          return 0;
        }
      };
    }
    var FIXED=/^(?:color|size|shape|location|plot|position|extend|xloc|yloc|text|hline|display|format|scale|order|alert|currency|barmerge|syminfo|timeframe|math|line|label|font|adjustment|dayofweek)\.(?!all$)[\w.]+$/;
    function readyName(x){
      var n=x.v,own=names();
      if(n.includes('.')){
        var parts=n.split('.'),root=parts[0];
        if(!own.has(root)){
          if(n.startsWith('barstate.'))return function(env){++steps;var s=barState(n,bar);return s!==undefined?s:lookup(n,env,x);};
          var value;
          return FIXED.test(n)?function(env){++steps;if(value!==undefined)return value;var v=lookup(n,env,x),t=typeof v;if(t==='string'||t==='boolean'||t==='number')value=v;return v;}
            :function(env){++steps;return lookup(n,env,x);};
        }
        if(x.libraryConstant)return function(env){++steps;return lookup(n,env,x);};
        var at=placeOf(root,false),f1=parts[1],f2=parts[2],deep=parts.length;
        return function(env){
          ++steps;
          if(deep<=3&&!enums[root]){
            var how=at.find(env),o=how===1?at.env.v[root]:how===2?at.cell.v:null;
            if(o&&o.udt){var got=o.fields[f1];if(deep===3&&got&&got.udt)got=got.fields[f2];else if(deep===3)got=undefined;if(got!==undefined)return got;}
          }
          return lookup(n,env,x);
        };
      }
      if(!own.has(n)&&!x.libraryConstant&&!(opts.externalSeries&&Object.prototype.hasOwnProperty.call(opts.externalSeries,n)))switch(n){
        case 'open':return function(){++steps;return B[bar].open;};case 'high':return function(){++steps;return B[bar].high;};
        case 'low':return function(){++steps;return B[bar].low;};case 'close':return function(){++steps;return B[bar].close;};
        case 'volume':return function(){++steps;return B[bar].volume||0;};case 'time':return function(){++steps;return B[bar].time*1000;};
        case 'bar_index':return function(){++steps;return bar;};
        default:return function(env){++steps;return lookup(n,env,x);};
      }
      var hops=-1,cell=null,of=null;
      return function(env){
        ++steps;
        if(hops===0){var v=env.v[n];return v!==undefined?v:lookup(n,env,x);}
        if(hops>0){for(var e=env,i=hops;i>0;i--)e=e.up;var u=e.v[n];return u!==undefined?u:lookup(n,env,x);}
        if(cell!==null&&of===G)return cell.v;
        var d=0;for(var q=env;q;q=q.up,d++)if(n in q.v){hops=d;return q.v[n];}
        if(!x.libraryConstant){var top=G[n];if(top!==undefined){cell=top;of=G;return top.v;}}
        return lookup(n,env,x);
      };
    }
    function readyBin(x){
      var a=kid(x.a),b=kid(x.b),o=x.o,v6=x.pineV6Comparison,whole=x.intDivide;
      var rest=function(l,r){return pineBinary(o,l,r,v6,whole,x.ln);};
      switch(o){
        case '+':return function(env){++steps;var l=a(env),r=b(env);return typeof l==='number'&&typeof r==='number'&&isFinite(l)&&isFinite(r)?l+r:rest(l,r);};
        case '-':return function(env){++steps;var l=a(env),r=b(env);return typeof l==='number'&&typeof r==='number'&&isFinite(l)&&isFinite(r)?l-r:rest(l,r);};
        case '*':return function(env){++steps;var l=a(env),r=b(env);return typeof l==='number'&&typeof r==='number'&&isFinite(l)&&isFinite(r)?l*r:rest(l,r);};
        case '/':return function(env){++steps;var l=a(env),r=b(env);return !whole&&typeof l==='number'&&typeof r==='number'&&isFinite(l)&&isFinite(r)?r===0?null:l/r:rest(l,r);};
        case '<':return function(env){++steps;var l=a(env),r=b(env);if(typeof l==='number'&&typeof r==='number'){var d=l-r;if(d>=2e-9&&d<Infinity)return false;if(d<=-2e-9&&d>-Infinity)return true;}return rest(l,r);};
        case '>':return function(env){++steps;var l=a(env),r=b(env);if(typeof l==='number'&&typeof r==='number'){var d=l-r;if(d>=2e-9&&d<Infinity)return true;if(d<=-2e-9&&d>-Infinity)return false;}return rest(l,r);};
        case '<=':return function(env){++steps;var l=a(env),r=b(env);if(typeof l==='number'&&typeof r==='number'){var d=l-r;if(d>=2e-9&&d<Infinity)return false;if(d<=-2e-9&&d>-Infinity)return true;}return rest(l,r);};
        case '>=':return function(env){++steps;var l=a(env),r=b(env);if(typeof l==='number'&&typeof r==='number'){var d=l-r;if(d>=2e-9&&d<Infinity)return true;if(d<=-2e-9&&d>-Infinity)return false;}return rest(l,r);};
        case '==':case '!=':{var same=o==='==';return function(env){++steps;var l=a(env),r=b(env);if(typeof l==='number'&&typeof r==='number'){if(l===r)return isFinite(l)?same:rest(l,r);var d=l-r;if((d>=2e-9||d<=-2e-9)&&d<Infinity&&d>-Infinity)return !same;}return rest(l,r);};}
        default:return function(env){++steps;return rest(a(env),b(env));};
      }
    }
    var BAR_FIELD={open:'open',high:'high',low:'low',close:'close'};
    function readyIdx(x){
      var i=kid(x.i),nm=x.a.k==='name'?x.a.v:null,boolBefore=x.boolHistoryDefault;
      if(x.requireObjectHistoryFirst||nm&&(x.a.libraryConstant||nm.includes('.')))return function(env){return walk(x,env);};
      var place=function(env){var k=i(env);if(k===null)k=Infinity;else if(!isNum(k)||k<0)throw fail('The history index must be 0 or more',x.ln);return Math.round(k);};
      if(nm&&BAR_FIELD[nm]&&!names().has(nm)&&!(opts.externalSeries&&Object.prototype.hasOwnProperty.call(opts.externalSeries,nm)))
        return function(env){++steps;var k=place(env);return bar-k<0?null:B[bar-k][nm];};
      if(nm&&!names().has(nm)&&SERIES[nm])return function(env){++steps;var k=place(env);if(bar-k<0)return null;var now=bar;bar-=k;try{return src0(nm);}finally{bar=now;}};
      if(nm&&!names().has(nm))return function(env){return walk(x,env);};
      if(nm){
        var at=placeOf(nm,false);
        return function(env){
          var how=at.find(env);if(how===0)return walk(x,env);
          ++steps;var k=place(env),now,past;
          if(how===2){
            var cell=at.cell;if(k===0)return cell.v;
            past=bar-k<0?undefined:cell.hist[bar-k];
            return past===undefined?(boolBefore&&typeof cell.v==='boolean'?false:null):past;
          }
          var e=at.env,held=e.localHistory&&nm in e.localHistory?e.localHistory:e.paramHistory&&nm in e.paramHistory?e.paramHistory:null;now=e.v[nm];
          if(held){if(k===0)return now;past=parameterHistoryAt(held[nm],bar-k);return past===null&&boolBefore&&typeof now==='boolean'?false:past;}
          return before(now,k);
        };
      }
      var of=kid(x.a);
      function before(cur,k){var H=x.histBy||(x.histBy={}),hh=H[path]||(H[path]=[]);hh[bar]=cur;return k===0?cur:bar-k<0||hh[bar-k]===undefined?(boolBefore&&typeof cur==='boolean'?false:null):hh[bar-k];}
      return function(env){++steps;var k=place(env);return before(of(env),k);};
    }
    function ready(x){
      const evaluate=readyExpression(x);
      return x.requireBoolCondition ? env=>checkCondition(evaluate(env),x.ln) : evaluate;
    }
    function readyExpression(x){
      switch(x.k){
        case 'lit':{var v=x.v;return function(){++steps;return v;};}
        case 'name':return readyName(x);
        case 'neg':{var a=kid(x.a);return function(env){++steps;var q=a(env);return isNum(q)?-q:null;};}
        case 'not':{var a=kid(x.a);return function(env){++steps;return !a(env);};}
        case 'and':{var a=kid(x.a),b=kid(x.b),all=x.eagerBoolean;return function(env){++steps;var l=!!a(env);if(!all&&!l)return false;var r=!!b(env);return l&&r;};}
        case 'or':{var a=kid(x.a),b=kid(x.b),all=x.eagerBoolean;return function(env){++steps;var l=!!a(env);if(!all&&l)return true;var r=!!b(env);return l||r;};}
        case 'tern':{var c=kid(x.c),a=kid(x.a),b=kid(x.b);return function(env){++steps;return c(env)?a(env):b(env);};}
        case 'bin':return readyBin(x);
        case 'idx':return readyIdx(x);
        case 'field':{
          var a=kid(x.a),name=x.field;
          return function(env){++steps;var o=a(env);if(o===null)return null;if(o&&o.udt){var got=o.fields[name];if(got!==undefined)return got;}if(!o?.udt||!(name in o.fields))throw fail('Unknown object field '+name,x.ln);return o.fields[name];};
        }
        case 'call':return readyCall(x);
        case 'tuple':{var all=x.items.map(kid);return function(env){++steps;var out=new Array(all.length);for(var i=0;i<all.length;i++)out[i]=all[i](env);return out;};}
        default:return function(env){return walk(x,env);};
      }
    }
    function readyCall(c){
      var plan=null; // made at the first call: the script's functions are known by then
      return function(env){
        if(++steps>BUDGET)throw tooLong(c.ln);
        return plan!==null?plan(env):(plan=callPlan(c,env))(env);
      };
    }
    function callPlan(c,env0){
      var slow=function(env){return call(c,env);},f=c.f.v,own=names();
      if(c.f.k!=='name'||typeof f!=='string'||notInOwn[f])return slow;
      var scope=c.libraryMethodScope?c.libraryMethodScope+':':null; // a library's own methods come before the script's
      var a=function(env){return function(i,nm,d){return arg(c,i,nm,env,d);};};
      if(!f.includes('.')){
        if(fns[f]&&!/^(?:__pine_lib_\d+_)?(?:nz|na|int|float|bool|string|color|fixnan)$/.test(f)){
          var run1=null,mine=null;
          return function(env){
            var list=fns[f];if(joint[f])return overload(bothOf(f),c,env);
            if(list.length!==1)return overload(list,c,env);
            if(run1===null||mine!==list[0]){mine=list[0];run1=readyInvoke(mine,c);}
            return run1(env,undefined);
          };
        }
        if(fns[f]||own.has(f))return slow;
        if((f==='int'||f==='float')&&c.args.length&&!Object.keys(c.named).length){var n0=kid(c.args[0]);return f==='float'?n0:function(env){var v=n0(env);return isNum(v)?Math.trunc(v):null;};}
        if((f==='nz'||f==='na')&&!(c.pineVersion>=6)&&c.args.length&&!Object.keys(c.named).length){
          var x0=kid(c.args[0]),x1=c.args[1]?kid(c.args[1]):null;
          return f==='na'?function(env){var v=x0(env);return v==null||typeof v==='number'&&isNaN(v);}
            :function(env){var v=x0(env);return v==null||typeof v==='number'&&!isFinite(v)?x1?x1(env):0:v;};
        }
        if(PINE_ALIAS[f])return function(env){return ta(f,c,env,c);};
        return slow;
      }
      var dot=f.split('.'),root=dot[0],op=dot[1],kids=c.args.map(kid),n=kids.length,quick=quickOf(c);
      if(quick&&quick.math){
        var fn=quick.math,k0=kids[0],k1=kids[1]||null;
        return function(env){
          var m0=k0(env),m1=k1?k1(env):0;
          if(typeof m0==='number'&&typeof m1==='number'&&isFinite(m0)&&isFinite(m1))return fn(m0,m1);
          return m0===null||m1===null||m0===undefined||m1===undefined?null:callOn(c,env,k1?[m0,m1]:[m0]);
        };
      }
      if(quick&&(quick.host||quick.list)){
        var from=quick.host?0:1,at=quick.host?placeOf(root,false):null,h0=quick.list?kids[0]:null,ki=kids[from]||null,kv=kids[from+1]||null,name='array.'+op,other=quick.host?hostPlan(c,root,op):null;
        return function(env){
          var host;if(at){var how=at.find(env);host=how===1?at.env.v[root]:how===2?at.cell.v:undefined;}else host=h0(env);
          if(host&&host.collection==='array'&&!methods[name]&&!(scope&&methods[scope+name])){
            var L=host.v,i=ki?ki(env):null,v=kv?kv(env):null;
            if(op==='size')return L.length;
            if(typeof i==='number'&&i>=0&&i<L.length){
              if(op==='get'){var hit=L[Math.trunc(i)];return hit===undefined?null:hit;}
              if(op==='set'&&!transient&&!host.sliceOf&&plainValue(v)){if(host.verifiedSearchStore)delete host.verifiedSearchStore;steps++;L[Math.trunc(i)]=arrayMember(v,host.enumName,c.ln);return null;}
            }
            if(op==='push'&&!transient&&!host.sliceOf&&L.length<99999&&plainValue(i)){if(host.verifiedSearchStore)delete host.verifiedSearchStore;steps++;L.push(arrayMember(i,host.enumName,c.ln));return null;}
            return collection(name,c,(j,nm,d)=>j===0?host:j===1&&ki?i:j===2&&kv?v:d);
          }
          if(other)return other(env);
          return callOn(c,env,[host].concat(kids.slice(1).map(q=>q(env))));
        };
      }
      if(fns[f]||types[root])return slow;
      if(!own.has(root)){
        if(dot.length!==2)return slow;
        if(root==='ta')return function(env){return ta(op,c,env,c);};
        if(root==='color')return function(env){return color(f,c,env,c);};
        if(root==='math'){
          var plain=n&&!Object.keys(c.named).length,one=n===1&&plain&&op!=='sum'?PINE_MATH[op]:null,m0=kids[0],m1=kids[1];
          if(one)return function(env){var x=m0(env);if(typeof x!=='number'||!isFinite(x))return null;var y=one(x);return isNum(y)?y:null;};
          if(op==='pow'&&n===2&&plain)return function(env){var x=m0(env),y=m1(env);return isNum(x)&&isNum(y)?Math.pow(x,y):null;};
          if(op==='sum'&&n===2&&plain)return function(env){var x=m0(env),q=T.valid(S(c),isNum(x)?x:null,m1(env));if(!q)return null;var sum=0;for(var i=0;i<q.length;i++)sum+=q[i];return sum;};
          return function(env){return mathCall(f,c,env,a(env));};
        }
        if(root==='matrix'&&(op==='get'&&n===3||op==='set'&&n===4)&&!Object.keys(c.named).length)return function(env){return cellOf(kids[0](env),kids[1](env),kids[2](env),kids[3]?kids[3](env):null,op,c);};
        if(root==='array'||root==='map'||root==='matrix')return function(env){return collection(f,c,a(env));};
        if(root==='line'||root==='box'||root==='label'||root==='table'||root==='linefill'||root==='polyline')return function(env){return drawing(f,c,a(env));};
        return slow;
      }
      return dot.length===2&&!PINE_SPACES.has(root)?hostPlan(c,root,op):slow;
    }
    function plainValue(v){return v===null||typeof v==='number'||typeof v==='boolean'||typeof v==='string'||typeof v==='object'&&!!(v.udt||v.enumType||v.drawing);}
    // one cell of a matrix, read or written; anything out of the ordinary goes by the full rules with the values already worked out
    function cellOf(m,i,j,v,op,c){
      if(m&&m.collection==='matrix'&&!transient&&typeof i==='number'&&typeof j==='number'&&i>=0&&j>=0&&i<m.rows&&j<m.cols){
        var at=Math.trunc(i)*m.cols+Math.trunc(j);
        if(op==='get')return m.v[at];
        if(plainValue(v)){m.v[at]=v;return null;}
      }
      return collection('matrix.'+op,c,(k,nm,d)=>k===0?m:k===1?i:k===2?j:k===3&&op==='set'?v:d);
    }
    // held.method(…) where held is the script's own variable
    function hostPlan(c,root,op){
      var at=placeOf(root,false),scope=c.libraryMethodScope?c.libraryMethodScope+':':null,slow=function(env){return call(c,env);},ready1=null,ready2=null,known=PINE_OBJECT.test(op);
      if(/^(?:linefill|polyline|chart|tile|str|input|math|request|ta|color)$/.test(root)||COLORS[root])return slow;
      var cells=(op==='get'&&c.args.length===2||op==='set'&&c.args.length===3)&&!Object.keys(c.named).length?c.args.map(kid):null;
      return function(env){
        var how=at.find(env),held=how===1?at.env.v[root]:how===2?at.cell.v:null;
        if(cells!==null&&held&&held.collection==='matrix'&&!methods['matrix.'+op]&&!(scope&&methods[scope+'matrix.'+op]))return cellOf(held,cells[0](env),cells[1](env),cells[2]?cells[2](env):null,op,c);
        if(held===null||held===undefined||typeof held!=='object')return slow(env);
        var shifted=function(i,nm,d){return i===0?held:i<0?arg(c,i,nm,env,d):arg(c,i-1,nm,env,d);};
        if(held.drawing)return known?onReceiver(held,op,c,env,function(i,nm,d){return arg(c,i,nm,env,d);}):slow(env);
        var kind=held.udt||held.enumType||held.collection;if(!kind)return slow(env);
        var list=scope&&methods[scope+kind+'.'+op]||methods[kind+'.'+op];
        if(list){
          if(builtinInside(list,held,op)||builtinFits(list,held,op,c))return held.collection?collection(held.collection+'.'+op,c,shifted):slow(env);
          if(list.length!==1)return overload(list,c,env,held);
          if(ready1!==list[0]){ready1=list[0];ready2=readyInvoke(ready1,c);}
          return ready2(env,held);
        }
        return held.collection?collection(held.collection+'.'+op,c,shifted):slow(env);
      };
    }
    // A call of one function with the arguments of one place: who gets what is settled at the first call, by the full rules.
    var typeTests=Object.create(null);
    function typeTest(t){return typeTests[t]||(typeTests[t]=t==='int'?Number.isInteger:t==='float'?isNum:t==='bool'?v=>typeof v==='boolean':t==='string'||t==='color'?v=>typeof v==='string':v=>v!==undefined&&typeof v==='object'&&(v.udt===t||v.drawing===t||v.enumType===t)||typeMatches(v,t));}
    function readyInvoke(fn,c){
      var spots=null,places=new Map(),params=null,body=null,hist=null;
      function settle(method){
        params=fn.parameters||fn.params.map(name=>({name,type:null,defaultValue:null}));var shift=method?1:0;
        spots=params.map((p,i)=>{
          var j=i-shift,from=j<0?null:c.args[j]!==undefined?kid(c.args[j]):c.named[p.name]!==undefined?kid(c.named[p.name]):p.defaultValue?kid(p.defaultValue):null;
          return {name:p.name,type:p.type||null,test:p.type?typeTest(p.type):null,from,inside:j>=0&&c.args[j]===undefined&&c.named[p.name]===undefined,strict:fn.pineVersion>=6&&p.type==='bool'};
        });
        hist=fn.historyParameterNames?.length?fn.historyParameterNames:null;body=fn.e?kid(fn.e):null;
      }
      return function(env,receiver){
        if(spots===null||transient){var first=invoke(fn,c,env,receiver);if(!transient)settle(receiver!==undefined);return first;}
        var v=new Vars(),loc=new Scope(v,null),keep=path,i,p,value;
        for(i=0;i<spots.length;i++){
          p=spots[i];value=p.from===null?receiver:p.from(p.inside?loc:env);
          if(p.type!==null){
            if(typeof value==='number')value=asType(value,p.type,fn.pineVersion);
            if(value!==null&&!p.test(value))throw fail('Argument '+p.name+' requires '+p.type,c.ln);
            if(p.strict){strictBool(value,c.ln);boolBinding(loc,p.name,true);}
          }else if(value!==value||value===Infinity||value===-Infinity)value=asType(value,p.type,fn.pineVersion);
          v[p.name]=value;
        }
        loc.kinds=params;
        var place=places.get(keep);
        if(place===undefined){place={path:keep+'/'+c.id,hist:hist?hist.map(name=>{var key=keep+'/'+c.id+':'+name,h=parameterHistories.get(key);if(!h){h={bars:[],values:[]};parameterHistories.set(key,h);}return h;}):null};places.set(keep,place);}
        path=place.path;
        if(hist!==null){
          var own=loc.paramHistory=Object.create(null);
          for(i=0;i<hist.length;i++){var h=place.hist[i],z=h.bars.length-1;if(h.bars[z]===bar)h.values[z]=v[hist[i]];else{h.bars.push(bar);h.values.push(v[hist[i]]);}own[hist[i]]=h;}
        }
        running.push(fn);try{return body!==null?body(loc):run(fn.body,loc,true);}finally{running.pop();path=keep;}
      };
    }
    // ── the same for statements ──
    function readyDecl(s){
      var n=s.name,e=kid(s.e),isVar=s.isVar,strict=s.pineVersion>=6&&/(?:^| )bool(?: |$)/.test(s.declarationType)&&!s.declarationType.includes('<'),past=localHistoryNames.has(n),cell=null,of=null;
      if(s.e.k==='call'&&/^input(?:\.|$)/.test(s.e.f.v))s.e.inputName=n;
      return function(env,last){
        if(env){
          if(isVar){
            var box=S(s,'/localVar');if(!box.initialized){var w=e(env);box.value=strict?strictBool(w,s.ln):w;box.initialized=true;}
            if(!env.persistent)env.persistent=Object.create(null);env.persistent[n]=box;env.v[n]=box.value;
            boolBinding(env,n,strict,s.bindingType==='bool');if(past)bindLocalHistory(env,s,box.value);return box.value;
          }
          var v=e(env);if(strict)strictBool(v,s.ln);
          if(env.persistent)delete env.persistent[n];
          env.v[n]=v;boolBinding(env,n,strict,s.bindingType==='bool');
          if(past)bindLocalHistory(env,s,v);
          return v;
        }
        if(cell===null||of!==G){cell=G[n];of=G;if(cell===undefined){cell=null;return step1(s,env,last);}}
        if(!isVar||!cell.init){var g=e(null);if(strict)strictBool(g,s.ln);cell.v=g;cell.init=true;cell.strictBool=strict;}
        return cell.v;
      };
    }
    function readySet(s){
      var n=s.name,e=kid(s.e),op=s.op,at=n.includes('.')?null:placeOf(n,false),ch=op[0];
      if(!at||s.libraryConstWrite||!/^(?::=|[-+*/%]=)$/.test(op))return function(env,last){return step1(s,env,last);};
      return function(env,last){
        var how=at.find(env);if(how===0)return step1(s,env,last);
        var box=at.env,cell=at.cell,cur=op===':='?null:how===1?box.v[n]:cell.v,r=e(env),v;
        if(op===':=')v=r;
        else if(op==='+='&&(typeof cur==='string'||typeof r==='string'))v=pineBinary('+',cur,r);
        else if(!isNum(cur)||!isNum(r))v=null;
        else v=ch==='+'?cur+r:ch==='-'?cur-r:ch==='*'?cur*r:ch==='%'?pineModulo(cur,r):r===0?null:cur/r;
        if(how===2){if(cell.strictBool)strictBool(v,s.ln);cell.v=v;return v;}
        if(box.boolBindings&&box.boolBindings[n])strictBool(v,s.ln);
        box.v[n]=v;
        if(box.localHistory)rememberLocalHistory(box.localHistory[n],v);
        if(box.persistent){var q=box.persistent[n];if(q!==undefined)q.value=v;}
        return v;
      };
    }
    function readyIf(s){
      if(s.target)return function(env,last){return step1(s,env,last);};
      var arms=[],end=null;for(var q=s;q;q=q.els){if(q.k==='block'){end=q.body;break;}arms.push({c:kid(q.c),body:q.body});}
      return function(env){
        for(var i=0;i<arms.length;i++)if(arms[i].c(env))return run(arms[i].body,new Scope(new Vars(),env));
        return end!==null?run(end,new Scope(new Vars(),env)):(s.returnsBool?false:null);
      };
    }
    function readyFor(s){
      if(s.target)return function(env,last){return step1(s,env,last);};
      if(s.k==='while'){
        var c=kid(s.c);
        return function(env){var result=null;while(c(env)){if(++steps>BUDGET)throw tooLong(s.ln);var got=run(s.body,new Scope(new Vars(),env));if(got===loopBreak)break;if(got!==loopContinue)result=got;}return result;};
      }
      var from=kid(s.a),to=kid(s.b),by=s.s?kid(s.s):null,n=s.v,again=s.pineVersion>=6,body=s.body;
      return function(env){
        var a=from(env),b=to(env),step=by?by(env):1,result=null;
        if(isNum(a)&&isNum(b)&&isNum(step)&&step>0){
          var up=a<=b,delta=up?step:-step;
          for(var q=a;isNum(b)&&(up?q<=b:q>=b);q+=delta){
            if(++steps>BUDGET)throw tooLong(s.ln);
            var v=new Vars();v[n]=q;var got=run(body,new Scope(v,env));
            if(got===loopBreak)break;if(got!==loopContinue)result=got;
            if(again)b=to(env);
          }
        }
        return result;
      };
    }
    function readySwitch(s){
      if(s.target)return function(env,last){return step1(s,env,last);};
      var key=s.selector?kid(s.selector):null,arms=s.arms.map(q=>({c:q.cond===null?null:kid(q.cond),e:q.e?kid(q.e):null,body:q.body}));
      return function(env){
        var k=key!==null?key(env):null;
        for(var i=0;i<arms.length;i++){var q=arms[i];if(q.c===null||(key!==null?checkEnumPair(q.c(env),k,s.ln):q.c(env)))return q.e!==null?q.e(env):run(q.body,new Scope(new Vars(),env));}
        return s.returnsBool?false:null;
      };
    }
    function readyTup(s){
      var e=kid(s.e),list=s.names;
      return function(env){
        var v=e(env);if(!Array.isArray(v))v=severalOf(v,s);
        if(v.length!==list.length)throw fail('Tuple arity mismatch in declaration',s.ln);
        for(var i=0;i<list.length;i++){
          if(list[i]==='_')continue;
          if(env)env.v[list[i]]=v[i];
          else{var g=G[list[i]]||(G[list[i]]={v:null,hist:[]});g.v=v[i]===undefined?null:v[i];}
        }
        return v;
      };
    }
    function severalOf(v,s){
      if(s.e.k==='call'&&s.e.f.v==='request.security_lower_tf'&&
        (v?.v?.some(x=>x!=null)||lowerWidth(s.e.args[2]||s.e.named.expression)===0))
        throw fail('The right side does not return several values',s.ln);
      if(v==null)return s.names.map(()=>null);
      if(v.collection==='array')return s.names.map((_,q)=>({collection:'array',v:v.v.map(z=>Array.isArray(z)?z[q]:null)}));
      throw fail('The right side does not return several values',s.ln);
    }
    function readyStep(s){
      switch(s.k){
        case 'decl':return readyDecl(s);
        case 'set':return readySet(s);
        case 'expr':{var e=kid(s.e);return function(env){return e(env);};}
        case 'if':return readyIf(s);
        case 'for':case 'while':return readyFor(s);
        case 'switch':return readySwitch(s);
        case 'tup':return readyTup(s);
        case 'break':return function(){return loopBreak;};
        case 'continue':return function(){return loopContinue;};
        default:return function(env,last){return step1(s,env,last);};
      }
    }
    // A fill recalculation is a new submission pass, even on the same bar.
    var submissionPass=0;
    function run(body,env,isFn){
      if(body===prog)submissionPass++;
      var last=null;
      for(var i=0;i<body.length;i++){
        var s=body[i];if(++steps>BUDGET)throw tooLong();
        last=FAST?(s.go||keepOn(s,'go',readyStep(s)))(env,last):step1(s,env,last);
        if(riskAfterDeclaration&&body===prog&&riskAfterDeclaration.has(s)){
          for(const call of riskAfterDeclaration.get(s))installRisk(call);
          riskAfterDeclaration.delete(s);
          if(!riskAfterDeclaration.size)riskAfterDeclaration=null;
        }
        if(last===loopBreak||last===loopContinue)return last;
      }
      return last;
    }
    function walk(x, env) {
      if (++steps > BUDGET) throw fail('The script takes too long to run');
      switch (x.k) {
        case 'lit': return x.v;
        case 'name': return lookup(x.v, env, x);
        case 'field': {
          var object=ev(x.a,env);
          if(object===null)return null;
          if(!object?.udt||!Object.prototype.hasOwnProperty.call(object.fields,x.field))throw fail('Unknown object field '+x.field,x.ln);
          return object.fields[x.field];
        }
        case 'neg': { var a = ev(x.a, env); return isNum(a) ? -a : null; }
        case 'not': return !ev(x.a, env);
        case 'and': case 'or': {
          var left=!!ev(x.a,env);
          if(!x.eagerBoolean&&((x.k==='and'&&!left)||(x.k==='or'&&left)))return left;
          var right=!!ev(x.b,env);
          return x.k==='and'?left&&right:left||right;
        }
        case 'tern': return ev(x.c, env) ? ev(x.a, env) : ev(x.b, env);
        case 'tuple': return x.items.map(function (q) { return ev(q, env); });
        case 'bin': return pineBinary(x.o,ev(x.a,env),ev(x.b,env),x.pineV6Comparison,x.intDivide,x.ln);
        case 'call': return call(x, env);
        case 'idx': { var k = ev(x.i, env); if(k===null)k=Infinity;else if(!isNum(k)||k<0)throw fail('The history index must be 0 or more',x.ln); k = Math.round(k);
          if(x.requireObjectHistoryFirst){
            // Namespaced time series also contain dots. Reject only actual
            // object fields, not valid history on e.g. barstate or strategy.
            var rootName=x.a.v.split('.')[0],rootValue,found=false;
            for(var scope=env;scope;scope=scope.up)if(Object.prototype.hasOwnProperty.call(scope.v,rootName)){rootValue=scope.v[rootName];found=true;break;}
            if(!found)rootValue=G[rootName]?.v;
            if(rootValue?.udt)throw fail('Pine v6 cannot index an object field directly. Use (object[1]).field or assign the field to a variable first.',x.ln);
          }
          if (x.a.k === 'name') { var nm = x.a.v, inEnv = false; for (var e = env; e; e = e.up) if (Object.prototype.hasOwnProperty.call(e.v, nm)){
            inEnv=true;
            if(e.localHistory&&Object.prototype.hasOwnProperty.call(e.localHistory,nm)){
              if(k===0)return e.v[nm];
              var previous=parameterHistoryAt(e.localHistory[nm],bar-k);
              return previous===null&&x.boolHistoryDefault&&typeof e.v[nm]==='boolean'?false:previous;
            }
            if(e.paramHistory&&Object.prototype.hasOwnProperty.call(e.paramHistory,nm)){
              if(k===0)return e.v[nm];
              var committed=parameterHistoryAt(e.paramHistory[nm],bar-k);
              return committed===null&&x.boolHistoryDefault&&typeof e.v[nm]==='boolean'?false:committed;
            }
            break;
          }
            if(!inEnv&&x.a.libraryConstant)return bar-k<0?null:x.a.libraryConstant.value;
            if (!inEnv && G[nm]) {
              if(k===0)return G[nm].v;
              var saved=bar-k<0?undefined:G[nm].hist[bar-k];
              return saved===undefined?(x.boolHistoryDefault&&typeof G[nm].v==='boolean'?false:null):saved;
            }
            if(!inEnv&&nm.startsWith('barstate.')){
              if(bar-k<0){
                if(x.boolHistoryDefault&&typeof barState(nm,bar)==='boolean')return false;
                if(!x.boolHistoryDefault)return null;
              }else{var bs=barState(nm,bar-k);if(bs!==undefined)return bs;}
            }
            if(!inEnv&&k>0&&pastOf[nm]&&bar>0){var was=bar-k<0?undefined:pastOf[nm][bar-k];return was===undefined?(x.boolHistoryDefault&&typeof lookup(nm,env,x.a)==='boolean'?false:null):was;}
            if (!inEnv && SERIES[nm]) { if (bar - k < 0) return null; var keep = bar; bar -= k; var v = src0(nm); bar = keep; return v; } }
          var cur = ev(x.a, env), H = x.histBy || (x.histBy = {}), hh = H[path] || (H[path] = []); hh[bar] = cur; return k===0?cur:bar-k<0||hh[bar-k]===undefined?(x.boolHistoryDefault&&typeof cur==='boolean'?false:null):hh[bar-k]; }
      }
      throw fail('Cannot evaluate this', x.ln);
    }
    function checkVaripReplay(isVarip,v,ln){
      if(updatesByBar&&isVarip&&v?.collection)
        throw fail('Realtime indicator replay does not yet support varip '+v.collection+' references',ln);
      return v;
    }
    function writeObjectField(obj,field,value,ln){
      var def=types[obj.udt],persistentType=def?.varipFields[field];
      if(def?.pineVersion>=6&&def.fields.find(f=>f.name===field)?.type==='bool')strictBool(value,ln);
      if(persistentType&&!typeMatches(value,persistentType))throw fail('varip field '+field+' requires '+persistentType,ln);
      if(transient&&!persistentType){
        if(!transientObjectUndo)transientObjectUndo=new Map();
        var originals=transientObjectUndo.get(obj);
        if(!originals){originals=new Map();transientObjectUndo.set(obj,originals);}
        if(!originals.has(field))originals.set(field,obj.fields[field]);
      }
      obj.fields[field]=value;
    }
    function setVar(name, v, env, ln, libraryConstWrite) { if(name.includes('.')){var parts=name.split('.'),field=parts.pop();if(libraryConstWrite){var localRoot=false;for(var scope=env;scope;scope=scope.up)if(Object.prototype.hasOwnProperty.call(scope.v,parts[0])){localRoot=true;break;}if(!localRoot)throw fail('Cannot reassign immutable library constant '+parts[0],ln);}var obj=lookup(parts.join('.'),env,{ln});if(!obj||!obj.udt||!Object.prototype.hasOwnProperty.call(obj.fields,field))throw fail('Unknown object field '+field,ln);writeObjectField(obj,field,v,ln);return;} for (var e = env; e; e = e.up) if (Object.prototype.hasOwnProperty.call(e.v, name)) { if(e.boolBindings?.[name])strictBool(v,ln);e.v[name] = v; rememberLocalHistory(e.localHistory?.[name],v); if(e.persistent&&Object.prototype.hasOwnProperty.call(e.persistent,name))e.persistent[name].value=checkVaripReplay(e.persistent[name].replayVarip,v,ln); return; } if(libraryConstWrite)throw fail('Cannot reassign immutable library constant '+name,ln); if (G[name]) { if(G[name].strictBool)strictBool(v,ln);G[name].v = checkVaripReplay(G[name].isVarip,v,ln); return; } throw fail('"' + name + '" is not declared: use = first, then :=', ln); }
    function conditionalAssign(target,value,env,ln,stmt){
      if(!target)return value;
      if(target.names){
        if(value===null)value=target.names.map(()=>null);
        if(!Array.isArray(value)||value.length!==target.names.length)throw fail('Conditional tuple arity mismatch',ln);
        target.names.forEach(function(n,i){if(n==='_')return;if(env)env.v[n]=checkVaripReplay(env.persistent?.[n]?.replayVarip,value[i],ln);else{var g=G[n]||(G[n]={v:null,hist:[]});g.v=checkVaripReplay(g.isVarip,value[i],ln);}});
      }else{
        var enforceBool=stmt.pineVersion>=6&&target.isBool;
        if(enforceBool){if(value===null)value=false;strictBool(value,ln);}
        checkVaripReplay(target.isVarip,value,ln);
        if(target.op!=='='){
          if(target.op!==':='){var had=lookup(target.name,env,{ln});value=had===null||value===null?null:pineBinary(target.op[0],had,value);}
          setVar(target.name,value,env,ln,target.libraryConstWrite);
        }
        else if(env){if(target.isVar){var cell=S(stmt,'/localVar');cell.value=value;cell.initialized=true;if(!env.persistent)env.persistent=Object.create(null);env.persistent[target.name]=cell;}else if(env.persistent)delete env.persistent[target.name];env.v[target.name]=value;boolBinding(env,target.name,enforceBool,target.bindingType==='bool');}
        else {var g=G[target.name]||(G[target.name]={v:null,hist:[],init:false});g.v=value;g.init=true;g.isVarip=target.isVarip;g.strictBool=enforceBool;g.declaredBool=target.bindingType==='bool';}
      }
      return value;
    }
    function initializedConditional(target,env,stmt){if(!target||!target.isVar)return false;if(!env)return !!(G[target.name]&&G[target.name].init);var cell=S(stmt,'/localVar');if(!cell.initialized)return false;if(!env.persistent)env.persistent=Object.create(null);env.persistent[target.name]=cell;env.v[target.name]=cell.value;return true;}
    function step1(s, env, last) {
      {
        switch (s.k) {
          case 'switch': {if(initializedConditional(s.target,env,s)){last=env?env.v[s.target.name]:G[s.target.name].v;break;}var key=s.selector?ev(s.selector,env):null,result=s.returnsBool?false:null;for(var arm of s.arms){if(arm.cond===null||(s.selector?checkEnumPair(ev(arm.cond,env),key,s.ln):!!ev(arm.cond,env))){result=arm.e?ev(arm.e,env):run(arm.body,new Scope(new Vars(),env));break;}}if(result===loopBreak||result===loopContinue)return result;last=conditionalAssign(s.target,result,env,s.ln,s);break;}
          case 'type': {
            if(transient&&!tick&&types[s.name]!==s)throw fail('A user-defined type must be declared before historical fill recalculation',s.ln);
            types[s.name]=s;break;
          }
          case 'enum': if(!enums[s.name]){var members=Object.create(null);for(var member of s.members)members[member.name]=Object.freeze({enumType:s.name,name:member.name,title:member.title});enums[s.name]=members;}break;
          case 'fn': if(s.methodType){var key=(s.libraryMethodScope?s.libraryMethodScope+':':'')+s.methodType.split('<')[0]+'.'+s.name;registerOverload(methods,key,s);if(opts.openScripts){const plain=s.plainName||(s.libraryMethodScope||s.libraryCallable?null:s.name);if(plain)(joint[plain]??=[]).push(s);}if(s.libraryCallable)registerOverload(fns,s.libraryCallable,s);}else{registerOverload(fns,s.name,s);}break;
          case 'decl': { var enforceBool=s.pineVersion>=6&&/(?:^| )bool(?: |$)/.test(s.declarationType)&&!s.declarationType.includes('<');var initializer=()=>{var value=ev(s.e,env);return enforceBool?strictBool(value,s.ln):value;}; if(s.e.k==='call'&&/^input(?:\.|$)/.test(s.e.f.v))s.e.inputName=s.name; if (env) { if(s.isVar){var cell=S(s,'/localVar');if(!cell.initialized){cell.value=checkVaripReplay(s.isVarip,initializer(),s.ln);cell.initialized=true;}if(!env.persistent)env.persistent=Object.create(null);env.persistent[s.name]=cell;last=env.v[s.name]=cell.value;}else{if(env.persistent)delete env.persistent[s.name];last=env.v[s.name]=initializer();} boolBinding(env,s.name,enforceBool,s.bindingType==='bool');bindLocalHistory(env,s,last); } else { var g = G[s.name] || (G[s.name] = { v: null, hist: [], isVar: s.isVar, isVarip:s.isVarip, init: false }); if (!s.isVar || !g.init) { g.v = checkVaripReplay(s.isVarip||g.isVarip,initializer(),s.ln); g.init = true;g.strictBool=enforceBool;g.declaredBool=s.bindingType==='bool'; } last = g.v; } break; }
          case 'setfield': {
            var holder=ev(s.host,env);
            if(holder===null&&opts.openScripts){noteOnce('nafield','The script changes .'+s.field+' of an object that is na on some candles; nothing is changed there.');last=null;break;}
            if(!holder?.udt||!Object.prototype.hasOwnProperty.call(holder.fields,s.field))throw fail('Unknown object field '+s.field,s.ln);
            var was=s.op===':='?null:holder.fields[s.field],fresh=ev(s.e,env),made=s.op===':='?fresh:was===null||fresh===null?null:pineBinary(s.op[0],was,fresh);
            writeObjectField(holder,s.field,made,s.ln);last=made;break;
          }
          case 'set': { var cur = s.op === ':=' ? null : lookup(s.name, env, s), r = ev(s.e, env), nv = s.op === ':=' ? r : s.op === '+=' && (typeof cur === 'string' || typeof r === 'string') ? pineBinary('+', cur, r) : !isNum(cur) || !isNum(r) ? null : s.op === '+=' ? cur + r : s.op === '-=' ? cur - r : s.op === '*=' ? cur * r : s.op === '%=' ? pineModulo(cur,r) : r === 0 ? null : cur / r; setVar(s.name, nv, env, s.ln,s.libraryConstWrite); last = nv; break; }
          case 'tup': { var tv = ev(s.e, env); if (opts.openScripts && !Array.isArray(tv)) tv=severalOf(tv,s); if (!Array.isArray(tv)) throw fail('The right side does not return several values', s.ln); if(tv.length!==s.names.length)throw fail('Tuple arity mismatch in declaration',s.ln); last = tv; s.names.forEach(function (nm, q) { if(nm==='_')return; if (env) env.v[nm] = checkVaripReplay(env.persistent?.[nm]?.replayVarip,tv[q],s.ln); else { var g=G[nm]||(G[nm]={v:null,hist:[]});g.v=checkVaripReplay(g.isVarip,tv[q]===undefined?null:tv[q],s.ln); } }); break; }
          case 'if': { if(initializedConditional(s.target,env,s)){last=env?env.v[s.target.name]:G[s.target.name].v;break;}var node = s, done = false, result=s.returnsBool?false:null; while (node && !done) { if (node.k === 'block') { result = run(node.body, new Scope(new Vars(),env)); done = true; } else if (ev(node.c, env)) { result = run(node.body, new Scope(new Vars(),env)); done = true; } else node = node.els; } if(result===loopBreak||result===loopContinue)return result;last=conditionalAssign(s.target,result,env,s.ln,s);break; }
          case 'once': {
            var onceState=S(s,'/once');
            if(!onceState.fired){
              var condition=s.c?ev(s.c,env):true;
              if(typeof condition!=='boolean')throw fail('once condition requires a bool',s.ln);
              if(condition){
                // Tentative passes use forked state; only closing evaluation
                // commits the flag, independently of any varip side effects.
                onceState.fired=true;
                var left=run(s.body,new Scope(new Vars(),env));if(left===loopBreak||left===loopContinue)return left;
              }
            }
            last=null;break;
          }
          case 'break': return loopBreak; // handed up to the loop, through any if or switch in between
          case 'continue': return loopContinue;
          case 'for': case 'forin': case 'while': {
            if(initializedConditional(s.target,env,s)){last=env?env.v[s.target.name]:G[s.target.name].v;break;}
            var result=null,stopLoop=false;
            function iterate(loc){if(++steps>BUDGET)throw fail('The script takes too long to run',s.ln);var got=run(s.body,loc);if(got===loopBreak)stopLoop=true;else if(got!==loopContinue)result=got;}
            if(s.k==='for'){
              var a=ev(s.a,env),b=ev(s.b,env),step=s.s?ev(s.s,env):1;
              if(isNum(a)&&isNum(b)&&isNum(step)&&step>0){
                var direction=a<=b?1:-1,delta=step*direction;
                for(var q=a;isNum(b)&&(direction>0?q<=b:q>=b)&&!stopLoop;q+=delta){
                  var loc=new Scope(new Vars(),env);loc.v[s.v]=q;iterate(loc);
                  if(s.pineVersion>=6&&!stopLoop)b=ev(s.b,env);
                }
              }
            }else if(s.k==='forin'){
              var col=ev(s.source,env);
              if(opts.openScripts&&(col===null||col===undefined)){noteOnce('nolist','The script read a list that is na on some candles; those reads give na.');break;}
              if(!col||!['array','map','matrix'].includes(col.collection))throw fail('for…in requires a collection',s.ln);
              if(col.collection==='map'){
                if(s.vars.length!==2)throw fail('Map iteration requires [key,value]',s.ln);
                for(var pair of col.v){var loc=new Scope(new Vars(),env);loc.v[s.vars[0]]=pair[0];loc.v[s.vars[1]]=pair[1];iterate(loc);if(stopLoop)break;}
              }else if(col.collection==='matrix'){
                for(var j=0;j<col.rows&&!stopLoop;j++){var loc=new Scope(new Vars(),env);if(s.vars.length===2)loc.v[s.vars[0]]=j;steps+=col.cols;if(steps>BUDGET)throw fail('The script takes too long to run',s.ln);loc.v[s.vars[s.vars.length-1]]={collection:'array',v:col.v.slice(j*col.cols,(j+1)*col.cols)};iterate(loc);}
              }else{
                for(var j=0;j<col.v.length&&!stopLoop;j++){var loc=new Scope(new Vars(),env);if(s.vars.length===2)loc.v[s.vars[0]]=j;loc.v[s.vars[s.vars.length-1]]=col.v[j];iterate(loc);}
              }
            }else while(!stopLoop&&ev(s.c,env))iterate(new Scope(new Vars(),env));
            last=conditionalAssign(s.target,result,env,s.ln,s);break;
          }
          case 'expr': last = ev(s.e, env); break;
        }
      }
      return last;
    }
    var fillPasses=0;
    function uncommittedPass(){
      var committed=G;
      G=Object.create(null);
      for(var name in committed)G[name]=committed[name].isVarip?committed[name]:{...committed[name]};
      transient=Object.create(null);
      if(tick)realtimeCollectionUndo=new Map();
      try{
        run(prog,null);
        for(var name in G)if(G[name].isVarip)committed[name]=G[name];
      }finally{
        if(realtimeCollectionUndo){for(var [ref,original] of realtimeCollectionUndo)ref.v=original;realtimeCollectionUndo=null;}
        if(transientObjectUndo){
          for(var [object,fields] of transientObjectUndo)for(var [field,original] of fields)object.fields[field]=original;
          transientObjectUndo=null;
        }
        G=committed;transient=null;
      }
    }
    BR.afterFill=function(){
      if(++fillPasses>128)throw fail('Exceeded 128 historical fill recalculations on one chart bar');
      BR.discardUnboundExits();
      uncommittedPass();
      BR.discardUnboundExits();
    };
    var replayAlertBars=updatesByBar?new Map():null;
    if(updatesByBar){out.realtimeTrace=[];out.replayAlertEvents=[];}
    var retainOpen=opts.preserveOpenPositions===true||replayStrategy;
    var cashPeak=null,maxCloseDrawdown=0,maxCloseDrawdownPercent=0;
    everyBarList();
    for (bar=0;bar<n;bar++) {
      fillPasses=0;path='';
      if(bar>=realtimeStart){
        var candle=B[bar], ticks=updatesByBar[bar-realtimeStart];
        try{
          for(tickIndex=0;tickIndex<ticks.length;tickIndex++){
            tick=ticks[tickIndex];
            B[bar]={time:candle.time,open:tick.open,high:tick.high,low:tick.low,close:tick.close,volume:tick.volume};
            if(replayStrategy){BR.bar=bar;BR.brokerTick(tick.close,candle.time);}
            for(var plot of out.plots){plot.v[bar]=null;if(plot.cols)plot.cols[bar]=null;}
            if(tick.confirmed){run(prog,null);everyBar();}else uncommittedPass();
            out.realtimeTrace.push({bar,time:candle.time,confirmed:tick.confirmed,values:out.plots.map(p=>p.v[bar])});
          }
        }finally{B[bar]=candle;tick=null;tickIndex=-1;}
        if(!ticks[ticks.length-1].confirmed)continue;
      }else {
        if(BR.on){BR.bar=bar;BR.brokerBar();BR.discardUnboundExits();}
        run(prog,null);everyBar();
        if(BR.on){if(!inOther)riskCheck();if(BR.recalc)BR.captureBracket();BR.bar=bar;if(BR.processOnClose||BR.pend.some(o=>o.immediately))BR.pending(true);BR.discardUnboundExits();}
      }
      if(BR.on&&retainOpen&&opts.pointValue>0){
        var marked=BR.equityAt(B[bar].close);
        cashPeak=Math.max(cashPeak??BR.cap,marked);
        maxCloseDrawdown=Math.max(maxCloseDrawdown,cashPeak-marked);
        if(cashPeak>0)maxCloseDrawdownPercent=Math.max(maxCloseDrawdownPercent,(cashPeak-marked)*100/cashPeak);
      }
      for(var nm in G)G[nm].hist[bar]=G[nm].v;
    }
    if(BR.on){
      bar=n-1;BR.bar=bar;
      var terminal=null,markPrice=B[bar].close;
      if(retainOpen){
        var equity=BR.equityAt(markPrice);
        var cashKnown=!opts.requireVerifiedStrategyCash||opts.pointValue>0;
        var netAtClose=BR.net-(BR.nativeAccounting&&opts.pointValue>0?BR.activeEntryFees():0);
        terminal={markPrice,equity:cashKnown?equity:null,openProfit:cashKnown?BR.openProfit(markPrice):null,closedNetProfit:cashKnown?BR.net:null,
          netProfit:cashKnown?netAtClose:null,
          maxCloseDrawdown:cashPeak===null?null:maxCloseDrawdown,maxCloseDrawdownPercent:cashPeak===null?null:maxCloseDrawdownPercent,
          ...BR.intrabarRisk(),
          positionSize:BR.lots.reduce((sum,l)=>sum+l.dir*l.qty,0),positionAvgPrice:stratVar('strategy.position_avg_price'),
          openTrades:BR.lots.map(l=>({id:l.id,dir:l.dir,qty:l.qty,entry:l.entry,i:l.i,t0:l.fillTime??B[l.i].time,ticket:l.ticket}))};
      }else for(var lot of BR.lots.slice()){BR.cur=lot;BR.closeAt(markPrice,'end');}
      const first=BR.firstClosedIndex;
      out.strategy={trades:first?BR.trades.slice(first):BR.trades,
        ...(first?{firstClosedIndex:first,trimmedTrades:BR.trades.slice(0,first)}:{}),skipped:BR.skipped,...(opts.scriptFirst?{scriptFirst:true,initialCapital:BR.cap,pointValue:opts.pointValue||null,
        costs:{commissionType:BR.fee?BR.feeType:'none',commissionValue:BR.fee,slippageTicks:BR.slipTicks,
          tickSize:opts.mintick>0?opts.mintick:null}}:{}),...(BR.magnifier?{magnifierInterval:BR.magnifier.sec}:{}),...(terminal?{terminal}:{})};
    }
    out.plots.forEach(function (p, i) { if (!p.title) p.title = out.name + (out.plots.length > 1 ? ' ' + (i + 1) : ''); });
    var ig = Object.keys(ignored); if (ig.length) out.notes.push('Not drawn here: ' + ig.join(', ') + '.');
    out.drawings=['line','box','label'].flatMap(k=>drawings[k]).filter(d=>!d.deleted).map(d=>({...d}));
    if(drawings.table.length)out.tables=drawings.table.filter(d=>!d.deleted).map(d=>({...d,cells:{...d.cells}}));
    var shownTiles=tilesOut();if(shownTiles.length)out.tiles=shownTiles;
    if(drawings.linefill.length)out.linefills=drawings.linefill.filter(d=>!d.deleted&&d.line1&&d.line2&&!d.line1.deleted&&!d.line2.deleted).map(d=>({color:d.color,a:d.line1.id,b:d.line2.id}));
    if(drawings.polyline.length)out.polylines=drawings.polyline.filter(d=>!d.deleted).map(d=>({...d}));
    if(inOther){out.captured=inOther.sites;out.late=lateRows;}
    if (!out.plots.length && !out.hlines.length && !out.drawings.length && !BR.on && !inOther && !opts.discover && !out.tables && !out.tiles && !out.polylines && !out.backgrounds && !out.barColors && !out.candles && !out.logs && !out.historicalAlerts.length) { if (opts.openScripts) out.notes.push('The script ran, but it draws nothing on these candles.'); else throw fail('The script draws nothing: add a plot(…) line'); }
    return out;
  }

  // ════════════════════════════════════════════ MQL ════════════════════════════════════════════
  var MQL_TYPES = { CTrade: 1, int: 1, double: 1, bool: 1, string: 1, datetime: 1, color: 1, long: 1, float: 1, uint: 1, ulong: 1, short: 1, char: 1, void: 1, ENUM_MA_METHOD: 1, ENUM_APPLIED_PRICE: 1, ENUM_TIMEFRAMES: 1 };
  var EMPTY = 2147483647;
  var MQL_PICK = { ENUM_MA_METHOD: ['Simple', 'Exponential', 'Smoothed', 'Linear weighted'], ENUM_APPLIED_PRICE: ['Close', 'Open', 'High', 'Low', 'Median (HL/2)', 'Typical (HLC/3)', 'Weighted (HLCC/4)'] };
  var MQL_TRADE_CONST = { OP_BUY: 0, OP_SELL: 1, OP_BUYLIMIT: 2, OP_SELLLIMIT: 3, OP_BUYSTOP: 4, OP_SELLSTOP: 5, SELECT_BY_POS: 0, SELECT_BY_TICKET: 1, MODE_TRADES: 0, MODE_HISTORY: 1, MODE_POINT: 11, MODE_DIGITS: 12, MODE_SPREAD: 13,
    POSITION_TYPE: 1, POSITION_PRICE_OPEN: 2, POSITION_SL: 3, POSITION_TP: 4, POSITION_VOLUME: 5, POSITION_PROFIT: 6, POSITION_TYPE_BUY: 0, POSITION_TYPE_SELL: 1, SYMBOL_ASK: 1, SYMBOL_BID: 2, SYMBOL_POINT: 3, SYMBOL_DIGITS: 4, ACCOUNT_BALANCE: 1, ACCOUNT_EQUITY: 2, INIT_SUCCEEDED: 0, INIT_FAILED: 1, PERIOD_CURRENT: 0 };
  var MQL_CONST = { MODE_SMA: 0, MODE_EMA: 1, MODE_SMMA: 2, MODE_LWMA: 3, PRICE_CLOSE: 0, PRICE_OPEN: 1, PRICE_HIGH: 2, PRICE_LOW: 3, PRICE_MEDIAN: 4, PRICE_TYPICAL: 5, PRICE_WEIGHTED: 6, MODE_MAIN: 0, MODE_SIGNAL: 1, MODE_UPPER: 1, MODE_LOWER: 2, MODE_OPEN: 0, MODE_LOW: 1, MODE_HIGH: 2, MODE_CLOSE: 3, MODE_VOLUME: 4, DRAW_LINE: 0, DRAW_SECTION: 1, DRAW_HISTOGRAM: 2, DRAW_ARROW: 3, DRAW_ZIGZAG: 4, DRAW_NONE: 12, STYLE_SOLID: 0, STYLE_DASH: 1, STYLE_DOT: 2, STYLE_DASHDOT: 3, STYLE_DASHDOTDOT: 4, EMPTY_VALUE: EMPTY, EMPTY: -1, INIT_SUCCEEDED: 0, INIT_FAILED: 1, NULL: 0, 'true': true, 'false': false, INDICATOR_DATA: 0, INDICATOR_COLOR_INDEX: 1, INDICATOR_CALCULATIONS: 2, PERIOD_CURRENT: 0, DBL_MAX: 1.7976931348623157e308, INT_MAX: 2147483647, M_PI: Math.PI, PLOT_DRAW_TYPE: 100, PLOT_LINE_COLOR: 101, PLOT_LINE_WIDTH: 102, PLOT_LABEL: 103, PLOT_EMPTY_VALUE: 104, PLOT_DRAW_BEGIN: 105, PLOT_LINE_STYLE: 106, INDICATOR_SHORTNAME: 200, INDICATOR_DIGITS: 201, MAIN_LINE: 0, SIGNAL_LINE: 1, UPPER_BAND: 1, LOWER_BAND: 2, BASE_LINE: 0, WHOLE_ARRAY: 0 };
  Object.keys(MQL_TRADE_CONST).forEach(function (k) { if (MQL_CONST[k] == null) MQL_CONST[k] = MQL_TRADE_CONST[k]; });
  var MQL_CLR = { clrred: 'red', clrgreen: 'green', clrblue: 'blue', clrorange: 'orange', clryellow: 'yellow', clrpurple: 'purple', clraqua: 'aqua', clrlime: 'lime', clrmagenta: 'magenta', clrfuchsia: 'fuchsia', clrmaroon: 'maroon', clrnavy: 'navy', clrolive: 'olive', clrsilver: 'silver', clrgray: 'gray', clrwhite: 'white', clrblack: 'black', clrpink: 'pink', clrgold: 'gold', clrbrown: 'brown', clrviolet: 'violet', clrteal: 'teal', clrdodgerblue: 'blue', clrroyalblue: 'blue', clrdeepskyblue: 'aqua', clrcrimson: 'red', clrtomato: 'red', clrorangered: 'orange', clrlimegreen: 'green', clrforestgreen: 'green', clrseagreen: 'teal', clrdarkorange: 'orange', clrgoldenrod: 'gold', clrdarkviolet: 'violet', clrmediumseagreen: 'teal', clrfirebrick: 'maroon', clrslategray: 'gray', clrdimgray: 'gray', clrlightgray: 'silver', clrsteelblue: 'blue', clrcyan: 'cyan', clrkhaki: 'yellow', clrindianred: 'red', clrdarkgreen: 'green', clrmediumvioletred: 'pink', clrnone: null };
  function mqlColor(name) { var k = String(name).toLowerCase(); if (k.indexOf('clr') !== 0) k = 'clr' + k; if (k in MQL_CLR) return MQL_CLR[k] ? COLORS[MQL_CLR[k]] : null; return undefined; }

  function mqlParse(code) {
    var props = {}, body = [];
    String(code).replace(/\r/g, '').split('\n').forEach(function (l) { var m = /^\s*#property\s+(\w+)\s*(.*?)\s*$/.exec(l); if (m) { props[m[1]] = m[2].replace(/^"(.*)"$/, '$1'); body.push(''); } else if (/^\s*#/.test(l)) body.push(''); else body.push(l); });
    var T = lex(body.join('\n'), 1, false), p = 0, nid = 0;
    var isOp = function (v) { return T[p] && T[p].t === 'op' && T[p].v === v; }, isId = function (v) { return T[p] && T[p].t === 'id' && (v == null || T[p].v === v); };
    var lnOf = function () { return (T[p] || T[T.length - 1] || { ln: 0 }).ln; };
    var eat = function (v) { if (!isOp(v)) throw fail('Expected "' + v + '"' + (T[p] ? ' before "' + T[p].v + '"' : ''), lnOf()); p++; };
    var node = function (o) { o.id = ++nid; o.ln = lnOf(); return o; };
    function expr() { return assign(); }
    function assign() { var a = tern(); if (T[p] && T[p].t === 'op' && ['=', '+=', '-=', '*=', '/='].indexOf(T[p].v) >= 0) { var o = T[p++].v; if (a.k !== 'name' && a.k !== 'idx') throw fail('Cannot assign to this', a.ln); return node({ k: 'asg', o: o, a: a, b: assign() }); } return a; }
    function tern() { var c = or(); if (isOp('?')) { p++; var a = assign(); eat(':'); var b = assign(); return node({ k: 'tern', c: c, a: a, b: b }); } return c; }
    function or() { var a = and(); while (isOp('||')) { p++; a = node({ k: 'or', a: a, b: and() }); } return a; }
    function and() { var a = cmp(); while (isOp('&&')) { p++; a = node({ k: 'and', a: a, b: cmp() }); } return a; }
    function cmp() { var a = add(); while (T[p] && T[p].t === 'op' && ['==', '!=', '<', '>', '<=', '>='].indexOf(T[p].v) >= 0) { var o = T[p++].v; a = node({ k: 'bin', o: o, a: a, b: add() }); } return a; }
    function add() { var a = mul(); while (isOp('+') || isOp('-')) { var o = T[p++].v; a = node({ k: 'bin', o: o, a: a, b: mul() }); } return a; }
    function mul() { var a = un(); while (isOp('*') || isOp('/') || isOp('%')) { var o = T[p++].v; a = node({ k: 'bin', o: o, a: a, b: un() }); } return a; }
    function un() {
      if (isOp('-')) { p++; return node({ k: 'neg', a: un() }); } if (isOp('+')) { p++; return un(); } if (isOp('!')) { p++; return node({ k: 'not', a: un() }); }
      if (isOp('++') || isOp('--')) { var o = T[p++].v, a = un(); return node({ k: 'inc', o: o, a: a, pre: true }); }
      if (isOp('(') && T[p + 1] && T[p + 1].t === 'id' && MQL_TYPES[T[p + 1].v] && T[p + 2] && T[p + 2].v === ')') { var ty = T[p + 1].v; p += 3; return node({ k: 'cast', ty: ty, a: un() }); }
      return post();
    }
    function post() {
      var a = prim();
      for (;;) {
        if (isOp('.') && a.k === 'name') { p++; var mm = T[p]; if (!mm || mm.t !== 'id') throw fail('Expected a name after "."', lnOf()); p++; a = node({ k: 'name', v: a.v + '.' + mm.v }); continue; }   // trade.Buy(…): an object's method (CTrade)
        if (isOp('(')) { p++; var args = []; while (!isOp(')')) { args.push(assign()); if (isOp(',')) p++; else if (!isOp(')')) throw fail('Expected "," or ")"', lnOf()); } p++; a = node({ k: 'call', f: a.v, args: args }); continue; }
        if (isOp('[')) { p++; var ix = expr(); eat(']'); a = node({ k: 'idx', a: a, i: ix }); continue; }
        if (isOp('++') || isOp('--')) { var o = T[p++].v; a = node({ k: 'inc', o: o, a: a, pre: false }); continue; }
        return a;
      }
    }
    function prim() {
      var t = T[p]; if (!t) throw fail('Unexpected end of the code', lnOf());
      if (t.t === 'num' || t.t === 'str') { p++; return node({ k: 'lit', v: t.v }); }
      if (t.t === 'id') { p++; return node({ k: 'name', v: t.v }); }
      if (isOp('(')) { p++; var e = expr(); eat(')'); return e; }
      throw fail('Unexpected "' + t.v + '"', t.ln);
    }
    var skipMods = function () { while (isId() && ['const', 'static', 'input', 'extern', 'sinput', 'unsigned'].indexOf(T[p].v) >= 0) p++; };
    function declRest(first) { // after a type: name [= e] | name[] | name[n], ...
      var out = [];
      for (;;) { if (isOp('&')) p++; var nm = T[p]; if (!nm || nm.t !== 'id') throw fail('Expected a name', lnOf()); p++; var arr = false, size = null, init = null;
        while (isOp('[')) { p++; arr = true; if (!isOp(']')) size = expr(); eat(']'); }
        if (isOp('=')) { p++; if (isOp('{')) { p++; var items = []; while (!isOp('}')) { items.push(assign()); if (isOp(',')) p++; } p++; init = node({ k: 'list', items: items }); } else init = assign(); }
        out.push({ name: nm.v, arr: arr, size: size, init: init, ln: nm.ln }); if (isOp(',')) { p++; continue; } break; }
      eat(';'); return { k: 'decl', vars: out, ln: first };
    }
    function statement() {
      var ln = lnOf();
      if (isOp('{')) { p++; var b = []; while (!isOp('}')) { if (p >= T.length) throw fail('A "{" is not closed', ln); b.push(statement()); } p++; return { k: 'block', body: b, ln: ln }; }
      if (isOp(';')) { p++; return { k: 'block', body: [], ln: ln }; }
      if (isId('if')) { p++; eat('('); var c = expr(); eat(')'); var a = statement(), e = null; if (isId('else')) { p++; e = statement(); } return { k: 'if', c: c, a: a, b: e, ln: ln }; }
      if (isId('for')) { p++; eat('('); var init = null; if (!isOp(';')) { skipMods(); if (isId() && MQL_TYPES[T[p].v] && T[p + 1] && T[p + 1].t === 'id') { p++; init = declRest(ln); } else { init = { k: 'expr', e: exprList(), ln: ln }; eat(';'); } } else p++; var cond = isOp(';') ? null : expr(); eat(';'); var step = isOp(')') ? null : exprList(); eat(')'); return { k: 'for', init: init, c: cond, step: step, body: statement(), ln: ln }; }
      if (isId('while')) { p++; eat('('); var wc = expr(); eat(')'); return { k: 'while', c: wc, body: statement(), ln: ln }; }
      if (isId('return')) { p++; var r = null; if (!isOp(';')) r = expr(); eat(';'); return { k: 'ret', e: r, ln: ln }; }
      if (isId('break')) { p++; eat(';'); return { k: 'brk', ln: ln }; } if (isId('continue')) { p++; eat(';'); return { k: 'cont', ln: ln }; }
      if (isId('switch') || isId('do') || isId('class') || isId('struct') || isId('enum')) throw fail('"' + T[p].v + '" is not supported here', ln);
      var save = p; skipMods();
      if (isId() && MQL_TYPES[T[p].v] && T[p + 1] && (T[p + 1].t === 'id' || T[p + 1].v === '&')) { p++; return declRest(ln); }
      p = save; var ex = { k: 'expr', e: exprList(), ln: ln }; eat(';'); return ex;
    }
    function exprList() { var e = expr(); while (isOp(',')) { p++; e = node({ k: 'seq', a: e, b: expr() }); } return e; }
    var prog = { props: props, globals: [], fns: {}, inputs: [] }, group = '';
    while (p < T.length) {
      var ln = lnOf(), isInput = isId('input') || isId('extern') || isId('sinput'); skipMods();
      if (isInput && isId('group') && T[p + 1] && T[p + 1].t === 'str') { group = String(T[p + 1].v).trim().slice(0, 60); p += 2; if (isOp(';')) p++; continue; }   // MetaTrader 5: a heading over the inputs that follow
      var type = T[p] && T[p].v;
      if (!isId() || !(MQL_TYPES[T[p].v])) throw fail('Expected a declaration' + (T[p] ? ', found "' + T[p].v + '"' : ''), ln);
      p++;
      if (T[p] && T[p].t === 'id' && T[p + 1] && T[p + 1].v === '(') { var name = T[p].v; p += 2; var params = []; while (!isOp(')')) { skipMods(); if (isId() && MQL_TYPES[T[p].v]) p++; if (isOp('&')) p++; if (isId()) { params.push(T[p].v); p++; } while (isOp('[')) { p++; if (!isOp(']')) expr(); eat(']'); } if (isOp('=')) { p++; assign(); } if (isOp(',')) p++; else if (!isOp(')')) throw fail('Bad parameter list', lnOf()); } p++; if (isOp(';')) { p++; continue; } var bd = statement(); prog.fns[name] = { params: params, body: bd, ln: ln }; continue; }
      var d = declRest(ln); d.input = isInput; d.type = type; d.group = group; prog.globals.push(d);
    }
    return prog;
  }

  function mqlRun(code, B, opts) {
    var prog = mqlParse(code), lines = String(code).split('\n'), n = B.length, steps = 0, P = prog.props; opts = opts || {};
    // an expert advisor (15 Dec 2026): OnTick / start is run once per candle, at its open, by the shared broker. `cur` is the candle it is run on (the last one for an indicator).
    var EA = !!opts.strategy, BR = EA ? makeBroker(B, opts) : null, cur = n - 1;
    var LOOK = 'The tester runs your expert advisor once per candle, at its open: read prices and indicators from shift 1 (the last finished candle) on. Shift 0, the candle forming, is not known yet.';
    var mql4 = !/\bCopyBuffer\s*\(|indicator_plots|\bPlotIndexSet|\bArraySetAsSeries\s*\(/.test(code);   // MetaTrader 4 conventions (arrays newest first) unless the code is plainly MetaTrader 5
    var out = { name: (P.indicator_shortname || 'MQL indicator'), overlay: 'indicator_chart_window' in P || !('indicator_separate_window' in P), plots: [], hlines: [], notes: [], inputs: [] };
    // an array is always stored oldest first; `series` only turns the index round (0 = the newest), as ArraySetAsSeries does
    var ARR = function (a, series) { return { arr: true, a: a, series: series }; };
    var price = function (f) { return B.map(function (b) { return f(b); }); };
    var SER = { Open: price(function (b) { return b.open; }), High: price(function (b) { return b.high; }), Low: price(function (b) { return b.low; }), Close: price(function (b) { return b.close; }), Volume: price(function (b) { return b.volume || 0; }), Time: price(function (b) { return b.time; }) };
    var G = {}, bufs = [], style = {}, handles = [], memo = {};
    for (var s in SER) { G[s] = ARR(SER[s], true); G[s].live = true; G[s].lk = s !== 'Open' && s !== 'Time'; }
    var digits = (function () { var c = B.length ? B[B.length - 1].close : 1; return c > 500 ? 2 : c > 20 ? 3 : 5; })();
    G.Bars = n; G.Point = Math.pow(10, -digits); G._Point = G.Point; G.Digits = digits; G._Digits = digits; G._Symbol = ''; G._Period = 0;
    var RET = { ret: true, v: null }, BRK = { brk: true }, CONT = { cont: true };
    var idxOf = function (A, i, ln) { i = Math.round(i); if (EA && A.lk && i < 1) throw fail(LOOK, ln); var k = A.series ? (EA && A.live ? cur - i : A.a.length - 1 - i) : i; if (!(k >= 0 && k < A.a.length)) throw fail('Array index ' + i + ' is out of range (the array has ' + A.a.length + ' values)', ln); return k; };
    var memoArr = function (key, f) { return memo[key] || (memo[key] = f()); };
    var at = function (a, shift, ok0) { var sh = Math.round(shift); if (EA && sh < 1 && !ok0) throw fail(LOOK); var k = cur - sh; return k >= 0 && k < n && a[k] != null ? a[k] : 0; };
    var study = function (name, args) { // -> [arrays oldest first], one per line
      var key = name + ':' + args.join(',');
      return memoArr(key, function () {
        switch (name) {
          case 'iMA': return [M.ma(M.price(B, args[2] || 0), args[0], args[1] || 0)];
          case 'iRSI': return [M.rsi(M.price(B, args[1] || 0), args[0])];
          case 'iATR': return [M.rma(M.tr(B), args[0])];
          case 'iCCI': return [M.cci(M.price(B, args[1] == null ? 5 : args[1]), args[0])];
          case 'iMomentum': { var a = M.price(B, args[1] || 0); return [a.map(function (v, i) { return i >= args[0] && a[i - args[0]] ? 100 * v / a[i - args[0]] : null; })]; }
          case 'iStdDev': return [M.std(M.price(B, args[2] || 0), args[0])];
          case 'iBands': { var c = M.price(B, args[2] || 0), m = M.sma(c, args[0]), sd = M.std(c, args[0]); return [m, m.map(function (v, i) { return v == null ? null : v + args[1] * sd[i]; }), m.map(function (v, i) { return v == null ? null : v - args[1] * sd[i]; })]; }
          case 'iMACD': { var cc = M.price(B, args[3] || 0), f = M.ema(cc, args[0]), sl = M.ema(cc, args[1]), mc = cc.map(function (_, i) { return f[i] == null || sl[i] == null ? null : f[i] - sl[i]; }); return [mc, M.sma(mc, args[2])]; }
          case 'iStochastic': { var hh = M.hh(SER.High, args[0]), ll = M.ll(SER.Low, args[0]), k = SER.Close.map(function (v, i) { return hh[i] == null ? null : hh[i] > ll[i] ? 100 * (v - ll[i]) / (hh[i] - ll[i]) : 0; }); k = M.sma(k, args[2] || 1); return [k, M.sma(k, args[1] || 1)]; }
        }
        throw fail(name + ' is not supported');
      });
    };
    var F = {
      SetIndexBuffer: function (a) { if (!a[1] || !a[1].arr) throw fail('SetIndexBuffer needs an array'); var i = Math.round(a[0]); a[1].a = new Array(n).fill(mql4 ? EMPTY : 0); if (mql4) a[1].series = true; bufs[i] = { A: a[1], kind: a[2] || 0 }; return true; },
      SetIndexStyle: function (a) { var st = style[a[0]] || (style[a[0]] = {}); st.type = a[1]; if (a[3] != null && a[3] > 0) st.w = a[3]; if (okCol(a[4])) st.color = a[4]; return null; },
      SetIndexLabel: function (a) { (style[a[0]] || (style[a[0]] = {})).label = a[1]; return null; },
      PlotIndexSetInteger: function (a) { var st = style[a[0]] || (style[a[0]] = {}); if (a[1] === 100) st.type = a[2]; else if (a[1] === 102) st.w = a[2]; else if (a[1] === 101) st.color = a.length > 3 ? a[3] : a[2]; return true; },
      PlotIndexSetString: function (a) { if (a[1] === 103) (style[a[0]] || (style[a[0]] = {})).label = a[2]; return true; },
      PlotIndexSetDouble: function () { return true; }, IndicatorSetInteger: function () { return true; }, IndicatorSetDouble: function () { return true; },
      IndicatorSetString: function (a) { if (a[0] === 200 && typeof a[1] === 'string') out.name = a[1].slice(0, 60); return true; },
      IndicatorShortName: function (a) { if (typeof a[0] === 'string') out.name = a[0].slice(0, 60); return null; },
      IndicatorBuffers: function () { return null; }, IndicatorDigits: function () { return null; }, SetIndexDrawBegin: function () { return null; }, SetIndexEmptyValue: function () { return null; }, SetIndexArrow: function () { return null; }, SetIndexShift: function () { return null; }, SetLevelValue: function (a) { if (isNum(a[1])) out.hlines.push({ price: a[1], title: '', color: null }); return null; }, SetLevelStyle: function () { return null; },
      IndicatorCounted: function () { return 0; }, Period: function () { return 0; }, Symbol: function () { return ''; }, Print: function () { return null; }, Comment: function () { return null; }, Alert: function () { return null; }, PlaySound: function () { return null; }, GetLastError: function () { return 0; }, ResetLastError: function () { return null; }, IsStopped: function () { return false; }, RefreshRates: function () { return true; }, TimeCurrent: function () { return n ? B[cur].time : 0; }, iBars: function () { return cur + 1; }, BarsCalculated: function () { return cur + 1; }, IndicatorRelease: function () { return true; },
      ArraySetAsSeries: function (a) { if (a[0] && a[0].arr) a[0].series = !!a[1]; return true; }, ArrayGetAsSeries: function (a) { return !!(a[0] && a[0].series); },
      ArrayInitialize: function (a) { if (a[0] && a[0].arr) a[0].a.fill(a[1]); return null; }, ArrayResize: function (a) { if (a[0] && a[0].arr) { var k = Math.max(0, Math.min(200000, Math.round(a[1]))); while (a[0].a.length < k) a[0].a.push(0); a[0].a.length = k; } return a[1]; },
      ArraySize: function (a) { return a[0] && a[0].arr ? a[0].a.length : 0; }, ArrayRange: function (a) { return a[0] && a[0].arr ? a[0].a.length : 0; }, ArrayFree: function () { return null; },
      ArrayMaximum: function (a) { return mqlExt(a, 1); }, ArrayMinimum: function (a) { return mqlExt(a, -1); },
      MathAbs: function (a) { return Math.abs(a[0]); }, MathMax: function (a) { return Math.max(a[0], a[1]); }, MathMin: function (a) { return Math.min(a[0], a[1]); }, MathSqrt: function (a) { return Math.sqrt(a[0]); }, MathPow: function (a) { return Math.pow(a[0], a[1]); }, MathLog: function (a) { return Math.log(a[0]); }, MathLog10: function (a) { return Math.log10(a[0]); }, MathExp: function (a) { return Math.exp(a[0]); }, MathRound: function (a) { return Math.round(a[0]); }, MathFloor: function (a) { return Math.floor(a[0]); }, MathCeil: function (a) { return Math.ceil(a[0]); }, MathMod: function (a) { return a[0] % a[1]; }, MathSin: function (a) { return Math.sin(a[0]); }, MathCos: function (a) { return Math.cos(a[0]); },
      fabs: function (a) { return Math.abs(a[0]); }, fmax: function (a) { return Math.max(a[0], a[1]); }, fmin: function (a) { return Math.min(a[0], a[1]); }, sqrt: function (a) { return Math.sqrt(a[0]); }, pow: function (a) { return Math.pow(a[0], a[1]); }, log: function (a) { return Math.log(a[0]); }, exp: function (a) { return Math.exp(a[0]); }, round: function (a) { return Math.round(a[0]); }, floor: function (a) { return Math.floor(a[0]); }, ceil: function (a) { return Math.ceil(a[0]); }, fmod: function (a) { return a[0] % a[1]; },
      NormalizeDouble: function (a) { var k = Math.pow(10, a[1]); return Math.round(a[0] * k) / k; }, DoubleToString: function (a) { return Number(a[0]).toFixed(a[1] == null ? 8 : a[1]); }, DoubleToStr: function (a) { return Number(a[0]).toFixed(a[1] == null ? 4 : a[1]); }, IntegerToString: function (a) { return String(Math.round(a[0])); }, StringConcatenate: function (a) { return a.join(''); }, StringFormat: function (a) { return String(a[0]); },
      iClose: function (a) { return at(SER.Close, a[2]); }, iOpen: function (a) { return at(SER.Open, a[2], true); }, iHigh: function (a) { return at(SER.High, a[2]); }, iLow: function (a) { return at(SER.Low, a[2]); }, iVolume: function (a) { return at(SER.Volume, a[2]); }, iTime: function (a) { return at(SER.Time, a[2], true); },
      iHighest: function (a) { return hiLo(a, 1); }, iLowest: function (a) { return hiLo(a, -1); },
      iMAOnArray: function (a) { var A = a[0]; if (!A || !A.arr) throw fail('iMAOnArray needs an array'); var chron = A.a.slice(), clean = chron.map(function (v) { return v === EMPTY ? null : v; }), m = M.ma(clean, a[2], a[4] || 0), k = chron.length - 1 - Math.round(a[5]); return k >= 0 && m[k] != null ? m[k] : 0; },
      CopyBuffer: function (a) { var h = handles[a[0]]; if (!h) throw fail('CopyBuffer: unknown handle'); var src = h[Math.round(a[1])] || h[0], A = a[4]; if (!A || !A.arr) throw fail('CopyBuffer needs an array'); var start = Math.round(a[2]), m = cur + 1; if (EA && start < 1) throw fail(LOOK); var cnt = Math.min(m - start, Math.round(a[3])); if (cnt <= 0) return 0; var chunk = src.slice(m - start - cnt, m - start).map(function (v) { return v == null ? 0 : v; }); if (bufs.some(function (b) { return b && b.A === A; }) && A.a.length === n) { for (var i = 0; i < cnt; i++) A.a[m - start - cnt + i] = chunk[i]; } else A.a = chunk; return cnt; },
      CopyClose: function (a) { return copySer(a, SER.Close); }, CopyOpen: function (a) { return copySer(a, SER.Open, true); }, CopyHigh: function (a) { return copySer(a, SER.High); }, CopyLow: function (a) { return copySer(a, SER.Low); }, CopyTime: function (a) { return copySer(a, SER.Time, true); }
    };
    if (EA) tradeFns();
    // the trading calls of an expert advisor, MetaTrader 4 (OrderSend …) and 5 (CTrade, Position…), on the shared broker (makeBroker)
    function tradeFns() {
      var sel = null, tk = 0, px = function () { return B[cur].open; }, lvl = function (v) { return isNum(v) && v > 0 ? v : null; };
      var net = function () { var q = 0; BR.trades.forEach(function (t) { q += t.dir * (t.exit - t.entry) * t.qty; }); return q; };
      var open = function (dir, lots, sl, tp) { return BR.openAt({ id: 'T' + (++tk), dir: dir, qty: isNum(lots) && lots > 0 ? lots : 1, sl: lvl(sl), tp: lvl(tp) }, px()); };
      var later = function (dir, kind, lots, price, sl, tp) { if (!lvl(price)) return 0; var o = { t: 'entry', id: 'P' + (++tk), tk: tk, dir: dir, qty: isNum(lots) && lots > 0 ? lots : 1, sl: lvl(sl), tp: lvl(tp) }; if (kind === 'limit') o.limit = price; else o.stop = price; BR.pend.push(o); return tk; };
      var orders = function () { return (BR.cur ? [BR.cur] : []).concat(BR.pend.filter(function (o) { return o.t === 'entry'; })); };
      var unreal = function () { return BR.cur ? BR.cur.dir * (px() - BR.cur.entry) * BR.cur.qty : 0; };
      var T = {
        // MetaTrader 4
        OrderSend: function (a) { var ty = Math.round(a[1]); if (ty === 0 || ty === 1) return open(ty === 0 ? 1 : -1, a[2], a[5], a[6]) || -1; if (ty >= 2 && ty <= 5) return later(ty === 2 || ty === 4 ? 1 : -1, ty <= 3 ? 'limit' : 'stop', a[2], a[3], a[5], a[6]) || -1; return -1; },
        OrdersTotal: function () { return orders().length; },
        OrderSelect: function (a) { var L = orders(); sel = Math.round(a[1]) === 1 ? (L.filter(function (o) { return (o.ticket || o.tk) === Math.round(a[0]); })[0] || null) : (L[Math.round(a[0])] || null); return !!sel; },
        OrderType: function () { if (!sel) return -1; return sel.t === 'entry' ? (sel.dir > 0 ? (sel.limit != null ? 2 : 4) : (sel.limit != null ? 3 : 5)) : (sel.dir > 0 ? 0 : 1); },
        OrderLots: function () { return sel ? sel.qty : 0; }, OrderTicket: function () { return sel ? (sel.ticket || sel.tk || 0) : 0; },
        OrderOpenPrice: function () { return sel ? (sel.t === 'entry' ? (sel.limit != null ? sel.limit : sel.stop) : sel.entry) : 0; },
        OrderStopLoss: function () { return sel && sel.sl != null ? sel.sl : 0; }, OrderTakeProfit: function () { return sel && sel.tp != null ? sel.tp : 0; },
        OrderProfit: function () { return sel && sel === BR.cur ? unreal() : 0; }, OrderSymbol: function () { return ''; }, OrderMagicNumber: function () { return 0; }, OrderComment: function () { return ''; },
        OrderClose: function (a) { if (BR.cur && BR.cur.ticket === Math.round(a[0])) { BR.closeAt(px(), 'script'); return true; } return false; },
        OrderModify: function (a) { var t = Math.round(a[0]); if (BR.cur && BR.cur.ticket === t) { BR.cur.sl = lvl(a[2]); BR.cur.tp = lvl(a[3]); return true; } var o = BR.pend.filter(function (q) { return q.tk === t; })[0]; if (o) { if (lvl(a[1])) { if (o.limit != null) o.limit = a[1]; else o.stop = a[1]; } o.sl = lvl(a[2]); o.tp = lvl(a[3]); return true; } return false; },
        OrderDelete: function (a) { var t = Math.round(a[0]), k0 = BR.pend.length; BR.pend = BR.pend.filter(function (q) { return q.tk !== t; }); return BR.pend.length < k0; },
        OrdersHistoryTotal: function () { return BR.trades.length; },
        MarketInfo: function (a) { var m = Math.round(a[1]); return m === 11 ? G.Point : m === 12 ? G.Digits : 0; },
        AccountBalance: function () { return BR.cap + net(); }, AccountEquity: function () { return BR.cap + net() + unreal(); }, AccountFreeMargin: function () { return BR.cap + net() + unreal(); },
        // MetaTrader 5
        PositionsTotal: function () { return BR.cur ? 1 : 0; }, PositionSelect: function () { return !!BR.cur; }, PositionGetTicket: function (a) { return BR.cur && Math.round(a[0]) === 0 ? BR.cur.ticket : 0; },
        PositionGetDouble: function (a) { var c = BR.cur; if (!c) return 0; switch (Math.round(a[0])) { case 2: return c.entry; case 3: return c.sl != null ? c.sl : 0; case 4: return c.tp != null ? c.tp : 0; case 5: return c.qty; case 6: return unreal(); } return 0; },
        PositionGetInteger: function (a) { var c = BR.cur; if (!c) return 0; return Math.round(a[0]) === 1 ? (c.dir > 0 ? 0 : 1) : 0; }, PositionGetString: function () { return ''; }, PositionGetSymbol: function () { return ''; },
        SymbolInfoDouble: function (a) { var m = Math.round(a[1]); return m === 1 || m === 2 ? px() : m === 3 ? G.Point : 0; }, SymbolInfoInteger: function (a) { return Math.round(a[1]) === 4 ? G.Digits : 0; },
        AccountInfoDouble: function (a) { var m = Math.round(a[0]); return m === 1 ? BR.cap + net() : m === 2 ? BR.cap + net() + unreal() : 0; },
        HistorySelect: function () { return false; },
        'CTrade.Buy': function (a) { return open(1, a[0], a[3], a[4]) > 0; }, 'CTrade.Sell': function (a) { return open(-1, a[0], a[3], a[4]) > 0; },
        'CTrade.BuyLimit': function (a) { return later(1, 'limit', a[0], a[1], a[3], a[4]) > 0; }, 'CTrade.SellLimit': function (a) { return later(-1, 'limit', a[0], a[1], a[3], a[4]) > 0; },
        'CTrade.BuyStop': function (a) { return later(1, 'stop', a[0], a[1], a[3], a[4]) > 0; }, 'CTrade.SellStop': function (a) { return later(-1, 'stop', a[0], a[1], a[3], a[4]) > 0; },
        'CTrade.PositionClose': function () { if (!BR.cur) return false; BR.closeAt(px(), 'script'); return true; },
        'CTrade.PositionModify': function (a) { if (!BR.cur) return false; BR.cur.sl = lvl(a[1]); BR.cur.tp = lvl(a[2]); return true; },
        'CTrade.ResultRetcode': function () { return 10009; }, 'CTrade.ResultOrder': function () { return BR.cur ? BR.cur.ticket : 0; }, 'CTrade.ResultPrice': function () { return px(); }
      };
      ['SetExpertMagicNumber', 'SetDeviationInPoints', 'SetTypeFilling', 'SetAsyncMode', 'SetMarginMode', 'LogLevel'].forEach(function (k) { T['CTrade.' + k] = function () { return null; }; });
      Object.keys(T).forEach(function (k) { F[k] = T[k]; }); }
    function copySer(a, src, ok0) { var A = a[4]; if (!A || !A.arr) throw fail('The copy needs an array'); var start = Math.round(a[2]), m = cur + 1; if (EA && start < 1 && !ok0) throw fail(LOOK); var cnt = Math.min(m - start, Math.round(a[3])); if (cnt <= 0) return 0; A.a = src.slice(m - start - cnt, m - start); return cnt; }
    function mqlExt(a, sign) { var A = a[0]; if (!A || !A.arr) return -1; var cnt, start; if (mql4) { cnt = a[1]; start = a[2]; } else { start = a[1]; cnt = a[2]; } start = Math.round(start || 0); cnt = !cnt || cnt < 0 ? A.a.length - start : Math.round(cnt); var best = -1, bv = sign > 0 ? -Infinity : Infinity; for (var i = start; i < start + cnt && i < A.a.length; i++) { var v = A.a[idxOf(A, i)]; if (sign > 0 ? v > bv : v < bv) { bv = v; best = i; } } return best; }
    function hiLo(a, sign) { var src = [SER.Open, SER.Low, SER.High, SER.Close, SER.Volume][Math.round(a[2])] || (sign > 0 ? SER.High : SER.Low), cnt = Math.round(a[3]), start = Math.round(a[4] || 0), best = -1, bv = sign > 0 ? -Infinity : Infinity; if (EA && start < 1 && src !== SER.Open) throw fail(LOOK); for (var i = start; i < start + cnt; i++) { var k = cur - i; if (k < 0) break; if (sign > 0 ? src[k] > bv : src[k] < bv) { bv = src[k]; best = i; } } return best; }
    var STUDY_ARGS = { iMA: { m4: 7, pick: function (a) { return [a[2], a[4], a[5]]; }, shift: function (a) { return a[6]; }, m5: function (a) { return [a[2], a[4], a[5]]; } }, iRSI: { m4: 5, pick: function (a) { return [a[2], a[3]]; }, shift: function (a) { return a[4]; }, m5: function (a) { return [a[2], a[3]]; } }, iATR: { m4: 4, pick: function (a) { return [a[2]]; }, shift: function (a) { return a[3]; }, m5: function (a) { return [a[2]]; } }, iCCI: { m4: 5, pick: function (a) { return [a[2], a[3]]; }, shift: function (a) { return a[4]; }, m5: function (a) { return [a[2], a[3]]; } }, iMomentum: { m4: 5, pick: function (a) { return [a[2], a[3]]; }, shift: function (a) { return a[4]; }, m5: function (a) { return [a[2], a[3]]; } }, iStdDev: { m4: 7, pick: function (a) { return [a[2], a[4], a[5]]; }, shift: function (a) { return a[6]; }, m5: function (a) { return [a[2], a[4], a[5]]; } }, iBands: { m4: 8, pick: function (a) { return [a[2], a[3], a[5]]; }, shift: function (a) { return a[7]; }, line: function (a) { return a[6]; }, m5: function (a) { return [a[2], a[4], a[5]]; } }, iMACD: { m4: 8, pick: function (a) { return [a[2], a[3], a[4], a[5]]; }, shift: function (a) { return a[7]; }, line: function (a) { return a[6]; }, m5: function (a) { return [a[2], a[3], a[4], a[5]]; } }, iStochastic: { m4: 10, pick: function (a) { return [a[2], a[3], a[4]]; }, shift: function (a) { return a[9]; }, line: function (a) { return a[8]; }, m5: function (a) { return [a[2], a[3], a[4]]; } } };
    function callFn(name, args, ln) {
      if (prog.fns[name]) { var fn = prog.fns[name], env = { v: {}, up: null }; fn.params.forEach(function (pn, i) { env.v[pn] = args[i] === undefined ? 0 : args[i]; }); var r = exec(fn.body, env); return r && r.ret ? r.v : null; }
      if (name.indexOf('.') > 0) name = 'CTrade.' + name.split('.')[1];
      var sa = STUDY_ARGS[name];
      if (sa) { if (args.length >= sa.m4) { var L = study(name, sa.pick(args)), line = sa.line ? Math.round(sa.line(args)) : 0; return at(L[line] || L[0], sa.shift(args)); } handles.push(study(name, sa.m5(args))); return handles.length - 1; }
      if (F[name]) return F[name](args);
      throw fail('Unknown function "' + name + '"', ln);
    }
    function lookup(name, env, ln) {
      for (var e = env; e; e = e.up) if (Object.prototype.hasOwnProperty.call(e.v, name)) return e.v[name];
      if (Object.prototype.hasOwnProperty.call(G, name)) return G[name];
      if (Object.prototype.hasOwnProperty.call(MQL_CONST, name)) return MQL_CONST[name];
      var c = /^clr/i.test(name) ? mqlColor(name) : (COLORS[name.toLowerCase()] && /^[A-Z]/.test(name) ? COLORS[name.toLowerCase()] : undefined); if (c !== undefined) return c;
      if (/^(PERIOD|TIME|SYMBOL|ACCOUNT|TERMINAL|MQL|CHART|OBJ|OBJPROP|ANCHOR|ALIGN|TRADE|ORDER|POSITION|DEAL|SERIES|VOLUME|ERR)_/.test(name)) return 0;
      throw fail('Unknown name "' + name + '"', ln);
    }
    function store(x, v, env) {
      if (x.k === 'name') { for (var e = env; e; e = e.up) if (Object.prototype.hasOwnProperty.call(e.v, x.v)) { e.v[x.v] = v; return; } if (Object.prototype.hasOwnProperty.call(G, x.v)) { G[x.v] = v; return; } throw fail('"' + x.v + '" is not declared', x.ln); }
      var A = ev(x.a, env); if (!A || !A.arr) throw fail('This is not an array', x.ln); A.a[idxOf(A, ev(x.i, env), x.ln)] = v;
    }
    function ev(x, env) {
      if (++steps > BUDGET) throw fail('The indicator takes too long to run');
      switch (x.k) {
        case 'lit': return x.v;
        case 'name': return lookup(x.v, env, x.ln);
        case 'neg': return -ev(x.a, env);
        case 'not': return !ev(x.a, env);
        case 'cast': { var cv = ev(x.a, env); return /int|long|short|char/.test(x.ty) ? Math.trunc(cv) : x.ty === 'bool' ? !!cv : cv; }
        case 'and': return !!ev(x.a, env) && !!ev(x.b, env);
        case 'or': return !!ev(x.a, env) || !!ev(x.b, env);
        case 'tern': return ev(x.c, env) ? ev(x.a, env) : ev(x.b, env);
        case 'seq': ev(x.a, env); return ev(x.b, env);
        case 'list': return x.items.map(function (q) { return ev(q, env); });
        case 'bin': { var l = ev(x.a, env), r = ev(x.b, env); if (typeof l === 'boolean') l = l ? 1 : 0; if (typeof r === 'boolean') r = r ? 1 : 0;
          switch (x.o) { case '+': return l + r; case '-': return l - r; case '*': return l * r; case '/': return r === 0 ? 0 : l / r; case '%': return r === 0 ? 0 : l % r; case '<': return l < r; case '>': return l > r; case '<=': return l <= r; case '>=': return l >= r; case '==': return l === r; case '!=': return l !== r; } return 0; }
        case 'idx': { var A = ev(x.a, env); if (!A || !A.arr) throw fail('This is not an array', x.ln); var v = A.a[idxOf(A, ev(x.i, env), x.ln)]; return v === undefined ? 0 : v; }
        case 'asg': { var nv = ev(x.b, env); if (x.o !== '=') { var cur = ev(x.a, env); nv = x.o === '+=' ? cur + nv : x.o === '-=' ? cur - nv : x.o === '*=' ? cur * nv : nv === 0 ? 0 : cur / nv; } store(x.a, nv, env); return nv; }
        case 'inc': { var c0 = ev(x.a, env), c1 = c0 + (x.o === '++' ? 1 : -1); store(x.a, c1, env); return x.pre ? c1 : c0; }
        case 'call': return callFn(x.f, x.args.map(function (q) { return ev(q, env); }), x.ln);
      }
      throw fail('Cannot evaluate this', x.ln);
    }
    function declare(d, env) {
      d.vars.forEach(function (v) {
        var val;
        if (v.arr) { var size = v.size ? Math.max(0, Math.min(200000, Math.round(ev(v.size, env)))) : 0, init = v.init ? ev(v.init, env) : null; val = ARR(Array.isArray(init) ? init.slice() : new Array(size).fill(0), false); }
        else val = v.init ? ev(v.init, env) : 0;
        if (d.input && !env && !v.arr && (typeof val === 'boolean' || typeof val === 'string' || isNum(val)) && out.inputs.length < 200) {
          var kind = typeof val === 'boolean' || d.type === 'bool' ? 'bool' : d.type === 'color' && okCol(val) ? 'color' : typeof val === 'string' ? 'string' : d.type === 'double' || d.type === 'float' ? 'float' : 'int', ov = opts.inputs && opts.inputs[v.name];
          var said = /;\s*\/\/+\s*(.+)$/.exec(lines[v.ln - 1] || ''), pick = MQL_PICK[d.type];   // MetaTrader shows the comment behind an input as its name
          if (kind === 'bool') val = !!val;
          out.inputs.push({ k: v.name, kind: kind, def: val, min: null, max: null, step: null, ...(d.group ? { group: d.group } : {}), ...(said && d.vars.length === 1 ? { label: said[1].trim().slice(0, 60) } : {}), ...(pick && pick[val] ? { options: pick.map(function (_, i) { return i; }), names: pick } : {}) });
          if (kind === 'int' || kind === 'float') { if (typeof ov === 'string' && ov.trim() && isNum(+ov)) ov = +ov; if (isNum(ov) && !(pick && pick[val] && !pick[ov])) val = kind === 'int' ? Math.round(ov) : ov; }   // numbers were kept as text until 24 Dec 2026
          else if (kind === 'bool' ? typeof ov === 'boolean' : typeof ov === 'string' && ov.length <= 256 && (kind !== 'color' || okCol(ov))) val = ov;
        }
        if (env) env.v[v.name] = val; else G[v.name] = val;
      });
    }
    function exec(s, env) {
      if (++steps > BUDGET) throw fail('The indicator takes too long to run');
      switch (s.k) {
        case 'block': { var loc = { v: {}, up: env }; for (var i = 0; i < s.body.length; i++) { var r = exec(s.body[i], loc); if (r) return r; } return null; }
        case 'decl': declare(s, env); return null;
        case 'expr': ev(s.e, env); return null;
        case 'if': return ev(s.c, env) ? exec(s.a, env) : s.b ? exec(s.b, env) : null;
        case 'for': { var lf = { v: {}, up: env }; if (s.init) exec(s.init, lf); while (!s.c || ev(s.c, lf)) { var r2 = exec(s.body, lf); if (r2 && r2.brk) break; if (r2 && r2.ret) return r2; if (s.step) ev(s.step, lf); } return null; }
        case 'while': { while (ev(s.c, env)) { var r3 = exec(s.body, env); if (r3 && r3.brk) break; if (r3 && r3.ret) return r3; } return null; }
        case 'ret': return { ret: true, v: s.e ? ev(s.e, env) : null };
        case 'brk': return BRK; case 'cont': return CONT;
      }
      return null;
    }
    void RET;
    prog.globals.forEach(function (d) { declare(d, null); });
    if (EA) {
      var evn = prog.fns.OnTick ? 'OnTick' : prog.fns.start ? 'start' : null; if (!evn) throw fail('An expert advisor needs an OnTick (or start) function');
      if (prog.fns.OnInit) callFn('OnInit', []); else if (prog.fns.init) callFn('init', []);
      for (cur = Math.min(60, Math.max(2, n - 2)); cur < n; cur++) { BR.bar = cur; G.Bars = cur + 1; G.Bid = B[cur].open; G.Ask = B[cur].open; BR.pending(); callFn(evn, []); BR.checkExits(B[cur]); }
      BR.bar = n - 1; if (BR.cur) BR.closeAt(B[n - 1].close, 'end'); out.strategy = { trades: BR.trades, skipped: BR.skipped }; out.dialect = mql4 ? 'MQL4' : 'MQL5'; return out;
    }
    var entry = prog.fns.OnCalculate ? 'OnCalculate' : prog.fns.start ? 'start' : null;
    if (!entry) throw fail('The indicator needs an OnCalculate (or start) function');
    if (prog.fns.OnInit) callFn('OnInit', []); else if (prog.fns.init) callFn('init', []);
    if (entry === 'OnCalculate') { var ps = prog.fns.OnCalculate.params, ser = mql4, mk = function (a) { return ARR(a, ser); };
      if (ps.length <= 4) callFn('OnCalculate', [n, 0, 0, mk(SER.Close)]);
      else callFn('OnCalculate', [n, 0, mk(SER.Time), mk(SER.Open), mk(SER.High), mk(SER.Low), mk(SER.Close), mk(SER.Volume), mk(SER.Volume), mk(new Array(n).fill(0))]); }
    else callFn('start', []);
    var PAL = ['#2962ff', '#ff9800', '#9c27b0', '#00bcd4', '#e91e63', '#4caf50', '#795548', '#607d8b'];
    bufs.forEach(function (b, i) {
      if (!b || b.kind === 2 || b.kind === 1) return; var st = style[i] || {}, type = st.type != null ? st.type : (function () { var t = P['indicator_type' + (i + 1)]; return t && MQL_CONST[t] != null ? MQL_CONST[t] : 0; })();
      if (type === 12) return;
      var vals = b.A.a.slice().map(function (v) { return v === EMPTY || !isNum(v) || (v === 0 && out.overlay) ? null : v; });
      while (vals.length < n) vals.unshift(null); if (vals.length > n) vals = vals.slice(vals.length - n);
      var f0 = vals.findIndex(function (v) { return v != null && v !== 0; }); for (var z = 0; z < (f0 < 0 ? vals.length : f0); z++) vals[z] = null;   // the zeros a study gives before it has enough candles are not drawn
      var pc = P['indicator_color' + (i + 1)], col = st.color || (pc ? (mqlColor(pc.split(',')[0].trim()) || null) : null) || PAL[i % PAL.length];
      out.plots.push({ title: (st.label || P['indicator_label' + (i + 1)] || out.name + (bufs.length > 1 ? ' ' + (i + 1) : '')).slice(0, 40), color: col, w: Math.max(1, Math.min(4, +(st.w || P['indicator_width' + (i + 1)] || 1.5))), hist: type === 2, dots: type === 3, v: vals, cols: null });
    });
    for (var q = 1; q <= 8; q++) { var lv = P['indicator_level' + q]; if (lv != null && isFinite(+lv)) out.hlines.push({ price: +lv, title: '', color: null }); }
    if (!out.plots.length) throw fail('The indicator filled no buffer: use SetIndexBuffer and write values into it');
    out.dialect = mql4 ? 'MQL4' : 'MQL5';
    return out;
  }

  var STRATEGY_EXAMPLE = {
    mql: 'extern int Fast = 10;\nextern int Slow = 30;\nextern double Lots = 0.1;\nextern double StopAtr = 1.5;\nextern double TargetAtr = 3.0;\n\n// an expert advisor: run once per candle, at its open. Read the finished candles (shift 1 and older).\nint start() {\n   double f1 = iMA(NULL, 0, Fast, 0, MODE_EMA, PRICE_CLOSE, 1);\n   double s1 = iMA(NULL, 0, Slow, 0, MODE_EMA, PRICE_CLOSE, 1);\n   double f2 = iMA(NULL, 0, Fast, 0, MODE_EMA, PRICE_CLOSE, 2);\n   double s2 = iMA(NULL, 0, Slow, 0, MODE_EMA, PRICE_CLOSE, 2);\n   double atr = iATR(NULL, 0, 14, 1);\n   if (OrdersTotal() == 0) {\n      if (f2 <= s2 && f1 > s1)\n         OrderSend(Symbol(), OP_BUY, Lots, Ask, 3, Ask - StopAtr * atr, Ask + TargetAtr * atr, "ema cross", 1, 0, clrBlue);\n      if (f2 >= s2 && f1 < s1)\n         OrderSend(Symbol(), OP_SELL, Lots, Bid, 3, Bid + StopAtr * atr, Bid - TargetAtr * atr, "ema cross", 1, 0, clrRed);\n   }\n   return(0);\n}\n',
    pine: '//@version=5\nstrategy("EMA cross strategy", overlay=true)\nfast = input.int(9, "Fast")\nslow = input.int(21, "Slow")\nf = ta.ema(close, fast)\ns = ta.ema(close, slow)\natr = ta.atr(14)\n\nvar float lStop = na\nvar float lTgt = na\nvar float sStop = na\nvar float sTgt = na\n\nif ta.crossover(f, s)\n    lStop := close - 1.5 * atr\n    lTgt := close + 3 * atr\n    strategy.entry("Long", strategy.long)\nif ta.crossunder(f, s)\n    sStop := close + 1.5 * atr\n    sTgt := close - 3 * atr\n    strategy.entry("Short", strategy.short)\n\nstrategy.exit("Long exit", "Long", stop = lStop, limit = lTgt)\nstrategy.exit("Short exit", "Short", stop = sStop, limit = sTgt)\n\nplot(f, "Fast", color=color.orange)\nplot(s, "Slow", color=color.blue)\n'
  };
  var EXAMPLES = {
    pine: '//@version=5\nindicator("My EMA cross", overlay=true)\nfast = input.int(9, "Fast")\nslow = input.int(21, "Slow")\na = ta.ema(close, fast)\nb = ta.ema(close, slow)\nplot(a, "Fast EMA", color=color.orange)\nplot(b, "Slow EMA", color=color.blue, linewidth=2)\nplotshape(ta.crossover(a, b), title="Cross up", location=location.belowbar, color=color.green)\nplotshape(ta.crossunder(a, b), title="Cross down", location=location.abovebar, color=color.red)\n',
    mql: '#property indicator_separate_window\n#property indicator_buffers 1\n#property indicator_color1 clrDodgerBlue\n#property indicator_level1 70\n#property indicator_level2 30\n\ninput int RsiPeriod = 14;\ndouble Rsi[];\n\nint OnInit()\n  {\n   SetIndexBuffer(0, Rsi);\n   IndicatorShortName("My RSI");\n   return(INIT_SUCCEEDED);\n  }\n\nint OnCalculate(const int rates_total, const int prev_calculated, const datetime &time[],\n                const double &open[], const double &high[], const double &low[], const double &close[],\n                const long &tick_volume[], const long &volume[], const int &spread[])\n  {\n   for(int i = rates_total - RsiPeriod - 2; i >= 0; i--)\n      Rsi[i] = iRSI(NULL, 0, RsiPeriod, PRICE_CLOSE, i);\n   return(rates_total);\n  }\n'
  };
  // A script that names its own timeframe runs on those candles; its values then show on the chart from the moment each candle closed.
  function framedRun(code, B, opts) {
    try { return pineRun(code, B, opts); }
    catch (e) {
      if (!e || !e.reframe) throw e;
      var rows = e.reframe, N = rows.length, at = -1, map = [], first = [];
      var r = pineRun(code, rows, Object.assign({}, opts, { baseSec: e.sec, framed: true, magnifierBars: undefined })), base = opts.baseSec;
      B.forEach(function (b, j) { var was = at; while (at + 1 < N && rows[at + 1].end <= b.time + base) at++; map[j] = at; first[j] = at !== was; });
      var spread = function (x, once) {
        if (!Array.isArray(x)) { if (x && typeof x === 'object') Object.keys(x).forEach(function (k) { x[k] = spread(x[k], once || x.dots === true); }); return x; }
        if (x.length === N) return map.map(function (i, j) { return i < 0 || once && !first[j] ? null : x[i]; });
        return x.map(function (q) { return spread(q, once); });
      };
      ['plots', 'backgrounds', 'barColors', 'fills', 'candles'].forEach(function (k) { if (r[k]) r[k] = Array.isArray(r[k]) && r[k].some(function (q) { return q && typeof q === 'object'; }) ? r[k].map(function (q) { return spread(q, e.gaps && k !== 'plots'); }) : spread(r[k], e.gaps && k !== 'plots'); }); // as many plots as candles is not a row of candles
      r.historicalAlerts = (r.historicalAlerts || []).map(function (q) { var j = map.findIndex(function (i, k) { return i === q.bar && first[k]; }); return j < 0 ? null : Object.assign({}, q, { bar: j, time: B[j].time * 1000 }); }).filter(Boolean);
      if (r.drawings && r.drawings.length) { r.drawings = []; r.notes.push('Lines, boxes and labels are left out when a script sets its own timeframe, as on TradingView.'); }
      r.linefills = r.polylines = undefined;
      r.notes.push('The script runs on ' + e.name + ' candles, as its indicator() line asks. Each value shows once its candle has closed.');
      return r;
    }
  }
  function run(lang, code, bars, opts) {
    if (typeof code !== 'string' || !code.trim()) throw fail('Write some code first');
    if (code.length > 1000000) throw fail('The script is too long (1,000,000 characters at most)');
    var B = (bars || []).filter(function (b) { return b && isNum(b.open) && isNum(b.high) && isNum(b.low) && isNum(b.close); });
    // A closed lower-feed projection can legitimately evaluate a single
    // observed candle. Keep the normal chart/MQL minimum and never add bars.
    const need=lang==='pine'&&opts?.allowShortProjection===true?1:5;
    if (B.length < need) throw fail('No candles to run on yet');
    if(opts&&(opts.realtimeTicks!==undefined||opts.realtimeBars!==undefined)){
      if(lang==='mql')throw fail('Realtime replay is supported for Pine indicators only');
      if(B.length!==(bars||[]).length)throw fail('Realtime replay cannot drop malformed chart candles');
    }
    var r; if (lang === 'mql' && /\bOnTick\s*\(|\bOrderSend\s*\(|\bCTrade\b/.test(code) && !(opts && opts.strategy)) opts = Object.assign({ atrN: 14, stopK: 1.5, maxBars: 0 }, opts || {}, { strategy: true });
    try { r = lang === 'mql' ? mqlRun(code, B, opts) : framedRun(code, B, opts); }
    catch (e) { if (e && e.script) throw e; throw fail(e instanceof RangeError ? 'The script nests too deeply' : 'The script could not be run: ' + (e && e.message || e)); }
    return cleanOut(r);
  }
  // Security pass (10 Dec 2026): a colour is a script's own string (color="#…", SetIndexStyle(…, "…")) and the pages put it in a
  // style attribute, so a pasted script could close the attribute and add markup. Only a plain colour leaves the interpreter.
  var SAFE_COL = /^(#[0-9a-f]{3,8}|rgba?\(\s*[\d.]+%?\s*,\s*[\d.]+%?\s*,\s*[\d.]+%?\s*(,\s*[\d.]+%?\s*)?\)|[a-z]{3,20})$/i;
  function safeCol(c) { return typeof c === 'string' && SAFE_COL.test(c.trim()) ? c.trim() : null; }
  function cleanOut(r) {
    (r.plots || []).forEach(function (p) { p.color = safeCol(p.color); if (p.cols) p.cols = p.cols.map(function (c) { return c == null ? c : safeCol(c); }); });
    (r.hlines || []).forEach(function (h) { if (h) h.color = safeCol(h.color); });
    if(r.overRows){r.backgroundsOver=Object.keys(r.backgrounds||{}).map(id=>r.overRows[id]===true);delete r.overRows;}
    ['backgrounds','barColors'].forEach(k=>{if(r[k])r[k]=Object.values(r[k]).map(row=>row.map(c=>c==null?null:safeCol(c)));});
    (r.fills||[]).forEach(f=>{f.color=safeCol(f.color);if(f.grad)f.grad.forEach(g=>{if(g){g[2]=g[2]&&safeCol(g[2]);g[3]=g[3]&&safeCol(g[3]);}});f.cols=f.cols.map(c=>c==null?null:safeCol(c));});(r.candles||[]).forEach(f=>{for(const k of ['cols','wickcolor','bordercolor'])if(f[k])f[k]=f[k].map(c=>c==null?null:safeCol(c));});
    (r.plots||[]).forEach(p=>{if(p.textcolor)p.textcolor=safeCol(p.textcolor);});
    (r.linefills||[]).forEach(f=>{f.color=safeCol(f.color);});(r.polylines||[]).forEach(f=>{f.color=safeCol(f.color);f.fill=safeCol(f.fill);});
    (r.tables||[]).forEach(t=>{['bgcolor','framecolor','bordercolor'].forEach(k=>{t[k]=safeCol(t[k]);});Object.values(t.cells).forEach(c=>{c.bgcolor=safeCol(c.bgcolor);c.text_color=safeCol(c.text_color);});});
    (r.tiles||[]).forEach(t=>{(t.cells||[]).forEach(q=>{q.ink=q.ink&&safeCol(q.ink);q.bg=q.bg&&safeCol(q.bg);});(t.plots||[]).forEach(q=>{q.color=safeCol(q.color);q.cols=q.cols.map(v=>v==null?null:safeCol(v));});});
    (r.drawings||[]).forEach(d=>{d.color=safeCol(d.color);if(d.bgcolor!==undefined)d.bgcolor=safeCol(d.bgcolor);if(d.textcolor!==undefined)d.textcolor=safeCol(d.textcolor);});
    return r;
  }
  var API = { run: run, sessionStart: sessionStart, EXAMPLES: EXAMPLES, STRATEGY_EXAMPLE: STRATEGY_EXAMPLE, M: M, safeCol: safeCol, guess: function (code) { return /#property|OnCalculate|SetIndexBuffer|\bint\s+start\s*\(|\bOnTick\s*\(|\bOrderSend\s*\(|\bCTrade\b/.test(code || '') ? 'mql' : 'pine'; } };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  if (root) root.MS_SCRIPT = API;
})(typeof window !== 'undefined' ? window : null);
(function(root){'use strict';
const MAX_SERIES=40;
// Exact candle service instrument IDs, kept in sync by a registry coverage test.
const MARKETS=[["xau","XAU_USD"],["xag","XAG_USD"],["xpt","XPT_USD"],["xpd","XPD_USD"],["xcu","XCU_USD"],["xaueur","XAU_EUR"],["xaugbp","XAU_GBP"],["xauxag","XAU_XAG"],["xaucnh","XAU_USD*USD_CNH"],["nas100","NAS100_USD"],["spx500","SPX500_USD"],["us30","US30_USD"],["us2000","US2000_USD"],["de40","DE30_EUR"],["uk100","UK100_GBP"],["eu50","EU50_EUR"],["fr40","FR40_EUR"],["ch20","CH20_CHF"],["nl25","NL25_EUR"],["es35","ESPIX_EUR"],["jp225","JP225_USD"],["au200","AU200_AUD"],["hk33","HK33_HKD"],["cn50","CN50_USD"],["sg30","SG30_SGD"],["in50","IN50_USD"],["bco","BCO_USD"],["wtico","WTICO_USD"],["natgas","NATGAS_USD"],["usb02y","USB02Y_USD"],["usb05y","USB05Y_USD"],["usb10y","USB10Y_USD"],["usb30y","USB30Y_USD"],["de10yb","DE10YB_EUR"],["uk10yb","UK10YB_GBP"],["corn","CORN_USD"],["wheat","WHEAT_USD"],["soybn","SOYBN_USD"],["sugar","SUGAR_USD"],["eurusd","EUR_USD"],["gbpusd","GBP_USD"],["audusd","AUD_USD"],["nzdusd","NZD_USD"],["usdjpy","USD_JPY"],["usdcad","USD_CAD"],["usdchf","USD_CHF"],["eurgbp","EUR_GBP"],["eurjpy","EUR_JPY"],["eurchf","EUR_CHF"],["euraud","EUR_AUD"],["eurcad","EUR_CAD"],["eurnzd","EUR_NZD"],["gbpjpy","GBP_JPY"],["gbpchf","GBP_CHF"],["gbpaud","GBP_AUD"],["gbpcad","GBP_CAD"],["gbpnzd","GBP_NZD"],["audjpy","AUD_JPY"],["audnzd","AUD_NZD"],["audcad","AUD_CAD"],["audchf","AUD_CHF"],["nzdjpy","NZD_JPY"],["nzdcad","NZD_CAD"],["nzdchf","NZD_CHF"],["cadjpy","CAD_JPY"],["cadchf","CAD_CHF"],["chfjpy","CHF_JPY"],["usdmxn","USD_MXN"],["usdzar","USD_ZAR"],["usdsek","USD_SEK"],["usdnok","USD_NOK"],["usdsgd","USD_SGD"],["usdhkd","USD_HKD"],["usdcnh","USD_CNH"],["usdtry","USD_TRY"],["usdpln","USD_PLN"]];
const marketMap=new Map();for(const [key,inst] of MARKETS){marketMap.set(key,key);if(!inst.includes('*')){marketMap.set(inst.toLowerCase(),key);marketMap.set(inst.replace(/_/g,'').toLowerCase(),key);marketMap.set('oanda:'+inst.toLowerCase(),key);marketMap.set('oanda:'+inst.replace(/_/g,'').toLowerCase(),key);}}
for(const key of ['dxy','tvc:dxy','iceus:dxy'])marketMap.set(key,'dxy');
function resolveMarket(value){const key=marketMap.get(value.toLowerCase());if(!key)throw Error('No exact historical feed for '+value+'; choose an available instrument or supply licensed candles.');return key;}
// Historical merge options only. Never accept a positional lookahead in the
// gaps slot or silently ignore a request option that the adapter cannot honor.
function mergeOptions(tail){
  var slots=['gaps','lookahead'],result={gaps:false,lookahead:false},seen=new Set(),named=false;
  var at=0;
  function space(){while(at<tail.length&&/\s/.test(tail[at]))at++;}
  for(var i=0;;i++){
    space();
    if(tail[at]===')'){result.length=at+1;break;}
    if(i>=2||tail[at++]!==',')return null;
    space();
    var p=/^(?:(gaps|lookahead)\s*=\s*)?barmerge\.(gaps|lookahead)_(on|off)/.exec(tail.slice(at));
    if(!p||(!p[1]&&named)||p[2]!== (p[1]||slots[i])||seen.has(p[2]))return null;
    if(p[1])named=true;
    seen.add(p[2]);result[p[2]]=p[3]==='on';at+=p[0].length;
  }
  result.hasOptions=seen.size>0;
  return result;
}
const scalarRequest=/^request\.security\s*\(\s*(syminfo\.tickerid|"[A-Za-z0-9:._-]{2,30}"|'[A-Za-z0-9:._-]{2,30}')\s*,\s*(["'])([1-9]\d{0,3}|D|1D)\2\s*,/;
const fields='(?:open|high|low|close|hl2|hlc3|ohlc4|time)';
const baseProjection=fields+'|ta\\.(?:ema|sma|rsi)\\(\\s*'+fields+'\\s*,\\s*[1-9]\\d{0,2}\\s*\\)|ta\\.atr\\(\\s*[1-9]\\d{0,2}\\s*\\)';
const projection=new RegExp(baseProjection,'y');
const lowerProjection=new RegExp(baseProjection+'|ta\\.change\\(\\s*'+fields+'\\s*(?:,\\s*[1-9]\\d{0,2}\\s*)?\\)','y');
// Recognize closed-context numeric arithmetic without evaluating arbitrary
// source or resolving chart variables, calls or history inside the expression.
// The existing Pine interpreter handles precedence and numeric evaluation.
const projectionNumber=/(?:\d+(?:\.\d+)?|\.\d+)(?:[eE][+-]?\d+)?/y;
function fixedProjectionArithmetic(text,start){
  var at=start,count=0,dependent=false,compound=false;
  function space(){while(at<text.length&&/\s/.test(text[at]))at++;}
  function operand(depth){
    if(depth>8||++count>64)return false;
    space();
    if(text[at]==='+'||text[at]==='-'){
      compound=true;at++;
      return operand(depth+1);
    }
    if(text[at]==='('){
      compound=true;at++;
      if(!level(depth+1)||text[at]!==')')return false;
      at++;
      return true;
    }
    projection.lastIndex=at;
    var field=projection.exec(text);
    if(field){dependent=true;at=projection.lastIndex;return true;}
    projectionNumber.lastIndex=at;
    var literal=projectionNumber.exec(text);
    if(!literal||!Number.isFinite(Number(literal[0])))return false;
    at=projectionNumber.lastIndex;
    return true;
  }
  function level(depth){
    if(!operand(depth))return 0;
    var terms=1;space();
    while(text[at]&&'+-*/%'.includes(text[at])){
      compound=true;at++;
      if(!operand(depth))return 0;
      terms++;space();
    }
    return terms;
  }
  var terms=level(0);
  if(!terms||!dependent)return null;
  var raw=text.slice(start,at).replace(/\s+/g,'');
  return {expr:raw,end:at,compound,offsetSafe:!compound||terms===1&&raw[0]==='('};
}
function parseProjection(text,start,lower=false,valueOnly=false){
  var pattern=lower?lowerProjection:projection,at=start,parts=[];
  function space(){while(at<text.length&&/\s/.test(text[at]))at++;}
  space();
  var tuple=text[at]==='[';
  if(tuple)at++;
  for(;;){
    space();
    var field=fixedProjectionArithmetic(text,at);
    // Standalone lower-context ta.change keeps its established sparse-feed
    // implementation. The shared arithmetic grammar only uses reviewed
    // OHLC and derived projections; it does not admit nested requests.
    if(lower&&!field){
      pattern.lastIndex=at;
      var raw=pattern.exec(text);
      if(raw)field={expr:raw[0].replace(/\s+/g,''),end:pattern.lastIndex,offsetSafe:true};
    }
    if(!field)return null;
    at=field.end;space();
    var offset=/^\[\s*1\s*\]/.exec(text.slice(at));
    var previous=!!offset;
    if(previous){
      if(!field.offsetSafe)throw Error('Parenthesize the entire request.security arithmetic expression before adding [1].');
      at+=offset[0].length;space();
    }
    parts.push({expr:field.expr,previous,compound:!!field.compound});
    if(parts.length>MAX_SERIES)throw Error('At most 40 higher timeframe tuple fields per request.');
    if(!tuple)break;
    if(text[at]===']'){at++;break;}
    if(text[at++]!==',')return null;
  }
  if(valueOnly)return {parts,tuple,end:at};
  var opts=mergeOptions(text.slice(at));
  return opts?{parts,tuple,opts,end:at+opts.length}:null;
}
// Bind only known request parameters. Named arguments can be reordered;
// positional ones must stay before them. No option is silently discarded.
function fixedSecurity(text){
  var prefix=/^request\.security\s*\(/.exec(text);
  if(!prefix)return null;
  var at=prefix[0].length,keys=['symbol','timeframe','expression','gaps','lookahead'];
  var args=Object.create(null),named=false;
  function space(){while(at<text.length&&/\s/.test(text[at]))at++;}
  for(var i=0;i<keys.length;i++){
    space();
    var label=/^([A-Za-z_]\w*)\s*=/.exec(text.slice(at)),key=keys[i];
    if(label){key=label[1];named=true;at+=label[0].length;space();}
    else if(named)return null;
    if(!keys.includes(key)||Object.hasOwn(args,key))return null;
    if(key==='expression'){
      var value=parseProjection(text,at,false,true);
      if(!value)return null;
      args[key]=value;at=value.end;
    }else{
      var rhs=text.slice(at),tok=null;
      if(key==='symbol'||key==='timeframe'){
        // Keep aliases and simple compile-time string expressions as tokens;
        // inspect resolves them before selecting or fetching an approved feed.
        var expr=fixedString(rhs);
        if(expr){
          args[key]=expr;
          at+=expr.end;
        }else{
          tok=(key==='symbol'?/^syminfo\.tickerid\b/:/^timeframe\.period\b/).exec(rhs);
          if(!tok)return null;
          args[key]={alias:true};
        }
      }else{
        tok=/^barmerge\.(gaps|lookahead)_(on|off)/.exec(rhs);
        if(!tok||tok[1]!==key)return null;
        args[key]=tok[2]==='on';
      }
      if(tok)at+=tok[0].length;
    }
    space();
    if(text[at]===')'){
      if(!args.symbol||!Object.hasOwn(args,'timeframe')||!args.expression)return null;
      return {...args.expression,end:at+1,frame:args.timeframe,symbol:args.symbol,
        opts:{gaps:args.gaps===true,lookahead:args.lookahead===true}};
    }
    if(text[at++]!==',')return null;
  }
  return null;
}
const AVAILABLE_TIMEFRAME_INPUTS=['1','2','5','10','15','30','60','120','180','240','360','480','720','1D'];
const selectedTimeframe=/^(?:[1-9]\d{0,3}|D|1D)$/;
function maskSource(source){return source.replace(/"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|\/\/[^\n]*/g,x=>' '.repeat(x.length));}
function literal(text){
  return /^(?:"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')$/.test(text)?text.slice(1,-1).replace(/\\(['"\\])/g,'$1'):null;
}
// No runtime code is evaluated to determine a data request. Recognize only
// bounded literal concatenation and names, with full-token checking by callers.
function fixedString(text){
  var at=0,parts=[];
  do{
    var part=/^[ \t]*(?:"([^"\\\r\n]*)"|'([^'\\\r\n]*)'|([A-Za-z_]\w*))[ \t]*/.exec(text.slice(at));
    if(!part||parts.length>=16)return null;
    parts.push({value:part[1]??part[2],name:part[3]});
    at+=part[0].length;
    // Leave member expressions like timeframe.period for alias recognition.
    if(text[at]==='.')return null;
    if(text[at]!=='+'||text[at+1]==='=')return {parts,end:at};
    at++;
  }while(at<text.length);
  return null;
}
function fixedStringConstants(source,mask){
  var constants=new Map(),assign=/^const[ \t]+string[ \t]+([A-Za-z_]\w*)[ \t]*=/gm;
  var candidates=0;
  for(var match of mask.matchAll(assign)){
    if(++candidates>100)throw Error('At most 100 fixed Pine string constant declarations per script.');
    var name=match[1],start=match.index+match[0].length;
    var end=source.indexOf('\n',start);
    if(end<0)end=source.length;
    var expr=fixedString(source.slice(start,end));
    if(!expr||!/^[ \t\r]*(?:\/\/[^\n]*)?$/.test(source.slice(start+expr.end,end))||
       /^[ \t\r\n]*\+/.test(mask.slice(end)))continue;
    var writes=new RegExp('^[ \\t]*(?:(?:string|var|varip|simple|const|input|series)[ \\t]+)*'+name+'[ \\t]*[:+*/%-]?=(?!=)','gm');
    var count=0;while(writes.exec(mask)&&count<2)count++;
    if(count!==1)continue;
    var value=resolveFixedString(expr,constants,start);
    if(value!==undefined)constants.set(name,{value,end});
  }
  return constants;
}
function resolveFixedString(expr,constants,before){
  var value='';
  for(var part of expr.parts){
    if(part.name){
      var known=constants.get(part.name);
      if(!known||known.end>=before)return undefined;
      value+=known.value;
    }else value+=part.value;
    if(value.length>128)return undefined;
  }
  return value;
}
function segments(raw){
  var out=[],start=0,quote='',depth=0;
  for(var i=0;i<raw.length;i++){
    var c=raw[i];
    if(quote){if(c==='\\')i++;else if(c===quote)quote='';continue;}
    if(c==='"'||c==="'"){quote=c;continue;}
    if(c==='['){if(depth++)return null;}
    else if(c===']'){if(--depth<0)return null;}
    else if(c===','&&!depth){out.push(raw.slice(start,i).trim());start=i+1;}
  }
  if(quote||depth)return null;
  out.push(raw.slice(start).trim());return out;
}
function parseInputTimeframe(text){
  var fields=['defval','title','options'],args=Object.create(null),named=false;
  var parts=segments(text);
  if(!parts||parts.length>fields.length)return null;
  for(var i=0;i<parts.length;i++){
    var item=parts[i],label=/^([A-Za-z_]\w*)\s*=\s*/.exec(item),key=fields[i];
    if(label){key=label[1];item=item.slice(label[0].length);named=true;}
    else if(named)return null;
    if(!fields.includes(key)||Object.hasOwn(args,key))return null;
    if(key==='options'){
      if(!/^\[[\s\S]*\]$/.test(item))return null;
      var values=segments(item.slice(1,-1));
      if(!values||values.length>32)return null;
      args.options=values.map(literal);
      if(args.options.some(value=>!selectedTimeframe.test(value||''))||new Set(args.options).size!==args.options.length)return null;
    }else{
      args[key]=literal(item);
      if(args[key]===null)return null;
    }
  }
  if(!selectedTimeframe.test(args.defval||'')||(args.options&&!args.options.includes(args.defval)))return null;
  return {defaultValue:args.defval,title:(args.title||'').slice(0,100),
    options:args.options||Array.from(new Set([args.defval,...AVAILABLE_TIMEFRAME_INPUTS]))};
}
function timeframeDeclarations(source,mask){
  var declarations=new Map();
  var assign=/^(?:string[ \t]+)?([A-Za-z_]\w*)[ \t]*=[ \t]*(input\.timeframe[ \t]*\([^\r\n]*\))[ \t\r]*$/gm;
  for(var match of mask.matchAll(assign)){
    var name=match[1],code=match[2],start=match.index+match[0].indexOf(code),end=start+code.length;
    var values=parseInputTimeframe(source.slice(start+code.indexOf('(')+1,end-1));
    var writes=new RegExp('^[ \\t]*(?:(?:string|var|varip|simple|const|input|series)[ \\t]+)*'+name+'[ \\t]*[:+*/-]?=(?!=)','gm');
    var count=0;while(writes.exec(mask)&&count<2)count++;
    declarations.set(name,{name,start,end,values:count===1?values:null});
    if(declarations.size>40)throw Error('At most 40 timeframe input declarations per script.');
  }
  return declarations;
}
function inputTimeframes(source){
  return Array.from(timeframeDeclarations(source,maskSource(source)).values()).filter(d=>d.values).map(d=>({name:d.name,...d.values}));
}
function inspect(source,inputValues,baseSec){
      var mask=maskSource(source),decls=timeframeDeclarations(source,mask);
      var choices=inputValues??{};
      if(typeof choices!=='object'||Array.isArray(choices))throw Error('Invalid Pine timeframe selections.');
      var binding=new Map(),constants=null;
      for(var key of Object.keys(choices)){
        var d=decls.get(key);
        if(!d?.values||!d.values.options.includes(choices[key]))throw Error('Invalid or unavailable Pine timeframe selection: '+key+'.');
      }
      for(var d of decls.values())if(d.values)binding.set(d.name,Object.hasOwn(choices,d.name)?choices[d.name]:d.values.defaultValue);
      if(/\b(?:obv|pvt|mfi|accdist|nvi|pvi|iii|wad|wvad|vwapband)\b/i.test(mask))throw Error('Volume data is unavailable in Edge Lab.');
      if(/\bastraea_htf_(?:\d+|array)\b/.test(mask))throw Error('Reserved internal higher timeframe identifier.');

      var calls=[],cache=new Map();
      function reserve(frame,symbol,expr,array,previous,gaps,closedTuple,compound=false){
        var key=(symbol||'self')+':'+frame+':'+expr+(array?':array':'')+(previous?':previous':'')+(gaps?':gaps':'')+(closedTuple?':closedTuple':'');
        if(!cache.has(key)){
          if(cache.size>=MAX_SERIES)throw Error('At most 40 distinct higher timeframe series per script.');
          cache.set(key,{name:'astraea_htf_'+cache.size,sec:frame,expr,symbol,array,previous,gaps,closedTuple,compound});
        }
        return cache.get(key).name;
      }
      // Follow the current logical statement across wrapped lines; a
      // request inside a local function cannot bind a top-level input.
      var loc=0,statement=0,depth=0;
      function contextualPrefix(at){
        for(;loc<at;loc++){
          var char=mask[loc];
          if(char==='('||char==='[')depth++;
          else if(char===')'||char===']')depth--;
          else if(char==='\n'&&depth<=0){depth=0;statement=loc+1;}
        }
        return mask.slice(statement,at);
      }
      var names=/\b(?:request|security)\b/g,match;
      while((match=names.exec(mask))){
        var text=source.slice(match.index),req,requestAt=match.index;
        try{
        if(/^request\.security(?=\s*\()/.test(text)){
          var input=fixedSecurity(text);
          if(!input)throw Error('Use request.security(syminfo.tickerid, "60", close), a supported market ID without lookahead, or a supported candle tuple.');
          var {parts,tuple,opts,end}=input;
          // Ordinary expressions align at the chart close that confirms the source
          // bar. Offset expressions align from the next chart open; both paths
          // use closed source candles only, including across requested markets.
          if(parts.some(p=>p.previous!==opts.lookahead))throw Error('Lookahead requires an explicit [1] on every requested expression; without lookahead use unshifted fields.');
          var selected='',market='';
          function requestString(expr,role){
            if(expr.alias)return '';
            if(!expr.parts.some(p=>p.name))return resolveFixedString(expr,new Map(),match.index);
            var prefix=contextualPrefix(match.index),name=expr.parts.length===1?expr.parts[0].name:null;
            if(!/^[ \t]/.test(prefix)&&!prefix.includes('=>')){
              var declared=decls.get(name);
              if(role==='timeframe'&&declared?.values&&declared.end<=match.index)return binding.get(name);
              constants??=fixedStringConstants(source,mask);
              var fixed=resolveFixedString(expr,constants,match.index);
              if(fixed!==undefined)return fixed;
            }
            if(role==='timeframe')
              throw Error('Use an unmodified top-level input.timeframe with literal choices or an earlier const string for request.security timeframe: '+(name||'expression')+'.');
            throw Error('Use a supported market ID or an earlier unmodified top-level const string for request.security symbol.');
          }
          selected=requestString(input.frame,'timeframe');
          market=requestString(input.symbol,'symbol');
          if(selected!==''&&!selectedTimeframe.test(selected||''))
            throw Error('Use a supported numeric or daily interval for request.security timeframe.');
          if(market!==''&&!/^[A-Za-z0-9:._-]{2,30}$/.test(market||''))
            throw Error('Use a supported market ID for request.security symbol.');
          // The fixed projection's expression cannot contain another
          // request, so these aliases resolve against the chart context.
          var frame=selected===''?(Number.isSafeInteger(baseSec)&&baseSec>0?baseSec:null):
            /D$/.test(selected)?86400:Number(selected)*60;
          var symbol=market===''?null:resolveMarket(market);
          var ids=parts.map(p=>reserve(frame,symbol,p.expr,false,p.previous,opts.gaps,false,p.compound));
          names.lastIndex=match.index+end;
          calls.push([match.index,names.lastIndex,tuple?'['+ids.join(',')+']':ids[0]]);continue;
        }
        // A lower tuple evaluates each member in the same feed context, then
        // returns parallel arrays of the closed observations for the chart bar.
        var lowerPrefix=/^request\.security_lower_tf(?=\s*\()/.exec(text);
        req=lowerPrefix&&scalarRequest.exec(text.replace(/^request\.security_lower_tf/,'request.security'));
        if(!req)throw Error('Use request.security(syminfo.tickerid, "60", close) or a supported market ID without lookahead.');
        input=parseProjection(text,req[0].length+9,true);
        if(!input||(input.tuple&&input.parts.length<2))throw Error('Use a single supported lower timeframe expression or a tuple of at least two lower timeframe expressions.');
        if(input.opts.hasOptions||input.parts.some(p=>p.previous))throw Error('gaps and lookahead are not security_lower_tf arguments.');
        frame=/D$/.test(req[3])?86400:Number(req[3])*60;
        symbol=req[1]==='syminfo.tickerid'?null:resolveMarket(req[1].slice(1,-1));
        var ids=input.parts.map(p=>'astraea_htf_array('+reserve(frame,symbol,p.expr,true,false,false,input.tuple)+')');
        names.lastIndex=match.index+input.end;
        calls.push([match.index,names.lastIndex,input.tuple?'['+ids.join(',')+']':ids[0]]);
        }catch(e){
          if(e&&typeof e==='object'&&!e.line){e.line=source.slice(0,requestAt).split('\n').length;e.message+=' (line '+e.line+')';}
          throw e;
        }
      }

for(var d of decls.values())if(binding.has(d.name))calls.push([d.start,d.end,JSON.stringify(binding.get(d.name))]);
return {calls,cache,needsVolume:/\b(?:volume|vwma|vwap)\b/i.test(mask)};}
function requirements(source,baseSec,inputValues){return Array.from(inspect(source,inputValues,baseSec).cache.values()).filter(x=>x.array||x.symbol||(x.sec!==null&&baseSec>0&&(x.sec<baseSec||x.sec%baseSec!==0))).map(x=>({symbol:x.symbol||'self',sec:x.sec})).filter((x,i,a)=>a.findIndex(y=>y.symbol===x.symbol&&y.sec===x.sec)===i);}
function fieldValue(b,expr){
  return expr==='time'?b.time*1000:expr==='hl2'?(b.high+b.low)/2:expr==='hlc3'?(b.high+b.low+b.close)/3:
    expr==='ohlc4'?(b.open+b.high+b.low+b.close)/4:b[expr];
}
function confirmedEnd(bar,seconds){
  if(bar.end==null)return bar.time+seconds;
  if(!Number.isSafeInteger(bar.end)||bar.end<=bar.time||(seconds<86400&&bar.end>bar.time+seconds))
    throw Error('Invalid comparison candle closing time.');
  return bar.end;
}
function prepare(source,bars,parser,baseSec,external,inputValues,options){
if(!baseSec&&bars.length>1)baseSec=bars.reduce((minimum,b,i)=>i?Math.min(minimum,b.time-bars[i-1].time):minimum,Infinity);
var {calls,cache,needsVolume}=inspect(source,inputValues,baseSec),series=Object.create(null);
if(needsVolume&&(!bars.length||bars.some(b=>!Number.isFinite(b.volume)||b.volume<0)||!bars.some(b=>b.volume>0))){
  throw Error('Volume data is unavailable or incomplete for this series. Select candles with reported volume.');
}
if(!calls.length)return {source,bars};
if(!bars.length)throw Error('Load historical chart candles before requesting comparison data.');
      const chartInfo=options?.syminfo||syminfoOf(options?.market);
      const dayOpen=chartInfo.timezone==='America/New_York'?chartInfo.dayOpen:0;
      var contexts=new Map();
      for(var spec of cache.values()){
      var sec=spec.sec,expr=spec.expr;
      if(sec===null)throw Error('Use an exact chart interval for chart-context Pine requests.');
      if(!(baseSec>0))throw Error('Invalid chart timeframe.');var lower=sec<baseSec;if(lower&&spec.previous)throw Error('Lower-timeframe lookahead tuples are not supported.');
      if(spec.array&&sec>baseSec)throw Error('security_lower_tf requires a timeframe no higher than the chart.');
      if(spec.closedTuple){
        if(!Number.isSafeInteger(baseSec)||baseSec%sec!==0)throw Error('Closed lower timeframe tuples require a timeframe that divides the chart timeframe.');
        if(bars.some((b,i)=>!Number.isSafeInteger(b.time)||b.time%sec||(i&&b.time<bars[i-1].time+baseSec)))throw Error('Closed lower timeframe tuples require aligned, non-overlapping chart candles.');
      }
      var independent=spec.array||lower||!!spec.symbol||sec%baseSec!==0,market=spec.symbol||'self';
      var contextKey=market+':'+sec+':'+independent,context=contexts.get(contextKey);
      if(!context){
      var higher=[],ends=[],head=null,count=0,partialOpen=null;
      if(independent){
        var rows=external&&external[market+':'+sec];
        if(!Array.isArray(rows))throw Error('Load comparison candles for '+market+' at '+sec+' seconds first.');if(rows.length>100000)throw Error('Comparison candle limit exceeded (100,000 per series).');
        const finalBar=bars[bars.length-1],cutoff=confirmedEnd(finalBar,baseSec);
        higher=rows.filter(b=>b.time<cutoff&&confirmedEnd(b,sec)<=cutoff);
        // A still-open source candle can release the previous value. Keep
        // only its opening time, never its developing OHLC or volume.
        if(sec>=baseSec){
          const partial=rows.find(b=>b.time<=finalBar.time&&confirmedEnd(b,sec)>cutoff);
          if(partial){
            if(!Number.isSafeInteger(partial.time)||partial.time%sec)throw Error('Invalid comparison candle data.');
            partialOpen=partial.time;
          }
        }
        if(higher.some((b,i)=>!Number.isSafeInteger(b.time)||b.time%sec||[b.open,b.high,b.low,b.close].some(v=>!Number.isFinite(v))||b.high<Math.max(b.open,b.close)||b.low>Math.min(b.open,b.close)||(i&&b.time<=higher[i-1].time)))throw Error('Invalid comparison candle data.');
      }else{
      bars.forEach(function(b,i){
        const anchor=sec<86400&&dayOpen>0&&dayOpen<24?parser.sessionStart(b.time,dayOpen):0;
        if(!Number.isSafeInteger(b.time)||(b.time-anchor)%baseSec||(i&&b.time<=bars[i-1].time))throw Error('Unaligned candle times.');
        if((b.time-anchor)%sec===0){
          head={time:b.time,open:b.open,high:b.high,low:b.low,close:b.close};count=1;
        }else if(head&&b.time-bars[i-1].time===baseSec){
          head.high=Math.max(head.high,b.high);head.low=Math.min(head.low,b.low);head.close=b.close;count++;
        }else head=null;
        // A shorter final chart candle can close the intraday session.
        // A missing chart row alone is not evidence of a session boundary.
        if(head){
          const shortEnd=sec<86400&&b.end!=null&&confirmedEnd(b,baseSec)<b.time+baseSec&&
            (!bars[i+1]||bars[i+1].time>=head.time+sec);
          if(shortEnd)head.end=b.end;
          if(shortEnd||count===sec/baseSec){higher.push(head);ends.push(i);head=null;}
        }
      });
      }
      context={higher,ends,partialOpen};contexts.set(contextKey,context);
      }
      var {higher,ends,partialOpen}=context;
      var change=spec.array&&/^ta\.change\((open|high|low|close|hl2|hlc3|ohlc4|time)(?:,([1-9]\d{0,2}))?\)$/.exec(expr);
      if(/^(open|high|low|close|hl2|hlc3|ohlc4|time)$/.test(expr)){var values=higher.map(b=>fieldValue(b,expr));}
      else if(change){
        // Change refers to prior lower-context observations, even when the
        // previous available candle belongs to a different chart window.
        var lag=Number(change[2]||1),values=higher.map((b,i)=>i<lag?null:fieldValue(b,change[1])-fieldValue(higher[i-lag],change[1]));
      }else if(spec.array){
        // There is no expression to evaluate for an empty feed. For a short
        // feed, use the same Pine indicator state and seeds as a longer feed.
        var values=higher.length?parser.run('pine','indicator("Closed lower timeframe")\nplot('+expr+')',higher,{baseSec:sec,allowShortProjection:true}).plots[0].v:[];
      }else{
        if(!spec.compound&&higher.length<5)throw Error('Need at least five complete higher timeframe candles.');
        var version=spec.compound&&/^\s*\/\/@version\s*=\s*(\d+)\b/m.exec(source)?.[1];
        var prefix=version?'//@version='+version+'\n':'';
        var values=higher.length?parser.run('pine',prefix+'indicator("Closed higher timeframe")\nplot('+expr+')',higher,{baseSec:sec,allowShortProjection:spec.compound}).plots[0].v:[];
        if(!spec.compound&&!values.some(Number.isFinite))throw Error('Not enough higher timeframe data for this expression.');
      }
      if(spec.array){
        var cursor=0;
        series[spec.name]=bars.map(b=>{
          const cutoff=confirmedEnd(b,baseSec),arr=[];
          while(cursor<higher.length&&higher[cursor].time<b.time)cursor++;
          while(cursor<higher.length&&confirmedEnd(higher[cursor],sec)<=cutoff){
            const v=values[cursor++];
            arr.push(Number.isFinite(v)?v:null);
            if(arr.length>10000)throw Error('Intrabar array exceeds 10,000 values.');
          }
          return arr;
        });
        continue;
      }
      var index=-1;
      series[spec.name]=bars.map(function(b,i){
        var prior=index;
        if(independent&&sec>=baseSec){
          // A history offset counts actual source observations, not elapsed
          // intervals. Without an offset, carry the last confirmation across
          // missing source periods unless gaps_on requests a sparse series.
          const cutoff=spec.previous?b.time:confirmedEnd(b,baseSec);
          while(higher[index+1]){
            const release=spec.previous?(higher[index+2]?.time??partialOpen):confirmedEnd(higher[index+1],sec);
            if(release==null||release>cutoff)break;
            index++;
          }
        }else if(independent){
          const cutoff=confirmedEnd(b,baseSec);
          while(higher[index+1]&&confirmedEnd(higher[index+1],sec)<=cutoff)index++;
          if(index<0||higher[index].time<b.time)return null;
        }else if(spec.previous){while(ends[index+1]!==undefined&&ends[index+1]<i)index++;}else if(ends[index+1]===i)index++;
        if(spec.gaps&&index===prior)return null;
        var v=values[index];return Number.isFinite(v)?v:null;
      });
      }
      calls.sort((a,b)=>b[0]-a[0]).forEach(function(pair){source=source.slice(0,pair[0])+pair[2]+source.slice(pair[1]);});
      return {source:source,bars:bars,externalSeries:series};
    }
// ── open mode (22 Dec 2026): how the editors run a script. The engine evaluates request.security itself, for any expression; this only
// finds out which candles a script asks for (a short trial run on the first candles) and hands them over with the market's own facts.
const PAIR_FEEDS=/^(?:fx|fx_idc|forexcom|fxcm|oanda|capitalcom|pepperstone|icmarkets|eightcap|blackbull|saxo|tvc|fxopen|vantage|cmcmarkets):/i;
function marketOf(name){
  const q=String(name).trim().toLowerCase(),exact=marketMap.get(q);if(exact)return exact==='dxy'?null:exact;
  // the same pair or metal at another broker is read from this site's own feed; an index or a share is never swapped for a look-alike
  const bare=q.replace(PAIR_FEEDS,''),key=bare!==q&&/^[a-z]{6}$/.test(bare)?marketMap.get(bare):null;
  return key||({'tvc:gold':'xau','tvc:silver':'xag','tvc:platinum':'xpt','tvc:palladium':'xpd'})[q]||null;
}
function syminfoOf(market){
  const coin=/^(btc|eth|sol|xrp)(?:[_-]?usd)?$/i.exec(String(market||'')); // the site's crypto candles are Kraken's
  if(coin){const base=coin[1].toUpperCase(),ticker=base+'USD';return {ticker,tickerid:'KRAKEN:'+ticker,main_tickerid:'KRAKEN:'+ticker,prefix:'KRAKEN',root:ticker,currency:'USD',basecurrency:base,description:base+' / USD',type:'crypto',timezone:'Etc/UTC'};}
  const row=MARKETS.find(m=>m[0]===market),id=row?row[1]:String(market||'').toUpperCase();
  if(!row||id.includes('*'))return {ticker:id.replace(/\W/g,'')||'CHART',tickerid:id.replace(/\W/g,'')||'CHART',prefix:'',timezone:'Etc/UTC',type:row?'cfd':'crypto'};
  const [base,quote]=id.split('_'),ticker=base+quote,fx=/^[A-Z]{3}$/.test(base)&&!/^X[A-Z]{2}$/.test(base);
  return {ticker,tickerid:'OANDA:'+ticker,main_tickerid:'OANDA:'+ticker,prefix:'OANDA',root:ticker,currency:quote,basecurrency:/^[A-Z]{3}$/.test(base)?base:'',description:base+' / '+quote,type:fx?'forex':'cfd',timezone:'America/New_York',dayOpen:fx?17:18};
}
function contract(bars,options){
  // spot and CFD symbols: one contract is one unit of the price (a point value of 1); the tick is the price's own last decimal
  const o={...options},said=[];
  if(!(o.mintick>0)){let digits=0;for(const b of bars.slice(-400))for(const v of [b.open,b.high,b.low,b.close]){const t=String(+v.toFixed(6)),d=t.includes('.')?t.length-t.indexOf('.')-1:0;if(d>digits)digits=d;}o.mintick=Number('1e-'+Math.min(6,digits));said.push('tick '+o.mintick);}
  if(!(o.pointValue>0)){o.pointValue=1;said.push('point value 1');}
  if(!(o.quantityStep>0)){o.quantityStep=.0001;o.assumedQuantityStep=true;}
  o.assumed=said;return o;
}
// The indicator library most published scripts import (TradingView/ta), written here from its public description: the same names, the
// same order of values. A script's own pasted source always wins over it.
// The average of the values at the same time of the period, over the last periods (ta.relativeVolume and RelativeValue share it).
const SAME_TIME=`averageBySlot(float source, int length, bool anchor, int began, bool isCumulative) =>
    var array<int> offsets = array.new_int()
    var array<float> values = array.new_float()
    var array<int> starts = array.new_int()
    var array<int> reads = array.new_int()
    var float total = 0.0
    if anchor or array.size(starts) == 0
        array.push(starts, array.size(offsets))
        total := 0.0
        if array.size(starts) > length + 1
            array.shift(starts)
        array.clear(reads)
        for i = 0 to array.size(starts) - 1
            array.push(reads, array.get(starts, i))
    total := total + nz(source)
    int offset = time - began
    array.push(offsets, offset)
    array.push(values, isCumulative ? total : source)
    int periods = array.size(starts) - 1
    float sum = 0.0
    if periods >= length
        for i = 0 to periods - 1
            int last = array.get(starts, i + 1) - 1
            int at = array.get(reads, i)
            while at < last and array.get(offsets, math.min(at + 1, last)) <= offset
                at := at + 1
            array.set(reads, i, at)
            sum := sum + array.get(values, at)
    periods >= length ? sum / length : na
`;
const TA_LIBRARY=`//@version=5
library("ta")
export ao(float source = hl2, int shortLength = 5, int longLength = 34) => ta.sma(source, shortLength) - ta.sma(source, longLength)
export rma2(series float src, series float length) =>
    float a = 1.0 / length
    var float r = na
    r := na(r[1]) ? src : a * src + (1 - a) * nz(r[1])
    r
export ema2(series float src, series float length) =>
    float a = 2.0 / (length + 1)
    var float r = na
    r := na(r[1]) ? src : a * src + (1 - a) * nz(r[1])
    r
export atr2(series float length) => rma2(ta.tr(true), length)
export dema(float source, simple int length) =>
    float e = ta.ema(source, length)
    2 * e - ta.ema(e, length)
export dema2(series float src, series float length) =>
    float e = ema2(src, length)
    2 * e - ema2(e, length)
export tema(float source, simple int length) =>
    float e1 = ta.ema(source, length)
    float e2 = ta.ema(e1, length)
    3 * (e1 - e2) + ta.ema(e2, length)
export tema2(series float src, series float length) =>
    float e1 = ema2(src, length)
    float e2 = ema2(e1, length)
    3 * (e1 - e2) + ema2(e2, length)
export trima(float source, simple int length) => ta.sma(ta.sma(source, math.ceil(length / 2)), math.floor(length / 2) + 1)
export t3(float source, simple int length, simple float vf = 0.7) =>
    float e1 = ta.ema(source, length)
    float e2 = ta.ema(e1, length)
    float g1 = e1 * (1 + vf) - e2 * vf
    float e3 = ta.ema(g1, length)
    float e4 = ta.ema(e3, length)
    float g2 = e3 * (1 + vf) - e4 * vf
    float e5 = ta.ema(g2, length)
    float e6 = ta.ema(e5, length)
    e5 * (1 + vf) - e6 * vf
export trix(float source, simple int length, simple int signalLength = 9, simple bool exponential = true) =>
    float e = ta.ema(ta.ema(ta.ema(exponential ? math.log(source) : source, length), length), length)
    float t = exponential ? 10000 * ta.change(e) : 100 * ta.roc(e, 1)
    float s = ta.ema(t, signalLength)
    [t, s, t - s]
export aroon(simple int length) =>
    float up = 100 * (ta.highestbars(high, length + 1) + length) / length
    float dn = 100 * (ta.lowestbars(low, length + 1) + length) / length
    [up, dn]
export allTimeHigh(series float src = high) => ta.max(src)
export allTimeLow(series float src = low) => ta.min(src)
export changePercent(series float newValue, series float oldValue) => (newValue - oldValue) / math.abs(oldValue) * 100
export coppock(float source, simple int longLength, simple int shortLength, simple int smoothLength) => ta.wma(ta.roc(source, longLength) + ta.roc(source, shortLength), smoothLength)
export dm(simple int length) =>
    float up = ta.change(high)
    float dn = -ta.change(low)
    [ta.rma(na(up) ? na : up > dn and up > 0 ? up : 0, length), ta.rma(na(dn) ? na : dn > up and dn > 0 ? dn : 0, length)]
export donchian(int length) => [ta.highest(length), ta.lowest(length), math.avg(ta.highest(length), ta.lowest(length))]
export eom(simple int length, simple int div = 10000) => ta.sma(div * ta.change(hl2) * (high - low) / volume, length)
export highestSince(series bool cond, series float source = high) =>
    var float r = na
    r := cond or na(r) ? source : math.max(r, source)
    r
export lowestSince(series bool cond, series float source = low) =>
    var float r = na
    r := cond or na(r) ? source : math.min(r, source)
    r
export ichimoku(simple int conLength, simple int baseLength, simple int senkouLength) =>
    float con = math.avg(ta.lowest(conLength), ta.highest(conLength))
    float bas = math.avg(ta.lowest(baseLength), ta.highest(baseLength))
    float s2 = math.avg(ta.lowest(senkouLength), ta.highest(senkouLength))
    [con, bas, math.avg(con, bas), s2]
export ift(float source) => (math.exp(2 * source) - 1) / (math.exp(2 * source) + 1)
${SAME_TIME}export relativeVolume(simple int length = 10, simple string anchorTimeframe = "", simple bool isCumulative = false, simple bool adjustRealtime = false) =>
    bool fresh = timeframe.change(anchorTimeframe)
    var float sum = 0.0
    sum := fresh ? volume : nz(sum[1]) + volume
    float now = anchorTimeframe == "" or not isCumulative ? volume : sum
    float plain = ta.sma(volume, length)[1]
    float slot = averageBySlot(volume, length, fresh, nz(time(anchorTimeframe), time), isCumulative)
    float past = anchorTimeframe == "" ? plain : slot
    [now, past, now / past]
export rms(float source, int length) => math.sqrt(math.sum(math.pow(source, 2), length) / length)
export rwi(simple int length) =>
    float a = ta.atr(length) * math.sqrt(length)
    [(high - low[length]) / a, (high[length] - low) / a]
export stochFull(simple int periodK, simple int smoothK, simple int periodD) =>
    float k = ta.sma(ta.stoch(close, high, low, periodK), smoothK)
    [k, ta.sma(k, periodD)]
export stochRsi(simple int lengthRsi, simple int periodK, simple int smoothK, simple int periodD, float source = close) =>
    float v = ta.rsi(source, lengthRsi)
    float k = ta.sma(ta.stoch(v, v, v, periodK), smoothK)
    [k, ta.sma(k, periodD)]
export supertrend2(series float factor, series float atrLength, simple bool wicks = false) =>
    float a = atr2(atrLength)
    float hp = wicks ? high : close
    float lp = wicks ? low : close
    float up = hl2 + factor * a
    float dn = hl2 - factor * a
    dn := dn > nz(dn[1]) or lp[1] < nz(dn[1]) ? dn : nz(dn[1])
    up := up < nz(up[1]) or hp[1] > nz(up[1]) ? up : nz(up[1])
    var float st = na
    int dir = na
    float was = st[1]
    if na(a[1])
        dir := 1
    else if was == nz(up[1])
        dir := hp > up ? -1 : 1
    else
        dir := lp < dn ? 1 : -1
    st := dir == -1 ? dn : up
    [st, dir]
export supertrend(series float factor, simple int atrLength, simple bool wicks = false) =>
    [s, d] = supertrend2(factor, atrLength, wicks)
    [s, d]
export uo(simple int fastLen, simple int midLen, simple int slowLen) =>
    float h1 = math.max(high, close[1])
    float l1 = math.min(low, close[1])
    float bp = close - l1
    float tr1 = h1 - l1
    float a1 = math.sum(bp, fastLen) / math.sum(tr1, fastLen)
    float a2 = math.sum(bp, midLen) / math.sum(tr1, midLen)
    float a3 = math.sum(bp, slowLen) / math.sum(tr1, slowLen)
    100 * (4 * a1 + 2 * a2 + a3) / 7
export vhf(float source, simple int length) => (ta.highest(source, length) - ta.lowest(source, length)) / math.sum(math.abs(ta.change(source)), length)
export vi(simple int length) =>
    float s = math.sum(ta.atr(1), length)
    [math.sum(math.abs(high - low[1]), length) / s, math.sum(math.abs(low - high[1]), length) / s]
export vStop2(series float source, series float atrLength, series float atrFactor) =>
    float a = nz(atr2(atrLength) * atrFactor, ta.tr)
    var bool up = true
    var float mx = na
    var float mn = na
    var float stop = na
    float src = nz(source, close)
    mx := math.max(nz(mx, src), src)
    mn := math.min(nz(mn, src), src)
    stop := nz(up ? math.max(nz(stop, mx - a), mx - a) : math.min(nz(stop, mn + a), mn + a), src)
    bool now = src - stop >= 0.0
    bool flipped = now != up and bar_index > 0
    up := now
    if flipped
        mx := src
        mn := src
        stop := up ? mx - a : mn + a
    [stop, up]
export vStop(series float source, simple int atrLength, simple float atrFactor) =>
    [s, u] = vStop2(source, atrLength, atrFactor)
    [s, u]
export williamsFractal(series int period) =>
    bool hiOk = true
    bool loOk = true
    for i = 1 to period
        if high[period - i] >= high[period] or high[period + i] >= high[period]
            hiOk := false
        if low[period - i] <= low[period] or low[period + i] <= low[period]
            loOk := false
    [hiOk, loOk]
export requestUpAndDownVolume(simple string lowerTimeframe) =>
    [upV, dnV] = request.security_lower_tf(syminfo.tickerid, lowerTimeframe, [close >= open ? volume : 0.0, close < open ? volume : 0.0])
    float u = array.sum(upV)
    float d = array.sum(dnV)
    [nz(u), -nz(d), nz(u) - nz(d)]
export requestVolumeDelta(simple string lowerTimeframe, simple string cumulativePeriod = "D") =>
    [upV, dnV] = request.security_lower_tf(syminfo.tickerid, lowerTimeframe, [close >= open ? volume : 0.0, close < open ? volume : 0.0])
    float run = 0.0
    float top = 0.0
    float low1 = 0.0
    if array.size(upV) > 0
        for i = 0 to array.size(upV) - 1
            run += array.get(upV, i) - array.get(dnV, i)
            top := math.max(top, run)
            low1 := math.min(low1, run)
    var float opened = 0.0
    var float total = 0.0
    if timeframe.change(cumulativePeriod)
        total := 0.0
    opened := total
    total := total + run
    [opened, opened + top, opened + low1, total]
`;
// Four more libraries that published scripts import often, written here the same way: the public names and the public description, our code.
const ZIGZAG_LIBRARY=`//@version=6
library("ZigZag", overlay = true)
export type Settings
    float devThreshold = 5.0
    int depth = 10
    color lineColor = #2962FF
    bool extendLast = true
    bool displayReversalPrice = true
    bool displayCumulativeVolume = true
    bool displayReversalPriceChange = true
    string differencePriceMode = "Absolute"
    bool draw = true
    bool allowZigZagOnOneBar = true
export type Pivot
    line ln
    label lb
    bool isHigh
    float vol
    chart.point start
    chart.point end
export type ZigZag
    Settings settings
    array<Pivot> pivots
    float sumVol = 0
    Pivot extend = na
export newInstance(Settings settings = na) =>
    Settings used = na(settings) ? Settings.new() : settings
    ZigZag.new(used, array.new<Pivot>(), 0.0, na)
export method lastPivot(ZigZag this) =>
    this.pivots.size() == 0 ? na : this.pivots.last()
words(Settings s, Pivot p) =>
    string t = ""
    if s.displayReversalPrice
        t += str.tostring(p.end.price, format.mintick)
    if s.displayReversalPriceChange
        float gap = p.end.price - p.start.price
        string size = s.differencePriceMode == "Absolute" ? str.tostring(gap, format.mintick) : str.tostring(gap * 100.0 / p.start.price, format.percent)
        t += " (" + (gap > 0 ? "+" : "") + size + ")"
    if s.displayCumulativeVolume
        t += (t == "" ? "" : "\\n") + str.tostring(p.vol, format.volume)
    t
show(Settings s, Pivot p) =>
    if s.draw
        bool named = s.displayReversalPrice or s.displayReversalPriceChange or s.displayCumulativeVolume
        if na(p.ln)
            p.ln := line.new(p.start, p.end, xloc.bar_time, color = s.lineColor, width = 2)
        else
            line.set_first_point(p.ln, p.start)
            line.set_second_point(p.ln, p.end)
        if named
            if na(p.lb)
                p.lb := label.new(p.end, words(s, p), xloc.bar_time, color = color(na), style = p.isHigh ? label.style_label_down : label.style_label_up, textcolor = s.lineColor)
            else
                label.set_point(p.lb, p.end)
                label.set_text(p.lb, words(s, p))
    true
turn(series float source, simple bool isHigh, int length) =>
    float p = nz(source[length])
    bool found = bar_index >= length
    if found
        for i = 0 to length * 2
            float other = source[i]
            if i < length
                if isHigh ? other > p : other < p
                    found := false
                    break
            if i > length
                if isHigh ? other >= p : other <= p
                    found := false
                    break
    found ? chart.point.new(time[length], bar_index - length, p) : na
take(ZigZag this, chart.point at, bool isHigh) =>
    bool changed = false
    int count = this.pivots.size()
    if count == 0
        Pivot first = Pivot.new(na, na, isHigh, this.sumVol, at, at)
        this.pivots.push(first)
        this.sumVol := 0.0
        changed := true
    else
        Pivot last = this.pivots.last()
        if last.isHigh == isHigh
            if isHigh ? at.price > last.end.price : at.price < last.end.price
                if count == 1
                    last.start := at
                last.end := at
                last.vol += this.sumVol
                this.sumVol := 0.0
                show(this.settings, last)
                changed := true
        else
            float dev = 100.0 * (at.price - last.end.price) / math.abs(last.end.price)
            if (isHigh and dev >= this.settings.devThreshold) or (not isHigh and dev <= -this.settings.devThreshold)
                Pivot next = Pivot.new(na, na, isHigh, this.sumVol, last.end, at)
                this.sumVol := 0.0
                show(this.settings, next)
                this.pivots.push(next)
                changed := true
    changed
export method update(ZigZag this) =>
    int length = math.max(2, math.floor(this.settings.depth / 2))
    this.sumVol += nz(volume[length])
    chart.point top = turn(high, true, length)
    chart.point bottom = turn(low, false, length)
    bool changed = false
    if not na(top)
        changed := take(this, top, true)
    if not na(bottom) and (this.settings.allowZigZagOnOneBar or not changed)
        bool more = take(this, bottom, false)
        changed := changed or more
    if this.settings.extendLast and barstate.islast and this.pivots.size() > 0
        Pivot last = this.pivots.last()
        bool up = not last.isHigh
        float edge = up ? high : low
        chart.point to = chart.point.new(time, bar_index, edge)
        for i = 0 to length - 1
            float other = up ? high[i] : low[i]
            if up ? other > edge : other < edge
                edge := other
                to := chart.point.new(time[i], bar_index - i, edge)
        if na(this.extend)
            this.extend := Pivot.new(na, na, up, this.sumVol, last.end, to)
        this.extend.isHigh := up
        this.extend.start := last.end
        this.extend.end := to
        this.extend.vol := this.sumVol
        show(this.settings, this.extend)
        changed := true
    changed
`;
const VISIBLE_LIBRARY=`//@version=5
library("VisibleChart", overlay = true)
export barIsVisible() => time >= chart.left_visible_bar_time and time <= chart.right_visible_bar_time
export bars() =>
    var int count = 0
    if barIsVisible()
        count += 1
    count
export leftBarIndex() => ta.valuewhen(barIsVisible() and not nz(barIsVisible()[1]), bar_index, 0)
export rightBarIndex() => ta.valuewhen(barIsVisible(), bar_index, 0)
export highBarTime() =>
    var float top = na
    var int at = na
    if barIsVisible() and high >= nz(top, high)
        top := high
        at := time
    at
export lowBarTime() =>
    var float bottom = na
    var int at = na
    if barIsVisible() and low <= nz(bottom, low)
        bottom := low
        at := time
    at
export highBarIndex() =>
    var float top = na
    var int at = na
    if barIsVisible() and high >= nz(top, high)
        top := high
        at := bar_index
    at
export lowBarIndex() =>
    var float bottom = na
    var int at = na
    if barIsVisible() and low <= nz(bottom, low)
        bottom := low
        at := bar_index
    at
export high() =>
    var float top = na
    if barIsVisible() and high >= nz(top, high)
        top := high
    top
export low() =>
    var float bottom = na
    if barIsVisible() and low <= nz(bottom, low)
        bottom := low
    bottom
export open() =>
    var float first = na
    if time == chart.left_visible_bar_time
        first := open
    first
export close() =>
    var float last = na
    if barIsVisible()
        last := close
    last
export volume() =>
    var float total = 0.0
    if barIsVisible()
        total += nz(volume)
    total
export ohlcv() =>
    var float o = na
    var float h = na
    var float l = na
    var float c = na
    var float v = 0.0
    if barIsVisible()
        o := na(o) ? open : o
        h := math.max(nz(h, high), high)
        l := math.min(nz(l, low), low)
        c := close
        v += nz(volume)
    [o, h, l, c, v]
export chartXTimePct(series float pct) => chart.left_visible_bar_time + int((chart.right_visible_bar_time - chart.left_visible_bar_time) * pct / 100)
export chartYPct(series float pct) =>
    [o, h, l, c, v] = ohlcv()
    l + (h - l) * pct / 100
`;
const AVERAGES_LIBRARY=`//@version=5
library("ConditionalAverages")
export avgWhen(series float source, series bool condition) =>
    var float total = 0.0
    var int count = 0
    if condition and not na(source)
        total += source
        count += 1
    count > 0 ? total / count : na
export totalForTimeWhen(series float source, simple int ms, series bool condition = true, simple int minBars = 1) =>
    var array<float> kept = array.new_float()
    var array<int> times = array.new_int()
    var float total = 0.0
    if condition and not na(source)
        array.push(kept, source)
        array.push(times, time)
        total += source
    while array.size(kept) > minBars and array.size(kept) > 0 and time - array.get(times, 0) >= ms
        total -= array.shift(kept)
        array.shift(times)
    total
export avgWhenLast(series float source, series bool condition, simple int count) =>
    var array<float> kept = array.new_float()
    if condition
        array.push(kept, source)
        if array.size(kept) > count
            array.shift(kept)
    array.avg(kept)
export avgWhenInLast(series float source, series bool condition, simple int length) =>
    math.sum(condition ? nz(source) : 0.0, length) / math.sum(condition ? 1 : 0, length)
export avgSince(series float source, series bool condition) =>
    var float total = na
    var int count = 0
    if condition
        total := source
        count := 1
    else if not na(total)
        total += source
        count += 1
    count > 0 ? total / count : na
`;
const ALLTIME_LIBRARY=`//@version=5
library("AllTimeHighLow")
export hi(series float source = high) =>
    var float top = source
    top := math.max(nz(source, top), nz(top, source))
    top
export lo(series float source = low) =>
    var float bottom = source
    bottom := math.min(nz(source, bottom), nz(bottom, source))
    bottom
`;
const SERIES_LIBRARY=`//@version=5
library("getSeries")
export whenSince(series float src, series bool when, simple int length) =>
    var array<float> kept = array.new_float()
    if when
        array.push(kept, src)
        if array.size(kept) > length
            array.shift(kept)
    kept
export rollOnTimeWhen(series float src, simple int timeWindow, series bool cond = true, simple int minBars = 1) =>
    var array<float> kept = array.new_float()
    var array<int> times = array.new_int()
    if cond
        array.push(kept, src)
        array.push(times, time)
    while array.size(times) > minBars and time - array.first(times) >= timeWindow
        array.shift(times)
        array.shift(kept)
    kept
`;
const RATING_LIBRARY=`//@version=5
library("TechnicalRating")
side(series bool buy, series bool sell) => buy ? 1.0 : sell ? -1.0 : 0.0
against(series float ma) => na(ma) or na(close) ? na : ma == close ? 0.0 : ma < close ? 1.0 : -1.0
middle(int length) => math.avg(ta.lowest(length), ta.highest(length))
export calcRatingAll() =>
    array<float> m = array.new_float()
    float s10 = ta.sma(close, 10)
    float s20 = ta.sma(close, 20)
    float s30 = ta.sma(close, 30)
    float s50 = ta.sma(close, 50)
    float s100 = ta.sma(close, 100)
    float s200 = ta.sma(close, 200)
    float e10 = ta.ema(close, 10)
    float e20 = ta.ema(close, 20)
    float e30 = ta.ema(close, 30)
    float e50 = ta.ema(close, 50)
    float e100 = ta.ema(close, 100)
    float e200 = ta.ema(close, 200)
    float h9 = ta.hma(close, 9)
    float vw = ta.vwma(close, 20)
    float conversion = middle(9)
    float base = middle(26)
    float span1 = math.avg(conversion, base)[25]
    float span2 = middle(52)[25]
    array.push(m, against(s10))
    array.push(m, against(s20))
    array.push(m, against(s30))
    array.push(m, against(s50))
    array.push(m, against(s100))
    array.push(m, against(s200))
    array.push(m, against(e10))
    array.push(m, against(e20))
    array.push(m, against(e30))
    array.push(m, against(e50))
    array.push(m, against(e100))
    array.push(m, against(e200))
    array.push(m, against(h9))
    array.push(m, against(vw))
    bool cloudBuy = span1 > span2 and close > span1 and close > base and conversion > base
    bool cloudSell = span1 < span2 and close < span2 and close < base and conversion < base
    array.push(m, na(span1) or na(span2) ? na : side(cloudBuy, cloudSell))
    float mas = array.avg(m)
    array<float> o = array.new_float()
    float trend = ta.ema(close, 50)
    bool up = close > trend
    bool down = close < trend
    float rsi = ta.rsi(close, 14)
    float k = ta.sma(ta.stoch(close, high, low, 14), 3)
    float d = ta.sma(k, 3)
    float cci = ta.cci(close, 20)
    [plus, minus, adx] = ta.dmi(14, 14)
    float ao = ta.sma(hl2, 5) - ta.sma(hl2, 34)
    float mom = ta.mom(close, 10)
    [macdLine, signalLine, histLine] = ta.macd(close, 12, 26, 9)
    float rk = ta.sma(ta.stoch(rsi, rsi, rsi, 14), 3)
    float rd = ta.sma(rk, 3)
    float wr = ta.wpr(14)
    float power = ta.ema(close, 13)
    float bull = high - power
    float bear = low - power
    float bp = close - math.min(low, close[1])
    float tr1 = math.max(high, close[1]) - math.min(low, close[1])
    float uo = 100.0 * (4.0 * math.sum(bp, 7) / math.sum(tr1, 7) + 2.0 * math.sum(bp, 14) / math.sum(tr1, 14) + math.sum(bp, 28) / math.sum(tr1, 28)) / 7.0
    array.push(o, na(rsi[1]) ? na : side(rsi < 30 and rsi > rsi[1], rsi > 70 and rsi < rsi[1]))
    array.push(o, na(d[1]) ? na : side(k < 20 and d < 20 and k > d and k[1] < d[1], k > 80 and d > 80 and k < d and k[1] > d[1]))
    array.push(o, na(cci[1]) ? na : side(cci < -100 and cci > cci[1], cci > 100 and cci < cci[1]))
    array.push(o, na(adx) or na(plus[1]) ? na : side(adx > 20 and plus[1] < minus[1] and plus > minus, adx > 20 and plus[1] > minus[1] and plus < minus))
    array.push(o, na(ao[1]) ? na : side((ao > 0 and ao[1] <= 0) or (ao > 0 and ao[1] > 0 and ao > ao[1] and ao[2] > ao[1]), (ao < 0 and ao[1] >= 0) or (ao < 0 and ao[1] < 0 and ao < ao[1] and ao[2] < ao[1])))
    array.push(o, na(mom[1]) ? na : side(mom > mom[1], mom < mom[1]))
    array.push(o, na(signalLine) ? na : side(macdLine > signalLine, macdLine < signalLine))
    array.push(o, na(rd[1]) ? na : side(down and rk < 20 and rd < 20 and rk > rd and rk[1] < rd[1], up and rk > 80 and rd > 80 and rk < rd and rk[1] > rd[1]))
    array.push(o, na(wr[1]) ? na : side(wr < -80 and wr > wr[1], wr > -20 and wr < wr[1]))
    array.push(o, na(bear[1]) ? na : side(up and bear < 0 and bear > bear[1], down and bull > 0 and bull < bull[1]))
    array.push(o, na(uo) ? na : side(uo > 70, uo < 30))
    float others = array.avg(o)
    float total = na(mas) ? others : na(others) ? mas : (mas + others) / 2
    [total, others, mas]
export ratingStatus(series float ratingValue, simple float strongBound = 0.5, simple float weakBound = 0.1) =>
    ratingValue < -strongBound ? "Strong Sell" : ratingValue < -weakBound ? "Sell" : ratingValue > strongBound ? "Strong Buy" : ratingValue > weakBound ? "Buy" : "Neutral"
export countRising(series float plotValue) =>
    float size = math.abs(plotValue)
    var int count = 0
    count := size == 0 or na(size) ? 0 : size >= nz(size[1]) ? math.min(5, count + 1) : math.max(1, count - 1)
    count
`;
// PineCoders/Time, TradingView/RelativeValue and TradingView/ValueAtTime, written from their published descriptions (24 Dec 2026).
const TIME_LIBRARY=`//@version=5
library("Time")
export secondsSince(series bool cond, series bool resetCond = barstate.isnew) =>
    varip int began = na
    if not cond
        began := na
    else if na(began) or resetCond
        began := timenow
    na(began) ? 0 : int((timenow - began) / 1000)
export timeFrom(series string from, series int qty, series string units) =>
    int base = from == "close" ? time_close : from == "now" ? timenow : time
    int unit = switch units
        "chart" => timeframe.in_seconds() * 1000
        "seconds" => 1000
        "minutes" => 60000
        "hours" => 3600000
        "days" => 86400000
        => 0
    int months = units == "months" ? qty : units == "years" ? 12 * qty : 0
    units == "months" or units == "years" ? timestamp(syminfo.timezone, year(base), month(base) + months, dayofmonth(base), hour(base), minute(base), second(base)) : unit == 0 ? na : base + unit * qty
export formattedNoOfPeriods(series int ms, series string unit = na) =>
    float size = math.abs(ms)
    string u = not na(unit) ? unit : size >= 2628003000 ? "months" : size >= 604800000 ? "weeks" : size >= 86400000 ? "days" : size >= 3600000 ? "hours" : size >= 60000 ? "minutes" : "seconds"
    float one = switch u
        "seconds" => 1000
        "minutes" => 60000
        "hours" => 3600000
        "days" => 86400000
        "weeks" => 604800000
        "months" => 2628003000
        => na
    float count = ms / one
    na(count) ? "" : str.tostring(count, "#.##") + " " + (count < 2 ? str.replace(u, "s", "", u == "seconds" ? 1 : 0) : u)
export secondsToTfString(series int tfInSeconds, series float mult = 1.0) =>
    timeframe.from_seconds(int(tfInSeconds * mult))
export formattedTime(series int timeInMs, series string format = "HH:mm:ss") => str.format_time(timeInMs, format, syminfo.timezone)
export formattedDate(series int timeInMs, series string format = "yyyy-MM-dd") => str.format_time(timeInMs, format, syminfo.timezone)
export formattedDay(series int timeInMs, series string format = "EEEE") => str.format_time(timeInMs, format, syminfo.timezone)
`;
const RELATIVE_LIBRARY=`//@version=5
library("RelativeValue")
${SAME_TIME}export calcCumulativeSeries(series float source, series bool anchor, simple bool adjustRealtime = false) =>
    var float sum = 0.0
    sum := anchor ? nz(source) : sum + nz(source)
    sum
export averageAtTime(series float source, simple int length, series bool anchor, simple bool isCumulative = true) =>
    var int began = time
    if anchor
        began := time
    averageBySlot(source, length, anchor, began, isCumulative)
export averageAtTime(series float source, simple int length, simple string timeframe, simple bool isCumulative = true) =>
    averageBySlot(source, length, timeframe.change(timeframe), nz(time(timeframe), time), isCumulative)
`;
const AT_TIME_LIBRARY=`//@version=6
library("ValueAtTime")
export type Data
    array<int> times
    array<float> values
export getArrayFromString(series string str) =>
    array<string> out = array.new<string>()
    for part in str.split(str, ",")
        string clean = str.trim(part)
        if clean != ""
            out.push(clean)
    out
export periodToTimestamp(series string period, series int referenceTime = time) =>
    string p = str.upper(period)
    string unit = p == "YTD" ? p : str.substring(p, str.length(p) - 1)
    float typed = p == "YTD" ? 1 : str.tonumber(str.substring(p, 0, str.length(p) - 1))
    int n = na(typed) ? 1 : int(typed)
    int y = year(referenceTime, syminfo.timezone)
    int m = month(referenceTime, syminfo.timezone)
    int back = unit == "Y" ? 12 * n : unit == "M" ? n : 0
    switch
        unit == "D" => referenceTime - n * 86400000
        unit == "W" => referenceTime - n * 604800000
        unit == "YTD" => timestamp(syminfo.timezone, y, 1, 1, 0, 0, 0)
        back > 0 => timestamp(syminfo.timezone, y, m - back, dayofmonth(referenceTime, syminfo.timezone), hour(referenceTime, syminfo.timezone), minute(referenceTime, syminfo.timezone), second(referenceTime, syminfo.timezone))
        => int(na)
spanOf(int timeOffsetLimit, string timeframeLimit) =>
    int a = na(timeOffsetLimit) ? 0 : timeOffsetLimit
    int b = na(timeframeLimit) ? 0 : timeframe.in_seconds(timeframeLimit) * 1000
    na(timeOffsetLimit) and na(timeframeLimit) ? int(na) : math.max(a, b)
export collectData(series float source, simple int timeOffsetLimit = na, simple string timeframeLimit = na) =>
    var Data data = Data.new(array.new<int>(), array.new<float>())
    data.times.push(time)
    data.values.push(source)
    int span = spanOf(timeOffsetLimit, timeframeLimit)
    if not na(span)
        while data.times.size() > 2 and data.times.get(1) <= time - span
            data.times.shift()
            data.values.shift()
    data
closest(Data data, int target) =>
    float value = na
    int at = na
    if data.times.size() > 0 and not na(target)
        int i = math.max(0, data.times.binary_search_leftmost(target))
        if i + 1 < data.times.size() and math.abs(data.times.get(i + 1) - target) < math.abs(data.times.get(i) - target)
            i += 1
        value := data.values.get(i)
        at := data.times.get(i)
    [value, at]
export method valueAtTime(series Data data, series int timestamp) => closest(data, timestamp)
export valueAtTime(series float source, series int timestamp, simple int timeOffsetLimit = na, simple string timeframeLimit = na) =>
    [value, at] = closest(collectData(source, timeOffsetLimit, timeframeLimit), timestamp)
    [value, at, source]
export method valueAtTimeOffset(series Data data, series int timeOffset, series int referenceTime = time) => closest(data, referenceTime - timeOffset)
export valueAtTimeOffset(series float source, series int timeOffset, series int referenceTime = time, simple int timeOffsetLimit = na, simple string timeframeLimit = na) =>
    [value, at] = closest(collectData(source, timeOffsetLimit, timeframeLimit), referenceTime - timeOffset)
    [value, at, source]
export method valueAtPeriodOffset(series Data data, series string period, series int referenceTime = time) => closest(data, periodToTimestamp(period, referenceTime))
export valueAtPeriodOffset(series float source, series string period, series int referenceTime = time, simple int timeOffsetLimit = na, simple string timeframeLimit = na) =>
    [value, at] = closest(collectData(source, timeOffsetLimit, timeframeLimit), periodToTimestamp(period, referenceTime))
    [value, at, source]
many(Data data, array<int> targets) =>
    array<float> values = array.new<float>()
    array<int> times = array.new<int>()
    for target in targets
        [value, at] = closest(data, target)
        values.push(value)
        times.push(at)
    [values, times]
export getDataAtTimes(array<int> timestamps, series float source, simple int timeOffsetLimit = na, simple string timeframeLimit = na) =>
    [values, times] = many(collectData(source, timeOffsetLimit, timeframeLimit), timestamps)
    [values, times, source, syminfo.description]
export getDataAtTimeOffsets(array<int> timeOffsets, series float source, series int referenceTime = time, simple int timeOffsetLimit = na, simple string timeframeLimit = na) =>
    array<int> targets = array.new<int>()
    for offset in timeOffsets
        targets.push(referenceTime - offset)
    [values, times] = many(collectData(source, timeOffsetLimit, timeframeLimit), targets)
    [values, times, source, syminfo.description]
export getDataAtPeriodOffsets(array<string> periods, series float source, series int referenceTime = time, simple int timeOffsetLimit = na, simple string timeframeLimit = na) =>
    array<int> targets = array.new<int>()
    for period in periods
        targets.push(periodToTimestamp(period, referenceTime))
    [values, times] = many(collectData(source, timeOffsetLimit, timeframeLimit), targets)
    [values, times, source, syminfo.description]
`;
// More libraries many published scripts import (24 Dec 2026), each written from its published description, not from its code. A function whose
// description does not say what it works out is left out, and a script that reaches one is told so.
// TradingView/Strategy: exitPercent lost its `when` argument in version 5.
const strategyLibrary=old=>`//@version=6
library("Strategy")
baseOf(float from) => na(from) ? strategy.position_avg_price : from
export percentToPrice(series float percent, series float from = na) => baseOf(from) * percent / 100
export percentToTicks(series float percent, series float from = na) => baseOf(from) * percent / 100 / syminfo.mintick
export percentToCurrency(series float price, series float percent) => price * percent / 100 * syminfo.pointvalue
export percentProfit(series float exitPrice) => (exitPrice - strategy.position_avg_price) / strategy.position_avg_price * 100 * math.sign(strategy.position_size)
export priceToTicks(series float price) => price / syminfo.mintick
export ticksToPrice(series float ticks, series float from = na) => baseOf(from) + ticks * syminfo.mintick
export ticksToCurrency(series float ticks) => ticks * syminfo.mintick * syminfo.pointvalue
export ticksToStopLevel(series float ticks) => strategy.position_size == 0 ? float(na) : strategy.position_avg_price - math.sign(strategy.position_size) * ticks * syminfo.mintick
export ticksToTpLevel(series float ticks) => strategy.position_size == 0 ? float(na) : strategy.position_avg_price + math.sign(strategy.position_size) * ticks * syminfo.mintick
sizeFor(float distance, float riskPercent) => distance > 0 ? int(math.floor(strategy.equity * riskPercent / 100 / (distance * syminfo.pointvalue))) : int(na)
export calcPositionSizeByStopLossTicks(series float stopLossTicks, series float riskPercent) => sizeFor(stopLossTicks * syminfo.mintick, riskPercent)
export calcPositionSizeByStopLossPercent(series float stopLossPercent, series float riskPercent, series float entryPrice = close) => sizeFor(entryPrice * stopLossPercent / 100, riskPercent)
export exitPercent(series string id = "Exit", series float lossPercent, series float profitPercent, series float qty = na, series float qtyPercent = na, series string comment = na${old?', series bool when = true':''}, series string alertMessage = na) =>
    if ${old?'when':'true'}
        strategy.exit(id, loss = percentToTicks(lossPercent), profit = percentToTicks(profitPercent), qty = qty, qty_percent = na(qtyPercent) ? 100 : qtyPercent, comment = comment, alert_message = alertMessage)
${old?`export exitTicks(series string id = "Exit", series float lossTicks, series float profitTicks, series float qty = na, series float qtyPercent = na, series string comment = na, series bool when = true, series string alertMessage = na) =>
    if when
        strategy.exit(id, loss = lossTicks, profit = profitTicks, qty = qty, qty_percent = na(qtyPercent) ? 100 : qtyPercent, comment = comment, alert_message = alertMessage)
`:''}export closeAllAtEndOfSession(series string comment = na, series string alertMessage = na) =>
    if session.islastbar and barstate.isconfirmed
        strategy.close_all(comment = comment, alert_message = alertMessage, immediately = true)
export closeAtEndOfSession(series string entryId, series string comment = na, series string alertMessage = na) =>
    if session.islastbar and barstate.isconfirmed
        strategy.close(entryId, comment = comment, alert_message = alertMessage, immediately = true)
monthlyReturns() =>
    var array<float> list = array.new<float>()
    var float start = strategy.initial_capital
    if timeframe.change("1M") and bar_index > 0
        list.push((strategy.equity[1] / start - 1) * 100)
        start := strategy.equity[1]
    list
export sharpeRatio(simple float interestRate = 2.0, series bool forceCalc = false) =>
    array<float> list = monthlyReturns()
    var float out = na
    if (forceCalc or barstate.islast) and list.size() > 1
        out := (list.avg() - interestRate / 12) / list.stdev()
    out
export sortinoRatio(simple float interestRate = 2.0, series bool forceCalc = false) =>
    array<float> list = monthlyReturns()
    var float out = na
    if (forceCalc or barstate.islast) and list.size() > 1
        float bad = 0.0
        for r in list
            bad += math.pow(math.min(0, r - interestRate / 12), 2)
        out := bad > 0 ? (list.avg() - interestRate / 12) / math.sqrt(bad / list.size()) : na
    out
`;
const RISK_LIBRARY=`//@version=6
library("RiskMetrics")
grown(float change, bool fresh) =>
    var float total = 1.0
    float ended = total
    total := (fresh ? 1.0 : total) * (1 + nz(change) / 100)
    (ended - 1) * 100
export getPeriodicReturns(series float percentChange, simple int maxPeriods) =>
    var array<float> list = array.new<float>()
    bool fresh = timeframe.change("1M") and bar_index > 0
    float done = grown(percentChange, fresh)
    if fresh
        list.push(done)
        if list.size() > maxPeriods
            list.shift()
    list
export getPeriodicReturns(series float percentChange, series float benchmark, simple int maxPeriods) =>
    var array<float> list = array.new<float>()
    bool fresh = timeframe.change("1M") and bar_index > 0
    float done = grown(percentChange, fresh)
    float other = grown(benchmark, fresh)
    if fresh
        list.push(done - other)
        if list.size() > maxPeriods
            list.shift()
    list
export method sharpeRatio(array<float> returnsArray, series float annualBenchmark, series bool forceCalc = false, simple int periodsPerYear = na) =>
    var float out = na
    if (forceCalc or barstate.islast) and returnsArray.size() > 1
        out := (returnsArray.avg() - annualBenchmark / nz(periodsPerYear, 12)) / returnsArray.stdev()
    out
export method sortinoRatio(array<float> returnsArray, series float annualBenchmark, series bool forceCalc = false, simple int periodsPerYear = na) =>
    var float out = na
    if (forceCalc or barstate.islast) and returnsArray.size() > 1
        float free = annualBenchmark / nz(periodsPerYear, 12)
        float bad = 0.0
        for r in returnsArray
            bad += math.pow(math.min(0, r - free), 2)
        out := bad > 0 ? (returnsArray.avg() - free) / math.sqrt(bad / returnsArray.size()) : na
    out
`;
// The four kernels are the textbook ones; the candles used are the latest one back to _startAtBar + 1.
const KERNEL_LIBRARY=`//@version=6
library("KernelFunctions")
bell(float i, float len) => math.exp(-i * i / (2 * len * len))
wave(float i, float len, float period) => math.exp(-2 * math.pow(math.sin(math.pi * i / period), 2) / (len * len))
export rationalQuadratic(series float _src, simple int _lookback, simple float _relativeWeight, simple int _startAtBar) =>
    float top = 0.0
    float weight = 0.0
    for i = 0 to _startAtBar + 1
        float w = math.pow(1 + i * i / (2.0 * _relativeWeight * _lookback * _lookback), -_relativeWeight)
        top += _src[i] * w
        weight += w
    top / weight
export gaussian(series float _src, simple int _lookback, simple int _startAtBar) =>
    float top = 0.0
    float weight = 0.0
    for i = 0 to _startAtBar + 1
        float w = bell(i, _lookback)
        top += _src[i] * w
        weight += w
    top / weight
export periodic(series float _src, simple int _lookback, simple int _period, simple int _startAtBar) =>
    float top = 0.0
    float weight = 0.0
    for i = 0 to _startAtBar + 1
        float w = wave(i, _lookback, _period)
        top += _src[i] * w
        weight += w
    top / weight
export locallyPeriodic(series float _src, simple int _lookback, simple int _period, simple int _startAtBar) =>
    float top = 0.0
    float weight = 0.0
    for i = 0 to _startAtBar + 1
        float w = wave(i, _lookback, _period) * bell(i, _lookback)
        top += _src[i] * w
        weight += w
    top / weight
`;
const LEARNING_LIBRARY=`//@version=6
library("MLExtensions")
export rescale(series float src, series float oldMin, series float oldMax, series float newMin, series float newMax) =>
    newMin + (newMax - newMin) * (src - oldMin) / math.max(oldMax - oldMin, 1e-10)
export normalize(series float src, series float min, series float max) =>
    var float low1 = 1e10
    var float high1 = -1e10
    low1 := math.min(nz(src, low1), low1)
    high1 := math.max(nz(src, high1), high1)
    min + (max - min) * (src - low1) / math.max(high1 - low1, 1e-10)
export tanh(series float src) => 1 - 2 / (math.exp(2 * src) + 1)
export normalizeDeriv(series float src, simple int quadraticMeanLength) =>
    src / math.sqrt(math.sum(src * src, quadraticMeanLength) / quadraticMeanLength)
export n_rsi(series float src, simple int n1, simple int n2) => rescale(ta.ema(ta.rsi(src, n1), n2), 0, 100, 0, 1)
export n_cci(series float src, simple int n1, simple int n2) => normalize(ta.ema(ta.cci(src, n1), n2), 0, 1)
export n_wt(series float src, simple int n1 = 10, simple int n2 = 11) =>
    float mid = ta.ema(src, n1)
    float spread = ta.ema(math.abs(src - mid), n1)
    float fast = ta.ema((src - mid) / (0.015 * spread), n2)
    normalize(fast - ta.sma(fast, 4), 0, 1)
trend(float h, float l, float c, int len) =>
    float range1 = ta.rma(math.max(h - l, math.abs(h - nz(c[1])), math.abs(l - nz(c[1]))), len)
    float up = h - nz(h[1])
    float dn = nz(l[1]) - l
    float plus = 100 * ta.rma(up > dn ? math.max(up, 0) : 0, len) / range1
    float minus = 100 * ta.rma(dn > up ? math.max(dn, 0) : 0, len) / range1
    ta.rma(100 * math.abs(plus - minus) / (plus + minus), len)
export n_adx(series float highSrc, series float lowSrc, series float closeSrc, simple int n1) => rescale(trend(highSrc, lowSrc, closeSrc, n1), 0, 100, 0, 1)
export filter_adx(series float src, simple int length, series int adxThreshold, series bool useAdxFilter) =>
    float strength = trend(high, low, src, length)
    useAdxFilter ? strength > adxThreshold : true
export filter_volatility(simple int minLength, simple int maxLength, series bool useVolatilityFilter) =>
    float recent = ta.atr(minLength)
    float usual = ta.atr(maxLength)
    useVolatilityFilter ? recent > usual : true
export regime_filter(series float src, series float threshold, series bool useRegimeFilter) =>
    // a line that follows the price faster the more it moves against its range; the filter passes while its slope is not far below usual
    float drift = 0.0
    drift := 0.2 * (src - nz(src[1], src)) + 0.8 * nz(drift[1])
    float span = 0.0
    span := 0.1 * (high - low) + 0.8 * nz(span[1])
    float ratio = span == 0 ? 0.0 : math.abs(drift / span)
    float gain = (-math.pow(ratio, 2) + math.sqrt(math.pow(ratio, 4) + 16 * math.pow(ratio, 2))) / 8
    float line = src
    line := gain * src + (1 - gain) * nz(line[1], src)
    float slope = math.abs(line - nz(line[1], line))
    float usual = ta.ema(slope, 200)
    useRegimeFilter ? (slope - usual) / usual >= threshold : true
`;
const ZEN_LIBRARY=`//@version=6
library("ZenLibrary")
export getDecimals() => int(math.round(-math.log10(syminfo.mintick) + 0.499))
export truncate(series float number, series int decimalPlaces = 2) =>
    float k = math.pow(10, decimalPlaces)
    int(number * k) / k
export getPipSize(simple int multiplier = 1) =>
    syminfo.mintick * (multiplier == 1 and (syminfo.type == "forex" or syminfo.type == "crypto" or syminfo.type == "cfd") ? 10 : multiplier)
export toWhole(series float number) => number / getPipSize()
export toPips(series float number) => number * getPipSize()
export getPctChange(series float value1, series float value2, series int lookback) => (value1 - value2[lookback]) / value2[lookback] * 100
export random(series float minRange = 0, series float maxRange = 1) => math.random(minRange, maxRange)
export bullFib(series float priceLow, series float priceHigh, series float fibRatio = 0.382) => (priceLow - priceHigh) * fibRatio + priceHigh
export bearFib(series float priceLow, series float priceHigh, series float fibRatio = 0.382) => (priceHigh - priceLow) * fibRatio + priceLow
export getMA(simple int length, simple string maType) =>
    switch str.upper(maType)
        "EMA" => ta.ema(close, length)
        "SMA" => ta.sma(close, length)
        "HMA" => ta.hma(close, length)
        "WMA" => ta.wma(close, length)
        "VWMA" => ta.vwma(close, length)
        "RMA" => ta.rma(close, length)
        => float(na)
export barsAboveMA(series int lookback, series float ma) =>
    int n = 0
    for i = 1 to lookback
        n += close[i] > ma[i] ? 1 : 0
    n
export barsBelowMA(series int lookback, series float ma) =>
    int n = 0
    for i = 1 to lookback
        n += close[i] < ma[i] ? 1 : 0
    n
export barsCrossedMA(series int lookback, series float ma) =>
    int n = 0
    for i = 1 to lookback
        n += open[i] > ma[i] and close[i] < ma[i] or open[i] < ma[i] and close[i] > ma[i] ? 1 : 0
    n
export getPullbackBarCount(series int lookback, series int direction) =>
    int n = 0
    for i = 1 to lookback
        n += direction == 1 and close[i] > open[i] or direction == -1 and close[i] < open[i] ? 1 : 0
    n
export getBodySize() => math.abs(close - open) / syminfo.mintick
export getTopWickSize() => (high - math.max(open, close)) / syminfo.mintick
export getBottomWickSize() => (math.min(open, close) - low) / syminfo.mintick
export getBodyPercent() => high == low ? 0.0 : math.abs(open - close) / (high - low)
export isHammer(series float fib = 0.382, series bool colorMatch = false) =>
    math.min(open, close) >= high - (high - low) * fib and (not colorMatch or close > open)
export isStar(series float fib = 0.382, series bool colorMatch = false) =>
    math.max(open, close) <= low + (high - low) * fib and (not colorMatch or close < open)
export isDoji(series float wickSize = 2, series float bodySize = 0.05) =>
    float top = high - math.max(open, close)
    float bottom = math.min(open, close) - low
    top <= bottom * wickSize and bottom <= top * wickSize and math.abs(close - open) <= (high - low) * bodySize
export isBullishEC(series float allowance = 0, series float rejectionWickSize = 0, series bool engulfWick = false) =>
    float body = close - open
    close[1] <= open[1] and close >= open[1] and open <= close[1] + allowance * syminfo.mintick and (rejectionWickSize == 0 or high - close < body * rejectionWickSize) and (not engulfWick or close > high[1])
export isBearishEC(series float allowance = 0, series float rejectionWickSize = 0, series bool engulfWick = false) =>
    float body = open - close
    close[1] >= open[1] and close <= open[1] and open >= close[1] - allowance * syminfo.mintick and (rejectionWickSize == 0 or close - low < body * rejectionWickSize) and (not engulfWick or close < low[1])
export isInsideBar() => high < high[1] and low > low[1]
export isOutsideBar() => high > high[1] and low < low[1]
export barInSession(simple string sess, simple bool useFilter = true) => not useFilter or not na(time(timeframe.period, sess))
export barOutSession(simple string sess, simple bool useFilter = true) => not useFilter or na(time(timeframe.period, sess))
export dateFilter(series int startTime, series int endTime) => time >= startTime and time <= endTime
export dayFilter(series bool monday, series bool tuesday, series bool wednesday, series bool thursday, series bool friday, series bool saturday, series bool sunday) =>
    switch dayofweek
        dayofweek.monday => monday
        dayofweek.tuesday => tuesday
        dayofweek.wednesday => wednesday
        dayofweek.thursday => thursday
        dayofweek.friday => friday
        dayofweek.saturday => saturday
        => sunday
export atrFilter(series float atrValue, series float maxSize) => high - low <= atrValue * maxSize
export fillCell(series table tableID, series int column, series int row, series string title, series string value, series color bgcolor, series color txtcolor) =>
    table.cell(tableID, column, row, title + "\\n" + value, bgcolor = bgcolor, text_color = txtcolor)
export tradeCount() => strategy.closedtrades
export isLong() => strategy.position_size > 0
export isShort() => strategy.position_size < 0
export isFlat() => strategy.position_size == 0
export wonTrade() => strategy.wintrades > nz(strategy.wintrades[1])
export lostTrade() => strategy.losstrades > nz(strategy.losstrades[1])
export maxDrawdownRealized() =>
    var float peak = 0.0
    var float worst = 0.0
    peak := math.max(peak, strategy.netprofit)
    worst := math.max(worst, peak - strategy.netprofit)
    worst
tally(int side, int result, float ticks) =>
    var int n = 0
    var int seen = 0
    while seen < strategy.closedtrades
        float size = strategy.closedtrades.size(seen)
        float gain = strategy.closedtrades.profit(seen)
        bool even = math.abs(strategy.closedtrades.exit_price(seen) - strategy.closedtrades.entry_price(seen)) <= ticks * syminfo.mintick
        if (side == 0 or math.sign(size) == side) and (result == 0 or result == 1 and gain > 0 or result == -1 and gain < 0 or result == 2 and even)
            n += 1
        seen += 1
    n
export longWinCount() => tally(1, 1, 0)
export shortWinCount() => tally(-1, 1, 0)
export longLossCount() => tally(1, -1, 0)
export shortLossCount() => tally(-1, -1, 0)
export longCount() => tally(1, 0, 0)
export shortCount() => tally(-1, 0, 0)
export breakEvenCount(simple float allowanceTicks = 0) => tally(0, 2, allowanceTicks)
share(int part, int all1) => all1 > 0 ? part / float(all1) * 100 : 0.0
export longWinPercent() => share(tally(1, 1, 0), tally(1, 0, 0))
export shortWinPercent() => share(tally(-1, 1, 0), tally(-1, 0, 0))
export breakEvenPercent(simple float allowanceTicks = 0) => share(tally(0, 2, allowanceTicks), strategy.closedtrades)
export averageRR() => strategy.grossprofit / strategy.wintrades / (strategy.grossloss / strategy.losstrades)
export totalPipReturn() =>
    var float pips = 0.0
    var int seen = 0
    while seen < strategy.closedtrades
        pips += (strategy.closedtrades.exit_price(seen) - strategy.closedtrades.entry_price(seen)) * math.sign(strategy.closedtrades.size(seen))
        seen += 1
    toWhole(pips)
export unitsToLots(series float units) => units / 100000
`;
const STRINGS_LIBRARY=`//@version=6
library("Strings")
placeOf(string str, string separator, int occurrence) =>
    int from = 0
    int at = -1
    for i = 0 to occurrence
        int next = str.pos(str.substring(str, from), separator)
        if na(next)
            at := -1
            break
        at := from + next
        from := at + str.length(separator)
    at
export leftOf(series string str, series string separator, series int occurrence = 0) =>
    int at = placeOf(str, separator, occurrence)
    at < 0 ? "" : str.substring(str, 0, at)
export rightOf(series string str, series string separator, series int occurrence = 0) =>
    int at = placeOf(str, separator, occurrence)
    at < 0 ? "" : str.substring(str, at + str.length(separator))
`;
// The plain and Heikin-Ashi prices. The "better" Heikin-Ashi ones (hab…) rest on averages the description does not define.
const SOURCES_LIBRARY=`//@version=6
library("loxxexpandedsourcetypes")
leaning(float c, float o, float h, float l) => c > o ? (h + c) / 2 : (l + c) / 2
extreme(float c, float o, float h, float l) => c > o ? h : c < o ? l : c
export rclose() => close
export ropen() => open
export rhigh() => high
export rlow() => low
export rmedian() => hl2
export rtypical() => hlc3
export rweighted() => hlcc4
export raverage() => ohlc4
export ravemedbody() => (open + close) / 2
export rtrendb() => leaning(close, open, high, low)
export rtrendbext() => extreme(close, open, high, low)
export haclose(series float haclose) => haclose
export haopen(series float haopen) => haopen
export hahigh(series float hahigh) => hahigh
export halow(series float halow) => halow
export hamedian(series float hamedian) => hamedian
export hatypical(series float hatypical) => hatypical
export haweighted(series float haweighted) => haweighted
export haaverage(series float haweighted) => haweighted
export haavemedbody(series float haclose, series float haopen) => (haclose + haopen) / 2
export hatrendb(series float haclose, series float haopen, series float hahigh, series float halow) => leaning(haclose, haopen, hahigh, halow)
export hatrendbext(series float haclose, series float haopen, series float hahigh, series float halow) => extreme(haclose, haopen, hahigh, halow)
`;
// PineCoders/lower_tf: versions 1 and 2 have eight choices, version 3 ten, version 4 on ten with timeframes in seconds.
const lowerLibrary=version=>`//@version=6
library("lower_tf")
near(float seconds) => timeframe.from_seconds(int(math.max(${version<4?60:1}, math.round(seconds))))
aroundTheClock() => syminfo.type == "forex" or syminfo.type == "crypto" or syminfo.type == "cfd"
${version<4?`less(int s) => s < 3600 ? "1" : s < 86400 ? "15" : s < 604800 ? "120" : "1D"
more(int s) => s < 86400 ? "1" : s < 604800 ? "30" : "60"
very(int s) => "2"
most(int s) => "1"`:`less(int s) =>
    bool all1 = aroundTheClock()
    s <= 60 ? "5S" : s <= 120 ? "10S" : s <= 180 ? "15S" : s <= 300 ? "30S" : s <= 900 ? "1" : s <= 3600 ? "3" : s < 7200 ? "5" : s < 14400 ? "15" : s < 21600 ? "30" : s < 43200 ? (all1 ? "60" : "30") : s < 86400 ? (all1 ? "120" : "30") : s < 604800 ? (all1 ? "720" : "120") : "1D"
more(int s) =>
    bool all1 = aroundTheClock()
    s <= 60 ? "1S" : s <= 120 ? "5S" : s <= 180 ? "10S" : s <= 300 ? "15S" : s <= 900 ? "30S" : s <= 3600 ? "1" : s < 7200 ? "2" : s < 14400 ? "3" : s < 21600 ? "5" : s < 43200 ? (all1 ? "10" : "5") : s < 86400 ? (all1 ? "15" : "5") : s < 604800 ? (all1 ? "120" : "30") : "720"
very(int s) =>
    bool all1 = aroundTheClock()
    s <= 3600 ? "5S" : s <= 7200 ? "15S" : s <= 14400 ? "30S" : s <= 43200 ? (all1 ? "1" : "30S") : s < 86400 ? (all1 ? "2" : "1") : s < 604800 ? (all1 ? "15" : "5") : (all1 ? "60" : "30")
most(int s) =>
    bool all1 = aroundTheClock()
    s <= 3600 ? "1S" : s <= 7200 ? "5S" : s <= 14400 ? "15S" : s <= 43200 ? (all1 ? "30S" : "15S") : s < 86400 ? (all1 ? "1" : "30S") : s < 604800 ? (all1 ? "10" : "3") : (all1 ? "30" : "15")`}
export ltf(series string userSelection, ${Array.from({length:version<3?8:10},(_,i)=>'simple string choice'+(i+1)).join(', ')}) =>
    int s = timeframe.in_seconds()
    switch userSelection
        choice1 => near(s / 4)
        choice2 => less(s)
        choice3 => more(s)
${version<3?'        choice4 => most(s)':'        choice4 => very(s)\n        choice5 => most(s)'}
${[12,24,50,100].concat(version<3?[]:[250]).map((n,i)=>`        choice${i+(version<3?5:6)} => near(s / ${n}.0)`).join('\n')}
        => string(na)
export ltfStats(array<float> intrabarValues) =>
    int inside = intrabarValues.size()
    var int covered = 0
    var int total = 0
    covered += inside > 0 ? 1 : 0
    total += inside
    [inside, covered, covered > 0 ? total / float(covered) : float(na)]
`;
// Looked up with the version first ('TradingView/Strategy/3'), then without
// The first versions of RicardoSantos/DebugConsole kept a table and a plain list of texts; the published code is a later one with a type of its own.
const CONSOLE_LIBRARY=`//@version=5
library("DebugConsole")
export init(int _size = 20) =>
    table _t = table.new(position.bottom_right, 1, 1, bgcolor = #000000, frame_color = #787b86, frame_width = 1)
    array<string> _q = array.new<string>(_size, '')
    [_t, _q]
export queue(array<string> _q, string _new_line) =>
    array.push(_q, _new_line)
    if array.size(_q) > 0
        array.shift(_q)
export queue_one(array<string> _q, string _new_line) =>
    if barstate.isfirst
        array.push(_q, _new_line)
        array.shift(_q)
export queue_one_intrabar(array<string> _q, string _new_line) =>
    if barstate.islast
        array.push(_q, _new_line)
        array.shift(_q)
export update(table _t, array<string> _q) =>
    if barstate.islast
        table.cell(_t, 0, 0, array.join(_q, '\\n'), text_color = #b2b5be, text_halign = text.align_left, text_size = size.small)
`;
// Libraries whose source is not here: our own code, written from what scripts pass to them and read back.
const ENHANCED_LIBRARY=`//@version=5
library("enhanced_ta")
export ma(float source, simple string maType, simple int length) =>
    switch maType
        "ema" => ta.ema(source, length)
        "hma" => ta.hma(source, length)
        "rma" => ta.rma(source, length)
        "wma" => ta.wma(source, length)
        "vwma" => ta.vwma(source, length)
        "swma" => ta.swma(source)
        "linreg" => ta.linreg(source, length, 0)
        "median" => ta.median(source, length)
        "mom" => ta.mom(source, length)
        "high" => ta.highest(source, length)
        "low" => ta.lowest(source, length)
        "medianHigh" => ta.median(ta.highest(source, length), length)
        "medianLow" => ta.median(ta.lowest(source, length), length)
        "percentrank" => ta.percentrank(source, length)
        => ta.sma(source, length)
held(float value, bool move, bool sticky) =>
    var float kept = na
    kept := not sticky or move or na(kept) ? value : kept
    kept
export atr(simple string maType, simple int length) => ma(ta.tr(true), maType, length)
export atrpercent(simple string maType, simple int length) => 100 * atr(maType, length) / close
export bb(float source = close, simple string maType = "sma", simple int length = 20, float multiplier = 2.0, simple bool sticky = false) =>
    float middle = ma(source, maType, length)
    float wide = multiplier * ta.stdev(source, length)
    bool move = ta.crossover(high, nz(middle[1] + wide[1], high)) or ta.crossunder(low, nz(middle[1] - wide[1], low)) or high > middle + wide or low < middle - wide
    [held(middle, move, sticky), held(middle + wide, move, sticky), held(middle - wide, move, sticky)]
export bbw(float source = close, simple string maType = "sma", simple int length = 20, float multiplier = 2.0, simple bool sticky = false) =>
    [m, u, l] = bb(source, maType, length, multiplier, sticky)
    (u - l) * 100 / m
export bpercentb(float source = close, simple string maType = "sma", simple int length = 20, float multiplier = 2.0, simple bool sticky = false) =>
    [m, u, l] = bb(source, maType, length, multiplier, sticky)
    100 * (source - l) / (u - l)
export kc(float source = close, simple string maType = "ema", simple int length = 20, float multiplier = 2.0, simple bool useTrueRange = true, simple bool sticky = false) =>
    float middle = ma(source, maType, length)
    float wide = multiplier * ma(useTrueRange ? ta.tr(true) : high - low, maType, length)
    bool move = high > middle + wide or low < middle - wide
    [held(middle, move, sticky), held(middle + wide, move, sticky), held(middle - wide, move, sticky)]
export kcw(float source = close, simple string maType = "ema", simple int length = 20, float multiplier = 2.0, simple bool useTrueRange = true, simple bool sticky = false) =>
    [m, u, l] = kc(source, maType, length, multiplier, useTrueRange, sticky)
    (u - l) * 100 / m
export kpercentk(float source = close, simple string maType = "ema", simple int length = 20, float multiplier = 2.0, simple bool useTrueRange = true, simple bool sticky = false) =>
    [m, u, l] = kc(source, maType, length, multiplier, useTrueRange, sticky)
    100 * (source - l) / (u - l)
export dc(simple int length = 20, simple bool useAlternateSource = false, float alternateSource = close, simple bool sticky = false) =>
    float u = ta.highest(useAlternateSource ? alternateSource : high, length)
    float l = ta.lowest(useAlternateSource ? alternateSource : low, length)
    bool move = high >= u or low <= l
    float hu = held(u, move, sticky)
    float hl = held(l, move, sticky)
    [(hu + hl) / 2, hu, hl]
export dcw(simple int length = 20, simple bool useAlternateSource = false, float alternateSource = close, simple bool sticky = false) =>
    [m, u, l] = dc(length, useAlternateSource, alternateSource, sticky)
    (u - l) * 100 / m
export dpercentd(simple int length = 20, simple bool useAlternateSource = false, float alternateSource = close, simple bool sticky = false) =>
    [m, u, l] = dc(length, useAlternateSource, alternateSource, sticky)
    100 * ((useAlternateSource ? alternateSource : close) - l) / (u - l)
export oscillatorRange(float source, simple string method = "highlow", simple int highlowLength = 50, simple int length = 14, simple bool sticky = false) =>
    float u = ta.highest(source, highlowLength)
    float l = ta.lowest(source, highlowLength)
    float over = method == "highlow" ? u - (u - l) * 0.2 : ma(u, method, length)
    float under = method == "highlow" ? l + (u - l) * 0.2 : ma(l, method, length)
    bool move = source > over or source < under
    [held(over, move, sticky), held(under, move, sticky)]
export oscillator(simple string type = "rsi", simple int length = 14, simple int shortLength = 13, simple int longLength = 25, float source = close, float highSource = high, float lowSource = low, simple string method = "highlow", simple int highlowLength = 50, simple bool sticky = false) =>
    float osc = switch type
        "cci" => ta.cci(source, length)
        "cmo" => ta.cmo(source, length)
        "cog" => ta.cog(source, length)
        "mfi" => ta.mfi(source, length)
        "roc" => ta.roc(source, length)
        "stoch" => ta.stoch(source, highSource, lowSource, length)
        "tsi" => ta.tsi(source, shortLength, longLength)
        "wpr" => ta.wpr(length)
        "bop" => ta.sma((close - open) / (high - low), length)
        => ta.rsi(source, length)
    [over, under] = oscillatorRange(osc, method, highlowLength, length, sticky)
    [osc, over, under]
export multibands(simple string bandType = "bb", float source = close, simple string maType = "sma", simple int length = 60, simple bool useTrueRange = false, simple bool sticky = false, simple int numberOfBands = 7, simple float multiplierStart = 0.5, simple float multiplierStep = 0.5) =>
    float middle = ma(source, maType, length)
    float unit = bandType == "kc" ? ma(useTrueRange ? ta.tr(true) : high - low, maType, length) : ta.stdev(source, length)
    array<float> bands = array.new<float>()
    for i = numberOfBands - 1 to 0
        array.push(bands, middle + unit * (multiplierStart + i * multiplierStep))
    array.push(bands, middle)
    for i = 0 to numberOfBands - 1
        array.push(bands, middle - unit * (multiplierStart + i * multiplierStep))
    bands
`;
const LISTS_LIBRARY=`//@version=5
library("arraymethods")
export method push(array<int> this, int item, int maxItems) =>
    this.push(item)
    while this.size() > maxItems
        int gone = this.shift()
        gone := na
    this
export method unshift(array<int> this, int item, int maxItems) =>
    this.unshift(item)
    while this.size() > maxItems
        int gone = this.pop()
        gone := na
    this
export method flush(array<int> this) =>
    this.clear()
    this
export method push(array<float> this, float item, int maxItems) =>
    this.push(item)
    while this.size() > maxItems
        float gone = this.shift()
        gone := na
    this
export method unshift(array<float> this, float item, int maxItems) =>
    this.unshift(item)
    while this.size() > maxItems
        float gone = this.pop()
        gone := na
    this
export method flush(array<float> this) =>
    this.clear()
    this
export method push(array<bool> this, bool item, int maxItems) =>
    this.push(item)
    while this.size() > maxItems
        bool gone = this.shift()
        gone := na
    this
export method unshift(array<bool> this, bool item, int maxItems) =>
    this.unshift(item)
    while this.size() > maxItems
        bool gone = this.pop()
        gone := na
    this
export method flush(array<bool> this) =>
    this.clear()
    this
export method push(array<string> this, string item, int maxItems) =>
    this.push(item)
    while this.size() > maxItems
        string gone = this.shift()
        gone := na
    this
export method unshift(array<string> this, string item, int maxItems) =>
    this.unshift(item)
    while this.size() > maxItems
        string gone = this.pop()
        gone := na
    this
export method flush(array<string> this) =>
    this.clear()
    this
export method push(array<color> this, color item, int maxItems) =>
    this.push(item)
    while this.size() > maxItems
        color gone = this.shift()
        gone := na
    this
export method unshift(array<color> this, color item, int maxItems) =>
    this.unshift(item)
    while this.size() > maxItems
        color gone = this.pop()
        gone := na
    this
export method flush(array<color> this) =>
    this.clear()
    this
export method push(array<line> this, line item, int maxItems) =>
    this.push(item)
    while this.size() > maxItems
        line gone = this.shift()
        gone.delete()
    this
export method unshift(array<line> this, line item, int maxItems) =>
    this.unshift(item)
    while this.size() > maxItems
        line gone = this.pop()
        gone.delete()
    this
export method flush(array<line> this) =>
    for item in this
        item.delete()
    this.clear()
    this
export method push(array<label> this, label item, int maxItems) =>
    this.push(item)
    while this.size() > maxItems
        label gone = this.shift()
        gone.delete()
    this
export method unshift(array<label> this, label item, int maxItems) =>
    this.unshift(item)
    while this.size() > maxItems
        label gone = this.pop()
        gone.delete()
    this
export method flush(array<label> this) =>
    for item in this
        item.delete()
    this.clear()
    this
export method push(array<box> this, box item, int maxItems) =>
    this.push(item)
    while this.size() > maxItems
        box gone = this.shift()
        gone.delete()
    this
export method unshift(array<box> this, box item, int maxItems) =>
    this.unshift(item)
    while this.size() > maxItems
        box gone = this.pop()
        gone.delete()
    this
export method flush(array<box> this) =>
    for item in this
        item.delete()
    this.clear()
    this
export method push(array<linefill> this, linefill item, int maxItems) =>
    this.push(item)
    while this.size() > maxItems
        linefill gone = this.shift()
        gone.delete()
    this
export method unshift(array<linefill> this, linefill item, int maxItems) =>
    this.unshift(item)
    while this.size() > maxItems
        linefill gone = this.pop()
        gone.delete()
    this
export method flush(array<linefill> this) =>
    for item in this
        item.delete()
    this.clear()
    this
export method push(array<table> this, table item, int maxItems) =>
    this.push(item)
    while this.size() > maxItems
        table gone = this.shift()
        gone.delete()
    this
export method unshift(array<table> this, table item, int maxItems) =>
    this.unshift(item)
    while this.size() > maxItems
        table gone = this.pop()
        gone.delete()
    this
export method flush(array<table> this) =>
    for item in this
        item.delete()
    this.clear()
    this
`;
const ROWS_LIBRARY=`//@version=5
library("_matrix")
export method clear(matrix<int> id) =>
    while id.rows() > 0
        id.remove_row(0)
    id
export method push(matrix<int> id, array<int> arr, int maxItems = 0) =>
    id.add_row(id.rows(), arr)
    while maxItems > 0 and id.rows() > maxItems
        id.remove_row(0)
    id
export method unshift(matrix<int> id, array<int> arr, int maxItems = 0) =>
    id.add_row(0, arr)
    while maxItems > 0 and id.rows() > maxItems
        id.remove_row(id.rows() - 1)
    id
export method pop(matrix<int> id) => id.remove_row(id.rows() - 1)
export method shift(matrix<int> id) => id.remove_row(0)
export method clear(matrix<float> id) =>
    while id.rows() > 0
        id.remove_row(0)
    id
export method push(matrix<float> id, array<float> arr, int maxItems = 0) =>
    id.add_row(id.rows(), arr)
    while maxItems > 0 and id.rows() > maxItems
        id.remove_row(0)
    id
export method unshift(matrix<float> id, array<float> arr, int maxItems = 0) =>
    id.add_row(0, arr)
    while maxItems > 0 and id.rows() > maxItems
        id.remove_row(id.rows() - 1)
    id
export method pop(matrix<float> id) => id.remove_row(id.rows() - 1)
export method shift(matrix<float> id) => id.remove_row(0)
export method clear(matrix<bool> id) =>
    while id.rows() > 0
        id.remove_row(0)
    id
export method push(matrix<bool> id, array<bool> arr, int maxItems = 0) =>
    id.add_row(id.rows(), arr)
    while maxItems > 0 and id.rows() > maxItems
        id.remove_row(0)
    id
export method unshift(matrix<bool> id, array<bool> arr, int maxItems = 0) =>
    id.add_row(0, arr)
    while maxItems > 0 and id.rows() > maxItems
        id.remove_row(id.rows() - 1)
    id
export method pop(matrix<bool> id) => id.remove_row(id.rows() - 1)
export method shift(matrix<bool> id) => id.remove_row(0)
export method clear(matrix<string> id) =>
    while id.rows() > 0
        id.remove_row(0)
    id
export method push(matrix<string> id, array<string> arr, int maxItems = 0) =>
    id.add_row(id.rows(), arr)
    while maxItems > 0 and id.rows() > maxItems
        id.remove_row(0)
    id
export method unshift(matrix<string> id, array<string> arr, int maxItems = 0) =>
    id.add_row(0, arr)
    while maxItems > 0 and id.rows() > maxItems
        id.remove_row(id.rows() - 1)
    id
export method pop(matrix<string> id) => id.remove_row(id.rows() - 1)
export method shift(matrix<string> id) => id.remove_row(0)
export method clear(matrix<color> id) =>
    while id.rows() > 0
        id.remove_row(0)
    id
export method push(matrix<color> id, array<color> arr, int maxItems = 0) =>
    id.add_row(id.rows(), arr)
    while maxItems > 0 and id.rows() > maxItems
        id.remove_row(0)
    id
export method unshift(matrix<color> id, array<color> arr, int maxItems = 0) =>
    id.add_row(0, arr)
    while maxItems > 0 and id.rows() > maxItems
        id.remove_row(id.rows() - 1)
    id
export method pop(matrix<color> id) => id.remove_row(id.rows() - 1)
export method shift(matrix<color> id) => id.remove_row(0)
`;
const OWN_LIBRARIES={'HeWhoMustNotBeNamed/enhanced_ta':ENHANCED_LIBRARY,'HeWhoMustNotBeNamed/ta':ENHANCED_LIBRARY,'HeWhoMustNotBeNamed/arraymethods':LISTS_LIBRARY,'HeWhoMustNotBeNamed/_matrix':ROWS_LIBRARY,'RicardoSantos/DebugConsole':CONSOLE_LIBRARY,'TradingView/Strategy':strategyLibrary(false),'TradingView/Strategy/1':strategyLibrary(true),'TradingView/Strategy/2':strategyLibrary(true),'TradingView/Strategy/3':strategyLibrary(true),'TradingView/Strategy/4':strategyLibrary(true),
  'TradingView/RiskMetrics':RISK_LIBRARY,'jdehorty/KernelFunctions':KERNEL_LIBRARY,'jdehorty/MLExtensions':LEARNING_LIBRARY,'ZenAndTheArtOfTrading/ZenLibrary':ZEN_LIBRARY,'PineCoders/Strings':STRINGS_LIBRARY,'loxx/loxxexpandedsourcetypes':SOURCES_LIBRARY,
  'PineCoders/lower_tf':lowerLibrary(5),'PineCoders/lower_tf/1':lowerLibrary(1),'PineCoders/lower_tf/2':lowerLibrary(2),'PineCoders/lower_tf/3':lowerLibrary(3),
  'PineCoders/Time':TIME_LIBRARY,'TradingView/RelativeValue':RELATIVE_LIBRARY,'TradingView/ValueAtTime':AT_TIME_LIBRARY,'TradingView/ta':TA_LIBRARY,'TradingView/ZigZag':ZIGZAG_LIBRARY,'PineCoders/VisibleChart':VISIBLE_LIBRARY,'PineCoders/ConditionalAverages':AVERAGES_LIBRARY,'PineCoders/AllTimeHighLow':ALLTIME_LIBRARY,'PineCoders/getSeries':SERIES_LIBRARY,'TradingView/TechnicalRating':RATING_LIBRARY};
// Libraries the member keeps as scripts of their own: 'import someone/Name/3' finds a saved source that declares library("Name").
// sources is a list of Pine texts. What those libraries import themselves is looked up the same way. shelf (assets/pine-shelf.js) holds the
// open-source libraries the site ships, by 'author/name' in lower case: used when no saved source fits and the site has no version of its own that does.
const IMPORT=/^\s*import\s+(([A-Za-z_][\w-]*\/([A-Za-z_]\w*))\/\d+)\b(?:[ \t]+as[ \t]+([A-Za-z_]\w*))?/gm;
// Does the site's own version have everything the code asks of it? (names read as alias.name)
function ownCovers(code,id,name,short,alias){
  const own=Object.hasOwn(OWN_LIBRARIES,name)&&(OWN_LIBRARIES[id]||OWN_LIBRARIES[name]);if(!own)return false;
  const has=new Set([...own.matchAll(/^export\s+(?:(?:method|type|enum|const\s+\w+)\s+)?([A-Za-z_]\w*)/gm)].map(m=>m[1]));
  const bare=code.replace(/\/\/[^\n]*/g,'');
  for(const m of bare.matchAll(new RegExp('(?<![\\w.])'+(alias||short)+'\\s*\\.\\s*([A-Za-z_]\\w*)','g')))if(!has.has(m[1]))return false;
  return true;
}
function lookLibraries(source,sources,shelf){
  const byName=new Map(),out={},missing=[],queue=[source];
  for(const text of sources||[]){if(typeof text!=='string')continue;const head=/^[ \t]*library[ \t]*\([ \t\n]*(?:title[ \t]*=[ \t]*)?(["'])([^"'\n]+)\1/m.exec(text);if(head&&!byName.has(head[2]))byName.set(head[2],text);}
  while(queue.length){const code=queue.pop();for(const m of code.matchAll(IMPORT)){
    const [,id,name,short,alias]=m;if(Object.hasOwn(out,id)||Object.keys(out).length>=MOST_LIBRARIES)continue;
    if(byName.has(short))out[id]=byName.get(short);
    else if(ownCovers(code,id,name,short,alias))continue;
    else {const text=shelf?.get(name.toLowerCase());if(typeof text!=='string'){missing.push(name);continue;}out[id]=text;}
    queue.push(out[id]);
  }}
  return {sources:out,missing:[...new Set(missing)]};
}
const MOST_LIBRARIES=60;
// Without a shelf of its own the caller gets what the page has fetched so far (PineShelf); what is still missing is asked for in the background.
const savedLibraries=(source,sources,shelf)=>{const site=shelf?null:globalThis.PineShelf,got=lookLibraries(source,sources,shelf||site?.map);if(site&&got.missing.length)void site.want(got.missing);return got.sources;};
function withLibraries(source,given){
  const out={...(given||{})},own=[],seen=new Set(),queue=[source];
  while(queue.length)for(const m of queue.pop().matchAll(IMPORT)){
    const [,id,name]=m;if(seen.has(id))continue;seen.add(id);
    if(typeof out[id]!=='string'&&Object.hasOwn(OWN_LIBRARIES,name)){out[id]=OWN_LIBRARIES[id]||OWN_LIBRARIES[name];if(!own.includes(name))own.push(name);}
    if(typeof out[id]==='string')queue.push(out[id]);
  }
  return {sources:out,own};
}
function openOptions(source,bars,baseSec,options){
  const libs=withLibraries(source,options?.librarySources),o=contract(bars,{...options,librarySources:libs.sources}),sym=o.syminfo||syminfoOf(o.market),inputs={...(o.inputs||{})};
  if(o.timeframeInputs)try{for(const spec of inputTimeframes(source)){const label=spec.title?.slice(0,40)||spec.name;if(Object.hasOwn(o.timeframeInputs,spec.name)&&!Object.hasOwn(inputs,label))inputs[label]=o.timeframeInputs[spec.name];}}catch(_){/* a script the field reader cannot follow has no fields to carry over */}
  return {...o,ownLibrary:libs.own,inputs,syminfo:sym,timezone:o.timezone||sym.timezone,baseSec,marketOf,syminfoOf,openScripts:true,strictChartSyntax:false,budget:o.budget||7e8};
}
// The settings a script declares (input.int(…), …), read by running it on a few made-up candles; a script that stops later still lists the ones above.
function scriptInputs(source,parser,options){
  const bars=Array.from({length:12},(_,i)=>({time:1704067200+i*3600,open:100+i%3,high:103,low:98,close:101-i%2,volume:10})),sink=[];
  try{parser.run('pine',source,bars,{...openOptions(source,bars,3600,{scriptFirst:true,...options}),security:{rows:{}},inputSink:sink,budget:3e6});}catch(_){/* the real run reports it */}
  return sink;
}
// A mistake in the writing itself (a name that does not exist, a missing bracket), found on the same made-up candles while the script is typed. What depends
// on the market, the settings or a library is not said here: the real run says it. null = nothing to say.
const WRITING=/^(?:Unclosed |Unterminated string|Invalid exponent|Unknown name |Expected |Unexpected |This line needs |"[^"]+" is not declared|(?:ta|math|str|color|input|array|line|label|box|table|strategy|plot)\.\w+ is not supported)/;
function writingFault(source,parser,options){
  const bars=Array.from({length:12},(_,i)=>({time:1704067200+i*3600,open:100+i%3,high:103,low:98,close:101-i%2,volume:10}));
  try{parser.run('pine',source,bars,{...openOptions(source,bars,3600,{scriptFirst:true,...options}),security:{rows:{}},budget:4e5});return null;}
  catch(e){return e&&e.script&&e.line&&WRITING.test(e.message)?{line:e.line,message:e.message.replace(/ \(line \d+\)$/,'')}:null;}
}
const asksForData=source=>/\b(?:indicator|study)\s*\([^\n]*\b(?:timeframe|resolution)\s*=\s*["'][^"']/.test(source)||/\b(?:request\s*\.\s*security(?:_lower_tf)?|security)\s*\(/.test(source);
function openRequirements(source,bars,parser,baseSec,options){
  if(!asksForData(source))return [];
  const asked=[];
  try{parser.run('pine',source,bars.slice(0,Math.min(bars.length,120)),{...openOptions(source,bars,baseSec,options),budget:2e7,discover:asked});}catch(_){/* the real run reports it */}
  const seen=new Set(),list=[];
  for(const q of asked){if(!q.symbol||q.symbol==='self'&&q.sec===baseSec&&!q.months)continue;const key=q.symbol+':'+q.sec;if(seen.has(key))continue;seen.add(key);list.push({symbol:q.symbol,sec:q.sec});}
  return list.slice(0,MAX_SERIES);
}
// Which stored candle size answers a request: itself, or the largest one it is a whole multiple of (45m from 15m, 3D from 1d)
function frameFor(sec,frames){const id=Object.keys(frames).find(k=>frames[k]===sec);if(id)return {id,sec};const best=Object.entries(frames).filter(([,v])=>v<sec&&sec%v===0).sort((x,y)=>y[1]-x[1])[0];return best?{id:best[0],sec:best[1]}:null;}
function foldRows(rows,sec){const out=[];let head=null;for(const b of rows){const t=Math.floor(b.time/sec)*sec;if(!head||head.time!==t){head={...b,time:t,volume:b.volume||0};out.push(head);}else{head.high=Math.max(head.high,b.high);head.low=Math.min(head.low,b.low);head.close=b.close;head.volume+=b.volume||0;}}return out;}
// Loads what a script asks for: load(symbol, frameId, frameSec, from, to) gives candles. A request that cannot be served is left out,
// so the script still runs and says which data it missed. Higher timeframes get 300 candles before the chart to settle averages on.
// FX, metals and index CFDs: candles of two hours and more are folded from hourly ones at the New York day change, as TradingView has them.
async function loadRequests(asked,bars,baseSec,frames,load,limit=100000,market){
  const hourly=new Map(),list=[],hourId=Object.keys(frames).find(k=>frames[k]===3600);
  for(const q of asked){
    const key=q.symbol==='self'?market:q.symbol;
    if(!hourId||q.sec<7200||q.sec%3600||!syminfoOf(key).dayOpen){list.push({...q,warm:q.sec>baseSec?300*q.sec:0});continue;}
    const warm=Math.min(300*q.sec,17000*3600),had=hourly.get(q.symbol);if(had)had.warm=Math.max(had.warm,warm);else{const row={symbol:q.symbol,sec:3600,warm};hourly.set(q.symbol,row);list.push(row);}
  }
  const out=Object.create(null),first=bars[0].time,to=bars[bars.length-1].time+baseSec,each=Math.max(5000,Math.floor(limit/Math.max(1,list.length)));let next=0;
  async function work(){while(next<list.length){const q=list[next++],f=frameFor(q.sec,frames);if(!f)continue;const from=Math.max(first-q.warm,to-each*f.sec);
    let rows=null;try{rows=await load(q.symbol,f.id,f.sec,from,to);}catch(e){if(e&&e.name==='AbortError')throw e;}
    if(rows&&rows.length){rows=rows.filter(b=>b.time+f.sec<=to);out[q.symbol+':'+q.sec]=f.sec===q.sec?rows:foldRows(rows,q.sec);}}}
  await Promise.all(Array.from({length:Math.min(4,list.length)},work));return out;
}
function runScript(source,bars,parser,baseSec,rows,options){
  const o=openOptions(source,bars,baseSec,options),run=more=>parser.run('pine',source,bars,{...o,security:{rows:rows||{}},...more});let result;
  try{result=run();}catch(e){
    if(!/calc_on_order_fills|fill recalculation/.test(e?.message||''))throw e;
    result=run({noFillRecalc:true});(result.notes||=[]).push('calc_on_order_fills is off in this run: with drawings, lists or immediate closes the script is worked out once a candle.');
  }
  const notes=result.notes||(result.notes=[]);
  if(result.strategy&&o.assumed.length)notes.push('Contract used: '+o.assumed.join(', ')+', as TradingView has for spot and CFD symbols; amounts are in '+(o.syminfo.currency||'the quote currency')+'.');
  if(o.ownLibrary.length)notes.push(o.ownLibrary.join(' and ')+(o.ownLibrary.length>1?' run':' runs')+' from this site’s own version of '+(o.ownLibrary.length>1?'those libraries':'that library')+'. To use the original, save its source from TradingView as a Pine script of its own.');
  const shelf=[...new Set(Object.values(options?.librarySources||{}).map(text=>/\n\/\/ @shelf (\S+)$/.exec(text)?.[1]).filter(Boolean))];
  if(shelf.length)notes.push('Open-source '+(shelf.length>1?'libraries':'library')+' used: '+shelf.join(', ')+' (their authors’ published code, Mozilla Public License 2.0). It is the newest code this site has, whatever version number the script asks for.');
  if(o.ownLibrary.includes('PineCoders/VisibleChart')||/\bchart\s*\.\s*(?:left|right)_visible_bar_time\b/.test(source))notes.push('The visible chart is read as all the candles loaded here, not the part on the screen.');
  if(o.timezone==='America/New_York'&&/\b(?:hour|minute|dayofweek|dayofmonth|session|time\s*\(|timestamp)\b/.test(source))notes.push('Hours and sessions without a timezone are read in New York time, the exchange time TradingView gives these symbols.');
  return result;
}
var api={prepare,requirements,savedLibraries,lookLibraries,scriptInputs,writingFault,openRequirements,runScript,loadRequests,marketOf,syminfoOf,resolveMarket,inputTimeframes};if(typeof module==='object'&&module.exports)module.exports=api;else root.AstraeaHTF=api;
})(typeof globalThis!=='undefined'?globalThis:this);

delete globalThis.window;
/* Pine-only synthetic preflight; executes the bounded interpreter, not JS/Python. */
(function(root){
 'use strict';
 function normalize(source){
  // Remove only serialization wrappers from the entire reply. Never guess a
  // Pine version, change operators/indentation, or search and replace literals.
  const text=source.replace(/^\uFEFF/,'');
  const fenced=/^[ \t\r\n]*```(?:pine(?:script)?|tradingview)?[ \t]*\r?\n([\s\S]*?)\r?\n[ \t]*```[ \t\r\n]*$/i.exec(text);
  return fenced?fenced[1].replace(/^\uFEFF/,''):text;
 }
 function fixture(sec,variant){
  const first=Math.floor(Date.UTC(2024,0,1)/1000/sec)*sec;
  let previous=100;
  return Array.from({length:1200},(_,i)=>{
   const trend=variant===0?i*.009:i<600?i*.014:(1200-i)*.014;
   const close=100+trend+Math.sin(i/(variant===0?9:17))*3;
   const open=previous+(variant===1&&i%29===0?1.5:0);
   previous=close;
   return {time:first+i*sec,open,high:Math.max(open,close)+.4,low:Math.min(open,close)-.4,close,volume:150+(i%17)*9};
  });
 }
 function missingData(message){const error=Error(message);error.missingData=true;throw error;}
 function check(request,parser,htf){
  if(!request||typeof request.code!=='string'||!request.code.trim()||request.code.length>20000||
   !['strategy','indicator'].includes(request.kind))throw Error('Use a Pine draft of up to 20,000 characters.');
  const source=normalize(request.code);
  const frameGuard=/timeframe\.period\s*!=\s*["'](\d+)["']/.exec(source);
  const sec=frameGuard?Number(frameGuard[1])*60:60;
  if(!Number.isSafeInteger(sec)||sec<60||sec>86400)throw Error('Choose a supported timeframe for the synthetic test.');
  if(htf.requirements(source,sec,request.timeframeInputs).length)missingData('This draft needs extra symbol or timeframe data. Review and test with those candles in the Pine editor.');
  if(/^\s*import\s/m.test(source))missingData('This draft needs library sources. Review and test with exact library versions in the Pine editor.');
  let fills=0,finitePlots=0,recorded=0;
  for(let variant=0;variant<2;variant++){
   const bars=fixture(sec,variant),prepared=htf.prepare(source,bars,parser,sec,undefined,request.timeframeInputs);
   const data=parser.run('pine',prepared.source,prepared.bars,{baseSec:sec,scriptFirst:true,preserveOpenPositions:true,versionedMarginDefaults:true,executionModel:'tradingview-ohlc',mintick:.01,pointValue:1,quantityStep:.001,externalSeries:prepared.externalSeries});
   if(!!data.strategy!==(request.kind==='strategy'))throw Error('The script declaration does not match the requested kind.');
   finitePlots+=(data.plots||[]).filter(p=>p.v.some(Number.isFinite)).length;
   if(data.strategy){
    for(const t of data.strategy.trades||[]){
     if(!Number.isSafeInteger(t.i)||!Number.isSafeInteger(t.j)||t.i<0||t.j<t.i||t.j>=bars.length||
      !Number.isFinite(t.entry)||!Number.isFinite(t.exit)||!Number.isFinite(t.qty)||t.qty<=0||
      (t.dir!==1&&t.dir!==-1))throw Error('The synthetic run produced an invalid closed execution.');
     if(t.why==='end')continue;
     fills++;if(Number.isFinite(t.risk)&&t.risk>0)recorded++;
    }
   }
  }
  return {code:source===request.code?null:source,fills,recorded,finitePlots,fixtures:2};
 }
 const api={normalize,check};
 if(typeof module==='object'&&module.exports)module.exports=api;
 else{
  // The build includes the engine and adapter in this same worker file.
  root.onmessage=event=>{
   try{root.postMessage({ok:true,result:check(event.data,root.MS_SCRIPT,root.AstraeaHTF)});}
   catch(error){root.postMessage({ok:false,error:String(error.message||error).slice(0,400),missingData:error.missingData===true});}
  };
 }
})(globalThis);
