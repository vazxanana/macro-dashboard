(function(root){
 'use strict';
 const MAX_SOURCE=200000;
 const command=request=>/^(?:please\s+)?(?:(?:privately\s+review|review)\s+(?:(?:the|my|current|this)\s+)*pine(?:\s+(?:strategy|indicator|source|script|code))?\s+(?:locally|privately|offline|without ai)|(?:local|private|offline)\s+pine\s+review)[?!. ]*$/i.test(String(request||'').trim());

 // Only tokens outside comments and string literals become evidence. Offsets preserve
 // physical line numbers and allow references without retaining or returning source.
 function scan(source){
  const groups=new Map();
  const specs=[
   ['Entry calls',/\bstrategy\s*\.\s*(?:entry|order)\s*\(/g],
   ['Exit calls',/\bstrategy\s*\.\s*(?:exit|close|close_all)\s*\(/g],
   ['Other market or timeframe requests',/\brequest\s*\.\s*(?:security(?:_lower_tf)?|economic|financial|dividends|splits|earnings|currency_rate|seed)\s*\(/g],
   ['Lookahead enabled (verify offsets before trusting results)',/\bbarmerge\s*\.\s*lookahead_on\b/g],
   ['Position sizing controls',/\b(?:qty|qty_percent|default_qty_type|default_qty_value)\s*=/g],
   ['Cost and fill controls',/\b(?:commission_type|commission_value|slippage|process_orders_on_close|backtest_fill_limits_assumption|use_bar_magnifier|calc_on_order_fills|calc_on_every_tick)\s*=/g],
   ['Session or time filters',/\b(?:input\s*\.\s*session|time|time_close)\s*\(/g],
   ['Intrabar-persistent state',/\bvarip\b/g],
   ['External library imports',/^\s*import\s+\w+\s*\/\s*\w+\s*\/\s*\d+/gm],
  ];
  const clean=source.replace(/"{3}[\s\S]*?(?:"{3}|$)|'{3}[\s\S]*?(?:'{3}|$)|"(?:\\[^\r\n]|[^"\\\r\n])*"|'(?:\\[^\r\n]|[^'\\\r\n])*'|\/\/[^\r\n]*|["'][^\r\n]*/g,m=>m.replace(/[^\r\n]/g,' '));
  const declarations=[...clean.matchAll(/\b(strategy|indicator|study|library)\s*\(/g)];
  const version=source.split(/\r?\n/,20).map(line=>/^\s*\/\/@version\s*=\s*(\d{1,2})\s*$/.exec(line)?.[1]).find(Boolean);
  for(const [label,re] of specs){
   let previous=0,line=1;
   for(const hit of clean.matchAll(re)){
    const index=hit.index+hit[0].search(/\S/);
    for(let i=previous;i<index;i++)if(clean.charCodeAt(i)===10)line++;
    previous=index;
    let group=groups.get(label);
    if(!group){group={count:0,lines:[],lastLine:0,omitted:false};groups.set(label,group);}
    group.count++;
    if(group.lastLine!==line){if(group.lines.length<4)group.lines.push(line);else group.omitted=true;group.lastLine=line;}
   }
  }
  const header='Local Pine review'+(version?' · v'+version:' · version not declared')+' · '+(declarations.length===1?declarations[0][1]+' declaration':declarations.length?'multiple possible declarations':'no declaration detected')+'.';
  const lines=Array.from(groups,([label,g])=>label+': '+g.count+' ('+(g.lines.length===1?'line ':'lines ')+g.lines.join(', ')+(g.omitted?' shown':'')+').');
  return [header,...(lines.length?lines:['No tracked features found by this scan.']),'Source was not sent, changed, or run. This report stays in this tab. The scan does not validate syntax, infer trading rules, or verify TradingView execution.'].join('\n');
 }
 const canReview=source=>typeof source==='string'&&source.length<=MAX_SOURCE&&!!source.trim();
 function review(source){
  if(typeof source==='string'&&source.length>MAX_SOURCE)return 'The editor exceeds the 200,000-character local scan limit. No code was sent, changed, or run.';
  if(typeof source!=='string'||!source.trim())return 'Paste or load Pine source in the Astraea editor first. No code was sent or run.';
  return scan(source);
 }
 const api={canReview,command,review};if(typeof module==='object'&&module.exports)module.exports=api;else root.AstraeaPineReview=Object.freeze(api);
})(typeof window==='object'?window:globalThis);
