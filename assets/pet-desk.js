/* The pet's desk skills (22 Dec 2026, owner: "improve the pet smartness and functionality"). Plain questions answered on the spot
   from the desk's own figures: results, open trades, prices, levels, trend, the calendar, sessions, position size, positioning and
   the system's health. No language model and no cost: what cannot be read is said so, never guessed. Display only: it places,
   changes and cancels nothing. Obsidian figures name the market, side and prices only, never a rule.
   parse() and the answers are pure (deps: json(path), bars(sym, tf, n), now()); tests/pet-desk.test.mjs runs them offline. */
(function (root) {
  'use strict';
  // key: [name said, words that mean it, decimals, pip size, quote currency, units in one lot]
  var M = {
    xau: ['Gold', 'gold|golds|gld|ouro|oro|xau|xauusd|xau/usd', 1, 0.1, 'USD', 100],
    xag: ['Silver', 'silver|xag|xagusd|xag/usd', 3, 0.01, 'USD', 5000],
    nas100: ['Nasdaq 100', 'nasdaq|nas100|nas 100|nq|us100', 1], spx500: ['S&P 500', 's&p|s&p 500|sp500|spx|spx500|us500', 1],
    us30: ['Dow', 'dow|us30|dow jones', 0], de40: ['DAX', 'dax|de40|ger40', 0], uk100: ['FTSE 100', 'ftse|uk100', 0], jp225: ['Nikkei', 'nikkei|jp225', 0],
    wtico: ['WTI oil', 'oil|wti|crude', 2], bco: ['Brent', 'brent', 2], natgas: ['Natural gas', 'natgas|natural gas', 3]
  };
  [['eurusd', 'euro'], ['gbpusd', 'cable|pound|sterling'], ['audusd', 'aussie'], ['nzdusd', 'kiwi'], ['usdjpy', 'yen'], ['usdcad', 'loonie'], ['usdchf', 'swissy'],
    ['eurgbp', ''], ['eurjpy', ''], ['gbpjpy', ''], ['audjpy', ''], ['eurchf', ''], ['euraud', ''], ['eurcad', ''], ['gbpaud', ''], ['gbpcad', ''], ['gbpchf', ''], ['cadjpy', ''], ['chfjpy', ''], ['nzdjpy', ''], ['audcad', ''], ['audnzd', '']
  ].forEach(function (p) {
    var k = p[0], a = k.slice(0, 3).toUpperCase(), b = k.slice(3).toUpperCase(), jpy = b === 'JPY';
    M[k] = [a + '/' + b, k + '|' + a.toLowerCase() + '/' + b.toLowerCase() + '|' + a.toLowerCase() + ' ' + b.toLowerCase() + (p[1] ? '|' + p[1] : ''), jpy ? 3 : 5, jpy ? 0.01 : 0.0001, b, 100000];
  });
  // pairs as they are said aloud: "euro yen", "pound aussie", and "Eurodollar", which is how speech is written down
  var SAID = { eur: ['euro'], gbp: ['pound', 'sterling'], usd: ['dollar'], jpy: ['yen'], aud: ['aussie'], nzd: ['kiwi'], cad: ['canadian', 'loonie', 'cad'], chf: ['swiss', 'swissy', 'franc'] };
  Object.keys(M).forEach(function (k) { var a = SAID[k.slice(0, 3)], b = SAID[k.slice(3)]; if (k.length === 6 && a && b) a.forEach(function (x) { b.forEach(function (y) { M[k][1] += '|' + x + ' ' + y; }); }); });
  M.eurusd[1] += '|eurodollar|euro-dollar';
  var esc = function (s) { return s.replace(/[.*+?^${}()|[\]\\\/]/g, '\\$&'); };
  var WORDS = [];
  Object.keys(M).forEach(function (k) { M[k][1].split('|').filter(Boolean).forEach(function (w) { WORDS.push([w, k]); }); });
  WORDS.sort(function (x, y) { return y[0].length - x[0].length; });
  function marketIn(q) {
    for (var i = 0; i < WORDS.length; i++) if (new RegExp('(^|[^a-z0-9])' + esc(WORDS[i][0]) + '($|[^a-z0-9])').test(q)) return WORDS[i][1];
    return null;
  }
  var periodIn = function (q) { return /\byesterday\b/.test(q) ? 'yesterday' : /\btomorrow\b/.test(q) ? 'tomorrow' : /\b(month|monthly|mtd)\b/.test(q) ? 'month' : /\b(week|weekly|wtd)\b/.test(q) ? 'week' : /\b(today|todays|day)\b/.test(q) ? 'today' : null; };
  var num = function (s) { var m = /^([\d.]+)(k|m)?$/.exec(String(s).replace(/^(\d+),(\d+)(?=[km]?$)/i, function (all, a, b) { return b.length === 3 && a !== '0' && a.length < 4 ? all : a + '.' + b; }).replace(/,/g, '')); return m ? +m[1] * (m[2] === 'k' ? 1e3 : m[2] === 'm' ? 1e6 : 1) : NaN; };

  // position size: "risk 1% of 10k, 50 pip stop on eurusd", "size for $100 risk with a $5 stop on gold"
  var thousands = function (t) { return /^\d{1,3}(?:\.\d{3})+$/.test(t) ? t.replace(/\./g, '') : t; };   // an account of "10.000" is ten thousand
  function sizeAsk(q, market) {
    if (!/\b(size|sizing|lot|lots|risk)\b/.test(q) || !/\bstop\b|\bsl\b|\bpips?\b/.test(q)) return null;
    q = q.replace(/\b0,(\d)/g, '0.$1').replace(/(\d),(\d{1,2})(?![\d,])/g, '$1.$2');   // "0,5%" is a half, "10,000" stays ten thousand
    var out = { intent: 'size', market: market }, m;
    if ((m = /([\d.]+) ?%/.exec(q))) out.pct = +m[1];
    if ((m = /(?:\bof|account(?: of)?|balance(?: of)?|equity(?: of)?) ?\$? ?([\d,.]+[km]?)\b/.exec(q)) || (m = /\$? ?([\d,.]+[km]?) ?(?:\$ ?)?(?:account|balance)/.exec(q))) out.account = num(thousands(m[1]));
    if (!out.pct && ((m = /\brisk(?:ing)? ?\$ ?([\d,.]+[km]?)/.exec(q)) || (m = /\brisk(?:ing)? ([\d,.]+[km]?) ?(?:dollars?|usd|bucks|\$)/.exec(q)) || (m = /(?:\$ ?([\d,.]+[km]?)|\b([\d,.]+[km]?) ?(?:dollars?|usd|\$)) ?(?:of |at )?risk/.exec(q)))) out.cash = num(m[1] || m[2]);
    if ((m = /([\d.]+) ?-? ?pips?\b/.exec(q))) out.pips = +m[1];
    // the number after "stop" first: "risk $100 stop $5" was read as a $100 stop (24 Dec 2026); "$5 stop, $100 risk" keeps the number before it
    else if ((m = /\b(?:stop|sl)(?: loss)?(?: of| is| at)? ?\$? ?(\d[\d,.]*)(?![\d,.]*[km%]?\b ?(?:dollars? |usd |\$ )?(?:at |of )?(?:risk(?!(?:ing)? ?\$? ?\d)|account|balance))(?![\d%km])/.exec(q)) || ((m = /(\d[\d,.]*) ?(?:\$|dollars?|usd|points?)?[ -]?(?:stop|sl)\b/.exec(q)) && !/\brisk(?:ing)? ?\$? ?$/.test(q.slice(0, m.index)))) out.move = num(m[1].replace(/[.,]+$/, ''));
    if ((m = /\b(?:entry|enter|entering)(?: price)?(?: at| is| of)? ?\$? ?(\d[\d,.]*)/.exec(q))) out.entry = num(m[1].replace(/[.,]+$/, ''));
    return out;
  }

  var ORDER = /^(?:place|submit|execute|cancel|close|modify|open a|buy|sell|add|remove|run|switch|set|draw|start|stop the|delete|load)\b/;
  // ---- everyday words (23 Dec 2026, owner: "Improve the PET"): the terms a trader asks about, in one or two plain sentences ----
  var TERMS = [
    ['pull ?backs?|retrace(?:ment)?s?', 'A pullback is the push against the move, before the move carries on. It is read one timeframe lower: its end is where a break in the direction of the bigger move comes.'],
    ['fvg|fair value gaps?|imbalances?', 'A fair value gap is three candles where the first and the third do not overlap: price left so fast that a gap stayed behind. Price often comes back to it, but coming back is not a signal by itself.'],
    ['bos|bo|break(?: of structure)?', 'A break of structure is a candle that closes beyond the last swing high (or low) in the direction of the move. It says the move is still alive.'],
    ['choch|change of character', 'A change of character is the first close beyond the swing that held the move. It says the other side has taken over on that timeframe, not on the bigger ones.'],
    ['qm|quasimodo', 'A quasimodo is a head with two shoulders: the entry sits at the swing before the last extreme, and the idea is wrong beyond the head.'],
    ['engulf(?:ing)?|eg', 'An engulfing candle closes beyond the whole body of the candle before it. It shows one side took over quickly.'],
    ['liquidity(?: sweeps?)?|sweeps?|stop hunts?|traps?', 'A sweep is price running past an obvious high or low, where stops rest, and coming back. X Charts shows where they probably rest: say “turn on the trap spotter”.'],
    ['r ?: ?r|rr|risk[ -]?(?:to[ -])?reward', 'Risk to reward compares what you can win with what you can lose. 1:2 means the target is twice as far as the stop, so 4 wins in 10 is already more than break-even before costs.'],
    ['r', 'R is your risk on the trade. If the stop costs $100, +2R is a win of $200 and −1R a full loss.'],
    ['atr', 'ATR is how far a market normally moves in one candle, averaged over 14 of them. Use it to see whether a stop is inside the normal noise.'],
    ['rsi', 'RSI runs from 0 to 100 and says how one-sided the last 14 candles were. Above 70 or below 30 means stretched, not that it must turn.'],
    ['ema|moving averages?', 'A moving average is the average price of the last candles; an EMA counts the newest ones more. Above it the market has been rising lately, below it falling.'],
    ['vwap', 'VWAP is the day’s average price, weighted by volume. Many use it as the line between a strong and a weak day.'],
    ['pips?', 'A pip is the usual small step of a price: 0.0001 on most currency pairs, 0.01 on yen pairs, $0.10 on gold as this desk counts it.'],
    ['lots?|lot sizes?', 'A lot is the size of a trade: 100,000 units on currencies, 100 ounces on gold. Tell me your risk and your stop and I work it out.'],
    ['spreads?', 'The spread is the gap between the buying and the selling price. You pay it on every trade, and it widens around news and at the day’s change.'],
    ['slippage', 'Slippage is a fill at a worse price than you asked for. It happens when price jumps, mostly around news.'],
    ['drawdowns?', 'A drawdown is how far the account has fallen from its best point. After −20% you need +25% to be back.'],
    ['support(?: and resistance)?|resistance', 'Support and resistance are prices where the market turned before. Say “levels for gold” for the ones that matter today.'],
    ['cot', 'COT is the weekly report of who holds which futures positions. The desk shows it as background: its own study found no edge in it.'],
    ['cpi', 'CPI is the price of a basket of daily goods: inflation. A higher number than expected usually lifts the dollar and weighs on gold.'],
    ['pce', 'PCE is the inflation figure the Fed itself aims at (2%). It counts what people really spend.'],
    ['ppi', 'PPI is inflation at the factory door. It hints at what CPI may do next.'],
    ['nfp|non[- ]?farm(?: payrolls?)?|payrolls?', 'NFP is the number of US jobs added in the month, usually out on the first Friday. A strong number usually lifts the dollar and weighs on gold.'],
    ['fomc', 'FOMC is the Fed’s rate meeting. The first move can turn when the press conference starts half an hour later, so many wait for both.'],
    ['gdp', 'GDP is how much the economy grew. Markets react to it less than to inflation and jobs.']
  ];
  function termIn(q) {
    var m = /^(?:what(?:'s| is| are| does)|whats|explain|define|meaning of|tell me (?:about|what)) (?:an? |the |is )?(.+?)(?: means?| stand for| do to .+| is| are)?$/.exec(q); if (!m) return null;
    for (var i = 0; i < TERMS.length; i++) if (new RegExp('^(?:' + TERMS[i][0] + ')$').test(m[1])) return i;
    return null;
  }
  // what a person says that is no question about the desk; each is answered on the spot
  var CHAT = [
    [/^(?:thanks?|thank you|thx|ty|cheers|nice|great|good job|well done|perfect|awesome|obrigad[oa]|gracias)(?: (?:you|a lot|so much|very much|mate|man|bro))*$/, 'You’re welcome. I’m here when you need the next thing.'],
    [/^(?:hello|hi|hey|yo|hola|ola|sup|how are you|how(?:'s| is) it going)(?: there| mate| bro| \w+)?$/, 'Hello. All awake here. Say “brief me” for the desk in a minute.'],
    [/^(?:good ?night|bye|goodbye|see you|see ya|later)(?: \w+)?$/, 'See you. Reminders and price alerts show while a page of the site is open.'],
    [/^(?:who|what) are you$|^what(?:'s| is) your name$/, 'I’m your desk companion. I read the desk’s own figures, work the charts for you and keep your reminders. I never place an order and I say so when I can’t read something.'],
    [/\bspread (?:on|of|for|in)\b|^(?:what(?:'s| is) the )?spread$/, 'I only read mid prices, so I can’t see your broker’s spread. Look at the bid and ask on your platform: it widens around news and at the day’s change.'],
    [/^(?:.* )?(?:dxy|dollar index)(?: .*)?$/, 'The desk has no dollar index price. Ask “strongest currency today” and I compare the dollar with seven others.'],
    [/^(?:.* )?(?:btc|bitcoin|eth|ethereum|crypto)(?: .*)?$/, 'I don’t read crypto prices in the chat. The charts have them: open X Charts and pick Bitcoin or Ether from the market list.'],
    [/\bjoke\b/, 'A trader asked the market for a sign. It gave him two, one in each direction, and charged the spread on both.'],
    [/^i(?:'m| am) bored$|\bbored\b/, 'Boredom opens more bad trades than fear does. Try the Chart of the Day instead: say “chart of the day”.']
  ];
  var FEEL = /\b(?:revenge|angry|furious|tilt(?:ed)?|frustrated|stressed|anxious|scared|fomo|gutted|overtrad\w*)\b|\b(?:lost|losing|losses|loss|stopped out)\b.*\b(?:row|again|streak|all|today)\b|\bshould i (?:stop|quit)(?: trading)?\b|\bi(?:'ve| have)? (?:just )?lost\b/;
  var RATE = { fed: 'USD', fomc: 'USD', us: 'USD', ecb: 'EUR', euro: 'EUR', boe: 'GBP', 'bank of england': 'GBP', uk: 'GBP', boj: 'JPY', japan: 'JPY', rba: 'AUD', boc: 'CAD', snb: 'CHF', rbnz: 'NZD' };
  // a market named twice: "gold vs silver"
  function twoIn(q) { var L = q.split(/ and | & | vs\.? | versus | with | against | or |,/).map(function (x) { return marketIn(x.trim()); }).filter(function (x, i, a) { return x && a.indexOf(x) === i; }); return L.length > 1 ? L.slice(0, 2) : null; }

  // a word one slip away from a word I know ("trnd", "nasdq"); only tried when the sentence was not understood
  var KNOWN = 'gold silver nasdaq brent dollar euro sterling price trend levels level news calendar trades trade open results session london positioning volatile range headlines inflation strongest weakest currency movers risk yesterday tomorrow week month brief support resistance'.split(' ');
  var COMMON = ' good goal cold hold told sold bold gild tread trader trades truck train treat rang rage change orange pride prize prices prime weak wear were risky disk brisk grief chief sliver oven pen opens '.split(' ');
  function near(a, b) {
    if (a === b || a[0] !== b[0] || Math.abs(a.length - b.length) > 1) return false;
    var i = 0; while (i < a.length && a[i] === b[i]) i++;
    if (a.length === b.length) return a.slice(i + 1) === b.slice(i + 1) || (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2));
    return a.length < b.length ? a.slice(i) === b.slice(i + 1) : a.slice(i + 1) === b.slice(i);
  }
  function mend(q) { return q.split(' ').map(function (w) { if (w.length < 4 || KNOWN.indexOf(w) >= 0 || COMMON.indexOf(w) >= 0) return w; return KNOWN.find(function (k) { return near(w, k); }) || w; }).join(' '); }

  // the newer questions; market falls back to the one last spoken about, or the one on the chart
  function daily1(q, last, market, period) {
    var m, here = market || (last && last.market && M[last.market] ? last.market : null), two;
    for (var i = 0; i < CHAT.length; i++) if (CHAT[i][0].test(q)) return { intent: 'say', key: i };
    if (FEEL.test(q) && !/\b(?:we|desk|obsidian|bot)\b/.test(q)) return { intent: 'calm' };
    if ((m = termIn(q)) != null) return { intent: 'term', key: m };
    if (/^(?:should|can|shall) i (?:buy|sell|short|long|go long|go short|enter|get in|take)\b|^(?:is it|is) (?:a )?(?:good )?(?:time|moment)? ?to (?:buy|sell)\b|^(?:is )?(?:gold|\S+) a (?:buy|sell)$|\b(?:buy|sell) or (?:sell|buy)\b/.test(q)) return { intent: 'advice', market: here || 'xau' };
    if (/\b(?:safe|good time|good moment|right time|ok|okay) to trade\b/.test(q)) return { intent: 'safe' };
    if ((/^why\b/.test(q) && (market || (last && /\b(?:it|that|market)\b/.test(q) && here)) && /\b(?:fall\w*|fell|drop\w*|down|ris\w+|rose|up|mov\w+|dump\w*|pump\w*|spik\w+|crash\w*|rall\w+|climb\w*|selling|weak|strong|jump\w*|sink\w*|slid\w*)\b/.test(q)) || (market && /^what(?:'s| is|s)? ?(?:moved|moving|driving|drove|behind|happened (?:to|with|on)|happening (?:to|with|on))\b/.test(q))) return { intent: 'why', market: here, down: /\b(?:fall\w*|fell|drop\w*|down|dump\w*|crash\w*|selling|weak|sink\w*|slid\w*)\b/.test(q) ? 1 : /\b(?:ris\w+|rose|up|pump\w*|rall\w+|climb\w*|strong|jump\w*)\b/.test(q) ? -1 : 0 };
    if (/\bheadlines?\b/.test(q)) return { intent: 'heads', market: here || 'xau' };
    if (/\bred folders?\b|^what(?:'s| is|s) (?:on|coming(?: up)?|happening)(?: today| tomorrow)?$|^(?:tomorrow|what about tomorrow)$/.test(q)) return { intent: 'news', market: null, period: period, key: null };
    if ((m = /\b(fed|fomc|us|ecb|euro|boe|bank of england|uk|boj|japan|rba|boc|snb|rbnz)\b.*\b(?:interest |policy |base |funds )?rates?\b/.exec(q)) && !/\b(?:when|next|decision|meeting|exchange|inflation|unemployment|jobless|win)\b/.test(q)) return { intent: 'bank', key: RATE[m[1]] };
    if ((m = /\b(fed|fomc|ecb|boe|bank of england|boj|bank of japan|rba|boc|bank of canada|snb|rbnz)\b/.exec(q)) && /\b(?:when|next)\b/.test(q) && /\b(?:meeting|decision|meets?|rates?|statement)\b/.test(q)) return { intent: 'news', market: null, period: period, key: { fed: 'fomc', 'bank of england': 'boe', 'bank of japan': 'boj', 'bank of canada': 'boc' }[m[1]] || m[1] };
    if (/^(?:what (?:is|are) (?:the )?)?interest rates?$/.test(q)) return { intent: 'bank', key: 'USD' };
    if (/\b(?:inflation|unemployment|jobless|retail sales|consumer sentiment)\b/.test(q) && !/\bwhen|next|release\b/.test(q)) return { intent: 'econ', key: /inflation/.test(q) ? 'cpi,corecpi,corepce' : /claims/.test(q) ? 'claims' : /unemploy|jobless/.test(q) ? 'unemp,payrolls' : /retail/.test(q) ? 'retail' : 'sentiment' };
    if (/\b(?:strongest|weakest|strong|weak|strength)\b.*\bcurrenc(?:y|ies)\b|\bcurrency strength\b|\bcurrenc(?:y|ies) (?:is|are|looks?) (?:the )?(?:strongest|weakest|strong|weak)\b|^(?:is|how strong is) the dollar(?: (?:strong|weak|up|down))?(?: today| now)?$/.test(q)) return { intent: 'strength' };
    if (/\b(?:vs\.?|versus|against|compared?)\b/.test(q) && (two = twoIn(q.replace(/^compare /, '')))) return { intent: 'versus', market: two[0], other: two[1] };
    if ((m = /^how (?:far|close|near)\b.*?\b(?:to|from|is) \$?(\d[\d,]*(?:\.\d+)?k?)$/.exec(q)) && here) return { intent: 'gap', market: here, price: num(m[1]) };
    if (/\b(?:volatil\w+|how (?:much|far) (?:does|did|has|can) .*\b(?:move|moved|go)\b|daily range|atr|today'?s range|range today|how (?:busy|quiet|fast))\b/.test(q) && !/\badd\b/.test(q)) return { intent: 'range', market: here || 'xau' };
    if (/\b(?:best|worst|biggest) (?:trades?|win|loss|loser|winner)\b/.test(q)) return { intent: 'pick', worst: /worst|loss|loser/.test(q), period: period || 'month', market: market };
    if ((m = /^(?:show (?:me )?)?(?:what (?:were|are) )?(?:my |the |our )?(?:last|latest|recent) (?:(\d{1,2}) )?(?:closed )?trades?$/.exec(q))) return { intent: 'closed', n: Math.min(10, Math.max(1, +(m[1] || (/trade$/.test(q) ? 1 : 5)))), market: market };
    if (/\b(?:average|avg|typical) (?:win|loss|trade|r)\b/.test(q)) return { intent: 'results', period: period || 'month', market: market, more: true };
    if (/^(?:am|are) (?:i|we) (?:winning|losing|up|down|in profit)\b|^how much (?:did|have) (?:we|i) (?:make|made|lose|lost|won|win)\b|^did (?:we|i) (?:win|lose|make money)\b|^how many trades\b|^how did (?:obsidian|the bot) (?:do|go)\b|^how(?:'s| is| has) obsidian\b/.test(q)) return { intent: 'results', period: period || 'today', market: market };
    if (/\b(?:markets?|forex|gold|trading|trade)\b.*\b(?:open|opens|closed?|trad\w+|hours)\b|\b(?:open|closed?)\b.*\b(?:markets?|forex|gold)\b/.test(q) && !/\b(?:open|close|closed) trades?\b|^(?:did|was|were|why|how)\b|\b(?:higher|lower|up|down)\b/.test(q) && (m = dayWord(q))) return { intent: 'session', on: m };
    if (/^how long (?:until|till|before|to)\b.*\b(?:open|opens|close|closes|session|london|new york|asia|tokyo)\b|^(?:is|are) (?:the )?(?:markets?|forex|gold market) (?:open|closed)|^what time is it\b|^when (?:does|do|is) (?:the )?(?:market|markets|london|new york|asia|tokyo)\b|^what time does\b.*\bopen/.test(q)) return { intent: 'session', clock: /what time is it/.test(q) };
    if (/^(?:calculate |work out |what |my )?(?:the |my )?(?:lot|position) size(?: should i use)?(?: (?:for|on) .+)?$/.test(q)) return { intent: 'size', market: market };
    return null;
  }
  // a size asked in pieces: "size on gold" … "$100" … "stop 5"
  function sizeMore(q, last, market) {
    var bare = /^\$ ?([\d,.]+[km]?)$/.exec(q), a = bare ? { cash: num(bare[1]) } : sizeAsk('size stop ' + q.replace(/^(?:with |use |and )/, ''), market) || {}, out = { intent: 'size' }, got = false;
    ['market', 'pct', 'account', 'cash', 'pips', 'move', 'entry'].forEach(function (k) { if (a[k]) got = true; if (a[k] || last[k]) out[k] = a[k] || last[k]; });
    if (a.pips) delete out.move; if (a.move) delete out.pips;
    return got ? out : null;
  }

  // Keep calculation context on the exact request the conversation retained.
  // No amounts, history or deadlines are added to persisted desk topics.
  const sizeContexts=new WeakMap();
  const sizeOwner=()=>typeof module!=='undefined'&&module.exports?null:scope().token;
  function validSize(ctx){
    const age=ctx&&Date.now()-ctx.time;
    return !!ctx&&age>=0&&age<120000&&ctx.owner===sizeOwner();
  }
  const expiredSize='That sizing calculation is no longer in focus. Give the market, risk and stop again.';
  function sizeCorrection(q,last){
    const prefix=/^(?:(?:no|sorry|actually|wait),? )?(?:i mean(?:t)?|make that|recalculate with|change|correct|actually,?|use) (.+)$/.exec(q);
    const undo=/^undo (?:the |my )?(?:last )?(?:size|sizing|lot size) (?:edit|change|correction)$/.test(q);
    if(!prefix&&!undo)return null;
    const words=prefix?.[1].replace(/ instead$/,'').replace(/^(?:the |my )/,'');
    if(!undo&&!/^(?:(?:risk|stop|sl|account|balance|equity|entry|market)\b|[$\d])/.test(words))return null;
    const ctx=sizeContexts.get(last);
    if(!validSize(ctx))return {intent:'size',sizeIssue:expiredSize};
    const copy=()=>{
      const out={intent:'size'};
      for(const key of ['market','cash','pct','account','move','pips','entry'])if(last[key]!=null)out[key]=last[key];
      return out;
    };
    const save=(ask,state)=>{sizeContexts.set(ask,state);return ask;};
    const clarify=msg=>save(copy(),{...ctx,issue:msg+' I kept the previous calculation.'});
    if(undo)return ctx.before?save({...ctx.before},{time:ctx.time,owner:ctx.owner,mode:ctx.previousMode}):
      clarify('There is no sizing correction to undo.');
    const out=copy(),seen=new Set();
    let mode=ctx.mode;
    const parts=words.split(/(?:,? and |, +(?=[a-z]))/);
    const help='Name the risk, account balance, entry, stop price or stop distance with its units.';
    for(const phrase of parts){
      const part=phrase.replace(/^(?:the |my )/,'').replace(/ (?:to|is) /,' ');
      let m,key,value;
      const market=/^market (.+)$/.exec(part);
      if(market){
        key='market';value=WORDS.find(([alias])=>alias===market[1])?.[1];
        if(!value)return clarify('Name one market.');
      }else if((m=/^(?:risk )?(\d+(?:[.,]\d+)?) ?(?:%|percent)(?: of \$?(\d+(?:,\d{3})*(?:\.\d+)?[km]?))?$/.exec(part))){
        key='pct';value=Number(m[1].replace(',','.'));
        if(value>100)return clarify('Risk cannot exceed 100%.');
        if(m[2]){
          if(seen.has('account'))return clarify('Give one account balance.');
          out.account=num(m[2]);seen.add('account');
        }
        delete out.cash;
      }else if((m=/^risk (?:\$ ?(\d+(?:,\d{3})*(?:\.\d+)?[km]?)|(\d+(?:,\d{3})*(?:\.\d+)?[km]?) (?:usd|dollars?))$/.exec(part))){
        key='cash';value=num(m[1]||m[2]);delete out.pct;
      }else if((m=/^(?:account(?: balance)?|balance|equity) \$?(\d+(?:,\d{3})*(?:\.\d+)?[km]?)$/.exec(part))){
        key='account';value=num(m[1]);
      }else if((m=/^(?:stop |sl )?(\d+(?:\.\d+)?) ?pips?(?: stop)?$/.exec(part))){
        key='pips';value=+m[1];delete out.move;mode=null;
      }else if((m=/^(entry(?: price)?|stop price|stop at|stop distance|sl at) \$?(\d+(?:,\d{3})*(?:\.\d+)?)$/.exec(part))){
        key=m[1].startsWith('entry')?'entry':'move';value=num(m[2]);
        if(key==='move'){mode=m[1]==='stop distance'?'distance':'price';delete out.pips;}
      }else return clarify(help);
      const slot=['pct','cash'].includes(key)?'risk':['pips','move'].includes(key)?'stop':key;
      if(seen.has(slot))return clarify('Give only one value for the '+slot+'.');
      if(key!=='market'&&(!Number.isFinite(value)||value<=0||value>Number.MAX_SAFE_INTEGER))return clarify('Use a positive amount within the calculation range.');
      seen.add(slot);out[key]=value;
    }
    if(seen.has('account')&&!(Number.isFinite(out.account)&&out.account>0&&out.account<=Number.MAX_SAFE_INTEGER))return clarify('Give a positive balance within the calculation range.');
    if(seen.has('account')&&out.cash)return clarify('Give a percentage to use with the balance. Cash risk is fixed.');
    if(seen.has('risk')&&out.pct&&!out.account)return clarify('Include the balance with the percentage.');
    if(out.market!==last.market&&last.market){
      if(!seen.has('stop'))return clarify('Include a new stop for the new market.');
      if(!seen.has('entry'))delete out.entry;
    }
    if(seen.has('entry')&&(out.pips||mode==='distance'))return clarify('Include a stop price to calculate from an entry.');
    if(mode==='price'&&out.entry===out.move)return clarify('The stop price equals the entry.');
    return save(out,{time:ctx.time,owner:ctx.owner,mode,before:copy(),previousMode:ctx.mode});
  }
  function parse(question, last) {
    var q = String(question || '').toLowerCase().trim();
    if(last?.intent==='size'&&q.length<=160){
      const correction=sizeCorrection(q.replace(/[?!. ]+$/,'').replace(/\s+/g,' '),last);
      if(correction)return correction;
      if(!validSize(sizeContexts.get(last)))last=null;
    }
    var a = read(question, last);
    if ((!a || a.intent==='price') && q.split(' ').length<=7) {
      var m = mend(q); a=(m !== q && read(m, last)) || a;
    }
    if(a?.intent==='size')sizeContexts.set(a,{time:Date.now(),owner:sizeOwner()});
    return a;
  }
  function read(question, last) {
    var q = String(question || '').toLowerCase().replace(/[’]/g, "'").replace(/^(?:hey|hi|ok|okay|please|pls)[ ,]+/, '').replace(/[?!. ]+$/, '').replace(/\s+/g, ' ').trim();
    if (!q || q.length > 160 || ORDER.test(q)) return null;
    var market = marketIn(q), period = periodIn(q), s = sizeAsk(q, market);
    if (s) return s;
    if (last && last.intent === 'size' && q.split(' ').length <= 7 && /\d/.test(q) + !!market && !/\b(?:price|trend|levels?|news|open|trades?|chart|far|why|vs)\b/.test(q) && typeof positionSize(last) === 'string' && (s = sizeMore(q, last, market))) return s;
    // "argue against buying gold", "talk me out of this short", "why should I not sell euro"
    if (/\b(?:argue|argument|arguments|case|reasons?) (?:against|not to)\b|\btalk me out\b|\bdevil'?s advocate\b|\bwhy (?:should i not|shouldn'?t i|not)\b.*\b(?:buy|sell|long|short)|\bwhat (?:could|can|might) go wrong\b/.test(q)) return { intent: 'argue', market: market || (last && last.market) || 'xau', side: /\b(?:sell|selling|short|shorting)\b/.test(q) ? 'sell' : /\b(?:buy|buying|long)\b/.test(q) ? 'buy' : null };
    if ((s = daily1(q, last, market, period))) return s;
    // somebody telling me something is not asking for a figure: that is conversation
    if (/^(?:i (?:think|feel|was|want to talk|had|have been|believe|guess|wish|love|hate)|i'm (?:thinking|feeling)|do you (?:think|like|ever|feel|believe)|what do you think|let'?s talk|can we talk|talk to me)\b/.test(q) || (q.split(' ').length > 16 && !/^(?:what|when|how|is|are|show|give|tell|where|which|size|risk)\b/.test(q))) return null;
    // a follow-up keeps the question: "and silver?", "what about yesterday"
    if (last && last.intent !== 'size' && /^(?:and|what about|how about|same for)\b/.test(q) && (market || period) && q.split(' ').length <= 5) return { intent: last.intent, market: market || last.market, period: period || last.period, key: last.key };
    if (/^(?:what can you (?:do|answer|tell me)|help|commands|what do you know)$/.test(q)) return { intent: 'help' };
    if (/^(?:brief(?: me)?|(?:daily |morning )?briefing|good (?:morning|afternoon|evening)|catch me up|what'?s (?:up|happening|going on)|status(?: update)?|update me|anything i should know)$/.test(q)) return { intent: 'brief' };
    if (/\b(?:bot|system|desk|council|mirror|feeds?|data)\b.*\b(?:ok|okay|running|alive|working|healthy|health|up|down|status)\b|^(?:system |desk )?health$|^is (?:everything|it all) (?:ok|okay|running|working)$/.test(q)) return { intent: 'health' };
    if (/\b(?:open|running|live|active|current) (?:trades?|positions?)\b|\b(?:trades?|positions?) (?:are )?(?:open|running)\b|^what(?:'s| is) open$|^(?:any|my) (?:open )?(?:trades|positions)$/.test(q)) return { intent: 'open', market: market };
    if (/\b(?:how (?:did|are|have) (?:we|i|the desk|you) (?:do|doing|done)|results?|p ?&? ?l|pnl|performance|how much (?:did|have) (?:we|i) (?:made?|lost?)|win rate|score)\b/.test(q) && !/backtest|test|run\b/.test(q)) return { intent: 'results', period: period || (/win rate/.test(q) ? 'month' : 'today'), market: market };
    if (/\b(?:news|calendar|releases?|events?|cpi|nfp|fomc|pce|ppi|gdp)\b/.test(q)) return { intent: 'news', market: market, period: period, key: (/\b(cpi|nfp|fomc|pce|ppi|gdp)\b/.exec(q) || [])[1] || null };
    if (/\b(?:sessions?|london|new york|asia|tokyo|market hours)\b.*\b(?:open|close|closed|time|now|when)\b|\b(?:is|when does) (?:london|new york|asia|tokyo)\b|^sessions?$|what session/.test(q)) return { intent: 'session' };
    if (market && /^(?:how|what) (?:did|was)\b/.test(q) && /\b(?:do|did|close|closed|finish|end|move|was)\b/.test(q) && (period === 'yesterday' || /\blast week\b/.test(q))) return { intent: 'past', market: market, week: /\blast week\b/.test(q) };
    if (market && /\b(?:levels?|support|resistance|high|low|highs|lows|range|pdh|pdl)\b/.test(q)) return { intent: 'levels', market: market };
    if (market && /\b(?:trend|bias|direction|structure|bullish|bearish)\b/.test(q)) return { intent: 'trend', market: market };
    if (market && /\b(?:cot|positioning|positioned|speculators)\b/.test(q)) return { intent: 'cot', market: market };
    if (/\b(?:movers?|moving|moved (?:the )?most)\b|^what moved(?: today)?$/.test(q)) return { intent: 'movers' };
    if (market && (/\b(?:price|quote|rate|precio|preço|preco|quanto|how much is|how(?:'s| is)|trading at|doing|move|moved)\b/.test(q) || q.split(' ').length <= 2)) {
      if (/^(?:market|chart)$/.test(q)) return null;
      return { intent: 'price', market: market };
    }
    return null;
  }

  var COT = { xau: 'gold', xag: 'silver', eurusd: 'eur', gbpusd: 'gbp', audusd: 'aud', nzdusd: 'nzd', usdjpy: 'jpy', usdcad: 'cad', usdchf: 'chf', nas100: 'nq', spx500: 'es' };   // the positioning file's own names
  var name = function (k) { return M[k] ? M[k][0] : String(k || '').toUpperCase(); };
  var px = function (k, v) { var d = M[k] ? M[k][2] : 2; return Number(v).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }); };
  var rr = function (v) { return (v > 0.004 ? '+' : v < -0.004 ? '−' : '') + Math.abs(v).toFixed(2) + 'R'; };
  var pl = function (n, w) { return n + ' ' + w + (n === 1 ? '' : 's'); };
  var hm = function (min) { min = Math.max(0, Math.round(min)); return min >= 2880 ? Math.round(min / 1440) + ' days' : min >= 60 ? Math.floor(min / 60) + 'h ' + (min % 60) + 'm' : min + ' min'; };
  var clock = function (ms) { return new Date(ms).toLocaleString('en-GB', { weekday: 'short', hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'UTC' }) + ' UTC'; };

  function marketOf(r) { if (r.market) return r.market; var m = /^([a-z0-9]+):/.exec(String(r.id || '')); return m ? m[1] : 'xau'; }
  function span(period, now) {
    var d = new Date(now), d0 = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
    if (period === 'yesterday') return [d0 - 864e5, d0, 'Yesterday'];
    if (period === 'week') return [d0 - ((d.getUTCDay() + 6) % 7) * 864e5, Infinity, 'This week'];
    if (period === 'month') return [Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1), Infinity, 'This month'];
    if (period === 'ever') return [0, Infinity, 'So far'];
    return [d0, Infinity, 'Today'];
  }
  // the forward record only: a replay is never counted as a result
  function closedIn(records, period, market, now) { var w = span(period, now); return (records || []).filter(function (r) { return r && r.src === 'live' && r.status !== 'open' && r.R != null && isFinite(+r.R) && r.endT * 1000 >= w[0] && r.endT * 1000 < w[1] && (!market || marketOf(r) === market); }); }
  function results(records, period, market, now, more) {
    var w = span(period, now), a = closedIn(records, period, market, now);
    var label = w[2] + (market ? ' on ' + name(market) : '') + ' (UTC)';
    if (!a.length) return label + (period === 'yesterday' ? ': no paper trade closed.' : ': no paper trade has closed yet.');
    var R = 0, won = 0, best = -Infinity, worst = Infinity;
    a.forEach(function (r) { var v = +r.R; R += v; if (v > 0) won++; best = Math.max(best, v); worst = Math.min(worst, v); });
    return label + ': ' + rr(R) + ' on ' + pl(a.length, 'closed trade') + ', ' + won + ' won (' + Math.round(100 * won / a.length) + '%). Best ' + rr(best) + ', worst ' + rr(worst) + '.' + (more ? ' ' + averages(a) : '') + ' Obsidian forward paper record, before costs.';
  }
  function averages(a) {
    var W = a.filter(function (r) { return +r.R > 0; }), L = a.filter(function (r) { return +r.R < 0; }), av = function (x) { return x.reduce(function (s, r) { return s + +r.R; }, 0) / x.length; };
    return 'The average win was ' + (W.length ? rr(av(W)) : 'none yet') + ', the average loss ' + (L.length ? rr(av(L)) : 'none yet') + ', ' + rr(av(a)) + ' a trade.';
  }
  function tradeRow(r) { var k = marketOf(r); return '• ' + (+r.side > 0 ? 'Buy ' : 'Sell ') + name(k) + ' at ' + px(k, r.entry) + ' · ' + rr(+r.R) + ' · closed ' + clock(r.endT * 1000); }
  function openTrades(records, market) {
    var a = (records || []).filter(function (r) { return r && r.status === 'open' && (!market || marketOf(r) === market); });
    if (!a.length) return 'No Obsidian paper trade is open' + (market ? ' on ' + name(market) : '') + ' right now.';
    return pl(a.length, 'open paper trade') + ':\n' + a.slice(0, 8).map(function (r) {
      var k = marketOf(r);
      return '• ' + (+r.side > 0 ? 'Buy ' : 'Sell ') + name(k) + ' at ' + px(k, r.entry) + ', stop ' + px(k, r.stop) + (r.target ? ', target ' + px(k, r.target) : '') + (r['float'] != null ? ' · ' + rr(+r['float']) : '');
    }).join('\n') + (a.length > 8 ? '\n…and ' + (a.length - 8) + ' more.' : '');
  }
  // the announced dates of the big releases after the weekly calendar's last day (UTC; copied from council/events.mjs, kept equal by
  // tests/pet-desk.test.mjs): that calendar holds one week, so "when is CPI" had no answer for most of a month
  var SCHED = [
    ['USD|CPI', '2027-01-13T13:30 2027-02-11T13:30 2027-03-10T13:30 2027-04-13T12:30 2027-05-12T12:30 2027-06-10T12:30 2027-07-14T12:30 2027-08-11T12:30 2027-09-14T12:30 2027-10-14T12:30 2027-11-10T13:30 2027-12-10T13:30'],
    ['USD|Non-Farm Payrolls', '2027-01-08T13:30 2027-02-05T13:30 2027-03-05T13:30 2027-04-02T12:30 2027-05-07T12:30 2027-06-04T12:30 2027-07-02T12:30 2027-08-06T12:30 2027-09-03T12:30 2027-10-08T12:30 2027-11-05T12:30 2027-12-03T13:30'],
    ['USD|FOMC rate decision', '2027-01-27T19:00 2027-03-17T18:00 2027-04-28T18:00 2027-06-09T18:00 2027-07-28T18:00 2027-09-15T18:00 2027-11-17T19:00'],
    ['USD|PCE price index', '2027-01-28T13:30 2027-02-25T13:30 2027-03-31T12:30 2027-04-29T12:30 2027-05-27T12:30 2027-06-25T12:30 2027-07-29T12:30 2027-08-25T12:30 2027-09-30T12:30 2027-10-28T12:30 2027-11-24T13:30 2027-12-22T13:30'],
    ['EUR|ECB rate decision', '2027-02-04T13:15 2027-03-18T13:15 2027-04-29T12:15 2027-06-10T12:15 2027-07-22T12:15 2027-09-09T12:15 2027-10-28T12:15 2027-12-16T13:15'],
    ['JPY|BoJ rate decision (time varies)', '2027-01-22T03:00 2027-03-18T03:00 2027-04-28T03:00 2027-06-11T03:00 2027-07-22T03:00 2027-09-22T03:00 2027-10-29T03:00 2027-12-17T03:00']
  ];
  function withSched(events) {
    var end = (events || []).reduce(function (m, e) { return Math.max(m, Date.parse(e && e.at) || 0); }, 0), out = (events || []).slice();
    SCHED.forEach(function (r) { r[1].split(' ').forEach(function (t) { t += ':00Z'; if (Date.parse(t) > end + 6 * 36e5) out.push({ key: r[0], at: t, sched: true }); }); });
    return out;
  }
  // the release a word names ("fed meeting", "jobs report"), as a test on the calendar's own titles
  var RELEASE = { nfp: 'non-farm|nonfarm', fomc: 'fomc|federal funds', ecb: 'ecb|main refinancing', boj: 'boj', boe: 'official bank rate|boe', rba: 'cash rate|rba', boc: 'overnight rate|boc', snb: 'snb', rbnz: 'official cash rate|rbnz' };
  var isRelease = function (key, title) { return !key || new RegExp(RELEASE[key] || key, 'i').test(title || ''); };
  function upcoming(events, now, ask) {
    var cur = ask.market && M[ask.market] ? [M[ask.market][4] || 'USD'].concat(M[ask.market][5] === 100000 ? [ask.market.slice(0, 3).toUpperCase()] : []) : null;
    var d0 = span('today', now)[0], from = ask.period === 'tomorrow' ? d0 + 864e5 : now - 30 * 6e4, to = ask.period === 'today' ? d0 + 864e5 : ask.period === 'tomorrow' ? d0 + 2 * 864e5 : ask.period === 'week' ? span('week', now)[0] + 7 * 864e5 : ask.period === 'month' ? Date.UTC(new Date(now).getUTCFullYear(), new Date(now).getUTCMonth() + 1, 1) : Infinity;
    var rows = [], ordered = true;
    for (var e of Array.isArray(events) ? events : []) {
      var t = Date.parse(e && e.at);
      if (!(t >= from && t < to)) continue;
      if (cur || ask.key) {
        var parts = String(e.key || '').split('|');
        if ((cur && cur.indexOf(parts[0]) < 0) || !isRelease(ask.key, parts[1])) continue;
      }
      if (rows.length && t < rows[rows.length - 1].time) ordered = false;
      rows.push({ time: t, event: e });
    }
    if (!ordered) rows.sort(function (a, b) { return a.time - b.time; });
    return rows.map(function (r) { return r.event; });
  }
  function eventLine(e, now) {
    var p = String(e.key).split('|'), t = Date.parse(e.at), left = (t - now) / 6e4;
    return p[0] + ' ' + p[1] + ' · ' + (left > 6 * 1440 ? new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' }) + ', ' : '') + clock(t) + (left > 0 ? ' (in ' + hm(left) + ')' : ' (just out)') + (e.actual != null ? ' · actual ' + e.actual : '') + (e.forecast ? ' · forecast ' + e.forecast : '') + (e.previous ? ' · previous ' + e.previous : '');
  }
  function newsText(events, now, ask) {
    var a = upcoming(events, now, ask);
    if (!a.length) return 'I see no matching release on the desk’s calendar' + (ask.period === 'today' ? ' for the rest of today' : ask.period === 'tomorrow' ? ' for tomorrow (UTC)' : ask.period === 'week' ? ' for the rest of this week' : ask.period === 'month' ? ' for the rest of this month' : '') + '.';
    a = a.slice(0, ask.key ? 1 : 4);
    return (ask.key || a.length === 1 ? 'Next' : 'Coming up') + ':\n' + a.map(function (e) { return '• ' + eventLine(e, now); }).join('\n') + (!ask.key && a.some(function (e) { return e.sched; }) ? '\nPast this week I only have the announced dates of the biggest releases.' : '');
  }
  // each session's UTC hours on date d from the city's own clock; the same function as the Desk's window.msSess (tests/session-hours.test.mjs)
  var sess = function (d) {
    var off = function (z) { var p = {}; new Intl.DateTimeFormat('en-GB', { timeZone: z, year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' }).formatToParts(d).forEach(function (x) { p[x.type] = +x.value; });
      return Math.round((Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - Math.floor(d / 6e4) * 6e4) / 36e5); };
    var of = function (z, a, b) { var o = off(z); return [(a - o + 24) % 24, (b - o + 24) % 24]; }, ny = of('America/New_York', 8, 17);
    return { Asia: of('Asia/Tokyo', 9, 18), London: of('Europe/London', 8, 17), 'New York': ny, week: ny[1] };
  };
  // the two days forex and gold do not trade: the trading day runs from 17:00 to 17:00 New York, so each starts the evening before (tests/session-hours.test.mjs)
  var shut = function (d) { var p = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', month: 'numeric', day: 'numeric' }).format(+d + 252e5); return p === '12/25' ? 'Christmas Day' : p === '1/1' ? 'New Year’s Day' : ''; };
  function sessions(now) {
    var d = new Date(now), h = d.getUTCHours() + d.getUTCMinutes() / 60, day = d.getUTCDay(), Z = sess(d);
    if (day === 6 || (day === 0 && h < Z.week) || (day === 5 && h >= Z.week)) return 'The forex and gold markets are closed for the weekend. They reopen on Sunday evening (17:00 in New York).';
    if (shut(d)) return shut(d) + ': the forex and gold markets are closed. They reopen at 17:00 in New York' + (day === 5 || (day === 4 && h >= Z.week) ? ' on Sunday' : '') + '.';
    var left = function (x) { return ((x - h + 24) % 24) * 60; };
    return ['Asia', 'London', 'New York'].map(function (n) { return [n, Z[n][0], Z[n][1]]; }).map(function (s) {
      var on = s[1] > s[2] ? h >= s[1] || h < s[2] : h >= s[1] && h < s[2];
      return s[0] + ': ' + (on ? 'open, closes in ' + hm(left(s[2])) : 'opens in ' + hm(left(s[1])));
    }).join('\n') + '\nOther holidays are not counted.';
  }
  // a day named in a question about opening hours, and what forex and gold do on it (24 Dec 2026: "is the market open on Christmas" gave today's sessions)
  var WD = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
  function dayWord(q) {
    var m = /\bchristmas eve\b/.test(q) ? '12-24' : /\b(?:christmas|xmas)\b/.test(q) ? '12-25' : /\bboxing day\b/.test(q) ? '12-26' : /\bnew year'?s? eve\b/.test(q) ? '12-31' : /\bnew year/.test(q) ? '1-1' : /\btomorrow\b/.test(q) ? 'tomorrow' : null;
    return m || (/\b(?:sun|mon|tues|wednes|thurs|fri|satur)day\b/.exec(q) || [null])[0];
  }
  function dayHours(on, now) {
    var d = new Date(now), d0 = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()), md = /^(\d+)-(\d+)$/.exec(on);
    if (on === 'tomorrow') d0 += 864e5; else if (md) { var y = d.getUTCFullYear(), t = Date.UTC(y, md[1] - 1, +md[2]); d0 = t < d0 ? Date.UTC(y + 1, md[1] - 1, +md[2]) : t; } else d0 += (WD.indexOf(on) - d.getUTCDay() + 7) % 7 * 864e5;
    var wd = new Date(d0).getUTCDay(), hol = shut(new Date(d0 + 432e5)), eve = shut(new Date(d0 + 432e5 + 864e5)), lab = new Date(d0).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
    var sunday = 'on Sunday at 17:00 in New York';
    return lab + (wd === 6 ? ': forex and gold are closed for the weekend. They reopen ' + sunday + '.' : hol && wd > 0 ? ' is ' + hol + ': forex and gold are closed. They reopen ' + (wd === 5 ? sunday : 'that evening at 17:00 in New York') + '.'
      : wd === 0 ? ': forex and gold are closed until 17:00 in New York' + (eve ? ', and stay closed that evening for ' + eve : '') + '.' : ': forex and gold are open' + (wd === 5 ? ' until 17:00 in New York, then closed for the weekend' : eve ? ' until 17:00 in New York at the latest, then closed for ' + eve : '') + '.') + ' Share index markets keep their own holidays, and brokers can close early.';
  }
  // the next opening of a session, for a reminder; a weekend day is skipped
  function opens(city, now) {
    for (var i = 0; i < 6; i++) { var d = new Date(now + i * 864e5), t = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), sess(d)[city][0]), wd = new Date(t).getUTCDay(); if (t > now && (wd > 0 && wd < 6 || (city === 'Asia' && wd === 0 && sess(d)[city][0] >= 22)) && !shut(new Date(t))) return t; }
    return null;
  }
  // what is public about the market right now, in a line, for a conversation: no trade, result or account of anybody
  async function mood(deps) {
    var now = deps.now(), ok = function (p) { return p.then(function (v) { return v; }, function () { return null; }); }, g = await Promise.all([ok(deps.bars('xau', '1d', 30)), ok(deps.json('macro/events.json'))]), d = realDays(g[0]), u = Array.isArray(g[1]) ? upcoming(g[1], now, {})[0] : null;
    return ['It is ' + clock(now) + '.', d.length > 1 ? priceText('xau', d, now).split(/ (?:Today’s|That day’s)/)[0] : '', sessions(now).split('\nOther')[0].replace(/\n/g, ', ') + '.', u ? 'Next release: ' + eventLine(u, now) + '.' : ''].filter(Boolean).join(' ');
  }
  function positionSize(a) {
    var k = a.market;
    if (!k) return 'Which market? For example: “size for 1% of 10000 with a 50 pip stop on EUR/USD”.';
    var m = M[k], cash = a.cash || (a.pct && a.account ? a.account * a.pct / 100 : 0);
    if (!m || !m[5]) return 'Contract sizes for ' + name(k) + ' differ between brokers, so I won’t guess a lot size. Check the value of one point on your broker, then: lots = money at risk ÷ (stop in points × point value per lot).';
    if (!cash) return 'How much money is at risk? Say “risk $100”, or “1% of 10000”.';
    var move = a.move || (a.pips ? a.pips * m[3] : 0);
    if (!move) return 'Where is the stop? Give it in pips, or as a price distance such as “stop $5”. No trade without a stop.';
    var perLot = move * m[5];   // in the quote currency
    return { cash: cash, move: move, perLot: perLot, quote: m[4], market: k, pct: a.pct, account: a.account };
  }
  // rate: how many dollars one unit of the quote currency is worth
  function sizeText(s, rate) {
    var lots = Math.floor(s.cash / (s.perLot * rate) * 100 + 1e-9) / 100, pips = s.move / M[s.market][3];
    var head = 'Risking $' + s.cash.toLocaleString('en-US', { maximumFractionDigits: 2 }) + (s.pct ? ' (' + s.pct + '%)' : '') + ' on ' + name(s.market) + ' with a stop ' + (s.market === 'xau' || s.market === 'xag' ? '$' + +s.move.toFixed(3) + ' away' : +pips.toFixed(1) + ' pips away') + ': ';
    if (lots < 0.01) return head + 'even 0.01 lot risks more than that. Use a larger risk or skip the trade.';
    return head + lots.toFixed(2) + ' lots (actual risk about $' + (lots * s.perLot * rate).toFixed(2) + ' before spread and slippage).\nAssumes ' + M[s.market][5].toLocaleString('en-US') + ' units in one lot and a dollar account: check your broker’s contract size.' + (s.pct > 2 ? '\nThat is more than 2% on one trade, which is a lot.' : '');
  }
  // the days a market really traded: the UTC Sunday candle of these markets holds two hours, so it is no "previous day" and no normal day
  // (23 Dec 2026, as on the charts and Markets). The newest candle stays: on a Sunday evening it is today.
  function realDays(j) { var b = j && j.bars || []; return b.filter(function (x, i) { return i === b.length - 1 || new Date(x.time * 1000).getUTCDay() !== 0; }); }
  // the market is shut and the newest candle is an older day: its name, else ''
  function oldDay(b, now) { return Number.isFinite(b.time) && Math.floor(b.time / 86400) < Math.floor(now / 864e5) ? new Date(b.time * 1000).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }) : ''; }
  function priceText(k, daily, now) {
    var b = daily[daily.length - 1], p = daily[daily.length - 2], ch = (b.close - p.close) / p.close * 100;
    var was = oldDay(b, now);
    return name(k) + (was ? ' closed at ' : ' is ') + px(k, b.close) + (was ? ' on ' + was : '') + ', ' + (ch >= 0 ? 'up ' : 'down ') + Math.abs(ch).toFixed(2) + '% on the previous day’s close. ' + (was ? 'That day’s range ' : 'Today’s range so far ') + px(k, b.low) + ' – ' + px(k, b.high) + '. OANDA mid price; days run on UTC.';
  }
  function levelsText(k, d, now) {
    var was = oldDay(d[d.length - 1], now);
    var b = d[d.length - 1], p = d[d.length - 2], wk = d.slice(-6, -1), n = d.slice(-15, -1);
    var atr = n.reduce(function (s, x, i) { var c = i ? n[i - 1].close : x.open; return s + Math.max(x.high - x.low, Math.abs(x.high - c), Math.abs(x.low - c)); }, 0) / n.length;
    return name(k) + ' levels (price ' + px(k, b.close) + '):\n• ' + (was ? 'The day before ' + was : 'Previous day') + ': high ' + px(k, p.high) + ', low ' + px(k, p.low) + ', close ' + px(k, p.close)
      + '\n• ' + (was ? 'The 5 days before ' + was : 'Last 5 days') + ': high ' + px(k, Math.max.apply(null, wk.map(function (x) { return x.high; }))) + ', low ' + px(k, Math.min.apply(null, wk.map(function (x) { return x.low; })))
      + '\n• ' + (was || 'Today so far') + ': high ' + px(k, b.high) + ', low ' + px(k, b.low)
      + '\n• A normal day moves about ' + px(k, atr) + ' (14-day ATR); ' + (was || 'today has') + ' used ' + Math.round((b.high - b.low) / atr * 100) + '% of it.';
  }

  // a day or a week that is over: its close against the close before it, and its range
  function pastText(k, d, now, week) {
    var t0 = span('today', now)[0] / 1000, a = week ? span('week', now)[0] / 1000 - 7 * 86400 : t0 - 86400, z = week ? a + 7 * 86400 : t0;
    var i = d.findIndex(function (x) { return x.time >= a && x.time < z; }), L = d.filter(function (x) { return x.time >= a && x.time < z; });
    if (!L.length) return name(k) + ' did not trade ' + (week ? 'last week' : 'yesterday') + ' (UTC).'; if (i < 1) return 'I don’t have enough candles for that.';
    var c = L[L.length - 1].close, ch = (c / d[i - 1].close - 1) * 100;
    return name(k) + ' closed ' + (week ? 'last week' : 'yesterday') + ' at ' + px(k, c) + ', ' + (ch >= 0 ? 'up ' : 'down ') + Math.abs(ch).toFixed(2) + '% on the ' + (week ? 'week' : 'day') + '. Range ' + px(k, Math.min.apply(null, L.map(function (x) { return x.low; }))) + ' – ' + px(k, Math.max.apply(null, L.map(function (x) { return x.high; }))) + '. OANDA mid price; days run on UTC.';
  }
  var atrOf = function (d) { var n = d.slice(-15, -1); return n.reduce(function (s, x, i) { var c = i ? n[i - 1].close : x.open; return s + Math.max(x.high - x.low, Math.abs(x.high - c), Math.abs(x.low - c)); }, 0) / n.length; };
  function rangeLine(k, d, now) {
    var b = d[d.length - 1], was = oldDay(b, now), r = b.high - b.low, a = atrOf(d), u = r / a;
    return name(k) + (was ? ' moved ' : ' has moved ') + px(k, r) + (was ? ' on ' + was : ' today') + ', from ' + px(k, b.low) + ' to ' + px(k, b.high) + '. A normal day is about ' + px(k, a) + ', so ' + (was ? 'that was ' : 'it has used ') + Math.round(u * 100) + '% of one. ' + (u > 1.3 ? 'That is a wide day: stops need more room.' : u < 0.5 ? 'That is quiet' + (was ? '.' : ' so far.') : 'That is an ordinary day.');
  }
  function gapTo(k, d, p) {
    var c = d[d.length - 1].close, g = p - c; if (!(p > c / 3 && p < c * 3)) return px(k, p) + ' is nowhere near ' + name(k) + ' (' + px(k, c) + '). Did you mean another market?';
    return name(k) + ' is ' + px(k, c) + ', so ' + px(k, p) + ' is ' + px(k, Math.abs(g)) + ' ' + (g >= 0 ? 'above' : 'below') + ' (' + Math.abs(g / c * 100).toFixed(2) + '%). That is ' + (Math.abs(g) / atrOf(d)).toFixed(1) + ' normal days of movement.';
  }
  function gapLine(k, d) { var c = d[d.length - 1].close, p = d[d.length - 2]; return 'Price ' + px(k, c) + ': ' + px(k, Math.abs(p.high - c)) + (c > p.high ? ' above' : ' below') + ' the previous day’s high, ' + px(k, Math.abs(c - p.low)) + (c >= p.low ? ' above' : ' below') + ' its low'; }
  // which lists of headlines speak about a market
  var NEWSKEY = function (k) { return /^[a-z]{6}$/.test(k) && M[k] && M[k][5] === 100000 ? [k.slice(0, 3), k.slice(3)].filter(function (x) { return x !== 'usd'; }) : [{ nas100: 'spx500', us30: 'spx500' }[k] || k]; };

  /* What to tap next: under each answer, and after a sentence I could not read. Whole commands, so each one is understood. */
  function next(a) {
    var k = a && a.market && M[a.market] ? name(a.market) : null, n = k ? (/^[A-Z]{3}\//.test(k) ? k : k.toLowerCase()) : 'gold', c = n.charAt(0).toUpperCase() + n.slice(1), i = a && a.intent;
    if (i === 'price') return ['Why is ' + n + ' moving?', 'Levels for ' + n, 'Get me ready for ' + n];
    if (i === 'why' || i === 'heads') return ['Levels for ' + n, 'Trend on ' + n, 'When is the next news?'];
    if (i === 'levels' || i === 'gap' || i === 'range') return ['Trend on ' + n, 'Mark yesterday’s high and low on ' + n, 'Why is ' + n + ' moving?'];
    if (i === 'trend') return ['Levels for ' + n, 'Open ' + n + ' 1h', 'When is the next news?'];
    if (i === 'argue') return ['Levels for ' + n, 'When is the next news?', 'Trend on ' + n];
    if (i === 'advice') return ['Argue against buying ' + n, 'Levels for ' + n, 'Calculate lot size for ' + n, 'Is it safe to trade now?'];
    if (i === 'news' || i === 'safe' || i === 'session') return ['Remind me 10 minutes before the next news', 'Gold headlines', 'Is it safe to trade now?'].filter(function (x) { return i !== 'safe' || !/safe/.test(x); });
    if (i === 'results' || i === 'pick' || i === 'closed' || i === 'open') return ['Open trades', 'Last 5 trades', 'Best trade this month', 'How did we do this week?'].filter(function (x) { return !(i === 'open' && /^Open/.test(x)) && !(i === 'closed' && /^Last/.test(x)) && !(i === 'pick' && /^Best/.test(x)) && !(i === 'results' && /^How/.test(x)); });
    if (i === 'movers' || i === 'strength' || i === 'versus') return ['Strongest currency today', 'Which market moved most today?', 'Gold headlines'].filter(function (x) { return !(i === 'strength' && /^Strong/.test(x)) && !(i === 'movers' && /^Which/.test(x)); });
    if (i === 'econ' || i === 'bank') return ['When is the next news?', 'Why is gold moving?', 'Strongest currency today'];
    if (i === 'calm') return ['Remind me in 30 minutes to look again', 'Open the journal'];
    if (i === 'brief') return ['Why is gold moving?', 'Open trades', 'Is it safe to trade now?'];
    if (i === 'say' || i === 'help') return ['Brief me', 'Why is gold moving?', 'What can you do?'].filter(function (x) { return i !== 'help' || !/^What/.test(x); });
    if (i === 'size' || i === 'term') return [];
    return [c + ' price', 'Levels for ' + n, 'Why is ' + n + ' moving?', 'What can you do?'];
  }

  var HELP = 'I can do:\n• “start my session”: I sit with you, keep your limits, talk a trade through before you take it and tell you what your trades do\n• “get me ready for gold”: the chart, the key levels, the trend and today’s news\n• “open gold 15m, add rsi and ema 200, mark yesterday’s high and low”, from any page\n• “gold, silver and nasdaq side by side” or “gold on 5m, 15m and 1h”\n• “draw a line at 3,600”, “remove your lines”, “start a replay from 3 days ago”\n• “save this layout as London”, “open layout London”\n• “save routine london: open gold 15m, add vwap, mark last week”, then “run london routine”; “again”\n• “alert me when gold drops below 3,550”\n• “remind me in 30 minutes to check gold”, “10 minutes before CPI”\n• “add … to my list”, “my list”, “undo that”\n• “dark mode”, “deep water”, “colour blue”\n• “my account is 10000”, “I risk 1%”, then “size for 50 pip stop on EUR/USD”\n• “turn on the trap spotter”, “find a chart twin”, “play big days”, “mark the structure”, “zoom out”\n• “tell me when London opens”\nI can answer:\n• “why is gold falling”, “gold headlines”, “should I buy gold” (facts, never a call)\n• “is it safe to trade now”, “how far to 3,650”, “gold vs silver”, “strongest currency”\n• “last 5 trades”, “best trade this month”, “fed rate”, “inflation”, “what is a pullback”\n• “what moved today”\n• “brief me”\n• “how did we do today / this week”\n• “open trades”\n• “gold price”, “levels for gold”, “trend on EUR/USD”\n• “next news”, “when is CPI”\n• “sessions”\n• “size for 1% of 10000, 50 pip stop on EUR/USD”\n• “positioning on gold”, “is the system running”\nThen follow up: “and silver?”';

  async function run(a, deps) {
    var now = deps.now(), safe = function (p) { return p.then(function (v) { return v; }, function () { return null; }); };
    var json = function (path) { return safe(deps.json(path)); };
    var daily = async function (k) { var j = await safe(deps.bars(k, '1d', 30)); var d = realDays(j); return d.length > 15 ? d : null; };
    var none = function (what) { return 'I can’t read ' + what + ' just now (it may not be shared with this account). Nothing is guessed.'; };
    if (a.intent === 'help') return HELP;
    if (a.intent === 'say') return CHAT[a.key][1];
    if (a.intent === 'calm') return 'Step away before the next click. A loss is paid for; the trade taken to win it back is the expensive one.\n• Stop for today after two or three losses in a row. The market opens again tomorrow.\n• Write down the last trade in the Journal: was it your setup, or a reaction?\n• Come back with half the size until one trade has gone by the plan.\nSay “remind me in 30 minutes to look again” and I keep the time for you.';
    if (a.intent === 'term') {
      var ev0 = /^(?:cpi|pce|ppi|nfp\||fomc|gdp)/.test(TERMS[a.key][0]) ? await json('macro/events.json') : null, nx = Array.isArray(ev0) ? upcoming(withSched(ev0), now, { key: TERMS[a.key][0].split('|')[0] })[0] : null;
      return TERMS[a.key][1] + (nx ? '\nNext: ' + eventLine(nx, now) : '');
    }
    if (a.intent === 'argue') {
      var gb = await Promise.all([daily(a.market), json('macro/events.json')]), hs = deps.held ? deps.held() : [], mineH = hs.find(function (h) { return h[0] === a.market; }), sd = a.side || (mineH && mineH[1]); if (!gb[0]) return none('the ' + name(a.market) + ' candles');
      if (!sd) return 'Against which side? Say “argue against buying ' + (/\//.test(name(a.market)) ? name(a.market) : name(a.market).toLowerCase()) + '” or “against selling”.';
      var pts = against({ market: a.market, side: sd }, gb[0], gb[1], a.side ? hs : hs.filter(function (h) { return h !== mineH; }), now), it = (sd === 'sell' ? 'selling ' : 'buying ') + (/\//.test(name(a.market)) ? name(a.market) : name(a.market).toLowerCase());
      return pts.length ? 'The case against ' + it + ':\n' + pts.slice(0, 4).map(function (t) { return '• ' + t; }).join('\n') + '\nIf the trade still stands after that, it is yours: keep the stop where the idea is wrong.' : 'I looked for a case against ' + it + ' in the trend, the levels, today’s range, the calendar and your open trades, and found none. That is not a reason to take it.';
    }
    if (a.intent === 'advice') {
      var parts = await Promise.all([run({ intent: 'trend', market: a.market }, deps), daily(a.market), json('macro/events.json')]), d1 = parts[1], nr = Array.isArray(parts[2]) ? upcoming(parts[2], now, { market: a.market })[0] : null;
      return 'That decision is yours: I don’t give buy or sell calls. What I can put in front of you:\n• ' + parts[0] + (d1 ? '\n• ' + gapLine(a.market, d1) : '') + (nr ? '\n• Next release: ' + eventLine(nr, now) : '') + '\nNo entry without a stop. Tell me the stop and I size it.';
    }
    if (a.intent === 'safe') {
      var ev1 = await json('macro/events.json'), soon1 = Array.isArray(ev1) ? upcoming(ev1, now, {}).filter(function (e) { return /^(USD|ALL)\|/.test(e.key) && Date.parse(e.at) - now < 2 * 36e5; }) : null, sx = sessions(now), shutNow = /closed/.test(sx.split('\n')[0]);
      return (shutNow ? sx.split('\n')[0] : (!soon1 ? 'I can’t read the calendar just now, so check it yourself.' : soon1.length ? 'Careful: a US release is close. Spreads widen and stops can slip around it.\n• ' + eventLine(soon1[0], now) : 'No US release in the next two hours on the desk’s calendar.') + '\n' + sx.split('\nOther')[0].replace(/\n/g, ' · ')) + '\nWhether it is a good trade depends on your setup and your stop, which I can’t see.';
    }
    if (a.intent === 'why' || a.intent === 'heads') {
      var g = await Promise.all([daily(a.market), json('macro/market-news.json'), json('macro/events.json')]), nk = NEWSKEY(a.market), H = [];
      nk.forEach(function (k) { H = H.concat((g[1] && g[1].markets && g[1].markets[k]) || []); });
      H = H.filter(function (x, i) { return x && x.title && now - Date.parse(x.at) < 36 * 36e5 && !/\bprice today\b|how to |forecast for \d{4}/i.test(x.title) && H.findIndex(function (y) { return y.title === x.title; }) === i; });
      var ch = g[0] ? (g[0][g[0].length - 1].close / g[0][g[0].length - 2].close - 1) * 100 : 0;
      if (a.intent === 'why') { var way = ch < 0 ? /\b(?:fall|fell|drop|slip|declin|lower|retreat|down|slump|tumbl|slid|sink|weigh|pressure|loss)/i : /\b(?:ris|rose|gain|climb|rall|higher|jump|up|surg|record|advance|rebound|soar)/i; H.sort(function (x, y) { return way.test(y.title) - way.test(x.title) || Date.parse(y.at) - Date.parse(x.at); }); }
      else H.sort(function (x, y) { return Date.parse(y.at) - Date.parse(x.at); });
      var hl = H.slice(0, a.intent === 'why' ? 3 : 5).map(function (x) { return '• ' + x.title + ' (' + x.src + ', ' + hm((now - Date.parse(x.at)) / 6e4) + ' ago)'; }).join('\n');
      if (a.intent === 'heads') return hl ? 'Latest headlines on ' + name(a.market) + ':\n' + hl : g[1] ? 'I see no headline on ' + name(a.market) + ' from the last day and a half.' : none('the headlines');
      if (!g[0] && !hl) return none('the ' + name(a.market) + ' candles or its headlines');
      var out = g[0] ? priceText(a.market, g[0], now).split(/ (?:Today’s|That day’s)/)[0] : '', wrong = g[0] && a.down && Math.abs(ch) >= 0.05 && (a.down > 0) !== (ch < 0);
      if (wrong) out += ' So on the day it is ' + (ch > 0 ? 'up' : 'down') + ', not ' + (ch > 0 ? 'down' : 'up') + '.';
      var past = (Array.isArray(g[2]) ? g[2] : []).filter(function (e) { var t = Date.parse(e && e.at); return t <= now && now - t < 24 * 36e5 && /^USD\|/.test(e.key) && /CPI|PCE|Non-Farm|Unemployment|GDP|Retail|PMI|Federal Funds|PPI|FOMC/i.test(e.key); }).slice(-3);
      return out + (past.length ? '\nUS releases in the last 24 hours:\n' + past.map(function (e) { return '• ' + String(e.key).split('|')[1] + ' · ' + clock(Date.parse(e.at)) + (e.actual != null ? ' · actual ' + e.actual : '') + (e.forecast ? ' · forecast ' + e.forecast : ''); }).join('\n') : '')
        + (hl ? '\nWhat the headlines say:\n' + hl : g[1] ? '\nI see no headline that explains it.' : '\nI can’t read the headlines just now, so I won’t guess at the reason.') + (hl || past.length ? '\nThese came at the same time. That does not prove they moved it.' : '');
    }
    if (a.intent === 'bank') {
      var cb = await json('macro/cbrates.json'), rt = cb && cb.rates && cb.rates[a.key]; if (!rt) return none('the central bank rates');
      var mon = function (s) { return new Date(s + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }); };
      return rt.bank + ': ' + (rt.range ? rt.range[0].toFixed(2) + '% to ' + rt.range[1].toFixed(2) : +rt.rate.toFixed(3)) + '%. Last change: ' + (rt.chg > 0 ? 'up ' : 'down ') + (Math.abs(rt.chg) / 100).toFixed(2) + ' points on ' + mon(rt.changed) + '. Read on ' + mon(rt.asOf) + '.';
    }
    if (a.intent === 'econ') {
      var us = await json('macro/us-economy.json'); if (!us || !us.econ) return none('the US figures');
      var mo = function (s, f) { return new Date(s + 'T00:00:00Z').toLocaleDateString('en-GB', { day: f === 'w' ? 'numeric' : undefined, month: 'long', year: 'numeric', timeZone: 'UTC' }); }, un = function (e, v) { return v == null ? 'none' : (v < 0 ? '−' : '') + Math.abs(v).toLocaleString('en-US') + (e.unit === '%' ? '%' : e.unit === 'k' ? ' thousand' : e.unit === 'm' ? ' million' : ''); };
      return 'United States:\n' + a.key.split(',').filter(function (k) { return us.econ[k]; }).map(function (k) { var e = us.econ[k]; return '• ' + e.label + ' (' + e.sub + '): ' + un(e, e.v) + (e.f === 'w' ? ' in the week to ' : ' in ') + mo(e.date, e.f) + ', ' + un(e, e.prev) + ' the time before'; }).join('\n') + '\nLatest revised figures from FRED.';
    }
    if (a.intent === 'strength') {
      var P = [['eurusd', 'EUR', 1], ['gbpusd', 'GBP', 1], ['audusd', 'AUD', 1], ['nzdusd', 'NZD', 1], ['usdjpy', 'JPY', -1], ['usdcad', 'CAD', -1], ['usdchf', 'CHF', -1]];
      var mv = (await Promise.all(P.map(async function (p) { var j = await safe(deps.bars(p[0], '1d', 4)), b = realDays(j).slice(-2); return b.length === 2 ? [p[1], p[2] * (b[1].close / b[0].close - 1) * 100, oldDay(b[1], now)] : null; }))).filter(Boolean);
      if (mv.length < 5) return none('enough currency pairs');
      var was2 = mv[0][2]; mv.push(['USD', 0]); var mean = mv.reduce(function (s, x) { return s + x[1]; }, 0) / mv.length;
      mv = mv.map(function (x) { return [x[0], x[1] - mean]; }).sort(function (x, y) { return y[1] - x[1]; });
      return (was2 ? 'On ' + was2 : 'Today') + ', strongest first (against the average of the ' + mv.length + '):\n' + mv.map(function (x) { return '• ' + x[0] + ' ' + (x[1] >= 0 ? '+' : '−') + Math.abs(x[1]).toFixed(2) + '%'; }).join('\n') + '\nWhat has happened so far, not what comes next.';
    }
    if (a.intent === 'versus') {
      var V = await Promise.all([daily(a.market), daily(a.other)]); if (!V[0] || !V[1]) return none('both sets of candles');
      var row = function (k, d) { var c = d[d.length - 1].close, pc = function (n) { var v = (c / d[d.length - 1 - n].close - 1) * 100; return (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(2) + '%'; }; return '• ' + name(k) + ' ' + px(k, c) + ': day ' + pc(1) + ', 5 days ' + pc(5) + ', 15 days ' + pc(15); };
      return name(a.market) + ' against ' + name(a.other) + ':\n' + row(a.market, V[0]) + '\n' + row(a.other, V[1]) + '\nSay “' + name(a.market).toLowerCase() + ' and ' + name(a.other).toLowerCase() + ' side by side” to see both charts.';
    }
    if (a.intent === 'gap' || a.intent === 'range') { var dg = await daily(a.market); return dg ? (a.intent === 'range' ? rangeLine(a.market, dg, now) : gapTo(a.market, dg, a.price)) : none('the ' + name(a.market) + ' candles'); }
    if (a.intent === 'pick' || a.intent === 'closed') {
      var dk = await json('obsidian/desk.json'); if (!dk || !dk.records) return none('the Obsidian trades');
      if (a.intent === 'closed') { var cl = closedIn(dk.records, 'ever', a.market, now).sort(function (x, y) { return y.endT - x.endT; }).slice(0, a.n); return cl.length ? (cl.length === 1 ? 'The last closed trade' : 'The last ' + cl.length + ' closed trades') + (a.market ? ' on ' + name(a.market) : '') + ':\n' + cl.map(tradeRow).join('\n') + '\nObsidian forward paper record, before costs.' : 'No paper trade has closed yet' + (a.market ? ' on ' + name(a.market) : '') + '.'; }
      var pk = closedIn(dk.records, a.period, a.market, now).sort(function (x, y) { return a.worst ? x.R - y.R : y.R - x.R; })[0], lab = span(a.period, now)[2];
      return pk ? lab + '’s ' + (a.worst ? 'worst' : 'best') + ' trade:\n' + tradeRow(pk) + '\nObsidian forward paper record, before costs.' : lab + ': no paper trade closed.';
    }
    if (a.intent === 'session' && a.on) return dayHours(a.on, now);
    if (a.intent === 'session') return (a.clock ? ['New York', 'London', 'Tokyo'].map(function (c) { return c + ' ' + new Date(now).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: { 'New York': 'America/New_York', London: 'Europe/London', Tokyo: 'Asia/Tokyo' }[c] }); }).join(' · ') + '\n' : '') + sessions(now);
    if (a.intent === 'movers') {
      var keys = ['xau', 'xag', 'eurusd', 'gbpusd', 'usdjpy', 'audusd', 'nas100', 'spx500', 'wtico'];
      var all = await Promise.all(keys.map(async function (k) { var j = await safe(deps.bars(k, '1d', 4)), b = realDays(j).slice(-2); return b.length === 2 ? [k, (b[1].close - b[0].close) / b[0].close * 100, oldDay(b[1], now)] : null; }));
      var open2 = all.filter(function (x) { return x && !x[2]; }), got2 = (open2.length ? open2 : all.filter(Boolean)).sort(function (x, y) { return Math.abs(y[1]) - Math.abs(x[1]); });
      return got2.length ? (open2.length ? 'Biggest movers today' : 'The markets are closed. Biggest movers on ' + got2[0][2]) + ':\n' + got2.slice(0, 5).map(function (x) { return '• ' + name(x[0]) + ' ' + (x[1] >= 0 ? '+' : '−') + Math.abs(x[1]).toFixed(2) + '%'; }).join('\n') : none('the candles');
    }
    if (a.intent === 'results' || a.intent === 'open') {
      var d = await json('obsidian/desk.json');
      if (!d || !d.records) return none('the Obsidian trades');
      return a.intent === 'open' ? openTrades(d.records, a.market) : results(d.records, a.period || 'today', a.market, now, a.more);
    }
    if (a.intent === 'news') { var ev = await json('macro/events.json'); return Array.isArray(ev) ? newsText(withSched(ev), now, a) : none('the calendar'); }
    if (a.intent === 'price' || a.intent === 'levels') {
      var b = await daily(a.market);
      if (!b) return none('the ' + name(a.market) + ' candles');
      var text = (a.intent === 'price' ? priceText : levelsText)(a.market, b, now);
      deps.observeDaily?.(b.at(-1),b.at(-2));
      return text;
    }
    if (a.intent === 'past') { var bp = await daily(a.market); return bp ? pastText(a.market, bp, now, a.week) : none('the ' + name(a.market) + ' candles'); }
    if (a.intent === 'trend') {
      var sn = await json('snapshot.json'), t = sn && sn.markets && sn.markets[a.market] && sn.markets[a.market].trend;
      if (!t) return 'The desk doesn’t read a trend for ' + name(a.market) + '. Open it in X Charts to mark the structure.';
      var say = function (v) { return v > 0 ? 'up' : v < 0 ? 'down' : 'sideways'; };
      return name(a.market) + ' structure as the desk reads it: daily ' + say(t['1d']) + ', 4-hour ' + say(t['4h']) + ', 1-hour ' + say(t['1h']) + '. A reading of what has happened, not a forecast.';
    }
    if (a.intent === 'cot') {
      var ck = COT[a.market] || a.market, c = await json('macro/cot.json'), x = c && (c.markets || []).find(function (y) { return y.k === ck; });
      if (!c) return none('the positioning file');
      if (!x) return 'There is no positioning figure for ' + name(a.market) + ' on the desk.';
      return name(a.market) + ' positioning (' + x.who + ', as of ' + x.asOf + '): net ' + Number(x.net).toLocaleString('en-US') + ' contracts, ' + (x.chg1 >= 0 ? '+' : '') + Number(x.chg1).toLocaleString('en-US') + ' on the week.' + (/^usd/.test(a.market) ? ' The futures are on the ' + a.market.slice(3).toUpperCase() + ' itself: a net short there leans to a higher ' + name(a.market) + '.' : '') + ' Background only: the desk’s study found no edge in it.';
    }
    if (a.intent === 'health') {
      var h = await json('health.json');
      if (!h || !h.brief) return none('the health check');
      return (h.brief.status === 'ok' ? 'The last health check was clean.' : 'The last health check found problems: ' + h.brief.line) + '\nChecked ' + hm((now - Date.parse(h.at)) / 6e4) + ' ago.';
    }
    if (a.intent === 'size') {
      const ctx=sizeContexts.get(a);
      if(a.sizeIssue||ctx&&!validSize(ctx))return expiredSize;
      if(ctx?.issue)return ctx.issue;
      var s = positionSize(a), at = '';
      if (typeof s === 'string') return s;
      // "stop at 3,640" is a price, not a distance: measured from the entry given, else from the price now
      if (a.move && ctx?.mode!=='distance') {
        var pj = a.entry ? null : await safe(deps.bars(a.market, '1h', 2)), from = a.entry || (pj && pj.bars && pj.bars.length && pj.bars[pj.bars.length - 1].close);
        if(ctx&&!validSize(ctx))return expiredSize;
        if(ctx?.mode==='price'&&!(Number.isFinite(from)&&from>0))return none('the entry reference for that stop price');
        if (from && (ctx?.mode==='price'||a.move > from * 0.5)) {
          var gap = Math.abs(from - a.move); if (!(gap > 0)) return 'The stop is at the entry. Give me a stop some distance away.';
          at = 'Stop at ' + px(a.market, a.move) + (a.entry ? ', entry ' + px(a.market, from) : ', measured from the price now, ' + px(a.market, from)) + '.\n';
          s = positionSize(Object.assign({}, a, { move: gap }));
        }
      }
      if (s.quote === 'USD') return at + sizeText(s, 1);
      var leg = M[s.quote.toLowerCase() + 'usd'] ? [s.quote.toLowerCase() + 'usd', false] : ['usd' + s.quote.toLowerCase(), true];
      var lj = await safe(deps.bars(leg[0], '1h', 2)), last = lj && lj.bars && lj.bars.length && lj.bars[lj.bars.length - 1].close;
      if(ctx&&!validSize(ctx))return expiredSize;
      return last ? at + sizeText(s, leg[1] ? 1 / last : last) : none('the exchange rate I need for ' + s.quote);
    }
    if (a.intent === 'brief') {
      var got = await Promise.all([json('obsidian/desk.json'), json('macro/events.json'), json('health.json'), daily('xau')]);
      var lines = [];
      if (got[3]) lines.push(priceText('xau', got[3], now).split(/ (?:Today’s|That day’s)/)[0]);
      if (got[0] && got[0].records) { lines.push(results(got[0].records, 'today', null, now).replace(' Obsidian forward paper record, before costs.', '')); lines.push(openTrades(got[0].records)); }
      if (Array.isArray(got[1])) { var u = upcoming(got[1], now, {}); if (u.length) lines.push('Next release: ' + eventLine(u[0], now)); }
      if (got[2] && got[2].brief && got[2].brief.status !== 'ok') lines.push('Needs a look: ' + got[2].brief.line);
      lines.push(sessions(now).split('\nOther')[0].replace(/\n/g, ' · '));
      return lines.join('\n\n');
    }
    return null;
  }

  // a release close enough to matter: within 30 minutes, for the currencies that move gold and the dollar
  function headsUp(events, now, held) {
    var e = upcoming(events, now, {}).find(function (x) { var left = Date.parse(x.at) - now; return left > 0 && left <= 30 * 6e4 && /^(USD|ALL)\|/.test(x.key); });
    if (!e) return null; var mine = (held || []).filter(function (h, i, l) { return (legsOf(h[0], h[1]).some(function (x) { return x[0] === 'USD' || x[0] === 'metals'; }) || /^(nas100|spx500|us30)$/.test(h[0])) && l.findIndex(function (y) { return y[0] === h[0]; }) === i; }).map(function (h) { return name(h[0]); });
    return { id: (e.id || e.key + e.at) + (mine.length ? '|held' : ''), text: String(e.key).split('|').join(' ') + ' in ' + hm((Date.parse(e.at) - now) / 6e4) + (mine.length ? '. You hold ' + (mine.length > 2 ? mine.length + ' trades it can move' : mine.join(' and ')) : ''), detail: eventLine(e, now) + '\nSpreads widen and stops can slip around a release.' + (mine.length ? '\nYou hold ' + mine.join(', ') + '. Decide before it comes out: keep it with the stop where it is, or take it off. Moving the stop away is never the answer.' : '') };
  }

  // the figures that speak against a trade, strongest first (24 Dec 2026, owner: "argues against your trade before you take it"). Facts only; no figure, no argument.
  // a: { market, side: 'buy' | 'sell', entry, stop, target }; d: daily candles; held: [[market, side]] of the member's own open trades
  function legsOf(k, s) { var m = M[k], d = s === 'sell' ? -1 : 1; if (!m) return []; if (k === 'xau' || k === 'xag') return [['metals', d], ['USD', -d]]; if (m[5] === 100000) return [[k.slice(0, 3).toUpperCase(), d], [k.slice(3).toUpperCase(), -d]]; return /^(nas100|spx500|us30|de40|uk100|jp225)$/.test(k) ? [['shares', d]] : [[k, d]]; }
  function against(a, d, events, held, now) {
    var k = a.market, s = a.side === 'sell' ? -1 : 1, buy = s > 0, L = [], n = name(k), say = function (w, t) { L.push([w, t]); };
    if (d && d.length > 21) {
      var p = d.slice(0, -1), t = d[d.length - 1], old = oldDay(t, now), atr = 0, i; for (i = p.length - 14; i < p.length; i++) atr += Math.max(p[i].high, p[i - 1].close) - Math.min(p[i].low, p[i - 1].close); atr /= 14;
      var c = +a.entry > 0 ? +a.entry : t.close, avg = p.slice(-20).reduce(function (x, b) { return x + b.close; }, 0) / 20, hi = Math.max.apply(null, p.slice(-20).map(function (b) { return b.high; })), lo = Math.min.apply(null, p.slice(-20).map(function (b) { return b.low; })), y = p[p.length - 1];
      if (s * (c - avg) < -0.25 * atr) say(9, 'The daily trend is the other way: ' + n + ' is ' + (buy ? 'below' : 'above') + ' its 20-day average (' + px(k, avg) + ').');
      var ran = s * (c - (buy ? t.low : t.high)); if (!old && ran > 0.8 * atr) say(8, 'You are late: it has already ' + (buy ? 'risen ' : 'fallen ') + px(k, ran) + ' today, and a normal day is ' + px(k, atr) + '.');
      var ext = buy ? hi : lo, room = s * (ext - c), yx = buy ? y.high : y.low, yr = s * (yx - c), up = buy ? 'high' : 'low';
      if (room >= 0 && room < 0.35 * atr) say(7, 'The 20-day ' + up + ' at ' + px(k, ext) + ' is only ' + px(k, room) + ' away, a place where price often turns.'); else if (yr > 0 && yr < 0.2 * atr) say(4, 'Yesterday’s ' + up + ' at ' + px(k, yx) + ' is in the way, ' + px(k, yr) + ' from your entry.');
      if (+a.stop > 0) { var r = Math.abs(c - a.stop); if (r < 0.12 * atr) say(6, 'Your stop is ' + px(k, r) + ' away and a normal day moves ' + px(k, atr) + ': ordinary noise can take it.');
        if (+a.target > 0) { var w = Math.abs(a.target - c); if (w < r) say(6, 'You risk more than you aim to win: ' + px(k, r) + ' against ' + px(k, w) + '.'); if (w > 1.5 * atr) say(3, 'Your target needs ' + (w / atr).toFixed(1) + ' normal days in your direction.'); } }
    }
    var legs = legsOf(k, a.side), cur = legs.map(function (x) { return x[0]; }).filter(function (x) { return /^[A-Z]{3}$/.test(x); }).concat(legs[0] && legs[0][0] === 'shares' && k !== 'de40' && k !== 'uk100' && k !== 'jp225' ? ['USD'] : []);
    var ev = (Array.isArray(events) ? upcoming(events, now, {}) : []).find(function (e) { var left = Date.parse(e.at) - now, c0 = String(e.key).split('|')[0]; return left > 0 && left < 2 * 36e5 && (c0 === 'ALL' || cur.indexOf(c0) >= 0); });
    if (ev) say(10, String(ev.key).split('|').join(' ') + ' comes out in ' + hm((Date.parse(ev.at) - now) / 6e4) + ': the spread widens and a stop can slip.');
    (held || []).some(function (h) { if (h[0] === k) { say(h[1] === a.side ? 8 : 5, h[1] === a.side ? 'You already hold this trade. A second one doubles the same bet.' : 'You hold the opposite trade in ' + n + ' now.'); return true; } });
    var same = (held || []).filter(function (h) { return h[0] !== k && M[h[0]] && legsOf(h[0], h[1]).some(function (x) { return legs.some(function (z) { return z[0] === x[0] && z[1] === x[1]; }); }); });
    if (same.length) say(7, 'It is nearly the same bet as your ' + same.slice(0, 2).map(function (h) { return (h[1] === 'sell' ? 'sell' : 'buy') + ' in ' + name(h[0]); }).join(' and ') + ': they tend to win and lose together.');
    var ny = new Date(now), dow = ny.getUTCDay(), hr = ny.getUTCHours(); if (dow === 5 && hr >= 18 && hr < 22) say(6, 'The weekend is close: price can open on the other side of your stop on Sunday night.');
    return L.sort(function (x, y) { return y[0] - x[0]; }).map(function (x) { return x[1]; });
  }
  // the member's own open trades as the Desk last read them (assets/desk-guard.js): markets and sides only, this device, at most 20 minutes old
  function held(now) { try { var h = JSON.parse(root.localStorage.getItem('mxHeld') || 'null'), u = JSON.parse(root.localStorage.getItem('ms-acct') || 'null'); return h && u && h.u === u.u && now - h.at < 20 * 6e4 && Array.isArray(h.list) ? h.list.filter(function (x) { return Array.isArray(x) && M[x[0]]; }) : []; } catch (e) { return []; } }

  var api = Object.freeze({ against: against, called: function (k) { return Object.prototype.hasOwnProperty.call(M, k) ? name(k) : k; }, marketIn: marketIn, parse: parse, run: run, headsUp: headsUp, next: next, withSched: withSched, isRelease: isRelease, thousands: thousands, opens: opens, mood: mood, small: function (a) { return !!a && (a.intent === 'calm' || (a.intent === 'say' && !/mid prices|dollar index|crypto prices/.test(CHAT[a.key][1]))); }, results: results, sessions: sessions, markets: M });
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; return; }

  // Reuse raw inputs only. Render position, freshness and calendar answers
  // against the current question and clock. Never share an unidentified cache.
  var activeScope;
  const requestedAt=new WeakMap();
  function retire() { activeScope = null; }
  root.addEventListener?.('pagehide', retire);
  root.addEventListener?.('storage', function (e) { if (!e.key || e.key === 'ms-acct') retire(); });
  function scope() {
    var user = null;
    try {
      var account = JSON.parse(root.localStorage.getItem('ms-acct') || 'null');
      if (typeof account?.u === 'string' && account.u.trim()) user = account.u;
    } catch (_) {}
    if (!activeScope || activeScope.user !== user) activeScope = { user: user, cache: new Map(), token:{} };
    return activeScope;
  }
  function fresh(entry, now, ttl, interval) {
    return entry && now >= entry.at && now - entry.at < ttl &&
      (!interval || Math.floor(entry.at / interval) === Math.floor(now / interval));
  }
  function get(owner, url, ttl, interval, count, since) {
    if (owner !== activeScope) return Promise.reject(Error('Desk session changed'));
    var now = Date.now(), cache = owner.cache, prior = cache.get(url);
    if (fresh(prior, now, ttl, interval)&&(since==null||prior.at>=since)) return prior.p;
    var entry = { at: now };
    function discard() { if (cache.get(url) === entry) cache.delete(url); }
    entry.p = fetch(url, { credentials: 'same-origin', signal: AbortSignal.timeout(12000),...(since==null?{}:{cache:'no-store'}) })
      .then(function (r) { if (!r.ok) throw Error(String(r.status)); return r.json(); })
      .then(function (data) {
        if (owner !== activeScope || !fresh(entry, Date.now(), ttl, interval)) throw Error('Expired desk reading');
        if (count && (!Array.isArray(data?.bars) || !data.bars.length ||
            data.bars.some(function (b, i, rows) {
              return !Number.isFinite(b?.time) || !Number.isFinite(b.close) || (i > 0 && b.time <= rows[i - 1].time);
            }))) {
          discard();
          return null;
        }
        if (!data) discard();
        else if(count&&interval===86400000)requestedAt.set(data.bars.at(-1),entry.at);
        return data;
      });
    if (owner.user) cache.set(url, entry);
    entry.p.catch(discard);
    return entry.p;
  }
  function bars(owner, symbol, tf, n, since) {
    var base = '/md/bars?sym=' + encodeURIComponent(symbol) + '&tf=' + tf + '&n=';
    var interval = tf === '1d' ? 86400000 : 3600000;
    function load() { return get(owner, base + n, 15000, interval, n, since); }
    // Rankings need the same four latest daily bars as a longer price
    // question. Keep the original request time; a subset never renews it.
    if (tf === '1d' && n === 4) {
      var now = Date.now(), long = owner.cache.get(base + 30), short = owner.cache.get(base + n);
      if (fresh(long, now, 15000, interval) && (!short || long.at >= short.at)) {
        return long.p.then(function (data) {
          if (!data || data.bars.length < n || !fresh(long, Date.now(), 15000, interval)) {
            return owner === scope() ? load() : null;
          }
          return { bars: data.bars.slice(-n) };
        });
      }
    }
    return load();
  }
  async function deskRead(read, fallback, since) {
    var owner = scope();
    var deps = {
      json: function (p) { return get(owner, '/cdata/' + p, 60000); },
      bars: function (s, tf, n) { return bars(owner, s, tf, n, since); },
      now: function () { return Date.now(); },
      held: function () { return owner === scope() ? held(Date.now()) : []; }
    };
    var result = await read(deps);
    return owner === scope() ? result : fallback;
  }
  // A comparison is local to one conversation. Persist no requests, private
  // positions or raw feeds. Reusing the same feed is not a second observation.
  function readingReview(){
    const pairs=new Map(),ttl=15*60000;
    let focus=null,comparison=false,selectedAt=null,token=null,generation=0,held=null,detail=null,resumed=null;
    function clear(){pairs.clear();focus=null;comparison=false;selectedAt=null;token=null;held=null;detail=null;resumed=null;generation++;}
    function current(){
      const owner=scope();
      if(token!==owner.token){clear();token=owner.token;}
      const now=Date.now();
      for(const [k,pair] of pairs){
        const recent=pair.filter(r=>r.at<=now&&now-r.at<ttl);
        if(recent.length)pairs.set(k,recent);else pairs.delete(k);
      }
      if(!pairs.has(focus))focus=null;
      return owner.user;
    }
    async function observe(a,since){
      let observed;
      const result=await deskRead(deps=>run(a,{...deps,observeDaily:(bar,previous)=>{
        const at=requestedAt.get(bar);
        if(!Number.isFinite(at)||!Number.isSafeInteger(bar.time)||bar.time<=0||
          ![bar.low,bar.high,bar.close,previous.close].every(Number.isFinite)||
          bar.low>bar.close||bar.high<bar.close||bar.time>at/1000)return;
        observed={at,time:bar.time,low:bar.low,high:bar.high,price:bar.close,prior:previous.close,
          priorTime:Number.isSafeInteger(previous.time)&&previous.time>0&&previous.time<bar.time?previous.time:null};
      }}),'The desk session changed. Ask again on the current account.',since);
      return {result,observed};
    }
    async function answer(a){
      const user=current(),ticket=++generation,k=a.market;
      focus=null;comparison=false;selectedAt=null;held=null;detail=null;resumed=null;
      const {result,observed}=await observe(a);
      if(!observed||!user||user!==current()||ticket!==generation)return result;
      const pair=pairs.get(k)||[];
      if(!pair.length||observed.at>pair.at(-1).at)pair.push(observed);
      pairs.delete(k);pairs.set(k,pair.slice(-2));focus=k;
      if(pairs.size>4)pairs.delete(pairs.keys().next().value);
      return result;
    }
    const stamp=ms=>new Date(ms).toISOString().slice(0,19).replace('T',' ')+' UTC';
    function evidenceQuestion(q){
      if(/^(?:how do you know(?: that)?|where did (?:that price|those prices|those numbers|that quote) come from|what(?:'s| is) (?:the |your )?(?:price source|source for (?:that|those) (?:price|prices|quote|readings))|show (?:the )?price evidence)$/.test(q))return 'source';
      if(/^(?:how (?:old|recent|fresh) (?:is (?:that|the) (?:price|quote|reading)|are (?:these|those) (?:prices|readings))|(?:is|was) that (?:price |quote )?live|when did you (?:get|check) that (?:price|quote))$/.test(q))return 'age';
      if(/^(?:which (?:side|end) (?:of the range )?(?:changed|moved)|did (?:the )?(?:high|low|high or low) change|explain (?:the |that )?range change)$/.test(q))return 'range';
      if(/^(?:how did you (?:work that out|calculate (?:that|the (?:move|change|percentage)))|show (?:me )?the (?:price )?math|explain (?:that|the) percentage)$/.test(q))return 'math';
      if(/^(?:which (?:close|baseline) did you use|why (?:are|were) (?:the |those )?percentages different|compare (?:the )?(?:baselines|daily and observed changes))$/.test(q))return 'basis';
      const pick=/^(?:show|read|explain|repeat) (?:me )?(?:the )?(earlier|first|older|latest|second|newer) (recorded )?(one|reading|quote|price)$/.exec(q);
      if(!pick||pick[1]==='latest'&&!pick[2]||pick[3]==='one'&&!comparison)return null;
      return pick[1];
    }
    function evidence(k,pair,mode){
      const a=pair[0],b=pair.at(-1),two=pair.length===2;
      const heading=name(k)+' • recorded desk evidence. No fresh quote requested.\n';
      const missing='I need two distinct recent readings. A cached quote counts once.';
      const date=t=>stamp(t*1000).slice(0,10)+' UTC';
      const age=r=>Math.floor((Date.now()-r.at)/1000);
      const price=n=>px(k,n);
      const observed=r=>stamp(r.at)+' ('+age(r)+' seconds ago) • '+price(r.price)+' on the '+date(r.time)+' daily candle.';
      if(/^(?:earlier|first|older|latest|second|newer)$/.test(mode)){
        if(!two&&mode!=='latest')return heading+missing;
        const r=/^(?:earlier|first|older)$/.test(mode)?a:b;
        selectedAt=r.at;
        return heading+observed(r)+' Range '+price(r.low)+' to '+price(r.high)+'. Previous close '+price(r.prior)+'.';
      }
      if(mode==='basis'||mode==='range'){selectedAt=null;comparison=true;}
      const selected=selectedAt===null?b:pair.find(r=>r.at===selectedAt);
      if(!selected)return heading+'The selected reading expired. Ask for the latest quote separately.';
      const available=comparison&&selectedAt===null?pair:[selected];
      if(mode==='source'||mode==='age'){
        const what=mode==='age'?'These are request times. I can’t verify live tick times or current prices.':
          'The desk uses OANDA daily mid prices. I used the latest candle’s close as recorded on each request. Broker bid and ask prices can differ.';
        return heading+what+'\n'+available.map(observed).join('\n');
      }
      const backwards='The newer request returned an older daily candle. I can’t infer a change.';
      if(mode==='math'||mode==='basis'){
        const difference=(from,to,digits)=>{
          const move=to-from,ratio=move/from*100;
          if(from<=0||!Number.isFinite(ratio))return 'No reliable percentage from this baseline.';
          return '('+to+' − '+from+') ÷ '+from+' × 100 = '+ratio.toFixed(digits)+'%.';
        };
        const lines=[];
        if(mode==='basis'||!comparison||selectedAt!==null){
          lines.push('Daily change from the previous close'+(selected.priorTime?' on '+date(selected.priorTime):'')+' — '+difference(selected.prior,selected.price,2));
        }
        if(comparison&&selectedAt===null){
          lines.push(!two?missing:b.time<a.time?backwards:'Between requests, using the earlier recorded price — '+difference(a.price,b.price,3));
        }
        return heading+lines.join('\n');
      }
      if(mode==='range'){
        if(!two||b.time<a.time)return heading+(two?backwards:missing);
        if(a.time!==b.time)return heading+'The candles cover different dates ('+date(a.time)+' and '+date(b.time)+'). I can’t call that an expansion of one range.';
        const change=(label,x,y)=>label+(x===y?' stayed at '+price(y):' moved '+(x<y?'up':'down')+' from '+x+' to '+y)+'.';
        return heading+change('High',a.high,b.high)+' '+change('Low',a.low,b.low)+
          (b.high<a.high||b.low>a.low?' A narrowing boundary indicates revised candle data.':'');
      }
    }
    // The active comparison may span three requests when the user explicitly
    // chooses the older baseline. The ordinary last-two history stays separate.
    function reviewPair(key){
      return resumed?.key===key?resumed.pair:pairs.get(key);
    }
    function refreshTurn(raw){
      if(!resumed||focus!==resumed.key||held||typeof raw!=='string'||raw.length>140||/[\r\n]/.test(raw))return null;
      const q=raw.toLowerCase().trim().replace(/’/g,"'").replace(/\s+/g,' ').replace(/^(?:please |can you |could you )/,'').replace(/[.!?]+$/,'');
      const direct=/^(?:refresh|update|recheck) (?:this |that |the |my )?(?:price (?:review|comparison)|quote)(?: now)?$/.test(q);
      const change=/^(?:what(?:'s| has)? changed|how (?:much|far) has (?:it|the price) moved) since (then|the (?:first|earlier|second|later|last) (?:reading|quote|price))$/.exec(q);
      const request=/^compare (?:the )?(earlier|first|second|later|last|selected) (?:one|quote|reading|price) (?:with|to) (?:now|(?:the )?(?:current|latest|fresh) (?:price|quote))$/.exec(q);
      if(!direct&&!change&&!request)return null;
      const ticket=++generation,session=token,previous=resumed,key=focus,pair=previous.pair;
      const ref=change?.[1]||request?.[1]||'then';
      const explicit=/earlier|first/.test(ref)?0:/second|later|last/.test(ref)?1:null;
      const base=explicit!==null?pair[explicit]:selectedAt!==null?pair.find(x=>x.at===selectedAt):
        ref==='selected'?null:pair[1];
      const valid=()=>generation===ticket&&resumed===previous&&focus===key&&
        !!current()&&token===session&&pairs.get(key)?.at(-1)===pair[1];
      const unavailable='That price review changed or expired. Ask for a current price before comparing.';
      let used=false;
      return {run:async()=>{
        if(used||!valid())return unavailable;
        used=true;
        const start=Date.now();
        if(!base)return 'Choose the earlier or later reading first. No quote requested.';
        if(start<pair[1].at||start-base.at>=ttl)return unavailable;
        if(start===pair[1].at)return 'The latest request has the same timestamp. Ask again in a moment.';
        let next;
        try{next=(await observe({intent:'price',market:key},start)).observed;}catch{}
        if(!valid()||Date.now()<start||Date.now()-base.at>=ttl)return unavailable;
        const baseline=base===pair[0]?'earlier':'later';
        const retry=' Say “compare the '+baseline+' reading with now” to try again.';
        if(!next||next.at<start||next.at>Date.now())
          return 'I couldn’t get a newer '+name(key)+' reading. I kept the recorded comparison.'+retry;
        if(next.time<pair[1].time)return 'The feed returned an older daily candle. I kept the recorded comparison and did not infer a move.'+retry;
        pairs.set(key,[pair[1],next]);
        resumed={key,pair:[base,next]};
        comparison=true;selectedAt=null;detail=null;
        return describeComparison(key,resumed.pair,baseline);
      }};
    }
    // A pause stores only a cursor into the existing pair. It never adds
    // another observation, copies a feed or extends the older request's TTL.
    function pausedReview(){
      if(!held)return null;
      const owner=scope(),now=Date.now();
      if(!owner.user||owner.token!==token||!Number.isFinite(now)||now<held.at)return null;
      const pair=reviewPair(held.key);
      if(pair?.length!==2||pair[0].at!==held.first||pair[1].at!==held.second)return null;
      const remainingMs=ttl-(now-held.first);
      return remainingMs>0?{token:held.token,remainingMs}:null;
    }
    function reviewCommand(q,raw,last){
      const action=/^(pause|hold|resume|continue|return to|discard|forget|end) (?:the |my |this )?(?:paused |recorded )?(?:desk )?price (?:review|comparison)$/.exec(q)?.[1];
      const status=/^(?:is (?:the |my )?price review paused|how (?:long|much time) (?:is left|do i have) (?:on|for|to resume) (?:the |my )?(?:paused )?price review)$/.test(q);
      if(!action&&!status)return null;
      const session=token;
      if(!current()||session!==token)return 'No recent price review is available for this session.';
      const old=pausedReview();
      if(!old)held=null;
      const time=remaining=>Math.ceil(remaining/1000)+' seconds left. Say “resume price review” to return to the recorded readings.';
      if(status||raw.includes('?')&&!['resume','continue','return to'].includes(action)){
        focus=last&&pairs.has(last)?last:null;
        return old?'Price review paused. '+time(old.remainingMs):'No price review is paused. Nothing changed.';
      }
      if(action==='discard'||action==='forget'||action==='end'){
        if(!old){focus=last&&pairs.has(last)?last:null;return 'There is no paused price review to discard.';}
        held=null;
        return 'Dropped the paused price review. The original desk readings keep their normal expiry.';
      }
      if(action==='pause'||action==='hold'){
        if(old)return 'Price review already paused. '+time(old.remainingMs);
        const pair=reviewPair(last),at=Date.now();
        if(!comparison||pair?.length!==2||at<pair[1].at||at-pair[0].at>=ttl){
          focus=last&&pairs.has(last)?last:null;
          return 'Compare two recent price readings first. One cached quote cannot form a comparison.';
        }
        held={token:Object.freeze(Object.create(null)),at,key:last,first:pair[0].at,second:pair[1].at,selectedAt,detail};
        selectedAt=null;comparison=false;detail=null;
        return 'Price review paused. '+time(ttl-(at-pair[0].at));
      }
      if(!old){focus=last&&pairs.has(last)?last:null;return 'No paused price comparison is available. Ask for two recent readings.';}
      focus=held.key;selectedAt=held.selectedAt;detail=held.detail;comparison=true;held=null;
      const pair=reviewPair(focus);
      resumed={key:focus,pair};
      return detail?evidence(focus,pair,detail):describeComparison(focus,pair);
    }
    function follow(raw){
      generation++;
      const last=focus;focus=null;
      if(typeof raw!=='string'||raw.length>140||/[\r\n]/.test(raw))return null;
      const q=raw.toLowerCase().trim().replace(/’/g,"'").replace(/\s+/g,' ').replace(/^please /,'').replace(/[.!?]+$/,'');
      const review=reviewCommand(q,raw,last);
      if(review)return review;
      const mode=last&&evidenceQuestion(q);
      const specific=/^(?:compare|show|explain) (?:my |the )?last two (.+?) (?:readings|prices|quotes)$/.exec(q)||
        /^what (?:has )?changed (?:for|in) (.+?) since (?:last time|the last quote)$/.exec(q);
      const generic=/^(?:what (?:has )?changed(?: since (?:last time|then|the last (?:reading|quote)))?|how (?:far|much) (?:did it move|has it moved)|did (?:the|its) range (?:change|expand)|when were (?:these|those) (?:prices|readings) (?:taken|checked)|(?:compare|show|explain) (?:my |the )?last two (?:price readings|prices|quotes))$/.test(q);
      if(!mode&&!specific&&(!generic||!last))return null;
      if(specific&&['chart','strategy','timeframe'].includes(specific[1]))return null;
      const key=generic||mode?last:WORDS.find(([alias])=>alias===specific[1])?.[1]||
        Object.keys(M).find(k=>name(k).toLowerCase()===specific[1]);
      if(!key)return null;
      const session=token;
      if(!current()||(generic||mode)&&session!==token)return 'I couldn’t verify this desk session. No saved readings were used.';
      if(!pairs.has(key))return 'No recent desk readings for '+name(key)+' in this conversation. Ask for its price first.';
      if(specific||/last two/.test(q)||resumed?.key!==key)resumed=null;
      const pair=reviewPair(key);
      if(resumed&&(Date.now()<pair[1].at||Date.now()-pair[0].at>=ttl)){
        resumed=null;
        return 'That recorded comparison expired. Ask for the latest price separately.';
      }
      focus=key;detail=mode;held=null;
      if(mode)return evidence(key,pair,mode);
      comparison=true;selectedAt=null;
      return describeComparison(key,pair);
    }
    function describeComparison(key,pair,baseline){
      const b=pair.at(-1),a=pair[0];
      const heading=name(key)+(baseline?' • new desk request compared with the '+baseline+' reading. Request times are not live tick times.':
        ' • recorded desk readings only. No fresh quote requested.');
      if(pair.length<2)return heading+'\nOne snapshot requested at '+stamp(b.at)+' — '+px(key,b.price)+'. A cached answer counts once. Ask for the price again after the feed updates.';
      const lines=[heading,stamp(a.at)+' — '+px(key,a.price)+' → '+stamp(b.at)+' — '+px(key,b.price)+'.'];
      if(b.time<a.time)return lines.join('\n')+'\nThe newer request returned an older daily candle. I can’t infer a move from these readings.';
      const change=b.price-a.price;
      const percent=a.price>0?' ('+(change/a.price*100).toFixed(3)+'%)':'';
      lines.push(!change?'The recorded price was unchanged.':(change>0?'Up ':'Down ')+px(key,Math.abs(change))+percent+' between these readings.');
      if(b.time!==a.time)lines.push('Different daily candles. Their highs and lows cover separate periods.');
      else{
        const wider=b.high>a.high||b.low<a.low,corrected=b.high<a.high||b.low>a.low;
        lines.push((corrected?'The daily range was revised':wider?'The daily range expanded':'The daily range was unchanged')+
          ' — '+px(key,a.low)+' to '+px(key,a.high)+' → '+px(key,b.low)+' to '+px(key,b.high)+'.');
        if(a.prior!==b.prior)lines.push('The previous close was revised. Daily percentage changes use different baselines.');
      }
      lines.push('Times show when the desk requested the data. Daily candle dates — '+[...new Set([a.time,b.time].map(t=>stamp(t*1000).slice(0,10)))].join(' and ')+' UTC.');
      return lines.join('\n');
    }
    return Object.freeze({answer,follow,clear,pausedReview,refreshTurn});
  }
  root.AureumPetDesk = Object.freeze(Object.assign({}, api, {
    readingReview,
    against: function (a) {
      if (!M[a.market]) return Promise.resolve([]);
      return deskRead(async function (deps) {
        var g = await Promise.all([deps.bars(a.market, '1d', 30).then(realDays, function () { return null; }), deps.json('macro/events.json').catch(function () { return null; })]);
        return against(a, g[0], g[1], deps.held(), Date.now());
      }, []);
    },
    answer: function (a) { return deskRead(function (deps) { return run(a, deps); }, 'The desk session changed. Ask again on the current account.'); },
    mood: function () { return deskRead(mood, ''); },
    soon: function () { return deskRead(function (deps) {
      return deps.json('macro/events.json').then(function (e) { return headsUp(e, Date.now(), deps.held()); }, function () { return null; });
    }, null); }
  }));
})(typeof window !== 'undefined' ? window : this);
