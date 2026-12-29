/* Saturn's ear for accents (29 Dec 2026): trading words as speech-to-text commonly writes them when they are said with an accent, put
   right before a live-talk sentence is acted on (assets/companion-live.js). Every rule needs trading context around it, so ordinary talk
   stays as it was heard. A sentence that could approve, delete or order anything is never touched, and no rule can write such a word.
   Also: a few complete switch-it-on sentences that need no wait for more words. Pure, runs on the device, sends nothing. */
(function(root){
  'use strict';
  // left exactly as heard: approvals, removals, trading actions, and sentences that teach or spell a word
  const GUARD=/\b(?:approve[ds]?|approval|confirm(?:ed)?|yes|yeah|yep|ok|okay|sure|do it|go ahead|cancel|delete|remove|clear|reset|erase|wipe|forget|undo|buy|sell|order|trade|execute|send|place|close (?:my|the|all|it|position|this|that)|set ?up|remember|teach|spell|say|said|heard)\b/i;
  const MARKET='(?:gold|silver|euro dollar|pound dollar|dollar yen|pound yen|euro yen|aussie dollar|nasdaq|nas ?100|bitcoin|oil)';
  const VERB='(?:show|open|load|switch(?: (?:it|this|chart \\w+))? to|go to|change(?: (?:it|this))? to|pull up|bring up|price of|chart of|how is|what is|what\'s)(?: me)?(?: the)?';
  const UNIT='(?:(?:\\d{1,3}|one|two|three|four|five|fifteen|thirty|forty five) (?:minutes?|mins?|hours?)|daily|weekly|[mh]\\d{1,2})';
  // what may follow a market name in a chart request
  const AFTER='(?=$|[.?!,]|\\s+(?:chart|price)\\b|\\s+(?:(?:on|at|in)\\s+)?(?:the\\s+)?'+UNIT+'\\b)';
  const rx=(s)=>new RegExp(s,'gi');
  const market=(heard,name)=>[rx('(\\b'+VERB+' )(?:'+heard+')'+AFTER),'$1'+name];
  // spelled chart codes count only after a market name, at the end or before "chart"
  const AFTER_MARKET='(\\b'+MARKET+'(?: (?:on|to))?(?: the)? )';
  const TAIL='(?=$|[.?!,]|\\s+(?:chart|candles?|bars?|time ?frame)\\b)';
  const NUM={one:1,four:4,five:5,fifteen:15,thirty:30};
  const DRAW='(\\b(?:add|plot|show|put|load)(?: me)?(?: a| an| the)? )';
  const RULES=[
    // chart codes said as letters: "M fifteen", "H four". A damaged number ("for hour", "fife minutes", "cold") is not
    // repaired here: live talk asks about those instead of choosing for the speaker.
    [rx(AFTER_MARKET+'(?:m|em) (one|five|fifteen|thirty|1|5|15|30)'+TAIL),(all,lead,n)=>lead+(NUM[n.toLowerCase()]||n)+' minute'],
    [rx(AFTER_MARKET+'(?:h|aitch) (one|four|1|4)'+TAIL),(all,lead,n)=>lead+(NUM[n.toLowerCase()]||n)+' hour'],
    // markets
    market('(?:you(?:\'re| are) a|hero|yuro|e ?u|you row) dollar','euro dollar'),
    market('(?:pond|pawn|bound|pount) dollar','pound dollar'),
    market('(?:pond|pawn|bound|pount) yen','pound yen'),
    market('dollar (?:yan|jen)','dollar yen'),
    market('(?:na[sz] ?deck|na[sz] ?dak|nazdaq|nes ?dac|nas deg|nasdack)','Nasdaq'),
    // indicators: only right after a request to draw or read one
    [rx(DRAW+'(?:e may|emay|e m may)(?= \\d)'),'$1EMA'],
    [rx(DRAW+'(?:he may|email)(?= \\d{2,3}\\b)'),'$1EMA'],
    [rx('('+DRAW.slice(1,-1)+'|\\bwhat(?:\'s| is) (?:the )?)(?:our s ?i|are s ?i|our essay|are essay|r s eye|rs eye|r s i|r\\.s\\.i\\.?|arsi|our as i)(?![a-z])'),'$1RSI'],
    [rx(DRAW+'(?:ma[ck] ?dee|ma[ck] d|mag ?d|m a c d)(?![a-z])'),'$1MACD'],
    [rx(DRAW+'(?:v ?wop|vee wap|be wap|v wap|vwamp)(?![a-z])'),'$1VWAP'],
    [/\b(EMA|SMA|WMA|HMA) (?:to|too) hundred\b/gi,'$1 200'],
    [/\b(?:bowling(?:er)? ?jar|bowlinger|bolinger) (?:bans?|bends?|bands?)\b/gi,'Bollinger bands'],
    // chart words
    [/\b(?:fair value cap|fare value gap|fair valley gap|fair value gab)\b/gi,'fair value gap'],
    [/\b(?:fee ?bo ?na[cz]+[iy]|fibonachi|fibbonacci|fibonaci|fibo nachi)\b/gi,'fibonacci'],
    [/\bresist(?:ant|ants)(?= (?:level|line|zone)s?\b)/gi,'resistance'],
    [/\bsuport\b/gi,'support'],
  ];
  function fix(text){
    if(typeof text!=='string'||!text||text.length>500||GUARD.test(text))return text;
    let out=text;
    for(const [from,to] of RULES)out=out.replace(from,to);
    return out;
  }
  // complete as said, although the last word usually promises more ("on", "in")
  const COMPLETE=/^(?:(?:hey )?saturn,? )?(?:(?:can|could|would) you )?(?:please )?(?:(?:turn|switch) (?:(?:the )?(?:markup|grid|crosshair|volume|sound|alerts|news|levels|sessions|bid ask lines)|it|that|them) (?:back )?on|(?:turn|switch) (?:back )?on (?:the )?(?:markup|grid|crosshair|volume|sound|alerts|news|levels|sessions)|zoom (?:back |right )?in(?: (?:a bit|more|again))?)[.!]?$/i;
  const complete=(text)=>typeof text==='string'&&COMPLETE.test(text.trim());
  const api=Object.freeze({fix,complete});
  if(typeof module==='object'&&module.exports)module.exports=api;else root.AureumSaturnVoice=api;
})(typeof window==='undefined'?globalThis:window);
