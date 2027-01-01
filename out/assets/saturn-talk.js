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
    let turn=0,last=null,topics=[],spoke=null,list=null,held={left:0,at:0};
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
      last=null;topics=[];spoke=null;list=null;
      if(risk){keep(HOLD);return other(raw)?OTHER_REPLY:urgent(raw)?NOW:SUPPORT;}
      if(OKAY.test(clean(raw))){keep(0);return EASED;}
      keep(h.left-1);return STILL;
    }
    const called=k=>{const n=desk()?.called?.(k)||k;return n.includes('/')?n:n.toLowerCase();};
    // the shortest run of words in a sentence that names one market
    function namedIn(q){
      const w=String(q).split(/\s+/);
      for(let size=1;size<=3;size++)for(let i=0;i+size<=w.length;i++){
        const span=w.slice(i,i+size).join(' ').replace(/^[^a-z0-9]+|[^a-z0-9]+$/gi,''),k=span&&desk()?.marketIn?.(span.toLowerCase());
        if(k)return {key:k,span};
      }
      return null;
    }
    const onlyMarket=s=>{const n=namedIn(s);return n&&flat(s).replace(flat(n.span),'').replace(/\b(?:the|on|for|one)\b/g,'').trim()===''?n:null;};
    const fresh=()=>last&&last.turn===turn-1;
    const hold=()=>{if(last)last.turn=turn;};

    function hear(){turn++;}
    // the one market a sentence names, or null when it names none or several
    function oneIn(q){const n=namedIn(q);return n&&!namedIn(String(q).replace(n.span,' '))?n:null;}
    const mention=q=>{const n=oneIn(q);if(n)last={turn,q:String(q),kind:'other',intent:null,market:n.key};};
    function did(q,kind,intent){
      if(!q)return;
      if(intent&&['say','calm','help'].includes(intent.intent)){mention(q);return;}
      const n=namedIn(q),market=intent?.market||n?.key||null;
      last={turn,q:String(q),kind,intent:intent?.intent||null,market};
      if(kind==='read'){topics=topics.filter(t=>flat(t.q)!==flat(q)).concat({q:String(q),market,intent:last.intent}).slice(-8);}
    }
    function reset(){turn=0;last=null;topics=[];spoke=null;list=null;}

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

    // the earlier question with one thing changed, or an earlier subject again: {ask,note}, {text} (nothing to run),
    // {pass} (ordinary talk that no command or desk reading should take), else null
    function rewrite(raw,answer){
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
      const q=flat(raw),answer=String(ctx.lastAnswer||'').trim();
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
      // lines of the latest list: kept while it is being picked from, so “and the third” still has it
      const found=answer.split('\n').map(x=>x.trim()).filter(x=>/^(?:• |\d{1,2}[.)] )/.test(x));
      if(found.length>1)list={turn,rows:found};else if(list&&list.turn===turn-1)list.turn=turn;else list=null;
      const rows=list?.rows,line=r=>r.replace(/^(?:• |\d{1,2}[.)] )/,'');
      const PLACE='first|second|third|fourth|fifth|last|next to last|1st|2nd|3rd|4th|5th|(?:number |no\\.? |#) ?[1-9]';
      const at=w=>{const n=/[1-9]$/.exec(w);return n?+n[0]-1:{first:0,'1st':0,second:1,'2nd':1,third:2,'3rd':2,fourth:3,'4th':3,fifth:4,'5th':4}[w]??rows.length-(w==='last'?1:2);};
      const pick=row=>{const n=namedIn(row);if(n)mention(line(row));return n;};
      const act=new RegExp('^(delete|remove|cancel|close) (?:the )?('+PLACE+')(?: (?:one|alert|trade|line))?(?: please)?$').exec(q);
      if(act&&rows){
        const row=rows[at(act[2])];
        return row?'I have not done that: I don’t act on a place in a list. That line is “'+line(row)+'”. Say what to '+act[1]+' by name, for example the market and the price.':'That list has only '+rows.length+' lines, so nothing was done.';
      }
      const side=/^(?:(?:and|what about|show me) )?the (losing|winning|red|green) (?:one|trade)$/.exec(q);
      if(side&&rows){
        const down=/losing|red/.test(side[1]),hit=rows.filter(r=>(down?/(?:^|\s)[-−]\s?\d/:/(?:^|\s)\+\s?\d/).test(line(r)));
        if(!hit.length)return 'I can’t see one like that in the list.';
        if(hit.length===1)pick(hit[0]);
        return 'From that list:\n'+hit.map(r=>'• '+line(r)).join('\n');
      }
      const nth=new RegExp('^(?:(?:and|what about|tell me (?:more )?about|show me|i mean(?:t)?|no[,.]?) )?(?:the )?('+PLACE+')(?: (?:one|line|trade|headline|item))?$').exec(q);
      if(nth){
        if(!rows)return null;
        const row=rows[at(nth[1])];
        if(!row)return 'That list has only '+rows.length+' lines.';
        const n=pick(row);
        return 'From that list:\n• '+line(row)+(n?'\nAsk “levels for '+called(n.key)+'” for more on it.':'');
      }
      mention(raw);
      return null;
    }
    return {hear,did,reset,rewrite,reply,support,needs,caring};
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
  const api=Object.freeze({create,conversation,distress,personal,unread,troubled,fallback,UNSURE,PLAIN});
  root.AureumSaturnTalk=api;
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
