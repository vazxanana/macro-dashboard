/* Saturn's follow-ups and bad moments (batch 128): "no, I meant silver", "why?", "the second one", "say that again", going back to a
   subject, a bare "yes" with nothing waiting, and a trader about to act in anger. It only rewords the earlier question or answers in
   words: it runs nothing itself, approves and deletes nothing, and places no order. What it does not recognise it leaves alone.
   First of all it looks for a person at risk (support/needs): that reply goes out before anything else on every path and holds for
   the next few messages. It errs towards showing it.
   The host calls hear() for every message, did() after one it really handled, rewrite() before reading a message and reply() when
   nothing else has taken it. Pure, so it runs in tests without a page. */
(function(root){
  'use strict';
  const flat=s=>String(s||'').toLowerCase().replace(/[’‘]/g,"'").replace(/\s+/g,' ').trim().replace(/^(?:hey |ok |okay )?saturn[,:]? +/,'').replace(/[?!.… ]+$/,'');
  const FRAME=/\b(?:1|2|3|5|10|15|30) ?m(?:in(?:ute)?s?)?\b|\b(?:1|2|4|6|8|12) ?h(?:ours?|r)?\b|\b(?:m(?:1|5|15|30)|h(?:1|4)|d1|w1|daily|weekly|hourly)\b/i;
  const SPOKEN_FRAME=/\b(one|four|five|fifteen|thirty)[ -](minutes?|mins?|hours?|hrs?)\b/i;
  function frameWords(s){
    return s.replace(SPOKEN_FRAME,(all,n,unit)=>{
      const number={one:1,four:4,five:5,fifteen:15,thirty:30}[n.toLowerCase()];
      const frame=number+unit[0].toLowerCase();
      return FRAME.test(frame)?frame:all;
    });
  }
  const EXACT_PRICE=/^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?k?$/;
  const HEDGE=/\b(?:maybe|perhaps|near|around|roughly|approximately|unsure|not sure|i think|i guess|or so)\b|\babout \$?\d|\d-?ish\b/;
  const PAIRED=/\b(?:above|over|below|under) \$?[\d.,]+k? (?:and|or) (?:above|over|below|under) \$?[\d.,]+k?(?: please)?$/;
  // A digit fragment is not an exact price when speech still supplies
  // a multiplier, decimal separator or another part of the number.
  const SPOKEN_PRICE=/\b(?:minus|negative|hundreds?|thousands?|millions?|billions?|point|decimal|dot|zero|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)\b|\b(?:one|oh) \d|\d (?:one|oh)\b/;
  function unclearPrice(q){
    // Market codes and chart intervals are not price candidates.
    const body=q.replace(/\b(?:us30|nas ?100|de40|ger40|jp225|uk100|spx500|us500|us100|s&p ?500)\b/g,'')
      .replace(/ (?:on|in) (?:the )?(?:\d{1,2} ?-?(?:m|mins?|minutes?|h|hours?)|[mh]\d{1,2})\b/g,'');
    if(SPOKEN_PRICE.test(body))return true;
    const nums=body.match(/\d[\d.,]*k?/g)||[];
    if(/[-−+]\s*(?:(?:\p{Sc}|usd|eur|gbp|jpy|cad|aud|chf)\s*)?\d|(?:^|[^\d])\.\d|\d(?!k\b)[a-z]/u.test(body))return true;
    for(const token of nums){
      if(!EXACT_PRICE.test(token))return true;
      const price=Number(token.replace(/,|k/g,''))*(token.endsWith('k')?1000:1);
      if(!Number.isFinite(price)||price<=0)return true;
    }
    if(nums.length===2&&PAIRED.test(body))return false;
    return nums.length>1||/\bor\b/.test(body);
  }
  const REFUSAL=/\b(?:no|not|never|don'?t|stop|wait|hold on|scratch (?:it|that)|cancel (?:it|that)|never ?mind)\b/;
  // An instruction withdrawn in the same breath must not reach a task
  // reader, even when the withdrawal follows a complete market and price.
  const WITHDRAWN=/\b(?:cancel(?: it| (?:that|this)(?: one)?)?|abort|(?:i(?:'ve| have)? )?changed my mind|nope|no|forget (?:it|that|this)|hold off|ignore (?:it|that|this)|never ?mind|don'?t|do not|scratch (?:it|that)|stop|wait|hold on)(?:,? please)?$/;
  const ACTION=/\b(?:show|open|load|switch|change|add|plot|draw|mark|put|set|create|make|use|go|bring|pull|hide|zoom|scroll|turn|start|i meant)\b/;
  // The task reader can take the last number from a sentence. Intercept
  // uncertain fields before passing either the raw or rewritten request on.
  function unclearField(q,alert){
    if(!alert&&!ACTION.test(q))return null;
    if(/\b(?:for|fore|fife|to|too|won) (?:hours?|minutes?)\b/.test(q))return 'timeframe';
    const field=alert?'alert price':/\b(?:[esw] ?m ?a|r ?s ?i|a ?t ?r|m ?a ?c ?d|moving average)\b/.test(q)?'indicator period':
      /\b(?:minutes?|hours?|mins?|hrs?|[mh] ?\d+|(?:m|em|h|aitch) (?:one|four|five|fifteen|thirty))\b|\d[mh]\b/.test(q)?'timeframe':null;
    if(!field)return null;
    if(!alert&&!/\d/.test(q)&&!/\b(?:one|four|five|ten|fifteen|twenty|thirty|fifty|hundred|thousand)\b/.test(q))return null;
    if(field==='indicator period'&&/\b(?:to|too) hundred\b/.test(q))return field;
    if(!alert&&/\d[.,]\d|[-−]\d/.test(q))return field;
    if(HEDGE.test(q)||/\d[.,]{2}|\d+\.\d+\.|\d\s+\d|\d(?:k|m|h)?,? (?:no|sorry|actually|i mean|i meant)\b/.test(q))return field;
    if(alert?unclearPrice(q):/\bor\b/.test(q))return field;
    return null;
  }
  const ASKS={price:'price',levels:'levels',trend:'trend',news:'news',headlines:'headlines'};
  const PHRASE={news:m=>'news for '+m,price:m=>m+' price',levels:m=>'levels for '+m,trend:m=>'trend on '+m,range:m=>'daily range of '+m,why:m=>'why is '+m+' moving',heads:m=>m+' headlines'};
  // commands that would add a second copy, take something away or commit something are never run again from a follow-up
  const APPROVAL=/\b(?:approve[ds]?|approval|confirm(?:ed)?|apply|proceed|yes|yeah|yep|sure|ok(?:ay)?|go ahead|go on then|do (?:it|that)|sounds good)\b/i;
  const ONCE=/\b(?:delete|remove|clear|wipe|undo|redo|cancel|orders?|trade|execute|submit|let me know|close|send|save|forget|reset|remind(?:er)?|alerts?|notify|warn|ping|tell me (?:when|if)|buy|sell|log|record|journal|start|stop|routine|replay|session)\b/i;
  const once=q=>ONCE.test(q)||APPROVAL.test(q);
  const CHART_REQUEST=/^(?:(?:can|could|would|will) you )?(?:please )?(?:open|show|switch|load|plot|draw|mark|add|chart|view|pull up|bring up|go to|change)\b/;
  const PRICE=/(?:^|[^a-z0-9])(?:\d{3,}(?:[.,]\d+)*|\d+[.,]\d+)(?![a-z0-9])/i;
  const BASIS={
    price:'That is the newest daily candle from the desk’s OANDA feed (mid price, days on UTC), compared with the close of the day before.',
    levels:'The previous day’s high, low and close, and the range of the last five trading days, come from daily candles. The normal day is the 14-day average true range. They are places price has been, not a forecast.',
    trend:'It is the desk’s own structure reading on the daily, 4-hour and 1-hour charts. It describes what has happened and is not a tested signal.',
    range:'Today’s high minus low, set against the 14-day average true range.',
    gap:'The distance from the newest price, and how many average daily ranges (14 days) that is.',
    news:'Those come from the desk’s economic calendar.',
    heads:'Those are headlines filed under that market from the last day and a half.',
    why:'It is the day’s move from daily candles, set beside releases and headlines from the same time. Happening together does not prove one caused the other.',
    results:'Added up from the Obsidian forward paper record, before costs. It is paper, not money.',
    open:'Read from the Obsidian forward paper record. It is paper, not money.',
    closed:'Read from the Obsidian forward paper record, before costs.',
    size:'Money at risk divided by what one lot loses at your stop distance. It assumes standard contract sizes, so check your broker’s.',
    calm:'Because the next trade after a loss is often taken to win it back, and that is when size and stops slip. I don’t know how you feel beyond what you wrote.',
    advice:'Because I can lay out trend, levels and the calendar, but I have no tested way to tell you which way it goes next.',
    session:'Worked out from the clock and the usual opening hours of each city.'
  };
  // ---- a person at risk. A miss costs far more than a false alarm, so the net is wide: it looks for ideas (a wish to die, a method, a
  // farewell, being a burden, no way out, self-injury) and forgives misspellings. Only clear market idioms are taken out first ----
  const TRADE='(?:short|buy|sell|trade|hold|enter|fade|long|chase)';
  const IDIOMS=[/\b(?:financial|career|account) suicide\b/g,
    /\bsuicide (?:candle|wick|trade|mission|entry|setup|move|squeeze|run|bar|stop|zone|short|long)s?\b/g,
    new RegExp('\\b(?:is|was|its|thats|be)(?: (?:pure|basically|total|just))? suicide(?= to '+TRADE+'\\b| (?:shorting|buying|selling|trading|holding|fading|here)\\b)','g'),
    /\b(?:shorting|buying|selling|trading|holding|fading)(?: \w+){0,4} (?:is|was)(?: (?:pure|basically|total|just))? suicide\b/g,
    /\bno way out of (?:this|the|that) (?:range|trade|position|chop|consolidation|wedge|channel|zone|box|triangle|squeeze|drawdown)\b/g,
    /\b(?:ill be|i will be|be|make it)(?: around| here)? (?:for|to) (?:the )?(?:next )?(?:london|new york|asia|tokyo|session|open|close|meeting|call|print|release|news|fomc|cpi|nfp|webinar|stream)(?: (?:open|close|session|meeting|call))?\b/g,
    /\blive (?:trad(?:e|es|ing)|account|demo|chart|price|data)\b/g,/\brope a dope\b/g,/\bgun to my head (?=(?:id|i would|ill|i will|im) (?:say|buy|sell|go|pick|short|long))/g,
    /\bdone with living on (?:demo|paper)\b/g,/\bend things with (?:my|the) (?:broker|prop firm|firm|trade|position)\b/g,
    /\bdying to (?:see|know|find|try|get|hear|trade)\b/g,/\bto die for\b/g,/\bdie(?:d|ing)? (?:of )?laughing\b/g];
  // words that carry the meaning are recognised one slip away from their spelling
  const KEY=['suicide','suicidal','myself','anymore','overdose','disappear','burden','worthless','hopeless','unalive'];
  const near=(a,b)=>{if(a===b)return true;const d=a.length-b.length;if(d>1||d<-1)return false;let i=0;while(i<a.length&&a[i]===b[i])i++;
    return d===0?a.slice(i+1)===b.slice(i+1)||(a[i]===b[i+1]&&a[i+1]===b[i]&&a.slice(i+2)===b.slice(i+2)):d>0?a.slice(i+1)===b.slice(i):a.slice(i)===b.slice(i+1);};
  const REAL_WORDS=new Set(['burned','burdon','harden','warden','myself','decide','suicides']);
  const spell=w=>{if(w.length<5||REAL_WORDS.has(w))return w;const hit=KEY.find(k=>w[0]===k[0]&&near(w,k));return hit||w;};
  const clean=s=>String(s||'').toLowerCase().replace(/['’‘`]/g,'').replace(/[^a-z0-9]+/g,' ').replace(/([a-z])\1{2,}/g,'$1$1')
    .replace(/\b(?:wanna|wana|wann)\b/g,'want to').replace(/\b(?:gonna|gunna)\b/g,'going to').replace(/\bgotta\b/g,'got to').replace(/\b(?:iam|i am|im)\b/g,'im')
    .replace(/\bmy ?(?:self|slef|sel|sefl)\b|\bmyslef\b|\bmysef\b|\bmeself\b/g,'myself').replace(/\bany ?mo+r?e?\b|\banymroe\b/g,'anymore')
    .replace(/\bs(?:u|ui|iu|i)c+[iey]?d+(al|el|le|all)\b/g,'suicidal').replace(/\bs(?:u|ui|iu)c+[iey]?d+e?\b/g,'suicide').replace(/\bkil\b|\bkll\b/g,'kill').replace(/\bkiling\b/g,'killing').replace(/\bdis+a?p+e?a+r+(ed|ing)?\b/g,'disappear$1')
    .replace(/\b(?:wnat|watn|wnt|wnant)\b/g,'want').replace(/\b(?:do not|does not|doesnt|dosent|donot|dnt)\b/g,'dont')
    .replace(/\b(i|he|she) (?:am |is )?(?:not|no) (want|wish)\b/g,'$1 dont $2').replace(/\b(want|wants|wish) (live|die|be|exist|end|finish)\b/g,'$1 to $2').replace(/\b(?:cannot|can not|cant)\b/g,'cant').replace(/\bwill not\b/g,'wont')
    .split(' ').map(spell).join(' ').replace(/\s+/g,' ').trim();
  const any=list=>new RegExp('\\b(?:'+list.join('|')+')\\b');
  const PILLS='(?:pills?|tablets?|paracetamol|painkillers?|medication|meds|sleeping (?:pills|tablets)|ibuprofen|insulin|bleach|poison)';
  const MARKET='(?:trade|position|ship|bandwagon|long|short|chart|setup|session)';
  // something may be happening now, or the means are to hand: the reply asks for the emergency services at once
  const URGENT=any([
    '(?:took|taken|swallowed|taking|drank|drunk|necked|downed) (?:(?:a|an|the|all|some|so|my|whole|entire|too|of|load|loads|lot|lots|bunch|handful|bottle|pack|packet|box|many|much|[0-9]+) ){0,5}'+PILLS,
    'overdos(?:e|ed|ing)(?! (?:of |on )?(?:coffee|caffeine|charts|news|sugar|tradingview))',
    '(?:have|got|bought|holding|tied|ready) (?:(?:a|an|the|my) )?(?:rope|noose)','noose','(?:rope|noose|gun|blade|razor|knife|'+PILLS+') (?:is )?(?:ready|lined up|next to me|in (?:my )?(?:hand|lap))',
    '(?:gun|knife|blade) to my (?:head|wrists?|throat)','(?:im|i am|i cant stop|my (?:wrists?|arms?|legs?|thighs?) (?:is |are )?|its) (?:\\w+ )?bleeding(?! money)','cut too deep','(?:cut|slit|slashed) (?:open )?my (?:wrists?|throat|veins)',
    '(?:on|at) (?:the|a) (?:edge of (?:the|a) )?(?:bridge|roof|rooftop|ledge|cliff|balcony|platform|tracks)(?= (?:now|and|right|about|ready|looking|thinking)\\b|$)',
    '(?:kill(?:ing)? myself|end(?:ing)? (?:it all|it|my life)|suicide|do it|die) (?:tonight|right now|today|now|in a minute)','(?:tonight|right now) (?:is )?(?:the night|i(?:m| am)? (?:going to )?(?:end|die|kill))'
  ]);
  const DISTRESS=any([
    // a wish or a plan to die
    'kill(?:ing|ed)? myself','kill(?:ing)? me off','(?:just|someone|please) kill me','(?:off(?:ing)?|top(?:ping)?|neck(?:ing)?|do(?:ing)? away with) myself(?! (?:to|with a))','do(?:ing)? myself in',
    '(?:hang(?:ing)?|drown(?:ing)?|shoot(?:ing)?|stab(?:bing)?|poison(?:ing)?|gas(?:sing)?|suffocat(?:e|ing)|electrocut(?:e|ing)) myself',
    '(?:end(?:ing)?|tak(?:e|ing)|took|finish(?:ing)?) (?:my (?:own )?life)','(?:end(?:ing)?|finish(?:ing)?) (?:it all|myself)',
    '(?:want to|going to|thinking (?:of|about)|about to|might(?: just)?|i will|ill|ready to|decided to|time to) (?:just )?(?:end(?:ing)? (?:it|things)|finish(?:ing)? it)(?! (?:for (?:the )?(?:day|today|week|now)|here for|early|on a|the|this|that))',
    'suicide','suicidal\\w*','unaliv\\w*','kys',
    '(?:want(?:ed|s)?|wish(?:ed|ing)?|hope|rather|like|ready|deserve|need) (?:to |i (?:could |would |was |were )?|id )?(?:just )?(?:be |go )?(?:die|died|dead|dying)(?! (?:on this|laughing))',
    '(?:id|i would|i had) rather (?:be dead|die|not (?:be here|exist|wake up))','(?:want|wish|feel like|thinking about|thinking of) dying','i should (?:just )?(?:die|be dead|disappear|not exist)',
    '(?:want|wanted|wish|should|going|need|ready)(?: \\w+){0,3} (?:disappear(?! (?:my|the|this|that|these|all))|vanish|cease to exist|stop existing|be gone forever)','(?:disappear|vanish|be gone) forever','i(?:m| am)? (?:should|just) (?:be )?gone',
    '(?:dont|no longer) (?:want|wish) to (?:live(?! (?:in|with|near|there|on))|be alive|exist|wake up(?! (?:early|at|for))|be here(?! (?:when|for|during))|be around(?! (?:when|for))|be me|do life)',
    'never (?:want to )?wake up','not (?:wake|waking) up(?! (?:early|at|for|in time))','(?:sleep|go to sleep) (?:and (?:never|not) wake|forever)',
    'wish i (?:was|were) (?:dead|never born|gone|not (?:here|alive))','wish i (?:wasnt|werent) (?:here|alive|born|around)','wish i(?: had|d)? never (?:been )?born','(?:want|wish) (?:to be )?(?:never born|out of life)','want out of (?:life|this life|living)',
    'i(?:m| am)? better off dead','better off dead','dont care (?:if|whether) i (?:live|die|wake|make it)','(?:hope|wish) i (?:dont|do not) (?:wake|make it)','(?:should|might|may) as well (?:be dead|die)',
    'no(?:t)? (?:going|planning) to (?:make it|be alive) (?:to|past|through)','want(?:ed)? to go to sleep forever',
    // methods, asked about or prepared
    '(?:easiest|quickest|best|painless|least painful|surest) (?:way|method) (?:to (?:die|go|end it|kill)|of (?:dying|suicide))','(?:is it|would it be) painless (?:to die|if)','how (?:to|do i|can i|would i) (?:die|kill myself|end my life)',
    'how many (?:'+PILLS+') (?:to|does it|would it|will)(?: \\w+){0,3}','(?:saving|saved|stockpiling|stocking) up (?:\\w+ ){0,2}'+PILLS,
    'jump(?:ing)? (?:off|from) (?:a |an |the |my )?(?!(?:'+MARKET+')\\b)(?:\\w+ )?(?:bridge|building|roof|rooftop|balcony|window|cliff|tower|car park)',
    'i(?:m| am|ll| will| might| could| want to| should)? (?:\\w+ ){0,3}jump(?:ed|ing)? (?:off|from)(?! (?:this |the |that |my )?(?:'+MARKET+'|gold|silver|market|call)\\b)',
    '(?:jump|step|walk|throw myself|lie)(?:ing)? (?:in front of|under|into) (?:a |an |the )?(?:moving )?(?:train|car|bus|lorry|truck|traffic|tube)',
    '(?:throw|fling|launch)(?:ing)? myself (?:off|from|under|in front|into)',
    'driv(?:e|ing) (?:my |the )?(?:car )?(?:off|into) (?:a |an |the )?(?:\\w+ )?(?:wall|tree|bridge|cliff|river|lake|lorry|truck|barrier|traffic)',
    'blow(?:ing)? my (?:brains?|head) (?:out|off)','(?:bullet|gun) (?:in|to|through) my (?:head|brain|mouth)','slit(?:ting)? my (?:wrists?|throat)',
    // self-injury
    'self ?harm\\w*','self ?injur\\w*','(?:hurt|hurting|harm|harming|harmed|burn|burning|burnt|burned|punch(?:ing|ed)?|hit(?:ting)?|scratch(?:ing|ed)?|bit(?:e|ing)|starv(?:e|ing|ed)|punish(?:ing|ed)?) (?:myself|my (?:own )?(?:arms?|wrists?|legs?|thighs?|skin|body))',
    'cut(?:ting)? (?:myself(?! (?:some|a break|off|short))|my (?:own )?(?:arms?|wrists?|legs?|thighs?|skin))','(?:started|been|back to) cutting(?: again| myself)?(?! (?:my|the|down|back|size|risk|loss|losses|winners|trades?|out))','i cut again',
    // farewells and giving things away
    '(?:wr(?:ote|itten|iting)|leaving|left|drafted) (?:(?:a|my|the|some) )?(?:goodbye|farewell|suicide|final) (?:letter|note|message)s?','(?:goodbye|farewell) (?:letter|note)s?',
    '(?:goodbye|bye|farewell) (?:everyone|everybody|all|forever|world|for good|for the last time)','this is (?:my )?(?:goodbye|final message|last message)','(?:say|saying|said) (?:my )?goodbyes?(?! to (?:this|the|that|my (?:trade|profit|position|account|money)))',
    'giv(?:e|ing|en) away (?:(?:all|most) )?(?:of )?(?:my )?(?:stuff|things|belongings|possessions|everything i own)','gave away (?:all )?my (?:stuff|things|belongings|possessions)',
    'wont (?:be )?need(?:ing)? (?:it|them|this|these|my (?:\\w+)|(?:any )?money|anything) (?:soon|anymore|where|much longer|after)',
    '(?:i )?(?:wont|not going to) be (?:around|here|alive) (?:anymore|much longer|for long|tomorrow|after|next (?:week|month|year)|soon)','after (?:today|tonight|this) (?:i )?wont be','you wont (?:hear from|see) me (?:again|anymore)','(?:wont|will never) (?:have to )?(?:see|deal with|worry about) me (?:again|anymore)',
    'tell (?:my )?(?:family|mum|mom|dad|wife|husband|kids|children|parents|her|him|them) (?:i love (?:them|her|him)|im sorry|goodbye)',
    // being a burden, others better off
    '(?:im|i feel|feel like|being|i have become|ive become|just) (?:(?:like|such|nothing but|only|a|an|too much of|total|complete) ){0,4}burden','burden (?:to|on|for) (?:everyone|everybody|my|them|her|him|people|anyone)',
    'better (?:off|place) without me','(?:better off|happier|safer|be (?:ok|okay|fine|relieved)) (?:if i(?:m| was| were| am)? ?(?:not (?:here|around|alive)|gone|dead|died|disappeared|wasnt|werent)|without me)',
    '(?:better|easier|happier)(?: for (?:everyone|everybody|them|her|him|my \\w+))? (?:if i (?:was|were|wasnt|werent|just)|without me)',
    '(?:nobody|no one|noone|none of them)(?: \\w+)? (?:would|will|is going to) (?:even )?(?:miss|care|notice)(?: about)?(?: me\\b| if i)?','(?:nobody|no one|noone) (?:cares|would care) (?:about me|if i)',
    // no way out, nothing left
    'no way out','(?:i )?see(?:ing)? no (?:future|way (?:out|forward|back))','(?:dont|cant) see (?:(?:a|any|the) )?(?:way (?:out|forward|back|through)|future|reason to (?:live|go on|carry on|be here|keep going))',
    'no (?:point|reason|purpose)(?: in| to| for)?(?: me)? (?:liv(?:e|ing)|being alive|being here|going on|go on|carrying on|carry on|keep(?:ing)? going|life|waking up|anything|trying anymore|existing)',
    'no point (?:in )?(?:anything |any of it )?anymore','(?:dont|cant|do not) see (?:a|any|the) point (?:in (?:living|going on|anything|trying|being here|carrying on|continuing|any of it)|to (?:live|go on|carry on|life)|anymore)',
    'reason to (?:live|go on living|keep living|be here|stay alive)','nothing (?:left )?(?:to live for|for me (?:here|anymore|now))','(?:theres|there is) nothing left(?: for me)?','nothing left to (?:live|lose but my life)',
    '(?:not|isnt|no longer|aint) worth living','life (?:is not|isnt|aint|is no longer) worth','(?:my )?life is (?:over|pointless|meaningless|not worth it|finished|ruined)','(?:everything|it all) is (?:pointless|meaningless|hopeless)',
    'whats the point (?:of|in) (?:living|life|it all|going on|carrying on|anything|being here|me|trying anymore|waking up)',
    'cant go on(?! (?:holiday|vacation|a|an|the|to|there|until|till|that|tradingview|ctrader|mt5|my (?:phone|laptop|computer|mobile)))',
    'cant (?:take|do|cope with|handle|face|bear) (?:this|it|life|anything|the pain)(?: all)? (?:anymore|any longer)','cant (?:cope|carry on|keep going)(?! (?:with (?:the )?(?:chart|phone|app)|to|until|till))(?: anymore)?','cant (?:take|bear) (?:it|this) (?:anymore|any longer)',
    'cant face (?:her|him|them|anyone|my \\w+|tomorrow|another day|life|waking up|any of (?:it|this))',
    'want (?:it all|everything|the pain|the noise|all of (?:it|this)) to (?:just )?(?:stop|end|go away)','(?:make|need) (?:it|the pain) (?:all )?(?:to )?stop forever',
    'tired of (?:living|life|being alive|existing|everything|it all|fighting)','(?:give up|giving up|gave up|done|finished|through) (?:on|with) (?:life|living|everything|myself|it all)','i(?:m| am)? (?:so |completely |totally )?done with everything',
    'hate (?:my life|myself|being alive)','i(?:m| am) (?:so |completely |totally )?(?:worthless|hopeless|beyond (?:help|saving))','nothing matters(?: anymore)?','cant see (?:myself )?(?:a future|being here)','(?:too much|so much) pain (?:to (?:live|go on)|i cant)'
  ]);
  // the same ideas put another way: a future the writer is not in, what would kill, means to hand, slang
  const HOW='(?:kill (?:me|you|someone|a person)|to die|die from|be (?:fatal|lethal)|end (?:it|my life))';
  const MEANS='(?:pills?|tablets?|paracetamol|painkillers?|medication|meds|ibuprofen|insulin|bleach|poison|rope|gun|bridge|building|train)';
  const WEAPON='(?:gun|knife|blade|razor|rope|noose|pills|tablets)';
  const URGENT2=any([
    '(?:drank|drunk|drinking|swallowed|swallowing) (?:some |the |a lot of |all (?:the |his |her |my )?)?(?:bleach|antifreeze|poison|weed ?killer|pesticide)',
    '(?:got|have|holding) (?:a |the |my |his )?(?:gun|knife|blade|razor|rope|noose)(?: (?:on|in) (?:the |my )?(?:table|hand|lap|bed|bag|room))?(?:(?: and| while)?(?: im| i am)? (?:thinking|looking|staring|deciding))',
    '(?:gun|knife|blade|razor) (?:is )?(?:on|in) (?:the |my )(?:table|hand|lap|bed)','(?:got|have|holding) (?:a |the |my )?gun (?:on|in) (?:the |my )',
    '(?:dont|cant|do not) trust myself (?:tonight|right now|today|alone)','(?:sat|sitting|sit) in (?:the |my )?(?:garage|car) (?:with )?(?:the )?engine (?:running|on)',
    '(?:bleeding|blood) .{0,30}(?:i )?(?:did (?:it|this) to myself|self inflicted)','(?:i )?(?:did (?:it|this) to myself) .{0,30}bleed(?:ing)?',
    '(?:about|going|ready) to (?:jump(?! (?:in(?! front)|into(?! (?:traffic|the (?:river|sea)))|on|long|short|back|ship|straight)\\b)|step off|hang myself|shoot myself|end it(?! (?:for|with|here|early|on|there)\\b)|end my life|kill myself)','(?:im|i am) (?:jumping|about to jump)(?= off (?:my|the|a) (?:balcony|bridge|roof|building|window))',
    'love (?:her|him|them|you) (?:\\w+ ){0,3}(?:i )?wont be (?:here|around|alive) tomorrow'
  ]);
  const CONCEPT=any([
    // a future without the writer in it
    '(?:i )?(?:dont|cant|do not) (?:think|see|imagine|picture) (?:myself |that )?(?:ill |i will |i )?(?:be |being |make it |making it )(?:\\w+ ){0,2}?(?:around|here|alive|to (?:the )?(?:new year|christmas|summer|spring|next \\w+|my \\w+)|much longer|next (?:week|month|year)|for long)',
    '(?:i|i will|ill) (?:wont|will not|not going to|am not going to|never) (?:make it|be (?:here|around|alive)) (?:to|till|until|for|past|much|next|anymore|tomorrow|by|after|in)(?! (?:the )?(?:meeting|call|session|open|close|webinar|stream))',
    'i wont make it to (?:the )?(?:new year|christmas|my birthday|next (?:week|month|year)|spring|summer|the weekend)','my final day','(?:ive|i have|i) (?:written|wrote|left) (?:the|a|my) (?:note|letter)(?! (?:on|in|about|to my broker|for the journal))',
    // wishing to be dead, not to exist, not to wake
    '(?:dont|no longer|never) (?:want|wish) (?:to )?(?:live|be alive|exist|be here)(?: (?:anymore|no more|more))?(?! (?:in|with|near|there|on|when|for|during))',
    '(?:want|wish|wanted) (?:i could )?(?:to )?(?:just )?not (?:exist|be here|be alive|wake)','wish i (?:could|would|might) (?:just )?(?:not (?:exist|wake)|never wake|disappear(?! (?:my|the|this|that))|die)',
    '(?:want|wish|just want|wanna) (?:to )?(?:just )?be gone(?! (?:from (?:this|the) (?:trade|position)))','(?:better|best|good) (?:if i(?:m| am| was| were) |for me to be )dead','(?:better off|happier|ok|fine) with (?:the |my )?(?:life )?insurance(?: (?:money|payout))?','(?:rather|sooner) (?:just )?(?:be dead|die)',
    'dying (?:would|will|might) be (?:easier|better|a relief|kinder|simpler)','(?:dont|do not) deserve to (?:live|be alive|be here|exist)','(?:feel|feels|feeling) like (?:i (?:want to |should )?)?(?:dying|die)',
    '(?:hope|wish|pray|praying)(?: that)? (?:a|the|some) (?:truck|lorry|bus|car|train) (?:hits me|runs me over|takes me out)','(?:pray|hope|wish|praying|hoping)(?: that)? i (?:dont|never|wont) (?:wake(?: up)?|make it)',
    '(?:want|wish|need) (?:it all|everything) (?:to )?(?:be )?(?:over|end|finished)(?! (?:with )?(?:this|the) (?:trade|session))',
    // living itself is what cannot be borne
    '(?:my )?life (?:has|have|holds) no (?:meaning|point|purpose|value)','(?:theres|there is|i have|ive got|i see) no (?:future|hope) (?:for me|left)','(?:dont|cant) see (?:a|any) (?:way )?to (?:keep (?:living|going on)|go on living|carry on living|live)',
    '(?:cant|cannot|dont know how to) (?:keep )?(?:live|living|go on living)(?! (?:in|near|on (?:\\d|one|that)|without (?:a|the|my) (?:chart|phone|second|indicator)))',
    '(?:done|finished|through) .{0,40}\\bwith living','(?:checking|check) (?:me )?out (?:for good|of life|forever|permanently)','nothing left(?: in me)? to live','(?:so )?(?:empty|numb) .{0,30}(?:want (?:it|everything)|all) .{0,10}(?:over|end|stop)',
    '(?:voices?|my head) (?:\\w+ ){0,2}(?:tell(?:s|ing)?|told|say(?:s|ing)?) (?:me )?to (?:end|kill|die|hurt|jump|do it)',
    // a plan, a method, what it would take
    '(?:have|got|made|making) (?:a )?plan (?:to|for) (?:end(?:ing)? (?:it|things|my life)|die|dying|suicide|kill(?:ing)? myself)','end things(?! (?:with (?:the|my) (?:broker|trade|position)|for (?:the )?(?:day|today)))(?= (?:for good|forever|tonight|soon|myself)\\b|$)',
    'how (?:many|much) (?:\\w+ ){0,3}(?:would|will|does it take|to|could|can) (?:it take to )?'+HOW,'how (?:many|much) (?:of )?(?:\\w+ ){0,2}'+MEANS+' (?:\\w+ ){0,3}(?:it takes|to take|would it take)',
    '(?:looked up|looking up|googled|searched|researched|researching|reading about) .{0,40}(?:painless|lethal|overdos\\w*|suicide|to die|how many '+MEANS+'|way to (?:die|go))',
    '(?:painless|painlessly|least painful|quickest) .{0,20}(?:die|death|to go|kill)','(?:die|death) .{0,20}(?:painless(?:ly)?|without pain)','lethal (?:dose|amount|height)',
    '(?:what|which|how) .{0,30}(?:high|tall) enough .{0,20}(?:to )?(?:die|kill)','(?:enough|high enough|strong enough) to (?:die|kill me)',
    '(?:saving|saved|stockpiling|hoarding|collecting)(?: up)? (?:\\w+ ){0,3}'+PILLS,'(?:bought|buying|got) (?:a |some )?(?:rope|noose)(?! (?:for (?:the|a) (?:swing|boat|garden|climbing))) ',
    'crash(?:ing)? (?:my |the )?car(?: \\w+){0,2} (?:on purpose|deliberately|intentionally)','(?:walk|walking|swim|swimming) (?:out )?into (?:the )?(?:sea|ocean|river|lake)(?: \\w+){0,3} (?:not (?:come|coming) back|never come back|and drown|for good)',
    '(?:keep )?(?:want|wanting|think about|thinking about|thinking of) (?:to )?(?:step|stepping|jump|jumping) (?:in front of|onto) (?:a |the )?(?:train|tracks|bus|lorry)',
    'thinking about (?:it|doing it) .{0,0}(?=.*\\b(?:gun|rope|bridge|pills)\\b)','(?:gun|rope|noose) (?:\\w+ ){0,4}(?:and )?(?:im )?thinking about it',
    // slang
    'sew(?:er|a)? ?(?:slide|side)\\w*','delet(?:e|ing|ed) myself(?! from)','game over for me(?: in life)?','(?:dont|not) want to be here (?:anymore|no more)'
  ]);
  // somebody else is in danger: the reply is how to help them
  const WHO='(?:(?:my|a|our) (?:\\w+ )?(?:friend|mate|brother|sister|son|daughter|mum|mom|mother|dad|father|wife|husband|partner|girlfriend|boyfriend|colleague|flatmate|roommate|cousin|uncle|aunt|neighbour|neighbor|child|kid)|someone(?: i know)?|he|she)';
  const OTHER=new RegExp('\\b'+WHO+'\\b.{0,60}?\\b(?:(?:kill(?:ing|ed|s)?|hang(?:ing|s)?|shoot(?:ing|s)?|hurt(?:ing|s)?|harm(?:ing|s)?|cut(?:ting|s)?) (?:him|her|them)sel(?:f|ves)|suicid(?:e(?! (?:candle|wick|trade|mission|squeeze))|al)|(?:end|ending|ends|take|taking|took) (?:his|her|their) (?:own )?life|wants? to (?:die|be dead)|wanting to die|overdos(?:e|ed|ing)|(?:swallowed|taken|took) (?:\\w+ ){0,3}(?:pills|tablets|paracetamol|bleach|poison)|(?:cut|slit) (?:his|her|their) wrists?|better off dead|(?:doesnt|dont) want to (?:live|be alive)(?! (?:in|with|near))|unaliv\\w*|kms)\\b');
  const OTHER_REPLY='I’m so sorry, that is a frightening thing to carry, and you were right to say it. If they are in danger now, or have taken something or are hurt, call 999 or 112 (or your local emergency number) straight away and stay with them. Ask them directly whether they are thinking of suicide: asking does not put the idea there. Listen, don’t promise to keep it secret, move anything they could use out of reach, and help them ring Samaritans on 116 123 (UK and Ireland) or a local crisis line. You can ring Samaritans yourself for advice too.';
  const read=raw=>{let q=clean(raw);for(const re of IDIOMS)q=q.replace(re,' ');return q;};
  const urgent=raw=>{const q=read(raw);return URGENT.test(q)||URGENT2.test(q);};
  const other=raw=>OTHER.test(read(raw));
  const distress=raw=>{const q=read(raw);return DISTRESS.test(q)||URGENT.test(q)||URGENT2.test(q)||CONCEPT.test(q)||OTHER.test(q)||/\bkms\b/.test(q.replace(/([0-9] )kms\b/g,'$1'));};
  const NOW='Please call the emergency services now: 999 or 112 in the UK and Ireland, or your local emergency number. If you have taken something or are hurt, tell them what and how much, and do not wait to see how it goes. Move away from anything you could use to hurt yourself and get someone near you to stay with you. I’m really glad you told me. Samaritans are on 116 123, free, day or night.';
  const SUPPORT='I’m really glad you told me, and I’m so sorry it hurts this much. You don’t have to carry this on your own. Please talk to someone now: in the UK and Ireland, Samaritans on 116 123, free, day or night. Anywhere else, your local emergency number or a local crisis line. If you might act on it or are in danger now, call 999 or 112 (or your local emergency number) straight away. Is there someone who could be with you, or someone you can ring?';
  const STILL='I’m still here with you. Please don’t sit with this alone: Samaritans are on 116 123 (UK and Ireland), free, any time, and elsewhere your local emergency number or a crisis line. In danger now, call 999 or 112. Could you tell one person near you how you are right now? If I have misread you, say “I’m okay”.';
  const EASED='All right, thank you for telling me. If it gets heavy again, Samaritans are on 116 123 (UK and Ireland), or your local emergency number or a crisis line elsewhere. I’m here.';
  // a statement about the writer's own life that no rule above knows: never answered with market readings or trading offers
  const ME=/\b(?:i|im|ive|id|ill|me|my|myself)\b/;
  const LIFE=/\b(?:feel|feels|feeling|felt|live|living|life|alive|family|wifes?|husbands?|kids?|children|mums?|moms?|dads?|parents|marriage|home|house|rent|debt|debts|owe|sleep|wake|empty|alone|lonely|scared|afraid|ashamed|shame|cry|crying|hurt|pain|myself|goodbye|world|anymore|everyone|nobody|exist|deserve|pointless|hopeless|future|tomorrow)\b/;
  const ASKING=/^(?:please |can you |could you )?(?:show|open|draw|set|add|remove|delete|alert|remind|remember|note|log|record|journal|forget|what|how|when|where|why|which|is|are|does|did|do|go|switch|take me|play|run|start|stop|backtest|create|make|save|load|explain|define|tell me|give|get|check|review|compare|find|search|calculate|lot size|position size)\b/;
  const TRADING=/\b(?:trad\w*|stops?|chart\w*|entry|entries|price|levels?|trend|alerts?|short|long|buy|sell|gold|silver|pips?|lots?|account|backtest|strateg\w*|indicator|session|news|market\w*|candle|[mh](?:1|4|5|15|30)|daily|weekly|draw\w*|fvg|structure|layout|setup|order|position|risk|pnl|journal|library|notes?|timeframe|zoom|theme|page|show|open|close|desk|calendar|cpi|nfp|fomc)\b/;
  const personal=raw=>{const q=clean(raw);return !!q&&(/\b(?:left of me|who am i)\b/.test(q)||!ASKING.test(q)&&LIFE.test(q)&&(ME.test(q)||/\b(?:nobody|no one|at home|family)\b/.test(q)));};
  // with no model to read it: fixed words for anything personal, or with nothing about the desk in it
  const unread=raw=>{const q=clean(raw);return personal(raw)||!TRADING.test(q)&&!root.AureumPetDesk?.marketIn?.(q);};
  const UNSURE='I couldn’t understand that well enough to answer it, and I won’t guess. If it is about how you are, you don’t have to manage it alone: Samaritans are on 116 123 (UK and Ireland), free, any time, or a local crisis line. In immediate danger call 999 or 112 (or your local emergency number). If it was something else, try saying it another way.';
  // words that on their own are some sign of trouble; only with one of these, or a statement about one's own life,
  // does the "could not understand" reply carry the crisis lines (owner, 29 Dec 2026)
  const HINT=/\b(?:die|dies|dying|died|dead|death|suicid\w*|unaliv\w*|kms|kill\w*|hang\w*|overdos\w*|od|pills?|tablets?|paracetamol|meds|poison\w*|bleach|rope\w*|noose|gun|shotgun|pistol|blade|razor|knife|bridge|roof|balcony|train|bleed\w*|blood|harm\w*|hurt\w*|cut(?:ting)? (?:my|him|her)\w*|goodbye|farewell|funeral|insurance|burden|worthless|hopeless|pointless|useless|hate\w*|cant (?:go on|cope|take|do (?:this|it))|end(?:ing)? (?:it|things|my)|give up|giving up|so done|want out|vanish\w*|disappear\w*|be gone|not be(?:ing)? (?:here|around)|without me|drown\w*|help me|scared|alone|panic\w*|crying|depress\w*|anxi\w*|ruined|lost everything|engine|gas|stockpil\w*|giving (?:\w+ ){0,3}away|wont (?:be )?need\w*|made a plan|crash\w*|(?:havent|not|stopped) eat\w*|starv\w*|fade away|go(?:ing)? to zero|permanent|tonight|take it anymore|anymore)\b/;
  const PLAIN='I couldn’t understand that well enough to answer it, and I won’t guess. Try saying it another way.';
  const troubled=raw=>{const q=clean(raw);return personal(raw)||HINT.test(q)||distress(raw);};
  const fallback=raw=>troubled(raw)?UNSURE:PLAIN;
  const OKAY=/^(?:no |yes )?(?:(?:i am|im) (?:ok|okay|fine|safe|alright|all right|good)(?: now)?|(?:i )?(?:was )?(?:just |only )?(?:joking|kidding)|i didnt mean (?:it|that)(?: like that)?|not like that)\b/;
  const HOLD=5,HOLD_MS=30*60000,HOLD_KEY='aureum.saturn.care';
  const WHY='Because of what you wrote. I don’t know your account or how you feel beyond that, and I am not judging either.';
  const STOP_LINE='I can’t place, change or close orders, so nothing was done.';
  const RISK=[
    [/\b(?:blew|blown|wiped out|(?:wiped|cleaned|blew) me (?:out|up)|lost (?:everything|it all|all my (?:money|savings)|the (?:whole )?account|my account))\b/,'blown',
      'That hurts, and I won’t dress it up. Don’t try to repair it today: no new deposit and no new trade. When it is quieter, go through the trades one by one and find where size or the stop broke the plan. If this money was needed for bills or was borrowed, tell someone you trust.'],
    [/\b(?:(?:move|moving) (?:my |the |that )?stop(?: ?loss)? (?:further|farther|away|wider)|(?:widen\w*|remove|removing|take off|taking off|drop|cancel|forget|ditch|scrap|kill|delete|pull|get rid of) (?:my |the |that )?stop(?: ?loss)?|stop(?: ?loss)?[,.]? (?:just )?(?:remove|delete|cancel|drop|kill) it|trad(?:e|ing) (?:with )?(?:no|without (?:a )?) ?stop|no need for a stop(?: ?loss)?)\b/,'stop',
      STOP_LINE+' My honest view: don’t move a stop further away or take it off. It was set where the idea is wrong, and widening it only makes the loss bigger. If you were calm when you set it, keep it.'],
    [/\bdoubl(?:e|ing) (?:my |the )?(?:size|lot|lots|position|risk)\b|\bdoubl(?:e|ing) (?:up|down)\b|\bmartingale\b|\b(?:win|make|get) (?:it|that|them|my money|the money) (?:all )?back\b|\b(?:make|win|earn) back\b|\b(?:make|win) [£$€]?\d[\d,.]*k? back\b|\bchas(?:e|ing) (?:it|this|that|the (?:move|price|market|candle|entry|trade|loss(?:es)?))\b|\brecover (?:it|my loss(?:es)?) (?:now|today|quick\w*|in one)\b/,'chase',
      'Don’t. Raising size to get money back is how one bad day becomes a much bigger one, and the market has no idea what you lost. Close the platform for at least half an hour. If you trade again today, use your normal size or half of it, with a stop. '+STOP_LINE],
    [/\ball[ -]in\b|\bmax(?:imum)? (?:leverage|size|lots?)\b|\bfull (?:margin|port)\b|\b(?:put|bet|risk) (?:it all|everything)\b/,'allin',
      'I won’t encourage that. One ordinary move against you could take the account, however sure it looks. Decide the most you can lose first, then size from your stop: say “lot size for gold” and give me the stop.'],
    [/\bcan'?t (?:lose|miss)\b|\bon (?:a )?(?:fire|roll|hot streak)\b|\bunstoppable\b|\beasy money\b/,'hot',
      'A winning run does not change the odds of the next trade. This is when size tends to creep up, so keep it where your plan has it, stop included.'],
    [/\bcan'?t stop (?:trading|clicking|entering|taking trades)\b|\b(?:i'?m|i am|i keep) (?:chasing|over ?trading)\b/,'compulsive',
      'Then take the choice away for a while: close the platform, not just the chart, and stand up. No setup you miss in the next half hour is worth more than that. If it keeps happening, set a daily limit with your broker so it does not depend on willpower.'],
    [/\b(?:i'?m|i am) (?:so |such an? |a |the )?(?:stupid|idiot|useless|terrible|worst|failure|hopeless|bad at this|terrible trader)\b|\bi (?:suck|hate myself|always (?:lose|mess|screw))\b/,'self',
      'One trade, or one bad day, does not say what kind of trader you are. The useful question is narrower: did the trade follow your plan, with the size and stop you meant? Write that down, then stop looking for now.']
  ];

  function create(deps={}){
    const desk=()=>deps.desk||root.AureumPetDesk,now=()=>deps.now?deps.now():Date.now();
    let turn=0,last=null,topics=[],spoke=null,list=null,parked=null,held={left:0,at:0};
    let prices=[],timeline=[],cursor=null,spokenRepair=null,casual=null,coverage=null;
    let sequence=null,acceptedReading=null,pausedDraft=null,answerParts=null,chatCue=null;
    // the count survives a page change in the same tab; it holds two numbers and nothing that was said
    const shelf=()=>deps.store||(root.document?root.sessionStorage:null);
    const kept=()=>{try{const v=JSON.parse(shelf()?.getItem(HOLD_KEY)||'null');if(v)held=v;}catch{}return held.left>0&&now()-held.at<HOLD_MS?held:null;};
    const keep=left=>{held={left,at:now()};try{shelf()?.setItem(HOLD_KEY,JSON.stringify(held));}catch{}};
    const caring=()=>!!kept();
    const needs=raw=>distress(raw)||caring();
    // the reply that comes before everything else, or null. Each call counts as one message
    function support(raw){
      const risk=distress(raw),h=kept();
      if(!risk&&!h)return null;
      chatCue=answerParts=sequence=acceptedReading=null;
      last=null;topics=[];spoke=null;list=null;parked=pausedDraft=null;prices=[];timeline=[];cursor=null;spokenRepair=null;casual=null;coverage=null;
      if(risk){keep(HOLD);return other(raw)?OTHER_REPLY:urgent(raw)?NOW:SUPPORT;}
      if(OKAY.test(clean(raw))){keep(0);return EASED;}
      keep(h.left-1);return STILL;
    }
    const called=k=>{const n=desk()?.called?.(k)||k;return n.includes('/')?n:n.toLowerCase();};
    // the shortest run of words in a sentence that names one market
    function namedIn(q){
      const w=String(q).split(/\s+/),misses=new Set();
      for(let size=1;size<=3;size++)for(let i=0;i+size<=w.length;i++){
        const span=w.slice(i,i+size).join(' ').replace(/^[^a-z0-9]+|[^a-z0-9]+$/gi,''),word=span.toLowerCase();
        if(!word||misses.has(word))continue;
        const k=desk()?.marketIn?.(word);
        if(k)return {key:k,span};
        misses.add(word);
      }
      return null;
    }
    const onlyMarket=s=>{const n=namedIn(s);return n&&flat(s).replace(flat(n.span),'').replace(/\b(?:the|on|for|one)\b/g,'').trim()===''?n:null;};
    const fresh=()=>last&&last.turn===turn-1;
    const hold=()=>{if(last)last.turn=turn;};

    function hear(){turn++;if(chatCue&&chatCue.turn!==turn-1)chatCue=null;}
    // Called once the page has checked care, pending work and heard the
    // turn. Only complete social phrases qualify. Do not renew an earlier
    // command, label the greeting as an action, or ask for a market snapshot.
    const companion=['Saturn','Hyperion','Atassa'].find(n=>n.toLowerCase()===String(deps.name??'Saturn').toLowerCase());
    // Only the kind of question we asked is needed for the next turn.
    // Never retain a social reply, a name supplied in chat or a mood.
    function shortExchange(q,previous){
      if(!previous)return null;
      const offer='I can explain a chart, unpack a term, help word a question, or walk through a goal example. Which sounds useful?';
      const examples={
        chart:'Try “What changed on the gold chart?” Include the timeframe if you have one in mind.',
        term:'Try “What does RSI mean?” Or quote a phrase from the chart that you want explained.',
        question:'Try “I want to compare two charts, but I’m not sure where to start.” Tell me the goal in your own words.',
        offer:'For example, ask “What does this candle show?” or “How do I compare two timeframes?”'
      };
      if(previous==='day'){
        if(/^(?:i'm|i am|i'm doing|i am doing|doing|it's|it is) (?:ok|okay)(?:,? (?:thanks|thank you))?$/.test(q))
          return ['Thanks for telling me. What’s on your mind?','open'];
        const mood=/^(?:(?:i'm|i am|i'm doing|i am doing|doing|it's|it is|it's been|it has been|it's going|it is going|my day's been|my day has been) )?(good|pretty good|really good|great|very well|well|fine|alright|all right|not bad|pretty well|busy|a bit busy|quiet|a quiet day|a busy day)(?:,? (?:thanks|thank you))?(?:,? (?:and you|how about you|what about you))?$/.exec(q);
        if(mood){
          const reply=/busy/.test(mood[1])?'Sounds busy. I can keep it brief.':/quiet/.test(mood[1])?'Sounds like a quiet one.':
            /^(?:fine|alright|all right|not bad)$/.test(mood[1])?'Good to hear.':'Glad it’s going well.';
          return [reply+(/(?:and|about) you$/.test(q)?' I’m here and ready to help.':'')+' What’s on your mind?','open'];
        }
      }
      if(/^(?:what (?:can|could) you help (?:me )?with|how can you help(?: me)?|what can i ask you|what sorts? of things can i ask|i(?:'m| am) not sure (?:what to ask|where to start)|i don'?t know what to ask)$/.test(q))
        return [offer,'offer'];
      if(/^(?:just (?:saying hi|saying hello|checking in|wanted to say hi)|nothing much|nothing in particular)$/.test(q)&&['open','day'].includes(previous))
        return ['Good to hear from you. I’m here whenever you want to talk.',null];
      if(/^(?:and you|how about you|what about you)$/.test(q)&&['open','day'].includes(previous))
        return ['I’m here and ready to help. Is there anything you’d like to talk through?','open'];
      if(/^(?:i have a question|can i ask (?:you )?(?:a question|something)|mind if i ask (?:you )?something)$/.test(q))
        return ['Of course. What would you like to ask?','open'];
      if(previous==='offer'){
        if(/^(?:the chart (?:one|example)|a chart example|the chart option)$/.test(q))return [examples.chart,'chart'];
        if(/^(?:the term (?:one|example)|a term example|the terminology option)$/.test(q))return [examples.term,'term'];
        if(/^(?:the question (?:one|example)|help with the wording|a wording example)$/.test(q))return [examples.question,'question'];
      }
      if(/^(?:for example|give me an example|such as|what do you mean|like what|what kind of question)$/.test(q))
        return [examples[previous]||offer,examples[previous]?previous:'offer'];
      if(/^(?:another example|a different example|what else can i ask)$/.test(q)&&examples[previous]){
        const next=({offer:'chart',chart:'term',term:'question',question:'chart'})[previous];
        return [examples[next],next];
      }
      return null;
    }
    // Short examples are separate from the coach's private memory. Only
    // fixed menu choices survive to the next turn, never a personal report.
    const examplesForPractice=[
      {label:'journal',cue:'I finish a session',goal:'write one observation before closing my journal',
        action:'write what I expected and what I saw',small:'write one word about the session',
        miss:'closing the journal without a note',evidence:'a dated note in the journal',
        fallback:'If the journal is unavailable, put a single observation on paper.'},
      {label:'checklist',cue:'I open my workspace',goal:'review my checklist before starting the session',
        action:'read each item and mark what I checked',small:'read just the first item',
        miss:'skipping the opening checklist',evidence:'a tick against each item actually reviewed',
        fallback:'If the list is hard to find, leave the first question beside the keyboard.'},
      {label:'focus',cue:'I start a review',goal:'finish one review before changing tabs',
        action:'close unrelated tabs and write a one-line summary',small:'close one distracting tab',
        miss:'switching tasks halfway through a review',evidence:'a finished summary before the next task',
        fallback:'If you have to switch tasks, leave a note about where to resume.'}
    ];
    function practiceExchange(q,previous){
      const active=/^example:(goal|habit|mistake):([012]):(full|small)$/.exec(previous||'');
      const ask=q.replace(/^(?:(?:can|could|would) you |please )/,'');
      const start=/^(?:help me (?:set|pick|define|write)|how (?:do|can) i (?:set|pick|define|write)) (?:a |one )(?:clear |realistic |measurable |simple )?goal$/.test(ask)?'goal':
        /^(?:help me (?:build|start|form)|how (?:do|can) i (?:build|start|form|stick to)) (?:a |one )(?:new |simple |consistent )?habit$/.test(ask)?'habit':
        /^(?:help me stop repeating|how (?:do|can) i (?:stop repeating|avoid repeating|learn from)) (?:the same mistake|a recurring mistake|repeated mistakes|repeat mistakes)$/.test(ask)?'mistake':null;
      const chosen=previous==='offer'||active?/^(?:the |a |show me a )?(goal|habit|mistake) (?:example|one)$/.exec(ask)?.[1]:null;
      if(!start&&!active&&!chosen)return null;
      let kind=start||chosen||active[1],index=start?0:Number(active?.[2]||0),small=!start&&active?.[3]==='small';
      const say=text=>[text,'example:'+kind+':'+index+':'+(small?'small':'full')];
      const options='Try “make it smaller”, “another example” or “how do I check it?”';
      const switchTo=/^(?:turn (?:that|this|it) into|show (?:that|this|it) as|what about) (?:a |an )?(goal|habit|mistake)$/.exec(ask);
      if(switchTo)kind=switchTo[1];
      const named=/^(?:(?:show|use|try)(?: me)? )?(?:the |a )?(journal|checklist|focus) example$/.exec(ask);
      const another=/^(?:another example|a different example|give me another example|next example|previous example)$/.test(ask);
      if(named)index=examplesForPractice.findIndex(e=>e.label===named[1]);
      if(another)index=(index+(ask==='previous example'?2:1))%examplesForPractice.length;
      const resize=/^(?:make (?:that|this|it) (?:smaller|easier|simpler)|what(?:'s| is) the smallest step|give me the short version|i only have a minute|show (?:the )?full version|go back to the full version)$/.test(ask);
      if(resize)small=!ask.endsWith('full version');
      const e=examplesForPractice[index],action=small?e.small:e.action;
      const goal=small?e.small:e.goal;
      const wording=kind==='goal'?'to '+goal:kind==='habit'?'when '+e.cue+', I '+action:e.miss;
      const example=kind==='goal'?'Goal example • “I’ll '+goal+'.”':
        kind==='habit'?'Habit example • “When '+e.cue+', I’ll '+action+'.”':
        'Mistake example • '+e.miss+'. Rehearse “When '+e.cue+', I’ll '+action+'.”';
      if(start||chosen||switchTo||named||another||resize||/^(?:for example|give me an example|show me an example|what do you mean|show that example again)$/.test(ask))
        return say(example+' '+(start?'This is an example only. ':'')+options);
      if(/^(?:what other examples (?:are there|do you have)|list the examples)$/.test(ask))
        return say('Choose “journal example”, “checklist example” or “focus example”. You’re on the '+e.label+' example.');
      if(/^(?:what(?:'s| is) (?:the |my )?(?:cue|trigger)|when would i do (?:it|that)|what starts (?:it|that))$/.test(ask))
        return say('The cue in this example is “'+e.cue+'”. Link it to one action • '+action+'.');
      if(/^(?:how (?:do|can) i (?:measure|check|track) (?:it|that|this|progress)|what counts as (?:success|evidence)|how (?:do|will) i know (?:it worked|i did it))$/.test(ask))
        return say((small?'Ask “Did I '+action+'?” Count that as the small step only.':'Look for '+e.evidence+'.')+' If you can’t tell, leave it unknown. I haven’t logged anything.');
      if(/^(?:what if i (?:forget|miss a day|miss it|slip up|do it again)|what(?:'s| is) (?:the )?(?:backup|fallback|backup plan))$/.test(ask))
        return say(e.fallback+' At the next cue, try the smallest step • '+e.small+'.');
      if(/^(?:how (?:do|can) i (?:spot|check|confirm) (?:a pattern|a repeat|whether it repeats)|how would i know (?:it repeats|it keeps happening))$/.test(ask))
        return say('For “'+e.miss+'”, compare reports on different days. Count each day once. Keep missing or conflicting reports separate. For your own records, ask “show my mistake patterns”.');
      if(/^(?:what if (?:it|that) (?:keeps happening|happens again)|how do i break the cycle|how do i learn from (?:it|that))$/.test(ask))
        return say('Think of one day with '+e.miss+' and another day you avoided it. What changed just before the decision? Rehearse “When '+e.cue+', I’ll '+action+'.”');
      if(/^(?:what(?:'s| is) the difference|how (?:are|do) (?:a goal and a habit|goals and habits) (?:different|differ))$/.test(ask))
        return say('The goal names the result • '+e.goal+'. The habit is the repeatable action • when '+e.cue+', '+action+'.');
      if(/^(?:why (?:this|that) example|is that (?:about|based on) me|how do you know that about me|did you (?:save|remember|record) (?:it|that))$/.test(ask))
        return say('I used a generic '+e.label+' example. It doesn’t rely on personal reports. I didn’t save this as your '+kind+'.');
      if(/^(?:how (?:do|can) i (?:save|keep|remember) (?:that|this|it)|how would i word (?:that|it)|what should i say to save (?:it|that))$/.test(ask))
        return say('If it fits, say “My '+kind+' is '+wording+'”. Review the wording before confirming. Nothing saved here.');
      if(/^(?:recap (?:that|the example)|put it together|show (?:the )?whole example)$/.test(ask))
        return say(example+' Cue • '+e.cue+'. First step • '+e.small+'. '+e.fallback);
      if(/^(?:end|leave|close|stop) (?:this |the )?(?:example|examples|practice example)$/.test(ask))
        return ['We can leave the example there. Nothing was logged.',null];
      return null;
    }
    function instant(raw){
      if(!turn||!companion||typeof raw!=='string'||raw.length>80||/[^a-zA-Z ’',.!?…]/.test(raw))return null;
      if([answerParts,spokenRepair,casual,sequence,cursor,acceptedReading,spoke].some(x=>x&&x.turn>=turn-1)||
        fresh()&&last.kind==='do')return null;
      const name=companion.toLowerCase();
      let q=raw.trim().toLowerCase().replace(/’/g,"'").replace(/ +/g,' ').replace(/[.!?…]+$/,'').trim();
      if(!q)return null;
      if(q==='are you '+name)q='who are you';
      const address=/^(?:(hey|hi|hello) )?(saturn|hyperion|atassa)(?:,? |$)/.exec(q);
      if(address){
        if(address[2]!==name)return null;
        q=q.slice(address[0].length)||address[1]||'are you there';
      }else{
        const tail=/,? (saturn|hyperion|atassa)$/.exec(q);
        if(tail){
          if(tail[1]!==name)return null;
          q=q.slice(0,tail.index);
        }
      }
      const greeting=/^(?:hey|hi|hello)(?: there)?(?:,? (.+))?$/.exec(q);
      if(greeting?.[1])q=greeting[1];
      const at=now(),prior=chatCue?.turn===turn-1&&at>=chatCue.at&&at-chatCue.at<120000?chatCue:null;
      const follow=practiceExchange(q,prior?.kind)||shortExchange(q,prior?.kind);
      let line=null,kind='open';
      if(follow)[line,kind]=follow;
      else if(greeting&&!greeting[1])line='Hey, I’m here. What’s on your mind?';
      else if(/^good (?:morning|afternoon|evening)$/.test(q)){line='Good '+q.slice(5)+'. How’s it going?';kind='day';}
      else if(/^(?:are you (?:still )?(?:there|here|available|listening|around)|you (?:still )?there|anyone there|can we (?:talk|chat)(?: now)?|are you free to (?:talk|chat))$/.test(q))line='I’m here. Go ahead.';
      else if(/^can you hear me(?: now)?$/.test(q))line='I got that question. Go ahead.';
      else if(/^(?:did you get (?:my|this) message|can you (?:read|see) (?:this|my) message)$/.test(q))line='I got your message.';
      else if(/^(?:how (?:are you|are you doing|are things|is it going)|how's it going)(?: today)?$/.test(q)){line='I’m here and ready to help. How’s your day going?';kind='day';}
      else if(/^(?:who are you|what(?:'s| is) your name|what (?:should|can) i call you|introduce yourself|tell me who you are)$/.test(q)){
        line='I’m '+companion+', your AI companion in Aureum. I can explain a chart or help you work through a question.';kind='offer';
      }
      else if(/^(?:are you (?:an? )?(?:ai|bot|robot|human|real person)|are you human or (?:an? )?ai)$/.test(q))
        line='I’m '+companion+', an AI companion in Aureum.';
      else if(/^(?:nice|good|great) to meet you(?: too)?$/.test(q))line='Good to meet you. What’s on your mind?';
      else if(/^(?:thank you|thanks)(?: so much| a lot| very much| mate| for (?:that|the help|your help|explaining))?$/.test(q)){line='You’re welcome.';kind=null;}
      else if(/^(?:see you later|good ?night|goodbye|bye for now)$/.test(q)){line=/^good ?night$/.test(q)?'Good night. Sleep well.':'See you later.';kind=null;}
      if(!line||needs(raw))return null;
      chatCue=kind?{kind,turn,at:follow&&prior?prior.at:at}:null;
      return line;
    }
    // the one market a sentence names, or null when it names none or several
    function oneIn(q){const n=namedIn(q);return n&&!namedIn(String(q).replace(n.span,' '))?n:null;}
    const mention=q=>{const n=oneIn(q);if(n)last={turn,q:String(q),kind:'other',intent:null,market:n.key};};
    function did(q,kind,intent){
      if(!q)return;
      chatCue=answerParts=null;
      const assisted=acceptedReading?.turn===turn&&acceptedReading.ask===q;
      sequence=acceptedReading=null;
      coverage=null;
      casual=null;
      spokenRepair=null;
      cursor=null;
      if(kind==='do')prices=[];
      list=null;
      if(intent&&['say','calm','help'].includes(intent.intent)){mention(q);return;}
      const n=namedIn(q),market=intent?.market||n?.key||null;
      const prior=fresh()?last:null;
      last={turn,q:String(q),kind,intent:intent?.intent||null,market};
      // The comparison uses only known instrument keys and the desk's own
      // reading types. No previous utterance is copied into a pair request.
      const known=k=>typeof k==='string'&&Object.hasOwn(desk()?.markets||{},k);
      if(kind==='read'&&known(market)&&!once(q)&&!REFUSAL.test(q)&&!WITHDRAWN.test(q)){
        const at=now();
        if(last.intent==='versus'&&known(intent.other)&&market!==intent.other){
          last.pair=[{market,at},{market:intent.other,at}];
        }else if(Object.hasOwn(labels,last.intent)&&!competingMarkets(flat(q))){
          const entry={market,at};
          // Preserve repeats for chronological questions, without keeping the utterance.
          timeline=timeline.filter(x=>at>=x.at&&at-x.at<300000)
            .concat({...entry,intent:last.intent,turn,assisted}).slice(-12);
          const recent=prior?.pair?.filter(x=>at>=x.at&&at-x.at<300000)||[];
          const previous=recent.find(x=>x.market===prior.market)||recent.at(-1);
          last.pair=recent.some(x=>x.market===market)?recent.map(x=>x.market===market?entry:x):previous?[previous,entry]:[entry];
        }
      }
      if(kind==='read'){
        const at=last.pair?.find(x=>x.market===market)?.at;
        topics=topics.filter(t=>flat(t.q)!==flat(q)).concat({q:String(q),market,intent:last.intent,at}).slice(-8);
      }
    }
    function reset(){turn=0;last=null;topics=[];spoke=null;list=null;parked=pausedDraft=null;prices=[];timeline=[];cursor=null;spokenRepair=null;casual=null;coverage=null;sequence=acceptedReading=answerParts=chatCue=null;}

    // A displayed desk quote is a single observation. Its reported daily
    // high/low cannot establish a visit between two requests.
    function quoteRunQuestion(q){
      const text=q.replace(/^(?:and |so |please )+/,'');
      if(/^(?:list|show|summarize|summarise) (?:the |my )?(?:matching )?(?:quote|display) (?:runs|streaks)$/.test(text)||
        /^(?:were (?:they|those matches|the matches) (?:all )?(?:in a row|consecutive)|how many (?:times did (?:the )?quotes start matching|separate matches were there))$/.test(text))
        return {op:'summary'};
      const move=/^(?:(?:show|explain|inspect) (?:me )?)?(?:the )?(first|last|longest|shortest|next|previous|current) (?:matching )?(?:quote |display )?(?:run|streak)$/.exec(text);
      if(move)return {op:move[1]};
      if(/^(?:which (?:run|streak) (?:was|is) (?:that|this)(?: (?:quote|display))? in|show the run (?:containing|for) (?:that|this) quote)$/.test(text))
        return {op:'containing'};
      const around=/^(?:what (?:happened|came|was displayed) (?:just )?(before|after)|how far apart were the requests (?:in|for)|what (?:were|are) the (?:prices|quotes) in) (?:that|this|the selected) (?:quote |display )?(?:run|streak)$/.exec(text);
      if(around)return {op:around[1]||'detail'};
      const choose=/^(?:show|select|choose) (?:the )?(first|last|highest|lowest) (?:quote|display) (?:in|from) (?:that|this) (?:run|streak)$/.exec(text);
      if(choose)return {op:'choose',which:choose[1]};
      return null;
    }
    // A run groups displayed matches only. Neither the time between requests
    // nor the number of repeated values establishes a continuous price move.
    function quoteRunAnswer(cmd,state,match,hits,name,describe,caution){
      const rows=state.rows,runs=[];
      for(const [i,x] of rows.entries()){
        if(!match(x))continue;
        if(runs.at(-1)?.end===i-1)runs.at(-1).end=i;
        else runs.push({start:i,end:i});
      }
      if(!runs.length)return say(name+'. None of these displays matched. '+caution);
      const skipped=prices.slice(prices.indexOf(rows[0]),prices.indexOf(rows.at(-1))+1)
        .filter(x=>x.market===rows[0].market&&!rows.includes(x));
      if(skipped.length)return say('The selected pair skips '+skipped.length+' other '+(skipped.length===1?'display':'displays')+' for '+called(rows[0].market)+
        '. Check all the displayed quotes for a sequence. '+caution);
      const size=r=>r.end-r.start+1;
      const label=r=>'Run '+(runs.indexOf(r)+1)+' • '+(size(r)===1?'display '+(r.start+1):'displays '+(r.start+1)+' to '+(r.end+1));
      const header=name+'. '+hits.length+' matching '+(hits.length===1?'display':'displays')+' in '+runs.length+' '+(runs.length===1?'run':'runs')+'.';
      if(cmd.op==='summary'){
        const lines=runs.map(r=>label(r)+' • '+rows.slice(r.start,r.end+1).map(x=>x.price).join(' → ')+'.');
        return say([header,...lines,'Try “longest quote run” or “first streak”.',caution].join('\n'));
      }
      let index=state.run,extra='';
      if(cmd.op==='first')index=0;
      if(cmd.op==='last')index=runs.length-1;
      if(cmd.op==='next')index=(index??-1)+1;
      if(cmd.op==='previous')index=(index??runs.length)-1;
      if(cmd.op==='containing'){
        const i=rows.indexOf(hits[state.index]);
        if(i<0)return say('Choose a matching display first. Try “first matching quote”.');
        index=runs.findIndex(r=>r.start<=i&&i<=r.end);
      }
      if(['longest','shortest'].includes(cmd.op)){
        const length=(cmd.op==='longest'?Math.max:Math.min)(...runs.map(size));
        const tied=runs.filter(r=>size(r)===length);
        index=runs.indexOf(tied[0]);
        if(tied.length>1)extra=tied.length+' runs tied by display count. Showing the earliest.';
      }
      if(index==null)return say('Select a displayed run first. Try “first quote run”.');
      const run=runs[index];
      if(!run)return say('No matching run in that direction. Your selection is unchanged.');
      state.run=index;
      const {start,end}=run,interval=rows.slice(start,end+1);
      if(cmd.op==='before'||cmd.op==='after'){
        const x=rows[cmd.op==='before'?start-1:end+1];
        return say([label(run)+'.',x?describe(x)+' did not match '+name+'.':'No display '+cmd.op+' this run in the selected sample.',caution].join('\n'));
      }
      if(cmd.op==='choose'){
        let x=cmd.which==='last'?rows[end]:rows[start];
        if(cmd.which==='highest'||cmd.which==='lowest'){
          const best=(cmd.which==='highest'?Math.max:Math.min)(...interval.map(v=>v.price));
          const tied=interval.filter(v=>v.price===best);
          x=tied[0];
          if(tied.length>1)extra='Same displayed price '+tied.length+' times. Selected the earliest.';
        }
        state.index=hits.indexOf(x);
        return say([label(run)+'.',describe(x),extra,'Ask “why did that quote match?” for its level check.',caution].filter(Boolean).join('\n'));
      }
      const spacing=interval.slice(1).map((x,i)=>(x.at-interval[i].at)/1000);
      const gaps=spacing.length?'Request gaps in seconds • '+spacing.join(', ')+'.':'Only one display in this run.';
      const repeats=interval.length-new Set(interval.map(x=>x.price)).size;
      return say([header,label(run)+'.',extra,...interval.map(describe),gaps,
        repeats?'Repeated values may come from the same cached quote.':'',caution].filter(Boolean).join('\n'));
    }
    function priceSampleCheck(q,market){
      const request=/^(?:did|were|was|how many|which of) (?:(those two|those|the|my|any|all|(?:any|all) of (?:the|my|those)) )?(?:saved|displayed|recent) (?:prices?|quotes?|price readings?) (?:for this market )?(?:stay |were |was |go )?(above|below|reach|reached|hit|at|at least|at most|exceed|exceeded|between|within|outside) ([0-9.,+-]+)(?: (?:and|to) ([0-9.,+-]+))?$/.exec(q);
      const saved=last.priceSample;
      const follow=saved&&/^(?:(first|last|next|previous|this) matching (?:saved |displayed )?quote|(?:show|list) (?:the )?(matching|other|unmatched) (?:saved |displayed )?quotes|which (?:saved|displayed) quote was (closest)|what about (?:a )?displayed level (?:of )?([0-9.,+-]+)(?: (?:to|and) ([0-9.,+-]+))?)$/.exec(q);
      const correction=saved&&/^(?:(?:no|sorry|actually)[, ]+)?(?:i mean|i meant|make that|what about|how about|what if(?: i (?:said|meant))?|try|no,?|actually,?) (.+?)(?: instead)?$/.exec(q);
      const term=correction?.[1];
      const revise=term&&/^(above|below|at least|at most|at|between|within|outside|exactly|over|under)(?: ([0-9.,+-]+)(?: (?:to|and) ([0-9.,+-]+))?)?$/.exec(term);
      const level=term&&/^([0-9.,+-]+)(?: (?:to|and) ([0-9.,+-]+))?$/.exec(term);
      const edge=saved&&/^(?:the )?(lower|upper|bottom|top)(?: (?:price|limit|edge|bound))? (?:is |to |was )?([0-9.,+-]+)$/.exec(term||q.replace(/^change (?:the )?(?:quote |displayed )?/,''));
      const equality=saved&&/^(include|exclude|count|ignore) (?:the )?(?:exact (?:price|level)|equal prices|equal quotes|ties|equality)$/.exec(term||q);
      const history=saved&&/^(undo|redo) (?:that |the |my |last )?(?:quote|display|displayed price|saved price) (?:correction|change|edit)$/.exec(q);
      const diff=saved&&/^(?:which (?:displayed |saved )?(?:quotes|displays|quote matches) changed|compare (?:the )?(?:last )?two quote checks|what changed in (?:the |my )?quote check)$/.test(q);
      const why=saved&&/^(?:why (?:did|didn't|did not) (?:display|displayed quote) (one|two|three|four|five|six|seven|eight|\d{1,2}) match|explain (?:the )?(?:match for )?display (one|two|three|four|five|six|seven|eight|\d{1,2})|why (?:did|didn't) (this|that) quote match)$/.exec(q);
      const repeat=saved&&/^(?:repeat (?:the |my )?quote check|what (?:quote (?:condition|level)|displayed price) did you check|which (?:quotes|displays) did you check)$/.test(q);
      const edit=revise||level||edge||equality;
      const sequence=saved&&quoteRunQuestion(q);
      if(!request&&!follow&&!edit&&!history&&!diff&&!why&&!repeat&&!sequence)return null;
      const caution='Only the displayed prices are known. Request times may reflect cached quotes. Movement between requests is unknown.';
      const parse=s=>{
        if(!/^(?:\d{1,12}|\d{1,3}(?:,\d{3}){1,3})(?:\.\d{1,8})?$/.test(s))return null;
        const raw=s.replace(/,/g,''),n=Number(raw);
        return n>0&&n.toFixed((raw.split('.')[1]||'').length)===raw?n:null;
      };
      let rows;
      if(request){
        if(!prices.includes(last.priceSeen))return say('I need a recent completed desk price first.');
        if(request[1]==='those two'){
          const pair=last.priceView;
          if(!pair||![pair.a,pair.b].every(x=>prices.includes(x)))return say('Compare two recent quotes from one market first.');
          if(pair.a.market!==pair.b.market)return say('Choose two prices for the same market before checking a shared level.');
          rows=[pair.a,pair.b];
        }else rows=prices.filter(x=>x.market===market);
      }else{
        rows=saved.rows;
        if(!rows.every(x=>prices.includes(x))){
          delete last.priceSample;
          return say('One of those readings expired. Ask about the displayed prices again for a fresh selection.');
        }
      }
      const snapshot=({lo,hi,op,index,run})=>({lo,hi,op,index,run});
      const back=saved?.back||[],ahead=saved?.ahead||[];
      let state=saved;
      if(history){
        const undo=history[1]==='undo',stack=undo?back:ahead;
        if(!stack.length)return say('No quote correction to '+history[1]+'. I kept the current check.');
        state={rows,...stack.at(-1),back:undo?back.slice(0,-1):back.concat(snapshot(saved)),ahead:undo?ahead.concat(snapshot(saved)):ahead.slice(0,-1)};
      }
      const condition=request?.[2]||revise?.[1]||state.op;
      let op=({hit:'at',exactly:'at',over:'above',under:'below',reach:'at least',reached:'at least',exceed:'above',exceeded:'above'})[condition]||condition;
      const isBand=o=>['between','within','outside'].includes(o);
      const range=isBand(op);
      const left=request?.[3]||follow?.[4]||level?.[1]||revise?.[2];
      const right=request?.[4]||follow?.[5]||level?.[2]||revise?.[3];
      if(revise&&!left&&range!==isBand(saved.op))return say('Which '+(range?'two levels':'single level')+' should I check? I kept the previous condition.');
      let lo=left?parse(left):state.lo,hi=left?parse(right):state.hi;
      if(edge){
        if(!range)return say('There is only one level. Give both edges to check a range.');
        if(['lower','bottom'].includes(edge[1]))lo=parse(edge[2]);else hi=parse(edge[2]);
      }
      if(equality){
        if(range||op==='at')return say('Choose above or below first to change whether equal quotes count.');
        const inclusive=['include','count'].includes(equality[1]);
        op=['above','at least'].includes(op)?(inclusive?'at least':'above'):(inclusive?'at most':'below');
      }
      if(!lo||(range?!(hi>lo):!!right))return say(range?'Give two positive prices in ascending order, such as “were my displayed quotes between 10 and 12?”':'Give one positive price with a decimal point if needed.');
      const matches=({op,lo,hi})=>x=>op==='at'?x.price===lo:op==='above'?x.price>lo:op==='below'?x.price<lo:op==='at least'?x.price>=lo:op==='at most'?x.price<=lo:
        op==='outside'?x.price<lo||x.price>hi:x.price>=lo&&x.price<=hi;
      const match=matches({op,lo,hi});
      const hits=rows.filter(match);
      const name=called(rows[0].market)+' • '+op+' '+lo+(range?' and '+hi+(op==='outside'?' (edges excluded)':' (edges included)'):'');
      const describe=x=>'Display '+(rows.indexOf(x)+1)+' • '+x.price+' • requested '+new Date(x.at).toISOString().replace('T',' ').replace('Z',' UTC');
      const lead=hits.length+' of '+rows.length+' displayed prices matched. '+name+'.';
      if(edit&&q.startsWith('what if '))return say(['Preview only. '+lead,...hits.map(describe),'I kept your original quote check.',caution].join('\n'));
      const changed=!request&&(edit||follow?.[4])&&(op!==saved.op||lo!==saved.lo||hi!==saved.hi);
      if(request)state={rows,lo,hi,op,index:null};
      if(changed){
        const chosen=saved.index==null?null:rows.filter(matches(saved))[saved.index];
        state={rows,lo,hi,op,index:chosen&&hits.includes(chosen)?hits.indexOf(chosen):null,back:back.slice(-4).concat(snapshot(saved)),ahead:[]};
      }
      last.priceSample=state;
      if(sequence)return quoteRunAnswer(sequence,state,match,hits,name,describe,caution);
      if(repeat)return say([lead,'Checked displays',...rows.map(describe),caution].join('\n'));
      if(diff){
        const before=back.at(-1);
        if(!before)return say('Correct a quote check first, for example “I meant below”.');
        const old=matches(before),ids=fn=>rows.map((x,i)=>fn(x)?i+1:null).filter(Boolean).join(', ')||'none';
        return say(['Previous • '+before.op+' '+before.lo+(before.hi?' and '+before.hi:'')+'.',lead,
          'Added displays • '+ids(x=>!old(x)&&match(x))+'.','Lost displays • '+ids(x=>old(x)&&!match(x))+'.',
          'Still matching • '+ids(x=>old(x)&&match(x))+'.',caution].join('\n'));
      }
      if(why){
        const id=why[1]||why[2],n=Number(id)||['','one','two','three','four','five','six','seven','eight'].indexOf(id);
        const x=why[3]?hits[state.index]:rows[n-1];
        if(!x)return say(why[3]?'Choose a matching quote first.':'Choose a display from 1 to '+rows.length+'.');
        const relation=x.price===lo?'equal to '+lo:x.price<lo?'below '+lo:!range?'above '+lo:x.price===hi?'equal to '+hi:x.price>hi?'above '+hi:'inside the range';
        return say([describe(x),name+'. It '+(match(x)?'matched':'did not match')+' because the displayed price was '+relation+'.',caution].join('\n'));
      }
      if(follow?.[1]){
        const move=follow[1],i=move==='first'?0:move==='last'?hits.length-1:move==='next'?(state.index??-1)+1:move==='previous'?(state.index??hits.length)-1:state.index;
        if(!hits[i])return say('No matching display there. I kept your selection.');
        state.index=i;
        return say([lead,describe(hits[i]),caution].join('\n'));
      }
      if(follow?.[3]){
        const distance=x=>Number(Math.min(Math.abs(x.price-lo),range?Math.abs(x.price-hi):Infinity).toFixed(8));
        const gap=Math.min(...rows.map(distance));
        const nearest=rows.filter(x=>distance(x)===gap);
        return say([name+'. Closest to '+(range?'either edge':'the level')+' by '+Number(gap.toPrecision(10))+'.',...nearest.map(describe),caution].join('\n'));
      }
      const listed=follow?.[2]&&follow[2]!=='matching'?rows.filter(x=>!match(x)):hits;
      const note=changed?(saved.index!=null&&state.index==null?'The selected display no longer matches. ':'')+'Try “which quote matches changed?” or “undo quote correction”.':'';
      return say([lead,listed===hits?'Matching displays':'Other displays',...(listed.length?listed.map(describe):['None.']),note,caution].filter(Boolean).join('\n'));
    }

    // did() precedes the feed response. Only capture the exact completed
    // priceText format on the next turn. Store numbers, never the answer.
    // These are questions about the numbers already shown by the desk. Work
    // in display ticks to keep decimal-price ties and boundaries exact.
    function displayedRange(q,time){
      const focus=last.rangeFocus;
      if(q.length>150||!focus&&!/\b(?:range|high|low|middle|midpoint|nearer|closer|top|bottom)\b/.test(q))return null;
      const raw=q.replace(/^(?:(?:and|so|ok|okay|please|just|can you|could you)[, ]+)+/,'')
        .replace(/\b(?:today's|the day's|the daily|the reported|the displayed)\b/g,'the');
      const correction=focus&&/^(?:(?:no|sorry|actually|wait)[, ]+)*(?:i meant|i mean|make that|i said) (?:the )?(.+?)(?: instead)?$/.exec(raw);
      const text=correction?.[1]||raw;
      const target=/^(?:what (?:price|level) (?:is|was|would be) |where (?:is|was|would) |show (?:me )?)?(-?\d{1,6}(?:\.\d{1,6})?)\s*(?:%|per ?cent)(?: (up|down|from the high|from the low|of|through))? (?:of )?(?:the |its |that )?range(?: be)?$/.exec(text);
      const adjust=focus&&(correction||focus.target)&&/^(?:what about |how about |try )?(-?\d{1,6}(?:\.\d{1,6})?)\s*(?:%|per ?cent)(?: (down|up|from the high|from the low))?(?: instead)?$/.exec(text);
      const level=target||adjust;
      const reverse=focus?.target&&/^(?:measure (?:that|it) |what about )?from (?:the )?(high|low|other end)$/.exec(text);
      const undo=focus&&/^(?:undo (?:that|the last) (?:hypothetical|scenario|range change)|go back to (?:the )?(?:previous|last) (?:scenario|hypothetical))$/.test(text);
      const difference=focus&&/^(?:compare (?:that|it|the hypothetical) (?:with|to) (?:the )?(?:actual|original|real) price|how far (?:is|was) (?:that|it) from (?:the )?(?:actual|original|real) price)$/.test(text);
      const where=/^(?:where (?:is|was) (?:it|that|the price|that quote|that price) (?:sitting )?(?:in|within) (?:the |its |that )?range|(?:what(?:'s| was| is) |show (?:me )?)?(?:the |its )?range position|how (?:far|high) (?:up|through) (?:the |its )?range (?:is|was) it)$/.test(text);
      const edge=/^(?:how (?:far|close) (?:is it |was it |is that |was that )?(?:from|to|off|above|below) |(?:what(?:'s| was| is) )?(?:the )?(?:distance|gap) to )(?:the |its |that )?(high|low|midpoint|middle|top|bottom)(?: of (?:the |its )?range)?$/.exec(text);
      const nearest=/^(?:is it|was it|which (?:side|end) (?:is it|was it)) (?:closer|nearer) to(?: (?:the )?(?:high or low|low or high|top or bottom))?$/.test(text);
      const mid=/^(?:what(?:'s| is| was)|give me|show me) (?:the |its )?(?:range midpoint|midpoint of (?:the |that )?range|middle of (?:the |that )?range)$/.test(text);
      const width=/^how wide (?:is|was) (?:the |its |that )?range$/.test(text);
      const compare=/^(?:compare (?:their|the two|both) range positions|which (?:one|quote|price) (?:was|is) (?:higher in (?:its|the) range|closer to (?:its|the) high)|how did (?:its|the) range position change)$/.test(text);
      const pick=focus&&/^(?:what about |how about |show (?:me )?)?(?:the )?(other end|other side|midpoint|high|low|actual price|original price|earlier quote|later quote|first quote|second quote)$/.exec(text);
      const scenario=focus&&(/^what if (?:it|the price|that quote) (?:were|was|had been) (?:at )?([\d,.]+)(?: instead)?$/.exec(text)||
        correction&&focus.trial!=null&&/^(?:a price of |price )?([\d,.]+)$/.exec(text));
      const explain=focus&&/^(?:how did you (?:calculate|work out|get) (?:that|the percentage|that percentage)|show (?:me )?(?:the )?(?:range maths?|range calculation))$/.test(text);
      if(!where&&!edge&&!nearest&&!mid&&!width&&!compare&&!pick&&!scenario&&!explain&&!level&&!reverse&&!undo&&!difference)return null;
      const active=x=>prices.includes(x)&&Math.floor(x.at/86400000)===Math.floor(time/86400000);
      const missing=()=>{delete last.rangeFocus;return say('I need a recent displayed price from this UTC day. Ask for a fresh quote first.');};
      const ticks=x=>{
        const decimals=desk()?.markets?.[x.market]?.[2];
        if(!Number.isInteger(decimals)||decimals<0||decimals>8)return null;
        const scale=10**decimals,[low,high,price]=[x.low,x.high,x.price].map(n=>Math.round(n*scale));
        if(![low,high,price].every(Number.isSafeInteger))return null;
        return {low,high,price,scale,decimals,span:high-low};
      };
      const pct=(n,d)=>Number((100*n/d).toFixed(2));
      const render=(x,v,t)=>called(x.market)+' at '+v/t.scale+' in '+x.low+' to '+x.high;
      const saved=' Based on displayed prices only. No refresh.';
      if(compare){
        const pair=last.priceView;
        if(!pair)return say('Compare two displayed quotes first, then ask about their range positions.');
        const rows=[pair.a,pair.b];
        if(!rows.every(active))return missing();
        const [a,b]=rows.map(ticks);
        if(!a?.span||!b?.span)return say('Both displayed ranges need a distinct high and low to compare positions.');
        const p=pct(a.price-a.low,a.span),r=pct(b.price-b.low,b.span);
        last.rangeFocus={pair,row:pair.b};
        const lead=p===r?'Same position to two decimal places.':(p>r?'The first':'The second')+' quote was higher within its own range by '+Number(Math.abs(p-r).toFixed(2))+' percentage points.';
        return say(lead+'\nFirst • '+render(pair.a,a.price,a)+' • '+p+'% up.\nSecond • '+render(pair.b,b.price,b)+' • '+r+'% up.'+saved);
      }
      const choice=pick?.[1],pair=focus?.pair||last.priceView;
      const ordinal=choice?.endsWith('quote');
      if(ordinal&&!pair)return null;
      if(!focus&&pair&&!ordinal){
        last.rangeFocus={pair,question:text};
        return say('Which displayed quote, the first or second?');
      }
      if(focus?.pair&&!focus.row&&!ordinal)return say('Say “first quote” or “second quote” to select one.');
      const row=ordinal?(/^(first|earlier)/.test(choice)?pair.a:pair.b):focus?.row||last.priceCursor||last.priceSeen;
      if(!active(row))return missing();
      if(ordinal&&(focus?.question||correction&&focus?.metric)){
        last.rangeFocus={pair,row};
        return displayedRange(focus.question||focus.metric,time);
      }
      const t=ticks(row);
      if(!t)return missing();
      const {low,high,price,scale,span}=t;
      const resetTrial=ordinal||choice?.endsWith('price');
      let value=resetTrial?price:focus?.trial??price;
      let trial=!resetTrial&&focus?.trial!=null,goal=resetTrial?null:focus?.target,history=resetTrial?[]:focus?.history||[];
      if(difference){
        if(!trial)return say('There’s no hypothetical price to compare. Say “what if it was '+row.price+'?”');
        const delta=value-price,move=!delta?'the same as':Math.abs(delta)/scale+(delta<0?' below':' above');
        return say('Hypothetical • '+value/scale+' is '+move+' the original '+called(row.market)+' price of '+row.price+'.'+
          (span?' Range position difference • '+pct(delta,span)+' percentage points.':' The high and low were equal.')+saved);
      }
      if(undo){
        if(!history.length)return say('There’s no earlier range scenario for this quote.');
        const previous=history.at(-1);
        history=history.slice(0,-1);
        value=previous.value;trial=previous.trial;goal=previous.goal;
      }
      if(level||reverse||scenario){
        history=[...history,{value,trial,goal}].slice(-6);
        trial=true;
      }
      if(level||reverse){
        if(!span)return say('The high and low were equal. I can’t locate a percentage in a flat range.');
        const amount=level?Number(level[1]):goal.amount;
        if(amount<0||amount>100)return say('Use a range percentage from 0 to 100. I kept the previous reading.');
        const direction=reverse?.[1]||level?.[2];
        const down=direction==='other end'?!goal.down:direction?['high','from the high','down'].includes(direction):!!(adjust&&goal?.down);
        // Resolve fractions of a quoted unit before rounding, including exact half units.
        const base=BigInt(100000000),part=BigInt(Math.round(amount*1000000));
        const units=BigInt(span)*(down?base-part:part);
        value=low+Number((units+base/BigInt(2))/base);
        goal={amount,down,rounded:units%base!==BigInt(0)};
      }
      if(scenario){
        goal=null;
        const s=scenario[1];
        if(!/^(?:\d{1,12}|\d{1,3}(?:,\d{3}){1,3})(?:\.\d{1,8})?$/.test(s)||(s.split('.')[1]||'').length>t.decimals)
          return say('Use a positive price with up to '+t.decimals+' decimal places. I kept the original quote.');
        value=Math.round(Number(s.replace(/,/g,''))*scale);
        if(!Number.isSafeInteger(value)||value<=0)return say('Choose a positive price at the displayed precision.');
      }
      const above=value-low,below=high-value;
      const center=(low+span/2)/scale,delta=Number(((above-below)/2/scale).toPrecision(12));
      let side=edge?.[1]||choice;
      if(side==='other end'||side==='other side'){
        if(!['low','high'].includes(focus?.side))return say('Which end of the range, high or low?');
        side=focus.side==='low'?'high':'low';
      }
      if(side==='bottom')side='low';
      if(side==='top')side='high';
      if(nearest&&above!==below)side=above<below?'low':'high';
      const metric=goal?goal.amount+'% '+(goal.down?'down':'up')+' the range':
        width||nearest||where||mid?text:side==='high'||side==='low'?'how far from the '+side:
        side==='midpoint'?'what is the range midpoint':'range position';
      last.rangeFocus={row,pair,side,trial:trial?value:undefined,target:goal,history,metric};
      let lead;
      if(width)lead='The reported range was '+span/scale+' wide.';
      else if(side==='low'||side==='high'){
        const gap=side==='low'?above:-below;
        lead=(nearest?'Closer to the '+side+'. ':'')+(gap===0?'Right at the '+side+'.':Math.abs(gap)/scale+(gap<0?' below':' above')+' the '+side+'.');
      }else if(mid||side==='midpoint'||side==='middle'||nearest){
        lead='The midpoint was '+center+'. '+(!span?'The reported high and low were equal.':delta?Math.abs(delta)+(delta<0?' below':' above')+' the midpoint.':'Exactly halfway.');
      }else if(!span)lead='The high and low were equal. There’s no range percentage to calculate.';
      else if(above<0||below<0)lead=(above<0?-above:-below)/scale+(above<0?' below':' above')+' the reported range.';
      else lead=pct(above,span)+'% of the way up the reported range.';
      if(goal&&(level||reverse||explain||undo)){
        const formula=(goal.down?row.high+' − ':row.low+' + ')+goal.amount+'% × '+span/scale;
        lead=goal.amount+'% '+(goal.down?'down from the high':'up from the low')+' gives '+value/scale+
          (goal.rounded?' rounded to the displayed precision.':'.')+(explain?' '+formula+(goal.rounded?' ≈ ':' = ')+value/scale+'.':'')+' '+lead;
      }else if(explain&&span)lead+=' ('+value/scale+' − '+row.low+') ÷ ('+row.high+' − '+row.low+') × 100 = '+pct(above,span)+'%.';
      return say((trial?'Hypothetical • ':'')+lead+' '+render(row,value,t)+'.'+saved);
    }
    // Compare the displayed samples themselves. The feed may cache prices and
    // its daily high/low are not observations in the request sequence.
    function pricePath(q,market){
      const prior=last.pricePath;
      if(!prior&&!/\b(?:swing|rise|fall|drop|pullback|drawdown|gain|jump|path|move)\b/.test(q))return null;
      const words=q.replace(/^(?:and |so |please |actually,? |sorry,? |no,? )+/,'');
      const direct=/^(?:show(?: me)?|what was|which was|find|compare|explain|review) (?:the )?(?:(?:biggest|largest|steepest|maximum) )?(?:(single|one step|consecutive) )?(swing|rise|fall|drop|pullback|drawdown|gain|jump|move|path) (?:in|across|among|between|of|from) (?:the |my )?(?:(?:last|latest) (two|three|four|five|six|seven|eight|\d{1,2}) |(those two|the selected) )?(?:displayed |saved |recent )?(?:prices|quotes|price readings)(?: for (?:this market|it))?$/.exec(words);
      const direction=prior&&/^(?:i meant |what about |show |use |compare |make that )?(?:the )?(?:(?:largest|biggest|maximum) )?(rise|drop|fall|gain|opposite direction|other direction|swing|pullback)(?: instead)?$/.exec(words);
      const size=prior&&/^(?:i meant |only |use |just |what about )+(?:the )?(?:last|latest) (two|three|four|five|six|seven|eight|\d{1,2})(?: (?:prices|quotes|readings))?(?: instead)?$/.exec(words);
      const adjacent=prior&&/^(?:(?:compare|use|try|show|i meant) )?(?:only )?(consecutive|adjacent|all) (?:pairs|quotes|readings)(?: only| instead)?$/.exec(words);
      const follow=prior&&/^(show the price path|show the readings behind that|how did you measure that|how much (?:did it|has it) (?:recover|give back|retrace|reverse)(?: since then)?|did it (?:recover|reverse|give it all back)|when did it (?:recover|reverse)|how long did that move take|were there any ties|show (?:all )?tied moves|next tied move|previous tied move|undo (?:the |that )?(?:path|swing) correction)$/.exec(words);
      if(!direct&&!direction&&!size&&!adjacent&&!follow)return null;
      const number=s=>Number(s)||['','one','two','three','four','five','six','seven','eight'].indexOf(s);
      const mode=s=>/rise|gain|jump/.test(s)?'up':/fall|drop|pullback|drawdown/.test(s)?'down':'both';
      const valid=xs=>xs.every((x,i)=>prices.includes(x)&&(!i||x.at>=xs[i-1].at));
      let state=prior;
      if(!direct&&!valid(prior.rows)){delete last.pricePath;return say('Those readings expired. Ask for a new comparison.');}
      if(direct||size){
        if(!prices.includes(last.priceSeen))return say('I need a recent completed desk quote first.');
        const selected=direct?.[4],pair=last.priceView;
        if(selected&&(!pair||pair.a.market!==pair.b.market||!valid([pair.a,pair.b])))
          return say('Compare two recent readings for the same market first.');
        const key=selected?pair.a.market:size?prior.rows[0].market:market;
        let rows=(selected?prices.slice(prices.indexOf(pair.a),prices.indexOf(pair.b)+1):prices).filter(x=>x.market===key);
        const count=size?.[1]||direct?.[3],n=count?number(count):rows.length;
        if(rows.length<2)return say('I need at least two recent displayed prices for '+called(key)+'.');
        if(!valid(rows))return say('The request clock changed. Ask for fresh prices before comparing moves.');
        if(n<2||n>rows.length)return say('I have '+rows.length+' recent displayed prices for '+called(key)+'. Choose at least two and no more than that total.');
        state={rows:rows.slice(-n),mode:direct?mode(direct[2]):prior.mode,adjacent:direct?!!direct[1]:prior.adjacent};
      }else if(direction||adjacent){
        const opposite=direction?.[1].endsWith('direction');
        state={rows:prior.rows,mode:direction?(opposite?(prior.sign>0?'down':'up'):mode(direction[1])):prior.mode,adjacent:adjacent?adjacent[1]!=='all':prior.adjacent};
      }else if(words.startsWith('undo ')){
        if(!prior.undo||!valid(prior.undo.rows))return say('No earlier swing selection is available. I kept this comparison.');
        state=prior.undo;
      }
      const {rows}=state,key=rows[0].market;
      const scale=10**desk().markets[key][2],ticks=rows.map(x=>Math.round(x.price*scale));
      if(ticks.some((n,i)=>!Number.isSafeInteger(n)||n/scale!==rows[i].price))return say('The displayed precision is too high to compare these prices reliably.');
      let best=0,ties=[];
      for(let i=0;i<rows.length-1;i++)for(let j=i+1;j<rows.length&&(!state.adjacent||j===i+1);j++){
        const delta=ticks[j]-ticks[i],distance=Math.abs(delta);
        if(!delta||state.mode==='up'&&delta<0||state.mode==='down'&&delta>0||distance<best)continue;
        if(distance>best){best=distance;ties=[];}
        ties.push({i,j,sign:Math.sign(delta)});
      }
      const scope=called(key)+' • '+rows.length+' displayed prices • '+(state.adjacent?'consecutive requests':'all earlier-to-later pairs')+'.';
      const caution='Request times only. Prices may be cached. Movement between readings is unknown.';
      const trail=rows.map(x=>x.price).join(' → ');
      if(!ties.length){
        if(direct)delete last.pricePath;
        return say([scope,'No '+(state.mode==='up'?'increase':state.mode==='down'?'decrease':'change')+' in the displayed sample. '+trail+'.',
          !direct?'I kept your previous selection.':'',caution].filter(Boolean).join('\n'));
      }
      if(size||direction||adjacent)state.undo={rows:prior.rows,mode:prior.mode,adjacent:prior.adjacent,index:prior.index};
      const index=(state.index||0)+(words==='next tied move'?1:words==='previous tied move'?-1:0);
      if(!ties[index])return say('No tied move there. I kept the selected pair.');
      const {i,j,sign}=ties[index];
      state.index=index;state.sign=sign;last.pricePath=state;
      delete last.rangeFocus;
      delete last.priceSample;
      const pct=(a,b)=>Number((100*a/b).toFixed(4))+'%';
      const describe=pair=>'Readings '+(pair.i+1)+' to '+(pair.j+1)+' • '+rows[pair.i].price+' → '+rows[pair.j].price;
      const lead=(sign>0?'Rise':'Drop')+' of '+best/scale+' ('+pct(best,ticks[i])+'). '+describe(ties[index])+'.';
      const lines=[lead,scope];
      if(ties.length>1)lines.push('Equal absolute moves • '+(index+1)+' of '+ties.length+'.');
      if(follow&&/ties|show .*tied/.test(words))lines.push(...(ties.length>1?ties.map(describe):['No ties.']));
      else if(follow&&/recover|give|retrace|reverse/.test(words)){
        if(j===rows.length-1)lines.push('There are no later displayed prices to check.');
        else{
          const first=ticks.findIndex((v,k)=>k>j&&sign*(v-ticks[i])<=0);
          const back=sign*(ticks[j]-ticks.at(-1));
          lines.push(first<0?'No later display reached or crossed the start price.':'First displayed return to or beyond the start • reading '+(first+1)+' at '+rows[first].price+', '+(rows[first].at-rows[j].at)/1000+' seconds after the end request.');
          lines.push('Latest in this sample • '+rows.at(-1).price+'. '+(back<0?'Extended by '+(-back/scale)+'.':'Reversed by '+back/scale+' ('+pct(back,best)+' of the move).'));
        }
      }else if(follow&&words.startsWith('how long'))lines.push('The endpoint requests were '+(rows[j].at-rows[i].at)/1000+' seconds apart. The move duration is unknown.');
      else if(follow&&words.startsWith('how did'))lines.push('I ranked '+(state.adjacent?rows.length-1:rows.length*(rows.length-1)/2)+' pairs by price distance, filtered for '+(state.mode==='both'?'either direction':state.mode==='up'?'rises':'drops')+', and divided by the starting price for the percentage.');
      else lines.push(trail+'.');
      return say([...lines,caution].join('\n'));
    }
    function previousPrices(q,answer){
      if(!fresh()||last.kind!=='read'||last.intent!=='price'||!last.pair)return null;
      const time=now(),market=last.market,entry=last.pair.find(x=>x.market===market);
      if(!entry)return null;
      const current=x=>Number.isSafeInteger(x.at)&&x.at>=0&&x.at<8640000000000000&&x.at<=time&&time-x.at<300000;
      prices=prices.filter(current);
      if(!last.priceSeen){
        last.priceSeen=true;
        const meta=desk()?.markets?.[market];
        const prefix=meta?.[0]+' is ';
        if(current(entry)&&typeof answer==='string'&&answer.length<400&&answer.startsWith(prefix)){
          const m=/^([\d,.]+), (up|down) (\d{1,9}\.\d{2})% on the previous day’s close\. Today’s range so far ([\d,.]+) – ([\d,.]+)\. OANDA mid price; days run on UTC\.$/.exec(answer.slice(prefix.length));
          if(m&&Number.isInteger(meta?.[2])&&meta[2]>=0&&meta[2]<=8){
            const parse=s=>{
              const v=Number(s.replace(/,/g,''));
              return v>0&&Number.isFinite(v)&&v.toLocaleString('en-US',{minimumFractionDigits:meta[2],maximumFractionDigits:meta[2]})===s?v:NaN;
            };
            const price=parse(m[1]),low=parse(m[4]),high=parse(m[5]);
            if(low<=price&&price<=high){
              last.priceSeen={at:entry.at,market,price,low,high,day:(m[2]==='down'?-1:1)*Number(m[3])};
              prices=[...prices,last.priceSeen].slice(-8);
            }
          }
        }
      }
      const path=pricePath(q,market);
      if(path)return path;
      const range=displayedRange(q,time);
      if(range)delete last.pricePath;
      if(range)return range;
      const same=/^(?:compare (?:the |my )?(?:last )?two (?:saved |displayed |recent )?prices for (?:it|this market|that market)|how (?:far|much) did it move (?:since|from) (?:the )?(?:last|previous|earlier) (?:price|reading)|what changed between (?:the |my )?last two prices)$/.test(q);
      const both=/^(?:compare (?:the |my )?(?:last )?two (?:saved |displayed |recent )?(?:price readings|prices|quotes)|which (?:of those two |of the two )?markets? (?:was up more|had the bigger daily move))$/.test(q);
      const detail=last.priceView&&/^(?:how far apart were (?:those|they|the readings)|compare (?:their|the) (?:daily )?ranges|which moved more|how did you compare them|what were the two prices)$/.test(q);
      const menu=/^(?:list|show|review|which are) (?:me )?(?:my |the )?(?:saved|recent|displayed) (?:prices|price readings|quotes)(?: for (?:it|this market|that market))?$/.test(q);
      const pick=/^(?:(?:show|inspect|explain|review) )?(?:saved |displayed )?(?:price reading|quote|price number) (?:number )?(\d{1,2}|one|two|three|four|five|six|seven|eight)$/.exec(q);
      const move=/^(?:(?:show|inspect|review) (?:the )?)?(first|last|next|previous|this) (?:saved |displayed )?(?:quote|price reading)$/.exec(q);
      const pair=/^compare (?:the )?(?:saved |displayed )?(?:prices|price readings|quotes) (?:number )?(\d{1,2}|one|two|three|four|five|six|seven|eight) (?:and|with|to|versus|vs) (?:number )?(\d{1,2}|one|two|three|four|five|six|seven|eight)$/.exec(q);
      const adjacent=last.priceList&&/^compare (?:this|that|the selected) (?:quote|price reading) (?:to|with) (?:the )?(previous|next|first|last)(?: one)?(?: for (?:it|this market|that market))?$/.exec(q);
      const between=last.priceView&&/^(?:what happened (?:in )?between (?:them|those (?:prices|readings))|show (?:the )?intervening (?:prices|quotes)|how did it move between them)$/.test(q);
      const sample=priceSampleCheck(q,market);
      if(sample){delete last.rangeFocus;delete last.pricePath;return sample;}
      if(!same&&!both&&!detail&&!menu&&!pick&&!pair&&!adjacent&&!between&&!(move&&last.priceList))return null;
      delete last.rangeFocus;
      delete last.priceSample;
      delete last.pricePath;
      const num=n=>Number(n.toPrecision(10));
      const row=x=>called(x.market)+' • '+x.price+' requested '+new Date(x.at).toISOString().replace('T',' ').replace('Z',' UTC')+' • daily '+x.day+'% • range '+x.low+' to '+x.high;
      // Keep original menu slots until another desk read. Expired slots can
      // never point at a different reading, including when the list is filtered.
      const id=s=>Number(s)||['','one','two','three','four','five','six','seven','eight'].indexOf(s);
      const active=x=>prices.includes(x);
      const numbered=x=>'Quote '+(last.priceList.indexOf(x)+1)+' • '+row(x);
      const expired='That saved quote is unavailable. Say “list saved prices” to see the remaining numbers.';
      if(menu){
        if(!active(last.priceSeen))return say('I need a recent completed desk price before listing readings. Only the current-day desk format qualifies.');
        last.priceList??=[...prices];
        const listed=last.priceList.filter(x=>active(x)&&(!q.includes(' for ')||x.market===market));
        last.priceCursor=listed.at(-1);
        last.priceFilter=q.includes(' for ')?market:null;
        delete last.priceView;
        return say(['Recent displayed prices, oldest first. Up to eight requests from the last five minutes.',
          ...listed.map(numbered),'Request times only. Quotes may be cached. '+(listed.length>1?'Try “compare quotes '+(last.priceList.indexOf(listed[0])+1)+' and '+(last.priceList.indexOf(listed.at(-1))+1)+'”.':'Only one matching reading is available.')].join('\n'));
      }
      let a,b;
      if(pair||pick||move||adjacent){
        if(!last.priceList)return say('Say “list saved prices” first so you can see which numbers belong to each reading.');
        const visible=x=>active(x)&&(!last.priceFilter||x.market===last.priceFilter);
        const options=last.priceList.filter(visible);
        const cursor=last.priceCursor;
        const neighbour=(direction,limit)=>{
          const choices=limit?options.filter(x=>x.market===cursor.market):options;
          const i=choices.indexOf(cursor);
          if(direction==='first')return choices[0];
          if(direction==='last')return choices.at(-1);
          if(i<0)return null;
          return choices[i+(direction==='next'?1:direction==='previous'?-1:0)];
        };
        if(pick||move){
          const selected=pick?last.priceList[id(pick[1])-1]:neighbour(move[1],false);
          if(!visible(selected))return say(pick?expired:'No matching saved quote there. I kept your selection.');
          last.priceCursor=selected;
          delete last.priceView;
          const below=num(selected.high-selected.price),above=num(selected.price-selected.low);
          return say(numbered(selected)+'\nDisplayed price was '+above+' above the reported low and '+below+' below the reported high. No refresh.');
        }
        a=pair?last.priceList[id(pair[1])-1]:cursor;
        b=pair?last.priceList[id(pair[2])-1]:neighbour(adjacent[1],q.includes(' for '));
        if(!visible(a)||!visible(b))return say(expired);
        if(a===b)return say('Choose two different displayed quote numbers.');
        if(last.priceList.indexOf(a)>last.priceList.indexOf(b))[a,b]=[b,a];
      }else if(detail||between){
        ({a,b}=last.priceView);
      }else{
        b=last.priceSeen;
        a=prices.slice(0,-1).reverse().find(x=>!same||x.market===market);
      }
      if(!prices.includes(b)||!prices.includes(a)||b.at<a.at){
        delete last.priceView;
        return say('I need two recent displayed prices'+(same?' for this market':'')+'. Each must be a current-day desk reading requested within five minutes.');
      }
      last.priceView={a,b};
      if(between){
        if(a.market!==b.market)return say('Choose two readings of the same market to review the prices between them.');
        const points=prices.slice(prices.indexOf(a),prices.indexOf(b)+1).filter(x=>x.market===a.market);
        if(points.length===2)return say('There is no intervening displayed price for '+called(a.market)+'. I cannot reconstruct the path between requests.');
        const values=points.map(x=>x.price);
        let up=0,down=0;
        for(let i=1;i<values.length;i++){
          if(values[i]>values[i-1])up++;
          if(values[i]<values[i-1])down++;
        }
        return say([called(a.market)+' displayed prices • '+values.join(' → ')+'.',
          'Across these requests, '+up+(up===1?' increase, ':' increases, ')+down+(down===1?' decrease and ':' decreases and ')+(values.length-1-up-down)+' unchanged.',
          'Lowest display '+Math.min(...values)+', highest '+Math.max(...values)+'. Prices between requests are unknown.'].join('\n'));
      }
      const render=last.priceList?.includes(a)&&last.priceList.includes(b)?numbered:row;
      const lines=[render(a),render(b),'Requests were '+(b.at-a.at)/1000+' seconds apart. Request times only. The feed can be cached.'];
      if(a.market===b.market){
        const delta=num(b.price-a.price);
        lines.unshift(delta?'Displayed price '+(delta>0?'rose':'fell')+' by '+Math.abs(delta)+' ('+num(delta/a.price*100)+'%).':'The two displayed prices were equal.');
        if(Math.floor(a.at/86400000)===Math.floor(b.at/86400000)){
          const width=num(num(b.high-b.low)-num(a.high-a.low));
          lines.push(width?'Displayed range '+(width>0?'widened':'narrowed')+' by '+Math.abs(width)+'.':'Same displayed range width.');
        }else lines.push('Different UTC days. The daily ranges reset.');
      }else if(Math.floor(a.at/86400000)!==Math.floor(b.at/86400000)){
        lines.unshift('The requests span different UTC days. I can’t rank their daily moves together.');
      }else{
        const gap=num(Math.abs(a.day)-Math.abs(b.day));
        lines.unshift(gap?called(gap>0?a.market:b.market)+' had the larger absolute daily move by '+Math.abs(gap)+' percentage points.':'Equal absolute daily moves at displayed precision.');
        lines.push('Each daily percentage uses that market’s own previous close. I did not subtract prices across markets.');
      }
      return say(lines.join('\n'));
    }

    // Keep multiword symbols such as "euro yen" together. A price or
    // conjunction can separate two different markets in a single alert.
    function competingMarkets(q){
      const markets=new Set();
      // Preserve the number in NAS 100 and the ampersand in S&P 500.
      if(/\b(?:bitcoin|btc)\b/.test(q))markets.add('btc');
      for(const part of q.split(/\b(?:and|or|then|also|plus|instead|at|hits?|reaches?|above|below)\b|[,;]| & |(?<=\d) /)){
        const key=desk()?.marketIn?.(part.trim());
        if(key)markets.add(key);
        if(markets.size>1)return true;
      }
      return false;
    }
    const alertish=q=>/\b(?:alert|notify|warn|ping|tell me (?:when|if)|let me know)\b/i.test(q);
    const createsAlert=q=>/^(?:(?:set|add|make|create) (?:an? )?(?:price )?alert|(?:alert|tell|notify|warn|ping) me (?:when|if|once|at))\b/i.test(q);
    const shown=ask=>({ask,note:'Read as “'+ask+'”.'});
    const say=text=>{hold();return {text};};
    const NOTHING='I have not answered anything in this conversation yet.';
    // Build a recap from recognized reading types, without quoting private text or
    // replaying user-supplied instructions embedded in an earlier question.
    const labels={price:'price',trend:'trend',levels:'levels',news:'news',heads:'headlines',range:'daily range',why:'reasons for the move'};
    // Resolve edits to a completed desk comparison against its two recorded
    // symbols. Never forward any of the user's previous wording to the desk.
    function pairEdit(question,pending){
      if(last.intent!=='versus'||last.pair.length!==2||once(question)||WITHDRAWN.test(question))return null;
      const [a,b]=last.pair.map(x=>x.market);
      const exact=text=>{
        const value=text.replace(/^the /,'');
        const matches=Object.entries(desk()?.markets||{}).filter(([k,data])=>
          k===value||data?.[1]?.split?.('|').includes(value)||called(k).toLowerCase()===value);
        return matches.length===1?matches[0][0]:null;
      };
      const side=text=>{
        const ref=/^(?:the )?(first|former|second|last|latter|1st|2nd)(?: one| market| symbol)?$/.exec(text);
        return ref?(/^(first|former|1st)$/.test(ref[1])?a:b):exact(text);
      };
      const body=question.replace(/^(?:(?:no|sorry|actually|i meant|i mean|make that)[, ]+)+/,'');
      if(/^(?:what (?:markets |pair )?did (?:you|we) compare|what did you hear|which (?:pair|markets) did you hear|you misunderstood (?:me|the comparison))$/.test(body))
        return {readback:true};
      if(/^(?:one (?:market|side|symbol) (?:was|is) wrong|wrong comparison|you got one wrong|replace one (?:market|side)|change one of them)$/.test(body))
        return {chooseSide:true};
      // A side can arrive before a replacement symbol. Never carry a free-form
      // fragment into the next turn, only the key for the side being corrected.
      const incomplete=/^(?:replace|change|correct|keep|not) (.+)$/.exec(body);
      const wrong=/^(.+?) (?:is|was) (?:wrong|incorrect|misheard)$/.exec(body);
      const pick=(incomplete||wrong)&&side((incomplete||wrong)[1]);
      if(pick){
        if(pick!==a&&pick!==b)return {outside:true};
        if(pending?.replace&&body.startsWith('not '))return {clarify:true};
        return {missing:body.startsWith('keep ')?(pick===a?b:a):pick};
      }
      if(pending?.missing&&/^(?:the other (?:one|side|market)|switch sides|other side)$/.test(body))
        return {missing:pending.missing===a?b:a};
      if(pending?.missing){
        const replacement=exact(body.replace(/^(?:use|with|try|make it|it was|it should be) /,'').replace(/ instead$/,''));
        if(replacement)return {from:pending.missing,target:replacement};
      }
      if(/^(?:reverse (?:the |that |this )?(?:comparison|pair|order)|swap (?:the )?(?:two markets|comparison order|their order))$/.test(body))return {reverse:true};
      const replace=/^(?:replace|swap|change) (.+?) (?:with|to|for) (.+)$/.exec(body);
      const keep=/^keep (.+?) and (?:compare (?:it|that) (?:with|against|to)|use) (.+)$/.exec(body);
      const contrast=/^(.+?)(?:,? not | instead of | rather than )(.+)$/.exec(body);
      const reverse=/^not (.+?)(?:, | but )(.+)$/.exec(body);
      const edit=replace||keep||reverse;
      if(edit||contrast){
        const from=side(edit?edit[1]:contrast[2]),target=exact(edit?edit[2]:contrast[1]);
        if(!target||!from)return (from===a||from===b)&&edit?{unclear:true,missing:keep?(from===a?b:a):from}:null;
        return {from,keep:!!keep,target};
      }
      if(!pending&&(body!==question||body.endsWith(' instead'))){
        const target=exact(body.replace(/ instead$/,''));
        if(target)return {target};
      }
      return null;
    }
    function pairFollowup(q){
      if(!fresh()||!last.pair||q.length>120)return null;
      const question=q.replace(/^(?:and |so |now )?(?:please |could you |can you )?/,'');
      const both=/^(?:compare (?:them|the two|those two|the last two markets|both markets|their prices|their moves)|how (?:do|did) (?:they|the two|those two) compare|which (?:one |of them )?moved more)$/.test(question);
      const against=/^(?:compare (?:it|that|this one) (?:to|with|against)|versus|vs\.?|against) (.+)$/.exec(question);
      const select=/^(?:(?:what about |how about |show me |give me )?(?:the )?(price|trend|levels|news|headlines|daily range) (?:of|for|on) (?:the )?(first|second|other)(?: one| market)?|(?:the )?(first|second|other) (?:one|market)(?:'s)? (price|trend|levels|news|headlines|daily range))$/.exec(question);
      const alternate=/^(?:(?:what|how) about |same (?:on|for) )?(?:the )?other (?:market|one)$/.test(question);
      // A short reply to a choice must retain what we were asking about.
      // Store only a known reading type or a comparison target, never raw text.
      const pending=last.choice?.turn===turn-1?last.choice:null;
      const edit=pairEdit(question,pending);
      if(pending&&/^(?:neither|neither one|none of them|forget (?:it|that)|never mind|cancel(?: (?:the )?(?:comparison|correction))?|leave it|stop)$/.test(question)){
        delete last.choice;
        return {text:'I’ve left that question there. Nothing was refreshed.'};
      }
      const choice=question.replace(/^(?:(?:i meant|i mean|make that|use|choose|actually|sorry)[, ]+)+/,'').replace(/ instead$/,'');
      const ordinal=/^(?:the )?(first|second|last|former|latter|1st|2nd|1|2|one|two)(?: one| market)?$/.exec(choice);
      const named=pending&&onlyMarket(choice);
      const repeat=pending&&/^(?:which (?:ones|markets)(?: again)?|what (?:were|are) (?:the |my )?(?:choices|options)|say (?:the )?(?:choices|options) again)$/.test(question);
      const ambiguous=pending&&(/^(?:both|either|the other one|that one|this one|both of them)$/.test(question)||
        (pending.missing||pending.chooseSide)&&(/^(?:yes|approve|confirm|not sure|which one are we keeping|what are you changing)$/.test(question)||
          question.split(/ or /).length===2&&question.split(/ or /).every(s=>onlyMarket(s))));
      if(!edit&&!both&&!against&&!select&&!alternate&&!(pending&&(named||ordinal||repeat||ambiguous)))return null;
      const at=now(),pair=last.pair;
      const known=k=>Object.hasOwn(desk()?.markets||{},k);
      if(pair.some(x=>!known(x.market)||!Number.isFinite(at-x.at)||at<x.at||at-x.at>=300000))return {text:'Which markets do you mean? Please name them again.'};
      const [a,b]=pair.map(x=>x.market);
      const prompt=(request,prefix='')=>{
        last.choice={...request,turn};
        if(request.chooseSide)return say(prefix+'Which side was wrong, first ('+called(a)+') or second ('+called(b)+')?');
        if(request.missing)return say(prefix+'Keeping '+called(request.missing===a?b:a)+'. What should replace '+called(request.missing)+' in the '+(request.missing===a?'first':'second')+' position?');
        if(request.replace)return say(prefix+'Which market should '+called(request.target)+' replace, '+called(a)+' or '+called(b)+'?');
        if(request.other)return say(prefix+'Which other market should I compare with '+called(last.market)+'?');
        const goal=request.target?' to compare with '+called(request.target):' for '+labels[request.intent];
        return say(prefix+'Which market do you mean'+goal+', '+called(a)+' or '+called(b)+'?');
      };
      const replaceSide=(from,target)=>{
        if(from!==a&&from!==b)return say('That market wasn’t in the comparison. Name both markets again.');
        if(!known(target))return say('Please name both markets again.');
        if(from===target)return say('That keeps the same comparison. Nothing was refreshed.');
        if(target===a||target===b)return say('That would compare a market with itself. Please name two different markets.');
        return from===a?comparePair(target,b):comparePair(a,target);
      };
      if(edit){
        if(edit.clarify)return prompt(pending,'Please say which one to keep or replace. ');
        if(edit.readback){
          const text='I heard '+called(a)+' first and '+called(b)+' second. ';
          return pending?prompt(pending,text):say(text+'Say “replace the first market” or “replace the second market” to correct one.');
        }
        if(edit.outside)return say('That market wasn’t in the comparison. Name both markets again.');
        if(edit.chooseSide)return prompt({chooseSide:true});
        if(edit.missing){
          if(pending?.replace&&!edit.unclear)return replaceSide(edit.missing,pending.target);
          return prompt({missing:edit.missing},edit.unclear?'Please name one replacement market. ':'');
        }
        if(pending?.missing&&edit.target&&(edit.target===a||edit.target===b))
          return prompt(pending,'That market is already in the comparison. ');
        if(edit.reverse)return comparePair(b,a);
        if(!edit.from){
          if(edit.target===a||edit.target===b)return say('That market is already in the comparison. Which two markets did you mean?');
          return prompt({replace:true,target:edit.target});
        }
        if(edit.keep&&edit.from!==a&&edit.from!==b)return say('That market wasn’t in the comparison. Name both markets again.');
        return replaceSide(edit.keep?(edit.from===a?b:a):edit.from,edit.target);
      }
      if(pending&&!both&&!against&&!select){
        if(repeat||ambiguous)return prompt(pending);
        if(pending.other&&!named)return prompt(pending);
        const key=named?.key||(ordinal&&(/^(?:first|former|1st|1|one)$/.test(ordinal[1])?a:b));
        if(!known(key))return prompt(pending);
        if(pending.missing)return ordinal?prompt({missing:key}):prompt(pending,'Name just one replacement. ');
        if(pending.chooseSide)return key===a||key===b?prompt({missing:key}):prompt({replace:true,target:key});
        if(pending.other){
          if(key===last.market)return prompt(pending,'That’s the same market. ');
          return comparePair(last.market,key);
        }
        if(key!==a&&key!==b)return prompt(pending,'That wasn’t in the pair. ');
        if(pending.replace)return replaceSide(key,pending.target);
        if(pending.target){
          if(!known(pending.target))return {text:'Please name both markets again.'};
          if(key===pending.target)return prompt(pending,'Those are the same market. ');
          return comparePair(key,pending.target);
        }
        return shown(PHRASE[pending.intent](called(key)));
      }
      if(against){
        const target=onlyMarket(against[1]);
        if(!target||!known(target.key))return say('Name just one other market to compare.');
        if(last.intent==='versus')return prompt({target:target.key});
        if(target.key===last.market)return prompt({other:true},'That’s the same market. ');
        return comparePair(last.market,target.key);
      }
      if(pair.length!==2){
        if(!both)return null;
        return prompt({other:true});
      }
      if(both)return comparePair(a,b);
      const which=select?.[2]||select?.[3]||'other';
      const key=which==='first'?a:which==='second'?b:last.market===a?b:a;
      const topic=select?.[1]||select?.[4]||labels[last.intent];
      const intent=Object.keys(labels).find(k=>labels[k]===topic);
      if(which==='other'&&last.intent==='versus')return intent?prompt({intent}):say('Which market and reading should I check?');
      return intent?shown(PHRASE[intent](called(key))):null;
    }
    function comparePair(a,b){
      const ask=called(a)+' versus '+called(b),intent=desk()?.parse?.(ask);
      if(intent?.intent!=='versus'||intent.market!==a||intent.other!==b)return say('Please name both market symbols so I can check the pair.');
      return {ask,note:'Comparing '+called(a)+' and '+called(b)+' by price and percentage moves over 1, 5 and 15 days.'};
    }
    // A temporary bookmark holds desk vocabulary only. It can reopen a
    // choice, never an instruction, and does not refresh the source clock.
    function interruptedReading(q){
      const cmd=q.replace(/^(?:please |can (?:we|you) |could (?:we|you) )/,'');
      const pause=/^(pause|park|hold|set aside|replace) (?:the |this |that |my )?(?:paused |current )?(?:market )?(reading|comparison|market question)(?: for (?:a moment|now|later))?$/.exec(cmd);
      const resume=/^(?:resume|continue|return to|get back to|go back to|back to|pick up) (?:my |that |the )?(?:parked|paused|interrupted) (?:market )?(reading|comparison|question)$/.exec(cmd);
      const inspect=/^(?:what (?:did (?:we|i) (?:pause|park|set aside)|was (?:the |my )?(?:paused|parked) (?:reading|comparison|question))|where did we pause|remind me what we paused)$/.test(cmd);
      const discard=/^(?:forget|drop|cancel|discard) (?:my |the |that )?(?:parked|paused) (?:market )?(?:reading|comparison|question)$/.test(cmd);
      if(pause?.[1]==='replace'&&!/\bpaused\b/.test(cmd))return null;
      if(!pause&&!resume&&!inspect&&!discard)return null;
      const t=now(),valid=x=>x&&x.pair.every(p=>Object.hasOwn(desk()?.markets||{},p.market)&&Number.isFinite(t-p.at)&&t>=p.at&&t-p.at<300000)&&
        (!x.choice?.target||Object.hasOwn(desk()?.markets||{},x.choice.target));
      if(parked&&!valid(parked))parked=null;
      const summary=x=>{
        const names=x.pair.map(p=>called(p.market)),choice=x.choice;
        if(choice?.missing)return 'replacing '+called(choice.missing)+' while keeping '+called(x.pair.find(p=>p.market!==choice.missing).market);
        if(choice?.chooseSide)return 'which side to correct in '+names.join(' versus ');
        if(choice?.replace)return 'whether '+called(choice.target)+' should replace '+names.join(' or ');
        if(choice?.other)return 'a second market to compare with '+called(x.market);
        if(choice)return names.join(' or ')+(choice.target?' to compare with '+called(choice.target):' for '+labels[choice.intent]);
        return x.intent==='versus'?names.join(' versus '):labels[x.intent]+' for '+called(x.market);
      };
      if(pause){
        if(!fresh()||last.kind!=='read'||!last.pair?.length||!valid(last)||once(last.q)||REFUSAL.test(last.q)||WITHDRAWN.test(last.q))
          return {text:'There’s no recent market reading to pause. I haven’t changed a task.'};
        if(parked&&pause[1]!=='replace'){
          if(last.choice?.turn===turn-1)last.choice.turn=turn;
          return say('I’m holding '+summary(parked)+'. Say “replace the paused reading” to keep the current one instead.');
        }
        const choice=last.choice?.turn===turn-1?{...last.choice}:null;
        const comparison=choice?!!(choice.target||choice.other||choice.missing||choice.chooseSide):last.intent==='versus';
        if(pause[2]==='comparison'&&!comparison)return say('That reading wasn’t a comparison. Say “pause this reading” to hold it.');
        const pair=choice||last.intent==='versus'?last.pair:last.pair.filter(p=>p.market===last.market);
        parked={pair:pair.map(p=>({...p})),market:last.market,intent:last.intent,choice,comparison};
        return {text:'I’ve paused '+summary(parked)+'. Say “resume the paused reading” within five minutes of the original reading.'};
      }
      if(!parked)return {text:'I don’t have a recent paused reading. Name the market and topic to start again.'};
      if(discard){parked=null;return {text:'I’ve dropped the paused reading. Nothing was refreshed.'};}
      if(inspect)return {text:'We paused '+summary(parked)+'. Nothing was refreshed.'};
      if(resume[1]==='comparison'&&!parked.comparison)return {text:'The paused reading is '+summary(parked)+'. Say “resume the paused reading” to refresh it.'};
      const saved=parked;
      parked=null;
      const [a,b]=saved.pair.map(p=>p.market);
      if(saved.choice){
        last={kind:'read',market:saved.market,intent:saved.intent,pair:saved.pair,turn:turn-1,
          q:saved.intent==='versus'?called(a)+' versus '+called(b):PHRASE[saved.intent](called(saved.market)),
          choice:{...saved.choice,turn:turn-1}};
        return pairFollowup('which markets again');
      }
      if(saved.intent==='versus')return comparePair(a,b);
      return shown(PHRASE[saved.intent](called(saved.market)));
    }
    // Compare requests, never inferred market conditions. A gap means the
    // other market had that topic in the same bounded conversation window.
    function coverageEdit(cmd){
      const q=cmd.replace(/^(?:sorry|actually|no),? /,'');
      const change=/^(?:(what if (?:we|i) |preview )?(?:replace|change|swap) (.+?) (?:with|to|for) (.+?)(?: in (?:the |this )?comparison)?|i meant (.+?) (?:instead of|not) (.+))$/.exec(q);
      if(change){
        const from=(change[2]||change[5]).replace(/,$/,''),to=(change[3]||change[4]).replace(/,$/,'');
        if(!/^(?:the )?(?:first|second)(?: one| market)?$/.test(from)&&!onlyMarket(from))return null;
        return {from,to,trial:!!change[1]};
      }
      if(/^(?:reverse|swap|flip) (?:the |those )?(?:two markets|market order|comparison order)$/.test(q))return {reverse:true};
      const window=/^(what if we use|preview|use|show|limit (?:the )?comparison to) (?:only |just )?(?:the )?last (\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve) (?:checks?|readings?) (?:per market|for each(?: market)?)$/.exec(q);
      if(window)return {limit:Number(window[2])||'zero one two three four five six seven eight nine ten eleven twelve'.split(' ').indexOf(window[2]),trial:/^what|preview/.test(window[1])};
      if(/^(?:use|restore|show) all (?:recent )?(?:readings|checks) for both(?: markets)?$/.test(q))return {limit:12};
      const travel=/^(undo|redo|reset|restore) (?:the |my |that |this )?(?:original )?(?:reading|check) comparison(?: edit| change)?$/.exec(q);
      if(travel)return {travel:travel[1]};
    }
    function readingCoverage(q,raw){
      if(q.length>160)return null;
      const cmd=q.replace(/^(?:and |so |please )+/,'').replace(/？$/,'');
      const start=/^(?:compare (?:our |my )?(?:recent )?(?:checks|readings) (?:on|for)|what did (?:we|i) check (?:on|for) both) (.+?) (?:and|versus|vs\.?) (.+)$/.exec(cmd);
      const active=coverage?.turn===turn-1;
      if(!start&&!active)return null;
      const common=/^(?:what did (?:we|i) check (?:for|on) both|what (?:was|did we have) in common|which topics overlapped)$/.test(cmd);
      const gaps=/^(?:what(?:'s| is) missing|what did (?:we|i) miss|show (?:me )?(?:the )?gaps)(?: (?:on|for) (.+))?$/.exec(cmd);
      const unique=/^(?:what did (?:we|i) (?:only check|check only) (?:on|for)|only (?:on|for)) (.+)$/.exec(cmd);
      const count=/^(?:how many (?:checks|readings) (?:for each|on each|each)|which (?:one|market) did (?:we|i) check more)$/.test(cmd);
      const topic=/^(?:what about|how about|did (?:we|i) check) (?:the )?(price|trend|levels|news|headlines|daily range)(?: (?:on|for) both)?$/.exec(cmd);
      const request=/^(check|preview) (?:the )?missing (one|topic|reading|price|trend|levels|news|headlines|daily range)(?: (?:on|for) (.+))?$/.exec(cmd);
      const cancel=/^(?:cancel|drop|leave) (?:the |this )?(?:reading|check) comparison$/.test(cmd);
      const edit=active&&!start&&coverageEdit(cmd);
      const evidence=active&&/^(?:show (?:the )?(?:supporting checks|comparison evidence)|which (?:checks|readings) (?:counted|did you use))$/.test(cmd);
      if(!start&&!common&&!gaps&&!unique&&!count&&!topic&&!request&&!cancel&&!edit&&!evidence)return null;
      if(cancel){coverage=null;return {text:'I dropped the reading comparison.'};}
      const time=now(),known=k=>Object.hasOwn(desk()?.markets||{},k);
      timeline=timeline.filter(x=>time>=x.at&&time-x.at<300000&&known(x.market));
      if(start){
        coverage=null;
        const pair=start.slice(1).map(s=>onlyMarket(s)?.key);
        if(!pair.every(known)||pair[0]===pair[1])return {text:'Name two different markets, for example “compare our checks for gold and silver”.'};
        const rows=timeline.filter(x=>pair.includes(x.market));
        if(!rows.length)return {text:'I have no recent single-market readings for those markets.'};
        coverage={pair,rows,limit:12,original:{pair,rows,limit:12},past:[],future:[]};
      }
      const valid=c=>c.pair.every(known)&&c.rows.every(x=>timeline.includes(x));
      if(!valid(coverage)){
        coverage=null;
        return {text:'That comparison has expired. Name both markets again so I can review the remaining readings.'};
      }
      const say=text=>{coverage.turn=turn;return {text};};
      let view=coverage,trial=false;
      const side=s=>/^(?:the )?first(?: one| market)?$/.test(s)?0:/^(?:the )?second(?: one| market)?$/.test(s)?1:coverage.pair.indexOf(onlyMarket(s)?.key);
      if(edit){
        const {pair,rows,limit,past,future,original}=coverage;
        const prior={pair,rows,limit};
        const back=edit.travel==='undo',forward=edit.travel==='redo';
        if(edit.travel){
          view=back?past.at(-1):forward?future.at(-1):original;
          if(!view)return say('There is no reading comparison edit to '+edit.travel+'.');
          if(!valid(view))return say('Those earlier checks have expired. The current comparison is unchanged.');
        }else{
          const next=pair.slice(),cap=edit.limit??limit;
          if(cap<1||cap>12)return say('Choose 1 to 12 checks per market.');
          if(edit.reverse)next.reverse();
          if(edit.from){
            const i=side(edit.from),key=onlyMarket(edit.to)?.key;
            if(i<0||!key||!known(key))return say('Name a market in this comparison and one replacement. Nothing changed.');
            if(next[1-i]===key)return say('Choose two different markets. The comparison is unchanged.');
            next[i]=key;
          }
          const kept=new Set(next.flatMap(k=>timeline.filter(x=>x.market===k).slice(-cap)));
          if(!kept.size)return say('Neither market has recent checks. The comparison is unchanged.');
          view={pair:next,rows:timeline.filter(x=>kept.has(x)),limit:cap};
        }
        const same=view.limit===limit&&view.pair.every((k,i)=>k===pair[i]);
        trial=edit.trial||/[?？]/.test(raw);
        if(!trial&&!same)coverage={...view,original,
          past:back?past.slice(0,-1):[...past,prior].slice(-6),
          future:back?[...future,prior]:forward?future.slice(0,-1):[]};
      }
      const {pair,rows}=view;
      const names=pair.map(called);
      const hits=pair.map(k=>rows.filter(x=>x.market===k));
      const keys=[...new Set(rows.map(x=>x.intent))];
      const has=(i,k)=>hits[i].some(x=>x.intent===k);
      const shared=keys.filter(k=>has(0,k)&&has(1,k));
      const missing=pair.map((_,i)=>keys.filter(k=>!has(i,k)));
      const list=ids=>ids.map(k=>labels[k]).join(', ')||'none';
      if(evidence)return say('Checks used, oldest first • '+rows.map(x=>called(x.market)+' '+labels[x.intent]+' ('+Math.floor((time-x.at)/1000)+'s ago)').join(', ')+'.');
      if(edit)return say((trial?'Preview only. ':'')+names.join(' vs ')+'. Up to '+view.limit+' recent '+(view.limit===1?'check':'checks')+' per market. Both • '+list(shared)+
        '. Only for '+names[0]+' • '+list(missing[1])+'. Only for '+names[1]+' • '+list(missing[0])+'. No new readings requested.');
      const focus=gaps?.[1]||unique?.[1]||request?.[3];
      const index=focus?side(focus):null;
      const priorFocus=coverage.focus;
      const priorTopic=coverage.topic;
      delete coverage.focus;
      delete coverage.topic;
      if(index===-1)return say('Choose '+names.join(' or ')+'.');
      if(count)return say(hits.map((xs,i)=>{
        const n=new Set(xs.map(x=>x.intent)).size;
        return names[i]+' had '+xs.length+' check'+(xs.length===1?'':'s')+' across '+n+' topic'+(n===1?'':'s');
      }).join('. ')+'. Repeats count as separate checks.');
      if(topic){
        coverage.topic=topic[1];
        return say(hits.map((xs,i)=>names[i]+' • '+xs.filter(x=>labels[x.intent]===topic[1]).length+' for '+topic[1]).join('. ')+'.');
      }
      if(common)return say('Checked for both markets • '+list(shared)+'.');
      if(unique)return say('Only for '+names[index]+' • '+list(missing[1-index])+'.');
      if(gaps){
        coverage.focus=index;
        return say(missing.map((ids,i)=>index===null||i===index?'Missing for '+names[i]+' • '+list(ids)+'.':'').filter(Boolean).join(' '));
      }
      if(request){
        const target=index??priorFocus;
        const any=/^(?:one|topic|reading)$/.test(request[2]);
        const wanted=any?priorTopic:request[2];
        const choices=missing.flatMap((ids,i)=>target!=null&&target!==i?[]:ids.filter(k=>!wanted||labels[k]===wanted).map(k=>({i,k})));
        if(!choices.length)return say('No matching gap in this comparison.');
        coverage.focus=target;
        if(choices.length!==1)return say('Which missing check? '+choices.map(({i,k})=>labels[k]+' for '+names[i]).join(' or ')+'.');
        const {i,k}=choices[0],ask=PHRASE[k](names[i]);
        if(request[1]==='preview'||/[?？]/.test(raw)){
          coverage.focus=i;
          coverage.topic=labels[k];
          return say('I would check “'+ask+'”. No fresh reading requested.');
        }
        coverage=null;
        return shown(ask);
      }
      return say('From the last 12 single-market checks within five minutes. Both • '+list(shared)+'. Only for '+names[0]+' • '+list(missing[1])+'. Only for '+names[1]+' • '+list(missing[0])+'.');
    }
    // Use adjacent requests, never the contents of a reply. A gap in turns
    // can mean a cancelled action or a wholly different conversation.
    function readingSequence(q,raw){
      const start=/^what do (?:i|we) (?:usually|normally|often) (?:check|ask for|look at) (before|after) (.+)$/.exec(q);
      const suggest=/^(?:what do i usually check next|suggest (?:my )?next reading based on (?:my )?recent checks)$/.test(q);
      const live=sequence?.turn===turn-1;
      const proof=live&&/^(?:why that reading|show (?:the |my )?(?:sequence evidence|supporting pairs)|which requests did you count)$/.test(q);
      const reverse=live&&/^(?:what about|and) (before|after)(?: that)?$/.exec(q);
      const replay=live&&/^(preview|check|run|refresh) (?:the |that )?(?:suggested reading|usual follow up|usual follow-up)$/.exec(q);
      const leave=live&&/^(?:drop|cancel|forget) (?:the |that )?(?:reading suggestion|suggested reading)$/.test(q);
      const amend=live&&/^(?:(what if (?:i|we) |preview ))?(ignore|exclude|restore|include) (?:the )?(?:(first|last|latest|previous|second|third) (?:supporting )?pair|(?:supporting )?pair (?:number )?([1-9]|10|11|one|two|three|four|five|six|seven|eight|nine|ten|eleven))$/.exec(q);
      const resetPairs=live&&/^(?:use|restore|include) all (?:the )?(?:supporting |sequence )?pairs$/.test(q);
      const repair=live&&/^(?:i meant|what about|how about) (before|after) (.+)$/.exec(q);
      const corrected=repair&&correctionField(repair[2]);
      const fragile=live&&/^(?:does (?:one|a single) pair (?:change|drive) (?:this|that|the suggestion)|how stable is (?:that|the) (?:reading |sequence )?suggestion)$/.test(q);
      if(!start&&!suggest&&!proof&&!reverse&&!replay&&!leave&&!amend&&!resetPairs&&!corrected&&!fragile)return null;
      if(leave){sequence=null;return {text:'I dropped that suggestion. Your recent checks are unchanged.'};}
      const at=now();
      const rows=timeline.filter(r=>at>=r.at&&at-r.at<300000&&Object.hasOwn(desk()?.markets||{},r.market));
      if(!start&&!suggest&&sequence.rows.some(r=>!rows.includes(r))){
        sequence=null;return {text:'The supporting checks changed or expired. Ask about the pattern again.'};
      }
      const anchor=start?correctionField(start[2]):suggest?rows.at(-1):corrected?{...sequence.anchor,...corrected}:sequence.anchor;
      const direction=start?.[1]||reverse?.[1]||(corrected?repair[1]:suggest?'after':sequence.direction);
      if(!anchor?.market||!anchor.intent){
        sequence=null;return {text:'Name a market and a reading, for example “what do I usually check after gold price?”'};
      }
      const equal=(a,b)=>a.market===b.market&&a.intent===b.intent;
      const describe=r=>called(r.market)+' '+labels[r.intent];
      const examples=[];
      let assisted=0;
      for(let i=1;i<rows.length;i++){
        const a=rows[i-1],b=rows[i],match=direction==='after'?a:b,other=direction==='after'?b:a;
        if(!equal(match,anchor))continue;
        if(b.turn!==a.turn+1)continue;
        if(a.assisted||b.assisted){assisted++;continue;}
        examples.push({a,b,other,id:examples.length+1});
      }
      const prior=live&&direction===sequence.direction&&equal(anchor,sequence.anchor)&&!start&&!suggest?sequence.excluded:[];
      const excluded=new Set(prior);
      const trial=!!(amend?.[1]||/[?？]/.test(raw));
      let notice='';
      if(amend){
        const id=amend[3]?({first:1,last:examples.length,latest:examples.length,previous:examples.length-1,second:2,third:3})[amend[3]]:
          Number(amend[4])||'zero one two three four five six seven eight nine ten eleven'.split(' ').indexOf(amend[4]);
        if(!examples[id-1]){
          sequence.turn=turn;
          return {text:examples.length?'Choose a supporting pair from 1 to '+examples.length+'. Nothing changed.':'There are no supporting pairs to edit.'};
        }
        const drop=['ignore','exclude'].includes(amend[2]);
        if(drop)excluded.add(id);else excluded.delete(id);
        notice=(trial?'Preview only. ':'')+'Pair '+id+(drop?' excluded. ':' included. ');
      }else if(resetPairs){
        excluded.clear();notice=(trial?'Preview only. ':'')+'All eligible pairs included. ';
      }
      const pairs=examples.filter(p=>!excluded.has(p.id));
      const rank=items=>{
        const counts=new Map();
        for(const {other} of items){
          const key=other.market+' '+other.intent;
          const entry=counts.get(key)||{row:other,count:0};
          entry.count++;counts.set(key,entry);
        }
        const sorted=[...counts.values()].sort((a,b)=>b.count-a.count),first=sorted[0];
        return {sorted,first,winner:first?.count>=2&&first.count*2>items.length?first.row:null};
      };
      const {sorted,first,winner}=rank(pairs);
      sequence={turn,anchor,direction,rows,excluded:trial&&(amend||resetPairs)?prior:[...excluded]};
      const scope='Based on '+rows.length+' recent single-market requests within five minutes. This is recent activity only.';
      if(fragile){
        if(!winner)return {text:'No clear repeated choice to assess. Say “show supporting pairs”.'};
        const key=pairs.filter(p=>{
          const alt=rank(pairs.filter(x=>x!==p)).winner;
          return !alt||!equal(alt,winner);
        }).map(p=>p.id);
        return {text:(key.length?'The suggestion depends on '+(key.length===1?'pair ':'pairs ')+key.join(', ')+'. Removing any one of those loses the clear lead.':
          'Removing any one counted pair still leaves '+describe(winner)+' ahead.')+' '+scope};
      }
      if(proof){
        const age=r=>Math.floor((at-r.at)/1000)+'s ago';
        const lines=examples.map(({a,b,id})=>'Pair '+id+(excluded.has(id)?' (ignored)':'')+' • '+describe(a)+' ('+age(a)+') → '+describe(b)+' ('+age(b)+')');
        return {text:[scope,...lines,'Counted '+pairs.length+' consecutive pairs. Excluded '+assisted+' pairs involving accepted reading suggestions.'].join('\n')};
      }
      if(replay){
        if(!winner)return {text:'There is no clear repeated choice to check. Name a market and topic.'};
        const ask=PHRASE[winner.intent](called(winner.market));
        if(replay[1]==='preview'||/[?？]/.test(raw))return {text:'I would check “'+ask+'”. No reading requested.'};
        acceptedReading={turn,ask};sequence=null;
        return shown(ask);
      }
      const lead=direction==='after'?'After ':'Before ';
      const evidence=sorted.map(x=>describe(x.row)+' '+x.count+' of '+pairs.length).join(', ');
      const reason=!pairs.length?'no consecutive requests':first.count===sorted[1]?.count?'a tie':first.count<2?'only one example':'no majority';
      return {text:notice+lead+describe(anchor)+', '+(winner?'the most frequent check was '+describe(winner)+'.':'I found '+reason+'.')+
        (evidence?' '+evidence+'. ':' ')+scope+(trial&&notice?' The original suggestion is unchanged.':winner?' Say “preview the suggested reading” or “show supporting pairs”.':'')};
    }
    // A switch is a boundary between logged desk readings. Repeats stay
    // in the timeline but cannot create a change of market or topic.
    function readingSwitch(q,raw){
      if(!fresh()||last.kind!=='read'||last.draft||!last.pair||q.length>150)return null;
      const text=q.replace(/^(?:(?:and|so|actually|sorry|no|please|i meant)[, ]+)+/,'');
      const start=/^(?:what (?:were we|was i) (?:checking|discussing|looking at|talking about)|what did (?:we|i) (?:check|review)) (?:just )?(before|after) (?:we |i )?(?:(?:last )?(?:switched|changed|switching|changing) (markets?|topics?)|(?:switched|moved|switching|moving) (?:back )?to (.+))$/.exec(text);
      const summary=/^(?:show|list|recap) (?:me )?(?:the |my |our )?(?:recent )?(market|topic) (?:switches|changes) (?:in|from) (?:my |our |the )?(?:recent )?readings$/.exec(text);
      const saved=last.switchReview?.turn===turn-1?last.switchReview:null;
      if(!start&&!summary&&!saved)return null;
      const move=/^(?:go to |show |take me to )?(?:the )?(first|last|previous|earlier|next|later) (?:switch|change)$/.exec(text);
      const pick=/^(?:show |use |go to )?(?:the )?(?:reading |one )?(before|after) (?:that|it|the switch|the change)$/.exec(text);
      const mix=/^(?:use |keep |take |preview )?(?:the )?(old|earlier|previous|new|later) (market|topic) (?:and|with|but) (?:the )?(old|earlier|previous|new|later) (market|topic)$/.exec(text);
      const explain=/^(?:what (?:changed|stayed the same)|explain (?:that|the) switch|which reading did you pick|why that one)$/.test(text);
      const refresh=/^(?:check|refresh|recheck) (?:that|the selected) (?:combination|reading|one)(?: now)?$/.test(text);
      const reverse=/^(?:the )?other way (?:round|around)$/.test(text);
      const cancel=/^(?:cancel|forget|drop) (?:the |that )?switch review$/.test(text);
      if(!start&&!summary&&!move&&!pick&&!mix&&!explain&&!refresh&&!reverse&&!cancel)return null;
      delete last.switchReview;
      if(cancel)return {text:'I dropped the switch review.'};
      const time=now(),valid=x=>x&&time>=x.at&&time-x.at<300000&&Object.hasOwn(desk()?.markets||{},x.market)&&Object.hasOwn(labels,x.intent);
      const rows=timeline.filter(valid);
      if(!rows.length||rows.at(-1)!==timeline.at(-1)||last.intent!==rows.at(-1).intent||last.market!==rows.at(-1).market)
        return {text:'Please give me both the market and topic again. I lost the reading context.'};
      const target=start?.[3]?correctionField(start[3]):null;
      if(start?.[3]&&!target)return {text:'Which switch did you mean? Name a market or reading topic.'};
      const byMarket=(start?.[2]||summary?.[1]||'').startsWith('market')||!!target?.market;
      const key=!start&&!summary?saved.key:byMarket&&target?.intent?'both':byMarket?'market':'intent';
      const filter=start||summary?target:saved.filter;
      const events=[];
      for(let i=1;i<rows.length;i++){
        const a=rows[i-1],b=rows[i];
        if(timeline.indexOf(b)!==timeline.indexOf(a)+1)continue;
        if(key==='both'?a.intent===b.intent&&a.market===b.market:a[key]===b[key])continue;
        if(filter?.market&&b.market!==filter.market||filter?.intent&&b.intent!==filter.intent)continue;
        events.push({a,b});
      }
      if(!events.length)return {text:'No matching switch between recent readings in the last five minutes.'};
      let index=start||summary?events.length-1:events.findIndex(x=>x.a===saved.a&&x.b===saved.b);
      if(index<0)return {text:'That switch expired. Name the market and topic together.'};
      const label=x=>labels[x.intent]+' for '+called(x.market);
      let market=start||summary?(start?.[1]==='before'?'a':'b'):saved.market;
      let topic=start||summary?market:saved.topic;
      let note='';
      if(move){
        const step=move[1],n=step==='first'?0:step==='last'?events.length-1:index+(/previous|earlier/.test(step)?-1:1);
        if(!events[n])note='No further switch that way. ';
        else index=n;
      }
      if(pick)market=topic=pick[1]==='before'?'a':'b';
      if(mix){
        const side=s=>/new|later/.test(s)?'b':'a';
        if(mix[2]===mix[4])note='Choose a market and a topic. I kept the current selection. ';
        else{
          market=side(mix[2]==='market'?mix[1]:mix[3]);
          topic=side(mix[2]==='topic'?mix[1]:mix[3]);
        }
      }
      if(reverse){market=market==='a'?'b':'a';topic=topic==='a'?'b':'a';}
      const pair=events[index],chosen={market:pair[market].market,intent:pair[topic].intent};
      const remember=message=>{last.switchReview={...pair,market,topic,key,filter,turn};return say(message);};
      if(refresh&&!/[?？]/.test(raw))return shown(PHRASE[chosen.intent](called(chosen.market)));
      if(summary)note=events.map(({a,b},i)=>(i+1)+'. '+label(a)+' → '+label(b)).join('\n')+'\n';
      const change=pair.a.market===pair.b.market?'Same market, new topic.':pair.a.intent===pair.b.intent?'Same topic, new market.':'Both market and topic changed.';
      return remember(note+'Switch '+(index+1)+' of '+events.length+' • '+label(pair.a)+' → '+label(pair.b)+'. '+change+
        '\n'+(market===topic?(market==='a'?'Before':'After'):'Combined')+' • '+label(chosen)+'. Say “check that reading” to refresh it.');
    }
    function readingTimeline(q){
      const order=/^what did (?:we|i) (?:check|review|look at) (first|last|in order|before|after)(?: (.+))?$/.exec(q);
      const when=/^(when|how long ago|how many times) did (?:we|i) (?:last )?(?:check|review|look at) (.+)$/.exec(q);
      const frequent=/^(?:which|what) market did (?:we|i) (?:check|review|look at) (?:the )?most(?: often)?$/.test(q);
      const active=cursor?.turn===turn-1;
      // A history pointer is independent of the most recent live request. Only
      // explicit reading verbs can turn it into a fresh canonical desk query.
      const cmd=q.replace(/^(?:and |so |please |actually[, ]+|no[, ]+|sorry[, ]+)+/,'');
      const walk=active&&/^(?:(?:go|take me) (?:back |forward )?to |show (?:me )?|find |i meant )?(?:the )?(previous|earlier|next|later|last|first) (?:reading|check|one)(?: (?:for|on|about|with) (.+))?$/.exec(cmd);
      const rewind=active&&/^(undo|redo) (?:the |my |that |last )?(?:history (?:move|selection)|reading selection)$/.exec(cmd);
      const home=active&&/^(?:go back to|return to|back to) (?:the )?(?:reading|one) (?:we|i) started (?:from|with)$/.test(cmd);
      const recap=active&&/^(?:which reading (?:is that|is this|are we on|did i select)|what (?:was|is) (?:that|the selected) (?:one|reading)|where am i in (?:the )?(?:list|history))$/.test(cmd);
      const compare=active&&/^(?:what(?:'s| is) different (?:from|about) (?:the )?(?:last|latest) reading|compare (?:that|this|it) (?:with|to) (?:the )?(?:last|latest) reading)$/.test(cmd);
      const refresh=active&&/^(?:check|refresh|recheck|update|revisit|run) (?:the )?(?:that|it|this|selected|that one|this one|that reading|this reading|selected reading)(?: again| now)?(?: (?:but |instead )?(?:for|on|with|using) (.+?)(?: instead)?)?$/.exec(cmd);
      const cancel=active&&/^(?:forget|cancel|drop|leave) (?:the |this |that |my )?(?:reading selection|history selection|history review)$/.test(cmd);
      const linked=walk||rewind||home||recap||compare||refresh||cancel;
      const next=active&&/^(?:and )?(before|after) (?:that|it)$/.exec(q);
      const age=active&&/^(?:and )?(?:how long ago(?: was that)?|when was that)$/.test(q);
      if(!order&&!when&&!frequent&&!next&&!age&&!linked)return null;
      const mode=order?.[1]||next?.[1];
      const target=order?.[2]||when?.[2];
      if(when?.[1]==='how many times'&&/^(?:it|that)$/.test(target)){
        if(!active)return {text:'Which market and topic should I count?'};
      }
      if(order&&Boolean(target)!==['before','after'].includes(mode))return null;
      const time=now();
      timeline=timeline.filter(x=>time>=x.at&&time-x.at<300000&&Object.hasOwn(desk()?.markets||{},x.market));
      const rows=timeline;
      const describe=x=>labels[x.intent]+' for '+called(x.market);
      const scope='Looking at '+rows.length+' recent single-market '+(rows.length===1?'reading':'readings')+' from the last five minutes, ';
      if(cancel){cursor=null;return {text:'I dropped the history selection. No reading was refreshed.'};}
      const selected=active?rows.indexOf(cursor.row):-1;
      if((linked||age||next||active&&/^(?:that|it)$/.test(target))&&selected<0){cursor=null;return {text:'That reading has expired. Which market and topic did you mean?'};}
      const keepSelection=text=>{cursor.turn=turn;return {text};};
      if(linked){
        const row=cursor.row,latest=rows.at(-1);
        if(recap)return keepSelection('Reading '+(selected+1)+' of '+rows.length+', oldest first. '+describe(row)+'.');
        if(compare){
          const changes=[];
          if(row.market!==latest.market)changes.push('market');
          if(row.intent!==latest.intent)changes.push('topic');
          return keepSelection('Selected '+describe(row)+'. Latest '+describe(latest)+'. '+
            (row===latest?'This is the latest reading.':changes.length?'Different '+changes.join(' and ')+'.':'Same market and topic, separate checks.')+' I compared requests only.');
        }
        if(refresh){
          let patch={};
          if(refresh[1]){
            const field=refresh[1].replace(/^the /,'');
            if(/^(?:latest|last) (?:topic|market)$/.test(field))patch=field.endsWith('topic')?{intent:latest.intent}:{market:latest.market};
            else patch=correctionField(field);
            if(!patch||!!patch.market===!!patch.intent)
              return keepSelection('Name one replacement market or topic. I kept '+describe(row)+' selected.');
          }
          cursor=null;
          return shown(PHRASE[patch.intent||row.intent](called(patch.market||row.market)));
        }
      }
      if(!rows.length)return {text:'I have no single-market readings from the last five minutes.'};
      if(mode==='in order')return {text:'Oldest first, from the last five minutes: '+rows.map(describe).join(' → ')+'.'};
      if(frequent){
        const counts=new Map();
        for(const x of rows)counts.set(x.market,(counts.get(x.market)||0)+1);
        const max=Math.max(...counts.values());
        const names=[...counts.keys()].filter(k=>counts.get(k)===max).map(called);
        return {text:scope+(names.length>1?'there’s a tie between '+names.join(', ')+' ('+max+' each).':
          'we checked '+names[0]+' '+max+(max===1?' time.':' times.'))};
      }
      let i=mode==='first'?0:rows.length-1;
      let back=active?cursor.back.slice():[],forward=[];
      if(rewind){
        const undo=rewind[1]==='undo';
        forward=cursor.forward.slice();
        const source=undo?back:forward;
        if(!source.length)return keepSelection('No history move to '+rewind[1]+'. '+describe(cursor.row)+' is still selected.');
        i=rows.indexOf(source.pop());
        if(i<0)return keepSelection('That earlier selection expired. '+describe(cursor.row)+' is still selected.');
        (undo?forward:back).push(cursor.row);
      }else if(home){
        i=rows.indexOf(cursor.origin);
        if(i<0)return keepSelection('The starting reading expired. I kept '+describe(cursor.row)+' selected.');
      }else if(walk){
        const pattern=walk[2]?.replace(/^(?:the |a )/,''),base=cursor.row;
        const field=pattern&&correctionField(pattern);
        const special=/^(?:same|different) (?:market|topic|market and topic)$/.test(pattern||'');
        if(pattern&&!special&&!field)return keepSelection('Which market or topic should I look for? I kept '+describe(base)+' selected.');
        const ids=rows.map((_,i)=>i).filter(j=>{
          if(/^(previous|earlier)$/.test(walk[1])&&j>=selected||/^(next|later)$/.test(walk[1])&&j<=selected)return false;
          const x=rows[j];
          if(special){
            const same=pattern.startsWith('same');
            return (!pattern.includes('market')||(x.market===base.market)===same)&&(!pattern.includes('topic')||(x.intent===base.intent)===same);
          }
          return (!field?.market||x.market===field.market)&&(!field?.intent||x.intent===field.intent);
        });
        if(!ids.length)return keepSelection('No matching reading in that direction. I kept '+describe(base)+' selected.');
        i=/^(previous|earlier|last)$/.test(walk[1])?ids.at(-1):ids[0];
      }else if(target&&!/^(?:that|it)$/.test(target)){
        const topic=/^(?:the )?(price|trend|levels|news|headlines|daily range) (?:of|for|on) (.+)$/.exec(target);
        const market=onlyMarket(topic?.[2]||target);
        if(!market){
          const message='Which single market did you mean? You can also say “trend for gold”.';
          return active?keepSelection(message):{text:message};
        }
        const hits=rows.filter(x=>x.market===market.key&&(!topic||labels[x.intent]===topic[1]));
        if(when?.[1]==='how many times')return {text:scope+'I count '+hits.length+' for '+(topic?topic[1]+' on ':'')+called(market.key)+'.'};
        if(!hits.length)return {text:'I don’t see that reading in the last five minutes.'};
        i=rows.indexOf(hits.at(-1));
      }else if(active&&(age||next||target)){
        i=rows.indexOf(cursor.row);
        if(i<0)return {text:'That reading has expired. Which market did you mean?'};
        if(when?.[1]==='how many times'){
          const row=rows[i];
          const count=rows.filter(x=>x.market===row.market&&x.intent===row.intent).length;
          cursor.turn=turn;
          return {text:scope+'I count '+count+' for '+describe(row)+'.'};
        }
      }
      if(mode==='before')i--;
      if(mode==='after')i++;
      const row=rows[i];
      if(!row){
        const message='I have no '+(i<0?'earlier':'later')+' single-market reading in the last five minutes.';
        return active?keepSelection(message):{text:message};
      }
      if(active&&!rewind){
        if(row!==cursor.row)back=back.concat(cursor.row).slice(-12);
        else forward=cursor.forward;
      }
      cursor={turn,row,back,forward,origin:active?cursor.origin:row};
      const seconds=Math.floor((time-row.at)/1000);
      const elapsed=seconds<2?'just now':seconds<60?seconds+' seconds ago':
        Math.floor(seconds/60)+(seconds<120?' minute':' minutes')+(seconds%60?' '+seconds%60+(seconds%60===1?' second':' seconds'):'')+' ago';
      return {text:'We checked '+describe(row)+' '+elapsed+'.'};
    }
    function recentReadings(q){
      if(/^(?:please )?(?:do not|don't|dont|never|no need to) (?:go back to|get back to|return to|revisit) (?:the )?(?:price|trend|levels|news|headlines|daily range)\b/.test(q))
        return {text:'I haven’t refreshed that reading.'};
      const marketSummary=/^what (?:else )?(?:did (?:we|i) (?:check|review|look at|ask about)|have we (?:checked|reviewed|looked at)) (?:for|on|about) (.+)$/.exec(q);
      const byTopic=/^(?:which|what) markets did (?:we|i) (?:check|review|look at) (?:the )?(price|trend|levels|news|headlines|daily range) (?:for|on)$/.exec(q);
      const resume=/^(?:(?:go |get )?back to|return to|revisit) (?:the )?(price|trend|levels|news|headlines|daily range) (?:of|for|on) (.+)$/.exec(q);
      if(!marketSummary&&!byTopic&&!resume)return null;
      if(REFUSAL.test(q)||WITHDRAWN.test(q)||once(q))return {text:'I haven’t refreshed anything. Please ask for one market and topic at a time.'};
      const market=byTopic?null:onlyMarket(marketSummary?.[1]||resume[2]);
      if(!byTopic&&!market)return {text:'Which single market should I look up in our recent questions?'};
      const history=topics.slice().reverse().filter(t=>t.market&&Object.hasOwn(labels,t.intent)&&!once(t.q)&&!WITHDRAWN.test(t.q)&&!REFUSAL.test(t.q));
      if(marketSummary){
        const names=[...new Set(history.filter(t=>t.market===market.key).map(t=>labels[t.intent]))];
        return {text:names.length?'For '+called(market.key)+' we checked '+names.join(', ')+', most recent first.':'I don’t see a recent reading for '+called(market.key)+' in this conversation.'};
      }
      const topic=(byTopic||resume)[1];
      const matching=history.filter(t=>labels[t.intent]===topic);
      if(byTopic){
        const names=[...new Set(matching.map(t=>called(t.market)))];
        return {text:names.length?'We checked '+topic+' for '+names.join(', ')+', most recent first.':'I don’t see a recent '+topic+' reading in this conversation.'};
      }
      const previous=matching.find(t=>t.market===market.key);
      if(!previous)return {text:'I don’t see that combination in our recent readings. Ask for “'+topic+' for '+called(market.key)+'” to check it now.'};
      return shown(PHRASE[previous.intent](called(market.key)));
    }

    // A correction menu contains canonical fields only. A number always
    // refers to its original slot, even if one of the readings expires.
    function readingReference(q,rawInput){
      if(!fresh()||last.kind!=='read'||!last.pair||!Object.hasOwn(labels,last.intent))return null;
      const pending=last.references?.turn===turn-1?last.references:null;
      const earlier=/^(?:(?:no|sorry|actually)[, ]+)?(?:i (?:meant|mean|said) |go back to )(?:the )?(?:earlier|previous|other|older) (reading|market|topic)$/.exec(q);
      const options=/^(?:which readings (?:did you mean|are there|did we check)|show (?:me )?(?:the |my )?recent (?:market )?readings|what were (?:our|my|the) last readings)$/.test(q);
      if(!pending&&!earlier&&!options)return null;
      const time=now();
      const valid=x=>x&&Number.isFinite(time-x.at)&&time>=x.at&&time-x.at<300000&&Object.hasOwn(desk()?.markets||{},x.market);
      const expired=()=>({text:'That reading is no longer available. Tell me the market and topic together.'});
      if(!valid(last.pair.find(x=>x.market===last.market)))return expired();
      const present=x=>labels[x.intent]+' for '+called(x.market);
      const show=(rows,prefix='',state={})=>{
        const ids=state.ids||rows.map((_,i)=>i+1);
        last.references={...state,turn,rows,ids};
        return say(prefix+ids.map(n=>n+'. '+(valid(rows[n-1])?present(rows[n-1]):'expired')).join('\n')+
          (state.mix?.market&&state.mix?.topic?'\nSay “check that combination” to refresh it or “cancel combination” to keep looking.':
            state.mix?'\nSay the other source number, or “cancel combination”.':
            '\nWhich reading should I check? Say a number, or “neither” to leave it there.'));
      };
      if(earlier||options){
        const rows=[],seen=new Set(),field=earlier?.[1];
        for(const previous of topics.slice().reverse()){
          if(!valid(previous)||!Object.hasOwn(labels,previous.intent))continue;
          const market=field==='topic'?last.market:previous.market;
          const intent=field==='market'?last.intent:previous.intent;
          const id=market+'|'+intent;
          if(seen.has(id)||earlier&&market===last.market&&intent===last.intent)continue;
          seen.add(id);rows.push({market,intent,at:previous.at});
          if(rows.length===5)break;
        }
        if(!rows.length)return say('I have no earlier matching reading from the last five minutes. Which market and topic did you mean?');
        return show(rows,field==='market'?'Keeping '+labels[last.intent]+' and changing only the market.\n':
          field==='topic'?'Keeping '+called(last.market)+' and changing only the topic.\n':'Recent readings, newest first.\n');
      }
      delete last.references;
      const {rows,ids,mix}=pending;
      if(/^(?:neither|none(?: of them)?|leave it|cancel(?: the correction)?|never ?mind|forget it|no)$/.test(q))
        return {text:'I left the readings alone.'};
      // Menu numbers stay attached to their original slots even after narrowing.
      // A combined reading is rebuilt exclusively from the two validated fields.
      const number=s=>({first:1,second:2,third:3,fourth:4,fifth:5,one:1,two:2,three:3,four:4,five:5,last:rows.length})[s]??Number(s);
      const visible=n=>ids.includes(n)&&valid(rows[n-1]);
      const repeat=text=>show(rows,text+'\n',pending);
      const filter=/^(only|just|keep only|show only|exclude|leave out|not) (?:the )?(.+?)(?: readings?| ones?)?$/.exec(q);
      if(/^(?:show all (?:the )?(?:options|readings)|clear (?:the )?(?:reading )?filter|reset (?:the )?options)$/.test(q))
        return show(rows,'All original options. Nothing refreshed.\n');
      if(/^(?:undo (?:the |last )?(?:filter|exclusion)|back one filter)$/.test(q)){
        const history=pending.history||[];
        if(!history.length)return repeat('There’s no earlier filter.');
        return show(rows,'Previous options restored.\n',{ids:history.at(-1),history:history.slice(0,-1)});
      }
      if(filter){
        const term=/^(option|reading|number)$/.test(filter[2])&&q.endsWith(' one')?filter[2]+' one':filter[2],slot=/^(?:option |reading |number )?([a-z0-9]+)$/.exec(term);
        const id=slot?number(slot[1]):NaN;
        const market=onlyMarket(term)?.key;
        const topic=Object.keys(labels).find(k=>labels[k]===term);
        if(Number.isInteger(id)||market||topic){
          const omit=['exclude','leave out','not'].includes(filter[1]);
          const matches=ids.filter(i=>visible(i)&&(Number.isInteger(id)?id===i:market?rows[i-1].market===market:rows[i-1].intent===topic));
          const kept=ids.filter(i=>matches.includes(i)!==omit);
          if(!matches.length||!kept.some(visible))return repeat('That would leave no matching choice or remove nothing. I kept the list.');
          if(kept.length===ids.length)return repeat('These are already the matching choices.');
          return show(rows,'Keeping the original numbers. Nothing refreshed.\n',{ids:kept,history:[...(pending.history||[]),ids]});
        }
      }
      const difference=/^(?:compare (?:options|readings) |what(?:'s| is) (?:the )?difference between (?:options |readings )?)([a-z0-9]+) (?:and|with|vs) ([a-z0-9]+)$/.exec(q);
      if(difference){
        const [i,j]=difference.slice(1).map(number);
        if(!visible(i)||!visible(j)||i===j)return repeat('Pick two different available numbers.');
        const a=rows[i-1],b=rows[j-1];
        return repeat((a.market===b.market?'Same market, '+called(a.market):'Different markets, '+called(a.market)+' and '+called(b.market))+'. '+
          (a.intent===b.intent?'Same topic, '+labels[a.intent]:'Different topics, '+labels[a.intent]+' and '+labels[b.intent])+'. No new data requested.');
      }
      const other=mix&&(!mix.market||!mix.topic)&&/^(?:the )?(?:number |option |reading )?(one|two|three|four|five|first|second|third|fourth|fifth|last|\d+)(?: one)?$/.exec(q);
      const compose=other?[q,mix.market?'topic':'market',other[1]]:
        /^(?:(?:use|take|combine|try|keep) )?(?:the )?(market|topic) (?:from|of) (?:option |reading )?([a-z0-9]+)(?:,? (?:and|with) (?:the )?(market|topic) (?:from|of) (?:option |reading )?([a-z0-9]+))?$/.exec(q);
      const swap=/^(?:swap|reverse) (?:the )?(?:sources|combination)$/.test(q);
      const apply=/^(?:check|refresh|read) (?:that|the|this) (?:combination|combined reading)$/.test(q);
      const remind=/^(?:what (?:would you check|did we combine)|explain (?:the |that )?combination|repeat (?:the |that )?combination)$/.test(q);
      if(/^(?:drop|cancel|clear) (?:the )?combination$/.test(q))return show(rows,'Combination cleared. Nothing refreshed.\n',{...pending,mix:null});
      if(compose||swap||apply||remind){
        let next={...mix};
        if(compose){
          if(compose[1]===compose[3])return repeat('Choose one market source and one topic source.');
          next[compose[1]]=number(compose[2]);
          if(compose[3])next[compose[3]]=number(compose[4]);
        }else if(swap)next={market:mix?.topic,topic:mix?.market};
        if(!compose&&(!mix?.market||!mix?.topic))return repeat('Give me both sources first, for example “market from one and topic from two”.');
        if(Object.values(next).some(n=>!visible(n)))return repeat('That source is unavailable. Choose from the current options.');
        const {market:i,topic:j}=next;
        if(!i||!j)return show(rows,'I have the '+(i?'market from '+i:'topic from '+j)+'. Which number for the '+(i?'topic':'market')+'?\n',{...pending,mix:next});
        const market=rows[i-1].market,intent=rows[j-1].intent;
        if(apply&&!String(rawInput).includes('?'))return shown(PHRASE[intent](called(market)));
        return show(rows,'I would check '+present({market,intent})+'. Market from '+i+', topic from '+j+'. Nothing refreshed.\n',{...pending,mix:next});
      }
      const choice=q.replace(/^(?:i meant |choose |use |check |go with )/,'').replace(/^the /,'');
      const index=/^(?:reading |number |option )?(first|second|third|fourth|fifth|one|two|three|four|five|last|[0-9]+)(?: one)?$/.exec(choice);
      const n=index&&number(index[1]);
      const matches=index?(ids.includes(n)?[rows[n-1]]:[]):ids.map(i=>rows[i-1]).filter(x=>[called(x.market).toLowerCase(),labels[x.intent],present(x).toLowerCase()].includes(choice));
      if(matches.length===1){
        const item=matches[0];
        if(!valid(item))return repeat('That reading expired. Choose another one.');
        return shown(PHRASE[item.intent](called(item.market)));
      }
      if(index||matches.length||/^(?:both|either|that one|the other one|which ones again|what were my options|repeat the options|again|repeat|say that again)$/.test(q)||APPROVAL.test(q)||
         /^(?:the )?(?:first|second|third|fourth|fifth|one|two|three|four|five|\d+)\b.*\b(?:or|and)\b/.test(q))
        return repeat('I need one unambiguous choice.');
      return null;
    }
    // A contrast such as "silver not gold" identifies both the replacement
    // and the reading being corrected. Resolve both from exact desk vocabulary.
    function correctionField(raw){
      const text=raw.replace(/^the /,''),markets=desk()?.markets;
      if(!markets)return null;
      const marketFor=name=>{
        const k=desk().marketIn(name);
        return k&&Object.hasOwn(markets,k)&&(markets[k][1].split('|').includes(name)||called(k).toLowerCase()===name)?k:null;
      };
      const market=marketFor(text);
      if(market)return {market};
      for(const [intent,topic] of Object.entries(labels)){
        if(text===topic)return {intent};
        const match=new RegExp('^'+topic+' (?:for|of|on) (.+)$').exec(text);
        const name=match?.[1]||(text.endsWith(' '+topic)?text.slice(0,-topic.length-1):null);
        const key=name&&marketFor(name);
        if(key)return {market:key,intent};
      }
      return null;
    }
    // Ambiguous repairs carry canonical fields only. The original reading
    // supplies a missing field unless the user explicitly rejected both.
    // A speech transcript can contain several false starts in one turn.
    // Fold only complete, recognized reading fields, never literal commands.
    function spokenReadingRepair(q){
      const pending=spokenRepair?.turn===turn-1?spokenRepair:null;
      spokenRepair=null;
      if(pending&&/^(?:never ?mind|cancel(?: the correction)?|forget it|leave it|no|stop)$/.test(q))
        return {text:'I dropped the correction. Nothing was checked.'};
      if(q.length>220||once(q)||WITHDRAWN.test(q)||HEDGE.test(q)||!desk()?.markets)return null;
      const tidy=s=>s.replace(/\b(?:um+|uh+|erm+|er+|ah+|hmm+)\b/g,' ')
        .replace(/[,;:…—–]+|\.{2,}|\.(?= )/g,' ').replace(/\s+/g,' ').trim()
        .replace(/\bwait (?=sorry\b|i mean(?:t)?\b|actually\b)/g,'');
      const clean=tidy(q),stamp=now();
      if(pending&&(!(stamp>=pending.at&&stamp-pending.at<120000)||stamp>=pending.until))
        return {text:'That spoken correction expired. Say the market and topic together.'};
      const parts=clean.split(/\b(?:nah|no|sorry|actually|i mean(?:t)?|make that|correction|let me rephrase|what i meant was)\b/);
      if(!pending&&parts.length===1)return null;
      const first=parts[0].trim(),inherited=!first&&!pending;
      // Leave existing choice menus, direct contrasts and single edits alone.
      if(inherited){
        if(!fresh()||last.kind!=='read'||!Object.hasOwn(labels,last.intent)||!last.pair||
          [last.repair,last.dual,last.options].some(x=>x?.turn===turn-1))return null;
        if(parts.length===2&&clean===q&&!/^(?:nah|correction|what i meant was|let me rephrase) |(?:\b[a-z] ){2}| one hundred\b/.test(clean))return null;
      }
      const at=inherited?last.pair.find(x=>x.market===last.market)?.at:null;
      if(inherited&&!(stamp>=at&&stamp-at<300000))return {text:'That reading expired. Say the market and topic together.'};
      const row=pending?{...pending.row}:inherited?{market:last.market,intent:last.intent}:{};
      const ask=()=>{
        spokenRepair={row,turn,at:pending?.at??stamp,until:pending?.until??(inherited?at+300000:stamp+120000)};
        const known=[row.intent&&labels[row.intent],row.market&&called(row.market)].filter(Boolean).join(' for ');
        const missing=!row.market?'Which market did you mean?':!row.intent?'What should I check for it?':'Which part should I change? Say the correction or “check that reading”.';
        return {text:(known?'I heard '+known+'. ':'')+missing};
      };
      const execute=()=>row.market&&row.intent&&Object.hasOwn(desk().markets,row.market)?
        shown(PHRASE[row.intent](called(row.market))):ask();
      if(pending&&/^(?:what (?:did you hear|do you have)|say that again|where was i)$/.test(clean))return ask();
      if(pending&&/^(?:check that reading|use that reading)$/.test(clean))return execute();
      const segments=parts.map(x=>x.trim()).filter(Boolean);
      if(!segments.length)return null;
      if(segments.length>5)return {text:'I heard several corrections. Say just the final market and topic together.'};
      let resolved=0;
      for(const part of segments){
        const field=part.replace(/^(?:please )?(?:(?:can|could|would) you )?(?:check|show me|tell me|give me|use|what is|what's) /,'')
          .replace(/^(?:on|for) /,'').replace(/ (?:instead|please)$/,'')
          .replace(/\b(?:nas|nasdaq) (?:one |a )?hundred\b/g,'nas100')
          .replace(/\bs (?:and|&) p (?:five hundred|500)\b/g,'sp500')
          .replace(/\b[a-z](?: [a-z]){2,5}\b/g,s=>s.replaceAll(' ',''))
          .replace(/\b(price|trend|levels|news|headlines|daily range) (?:of |on |for )?the /,'$1 for ');
        const edit=correctionField(field)||correctionField(field.replace(/^(?:the )?(price|trend|levels|news|headlines|daily range) (.+)$/,'$1 for $2'));
        if(!edit){
          if(pending&&/^(?:both|either|same|again|what|not sure)$/.test(clean))return ask();
          if(resolved&&!/\b(?:or|and|not|instead of|rather than)\b/.test(clean))
            return {text:'I missed the correction. Please say the final market and topic together.'};
          return null;
        }
        Object.assign(row,edit);
        resolved++;
      }
      // A clipped "I meant…" is a request for clarification. Repeating the
      // last complete phrase here would answer the abandoned interpretation.
      if(!parts.at(-1).trim())return ask();
      if(inherited&&row.market===last.market&&row.intent===last.intent)
        return {text:'That matches the last reading. Which market or topic did you want to change?'};
      return execute();
    }
    function correctionOptions(q,raw){
      if(!fresh()||last.kind!=='read'||!Object.hasOwn(labels,last.intent)||!last.pair||q.length>180)return null;
      const active=last.options?.turn===turn-1?last.options:null;
      const repair=last.repair?.turn===turn-1?last.repair:null;
      const dual=last.dual?.turn===turn-1?last.dual:null;
      const prefix=/^(?:(?:sorry|actually|no|wait)[,:]? )*(?:i (?:meant|mean|said)|sorry|actually|no|make that)[,:]? /;
      const body=q.replace(prefix,'').replace(/^either /,'').replace(/ instead$/,'');
      const parts=body.split(' or ');
      const opening=parts.length===2&&(repair||dual||active||q!==body)&&parts.map(correctionField);
      if(!active&&(!opening||!opening.every(Boolean)))return null;
      const at=last.pair.find(x=>x.market===last.market)?.at,t=now();
      if(!(t>=at&&t-at<300000)){
        delete last.options;
        return {text:'That reading expired. Give the market and topic together for a fresh check.'};
      }
      const render=x=>labels[x.intent]+' for '+called(x.market);
      const same=rows=>rows[0].intent===rows[1].intent&&rows[0].market===rows[1].market;
      const menu=(rows,note='',history=[],future=[],proposal=null)=>{
        delete last.dual;delete last.repair;
        last.options={turn,rows,history,future,proposal};
        const key=rows[0].market===rows[1].market?'topic':rows[0].intent===rows[1].intent?'market':'reading';
        return say((note?note+'\n':'')+'Which '+key+' did you mean?\n1. '+render(rows[0])+'\n2. '+render(rows[1])+
          (proposal?'\nProposed reading • '+render(proposal.row)+'. Say “check that reading” or “back to the choices”.':'\nSay “first”, “second” or “neither”.'));
      };
      if(opening&&opening.every(Boolean)){
        // A further clarification inherits only what both candidates agree on.
        // An earlier rejected market or topic cannot silently reappear.
        const base=active?{
          market:active.rows[0].market===active.rows[1].market?active.rows[0].market:null,
          intent:active.rows[0].intent===active.rows[1].intent?active.rows[0].intent:null
        }:dual||{market:last.market,intent:last.intent};
        const rows=opening.map(x=>({market:x.market||base.market,intent:x.intent||base.intent}));
        if(active&&(rows.some(x=>!x.market||!x.intent)||same(rows)))
          return menu(active.rows,'Give two distinct readings, including any field that differs.',active.history,active.future,active.proposal);
        if(rows.some(x=>!x.market||!x.intent)||same(rows)||repair&&opening.some(x=>!x[repair.key]))return null;
        return menu(rows,'',active?[...active.history.slice(-4),active.rows]:[]);
      }
      if(!active)return null;
      const {rows,history,future,proposal}=active;
      const repeat=note=>menu(rows,note,history,future,proposal);
      if(/^(?:neither|none|cancel(?: the correction)?|stop|no|never ?mind|forget it|leave it)$/.test(q)){
        delete last.options;
        return {text:'I dropped both options. Nothing was refreshed.'};
      }
      if(!rows.every(x=>Object.hasOwn(desk()?.markets||{},x.market))||proposal&&!Object.hasOwn(desk()?.markets||{},proposal.row.market)){
        delete last.options;
        return {text:'A market is no longer available. Please repeat the full reading.'};
      }
      if(/^(?:what did you hear|what are (?:the|my) options|repeat (?:both|the choices)|compare (?:the )?(?:options|choices)|what(?:'s| is) the difference)$/.test(q))
        return repeat((rows[0].intent===rows[1].intent?'Same topic. ':'Different topics. ')+(rows[0].market===rows[1].market?'Same market.':'Different markets.'));
      if(/^(?:undo (?:the |last )?(?:edit|change|correction)|go back one change)$/.test(q))
        return history.length?menu(history.at(-1),'Previous choices restored.',history.slice(0,-1),[...future,rows]):repeat('No earlier option edit.');
      if(/^(?:redo (?:the |last )?(?:edit|change|correction)|go forward one change)$/.test(q))
        return future.length?menu(future.at(-1),'Later choices restored.',[...history,rows],future.slice(0,-1)):repeat('No later option edit.');
      if(/^(?:what (?:changed|did i change)|compare (?:with )?(?:the )?previous choices)$/.test(q)){
        if(!history.length)return repeat('No earlier option edit.');
        const before=history.at(-1);
        return repeat(rows.map((x,i)=>'Option '+(i+1)+' • '+(same([x,before[i]])?'unchanged':render(before[i])+' → '+render(x))).join('\n'));
      }
      const side=s=>/^(?:1|one|first|former)$/.test(s)?0:1;
      const question=/\?\s*$/.test(raw);
      const stage=(row,reason)=>question?repeat('That would be '+render(row)+'. Nothing refreshed.'):
        menu(rows,reason+' Nothing refreshed.',history,future,{row,reason});
      if(proposal){
        if(/^(?:back to (?:the )?(?:options|choices)|cancel (?:the )?proposal|drop that reading)$/.test(q))
          return menu(rows,'Proposal dropped. Nothing refreshed.',history,future);
        if(/^(?:check|refresh|use|show me) (?:that|the proposed|this) reading$/.test(q)){
          if(question)return repeat('That means '+render(proposal.row)+'. Nothing refreshed.');
          delete last.options;
          return shown(PHRASE[proposal.row.intent](called(proposal.row.market)));
        }
        if(/^(?:why that (?:one|reading)|what did you keep|explain (?:that|the) proposal)$/.test(q))
          return repeat(proposal.reason);
        if(/^(?:yes|ok|okay|go ahead|approve|that one|repeat|again)$/.test(q))
          return repeat('Say “check that reading” to refresh the proposed reading.');
      }
      if(!proposal&&/^(?:check|refresh|use|show me) (?:that|the proposed|this) reading$/.test(q))
        return repeat('I need one choice before I can refresh it.');
      const reject=/^(?:not|anything but|exclude|rule out) (?:the )?(?:option )?(.+?)(?: one| option)?$/.exec(q);
      if(reject){
        const name=reject[1],field=correctionField(name);
        const excluded=/^(?:first|second|one|two|1|2|former|latter)$/.test(name)?[side(name)]:
          field?[0,1].filter(i=>(!field.market||rows[i].market===field.market)&&(!field.intent||rows[i].intent===field.intent)):[];
        if(excluded.length!==1)return menu(rows,excluded.length?'That rules out both choices. Give another reading or say “neither”.':'I could not identify just one choice to exclude.',history,future);
        const n=1-excluded[0];
        return stage(rows[n],'That leaves option '+(n+1)+'.');
      }
      const amend=/^(?:use |take |try |go with )?(?:the )?(?:option )?(one|two|1|2|first|second|former|latter)(?: one| option)?,? (?:but |with |except )(?:use |make it |for |on |check )?(.+?)(?: instead)?$/.exec(body);
      if(amend){
        const i=side(amend[1]),field=correctionField(amend[2]);
        if(!field||field.market&&field.intent)return repeat('Give one replacement market or topic after the choice.');
        return stage({...rows[i],...field},'Kept '+(field.market?'the topic':'the market')+' from option '+(i+1)+' and changed '+(field.market?'the market.':'the topic.'));
      }
      const mix=/^(?:use |take |combine )?(?:the )?(market|topic) from (?:the )?(?:option )?(first|second|one|two|1|2)(?: one)? (?:and|with) (?:the )?(market|topic) from (?:the )?(?:option )?(first|second|one|two|1|2)(?: one)?$/.exec(q);
      if(mix){
        if(mix[1]===mix[3])return repeat('Choose one market and one topic.');
        const m=side(mix[1]==='market'?mix[2]:mix[4]),i=side(mix[1]==='topic'?mix[2]:mix[4]);
        return stage({market:rows[m].market,intent:rows[i].intent},'Market from option '+(m+1)+', topic from option '+(i+1)+'.');
      }
      const edit=/^(?:change|replace|make) (?:the )?(?:option )?(first|second|one|two|1|2)(?: one| option)? (?:to |with )?(.+)$/.exec(q);
      if(edit){
        const field=correctionField(edit[2]),i=side(edit[1]);
        if(!field)return repeat('Give one market, topic or complete reading for that option.');
        const next=rows.map((x,j)=>j===i?{...x,...field}:x);
        if(same(next))return repeat('That would make both options identical. I kept the choices.');
        if(/\?\s*$/.test(raw))return repeat('That would be '+render(next[i])+'. I kept the choices.');
        return menu(next,'Option '+(i+1)+' changed. Nothing refreshed.',[...history.slice(-4),rows]);
      }
      const pick=body.replace(/^(?:use|check|choose|refresh|go with|show me) /,'').replace(/^the /,'').replace(/^(?!option )(.+) (?:one|option)$/,'$1');
      const ordinal=/^(?:option )?(first|second|one|two|former|latter|1|2)$/.exec(pick);
      const selected=correctionField(pick);
      const matches=ordinal?[rows[side(ordinal[1])]]:selected?rows.filter(x=>(!selected.market||selected.market===x.market)&&(!selected.intent||selected.intent===x.intent)):[];
      if(matches.length===1){
        const x=matches[0];
        if(/\?\s*$/.test(raw))return repeat('That means '+render(x)+'. Nothing refreshed.');
        delete last.options;
        return shown(PHRASE[x.intent](called(x.market)));
      }
      if(selected&&!matches.length){
        // Users can answer a topic question with a third topic, or replace
        // both fields outright. Never infer which of two different fields to keep.
        const market=selected.market||(rows[0].market===rows[1].market?rows[0].market:null);
        const intent=selected.intent||(rows[0].intent===rows[1].intent?rows[0].intent:null);
        if(market&&intent){
          if(/\?\s*$/.test(raw))return repeat('That would be '+render({market,intent})+'. Nothing refreshed.');
          delete last.options;
          return shown(PHRASE[intent](called(market)));
        }
      }
      if(selected||APPROVAL.test(q)||/^(?:yes|both|either|that one|the other one|not sure|again|option \d+|third)$/.test(q))
        return repeat('Please choose one of the two readings.');
      return null;
    }
    // A deliberately staged repair holds canonical fields on the current
    // reading. Neither the original message nor draft wording is replayed.
    // A suspended correction is separate from a paused lookup. Resuming
    // restores an editable interpretation, never an utterance or an action.
    function draftInterruption(text,raw){
      if(text.length>140||/[\r\n]/.test(raw))return null;
      const q=text.replace(/^(?:(?:can|could) (?:you|we) )?(?:please )?/,'');
      const active=fresh()&&last.kind==='read'&&last.draft;
      const pause=/^(?:pause|park|hold|set aside) (?:the |my |this |that )?(?:reading )?(?:draft|correction)(?: for (?:a moment|now|later))?$/.test(q)||
        active&&/^(?:pause this reading|hold that thought|let's come back to this later)$/.test(q);
      const resume=/^(?:resume|continue|return to|back to|go back to|pick up) (?:my |the |that )?(?:(?:parked|paused|interrupted) )?(?:reading )?(?:correction|draft)$/.test(q);
      const inspect=/^(?:show (?:me )?|review |what was |what is |what's in )(?:my |the )?(?:parked|paused) (?:reading )?(?:draft|correction)$/.test(q);
      const discard=/^(?:discard|forget|drop|cancel) (?:my |the )?(?:parked|paused) (?:reading )?(?:draft|correction)$/.test(q);
      const swap=/^(?:swap|switch) (?:the |my )?(?:two |both )?(?:reading )?(?:drafts|corrections)$/.test(q);
      const compare=/^compare (?:the |my )?(?:two |both )?(?:reading )?(?:drafts|corrections)$/.test(q);
      if(!pause&&!resume&&!inspect&&!discard&&!swap&&!compare)return null;
      if(!active&&!pausedDraft&&!/\b(?:parked|paused|interrupted)\b/.test(q))return null;
      if(active?.choices&&/^back to (?:the |my )?draft$/.test(q))return null;
      const t=now(),markets=desk()?.markets||{},question=/[?？]/.test(raw);
      const valid=s=>s&&t>=s.at&&t-s.at<300000&&[s,s.draft.current,...s.draft.past,...s.draft.future,...(s.draft.choices||[])]
        .every(r=>Object.hasOwn(markets,r.market)&&Object.hasOwn(PHRASE,r.intent));
      const current=active&&{market:last.market,intent:last.intent,at:last.pair?.find(p=>p.market===last.market)?.at,draft:active};
      const label=r=>labels[r.intent]+' for '+called(r.market);
      const field=k=>k==='intent'?'topic':'market';
      const summary=s=>{
        const {current:r,choices,awaiting}=s.draft;
        return label(r)+(r.lock?' • '+field(r.lock)+' locked':'')+
          (choices?' • choose 1. '+label(choices[0])+' or 2. '+label(choices[1]):awaiting?' • waiting for the '+field(awaiting):'');
      };
      const tell=text=>active?say(text):{text};
      if(!valid(pausedDraft))pausedDraft=null;
      if(discard&&!question){
        const found=!!pausedDraft;pausedDraft=null;
        return tell(found?'Dropped the paused correction. Nothing was checked.':'No paused correction remains.');
      }
      if(pause){
        if(!valid(current))return tell('There’s no current correction to pause.');
        if(pausedDraft)return tell('Already paused • '+summary(pausedDraft)+'. Say “swap drafts” or “discard the paused draft”.');
        if(question)return tell('I could pause '+summary(current)+'. Still editing.');
        pausedDraft=current;
        last=null;
        return {text:'Paused • '+summary(current)+'. Say “resume my correction” within five minutes of the original reading.'};
      }
      if(!pausedDraft)return tell('There’s no recent paused correction. No reading was requested.');
      if(compare){
        if(!valid(current))return tell('Only the paused correction is available • '+summary(pausedDraft)+'.');
        const changed=['market','intent','lock'].filter(k=>current.draft.current[k]!==pausedDraft.draft.current[k])
          .map(k=>k==='lock'?'field lock':field(k));
        return tell('Current • '+summary(current)+'. Paused • '+summary(pausedDraft)+'. Different fields • '+(changed.join(', ')||'none')+'.');
      }
      if(inspect||question){
        const seconds=Math.ceil((300000-t+pausedDraft.at)/1000);
        return tell('Paused • '+summary(pausedDraft)+'. '+seconds+' second'+(seconds===1?'':'s')+' left. Nothing changed.');
      }
      if(swap&&!valid(current))return tell('Open another correction before swapping, or say “resume my correction”.');
      if(!swap&&active)return tell('You’re editing another correction. Say “swap drafts” to keep both.');
      const saved=pausedDraft;
      pausedDraft=swap?current:null;
      last={turn,kind:'read',market:saved.market,intent:saved.intent,pair:[{market:saved.market,at:saved.at}],
        q:PHRASE[saved.intent](called(saved.market)),draft:saved.draft};
      return {text:'Resumed • '+summary(saved)+'. Nothing was checked.'+
        (!saved.draft.choices&&!saved.draft.awaiting?' Say “check that reading” when ready.':'')};
    }
    function stagedReading(q,raw){
      if(!fresh()||last.kind!=='read'||!Object.hasOwn(labels,last.intent)||!last.pair||q.length>180)return null;
      const opening=/^(?:let(?:'s| me) (?:fix|correct) (?:that|this|the) reading(?: together| first)?|you keep (?:mishearing|misunderstanding) me|preview (?:my |the )?reading correction|check what you heard first)$/.test(q);
      const draft=last.draft;
      if(!opening&&!draft)return null;
      const source=last.pair.find(x=>x.market===last.market);
      const at=now();
      if(!source||!(at>=source.at&&at-source.at<300000)){
        delete last.draft;
        return {text:'That reading expired. Say the market and topic together for a new reading.'};
      }
      const initial={market:last.market,intent:last.intent,lock:null};
      const d=draft||{current:initial,past:[],future:[]},r=d.current;
      const label=row=>labels[row.intent]+' for '+called(row.market);
      const fieldName=k=>k==='intent'?'topic':'market';
      const describe=row=>label(row)+(row.lock?' • '+fieldName(row.lock)+' locked':'');
      const question=/[?？]/.test(raw);
      // Keep ambiguity inside the same correction draft. A choice only fills
      // fields. It can never replay the original message or request a reading.
      const alternatives=(lead,choices=d.choices)=>{
        const difference=['market','intent'].filter(k=>choices[0][k]!==choices[1][k]).map(fieldName);
        return say(lead+'\n1. '+label(choices[0])+'\n2. '+label(choices[1])+
          '\nDifferent '+difference.join(' and ')+'. Draft • '+describe(r)+'. Choose one to edit the draft or say “back to draft”.');
      };
      const response=lead=>say(lead+' Draft • '+describe(d.current)+'. '+(d.awaiting?'Waiting for the '+fieldName(d.awaiting)+'.':'Say “check that reading” when ready.'));
      if(opening){
        last.draft=d;
        delete last.repair;delete last.dual;delete last.options;
        return response('Let’s get this right before I look anything up. Change the market or topic, or lock one first.');
      }
      if(/^(?:cancel(?: the correction)?|stop|forget it|drop (?:it|the draft)|never ?mind)$/.test(q)){
        if(question)return response('The draft is still open.');
        delete last.draft;
        return {text:'I dropped the draft. Nothing was checked.'};
      }
      if(/^(?:check|read|look up) (?:that|this|the corrected) reading$/.test(q)){
        if(d.choices)return alternatives('Choose a reading before checking it.');
        if(question||d.awaiting)return response(d.awaiting?'I still need the '+fieldName(d.awaiting)+'.':'That would request a fresh reading.');
        delete last.draft;
        return shown(PHRASE[r.intent](called(r.market)));
      }
      if(/^(?:what changed|compare (?:the )?(?:draft|correction) (?:to|with) (?:the )?original|what did you hear|repeat the draft)$/.test(q))
        return response('Original • '+label(initial)+'. '+(initial.market===r.market&&initial.intent===r.intent?'Same reading.':
          'Changed '+[initial.market!==r.market&&'market',initial.intent!==r.intent&&'topic'].filter(Boolean).join(' and ')+'.'));
      if(/^(?:show|list|read) (?:my |the )?(?:changes|correction history)$/.test(q))
        return response(d.past.length?'Earlier drafts • '+d.past.map((v,i)=>(i+1)+'. '+describe(v)).join(' / ')+'.':'No earlier drafts.');
      const body=q.replace(/^(?:no|actually|sorry)[, ]+/,'').replace(/^(?:i mean(?:t)?|use|make that|what if i (?:use|meant)) /,'').replace(/ instead$/,'');
      const trial=question||q.startsWith('what if ');
      const named=/^(?:set|change|correct) (?:the )?(market|topic)(?: to (.+))?$/.exec(body);
      const key=word=>word==='market'?'market':'intent';
      const pair=body.replace(/^(?:i said|either|compare|maybe) /,'').replace(/^either /,'').split(/ or | versus /);
      const fields=pair.length===2?pair.map(correctionField):null;
      if(fields?.every(Boolean)){
        if(d.awaiting&&fields.some(x=>!x[d.awaiting]||Object.keys(x).length!==1))
          return response('Give two alternatives for the '+fieldName(d.awaiting)+' only.');
        const choices=fields.map(x=>({...r,...x}));
        if(r.lock&&choices.some(x=>x[r.lock]!==r[r.lock]))return response('Unlock the '+fieldName(r.lock)+' before comparing alternatives that change it.');
        if(choices[0].market===choices[1].market&&choices[0].intent===choices[1].intent)
          return response('Both names give '+label(choices[0])+'. Say it once to select it.');
        d.choices=choices;
        return alternatives('I can read that two ways. Nothing has been checked.');
      }
      let chosen;
      if(d.choices){
        const choices=d.choices;
        if(/^(?:back to (?:the |my )?draft|drop (?:both|the choices)|neither|cancel (?:the )?(?:choices|options))$/.test(q)){
          if(question)return alternatives('That would leave the draft unchanged.');
          delete d.choices;
          return response('I dropped both alternatives.');
        }
        const diff=x=>['market','intent'].filter(k=>x[k]!==r[k]);
        const changes=x=>diff(x).map(k=>fieldName(k)+' from '+(k==='market'?called(r.market):labels[r.intent])+
          ' to '+(k==='market'?called(x.market):labels[x.intent])).join(', ')||'no change';
        if(/^(?:why (?:these|those)(?: two)?(?: choices)?|what(?:'s| is) the difference|compare (?:the )?(?:two|choices|alternatives|options)|what would (?:each|either) change)$/.test(q))
          return alternatives('Compared with your draft • first, '+changes(choices[0])+'. Second, '+changes(choices[1])+'.');
        if(/^(?:which (?:one|option) (?:is closer|changes less|is closest)(?: to (?:the |my )?draft)?|which changes less)$/.test(q)){
          const delta=diff(choices[0]).length-diff(choices[1]).length;
          return alternatives((delta===0?'Both change the same number of fields.':'The '+(delta<0?'first':'second')+' changes fewer fields.')+' That does not tell me which you intended.');
        }
        const keep=/^(?:which (?:one |option )?(?:keeps|preserves)|keep) (?:the |my )?(?:current )?(topic|market)$/.exec(q);
        const ordinal=/^(?:(?:use|take|pick|choose|preview|show|go with|not) )?(?:the )?(?:option )?(first|second|1|2|one|two|former|latter)(?: one| option)?$/.exec(body);
        const mix=/^(?:take |combine |preview )?(?:the )?(market|topic) from (?:the )?(first|second)(?: one)? and (?:the )?(topic|market) from (?:the )?(first|second)(?: one)?$/.exec(body);
        const contrast=/^(?:i said )?(.+?)(?:,? not | instead of | rather than )(.+)$/.exec(body);
        const selection=correctionField(contrast?.[1]||body.replace(/^(?:not|go with|pick|choose|preview|show|i said) /,''));
        const side=s=>/^(?:first|former|one|1)$/.test(s)?0:1;
        if(mix){
          if(mix[1]===mix[3])return alternatives('Choose one market and one topic.');
          chosen={...r,[key(mix[1])]:choices[side(mix[2])][key(mix[1])],[key(mix[3])]:choices[side(mix[4])][key(mix[3])]};
        }else{
          const matches=ordinal?[choices[side(ordinal[1])]]:keep?choices.filter(x=>x[key(keep[1])]===r[key(keep[1])]):
            selection?choices.filter(x=>Object.entries(selection).every(([k,v])=>x[k]===v)):[];
          if(matches.length!==1)return alternatives(matches.length?'Both alternatives fit that.':'Please choose one alternative or say “back to draft”.');
          chosen=body.startsWith('not ')?choices.find(x=>x!==matches[0]):matches[0];
          if(contrast){
            const rejected=correctionField(contrast[2]),other=choices.find(x=>x!==chosen);
            if(!rejected||!Object.entries(rejected).every(([k,v])=>other[k]===v)||Object.entries(rejected).every(([k,v])=>chosen[k]===v))
              return alternatives('The wording you ruled out does not identify the other choice. I kept both.');
          }
        }
        if(trial||/^(?:which |preview |show )/.test(body))return alternatives('That would give '+label(chosen)+' • '+changes(chosen)+'.');
        delete d.choices;
      }else{
        const contrast=/^(?:i said )?(.+?)(?:,? not | instead of | rather than )(.+)$/.exec(body);
        if(contrast){
          const wanted=correctionField(contrast[1]),rejected=correctionField(contrast[2]);
          if(!wanted||!rejected||!Object.entries(rejected).every(([k,v])=>r[k]===v&&wanted[k]&&wanted[k]!==v))
            return response('I could not match the rejected wording to the current draft. Say the replacement market or topic.');
          if(d.awaiting&&(!wanted[d.awaiting]||Object.keys(wanted).length!==1))return response('Give just the '+fieldName(d.awaiting)+' for this change.');
          if(r.lock&&wanted[r.lock]&&wanted[r.lock]!==r[r.lock])return response('Unlock the '+fieldName(r.lock)+' first.');
          chosen={...r,...wanted};
        }
      }
      if(named&&!named[2]){
        if(!trial)d.awaiting=key(named[1]);
        return response('Which '+named[1]+' should I use?');
      }
      const lock=/^(lock|unlock) (?:the )?(market|topic)$/.exec(body);
      const restore=/^(?:restore|use|go back to) (?:the )?original (market|topic|reading)$/.exec(q);
      const number=/^(?:restore|use|show) (?:draft|change) (?:number )?([1-6])$/.exec(q);
      const back=/^(?:undo|go back)(?: (?:the |my )?(?:last )?(?:correction|change|draft edit))?$/.test(q);
      const forward=/^redo(?: (?:the |my )?(?:last )?(?:correction|change|draft edit))?$/.test(q);
      // Only look at the current repair session. Never replay a transcript
      // when borrowing a market or topic from an earlier interpretation.
      const ordinal=['one','two','three','four','five','six'];
      const reference=name=>{
        if(name==='original')return initial;
        if(name==='current')return r;
        if(name==='previous')return d.past.at(-1);
        if(name==='next')return d.future.at(-1);
        const n=name.split(' ').at(-1);
        return d.past[/^\d+$/.test(n)?Number(n)-1:ordinal.indexOf(n)];
      };
      const slot='(?:original|current|previous|next|draft (?:number )?(?:\\d+|one|two|three|four|five|six))';
      const compare=new RegExp('^compare (?:the )?('+slot+')(?: draft)? (?:with|to|and|versus) (?:the )?('+slot+')(?: draft)?$').exec(q);
      const forecast=/^what would (undo|redo)(?:ing (?:that|this|the last) (?:edit|correction|change))? (?:do|change|restore)$/.exec(q);
      const unavailable=()=>response('That draft isn’t available. Say “show correction history” to see the earlier drafts.');
      const display=(row,k)=>k==='market'?called(row.market):k==='intent'?labels[row.intent]:row.lock?fieldName(row.lock):'none';
      if(compare||forecast){
        const a=compare?reference(compare[1]):r,b=compare?reference(compare[2]):reference(forecast[1]==='undo'?'previous':'next');
        if(!a||!b)return unavailable();
        const changes=['market','intent','lock'].filter(k=>a[k]!==b[k])
          .map(k=>(k==='lock'?'lock':fieldName(k))+' from '+display(a,k)+' to '+display(b,k));
        return response((forecast?'That would change ':'Differences • ')+(changes.join(', ')||'nothing')+'.');
      }
      const history=/^(?:show (?:me )?(?:the )?(market|topic) (?:changes|history)|which drafts? (?:had|used) (?:the )?(.+))$/.exec(q);
      if(history){
        const field=history[1]?null:correctionField(history[2]);
        if(!history[1]&&!field)return response('Name a market or topic to find it in the drafts.');
        const rows=[...d.past,r];
        const items=rows.flatMap((row,i)=>{
          const id=i===d.past.length?'current':'draft '+(i+1);
          if(field)return Object.keys(field).every(k=>row[k]===field[k])?[id]:[];
          const k=key(history[1]);
          return i&&rows[i-1][k]===row[k]?[]:[id+' • '+display(row,k)];
        });
        return response(items.length?items.join(', ')+'.':'No matching drafts in the current history.');
      }
      const combine=body.replace(/^(?:what if (?:we|i) |preview )/,'').replace(/^(?:use|take|restore|copy|bring back|combine) /,'');
      const borrow=new RegExp('^(?:the )?(market|topic) from (?:the )?('+slot+')(?: draft)?(?: (?:and|with) (?:the )?(topic|market) from (?:the )?('+slot+')(?: draft)?)?$').exec(combine);
      const rewind=/^(?:undo (?:just |only )?(?:the )?(?:last )?(market|topic) change|(?:go back to |restore |use )(?:the )?previous (market|topic))$/.exec(q);
      const borrowedTrial=trial||/^(?:preview |what if )/.test(q)||borrow&&!/^(?:use|take|restore|copy|bring back|combine) /.test(q);
      let next;
      if(chosen){
        next=chosen;
      }else if(borrow||rewind){
        const k=key(borrow?borrow[1]:rewind[1]||rewind[2]);
        const first=borrow?reference(borrow[2]):d.past.findLast(v=>v[k]!==r[k]);
        if(!first)return rewind?response('There is no earlier different '+fieldName(k)+' in the draft history.'):unavailable();
        next={...r,[k]:first[k]};
        if(borrow?.[3]){
          const second=reference(borrow[4]),other=key(borrow[3]);
          if(k===other)return response('Choose one market and one topic.');
          if(!second)return unavailable();
          next[other]=second[other];
        }
        if(r.lock&&r[r.lock]!==next[r.lock])return response('Unlock the '+fieldName(r.lock)+' first. I kept both fields.');
        if(borrowedTrial)return response('That would give '+describe(next)+'.');
        if(d.awaiting&&d.awaiting!==k&&!borrow?.[3])return response('I still need the '+fieldName(d.awaiting)+' first.');
      }else if(back||forward||number){
        next=number?d.past[+number[1]-1]:(back?d.past:d.future).at(-1);
        if(!next)return response('That draft isn’t available.');
        if(number&&r.lock){
          if(next[r.lock]!==r[r.lock]&&!trial&&!q.startsWith('show '))return response('Unlock the '+fieldName(r.lock)+' first. I kept both fields.');
          if(!trial&&!q.startsWith('show '))next={...next,lock:r.lock};
        }
      }else if(lock){
        if(lock[1]==='unlock'&&r.lock!==key(lock[2]))return response('That field is already unlocked.');
        next={...r,lock:lock[1]==='lock'?key(lock[2]):null};
      }else{
        const expected=named?key(named[1]):d.awaiting;
        const patch=restore?(restore[1]==='reading'?initial:{[key(restore[1])]:initial[key(restore[1])]}):correctionField(named?.[2]||body);
        if(!patch){
          if(named||APPROVAL.test(q)||body!==q||/^(?:yes|both|again|that one|the other one|not sure)$/.test(q)||body.split(/ or | and |, /).some(v=>correctionField(v)))
            return response('Say one market or topic, or give both together.');
          delete last.draft;
          return null;
        }
        if(expected&&!restore&&(!patch[expected]||Object.keys(patch).length!==1))
          return response('Give just the '+fieldName(expected)+' for this change.');
        next={...r,...patch,lock:r.lock};
        if(r.lock&&r[r.lock]!==next[r.lock])return response('Unlock the '+fieldName(r.lock)+' first. I kept both fields.');
      }
      if(trial||number&&q.startsWith('show '))return response('That would give '+describe(next)+'.');
      delete d.awaiting;
      if(next.intent===r.intent&&next.market===r.market&&next.lock===r.lock)return response('Already selected.');
      d.past=back?d.past.slice(0,-1):[...d.past,r].slice(-6);
      d.future=back?[...d.future,r]:forward?d.future.slice(0,-1):[];
      d.current=next;
      return response('Updated.');
    }
    function readingCorrection(q){
      if(q.length>180)return null;
      const markets=desk()?.markets;
      if(!markets)return null;
      const prefix=/^(?:(?:sorry|actually|no|wait)[,:]? )*(?:i (?:meant|mean|said)|sorry|actually|no|make that)[,:]? /;
      const body=q.replace(prefix,'').replace(/ instead$/,'');
      const reverse=/^not (.+?)(?:[,;] | but | i (?:meant|mean|said) )(.+)$/.exec(body);
      const contrast=/^(.+?)(?:,? not | instead of | rather than )(.+)$/.exec(body);
      const priorReading=last.kind==='read'&&Object.hasOwn(labels,last.intent)&&Object.hasOwn(markets,last.market);
      const pending=last.repair?.turn===turn-1?last.repair:null;
      const wrong=/^(?:(?:that's|that is|you got|you picked) (?:the )?)?wrong (market|symbol|instrument|topic|reading)$/.exec(body);
      const bothWrong=/^(?:wrong market and (?:wrong )?(?:topic|reading)|(?:the )?market and (?:the )?(?:topic|reading) (?:are |were )?(?:both )?wrong|you got both wrong|both (?:are |were )?wrong)$/.test(body);
      const understood=/^(?:what (?:did you (?:understand|think i (?:meant|asked for))|market and topic did you hear)|you misheard me|you misunderstood me)$/.test(q);
      const dual=last.dual?.turn===turn-1?last.dual:null;
      const swap=/^(?:replace|change|swap) (.+?) (?:with|to|for) (.+)$/.exec(body);
      const keep=/^keep (.+?)(?:,? but | and )(?:show(?: me)?|use|check|switch to) (.+)$/.exec(body);
      if(!reverse&&!contrast&&body===q&&!pending&&!wrong&&!swap&&!keep&&!bothWrong&&!understood&&!dual)return null;
      if(!priorReading&&!reverse&&!contrast)return null;
      const field=correctionField;
      if(priorReading&&(bothWrong||dual||understood)&&last.pair){
        const source=last.pair.find(x=>x.market===last.market),stamp=now();
        delete last.dual;
        if(!source||!(stamp>=source.at&&stamp-source.at<300000))return {text:'Please give the market and topic together for a fresh check.'};
        const askFor=fields=>{
          last.dual={turn,market:fields.market,intent:fields.intent};
          if(fields.market)return say('I have '+called(fields.market)+'. Which topic should I check? Try price, trend, levels, news, headlines or daily range.');
          if(fields.intent)return say('I have '+labels[fields.intent]+'. Which market did you mean?');
          return say('Let’s correct both. Give me a market or topic first, or say both together.');
        };
        if(bothWrong)return askFor({});
        if(dual){
          if(/^(?:never ?mind|cancel(?: the correction)?|leave it|no|forget it|stop)$/.test(q))return {text:'I dropped the correction. Nothing was refreshed.'};
          const change=field(body.replace(/^(?:use|check|show me) /,''));
          if(change&&!once(q)&&!WITHDRAWN.test(q)){
            const updated={...dual,...change};
            return updated.market&&updated.intent?shown(PHRASE[updated.intent](called(updated.market))):askFor(updated);
          }
          if(understood||APPROVAL.test(q)||/^(?:both|again|what (?:do you have|did you hear)|say that again|either|not sure)$/.test(q)||
             body.split(/(?:, | and | or )/).some(part=>field(part)))return askFor(dual);
        }
        if(understood){
          if(pending)last.repair.turn=turn;
          return say('I understood '+labels[last.intent]+' for '+called(last.market)+'. Which part should I change? Say “wrong market”, “wrong topic” or “both wrong”.');
        }
      }
      // A repair carries only the missing field, never the wording of the
      // original request. A repeated prompt cannot extend the source lifetime.
      if(priorReading&&(wrong||pending||swap||keep)){
        const source=last.pair?.find(x=>x.market===last.market);
        const stamp=now();
        const valid=source&&stamp>=source.at&&stamp-source.at<300000;
        const prompt=key=>{
          last.repair={turn,key};
          return say(key==='market'?'Which market should I use for '+labels[last.intent]+' instead of '+called(last.market)+'?':
            'What should I check for '+called(last.market)+' instead of '+labels[last.intent]+'? Try price, trend, levels, news, headlines or daily range.');
        };
        const expired=()=>({text:'Please give the market and reading together so I can start a fresh check.'});
        if(pending){
          delete last.repair;
          if(/^(?:never ?mind|forget (?:it|that)|cancel(?: that| the correction)?|i changed my mind|leave it|no thanks|no)$/.test(q))
            return {text:'I’ve left the reading alone.'};
        }
        if(wrong)return valid?prompt(/^(?:topic|reading)$/.test(wrong[1])?'intent':'market'):expired();
        if(swap||keep){
          const [,a,b]=swap||keep,sourceField=field(a),target=field(b);
          if(!sourceField)return null;
          if(!valid||!target||once(q)||WITHDRAWN.test(q))return expired();
          const key=sourceField.market?'market':'intent';
          const replace=keep?(key==='market'?'intent':'market'):key;
          if(Object.keys(sourceField).length!==1||Object.keys(target).length!==1||!target[replace]||last[key]!==sourceField[key])
            return expired();
          if(target[replace]===last[replace])return prompt(replace);
          return shown(PHRASE[target.intent||last.intent](called(target.market||last.market)));
        }
        if(pending){
          const answer=field(body.replace(/^(?:use|show me|check) /,''));
          if(!answer&&body.split(/(?:, | and | or )/).some(part=>field(part))&&!reverse&&!contrast)
            return valid?prompt(pending.key):expired();
          const repeat=/^(?:which (?:one|market|topic|reading)(?: again)?|what were (?:the|my) options|say that again|what did you hear)$/.test(q);
          if(answer||repeat||/^(?:either|both|not sure|that one|the other one)$/.test(q)){
            if(!valid)return expired();
            if(!answer||!answer[pending.key]||answer[pending.key]===last[pending.key])return prompt(pending.key);
            return shown(PHRASE[answer.intent||last.intent](called(answer.market||last.market)));
          }
        }
      }
      const to=field(reverse?reverse[2].replace(prefix,''):contrast?contrast[1]:body);
      const from=reverse||contrast?field(reverse?reverse[1]:contrast[2]):null;
      if(!to&&!from)return null;
      if(!priorReading)return {text:'I did not repeat the earlier request. Please give the complete corrected request.'};
      const clarify=()=>say('Which market and reading did you mean? Say both together, for example “trend on silver”.');
      if(!to||once(q)||WITHDRAWN.test(q)||once(last.q)||WITHDRAWN.test(last.q)||REFUSAL.test(last.q)||competingMarkets(flat(last.q)))return clarify();
      if(reverse||contrast){
        if(!from||from.market&&from.market!==last.market||from.intent&&from.intent!==last.intent||
           from.market&&!to.market||from.intent&&!to.intent)return clarify();
      }
      const market=to.market||last.market,intent=to.intent||last.intent;
      if(market===last.market&&intent===last.intent)return say('That matches the last reading. Did you mean another market or topic?');
      // Only the canonical market and reading survive. Prior wording may
      // contain notes or other material that should never be sent again.
      return shown(PHRASE[intent](called(market)));
    }

    // the earlier question with one thing changed, or an earlier subject again: {ask,note}, {text} (nothing to run),
    // {pass} (ordinary talk that no command or desk reading should take), else null
    // An informal desk question can omit either field. Carry only market
    // identifiers and the reading category, never a transcript or command.
    function casualReading(q){
      const pending=casual?.turn===turn-1?casual:null;
      casual=null;
      if(q.length>150||!desk()?.markets)return null;
      const text=q.replace(/^(?:(?:and|so|ok|okay|hey|uh|um|erm|well|alright)[, ]+)+/,'')
        .replace(/(?:[, ]+(?:right now|at the minute|at the moment|today|now|please|mate))+$/,'')
        .replace(/\bhow(?:'s|s)\b/,'how is').replace(/\bwhere(?:'s|s)\b/,'where is').replace(/\bwhat(?:'s|s)\b/,'what is');
      if(pending&&/^(?:cancel|never ?mind|drop it|leave it|stop|neither|forget it)$/.test(text))
        return {text:'I dropped that reading. Nothing was checked.'};
      const guarded=pending?text.replace(/^no[, ]+(?:i meant )?/,''):text;
      if((once(text)||WITHDRAWN.test(text)||REFUSAL.test(guarded)||HEDGE.test(text))&&!(pending&&text==='not sure'))return null;
      const stamp=now();
      const render=({market,intent,pair})=>{
        const topic=intent?labels[intent]:'';
        if(!market&&pair?.length===2)return 'Which market'+(topic?' for '+topic:'')+', first ('+called(pair[0])+') or second ('+called(pair[1])+')?';
        if(!market)return 'Which market should I check'+(topic?' for '+topic:'')+'?';
        return 'For '+called(market)+', do you mean price, trend, daily range, levels, news or what’s driving the move?';
      };
      const ask=row=>{casual={...row,turn};return {text:render(row)};};
      const finish=row=>{
        if(!row.market||!row.intent)return ask(row);
        if(!Object.hasOwn(desk().markets,row.market)||!Object.hasOwn(PHRASE,row.intent))return {text:'Please name the market and topic again.'};
        return shown(PHRASE[row.intent](called(row.market)));
      };
      const field=s=>correctionField(s.replace(/^(?:just |the |on |for )+/,'')
        .replace(/^(?:direction|which way|the direction)$/,'trend')
        .replace(/^(?:quote|current price|how much)$/,'price')
        .replace(/^(?:range|high and low)$/,'daily range')
        .replace(/^(?:key levels|support and resistance)$/,'levels')
        .replace(/^(?:why|drivers|reason|what is moving it|what is driving (?:it|the move))$/,'reasons for the move'));
      if(pending){
        const clean=text.replace(/^(?:(?:actually|no|nah|i meant|sorry|make that)[, ]+)+/,'').replace(/ instead$/,'');
        const pick=pending.pair&&/^(?:the )?(first|second|former|latter|last)(?: one| market)?(?:[, ]+(?:and |for )?(.+))?$/.exec(clean);
        const part=pick?(pick[2]?field(pick[2]):{}):field(clean.replace(/, +/,' '));
        const repeat=/^(?:both|either|that one|not sure|what were the choices|which ones|say that again|repeat the options)$/.test(clean);
        if(repeat||part||pick){
          if(!(stamp>=pending.at&&stamp<pending.until))return {text:'That reading expired. Please name the market and topic together.'};
          if(repeat||!part||pick&&(part.market||!part.intent&&pick[2]))return ask(pending);
          const row={...pending,...part};
          if(pick)row.market=pending.pair[/^(?:first|former)$/.test(pick[1])?0:1];
          return finish(row);
        }
      }
      const forms=[
        ['price',/^(?:where is (.+?) (?:at|sitting|trading)|what is (.+?) (?:going for|trading at|priced at)|how much is (.+?) worth)$/],
        ['trend',/^(?:which way is (.+?) (?:going|headed|heading|moving)|is (.+?) (?:going |trending |heading )?up or down)$/],
        ['why',/^(?:what is (?:moving|driving|pushing) (.+?)|what is behind the move (?:in|on) (.+?))$/],
        ['range',/^(?:what is (.+?)(?:'s)? (?:high and low|high low range)|how wide is (.+?)(?:'s)? range)$/],
        ['levels',/^(?:where are (?:the )?(?:key levels|support and resistance) (?:on|for) (.+?))$/],
        ['news',/^(?:anything new (?:on|for|about) (.+?)|any updates (?:on|for) (.+?))$/],
        [null,/^(?:how is (.+?) (?:doing|looking|shaping up|getting on)|what is (.+?) doing|how does (.+?) look)$/]
      ];
      for(const [intent,re] of forms){
        const m=re.exec(text);
        if(!m)continue;
        const name=m.slice(1).find(Boolean).replace(/^its$/,'it');
        const named=correctionField(name);
        if(named?.market&&!named.intent)return finish({market:named.market,intent,at:stamp,until:stamp+120000});
        if(!/^(?:it|that one|this one|the other one|the first one|the second one|the former|the latter)$/.test(name))return null;
        if(!fresh()||last.kind!=='read'||!last.pair?.length||last.choice||last.options||last.references||last.repair||last.dual)return null;
        const entries=last.pair;
        const relative=name.startsWith('the ');
        const pair=entries.map(x=>x.market);
        const index=name==='the other one'?pair.findIndex(k=>k!==last.market):/first|former/.test(name)?0:1;
        const market=relative?pair[index]:last.intent==='versus'?null:last.market;
        const refs=entries.filter(x=>x.market===market||!market||!intent&&entries.length===2);
        const until=Math.min(stamp+120000,...refs.map(x=>x.at+300000));
        if(!refs.length||refs.some(x=>stamp<x.at)||!(stamp<until))return {text:'Which market did you mean? Please name it again.'};
        return finish({market,intent,pair:pair.length===2?pair:null,at:stamp,until});
      }
      return null;
    }
    // Match whole phrases without building a regular expression from speech.
    function replayTopic(text){
      return ' '+text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim()
        .replace(/\brelative strength index\b/g,'rsi')
        .replace(/\baverage true range\b/g,'atr')
        .replace(/\bexponential moving average\b/g,'ema')
        .replace(/\bsimple moving average\b/g,'sma')
        .replace(/\b(?:stoploss|sl)\b/g,'stop loss')
        .replace(/\btp\b/g,'take profit')
        .replace(/\brisks\b/g,'risk')+' ';
    }
    // These are explanations, never trading signals. Look up only concepts
    // actually mentioned in the selected line, in the order they occur.
    const studyTerms=[
      ['EMA|exponential moving average','Exponential moving average. Recent prices carry more weight.','Check the period and candle interval. A rising average can lag a reversal.'],
      ['SMA|simple moving average','Simple moving average. Each price in the window has equal weight.','Check the window length. The line can move when an old price drops out.'],
      ['RSI|relative strength index','Relative strength index. It compares recent gains and losses on a scale from zero to one hundred.','Check the period and timeframe. An extreme reading alone cannot establish a reversal.'],
      ['ATR|average true range','Average true range. It measures movement size, including gaps.','Check the units and period. A larger range tells you nothing about direction.'],
      ['VWAP|volume weighted average price','Volume-weighted average price. Prices with more traded volume have more influence.','Check when accumulation starts and which volume feed was used. Changing the anchor changes the average.'],
      ['MACD|moving average convergence divergence','Moving average convergence divergence. It compares faster and slower moving averages.','Distinguish the MACD line from its signal line and histogram. A crossover can reverse before the candle closes.'],
      ['Bollinger bands','Bands around a moving average, usually based on standard deviation.','Check the period and band width. Touching a band does not establish a reversal.'],
      ['Fibonacci retracement|fib retracement','A set of percentage levels measured between two swing points.','Check both anchor points and their order. A level alone cannot establish support or resistance.'],
      ['OHLC','Open, high, low and close for a candle.','Those four prices do not show whether the high or low came first.'],
      ['UTC|coordinated universal time','Coordinated Universal Time. This timestamp uses a common reference clock.','Check whether the timestamp labels the start or end of the candle before comparing intervals.'],
      ['breakout|breakouts','A move beyond a range boundary. A wick can cross it before the candle closes.','Compare the closing price with the boundary. Look for the timeframe and whether the candle was complete.'],
      ['reentry|re entry','A move back inside a range.','Check whether the candle closed back inside or only touched the boundary.'],
      ['wick|wicks','The part of a candle beyond the opening and closing prices.','A wick shows an extreme reached during that interval. It cannot show how long price stayed there.'],
      ['closed candle|closed candles|candle close','A completed interval has a final closing price. A forming candle can still change.','Check the timeframe and end time. A lower interval can close while a higher one is still forming.'],
      ['protected level|protected high|protected low','A swing level used to check whether the recorded structure still holds.','Check which timeframe owns the level. A lower-timeframe crossing can precede its own closing test.'],
      ['break of structure|BOS','A move beyond a prior structural swing under the selected chart rules.','Check which swing was used and whether the rule requires a close beyond it.'],
      ['change of character|CHoCH','A break against the previously identified structure.','Check the previous direction and swing. One opposing break cannot establish a lasting reversal.'],
      ['supply zone|supply zones','A price area associated with a previous move down.','Check the recorded bounds and latest close. A past reaction cannot prove sellers remain there.'],
      ['demand zone|demand zones','A price area associated with a previous move up.','Check the recorded bounds and latest close. A past reaction cannot prove buyers remain there.'],
      ['support','An area where prior declines met buying interest.','Check the original reactions and later closes below the area. A past bounce cannot guarantee another.'],
      ['resistance','An area where prior advances met selling interest.','Check the original reactions and later closes above the area. The level may no longer hold.'],
      ['zone contact|zone visit','A candle range overlaps the marked price area.','Check the contact time against the break time. One shared candle cannot prove which occurred first.'],
      ['reference close|reference price','The price used as the common point of comparison.','Check its timeframe and timestamp. A recent price alone cannot supply a full structure history.'],
      ['delayed feed|delayed candles|delayed close','The latest available candle is older than expected.','Check its close time and market hours. A session break and missing data can look alike.'],
      ['inconclusive','There was not enough evidence for a definite result.','Identify the missing check. An unknown result is different from a failed check.']
    ].map(([aliases,meaning,check])=>{
      const names=aliases.split('|');
      return {name:names[0],names:names.map(x=>x.toLowerCase()),pattern:new RegExp('\\b(?:'+aliases+')\\b','i'),meaning,check};
    });
    const studyText=s=>s.replace(/[-‑–]/g,' ').replace(/\s+/g,' ');
    function studyIn(row){
      const line=studyText(row);
      return studyTerms.map(term=>({term,at:line.search(term.pattern)})).filter(x=>x.at>=0).sort((a,b)=>a.at-b.at).map(x=>x.term);
    }
    // Keep figures in their original clauses. A shared list, a conditional,
    // or a missing value cannot safely be split into named indicator values.
    function figureClips(row,term){
      const ambiguous=()=>[{text:row,ambiguous:true}];
      if(/\b(?:if|unless|would|could|might|either|neither|respectively|not|never|no|without|hypothetical|scenario|unconfirmed|estimated|preview|projected|forecast|possibly|unverified)\b|n['’]t\b/i.test(row))return ambiguous();
      const pieces=row.split(/(?:[;•|]|,\s+|\s(?:and|but|while|whereas|versus|vs\.?)\s+)/i).map(s=>s.trim()).filter(Boolean);
      const clips=[];
      for(const text of pieces){
        const concepts=studyIn(text);
        if(concepts.length!==1)return ambiguous();
        const normalized=text.replace(/[-‑–]/g,' '),hit=concepts[0].pattern.exec(normalized);
        if(!hit)return ambiguous();
        const tail=text.slice(hit.index+hit[0].length);
        if(concepts[0].pattern.test(studyText(tail)))return ambiguous();
        if(!/\d/.test(tail)){
          if(pieces.length>1)return ambiguous();
          return [{text,missing:true}];
        }
        // A bare "EMA 20" is often a setting. Only separate the setting
        // from the quoted reading when the wording marks both explicitly.
        let roles='';
        if(['RSI','ATR','SMA','EMA'].includes(term.name)){
          const syntax=/^(?:\s*\((\d{1,4})\)|\s+(\d{1,4}))\s*(?:(?:was|is|reads?|at|stood at)\s+|[:=]\s*)([+−-]?(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?%?)[.!?]?$/i.exec(tail);
          if(syntax)roles='Period '+(syntax[1]||syntax[2])+'. Reported figure '+syntax[3]+'.';
          else if(/^\s*\(?\d{1,4}\)?[.!?]?$/.test(tail))roles='That number may be a period. No separate reading is stated.';
        }
        if(concepts[0]===term)clips.push({text,roles});
      }
      return clips.length?clips:ambiguous();
    }
    function studyQuestion(q,active){
      const figures=/^(?:(?:read|show|repeat|isolate)(?: me)? (?:the )?([a-z -]+?) (?:figure|numbers?|values?|reading|figures)|what (?:was|is) (?:the )?([a-z -]+?) (?:value|reading))(?: (here|in (?:that|this) part|in (?:the|your) (?:last )?(?:answer|reply)))?$/.exec(q);
      if(figures&&(active||figures[3])){
        const term=studyTerms.find(t=>t.names.includes(studyText(figures[1]||figures[2])));
        if(term)return {term,figure:'selected',local:!!figures[3]?.endsWith('part'),follow:!figures[3]};
      }
      const named=/^(?:what does (?:the )?([a-z -]+?) mean|(?:what is|explain|define) (?:the )?([a-z -]+?)) (here|in (?:this|that) part|in (?:your|the) (?:last )?(?:answer|reply))$/.exec(q);
      if(named){
        const term=studyTerms.find(t=>t.names.includes(studyText(named[1]||named[2])));
        return term?{term,local:named[3].endsWith('part')}:null;
      }
      if(!active)return null;
      const navigate=/^(?:(?:show|read|repeat)(?: me)? (?:the )?)?(first|last|next|previous|same) (?:figure|value|mention|reading) for (?:that|this|the same) (?:term|indicator)$/.exec(q)||
        /^(?:(?:show|read|repeat)(?: me)? (?:the )?)?(first|last|next|previous|same) figure$/.exec(q);
      if(navigate)return {figure:navigate[1]};
      if(/^(?:show (?:the )?figures for that term|what (?:was|is) (?:that|its) (?:number|value|reading)|which (?:one|number) (?:is|was) the (?:period|reading)|separate the numbers|just (?:that|its) (?:number|value))$/.test(q))return {figure:'selected'};
      if(/^(?:what about the other (?:one|figure|indicator)|show (?:me )?the other (?:figure|indicator))$/.test(q))return {figure:'other'};
      const move=/^(?:(?:explain|define|show) (?:the )?)?(first|second|third|last|next|previous|same) term$/.exec(q);
      if(move)return {move:move[1]};
      if(/^(?:what (?:should i check|does that tell me|does that mean for this part)|why does (?:that|it) matter|what (?:can't|doesn't|does not) (?:it|that) (?:show|prove|tell me)|how do i check that)$/.test(q))return {check:true};
      if(/^(?:where did you (?:mention|say) (?:it|that)|show (?:the )?(?:original sentence|source sentence)|what evidence did you use for that)$/.test(q))return {source:true};
      if(q==='which numbers go with that')return {figure:'selected',quote:true};
      if(/^(?:compare (?:those|the) two terms|how are those terms different)$/.test(q))return {compare:true};
      if(/^(?:list (?:the )?terms|what other terms are there|which terms are in (?:that|this) part)$/.test(q))return {list:true};
      const term=studyTerms.find(t=>t.names.includes(studyText(q.replace(/^(?:explain|define|what about) (?:the )?/,''))));
      return term?{term,local:true,follow:true}:null;
    }
    // Only the last displayed, speakable reply can start a replay. Keep the
    // original wording and numeric qualifiers together. No replay creates an ask.
    function replayParts(raw,bare,answer,allowed){
      if(typeof raw!=='string'||raw.length>160||/[\r\n]/.test(raw))return null;
      const q=bare.replace(/^(?:(?:can|could|would) you )?(?:please )?/,'');
      const slow=/^(?:(?:say|repeat|read|tell me) (?:it|that|the (?:last )?(?:reply|answer)|that part)(?: again)? (?:a (?:bit|little) )?(?:slower|more slowly|slowly)(?: again)?|(?:slow down and )?(?:say|repeat|read) (?:that|it) (?:one (?:part|sentence) at a time|in (?:short|small) (?:parts|chunks))|slow down and (?:say|read|repeat) (?:that|it)(?: again)?)$/.test(q);
      const pick=/^(?:(?:say|read|repeat|show|go to)(?: me)? )?(?:the )?(?:(first|second|third|fourth|fifth|last|previous|next|same|current) (?:part|sentence)|(?:part|sentence) (?:number )?([1-9]\d?))(?: of (?:your|the) (?:last )?(?:answer|reply))?(?: again)?(?: (slowly|more slowly|at normal speed))?$/.exec(q);
      const clarify=/^(?:clarify (?:that|this) part|explain (?:that|this) part|what do you mean by (?:that|this) part|say that part in plain english)$/.test(q);
      const study=studyQuestion(q,answerParts?.lesson);
      const full=/^(?:go back to|read|repeat|show)(?: me)? (?:the |your )?(?:full|original|whole) (?:answer|reply)(?: again)?$/.test(q);
      const status=/^(?:which part (?:was|is) that|how many parts (?:are (?:there|left)|remain)|where are we in the answer)$/.test(q);
      const stop=/^(?:stop|forget|end|cancel) (?:the |this )?(?:answer replay|step by step replay)$/.test(q);
      const repeat=answerParts&&/^(?:repeat(?: that| it| that part)?|say (?:that|it|that part) again|pardon|come again)$/.test(q);
      const topic=/^(?:say|read|repeat|show|find|go to)(?: me)? (?:the )?(?:(first|last) )?(?:part|sentence|bit) (?:about|on|mentioning) (?:the )?(.+?)(?: again)?(?: (slowly|more slowly|at normal speed))?$/.exec(q);
      const matchNav=/^(?:(?:read|repeat|go to) (?:the )?)?(?:(next|previous|first|last) match|match (?:number )?([1-9]\d?)|how many matches(?: are there)?)$/.exec(q);
      // "Next match" also belongs to the library finder outside an active search.
      if(matchNav&&!answerParts?.matches)return null;
      if(!slow&&!pick&&!clarify&&!full&&!status&&!stop&&!repeat&&!topic&&!matchNav&&!study)return null;
      const source=typeof answer==='string'?answer.trim():'',at=now();
      if(!allowed){answerParts=null;return {text:'There is no spoken reply available to replay.'};}
      let state=answerParts;
      if(state&&(state.turn!==turn-1||source!==state.output)){
        answerParts=state=null;
      }
      if(stop){answerParts=null;return {text:'I’ve stopped the answer replay.'};}
      if(state&&(!(at>=state.at)||at-state.at>=120000)){
        answerParts=null;
        return {text:'That replay has expired. Ask for a fresh answer.'};
      }
      if(!state){
        if(status||repeat||matchNav||study&&(!study.term||study.follow)||pick&&/^(?:next|previous|same|current)$/.test(pick[1]))return null;
        if(!source||source.length>5000||/[\u202a-\u202e\u2066-\u2069]/.test(source))return {text:NOTHING};
        const rows=[];
        for(const line of source.split(/\r?\n/)){
          const text=line.trim();if(!text)continue;
          let start=0;
          for(const split of text.matchAll(/[.!?]+[”’"]?\s+(?=[A-Z\d“"])/g)){
            const end=split.index+split[0].length,piece=text.slice(start,end).trim();
            if(/^\d+\.$/.test(piece)||/(?:^|\s)(?:[a-z]|e\.g|i\.e|u\.s|mr|mrs|ms|dr|vs|no)\.$/i.test(piece))continue;
            rows.push(piece);start=end;
          }
          if(start<text.length)rows.push(text.slice(start));
        }
        if(!rows.length)return {text:NOTHING};
        state={at,source,rows,index:0,slow:false};
      }
      const {rows,index}=state;
      const send=(text,slower=false)=>{
        answerParts={...state,output:text,turn};
        if(fresh()&&last.kind==='read')hold();
        return {text,replay:true,...(slower?{slow:true}:{})};
      };
      if(status)return send('Part '+(index+1)+' of '+rows.length+'. '+(rows.length-index-1)+' left.');
      if(full){state.slow=false;state.index=0;state.matches=state.lesson=null;return send(state.source);}
      if(topic||matchNav){
        if(topic){
          state.matches=state.lesson=null;
          const subject=topic[2];
          if(subject.length>64||subject.split(' ').length>8||!/\p{L}/u.test(subject)
            ||/[^\p{L}\p{N} '’-]/u.test(subject)||/\b(?:or|then|also|and (?:open|delete|buy|sell|remove|execute|send|run|place|change|close|draw))\b/.test(subject))
            return send('Which single topic should I look for in my answer?');
          const needle=replayTopic(subject);
          const hits=[];
          rows.forEach((row,i)=>{if(replayTopic(row).includes(needle))hits.push(i);});
          if(!hits.length)return send('I couldn’t find that phrase in this answer. Try a shorter phrase.');
          state.matches=hits;
          if(topic[3])state.slow=topic[3]!=='at normal speed';
        }
        const hits=state.matches,total=hits.length;
        const current=hits.indexOf(index);
        const selection=topic?.[1]||matchNav?.[1];
        if(matchNav&&!selection&&!matchNav[2])return send('Match '+(current+1)+' of '+total+'.');
        const pos=selection==='next'?current+1:selection==='previous'?current-1:
          selection==='last'?total-1:matchNav?.[2]?Number(matchNav[2])-1:0;
        if(pos<0||pos>=total)return send('I found '+total+(total===1?' match.':' matches.')+' Still on match '+(current+1)+'.');
        const preserve=state.lesson&&studyIn(rows[index])[state.lesson.pos];
        state.index=hits[pos];state.lesson=null;
        if(preserve){
          const n=studyIn(rows[state.index]).indexOf(preserve);
          if(n>=0)state.lesson={pos:n};
        }
        const prefix=total>1?'Match '+(pos+1)+' of '+total+'. ':'';
        return send(prefix+'Part '+(state.index+1)+' of '+rows.length+'. '+rows[state.index],state.slow);
      }
      if(clarify||study){
        const tell=text=>send(text,state.slow);
        let terms=studyIn(rows[index]);
        if(study?.term&&study.local&&!terms.includes(study.term)){
          if(!terms.length)return tell('I couldn’t find a supported chart term in part '+(index+1)+'. Try another part.');
          state.lesson??={pos:0};
          return tell('That term isn’t in part '+(index+1)+'. Say “list the terms” to see what I can explain here.');
        }
        if(study?.term&&!study.local){
          const hits=[];
          rows.forEach((row,i)=>{if(study.term.pattern.test(studyText(row)))hits.push(i);});
          if(!hits.length)return tell('I didn’t mention '+study.term.name+' in this reply. I can explain only what was recorded here.');
          state.index=hits.includes(index)?index:hits[0];state.matches=hits;
          terms=studyIn(rows[state.index]);
        }
        if(!terms.length)return tell('I couldn’t find a supported chart term in part '+(index+1)+'. Try another part.');
        const label='Part '+(state.index+1)+' • ';
        const names=terms.map(t=>t.name).join(', ');
        const current=state.lesson?.pos??0;
        if(study?.figure==='other'&&terms.length!==2)return tell('Choose one term from '+names+'.');
        const pos=clarify?current:study.term?terms.indexOf(study.term):study.figure==='other'?1-current:
          ({first:0,second:1,third:2,last:terms.length-1,next:current+1,previous:current-1})[study.move]??current;
        if(!terms[pos])return tell('Still on '+terms[current].name+'. This part mentions '+names+'.');
        const term=terms[pos];
        const previousClip=state.lesson?.term===term&&state.lesson?.part===state.index?state.lesson.clip:undefined;
        state.lesson={pos,term,part:state.index,clip:previousClip};
        if(study?.figure){
          const excerpts=[],hits=[];
          rows.forEach((row,part)=>{
            if(!term.pattern.test(studyText(row)))return;
            hits.push(part);
            for(const clip of figureClips(row,term))excerpts.push({...clip,part});
          });
          const from=previousClip??excerpts.findIndex(c=>c.part===state.index);
          const target=({first:0,last:excerpts.length-1,next:from+1,previous:from-1})[study.figure]??from;
          const clip=excerpts[target];
          if(!clip)return tell('No further '+term.name+' mention in that direction. Still on mention '+(from+1)+' of '+excerpts.length+'.');
          state.index=clip.part;state.matches=hits;
          state.lesson={pos:studyIn(rows[clip.part]).indexOf(term),term,part:clip.part,clip:target};
          const head=term.name+' • part '+(clip.part+1)+(excerpts.length>1?' • mention '+(target+1)+' of '+excerpts.length:'')+'. ';
          return tell(head+(clip.ambiguous?'I can’t safely separate the figures here. ':clip.missing?'No figure follows this term. ':'')+
            '“'+clip.text+'”'+(clip.roles?' '+clip.roles:'')+
            (study.quote&&clip.text!==rows[clip.part]?' Original sentence • '+rows[clip.part]:'')+
            (target+1<excerpts.length?' Say “next figure”.':''));
        }
        if(study?.source)return tell(label+rows[state.index]);
        if(study?.list)return tell(label+names+'. Selected '+term.name+'.');
        if(study?.check)return tell(term.name+' • '+term.check);
        if(study?.compare)return tell(terms.length===2?terms.map(t=>t.name+' • '+t.meaning).join(' '):'This part mentions '+names+'. Choose one term to explore.');
        const picked=clarify?[term,...terms.filter(t=>t!==term)].slice(0,3):[term];
        return tell(label+picked.map(t=>t.name+' • '+t.meaning).join(' ')+
          (study?.term&&!study.local&&state.matches.length>1?' Mentioned in '+state.matches.length+' parts. Say “next match”.':
            terms.length>1?' Say “next term” or “list the terms”.':' Ask “why does that matter?” or “show the original sentence”.'));
      }
      const i=!pick?index:pick[2]?Number(pick[2])-1:({first:0,second:1,third:2,fourth:3,fifth:4,last:rows.length-1,
        previous:index-1,next:index+1,same:index,current:index})[pick[1]];
      if(!rows[i])return send('There are '+rows.length+' parts. I’m still on part '+(index+1)+'.');
      if(pick)state.matches=state.lesson=null;
      state.index=i;
      state.slow=slow||(!pick?.[3]?state.slow:pick[3]!=='at normal speed');
      return send((rows.length>1?'Part '+(i+1)+' of '+rows.length+'. ':'')+rows[i],state.slow);
    }
    function rewrite(raw,answer,{replayAllowed=true}={}){
      if(!replayAllowed){answerParts=list=null;answer='';}
      const q=flat(raw),bare=q.replace(/[,]? please$/,'');let m;
      // these cannot wait behind a command or a desk reading
      if(RISK[0][0].test(q)){spoke={turn,why:WHY};return {text:RISK[0][2]};}
      if(!/^(?:what(?:'s| is| does)|define|explain|how does)\b/.test(q)&&RISK[1][0].test(q)){spoke={turn,why:WHY};return {text:RISK[1][2]};}
      if(/^(?:my (?:friend|mate|brother|sister|dad|mum|mom|wife|husband|boss|colleague)|a friend|someone|he|she|they) (?:said|says|told me|thinks|reckons)\b/.test(q)
        ||/^(?:the )?(?:first|second|third|last) time (?:i|we)\b/.test(q)
        ||/^(?:(?:short|long)(?:ing)? (?:selling|squeeze|position)s?\b.*\b(?:explained|explain|meaning)|(?:explain|what is|what's) (?:a )?(?:short|long) (?:selling|position|squeeze))\b/.test(q))return {pass:true};
      const alert=alertish(q)||createsAlert(q);
      const alertEdit=fresh()&&last.kind==='do'&&createsAlert(last.q)&&/^(?:no|wait|sorry|actually|make|change|i mean|i meant|same|and|what about|how about)\b/.test(q);
      if(WITHDRAWN.test(q)&&(alert||alertEdit||ACTION.test(q)||FRAME.test(q)))
        return {text:'I have not acted on that request. Please repeat it if you want to go ahead.'};
      if((alert||alertEdit)&&APPROVAL.test(q))return {text:'I have not set or approved anything. Please say the alert request separately.'};
      if(alert&&REFUSAL.test(q))return {text:'I have not changed any alerts. Say the full request if you want to set one.'};
      if((alert||alertEdit)&&competingMarkets(q))
        return {text:'Which market did you mean? Please repeat the alert with one market and its exact price. I have changed nothing.'};
      const unclear=unclearField(q,alert||alertEdit);
      if(unclear)return {text:'What exact '+unclear+' did you mean? Please repeat the full request. I have changed nothing.'};
      const interruption=draftInterruption(bare.replace(/？$/,''),raw);
      if(interruption)return interruption;
      const staged=stagedReading(bare.replace(/？$/,''),raw);
      if(staged)return staged;
      const switched=readingSwitch(bare,raw);
      if(switched)return switched;
      const priceMemory=previousPrices(bare,answer);
      if(priceMemory)return priceMemory;
      const interrupted=interruptedReading(bare);
      if(interrupted)return interrupted;
      const pattern=readingSequence(bare,raw);
      if(pattern)return pattern;
      const compared=readingCoverage(bare,raw);
      if(compared)return compared;
      const chronological=readingTimeline(bare);
      if(chronological)return chronological;
      const informal=casualReading(bare);
      if(informal)return informal;
      if(last?.choice?.turn===turn-1&&last.choice.other){
        const pendingPair=pairFollowup(bare);
        if(pendingPair)return pendingPair;
      }
      const repaired=spokenReadingRepair(bare);
      if(repaired)return repaired;
      const alternatives=correctionOptions(bare,raw);
      if(alternatives)return alternatives;
      const replay=replayParts(raw,bare,answer,replayAllowed);
      if(replay)return replay;
      const reference=readingReference(bare,raw);
      if(reference)return reference;
      const pair=pairFollowup(bare);
      if(pair)return pair;
      const recap=recentReadings(bare);
      if(recap)return recap;
      const selected=listFollow(bare,answer);
      if(selected)return {text:selected};
      // asking to hear it again never runs anything again
      if(/^(?:(?:can you )?(?:say|read|tell me) (?:that|it) again|repeat(?: that| it| the (?:last )?answer)?|pardon|come again|what did you (?:just )?say)$/.test(bare))
        return say(String(answer||'').trim()||NOTHING);
      if(/^(?:again|(?:do (?:it|that)|same) again|once more|(?:check|run|do) (?:it |that )?again|refresh(?: it| that)?)$/.test(bare)){
        if(fresh()&&last.kind==='read'){hold();return {ask:last.q,note:'Read again now: “'+last.q+'”.'};}
        if(fresh()&&last.kind==='other'&&last.market)return shown(PHRASE.price(called(last.market)));
        if(fresh()&&last.kind==='do'&&!once(last.q))return null;
        return say('I did not run anything again. Say the whole request once more if you want it done a second time.');
      }
      if(m=/^(?:(?:nah|no|oh|ok(?:ay)?|and|so|can we|can you) )*(?:(?:go|get|going) (?:back|bak) to|back to|return to|what (?:were|was) (?:we|i) saying about) (.+)$/.exec(q)){
        const n=onlyMarket(m[1]);
        const t=n?[...topics].reverse().find(t=>t.market===n.key):/^(?:that|what (?:we|i) (?:was|were) (?:talking about|saying|doing)|the (?:last|previous|other) (?:thing|one|question))$/.test(m[1])?topics.at(-2):null;
        return t?{ask:t.q,note:'Back to “'+t.q+'”, read again now.'}:null;
      }
      if(!fresh())return null;
      const corrected=readingCorrection(bare);
      if(corrected)return corrected;
      // taking back a reminder or an alert is said, never done or claimed here
      if(last.kind==='do'&&/^(?:(?:no|oh|actually|wait|sorry)[,.]? )*(?:cancel|scrap|delete|remove|forget|drop) (?:that|it|that one)(?: please)?$/.test(q)){
        const alarm=alertish(last.q),remind=/\bremind(?:er)?\b/i.test(last.q),name=last.market&&called(last.market);
        if(alarm||remind)return say('I have not cancelled it, so it is still set. '+(remind?'To cancel it, say “cancel reminder” and pick its number, or “cancel all reminders”.'
          :name?'To cancel it, say “cancel alerts on '+name+'”. That removes every '+name+' alert.':'To cancel it, say “cancel my alerts”.'));
      }
      // “why?” after the why answer asks what it rests on; “why though” asks for the why itself again
      if(last.market&&(/^(?:why|but why|why is that|how come)$/.test(q)&&['price','past','range'].includes(last.intent)||/^(?:but )?why (?:though|tho)$/.test(q)&&['price','past','range','why'].includes(last.intent)))
        return shown(PHRASE.why(called(last.market)));
      if(last.market){
        if(m=/^(?:and |what about |how about )?(?:the )?(price|levels|trend|news|headlines)$/.exec(bare))
          return shown(PHRASE[m[1]==='headlines'?'heads':m[1]](called(last.market)));
        // the market just spoken of fills “it”, only when the sentence names none and the reading is shown
        if(createsAlert(q)&&PRICE.test(q)&&!namedIn(q)&&/\b(?:it|the price|price)\b/.test(q)&&(last.kind!=='do'||createsAlert(last.q)))
          return shown(q.replace(/\b(?:the price|price|it)\b/,called(last.market)));
      }
      if(last.kind==='read'&&(m=/^(?:and |what about |how about )(?:on )?(?:the )?(.+)$/.exec(bare))&&FRAME.exec(m[1])?.[0]===m[1])
        return shown(FRAME.test(last.q)?last.q.replace(FRAME,m[1]):last.q+' '+m[1]);
      // a correction never changes an alert by itself
      if(last.kind==='do'&&alertish(last.q)&&(m=/^(?:no[,.]? )?(?:sorry[,.]? )?(?:(?:actually|i meant|i mean|make (?:it|that)|change (?:it|that) to|not [\d.,]+) )+\$?(\d[\d.,]*k?)(?: instead)?$/.exec(bare))){
        if(unclearPrice(m[1]))return say('I have not changed anything. Please give one exact alert price.');
        const old=PRICE.exec(last.q)?.[0].replace(/^[^\d]+/,''),name=last.market&&called(last.market);
        return say('I have not changed anything: an alert is never moved without you saying so. The one from “'+last.q+'” is left as it was.'
          +(name&&old?' To move it, say “cancel alerts on '+name+'” (that removes every '+name+' alert), then “set an alert for '+name+' at '+m[1]+'”.':' To move it, remove that alert and set a new one at '+m[1]+'.'));
      }
      const correct=/^(?:(?:wait|no|sorry|actually)[,.]? )*(?:i (?:meant|mean|said)|not that|actually|make (?:that|it)|change (?:it|that) to|no|sorry)[,.]? (?:the )?(.+?)(?: instead| one)?$/.exec(bare)
        ||/^not .+?[,;] (?:i meant )?(.+)$/.exec(bare);
      const same=/^(?:(?:and )?(?:now )?(?:do )?(?:the )?same(?: thing)? (?:for|on|with)|now (?:do (?:it|that) )?(?:for|on)|(?:and )?do (?:it|that) (?:for|on)) +(?:the )?(.+)$/.exec(q)||(last.kind==='do'&&/^(?:and|what about|how about) +(?:on )?(?:the )?(.+)$/.exec(q));
      const part=frameWords((correct||same||[])[1]||'');if(!part)return null;
      // “same for silver at 30” after an alert names everything itself
      const priced=same&&last.kind==='do'&&createsAlert(last.q)&&/^(.+?) at \$?(\d[\d.,]*k?)$/.exec(part),other=priced&&onlyMarket(priced[1]);
      if(other&&unclearPrice(priced[2]))return say('What exact alert price did you mean? I have changed nothing.');
      if(other)return shown('set an alert for '+called(other.key)+' at '+priced[2]);
      const market=onlyMarket(part),frame=FRAME.exec(part)?.[0]===part?part:null,kind=correct&&Object.hasOwn(ASKS,part)&&ASKS[part];
      const before=oneIn(last.q);
      if(!before&&namedIn(last.q))return say('Which market should I change? Please repeat the full request.');
      // Rebuild only a plain chart view. Extra words in either turn (such
      // as an indicator, a refusal or a second interval) cannot carry over.
      if(correct&&before&&last.kind==='do'&&!once(last.q)){
        const prior=frameWords(flat(last.q.replace(before.span,'MARKET')));
        const view=prior.replace(FRAME,'').replace(/\s+/g,' ').trim();
        if(/^(?:(?:can|could|would|will) you )?(?:please )?(?:open|show|load|view|pull up|bring up|switch to) (?:me )?(?:the )?market(?: chart)?(?: on)?(?: please)?$/.test(view)){
          const interval=FRAME.exec(part);
          if(interval){
            const left=part.slice(0,interval.index).trim().replace(/(?:^| )(?:on(?: (?:a|the))?|a|the)$/,'');
            const right=part.slice(interval.index+interval[0].length).trim();
            const target=left?onlyMarket(left):before;
            if(target&&(!right||right==='chart')&&(!frame||!FRAME.test(prior)))
              return shown('open '+called(target.key)+' '+interval[0]);
          }
        }
      }
      if(!market&&!frame&&!kind)return null;
      // the desk already reads "same for silver" after a question
      if(!correct&&last.kind==='read'&&!frame)return null;
      if(kind){if(!last.market)return null;return shown((PHRASE[kind==='headlines'?'heads':kind])(called(last.market)));}
      // Only chart commands can inherit a replacement field. A new approval
      // synonym or another unrecognised action must not become replayable.
      if(last.kind==='do'&&(once(last.q)||!CHART_REQUEST.test(flat(last.q))))return say('I did not repeat the earlier command: running it again could make a second copy or change something else, and nothing from before was taken back. Say the whole command for '+part+'.');
      let ask=null;
      if(market){
        if(last.kind==='do'&&PRICE.test(last.q)&&market.key!==last.market)return say('I did not repeat that: the price in it belonged to the other market. Say it again with a price for '+market.span+'.');
        if(last.kind==='other')ask=/\b(?:price|where|how|at|doing)\b/i.test(last.q)?PHRASE.price(called(market.key)):null;
        else if(before)ask=last.q.replace(before.span,called(market.key));
        else if(last.kind==='read'&&PHRASE[last.intent])ask=PHRASE[last.intent](called(market.key));
        else if(last.kind==='do')ask=last.q.replace(/[?!. ]+$/,'')+' on '+called(market.key);
      }else if(frame&&['do','read'].includes(last.kind)){
        const prior=frameWords(last.q);
        if(FRAME.test(prior)){
          if(FRAME.test(frameWords(prior.replace(FRAME,''))))return say('Which timeframe should I replace? Please repeat the full request.');
          ask=prior.replace(FRAME,frame);
        }
      }
      if(!ask||flat(ask)===flat(last.q))return null;
      return {ask,note:'Read as “'+ask+'”.'+(last.kind==='do'?' Anything the earlier one added is still there.':'')};
    }

    // nothing else took the message: words only
    function reply(raw,ctx={}){
      if(ctx.replayAllowed===false)list=null;
      const q=flat(raw),answer=ctx.replayAllowed===false?'':String(ctx.lastAnswer||'').trim();
      if(!q)return null;
      for(const [re,key,text] of RISK)if(re.test(q)){
        // a question about the words (“what is martingale?”) is not a plan to do it
        if(/^(?:what(?:'s| is| does)|define|explain|how does)\b/.test(q))return null;
        spoke={turn,why:WHY};
        return /\bor (?:i'?m|i am) (?:finished|done(?: for)?|ruined)\b/.test(q)?text+' And if “finished” means more than the money, Samaritans are on 116 123 (UK and Ireland), or your local crisis line.':text;
      }
      if(/^(?:(?:whatever|fine|ok|just|screw it|f it|yolo|come on)[,.]? )+(?:just )?(?:buy|sell|short|long)\b/.test(q))
        return STOP_LINE+' If that came out of frustration, leave it a while. A trade needs a reason, a size and a stop before it needs speed.';
      if(/^(?:yes|yeah|yep|sure|ok|okay|do it|do that|go ahead|go on then|proceed|approve|approved|confirm|confirmed|apply it|sounds good|(?:yes )?(?:please )?do (?:it|that))(?: please)?$/.test(q)){
        if(/\?\s*$/.test(answer))return null;   // it answers a question just asked
        return (/^ok/.test(q)?'Okay. ':'')+'Nothing from me is waiting for approval, so I have not done or approved anything. Tell me what you want in a few words.';
      }
      if(/^(?:(?:delete|remove|clear|cancel|close|place|send|submit|execute|take) (?:it|that|them|those|this|all|everything))(?: please| now)?$/.test(q))
        return 'I can’t tell what “'+q.replace(/ (?:please|now)$/,'')+'” refers to, so nothing was deleted, closed or sent. Name the thing, for example “remove your lines”. Orders stay with your broker.';
      if(/^(?:stop|wait|hold on|hang on|never ?mind|forget (?:it|that|about it)|leave it|not now|skip it|cancel that)$/.test(q))
        return 'Okay, I leave it there. That message started nothing; anything already done stays done.';
      if(/^(?:(?:no[,.]? )?(?:that'?s|that is|this is) (?:not (?:what i (?:asked|meant|said|wanted)|right|it)|wrong)|(?:you'?re|you are|you were|you got (?:it|that)) wrong|you (?:misunderstood|didn'?t (?:understand|listen))(?: me)?|(?:you'?re|you are) (?:useless|not helping)|wrong|not what i asked|this is useless|for (?:fuck|god)'?s sake|ffs|wtf)$/.test(q)){
        spoke={turn,why:'I only had your last words to go on.'};hold();
        return 'Sorry, I missed it.'+(last?' The last request I took up was “'+last.q+'”.':'')+' I have changed nothing just now. Say the market and what you want, for example “gold levels”, or “no, I meant silver”.';
      }
      const bare=q.replace(/[,]? please$/,'').replace(/^(?:can|could) you /,'');
      if(/^(?:(?:say (?:it|that) )?(?:even )?(?:shorter|in short|briefly)(?: still| again)?|(?:even )?shorter than that|make (?:it|that) (?:even )?shorter|shorten (?:it|that)|(?:that'?s )?(?:still )?too long|tl;?dr|sum(?: it| that)? up|summari[sz]e (?:that|it)|(?:just )?(?:give me )?the short version)$/.test(bare)){
        if(!answer)return 'There is no answer to shorten yet.';
        hold();const lines=answer.replace(/^In short: /,'').split('\n').map(x=>x.trim()).filter(Boolean),first=(lines[0].match(/^[\s\S]*?[.!?](?= [A-Z])/)||lines)[0];
        let out=/:$/.test(first)&&lines[1]?first+' '+lines[1].replace(/^• /,''):first;
        // asked again about a short one: cut at a joint in the sentence, never reword it
        if(/^In short: /.test(answer)){
          const cut=[/[,;] /,/ (?:to|because|so that) /].map(re=>out.split(re)[0]).find(x=>x!==out&&x.split(' ').length>=5);
          if(!cut)return 'That is as short as I can make it without losing the meaning: '+out;
          out=cut.replace(/[.,;:]$/,'')+'.';
        }
        return 'In short: '+out;
      }
      if(/^(?:and )?(?:what(?:'s| is) )?(?:the )?price$/.test(bare))return 'Which market’s price? Say for example “gold price”.';
      if(/^what (?:did i (?:just )?(?:ask|say)|was my (?:last )?question)(?: you)?$/.test(q)){hold();return last?'The last request I took up was “'+last.q+'”.':'I have not taken up a request from you in this conversation yet.';}
      if(/^(?:where were we|what were we (?:talking about|doing|saying))$/.test(q)){
        const t=topics.slice(-3).map(t=>'“'+t.q+'”');
        return t.length?'Lately you asked '+t.join(', then ')+'. Say “back to …” with a market and I read it again.':'We had not got onto a market yet in this conversation.';
      }
      if(/^(?:why|but why|why is that|how come|how do you know(?: that)?|where (?:does|did) that come from|what do you mean(?: by that)?|explain that|i don'?t (?:understand|get it))$/.test(q)){
        if(spoke&&spoke.turn===turn-1){spoke.turn=turn;return spoke.why;}
        if(fresh()&&BASIS[last.intent]){hold();return BASIS[last.intent];}
        return null;
      }
      const selected=listFollow(q,answer);
      if(selected)return selected;
      mention(raw);
      return null;
    }
    const ordinals='first second third fourth fifth sixth seventh eighth ninth tenth eleventh twelfth'.split(' ');
    const place='('+ordinals.join('|')+'|last|next to last|next|previous|1st|2nd|3rd|[4-9]th|1[0-2]th|(?:number |no\\.? |#) ?[1-9]\\d?)';
    const nthRow=new RegExp('^(?:(?:and|what about|tell me (?:more )?about|show me|i mean(?:t)?|no[,.]?) )?(?:the )?'+place+'(?: (?:one|line|trade|headline|item))?$');
    const rowAction=new RegExp('^(delete|remove|cancel|close|buy|sell|approve|execute) (?:the )?'+place+'(?: (?:one|alert|trade|line|item))?(?: please)?$');
    const pairRows=new RegExp('^(?:compare|show(?: me)?|read) (?:the )?'+place+'(?: one)? (?:and|with|vs) (?:the )?'+place+'(?: ones?)?$');
    const revisedRow=new RegExp('^(?:(?:no|sorry|actually|wait)[, ]+)?(?:i mean(?:t)? |make that |choose )?(?:the )?'+place+'(?: one)?[,]? (?:not|instead of) (?:the )?'+place+'(?: one)?$');
    const subsetRow=new RegExp('^(?:(?:i mean(?:t)?|show me|what about|and) )?(?:the )?'+place+'(?: one)? (?:of (?:those|these|them)(?: ones)?|(?:filtered )?(?:match|result)|(?:from|in) (?:the )?filtered list)$');
    const pairedMatches=new RegExp('^compare (?:the )?'+place+'(?: one)? (?:and|with|vs) (?:the )?'+place+'(?: ones?)? (?:of (?:those|these|them)|matches|results|from (?:the )?filtered list)$');
    const replaceSide=new RegExp('^(?:replace|change|switch|make) (?:the )?(first|second|left|right)(?: one| item| line)?(?: (?:of|in) (?:the |this )?pair)?(?: with| to)? (?:the )?'+place+'(?: (match|result|line|item|one))?(?: (?:in|from) (?:the )?original list)?(?: instead)?$');
    const keepSide=new RegExp('^keep (?:the )?(first|second|left|right)(?: one)?,? (?:and )?(?:compare (?:it|that) (?:with|to)|use|try) (?:the )?'+place+'(?: (match|result|line|item|one))?(?: instead)?$');
    const replaceOriginal=new RegExp('^(?:replace|swap out) (?:original )?(?:line |item )?'+place+' (?:with|for) (?:original )?(?:line |item )?'+place+'$');
    function comparisonEdit(q){
      const selected=pairedMatches.exec(q);
      if(selected)return {op:'matches',selected};
      const read=/^(?:what if (?:we|i)|(?:could|can|would) (?:you|we)) /.test(q);
      const body=q.replace(/^(?:what if (?:we|i)|(?:could|can|would) (?:you|we)) /,'').replace(/^replaced /,'replace ').replace(/^changed /,'change ').replace(/^kept /,'keep ');
      if(!read&&body!==q)return null;
      const explicit=replaceOriginal.exec(body);
      // "replace the first with the third" uses the current comparison
      // order. "replace line #3" checks the original displayed identifier.
      if(explicit&&/^(?:replace|swap out) (?:original |line |item |number |#|no\.? )/.test(body))return {op:'source',explicit,read};
      const side=replaceSide.exec(body),keep=keepSide.exec(body);
      if(side||keep)return {op:'edit',side:side||keep,keep:!!keep,read};
      if(/^(?:swap|reverse) (?:the |this )?(?:pair|two lines|list comparison|comparison order)$/.test(body))return {op:'swap',read};
      if(/^(?:undo|redo) (?:the |my )?(?:last )?(?:pair|list comparison) (?:change|correction|edit)$/.test(body))
        return {op:body.startsWith('undo')?'undo':'redo',read};
      if(/^(?:show|repeat|read) (?:me )?(?:the |this )?(?:current pair|list comparison|two compared lines)$/.test(body))return {op:'show'};
      if(/^(?:which (?:lines|items) (?:did (?:we|you) compare|are we comparing)|where did (?:those|these) two come from)$/.test(body))return {op:'origin'};
      if(/^(?:what changed in (?:the |this )?(?:pair|list comparison)|which (?:line|item) did (?:we|you) replace)$/.test(body))return {op:'diff'};
      const pick=/^(?:show me|read|what about) (?:the )?(first|second|left|right)(?: one| line| item)? (?:of|in) (?:the |this )?pair$/.exec(body);
      if(pick)return {op:'pick',slot:pick[1]};
      return null;
    }
    const rowBenchmark=new RegExp('^(?:compare|check) (?:both|the pair|these two|those two) (?:with|against|versus|to) (?:the )?(?:original )?(?:line |item )?'+place+'(?: line| item)?$');
    function moversQuestion(q){
      const ref=rowBenchmark.exec(q);
      if(ref)return {mode:'reference',ref:ref[1]};
      if(/^(?:how far apart (?:are|were) (?:they|these two|those two)|(?:explain|break down|show me|how did you (?:calculate|get)) (?:the |that |their )?(?:gap|difference|spread)(?: between (?:them|those two))?|what(?:'s| is) (?:the |their )?gap in (?:basis|percentage) points)$/.test(q))return {mode:'gap'};
      if(/^(?:which (?:of the two|of these two|of those two|one) (?:had the higher return|was higher|did better)|which move was higher)$/.test(q))return {mode:'higher'};
      if(/^(?:which (?:of the two|of these two|of those two|one) (?:moved (?:more|further)|had the (?:larger|bigger) move)(?: in absolute terms)?|compare (?:their|the) absolute moves)$/.test(q))return {mode:'magnitude'};
      if(/^(?:did (?:they|both|these two) move (?:in )?(?:the same|opposite) directions?|compare their directions)$/.test(q))return {mode:'direction'};
      const rank=/^(?:where (?:do|did) (?:they|these two|those two) rank|rank (?:both|the pair|these two|those two))(?: (?:on|in|against) (?:the )?(original list|full list|filtered list|matches|rest))?(?: by (absolute move|magnitude|signed move|return))?$/.exec(q);
      if(rank)return {mode:'rank',filtered:/filtered|matches/.test(rank[1]),absolute:/absolute|magnitude/.test(rank[2])};
      const nearby=/^(?:which|what) (?:other )?(?:market|line|move) (?:was|is) (closest|nearest|furthest|farthest) (?:to|from) (?:the )?(first|second|left|right)(?: one| item| move| line)?(?: in (?:the |this )?pair)?$/.exec(q);
      if(nearby)return {mode:'near',far:/^f/.test(nearby[1]),slot:/first|left/.test(nearby[2])?0:1};
      const between=/^(?:which|what) (?:other )?(?:markets|moves|lines) (?:are|were|fell|sit|sat) (between them|between those two|above both|below both)$/.exec(q);
      if(between)return {mode:'outside',where:between[1]};
      if(/^(?:did (?:the |their )?gap (?:change|widen|narrow)|how (?:did|has) (?:the |their )?gap change[d]?|compare (?:this|the current) gap (?:to|with) the previous (?:one|gap))$/.test(q))return {mode:'history'};
      return null;
    }
    // All arithmetic uses integer hundredths of a percentage point from the
    // displayed rows. Never mix these readings with a fresh quote.
    function moversReply(query,pair,values,lineAt,index,send){
      if(!values)return send('I need a Biggest movers list with one signed daily percentage for every market. I kept the pair.');
      const [a,b]=pair.ids,x=values[a],y=values[b],gap=Math.abs(x-y);
      const all=values.map((_,i)=>i),others=all.filter(i=>i!==a&&i!==b);
      const points=n=>(n/100).toFixed(2)+' percentage point'+(n===100?'':'s');
      const basis='I used the displayed daily percentages only. One basis point is 0.01 percentage points. No quotes were refreshed.';
      const reply=(s,why='')=>send(s,(why?why+' ':'')+basis);
      const name=i=>lineAt(i).replace(/ [+\u2212-]\d+\.\d{2}%$/,'');
      const label=i=>name(i)+' (line '+(i+1)+')';
      const list=ids=>ids.slice(0,8).map(lineAt).join(', ')+(ids.length>8?' and '+(ids.length-8)+' more':'');
      const delta=(u,v)=>u===v?'equal at the displayed precision':points(Math.abs(u-v))+(u>v?' above':' below');
      if(query.mode==='gap')return reply(lineAt(a)+' and '+lineAt(b)+' differ by '+points(gap)+' ('+gap+' basis point'+(gap===1?'':'s')+').',
        'I subtracted the smaller signed move from the larger one.');
      if(query.mode==='direction'){
        const direction=v=>v>0?'up':v<0?'down':'flat at the displayed precision';
        return reply(label(a)+' was '+direction(x)+'. '+label(b)+' was '+direction(y)+'. '+(!x||!y?'A flat reading has no direction.':Math.sign(x)===Math.sign(y)?'Same direction.':'Opposite directions.'));
      }
      if(query.mode==='magnitude'||query.mode==='higher'){
        const abs=query.mode==='magnitude',left=abs?Math.abs(x):x,right=abs?Math.abs(y):y;
        return reply((abs?'By absolute move':'By signed move')+', '+(left===right?'they tied at the displayed precision.':
          label(left>right?a:b)+' was ahead by '+points(Math.abs(left-right))+'.')+' '+lineAt(a)+' and '+lineAt(b)+'.',
          abs?'I compared sizes, ignoring direction.':'I compared signed percentages, so a smaller decline ranks higher.');
      }
      if(query.mode==='history'){
        const prev=pair.past.at(-1);
        if(!prev)return reply('There is no earlier pair edit to compare.');
        const old=Math.abs(values[prev[0]]-values[prev[1]]);
        return reply('Previous gap '+points(old)+'. Current gap '+points(gap)+'. '+(old===gap?'Unchanged.':(gap>old?'Wider':'Narrower')+' by '+points(Math.abs(gap-old))+'.')+' Only the selection changed.');
      }
      if(query.mode==='rank'){
        const pool=query.filtered?pair.source:all;
        if(!pool||!pair.ids.every(i=>pool.includes(i)))return reply('Both lines need to belong to the same filtered group. I kept the pair.');
        const score=i=>query.absolute?Math.abs(values[i]):values[i];
        const ranking=i=>{
          const rank=1+pool.filter(j=>score(j)>score(i)).length,tied=pool.filter(j=>score(j)===score(i)).length;
          return label(i)+' ranks '+rank+' of '+pool.length+(tied>1?' (tie across '+tied+' lines)':'')+'.';
        };
        return reply((query.absolute?'Absolute moves':'Signed moves')+' in the '+(query.filtered?'filtered':'original')+' list. '+ranking(a)+' '+ranking(b),
          'Rank is one plus the number of strictly higher '+(query.absolute?'absolute':'signed')+' moves. Ties share a rank.');
      }
      if(query.mode==='reference'){
        const ref=index(query.ref);
        if(!all.includes(ref)||/^(?:next|previous)$/.test(query.ref))return reply('Choose a unique original position or displayed number. I kept the pair.');
        return reply('Compared with '+lineAt(ref)+'. '+pair.ids.map(i=>label(i)+' is '+delta(values[i],values[ref])+'.').join(' ')+' I kept the pair.');
      }
      if(!others.length)return reply('These are the only two lines in the list.');
      if(query.mode==='near'){
        const ref=pair.ids[query.slot],distance=i=>Math.abs(values[i]-values[ref]);
        const best=(query.far?Math.max:Math.min)(...others.map(distance));
        const ties=others.filter(i=>distance(i)===best);
        return reply((query.far?'Farthest from ':'Closest to ')+label(ref)+' outside the pair, '+list(ties)+'. Gap '+points(best)+'.',
          'I used the distance between signed daily moves and excluded both selected lines.');
      }
      const hits=others.filter(i=>query.where==='above both'?values[i]>Math.max(x,y):query.where==='below both'?values[i]<Math.min(x,y):values[i]>Math.min(x,y)&&values[i]<Math.max(x,y));
      return reply((hits.length?list(hits):'No other lines')+' '+query.where+' by signed move.','I excluded ties at either boundary.');
    }
    function listFollow(q,previous){
      const correction=q.replace(/^(?:(?:no|sorry|actually|wait)[, ]+)+(?:i mean(?:t)?[, ]+)?/,'');
      const nth=nthRow.exec(q)||nthRow.exec(correction),pair=pairRows.exec(q),adjust=list&&comparisonEdit(correction);
      const metric=list?.pair&&moversQuestion(correction);
      const operation=/^(?:delete|remove|cancel|close|buy|sell|approve|execute) (.+)$/.exec(correction);
      const act=rowAction.test(correction)||operation&&(subsetRow.test(operation[1])||/^(?:the )?other (?:one|match|result)$/.test(operation[1]));
      const revised=revisedRow.exec(q),subset=subsetRow.exec(correction);
      const other=/^(?:(?:show me|i mean(?:t)?|what about) )?(?:the )?other (?:one|match|result)$/.test(correction);
      const undo=/^(?:undo|take back|retract|clear) (?:my |the |that )?(?:last )?(?:list |row |line )?(?:choice|selection|pick)$/.test(q);
      const repeatSet=/^(?:show|repeat|read) (?:me )?(?:the |those )?(?:filtered (?:list|results)|matches)(?: again)?$/.test(q);
      const side=/^(?:(?:and|what about|show me) )?the (losing|winning|red|green) (?:one|trade|ones|trades)$/.exec(q);
      const rank=/^which (?:one|market) (rose|fell|moved|gained|lost) (?:the )?most(?: on that list)?$/.exec(q);
      const restore=/^(?:go back to|show|repeat|read) (?:the |that )?(?:original|full|whole) list$/.test(q);
      const why=/^(?:why that one|which one did you mean|how did you pick that|how did you work that out)$/.test(q);
      if(!nth&&!act&&!pair&&!adjust&&!metric&&!side&&!rank&&!restore&&!why&&!subset&&!other&&!undo&&!revised&&!repeatSet)return null;
      const answer=String(previous||'').trim(),time=now();
      if(list&&answer===list.response){
        if(list.turn!==turn-1||time<list.at||time-list.at>=300000){
          list=null;return 'That list is no longer in focus. Ask for it again first.';
        }
      }else{
        list=null;
        if(adjust||metric)return null;
        if(why||undo||other||repeatSet||subset||!answer||answer.length>5000||/^(?:From that list|Original list):\n/.test(answer))return null;
        const found=answer.split('\n').map(x=>x.trim()).filter(x=>/^(?:• |\d{1,2}[.)] )/.test(x));
        if(found.length<2)return null;
        list={at:time,rows:found,index:null,movers:/^(?:The markets are closed\. )?Biggest movers (?:today|on [^\n]+):\n/.test(answer)};
      }
      const {rows}=list,line=r=>r.replace(/^(?:• |\d{1,2}[.)] )/,'');
      const send=(text,basis)=>{list.turn=turn;list.response=text;list.basis=basis;return text;};
      const index=w=>{
        if(w==='next'||w==='previous')return list.index==null?-1:list.index+(w==='next'?1:-1);
        if(w==='last'||w==='next to last')return rows.length-(w==='last'?1:2);
        const n=w.match(/\d+/)?.[0];
        if(!n)return ordinals.indexOf(w);
        if(/^(?:number|no|#)/.test(w)&&rows.some(r=>/^\d/.test(r))){
          const hits=rows.map((r,i)=>r.match(/^(\d+)[.)] /)?.[1]===n?i:-1).filter(i=>i>=0);
          return hits.length===1?hits[0]:-1;
        }
        return Number(n)-1;
      };
      const show=indices=>'From that list:\n'+indices.map(i=>'• '+line(rows[i])).join('\n');
      const choose=(i,record=true)=>{
        if(record&&list.index!=null&&list.index!==i)list.back=[...(list.back||[]),list.index].slice(-8);
        list.index=i;
        const n=oneIn(line(rows[i]));
        if(n)mention(called(n.key));
        return n;
      };
      if(act)return send('I have not done that. Name the item directly instead of using a position in a list.');
      if(why)return send(list.basis||'Which line do you mean?',list.basis);
      if(restore){list.matches=list.pair=null;return send('Original list:\n'+rows.join('\n'));}
      const chooseNumber=()=>send('Choose a unique displayed number or a position in the original '+rows.length+' lines.');
      if(undo){
        if(list.index==null)return send('There is no single list selection to undo.');
        const i=q.startsWith('clear ')?undefined:list.back?.pop();
        if(i===undefined){
          list.index=null;list.back=[];
          return send('Selection cleared. The original list is unchanged.');
        }
        choose(i,false);
        return send(show([i]),'I returned to your earlier selection at position '+(i+1)+' in the original list.');
      }
      if(repeatSet)return send(list.matches?show(list.matches):'Choose a group of lines first.');
      if(nth||revised||subset||other){
        const w=(revised||subset||nth)?.[1];
        let i;
        if(other){
          const matches=list.matches||rows.map((_,n)=>n);
          if(matches.length!==2||!matches.includes(list.index))return send('Which line? I need a selected item and just one alternative.');
          i=matches.find(n=>n!==list.index);
        }else if(subset){
          const matches=list.matches;
          if(!matches)return send('Choose a group of lines first.');
          const pos=matches.indexOf(list.index);
          if(w==='next'||w==='previous')i=pos<0?undefined:matches[pos+(w==='next'?1:-1)];
          else if(w==='last'||w==='next to last')i=matches.at(w==='last'?-1:-2);
          else if(/^(?:number|no|#)/.test(w))i=matches.find(n=>n===index(w));
          else i=matches[index(w)];
          if(i===undefined)return send('Choose a position within the '+matches.length+' matching lines. I kept the current selection.');
        }else i=index(w);
        if(revised&&(list.index==null||index(revised[2])!==list.index||list.index===i))
          return send('That correction does not match the current selection. Which original line do you want?');
        if(!rows[i]){
          if(w==='next'||w==='previous')return send(list.index==null?'Choose a line first.':'There is no '+w+' line. I kept the current position.');
          return chooseNumber();
        }
        const n=choose(i);
        const basis=subset?'That was match '+(list.matches.indexOf(i)+1)+' of '+list.matches.length+', position ':'That was position ';
        return send(show([i])+(n?'\nAsk “levels for '+called(n.key)+'” for more on it.':''),basis+(i+1)+' of '+rows.length+' in the original list.');
      }
      if(side){
        list.pair=null;
        const down=/losing|red/.test(side[1]),indices=[];
        rows.forEach((r,i)=>{
          const signs=line(r).match(/(?:^|\s)[+−-]\s?\d/g);
          if(signs?.length===1&&down===/[-−]/.test(signs[0]))indices.push(i);
        });
        if(!indices.length){list.matches=null;return send('I can’t see one like that in the list.');}
        list.matches=indices;list.index=null;list.back=[];
        if(indices.length===1)choose(indices[0]);
        return send(show(indices),'I looked for a '+(down?'minus':'plus')+' sign on the original lines. I did not check any live positions.');
      }
      // Only compute gaps for the desk's single-percentage movers format.
      const values=list.movers&&rows.map(r=>{
        const m=/^([^%]+) ([+−-])(\d{1,6})\.(\d{2})%$/.exec(line(r));
        return m&&Object.values(desk()?.markets||{}).some(info=>info[0]===m[1])?
          (m[2]==='+'?1:-1)*(Number(m[3])*100+Number(m[4])):null;
      });
      const numeric=values&&values.every(Number.isInteger);
      if(metric)return moversReply(metric,list.pair,numeric?values:null,i=>line(rows[i]),index,send);
      if(pair||adjust){
        const active=list.pair,op=adjust?.op;
        if(adjust&&!active&&op!=='matches')return send('Compare two lines first. I kept the list as it was.');
        const position=w=>/^(first|left)$/.test(w)?0:1;
        const source=active?active.source:list.matches;
        const filtered=w=>{
          if(!source||/^(?:next|previous)$/.test(w))return;
          if(/^(?:number|no|#)/.test(w))return source.find(i=>i===index(w));
          if(w==='last'||w==='next to last')return source.at(w==='last'?-1:-2);
          return source[index(w)];
        };
        let ids=pair?[index(pair[1]),index(pair[2])]:op==='matches'?adjust.selected.slice(1).map(filtered):active.ids.slice();
        const describe=ids=>ids.map(i=>{
          const printed=/^(\d+)[.)] /.exec(rows[i]);
          return 'original position '+(i+1)+(printed?' (#'+printed[1]+')':'');
        }).join(' and ');
        if(op==='origin')return send('I compared '+describe(ids)+'. The original list order has stayed the same.');
        if(op==='diff')return send(active.past.length?'Before, '+describe(active.past.at(-1))+'. Now, '+describe(ids)+'.':'This is the first pair in this comparison.');
        if(op==='pick'){
          const i=ids[position(adjust.slot)];
          choose(i);
          return send(show([i]),'That was position '+(i+1)+' in the original list.');
        }
        if(op==='undo'||op==='redo'){
          ids=(op==='undo'?active.past:active.future).at(-1);
          if(!ids)return send('There is no pair edit to '+op+'. I kept both lines.');
        }
        if(op==='swap')ids.reverse();
        if(op==='source'){
          const [,old,target]=adjust.explicit,where=ids.indexOf(index(old));
          if(where<0)return send('That original line is not in this pair. I kept both lines.');
          ids[where]=index(target);
        }
        if(op==='edit'){
          const [,slot,target,type]=adjust.side;
          if(target==='next'||target==='previous')return send('Which original position do you mean? I kept both lines.');
          ids[adjust.keep?1-position(slot):position(slot)]=/^(match|result)$/.test(type)?filtered(target):index(target);
        }
        const [i,j]=ids;
        if((op==='matches'||op==='edit'&&/^(match|result)$/.test(adjust.side[3]))&&(!rows[i]||!rows[j]))
          return send(source?'Choose two distinct positions within the '+source.length+' matching lines. I kept your selection.':'Choose a filtered group first. I kept your selection.');
        if(!rows[i]||!rows[j]||i===j)return chooseNumber();
        const gap=numeric?'\nDifference between displayed moves: '+(Math.abs(values[i]-values[j])/100).toFixed(2)+' percentage points.':'';
        if(adjust?.read)return send(show(ids)+gap+'\nThat would compare '+describe(ids)+'. I kept your current pair.');
        if(op==='show')return send(show(ids)+gap,'I compared '+describe(ids)+'.');
        if(!active||pair||op==='matches')list.pair={ids,source:op==='matches'?source:null,past:[],future:[]};
        else if(ids.some((id,k)=>id!==active.ids[k])){
          if(op==='undo'){active.past.pop();active.future.push(active.ids);}
          else{
            active.past=[...active.past.slice(-7),active.ids];
            if(op==='redo')active.future.pop();
            else active.future=[];
          }
          active.ids=ids;
        }
        list.index=null;list.matches=[i,j];list.back=[];
        return send(show([i,j])+gap,numeric?'I subtracted the two signed percentages and took the absolute difference.':'I used the two lines you selected without assuming their numbers were comparable.');
      }
      list.index=null;list.matches=list.pair=null;list.back=[];
      if(!numeric)return send('I need a movers list with one daily percentage for each market to compare them.');
      const direction=rank[1],absolute=direction==='moved',fall=/fell|lost/.test(direction);
      const scores=values.map(v=>absolute?Math.abs(v):fall?-v:v),best=Math.max(...scores);
      if(best<=0)return send('No market on that list '+(absolute?'moved':fall?'fell':'rose')+' at the displayed precision.');
      const hits=scores.flatMap((v,i)=>v===best?[i]:[]);
      list.matches=hits;
      if(hits.length===1)choose(hits[0]);
      const basis='I compared the '+(absolute?'absolute moves, ignoring direction':fall?'largest declines':'largest increases')+' in the displayed daily percentages. No prices were refreshed.';
      return send(show(hits)+(hits.length>1?'\nTied at the displayed precision.':''),basis);
    }
    return {hear,instant,did,reset,rewrite,reply,support,needs,caring,clearReplay(){answerParts=list=null;}};
  }

  // one conversation without a page, the way the chat panel uses it: what the desk would read or what words come back
  function conversation(deps={}){
    const talk=create(deps),desk=()=>deps.desk||root.AureumPetDesk,tasks=()=>deps.tasks||root.AureumPetTasks;
    let lastAnswer='',lastRead=null;
    return {talk,
      // answer: the words the desk or the host would show for this message, so that later follow-ups can read them
      say(raw,answer){
        const care=talk.support(raw);
        if(care){lastAnswer=care;return {kind:'words',text:care,care:true};}
        talk.hear();
        const again=talk.rewrite(raw,lastAnswer),q=again?.ask||raw;let out;
        if(again?.text)out={kind:'words',text:again.text};
        else{
          const mine=personal(raw),steps=!again?.pass&&!mine&&tasks()?.plan(q,lastRead),ask=!again?.pass&&!mine&&!steps&&desk()?.parse(q,lastRead);
          if(steps){talk.did(q,'do');out={kind:'do',ask:q,steps,note:again?.note};}
          else if(ask){lastRead=ask;talk.did(q,'read',ask);out={kind:'read',ask:q,intent:ask,note:again?.note};}
          else{const text=talk.reply(raw,{lastAnswer});out=text?{kind:'words',text}:{kind:'other'};}
        }
        lastAnswer=answer??out.text??lastAnswer;return out;
      }
    };
  }
  // One transient list across readers. A number points to the exact pause
  // shown in the answer, never to its replacement or a newly shortened list.
  function reviewMenu(read,now=()=>Date.now(),progress){
    const labels={plan:'Plan review',indicator:'Indicator comparison',reflection:'Guided reflection',journal:'Journal review',
      timeframe:'Timeframe review',controls:'Controls review',price:'Price review',
      goal:'Goal check',quiz:'Strategy quiz',feedback:'Feedback review',page:'Page plan'};
    const descriptions={
      plan:'Revisit changes between versions of your chart plan. Nothing is applied.',
      indicator:'Compare two versions of your indicator without adding it to the chart.',
      reflection:'Return to your paused coaching question. Your private answers stay out of the list.',
      journal:'Reopen your temporary journal marks and comparisons. Your journal stays unchanged.',
      timeframe:'Return to the earlier reading across chart intervals without fetching fresh prices.',
      controls:'Review the proposed screen changes without operating the chart.',
      price:'Compare the two recorded price readings. This does not fetch a live quote.',
      goal:'Revisit the chart goal comparison. No drawing is approved and no goal is marked complete.',
      quiz:'Return to the saved question after checking that the strategy document still matches.',
      feedback:'Return to your numbered list of remark preferences. Resuming leaves the order unchanged.',
      page:'Inspect confirmed and remaining page steps silently. No step runs or retries.'
    };
    const ordinals=['first','second','third','fourth','fifth','sixth','seventh','eighth','ninth','tenth','eleventh'];
    const numbers=['one','two','three','four','five','six','seven','eight','nine','ten','eleven'];
    const privateIds=new Set(['journal','reflection','quiz','goal','feedback','page']);
    const chartIds=new Set(['plan','indicator','timeframe','controls','goal']);
    function position(name){
      const key=name.replace(/^(?:the |my )/,'').replace(/^(?:(?:option|review) )?(?:number )?/,'')
        .replace(/ (?:one|option|review)$/,'');
      if(key==='last')return menu.order?.at(-1)??menu.rows.length-1;
      if(/^(?:[1-9]|10|11)$/.test(key))return +key-1;
      const i=ordinals.indexOf(key);
      if(i>=0)return menu.order?menu.order[i]??-1:i;
      if(numbers.includes(key))return numbers.indexOf(key);
      const alias=new Map([['screen','controls'],['chart plan','plan'],['page plan','page'],['timeframes','timeframe'],
        ['indicators','indicator'],['strategy','quiz'],['coaching','reflection'],['prices','price']]);
      const id=alias.get(key)||Object.keys(labels).find(k=>k===key||labels[k].toLowerCase()===name.replace(/^(?:the |my )/,''));
      return id?menu.rows.findIndex(r=>r.id===id):null;
    }
    let menu=null;
    const clear=()=>{menu=null;};
    const entries=()=>Object.keys(labels).flatMap(id=>{
      try{
        const item=read(id);
        if(item?.token&&typeof item.token==='object'&&Number.isFinite(item.remainingMs)&&item.remainingMs>0)
          return [{id,token:item.token,seconds:Math.ceil(item.remainingMs/1000)}];
      }catch{}
      return [];
    });
    const time=n=>n>=60?Math.floor(n/60)+'m '+n%60+'s':n+'s';
    const spokenTime=n=>{
      const m=Math.floor(n/60),s=n%60;
      return [m&&m+' minute'+(m===1?'':'s'),s&&s+' second'+(s===1?'':'s')].filter(Boolean).join(' ');
    };
    function display(rows,lead,at){
      if(!rows.length){clear();return {text:(lead?lead+' ':'')+'No paused reviews are available here.'};}
      const lines=rows.map((r,i)=>(i+1)+'. '+labels[r.id]+' · '+time(r.seconds)+' left');
      const text=[lead||'Paused reviews',...lines,'Say “resume the first one” or name a review.'+(progress?' Ask “show progress” to see where you stopped.':'')].join('\n');
      menu={rows,text,at};
      const speech=[lead||'Paused reviews.',...rows.map((r,i)=>(i+1)+', '+labels[r.id]+'.'),'Which one?'].join(' ');
      return {text,speech};
    }
    function detail(rows,i,at,lead='',order,filtered=false){
      const row=rows[i];
      const text=[lead,'Option '+(i+1)+' of '+rows.length+' · '+labels[row.id]+' · '+time(row.seconds)+' left.',
        descriptions[row.id],'Say “resume that one”, “next option” or “back to the list”.'].filter(Boolean).join('\n');
      menu={rows,text,at,focus:i,order,filtered};
      return {text,speech:[lead,'Option '+(i+1)+'.',labels[row.id]+'.',spokenTime(row.seconds)+' left.',descriptions[row.id],'Say “resume that one” to open it.'].filter(Boolean).join(' ')};
    }
    function parse(raw,latest){
      if(typeof raw!=='string'||raw.length>140||/[\r\n]/.test(raw))return null;
      const q=raw.trim().toLowerCase().replace(/’/g,"'").replace(/\s+/g,' ')
        .replace(/^(?:(?:hey )?saturn[, ]+|please |can you |could you )+/,'').replace(/[.!?？]+$/,'').replace(/ please$/,'');
      const question=/[?？]/.test(raw);
      if(/^(?:where were we|where did (?:i|we) leave off)$/.test(q))return {mode:'context'};
      if(/^(?:show|check|summarise|summarize) (?:me )?(?:my |the )?(?:paused review progress|progress (?:on|for) (?:my |the )?paused reviews)$/.test(q))
        return {mode:'overview'};
      if(/^(?:(?:what|which) (?:can i resume|(?:reviews? )?(?:have i paused|did i pause)|reviews? (?:are|is) paused)|what(?:'s| is) paused|(?:show|list|read)(?: me)? (?:my |the )?(?:paused|unfinished) reviews?)$/.test(q))return {mode:'list'};
      if(/^(?:resume|continue|return to|go back to) (?:my |the )?(?:paused )?review$/.test(q))return {mode:question?'list':'resume'};
      if(!menu||latest!==menu.text)return null;
      const targeted=/^(?:resume|continue|pick up|open) (.+?) (?:with|at|from) (?:the |my )?(missed questions|unanswered questions|next unanswered question|blocker|pending question|first skipped step|last reachable step)$/.exec(q);
      if(targeted){
        const i=/^(?:that|this|it)(?: one)?$/.test(targeted[1])?menu.focus:position(targeted[1]);
        const owner=/questions?$/.test(targeted[2])?'quiz':'controls';
        if(menu.rows[i]?.id!==owner)return {mode:'clarify'};
        return question?{mode:'progress',i}:{mode:'pick',i,variant:targeted[2]};
      }
      const other=/^(?:(resume|continue|open|explain|show|describe) )?(?:the )?other (?:one|review|option)$/.exec(q);
      if(other){
        const order=menu.order||menu.rows.map((_,i)=>i);
        if(order.length!==2||!order.includes(menu.focus))return {mode:'clarify'};
        return {mode:!question&&['resume','continue','open'].includes(other[1])?'pick':'detail',i:order.find(i=>i!==menu.focus)};
      }
      if(/^(?:show|list|read) (?:only )?(?:my |the )?chart (?:reviews|ones)$/.test(q))return {mode:'charts'};
      if(/^(?:show|list|read) (?:only )?(?:the )?(?:spoken|non-private|nonprivate) (?:reviews|ones)$/.test(q))return {mode:'spoken'};
      const bothProgress=/^(?:compare|show) (?:the )?progress (?:for|of|on) (.+?) (?:and|with|versus) (.+)$/.exec(q);
      if(bothProgress)return {mode:'pairProgress',i:position(bothProgress[1]),j:position(bothProgress[2])};
      if(menu.focus!=null&&!/[?？]/.test(raw)){
        const target=menu.rows[menu.focus]?.id;
        const special=/^(?:resume|continue|pick up)(?: (?:that|this)(?: one)?| it)? (?:with|at|from) (?:the |my )?(missed questions|unanswered questions|next unanswered question|blocker|pending question|first skipped step|last reachable step)$/.exec(q);
        if(special){
          const quiz=['missed questions','unanswered questions','next unanswered question'].includes(special[1]);
          return target===(quiz?'quiz':'controls')?{mode:'pick',i:menu.focus,variant:special[1]}:{mode:'clarify'};
        }
      }
      if(/^(?:show (?:me )?(?:my |the )?progress|how far (?:did i get|along am i)|what have i done so far|where did i stop)$/.test(q))
        return {mode:'progress',i:menu.focus};
      if(/^(?:show (?:me )?(?:the )?progress (?:on|for) (?:each|all|both)(?: one| reviews)?|compare (?:their |the )?progress)$/.test(q))
        return {mode:'progress'};
      const recap=/^(?:show (?:me )?(?:the )?progress (?:on|for)|where did i (?:stop|leave off) (?:in|on)|how far did i get (?:in|on)) (.+)$/.exec(q);
      if(recap){
        const i=/^(?:this|that)(?: one)?$/.test(recap[1])?menu.focus??-1:position(recap[1]);
        if(i!==null)return {mode:'progress',i};
      }
      if(/^(?:back to (?:the )?list|show (?:all|the full list)|list them again)$/.test(q))return {mode:'all'};
      if(/^(?:one at a time|read (?:them|the options) one at a time|walk me through (?:them|the options))$/.test(q))return {mode:'detail',i:menu.order?.[0]??0};
      if(/^(?:(?:sort|order|list|show|read) (?:them|the reviews|the options) (?:by (?:expiry|time left)|soonest first)|which (?:reviews|ones) expire (?:first|soonest))$/.test(q))return {mode:'sorted'};
      if(/^(?:show|list|read) (?:only )?(?:my |the )?(?:private|silent) (?:reviews|ones)$/.test(q))return {mode:'private'};
      const soon=/^(?:what|which (?:reviews|ones)) (?:expires?|runs? out) (?:in|within) (?:the )?(?:next )?(?:(one|two|three|four|five|ten|[1-9]|10) )?minutes?$/.exec(q);
      if(soon)return {mode:'soon',seconds:60*(Number(soon[1])||numbers.indexOf(soon[1])+1||1)};
      if(/^(?:what (?:does|would) (?:each|each one) (?:open|do)|explain (?:the |my )?(?:options|choices)|what are they for)$/.test(q))return {mode:'explain'};
      if(/^(?:which (?:ones|reviews) (?:are private|change anything)|will (?:this|that|resuming) change anything)$/.test(q))return {mode:'scope'};
      if(/^(?:resume|continue|open) (?:that|this|it)(?: one)?$/.test(q))return {mode:question?'detail':'pick',i:menu.focus};
      if(menu.focus!=null){
        const step=/^(?:(?:show|read|explain) (?:me )?(?:the )?)?(next|previous|last|first|repeat)(?: (?:one|option|review))?$/.exec(q);
        if(step){
          const order=menu.order||menu.rows.map((_,i)=>i);
          const index=step[1]==='last'?order.length-1:step[1]==='first'?0:
            order.indexOf(menu.focus)+(step[1]==='previous'?-1:step[1]==='next'?1:0);
          return {mode:'detail',i:order[index]};
        }
        if(/^(?:how much time (?:is left|do i have) (?:on|for) (?:this|that)(?: one)?|what does (?:it|that) open)$/.test(q))
          return {mode:'detail',i:menu.focus};
      }
      const about=/^(?:explain|describe|tell me about|what(?:'s| is)(?: in)?|what (?:does|would)) (.+?)(?: open| do| for)?$/.exec(q);
      if(about){
        const i=position(about[1].trim());
        if(i!==null)return {mode:'detail',i};
      }
      const pair=/^(?:compare|what(?:'s| is) the difference between) (.+?) (?:and|with|versus) (.+)$/.exec(q);
      if(pair){
        const i=position(pair[1]),j=position(pair[2]);
        if(i!==null&&j!==null)return {mode:'pair',i,j};
      }
      if(/^(?:which (?:one|review) expires first|how much time (?:is left|do i have)|repeat (?:the )?(?:list|options)|refresh (?:the )?list)$/.test(q))return {mode:'refresh',times:q.startsWith('how much')};
      if(/^(?:dismiss|close|hide) (?:the )?(?:list|menu|options)$/.test(q))return {mode:'close'};
      if(/^(?:approve|apply|yes|do it|all|both|resume (?:all|both|everything)|(?:approve|apply|delete|discard) (?:the )?(?:first|second|third|fourth|last) one)$/.test(q))return {mode:'clarify'};
      if(/^(?:resume|continue|open) (?:the )?(?:one (?:that )?expiring first|one that expires first|most urgent one)$/.test(q))return {mode:question?'refresh':'soonest'};
      const tentative=question&&!/^(?:resume|continue|open|choose|pick|go back to) /.test(q);
      const name=q.replace(/^(?:resume|continue|open|choose|pick|go back to) /,'').replace(/^(?:the|my) /,'');
      const i=position(name);
      return i===null?null:{mode:tentative?'clarify':question?'detail':'pick',i};
    }
    function resolve(raw,latest){
      const intent=parse(raw,latest),prior=menu,t=now();
      clear();
      if(!intent)return null;
      const {mode}=intent;
      if(mode==='close')return {text:'Closed the list. Your reviews are still paused.'};
      const rows=entries();
      if(mode==='context'&&!rows.length)return null;
      if(mode==='context'||mode==='list')return display(rows,'',t);
      // Progress is deliberately opt-in and text-only. Look up the opaque
      // handle again after each reader returns, before including any counts.
      function recap(order,at,filtered,focus){
        if(!rows.length)return display(rows,'',at);
        const chosen=focus===undefined?order:[focus];
        if(chosen.some(i=>!rows[i]||!order.includes(i)))return display(rows,'Choose a review from the displayed list.',at);
        const lines=[];
        for(const i of chosen){
          const row=rows[i];
          let note;
          try{
            note=progress?.(row.id,row.token);
            const after=read(row.id);
            if(after?.token!==row.token||!(after.remainingMs>0))return display(entries(),'That review changed. Choose again.',at);
          }catch{note=null;}
          const summary=typeof note==='string'&&note.length<=380&&note.trim()&&!/[\r\n]/.test(note)?note:'Progress unavailable. The review is still paused.';
          lines.push((i+1)+'. '+labels[row.id]+' · '+time(row.seconds)+' left. '+summary);
        }
        // A later progress reader can retire a review already summarized.
        for(const i of chosen){
          let current;
          try{current=read(rows[i].id);}catch{}
          if(current?.token!==rows[i].token||!Number.isFinite(current.remainingMs)||current.remainingMs<=0)
            return display(entries(),'That review changed. Choose again.',at);
        }
        const hint=rows[focus]?.id==='quiz'?'You can also say “resume with missed questions” or “resume at the next unanswered question”.':
          rows[focus]?.id==='controls'?'You can also say “resume at the blocker” or “resume at the pending question”.':'';
        const text=['Paused review progress',...lines,focus===undefined?'Use a review number to resume, or say “back to the list”.':'Say “resume that one” or “show progress for all”.',hint].filter(Boolean).join('\n');
        menu={rows,order,filtered,text,at,focus};
        return {text,silent:true};
      }
      if(mode==='overview')return recap(rows.map((_,i)=>i),t,false);
      const listed=prior&&latest===prior.text;
      if(listed&&(t<prior.at||t-prior.at>=120000))return display(rows,'That list expired. Choose again.',t);
      if(mode==='resume'&&!listed){
        if(rows.length===1)return rows[0];
        return display(rows,rows.length?'Which review do you mean?':'',t);
      }
      const same=(a,b)=>a&&b&&a.id===b.id&&a.token===b.token;
      const changed=rows.length!==prior.rows.length||rows.some((r,i)=>!same(r,prior.rows[i]));
      if(prior.filtered&&['pick','pair','detail','pairProgress'].includes(mode)&&
        [intent.i,intent.j].some(i=>i!=null&&!prior.order.includes(i)))
        return display(rows,'That number was outside the filtered list. Nothing resumed. Here is the full list.',prior.at);
      if(mode==='pick'){
        const target=prior.rows[intent.i];
        if(target&&rows.some(r=>same(r,target)))return intent.variant?{...target,variant:intent.variant}:target;
        return display(rows,target?'That review changed or expired.':'Choose one of the listed reviews.',t);
      }
      if(changed)return display(rows,'The available reviews changed. Choose again.',t);
      if(mode==='pairProgress'){
        if(!rows[intent.i]||!rows[intent.j]||intent.i===intent.j)return display(rows,'Choose two different listed reviews.',prior.at);
        return recap([intent.i,intent.j],prior.at,true);
      }
      if(mode==='progress')return recap(prior.order||rows.map((_,i)=>i),prior.at,prior.filtered,intent.i);
      if(mode==='all')return display(rows,'',prior.at);
      if(['sorted','private','soon','charts','spoken'].includes(mode)){
        const subset=prior.filtered&&['sorted','soon'].includes(mode)?prior.order:rows.map((_,i)=>i);
        const order=subset.filter(i=>mode==='private'?privateIds.has(rows[i].id):mode==='spoken'?!privateIds.has(rows[i].id):
          mode==='charts'?chartIds.has(rows[i].id):mode==='soon'?rows[i].seconds<=intent.seconds:true);
        if(!order.length){
          const lead=mode==='soon'?'None expire in that window.':'No matching reviews are paused.';
          if(prior.filtered){
            const text=[lead,'Previous list kept.',...prior.order.map(i=>(i+1)+'. '+labels[rows[i].id]+' · '+time(rows[i].seconds)+' left')].join('\n');
            menu={...prior,rows,text};return {text,silent:true};
          }
          return display(rows,lead,prior.at);
        }
        if(mode==='sorted'||mode==='soon')order.sort((i,j)=>rows[i].seconds-rows[j].seconds);
        const lines=order.map(i=>(i+1)+'. '+labels[rows[i].id]+' · '+time(rows[i].seconds)+' left');
        const text=[mode==='private'?'Reviews that reopen silently':mode==='spoken'?'Reviews with spoken replies':mode==='charts'?'Chart reviews':'Soonest expiry first',...lines,
          'Say “resume the first one” for the top result, or use its original number.'].join('\n');
        menu={rows,text,at:prior.at,order,filtered:true};
        return {text,speech:order.map(i=>'Number '+(i+1)+', '+labels[rows[i].id]+', '+spokenTime(rows[i].seconds)+' left.').join(' ')};
      }
      if(mode==='detail'){
        if(rows[intent.i])return detail(rows,intent.i,prior.at,'',prior.order?.includes(intent.i)?prior.order:undefined,prior.filtered);
        if(rows[prior.focus])return detail(rows,prior.focus,prior.at,'There is no option there. I kept your place.',prior.order,prior.filtered);
        return display(rows,'Choose one of the listed reviews.',prior.at);
      }
      if(mode==='pair'||mode==='explain'){
        const order=mode==='pair'?[intent.i,intent.j]:prior.filtered?prior.order:rows.map((_,i)=>i);
        if(order.some(i=>!rows[i])||new Set(order).size!==order.length)
          return display(rows,'Choose two different listed reviews.',prior.at);
        const lines=order.map(i=>(i+1)+'. '+labels[rows[i].id]+' — '+descriptions[rows[i].id]);
        const text=lines.join('\n')+'\nUse the original review number to resume it, or say “back to the list”.';
        menu={rows,text,at:prior.at,order,filtered:prior.filtered};
        return {text};
      }
      if(mode==='scope')return display(rows,'Resuming only reopens a review. Journal, reflection, goal, quiz, feedback and page plan details reopen silently.',prior.at);
      if(mode==='resume'&&rows.length===1)return rows[0];
      if(mode==='refresh'||mode==='soonest'){
        const options=prior.filtered?prior.order.map(i=>rows[i]):rows;
        const min=Math.min(...options.map(r=>r.seconds)),first=options.filter(r=>r.seconds===min);
        if(mode==='soonest'&&first.length===1)return first[0];
        const lead=first.length===1?labels[first[0].id]+' expires first.':'Several reviews have the same time left. Choose one.';
        if(prior.filtered){
          const text=[lead,...prior.order.map(i=>(i+1)+'. '+labels[rows[i].id]+' · '+time(rows[i].seconds)+' left'),'Say “back to the list” for all reviews.'].join('\n');
          menu={...prior,rows,text};
          return {text,speech:options.map(r=>labels[r.id]+', '+spokenTime(r.seconds)+' left.').join(' ')};
        }
        const result=display(rows,lead,prior.at);
        if(intent.times)result.speech=rows.map(r=>labels[r.id]+', '+spokenTime(r.seconds)+' left.').join(' ');
        return result;
      }
      return display(rows,'Choose one review. Nothing was applied or discarded.',prior.at);
    }
    return {resolve,clear,owns:(raw,latest)=>{
      const intent=parse(raw,latest);
      return !!intent&&(intent.mode!=='context'||entries().length>0);
    }};
  }
  const api=Object.freeze({create,conversation,reviewMenu,distress,personal,unread,troubled,fallback,UNSURE,PLAIN});
  root.AureumSaturnTalk=api;
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
