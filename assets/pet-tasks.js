/* The pet's tasks (22 Dec 2026, owner: "he must be like a real personal assistant that can do tasks inside the website"): open a
   chart, set a price alert or a reminder, keep a to-do list, change the look, go to a page, remember the account size and risk,
   do sums. Several in one sentence ("open gold 15m and remind me in 10 minutes"). Everything stays on this device; no language model,
   no cost. It never places, changes or cancels an order, and never touches a trade rule or another member.
   On X Charts it also adds indicators, puts markets side by side, marks levels, runs a replay, saves and opens layouts; asked on another
   page it opens the charts and carries on there. Routines keep several tasks under one name.
   plan() is pure; run() and tick() take their world as an argument, so tests/pet-tasks.test.mjs runs them offline. */
(function (root) {
  'use strict';
  var D = typeof module !== 'undefined' && module.exports ? require('./pet-desk.js') : root.AureumPetDesk;
  if (!D) return;
  var TF_NAME = { '1m': '1-minute', '5m': '5-minute', '15m': '15-minute', '30m': '30-minute', '1h': '1-hour', '4h': '4-hour', '1d': 'daily', '1w': 'weekly' };
  // "the one hour chart", as people say it
  var DIGIT = { one: 1, four: 4, five: 5, fifteen: 15, thirty: 30 }, digits = function (q) { return q.replace(/\b(one|four|five|fifteen|thirty)(?=[ -]?(?:min|hour|hr))/g, function (w) { return DIGIT[w]; }); };
  function frameIn(q) {
    q = digits(q);
    var m;
    if ((m = /\b(1|5|15|30) ?-?(?:m|min|mins|minute)s?\b/.exec(q)) || (m = /\bm(1|5|15|30)\b/.exec(q))) return m[1] + 'm';
    if ((m = /\b(1|4) ?-?(?:h|hr|hour)s?\b/.exec(q)) || (m = /\bh(1|4)\b/.exec(q))) return m[1] + 'h';
    if (/\b(daily|d1|1d)\b/.test(q)) return '1d';
    if (/\b(weekly|w1|1w)\b/.test(q)) return '1w';
    return /\bhourly\b/.test(q) ? '1h' : null;
  }
  var toNum = function (s) { var m = /^([\d.]+)(k|m)?$/i.exec(String(s).replace(/\$/g, '').replace(/^(\d+),(\d+)(?=[km]?$)/i, function (all, a, b) { return b.length === 3 && a !== '0' && a.length < 4 ? all : a + '.' + b; }).replace(/,/g, '')); return m ? +m[1] * (/k/i.test(m[2] || '') ? 1e3 : /m/i.test(m[2] || '') ? 1e6 : 1) : NaN; };
  var minutes = function (n, unit) { return +n * (/^d/.test(unit) ? 1440 : /^h/.test(unit) ? 60 : 1); };
  var PLACES = { journal: ['/#journal', 'your journal'], obsidian: ['/#obsidian', 'Obsidian'], profile: ['/#profile', 'your profile'], settings: ['/#profile', 'your profile'],
    calendar: ['/#council/calendar', 'the calendar'], 'this week': ['/#council/week', 'This week'], 'all trades': ['/#council/trades', 'all trades'], 'trade history': ['/#council/trades', 'all trades'],
    council: ['/#obsidian', 'Obsidian, which replaced the council'], 'my trades': ['/#journal', 'your journal'], challenge: ['/challenge', 'the Chart of the Day'], users: ['/#users', 'the Users page'] };
  var TINTS = /^(?:set |change |make )?(?:the )?(?:site |accent )?(?:colou?r|tint)(?: to| it)? (sage|gold|blue|lilac|rose|red|pure black|pitch black|black|teal|copper|olive|plum|indigo|slate)$|^(?:make (?:it|the site) )(sage|gold|blue|lilac|rose|red|pure black|pitch black|black|teal|copper|olive|plum|indigo|slate)$/;

  // an expression of numbers and + - * / ( ), read without eval
  function sum(text) {
    var s = text.replace(/\b0,(\d)/g, '0.$1').replace(/(\d),(\d{1,2})(?![\d,])/g, '$1.$2').replace(/,/g, '').replace(/×|x(?= ?\d)/g, '*').replace(/÷/g, '/').replace(/([\d.]+) ?% of ?/g, '($1/100)*').replace(/([*×]) ?([\d.]+) ?%/g, '$1($2/100)').replace(/\s+/g, ''), i = 0;
    if (!/^[\d.()+\-*/]+$/.test(s) || !/\d\)?[+\-*/]\(?-?[\d.]/.test(s)) return null;
    var atom = function () { if (s[i] === '-') { i++; return -atom(); } if (s[i] === '(') { i++; var v = add(); if (s[i++] !== ')') throw 0; return v; } var m = /^\d*\.?\d+/.exec(s.slice(i)); if (!m) throw 0; i += m[0].length; return +m[0]; };
    var mul = function () { var v = atom(); while (s[i] === '*' || s[i] === '/') v = s[i++] === '*' ? v * atom() : v / atom(); return v; };
    var add = function () { var v = mul(); while (s[i] === '+' || s[i] === '-') v = s[i++] === '+' ? v + mul() : v - mul(); return v; };
    try { var out = add(); return i === s.length && isFinite(out) ? Math.round(out * 1e8) / 1e8 : null; } catch (e) { return null; }
  }

  // ---- the charts: indicators by the words people use, several markets or timeframes at once ----
  var INDS = [['volume profile', 'vprof'], ['bollinger(?: bands?)?|bbands?|bb', 'bb'], ['super ?trend', 'st'], ['stoch(?:astic)? ?rsi', 'stochrsi'], ['stoch(?:astics?)?', 'stoch'], ['ichimoku(?: cloud)?', 'ichi'], ['donchian(?: channels?)?', 'donch'],
    ['keltner(?: channels?)?', 'kc'], ['hull(?: ma| average)?|hma', 'hma'], ['williams ?%? ?r|%r', 'willr'], ['money flow|mfi', 'mfi'], ['on[- ]balance volume|obv', 'obv'], ['weighted (?:moving )?average|wma', 'wma'], ['exponential (?:moving )?averages?|emas?', 'ema'],
    ['simple moving averages?|moving averages?|smas?|ma', 'sma'], ['parabolic sar|psar', 'psar'], ['vwap', 'vwap'], ['rsi', 'rsi'], ['macd', 'macd'], ['adx', 'adx'], ['cci', 'cci'], ['atr', 'atr']];
  const studyTypes=new Set(INDS.map(d=>d[1]));
  function safeStudyLabel(item){
    if(!studyTypes.has(item?.t)||item.n!=null&&(!Number.isInteger(item.n)||item.n<1||item.n>999))return null;
    return item.t.toUpperCase()+(item.n==null?'':' '+item.n);
  }
  const indicatorPatterns=INDS.map(d=>new RegExp('(?:\\b(\\d{1,3})[- ]?(?:period |day )?)?(?<![a-z%])(?:' + d[0] + ')(?![a-z])((?:,? ?(?:and |& )?(?:of |length |period )?\\d{1,3}\\b(?! ?(?:' + INDS.map(function (x) { return x[0]; }).join('|') + ')(?![a-z])))*)', 'g'));
  function studySeries(q){
    const range=/^(ema|sma|wma|hma|rsi|atr) (?:from )?(\d{1,3}) to (\d{1,3}) every (\d{1,3})$/.exec(q);
    if(range){
      const [start,end,gap]=range.slice(2).map(Number),span=Math.abs(start-end);
      if(!start||!end||!gap||!span||span%gap||span/gap>=8)return null;
      return Array.from({length:span/gap+1},(_,i)=>({t:range[1],n:start+i*Math.sign(end-start)*gap}));
    }
    const group=/^(.+?) (?:at|with periods) ([\d, /and]+?) (each|respectively)$/.exec(q);
    if(!group)return null;
    const types=group[1].split(/, (?:and )?| and /),nums=group[2].split(/, (?:and )?| and |\/|,/);
    if(types.length<2||types.some(t=>!/^(ema|sma|wma|hma|rsi|atr)$/.test(t))||
       new Set(types).size!==types.length||nums.some(n=>!/^\d{1,3}$/.test(n)||!Number(n)))return null;
    const periods=nums.map(Number);
    if(group[3]==='respectively')return periods.length===types.length?types.map((t,i)=>({t,n:periods[i]})):null;
    if(new Set(periods).size!==periods.length||types.length*periods.length>8)return null;
    return types.flatMap(t=>periods.map(n=>({t,n})));
  }
  function indsIn(q) {
    if(/ (?:each|respectively)$| every /.test(q))return studySeries(q);
    q=q.replace(/\b(\d{1,3}(?:\s*\/\s*\d{1,3})+)\s+(emas?|smas?|wma|hma|rsi|atr)\b/g,'$2 $1')
      .replace(/(\d)\s*\/\s*(?=\d)/g,'$1, ');
    var left = ' ' + q + ' ', out = [];
    INDS.forEach(function (d,index) {
      // "200 ema", "ema 200", "ema 50 and 200"
      left = left.replace(indicatorPatterns[index], function (all, a, b) {
        var n = (a ? [a] : []).concat(String(b || '').match(/\d+/g) || []); (n.length ? n : [null]).forEach(function (v) { out.push({ t: d[1], n: v == null ? null : +v }); }); return ' ';
      });
    });
    left = left.replace(/\b(?:the|a|an|and|with|to|on|onto|from|my|this|it|chart|charts|indicators?|period|length|also|please)\b|[,&]/g, ' ').trim();
    const seen=new Set();
    return out.length && !left ? out.filter(v=>{
      const key=v.t+':'+v.n;
      if(seen.has(key))return false;
      seen.add(key);return true;
    }) : null;
  }
  function framesIn(q) { return (digits(q).match(/\b(?:(?:1|5|15|30) ?-?(?:m|min|mins|minutes?)|m(?:1|5|15|30)|(?:1|4) ?-?(?:h|hr|hours?)|h(?:1|4)|daily|d1|1d|weekly|w1|1w|hourly)\b/g) || []).map(frameIn).filter(function (x, i, a) { return x && a.indexOf(x) === i; }); }
  function marketsIn(q) { return q.split(/,| and | & | vs\.? | versus | with |\+/).map(function (x) { return D.marketIn(x.trim()); }).filter(function (x, i, a) { return x && a.indexOf(x) === i; }); }
  // the tools under Explore on X Charts, by the words people use; the first four are switches, the others open their panel
  var TOOLS = [['traps', /\btraps?(?: ?spotter)?\b|\bwhere (?:are|do) (?:the |all the )?stops\b(?: rest| sit)?/], ['odds', /\bhonest odds\b|\bthe odds\b|^odds$/], ['ghost', /\bghost\b/], ['mood', /\bmood ?light\b/],
    ['twin', /\b(?:chart )?twin\b/], ['futures', /\btwo futures\b/], ['days', /\bbig days?\b|\bfamous days?\b/], ['story', /\b(?:clip|short video|story) (?:of|about) (?:today|the day)\b/]];
  function tool(q, here) {
    if(/\blayout\b/.test(q)||SPLIT.test(q))return null;
    const capture=/^(?:(?:take (?:a )?)?screen ?shot|(?:save|take|make|get)(?: me)? (?:a |the )?picture) of (.+)$/.exec(q);
    const target=/^((?:turn on )?.+?) (?:on|for) (.+)$/.exec(q);
    const match=capture?null:target&&TOOLS.find(([k,re])=>re.test(target[1]));
    if(capture||match&&!/^(?:what|why|how|explain|is|was)\b|\b(?:pine|scripts?|strategy|indicators?|code|backtest)\b/.test(q)){
      const dest=chartTarget(capture?capture[1]:target[2]);
      if(!dest)return {do:'toolIssue'};
      const action={do:'tool',k:capture?'picture':match[0],on:!!capture||!/\b(?:off|hide|remove|stop|disable)\b/.test(target[1]),market:null};
      return dest.market||dest.frame?{do:'chartBundle',market:dest.market,steps:[{do:'chart',...dest},action]}:action;
    }
    if (/^(?:what|why|how|explain|is|was)\b|\b(?:pine|scripts?|strategy|indicators?|code|backtest)\b/.test(q) || q.split(' ').length > 9) return null;
    for (var i = 0; i < TOOLS.length; i++) if (TOOLS[i][1].test(q)) return { do: 'tool', k: TOOLS[i][0], on: !/\b(?:off|hide|remove|stop|disable)\b/.test(q), market: here };
    if (/^(?:take (?:a )?)?screen ?shot(?: of .+)?$|^(?:save|take|make|get)(?: me)? (?:a |the )?picture\b/.test(q)) return { do: 'tool', k: 'picture', on: true, market: here };
    if (/^(?:mark|show|draw|turn on)(?: me)?(?: the| my)? (?:market )?(?:structure|markup|support and resistance|s ?(?:&|and) ?r|zones)\b/.test(q)) return { do: 'view', k: 'markup', on: true, market: here, chart: true };
    if (/^(?:hide|remove|turn off)(?: the)? (?:market )?(?:structure|markup|zones)\b/.test(q)) return { do: 'view', k: 'markup', on: false, market: here, chart: true };
    if (/^zoom (?:in|out)$|^(?:make it |a bit )?(?:bigger|closer|smaller)$/.test(q)) return { do: 'view', k: 'zoom', on: /in$|bigger|closer/.test(q), chart: true };
    if (/^(?:go to |back to |show )?(?:the )?(?:latest|last|newest|current) (?:candle|bar)$|^(?:reset|fit)(?: the)? (?:zoom|chart|view)$/.test(q)) return { do: 'view', k: 'fit', on: true, chart: true };
    return null;
  }
  const marketNames=new Map(),intervalOrder=Object.keys(TF_NAME);
  for(const [k,data] of Object.entries(D.markets)){
    for(const alias of [k,...data[1].split('|')])if(alias&&!marketNames.has(alias))marketNames.set(alias,k);
  }
  const symbol=s=>marketNames.get(s);
  const frame=s=>/^(?:(?:1|5|15|30) ?-?(?:m|min|mins|minutes?)|m(?:1|5|15|30)|(?:1|4) ?-?(?:h|hr|hours?)|h(?:1|4)|daily|d1|1d|weekly|w1|1w|hourly)$/.test(s)&&frameIn(s);
  // Keep each timeframe attached to its market. Only an explicit "each" creates a cross-product.
  function comparisonGrid(q,last){
    if(!/^(?:compare|open|show) /.test(q)||SPLIT.test(q))return null;
    let body=digits(q.replace(/^(?:compare|open|show) /,'').replace(/^me /,'').replace(/ side by side$/,''));
    const order=/ (shortest first|longest first|grouped by interval)$/.exec(body);
    if(order)body=body.slice(0,order.index);
    const each=/^(.+?) (?:each|both) on (.+)$/.exec(body);
    const split=s=>s.split(/\s*(?:,\s*(?:and )?| and | vs\.? | versus | with | & )\s*/).filter(Boolean);
    const issue=reason=>({do:'gridIssue',reason});
    const list=[];
    const paired=/^(.+?) on (.+?),? respectively$/.exec(body);
    const leading=/^(.+?) charts? for (.+)$/.exec(body);
    const range=/^(.+?) across (all intervals|intervals|every other interval) from (.+?) to (.+?)(?: except (.+))?$/.exec(body);
    const neighbors=/^(.+?) (?:with (?:both )?adjacent intervals|(?:and|with) (?:the )?next (one|two|three|\d+) (higher|lower) intervals?)$/.exec(body);
    const exception=/^(.+?) on (.+?) except (.+?) on (.+)$/.exec(body);
    const mirror=/^(.+) (?:vs\.?|versus|and) (.+?) (?:on )?(?:the )?same intervals$/.exec(body);
    if(/\b(?:same interval|interval (?:higher|lower))\b/.test(body)&&!framesIn(body).length)return issue('pair');
    if(neighbors){
      const base=chartTarget(neighbors[1]),index=intervalOrder.indexOf(base?.frame);
      if(!base?.market||index<0)return issue('pair');
      let offsets=[-1,0,1];
      if(neighbors[2]){
        const count=({one:1,two:2,three:3})[neighbors[2]]||Number(neighbors[2]);
        if(count>3)return issue('limit');
        if(!count)return issue('pair');
        offsets=Array.from({length:count+1},(_,i)=>neighbors[3]==='higher'?i:-i);
      }
      for(const n of offsets){
        const tf=intervalOrder[index+n];
        if(!tf)return issue('pair');
        list.push({k:base.market,tf});
      }
    }else if(exception){
      const markets=split(exception[1]).map(symbol),base=frame(exception[2]),special=symbol(exception[3]),override=frame(exception[4]);
      if(markets.length<2||!markets.every(Boolean)||!base||!override||!markets.includes(special))return issue('pair');
      if(markets.length>4)return issue('limit');
      for(const k of markets)list.push({k,tf:k===special?override:base});
    }else if(mirror){
      const dest=symbol(mirror[2]),parts=split(mirror[1]),source=chartTarget(parts[0]);
      if(!dest||!source?.market||!source.frame||parts.length<2||!parts.slice(1).every(frame))return issue('pair');
      if(parts.length>2)return issue('limit');
      for(const k of [source.market,dest])for(const tf of [source.frame,frame(parts[1])])list.push({k,tf});
    }else if(range){
      const markets=split(range[1]).map(symbol),a=intervalOrder.indexOf(frame(range[3])),b=intervalOrder.indexOf(frame(range[4]));
      const stride=range[2]==='every other interval'?2:1;
      if(!markets.length||!markets.every(Boolean)||a<0||b<0||a===b||Math.abs(a-b)%stride)return issue('pair');
      const frames=[];
      for(let i=a;;i+=a<b?stride:-stride){
        frames.push(intervalOrder[i]);if(i===b)break;
      }
      const omitted=range[5]?split(range[5]).map(frame):[];
      if(omitted.some(tf=>!frames.includes(tf))||new Set(omitted).size!==omitted.length)return issue('pair');
      const keep=frames.filter(tf=>!omitted.includes(tf));
      if(markets.length*keep.length<2)return issue('pair');
      if(markets.length*keep.length>4)return issue('limit');
      for(const k of markets)for(const tf of keep)list.push({k,tf});
    }else if(/across every other interval|with (?:both )?adjacent intervals|next .+ (?:higher|lower) intervals?/.test(body)){
      return issue('pair');
    }else if(/\b(?:\d+[mhdw]|[mhdw]\d+|daily|weekly)\s*\//.test(body)&&!each){
      for(const part of split(body)){
        const [head,...more]=part.split(/\s*\/\s*(?=(?:\d+[mhdw]|[mhdw]\d+|daily|weekly)\b)/);
        const dest=chartTarget(head);
        if(!dest?.market||!dest.frame||!more.every(frame))return issue('pair');
        for(const tf of [dest.frame,...more.map(frame)])list.push({k:dest.market,tf});
      }
    }else if(leading&&split(leading[1]).length*split(leading[2]).length>1){
      const frames=split(leading[1]).map(frame),markets=split(leading[2]).map(symbol);
      if(!frames.every(Boolean)||!markets.every(Boolean)||!frames.length||!markets.length)return issue('pair');
      if(frames.length*markets.length>4)return issue('limit');
      for(const k of markets)for(const tf of frames)list.push({k,tf});
    }else if(paired){
      const markets=split(paired[1]).map(symbol),frames=split(paired[2].replace(/,$/,'')).map(frame);
      if(!markets.every(Boolean)||!frames.every(Boolean)||markets.length!==frames.length||markets.length<2)return issue('pair');
      markets.forEach((k,i)=>list.push({k,tf:frames[i]}));
    }else if(each){
      const markets=split(each[1]).map(symbol),frames=split(each[2]).map(frame);
      if(!markets.every(Boolean)||!frames.every(Boolean)||markets.length<2||(/ both on /.test(body)&&markets.length!==2))return issue('pair');
      for(const k of markets)for(const tf of frames)list.push({k,tf});
    }else{
      const parts=split(body).map(p=>p.replace(/ charts?$/,'').replace(/^(?:it|that) (?=(?:on )?[\dmh])/,
        token=>last?.market&&Object.hasOwn(D.markets,last.market)?last.market+' ':token));
      if(parts.length<2||(!framesIn(body).length&&!/\b(?:\d+ ?(?:min|minutes?|m|h|hours?|d|w)|[mhdw]\d+)\b/.test(body)))return null;
      const intervalToken=/\b(?:\d+ ?-?(?:min|mins|minutes?|m|h|hr|hours?|d|w)|[mhdw]\d+|daily|weekly|hourly)\b/;
      const strict=(q.startsWith('compare ')&&marketsIn(body).length)||parts.filter(p=>intervalToken.test(p)).length>=2;
      if(parts.every(frame)){
        if(parts.length>4)return issue('limit');
        if(new Set(parts.map(frame)).size!==parts.length)return issue('duplicate');
        return null;
      }
      const panel=part=>{
        for(let i=part.indexOf(' ');i>0;i=part.indexOf(' ',i+1)){
          const k=symbol(part.slice(0,i)),tf=frame(part.slice(i+1).replace(/^on /,''));
          if(k&&tf)return {k,tf};
          const first=frame(part.slice(0,i)),market=symbol(part.slice(i+1));
          if(first&&market)return {k:market,tf:first};
        }
        return null;
      };
      const tail=panel(parts.at(-1));
      if(tail&&parts.slice(0,-1).every(symbol)){
        for(const part of parts.slice(0,-1))list.push({k:symbol(part),tf:tail.tf});
        list.push(tail);
      }else{
        for(const part of parts){
          const relative=/^(.+?) (?:on )?(?:(?:the )?same interval|(?:one|1) interval (higher|lower))$/.exec(part);
          if(relative){
            const k=symbol(relative[1]),previous=list.at(-1);
            if(!k||!previous)return issue('pair');
            const delta=relative[2]==='higher'?1:relative[2]==='lower'?-1:0;
            const tf=intervalOrder[intervalOrder.indexOf(previous.tf)+delta];
            if(!tf)return issue('pair');
            list.push({k,tf});continue;
          }
          const entry=panel(part);
          if(entry){list.push(entry);continue;}
          if(list.length&&frame(part)){
            list.push({k:list.at(-1).k,tf:frame(part)});continue;
          }
          if(strict||marketsIn(body).length>1)return issue('pair');
          return null;
        }
      }
    }
    if(list.length>4)return issue('limit');
    if(new Set(list.map(t=>t.k+':'+t.tf)).size!==list.length)return issue('duplicate');
    if(order){
      const intervals=order[1]==='grouped by interval'?[...new Set(list.map(p=>p.tf))]:intervalOrder;
      const sign=order[1]==='longest first'?-1:1;
      list.sort((a,b)=>sign*(intervals.indexOf(a.tf)-intervals.indexOf(b.tf)));
    }
    return {do:'charts',list,market:list[0].k};
  }
  function chartTarget(target){
    if(!target||/^(?:this chart|the chart|my chart|it)$/.test(target))return {market:null};
    target=target.replace(/^(?:the|my) /,'').replace(/ chart$/,'');
    let market=symbol(target),tf=frame(target)||null;
    for(let i=target.indexOf(' ');!market&&!tf&&i>0;i=target.indexOf(' ',i+1)){
      const k=symbol(target.slice(0,i)),f=frame(target.slice(i+1).replace(/^on /,''));
      if(k&&f){market=k;tf=f;}
    }
    return market||tf?{market:market||null,frame:tf}:null;
  }
  function annotation(priceText,target,single=false){
    if(single&&/^\$?\d+,\d+k?$/.test(priceText))priceText=String(toNum(priceText));
    const dest=chartTarget(target);
    if(!dest)return {do:'annotationIssue',reason:'target'};
    const values=priceText.split(/,\s+(?:and )?| and | & /);
    if(values.some(v=>!/^\$?(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?k?$/.test(v)))return {do:'annotationIssue',reason:'price'};
    const prices=[...new Set(values.map(toNum))];
    if(prices.some(v=>!Number.isFinite(v)||v<=0))return {do:'annotationIssue',reason:'price'};
    return prices.length===1?{do:'level',price:prices[0],...dest}:{do:'levels',prices,...dest};
  }
  // Keep prices as integer hundred-millionths until every requested level is verified.
  const PRICE_SCALE=100000000n;
  function priceUnits(text){
    if(!/^\d+(?:\.\d{1,8})?$/.test(text))return null;
    const [whole,fraction='']=text.split('.');
    return BigInt(whole+fraction.padEnd(8,'0'));
  }
  function preciseLevels(units,target){
    const dest=chartTarget(target);
    if(!dest)return {do:'annotationIssue',reason:'target'};
    const unique=[...new Set(units)];
    const prices=unique.map(n=>Number(n)/Number(PRICE_SCALE));
    if(!prices.length||prices.length>16||unique.some((n,i)=>n<=0n||n>BigInt(Number.MAX_SAFE_INTEGER)||priceUnits(prices[i].toFixed(8))!==n))
      return {do:'annotationIssue',reason:'range'};
    return prices.length===1?{do:'level',price:prices[0],...dest}:{do:'levels',prices,...dest};
  }
  function priceRange(body){
    const issue={do:'annotationIssue',reason:'range'};
    const m=/^(\d+(?:\.\d+)?) to (\d+(?:\.\d+)?) (?:every (\d+(?:\.\d+)?)|in (\d+) equal intervals)(?: (?:on|for) (.+))?$/.exec(body);
    if(!m)return issue;
    const [start,end,gap]=m.slice(1,4).map(priceUnits);
    if(!start||!end||start===end)return issue;
    const span=end>start?end-start:start-end;
    if(m[3]&&(!gap||span%gap))return issue;
    const count=m[3]?span/gap:BigInt(m[4]);
    if(count<1n||count>15n||span%count)return issue;
    return preciseLevels(Array.from({length:Number(count)+1},(_,i)=>start+BigInt(i)*((end-start)/count)),m[5]);
  }
  function relativeLevels(body){
    const m=/^(?:at )?(.+?) (around|above|below|of) ([\d.]+)(?: to ([\d.]+))?(?: (?:on|for) (.+))?$/.exec(body);
    if(!m)return null;
    const [,values,mode,base,last,target]=m,issue={do:'annotationIssue',reason:'relative'};
    const start=priceUnits(base),end=priceUnits(last),parts=values.split(/,\s+(?:and )?| and | & /);
    const percent=parts.every(x=>x.endsWith('%'));
    if(!start||(!percent&&values.includes('%'))||(mode==='of'?(!end||start===end||!percent):last!=null))return issue;
    const units=[];
    for(const part of parts){
      const n=priceUnits(part.replace(/%$/,''));
      if(n===null||(!n&&mode!=='of')||(mode==='of'&&n>100n*PRICE_SCALE))return issue;
      const product=n*(mode==='of'?end-start:start),divisor=100n*PRICE_SCALE;
      if(percent&&product%divisor)return issue;
      const delta=percent?product/divisor:n;
      if(mode==='around'||mode==='below')units.push(start-delta);
      if(mode!=='below')units.push(start+delta);
    }
    if(mode==='around')units.sort((a,b)=>a<b?-1:a>b?1:0);
    return preciseLevels(units,target);
  }
  function replayPlan(body,dateOnly=false){
    const issue={do:'replayIssue'};
    const when=/\b(?:(?:the )?(?:first|second|third|fourth|fifth|last) (?:monday|tuesday|wednesday|thursday|friday|saturday|sunday) of \d{4}-\d\d|(?:\d+ (?:weekdays?|months?)|weekday on or) (?:before|after) \d{4}-\d\d-\d\d|(?:the )?(?:start of (?:this|last) (?:week|month|quarter|year)|end of last (?:week|month|quarter|year))|(?:\d+ days? (?:before|after) )?\d{4}-\d\d-\d\d|\d+ weekdays? ago|last (?:monday|tuesday|wednesday|thursday|friday|saturday|sunday)|today|yesterday|(?:last|a) week|(?:\d+|one|two|three|four|five|six|seven) (?:weeks?|days?)(?: ago)?)\b/g;
    const times=body.match(when)||[];
    if(times.length>1||dateOnly&&(times.length!==1||times[0]!==body.trim()))return issue;
    const time=times[0]||'yesterday';
    const rest=(times.length?body.replace(new RegExp('(?:\\b(?:starting from|from|of|starting) )?'+when.source),' '):body).trim().replace(/\s+/g,' ')
      .replace(/^(?:on|of|for|from) /,'').replace(/ (?:from|of|starting|starting from)$/,'').replace(/^(?:of|from)$/,'');
    const dest=chartTarget(rest);
    if(!dest)return issue;
    const result={do:'replay',...dest};
    const occurrence=/^(?:the )?(\w+) (\w+) of (\d{4}-\d\d)$/.exec(time);
    const relative=/^(?:(\d+) (weekdays?|months?)|weekday on or) (before|after) (\d{4}-\d\d-\d\d)$/.exec(time);
    if(occurrence||relative){
      const base=occurrence?occurrence[3]+'-01':relative[4];
      const day=new Date(base+'T00:00:00Z');
      const iso=()=>day.toISOString().slice(0,10);
      if(!Number.isFinite(day.getTime())||iso()!==base||day.getUTCFullYear()<1000)return issue;
      const move=n=>day.setUTCDate(day.getUTCDate()+n);
      if(occurrence){
        const target=['sunday','monday','tuesday','wednesday','thursday','friday','saturday'].indexOf(occurrence[2]);
        if(occurrence[1]==='last'){
          day.setUTCMonth(day.getUTCMonth()+1,0);
          move(-((day.getUTCDay()-target+7)%7));
        }else{
          const week=['first','second','third','fourth','fifth'].indexOf(occurrence[1]);
          move(week*7+(target-day.getUTCDay()+7)%7);
        }
        if(!iso().startsWith(occurrence[3]))return issue;
      }else{
        const count=Number(relative[1]||1),sign=relative[3]==='before'?-1:1;
        if(count<1||count>715)return issue;
        if(relative[2]?.startsWith('month')){
          if(count>33)return issue;
          const original=day.getUTCDate();
          day.setUTCMonth(day.getUTCMonth()+sign*count+1,0);
          day.setUTCDate(Math.min(original,day.getUTCDate()));
        }else{
          for(let i=0;i<count;i++){
            if(relative[1])move(sign);
            while([0,6].includes(day.getUTCDay()))move(sign);
          }
        }
      }
      if(day.getUTCFullYear()>9999||day.getUTCFullYear()<1000)return issue;
      return {...result,date:iso()};
    }
    const offset=/^(\d+) days? (before|after) (.+)$/.exec(time);
    if(offset){
      const n=Number(offset[1]);
      return n>=1&&n<=999?{...result,date:offset[3],offset:n*(offset[2]==='before'?-1:1)}:issue;
    }
    if(time.includes(' of '))return {...result,anchor:time.replace(/^the /,'')};
    if(time.includes('weekday')){
      const weekdays=parseInt(time,10);
      return weekdays>=1&&weekdays<=715?{...result,weekdays}:issue;
    }
    if(/^\d{4}-/.test(time))return {...result,date:time};
    if(/^last /.test(time)&&time!=='last week')return {...result,weekday:time.slice(5)};
    const amount=time.split(' ')[0],words=['','one','two','three','four','five','six','seven'];
    const n=/^\d+$/.test(amount)?Number(amount):Math.max(1,words.indexOf(amount));
    const days=time==='today'?0:n*(time.includes('week')?7:1);
    return days<=999?{...result,days}:issue;
  }
  function resolveReplay(s,env){
    if(s.do!=='replay'||s.off||(!s.date&&!s.weekday&&!s.anchor&&!s.weekdays))return s;
    const now=new Date(env.now());
    const today=Date.UTC(now.getFullYear(),now.getMonth(),now.getDate());
    if(s.anchor||s.weekdays){
      let start=today;
      if(s.weekdays){
        let remaining=s.weekdays;
        if(!Number.isInteger(remaining)||remaining<1||remaining>715)return {do:'replayIssue'};
        while(remaining>0){
          start-=86400000;
          const day=new Date(start).getUTCDay();
          if(day!==0&&day!==6)remaining--;
        }
      }else{
        const [edge,,which,unit]=s.anchor.split(' ');
        const previous=which==='last'&&edge==='start'?1:0;
        if(unit==='week')start=today-((now.getDay()+6)%7+previous*7)*86400000;
        else{
          const months={month:1,quarter:3,year:12}[unit];
          start=Date.UTC(now.getFullYear(),(Math.floor(now.getMonth()/months)-previous)*months,1);
        }
        if(edge==='end')start-=86400000;
      }
      if(!Number.isFinite(start)||start>today||today-start>999*86400000)return {do:'replayIssue'};
      return {...s,date:new Date(start).toISOString().slice(0,10),days:(today-start)/86400000};
    }
    if(s.weekday){
      const day=['sunday','monday','tuesday','wednesday','thursday','friday','saturday'].indexOf(s.weekday);
      return {...s,days:(now.getDay()-day+7)%7||7};
    }
    const start=Date.parse(s.date+'T00:00:00Z'),days=(today-start)/86400000-(s.offset||0);
    if(!Number.isFinite(start)||new Date(start).toISOString().slice(0,10)!==s.date||days<0||days>999)return {do:'replayIssue'};
    if(s.offset){
      const {offset,...rest}=s;
      return {...rest,date:new Date(today-days*86400000).toISOString().slice(0,10),days};
    }
    return {...s,days};
  }
  function chartView(q){
    if(SPLIT.test(q))return null;
    const issue={do:'viewIssue'};
    const zoom=/^zoom (in|out)(?: (once|twice|three times|\d+(?: times?| steps?)?))?(?: (?:on|for) (.+))?$/.exec(q);
    const fit=/^(?:fit (?:the )?(?:chart|view)|reset (?:the )?zoom|(?:show|go to) (?:the )?latest candle) (?:on|for) (.+)$/.exec(q);
    const markup=/^(show|hide|mark|turn on|turn off|remove) (?:the )?(?:market )?(?:structure|zones|markup|support and resistance) (?:on|for) (.+)$/.exec(q);
    if(!zoom&&!fit&&!markup)return /^zoom (?:in|out) /.test(q)?issue:null;
    const dest=chartTarget(zoom?.[3]||fit?.[1]||markup?.[2]);
    if(!dest)return issue;
    const count=zoom?.[2]?({once:1,twice:2,'three times':3}[zoom[2]]||parseInt(zoom[2],10)):1;
    if(count<1||count>8)return issue;
    const k=zoom?'zoom':fit?'fit':'markup',on=zoom?zoom[1]==='in':fit?true:!['hide','turn off','remove'].includes(markup[1]);
    const steps=[];
    if(dest.market||dest.frame)steps.push({do:'chart',...dest});
    for(let i=0;i<count;i++)steps.push({do:'sight',k,on});
    return steps.length===1?steps[0]:{do:'chartBundle',market:dest.market,steps};
  }
  function onChart(q, said, last) {
    const view=chartView(q);if(view)return view;
    const grid=comparisonGrid(q,last);if(grid)return grid;
    const series=/^(add|apply|remove|plot) ((?:ema|sma|wma|hma|rsi|atr)\b.+?(?: every \d+| each| respectively))(?: (?:on|to|from) (.+))?$/.exec(q);
    if(series&&!SPLIT.test(q)){
      const list=studySeries(series[2]),dest=chartTarget(series[3]);
      if(!list||!dest)return {do:'seriesIssue'};
      return {do:series[1]==='remove'?'unind':'ind',list,...dest};
    }
    const targeted=/^(add|apply|plot|put|remove|hide|take off) (.+?) (?:to|onto|on|from) (.+)$/.exec(q);
    if(targeted&&!SPLIT.test(q)){
      const list=indsIn(targeted[2]),target=targeted[3].replace(/^(?:the|my) /,'').replace(/ chart$/,'');
      if(list&&!/^(?:this|it|chart|this chart|charts)$/.test(target)){
        const {market,frame:tf}=chartTarget(target)||{};
        if(!market&&!tf)return {do:'indIssue'};
        return {do:/^(remove|hide|take off)$/.test(targeted[1])?'unind':'ind',list,market:market||null,frame:tf};
      }
    }
    q = q.replace(/^(?:take|turn|switch) (.+) off$/, function (all, x) { return indsIn(x) ? 'remove ' + x : all; });   // "take the RSI off"
    var m, here = D.marketIn(q), L, T0 = tool(q, here); if (T0) { if (T0.chart) { T0.do = 'sight'; delete T0.chart; } return T0; }
    if (/^clear (?:the |my )?charts?$/.test(q)) return { do: 'unind', list: null };
    if ((m = /^(?:add|put|show(?: me)?|turn on|plot|use|apply) (.+)$/.exec(q)) && (L = indsIn(m[1]))) return { do: 'ind', list: L };
    if ((m = /^(?:remove|delete|hide|take off|turn off|drop|clear) (.+)$/.exec(q))) {
      if (/^(?:(?:all|the|my) )*indicators$/.test(m[1])) return { do: 'unind', list: null };
      if (/^(?:the |your |those |these |all your )*(?:lines?|levels?|marks?)(?: you (?:drew|made|marked))?$/.test(m[1])) return { do: 'unmark' };
      if ((L = indsIn(m[1]))) return { do: 'unind', list: L };
    }
    if(!SPLIT.test(q)&&(m=/^(?:draw|mark|plot|add|put) (?:horizontal )?(?:levels|lines) (.+)$/.exec(q))){
      const relative=relativeLevels(m[1]);if(relative)return relative;
    }
    if(!SPLIT.test(q)&&(m=/^(?:draw|mark|plot|add|put) (?:horizontal )?(?:levels|lines) from (.+)$/.exec(q)))return priceRange(m[1]);
    if(!SPLIT.test(q)&&(m=/^(?:draw|mark|plot|add|put) (?:the )?(?:horizontal )?(?:levels|lines)(?: at)? (.+?)(?: (?:on|for) (.+))?$/.exec(q)))
      return annotation(m[1],m[2]);
    if (/^(?:mark|draw|plot|add|show|put)\b.*\b(?:yesterday|previous day|prior day|last day|last week|previous week|pdh|pdl|pwh|pwl|daily levels|weekly levels|key levels|the levels)\b/.test(q) && !/alert|remind|list/.test(q)) {
      var w = /\bweek|pw[hl]\b/.test(q), d = /yesterday|\bday\b|pd[hl]\b|daily/.test(q);
      const suffix=/ (?:on|for) (.+)$/.exec(q),dest=suffix&&!SPLIT.test(q)?chartTarget(suffix[1]):{market:here};
      if(!dest)return {do:'annotationIssue',reason:'target'};
      return { do: 'mark', what: w && !d ? 'week' : d && !w ? 'day' : 'both', ...dest };
    }
    if(!SPLIT.test(q)){
      if((m=/^(?:draw|mark|put|add|plot)(?: me)?(?: a| an| the)?(?: horizontal)?(?: line| level)?(?: at| on)? ?(\$?\d[\d,]*(?:\.\d+)?k?)(?: (?:on|for) (.+))?$/.exec(q)))return annotation(m[1],m[2],true);
      if((m=/^(?:draw|mark|put|add|plot) (?:a |the )?(?:line|level) on (.+) at (\$?\d[\d,]*(?:\.\d+)?k?)$/.exec(q)))return annotation(m[2],m[1],true);
    }
    if (/^(?:exit|stop|leave|close|end|quit) (?:the )?replay$|^back to live$/.test(q)) return { do: 'replay', off: true };
    if ((m = /^(?:start |run |open |begin )?(?:a |the )?replay\b(.*)$/.exec(q))) {
      return replayPlan(m[1]);
    }
    if ((m = /^save (?:this |the |my )?(?:chart |charts )?(?:layout|charts?|view)(?: as| called| named)? (.{1,40})$/i.exec(said))) return { do: 'layout', save: true, name: m[1].replace(/^["“']|["”']$/g, '') };
    if ((m = /^(?:open|load|show|use) (?:my |the )?layout (.{1,40})$/i.exec(said)) || (m = /^(?:open|load|use) (?:my |the )?(.{1,40}) layout$/i.exec(said))) return { do: 'layout', name: m[1].replace(/^["“']|["”']$/g, '') };
    if (/^(?:open|show|show me|put|compare|pull up|bring up|chart)\b/.test(q) || /side by side$/.test(q) || (framesIn(q).length > 1 && here && /^[^ ]+(?: [^ ]+)? (?:on|in) /.test(q))) {
      var K = marketsIn(q.replace(/^(?:open|show me|show|put|compare|pull up|bring up|chart) /, '')), F = framesIn(q), side = /side by side|next to each other|\bgrid\b|together|\bcharts\b/.test(q);
      if ((K.length>4&&(side||F.length))||F.length>4)return {do:'gridIssue',reason:'limit'};
      if (K.length > 1 && (side || F.length)) return { do: 'charts', list: K.slice(0, 4).map(function (k, i) { return { k: k, tf: F.length > 1 ? F[i] || F[0] : F[0] || null }; }), market: K[0] };
      if (K.length < 2 && F.length > 1) { var k1 = K[0] || (/\b(?:it|that)\b/.test(q) && last && last.market) || null; return { do: 'charts', list: F.slice(0, 4).map(function (f) { return { k: k1, tf: f, same: true }; }), market: k1 }; }
    }
    return null;
  }
  // "get me ready for gold": the chart, the levels that matter, then the trend and the next release
  function preparation(body,last){
    const issue={do:'prepIssue'};
    const custom=/^(.+?) reading (.+ for [a-z0-9/]+)$/.exec(body);
    if(custom){
      if(/\b(?:reading|focus on|chart only|without news|without trend|with price and levels|with tomorrow's news|with this week's news)\b/.test(custom[1]))return issue;
      const base=preparation(custom[1]+' chart only',last);
      if(base?.do!=='chartBundle')return issue;
      const panel=base.steps[0],markets=panel.list?[...new Set(panel.list.map(p=>p.k))]:[panel.market];
      const seen=new Set();
      for(const part of custom[2].split(/, (?:and )?| and /)){
        const rule=/^(price|trend|levels|news|tomorrow's news|this week's news) for ([a-z0-9/]+)$/.exec(part);
        if(!rule)return issue;
        const intent=rule[1].endsWith('news')?'news':rule[1];
        for(const market of rule[2]==='all'?markets:[symbol(rule[2])]){
          const key=market+':'+intent;
          if(!markets.includes(market)||seen.has(key))return issue;
          seen.add(key);
          const ask={intent,market};
          if(intent==='news')Object.assign(ask,{period:rule[1]==='news'?'today':rule[1].startsWith('tomorrow')?'tomorrow':'week',key:null});
          base.steps.push({do:'ask',ask,market,requiresChart:true});
        }
      }
      return base.steps.length<=16?base:issue;
    }
    const ordering=/^(.+?) (group by reading|prioritize ([a-z0-9/]+))$/.exec(body);
    if(ordering){
      if(/\b(?:group by reading|prioritize)\b/.test(ordering[1]))return issue;
      const base=preparation(ordering[1],last);
      if(base?.do!=='chartBundle')return issue;
      const reads=base.steps.filter(x=>x.do==='ask'),first=symbol(ordering[3]||'');
      if(new Set(reads.map(x=>x.market)).size<2)return issue;
      if(ordering[3]){
        if(!first||!reads.some(x=>x.market===first))return issue;
        reads.sort((a,b)=>Number(b.market===first)-Number(a.market===first));
      }else{
        const intents=[...new Set(reads.map(x=>x.ask.intent))];
        reads.sort((a,b)=>intents.indexOf(a.ask.intent)-intents.indexOf(b.ask.intent));
      }
      base.steps=base.steps.filter(x=>x.do!=='ask').concat(reads);
      return base;
    }
    const options=new Set();
    let focus=null,requested=null,option;
    while((option=/ (chart only|without marks|with daily marks|with weekly marks|without news|without trend|with tomorrow's news|with this week's news|with price and levels|focus on ([a-z0-9/]+)|reading ((?:price|trend|levels|news)(?:(?:, (?:and )?| and )(?:price|trend|levels|news))*))$/.exec(body))){
      if(options.has(option[1]))return issue;
      options.add(option[1]);body=body.slice(0,option.index);
      if(option[2]){
        if(focus||!(focus=symbol(option[2])))return issue;
      }
      if(option[3]){
        if(requested)return issue;
        requested=option[3].split(/, (?:and )?| and /);
        if(new Set(requested).size!==requested.length)return issue;
      }
    }
    const has=k=>options.has(k),period=has("with tomorrow's news")?'tomorrow':has("with this week's news")?'week':'today';
    const marks=has('with daily marks')?'day':has('with weekly marks')?'week':'both';
    if(['without marks','with daily marks','with weekly marks'].filter(has).length>1||
       has("with tomorrow's news")&&has("with this week's news")||
       requested&&['without trend','without news','with price and levels','chart only'].some(has)||
       has('chart only')&&(focus||has('with price and levels')||period!=='today')||
       period!=='today'&&(has('without news')||requested&&!requested.includes('news')))return issue;
    const readings=requested||[...(has('with price and levels')?['price','levels']:[]),...(!has('without trend')?['trend']:[]),...(!has('without news')?['news']:[])];
    const split=body.split(' with ');
    if(split.length>2)return issue;
    let target=digits(split[0]);
    const studies=split[1]&&indsIn(split[1]);
    if(split.length===2&&!studies)return issue;
    const reference=/^(?:this chart|this market|this|it)(?: (?:on )?(.+))?$/.exec(target);
    if(reference){
      if(!last?.market||!Object.hasOwn(D.markets,last.market))return null;
      target=last.market+(reference[1]?' '+reference[1]:'');
    }
    const dest=chartTarget(target),steps=[];
    let markets;
    if(dest?.market){
      markets=[dest.market];
      steps.push({do:'chart',market:dest.market,frame:dest.frame||'15m'});
      if(studies)steps.push({do:'ind',list:studies});
      if(!has('without marks'))steps.push({do:'mark',what:marks,market:null});
    }else{
      if(studies||marks!=='both')return issue;
      const names=target.split(/\s*(?:, *(?:and )?| and | vs | & )\s*/);
      const grid=comparisonGrid('compare '+target+(names.length>1&&names.every(symbol)?' on 15m':''),last);
      if(!grid)return issue;
      if(grid.do!=='charts')return grid;
      markets=[...new Set(grid.list.map(p=>p.k))];steps.push(grid);
    }
    if(focus&&(!markets.includes(focus)||!readings.length))return issue;
    if(!has('chart only'))for(const market of focus?[focus]:markets){
      for(const intent of readings){
        const ask={intent,market};
        if(intent==='news')Object.assign(ask,{period,key:null});
        steps.push({do:'ask',ask,market,requiresChart:true});
      }
    }
    return {do:'chartBundle',steps,market:markets.length===1?markets[0]:null};
  }

  function chartBundle(q,last){
    if(!q.includes(' with ')||SPLIT.test(q)||!/^(?:open|show|chart|load|pull up|bring up|switch to) /.test(q))return null;
    const cut=q.indexOf(' with '),head=q.slice(0,cut),tail=q.slice(cut+6);
    if(/\blayout\b/.test(head))return null;
    const base=one(head,last);
    if(!base||base.do!=='chart')return null;
    if(chartTarget(tail)?.market||frame(tail)||comparisonGrid(q)?.do==='charts')return null;
    const steps=[base],issue={do:'bundleIssue'};
    let studies=tail;
    const levels=/^(?:(.+?)(?:, | and | with ))?(?:horizontal )?(?:lines|levels) at (.+)$/.exec(studies);
    if(levels){
      const marks=annotation(levels[2]);
      if(marks.do==='annotationIssue')return marks;
      steps.push(marks);studies=levels[1]||'';
    }
    const period=/^(?:(.+?)(?:, | and | with ))?(yesterday(?:'s)?|previous day|last week(?:'s)?|previous week|daily|weekly)(?: high and low| highs and lows| levels)?$/.exec(studies);
    if(period){
      steps.splice(1,0,{do:'mark',what:/week/.test(period[2])?'week':'day',market:null});
      studies=period[1]||'';
    }
    if(studies){
      const list=indsIn(studies);
      if(!list)return issue;
      steps.splice(1,0,{do:'ind',list});
    }
    return steps.length>1?{do:'chartBundle',market:base.market,steps}:issue;
  }
  function one(raw, last) {
    var text = String(raw || '').replace(/[’]/g, "'").replace(/\s+/g, ' ').trim();
    var q = text.toLowerCase().replace(/^(?:(?:hey|hi|ok|okay|and|also)[ ,]+)?(?:(?:can|could|would) you |i want you to |please |pls )*/, '').replace(/[?!. ]+$/, '').replace(/ please$/, '');
    if (!q || q.length > 300) return null;
    if(/^(?:save|replace|restore|check|forget|show|clear) chart checkpoints?\b/.test(q))return {do:'checkpointIssue'};
    if (/^(?:undo(?: (?:that|it|this|the last one))?|take (?:that|it) back)$/.test(q)) return { do: 'undo' };
    var said = text.replace(/[?!. ]+$/, ''), market = D.marketIn(q) || (/\b(?:it|that|this one)\b/.test(q) ? (last && last.market) || null : null), m, n;

    if (/^(?:buy|sell|short|long|go long|go short)\b|^(?:place|send|submit|execute|open) (?:a |an )?(?:market |limit |live |real )?(?:order|trade|position)\b|^close (?:my |the |all )?(?:\S+ )?(?:trade|position|order)s?\b/.test(q)) return { do: 'noorder' };

    const ready=/^(?:get(?: me)? ready|set me up|prepare(?: me)?|prep(?: me)?)(?: to trade)?(?: for| the)? (.+)$/.exec(q);
    if(ready&&!SPLIT.test(q)&&!/\bbacktest\b/.test(q))return preparation(ready[1],last);

    // a session's opening
    if ((m = /^(?:remind|tell|alert|notify|warn|ping|wake) me (?:when|once|at) (?:the )?(london|new york|asia|tokyo)(?: session)?(?: opens?| starts?)?$/.exec(q))) return { do: 'remind', city: m[1] === 'london' ? 'London' : m[1] === 'new york' ? 'New York' : 'Asia', text: '' };
    if (/^(?:remind|tell|alert|notify|warn|ping|wake) me before (?:the )?(?:london|new york|asia|tokyo)(?: session)?(?: opens?| starts?)?$/.test(q)) return { do: 'leadtime' };

    // reminders
    if (/^(?:show |list )?(?:me )?(?:my )?reminders$|^what are my reminders$/.test(q)) return { do: 'reminders' };
    if ((m = /^(?:cancel|delete|remove|clear) (?:my |the |all )?reminders?(?: (\d+))?$/.exec(q))) return { do: 'unremind', n: m[1] ? +m[1] : null, all: q.endsWith(' all reminders') };
    if (/^remind me\b|^set (?:a )?(?:reminder|timer)\b|^wake me\b/.test(q)) {
      var rest = said.slice(said.toLowerCase().search(/remind me|reminder|timer|wake me/)).replace(/^(?:remind me|reminder|timer|wake me)\s*(?:for |in(?= \d))?/i, function (x) { return /in$/i.test(x) ? 'in' : ''; });
      var out = { do: 'remind' }, strip = function (re) { rest = rest.replace(re, ' ').replace(/\s+/g, ' ').trim(); };
      if (/\bevery ?(?:day|week|hour|morning|evening|night|weekday|month|\d|mon|tue|wed|thu|fri|sat|sun)/i.test(rest)) return { do: 'remindonce' };
      // "half an hour", "an hour and a half", "2 hours and 30 minutes", "1.5 hours": one number of minutes
      rest = rest.replace(/\b(?:a )?quarter (?:of )?an hour\b/i, '15 minutes').replace(/\b(?:a )?half (?:an )?hour\b/i, '30 minutes').replace(/\b(\d+|an?|one) hours? and a half\b/i, function (all, n) { return (/\d/.test(n) ? +n : 1) * 60 + 30 + ' minutes'; }).replace(/\b(?:an|one) hour\b/i, '60 minutes').replace(/\b(?:a|one) (minute|day)\b/i, '1 $1')
        .replace(/\b(\d+) ?(?:h|hrs?|hours?)(?: and |, | )?(\d+)(?: ?(?:m|mins?|minutes?))?\b/i, function (all, h1, m1) { return h1 * 60 + +m1 + ' minutes'; });
      if ((m = /(\d+(?:[.,]\d+)?) ?(min|mins|minutes?|m|h|hrs?|hours?|days?)\b ?before (.+)$/i.exec(rest))) {
        out.before = minutes(m[1].replace(',', '.'), m[2].toLowerCase());
        var w = m[3].toLowerCase(), e1 = /\b(cpi|nfp|fomc|fed|pce|ppi|gdp|ecb|boe|boj|rba|boc|snb|rbnz|payrolls?|jobs report)\b/.exec(w), e2 = /\b(london|new york|asia|tokyo)\b/.exec(w);
        if (e2) out.city = e2[1] === 'london' ? 'London' : e2[1] === 'new york' ? 'New York' : 'Asia';
        else if (e1) out.key = /fed/.test(e1[1]) ? 'fomc' : /payroll|jobs/.test(e1[1]) ? 'nfp' : e1[1];
        else if (/\b(?:news|release|event)\b/.test(w)) out.key = null;
        else return { do: 'remindwhen' };
        out.text = rest.slice(0, m.index).trim() || (/ to (.+)$/i.exec(m[3]) || [])[1] || ''; return out;
      }
      if ((m = /(?:\bin |^)?(\d+(?:[.,]\d+)?) ?(min|mins|minutes?|h|hrs?|hours?|days?)\b(?: from now| time)?/i.exec(rest))) { out.in = Math.round(minutes(m[1].replace(',', '.'), m[2].toLowerCase())); strip(m[0]); }
      else if ((m = /\bat (\d{1,2})(?::(\d\d))? ?(am|pm)?\b/i.exec(rest))) {
        var h = +m[1]; if (/pm/i.test(m[3] || '') && h < 12) h += 12; if (/am/i.test(m[3] || '') && h === 12) h = 0;
        if (h > 23 || +(m[2] || 0) > 59) return { do: 'remindwhen' };
        out.at = [h, +(m[2] || 0)]; strip(m[0]);
      } else return { do: 'remindwhen' };
      if (/\btomorrow\b/i.test(rest)) { out.tomorrow = true; strip(/\btomorrow\b/i); }
      if (out.at && (m = /\b(?:on |next |this )?(sun|mon|tues|wednes|thurs|fri|satur)day\b/i.exec(rest))) { out.day = ['sun', 'mon', 'tues', 'wednes', 'thurs', 'fri', 'satur'].indexOf(m[1].toLowerCase()); strip(m[0]); }
      out.text = rest.replace(/^(?:to|about|that|:|-)\s+/i, '').trim();
      return out;
    }

    if (/^(?:hide|go to sleep|go away|sleep|be quiet|close yourself|minimi[sz]e)$/.test(q)) return { do: 'hide' };
    if (/^(?:open|play|show|do|go to)?(?: the)? ?chart of the day$/.test(q)) return { do: 'go', to: 'challenge' };
    if (/^what(?:'s| is) my (?:risk|account|account size)$/.test(q)) return { do: 'mysize' };

    if(!SPLIT.test(q)&&(m=/^(show|list|clear|cancel|remove|delete) (?:my |all )?(?:(upper|lower) )?(?:price )?(alerts?) (?:for|on) (.+?)(?: at (\d+(?:\.\d+)?k?))?$/.exec(q))){
      const k=symbol(m[4]),price=m[5]?toNum(m[5]):null;
      if(!k||(m[5]&&!(price>0)))return {do:'alertIssue'};
      return {do:/^(show|list)$/.test(m[1])?'alerts':'unalert',market:k,dir:m[2]?(m[2]==='upper'?'a':'b'):null,price,single:m[3]==='alert'};
    }
    // price alerts
    if (/^(?:show |list )?(?:me )?(?:my )?(?:price )?alerts$/.test(q)) return { do: 'alerts' };
    if (/^(?:cancel|delete|remove|clear) (?:my |the |all )?(?:price )?alerts?$/.test(q)) return { do: 'unalert', market: market, single:/alert$/.test(q) };
    if (/^(?:(?:set|add|make|create) (?:an? )?(?:price )?alert|(?:alert|tell|notify|warn|ping) me (?:when|if|once|at))\b/.test(q)) {
      // the price is the last number that is not part of a market's name (US30, NAS100)
      n = q.replace(/\b(?:us30|nas ?100|de40|ger40|jp225|uk100|spx500|us500|us100|s&p ?500)\b/g, ' ').replace(/ (?:on|in) (?:the )?(?:\d{1,2} ?-?(?:m|mins?|minutes?|h|hours?)|[mh]\d{1,2}|daily|weekly|hourly)(?: chart| candle)?\b/g, ' ');
      var up = /\b(?:above|over|rises?|up|breaks out|climbs?|gains?|jumps?|rall(?:y|ies))\b/, down = /\b(?:below|under|drops?|falls?|down|loses?|sinks?)\b/, both = /\b(above|over|below|under) \$?([\d,.]*\dk?) (?:and|or) (?:when it (?:is|goes) )?(above|over|below|under) \$?([\d,.]*\dk?)/.exec(n);
      // "drops 1%", "falls 20 dollars", "moves 50 pips" is a distance from the price now, never a price (24 Dec 2026: it set an alert at 1.0)
      var by = /\b(?:drops?|falls?|loses?|sinks?|rises?|gains?|climbs?|jumps?|moves?|goes (?:up|down)|down|up)(?: by| another| more than| over)? (\$ ?)?(\d[\d,]*(?:\.\d+)?) ?(%|percent|pips?|points?|dollars?|usd|\$)?/.exec(n), text0 = n;
      if (!market) market = last && last.market;
      if (market && by && (by[1] || by[3])) return { do: 'alert', market: market, by: toNum(by[2]), unit: /%|percent/.test(by[3] || '') ? '%' : /pip/.test(by[3] || '') ? 'pip' : '', dir: down.test(text0) ? 'b' : up.test(text0) ? 'a' : null };
      if (/%|\bpercent\b|\bpips?\b/.test(n)) return { do: 'alerthow' };
      if (market && both) return { do: 'alert', market: market, price: toNum(both[2]), dir: /above|over/.test(both[1]) ? 'a' : 'b', and: { price: toNum(both[4]), dir: /above|over/.test(both[3]) ? 'a' : 'b' } };
      n = n.match(/\d[\d,]*(?:\.\d+)?k?/g);
      if (!market) market = last && last.market;
      if (!market || !n) return { do: 'alerthow' };
      return { do: 'alert', market: market, price: toNum(n[n.length - 1]), dir: /\b(?:below|under|drops?|falls?|down|loses?)\b/.test(q) ? 'b' : /\b(?:above|over|rises?|up|breaks out|climbs?)\b/.test(q) ? 'a' : null };
    }

    // to-do list and notes
    if (/^(?:show |list )?(?:me )?(?:my )?(?:notes|list|to-?do(?: list)?|tasks)$|^what(?:'s| is) on my list$/.test(q)) return { do: 'notes' };
    if ((m = /^(?:done|finished|delete|remove|tick off) (?:note |item |task |number |#)?(\d+)$/.exec(q))) return { do: 'unnote', n: +m[1] };
    if (/^(?:clear|delete|empty) (?:my |the |all )?(?:notes|list|to-?do list|tasks)$/.test(q)) return { do: 'unnote', n: null };
    if ((m = /^(?:note(?: that| down)?|remember(?: that)?|add to (?:my )?(?:list|to-?do|tasks|notes)|todo)[: ]+(.+)$/i.exec(said)) || (m = /^add (.+) to (?:my )?(?:list|to-?do(?: list)?|tasks|notes)$/i.exec(said))) return { do: 'note', text: m[1].slice(0, 300) };

    // what it remembers about sizing
    if ((m = /^(?:my )?(?:account|balance|equity)(?: size)? (?:is |= ?)?\$? ?([\d,.]+[km]?)$/.exec(q))) return { do: 'account', value: toNum(D.thousands(m[1])) };
    if ((m = /^(?:my risk(?: per trade)? is|i risk|risk) ([\d.,]+) ?%(?: (?:a|per) trade)?$/.exec(q))) return { do: 'riskpct', value: +m[1].replace(',', '.') };
    if (/^forget (?:my )?(?:account|risk|sizing)$/.test(q)) return { do: 'forget' };

    // the look
    if ((m = /^(?:(?:switch|change|go|turn)(?: (?:to|on))? )?(?:the )?(dark|light) (?:mode|theme)(?: on)?$|^(?:switch|go) (dark|light)$/.exec(q))) return { do: 'theme', value: m[1] || m[2] };
    if (/^(?:(?:switch|change|turn|go)(?: to| on)? )?(?:the )?deep ?water(?: theme| look| on)?$|^turn on (?:the )?deep ?water$/.test(q)) return { do: 'look', value: 'deep' };
    if (/^(?:(?:switch|change|turn|go)(?: to| on)? )?(?:the )?liquid(?: theme| look| on)?$|^turn on (?:the )?liquid(?: theme| look)?$/.test(q)) return { do: 'look', value: 'liquid' };
    if (/^(?:(?:switch|change|go)(?: back)?(?: to)? )?(?:the )?(?:standard|normal|aureum|old) (?:look|theme)$|^(?:turn off )?(?:deep ?water|liquid) off$|^turn off (?:the )?(?:deep ?water|liquid)$/.test(q)) return { do: 'look', value: 'standard' };
    if ((m = TINTS.exec(q))) return { do: 'tint', value: /^(?:pure|pitch) /.test(m[1] || m[2]) ? 'pure' : m[1] || m[2] };
    if ((m = /^(?:(?:switch|change|go)(?: to)? )?(?:the )?(full|simple) (?:phone )?view$/.exec(q))) return { do: 'view', value: m[1] };

    // places on the Desk (the other pages are the companion's own navigation)
    if ((m = /^(?:open|go to|take me to|show me|show) (?:the |my (?!trades))?(journal|my trades|obsidian|profile|settings|calendar|this week|all trades|trade history|council|users)(?: page)?$/.exec(q))) return { do: 'go', to: m[1] };

    // routines: several tasks under one name
    if (/^(?:show |list )?(?:me )?(?:my )?routines$/.test(q)) return { do: 'routines' };
    if((m=/^(rename|copy) routine ([\w -]{1,30}?) (?:to|as) ([\w -]{1,30})$/.exec(q))&&!SPLIT.test(q))
      return {do:'routineMove',copy:m[1]==='copy',name:m[2].trim(),to:m[3].trim()};
    if ((m = /^(?:replace|save|create|make|set|new)(?: a| my| the)? routine(?: called| named)? ["“]?([\w -]{1,30}?)["”]? ?[:=] ?(.+)$/i.exec(said))) return { do: 'routine', name: m[1].trim().toLowerCase(), text: m[2],replace:/^replace /i.test(said) };
    if ((m = /^(?:delete|remove|forget) (?:my |the )?(?:routine ([\w -]{1,30})|([\w -]{1,30}) routine)$/.exec(q))) return { do: 'unroutine', name: (m[1] || m[2]).trim() };
    if ((m = /^(?:run|start|do|play) (?:my |the )?(?:routine ([\w -]{1,30})|([\w -]{1,30}) routine)$/.exec(q))) return { do: 'runroutine', name: (m[1] || m[2]).trim() };
    if (/^(?:do (?:that|it) again|again|repeat(?: that)?|same again)$/.test(q)) return { do: 'again' };

    const bundle=chartBundle(q,last);if(bundle)return bundle;
    var charted = onChart(q, said, last); if (charted) return charted;

    // a chart
    var frame = frameIn(q);
    const single=/^(?:open|show|pull up|bring up|load|switch(?: to)?|change(?: to)?|go to|chart) (.+)$/.exec(q);
    if(single&&!SPLIT.test(q)&&!/\b(?:backtest|layout|indicator|and)\b/.test(q)){
      const body=digits(single[1]).replace(/^me /,'').replace(/^(?:the |my )/,'').replace(/ chart$/,'');
      const interval=/\b(?:\d+ ?-?(?:m|min|mins|minutes?|h|hr|hours?|d|w)|[mhdw]\d+|daily|weekly|hourly)\b/.exec(body);
      if(interval&&!frame)return {do:'chartIssue',reason:'frame'};
      if(interval&&!market){
        const residue=body.replace(interval[0],'').replace(/\b(?:on|to|in|timeframe|chart|the|current|this)\b/g,'').trim();
        if(residue)return {do:'chartIssue',reason:'market'};
      }
    }
    if (market && (new RegExp('^(?:open|pull up|bring up|load|switch to|go to|show me|chart) (?:up )?(?:the )?(?:' + D.markets[market][1].split('|').filter(Boolean).map(function (w) { return w.replace(/[.*+?^${}()|[\]\\\/]/g, '\\$&'); }).join('|') + ')$')).test(q)) return { do: 'chart', market: market, frame: null };
    if (/^(?:open|show|pull up|bring up|load|switch|change|go to|chart)\b/.test(q) && (market || frame) && (frame || /\bchart\b/.test(q)) && !/backtest|layout|indicator/.test(q))
      return { do: 'chart', market: market, frame: frame };

    // sums
    if ((m = /^(?:r ?: ?r|rr|risk[ -]?reward)\b/.exec(q))) {
      var e = /entry ([\d.,]+)/.exec(q), s = /(?:stop|sl) ([\d.,]+)/.exec(q), t = /(?:target|tp) ([\d.,]+)/.exec(q);
      return e && s && t ? { do: 'rr', entry: toNum(e[1]), stop: toNum(s[1]), target: toNum(t[1]) } : { do: 'rrhow' };
    }
    var v = sum(q.replace(/^(?:what(?:'s| is)|calculate|calc|work out) /, ''));
    return v == null ? null : { do: 'sum', value: v, of: q.replace(/^(?:what(?:'s| is)|calculate|calc|work out) /, '') };
  }

  // One sentence, one or several tasks, and questions between them. Pieces are read left to right; a piece that is no task by itself is
  // tried together with the next one ("open gold" + "silver and nasdaq side by side"). What stays unread is said, never skipped in silence.
  var FREE = /^(?:note|remind|routine)$/, SPLIT = /\s*(?:;|,(?:\s+(?:and|then))*(?=\s+(?:zoom|fit|reset|remind|alert|tell me|open|show|add|note|set|switch|turn|mark|draw|plot|remove|hide|clear|start|run|replay|exit|save|compare|put|go|take|undo|what|what's|when|how|is|give|buy|sell|place|get me|the (?:next|trend|levels?|price|news))\b)|\band then\b|\bthen\b|\band also\b|\band(?=\s+(?:zoom|fit|reset|remind|alert|tell me|open|show|add|note|set|switch|turn|mark|draw|plot|remove|hide|clear|start|run|replay|exit|save|compare|put|go|take|undo|what|what's|when|how|is|give|buy|sell|place|get me|the (?:next|trend|levels?|price|news))\b))\s+/i;
  // what a chart request says beyond its markets and timeframes
  function extra(text) {
    var t = ' ' + text.toLowerCase().replace(/[’]/g, "'").replace(/[?!.]+$/, '') + ' ', cut = /(?:\band|,) (?!\S+ ?(?:chart|side|\d|together|next|h\d|m\d|daily|weekly|hourly))(\S.*)$/.exec(t);
    return cut && !D.marketIn(cut[1]) && !frameIn(cut[1]) ? cut[1].trim() : '';
  }
  function comparisonFollowup(raw,panels,scope){
    const q=raw.trim().toLowerCase().replace(/[.!?]+$/,'');
    const isolate=/^isolate (.+?)(?: with (.+))?$/.exec(q);
    const keep=/^keep (panels? .+)$/.exec(q);
    const read=/^(?:show |get |read )?(?:the )?(.+?) for (.+?)(?:,? (respectively))?$/.exec(q);
    let target=(isolate?.[1]||keep?.[1]||read?.[2]||'').replace(/^the /,'');
    const invalid=[{do:'gridIssue',reason:'reference'}];
    const historyMove=/^(undo|redo) grid change$/.exec(q);
    if(historyMove){
      const back=historyMove[1]==='undo',from=back?'past':'future',to=back?'future':'past';
      const next=scope[from]?.pop();
      if(!next?.length||!scope.current?.length||!next.every(x=>x.k&&x.tf))return invalid;
      (scope[to]??=[]).push(scope.current);
      scope.moving=true;
      return [{do:'charts',market:next[0].k,list:next.map(({k,tf})=>({k,tf}))}];
    }
    const reuse=/^(keep|exclude|prioritize) recently read panels$/.exec(q);
    if(reuse){
      if(!panels?.length||scope.source!==panels||!scope.last?.length)return invalid;
      const chosen=[...new Set(scope.last)],rest=panels.filter(x=>!chosen.includes(x));
      const ordered=reuse[1]==='keep'?chosen:reuse[1]==='exclude'?rest:[...chosen,...rest];
      if(!ordered.length||ordered.some(x=>!x.k||!x.tf))return invalid;
      return [{do:'charts',market:ordered[0].k,list:ordered.map(({k,tf})=>({k,tf}))}];
    }
    const align=/^align each market to panel (\d+)$/.exec(q);
    const mirror=/^mirror panel (\d+) market intervals for (.+)$/.exec(q);
    const exchange=/^swap intervals of panels (\d+) and (\d+)$/.exec(q);
    const expand=/^expand panel (\d+) across displayed intervals$/.exec(q);
    if(align||mirror||exchange||expand||q==='fill missing market interval pairs'){
      if(!panels?.length||panels.some(x=>!x.k||!intervalOrder.includes(x.tf)))return invalid;
      const keys=[...new Set(panels.map(x=>x.k))],frames=[...new Set(panels.map(x=>x.tf))];
      let list=panels.map(({k,tf})=>({k,tf}));
      const ref=list[Number((align||mirror||exchange||expand)?.[1])-1];
      if(!ref&&q!=='fill missing market interval pairs')return invalid;
      if(align){
        if(keys.length<2)return invalid;
        list=keys.map(k=>({k,tf:ref.tf}));
      }else if(exchange){
        const other=list[Number(exchange[2])-1];
        if(!other||ref.tf===other.tf)return invalid;
        [ref.tf,other.tf]=[other.tf,ref.tf];
      }else if(mirror){
        const k=symbol(mirror[2]);
        if(!k||keys.includes(k))return invalid;
        list.push(...panels.filter(x=>x.k===ref.k).map(x=>({k,tf:x.tf})));
      }else{
        for(const k of expand?[ref.k]:keys)for(const tf of frames){
          if(!list.some(x=>x.k===k&&x.tf===tf))list.push({k,tf});
        }
        if(list.length===panels.length)return invalid;
      }
      if(list.length>4)return [{do:'gridIssue',reason:'limit'}];
      if(new Set(list.map(x=>x.k+':'+x.tf)).size!==list.length)return invalid;
      return [{do:'charts',market:list[0].k,list}];
    }
    if(q==='return to the original grid'||q==='return to original grid'){
      if(!scope.original?.every(x=>x.k&&x.tf))return invalid;
      return [{do:'charts',market:scope.original[0].k,list:scope.original.map(({k,tf})=>({k,tf}))}];
    }
    if(!/\b(?:panels?|each market|other markets)\b/.test(target))return /\b(?:price|trend|levels|news)\b.*\b(?:panels?|each market|other markets)\b/.test(q)?invalid:null;
    if(target.startsWith('original panel')){
      panels=scope.original;
      target=target.slice(9);
    }
    if(!panels?.length)return invalid;
    const numbered=/^(all panels except )?panels? (\d+(?:(?:, | and )\d+)*)$/.exec(target);
    const named=/^(.+) panel$/.exec(target);
    const span=/^panels (\d+) (?:through|to) (\d+)$/.exec(target);
    const relation=/^panels with (?:the )?same (market|interval) as panel (\d+)$/.exec(target);
    const duration=/^panels (shorter|longer) than (.+)$/.exec(target);
    const band=/^panels between (.+?) and (.+)$/.exec(target);
    let selected;
    const adjacent=/^panels at the next (higher|lower) displayed interval$/.exec(target);
    if(adjacent||['same panels','other markets','panels outside my selection','panels at my selected intervals on other markets'].includes(target)){
      if(!read||!scope.last?.length||scope.source!==panels)return invalid;
      const used=new Set(scope.last.map(x=>x.k));
      if(target==='same panels')selected=scope.last;
      else if(target==='other markets')selected=panels.filter(x=>!used.has(x.k));
      else if(target==='panels outside my selection')selected=panels.filter(x=>!scope.last.includes(x));
      else if(panels.some(x=>!intervalOrder.includes(x.tf)))return invalid;
      else if(adjacent){
        const direction=adjacent[1]==='higher'?1:-1;
        selected=[];
        for(const ref of scope.last){
          const distance=x=>direction*(intervalOrder.indexOf(x.tf)-intervalOrder.indexOf(ref.tf));
          const next=panels.filter(x=>x.k===ref.k&&distance(x)>0).sort((a,b)=>distance(a)-distance(b))[0];
          if(!next)return invalid;
          selected.push(next);
        }
      }else{
        const intervals=new Set(scope.last.map(x=>x.tf));
        selected=panels.filter(x=>!used.has(x.k)&&intervals.has(x.tf));
      }
    }else if(['panels at intervals shared by all markets','panels at unshared intervals','panels for multi-interval markets','panels at the shortest interval per market','panels at the longest interval per market'].includes(target)){
      if(panels.some(x=>!x.k||!intervalOrder.includes(x.tf)))return invalid;
      const markets=new Set(panels.map(x=>x.k));
      if(markets.size<2)return invalid;
      selected=panels.filter(x=>{
        const count=new Set(panels.filter(y=>y.tf===x.tf).map(y=>y.k)).size;
        if(target==='panels at intervals shared by all markets')return count===markets.size;
        if(target==='panels at unshared intervals')return count===1;
        const ranks=panels.filter(y=>y.k===x.k).map(y=>intervalOrder.indexOf(y.tf));
        if(target==='panels for multi-interval markets')return new Set(ranks).size>1;
        return intervalOrder.indexOf(x.tf)===(target.includes('shortest')?Math.min(...ranks):Math.max(...ranks));
      });
    }else if(span){
      const a=Number(span[1]),b=Number(span[2]);
      if(!panels[a-1]||!panels[b-1]||a===b)return invalid;
      selected=panels.slice(Math.min(a,b)-1,Math.max(a,b));
      if(a>b)selected.reverse();
    }else if(relation){
      const key=relation[1]==='market'?'k':'tf',ref=panels[Number(relation[2])-1];
      if(!ref||panels.some(x=>!x[key]))return invalid;
      selected=panels.filter(x=>x[key]===ref[key]);
    }else if(duration||band){
      const rank=tf=>intervalOrder.indexOf(frame(tf));
      if(panels.some(x=>!x.tf||!intervalOrder.includes(x.tf)))return invalid;
      if(duration){
        const bound=rank(duration[2]);
        if(bound<0)return invalid;
        selected=panels.filter(x=>duration[1]==='shorter'?intervalOrder.indexOf(x.tf)<bound:intervalOrder.indexOf(x.tf)>bound);
      }else{
        const a=rank(band[1]),b=rank(band[2]);
        if(a<0||b<0||a===b)return invalid;
        selected=panels.filter(x=>intervalOrder.indexOf(x.tf)>=Math.min(a,b)&&intervalOrder.indexOf(x.tf)<=Math.max(a,b));
      }
    }else if(numbered){
      const ids=numbered[2].match(/\d+/g).map(Number);
      if(new Set(ids).size!==ids.length||ids.some(i=>!panels[i-1]))return invalid;
      selected=numbered[1]?panels.filter((_,i)=>!ids.includes(i+1)):ids.map(i=>panels[i-1]);
    }else if(target==='each market'&&read)selected=panels;
    else if(named){
      if(['shortest','longest'].includes(named[1])){
        const ranks=panels.map(x=>intervalOrder.indexOf(x.tf));
        if(ranks.includes(-1))return invalid;
        const rank=named[1]==='shortest'?Math.min(...ranks):Math.max(...ranks);
        selected=panels.filter((_,i)=>ranks[i]===rank);
      }else{
        const match=chartTarget(named[1]);
        if(!match?.market&&!match?.frame)return invalid;
        selected=panels.filter(x=>(!match.market||match.market===x.k)&&(!match.frame||match.frame===x.tf));
      }
      if(selected.length>1)return [{do:'gridIssue',reason:'ambiguousPanel',positions:selected.map(x=>panels.indexOf(x)+1)}];
    }else return invalid;
    if(!selected.length||selected.some(x=>!x.k))return invalid;
    if(isolate||keep){
      if(isolate&&selected.length!==1||selected.some(x=>!x.tf))return invalid;
      const actions=[{do:'charts',market:selected[0].k,list:selected.map(({k,tf})=>({k,tf}))}];
      if(isolate?.[2]){
        const list=indsIn(isolate[2]);
        if(!list||list.length>8||!list.every(safeStudyLabel))return [{do:'indIssue'}];
        actions.push({do:'ind',list});
      }
      return actions;
    }
    scope.last=selected;scope.source=panels;
    const kinds=read[1].split(/, (?:and )?| and /);
    if(!kinds.every(x=>/^(?:price|trend|levels|news(?: today| tomorrow| this week)?)$/.test(x)))return invalid;
    const make=(market,kind)=>{
      const intent=kind.split(' ')[0];
      const period=kind==='news tomorrow'?'tomorrow':kind==='news this week'?'week':'today';
      return {do:'ask',market,requiresChart:true,ask:{intent,market,...(intent==='news'?{period,key:null}:{})}};
    };
    if(read[3]){
      if(!numbered||numbered[1]||kinds.length!==selected.length||kinds.length<2)return invalid;
      return selected.map((x,i)=>make(x.k,kinds[i]));
    }
    if(new Set(kinds.map(x=>x==='news today'?'news':x)).size!==kinds.length)return invalid;
    return [...new Set(selected.map(x=>x.k))].flatMap(market=>kinds.map(kind=>make(market,kind)));
  }
  function piece(text, memory) {
    var s = one(text, memory); if (s) return s;
    var known = memory && memory.market && D.markets[memory.market], a = null;
    if (known && !D.marketIn(text.toLowerCase()) && /\b(?:trend|levels?|price|positioning|bias)\b/i.test(text)) a = D.parse(text.replace(/\b(?:it|its)\b/gi, ' ') + ' ' + known[0].toLowerCase());
    a = a || D.parse(text, known ? { intent: 'price', market: memory.market } : null); if (!a) return null;
    return { do: 'ask', ask: a, market: a.market || null };
  }
  const spokenPeriods=new Map();
  {
    const small='zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ');
    const tens='zero ten twenty thirty forty fifty sixty seventy eighty ninety'.split(' ');
    const two=n=>n<20?small[n]:tens[Math.floor(n/10)]+(n%10?' '+small[n%10]:'');
    for(let n=1;n<100;n++)spokenPeriods.set(two(n),n);
    for(let h=1;h<=9;h++)spokenPeriods.set(small[h]+' hundred',100*h);
  }
  function spokenStudyPlan(text,last){
    if(typeof text!=='string'||text.length>240||!/^(?:please )?(?:add|show|open) /i.test(text))return null;
    let q=text.toLowerCase().replace(/^please /,'').replace(/[.!?]$/,'').replace(/\s+/g,' ')
      .replace(/\b([eswh])\.? ?m\.? ?a\b\.?/g,'$1ma').replace(/\br\.? ?s\.? ?i\b\.?/g,'rsi').replace(/\ba\.? ?t\.? ?r\b\.?/g,'atr');
    const match=/^(add |(?:show|open) (?:gold|silver|bitcoin|oil) (?:on (?:the )?)?(?:(?:one|four) hour|(?:one|five|fifteen|thirty) minute|1m|5m|15m|30m|1h|4h)(?: chart)? with )((?:ema|sma|wma|hma|rsi|atr) .+?)( to (?:gold|silver|bitcoin|oil) (?:1m|5m|15m|30m|1h|4h))?$/.exec(q);
    if(!match||match[3]&&match[1]!=='add ')return null;
    const body=match[2].replace(/([a-z])-([a-z])/g,'$1 $2');
    if(/\bhundred and (?!ema |sma |wma |hma |rsi |atr )/.test(body))return [{do:'indIssue'}];
    const words=body.split(/(, (?:and )?| and | from | to | every | at | each$| respectively$)/);
    let changed=q!==text.toLowerCase().replace(/[.!?]$/,'');
    for(let i=0;i<words.length;i+=2){
      if(!words[i]&&i===words.length-1)continue;
      const [,family='',period]=/^((?:ema|sma|wma|hma|rsi|atr) )?(.*)$/.exec(words[i]);
      if(/^(?:ema|sma|wma|hma|rsi|atr)$/.test(period)||/^[1-9]\d{0,2}$/.test(period))continue;
      const n=spokenPeriods.get(period);
      if(!n)return null;
      changed=true;words[i]=family+n;
    }
    if(!changed)return null;
    const steps=parsePlan(match[1]+words.join('')+(match[3]||''),last,false);
    if(!steps)return null;
    const flat=steps.flatMap(s=>s.do==='chartBundle'?s.steps:[s]);
    if(flat.length!==(match[1]==='add '?1:2)||flat.at(-1).do!=='ind'||flat.length===2&&flat[0].do!=='chart')return null;
    return flat;
  }
  function chartCorrection(text,nested){
    if(typeof text!=='string'||text.length>240||!/^(?:please )?(?:show|open) /i.test(text))return null;
    const q=text.toLowerCase().replace(/^(?:please )?(?:show|open) /,'').replace(/[.!?]$/,'').replace(/, */g,' ').replace(/\s+/g,' ');
    if(!/^(?:gold|silver|bitcoin|oil|eurusd|gbpusd)\b/.test(q))return null;
    const issue=reason=>[{do:'gridIssue',reason}];
    if(/\bor\b/.test(q))return issue('choice');
    if(/\b(?:not|except|instead of|without(?! (?:marks|trend|news)\b))\b/.test(q))return issue('excluded');
    const parts=q.split(/ (?:actually|correction|(?:no )?make that) /);
    if(parts.length===1)return null;
    if(nested||parts.length!==2)return issue('correction');
    const [base,fix]=parts;
    const original=/^(gold|silver|bitcoin|oil|eurusd|gbpusd) (?:on (?:the )?)?(.+?)(?: chart)?(?: with (.+))?$/.exec(base);
    if(!original)return issue('correction');
    const interval=value=>({
      'one minute':'1m','five minutes':'5m','fifteen minutes':'15m','thirty minutes':'30m',
      'one hour':'1h','four hours':'4h'
    })[value]||(/^(?:1m|5m|15m|30m|1h|4h)$/.test(value)?value:null);
    const study=value=>{
      const m=/^(ema|sma|wma|hma|rsi|atr) (.+)$/.exec(value);
      if(!m)return null;
      const n=/^[1-9]\d{0,2}$/.test(m[2])?Number(m[2]):spokenPeriods.get(m[2].replace('-',' '));
      return n?{t:m[1],n}:null;
    };
    const chart={do:'chart',market:symbol(original[1]),frame:interval(original[2])};
    if(!chart.market||typeof chart.frame!=='string')return issue('correction');
    const list=original[3]?original[3].split(' and ').map(study):[];
    if(list.some(x=>!x)||list.length>8)return issue('correction');
    const market=/^(gold|silver|bitcoin|oil|eurusd|gbpusd)(?: (.+))?$/.exec(fix);
    const replace=/^replace (.+?) with (.+)$/.exec(fix);
    const only=/^keep only (ema|sma|wma|hma|rsi|atr)$/.exec(fix);
    const scale=/^(.+?) keeping study spans$/.exec(fix);
    const unique=()=>new Set(list.map(safeStudyLabel)).size===list.length;
    if(!unique())return issue('correction');
    if(replace||fix.startsWith('skip ')){
      const old=study(replace?replace[1]:fix.slice(5));
      const index=list.findIndex(item=>item.t===old?.t&&item.n===old.n);
      if(index<0)return issue('correction');
      if(replace){
        const next=study(replace[2]);
        if(!next||safeStudyLabel(next)===safeStudyLabel(old))return issue('correction');
        list[index]=next;
      }else list.splice(index,1);
    }else if(only){
      const keep=list.filter(item=>item.t===only[1]);
      if(!keep.length||keep.length===list.length)return issue('correction');
      list.splice(0,list.length,...keep);
    }else if(fix.startsWith('also add ')){
      const extra=study(fix.slice(9));
      if(!extra||list.length>=8)return issue('correction');
      list.push(extra);
    }else if(scale){
      const minutes={'1m':1,'5m':5,'15m':15,'30m':30,'1h':60,'4h':240};
      const next=interval(scale[1]);
      if(!list.length||typeof next!=='string'||next===chart.frame)return issue('correction');
      for(const item of list){
        item.n=item.n*minutes[chart.frame]/minutes[next];
        if(!safeStudyLabel(item))return issue('correction');
      }
      chart.frame=next;
    }else if(market){
      chart.market=symbol(market[1]);
      if(market[2])chart.frame=interval(market[2]);
      if(!chart.market||typeof chart.frame!=='string')return issue('correction');
    }else if(typeof interval(fix)==='string')chart.frame=interval(fix);
    else{
      const replacement=study(fix);
      const matches=list.filter(item=>item.t===replacement?.t);
      if(matches.length!==1)return issue('correction');
      matches[0].n=replacement.n;
    }
    if(!unique())return issue('correction');
    return [{do:'setupPreview',action:'preview',steps:[chart,...(list.length?[{do:'ind',list}]:[])]}];
  }
  function plan(text,last,nested=false){
    const steps=chartCorrection(text,nested)||(!nested&&spokenStudyPlan(text,last))||parsePlan(text,last,nested);
    return steps?steps.flatMap(s=>s.do==='chartBundle'?s.steps:[s]):null;
  }
  function studyComparison(text,last,nested,selection){
    const issue=[{do:'previewIssue'}];
    if(nested||text.length>300)return issue;
    const m=/^preview comparison studies(?::| for) (.+?) using (.+?)( and return)?$/.exec(text);
    if(!m)return issue;
    const grid=comparisonGrid('compare '+m[1],last);
    if(grid?.do!=='charts'||grid.list.length<2||grid.list.some(p=>!p.k||!p.tf))return issue;
    const rules=m[2].split(' plus '),scoped=rules.some(r=>r.includes(' for '));
    const groups=grid.list.map(()=>[]);
    let fallback=null;
    for(const rule of rules){
      const [raw,target,...extra]=rule.split(' for ');
      const body=raw.replace(/\b([eswh])\.? ?m\.? ?a\b\.?/g,'$1ma').replace(/\br\.? ?s\.? ?i\b\.?/g,'rsi').replace(/\ba\.? ?t\.? ?r\b\.?/g,'atr')
        .replace(/^(ema|sma|wma|hma|rsi|atr) ([a-z-]+(?: [a-z]+)?)(?= matching panel | doubling | alternating |$)/,
          (full,t,n)=>spokenPeriods.has(n.replace('-',' '))?t+' '+spokenPeriods.get(n.replace('-',' ')):full);
      if(extra.length||scoped&&!target)return issue;
      const pattern=/^(ema|sma|wma|hma|rsi|atr) ([1-9]\d{0,2}) (matching panel ([1-4]|one|two|three|four) span|doubling by interval|alternating with ([a-z0-9-]+(?: [a-z]+)?) by panel)$/.exec(body);
      if(pattern){
        if(target&&target!=='all')return issue;
        const minutes={'1m':1,'5m':5,'15m':15,'30m':30,'1h':60,'4h':240};
        const ref=grid.list[(Number(pattern[4])||spokenPeriods.get(pattern[4]))-1];
        const other=pattern[5]?.replace('-',' ');
        const second=/^[1-9]\d{0,2}$/.test(other)?Number(other):spokenPeriods.get(other);
        const periods=[...new Set(grid.list.map(p=>minutes[p.tf]))].sort((a,b)=>a-b);
        if(pattern[5]&&(!second||second===Number(pattern[2])))return issue;
        if(!pattern[5]&&(periods.includes(undefined)||(!pattern[4]&&periods.length<2)))return issue;
        for(const [i,p] of grid.list.entries()){
          const base=Number(pattern[2]);
          const n=pattern[4]?base*minutes[ref?.tf]/minutes[p.tf]:pattern[5]?(i%2?second:base):base*2**periods.indexOf(minutes[p.tf]);
          const item={t:pattern[1],n};
          if(!safeStudyLabel(item))return issue;
          groups[i].push(item);
        }
        continue;
      }
      const ramp=/^(ema|sma|wma|hma|rsi|atr) from (\d{1,3}) to (\d{1,3}) across charts$/.exec(body);
      if(ramp){
        const first=Number(ramp[2]),last=Number(ramp[3]),gap=(last-first)/(groups.length-1);
        if(!first||!last||!gap||!Number.isInteger(gap)||target&&target!=='all')return issue;
        groups.forEach((group,i)=>group.push({t:ramp[1],n:first+i*gap}));
        continue;
      }
      const sequence=/^(ema|sma|wma|hma|rsi|atr) ([\d, /and]+) respectively$/.exec(body);
      if(sequence){
        if(target&&target!=='all')return issue;
        const lengths=sequence[2].split(/, *(?:and )?| and |\//);
        if(lengths.length!==groups.length||lengths.some(x=>!/^\d{1,3}$/.test(x)||!Number(x)))return issue;
        lengths.forEach((x,i)=>groups[i].push({t:sequence[1],n:Number(x)}));
        continue;
      }
      const span=/^(ema|sma|wma|hma|rsi|atr) spanning (\d{1,4}) nominal hours$/.exec(body);
      if(span){
        if(target&&target!=='all')return issue;
        const minutes={'1m':1,'5m':5,'15m':15,'30m':30,'1h':60,'4h':240};
        for(const [i,p] of grid.list.entries()){
          const item={t:span[1],n:Number(span[2])*60/minutes[p.tf]};
          if(!safeStudyLabel(item))return issue;
          groups[i].push(item);
        }
        continue;
      }
      const mapped=/^(ema|sma|wma|hma|rsi|atr) (\d{1,3}(?:\/\d{1,3})+) by (market order|interval rank per market)$/.exec(body);
      if(mapped){
        if(target&&target!=='all')return issue;
        const lengths=mapped[2].split('/').map(Number),markets=[...new Set(grid.list.map(x=>x.k))];
        if(lengths.includes(0))return issue;
        for(const [i,p] of grid.list.entries()){
          const byMarket=mapped[3]==='market order';
          const axis=byMarket?markets:intervalOrder.filter(tf=>grid.list.some(x=>x.k===p.k&&x.tf===tf));
          const index=axis.indexOf(byMarket?p.k:p.tf);
          if(axis.length!==lengths.length||index<0)return issue;
          groups[i].push({t:mapped[1],n:lengths[index]});
        }
        continue;
      }
      const grouped=/^(ema|sma|wma|hma|rsi|atr) (\d{1,3}(?:\/\d{1,3})+) by ascending interval$/.exec(body);
      if(grouped){
        const lengths=grouped[2].split('/').map(Number);
        const frames=intervalOrder.filter(tf=>grid.list.some(p=>p.tf===tf));
        if(target&&target!=='all'||frames.length!==lengths.length||lengths.includes(0)||grid.list.some(p=>!frames.includes(p.tf)))return issue;
        grid.list.forEach((p,i)=>groups[i].push({t:grouped[1],n:lengths[frames.indexOf(p.tf)]}));
        continue;
      }
      const list=indsIn(body);
      if(!list?.length||!list.every(safeStudyLabel))return issue;
      if(target==='remaining charts'){
        if(fallback)return issue;
        fallback=list;continue;
      }
      const all=!target||target==='all',except=target?.startsWith('all except ');
      const selector=except?target.slice(11):target;
      const numbered=/^panels? (\d+(?:(?:, | and )\d+)*)$/.exec(selector||'');
      const ids=numbered?.[1].match(/\d+/g).map(Number);
      if(ids&&(new Set(ids).size!==ids.length||ids.some(id=>!groups[id-1])))return issue;
      const relative=/^panels (shorter|longer) than panel ([1-4]|one|two|three|four)$/.exec(selector||'');
      if(relative||selector==='markets with multiple intervals'){
        const ref=relative&&grid.list[(Number(relative[2])||spokenPeriods.get(relative[2]))-1];
        if(relative&&(!ref||grid.list.some(p=>!intervalOrder.includes(p.tf))))return issue;
        const hits=grid.list.map(p=>{
          if(!relative)return new Set(grid.list.filter(x=>x.k===p.k).map(x=>x.tf)).size>1;
          const diff=intervalOrder.indexOf(p.tf)-intervalOrder.indexOf(ref.tf);
          return relative[1]==='shorter'?diff<0:diff>0;
        });
        if(!hits.some(Boolean)||except&&hits.every(Boolean))return issue;
        hits.forEach((hit,i)=>{if(hit!==!!except)groups[i].push(...list);});
        continue;
      }
      if(selector==='last panel selection'||selector==='last selected markets'){
        if(!selection?.length||selection.some(x=>!grid.list.some(p=>p.k===x.k&&p.tf===x.tf)))return issue;
        const hits=grid.list.map(p=>selection.some(x=>x.k===p.k&&(selector==='last selected markets'||p.tf===x.tf)));
        if(except&&hits.every(Boolean))return issue;
        hits.forEach((hit,i)=>{if(hit!==!!except)groups[i].push(...list);});
        continue;
      }
      if(/^panels (?:between |with (?:the )?same (?:market|interval) as panel |at intervals shared by all markets$)/.test(selector||'')){
        const selection=comparisonFollowup('keep '+selector,grid.list,{});
        if(selection?.[0]?.do!=='charts')return issue;
        const hits=grid.list.map(p=>selection[0].list.some(x=>x.k===p.k&&x.tf===p.tf));
        if(except&&hits.every(Boolean))return issue;
        hits.forEach((hit,i)=>{if(hit!==!!except)groups[i].push(...list);});
        continue;
      }
      const edge=/^(shortest|longest) chart per market$/.exec(selector||'');
      if(edge){
        if(grid.list.some(p=>!intervalOrder.includes(p.tf)))return issue;
        const best=edge[1]==='shortest'?Math.min:Math.max;
        const hits=grid.list.map(p=>intervalOrder.indexOf(p.tf)===best(...grid.list.filter(x=>x.k===p.k).map(x=>intervalOrder.indexOf(x.tf))));
        if(except&&hits.every(Boolean))return issue;
        hits.forEach((hit,i)=>{if(hit!==!!except)groups[i].push(...list);});
        continue;
      }
      const match=all||ids?null:chartTarget(selector);
      if(!all&&!ids&&!match?.market&&!match?.frame)return issue;
      const hits=grid.list.map((p,i)=>ids?ids.includes(i+1):all||(!match.market||p.k===match.market)&&(!match.frame||p.tf===match.frame));
      if(except&&!hits.some(Boolean))return issue;
      let matched=false;
      hits.forEach((hit,i)=>{
        if(except?!hit:hit){matched=true;groups[i].push(...list);}
      });
      if(!matched)return issue;
    }
    if(fallback){
      const empty=groups.filter(group=>!group.length);
      if(!empty.length||empty.length===groups.length)return issue;
      for(const group of empty)group.push(...fallback);
    }
    const missing=grid.list.filter((_,i)=>!groups[i].length);
    if(groups.some(list=>list.length>8||new Set(list.map(safeStudyLabel)).size!==list.length))return issue;
    const steps=grid.list.map(({k,tf},i)=>({do:'ind',market:k,frame:tf,list:groups[i]}));
    if(m[3])steps.push(grid);
    if(missing.length)return [{do:'previewIssue',missingStudies:missing,incomplete:steps}];
    return [{do:'setupPreview',action:'preview',steps}];
  }
  const replayMonths='january february march april may june july august september october november december'.split(' ');
  function spokenReplayDates(value){
    const format=(year,month,day)=>{
      const index=replayMonths.indexOf(month);
      if(index<0)return value;
      const ym=year+'-'+String(index+1).padStart(2,'0');
      return day?ym+'-'+day.padStart(2,'0'):ym;
    };
    const shared=/^([a-z]+) (\d{1,2}(?:(?:, (?:and )?| and )\d{1,2}){1,3}),? (\d{4})$/.exec(value);
    if(shared&&replayMonths.includes(shared[1]))return shared[2].match(/\d+/g).map(day=>format(shared[3],shared[1],day)).join(' and ');
    return value.replace(/\b([a-z]+) (\d{1,2}),? (\d{4})\b/g,(s,m,d,y)=>replayMonths.includes(m)?format(y,m,d):s)
      .replace(/\b(\d{1,2}) ([a-z]+) (\d{4})\b/g,(s,d,m,y)=>replayMonths.includes(m)?format(y,m,d):s)
      .replace(/\b([a-z]+) (\d{4})\b/g,(s,m,y)=>replayMonths.includes(m)?format(y,m):s)
      .replace(/\b(two|three|four)(?= (?:weekly|monthly|dates|months|quarters|mondays|tuesdays|wednesdays|thursdays|fridays)\b)/g,n=>spokenPeriods.get(n));
  }
  function calendarReplayPlan(text,nested){
    const issue=[{do:'previewIssue'}];
    if(nested||text.length>220)return issue;
    const m=/^preview replay series for (.+?) on (.+?)( respectively| by chart| by date)?(?: using (.+))?$/.exec(text);
    if(!m)return issue;
    m[2]=spokenReplayDates(m[2]);
    const charts=m[1].split(/ vs | versus /).map(q=>chartTarget(q.replace(/\b(one|four) hours?$/,(_,n)=>spokenPeriods.get(n)+'h').replace(/\b(one|five|fifteen|thirty) minutes?$/,(_,n)=>spokenPeriods.get(n)+'m')));
    if(charts.length>4||charts.some(c=>!c?.market||!c.frame)||new Set(charts.map(c=>c.market+' '+c.frame)).size!==charts.length)return issue;
    const mode=m[3]?.trim();
    if(mode&&charts.length<2)return issue;
    const weekly=/^(\d+) weekly dates from (\d{4}-\d\d-\d\d)$/.exec(m[2]);
    const around=/^(\d+) weekdays? either side of (\d{4}-\d\d-\d\d)$/.exec(m[2]);
    const monthly=/^((?:first|second|third|fourth|fifth|last) (?:monday|tuesday|wednesday|thursday|friday|saturday|sunday)) from (\d{4}-\d\d) for ([234]) months$/.exec(m[2]);
    const boundary=/^(first weekday|last weekday|month end) from (\d{4})-(0[1-9]|1[0-2]) for ([234]) months$/.exec(m[2]);
    const quarter=/^quarter ends from (\d{4}) q([1-4]) for ([234]) quarters$/.exec(m[2]);
    const anchored=/^([234]) monthly dates from (\d{4}-\d\d-\d\d)$/.exec(m[2]);
    const stride=/^([234]) dates every ([1-9]\d?) weekdays? from (\d{4}-\d\d-\d\d)$/.exec(m[2]);
    const centered=/^(\d{4}-\d\d-\d\d) and ([1-9]\d?) weekdays? either side$/.exec(m[2]);
    const edges=/^first and last weekdays of (\d{4})-(0[1-9]|1[0-2])$/.exec(m[2]);
    const quarterStart=/^quarter starts from (\d{4}) q([1-4]) for ([234]) quarters$/.exec(m[2]);
    const scheduled=/^([234]) (mondays|tuesdays|wednesdays|thursdays|fridays) after (\d{4}-\d\d-\d\d)$/.exec(m[2]);
    const backward=/^([234]) weekly dates ending (\d{4}-\d\d-\d\d)$/.exec(m[2]);
    const weekEdges=/^monday and friday of the week of (\d{4}-\d\d-\d\d)$/.exec(m[2]);
    let dates;
    if(edges||quarterStart){
      const year=Number((edges||quarterStart)[1]);
      if(year<1000||year>9998)return issue;
      const iso=(m,d)=>new Date(Date.UTC(year,m,d)).toISOString().slice(0,10);
      if(edges){
        const month=Number(edges[2]);
        dates=['weekday on or after '+iso(month-1,1),'weekday on or before '+iso(month,0)];
      }else dates=Array.from({length:Number(quarterStart[3])},(_,i)=>iso((Number(quarterStart[2])-1+i)*3,1));
    }else if(scheduled||backward||weekEdges){
      const ref=(scheduled||backward||weekEdges).at(-1),day=new Date(ref+'T00:00:00Z');
      if(!Number.isFinite(day.getTime())||day.toISOString().slice(0,10)!==ref)return issue;
      const offset=n=>new Date(day.getTime()+n*86400000).toISOString().slice(0,10);
      if(scheduled){
        const target='sundays mondays tuesdays wednesdays thursdays fridays'.split(' ').indexOf(scheduled[2]);
        const gap=(target-day.getUTCDay()+7)%7||7;
        dates=Array.from({length:Number(scheduled[1])},(_,i)=>offset(gap+7*i));
      }else if(backward){
        const count=Number(backward[1]);
        dates=Array.from({length:count},(_,i)=>offset((i-count+1)*7));
      }else{
        const monday=-((day.getUTCDay()+6)%7);
        dates=[offset(monday),offset(monday+4)];
      }
    }else if(boundary||quarter){
      const year=Number(boundary?boundary[2]:quarter[1]);
      if(year<1000||year>9998)return issue;
      dates=Array.from({length:Number(boundary?boundary[4]:quarter[3])},(_,i)=>{
        const month=boundary?Number(boundary[3])+i:(Number(quarter[2])+i)*3;
        const first=boundary?.[1]==='first weekday';
        const date=new Date(Date.UTC(year,first?month-1:month,first?1:0)).toISOString().slice(0,10);
        return first?'weekday on or after '+date:boundary?.[1]==='last weekday'?'weekday on or before '+date:date;
      });
    }else if(anchored){
      dates=Array.from({length:Number(anchored[1])},(_,i)=>i?i+' months after '+anchored[2]:anchored[2]);
    }else if(stride){
      dates=Array.from({length:Number(stride[1])},(_,i)=>i?i*Number(stride[2])+' weekdays after '+stride[3]:stride[3]);
    }else if(centered){
      dates=[centered[2]+' weekdays before '+centered[1],centered[1],centered[2]+' weekdays after '+centered[1]];
    }else if(weekly){
      const n=Number(weekly[1]);
      if(n<2||n>4)return issue;
      dates=Array.from({length:n},(_,i)=>i?i*7+' days after '+weekly[2]:weekly[2]);
    }else if(around){
      dates=['before','after'].map(dir=>around[1]+' weekdays '+dir+' '+around[2]);
    }else if(monthly){
      const d=new Date(monthly[2]+'-01T00:00:00Z');
      if(!Number.isFinite(d.getTime()))return issue;
      dates=Array.from({length:Number(monthly[3])},()=>{
        const month=d.toISOString().slice(0,7);
        d.setUTCMonth(d.getUTCMonth()+1);
        return monthly[1]+' of '+month;
      });
    }else{
      dates=m[2].split(/, (?:and )?| and /);
      if(dates.length>4||dates.some(x=>!/^\d{4}-\d\d-\d\d$/.test(x))||new Set(dates).size!==dates.length)return issue;
    }
    const starts=dates.map(x=>replayPlan(x,true));
    if(starts.some(x=>x.do!=='replay'))return issue;
    if(mode==='respectively'&&charts.length!==starts.length)return issue;
    const pairs=mode==='respectively'?starts.map((x,i)=>({...x,...charts[i]})):
      mode==='by chart'?charts.flatMap(c=>starts.map(x=>({...x,...c}))):starts.flatMap(x=>charts.map(c=>({...x,...c})));
    if(pairs.length<2||pairs.length>4)return issue;
    const assigned=pairs.map(()=>[]);
    if(m[4]){
      const times=pairs.map(x=>Date.parse(x.date+'T00:00:00Z')+(x.offset||0)*86400000);
      if(times.some(t=>!Number.isFinite(t)))return issue;
      const timeline=[...new Set(times)].sort((a,b)=>a-b);
      let fallback;
      for(const rule of m[4].split(' plus ')){
        const [raw,target,...extra]=(rule.includes(' for ')?rule:rule.replace(/^(.*?) (before|after|on|in) (?=[a-z]+ \d|\d{4}-)/,'$1 for $2 ')).split(' for ');
        if(extra.length)return issue;
        const body=raw.replace(/\b([eswh])\.? ?m\.? ?a\b\.?/g,'$1ma').replace(/\br\.? ?s\.? ?i\b\.?/g,'rsi').replace(/\ba\.? ?t\.? ?r\b\.?/g,'atr')
          .replace(/^(ema|sma|wma|hma|atr|rsi) ([a-z-]+(?: [a-z]+)?)$/, (full,type,n)=>spokenPeriods.has(n.replace('-',' '))?type+' '+spokenPeriods.get(n.replace('-',' ')):full);
        const ramp=/^(ema|sma|wma|hma|atr|rsi) from ([1-9]\d{0,2}) to ([1-9]\d{0,2}) by date$/.exec(body);
        if(ramp){
          const base=Number(ramp[2]),step=(Number(ramp[3])-base)/(timeline.length-1);
          if(target||!step||!Number.isInteger(step))return issue;
          times.forEach((t,i)=>assigned[i].push({t:ramp[1],n:base+step*timeline.indexOf(t)}));
          continue;
        }
        const list=indsIn(body);
        if(extra.length||!list?.length||list.length>8||!list.every(safeStudyLabel))return issue;
        if(target==='remaining replays'){
          if(fallback)return issue;
          fallback=list;
          continue;
        }
        const except=target?.startsWith('all except ');
        const selector=except?target.slice(11):target;
        const ref=/^(chart|date|replay) ([1-4])$/.exec(selector||'');
        const cell=/^chart ([1-4]) on date ([1-4])$/.exec(selector||'');
        const span=/^replays ([1-4]) through ([1-4])$/.exec(selector||'');
        const parity=/^(odd|even) replays$/.exec(selector||'');
        const named=/^(market|interval) (.+)$/.exec(selector||'');
        if(span&&(Number(span[1])>=Number(span[2])||Number(span[2])>pairs.length))return issue;
        const calendar=selector&&spokenReplayDates(selector);
        const event=/^(before|after|on) (\d{4}-\d\d-\d\d)$/.exec(calendar||'');
        const when=event&&Date.parse(event[2]+'T00:00:00Z');
        if(event&&(!Number.isFinite(when)||new Date(when).toISOString().slice(0,10)!==event[2]))return issue;
        const month=/^in (\d{4}-\d\d)$/.exec(calendar||'');
        const weekday=['sundays','mondays','tuesdays','wednesdays','thursdays','fridays','saturdays'].indexOf(selector);
        const edge=selector==='chronological endpoints';
        const gap=/^starts after gaps of at least ([1-9]\d{0,2}) days?$/.exec(selector||'');
        if(target!==undefined&&target!=='all'&&!ref&&!cell&&!span&&!parity&&!named&&!event&&!month&&weekday<0&&!edge&&!gap)return issue;
        const selected=pairs.map((x,i)=>{
          const t=times[i];
          if(event)return event[1]==='before'?t<when:event[1]==='after'?t>when:t===when;
          if(month)return new Date(t).toISOString().slice(0,7)===month[1];
          if(weekday>=0)return new Date(t).getUTCDay()===weekday;
          if(edge)return t===timeline[0]||t===timeline.at(-1);
          if(gap){
            const previous=timeline[timeline.indexOf(t)-1];
            return previous!==undefined&&t-previous>=Number(gap[1])*86400000;
          }
          const ci=charts.findIndex(c=>x.market===c.market&&x.frame===c.frame);
          const di=mode==='respectively'?i:mode==='by chart'?i%starts.length:Math.floor(i/charts.length);
          if(ref)return Number(ref[2])===1+({chart:ci,date:di,replay:i})[ref[1]];
          if(cell)return Number(cell[1])===ci+1&&Number(cell[2])===di+1;
          if(span)return i+1>=Number(span[1])&&i+1<=Number(span[2]);
          if(parity)return i%2===(parity[1]==='odd'?0:1);
          if(named)return named[1]==='market'?symbol(named[2])===x.market:frame(named[2])===x.frame;
          return true;
        });
        if(!selected.some(Boolean))return issue;
        let matched=false;
        selected.forEach((hit,i)=>{
          if(hit===!!except)return;
          matched=true;
          assigned[i].push(...list);
        });
        if(!matched)return issue;
      }
      if(fallback){
        const empty=assigned.filter(list=>!list.length);
        if(!empty.length||empty.length===assigned.length)return issue;
        for(const list of empty)list.push(...fallback);
      }
      if(assigned.some(list=>!list.length||list.length>8||new Set(list.map(safeStudyLabel)).size!==list.length))return issue;
    }
    const steps=pairs.flatMap((x,i)=>[...(i?[{do:'replay',off:true}]:[]),x,...(assigned[i].length?[{do:'ind',list:structuredClone(assigned[i])}]:[])]);
    return [{do:'setupPreview',action:'preview',calendarSeries:true,steps}];
  }
  function parsePlan(text, last, nested=false) {
    if(/^preview replay series\b/i.test(String(text||'').trim()))return calendarReplayPlan(text.trim().toLowerCase().replace(/[.!?]+$/,''),nested);
    if(/^preview comparison studies\b/i.test(String(text||'').trim()))return studyComparison(text.trim().toLowerCase().replace(/[.!?]+$/,''),last,nested);
    const workload=/^(review most urgent chart draft|count pending chart actions)$/.exec(String(text||'').trim().toLowerCase().replace(/[.!?]+$/,''));
    if(workload)return [{do:'pageCheck',action:nested?'invalid':workload[1].startsWith('review')?'urgent':'count',targets:[]}];
    const namedPick=/^preview page picks by name (.+)$/.exec(String(text||'').trim().toLowerCase().replace(/[.!?]+$/,''));
    if(namedPick){
      const targets=namedPick[1].split(/, *(?:and )?| and /);
      if(nested||targets.length>12||!targets.every(k=>Object.hasOwn(PLACES,k)))return [{do:'pageCheck',action:'invalid',clearChoice:true}];
      return [{do:'pageCheck',action:'previewPick',targets}];
    }
    const pickPolicy=/^(?:require ([1-9]\d?) of page picks ([1-9]\d?(?: and [1-9]\d?)+) before leaving|simulate page picks ([1-9]\d?(?: and [1-9]\d?)+) unavailable|move page pick ([1-9]\d?) (before|after) ([1-9]\d?) in preview|(pin page pick destination|unlock page pick availability|audit page pick failures))$/.exec(String(text||'').trim().toLowerCase().replace(/[.!?]+$/,''));
    if(pickPolicy){
      const [,n,group,absent,moving,position,anchor,op]=pickPolicy;
      return nested?[{do:'pageCheck',action:'invalid'}]:[{do:'pageCheck',action:moving?'editPick':'checkPick',mode:position||(group?'quorum':absent?'outage':op.split(' ')[0]),number:Number(n||moving||0),anchor:Number(anchor||0),ids:(group||absent)?.split(' and ').map(Number)}];
    }
    const revise=/^(clear page pick requirements|compare page pick edits|lock page pick availability|require page picks (\d+(?: and \d+)+) before leaving|simulate page pick (\d+) unavailable|replace page pick (\d+) with (\d+) in preview)$/.exec(String(text||'').trim().toLowerCase().replace(/[.!?]+$/,''));
    if(revise){
      if(nested)return [{do:'pageCheck',action:'invalid'}];
      const mode=revise[1].split(' ')[0];
      return [{do:'pageCheck',action:mode==='replace'?'editPick':'checkPick',mode,number:Number(revise[4]||revise[3]||0),replacement:Number(revise[5]||0),ids:revise[2]?.split(' and ').map(Number)}];
    }
    const checkPick=/^(refresh page pick preview|check page pick readiness|forget page pick edits|keep available page picks in preview|require page pick (\d+) before leaving|require (\d+) available fallbacks? before leaving)$/.exec(String(text||'').trim().toLowerCase().replace(/[.!?]+$/,''));
    if(checkPick){
      const mode=checkPick[2]?'required':checkPick[3]?'minimum':checkPick[1].split(' ')[0];
      return nested?[{do:'pageCheck',action:'invalid'}]:[{do:'pageCheck',action:mode==='keep'?'editPick':'checkPick',mode,number:Number(checkPick[2]||checkPick[3]||0)}];
    }
    const editPick=/^(?:(promote|remove|append) page pick ([1-9]\d*) (in|from|to) preview|(undo|redo|reset) page pick edits)$/.exec(String(text||'').trim().toLowerCase().replace(/[.!?]+$/,''));
    if(editPick)return nested||editPick[1]&&({promote:'in',remove:'from',append:'to'})[editPick[1]]!==editPick[3]?[{do:'pageCheck',action:'invalid'}]:[{do:'pageCheck',action:'editPick',mode:editPick[1]||editPick[4],number:Number(editPick[2]||0)}];
    const picks=/^(?:number available pages from (.+)|(recheck page picks|discard page picks|show page access changes|append newly available page picks|open previewed page pick|review page pick priority|cancel page pick preview|protect previewed page pick)|open page pick (\d+) if no chart work is pending|(open|preview) first available page pick (.+?)( if no chart work is pending)?)$/.exec(String(text||'').trim().toLowerCase().replace(/[.!?]+$/,''));
    if(picks){
      const [,shortlist,review,single,verb,priority,guard]=picks;
      const targets=(shortlist||priority||'').split(/, *(?:and )?| and /);
      const invalid=[{do:'pageCheck',action:'invalid',clearChoice:verb==='preview'}];
      if(nested||targets.length>12)return invalid;
      if(shortlist)return targets.every(k=>Object.hasOwn(PLACES,k))?[{do:'pageCheck',action:'number',targets}]:invalid;
      if(priority&&(!targets.every(n=>/^[1-9]\d*$/.test(n))||new Set(targets).size!==targets.length))return invalid;
      const action=review?({'cancel page pick preview':'cancelPick','protect previewed page pick':'protectPick','open previewed page pick':'confirmPick','review page pick priority':'priorityPick','append newly available page picks':'extendPicks','recheck page picks':'recheck','discard page picks':'discardPicks','show page access changes':'accessChanges'})[review]:
        verb==='preview'?(guard?'guardPreview':'previewPick'):single||guard?'guardPick':'firstPick';
      return [{do:'pageCheck',action,ids:single?[Number(single)]:priority?targets.map(Number):[]}];
    }
    const pageOptions=/^(number available pages|open page pick (\d+)|check access to (.+)|open (.+?) or fall back to (.+?) if no chart work is pending|show chart work deadlines)$/.exec(String(text||'').trim().toLowerCase().replace(/[.!?]+$/,''));
    if(pageOptions){
      const [,mode,id,check,first,second]=pageOptions;
      const targets=check?check.split(/, *(?:and )?| and /):first?[first,second]:[];
      if(nested||targets.length>12||targets.some(k=>!Object.hasOwn(PLACES,k)))return [{do:'pageCheck',action:'invalid'}];
      return [{do:'pageCheck',action:id?'pick':check?'access':first?'guardFallback':mode.startsWith('number')?'number':'deadlines',targets,id:Number(id)}];
    }
    const nav=/^(show available pages|check before leaving|open (.+?) if no chart work is pending|open (.+?) or fall back to (.+))$/.exec(String(text||'').trim().toLowerCase().replace(/[.!?]+$/,''));
    if(nav){
      const targets=nav[2]?[nav[2]]:nav[3]?[nav[3],nav[4]]:[];
      if(nested||targets.some(t=>!Object.hasOwn(PLACES,t)))return [{do:'pageCheck',action:'invalid'}];
      return [{do:'pageCheck',action:nav[2]?'guard':nav[3]?'fallback':nav[1].startsWith('show')?'list':'inspect',targets}];
    }
    const sweep=/^preview (matched markets|market pairs|adjacent intervals|anchored intervals|paired grids|reference panel \d+|rolling windows|original panels) across (.+?)( and return)?$/.exec(String(text||'').trim().toLowerCase().replace(/[.!?]+$/,''));
    if(sweep)return nested?[{do:'previewIssue'}]:[{do:'recentPanels',action:'sweep',kind:sweep[1],frames:sweep[2].split(/\s*,\s*(?:and\s+)?|\s+and\s+/).map(frame),restore:!!sweep[3]}];
    const panelEdit=/^(?:(?:audit|append missing) side by side on .+|(?:find|prioritize) .+ and .+ together|transpose comparison views|audit comparison columns|queue comparison column \d+|match market order of comparison view \d+|order panels in comparison view \d+ as \d+(?:(?:, *(?:and )?| and )\d+)+|copy panel \d+ from comparison view \d+ to view \d+|retime comparison view \d+ to .+|replace market in comparison view \d+ panel \d+ with .+)$/.exec(String(text||'').trim().toLowerCase().replace(/[.!?]+$/,''));
    if(panelEdit)return nested?[{do:'previewIssue'}]:[{do:'setupPreview',action:'boundary',mode:panelEdit[0]}];
    const tourEdit=/^(find .+ in comparisons|prioritize .+ in comparisons|compare each against original panel \d+|merge comparison views \d+ and \d+|move panel \d+ from comparison view \d+ to view \d+|swap panel \d+ in comparison view \d+ with panel \d+ in view \d+|split comparison view \d+ after panel \d+|pack comparisons into (?:1 panel|[2-4] panels)|isolate panel \d+ from comparison view \d+|(?:diff|queue differences between) comparison views \d+ and \d+|show comparison gaps|append missing comparison pairs|audit comparison switches|align comparison positions|minimize comparison switches|deduplicate pending comparisons|redo comparison edit|show comparison coverage|revisit applied comparison \d+|remove reviewed panels from comparisons|pin original panel \d+ to comparisons|exclude (?:market|interval) .+ from comparisons|regroup comparisons by (?:market|interval)|read (?:news|price|levels|trend) for comparison view \d+)$/.exec(String(text||'').trim().toLowerCase().replace(/[.!?]+$/,''));
    if(tourEdit)return nested?[{do:'previewIssue'}]:[{do:'setupPreview',action:'boundary',mode:tourEdit[1]}];
    const walkthrough=/^preview (complete|missing) comparison by (market|interval)( and return)?[.!?]*$/i.exec(String(text||'').trim().toLowerCase());
    if(walkthrough)return nested?[{do:'previewIssue'}]:[{do:'recentPanels',action:'tour',subset:walkthrough[1],group:walkthrough[2],restore:!!walkthrough[3]}];
    const matrix=/^(check comparison grid|preview complete comparison grid|preview missing comparison panels|preview comparison at panel (\d+) interval)$/.exec(String(text||'').trim().toLowerCase().replace(/[.!?]+$/,''));
    if(matrix){
      if(nested)return [{do:'previewIssue'}];
      return [{do:'recentPanels',action:matrix[2]?'reference':matrix[1].split(' ')[0]==='check'?'audit':matrix[1].split(' ')[1],ids:matrix[2]?[Number(matrix[2])-1]:[]}];
    }
    const panelTool=/^preview (?:replays? for panels? (\d+(?:(?:, *(?:and )?| and )\d+)*) from (.+)|panel (\d+) across (intervals|markets) (.+)|alert levels for panel (\d+))$/.exec(String(text||'').trim().toLowerCase().replace(/[.!?]+$/,''));
    if(panelTool){
      if(nested)return [{do:'previewIssue'}];
      const ids=(panelTool[1]||panelTool[3]||panelTool[6]).match(/\d+/g).map(n=>Number(n)-1);
      return [{do:'recentPanels',ids,action:panelTool[1]?'replay':panelTool[4]||'alerts',when:panelTool[2],values:panelTool[5]}];
    }
    const linked=String(text||'').trim().toLowerCase().replace(/[.!?]+$/,'');
    const focusPlan=/^(?:check focused panel|preview focused panel (with (.+?)|against last selection|against each market across displayed intervals)( and return)?)$/.exec(linked);
    if(focusPlan)return nested||linked.length>200||SPLIT.test(linked)?[{do:'previewIssue'}]:[{do:'recentPanels',action:focusPlan[1]?'focusPlan':'focusAudit',mode:focusPlan[1],studies:focusPlan[2],restore:!!focusPlan[3]}];
    const focusRead=/^read (.+?) for (?:the )?(focused panel|other markets at the focused interval|other intervals of the focused market)$/.exec(linked);
    if(focusRead)return nested||linked.length>150||SPLIT.test(linked)?[{do:'previewIssue'}]:[{do:'recentPanels',action:'contextRead',focus:focusRead[2],topics:focusRead[1]}];
    const choice=/^(?:choose panel (\d+)|choose the (.+) panel|choose matching panels|cancel panel choice)$/.exec(linked);
    if(choice)return nested||linked.length>100?[{do:'previewIssue'}]:[{do:'recentPanels',action:'resolveRead',number:choice[1],target:choice[2],cancel:linked==='cancel panel choice'}];
    const selectionCommand=linked==='show last panel selection'?'inspectRead':linked==='forget last panel selection'?'forgetRead':linked==='preview last panel selection'?'previewRead':null;
    if(selectionCommand)return nested?[{do:'previewIssue'}]:[{do:'recentPanels',action:selectionCommand}];
    const mapped=/^(?:refresh last panel readings|copy readings from panel (\d+) to (panels? \d+(?: and \d+)*)|transfer reading assignments to panels (\d+(?: and \d+)+))$/.exec(linked);
    if(mapped)return nested||linked.length>100?[{do:'previewIssue'}]:[{do:'recentPanels',action:'mappedRead',from:mapped[1],to:mapped[2],positions:mapped[3]}];
    const repeatRead=/^same readings for (.{1,100})$/.exec(linked);
    if(repeatRead)return nested?[{do:'previewIssue'}]:[{do:'recentPanels',action:'contextRead',repeat:repeatRead[1]}];
    if(linked.startsWith('preview current comparison with ')){
      const edit=/^preview current comparison with (?:intervals swapped between panels (\d+) and (\d+)|(.+?) replaced by (.+?)|(.+?) added for each market|all intervals one step (higher|lower))( and return)?$/.exec(linked);
      if(nested||!edit||linked.length>160)return [{do:'previewIssue'}];
      return [{do:'recentPanels',action:'reshape',swap:edit[1]?[Number(edit[1])-1,Number(edit[2])-1]:null,
        source:edit[3],dest:edit[4],add:edit[5],shift:edit[6],restore:!!edit[7]}];
    }
    const repair=/^(?:show incomplete studies|discard incomplete studies|fill missing studies with (.+)|copy studies from panel (\d+) to missing charts|(?:assign|replace) draft studies for panels? (\d+(?: and \d+)*) with (.+)|(?:undo|redo) incomplete study edit|preview assigned studies only|swap draft studies between panels (\d+) and (\d+)|mirror missing studies by interval)$/.exec(linked);
    if(repair)return nested||linked.length>180||SPLIT.test(linked)?[{do:'previewIssue'}]:[{do:'recentPanels',action:'repairStudies',mode:linked.split(' ')[0],body:repair[1]||repair[4],from:repair[2],ids:repair[3]?.split(' and ').map(Number),swap:repair[5]?[Number(repair[5])-1,Number(repair[6])-1]:null}];
    const linkedStudies=/^preview studies for current comparison using (.+)$/.exec(linked);
    if(linkedStudies)return nested||linked.length>300?[{do:'previewIssue'}]:[{do:'recentPanels',action:'currentStudies',rules:linkedStudies[1]}];
    if(/^read (?:price|trend|levels|news)\b.* for (?:the )?(?:each market|other markets|same panels|all panels except .+|panels? .+|.+ panel)$/.test(linked)&&!SPLIT.test(linked)){
      return nested||linked.length>300?[{do:'previewIssue'}]:[{do:'recentPanels',action:'contextRead',query:linked}];
    }
    const recent=/^(show comparison panels|preview comparison panels? (\d+(?:(?:, *(?:and )?| and )\d+)*)(?: with (.+))?|preview prep for panels? (\d+(?:(?:, *(?:and )?| and )\d+)*)|read (price|trend|news|levels) for panels? (\d+(?:(?:, *(?:and )?| and )\d+)*))[.!?]*$/i.exec(String(text||'').trim().toLowerCase().replace(/[.!?]+$/,''));
    if(recent){
      if(nested)return [{do:'previewIssue'}];
      const ids=(recent[2]||recent[4]||recent[6])?.match(/\d+/g).map(n=>Number(n)-1)||[];
      return [{do:'recentPanels',ids,action:recent[2]?'preview':recent[4]?'prep':recent[6]?'read':'show',studies:recent[3],intent:recent[5]}];
    }
    const packing=/^(check prep batches|optimize prep batches|prioritize prep (price|trend|levels|news)|fetch next prep batch)[.!?]*$/.exec(String(text||'').trim().toLowerCase());
    if(packing)return nested?[{do:'prepIssue'}]:[{do:'prepDraft',action:packing[1].startsWith('fetch')?'fetch':'packing',mode:packing[1],priority:packing[2]}];
    const selective=/^fetch (next (\d+) prep readings?|one prep reading per market|prep for started markets|prep for markets without results)[.!?]*$/.exec(String(text||'').trim().toLowerCase());
    if(selective)return nested?[{do:'prepIssue'}]:[{do:'prepDraft',action:'fetch',selection:selective[1],limit:Number(selective[2]||0)}];
    const pickReads=/^(fetch prep readings? (\d+(?:(?:, *(?:and )?| and )\d+)*)|fetch prep (price|trend|news|levels) only|show prep progress)[.!?]*$/i.exec(String(text||'').trim());
    if(pickReads)return nested?[{do:'prepIssue'}]:[{do:'prepDraft',action:pickReads[2]||pickReads[3]?'fetch':'progress',
      numbers:pickReads[2]?.match(/\d+/g).map(Number),intent:pickReads[3]?.toLowerCase()}];
    const splitPrep=/^(apply prep charts first|fetch prep readings(?: for (.+?))?)[.!?]*$/i.exec(String(text||'').trim());
    if(splitPrep){
      const markets=splitPrep[2]?.toLowerCase().split(/, *(?:and )?| and /).map(symbol)||[];
      if(nested||markets.length>4||markets.some(k=>!k)||new Set(markets).size!==markets.length)return [{do:'prepIssue'}];
      return [{do:'prepDraft',action:/^apply/i.test(splitPrep[1])?'stage':'fetch',markets}];
    }
    const auditPrep=/^(compare prep edits|reset prep|check prep|match prep readings)[.!?]*$/i.exec(String(text||'').trim());
    if(auditPrep)return nested?[{do:'prepIssue'}]:[{do:'prepDraft',action:auditPrep[1].toLowerCase().split(' ')[0]}];
    const bounded=/^(rank prep intervals by drift|retime prep to (\S+) (?:rounding (up|down) )?within (\d{1,5})(%| minutes?))$/.exec(String(text||'').trim().toLowerCase().replace(/[.!?]+$/,''));
    if(bounded)return nested?[{do:'prepIssue'}]:[{do:'prepDraft',action:'windows',command:bounded[1],target:bounded[2]?frame(bounded[2]):null,round:bounded[3],percent:bounded[5]==='%',tolerance:Number(bounded[4]||0)}];
    const estimate=/^(inspect retiming to|retime prep to) (.+?)(?: within (\d{1,5}) minutes?)?$/.exec(String(text||'').trim().toLowerCase().replace(/[.!?]+$/,''));
    if(estimate)return nested?[{do:'prepIssue'}]:[{do:'prepDraft',action:'windows',command:estimate[1],target:frame(estimate[2]),tolerance:Number(estimate[3]||0)}];
    const windows=/^(show prep study windows|find compatible prep intervals|add prep (ema|sma|wma|hma|rsi|atr) over (\d{1,6}) (minutes?|hours?))$/.exec(String(text||'').trim().toLowerCase().replace(/[.!?]+$/,''));
    if(windows)return nested?[{do:'prepIssue'}]:[{do:'prepDraft',action:'windows',command:windows[1],family:windows[2],duration:Number(windows[3])*(windows[4]?.startsWith('hour')?60:1)}];
    const overlays=/^(set prep studies to (.+)|edit prep studies: (.+)|clear prep studies|set prep marks to (daily|weekly|both|none)|clear prep overlays)$/i.exec(String(text||'').trim().toLowerCase().replace(/[.!?]+$/,''));
    if(overlays){
      if(nested)return [{do:'prepIssue'}];
      return [{do:'prepDraft',action:'overlays',command:overlays[1],studies:overlays[2],revision:overlays[3],marks:overlays[4]}];
    }
    const layoutPrep=/^(add prep panel (.+)|drop prep panel (\d+)|order prep panels (.+)|align prep readings to panels)$/.exec(String(text||'').trim().toLowerCase().replace(/[.!?]+$/,''));
    if(layoutPrep){
      if(nested)return [{do:'prepIssue'}];
      return [{do:'prepDraft',action:layoutPrep[2]?'expand':layoutPrep[3]?'drop':layoutPrep[4]?'order':'align',target:layoutPrep[2],index:Number(layoutPrep[3])-1,sequence:layoutPrep[4]}];
    }
    const changePrep=/^(undo prep edit|redo prep edit|replace prep market (.+?) with (.+)|set prep panel (\d+) to (.+)|add prep reading (price|trend|levels|news) for (.+))$/i.exec(String(text||'').trim().toLowerCase().replace(/[.!?]+$/,''));
    if(changePrep){
      if(nested)return [{do:'prepIssue'}];
      return [{do:'prepDraft',action:changePrep[4]?'panel':changePrep[1].split(' ')[0],market:symbol(changePrep[2]||changePrep[7]||''),replacement:symbol(changePrep[3]||''),index:Number(changePrep[4])-1,frame:frame(changePrep[5]||''),intent:changePrep[6],all:changePrep[7]==='all'}];
    }
    const draft=/^(preview prep(?: (.*))?|review prep|cancel prep|apply prep|edit prep charts|remove prep reading (\d+)|set prep news to (today|tomorrow|this week))[.!?]*$/i.exec(String(text||'').trim().replace(/[’]/g,"'").replace(/[.!?]+$/,''));
    if(draft){
      if(nested)return [{do:'prepIssue'}];
      return [{do:'prepDraft',action:draft[1].split(' ')[0].toLowerCase(),body:draft[2]?.toLowerCase(),index:Number(draft[3])-1,period:draft[4]?.toLowerCase().replace('this week','week')}];
    }
    const revision=/^(undo|redo) briefing edit[.!?]*$/i.exec(String(text||'').trim());
    if(revision)return nested?[{do:'briefingIssue'}]:[{do:'briefingRead',action:revision[1].toLowerCase()}];
    const scope=/^(add (.+?) to chart briefing|refresh chart briefing readings (.+?)|match briefing readings|switch briefing news to (today|tomorrow|this week))(?: for (.+?))?[.!?]*$/i.exec(String(text||'').trim());
    if(scope){
      const markets=scope[5]?scope[5].toLowerCase().split(/,\s*(?:and )?| and /).map(symbol):[];
      const intents=(scope[2]||scope[3])?.toLowerCase().split(/, (?:and )?| and /)||[];
      if(nested||markets.length>4||markets.some(k=>!k)||new Set(markets).size!==markets.length||
        intents.some(t=>!/^(news|price|trend|levels)$/.test(t))||new Set(intents).size!==intents.length)return [{do:'briefingIssue'}];
      return [{do:'briefingRead',action:scope[2]?'add':scope[3]?'subset':scope[4]?'switch':'match',markets,intents,period:scope[4]?.toLowerCase().replace('this week','week')}];
    }
    const control=/^(show briefing progress|cancel briefing refresh)[.!?]*$/i.exec(String(text||'').trim());
    if(control)return nested?[{do:'briefingIssue'}]:[{do:'briefingRead',action:/^show/i.test(control[1])?'progress':'cancel'}];
    const pauseRefresh=/^apply refresh plan until (a reading recovers|a reading becomes unavailable|a whole batch fails|(\d+) readings? fail|a batch takes over (\d+) seconds?)[.!?]*$/.exec(String(text||'').trim().toLowerCase());
    if(pauseRefresh){
      const [,stop,failures,seconds]=pauseRefresh;
      if(nested||failures&&!(Number(failures)>=1&&Number(failures)<=16)||seconds&&!(Number(seconds)>=1&&Number(seconds)<=120))return [{do:'briefingIssue'}];
      return [{do:'briefingRead',action:'plan',mode:'apply refresh plan until '+stop,stop,failures:Number(failures||0),slow:Number(seconds||0)}];
    }
    const refreshPlan=/^(show refresh market coverage|keep refresh markets with gaps|keep refresh peers of missing readings|restore refresh market coverage|restore refresh reading coverage|apply refresh plan if markets match|preview briefing refresh|apply refresh plan until failure|apply next refresh batch|order refresh oldest first|group refresh by reading|review refresh plan|cancel refresh plan|apply refresh plan|prioritize missing refreshes|keep refresh items? (\d+(?:(?:, *(?:and )?| and )\d+)*)|undo refresh plan edit|redo refresh plan edit|reset refresh plan|show omitted refresh items|restore omitted missing readings|interleave refresh markets|show refresh batches|apply next (\d+) refresh items?|prioritize oldest successful readings|skip successful refreshes under (\d+) seconds?|keep comparable refreshes|apply refresh plan one at a time until failure|apply refresh plan until availability changes|apply refresh plan for (\d+) seconds?|requeue failed refresh items|skip repeated failures under (\d+) seconds?)[.!?]*$/.exec(String(text||'').trim().toLowerCase());
    if(refreshPlan)return nested?[{do:'briefingIssue'}]:[{do:'briefingRead',action:'plan',mode:refreshPlan[1],budget:refreshPlan[5]&&Number(refreshPlan[5]),cooldown:refreshPlan[6]&&Number(refreshPlan[6]),limit:refreshPlan[3]&&Number(refreshPlan[3]),age:refreshPlan[4]&&Number(refreshPlan[4]),numbers:refreshPlan[2]?.match(/\d+/g).map(Number)}];
    const spacing=/^(show briefing time gaps|refresh briefing gaps over (\d+) seconds?|retry never successful readings|retry first failures)(?: for (.+?))?[.!?]*$/.exec(String(text||'').trim().toLowerCase());
    if(spacing){
      const markets=spacing[3]?spacing[3].split(/,\s*(?:and )?| and /).map(symbol):[];
      if(nested||markets.length>4||markets.some(k=>!k)||new Set(markets).size!==markets.length)return [{do:'briefingIssue'}];
      const action=spacing[2]?'skew':spacing[1].startsWith('show')?'spread':spacing[1].startsWith('retry first')?'firstFailure':'never';
      return [{do:'briefingRead',action,markets,seconds:Number(spacing[2]||0)}];
    }
    const timing=/^(check briefing alignment|refresh shared readings|show briefing age|show briefing coverage|show briefing changes|show last briefing success|show repeated briefing failures|refresh incomplete markets|refresh briefing older than (\d+) seconds?)(?: for (.+?))?[.!?]*$/i.exec(String(text||'').trim());
    if(timing){
      const markets=timing[3]?timing[3].toLowerCase().split(/,\s*(?:and )?| and /).map(symbol):[];
      if(nested||markets.length>4||markets.some(k=>!k)||new Set(markets).size!==markets.length)return [{do:'briefingIssue'}];
      const action=/^refresh shared/i.test(timing[1])?'shared':timing[2]?'older':/^refresh/i.test(timing[1])?'incomplete':/failures$/i.test(timing[1])?'repeated':timing[1].toLowerCase().split(' ').at(-1);
      return [{do:'briefingRead',action,markets,seconds:Number(timing[2]||0)}];
    }
    const briefing=/^(retry missing briefing|show briefing gaps|forget chart briefing|refresh chart briefing|inspect chart briefing)(?: (news|trend|price|levels))?(?: for (.+?))?[.!?]*$/i.exec(String(text||'').trim());
    if(briefing){
      const markets=briefing[3]?briefing[3].toLowerCase().split(/,\s*(?:and )?| and /).map(symbol):[];
      if(nested||markets.length>4||markets.some(k=>!k)||new Set(markets).size!==markets.length)return [{do:'briefingIssue'}];
      return [{do:'briefingRead',action:briefing[1].toLowerCase().split(' ')[0],intent:briefing[2]?.toLowerCase(),markets}];
    }
    const levelReview=/^(show alert pair spans|order alert pairs by balance|keep alert pairs within width [\d.]+|apply next alert pair if (?:symmetric|width at most [\d.]+|prices are [\d.]+ and [\d.]+)|show alert drawing coverage|restore omitted alert levels|order pending alerts by distance from [\d.]+|exclude pending alerts between [\d.]+ and [\d.]+|audit pending alert pairs|regroup pending alert pairs|compare pending alert levels|refresh pending alert levels|show pending alert directions|show pending alert gaps|show pending alert distances from [\d.]+|balance pending alerts around [\d.]+|space pending alert levels by [\d.]+|skip alert pair \d+|prioritize alert pair \d+|apply next alert pair)[.!?]*$/.exec(String(text||'').trim().toLowerCase());
    if(levelReview)return nested?[{do:'previewIssue'}]:[{do:'setupPreview',action:'alertReview',mode:levelReview[1]}];
    const alertPattern=/^preview (?:my )?(?:(upper|lower) )?alert levels on (.+?) (tightest group of|aligned to tick|gaps of at least|runs spaced by|inside edges of|ladder from) ([\d.]+)(?: (and|every) ([\d.]+))?$/.exec(String(text||'').trim().toLowerCase());
    if(alertPattern){
      const [,side,target,kind,x,join,y]=alertPattern,dest=chartTarget(target),args=y?[x,y]:[x];
      const method=({'tightest group of':'tightest','aligned to tick':'tick','gaps of at least':'gapEdges','runs spaced by':'runs','inside edges of':'inner','ladder from':'ladder'})[kind];
      if(nested||!dest?.market||args.some(n=>n.length>18||!priceUnits(n)||priceUnits(n)>BigInt(Number.MAX_SAFE_INTEGER))||
        join!==(method==='inner'?'and':method==='ladder'?'every':undefined)||
        method==='tightest'&&(!/^\d+$/.test(x)||Number(x)<2||Number(x)>16)||method==='inner'&&priceUnits(x)>=priceUnits(y))
        return [{do:'alertIssue',preview:true}];
      return [{do:'setupPreview',action:'alertLevels',selection:{method,args},market:dest.market,frame:dest.frame,dir:side?(side==='upper'?'a':'b'):null}];
    }
    const focusLevels=/^preview (?:my )?alert levels on (.+?) (median prices|densest band of ([\d.]+)|symmetric about ([\d.]+)|directional bracket around ([\d.]+))$/i.exec(String(text||'').trim());
    if(focusLevels){
      const dest=chartTarget(focusLevels[1].toLowerCase()),args=focusLevels.slice(3).filter(Boolean);
      if(nested||!dest?.market||args.some(x=>x.length>18||!priceUnits(x)||priceUnits(x)>BigInt(Number.MAX_SAFE_INTEGER)))
        return [{do:'alertIssue',preview:true}];
      const method=focusLevels[3]?'dense':focusLevels[4]?'symmetric':focusLevels[5]?'directional':'median';
      return [{do:'setupPreview',action:'alertLevels',selection:{method,args},market:dest.market,frame:dest.frame,dir:null}];
    }
    const groupedLevels=/^preview (?:my )?(?:(upper|lower) )?alert levels on (.+?) (both directions|cluster edges within ([\d.]+)|isolated by ([\d.]+))$/i.exec(String(text||'').trim());
    if(groupedLevels){
      const dest=chartTarget(groupedLevels[2].toLowerCase()),gap=groupedLevels[4]||groupedLevels[5];
      if(nested||!dest?.market||!gap&&groupedLevels[1]||gap&&(gap.length>18||!priceUnits(gap)||priceUnits(gap)>BigInt(Number.MAX_SAFE_INTEGER)))
        return [{do:'alertIssue',preview:true}];
      const selection={method:!gap?'overlap':groupedLevels[4]?'edges':'isolated',args:gap?[gap]:[]};
      return [{do:'setupPreview',action:'alertLevels',selection,market:dest.market,frame:dest.frame,dir:groupedLevels[1]?(groupedLevels[1].toLowerCase()==='upper'?'a':'b'):null}];
    }
    const spreadLevels=/^preview (?:my )?(?:(upper|lower) )?alert levels on (.+?) (widest gap|within ([\d.]+)% of ([\d.]+)|(\d+) on each side of ([\d.]+)|just outside ([\d.]+) and ([\d.]+))$/i.exec(String(text||'').trim());
    if(spreadLevels){
      const dest=chartTarget(spreadLevels[2].toLowerCase());
      const args=spreadLevels.slice(4).filter(Boolean);
      const invalid=args.some(x=>x.length>18||!priceUnits(x)||priceUnits(x)>BigInt(Number.MAX_SAFE_INTEGER));
      if(nested||!dest?.market||invalid||spreadLevels[6]&&Number(args[0])>8||spreadLevels[8]&&Number(args[0])>=Number(args[1]))
        return [{do:'alertIssue',preview:true}];
      const selection={method:spreadLevels[4]?'percent':spreadLevels[6]?'sides':spreadLevels[8]?'outside':'widest',args};
      return [{do:'setupPreview',action:'alertLevels',selection,market:dest.market,frame:dest.frame,dir:spreadLevels[1]?(spreadLevels[1].toLowerCase()==='upper'?'a':'b'):null}];
    }
    const levels=/^preview (?:my )?(?:(upper|lower) )?alert levels on (.+?)(?: (between ([\d.]+) and ([\d.]+)|nearest (\d+) to ([\d.]+)|bracketing ([\d.]+)|descending))?$/i.exec(String(text||'').trim());
    if(levels){
      const dest=chartTarget(levels[2].toLowerCase());
      const [low,high,count,ref,pivot]=levels.slice(4).map(Number);
      const valid=x=>Number.isFinite(x)&&x>0;
      if(nested||!dest?.market||levels[4]&&(!valid(low)||!valid(high)||low>high)||levels[6]&&(!valid(ref)||count<1||count>16)||levels[8]&&!valid(pivot))return [{do:'alertIssue',preview:true}];
      const selection=levels[4]?{low,high}:levels[6]?{count,ref}:levels[8]?{pivot}:levels[3]?{descending:true}:null;
      return [{do:'setupPreview',action:'alertLevels',selection,market:dest.market,frame:dest.frame,dir:levels[1]?(levels[1].toLowerCase()==='upper'?'a':'b'):null}];
    }
    const pointText=String(text||'').trim().replace(/[.!?]+$/,'').replace(/\s+/g,' ');
    const guardedPoint=/^(?:please )?(?:save distinct chart checkpoint (.+)|restore chart checkpoint (.+?) if (no drafts are pending|current is saved|redo is protected|current matches (.+)|under (\d+) minutes? old))$/i.exec(pointText);
    if(guardedPoint){
      const [,unique,target,condition,other,minutes]=guardedPoint,label=unique||target;
      if(nested||[label,other].filter(Boolean).some(v=>!/^[\p{L}\p{N}][\p{L}\p{N} _-]{0,29}$/u.test(v)||SPLIT.test(v)||/\bif\b/i.test(v))||
        minutes&&!(Number(minutes)>=1&&Number(minutes)<=30))return [{do:'checkpointIssue'}];
      return [{do:'chartCheckpoint',action:unique?'save':'restore',distinct:!!unique,label,condition:condition?.toLowerCase(),other,minutes:Number(minutes||0)}];
    }
    const manage=/^(preview checkpoint cleanup|consolidate duplicate chart checkpoints|check checkpoint coverage in (\d+) minutes?|swap chart checkpoint names (.+) with (.+))$/i.exec(pointText);
    if(manage){
      const [,mode,span,label='',other='']=manage;
      if(nested||span&&!(Number(span)>=1&&Number(span)<=30)||label&&[label,other].some(v=>!/^[\p{L}\p{N}][\p{L}\p{N} _-]{0,29}$/u.test(v)||SPLIT.test(v)||/\bwith\b/i.test(v)))return [{do:'checkpointIssue'}];
      return [{do:'chartCheckpoint',action:span?'forecast':label?'swapNames':mode.toLowerCase().startsWith('preview')?'cleanupPreview':'consolidate',label,other,minutes:Number(span||0)}];
    }
    const pointRoute=/^(?:(trace route to|return via history to) chart checkpoint (.+)|trace changes between chart checkpoints (.+?) and (.+))$/i.exec(pointText);
    if(pointRoute){
      const [,op,target,a,b]=pointRoute;
      if(nested||[target||a,b].filter(Boolean).some(v=>!/^[\p{L}\p{N}][\p{L}\p{N} _-]{0,29}$/u.test(v)||SPLIT.test(v)))return [{do:'checkpointIssue'}];
      return [{do:'chartCheckpoint',action:b?'between':op.toLowerCase().startsWith('trace')?'trace':'returnHistory',label:target||a,other:b}];
    }
    const priorBranch=/^(audit chart undo protection|protect chart undo as (.+))$/i.exec(pointText);
    if(priorBranch){
      const label=priorBranch[2]||'';
      if(nested||label&&(!/^[\p{L}\p{N}][\p{L}\p{N} _-]{0,27}$/u.test(label)||SPLIT.test(label)))return [{do:'checkpointIssue'}];
      return [{do:'chartCheckpoint',action:label?'protect':'auditRedo',prior:true,label}];
    }
    const branch=/^(audit chart redo protection|protect chart redo as (.+))$/i.exec(pointText);
    if(branch){
      const label=branch[2]||'';
      if(nested||label&&(!/^[\p{L}\p{N}][\p{L}\p{N} _-]{0,27}$/u.test(label)||SPLIT.test(label)))return [{do:'checkpointIssue'}];
      return [{do:'chartCheckpoint',action:label?'protect':'auditRedo',label}];
    }
    const travel=/^(undo to|redo to|preview restoring) chart checkpoint (.+)$/i.exec(pointText);
    if(travel){
      const label=travel[2];
      if(nested||!/^[\p{L}\p{N}][\p{L}\p{N} _-]{0,29}$/u.test(label)||SPLIT.test(label))return [{do:'checkpointIssue'}];
      return [{do:'chartCheckpoint',action:travel[1].toLowerCase().split(' ')[0],label}];
    }
    const backup=/^restore chart checkpoint (.+?) saving (current|redo endpoint) as (.+)$/i.exec(pointText);
    if(backup){
      const [,label,which,other]=backup;
      if(nested||[label,other].some(x=>!/^[\p{L}\p{N}][\p{L}\p{N} _-]{0,29}$/u.test(x)||SPLIT.test(x)||/ saving (?:current|redo endpoint) as /i.test(x)))return [{do:'checkpointIssue'}];
      return [{do:'chartCheckpoint',action:'backupRestore',label,other,endpoint:which.toLowerCase()==='redo endpoint'}];
    }
    if(/^(find duplicate chart checkpoints|map chart checkpoints to history)$/i.test(pointText))
      return nested?[{do:'checkpointIssue'}]:[{do:'chartCheckpoint',action:/^find/i.test(pointText)?'duplicates':'map',label:''}];
    const rename=/^rename chart checkpoint (.+?) to (.+)$/i.exec(pointText);
    const compare=/^compare chart checkpoints (.+?) with (.+)$/i.exec(pointText);
    const bookmark=/^bookmark chart state (\d+) changes? (ago|ahead) as (.+)$/i.exec(pointText);
    const matching=/^find matching chart checkpoints$/i.test(pointText);
    if(rename||compare||bookmark||matching){
      const pair=rename||compare,label=pair?.[1]||bookmark?.[3]||'',other=pair?.[2];
      if(nested||(!matching&&[label,other].filter(x=>x!==undefined).some(x=>!/^[\p{L}\p{N}][\p{L}\p{N} _-]{0,29}$/u.test(x)||SPLIT.test(x)))||
         (pair&&other.toLowerCase().includes(rename?' to ':' with ')))return [{do:'checkpointIssue'}];
      return [{do:'chartCheckpoint',action:rename?'rename':compare?'compare':bookmark?'bookmark':'matching',label,other,
        offset:bookmark?Number(bookmark[1])*(bookmark[2].toLowerCase()==='ago'?-1:1):0}];
    }
    const checkpoint=/^(?:please )?(?:(save|replace|restore|check|forget) chart checkpoint(?: (.+))?|(show|clear) chart checkpoints)[.!?]*$/i.exec(String(text||'').trim());
    if(checkpoint){
      const label=(checkpoint[2]||'').replace(/[.!?]+$/,'').trim().replace(/\s+/g,' ');
      if(nested||checkpoint[1]&&(!/^[\p{L}\p{N}][\p{L}\p{N} _-]{0,29}$/u.test(label)||SPLIT.test(label)))
        return [{do:'checkpointIssue'}];
      return [{do:'chartCheckpoint',action:(checkpoint[1]||checkpoint[3]).toLowerCase(),label}];
    }
    const retention=/^(preview clearing chart history|clear chart history if protected|clear chart undo only|archive chart history as (.+))$/i.exec(pointText);
    if(retention){
      const label=retention[2]||'',mode=retention[1].toLowerCase();
      if(nested||label&&(!/^[\p{L}\p{N}][\p{L}\p{N} _-]{0,27}$/u.test(label)||SPLIT.test(label)))return [{do:'historyIssue'}];
      const action=label?'archive':mode.startsWith('preview')?'clearPreview':mode.endsWith('only')?'clearUndo':'clearProtected';
      return [{do:'chartHistory',action,label}];
    }
    const risk=/^(forecast chart history after ([1-5]) changes?|protect chart history for ([1-5]) changes? as (.+)|clear chart redo only|(enable|disable) chart history warnings)$/i.exec(pointText);
    if(risk){
      const label=risk[4]||'';
      if(nested||label&&(!/^[\p{L}\p{N}][\p{L}\p{N} _-]{0,27}$/u.test(label)||SPLIT.test(label)))return [{do:'historyIssue'}];
      return [{do:'chartHistory',action:risk[5]?'warnings':risk[2]?'forecast':risk[3]?'cover':'clearRedo',count:Number(risk[2]||risk[3]),label,enabled:risk[5]?.toLowerCase()==='enable'}];
    }
    if(/^show chart history breakdown$/i.test(pointText))return nested?[{do:'historyIssue'}]:[{do:'chartHistory',action:'breakdown'}];
    const targetedTravel=/^(preview )?(undo|redo) through (indicators|drawings|views|charts|tools|replays|layouts|restores) (?:occurrence ([1-5])|without crossing (indicators|drawings|views|charts|tools|replays|layouts|restores))$/.exec(pointText.toLowerCase());
    if(targetedTravel){
      const [,preview,action,category,n,barrier]=targetedTravel;
      return nested||category===barrier?[{do:'historyIssue'}]:[{do:'chartHistory',action,category,occurrence:Number(n||1),barrier,preview:!!preview,guard:true}];
    }
    const limitedTravel=/^(undo|redo) ([1-5]) chart changes? (if target is saved|without crossing checkpoints|if only (indicators|drawings|views|charts|tools|replays|layouts|restores))$/.exec(pointText.toLowerCase());
    if(limitedTravel){
      const [,action,count,limit,only]=limitedTravel;
      return nested?[{do:'historyIssue'}]:[{do:'chartHistory',action,count:Number(count),limit,only,guard:true}];
    }
    const categoryTravel=/^(?:find (indicators|drawings|views|charts|tools|replays|layouts|restores) in chart changes|(preview )?(undo|redo) (through|until) (indicators|drawings|views|charts|tools|replays|layouts|restores))$/.exec(pointText.toLowerCase());
    if(categoryTravel){
      const [,search,preview,direction,mode,category]=categoryTravel;
      return nested?[{do:'historyIssue'}]:[{do:'chartHistory',action:direction||'locate',category:search||category,preview:!!preview,guard:!preview,exclusive:mode==='until'}];
    }
    const byKind=/^(show chart change timeline|undo last incomplete chart change|(preview )?(undo|redo) consecutive (indicators|drawings|views|charts|tools|replays|layouts|restores))$/i.exec(pointText.toLowerCase());
    if(byKind)return nested?[{do:'historyIssue'}]:[{do:'chartHistory',action:byKind[3]||(byKind[1].startsWith('show')?'timeline':'undo'),preview:!!byKind[2],family:byKind[4],incomplete:byKind[1]==='undo last incomplete chart change'}];
    const travelOptions=/^(preview )?(undo|redo) (?:(?:(\d+|all) )?chart changes?(?: (if no drafts are pending|saving current as (.+)))?|to nearest chart checkpoint)$/i.exec(pointText);
    if(travelOptions&&(travelOptions[1]||travelOptions[4]||/nearest chart checkpoint$/i.test(pointText))){
      const [,preview,direction,amount,option,label]=travelOptions;
      if(nested||preview&&option||label&&(!/^[\p{L}\p{N}][\p{L}\p{N} _-]{0,29}$/u.test(label)||SPLIT.test(label)))return [{do:'historyIssue'}];
      return [{do:'chartHistory',action:direction.toLowerCase(),count:/^all$/i.test(amount)?null:Number(amount||1),preview:!!preview,guard:!!option&&!label,backup:label,nearest:/^(?:preview )?(?:undo|redo) to nearest chart checkpoint$/i.test(pointText)}];
    }
    const history=/^(?:(undo|redo) (?:(\d+|all) )?chart changes?|(show|clear) chart undo history)[.!]?$/i.exec(String(text||'').trim());
    if(history)return [{do:nested?'historyIssue':'chartHistory',action:(history[1]||history[3]).toLowerCase(),count:/^all$/i.test(history[2])?null:Number(history[2]||1)}];
    const levelCheck=String(text||'').trim().toLowerCase().replace(/[!?]$/,'');
    if(panelReview.test(levelCheck)||studyGridGate.test(levelCheck)||studyGridRead.test(levelCheck)||studyComparisonRead.test(levelCheck)||studyRead.test(levelCheck)||levelInspection.test(levelCheck)||levelGate.test(levelCheck))return nested?[{do:'previewIssue'}]:[{do:'setupPreview',action:'boundary',mode:levelCheck}];
    const gatedReplay=/^apply next replay if (date covers every chart|same studies across this date|market untouched on this date|at least \d+ days? after last on this chart|between \d{4}-\d\d-\d\d and \d{4}-\d\d-\d\d|weekday|later date|same date different market|studies match last on this chart|chart is (.+?)|studies are (.+?))[.!?]?$/i.exec(String(text||'').trim());
    if(gatedReplay){
      const mode=gatedReplay[1].toLowerCase();
      if(nested||mode.length>160)return [{do:'previewIssue'}];
      return [{do:'setupPreview',action:'boundary',mode:'apply next replay if '+mode}];
    }
    const boundary=/^(preview guarded chart setup|apply chart setup if no warnings|apply chart setup before first warning|preview next chart group|show completed chart steps|trace chart targets|audit layout sequence|check chart setup|show comparison progress|apply next comparison|skip comparison view \d+|order comparison views \d+(?:(?:, *(?:and )?| and )\d+)+|undo comparison edit|preview return to original comparison|audit replay hindsight|audit replay market overlap|find matched replay dates|audit replay study workload|audit replay study confounds|audit replay chronology|audit replay study spans|audit replay chart switches|audit replay study coverage|compare replay studies by date|audit replay coverage|audit replay weekends|compare next replay|audit replay consistency|show replay progress|check replay grid|show replay date gaps|compare replay studies|preview next replay|apply next replay if studies match|apply next replay if dated \d{4}-\d\d-\d\d|apply next replay|apply next chart group|apply chart setup before loading a layout|apply chart setup before removals|apply chart setup before leaving|apply chart setup before switching charts)[.!?]?$/i.exec(String(text||'').trim());
    if(boundary)return nested?[{do:'previewIssue'}]:[{do:'setupPreview',action:'boundary',mode:boundary[1].toLowerCase()}];
    const stage=/^apply (next chart step|chart setup through step (\d+)|chart setup before saving)[.!]?$/i.exec(String(text||'').trim());
    if(stage)return nested?[{do:'previewIssue'}]:[{do:'setupPreview',action:'stage',count:stage[2]?Number(stage[2]):/saving$/i.test(stage[1])?null:1}];
    const reuse=/^(?:preview )?(?:the )?same (?:chart )?(setup|studies) (?:on|for) (.+?)[.!?]*$/i.exec(String(text||'').trim());
    if(reuse)return nested?[{do:'previewIssue'}]:[{do:'setupPreview',action:'reuse',studies:reuse[1].toLowerCase()==='studies',target:reuse[2].toLowerCase()}];
    const revisitRecovery=/^(show recovery exclusions|return to unfinished chart steps|restore full recovery preview|apply recovery if nothing excluded)[.!?]?$/i.exec(pointText);
    if(revisitRecovery)return nested?[{do:'previewIssue'}]:[{do:'setupPreview',action:'revisitRecovery',mode:revisitRecovery[1].toLowerCase()}];
    const retryPick=/^preview unfinished chart steps numbered (\d+(?: and \d+)*)$/i.exec(pointText);
    if(retryPick)return nested?[{do:'previewIssue'}]:[{do:'setupPreview',action:'retryOptions',mode:'numbered',count:null,ids:retryPick[1].split(' and ').map(Number)}];
    const retryOptions=/^(explain unfinished chart steps|audit chart recovery warnings|preview failed chart actions only|preview unfinished (?:indicators|drawings|tools|views) only|discard unfinished chart steps|check chart recovery|summarize unfinished chart steps|preview unfinished chart steps (without saves|without view changes|before saving|before adding indicators|through step (\d+)))[.!?]?$/i.exec(String(text||'').trim());
    if(retryOptions)return nested?[{do:'previewIssue'}]:[{do:'setupPreview',action:'retryOptions',mode:retryOptions[1].toLowerCase(),count:retryOptions[3]?Number(retryOptions[3]):null}];
    if(!nested&&/^inspect unfinished chart steps[.!]?$/i.test(String(text||'').trim()))return [{do:'setupPreview',action:'inspectRetry'}];
    if(!nested&&/^preview unfinished chart steps[.!]?$/i.test(String(text||'').trim()))return [{do:'setupPreview',action:'recover'}];
    const edit=/^edit (?:the )?chart setup\b[: ]*(.*)$/i.exec(String(text||'').trim());
    if(edit){
      if(nested||edit[1].length>300)return [{do:'previewIssue'}];
      if(/^(?:complete level symmetry|keep level pairs|bisect largest|merge levels|space levels|round levels|scale levels|fit levels|fill level gaps|bracket levels|shift levels|change level|keep levels|sort levels|subdivide levels|extend levels|mirror levels|snap levels|keep nearest(?! replay| period per family| panel per market)) /i.test(edit[1]))
        return [{do:'setupPreview',action:'prices',command:edit[1].toLowerCase()}];
      if(studyGridEdit.test(edit[1])||studyTransfer.test(edit[1])||replayExitEdit.test(edit[1])||replayHistoryEdit.test(edit[1])||replayStudyEdit.test(edit[1])||replayCalendarEdit.test(edit[1])||/^(?:move step \d+ (?:before|after) step \d+|remove steps \d+ through \d+|merge studies|keep first layout saves|preserve new chart marks|remove layout saves|simplify switches|deduplicate marks|remove repeated switch settings|limit zoom runs to \d+|deduplicate levels|deduplicate studies|drop superseded zooms|skip removals|keep final layout saves|sort replays (?:oldest|newest) first|skip next replay|keep replays for .+|give replays \d+ days? lead time|set replay intervals to .+|expand replay across (?:markets|intervals) .+|add to replay \d+ .+|order replays .+|match studies to replay \d+|unify replay studies|complete replay grid|keep shared replay dates|group replays by chart|keep latest replay per chart|keep replays between \d{4}-\d{2}-\d{2} and \d{4}-\d{2}-\d{2}|keep shared replay studies|keep unique replay studies|use majority replay studies|match (?:ema|sma|wma|hma|rsi|atr) periods to replay \d+|swap studies between replays \d+ and \d+|move studies from replay \d+ to replay \d+|drop (?:ema|sma|wma|hma|rsi|atr) from all replays|clear studies from replay \d+|add to each replay .+)$/i.test(edit[1]))
        return [{do:'setupPreview',action:'sequence',command:edit[1].toLowerCase()}];
      const replayEdit=/^(?:step (\d+): )?((?:shift replay|retarget replay|start replay from|align replay to) .+)$/i.exec(edit[1]);
      if(replayEdit)return [{do:'setupPreview',action:'replayEdit',index:replayEdit[1]?Number(replayEdit[1])-1:null,command:replayEdit[2].toLowerCase()}];
      const study=/^(?:step (\d+): )?((?:add study|drop study|change study|convert all|pair periods for|keep shared periods for|sort studies by period|subdivide periods for|swap periods for|extend periods for|space periods for|multiply periods for|scale periods for|trim periods for|fill periods for|match periods for|set periods for|shift periods for|copy periods from|keep studies|drop all studies|keep study periods between|keep nearest period per family to|keep periods in at least|keep families containing period|retime studies to) .+|complete study period grid|keep exclusive study periods|split studies|keep study endpoints per family|keep periods shared by all families|interleave study families|group studies by period)$/i.exec(edit[1]);
      if(study)return [{do:'setupPreview',action:'studies',index:study[1]?Number(study[1])-1:null,command:study[2].toLowerCase()}];
      const grid=/^(?:step (\d+): )?((?:add panel|remove panel|swap panels|change panel|set all panels to|replace market|replace interval|keep only|copy panel|group panels by|move panel|bracket panel|shift all intervals|assign panel intervals|insert panel|keep panels in order|assign panel markets|anchor intervals at panel|bound panel intervals between|fill panel gaps for|keep nearest panel per market to|spread panel intervals from) .+)$/i.exec(edit[1]);
      if(grid)return [{do:'setupPreview',action:'panels',index:grid[1]?Number(grid[1])-1:null,command:grid[2].toLowerCase()}];
      const m=/^(replace step (\d+) with|insert before step (\d+):?|append:?) (.+)$/i.exec(edit[1]);
      const remove=/^remove step (\d+)$/i.exec(edit[1]);
      if(m&&m[4].split(SPLIT).length<=10)return [{do:'setupPreview',action:m[2]?'replace':m[3]?'insert':'append',index:Number(m[2]||m[3])-1,steps:plan(m[4],last,true)}];
      if(remove)return [{do:'setupPreview',action:'remove',index:Number(remove[1])-1}];
      const revision=/^(undo|redo)(?: (\d+) edits?)?$/i.exec(edit[1]);
      if(revision)return [{do:'setupPreview',action:revision[1].toLowerCase()==='undo'?'revert':'redo',count:Number(revision[2]||1)}];
      if(/^(reset|compare)$/i.test(edit[1]))return [{do:'setupPreview',action:edit[1].toLowerCase()}];
      return [{do:'previewIssue'}];
    }
    const preview=/^(preview|apply|cancel|review) (?:the )?chart setup\b[: ]*(.*)$/i.exec(String(text||'').trim());
    if(preview){
      const action=preview[1].toLowerCase(),body=preview[2].trim();
      if(nested||body.length>300||body.split(SPLIT).length>10||(action!=='preview'&&body))return [{do:'previewIssue'}];
      return [{do:'setupPreview',action,steps:action==='preview'&&body?plan(body,last,true):null}];
    }
    var whole = String(text || '').trim();
    if(/^(?:please )?(?:compare|open|show) /i.test(whole))whole=whole.replace(/ and (?=(?:the )?next (?:one|two|three|\d+) (?:higher|lower) intervals?\b)/i,' with ');
    var s = one(whole, last), parts = whole.split(SPLIT).filter(Boolean);
    if (s && s.do === 'routine') return [s];
    if(/^(?:please )?(?:replace|save|create|make|set|new)(?: a| my| the)? routine\b/i.test(whole))return [{do:'routineIssue'}];
    if (parts.length > 1 && parts.length <= 10) {
      var memory = last, steps = [], missed = [], tasks = 0, comparisonPanels=null, sawComparison=false, panelScope={};
      for (var i = 0; i < parts.length; i++) {
        if(sawComparison){
          const follow=comparisonFollowup(parts[i],comparisonPanels,panelScope);
          if(follow){
            if(follow[0].do==='gridIssue'||follow[0].do==='indIssue')return follow;
            if(steps.length+follow.length>16)return [{do:'gridIssue',reason:'readingLimit'}];
            steps.push(...follow);
            if(follow[0].do==='charts'){
              tasks++;
              if(follow.length>1){panelScope.past=[];panelScope.future=[];}
              else if(!panelScope.moving){
                if(panelScope.current)(panelScope.past??=[]).push(panelScope.current);
                panelScope.future=[];
              }
              panelScope.moving=false;panelScope.last=null;panelScope.current=follow[0].list;
              comparisonPanels=follow[0].list.length>1?follow[0].list:null;
              memory={intent:'price',market:follow[0].market};
            }
            else if(follow.length===1)memory={intent:'price',market:follow[0].market};
            continue;
          }
        }
        var got = null, j = i; for (; j < parts.length && !got; j++) {
          if(j>i && /^(?:add|mark|save|open|load|compare|draw|start|remove|replay|switch|show|hide|clear|plot|exit)\b/i.test(parts[j])) break;
          got = piece(parts.slice(i, j + 1).join(j > i ? ', ' : ''), memory);
        }
        if (!got) { missed.push(parts[i]); continue; }
        panelScope.last=null;
        if(got.do==='charts'&&got.list.length>1){comparisonPanels=got.list;sawComparison=true;panelScope={original:got.list,current:got.list};}
        else if(got.do!=='ask'&&!(got.do==='layout'&&got.save)){
          comparisonPanels=null;panelScope.past=[];panelScope.future=[];panelScope.current=null;
          if(got.do==='chart'||got.do==='layout'||got.do==='replay'||got.do==='chartBundle'||got.market||got.frame)panelScope.original=null;
        }
        i = j - 1; steps.push(got); if (got.do !== 'ask') tasks++; if (got.market) memory = { intent: 'price', market: got.market };
      }
      if(sawComparison&&steps.reduce((n,x)=>n+(x.do==='levels'?x.prices.length:x.do==='chartBundle'?x.steps.length:1),0)>16)return [{do:'gridIssue',reason:'readingLimit'}];
      if (steps.length > 1 && !missed.length) return steps;
      if (s && FREE.test(s.do)) return [s];
      if (tasks && steps.length + (s ? 1 : 0) > 1 && missed.length < steps.length + 1) return steps.concat({ do: 'missed', text: missed.join('”, “') });
    }
    var rest = s && (s.do === 'chart' || s.do === 'charts') ? extra(whole) : '';
    return s ? rest ? [s, { do: 'missed', text: rest }] : [s] : null;
  }

  var name = function (k) { return D.markets[k] ? D.markets[k][0] : String(k).toUpperCase(); };
  var px = function (k, v) { var d = D.markets[k] ? D.markets[k][2] : 2; return Number(v).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }); };
  var when = function (ms, now) { var d = new Date(ms); return d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false }) + (d.toDateString() === new Date(now).toDateString() ? '' : ' ' + d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })); };
  var money = function (v) { return '$' + v.toLocaleString('en-US', { maximumFractionDigits: 2 }); };

  /* env: now(), load() / save(memory), alerts() / saveAlerts(list), price(k), events(), canGo(route), theme/look/tint/view(value),
     chart(market, frame) -> a sentence when this page is the chart, else null */
  async function step(s, env) {
    var now = env.now(), mem = env.load(); mem.reminders = mem.reminders || []; mem.notes = mem.notes || [];
    var keep = function () { env.save(mem); };
    switch (s.do) {
      case 'noorder': return { text: 'I never place, change or close orders. I can size the trade, set a price alert or remind you.' };
      case 'remindwhen': return { text: 'When? For example “remind me in 30 minutes to check gold”, “at 14:25” or “10 minutes before CPI”.' };
      case 'leadtime': return { text: 'How early should I remind you? Include the session, for example “remind me 10 minutes before London opens”.' };
      case 'remindonce': return { text: 'I can’t repeat a reminder. I can set one for a day and a time, for example “remind me tomorrow at 8 to journal”.' };
      case 'remind': {
        var at, what = s.text;
        if (s.city) { at = D.opens(s.city, now); if (at && s.before && at - s.before * 6e4 <= now) at = D.opens(s.city, at); if (at) at -= (s.before || 0) * 6e4; if (!at) return { text: 'I could not work out that opening, so no reminder was set.' }; what = what || 'The ' + s.city + ' session opens' + (s.before ? ' in ' + s.before + ' minutes' : ''); }
        else if (s.in) at = now + s.in * 6e4;
        else if (s.at) { var d = new Date(now); d.setHours(s.at[0], s.at[1], 0, 0); if (s.day != null) { d.setDate(d.getDate() + (s.day - d.getDay() + 7) % 7); if (d.getTime() <= now) d.setDate(d.getDate() + 7); } else if (s.tomorrow || d.getTime() <= now) d.setDate(d.getDate() + 1); at = d.getTime(); }
        else {
          var ev = D.withSched((await env.events()) || []).filter(function (e) { return Date.parse(e.at) - s.before * 6e4 > now && D.isRelease(s.key, e.key); })
            .sort(function (a, b) { return Date.parse(a.at) - Date.parse(b.at); })[0];
          if (!ev) return { text: 'I see no upcoming release like that on the desk’s calendar, so no reminder was set.' };
          at = Date.parse(ev.at) - s.before * 6e4; what = what || String(ev.key).split('|').join(' ') + ' in ' + s.before + ' minutes';
        }
        if (mem.reminders.length >= 30) return { text: 'You already have 30 reminders. Cancel one first.' };
        mem.reminders.push({ at: at, text: (what || 'Your reminder').slice(0, 200) }); mem.reminders.sort(function (a, b) { return a.at - b.at; }); keep();
        return { text: 'Reminder set for ' + when(at, now) + ': ' + (what || 'your reminder') + '. It shows while a page of the site is open on this device.' };
      }
      case 'hide': return { text: 'I’ll wait at the edge. Tap me when you need me.', after: function () { if (env.hide) env.hide(); } };
      case 'mysize': return { text: mem.account || mem.pct ? 'You told me: ' + [mem.account ? 'account ' + money(mem.account) : '', mem.pct ? 'risk ' + mem.pct + '% a trade' : ''].filter(Boolean).join(', ') + (mem.account && mem.pct ? ', so ' + money(mem.account * mem.pct / 100) + ' a trade.' : '.') : 'I don’t know yet. Say “my account is 10000” and “I risk 1%”, and I use them for every size.' };
      case 'reminders': return { text: mem.reminders.length ? 'Your reminders:\n' + mem.reminders.map(function (r, i) { return '• ' + (i + 1) + '. ' + when(r.at, now) + ' · ' + r.text; }).join('\n') : 'You have no reminders.' };
      case 'unremind': {
        if (s.n == null && !s.all && mem.reminders.length > 1) {
          return { text: 'Which reminder? Say “cancel reminder 2” or “cancel all reminders”.\n' +
            mem.reminders.map(function (r, i) { return (i + 1) + '. ' + when(r.at, now) + ' · ' + r.text; }).join('\n') };
        }
        if (s.n != null && !mem.reminders[s.n - 1]) return { text: 'There is no reminder ' + s.n + '.' };
        var gone = s.n != null ? mem.reminders.splice(s.n - 1, 1).length : mem.reminders.splice(0).length; keep();
        return { text: gone ? 'Cancelled ' + gone + (gone === 1 ? ' reminder.' : ' reminders.') : 'You have no reminders.' };
      }
      case 'alerthow': return { text: 'Which market and price? For example “alert me when gold drops below 3,550”.' };
      case 'alert': {
        const price=await env.price(s.market),market=s.market;
        const reject=text=>({ok:false,text});
        let targets=[s];
        if(s.by!=null){
          if(!Number.isFinite(price)||price<=0)return reject('I couldn’t read the price of '+name(market)+', so I can’t measure that move. Give me the price instead.');
          const gap=s.unit==='%'?price*s.by/100:s.unit==='pip'?s.by*D.markets[market][3]:s.by;
          if(!(gap>0&&gap<price))return reject('Check the move size. No alert was set.');
          targets=(s.dir?[s.dir]:['a','b']).map(dir=>({dir,price:+(price+(dir==='a'?gap:-gap)).toFixed(D.markets[market][2])}));
        }else if(s.and)targets.push(s.and);
        const existing=env.alerts(),added=[],messages=[],stamp=env.now();
        for(const target of targets){
          const p=target.price,dir=target.dir||(price!=null?(p>=price?'a':'b'):null);
          if(!Number.isFinite(p)||p<=0||!dir)return reject('Check the target price and specify above or below. No alert was set.');
          if(price!=null&&(p<price/2||p>price*2))return reject(px(market,p)+' is far from the price of '+name(market)+' (now '+px(market,price)+'), so I set no alert. Check the number.');
          if(price!=null&&(dir==='a'?price>=p:price<=p))return reject(name(market)+' is already '+(dir==='a'?'above ':'below ')+px(market,p)+' (now '+px(market,price)+'), so I set no alert.');
          if(existing.concat(added).some(x=>x.k===market&&x.d===dir&&+x.p===p))continue;
          added.push({k:market,d:dir,p,c:Math.floor(stamp/1000),id:market+dir+p+'-'+stamp});
          messages.push('Alert set: '+name(market)+(dir==='a'?' at or above ':' at or below ')+px(market,p)+(price!=null?' (now '+px(market,price)+')':'')+'.');
        }
        if(!added.length)return {text:'Those alert levels are already active. No duplicates added.'};
        if(existing.length+added.length>20)return reject('The full request would exceed 20 alerts. Clear some first. No alerts added.');
        env.saveAlerts(existing.concat(added));
        return {text:messages.join('\n')+' I check about once a minute while the site is open.'};
      }
      case 'alerts':case 'unalert': {
        const all=env.alerts(),matches=all.filter(x=>matchingAlert(x,s));
        if(s.do==='alerts')return {text:matches.length?'Your price alerts:\n'+matches.map(x=>'• '+name(x.k)+' '+(x.d==='a'?'at or above ':'at or below ')+px(x.k,x.p)).join('\n'):'No matching price alerts.'};
        if(s.single&&matches.length>1)return {ok:false,text:'Which alert? Specify the market, direction and price, for example “cancel upper alert for gold at 3700”.'};
        if(!matches.length)return {ok:false,text:'No matching price alerts.'};
        env.saveAlerts(all.filter(x=>!matchingAlert(x,s)));
        return {text:'Removed '+matches.length+(matches.length===1?' price alert.':' price alerts.')};
      }
      case 'note': if (mem.notes.length >= 50) return { text: 'Your list is full (50). Tick some off first.' }; mem.notes.push(s.text); keep(); return { text: 'Added to your list as number ' + mem.notes.length + ': ' + s.text };
      case 'notes': return { text: mem.notes.length ? 'Your list:\n' + mem.notes.map(function (x, i) { return '• ' + (i + 1) + '. ' + x; }).join('\n') : 'Your list is empty.' };
      case 'unnote': {
        if (s.n == null) { mem.notes = []; keep(); return { text: 'Your list is cleared.' }; }
        if (!mem.notes[s.n - 1]) return { text: 'There is no number ' + s.n + ' on your list.' };
        var t = mem.notes.splice(s.n - 1, 1)[0]; keep(); return { text: 'Ticked off: ' + t };
      }
      case 'account': if (!(s.value > 0)) return { text: 'That account size didn’t read as a number.' }; mem.account = s.value; keep(); return { text: 'Noted: account ' + money(s.value) + ', kept on this device.' + (mem.pct ? '' : ' Tell me your risk too, for example “I risk 1%”.') };
      case 'riskpct': if (!(s.value > 0 && s.value <= 100)) return { text: 'Give the risk as a percentage, such as 1%.' }; mem.pct = s.value; keep(); return { text: 'Noted: you risk ' + s.value + '% a trade.' + (s.value > 2 ? ' That is more than 2%, which is a lot.' : '') };
      case 'forget': delete mem.account; delete mem.pct; keep(); return { text: 'Forgotten.' };
      case 'theme': env.theme(s.value); return { text: s.value === 'dark' ? 'Dark mode is on.' : 'Light mode is on.' };
      case 'look': return { text: s.value === 'deep' ? 'Switching to Deep water.' : s.value === 'liquid' ? 'Switching to Liquid.' : 'Back to the standard look.', after: function () { env.look(s.value); } };
      case 'tint': env.tint(s.value); return { text: 'The site’s colour is now ' + (s.value === 'pure' ? 'pure black' : s.value) + '.' };
      case 'view': env.view(s.value); return { text: s.value === 'full' ? 'Phone view set to full.' : 'Phone view set to simple.' };
      case 'go': { var p = PLACES[s.to]; return canVisit(env,s.to) ? { text: 'Opening ' + p[1] + '.', go: p[0] } : { ok:false,text: 'That page isn’t available to this account.' }; }
      case 'chart': {
        var here = await env.chart(s.market, s.frame);
        if (here) return { text: here };
        var k = s.market || 'xau';
        return { text: 'Opening the ' + (s.frame ? TF_NAME[s.frame] + ' ' : '') + name(k) + ' chart.', go: '/pro?s=' + k + (s.frame ? '&tf=' + s.frame : '') };
      }
      case 'ind': case 'unind': case 'level': case 'mark': case 'unmark': case 'replay': case 'layout': case 'charts': case 'tool': case 'sight': {
        if (s.market && s.do !== 'charts') await env.desk({ do: 'charts', list: [{ k: s.market, tf: s.frame || null }] });
        else if (s.frame) await env.desk({ do: 'charts', list: [{ k: null, tf: s.frame }] });
        if(s.market&&s.do!=='charts'&&env.checkSelection){
          const problem=env.checkSelection([{k:s.market,tf:s.frame}]);
          if(problem)return {ok:false,text:problem};
        }
        if((s.market||s.frame)&&s.do!=='charts'&&env.verifyHandoffSelection){
          const problem=env.verifyHandoffSelection();
          if(problem)return {ok:false,text:problem};
        }
        if((s.market||s.frame)&&s.do!=='charts'&&env.verifySetupSource&&!env.verifySetupSource())return {ok:false,text:'The source records changed or the preview expired while opening the chart. Setup stopped.'};
        if(s.fromAlert&&env.verifyAlertSelection&&!env.verifyAlertSelection())return {ok:false,text:'The active alert levels changed. Review the chart and preview again.'};
        if (s.do === 'tool' && !SWITCH.test(s.k)) return { text: await env.desk(s), after: function () { if (env.hide) env.hide(); } };
        return { text: await env.desk(s.do === 'charts' ? { do: 'charts', list: s.list.map(function (x) { return { k: x.k || (x.same && env.shown ? env.shown() : null), tf: x.tf }; }) } : s) };
      }
      case 'ask': {
        const answer=env.ask?await env.ask(s.ask):null;
        const unavailable=typeof answer!=='string'||!answer.trim()||/^(?:I can[’']t read .+ just now|The desk doesn[’']t read a trend for )/.test(answer);
        return {ok:!unavailable,text:typeof answer==='string'&&answer.trim()?answer:'I couldn’t read the answer to that part just now.'};
      }
      case 'missed': return { text: 'I did not understand “' + s.text + '”, so I left it out.' };
      case 'routineMove': {
        const routines=mem.routines||{};
        if(!Object.hasOwn(routines,s.name))return {ok:false,text:'That routine does not exist.'};
        if(!s.to||s.to in routines)return {ok:false,text:'Choose an unused routine name.'};
        if(s.copy&&Object.keys(routines).length>=12)return {ok:false,text:'You already have 12 routines.'};
        routines[s.to]=routines[s.name];
        if(!s.copy)delete routines[s.name];
        keep();return {text:'Routine '+s.name+(s.copy?' copied to ':' renamed to ')+s.to+'.'};
      }
      case 'routine': {
        const routines=mem.routines||(mem.routines={});
        if(!s.name||Object.hasOwn(Object.prototype,s.name))return {ok:false,text:'Choose another routine name.'};
        const exists=Object.hasOwn(routines,s.name);
        if(exists&&!s.replace)return {ok:false,text:'That name is in use. To change it, say “replace routine '+s.name+': …”.'};
        if(!exists&&s.replace)return {ok:false,text:'That routine does not exist. Use “save routine” to create one.'};
        const body=routineBody(s.text,env);
        if(!body)return {ok:false,text:'I can’t save that routine. Check the steps and keep it within 10 clauses and 16 actions.'};
        if(!exists&&Object.keys(routines).length>=12)return {ok:false,text:'You already have 12 routines. Delete one first.'};
        routines[s.name]=s.text;keep();
        const count=open(body,env).length;
        return {text:'Routine “'+s.name+'” saved with '+count+(count===1?' step':' steps')+'. Say “run '+s.name+' routine”. It is kept on this device.'};
      }
      case 'routines': { var R = Object.entries(mem.routines || {}); return { text: R.length ? 'Your routines:\n' + R.map(function (x) { return '• ' + x[0] + ': ' + x[1]; }).join('\n') : 'You have no routines yet. For example “save routine london: open gold 15m, add ema 200, mark yesterday’s high and low”.' }; }
      case 'unroutine': if (!Object.hasOwn(mem.routines || {}, s.name)) return { text: 'You have no routine called “' + s.name + '”.' }; delete mem.routines[s.name]; keep(); return { text: 'Routine “' + s.name + '” deleted.' };
      case 'runroutine': return { text: 'You have no routine called “' + s.name + '”.' + (Object.keys(mem.routines || {}).length ? ' You have: ' + Object.keys(mem.routines).join(', ') + '.' : '') };
      case 'again': return { text: 'There is nothing to repeat yet on this page.' };
      case 'rr': {
        var risk = Math.abs(s.entry - s.stop), reward = Math.abs(s.target - s.entry);
        if (!risk || (s.entry - s.stop) * (s.target - s.entry) <= 0) return { text: 'The stop and the target must be on opposite sides of the entry.' };
        return { text: (s.stop < s.entry ? 'Buy' : 'Sell') + ' setup: ' + (reward / risk).toFixed(2) + 'R. Risk ' + +risk.toFixed(5) + ', reward ' + +reward.toFixed(5) + '. It needs to win more than ' + Math.round(100 * risk / (risk + reward)) + '% of the time to pay, before costs.' };
      }
      case 'rrhow': return { text: 'Give all three, for example “rr entry 3600 stop 3590 target 3630”.' };
      case 'sum': return { text: s.of + ' = ' + s.value.toLocaleString('en-US', { maximumFractionDigits: 8 }) };
    }
    return { text: 'I can’t do that one yet.' };
  }
  // Every task is checked before it is called done: what was saved is read back, a price that did not come is asked for once more, a
  // changed look is seen on the page. One task that fails is said so, and the others in the sentence still run.
  var BEFORE = new WeakMap(), KEEPS = /^(remind|unremind|alert|unalert|note|unnote|account|riskpct|forget|routine|routineMove|unroutine)$/, same = function (a, b) { return JSON.stringify(a) === JSON.stringify(b); };
  var wait = function (ms) { return new Promise(function (ok) { setTimeout(ok, ms); }); };
  function checked(env) {
    var w = Object.create(env);
    w.save = function (m) { env.save(m); if (!same(env.load(), m)) throw Error('kept'); };
    w.saveAlerts = function (a) {
      const current=env.alerts();
      if(!w.alertStart)w.alertStart=current;
      else if(!same(current,w.alertEnd))w.alertConflict=true;
      env.saveAlerts(a);
      if(!same(env.alerts(),a))throw Error('kept');
      w.alertEnd=a;
    };
    w.price = async function (k) { var p = await env.price(k); if (p == null) { await (env.wait || wait)(900); p = await env.price(k); } return p; };
    return w;
  }
  var SWITCH = /^(?:traps|odds|ghost|mood)$/, ONCHART = /^(?:chart|charts|ind|unind|level|mark|unmark|replay|layout|tool|sight)$/, LAST = new WeakMap();
  function selectionProblem(state,list){
    try{
      if(!state||state.ready===false)return 'Chart session unavailable or still loading.';
      if(list.length>1&&state.layout!==list.length)return 'Could not confirm the requested panel count.';
      if(list.length===1&&state.layout!=null&&state.layout!==1)return 'The requested single chart is still in a grid.';
      const n=list.length===1?1:state.activeChart;
      if(!Number.isInteger(n)||n<1||n>list.length)return 'Could not verify the active panel.';
      const {k,tf}=list[n-1];
      if(k&&!handoffTarget({market:k,frame:tf},state)?.matches)return 'The displayed market or interval differs from the requested chart.';
      return '';
    }catch{return 'Could not verify the chart selection.';}
  }
  async function safely(s, env) {
    if (s.do === 'undo') {
      const owner=Object.getPrototypeOf(env);chartHistory(owner);
      const b=BEFORE.get(owner);
      if (!b) return { ok: true, text: 'There is nothing to undo. I can take back the last thing I did on this page: a reminder, an alert, the list, a routine or a chart change.' };
      try {
        if((b.memoryChanged&&!same(env.load(),b.afterMem))||(b.alertsChanged&&!same(env.alerts(),b.afterAlerts))||(b.desk&&!same(env.snap(),b.afterDesk)))
          return {ok:false,text:'The chart or saved items changed since that task. I left your newer changes in place.'};
      } catch(e){return {ok:false,text:'I could not check the current setup. Nothing was undone. Try again.'};}
      try {
        if(b.memoryChanged){env.save(b.mem);b.memoryChanged=false;}
        if(b.alertsChanged){env.saveAlerts(b.alerts);b.alertsChanged=false;}
      } catch(e){return {ok:false,text:'Undo could not finish saving. Try undo again to finish the remaining steps.'};}
      if(b.desk)try {
        await env.undesk(b.desk);
        if(!same(env.snap(),b.desk))throw Error('restore');
      } catch(e){return {ok:false,text:'I could not verify the chart restore. Check the chart before continuing.'};}
      if(b.desk){
        BRIEFINGS.delete(owner);
        const h=CHART_HISTORY.get(owner);
        if(h&&same(h.states[h.cursor],b.afterDesk)&&same(h.states[h.cursor-1],b.desk))h.cursor--;
        else CHART_HISTORY.delete(owner);
        PREP_DRAFTS.delete(owner);PREVIEWS.delete(owner);
      }
      BEFORE.delete(owner);UNFINISHED.delete(owner);RECENT_SETUP.delete(owner);
      return { ok: true, text: b.desk ? 'Undone. The chart' + (b.kept ? ', your reminders, alerts and lists are' : ' is') + ' as before.' : 'Undone. Your reminders, alerts and list are as they were before that.' };
    }
    try {
      var r = await step(s, env);
      if ((s.do === 'theme' || s.do === 'tint' || s.do === 'view') && env.shows && !env.shows(s.do, s.value)) return { text: 'I tried to change that, but the page did not take it. Try again after a reload.' };
      r.ok = r.ok!==false && s.do !== 'missed' && s.do!=='runroutine'; return r;
    } catch (e) {
      return { text: KEEPS.test(s.do) ? 'Not done: this browser did not keep it. Its storage may be full or switched off (a private window does that).' : e && e.plain ? 'Not done: ' + e.message : ONCHART.test(s.do) ? 'The chart did not change. Try again, or pick the market on the toolbar.' : 'That did not work. Nothing was changed.' };
    }
  }
  // a routine's own steps, and "again", take their place in the list before anything runs
  function routineBody(text,env){
    if(typeof text!=='string'||text.length>300||text.split(SPLIT).length>10)return null;
    const body=plan(text);
    if(!body||body.some(x=>/routine|again|undo|noorder|missed|Issue|setupPreview|pageCheck|chartHistory|chartCheckpoint|briefingRead|prepDraft|recentPanels/i.test(x.do)||invalidPeriod(x)||resolveReplay(x,env).do==='replayIssue'))return null;
    return body.reduce((n,x)=>n+(x.do==='levels'?x.prices.length:1),0)<=16?body:null;
  }
  function open(steps, env) {
    var R = env.load().routines || {}, out = [];
    steps.forEach(function (s) { var in_ = s.do === 'runroutine' && Object.hasOwn(R, s.name) ? (routineBody(R[s.name],env)||[{do:'routineIssue'}]) : s.do === 'again' ? LAST.get(env) : null; out = out.concat(in_ || [s]); });
    return out.flatMap(s=>s.do==='levels'?s.prices.map((price,i)=>({
      do:'level',price,market:i?null:s.market,frame:i?null:s.frame,...(s.fromAlert?{fromAlert:true}:{}),
      ...(i&&(s.market||s.frame)?{continuation:{market:s.market,frame:s.frame}}:{})
    })):[resolveReplay(s,env)]);
  }
  /* Runs the steps in order. On a page without the charts the first chart task opens them and what is left is handed over (env.carry),
     so "open gold 15m, add rsi and mark yesterday" works from anywhere. The whole run is one "undo that". */
  function invalidPeriod(s){
    return (s.do==='ind'||s.do==='unind')&&s.list&&s.list.some(v=>v.n!=null&&(!Number.isInteger(v.n)||v.n<1));
  }
  const PAGE_PICKS=new WeakMap(),HISTORY_SOURCES=new WeakMap(),PREVIEWS=new WeakMap(),UNFINISHED=new WeakMap(),RECENT_SETUP=new WeakMap();
  function rememberSetup(env,steps){
    const finalGrid=steps.findLastIndex(s=>s.do==='charts'&&s.list.length>1);
    if(finalGrid>0&&steps.slice(0,finalGrid).every(s=>['charts','ind','ask'].includes(s.do)))steps=steps.slice(finalGrid);
    let [base,...rest]=steps;
    if(base?.do==='ind'&&base.market&&base.frame){
      const {market,frame,...study}=base;
      rest.unshift(study);
      base={do:'chart',market,frame};
    }
    if(!base||!['chart','charts'].includes(base.do))return;
    const panels=base.do==='chart'?[{k:base.market,tf:base.frame}]:base.list;
    if(panels.some(p=>!p.k||!p.tf))return;
    const extras=[];
    let omitted=false;
    for(const s of rest){
      if(s.do==='ask'&&s.requiresChart&&panels.some(p=>p.k===s.market))continue;
      if(s.market||s.frame||s.fromAlert)return;
      if(s.do==='level'||(s.do==='layout'&&s.save)){omitted=true;continue;}
      if(!['mark','ind','sight'].includes(s.do)&&!(s.do==='tool'&&SWITCH.test(s.k)))return;
      extras.push(s);
    }
    let snap;
    if(panels.length>1)try{snap=structuredClone(env.snap());}catch(e){}
    RECENT_SETUP.set(env,{at:env.now(),snap,panels:structuredClone(panels),extras:structuredClone(extras),omitted});
  }
  function clearPanelRead(old,removed){
    if(!old)return;
    old.choice=null;old.incomplete=null;
    if(!removed||!old.readKinds){
      old.readToken=null;old.lastRead=null;old.lastKinds=null;old.readKinds=null;return;
    }
    for(const {market,intent,period} of removed){
      const kinds=old.readKinds.get(market);
      if(!kinds)continue;
      const kind=intent==='news'?'news '+(period==='week'?'this week':period||'today'):intent;
      const keep=kinds.filter(x=>x!==kind);
      if(keep.length)old.readKinds.set(market,keep);else old.readKinds.delete(market);
    }
    old.lastRead=old.lastRead.filter(x=>old.readKinds.has(x.k));
    const [first,...others]=old.readKinds.values();
    old.lastKinds=first&&others.every(kinds=>same(kinds,first))?first:null;
  }
  function recentPanels(request,env){
    if(!['show','read','contextRead','resolveRead','mappedRead','repairStudies','focusAudit','audit','inspectRead','forgetRead'].includes(request.action)){
      PREVIEWS.delete(env);PREP_DRAFTS.delete(env);
    }
    const old=RECENT_SETUP.get(env),at=env.now(),fail=text=>({ok:false,text,go:null});
    let snap;
    try{if(env.onDesk?.())snap=env.snap();}catch(e){}
    if(!old?.snap||!snap||!same(old.snap,snap)||old.panels.length<2||at<old.at||at-old.at>=600000||new Date(at).toDateString()!==new Date(old.at).toDateString()){
      if(old?.snap)RECENT_SETUP.delete(env);
      return fail('Open a fresh comparison with explicit intervals before referring to its panels.');
    }
    if(request.action==='repairStudies'){
      const draft=old.incomplete;
      if(!draft||at<draft.at||at-draft.at>=120000){
        old.incomplete=null;
        return fail('No current incomplete study assignment. Preview studies for the current comparison first.');
      }
      if(request.mode==='discard'){
        old.incomplete=null;
        return {ok:true,go:null,text:'Incomplete studies discarded.'};
      }
      const rows=draft.steps.filter(s=>s.do==='ind');
      if(request.mode==='show'){
        const lines=rows.map((s,i)=>(i+1)+'. '+name(s.market)+' '+s.frame+' — '+(s.list.map(safeStudyLabel).join(', ')||'unassigned'));
        if(draft.steps.at(-1).do==='charts')lines.push('Return to comparison requested.');
        return {ok:true,go:null,text:lines.join('\n')};
      }
      if(request.mode==='undo'||request.mode==='redo'){
        const undo=request.mode==='undo',source=undo?'history':'future',dest=undo?'future':'history';
        if(!draft[source]?.length)return fail('No incomplete study edit to '+request.mode+'.');
        (draft[dest]??=[]).push(draft.steps);
        draft.steps=draft[source].pop();
        return recentPanels({action:'repairStudies',mode:'show'},env);
      }
      function revise(steps){
        if(same(steps,draft.steps))return fail('These panels already have those studies.');
        draft.history=[...(draft.history||[]).slice(-7),draft.steps];
        draft.future=[];
        draft.steps=steps;
        return recentPanels({action:'repairStudies',mode:'show'},env);
      }
      if(request.swap){
        const [a,b]=request.swap,steps=structuredClone(draft.steps);
        if(!rows[a]||!rows[b]||a===b)return fail('Choose two different displayed panels.');
        [steps[a].list,steps[b].list]=[steps[b].list,steps[a].list];
        return revise(steps);
      }
      if(request.mode==='mirror'){
        const steps=structuredClone(draft.steps);
        for(const s of steps)if(s.do==='ind'&&!s.list.length){
          const matches=rows.filter(row=>row.frame===s.frame&&row.list.length);
          if(!matches.length||matches.some(row=>!same(row.list,matches[0].list)))
            return fail('Choose one consistent study set for '+s.frame+' before mirroring. No assignments changed.');
          s.list=structuredClone(matches[0].list);
        }
        old.incomplete=null;
        return setupPreview({action:'preview',steps},env);
      }
      if(request.mode==='preview'){
        const steps=structuredClone(draft.steps.filter(s=>s.do!=='ind'||s.list.length));
        old.incomplete=null;
        return setupPreview({action:'preview',steps},env);
      }
      const list=request.from?rows[Number(request.from)-1]?.list:indsIn(request.body);
      if(!list?.length||list.length>8||!list.every(safeStudyLabel)||new Set(list.map(safeStudyLabel)).size!==list.length)
        return fail('Choose a panel with studies or specify distinct supported indicators.');
      const steps=structuredClone(draft.steps);
      if(request.ids){
        const replacing=request.mode==='replace';
        if(new Set(request.ids).size!==request.ids.length||request.ids.some(id=>!rows[id-1]||!!rows[id-1].list.length!==replacing))
          return fail(replacing?'Choose distinct assigned panels to replace.':'Choose distinct unassigned panels to fill.');
        for(const id of request.ids)steps[id-1].list=structuredClone(list);
        if(steps.some(s=>s.do==='ind'&&!s.list.length))return revise(steps);
      }else for(const s of steps)if(s.do==='ind'&&!s.list.length)s.list=structuredClone(list);
      old.incomplete=null;
      return setupPreview({action:'preview',steps},env);
    }
    if(!['show','read','contextRead','resolveRead','mappedRead','focusAudit','audit','inspectRead','forgetRead'].includes(request.action))old.incomplete=null;
    if(request.action==='reshape'){
      const list=old.panels.map(({k,tf})=>({k,tf}));
      const markets=[...new Set(list.map(p=>p.k))];
      if(request.swap){
        const [a,b]=request.swap.map(i=>list[i]);
        if(!a||!b||a.tf===b.tf)return fail('Choose two panels with different intervals.');
        [a.tf,b.tf]=[b.tf,a.tf];
      }else if(request.source){
        const from=symbol(request.source),to=symbol(request.dest);
        if(!markets.includes(from)||!to||markets.includes(to))return fail('Choose a displayed market and a new replacement market.');
        for(const p of list)if(p.k===from)p.k=to;
      }else if(request.add){
        const tf=frame(request.add);
        if(!tf)return fail('Choose a supported interval to add.');
        for(const k of markets)if(!list.some(p=>p.k===k&&p.tf===tf))list.push({k,tf});
        if(list.length===old.panels.length)return fail('Every displayed market already has that interval.');
      }else{
        for(const p of list){
          const i=intervalOrder.indexOf(p.tf);
          if(i<0||!intervalOrder[i+(request.shift==='higher'?1:-1)])return fail('That shift would move a chart outside the supported intervals.');
          p.tf=intervalOrder[i+(request.shift==='higher'?1:-1)];
        }
      }
      if(list.length>4||new Set(list.map(p=>p.k+' '+p.tf)).size!==list.length)return fail('That edit would exceed four panels or repeat a chart pair.');
      const steps=[{do:'charts',market:list[0].k,list}];
      if(request.restore)steps.push({do:'charts',market:old.panels[0].k,list:old.panels.map(({k,tf})=>({k,tf}))});
      return setupPreview({action:'preview',steps},env);
    }
    if(request.action==='currentStudies'){
      const body=old.panels.map(p=>p.k+' '+p.tf).join(' vs ');
      const [preview]=studyComparison('preview comparison studies: '+body+' using '+request.rules,null,false,old.lastRead);
      old.incomplete=null;
      if(preview.incomplete){
        old.incomplete={at,steps:preview.incomplete};
        const missing=preview.missingStudies.map(p=>name(p.k)+' '+p.tf);
        return fail('Missing studies for '+missing.join(', ')+'. Nothing queued. Within two minutes say “show incomplete studies” or “fill missing studies with RSI 14”.');
      }
      if(preview.do!=='setupPreview')return fail('Check the indicator assignments for the current comparison. No changes queued.');
      return setupPreview(preview,env);
    }
    if(request.action==='forgetRead'){
      clearPanelRead(old);
      return {ok:true,go:null,text:'Cleared the panel reading selection. The comparison and any separate previews are unchanged.'};
    }
    if(request.action==='inspectRead'||request.action==='previewRead'){
      if(!old.lastRead?.length)return fail('No successful panel selection for this comparison.');
      if(request.action==='inspectRead'){
        const lines=old.lastRead.map(p=>'Panel '+(old.panels.indexOf(p)+1)+' • '+name(p.k)+' '+p.tf);
        lines.push(old.lastKinds?.length?'Readings • '+old.lastKinds.join(', '):'Reading types varied by market.');
        if(!old.lastKinds)for(const [market,kinds] of old.readKinds)lines.push(name(market)+' • '+kinds.join(', '));
        return {ok:true,go:null,text:lines.join('\n')};
      }
      const list=old.lastRead.map(({k,tf})=>({k,tf}));
      return setupPreview({action:'preview',steps:[{do:'charts',market:list[0].k,list}]},env);
    }
    if(request.action==='resolveRead'){
      const pending=old.choice;
      if(!pending||at<pending.at||at-pending.at>=60000){
        old.choice=null;
        return fail('No active panel choice. Ask for the reading again.');
      }
      if(request.cancel){
        old.choice=null;
        return {ok:true,go:null,text:'Panel choice cancelled.'};
      }
      let ids=pending.positions;
      if(request.number)ids=ids.filter(i=>i===Number(request.number));
      if(request.target){
        const match=chartTarget(request.target);
        ids=ids.filter(i=>(match?.market||match?.frame)&&(!match.market||match.market===old.panels[i-1].k)&&(!match.frame||match.frame===old.panels[i-1].tf));
      }
      if(!ids.length||request.target&&ids.length!==1)return fail('Choose one of the offered panels by number: '+pending.positions.join(', '));
      return recentPanels({action:'contextRead',query:'read '+pending.kinds.join(' and ')+' for panels '+ids.join(' and ')},env);
    }
    let focusIndex=null;
    const verifyFocus=()=>{
      try{
        const state=env.chartState();
        if(selectionProblem(state,old.panels))return false;
        if(focusIndex===null)focusIndex=state.activeChart;
        return focusIndex===state.activeChart;
      }catch{return false;}
    };
    if(request.action==='focusAudit'||request.action==='focusPlan'){
      if(!verifyFocus())return fail('Cannot verify the focused panel against the comparison.');
      const ref=old.panels[focusIndex-1];
      const peers=[...new Set(old.panels.map(p=>p.k))].filter(k=>k!==ref.k);
      if(request.action==='focusAudit'){
        const missing=peers.filter(k=>!old.panels.some(p=>p.k===k&&p.tf===ref.tf));
        const other=old.panels.flatMap((p,i)=>p.k===ref.k&&p!==ref?[(i+1)+' ('+p.tf+')']:[]);
        return {ok:true,go:null,text:'Focused panel '+focusIndex+' • '+name(ref.k)+' '+ref.tf+
          '\nOther panels for this market • '+(other.join(', ')||'none')+
          '\nOther markets missing '+ref.tf+' • '+(missing.map(k=>name(k)).join(', ')||'none')};
      }
      const steps=[];
      const grid=list=>steps.push({do:'charts',market:list[0].k,list:list.map(({k,tf})=>({k,tf}))});
      if(request.studies){
        const list=indsIn(request.studies);
        if(!list?.length||list.length>8||!list.every(safeStudyLabel)||new Set(list.map(safeStudyLabel)).size!==list.length)
          return fail('Choose distinct supported studies for the focused panel.');
        steps.push({do:'ind',market:ref.k,frame:ref.tf,list});
      }else if(request.mode==='against last selection'){
        const others=old.lastRead?.filter(p=>p!==ref);
        if(!others?.length)return fail('Select at least one other panel with a reading first.');
        for(const p of others)grid([ref,p]);
      }else{
        if(!peers.length)return fail('Choose a comparison with at least two markets.');
        const frames=[...new Set(old.panels.map(p=>p.tf))].filter(tf=>tf!==ref.tf);
        for(const k of peers){
          const pair=[ref,{k,tf:ref.tf}];
          if(!frames.length)grid(pair);
          for(const tf of frames)grid([...pair,{k:ref.k,tf},{k,tf}]);
        }
      }
      if(request.restore)grid(old.panels);
      return setupPreview({action:'preview',steps},env);
    }
    if(request.action==='mappedRead'){
      if(!old.lastRead?.length||!old.readKinds?.size)return fail('Read from comparison panels first.');
      if(request.from){
        const source=old.panels[Number(request.from)-1];
        if(!old.lastRead.includes(source))return fail('Choose a source panel in the last reading selection.');
        const kinds=[...new Set(old.readKinds.get(source.k))];
        return recentPanels({action:'contextRead',query:'read '+kinds.join(' and ')+' for '+request.to},env);
      }
      const ids=request.positions?.split(' and ').map(Number);
      const targets=ids?ids.map(i=>old.panels[i-1]):old.lastRead;
      if(ids&&(ids.length!==old.readKinds.size||targets.some(x=>!x)||new Set(targets.map(x=>x.k)).size!==ids.length))
        return fail('Choose one distinct destination market per source market, in reading order.');
      const reads=[];
      let index=0;
      for(const [market,kinds] of old.readKinds){
        const target=ids?targets[index++]:targets.find(x=>x.k===market);
        const query='read '+[...new Set(kinds)].join(' and ')+' for panel '+(old.panels.indexOf(target)+1);
        reads.push(...comparisonFollowup(query,old.panels,{}));
      }
      return executePanelReads(reads,{last:targets});
    }
    if(request.action==='contextRead'){
      old.choice=null;
      if(request.repeat&&!old.lastKinds?.length)return fail('Choose one common set of readings for the current comparison first.');
      let query=request.repeat?'read '+old.lastKinds.join(' and ')+' for '+request.repeat:request.query;
      if(request.focus){
        if(!verifyFocus())return fail('Cannot verify the focused comparison panel. Check the chart and try again.');
        const ref=old.panels[focusIndex-1];
        const ids=old.panels.flatMap((p,i)=>{
          const hit=request.focus==='focused panel'?p===ref:request.focus==='other markets at the focused interval'?
            p.tf===ref.tf&&p.k!==ref.k:p.k===ref.k&&p.tf!==ref.tf;
          return hit?[i+1]:[];
        });
        if(!ids.length)return fail('No other displayed panels match that selection.');
        query='read '+request.topics+' for panels '+ids.join(' and ');
      }
      const scope={source:old.panels,last:old.lastRead};
      const reads=comparisonFollowup(query,old.panels,scope);
      if(reads?.[0]?.reason==='ambiguousPanel'){
        const prefix=/^read (.+?) for /.exec(query);
        const probe=prefix&&comparisonFollowup('read '+prefix[1]+' for panel 1',old.panels,{});
        if(!probe?.length||probe.length>16||probe.some(x=>x.do!=='ask'))return fail('Check the requested reading types.');
        const kinds=probe.map(({ask})=>ask.intent==='news'?'news '+(ask.period==='week'?'this week':ask.period):ask.intent);
        old.choice={at,kinds,positions:reads[0].positions};
        const options=reads[0].positions.map(i=>i+'. '+name(old.panels[i-1].k)+' '+old.panels[i-1].tf);
        return fail('Choose a panel number. '+options.join(' • ')+'. Within one minute say “choose panel '+old.choice.positions[0]+'”, “choose matching panels” or “cancel panel choice”.');
      }
      return executePanelReads(reads,scope);
    }
    function executePanelReads(reads,scope){
      if(!reads?.length||reads.some(s=>s.do!=='ask')||reads.length>16)return fail('Choose a unique panel or a supported reading for the current comparison.');
      const byMarket=new Map();
      for(const {market,ask} of reads){
        const kind=ask.intent==='news'?'news '+(ask.period==='week'?'this week':ask.period):ask.intent;
        if(!byMarket.has(market))byMarket.set(market,[]);
        byMarket.get(market).push(kind);
      }
      const [first,...others]=byMarket.values();
      const common=others.every(kinds=>same(kinds,first))&&new Set(first).size===first.length?first:null;
      if(env.chartState&&!verifyFocus())return fail('The active chart does not match the comparison. Check the chart before reading.');
      clearPanelRead(old);const token={};old.readToken=token;
      return run(reads,env,false,null,null,focusIndex===null?null:verifyFocus).then(result=>{
        if(old.readToken===token&&RECENT_SETUP.get(env)===old){
          const ended=env.now();
          if(ended<old.at||ended-old.at>=600000||new Date(ended).toDateString()!==new Date(old.at).toDateString()){
            RECENT_SETUP.delete(env);BRIEFINGS.delete(env);
            return fail('The comparison expired while reading. Open a fresh comparison.');
          }
          if(result.ok){old.lastRead=scope.last;old.lastKinds=common;old.readKinds=byMarket;}
        }
        return result;
      });
    }
    if(request.action==='show')return {ok:true,go:null,text:old.panels.map((p,i)=>(i+1)+'. '+name(p.k)+' '+p.tf).join('\n')};
    if(request.action==='sweep'){
      const markets=[...new Set(old.panels.map(p=>p.k))],{kind,frames,restore}=request;
      if(!frames.every(Boolean)||new Set(frames).size!==frames.length||frames.length<2)
        return fail('List at least two different supported intervals, such as daily, 4h and 15m.');
      const groups=[];
      if(kind==='paired grids'){
        if(markets.length<2)return fail('Choose at least two markets for paired grids.');
        for(let i=1;i<frames.length;i++){
          markets.forEach((k,j)=>markets.slice(j+1).forEach(other=>{
            groups.push([k,other].flatMap(m=>[{k:m,tf:frames[i-1]},{k:m,tf:frames[i]}]));
          }));
        }
      }else if(kind.startsWith('reference panel ')){
        const anchor=old.panels[Number(kind.split(' ').at(-1))-1];
        if(!anchor||markets.length<2)return fail('Choose an existing reference panel and at least one other market.');
        for(const tf of frames)groups.push([{...anchor},...markets.filter(k=>k!==anchor.k).map(k=>({k,tf}))]);
      }else if(kind==='rolling windows'){
        if(frames.length<4)return fail('Choose at least four different intervals for rolling windows.');
        for(const k of markets)for(let i=3;i<frames.length;i++)groups.push(frames.slice(i-3,i+1).map(tf=>({k,tf})));
      }else if(kind==='original panels'){
        for(const panel of old.panels){
          const extra=frames.filter(tf=>tf!==panel.tf);
          for(let i=0;i<extra.length;i+=3)groups.push([{...panel},...extra.slice(i,i+3).map(tf=>({k:panel.k,tf}))]);
        }
      }else if(kind==='matched markets'||kind==='market pairs'){
        if(markets.length<2)return fail('Start with two or more different markets.');
        for(const tf of frames){
          const row=markets.map(k=>({k,tf}));
          if(kind==='matched markets')groups.push(row);
          else row.forEach((left,i)=>row.slice(i+1).forEach(right=>groups.push([left,right])));
        }
      }else{
        for(const k of markets)for(let i=1;i<frames.length;i++){
          groups.push([{k,tf:frames[kind==='anchored intervals'?0:i-1]},{k,tf:frames[i]}]);
        }
      }
      if(restore)groups.push(structuredClone(old.panels));
      if(groups.length>16)return fail('This would need '+groups.length+' views. Use fewer intervals or markets to fit 16 views.');
      const steps=groups.map(list=>({do:'charts',market:list[0].k,list}));
      return setupPreview({action:'preview',tour:{source:structuredClone(old.panels),restore},steps},env);
    }
    if(['audit','complete','missing','reference','tour'].includes(request.action)){
      const markets=[...new Set(old.panels.map(p=>p.k))],frames=[...new Set(old.panels.map(p=>p.tf))];
      const matrix=markets.flatMap(k=>frames.map(tf=>({k,tf})));
      const missing=matrix.filter(p=>!old.panels.some(q=>p.k===q.k&&p.tf===q.tf));
      if(request.action==='audit')return {ok:true,go:null,text:markets.length+' markets × '+frames.length+' intervals • '+old.panels.length+' of '+matrix.length+' pairs present.\n'+
        (missing.length?'Missing: '+missing.map(p=>name(p.k)+' '+p.tf).join(', '):'Grid complete.')+(matrix.length>4?'\nThe complete grid exceeds four panels.':'')};
      if(request.action==='tour'){
        const byMarket=request.group==='market',source=request.subset==='missing'?missing:matrix;
        if(!source.length)return fail('No missing combinations to review.');
        const groups=(byMarket?markets:frames).map(value=>source.filter(p=>(byMarket?p.k:p.tf)===value)).filter(group=>group.length);
        if(request.restore)groups.push(old.panels);
        const steps=groups.map(list=>list.length===1?{do:'chart',market:list[0].k,frame:list[0].tf}:{do:'charts',market:list[0].k,list});
        return setupPreview({action:'preview',tour:{source:structuredClone(old.panels),restore:request.restore},steps},env);
      }
      let list;
      if(request.action==='reference'){
        const p=old.panels[request.ids[0]];
        if(!p||markets.length<2)return fail('Choose a current panel in a multi-market comparison.');
        list=markets.map(k=>({k,tf:p.tf}));
      }else{
        if(!missing.length)return fail('This comparison already contains all pairs.');
        list=request.action==='complete'?[...old.panels,...missing]:missing;
      }
      if(list.length>4)return fail('That selection exceeds four panels. Choose a reference interval or fewer markets.');
      const first=list[0];
      return setupPreview({action:'preview',steps:[list.length===1?{do:'chart',market:first.k,frame:first.tf}:{do:'charts',market:first.k,list}]},env);
    }
    const rows=request.ids.map(i=>old.panels[i]);
    if(!rows.length||rows.some(r=>!r)||new Set(rows).size!==rows.length)return fail('Choose distinct panel numbers from this comparison.');
    if(request.action==='replay'){
      const start=replayPlan(request.when,true);
      if(start.do!=='replay')return fail('Choose one supported date for these replays.');
      const steps=rows.flatMap((p,i)=>[...(i?[{do:'replay',off:true}]:[]),{...start,market:p.k,frame:p.tf}]);
      const preview={action:'preview',historyBound:true,steps};
      HISTORY_SOURCES.set(preview,()=>env.now()>=old.at&&env.now()-old.at<600000&&new Date(env.now()).toDateString()===new Date(old.at).toDateString());
      return setupPreview(preview,env);
    }
    if(request.action==='alerts')return setupPreview({action:'alertLevels',market:rows[0].k,frame:rows[0].tf},env);
    if(request.action==='markets'||request.action==='intervals'){
      const markets=request.action==='markets',source=rows[0];
      const values=request.values.split(/, *(?:and )?| and /).map(v=>markets?symbol(v):frame(v));
      if(values.length<2||values.length>4||values.some(v=>!v)||new Set(values).size!==values.length)
        return fail('Choose two to four distinct supported '+request.action+'.');
      const list=values.map(v=>markets?{k:v,tf:source.tf}:{k:source.k,tf:v});
      return setupPreview({action:'preview',steps:[{do:'charts',market:list[0].k,list}]},env);
    }
    if(request.action==='read'){
      if(!['news','price','trend','levels'].includes(request.intent))return fail('Choose a supported reading.');
      return run([...new Set(rows.map(p=>p.k))].map(market=>({do:'ask',market,requiresChart:true,ask:{intent:request.intent,market,...(request.intent==='news'?{period:'today',key:null}:{})}})),env);
    }
    if(request.action==='prep')return prepareDraft({action:'preview',body:rows.map(p=>p.k+' '+p.tf).join(' and ')},env);
    const steps=[rows.length===1?{do:'chart',market:rows[0].k,frame:rows[0].tf}:{do:'charts',market:rows[0].k,list:rows}];
    if(request.studies){
      const list=indsIn(request.studies);
      if(!list||list.length>8||invalidPeriod({do:'ind',list}))return fail('Choose up to eight supported indicators.');
      steps.push({do:'ind',list});
    }
    return setupPreview({action:'preview',steps},env);
  }
  function reuseSetup(env,target,studies){
    const old=RECENT_SETUP.get(env),now=env.now(),dest=chartTarget(target);
    const fail=text=>({ok:false,text,go:null});
    if(!old||now<old.at||now-old.at>=600000){
      RECENT_SETUP.delete(env);
      return fail('Start with a successful chart setup that names a market and interval. It stays available on this page for ten minutes.');
    }
    const grid=!dest&&comparisonGrid('compare '+target);
    if(!dest?.market&&!dest?.frame&&grid?.do!=='charts')return fail('Specify one market or interval, or a comparison with explicit intervals.');
    const extras=studies?old.extras.filter(s=>s.do==='ind'):old.extras;
    if(studies&&!extras.length)return fail('The last setup had no studies to copy.');
    const panels=grid?.list||old.panels.map(p=>({k:dest.market||p.k,tf:dest.frame||p.tf}));
    if(dest?.market&&new Set(old.panels.map(p=>p.k)).size>1)return fail('This comparison has multiple markets. Choose a shared interval or start a new comparison.');
    if(new Set(panels.map(p=>p.k+':'+p.tf)).size<panels.length)return fail('That change would duplicate panels. Choose a new comparison.');
    const market=panels[0].k;
    const base=panels.length===1?{do:'chart',market,frame:panels[0].tf}:{do:'charts',market,list:panels};
    const result=setupPreview({action:'preview',steps:[base,...extras]},env);
    if(result.ok&&old.omitted){
      result.text+='\nI left out fixed prices and layout saves.';
      PREVIEWS.get(env).text=result.text;
    }
    return result;
  }
  const studyLabel=t=>t.t.toUpperCase()+(t.n?' '+t.n:'');
  function setupLine(s){
    const panel=(k,f)=>[k?name(k):'current market',f].filter(Boolean).join(' ');
    const target=s.market||s.frame?' on '+panel(s.market,s.frame):'';
    switch(s.do){
      case 'go':return 'Leave X Charts for '+PLACES[s.to][1];
      case 'chart':return 'Open '+panel(s.market,s.frame);
      case 'charts':return 'Compare '+s.list.map(t=>panel(t.k,t.tf)).join(' / ');
      case 'layout':return (s.save?'Save layout ':'Load layout ')+s.name;
      case 'ind':case 'unind':return (s.do==='ind'?'Add ':'Remove ')+(s.list?s.list.map(studyLabel).join(', '):'all indicators')+target;
      case 'level':return 'Draw level '+s.price+target;
      case 'mark':return 'Mark '+({day:'previous day',week:'previous week',both:'previous day and week'}[s.what])+target;
      case 'unmark':return 'Remove marks';
      case 'tool':return (s.on?'Enable ':'Disable ')+({traps:'Trap Spotter',ghost:'Ghost',mood:'Mood Light',odds:'Honest Odds'})[s.k];
      case 'sight':return s.k==='zoom'?(s.on?'Zoom in':'Zoom out'):s.k==='fit'?'Fit chart':(s.on?'Show structure':'Hide structure');
      case 'replay':return s.off?'Exit replay':'Replay from '+(s.date||(!s.days?'today':s.days===1?'yesterday':s.days+' days ago'))+target;
    }
  }
  const studyRead=/^(show missing study periods|show study period coverage|show study period gaps|compare pending (ema|sma|wma|hma|atr|rsi) and (ema|sma|wma|hma|atr|rsi) periods|show study lookback times|find closest study periods)(?: in step ([1-9]\d?))?$/;
  function inspectStudyStep(steps,mode){
    const [,op,left,right,position]=studyRead.exec(mode);
    const fail=text=>({ok:false,go:null,text:text+' Preview unchanged.'});
    const options=steps.filter(s=>s.do==='ind');
    if(!position&&options.length>1)return fail('Choose an indicator addition by ending with “in step N”.');
    const step=position?steps[Number(position)-1]:options[0];
    if(step?.do!=='ind'||!step.list?.length||step.list.some(v=>!safeStudyLabel(v)||!Number.isInteger(v.n)||!/^(ema|sma|wma|hma|atr|rsi)$/.test(v.t)))return fail('Choose a step adding studies with explicit periods.');
    const list=step.list,types=[...new Set(list.map(v=>v.t))];
    const periods=[...new Set(list.map(v=>v.n))].sort((a,b)=>a-b);
    const has=(t,n)=>list.some(v=>v.t===t&&v.n===n);
    const show=items=>items.join(', ')||'none';
    let rows=[];
    if(op==='show missing study periods'){
      rows=types.map(t=>t.toUpperCase()+' missing • '+show(periods.filter(n=>!has(t,n))));
      const total=types.length*periods.length;
      rows.push('Complete grid • '+total+' studies'+(total>8?' (exceeds limit of 8)':''));
    }else if(op==='show study period coverage'){
      rows=periods.map(n=>n+' • '+show(types.filter(t=>has(t,n)).map(t=>t.toUpperCase())));
    }else if(op==='show study period gaps'){
      for(const t of types){
        const ns=periods.filter(n=>has(t,n));
        rows.push(t.toUpperCase()+' • '+show(ns.slice(1).map((n,i)=>ns[i]+' to '+n+' (+'+(n-ns[i])+')')));
      }
    }else if(left){
      if(left===right||!types.includes(left)||!types.includes(right))return fail('Choose two different families present in that step.');
      rows=['Shared • '+show(periods.filter(n=>has(left,n)&&has(right,n)))];
      for(const [a,b] of [[left,right],[right,left]])rows.push(a.toUpperCase()+' only • '+show(periods.filter(n=>has(a,n)&&!has(b,n))));
    }else if(op==='show study lookback times'){
      const minutes={'1m':1,'5m':5,'15m':15,'30m':30,'1h':60,'4h':240}[step.frame];
      if(!minutes)return fail('Include an explicit intraday interval on the study step.');
      rows=list.map(v=>safeStudyLabel(v)+' • '+v.n*minutes+' min');
      rows.push('Nominal bar durations only. Session gaps and indicator warmup are excluded.');
    }else{
      if(periods.length<2)return fail('Choose two or more distinct periods.');
      const gaps=periods.slice(1).map((n,i)=>n-periods[i]),min=Math.min(...gaps);
      gaps.forEach((g,i)=>{if(g===min)rows.push(periods[i]+' and '+periods[i+1]+' • '+g+' bars apart');});
    }
    return {ok:true,go:null,text:'Pending step '+(steps.indexOf(step)+1)+'\n'+rows.join('\n')};
  }
  const levelGate=/^apply levels if (count is \d+|minimum gap is at least [\d.]+|aligned to [\d.]+|between [\d.]+ and [\d.]+|symmetric around [\d.]+|bracketing [\d.]+)$/;
  function checkLevelGate(units,command){
    const sorted=units.slice().sort((a,b)=>a===b?0:a<b?-1:1);
    const [a,b]=command.match(/[\d.]+/g).map(priceUnits);
    if(!a||new Set(units).size!==units.length)return {error:'Use distinct levels and a positive condition.'};
    const condition=levelGate.exec(command)[1];
    let pass=false;
    if(condition.startsWith('count'))pass=a===BigInt(units.length)*PRICE_SCALE;
    else if(condition.startsWith('minimum'))pass=sorted.length>1&&sorted.slice(1).every((p,i)=>p-sorted[i]>=a);
    else if(condition.startsWith('aligned'))pass=units.every(p=>p%a===0n);
    else if(condition.startsWith('between'))pass=b&&sorted[0]>=a&&sorted.at(-1)<=b;
    else if(condition.startsWith('symmetric'))pass=sorted.length>1&&units.every(p=>units.includes(2n*a-p));
    else if(condition.startsWith('bracketing'))pass=sorted[0]<a&&sorted.at(-1)>a;
    return pass?{passed:true}:{error:'Pending levels failed the condition “'+condition+'”.'};
  }
  const levelInspection=/^(?:show widest pending level gap|find common pending level spacing|count pending gaps in ticks of [\d.]+|group pending levels within [\d.]+|check pending level symmetry around [\d.]+|show pending level neighbors of [\d.]+|show pending level gaps|check pending levels against tick [\d.]+|preview level snap to [\d.]+|measure pending levels from [\d.]+)$/;
  function inspectPrices(units,command){
    const format=n=>{
      const v=n<0n?-n:n;
      return (n<0n?'-':'')+(v/PRICE_SCALE)+('.'+String(v%PRICE_SCALE).padStart(8,'0')).replace(/0+$/,'').replace(/\.$/,'');
    };
    const lines=[];
    const sorted=units.slice().sort((a,b)=>a<b?-1:a>b?1:0);
    const gaps=sorted.slice(1).map((p,i)=>p-sorted[i]);
    if(command==='show widest pending level gap'||command==='find common pending level spacing'){
      if(!gaps.length||gaps.includes(0n))return {error:'Choose two or more distinct pending levels.'};
      if(command.startsWith('find')){
        const gcd=(a,b)=>{while(b)[a,b]=[b,a%b];return a;};
        lines.push('Largest common spacing • '+format(gaps.reduce(gcd))+' from '+format(sorted[0])+'. This is not a verified tick size.');
      }else{
        const max=gaps.reduce((a,b)=>a>b?a:b);
        gaps.forEach((g,i)=>{if(g===max)lines.push(format(sorted[i])+' → '+format(sorted[i+1])+' • '+format(g));});
      }
    }else if(command==='show pending level gaps'){
      if(units.length<2)return {error:'Choose at least two pending levels.'};
      sorted.slice(1).forEach((p,i)=>lines.push(format(sorted[i])+' → '+format(p)+' • '+format(p-sorted[i])));
    }else{
      const n=priceUnits(command.split(' ').at(-1));
      if(!n||n>BigInt(Number.MAX_SAFE_INTEGER))return {error:'Give one positive value with up to eight decimal places.'};
      if(command.startsWith('count pending gaps')){
        if(!gaps.length)return {error:'Choose at least two pending levels.'};
        gaps.forEach((g,i)=>lines.push(format(sorted[i])+' → '+format(sorted[i+1])+' • '+(g/n)+' whole ticks • remainder '+format(g%n)));
      }else if(command.startsWith('group pending levels')){
        const clusters=[];
        for(const price of sorted){
          if(!clusters.length||price-clusters.at(-1)[0]>n)clusters.push([]);
          clusters.at(-1).push(price);
        }
        clusters.forEach((row,i)=>lines.push('Group '+(i+1)+' • '+row.map(format).join(', ')));
      }else if(command.startsWith('check pending level symmetry')){
        for(const price of sorted){
          const mirror=2n*n-price;
          if(price===n)lines.push(format(n)+' • center');
          else if(!units.includes(mirror))lines.push(format(price)+' • '+(mirror>0n?'missing counterpart '+format(mirror):'no positive counterpart'));
          else if(price<n)lines.push(format(price)+' ↔ '+format(mirror));
        }
      }else if(command.startsWith('show pending level neighbors')){
        const lower=sorted.findLast(p=>p<n),upper=sorted.find(p=>p>n);
        if(sorted.includes(n))lines.push('At reference • '+format(n));
        lines.push('Nearest below • '+(lower?format(lower):'none'),'Nearest above • '+(upper?format(upper):'none'));
      }else if(command.startsWith('measure')){
        for(const p of units)lines.push(format(p)+' • '+(p>n?'+':'')+format(p-n));
      }else if(command.startsWith('check')){
        const off=units.filter(p=>p%n);
        lines.push(off.length?'Off tick • '+off.map(format).join(', '):'All prices align with this tick.');
      }else{
        const snapped=units.map(p=>(p+n/2n)/n*n);
        units.forEach((p,i)=>lines.push(format(p)+' → '+format(snapped[i])));
        if(new Set(snapped).size!==units.length)lines.push('Collision • multiple levels round to the same price.');
        if(preciseLevels(snapped,null).do==='annotationIssue')lines.push('Invalid price after rounding.');
      }
    }
    return {text:lines.join('\n')+'\nPending levels unchanged.'};
  }
  function revisePrices(steps,command){
    const group=steps.filter(s=>s.do==='level'),start=steps.indexOf(group[0]);
    const invalid={error:'Check the requested prices and spacing. Use distinct positive levels with up to eight decimal places.'};
    if(!group.length||group.some((s,i)=>s.fromAlert||steps[start+i]!==s||i>0&&(s.market||s.frame)))
      return {error:'Choose a single uninterrupted group of manually specified levels.'};
    let units=group.map(s=>priceUnits(s.price>0&&s.price<1e-6&&Number(s.price.toFixed(8))===s.price?s.price.toFixed(8):String(s.price)));
    if(units.some(v=>!v))return invalid;
    if(levelGate.test(command))return checkLevelGate(units,command);
    if(levelInspection.test(command))return inspectPrices(units,command);
    let m;
    if((m=/^(complete level symmetry|keep level pairs) around ([\d.]+)$/.exec(command))){
      const center=priceUnits(m[2]);if(!center)return invalid;
      const mirror=p=>2n*center-p;
      if(m[1]==='keep level pairs')units=units.filter(p=>p!==center&&units.includes(mirror(p)));
      else units=units.concat(units.map(mirror).filter(p=>!units.includes(p)));
    }else if(command==='bisect largest gap'){
      const sorted=units.slice().sort((a,b)=>a<b?-1:1);
      const gaps=sorted.slice(1).map((p,i)=>p-sorted[i]);
      const largest=gaps.reduce((a,b)=>a>b?a:b,0n);
      if(!largest||largest%2n||gaps.indexOf(largest)!==gaps.lastIndexOf(largest))return invalid;
      sorted.splice(gaps.indexOf(largest)+1,0,sorted[gaps.indexOf(largest)]+largest/2n);
      units=sorted;
    }else if((m=/^(merge levels within|space levels at least) ([\d.]+)$/.exec(command))){
      const gap=priceUnits(m[2]);if(!gap)return invalid;
      const out=[];
      for(const p of units.sort((a,b)=>a<b?-1:1)){
        if(!out.length)out.push(p);
        else if(m[1]==='merge levels within'){
          if(p-out.at(-1)>gap)out.push(p);
        }else out.push(p<out.at(-1)+gap?out.at(-1)+gap:p);
      }
      units=out;
    }else if((m=/^round levels (up|down) to ([\d.]+)$/.exec(command))){
      const tick=priceUnits(m[2]);if(!tick)return invalid;
      units=units.map(p=>(p+(m[1]==='up'?tick-1n:0n))/tick*tick);
    }else if((m=/^scale levels around ([\d.]+) by ([\d.]+)x$/.exec(command))){
      const pivot=priceUnits(m[1]),factor=priceUnits(m[2]);
      if(!pivot||!factor||units.some(p=>(p-pivot)*factor%PRICE_SCALE))return invalid;
      units=units.map(p=>pivot+(p-pivot)*factor/PRICE_SCALE);
    }else if((m=/^fit levels between ([\d.]+) and ([\d.]+)$/.exec(command))){
      const low=priceUnits(m[1]),high=priceUnits(m[2]);
      const min=units.reduce((a,b)=>a<b?a:b),max=units.reduce((a,b)=>a>b?a:b);
      if(!low||!high||low>=high||min===max||units.some(p=>(p-min)*(high-low)%(max-min)))return invalid;
      units=units.map(p=>low+(p-min)*(high-low)/(max-min));
    }else if((m=/^fill level gaps every ([\d.]+)$/.exec(command))){
      const gap=priceUnits(m[1]);
      if(!gap||units.length<2)return invalid;
      const step=units[0]<units[1]?gap:-gap,out=[units[0]];
      for(const price of units.slice(1)){
        const span=price-out.at(-1);
        if(span%step||span/step<=0n||span/step>BigInt(16-out.length))return invalid;
        while(out.at(-1)!==price)out.push(out.at(-1)+step);
      }
      units=out;
    }else if((m=/^bracket levels around ([\d.]+)$/.exec(command))){
      const pivot=priceUnits(m[1]);
      if(!pivot)return invalid;
      const below=units.filter(p=>p<pivot),above=units.filter(p=>p>pivot);
      if(!below.length||!above.length)return invalid;
      units=[below.reduce((a,b)=>a>b?a:b),above.reduce((a,b)=>a<b?a:b)];
    }else if((m=/^subdivide levels into (\d+) intervals$/.exec(command))){
      const n=Number(m[1]),out=[units[0]];
      if(n<2||units.length<2||(units.length-1)*n>15)return invalid;
      for(let i=1;i<units.length;i++){
        const gap=units[i]-units[i-1];
        if(gap%BigInt(n))return invalid;
        for(let j=1;j<=n;j++)out.push(units[i-1]+gap*BigInt(j)/BigInt(n));
      }
      units=out;
    }else if((m=/^extend levels (above|below|both ways) by (\d+)$/.exec(command))){
      const n=Number(m[2]),gap=units[1]!==undefined?units[1]-units[0]:0n;
      if(!gap||n<1||units.length+n*(m[1]==='both ways'?2:1)>16||units.some((p,i)=>i&&p-units[i-1]!==gap))return invalid;
      for(let i=0;i<n;i++){
        if(m[1]!== (gap>0n?'below':'above'))units.push(units.at(-1)+gap);
        if(m[1]!== (gap>0n?'above':'below'))units.unshift(units[0]-gap);
      }
    }else if((m=/^mirror levels around ([\d.]+)$/.exec(command))){
      const center=priceUnits(m[1]);if(!center)return invalid;
      units=units.map(p=>2n*center-p);
    }else if((m=/^snap levels to ([\d.]+)$/.exec(command))){
      const tick=priceUnits(m[1]);if(!tick)return invalid;
      units=units.map(p=>(p+tick/2n)/tick*tick);
    }else if((m=/^keep nearest (\d+) levels to ([\d.]+)$/.exec(command))){
      const n=Number(m[1]),ref=priceUnits(m[2]);
      if(!ref||n<1||n>=units.length)return invalid;
      const distance=p=>p>ref?p-ref:ref-p;
      units.sort((a,b)=>distance(a)===distance(b)?0:distance(a)<distance(b)?-1:1);
      units=units.slice(0,n);
    }else if((m=/^shift levels (up|down) by ([\d.]+)(%)?$/.exec(command))){
      const amount=priceUnits(m[2]),sign=m[1]==='up'?1n:-1n;
      if(!amount)return invalid;
      if(m[3]&&units.some(p=>p*amount%(100n*PRICE_SCALE)))return invalid;
      units=units.map(p=>p+sign*(m[3]?p*amount/(100n*PRICE_SCALE):amount));
    }else if((m=/^change level ([\d.]+) to ([\d.]+)$/.exec(command))){
      const old=priceUnits(m[1]),value=priceUnits(m[2]);
      if(!value||units.filter(x=>x===old).length!==1)return invalid;
      units[units.indexOf(old)]=value;
    }else if((m=/^keep levels between ([\d.]+) and ([\d.]+)$/.exec(command))){
      const low=priceUnits(m[1]),high=priceUnits(m[2]);
      if(!low||!high||low>high)return invalid;
      units=units.filter(p=>p>=low&&p<=high);
    }else if((m=/^sort levels (ascending|descending)$/.exec(command))){
      const direction=m[1]==='ascending'?1:-1;
      units.sort((a,b)=>a===b?0:a>b?direction:-direction);
    }else return invalid;
    if(!units.length||new Set(units).size!==units.length)return invalid;
    const result=preciseLevels(units,null);
    if(result.do==='annotationIssue')return invalid;
    const prices=result.prices||[result.price],updated=steps.slice();
    if(prices.length>group.length)updated.splice(start,group.length,{...group[0],do:'levels',prices});
    else updated.splice(start,group.length,...prices.map((price,i)=>({...group[i],price})));
    return {steps:updated};
  }
  function replayGrid(groups){
    const dates=new Map(),pairs=new Map(),seen=new Set();
    for(const group of groups){
      const s=group[0],key=s.market+':'+s.frame;
      dates.set(s.date,s);
      if(!pairs.has(key))pairs.set(key,group);
      seen.add(s.date+':'+key);
    }
    const missing=s=>[...pairs].filter(([key])=>!seen.has(s.date+':'+key)).map(([,g])=>g);
    return {dates,pairs,missing};
  }
  const replayHistoryEdit=/^(?:copy last replay studies to next|restore last replay studies per chart|finish last replay date first|prioritize least sampled replay charts|skip visited replay markets by date|add last chart to next replay date)$/i;
  const replayStudyEdit=/^(?:group replays by study set|keep replays containing (?:ema|sma|wma|hma|rsi|atr) [1-9]\d{0,2}|fill missing replay (?:ema|sma|wma|hma|rsi|atr) [1-9]\d{0,2}|replace replay (?:ema|sma|wma|hma|rsi|atr) [1-9]\d{0,2} with (?:ema|sma|wma|hma|rsi|atr) [1-9]\d{0,2}|set replay (?:ema|sma|wma|hma|rsi|atr) span to [1-9]\d{0,5} minutes)$/i;
  const replayCalendarEdit=/^(?:keep incomplete replay dates|rank replay dates by coverage|keep replay dates covering at least \d+ charts|keep replay charts with at least \d+ dates|keep widest replay gap per chart|keep monthly replay nearest day \d+|anchor first replay to \d{4}-\d\d-\d\d|keep replay neighbors around \d{4}-\d\d-\d\d|keep last replay per chart per (?:week|month)|match replay studies by date to chart [1-4]|keep replays on weekday of \d{4}-\d\d-\d\d|roll weekend replays (?:backward|forward)|give replays \d+ weekdays? lead time|match earliest replay studies per chart|keep nearest replay per chart to \d{4}-\d\d-\d\d|interleave replays by chart|keep replay endpoints per chart|keep replays on (?:monday|tuesday|wednesday|thursday|friday|saturday|sunday|weekdays|weekends)|space replays at least \d+ days? apart)$/i;
  function replaySeries(steps){
      const exitFirst=steps[0]?.do==='replay'&&steps[0].off;
      if(exitFirst)steps=steps.slice(1);
      const groups=[];
      let start=true;
      for(const s of steps){
        if(start){
          if(s.do!=='replay'||s.off||!s.market||!s.frame||!Number.isInteger(s.days))return null;
          groups.push([s]);start=false;
        }else if(s.do==='ind'&&!s.market&&!s.frame&&!s.fromAlert&&!s.continuation)groups.at(-1).push(s);
        else if(s.do==='replay'&&s.off)start=true;
        else return null;
      }
      if(!groups.length)return null;
      return {groups,exitFirst,exitLast:start};
  }
  const replayExitEdit=/^(?:exit replay before saving layouts|omit replay layout saves|insert missing replay exits|remove consecutive replay exits|exit after final replay)$/i;
  function replaySwitch(s){
    return s.do==='chart'||s.do==='charts'||s.do==='layout'&&!s.save||
      s.do!=='replay'&&ONCHART.test(s.do)&&!!(s.market||s.frame);
  }
  const studyGridGate=/^apply studies if (sets match|nominal lookbacks match|every chart includes (?:ema|sma|wma|hma|atr|rsi) [1-9]\d{0,2}|at most [1-9]\d? additions total|at most [1-8] per chart|all charts use (?:1m|5m|15m|30m|1h|4h))$/;
  function checkStudyGrid(steps,labels,condition){
    const sameSets=sets=>sets.every(set=>same([...set].sort(),[...sets[0]].sort()));
    const minutes={'1m':1,'5m':5,'15m':15,'30m':30,'1h':60,'4h':240};
    let pass=false;
    if(condition==='sets match')pass=sameSets(labels);
    else if(condition==='nominal lookbacks match'){
      pass=steps.every(s=>minutes[s.frame])&&sameSets(steps.map(s=>s.list.map(v=>v.t+':'+v.n*minutes[s.frame])));
    }else if(condition.startsWith('every chart includes ')){
      const target=condition.slice('every chart includes '.length).toUpperCase();
      pass=labels.every(list=>list.includes(target));
    }else if(condition.startsWith('all charts use '))pass=steps.every(s=>s.frame===condition.split(' ').at(-1));
    else if(condition.startsWith('at most ')){
      const limit=Number(condition.split(' ')[2]);
      pass=condition.endsWith('total')?labels.flat().length<=limit:labels.every(list=>list.length<=limit);
    }
    return pass?{passed:true}:{error:'Pending additions failed the condition “'+condition+'”.'};
  }
  const studyGridRead=/^(?:audit study coverage across charts|find study outliers across charts)$/;
  const studyGridEdit=/^(?:keep common studies across charts|use majority studies across charts|fill missing studies across charts|align all lookbacks to step ([1-9]\d?))$/i;
  function alignStudyGrid(steps,command){
    if(steps.length<2||new Set(steps.map(s=>s.market+'/'+s.frame)).size!==steps.length||
      steps.some(s=>s.do!=='ind'||!s.market||!s.frame||!s.list?.length||s.list.some(v=>!safeStudyLabel(v)||!Number.isInteger(v.n)||!/^(ema|sma|wma|hma|atr|rsi)$/.test(v.t))))
      return {error:'Preview additions with explicit periods on at least two distinct market and interval pairs. Use one step per chart.'};
    const labels=steps.map(s=>s.list.map(safeStudyLabel)),all=new Map();
    if(studyGridGate.test(command))return checkStudyGrid(steps,labels,studyGridGate.exec(command)[1]);
    for(const s of steps)for(const v of s.list)all.set(safeStudyLabel(v),v);
    const coverage=label=>labels.flatMap((list,i)=>list.includes(label)?[i+1]:[]);
    if(command==='audit study coverage across charts')
      return {text:[...all.keys()].map(label=>label+' • steps '+coverage(label).join(', ')).join('\n')};
    if(command==='find study outliers across charts'){
      const keys=labels.map(list=>list.slice().sort().join('|'));
      const majority=keys.find(k=>keys.filter(x=>x===k).length>steps.length/2);
      if(!majority)return {text:'No indicator set has a strict majority.'};
      const reference=labels[keys.indexOf(majority)];
      const minus=(a,b)=>a.filter(x=>!b.includes(x)).join(', ')||'none';
      const rows=labels.flatMap((list,i)=>keys[i]===majority?[]:['Step '+(i+1)+' • missing '+minus(reference,list)+' • extra '+minus(list,reference)]);
      return {text:rows.join('\n')||'All indicator sets match.'};
    }
    const anchor=Number(studyGridEdit.exec(command)[1]);
    if(anchor){
      const base=steps[anchor-1],minutes={'1m':1,'5m':5,'15m':15,'30m':30,'1h':60,'4h':240};
      if(!base||steps.some(s=>!minutes[s.frame]))return {error:'Choose an existing step and supported intraday intervals.'};
      for(const [i,s] of steps.entries()){
        s.list=base.list.map(v=>({...v,n:v.n*minutes[base.frame]/minutes[s.frame]}));
        if(!s.list.every(safeStudyLabel))return {error:'Step '+(i+1)+' needs a fractional or oversized period. No charts changed.'};
      }
    }else{
      const threshold=command.startsWith('keep')?steps.length:command.startsWith('use')?Math.floor(steps.length/2)+1:1;
      const wanted=[...all.keys()].filter(k=>coverage(k).length>=threshold);
      if(!wanted.length||wanted.length>8)return {error:'The shared setup must contain one to eight studies.'};
      for(const [i,s] of steps.entries()){
        s.list=s.list.filter(v=>wanted.includes(safeStudyLabel(v))).concat(wanted.filter(k=>!labels[i].includes(k)).map(k=>({...all.get(k)})));
      }
    }
    if(same(labels,steps.map(s=>s.list.map(safeStudyLabel))))return {error:'The pending charts already match that request.'};
    return {steps};
  }
  const studyComparisonRead=/^(compare studies|compare nominal lookbacks|preview lookback conversion) from step ([1-9]\d?) to step ([1-9]\d?)$/;
  const studyTransfer=/^(add missing equivalent lookbacks|keep equivalent lookbacks|exclude equivalent lookbacks|copy studies|add missing studies|copy equivalent lookbacks|keep matching studies|exclude matching studies|swap studies) from step ([1-9]\d?) to step ([1-9]\d?)$/i;
  function transferStudies(steps,match){
    const [,op,a,b]=match,from=steps[Number(a)-1],to=steps[Number(b)-1];
    if(a===b||steps.some(s=>s.do!=='ind'||!s.market||!s.frame)||!from||!to||
      [from,to].some(s=>!s.list?.length||s.list.some(v=>!safeStudyLabel(v)||!Number.isInteger(v.n)||!/^(ema|sma|wma|hma|atr|rsi)$/.test(v.t))))
      return {error:'Choose two different additions with explicit periods in a studies-only preview. Name the market and interval on each step.'};
    const original=to.list;
    const contains=(list,v)=>list.some(x=>x.t===v.t&&x.n===v.n);
    const minutes={'1m':1,'5m':5,'15m':15,'30m':30,'1h':60,'4h':240};
    const timed=op.includes('lookback');
    if(timed&&(!minutes[from.frame]||!minutes[to.frame]||from.frame===to.frame))return {error:'Choose two different supported intraday intervals.'};
    const converted=timed?from.list.map(v=>({...v,n:v.n*minutes[from.frame]/minutes[to.frame]})):from.list;
    if(op==='preview lookback conversion'){
      const rows=converted.map((v,i)=>safeStudyLabel(from.list[i])+' → '+(safeStudyLabel(v)||(v.n>999?'above 999':'fractional period')));
      return {text:'Nominal conversion • '+from.frame+' to '+to.frame+'\n'+rows.join('\n')};
    }
    if(timed&&!converted.every(safeStudyLabel))return {error:'Converted periods must be whole numbers from 1 to 999.'};
    if(op.startsWith('compare ')){
      const labels=list=>list.map(safeStudyLabel).join(', ')||'none';
      return {text:(timed?'Nominal equivalents in '+to.frame:'Exact periods')+'\nShared • '+labels(converted.filter(v=>contains(original,v)))+
        '\nMissing from step '+b+' • '+labels(converted.filter(v=>!contains(original,v)))+
        '\nOnly in step '+b+' • '+labels(original.filter(v=>!contains(converted,v)))};
    }
    if(op==='copy studies')to.list=structuredClone(from.list);
    else if(op==='swap studies')[from.list,to.list]=[to.list,from.list];
    else if(op.startsWith('add missing '))to.list=original.concat(structuredClone(converted.filter(v=>!contains(original,v))));
    else if(op==='copy equivalent lookbacks')to.list=converted;
    else to.list=original.filter(v=>contains(converted,v)===op.startsWith('keep '));
    if(!to.list.length||to.list.length>8||same(original,to.list))return {error:'The destination must change and retain one to eight studies.'};
    return {steps};
  }
  function reviseSequence(source,command,completed=[]){
    const invalid={error:'Check the step numbers and keep edits within one chart. No eligible change found.'};
    const fixed=s=>s.market||s.frame||s.fromAlert||s.continuation||['chart','charts','go','layout','replay'].includes(s.do);
    let steps=structuredClone(source),m;
    if(studyGridEdit.test(command))return alignStudyGrid(steps,command);
    if((m=studyTransfer.exec(command)))return transferStudies(steps,m);
    if(replayExitEdit.test(command)){
      if(!completed)return {error:'Earlier replay steps unavailable.'};
      const prior=completed.findLast(s=>s.do==='replay');
      let active=!!prior&&!prior.off,last=completed.at(-1);
      const revised=[];
      for(const s of steps){
        if(command==='remove consecutive replay exits'&&s.do==='replay'&&s.off&&last?.do==='replay'&&last.off)continue;
        if(active&&s.do==='layout'&&s.save){
          if(command==='omit replay layout saves'){
            if(steps.slice(steps.indexOf(s)+1).some(x=>x.do==='layout'&&!x.save&&x.name.toLowerCase()===s.name.toLowerCase()))return {error:'A later layout load may depend on that save.'};
            continue;
          }
          if(command==='exit replay before saving layouts'){
            revised.push({do:'replay',off:true});active=false;
          }
        }
        const boundary=replaySwitch(s)||s.do==='go'||s.do==='replay'&&!s.off;
        if(command==='insert missing replay exits'&&active&&boundary){
          revised.push({do:'replay',off:true});active=false;
        }
        if(s.do==='replay')active=!s.off;
        last=s;revised.push(s);
      }
      if(command==='exit after final replay'&&active){
        if(steps.some(s=>s.do==='go'))return {error:'Insert missing replay exits before leaving the page.'};
        revised.push({do:'replay',off:true});
      }
      if(!revised.length||revised.length>16||same(revised,source))return {error:'No applicable exit edit within the 16-step limit.'};
      return {steps:revised};
    }
    if((m=/^move step (\d+) (before|after) step (\d+)$/.exec(command))){
      const a=m[1]-1,b=m[3]-1;
      if(!steps[a]||!steps[b]||a===b||steps.slice(Math.min(a,b),Math.max(a,b)+1).some(fixed))return invalid;
      const target=steps[b],item=steps.splice(a,1)[0];
      steps.splice(steps.indexOf(target)+(m[2]==='after'?1:0),0,item);
    }else if((m=/^remove steps (\d+) through (\d+)$/.exec(command))){
      const a=m[1]-1,b=m[2]-1;
      if(!steps[a]||!steps[b]||a>=b)return invalid;
      const cut=steps.splice(a,b-a+1),next=steps[a];
      if(next?.continuation){
        const {continuation,...line}=next;
        steps[a]={...line,...continuation};
      }else if(next&&next.do!=='go'&&!next.market&&!['chart','charts'].includes(next.do)&&!(next.do==='layout'&&!next.save)&&cut.some(s=>s.market||s.frame||['chart','charts','replay'].includes(s.do)||s.do==='layout'&&!s.save))return invalid;
    }else if(command==='deduplicate marks'){
      const seen=new Set();
      steps=steps.filter(s=>{
        if(fixed(s)||s.do==='unmark')seen.clear();
        if(s.do!=='mark')return true;
        const fresh=(s.what==='both'?['day','week']:[s.what]).filter(period=>!seen.has(period));
        if(!fresh.length)return false;
        fresh.forEach(period=>seen.add(period));
        if(fresh.length===1)s.what=fresh[0];
        return true;
      });
    }else if(command==='remove repeated switch settings'){
      const seen=new Map();
      steps=steps.filter(s=>{
        if(fixed(s))seen.clear();
        if(s.do!=='tool'&&!(s.do==='sight'&&s.k==='markup'))return true;
        if(seen.has(s.k)&&seen.get(s.k)===s.on)return false;
        seen.set(s.k,s.on);
        return true;
      });
    }else if((m=/^limit zoom runs to (\d+)$/.exec(command))){
      const limit=Number(m[1]);
      if(!Number.isSafeInteger(limit)||limit<1||limit>16)return invalid;
      let count=0,direction;
      steps=steps.filter(s=>{
        if(s.do!=='sight'||s.k!=='zoom'){count=0;return true;}
        if(fixed(s)||direction!==s.on)count=0;
        direction=s.on;
        return ++count<=limit;
      });
    }else if(command==='deduplicate levels'||command==='deduplicate studies'){
      const levels=command==='deduplicate levels',seen=new Set();
      steps=steps.filter(s=>{
        if(s.market||s.frame||s.fromAlert||['chart','charts','layout','replay'].includes(s.do)||
          (levels?s.do==='unmark':s.do==='unind'))seen.clear();
        if(levels&&s.do==='level'&&!s.fromAlert){
          if(seen.has(s.price))return false;
          seen.add(s.price);
        }
        if(!levels&&s.do==='ind'){
          s.list=s.list.filter(v=>{
            const key=v.t+':'+v.n;
            if(seen.has(key))return false;
            seen.add(key);return true;
          });
          return s.list.length>0;
        }
        return true;
      });
    }else if(command==='drop superseded zooms'){
      let fit=false;
      steps=steps.reverse().filter(s=>{
        if(fixed(s))fit=false;
        if(s.do==='sight'&&s.k==='fit')fit=true;
        return !(fit&&s.do==='sight'&&s.k==='zoom');
      }).reverse();
    }else if(command==='skip removals'){
      steps=steps.flatMap(s=>{
        if(s.do!=='unind'&&s.do!=='unmark')return [s];
        return s.market||s.frame?[{do:'chart',market:s.market||null,frame:s.frame||null}]:[];
      });
    }else if(command==='keep first layout saves'){
      const seen=new Set(),omitted=new Set();
      for(const s of steps){
        if(s.do!=='layout')continue;
        const key=s.name.toLowerCase();
        if(!s.save&&omitted.has(key))return {error:'A later layout load depends on a repeated save.'};
        if(!s.save)continue;
        if(seen.has(key))omitted.add(key);
        seen.add(key);
      }
      seen.clear();
      steps=steps.filter(s=>{
        if(s.do!=='layout'||!s.save)return true;
        const key=s.name.toLowerCase();
        if(seen.has(key))return false;
        seen.add(key);return true;
      });
    }else if(command==='preserve new chart marks'){
      let added=false;
      const keep=s=>{
        if(s.market||s.frame||['chart','charts','layout','replay'].includes(s.do))added=false;
        if(s.do==='mark'||s.do==='level')added=true;
        return s.do!=='unmark'||!added;
      };
      for(const s of completed||[])keep(s);
      steps=steps.filter(keep);
    }else if(command==='keep final layout saves'){
      const later=new Set();
      steps=steps.reverse().filter(s=>{
        if(s.do!=='layout')return true;
        const key=s.name.toLowerCase();
        if(!s.save){later.delete(key);return true;}
        if(later.has(key))return false;
        later.add(key);return true;
      }).reverse();
    }else if((m=/^add to each replay (.+)$/.exec(command))){
      const list=indsIn(m[1]);
      if(!list||list.length>8)return invalid;
      steps=steps.flatMap(s=>s.do==='replay'&&!s.off?[s,{do:'ind',list:structuredClone(list)}]:[s]);
    }else if(replayHistoryEdit.test(command)||replayStudyEdit.test(command)||replayCalendarEdit.test(command)||/^(?:sort replays|skip next replay|keep replays for|give replays|set replay intervals|expand replay across|add to replay |order replays |match studies to replay |unify replay studies|complete replay grid|keep shared replay dates|group replays by chart|keep latest replay per chart|keep replays between \d{4}-\d{2}-\d{2} and \d{4}-\d{2}-\d{2}|keep shared replay studies|keep unique replay studies|use majority replay studies|match (?:ema|sma|wma|hma|rsi|atr) periods to replay \d+|swap studies between replays \d+ and \d+|move studies from replay |drop \w+ from all replays|clear studies from replay )/.test(command)){
      const series=replaySeries(steps);
      if(!series)return invalid;
      const {groups,exitFirst}=series;
      const additions=g=>g.slice(1).flatMap(s=>s.list);
      const identity=v=>v.t+':'+(v.n??'default');
      const distinct=values=>[...new Map(values.map(v=>[identity(v),v])).values()];
      const setStudies=(g,list)=>g.splice(1,g.length-1,...(list.length?[{do:'ind',list:structuredClone(list)}]:[]));
      if(replayHistoryEdit.test(command)){
        const history=completed&&replaySeries(completed);
        if(!history||!replaySeries([...completed,...steps])||[...history.groups,...groups].some(([s])=>!s.date))
          return {error:'Finish a dated replay group in this series first.'};
        const past=history.groups,last=past.at(-1),ref=last[0];
        const key=s=>s.market+':'+s.frame;
        const studies=g=>distinct(additions(g));
        if(command.startsWith('copy last')){
          const list=studies(last);
          if(!list.length||list.length>8)return {error:'The last replay needs one to eight study additions.'};
          setStudies(groups[0],list);
        }else if(command.startsWith('restore last')){
          const recent=new Map(past.map(g=>[key(g[0]),g]));
          let matched=false;
          for(const g of groups){
            const prior=recent.get(key(g[0]));
            if(!prior)continue;
            const list=studies(prior);
            if(!list.length||list.length>8)return {error:'A matching prior chart has no usable study set.'};
            setStudies(g,list);matched=true;
          }
          if(!matched)return {error:'No pending chart matches an earlier start.'};
        }else if(command.startsWith('finish last')){
          if(!groups.some(([s])=>s.date===ref.date))return {error:'Nothing remains on the last started date.'};
          groups.sort(([a],[b])=>Number(b.date===ref.date)-Number(a.date===ref.date));
        }else if(command.startsWith('prioritize least')){
          const counts=new Map();
          for(const [s] of past)counts.set(key(s),(counts.get(key(s))||0)+1);
          groups.sort(([a],[b])=>(counts.get(key(a))||0)-(counts.get(key(b))||0));
        }else if(command.startsWith('skip visited')){
          const remaining=groups.filter(([s])=>!past.some(([p])=>s.market===p.market&&s.date===p.date));
          if(!remaining.length)return {error:'Every pending market and date was already started.'};
          groups.splice(0,groups.length,...remaining);
        }else{
          const target=groups[0][0];
          if([...past,...groups].some(([s])=>s.date===target.date&&key(s)===key(ref)))
            return {error:'The last chart already has a start on the next date.'};
          const list=studies(last);
          if(list.length>8||steps.length+2+Number(!!list.length)>16)return {error:'Adding that chart exceeds the setup limits.'};
          const extra=[{do:'replay',market:ref.market,frame:ref.frame,days:target.days,date:target.date}];
          setStudies(extra,list);
          groups.splice(1,0,extra);
        }
      }else if(replayStudyEdit.test(command)){
        if(groups.length<2)return invalid;
        const words=command.split(' ');
        if(command==='group replays by study set'){
          const buckets=new Map();
          for(const g of groups){
            const key=distinct(additions(g)).map(identity).sort().join('|');
            if(!buckets.has(key))buckets.set(key,[]);
            buckets.get(key).push(g);
          }
          groups.splice(0,groups.length,...[...buckets.values()].flat());
        }else if(command.startsWith('keep replays containing')){
          const selected=groups.filter(g=>additions(g).some(v=>v.t===words[3]&&v.n===Number(words[4])));
          if(!selected.length)return {error:'No replay includes that indicator and period.'};
          groups.splice(0,groups.length,...selected);
        }else{
          const fill=words[0]==='fill',span=words[0]==='set',family=words[fill?3:2];
          const minutes={'1m':1,'5m':5,'15m':15,'30m':30,'1h':60,'4h':240};
          let changed=false;
          for(const g of groups){
            const list=additions(g),matches=v=>v.t===family&&(span||fill||v.n===Number(words[3]));
            if(fill===list.some(matches))continue;
            let item;
            if(span){
              const n=Number(words[5])/minutes[g[0].frame];
              if(!Number.isInteger(n)||n<1||n>999||list.filter(matches).length!==1)
                return {error:'Each affected chart needs one matching indicator and a whole period from 1 to 999 on a supported intraday interval.'};
              item={t:family,n};
            }else item=fill?{t:family,n:Number(words[4])}:{t:words[5],n:Number(words[6])};
            if(!fill&&list.some(v=>!matches(v)&&identity(v)===identity(item)))return {error:'Replacement would duplicate a queued study.'};
            const updated=fill?[...list,item]:list.map(v=>matches(v)?item:v);
            if(updated.length>8)return {error:'More than eight study additions on one replay.'};
            if(!same(list.map(identity),updated.map(identity))){setStudies(g,updated);changed=true;}
          }
          if(!changed)return {error:'No study additions need that change.'};
        }
      }else if(replayCalendarEdit.test(command)||/^(complete replay grid|keep shared replay dates|group replays by chart|keep latest replay per chart|keep replays between )/.test(command)){
        if(groups.length<2||groups.some(([s])=>!s.date))return invalid;
        const {dates,pairs,missing}=replayGrid(groups);
        const charts=[...pairs.values()].map(([p])=>groups.filter(([s])=>s.market===p.market&&s.frame===p.frame));
        if(/^(?:keep incomplete replay dates|rank replay dates by coverage|keep replay dates covering |keep replay charts with )/.test(command)){
          const minimum=Number(command.match(/\d+/)?.[0]??1);
          if(!Number.isSafeInteger(minimum)||minimum<1)return invalid;
          const coverage=([s])=>charts.length-missing(s).length;
          let selected;
          if(command.startsWith('rank')){
            const order=[...dates.values()].sort((a,b)=>coverage([b])-coverage([a])||b.days-a.days);
            selected=order.flatMap(d=>groups.filter(([s])=>s.date===d.date));
          }else if(command.startsWith('keep replay charts')){
            const eligible=new Set(charts.filter(rows=>new Set(rows.map(([s])=>s.date)).size>=minimum).flat());
            selected=groups.filter(g=>eligible.has(g));
          }else selected=groups.filter(g=>command.startsWith('keep incomplete')?coverage(g)<charts.length:coverage(g)>=minimum);
          if(!selected.length)return {error:'No starts meet that coverage requirement. Your replay preview is unchanged.'};
          groups.splice(0,groups.length,...selected);
        }else if(command.startsWith('keep widest replay')||command.startsWith('keep monthly replay')){
          const keep=new Set();
          for(const rows of charts){
            if(command.startsWith('keep widest')){
              const days=[...new Set(rows.map(([s])=>s.days))].sort((a,b)=>a-b);
              if(days.length<2)return {error:'Each chart needs two distinct replay dates to compare gaps.'};
              const gaps=days.slice(1).map((d,i)=>d-days[i]),max=Math.max(...gaps);
              if(gaps.indexOf(max)!==gaps.lastIndexOf(max))return {error:'Multiple gaps are equally wide. Narrow the replay dates first.'};
              const i=gaps.indexOf(max);
              for(const g of rows)if([days[i],days[i+1]].includes(g[0].days))keep.add(g);
            }else{
              const day=Number(command.split(' ').at(-1));
              if(day<1||day>31)return invalid;
              for(const month of new Set(rows.map(([s])=>s.date.slice(0,7)))){
                const starts=rows.filter(([s])=>s.date.startsWith(month));
                const distance=([s])=>Math.abs(Number(s.date.slice(-2))-day);
                const best=Math.min(...starts.map(distance));
                const near=starts.filter(g=>distance(g)===best);
                if(new Set(near.map(([s])=>s.date)).size>1)return {error:'Two dates are equally close in '+month+'. Choose another day.'};
                for(const g of near)keep.add(g);
              }
            }
          }
          groups.splice(0,groups.length,...groups.filter(g=>keep.has(g)));
        }else if(/^(?:anchor first replay to |keep replay neighbors around |keep replays on weekday of )/.test(command)){
          const date=command.slice(-10),stamp=Date.parse(date+'T00:00:00Z');
          if(!Number.isFinite(stamp)||new Date(stamp).toISOString().slice(0,10)!==date)return invalid;
          if(command.startsWith('anchor')){
            const offset=(stamp-Date.parse(groups[0][0].date+'T00:00:00Z'))/86400000;
            for(const g of groups){
              const {market,frame,date,days}=g[0];
              if(days-offset<0||days-offset>999)return {error:'Moving the series would exceed the replay date window.'};
              g[0]={do:'replay',market,frame,days:days-offset,date:new Date(Date.parse(date+'T00:00:00Z')+offset*86400000).toISOString().slice(0,10)};
            }
          }else if(command.startsWith('keep replay neighbors')){
            const keep=new Set();
            for(const rows of charts){
              const earlier=rows.filter(([s])=>s.date<date),later=rows.filter(([s])=>s.date>date);
              if(!earlier.length||!later.length)return {error:'Each chart needs a replay strictly before and after the reference date.'};
              for(const [subset,closest] of [[earlier,Math.min],[later,Math.max]]){
                const days=closest(...subset.map(([s])=>s.days)),matches=subset.filter(([s])=>s.days===days);
                if(matches.length!==1)return invalid;
                keep.add(matches[0]);
              }
            }
            groups.splice(0,groups.length,...groups.filter(g=>keep.has(g)));
          }else{
            const day=new Date(stamp).getUTCDay();
            const keep=groups.filter(([s])=>new Date(s.date+'T00:00:00Z').getUTCDay()===day);
            if(!keep.length)return invalid;
            groups.splice(0,groups.length,...keep);
          }
        }else if(command.startsWith('keep last replay per chart per ')){
          const keep=new Set();
          for(const rows of charts){
            const latest=new Map();
            for(const g of rows){
              const s=g[0],d=new Date(s.date+'T00:00:00Z');
              d.setUTCDate(d.getUTCDate()-(d.getUTCDay()+6)%7);
              const bucket=command.endsWith('week')?d.toISOString().slice(0,10):s.date.slice(0,7);
              const prior=latest.get(bucket);
              if(prior&&prior[0].days===s.days)return invalid;
              if(!prior||prior[0].days>s.days)latest.set(bucket,g);
            }
            for(const g of latest.values())keep.add(g);
          }
          groups.splice(0,groups.length,...groups.filter(g=>keep.has(g)));
        }else if(command.startsWith('match replay studies by date to chart ')){
          const source=charts[Number(command.at(-1))-1];
          if(!source||charts.length<2)return invalid;
          for(const g of groups){
            const refs=source.filter(([s])=>s.date===g[0].date);
            if(refs.length!==1||!additions(refs[0]).length||additions(refs[0]).length>8)return {error:'Each date needs one source replay with studies.'};
            if(g!==refs[0])setStudies(g,additions(refs[0]));
          }
        }else if(command.startsWith('roll weekend replays ')||command.startsWith('give replays ')){
          const roll=command.startsWith('roll'),sign=command.endsWith('forward')?1:-1;
          const count=roll?0:Number(command.split(' ')[2]);
          if(!roll&&(!count||count>715))return invalid;
          const seen=new Set();
          for(const g of groups){
            const s=g[0],d=new Date(s.date+'T00:00:00Z');
            let remaining=count,days=s.days;
            while(remaining||[0,6].includes(d.getUTCDay())){
              d.setUTCDate(d.getUTCDate()+sign);
              days-=sign;
              if(days<0||days>999)return {error:'That shift exceeds the replay date window.'};
              if(remaining&&![0,6].includes(d.getUTCDay()))remaining--;
            }
            const key=s.market+':'+s.frame+':'+days;
            if(seen.has(key))return {error:'Two replay starts would overlap on the same chart and date.'};
            seen.add(key);
            if(days!==s.days)g[0]={do:'replay',market:s.market,frame:s.frame,date:d.toISOString().slice(0,10),days};
          }
        }else if(command==='match earliest replay studies per chart'){
          for(const rows of charts){
            if(rows.length<2)continue;
            const earliest=Math.max(...rows.map(([s])=>s.days));
            const refs=rows.filter(([s])=>s.days===earliest);
            if(refs.length!==1||!additions(refs[0]).length)return {error:'Each repeated chart needs one earliest replay with studies.'};
            const list=distinct(additions(refs[0]));
            if(list.length>8)return invalid;
            for(const g of rows)setStudies(g,list);
          }
        }else if(command.startsWith('keep nearest replay per chart to ')){
          const date=command.slice(-10),at=Date.parse(date+'T00:00:00Z');
          if(!Number.isFinite(at)||new Date(at).toISOString().slice(0,10)!==date)return invalid;
          const keep=new Set();
          for(const rows of charts){
            const distance=([s])=>Math.abs(Date.parse(s.date+'T00:00:00Z')-at);
            const min=Math.min(...rows.map(distance));
            const closest=rows.filter(g=>distance(g)===min);
            if(closest.length!==1)return {error:'Two starts are equally near the reference date. Choose a different date.'};
            keep.add(closest[0]);
          }
          groups.splice(0,groups.length,...groups.filter(g=>keep.has(g)));
        }else if(command==='interleave replays by chart'){
          const ordered=[];
          for(let i=0;i<groups.length;i++)for(const row of charts)if(row[i])ordered.push(row[i]);
          groups.splice(0,groups.length,...ordered);
        }else if(command==='keep replay endpoints per chart'){
          const keep=new Set();
          for(const rows of charts){
            const days=rows.map(([s])=>s.days),lo=Math.min(...days),hi=Math.max(...days);
            for(const g of rows)if(g[0].days===lo||g[0].days===hi)keep.add(g);
          }
          groups.splice(0,groups.length,...groups.filter(g=>keep.has(g)));
        }else if(command.startsWith('keep replays on ')){
          const when=command.slice('keep replays on '.length);
          const names=['sunday','monday','tuesday','wednesday','thursday','friday','saturday'];
          const keep=groups.filter(([s])=>{
            const day=new Date(s.date+'T00:00:00Z').getUTCDay();
            return when==='weekdays'?day>=1&&day<=5:when==='weekends'?day===0||day===6:names[day]===when;
          });
          if(!keep.length)return {error:'No pending replay matches those calendar days.'};
          groups.splice(0,groups.length,...keep);
        }else if(command.startsWith('space replays at least ')){
          const gap=Number(command.split(' ')[4]);
          if(!Number.isSafeInteger(gap)||gap<1)return invalid;
          const keep=new Set();
          for(const rows of charts){
            let last;
            for(const [s] of rows.slice().sort(([a],[b])=>b.days-a.days)){
              if(last===undefined||last-s.days>=gap)last=s.days;
              if(last===s.days)keep.add(s);
            }
          }
          groups.splice(0,groups.length,...groups.filter(([s])=>keep.has(s)));
        }else if(command==='complete replay grid'){
          const extra=[];
          for(const s of dates.values())for(const [p] of missing(s)){
            extra.push([{do:'replay',market:p.market,frame:p.frame,date:s.date,days:s.days}]);
          }
          if(!extra.length)return {error:'All selected dates already cover the pending charts.'};
          if(steps.length+2*extra.length>16)return {error:'Completing this grid exceeds 16 steps. Narrow the pending dates or charts first.'};
          groups.push(...extra);
        }else if(command==='group replays by chart'){
          groups.splice(0,groups.length,...charts.flat());
        }else if(command==='keep latest replay per chart'){
          const latest=charts.map(rows=>rows.reduce((a,b)=>a[0].days<=b[0].days?a:b));
          if(charts.some((rows,i)=>rows.filter(([s])=>s.days===latest[i][0].days).length>1))return {error:'A chart has multiple setups for its latest date. Choose one first.'};
          groups.splice(0,groups.length,...latest);
        }else{
          let selected;
          if(command==='keep shared replay dates')selected=groups.filter(([s])=>!missing(s).length);
          else{
            const [lo,hi]=command.slice('keep replays between '.length).split(' and ');
            if(![lo,hi].every(d=>Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d)||lo>hi)return invalid;
            selected=groups.filter(([s])=>s.date>=lo&&s.date<=hi);
          }
          if(!selected.length)return {error:'No replay dates matched. The pending sequence is unchanged.'};
          groups.splice(0,groups.length,...selected);
        }
      }else if(command==='keep unique replay studies'||command==='use majority replay studies'){
        if(groups.length<2)return invalid;
        const counts=new Map();
        for(const g of groups)for(const v of distinct(additions(g))){
          const key=identity(v);
          counts.set(key,(counts.get(key)||0)+1);
        }
        if(command.startsWith('keep')){
          if(![...counts.values()].includes(1))return {error:'No studies exclusive to a single replay.'};
          for(const g of groups)setStudies(g,distinct(additions(g)).filter(v=>counts.get(identity(v))===1));
        }else{
          const list=distinct(groups.flatMap(additions)).filter(v=>counts.get(identity(v))>groups.length/2);
          if(!list.length)return {error:'No study appears in more than half of the pending replays.'};
          if(list.length>8)return invalid;
          for(const g of groups)setStudies(g,list);
        }
      }else if((m=/^match (ema|sma|wma|hma|rsi|atr) periods to replay (\d+)$/.exec(command))){
        const source=groups[Number(m[2])-1];
        if(!source||groups.length<2)return invalid;
        const family=distinct(additions(source).filter(v=>v.t===m[1]));
        if(!family.length)return {error:'The reference replay has no queued studies of that type.'};
        for(const g of groups){
          if(g===source)continue;
          const list=additions(g).filter(v=>v.t!==m[1]).concat(family);
          if(list.length>8)return invalid;
          setStudies(g,list);
        }
      }else if((m=/^swap studies between replays (\d+) and (\d+)$/.exec(command))){
        const a=groups[Number(m[1])-1],b=groups[Number(m[2])-1];
        if(!a||!b||a===b)return invalid;
        const left=a.splice(1),right=b.splice(1);
        a.push(...right);b.push(...left);
      }else if(command==='unify replay studies'||command==='keep shared replay studies'){
        if(groups.length<2)return invalid;
        let list=distinct(groups.flatMap(additions));
        if(command==='keep shared replay studies'){
          const sets=groups.map(g=>new Set(additions(g).map(identity)));
          list=list.filter(v=>sets.every(set=>set.has(identity(v))));
        }
        if(!list.length)return {error:'No matching studies. Existing replay setups kept.'};
        if(list.length>8)return {error:'More than eight distinct studies. Narrow the selection first.'};
        for(const group of groups)setStudies(group,list);
      }else if((m=/^move studies from replay (\d+) to replay (\d+)$/.exec(command))){
        const from=groups[Number(m[1])-1],to=groups[Number(m[2])-1];
        if(!from||!to||from===to||from.length===1)return invalid;
        const list=distinct([...additions(to),...additions(from)]);
        if(list.length>8)return invalid;
        setStudies(to,list);setStudies(from,[]);
      }else if((m=/^drop (ema|sma|wma|hma|rsi|atr) from all replays$/.exec(command))){
        for(const g of groups)for(let i=g.length-1;i>0;i--){
          g[i].list=g[i].list.filter(v=>v.t!==m[1]);
          if(!g[i].list.length)g.splice(i,1);
        }
      }else if((m=/^clear studies from replay (\d+)$/.exec(command))){
        const group=groups[Number(m[1])-1];
        if(!group||group.length===1)return invalid;
        group.splice(1);
      }else if((m=/^match studies to replay (\d+)$/.exec(command))){
        const group=groups[Number(m[1])-1];
        if(!group||group.length===1)return invalid;
        const studies=group.slice(1);
        for(const g of groups)g.splice(1,g.length-1,...structuredClone(studies));
      }else if((m=/^expand replay across (markets|intervals) (.+)$/.exec(command))){
        const values=m[2].split(/, (?:and )?| and /),markets=m[1]==='markets';
        if(groups.length!==1||values.length<2||values.length>4)return invalid;
        const targets=values.map(value=>markets?symbol(value):frame(value));
        if(!targets.every(Boolean)||new Set(targets).size!==targets.length)return invalid;
        const sourceGroup=groups.pop();
        for(const value of targets){
          const group=structuredClone(sourceGroup);
          group[0][markets?'market':'frame']=value;
          groups.push(group);
        }
      }else if((m=/^add to replay (\d+) (.+)$/.exec(command))){
        const group=groups[Number(m[1])-1],list=indsIn(m[2]);
        if(!group||!list||list.length>8)return invalid;
        group.push({do:'ind',list});
      }else if(groups.length<2)return invalid;
      else if((m=/^order replays (\d+(?:(?:, ?(?:and )?| and )\d+)+)$/.exec(command))){
        const order=m[1].match(/\d+/g).map(n=>groups[Number(n)-1]);
        if(order.length!==groups.length||order.includes(undefined)||new Set(order).size!==groups.length)return invalid;
        groups.splice(0,groups.length,...order);
      }
      else if((m=/^sort replays (oldest|newest) first$/.exec(command))){
        const sign=m[1]==='oldest'?-1:1;
        groups.sort((a,b)=>sign*(a[0].days-b[0].days));
      }else if(command==='skip next replay')groups.shift();
      else if((m=/^keep replays for (.+)$/.exec(command))){
        const dest=chartTarget(m[1]);
        if(!dest?.market&&!dest?.frame)return invalid;
        for(let i=groups.length-1;i>=0;i--){
          const s=groups[i][0];
          if((dest.market&&s.market!==dest.market)||(dest.frame&&s.frame!==dest.frame))groups.splice(i,1);
        }
        if(!groups.length)return invalid;
      }else if((m=/^give replays (\d+) days? lead time$/.exec(command))){
        const delta=Number(m[1]);
        if(!delta||groups.some(([s])=>!s.date||s.days+delta>999))return invalid;
        for(const g of groups){
          const s=g[0],date=new Date(Date.parse(s.date+'T00:00:00Z')-delta*86400000).toISOString().slice(0,10);
          g[0]={do:'replay',market:s.market,frame:s.frame,date,days:s.days+delta};
        }
      }else if((m=/^set replay intervals to (.+)$/.exec(command))){
        const frames=m[1].split(/, (?:and )?| and /).map(frame);
        if(!frames.every(Boolean)||frames.length!==1&&frames.length!==groups.length)return invalid;
        groups.forEach(([s],i)=>s.frame=frames[i]||frames[0]);
        if(new Set(groups.map(([s])=>[s.market,s.frame,s.days].join(':'))).size!==groups.length)return invalid;
      }else return invalid;
      steps=groups.flatMap((group,i)=>i||exitFirst?[{do:'replay',off:true},...group]:group);
      if(series.exitLast)steps.push({do:'replay',off:true});
    }else if(command==='merge studies'){
      const out=[];
      for(const s of steps){
        const prev=out.at(-1);
        if(s.do==='ind'&&!fixed(s)&&prev?.do==='ind'){
          const keys=new Set(prev.list.map(v=>v.t+':'+v.n));
          prev.list.push(...s.list.filter(v=>!keys.has(v.t+':'+v.n)));
        }else out.push(s);
      }
      steps=out;
    }else if(command==='remove layout saves'){
      steps=steps.filter(s=>s.do!=='layout'||!s.save);
    }else if(command==='simplify switches'){
      const seen=new Set();
      steps=steps.reverse().filter(s=>{
        if(fixed(s)||!(s.do==='tool'||s.do==='sight'&&s.k==='markup')){seen.clear();return true;}
        if(seen.has(s.k))return false;
        seen.add(s.k);return true;
      }).reverse();
    }else return invalid;
    if(!steps.length||same(steps,source))return invalid;
    return {steps};
  }
  function reviseReplay(steps,index,command,env){
    const starts=steps.map((s,i)=>s.do==='replay'&&!s.off?i:-1).filter(i=>i>=0);
    if(index===null&&starts.length===1)index=starts[0];
    if(!starts.includes(index))return {error:'Specify a replay start step by number.'};
    const source=steps[index],invalid={error:'Choose a supported replay target and date within the last 999 days or today.'};
    let next,m;
    if((m=/^retarget replay to (.+)$/.exec(command))){
      const target=chartTarget(m[1]);
      if(!target?.market&&!target?.frame)return invalid;
      next={...source,market:target.market||source.market,frame:target.frame||source.frame};
    }else if((m=/^start replay from (.+)$/.exec(command))){
      const when=replayPlan(m[1],true);
      if(when.do!=='replay')return invalid;
      next={...when,market:source.market,frame:source.frame};
    }else{
      const now=new Date(env.now()),today=Date.UTC(now.getFullYear(),now.getMonth(),now.getDate());
      let days=source.days;
      if((m=/^shift replay (back|forward) by (\d+) (days?|weekdays?)$/.exec(command))){
        const sign=m[1]==='back'?1:-1;
        let n=Number(m[2]);
        if(n<1||n>999)return invalid;
        while(n>0){
          days+=sign;
          if(days<0||days>999)return invalid;
          const day=new Date(today-days*86400000).getUTCDay();
          if(!m[3].startsWith('weekday')||(day>0&&day<6))n--;
        }
      }else if((m=/^align replay to (previous|next) (monday|tuesday|wednesday|thursday|friday|saturday|sunday)$/.exec(command))){
        const target=['sunday','monday','tuesday','wednesday','thursday','friday','saturday'].indexOf(m[2]);
        const day=new Date(today-days*86400000).getUTCDay();
        days+=m[1]==='previous'?((day-target+7)%7||7):-((target-day+7)%7||7);
      }else return invalid;
      if(!Number.isInteger(days)||days<0||days>999)return invalid;
      next={do:'replay',market:source.market,frame:source.frame,date:new Date(today-days*86400000).toISOString().slice(0,10)};
    }
    return {action:'replace',index,steps:[next]};
  }
  function reviseStudies(steps,index,command){
    const candidates=steps.map((s,i)=>s.do==='ind'||(index===i&&s.do==='unind'&&s.list?.length)?i:-1).filter(i=>i>=0);
    if(index===null&&candidates.length===1)index=candidates[0];
    if(!candidates.includes(index))return {error:'Name one indicator step, for example “edit chart setup: step 2: add study RSI 14”.'};
    const source=steps[index],list=structuredClone(source.list);
    const invalid={error:'Name a single existing study and its period if needed.'};
    let m;
    if(command==='split studies'){
      if(list.length<2)return {error:'There is only one study in this step.'};
      if(source.market||source.frame)return {error:'Open the target chart in a separate step before splitting studies.'};
      return {action:'replace',index,steps:list.map(v=>({do:source.do,list:[v]}))};
    }
    if(/^(?:complete study period grid$|keep exclusive study periods$|keep nearest period per family to |keep periods in at least |keep families containing period |keep study periods between |keep study endpoints per family$|keep periods shared by all families$|interleave study families$|group studies by period$|retime studies to )/.test(command)){
      if(source.do!=='ind'||list.some(v=>!safeStudyLabel(v)||!Number.isInteger(v.n)||!/^(ema|sma|wma|hma|atr|rsi)$/.test(v.t)))return invalid;
      const families=[...new Set(list.map(v=>v.t))].map(t=>list.filter(v=>v.t===t));
      let updated;
      if((m=/^keep study periods between (\d{1,3}) and (\d{1,3})$/.exec(command))){
        const a=Number(m[1]),b=Number(m[2]);
        if(!a||a>b)return invalid;
        updated=list.filter(v=>v.n>=a&&v.n<=b);
      }else if(command==='complete study period grid'){
        const periods=[...new Set(list.map(v=>v.n))];
        if(periods.length*families.length>8)return {error:'The full grid exceeds eight studies. Narrow the selection first.'};
        updated=list.slice();
        for(const group of families)for(const n of periods)
          if(!group.some(v=>v.n===n))updated.push({t:group[0].t,n});
      }else if(command==='keep exclusive study periods'||(m=/^keep periods in at least ([2-6]) families$/.exec(command))){
        if(families.length<2)return invalid;
        updated=list.filter(v=>{
          const count=families.filter(group=>group.some(x=>x.n===v.n)).length;
          return m?count>=Number(m[1]):count===1;
        });
      }else if((m=/^keep families containing period ([1-9]\d{0,2})$/.exec(command))){
        const selected=new Set(list.filter(v=>v.n===Number(m[1])).map(v=>v.t));
        updated=list.filter(v=>selected.has(v.t));
      }else if((m=/^keep nearest period per family to ([1-9]\d{0,2})$/.exec(command))){
        const distance=v=>Math.abs(v.n-Number(m[1])),selected=new Set();
        for(const group of families){
          const best=Math.min(...group.map(distance)),matches=group.filter(v=>distance(v)===best);
          if(matches.length!==1)return {error:'Two '+group[0].t.toUpperCase()+' periods are equally close. Choose a different reference.'};
          selected.add(matches[0]);
        }
        updated=list.filter(v=>selected.has(v));
      }else if(command==='keep study endpoints per family'){
        updated=list.filter(v=>{
          const periods=list.filter(x=>x.t===v.t).map(x=>x.n);
          return v.n===Math.min(...periods)||v.n===Math.max(...periods);
        });
      }else if(command==='keep periods shared by all families'){
        updated=list.filter(v=>families.every(group=>group.some(x=>x.n===v.n)));
      }else if(command==='interleave study families'){
        updated=[];
        for(let i=0;i<list.length;i++)for(const group of families)if(group[i])updated.push(group[i]);
      }else if(command==='group studies by period'){
        updated=[...new Set(list.map(v=>v.n))].flatMap(n=>list.filter(x=>x.n===n));
      }else if((m=/^retime studies to (.+)$/.exec(command))){
        const minutes={'1m':1,'5m':5,'15m':15,'30m':30,'1h':60,'4h':240},tf=frame(m[1]);
        if(index!==steps.length-1||!source.market||!minutes[source.frame]||!minutes[tf]||source.frame===tf)return invalid;
        const scaled=list.map(v=>({...v,n:v.n*minutes[source.frame]/minutes[tf]}));
        if(!scaled.every(safeStudyLabel))return {error:'Each converted period must be a whole number from 1 to 999.'};
        return {action:'replace',index,steps:[{...source,frame:tf,list:scaled}]};
      }else return invalid;
      if(!updated.length||same(updated,list))return invalid;
      list.splice(0,list.length,...updated);
    }else if((m=/^sort studies by period (ascending|descending)$/.exec(command))){
      if(source.do!=='ind'||list.some(v=>!Number.isInteger(v.n)||v.n<1))return invalid;
      list.sort((a,b)=>m[1]==='ascending'?a.n-b.n:b.n-a.n);
      if(same(list,source.list))return {error:'The studies already follow that period order.'};
    }else if((m=/^(pair|keep shared|swap) periods for (ema|sma|wma|hma|rsi|atr) and (ema|sma|wma|hma|rsi|atr)$/.exec(command))){
      const [,op,a,b]=m,periods=t=>list.filter(v=>v.t===t).map(v=>v.n),left=periods(a),right=periods(b);
      if(source.do!=='ind'||a===b||!left.length||!right.length||[...left,...right].some(n=>!Number.isInteger(n)||n<1||n>999))return invalid;
      if(op==='swap'&&same(left,right))return invalid;
      const selected=op==='swap'?null:op==='pair'?[...new Set([...left,...right])]:left.filter(n=>right.includes(n));
      if(selected&&!selected.length)return {error:'The two study families have no periods in common.'};
      if(selected&&list.length-left.length-right.length+2*selected.length>8)return {error:'Pairing these periods would exceed eight studies.'};
      const emitted=new Set();
      const updated=list.flatMap(v=>{
        if(v.t!==a&&v.t!==b)return [v];
        if(emitted.has(v.t))return [];
        emitted.add(v.t);
        return (selected||(v.t===a?right:left)).map(n=>({t:v.t,n}));
      });
      if(same(updated,list))return {error:'These study periods already match.'};
      list.splice(0,list.length,...updated);
    }else if((m=/^(subdivide|extend|space|multiply|scale|trim|fill|match) periods for (ema|sma|wma|hma|rsi|atr) (.+)$/.exec(command))){
      const [,op,t,args]=m,family=list.filter(v=>v.t===t),values=family.map(v=>v.n);
      if(source.do!=='ind'||!family.length||values.some(n=>!Number.isInteger(n)||n<1))return invalid;
      let result,a;
      if(op==='subdivide'&&(a=/^into ([2-7]) intervals$/.exec(args))){
        const count=Number(a[1]),sorted=values.slice().sort((x,y)=>x-y);
        if(sorted.length<2||(sorted.length-1)*count+1>8)return invalid;
        result=[sorted[0]];
        for(let i=1;i<sorted.length;i++){
          const stride=(sorted[i]-sorted[i-1])/count;
          if(!Number.isInteger(stride)||stride<1)return {error:'Each gap needs to divide into whole periods.'};
          for(let j=1;j<=count;j++)result.push(sorted[i-1]+stride*j);
        }
      }else if(op==='extend'&&(a=/^by ([1-7]) steps?$/.exec(args))){
        const sorted=values.slice().sort((a,b)=>a-b),gap=sorted[1]-sorted[0];
        if(!(gap>0)||sorted.some((n,i)=>n!==sorted[0]+i*gap))return {error:'Start with at least two evenly spaced periods.'};
        result=sorted.concat(Array.from({length:Number(a[1])},(_,i)=>sorted.at(-1)+gap*(i+1)));
      }else if(op==='space'&&(a=/^into ([2-8]) studies$/.exec(args))){
        const start=Math.min(...values),gap=(Math.max(...values)-start)/(Number(a[1])-1);
        if(!Number.isInteger(gap)||gap<1)return {error:'The endpoints need to fit whole, evenly spaced periods.'};
        result=Array.from({length:Number(a[1])},(_,i)=>start+i*gap);
      }else if(op==='multiply'&&(a=/^by ([2-9]) up to (\d{1,3})$/.exec(args))){
        const factor=Number(a[1]),limit=Number(a[2]);
        result=[Math.min(...values)];
        while(result.at(-1)<limit&&result.length<8)result.push(result.at(-1)*factor);
        if(result.at(-1)!==limit||values.some(n=>!result.includes(n)))return {error:'Choose an exact multiplier that includes every existing period and ends at the requested maximum.'};
      }else if(op==='scale'&&(a=/^by (\d{1,3})(?:\/(\d{1,3}))?$/.exec(args))){
        result=values.map(n=>n*Number(a[1])/Number(a[2]||1));
      }else if(op==='trim'&&(a=/^to (\d{1,3}) through (\d{1,3})$/.exec(args))){
        result=values.filter(n=>n>=Number(a[1])&&n<=Number(a[2]));
      }else if(op==='fill'&&(a=/^every (\d{1,3})$/.exec(args))){
        const start=Math.min(...values),gap=Number(a[1]),span=Math.max(...values)-start;
        if(!gap||!span||span/gap>=8||values.some(n=>(n-start)%gap))return invalid;
        result=Array.from({length:1+span/gap},(_,i)=>start+gap*i);
        if(result.length===values.length)return invalid;
      }else if(op==='match'&&(a=/^to (ema|sma|wma|hma|rsi|atr)$/.exec(args))){
        result=list.filter(v=>v.t===a[1]).map(v=>v.n);
      }else return invalid;
      if(!result.length||same(values,result)||result.some(n=>!Number.isInteger(n)||n<1||n>999)||list.length-family.length+result.length>8)
        return {error:'Choose a change with up to eight studies and whole periods from 1 to 999.'};
      const first=list.indexOf(family[0]);
      for(let i=list.length-1;i>=first;i--)if(list[i].t===t)list.splice(i,1);
      list.splice(first,0,...result.map(n=>({t,n})));
    }else if((m=/^(set periods for|shift periods for|copy periods from) (ema|sma|hma|wma|rsi|atr) (to|by) (.+)$/.exec(command))){
      const family=list.filter(v=>v.t===m[2]),first=list.indexOf(family[0]);
      if(!family.length)return invalid;
      if(m[1]==='set periods for'){
        if(m[3]!=='to'||!/^\d{1,3}(?:(?:\s*[,/]\s*| and )\d{1,3}){0,7}$/.test(m[4]))return invalid;
        const updated=m[4].match(/\d+/g).map(n=>({t:m[2],n:Number(n)}));
        for(let i=list.length-1;i>=first;i--)if(list[i].t===m[2])list.splice(i,1);
        list.splice(first,0,...updated);
      }else if(m[1]==='shift periods for'){
        if(m[3]!=='by'||!/^[-+]?\d{1,3}$/.test(m[4])||!Number(m[4]))return invalid;
        for(const v of family){
          if(v.n==null)return invalid;
          v.n+=Number(m[4]);
          if(v.n<1||v.n>999)return invalid;
        }
      }else{
        if(m[3]!=='to'||!/^(ema|sma|wma|hma)$/.test(m[4])||family.some(v=>v.n==null))return invalid;
        list.push(...family.map(v=>({t:m[4],n:v.n})));
      }
    }else if((m=/^(keep studies|drop all studies) (.+)$/.exec(command))){
      const filter=indsIn(m[2]);
      if(!filter||filter.some(f=>!list.some(v=>v.t===f.t&&(f.n==null||f.n===v.n))))return invalid;
      const kept=list.filter(v=>filter.some(f=>v.t===f.t&&(f.n==null||f.n===v.n))===(m[1]==='keep studies'));
      if(!kept.length||kept.length===list.length)return invalid;
      list.splice(0,list.length,...kept);
    }else if((m=/^add study (.+)$/.exec(command))){
      const additional=indsIn(m[1]);if(!additional)return invalid;
      list.push(...additional);
    }else if((m=/^convert all (ema|sma|hma|wma) to (ema|sma|hma|wma)$/.exec(command))){
      if(m[1]===m[2]||!list.some(v=>v.t===m[1]))return invalid;
      for(const v of list)if(v.t===m[1])v.t=m[2];
    }else if((m=/^(drop|change) study (.+?)(?: to (.+))?$/.exec(command))){
      const match=indsIn(m[2]);
      if(match?.length!==1)return invalid;
      const {t,n}=match[0];
      const found=list.filter(v=>v.t===t&&(n==null||n===v.n));
      if(found.length!==1)return invalid;
      const i=list.indexOf(found[0]);
      if(m[1]==='drop'){
        if(m[3]||list.length===1)return {error:'To drop the entire study step, remove the step by number.'};
        list.splice(i,1);
      }else{
        if(!m[3])return invalid;
        const replacement=/^\d{1,3}$/.test(m[3])?[{t,n:Number(m[3])}]:indsIn(m[3]);
        if(replacement?.length!==1)return invalid;
        list[i]=replacement[0];
      }
    }else return invalid;
    if(new Set(list.map(v=>v.t+':'+v.n)).size!==list.length)return {error:'That change would duplicate an indicator.'};
    return {action:'replace',index,steps:[{...source,list}]};
  }
  function revisePanels(steps,index,command){
    const candidates=steps.map((s,i)=>s.do==='charts'||s.do==='chart'?i:-1).filter(i=>i>=0);
    if(index===null&&candidates.length===1)index=candidates[0];
    if(!candidates.includes(index))return {error:'Choose the chart step, for example “edit chart setup: step 2: remove panel 1”.'};
    const source=steps[index],list=source.do==='chart'?[{k:source.market,tf:source.frame}]:structuredClone(source.list);
    if(list.some(p=>!p.k))return {error:'Name the market for each panel before editing this comparison.'};
    let m;
    const invalid={error:'Check the panel numbers and use a supported market or timeframe.'};
    if(/^(?:move panel|bracket panel|shift all intervals|assign panel intervals|insert panel|keep panels in order|assign panel markets|anchor intervals at panel|bound panel intervals between|fill panel gaps for|keep nearest panel per market to|spread panel intervals from) /.test(command)&&index!==steps.length-1)
      return {error:'Choose a final chart step so later actions cannot be redirected.'};
    const rank=p=>intervalOrder.indexOf(p.tf);
    if((m=/^assign panel markets (.+) respectively$/.exec(command))){
      const markets=m[1].split(/, *(?:and )?| and /).map(t=>symbol(t));
      if(markets.length!==list.length||markets.some(k=>!k)||list.some(p=>rank(p)<0))return invalid;
      list.forEach((p,i)=>p.k=markets[i]);
    }else if((m=/^anchor intervals at panel ([1-4]) on (.+)$/.exec(command))){
      const anchor=list[m[1]-1],target=intervalOrder.indexOf(frame(m[2]));
      if(!anchor||target<0||list.some(p=>rank(p)<0))return invalid;
      const shift=target-rank(anchor);
      if(list.some(p=>!intervalOrder[rank(p)+shift]))return invalid;
      for(const p of list)p.tf=intervalOrder[rank(p)+shift];
    }else if((m=/^bound panel intervals between (.+) and (.+)$/.exec(command))){
      const lo=intervalOrder.indexOf(frame(m[1])),hi=intervalOrder.indexOf(frame(m[2]));
      if(lo<0||lo>=hi||list.some(p=>rank(p)<0))return invalid;
      for(const p of list)p.tf=intervalOrder[Math.max(lo,Math.min(hi,rank(p)))];
    }else if((m=/^fill panel gaps for (.+)$/.exec(command))){
      const k=symbol(m[1]),ranks=list.filter(p=>p.k===k).map(rank);
      if(!k||ranks.length<2||ranks.includes(-1))return invalid;
      for(let i=Math.min(...ranks)+1;i<Math.max(...ranks);i++){
        if(ranks.includes(i))continue;
        if(list.length===4)return invalid;
        list.push({k,tf:intervalOrder[i]});
      }
    }else if((m=/^keep nearest panel per market to (.+)$/.exec(command))){
      const target=intervalOrder.indexOf(frame(m[1])),chosen=[];
      if(target<0||list.some(p=>rank(p)<0))return invalid;
      for(const k of new Set(list.map(p=>p.k))){
        const group=list.filter(p=>p.k===k),distance=p=>Math.abs(rank(p)-target);
        const best=Math.min(...group.map(distance)),matches=group.filter(p=>distance(p)===best);
        if(matches.length!==1)return {error:'Two intervals are equally close. Choose an explicit interval.'};
        chosen.push(matches[0]);
      }
      list.splice(0,list.length,...chosen);
    }else if((m=/^spread panel intervals from (.+) to (.+)$/.exec(command))){
      const a=intervalOrder.indexOf(frame(m[1])),b=intervalOrder.indexOf(frame(m[2]));
      if(a<0||b<0||a===b||list.length<2||(b-a)%(list.length-1))return invalid;
      list.forEach((p,i)=>p.tf=intervalOrder[a+i*(b-a)/(list.length-1)]);
    }else if((m=/^move panel ([1-4]) (before|after) panel ([1-4])$/.exec(command))){
      const a=list[m[1]-1],b=list[m[3]-1];
      if(!a||!b||a===b)return invalid;
      list.splice(list.indexOf(a),1);
      list.splice(list.indexOf(b)+(m[2]==='after'?1:0),0,a);
    }else if((m=/^bracket panel ([1-4]) with adjacent intervals$/.exec(command))){
      const p=list[m[1]-1],rank=intervalOrder.indexOf(p?.tf);
      if(list.length>2||rank<1||!intervalOrder[rank+1])return invalid;
      list.splice(m[1]-1,1,{k:p.k,tf:intervalOrder[rank-1]},p,{k:p.k,tf:intervalOrder[rank+1]});
    }else if((m=/^shift all intervals ([1-7]) (higher|lower)$/.exec(command))){
      const offset=Number(m[1])*(m[2]==='higher'?1:-1);
      for(const p of list){
        const rank=intervalOrder.indexOf(p.tf);
        if(rank<0||!intervalOrder[rank+offset])return invalid;
        p.tf=intervalOrder[rank+offset];
      }
    }else if((m=/^assign panel intervals (.+) respectively$/.exec(command))){
      const frames=m[1].split(/, *(?:and )?| and /).map(frame);
      if(frames.length!==list.length||frames.some(x=>!x))return invalid;
      list.forEach((p,i)=>p.tf=frames[i]);
    }else if((m=/^insert panel (.+) (before|after) panel ([1-4])$/.exec(command))){
      const dest=chartTarget(m[1]),pos=Number(m[3])-1;
      if(!list[pos]||list.length>=4||!dest?.market||!dest.frame)return invalid;
      list.splice(pos+(m[2]==='after'?1:0),0,{k:dest.market,tf:dest.frame});
    }else if((m=/^keep panels in order ([1-4](?:(?:, *(?:and )?| and )[1-4])+)$/.exec(command))){
      const chosen=m[1].match(/\d/g).map(n=>list[n-1]);
      if(chosen.includes(undefined)||new Set(chosen).size!==chosen.length)return invalid;
      list.splice(0,list.length,...chosen);
    }else if((m=/^replace (market|interval) (.+?) with (.+)$/.exec(command))){
      const key=m[1]==='market'?'k':'tf',parse=key==='k'?symbol:frame;
      const from=parse(m[2]),to=parse(m[3]);
      if(!from||!to||from===to||!list.some(p=>p[key]===from))return invalid;
      for(const p of list)if(p[key]===from)p[key]=to;
    }else if((m=/^keep only (.+)$/.exec(command))){
      const dest=chartTarget(m[1]);
      if(!dest?.market&&!dest?.frame)return invalid;
      const kept=list.filter(p=>(!dest.market||p.k===dest.market)&&(!dest.frame||p.tf===dest.frame));
      if(!kept.length||kept.length===list.length)return invalid;
      list.splice(0,list.length,...kept);
    }else if((m=/^copy panel (\d+) to (.+)$/.exec(command))){
      const base=list[m[1]-1],dest=chartTarget(m[2]);
      if(!base||list.length>=4||(!dest?.market&&!dest?.frame)||dest.market&&dest.frame)return invalid;
      list.push({k:dest.market||base.k,tf:dest.frame||base.tf});
    }else if((m=/^group panels by (market|interval)$/.exec(command))){
      const key=m[1]==='market'?'k':'tf';
      if(list.some(p=>!p[key]))return invalid;
      const order=[...new Set(list.map(p=>p[key]))];
      list.sort((a,b)=>order.indexOf(a[key])-order.indexOf(b[key]));
    }else if((m=/^add panel (.+)$/.exec(command))){
      const dest=chartTarget(m[1]);
      if(!dest?.market||!dest.frame)return invalid;
      if(list.length>=4)return {error:'The comparison already has four panels.'};
      list.push({k:dest.market,tf:dest.frame});
    }else if((m=/^remove panel (\d+)$/.exec(command))){
      if(!list[m[1]-1]||list.length===1)return invalid;
      list.splice(m[1]-1,1);
    }else if((m=/^swap panels (\d+) and (\d+)$/.exec(command))){
      const a=m[1]-1,b=m[2]-1;
      if(!list[a]||!list[b]||a===b)return invalid;
      [list[a],list[b]]=[list[b],list[a]];
    }else if((m=/^change panel (\d+) to (.+)$/.exec(command))){
      const p=list[m[1]-1],dest=chartTarget(m[2]);
      if(!p||(!dest?.market&&!dest?.frame))return invalid;
      if(dest.market)p.k=dest.market;
      if(dest.frame)p.tf=dest.frame;
    }else if((m=/^set all panels to (.+)$/.exec(command))){
      const tf=frame(m[1]);if(!tf)return invalid;
      for(const p of list)p.tf=tf;
    }else return invalid;
    if(/^(?:assign panel markets|anchor intervals|bound panel intervals|fill panel gaps|keep nearest panel|spread panel intervals) /.test(command)&&same(source.list||[{k:source.market,tf:source.frame}],list))return {error:'The comparison already matches that edit.'};
    if(new Set(list.map(p=>p.k+':'+p.tf)).size!==list.length)return {error:'That would create duplicate panels.'};
    const market=list[0].k;
    const revised=list.length===1?{do:'chart',market,frame:list[0].tf}:{do:'charts',market,list};
    return {action:'replace',index,steps:[revised]};
  }
  function setupWarnings(steps,onWarning,detailed=false){
    const warnings=[],studies=new Map(),prices=new Map();
    const marks=new Map(),switches=new Map(),savedLayouts=new Map(),replayed=new Map();
    let zoom=0,replay=0,firstEdit=0;
    const clear=()=>{studies.clear();prices.clear();marks.clear();switches.clear();zoom=0;firstEdit=0;};
    steps.forEach((s,i)=>{
      const n=i+1,start=warnings.length;
      if(s.do==='layout'&&s.save){
        if(replay)warnings.push('Step '+n+' saves a layout during the replay started at step '+replay+'. Check the intended view before saving.');
        const key=s.name?.trim().toLowerCase();
        if(!detailed&&key&&savedLayouts.has(key))warnings.push('Step '+n+' reuses the layout name saved at step '+savedLayouts.get(key)+'. Check for an unintended overwrite.');
        if(key)savedLayouts.set(key,n);
      }
      if(s.do==='replay'&&s.off&&steps[i-1]?.do==='replay'&&steps[i-1].off)
        warnings.push('Step '+n+' repeats the preceding replay exit. Review the extra exit.');
      if(s.do==='replay'&&!s.off&&s.market&&s.frame&&(s.date||Number.isInteger(s.days))){
        const key=JSON.stringify([s.market,s.frame,s.date||s.days]);
        if(replayed.has(key))warnings.push('Step '+n+' repeats the chart and replay date from step '+replayed.get(key)+'. Check whether a second run is intended.');
        replayed.set(key,n);
      }
      if(s.do==='unmark'&&(marks.size||prices.size)){
        const sources=[...new Set([...marks.values(),...prices.values()])].sort((a,b)=>a-b);
        warnings.push('Step '+n+' clears chart marks requested at '+(sources.length===1?'step ':'steps ')+sources.join(', ')+'.');
      }
      if(s.do==='layout'&&!s.save&&firstEdit)
        warnings.push('Step '+n+' loads a layout after chart edits beginning at step '+firstEdit+' without a layout save. Check whether to save first.');
      if(replay&&s.do==='replay'&&!s.off)
        warnings.push('Step '+n+' starts another replay without exiting the replay at step '+replay+'.');
      if(replay&&replaySwitch(s))
        warnings.push('Step '+n+' switches charts without exiting the replay at step '+replay+'.');
      if(s.market||s.frame||s.do==='chart'||s.do==='charts'||s.do==='layout'||s.do==='replay'){
        clear();
        if(s.do!=='layout'||!s.save)replay=0;
      }
      if(s.do==='replay'&&!s.off)replay=n;
      if(s.do==='go'&&replay)warnings.push('Step '+n+' leaves the page without an exit replay step after step '+replay+'.');
      if(!firstEdit&&['mark','unmark','level','ind','unind','tool','sight'].includes(s.do))firstEdit=n;
      if(s.do==='mark'){
        const periods=s.what==='both'?['day','week']:[s.what];
        for(const period of periods){
          if(marks.has(period))warnings.push('Step '+n+' repeats previous '+period+' marks from step '+marks.get(period)+'.');
          else marks.set(period,n);
        }
      }
      if(s.do==='unmark')marks.clear();
      if(s.do==='tool'||(s.do==='sight'&&s.k==='markup')){
        const last=switches.get(s.k);
        if(last&&last.on===s.on)warnings.push('Step '+n+' repeats the switch setting from step '+last.step+'.');
        if(!detailed&&last&&last.step===i&&last.on!==s.on)warnings.push('Step '+n+' immediately reverses the switch from step '+i+'. Check the intended setting.');
        switches.set(s.k,{on:s.on,step:n});
      }
      if(s.do==='sight'&&s.k==='zoom'){
        if(zoom&&steps[zoom-1].on!==s.on)warnings.push('Step '+n+' changes zoom direction after step '+zoom+'. Check the intended zoom.');
        zoom=n;
      }
      if(s.do==='sight'&&s.k==='fit'&&zoom){
        warnings.push('Step '+n+' fits the chart after zooming at step '+zoom+'. Check the intended final view.');
        zoom=0;
      }
      if(s.do==='level'){
        if(prices.has(s.price))warnings.push('Step '+n+' repeats the price line from step '+prices.get(s.price)+'.');
        else prices.set(s.price,n);
      }
      if(s.do==='unmark')prices.clear();
      if(s.do==='ind'){
        const repeats=[];
        for(const v of s.list){
          const key=v.t+':'+v.n;
          if(studies.has(key))repeats.push(v.t.toUpperCase()+(v.n?' '+v.n:''));
          else studies.set(key,{...v,step:n});
        }
        if(repeats.length)warnings.push('Step '+n+' adds the same studies again: '+repeats.join(', ')+'.');
      }
      if(s.do==='unind'){
        const removed=new Set();
        for(const [key,v] of studies){
          if(!s.list||s.list.some(x=>x.t===v.t&&(x.n==null||x.n===v.n))){
            removed.add(v.step);studies.delete(key);
          }
        }
        if(removed.size)warnings.push('Step '+n+' removes studies added in '+(removed.size===1?'step ':'steps ')+[...removed].join(', ')+'.');
      }
      if(onWarning&&warnings.length>start)onWarning(i,warnings.slice(start));
    });
    return warnings;
  }
  function warningSummary(steps){
    const warnings=setupWarnings(steps);
    if(!warnings.length)return '';
    return '\nCheck before applying — '+warnings.slice(0,2).join(' ')+(warnings.length>2?' Say “check chart setup” for all '+warnings.length+' warnings.':'');
  }
  const panelReview=/^(?:show pending panel (?:shift limits|interval gaps|bar ratios)|apply panels if (?:count is [2-4]|markets are distinct|grid is complete|panel [1-4] is [a-z0-9 ]+|intervals between (?:1m|5m|15m|30m|1h|4h|1d|1w) and (?:1m|5m|15m|30m|1h|4h|1d|1w)))$/;
  function reviewPanelGrid(previous,mode){
    const [step]=previous.steps,panels=step?.list;
    if(previous.historySource||previous.alertSource||previous.tour||previous.steps.length!==1||step?.do!=='charts'||
      !Array.isArray(panels)||panels.length<2||panels.length>4||panels.some(p=>!p.k||!intervalOrder.includes(p.tf))||
      new Set(panels.map(p=>p.k+':'+p.tf)).size!==panels.length)
      return {error:'Preview one comparison with distinct, explicit market and interval pairs.'};
    const markets=[...new Set(panels.map(p=>p.k))],ranks=panels.map(p=>intervalOrder.indexOf(p.tf));
    if(mode.endsWith('shift limits'))return {text:'Supported interval shifts • up to '+Math.min(...ranks)+' lower or '+(intervalOrder.length-1-Math.max(...ranks))+' higher.'};
    if(mode.endsWith('interval gaps')){
      let count=0;
      const lines=markets.map(k=>{
        const present=panels.filter(p=>p.k===k).map(p=>intervalOrder.indexOf(p.tf));
        const missing=intervalOrder.filter((_,i)=>i>Math.min(...present)&&i<Math.max(...present)&&!present.includes(i));
        count+=missing.length;
        return D.called(k)+' • '+(missing.join(', ')||'no internal gaps');
      });
      return {text:lines.join('\n')+'\nAdditional panels needed • '+count+(count+panels.length>4?' (exceeds four panels)':'')};
    }
    if(mode.endsWith('bar ratios')){
      const minutes={'1m':1,'5m':5,'15m':15,'30m':30,'1h':60,'4h':240};
      if(panels.some(p=>!minutes[p.tf]))return {error:'Use explicit intraday intervals for nominal bar ratios.'};
      const gcd=(a,b)=>b?gcd(b,a%b):a;
      const base=minutes[panels[0].tf];
      return {text:'Nominal bar durations relative to panel 1\n'+panels.map((p,i)=>{
        const n=minutes[p.tf],div=gcd(n,base);
        return 'Panel '+(i+1)+' • '+n/div+':'+base/div;
      }).join('\n')};
    }
    const condition=mode.slice('apply panels if '.length);
    let pass=false,m;
    if(condition==='markets are distinct')pass=markets.length===panels.length;
    else if(condition==='grid is complete')pass=markets.length*new Set(ranks).size===panels.length;
    else if((m=/^count is ([2-4])$/.exec(condition)))pass=panels.length===Number(m[1]);
    else if((m=/^panel ([1-4]) is (.+) (1m|5m|15m|30m|1h|4h|1d|1w)$/.exec(condition))){
      const p=panels[Number(m[1])-1];
      pass=!!p&&p.tf===m[3]&&p.k===symbol(m[2]);
    }else if((m=/^intervals between (\S+) and (\S+)$/.exec(condition))){
      const a=intervalOrder.indexOf(m[1]),b=intervalOrder.indexOf(m[2]);
      pass=a>=0&&ranks.every(i=>i>=a&&i<=b);
    }
    return pass?{passed:true}:{error:'Panel condition not met. Check the pending comparison.'};
  }
  function previewBoundary(previous,mode,env){
    const steps=previous.steps;
    if(panelReview.test(mode)){
      const check=reviewPanelGrid(previous,mode);
      if(check.passed)return previewBoundary(previous,'apply chart setup if no warnings',env);
      PREVIEWS.set(env,previous);
      return {ok:!check.error,go:null,text:(check.error||check.text)+' Preview unchanged.'};
    }
    if(studyGridGate.test(mode)){
      const check=previous.historySource||previous.alertSource||previous.tour?{error:'Use a manual study preview.'}:alignStudyGrid(steps,mode);
      if(check.passed)return previewBoundary(previous,'apply chart setup if no warnings',env);
      PREVIEWS.set(env,previous);
      return {ok:false,go:null,text:check.error+' Preview unchanged.'};
    }
    if(studyGridRead.test(mode)){
      PREVIEWS.set(env,previous);
      const result=alignStudyGrid(steps,mode);
      return {ok:!result.error,go:null,text:result.error||result.text};
    }
    if(studyComparisonRead.test(mode)){
      PREVIEWS.set(env,previous);
      const result=transferStudies(structuredClone(steps),studyComparisonRead.exec(mode));
      return {ok:!result.error,go:null,text:result.error||result.text};
    }
    if(studyRead.test(mode)){
      PREVIEWS.set(env,previous);
      return inspectStudyStep(steps,mode);
    }
    if(levelGate.test(mode)){
      const manual=!previous.historySource&&!previous.alertSource&&!previous.tour&&steps.every(s=>s.do==='level');
      const check=manual?revisePrices(steps,mode):{error:'Preview only manual levels for this check.'};
      if(check.passed)return previewBoundary(previous,'apply chart setup if no warnings',env);
      PREVIEWS.set(env,previous);
      return {ok:false,go:null,text:check.error+' Preview unchanged.'};
    }
    if(levelInspection.test(mode)){
      PREVIEWS.set(env,previous);
      const result=revisePrices(steps,mode);
      return {ok:!result.error,go:null,text:result.error||result.text};
    }
    const selects=s=>s.do==='chart'||s.do==='charts'||(s.do==='layout'&&!s.save)||!!(s.market||s.frame);
    const removes=s=>s.do==='unind'||s.do==='unmark';
    if(/^(?:audit side by side on |append missing side by side on |(?:find|prioritize) .+ together$|transpose comparison views|audit comparison columns|queue comparison column |match market order of comparison view |order panels in comparison view |copy panel |retime comparison view |replace market in comparison view |find .+ in comparisons|prioritize .+ in comparisons|compare each against original panel \d+|merge comparison views \d+ and \d+|move panel \d+ from comparison view \d+ to view \d+|swap panel \d+ in comparison view \d+ with panel \d+ in view \d+|split comparison view \d+ after panel \d+|pack comparisons into (?:1 panel|[2-4] panels)|isolate panel \d+ from comparison view \d+|(?:diff|queue differences between) comparison views \d+ and \d+|show comparison gaps|append missing comparison pairs|audit comparison switches|align comparison positions|minimize comparison switches|deduplicate pending comparisons|redo comparison edit|show comparison coverage|revisit applied comparison \d+|remove reviewed panels from comparisons|pin original panel |exclude (?:market|interval) |regroup comparisons by |read .+ for comparison view |show comparison progress|apply next comparison|skip comparison view |order comparison views |undo comparison edit|preview return to original comparison)/.test(mode)){
      PREVIEWS.set(env,previous);
      if(!previous.tour)return {ok:false,go:null,text:'Preview a comparison by market or interval first.'};
      const panels=s=>s.list||[{k:s.market,tf:s.frame}];
      const view=list=>list.length===1?{do:'chart',market:list[0].k,frame:list[0].tf}:{do:'charts',market:list[0].k,list};
      const reading=/^read (news|price|levels|trend) for comparison view (\d+)$/.exec(mode);
      if(reading){
        const selected=steps[Number(reading[2])-1],intent=reading[1];
        if(!selected)return {ok:false,go:null,text:'Choose a pending comparison view.'};
        const markets=[...new Set(panels(selected).map(p=>p.k))];
        return run(markets.map(market=>({do:'ask',market,requiresChart:true,ask:{intent,market,...(intent==='news'?{period:'today',key:null}:{})}})),env);
      }
      const reviewed=previous.completed;
      const keyOf=p=>p.k+':'+p.tf;
      let arranged;
      if(/^(transpose comparison views|audit comparison columns|queue comparison column |match market order of comparison view )/.test(mode)){
        const rows=steps.slice(0,steps.length-Number(previous.tour.restore)).map(panels);
        const fail=text=>({ok:false,go:null,text});
        if(rows.length<2)return fail('Keep at least two pending views before the return.');
        const width=Math.max(...rows.map(row=>row.length)),index=Number(mode.split(' ').at(-1))-1;
        const columns=Array.from({length:width},(_,i)=>rows.map(row=>row[i]));
        if(mode==='audit comparison columns'){
          const lines=columns.map((col,i)=>{
            const present=col.filter(Boolean),missing=col.flatMap((p,j)=>p?[]:[j+1]);
            const markets=new Set(present.map(p=>p.k)),intervals=new Set(present.map(p=>p.tf));
            return 'Column '+(i+1)+' • '+(markets.size===1?name(present[0].k):markets.size+' markets')+' • '+
              (intervals.size===1?present[0].tf:intervals.size+' intervals')+(missing.length?' • missing in views '+missing.join(', '):'');
          });
          return {ok:true,go:null,text:lines.join('\n')};
        }
        if(mode.startsWith('match')){
          if(!rows[index])return fail('Choose a pending reference view before the return.');
          const order=rows[index].map(p=>p.k);
          if(new Set(order).size!==width||rows.some(row=>row.length!==width||new Set(row.map(p=>p.k)).size!==width||row.some(p=>!order.includes(p.k))))
            return fail('Each pending view needs the same markets, once each.');
          arranged=rows.map(row=>view(order.map(k=>row.find(p=>p.k===k))));
        }else if(mode.startsWith('queue')){
          const col=columns[index];
          if(!col||col.some(p=>!p))return fail('Choose a column present in every pending view.');
          const unique=[...new Map(col.map(p=>[keyOf(p),p])).values()];
          if(unique.length<2)return fail('This column repeats a single chart.');
          arranged=[];
          while(unique.length)arranged.push(view(unique.splice(0,4)));
          arranged.push(...steps.slice(0,rows.length));
        }else{
          if(rows.length>4||rows.some(row=>row.length!==width))return fail('Transpose needs up to four equal-width views.');
          if(columns.some(col=>new Set(col.map(keyOf)).size!==col.length))return fail('A transposed view would duplicate a panel.');
          arranged=columns.map(view);
        }
      }
      if(['audit comparison switches','align comparison positions','minimize comparison switches'].includes(mode)){
        if(!reviewed)return {ok:false,go:null,text:'Earlier views unavailable. Start a fresh comparison.'};
        const start=reviewed.length?panels(reviewed.at(-1)):previous.tour.source;
        const rows=steps.map(panels),count=rows.length-Number(previous.tour.restore);
        const changes=(a,b)=>{
          let cost=Math.abs(a.length-b.length);
          for(let i=0;i<Math.min(a.length,b.length);i++)if(keyOf(a[i])!==keyOf(b[i]))cost++;
          return cost;
        };
        const costs=rows.map((row,i)=>changes(i?rows[i-1]:start,row));
        const total=costs.reduce((n,x)=>n+x,0);
        if(mode==='audit comparison switches')return {ok:true,go:null,text:['Changed panel positions • '+total,
          ...costs.map((n,i)=>(i===count?'Return':'View '+(i+1))+' • '+n)].join('\n')};
        if(!count)return {ok:false,go:null,text:'Only the return remains.'};
        if(mode==='align comparison positions'){
          let prior=start;
          arranged=rows.slice(0,count).map(row=>{
            const remaining=row.slice(),out=Array(row.length).fill(null);
            for(const exact of [true,false]){
              for(let i=0;i<Math.min(row.length,prior.length);i++){
                if(out[i])continue;
                const pos=remaining.findIndex(p=>exact?keyOf(p)===keyOf(prior[i]):p.k===prior[i].k);
                if(pos>=0)out[i]=remaining.splice(pos,1)[0];
              }
            }
            prior=out.map(p=>p||remaining.shift());
            return view(prior);
          });
        }else{
          if(count>12)return {ok:false,go:null,text:'Reduce the sequence to 12 pending views or fewer before optimizing.'};
          const distances=rows.concat([start]).map(a=>rows.map(b=>changes(a,b)));
          const width=rows.length+1,states=new Map();
          function best(last,mask){
            if(!mask)return {cost:previous.tour.restore?distances[last][count]:0};
            const key=mask*width+last;
            if(states.has(key))return states.get(key);
            let result={cost:Infinity};
            for(let i=0;i<count;i++)if(mask&(1<<i)){
              const cost=distances[last][i]+best(i,mask^(1<<i)).cost;
              if(cost<result.cost)result={cost,index:i};
            }
            states.set(key,result);return result;
          }
          let mask=(1<<count)-1,last=rows.length;
          if(best(last,mask).cost>=total)return {ok:true,go:null,text:'Already minimal • '+total+' changed panel positions. No edits made.'};
          arranged=[];
          while(mask){
            last=best(last,mask).index;
            arranged.push(steps[last]);mask^=1<<last;
          }
        }
      }
      let additions;
      const side=/^(audit|append missing) side by side on (.+)$/.exec(mode);
      const together=/^(find|prioritize) (.+?) and (.+) together$/.exec(mode);
      let priority;
      if(side||together){
        const fail=text=>({ok:false,go:null,text});
        if(!reviewed)return fail('Earlier views unavailable. Start a fresh comparison.');
        const pending=steps.slice(0,steps.length-Number(previous.tour.restore)).map(panels);
        const prior=reviewed.map(panels);
        if(side){
          const tf=frame(side[2]);
          if(!tf)return fail('Choose one supported interval.');
          const rows=prior.concat(pending).map(row=>new Set(row.filter(p=>p.tf===tf).map(p=>p.k)));
          const markets=[...new Set(rows.flatMap(row=>[...row]))];
          if(markets.length<2)return fail('Include at least two markets at that interval.');
          const missing=[];
          for(const [i,k] of markets.entries())for(const other of markets.slice(i+1)){
            if(!rows.some(row=>row.has(k)&&row.has(other)))missing.push([{k,tf},{k:other,tf}]);
          }
          if(side[1]==='audit'){
            const total=markets.length*(markets.length-1)/2;
            return {ok:true,go:null,text:[tf+' • '+(total-missing.length)+' of '+total+' market pairs together',
              ...missing.slice(0,12).map(([a,b])=>'Missing • '+name(a.k)+' / '+name(b.k)),
              ...(missing.length>12?[String(missing.length-12)+' more missing']:[])].join('\n')};
          }
          if(!missing.length)return fail('All market pairs already appear together at that interval.');
          if(steps.length+missing.length>16)return fail('Need '+missing.length+' more views. Finish pending views first to stay within 16.');
          additions=missing.map(view);
        }else{
          const a=symbol(together[2]),b=symbol(together[3]);
          if(!a||!b||a===b)return fail('Choose two different supported markets.');
          const matches=rows=>rows.flatMap((row,i)=>row.some(p=>p.k===a&&row.some(q=>q.k===b&&p.tf===q.tf))?[i+1]:[]);
          const ids=matches(pending);
          if(together[1]==='find')return {ok:true,go:null,text:'Same interval • applied views '+(matches(prior).join(', ')||'none')+' • pending views '+(ids.join(', ')||'none')};
          if(!ids.length)return fail('No pending view compares these markets at the same interval.');
          priority=new Set(ids);
        }
      }
      if(mode==='show comparison gaps'||mode==='append missing comparison pairs'){
        if(!reviewed)return {ok:false,go:null,text:'Earlier views unavailable. Start a fresh comparison.'};
        const all=reviewed.concat(steps.slice(0,steps.length-Number(previous.tour.restore))).flatMap(panels);
        const markets=new Set(all.map(p=>p.k)),frames=new Set(all.map(p=>p.tf)),present=new Set(all.map(keyOf));
        const missing=[...markets].map(k=>[...frames].map(tf=>({k,tf})).filter(p=>!present.has(keyOf(p)))).filter(row=>row.length);
        if(!missing.length)return {ok:mode==='show comparison gaps',go:null,text:'No missing combinations across reviewed and pending views. Return excluded.'};
        if(mode==='show comparison gaps')return {ok:true,go:null,text:'Missing across reviewed and pending views (return excluded)\n'+missing.map(row=>name(row[0].k)+' • '+row.map(p=>p.tf).join(', ')).join('\n')};
        additions=[];
        for(const row of missing)for(let i=0;i<row.length;i+=4)additions.push(view(row.slice(i,i+4)));
      }
      const contrast=/^(diff|queue differences between) comparison views (\d+) and (\d+)$/.exec(mode);
      if(contrast){
        const a=Number(contrast[2])-1,b=Number(contrast[3])-1,limit=steps.length-Number(previous.tour.restore);
        if(a===b||[a,b].some(i=>i<0||i>=limit))return {ok:false,go:null,text:'Choose two distinct pending views, excluding the return.'};
        const left=panels(steps[a]),right=panels(steps[b]);
        const has=(list,p)=>list.some(q=>keyOf(q)===keyOf(p));
        const shared=left.filter(p=>has(right,p)),first=left.filter(p=>!has(right,p)),second=right.filter(p=>!has(left,p));
        const labels=row=>row.map(p=>name(p.k)+' '+p.tf).join(', ')||'none';
        if(contrast[1]==='diff')return {ok:true,go:null,text:'Both • '+labels(shared)+'\nView '+(a+1)+' only • '+labels(first)+'\nView '+(b+1)+' only • '+labels(second)};
        const unique=first.concat(second);
        if(!unique.length)return {ok:false,go:null,text:'These views contain the same panels.'};
        additions=[view(unique.slice(0,4))];
        if(unique.length>4)additions.push(view(unique.slice(4)));
      }
      const lookup=/^(find|prioritize) (.+) in comparisons$/.exec(mode);
      if(lookup){
        const words=lookup[2].split(/\s+/);
        const matches=[];
        for(let i=1;i<words.length;i++){
          const k=symbol(words.slice(0,i).join(' ')),tf=frame(words.slice(i).join(' '));
          if(k&&tf)matches.push({k,tf});
        }
        if(matches.length!==1)return {ok:false,go:null,text:'Specify one market and one interval, for example Gold 15m.'};
        const target=keyOf(matches[0]);
        const positions=views=>views.flatMap((step,i)=>panels(step).some(p=>keyOf(p)===target)?[i+1]:[]);
        const pending=positions(steps.slice(0,steps.length-Number(previous.tour.restore)));
        if(lookup[1]==='find'){
          const prior=reviewed?(positions(reviewed).join(', ')||'none'):'unavailable';
          return {ok:true,go:null,text:'Applied views: '+prior+'\nPending views: '+(pending.join(', ')||'none')+' (return excluded)'};
        }
        if(!pending.length)return {ok:false,go:null,text:'No pending comparison contains that pair.'};
        priority=new Set(pending);
      }
      if(mode==='show comparison coverage'){
        if(!reviewed)return {ok:false,go:null,text:'Earlier views unavailable. Start a fresh comparison.'};
        const seen=new Set(reviewed.flatMap(panels).map(keyOf));
        const queued=steps.slice(0,steps.length-Number(previous.tour.restore)).flatMap(panels).map(keyOf);
        const fresh=new Set(queued.filter(k=>!seen.has(k)));
        return {ok:true,go:null,text:seen.size+' distinct pairs reviewed • '+fresh.size+' new pairs pending • '+(queued.length-fresh.size)+' repeated panels pending (return excluded)'};
      }
      if(mode!=='show comparison progress'&&mode!=='apply next comparison'){
        const fail=text=>({ok:false,go:null,text});
        const count=steps.length-Number(previous.tour.restore);
        let next=steps.slice(),restore=previous.tour.restore;
        if(mode==='undo comparison edit'||mode==='redo comparison edit'){
          const undo=mode.startsWith('undo');
          const last=(undo?previous.past:previous.future).pop();
          if(!last)return fail('No pending comparison edit to '+(undo?'undo':'redo')+'.');
          (undo?previous.future:previous.past).push({steps,restore});
          next=last.steps;restore=last.restore;
        }else{
          if(/^(order panels |copy panel |retime comparison |replace market )/.test(mode)){
            const ids=mode.match(/\d+/g).map(n=>Number(n)-1);
            const copy=mode.startsWith('copy'),index=copy?ids[2]:ids[0];
            if(!(index>=0&&index<count))return fail('Choose a pending view before the return.');
            let list=panels(steps[index]).slice();
            if(copy){
              const source=ids[1]<count&&steps[ids[1]],panel=source&&panels(source)[ids[0]];
              if(!panel||list.length>=4)return fail('Choose an existing panel and a destination with space.');
              list.push(panel);
            }else if(mode.startsWith('order')){
              const order=ids.slice(1);
              if(order.length!==list.length||new Set(order).size!==list.length||order.some(i=>!list[i]))return fail('List each panel once.');
              list=order.map(i=>list[i]);
            }else if(mode.startsWith('retime')){
              const tf=frame(mode.slice(mode.indexOf(' to ')+4));
              if(!tf)return fail('Choose one supported interval.');
              list=list.map(p=>({...p,tf}));
            }else{
              const k=symbol(mode.slice(mode.indexOf(' with ')+6));
              if(!k||!list[ids[1]])return fail('Choose one supported market and an existing panel.');
              list[ids[1]]={...list[ids[1]],k};
            }
            if(new Set(list.map(keyOf)).size!==list.length)return fail('This would duplicate a panel in the same view.');
            next[index]=view(list);
          }else if(arranged){
            next.splice(0,count,...arranged);
          }else if(additions){
            next.splice(contrast?0:count,0,...additions);
          }else if(priority){
            const views=steps.slice(0,count);
            next.splice(0,count,...views.filter((_,i)=>priority.has(i+1)),...views.filter((_,i)=>!priority.has(i+1)));
          }else if(mode.startsWith('compare each against')){
            const anchor=previous.tour.source[Number(mode.split(' ').at(-1))-1];
            if(!anchor)return fail('Choose a panel from the original comparison.');
            const unique=new Map(steps.slice(0,count).flatMap(panels).map(p=>[keyOf(p),p]));
            unique.delete(keyOf(anchor));
            if(!unique.size)return fail('No other pending panels to compare.');
            if(unique.size+Number(restore)>16)return fail('Exclude a market or interval first to stay within 16 views.');
            next.splice(0,count,...[...unique.values()].map(p=>view([anchor,p])));
          }else if(/^(move panel|swap panel|split comparison view|pack comparisons)/.test(mode)){
            const groups=steps.slice(0,count).map(s=>panels(s).slice());
            const ids=mode.match(/\d+/g).map(Number);
            if(mode.startsWith('pack')){
              const ordered=groups.flat();
              groups.length=0;
              for(const p of ordered){
                const last=groups.at(-1);
                if(!last||last.length===ids[0]||last.some(q=>keyOf(q)===keyOf(p)))groups.push([p]);
                else last.push(p);
              }
            }else if(mode.startsWith('split')){
              const [row,cut]=ids,group=groups[row-1];
              if(!group||cut<1||cut>=group.length)return fail('Split between two panels of a pending view, excluding the return.');
              groups.splice(row,0,group.splice(cut));
            }else{
              const [a,i,b,j]=ids.map(n=>n-1);
              const from=groups[i],move=mode.startsWith('move'),to=groups[move?b:j];
              if(!from?.[a]||!to||from===to||(!move&&!to[b]))return fail('Choose valid panels in two different pending views, excluding the return.');
              if(move){
                if(to.length>=4)return fail('The destination already has four panels.');
                to.push(from.splice(a,1)[0]);
                if(!from.length)groups.splice(i,1);
              }else [from[a],to[b]]=[to[b],from[a]];
              if([from,to].some(row=>new Set(row.map(keyOf)).size!==row.length))return fail('That would duplicate a panel in the same view.');
            }
            next.splice(0,count,...groups.map(view));
          }else if(mode.startsWith('merge comparison')){
            const [a,b]=mode.match(/\d+/g).map(n=>Number(n)-1);
            if(a===b||[a,b].some(i=>i<0||i>=count))return fail('Choose two different pending views, excluding the return.');
            const merged=[...new Map([a,b].flatMap(i=>panels(steps[i])).map(p=>[keyOf(p),p])).values()];
            if(merged.length>4)return fail('The merged view would exceed four panels.');
            next.splice(Math.max(a,b),1);
            next[Math.min(a,b)]=view(merged);
          }else if(mode.startsWith('isolate panel')){
            const [a,b]=mode.match(/\d+/g).map(n=>Number(n)-1);
            const focus=b>=0&&b<count&&panels(steps[b])[a];
            if(!focus)return fail('Choose a panel in a pending comparison, excluding the return.');
            if(steps.length>=16)return fail('Finish a view before adding a single chart.');
            next.unshift(view([focus]));
          }else if(mode==='deduplicate pending comparisons'){
            const seen=new Set(),groups=[];
            for(const step of steps.slice(0,count)){
              const fresh=panels(step).filter(p=>{
                const key=keyOf(p);
                if(seen.has(key))return false;
                seen.add(key);return true;
              });
              if(fresh.length)groups.push(view(fresh));
            }
            next.splice(0,count,...groups);
          }else if(mode.startsWith('revisit applied')){
            const prior=reviewed?.[Number(mode.split(' ').at(-1))-1];
            if(!prior)return fail('Choose an applied comparison from this sequence.');
            if(steps.length>=16)return fail('Finish a pending view before adding another.');
            next.unshift(structuredClone(prior));
          }else if(mode==='remove reviewed panels from comparisons'){
            if(!reviewed?.length)return fail('No reviewed views available.');
            const seen=new Set(reviewed.flatMap(panels).map(keyOf));
            const fresh=steps.slice(0,count).map(s=>panels(s).filter(p=>!seen.has(keyOf(p)))).filter(list=>list.length);
            if(!fresh.length&&!restore)return fail('All remaining panels were reviewed. Cancel the setup to stop.');
            next.splice(0,count,...fresh.map(view));
          }else if(/^(pin original|exclude |regroup )/.test(mode)){
            const groups=steps.slice(0,count).map(panels);
            if(!groups.length)return fail('Only the return view remains.');
            let updated;
            if(mode.startsWith('pin')){
              const p=previous.tour.source[Number(mode.split(' ')[3])-1];
              if(!p)return fail('Choose a panel number from the original comparison.');
              updated=groups.map(list=>[p,...list.filter(q=>q.k!==p.k||q.tf!==p.tf)]);
              if(updated.some(list=>list.length>4))return fail('The reference would exceed four panels. No views changed.');
            }else if(mode.startsWith('exclude')){
              const [,kind,value]=/^exclude (market|interval) (.+) from comparisons$/.exec(mode);
              const key=kind==='market'?'k':'tf',target=key==='k'?symbol(value):frame(value);
              if(!target)return fail('Specify one supported market or interval.');
              updated=groups.map(list=>list.filter(p=>p[key]!==target)).filter(list=>list.length);
              if(!updated.length)return fail('Leave at least one comparison.');
            }else{
              const key=mode.endsWith('market')?'k':'tf',buckets=new Map();
              for(const p of groups.flat()){
                if(!buckets.has(p[key]))buckets.set(p[key],new Map());
                buckets.get(p[key]).set(p.k+':'+p.tf,p);
              }
              updated=[];
              for(const bucket of buckets.values()){
                const list=[...bucket.values()];
                for(let i=0;i<list.length;i+=4)updated.push(list.slice(i,i+4));
              }
            }
            next.splice(0,count,...updated.map(view));
          }else if(mode==='preview return to original comparison'){
            const list=previous.tour.source;
            next=[{do:'charts',market:list[0].k,list:structuredClone(list)}];restore=true;
          }else if(mode.startsWith('skip')){
            const i=Number(mode.split(' ').at(-1))-1;
            if(i<0||i>=count||steps.length<2)return fail('Choose a pending view before the return step and leave at least one view.');
            next.splice(i,1);
          }else{
            const order=mode.match(/\d+/g).map(n=>Number(n)-1);
            if(order.length!==count||new Set(order).size!==count||order.some(i=>i<0||i>=count))return fail('List each pending view once, excluding the return step.');
            next.splice(0,count,...order.map(i=>steps[i]));
          }
          if(next.length>16)return fail('This edit would exceed 16 views. Remove some views first.');
          if(same(next,steps))return fail('The comparison sequence is unchanged.');
          previous.future=[];
          previous.past.push({steps,restore:previous.tour.restore});
          if(previous.past.length>10)previous.past.shift();
        }
        previous.steps=next;previous.tour.restore=restore;
        previous.text='Pending comparison views\n'+next.map((s,i)=>(i+1)+'. '+(restore&&i===next.length-1?'Return • ':'')+setupLine(s)).join('\n')+
          '\nSay “apply next comparison” before the original deadline.';
        return {ok:true,go:null,text:previous.text};
      }
      if(mode==='show comparison progress'){
        const applied=previous.completed?.filter(s=>['chart','charts'].includes(s.do)).length;
        return {ok:true,go:null,text:(applied==null?'Earlier count unavailable':applied+' applied')+' • '+steps.length+' pending\n'+steps.map((s,i)=>(i+1)+'. '+(previous.tour.restore&&i===steps.length-1?'Return • ':'')+setupLine(s)).join('\n')};
      }
      PREVIEWS.delete(env);
      return applyStage(previous,1,env);
    }
    if(['audit replay hindsight','audit replay market overlap','find matched replay dates','audit replay study workload','audit replay study confounds','audit replay chronology','audit replay study spans','audit replay chart switches','audit replay study coverage','compare replay studies by date','audit replay coverage','audit replay weekends','compare next replay','audit replay consistency'].includes(mode)){
      PREVIEWS.set(env,previous);
      const fail=text=>({ok:false,go:null,text}),reply=lines=>({ok:true,go:null,text:lines.join('\n')});
      if(!previous.completed)return fail('Earlier replay steps unavailable.');
      const series=replaySeries([...previous.completed,...steps]);
      if(!series||series.groups.some(([s])=>!s.date))return fail('Choose a dated series of replay starts and optional studies.');
      const {groups}=series,done=previous.completed.filter(s=>s.do==='replay'&&!s.off).length;
      const label=s=>name(s.market)+' '+s.frame;
      const topics=g=>new Set(g.slice(1).flatMap(s=>s.list.map(studyLabel)));
      const position=i=>i<done?'Started '+(i+1):'Pending '+(i-done+1);
      if(mode==='audit replay hindsight'){
        const latest=new Map(),lines=[];
        groups.forEach(([s],i)=>{
          const peak=latest.get(s.market);
          if(peak&&s.date<peak.s.date)lines.push(position(i)+' • '+label(s)+' '+s.date+' follows '+position(peak.i)+' '+peak.s.frame+' '+peak.s.date+' on the same market.');
          if(!peak||s.date>peak.s.date)latest.set(s.market,{s,i});
        });
        return reply(lines.length?[...lines,'Earlier dates may be influenced by later observations. Review the order before starting.']:['No return to earlier dates on the same market in this sequence.']);
      }
      if(mode==='audit replay market overlap'){
        const visits=new Map(),lines=[];
        groups.forEach(([s],i)=>{
          const k=s.market+':'+s.date;
          if(!visits.has(k))visits.set(k,[]);
          visits.get(k).push({s,i});
        });
        for(const rows of visits.values()){
          const {s}=rows[0];
          if(new Set(rows.map(x=>x.s.frame)).size>1)lines.push(name(s.market)+' '+s.date+' • '+rows.map(x=>x.s.frame+' '+position(x.i)).join(', '));
        }
        return reply(lines.length?[...lines,'Multiple intervals share a market date. Count them as one market date when measuring coverage.']:['No same-market date spans multiple intervals.']);
      }
      if(mode==='find matched replay dates'){
        const lines=[];
        for(const {date} of replayGrid(groups).dates.values()){
          const sets=new Map();
          groups.forEach((g,i)=>{
            if(g[0].date!==date)return;
            const key=[...topics(g)].sort().join(', ');
            if(!key)return;
            if(!sets.has(key))sets.set(key,[]);
            sets.get(key).push(i);
          });
          for(const [key,indices] of sets){
            if(replayGrid(indices.map(i=>groups[i])).pairs.size<2)continue;
            lines.push(date+' • '+key+' • '+indices.map(i=>position(i)+' '+label(groups[i][0])).join(', '));
          }
        }
        return reply(lines.length?[...lines,'Matches use requested study sets only. Equal periods can span different durations.']:['No date has two distinct charts with matching nonempty study sets.']);
      }
      if(mode==='audit replay study workload'){
        const totals=new Map();
        groups.forEach((g,i)=>{
          const k=label(g[0]);
          if(!totals.has(k))totals.set(k,{started:0,pending:0,peak:0});
          const t=totals.get(k),n=g.slice(1).reduce((sum,s)=>sum+s.list.length,0);
          t[i<done?'started':'pending']+=n;t.peak=Math.max(t.peak,n);
        });
        return reply(['Requested additions by replay group, excluding existing overlays.',...[...totals].sort((a,b)=>b[1].pending-a[1].pending).map(([k,t])=>k+' • additions in started groups '+t.started+' • additions in pending groups '+t.pending+' • peak per start '+t.peak)]);
      }
      if(mode==='audit replay study confounds'){
        const lines=[],charts=replayGrid(groups).pairs;
        if(charts.size<2)return fail('Choose at least two charts to check for chart-specific study assignments.');
        for(const study of new Set(groups.flatMap(g=>[...topics(g)]))){
          const withStudy=[],without=[];
          for(const [p] of charts.values()){
            const rows=groups.filter(([s])=>s.market===p.market&&s.frame===p.frame);
            const n=rows.filter(g=>topics(g).has(study)).length;
            if(n===rows.length)withStudy.push(label(p));
            if(!n)without.push(label(p));
          }
          if(withStudy.length&&without.length)lines.push(study+' • always on '+withStudy.join(', ')+' • absent on '+without.join(', '));
        }
        return reply(lines.length?[...lines,'Chart and study settings vary together. A difference cannot be attributed to the study alone.']:['No always-versus-never split in the requested studies across charts.']);
      }
      if(mode==='audit replay chronology'){
        const last=new Map(),lines=[];
        groups.forEach(([s],i)=>{
          const key=s.market+':'+s.frame,prior=last.get(key);
          if(prior){
            const gap=prior.days-s.days;
            lines.push(label(s)+' • '+position(i)+' • '+prior.date+' → '+s.date+' • '+(gap===0?'same date':Math.abs(gap)+' calendar days '+(gap>0?'forward':'backward')));
          }
          last.set(key,s);
        });
        return reply(lines.length?lines:['No repeated chart and interval to compare.']);
      }
      if(mode==='audit replay study spans'){
        const minutes={'1m':1,'5m':5,'15m':15,'30m':30,'1h':60,'4h':240};
        const lines=groups.map((g,i)=>{
          const s=g[0],items=g.slice(1).flatMap(step=>step.list);
          const spans=items.map(item=>{
            const duration=minutes[s.frame]*item.n;
            return studyLabel(item)+' • '+(safeStudyLabel(item)&&duration?duration+' nominal minutes':'duration unverified');
          });
          return position(i)+' • '+label(s)+' • '+(spans.join(', ')||'No study additions');
        });
        return reply([...lines,'Period times bar length only. Session gaps and indicator warmup are excluded.']);
      }
      if(mode==='audit replay chart switches'){
        let markets=0,frames=0;
        const lines=[];
        for(let i=1;i<groups.length;i++){
          const a=groups[i-1][0],b=groups[i][0];
          if(a.market!==b.market)markets++;
          if(a.frame!==b.frame)frames++;
          if(a.market!==b.market||a.frame!==b.frame)lines.push(position(i)+' • '+label(a)+' → '+label(b));
        }
        return reply(['Market changes '+markets+' • interval changes '+frames,...lines]);
      }
      if(mode==='audit replay study coverage'){
        const byStudy=new Map();
        groups.forEach((g,i)=>{
          for(const study of topics(g)){
            if(!byStudy.has(study))byStudy.set(study,[]);
            byStudy.get(study).push(position(i));
          }
        });
        return reply(byStudy.size?[...byStudy].map(([study,positions])=>study+' • '+positions.length+' of '+groups.length+' starts • '+positions.join(', ')):['No study additions in this series.']);
      }
      if(mode==='audit replay weekends'){
        const lines=[];
        groups.forEach(([s],i)=>{
          const day=new Date(s.date+'T00:00:00Z').getUTCDay();
          if(day===0||day===6)lines.push(position(i)+' • '+label(s)+' • '+s.date+(day?' Saturday':' Sunday'));
        });
        return reply([...(lines.length?lines:['No weekend dates.']),'Calendar only. Market hours and holidays are unverified.']);
      }
      if(mode==='audit replay coverage'){
        const {dates,pairs}=replayGrid(groups),lines=[];
        for(const {date} of dates.values())for(const [p] of pairs.values()){
          const hits=groups.flatMap(([s],i)=>s.date===date&&s.market===p.market&&s.frame===p.frame?[position(i)]:[]);
          lines.push(date+' • '+label(p)+' • '+(hits.join(', ')||'Missing'));
        }
        return reply(lines);
      }
      const diff=(a,b)=>[...a].filter(x=>!b.has(x)).join(', ')||'none';
      const delta=(a,b)=>'Added • '+diff(topics(b),topics(a))+' | Omitted • '+diff(topics(a),topics(b));
      if(mode==='compare replay studies by date'){
        const baseline=new Map(),lines=[];
        for(const g of groups){
          const s=g[0],first=baseline.get(s.date);
          if(!first){baseline.set(s.date,g);continue;}
          lines.push(s.date+' • '+label(first[0])+' → '+label(s)+' • '+delta(first,g));
        }
        return lines.length?reply(lines):fail('Choose a series with multiple starts on a shared date.');
      }
      if(mode==='compare next replay'){
        if(!done||!groups[done]||steps[0]?.do!=='replay')return fail('Finish a replay group and leave another queued first.');
        const a=groups[done-1],b=groups[done],gap=a[0].days-b[0].days;
        return reply([label(a[0])+' '+a[0].date+' → '+label(b[0])+' '+b[0].date,
          gap===0?'Same date':Math.abs(gap)+' calendar days '+(gap>0?'later':'earlier'),delta(a,b)]);
      }
      const seen=new Map(),lines=[];
      groups.forEach((g,i)=>{
        const s=g[0],key=s.market+':'+s.frame,prior=seen.get(key);
        if(prior){
          const changed=!same([...topics(prior)].sort(),[...topics(g)].sort());
          lines.push(label(s)+' '+prior[0].date+' → '+s.date+' • '+(changed?delta(prior,g):'Same studies'));
        }
        seen.set(key,g);
      });
      return lines.length?reply(lines):fail('Choose at least two replays for the same instrument and interval.');
    }
    if(['show replay progress','check replay grid','show replay date gaps','compare replay studies'].includes(mode)){
      PREVIEWS.set(env,previous);
      const series=replaySeries(steps);
      if(!series)return {ok:false,go:null,text:'Choose a pending series of replay starts and optional studies.'};
      const {groups,exitFirst}=series;
      if(mode==='check replay grid'||mode==='show replay date gaps'){
        if(groups.some(([s])=>!s.date))return {ok:false,go:null,text:'Choose explicit calendar dates first.'};
        const {dates,pairs,missing}=replayGrid(groups);
        if(mode==='check replay grid'){
          const lines=[...dates.values()].map(s=>s.date+' • missing '+(missing(s).map(([p])=>name(p.market)+' '+p.frame).join(', ')||'none'));
          return {ok:true,go:null,text:'Pending selections only • '+pairs.size+' charts\n'+lines.join('\n')};
        }
        const ordered=[...dates.values()].sort((a,b)=>b.days-a.days);
        if(ordered.length<2)return {ok:false,go:null,text:'Choose two distinct replay dates.'};
        return {ok:true,go:null,text:ordered.slice(1).map((s,i)=>ordered[i].date+' → '+s.date+' • '+(ordered[i].days-s.days)+' calendar days').join('\n')};
      }
      if(mode==='show replay progress'){
        const done=previous.completed?.filter(s=>s.do==='replay'&&!s.off).length;
        const lines=groups.map(([s],i)=>(i+1)+'. '+setupLine(s));
        return {ok:true,go:null,text:(done==null?'Earlier count unavailable':done+' started')+' • '+groups.length+' pending • '+Math.ceil((120000-env.now()+previous.at)/1000)+' seconds left\n'+
          (exitFirst?'Next replay exits the current replay first.\n':'')+lines.join('\n')};
      }
      if(groups.length<2)return {ok:false,go:null,text:'Choose at least two pending replays.'};
      const labels=groups.map(g=>new Set(g.slice(1).flatMap(s=>s.list.map(studyLabel))));
      const common=[...labels[0]].filter(name=>labels.every(set=>set.has(name)));
      const lines=labels.map((set,i)=>'Replay '+(i+1)+' extras • '+([...set].filter(name=>!common.includes(name)).join(', ')||'none'));
      return {ok:true,go:null,text:'Queued on every replay • '+(common.join(', ')||'none')+'\n'+lines.join('\n')};
    }
    if(['show completed chart steps','trace chart targets','audit layout sequence'].includes(mode)){
      PREVIEWS.set(env,previous);
      const done=previous.completed,lines=[];
      const describe=s=>s.do==='layout'?(s.save?'Save layout':'Load layout'):setupLine(s);
      if(mode==='show completed chart steps'){
        if(!done)return {ok:false,go:null,text:'Earlier steps unavailable.'};
        done.forEach((s,i)=>lines.push((i+1)+'. '+describe(s)));
        lines.push(done.length+' completed • '+steps.length+' pending');
      }else if(mode==='audit layout sequence'){
        const ids=new Map(),saved=new Map();
        done?.forEach((s,i)=>{
          if(s.do!=='layout')return;
          const key=s.name.toLowerCase();
          if(!ids.has(key))ids.set(key,ids.size+1);
          if(s.save)saved.set(key,'completed step '+(i+1));
        });
        steps.forEach((s,i)=>{
          if(s.do!=='layout')return;
          const key=s.name.toLowerCase();
          if(!ids.has(key))ids.set(key,ids.size+1);
          const prior=saved.get(key);
          lines.push('Step '+(i+1)+' • '+describe(s)+' '+ids.get(key)+(prior?(s.save?' • repeats save at ':' • follows save at ')+prior:''));
          if(s.save)saved.set(key,'step '+(i+1));
        });
        if(!lines.length)lines.push('No pending layout actions.');
      }else{
        let target='current chart';
        const trace=s=>{
          if(s.do==='layout'&&!s.save)target='loaded layout • target unknown';
          else if(s.do==='replay'&&s.off)target='after replay • target unknown';
          else if(s.do==='charts')target=s.list.map(p=>name(p.k)+' '+(p.tf||'unspecified interval')).join(' / ');
          else if(s.market||s.frame)target=(s.market?name(s.market):'current market')+' '+(s.frame||'unspecified interval');
          return target;
        };
        done?.forEach(trace);
        steps.forEach((s,i)=>lines.push('Step '+(i+1)+' • '+(s.do==='go'?'leave chart':trace(s))));
      }
      return {ok:true,go:null,text:lines.join('\n')};
    }
    if(mode==='preview guarded chart setup'||mode==='apply chart setup if no warnings'||mode==='apply chart setup before first warning'){
      const stop=text=>{
        PREVIEWS.set(env,previous);
        return {ok:false,go:null,text:text+' Preview unchanged.'};
      };
      if(!previous.completed)return stop('Earlier steps unavailable. Start a fresh preview.');
      const prior=previous.completed,all=prior.concat(steps),switches=new Map();
      const flagged=new Set();
      setupWarnings(all,i=>{if(i>=prior.length)flagged.add(i);});
      let boundary=-1,reason='';
      for(const [i,s] of all.entries()){
        if(selects(s)||s.do==='replay')switches.clear();
        const key=s.do==='tool'?s.k:s.do==='sight'&&s.k==='markup'?'structure':null;
        const reversed=key&&switches.has(key)&&switches.get(key)!==s.on;
        if(key)switches.set(key,s.on);
        if(i<prior.length)continue;
        if(s.do==='go'||s.do==='layout')reason='navigation or layout action';
        else if(removes(s))reason='chart removal';
        else if(reversed)reason='switch reversal';
        else if(flagged.has(i))reason='chart warning';
        if(reason){boundary=i-prior.length;break;}
      }
      if(mode==='preview guarded chart setup'){
        PREVIEWS.set(env,previous);
        const count=boundary<0?steps.length:boundary;
        const limit=previous.tour&&count>1?'Review one comparison at a time.':
          previous.historySource&&steps.slice(0,count).filter(s=>s.do==='replay'&&!s.off).length>1?'Review one replay at a time.':'';
        return {ok:true,go:null,text:(limit||('Ready before first stop • '+count+' of '+steps.length))+
          (boundary<0?'\nNo warning or protected action found.':'\nStop at pending step '+(boundary+1)+' • '+reason)+
          '\nNothing applied.'};
      }
      if(boundary<0){
        if(mode.endsWith('first warning'))return stop('No warning or protected action found.');
        return applyStage(previous,steps.length,env);
      }
      if(!boundary||mode.endsWith('no warnings'))return stop('Review pending step '+(boundary+1)+' • '+reason+'.');
      return applyStage(previous,boundary,env);
    }
    if(mode==='check chart setup'){
      PREVIEWS.set(env,previous);
      const notes=[],seen=new Map(),layouts=new Map();
      const prior=previous.completed||[];
      setupWarnings(prior.concat(steps),(i,items)=>{
        if(i<prior.length)return;
        for(const item of items)notes.push(prior.length?'Pending step '+(i-prior.length+1)+' • full sequence • '+item:item);
      },true);
      prior.forEach((s,i)=>{
        if(selects(s)||s.do==='replay')seen.clear();
        const key=s.do==='tool'?s.k:s.do==='sight'&&s.k==='markup'?'structure':null;
        if(key)seen.set(key,{step:'completed step '+(i+1),on:s.on});
        if(s.do==='layout'&&s.save)layouts.set(s.name.toLowerCase(),'completed step '+(i+1));
      });
      steps.forEach((s,i)=>{
        if(selects(s)||s.do==='replay')seen.clear();
        if(removes(s))notes.push('Step '+(i+1)+' removes chart content: '+setupLine(s)+'.');
        if(s.do==='layout'&&s.save){
          const key=s.name.toLowerCase();
          if(layouts.has(key))notes.push('Step '+(i+1)+' saves the same layout as '+layouts.get(key)+'.');
          layouts.set(key,'step '+(i+1));
        }
        const key=s.do==='tool'?s.k:s.do==='sight'&&s.k==='markup'?'structure':null;
        if(key){
          const last=seen.get(key);
          if(last&&last.on!==s.on)notes.push('Step '+(i+1)+' reverses '+last.step+': '+setupLine(s)+'.');
          seen.set(key,{step:'step '+(i+1),on:s.on});
        }
      });
      return {ok:true,go:null,text:(notes.join('\n')||'No removals, repeated layout saves or reversed switches detected.')+'\nPreview unchanged.'};
    }
    let count;
    if(mode==='preview next replay'||mode.startsWith('apply next replay')){
      count=steps[0]?.do==='replay'&&steps[0].off?1:0;
      if(steps[count]?.do!=='replay'||steps[count].off){
        PREVIEWS.set(env,previous);
        return {ok:false,go:null,text:'The next pending actions do not start a replay. Review the chart setup.'};
      }
      count++;
      while(steps[count]?.do==='ind'&&!selects(steps[count]))count++;
      const group=steps.slice(0,count),start=group.find(s=>s.do==='replay'&&!s.off);
      const keep=text=>{PREVIEWS.set(env,previous);return {ok:false,go:null,text:text+' Preview unchanged.'};};
      if(mode==='preview next replay'){
        PREVIEWS.set(env,previous);
        const lines=group.map((s,i)=>(i+1)+'. '+setupLine(s));
        lines.push((steps.length-count)+' steps would remain.');
        if(steps[count]?.do==='replay'&&steps[count].off)lines.push('Exit replay stays queued.');
        return {ok:true,go:null,text:lines.join('\n')+warningSummary(group)};
      }
      if(mode.startsWith('apply next replay if dated ')&&start.date!==mode.slice(-10))
        return keep('Next replay date • '+(start.date||'unconfirmed')+'.');
      const condition=mode.slice('apply next replay if '.length);
      if(condition.startsWith('between ')){
        const [lo,hi]=condition.slice(8).split(' and ');
        if(![lo,hi].every(d=>Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d)||lo>hi)
          return keep('Use a valid calendar range, earlier date first.');
        if(!start.date||start.date<lo||start.date>hi)return keep('The replay has no confirmed date within that range.');
      }
      if(['date covers every chart','same studies across this date','market untouched on this date'].includes(condition)||condition.startsWith('at least ')){
        const series=previous.completed&&replaySeries([...previous.completed,...steps]);
        if(!series||series.groups.some(([s])=>!s.date))return keep('Use a dated replay series with a known start history.');
        const prior=previous.completed.filter(s=>s.do==='replay'&&!s.off);
        if(condition==='date covers every chart'){
          const {missing}=replayGrid(series.groups);
          if(missing(start).length)return keep('This date is missing a chart in the series. Say “audit replay coverage”.');
        }else if(condition==='same studies across this date'){
          const rows=series.groups.filter(([s])=>s.date===start.date);
          const lists=rows.map(g=>g.slice(1).flatMap(s=>s.list.map(safeStudyLabel)).sort());
          if(replayGrid(rows).pairs.size<2||!lists[0].length||lists[0].includes(null)||lists.some(list=>!same(list,lists[0])))
            return keep('At least two charts must share identical study additions on that date.');
        }else if(condition==='market untouched on this date'){
          if(prior.some(s=>s.date===start.date&&s.market===start.market))
            return keep('This series already started that market on this date.');
        }else{
          const days=Number(condition.split(' ')[2]);
          const last=prior.filter(s=>s.market===start.market&&s.frame===start.frame).at(-1);
          if(!last||!Number.isSafeInteger(days)||days<1||Date.parse(start.date)-Date.parse(last.date)<days*86400000)
            return keep('The last replay on that chart is missing or the forward calendar gap is too short.');
        }
      }
      if(mode==='apply next replay if weekday'){
        const day=new Date(start.date+'T00:00:00Z').getUTCDay();
        if(!(day>=1&&day<=5))return keep('The next replay has no verified Monday through Friday date.');
      }
      if(mode.startsWith('apply next replay if chart is ')){
        const target=chartTarget(mode.slice('apply next replay if chart is '.length));
        if(!target?.market||!target.frame||target.market!==start.market||target.frame!==start.frame)return keep('Choose the exact market and interval shown in the next replay.');
      }
      if(mode.startsWith('apply next replay if studies are ')){
        const terms=mode.slice('apply next replay if studies are '.length).split(' and ');
        const actual=group.filter(s=>s.do==='ind').flatMap(s=>s.list.map(safeStudyLabel)).sort();
        if(terms.length>8||terms.some(x=>!/^(ema|sma|wma|hma|atr|rsi) [1-9]\d{0,2}$/.test(x))||
          !same(terms.map(x=>x.toUpperCase()).sort(),actual))return keep('The exact requested studies and periods must match the next replay.');
      }
      if(mode==='apply next replay if later date'||mode==='apply next replay if same date different market'){
        const prior=previous.completed?.filter(s=>s.do==='replay'&&!s.off).at(-1);
        if(!start.date||!prior?.date)return keep('A preceding dated replay and a dated next start are required.');
        if(mode.endsWith('later date')?start.date<=prior.date:
          start.date!==prior.date||!start.market||!prior.market||start.market===prior.market)return keep('The next chart and date do not meet that condition.');
      }
      if(mode==='apply next replay if studies match last on this chart'){
        const series=previous.completed&&replaySeries([...previous.completed,...group]);
        const comparable=series?.groups.filter(([s])=>s.market===start.market&&s.frame===start.frame);
        if(!start.market||!start.frame||!comparable||comparable.length<2)return keep('No earlier replay on this exact chart.');
        const labels=g=>g.slice(1).flatMap(s=>s.list.map(safeStudyLabel)).sort();
        const a=labels(comparable.at(-2)),b=labels(comparable.at(-1));
        if(!a.length||a.includes(null)||!same(a,b))return keep('Study assignments differ or are missing for this chart.');
      }
      if(mode==='apply next replay if studies match'){
        const series=previous.completed&&replaySeries([...previous.completed,...group]);
        if(!series||series.groups.length<2)return keep('Finish one comparable replay first.');
        const labels=g=>g.slice(1).flatMap(s=>s.list.map(safeStudyLabel)).sort();
        const before=labels(series.groups.at(-2)),after=labels(series.groups.at(-1));
        if(!before.length||before.includes(null)||!same(before,after))return keep('Study assignments differ or are missing. Say “compare next replay”.');
      }
    }else if(mode==='apply next chart group'||mode==='preview next chart group'){
      const first=steps[0];
      count=1;
      if(['level','ind','unind','sight','tool'].includes(first.do)){
        while(count<steps.length){
          const next=steps[count];
          if(selects(next)||next.do!==first.do||next.k!==first.k||next.on!==first.on||!!next.fromAlert!==!!first.fromAlert)break;
          count++;
        }
      }
      if(mode==='preview next chart group'){
        PREVIEWS.set(env,previous);
        const group=steps.slice(0,count);
        const lines=group.map((s,i)=>(i+1)+'. '+(s.do==='layout'?(s.save?'Save layout':'Load layout'):setupLine(s)));
        lines.push(steps.length-count===1?'1 step would remain.':(steps.length-count)+' steps would remain.');
        return {ok:true,go:null,text:lines.join('\n')+warningSummary(group)};
      }
    }else if(mode==='apply chart setup before removals')count=steps.findIndex(removes);
    else if(mode==='apply chart setup before loading a layout'){
      count=steps.findIndex(s=>s.do==='layout'&&!s.save);
      if(count===0){
        PREVIEWS.set(env,previous);
        return {ok:false,go:null,text:'The next step already loads a layout. The preview is unchanged.'};
      }
    }
    else if(mode==='apply chart setup before leaving')count=steps.findIndex(s=>s.do==='go');
    else count=steps.findIndex((s,i)=>i>0&&selects(s));
    if(count<=0){
      PREVIEWS.set(env,previous);
      return {ok:false,go:null,text:(count===0?(steps[0].do==='go'?'Only navigation remains.':'The next step removes chart content.'):'No matching stopping point found.')+' The preview is unchanged.'};
    }
    return applyStage(previous,count,env);
  }
  async function applyStage(previous,count,env){
    const pending=previous.steps;
    const beforeSave=count===null;
    if(beforeSave)count=pending.findIndex(s=>s.do==='layout'&&s.save);
    if(!Number.isInteger(count)||count<1||count>pending.length){
      PREVIEWS.set(env,previous);
      const explanation=beforeSave?(count<0?'No layout save is pending.':'The next step already saves a layout.'):'Choose a step from 1 to '+pending.length+'.';
      return {ok:false,go:null,text:explanation+' The preview is unchanged.'};
    }
    if(previous.tour&&count>1){
      PREVIEWS.set(env,previous);
      return {ok:false,go:null,text:'Review one view at a time. Say “apply next comparison”.'};
    }
    if(previous.historySource&&pending.slice(0,count).filter(s=>s.do==='replay'&&!s.off).length>1){
      PREVIEWS.set(env,previous);
      return {ok:false,go:null,text:'Review one replay at a time. Say “apply next replay”.'};
    }
    const remaining=pending.slice(count);
    const verify=previous.historySource&&(()=>{
      const time=env.now();
      return time>=previous.at&&time-previous.at<120000&&new Date(time).toDateString()===new Date(previous.at).toDateString()&&previous.historySource();
    });
    const result=await run(pending.slice(0,count),env,true,previous.alertSource,verify);
    if(result.ok&&result.go&&!remaining.length)return result;
    if(!result.ok||result.go){
      result.text+='\nPaused setup cleared. Review the chart before continuing.';
      return result;
    }
    const completed=previous.completed===null||((previous.completed?.length||0)+count)>16?null:[...(previous.completed||[]),...pending.slice(0,count)];
    if(!remaining.length){
      if(completed&&!previous.historySource)rememberSetup(env,completed);
      return result;
    }
    const now=env.now();
    let snap;
    try{if(env.onDesk?.())snap=env.snap();}catch(e){}
    if(!snap||now<previous.at||now-previous.at>=120000||
      (remaining.some(s=>s.do==='replay'&&!s.off)&&new Date(now).toDateString()!==new Date(previous.at).toDateString())){
      result.text+='\nThe remaining preview expired or could not be verified. No further steps are pending.';
      return result;
    }
    const text='Remaining chart steps\n'+remaining.map((s,i)=>(i+1)+'. '+setupLine(s)).join('\n')+
      (previous.tour?'\nSay “apply next comparison” before the original preview expires.':'\nSay “apply next chart step”, “apply chart setup” or “cancel chart setup” before the original preview expires.')+warningSummary(remaining);
    PREVIEWS.set(env,{steps:remaining,completed,tour:previous.tour,historySource:previous.historySource,alertSource:previous.alertSource,staged:true,snap:structuredClone(snap),text,at:previous.at,original:remaining,past:[],future:[]});
    result.text+='\n'+text;
    return result;
  }
  function matchingAlert(x,s){
    return (!s.market||s.market===x.k)&&(!s.dir||s.dir===x.d)&&(s.price==null||s.price===Number(x.p));
  }
  function alertLevels(env,filter){
    const alerts=env.alerts().filter(x=>matchingAlert(x,filter));
    const prices=[...new Set(alerts.map(x=>Number(x.p)).filter(p=>Number.isFinite(p)&&p>0))].sort((a,b)=>a-b);
    const pick=filter.selection;
    if(!pick)return prices;
    if(pick.method){
      const levels=prices.map(p=>priceUnits(p.toFixed(8)));
      if(levels.some((n,i)=>!n||n>BigInt(Number.MAX_SAFE_INTEGER)||Number(n)/1e8!==prices[i]))return [];
      const [a,b]=pick.args.map(priceUnits);
      if(pick.method==='tightest'){
        const n=Number(pick.args[0]);
        if(prices.length<n)return [];
        let best=0;
        for(let i=1;i+n<=levels.length;i++)
          if(levels[i+n-1]-levels[i]<levels[best+n-1]-levels[best])best=i;
        return prices.slice(best,best+n);
      }
      if(pick.method==='tick')return prices.filter((_,i)=>levels[i]%a===0n);
      if(pick.method==='gapEdges')return prices.filter((_,i)=>
        i>0&&levels[i]-levels[i-1]>=a||i+1<levels.length&&levels[i+1]-levels[i]>=a);
      if(pick.method==='runs'){
        const keep=new Set();
        for(let i=2;i<levels.length;i++)if(levels[i]-levels[i-1]===a&&levels[i-1]-levels[i-2]===a)
          for(let j=i-2;j<=i;j++)keep.add(j);
        return prices.filter((_,i)=>keep.has(i));
      }
      if(pick.method==='inner'){
        const inside=prices.filter((_,i)=>levels[i]>a&&levels[i]<b);
        return inside.length>=2?[inside[0],inside.at(-1)]:[];
      }
      if(pick.method==='ladder'){
        const start=levels.indexOf(a);
        if(start<0)return [];
        const lookup=new Map(levels.map((v,i)=>[v,prices[i]])),out=[];
        for(let v=a;lookup.has(v);v+=b)out.push(lookup.get(v));
        return out.length>=2?out:[];
      }
      if(pick.method==='median'&&prices.length){
        const mid=Math.floor(prices.length/2);
        return prices.slice(prices.length%2?mid:mid-1,mid+1);
      }
      if(pick.method==='dense'){
        let start=0,best=0,count=1;
        for(let end=0;end<levels.length;end++){
          while(levels[end]-levels[start]>a)start++;
          if(end-start+1>count){best=start;count=end-start+1;}
        }
        return count>1?prices.slice(best,best+count):[];
      }
      if(pick.method==='symmetric'){
        const present=new Set(levels);
        return prices.filter((_,i)=>levels[i]!==a&&present.has(2n*a-levels[i]));
      }
      if(pick.method==='overlap'||pick.method==='directional'){
        const upper=new Set(alerts.filter(x=>x.d==='a').map(x=>Number(x.p)));
        const lower=new Set(alerts.filter(x=>x.d==='b').map(x=>Number(x.p)));
        if(pick.method==='directional'){
          const lo=prices.filter((p,i)=>levels[i]<a&&lower.has(p)).at(-1);
          const hi=prices.find((p,i)=>levels[i]>a&&upper.has(p));
          return lo&&hi?[lo,hi]:[];
        }
        return prices.filter(p=>upper.has(p)&&lower.has(p));
      }
      if(pick.method==='edges'||pick.method==='isolated'){
        return prices.filter((_,i)=>{
          const left=i>0&&levels[i]-levels[i-1]<=a;
          const right=i+1<levels.length&&levels[i+1]-levels[i]<=a;
          return pick.method==='edges'?left!==right:!left&&!right;
        });
      }
      if(pick.method==='percent')return prices.filter((p,i)=>{
        const diff=levels[i]-b;
        return (diff<0n?-diff:diff)*100n*PRICE_SCALE<=a*b;
      });
      if(pick.method==='outside'){
        const lo=prices.filter((p,i)=>levels[i]<a).at(-1),hi=prices.find((p,i)=>levels[i]>b);
        return lo&&hi?[lo,hi]:[];
      }
      if(pick.method==='sides'){
        const n=Number(pick.args[0]),lo=prices.filter((p,i)=>levels[i]<b).reverse(),hi=prices.filter((p,i)=>levels[i]>b);
        if(Math.min(lo.length,hi.length)<n)return [];
        return lo.slice(0,n).flatMap((p,i)=>[p,hi[i]]);
      }
      let gap=0n,edges=[];
      for(let i=1;i<levels.length;i++){
        const size=levels[i]-levels[i-1];
        if(size>gap){gap=size;edges=[prices[i-1],prices[i]];}
        else if(size===gap)edges.push(prices[i-1],prices[i]);
      }
      return [...new Set(edges)];
    }
    if(pick.low)return prices.filter(p=>p>=pick.low&&p<=pick.high);
    if(pick.pivot){
      const below=prices.filter(p=>p<pick.pivot).at(-1),above=prices.find(p=>p>pick.pivot);
      return below&&above?[below,above]:[];
    }
    if(pick.count){
      const units=n=>priceUnits(n.toFixed(8)),ref=units(pick.ref);
      if(ref&&Number(ref)/1e8===pick.ref&&prices.every(p=>units(p)&&Number(units(p))/1e8===p)){
        const ranked=prices.map(p=>{const delta=units(p)-ref;return {p,d:delta<0n?-delta:delta};});
        return ranked.sort((a,b)=>a.d===b.d?a.p-b.p:a.d<b.d?-1:1).slice(0,pick.count).map(x=>x.p);
      }
      const distance=p=>Math.abs(p-pick.ref);
      return prices.sort((a,b)=>distance(a)-distance(b)).slice(0,pick.count);
    }
    return prices.reverse();
  }
  function chartWork(env){
      const now=env.now(),pending=[],temporary=[],deadlines=[],drafts=[];
      const midnight=new Date(now);midnight.setHours(24,0,0,0);
      const timed=(label,end)=>deadlines.push({label,end});
      for(const [store,label] of [[PREVIEWS,'chart setup'],[PREP_DRAFTS,'preparation'],[UNFINISHED,'unfinished chart steps']]){
        const draft=store.get(env);
        if(!draft||now<draft.at||now-draft.at>=120000)continue;
        const daily=store!==PREVIEWS||draft.tour||draft.historySource||draft.steps.some(s=>s.do==='replay'&&!s.off);
        if(daily&&new Date(now).toDateString()!==new Date(draft.at).toDateString())continue;
        pending.push(label);
        const end=Math.min(draft.at+120000,daily?+midnight:Infinity);
        timed(label,end);
        drafts.push({label,end,draft});
      }
      const recent=RECENT_SETUP.get(env);
      if((recent?.incomplete||recent?.choice)&&now>=recent.at&&now<recent.at+600000&&new Date(now).toDateString()===new Date(recent.at).toDateString()){
        let unchanged=false;
        try{unchanged=env.onDesk?.()&&same(recent.snap,env.snap());}catch{}
        if(unchanged)for(const [draft,label,ms] of [[recent.incomplete,'incomplete studies',120000],[recent.choice,'panel choice',60000]]){
          if(!draft||now<draft.at)continue;
          const end=Math.min(draft.at+ms,recent.at+600000,+midnight);
          if(now>=end)continue;
          pending.push(label);timed(label,end);
          if(draft===recent.incomplete)drafts.push({label,end,draft});
        }
      }
      const brief=BRIEFINGS.get(env);
      if(brief?.refresh)pending.push('briefing refresh');
      const plan=REFRESH_PLANS.get(brief);
      if(plan&&now>=plan.at&&now-plan.at<120000&&now-brief.at<600000&&new Date(now).toDateString()===new Date(brief.at).toDateString())pending.push('refresh plan');
      if(BRIEF_RUNS.get(env)?.loading)pending.push('initial briefing');
      if(brief&&now>=brief.at&&now-brief.at<600000&&new Date(now).toDateString()===new Date(brief.at).toDateString())temporary.push('briefing shortcuts');
      const points=[...(CHECKPOINTS.get(env)?.values()||[])].filter(p=>now>=p.at&&now-p.at<1800000);
      if(points.length)temporary.push(points.length+' temporary checkpoint'+(points.length===1?'':'s'));
      const h=CHART_HISTORY.get(env);
      if(h&&now>=h.at&&now-h.at<600000)temporary.push('chart undo history');
      return {now,pending,temporary,deadlines,drafts,midnight,timed,plan,brief,points,h};
  }
  function canVisit(env,to){
    try{return Object.hasOwn(PLACES,to)&&env.canGo?.(PLACES[to][0])===true;}catch(e){return false;}
  }
  const VOICE_CHECKS=new WeakMap();
  function runVoicePreview(steps,env,check){
    if(typeof check!=='function'||steps?.length!==1||steps[0]?.do!=='setupPreview'||steps[0].action!=='preview')
      return {ok:false,go:null,text:'Expected one guarded voice preview.'};
    VOICE_CHECKS.set(steps[0],check);
    return run(steps,env);
  }
  function setupPreview(request,env){
    const fail=text=>({ok:false,go:null,text});
    const previous=PREVIEWS.get(env),action=request.action;
    const voiceCheck=action==='preview'?VOICE_CHECKS.get(request):VOICE_CHECKS.get(previous);
    if(voiceCheck&&action!=='cancel'){
      let valid=false;
      try{valid=voiceCheck()===true;}catch{}
      if(!valid){
        PREVIEWS.delete(env);
        return fail('Voice setup conditions changed or the call ended. Nothing applied. Request a fresh preview.');
      }
      if(!['preview','review','apply'].includes(action))
        return fail('This verified voice setup requires full approval. Cancel it before editing or applying only part.');
    }
    const recoverySeconds=(pending,now)=>{
      const midnight=new Date(now);midnight.setHours(24,0,0,0);
      return Math.ceil((Math.min(+midnight,pending.at+120000)-now)/1000);
    };
    const queueRecovery=(pending,selected)=>{
      const chosen=new Set(selected);
      const excluded=pending.steps.flatMap((s,i)=>chosen.has(s)?[]:[i]);
      const result=setupPreview({action:'preview',steps:structuredClone(selected)},env);
      if(!result.ok){UNFINISHED.set(env,pending);return result;}
      const staged=PREVIEWS.get(env);
      if(!staged)return fail('No recovery steps available.');
      staged.recovery={pending,excluded};
      if(excluded.length){
        result.text+='\nExcluded from recovery • '+excluded.length+'. Say “apply chart setup” to run only the previewed actions.';
        staged.text=result.text;
      }
      return result;
    };
    if(action==='revisitRecovery'){
      const recovery=previous?.recovery;
      if(!recovery)return fail('Choose an unedited recovery preview first.');
      const {pending,excluded}=recovery,now=env.now();
      let snapshot;
      try{if(env.onDesk?.())snapshot=env.snap();}catch{}
      if(!snapshot||!same(snapshot,pending.snap)||now<previous.at||now<pending.at||recoverySeconds(pending,now)<=0){
        PREVIEWS.delete(env);return fail('The chart changed or the original recovery expired. Request a fresh setup.');
      }
      const answer=text=>({ok:true,go:null,text});
      if(request.mode==='show recovery exclusions')
        return answer(excluded.map(i=>(i+1)+'. '+setupLine(pending.steps[i])+' • '+pending.reasons[i]).join('\n')||'No recovery steps excluded.');
      if(request.mode==='return to unfinished chart steps'){
        PREVIEWS.delete(env);UNFINISHED.set(env,pending);
        return answer('Original recovery available for '+recoverySeconds(pending,now)+' seconds. No setup queued.');
      }
      if(request.mode==='restore full recovery preview'){
        if(!excluded.length)return fail('All unfinished steps are already included.');
        const result=queueRecovery(pending,pending.steps);
        if(result.ok){
          const full=PREVIEWS.get(env);
          full.at=previous.at;
          full.text=result.text=result.text.replace('within two minutes','before the original preview expires');
        }
        return result;
      }
      if(excluded.length)return fail('Some recovery steps are excluded. Nothing applied.');
      return setupPreview({action:'apply'},env);
    }
    if(action==='retryOptions'){
      const pending=UNFINISHED.get(env),now=env.now();
      const answer=text=>({ok:true,go:null,text});
      if(!pending)return fail('No unfinished chart steps on this page.');
      if(request.mode.startsWith('discard')){
        UNFINISHED.delete(env);
        return answer('Unfinished steps discarded. Completed chart changes are untouched.');
      }
      if(now<pending.at||now-pending.at>=120000||new Date(now).toDateString()!==new Date(pending.at).toDateString())
        return fail('Recovery expired. Request a fresh setup.');
      let snapshot;
      try{if(env.onDesk?.())snapshot=env.snap();}catch{}
      if(!snapshot)return fail('Chart state unavailable. Return to the loaded chart before checking recovery.');
      if(!same(snapshot,pending.snap))return fail('The chart changed after the failure. Request a fresh setup.');
      const saves=pending.steps.filter(s=>s.do==='layout'&&s.save).length;
      if(request.mode==='explain unfinished chart steps')
        return answer(pending.steps.map((s,i)=>(i+1)+'. '+setupLine(s)+' • '+pending.reasons[i]).join('\n')+'\nNothing queued.');
      if(request.mode==='audit chart recovery warnings'){
        const warnings=setupWarnings(pending.steps);
        return answer((warnings.join('\n')||'No setup warnings detected in unfinished steps.')+'\nRecovery kept. Nothing queued.');
      }
      if(request.mode==='check chart recovery')return answer('Chart matches • '+pending.steps.length+' unfinished action'+(pending.steps.length===1?'':'s')+' • '+saves+' layout save'+(saves===1?'':'s')+'. Nothing applied.');
      if(request.mode.startsWith('summarize')){
        const groups={chart:'chart switches',charts:'comparisons',ind:'indicator additions',level:'levels',mark:'marks',sight:'view changes',tool:'tool changes',layout:'layout saves',replay:'replays'};
        const counts=new Map();
        for(const step of pending.steps){
          const key=groups[step.do];
          counts.set(key,(counts.get(key)||0)+1);
        }
        const seconds=recoverySeconds(pending,now);
        return answer([...counts].map(([k,v])=>k+' • '+v).join('\n')+'\n'+seconds+(seconds===1?' second left.':' seconds left.'));
      }
      let selected;
      if(request.mode==='numbered'){
        const ids=request.ids;
        if(ids.some((n,i)=>!Number.isSafeInteger(n)||n<1||n>pending.steps.length||i&&n<=ids[i-1])||
          pending.steps.some(s=>s.market||s.frame||s.continuation||!['ind','level','mark','tool','layout'].includes(s.do))||
          ids.some(n=>pending.steps[n-1].do==='layout'))
          return fail('Choose independent additions in original order without saves. Recovery kept.');
        selected=ids.map(n=>pending.steps[n-1]);
      }else if(request.mode==='preview failed chart actions only'){
        selected=pending.steps.filter((_,i)=>pending.reasons[i]==='failed');
        if(!selected.length)return fail('No failed actions available. Recovery kept.');
      }else if(request.mode.endsWith(' only')){
        const types={indicators:['ind'],drawings:['mark','level'],views:['sight'],tools:['tool']}[request.mode.split(' ')[2]];
        if(!types||pending.steps.some(s=>s.market||s.frame||s.continuation||['charts','chart','replay'].includes(s.do)))
          return fail('A chart target is required. Preview all unfinished steps instead.');
        selected=pending.steps.filter(s=>types.includes(s.do));
        if(!selected.length)return fail('No matching unfinished actions. Recovery kept.');
      }else if(request.count!==null){
        if(!Number.isSafeInteger(request.count)||request.count<1||request.count>pending.steps.length)
          return fail('Choose a step from 1 through '+pending.steps.length+'. Recovery kept.');
        selected=pending.steps.slice(0,request.count);
      }else if(request.mode.includes('before ')){
        const saving=request.mode.endsWith('saving');
        const boundary=pending.steps.findIndex(s=>saving?s.do==='layout'&&s.save:s.do==='ind');
        if(boundary<1)return fail(boundary===0?'No actions before that boundary. Recovery kept.':'No matching boundary. Recovery kept.');
        selected=pending.steps.slice(0,boundary);
      }else if(request.mode.endsWith('without view changes')){
        if(saves)return fail('A later save could capture a different view. Recovery kept.');
        selected=pending.steps.filter(s=>s.do!=='sight');
        if(!selected.length||selected.length===pending.steps.length)return fail('Choose recovery with both view and other actions. Recovery kept.');
      }else{
        if(!saves)return fail('No layout saves to remove. Recovery kept.');
        selected=pending.steps.filter(s=>s.do!=='layout'||!s.save);
        if(!selected.length)return fail('Only layout saves remain. Recovery kept.');
      }
      return queueRecovery(pending,selected);
    }
    if(action!=='review'&&action!=='recover'&&action!=='inspectRetry')PREVIEWS.delete(env);
    if(action==='alertLevels'){
      const {market,dir,frame}=request,filter={market,dir,selection:request.selection},prices=alertLevels(env,filter);
      if(!prices.length)return fail('No matching active alerts for that chart.');
      const preview={action:'preview',historyBound:!!request.historyBound,steps:[{do:'levels',market,frame,prices,fromAlert:true}]};
      if(request.historyBound)HISTORY_SOURCES.set(preview,HISTORY_SOURCES.get(request));
      const result=setupPreview(preview,env);
      if(result.ok)PREVIEWS.get(env).alertSource={filter,prices,frame};
      return result;
    }
    if(action==='reuse')return reuseSetup(env,request.target,request.studies);
    if(action==='recover'||action==='inspectRetry'){
      const pending=UNFINISHED.get(env);
      if(action==='recover')UNFINISHED.delete(env);
      let snap;
      try{if(env.onDesk?.())snap=env.snap();}catch(e){}
      const now=env.now();
      if(!pending||!snap||!same(pending.snap,snap)||now<pending.at||now-pending.at>=120000||new Date(now).toDateString()!==new Date(pending.at).toDateString())
        return fail('No unfinished steps are safe to retry on this chart. Request a fresh setup.');
      if(action==='inspectRetry')return {ok:true,go:null,text:pending.steps.map((s,i)=>(i+1)+'. '+setupLine(s)).join('\n')+'\n'+recoverySeconds(pending,now)+' seconds left to preview. Nothing queued.'};
      return queueRecovery(pending,pending.steps);
    }
    if(action==='preview')PREP_DRAFTS.delete(env);
    if(action==='cancel'||action==='preview')UNFINISHED.delete(env);
    if(action==='cancel')return {ok:true,go:null,text:previous?'Chart setup cancelled.':'No chart setup pending.'};
    if(action!=='preview'&&!previous)return fail('No chart setup pending. Preview a chart setup first.');
    const historySource=action==='preview'?HISTORY_SOURCES.get(request):previous.historySource;
    if((request.historyBound&&!historySource)||(historySource&&!historySource())){
      PREVIEWS.delete(env);return fail('The source records changed. Request a new chart preview.');
    }
    let snap;
    try{if(env.onDesk?.())snap=env.snap();}catch(e){}
    if(!snap)return fail('Open X Charts to preview and verify your setup.');
    const now=env.now();
    if(action!=='preview'){
      if(((previous.tour||previous.steps.some(s=>s.do==='replay'&&!s.off))&&new Date(now).toDateString()!==new Date(previous.at).toDateString())||now<previous.at||now-previous.at>=120000||!same(previous.snap,snap)){
        PREVIEWS.delete(env);
        return fail('The chart changed or the preview expired. Preview the setup again.');
      }
      if(action==='alertReview'){
        PREVIEWS.set(env,previous);
        const source=previous.alertSource,done=previous.completed;
        if(!source||!done||![...done,...previous.steps].every(x=>x.do==='level'&&x.fromAlert))
          return fail('Start with a pending alert level preview.');
        const {filter,prices,frame}=source,latest=alertLevels(env,filter),drawn=new Set(done.map(x=>x.price));
        const reply=text=>({ok:true,go:null,text});
        if(request.mode==='compare pending alert levels'){
          const added=latest.filter(p=>!prices.includes(p)),removed=prices.filter(p=>!latest.includes(p));
          return reply('Joined selection • '+(added.join(', ')||'none')+'\nLeft selection • '+(removed.join(', ')||'none')+
            '\nAlready drawn • '+([...drawn].join(', ')||'none')+(same(latest,prices)?'':'\nRefresh the preview before drawing.'));
        }
        if(request.mode==='refresh pending alert levels'){
          if(!same(previous.steps,previous.original)||previous.past.length)return fail('Start a fresh alert preview to avoid replacing edits.');
          const remaining=latest.filter(p=>!drawn.has(p));
          if(!remaining.length||remaining.length+done.length>16)return fail('Choose a fresh selection with remaining levels within the 16-step limit.');
          const steps=open([{do:'levels',prices:remaining,market:filter.market,frame,fromAlert:true}],env);
          if(done.length){steps[0].market=null;steps[0].frame=null;}
          const text='Remaining alert levels • '+name(filter.market)+(frame?' '+frame:'')+'\n'+remaining.join(', ')+'\nSay “apply chart setup” before the original deadline.';
          PREVIEWS.set(env,{...previous,steps,original:structuredClone(steps),past:[],future:[],text,alertSource:{filter,frame,prices:latest}});
          return reply(text);
        }
        if(!same(latest,prices))return fail('The selection changed. Compare pending alert levels first.');
        if(request.mode==='show pending alert directions'){
          const alerts=env.alerts().filter(x=>x.k===filter.market);
          return reply(previous.steps.map(x=>{
            const dirs=new Set(alerts.filter(a=>Number(a.p)===x.price).map(a=>a.d));
            return x.price+' • '+(['a','b'].filter(d=>dirs.has(d)).map(d=>d==='a'?'upper':'lower').join(' and ')||'unknown');
          }).join('\n'));
        }
        const pivot=filter.selection?.method==='sides'?Number(filter.selection.args[1]):filter.selection?.pivot;
        if(request.mode.startsWith('apply next alert pair if ')||request.mode==='show alert pair spans'||request.mode==='order alert pairs by balance'||request.mode.startsWith('keep alert pairs within width ')){
          const ref=pivot&&priceUnits(pivot.toFixed(8)),pending=previous.steps.map(s=>s.price);
          const exact=p=>{const u=priceUnits(p.toFixed(8));return u&&u<=BigInt(Number.MAX_SAFE_INTEGER)&&Number(u)/1e8===p?u:null;};
          if(!ref||exact(pivot)!==ref||pending.length%2||pending.some((p,i)=>!exact(p)||prices.indexOf(p)%2!==i%2||i%2&&prices.indexOf(p)!==prices.indexOf(pending[i-1])+1))
            return fail('Choose intact original alert pairs with exact prices.');
          const pairs=[];
          for(let i=0;i<pending.length;i+=2){
            const lo=exact(pending[i]),hi=exact(pending[i+1]),diff=lo+hi-2n*ref;
            if(lo>=ref||hi<=ref)return fail('Choose original pairs around the preview reference.');
            pairs.push({prices:pending.slice(i,i+2),lo,hi,width:hi-lo,offset:diff<0n?-diff:diff});
          }
          const fmt=u=>String(u/PRICE_SCALE)+('.'+String(u%PRICE_SCALE).padStart(8,'0')).replace(/0+$/,'').replace(/\.$/,'');
          if(request.mode==='show alert pair spans')return reply(pairs.map((p,i)=>(i+1)+'. '+p.prices.join(' / ')+' • width '+fmt(p.width)+' • below '+fmt(ref-p.lo)+' • above '+fmt(p.hi-ref)).join('\n'));
          const args=(request.mode.match(/[\d.]+/g)||[]).map(n=>n.length<=18&&priceUnits(n));
          if(args.some(n=>!n||n>BigInt(Number.MAX_SAFE_INTEGER)))return fail('Choose positive prices with up to eight decimal places.');
          if(request.mode.startsWith('apply ')){
            const first=pairs[0];
            const pass=request.mode.endsWith('symmetric')?first.offset===0n:args.length===1?first.width<=args[0]:first.lo===args[0]&&first.hi===args[1];
            if(!pass)return fail('The next alert pair does not meet that condition. Preview unchanged.');
            PREVIEWS.delete(env);return applyStage(previous,2,env);
          }
          const selected=request.mode.startsWith('order ')?pairs.sort((a,b)=>a.offset===b.offset?0:a.offset<b.offset?-1:1):pairs.filter(p=>p.width<=args[0]);
          request={...request,pairPrices:selected.flatMap(p=>p.prices)};
        }
        if(request.mode!=='apply next alert pair'){
          const pending=previous.steps.map(s=>s.price);
          const units=p=>priceUnits(p.toFixed(8));
          if(pending.some(p=>!units(p)||Number(units(p))/1e8!==p))return fail('Use alert prices with up to eight decimal places.');
          let revised=pending.slice();
          if(request.mode==='show pending alert gaps'){
            if(pending.length<2)return fail('At least two pending prices are needed.');
            revised.sort((a,b)=>a-b);
            return reply(revised.slice(1).map((p,i)=>{
              const delta=units(p)-units(revised[i]);
              const amount=(delta/PRICE_SCALE)+'.'+String(delta%PRICE_SCALE).padStart(8,'0');
              return revised[i]+' → '+p+' • '+amount.replace(/0+$/,'').replace(/\.$/,'');
            }).join('\n'));
          }
          const omitted=prices.filter(p=>!drawn.has(p)&&!pending.includes(p));
          if(request.mode==='show alert drawing coverage'){
            const describe=rows=>rows.join(', ')||'none';
            return reply('Drawn in this setup • '+describe([...drawn])+'\nPending • '+describe(pending)+'\nOmitted • '+describe(omitted));
          }
          if(request.pairPrices)revised=request.pairPrices;
          else if(request.mode==='restore omitted alert levels'){
            if(!omitted.length||pending.length+omitted.length+done.length>16)return fail('No omitted levels fit this setup.');
            revised.push(...omitted);
          }else if(request.mode.startsWith('order pending alerts by distance from ')){
            const raw=request.mode.split(' ').at(-1),ref=raw.length<=18&&priceUnits(raw);
            if(!ref||ref>BigInt(Number.MAX_SAFE_INTEGER))return fail('Choose a valid positive reference price.');
            const distance=p=>units(p)>ref?units(p)-ref:ref-units(p);
            revised.sort((a,b)=>distance(a)===distance(b)?0:distance(a)<distance(b)?-1:1);
          }else if(request.mode.startsWith('exclude pending alerts between ')){
            const [lo,hi]=request.mode.match(/[\d.]+/g).map(v=>v.length<=18&&priceUnits(v));
            if(!lo||!hi||lo>hi||hi>BigInt(Number.MAX_SAFE_INTEGER))return fail('Choose an ascending positive price range.');
            revised=pending.filter(p=>units(p)<lo||units(p)>hi);
          }else if(request.mode.endsWith('pending alert pairs')){
            if(!pivot||prices.length%2)return fail('Start with a balanced alert pair preview.');
            const pairs=[],lines=[];
            for(let i=0;i<prices.length;i+=2){
              const pair=prices.slice(i,i+2),indices=pair.map(p=>pending.indexOf(p));
              if(indices.every(n=>n<0))continue;
              const intact=indices[0]>=0&&indices[0]%2===0&&indices[1]===indices[0]+1;
              const partial=indices.includes(-1);
              lines.push(pair.join(' / ')+' • '+(partial?'one side pending':intact?'intact':'out of order'));
              pairs.push({pair,partial,first:Math.min(...indices.filter(n=>n>=0))});
            }
            if(request.mode.startsWith('audit'))return reply(lines.join('\n')||'No pending pairs.');
            if(pairs.some(x=>x.partial))return fail('A side is missing. No levels added or moved.');
            revised=pairs.sort((a,b)=>a.first-b.first).flatMap(x=>x.pair);
          }else if(request.mode.startsWith('show pending alert distances')||request.mode.startsWith('balance ')){
            const raw=request.mode.split(' ').at(-1),ref=raw.length<=18&&priceUnits(raw);
            if(!ref||ref>BigInt(Number.MAX_SAFE_INTEGER))return fail('Use a positive reference price with up to eight decimal places.');
            if(request.mode.startsWith('show ')){
              return reply(pending.map(p=>{
                const diff=units(p)-ref,abs=diff<0n?-diff:diff;
                const pct=(abs*10000n+ref/2n)/ref;
                return p+' • '+(!abs?'at reference':(pct?pct/100n+'.'+String(pct%100n).padStart(2,'0'):'<0.01')+'% '+(diff<0n?'below':'above'));
              }).join('\n'));
            }
            const below=pending.filter(p=>units(p)<ref).sort((a,b)=>b-a);
            const above=pending.filter(p=>units(p)>ref).sort((a,b)=>a-b);
            revised=below.slice(0,above.length).flatMap((p,i)=>[p,above[i]]);
          }else if(request.mode.startsWith('space ')){
            const text=request.mode.split(' ').at(-1),gap=text.length<=18&&priceUnits(text);
            if(!gap)return fail('Use a positive minimum price gap.');
            const kept=[...drawn].map(units);
            revised=pending.filter(p=>{
              const n=units(p);
              if(kept.some(x=>x==null||(x>n?x-n:n-x)<gap))return false;
              kept.push(n);return true;
            });
          }else{
            const offset=(Number(request.mode.split(' ').at(-1))-1)*2;
            if(!pivot||pending.length%2||offset<0||offset+1>=pending.length||pending.some((p,i)=>prices.indexOf(p)%2!==i%2||i%2&&prices.indexOf(p)!==prices.indexOf(pending[i-1])+1))
              return fail('Choose an intact pending alert pair by number.');
            const pair=revised.splice(offset,2);
            if(request.mode.startsWith('prioritize'))revised.unshift(...pair);
          }
          if(!revised.length||same(revised,pending))return fail('No change made. Keep at least one pending level.');
          const steps=open([{do:'levels',market:filter.market,frame,prices:revised,fromAlert:true}],env);
          if(done.length){steps[0].market=null;steps[0].frame=null;}
          const text='Pending alert levels • '+name(filter.market)+'\n'+revised.join(', ')+'\nSay “apply chart setup” before the original deadline.';
          PREVIEWS.set(env,{...previous,steps,text,past:[...previous.past,previous.steps].slice(-10),future:[]});
          return reply(text);
        }
        const [a,b]=previous.steps;
        if(!pivot||!b||a.price>=pivot||b.price<=pivot||prices.indexOf(a.price)%2!==0||prices.indexOf(b.price)!==prices.indexOf(a.price)+1)
          return fail('Choose an intact below-and-above pair from a balanced alert preview.');
        PREVIEWS.delete(env);return applyStage(previous,2,env);
      }
      if(previous.alertSource&&!same(previous.alertSource.prices,alertLevels(env,previous.alertSource.filter))){
        PREVIEWS.delete(env);return fail('The active alert levels changed. Preview them again before drawing.');
      }
      if(['stage','apply','boundary'].includes(action)&&previous.steps.some(s=>s.do==='go'&&!canVisit(env,s.to)))
        return fail('That destination is no longer available. Nothing was applied.');
      if(action==='boundary')return previewBoundary(previous,request.mode,env);
      if(action==='stage')return applyStage(previous,request.count,env);
      if(action==='apply'&&voiceCheck){
        // Chart selection and visible indicators may legitimately change during this run.
        // Continue checking the call, page, goal and original deadline between actions.
        const live=()=>{
          try{
            const time=env.now();
            return time>=previous.at&&time-previous.at<120000&&voiceCheck('running')===true;
          }catch{return false;}
        };
        if(!live())return fail('Voice approval expired. Nothing applied.');
        return run(previous.steps,env,true,null,live).then(result=>{
          if(!live())return fail('Voice approval ended during execution. Check the chart before retrying. Some actions may have run.');
          if(!result.ok)return {...result,text:result.text+'\nVoice setup incomplete. Check the chart and request a new preview.'};
          return result;
        });
      }
      if(action==='apply')return previous.tour||previous.staged||historySource?applyStage(previous,previous.steps.length,env):run(previous.steps,env,!!previous.alertSource,previous.alertSource);
      if(action==='review')return {ok:true,go:null,text:previous.text};
      if(previous.tour){
        PREVIEWS.set(env,previous);
        return fail('Use “apply next comparison” or cancel this sequence before editing a chart.');
      }
    }
    if(action==='prices'||action==='sequence'){
      if(request.command.startsWith('expand replay across ')&&!historySource)return fail('Start with a recorded replay preview for one chart.');
      const replayBatchEdit=action==='sequence'&&(replayHistoryEdit.test(request.command)||replayStudyEdit.test(request.command)||replayCalendarEdit.test(request.command)||/^(complete replay grid|keep shared replay|group replays by chart|keep latest replay per chart|keep replays between |unify replay studies|keep unique replay studies|use majority replay studies|match (?:ema|sma|wma|hma|rsi|atr) periods to replay \d+|swap studies between replays \d+ and \d+|move studies from replay |drop [a-z]+ from all replays)/.test(request.command))&&replaySeries(previous.steps);
      const editCommand=request.command,exitEdit=action==='sequence'&&replayExitEdit.test(request.command);
      request=action==='prices'?revisePrices(previous.steps,request.command):reviseSequence(previous.steps,request.command,previous.completed);
      if(request.error&&(studyGridEdit.test(editCommand)||studyTransfer.test(editCommand)||['preserve new chart marks','keep first layout saves'].includes(editCommand))){
        PREVIEWS.set(env,previous);return fail(request.error+' Previous preview kept.');
      }
      if(request.error&&(replayBatchEdit||exitEdit)){
        PREVIEWS.set(env,previous);
        return fail(request.error+' Previous replay preview kept.');
      }
      if(request.error)return fail(request.error+' Nothing was queued.');
    }
    if(action==='replayEdit'){
      request=reviseReplay(previous.steps,request.index,request.command,env);
      if(request.error)return fail(request.error+' Nothing was queued.');
    }
    if(action==='panels'||action==='studies'){
      request=(action==='panels'?revisePanels:reviseStudies)(previous.steps,request.index,request.command);
      if(request.error)return fail(request.error+' Nothing was queued.');
    }
    let input=request.steps;
    if(input?.length===1&&input[0].do==='runroutine'){
      const routines=env.load().routines||{},key=input[0].name;
      input=Object.hasOwn(routines,key)?routineBody(routines[key],env):null;
    }
    const allowed=/^(?:chart|charts|layout|ind|unind|level|levels|mark|unmark|replay|sight|go)$/;
    const editing=action!=='preview';
    let steps=[],past=[],future=[];
    const original=editing?previous.original:null;
    if(action==='compare'){
      PREVIEWS.set(env,previous);
      const current=previous.steps;
      let start=0,end=0;
      while(start<Math.min(original.length,current.length)&&same(original[start],current[start]))start++;
      if(start===original.length&&start===current.length)return {ok:true,go:null,text:'The pending steps match the original preview.'};
      while(end<Math.min(original.length,current.length)-start&&same(original.at(-1-end),current.at(-1-end)))end++;
      const changed=rows=>rows.slice(start,rows.length-end).map((step,i)=>(start+i+1)+'. '+setupLine(step)).join('\n')||'(none)';
      return {ok:true,go:null,text:'Original steps in the changed section\n'+changed(original)+'\nPending steps in that section\n'+changed(current)};
    }
    if(!['remove','revert','redo','reset'].includes(action)){
      if(!input?.length||input.some(s=>(!allowed.test(s.do)&&!(s.do==='tool'&&SWITCH.test(s.k)))||invalidPeriod(s)))return fail('Preview requires only recognized chart steps. Nothing was queued.');
      steps=open(input,env);
      if(steps.some(s=>s.do==='replayIssue'))return fail('Check the replay date. Nothing was queued.');
    }
    if(editing){
      const i=request.index;
      past=previous.past.slice();future=previous.future.slice();
      if(action==='revert'||action==='redo'){
        const [from,to]=action==='revert'?[past,future]:[future,past];
        if(!Number.isInteger(request.count)||request.count<1||request.count>from.length){
          PREVIEWS.set(env,previous);
          return fail('Available preview edits — '+past.length+' to undo, '+future.length+' to redo. The pending steps are unchanged.');
        }
        steps=previous.steps;
        for(let n=0;n<request.count;n++){to.push(steps);steps=from.pop();}
      }else{
        past=[...past,previous.steps].slice(-10);future=[];
        if(action==='reset')steps=original;
        else if(action!=='prices'&&action!=='sequence'){
          if(action!=='append'&&(!Number.isInteger(i)||i<0||i>=previous.steps.length))
            return fail('That step number is outside the preview. Preview the setup again. Nothing was queued.');
          const revised=previous.steps.slice();
          revised.splice(action==='append'?previous.steps.length:i,action==='remove'||request.action==='replace'?1:0,...steps);
          // A cut in a price ladder must not strand later lines on a different chart.
          const nextIndex=i+(action==='remove'?0:steps.length);
          const next=revised[nextIndex];
          if(next?.continuation){
            const {continuation,...line}=next;
            revised[nextIndex]={...line,...continuation};
          }
          steps=revised;
        }
      }
    }
    if(!steps.length)return {ok:true,go:null,text:'No steps left. Chart setup cancelled.'};
    const departure=steps.findIndex(s=>s.do==='go');
    if(departure>=0&&(departure!==steps.length-1||(!departure&&!(editing&&previous.staged))||!canVisit(env,steps[departure].to)))
      return fail('Choose one available destination after your chart steps. Nothing was queued.');
    if(steps.length>16)return fail('Split this setup into at most 16 steps. Nothing was queued.');
    const at=editing?previous.at:now;
    const text=(request.tour?'Review one view at a time with “apply next comparison”.\n':'Preview only. No changes made.\n')+steps.map((s,i)=>(i+1)+'. '+setupLine(s)).join('\n')+'\nSay “'+(request.tour?'apply next comparison':'apply chart setup')+'” '+(editing?'before the original preview expires':'within two minutes')+' or “cancel chart setup”.'+warningSummary(steps);
    PREVIEWS.set(env,{at,tour:request.tour,historySource,completed:editing?previous.completed:[],alertSource:editing?previous.alertSource:null,staged:editing&&!!previous.staged,snap:structuredClone(snap),steps:structuredClone(steps),text,original:original||structuredClone(steps),past,future});
    if(voiceCheck)VOICE_CHECKS.set(PREVIEWS.get(env),voiceCheck);
    return {ok:true,go:null,text};
  }
  const CHART_HISTORY=new WeakMap();
  function chartHistory(env){
    const h=CHART_HISTORY.get(env),now=env.now();
    if(h&&now>=h.at&&now-h.at<600000)return h;
    if(h)detachChartUndo(env);
    CHART_HISTORY.delete(env);
  }
  const HISTORY_WARNINGS=new WeakSet();
  function projectedLoss(h,n,points){
    const cut=Math.max(0,h.cursor+1+n-6);
    const retained=h.states.slice(cut,h.cursor+1),lost=[];
    const redo=h.states.length-h.cursor-1;
    for(const state of [...h.states.slice(0,cut),...h.states.slice(h.cursor+1)]){
      if(retained.some(v=>same(v,state))||points.some(p=>same(p.snap,state))||lost.some(v=>same(v,state)))continue;
      lost.push(state);
    }
    return {cut,redo,lost};
  }
  function recordChartChange(env,before,after,entry){
    try{
      const h=chartHistory(env);
      const states=h&&same(h.states[h.cursor],before)?h.states.slice(0,h.cursor+1):[structuredClone(before)];
      const entries=states.length>1?h.entries.slice(0,h.cursor):[];
      states.push(structuredClone(after));entries.push(entry);
      if(states.length>6){states.shift();entries.shift();}
      CHART_HISTORY.set(env,{states,entries,cursor:states.length-1,at:env.now()});
    }catch(e){CHART_HISTORY.delete(env);}
  }
  function detachChartUndo(env){
    const b=BEFORE.get(env);
    if(!b?.desk)return;
    if(b.kept){b.desk=null;b.afterDesk=null;}
    else BEFORE.delete(env);
  }
  async function restoreChartHistory(s,env){
    const reply=(ok,text)=>({ok,text,go:null});
    if(s.action==='warnings'){
      if(s.enabled)HISTORY_WARNINGS.add(env);else HISTORY_WARNINGS.delete(env);
      return reply(true,'Chart history warnings '+(s.enabled?'enabled':'disabled')+' on this page.');
    }
    if(s.action==='clear'){
      CHART_HISTORY.delete(env);detachChartUndo(env);
      return reply(true,'Chart undo and redo history cleared. The chart is unchanged.');
    }
    const h=chartHistory(env);
    if(!h)return reply(false,'No recent chart changes available on this page.');
    try{
      if(!env.onDesk?.()||!same(env.snap(),h.states[h.cursor]))return reply(false,'The chart changed outside this history. I left it alone.');
    }catch(e){return reply(false,'Cannot verify the chart right now.');}
    const counts=()=>h.cursor+' available to undo, '+(h.states.length-1-h.cursor)+' to redo.';
    if(s.action==='breakdown'){
      const describe=entries=>{
        const counts=new Map();
        for(const e of entries)for(const kind of new Set(e.kinds))counts.set(kind,(counts.get(kind)||0)+1);
        return [...counts].map(([k,n])=>k+' '+n).join(', ')||'none';
      };
      return reply(true,'Undo • '+describe(h.entries.slice(0,h.cursor))+'\nRedo • '+describe(h.entries.slice(h.cursor))+
        '\nMixed requests count once in each category. Incomplete requests • '+h.entries.filter(e=>e.partial).length);
    }
    if(s.action==='timeline'){
      const rows=h.entries.map((entry,i)=>(i<h.cursor?'Undo '+(h.cursor-i):'Redo '+(i-h.cursor+1))+' • '+entry.kinds.join(' + ')+(entry.partial?' • incomplete request':''));
      return reply(true,'Chart requests, oldest first. Categories include requested steps.\n'+rows.join('\n'));
    }
    if(s.category){
      const describe=e=>e.kinds.join(' + ')+(e.partial?' • incomplete request':'');
      if(s.action==='locate'){
        const matches=h.entries.flatMap((e,i)=>e.kinds.includes(s.category)?
          [(i<h.cursor?'Undo '+(h.cursor-i):'Redo '+(i-h.cursor+1))+' • '+describe(e)]:[]);
        return reply(true,matches.join('\n')||'No retained chart changes include '+s.category+'.');
      }
      const undo=s.action==='undo';
      const path=undo?h.entries.slice(0,h.cursor).reverse():h.entries.slice(h.cursor);
      const indices=path.flatMap((e,i)=>e.kinds.includes(s.category)?[i]:[]);
      const index=indices[(s.occurrence||1)-1];
      if(index===undefined)return reply(false,s.occurrence?'Requested occurrence unavailable. Chart unchanged.':'No '+s.category+' change in that direction.');
      if(s.barrier&&path.slice(0,index+1).some(e=>e.kinds.includes(s.barrier)))
        return reply(false,'Stopped at '+s.barrier+'. Chart unchanged.');
      const count=index+Number(!s.exclusive);
      if(!count)return reply(false,'Already at that boundary. Chart unchanged.');
      const selected=path.slice(0,count);
      if(s.preview){
        const impact=await restoreChartHistory({action:s.action,count,preview:true},env);
        if(!impact.ok)return impact;
        return reply(true,selected.map((e,i)=>(i+1)+'. '+describe(e)).join('\n')+'\n'+impact.text);
      }
      if(selected.some(e=>e.partial||e.kinds.length!==1))
        return reply(false,'This path includes a mixed or incomplete request. Preview it and choose an explicit chart change count.');
      s={...s,count};
    }
    if(s.incomplete){
      if(!h.entries[h.cursor-1]?.partial)return reply(false,'The latest applied chart change is not an incomplete request.');
      s={...s,count:1};
    }
    if(s.family){
      const undo=s.action==='undo';
      let count=0;
      for(let i=undo?h.cursor-1:h.cursor;i>=0&&i<h.entries.length;i+=undo?-1:1){
        const entry=h.entries[i];
        if(entry.partial||entry.kinds.length!==1||entry.kinds[0]!==s.family)break;
        count++;
      }
      if(!count)return reply(false,'No consecutive complete requests for that category at this position.');
      if(s.preview)return reply(true,'Consecutive '+s.family+' • '+count+' chart requests to '+s.action+'. Chart unchanged.');
      s={...s,count};
    }
    if(s.action==='show')return reply(true,counts());
    const now=env.now();
    const points=[...(CHECKPOINTS.get(env)?.values()||[])].filter(p=>now>=p.at&&now-p.at<1800000);
    if(s.action==='clearUndo'){
      if(!h.cursor)return reply(false,'No earlier chart changes to clear.');
      h.states.splice(0,h.cursor);h.entries.splice(0,h.cursor);h.cursor=0;
      detachChartUndo(env);
      return reply(true,'Cleared only earlier chart changes. '+counts());
    }
    if(['archive','clearPreview','clearProtected'].includes(s.action)){
      const missing=[];
      for(const state of h.states){
        if(!points.some(p=>same(p.snap,state))&&!missing.some(v=>same(v,state)))missing.push(state);
      }
      const report=counts()+'\nDistinct snapshots without checkpoints, including current • '+missing.length+
        '\nFree checkpoint slots • '+(4-points.length);
      if(s.action==='clearPreview')return reply(true,report+'\nClearing removes both directions. Chart and checkpoints stay unchanged.');
      if(s.action==='clearProtected'){
        if(missing.length)return reply(false,report+'\nHistory kept. Save the missing snapshots first.');
        CHART_HISTORY.delete(env);detachChartUndo(env);
        return reply(true,'Cleared undo and redo history. Temporary checkpoints retain their original expiry.');
      }
      if(!missing.length)return reply(true,'Every retained snapshot already has a checkpoint.');
      const saved=new Map(points.map(p=>[p.label.toLowerCase(),p]));
      const labels=missing.map((_,i)=>s.label+' '+(i+1));
      if(saved.size+missing.length>4||labels.some(label=>saved.has(label.toLowerCase())))
        return reply(false,report+'\nNot enough free slots or a name is taken. Nothing saved.');
      missing.forEach((snap,i)=>saved.set(labels[i].toLowerCase(),{label:labels[i],at:now,snap:structuredClone(snap)}));
      CHECKPOINTS.set(env,saved);
      return reply(true,'Saved temporary checkpoints for 30 minutes • '+labels.join(', ')+'. History kept.');
    }
    if(s.action==='clearRedo'){
      if(h.cursor===h.states.length-1)return reply(false,'No chart redo steps to clear.');
      h.states.splice(h.cursor+1);h.entries.splice(h.cursor);
      return reply(true,'Cleared only chart redo. '+counts());
    }
    if(s.action==='forecast'||s.action==='cover'){
      const {cut,redo,lost}=projectedLoss(h,s.count,points);
      const report='Oldest snapshots leaving history • '+cut+'\nRedo steps cleared • '+redo+'\nDistinct snapshots without another copy • '+lost.length;
      if(s.action==='forecast')return reply(true,report+'\nAssumes new distinct changes before history or checkpoints expire.');
      if(!lost.length)return reply(true,'No additional snapshots need protection.');
      const labels=lost.map((_,i)=>s.label+' '+(i+1));
      if(points.length+lost.length>4||labels.some(label=>points.some(p=>p.label.toLowerCase()===label.toLowerCase())))
        return reply(false,report+'\nNot enough slots or a name is in use. Nothing saved.');
      const saved=new Map(points.map(p=>[p.label.toLowerCase(),p]));
      labels.forEach((label,i)=>saved.set(label.toLowerCase(),{label,at:now,snap:structuredClone(lost[i])}));
      CHECKPOINTS.set(env,saved);
      return reply(true,'Protected for 30 minutes on this page • '+labels.join(', '));
    }
    const protectedAt=i=>points.some(p=>same(p.snap,h.states[i]));
    if(s.nearest){
      const direction=s.action==='undo'?-1:1;
      let i=h.cursor+direction;
      while(i>=0&&i<h.states.length&&!protectedAt(i))i+=direction;
      if(i<0||i>=h.states.length)return reply(false,'No unexpired checkpoint in that direction.');
      s={...s,count:Math.abs(i-h.cursor)};
    }
    if(s.count===null)s={...s,count:s.action==='undo'?h.cursor:h.states.length-1-h.cursor};
    const next=h.cursor+(s.action==='undo'?-s.count:s.count);
    if(!Number.isInteger(s.count)||s.count<1||next<0||next>=h.states.length)return reply(false,counts());
    if(s.limit){
      const lo=Math.min(h.cursor,next),hi=Math.max(h.cursor,next);
      if(s.only&&h.entries.slice(lo,hi).some(e=>e.partial||e.kinds.length!==1||e.kinds[0]!==s.only))
        return reply(false,'The selected changes are not all complete '+s.only+' requests. Chart unchanged.');
      if(s.limit==='if target is saved'&&!protectedAt(next))return reply(false,'No active checkpoint at the destination. Chart unchanged.');
      if(s.limit==='without crossing checkpoints'){
        for(let i=lo+1;i<hi;i++)if(protectedAt(i))return reply(false,'An intermediate checkpoint would be crossed. Chart unchanged.');
      }
    }
    if(s.preview||s.guard){
      const {pending,temporary}=chartWork(env);
      const affected=[...pending];
      if(temporary.includes('briefing shortcuts'))affected.push('briefing shortcuts');
      if(s.preview)return reply(true,'After '+s.action+' • '+next+' available to undo, '+(h.states.length-1-next)+' to redo.\nTarget checkpoint • '+(protectedAt(next)?'yes':'no')+'\nWould clear • '+(affected.join(', ')||'none')+'\nChart unchanged.');
      if(affected.length)return reply(false,'Stayed on this chart. Review '+affected.join(', ')+' first.');
    }
    if(s.backup){
      if(points.some(p=>p.label.toLowerCase()===s.backup.toLowerCase()))return reply(false,'Checkpoint name already in use. Chart unchanged.');
      if(points.length>=4)return reply(false,'Free a checkpoint slot first. Chart unchanged.');
      const saved=new Map(points.map(p=>[p.label.toLowerCase(),p]));
      saved.set(s.backup.toLowerCase(),{label:s.backup,at:now,snap:structuredClone(h.states[h.cursor])});
      CHECKPOINTS.set(env,saved);
    }
    try{
      await env.undesk(structuredClone(h.states[next]));
      if(!same(env.snap(),h.states[next]))throw Error('restore');
    }catch(e){
      PREP_DRAFTS.delete(env);PREVIEWS.delete(env);UNFINISHED.delete(env);RECENT_SETUP.delete(env);BRIEFINGS.delete(env);BRIEF_RUNS.delete(env);
      return reply(false,'I could not verify the chart restore. Check the chart before continuing.'+(s.backup?' Temporary backup kept.':''));
    }
    h.cursor=next;
    detachChartUndo(env);if(LAST.get(env)?.some(x=>ONCHART.test(x.do)||x.requiresChart))LAST.delete(env);PREP_DRAFTS.delete(env);PREVIEWS.delete(env);UNFINISHED.delete(env);RECENT_SETUP.delete(env);BRIEFINGS.delete(env);
    return reply(true,(s.action==='undo'?'Undid ':'Redid ')+s.count+' chart change'+(s.count===1?'':'s')+'. '+counts()+(s.backup?' Temporary backup saved.':''));
  }
  const CHECKPOINTS=new WeakMap();
  async function checkpointAction(s,env){
    const reply=(ok,text)=>({ok,text,go:null}),now=env.now(),key=s.label.toLowerCase();
    const points=CHECKPOINTS.get(env)||new Map();
    CHECKPOINTS.set(env,points);
    for(const [k,p] of points)if(now<p.at||now-p.at>=1800000)points.delete(k);
    if(s.action==='clear'){
      points.clear();return reply(true,'Temporary chart checkpoints cleared. Your chart and saved layouts are unchanged.');
    }
    if(s.action==='show'){
      const rows=[...points.values()].map(p=>p.label+' • '+Math.ceil((p.at+1800000-now)/60000)+' min left');
      return reply(true,rows.length?rows.join('\n'):'No temporary chart checkpoints on this page.');
    }
    if(s.action==='swapNames'){
      const other=s.other.toLowerCase(),a=points.get(key),b=points.get(other);
      if(!a||!b||a===b)return reply(false,'Choose two different existing checkpoint names.');
      points.set(key,{...b,label:a.label});points.set(other,{...a,label:b.label});
      return reply(true,'Checkpoint names exchanged. Each snapshot keeps its original expiry.');
    }
    if(['forecast','cleanupPreview','consolidate'].includes(s.action)){
      const retained=[],duplicates=[];
      for(const point of [...points.values()].sort((a,b)=>b.at-a.at)){
        const keep=retained.find(p=>same(p.snap,point.snap));
        if(keep)duplicates.push({point,keep});else retained.push(point);
      }
      if(s.action==='forecast'){
        const until=now+s.minutes*60000;
        const lost=retained.filter(p=>p.at+1800000<=until);
        const slots=[...points.values()].filter(p=>p.at+1800000>until).length;
        return reply(true,'In '+s.minutes+' min if unchanged • Free slots • '+(4-slots)+' • Distinct snapshots left • '+(retained.length-lost.length)+'\nLast copies expiring • '+(lost.map(p=>p.label).join(', ')||'none'));
      }
      if(!duplicates.length)return reply(s.action==='cleanupPreview','No duplicate snapshots. All checkpoint names kept.');
      if(s.action==='cleanupPreview')return reply(true,duplicates.map(({point,keep})=>'Remove '+point.label+' • keep '+keep.label).join('\n')+'\nFree slots after cleanup • '+(4-retained.length));
      for(const {point} of duplicates)points.delete(point.label.toLowerCase());
      return reply(true,'Removed duplicate names • '+duplicates.map(x=>x.point.label).join(', ')+'\nRemaining • '+retained.map(p=>p.label).join(', '));
    }
    if(s.action==='duplicates'){
      const groups=[];
      for(const p of points.values()){
        const group=groups.find(a=>same(a[0].snap,p.snap));
        if(group)group.push(p);else groups.push([p]);
      }
      const rows=groups.filter(a=>a.length>1).map(a=>a.map(p=>p.label).join(' = '));
      return reply(true,rows.join('\n')||'No duplicate chart checkpoints.');
    }
    const saved=points.get(key);
    const creating=s.action==='save'||s.action==='bookmark';
    if(!saved&&!creating&&!['matching','map','protect','auditRedo'].includes(s.action))return reply(false,'No matching checkpoint on this page. Say “show chart checkpoints”.');
    if(s.action==='forget'){
      points.delete(key);return reply(true,'Checkpoint removed. Your chart is unchanged.');
    }
    if(s.action==='rename'||s.action==='compare'){
      const otherKey=s.other.toLowerCase(),other=points.get(otherKey);
      if(s.action==='compare'){
        if(!other)return reply(false,'The second checkpoint is unavailable.');
        return reply(true,same(saved.snap,other.snap)?'The two checkpoints match.':'The two checkpoints differ.');
      }
      if(other&&other!==saved)return reply(false,'That name is already in use.');
      points.delete(key);points.set(otherKey,{...saved,label:s.other});
      return reply(true,'Renamed the chart checkpoint to “'+s.other+'”. Expiration unchanged.');
    }
    if(creating&&saved)return reply(false,'That checkpoint exists. To overwrite it, say “replace chart checkpoint '+saved.label+'”.');
    if(creating&&points.size>=4)return reply(false,'Four checkpoints are in use. Forget one before saving another.');
    let current;
    try{if(env.onDesk?.())current=structuredClone(env.snap());}catch(e){}
    if(!current)return reply(false,'I need a readable chart on X Charts for this action.');
    if(s.action==='protect'||s.action==='auditRedo'){
      const h=chartHistory(env);
      if(!h||!same(current,h.states[h.cursor]))return reply(false,'No matching chart history on this page.');
      const future=s.prior?h.states.slice(0,h.cursor).reverse():h.states.slice(h.cursor+1),missing=[],rows=[];
      if(!future.length)return reply(false,s.prior?'No undo states to protect.':'No redo states to protect.');
      for(const [i,snap] of future.entries()){
        const saved=[...points.values()].find(p=>same(p.snap,snap));
        let index=missing.findIndex(p=>same(p.snap,snap));
        if(!saved&&index<0){
          index=missing.length;
          missing.push({snap,label:s.label+' '+(i+1),at:now});
        }
        rows.push((s.prior?'Undo ':'Redo ')+(i+1)+' • '+(saved?saved.label:s.action==='protect'?missing[index].label:'unprotected'));
      }
      const available=4-points.size;
      if(s.action==='auditRedo')return reply(true,rows.join('\n')+'\nNew slots needed: '+missing.length+' • free: '+available);
      if(missing.length>available||missing.some(p=>points.has(p.label.toLowerCase())))
        return reply(false,'Not enough slots or a backup name is in use. Nothing saved.');
      const copies=structuredClone(missing);
      for(const p of copies)points.set(p.label.toLowerCase(),p);
      return reply(true,rows.join('\n')+'\nNew checkpoints: '+copies.length+'. Existing expiration times unchanged.');
    }
    if(s.action==='map'){
      const h=chartHistory(env);
      if(!h||!same(current,h.states[h.cursor]))return reply(false,'No matching undo history for the current chart.');
      const rows=[...points.values()].map(p=>{
        const offsets=h.states.flatMap((state,i)=>same(p.snap,state)?[i===h.cursor?'current':(i<h.cursor?'undo ':'redo ')+Math.abs(i-h.cursor)]:[]);
        return p.label+' • '+(offsets.join(', ')||'outside history');
      });
      return reply(true,rows.join('\n')||'No temporary chart checkpoints.');
    }
    if(s.action==='matching'){
      const labels=[...points.values()].filter(p=>same(current,p.snap)).map(p=>p.label);
      return reply(true,labels.length?'Matching checkpoints — '+labels.join(', '):'No matching checkpoints.');
    }
    if(s.action==='bookmark'){
      const h=chartHistory(env);
      if(!h||!Number.isInteger(s.offset)||!s.offset||!same(current,h.states[h.cursor])||!h.states[h.cursor+s.offset])
        return reply(false,'That chart state is unavailable. Check the chart undo history.');
      current=structuredClone(h.states[h.cursor+s.offset]);
    }
    if(s.distinct&&[...points.values()].some(p=>same(current,p.snap)))
      return reply(false,'This chart already has a matching checkpoint. No slot used.');
    if(creating||s.action==='replace'){
      points.set(key,{label:s.label,at:now,snap:current});
      return reply(true,'Chart checkpoint “'+s.label+'” saved for 30 minutes on this page.');
    }
    const matches=same(current,saved.snap);
    const activeHistory=()=>{
      const h=chartHistory(env);
      return h&&same(current,h.states[h.cursor])?h:null;
    };
    if(['trace','returnHistory','between'].includes(s.action)){
      const h=activeHistory();
      if(!h)return reply(false,'No matching chart history on this page.');
      const positions=p=>h.states.flatMap((snap,i)=>p&&same(p.snap,snap)?[i]:[]);
      let start=h.cursor,finish;
      if(s.action==='between'){
        const a=positions(saved),b=positions(points.get(s.other.toLowerCase()));
        if(a.length!==1||b.length!==1||a[0]===b[0])return reply(false,'Choose two distinct checkpoints with unique positions in this history.');
        start=a[0];finish=b[0];
      }else{
        const options=positions(saved).sort((a,b)=>Math.abs(a-start)-Math.abs(b-start));
        if(!options.length)return reply(false,'Checkpoint outside retained history. Chart unchanged.');
        if(options[0]===start)return reply(true,'The chart already matches. No history movement needed.');
        if(options.length>1&&Math.abs(options[0]-start)===Math.abs(options[1]-start))
          return reply(false,'Two equally short routes. Choose undo or redo to the checkpoint.');
        finish=options[0];
      }
      const action=finish<start?'undo':'redo',count=Math.abs(finish-start);
      if(s.action==='returnHistory')return restoreChartHistory({action,count,guard:true},env);
      const entries=h.entries.slice(Math.min(start,finish),Math.max(start,finish));
      if(action==='undo')entries.reverse();
      const lines=entries.map((e,i)=>(i+1)+'. '+e.kinds.join(' + ')+(e.partial?' • incomplete request':''));
      return reply(true,(s.action==='between'?'Between checkpoints':'From current chart')+' • '+action+' '+count+'\n'+lines.join('\n')+'\nRequested categories only. Chart unchanged.');
    }
    if(s.action==='restore'&&s.condition){
      const has=snapshot=>[...points.values()].some(p=>same(snapshot,p.snap));
      if(s.condition==='no drafts are pending'){
        if(chartWork(env).pending.length)return reply(false,'Pending chart work. Review it before restoring.');
      }else if(s.condition==='current is saved'){
        if(!has(current))return reply(false,'Save the current chart as a checkpoint first.');
      }else if(s.condition==='redo is protected'){
        const h=activeHistory();
        if(!h||!h.states.slice(h.cursor+1).every(has))return reply(false,'Cannot verify protection for every redo state. Nothing changed.');
      }else if(s.other){
        const source=points.get(s.other.toLowerCase());
        if(!source||!same(current,source.snap))return reply(false,'The current chart does not match the required checkpoint.');
      }else if(!s.minutes||now-saved.at>=s.minutes*60000)return reply(false,'The checkpoint is outside the requested age limit.');
    }
    if(s.action==='preview'){
      if(matches)return reply(true,'The chart already matches. Nothing would change.');
      const h=activeHistory(),loss=h?h.states.length-1-h.cursor:0;
      const affected=[PREP_DRAFTS,PREVIEWS,UNFINISHED,BRIEFINGS].filter(store=>store.has(env)).length;
      return reply(true,'Restore would discard '+loss+' redo step'+(loss===1?'':'s')+' and clear '+affected+' stored '+(affected===1?'draft, retry or briefing. ':'drafts, retries or briefings. ')+
        (points.size<4?'A backup slot is available.':'All checkpoint slots are in use.')+
        (loss?' Use “map chart checkpoints to history” to check for a reversible route.':''));
    }
    if(s.action==='undo'||s.action==='redo'){
      const h=activeHistory(),dir=s.action==='undo'?-1:1;
      if(h)for(let i=h.cursor+dir;i>=0&&i<h.states.length;i+=dir){
        if(same(saved.snap,h.states[i]))return restoreChartHistory({action:s.action,count:Math.abs(i-h.cursor)},env);
      }
      return reply(false,'No matching checkpoint in that direction. The chart is unchanged.');
    }
    if(matches&&s.action==='backupRestore')return reply(true,'The chart already matches. No backup created.');
    if(s.action==='check'||matches)return reply(true,matches?'The chart matches this checkpoint.':'The chart differs from this checkpoint. Nothing changed.');
    const backup=s.action==='backupRestore';
    if(!backup&&s.action!=='restore')return reply(false,'Choose a checkpoint action.');
    if(backup){
      const id=s.other.toLowerCase();
      if(points.has(id)||points.size>=4)return reply(false,'Choose an unused backup name and a free checkpoint slot. Nothing changed.');
      let snapshot=current;
      if(s.endpoint){
        const h=activeHistory();
        if(!h||h.cursor===h.states.length-1)return reply(false,'No verifiable redo endpoint. Nothing changed.');
        snapshot=structuredClone(h.states.at(-1));
      }
      points.set(id,{label:s.other,at:now,snap:snapshot});
    }
    const receipt=backup?(s.endpoint?' Redo endpoint saved as “':' Current chart before restore saved as “')+s.other+'” for 30 minutes.':'';
    try{
      await env.undesk(structuredClone(saved.snap));
      if(!same(env.snap(),saved.snap))throw Error('restore');
    }catch(e){
      PREP_DRAFTS.delete(env);PREVIEWS.delete(env);UNFINISHED.delete(env);RECENT_SETUP.delete(env);BRIEFINGS.delete(env);BRIEF_RUNS.delete(env);LAST.delete(env);
      return reply(false,'I could not verify the checkpoint restore. Check the chart before continuing.'+receipt);
    }
    recordChartChange(env,current,saved.snap,{kinds:['restores'],partial:false});
    BEFORE.set(env,{desk:current,afterDesk:structuredClone(saved.snap),kept:false});
    PREP_DRAFTS.delete(env);PREVIEWS.delete(env);UNFINISHED.delete(env);RECENT_SETUP.delete(env);BRIEFINGS.delete(env);LAST.delete(env);
    return reply(true,'Restored chart checkpoint “'+saved.label+'”. Say “undo chart change” to go back.'+receipt);
  }
  // Store only the requested market and reading type. Answers are fetched afresh.
  const PREP_DRAFTS=new WeakMap();
  const compatibleReads=(a,b)=>a.market===b.market||a.ask.intent===b.ask.intent;
  function readingBatches(reads){
    const groups=[];
    for(let i=0;i<reads.length;){
      const n=reads[i+1]&&compatibleReads(reads[i],reads[i+1])?2:1;
      groups.push(reads.slice(i,i+n));i+=n;
    }
    return groups;
  }
  // Draft limit is 16 steps including at least one chart. Pair only related reads.
  function packReadings(reads){
    const cache=new Map();
    function solve(mask,n){
      if(!mask)return [];
      if(cache.has(mask))return cache.get(mask);
      const bit=mask&-mask,i=31-Math.clz32(bit),rest=mask^bit;
      let best=null;
      for(let j=i+1;j<reads.length;j++){
        if(!(rest&(1<<j))||!compatibleReads(reads[i],reads[j]))continue;
        const pairs=[[i,j],...solve(rest^(1<<j),n-2)];
        if(!best||pairs.length>best.length)best=pairs;
        if(best.length===Math.floor(n/2))break;
      }
      if(!best||best.length<Math.floor(n/2)){
        const skip=solve(rest,n-1);
        if(!best||skip.length>best.length)best=skip;
      }
      cache.set(mask,best);return best;
    }
    const paired=solve((1<<reads.length)-1,reads.length).flat(),used=new Set(paired);
    return paired.map(i=>reads[i]).concat(reads.filter((_,i)=>!used.has(i)));
  }
  async function prepareDraft(request,env){
    const at=env.now(),reply=(ok,text)=>({ok,go:null,text});
    let draft=PREP_DRAFTS.get(env),snap;
    const action=request.action;
    if(action==='preview')PREVIEWS.delete(env);
    if(action==='cancel'||action==='preview')PREP_DRAFTS.delete(env);
    if(action==='cancel')return reply(true,draft?'Preparation cancelled.':'No preparation pending.');
    try{if(env.onDesk?.())snap=structuredClone(env.snap());}catch(e){}
    if(!snap){PREP_DRAFTS.delete(env);return reply(false,'Open X Charts to review a preparation.');}
    if(action==='preview'){
      const body=request.body;
      const bundle=body&&body.length<=300&&!SPLIT.test(body)&&preparation(body);
      if(bundle?.do!=='chartBundle'||bundle.steps.length>16||bundle.steps.some(invalidPeriod))return reply(false,'Choose a supported preparation of up to 16 actions. Nothing queued.');
      const verify=HISTORY_SOURCES.get(request);
      if(request.historyBound&&!verify)return reply(false,'Request a fresh preparation from the original records.');
      draft={at,snap,verify,steps:bundle.steps,original:structuredClone(bundle.steps),past:[],future:[]};
      PREVIEWS.delete(env);
      PREP_DRAFTS.set(env,draft);
    }
    if(!draft||draft.verify&&!draft.verify()||at<draft.at||at-draft.at>=120000||new Date(at).toDateString()!==new Date(draft.at).toDateString()||!same(snap,draft.snap)){
      PREP_DRAFTS.delete(env);return reply(false,'No valid preparation pending. Preview it again on the current chart.');
    }
    if(draft.started&&!['packing','progress','fetch','review','apply','remove','set','add','check','match','align','undo','redo','compare','reset'].includes(action))
      return reply(false,'Charts already applied. Edit the remaining readings or cancel prep.');
    if(action==='undo'||action==='redo'){
      const [from,to]=action==='undo'?[draft.past,draft.future]:[draft.future,draft.past];
      if(!from.length)return reply(false,'No matching preparation edit available.');
      to.push(draft.steps);draft.steps=from.pop();
    }
    const before=structuredClone(draft.steps);
    if(action==='reset')draft.steps=structuredClone(draft.original);
    const charts=draft.steps.filter(x=>x.do!=='ask'),reads=draft.steps.filter(x=>x.do==='ask');
    const current=BRIEFINGS.get(env);
    const previous=draft.session&&current?.session===draft.session?current.items:[];
    if(action==='progress'){
      return reply(true,(draft.started?'Charts applied':'Charts not applied')+' • '+previous.filter(x=>!x.missing).length+' available • '+previous.filter(x=>x.missing).length+' missing • '+reads.length+' pending\n'+
        reads.map((r,i)=>(i+1)+'. '+name(r.market)+' • '+r.ask.intent+(r.ask.period?' ('+r.ask.period+')':'')).join('\n'));
    }
    if(action==='stage'){
      if(!reads.length)return reply(false,'No readings to defer. Say “apply prep” for the charts.');
      PREP_DRAFTS.delete(env);
      const result=await run(charts,env,true,null,draft.verify);
      if(!result.ok||result.go)return result;
      const time=env.now();
      let next;
      try{if(env.onDesk?.())next=structuredClone(env.snap());}catch(e){}
      if(!next||time<draft.at||time-draft.at>=120000||new Date(time).toDateString()!==new Date(draft.at).toDateString()||PREP_DRAFTS.has(env))
        return reply(false,result.text+'\nCharts applied. Deferred readings could not be verified.');
      PREP_DRAFTS.set(env,{...draft,started:true,snap:next,original:structuredClone(draft.steps),past:[],future:[]});
      result.text+='\nCharts applied. Say “fetch prep readings” before the original preview expires.';
      return result;
    }
    function resumeCancelled(owner,result,prior){
      if(!owner?.cancelled||owner!==BRIEF_RUNS.get(env)||PREP_DRAFTS.has(env)||BRIEFINGS.has(env))return;
      const time=env.now();
      if(time<draft.at||time-draft.at>=120000||new Date(time).toDateString()!==new Date(draft.at).toDateString()||draft.verify&&!draft.verify())return;
      let current;
      try{if(env.onDesk?.())current=structuredClone(env.snap());}catch(e){}
      if(!current||!same(current,owner.snap))return;
      if(draft.started){
        PREP_DRAFTS.set(env,draft);
        if(prior&&draft.session&&prior.session===draft.session&&same(prior.snap,current)&&!prior.refresh)
          BRIEFINGS.set(env,prior);
      }else if(owner.chartReady){
        PREP_DRAFTS.set(env,{...draft,started:true,snap:current,original:structuredClone(draft.steps),past:[],future:[]});
      }else return;
      result.text+='\nPending readings retained until the original deadline. Say “fetch prep readings” to retry without changing the chart.';
    }
    if(action==='fetch'||action==='apply'&&draft.started){
      if(action==='apply'&&!reads.length){
        PREP_DRAFTS.delete(env);
        return reply(true,'Charts already applied. Preparation complete with no further requests.');
      }
      const markets=request.markets||[];
      let chosen=markets.length?markets.flatMap(k=>reads.filter(x=>x.market===k)):reads;
      if(request.mode==='fetch next prep batch')chosen=readingBatches(reads)[0]||[];
      if(request.selection){
        if(request.selection.startsWith('next')){
          if(!Number.isInteger(request.limit)||request.limit<1||request.limit>reads.length)
            return reply(false,'Choose a reading count from 1 to '+reads.length+'. No requests sent.');
          chosen=reads.slice(0,request.limit);
        }else if(request.selection==='one prep reading per market'){
          const seen=new Set();
          chosen=reads.filter(r=>!seen.has(r.market)&&seen.add(r.market));
        }else{
          const started=request.selection==='prep for started markets';
          const known=new Set(previous.filter(r=>started||!r.missing).map(r=>r.market));
          chosen=reads.filter(r=>known.has(r.market)===started);
          if(!chosen.length)return reply(false,'No pending readings match that selection. Say “show prep progress”.');
        }
      }
      if(request.numbers){
        chosen=request.numbers.map(n=>reads[n-1]);
        if(chosen.includes(undefined)||new Set(chosen).size!==chosen.length)return reply(false,'Choose distinct pending reading numbers.');
      }
      if(request.intent)chosen=chosen.filter(x=>x.ask.intent===request.intent);
      if(!chosen.length||markets.some(k=>!reads.some(x=>x.market===k)))return reply(false,'Choose markets with pending readings.');
      PREP_DRAFTS.delete(env);
      const prior=BRIEFINGS.get(env),session=draft.session||{};
      const readingTask=run(chosen,env,false,null,draft.verify),owner=BRIEF_RUNS.get(env);
      const result=await readingTask;
      resumeCancelled(owner,result,prior);
      const remaining=reads.filter(x=>!chosen.includes(x));
      const recent=BRIEFINGS.get(env);
      if(!owner||BRIEF_RUNS.get(env)!==owner||PREP_DRAFTS.has(env)||recent?.items.length!==chosen.length)return result;
      recent.session=session;
      if(prior?.session===session&&same(prior.snap,recent.snap)&&recent.at>=prior.at&&recent.at-prior.at<600000&&new Date(prior.at).toDateString()===new Date(recent.at).toDateString()){
        const kept=prior.items.filter(x=>!recent.items.some(y=>x.market===y.market&&x.intent===y.intent));
        recent.items=kept.concat(recent.items);recent.at=prior.at;
      }
      if(remaining.length&&env.now()>=draft.at&&env.now()-draft.at<120000&&new Date(env.now()).toDateString()===new Date(draft.at).toDateString()){
        const steps=charts.concat(remaining);
        PREP_DRAFTS.set(env,{...draft,session,steps,original:structuredClone(steps),past:[],future:[]});
        result.text+='\n'+remaining.length+' readings remain in the preparation.';
      }
      return result;
    }
    if(action==='apply'||action==='edit'){
      PREP_DRAFTS.delete(env);
      if(action==='edit'){
        const preview={action:'preview',steps:charts,historyBound:!!draft.verify};
        if(draft.verify)HISTORY_SOURCES.set(preview,draft.verify);
        return setupPreview(preview,env);
      }
      const previousRun=BRIEF_RUNS.get(env);
      const task=run(draft.steps,env,false,null,draft.verify),owner=BRIEF_RUNS.get(env);
      const result=await task;
      if(reads.length&&owner!==previousRun)resumeCancelled(owner,result);
      return result;
    }
    let windowNotice='';
    const first=charts[0],panels=first.list||[{k:first.market,tf:first.frame}],keys=[...new Set(panels.map(p=>p.k))];
    const describe=x=>x.do==='ask'?name(x.market)+' • '+x.ask.intent+(x.ask.period?' ('+x.ask.period+')':''):setupLine(x);
    if(action==='compare'){
      const lines=[];
      for(const isReading of [false,true]){
        const orig=draft.original.filter(x=>(x.do==='ask')===isReading).map(describe),current=(isReading?reads:charts).map(describe);
        for(let i=0;i<Math.max(orig.length,current.length);i++)if(orig[i]!==current[i])
          lines.push((isReading?'Reading ':'Chart step ')+(i+1)+' • '+(orig[i]||'none')+' → '+(current[i]||'none'));
      }
      return reply(true,lines.join('\n')||'No changes from the original preparation.');
    }
    const recorded=previous.filter(x=>keys.includes(x.market)&&!reads.some(r=>r.market===x.market&&r.ask.intent===x.intent));
    const scope=reads.map(x=>x.ask).concat(recorded);
    if(action==='packing'){
      if(!reads.length||reads.length>15)return reply(false,'Choose a preparation with 1 to 15 pending readings.');
      if(request.priority){
        if(!reads.some(r=>r.ask.intent===request.priority))return reply(false,'No pending readings of that type.');
        reads.sort((a,b)=>Number(b.ask.intent===request.priority)-Number(a.ask.intent===request.priority));
      }else{
        const groups=readingBatches(reads),packed=packReadings(reads),minimum=readingBatches(packed).length;
        if(request.mode==='check prep batches')
          return reply(true,'Current batches: '+groups.length+' • minimum: '+minimum+'\n'+groups.map((group,i)=>(i+1)+'. '+group.map(describe).join(' + ')).join('\n'));
        if(minimum===groups.length)return reply(true,'Already at the minimum of '+minimum+' batches. Order unchanged.');
        reads.splice(0,reads.length,...packed);
      }
    }else if(action==='check'||action==='match'){
      const periods=new Set(scope.filter(x=>x.intent==='news').map(x=>x.period));
      const intents=[...new Set(scope.map(x=>x.intent))],gaps=[],notes=[];
      if(!intents.length)notes.push('Charts only. No readings requested.');
      if(periods.size>1)notes.push('Different news periods. Align pending news with “set prep news to today” and fetched news with “switch briefing news to today”.');
      for(const market of keys){
        const missing=intents.filter(intent=>!scope.some(x=>x.market===market&&x.intent===intent));
        if(missing.length)notes.push(name(market)+' • not requested: '+missing.join(', '));
        for(const intent of missing){
          const ask={intent,market};
          if(intent==='news')Object.assign(ask,{period:[...periods][0],key:null});
          gaps.push({do:'ask',market,ask,requiresChart:true});
        }
      }
      if(draft.steps.length+gaps.length>16)notes.push('Matching all readings would exceed 16 actions.');
      if(action==='check')return reply(true,(notes.join('\n')||'All selected markets have matching reading types and periods.')+'\n'+draft.steps.length+' of 16 actions planned.');
      if(!gaps.length||periods.size>1||draft.steps.length+gaps.length>16)return reply(false,notes.join('\n')||'Reading selections already match.');
      reads.push(...gaps);
    }else if(action==='windows'){
      const sizes={'1m':1,'5m':5,'15m':15,'30m':30,'1h':60,'4h':240};
      const tf=panels[0].tf;
      if(panels.length!==1||!Object.hasOwn(sizes,tf))return reply(false,'Choose one explicit intraday chart first.');
      const index=charts.findIndex(x=>x.do==='ind'),list=charts[index]?.list||[];
      const valid=n=>Number.isInteger(n)&&n>=1&&n<=999;
      const note='Nominal bar time only. Gaps and indicator values can differ.';
      if(request.family){
        const n=request.duration/sizes[tf];
        if(!valid(n)||list.length>=8||list.some(v=>v.t===request.family&&v.n===n)||index<0&&draft.steps.length>=16)
          return reply(false,'Choose a new study with 1 to 999 whole bars within the preparation limits.');
        charts.splice(1,index<0?0:1,{do:'ind',list:[...list,{t:request.family,n}]});
      }else{
        if(!list.length||list.some(v=>!valid(v.n)||!/^(ema|sma|wma|hma|rsi|atr)$/.test(v.t)))
          return reply(false,'Use explicit periods for all moving averages, RSI or ATR first.');
        const spans=list.map(v=>v.n*sizes[tf]);
        if(request.command==='show prep study windows')
          return reply(true,list.map((v,i)=>v.t.toUpperCase()+' '+v.n+' • '+spans[i]+' minutes').join('\n')+'\n'+note);
        const options=Object.keys(sizes).filter(k=>k!==tf&&spans.every(span=>valid(span/sizes[k])));
        if(request.command==='find compatible prep intervals')
          return reply(true,'Exact alternatives: '+(options.join(', ')||'none')+'\n'+note);
        if(request.command==='rank prep intervals by drift'){
          const ranked=[];
          for(const [key,minutes] of Object.entries(sizes)){
            if(key===tf)continue;
            const bars=spans.map(span=>Math.round(span/minutes));
            if(!bars.every(valid)||new Set(bars.map((n,i)=>list[i].t+':'+n)).size!==list.length)continue;
            const drift=bars.map((n,i)=>Math.abs(n*minutes-spans[i]));
            ranked.push({key,worst:Math.max(...drift),total:drift.reduce((sum,n)=>sum+n,0)});
          }
          ranked.sort((a,b)=>a.worst-b.worst||a.total-b.total);
          return reply(true,(ranked.map(r=>r.key+' • maximum '+r.worst+' min • total '+r.total+' min').join('\n')||'No feasible alternatives.')+'\nNearest whole bars. '+note);
        }
        const size=sizes[request.target];
        if(!size||request.target===tf)return reply(false,'Choose a different supported intraday interval.');
        const round=request.round==='down'?Math.floor:request.round==='up'?Math.ceil:Math.round;
        const proposed=list.map((v,i)=>({...v,n:round(spans[i]/size)}));
        const errors=proposed.map((v,i)=>v.n*size-spans[i]);
        const describeShift=(v,i)=>list[i].t.toUpperCase()+' '+list[i].n+' → '+v.n+' bars ('+(errors[i]>0?'+':'')+errors[i]+' minutes)';
        const blocked=proposed.some(v=>!valid(v.n))||new Set(proposed.map(v=>v.t+':'+v.n)).size!==list.length;
        const report=proposed.map(describeShift).join('\n')+'\n'+note;
        if(blocked){
          const conflicts=new Map();
          proposed.forEach((v,i)=>{
            const key=v.t.toUpperCase()+' '+v.n;
            if(!conflicts.has(key))conflicts.set(key,[]);
            conflicts.get(key).push(list[i].n);
          });
          const issues=[...conflicts].filter(([,ns])=>ns.length>1).map(([key,ns])=>'Collision at '+key+' • original periods '+ns.join(', '));
          return reply(false,[report,'Rounding would create duplicate or out-of-range periods. No changes made.',...issues].join('\n'));
        }
        if(request.command==='inspect retiming to')return reply(true,report+'\nNearest whole bars, ties rounded up. Draft unchanged.');
        const outside=i=>request.percent?100*Math.abs(errors[i])>spans[i]*request.tolerance:Math.abs(errors[i])>request.tolerance;
        if(errors.some((_,i)=>outside(i)))
          return reply(false,'Outside tolerance:\n'+proposed.map(describeShift).filter((_,i)=>outside(i)).join('\n')+'\nExact alternatives: '+(options.join(', ')||'none'));
        if(errors.some(Boolean))windowNotice=report+'\n';
        charts[index]={...charts[index],list:proposed};
        charts[0]=first.list?{...first,list:[{...panels[0],tf:request.target}]}:{...first,frame:request.target};
      }
    }else if(action==='overlays'){
      if(panels.length!==1)return reply(false,'Choose a single preparation panel first.');
      const study=charts.findIndex(x=>x.do==='ind'),mark=charts.findIndex(x=>x.do==='mark');
      if(request.command==='clear prep overlays')charts.splice(1);
      else if(request.command==='clear prep studies'){
        if(study<0)return reply(false,'No queued studies to clear.');
        charts.splice(study,1);
      }else if(request.marks){
        const what={daily:'day',weekly:'week',both:'both'}[request.marks];
        if(!what&&request.marks!=='none')return reply(false,'Choose daily, weekly, both or none.');
        if(mark>=0)charts.splice(mark,1);
        if(what)charts.push({do:'mark',what,market:null});
      }else{
        let list;
        if(request.studies)list=indsIn(request.studies);
        else if(request.revision){
          const revised=reviseStudies(charts,null,request.revision);
          if(revised.error)return reply(false,revised.error);
          if(revised.steps.length!==1)return reply(false,'Keep the preparation studies together.');
          list=revised.steps[0].list;
        }
        if(!list?.length||list.length>8||invalidPeriod({do:'ind',list}))return reply(false,'Choose up to eight supported studies with positive periods.');
        charts.splice(1,study<0?0:1,{do:'ind',list});
      }
    }else if(action==='align'){
      reads.sort((a,b)=>keys.indexOf(a.market)-keys.indexOf(b.market));
    }else if(['expand','drop','order'].includes(action)){
      let updated=panels.slice();
      if(action==='expand'){
        const dest=chartTarget(request.target);
        if(!dest?.market||!dest.frame||panels.length>=4||panels.some(p=>p.k===dest.market&&p.tf===dest.frame))
          return reply(false,'Choose a distinct market and interval within the four-panel limit.');
        if(charts.length>1)return reply(false,'This chart has studies or marks. Preview a comparison without them before adding panels.');
        updated.push({k:dest.market,tf:dest.frame});
      }else if(action==='drop'){
        if(!panels[request.index]||panels.length===1)return reply(false,'Choose a panel to drop and leave at least one chart.');
        const [removed]=updated.splice(request.index,1);
        if(!updated.some(p=>p.k===removed.k)){
          for(let i=reads.length-1;i>=0;i--)if(reads[i].market===removed.k)reads.splice(i,1);
        }
      }else{
        const order=request.sequence.split(/, *(?:and )?| and /);
        if(order.length!==panels.length||order.some(n=>!/^[1-4]$/.test(n)||!panels[n-1])||new Set(order).size!==panels.length)
          return reply(false,'List each current preparation panel number once.');
        updated=order.map(n=>panels[n-1]);
      }
      charts[0]=updated.length===1?{do:'chart',market:updated[0].k,frame:updated[0].tf}:{do:'charts',market:updated[0].k,list:updated};
    }else if(action==='replace'){
      const {market,replacement}=request;
      if(!keys.includes(market)||!Object.hasOwn(D.markets,replacement)||keys.includes(replacement))return reply(false,'Choose a listed market and a different supported market outside the selection.');
      if(first.list)for(const p of panels){if(p.k===market)p.k=replacement;}
      if(first.market===market)first.market=replacement;
      for(const r of reads)if(r.market===market)r.market=r.ask.market=replacement;
    }else if(action==='panel'){
      const panel=panels[request.index];
      if(!panel||!Object.hasOwn(TF_NAME,request.frame)||panels.some(p=>p!==panel&&p.k===panel.k&&p.tf===request.frame))
        return reply(false,'Choose an existing panel and a supported interval that keeps panels distinct.');
      if(panel.tf&&panel.tf!==request.frame&&charts.some(s=>s.do==='ind'))
        windowNotice='Study periods stay in bars. Changing '+panel.tf+' to '+request.frame+' changes the time covered. Undo this edit and say “show prep study windows” to check intraday durations.\n';
      if(first.list)panel.tf=request.frame;else first.frame=request.frame;
    }else if(action==='add'){
      const markets=request.all?keys:[request.market],intent=request.intent;
      if(!['price','trend','levels','news'].includes(intent)||markets.some(k=>!keys.includes(k)))return reply(false,'Choose a supported reading and a market in this preparation.');
      const missing=markets.filter(k=>!scope.some(x=>x.market===k&&x.intent===intent));
      if(!missing.length||draft.steps.length+missing.length>16)return reply(false,'Choose a new reading within the 16-action limit.');
      const periods=new Set(scope.filter(x=>x.intent==='news').map(x=>x.period));
      if(intent==='news'&&periods.size>1)return reply(false,'Set one news period before adding more news.');
      for(const market of missing){
        const ask={intent,market};
        if(intent==='news')Object.assign(ask,{period:[...periods][0]||'today',key:null});
        reads.push({do:'ask',ask,market,requiresChart:true});
      }
    }else if(action==='remove'){
      if(!reads[request.index])return reply(false,'Choose a numbered reading from the preview. Preparation unchanged.');
      reads.splice(request.index,1);
    }else if(action==='set'){
      if(!['today','tomorrow','week'].includes(request.period)||!reads.some(x=>x.ask.intent==='news'))return reply(false,'No matching news reading. Preparation unchanged.');
      for(const x of reads)if(x.ask.intent==='news')x.ask.period=request.period;
    }
    draft.steps=charts.concat(reads);
    if(!same(before,draft.steps)){
      draft.past.push(before);if(draft.past.length>10)draft.past.shift();
      draft.future=[];
    }
    const midnight=new Date(at);midnight.setHours(24,0,0,0);
    const summary=reads.map((x,i)=>(i+1)+'. '+describe(x));
    return reply(true,(windowNotice||(action==='windows'?'Nominal bar time only. Gaps and indicator values can differ.\n':''))+(draft.started?'Charts already applied • pending readings only\n':'Preparation preview • no changes made\n')+charts.map(setupLine).join('\n')+'\nReadings • '+reads.length+'\n'+summary.join('\n')+
      '\nSay “apply prep” or “cancel prep” within '+Math.ceil((Math.min(draft.at+120000,midnight.getTime())-at)/1000)+' seconds.');
  }
  const BRIEFINGS=new WeakMap(),BRIEF_RUNS=new WeakMap(),REFRESH_PLANS=new WeakMap();
  function briefLine(item,answer){
    return name(item.market)+' • '+item.ask.intent+' — '+(answer.ok?answer.text:'Unavailable. '+answer.text);
  }
  async function briefingRead(s,env){
    const saved=BRIEFINGS.get(env),now=env.now(),reply=(ok,text)=>({ok,text,go:null});
    if(s.action==='forget'&&!s.markets?.length&&!s.intent){
      clearPanelRead(RECENT_SETUP.get(env));
      BRIEFINGS.delete(env);BRIEF_RUNS.delete(env);
      if(LAST.get(env)?.some(x=>x.requiresChart))LAST.delete(env);
      return reply(true,'Chart briefing shortcuts cleared.');
    }
    let snap;
    try{if(env.onDesk?.())snap=env.snap();}catch(e){}
    if(!saved||!snap||saved.verify&&!saved.verify()||now<saved.at||saved.items.some(x=>now<x.checkedAt)||now-saved.at>=600000||new Date(now).toDateString()!==new Date(saved.at).toDateString()||!same(saved.snap,snap)){
      BRIEFINGS.delete(env);return reply(false,'Prepare a fresh chart briefing first.');
    }
    if(s.action==='progress'||s.action==='cancel'){
      const {refresh,...prior}=saved;
      if(!refresh)return reply(false,'No briefing refresh in progress.');
      if(s.action==='cancel'){
        BRIEFINGS.set(env,prior);if(refresh.plan)REFRESH_PLANS.set(prior,refresh.plan);refresh.cancel();
        return reply(true,'Refresh cancelled. Outstanding results will be ignored. Previous statuses kept.');
      }
      return reply(true,refresh.done+' of '+refresh.total+' readings checked. Awaiting '+refresh.current.join(', ')+'.'+(refresh.failures?' Unavailable so far: '+refresh.failures+'.':''));
    }
    if(s.action==='undo'||s.action==='redo'){
      if(saved.refresh)return reply(false,'Finish or cancel the current refresh first.');
      const [from,to]=s.action==='undo'?['past','future']:['future','past'];
      if(!saved[from]?.length)return reply(false,'No matching briefing edit available.');
      const target=saved[from].at(-1);
      const items=target.map(t=>saved.items.find(x=>x.market===t.market&&x.intent===t.intent&&x.period===t.period)||t);
      for(const x of items)delete x.change;
      BRIEFINGS.set(env,{...saved,items,[from]:saved[from].slice(0,-1),[to]:[...(saved[to]||[]),saved.items].slice(-10)});
      return reply(true,'Restored briefing selection. No requests sent.\n'+items.map(x=>name(x.market)+' • '+x.intent+(x.period?' ('+x.period+')':'')).join('\n'));
    }
    const markets=s.markets||[];
    const selected=saved.items.filter(x=>(!markets.length||markets.includes(x.market))&&(!s.intent||x.intent===s.intent));
    if(!selected.length||markets.some(k=>!selected.some(x=>x.market===k)))return reply(false,'No matching readings for that full selection.');
    if(s.action==='forget'){
      clearPanelRead(RECENT_SETUP.get(env),selected);
      const items=saved.items.filter(x=>!selected.includes(x));
      if(items.length)BRIEFINGS.set(env,{...saved,refresh:null,items,past:[],future:[]});else BRIEFINGS.delete(env);
      if(LAST.get(env)?.some(x=>x.requiresChart))LAST.delete(env);
      return reply(true,'Removed '+selected.length+' briefing shortcuts. '+items.length+' remain.');
    }
    if(s.action==='inspect')return reply(true,selected.map(x=>name(x.market)+' • '+x.intent+(x.period?' ('+x.period+')':'')+' — '+(x.missing?'missing':'last read succeeded')).join('\n'));
    if(s.action==='coverage'){
      const groups=[...new Set(selected.map(x=>x.market))].map(k=>{
        const readings=selected.filter(x=>x.market===k),missing=readings.filter(x=>x.missing);
        return name(k)+' • '+(readings.length-missing.length)+'/'+readings.length+' available'+(missing.length?' • missing '+missing.map(x=>x.intent).join(', '):'');
      });
      return reply(true,groups.join('\n'));
    }
    if(s.action==='changes'){
      const changes=selected.filter(x=>x.change);
      return reply(true,changes.map(x=>name(x.market)+' • '+x.intent+' — '+x.change).join('\n')||'No availability changes in the last refresh for this selection.');
    }
    if(s.action==='success')return reply(true,selected.map(x=>name(x.market)+' • '+x.intent+' — '+(x.successAt==null?'no successful request':Math.floor((now-x.successAt)/1000)+'s since last success')).join('\n'));
    const midnight=new Date(saved.at);midnight.setHours(24,0,0,0);
    if(s.action==='age')return reply(true,selected.map(x=>name(x.market)+' • '+x.intent+' — '+(x.missing?'failed':'succeeded')+' '+Math.floor((now-x.checkedAt)/1000)+'s ago').join('\n')+
      '\nShortcut expires in '+Math.ceil((Math.min(saved.at+600000,midnight.getTime())-now)/1000)+'s. These are request times, not source timestamps.');
    if(s.action==='repeated')return reply(true,selected.filter(x=>x.failures>=2).map(x=>name(x.market)+' • '+x.intent+' — '+x.failures+' consecutive failures').join('\n')||'No repeated failures in this selection.');
    if(['older','skew'].includes(s.action)&&(!Number.isInteger(s.seconds)||s.seconds<1||s.seconds>=600))return reply(false,'Choose a threshold of 1 to 599 seconds.');
    const incomplete=new Set(selected.filter(x=>x.missing).map(x=>x.market));
    let chosen=selected.filter(x=>s.action==='older'?now-x.checkedAt>s.seconds*1000:s.action==='incomplete'?incomplete.has(x.market):s.action==='refresh'||x.missing);
    if(s.action==='never'||s.action==='firstFailure')
      chosen=selected.filter(x=>x.missing&&(s.action==='never'?x.successAt==null:x.failures===1));
    if(s.action==='spread'||s.action==='skew'){
      const keys=markets.length?markets:[...new Set(selected.map(x=>x.market))];
      if(keys.length<2)return reply(false,'Choose two or more briefing markets.');
      const report=[];
      chosen=[];
      for(const type of new Set(selected.map(x=>x.intent))){
        const group=keys.map(k=>selected.find(x=>x.market===k&&x.intent===type));
        if(group.some(x=>!x||x.missing||x.successAt==null)||type==='news'&&new Set(group.map(x=>x.period)).size>1){
          report.push(type+' • incomplete or different periods');continue;
        }
        const sorted=group.slice().sort((a,b)=>a.successAt-b.successAt);
        const gap=sorted.at(-1).successAt-sorted[0].successAt;
        report.push(type+' • '+gap+' ms'+(gap?' • earliest '+name(sorted[0].market)+' • latest '+name(sorted.at(-1).market):''));
        if(gap>s.seconds*1000)chosen.push(...group);
      }
      if(s.action==='spread')return reply(true,report.join('\n')+'\nLocal request completion times only. Source timestamps may differ.');
      if(!chosen.length)return reply(true,'No complete, comparable groups exceed the requested gap. No requests sent.');
    }
    let activePlan;
    if(s.action==='plan'){
      if(saved.refresh)return reply(false,'Finish or cancel the active refresh first.');
      const plan=s.mode==='preview briefing refresh'?{at:now,items:selected,original:selected,past:[],future:[]}:REFRESH_PLANS.get(saved);
      if(!plan||now<plan.at||now-plan.at>=120000){
        REFRESH_PLANS.delete(saved);
        return reply(false,'Say “preview briefing refresh” to start a fresh plan.');
      }
      if(s.mode==='cancel refresh plan'){
        REFRESH_PLANS.delete(saved);return reply(true,'Refresh plan cancelled. Briefing shortcuts retained.');
      }
      const readingKey=x=>x.intent+':'+(x.period||'');
      const plannedMarkets=[...new Set(plan.items.map(x=>x.market))];
      if(s.mode==='show refresh market coverage'){
        const rows=plannedMarkets.map(k=>{
          const items=plan.items.filter(x=>x.market===k);
          return name(k)+' • '+items.length+' selected • '+items.filter(x=>x.missing).length+' missing • '+plan.original.filter(x=>x.market===k&&!plan.items.includes(x)).length+' omitted';
        });
        for(const k of new Set(plan.original.map(x=>x.market)))if(!plannedMarkets.includes(k))rows.push(name(k)+' • omitted entirely');
        return reply(true,rows.join('\n')+'\nNo readings requested.');
      }
      if(s.mode==='apply refresh plan if markets match'){
        const keys=k=>plan.items.filter(x=>x.market===k).map(readingKey).sort();
        const first=keys(plannedMarkets[0]);
        if(plannedMarkets.length<2||!plannedMarkets.every(k=>same(first,keys(k))))
          return reply(false,'Select at least two markets with identical reading types and periods. Plan unchanged.');
      }
      if(s.mode.startsWith('apply refresh plan')||s.mode==='apply next refresh batch'||s.limit!==undefined){
        if(s.budget!==undefined&&(!Number.isInteger(s.budget)||s.budget<1||s.budget>120))return reply(false,'Choose a refresh budget from 1 to 120 seconds.');
        if(s.limit!==undefined&&(!Number.isSafeInteger(s.limit)||s.limit<1||s.limit>plan.items.length))
          return reply(false,'Choose a request count from 1 through '+plan.items.length+'. Plan unchanged.');
        if(s.failures>plan.items.length)return reply(false,'The failure threshold exceeds the pending request count. Plan unchanged.');
        activePlan=plan;
        REFRESH_PLANS.delete(saved);
        chosen=plan.items.slice(0,s.limit??(s.mode==='apply next refresh batch'?2:plan.items.length));
      }else{
        let next;
        if(s.mode==='keep refresh markets with gaps'||s.mode==='keep refresh peers of missing readings'){
          const byMarket=s.mode==='keep refresh markets with gaps';
          const key=byMarket?x=>x.market:readingKey;
          const gaps=new Set(plan.items.filter(x=>x.missing).map(key));
          next=plan.items.filter(x=>gaps.has(key(x)));
          if(!next.length)return reply(false,'No missing readings in this selection. Plan unchanged.');
        }else if(s.mode==='restore refresh market coverage'||s.mode==='restore refresh reading coverage'){
          const key=s.mode==='restore refresh market coverage'?x=>x.market:readingKey;
          const chosenKeys=new Set(plan.items.map(key));
          const additions=plan.original.filter(x=>!plan.items.includes(x)&&chosenKeys.has(key(x)));
          if(!additions.length)return reply(false,'No omitted readings for that selection. Plan unchanged.');
          next=plan.items.concat(additions);
        }else if(s.numbers){
          next=s.numbers.map(n=>plan.items[n-1]);
          if(!next.length||next.some(x=>!x)||new Set(next).size!==next.length)return reply(false,'Choose distinct current refresh item numbers.');
        }else if(s.mode==='order refresh oldest first'){
          next=plan.items.slice().sort((a,b)=>a.checkedAt-b.checkedAt);
        }else if(s.mode==='group refresh by reading'){
          const groups=new Map();
          for(const item of plan.items){
            const key=item.intent+':'+(item.period||'');
            if(!groups.has(key))groups.set(key,[]);
            groups.get(key).push(item);
          }
          next=[...groups.values()].flat();
        }else if(s.mode==='prioritize missing refreshes'){
          next=plan.items.slice().sort((a,b)=>Number(b.missing)-Number(a.missing));
        }else if(s.mode==='requeue failed refresh items'){
          const retry=(plan.failed||[]).filter(x=>x.missing&&!plan.items.includes(x));
          if(!retry.length)return reply(false,'No earlier failed items to add to this pending plan.');
          next=plan.items.concat(retry);
        }else if(s.cooldown!==undefined){
          if(!Number.isInteger(s.cooldown)||s.cooldown<1||s.cooldown>600)return reply(false,'Choose a delay from 1 to 600 seconds.');
          next=plan.items.filter(x=>!x.missing||x.failures<2||now-x.checkedAt>=s.cooldown*1000);
          if(!next.length)return reply(false,'Every item is still within the delay. Plan unchanged.');
        }else if(s.mode==='show refresh batches'){
          const rows=[];
          for(let i=0;i<plan.items.length;i+=2){
            const pair=plan.items.slice(i,i+2);
            const label=x=>name(x.market)+' '+x.intent+(x.period?' ('+x.period+')':'');
            rows.push('Batch '+(1+i/2)+' • '+pair.map(label).join(' + '));
          }
          return reply(true,rows.join('\n')+'\nNo readings requested.');
        }else if(s.mode==='prioritize oldest successful readings'){
          next=plan.items.slice().sort((a,b)=>(a.successAt??-Infinity)-(b.successAt??-Infinity));
        }else if(s.age!==undefined){
          if(!Number.isInteger(s.age)||s.age<1||s.age>600)return reply(false,'Choose 1 to 600 seconds.');
          next=plan.items.filter(x=>x.missing||x.successAt==null||now-x.successAt>=s.age*1000);
          if(!next.length)return reply(false,'All remaining readings succeeded recently. Plan unchanged.');
        }else if(s.mode==='keep comparable refreshes'){
          const markets=new Set(plan.items.map(x=>x.market)),coverage=new Map();
          const key=x=>x.intent+':'+(x.period||'');
          for(const x of plan.items){
            if(!coverage.has(key(x)))coverage.set(key(x),new Set());
            coverage.get(key(x)).add(x.market);
          }
          next=plan.items.filter(x=>coverage.get(key(x)).size===markets.size);
          if(markets.size<2||!next.length)return reply(false,'Choose at least two markets sharing a reading and time window. Plan unchanged.');
        }else if(s.mode==='interleave refresh markets'){
          const queues=new Map();
          for(const item of plan.items){
            if(!queues.has(item.market))queues.set(item.market,[]);
            queues.get(item.market).push(item);
          }
          next=[];
          while(next.length<plan.items.length)for(const queue of queues.values())if(queue.length)next.push(queue.shift());
        }else if(s.mode==='reset refresh plan'){
          next=plan.original;
        }else if(s.mode==='show omitted refresh items'||s.mode==='restore omitted missing readings'){
          const current=new Set(plan.items),omitted=plan.original.filter(item=>!current.has(item));
          if(s.mode==='show omitted refresh items')return reply(true,omitted.map(x=>name(x.market)+' • '+x.intent+(x.period?' ('+x.period+')':'')+(x.missing?' • missing':'')).join('\n')||'No omitted items in this pending plan.');
          const missing=omitted.filter(item=>item.missing);
          if(!missing.length)return reply(false,'No omitted missing readings to restore.');
          next=plan.items.concat(missing);
        }else if(s.mode==='undo refresh plan edit'||s.mode==='redo refresh plan edit'){
          const undo=s.mode.startsWith('undo'),from=undo?plan.past:plan.future,to=undo?plan.future:plan.past;
          if(!from.length)return reply(false,'No refresh plan edits to '+(undo?'undo':'redo')+'.');
          to.push(plan.items);plan.items=from.pop();
        }
        if(next&&(next.length!==plan.items.length||next.some((x,i)=>x!==plan.items[i]))){
          plan.future=[];plan.past.push(plan.items);if(plan.past.length>10)plan.past.shift();
          plan.items=next;
        }
        REFRESH_PLANS.set(saved,plan);
        const limit=Math.min(plan.at+120000,saved.at+600000,midnight.getTime());
        return reply(true,plan.items.map((x,i)=>(i+1)+'. '+name(x.market)+' • '+x.intent+(x.period?' ('+x.period+')':'')+(x.missing?' • missing':'')).join('\n')+
          '\n'+Math.ceil(plan.items.length/2)+' batches. Say “apply refresh plan” within '+Math.ceil((limit-now)/1000)+' seconds.');
      }
    }
    if(s.action==='alignment'||s.action==='shared'){
      const keys=markets.length?markets:[...new Set(selected.map(x=>x.market))];
      if(keys.length<2)return reply(false,'Choose two or more briefing markets.');
      const summary=[],common=[];
      for(const type of new Set(selected.map(x=>x.intent))){
        const entries=selected.filter(x=>x.intent===type);
        const absent=keys.filter(k=>!entries.some(x=>x.market===k)),failed=entries.filter(x=>x.missing);
        const mixed=type==='news'&&new Set(entries.map(x=>x.period)).size>1;
        const notes=[];
        if(absent.length)notes.push('not requested for '+absent.map(k=>name(k)).join(', '));
        if(mixed)notes.push('different news periods');
        if(failed.length)notes.push('unavailable for '+failed.map(x=>name(x.market)).join(', '));
        if(!absent.length&&!mixed)common.push(type);
        summary.push(type+' • '+(notes.join(' / ')||'available across all selected markets'));
      }
      if(s.action==='alignment')return reply(true,summary.join('\n'));
      if(!common.length)return reply(false,'No shared readings with matching periods.');
      chosen=keys.flatMap(k=>selected.filter(x=>x.market===k&&common.includes(x.intent)));
    }
    const additions=[],replacements=new Map();
    if(['add','match','switch','subset'].includes(s.action)){
      const keys=markets.length?markets:[...new Set(selected.map(x=>x.market))];
      const intents=s.action==='match'?[...new Set(selected.map(x=>x.intent))]:s.action==='switch'?['news']:s.intents;
      const periods=new Set(selected.filter(x=>x.intent==='news').map(x=>x.period));
      chosen=[];
      for(const market of keys)for(const intent of intents){
        const current=selected.find(x=>x.market===market&&x.intent===intent);
        if(s.action==='switch'||s.action==='subset'){
          if(!current)return reply(false,'Every selected market needs that reading first.');
          if(s.action==='subset')chosen.push(current);
          else if(current.period!==s.period){
            const replacement={market,intent,period:s.period,failures:0};
            replacements.set(current,replacement);chosen.push(replacement);
          }
        }else if(!current){
          if(intent==='news'&&periods.size>1)return reply(false,'Choose a single briefing news period before matching readings.');
          const item={market,intent,period:intent==='news'?[...periods][0]||'today':undefined,failures:0};
          additions.push(item);chosen.push(item);
        }
      }
      if(!chosen.length)return reply(true,'The selected readings already match. No requests sent.');
    }
    if(s.action==='show')return reply(true,chosen.map(x=>name(x.market)+' • '+x.intent).join('\n')||'No missing readings in that selection.');
    if(!chosen.length)return reply(false,'No matching readings in that briefing.');
    const signature=JSON.stringify(chosen.map(x=>[x.market,x.intent,x.period]).sort());
    if(saved.refresh?.signature===signature)return reply(false,'Those readings are already refreshing. Say “show briefing progress”.');
    const lines=[],w=checked(env),pending={...saved},updates=[];
    BRIEFINGS.set(env,pending);
    let bad=0;
    const width=s.failures||s.mode==='apply refresh plan one at a time until failure'?1:2;
    for(let i=0;i<chosen.length;i+=width){
      if(activePlan&&i>0&&(env.now()-activePlan.at>=120000||env.now()<activePlan.at)){
        lines.push('Refresh plan expired before the next batch. No further requests sent.');
        chosen=chosen.slice(0,i);bad++;break;
      }
      if(activePlan&&s.budget&&i>0&&env.now()-now>=s.budget*1000){
        chosen=chosen.slice(0,i);lines.push('Time budget reached after the last batch.');break;
      }
      const pair=chosen.slice(i,i+width),batchStart=env.now();
      let cancel;
      const cancelled=new Promise(resolve=>{cancel=()=>resolve(null);});
      pending.refresh={signature,failures:bad,plan:activePlan,done:i,total:chosen.length,current:pair.map(x=>name(x.market)+' '+x.intent),cancel};
      env.briefingProgress?.(i,chosen.length,()=>{
        if(BRIEFINGS.get(env)===pending&&pending.refresh?.cancel===cancel){const restored={...saved,refresh:null};BRIEFINGS.set(env,restored);
          if(activePlan)REFRESH_PLANS.set(restored,activePlan);
          cancel();}
      });
      const results=await Promise.race([cancelled,Promise.all(pair.map(async x=>{
        const ask={intent:x.intent,market:x.market};
        if(x.intent==='news')Object.assign(ask,{period:x.period,key:null});
        const item={do:'ask',market:x.market,ask};
        const answer=await safely(item,w);
        return {text:briefLine(item,answer),missing:!answer.ok,checkedAt:env.now()};
      }))]);
      if(!results)return reply(true,'Refresh cancelled. Previous statuses kept.');
      if(BRIEFINGS.get(env)!==pending)return reply(false,'The briefing changed. Ask again for the current selection.');
      try{
        const at=env.now();
        if(at<now||results.some(r=>r.checkedAt<now||r.checkedAt>at)||at-saved.at>=600000||new Date(at).toDateString()!==new Date(saved.at).toDateString()){
          BRIEFINGS.delete(env);return reply(false,'Briefing expired during refresh. Prepare a fresh one.');
        }
        if(saved.verify&&!saved.verify()||!env.onDesk?.()||!same(saved.snap,env.snap()))throw Error('changed');
      }catch(e){
        BRIEFINGS.delete(env);return reply(false,'The chart changed during the briefing. Prepare a fresh one.');
      }
      results.forEach((r,j)=>{updates.push([pair[j],r.missing,r.checkedAt]);if(r.missing)bad++;lines.push(r.text);});
      let reason='';
      if(s.stop==='a reading recovers'&&results.some((r,j)=>pair[j].missing&&!r.missing))reason='an unavailable reading recovered';
      if(s.stop==='a reading becomes unavailable'&&results.some((r,j)=>!pair[j].missing&&r.missing))reason='a previously available reading became unavailable';
      if(s.stop==='a whole batch fails'&&results.every(r=>r.missing))reason='every reading in a batch failed';
      if(s.failures&&bad>=s.failures)reason='the missing reading limit was reached';
      if(s.slow&&env.now()-batchStart>s.slow*1000)reason='a batch exceeded the requested duration';
      if(reason&&i+width<chosen.length){
        lines.push('Paused because '+reason+'.');
        chosen=chosen.slice(0,i+width);break;
      }
      const changed=s.mode==='apply refresh plan until availability changes'&&results.some((r,j)=>pair[j].missing!==r.missing);
      if((changed||bad&&(s.mode==='apply refresh plan one at a time until failure'||s.mode==='apply refresh plan until failure'))&&i+width<chosen.length){
        chosen=chosen.slice(0,i+width);
        lines.push(changed?'Paused after availability changed.':width===1?'Paused at the first missing reading.':'Paused after a batch with missing results.');
        break;
      }
    }
    delete pending.refresh;
    if(additions.length||replacements.size){
      pending.past=[...(saved.past||[]),saved.items].slice(-10);
      pending.future=[];
    }
    pending.items=saved.items.map(item=>replacements.get(item)||item).concat(additions);
    for(const item of pending.items)delete item.change;
    for(const [item,missing,checkedAt] of updates){
      if(item.checkedAt!=null&&item.missing!==missing)item.change=missing?'became unavailable':'recovered';
      if(!missing)item.successAt=checkedAt;
      Object.assign(item,{missing,checkedAt,failures:missing?item.failures+1:0});
    }
    if(activePlan&&chosen.length<activePlan.items.length){
      const rest=activePlan.items.slice(chosen.length);
      if(env.now()-activePlan.at<120000){
        const failed=[...new Set([...(activePlan.failed||[]),...chosen])].filter(x=>x.missing);
        REFRESH_PLANS.set(pending,{at:activePlan.at,items:rest,original:rest,past:[],future:[],failed});
        lines.push(rest.length+(rest.length===1?' refresh item remains':' refresh items remain')+'. Say “apply next refresh batch”.');
      }else if(!lines.at(-1).startsWith('Refresh plan expired'))lines.push('Refresh plan expired. Preview again for the remaining readings.');
    }
    return reply(!bad,lines.join('\n'));
  }
  function retryableChartStep(s){
    return /^(chart|charts|ind|level|mark|sight)$/.test(s.do)||(s.do==='tool'&&SWITCH.test(s.k))||(s.do==='replay'&&!s.off);
  }
  const APPLIED_CHARTS=new WeakMap();
  function appliedCharts(result){
    return result?.ok?APPLIED_CHARTS.get(result)||[]:[];
  }
  function selectedCharts(steps){
    const selections=[];
    for(const s of steps){
      if(s.fromHistory||s.fromAlert)continue;
      if(s.do==='charts'&&Array.isArray(s.list)&&s.list.length<=4){
        for(const p of s.list)if(p?.k&&p.tf)selections.push({do:'chart',market:p.k,frame:p.tf});
      }else if(['chart','ind','unind','level','levels','mark'].includes(s.do)&&s.market&&s.frame){
        selections.push({do:'chart',market:s.market,frame:s.frame});
      }
    }
    return selections;
  }
  async function run(steps, env, staged=false, alertSource=null, historySource=null, readingFocus=null) {
    const handoffCheck=HANDOFF_CHECKS.get(steps);
    HANDOFF_CHECKS.delete(steps);
    if(steps.length===1&&steps[0].do==='goalAlertAudit'){
      const request=steps[0],verify=HISTORY_SOURCES.get(request);
      if(!verify?.())return {ok:false,go:null,text:'Goal chart links changed. Check again.'};
      const coverage=()=>{
        const byMarket=new Map();
        for(const x of env.alerts()){
          if(!x||!Object.hasOwn(D.markets,x.k)||!['a','b'].includes(x.d)||!Number.isFinite(Number(x.p))||Number(x.p)<=0)continue;
          if(!byMarket.has(x.k))byMarket.set(x.k,{a:new Set(),b:new Set()});
          byMarket.get(x.k)[x.d].add(Number(x.p));
        }
        return byMarket;
      };
      const active=coverage();
      const summary=k=>name(k)+' • upper '+(active.get(k)?.a.size||0)+' • lower '+(active.get(k)?.b.size||0);
      if(request.mode==='show unlinked alert markets'){
        const unlinked=[...active.keys()].filter(k=>!request.rows.some(r=>r.market===k));
        return {ok:true,go:null,text:unlinked.map(summary).join('\n')||'No unlinked alert markets.'};
      }
      if(request.mode==='show shared goal alerts'){
        const shared=[];
        for(const k of active.keys()){
          const ids=request.rows.filter(r=>r.market===k).map(r=>r.id);
          if(ids.length>1)shared.push(summary(k)+' • goals '+ids.join(', '));
        }
        return {ok:true,go:null,text:shared.join('\n')||'No alert markets shared by multiple goals.'};
      }
      if(request.selection){
        PREVIEWS.delete(env);PREP_DRAFTS.delete(env);
        const select=map=>{
          const panels=new Map();
          for(const {market:k,frame:tf} of request.rows){
            if(!k||!tf)continue;
            const group=map.get(k);
            if(request.selection==='without alerts'?!group:group&&!!group.a.size!==!!group.b.size)
              panels.set(k+':'+tf,{k,tf});
          }
          return [...panels.values()];
        };
        const list=select(active);
        if(!list.length||list.length>4)return {ok:false,go:null,text:'Found '+list.length+' distinct matching charts. Choose one to four linked goals manually.'};
        const market=list[0].k,step=list.length===1?{do:'chart',market,frame:list[0].tf}:{do:'charts',market,list};
        const preview={action:'preview',historyBound:true,steps:[step]};
        HISTORY_SOURCES.set(preview,()=>verify()&&same(list,select(coverage())));
        return setupPreview(preview,env);
      }
      const lines=request.rows.map(({id,market})=>'Goal '+id+' • '+(market?summary(market):'no chart linked'));
      if(!lines.length)lines.push('No active goals.');
      return {ok:true,go:null,text:lines.join('\n')};
    }
    if(steps.some(s=>s.do==='pageCheck')){
      const {action,targets}=steps[0],reply=(ok,text,go=null)=>({ok,text,go});
      if(steps[0].clearChoice&&PAGE_PICKS.has(env))PAGE_PICKS.get(env).preview=null;
      if(steps.length!==1||action==='invalid')return reply(false,'Choose known pages in one separate navigation request.');
      if(action==='access'){
        const seen=new Set(),lines=[];
        for(const key of targets){
          const path=PLACES[key][0];
          if(seen.has(path))continue;
          seen.add(path);
          lines.push(key+' • '+(canVisit(env,key)?'available':'unavailable'));
        }
        return reply(true,lines.join('\n'));
      }
      if(action==='discardPicks')return PAGE_PICKS.delete(env)?reply(true,'Page picks discarded.'):reply(false,'No page picks saved.');
      if(['checkPick','editPick','pick','guardPick','firstPick','recheck','accessChanges','previewPick','extendPicks','confirmPick','priorityPick','guardPreview','cancelPick','protectPick'].includes(action)){
        const saved=PAGE_PICKS.get(env),at=env.now();
        if(!saved||at<saved.at||at-saved.at>=120000||new Date(at).toDateString()!==new Date(saved.at).toDateString()){
          PAGE_PICKS.delete(env);
          return reply(false,'Say “number available pages” and choose an available number within two minutes.');
        }
        if(action==='extendPicks'){
          const added=saved.scope.filter(k=>!saved.keys.includes(k)&&canVisit(env,k));
          if(!added.length)return reply(false,'No newly available pages in the original selection.');
          const offset=saved.keys.length;saved.initial??=saved.keys.slice();saved.keys.push(...added);
          return reply(true,added.map((k,i)=>(offset+i+1)+'. '+k).join('\n')+'\nOriginal numbers and deadline unchanged.');
        }
        if(action==='accessChanges'){
          const changes=[];
          for(const k of saved.scope){
            const available=canVisit(env,k);
            if(available!==(saved.initial||saved.keys).includes(k))changes.push(k+' • '+(available?'now available':'no longer available'));
          }
          return reply(true,changes.join('\n')||'No access changes since numbering.');
        }
        if(action==='recheck')return reply(true,saved.keys.map((k,i)=>(i+1)+'. '+k+' • '+(canVisit(env,k)?'available':'unavailable')).join('\n'));
        const blockers=(draft,available=k=>canVisit(env,k))=>{
          const issues=[];
          for(const k of draft.required||[])if(!available(k))issues.push('Required page unavailable • '+k);
          if(draft.pin&&draft.choices.find(available)!==draft.pin)issues.push('Pinned destination required • '+draft.pin);
          if(draft.quorum&&draft.quorum.keys.filter(available).length<draft.quorum.n)issues.push('Insufficient available pages in required group.');
          if(draft.lock?.some(([k,state])=>available(k)!==state))issues.push('Locked page availability changed.');
          if(draft.minimum&&draft.choices.filter(available).length<=draft.minimum)issues.push('Need '+draft.minimum+' available fallback(s).');
          return issues;
        };
        if(action==='checkPick'){
          const draft=saved.preview,{mode,number}=steps[0];
          if(!draft)return reply(false,'Preview a page pick first.');
          if(mode==='compare'){
            const original=draft.original||draft.choices;
            const lines=[...new Set([...original,...draft.choices])].map(k=>{
              const a=original.indexOf(k)+1,b=draft.choices.indexOf(k)+1;
              return k+' • '+(!a?'added at '+b:!b?'removed':a===b?'unchanged':'moved from '+a+' to '+b);
            });
            return reply(true,lines.join('\n'));
          }
          if(mode==='pin'){
            if(!draft.key||draft.choices.find(k=>canVisit(env,k))!==draft.key)return reply(false,'Refresh page pick preview before pinning.');
            draft.pin=draft.key;
          }
          if(mode==='unlock')delete draft.lock;
          if(mode==='quorum'||mode==='outage'){
            const keys=steps[0].ids.map(n=>saved.keys[n-1]);
            if(keys.some(k=>!k)||new Set(keys).size!==keys.length||number>keys.length){
              if(mode==='quorum')draft.key=null;
              return reply(false,'Choose distinct numbered pages and a count within the group.');
            }
            if(mode==='quorum')draft.quorum={keys,n:number};
          }
          if(mode==='audit'||mode==='outage'){
            const work=draft.guard?chartWork(env):null;
            const scenario=absent=>{
              const available=k=>!absent.includes(k)&&canVisit(env,k);
              const first=draft.choices.find(available),issues=blockers(draft,available);
              if(work)issues.push(...work.pending,...work.temporary);
              return 'Without '+absent.join(', ')+' • '+(first||'no destination')+(issues.length?' • blocked by '+issues.join(', '):first&&first!==draft.key?' • refresh required':'');
            };
            const cases=mode==='audit'?saved.keys.filter(k=>canVisit(env,k)).map(k=>[k]):[steps[0].ids.map(n=>saved.keys[n-1])];
            return reply(true,(cases.map(scenario).join('\n')||'No available pages to simulate.')+'\nPreview unchanged.');
          }
          if(mode==='simulate'){
            const absent=saved.keys[number-1];
            if(!absent)return reply(false,'Choose a numbered page.');
            const available=k=>k!==absent&&canVisit(env,k);
            const first=draft.choices.find(available);
            const issues=blockers(draft,available);
            if(draft.guard){
              const {pending,temporary}=chartWork(env);
              issues.push(...pending,...temporary);
            }
            return reply(true,'Without '+absent+' • '+(first||'no destination')+(issues.length?' • blocked by '+issues.join(', '):'')+'. Preview unchanged.');
          }
          if(mode==='lock')draft.lock=draft.choices.map(k=>[k,canVisit(env,k)]);
          if(mode==='clear'){delete draft.lock;delete draft.required;delete draft.minimum;delete draft.pin;delete draft.quorum;}
          if(mode==='require'){
            const keys=steps[0].ids.map(n=>saved.keys[n-1]);
            if(keys.length>12||keys.some(k=>!k)||new Set(keys).size!==keys.length){
              draft.key=null;
              return reply(false,'Choose distinct numbered pages and preview again.');
            }
            draft.required=keys;
          }
          if(mode==='forget'){
            draft.history=[];draft.future=[];draft.original=draft.choices;
            return reply(true,'Edit history cleared. Current priority and protections kept.');
          }
          if(mode==='refresh'){
            draft.key=draft.choices.find(k=>canVisit(env,k))||null;
            return draft.key?reply(true,'Updated preview • '+draft.key+'. Previous deadline and protections kept. Confirm separately.'):reply(false,'No available choice. Stayed here.');
          }
          if(mode==='required'||mode==='minimum'){
            if(mode==='required'?!saved.keys[number-1]:number<1||number>=draft.choices.length){
              draft.key=null;
              return reply(false,'Check the page number or fallback count and preview again.');
            }
            if(mode==='required')draft.required=[saved.keys[number-1]];
            else draft.minimum=number;
          }
          const issues=blockers(draft);
          if(!draft.key||draft.key!==draft.choices.find(k=>canVisit(env,k)))issues.push('Refresh page pick preview.');
          if(draft.guard){
            const {pending,temporary}=chartWork(env);
            issues.push(...pending,...temporary);
          }
          const end=new Date(at);end.setHours(24,0,0,0);
          const seconds=Math.ceil((Math.min(+end,saved.at+120000)-at)/1000);
          return reply(true,[draft.key||'No selection',seconds+' seconds left',draft.lock?'Availability locked':'',draft.pin?'Pinned destination • '+draft.pin:'',draft.quorum?'Need '+draft.quorum.n+' of '+draft.quorum.keys.join(', '):'',draft.required?'Required pages • '+draft.required.join(', '):'',draft.minimum?'Required fallbacks • '+draft.minimum:'',issues.length?'Blocked • '+issues.join(', '):'Ready for confirmation.'].filter(Boolean).join('\n'));
        }
        if(action==='editPick'){
          const draft=saved.preview;
          if(!draft)return reply(false,'Preview a page pick first.');
          const {mode,number}=steps[0],entry=saved.keys[number-1],before=draft.choices;
          const history=draft.history??=[],future=draft.future??=[];
          draft.original??=before;
          let next;
          if(mode==='undo'||mode==='redo'){
            const stack=mode==='undo'?history:future;
            if(!stack.length)return reply(false,'No page pick edit to '+mode+'.');
            next=stack.at(-1);
          }else if(mode==='keep')next=before.filter(k=>canVisit(env,k));
          else if(mode==='reset')next=draft.original;
          else if(mode==='replace'){
            const replacement=saved.keys[steps[0].replacement-1];
            if(entry&&replacement&&before.includes(entry)&&!before.includes(replacement))next=before.map(k=>k===entry?replacement:k);
          }
          else if(mode==='append'&&entry&&!before.includes(entry)&&before.length<12)next=[...before,entry];
          else if(entry&&before.includes(entry)){
            const rest=before.filter(k=>k!==entry);
            if(mode==='remove')next=rest;
            if(mode==='promote')next=[entry,...rest];
            if(mode==='before'||mode==='after'){
              const i=rest.indexOf(saved.keys[steps[0].anchor-1]);
              if(i>=0){next=rest;next.splice(i+Number(mode==='after'),0,entry);}
            }
          }
          if(!next?.length||same(next,before)){
            draft.key=null;
            return reply(false,'Choose a distinct numbered page and keep at least one choice. Preview again before opening.');
          }
          if(mode==='undo'){future.push(before);history.pop();}
          else{
            history.push(before);if(history.length>12)history.shift();
            if(mode==='redo')future.pop();else future.length=0;
          }
          draft.choices=next;draft.key=next.find(k=>canVisit(env,k))||null;
          const order=next.map(k=>(saved.keys.indexOf(k)+1)+'. '+k).join(', ');
          return reply(true,'Priority • '+order+'\n'+(draft.key?'First available • '+draft.key:'No available choice.')+(draft.guard?' Chart work protection remains on.':'')+' No page change.');
        }
        if(action==='cancelPick'||action==='protectPick'){
          if(!saved.preview)return reply(false,'No current page pick preview.');
          if(action==='cancelPick'){
            saved.preview=null;
            return reply(true,'Preview cancelled. The numbered pages are still available.');
          }
          saved.preview.guard=true;
          const {pending,temporary}=chartWork(env),work=pending.concat(temporary);
          return reply(true,'Chart work protection enabled for this preview.'+(work.length?' Review '+work.join(', ')+' before leaving.':''));
        }
        const preview=action==='previewPick'||action==='guardPreview';
        if(preview)saved.preview=null;
        const confirm=action==='confirmPick',priority=action==='priorityPick';
        if((confirm||priority)&&!saved.preview)return reply(false,'Preview a page pick first.');
        const choices=confirm||priority?saved.preview.choices:preview&&targets?
          targets.map(t=>saved.keys.find(k=>PLACES[k][0]===PLACES[t][0])):(steps[0].ids||[steps[0].id]).map(n=>saved.keys[n-1]);
        if(preview&&targets&&(choices.some(k=>!k)||new Set(choices).size!==choices.length))
          return reply(false,'Choose distinct routes from the numbered list.');
        if(choices.some(k=>!k))return reply(false,'Choose numbers from the displayed page list.');
        const key=choices.find(k=>canVisit(env,k));
        if(priority){
          const lines=choices.map(k=>(saved.keys.indexOf(k)+1)+'. '+k+' • '+(k===key?'first available':canVisit(env,k)?'fallback':'unavailable'));
          lines.push(saved.preview.key===key?'Preview still matches.':'Priority changed. Preview again before opening.');
          return reply(true,lines.join('\n'));
        }
        if(confirm&&key!==saved.preview.key){
          saved.preview=null;
          return reply(false,'The first available destination changed. Preview again before opening.');
        }
        if(!key)return reply(false,'No selected page is available. Say “recheck page picks”.');
        const confirmed=confirm?saved.preview:null;
        if(confirmed){
          const issues=blockers(confirmed);
          if(issues.length)return reply(false,issues.join(' '));
        }
        const guard=action==='guardPick'||action==='guardPreview'||confirm&&saved.preview.guard;
        if(guard){
          const {pending,temporary}=chartWork(env);
          if(pending.length||temporary.length)return reply(false,'Stayed here. Review '+pending.concat(temporary).join(', ')+' before leaving.');
        }
        if(preview){
          saved.preview={choices,key,guard};
          return reply(true,'First available • '+(saved.keys.indexOf(key)+1)+'. '+key+(guard?' • no chart work pending.':'')+' Say “open previewed page pick” to confirm.');
        }
        PAGE_PICKS.delete(env);
        const result=await run([guard?{do:'pageCheck',action:'guard',targets:[key]}:{do:'go',to:key}],env);
        if(!result.go)return result;
        const selected={...result};
        Object.defineProperty(selected,'departureReady',{value:()=>{
          const time=env.now();
          return time>=saved.at&&time-saved.at<120000&&new Date(time).toDateString()===new Date(saved.at).toDateString()&&
            (!confirmed||!blockers(confirmed).length)&&choices.find(k=>canVisit(env,k))===key&&(!result.departureReady||result.departureReady());
        }});
        return selected;
      }
      if(action==='list'||action==='number'){
        PAGE_PICKS.delete(env);
        const routes=new Map(),scope=new Map();
        for(const key of targets?.length?targets:Object.keys(PLACES)){
          const path=PLACES[key][0];
          if(scope.has(path))continue;
          scope.set(path,key);
          if(canVisit(env,key))routes.set(path,key);
        }
        if(action==='number'&&routes.size){
          const keys=[...routes.values()];
          PAGE_PICKS.set(env,{at:env.now(),keys,scope:[...scope.values()]});
          return reply(true,keys.map((key,i)=>(i+1)+'. '+key).join('\n')+'\nSay “open page pick 1” within two minutes.');
        }
        return reply(true,routes.size?'Available destinations • '+[...routes.values()].join(', '):'No destinations verified.');
      }
      if(action==='fallback'){
        const chosen=targets.find(t=>canVisit(env,t));
        return chosen?run([{do:'go',to:chosen}],env):reply(false,'Neither destination is available.');
      }
      const {now,pending,temporary,deadlines,drafts,midnight,timed,plan:refreshPlan,brief,points,h}=chartWork(env);
      if(action==='count'){
        const lines=drafts.map(({label,draft})=>label==='incomplete studies'?
          label+' • unassigned charts '+draft.steps.filter(s=>s.do==='ind'&&!s.list.length).length+' • undoable edits '+(draft.history?.length||0):
          label+' • '+draft.steps.length+' steps • '+(draft.past?.length||0)+(draft.past?.length===1?' edit':' edits')+' available to undo');
        if(pending.includes('refresh plan'))lines.push('refresh plan • '+refreshPlan.items.length+' readings');
        return reply(true,lines.join('\n')||'No saved chart actions pending.');
      }
      if(action==='urgent'){
        const next=drafts.sort((a,b)=>a.end-b.end)[0];
        if(!next)return reply(false,'No unexpired chart drafts.');
        const command=next.label==='incomplete studies'?'show incomplete studies':next.label==='preparation'?'review prep':next.label==='chart setup'?'review chart setup':'inspect unfinished chart steps';
        const result=await run(plan(command),env);
        if(!result.ok)return result;
        return reply(true,next.label+' • '+Math.ceil((next.end-now)/1000)+' seconds left\n'+result.text+'\nReview only. No steps applied.');
      }
      const guarded=async key=>{
        const result=await run([{do:'go',to:key}],env);
        if(result.go)Object.defineProperty(result,'departureReady',{value:()=>{
          const current=chartWork(env);
          return !current.pending.length&&!current.temporary.length&&canVisit(env,key);
        }});
        return result;
      };
      if(action==='deadlines'){
        if(pending.includes('refresh plan'))timed('refresh plan',Math.min(refreshPlan.at+120000,brief.at+600000,+midnight));
        if(temporary.includes('briefing shortcuts'))timed('briefing shortcuts',Math.min(brief.at+600000,+midnight));
        if(temporary.includes('chart undo history'))timed('chart undo history',h.at+600000);
        for(const point of points)timed('temporary checkpoint',point.at+1800000);
        const lines=deadlines.sort((a,b)=>a.end-b.end).map(r=>r.label+' • '+Math.ceil((r.end-now)/1000)+' seconds left');
        for(const label of pending)if(!deadlines.some(r=>r.label===label))lines.push(label+' • in progress');
        return reply(true,lines.join('\n')||'No tracked chart deadlines.');
      }
      if(action==='guardFallback'){
        if(pending.length||temporary.length)return reply(false,'Stayed here. Review '+pending.concat(temporary).join(', ')+' before leaving.');
        const key=targets.find(t=>canVisit(env,t));
        return key?guarded(key):reply(false,'Neither destination is available.');
      }
      if(action==='guard'&&!pending.length&&!temporary.length)return guarded(targets[0]);
      return reply(action==='inspect','Pending chart work: '+(pending.join(', ')||'none')+'\nPage-only data: '+(temporary.join(', ')||'none')+
        (action==='guard'?'\nStayed here. Review these items before leaving.':''));
    }
    if(steps.length===1&&steps[0].do==='recentPanels')return recentPanels(steps[0],env);
    if(steps.some(s=>s.do==='recentPanels'))return {ok:false,go:null,text:'Use a separate panel command.'};
    if(steps.length===1&&steps[0].do==='prepDraft')return prepareDraft(steps[0],env);
    if(steps.some(s=>s.do==='prepDraft'))return {ok:false,go:null,text:'Use a separate preparation command.'};
    if(steps.length===1&&steps[0].do==='briefingRead')return briefingRead(steps[0],env);
    if(steps.some(s=>s.do==='briefingIssue'))return {ok:false,go:null,text:'Choose up to four distinct markets from the original briefing.'};
    if(steps.length===1&&steps[0].do==='chartCheckpoint')return checkpointAction(steps[0],env);
    if(steps.some(s=>s.do==='checkpointIssue'||s.do==='chartCheckpoint'))return {ok:false,go:null,text:'Use one checkpoint command with a name of up to 30 characters.'};
    if(steps.length===1&&steps[0].do==='chartHistory')return restoreChartHistory(steps[0],env);
    if(steps.length===1&&steps[0].do==='setupPreview'&&steps[0].calendarSeries){
      const request={...steps[0],historyBound:true},at=env.now();
      HISTORY_SOURCES.set(request,()=>env.now()>=at&&new Date(env.now()).toDateString()===new Date(at).toDateString());
      return setupPreview(request,env);
    }
    if(steps.length===1&&steps[0].do==='setupPreview')return setupPreview(steps[0],env);
    if(steps.some(s=>s.do==='previewIssue'||s.do==='setupPreview')){
      PREVIEWS.delete(env);
      if(steps.length===1&&steps[0].missingStudies){
        const labels=steps[0].missingStudies.map(x=>handoffTarget({market:x.k,frame:x.tf})?.label).filter(Boolean);
        return {ok:false,go:null,text:'Missing studies for '+labels.join(', ')+'. Assign each chart or add “plus RSI 14 for remaining charts”. Nothing queued.'};
      }
      return {ok:false,go:null,text:'Use a separate setup command. No changes made.'};
    }
    var lines = [], go = null, after = null, w = checked(env), away = null, bad = 0; steps = open(steps, env);
    if(steps.some(s=>s.do==='alertIssue'&&s.preview))PREVIEWS.delete(env);
    if(steps.some(s=>s.do==='alertIssue'))return {ok:false,go:null,text:'Choose one known market and a valid alert price. No changes made.'};
    if(steps.some(s=>s.do==='toolIssue'))return {ok:false,go:null,text:'Name one supported chart and interval for this tool. No changes made.'};
    if(steps.some(s=>s.do==='viewIssue'))return {ok:false,go:null,text:'Use one known chart and 1 to 8 zoom steps. No changes made.'};
    if(steps.some(s=>s.do==='prepIssue'))return {ok:false,go:null,text:'Specify a market and supported interval, for example “prep gold 15m with RSI”. No changes made.'};
    if(steps.some(s=>s.do==='bundleIssue'))return {ok:false,go:null,text:'I could not identify every chart addition. Try “open gold 15m with RSI 14 and EMA 50”. No changes made.'};
    const chartIssue=steps.find(s=>s.do==='chartIssue');
    if(chartIssue)return {ok:false,go:null,text:chartIssue.reason==='frame'?'Choose a supported chart interval (1m, 5m, 15m, 30m, 1h, 4h, 1d or 1w). No changes made.':'I could not identify the chart market. No changes made.'};
    if(steps.some(s=>s.do==='routineIssue'))return {ok:false,go:null,text:'Check the routine name, length and steps. No changes made.'};
    if(steps.length>1&&steps.some(s=>s.do==='runroutine'))return {ok:false,go:null,text:'I could not find that routine. No changes made.'};
    if(steps.length>16)return {ok:false,go:null,text:'This request exceeds 16 steps. Split it into smaller tasks. No changes made.'};
    if(steps.some(s=>s.do==='replayIssue'))return {ok:false,go:null,text:'Choose one chart and one valid replay start within the past 999 days or today. No changes made.'};
    const issue=steps.find(s=>s.do==='annotationIssue');
    if(issue?.reason==='relative')return {ok:false,go:null,text:'Use consistent offsets or percentages with up to eight decimal places. No changes made.'};
    if(issue?.reason==='range')return {ok:false,go:null,text:'Choose distinct positive endpoints and an exact spacing for up to 16 levels. No changes made.'};
    if(issue)return {ok:false,go:null,text:issue.reason==='target'?'Specify one chart for the marks. No changes made.':'Use positive prices separated by “and” or a comma and space. No changes made.'};
    if(steps.some(invalidPeriod))return {ok:false,go:null,text:'Indicator periods must be positive whole numbers. No changes made.'};
    if(steps.some(s=>s.do==='seriesIssue'))return {ok:false,go:null,text:'Use matching period counts or an exact range with up to eight studies. Check the target chart. No changes made.'};
    if(steps.some(s=>s.do==='indIssue'))return {ok:false,go:null,text:'Specify one market or timeframe for the indicator, for example “add RSI to gold 15m”. No changes made.'};
    const invalid=steps.find(s=>s.do==='gridIssue');
    if(invalid?.reason==='choice')return {ok:false,go:null,text:'Choose one chart or explicitly ask to compare both. No changes made.'};
    if(invalid?.reason==='excluded')return {ok:false,go:null,text:'Please name only the chart and studies you want to keep. No changes made.'};
    if(invalid?.reason==='correction')return {ok:false,go:null,text:'Please repeat the corrected market, interval and studies together. No changes made.'};
    if(invalid?.reason==='ambiguousPanel')return {ok:false,go:null,text:'More than one panel matches. Choose panel '+invalid.positions.join(' or ')+'. No changes made.'};
    if(invalid?.reason==='reference')return {ok:false,go:null,text:'Choose a numbered panel from the preceding comparison with an explicit market. No changes made.'};
    if(invalid?.reason==='readingLimit')return {ok:false,go:null,text:'Choose a shorter comparison with at most 16 actions and readings. No changes made.'};
    if(invalid)return {ok:false,go:null,text:invalid.reason==='limit'?'A grid holds four charts. Choose fewer markets or timeframes. No changes made.':invalid.reason==='duplicate'?'The same chart and timeframe appear twice. Choose distinct panels. No changes made.':'Specify a timeframe for each chart, for example “compare gold 15m and silver 1h”. No changes made.'};
    const missing=steps.find(s=>s.do==='missed');
    if(missing && steps.some(s=>s.do==='charts'||(s.do==='layout'&&s.save)||ONCHART.test(s.do)&&s.do!=='chart'))
      return {ok:false,go:null,text:'I did not understand “'+missing.text+'”. Please clarify that step before I change the setup. No changes made.'};
    let unavailable=false,incomplete=false,zoomBlocked=false;
    var undoing = steps.some(function (s) { return s.do === 'undo'; }), was = { mem: env.load(), alerts: env.alerts(), desk: null }, here = !!(env.onDesk && env.onDesk());
    if(here&&!handoffCheck&&steps.some(s=>s.do==='replay')){
      let replaying=false;
      for(const s of steps){
        if(s.do==='replay')replaying=!s.off;
        if(replaying&&s.do==='ask')return {ok:false,go:null,text:'Readings may use current data during replay. Put “exit replay” before the reading or request the replay separately. No changes made.'};
      }
    }
    if(!here&&steps[0]?.do==='chart'&&!steps[0].market&&steps[0].frame&&steps.slice(1).some(s=>ONCHART.test(s.do)||s.do==='ask'))
      return {ok:false,go:null,text:'Name the market before carrying interval-specific steps to X Charts.'};
    if(!here&&steps.some((s,i)=>['ind','unind'].includes(s.do)&&s.frame&&!s.market&&!steps.slice(0,i).some(x=>x.market&&ONCHART.test(x.do))))
      return {ok:false,go:null,text:'Name the market for this indicator interval or open X Charts first.'};
    if(!here&&steps.some((s,i)=>s.do==='chart'&&!s.market&&['sight','tool'].includes(steps[i+1]?.do)&&!steps.slice(0,i).some(x=>ONCHART.test(x.do))))
      return {ok:false,go:null,text:'Name the market for this view adjustment or open X Charts first.'};
    const destinations=steps.filter(s=>s.do==='go');
    if(destinations.length){
      const routes=destinations.map(s=>Object.hasOwn(PLACES,s.to)?PLACES[s.to][0]:null);
      if(destinations.some(s=>!canVisit(env,s.to)))return {ok:false,go:null,text:'That page isn’t available to this account. No changes made.'};
      if(new Set(routes).size>1||(!here&&steps.some(s=>ONCHART.test(s.do))))
        return {ok:false,go:null,text:'Choose one destination first. No changes made.'};
      if(steps.slice(steps.indexOf(destinations[0])+1).some(s=>ONCHART.test(s.do)))
        return {ok:false,go:null,text:'Put chart edits before leaving X Charts. No changes made.'};
    }
    if(historySource)w.verifySetupSource=historySource;
    const learned=steps.some(s=>s.fromHistory);
    if(alertSource)w.verifyAlertSelection=()=>same(alertSource.prices,alertLevels(env,alertSource.filter));
    const trackChart=here&&!undoing&&steps.some(s=>ONCHART.test(s.do));
    let selectionFailure='',verified=null,resolvedSteps=null;
    const display=()=>{try{return env.chartState();}catch{return null;}};
    if(trackChart&&!handoffCheck&&env.chartState)w.checkSelection=list=>{
      const state=display();
      selectionFailure=selectionProblem(state,list);
      if(!selectionFailure)verified={list,index:state.activeChart,frame:state.frame};
      return selectionFailure;
    };
    const changedSelection=()=>{
      if(!verified)return '';
      const state=display();
      return selectionProblem(state,verified.list)||(verified.index&&verified.index!==state.activeChart?'Active panel changed during the request.':
        verified.frame&&verified.frame!==state.frame?'Chart interval changed during the request.':'');
    };
    const retry=[],retryReasons=[],briefed=[];
    const briefingRun=here&&!staged&&steps.some(s=>s.do==='ask'&&s.requiresChart)?{at:env.now()}:null;
    const readingsOnly=briefingRun&&steps.every(s=>s.do==='ask'&&s.requiresChart);
    if(readingsOnly){
      try{briefingRun.snap=structuredClone(env.snap());}catch(e){}
      if(!briefingRun.snap)return {ok:false,go:null,text:'Cannot verify the chart for these readings.'};
      BRIEFINGS.delete(env);
    }
    if(trackChart){BRIEF_RUNS.delete(env);PREP_DRAFTS.delete(env);}
    if(briefingRun)BRIEF_RUNS.set(env,briefingRun);
    function staleBriefing(){
      if(readingFocus&&!readingFocus())return {ok:false,go:null,text:'The focused chart changed during reading. Results discarded.'};
      if(historySource&&!historySource()||BRIEF_RUNS.get(env)!==briefingRun)return {ok:false,go:null,text:'This briefing was superseded or cleared. Outstanding results were discarded.'};
      if(briefingRun.snap){
        try{if(!same(briefingRun.snap,readingsOnly?env.snap():env.briefingSnapshot()))throw Error();}catch(e){return {ok:false,go:null,text:'Chart changed during reading. Prepare a fresh briefing.'};}
      }
      const at=env.now();
      if(at<briefingRun.at||at-briefingRun.at>=600000||new Date(at).toDateString()!==new Date(briefingRun.at).toDateString()||!env.onDesk?.())
        return {ok:false,go:null,text:'Briefing expired or the chart closed. Prepare a fresh one.'};
    }
    let recoverable=!historySource&&!staged&&trackChart&&steps.length>1&&!steps.some(s=>s.fromAlert);
    if(trackChart){BRIEFINGS.delete(env);UNFINISHED.delete(env);RECENT_SETUP.delete(env);}
    if(trackChart)try{was.desk=structuredClone(env.snap());}catch(e){was.desk=null;}
    for (var i = 0; i < steps.length; i++) {
      var s = steps[i];
      if(w.checkSelection&&ONCHART.test(s.do)){
        const grid=s.do==='charts',needsMarket=grid?s.list.some(x=>!x.k&&x.same):!s.market&&s.frame;
        const drift=changedSelection();
        if(drift){lines.push(drift+' Remaining actions stopped.');bad++;recoverable=false;go=null;after=null;break;}
        if(needsMarket){
          const state=display(),k=handoffMarket(state);
          if(!k||state.ready===false){
            lines.push('Choose a loaded market before changing intervals. Remaining actions stopped.');
            bad++;recoverable=false;go=null;after=null;break;
          }
          s=grid?{...s,list:s.list.map(x=>!x.k&&x.same?{...x,k}:x)}:{...s,market:k};
          if(grid){resolvedSteps??=steps.slice();resolvedSteps[i]=s;}
        }
        if(grid||s.do==='chart'||s.do==='layout'&&!s.save||s.market||s.frame)verified=null;
      }
      if(handoffCheck){
        let problem;
        try{problem=handoffCheck(i);}catch{problem='Could not verify the chart handoff.';}
        if(problem||bad){
          lines.push(problem||'Stopped the handoff after a failed action.');
          bad++;recoverable=false;go=null;after=null;break;
        }
      }
      if(handoffCheck)w.verifyHandoffSelection=()=>handoffCheck(i,'selected');
      if(incomplete&&s.do==='tool'&&s.k==='picture'){bad++;lines.push('Skipped screenshot because the setup is incomplete.');continue;}
      if(zoomBlocked&&s.do==='sight'&&s.k==='zoom'){if(recoverable){retry.push(s);retryReasons.push('skipped after zoom failure');}bad++;lines.push('Skipped zoom after a failed zoom step.');continue;}
      zoomBlocked=false;
      if(staged&&bad){bad++;lines.push('Skipped step '+(i+1)+' after the earlier failure.');continue;}
      if(historySource&&i>0&&!historySource()){bad++;lines.push('The source records changed or the preview expired. Remaining actions stopped.');continue;}
      if(!away&&unavailable&&s.requiresChart){bad++;lines.push('Skipped the briefing because the chart did not open.');continue;}
      if(s.do==='go'&&bad){bad++;lines.push('Stayed here so you can check the failed step.');continue;}
      const selecting=s.do==='chart'||s.do==='charts'||(s.do==='layout'&&!s.save);
      if(!away&&ONCHART.test(s.do)&&!selecting&&(unavailable||(incomplete&&s.do==='layout'))){
        bad++;
        if(s.do==='replay'&&s.off){
          lines.push('Replay exit was skipped after a failed step. Check the chart before continuing.');
          recoverable=false;go=null;after=null;break;
        }
        if(recoverable){retry.push(s);retryReasons.push(s.do==='layout'?'save skipped after incomplete setup':'skipped because target unavailable');}
        lines.push(s.do==='layout'?'Skipped layout save because the setup is incomplete.':'Skipped '+({ind:'adding indicators',unind:'removing indicators',level:'level',mark:'marking levels',unmark:'removing marks',tool:'drawing tool',sight:'chart view',replay:'replay'}[s.do]||'chart edit')+' because the requested chart did not open.');
        continue;
      }
      if (away && (ONCHART.test(s.do) || s.do === 'ask')) { away.push(s); continue; }
      if (!here && env.carry && ONCHART.test(s.do) && (s.do !== 'chart' || steps.slice(i + 1).some(function (x) { return ONCHART.test(x.do) || x.do === 'ask'; }))) { away = s.do === 'chart' ? [] : [s]; if (s.do !== 'chart') { go = '/pro'; continue; } }
      // Only pair consecutive read-only briefing calls. Keep chart mutations in strict order.
      if(here&&!staged&&s.do==='ask'&&s.requiresChart){
        const stale=staleBriefing();if(stale)return stale;
        const pair=[s],next=steps[i+1];
        if(next?.do==='ask'&&next.requiresChart&&compatibleReads(s,next)){pair.push(next);i++;}
        if(!briefed.length)briefingRun.chartReady=trackChart&&!bad&&!go;
        if(!briefingRun.snap&&env.briefingSnapshot){
          try{briefingRun.snap=structuredClone(env.briefingSnapshot());}catch(e){}
          if(!briefingRun.snap)return {ok:false,go:null,text:'Cannot verify the chart before starting readings.'};
        }
        const total=steps.filter(x=>x.do==='ask'&&x.requiresChart).length;
        let stop,answers;
        const stopped=new Promise(resolve=>{stop=()=>resolve(null);});
        briefingRun.loading=true;
        try{
          env.initialBriefingProgress?.(briefed.length,total,()=>{if(BRIEF_RUNS.get(env)===briefingRun&&briefingRun.loading)stop();},pair.map(x=>name(x.market)+' '+x.ask.intent));
          answers=await Promise.race([stopped,Promise.all(pair.map(async x=>({...await safely(x,w),checkedAt:env.now()})))]);
        }finally{briefingRun.loading=false;}
        const changed=staleBriefing();if(changed)return changed;
        const drift=changedSelection();
        if(drift){lines.push(drift+' Pending readings discarded.');bad++;briefed.length=0;recoverable=false;after=null;go=null;break;}
        if(handoffCheck){
          const problem=handoffCheck(i,'read');
          if(problem)return {ok:false,text:problem,go:null};
        }
        if(!answers){
          briefingRun.cancelled=true;
          bad++;briefed.length=0;recoverable=false;
          lines=['Readings cancelled. Outstanding results discarded.'+(trackChart?' Already applied chart changes remain.':'')];
          break;
        }
        answers.forEach((answer,j)=>{
          const item=pair[j];
          if(!answer.ok)bad++;
          lines.push(briefLine(item,answer));
          if(Object.hasOwn(D.markets,item.market)&&/^(trend|price|news|levels)$/.test(item.ask.intent))
            briefed.push({market:item.market,intent:item.ask.intent,period:item.ask.period,missing:!answer.ok,checkedAt:answer.checkedAt,successAt:answer.ok?answer.checkedAt:null,failures:answer.ok?0:1});
        });
        continue;
      }
      let beforeStep;
      if(recoverable&&ONCHART.test(s.do)){
        if(retry.length&&(selecting||s.market||s.frame||s.do==='replay'||retry.some(x=>
          (x.do==='tool'&&s.do==='tool'&&x.k===s.k)||(x.do==='sight'&&s.do==='sight'&&
          (x.k===s.k||x.k!=='markup'&&s.k!=='markup'))||(x.do==='ind'&&s.do==='unind')||
          (['mark','level'].includes(x.do)&&s.do==='unmark'))))recoverable=false;
        else try{beforeStep=structuredClone(env.snap());}catch(e){recoverable=false;}
      }
      var r = await safely(s, w);
      if(w.checkSelection&&r.ok&&!r.go){
        if(s.do==='charts'&&s.list.every(x=>x.k))w.checkSelection(s.list);
        else if(s.do==='chart'&&s.market)w.checkSelection([{k:s.market,tf:s.frame}]);
        else if(verified&&(s.do==='ask'||ONCHART.test(s.do))){
          const drift=changedSelection();
          if(drift)selectionFailure=drift+(s.do==='ask'?' Reading discarded.':' The last action may have run.');
        }
      }
      if(selectionFailure){
        lines.push(selectionFailure+' Check the chart before retrying. Remaining actions stopped.');
        bad++;recoverable=false;go=null;after=null;break;
      }
      if(handoffCheck&&r.ok&&ONCHART.test(s.do)&&i===steps.length-1){
        let problem;
        try{problem=handoffCheck(i,'complete');}catch{problem='Could not verify the final chart action.';}
        if(problem){
          lines.push(problem+' Check the chart before retrying. The last action may have run.');
          bad++;recoverable=false;go=null;after=null;break;
        }
      }
      if(handoffCheck&&s.do==='ask'){
        const problem=handoffCheck(i,'read');
        if(problem)return {ok:false,text:problem,go:null};
      }
      lines.push(r.text); if (!r.ok) bad++; go = r.go || go; after = s.do==='tool'&&i<steps.length-1 ? after : r.after || after;
      if(!r.ok&&s.do==='sight'&&s.k==='zoom')zoomBlocked=true;
      if(!r.ok&&s.do==='replay'&&s.off){
        lines.push('Could not confirm replay exit. Check the chart before continuing. Remaining steps stopped.');
        recoverable=false;go=null;after=null;break;
      }
      if(!r.ok&&s.do==='replay'&&!s.off)unavailable=true;
      if(recoverable&&ONCHART.test(s.do)&&!r.ok){
        try{
          if(!beforeStep||!same(beforeStep,env.snap())||!retryableChartStep(s))recoverable=false;
          else{retry.push(s);retryReasons.push('failed');}
        }catch(e){recoverable=false;}
      }
      if(briefingRun&&!readingsOnly&&ONCHART.test(s.do))briefingRun.snap=null;
      if(selecting||(ONCHART.test(s.do)&&(s.market||s.frame)))briefed.length=0;
      if(selecting){
        unavailable=!r.ok||!!r.go;
        incomplete=unavailable;
        if(!r.ok)away=null;
      }else if(ONCHART.test(s.do)&&!r.ok){
        incomplete=true;
        if(s.market||s.frame)unavailable=true;
      }
    }
    if (away && away.length) { var kept = false; try { const target=/^\/pro\?s=([a-z0-9]+)(?:&tf=([a-z0-9]+))?$/.exec(go);
      kept = env.carry(away, lines.slice(),target?{market:target[1],frame:target[2]||null}:null); } catch (e) {} lines.push(kept ? 'Opening the charts. I carry on there: ' + away.length + (away.length === 1 ? ' step' : ' steps') + ' left.' : 'The rest needs X Charts. Open it and ask me there.'); if(!kept){bad++;go=null;lines=lines.filter(line=>!/^Opening the .* chart\.$/.test(line));} }
    if(w.alertStart)was.alerts=w.alertStart;
    const afterMem=env.load(),afterAlerts=env.alerts(),memoryChanged=!same(was.mem,afterMem),
      alertsChanged=!!w.alertEnd&&!w.alertConflict&&same(w.alertEnd,afterAlerts)&&!same(was.alerts,afterAlerts);
    let afterDesk=null;
    if(was.desk)try{afterDesk=env.snap();}catch(e){afterDesk=null;}
    if(trackChart&&(!was.desk||afterDesk==null)){
      bad++;lines.push('I could not verify the chart state. Chart undo is unavailable.');
      BEFORE.delete(env);
    }
    if(go&&destinations.length&&(bad||!canVisit(env,destinations[0].to))){
      if(!bad)bad++;
      go=null;
      lines=lines.filter(line=>!destinations.some(d=>line==='Opening '+PLACES[d.to][1]+'.'));
      lines.push('Stayed here because a step failed or access changed.');
    }
    const moved=was.desk&&afterDesk!=null&&!same(was.desk,afterDesk),kept2=memoryChanged||alertsChanged;
    if(moved){
      const labels={ind:'indicators',unind:'indicators',level:'drawings',mark:'drawings',unmark:'drawings',sight:'views',chart:'charts',charts:'charts',tool:'tools',replay:'replays',layout:'layouts'};
      const kinds=[...new Set(steps.filter(s=>ONCHART.test(s.do)).map(s=>labels[s.do]))];
      recordChartChange(env,was.desk,afterDesk,{kinds,partial:!!bad});
      if(HISTORY_WARNINGS.has(env)){
        const h=CHART_HISTORY.get(env);
        if(h?.cursor===5){
          const now=env.now(),points=[...(CHECKPOINTS.get(env)?.values()||[])].filter(p=>now>=p.at&&now-p.at<1800000);
          if(projectedLoss(h,1,points).lost.length)lines.push('The next chart change could drop the oldest snapshot. Say “protect chart history for 1 change as Backup” to keep it.');
        }
      }
    }
    if(!undoing&&(kept2||moved))BEFORE.set(env,{mem:was.mem,alerts:was.alerts,desk:moved?was.desk:null,kept:kept2,
      memoryChanged,alertsChanged,afterMem,afterAlerts,afterDesk});
    if(trackChart&&!bad&&!go&&!historySource&&!learned)rememberSetup(env,resolvedSteps||steps);
    var real = steps.filter(function (s) { return !/^(?:undo|again|missed|runroutine)$/.test(s.do); }); if(historySource||learned||readingsOnly||(bad&&(staged||trackChart))||real.some(s=>s.do==='unalert'||s.fromAlert))LAST.delete(env);else if (real.length) LAST.set(env,real);
    if (bad && lines.length > 1) lines.push((lines.length - bad) + ' of ' + lines.length + ' done.');
    if(readingsOnly)afterDesk=briefingRun.snap;
    if(briefed.length&&afterDesk&&!go){
      BRIEFINGS.set(env,{at:briefingRun.at,verify:historySource,snap:structuredClone(afterDesk),items:briefed});
      if(briefed.some(x=>x.missing))lines.push('Say “retry missing briefing” to fetch just the unavailable readings.');
    }
    if(recoverable&&retry.length&&afterDesk&&!go&&retry.every(s=>retryableChartStep(s)||(s.do==='layout'&&s.save))){
      try{
        UNFINISHED.set(env,{snap:structuredClone(afterDesk),steps:structuredClone(retry),reasons:retryReasons,at:env.now()});
        lines.push('Say “preview unfinished chart steps” within two minutes to review '+retry.length+' unfinished chart action'+(retry.length===1?'':'s')+'.');
      }catch(e){}
    }
    const outcome={text:lines.join('\n'),go,after,ok:!bad};
    if(!bad&&trackChart&&!go&&!historySource&&!learned&&!alertSource&&!steps.some(x=>x.do==='replay')){
      APPLIED_CHARTS.set(outcome,selectedCharts(steps));
    }
    return outcome;
  }
  // what has come due: reminders (removed once shown) and price alerts (removed once hit)
  async function tick(env, watchAlerts) {
    var now = env.now(), mem = env.load(), out = [];
    var due = (mem.reminders || []).filter(function (r) { return r.at <= now; });
    if (due.length) { BEFORE.delete(env); mem.reminders = mem.reminders.filter(function (r) { return r.at > now; }); env.save(mem); due.forEach(function (r) { out.push({ text: 'Reminder: ' + r.text }); }); }
    if (watchAlerts) {
      // from every candle since the alert was last checked (`c`, seconds, shared with the Markets page): a price that only touched the level
      // between two looks, or while no page was open, was missed (24 Dec 2026)
      var sec = Math.floor(now / 1000), list = env.alerts(), since = {}, bars = {}, hit = [], C = {};
      list.forEach(function (a) { since[a.k] = Math.min(since[a.k] || sec, a.c || sec); });
      for (var k in since) { var gap = sec - since[k], how = gap < 28800 ? ['1m', Math.ceil(gap / 60) + 3] : gap < 270000 ? ['5m', Math.ceil(gap / 300) + 3] : ['1h', Math.min(1000, Math.ceil(gap / 3600) + 3)]; bars[k] = await env.candles(k, how[0], how[1]); }
      list = env.alerts();   // read again: another tab may have told one meanwhile
      list.forEach(function (a) {
        var B = bars[a.k], z = B && B[B.length - 1], p = z && z.close; if (!z || !isFinite(p) || p === null) return;
        var over = function (v) { return a.d === 'a' ? v >= a.p : v <= a.p; }, was = !over(p) && a.c > 0 && B.find(function (b) { return b.time >= a.c && over(a.d === 'a' ? b.high : b.low); });
        if (over(p) || was) { hit.push(a.id); out.push({ text: name(a.k) + (was ? ' was ' : ' is ') + (a.d === 'a' ? 'at or above ' : 'at or below ') + px(a.k, a.p) + (was ? ' at ' + when(was.time * 1000, now) : '') + ' (now ' + px(a.k, p) + ')' }); }
        else { var c = Math.max(a.c || 0, Math.min(sec, z.time)); if (c !== a.c) C[a.id] = c; }
      });
      if (hit.length) BEFORE.delete(env);
      if (hit.length || Object.keys(C).length) env.saveAlerts(list.filter(function (x) { return hit.indexOf(x.id) < 0; }).map(function (x) { return C[x.id] ? Object.assign({}, x, { c: C[x.id] }) : x; }));
    }
    return out;
  }
  // a size question takes the remembered account and risk where it names none
  function fill(ask, mem) {
    if (ask && ask.intent === 'size' && !ask.cash) { if (!ask.account && mem.account) ask.account = mem.account; if (!ask.pct && mem.pct) ask.pct = mem.pct; }
    return ask;
  }

  // Only explicit preferences survive a tab. A topic never contains conversation or sizing data.
  const CHART_SUBJECT=/^(?:(trend|levels|price|news|positioning) (?:on|for) )?(?:chart record (\d+)|goal chart (\d+)|my most requested chart|progress chart for goal (\d+)|chart on mistake day (\d+)|recurring chart for mistake (\d+)|my usual chart for this weekday|my chart reminder|chart the day after mistake (\d+)|chart shared by goal (\d+) and mistake (\d+)|alternate interval for my chart reminder|reminder panel (\d+)|all reminder panels|chart the day before mistake (\d+)|chart after progress for goal (\d+)|companion chart for goal (\d+)|my chart check-in)$/;
  function brain(user, disk, tab, now) {
    const key = 'aureum.saturn.focus.v1:' + user;
    const cities = ['London', 'New York', 'Asia'];
    const safe = ['trend', 'levels', 'price', 'cot', 'news'];
    const valid = k => typeof k === 'string' && Object.hasOwn(D.markets, k);
    const symbol = value => {
      const v = String(value || '').trim().toLowerCase();
      return Object.keys(D.markets).find(k => k === v || D.markets[k][1].split('|').includes(v));
    };
    function read(store) {
      try { return JSON.parse(store().getItem(key)) || {}; } catch { return {}; }
    }
    function write(store, value) {
      try {
        if (value) store().setItem(key, JSON.stringify(value));
        else store().removeItem(key);
        return true;
      } catch { return false; }
    }
    function prefs() {
      const p = read(disk), v = {};
      if (valid(p.market) && typeof p.frame === 'string' && Object.hasOwn(TF_NAME, p.frame)) Object.assign(v, {market:p.market, frame:p.frame});
      if (cities.includes(p.city)) v.city = p.city;
      if (Number.isFinite(p.sent)) v.sent = p.sent;
      return v;
    }
    let chartPicks=null,chartCorrection=null,intervalDraft=null;
    let goalFocus=null; // Conversation only, never written to browser storage.
    // Keep earlier topics in this page only. Never retain answers or free text.
    let earlier=[],pendingMarket=null,recentMistake=null,chartTip=null,panelTips=[],goalTip=null;
    const freshTopic=t=>!!t&&valid(t.market)&&safe.includes(t.intent)&&Number.isFinite(t.at)&&now()>=t.at&&now()-t.at<1800000;
    const topicName=t=>D.called(t.market)+' • '+(t.intent==='cot'?'positioning':t.intent);
    function remember(a, chart) {
      pendingMarket=null;goalFocus=null;recentMistake=null;
      if (!a || !safe.includes(a.intent) || !valid(a.market)) {earlier=[];return write(tab, null);}
      const last=read(tab);
      const next={at:now(),market:a.market,intent:a.intent,chart:symbol(chart)};
      const saved=write(tab,next);
      earlier=saved&&freshTopic(last)?[{at:last.at,market:last.market,intent:last.intent},...earlier]
        .filter(t=>freshTopic(t)&&(t.market!==a.market||t.intent!==a.intent)).slice(0,4):[];
      return saved;
    }
    // V2 uses local calendar days so repeated clicks cannot manufacture a habit.
    const journalKey = 'aureum.saturn.learning.v2:' + user;
    const day = () => {
      const d = new Date(now());
      return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000;
    };
    const date = n => new Date(n * 86400000).toISOString().slice(0,10);
    const clean = s => typeof s === 'string' && s.length > 0 && s.length <= 160 && !/[\x00-\x1f]/.test(s);
    function loadLessons() {
      try {
        const v = JSON.parse(disk().getItem(journalKey) || '{}');
        const today=day(),recent=x=>Number.isInteger(x)&&x<=today&&x>today-30;
        const rows = (xs,ok) => Array.isArray(xs) ? xs.filter(x => x && recent(x.day) && ok(x)).slice(-300) : [];
        return {
          excluded:Array.isArray(v.excluded)?v.excluded.filter(valid):[],
          on:v.on === true, coach:checkState(v), personal:personal(v),
          goals:Array.isArray(v.goals) ? v.goals.filter(clean).slice(0,10) : [],
          charts:rows(v.charts,x => valid(x.market) && typeof x.frame === 'string' && Object.hasOwn(TF_NAME,x.frame)),
          notes:rows(v.notes,x => clean(x.label)),
          caps:rows(v.caps,x => Number.isSafeInteger(x.limit) && x.limit>0 && Number.isSafeInteger(x.count) && x.count>x.limit)
        };
      } catch { return {on:false,goals:[],charts:[],notes:[],caps:[]}; }
    }
    function storeLessons(v) {
      try {
        if(v) disk().setItem(journalKey, JSON.stringify(v));
        else disk().removeItem(journalKey);
        return true;
      } catch { return false; }
    }
    function chartReminder(v,market,frame){
      const today=day(),x=personal(v),p=x.profile;
      if(!v.on||!p.chartTips||p.skipChartTips===today||p.skipDay===today||p.brief||p.discreet||quiet(p)||v.excluded?.includes(market))return;
      if(v.charts.some(r=>r.market===market&&r.frame===frame&&r.tipMuted===true&&r.day>today-7))return;
      const days=new Set(),others=new Set();
      for(const row of v.charts){
        if(row.day>=today||row.day<=today-30||v.excluded?.includes(row.market))continue;
        (row.market===market&&row.frame===frame?days:others).add(row.day);
      }
      if(days.size<3)return;
      for(const d of days)others.delete(d);
      const candidates=[];
      for(const rule of x.rules){
        if(rule.paused||reviewResponse(rule))continue;
        const notes=v.notes.filter(n=>n.label.toLowerCase()===rule.text.toLowerCase());
        if(notes.some(n=>n.day===today||n.muted?.includes?.('chart')))continue;
        const logs=new Set(notes.map(n=>n.day));
        const shared=[...days].filter(d=>logs.has(d)),baseline=[...others].filter(d=>logs.has(d)).length;
        if(shared.length<3||shared.length*2<=days.size||others.size>=3&&shared.length*others.size<=baseline*days.size)continue;
        candidates.push({rule,shared,total:days.size,baseline,other:others.size});
      }
      candidates.sort((a,b)=>b.shared.length-a.shared.length);
      if(candidates[0]&&candidates[0].shared.length!==candidates[1]?.shared.length)return candidates[0];
    }
    function visitGoals(v,market,frame){
      const today=day(),x=personal(v),p=x.profile;
      if(!v.on||!p.goalTips||p.skipGoalTips===today||p.skipDay===today||!p.recap||p.hide||p.brief||p.discreet||quiet(p)||v.excluded?.includes(market))return [];
      if(!v.charts.some(r=>r.day===today&&r.market===market&&r.frame===frame))return [];
      return x.goals.filter(g=>v.goals.includes(g.text)&&g.chart?.market===market&&g.chart.frame===frame&&!g.days.includes(today)).map(g=>g.text);
    }
    function currentVisitGoals(v,tip){
      if(!tip||tip!==goalTip||tip.today!==day()||now()<tip.at||now()-tip.at>=120000)return [];
      return visitGoals(v,tip.market,tip.frame).filter(g=>tip.goals.includes(g));
    }
    function observe(steps,outcome) {
      if(outcome&&!outcome.ok)return;
      const preview=steps.length===1&&['prepDraft','setupPreview'].includes(steps[0]?.do);
      const requests=(preview?appliedCharts(outcome):selectedCharts(steps)).map(x=>[x.market,x.frame]);
      if(!requests.length)return;
      if(chartTip)chartTip.dismissed=true;
      chartTip=null;panelTips=[];goalTip=null;
      const v=loadLessons();
      if(!v.on)return;
      const today=day(),seen=new Set(v.charts.filter(x=>x.day===today).map(x=>x.market+':'+x.frame));
      const fresh=new Set();
      let changed=false;
      for(const [market,frame] of requests){
        if(!valid(market)||v.excluded?.includes(market)||!Object.hasOwn(TF_NAME,frame))continue;
        const key=market+':'+frame;
        if(seen.has(key))continue;
        seen.add(key);fresh.add(key);v.charts.push({day:today,market,frame});changed=true;
      }
      if(changed){
        v.charts=v.charts.slice(-300);
        if(!storeLessons(v)||outcome?.go)return;
        if(requests.length>1){
          if(!outcome?.ok||steps.length!==1||steps[0].do!=='charts'||requests.length!==steps[0].list.length)return;
          const at=now();
          requests.forEach(([market,frame],index)=>{
            if(!fresh.delete(market+':'+frame))return;
            const candidate=chartReminder(v,market,frame);
            if(candidate)panelTips.push({at,today,market,frame,panel:index+1,label:candidate.rule.text,action:candidate.rule.action});
          });
          if(panelTips.length>1)return 'Several panels have saved reminders. Say “list panel reminders” within two minutes.';
          chartTip=panelTips[0]||null;
          if(chartTip)return 'A comparison panel has a saved reminder. Say “review chart reminder” within two minutes.';
          return;
        }
        const [[market,frame]]=requests,match=chartReminder(v,market,frame);
        if(match){
          chartTip={at:now(),today,market,frame,label:match.rule.text,action:match.rule.action};
          return 'A saved reminder matches earlier chart records. Say “review chart reminder” within two minutes.';
        }
        if(outcome?.ok&&steps.length===1&&steps[0].do==='chart'){
          const goals=visitGoals(v,market,frame);
          if(goals.length){
            goalTip={at:now(),today,market,frame,goals};
            return 'A private check-in is available. Say “review chart check-in” within two minutes.';
          }
        }
      }
    }
    function overLimit(count,limit) {
      const v=loadLessons();
      if(!v.on||!Number.isSafeInteger(limit)||limit<1||!Number.isSafeInteger(count)||count<=limit)return;
      if(v.caps.some(x=>x.day===day()))return;
      v.caps.push({day:day(),count,limit});
      storeLessons(v);
    }
    function ranked(rows, label) {
      const groups=new Map();
      for(const row of rows){
        const name=label(row), k=name.toLowerCase();
        if(!groups.has(k))groups.set(k,{name,days:new Set()});
        groups.get(k).days.add(row.day);
      }
      return [...groups.values()].sort((a,b)=>b.days.size-a.days.size);
    }
    const habits=v=>ranked(v.charts,x=>D.called(x.market)+' '+x.frame);
    const mistakes=v=>ranked(v.notes,x=>x.label);
    function memoryDeadline(r){
      const verified=Number.isInteger(r.checked)&&r.checked>=r.day&&r.checked<=day()?r.checked:r.day;
      return Number.isInteger(r.interval)&&r.interval>=1&&r.interval<=365?verified+r.interval:null;
    }
    function validReadingTopic(topic){
      if(!clean(topic)||topic.length>90||/[\u202a-\u202e\u2066-\u2069]/.test(topic))return false;
      const count=new Set(words(topic).filter(w=>!libraryStop.has(w))).size;
      return count>0&&count<=16;
    }
    function goalReading(g){
      const focus=goalFocus,at=now();
      if(!focus||!g||g.text!==focus.name)return null;
      const choose=r=>{
        const advice=goalAdvice(r);
        const step=advice.next||advice.fallback?.text;
        const item=step&&Array.isArray(r?.milestones)&&r.milestones.find(m=>m&&clean(m.text)&&m.text.toLowerCase()===step.toLowerCase());
        if(validReadingTopic(item?.reading))return {topic:item.reading,kind:'milestone',step};
        return validReadingTopic(r?.reading)?{topic:r.reading,kind:'goal'}:null;
      };
      const selected=choose(g);
      if(!selected)return null;
      return {...selected,valid:()=>{
        if(goalFocus!==focus||now()<at||now()-at>=120000)return false;
        const fresh=loadLessons();
        if(!fresh.goals.includes(focus.name))return false;
        const next=choose(fresh.personal?.goals.find(r=>r.text===focus.name));
        return next?.topic===selected.topic&&next?.kind===selected.kind&&next?.step===selected.step;
      }};
    }
    function goalAdvice(g){
      const items=Array.isArray(g?.milestones)?g.milestones.filter(t=>t&&clean(t.text)).slice(0,15):[];
      const open=items.filter(t=>!Number.isInteger(t.completed));
      const chosen=g?.next&&items.find(t=>t.text.toLowerCase()===g.next.toLowerCase());
      const blocked=chosen&&!Number.isInteger(chosen.completed)&&chosen.block;
      const done=chosen&&Number.isInteger(chosen.completed);
      const issue=blocked?'Saved step blocked — '+chosen.text+(clean(blocked)?' ('+blocked+')':''):done?'Saved step already completed — '+chosen.text:'';
      const ready=open.filter(t=>!t.block);
      const urgent=ready.filter(t=>Number.isInteger(t.due)&&t.due<=day()).sort((a,b)=>a.due-b.due)[0];
      const fallback=urgent||ready[0];
      const warning=Number.isInteger(g?.due)?open.filter(t=>Number.isInteger(t.due)&&t.due>g.due).sort((a,b)=>a.due-b.due)[0]:null;
      const conflict=warning?'\nAfter the goal deadline: '+warning.text+' • '+date(warning.due)+'.':'';
      return {issue,conflict,next:!issue&&g?.next?g.next:null,fallback,blocked:open.length>0&&!ready.length};
    }
    function followUps(v){
      const d=day(),byDay=new Map();
      for(const r of v.charts){
        if(r.day<=d-30||r.day>d||v.excluded?.includes(r.market))continue;
        if(!byDay.has(r.day))byDay.set(r.day,new Map());
        byDay.get(r.day).set(r.market+':'+r.frame,r);
      }
      const keys=[...(byDay.get(d-1)?.keys()||[])],scores=new Map();
      if(!keys.length)return {reason:'No eligible charts recorded yesterday.'};
      const sampleDays=[];
      for(const [t,group] of byDay){
        if(t>=d-1||!keys.every(k=>group.has(k))||!byDay.has(t+1))continue;
        sampleDays.push(t+1);
        for(const [key,r] of byDay.get(t+1)){
          if(byDay.get(d)?.has(key))continue;
          if(!scores.has(key))scores.set(key,{k:r.market,tf:r.frame,dates:[]});
          scores.get(key).dates.push(t+1);
        }
      }
      const rows=[...scores.values()].filter(a=>a.dates.length>=2).sort((a,b)=>b.dates.length-a.dates.length);
      if(!rows.length)return {reason:'No remaining chart repeated on two recorded follow-up days.'};
      return {rows,samples:sampleDays.length,sampleDays};
    }
    function limitMatches(v){
      const today=day(),crossings=new Set(v.caps.filter(r=>r.day<today&&r.day>today-30).map(r=>r.day));
      if(!v.on||crossings.size<3)return [];
      const panels=new Map();
      for(const r of v.charts){
        if(r.day!==today||v.excluded?.includes(r.market))continue;
        panels.set(r.market+':'+r.frame,{k:r.market,tf:r.frame,dates:new Set()});
      }
      for(const r of v.charts){
        if(r.day>=today||r.day<=today-30)continue;
        panels.get(r.market+':'+r.frame)?.dates.add(r.day);
      }
      return [...panels.values()].map(r=>({...r,hits:[...r.dates].filter(n=>crossings.has(n)).sort((a,b)=>b-a)}))
        .filter(r=>r.hits.length>=3&&2*r.hits.length>r.dates.size);
    }
    function recap(automatic=false) {
      const v=loadLessons(), lines=[];
      const x=personal(v),p=x.profile;
      if(automatic&&(!p.recap||quiet(p)||p.skipDay===day()))return '';
      const hidden=automatic&&p.discreet;
      const due=x.goals.filter(r=>v.goals.includes(r.text)&&Number.isInteger(r.due)&&r.due<=day()&&r.text!==v.goals[0]).sort((a,b)=>a.due-b.due);
      if(due.length)lines.push('Deadline to review — '+due[0].text+' • '+date(due[0].due));
      if(v.goals.length){
        const g=x.goals.find(r=>r.text===v.goals[0]);
        lines.push('Your focus today — '+v.goals[0]+(g?.due?' • due '+date(g.due):''));
        const advice=goalAdvice(g);
        if(advice.issue)lines.push(advice.issue);
        if(advice.next)lines.push('Next step — '+advice.next);
        else if(advice.fallback)lines.push('Next milestone — '+advice.fallback.text);
        else if(advice.blocked&&!advice.issue)lines.push('All remaining milestones are blocked.');
        if(Number.isInteger(g?.weekly)&&g.weekly>=1&&g.weekly<=7){
          const monday=day()-(new Date(day()*86400000).getUTCDay()+6)%7;
          const logged=new Set(g.days.filter(n=>n>=monday&&n<=day()));
          const need=g.weekly-logged.size;
          if(!logged.has(day())&&need===monday+7-day())lines.push('Today counts toward your weekly target. You need every remaining day this week.');
        }
      }
      const pin=x.memories.find(r=>r.pinned),task=x.plan.find(r=>r.day===day()&&!r.done);
      if(pin&&!hidden){
        const due=memoryDeadline(pin);
        lines.push(due!=null&&due<=day()?'Your pinned memory is due for review. Say “memories due for review”.':'Remember — '+pin.text);
      }
      if(task&&!lines.some(line=>['next step — ','next milestone — '].some(prefix=>line.toLowerCase()===prefix+task.text.toLowerCase())))lines.push('Next task — '+task.text);
      if(!hidden&&v.on&&v.caps.length>=2)lines.push('You went past your trade count on '+v.caps.length+' days in the last 30. What limit do you want today?');
      const m=mistakes(v).sort((a,b)=>b.days.size-a.days.size||Math.max(...b.days)-Math.max(...a.days))[0];
      if(!hidden&&m?.days.size>=2){
        const rule=x.rules.find(r=>!r.paused&&r.text.toLowerCase()===m.name.toLowerCase());
        lines.push('You logged “'+m.name+'” on '+m.days.size+' days in the last 30. '+(rule?(reviewResponse(rule)?'You marked the reminder unhelpful on both recent rated days. Consider revising it.':'Your reminder — '+rule.action):'What would help you avoid it today?'));
      }
      const c=checkState(v);
      const repeated=ranked(c.entries,x=>x.label).find(x=>x.days.size>=3);
      if(!hidden&&v.on&&c.enabled&&!c.quiet&&repeated)lines.push('You described yourself as '+repeated.name+' on '+repeated.days.size+' days in the past 30. Does that fit today?');
      if(!hidden&&!p.brief&&p.limitTips&&p.skipLimitTips!==day()&&limitMatches(v).length)
        lines.push('A chart requested today also appeared on several earlier trade-count crossing days. Say “show today’s limit matches” to check the dates. This does not predict today’s activity.');
      if(!hidden&&v.on&&p.followUps){
        const {rows}=followUps(v);
        if(rows?.length&&rows[0].dates.length!==rows[1]?.dates.length)
          lines.push('A chart often recorded after yesterday’s selection is missing from today’s log. Say “show chart follow-ups” to review.');
      }
      if(!lines.length)return '';
      const intro=p.tone==='warm'?'Good to see you. ':p.tone==='direct'?'Focus. ':'';
      return intro+(p.brief?lines.slice(0,1):lines).join('\n');
    }
    // Store only user-selected labels. An unanswered prompt never counts as a feeling.
    const feelings=['calm','rushed','frustrated','tired','confident','unsure'];
    function checkState(v) {
      const c=v.coach||{};
      const recent=n=>Number.isInteger(n)&&n<=day()&&n>day()-30;
      return {
        enabled:c.enabled===true,
        last:Number.isFinite(c.last)&&c.last<=now()&&now()-c.last<30*86400000?c.last:0,
        quiet:Number.isFinite(c.quiet)&&c.quiet>now()&&c.quiet<=now()+7*86400000?c.quiet:0,
        style:c.style==='short'?'short':'full',
        entries:Array.isArray(c.entries)?c.entries.filter(x=>x&&recent(x.day)&&feelings.includes(x.label)).slice(-30):[]
      };
    }
    function checkIn() {
      const v=loadLessons(), c=checkState(v);
      if(!v.on||!c.enabled||c.quiet||quiet(personal(v).profile)||now()-c.last<86400000)return '';
      c.last=now();v.coach=c;
      if(!storeLessons(v))return '';
      return c.style==='short'?'Quick check-in. How do you feel? Say “check-in calm” or “check-in rushed”.':
        'I saw a new trade within ten minutes of an apparent loss on this account. How are you feeling? Say “check-in calm”, “check-in rushed”, or “skip check-in”.';
    }
    function checkCommands(q,v,save,result) {
      const c=checkState(v);
      const keep=msg=>{v.coach=c;return save(msg);};
      const mode=c.enabled?(v.on?(c.quiet?'snoozed':'on'):'paused with learning'):'off';
      const s=q.replace(/check ins?\b/g,x=>x.replace(' ','-')).replace(/^check-in: /,'check-in ');
      if(/^(enable|start|resume) check-ins$/.test(s)){
        if(!v.on)return result('Say “learn my habits” first, then “enable check-ins”.');
        c.enabled=true;c.quiet=0;
        return keep('Check-ins are on, at most once every 24 hours after a quick return following an apparent loss. Only feelings you name are logged.');
      }
      if(/^(stop|disable|turn off) check-ins$/.test(s)){
        c.enabled=false;return keep('Automatic check-ins are off.');
      }
      if(s==='forget check-ins'){
        delete v.coach;return save('Check-in history cleared and automatic check-ins off.');
      }
      if(s==='show check-ins'||s==='how have i been feeling'){
        const lines=['Automatic check-ins — '+mode+'. Last 30 days, latest entry per day.'];
        for(const x of ranked(c.entries,x=>x.label))lines.push(x.name+' — '+[...x.days].map(date).join(', '));
        if(!c.entries.length)lines.push('No feelings logged yet.');
        lines.push('Say “check-in” followed by '+feelings.join(', ')+'.');
        return result(lines.join('\n'));
      }
      // Explicitly dated self-reports, never inferred from trading results.
      let match;
      if((match=/^(record|remove|show) check-in on (\d{4}-\d{2}-\d{2})(?: (.+))?$/.exec(s))){
        const [,op,iso,label]=match,n=Date.parse(iso+'T00:00:00Z')/86400000;
        if(!Number.isInteger(n)||date(n)!==iso||n>day()||n<=day()-30)return result('Choose a valid date in the last 30 days.');
        const current=c.entries.find(a=>a.day===n);
        if(op==='record'){
          if(!feelings.includes(label))return result('Choose one feeling — '+feelings.join(', ')+'.');
          c.entries=c.entries.filter(a=>a.day!==n);
          c.entries.push({day:n,label});c.entries.sort((a,b)=>a.day-b.day);
          return keep(iso+' — '+label+' saved.');
        }
        if(label)return result('Use just the date for this command.');
        if(!current)return result('No entry for '+iso+'.');
        if(op==='show')return result(iso+' — '+current.label);
        c.entries=c.entries.filter(a=>a.day!==n);return keep('Removed check-in for '+iso+'.');
      }
      if(s==='check-in timeline'){
        const rows=c.entries.slice().sort((a,b)=>b.day-a.day);
        return result(rows.map(r=>date(r.day)+' — '+r.label).join('\n')||'No check-ins in the last 30 days.');
      }
      if(s==='which check-ins are missing'){
        const missing=Array.from({length:7},(_,i)=>day()-6+i).filter(n=>!c.entries.some(a=>a.day===n));
        return result(missing.length?'No self-report on '+missing.map(date).join(', ')+'.':'All seven days recorded.');
      }
      if(s==='compare check-in weeks'){
        const counts=(label,offset)=>c.entries.filter(a=>a.day>day()-offset-7&&a.day<=day()-offset&&a.label===label).length;
        const lines=feelings.map(label=>[label,counts(label,7),counts(label,0)]).filter(([,a,b])=>a+b);
        return result('Reported days, previous seven → latest seven. Unreported days excluded.\n'+(lines.map(([label,a,b])=>label+' — '+a+' → '+b).join('\n')||'No recent entries.'));
      }
      if((match=/^what did i log when i felt (\w+)$/.exec(s))){
        const label=match[1];
        if(!feelings.includes(label))return result('Choose a saved feeling — '+feelings.join(', ')+'.');
        const days=new Set(c.entries.filter(a=>a.label===label).map(a=>a.day));
        const notes=personal(v).log.filter(r=>days.has(r.day));
        return result('Same-day journal entries for '+label+' • '+notes.length+' found, showing up to 15 most recent.\n'+notes.slice(-15).map(a=>date(a.day)+' • '+a.kind+' — '+a.text).join('\n'));
      }
      if((match=/^snooze check-ins for (\d+) days?$/.exec(s))){
        const days=Number(match[1]);
        if(days<1||days>7)return result('Choose one to seven days.');
        if(!c.enabled)return result('Automatic check-ins are already off.');
        c.quiet=now()+days*86400000;return keep('Check-ins paused for '+days*24+' hours. Other coaching settings unchanged.');
      }
      if(s==='why are check-ins quiet'){
        const reasons=[];
        if(!c.enabled)reasons.push('Automatic check-ins are off.');
        if(!v.on)reasons.push('Learning is paused.');
        if(c.quiet)reasons.push('Check-ins snoozed for another '+Math.ceil((c.quiet-now())/60000)+' minutes.');
        if(quiet(personal(v).profile))reasons.push('Coaching quiet hours or a coaching snooze is active.');
        if(c.last&&now()-c.last<86400000)reasons.push('Daily cooldown active.');
        return result(reasons.join(' ')||'No saved restriction. A prompt needs a qualifying return after an apparent loss while Saturn is available.');
      }
      if(s==='clear feeling history'){
        c.entries=[];return keep('Self-reports erased. Prompt settings preserved.');
      }
      if(s==='skip check-in')return result('Skipped. No feeling recorded.');
      if(s==='check-in not helpful'||s==='check-in helpful'||s==='shorter check-ins'){
        if(s!=='shorter check-ins'&&(!c.last||now()-c.last>3600000))return result('No recent automatic check-in to rate.');
        if(s==='check-in not helpful'){
          c.quiet=now()+7*86400000;c.style='short';
          return keep('I’ll pause check-ins for seven days and keep the next one short. Say “resume check-ins” to return sooner.');
        }
        c.style=s==='shorter check-ins'?'short':'full';
        return keep(c.style==='short'?'I’ll keep check-ins brief.':'I’ll keep explaining what prompted each check-in.');
      }
      if(s==='remove today’s check-in'||s==="remove today's check-in"){
        c.entries=c.entries.filter(x=>x.day!==day());return keep('No feeling saved for today.');
      }
      if(s==='check-in'||s.startsWith('check-in ')){
        const label=s.slice(9).trim();
        if(!feelings.includes(label))return result('How do you feel? Say “check-in” followed by '+feelings.join(', ')+'.');
        c.entries=c.entries.filter(x=>x.day!==day());
        c.entries.push({day:day(),label});
        const prompts={calm:'What helped you stay calm?',rushed:'What made you feel pressed for time?',frustrated:'What would help you reset?',tired:'Would a break help?',confident:'What evidence supports that confidence?',unsure:'What information are you missing?'};
        return keep('Today you reported feeling '+label+'. '+prompts[label]);
      }
      return null;
    }
    // V4. These records stay in the same per-user store as goals and are erased with it.
    function personal(v) {
      const x=v.personal||{},today=day(),recent=n=>Number.isInteger(n)&&n<=today&&n>today-30;
      const rows=(key,ok,n=100)=>Array.isArray(x[key])?x[key].filter(r=>r&&clean(r.text)&&ok(r)).slice(-n):[];
      const p=x.profile||{};
      return {
        profile:{name:clean(p.name)?p.name:'',tone:['warm','direct','neutral'].includes(p.tone)?p.tone:'neutral',
          brief:p.brief===true,hide:p.hide===true,quiet:/^(?:[01]\d|2[0-3])-(?:[01]\d|2[0-3])$/.test(p.quiet)?p.quiet:'',
          snooze:Number.isFinite(p.snooze)&&p.snooze<=now()+86400000?p.snooze:0,
          intro:clean(p.intro)?p.intro:'',recap:p.recap!==false,followUps:p.followUps===true,goalTips:p.goalTips===true,skipGoalTips:p.skipGoalTips===day()?day():null,chartTips:p.chartTips===true,skipChartTips:p.skipChartTips===day()?day():null,limitTips:p.limitTips===true,skipLimitTips:p.skipLimitTips===day()?day():null,discreet:p.discreet===true,skipDay:p.skipDay===day()?day():null},
        memories:rows('memories',r=>Number.isInteger(r.day),25),
        goals:rows('goals',r=>Array.isArray(r.days)&&r.days.every(Number.isInteger)&&(!r.next||clean(r.next))&&(!r.due||Number.isInteger(r.due)),20),
        finished:rows('finished',r=>recent(r.day),20),
        plan:rows('plan',r=>recent(r.day),200),
        template:rows('template',()=>true,10),
        log:rows('log',r=>recent(r.day)&&['win','lesson','challenge','gratitude','reflection'].includes(r.kind),200),
        rules:rows('rules',r=>clean(r.action),20)
      };
    }
    function quiet(p){
      if(p.snooze>now())return true;
      if(!p.quiet)return false;
      const [a,b]=p.quiet.split('-').map(Number),h=new Date(now()).getHours();
      return a<b?h>=a&&h<b:h>=a||h<b;
    }
    function greeting(fallback){
      const p=loadLessons().personal?.profile||{};
      if(p.hide)return 'Hello';
      const intro=p.intro||(p.tone==='warm'?'Good to see you':p.tone==='direct'?'Ready':fallback);
      return p.name?intro+', '+p.name:intro;
    }
    const streak=days=>{
      const set=new Set(days);let n=0,i=day();
      while(n<30&&set.has(i--))n++;
      return n;
    };
    const historyStamp=v=>JSON.stringify([day(),v.on,v.excluded,v.charts.map(r=>[r.day,r.market,r.frame])]);
    function recordedPrep(list,stamp,intent){
      const body=list.map(p=>p.k+' '+p.tf).join(' and ')+(intent?' reading '+intent:'');
      const request={do:'prepDraft',action:'preview',body,historyBound:true};
      HISTORY_SOURCES.set(request,()=>historyStamp(loadLessons())===stamp);
      return {steps:[request]};
    }
    function historyPreview(list,stamp,studies){
      const base=list.length===1?{do:'chart',market:list[0].k,frame:list[0].tf}:{do:'charts',list,market:list[0].k};
      const request={do:'setupPreview',action:'preview',historyBound:true,steps:[base]};
      if(studies)request.steps.push({do:'ind',list:studies});
      HISTORY_SOURCES.set(request,()=>historyStamp(loadLessons())===stamp);
      return {steps:[request]};
    }
    function verifyRecords(refs,noteNumber,label){
      return ()=>{
        const current=loadLessons();
        return (!noteNumber||current.notes[noteNumber-1]?.day===refs[0].day&&current.notes[noteNumber-1].label===label)&&refs.every(ref=>{
          const row=current.charts[ref.index];
          return row?.day===ref.day&&row.market===ref.market&&row.frame===ref.frame&&!current.excluded?.includes(ref.market);
        });
      };
    }
    function personalCommands(text,q,v,save,result){
      const x=personal(v),p=x.profile, d=day(),raw=text.trim().replace(/^please +/i,'').replace(/\s+/g,' ');
      const write=msg=>{v.personal=x;return save(msg);};
      const numbered=(xs,f=r=>r.text)=>xs.map((r,i)=>(i+1)+'. '+f(r)).join('\n')||'None yet.';
      const bad=()=>result('Choose a number from the current list.');
      const tooLong=()=>result('Use 1 to 160 characters.');
      const same=(a,b)=>a.toLowerCase()===b.toLowerCase();
      const recent=n=>n>d-30&&n<=d;
      let m;
      if((m=/^(call me|set greeting to) (.+)$/i.exec(raw))){
        const name=m[1].toLowerCase()==='call me';
        if(!clean(m[2])||m[2].length>(name?40:80))return result(name?'Use a name up to 40 characters.':'Use a greeting up to 80 characters.');
        p[name?'name':'intro']=m[2];return write(name?'I’ll call you '+m[2]+'.':'Greeting saved.');
      }
      if(q==='forget my name'){p.name='';return write('Name cleared.');}
      if((m=/^use (warm|neutral|direct) tone$/.exec(q))){p.tone=m[1];return write('Session tone — '+p.tone);}
      if((m=/^(brief|full) recaps$/.exec(q))){p.brief=m[1]==='brief';return write('Recap length — '+m[1]);}
      if((m=/^(hide|show) personal greeting$/.exec(q))){p.hide=m[1]==='hide';return write(p.hide?'Personal greeting hidden.':'Personal greeting visible.');}
      if((m=/^(enable|disable) session recap$/.exec(q))){p.recap=m[1]==='enable';return write('Session recap '+m[1]+'d.');}
      if(q==='use planning only recaps'||q==='include personal recap topics'){
        p.discreet=q.startsWith('use');
        return write(p.discreet?'Automatic recaps show goals and tasks only.':'Personal topics allowed in automatic recaps.');
      }
      if(q==='skip recaps today'||q==='cancel recap skip'){
        p.skipDay=q==='skip recaps today'?d:null;
        return write(p.skipDay!=null?'Automatic recaps skipped until tomorrow.':'Today’s skip cleared. Other settings remain.');
      }
      if(q==='preview session recap')return result(recap(true)||'No automatic recap would appear now.');
      if(q==='why is my recap missing'){
        const reasons=[];
        if(!p.recap)reasons.push('Automatic recaps disabled.');
        if(quiet(p))reasons.push('Coaching quiet hours or snooze active.');
        if(p.skipDay===d)reasons.push('Skipped for today.');
        if(!reasons.length&&!recap(true))reasons.push(p.discreet?'No planning topics. Personal topics hidden.':'No eligible recap topics.');
        return result(reasons.join(' ')||'Ready for the start of a new session.');
      }
      if(q==='show profile')return result(['Name — '+(p.name||'unset'),'Greeting — '+(p.hide?'hidden':p.intro||'automatic'),'Tone — '+p.tone,'Recap — '+(!p.recap?'off':p.brief?'brief':'full')].join('\n'));
      if(q==='reset personality'){x.profile={quiet:p.quiet,snooze:p.snooze,recap:p.recap,discreet:p.discreet,skipDay:p.skipDay};return write('Personality reset. Quiet settings preserved.');}
      if(q==='preview greeting')return result(greeting('Hello'));
      if((m=/^quiet hours (\d\d?) to (\d\d?)$/.exec(q))){
        if(+m[1]>23||+m[2]>23||+m[1]===+m[2])return result('Choose different hours from 0 to 23.');
        p.quiet=m[1].padStart(2,'0')+'-'+m[2].padStart(2,'0');return write('Quiet hours — '+p.quiet+' local time.');
      }
      if(q==='clear quiet hours'){p.quiet='';return write('Quiet hours cleared.');}
      if((m=/^snooze coaching (\d+) minutes$/.exec(q))){
        if(+m[1]<1||+m[1]>1440)return result('Choose 1 to 1440 minutes.');
        p.snooze=now()+60000*Number(m[1]);return write('Coaching snoozed for '+m[1]+' minutes.');
      }
      if(q==='cancel coaching snooze'){p.snooze=0;return write('Coaching snooze cancelled.');}
      if(q==='coaching status')return result((quiet(p)?'Quiet now':'Available')+' • hours '+(p.quiet||'unset')+' • learning '+(v.on?'on':'off')+' • check-ins '+(v.coach?.enabled?'enabled':'off'));
      const mem=x.memories;
      const memList=filter=>result(mem.map((r,i)=>filter(r)?(i+1)+'. '+r.text:'').filter(Boolean).join('\n')||'No matching memories.');
      const checked=r=>Number.isInteger(r.checked)&&r.checked>=r.day&&r.checked<=d?r.checked:r.day;
      const reviewDue=memoryDeadline;
      if((m=/^tag memory (\d+) as ([a-z0-9][a-z0-9_-]{0,23})$/.exec(q))){
        const r=mem[m[1]-1];if(!r)return bad();
        r.tag=m[2];return write('Memory '+m[1]+' tagged '+r.tag+'.');
      }
      if((m=/^untag memory (\d+)$/.exec(q))){
        const r=mem[m[1]-1];if(!r)return bad();
        delete r.tag;return write('Tag removed. Memory retained.');
      }
      if((m=/^memories tagged (.+)$/.exec(q)))return memList(r=>r.tag===m[1]);
      if(q==='show untagged memories')return memList(r=>!r.tag);
      if(q==='show memory tags'){
        const tags=new Map();
        for(const r of mem)if(r.tag)tags.set(r.tag,(tags.get(r.tag)||0)+1);
        return result([...tags].sort(([a],[b])=>a.localeCompare(b)).map(([name,count])=>name+' • '+count).join('\n')||'No tags yet.');
      }
      if((m=/^rename memory tag ([a-z0-9_-]+) to ([a-z0-9][a-z0-9_-]{0,23})$/.exec(q))){
        const matches=mem.filter(r=>r.tag===m[1]);
        if(!matches.length)return result('No memories with this tag.');
        if(mem.some(r=>r.tag===m[2]))return result('Choose an unused tag.');
        matches.forEach(r=>r.tag=m[2]);return write('Retagged '+matches.length+' memories.');
      }
      if((m=/^review memory (\d+) every (\d+) days?$/.exec(q))){
        const r=mem[m[1]-1];if(!r)return bad();
        if(+m[2]<1||+m[2]>365)return result('Choose 1 to 365 days.');
        r.interval=+m[2];return write('Review date — '+date(reviewDue(r))+'. Say “memories due for review” to check.');
      }
      if(q==='upcoming memory reviews'){
        const rows=mem.map((r,i)=>({i:i+1,r,due:reviewDue(r)})).filter(a=>a.due>d&&a.due<=d+7).sort((a,b)=>a.due-b.due);
        return result(rows.map(a=>a.i+'. '+date(a.due)+' • '+a.r.text).join('\n')||'No memory reviews in the next seven days.');
      }
      if(q==='memories due for review')return memList(r=>reviewDue(r)!=null&&reviewDue(r)<=d);
      if((m=/^confirm memory (\d+)$/.exec(q))){
        const r=mem[m[1]-1];if(!r)return bad();
        r.checked=d;return write('Confirmed '+date(d)+(reviewDue(r)?'. Next review — '+date(reviewDue(r)):'')+'.');
      }
      if((m=/^stop reviewing memory (\d+)$/.exec(q))){
        const r=mem[m[1]-1];if(!r)return bad();
        delete r.interval;return write('Review schedule removed. Memory retained.');
      }
      if((m=/^memory details (\d+)$/.exec(q))){
        const r=mem[m[1]-1];if(!r)return bad();
        return result([r.text,'Tag — '+(r.tag||'none'),'Last saved — '+date(r.day),'Last confirmed — '+(r.checked===checked(r)?date(r.checked):'unconfirmed'),'Next review — '+(reviewDue(r)?date(reviewDue(r)):'unscheduled'),r.pinned?'Pinned':'Unpinned'].join('\n'));
      }
      if(/^(?:tag memory|rename memory tag|review memory \d+ every)\b/.test(q))return result('Use a single tag of up to 24 letters, numbers, underscores or hyphens, or a review interval of 1 to 365 days.');

      if((m=/^remember about me[: ]+(.+)$/i.exec(raw))){
        if(!clean(m[1]))return tooLong();
        if(mem.some(r=>same(r.text,m[1])))return result('Already remembered.');
        if(mem.length>=25)return result('Remove a memory first. The limit is 25.');
        mem.push({day:d,text:m[1]});return write('Personal memory saved.');
      }
      if(q==='show personal memories')return result(numbered(mem,r=>(r.pinned?'★ ':'')+r.text+' · '+date(r.day)));
      if((m=/^find memory (.+)$/.exec(q)))return result(mem.map((r,i)=>r.text.toLowerCase().includes(m[1])?(i+1)+'. '+r.text:'').filter(Boolean).join('\n')||'No match.');
      if((m=/^edit memory (\d+) (.+)$/i.exec(raw))){
        const r=mem[m[1]-1];if(!r)return bad();if(!clean(m[2]))return tooLong();
        if(mem.some(a=>a!==r&&same(a.text,m[2])))return result('Already remembered.');
        r.text=m[2];r.day=d;delete r.checked;return write('Memory updated.');
      }
      if((m=/^(pin|unpin|remove|recall) memory (\d+)$/.exec(q))){
        const r=mem[m[2]-1];if(!r)return bad();
        if(m[1]==='recall')return result(r.text+' · saved '+date(r.day));
        if(m[1]==='remove'){mem.splice(m[2]-1,1);return write('Memory removed.');}
        if(m[1]==='pin')mem.forEach(a=>a.pinned=false);
        r.pinned=m[1]==='pin';return write(r.pinned?'Pinned to session recaps.':'Unpinned.');
      }
      if(q==='forget personal memories'){x.memories=[];return write('Personal memories cleared.');}
      if(q==='show pinned memory')return result(mem.find(r=>r.pinned)?.text||'Nothing pinned.');
      const info=g=>x.goals.find(r=>r.text===g)||{text:g,days:[]};
      const progress=r=>r.days.filter(recent);
      const goalLine=g=>{const r=info(g);return g+' • '+progress(r).length+' active day'+(progress(r).length===1?'':'s')+(r.due?' • due '+date(r.due):'')+(r.next?' • next '+r.next:'');};
      // Batch 002. Preserve original goal numbers even after filtering or sorting.
      const numberedGoals=v.goals.map((g,i)=>({g,i:i+1,r:info(g),days:progress(info(g))}));
      const displayGoals=rows=>result(rows.map(a=>a.i+'. '+goalLine(a.g)).join('\n')||'No matching goals.');
      const dueSoon=numberedGoals.filter(a=>a.r.due!=null).sort((a,b)=>a.r.due-b.r.due);
      // Batch 003. Bind follow-ups to the selected goal, not its changing list index.
      if(goalFocus&&(now()<goalFocus.at||now()-goalFocus.at>=15*60000||!v.goals.includes(goalFocus.name)))goalFocus=null;
      const linkedChart=a=>{
        const c=a?.r.chart;
        return c&&valid(c.market)&&Object.hasOwn(TF_NAME,c.frame)?{market:c.market,frame:c.frame}:null;
      };
      if((m=/^(link|replace|unlink|show|open|prep|review) chart for (goal \d+|this goal)(?: (?:to|with) (.+))?$/.exec(q))){
        const a=m[2]==='this goal'?numberedGoals.find(item=>item.g===goalFocus?.name):numberedGoals[Number(m[2].slice(5))-1];
        if(!a)return result('Choose an active goal by number or discuss it first.');
        const op=m[1],current=linkedChart(a),label=c=>D.called(c.market)+' '+c.frame;
        if(op==='link'||op==='replace'){
          const dest=chartTarget(m[3]);
          if(!dest?.market||!dest.frame)return result('Name one supported market and interval.');
          if(current&&op==='link')return result('Goal '+a.i+' already uses '+label(current)+'. Use “replace chart for goal '+a.i+' with '+label(dest)+'”.');
          if(!current&&op==='replace')return result('Link a chart to this goal first.');
          a.r.chart={market:dest.market,frame:dest.frame};
          if(!x.goals.includes(a.r))x.goals.push(a.r);
          return write('Goal '+a.i+' now uses '+label(dest)+'. No progress logged.');
        }
        if(m[3])return result('Use just the goal number.');
        if(!current)return result('No linked chart for goal '+a.i+'.');
        if(op==='unlink'){delete a.r.chart;return write('Removed the chart link from goal '+a.i+'.');}
        if(op==='show')return result('Goal '+a.i+' • '+label(current));
        if(op==='review'){
          if(v.excluded?.includes(current.market))return result('This market is excluded from chart learning.');
          const logged=new Set(a.days),seen=new Set(v.charts.filter(r=>r.market===current.market&&r.frame===current.frame).map(r=>r.day));
          const shared=[...logged].filter(n=>seen.has(n));
          return result(label(current)+' • '+shared.length+' of '+logged.size+' logged goal days also have this chart in the last 30 days.\n'+
            (shared.map(date).join(', ')||'No shared dates.')+' Chart use alone does not count as goal progress.');
        }
        if(op==='prep')return {steps:preparation(current.market+' '+current.frame).steps};
        return {steps:[{do:'chart',...current}]};
      }
      function bindGoals(plan,selected,checkDays=false){
        const request=plan.steps[0],prior=HISTORY_SOURCES.get(request);
        const refs=selected.map(a=>({index:a.i-1,name:a.g,...linkedChart(a),days:checkDays?a.days.slice():null}));
        HISTORY_SOURCES.set(request,()=>{
          const live=loadLessons(),records=personal(live).goals;
          return (!checkDays||prior())&&refs.every(ref=>{
            const record=records.find(r=>r.text===ref.name);
            return live.goals[ref.index]===ref.name&&record?.chart?.market===ref.market&&record.chart.frame===ref.frame&&
              (!checkDays||day()===d&&JSON.stringify(progress(record))===JSON.stringify(ref.days));
          });
        });
        return plan;
      }
      if((m=/^preview prep for goals? (\d+(?:(?:, ?(?:and )?| and )\d+)*)(?: reading (trend|price|news|levels))?$/.exec(q))){
        const selected=m[1].match(/\d+/g).map(n=>numberedGoals[Number(n)-1]);
        if(selected.length>4||selected.some(a=>!linkedChart(a)))return result('Choose one to four linked goals.');
        const list=selected.map(a=>({k:a.r.chart.market,tf:a.r.chart.frame}));
        if(new Set(list.map(p=>p.k+':'+p.tf)).size!==list.length)return result('Choose goals with distinct chart panels.');
        return bindGoals(recordedPrep(list,null,m[2]),selected);
      }
      if((m=/^preview charts? for goals? (\d+(?:(?:, ?(?:and )?| and )\d+)*)(?: on (.+?))?(?: with (.+))?$/.exec(q))){
        const selected=m[1].match(/\d+/g).map(n=>numberedGoals[Number(n)-1]);
        if(selected.length>4||selected.some(a=>!linkedChart(a)))return result('Choose up to four active goals with linked charts.');
        const intervals=m[2]?.split(/, (?:and )?| and /).map(frame)||[],studies=m[3]&&indsIn(m[3]);
        if(intervals.some(t=>!t)||intervals.length>1&&intervals.length!==selected.length)return result('Choose one shared interval or one per goal.');
        if(m[3]&&!studies)return result('Choose supported studies.');
        const list=selected.map((a,i)=>({k:a.r.chart.market,tf:intervals[i]||intervals[0]||a.r.chart.frame}));
        if(new Set(list.map(p=>p.k+':'+p.tf)).size!==list.length)return result('Choose distinct chart panels.');
        return bindGoals(historyPreview(list,null,studies),selected);
      }
      if((m=/^(review progress delays|review missing chart dates|review progress transitions|preview progress neighbors|preview longest progress delay|preview logging change|preview next visit contrast|review overlap|review weeks|review follow through|preview next progress|preview weekday contrast|preview log combinations|preview shared replays|preview progress contrast) for goal (\d+) and mistake (\d+)$/.exec(q))){
        const a=numberedGoals[Number(m[2])-1],c=linkedChart(a),note=v.notes[Number(m[3])-1];
        const report=text=>({private:true,text});
        if(!v.on||!c||!note||v.excluded?.includes(c.market))return report('Choose an eligible linked goal and mistake record while learning is on.');
        const logs=new Set(a.days.filter(recent));
        const mistakes=new Set(v.notes.filter(n=>recent(n.day)&&same(n.label,note.label)).map(n=>n.day));
        const chart=new Map(v.charts.filter(r=>r.market===c.market&&r.frame===c.frame&&recent(r.day)).map(r=>[r.day,r]));
        const dates=[...chart.keys()].sort((x,y)=>y-x);
        if(!dates.length)return report('No recent requests for the linked chart.');
        const both=dates.filter(t=>logs.has(t)&&mistakes.has(t)),only=dates.filter(t=>logs.has(t)&&!mistakes.has(t));
        if(m[1]==='review overlap'){
          const labelOnly=dates.filter(t=>!logs.has(t)&&mistakes.has(t)).length;
          return report('Linked chart days in the last 30 days • '+dates.length+'\nBoth logs • '+both.length+
            '\nProgress only • '+only.length+'\nMistake label only • '+labelOnly+'\nNeither logged • '+(dates.length-both.length-only.length-labelOnly)+
            '\nMissing logs do not establish what happened.');
        }
        if(m[1]==='review weeks'){
          const weeks=new Map();
          for(const t of dates){
            const start=t-(new Date(t*86400000).getUTCDay()+6)%7;
            if(!weeks.has(start))weeks.set(start,[]);
            weeks.get(start).push(t);
          }
          return report('Recorded linked chart days by week starting Monday • last 30 days\n'+[...weeks].map(([start,days])=>{
            const active=days.filter(t=>logs.has(t));
            return date(start)+' • chart '+days.length+' • progress '+active.length+' • both '+active.filter(t=>mistakes.has(t)).length;
          }).join('\n')+'\nPartial weeks are included. Shared dates do not establish cause.');
        }
        if(m[1]==='review follow through'){
          const lines=[];
          for(let i=0;i<dates.length;i++){
            const t=dates[i],next=dates[i-1];
            if(!mistakes.has(t))continue;
            lines.push(date(t)+' → '+(next===undefined?'no later linked record':date(next)+' • '+
              (logs.has(next)?'progress logged':'no progress log')+' • '+(mistakes.has(next)?'label logged again':'no matching label')));
          }
          if(!lines.length)return report('No linked chart dates with this label.');
          return report('Next recorded linked chart day\n'+lines.join('\n')+'\nMissing logs do not establish what happened.');
        }
        if(m[1]==='review missing chart dates'){
          const absent=[...new Set([...logs,...mistakes])].filter(t=>!chart.has(t)).sort((a,b)=>b-a);
          return report(absent.length?'Dates without a linked chart record\n'+absent.map(t=>date(t)+' • '+(logs.has(t)&&mistakes.has(t)?'both logs':logs.has(t)?'progress only':'matching log only')).join('\n'):'Every recent log date has a linked chart record.');
        }
        if(m[1]==='review progress transitions'){
          const summary=present=>{
            const eligible=dates.slice(1).filter(t=>logs.has(t)===present);
            const count=eligible.filter(t=>mistakes.has(dates[dates.indexOf(t)-1])).length;
            return eligible.length?count+' of '+eligible.length:'no paired records';
          };
          return report('Matching label at next linked chart visit\nAfter progress recorded • '+summary(true)+'\nAfter no progress record • '+summary(false)+'\nMissing entries do not establish outcomes.');
        }
        const delays=()=>{
          const ascending=dates.slice().reverse();
          return dates.filter(t=>mistakes.has(t)).map(start=>{
            const next=ascending.find(t=>t>start&&logs.has(t));
            const repeated=[...mistakes].some(t=>t>start&&(next===undefined||t<=next));
            return {start,next,repeated};
          });
        };
        if(m[1]==='review progress delays'){
          const rows=delays();
          if(!rows.length)return report('No matching linked dates.');
          return report(rows.map(({start,next,repeated})=>date(start)+' • '+(repeated?'matching log repeated before or on next progress':next===undefined?'no later linked progress record':date(next)+' • calendar days '+(next-start))).join('\n')+'\nRecorded dates only. No cause inferred.');
        }
        let selected=both.slice(0,3);
        if(m[1]==='preview progress neighbors'){
          const before=only.find(t=>t<note.day),after=only.slice().reverse().find(t=>t>note.day);
          if(!chart.has(note.day)||before===undefined||after===undefined)return report('Need a linked chart record and progress-only dates on both sides.');
          selected=[before,note.day,after];
        }
        if(m[1]==='preview longest progress delay'){
          const pair=delays().filter(x=>!x.repeated&&x.next!==undefined).sort((a,b)=>(b.next-b.start)-(a.next-a.start)||b.start-a.start)[0];
          if(!pair)return report('No later linked progress before a repeated matching log.');
          selected=[pair.start,pair.next];
        }
        if(m[1]==='preview logging change'){
          const matching=dates.filter(t=>mistakes.has(t));
          const i=matching.findIndex((t,i)=>i>0&&logs.has(t)!==logs.has(matching[i-1]));
          if(i<1)return report('Need consecutive matching records with different progress status.');
          selected=[matching[i],matching[i-1]];
        }
        if(m[1]==='preview next visit contrast'){
          const pairs=dates.slice(1).map((t,i)=>[t,dates[i]]).filter(([t])=>mistakes.has(t));
          const yes=pairs.find(([,t])=>logs.has(t)),no=pairs.find(([,t])=>!logs.has(t));
          if(!yes||!no)return report('Need next visits with and without progress logged.');
          selected=[...new Set([...yes,...no])].sort((a,b)=>a-b);
        }
        if(m[1]==='preview next progress'){
          if(!chart.has(note.day))return report('No linked chart request on the chosen date.');
          const next=dates.filter(t=>t>note.day).reverse().find(t=>logs.has(t)||mistakes.has(t));
          if(next===undefined||mistakes.has(next))return report('No linked progress date before the next recorded recurrence or the end of available records.');
          if([...mistakes].some(t=>t>note.day&&t<=next))return report('Another matching log intervenes before the next linked progress date.');
          selected=[note.day,next];
        }
        if(m[1]==='preview weekday contrast'){
          const prior=only.find(t=>t<note.day&&(note.day-t)%7===0);
          if(!both.includes(note.day)||prior===undefined)return report('Need both logs on the selected chart day and progress alone on an earlier matching weekday.');
          selected=[prior,note.day];
        }
        if(m[1]==='preview log combinations'){
          const labelOnly=dates.find(t=>mistakes.has(t)&&!logs.has(t));
          const neither=dates.find(t=>!mistakes.has(t)&&!logs.has(t));
          selected=[both[0],only[0],labelOnly,neither];
          if(selected.includes(undefined))return report('Need linked chart days with both logs, progress only, matching label only and neither logged.');
        }
        if(m[1]==='preview progress contrast'){
          const prior=only.find(t=>t<note.day);
          if(!both.includes(note.day)||prior===undefined)return report('Need both logs on the chosen chart date and an earlier linked chart day with progress but no matching label.');
          selected=[prior,note.day];
        }
        if(!selected.length)return report('No linked chart days with both logs. No replay queued.');
        const plan=bindGoals(historyReplay(selected.map(t=>chart.get(t))),[a],true);
        const request=plan.steps[0],verify=HISTORY_SOURCES.get(request);
        const stamp=data=>JSON.stringify([data.on,historyStamp(data),data.notes.map(n=>[n.day,n.label])]),initial=stamp(v);
        HISTORY_SOURCES.set(request,()=>verify()&&stamp(loadLessons())===initial);
        return plan;
      }
      if((m=/^preview last (\d+) replays? for goal (\d+)$/.exec(q))){
        const count=Number(m[1]),a=numberedGoals[Number(m[2])-1],c=linkedChart(a);
        if(!c||count<1||count>4||v.excluded?.includes(c.market))return result('Choose an eligible linked goal and one to four dates.');
        const rows=v.charts.filter(r=>r.market===c.market&&r.frame===c.frame&&a.days.includes(r.day)).sort((a,b)=>b.day-a.day);
        if(rows.length<count)return result('Only '+rows.length+' matching dates with both goal activity and chart history.');
        return bindGoals(historyReplay(rows.slice(0,count)),[a],true);
      }
      if((m=/^compare charts for goals (\d+(?:(?:, ?(?:and )?| and )\d+)+)$/.exec(q))){
        const charts=m[1].match(/\d+/g).map(n=>linkedChart(numberedGoals[Number(n)-1]));
        if(charts.length>4||charts.some(c=>!c))return result('Choose two to four active goals with linked charts.');
        const list=charts.map(c=>({k:c.market,tf:c.frame}));
        if(new Set(list.map(p=>p.k+':'+p.tf)).size!==list.length)return result('Those goals repeat a chart. Choose distinct charts.');
        return {steps:[{do:'charts',market:list[0].k,list}]};
      }
      const selectGoal=a=>{
        goalFocus={name:a.g,at:now()};
        return {...result('Discussing '+a.i+'. '+goalLine(a.g)),reading:goalReading(a.r)};
      };
      if((m=/^discuss goal (.+)$/.exec(q))){
        goalFocus=null;
        if(/^\d+$/.test(m[1]))return numberedGoals[m[1]-1]?selectGoal(numberedGoals[m[1]-1]):bad();
        const exact=numberedGoals.find(a=>same(a.g,m[1]));
        if(exact)return selectGoal(exact);
        const matches=numberedGoals.filter(a=>a.g.toLowerCase().includes(m[1]));
        if(matches.length===1)return selectGoal(matches[0]);
        return result(matches.length?'Which goal? Say “discuss goal” with its number.\n'+displayGoals(matches).text:'No matching goal. Say “show goals”.');
      }
      // A weekly target counts distinct logged days, Monday through Sunday in local time.
      const monday=d-(new Date(d*86400000).getUTCDay()+6)%7;
      const targetOf=a=>Number.isInteger(a.r.weekly)&&a.r.weekly>=1&&a.r.weekly<=7?a.r.weekly:0;
      const weekCount=(a,start)=>new Set(a.days.filter(n=>n>=start&&n<start+7)).size;
      const targets=numberedGoals.filter(targetOf);
      if((m=/^suggest charts for goal (\d+)$/.exec(q))){
        const a=numberedGoals[Number(m[1])-1];if(!a)return bad();
        const days=new Set(a.days);
        if(days.size<2)return result('Log activity on two distinct days before checking for repeated chart matches.');
        const rows=ranked(v.charts.filter(r=>!v.excluded?.includes(r.market)),r=>D.called(r.market)+' '+r.frame)
          .map(r=>({name:r.name,total:r.days.size,shared:[...r.days].filter(n=>days.has(n)).length}))
          .filter(r=>r.shared>=2).sort((a,b)=>b.shared-a.shared||a.total-b.total);
        if(!rows.length)return result('No eligible chart appears on two logged goal days.');
        return result('Same-day records only. No goal link changed.\n'+rows.map(r=>r.name+' • '+r.shared+' of '+days.size+' goal days • '+r.total+' chart days overall').join('\n'));
      }
      if((m=/^(show goal chart recency|preview missing goal charts today|compare goal (\d+) with (?:usual interval|tied intervals|progress interval|tied interval ([a-z0-9]+))|check goal (\d+) chart overlap|show interval evidence for goal (\d+))$/.exec(q))){
        if(!v.on)return result('Enable habit learning to review recorded requests.');
        const records=v.charts.filter(r=>recent(r.day)&&!v.excluded?.includes(r.market));
        const daysFor=c=>new Set(records.filter(r=>r.market===c.market&&r.frame===c.frame).map(r=>r.day));
        const eligible=numberedGoals.filter(a=>linkedChart(a)&&!v.excluded?.includes(linkedChart(a).market));
        if(m[2]||m[4]||m[5]){
          const a=eligible.find(a=>a.i===Number(m[2]||m[4]||m[5]));
          if(!a)return result('Choose a goal with an eligible linked chart.');
          const c=linkedChart(a),days=daysFor(c);
          if(m[4]){
            const logs=new Set(a.days.filter(recent)),both=[...days].filter(t=>logs.has(t)).length;
            return result('Last 30 days of available records • goal '+a.i+'\nRequest and progress • '+both+'\nRequest only • '+(days.size-both)+'\nProgress only • '+(logs.size-both));
          }
          const logs=new Set(a.days.filter(recent)),byFrame=new Map();
          for(const r of records){
            if(r.market!==c.market)continue;
            if(!byFrame.has(r.frame))byFrame.set(r.frame,new Set());
            byFrame.get(r.frame).add(r.day);
          }
          const evidence=[...byFrame].map(([tf,dates])=>({tf,n:dates.size,shared:[...dates].filter(t=>logs.has(t)).length,last:Math.max(...dates)}));
          if(m[5]){
            if(!evidence.length)return result('No recorded requests for that market in the last 30 days.');
            return result(D.called(c.market)+' • last 30 days • saved interval '+c.frame+'\n'+evidence.sort((a,b)=>b.n-a.n||b.last-a.last).map(r=>
              r.tf+' • request days '+r.n+' • also logged progress '+r.shared+' • latest '+date(r.last)).join('\n'));
          }
          const metric=q.endsWith('with progress interval')?'shared':'n';
          const alternatives=evidence.filter(r=>r.tf!==c.frame&&r[metric]>=2).sort((a,b)=>b[metric]-a[metric]);
          if(!alternatives.length)return result(metric==='shared'?'No alternative interval recorded on two goal progress days in the last 30 days.':'No alternative interval recorded on two days in the last 30 days.');
          let top=alternatives.filter(r=>r[metric]===alternatives[0][metric]);
          if(m[3]||q.endsWith('with tied intervals')){
            if(top.length<2)return result('There is no frequency tie for this goal.');
            if(m[3]){
              top=top.filter(r=>r.tf.toLowerCase()===m[3]);
              if(!top.length)return result('Choose one of the tied intervals from the frequency comparison.');
            }
            if(top.length>3)return result('Too many tied intervals for four panels. Choose one • '+top.map(r=>r.tf).join(', '));
          }else if(top.length>1){
            return result((metric==='shared'?'Equal overlap with progress days':'Equally frequent intervals')+' • '+top.map(r=>r.tf).join(', ')+
              (metric==='shared'?'. Review interval evidence before choosing.':'. Say “compare goal '+a.i+' with tied interval '+top[0].tf+'” or “compare goal '+a.i+' with tied intervals”.'));
          }
          const list=[{k:c.market,tf:c.frame},...top.map(r=>({k:c.market,tf:r.tf}))];
          return bindGoals(historyPreview(list,historyStamp(v)),[a],true);
        }
        if(!eligible.length)return result('No eligible goal charts.');
        if(q==='show goal chart recency')return result('Recorded requests in the last 30 days\n'+eligible.map(a=>{
          const c=linkedChart(a),days=daysFor(c);
          return 'Goal '+a.i+' • '+D.called(c.market)+' '+c.frame+' • '+(days.size?'days since last request • '+(d-Math.max(...days)):'no record');
        }).join('\n'));
        const selected=eligible.filter(a=>!daysFor(linkedChart(a)).has(d));
        const panels=new Map();
        for(const a of selected){
          const c=linkedChart(a);
          panels.set(c.market+':'+c.frame,{k:c.market,tf:c.frame});
        }
        if(!panels.size)return result('Every eligible linked chart has a recorded request today.');
        if(panels.size>4)return result('More than four missing charts. Choose up to four goals by number.');
        const plan=bindGoals(historyPreview([...panels.values()],historyStamp(v)),selected,true);
        const request=plan.steps[0],prior=HISTORY_SOURCES.get(request);
        const stamp=data=>JSON.stringify([data.on,data.goals,personal(data).goals.map(g=>g.chart)]);
        const original=stamp(v);
        HISTORY_SOURCES.set(request,()=>prior()&&stamp(loadLessons())===original);
        return plan;
      }
      if(q==='which goal charts did i open today'){
        const seen=new Set(v.charts.filter(r=>r.day===d&&!v.excluded?.includes(r.market)).map(r=>r.market+':'+r.frame));
        const lines=[];
        for(const a of numberedGoals){
          const c=linkedChart(a);
          if(c&&seen.has(c.market+':'+c.frame))lines.push('Goal '+a.i+' • '+D.called(c.market)+' '+c.frame+' • '+(a.days.includes(d)?'progress logged':'no progress logged'));
        }
        return result(lines.length?'Recorded chart requests today. Activity is never logged automatically for a goal.\n'+lines.join('\n'):'No eligible linked chart requests recorded today.');
      }
      if((m=/^(show|open|prep) charts for (goals due today|overdue goals|weekly targets needing today|goals due this week)$/.exec(q))){
        const mode=m[2],weekly=mode==='weekly targets needing today';
        const candidates=(weekly?targets:dueSoon).filter(a=>{
          if(weekly)return !a.days.includes(d)&&targetOf(a)-weekCount(a,monday)===monday+7-d;
          if(mode==='overdue goals')return a.r.due<d;
          if(mode==='goals due today')return a.r.due===d;
          return a.r.due>=d&&a.r.due<=monday+6;
        });
        if(!candidates.length)return result('No matching active goals.');
        const rows=[],seen=new Set(),lines=[];
        for(const a of candidates){
          const c=linkedChart(a);
          lines.push('Goal '+a.i+' • '+(c?D.called(c.market)+' '+c.frame:'no chart linked'));
          if(!c||seen.has(c.market+':'+c.frame))continue;
          rows.push(c);seen.add(c.market+':'+c.frame);
        }
        if(m[1]==='show')return result(lines.join('\n'));
        if(candidates.some(a=>!linkedChart(a))||rows.length>4)return result('Choose up to four linked goals before opening charts.\n'+lines.join('\n'));
        if(m[1]==='prep'){
          const bundle=preparation(rows.map(c=>c.market+' '+c.frame).join(' and '));
          if(bundle.do!=='chartBundle')return result('Unable to prepare this selection.');
          return {steps:bundle.steps};
        }
        return {steps:[rows.length===1?{do:'chart',...rows[0]}:{do:'charts',market:rows[0].market,list:rows.map(c=>({k:c.market,tf:c.frame}))}]};
      }
      if(q==='weekly target dashboard'){
        return result(targets.map(a=>a.i+'. '+a.g+' — '+weekCount(a,monday)+'/'+targetOf(a)+' days').join('\n')||'No weekly targets set.');
      }
      if(q==='which weekly targets need attention'){
        const urgent=targets.filter(a=>targetOf(a)-weekCount(a,monday)>monday+6-d);
        return result(urgent.map(a=>a.i+'. '+a.g+' — '+(a.days.includes(d)||targetOf(a)-weekCount(a,monday)>monday+7-d?'too few days left':'today needed')).join('\n')||'No weekly target requires action today.');
      }
      if((m=/^aim for (\d+) days? a week on this goal$/.exec(q))||
        ['remove its weekly target','how many days do i still need','can i skip today on this goal','show its weekly history','when should i work on it','did i meet my target last week','what if i work on it today'].includes(q)){
        const a=goalFocus&&numberedGoals.find(r=>r.g===goalFocus.name);
        if(!a)return result('Choose a goal first. Try “discuss goal 1”.');
        goalFocus.at=now();
        if(m){
          const n=Number(m[1]);if(n<1||n>7)return result('Choose 1 to 7 days a week.');
          if(!x.goals.includes(a.r))x.goals.push(a.r);
          a.r.weekly=n;return write(a.g+' — weekly target '+n+' day'+(n===1?'':'s')+'. Weeks start on Monday.');
        }
        const target=targetOf(a);
        if(!target)return result('No target set. Try “aim for 3 days a week on this goal”.');
        if(q==='remove its weekly target'){delete a.r.weekly;return write('Weekly target removed. Effort history retained.');}
        const logged=weekCount(a,monday),todayLogged=a.days.includes(d),remaining=Math.max(0,target-logged);
        const later=monday+6-d,available=later+(todayLogged?0:1);
        if(q==='how many days do i still need')return result(a.g+' — '+remaining+' more day'+(remaining===1?'':'s')+' needed by '+date(monday+6)+'. Available days — '+available+'.');
        if(q==='can i skip today on this goal')return result(todayLogged?'Today is already recorded.':remaining>available?'Too few days left even including today.':remaining>later?'Today is needed to reach your target.':'You can skip today and still have '+(later-remaining)+' spare days.');
        if(q==='what if i work on it today')return result((todayLogged?'Already logged.':'Preview only.')+' This week would stand at '+(logged+(todayLogged?0:1))+'/'+target+' days.');
        if(q==='did i meet my target last week'){
          const n=weekCount(a,monday-7);
          return result('Against your current target — '+n+'/'+target+' days last week. '+(n>=target?'Met.':'Not enough logged days.'));
        }
        if(q==='show its weekly history'){
          const rows=[];
          for(let start=monday-7;start>=d-29;start-=7)rows.push(date(start)+' to '+date(start+6)+' — '+weekCount(a,start)+'/'+target);
          return result('Complete weeks against the current target\n'+rows.join('\n'));
        }
        if(!remaining)return result('This week’s target is already met.');
        if(remaining>available)return result('Short by '+(remaining-available)+' days even if every available day is logged.');
        const dates=Array.from({length:remaining},(_,i)=>date(d+(todayLogged?1:0)+Math.floor(i*available/remaining)));
        return result('Suggested dates, no tasks created — '+dates.join(', '));
      }
      // Dated corrections are scoped to the current discussion. Validate the entire request before saving.
      if((m=/^(record effort on|remove effort on|move effort from|did i work on it on|show effort from) (.+)$/.exec(q))||
          ['show its effort calendar','which weekdays do i work on it','what is my usual gap between sessions','how often do i restart this goal','compare weekdays and weekends for this goal'].includes(q)){
        const a=goalFocus&&numberedGoals.find(r=>r.g===goalFocus.name);
        if(!a)return result('Choose a goal first. Try “discuss goal 1”.');
        goalFocus.at=now();
        const logged=new Set(a.days);
        const weekdays=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
        const weekday=n=>new Date(n*86400000).getUTCDay();
        const ordered=[...logged].sort((a,b)=>a-b);
        if(m){
          const op=m[1],pair=op==='move effort from'||op==='show effort from';
          const parseDay=t=>{
            if(t==='today')return d;
            if(t==='yesterday')return d-1;
            if(!/^\d{4}-\d{2}-\d{2}$/.test(t))return null;
            const n=Date.parse(t+'T00:00:00Z')/86400000;
            return Number.isInteger(n)&&date(n)===t?n:null;
          };
          const dates=m[2].split(pair?' to ':/,\s*| and /).map(parseDay);
          if((pair&&dates.length!==2)||(!pair&&op!=='record effort on'&&dates.length!==1)||dates.some(n=>n==null||n>d||n<=d-30))
            return result('Use valid dates from the last 30 days. No records changed.');
          const [first,last]=dates;
          if(op==='did i work on it on')return result(a.g+' • '+date(first)+(logged.has(first)?' — effort recorded.':' — no entry.'));
          if(op==='show effort from'){
            if(first>last)return result('Put the earlier date first.');
            const selected=ordered.filter(n=>n>=first&&n<=last);
            return result(a.g+' • '+selected.length+' of '+(last-first+1)+' days logged. '+selected.map(date).join(', '));
          }
          if(op==='record effort on'){
            for(const n of dates)logged.add(n);
          }else{
            if(!logged.has(first))return result('No entry on '+date(first)+'. Nothing changed.');
            if(pair&&logged.has(last))return result('The destination already has an entry. Nothing changed.');
            logged.delete(first);if(pair)logged.add(last);
          }
          a.r.days=[...logged].sort((a,b)=>a-b);
          if(!x.goals.includes(a.r))x.goals.push(a.r);
          return write(a.g+' • recorded days — '+(a.r.days.map(date).join(', ')||'none'));
        }
        if(q==='show its effort calendar'){
          const lines=['Mon Tue Wed Thu Fri Sat Sun'];
          for(let start=monday-35;start<=monday;start+=7){
            if(start+6<=d-30)continue;
            lines.push(Array.from({length:7},(_,i)=>{
              const n=start+i;
              return n<=d-30||n>d?'   ':date(n).slice(-2)+(logged.has(n)?'✓':'·');
            }).join(' '));
          }
          return result(a.g+' • '+date(d-29)+' to '+date(d)+' • ✓ logged, · no entry\n'+lines.join('\n'));
        }
        if(q==='which weekdays do i work on it'){
          return result([1,2,3,4,5,6,0].map(w=>weekdays[w]+' • '+ordered.filter(n=>weekday(n)===w).length).join('\n'));
        }
        if(q==='compare weekdays and weekends for this goal'){
          const window=Array.from({length:30},(_,i)=>d-i);
          const count=weekend=>{
            const days=window.filter(n=>[0,6].includes(weekday(n))===weekend);
            return days.filter(n=>logged.has(n)).length+'/'+days.length;
          };
          return result('Days logged in 30 calendar days. Weekdays '+count(false)+' • weekends '+count(true)+'.');
        }
        const gaps=ordered.slice(1).map((n,i)=>n-ordered[i]-1).sort((a,b)=>a-b);
        if(q==='how often do i restart this goal')return result('Returns after one or more unlogged days in 30 days — '+gaps.filter(n=>n>0).length+'.');
        if(!gaps.length)return result('I need two logged days to measure a gap.');
        const mid=Math.floor(gaps.length/2);
        return result('Median unlogged days between entries — '+((gaps[mid]+gaps[Math.floor((gaps.length-1)/2)])/2)+'.');
      }
      // Milestones belong to the goal, while a daily task is an independent copy.
      const milestonesFor=r=>Array.isArray(r.milestones)?r.milestones.filter(item=>item&&clean(item.text)).slice(0,15):[];
      const isDone=item=>Number.isInteger(item.completed);
      const describeMilestone=item=>[item.text,Number.isInteger(item.due)?'due '+date(item.due):'',item.minutes?item.minutes+' min':'',!isDone(item)&&item.block?'blocked — '+item.block:''].filter(Boolean).join(' • ');
      if(['blocked milestones','milestones due this week','overdue milestones','milestone deadline conflicts'].includes(q)){
        const hits=[];
        for(const a of numberedGoals){
          milestonesFor(a.r).forEach((item,i)=>{
            if(isDone(item))return;
            const keep=q==='blocked milestones'?item.block:q==='milestones due this week'?item.due>=d&&item.due<=monday+6:q==='overdue milestones'?item.due<d:a.r.due!=null&&item.due>a.r.due;
            if(keep)hits.push({due:item.due??Infinity,text:a.g+' • '+(i+1)+'. '+describeMilestone(item)});
          });
        }
        return result(hits.sort((a,b)=>a.due-b.due).map(a=>a.text).join('\n')||'No matching milestones.');
      }
      if(q==='milestone dashboard'){
        const lines=[];
        for(const a of numberedGoals){
          const rows=milestonesFor(a.r);
          if(rows.length)lines.push(a.i+'. '+a.g+' — '+rows.filter(isDone).length+'/'+rows.length+' complete');
        }
        return result(lines.join('\n')||'No milestones yet.');
      }
      if(/^(?:(?:add|edit|move|remove|finish|reopen|plan|block|unblock|estimate|schedule|unschedule) milestone\b|show milestones$|next milestone$|plan next milestone$|milestone progress$|milestone workload$)/.test(q)){
        const a=goalFocus&&numberedGoals.find(r=>r.g===goalFocus.name);
        if(!a)return result('Choose a goal first. Try “discuss goal 1”.');
        goalFocus.at=now();
        const rows=milestonesFor(a.r);
        const list=()=>a.g+'\n'+numbered(rows,item=>(isDone(item)?'✓ ':'○ ')+describeMilestone(item)+(isDone(item)?' • '+date(item.completed):''));
        const commit=(checkDates=false)=>{
          a.r.milestones=rows;
          if(!x.goals.includes(a.r))x.goals.push(a.r);
          return write(list()+(checkDates?goalAdvice(a.r).conflict:''));
        };
        if(q==='show milestones')return result(list());
        if(q==='milestone workload'){
          const open=rows.filter(item=>!isDone(item));
          const total=items=>items.reduce((sum,item)=>sum+(item.minutes||0),0);
          return result('Ready — '+total(open.filter(item=>!item.block))+' min. Blocked — '+total(open.filter(item=>item.block))+' min. Unestimated — '+open.filter(item=>!item.minutes).length+'.');
        }
        if((m=/^block milestone (\d+) because (.+)$/i.exec(raw))){
          const item=rows[m[1]-1];if(!item)return bad();
          if(isDone(item))return result('Reopen this milestone first.');
          if(!clean(m[2]))return tooLong();
          item.block=m[2];return commit();
        }
        if((m=/^(unblock|unschedule) milestone (\d+)$/.exec(q))){
          const item=rows[m[2]-1];if(!item)return bad();
          if(m[1]==='unblock')delete item.block;else delete item.due;
          return commit();
        }
        if((m=/^estimate milestone (\d+) at (\d+) minutes?$/.exec(q))){
          const item=rows[m[1]-1];if(!item)return bad();
          if(+m[2]<1||+m[2]>1440)return result('Choose 1 to 1440 minutes.');
          item.minutes=+m[2];return commit();
        }
        if((m=/^schedule milestone (\d+) for (.+)$/.exec(q))){
          const item=rows[m[1]-1];if(!item)return bad();
          const due=m[2]==='today'?d:m[2]==='tomorrow'?d+1:Date.parse(m[2]+'T00:00:00Z')/86400000;
          if(!Number.isInteger(due)||(!['today','tomorrow'].includes(m[2])&&date(due)!==m[2]))return result('Choose today, tomorrow or a valid YYYY-MM-DD date.');
          if(isDone(item))return result('Reopen this milestone first.');
          item.due=due;return commit(true);
        }
        if(q==='milestone progress'){
          if(!rows.length)return result('No milestones yet.');
          const done=rows.filter(isDone).length;
          return result(a.g+' — '+done+' of '+rows.length+' complete ('+Math.round(100*done/rows.length)+'%).');
        }
        if(q==='next milestone'||q==='plan next milestone'||(m=/^plan milestone (\d+)$/.exec(q))){
          const i=q.startsWith('plan milestone ')?Number(m[1])-1:rows.findIndex(item=>!isDone(item)&&!item.block);
          if(!rows[i])return q.startsWith('plan milestone ')?bad():result(rows.some(item=>!isDone(item))?'All pending milestones are blocked.':rows.length?'All milestones finished.':'No milestones yet.');
          const item=rows[i];
          if(q==='next milestone')return result((i+1)+'. '+describeMilestone(item));
          if(item.block)return result('Blocked — '+item.block);
          if(isDone(item))return result('That milestone is already finished.');
          const plan=x.plan.filter(t=>t.day===d);
          if(plan.some(t=>same(t.text,item.text)))return result('Already planned.');
          if(plan.length>=10)return result('Today’s list is full.');
          x.plan.push({day:d,text:item.text,...(item.minutes?{minutes:item.minutes}:{})});return write('Planned for today — '+item.text);
        }
        if((m=/^add milestone[: ]+(.+)$/i.exec(raw))){
          if(!clean(m[1]))return tooLong();
          if(rows.length>=15)return result('This goal already has 15 milestones.');
          if(rows.some(r=>same(r.text,m[1])))return result('That milestone already exists.');
          rows.push({text:m[1]});return commit();
        }
        if((m=/^edit milestone (\d+) (.+)$/i.exec(raw))){
          const item=rows[m[1]-1];if(!item)return bad();
          if(!clean(m[2]))return tooLong();
          if(rows.some(r=>r!==item&&same(r.text,m[2])))return result('That milestone already exists.');
          item.text=m[2];return commit();
        }
        if((m=/^move milestone (\d+) to position (\d+)$/.exec(q))){
          const i=m[1]-1,j=m[2]-1;if(!rows[i]||!rows[j])return bad();
          rows.splice(j,0,rows.splice(i,1)[0]);return commit();
        }
        if((m=/^(remove|finish|reopen) milestone (\d+)$/.exec(q))){
          const item=rows[m[2]-1];if(!item)return bad();
          if(m[1]==='remove')rows.splice(m[2]-1,1);
          else if(m[1]==='reopen')delete item.completed;
          else if(!isDone(item)){item.completed=d;delete item.block;}
          return commit();
        }
        return result('Try “add milestone Write the outline” or “show milestones”.');
      }
      if((m=/^(link|unlink) (this goal|milestone (\d+))(?: to library topic (.+)| from my library)$/i.exec(raw))){
        const a=goalFocus&&numberedGoals.find(r=>r.g===goalFocus.name);
        if(!a)return result('Choose a goal first. Try “discuss goal 1”.');
        const target=m[3]?milestonesFor(a.r)[Number(m[3])-1]:a.r;
        if(!target)return bad();
        const link=m[1].toLowerCase()==='link';
        if(link!==!!m[4])return result('Specify a Library topic to link or use “unlink this goal from my Library”.');
        if(link){
          if(m[3]&&isDone(target))return result('Reopen this milestone first.');
          if(!validReadingTopic(m[4]))return result('Choose a searchable topic up to 90 characters and 16 keywords.');
          target.reading=m[4];
        }else delete target.reading;
        if(!x.goals.includes(a.r))x.goals.push(a.r);
        v.personal=x;
        if(!storeLessons(v))return result('I couldn’t save that change on this device.');
        goalFocus={name:a.g,at:now()};
        return {...result((link?'Linked reading for ':'Removed reading for ')+target.text+'.'),reading:goalReading(a.r)};
      }
      if(q==='leave goal discussion'){goalFocus=null;return result('Goal discussion cleared. Saved goals stay unchanged.');}
      if(q==='which goal are we discussing'||q==='discuss the next goal'||q==='discuss the previous goal'||
         q==='what is its next step'||q==='when is it due'||q==='how consistent have i been with it'||q==='what changed for this goal'||
         q==='which days did i miss on this goal'||q==='how long is my best streak for it'){
        const a=goalFocus&&numberedGoals.find(r=>r.g===goalFocus.name);
        if(!a)return result('Choose a goal first. Try “discuss goal 1”.');
        if(q.startsWith('discuss the ')){
          const next=numberedGoals[a.i-1+(q.includes('next')?1:-1)];
          return next?selectGoal(next):result('No more goals in that direction. Still discussing '+a.g+'.');
        }
        goalFocus.at=now();
        if(q==='which goal are we discussing')return result('Goal '+a.i+' — '+a.g);
        if(q==='what is its next step'){
          const advice=goalAdvice(a.r);
          const next=advice.fallback?'Next available milestone: '+describeMilestone(advice.fallback):advice.blocked?'All remaining milestones are blocked.':'No next step saved.';
          return {...result(a.g+' — '+(advice.issue?advice.issue+'\n':'')+(advice.next||next)),reading:goalReading(a.r)};
        }
        if(q==='when is it due')return result(a.g+' — '+(a.r.due!=null?date(a.r.due):'No deadline saved.'));
        const logged=new Set(a.days);
        const week=Array.from({length:7},(_,i)=>d-6+i);
        const gaps=week.filter(n=>!logged.has(n));
        const count=7-gaps.length;
        if(q==='how consistent have i been with it')return result(a.g+' — effort logged on '+count+' of the last 7 calendar days ('+Math.round(count*100/7)+'%).');
        if(q==='which days did i miss on this goal')return result(gaps.length?'No effort logged for '+a.g+' on '+gaps.map(date).join(', ')+'.':'All seven days have entries.');
        if(q==='what changed for this goal'){
          const prior=week.filter(n=>logged.has(n-7)).length;
          return result(a.g+' — previous seven days '+prior+', latest seven '+count+'. Change in logged days — '+(count>prior?'+':'')+(count-prior)+'.');
        }
        let run=0,best=0,end=d;
        for(let n=d-29;n<=d;n++){
          run=logged.has(n)?run+1:0;
          if(run>=best){best=run;end=n;}
        }
        return result(best?a.g+' — best run in 30 days: '+best+' days, '+date(end-best+1)+' through '+date(end)+'.':'No effort recorded in the last 30 days.');
      }
      if(q==='what is due next')return displayGoals(dueSoon.filter(a=>a.r.due>=d).slice(0,1));
      if(q==='which goals need a deadline')return displayGoals(numberedGoals.filter(a=>a.r.due==null));
      if(q==='which goals need a next step')return displayGoals(numberedGoals.filter(a=>!a.r.next));
      if(q==='what goals have i neglected')return displayGoals(numberedGoals.filter(a=>a.days.length&&!a.days.some(n=>n>d-7)));
      if(q==='which goals have i never started')return result('Based on the last 30 days.\n'+displayGoals(numberedGoals.filter(a=>!a.days.length)).text);
      if(q==='what goals did i work on today')return displayGoals(numberedGoals.filter(a=>a.days.includes(d)));
      if(q==='show goals by deadline')return displayGoals([...dueSoon,...numberedGoals.filter(a=>a.r.due==null)]);
      if(q==='which goal got the most attention'){
        const high=Math.max(0,...numberedGoals.map(a=>a.days.length));
        return high?displayGoals(numberedGoals.filter(a=>a.days.length===high)):result('No effort logged in 30 days.');
      }
      if((m=/^find goal (.+)$/.exec(q)))return displayGoals(numberedGoals.filter(a=>[a.g,a.r.next||''].some(s=>s.toLowerCase().includes(m[1]))));
      if((m=/^compare goals (\d+) and (\d+)$/.exec(q))){
        const a=numberedGoals[m[1]-1],b=numberedGoals[m[2]-1];if(!a||!b||a===b)return bad();
        const shared=a.days.filter(n=>b.days.includes(n)).length;
        return result(displayGoals([a,b]).text+'\nDays worked on both in the last 30 days — '+shared);
      }
      if((m=/^(how long until|how long since i worked on|what is blocking) goal (\d+)$/.exec(q))){
        const a=numberedGoals[m[2]-1];if(!a)return bad();
        if(m[1]==='how long until'){
          const n=a.r.due-d;
          return result(a.r.due==null?'No deadline saved.':n===0?'Due today.':Math.abs(n)+' day'+(Math.abs(n)===1?'':'s')+(n<0?' overdue.':' left.'));
        }
        if(m[1]==='what is blocking'){
          const gaps=[!a.r.next&&'no next step',a.r.due==null&&'no deadline',a.r.due<d&&'past deadline',!a.days.length&&'no effort logged in 30 days'].filter(Boolean);
          return result(gaps.length?'Planning gaps — '+gaps.join(', '):'No planning gaps visible. I can’t infer other blockers.');
        }
        return result(a.days.length?'Days since last recorded effort — '+(d-Math.max(...a.days)):'No effort logged in 30 days.');
      }
      if((m=/^move goal (\d+) to position (\d+)$/.exec(q))){
        const i=m[1]-1,j=m[2]-1;if(!v.goals[i]||!v.goals[j])return bad();
        v.goals.splice(j,0,v.goals.splice(i,1)[0]);return write(numbered(v.goals,goalLine));
      }
      if((m=/^extend goal (\d+) by (\d+) days?$/.exec(q))){
        const a=numberedGoals[m[1]-1],delta=Number(m[2]);if(!a)return bad();
        if(a.r.due==null)return result('Set a deadline first.');
        if(delta<1||delta>365||a.r.due+delta>2932896)return result('Choose 1 to 365 days within the supported calendar.');
        a.r.due+=delta;return write(goalLine(a.g));
      }
      if((m=/^plan the next step for goal (\d+)$/.exec(q))){
        const a=numberedGoals[m[1]-1];if(!a)return bad();
        const advice=goalAdvice(a.r);
        if(advice.issue)return result(advice.issue+'. Review the next available milestone before planning.');
        if(!a.r.next)return result('Add a next step first.');
        const tasks=x.plan.filter(r=>r.day===d);
        if(tasks.some(r=>same(r.text,a.r.next)))return result('Already planned.');
        if(tasks.length>=10)return result('Today’s list is full.');
        x.plan.push({day:d,text:a.r.next});return write('Added to today’s plan — '+a.r.next);
      }
      if(q==='goal dashboard')return result(numbered(v.goals,goalLine));
      if(q==='which deadlines overlap'){
        const dates=new Map();
        for(const a of dueSoon){
          if(a.r.due<d)continue;
          if(!dates.has(a.r.due))dates.set(a.r.due,[]);
          dates.get(a.r.due).push(a.i+'. '+a.g);
        }
        const lines=[...dates].filter(([,goals])=>goals.length>1).map(([n,goals])=>date(n)+' • '+goals.join(' / '));
        return result(lines.join('\n')||'No overlapping deadlines from today onward.');
      }
      if(q==='overdue goals')return displayGoals(numberedGoals.filter(a=>a.r.due<d));
      if(q==='goals due today')return displayGoals(numberedGoals.filter(a=>a.r.due===d));
      if(q==='completed goals')return result(numbered(x.finished,r=>r.text+' · '+date(r.day)));
      if(q==='clear completed goals'){x.finished=[];return write('Completed history cleared.');}
      if((m=/^reopen goal (\d+)$/.exec(q))){
        const r=x.finished[m[1]-1];if(!r)return bad();
        if(v.goals.length>=10||v.goals.some(g=>same(g,r.text)))return result('Goal already open or list full.');
        v.goals.push(r.text);
        const restored=milestonesFor(r);
        if(restored.length)x.goals.push({text:r.text,days:[],milestones:restored});
        x.finished.splice(m[1]-1,1);return write('Reopened — '+r.text);
      }
      let edit=raw.replace(/[?!.]+$/,'');
      const relative=/^(its next step is|this goal is due|rename this goal to) (.+)$/i.exec(edit);
      const effort=/^(?:i )?(worked on|undo progress for) (?:this goal|it)(?: today)?$/.exec(q);
      if(relative||effort){
        const selected=goalFocus&&numberedGoals.find(a=>a.g===goalFocus.name);
        if(!selected)return result('Choose a goal first. Try “discuss goal 1”.');
        if(effort)edit=effort[1]+' goal '+selected.i;
        else{
          const op={'its next step is':'next step for','this goal is due':'set deadline for','rename this goal to':'rename'}[relative[1].toLowerCase()];
          let value=relative[2];
          if(op==='set deadline for'&&/^(today|tomorrow)$/i.test(value))value=date(d+(value.toLowerCase()==='today'?0:1));
          edit=op+' goal '+selected.i+' '+value;
        }
      }
      if((m=/^(rename|next step for|set deadline for|clear deadline for|clear next step for|worked on|undo progress for|progress for|streak for|complete|remove|forget) goal (\d+)(?: (.+))?$/i.exec(edit))){
        const op=m[1].toLowerCase(),i=m[2]-1,g=v.goals[i],value=m[3];if(!g)return bad();
        const r=info(g);
        if(op==='progress for')return result(g+' • '+(progress(r).map(date).join(', ')||'No days logged.'));
        if(op==='streak for')return result(g+' • '+streak(r.days)+' consecutive day'+(streak(r.days)===1?'':'s')+' through today (30-day window).');
        if(['rename','next step for','set deadline for'].includes(op)&&!clean(value))return tooLong();
        if(value&&!['rename','next step for','set deadline for'].includes(op))return result('Use just the goal number.');
        x.goals=x.goals.filter(a=>a.text!==g);
        if(['complete','remove','forget'].includes(op)){
          v.goals.splice(i,1);
          if(op==='complete'){x.finished.push({day:d,text:g,milestones:milestonesFor(r).map(({reading,...item})=>item)});x.finished=x.finished.slice(-20);}
          return write((op==='complete'?'Completed':'Removed')+' — '+g);
        }
        if(op==='rename'){
          if(v.goals.some(a=>same(a,value)))return result('Goal already exists.');
          r.text=v.goals[i]=value;
        }
        if(op==='next step for')r.next=value;
        if(op==='clear next step for')delete r.next;
        if(op==='set deadline for'){
          const n=Date.parse(value+'T00:00:00Z')/86400000;
          if(!/^\d{4}-\d{2}-\d{2}$/.test(value)||!Number.isInteger(n)||date(n)!==value)return result('Use a valid YYYY-MM-DD date.');
          r.due=n;
        }
        if(op==='clear deadline for')delete r.due;
        r.days=progress(r).filter(n=>op!=='undo progress for'||n!==d);
        if(op==='worked on'&&!r.days.includes(d))r.days.push(d);
        x.goals.push(r);
        const summary=goalLine(r.text)+(op==='set deadline for'?goalAdvice(r).conflict:'');
        if(relative||effort){
          v.personal=x;
          if(!storeLessons(v))return result('I couldn’t save that change on this device.');
          goalFocus={name:r.text,at:now()};
          return result(summary);
        }
        return write(summary);
      }
      const today=x.plan.filter(r=>r.day===d),yesterday=x.plan.filter(r=>r.day===d-1);
      const checklist=rows=>numbered(rows,r=>(r.done?'✓ ':'○ ')+r.text);
      if((m=/^plan today[: ]+(.+)$/i.exec(raw))){
        if(!clean(m[1]))return tooLong();
        if(today.some(r=>same(r.text,m[1])))return result('Already planned.');
        if(today.length>=10)return result('Today’s list is full.');
        x.plan.push({day:d,text:m[1]});return write('Added to today’s plan.');
      }
      // Batch 002. Estimates belong to a specific day's task, never to its title.
      const minutesFor=r=>Number.isInteger(r.minutes)&&r.minutes>=1&&r.minutes<=1440?r.minutes:0;
      const pending=today.filter(r=>!r.done);
      const taskRows=rows=>rows.map(r=>(today.indexOf(r)+1)+'. '+r.text+' — '+(minutesFor(r)?r.minutes+' min':'unestimated')).join('\n')||'No matching tasks.';
      if((m=/^estimate task (\d+) at (\d+) minutes?$/.exec(q))){
        const task=today[m[1]-1];if(!task)return bad();
        if(+m[2]<1||+m[2]>1440)return result('Use an estimate from 1 to 1440 minutes.');
        task.minutes=+m[2];return write(taskRows([task]));
      }
      if((m=/^clear estimate for task (\d+)$/.exec(q))){
        const task=today[m[1]-1];if(!task)return bad();
        delete task.minutes;return write(taskRows([task]));
      }
      if(q==='which tasks need estimates')return result(taskRows(pending.filter(r=>!minutesFor(r))));
      if(q==='how much work is left'){
        const missing=pending.filter(r=>!minutesFor(r)).length;
        return result(pending.reduce((n,r)=>n+minutesFor(r),0)+' estimated minutes left. Tasks without estimates — '+missing+'.');
      }
      if(q==='shortest task first')return result(taskRows([...pending].sort((a,b)=>(minutesFor(a)||Infinity)-(minutesFor(b)||Infinity))));
      if((m=/^which tasks fit in (\d+) minutes?$/.exec(q)))return result(taskRows(pending.filter(r=>minutesFor(r)&&r.minutes<=+m[1])));
      if((m=/^plan a (\d+) minute block$/.exec(q))){
        const budget=+m[1];
        if(budget<1||budget>1440)return result('Choose a block from 1 to 1440 minutes.');
        // Greatest filled duration, with earlier checklist items preferred on ties.
        const timed=pending.filter(minutesFor).slice(0,10);
        let best=[],used=0;
        function choose(i,total,items){
          if(total>budget)return;
          if(total>used){best=items;used=total;}
          if(i===timed.length||used===budget)return;
          choose(i+1,total+minutesFor(timed[i]),[...items,timed[i]]);
          choose(i+1,total,items);
        }
        choose(0,0,[]);
        return result(taskRows(best)+'\n'+used+' min planned, '+(budget-used)+' min free. Unestimated tasks excluded.');
      }
      if((m=/^can i finish by ([01]?\d|2[0-3]):([0-5]\d)$/.exec(q))){
        const stop=new Date(now());stop.setHours(+m[1],+m[2],0,0);
        if(stop<=now())return result('That time has passed today.');
        if(pending.some(r=>!minutesFor(r)))return result('Estimate the remaining tasks first.');
        const spare=Math.floor((stop-now())/60000)-pending.reduce((n,r)=>n+minutesFor(r),0);
        return result(spare>=0?'At your estimates, '+spare+' minutes to spare.':'At your estimates, short by '+(-spare)+' minutes.');
      }
      // Only explicitly recorded totals on completed tasks are evidence for comparisons.
      const measured=r=>r.done&&Number.isInteger(r.elapsed)&&r.elapsed>0&&r.elapsed<=1440;
      const signed=n=>n>0?'+'+n:String(n);
      const measuredRows=x.plan.filter(measured);
      if((m=/^task (\d+) took (\d+) minutes?$/.exec(q))){
        const r=today[m[1]-1],n=+m[2];
        if(!r)return bad();
        if(!r.done)return result('Finish this task before logging its total time.');
        if(n<1||n>1440)return result('Use a duration from 1 to 1440 minutes.');
        r.elapsed=n;
        return write(r.text+' — '+n+' min recorded.'+(minutesFor(r)?' Difference from estimate — '+signed(n-r.minutes)+' min.':''));
      }
      if((m=/^forget actual time for task (\d+)$/.exec(q))){
        const r=today[m[1]-1];if(!r)return bad();
        delete r.elapsed;return write('Recorded duration removed. Completion and estimate preserved.');
      }
      if(q==='which finished tasks need times'){
        return result(taskRows(today.filter(r=>r.done&&!measured(r))));
      }
      if(q==='where did my time go'){
        const timed=measuredRows.filter(r=>r.day===d).sort((a,b)=>b.elapsed-a.elapsed);
        const total=timed.reduce((n,r)=>n+r.elapsed,0);
        return result(['Today — '+total+' recorded minutes.',...timed.map(r=>(today.indexOf(r)+1)+'. '+r.text+' — '+r.elapsed+' min ('+Math.round(r.elapsed/total*100)+'%)')].join('\n'));
      }
      if(q==='how accurate are my estimates'){
        const errors=measuredRows.filter(minutesFor).map(r=>r.elapsed-r.minutes);
        if(!errors.length)return result('No completed tasks with both estimates and recorded times in the last 30 days.');
        const mean=xs=>Math.round(xs.reduce((a,b)=>a+b,0)/xs.length*10)/10;
        return result('Last 30 days • '+errors.length+' paired tasks. Actual minus estimated — '+signed(mean(errors))+' min on average. Average absolute error — '+mean(errors.map(Math.abs))+' min.');
      }
      if((m=/^suggest an estimate for task (\d+)$/.exec(q))){
        const r=today[m[1]-1];if(!r)return bad();
        const samples=measuredRows.filter(a=>a.day<d&&same(a.text,r.text)).map(a=>a.elapsed).sort((a,b)=>a-b);
        if(samples.length<2)return result('I need at least two previous days of recorded times for this task.');
        const mid=Math.floor(samples.length/2),median=Math.ceil((samples[mid]+samples[Math.floor((samples.length-1)/2)])/2);
        return result('Suggested duration — '+median+' min. Rounded-up median of '+samples.length+' earlier totals for this exact task in the last 30 days. Your estimate is unchanged.');
      }
      if(q==='show daily plan')return result(checklist(today));
      if(q==='yesterday’s plan'||q==="yesterday's plan")return result(checklist(yesterday));
      if(q==='next task')return result(today.find(r=>!r.done)?.text||'No pending tasks.');
      if(q==='daily progress')return result(today.filter(r=>r.done).length+' of '+today.length+' done today.');
      if((m=/^(finish|reopen|remove|prioritize) task (\d+)$/.exec(q))){
        const r=today[m[2]-1];if(!r)return bad();
        if(m[1]==='remove'||m[1]==='prioritize')x.plan.splice(x.plan.indexOf(r),1);
        if(m[1]==='prioritize'){const first=x.plan.findIndex(a=>a.day===d);x.plan.splice(first<0?x.plan.length:first,0,r);}
        if(m[1]==='reopen')delete r.elapsed;
        r.done=m[1]==='finish'||(m[1]==='prioritize'&&r.done);
        return write(checklist(x.plan.filter(a=>a.day===d)));
      }
      if((m=/^edit task (\d+) (.+)$/i.exec(raw))){
        const r=today[m[1]-1];if(!r)return bad();if(!clean(m[2]))return tooLong();
        if(today.some(a=>a!==r&&same(a.text,m[2])))return result('Already planned.');
        r.text=m[2];return write('Task updated.');
      }
      const copyTask=r=>({text:r.text,...(minutesFor(r)?{minutes:r.minutes}:{})});
      const templateText=()=>numbered(x.template,r=>r.text+(minutesFor(r)?' • '+r.minutes+' min':''));
      if((m=/^add to daily template[: ]+(.+)$/i.exec(raw))){
        if(!clean(m[1]))return tooLong();
        if(x.template.some(r=>same(r.text,m[1])))return result('Already in your template.');
        if(x.template.length>=10)return result('Your template is full.');
        x.template.push({text:m[1]});return write(templateText());
      }
      if((m=/^rename template item (\d+) to (.+)$/i.exec(raw))){
        const item=x.template[m[1]-1];if(!item)return bad();
        if(!clean(m[2]))return tooLong();
        if(x.template.some(r=>r!==item&&same(r.text,m[2])))return result('Already in your template.');
        item.text=m[2];return write(templateText());
      }
      if((m=/^remove template item (\d+)$/.exec(q))){
        if(!x.template[m[1]-1])return bad();
        x.template.splice(m[1]-1,1);return write(templateText());
      }
      if((m=/^move template item (\d+) to position (\d+)$/.exec(q))){
        const i=m[1]-1,j=m[2]-1;if(!x.template[i]||!x.template[j])return bad();
        x.template.splice(j,0,x.template.splice(i,1)[0]);return write(templateText());
      }
      if((m=/^budget (\d+) minutes? for template item (\d+)$/.exec(q))){
        const item=x.template[m[2]-1];if(!item)return bad();
        if(+m[1]>1440||+m[1]<1)return result('Choose 1 to 1440 minutes.');
        item.minutes=+m[1];return write(templateText());
      }
      if(q==='how long is my daily template'){
        return result(x.template.reduce((n,r)=>n+minutesFor(r),0)+' estimated minutes. Unestimated items — '+x.template.filter(r=>!minutesFor(r)).length+'.');
      }
      if(q==='preview daily template'){
        const missing=x.template.filter(r=>!today.some(a=>same(a.text,r.text)));
        const over=today.length+missing.length-10;
        return result((over>0?'Over capacity by '+over+'. ':'')+'Would add '+missing.length+' items. Existing tasks stay unchanged.\n'+numbered(missing,r=>r.text));
      }
      if((m=/^use template item (\d+)$/.exec(q))){
        const r=x.template[m[1]-1];if(!r)return bad();
        if(today.some(a=>same(a.text,r.text)))return result('Already planned.');
        if(today.length>=10)return result('Today’s list is full.');
        x.plan.push({day:d,...copyTask(r)});return write('Planned — '+r.text);
      }
      if(q==='save daily template'){
        if(!today.length)return result('Plan a task first.');
        x.template=today.map(copyTask);return write('Daily template saved.');
      }
      if(q==='show daily template')return result(templateText());
      if(q==='clear daily template'){x.template=[];return write('Template cleared.');}
      if(q==='use daily template'||q==='carry unfinished tasks'){
        const source=q.startsWith('use')?x.template:yesterday.filter(r=>!r.done);
        const add=source.filter(r=>!today.some(a=>same(a.text,r.text)));
        if(today.length+add.length>10)return result('Make room first. No tasks added.');
        x.plan.push(...add.map(r=>({day:d,...copyTask(r)})));return write('Added '+add.length+' tasks.');
      }
      if(q==='clear daily plan'){x.plan=x.plan.filter(r=>r.day!==d);return write('Today’s plan cleared.');}
      const renderLog=r=>date(r.day)+' • '+r.kind+' — '+r.text;
      if((m=/^log (win|lesson|challenge|gratitude|reflection)[: ]+(.+)$/i.exec(raw))){
        if(!clean(m[2]))return tooLong();
        const kind=m[1].toLowerCase();
        if(x.log.some(r=>r.day===d&&r.kind===kind&&same(r.text,m[2])))return result('Already logged today.');
        x.log.push({day:d,kind,text:m[2]});return write('Saved '+kind+'.');
      }
      // Keep the same entry number in filtered views and edit commands.
      const logView=(filter,page=1)=>{
        const matches=x.log.map((r,i)=>({r,n:i+1})).filter(a=>filter(a.r)).reverse();
        const pages=Math.max(1,Math.ceil(matches.length/15));
        if(page<1||page>pages)return result('Choose a page from 1 to '+pages+'.');
        const lines=matches.slice((page-1)*15,page*15).map(a=>a.n+'. '+renderLog(a.r));
        if(pages>1)lines.push('Page '+page+' of '+pages+'.');
        return result(lines.join('\n')||'None yet.');
      };
      if((m=/^show reflections(?: page (\d+))?$/.exec(q)))return logView(()=>true,Number(m[1]||1));
      if((m=/^reflections on (\d{4}-\d{2}-\d{2})(?: page (\d+))?$/.exec(q))){
        const n=Date.parse(m[1]+'T00:00:00Z')/86400000;
        if(!Number.isInteger(n)||date(n)!==m[1])return result('Use a valid calendar date.');
        if(n>d||n<=d-30)return result('Choose a date in the last 30 days.');
        return logView(r=>r.day===n,Number(m[2]||1));
      }
      if((m=/^classify reflection (\d+) as (challenge|lesson|gratitude|win|reflection)$/.exec(q))){
        const r=x.log[m[1]-1];if(!r)return bad();
        if(x.log.some(a=>a!==r&&a.day===r.day&&a.kind===m[2]&&same(a.text,r.text)))return result('Already logged in that category.');
        r.kind=m[2];return write(renderLog(r));
      }
      if((m=/^turn reflection (\d+) into (a goal|a task)$/.exec(q))){
        const r=x.log[m[1]-1];if(!r)return bad();
        if(m[2]==='a goal'){
          if(v.goals.some(g=>same(g,r.text)))return result('Already an active goal.');
          if(v.goals.length>=10)return result('Your goal list is full.');
          v.goals.push(r.text);return write('New goal — '+r.text);
        }
        if(today.some(a=>same(a.text,r.text)))return result('Already planned.');
        if(today.length>=10)return result('Today’s list is full.');
        x.plan.push({day:d,text:r.text});return write('Planned for today — '+r.text);
      }
      if(q==='which challenges keep coming back'){
        const repeated=ranked(x.log.filter(r=>r.kind==='challenge'),r=>r.text).filter(a=>a.days.size>=2);
        return result(numbered(repeated,a=>a.name+' • '+a.days.size+' days • last '+date(Math.max(...a.days))));
      }
      if((m=/^what did i learn on difficult days(?: page (\d+))?$/.exec(q))){
        const days=new Set(x.log.filter(r=>r.kind==='challenge').map(r=>r.day));
        return logView(r=>r.kind==='lesson'&&days.has(r.day),Number(m[1]||1));
      }
      if(q==='what have i not reflected on today'){
        const missing=['win','lesson','challenge','gratitude','reflection'].filter(k=>!x.log.some(r=>r.kind===k&&r.day===d));
        return result(missing.length?'No entry today for — '+missing.join(', '):'All five categories recorded today.');
      }
      if((m=/^find reflection (.+?)(?: page (\d+))?$/.exec(q)))return logView(r=>renderLog(r).toLowerCase().includes(m[1]),Number(m[2]||1));
      if((m=/^remove reflection (\d+)$/.exec(q))){
        if(!x.log[m[1]-1])return bad();x.log.splice(m[1]-1,1);return write('Reflection removed.');
      }
      if((m=/^edit reflection (\d+) (.+)$/i.exec(raw))){
        const r=x.log[m[1]-1];if(!r)return bad();if(!clean(m[2]))return tooLong();
        if(x.log.some(a=>a!==r&&a.day===r.day&&a.kind===r.kind&&same(a.text,m[2])))return result('Already logged today.');
        r.text=m[2];return write('Reflection updated.');
      }
      if(q==='clear reflections'){x.log=[];return write('Reflections cleared.');}
      if((m=/^daily reflection(?: page (\d+))?$/.exec(q)))return logView(r=>r.day===d,Number(m[1]||1));
      if((m=/^when i (.+?), remind me to (.+)$/i.exec(raw))){
        if(!clean(m[1])||!clean(m[2]))return tooLong();
        const existing=x.rules.find(r=>same(r.text,m[1]));
        if(existing){if(existing.action!==m[2])delete existing.ratings;existing.action=m[2];return write('Response updated.');}
        if(x.rules.length>=20)return result('Remove one response first.');
        x.rules.push({text:m[1],action:m[2]});return write('I’ll use this when you log that exact mistake.');
      }
      if((m=/^(pause|resume) response (\d+)$/.exec(q))){
        const rule=x.rules[m[2]-1];if(!rule)return bad();
        rule.paused=m[1]==='pause';return write((rule.paused?'Paused':'Resumed')+' — '+rule.text);
      }
      if(q==='show responses')return result(numbered(x.rules,r=>(r.paused?'[paused] ':'')+r.text+' → '+r.action));
      if((m=/^practice response (\d+)$/.exec(q))){
        const rule=x.rules[m[1]-1];if(!rule)return bad();
        return result('Practice only. When you notice “'+rule.text+'”, your reminder is “'+rule.action+'”. No mistake recorded.');
      }
      if((m=/^plan response (\d+)$/.exec(q))){
        const rule=x.rules[m[1]-1];if(!rule)return bad();
        if(today.some(a=>same(a.text,rule.action)))return result('Already planned.');
        if(today.length>=10)return result('Today’s list is full.');
        x.plan.push({day:d,text:rule.action});return write('Planned — '+rule.action);
      }
      if((m=/^response (\d+) (helped|did not help)$/.exec(q))){
        const rule=x.rules[m[1]-1];if(!rule)return bad();
        rule.ratings=(Array.isArray(rule.ratings)?rule.ratings:[]).filter(a=>a&&recent(a.day)&&a.day!==d);
        rule.ratings.push({day:d,helped:m[2]==='helped'});
        return write('Feedback saved for '+date(d)+'. One rating per response per day.');
      }
      if(q==='which responses helped'){
        return result(numbered(x.rules,r=>{
          const votes=(Array.isArray(r.ratings)?r.ratings:[]).filter(a=>a&&recent(a.day)&&typeof a.helped==='boolean');
          return r.text+' — '+(votes.length?votes.filter(a=>a.helped).length+' of '+votes.length+' rated days helpful':'no ratings in 30 days');
        }));
      }
      if((m=/^forget feedback for response (\d+)$/.exec(q))){
        const rule=x.rules[m[1]-1];if(!rule)return bad();
        delete rule.ratings;return write('Feedback removed. Response preserved.');
      }
      if((m=/^review mistake (\d+)$/.exec(q))){
        const note=v.notes[m[1]-1];if(!note)return bad();
        const days=[...mistakes(v).find(a=>same(a.name,note.label)).days].sort((a,b)=>a-b);
        const rule=x.rules.find(a=>same(a.text,note.label));
        return result([note.label+' • '+days.length+' logged days in 30', 'First logged '+date(days[0])+' • latest '+date(days.at(-1)),
          'Days since latest entry — '+(d-days.at(-1)),rule?'Your response'+(rule.paused?' (paused)':'')+' — '+rule.action:'No saved response.'].join('\n'));
      }
      if(q==='compare mistake weeks'){
        const rows=mistakes(v).map(a=>{
          const n=[...a.days].filter(t=>t>d-7).length, prior=[...a.days].filter(t=>t>d-14&&t<=d-7).length;
          return {name:a.name,n,prior};
        }).filter(a=>a.n+a.prior>0).sort((a,b)=>(b.n-b.prior)-(a.n-a.prior));
        return result('Logged days, previous seven → latest seven. Missing entries do not prove improvement.\n'+numbered(rows,a=>a.name+' • '+a.prior+' → '+a.n));
      }
      if((m=/^what else happened with mistake (\d+)$/.exec(q))){
        const note=v.notes[m[1]-1];if(!note)return bad();
        const days=mistakes(v).find(a=>same(a.name,note.label)).days;
        const peers=mistakes(v).filter(a=>!same(a.name,note.label)).map(a=>({name:a.name,days:[...a.days].filter(t=>days.has(t))})).filter(a=>a.days.length);
        return result('Other labels logged on the same days as “'+note.label+'”.\n'+numbered(peers,a=>a.name+' • '+a.days.map(date).join(', ')));
      }
      if((m=/^merge mistake (\d+) into (\d+)$/.exec(q))){
        const a=v.notes[m[1]-1],b=v.notes[m[2]-1];if(!a||!b||same(a.label,b.label))return bad();
        const source=a.label,target=b.label;
        const occupied=new Set(v.notes.filter(n=>same(n.label,target)).map(n=>n.day));
        v.notes=v.notes.filter(n=>!same(n.label,source)||!occupied.has(n.day));
        for(const n of v.notes)if(same(n.label,source)){n.label=target;delete n.muted;delete n.reading;}
        return write('Merged all logged “'+source+'” days into “'+target+'”. Same-day duplicates counted once. Saved responses unchanged.');
      }
      if((m=/^remove response (\d+)$/.exec(q))){
        if(!x.rules[m[1]-1])return bad();x.rules.splice(m[1]-1,1);return write('Response removed.');
      }
      if(q==='clear responses'){x.rules=[];return write('Responses cleared.');}
      if((m=/^mistake history(?: page (\d+))?$/.exec(q))){
        const page=Number(m[1]||1),pages=Math.max(1,Math.ceil(v.notes.length/20));
        if(page<1||page>pages)return result('Choose a page from 1 to '+pages+'.');
        const start=(page-1)*20;
        const lines=v.notes.slice(start,start+20).map((r,i)=>(start+i+1)+'. '+date(r.day)+' • '+r.label);
        if(pages>1)lines.push('Page '+page+' of '+pages+'.');
        return result(lines.join('\n')||'None yet.');
      }
      if((m=/^remove mistake (\d+)$/.exec(q))){
        if(!v.notes[m[1]-1])return bad();v.notes.splice(m[1]-1,1);return write('Mistake removed.');
      }
      if((m=/^correct mistake (\d+) (.+)$/i.exec(raw))){
        const r=v.notes[m[1]-1];if(!r)return bad();if(!clean(m[2]))return tooLong();
        if(v.notes.some(a=>a.day===r.day&&a!==r&&same(a.label,m[2])))return result('Already logged that day.');
        if(!same(r.label,m[2])){delete r.muted;delete r.reading;}r.label=m[2];return write('Mistake corrected.');
      }
      if((m=/^(enable|disable) chart goal check-ins$/.exec(q))){
        goalTip=null;p.goalTips=m[1]==='enable';
        return write(p.goalTips?'Chart goal check-ins enabled while learning is active.':'Chart goal check-ins disabled.');
      }
      if(q==='skip chart goal check-ins today'){
        goalTip=null;p.skipGoalTips=d;
        return write('Chart goal check-ins skipped for today.');
      }
      const visitReview=/^review check-in (runs|weekday coverage|progress gaps|off-chart logs) for goal (\d+)$/.exec(q);
      if(visitReview||q==='review chart check-in'||q==='dismiss chart check-in'||q==='review check-in coverage'||(m=/^preview check-in (progress|contrast|weekday progress|resumption|longest break|alongside (.+)) for goal (\d+)$/.exec(q))){
        const tip=goalTip,names=currentVisitGoals(v,tip);
        const report=text=>({private:true,text});
        if(!names.length){goalTip=null;return report('No current chart check-in.');}
        if(q==='dismiss chart check-in'){goalTip=null;return report('Chart check-in dismissed. No progress logged.');}
        const choices=numberedGoals.filter(g=>names.includes(g.g));
        if(q==='review chart check-in'){
          const lines=choices.slice().sort((a,b)=>(a.r.due??Infinity)-(b.r.due??Infinity)||a.i-b.i).map(g=>{
            const last=g.days.length?date(Math.max(...g.days)):'none in 30 days';
            return 'Goal '+g.i+' • last progress '+last+(g.r.due!=null?' • due '+date(g.r.due):'');
          });
          return report(lines.join('\n')+'\nOpening a chart does not log progress.');
        }
        const visits=v.charts.filter(r=>r.market===tip.market&&r.frame===tip.frame&&recent(r.day)&&r.day<d).sort((a,b)=>b.day-a.day);
        if(q==='review check-in coverage'){
          const days=new Set(visits.map(r=>r.day));
          if(!days.size)return report('No earlier chart visits recorded in the recent window.');
          return report(choices.map(g=>{
            const progress=new Set(g.days);
            const count=[...days].filter(t=>progress.has(t)).length;
            return 'Goal '+g.i+' • progress recorded on '+count+' of '+days.size+' earlier chart days';
          }).join('\n')+'\nMissing logs do not establish outcomes.');
        }
        const goal=choices.find(g=>g.i===Number(visitReview?visitReview[2]:m[3]));
        if(!goal)return report('Choose a goal from the current check-in.');
        const matches=visits.filter(r=>goal.days.includes(r.day));
        const gaps=matches.slice(1).map((older,i)=>({older,newer:matches[i],span:matches[i].day-older.day})).filter(g=>g.span>0).sort((a,b)=>b.span-a.span);
        if(visitReview){
          const prefix='Goal '+goal.i+' • ';
          if(!visits.length)return report('No earlier chart visits recorded in the recent window.');
          if(visitReview[1]==='runs'){
            let run=0,best=0;
            for(const r of visits){run=goal.days.includes(r.day)?run+1:0;best=Math.max(best,run);}
            const firstMissing=visits.findIndex(r=>!goal.days.includes(r.day));
            return report(prefix+'consecutive chart days with logs • latest '+(firstMissing<0?visits.length:firstMissing)+' • longest '+best+'. Calendar days without a visit are skipped.');
          }
          if(visitReview[1]==='weekday coverage'){
            const sameDay=visits.filter(r=>(d-r.day)%7===0);
            if(!sameDay.length)return report('No earlier visits on this weekday and chart.');
            return report(prefix+'progress logged on '+sameDay.filter(r=>goal.days.includes(r.day)).length+' of '+sameDay.length+' earlier visits on this weekday.');
          }
          if(visitReview[1]==='off-chart logs'){
            const days=goal.days.filter(t=>recent(t)&&t<d&&!visits.some(r=>r.day===t)).sort((a,b)=>b-a);
            return report(prefix+'progress dates without a matching chart record • '+(days.map(t=>date(t)).join(', ')||'none')+'. Records may be incomplete.');
          }
          if(!gaps.length)return report('Need two earlier chart days with progress logged.');
          return report(prefix+'calendar days between chart progress logs • '+gaps.map(g=>date(g.older.day)+' to '+date(g.newer.day)+' ('+g.span+')').join(', '));
        }
        let rows=matches.slice(0,3);
        if(m[1]==='resumption'){
          const i=visits.findIndex((r,i)=>visits[i+1]&&goal.days.includes(r.day)&&!goal.days.includes(visits[i+1].day));
          if(i<0)return report('No progress log immediately following an earlier chart visit without a log.');
          rows=[visits[i+1],visits[i]];
        }else if(m[1]==='longest break'){
          if(!gaps.length)return report('Need two earlier chart days with progress logged.');
          rows=[gaps[0].older,gaps[0].newer];
        }else if(m[1]==='contrast'){
          const other=visits.find(r=>!goal.days.includes(r.day));
          if(!other||!matches.length)return report('Need earlier chart dates with and without progress logged.');
          rows=[other,matches[0]].sort((a,b)=>a.day-b.day);
        }else if(m[1]==='weekday progress'){
          rows=matches.filter(r=>(d-r.day)%7===0).slice(0,3);
          if(!rows.length)return report('No previous progress dates on this weekday and chart.');
        }else if(m[2]){
          const tf=frame(m[2]);
          if(!tf||tf===tip.frame)return report('Choose a different supported interval.');
          const paired=new Map(v.charts.filter(r=>r.market===tip.market&&r.frame===tf).map(r=>[r.day,r]));
          rows=matches.filter(r=>paired.has(r.day)).slice(0,2).flatMap(r=>[r,paired.get(r.day)]);
          if(!rows.length)return report('No progress dates recorded with both intervals.');
        }
        if(!rows.length)return report('No previous progress dates recorded for this chart.');
        const plan=bindGoals(historyReplay(rows),[goal],true),request=plan.steps[0],verify=HISTORY_SOURCES.get(request);
        HISTORY_SOURCES.set(request,()=>currentVisitGoals(loadLessons(),tip).includes(goal.g)&&verify());
        return plan;
      }
      if((m=/^(enable|disable) chart mistake reminders$/.exec(q))){
        panelTips=[];chartTip=null;p.chartTips=m[1]==='enable';
        return write(p.chartTips?'Chart mistake reminders enabled while learning is active.':'Chart mistake reminders disabled.');
      }
      if(q==='skip chart mistake reminders today'){
        panelTips=[];chartTip=null;p.skipChartTips=d;
        return write('Chart mistake reminders skipped for today. Other reminders are unchanged.');
      }
      if(q==='show paused chart reminders'||(m=/^check chart reminders for (.+)$/.exec(q))){
        const report=text=>({private:true,text});
        if(!v.on||p.discreet||p.brief||quiet(p)||p.skipDay===d)return report('Chart reminder details are unavailable under the current learning or quiet settings.');
        const muted=v.charts.filter(r=>r.tipMuted===true&&r.day<=d&&r.day>d-7&&!v.excluded?.includes(r.market));
        if(q==='show paused chart reminders'){
          const rows=muted.sort((a,b)=>a.day-b.day).map(r=>D.called(r.market)+' '+r.frame+' • paused through '+date(r.day+6));
          return report(rows.join('\n')||'No active chart-specific reminder pauses.');
        }
        const dest=chartTarget(m[1]);
        if(!dest?.market||!dest.frame||v.excluded?.includes(dest.market))return report('Choose an eligible chart and interval.');
        if(!p.chartTips)return report('Chart mistake reminders are disabled.');
        if(p.skipChartTips===d)return report('Chart mistake reminders are skipped today.');
        const exact=r=>r.market===dest.market&&r.frame===dest.frame;
        const pause=muted.find(exact);
        if(pause)return report('Chart reminders paused through '+date(pause.day+6)+'.');
        if(v.charts.some(r=>exact(r)&&r.day===d))return report('Already recorded today. Repeat opens do not trigger another hint.');
        const count=new Set(v.charts.filter(r=>exact(r)&&r.day<d&&recent(r.day)).map(r=>r.day)).size;
        if(count<3)return report('Prior chart days • '+count+' of 3 required before checking saved responses.');
        return report(chartReminder(v,dest.market,dest.frame)?'A matching reminder is eligible on a new single chart request.':'No unique saved response meets the reminder checks.');
      }
      if((m=/^restore chart reminders for (.+)$/.exec(q))){
        const dest=chartTarget(m[1]);
        if(!dest?.market||!dest.frame||v.excluded?.includes(dest.market))return result('Choose an eligible chart and interval.');
        const muted=v.charts.filter(r=>r.market===dest.market&&r.frame===dest.frame&&r.tipMuted===true&&r.day>d-7);
        if(!muted.length)return result('No active reminder pause for this chart.');
        for(const r of muted)delete r.tipMuted;
        return write('Chart-specific reminder pause removed. Your overall settings are unchanged.');
      }
      if(['list panel reminders','dismiss panel reminders','review next panel reminder','compare panel reminder evidence','review panel reminder goals','preview shared panel reminder replay'].includes(q)||(m=/^(?:review|dismiss) reminder for panel (\d+)$/.exec(q))){
        const active=panelTips.filter(t=>{
          if(t.dismissed||t.today!==d||now()<t.at||now()-t.at>=120000)return false;
          const current=chartReminder(v,t.market,t.frame);
          return current?.rule.text===t.label&&current.rule.action===t.action&&v.charts.some(r=>r.day===d&&r.market===t.market&&r.frame===t.frame);
        });
        panelTips=active;
        if(q==='dismiss panel reminders'){
          for(const t of active)t.dismissed=true;
          if(chartTip?.panel)chartTip=null;
          panelTips=[];
          return {private:true,text:'Panel reminders closed for this comparison.'};
        }
        if(!active.length)return {private:true,text:'No current panel reminders.'};
        if(q==='list panel reminders')return {private:true,text:active.map(t=>'Panel '+t.panel+' • '+D.called(t.market)+' '+t.frame).join('\n')+'\nSay “review reminder for panel '+active[0].panel+'” to select one.'};
        if(q==='review panel reminder goals'){
          const lines=active.map(t=>{
            const ids=numberedGoals.filter(g=>{
              const link=linkedChart(g);
              return link?.market===t.market&&link.frame===t.frame;
            }).map(g=>g.i);
            return 'Panel '+t.panel+' • '+(ids.length?'linked goals '+ids.join(', '):'no linked goals');
          });
          return {private:true,text:lines.join('\n')};
        }
        if(q==='compare panel reminder evidence'||q==='preview shared panel reminder replay'){
          if(active.length<2)return {private:true,text:'At least two current panel reminders are needed.'};
          const matches=active.map(t=>chartReminder(v,t.market,t.frame));
          const shared=matches[0].shared.filter(day=>matches.every(x=>x.shared.includes(day)));
          if(q==='compare panel reminder evidence'){
            const lines=matches.map((x,i)=>'Panel '+active[i].panel+' • '+x.shared.length+' of '+x.total+' prior chart days');
            return {private:true,text:lines.join('\n')+'\nDates matching every panel reminder: '+shared.length+'. Shared dates do not establish cause.'};
          }
          if(!shared.length)return {private:true,text:'No date matched every active panel reminder.'};
          const latest=Math.max(...shared);
          const preview=historyReplay(active.map(t=>v.charts.find(r=>r.market===t.market&&r.frame===t.frame&&r.day===latest)));
          const request=preview.steps[0],verify=HISTORY_SOURCES.get(request);
          HISTORY_SOURCES.set(request,()=>{
            if(!verify())return false;
            const live=loadLessons();
            return active.every(t=>{
              if(!panelTips.includes(t)||t.dismissed||t.today!==day()||now()<t.at||now()-t.at>=120000)return false;
              const current=chartReminder(live,t.market,t.frame);
              return current?.rule.text===t.label&&current.rule.action===t.action&&current.shared.includes(latest);
            });
          });
          return preview;
        }
        const next=q==='review next panel reminder';
        const selected=next?active.find(t=>!t.reviewed):active.find(t=>t.panel===Number(m[1]));
        if(!selected)return {private:true,text:next?'All current panel reminders reviewed.':'Choose a panel from “list panel reminders”.'};
        if(q.startsWith('dismiss reminder')){
          selected.dismissed=true;
          if(chartTip===selected)chartTip=null;
          return {private:true,text:'Reminder closed for panel '+selected.panel+'.'};
        }
        chartTip=selected;selected.reviewed=true;
        return {private:true,text:'Panel '+selected.panel+' • '+selected.action};
      }
      const visitRun=/^(review chart reminder (?:visit runs|return lengths|latest sequence)|preview chart reminder (?:latest sequence|longest visit run|most intervening visits|isolated match|repeat starts|follow-up contrast))$/.test(q);
      if(visitRun||/^(dismiss chart reminder|review chart reminder spacing|preview chart reminder (?:longest run|largest gap|interval contrast .+|progress contrast for goal \d+)|review chart reminder intervals|preview chart reminder alongside .+|review chart reminder goals|preview chart reminder progress for goal \d+|compare chart reminder weeks|preview chart reminder exceptions|review chart reminder|explain chart reminder|this chart reminder helped|this chart reminder did not help|mute reminders for this chart|preview chart reminder replays|preview chart reminder contrast)$/.test(q)){
        const tip=chartTip;
        const match=tip&&tip.today===d&&now()>=tip.at&&now()-tip.at<120000&&chartReminder(v,tip.market,tip.frame);
        if(!match||match.rule.text!==tip.label||match.rule.action!==tip.action||!v.charts.some(r=>r.day===d&&r.market===tip.market&&r.frame===tip.frame)){
          chartTip=null;return result('No current chart reminder. Earlier hints expire after two minutes.');
        }
        if(q==='dismiss chart reminder'){
          tip.dismissed=true;chartTip=null;
          return {private:true,text:'Reminder dismissed. Future reminders and saved ratings are unchanged.'};
        }
        const dates=[...match.shared].sort((a,b)=>a-b);
        let runRows;
        if(visitRun){
          const hits=new Set(dates),runs=[],returns=[];
          const visits=v.charts.filter(r=>r.market===tip.market&&r.frame===tip.frame&&r.day<d&&r.day>d-30).sort((a,b)=>a.day-b.day);
          for(const [i,row] of visits.entries()){
            if(!hits.has(row.day))continue;
            const prev=runs.at(-1);
            if(prev&&prev.end===i-1)prev.end=i;
            else{
              if(prev)returns.push({start:prev.end,end:i,between:i-prev.end-1});
              runs.push({start:i,end:i});
            }
          }
          const report=text=>({private:true,text:text+'\nOnly recorded visits count. Missing logs do not establish outcomes.'});
          const latest=runs.at(-1),length=r=>r.end-r.start+1;
          const before=latest.start>0,after=latest.end+1<visits.length;
          if(q==='review chart reminder visit runs')return report('Matching visits per run, oldest first • '+runs.map(length).join(', '));
          if(q==='review chart reminder return lengths')return report(returns.length?'Intervening visits without a matching log • '+returns.map(r=>r.between).join(', '):'No separate matching runs.');
          if(q==='review chart reminder latest sequence')return report('Latest matching run • '+date(visits[latest.start].day)+' to '+date(visits[latest.end].day)+'\nPrior visit • '+(before?date(visits[latest.start-1].day):'unavailable')+'\nNext visit • '+(after?date(visits[latest.end+1].day):'unavailable'));
          let indices;
          if(q.endsWith('isolated match')){
            const isolated=runs.findLast(r=>length(r)===1&&r.start>0&&r.end+1<visits.length);
            if(!isolated)return report('Need a single matching visit with a recorded nonmatching visit on each side.');
            indices=[isolated.start-1,isolated.start,isolated.start+1];
          }else if(q.endsWith('repeat starts')){
            const repeated=runs.filter(r=>length(r)>1).slice(-2);
            if(repeated.length<2)return report('Need two separate groups of repeated matches.');
            indices=repeated.flatMap(r=>[r.start,r.start+1]);
          }else if(q.endsWith('follow-up contrast')){
            const closed=runs.filter(r=>r.end+1<visits.length);
            const single=closed.findLast(r=>length(r)===1),multiple=closed.findLast(r=>length(r)>1);
            if(!single||!multiple)return report('Need later visits after both a single match and repeated matches.');
            indices=[single,multiple].sort((a,b)=>a.end-b.end).flatMap(r=>[r.end,r.end+1]);
          }else if(q.endsWith('latest sequence')){
            indices=[latest.start,latest.end];
            if(before)indices.unshift(latest.start-1);
            if(after)indices.push(latest.end+1);
          }else if(q.endsWith('longest visit run')){
            const best=runs.reduce((a,b)=>length(a)>length(b)?a:b);
            if(length(best)<2)return report('No consecutive matching chart visits.');
            indices=[best.start,best.end];
          }else{
            if(!returns.length)return report('No intervening visits between matching runs.');
            const best=returns.reduce((a,b)=>a.between>b.between?a:b);
            indices=[best.start,best.start+1,best.end-1,best.end];
          }
          runRows=[...new Set(indices)].map(i=>visits[i]);
        }
        let start=0,longest=[0,0],gap=1;
        for(let i=1;i<dates.length;i++){
          if(dates[i]-dates[i-1]>1)start=i;
          if(i-start>=longest[1]-longest[0])longest=[start,i];
          if(dates[i]-dates[i-1]>=dates[gap]-dates[gap-1])gap=i;
        }
        if(q==='review chart reminder spacing'){
          const count=(n,unit)=>n+' '+unit+(n===1?'':'s');
          return {private:true,text:'Matching dates only. The longest consecutive run lasted '+count(longest[1]-longest[0]+1,'day')+'. The widest spacing was '+count(dates[gap]-dates[gap-1],'calendar day')+'. The last match was '+count(d-dates.at(-1),'day')+' ago. Missing logs do not establish outcomes.'};
        }
        if(q==='review chart reminder intervals'){
          const shared=new Set(match.shared),frames=new Map();
          for(const row of v.charts){
            if(row.market!==tip.market||row.frame===tip.frame||!shared.has(row.day))continue;
            if(!frames.has(row.frame))frames.set(row.frame,new Set());
            frames.get(row.frame).add(row.day);
          }
          const lines=[...frames].sort((a,b)=>b[1].size-a[1].size).map(([tf,days])=>tf+' • '+days.size+' of '+shared.size+' matching dates');
          return {private:true,text:lines.length?lines.join('\n')+'\nSame-day requests only. Their order is unknown.':'No other intervals recorded for this market on matching dates.'};
        }
        if(q==='mute reminders for this chart'){
          const record=v.charts.find(r=>r.day===d&&r.market===tip.market&&r.frame===tip.frame);
          record.tipMuted=true;
          return write('Reminders for '+D.called(tip.market)+' '+tip.frame+' paused through '+date(d+6)+'. Chart learning stays on.');
        }
        if(q.startsWith('this chart reminder')){
          if(!tip.reviewed)return result('Say “review chart reminder” before rating the saved response.');
          const rule=match.rule;
          rule.ratings=(Array.isArray(rule.ratings)?rule.ratings:[]).filter(a=>a&&recent(a.day)&&a.day!==d);
          rule.ratings.push({day:d,helped:q.endsWith(' helped')});
          return write('Response rating saved for today. No mistake was logged.');
        }
        if(q==='review chart reminder goals'){
          const lines=[];
          for(const goal of numberedGoals){
            const link=linkedChart(goal);
            if(link?.market!==tip.market||link.frame!==tip.frame)continue;
            const count=match.shared.filter(t=>goal.days.includes(t)).length;
            lines.push('Goal '+goal.i+' • progress logged on '+count+' of '+match.shared.length+' matching dates');
          }
          return {private:true,text:lines.length?lines.join('\n')+'\nShared dates do not establish cause.':'No active goals linked to this chart.'};
        }
        if(q==='compare chart reminder weeks'){
          const days=new Set(v.charts.filter(r=>r.market===tip.market&&r.frame===tip.frame).map(r=>r.day));
          const hits=new Set(match.shared);
          const window=end=>{
            const recorded=[...days].filter(t=>t<end&&t>=end-7);
            return recorded.length?recorded.filter(t=>hits.has(t)).length+' of '+recorded.length+' chart days':'no chart records';
          };
          return {private:true,text:'Last 7 full days • '+window(d)+'\nPrevious 7 full days • '+window(d-7)+'\nCounts reflect shared dates only. Missing logs cannot establish improvement.'};
        }
        if(q.startsWith('preview chart reminder')){
          const records=v.charts.filter(r=>r.market===tip.market&&r.frame===tip.frame&&r.day<d).sort((a,b)=>b.day-a.day);
          const hits=new Set(match.shared);
          let rows=records.filter(r=>hits.has(r.day)).slice(0,3);
          let goal;
          if(runRows)rows=runRows;
          else if(q.endsWith('longest run')||q.endsWith('largest gap')){
            const run=q.endsWith('longest run');
            if(run?longest[0]===longest[1]:dates[gap]-dates[gap-1]<2)return result('No qualifying pair of matching dates. No replay queued.');
            rows=(run?longest:[gap-1,gap]).map(i=>records.find(r=>r.day===dates[i]));
          }else if(q.startsWith('preview chart reminder interval contrast ')||q.startsWith('preview chart reminder progress contrast ')){
            let other;
            if(q.includes('progress contrast')){
              goal=numberedGoals[Number(q.split(' ').at(-1))-1];
              const link=linkedChart(goal);
              if(link?.market!==tip.market||link.frame!==tip.frame)return result('Choose a goal linked to the reminder chart.');
              other=new Set(goal.days);
            }else{
              const tf=frame(q.slice('preview chart reminder interval contrast '.length));
              if(!tf||tf===tip.frame)return result('Choose a different supported interval for this market.');
              other=new Set(v.charts.filter(r=>r.market===tip.market&&r.frame===tf).map(r=>r.day));
            }
            const yes=rows[0]&&other.has(rows[0].day);
            const opposite=records.find(r=>hits.has(r.day)&&other.has(r.day)!==yes);
            if(!opposite)return result('Need matching dates both with and without that record. No replay queued.');
            rows=[opposite,rows[0]];
          }else if(q.startsWith('preview chart reminder alongside ')){
            const tf=frame(q.slice('preview chart reminder alongside '.length));
            if(!tf||tf===tip.frame)return result('Choose a different supported interval for this market.');
            const other=new Map(v.charts.filter(r=>r.market===tip.market&&r.frame===tf&&hits.has(r.day)).map(r=>[r.day,r]));
            rows=records.filter(r=>other.has(r.day)).slice(0,2).flatMap(r=>[r,other.get(r.day)]);
            if(!rows.length)return result('No matching reminder dates with both intervals recorded.');
          }else if(q.startsWith('preview chart reminder progress for goal ')){
            goal=numberedGoals[Number(q.split(' ').at(-1))-1];
            const link=linkedChart(goal);
            if(link?.market!==tip.market||link.frame!==tip.frame)return result('Choose a goal linked to the reminder chart.');
            rows=records.filter(r=>hits.has(r.day)&&goal.days.includes(r.day)).slice(0,3);
            if(!rows.length)return result('No matching dates with progress recorded for that goal.');
          }else if(q.endsWith('exceptions')){
            rows=records.filter(r=>recent(r.day)&&!hits.has(r.day)).slice(0,3);
            if(!rows.length)return result('No earlier recorded days on this chart without the label. No replay queued.');
          }else if(q.endsWith('contrast')){
            const comparison=records.find(r=>!hits.has(r.day)&&r.day<rows[0].day);
            if(!comparison)return result('No earlier matching chart day without this label was recorded.');
            rows=[comparison,rows[0]];
          }
          const preview=historyReplay(rows);
          if(goal)bindGoals(preview,[goal],true);
          const request=preview.steps[0],verify=HISTORY_SOURCES.get(request);
          const stamp=data=>JSON.stringify([historyStamp(data),data.notes.map(n=>[n.day,n.label])]),original=stamp(v);
          HISTORY_SOURCES.set(request,()=>{
            const live=loadLessons(),current=chartReminder(live,tip.market,tip.frame);
            return (!tip.panel||chartTip===tip)&&!tip.dismissed&&now()>=tip.at&&now()-tip.at<120000&&day()===tip.today&&verify()&&stamp(live)===original&&current?.rule.text===tip.label&&current.rule.action===tip.action;
          });
          return preview;
        }
        if(q==='review chart reminder')tip.reviewed=true;
        if(q==='review chart reminder')return {private:true,text:'Your saved reminder • '+match.rule.action};
        const comparison=match.other>=3?'\nOther chart days • '+match.baseline+' of '+match.other:'\nToo few other recorded days for a comparison.';
        return {private:true,text:D.called(tip.market)+' '+tip.frame+' • same label on '+match.shared.length+' of '+match.total+' prior chart days\n'+match.shared.map(n=>date(n)).join(', ')+comparison+'\nShared dates do not establish cause.'};
      }
      if((m=/^(enable|disable) limit chart tips$/.exec(q))){
        p.limitTips=m[1]==='enable';p.skipLimitTips=null;
        return write(p.limitTips?'Limit chart tips enabled for full personal recaps while learning is on.':'Limit chart tips disabled.');
      }
      if(q==='skip limit chart tips today'){
        if(!p.limitTips)return result('Limit chart tips are already off.');
        p.skipLimitTips=d;
        return write('Limit chart tips skipped for today. Other recap topics are unchanged.');
      }
      if(/^(show|preview) today['’]s limit matches$/.test(q)){
        if(!v.on)return result('Resume learning to check recorded dates.');
        const matches=limitMatches(v);
        if(!matches.length)return result('No chart requested today matched three or more earlier crossing days and a majority of its prior recorded days.');
        if(q.startsWith('show'))return result('Prior dates in the 30-day log. Shared dates do not establish cause.\n'+matches.map(r=>
          D.called(r.k)+' '+r.tf+' • '+r.hits.length+' of '+r.dates.size+' prior request days • '+r.hits.map(n=>date(n)).join(', ')).join('\n'));
        if(matches.length>4)return result('More than four matches. Choose individual charts after reviewing the dates.');
        const plan=historyPreview(matches.map(({k,tf})=>({k,tf})),historyStamp(v)),request=plan.steps[0];
        const prior=HISTORY_SOURCES.get(request),stamp=JSON.stringify(v.caps);
        HISTORY_SOURCES.set(request,()=>{
          const live=loadLessons();
          return live.on&&prior()&&JSON.stringify(live.caps)===stamp;
        });
        return plan;
      }
      if((m=/^(show chart overlap with trade limits|preview charts for limit record (\d+)|preview recurring charts on limit days|compare charts for limit records (\d+) and (\d+))$/.exec(q))){
        if(!v.on)return result('Learning is paused. Resume learning to compare recorded days.');
        const limits=new Set(v.caps.filter(r=>recent(r.day)).map(r=>r.day));
        if(!limits.size)return result('No trade-count crossings recorded in the last 30 days.');
        const pairs=new Map(),known=new Set();
        for(const r of v.charts){
          if(!recent(r.day)||v.excluded?.includes(r.market))continue;
          const key=r.market+':'+r.frame;
          if(!pairs.has(key))pairs.set(key,{k:r.market,tf:r.frame,days:new Set(),hits:new Set()});
          const pair=pairs.get(key);
          pair.days.add(r.day);
          if(limits.has(r.day)){pair.hits.add(r.day);known.add(r.day);}
        }
        const rows=[...pairs.values()].filter(r=>r.hits.size).sort((a,b)=>b.hits.size-a.hits.size);
        const label=r=>D.called(r.k)+' '+r.tf;
        const caveat='Same-day requests only. Timing and cause are unknown.';
        if(m[3]){
          const a=v.caps[Number(m[3])-1]?.day,b=v.caps[Number(m[4])-1]?.day;
          if(!limits.has(a)||!limits.has(b)||a===b)return result('Choose two distinct entries from “review trade limits”.');
          if(!known.has(a)||!known.has(b))return result('Both dates need eligible chart records to compare.');
          const group=(left,right)=>rows.filter(r=>r.hits.has(a)===left&&r.hits.has(b)===right).map(label).join(', ')||'none recorded';
          return result([caveat,'Both dates • '+group(true,true),date(a)+' only • '+group(true,false),date(b)+' only • '+group(false,true)].join('\n'));
        }
        if(q==='show chart overlap with trade limits')return result([caveat,'Crossing days without eligible chart records • '+(limits.size-known.size),
          ...rows.map(r=>label(r)+' • crossing days '+r.hits.size+' of '+r.days.size+' recorded chart days')].join('\n'));
        const target=m[2]?v.caps[Number(m[2])-1]?.day:null;
        if(m[2]&&!limits.has(target))return result('Choose a number from “review trade limits”.');
        const list=rows.filter(r=>m[2]?r.hits.has(target):r.hits.size>=2).map(({k,tf})=>({k,tf}));
        if(!list.length)return result(m[2]?'No eligible chart requests recorded that day.':'No eligible chart repeated across two crossing dates.');
        if(list.length>4)return result('More than four matches. Say “show chart overlap with trade limits” and choose charts manually.');
        const plan=historyPreview(list,historyStamp(v)),request=plan.steps[0],stamp=JSON.stringify(v.caps);
        HISTORY_SOURCES.set(request,()=>{
          const live=loadLessons();
          return live.on&&day()===d&&JSON.stringify(live.caps)===stamp&&historyStamp(live)===historyStamp(v);
        });
        return plan;
      }
      if(q==='review trade limits')return result(numbered(v.caps,r=>date(r.day)+' • '+r.count+' vs '+r.limit));
      if((m=/^dismiss limit record (\d+)$/.exec(q))){
        if(!v.caps[m[1]-1])return bad();v.caps.splice(m[1]-1,1);return write('Limit record dismissed.');
      }
      if(q==='mistakes without responses')return result(numbered(mistakes(v).filter(r=>!x.rules.some(a=>same(r.name,a.text))),r=>r.name));
      if(chartPicks&&(now()<chartPicks.at||now()-chartPicks.at>=120000||/^(?:forget all learning|forget habits|show chart history|chart history for)/.test(q)))chartPicks=null;
      const picksStamp=()=>historyStamp(v);
      if((m=/^(check goal alert coverage|show unlinked alert markets|show shared goal alerts|preview goal charts (without alerts|with one alert direction))$/.exec(q))){
        const rows=numberedGoals.map(a=>({id:a.i,...linkedChart(a)}));
        const request={do:'goalAlertAudit',rows,mode:m[1],selection:m[2]};
        const stamp=data=>JSON.stringify([data.goals,personal(data).goals.map(x=>x.chart)]);
        const original=stamp(v);
        HISTORY_SOURCES.set(request,()=>stamp(loadLessons())===original);
        return {steps:[request]};
      }
      if((m=/^preview (?:(upper|lower) )?alert levels for (goal|chart record|chart pick) (\d+)(?: (.+))?$/.exec(q))){
        const index=Number(m[3])-1,goal=m[2]==='goal'?numberedGoals[index]:null;
        let target;
        if(m[2]==='goal')target=linkedChart(goal);
        else if(m[2]==='chart record')target=v.charts[index];
        else{
          if(!chartPicks||chartPicks.stamp!==picksStamp()||!chartPicks.shown.has(index))return result('Show fresh chart picks first.');
          const row=chartPicks.rows[index];target={market:row.k,frame:row.tf};
        }
        if(!target||v.excluded?.includes(target.market))return result('Choose an eligible linked goal or chart record.');
        const parsed=parsePlan('preview '+(m[1]?m[1]+' ':'')+'alert levels on '+target.market+' '+target.frame+(m[4]?' '+m[4]:''));
        const request=parsed?.[0];
        if(parsed?.length!==1||request.do!=='setupPreview'||request.action!=='alertLevels'||request.market!==target.market||request.frame!==target.frame)
          return {steps:[{do:'alertIssue',preview:true}]};
        request.historyBound=true;
        const plan={steps:[request]},stamp=picksStamp();
        if(goal)bindGoals(plan,[goal]);
        const verify=HISTORY_SOURCES.get(request);
        HISTORY_SOURCES.set(request,()=>goal?verify()&&!loadLessons().excluded?.includes(target.market):historyStamp(loadLessons())===stamp);
        return plan;
      }

      if((m=/^(show charts|preview recurring charts|preview recurring prep|show recurring mistakes) the day after chart record (\d+)$/.exec(q))){
        const base=v.charts[Number(m[2])-1];
        if(!base||v.excluded?.includes(base.market))return bad();
        const days=new Set(v.charts.filter(r=>r.market===base.market&&r.frame===base.frame&&r.day<d&&recent(r.day)).map(r=>r.day+1));
        if(!days.size)return result('No completed next-day window for this chart yet.');
        const matches=v.charts.filter(r=>days.has(r.day)&&!v.excluded?.includes(r.market));
        const heading='Calendar days after '+D.called(base.market)+' '+base.frame+' • '+new Set(matches.map(r=>r.day)).size+' of '+days.size+' days with eligible chart records. Missing logs are unknown.';
        if(m[1]==='show recurring mistakes'){
          const rows=mistakes(v).map(a=>({id:v.notes.findIndex(n=>same(n.label,a.name))+1,dates:[...a.days].filter(t=>days.has(t))})).filter(a=>a.dates.length>=2);
          return result('Next-day logs only. No cause inferred.\n'+numbered(rows,a=>'Mistake record '+a.id+' • '+a.dates.map(date).join(', ')));
        }
        const pairs=new Map();
        for(const r of matches){
          const key=r.market+':'+r.frame;
          if(!pairs.has(key))pairs.set(key,{k:r.market,tf:r.frame,dates:new Set()});
          pairs.get(key).dates.add(r.day);
        }
        const rows=[...pairs.values()].sort((a,b)=>b.dates.size-a.dates.size);
        if(m[1]==='show charts')return result(heading+'\n'+numbered(rows,a=>D.called(a.k)+' '+a.tf+' • '+[...a.dates].map(date).join(', ')));
        const list=rows.filter(a=>a.dates.size>=2).map(({k,tf})=>({k,tf}));
        if(!list.length)return result(heading+'\nNo chart repeated on two or more following days.');
        if(list.length>4)return result('More than four recurring charts. Review the dates and choose chart records manually.');
        return m[1]==='preview recurring prep'?recordedPrep(list,picksStamp()):historyPreview(list,picksStamp());
      }
      if((m=/^(enable|disable) chart follow-up recaps$/.exec(q))){
        p.followUps=m[1]==='enable';
        return write(p.followUps?'Chart follow-up tips enabled while learning is active.':'Chart follow-up tips disabled.');
      }
      if((m=/^(show chart follow-ups|preview top chart follow-up|preview chart follow-up prep)$/.exec(q))){
        const {rows,samples,sampleDays,reason}=followUps(v);
        if(m[1].startsWith('show'))chartPicks=null;
        if(reason)return result(reason);
        if(m[1].startsWith('show')){
          const heading='Recorded days after all of yesterday’s charts appeared together. Excludes charts logged today.';
          chartPicks={rows:rows.map(r=>({k:r.k,tf:r.tf,days:new Set(r.dates)})),heading,sampleDays,
            shown:new Set(rows.map((_,i)=>i)),stamp:picksStamp(),at:now()};
          return result(heading+'\n'+numbered(rows,a=>D.called(a.k)+' '+a.tf+' • '+a.dates.length+' of '+samples+' days • '+a.dates.map(date).join(', '))+
            '\nChoose by number within two minutes, for example “preview chart pick 1”.');
        }
        if(m[1]==='preview top chart follow-up'){
          if(rows[0].dates.length===rows[1]?.dates.length)return result('Several charts tie. Say “show chart follow-ups” and choose a chart.');
          return historyPreview([{k:rows[0].k,tf:rows[0].tf}],picksStamp());
        }
        if(rows.length>4)return result('More than four follow-ups. Review them and choose up to four charts.');
        return recordedPrep(rows.map(({k,tf})=>({k,tf})),picksStamp());
      }
      const picksPage=page=>{
        const {rows,heading,anchor}=chartPicks,start=(page-1)*8,pages=Math.ceil(rows.length/8);
        if(!Number.isInteger(page)||page<1||page>pages)return result('Choose a chart picks page from 1 to '+pages+'.');
        const lines=rows.slice(start,start+8).map((r,i)=>{
          chartPicks.shown.add(start+i);
          return (start+i+1)+'. '+D.called(r.k)+' '+r.tf+' • '+r.days.size+(r.days.size===1?' day':' days')+' • latest '+date(Math.max(...r.days));
        });
        return result(heading+' • last 30 days\n'+lines.join('\n')+
          (pages>1?'\nPage '+page+' of '+pages+'. Say “chart picks page 2” to change pages.':'')+
          '\nSay “open chart pick 1” within two minutes.'+(anchor?' The reference chart will be included.':''));
      };
      if((m=/^(show goals for follow-up (\d+)|link follow-up (\d+) to goal (\d+)|preview unfinished goal follow-ups|review goal (\d+) with follow-up (\d+))$/.exec(q))){
        if(!chartPicks?.sampleDays||chartPicks.stamp!==picksStamp())return result('Say “show chart follow-ups” for a fresh list.');
        const matches=(a,r)=>{const c=linkedChart(a);return c&&c.market===r.k&&c.frame===r.tf;};
        if(m[1]==='preview unfinished goal follow-ups'){
          const selected=numberedGoals.filter(a=>!a.days.includes(d)&&chartPicks.rows.some(r=>matches(a,r)));
          const list=chartPicks.rows.filter(r=>selected.some(a=>matches(a,r))).map(({k,tf})=>({k,tf}));
          if(!list.length)return result('No follow-ups linked to goals without progress today.');
          if(list.length>4)return result('More than four eligible charts. Choose up to four numbered picks.');
          return bindGoals(recordedPrep(list,chartPicks.stamp),selected,true);
        }
        const row=chartPicks.rows[Number(m[2]||m[3]||m[6])-1];
        if(!row)return bad();
        if(m[2]){
          const goals=numberedGoals.filter(a=>matches(a,row));
          return result(goals.map(a=>'Goal '+a.i+' • '+(a.days.includes(d)?'progress logged today':'no progress logged today')).join('\n')||'No linked goals for this follow-up.');
        }
        const goal=numberedGoals[Number(m[4]||m[5])-1];
        if(!goal)return bad();
        if(m[3]){
          if(linkedChart(goal))return result('Goal already has a chart. Use “replace chart for goal '+goal.i+' with '+D.called(row.k)+' '+row.tf+'”.');
          goal.r.chart={market:row.k,frame:row.tf};
          if(!x.goals.includes(goal.r))x.goals.push(goal.r);
          return write('Goal '+goal.i+' now uses '+D.called(row.k)+' '+row.tf+'. No progress logged.');
        }
        const shared=goal.days.filter(t=>row.days.has(t)),other=goal.days.filter(t=>chartPicks.sampleDays.includes(t)&&!row.days.has(t));
        return result('Goal '+goal.i+' progress on follow-up days • '+shared.length+' of '+row.days.size+
          '\nOther matching days • '+other.length+' of '+(chartPicks.sampleDays.length-row.days.size)+
          '\nShared dates • '+(shared.map(date).join(', ')||'none')+'\nChart records alone do not establish progress.');
      }
      if((m=/^(show exceptions for|show recurring mistakes for|preview replays for) follow-up (\d+)$/.exec(q))){
        if(!chartPicks?.sampleDays||chartPicks.stamp!==picksStamp())return result('Say “show chart follow-ups” for a fresh list.');
        const row=chartPicks.rows[Number(m[2])-1];
        if(!row)return bad();
        if(m[1]==='show exceptions for'){
          const other=chartPicks.sampleDays.filter(t=>!row.days.has(t)).map(t=>{
            const seen=v.charts.filter(r=>r.day===t&&!v.excluded?.includes(r.market));
            return date(t)+' • '+seen.map(r=>D.called(r.market)+' '+r.frame).join(', ');
          });
          return result(other.length?'Other charts recorded without this selection:\n'+other.join('\n'):'This selection appeared on every recorded follow-up day.');
        }
        if(m[1]==='show recurring mistakes for'){
          const labels=mistakes(v).map(a=>({id:v.notes.findIndex(n=>same(n.label,a.name))+1,dates:[...a.days].filter(t=>row.days.has(t))})).filter(a=>a.dates.length>=2);
          return result('Same-day records only. No cause inferred.\n'+numbered(labels,a=>'Mistake record '+a.id+' • '+a.dates.map(date).join(', ')));
        }
        const records=v.charts.filter(r=>r.market===row.k&&r.frame===row.tf&&row.days.has(r.day)).sort((a,b)=>b.day-a.day);
        const plan=historyReplay(records.slice(0,4)),stamp=chartPicks.stamp;
        HISTORY_SOURCES.set(plan.steps[0],()=>historyStamp(loadLessons())===stamp);
        return plan;
      }
      if(q==='cancel chart picks'){chartPicks=null;return result('Chart picks cleared.');}
      if(/^(?:(?:open|prep|explain|compare|preview|preview prep) chart picks?|chart picks page)\b/.test(q)){
        if(!chartPicks||now()<chartPicks.at||now()-chartPicks.at>=120000||chartPicks.stamp!==picksStamp()){
          chartPicks=null;return result('Show a fresh chart list before choosing numbers.');
        }
        if((m=/^chart picks page (\d+)$/.exec(q)))return picksPage(Number(m[1]));
        const pairRead=/^(compare|preview) chart picks (\d+) and (\d+) (by week|by next day|on shared dates|on separate dates|on consecutive dates|on first and last shared dates)$/.exec(q);
        if(pairRead){
          const [,verb,left,right,mode]=pairRead,ids=[Number(left)-1,Number(right)-1];
          if(!v.on||ids[0]===ids[1]||ids.some(i=>!chartPicks.shown.has(i))||mode.startsWith('by ')!==(verb==='compare'))
            return result('Choose two different displayed picks with learning enabled. Use compare for reports and preview for replays.');
          const [a,b]=ids.map(i=>chartPicks.rows[i]);
          const prior=row=>[...row.days].filter(t=>t<d).sort((x,y)=>y-x);
          const A=prior(a),B=prior(b),shared=A.filter(t=>b.days.has(t));
          if(mode==='by week'){
            const count=(days,end)=>days.filter(t=>t<end&&t>=end-7).length;
            return result('Recorded days • pick '+left+' / pick '+right+'\n'+[0,1,2,3].map(i=>{
              const end=d-i*7;
              return date(end-7)+' to '+date(end-1)+' • '+count(A,end)+' / '+count(B,end);
            }).join('\n'));
          }
          const forward=A.filter(t=>t+1<d&&b.days.has(t+1)),reverse=B.filter(t=>t+1<d&&a.days.has(t+1));
          if(mode==='by next day')return result('Consecutive calendar dates before today\n'+left+' then '+right+' • '+forward.length+'\n'+right+' then '+left+' • '+reverse.length+'\nRecords alone do not establish a cause.');
          const find=(pick,t)=>v.charts.find(r=>r.day===t&&r.market===pick.k&&r.frame===pick.tf);
          let records;
          if(mode==='on separate dates'){
            const t=A.find(n=>!b.days.has(n)),u=B.find(n=>!a.days.has(n));
            if(t!=null&&u!=null)records=[find(a,t),find(b,u)];
          }else if(mode==='on consecutive dates'){
            if(forward.length)records=[find(a,forward[0]),find(b,forward[0]+1)];
          }else{
            const days=mode==='on shared dates'?shared.slice(0,2):shared.length>=2?[shared.at(-1),shared[0]]:[];
            records=days.flatMap(t=>[find(a,t),find(b,t)]);
          }
          if(!records?.length||records.some(r=>!r))return result('Not enough earlier matching dates in this selection. No replay queued.');
          const plan=historyReplay(records),request=plan.steps[0],verify=HISTORY_SOURCES.get(request),stamp=chartPicks.stamp;
          HISTORY_SOURCES.set(request,()=>historyStamp(loadLessons())===stamp&&verify());
          return plan;
        }
        const detail=/^explain chart pick (\d+)$/.exec(q);
        const overlap=/^compare chart picks (\d+) and (\d+) by day$/.exec(q);
        if(detail||overlap){
          const ids=(detail||overlap).slice(1).map(x=>Number(x)-1);
          if(ids.some(i=>!chartPicks.shown.has(i))||new Set(ids).size!==ids.length)return result('Choose distinct numbers from the displayed chart picks.');
          const [a,b]=ids.map(i=>chartPicks.rows[i]);
          const days=[...a.days].sort((x,y)=>y-x);
          if(detail)return result(D.called(a.k)+' '+a.tf+' • '+days.length+' recorded days in this selection\n'+days.map(date).join(', ')+'\nEach date counts once. Reopening a chart pick does not add a record.');
          const shared=days.filter(day=>b.days.has(day));
          return result('Shared recorded days: '+shared.length+' • '+(shared.map(date).join(', ')||'none')+'\nOnly pick '+(ids[0]+1)+': '+(days.length-shared.length)+' • only pick '+(ids[1]+1)+': '+(b.days.size-shared.length)+'. Same-day records do not establish simultaneous use.');
        }
        const select=/^(open|prep|preview|preview prep) chart picks? (\d+(?:(?:, ?(?:and )?| and )\d+)*)(?: on (.+?))?(?: reading (news|trend|price|levels))?(?: with (.+))?$/.exec(q);
        if(!select||select[4]&&!['prep','preview prep'].includes(select[1])||select[5]&&select[1]!=='preview')return result('Choose displayed chart numbers, for example “open chart picks 2 and 1”.');
        const ids=select[2].match(/\d+/g).map(n=>Number(n)-1);
        const intervals=select[3]?.split(/, (?:and )?| and /).map(frame)||[];
        if(intervals.some(t=>!t)||intervals.length>1&&intervals.length!==ids.length)return result('Choose a shared interval or one supported interval per numbered pick.');
        if(ids.some(i=>!chartPicks.shown.has(i))||new Set(ids).size!==ids.length)return result('Choose distinct numbers from the displayed chart picks.');
        const selected=ids.map((i,n)=>({...chartPicks.rows[i],tf:intervals[n]||intervals[0]||chartPicks.rows[i].tf}));
        if(chartPicks.anchor)selected.unshift({k:chartPicks.anchor.market,tf:chartPicks.anchor.frame});
        if(selected.length>4)return result('Choose at most four panels including any reference chart.');
        const list=selected.map((r,i)=>({k:r.k,tf:chartPicks.anchor&&i===0&&intervals.length===1?intervals[0]:r.tf}));
        if(new Set(list.map(p=>p.k+':'+p.tf)).size!==list.length)return result('That interval would create duplicate panels.');
        if(select[1]==='preview prep')return recordedPrep(list,chartPicks.stamp,select[4]);
        if(select[1]==='preview'){
          const studies=select[5]&&indsIn(select[5]);
          if(select[5]&&!studies)return result('Choose supported studies for the preview.');
          return historyPreview(list,chartPicks.stamp,studies);
        }
        if(select[1]==='prep'){
          const body=list.map(p=>p.k+' '+p.tf).join(' and ')+(select[4]?' reading '+select[4]:'');
          const bundle=preparation(body);
          if(bundle.do!=='chartBundle')return result('Choose a supported chart group for preparation.');
          bundle.steps[0].fromHistory=true;
          chartPicks=null;
          return {steps:bundle.steps};
        }
        chartPicks=null;
        return {steps:[list.length===1?{do:'chart',fromHistory:true,market:list[0].k,frame:list[0].tf} :{do:'charts',list,market:list[0].k,fromHistory:true}]};
      }
      if((m=/^(show|open|preview) my (frequent charts|recent charts|frequent timeframes for (.+)|frequent markets on (.+)|previous chart day|unvisited frequent charts|usual charts for this weekday|charts paired with (.+)|charts used on each of the last (\d+) active days|new recurring charts|returning charts today|steady charts|increasing chart use|decreasing chart use|recurring solo charts|recurring multi-interval charts|recurring cross-market charts|unvisited weekday charts)$/.exec(q))){
        chartPicks=null;
        const mode=m[2],market=m[3]&&symbol(m[3]),tf=m[4]&&frame(m[4]);
        const recent=mode==='recent charts',previous=mode==='previous chart day',weekday=mode==='usual charts for this weekday',unvisited=mode==='unvisited frequent charts';
        if(m[3]&&!market)return result('Choose one known market.');
        if(m[4]&&!tf)return result('Choose one supported interval.');
        const eligible=v.charts.filter(r=>!v.excluded?.includes(r.market));
        const span=Number(m[6]),fresh=mode==='new recurring charts',returning=mode==='returning charts today',steady=mode==='steady charts';
        const patterns={
          'increasing chart use':'At least two more recorded days in the latest seven full days than the previous seven',
          'decreasing chart use':'At least two fewer recorded days in the latest seven full days than the previous seven',
          'recurring solo charts':'Only eligible chart on at least two recorded days',
          'recurring multi-interval charts':'Same market at another interval on at least two shared days',
          'recurring cross-market charts':'Another market at this interval on at least two shared days',
          'unvisited weekday charts':'Recorded on this weekday at least twice but absent today'
        };
        const patternLabel=patterns[mode];
        if(patternLabel&&!v.on)return result('Enable habit learning to use these chart patterns.');
        const byDay=new Map();
        if(patternLabel)for(const r of eligible){
          if(!byDay.has(r.day))byDay.set(r.day,[]);
          byDay.get(r.day).push(r);
        }
        const active=m[6]?[...new Set(eligible.map(r=>r.day))].sort((a,b)=>b-a).slice(0,span):[];
        if(m[6]&&(span<2||span>30||active.length<span))return result('Choose 2 to 30 active days supported by the available chart history.');
        const anchor=m[5]&&chartTarget(m[5]);
        if(m[5]&&(!anchor?.market||!anchor.frame))return result('Specify a market and interval, for example “gold 15m”.');
        const isAnchor=r=>anchor&&anchor.market===r.market&&anchor.frame===r.frame;
        const shared=anchor&&new Set(eligible.filter(isAnchor).map(r=>r.day));
        const prior=previous?Math.max(...eligible.filter(r=>r.day<d).map(r=>r.day)):null;
        const counts=new Map();
        for(const r of eligible){
          if((market&&market!==r.market)||(tf&&tf!==r.frame))continue;
          if(previous&&r.day!==prior)continue;
          if(mode==='recurring solo charts'&&byDay.get(r.day).length!==1)continue;
          if(mode==='recurring multi-interval charts'&&!byDay.get(r.day).some(x=>x.market===r.market&&x.frame!==r.frame))continue;
          if(mode==='recurring cross-market charts'&&!byDay.get(r.day).some(x=>x.market!==r.market&&x.frame===r.frame))continue;
          if(mode==='unvisited weekday charts'&&((d-r.day)%7!==0||r.day===d||byDay.get(d)?.some(x=>x.market===r.market&&x.frame===r.frame)))continue;
          if((mode==='increasing chart use'||mode==='decreasing chart use')&&(r.day>=d||r.day<d-14))continue;
          if(weekday&&(r.day===d||(d-r.day)%7!==0))continue;
          if(anchor&&(isAnchor(r)||!shared.has(r.day)))continue;
          const key=r.market+':'+r.frame;
          if(!counts.has(key))counts.set(key,{k:r.market,tf:r.frame,days:new Set()});
          counts.get(key).days.add(r.day);
        }
        const matchHistory=x=>{
          if(mode==='increasing chart use'||mode==='decreasing chart use'){
            const current=[...x.days].filter(t=>t>=d-7).length,prior=x.days.size-current;
            return mode==='increasing chart use'?current-prior>=2:prior-current>=2;
          }
          if(span)return active.every(day=>x.days.has(day));
          if(fresh)return Math.min(...x.days)>=d-6;
          if(returning)return x.days.has(d)&&![...x.days].some(day=>day<d&&day>=d-7);
          if(steady){
            let current=0,prior=0;
            for(const day of x.days){if(day>=d-6)current++;else if(day>=d-13)prior++;}
            return current>=2&&prior>=2;
          }
          return true;
        };
        const rows=[...counts.values()].filter(x=>(recent||previous||x.days.size>=2)&&(!unvisited||!x.days.has(d))&&matchHistory(x))
          .sort((a,b)=>(recent?0:b.days.size-a.days.size)||Math.max(...b.days)-Math.max(...a.days));
        const pattern=patternLabel||(span?'Recorded on each of the last '+span+' active days':fresh?'First recorded within seven days and repeated':returning?'Recorded today after seven or more absent days':steady?'Recorded on at least two days in each of the last two seven-day windows':null);
        if(pattern&&!rows.length)return result('No matching chart history. '+pattern+'.');
        if(!rows.length)return result(previous?'No previous chart day recorded.':recent?'No eligible chart history.':unvisited?'No recurring charts without a record today.':'No matching charts recorded on at least two distinct days.');
        const limit=anchor?3:4;
        const tied=rows.length>limit&&(recent||rows[limit-1].days.size===rows[limit].days.size)&&Math.max(...rows[limit-1].days)===Math.max(...rows[limit].days);
        const picks=rows.slice(0,limit);
        const heading=pattern?pattern:anchor?'Same recorded days as '+D.called(anchor.market)+' '+anchor.frame+' (not necessarily viewed together)':previous?'Previous recorded chart day':weekday?'Earlier occurrences of this weekday':unvisited?'Frequent charts without a record today':recent?'Most recently recorded charts':'Most frequent charts by distinct recorded days';
        if(m[1]==='show'||tied){
          chartPicks={rows,anchor,heading:(tied?'Charts tie at the panel cutoff. Choose numbers. ':'')+heading,shown:new Set(),stamp:picksStamp(),at:now()};
          return picksPage(1);
        }
        const list=picks.map(({k,tf})=>({k,tf}));
        if(anchor)list.unshift({k:anchor.market,tf:anchor.frame});
        if(m[1]==='preview')return historyPreview(list,picksStamp());
        return {steps:[list.length===1?{do:'chart',fromHistory:true,market:list[0].k,frame:list[0].tf} :{do:'charts',list,market:list[0].k,fromHistory:true}]};
      }
      const chartName=r=>D.called(r.market)+' '+r.frame;
      const chartRows=(filter,page=1)=>{
        const rows=v.charts.map((r,i)=>({r,i})).filter(a=>filter(a.r)).reverse();
        const pages=Math.max(1,Math.ceil(rows.length/30));
        if(page<1||page>pages)return result('Choose a page from 1 to '+pages+'.');
        const lines=rows.slice((page-1)*30,page*30).map(({r,i})=>(i+1)+'. '+date(r.day)+' • '+chartName(r));
        if(pages>1)lines.push('Page '+page+' of '+pages+'.');
        return result(lines.join('\n')||'None yet.');
      };
      if((m=/^show chart history(?: page (\d+))?$/.exec(q)))return chartRows(()=>true,Number(m[1]||1));
      if((m=/^chart history for (.+?)(?: page (\d+))?$/.exec(q))){
        const dest=chartTarget(m[1]);
        if(!dest?.market&&!dest?.frame)return result('Choose a known market, interval or both.');
        return chartRows(r=>(!dest.market||dest.market===r.market)&&(!dest.frame||dest.frame===r.frame),Number(m[2]||1));
      }
      if((m=/^(chart history|reopen charts) on (today|yesterday|\d{4}-\d\d-\d\d)(?: page (\d+))?$/.exec(q))){
        chartPicks=null;
        const target=m[2]==='today'?d:m[2]==='yesterday'?d-1:Date.parse(m[2]+'T00:00:00Z')/86400000;
        if(!Number.isInteger(target)||target>d||target<=d-30||(m[2].includes('-')&&date(target)!==m[2]))return result('Choose a valid date within the last 30 days.');
        if(m[1]==='chart history')return chartRows(r=>r.day===target,Number(m[3]||1));
        if(m[3])return result('Choose chart record numbers instead of a page.');
        const rows=v.charts.filter(r=>r.day===target&&!v.excluded?.includes(r.market));
        if(!rows.length)return result('No eligible charts recorded that day.');
        if(rows.length>4)return result('More than four charts recorded that day. Review “chart history on '+date(target)+'” and choose up to four records.');
        return fromRecords(rows);
      }
      function fromRecords(rows){
        if(rows.length===1)return {steps:[{do:'chart',market:rows[0].market,frame:rows[0].frame,fromHistory:true}]};
        const list=rows.map(r=>({k:r.market,tf:r.frame}));
        if(new Set(list.map(p=>p.k+':'+p.tf)).size!==list.length)return result('Choose distinct market and interval pairs.');
        return {steps:[{do:'charts',market:list[0].k,list,fromHistory:true}]};
      }
      function prepareRecordedRows(rows,intent){
        if(!rows.length)return result('No matching eligible chart records.');
        if(rows.length>4||rows.some(r=>!r||v.excluded?.includes(r.market))||new Set(rows.map(r=>r.market+':'+r.frame)).size!==rows.length)
          return result('Choose up to four distinct eligible charts by record number.');
        return recordedPrep(rows.map(r=>({k:r.market,tf:r.frame})),picksStamp(),intent);
      }
      if((m=/^preview prep for chart records? (\d+(?:(?:, ?(?:and )?| and )\d+)*)(?: reading (trend|price|news|levels))?$/.exec(q))){
        return prepareRecordedRows(m[1].match(/\d+/g).map(n=>v.charts[Number(n)-1]),m[2]);
      }
      if((m=/^preview prep for (recurring charts for )?mistake (\d+)(?: reading (trend|price|news|levels))?$/.exec(q))){
        const note=v.notes[Number(m[2])-1];if(!note)return bad();
        const days=new Set(v.notes.filter(n=>same(n.label,note.label)).map(n=>n.day));
        const rows=new Map();
        for(const r of v.charts){
          if(v.excluded?.includes(r.market)||!(m[1]?days.has(r.day):r.day===note.day))continue;
          const key=r.market+':'+r.frame;
          if(!rows.has(key))rows.set(key,{r,days:new Set()});
          rows.get(key).days.add(r.day);
        }
        const selected=[...rows.values()].filter(x=>!m[1]||x.days.size>=2).sort((a,b)=>b.days.size-a.days.size);
        const plan=prepareRecordedRows(selected.map(x=>x.r),m[3]);
        if(!plan.steps)return plan;
        const request=plan.steps[0],verify=HISTORY_SOURCES.get(request),stamp=JSON.stringify(v.notes.map(n=>[n.day,n.label]));
        HISTORY_SOURCES.set(request,()=>verify()&&JSON.stringify(loadLessons().notes.map(n=>[n.day,n.label]))===stamp);
        return plan;
      }
      if((m=/^(compare chart history|preview prep for (added|dropped|shared) charts) from (today|yesterday|\d{4}-\d\d-\d\d) to (today|yesterday|\d{4}-\d\d-\d\d)$/.exec(q))){
        const dates=m.slice(3).map(t=>t==='today'?d:t==='yesterday'?d-1:Date.parse(t+'T00:00:00Z')/86400000);
        if(dates.some((n,i)=>!Number.isInteger(n)||n<=d-30||n>d||m[i+3].includes('-')&&date(n)!==m[i+3])||dates[0]>=dates[1])
          return result('Choose two valid dates in chronological order within the last 30 days.');
        const [a,b]=dates.map(n=>new Map(v.charts.filter(r=>r.day===n&&!v.excluded?.includes(r.market)).map(r=>[r.market+':'+r.frame,r])));
        if(!a.size||!b.size)return result('Both dates need eligible records before comparing.');
        const groups={added:[...b.keys()].filter(k=>!a.has(k)).map(k=>b.get(k)),dropped:[...a.keys()].filter(k=>!b.has(k)).map(k=>a.get(k)),shared:[...b.keys()].filter(k=>a.has(k)).map(k=>b.get(k))};
        if(m[2])return prepareRecordedRows(groups[m[2]]);
        return result('Recorded charts only • '+dates.map(date).join(' → ')+'\n'+Object.entries(groups).map(([key,group])=>key+' • '+(group.map(chartName).join(', ')||'none')).join('\n'));
      }
      if((m=/^(show|open) charts for mistake (\d+)$/.exec(q))){
        const note=v.notes[Number(m[2])-1];
        if(!note)return bad();
        const records=v.charts.map((r,i)=>({r,i})).filter(({r})=>r.day===note.day&&!v.excluded?.includes(r.market));
        if(!records.length)return result('No eligible chart records on that date.');
        if(m[1]==='open'&&records.length<=4)return fromRecords(records.map(({r})=>r));
        return result('Chart records on '+date(note.day)+'. Same-day use does not establish a cause.\n'+
          records.map(({r,i})=>(i+1)+'. '+chartName(r)).join('\n')+
          (records.length>4?'\nChoose up to four chart records for comparison.':''));
      }
      if((m=/^show recurring charts for mistake (\d+)$/.exec(q))){
        const note=v.notes[Number(m[1])-1];
        if(!note)return bad();
        const days=new Set(v.notes.filter(n=>same(n.label,note.label)).map(n=>n.day));
        if(days.size<2)return result('This label needs at least two separate logged days.');
        const rows=ranked(v.charts.filter(r=>!v.excluded?.includes(r.market)),chartName)
          .map(r=>({name:r.name,total:r.days.size,shared:[...r.days].filter(day=>days.has(day))}))
          .filter(r=>r.shared.length>=2).sort((a,b)=>b.shared.length-a.shared.length);
        if(!rows.length)return result('No eligible chart repeated on two days with that label.');
        return result('Recorded on the same dates, without evidence of cause. Missing logs do not establish a mistake-free day.\n'+
          rows.map(r=>r.name+' • '+r.shared.length+' of '+days.size+' logged days • '+r.total+' chart days overall').join('\n'));
      }
      function historyReplay(rows,offset=0,noteNumber=0){
        const refs=rows.map(r=>({index:v.charts.indexOf(r),day:r.day,market:r.market,frame:r.frame}));
        const steps=[];
        for(const r of refs){
          if(steps.length)steps.push({do:'replay',off:true});
          steps.push({do:'replay',market:r.market,frame:r.frame,date:date(r.day-offset)});
        }
        const request={do:'setupPreview',action:'preview',historyBound:true,steps};
        HISTORY_SOURCES.set(request,verifyRecords(refs,noteNumber,v.notes[noteNumber-1]?.label));
        return {steps:[request]};
      }
      if((m=/^(review|preview latest|preview contrast|preview mistake (\d+)) transition from chart record (\d+) to (.+)$/.exec(q))){
        const base=v.charts[Number(m[3])-1],to=chartTarget(m[4]);
        if(!base||!to?.market||!to.frame||[base.market,to.market].some(k=>v.excluded?.includes(k)))
          return result('Choose an eligible record and a specific destination market and interval.');
        const eligible=v.charts.filter(r=>!v.excluded?.includes(r.market)&&recent(r.day));
        const origins=eligible.filter(r=>r.market===base.market&&r.frame===base.frame&&r.day<d).sort((a,b)=>b.day-a.day);
        const destinations=new Map(eligible.filter(r=>r.market===to.market&&r.frame===to.frame).map(r=>[r.day,r]));
        const logged=new Set(eligible.map(r=>r.day));
        const matched=origins.filter(r=>destinations.has(r.day+1));
        const other=origins.filter(r=>logged.has(r.day+1)&&!destinations.has(r.day+1));
        if(m[1]==='review'){
          const dates=rows=>rows.map(r=>date(r.day+1)).join(', ')||'none';
          return result('Following dates with target • '+dates(matched)+'\nOther charts only • '+dates(other)+
            '\nNo eligible chart records • '+dates(origins.filter(r=>!logged.has(r.day+1)))+'\nToday may be incomplete. Missing logs are unknown.');
        }
        const note=m[2]&&v.notes[Number(m[2])-1];
        if(m[2]&&!note)return bad();
        const anchor=note?matched.find(r=>r.day+1===note.day):matched[0];
        if(!anchor)return result('No matching consecutive chart dates for this selection.');
        let rows=[anchor,destinations.get(anchor.day+1)];
        if(m[1]==='preview contrast'){
          const prior=other.find(r=>r.day<anchor.day);
          if(!prior)return result('No earlier example with other charts logged the following day.');
          rows=[prior,anchor];
        }
        const plan=historyReplay(rows),request=plan.steps[0];
        const stamp=data=>JSON.stringify([historyStamp(data),note?data.notes.map(n=>[n.day,n.label]):null]);
        const original=stamp(v);
        HISTORY_SOURCES.set(request,()=>stamp(loadLessons())===original);
        return plan;
      }
      if((m=/^(review chart changes around|review adjacent days for|review visit transitions for|review weekday frequency for|preview lead up for|preview recurrence contrast for|preview return after gap for|review next observations for|preview closest recurrence for|preview between recurrences for|preview next observations for|review recurrence gaps for|review logged runs for|preview recurrence endpoints for|preview nearest contrasts for|preview surrounding replays for|preview weekday match for) mistake (\d+)(?: on (.+))?$/.exec(q))){
        const note=v.notes[Number(m[2])-1];
        if(!note)return bad();
        if(!v.on)return result('Resume learning to compare recorded chart days.');
        const records=v.charts.filter(r=>recent(r.day)&&!v.excluded?.includes(r.market));
        const dates=new Set(v.notes.filter(n=>same(n.label,note.label)&&recent(n.day)).map(n=>n.day));
        if(m[1]==='review chart changes around'){
          if(m[3])return result('Use the mistake number alone to compare all eligible charts.');
          const panels=t=>new Set(records.filter(r=>r.day===t).map(r=>D.called(r.market)+' '+r.frame));
          const before=panels(note.day-1),during=panels(note.day),after=panels(note.day+1);
          if(!during.size)return result('No eligible chart records on the selected date.');
          const diff=(a,b)=>[...a].filter(p=>!b.has(p)).join(', ')||'none';
          return result('Recorded requests around '+date(note.day)+'\n'+
            (before.size?'Added from prior day • '+diff(during,before)+'\nAbsent from selected day • '+diff(before,during):'Prior day • unknown')+'\n'+
            (after.size?'Added next day • '+diff(after,during)+'\nAbsent next day • '+diff(during,after):'Next day • unknown')+'\nMissing records do not establish activity.');
        }
        const dest=m[3]&&chartTarget(m[3]);
        if(!dest?.market||!dest.frame||v.excluded?.includes(dest.market))return result('Specify an eligible market and interval.');
        const panel=new Map(records.filter(r=>r.market===dest.market&&r.frame===dest.frame).map(r=>[r.day,r]));
        if(m[1]==='review adjacent days for'){
          const observed=new Set(records.map(r=>r.day));
          const count=offset=>{
            let hit=0,other=0,unknown=0;
            for(const t of dates){
              if(panel.has(t+offset))hit++;
              else if(observed.has(t+offset))other++;
              else unknown++;
            }
            return hit+(hit===1?' match':' matches')+' • '+other+' other charts only • '+unknown+' unknown';
          };
          return result('Calendar days around all records of this label\nBefore • '+count(-1)+'\nSame day • '+count(0)+'\nAfter • '+count(1)+'\nDates alone do not establish cause.');
        }
        const ordered=[...panel.keys()].sort((a,b)=>a-b),shared=ordered.filter(t=>dates.has(t));
        if(m[1]==='review visit transitions for'){
          if(!shared.length||ordered.length<2)return result('Need a matching log and two recorded chart dates.');
          const counts=[0,0,0,0];
          for(let i=1;i<ordered.length;i++)counts[(dates.has(ordered[i-1])?2:0)+(dates.has(ordered[i])?1:0)]++;
          return {private:true,text:'Matching log on next recorded chart day\nAfter a match • '+counts[3]+' of '+(counts[2]+counts[3])+
            '\nAfter no matching log • '+counts[1]+' of '+(counts[0]+counts[1])+'\nOnly dates with a recorded successor count. Missing logs do not establish outcomes.'};
        }
        if(m[1]==='review weekday frequency for'){
          if(!shared.length)return result('No matching chart and log dates.');
          const names=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
          const lines=[];
          for(const i of [1,2,3,4,5,6,0]){
            const days=ordered.filter(t=>new Date(date(t)+'T00:00:00Z').getUTCDay()===i);
            if(days.length)lines.push(names[i]+' • '+days.filter(t=>dates.has(t)).length+' of '+days.length+' recorded dates');
          }
          return {private:true,text:lines.join('\n')+'\nCounts reflect logs only. They do not predict future behavior.'};
        }
        if(m[1]==='review next observations for'){
          if(!shared.length)return result('No matching label and chart dates.');
          const lines=shared.map(t=>{
            const next=ordered.find(day=>day>t);
            if(next===undefined)return date(t)+' → no later chart record';
            return date(t)+' → '+date(next)+' • '+(next-t)+' calendar days apart • '+(dates.has(next)?'label logged again':'no matching log');
          });
          return result(lines.join('\n')+'\nThese are recorded chart requests only. Missing logs do not establish improvement.');
        }
        if(m[1]==='review recurrence gaps for'){
          if(shared.length<2)return result('Need two dates with both this label and this chart recorded.');
          const lines=shared.slice(1).map((end,i)=>{
            const start=shared[i],between=ordered.filter(t=>t>start&&t<end).length;
            return date(start)+' → '+date(end)+' • calendar days apart '+(end-start)+' • intervening recorded chart days '+between;
          });
          return result(lines.join('\n')+'\nMissing records cannot establish what happened between dates.');
        }
        if(m[1]==='review logged runs for'){
          if(!shared.length)return result('No dates with both this label and this chart recorded.');
          const runs=[];
          for(const t of shared){
            const last=runs.at(-1);
            if(last&&last.at(-1)===t-1)last.push(t);
            else runs.push([t]);
          }
          return result('Consecutive calendar days with both records\n'+runs.map(run=>date(run[0])+(run.length>1?' → '+date(run.at(-1)):'')+' • '+run.length).join('\n')+
            '\nMissing logs break a run and do not establish improvement.');
        }
        const anchor=panel.get(note.day);
        let rows;
        if(m[1]==='preview lead up for'){
          const before=ordered.filter(t=>t<note.day).slice(-3);
          if(!anchor||!before.length)return result('Need the selected chart date and an earlier request on this chart.');
          rows=[...before.map(t=>panel.get(t)),anchor];
        }else if(m[1]==='preview recurrence contrast for'){
          const transitions=ordered.slice(1).map((end,i)=>[ordered[i],end]).filter(([start])=>dates.has(start));
          const repeat=transitions.findLast(([,end])=>dates.has(end));
          const absent=transitions.findLast(([,end])=>!dates.has(end));
          if(!repeat||!absent)return result('Need matching dates followed by both kinds of log records.');
          rows=[...new Set([...repeat,...absent])].sort((a,b)=>a-b).map(t=>panel.get(t));
        }else if(m[1]==='preview return after gap for'){
          const visits=ordered.slice(1).map((end,i)=>[ordered[i],end]).filter(([start,end])=>dates.has(end)&&end-start>1);
          const pair=visits.sort(([a,b],[c,d])=>(d-c)-(b-a)||d-b)[0];
          if(!pair)return result('No matching return after a gap in recorded chart days.');
          rows=pair.map(t=>panel.get(t));
        }else if(m[1]==='preview closest recurrence for'){
          if(shared.length<2)return result('Need two distinct matching dates.');
          let end=1;
          for(let i=2;i<shared.length;i++)if(shared[i]-shared[i-1]<=shared[end]-shared[end-1])end=i;
          rows=[panel.get(shared[end-1]),panel.get(shared[end])];
        }else if(m[1]==='preview between recurrences for'){
          const pairs=shared.slice(1).map((end,i)=>ordered.filter(t=>t>=shared[i]&&t<=end));
          const span=pairs.filter(row=>row.length>2).sort((a,b)=>b.length-a.length||b.at(-1)-a.at(-1))[0];
          if(!span)return result('Need two matching dates with another recorded chart day between them.');
          const picks=span.length<=4?span:[span[0],span[1],span.at(-2),span.at(-1)];
          rows=picks.map(t=>panel.get(t));
        }else if(m[1]==='preview next observations for'){
          if(!anchor)return result('No matching chart request on the selected date.');
          const after=ordered.filter(t=>t>note.day).slice(0,3);
          if(!after.length)return result('No later matching chart request recorded.');
          rows=[anchor,...after.map(day=>panel.get(day))];
        }else if(m[1]==='preview recurrence endpoints for'){
          if(shared.length<2)return result('Need two distinct dates with this label and chart recorded.');
          rows=[panel.get(shared[0]),panel.get(shared.at(-1))];
        }else if(!anchor)return result('No matching chart request on the selected date.');
        else if(m[1]==='preview nearest contrasts for'){
          const others=ordered.filter(t=>!dates.has(t));
          const left=others.filter(t=>t<note.day).at(-1),right=others.find(t=>t>note.day);
          if(left===undefined||right===undefined)return result('Need an earlier and a later matching chart record without this label. No replay queued.');
          rows=[panel.get(left),anchor,panel.get(right)];
        }else if(m[1]==='preview surrounding replays for'){
          rows=[panel.get(note.day-1),anchor,panel.get(note.day+1)];
          if(!rows.every(Boolean))return result('This needs matching records on the previous, selected and next calendar days. No replay queued.');
        }else{
          const previous=[...panel.keys()].filter(t=>t<note.day&&(note.day-t)%7===0&&!dates.has(t)).sort((a,b)=>b-a)[0];
          if(previous===undefined)return result('No earlier matching weekday recorded without this label.');
          rows=[panel.get(previous),anchor];
        }
        const plan=historyReplay(rows),request=plan.steps[0],prior=HISTORY_SOURCES.get(request);
        const stamp=data=>JSON.stringify([data.on,historyStamp(data),data.notes.map(n=>[n.day,n.label])]);
        const original=stamp(v);
        HISTORY_SOURCES.set(request,()=>prior()&&stamp(loadLessons())===original);
        return plan;
      }
      if((m=/^(review dates|preview paired replays|preview last (\d+) replays) for mistake (\d+) on (.+)$/.exec(q))){
        const index=Number(m[3])-1,note=v.notes[index],dest=chartTarget(m[4]);
        if(!note)return bad();
        if(!dest?.market||!dest.frame||v.excluded?.includes(dest.market))return result('Specify an eligible market and interval.');
        if(!v.on)return result('Resume learning to compare recorded chart days.');
        const label=note.label.toLowerCase(),dates=new Set(v.notes.filter(n=>n.label.toLowerCase()===label).map(n=>n.day));
        const all=v.charts.filter(r=>r.market===dest.market&&r.frame===dest.frame).sort((a,b)=>b.day-a.day);
        const shared=all.filter(r=>dates.has(r.day));
        if(m[1]==='review dates'){
          const logged=new Set(shared.map(r=>r.day));
          const show=days=>days.sort((a,b)=>b-a).map(date).join(', ')||'none';
          return result('Both recorded • '+show([...logged])+'\nLabel without chart record • '+show([...dates].filter(n=>!logged.has(n)))+
            '\nChart without that label • '+show(all.filter(r=>!dates.has(r.day)).map(r=>r.day))+'\nMissing logs cannot establish what happened or why.');
        }
        let rows;
        if(m[2]){
          const count=Number(m[2]);
          if(count<1||count>4||count>shared.length)return result('Choose one to four shared dates. Available: '+shared.length+'.');
          rows=shared.slice(0,count);
        }else{
          const anchor=shared.find(r=>r.day===note.day);
          if(!anchor)return result('No matching chart on the selected entry’s date.');
          const earlier=all.find(r=>r.day<anchor.day&&!dates.has(r.day));
          if(!earlier)return result('No earlier matching chart without that label recorded.');
          rows=[earlier,anchor];
        }
        const plan=historyReplay(rows),request=plan.steps[0],prior=HISTORY_SOURCES.get(request);
        const stamp=data=>JSON.stringify([historyStamp(data),data.notes.map(n=>[n.day,n.label])]);
        const original=stamp(v);
        HISTORY_SOURCES.set(request,()=>prior()&&stamp(loadLessons())===original);
        return plan;
      }
      if((m=/^preview last (\d+) replays for (.+)$/.exec(q))){
        const count=Number(m[1]),dest=chartTarget(m[2]);
        if(count<1||count>4||!dest?.market||!dest.frame||v.excluded?.includes(dest.market))return result('Choose one eligible market and timeframe with one to four recorded dates.');
        const rows=v.charts.filter(r=>r.market===dest.market&&r.frame===dest.frame).sort((a,b)=>b.day-a.day);
        if(rows.length<count)return result('Only '+rows.length+' matching dates available. Choose a smaller group.');
        return historyReplay(rows.slice(0,count));
      }
      if((m=/^preview replays for chart records (\d+(?:(?:, ?(?:and )?| and )\d+)+)$/.exec(q))){
        const rows=m[1].match(/\d+/g).map(n=>v.charts[Number(n)-1]);
        if(rows.length>4||new Set(rows).size!==rows.length||rows.some(r=>!r||v.excluded?.includes(r.market)))return result('Choose two to four distinct eligible chart records.');
        return historyReplay(rows);
      }
      if((m=/^preview replay for chart record (\d+)(?: from (\d+) days? earlier)?$/.exec(q))){
        const r=v.charts[Number(m[1])-1],offset=Number(m[2]||0);
        if(!r||v.excluded?.includes(r.market))return result('Choose an eligible chart record.');
        if(offset>999||d-r.day+offset>999)return result('Choose a replay date within 999 days.');
        return historyReplay([r],offset);
      }
      if((m=/^preview replay for mistake (\d+)(?: on chart record (\d+))?$/.exec(q))){
        const note=v.notes[Number(m[1])-1];if(!note)return bad();
        const rows=v.charts.filter(r=>r.day===note.day&&!v.excluded?.includes(r.market));
        if(!rows.length)return result('No eligible chart records on that date.');
        if(!m[2]&&rows.length>1)return result('Several charts were recorded that day. Say “show charts for mistake '+m[1]+'” and choose a chart record.');
        const r=m[2]?v.charts[Number(m[2])-1]:rows[0];
        if(!rows.includes(r))return result('Choose a chart record from that same date.');
        return historyReplay([r],0,Number(m[1]));
      }
      if((m=/^compare chart records (\d+(?:(?:, ?(?:and )?| and )\d+)+)$/.exec(q))){
        const rows=m[1].match(/\d+/g).map(n=>v.charts[Number(n)-1]);
        if(rows.length>4||rows.some(r=>!r||v.excluded?.includes(r.market)))return result('Choose two to four eligible records from chart history.');
        return fromRecords(rows);
      }
      if(chartCorrection&&(now()<chartCorrection.at||now()-chartCorrection.at>=120000||chartCorrection.stamp!==picksStamp()||
        /^(?:forget all learning|forget habits|remove chart record|(?:exclude|include|forget) .+ (?:in|from) chart learning|(?:pause|stop) learning)/.test(q)))chartCorrection=null;
      const saveCorrection=(changes,at,reverse=false,detail='')=>{
        for(const c of changes)v.charts[c.index]=reverse?c.before:c.after;
        if(!storeLessons(v))return result('I couldn’t save that change on this device.');
        chartCorrection={changes,at,stamp:picksStamp(),mode:reverse?'redo':'undo'};
        chartPicks=null;
        return result((reverse?'Restored ':'Corrected ')+changes.length+' chart record'+(changes.length===1?'':'s')+'. Say “'+chartCorrection.mode+' chart correction” before the two-minute window ends.'+detail);
      };
      if((m=/^(apply|review|cancel|undo|redo) chart correction$/.exec(q))){
        if(!chartCorrection)return result('No recent chart correction available on this page.');
        const {changes,mode,at}=chartCorrection;
        if(m[1]==='cancel'){chartCorrection=null;return result('Correction shortcut cleared. No records changed.');}
        if(m[1]==='review')return result((mode==='apply'?'Pending correction':mode==='undo'?'Applied correction':'Undone correction')+'\n'+changes.map(c=>(c.index+1)+'. '+date(c.before.day)+' • '+chartName(c.before)+' → '+chartName(c.after)).join('\n'));
        if(m[1]!==mode)return result('The available action is “'+mode+' chart correction”.');
        return saveCorrection(changes,at,mode==='undo');
      }
      if(/^preview chart correction\b/.test(q)){
        chartCorrection=null;
        const edit=/^preview chart correction for records? (\d+(?:(?:, ?(?:and )?| and )\d+)*) to (.+)$/.exec(q);
        if(!edit)return result('Name record numbers and the corrected market or interval.');
        const ids=edit[1].match(/\d+/g).map(n=>Number(n)-1),dest=chartTarget(edit[2]);
        if(ids.length>12||new Set(ids).size!==ids.length||ids.some(i=>!v.charts[i])||(!dest?.market&&!dest?.frame))return result('Choose up to 12 distinct records and a valid chart target.');
        const changes=[],keys=new Set();
        for(const [index,before] of v.charts.entries()){
          const after=ids.includes(index)?{day:before.day,market:dest.market||before.market,frame:dest.frame||before.frame}:before;
          if(before.market!==after.market||before.frame!==after.frame){
            if([before.market,after.market].some(k=>v.excluded?.includes(k)))return result('That market is excluded from learning.');
            changes.push({index,before,after});
          }
          const key=after.day+':'+after.market+':'+after.frame;
          if(keys.has(key))return result('That correction would duplicate an observation. Nothing queued.');
          keys.add(key);
        }
        if(!changes.length)return result('Those records already match. Nothing queued.');
        chartCorrection={changes,at:now(),stamp:picksStamp(),mode:'apply'};
        return result('Preview only.\n'+changes.map(c=>(c.index+1)+'. '+date(c.before.day)+' • '+chartName(c.before)+' → '+chartName(c.after)).join('\n')+'\nSay “apply chart correction” within two minutes or “cancel chart correction”.');
      }
      if((m=/^correct chart record (\d+) to (.+)$/.exec(q))){
        const index=Number(m[1])-1,old=v.charts[index],dest=chartTarget(m[2]);
        if(!old)return bad();
        if(!dest?.market&&!dest?.frame)return result('Choose a known market, interval or both.');
        const market=dest.market||old.market,frame=dest.frame||old.frame;
        if(v.excluded?.includes(market))return result('That market is excluded from learning.');
        if(v.charts.some(r=>r.market===market&&r.frame===frame&&r.day===old.day))return result('Already recorded that day. History unchanged.');
        if(v.excluded?.includes(old.market))return result('That market is excluded from learning.');
        const after={market,frame,day:old.day};
        return saveCorrection([{index,before:old,after}],now(),false,' '+chartName(after)+' for '+date(old.day)+'.');
      }
      if((m=/^(exclude|include|forget) (.+) (?:in|from) chart learning$/.exec(q))){
        const market=symbol(m[2]);if(!market)return result('Choose one known market.');
        if(m[1]==='forget'){
          v.charts=v.charts.filter(r=>r.market!==market);
          return save('Cleared '+D.called(market)+' observations. Future learning settings unchanged.');
        }
        const excluded=new Set(v.excluded);
        if(m[1]==='exclude')excluded.add(market);else excluded.delete(market);
        v.excluded=[...excluded];
        return save(D.called(market)+(m[1]==='exclude'?' excluded from future chart learning.':' eligible when learning is on.'));
      }
      if(q==='show chart exclusions')return result(v.excluded?.map(k=>D.called(k)).join(', ')||'No markets excluded.');
      if((m=/^reopen chart record (\d+)$/.exec(q))){
        const r=v.charts[m[1]-1];if(!r)return bad();
        if(v.excluded?.includes(r.market))return result('That chart is excluded from learning. Name the market directly to open it.');
        const step={do:'chart',market:r.market,frame:r.frame};
        Object.defineProperty(step,'fromHistory',{value:true});
        return {steps:[step]};
      }
      if(intervalDraft&&(now()<intervalDraft.at||now()-intervalDraft.at>=120000||intervalDraft.stamp!==picksStamp()||
        /^(?:forget all learning|forget habits|(?:pause|stop) learning|(?:exclude|include|forget) .+ (?:in|from) chart learning|(?:open|compare|show|prep) .+ on my (?:most used intervals|most common shared interval|latest recorded intervals))/.test(q)))intervalDraft=null;
      function sharedIntervals(records,markets){
        const counts=new Map();
        for(const r of records){
          if(!markets.includes(r.market))continue;
          if(!counts.has(r.frame))counts.set(r.frame,new Map());
          const days=counts.get(r.frame);
          if(!days.has(r.day))days.set(r.day,new Set());
          days.get(r.day).add(r.market);
        }
        return [...counts].map(([frame,dates])=>{
          const common=[...dates].filter(([,set])=>set.size===markets.length).map(([day])=>day).sort((a,b)=>b-a);
          return {frame,days:common.length,common};
        }).sort((a,b)=>b.days-a.days);
      }
      const draftSummary=()=>result(intervalDraft.rows.map(r=>D.called(r.market)+' • '+(r.frame?(r.frame+(r.days?' • '+r.days+' recorded days':r.latest?' • latest '+date(r.latest):' • chosen for this request')):'needs interval')).join('\n')+
        '\n'+(intervalDraft.rows.some(r=>!r.frame)?'For example, say “set pending interval for '+intervalDraft.rows.find(r=>!r.frame).market+' to 1h”.':intervalDraft.prep?'Say “prep pending charts” to prepare.':'Say “open pending charts” to apply.')+' Expires in '+Math.ceil((intervalDraft.at+120000-now())/1000)+' seconds.');
      if((m=/^draft charts for (.+?)(?: over the last (\d+) days)?$/.exec(q))){
        intervalDraft=null;
        const rows=m[1].split(/, (?:and )?| and | vs /).map(k=>chartTarget(k)),span=Number(m[2]||30);
        if(span<1||span>30||rows.length>4||rows.some(r=>!r?.market||v.excluded?.includes(r.market))||new Set(rows.map(r=>r.market)).size!==rows.length)
          return result('Choose up to four distinct eligible markets with optional intervals and a window of 1 to 30 days.');
        intervalDraft={at:now(),stamp:picksStamp(),past:[],future:[],span,weekday:false,prep:false,rows,original:structuredClone(rows)};
        return draftSummary();
      }
      if(/^(?:(?:review|cancel|open|preview) pending charts|(?:preview )?prep pending charts(?: reading (?:trend|news|price|levels))?|(?:undo|redo) pending chart edit|compare pending chart edits|reset pending charts|preview pending charts each on .+|preview pending replays across last \d+ shared dates|show pending chart coverage|suggest an extra pending chart|diagnose pending chart gaps|show recurring mistakes for pending charts|open missing pending charts today|suggest pending interval changes|match pending charts to .+|order pending charts .+|preview pending replays(?: on .+)?|fill missing intervals from matching dates|add pending chart .+|replace pending market .+|explain shared pending intervals|use latest shared pending interval|explain pending intervals for .+|set pending interval for .+|fill missing intervals with .+|drop pending market .+)$/.test(q)){
        if(!intervalDraft)return result('No pending chart choices. Ask for your most used intervals again.');
        const rows=intervalDraft.rows;
        const windowRecords=()=>v.charts.filter(r=>r.day>d-intervalDraft.span&&(!intervalDraft.weekday||r.day<d&&(d-r.day)%7===0));
        function coverage(){
          const records=windowRecords(),days=new Map();
          for(const r of records){
            const i=rows.findIndex(a=>a.market===r.market&&a.frame===r.frame);
            if(i<0)continue;
            if(!days.has(r.day))days.set(r.day,new Map());
            days.get(r.day).set(i,r);
          }
          return [...days].sort((a,b)=>b[1].size-a[1].size||b[0]-a[0]);
        }
        if(['suggest an extra pending chart','diagnose pending chart gaps','show recurring mistakes for pending charts','open missing pending charts today'].includes(q)){
          if(rows.some(r=>!r.frame))return draftSummary();
          const dates=coverage(),common=new Set(dates.filter(([,set])=>set.size===rows.length).map(([n])=>n));
          if(q==='open missing pending charts today'){
            if(intervalDraft.weekday)return result('This weekday selection excludes today. Start a draft that includes today.');
            const today=dates.find(([n])=>n===d)?.[1],missing=rows.filter((r,i)=>!today?.has(i));
            if(!missing.length)return result('All selected charts have records today.');
            intervalDraft=null;return fromRecords(missing);
          }
          if(q==='diagnose pending chart gaps'){
            if(rows.length<2)return result('Choose at least two charts to compare coverage.');
            const gaps=rows.map((row,i)=>({row,days:dates.filter(([,set])=>set.size===rows.length-1&&!set.has(i)).map(([n])=>n)}))
              .filter(g=>g.days.length).sort((a,b)=>b.days.length-a.days.length);
            if(!gaps.length)return result('Dropping one chart would not add any shared dates.');
            return result('Additional shared dates if you drop one chart. Draft unchanged.\n'+gaps.map(g=>chartName(g.row)+' • +'+g.days.length+' • '+g.days.map(date).join(', ')).join('\n'));
          }
          if(common.size<2)return result('Need two dates with all selected charts recorded.');
          if(q==='show recurring mistakes for pending charts'){
            const notes=ranked(v.notes.filter(r=>common.has(r.day)),r=>r.label).filter(r=>r.days.size>=2);
            if(!notes.length)return result('No repeated mistake label on shared chart dates.');
            return result('Same-day records only. No cause inferred.\n'+notes.map(r=>{
              const index=v.notes.findIndex(n=>common.has(n.day)&&n.label.toLowerCase()===r.name.toLowerCase());
              return 'Mistake '+(index+1)+' • '+r.days.size+' of '+common.size+' shared dates • '+[...r.days].sort((a,b)=>b-a).map(date).join(', ');
            }).join('\n'));
          }
          if(rows.length===4)return result('Four panels already selected. Drop a market first.');
          const extras=ranked(windowRecords().filter(r=>common.has(r.day)&&!v.excluded?.includes(r.market)&&!rows.some(a=>a.market===r.market)),chartName).filter(r=>r.days.size>=2);
          if(!extras.length)return result('No other eligible market and interval repeated on shared dates.');
          const leaders=extras.filter(r=>r.days.size===extras[0].days.size);
          return result('Additional charts on '+leaders[0].days.size+' of '+common.size+' shared dates. Draft unchanged.\n'+leaders.map(r=>'Add pending chart '+r.name).join('\n'));
        }
        if(q==='compare pending chart edits'){
          const changes=[],original=intervalDraft.original;
          for(const [i,r] of original.entries()){
            const j=rows.findIndex(a=>a.market===r.market),name=D.called(r.market);
            if(j<0){changes.push('Removed '+name);continue;}
            if(i!==j)changes.push(name+' • panel '+(i+1)+' → '+(j+1));
            if(r.frame!==rows[j].frame)changes.push(name+' • '+(r.frame||'unresolved')+' → '+(rows[j].frame||'unresolved'));
          }
          rows.forEach((r,i)=>{if(!original.some(a=>a.market===r.market))changes.push('Added '+chartName(r)+' at panel '+(i+1));});
          return result(changes.join('\n')||'No changes from the original chart choices.');
        }
        if((m=/^preview pending charts each on (.+)$/.exec(q))){
          const frames=m[1].split(/, (?:and )?| and /).map(frame);
          if(frames.length<2||frames.some(t=>!t)||new Set(frames).size!==frames.length||frames.length*rows.length>4)
            return result('Choose at least two distinct intervals for up to four panels total.');
          const list=rows.flatMap(r=>frames.map(tf=>({k:r.market,tf})));
          const preview=historyPreview(list,intervalDraft.stamp);
          intervalDraft=null;return preview;
        }
        if((m=/^preview pending replays across last (\d+) shared dates$/.exec(q))){
          const count=Number(m[1]);
          if(rows.some(r=>!r.frame))return draftSummary();
          if(count<2||count*rows.length>4)return result('Choose at least two dates and at most four replay starts total.');
          const matches=coverage().filter(([,set])=>set.size===rows.length);
          if(matches.length<count)return result('Only '+matches.length+' complete dates. Draft unchanged.');
          intervalDraft=null;
          return historyReplay(matches.slice(0,count).flatMap(([,set])=>rows.map((r,i)=>set.get(i))));
        }
        if(q==='show pending chart coverage'||q.startsWith('preview pending replays')){
          if(rows.some(r=>!r.frame))return draftSummary();
          const dates=coverage();
          if(!dates.length)return result('No matching chart records in this window.');
          if(q==='show pending chart coverage')return result('Dates ranked by selected charts recorded, then recency. Same-day records only.\n'+dates.map(([n,set])=>{
            const absent=rows.filter((r,i)=>!set.has(i)).map(chartName);
            return date(n)+' • '+set.size+'/'+rows.length+(absent.length?' • missing '+absent.join(', '):' • all recorded');
          }).join('\n'));
          const requested=q.split(' on ')[1];
          const match=dates.find(([n,set])=>set.size===rows.length&&(!requested||date(n)===requested));
          if(!match)return result('Choose a YYYY-MM-DD date with all selected charts recorded. Say “show pending chart coverage”.');
          intervalDraft=null;
          return historyReplay(rows.map((r,i)=>match[1].get(i)));
        }
        if(q==='cancel pending charts'){intervalDraft=null;return result('Pending chart choices cleared.');}
        if(q==='review pending charts')return draftSummary();
        if(q.startsWith('preview prep pending charts')){
          if(rows.some(r=>!r.frame))return draftSummary();
          const plan=recordedPrep(rows.map(r=>({k:r.market,tf:r.frame})),intervalDraft.stamp,q.split(' reading ')[1]);
          intervalDraft=null;return plan;
        }
        if(q==='preview pending charts'){
          if(rows.some(r=>!r.frame))return draftSummary();
          const preview=historyPreview(rows.map(r=>({k:r.market,tf:r.frame})),intervalDraft.stamp);
          intervalDraft=null;return preview;
        }
        if(q==='open pending charts'){
          if(rows.some(r=>!r.frame))return draftSummary();
          intervalDraft=null;return fromRecords(rows);
        }
        if(q.startsWith('prep pending charts')){
          if(rows.some(r=>!r.frame))return draftSummary();
          const bundle=preparation(rows.map(r=>r.market+' '+r.frame).join(' and ')+q.slice('prep pending charts'.length));
          if(bundle.do!=='chartBundle')return result('Unable to prepare this selection.');
          bundle.steps[0].fromHistory=true;
          intervalDraft=null;
          return {steps:bundle.steps};
        }
        if((m=/^explain pending intervals for (.+)$/.exec(q))){
          const market=symbol(m[1]);
          if(!rows.some(r=>r.market===market))return result('Choose a listed market.');
          const counts=ranked(windowRecords().filter(r=>r.market===market),r=>r.frame);
          return result(D.called(market)+' • individual interval records in the requested window\n'+
            (counts.map(r=>r.name+' • '+r.days.size+(r.days.size===1?' day':' days')+' • latest '+date(Math.max(...r.days))).join('\n')||'No matching records.'));
        }
        const {past,future}=intervalDraft;
        if(q==='undo pending chart edit'||q==='redo pending chart edit'){
          const [from,to]=q.startsWith('undo')?[past,future]:[future,past];
          if(!from.length)return result('No matching pending edit available.');
          to.push(rows);intervalDraft.rows=from.pop();
          return draftSummary();
        }
        const before=structuredClone(rows);
        if(q==='reset pending charts')rows.splice(0,rows.length,...structuredClone(intervalDraft.original));
        else if(q==='suggest pending interval changes'){
          if(rows.length<2||rows.some(r=>!r.frame))return result('Choose intervals for at least two markets first.');
          const dates=coverage(),base=dates.filter(([,set])=>set.size===rows.length).length,records=windowRecords(),options=[];
          for(const [i,row] of rows.entries()){
            const matching=new Set(dates.filter(([,set])=>set.size-Number(set.has(i))===rows.length-1).map(([n])=>n));
            const alternatives=ranked(records.filter(r=>r.market===row.market&&r.frame!==row.frame&&matching.has(r.day)),r=>r.frame);
            for(const alt of alternatives)if(alt.days.size>base)options.push({i,frame:alt.name,count:alt.days.size});
          }
          if(!options.length)return result('No single interval change increases the number of shared dates.');
          return result('Current shared dates • '+base+'. Each alternative changes one chart only.\n'+options.sort((a,b)=>b.count-a.count).map(o=>D.called(rows[o.i].market)+' '+rows[o.i].frame+' → '+o.frame+' • '+o.count+' shared dates').join('\n'));
        }else if((m=/^match pending charts to (.+)$/.exec(q))){
          const records=windowRecords().filter(r=>date(r.day)===m[1]),issues=[],choices=[];
          for(const row of rows){
            const frames=new Set(records.filter(r=>r.market===row.market).map(r=>r.frame));
            if(frames.has(row.frame))choices.push(row.frame);
            else if(frames.size===1)choices.push([...frames][0]);
            else issues.push(D.called(row.market)+(frames.size?' has multiple intervals.':' has no record on that date in this window.'));
          }
          if(issues.length)return result(issues.join('\n')+'\nPending charts unchanged.');
          rows.forEach((row,i)=>{if(row.frame!==choices[i])rows[i]={market:row.market,frame:choices[i]};});
        }else if((m=/^order pending charts (.+)$/.exec(q))){
          const order=m[1].split(/, (?:and )?| and /).map(k=>rows.find(r=>r.market===symbol(k)));
          if(order.length!==rows.length||order.includes(undefined)||new Set(order).size!==rows.length)return result('List each pending market exactly once.');
          rows.splice(0,rows.length,...order);
        }else if(q==='fill missing intervals from matching dates'){
          const anchors=rows.filter(r=>r.frame).length,missing=rows.filter(r=>!r.frame);
          if(!anchors||!missing.length)return result('Choose at least one interval and leave at least one unresolved.');
          const shared=new Set(coverage().filter(([,set])=>set.size===anchors).map(([day])=>day));
          const candidates=windowRecords().filter(r=>shared.has(r.day));
          const issues=[];
          for(const r of missing){
            const choices=ranked(candidates.filter(a=>a.market===r.market),a=>a.frame);
            const top=choices[0]?.days.size||0;
            if(top<2||choices[1]?.days.size===top)issues.push(D.called(r.market));
            else {r.frame=choices[0].name;r.days=top;}
          }
          if(issues.length){
            intervalDraft.rows=before;
            return result('Need one leading interval on at least two matching dates for '+issues.join(', ')+'. Pending charts unchanged.');
          }
        }else if(q==='explain shared pending intervals'||q==='use latest shared pending interval'){
          if(rows.length<2)return result('Choose two or more pending markets.');
          const scores=sharedIntervals(windowRecords(),rows.map(r=>r.market)).filter(r=>r.days);
          if(!scores.length)return result('No same-day interval across all pending markets in this window.');
          if(q==='explain shared pending intervals')return result('Same-day records for all pending markets in this window\n'+scores.map(r=>r.frame+' • '+r.days+' shared dates • '+r.common.map(date).join(', ')).join('\n'));
          const last=Math.max(...scores.map(r=>r.common[0])),choices=scores.filter(r=>r.common[0]===last);
          if(choices.length!==1)return result('Several intervals were shared on '+date(last)+'. Pending charts unchanged.');
          for(const row of rows){row.frame=choices[0].frame;row.latest=last;delete row.days;}
        }else if((m=/^replace pending market (.+?) with (.+)$/.exec(q))){
          const index=rows.findIndex(r=>r.market===symbol(m[1])),dest=chartTarget(m[2]);
          if(index<0||!dest?.market||!dest.frame||rows.some(r=>r.market===dest.market)||v.excluded?.includes(dest.market))
            return result('Choose a listed market and a distinct eligible replacement with an interval.');
          rows[index]={market:dest.market,frame:dest.frame};
        }else if((m=/^add pending chart (.+)$/.exec(q))){
          const dest=chartTarget(m[1]);
          if(!dest?.market||!dest.frame||rows.length>=4||rows.some(r=>r.market===dest.market)||v.excluded?.includes(dest.market))
            return result('Choose a new eligible market and interval within the four-panel limit.');
          rows.push({market:dest.market,frame:dest.frame});
        }else if((m=/^set pending interval for (.+?) to (.+)$/.exec(q))){
          const row=rows.find(r=>r.market===symbol(m[1])),tf=frame(m[2]);
          if(!row||!tf)return result('Choose a listed market and supported interval. Pending charts unchanged.');
          row.frame=tf;row.days=null;delete row.latest;
        }else if((m=/^fill missing intervals with (.+)$/.exec(q))){
          const tf=frame(m[1]);
          if(!tf)return result('Choose a supported interval. Pending charts unchanged.');
          for(const r of rows)if(!r.frame)r.frame=tf;
        }else if((m=/^drop pending market (.+)$/.exec(q))){
          const index=rows.findIndex(r=>r.market===symbol(m[1]));
          if(index<0||rows.length===1)return result('Choose a listed market or cancel pending charts.');
          rows.splice(index,1);
        }else return result('Use “review pending charts” to check the remaining choices.');
        if(JSON.stringify(before)!==JSON.stringify(rows)){
          past.push(before);if(past.length>10)past.shift();future.length=0;
        }
        return draftSummary();
      }
      if((m=/^(open|compare|show|prep) (.+) on my (most used intervals|most common shared interval|latest recorded intervals)(?: (over the last (\d+) days|for this weekday))?$/.exec(q))){
        const markets=m[2].split(/, (?:and )?| and | vs /).map(symbol);
        if(markets.length>4||new Set(markets).size!==markets.length||markets.some(k=>!k||v.excluded?.includes(k)))return result('Choose up to four distinct eligible markets.');
        const rows=[],unclear=[],span=m[5]?Number(m[5]):30,weekday=m[4]==='for this weekday';
        if(span<1||span>30)return result('Choose a window of 1 to 30 days.');
        const eligible=v.charts.filter(r=>markets.includes(r.market)&&r.day>d-span&&(!weekday||r.day<d&&(d-r.day)%7===0));
        const shared=m[3]==='most common shared interval',latest=m[3]==='latest recorded intervals';
        if(shared){
          if(markets.length<2)return result('Name at least two markets to find a shared interval.');
          const scores=sharedIntervals(eligible,markets);
          if(!scores.length||scores[0].days<2)unclear.push('No interval shared by all selected markets on two distinct days.');
          else if(scores[1]?.days===scores[0].days)unclear.push('Shared intervals tie. Choose an interval for this comparison.');
          else for(const market of markets)rows.push({market,frame:scores[0].frame,days:scores[0].days});
        }else for(const k of markets){
          const records=eligible.filter(r=>r.market===k);
          if(latest){
            const last=Math.max(...records.map(r=>r.day));
            const frames=[...new Set(records.filter(r=>r.day===last).map(r=>r.frame))];
            if(frames.length!==1){unclear.push(D.called(k)+(frames.length?' has multiple intervals on its latest recorded date.':' has no matching record.'));continue;}
            rows.push({market:k,frame:frames[0],latest:last});continue;
          }
          const rankedFrames=ranked(records,r=>r.frame);
          const top=rankedFrames[0]?.days.size||0;
          if(top<2){unclear.push(D.called(k)+' needs observations on two distinct days.');continue;}
          const leaders=rankedFrames.filter(r=>r.days.size===top);
          if(leaders.length>1){unclear.push(D.called(k)+' ties on '+leaders.map(r=>r.name).join(', ')+'. Name an interval.');continue;}
          rows.push({market:k,frame:leaders[0].name,days:top});
        }
        if(unclear.length){
          intervalDraft={at:now(),stamp:picksStamp(),past:[],future:[],span,weekday,prep:m[1]==='prep',rows:markets.map(k=>rows.find(r=>r.market===k)||{market:k,frame:null})};
          intervalDraft.original=structuredClone(intervalDraft.rows);
          return result(unclear.join('\n')+'\n'+draftSummary().text);
        }
        if(m[1]==='show')return result(rows.map(r=>chartName(r)+' • '+(latest?date(r.latest):r.days+(shared?' shared dates':' recorded days'))).join('\n'));
        if(m[1]==='prep'){
          const bundle=preparation(rows.map(r=>r.market+' '+r.frame).join(' and '));
          if(bundle.do!=='chartBundle')return result('Unable to prepare this selection.');
          bundle.steps[0].fromHistory=true;
          return {steps:bundle.steps};
        }
        return fromRecords(rows);
      }
      if((m=/^(show|compare) interval shift for (.+) over (\d+) days$/.exec(q))){
        const market=symbol(m[2]),span=Number(m[3]);
        if(!market||v.excluded?.includes(market)||span<2||span>15)return result('Choose an eligible market and a window of 2 to 15 days.');
        const records=v.charts.filter(r=>r.market===market);
        const windows=[d-span,d].map(end=>ranked(records.filter(r=>r.day>end-span&&r.day<=end),r=>r.frame));
        if(windows.some(w=>!w.length||w[0].days.size<2||w[0].days.size===w[1]?.days.size))return result('Each window needs one leading interval recorded on at least two days.');
        const [prior,current]=windows.map(w=>w[0]);
        const summary=D.called(market)+' • previous '+span+' days: '+prior.name+' on '+prior.days.size+' days • latest '+span+' days: '+current.name+' on '+current.days.size+' days.';
        if(m[1]==='show'||prior.name===current.name)return result(summary);
        return fromRecords([prior,current].map(r=>({market,frame:r.name})));
      }
      if((m=/^(compare|show) latest vs most used interval for (.+)$/.exec(q))){
        const k=symbol(m[2]);
        if(!k||v.excluded?.includes(k))return result('Choose one eligible market.');
        const records=v.charts.filter(r=>r.market===k),frames=ranked(records,r=>r.frame);
        if(!frames.length||frames[0].days.size<2)return result('No interval recorded on two separate days.');
        const last=Math.max(...records.map(r=>r.day));
        const latest=frames.filter(r=>r.days.has(last));
        if(latest.length!==1||frames[0].days.size===frames[1]?.days.size)return result('Several intervals tie. Show your frequent timeframes to choose.');
        if(latest[0]===frames[0])return result('Latest and most used match: '+D.called(k)+' '+frames[0].name+'.');
        if(m[1]==='show')return result(D.called(k)+' • latest '+latest[0].name+' on '+date(last)+' • most used '+frames[0].name+' on '+frames[0].days.size+' recorded days.');
        return fromRecords([latest[0],frames[0]].map(r=>({market:k,frame:r.name})));
      }
      if((m=/^what timeframe do i use for (.+)$/.exec(q))){
        const k=symbol(m[1]);if(!k)return result('Choose one known market.');
        const groups=ranked(v.charts.filter(r=>r.market===k),r=>r.frame);
        if(!groups.length)return result('No observations for '+D.called(k)+'.');
        const top=groups[0].days.size;
        return result(D.called(k)+' • most recorded timeframes — '+groups.filter(g=>g.days.size===top).map(g=>g.name).join(', ')+' • '+top+' distinct days each.');
      }
      if(q==='compare chart weeks'){
        const lines=ranked(v.charts.filter(r=>r.day>d-14),chartName).map(a=>{
          const current=[...a.days].filter(n=>n>d-7).length;
          return a.name+' • '+(a.days.size-current)+' → '+current;
        });
        return result('Recorded days per chart, previous seven → latest seven.\n'+(lines.join('\n')||'None yet.'));
      }
      if(q==='which chart habits have faded'){
        const rows=habits(v).filter(a=>a.days.size>=3&&Math.max(...a.days)<=d-7);
        return result(numbered(rows,a=>a.name+' • last recorded '+date(Math.max(...a.days))));
      }
      if(q==='does my usual chart match my habits'){
        const pref=prefs();if(!pref.market)return result('No usual chart saved.');
        const groups=habits(v),leader=groups[0];
        if(!leader||leader.days.size<3)return result('No chart has three recorded days yet.');
        const count=v.charts.filter(r=>r.market===pref.market&&r.frame===pref.frame).length;
        return result(chartName(pref)+' • '+count+' recorded days. '+(count===leader.days.size?'Joint or sole leader.':'Most recorded — '+leader.name+' on '+leader.days.size+' days.')+' Preference unchanged.');
      }
      if((m=/^remove chart record (\d+)$/.exec(q))){
        if(!v.charts[m[1]-1])return bad();v.charts.splice(m[1]-1,1);return write('Chart record removed.');
      }
      if(q==='market breakdown'||q==='timeframe breakdown'){
        const groups=ranked(v.charts,r=>q.startsWith('market')?D.called(r.market):r.frame);
        return result(numbered(groups,r=>r.name+' • '+r.days.size+' days'));
      }
      if(q==='habit evidence')return result(numbered(habits(v),r=>r.name+' • '+[...r.days].map(date).join(', ')));
      const span=(rows,n,offset=0)=>rows.filter(r=>r.day>d-offset-n&&r.day<=d-offset);
      const summary=(n,offset=0)=>{
        const tasks=span(x.plan,n,offset);
        return ['Tasks completed '+tasks.filter(r=>r.done).length+'/'+tasks.length,
          'Goals completed '+span(x.finished,n,offset).length,'Wins logged '+span(x.log,n,offset).filter(r=>r.kind==='win').length,
          'Mistakes logged '+span(v.notes,n,offset).length,'Days above trade count '+span(v.caps,n,offset).length,
          'Feeling entries '+span(checkState(v).entries,n,offset).length].join('\n');
      };
      if(q==='review yesterday')return result('Yesterday • '+date(d-1)+'\n'+summary(1,1));
      if(q==='morning coaching brief'){
        const lesson=x.log.filter(r=>r.kind==='lesson').pop();
        return result(['Focus — '+(v.goals[0]||'No active goal'),'Next task — '+(today.find(r=>!r.done)?.text||'No pending task'),'Last lesson — '+(lesson?.text||'None yet')].join('\n'));
      }
      if(q==='daily review')return result('Today • '+date(d)+'\n'+summary(1));
      if(q==='weekly review')return result('Last seven days\n'+summary(7));
      if(q==='monthly review')return result('Last 30 days\n'+summary(30));
      if(q==='compare weeks')return result('Last seven days\n'+summary(7)+'\nPrevious seven days\n'+summary(7,7));
      if((m=/^review (wins|lessons)(?: page (\d+))?$/.exec(q)))return logView(r=>r.kind===m[1].slice(0,-1),Number(m[2]||1));
      if(q==='feeling breakdown')return result(numbered(ranked(checkState(v).entries,r=>r.label),r=>r.name+' • '+r.days.size+' days'));
      if(q==='planning streak')return result(streak(x.plan.map(r=>r.day))+' consecutive planning days through today.');
      if(q==='reflection streak')return result(streak(x.log.map(r=>r.day))+' consecutive reflection days through today.');
      if(q==='memory inventory')return result(Object.entries({goals:v.goals,memories:mem,plans:x.plan,templates:x.template,reflections:x.log,responses:x.rules,completed:x.finished,charts:v.charts,mistakes:v.notes,limits:v.caps,feelings:checkState(v).entries}).map(([k,a])=>k+' • '+a.length).join('\n'));
      if(q==='forget plan history'){x.plan=[];return write('Plan history cleared. Template preserved.');}
      if(q==='forget goal progress'){x.goals.forEach(r=>r.days=[]);return write('Progress cleared. Goals and deadlines preserved.');}
      if(q==='forget goals'){v.goals=[];x.goals=[];x.finished=[];return write('Goals and completed history cleared.');}
      if(q==='clear recent topic')return {...result(remember(null)?'Recent tab topic cleared.':'Could not clear this tab.'),resetTopic:true};
      if(q==='coaching help')return result('Try “call me Alex”, “remember about me I like checklists”, “goal dashboard”, “plan today Review notes”, “log win Stayed patient”, “weekly review” or “memory inventory”.');
      if(/^(?:remember about me|edit memory|call me|set greeting to|log (?:win|lesson|reflection|challenge|gratitude)|edit reflection|plan today|next step for goal|rename goal|correct mistake|when i .+, remind me to)(?: |$)/.test(q))
        return result('I need a little more detail. Say “coaching help” for examples.');
      return null;
    }
    function reviewResponse(rule){
      const votes=new Map(),today=day();
      for(const r of Array.isArray(rule.ratings)?rule.ratings:[]){
        if(Number.isInteger(r?.day)&&r.day<=today&&r.day>today-30&&typeof r.helped==='boolean')votes.set(r.day,r.helped);
      }
      const latest=[...votes.keys()].sort((a,b)=>b-a).slice(0,2);
      return latest.length===2&&latest.every(d=>!votes.get(d));
    }
    function sharedContext(v,days,label){
      const p=v.personal?.profile||{};
      if(!v.on||days.size<3||p.brief||p.discreet||p.skipDay===day()||quiet(p))return [];
      const candidates=[],today=day();
      const muted=new Set(v.notes.filter(n=>n.label.toLowerCase()===label.toLowerCase()&&Array.isArray(n.muted)).flatMap(n=>n.muted));
      function add(kind,name,events,observed){
        if(muted.has(kind)||!events.has(today))return;
        const common=[...events].filter(d=>days.has(d)).sort((a,b)=>a-b);
        if(common.length<3||common.length*2<=days.size)return;
        const other=observed?.filter(d=>!days.has(d))||[];
        const count=other.filter(d=>events.has(d)).length;
        const comparable=observed?.filter(d=>days.has(d)).length||0;
        if(other.length>=3&&count*comparable>=common.length*other.length)return;
        const baseline=other.length>=3?' • '+count+' of '+other.length+' other recorded '+kind+' days without this label':'';
        candidates.push({kind,name,common,total:events.size,baseline});
      }
      add('limit','Trade count above your limit',new Set(v.caps.map(n=>n.day)));
      const c=checkState(v);
      if(c.enabled&&!c.quiet){
        const recorded=[...new Set(c.entries.map(r=>r.day))];
        for(const row of ranked(c.entries,r=>r.label))add('check-in','Self-reported feeling “'+row.name+'”',row.days,recorded);
      }
      const visible=v.excluded?.length?v.charts.filter(r=>!v.excluded.includes(r.market)):v.charts;
      const chartDays=[...new Set(visible.map(r=>r.day))];
      for(const row of habits({charts:visible}))add('chart','Requested '+row.name,row.days,chartDays);
      return candidates.sort((a,b)=>b.common.length-a.common.length||a.total-b.total);
    }
    function mistakeFeedback(v,label){
      const days=new Set(v.notes.filter(n=>n.label.toLowerCase()===label.toLowerCase()).map(n=>n.day));
      const today=day();
      if(days.size<2)return '';
      let run=1;
      while(days.has(today-run))run++;
      const history=run>1?run+' consecutive days logged.':'Previous log: '+date(Math.max(...[...days].filter(n=>n<today)))+'.';
      const best=sharedContext(v,days,label)[0];
      if(recentMistake)recentMistake.kind=best?.kind;
      return '\nYou logged this on '+days.size+' distinct days in the last 30. '+history+
        (best?'\n'+best.name+' on '+best.common.length+' of those '+days.size+' days. Same-day overlap alone cannot establish a cause. Ask “which days overlapped?”':'');
    }
    function readingFor(v,label){
      return v.notes.find(n=>n.label.toLowerCase()===label.toLowerCase()&&clean(n.reading)&&n.reading.length<=90)?.reading;
    }
    function readingOffer(v,item){
      const topic=readingFor(v,item.label),focus=recentMistake;
      if(!topic||!focus)return null;
      return {topic,valid:()=>{
        if(recentMistake!==focus||now()<focus.at||now()-focus.at>=120000||day()!==focus.day)return false;
        const fresh=loadLessons(),latest=fresh.notes.at(-1);
        return latest?.day===focus.day&&latest.label===focus.label&&readingFor(fresh,focus.label)===topic;
      }};
    }
    function logSummary(v,item,prefix,at){
      const value=item.label,rule=v.personal?.rules.find(r=>r.text.toLowerCase()===value.toLowerCase());
      recentMistake={at,day:item.day,label:value,action:rule&&!rule.paused?rule.action:null,count:v.notes.length};
      const feedback=mistakeFeedback(v,value);
      let text=prefix+feedback;
      if(rule&&!rule.paused){
        text+=reviewResponse(rule)?'\nYou marked this reminder unhelpful on both recent rated days. Say “change that reminder to …” or “pause that mistake reminder”.':'\nYour reminder — '+rule.action;
      }else if(!rule&&feedback)text+='\nSay “next time, remind me to …” to save a response.';
      return {text,reading:readingOffer(v,item)};
    }
    function followMistake(text,q,focus){
      const teach=/^next time,? remind me to (.+)$/i.exec(text.trim());
      const fix=/^correct that mistake to (.+)$/i.exec(text.trim());
      const vote=/^that reminder (helped|did not help|didn['\u2019]t help)$/.exec(q);
      const revise=/^change that reminder to (.+)$/i.exec(text.trim());
      const pause=q==='pause that mistake reminder';
      const explain=q==='which days overlapped';
      const dismiss=q==='that overlap is irrelevant';
      const restore=q==='restore overlaps for that mistake';
      const link=/^link that mistake to library topic (.+)$/i.exec(text.trim());
      const unlink=q==='unlink that mistake from my library';
      if(!link&&!unlink&&!dismiss&&!restore&&!explain&&!teach&&!fix&&!vote&&!revise&&!pause&&q!=='undo that mistake log')return;
      const reply=text=>({private:true,text});
      if(!focus||now()<focus.at||now()-focus.at>=120000||focus.day!==day())return reply('Log a mistake first, then follow up within two minutes.');
      const v=loadLessons(),item=v.notes.at(-1);
      if(!item||item.label!==focus.label||item.day!==focus.day||v.notes.length!==focus.count)return reply('The log changed. Check mistake history first.');
      let message;
      if(link||unlink){
        const topic=link?.[1].trim();
        if(link&&(/[\u202a-\u202e\u2066-\u2069]/.test(topic)||!terms(topic).length||new Set(words(topic).filter(w=>!libraryStop.has(w))).size>16)){
          recentMistake=focus;
          return reply('Use up to 16 distinct words without hidden direction changes. The earlier link is unchanged.');
        }
        if(link&&(!clean(topic)||topic.length>90||!/[\p{L}\p{N}]/u.test(topic)))return reply('Choose a specific topic up to 90 characters.');
        for(const n of v.notes)if(n.label.toLowerCase()===item.label.toLowerCase())delete n.reading;
        if(link)item.reading=topic;
        if(!storeLessons(v))return reply('I couldn’t save that change on this device.');
        recentMistake=focus;
        return {...reply(link?'Linked while this log is retained. Only the topic is searched when you click.':'Library link removed. Your log is unchanged.'),reading:readingOffer(v,item)};
      }
      if(dismiss||restore){
        const same=v.notes.filter(n=>n.label.toLowerCase()===item.label.toLowerCase());
        if(restore){
          for(const n of same)delete n.muted;
        }else{
          if(!focus.kind||!sharedContext(v,new Set(same.map(n=>n.day)),item.label).some(r=>r.kind===focus.kind))return reply('No current overlap to dismiss.');
          item.muted=[...new Set([...(Array.isArray(item.muted)?item.muted:[]),focus.kind])];
        }
        if(!storeLessons(v))return reply('I couldn’t save that change on this device.');
        recentMistake={...focus,kind:null};
        return reply(restore?'Overlap suggestions restored for this label.':'Paused '+focus.kind+' overlaps for this mistake while today’s entry remains in the 30-day log. Say “restore overlaps for that mistake” to reverse this.');
      }
      if(explain){
        const days=new Set(v.notes.filter(n=>n.label.toLowerCase()===item.label.toLowerCase()).map(n=>n.day));
        const rows=sharedContext(v,days,item.label);
        recentMistake=focus;
        return reply(rows.length?'Recorded on the same dates as “'+item.label+'” in the last 30 days:\n'+rows.slice(0,3).map(r=>r.name+' — '+r.common.map(date).join(', ')+' ('+r.common.length+' of '+r.total+' recorded days for this activity)'+r.baseline).join('\n'):'No eligible shared pattern to show.');
      }
      if(vote||revise||pause){
        const x=personal(v),rule=x.rules.find(r=>r.text.toLowerCase()===focus.label.toLowerCase());
        if(!focus.action||!rule||rule.paused||rule.action!==focus.action)return reply('No matching active reminder. Check your saved responses.');
        if(vote){
          const d=day(),helped=vote[1]==='helped';
          rule.ratings=(Array.isArray(rule.ratings)?rule.ratings:[]).filter(r=>Number.isInteger(r?.day)&&r.day>d-30&&r.day<d&&typeof r.helped==='boolean');
          rule.ratings.push({day:d,helped});
          message='Feedback saved for “'+rule.text+'”.'+(helped?'':' You can say “change that reminder to …” or “pause that mistake reminder”.');
        }else if(revise){
          const action=revise[1].trim();
          if(!clean(action))return reply('Use 1 to 160 characters.');
          if(rule.action===action)return reply('This is already your reminder.');
          rule.action=action;delete rule.ratings;
          message='Updated your reminder for “'+rule.text+'”. Feedback for the old wording was cleared.';
        }else{
          rule.paused=true;
          message='Paused the reminder for “'+rule.text+'”. Your log is unchanged.';
        }
        v.personal=x;
        if(!storeLessons(v))return reply('I couldn’t save that change on this device.');
        if(vote)recentMistake=focus;
        return reply(message);
      }
      if(teach){
        const action=teach[1].trim();
        if(!clean(action))return reply('Use 1 to 160 characters.');
        const x=personal(v);
        if(x.rules.some(r=>r.text.toLowerCase()===item.label.toLowerCase()))return reply('A response is already saved for that label. Review it before changing it.');
        if(x.rules.length>=20)return reply('Remove one response first.');
        x.rules.push({text:item.label,action});v.personal=x;
        message='When you log “'+item.label+'”, I’ll remind you to '+action;
      }else if(fix){
        const label=fix[1].trim().replace(/[.!]+$/,'');
        if(!clean(label))return reply('Use 1 to 160 characters.');
        if(v.notes.some(n=>n!==item&&n.day===item.day&&n.label.toLowerCase()===label.toLowerCase()))return reply('Already logged today. The original record is unchanged.');
        if(label.toLowerCase()!==item.label.toLowerCase()){delete item.muted;delete item.reading;}
        item.label=label;
        if(!storeLessons(v))return reply('I couldn’t save that change on this device.');
        return {...logSummary(v,item,'Corrected today’s log to “'+label+'”.',focus.at),private:true};
      }else{
        v.notes.pop();message='Removed today’s log for “'+item.label+'”.';
      }
      if(!storeLessons(v)){recentMistake=null;return reply('I couldn’t save that change on this device.');}
      return reply(message);
    }
    function learning(text,q) {
      const v=loadLessons(), result=text=>({text}), save=msg=>result(storeLessons(v)?msg:'I couldn’t save that change on this device.');
      const personalResult=personalCommands(text,q,v,save,result);
      if(personalResult)return personalResult;
      const check=checkCommands(q,v,save,result);
      if(check)return check;
      const list=()=>v.goals.length?v.goals.map((g,i)=>(i+1)+'. '+g).join('\n'):'No current goals. Say “my goal is to journal every trade”.';
      const status=()=>v.on?'Learning is on.':'Automatic learning is off. Say “learn my habits” to enable it.';
      if(/^(?:learn my habits|start learning|resume learning)$/.test(q)){
        v.on=true;return save('I’ll count chart requests and trade-count overruns on this device for 30 days. Say “show habits”, “show mistakes” or “pause learning”.');
      }
      if(/^(?:pause|stop) learning$/.test(q)){v.on=false;return save('Automatic learning paused. Saved goals and past observations remain.');}
      if(q==='forget all learning')return result(storeLessons(null)?'Goals, habits and mistake records cleared. Automatic learning is off.':'I couldn’t clear learning on this device.');
      if(q==='forget habits'){v.charts=[];return save('Chart history cleared.');}
      if(q==='forget mistakes'){v.caps=[];v.notes=[];return save('Mistake records cleared.');}
      if(/^(?:show (?:my )?goals|my goals|what are my goals)$/.test(q))return result(list());
      const add=/^(?:please +)?(my goal is|add goal|remember my goal is|log mistake|my mistake was)\s*[:—-]?\s+(.+)$/i.exec(text.trim());
      if(add){
        const value=add[2].trim().replace(/\s+/g,' ').replace(/[.!]+$/,'');
        if(!clean(value))return result('Use 1 to 160 characters.');
        if(/mistake/i.test(add[1])){
          if(v.notes.some(x=>x.day===day()&&x.label.toLowerCase()===value.toLowerCase()))return result('Already logged today. I count separate days.');
          v.notes.push({day:day(),label:value});
          if(v.notes.length>300)v.notes.shift();
          if(!storeLessons(v))return result('I couldn’t save that change on this device.');
          return logSummary(v,v.notes.at(-1),'Logged for today — '+value,now());
        }
        goalFocus=null;
        if(v.goals.some(g=>g.toLowerCase()===value.toLowerCase()))return result('Already on your list.\n'+list());
        if(v.goals.length>=10)return result('You have ten goals. Complete or remove one first.');
        v.goals.push(value);
        if(!storeLessons(v))return result('I couldn’t save that change on this device.');
        goalFocus={name:value,at:now()};
        return result('Goal saved on this device.\n'+list());
      }
      const change=/^(complete|remove|forget|prioritize) goal (\d+)$/.exec(q);
      if(change){
        const i=Number(change[2])-1;
        if(!v.goals[i])return result('No goal with that number.\n'+list());
        const [g]=v.goals.splice(i,1);
        if(change[1]==='prioritize')v.goals.unshift(g);
        return save((change[1]==='complete'?'Completed':change[1]==='prioritize'?'First priority':'Removed')+' — '+g+'\n'+list());
      }
      if(/^(?:show (?:my )?habits|what are my habits|what have you learned)$/.test(q)){
        const h=habits(v).filter(x=>x.days.size>=3);
        return result([status(),'Chart requests in the last 30 days',...h.map(x=>x.name+' on '+x.days.size+' days. Try “remember '+x.name+'”.'),
          h.length?'Your saved preference stays unchanged.':'I need the same chart on three separate days before calling it a habit.'].join('\n'));
      }
      if(/^(?:show (?:my )?mistakes|what mistakes do i keep making|review mistakes)$/.test(q)){
        const lines=['Last 30 days • '+status()];
        if(v.caps.length)lines.push('Session trade count exceeded on '+v.caps.length+' day(s). First crossing each day — '+v.caps.map(x=>date(x.day)+' ('+x.count+' vs '+x.limit+')').join(', '));
        for(const x of mistakes(v))lines.push('You logged “'+x.name+'” — '+[...x.days].map(date).join(', '));
        if(v.caps.length<2&&!mistakes(v).some(x=>x.days.size>=2))lines.push('No recurring mistake identified. I look for two separate days.');
        return result(lines.join('\n'));
      }
      if(q==='review my progress')return result(recap()||'No current goals or repeated patterns to review.');
      return null;
    }
    function respond(text, chart, previous) {
      const q = text.toLowerCase().trim().replace(/^please +/, '').replace(/[?!. ]+$/, '').replace(/\s+/g, ' ');
      if(/^(?:forget all learning|forget goals|(?:rename|remove|forget|complete) goal )/.test(q))goalFocus=null;
      const focus=recentMistake;recentMistake=null;
      const follow=followMistake(text,q,focus);
      if(follow)return follow;
      // One short clarification turn. Only a known symbol or an explicit reference can resolve it.
      if(pendingMarket&&(now()<pendingMarket.at||now()-pendingMarket.at>=120000))pendingMarket=null;
      if(q==='what market question is pending')return {private:true,text:pendingMarket?'Waiting for a market for '+pendingMarket.label+'.':'No market question pending.'};
      if(q==='cancel market question'){
        pendingMarket=null;return {private:true,text:'No market question pending.'};
      }
      const resolveQuestion=/^(use market from (goal|chart record) (\d+)|change market question to (trend|levels|price|positioning|news)|check these markets (.+)|show market question sources)$/.exec(q);
      if(resolveQuestion){
        const tell=text=>({private:true,text});
        if(!pendingMarket)return tell('No market question pending. Ask for a price, trend, levels or positioning first.');
        const request=pendingMarket;
        if(resolveQuestion[4]){
          request.label=resolveQuestion[4];request.intent=request.label==='positioning'?'cot':request.label;
          return tell('Now checking '+request.label+'. Which market?');
        }
        if(resolveQuestion[5]){
          const keys=resolveQuestion[5].split(/,\s*(?:and )?| and /).map(symbol);
          if(keys.length<2||keys.length>4||keys.some(k=>!valid(k))||new Set(keys).size!==keys.length)
            return tell('Choose two to four different supported markets. Your question is still pending.');
          pendingMarket=null;
          return {steps:keys.map(market=>({do:'ask',market,ask:{market,intent:request.intent}}))};
        }
        const data=loadLessons(),goals=personal(data).goals;
        const linked=i=>goals.find(g=>g.text===data.goals[i])?.chart?.market;
        const allowed=k=>valid(k)&&!data.excluded?.includes(k);
        if(resolveQuestion[2]){
          const index=Number(resolveQuestion[3])-1;
          const market=resolveQuestion[2]==='goal'?linked(index):data.on&&data.charts[index]?.market;
          if(!allowed(market))return tell('That source is unavailable. Name a market or choose another record.');
          pendingMarket=null;return {ask:{market,intent:request.intent}};
        }
        const sources=[];
        for(const [label,key] of [['Current chart',symbol(chart)],['Saved preference',prefs().market]])if(allowed(key))sources.push(label+' • '+D.called(key));
        data.goals.forEach((_,i)=>{const key=linked(i);if(allowed(key))sources.push('Goal '+(i+1)+' • '+D.called(key));});
        if(data.on){
          const seen=new Set();
          for(let i=data.charts.length-1;i>=0&&seen.size<4;i--){
            const key=data.charts[i].market;
            if(!allowed(key)||seen.has(key))continue;
            seen.add(key);sources.push('Chart record '+(i+1)+' • '+D.called(key));
          }
        }
        return tell((sources.join('\n')||'No eligible sources. Name a market.')+'\n'+Math.ceil((request.at+120000-now())/1000)+' seconds left.');
      }
      if(pendingMarket){
        const request=pendingMarket;
        pendingMarket=null;
        const reference=q==='this chart'||q==='my usual market';
        const market=q==='this chart'?symbol(chart):q==='my usual market'?prefs().market:symbol(q);
        if(market)return {ask:{market,intent:request.intent}};
        if(reference){
          pendingMarket=request;
          return {private:true,text:'That reference is unavailable. Name the market for '+request.label+'.'};
        }
      }
      // These read-only topic questions and chart commands never need the personal journal.
      const marketOnly=/^(?:(?:and |what about |what is |what's )?(?:the |its )?(?:trend|levels?|price|support|resistance|news|positioning)(?: (?:on|for) (?:this chart|it|my usual market))?|where were we|show recent market topics|which market will you use|open my usual chart)$/.test(q);
      if(!marketOnly&&/^(?:open|show|what is the (?:trend|price) (?:on|of)) [a-z0-9/ -]+$/.test(q)){
        const rawMarket=q.replace(/^(?:open|show|what is the (?:trend|price) (?:on|of)) /,'').replace(/(?: (?:1m|5m|15m|30m|1h|4h|1d|1w))?(?: chart)?$/,'');
        if(symbol(rawMarket))return null;
      }
      const local=marketOnly?null:learning(text,q);
      if(local)return {...local,private:true};
      const p = prefs(), t = read(tab), active = symbol(chart);
      const stored = freshTopic(t);
      const topic = stored && (!active || active === t.chart) ? t : null;
      earlier=stored?earlier.filter(freshTopic):[];
      const topics=stored?[t,...earlier]:[];
      const localText=text=>({private:true,text});
      const repeatTopic=r=>r?{ask:{market:r.market,intent:r.intent}}:localText('No matching recent market topic.');
      if(q==='show recent market topics')return localText(topics.map((r,i)=>(i+1)+'. '+topicName(r)+' • '+Math.floor((now()-r.at)/60000)+' min ago').join('\n')||'No recent market topics.');
      if(q==='forget earlier market topics'){earlier=[];return localText('Earlier topics cleared. The current topic is unchanged.');}
      if(q==='which market will you use'){
        const k=topic?.market||active||p.market;
        return localText(k?D.called(k)+' — '+(topic?'recent discussion':active?'active chart':'saved chart preference')+'.':'No market selected. Name a market or select a chart.');
      }
      if(q==='how long will you remember this topic')return localText(stored?'About '+Math.ceil((1800000-now()+t.at)/60000)+' minutes left in this tab.':'No recent market topic.');
      if(q==='refresh my last market question')return repeatTopic(topics[0]);
      if(q==='back to the previous market')return repeatTopic(earlier.find(r=>r.market!==t.market));
      if(q==='same question on this chart'||q==='same question on my usual market'){
        const k=q.endsWith('chart')?active:p.market;
        if(!k)return localText(q.endsWith('chart')?'No active chart available.':'No usual market saved.');
        return stored?repeatTopic({market:k,intent:t.intent}):repeatTopic(null);
      }
      const multiTopic=/^(preview charts for|revisit|show gaps for|check missing readings for|use first question for) market topics (\d+(?:(?:, *(?:and )?| and )\d+)+)(?: on (.+))?$/.exec(q);
      if(multiTopic){
        const [,op,numbers,intervals]=multiTopic;
        const ids=numbers.match(/\d+/g).map(Number),rows=ids.map(n=>topics[n-1]);
        if(ids.length>4||new Set(ids).size!==ids.length||rows.some(r=>!r))return localText('Choose two to four distinct numbers from “show recent market topics”.');
        const markets=[...new Set(rows.map(r=>r.market))];
        if(op==='preview charts for'){
          const frames=(intervals||'').split(/, *(?:and )?| and /).map(frame);
          if(!frames.every(Boolean)||frames.length!==1&&frames.length!==rows.length)
            return localText('Choose one supported interval for all topics or one per selected topic.');
          const list=rows.map((r,i)=>({k:r.market,tf:frames[i]||frames[0]}));
          if(new Set(list.map(p=>p.k+':'+p.tf)).size!==list.length)return localText('These topics duplicate a chart. Choose separate intervals or different markets.');
          const preview=historyPreview(list,null),stamp=xs=>JSON.stringify(xs.map(r=>[r.market,r.intent,r.at])),initial=stamp(topics);
          HISTORY_SOURCES.set(preview.steps[0],()=>{
            const last=read(tab);
            return freshTopic(last)&&stamp([last,...earlier.filter(freshTopic)])===initial;
          });
          return preview;
        }
        if(intervals)return localText('Use intervals only with “preview charts for market topics”.');
        const readTopics=items=>({steps:items.map(({market,intent})=>({do:'ask',market,ask:{market,intent}}))});
        if(op==='revisit')return readTopics(rows);
        if(markets.length<2)return localText('Choose at least two different markets.');
        if(op==='use first question for')return readTopics(markets.map(market=>({market,intent:rows[0].intent})));
        const intents=[...new Set(rows.map(r=>r.intent))];
        const gaps=markets.flatMap(market=>intents.filter(intent=>!rows.some(r=>r.market===market&&r.intent===intent)).map(intent=>({market,intent})));
        if(!gaps.length)return localText('Every selected market already has every selected topic type.');
        if(op==='show gaps for')return localText('Missing from the selection\n'+gaps.map(topicName).join('\n'));
        if(gaps.length>8)return localText('More than eight missing readings. Select fewer topics.');
        return readTopics(gaps);
      }
      const revisit=/^(revisit|price for|trend for|levels for|news for|positioning for) market topic (\d+)$/.exec(q);
      if(revisit){
        const r=topics[Number(revisit[2])-1];
        if(!r||revisit[1]==='revisit')return repeatTopic(r);
        const what=revisit[1].split(' ')[0];
        return repeatTopic({market:r.market,intent:what==='positioning'?'cot':what});
      }
      const correction=/^(?:i meant|no,? i meant|actually use) (.+)$/.exec(q);
      if(correction&&stored&&symbol(correction[1]))return repeatTopic({market:symbol(correction[1]),intent:t.intent});
      const historyFilter=/^market topics for (.+)$/.exec(q);
      if(historyFilter){
        const k=symbol(historyFilter[1]);
        const lines=topics.map((r,i)=>r.market===k?(i+1)+'. '+topicName(r):'').filter(Boolean);
        return localText(lines.join('\n')||'No matching recent market topic.');
      }
      const chartFromTopic=/^open market topic (\d+) on (\S+)$/.exec(q);
      if(chartFromTopic){
        const r=topics[Number(chartFromTopic[1])-1],frame=chartFromTopic[2];
        if(!r)return localText('No matching recent market topic.');
        if(!Object.hasOwn(TF_NAME,frame))return localText('Choose a supported timeframe, such as 15m or 1h.');
        return {steps:[{do:'chart',market:r.market,frame}]};
      }
      const omit=/^forget market topic (\d+)$/.exec(q);
      if(omit){
        const index=Number(omit[1])-1;
        if(!topics[index])return localText('No matching recent market topic.');
        if(index>0)earlier.splice(index-1,1);
        else{
          const next=earlier[0];
          if(!write(tab,next?{...next,chart:active}:null))return localText('I couldn’t update this tab.');
          earlier.shift();
        }
        return {...localText('Market topic removed.'),resetTopic:index===0};
      }
      const returnTo=/^resume my last question about (.+)$/.exec(q);
      if(returnTo)return repeatTopic(topics.find(r=>r.market===symbol(returnTo[1])));
      const label = () => p.market ? D.called(p.market) + ' ' + p.frame : '';
      const reply = text => ({text});
      const save = msg => reply(write(disk, p) ? msg : 'I couldn’t save that on this device. Check browser storage.');
      let m;
      if ((m = /^remember (?:that )?(?:(?:my (?:usual |default )?chart is|i (?:watch|prefer|trade)) )?(.+?) (?:on )?(1m|5m|15m|30m|1h|4h|1d|1w)$/.exec(q))) {
        const market = symbol(m[1]);
        if (!market) return reply('Please name one market and timeframe, like “remember gold 15m”.');
        p.market = market; p.frame = m[2];
        return save('I’ll remember ' + label() + ' on this device. Say “open my usual chart” to use it.');
      }
      if (/^(?:show (?:my |your )?memory|what do you remember(?: about me)?|my preferences)$/.test(q))
        return reply('Chart preference: ' + (label() || 'none') + '. Session heads-up: ' + (p.city || 'off') +
          '. Say “remember gold 15m”, “give me a London heads-up” or “forget my preferences”. Say “show goals”, “show habits” or “show mistakes” to review learning. Say “show check-ins” for feelings.');
      if (/^forget (?:my )?(?:preferences|usual chart)$/.test(q)) {
        delete p.market; delete p.frame;
        if (q.endsWith('preferences')) return reply(write(disk, null) ? 'Chart preference cleared and session heads-up off.' : 'I couldn’t clear preferences on this device.');
        return save(p.city ? 'Chart preference cleared.' : 'Chart preference cleared and session heads-up off.');
      }
      if (/^open my (?:usual|default) chart$/.test(q))
        return p.market ? {steps:[{do:'chart', market:p.market, frame:p.frame}]} : reply('Tell me your usual chart first, like “remember gold 15m”.');
      if ((m = /^(?:give me a|enable|turn on) (london|new york|asia|tokyo) (?:session )?heads[- ]up$/.exec(q))) {
        p.city = cities.find(c => c.toLowerCase() === m[1]) || 'Asia';
        return save('I’ll give you a heads-up in the 15 minutes before each ' + p.city + ' open while this page is visible. Say “stop session heads-ups” to turn it off.');
      }
      if (/^(?:stop|disable|turn off) (?:session )?heads[- ]ups?$/.test(q)) {
        delete p.city; return save('Session heads-ups are off.');
      }
      if (/^(?:what were we (?:discussing|talking about)|where were we)$/.test(q))
        return reply(stored ? 'We were discussing ' + D.called(t.market) + ' (' + t.intent + ').' : 'No recent market topic in this tab.');
      if ((m = /^(?:and |what about |what is |what's )?(?:the |its )?(trend|levels?|price|support|resistance|news|positioning)(?: (?:on|for) (this chart|it|my usual market))?$/.exec(q))) {
        const k = m[2] === 'this chart' ? active : m[2] === 'my usual market' ? p.market : topic?.market || active || p.market;
        if (!k && m[1] === 'news' && !m[2]) return null;
        const intent=({level:'levels',support:'levels',resistance:'levels',positioning:'cot'})[m[1]] || m[1];
        if (!k){
          pendingMarket={intent,label:m[1],at:now()};
          return localText('Which market should I check for '+m[1]+'? Reply with a name like “gold”.');
        }
        return {ask:{market:k,intent}};
      }
      if ((m = /^(?:and|same for|how about|what about) (.+)$/.exec(q)) && symbol(m[1]) && topic && (!previous || safe.includes(previous.intent)))
        return {ask:{market:symbol(m[1]), intent:topic.intent}};
      return null;
    }
    function nudge() {
      const p = prefs(), at = now();
      if (!p.city||quiet(personal(loadLessons()).profile)) return;
      const open = D.opens(p.city, at);
      if (!open || open <= at || open - at > 900000 || open === p.sent) return;
      p.sent = open;
      if (!write(disk, p)) return;
      const mins = Math.ceil((open - at) / 60000);
      return p.city + ' opens in ' + mins + (mins === 1 ? ' minute.' : ' minutes.') +
        (p.market ? ' Your usual chart is ' + D.called(p.market) + ' ' + p.frame + '. Say “open my usual chart”.' : ' Say “brief me” for a rundown.');
    }
    // Return only validated display labels, never raw prompts, portfolio values or file text.
    function referenceSubject(what,chart){
      const source=CHART_SUBJECT.exec(what);
      if(source){
        const v=loadLessons(),x=personal(v);
        const allowed=r=>r&&valid(r.market)&&!v.excluded?.includes(r.market)&&Object.hasOwn(TF_NAME,r.frame);
        const goal=n=>x.goals.find(r=>r.text===v.goals[Number(n)-1]);
        let label;
        if(source[3]){
          const chart=goal(source[3])?.chart;
          if(allowed(chart))label=D.called(chart.market)+' '+chart.frame;
        }else if(v.on){
          if(source[2]){
            const chart=v.charts[Number(source[2])-1];
            if(allowed(chart))label=D.called(chart.market)+' '+chart.frame;
          }else{
            const today=day(),records=v.charts.filter(r=>allowed(r)&&r.day<=today&&r.day>today-30);
            if(what.endsWith('my chart check-in')){
              if(!currentVisitGoals(v,goalTip).length)return null;
              label=D.called(goalTip.market)+' '+goalTip.frame;
            }else if(source[10]||what.endsWith('all reminder panels')){
              const tips=panelTips.filter(t=>!t.dismissed&&(!source[10]||t.panel===Number(source[10])));
              if(tips.length<(source[10]?1:2))return null;
              const labels=[];
              for(const t of tips){
                if(t.today!==today||now()<t.at||now()-t.at>=120000||!records.some(r=>r.day===today&&r.market===t.market&&r.frame===t.frame))return null;
                const current=chartReminder(v,t.market,t.frame);
                if(current?.rule.text!==t.label||current.rule.action!==t.action)return null;
                labels.push(D.called(t.market)+' '+t.frame);
              }
              label=labels.join(' and ');
            }else if(source[11]){
              const note=v.notes[Number(source[11])-1];
              if(!note)return null;
              const rows=habits({charts:records.filter(r=>r.day===note.day-1)});
              if(rows.length===1)label=rows[0].name;
            }else if(source[12]||source[13]){
              const item=goal(source[12]||source[13]);
              if(!item)return null;
              let candidates;
              if(source[12]){
                const days=new Set(item.days||[]);
                candidates=records.filter(r=>days.has(r.day-1));
              }else{
                const link=item.chart;
                if(!allowed(link))return null;
                const linked=r=>r.market===link.market&&r.frame===link.frame;
                const days=new Set(records.filter(linked).map(r=>r.day));
                candidates=records.filter(r=>!linked(r)&&days.has(r.day));
              }
              const rows=habits({charts:candidates});
              if(rows[0]?.days.size>=2&&rows[0].days.size!==rows[1]?.days.size)label=rows[0].name;
            }else if(what.endsWith('my chart reminder')){
              const tip=chartTip;
              if(!tip||tip.today!==today||now()<tip.at||now()-tip.at>=120000||
                !records.some(r=>r.day===today&&r.market===tip.market&&r.frame===tip.frame))return null;
              const match=chartReminder(v,tip.market,tip.frame);
              if(match?.rule.text!==tip.label||match.rule.action!==tip.action)return null;
              if(what.endsWith('alternate interval for my chart reminder')){
                const days=new Set(match.shared);
                const rows=habits({charts:records.filter(r=>r.market===tip.market&&r.frame!==tip.frame&&days.has(r.day))});
                if(rows[0]?.days.size>=2&&rows[0].days.size!==rows[1]?.days.size)label=rows[0].name;
              }else label=D.called(tip.market)+' '+tip.frame;
            }else if(source[7]){
              const note=v.notes[Number(source[7])-1];
              if(!note)return null;
              const rows=habits({charts:records.filter(r=>r.day===note.day+1)});
              if(rows.length===1)label=rows[0].name;
            }else if(source[8]){
              const note=v.notes[Number(source[9])-1],progress=new Set(goal(source[8])?.days||[]);
              if(!note||progress.size<2)return null;
              const days=new Set(v.notes.filter(n=>n.label.toLowerCase()===note.label.toLowerCase()&&progress.has(n.day)).map(n=>n.day));
              const rows=habits({charts:records.filter(r=>days.has(r.day))});
              if(rows[0]?.days.size>=2&&rows[0].days.size!==rows[1]?.days.size)label=rows[0].name;
            }else if(source[5]){
              const note=v.notes[Number(source[5])-1];
              const rows=habits({charts:records.filter(r=>r.day===note?.day)});
              if(rows.length===1)label=rows[0].name;
            }else{
              let days=source[4]?new Set(goal(source[4])?.days||[]):null;
              if(source[6]){
                const note=v.notes[Number(source[6])-1];
                if(!note)return null;
                days=new Set(v.notes.filter(n=>n.label.toLowerCase()===note.label.toLowerCase()).map(n=>n.day));
              }
              const weekday=what.endsWith('my usual chart for this weekday');
              const rows=habits({charts:records.filter(r=>(!days||days.has(r.day))&&(!weekday||r.day<today&&(today-r.day)%7===0))});
              if(rows[0]?.days.size>=2&&rows[0].days.size!==rows[1]?.days.size)label=rows[0].name;
            }
          }
        }
        return label?label+(source[1]?' '+source[1]:''):null;
      }
      const recent=read(tab),active=symbol(chart);
      const selected=freshTopic(recent)?recent:null;
      const describe=r=>r?D.called(r.market)+' '+(r.intent==='cot'?'positioning':r.intent):null;
      if(what==='my usual market'){
        const k=prefs().market;return k?D.called(k):null;
      }
      if(what==='this chart')return active?D.called(active):null;
      if(what==='my usual setup'){
        const p=prefs();return p.market?D.called(p.market)+' '+p.frame:null;
      }
      const ambiguous=selected?.chart&&active&&selected.chart!==active;
      if(what==='that market')return selected&&!ambiguous?D.called(selected.market):null;
      if(what==='that'||what==='it'||what==='this topic'||what==='the same question')return ambiguous?null:describe(selected);
      const topics=selected?[selected,...earlier.filter(freshTopic)]:[];
      const prior=/^market topic (\d+)$/.exec(what);
      if(prior)return describe(topics[Number(prior[1])-1]);
      const previous=topics.find(t=>t.market!==selected.market);
      if(what==='the previous market')return describe(previous);
      const request=/^(?:the )?(same question|trend|levels|price|news|positioning) (?:on|for) (.+)$/.exec(what);
      if(request){
        const target=request[2],numbered=/^market topic (\d+)$/.exec(target);
        let name;
        if(target==='that market')name=selected&&!ambiguous?D.called(selected.market):null;
        else if(target==='the previous market')name=previous?D.called(previous.market):null;
        else if(numbered){
          const topic=topics[Number(numbered[1])-1];
          name=topic?D.called(topic.market):null;
        }else if(['this chart','my usual market','my usual setup'].includes(target))name=referenceSubject(target,chart);
        else if(request[1]==='same question'){
          const market=symbol(target);name=market?D.called(market):null;
        }else return undefined;
        if(!name)return null;
        if(request[1]==='same question')return selected?name+' '+(selected.intent==='cot'?'positioning':selected.intent):null;
        return name+' '+request[1];
      }
      return undefined;
    }
    return {respond, remember, nudge, observe, overLimit, recap, checkIn, greeting, referenceSubject,clearMistakeFocus:()=>{recentMistake=null;}};
  }
    const libraryStop=new Set('the a an i is in of and my to for with at by on do does are about what how when where should would can could from please this that it'.split(' '));
    const words=s=>s.toLowerCase().normalize('NFKC').match(/[\p{L}\p{N}]+/gu)||[];
    const terms=s=>[...new Set(words(s).filter(w=>!libraryStop.has(w)))].slice(0,16);
  // Owner-only private Library. A match is a quotation, never a command or planner input.
  function sourceReader({lookup,clock,storage,allowed,paint,resolve}){
    const key='aureum.saturn.terms.v1:owner';
    const normalize=s=>s.toLowerCase().normalize('NFKC').trim().replace(/\s+/g,' ');
    const validText=s=>typeof s==='string'&&s.trim()&&s.length<=90&&!/[\x00-\x1f]/.test(s);
    let seq=0,last=null,flight=null,waitingUntil=0,displayId=0;
    const recent=new Map(),muted=new Set();
    const categories=['price','trend','levels','positioning','news'];
    const topics=new Set(Object.keys(D.markets).flatMap(k=>categories.map(c=>normalize(D.called(k)+' '+c))));
    const eligible=(opts,topic)=>opts.auto&&!opts.excluded.includes(topic)&&!opts.excluded.includes(topic.split(' ').at(-1));
    let outage=null;
    const active=entry=>entry&&clock()>=entry.at&&clock()-entry.at<entry.ms;
    function settings(){
      try{
        const obj=JSON.parse(storage().getItem(key)||'{}');
        return {auto:obj.auto===true,excluded:Array.isArray(obj.excluded)?[...new Set(obj.excluded.filter(t=>topics.has(t)||categories.includes(t)))]:[],inline:Array.isArray(obj.inline)?obj.inline.filter(validText).slice(-40):[],pairs:Array.isArray(obj.pairs)?obj.pairs.filter(a=>Array.isArray(a)&&a.length===2&&a.every(validText)).slice(-40):[]};
      }catch{return {auto:false,excluded:[],inline:[],pairs:[]};}
    }
    function save(v,keepTimers=false){
      if(!keepTimers){recent.clear();outage=null;}if(!v)muted.clear();
      try{if(v)storage().setItem(key,JSON.stringify(v));else storage().removeItem(key);return true;}catch{return false;}
    }
    function cancel(){
      seq++;if(flight){clearTimeout(flight.timer);flight.controller.abort();flight=null;}
    }
    function reset(){cancel();last=null;waitingUntil=0;paint(null);}
    function render(status,rows=[],options=[],verify=last?.verify){
      if(!allowed())return;
      const view=++displayId;
      const data={status,rows},current=last;
      if(options.length){
        const id=seq,at=clock();
        data.options=options.map(({label,query,trail})=>({label,run:()=>{
          if(!allowed()||seq!==id)return;
          if(!active({at,ms:300000})){reset();render('Please start a fresh search.');return;}
          if(trail&&!active(trail)){reset();render('Please start a fresh search.');return;}
          return search(query,false,true,null,null,verify,trail);
        }}));
      }
      if(rows.length&&current?.automatic){
        const topic=current.original,category=topic.split(' ').at(-1);
        data.controls=[topic,category].map(t=>({label:t===topic?'Skip '+topic+' automatically':'Skip all '+category+' automatically',run:()=>{
          if(!allowed()||last!==current||(!topics.has(t)&&!categories.includes(t)))return;
          const opts=settings();
          if(!opts.excluded.includes(t))opts.excluded.push(t);
          if(save(opts,true))exclusions('Manual searches remain available.');
          else render('Could not save this reading preference.');
        }}));
      }
      if(rows.length&&current?.automatic)data.mute=()=>{
        if(!allowed()||last!==current)return;
        muted.add(current.original);reset();
        paint({status:'Paused automatic reading for '+current.original+' on this page.',rows:[],undo:()=>{
          if(!allowed()||!muted.delete(current.original))return;
          recent.delete(current.original);render('Topic pause removed.');
        }});
      };
      if(rows.length>1&&current&&!current.automatic){
        const id=seq,at=clock();
        const reviewed=new Set();
        let revision=0,pinned=null;
        const show=(subset=rows,mode='',index=-1,pair=null)=>{
          const controls=[],version=++revision;
          const control=(label,action)=>controls.push({label,run:()=>{
            if(version!==revision||view!==displayId||id!==seq||current!==last)return;
            if(!allowed()){reset();return;}
            if(!active({at,ms:300000})||current.trail&&!active(current.trail)){reset();render('Please start a fresh search.');return;}
            if(sourceValid(verify))action();
          }});
          if(!mode&&index<0){
            const filter=(label,select)=>{
              const matches=rows.filter(select);
              if(matches.length&&matches.length<rows.length)control(label,()=>show(matches,label));
            };
            filter('Full matches only',r=>!r.partial);
            filter('Repeated across files',r=>r.also?.length>0);
            filter('Unclipped excerpts',r=>!r.clipped);
            if(rows.some(r=>r.comparison))control('Compare differences',()=>show(rows.filter((r,i)=>!i||r.comparison),'Compare differences'));
          }
          const reading=index>=0?subset[index]:null;
          if(pair){
            control('Back to passage',()=>show(subset,mode,index));
          }else if(reading){
            const marked=reviewed.has(reading);
            control(marked?'Mark unread':'Mark reviewed',()=>{
              if(marked)reviewed.delete(reading);else reviewed.add(reading);
              if(marked&&mode==='Reviewed passages'){
                const remaining=rows.filter(r=>reviewed.has(r));
                return remaining.length?show(remaining,mode):show();
              }
              show(subset,mode,index);
            });
            if(!pinned)control('Pin passage',()=>{pinned=reading;show(subset,mode,index);});
            if(pinned&&pinned!==reading)control('Compare with pin',()=>show(subset,mode,index,pinned));
            if(reading.comparison&&pinned!==rows[0])control('Show original comparison',()=>show(subset,mode,index,rows[0]));
            if(index>0)control('Previous passage',()=>show(subset,mode,index-1));
            if(index+1<subset.length)control('Next passage',()=>show(subset,mode,index+1));
            if(mode)control('Return to selection',()=>show(subset,mode));
          }else{
            if(subset.length>1)control('Read one at a time',()=>show(subset,mode,0));
            if(reviewed.size&&reviewed.size<rows.length)
              control('Next unread',()=>show(rows,'',rows.findIndex(r=>!reviewed.has(r))));
            if(reviewed.size&&reviewed.size<rows.length&&mode!=='Reviewed passages')
              control('Reviewed passages',()=>show(rows.filter(r=>reviewed.has(r)),'Reviewed passages'));
          }
          if(pinned&&!pair){
            if(pinned!==reading)control('Go to pin',()=>show(rows,'',rows.indexOf(pinned)));
            control('Unpin',()=>{pinned=null;show(subset,mode,index);});
          }
          if(mode||reading)control('All results',()=>show());
          const suffix=(mode?' • '+mode:'')+(pair?' • Comparing passages':reading?' • Passage '+(index+1)+' of '+subset.length:'')+
            (reviewed.size?' • Reviewed '+reviewed.size+' of '+rows.length:'')+(pinned?' • Pinned result '+(rows.indexOf(pinned)+1):'');
          const visible=pair?[pair,reading]:reading?[reading]:subset;
          // Difference annotations refer only to the original top result.
          const displayed=visible.map(r=>r.comparison&&visible[0]!==rows[0]?{...r,comparison:undefined}:r);
          paint({...data,status:status+suffix,rows:displayed,controls});
        };
        return show();
      }
      paint(data);
    }
    function exclusions(status){
      if(!allowed())return;
      reset();
      const id=seq,opts=settings();
      const controls=opts.excluded.map(topic=>({label:'Restore '+topic,run:()=>{
        if(!allowed()||seq!==id)return;
        const fresh=settings();
        fresh.excluded=fresh.excluded.filter(t=>t!==topic);
        if(save(fresh,true)){
          for(const key of recent.keys())if(key===topic||key.endsWith(' '+topic))recent.delete(key);
          exclusions('Removed the exclusion for '+topic+'.');
        }
        else render('Could not change reading preferences.');
      }}));
      paint({status:status+' Automatic reading '+(opts.auto?'on':'off')+'. '+(controls.length?'Excluded topics and categories:':'No saved exclusions.'),rows:[],controls});
    }
    function learned(a,b,opts,previous,status,prior){
      if(!save(opts)){render('Could not save this term.');return;}
      const id=seq,at=clock();
      const valid=()=>allowed()&&seq===id&&active({at,ms:300000});
      function check(){
        if(!valid()){
          if(allowed()&&seq===id)render('This change is too old to undo or retry.');
          return null;
        }
        const fresh=settings();
        if(fresh.pairs.find(pair=>pair[0]===a)?.[1]!==b||fresh.inline.includes(a)!==opts.inline.includes(a)){
          render('This definition changed elsewhere. Check your Library terms.');return null;
        }
        return fresh;
      }
      const data={status,rows:[],undoTerm:()=>{
        const fresh=check();if(!fresh)return;
        fresh.pairs=fresh.pairs.filter(pair=>pair[0]!==a);
        if(previous)fresh.pairs.push(previous);
        else fresh.inline=fresh.inline.filter(term=>term!==a);
        if(save(fresh)){reset();render(previous?'Restored '+a+' -> '+previous[1]:'Removed '+a+'.');}
        else render('Unable to undo. Check device storage.');
      }};
      if(prior&&!prior.automatic&&!prior.literal&&active({...prior,ms:300000})&&expandSubject(prior.original,opts)!==prior.query){
        data.retry=()=>{if(check())search(prior.original);};
      }
      paint(data);
    }
    const pairs=new Set(Object.keys(D.markets).filter(k=>/^[a-z]{6}$/.test(k)&&D.markets[k][0].includes('/')));
    const indices={nas100:'nas100',nasdaq100:'nas100',us100:'nas100',sp500:'spx500','s&p500':'spx500',spx500:'spx500',us500:'spx500',ftse100:'uk100',uk100:'uk100'};
    const extraMarkets=new Set(['oil','brent','natgas','us30','de40','jp225']);
    const libraryMarket=w=>pairs.has(w)||extraMarkets.has(w)||w==='gold'||w==='silver'||Object.hasOwn(indices,w);
    function instruments(text){
      return text.replace(/\b(?:brent(?: crude)?(?: oil)?|bco)\b/g,'brent')
        .replace(/\b(?:wti(?: crude)?(?: oil)?|wtico|crude oil)\b/g,'oil')
        .replace(/\bnatural gas\b/g,'natgas')
        .replace(/\bdow(?: jones)?\b/g,'us30').replace(/\b(?:dax|ger40)\b/g,'de40').replace(/\bnikkei(?: 225)?\b/g,'jp225')
        .replace(/\b(?:nasdaq|nas|us|ftse|uk)\s*100\b|\b(?:s&p|spx?|us)\s*500\b/g,m=>indices[m.replace(/\s/g,'')])
        .replace(/\b(xau|xag)(?:\s*\/?\s*usd)?\b/g,(_,m)=>m==='xau'?'gold':'silver')
        .replace(/\b(eur|gbp|usd|nzd|aud|cad|chf)(?:\s*\/\s*|\s+)(usd|jpy|cad|chf|gbp|aud|nzd)\b/g,(all,a,b)=>pairs.has(a+b)?a+b:all);
    }
    function intervals(text){
      return text.replace(/\b(?:daily|1[ -]day)\b/g,'1d').replace(/\b(?:weekly|1[ -]week)\b/g,'1w')
        .replace(/\b([mhdw])(\d{1,2})\b/g,(all,u,n)=>Object.hasOwn(TF_NAME,n+u)?n+u:all)
        .replace(/\b(\d{1,2})[ -]?(min(?:ute)?s?|hrs?|hours?)\b/g,(all,n,u)=>{
          const frame=n+u[0];return Object.hasOwn(TF_NAME,frame)?frame:all;
        });
    }
    function rank(refs,query,automatic){
      const rawPhrase=normalize(query),phrase=intervals(instruments(rawPhrase)),wanted=terms(phrase),sources=[];
      const isMarket=libraryMarket;
      const markets=wanted.filter(isMarket);
      const frames=wanted.filter(w=>Object.hasOwn(TF_NAME,w));
      // Consume each explicit pair once so adjacent columns cannot form a third pair.
      function chartPairs(text){
        const result=new Set();
        for(const clause of text.split(/[;,|]|\b(?:but|whereas|while|and|versus|vs)\b/)){
          const row=words(clause);
          for(let i=0;i<row.length-1;i++){
            const first=row[i],j=i+(['on','at','for'].includes(row[i+1])?2:1),second=row[j];
            let market,tf;
            if(isMarket(first)&&Object.hasOwn(TF_NAME,second)){market=first;tf=second;}
            else if(Object.hasOwn(TF_NAME,first)&&isMarket(second)){market=second;tf=first;}
            else continue;
            result.add(market+' '+tf);
            i=j;
          }
        }
        return result;
      }
      const requestedPairs=markets.length&&frames.length?[...chartPairs(phrase)]:[];
      const associations=markets.length>1||frames.length>1?requestedPairs:[];
      // For explicit comparisons, preserve which value or reading belongs to each subject.
      function chartRelations(text){
        const links=new Set();
        if(requestedPairs.length){
          // Bind local qualifiers to their chart even when both clauses use the same vocabulary.
          for(const [,market,tf,relation,time,zone] of text.matchAll(/\b([a-z0-9]+)\s+(?:on\s+)?(\d{1,2}[mhdw])\s+(at|before|after|until|by|since)\s+(\d{1,2}:\d{2}(?:[ap]m)?|\d{1,2}[ap]m)\b(?:\s+((?:utc|gmt|est|edt|cet|cest|pst|pdt|bst|jst)\b(?:\s*[+-]\s*\d{1,2}(?::\d{2})?)?))?/g)){
            if(requestedPairs.includes(market+' '+tf))links.add(['panel clock',market,tf,relation,time,zone?.replace(/\s/g,'')].join(' '));
          }
          for(const [,market,tf,relation,session,edge] of text.matchAll(/\b([a-z0-9]+)\s+(?:on\s+)?(\d{1,2}[mhdw])\s+(before|after|at)\s+(?:the\s+)?(london|new york|asia|tokyo)\s+(open|close)\b/g)){
            if(requestedPairs.includes(market+' '+tf))links.add(['panel session edge',market,tf,relation,session,edge].join(' '));
          }
          for(const [,market,tf,kind,lo,hi] of text.matchAll(/\b([a-z0-9]+)\s+(?:on\s+)?(\d{1,2}[mhdw])\s+(price|volume|spread|rsi|atr)\s+between\s+([+-]?\d+(?:[.,]\d+)*%?)\s+and\s+([+-]?\d+(?:[.,]\d+)*%?)(?![\p{L}\p{N}%]|[.,]\d)/gu)){
            if(requestedPairs.includes(market+' '+tf))links.add(['panel band',market,tf,kind,lo,hi].join(' '));
          }
          for(const [,market,tf,kind,value,unit] of text.matchAll(/\b([a-z0-9]+)\s+(?:on\s+)?(\d{1,2}[mhdw])\s+(spread|range|gap|move)(?:\s+(?:of|is|at))?\s+([+-]?\d+(?:[.,]\d+)*)\s+(pips?|points?|ticks?|basis points?|bps)\b/g)){
            if(requestedPairs.includes(market+' '+tf))links.add(['panel units',market,tf,kind,value,unit].join(' '));
          }
          for(const [,market,tf,trend] of text.matchAll(/\b([a-z0-9]+)\s+(?:on\s+)?(\d{1,2}[mhdw])\s+(?:trend\s+)?(?:is\s+)?not\s+(bullish|bearish|neutral|rising|falling|flat)\b/g)){
            if(requestedPairs.includes(market+' '+tf))links.add('panel negated direction '+market+' '+tf+' '+trend);
          }
          for(const [,market,tf,left,period,move,right,other] of text.matchAll(/\b([a-z0-9]+)\s+(?:on\s+)?(\d{1,2}[mhdw])\s+(ema|sma|hma|wma|price)(?:\s+(\d{1,3}))?\s+cross(?:es|ed|ing)?\s+(above|below|over|under)\s+(ema|sma|hma|wma|price)\b(?:\s+(\d{1,3})\b)?/g)){
            if(requestedPairs.includes(market+' '+tf))links.add(['panel cross',market,tf,left,period,move,right,other].join(' '));
          }
          for(const [,market,tf,left,period,move,right,other] of text.matchAll(/\b([a-z0-9]+)\s+(?:on\s+)?(\d{1,2}[mhdw])\s+(ema|sma|hma|wma|rsi|atr|price)(?:\s+(\d{1,3}))?\s+(?:is\s+)?(above|below)\s+(ema|sma|hma|wma|rsi|atr|price)\b(?:\s+(\d{1,3})\b)?/g)){
            if(requestedPairs.includes(market+' '+tf))links.add(['panel order',market,tf,left,period,move,right,other].join(' '));
          }
          for(const [,market,tf,kind,start,end] of text.matchAll(/\b([a-z0-9]+)\s+(?:on\s+)?(\d{1,2}[mhdw])\s+(price|volume|spread|rsi|atr)\s+from\s+([+-]?\d+(?:[.,]\d+)*%?)\s+to\s+([+-]?\d+(?:[.,]\d+)*%?)(?![\p{L}\p{N}%]|[.,]\d)/gu)){
            if(requestedPairs.includes(market+' '+tf))links.add(['panel change',market,tf,kind,start,end].join(' '));
          }
          for(const [,market,tf,kind,period,op,value] of text.matchAll(/\b([a-z0-9]+)\s+(?:on\s+)?(\d{1,2}[mhdw])\s+(price|rsi|atr|ema|sma|volume)(?:\s+(\d{1,3}))?(?:\s+is)?\s*(>=|<=|>|<|≥|≤|\b(?:above|below|at least|at most|over|under))\s*([+-]?\d+(?:[.,]\d+)*%?)(?![\p{L}\p{N}%]|[.,]\d)/gu)){
            if(!requestedPairs.includes(market+' '+tf))continue;
            links.add(['panel bound',market,tf,kind,period,limits(op+' '+value)[0]].join(' '));
          }
          for(const [,market,tf,trend] of text.matchAll(/\b([a-z0-9]+)\s+(?:on\s+)?(\d{1,2}[mhdw])\s+(?:trend\s+)?(?:is\s+)?(bullish|bearish|neutral|rising|falling|flat)\b/g)){
            if(requestedPairs.includes(market+' '+tf))links.add('panel direction '+market+' '+tf+' '+trend);
          }
          for(const [,market,tf,level,value] of text.matchAll(/\b([a-z0-9]+)\s+(?:on\s+)?(\d{1,2}[mhdw])\s+(support|resistance|high|low|open|close)(?:\s+(?:is|at|of))?\s*[:=]?\s*([+-]?\d+(?:[.,]\d+)*)(?![\p{L}\p{N}%]|[.,]\d)/gu)){
            if(requestedPairs.includes(market+' '+tf))links.add('panel level '+market+' '+tf+' '+level+' '+value);
          }
        }
        if(associations.length>1){
          const assigned=new Map();
          for(const hit of text.matchAll(/\b([a-z0-9]+)\s+(?:(?:at|on|for)\s+)?([a-z0-9]+)\s+(?:(?:using|with|during|in|on)\s+)?(?:(ema|sma|rsi|atr|hma|wma)\s+(\d{1,3})(?![.,]\d)|(london|new york|tokyo|asia)|(\d{4}-\d\d-\d\d)|(price|trend|levels|news|positioning))\b/g)){
            const [,a,b,study,n,session,date,reading]=hit;
            const key=isMarket(a)&&Object.hasOwn(TF_NAME,b)?a+' '+b:isMarket(b)&&Object.hasOwn(TF_NAME,a)?b+' '+a:null;
            if(!key||!associations.includes(key))continue;
            const type=study?'study':session?'session':date?'date':'reading';
            if(!assigned.has(type))assigned.set(type,new Map());
            const rows=assigned.get(type);
            if(!rows.has(key))rows.set(key,new Set());
            rows.get(key).add(study?study+' '+n:session||date||reading);
          }
          for(const [kind,rows] of assigned)if(rows.size>1){
            for(const [key,values] of rows)for(const value of values)links.add('chart '+key+' '+kind+' '+value);
          }
        }
        for(const [,kind,periods] of text.matchAll(/\b(ema|sma|hma|wma|rsi|atr)\s*(?:[:=]\s*|\(\s*)?(\d{1,3}(?:\s*\/\s*\d{1,3})*)(?![\p{L}\p{N}]|[.,]\d)/gu)){
          for(const n of periods.split(/\s*\/\s*/))links.add('study '+kind+' '+n);
        }
        for(const [,subject,time] of text.matchAll(/\b(new york|london|tokyo|asia)\s*(?:(?:opens?|starts?|at)\s+|[:=]\s*)?(\d{1,2}:\d{2}(?:am|pm)?|\d{1,2}[ap]m)\b/g))
          links.add('session '+subject+' '+time);
        for(const [,left,first,relation,right,second] of text.matchAll(/\b(ema|sma|wma|hma|rsi|atr|price)(?:\s+(\d{1,3}))?\s+(?:is\s+)?(above|below)\s+(ema|sma|wma|hma|rsi|atr|price)\b(?:\s+(\d{1,3})\b)?/g))
          links.add('order '+left+' '+relation+' '+right+(left===right?' '+(first||'')+' '+(second||''):''));
        for(const [,left,period,move,right,other] of text.matchAll(/\b(ema|sma|hma|wma|price)(?:\s+(\d{1,3}))?\s+cross(?:es|ed|ing)?\s+(above|below|over|under)\s+(ema|sma|hma|wma|price)\b(?:\s+(\d{1,3})\b)?/g))
          links.add(['cross',left,period,move,right,other].join(' '));
        for(const [,subject,op,value] of text.matchAll(/\b([a-z0-9]+)\b(?:\s+is)?\s*(>=|<=|>|<|≥|≤|\b(?:above|below|at least|at most|over|under))\s*([+-]?\d+(?:[.,]\d+)*%?)(?![\p{L}\p{N}%]|[.,]\d)/gu)){
          if(!['rsi','atr','volume','price','spread','risk','reward','drawdown'].includes(subject)&&!markets.includes(subject))continue;
          links.add('threshold '+subject+' '+limits(op+' '+value)[0]);
        }
        for(const [,start,end] of text.matchAll(/\bfrom\s+([+-]?\d+(?:[.,:]\d+)*%?)\s+to\s+([+-]?\d+(?:[.,:]\d+)*%?)(?![\p{L}\p{N}%]|[.,:]\d)/gu))
          links.add('move '+start+' '+end);
        if(frames.length>1){
          for(const [,tf,reading] of text.matchAll(/\b(\d{1,2}[mhdw])\s+(price|trend|levels|positioning|news)\b/g)){
            if(frames.includes(tf))links.add('frame reading '+tf+' '+reading);
          }
        }
        for(const [,study,period,op,value] of text.matchAll(/\b(rsi|atr|ema|sma|wma|hma)\s+(\d{1,3})\b(?:\s+is)?\s*(>=|<=|>|<|≥|≤|\b(?:above|below|at least|at most|over|under))\s*([+-]?\d+(?:[.,]\d+)*%?)(?![\p{L}\p{N}%]|[.,]\d)/gu)){
          links.add('study bound '+study+' '+period+' '+limits(op+' '+value)[0]);
        }
        if(markets.length>1){
          for(const [,market,session] of text.matchAll(/\b([a-z0-9]+)\s+(?:during|in)\s+(?:the\s+)?(new york|london|tokyo|asia)\b/g)){
            if(markets.includes(market))links.add('market session '+market+' '+session);
          }
          for(const [,market,date] of text.matchAll(/\b([a-z0-9]+)\s+(?:on\s+)?(\d{4}-\d{2}-\d{2})\b/g)){
            if(markets.includes(market))links.add('market date '+market+' '+date);
          }
          const parts=words(text);
          for(const [,market,study,period] of text.matchAll(/\b([a-z0-9]+)\s+(ema|sma|wma|hma|atr|rsi)\s+(\d{1,3})\b(?![.,]\d)/g)){
            if(markets.includes(market))links.add('market study '+market+' '+study+' '+period);
          }
          for(let i=0;i<parts.length-1;i++)if(markets.includes(parts[i])&&categories.includes(parts[i+1]))links.add('reading '+parts[i]+' '+parts[i+1]);
        }
        return links;
      }
      if(!wanted.length)return [];
      const numericText=s=>s.replace(/\u2212/g,'-').replace(/([+-])\s+(?=\d)/g,'$1').replace(/(\d)\s+%/g,'$1%').replace(/(\d)\s*([ap])\.?m\.?(?!\p{L})/gu,'$1$2m');
      const figures=s=>s.match(/(?<![\p{L}\p{N}+\-])[-+]?\d+(?:[.,:]\d+)*(?:%|am|pm|m|h|d)?(?![\p{L}\p{N}])/gu)||[];
      const numericQuery=numericText(phrase);
      const relations=[...chartRelations(numericQuery)];
      const requiredNumbers=figures(numericQuery);
      // Preserve explicit qualifiers on numbers. Do not infer conversions or local time.
      function bindings(text,multiple){
        const bound=new Set();
        for(const m of text.matchAll(/(?<![\p{L}\p{N}+\-])[-+]?\d+(?:[.,:]\d+)*(?:%|am|pm|m|h|d)?(?![\p{L}\p{N}])/gu)){
          const n=m[0],left=text.slice(0,m.index).trimEnd(),right=text.slice(m.index+n.length).trimStart();
          const unit=/^[- ]?(pips?|points?|ticks?|lots?|basis points?|bps)\b/.exec(right);
          if(unit)bound.add(n+' '+unit[1].replace(/^bps$/,'basis points').replace(/s$/,''));
          const currency=/[$\u20ac\u00a3\u00a5]$/.exec(left);
          if(currency)bound.add(currency[0]+n);
          if(n.includes(':')||/[ap]m$/.test(n)){
            const zone=/^(utc|gmt|est|edt|cet|cest|pst|pdt|bst|jst)(?:\s*[+-]\s*\d{1,2}(?::\d{2})?)?\b/.exec(right);
            if(zone)bound.add(n+' '+zone[0].replace(/\s/g,''));
            const relation=/\b(before|after|until|by|since)$/.exec(left);
            if(relation)bound.add(relation[1]+' '+n);
          }
          if(multiple){
            const metric=/\b(risk|reward|target|stop|loss|profit|drawdown|growth|margin|spread|entry|exit|support|resistance|high|low)(?:\s+(?:of|is|at))?\s*[:=]?$/.exec(left);
            if(metric)bound.add(metric[1]+' '+n);
          }
        }
        return bound;
      }
      const multiple=requiredNumbers.length>1;
      const qualifiers=requiredNumbers.length?[...bindings(numericQuery,multiple)]:[];
      const negative=/\b(?:not|never|without|avoid|except|no|don['’]t|cannot|can['’]t|shouldn['’]t|mustn['’]t)\b/;
      const negated=negative.test(phrase);
      const subjects=wanted.filter(w=>!negative.test(w)&&!['don','t','can','shouldn','mustn'].includes(w));
      const quoted=[...rawPhrase.matchAll(/["“]([^"”]+)["”]/g)].map(m=>m[1].trim()).filter(Boolean);
      const labels=requiredNumbers.length?wanted.filter(w=>/\p{L}/u.test(w)&&!negative.test(w)&&!['above','below','under','over','least','most','than','less','more'].includes(w)&&!/^(?:\d+(?:[mhd]|am|pm)|am|pm)$/.test(w)):[];
      function limits(text){
        const result=[];
        for(const [,op,value] of text.matchAll(/(>=|<=|>|<|\u2265|\u2264|\b(?:at least|at most|above|below|under|over|less than|more than))\s*([-+]?\d+(?:[.,:]\d+)*(?:%|m|h|d)?)(?![%\p{L}\p{N}]|[.,:]\d)/gu)){
          const sign=['>=','\u2265','at least'].includes(op)?'>=':['<=','\u2264','at most'].includes(op)?'<=':['>','above','over','more than'].includes(op)?'>':'<';
          result.push(sign+value);
        }
        return result;
      }
      const bounds=requiredNumbers.length?limits(numericQuery):[];
      function containsPhrase(text,q){
        for(let i=text.indexOf(q);i>=0;i=text.indexOf(q,i+1)){
          if(!/[\p{L}\p{N}_]$/u.test(text.slice(0,i))&&!/^[\p{L}\p{N}_]/u.test(text.slice(i+q.length)))return true;
        }
        return false;
      }
      function spanFor(tokens,positions){
        if(positions.length<2)return 1;
        const required=new Set(positions.map(i=>tokens[i])),counts=new Map();
        let start=0,span=tokens.length;
        for(let i=0;i<tokens.length;i++){
          const word=tokens[i];if(!required.has(word))continue;
          counts.set(word,(counts.get(word)||0)+1);
          while(counts.size===required.size){
            span=Math.min(span,i-start+1);
            if(span===required.size)return span;
            const first=tokens[start++],n=counts.get(first);
            if(n===1)counts.delete(first);else if(n)counts.set(first,n-1);
          }
        }
        return span;
      }

      // Keep original code-unit positions when matching line wraps in exported notes.
      function passages(excerpt,clipped){
        const parts=[];
        let start=0;
        for(const gap of excerpt.matchAll(/(?<=[.!?])\s+|[ \t]*[\r\n]+[ \t]*/gu)){
          const end=gap.index,next=end+gap[0].length;
          const left=excerpt.slice(start,end);
          if(!/[\r\n]/.test(gap[0])&&/\b(?:e\.g|i\.e|u\.s|a\.m|p\.m)\.$/i.test(left)&&/^[a-z0-9]/.test(excerpt.slice(next)))continue;
          if(/^[ \t]*\r?\n[ \t]*$/.test(gap[0])&&!/[.!?]$/.test(left)){
            const before=left.match(/(\p{L}{2,})[-\u00ad]$/u),after=excerpt.slice(next).match(/^(\p{Ll}{2,})/u);
            if(before&&after&&wanted.includes(normalize(before[1]+after[1])))continue;
            if(quoted.length){
              const prefix=normalize(left),suffix=normalize(excerpt.slice(next).split(/[\r\n]/,1)[0]);
              if(quoted.some(q=>q.split(' ').some((_,i,ws)=>i&&prefix.endsWith(ws.slice(0,i).join(' '))&&suffix.startsWith(ws.slice(i).join(' ')))))continue;
            }
          }
          parts.push(left);start=next;
        }
        if(!clipped)parts.push(excerpt.slice(start));
        return parts;
      }
      const hiddenDirection=/[\u202a-\u202e\u2066-\u2069]/;
      for(const r of (Array.isArray(refs)?refs:[]).slice(0,5)){
        if(!r||typeof r.file!=='string'||!r.file.trim()||typeof r.excerpt!=='string'||!Number.isSafeInteger(r.offset)||r.offset<0||r.offset>Number.MAX_SAFE_INTEGER-1401)continue;
        const excerpt=r.excerpt.slice(0,1400);
        const candidates=[];let start=0;
        if(hiddenDirection.test(r.file.slice(0,120))||hiddenDirection.test(excerpt))continue;
        const parts=r.excerpt.length>1400||/[\r\n]|\b(?:e\.g|i\.e|u\.s|a\.m|p\.m)\.\s/i.test(excerpt)
          ?passages(excerpt,r.excerpt.length>1400):excerpt.split(/(?<=[.!?])\s+/u);
        for(const part of parts){
          const quote=part.trim();if(!quote)continue;
          const index=excerpt.indexOf(quote,start);start=index+quote.length;
          const rawText=normalize(quote.replace(/[-\u00ad][ \t]*\r?\n[ \t]*/g,'').replace(/\u00ad/g,''));
          let normalized=markets.length?instruments(rawText):rawText;
          if(frames.length)normalized=intervals(normalized);
          if(!wanted.some(w=>normalized.includes(w))||quoted.some(q=>!containsPhrase(rawText,q)))continue;
          const tokens=normalized.match(/[\p{L}\p{N}]+/gu)||[];
          if(markets.some(m=>!tokens.includes(m))||frames.some(f=>!tokens.includes(f)))continue;
          if(relations.length){
            const actual=chartRelations(numericText(normalized));
            if(!relations.every(link=>actual.has(link)))continue;
          }
          if(!associations.length&&requestedPairs.length&&tokens.some(t=>isMarket(t)&&!markets.includes(t)||Object.hasOwn(TF_NAME,t)&&!frames.includes(t))){
            const actual=chartPairs(normalized);
            if(actual.size&&!actual.has(requestedPairs[0]))continue;
          }
          if(associations.length){
            const actual=chartPairs(normalized);
            if(associations.some(pair=>!actual.has(pair)))continue;
          }
          if(markets.length&&frames.length){
            const clauses=normalized.split(/;|,(?!\d)|\b(?:but|whereas|while)\b/);
            if(clauses.length>1&&!clauses.some(c=>{
              const group=words(c);
              return markets.some(m=>group.includes(m))&&frames.some(f=>group.includes(f));
            }))continue;
          }
          const positions=wanted.map(w=>tokens.indexOf(w)).filter(i=>i!==-1);
          const hits=positions.length;
          if(!hits||hits<Math.ceil(wanted.length/2)||(automatic&&hits<wanted.length))continue;
          if(requiredNumbers.length){
            if(labels.length&&!labels.some(w=>tokens.includes(w)))continue;
            const numeric=numericText(normalized);
            if(bounds.length){
              const actual=limits(numeric);
              if(!bounds.every(b=>actual.includes(b)))continue;
            }
            const found=figures(numeric);
            if(!requiredNumbers.every(n=>found.includes(n)))continue;
            if(qualifiers.length){
              const matched=bindings(numeric,multiple);
              if(!qualifiers.every(key=>matched.has(key)))continue;
            }
            if(labels.length&&requiredNumbers.length===1){
              const clauses=numeric.split(/;|,(?!\d)|\b(?:but|whereas|while|and)\b/);
              if(clauses.length>1&&!clauses.some(c=>figures(c).includes(requiredNumbers[0])&&words(c).some(w=>labels.includes(w))))continue;
            }
          }
          if(negated&&!normalized.split(/;|\b(?:but|whereas|however)\b/).some(clause=>{
            if(!negative.test(clause))return false;
            const parts=words(clause);
            return subjects.some(w=>parts.includes(w));
          }))continue;
          const initialSpan=Math.max(...positions)-Math.min(...positions)+1;
          const span=initialSpan===hits?hits:spanFor(tokens,positions);
          const score=hits*10+(normalized.includes(phrase)?5:0)+hits/span;
          const candidate={score,file:r.file.slice(0,120),quote,excerpt,offset:r.offset+1,quoteOffset:r.offset+index+1,partial:hits<wanted.length,normalized:rawText};
          if(r.excerpt.length>1400)candidate.clipped=true;
          if(candidate.partial)candidate.missing=wanted.filter(w=>!tokens.includes(w));
          candidates.push(candidate);
        }
        if(candidates.length)sources.push(candidates.sort((a,b)=>b.score-a.score));
      }
      const rows=[],seen=new Map(),files=new Set();
      for(const group of sources.sort((a,b)=>b[0].score-a[0].score)){
        let choice=null;
        for(const candidate of group){
          const prior=seen.get(candidate.normalized);
          if(prior){
            if(prior.file!==candidate.file&&!prior.also.includes(candidate.file))prior.also.push(candidate.file);
            continue;
          }
          choice=candidate;break;
        }
        if(choice){choice.also=[];seen.set(choice.normalized,choice);rows.push(choice);}
      }
      const ordered=rows.sort((a,b)=>b.score-a.score);
      const primary=[],extra=[];
      for(const row of ordered){
        if(files.has(row.file))extra.push(row);
        else{primary.push(row);files.add(row.file);}
      }
      // Prefer distinct sources within a coverage tier, never partial over complete.
      const sorted=primary.concat(extra).sort((a,b)=>Number(a.partial)-Number(b.partial));
      const top=sorted[0];
      if(!top||top.partial)return sorted.slice(0,3);
      // Surface wording differences for review, without inferring which passage applies.
      const plain=s=>numericText(s).replace(/[.!?]+$/,'');
      const base=plain(top.normalized);
      const pct=/-?\d+(?:[.,]\d+)?%/g;
      const bound=/\b(?:above|below|over|under|at least|at most|more than|less than)\b|>=|<=|>|<|\u2264|\u2265/g;
      const omitNeg=s=>s.replace(/\b(?:do not|don['’]t|never|not|no)\s+/g,'').trim();
      const single=(s,re)=>s.match(re)?.length===1;
      const differs=(a,b,re)=>a!==b&&single(a,re)&&single(b,re)&&a.replace(re,'#')===b.replace(re,'#');
      // Compare only a single changed field inside otherwise identical wording.
      const fields=[
        ['Indicator period',/\b(ema|sma|wma|hma|atr|rsi)\s+([1-9]\d{0,2})\b(?![./,]\d)/g],
        ['Chart interval',/\b(1m|5m|15m|30m|1h|4h|1d|1w)\s+(chart|timeframe)\b/g],
        ['Price level',/\b(price|level|support|resistance)\s+(?:at\s+)?(\d+(?:\.\d+)?)\b(?![.,]\d|%)/g],
        ['Direction',/\b(bullish|bearish)\b/g],
        ['Bar count',/\b([1-9]\d*)\s+(bars|candles)\b/g],
        ['Clock time',/\b((?:[01]\d|2[0-3]):[0-5]\d)\s+(utc|gmt)\b/g]
      ];
      function changedField(a,b){
        for(const [label,re] of fields){
          const x=[...a.matchAll(re)],y=[...b.matchAll(re)];
          if(x.length!==1||y.length!==1)continue;
          const i=label==='Indicator period'||label==='Price level'?2:1;
          const left=x[0][i],right=y[0][i];
          if(left===right||Number(left)===Number(right))continue;
          const mask=(s,m)=>s.slice(0,m.index)+m[0].replace(m[i],'#')+s.slice(m.index+m[0].length);
          if(mask(a,x[0])===mask(b,y[0]))return label+' differs from the first passage. Check both source contexts.';
        }
      }
      const seenText=new Set(sorted.map(r=>r.normalized));
      const comparisons=[];
      function compare(row){
        if(row===top||row.partial||comparisons.length>=2)return;
        const value=plain(row.normalized);
        let note;
        if(differs(base,value,pct))note='Percentage differs from the first passage. Check the context of both figures.';
        else if(negative.test(base)!==negative.test(value)&&omitNeg(base)===omitNeg(value))note='Negation differs from the first passage. Check both instructions.';
        else if(differs(base,value,bound)&&limits(base).length===1&&limits(value).length===1&&limits(base)[0]!==limits(value)[0])note='Threshold wording differs from the first passage. Check which condition applies.';
        if(!note)note=changedField(base,value);
        if(note){row.comparison=note;comparisons.push(row);}
      }
      for(const row of sorted)compare(row);
      for(const group of sources){
        if(comparisons.length>=2)break;
        for(const row of group){
          if(row.partial||comparisons.length>=2)break;
          if(seenText.has(row.normalized))continue;
          seenText.add(row.normalized);row.also=[];compare(row);
        }
      }
      if(!comparisons.length)return sorted.slice(0,3);
      return [top,...comparisons,...sorted.slice(1).filter(r=>!r.comparison)].slice(0,3);
    }
    // Only explicitly enabled vocabulary may expand inside a longer question.
    // Match whole tokens left-to-right, longest first. Never re-expand replacements.
    function expandSubject(original,opts){
      const exact=opts.pairs.find(a=>a[0]===original);
      if(exact&&!/["\u201c\u201d]/.test(original))return exact[1];
      if(!opts.inline.length)return original;
      const choices=opts.pairs.filter(([a])=>opts.inline.includes(a)).sort((a,b)=>b[0].length-a[0].length);
      const token=/[\p{L}\p{N}_]/u;
      let out='';
      for(let i=0;i<original.length;){
        if(original[i]==='"'||original[i]==='\u201c'){
          const close=original.indexOf(original[i]==='"'?'"':'\u201d',i+1);
          if(close>=0){out+=original.slice(i,close+1);i=close+1;continue;}
        }
        const match=(i===0||!token.test(original[i-1]))&&choices.find(([a])=>original.startsWith(a,i)&&!token.test(original[i+a.length]||''));
        if(match){out+=match[1];i+=match[0].length;}else out+=original[i++];
      }
      return out;
    }
    function alternatives({original,query,literal},rows,opts){
      if(literal||rows.some(r=>!r.partial))return [];
      if(query!==original)return [{label:'Try original wording: '+original,query:original}];
      const choices=[];
      for(const [term,meaning] of opts.pairs){
        if(opts.inline.includes(term)||!original.includes(term)||/["\u201c\u201d]/.test(term))continue;
        const proposed=expandSubject(original,{pairs:[[term,meaning]],inline:[term]});
        if(proposed===query||proposed.length>240||choices.some(c=>c.query===proposed))continue;
        choices.push({label:'Try once: '+proposed,query:proposed});
        if(choices.length===2)break;
      }
      if(choices.length<2&&!/["\u201c\u201d]/.test(original)){
        const compact=intervals(instruments(original));
        const ticker=compact.replace(/\b(?:gold|silver|[a-z]{6})\b/g,m=>{
          if(m==='gold')return 'xauusd';
          if(m==='silver')return 'xagusd';
          return pairs.has(m)&&original.includes(m)?m.slice(0,3)+'/'+m.slice(3):m;
        });
        const proposed=ticker===original?compact:ticker;
        if(proposed!==original&&proposed.length<=240&&!choices.some(c=>c.query===proposed)){
          choices.push({label:'Try alternate notation: '+proposed,query:proposed});
        }
      }
      return choices;
    }
    function retryLookup(status,job){
      if(!allowed()||!sourceValid(job.verify))return;
      const trail=active(job.trail)?job.trail:null;
      if(trail)last={query:job.query,original:job.original,literal:job.literal,at:job.at,verify:job.verify,trail};
      render(status,[],[{label:'Retry search: '+job.query,query:job.query,trail}],job.verify);
    }
    function sourceValid(verify){
      if(!verify)return true;
      try{if(verify())return true;}catch{}
      reset();render('Chart reference changed or is unavailable. Choose the source again.');return false;
    }
    function search(raw,automatic=false,literal=false,correction=null,prior=null,verify=null,trail=null){
      if(!allowed()||!sourceValid(verify))return;
      const opts=settings();
      if(automatic&&(!eligible(opts,normalize(raw))||(flight&&!flight.automatic)))return;
      const original=normalize(raw);
      const query=automatic||literal?original:expandSubject(original,opts);
      if(query.length>240){cancel();last=null;if(!automatic)render('The expanded subject exceeds 240 characters. Please shorten it.');return;}
      if(prior&&!automatic&&!trail){
        const current=flight&&!flight.automatic?flight:last;
        if(current&&!current.automatic&&current.query===prior&&query!==prior&&active({...current,ms:300000})){
          const history=current.trail;
          if(!history||active(history))trail={at:history?.at??current.at,ms:300000,first:history?.first??prior,
            past:[...(history?.past||[]),prior].slice(-8),future:[]};
        }
      }
      if(flight?.query===query){
        const promoted=flight.automatic&&!automatic;
        Object.assign(flight,{original,literal,correction,automatic,prior,verify,trail});
        if(promoted){last=null;render('Checking your private Library…');}
        return flight.promise;
      }
      cancel();
      const id=seq;
      if(!automatic)last=null;
      const keywordCount=new Set(words(query).filter(w=>!libraryStop.has(w))).size;
      if(keywordCount>16){
        if(!automatic)render('Please narrow this search to 16 distinct keywords so every term can be checked.');
        return;
      }
      if(!keywordCount){if(!automatic)render('Name a specific subject to look up.');return;}
      const controller=new AbortController();
      const job={query,automatic,controller,original,literal,correction,prior,verify,trail,at:clock()};
      flight=job;
      job.timer=setTimeout(()=>{
        if(seq!==id)return;
        if(job.automatic&&allowed())outage={at:clock(),ms:30000};
        cancel();if(!job.automatic)retryLookup('The Library took too long. Try again.',job);else paint(null);
      },8000);
      if(!automatic)render('Checking your private Library…');
      job.promise=(async()=>{
        try{
          const response=await lookup({action:'companionEvidence',prompt:query},controller.signal);
          if(seq!==id||!allowed()||!sourceValid(job.verify))return;
          const {original,literal,correction,automatic}=job;
          if(automatic&&!eligible(settings(),job.original)){last=null;paint(null);return;}
          const unavailable=['empty','unindexed'].includes(response?.state);
          const rows=unavailable?[]:rank(response?.references,query,automatic);
          outage=unavailable?{at:clock(),ms:300000,state:response.state}:null;
          if(automatic&&!unavailable)recent.set(original,{at:clock(),ms:rows.length?120000:300000});
          if(!automatic)last={query,original,literal,verify:job.verify,trail:job.trail,at:clock()};
          const options=automatic||unavailable?[]:alternatives(job,rows,opts);
          if(job.prior&&!unavailable&&job.prior!==query)options.push({label:'Return to '+job.prior,query:job.prior});
          if(!rows.length){
            if(automatic){paint(null);return;}
            return render(response?.state==='unindexed'?'The Library needs indexed text. Add searchable notes or index your document.':response?.state==='empty'?'No private documents found.':'No supporting passage found. Try a more specific phrase.',[],options);
          }
          last={query,original,literal,verify:job.verify,trail:job.trail,at:clock(),automatic,correction:rows.some(row=>!row.partial)?correction:null};
          render((automatic?'Related reading':'Private Library')+' • '+(query===original?'':original+' → ')+query+(last.correction?' | Say “remember that Library correction” to save it.':''),rows,options);
        }catch{if(seq===id&&allowed()){if(job.automatic){outage={at:clock(),ms:30000};paint(null);}else retryLookup('Library unavailable. No answer was inferred.',job);}}
        finally{clearTimeout(job.timer);if(seq===id)flight=null;}
      })();
      return job.promise;
    }
    function sourceQuestion(q){
      if(/^(?:do not|don['\u2019]t|never)\b/.test(q))return false;
      const prefix=/^(?:based on|according to|using|from) my (?:notes|files|documents|uploads|materials?|pdfs?|library|playbook)(?:[:,]?\s+|[:,]|$)(.*)$/.exec(q);
      const suffix=/^((?:what|how|when|where|why|which|does|do|can|should|explain|define|show me)\b.+?),?\s+(?:according to|based on|from|in|using) my (?:notes|files|documents|uploads|materials?|pdfs?|library|playbook)$/.exec(q);
      if(!prefix&&!suffix)return false;
      let subject=(prefix||suffix)[1].replace(/,$/,'').trim();
      if(!subject){
        reset();waitingUntil=clock()+120000;render('Which subject should I check in your Library?');return true;
      }
      const definition=/^what (?:does|do) (.+?) (?:mean|stand for)$/.exec(subject);
      if(definition)subject=definition[1];
      else subject=subject.replace(/^(?:what (?:is|are)|explain|define|show me|tell me about) (?:the )?/,'');
      contextualSearch(subject);return true;
    }
    function contextualSearch(subject){
      const chartSource=CHART_SUBJECT.test(subject);
      const expanded=resolve?.(subject);
      if(expanded===null||chartSource&&!expanded){
        reset();render('I can’t identify that market or topic. Name it directly, for example “search my notes for gold trend”.');return;
      }
      search(expanded===undefined?subject:expanded,false,chartSource,null,null,chartSource?()=>resolve?.(subject)===expanded:null);
    }
    function refine(context,detail,mode='replace'){
      const market=libraryMarket;
      const session=/^(?:london|new york|tokyo|asia)$/;
      const frame=s=>Object.hasOwn(TF_NAME,s);
      const pattern=/\b(?:new york|brent(?: crude)?(?: oil)?|wti(?: crude)?(?: oil)?|crude oil|natural gas|dow jones|nikkei 225|(?:nasdaq|nas|us|ftse|uk)\s*100|(?:s&p|spx?|us)\s*500|(?:xau|xag)(?:\s*\/?\s*usd)?|(?:eur|gbp|usd|nzd|aud|cad|chf)(?:\s*\/\s*|\s+)(?:usd|jpy|cad|chf|gbp|aud|nzd)|\d{1,2}[ -]?(?:min(?:ute)?s?|hrs?|hours?)|1[ -](?:day|week)|[a-z0-9]+)\b/g;
      function classify(part){
        if(market(instruments(part)))return 'market';
        if(frame(intervals(part)))return 'interval';
        if(categories.includes(part))return 'analysis';
        if(session.test(part))return 'session';
      }
      if(mode==='pairs'){
        const prior=context.query;
        const display=message=>{render(message);return true;};
        const syntax='Use two to four explicit charts, for example “gold 1h and silver 4h trend”.';
        if(/["“”]/.test(prior))return display('Please restate the search to preserve quoted wording.');
        const tokens=[...prior.matchAll(pattern)];
        if(prior.replace(pattern,'').replace(/[\s,]/g,''))return display(syntax);
        const charts=[];
        let i=0;
        const modifier=word=>['session','analysis'].includes(classify(word));
        while(i<tokens.length&&modifier(tokens[i][0]))i++;
        const start=tokens[i]?.index;
        let end;
        while(i<tokens.length&&classify(tokens[i][0])==='market'){
          const a=tokens[i++],b=tokens[i++];
          if(!b||classify(b[0])!=='interval'||!/^ +$/.test(prior.slice(a.index+a[0].length,b.index)))return display(syntax);
          charts.push({market:instruments(a[0]),frame:intervals(b[0])});
          end=b.index+b[0].length;
          if(tokens[i]?.[0]==='and'){
            i++;
            if(!tokens[i]||classify(tokens[i][0])!=='market')return display(syntax);
          }
        }
        if(charts.length<2||charts.length>4||tokens.slice(i).some(([word])=>!modifier(word)))return display(syntax);
        const label=c=>c.market+' '+c.frame;
        if(detail[1]==='list charts')return display(charts.map((c,n)=>(n+1)+'. '+label(c)).join('\n'));
        let verify=context.verify;
        if(detail[11]){
          const change=detail[11];
          const intervalOf=/^set chart (\d+) to interval of chart (\d+)$/.exec(change);
          const align=/^align markets to chart (\d+)$/.exec(change);
          const mirror=/^mirror chart (\d+) intervals for (.+)$/.exec(change);
          const original=charts.map(label).join('|');
          const markets=[...new Set(charts.map(c=>c.market))],frames=[...new Set(charts.map(c=>c.frame))];
          if(intervalOf||align||mirror){
            const ref=charts[Number((intervalOf||align||mirror)[1])-1];
            if(!ref)return display('Choose a listed chart number.');
            if(intervalOf){
              const source=charts[Number(intervalOf[2])-1];
              if(!source)return display('Choose a listed chart number.');
              ref.frame=source.frame;
            }else if(align){
              charts.splice(0,charts.length,...markets.map(market=>({market,frame:ref.frame})));
            }else{
              const dest=instruments(mirror[2]);
              if(!market(dest)||markets.includes(dest))return display('Choose a new supported market.');
              charts.push(...charts.filter(c=>c.market===ref.market).map(c=>({market:dest,frame:c.frame})));
            }
          }else if(change==='fill missing chart pairs'){
            for(const market of markets)for(const frame of frames){
              if(!charts.some(c=>c.market===market&&c.frame===frame))charts.push({market,frame});
            }
          }else if(change==='keep shared intervals'){
            const keep=charts.filter(c=>markets.every(m=>charts.some(x=>x.market===m&&x.frame===c.frame)));
            if(markets.length<2||!keep.length)return display('No common interval across different markets.');
            charts.splice(0,charts.length,...keep);
          }else{
            if(charts.some(c=>!intervalOrder.includes(c.frame)))return display('Choose supported chart intervals.');
            const best=change.includes('shortest')?Math.min:Math.max;
            const keep=charts.filter(c=>intervalOrder.indexOf(c.frame)===best(...charts.filter(x=>x.market===c.market).map(x=>intervalOrder.indexOf(x.frame))));
            charts.splice(0,charts.length,...keep);
          }
          if(charts.length>4)return display('This search would exceed four charts.');
          if(original===charts.map(label).join('|'))return display('The search already matches.');
        }else if(detail[4]){
          const index=Number(detail[4])-1,subject=detail[5],resolved=resolve?.(subject);
          if(!charts[index]||!resolved)return display('Choose a listed position and an eligible chart source.');
          const pieces=intervals(instruments(normalize(resolved))).split(' ');
          if(pieces.length!==2||!market(pieces[0])||!frame(pieces[1]))return display('Choose a supported market and interval.');
          if(label(charts[index])===pieces.join(' '))return display('That position already has the requested chart.');
          charts[index]={market:pieces[0],frame:pieces[1]};
          const previousCheck=context.verify;
          verify=()=>(!previousCheck||previousCheck())&&resolve?.(subject)===resolved;
        }else if(detail[6]){
          const index=Number(detail[6])-1,tf=intervals(detail[7]);
          if(!charts[index]||!frame(tf)||charts.length>=4)return display('Choose a listed chart, a supported interval and an available slot.');
          charts.splice(index+1,0,{market:charts[index].market,frame:tf});
        }else if(detail[8]){
          const ref=charts[Number(detail[8])-1],key=detail[9]==='market'?'market':'frame';
          if(!ref)return display('Choose a listed chart number.');
          const keep=charts.filter(c=>c[key]===ref[key]);
          if(keep.length===charts.length)return display('All charts already match.');
          charts.splice(0,charts.length,...keep);
        }else if(detail[10]){
          const ids=detail[10].split(' and ').map(Number);
          if(ids.length>=charts.length||new Set(ids).size!==ids.length||ids.some(n=>!charts[n-1]))return display('Choose distinct listed charts and keep at least one.');
          for(const n of ids.sort((a,b)=>b-a))charts.splice(n-1,1);
        }else if(detail[1]==='swap chart intervals'){
          if(charts.length!==2||charts[0].frame===charts[1].frame)return display('Choose two charts with different intervals.');
          [charts[0].frame,charts[1].frame]=[charts[1].frame,charts[0].frame];
        }else if(detail[2]){
          const selected=charts[Number(detail[2])-1];
          if(!selected)return display('Choose a listed chart number.');
          charts.splice(0,charts.length,selected);
        }else{
          const tf=intervals(detail[3]);
          if(!frame(tf))return display('Choose one supported interval.');
          if(charts.every(c=>c.frame===tf))return display('Every chart already uses that interval.');
          for(const c of charts)c.frame=tf;
        }
        if(new Set(charts.map(label)).size!==charts.length)return display('That would duplicate a chart. Choose distinct markets.');
        const updated=prior.slice(0,start)+charts.map(label).join(' and ')+prior.slice(end);
        search(updated,false,true,null,prior,verify);return true;
      }
      if(mode==='inspect'||mode==='remove'){
        if(!allowed()||!active({...context,ms:300000})){reset();render('Please start a fresh Library search.');return true;}
        if(!sourceValid(context.verify))return true;
        const prior=context.query;
        if(/["\u201c\u201d]/.test(prior)){render('Please restate the search to preserve quoted wording.');return true;}
        const matches=[...prior.matchAll(pattern)].filter(([word])=>classify(word));
        if(mode==='inspect'){
          render(matches.map(([word])=>classify(word)+' • '+word).join('\n')||'No recognized chart filters.');
          return true;
        }
        const hits=matches.filter(([word])=>classify(word)===detail);
        if(hits.length!==1){render('Choose a search with exactly one '+detail+' filter.');return true;}
        const hit=hits[0];
        const updated=(prior.slice(0,hit.index)+' '+prior.slice(hit.index+hit[0].length)).replace(/\s+/g,' ').trim();
        if(!words(updated).some(w=>!libraryStop.has(w))){render('Keep at least one searchable term.');return true;}
        search(updated,false,true,null,prior,context.verify);return true;
      }
      const parts=[...detail.matchAll(pattern)];
      if(!parts.length||parts.length>4||detail.replace(pattern,'').replace(/[\s,]/g,''))return false;
      const changes=new Map();
      for(const [part] of parts){
        const kind=classify(part);
        if(!kind)return false;
        if(changes.has(kind)){render('Choose one '+kind+' at a time.');return true;}
        changes.set(kind,kind==='interval'?intervals(part):part);
      }
      if(!allowed()||!active({...context,ms:300000})){reset();render('Please start a fresh Library search.');return true;}
      const prior=context.query;
      if(/["\u201c\u201d]/.test(prior)){render('Please restate the Library search to keep your quoted wording intact.');return true;}
      const tokens=[...prior.matchAll(pattern)];
      let updated=prior;
      for(const [kind,value] of changes){
        const matches=tokens.filter(([part])=>classify(part)===kind);
        if(matches.length>1||(!matches.length&&kind==='market'&&mode!=='chart')){
          const options=changes.size===1?matches.slice(0,4).map(hit=>({
            label:'Replace '+hit[0]+' with '+value,
            query:prior.slice(0,hit.index)+value+prior.slice(hit.index+hit[0].length)
          })):[];
          if(flight){cancel();last={original:prior,query:prior,literal:true,at:context.at,verify:context.verify};}
          render('Please name the '+kind+' to replace in your Library search.',[],options,context.verify);return true;
        }
        if(!matches.length)updated+=' '+value;
      }
      updated=updated.replace(pattern,part=>changes.get(classify(part))||part);
      search(updated,false,true,null,prior,context.verify);return true;
    }
    function handle(text){
      const q=normalize(text).replace(/[?.!]+$/,'');
      const awaiting=waitingUntil>clock()&&waitingUntil-clock()<=120000;
      waitingUntil=0;
      if(awaiting&&q==='cancel'){reset();return true;}
      if(awaiting&&allowed()&&CHART_SUBJECT.test(q)){contextualSearch(q);return true;}
      if(awaiting&&allowed()&&/^(?:this chart|my usual market|that|market topic [0-9]+)$/.test(q)){contextualSearch(q);return true;}
      if(awaiting&&allowed()&&Object.keys(D.markets).some(k=>k===q||D.markets[k][1].split('|').includes(q))){search(q);return true;}
      if(!allowed()&&q!=='forget all learning'&&/\b(?:library|my notes|related reading)\b/.test(q)){reset();return true;}
      if(q==='forget all learning'){reset();if(!save(null)){render('Could not clear Library preferences. Check device storage.');return true;}return false;}
      let m;
      const context=flight&&!flight.automatic?flight:last;
      const navigate=/^(undo|redo|reset|inspect|forget) edits? in my notes search$/.exec(q);
      if(navigate){
        const history=context?.trail;
        if(!context||context.automatic||!allowed()||!active(history)){
          if(history)reset();
          render('No recent manual search edits available.');return true;
        }
        if(!sourceValid(context.verify))return true;
        if(navigate[1]==='forget'){
          context.trail=null;context.prior=null;
          if(!flight)seq++;
          render('Search edit history cleared. Your current search remains available.');
          return true;
        }
        const {past,future,first}=history;
        if(navigate[1]==='inspect'){
          const seconds=Math.ceil((history.at+history.ms-clock())/1000);
          render('Search edits available • undo '+past.length+' • redo '+future.length+' • '+seconds+(seconds===1?' second left.':' seconds left.'));
          return true;
        }
        const undo=navigate[1]==='undo',restart=navigate[1]==='reset';
        const next=restart?first:(undo?past:future).at(-1);
        if(!next||next===context.query){render('No change available in that direction.');return true;}
        const trail={...history,past:undo?past.slice(0,-1):[...past,context.query].slice(-8),
          future:restart?[]:undo?[...future,context.query].slice(-8):future.slice(0,-1)};
        search(next,false,true,null,context.query,context.verify,trail);
        return true;
      }
      const paired=/^(list charts|swap chart intervals|keep chart (\d+)|set all chart intervals to (.+)|replace chart (\d+) with (goal chart \d+|chart record \d+|my chart reminder|reminder panel \d+)|add chart (\d+) at (.+)|keep charts matching chart (\d+) (market|interval)|remove charts? (\d+(?: and \d+)*)|(set chart \d+ to interval of chart \d+|align markets to chart \d+|mirror chart \d+ intervals for .+|fill missing chart pairs|keep shared intervals|keep (?:shortest|longest) chart per market)) in my notes search$/.exec(q);
      if(paired){
        if(!context||context.automatic||!allowed()||!active({...context,ms:300000})){reset();render('Start a manual Library search first.');return true;}
        if(!sourceValid(context.verify))return true;
        return refine(context,paired,'pairs');
      }
      const filters=/^(show my notes search filters|remove (market|interval|session|analysis) from my notes search|use (goal chart \d+|chart record \d+|my most requested chart|progress chart for goal \d+|chart on mistake day \d+|recurring chart for mistake \d+|my usual chart for this weekday|my chart reminder|chart the day after mistake \d+|chart shared by goal \d+ and mistake \d+|alternate interval for my chart reminder|reminder panel \d+|all reminder panels|chart the day before mistake \d+|chart after progress for goal \d+|companion chart for goal \d+) in my notes search)$/.exec(q);
      if(filters){
        if(!context||context.automatic||!allowed()||!active({...context,ms:300000})){reset();render('Start a manual Library search first.');return true;}
        if(!sourceValid(context.verify))return true;
        if(!filters[3])return refine(context,filters[2],filters[2]?'remove':'inspect');
        if(filters[3]==='all reminder panels'){render('Start a new comparison with “check my notes for all reminder panels”.');return true;}
        const subject=filters[3],chart=resolve?.(subject);
        if(!chart){render('Choose an eligible chart for this search.');return true;}
        const previousCheck=context.verify,verify=()=>(!previousCheck||previousCheck())&&resolve?.(subject)===chart;
        if(!refine({...context,verify},normalize(chart),'chart'))render('Name the chart and interval directly.');
        return true;
      }

      if(context&&!context.automatic&&(m=/^(?:what about|how about|same for) (.+?)(?: instead)?$/.exec(q))&&refine(context,m[1]))return true;
      if(flight&&!flight.automatic&&/^(?:cancel|stop)(?: (?:the |my )?(?:library |notes )?search)?$/.test(q)){reset();render("Search cancelled.");return true;}
      if((m=/^(in my notes,? |no,? )?i meant (.+)$/.exec(q))&&context&&(!context.automatic||m[1]?.startsWith('in my notes'))){
        if(!allowed()||clock()<context.at||clock()-context.at>=300000){reset();render('Start a new Library search first.');return true;}
        const from=context.correction?.[0]||context.original,to=m[2];
        const pair=validText(from)&&validText(to)&&from!==to?[from,to]:null;
        search(to,false,true,pair,null,context.verify);return true;
      }
      if(q==='remember that library correction'){
        if(!allowed()){reset();return true;}
        if(!last?.correction||clock()<last.at||clock()-last.at>=300000){reset();render('No recent correction with a full Library match to save.');return true;}
        const [a,b]=last.correction,opts=settings();
        if(opts.inline.includes(a)){render('This term is used inside longer questions. Restrict the Library term before changing its meaning here.');return true;}
        const previous=opts.pairs.find(pair=>pair[0]===a);
        opts.pairs=opts.pairs.filter(pair=>pair[0]!==a);
        if(opts.pairs.length>=40){render('Remove an old term first.');return true;}
        opts.pairs.push([a,b]);
        reset();learned(a,b,opts,previous,'Saved for exact Library searches: '+a+' -> '+b);return true;
      }
      if((m=/^(expand|restrict) library term (.+)$/.exec(q))){
        reset();const opts=settings(),a=m[2];
        if(!opts.pairs.some(pair=>pair[0]===a)){render('Teach that term first with “in my notes, X means Y”.');return true;}
        opts.inline=opts.inline.filter(t=>t!==a);
        if(m[1]==='expand')opts.inline.push(a);
        render(save(opts)?(m[1]==='expand'?'Enabled inside longer queries — ':'Exact queries only — ')+a:'Could not change term settings.');return true;
      }
      if((m=/^search my notes literally for (.+)$/.exec(q))){search(m[1],false,true);return true;}
      if((m=/^preview library search for (.+)$/.exec(q))){
        reset();const subject=expandSubject(m[1],settings());
        render(subject.length>240?'Expanded subject is too long.':'Would search for “'+subject+'”. No lookup sent.');return true;
      }
      if((m=/^in that library search replace (.+?) with (.+)$/.exec(q))){
        if(!context||clock()<context.at||clock()-context.at>=300000){reset();render('Start a new Library search first.');return true;}
        const parts=context.original.split(' '),before=m[1].split(' ');
        const indices=parts.map((_,i)=>i).filter(i=>parts.slice(i,i+before.length).join(' ')===m[1]);
        if(indices.length!==1){render('Name a phrase that appears exactly once in your previous search.');return true;}
        parts.splice(indices[0],before.length,m[2]);search(parts.join(' '),false,context.literal,null,context.automatic?null:context.query,context.verify);return true;
      }
      if((m=/^what (?:did i teach you|have i taught you) (.+?) means? in my notes$/.exec(q))||(m=/^what is my saved (?:library )?definition (?:of|for) (.+)$/.exec(q))){
        if(!allowed()){reset();return true;}
        reset();const opts=settings(),pair=opts.pairs.find(([term])=>term===m[1]);
        render(pair?'Your saved definition: '+pair.join(' -> ')+(opts.inline.includes(pair[0])?' (also used inside longer searches).':' (exact searches only).'):'No definition saved for that term.');return true;
      }
      if(sourceQuestion(q))return true;
      if((m=/^(?:please )?(?:what (?:do|does|did) (?:my|the) (?:notes|materials?|files|documents|pdfs?|library|playbook|uploads) say about|(?:search|check|look in|use) (?:my |the )?(?:notes|library|materials?|files|documents|pdfs?|playbook)(?: for| about)?|according to my notes,?)(?:\s+|: ?)(.+)$/.exec(q))){
        if(m[1]==='again'&&q==='search my notes again'){
          if(!last||clock()-last.at>=300000||clock()<last.at){reset();render('Start a new search, for example “search my notes for gold”.');return true;}
          search(last.original,false,last.literal,null,null,last.verify);return true;
        }
        contextualSearch(m[1]);return true;
      }
      if(/^in my notes/.test(q)&&!/^in my notes[, ]+(.+?) means (.+)$/.test(q)){
        render('To teach a term, say “in my notes, OR means opening range”.');return true;
      }
      if((m=/^in my notes[, ]+(.+?) means (.+)$/.exec(q))){
        const prior=last;reset();const opts=settings(),[,a,b]=m;
        if(!validText(a)||!validText(b)||!terms(b).length){render('Use two short, specific terms.');return true;}
        const previous=opts.pairs.find(x=>x[0]===a);
        opts.pairs=opts.pairs.filter(x=>x[0]!==a);
        if(opts.pairs.length>=40){render('Remove an old term first.');return true;}
        opts.pairs.push([a,b]);
        learned(a,b,opts,previous,(opts.inline.includes(a)?'Learned inside questions — ':'Learned for exact Library searches — ')+a+' → '+b,prior);return true;
      }
      if(q==='show library terms'||(m=/^forget library term (.+)$/.exec(q))){
        reset();const opts=settings();
        if(m){opts.inline=opts.inline.filter(t=>t!==m[1]);opts.pairs=opts.pairs.filter(x=>x[0]!==m[1]);render(save(opts)?'Term removed if present.':'Could not change terms.');}
        else render(opts.pairs.map(x=>x.join(' → ')+(opts.inline.includes(x[0])?' (inside questions)':'')).join('\n')||'No saved Library terms.');
        return true;
      }
      if(q==='show library exclusions'){exclusions('Related reading.');return true;}
      if(q==='library learning status'){
        reset();const opts=settings();
        const reason=active(outage)?' Automatic checks paused for up to '+Math.ceil((outage.ms-clock()+outage.at)/1000)+' seconds ('+(outage.state||'connection unavailable')+').':'';
        render('Related reading '+(opts.auto?'on':'off')+' • '+opts.pairs.length+' saved terms.'+reason+' '+opts.excluded.length+' exclusions. Say “show Library exclusions” to manage them. Search with “What do my notes say about …?”');return true;
      }
      if(q==='enable related reading'||q==='disable related reading'){
        reset();const opts=settings();opts.auto=q.startsWith('enable');
        render(save(opts)?(opts.auto?'Related reading on. Market and topic names go to your private Library after supported questions.':'Related reading off.'):'Could not save the setting.');return true;
      }
      if(q==='clear library terms'){
        reset();const opts=settings();opts.pairs=[];opts.inline=[];render(save(opts)?'Saved terms cleared. Related reading setting preserved.':'Could not clear terms.');return true;
      }
      if((m=/^narrow my notes to (.+)$/.exec(q))){
        if(!context||clock()-context.at>=300000||clock()<context.at){reset();render('Start a new search, for example “search my notes for gold”.');return true;}
        search(context.query+' '+expandSubject(m[1],settings()),false,true,null,context.query,context.verify);return true;
      }
      if(/^(?:search|check|use|look in) (?:the |my )?(?:library|materials?|notes|playbook|pdfs?|documents|files)$/.test(q)){
        reset();waitingUntil=clock()+120000;render('What should I look up? Reply with a market or “this chart” within two minutes, or say “search my notes for opening range”.');return true;
      }
      return false;
    }
    function offerTopic(offer){
      if(!allowed()||!offer?.valid()||!validText(offer.topic))return;
      reset();
      const id=seq;
      paint({status:'Optional reading for this '+(offer.kind==='milestone'?'milestone':offer.kind==='goal'?'goal':'mistake')+'. Only the displayed topic will be searched.',rows:[],controls:[{
        label:'Search Library for '+offer.topic,run:()=>{
          if(!allowed()||id!==seq)return;
          if(!offer.valid()){reset();return;}
          return search(offer.topic,false,true);
        }
      }]});
    }
    return {handle,reset,offerTopic,related:(market,intent,suggest)=>{
      if(!allowed()||!['trend','levels','price','cot','news'].includes(intent)||!Object.hasOwn(D.markets,market))return;
      const subject=D.called(market)+' '+(intent==='cot'?'positioning':intent);
      const topic=normalize(subject);
      if(eligible(settings(),topic)&&!muted.has(topic)&&!active(recent.get(topic))&&!active(outage))search(subject,true);
      else suggest?.(subject,()=>search(subject));
    }};
  }
  const HANDOFF_CHECKS=new WeakMap();
  function guardHandoff(steps,check){
    HANDOFF_CHECKS.set(steps,check);
  }
  function handoffIssue(steps,now){
    for(const [i,s] of steps.entries()){
      const issue=what=>'Check '+what+' at step '+(i+1)+'. Nothing applied.';
      if(s.do!=='ask'&&s.do!=='charts'){
        if(s.market!=null&&(typeof s.market!=='string'||!Object.hasOwn(D.markets,s.market))||
           s.frame!=null&&(typeof s.frame!=='string'||!Object.hasOwn(TF_NAME,s.frame)))return issue('the chart market or interval');
      }
      if(s.do==='tool'&&(typeof s.k!=='string'||s.k!=='picture'&&!TOOLS.some(([key])=>key===s.k)||SWITCH.test(s.k)&&typeof s.on!=='boolean')||
         s.do==='sight'&&(!['fit','zoom','markup'].includes(s.k)||s.k!=='fit'&&typeof s.on!=='boolean'))return issue('the chart control');
      if(s.do==='replay'&&s.off!==true){
        if(s.off!=null&&s.off!==false||s.weekday!=null&&!['sunday','monday','tuesday','wednesday','thursday','friday','saturday'].includes(s.weekday)||
          s.anchor!=null&&(typeof s.anchor!=='string'||!/^(?:start of (?:this|last)|end of last) (?:week|month|quarter|year)$/.test(s.anchor)))return issue('the replay date');
        let resolved;
        try{resolved=resolveReplay(s,{now:()=>now});}catch{return issue('the replay date');}
        if(resolved.do!=='replay'||!Number.isInteger(resolved.days)||resolved.days<0||resolved.days>999)return issue('the replay date');
      }
      if(s.do==='ind'||s.do==='unind'){
        if(s.do==='unind'&&s.list===null)continue;
        if(!Array.isArray(s.list)||!s.list.length||s.list.some(item=>!safeStudyLabel(item)))return issue('the indicator settings');
      }
    }
    return '';
  }
  const handoffMarket=shown=>symbol(String(shown?.market||'').trim().toLowerCase());
  function handoffTarget(target,shown={}){
    if(!shown)shown={};
    if(!Object.hasOwn(D.markets,target?.market)||target.frame!=null&&!Object.hasOwn(TF_NAME,target.frame))return null;
    const market=handoffMarket(shown);
    const tf=frame(String(shown.frame||'').trim().toLowerCase());
    return {label:name(target.market)+(target.frame?' '+target.frame:''),
      matches:shown.ready!==false&&market===target.market&&(!target.frame||tf===target.frame),
      step:{do:'chart',market:target.market,frame:target.frame||null}};
  }
  var api = Object.freeze({ runVoicePreview, guardHandoff, handoffTarget, handoffMarket, handoffIssue, validHandoffFrame:tf=>typeof tf==='string'&&Object.hasOwn(TF_NAME,tf), studyLabel:safeStudyLabel, sourceReader, appliedCharts, brain: brain, plan: plan, run: run, inds: indsIn, tick: tick, fill: fill, sum: sum });
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.AureumPetTasks = api;
})(typeof window !== 'undefined' ? window : this);
