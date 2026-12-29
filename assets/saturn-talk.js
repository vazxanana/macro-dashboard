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
  const ASKS={price:'price',levels:'levels',trend:'trend',news:'news',headlines:'headlines'};
  const PHRASE={price:m=>m+' price',levels:m=>'levels for '+m,trend:m=>'trend on '+m,range:m=>'daily range of '+m,why:m=>'why is '+m+' moving',heads:m=>m+' headlines'};
  // commands that would add a second copy, take something away or commit something are never run again from a follow-up
  const ONCE=/\b(?:delete|remove|clear|wipe|undo|redo|cancel|approve|confirm|close|send|save|forget|reset|remind(?:er)?|alert|notify|warn|ping|tell me (?:when|if)|buy|sell|log|record|journal|start|stop|routine|replay|session)\b/i;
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
  // ---- a person at risk. A miss costs far more than a false alarm, so the net is wide; only clear market idioms are taken out first ----
  const TRADE='(?:short|buy|sell|trade|hold|enter|fade|long|chase)';
  const IDIOMS=[/\b(?:financial|career|account) suicide\b/g,
    /\bsuicide (?:candle|wick|trade|mission|entry|setup|move|squeeze|run|bar|stop|zone|short|long)s?\b/g,
    new RegExp('\\b(?:is|was|its|thats|be)(?: (?:pure|basically|total|just))? suicide(?= to '+TRADE+'\\b| (?:shorting|buying|selling|trading|holding|fading|here)\\b)','g'),
    /\b(?:shorting|buying|selling|trading|holding|fading)(?: \w+){0,4} (?:is|was)(?: (?:pure|basically|total|just))? suicide\b/g];
  const DISTRESS=new RegExp('\\b(?:'+[
    'kill(?:ing)? my ?self','(?:end|take|ending|taking) my (?:own )?life','end(?:ing)? (?:it all|things)','suicid\\w*','unalive','self ?harm\\w*',
    '(?:hurt|harm|harming|hurting) my ?self','cut(?:ting)? my ?self(?! (?:some|a break|off|short))','hang(?:ing)? my ?self','overdos(?:e|ing)(?! (?:of |on )?(?:coffee|caffeine|charts|news))',
    'jump(?:ing)? (?:off (?:a |the )?(?:bridge|building|roof|balcony)|in front of a)',
    'want(?:ed)? to (?:die|be dead|disappear)','feel(?:ing)? like dying','thinking (?:about|of) (?:dying|ending (?:it|things))',
    'wish i (?:was|were) (?:dead|never born)','wish i (?:wasnt|werent) (?:here|alive|born)','wish i(?: had|d)? never (?:been )?born','better off (?:dead|without me)',
    '(?:be )?better off if i (?:was|were|am)? ?(?:gone|dead|not here|wasnt|werent|died|disappeared)','better (?:place )?without me',
    '(?:dont|do not|no longer) want to (?:live(?! (?:in|with|near|there))|be alive|exist|wake up(?! (?:early|at|for))|be here(?! (?:when|for|during)))',
    'no (?:point|reason|purpose)(?: in| to| for)?(?: me)? (?:liv(?:e|ing)|being alive|being here|going on|go on|carrying on|life|waking up)',
    'no point (?:in )?(?:anything |any of it )?any ?more','(?:dont|cant|do not|cannot) see (?:a|any|the) (?:reason|point) (?:to (?:live|go on|carry on|be here)|in (?:living|going on|anything)|any ?more)',
    'reason to (?:live|go on living) any ?more','nothing (?:left )?to live for','not worth living','life (?:is not|isnt|aint|is no longer) worth','whats the point (?:of|in) (?:living|life|it all|going on|anything|being here)',
    '(?:cant|cannot|can not) go on(?! (?:holiday|vacation|a|an|the|to|there|until|till|that|tradingview|ctrader|mt5|my (?:phone|laptop|computer|mobile)))',
    '(?:cant|cannot|can not) (?:take|do|cope with|handle|face) (?:this|it|life|anything)(?: all)? (?:any ?more|any longer)','(?:cant|cannot) cope any ?more','(?:cant|cannot|can not) (?:take|do) this any ?more',
    'want (?:it all|everything|the pain|all of (?:it|this)) to (?:stop|end)','never wake up','(?:dont|do not) want to be around any ?more','not be(?:ing)? here any ?more',
    'tired of (?:living|life|being alive)','(?:give up on|done with) (?:life|living)','hate my life','no way out','nothing matters any ?more'
  ].join('|')+')\\b|(?<![0-9] )\\bkms\\b');
  const clean=s=>String(s||'').toLowerCase().replace(/['’‘`]/g,'').replace(/[^a-z0-9]+/g,' ').replace(/\bwanna\b/g,'want to').replace(/\bgonna\b/g,'going to').replace(/\bmyslef\b/g,'myself').trim();
  const distress=raw=>{let q=clean(raw);for(const re of IDIOMS)q=q.replace(re,' ');return DISTRESS.test(q);};
  const SUPPORT='I’m really glad you told me, and I’m so sorry it hurts this much. You don’t have to carry this on your own. Please talk to someone now: in the UK and Ireland, Samaritans on 116 123, free, day or night. Anywhere else, your local emergency number or a local crisis line. If you might act on it or are in danger now, call the emergency services straight away. Is there someone who could be with you, or someone you can ring?';
  const STILL='I’m still here with you. Please don’t sit with this alone: Samaritans are on 116 123 (UK and Ireland), free, any time, and elsewhere your local emergency number or a crisis line. Could you tell one person near you how you are right now? If I have misread you, say “I’m okay”.';
  const EASED='All right, thank you for telling me. If it gets heavy again, Samaritans are on 116 123 (UK and Ireland), or your local emergency number or a crisis line elsewhere. I’m here.';
  const OKAY=/^(?:no |yes )?(?:(?:i am|im) (?:ok|okay|fine|safe|alright|all right|good)(?: now)?|(?:i )?(?:was )?(?:just |only )?(?:joking|kidding)|i didnt mean (?:it|that)(?: like that)?|not like that)\b/;
  const HOLD=5,HOLD_MS=30*60000,HOLD_KEY='aureum.saturn.care';
  const WHY='Because of what you wrote. I don’t know your account or how you feel beyond that, and I am not judging either.';
  const STOP_LINE='I can’t place, change or close orders, so nothing was done.';
  const RISK=[
    [/\b(?:blew|blown|wiped out|lost (?:everything|it all|all my (?:money|savings)|the (?:whole )?account|my account))\b/,'blown',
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
      if(risk){keep(HOLD);return SUPPORT;}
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

    const alertish=q=>/\b(?:alert|notify|warn|ping|tell me (?:when|if)|let me know)\b/i.test(q);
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
      // asking to hear it again never runs anything again
      if(/^(?:(?:can you )?(?:say|read|tell me) (?:that|it) again|repeat(?: that| it| the (?:last )?answer)?|pardon|come again|what did you (?:just )?say)$/.test(bare))
        return say(String(answer||'').trim()||NOTHING);
      if(/^(?:again|(?:do (?:it|that)|same) again|once more|(?:check|run|do) (?:it |that )?again|refresh(?: it| that)?)$/.test(bare)){
        if(fresh()&&last.kind==='read'){hold();return {ask:last.q,note:'Read again now: “'+last.q+'”.'};}
        if(fresh()&&last.kind==='other'&&last.market)return shown(PHRASE.price(called(last.market)));
        if(fresh()&&last.kind==='do'&&!ONCE.test(last.q))return null;
        return say('I did not run anything again. Say the whole request once more if you want it done a second time.');
      }
      if(m=/^(?:(?:nah|no|oh|ok(?:ay)?|and|so|can we|can you) )*(?:(?:go|get|going) (?:back|bak) to|back to|return to|what (?:were|was) (?:we|i) saying about) (.+)$/.exec(q)){
        const n=onlyMarket(m[1]);
        const t=n?[...topics].reverse().find(t=>t.market===n.key):/^(?:that|what (?:we|i) (?:was|were) (?:talking about|saying|doing)|the (?:last|previous|other) (?:thing|one|question))$/.test(m[1])?topics.at(-2):null;
        return t?{ask:t.q,note:'Back to “'+t.q+'”, read again now.'}:null;
      }
      if(!fresh())return null;
      // “why?” after the why answer asks what it rests on; “why though” asks for the why itself again
      if(last.market&&(/^(?:why|but why|why is that|how come)$/.test(q)&&['price','past','range'].includes(last.intent)||/^(?:but )?why (?:though|tho)$/.test(q)&&['price','past','range','why'].includes(last.intent)))
        return shown(PHRASE.why(called(last.market)));
      if(last.market){
        if(m=/^(?:and |what about |how about )?(?:the )?(price|levels|trend|news|headlines)$/.exec(bare))
          return shown(PHRASE[m[1]==='headlines'?'heads':m[1]](called(last.market)));
        // the market just spoken of fills “it”, only when the sentence names none and the reading is shown
        if(alertish(q)&&PRICE.test(q)&&!namedIn(q)&&/\b(?:it|the price|price)\b/.test(q)&&(last.kind!=='do'||alertish(last.q)))
          return shown(q.replace(/\b(?:the price|price|it)\b/,called(last.market)));
      }
      if(last.kind==='read'&&(m=/^(?:and |what about |how about )(?:on )?(?:the )?(.+)$/.exec(bare))&&FRAME.exec(m[1])?.[0]===m[1])
        return shown(FRAME.test(last.q)?last.q.replace(FRAME,m[1]):last.q+' '+m[1]);
      // a correction never changes an alert by itself
      if(last.kind==='do'&&alertish(last.q)&&(m=/^(?:no[,.]? )?(?:sorry[,.]? )?(?:(?:actually|i meant|i mean|make (?:it|that)|change (?:it|that) to|not [\d.,]+[,.]?) )+\$?(\d[\d.,]*k?)(?: instead)?$/.exec(bare))){
        const old=PRICE.exec(last.q)?.[0].replace(/^[^\d]+/,''),name=last.market&&called(last.market);
        return say('I have not changed anything: an alert is never moved without you saying so. The one from “'+last.q+'” is left as it was.'
          +(name&&old?' To move it, say “remove my '+name+' alert at '+old+'”, then “set an alert for '+name+' at '+m[1]+'”.':' To move it, remove that alert and set a new one at '+m[1]+'.'));
      }
      const correct=/^(?:no[,.]? )?(?:sorry[,.]? )?(?:i (?:meant|mean|said)|not that[,.]|actually|make (?:that|it)) +(?:the )?(.+?)(?: instead| one)?$/.exec(q)||/^(?:no|sorry)[,.]? +(?:the )?(.+?)(?: instead)?$/.exec(q)||/^not .+?[,;] (?:i meant )?(.+)$/.exec(q);
      const same=/^(?:(?:and )?(?:now )?(?:do )?(?:the )?same(?: thing)? (?:for|on|with)|now (?:do (?:it|that) )?(?:for|on)|(?:and )?do (?:it|that) (?:for|on)) +(?:the )?(.+)$/.exec(q)||(last.kind==='do'&&/^(?:and|what about|how about) +(?:on )?(?:the )?(.+)$/.exec(q));
      const part=(correct||same||[])[1];if(!part)return null;
      // “same for silver at 30” after an alert names everything itself
      const priced=same&&last.kind==='do'&&alertish(last.q)&&/^(.+?) at \$?(\d[\d.,]*k?)$/.exec(part),other=priced&&onlyMarket(priced[1]);
      if(other)return shown('set an alert for '+called(other.key)+' at '+priced[2]);
      const market=onlyMarket(part),frame=FRAME.exec(part)?.[0]===part?part:null,kind=correct&&ASKS[part];
      if(!market&&!frame&&!kind)return null;
      // the desk already reads "same for silver" after a question
      if(!correct&&last.kind==='read'&&!frame)return null;
      if(kind){if(!last.market)return null;return shown((PHRASE[kind==='headlines'?'heads':kind])(called(last.market)));}
      if(last.kind==='do'&&ONCE.test(last.q))return say('I did not repeat the earlier command: running it again could make a second copy or change something else, and nothing from before was taken back. Say the whole command for '+part+'.');
      const before=namedIn(last.q);let ask=null;
      if(market){
        if(last.kind==='do'&&PRICE.test(last.q)&&market.key!==last.market)return say('I did not repeat that: the price in it belonged to the other market. Say it again with a price for '+market.span+'.');
        if(last.kind==='other')ask=/\b(?:price|where|how|at|doing)\b/i.test(last.q)?PHRASE.price(called(market.key)):null;
        else if(before)ask=last.q.replace(before.span,called(market.key));
        else if(last.kind==='read'&&PHRASE[last.intent])ask=PHRASE[last.intent](called(market.key));
        else if(last.kind==='do')ask=last.q.replace(/[?!. ]+$/,'')+' on '+called(market.key);
      }else if(last.kind==='do'&&FRAME.test(last.q))ask=last.q.replace(FRAME,part);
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
        hold();const lines=answer.replace(/^In short: /,'').split('\n').map(x=>x.trim()).filter(Boolean),first=lines[0].split(/(?<=[.!?]) (?=[A-Z])/)[0];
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
          const steps=!again?.pass&&tasks()?.plan(q,lastRead),ask=!again?.pass&&!steps&&desk()?.parse(q,lastRead);
          if(steps){talk.did(q,'do');out={kind:'do',ask:q,steps,note:again?.note};}
          else if(ask){lastRead=ask;talk.did(q,'read',ask);out={kind:'read',ask:q,intent:ask,note:again?.note};}
          else{const text=talk.reply(raw,{lastAnswer});out=text?{kind:'words',text}:{kind:'other'};}
        }
        lastAnswer=answer??out.text??lastAnswer;return out;
      }
    };
  }
  const api=Object.freeze({create,conversation,distress});
  root.AureumSaturnTalk=api;
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
