/* Saturn's self-correction and failure recovery (batch 131), on top of saturn-talk.js: "not that one" (ask which, never guess),
   "silver, not gold", "do the same on h4" after a reading (say what has no timeframe instead of relabelling it), "why did that fail",
   "did you do it" and "try again". It retains the last request and a short summary of reading outcomes, runs nothing itself and never repeats a command
   that may already have done something. A person at risk is handled by saturn-talk.js, which is asked first and left as it is.
   Pure, so it runs in tests without a page. */
(function(root){
  'use strict';
  const Base=root.AureumSaturnTalk||(typeof require==='function'?require('./saturn-talk.js'):null);
  if(!Base)return;
  const flat=s=>String(s||'').toLowerCase().replace(/[’‘]/g,"'").replace(/\s+/g,' ').trim().replace(/^(?:hey |ok |okay )?saturn[,:]? +/,'').replace(/[?!.… ]+$/,'').replace(/[,]? please$/,'');
  const FRAME='(1 ?m|5 ?m|15 ?m|30 ?m|1 ?h|4 ?h|m1|m5|m15|m30|h1|h4|d1|w1|daily|weekly|hourly)';
  const ON_FRAME=new RegExp('^(?:(?:no|and|ok|okay)[,.]? )?(?:(?:now )?(?:do )?(?:the )?same(?: thing)?(?: but)? |what about |how about |now |but |actually |i meant )?(?:(?:on|for) )?(?:the )?'+FRAME+'(?: chart| timeframe)?(?: instead| one| too)?$');
  const LEAD=/^(?:(?:no|and|ok|okay)[,.]? )?(?:(?:now )?(?:do )?(?:the )?same|what about|how about|now|but|actually|i meant|on|for|and)\b|(?: instead| chart| timeframe| too)$|^no[,.]? /;
  const REJECT=/^(?:(?:no|nah|sorry)[,.]? )*(?:not (?:that|this)(?: (?:one|market|timeframe|chart))?|(?:that'?s |that is )?(?:the )?wrong (?:one|market|timeframe|chart)|you (?:got|picked|chose|read) the wrong (?:one|market|timeframe|chart)|(?:i meant )?(?:the other|a different|another) (?:one|market|timeframe))$/;
  const WHY_FAILED=/^(?:(?:so|and|but) )?(?:why (?:did(?:n'?t)?|has|does) (?:that|it|this) (?:fail(?:ed)?|not (?:work|load)|work|load|break)|why (?:did (?:that|it) not (?:work|load))|what went wrong)$/;
  const DID_IT=/^(?:(?:so|and|but) )?(?:did (?:that|it) (?:work|go through|load|fail|happen)|did you (?:actually )?do (?:it|that)|is (?:it|that) done)$/;
  const RETRY=/^(?:(?:can you |could you |ok |okay )?(?:try (?:(?:that|it) )?(?:again|once more)|retry(?: (?:that|it))?|one more (?:try|go)|have another (?:try|go)))$/;
  // Read only the paired footer emitted by pet-tasks. A general "2 of 3
  // done" count may include non-chart actions and says nothing about order.
  function chartReceipt(text){
    const rows=String(text||'').trimEnd().split(/\r?\n/);
    if(rows.length<3||rows.filter(x=>x.startsWith('Chart recovery • ')).length!==1)return null;
    const done=/^Chart recovery • (?:Completed chart steps ([1-9]\d?(?:, [1-9]\d?)*)\. Leave these out of the retry\.|No completed chart steps recorded\.) Say “show chart recovery report” for original numbers or “show chart recovery prerequisites” for the next safe order\.$/.exec(rows.at(-2));
    const pending=/^Say “preview unfinished chart steps” within two minutes to review ([1-9]\d?) unfinished chart (action|actions)\.$/.exec(rows.at(-1));
    if(!done||!pending||(+pending[1]===1)!==(pending[2]==='action'))return null;
    const numbers=done[1]?done[1].split(', ').map(Number):[];
    if(numbers.some((n,i)=>i&&n<=numbers[i-1]))return null;
    return {numbers,left:+pending[1]};
  }
  const failureChecks={
    market:'Confirm the market and interval before dependent edits.',
    replay:'Confirm the replay date and market.',
    indicator:'Check existing indicators and free slots.',
    drawing:'Check for an existing drawing at the requested level.',
    view:'Check the current view before repeating a relative adjustment.',
    switch:'Check the current switch setting.'
  };
  // Only accept the complete, numbered recoveryReport emitted by pet-tasks.
  // Keep the status and original/preview mapping, never the action label,
  // adapter prose, prices, private layout names or an executable request.
  function itemisedChartReport(raw,at){
    if(typeof raw!=='string'||raw.length>24000||!Number.isFinite(at))return null;
    const lines=raw.trimEnd().split(/\r?\n/);
    const header=/^Original chart steps • (\d{1,2}) completed, (\d{1,2}) pending, (\d{1,2}) excluded\.$/.exec(lines.shift());
    const footer=/^(\d{1,3}) seconds left\. (Preview unchanged|Nothing queued)\.$/.exec(lines.pop());
    if(!header||!footer||+footer[1]>120)return null;
    const [completed,pending,excluded]=header.slice(1).map(Number),queued=footer[2]==='Preview unchanged';
    if(completed+pending+excluded>99||!pending&&!excluded)return null;
    const rows=[];
    if(excluded&&lines.pop()!=='Excluded actions will not run with this preview.')return null;
    const next=pending&&/^(Next|Next after preview) • original step ([1-9]\d?) • .+\. Say “apply next chart step” once, then check the chart\.$/.exec(lines.pop());
    if(pending&&(!next||(next[1]==='Next')!==queued))return null;
    if(!queued&&lines.pop()!==(pending?'Say “preview chart recovery step by step” to queue only the unfinished actions.':'Undo a skip or discard unfinished chart steps.'))return null;
    if(lines.length!==completed+pending+excluded)return null;
    const reasons=[
      ['save','Save was skipped. Check the finished view and layout name before approving a write.'],
      ['target','Not attempted. Confirm the requested chart or replay opened before this edit.'],
      ['zoom','Not attempted. Keep the zoom sequence in order to avoid an extra zoom.'],
      ['study','Not attempted. Verify the earlier indicator and period first.'],
      ['unverified','Indicator was not verified. Check the period and free slots before adding it again.']
    ];
    for(const line of lines){
      const row=/^([1-9]\d?)\. (.+)$/.exec(line);
      if(!row||+row[1]<=(rows.at(-1)?.n||0))return null;
      const n=+row[1],body=row[2];
      if(/^Completed • .+\. Already applied, do not repeat\.$/.test(body))rows.push({n,status:'completed'});
      else if(/^Excluded • .+\. .+$/.test(body))rows.push({n,status:'excluded'});
      else{
        const item=/^(Retry|Preview) ([1-9]\d?) • [^•]+ • (.+)$/.exec(body);
        if(!item||(item[1]==='Preview')!==queued)return null;
        const check=Object.keys(failureChecks).find(k=>item[3]==='Failed with no detected chart change. '+failureChecks[k]+
          (+item[2]>1?' Keep earlier unfinished steps in order.':''));
        const reason=reasons.find(([,message])=>message===item[3])?.[0]||(check?'failed':null);
        if(!reason)return null;
        rows.push({n,status:['failed','unverified'].includes(reason)?reason:'skipped',reason,index:+item[2],check});
      }
    }
    const open=rows.filter(r=>r.index).sort((a,b)=>a.index-b.index);
    if(open.length!==pending||open.some((r,i)=>r.index!==i+1)||pending&&open[0].n!==+next[2]||
      rows.filter(r=>r.status==='completed').length!==completed)return null;
    return {rows,queued,at,until:at+1000*Number(footer[1])};
  }
  function reportGroupRequest(text){
    const group=/^(?:compare|check|review|did|retry|repeat|should i retry) (?:the )?(?:(original|reported|retry|preview) )?steps (#?\d.{0,145}?)(?: (?:work|fail|run|finish))?$/.exec(text);
    if(group)return {ids:originalNumbers(group[2],2),numbering:group[1]||'original'};
    const mixed=/^compare (original|retry|preview) step #?([1-9]\d?) (?:with|and|to|against) (original|retry|preview) step #?([1-9]\d?)$/.exec(text);
    if(mixed)return {refs:[[mixed[1],+mixed[2]],[mixed[3],+mixed[4]]]};
    if(/^(?:show|repeat|explain) (?:the |my )?(?:reported step comparison|compared steps|step comparison)$/.test(text))return {mode:'summary'};
    if(/^(?:what (?:is|remains) uncertain|what (?:don't|do not) we know|which (?:of those|steps) (?:might have run|remain uncertain)|what does (?:the |this )?report prove)$/.test(text))return {mode:'uncertain'};
    if(/^(?:group (?:the )?(?:reported |pending |selected )?steps by (?:check|prerequisite)|which steps (?:share a check|need the same check)|show (?:the )?(?:shared checks|checks by topic))$/.test(text))return {mode:'checks'};
    if(/^(?:what should i check before (?:them|those steps)|did (?:the )?earlier steps block (?:them|these|those)|which (?:steps|ones) depend on earlier steps|what are their prerequisites)$/.test(text))return {mode:'prior'};
    if(/^(?:which (?:of those|ones) (?:should i skip|are safe to repeat)|can i (?:retry|repeat) (?:them|those steps)|which steps risk duplicates)$/.test(text))return {mode:'repeat'};
    const subset=/^which (?:of those|of these|of them|compared steps) (?:were |are )?(completed|pending|excluded|skipped|unverified|failed)$/.exec(text);
    if(subset)return {mode:'subset',status:subset[1]};
    if(/^(?:show (?:the )?(?:selected|compared) steps in (?:retry|preview|reported) order|what order were they in)$/.test(text))return {mode:'order'};
    if(/^(?:back to (?:the )?full report|clear (?:the )?(?:reported )?step comparison|include all reported steps)$/.test(text))return {mode:'all'};
    const topic=/^(?:show|which steps (?:need|involve)) (?:the )?(indicator|drawing|market|replay|view|zoom|switch|layout|target) checks?$/.exec(text);
    return topic?{mode:'checks',topic:topic[1]}:null;
  }
  function reportGroup(req,report,detail,label){
    const {rows,queued}=report;
    const queue=queued?'preview':'retry';
    const check=r=>r.check||({save:'layout',target:'target',zoom:'zoom',study:'indicator',unverified:'indicator'})[r.reason];
    if(req.numbering||req.refs){
      if(!req.ids&&!req.refs)return 'Use 2 to 20 distinct original numbers or an ascending range. No selection changed.';
      const refs=req.refs||req.ids.map(id=>[req.numbering,id]);
      if(refs.some(([type])=>!['original','reported',queue].includes(type)))return 'That report used '+queue+' numbers. The comparison is unchanged.';
      const found=refs.map(([type,n])=>rows.find(r=>(type===queue?r.index:r.n)===n));
      if(found.some(r=>!r)){
        const missing=refs.filter((_,i)=>!found[i]).map(([type,n])=>type+' '+n);
        return 'Not listed in this report • '+missing.join(', ')+'. An absent number does not prove failure or skipping. The comparison is unchanged.';
      }
      if(found[0]===found[1])return 'Both references identify the same reported action. '+detail(found[0])+' No second action was recorded by those references.';
      report.compared=found.map(r=>r.n);
    }
    if(req.mode==='all')delete report.compared;
    const selected=report.compared?report.compared.map(n=>rows.find(r=>r.n===n)):rows;
    const pending=selected.filter(r=>r.index).sort((a,b)=>a.index-b.index);
    const title=(report.compared?'Compared':'All reported')+' original steps • '+selected.map(r=>r.n).join(', ')+'.';
    const ids=pool=>pool.map(r=>r.n).join(', ')||'none';
    const lines=[title];
    if(req.mode==='subset'){
      const matching=req.status==='pending'?pending:selected.filter(r=>r.status===req.status);
      lines.push(matching.length?matching.map(detail).join('\n'):'No '+req.status+' steps in this comparison.');
    }else if(req.mode==='checks'){
      const groups=new Map();
      for(const r of pending){
        const key=check(r);
        if(req.topic&&key!==req.topic)continue;
        if(!groups.has(key))groups.set(key,[]);
        groups.get(key).push(r);
      }
      for(const [key,pool] of groups)lines.push(key+' check • '+ids(pool)+'. '+pool.map(r=>r.status).join(', ')+'.');
      if(!groups.size)lines.push('No matching checks were explicitly reported in this selection.');
      else lines.push('A shared check does not prove the same target or a common cause.');
    }else if(req.mode==='uncertain'){
      lines.push('Unverified outcomes • '+ids(selected.filter(r=>r.status==='unverified'))+'. A missing confirmation cannot rule out an existing indicator.',
        'Excluded • '+ids(selected.filter(r=>r.status==='excluded'))+'. Earlier execution is unknown.',
        'Failures with no detected chart change • '+ids(selected.filter(r=>r.status==='failed'))+'. This is not a live state check.',
        'Explicitly skipped • '+ids(selected.filter(r=>r.status==='skipped'))+'.');
    }else if(req.mode==='prior'||req.mode==='order'){
      const earlier=rows.filter(r=>r.index&&pending.length&&r.index<pending.at(-1).index&&!pending.includes(r)).sort((a,b)=>a.index-b.index);
      lines.push(pending.length?'Reported '+queue+' order • '+pending.map(label).join(', ')+'.':'No pending items here.');
      if(earlier.length)lines.push('Earlier pending originals outside this comparison • '+ids(earlier)+'.');
      if(req.mode==='prior'){
        const blocked=pending.filter(r=>r.status==='skipped');
        lines.push(...blocked.map(detail),'Order alone does not establish which numbered step caused a later skip.');
      }
    }else if(req.mode==='repeat'){
      lines.push('Keep completed originals out • '+ids(selected.filter(r=>r.status==='completed'))+'.',
        'Check for existing drawings or indicators • '+ids(pending.filter(r=>['indicator','drawing'].includes(check(r))&&r.status!=='skipped'))+'.',
        'Review relative adjustments • '+ids(pending.filter(r=>['view','zoom'].includes(check(r))))+'.',
        'This comparison cannot certify that repeating any action is safe.');
    }else{
      lines.push(...selected.map(detail),'Ask “which steps share a check?” or “what remains uncertain?”.');
    }
    return lines.join('\n');
  }
  function reportFollowup(q,report,now,question){
    const words=['','one','two','three','four','five','six','seven','eight','nine','ten','eleven','twelve'];
    const text=q.replace(/^(?:and |so |please |can you |could you )+/,'')
      .replace(/\b(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\b/g,w=>words.indexOf(w));
    const lookup=/^(?:what about|what happened to|which original step is|what is|explain|did|why was|why did|was|check|inspect|show) (?:the )?(?:(original|retry|preview) )?step (?:number )?#?([1-9]\d?)(?: (?:fail|run|finish|work|failed|skipped|excluded|completed|attempted|safe to retry))?$/.exec(text);
    const nav=/^(?:(?:show|inspect|explain) (?:the )?)?(first|next|previous|last) (pending|skipped|failed|unverified|completed|excluded|reported) step$/.exec(text);
    const list=/^(?:show (?:the )?|which (?:steps |ones )(?:were |are )?|what )(completed|worked|failed|skipped|unverified|excluded|pending|was skipped|didn't run|weren't attempted|needs checking)(?: steps)?$/.exec(text);
    const focus=/^(?:why (?:was (?:it|that step) skipped|did (?:it|that step) fail)|what should i (?:check|verify) for (?:it|that step)|what blocked that step|which original step is that)$/.test(text);
    const status=/^(?:what happened|what did you finish|what is left|what remains|what was completed|what is queued|is anything queued|how long (?:is left|do i have)|what (?:now|next)|show (?:the )?(?:retry order|step mapping|recovery summary)|which numbers should i use|what should i check first)$/.test(text);
    const retry=RETRY.test(q)||/^(?:again|repeat|redo|retry|run again|try again|repeat that|do it again|should i retry|is it safe to retry)(?: (?:only |just )?(?:(?:original|preview|retry) )?(?:step #?\d+|it|that step|those steps|them|the rest|the whole thing))?$/.test(text);
    const group=reportGroupRequest(text);
    if(!lookup&&!nav&&!list&&!focus&&!status&&!retry&&!group)return null;
    if(!Number.isFinite(now)||now<(report.checked??report.at)||now>=report.until)report.expired=true;
    report.checked=now;
    const {rows,queued}=report,open=rows.filter(r=>r.index).sort((a,b)=>a.index-b.index);
    const label=r=>'Original step '+r.n+(r.index?' → '+(queued?'preview':'retry')+' '+r.index:'');
    const detail=r=>label(r)+' • '+({
      completed:'Completed in the report. Leave it out of any retry.',
      excluded:'Excluded from that selection. Exclusion alone does not establish whether it ran earlier.',
      save:'Save skipped. Check the final view and intended layout name before any write.',
      target:'Not attempted. Check that the intended chart or replay opened first.',
      zoom:'Not attempted. Check the zoom sequence before any further adjustment.',
      study:'Not attempted. Check the earlier indicator and period first.',
      unverified:'Indicator not verified. Check the period, existing copies and free slots before adding anything.',
      failed:'Reported failure with no detected chart change. '+failureChecks[r.check]
    })[r.reason||r.status];
    const reply=message=>message+' '+(report.expired?'The reported window has expired or the clock changed. These are historical results only.':
      'About '+Math.ceil((report.until-now)/1000)+' seconds remain by the report clock. I haven’t checked the live chart.')+' Nothing repeated.';
    if(group)return reply(reportGroup(group,group.mode==='all'&&question?{...report}:report,detail,label));
    if(lookup||nav||focus){
      let row;
      if(lookup){
        const index=lookup[1]&&lookup[1]!=='original';
        if(index&&lookup[1]!== (queued?'preview':'retry'))return reply('That report used '+(queued?'preview':'retry')+' numbers. Choose an original step to avoid mixing lists.');
        row=rows.find(r=>(index?r.index:r.n)===+lookup[2]);
      }else if(nav){
        const pool=nav[2]==='pending'?open:rows.filter(r=>nav[2]==='reported'||r.status===nav[2]);
        const index=pool.findIndex(r=>r.n===report.focus);
        row=nav[1]==='first'?pool[0]:nav[1]==='last'?pool.at(-1):index<0?null:pool[index+(nav[1]==='next'?1:-1)];
      }else row=rows.find(r=>r.n===report.focus);
      if(!row)return reply('No matching reported step there. The selection is unchanged. Say “show step mapping” for reported numbers.');
      report.focus=row.n;
      return reply(detail(row));
    }
    if(list){
      const kind=({worked:'completed','was skipped':'skipped',"didn't run":'skipped',"weren't attempted":'skipped','needs checking':'pending'})[list[1]]||list[1];
      const pool=kind==='pending'?open:rows.filter(r=>r.status===kind);
      return reply(pool.length?pool.map(detail).join('\n'):'No steps were explicitly reported as '+kind+'.');
    }
    const numbered=status=>rows.filter(r=>r.status===status).map(r=>r.n).join(', ')||'none';
    return reply('Reported completions • '+numbered('completed')+'. Excluded • '+numbered('excluded')+'. '+
      (queued?'The report described a preview.':'The report said nothing was queued.')+
      (open.length?'\n'+open.map(detail).join('\n'):' No pending steps in that selection.')+
      (retry?' A report is not permission to repeat an action. Check the current chart first.':''));
  }
  function breakdown(q,result,archived=false){
    const step=/^(?:did (?:you (?:finish|complete) )?step #?([1-9]\d?)(?: (?:work|finish|run|fail|go through))?|(?:what about|what happened to|status of) step #?([1-9]\d?))$/.exec(q);
    const retry=/^(?:retry|repeat|redo|run again|try again)(?: just| only)? (?:step #?\d+|(?:the )?(?:missing|failed|unfinished|remaining) (?:steps|ones|parts)|the whole thing)$/.test(q);
    const summary=/^(?:what (?:worked|failed|ran|didn'?t work|went through|got done|was skipped|is left|remains|still needs doing)|what did you (?:finish|complete|skip|manage to do)|which (?:steps|parts) (?:worked|ran|failed|didn'?t work|were skipped|are left|are unfinished|are done|went through)|how many (?:steps|parts) (?:worked|ran|are left|are done|are unfinished)|where did (?:you|it) stop|did (?:anything|any of it) (?:work|run|go through))$/.test(q);
    if(!step&&!retry&&!summary)return null;
    const rec=result.receipt;
    if(!rec)return 'I don’t have an itemised chart report for that request. I can’t separate completed, failed and skipped steps. '+nextStep(result);
    const number=step&&Number(step[1]||step[2]);
    const lead=number?(rec.numbers.includes(number)?'The chart report listed step '+number+' as completed.':'Step '+number+' wasn’t listed as completed. I can’t tell whether it ran.'):
      (rec.numbers.length?'The chart report listed '+rec.numbers.length+' completed '+(rec.numbers.length===1?'step':'steps')+' — '+rec.numbers.join(', ')+'.':'The chart report listed no completed steps.');
    return (retry?'I didn’t repeat any actions. ':'')+lead+' It recorded '+rec.left+' unfinished chart '+(rec.left===1?'action':'actions')+
      '. Unfinished can mean failed or skipped.'+(archived?'':' Say “show chart recovery report” for the original numbers if it’s still available.');
  }
  // A missing number can also denote a non-chart step. Only partition
  // numbers the user supplied. Never generate a retry from the complement.
  function originalNumbers(raw,min){
    const text=raw.replace(/#(?=\d)/g,'');
    const span=/^([1-9]\d?) (?:through|to) ([1-9]\d?)$/.exec(text);
    if(span&&+span[2]>+span[1]&&+span[2]-span[1]<20)
      return Array.from({length:+span[2]-span[1]+1},(_,i)=>+span[1]+i);
    if(!/^[1-9]\d?(?:(?:, ?|,? and | & )[1-9]\d?){0,19}$/.test(text))return null;
    const ids=text.match(/\d+/g).map(Number);
    return ids.length>=min&&new Set(ids).size===ids.length?ids:null;
  }
  function selectOriginals(rec,ids,focus){
    if(rec.selection){
      const history=rec.past??=[];
      history.push({ids:rec.selection,focus:rec.focus});
      if(history.length>10)history.shift();
    }
    rec.future=[];
    rec.selection=ids;
    rec.focus=focus;
  }
  function editOriginals(text,rec,expired,question){
    const replace=/^(?:replace|swap|change) (?:original )?step #?([1-9]\d?) (?:with|for|to) (?:original )?(?:step )?#?([1-9]\d?) in (?:the |my )?(?:step )?comparison$/.exec(text);
    const correct=/^(?:no,? |sorry,? |actually,? )?(?:i meant|make that) (?:original )?step #?([1-9]\d?)(?:,? not (?:step )?#?([1-9]\d?))?$/.exec(text);
    const edit=/^(add|remove|drop|include|exclude) (?:original )?steps? (.{1,125}) (?:to|from|in) (?:the |my )?(?:step )?comparison$/.exec(text);
    const limit=/^keep only (confirmed|completed|unconfirmed|uncertain) steps(?: in (?:the |my )?(?:step )?comparison)?$/.exec(text);
    const order=/^(?:sort (?:the |my )?step comparison|put (?:the )?comparison in (?:original|numerical) order)$/.test(text);
    const history=/^(undo|redo) (?:the |my |last )?step comparison(?: (?:edit|change))?$/.exec(text);
    const audit=/^(?:does (?:the |my )?(?:step )?comparison cover everything|what (?:does|can) (?:the |this )?(?:receipt|step comparison) (?:prove|confirm)|which completed steps (?:are missing|did i leave out))$/.test(text);
    const selected=/^(?:show|read|repeat) (?:my |the )?(?:selected|compared) (?:original )?(?:steps|numbers)$/.test(text);
    if(!replace&&!correct&&!edit&&!limit&&!order&&!history&&!audit&&!selected)return null;
    const ids=rec.selection;
    const stop=s=>s+' I haven’t repeated any steps. '+(expired||'The comparison is unchanged.');
    if(!ids)return stop('Choose original numbers first, for example “compare steps 1 to 4”.');
    const title=(list,focus)=>'Compared original steps — '+list.join(', ')+'.'+(list.includes(focus)?' Selected step '+focus+'.':'');
    if(selected)return title(ids,rec.focus)+(expired?' '+expired:'');
    if(audit){
      const outside=rec.numbers.filter(n=>!ids.includes(n));
      const missing=ids.filter(n=>!rec.numbers.includes(n));
      return [title(ids,rec.focus),outside.length?'Completed steps outside your comparison — '+outside.join(', ')+'.':'All recorded completions are included.',
        'You chose '+missing.length+' unconfirmed numbers. The receipt counts '+rec.left+' unfinished chart actions but does not identify their numbers.',
        missing.length===rec.left?'Even matching counts do not prove the lists correspond.':'These counts refer to different things.',
        expired||'Say “show chart recovery report” to check the original entries.'].join(' ');
    }
    if(expired)return stop('I can only review the archived report.');
    let next,focus=rec.focus;
    if(history){
      const source=history[1]==='undo'?rec.past:rec.future;
      if(!source?.length)return stop('No step comparison to '+history[1]+'.');
      const previous=source.at(-1);
      next=previous.ids;focus=previous.focus;
    }else if(replace||correct){
      const old=replace?+replace[1]:correct[2]?+correct[2]:rec.focus;
      const n=replace?+replace[2]:+correct[1];
      if(!ids.includes(old))return stop('Name the original step to replace, for example “I meant step 4, not step 2”.');
      next=ids.map(x=>x===old?n:x);
      if(focus===old||correct)focus=n;
    }else if(edit){
      const numbers=originalNumbers(edit[2],1);
      if(!numbers)return stop('Use distinct original numbers or an ascending range.');
      if(edit[1]==='add'||edit[1]==='include')next=ids.concat(numbers);
      else{
        if(numbers.some(x=>!ids.includes(x)))return stop('One of those numbers is outside the current comparison.');
        next=ids.filter(x=>!numbers.includes(x));
      }
    }else if(limit){
      const confirmed=/^(confirmed|completed)$/.test(limit[1]);
      next=ids.filter(n=>rec.numbers.includes(n)===confirmed);
    }else next=[...ids].sort((a,b)=>a-b);
    if(!next.length||next.length>20||new Set(next).size!==next.length)return stop('Keep 1 to 20 distinct original step numbers.');
    if(!next.includes(focus))focus=undefined;
    if(question)return stop('Preview only. '+title(next,focus));
    if(!history&&next.join(',')===ids.join(','))return stop('Those numbers are already selected.');
    if(history){
      const undo=history[1]==='undo';
      (undo?rec.past:rec.future).pop();
      (undo?rec.future:rec.past).push({ids,focus:rec.focus});
      rec.selection=next;rec.focus=focus;
    }else selectOriginals(rec,next,focus);
    return title(next,focus)+' Comparison only. '+receiptReview('show step comparison',rec,expired);
  }
  function receiptReview(q,rec,expired,question=false){
    const words=['zero','one','two','three','four','five','six','seven','eight','nine','ten','eleven','twelve'];
    const text=q.replace(/^(?:and |so |please |could you |can you )+/,'')
      .replace(/\b(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\b/g,w=>words.indexOf(w));
    const group=/^(compare|check|review|what about|did|should i retry|can i repeat|retry|repeat) (?:the )?(original |retry )?steps (#?\d.{0,149}?)(?: (?:work|run|finish|go through|fail))?$/.exec(text);
    const nav=/^(?:(?:show|inspect|explain|check) (?:me )?)?(?:the )?(first|last|next|previous) (unconfirmed|uncertain|completed|confirmed|selected) (?:original )?step$/.exec(text);
    const view=/^(?:which (?:of (?:those|these|them)|selected steps) (?:are |were )?(?:confirmed|unconfirmed|uncertain|completed|safe to retry|should i skip|need checking)|(?:repeat|show) (?:the )?step comparison|(?:can|should) i (?:retry|repeat) (?:them|those|those steps)|(?:retry|repeat) (?:them|those steps|the unconfirmed steps))$/.test(text);
    if(!group&&!nav&&!view)return editOriginals(text,rec,expired,question);
    if(group){
      if(group[2]==='retry ')return 'Retry numbers are local to a remaining selection. I haven’t repeated anything. '+(expired||'Say “show chart recovery report” to look up the original numbers.');
      const ids=originalNumbers(group[3],2);
      if(!ids)
        return 'Nothing repeated. Choose two to twenty distinct original numbers, or an ascending range such as “compare steps 2 to 5”.';
      if(!expired&&rec.selection?.join(',')!==ids.join(','))selectOriginals(rec,ids);
      else if(expired)return receiptReview('show step comparison',{...rec,selection:ids},expired);
      else delete rec.focus;
    }
    const allDone=nav&&/^(?:completed|confirmed)$/.test(nav[2])&&!rec.selection;
    const ids=allDone?rec.numbers:rec.selection;
    if(!ids)return 'I haven’t repeated anything. Choose original numbers first, for example “compare steps 1 and 3”. '+(expired||'The summary alone does not identify the unfinished step numbers.');
    const done=ids.filter(i=>rec.numbers.includes(i)),unknown=ids.filter(i=>!rec.numbers.includes(i));
    if(nav){
      const pool=nav[2]==='selected'?ids:/^(?:completed|confirmed)$/.test(nav[2])?done:unknown;
      const index=ids.indexOf(rec.focus);
      const n=nav[1]==='first'?pool[0]:nav[1]==='last'?pool.at(-1):
        nav[1]==='next'?pool.find(i=>ids.indexOf(i)>index):
        pool.slice().reverse().find(i=>index<0||ids.indexOf(i)<index);
      if(!n)return 'No '+nav[1]+' '+nav[2]+' step in this list. The selection is unchanged.'+(expired?' '+expired:'');
      return recoveryAdvice('what about original step '+n,rec,expired);
    }
    const message=['I haven’t repeated anything.'];
    if(done.length)message.push('Confirmed original steps — '+done.join(', ')+'. Leave them out of a retry.');
    if(unknown.length)message.push('Unconfirmed original numbers — '+unknown.join(', ')+'. Their absence does not prove failure, skipping or even that they were chart actions.');
    message.push('The full report counted '+rec.left+' unfinished chart '+(rec.left===1?'action.':'actions.'));
    if(expired)message.push(expired);
    else if(unknown.length)message.push('Say “first unconfirmed step” to inspect it, then “show chart recovery prerequisites” before choosing what to retry.');
    if(!expired)message.push('Say “what does the receipt prove?”'+(ids.length>1?' or “remove step '+ids[0]+' from the comparison”':'')+'.');
    return message.join(' ');
  }
  // The footer gives original completed numbers, never retry indices or the
  // current chart snapshot. Point to the live inspection instead of guessing.
  function recoveryAdvice(q,rec,expired){
    const words=['zero','one','two','three','four','five','six','seven','eight','nine','ten'];
    const normalized=q.replace(/^(?:and |so |can you |could you |please )+/,'')
      .replace(/\bstep (?:number )?([a-z]+)\b/g,(m,n)=>words.includes(n)?'step '+words.indexOf(n):m);
    const step=/^(?:why did|what stopped|what blocked|what happened to|what about|did|should i (?:repeat|retry)|can i retry|is) (?:original )?step #?([1-9]\d?)(?: (?:fail|stop|run|finish|work|go through|get skipped|blocked|done|missing|safe to retry))?$/.exec(normalized);
    const focus=/^(?:why (?:did (?:it|that|that step) fail|was (?:it|that|that step) skipped)|what blocked (?:it|that step)|(?:can|should) i (?:retry|repeat) (?:it|that one|that step))$/.test(normalized);
    const number=step?Number(step[1]):focus?rec.focus:null;
    const direct=number||/^(?:how (?:long (?:do i have|is left|can i wait)(?: to (?:recover|retry))?|much time (?:is left|do i have))|(?:can i still (?:retry|recover)|is (?:the )?recovery (?:still available|expired))|has (?:the )?chart changed|does (?:the )?chart still match|which (?:numbers|step numbers) (?:do|should) i use|why (?:are the numbers different|did the step numbers change)|(?:how (?:do|can) i )?(?:retry|review|resume|recover) (?:only (?:the )?(?:failed (?:steps|actions)|indicators|drawings|tools|views)|without (?:saving|changing the view|repeating (?:anything|completed steps))|one step at a time|step by step)|what (?:was skipped and why|failed and why|are the risks|warnings are there))$/.test(normalized);
    if(!direct)return null;
    if(number)rec.focus=number;else delete rec.focus;
    const done=number&&rec.numbers.includes(number);
    const status=number?(done?'The chart report listed step '+number+' as completed. Leave it out of a retry.':
      'Step '+number+' wasn’t listed as completed. I can’t tell whether it ran.'):'';
    if(expired)return [status,expired].filter(Boolean).join(' ');
    if(number)return status+' Say “explain chart recovery step '+number+'” to inspect its original entry if available.';
    if(/numbers/.test(normalized))return 'Original numbers refer to the full request. Retry numbers count only the remaining selection. Say “show chart recovery report” to match them before choosing a step.';
    if(/risks|warnings/.test(normalized))return 'Say “audit chart recovery warnings” to inspect the remaining setup without scheduling a retry.';
    if(/and why/.test(normalized))return 'Say “explain unfinished chart steps” to check which actions failed and which were skipped. This list uses retry numbers.';
    if(/only |without |step by step|one step at a time/.test(normalized)){
      const group=/\b(indicators|drawings|tools|views)$/.exec(normalized);
      const command=group?'preview unfinished '+group[1]+' only':
        /only (?:the )?failed/.test(normalized)?'preview failed chart actions only':
        /without saving/.test(normalized)?'preview unfinished chart steps without saves':
        /without changing/.test(normalized)?'preview unfinished chart steps without view changes':
        /step by step|one step at a time/.test(normalized)?'preview chart recovery step by step':'preview unfinished chart steps';
      return 'I haven’t repeated anything. Say “'+command+'” to review that selection if the chart still matches. Check prerequisites before approving.';
    }
    return 'The original recovery window lasts two minutes. Say “summarize unfinished chart steps” to check the remaining time and whether the chart still matches. Asking here does not extend it.';
  }
  const WHAT={price:'price',past:'price',levels:'levels',range:'daily range',why:'reason for the move',news:'calendar',heads:'headlines',gap:'distance'};
  const NEXT=/^(?:(?:so|and|ok|okay|then)[, ]+)?(?:what (?:now|next|should i (?:check|do|try)|can i (?:check|do|try)|do i (?:check|do|try))(?: next| first| instead)?|how (?:can|do) (?:i|we) (?:fix|resolve|recover from) (?:this|it|that)|where (?:should i|do i) (?:look|check)|what(?:'s| is) (?:the |my )?next step)$/;

  const HISTORY=/^(?:how many (?:times (?:did you|have you) (?:try|tried|attempted)(?: (?:it|that))?|attempts(?: so far| did (?:it|that) take)?|tries(?: so far)?)|(?:was (?:it|that) (?:the )?)?same (?:error|problem|issue)(?: again)?|did (?:it|that) fail (?:again|for the same reason)|why (?:does|did) (?:it|that|this) keep failing)$/;
  const ALTERNATIVE=/^(?:what else (?:can|could|should) (?:i|we) (?:try|check|do)|(?:is there )?another way(?: to (?:check|try|do) (?:this|that|it))?|any other (?:ideas|options)|what (?:if|when) (?:it|that) (?:still fails|fails again|still doesn'?t work))$/;
  function attempts(result){
    const count=result.count;
    if(result.ok)return count===1?'I recorded one successful attempt.':'It worked on attempt '+count+' after '+(count-1)+' failed '+(count===2?'attempt.':'attempts.');
    if(count===1)return 'I recorded one failed attempt. I have no earlier result to compare it with.';
    const comparison=result.same==null?'I can’t compare the last two errors.':result.same?'The last two reported the same message.':'The latest message differs from the previous one.';
    return 'I recorded '+count+' failed attempts. '+comparison;
  }

  // Preserve only coarse observations for an explicit retry chain. The
  // provider's wording, market, private request and account never enter it.
  function retrySignal(result){
    if(result.ok)return 'success';
    if(!result.why||result.why.length>=240)return 'unclassified';
    const reason=flat(result.why);
    if(/\b(?:rate limit(?:ed)?|too many requests|quota|429)\b/.test(reason))return 'rate limit';
    if(/\b(?:permission|access denied|unauthori[sz]ed|forbidden|401|403)\b/.test(reason))return 'access';
    if(/\b(?:offline|network|connection|timed? out|timeout)\b/.test(reason))return 'connection';
    if(/\b(?:stale|out of date|delayed|old quote)\b/.test(reason))return 'freshness';
    if(/\b(?:calendar|headlines?|candles?)\b/.test(reason))return /calendar/.test(reason)?'calendar':/headline/.test(reason)?'headlines':'candles';
    return 'unclassified';
  }
  const retryHints={
    'rate limit':'Pause retries and check when the data provider allows another request.',
    access:'Check access to this data with the account owner before trying again.',
    connection:'Check whether other desk data is updating. If several feeds have stopped, check your connection before retrying.',
    freshness:'Compare the last update time with the market session and another quote.',
    calendar:'Check the calendar date, time zone and event filters.',
    headlines:'Check the news feed and the time of its latest publication.',
    candles:'Check that the chart has recent candles and that replay is off.',
    unclassified:'The report was missing, incomplete or unclear. Check the original response before deciding what to do.',
    success:'No further retry is needed for that successful attempt.'
  };
  function rememberRetry(result,prior,at){
    const signal=retrySignal(result);
    // Carry only named manual checks into the next explicit attempt. A stale
    // review cannot attach a new outcome to a previously reported check.
    const priorRows=prior?.trail?.slice(-7)||[];
    if(priorRows.length&&(prior.reviewExpired||!Number.isFinite(at-prior.reportedAt)||at<prior.reportedAt||at-prior.reportedAt>=120000))
      for(let i=0;i<priorRows.length;i++)priorRows[i]={n:priorRows[i].n,signal:priorRows[i].signal};
    result.trail=[...priorRows,{n:result.count,signal}];
    result.reportedAt=at;
    // Recognise an explicit relative interval, never guess a provider reset
    // from an HTTP code, a bare number or a quoted clock time.
    if(signal!=='rate limit'||!Number.isFinite(at))return;
    const delay=/(?:^|[.;:,]\s*)(?:please )?(?:retry|try again|wait) (?:in |after |for )?([1-9]\d{0,4}) (seconds?|minutes?|hours?)\.?$/i.exec(result.why);
    if(!delay)return;
    const seconds=+delay[1]*({s:1,m:60,h:3600})[delay[2][0].toLowerCase()];
    if(seconds<=86400)result.waitSeconds=seconds;
  }
  function retryTiming(result,at){
    if(result.ok)return 'The last attempt succeeded. No retry is needed.';
    if(!result.waitSeconds)return 'The last report gave no clear retry interval. '+alternative(result);
    const elapsed=at-result.reportedAt;
    if(!Number.isFinite(elapsed)||elapsed<0||at<(result.lastClock??result.reportedAt))result.clockChanged=true;
    if(result.clockChanged)return 'The clock changed. Check the provider’s current limit before retrying.';
    result.lastClock=at;
    const left=result.waitSeconds-Math.floor(elapsed/1000);
    return left>0?'The last report asked for a wait. '+left+' more '+(left===1?'second':'seconds')+' before retrying.':
      'The stated wait has elapsed. The provider may still limit requests. Say “try again” for a fresh attempt.';
  }
  // Compare the reported signals, including intermediate attempts. A repeated
  // category is evidence for a useful check, never proof of the cause.
  function numberedRetry(q){
    const names=['zero','one','two','three','four','five','six','seven','eight','nine','ten','eleven','twelve'];
    return q.replace(/^(?:please |can you |could you )/,'')
      .replace(/\b(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\b/g,w=>names.indexOf(w));
  }
  function retryComparison(text,result,question){
    const pair=/^(?:compare|what changed between) (?:attempts?|tries|try) #?([1-9]\d{0,5}) (?:with|to|and|vs) (?:(?:attempt|try) )?#?([1-9]\d{0,5}|latest|last)$/.exec(text);
    if(pair)return {ids:[+pair[1],Number(pair[2])||result.count]};
    if(/^compare (?:the )?(?:first and (?:the )?(?:latest|last)|last 2) (?:attempts|tries)$/.test(text))
      return {ids:[text.includes('first')?1:result.count-1,result.count]};
    if(/^compare (?:that|this|the selected) (?:attempt|try) (?:to|with) (?:the )?(?:latest|last)(?: (?:attempt|try))?$/.test(text))
      return {ids:[result.retryFocus,result.count]};
    if(/^(?:show|read|repeat) (?:the |my )?(?:attempt|retry) comparison$/.test(text))return {ids:result.retryPair};
    const replace=/^(?:(?:no|sorry|actually),? )?(?:i meant|make that) attempt #?([1-9]\d{0,5})(?:,? not (?:attempt )?#?([1-9]\d{0,5}))?$/.exec(text);
    if(replace&&result.retryPair){
      const old=replace[2]?+replace[2]:result.retryPair[1];
      return {ids:result.retryPair.includes(old)?result.retryPair.map(n=>n===old?+replace[1]:n):null,trial:question};
    }
    if(/^(?:what (?:keeps failing|keeps going wrong|should i check first)|which (?:error|problem|failure) (?:keeps coming back|happened most often)|(?:show|rank) (?:my |the )?retry checks|why (?:should i|do i need to) stop retrying)$/.test(text))return {checks:true};
    return null;
  }
  function compareRetrySignals(req,result,at){
    const rows=result.trail,latest=rows.at(-1);
    if(req.checks){
      if(result.ok)return 'Attempt '+latest.n+' succeeded. '+retryHints.success;
      const groups=new Map();
      for(const {n,signal} of rows){
        if(!groups.has(signal))groups.set(signal,[]);
        groups.get(signal).push(n);
      }
      const ranked=[...groups].sort(([a,x],[b,y])=>Number(b===latest.signal)-Number(a===latest.signal)||y.length-x.length||y.at(-1)-x.at(-1));
      const max=Math.max(...ranked.filter(([signal])=>signal!=='unclassified').map(([,ids])=>ids.length),0);
      const top=ranked.filter(([signal,ids])=>signal!=='unclassified'&&ids.length===max).map(([signal])=>signal);
      const intro=(rows[0].n>1?'Latest eight attempts only. ':'')+(max>1?'Most frequent classified signals • '+top.join(', ')+' ('+max+' each). ':'No repeated classified signal. ')+
        'Check the latest report first. Earlier signals may have cleared.';
      return [intro,...ranked.map(([signal,ids])=>signal+' • '+(ids.length===1?'attempt ':'attempts ')+ids.join(', ')+'. '+
        (signal==='rate limit'&&signal===latest.signal&&result.waitSeconds?retryTiming(result,at):retryHints[signal])),
        'These reports do not establish the cause. Nothing repeated.'].join('\n');
    }
    const [a,b]=req.ids||[];
    if(a==null)return 'Name both attempts, for example “compare attempts 1 and 2”. Nothing repeated.';
    if(a>=b||a<rows[0].n||b>latest.n)return 'Choose two different attempts in order from '+rows[0].n+' through '+latest.n+'. The selection is unchanged.';
    const range=rows.filter(r=>a<=r.n&&r.n<=b),start=range[0].signal,end=range.at(-1).signal;
    const signals=range.filter((r,i)=>!i||r.signal!==range[i-1].signal);
    const unclear=signals.some(r=>r.signal==='unclassified');
    const note=unclear?'At least one report is unclear. I can’t establish a continuous pattern.':
      end==='success'?'The request succeeded on attempt '+b+'. The reports don’t explain why.':
      start!==end?'The reported category changed.':signals.length>1?'The first category returned after a change.':
      'All '+range.length+' reports share a category, which does not prove a common cause.';
    if(!req.trial){result.retryPair=[a,b];result.retryFocus=b;}
    return (req.trial?'Preview only. ':'')+'Attempts '+a+' to '+b+' • '+range.map(r=>r.n+' '+r.signal).join(' → ')+'. '+note+
      (b!==latest.n?' Latest result • '+latest.signal+'.':'')+(req.trial?' Comparison unchanged.':'')+' Nothing repeated.';
  }
  // The observation belongs to the interval after a failure. It is not an
  // instruction, a verification of the user's device, or proof of a fix.
  const reportedChecks=[
    ['connection','Check your network connection.'],
    ['other feeds','See whether another desk feed is updating.'],
    ['access','Confirm data access with the account owner.'],
    ['update time','Compare the last update time with the current session.'],
    ['another quote','Compare another quote from the same session.'],
    ['calendar filters','Review the selected date, time zone and event filters.'],
    ['news feed','Check when the latest headline was published.'],
    ['candles','Inspect the latest completed candle time.'],
    ['replay','Check whether the chart is in replay.'],
    ['provider limit','Read the provider’s current retry instructions.'],
    ['original response','Read the original response for missing details.']
  ];
  const checkOrder={connection:[1,0],access:[2],freshness:[3,4],calendar:[5,3],
    headlines:[6,3],candles:[7,8],unclassified:[10],'rate limit':[9]};
  // Keep a finding distinct from "I checked it". Only carry category IDs
  // and a bounded status inside the existing explicit retry trail.
  const findingNames=new Map(reportedChecks.map(([name],i)=>[name,i]));
  for(const [label,id] of [['internet',0],['network',0],['other desk feeds',1],['other feed',1],
    ['permissions',2],['data access',2],['timestamp',3],['last update',3],['other quote',4],
    ['filters',5],['headlines',6],['chart candles',7],['replay mode',8],['rate limit',9]])findingNames.set(label,id);
  function findingRequest(q){
    const cmd=q.replace(/^(?:please |can you |could you )/,'');
    if(/^(?:am i (?:stuck in a loop|repeating the same mistake)|why (?:are we|am i) stuck|what keeps blocking (?:me|us)|what should (?:i|we) do differently|how (?:do|can) (?:i|we) avoid (?:this|repeating this)|show (?:my |the )?retry plan)$/.test(cmd))return {mode:'plan'};
    if(/^(?:(?:should|can) (?:we|i) (?:keep retrying|stop retrying|retry yet|try again yet)|is it worth (?:another try|retrying)|what should change before (?:i|we) retry)$/.test(cmd))return {mode:'ready'};
    if(/^(?:what (?:has|hasn['’]?t) (?:helped|worked) so far|which checks (?:didn['’]?t help|were repeated|made a difference)|did (?:those|my) checks help|what happened after (?:my|those) checks)$/.test(cmd))return {mode:'effects'};
    if(/^(?:show|list|review) (?:my |the )?(?:retry findings|reported results|check outcomes)$/.test(cmd))return {mode:'findings'};
    if(/^(?:summari[sz]e (?:the |my )?(?:failures|retries) for support|prepare (?:a )?(?:support summary|retry handoff))$/.test(cmd))return {mode:'support'};
    if(/^(?:forget|clear) (?:my |the )?(?:retry findings|check outcomes)$/.test(cmd))return {mode:'clear',trial:/^(?:can|could) you /.test(q)};
    const words=cmd.replace(/^(?:actually|correction),? /,'').replace(/^(?:my|the) /,'');
    const unsure=/^i(?:'m| am) (?:not sure|unsure) about (?:the |my )?(.+)$/.exec(words);
    const report=/^(.+?) (?:is|are|was|were|looks?|seems?) (?:still |now )?(ok|fine|working|updating|current|correct|available|granted|down|offline|stale|wrong|missing|broken|blocked|denied|not working|not updating|unclear|unknown|on|off)$/.exec(words);
    if(!unsure&&!report)return null;
    const id=findingNames.get((unsure||report)[1]),value=report?.[2];
    if(id==null||id===8&&value&&!/^(?:on|off|unknown|unclear)$/.test(value)||id!==8&&/^(?:on|off)$/.test(value))return null;
    const status=unsure||/^(?:unknown|unclear)$/.test(value)?'uncertain':
      /^(?:ok|fine|working|updating|current|correct|available|granted|off)$/.test(value)?'clear':'problem';
    return {mode:'record',id,status,trial:/^(?:can|could) you /.test(q)};
  }
  // A later "I checked" says nothing about the outcome of that check.
  // Keep the last actual finding until it is corrected or explicitly cleared.
  function latestFindings(rows,signal){
    const seen=new Map(),order=checkOrder[signal]||[];
    for(const row of rows){
      if(row.signal!==signal)continue;
      for(const id of row.checks||[]){
        if(!order.includes(id))continue;
        const status=row.findings?.[id];
        if(status||!seen.has(id))seen.set(id,{n:row.n,status});
      }
    }
    return seen;
  }
  function retryEvidenceRequest(cmd,result){
    const pair=/^compare (?:my )?(?:checks|findings|observations) (?:after|from|for) attempts? #?([1-9]\d{0,5}) (?:and|with|to|vs) (?:attempt )?#?([1-9]\d{0,5}|latest|last)$/.exec(cmd);
    if(pair)return {mode:'range',ids:[+pair[1],Number(pair[2])||result.count]};
    if(/^(?:compare (?:the |my )?(?:checks|findings) (?:between them|for those attempts)|what changed in (?:my|the) (?:checks|findings) between them)$/.test(cmd))
      return {mode:'range',ids:result.retryPair};
    if(/^(?:which checks (?:changed|stayed the same)|what changed in (?:my|the) (?:check results|findings))$/.test(cmd))return {mode:'changes',same:cmd.endsWith('stayed the same')};
    if(/^(?:which checks (?:are missing results|have no result|were inconclusive)|what results (?:am i|are we) missing)$/.test(cmd))return {mode:'gaps'};
    if(/^(?:what (?:do i need to|should i) recheck|what (?:is|remains) unresolved|which checks (?:are still open|need rechecking))$/.test(cmd))return {mode:'open'};
    if(/^(?:why (?:that check|this check|that recommendation|that next step)|why (?:did you|do you) (?:suggest|recommend) that|what evidence supports that recommendation)$/.test(cmd))return {mode:'why'};
    if(/^(?:when did (?:this|the current) (?:failure|problem|issue) (?:start|first appear)|how long has (?:this|that) been failing)$/.test(cmd))return {mode:'run'};
    if(/^(?:what (?:changed|did i check) (?:just )?before (?:it worked|success|the successful attempt)|which attempt succeeded)$/.test(cmd))return {mode:'success'};
    const row=/^(?:what did i check|(?:show|list) (?:my |the )?(?:checks|findings)) (?:after|for) (?:attempt #?([1-9]\d{0,5})|(that|the latest|the previous|the first) attempt)$/.exec(cmd);
    if(row)return {mode:'row',n:row[1]?+row[1]:row[2]==='that'?result.retryFocus:row[2]==='the first'?1:result.count-(row[2]==='the previous'?1:0)};
    const trace=/^(?:trace|show (?:the )?history of|what happened (?:when|after) i checked) (?:my |the )?(.+?)(?: across attempts)?$/.exec(cmd);
    if(trace&&findingNames.has(trace[1]))return {mode:'trace',id:findingNames.get(trace[1])};
    return null;
  }
  function retryEvidence(req,result,at){
    const trail=result.trail,latest=trail.at(-1),signal=latest.signal,lines=[];
    const label=id=>reportedChecks[id][0],status=(r,id)=>r.findings?.[id]||'result unstated';
    const finish=()=>{
      if(result.waitSeconds)lines.push(retryTiming(result,at));
      if(result.ok)lines.push('Attempt '+latest.n+' succeeded. No retry is needed.');
      lines.push('Reported observations only. Nothing repeated or scheduled.');
      return lines.join('\n');
    };
    if(trail[0].n>1)lines.push('Latest eight attempts only.');
    if(['open','why','run'].includes(req.mode)){
      if(result.ok)return finish();
      const seen=latestFindings(trail,signal),order=checkOrder[signal];
      if(req.mode==='run'){
        const first=trail.find(r=>r.signal===signal);
        let start=trail.length-1;
        while(start&&trail[start-1].signal===signal)start--;
        if(signal==='unclassified')lines.push('No classified signal to track. I cannot establish a common cause.');
        else lines.push('First visible '+signal+' report • attempt '+first.n+'. Current consecutive run • '+trail[start].n+' through '+latest.n+'. I can compare attempts, not elapsed failure time.');
        return finish();
      }
      lines.push('Attempt '+latest.n+' reports '+signal+'. Only checks for that category guide this recommendation.');
      for(const id of order){
        const item=seen.get(id);
        lines.push(label(id)+' • '+(item?(item.status||'checked, result unstated')+' after attempt '+item.n:'not reported')+'.');
      }
      lines.push('Reported problems come first, then uncertainty, then checks not yet reported.');
      const gap=order.find(id=>seen.has(id)&&!seen.get(id).status);
      if(gap!=null)lines.push('Checking '+label(gap)+' does not confirm a result. Tell me whether it was working or unclear.');
      lines.push(findingReview({mode:'plan'},result,at,false));
      return lines.join('\n');
    }
    let rows=trail;
    if(req.mode==='range'){
      const [a,b]=req.ids||[];
      if(!a||!b||a>=b||a<trail[0].n||b>latest.n)return 'Choose two different available attempts in order, from '+trail[0].n+' through '+latest.n+'. Selection unchanged. Nothing repeated.';
      result.retryPair=[a,b];result.retryFocus=b;
      rows=trail.filter(r=>r.n>=a&&r.n<=b);
      lines.push('Findings after attempts '+a+' through '+b+', including intermediate reports.');
    }
    if(req.mode==='row'||req.mode==='success'){
      if(req.mode==='success'&&!result.ok){lines.push('No successful attempt recorded in this retry chain.');return finish();}
      const n=req.mode==='success'?latest.n-1:req.n;
      const row=trail.find(r=>r.n===n);
      if(!row)return 'Choose an available attempt from '+trail[0].n+' through '+latest.n+'. Selection unchanged. Nothing repeated.';
      result.retryFocus=n;rows=[row];
      lines.push('After attempt '+n+' • '+row.signal+'.');
    }
    const byCheck=new Map();
    for(const row of rows)for(const id of row.checks||[]){
      if(req.mode==='trace'&&id!==req.id)continue;
      if(req.mode==='gaps'&&row.findings?.[id]&&row.findings[id]!=='uncertain')continue;
      if(!byCheck.has(id))byCheck.set(id,[]);
      byCheck.get(id).push(row);
    }
    if(!byCheck.size)lines.push(req.mode==='gaps'?'No unstated or uncertain check results in this window.':'No matching checks were reported in this window.');
    let displayed=0;
    for(const [id,items] of byCheck){
      const known=items.filter(r=>r.findings?.[id]);
      const values=new Set(known.map(r=>r.findings[id]));
      if(req.mode==='changes'&&(known.length<2||req.same!==(values.size===1)))continue;
      displayed++;
      const movement=known.length<2?'Not enough stated results to compare.':values.size===1?'Same reported result.':
        status(known[0],id)===status(known.at(-1),id)?'Returned to the first reported result.':'Reported result changed.';
      lines.push(label(id)+' • '+items.map(r=>'after '+r.n+' ('+r.signal+') '+status(r,id)).join(' → ')+'. '+movement);
      if(req.mode==='trace'||req.mode==='success'||req.mode==='row'){
        for(const row of items){
          const next=trail.find(r=>r.n===row.n+1);
          lines.push('Following the report after attempt '+row.n+' • '+(next?'attempt '+next.n+' reported '+next.signal:'no later attempt')+'.');
        }
      }
    }
    if(req.mode==='changes'&&byCheck.size&&!displayed)lines.push('No matching comparison. Each check needs at least two stated results.');
    if(rows.at(-1)!==latest)lines.push('Latest result outside this window • '+signal+'.');
    lines.push('A later result does not establish what caused it.');
    return finish();
  }
  function findingReview(req,result,at,question){
    const rows=result.trail,latest=rows.at(-1),signal=latest.signal,lines=[];
    const label=id=>reportedChecks[id][0],order=checkOrder[signal]||[];
    const finish=()=>lines.join('\n')+' Nothing repeated or scheduled.';
    if(req.mode==='clear'){
      if(question||req.trial)return 'That would clear finding labels from this retry history. Nothing changed.';
      for(const row of rows)delete row.findings;
      return 'Cleared finding labels. Reported checks, attempt results and any provider wait remain unchanged.';
    }
    if(req.mode==='record'){
      if(result.ok)return 'The latest attempt succeeded. I cannot add a finding to an earlier failure.';
      if(!order.includes(req.id))return 'The current report concerns '+signal+'. Report a result for '+order.map(label).join(' or ')+'. Nothing changed.';
      const previous=latest.findings?.[req.id];
      if(question||req.trial)return 'Your reported result for '+label(req.id)+' after attempt '+latest.n+' • '+(previous||'not recorded')+'. Nothing changed.';
      if(previous===req.status)return 'Already recorded • '+label(req.id)+' — '+req.status+' after attempt '+latest.n+'. Nothing changed.';
      latest.findings??={};
      latest.findings[req.id]=req.status;
      latest.checks=[...(latest.checks||[]).filter(i=>i!==req.id),req.id];
      lines.push((previous?'Updated your report':'You reported')+' • '+label(req.id)+' — '+req.status+' after attempt '+latest.n+'.');
    }
    if(rows[0].n>1)lines.push('Latest eight attempts only.');
    if(req.mode==='support'||req.mode==='effects'||req.mode==='findings'){
      if(req.mode==='support')lines.push('Local summary for support. Nothing sent.',rows.map(r=>r.n+' '+r.signal).join(' → ')+'.');
      let found=0;
      const repeated=new Map();
      for(const [i,row] of rows.entries())for(const id of row.checks||[]){
        const status=row.findings?.[id],next=rows[i+1];
        if(!status&&req.mode==='findings')continue;
        const outcome=!next?'no later attempt':next.signal==='success'?'next attempt succeeded':
          [row.signal,next.signal].includes('unclassified')?'unclear follow-up':next.signal===row.signal?'same signal on next attempt':'next signal • '+next.signal;
        lines.push('After '+row.n+' • '+label(id)+' — '+(status||'checked, result unstated')+' · '+outcome+'.');
        if(!repeated.has(id))repeated.set(id,[]);
        repeated.get(id).push(row.n);
        found++;
      }
      if(!found)lines.push('No matching checks reported in these attempts.');
      for(const [id,ids] of repeated)if(ids.length>1)lines.push('Repeated check • '+label(id)+' after attempts '+ids.join(', ')+'.');
      lines.push('These are your observations. The sequence cannot establish the cause.');
    }
    if(result.ok){lines.push('Attempt '+latest.n+' succeeded. No further retry is needed.');return finish();}
    const same=rows.filter(r=>r.signal===signal);
    let run=1;
    while(run<rows.length&&rows[rows.length-1-run].signal===signal)run++;
    if(signal==='unclassified')lines.push('The report is unclear. I cannot tell if this is the same failure.');
    else if(run>1)lines.push('The last '+run+' attempts all reported '+signal+'. Repeating the request unchanged may give the same result.');
    else if(same.length>1)lines.push('The '+signal+' signal returned after attempt '+same.at(-2).n+'. Other reports intervened.');
    else lines.push('Latest signal • '+signal+'. No repeat of this signal in the available attempts.');
    if(result.waitSeconds)lines.push(retryTiming(result,at));
    const seen=latestFindings(rows,signal);
    const problem=order.find(id=>seen.get(id)?.status==='problem');
    const unsure=order.find(id=>seen.get(id)?.status==='uncertain');
    const next=order.find(id=>!seen.has(id));
    if(problem!=null)lines.push('Pause retries. You reported a problem with '+label(problem)+' after attempt '+seen.get(problem).n+'. Confirm that changed first. '+reportedChecks[problem][1]);
    else if(unsure!=null)lines.push('Still uncertain • '+label(unsure)+'. Verify it before repeating the request. '+reportedChecks[unsure][1]);
    else if(next!=null)lines.push('Next unchecked item • '+reportedChecks[next][1]+' You can say “I checked '+label(next)+'”.');
    else lines.push('All suggested checks for '+signal+' were reported. Pause and verify the provider status instead of repeating them. Say “summarize retries for support”.');
    if(signal==='rate limit'&&!result.waitSeconds)lines.push(retryHints[signal]);
    return finish();
  }
  function reportedRequest(q){
    const text=q.replace(/^(?:please |can you |could you )/,'');
    if(/^(?:what (?:helped|worked) (?:last time|before|on (?:the )?(?:last|previous) (?:retry|attempt))|what (?:helped|fixed it)|what did i (?:already )?check|(?:show|review) (?:my |the )?(?:reported checks|retry observations))$/.test(text))return {mode:'history'};
    if(/^(?:what (?:else )?(?:should|can) i check (?:next|instead|before (?:retrying|trying again))|what (?:haven't|have i not) (?:i )?checked(?: yet)?|what should i avoid repeating)$/.test(text))return {mode:'next'};
    if(/^(?:undo (?:my |the )?(?:last )?(?:reported check|retry observation)|forget (?:my |the )?(?:reported checks|retry observations))$/.test(text))return {mode:text.startsWith('undo')?'undo':'clear'};
    const report=/^(?:actually,? )?i(?:'ve| have)? (?:already )?(checked|verified|reviewed|didn't check|did not check) (?:my |the )?(.+)$/.exec(text);
    if(!report)return null;
    const topic=report[2].replace(/^(?:network connection|internet connection|network|internet)$/,'connection')
      .replace(/^(?:other desk feeds|other feed)$/,'other feeds').replace(/^last update time$/,'update time')
      .replace(/^data access$/,'access').replace(/^replay mode$/,'replay').replace(/^rate limit$/,'provider limit');
    const id=reportedChecks.findIndex(([label])=>label===topic);
    return id<0?null:{mode:report[1].startsWith('did')?'remove':'record',id};
  }
  function reportedReview(req,result,at,question){
    const rows=result.trail,latest=rows.at(-1),labels=ids=>ids.map(id=>reportedChecks[id][0]).join(', ');
    const progress=[];
    if(req.mode==='clear'){
      if(question)return 'That would clear reported checks from this retry history. Nothing changed.';
      for(const row of rows){delete row.checks;delete row.findings;}
      return 'Cleared your reported checks. Attempt results and any provider wait are unchanged.';
    }
    if(['record','remove','undo'].includes(req.mode)){
      if(result.ok)return 'The last attempt succeeded. I can’t add a check to an earlier attempt retroactively.';
      const ids=latest.checks||[],id=req.mode==='undo'?ids.at(-1):req.id;
      if(id==null)return 'No check reported since the latest attempt. Earlier reports are unchanged.';
      const label=reportedChecks[id][0];
      if(question)return 'You '+(ids.includes(id)?'reported':'haven’t reported')+' checking '+label+' since attempt '+latest.n+'. Nothing changed.';
      if(req.mode==='record'&&ids.includes(id))progress.push('Already reported after attempt '+latest.n+' • '+label+'.');
      else if(req.mode!=='record'&&!ids.includes(id))return 'No report for '+label+' after attempt '+latest.n+'. Nothing changed.';
      else{
        latest.checks=req.mode==='record'?[...ids,id]:ids.filter(x=>x!==id);
        if(req.mode!=='record'&&latest.findings)delete latest.findings[id];
        progress.push((req.mode==='record'?'You reported checking ':'Removed your report for ')+label+' after attempt '+latest.n+'.');
      }
    }
    const seen=new Set();
    for(const [i,row] of rows.entries()){
      if(!row.checks?.length)continue;
      const next=rows[i+1];
      if(row.signal===latest.signal)for(const id of row.checks)seen.add(id);
      if(req.mode!=='history')continue;
      const outcome=!next?'no later attempt yet':next.signal==='success'?'attempt '+next.n+' succeeded':
        [row.signal,next.signal].includes('unclassified')?'attempt '+next.n+' • unclear comparison':
        row.signal===next.signal?'same signal on attempt '+next.n:'attempt '+next.n+' reported '+next.signal;
      progress.push('After attempt '+row.n+' ('+row.signal+') you reported checking '+labels(row.checks)+' • '+outcome+'.');
    }
    if(req.mode==='history'){
      if(!progress.length)progress.push('No manual checks were reported in the available attempts.');
      if(rows[0].n>1)progress.unshift('Latest eight attempts only.');
      progress.push('The sequence cannot establish what caused the result.');
    }
    if(result.ok)progress.push('Attempt '+latest.n+' succeeded. No retry is needed.');
    else if([...latestFindings(rows,latest.signal).values()].some(v=>v.status==='problem'||v.status==='uncertain')){
      progress.push(findingReview({mode:'plan'},result,at,false));
      return progress.join('\n');
    }
    else{
      if(seen.size)progress.push('Already reported for '+latest.signal+' • '+labels([...seen])+'.');
      const next=checkOrder[latest.signal].find(id=>!seen.has(id));
      if(result.waitSeconds)progress.push(retryTiming(result,at));
      if(next!=null)progress.push('Remaining check • '+reportedChecks[next][1]+' You can say “I checked '+reportedChecks[next][0]+'”.');
      else progress.push('No new check for this signal. Pause and confirm the latest status with the provider instead of repeating the same steps.');
    }
    return progress.join('\n')+' Nothing repeated or scheduled.';
  }
  function retryReview(q,result,at,question){
    const timing=/^(?:when (?:can|should) (?:i|we|you) (?:retry|try again)|can (?:we|i|you) (?:retry|try again) now|how (?:much longer|long) (?:until|before) (?:i can |we can )?(?:retry|trying again|try again)|is the (?:wait|cooldown) over)$/.test(q);
    if(timing)return retryTiming(result,at)+' Nothing was scheduled or repeated.';
    const summary=/^(?:(?:show|read|summari[sz]e) (?:me )?(?:the |my )?(?:retry history|attempt history|retry timeline|attempts in order)|what changed (?:between|across) (?:the )?(?:attempts|tries)|did (?:the )?(?:problem|error) (?:change|come back))$/.test(q);
    const inspect=/^(?:(?:what happened (?:on|during)|what about|show|inspect|explain|go back to) )?(?:(first|last|latest|next|previous|that) (?:attempt|try)|(?:attempt|try) (?:number )?#?([1-9]\d{0,5}|one|two|three|four|five|six|seven|eight))$/.exec(q);
    const check=/^what should i (?:check|do) (?:for|about) (?:that|this) (?:attempt|try)$/.test(q);
    const numbered=numberedRetry(q);
    const compare=retryComparison(numbered,result,question);
    const evidence=retryEvidenceRequest(numbered,result);
    let named=reportedRequest(q);
    if(!result.ok&&result.trail&&/^i(?:'ve| have)? (?:already )?checked (?:it|that)$/.test(q)){
      const prior=latestFindings(result.trail,result.trail.at(-1).signal),ids=[...prior.keys()];
      if(ids.length===1&&['problem','uncertain'].includes(prior.get(ids[0]).status))named={mode:'record',id:ids[0]};
      else named={mode:'clarify'};
    }
    const finding=findingRequest(q)||(!result.ok&&result.trail?.some(row=>row.findings&&Object.keys(row.findings).length)&&
      (NEXT.test(q)||ALTERNATIVE.test(q)||named?.mode==='next')?{mode:'plan'}:null);
    const reported=named||(!compare&&!result.ok&&result.trail?.some(r=>r.checks?.length)&&
      (NEXT.test(q)||ALTERNATIVE.test(q))?{mode:'next'}:null);
    if(!summary&&!inspect&&!check&&!compare&&!reported&&!finding&&!evidence||/^try (?:number )?(?:#?\d|one|two|three|four|five|six|seven|eight)/.test(q))return null;
    const trail=result.trail;
    if(!trail||!Number.isFinite(at-result.reportedAt)||at<result.reportedAt||at-result.reportedAt>=120000||result.reviewExpired){
      result.reviewExpired=true;
      return 'The attempt details have expired. Nothing repeated.';
    }
    if(evidence)return retryEvidence(evidence,result,at);
    if(finding)return findingReview(finding,result,at,question);
    if(named?.mode==='clarify')return 'Name the specific item you checked so I can record it accurately. Nothing changed.';
    if(reported)return reportedReview(reported,result,at,question);
    if(compare)return compareRetrySignals(compare,result,at);
    if(summary){
      const seen=new Set(),recurring=new Set();
      let previous;
      for(const {signal} of trail){
        if(signal!=='unclassified'&&seen.has(signal)&&previous!==signal&&previous!=='unclassified')recurring.add(signal);
        seen.add(signal);previous=signal;
      }
      return (trail[0].n>1?'Latest eight only. ':'')+'Reported signals • '+trail.map(r=>r.n+' '+r.signal).join(' → ')+'. '+
        (recurring.size?'Seen again after a change • '+[...recurring].join(', ')+'. ':'')+
        'These are report categories. They cannot establish the cause. Say “explain latest attempt”.';
    }
    const dir=inspect?.[1],raw=inspect?.[2],focus=result.retryFocus;
    const n=raw?Number(raw)||['','one','two','three','four','five','six','seven','eight'].indexOf(raw):
      dir==='first'?1:dir==='last'||dir==='latest'?result.count:dir==='previous'?(focus??result.count)-1:
      dir==='next'?(focus??trail[0].n-1)+1:focus;
    if(n==null)return 'Select an attempt first, for example “explain latest attempt”.';
    const row=trail.find(r=>r.n===n);
    if(!row)return 'I have details for attempts '+trail[0].n+' through '+result.count+'. The selection is unchanged.';
    result.retryFocus=n;
    return 'Attempt '+n+' of '+result.count+' • '+row.signal+'. '+
      (n!==result.count?'Latest result • '+trail.at(-1).signal+'. '+(check?'For the earlier report • '+retryHints[row.signal]:''):retryHints[row.signal])+' Nothing repeated.';
  }

  // When no itemised receipt exists the user can inspect one control family
  // at a time. A manual observation never becomes an execution receipt.
  const checksFor=[
    ['layout',/\b(?:charts?|layout|split|panes?|panels?)\b/,'On X Charts, ask “show me chart layout” and check the active pane.'],
    ['indicators',/\b(?:indicators?|(?:ema|sma|rsi|atr|wma|hma)(?:\d{1,4})?|macd|vwap|bollinger)\b/,'On X Charts, ask “show me chart indicators” before adding another copy. Check the period and visibility.'],
    ['drawings',/\b(?:mark|draw|boxes|box|trendlines?|lines?|supply|demand|fib|fibonacci|zones?)\b/,'Inspect the drawings on the intended market and timeframe for existing marks.'],
    ['alerts',/\b(?:alerts?|reminders?|notify|remind|ping)\b/,'Check your existing reminders for the same market, condition and price.']
  ];
  function manualChecks(result){
    if(result.private||result.receipt||result.kind!=='do'||result.ok)return [];
    const request=flat(result.q);
    if(['order','private'].includes(disconnectedSubject(request)))return [];
    return checksFor.filter(([,pattern])=>pattern.test(request));
  }
  // A spoken list is one correction unit. Reject an incomplete list rather
  // than quietly recording only the familiar control names.
  function groupedReports(q,rows){
    if(q.length>320||!/(?:,| and | but )/.test(q)||!/\b(?:present|missing|unclear|uncertain|partly there|already there)\b/.test(q))return null;
    const parts=q.replace(/^(?:actually|sorry|no),? /,'').split(/\s*,\s*(?:(?:and|but) )?| (?:and|but) /);
    if(parts.length<2||!parts.some(s=>/^(?:the |my )?(?:layout|indicators|drawings|alerts|checks?)\b/.test(s)))return null;
    const edits=[],targets=new Set();
    let to;
    for(let k=parts.length-1;k>=0;k--){
      const hit=/^(?:the |my )?(layout|indicators|drawings|alerts|(?:checks? )?(?:one|two|three|four|\d{1,2}))(?:(?: are| is| look| looks)? (present|missing|still missing|unclear|uncertain|partly there|already there))?$/.exec(parts[k]);
      if(!hit||(!hit[2]&&!to))return {error:'Please name each check and its status. For example, “layout is present but indicators are missing”.'};
      const name=hit[1].replace(/^checks? /,'');
      const number={one:1,two:2,three:3,four:4}[name]??(/^\d+$/.test(name)?Number(name):null);
      const i=number==null?rows.findIndex(r=>r[0]===name):number-1;
      if(!rows[i])return {error:'One of those checks is outside this checklist.'};
      if(targets.has(i))return {error:'You mentioned '+rows[i][0]+' twice. Give one status for each check.'};
      targets.add(i);
      if(hit[2])to=/missing/.test(hit[2])?'missing':/^(?:present|already there)$/.test(hit[2])?'present':'unclear';
      edits.unshift({i,to});
    }
    return {edits};
  }
  // Distinct explicit study names are inspection prompts. A name in an alert
  // condition may not be an installation request, so never replay these or
  // turn the item notes into an inferred result for the entire family.
  function studyNames(request){
    const names=new Set();
    for(const m of flat(request).matchAll(/\b(ema|sma|rsi|atr|wma|hma|macd|vwap|bollinger)(?:\s*(?:\(([1-9]\d{0,3})\)|([1-9]\d{0,3})\b(?![.]\d))|\b)/g)){
      const name=m[1].toUpperCase(),period=m[2]||m[3];
      names.add(period?name+' '+period:name);
      if(names.size>12)return [];
    }
    return [...names];
  }
  function studyInspection(q,opening,audit,rows,names,question,recognizeOnly=false){
    if(!opening&&!audit.studies)return null;
    const words=['zero','one','two','three','four','five','six','seven','eight','nine','ten','eleven','twelve'];
    const text=q.replace(/^(?:(?:actually|no|sorry),? |please )/,'').replace(/\bstudy (?:number )?([a-z]+)\b/g,
      (m,w)=>words.includes(w)?'study '+words.indexOf(w):m);
    const ref='(?:study \\d{1,2}|this study|that study|(?:ema|sma|rsi|wma|hma|atr|macd|vwap|bollinger)(?: ?[1-9]\\d{0,3})?)';
    const note=new RegExp('^('+ref+") (?:is|looks) (missing|present|hidden|unclear|duplicated|already there|wrong period)$");
    const select=new RegExp('^(?:inspect|show|check|recheck) ('+ref+')$').exec(text);
    const move=/^(first|next|previous|last) (?:(missing|present|unchecked|hidden|unresolved|duplicated) )?study(?: check)?$/.exec(text);
    const tally=/^(?:show|list|summari[sz]e) (?:my |the )?(?:study observations|study check results|indicator observations|missing studies|unresolved studies)$/.test(text);
    const history=/^(undo|redo) (?:my |the |last )?study (?:report|observation)$/.exec(text);
    const compare=/^(?:compare (?:my |the )?study (?:reports|rounds)|what changed (?:in|between) (?:my |the )?study checks)$/.test(text);
    const retry=/^(?:retry|repeat|add|apply|run) (?:just |only )?(?:the )?(?:missing studies|missing indicators|that study|this study)$/.test(text);
    const report=text.length<=250&&new RegExp('^'+ref+' (?:is|looks) ').test(text);
    const next=/^(?:which study (?:should i (?:check|inspect|review) (?:next|first)|needs attention)|what(?:'s| is) (?:the )?next study check)$/.test(text);
    if(!opening&&!select&&!move&&!tally&&!history&&!compare&&!retry&&!report&&!next)return null;
    if(recognizeOnly)return true;
    if(!names.length)return 'I need a short list of explicit indicator names to check them separately. Inspect the indicator list on the intended panel.';
    const state=audit.studies??={index:0,values:[],past:[],future:[]};
    const value=i=>state.values[i]||'unchecked';
    const label=i=>'Study '+(i+1)+' · '+names[i];
    const guide={present:'Leave this copy in place.',hidden:'Check visibility before adding another copy.',duplicated:'Compare the copies and their settings before changing either.',
      'wrong period':'Check the selected copy’s period and input before editing it.',missing:'Verify the market, panel and hidden studies before requesting an addition.',
      unclear:'Check the exact name, period and visibility.',unchecked:'Find the name and period on the intended panel.'};
    const describe=i=>label(i)+' — '+value(i)+'. '+guide[value(i)];
    const indexOf=s=>{
      if(/^(?:this|that) study$/.test(s))return state.index;
      if(/^study /.test(s))return +s.slice(6)-1;
      const key=s.toUpperCase().replace(/([A-Z])(\d)/,'$1 $2');
      const hits=names.flatMap((name,i)=>name===key||name.startsWith(key+' ')?[i]:[]);
      return hits.length===1?hits[0]:hits.length?-2:-1;
    };
    const invalid=i=>i===-2?'Which period? Give the study number or the full name and period.':'Choose a study from 1 to '+names.length+'.';
    const summary=()=>{
      const list=names.flatMap((_,i)=>text.endsWith('missing studies')&&value(i)!=='missing'||text.endsWith('unresolved studies')&&value(i)==='present'?[]:[label(i)+' — '+value(i)+'.']);
      const parent=audit.seen[rows.findIndex(([name])=>name==='indicators')];
      const conflict=parent==='present'&&state.values.includes('missing')||parent==='missing'&&state.values.some(v=>v&&v!=='missing'&&v!=='unclear');
      return ['Your observations only. Nothing was repeated.',...(list.length?list:['No matching studies.']),
        conflict?'These reports differ from your overall indicator check. Recheck that group separately.':'The overall indicator check is separate.'].join('\n');
    };
    if(opening)return summary()+'\n'+describe(state.index)+' Say “study one is present” or “next unchecked study”.';
    if(next){
      const layout=rows.findIndex(([name])=>name==='layout');
      if(layout>=0&&audit.seen[layout]!=='present')return 'Check the intended chart and panel first. Say “show the layout check”. No study changed.';
      for(const key of ['duplicated','hidden','wrong period','unclear','unchecked','missing']){
        const i=names.findIndex((_,j)=>value(j)===key);
        if(i>=0)return describe(i)+' Your report only. Nothing was repeated.';
      }
      return 'You reported every named study present. Verify the overall indicator check separately. Nothing was repeated.';
    }
    if(retry)return 'I can’t infer which changes ran from manual observations. Check each study before requesting a specific change.\n'+summary();
    if(tally)return summary();
    if(compare){
      const prior=audit.previous?.studies;
      if(!prior)return 'There is no earlier study checklist for comparison.';
      return ['Your observations only.',...names.map((_,i)=>label(i)+' — '+(prior.values[i]||'unchecked')+' → '+value(i)+'.')].join('\n');
    }
    if(select||move){
      let i;
      if(select)i=indexOf(select[1]);
      else{
        const [,dir,key]=move;
        const ids=names.flatMap((_,n)=>!key||(key==='unresolved'?value(n)!=='present':value(n)===key)?[n]:[]);
        i=dir==='first'?ids[0]:dir==='last'?ids.at(-1):dir==='next'?ids.find(n=>n>state.index):ids.findLast(n=>n<state.index);
        if(i==null)return 'No matching study in that direction. Your selection is unchanged.';
      }
      if(!names[i])return invalid(i);
      state.index=i;
      return describe(i);
    }
    if(history){
      const undo=history[1]==='undo',from=undo?state.past:state.future,to=undo?state.future:state.past;
      if(!from.length)return 'No study report to '+history[1]+'.';
      if(question)return 'Your study reports are unchanged. '+summary();
      to.push({index:state.index,values:state.values});
      Object.assign(state,from.pop());
      return summary();
    }
    const nextValues=state.values.slice(),used=new Set();
    for(const part of text.split(/\s*,\s*(?:(?:and|but) )?| (?:and|but) /)){
      const m=note.exec(part);
      if(!m)return 'Give one observation for each study. No study reports changed.';
      const i=indexOf(m[1]);
      if(!names[i])return invalid(i)+' No study reports changed.';
      if(used.has(i))return 'You mentioned '+names[i]+' twice. No study reports changed.';
      used.add(i);nextValues[i]=m[2]==='already there'?'present':m[2];
    }
    if(question)return 'Preview only. '+[...used].map(i=>label(i)+' would be '+nextValues[i]+'.').join(' ')+' Your study reports are unchanged.';
    if([...used].every(i=>nextValues[i]===state.values[i]))return 'Those studies already have these reports. '+summary();
    state.past.push({index:state.index,values:state.values});
    if(state.past.length>12)state.past.shift();
    state.future=[];
    state.values=nextValues;
    const first=names.findIndex((_,i)=>!nextValues[i]);
    state.index=used.size===1?[...used][0]:first>=0?first:[...used].at(-1);
    return summary()+'\n'+describe(state.index);
  }
  function inspectControls(q,result,now,question=false){
    const studies=/^(?:(?:show|start|resume|open) (?:my |the )?(?:study|indicator) checklist|check (?:my |the )?indicators separately|which studies should i check)$/.test(q);
    const open=studies||/^(?:walk me through (?:the |these )?checks|(?:start|show|resume) (?:the )?(?:manual |recovery )?checklist|what should i verify first)$/.test(q);
    if(!open&&!result.audit)return null;
    const rows=manualChecks(result);
    if(!rows.length)return null;
    const move=/^(next|previous|first|last) (?:manual |recovery )?check$/.exec(q);
    const pick=/^(?:show|explain|repeat|go to) (?:the )?(?:manual |recovery )?check(?: (?:number )?(one|two|three|four|\d{1,2}))?$/.exec(q);
    const report=/^(?:check (?:number )?(one|two|three|four|\d{1,2})|it|that|that one|this one)(?: is|'s| looks) (already there|present|missing|still missing|unclear|uncertain)$/.exec(q);
    const unsure=/^(?:i (?:can'?t tell|am not sure)|i'm not sure|not sure|skip this check)$/.test(q);
    const recap=/^(?:what(?:'s| is) (?:still missing|left to check|unverified)|show (?:my |the )?(?:manual |recovery )?check results|summari[sz]e (?:my |the )?checks)$/.test(q);
    const clear=/^(?:clear|forget|reset) (?:my |the )?(?:manual |recovery )?check results$/.test(q);
    const family=/^(?:(?:no|actually|sorry),? )?(?:the |my )?(layout|indicators|drawings|alerts) (?:is|are|look|looks) (present|already there|missing|still missing|unclear|uncertain|partly there|partially present)$/.exec(q);
    const review=/^(?:show|repeat|explain|go to|recheck) (?:the )?(layout|indicators|drawings|alerts)(?: check)$/.exec(q);
    const change=/^(?:(?:no|sorry|actually),? (?:i meant |it(?: is|'s) )?|change (?:my |the )?last (?:observation|check result) to )(present|missing|unclear|uncertain|already there|partly there)$/.exec(q);
    const history=/^(undo|redo) (?:my |the )?(?:last )?(?:observation|check result|manual report)$/.exec(q);
    const filter=/^(?:(?:show|go to|review) (?:the )?)?(first|last|next|previous) (missing|unclear|uncertain|present|unchecked|unresolved) (?:item|check)$/.exec(q);
    const list=/^(?:list|show|review) (?:the |my )?(missing|unclear|uncertain|present|unchecked|unresolved) (?:items|checks)$/.exec(q);
    const detail=/^(?:what (?:was|did i report (?:for|on)) (?:the )?last (?:observation|check result)|what did i (?:just |last )?report)$/.test(q);
    const batch=!family&&!change&&groupedReports(q,rows);
    const fresh=/^(?:start|begin|do) (?:a |the )?(?:new |second |fresh )?(?:recheck|recheck round|checklist round)$/.test(q);
    const cancel=/^(?:cancel|discard|undo) (?:my |the )?(?:recheck|recheck round|checklist round)$/.test(q);
    const compare=/^(?:compare (?:the |my )?(?:checklists|check results|checklist rounds|observations)|what changed (?:on|since|after|in) (?:my |the )?(?:recheck|last checklist)|show (?:the )?recheck results)$/.test(q);
    const browse=/^(first|next|previous|last) (changed|unchanged|still missing|newly missing|newly present|not rechecked) (?:item|check)$/.exec(q);
    if(!open&&!move&&!pick&&!report&&!unsure&&!recap&&!clear&&!family&&!review&&!change&&!history&&!filter&&!list&&!detail&&!batch&&!fresh&&!cancel&&!compare&&!browse&&
       !(result.audit?.studies&&studyInspection(q,false,result.audit,rows,null,question,true)))return null;
    const age=now-result.at;
    if(result.auditExpired||!Number.isFinite(age)||age<0||age>=120000){
      result.auditExpired=true;delete result.audit;
      return 'That manual checklist expired. Inspect the current page before requesting another change. Nothing was repeated.';
    }
    const audit=result.audit??={index:0,seen:[],back:[],forward:[]};
    if(studies||audit.studies){
      const answer=studyInspection(q,studies,audit,rows,studyNames(result.q),question);
      if(answer)return answer;
    }
    const {seen}=audit;
    const describe=i=>'Check '+(i+1)+' of '+rows.length+' · '+rows[i][0]+'. '+rows[i][2]+
      (seen[i]?' You reported it as '+seen[i]+'.':'')+' Say “it’s present”, “it’s missing” or “I can’t tell”.';
    const summary=()=>{
      const lines=['Your observations only. I haven’t verified or repeated any actions.'];
      for(const [key,label] of [['present','Present'],['missing','Missing'],['unclear','Uncertain'],[undefined,'Unchecked']]){
        const names=rows.flatMap(([name],i)=>seen[i]===key?[name]:[]);
        if(names.length)lines.push(label+' — '+names.join(', ')+'.');
      }
      lines.push('Check uncertain items before making changes. Request only the specific changes you still need.');
      if(audit.previous)lines.push('Say “compare checklists” to review the two rounds.');
      else if(seen.some(Boolean))lines.push('Say “start a recheck” to compare a fresh inspection.');
      return lines.join(' ');
    };
    if(question&&(clear||family||report||change||history||unsure||batch||fresh||cancel))return 'I left your observations unchanged. '+summary();
    if(clear){delete result.audit;return 'Cleared the manual observations. No controls changed.';}
    if(recap)return summary();
    if(fresh){
      if(!seen.some(Boolean)&&!audit.studies?.values.some(Boolean))return 'Record at least one observation before starting a recheck. '+describe(audit.index);
      if(audit.previous&&rows.some((_,i)=>!seen[i]))return 'Finish the current recheck or say “cancel recheck” before starting another.';
      const {index,back,forward}=audit;
      const start=rows.findIndex((_,i)=>seen[i]==='missing'||seen[i]==='unclear');
      result.audit={index:Math.max(0,start),seen:[],back:[],forward:[],previous:{seen,index,back,forward,studies:audit.studies},
        studies:audit.studies?{index:0,values:[],past:[],future:[]}:undefined};
      return 'New manual round. I kept the last round for comparison only. Nothing was repeated. '+inspectControls('show check',result,now);
    }
    if(cancel||compare||browse){
      const previous=audit.previous;
      if(!previous)return 'No earlier round to compare. Say “start a recheck” after reporting your observations.';
      if(cancel){
        result.audit=previous;
        return 'Restored your earlier observations. No controls changed. '+inspectControls('show check',result,now);
      }
      const items=rows.map(([name],i)=>{
        const before=previous.seen[i],after=seen[i];
        const label=!after?'not rechecked':!before?'first report':before===after?after==='missing'?'still missing':'unchanged':
          after==='missing'?'newly missing':after==='present'?'newly present':'now unclear';
        return {i,label,changed:!!before&&!!after&&before!==after,text:(i+1)+'. '+name+' — '+(before||'unchecked')+' → '+(after||'unchecked')+' ('+label+').'};
      });
      if(compare)return ['Your reports only. I can’t confirm execution or what caused any change.',...items.map(r=>r.text),
        'Say “first changed check” or “first not rechecked item”.'].join('\n');
      const [,direction,key]=browse;
      const matches=items.filter(x=>key==='changed'?x.changed:key==='unchanged'?x.label==='unchanged'||x.label==='still missing':x.label===key);
      const row=direction==='first'?matches[0]:direction==='last'?matches.at(-1):
        direction==='next'?matches.find(r=>r.i>audit.index):matches.findLast(r=>r.i<audit.index);
      if(!row)return 'No '+key+' checks in that direction. I kept your selection.';
      audit.index=row.i;
      return row.text+' '+describe(row.i);
    }
    if(batch){
      if(batch.error)return batch.error+' No observations changed.';
      const edits=batch.edits.map(e=>({...e,from:seen[e.i]}));
      audit.back.push({edits,i:edits.at(-1).i});
      if(audit.back.length>20)audit.back.shift();
      audit.forward.length=0;
      for(const e of edits)seen[e.i]=e.to;
      const next=rows.findIndex((_,i)=>!seen[i]);
      audit.index=next<0?edits.at(-1).i:next;
      return 'Recorded '+edits.length+' observations together. Say “undo observation” to reverse the group. '+summary()+(next<0?'':' '+describe(next));
    }
    // Auto-advance moves the cursor. Spoken corrections refer to the last
    // submitted observation, even after browsing another control family.
    const last=audit.back.at(-1);
    if(last?.edits&&(detail||change))return 'Your last report covered '+last.edits.map(e=>rows[e.i][0]+' — '+e.to).join(', ')+'. Name the check to correct. No observations changed.';
    if(detail)return last?'Your last report was check '+(last.i+1)+' · '+rows[last.i][0]+' — '+last.to+'. I haven’t verified it.':'No manual reports yet.';
    if(history){
      const undo=history[1]==='undo';
      const edit=(undo?audit.back:audit.forward).pop();
      if(!edit)return 'No observation to '+history[1]+'. I kept your selection.';
      (undo?audit.forward:audit.back).push(edit);
      if(edit.edits){
        for(const e of edit.edits)seen[e.i]=undo?e.from:e.to;
        audit.index=edit.i;
        return (undo?'Undid':'Restored')+' all '+edit.edits.length+' observations together. '+summary();
      }
      seen[edit.i]=undo?edit.from:edit.to;
      audit.index=edit.i;
      return 'Your '+rows[edit.i][0]+' report is now '+(seen[edit.i]||'unchecked')+'. No controls changed. '+describe(edit.i);
    }
    if(filter||list){
      const key=filter?.[2]||list[1];
      const match=rows.flatMap((_,i)=>(key==='unresolved'?!seen[i]||seen[i]==='unclear':
        (seen[i]||'unchecked')===(key==='uncertain'?'unclear':key))?[i]:[]);
      if(!match.length)return 'No '+key+' checks in your observations. I kept your selection.';
      if(list)return 'Your '+key+' checks — '+match.map(i=>(i+1)+'. '+rows[i][0]).join(', ')+'. I haven’t verified or repeated anything.';
      const index=filter[1]==='first'?match[0]:filter[1]==='last'?match.at(-1):
        filter[1]==='next'?match.find(i=>i>audit.index):match.findLast(i=>i<audit.index);
      if(index==null)return 'No '+key+' check in that direction. I kept your selection.';
      audit.index=index;
      return describe(index);
    }
    const number=report?.[1]||pick?.[1];
    let index=audit.index;
    if(family||review){
      index=rows.findIndex(([name])=>name===(family||review)[1]);
      if(index<0)return 'That control type is outside this checklist. I kept your selection.';
    }
    if(change){
      if(!last)return 'No previous observation to correct. '+describe(index);
      index=last.i;
    }
    if(number)index=({one:1,two:2,three:3,four:4}[number]||Number(number))-1;
    if(move)index={first:0,last:rows.length-1,next:index+1,previous:index-1}[move[1]];
    if(index<0||index>=rows.length)return 'Choose a check from 1 to '+rows.length+'. Your selection is unchanged.';
    audit.index=index;
    if(!report&&!unsure&&!family&&!change)return (open?'These are manual checks by control type. I can’t verify what ran. ':'')+describe(index)+
      (open&&rows.length>1?' You can report several together, for example “check one is present but check two is missing”.':'')+
      (open&&studyNames(result.q).length>1?' Say “start indicator checklist” to inspect each named study.':'');
    const status=family?.[2]||change?.[1]||report?.[2]||'unclear';
    const to=/missing/.test(status)?'missing':/^(?:present|already there)$/.test(status)?'present':'unclear';
    audit.back.push({i:index,from:seen[index],to});
    if(audit.back.length>20)audit.back.shift();
    audit.forward.length=0;
    seen[index]=to;
    const next=rows.findIndex((_,i)=>!seen[i]);
    if(next<0)return summary();
    audit.index=next;
    return 'You marked '+rows[index][0]+' as '+seen[index]+'. '+describe(next)+
      (audit.back.length===1?' Say “undo observation” to take that report back.':'');
  }
  // Only suggest an inspection. We cannot infer which parts of a command took effect.
  function nextStep(result){
    const request=flat(result.q),reason=flat(result.why);
    if(result.count>1&&result.again){
      const latest=result.trail?.at(-1)?.signal;
      const repeated=latest&&latest!=='unclassified'&&result.trail.at(-2)?.signal===latest;
      return attempts(result)+' '+alternative(result)+(repeated?' The '+latest+' signal repeated. Say “show my retry plan” to avoid repeating checks.':'');
    }
    if(result.kind==='ask')return 'The helper did not start the plan. You can ask for one step at a time or say “try again” for the original request.';
    if(result.kind==='read'){
      const check=/\b(?:account|permission|access|shared)\b/.test(reason)?'Check that this account can see the requested data on the desk.':
        /\bcalendar\b/.test(reason)||result.name==='news'?'Check the calendar date and time zone on the desk.':
        /\bheadlines?\b/.test(reason)||result.name==='heads'?'Check the headline feed and its latest timestamp on the desk.':
        /\bcandles?\b/.test(reason)||result.name==='trend'?'Check that the chart has loaded recent candles for the requested market.':
        'Check the requested market and the timestamp of its latest quote on the desk.';
      return check+' Say “try again” when the data is available.';
    }
    if(result.private)return 'Check the saved result on this device before repeating any part of your private request.';
    if(disconnectedSubject(request)==='order')return disconnectedHelp({subject:'order'});
    const checks=manualChecks(result).map(row=>row[2]);
    if(!checks.length)checks.push('Check the page for any changes from the original request.');
    return checks.join(' ')+' Ask only for the steps you can confirm are missing.'+
      (checks.length>1&&!result.auditExpired?' Say “walk me through the checks” to review one control type at a time.':'');
  }

  function alternative(result){
    if(result.trail?.at(-1)?.signal==='rate limit')return retryHints['rate limit'];
    if(result.kind==='ask')return 'The planner didn’t start. Ask for just the first step and check its result before continuing.';
    if(result.kind!=='read')return nextStep(result);
    const reason=flat(result.why);
    if(/\b(?:account|permission|access|shared|unauthori[sz]ed|forbidden)\b/.test(reason))
      return 'Check access to this data with the account owner before trying again.';
    if(/\b(?:rate limit|too many requests|quota|429)\b/.test(reason))
      return 'Pause retries and check when the data provider allows another request.';
    if(/\b(?:offline|network|connection|timed? out|timeout)\b/.test(reason))
      return 'Check whether other desk data is updating. If several feeds have stopped, check your connection before retrying.';
    if(result.name==='news'||/\bcalendar\b/.test(reason))
      return 'Open the calendar directly and check whether country or impact filters hide the events you need.';
    if(result.name==='heads'||/\bheadlines?\b/.test(reason))
      return 'Open the news feed directly and compare the latest publication time with the period you asked about.';
    if(result.name==='trend'||/\bcandles?\b/.test(reason))
      return 'Open the chart directly and check for gaps in the candle history and whether replay is active.';
    return 'Compare the timestamp for this market with another quote on the desk to see whether just one feed is stale.';
  }

  // An unconnected planner action has no trusted completion receipt. Store only
  // broad subjects and manual reports, never a request, model reply or action name.
  function disconnectedSubject(q){
    if(/^(?:(?:please|can you|could you) )*(?:remember|save|note|write|log|make a note|keep in mind|don'?t forget)\b/.test(q))return 'private';
    if(/\b(?:place|send|submit|execute|buy|sell|close|cancel)\b.*\b(?:orders?|position|trade)\b|^(?:buy|sell)\b/.test(q))return 'order';
    if(/\b(?:opportunit(?:y|ies)|oppurtunit(?:y|ies)|opurtunit(?:y|ies)|oppertunity|trade set[ -]?ups?|trading set[ -]?ups?|chart analysis|(?:analyse|analyze|read|scan|review) (?:the |my |this |that )?chart)\b/.test(q))return 'setup';
    if(/\b(?:alerts?|reminders?|notify|remind|ping)\b/.test(q))return 'alert';
    if(/\b(?:indicators?|ema|sma|rsi|macd|vwap|bollinger|atr)\b/.test(q))return 'study';
    if(/\b(?:draw|mark|boxes|box|trendlines?|supply|demand|fib|fibonacci|zones?)\b/.test(q))return 'drawing';
    if(/\b(?:chart|layout|split|panes?|panels?)\b/.test(q))return 'layout';
    if(/\b(?:code|backtest|strateg(?:y|ies)|scripts?)\b/.test(q))return 'strategy';
    return 'other';
  }
  function disconnectedHelp(item,more=false){
    const where=item.chart?'On X Charts, ':'Open X Charts, then ';
    switch(item.subject){
      case 'private':return 'Check your saved entries before making another copy. I won’t repeat the private text.';
      case 'order':return 'Check your open orders, positions and activity directly with your broker before doing anything else. I can’t verify an execution here.';
      case 'setup':return where+(more?'check the selected market, timeframe and latest closed candles. Ask for one chart reading at a time.':'select the intended panel and ask “scan this chart for a trade opportunity”. That asks for chart analysis, not an order.');
      case 'alert':return 'Check existing alerts for the same market, condition and price before creating another.';
      case 'study':return where+(more?'check the indicator name, period and visibility on the selected panel.':'ask “show me chart indicators” to see what is already there.');
      case 'drawing':return where+(more?'check the panel, timeframe and replay position before asking for one drawing at a time.':'inspect the existing marks on the intended chart before asking for any missing drawings.');
      case 'layout':return where+'ask “show me chart layout” to identify the active panel before changing it.';
      case 'strategy':return 'Open Astraea for its strategy and code tools. Check any existing work before starting again.';
      default:return 'Check the page for existing changes, then name the specific control and one intended action.';
    }
  }
  const disconnectedStatus=item=>item.partial?
    'Some controls aren’t connected on this page. Other steps may already have run.':
    'This page didn’t confirm the requested action. The control isn’t connected here.';
  const checkNames={layout:'Chart layout',study:'Indicators',drawing:'Chart drawings',alert:'Alerts',setup:'Setup review',strategy:'Strategy tools'};
  function disconnectedChecks(q){
    const primary=disconnectedSubject(q);
    const parts=q.split(/(?:[,;] *| (?:and then|and|then|plus) )/);
    if(primary==='private'||parts.some(part=>disconnectedSubject(part)==='private'))return {subject:'private'};
    if(primary==='order'||parts.some(part=>disconnectedSubject(part)==='order'))return {subject:'order'};
    const keys=new Set();
    for(const part of parts){
      const kind=disconnectedSubject(part);
      if(Object.hasOwn(checkNames,kind))keys.add(kind);
    }
    if(Object.hasOwn(checkNames,primary))keys.add(primary);
    const checks=Object.keys(checkNames).filter(key=>keys.has(key));
    return {subject:primary,checks,reports:{},undo:[]};
  }
  // A failed request and a completed scan with a negative finding are different.
  // Keep only categories from the failure and the user's own corrections. These
  // cannot verify chart state, submit a scan or resume a pending operation.
  function scanFailure(reason){
    if(/no chart was switched or scanned/i.test(reason))return 'target';
    if(/(?:active|selected) chart changed|requested scan changed|setup question changed/i.test(reason))return 'changed';
    if(/chart is hidden|chart (?:is )?unavailable|visible chart again/i.test(reason))return 'hidden';
    if(/(?:candles|bars) (?:cannot be verified|changed|are missing)|not enough (?:closed |completed )?(?:candles|bars)|chart clock cannot be verified/i.test(reason))return 'history';
    if(/controls? (?:are |is )?not connected|not executed: note/i.test(reason))return 'disconnected';
    return 'unknown';
  }
  // These comparisons are the user's observations about one reply, not live
  // readings. Keep fixed fields only. Every edit replaces the snapshot so
  // examining an expired turn cannot change a live review through a shared ref.
  function compareScan(q,item,question,evidence,reported){
    const start=/^(?:walk me through (?:the |my )?scan (?:checks|mismatch)|help me check (?:this|the|my) scan|(?:the |this )?(?:scan|analysis|reply) (?:doesn'?t match|disagrees with|does not match) (?:my |the |this )?chart|that(?:'s| is) not what i see|i (?:can )?see a setup(?: on (?:my|the) chart)?|why (?:doesn'?t|does not) (?:the |this )?(?:scan|analysis|reply) match (?:my |the |this )?chart)$/.test(q);
    const review=/^(?:show|review|explain|summarise|summarize) (?:my |the )?scan (?:comparison|mismatch|evidence)$|^what (?:still differs|do we know about the scan)$/.test(q);
    const state=item.scanComparison;
    if(!state&&!start&&!review)return null;
    const fields=['market','panel','timeframe','replay','candle'];
    const names={market:'market',panel:'panel',timeframe:'timeframe',replay:'replay position',candle:'last completed candle'};
    const advice={market:'Compare the symbol in the reply with the symbol on the intended chart.',
      panel:'Check the selected panel number against the chart you meant to review.',
      timeframe:'Compare the chart interval with the interval printed in the reply.',
      replay:'Check live versus replay mode and the position of the replay cursor.',
      candle:'Compare the timestamp of the most recent closed candle in each view. Leave the forming candle out.'};
    const first=state||{values:{},past:[]},values={...first.values};
    const key=w=>w==='interval'?'timeframe':w==='symbol'?'market':w.startsWith('replay')?'replay':w.endsWith('candle')?'candle':w;
    const words=q.replace(/^(?:(?:no,|actually,?|sorry,?|i meant|correction,?) )+/,'').replace(/^(?:the |my )/,'')
      .replace(/^(same|different|wrong|correct|unknown) (market|symbol|panel|timeframe|interval|replay position|candle)$/,'$2 $1');
    const named=/^(market|symbol|panel|timeframe|interval|replay(?: position)?|(?:last |closed |completed |last completed )?candle) (?:is |was )?(same|the same|right|correct|matches|different|wrong|doesn'?t match|does not match|unknown|unclear|not shown)$/.exec(words);
    const short=/^(?:it(?:'s| is) |they )?(same|the same|matches|different|doesn'?t match|not shown|unsure|unknown|not sure)$/.exec(words);
    const undo=/^(?:undo|take back) (?:my |the )?(?:last )?scan (?:comparison|check|correction)$/.test(q);
    const clear=/^(?:clear|discard|stop) (?:my |the )?scan comparison$/.test(q);
    const next=/^(?:next scan check|what (?:should i compare|do i compare next|else should i check)|why (?:that|this) check)$/.test(q);
    if(!start&&!review&&!named&&!short&&!undo&&!clear&&!next)return null;
    if(clear){
      if(question)return 'That would clear this comparison only. Nothing changed.';
      delete item.scanComparison;
      return 'Cleared the comparison. The original page report is unchanged.';
    }
    const pending=fields.find(f=>!values[f]);
    let past=first.past;
    if(undo){
      if(!past.length)return 'No scan comparison edit to undo.';
      if(question)return 'That would undo one comparison edit. Nothing changed.';
      const {field,before}=past.at(-1);
      if(before)values[field]=before;else delete values[field];
      past=past.slice(0,-1);
    }else if(named||short){
      const field=named?key(named[1]):pending,answer=named?named[2]:short[1];
      if(!field)return 'Name the field to correct, for example “the timeframe is different”. Nothing changed.';
      const status=/^(?:wrong|different|doesn'?t match|does not match)$/.test(answer)?'different':
        /^(?:not shown|unknown|unclear|unsure|not sure)$/.test(answer)?'unknown':'same';
      if(question)return 'I can’t verify the '+names[field]+'. '+advice[field]+' Nothing changed.';
      if(values[field]!==status){
        past=[...past,{field,before:values[field]}].slice(-10);
        values[field]=status;
      }
    }
    item.scanComparison={values,past};
    const gaps=fields.filter(f=>!values[f]),different=fields.filter(f=>values[f]==='different'),unknown=fields.filter(f=>values[f]==='unknown');
    const line=fields.filter(f=>values[f]).map(f=>names[f]+' — '+values[f]).join(', ');
    const lines=[];
    if(start||review)lines.push('Original report • '+evidence+(reported?' You reported '+reported+'.':'')+
      (reported==='no scan result'||reported==='note instead of analysis'?' If the reply contains no chart details, use “not shown” instead of guessing.':''));
    if(line)lines.push('Your comparison • '+line+'.');
    if(different.length)lines.push('First difference • '+advice[different[0]]+' A different view can change the comparison.');
    if(gaps.length){
      const f=gaps[0];
      lines.push(advice[f]+' Is the '+names[f]+' the same? Say “same”, “different” or “not shown”.');
    }else if(unknown.length)lines.push('Still unknown • '+unknown.map(f=>names[f]).join(', ')+'. '+advice[unknown[0]]);
    else if(!different.length)lines.push('All five match by your account. Compare the supply and demand checks in the reply with the closed candle. Matching views alone cannot confirm a setup.');
    if(!gaps.length||review)lines.push('No scan or chart change ran during these checks.');
    return lines.join('\n');
  }
  function scanHelp(q,item,question){
    const why={
      disconnected:'The page didn’t confirm a chart scan. A disconnected control tells us nothing about whether a setup exists.',
      target:'The report says no chart was switched or scanned. Compare the requested market, panel and timeframe with the active chart.',
      changed:'The scan or selected chart changed. The earlier review cannot establish what’s on the current panel.',
      hidden:'The report couldn’t confirm a visible chart. Bring the intended panel into view.',
      history:'The report couldn’t verify the candle history. Check that completed candles have loaded on the intended timeframe.',
      unknown:'I don’t have a confirmed scan result or enough evidence to identify the cause.'
    };
    const evidence=why[item.scanFailure||'disconnected'];
    const prompts={
      result:['no scan result','Check the reply for the market, timeframe and a finding about closed candles. A missing reply is not a negative finding.'],
      negative:['no clear setup','That wording describes a finding. Check which completed candle and which supply or demand checks the reply used. It doesn’t rule out a later setup.'],
      marks:['analysis without drawings','An analysis reply and a drawing are separate. Inspect the selected panel and drawing visibility before asking for any missing mark.'],
      wrong:['wrong chart','Select the intended panel and verify its market and timeframe before asking for a fresh scan.'],
      candles:['missing candles','Wait for completed candles to load. Check the timeframe and replay position. A forming candle cannot replace a completed one.'],
      note:['note instead of analysis','A note message isn’t chart analysis. I can’t confirm a note was saved. Ask for a read-only chart scan separately.']
    };
    const start=/^(?:why (?:didn'?t you|did you not) (?:scan|analyse|analyze|read) (?:it|the chart|this chart)|why (?:no|is there no) (?:analysis|trade opportunity|setup|scan result)|did (?:you (?:actually )?(?:scan|analyse|analyze|read) (?:it|the chart|this chart)|the scan (?:run|work|fail))|(?:does |did )?that mean(?:s)? (?:there (?:is|was) )?no (?:setup|opportunity|trade opportunity)|what went wrong with the scan|why (?:a |the )?note)$/.test(q);
    const words=q.replace(/^(?:(?:actually|sorry),?|no,) /,'').replace(/^(?:it says|it said|the reply says|the reply said|i see) /,'');
    const report=/^(?:no (?:scan result|analysis|reply|answer)|the scan result is missing|i got no (?:answer|analysis|result))$/.test(words)?'result':
      /^(?:no clear (?:setup|retest)|no setup found)$/.test(words)?'negative':
      /^(?:no drawings|only text|text only|analysis (?:but|with) no drawings|nothing was drawn|you didn'?t draw anything)$/.test(words)?'marks':
      /^(?:wrong (?:chart|market|panel|timeframe)|the (?:chart|market|panel|timeframe) is wrong)$/.test(words)?'wrong':
      /^(?:no (?:closed |completed )?(?:candles|bars)|(?:candles|bars) (?:are )?missing|not enough candles)$/.test(words)?'candles':
      /^(?:not executed:? note|a note|i (?:asked for|wanted|meant) (?:chart )?analysis,? not a note)$/.test(words)?'note':null;
    const review=/^(?:review (?:my |the )?scan report|what did i report|show (?:my |the )?scan checks)$/.test(q);
    const comparison=compareScan(q,item,question,evidence,prompts[item.scanReports?.at(-1)]?.[0]);
    if(comparison)return comparison;
    const undo=/^undo (?:my |the )?(?:last )?scan report$/.test(q);
    const exact=/^(?:how (?:do|can) i (?:ask for|request) (?:a )?(?:fresh )?(?:scan|chart analysis)|what should i ask (?:for )?instead)$/.test(q);
    const follow=item.scanReports?.length&&/^(?:what (?:does that mean|should i check|now)|what next|what should i do next)$/.test(q);
    if(!start&&!report&&!review&&!undo&&!exact&&!follow)return null;
    if(exact)return 'On the intended X Charts panel, say “check for a trade setup”. Check the market and timeframe in the reply. I haven’t run another scan.';
    if(start)return evidence+' What did you see — “no scan result”, “no clear setup”, “only text” or “not executed: note”?';
    const history=item.scanReports||[];
    if(report&&question)return 'I can’t verify that here. '+prompts[report][1]+' Your report is unchanged.';
    if(undo&&question)return 'That would remove your latest scan report only. Nothing changed.';
    if(undo)history.pop();
    if(report&&history.at(-1)!==report){history.push(report);item.scanReports=history.slice(-8);}
    const current=prompts[history.at(-1)];
    return (review?evidence+' ':'')+(current?'You reported '+current[0]+'. '+current[1]:'No manual scan report remains.')+
      (report&&['negative','wrong','marks'].includes(report)&&!item.scanComparison?' Say “help me check this scan” to compare the views.':'')+' No actions repeated.';
  }
  function disconnectedReview(q,item,question){
    if(!item.checks)return null;
    const words=q.replace(/^(?:(?:no|sorry|actually|okay|ok)[, ]+)+/,'').replace(/^(?:please )?(?:can you |could you )?/,'');
    const label=s=>({
      chart:'layout',layout:'layout','chart layout':'layout',panels:'layout',panel:'layout',
      study:'study',studies:'study',indicators:'study',indicator:'study',rsi:'study',ema:'study',
      drawing:'drawing',drawings:'drawing',zones:'drawing',zone:'drawing','supply and demand':'drawing',fibonacci:'drawing',
      setup:'setup','set up':'setup','trade setup':'setup','trade opportunity':'setup','chart analysis':'setup','setup review':'setup',
      alert:'alert',alerts:'alert',reminder:'alert',strategy:'strategy',backtest:'strategy'
    })[s.replace(/^(?:the |an? |my )/,'')];
    const correction=/^(?:i meant|i mean|i wanted|i was asking for|switch the check to) (.+?)(?:,? not (.+?))?(?: instead)?$/.exec(words);
    const selected=correction&&label(correction[1]);
    const {checks,reports,undo}=item;
    const view=(kind,more=false)=>disconnectedHelp({...item,subject:kind},more);
    const heading=kind=>checkNames[kind]+' • '+(reports[kind]||'unchecked');
    const summary=rows=>rows.map(k=>(checks.indexOf(k)+1)+'. '+heading(k)).join('\n');
    const select=kind=>{
      item.subject=kind;
      return heading(kind)+'. '+view(kind);
    };
    if(selected&&Object.hasOwn(checkNames,selected)){
      if(question)return 'For '+checkNames[selected].toLowerCase()+', here’s the check. '+view(selected)+' Nothing changed.';
      if(!checks.includes(selected))checks.push(selected);
      const rejected=correction[2]&&label(correction[2]);
      if(rejected&&rejected!==selected&&checks.includes(rejected)){
        checks.splice(checks.indexOf(rejected),1);
        delete reports[rejected];
        if(rejected==='setup'){delete item.scanReports;delete item.scanComparison;}
        item.undo=undo.filter(r=>r.key!==rejected);
      }
      return 'Understood. I’ve changed the guidance only. '+select(selected);
    }
    if(!checks.length)return null;
    if(item.subject==='setup'){
      const scan=scanHelp(q,item,question);
      if(scan)return scan;
    }
    if(/^(?:what (?:exactly )?(?:should|can) i (?:ask|say|type)|how (?:do|should) i (?:ask|phrase it)|give me (?:the |a )?(?:exact )?(?:words|command))$/.test(words))
      return view(item.subject)+' I haven’t repeated the request.';
    if(/^(?:show|list|review|start)(?: me)? (?:the |my )?(?:page checks|page checklist|recovery checks|checks for this request)$|^what should i check first$/.test(words)){
      if(words==='what should i check first'||words.startsWith('start '))return select(checks[0]);
      return 'Manual checks in suggested order. These are not execution results.\n'+summary(checks)+'\nSay “show check 1”, then “I can see it”, “it’s missing” or “I’m not sure”.';
    }
    if(/^(?:what (?:is|was) (?:still )?missing|what did i report missing|show missing checks)$/.test(words)){
      const missing=checks.filter(k=>reports[k]==='reported missing');
      return missing.length?'You reported these missing.\n'+summary(missing)+'\nInspect the page before redoing anything.':'You haven’t reported anything missing. I can’t confirm execution.';
    }
    if(/^(?:what (?:else )?(?:is left to check|do i still need to check)|show (?:unresolved|unchecked) checks)$/.test(words)){
      const pending=checks.filter(k=>!reports[k]||reports[k]==='unsure');
      return pending.length?'Still to check\n'+summary(pending):'Every check has your report. That doesn’t verify what ran.';
    }
    const pick=/^(?:show|explain|review|go to) (?:page )?check (?:number )?([1-9]|one|two|three|four|five|six)$/.exec(words);
    const adjacent=/^(?:show |go to )?(?:the )?(next|previous|first|last) (?:page )?check$/.exec(words);
    if(pick||adjacent){
      const n=pick?(+pick[1]||['one','two','three','four','five','six'].indexOf(pick[1])+1)-1:
        ({first:0,last:checks.length-1,next:checks.indexOf(item.subject)+1,previous:checks.indexOf(item.subject)-1})[adjacent[1]];
      return checks[n]?select(checks[n]):'That check is outside the list. Say “show page checks”.';
    }
    if(/^(?:undo|take back) (?:my |the )?(?:last )?(?:page check|check report)$/.test(words)){
      const entry=undo.at(-1);
      if(!entry)return 'No manual check to undo.';
      if(question)return 'That would undo your report for '+checkNames[entry.key]+'. Nothing changed.';
      undo.pop();
      if(entry.before)reports[entry.key]=entry.before;else delete reports[entry.key];
      return 'Only your report changed. '+select(entry.key);
    }
    const report=/^(?:(?:i (?:can |can't |don't |cannot )?see|i found) (.+)|(.+?)(?: is| are|'s) (?:there|visible|present|missing|absent)|i'm not sure|i am not sure)$/.exec(words);
    if(report){
      const name=report[1]||report[2]||'it';
      const key=/^(?:it|that|them)$/.test(name)?item.subject:label(name);
      if(!checks.includes(key))return null;
      if(question)return 'I can’t verify that from here. '+view(key,true)+' Your reports haven’t changed.';
      const status=/(?:missing|absent)$/.test(words)?'reported missing':/not sure$|^i (?:can't|don't|cannot) see /.test(words)?'unsure':'reported visible';
      if(reports[key]!==status){
        undo.push({key,before:reports[key]});if(undo.length>12)undo.shift();
        reports[key]=status;
      }
      item.subject=key;
      const next=checks.find(k=>!reports[k]);
      return heading(key)+'. '+(status==='reported visible'?'I can’t tell whether it was already there.':view(key,true))+
        (next?' Next, check '+checkNames[next].toLowerCase()+'. Say “show check '+(checks.indexOf(next)+1)+'”.':' No actions repeated.');
    }
    return null;
  }

  // Voice troubleshooting uses only the symptoms volunteered in this exchange.
  // It does not request device access, capture audio, or replay the last action.
  const voiceChecks={
    start:['Voice issue','Which part is off? Say “no transcript”, “wrong words”, “slow reply”, “no audio” or “robotic voice”.'],
    input:['No transcript','Check whether the mic is listening and whether the site has microphone permission. If you see a warning, tell me “permission denied”.','Check which microphone the browser is using and whether its input meter moves. Say “meter moves” or “meter stays flat”.'],
    denied:['Permission warning','Review microphone access for this site and your browser in device privacy settings. Only allow it if you want to use voice.','If permission is managed or unavailable, use typing. You do not need to repeat the last command.'],
    flat:['No input level','Check the physical mute switch and which input is selected.','If another app is using the microphone, compare the input meter with that app closed.'],
    meter:['Input level reported','A moving meter shows input activity. Check whether this site is listening on that same device.','Use an unrelated phrase like “good morning”. If the words appear incorrectly, say “wrong words”.'],
    words:['Recognition','Compare the displayed words with what you said. If a symbol, number or direction changed, type that detail before approving anything.','For a reading, say “check what you heard first”. Keep symbols and numbers separate and use the spelling on the chart.'],
    clipped:['Cut-off speech','If the first word disappears, wait for the listening indicator before speaking. If the ending disappears, pause briefly after the final word.','Try an unrelated greeting with the microphone closer. Check whether the beginning or the ending is still missing.'],
    slow:['Response timing','Where is the wait? Say “before the transcript”, “before the answer” or “after the answer”.','You can report timings in order, for example “transcript 1 second, answer 3 seconds, audio 6 seconds”. Count each from when you finished speaking.'],
    transcript:['Speech to text delay','Check how long the words take to appear after you stop speaking. Background sound can make the end of speech harder to detect.','Compare the delay for a short greeting in a quiet setting with the delay for a longer sentence.'],
    answer:['Answer delay','If the words appear promptly, compare the same harmless greeting by typing. A delay in both cases can reflect answer processing.','Check whether only longer requests are slow. Avoid resubmitting an action while waiting for confirmation.'],
    playback:['Playback delay','If text is already visible, note when the first sound starts. That separates the playback wait from answer generation.','Compare the first spoken greeting with a later one. A slow first response alone does not identify the cause.'],
    silent:['Text without sound','Check whether spoken replies are enabled and the tab is muted. Seeing an answer does not tell me whether audio played.','Check the selected output device, including connected headphones. If other audio works, try a harmless greeting with voice enabled.'],
    robot:['Voice quality','Does it sound mechanical throughout, or only on numbers and symbols? Say “whole voice” or “numbers only”.'],
    whole:['Voice quality throughout','Check which voice is selected and whether a fallback voice is indicated. I cannot identify the active voice from the sound description alone.'],
    numbers:['Pronunciation','Check the exact characters on screen. Correct text with mispronounced numbers points to spoken delivery. Wrong text needs a recognition check first.'],
    echo:['Echo or duplicate speech','Check whether another Saturn tab is speaking. If the microphone hears the reply, headphones can help isolate it.','If the same command appears twice, inspect the page before doing anything again.']
  };
  function voiceReport(q){
    const text=q.replace(/^(?:help, |please )/,'').replace(/^(?:actually,? |no, )/,'');
    const patterns=[
      ['start',/^(?:help (?:with|me fix) (?:my |the )?(?:mic|microphone|voice)|troubleshoot (?:the )?(?:voice|mic)|voice (?:is )?not working)$/],
      ['input',/^(?:(?:my |the )?(?:mic|microphone) (?:isn't working|is not working|doesn't work)|you (?:can't|cannot|don't) hear me|no transcript|my words (?:never|don't) appear)$/],
      ['denied',/^(?:mic|microphone) (?:access |permission )?(?:is |was )?(?:blocked|denied)$/],
      ['words',/^(?:you (?:don't|can't|cannot) understand my accent|the transcript is wrong|you keep getting (?:my words|the numbers|the symbol) wrong)$/],
      ['clipped',/^(?:you (?:cut me off|keep cutting me off|miss the (?:first|last) word)|my speech gets cut off)$/],
      ['slow',/^(?:slow (?:voice )?reply|(?:your |the )?(?:spoken replies|voice replies) (?:are|sound) (?:too |very )?slow|you take too long to (?:speak|answer|reply)|why (?:are your voice replies|is your voice) so slow)$/],
      ['silent',/^(?:no audio|i (?:can't|cannot) hear you|you (?:only (?:answer|reply) (?:by|in|with) text|aren't speaking)|i (?:see|get) (?:the )?(?:text|reply) but (?:there's )?no (?:sound|audio))$/],
      ['robot',/^(?:your voice (?:sounds|is|still sounds)|you sound) (?:too |so |very )?(?:robotic|like a robot|mechanical)$/],
      ['echo',/^(?:i hear you twice|your voice echoes|you repeat yourself twice|the mic picks up your voice)$/]
    ];
    return patterns.find(([,re])=>re.test(text))?.[0];
  }
  const timingStages=['transcript','answer','playback'];
  const timingDelta=n=>n===0?'unchanged':Math.abs(n)+' ms '+(n>0?'slower':'faster');
  function timingSummary(sample){
    const stages=timingStages.map((name,i)=>name+' '+sample.spans[i]+' ms');
    return 'Your reported waits • '+stages.join(', ')+'. Total '+sample.total+' ms'+(sample.source?' • '+sample.source+' reply':'')+'. ';
  }
  function timingPair(a,b){
    const changes=timingStages.map((s,i)=>s+' '+timingDelta(b.spans[i]-a.spans[i]));
    const caveat=a.source&&b.source&&a.source!==b.source?' These were different reply types.':'';
    return 'Your reports '+a.id+' → '+b.id+' • total '+timingDelta(b.total-a.total)+'. '+changes.join(', ')+'.'+caveat;
  }
  function reviewVoiceTimings(q,session,finish,question){
    const samples=session.samples||[];
    const pair=/^compare (?:voice )?(?:samples|timings) (\d+) (?:and|with|to) (\d+)$/.exec(q);
    const source=/^(?:compare (?:the )?first (?:and|with) follow[ -]?up (?:replies|timings)|is (?:the )?first reply slower)$/.test(q);
    const focus=/^(?:show|read|inspect) (?:voice )?(?:sample|timing) (first|latest|previous|next|\d+)$/.exec(q);
    const last=/^(?:compare (?:my |the )?(?:last two )?voice (?:samples|timings)|what changed since (?:the )?last (?:sample|timing))$/.test(q);
    const list=/^(?:list|show|review) (?:my |the )?voice (?:samples|timings)$/.test(q);
    const advice=/^(?:what should i check for that (?:sample|timing)|which stage (?:was slowest|took longest))$/.test(q);
    const remove=/^(?:undo (?:the )?last (?:voice )?(?:sample|timing)|clear voice timings)$/.test(q);
    const median=/^(?:show (?:my |the )?median (?:voice )?(?:waits|timings)|what is my typical voice delay)$/.test(q);
    if(!pair&&!source&&!focus&&!last&&!list&&!advice&&!remove&&!median)return null;
    if(!samples.length)return finish('No timings reported. Give elapsed times from the end of your sentence, for example “transcript 1 second, answer 2 seconds, audio 3 seconds”.');
    const selected=samples.find(s=>s.id===session.sampleId)||samples.at(-1);
    if(remove){
      const keep=q.startsWith('clear')?[]:samples.slice(0,-1);
      if(question)return finish('That would leave '+keep.length+' timing reports. Nothing changed.');
      const history=session.history.filter(h=>!h.sampleId||keep.some(s=>s.id===h.sampleId));
      return finish('Timing reports remaining • '+keep.length+'.',{...session,samples:keep,sampleId:keep.at(-1)?.id,
        history:history.length?history:[{key:'slow',index:1}]});
    }
    if(list)return finish(samples.map(s=>'Sample '+s.id+' • '+s.total+' ms'+(s.source?' • '+s.source+' reply':'')).join('\n')+'\nUser-reported elapsed times only.');
    if(focus){
      const n=samples.indexOf(selected),id=focus[1];
      const item=id==='first'?samples[0]:id==='latest'?samples.at(-1):id==='next'?samples[n+1]:id==='previous'?samples[n-1]:samples.find(s=>s.id===+id);
      if(!item)return finish('That sample is unavailable. Still on sample '+selected.id+'.');
      return finish('Sample '+item.id+' • '+timingSummary(item),{...session,sampleId:item.id});
    }
    if(advice)return finish('Sample '+selected.id+' • '+timingSummary(selected)+timingAdvice(selected));
    if(median){
      if(samples.length<3)return finish('Report at least three samples to summarize typical waits.');
      const mid=fn=>{
        const a=samples.map(fn).sort((a,b)=>a-b);
        return (a[Math.floor((a.length-1)/2)]+a[Math.floor(a.length/2)])/2;
      };
      return finish('Medians across '+samples.length+' reported replies • total '+mid(s=>s.total)+' ms. '+
        timingStages.map((k,i)=>k+' '+mid(s=>s.spans[i])+' ms').join(', ')+'. Each median is calculated separately.');
    }
    const a=source?samples.findLast(s=>s.source==='first'):pair?samples.find(s=>s.id===+pair[1]):samples.at(-2);
    const b=source?samples.findLast(s=>s.source==='follow-up'):pair?samples.find(s=>s.id===+pair[2]):samples.at(-1);
    if(!a||!b||a===b)return finish(source?'Label one timing “first reply” and another “follow-up reply” before the transcript time.':'Choose two different reported samples. Say “list voice timings”.');
    return finish(timingPair(a,b)+(source?' Comparing the latest report of each type. A difference alone cannot explain its cause.':''));
  }
  function timingAdvice(sample){
    const peak=Math.max(...sample.spans),keys=timingStages.filter((_,i)=>sample.spans[i]===peak);
    if(keys.length!==1)return 'No single stage took longest.';
    const key=keys[0];
    const cue=key==='playback'&&sample.source==='first'?' Compare a follow-up greeting before assuming every reply has this delay.':
      key==='playback'&&sample.source==='follow-up'?' This was a follow-up, so check whether playback also starts late on another short reply.':'';
    return 'Longest reported stage • '+key+'. '+voiceChecks[key][1]+cue;
  }
  function voiceRecovery(q,state,at,turn,question){
    const fresh=state&&state.turn===turn-1&&at>=state.at&&at-state.at<300000;
    let key=voiceReport(q);
    if(!fresh&&!key)return null;
    const session=fresh?state:{at,history:[]};
    const finish=(text,next=session)=>({text,next:next&&{...next,turn}});
    if(fresh&&/^(?:stop voice troubleshooting|forget (?:the )?voice checks|voice works now|it's working now)$/.test(q))
      return finish('Voice checks closed. I did not repeat your earlier request.',null);
    if(fresh&&/^(?:what did we check|review voice checks|summarize voice checks)$/.test(q))
      return finish('Reported symptoms • '+session.history.map(s=>voiceChecks[s.key][0]).join(' → ')+'. No device settings were read or changed.');
    if(fresh&&/^(?:undo voice report|back to the previous symptom)$/.test(q)){
      if(session.history.length<2)return finish('There is no earlier symptom in this review.');
      const history=session.history.slice(0,-1),prior=history.at(-1);
      const removed=session.history.at(-1).sampleId;
      return finish(voiceChecks[prior.key][prior.index],{...session,history,samples:removed?session.samples.filter(s=>s.id!==removed):session.samples});
    }
    if(fresh){
      const follow=new Map([['permission denied','denied'],['meter moves','meter'],['meter stays flat','flat'],['wrong words','words'],
        ['before the transcript','transcript'],['before the answer','answer'],['after the answer','playback'],['whole voice','whole'],['numbers only','numbers']]);
      key=key||follow.get(q);
      const timingReview=reviewVoiceTimings(q,session,finish,question);
      if(timingReview)return timingReview;
      const timing=/^(?:(first|follow[ -]?up) reply[:,]? )?transcript (\d{1,6}(?:\.\d{1,3})?) ?(ms|s|seconds?),? answer (\d{1,6}(?:\.\d{1,3})?) ?(ms|s|seconds?),? audio (\d{1,6}(?:\.\d{1,3})?) ?(ms|s|seconds?)$/.exec(q);
      if(timing){
        const [t,a,p]=[2,4,6].map(i=>Math.round(Number(timing[i])*(timing[i+1]==='ms'?1:1000)));
        if(a<t||p<a)return finish('Use elapsed times from the same starting point, in transcript, answer, audio order. I kept your previous report.');
        const spans=[t,a-t,p-a],peaks=timingStages.filter((_,i)=>spans[i]===Math.max(...spans));
        const id=(session.sequence||0)+1,source=timing[1]&&(timing[1]==='first'?'first':'follow-up');
        const sample={id,source,spans,total:p},previous=session.samples?.at(-1);
        const message=timingSummary(sample)+timingAdvice(sample);
        if(question)return finish(message+' Hypothetical only. No sample added.');
        const item={key:peaks.length===1?peaks[0]:'slow',index:1,sampleId:id};
        return finish('Sample '+id+' • '+message+(previous?'\n'+timingPair(previous,sample):''),
          {...session,sequence:id,sampleId:id,samples:[...(session.samples||[]),sample].slice(-8),history:[...session.history,item].slice(-8)});
      }
      if(!key&&(RETRY.test(q)||/^(?:next check|what else can i check|i checked that|still not working)$/.test(q))){
        const prior=session.history.at(-1),steps=voiceChecks[prior.key];
        if(RETRY.test(q))return finish('I have not replayed any requests. '+steps[prior.index]);
        if(prior.index+1>=steps.length)return finish('No further checks for that symptom. Tell me what changed or use typing. I have not repeated anything.');
        return finish(steps[prior.index+1],{...session,history:[...session.history.slice(0,-1),{...prior,index:prior.index+1}]});
      }
    }
    if(!key)return null;
    const previous=session.history.at(-1),same=previous?.key===key;
    const item=same?previous:{key,index:1};
    return finish(voiceChecks[key][item.index],same?session:{...session,history:[...session.history,item].slice(-8)});
  }
  function wrap(talk,deps={}){
    const desk=()=>deps.desk||root.AureumPetDesk;
    const now=()=>deps.now?deps.now():Date.now();
    let turn=0,last=null,end=null,asked=0,retrying=null,voice=null;
    const called=k=>{const n=desk()?.called?.(k)||k;return n.includes('/')?n:n.toLowerCase();};
    const market=s=>{const w=String(s).replace(/^(?:the )/,'').trim();return w&&w.split(' ').length<=2?desk()?.marketIn?.(w)||null:null;};
    const quote=q=>'“'+q+'”';
    // keeps the earlier request the one a following correction works on, across a reply of ours in words
    const keepLast=()=>{if(last){last.turn=turn;talk.did(last.q,last.kind,last.intent);}};

    // Compare independent requests, counting a retry chain only once.
    // Keep no request, quote, provider message or user-supplied identifier.
    const chains=new WeakMap(),topics={...WHAT,past:'historical price',trend:'trend'};
    let readings=[],lastClock=null,muted=false,readingFocus=null;
    function trimReadings(at){
      if(!Number.isFinite(at)||at<lastClock){readings=[];readingFocus=null;}
      lastClock=Number.isFinite(at)?at:null;
      readings=readings.filter(r=>at-r.start<600000);
    }
    function recordReading(result,previous){
      const at=result.reportedAt;
      trimReadings(at);
      if(!Number.isFinite(at)||!Object.hasOwn(topics,result.name)||!Object.hasOwn(desk()?.markets||{},result.market))return;
      let row=previous&&chains.get(previous);
      if(previous&&!readings.includes(row))return;
      if(!row){
        row={start:at,market:result.market,name:result.name,signals:new Map(),sequence:[]};
        readings.push(row);
        if(readings.length>24)readings.shift();
      }
      row.signal=retrySignal(result);
      row.retried=!!previous;
      if(row.sequence.at(-1)!==row.signal){
        row.sequence.push(row.signal);
        if(row.sequence.length>8){row.sequence.shift();row.clipped=true;}
      }
      row.at=at;
      row.waitUntil=result.waitSeconds?at+result.waitSeconds*1000:null;
      if(!result.ok&&row.signal!=='unclassified'){
        if(!row.signals.has(row.signal))row.signals.set(row.signal,at);
      }
      chains.set(result,row);
    }
    const reviewModes=new Map([
      ['which ones recovered','recovered readings'],['which came back','recovered readings'],
      ['what is still failing','unresolved readings'],["what's still failing",'unresolved readings'],
      ['what keeps happening','repeated reading problems'],['what changed since then','reading changes'],
      ['which problems are shared','shared reading problems'],['when did it start','reading timeline'],
      ['what came back and failed again','reading relapses'],['what should i check first','reading priorities'],
      ['how long should i wait','reading waits'],['show the evidence','reading history']
    ]);
    function readingIntent(q){
      const direct=/^(?:show (?:my |the )?|review )(reading problems|repeated reading problems|recovered readings|unresolved readings|reading history|shared reading problems|reading changes|reading timeline|reading relapses|reading priorities|reading waits)(?: for (.+))?$/.exec(q);
      if(direct)return {mode:direct[1],scope:direct[2]};
      if(!readingFocus||readingFocus.turn!==turn-1)return null;
      const mode=reviewModes.get(q);
      if(mode)return {...readingFocus,mode};
      if(/^(?:all markets|across all markets|all markets again)$/.test(q))return {...readingFocus,scope:null};
      const scope=/^(?:just|only|what about|and for) (.{1,32})$/.exec(q);
      if(scope&&!/\b(?:then|and|approve|buy|sell|draw|open|cancel|save|delete|run)\b/.test(scope[1]))
        return {...readingFocus,scope:scope[1],implicit:true};
      if(RETRY.test(q)||/^(?:again|(?:repeat|retry) (?:it|that|those|them|all|the failed ones)|do (?:it|that) again)$/.test(q))
        return {...readingFocus,clarify:true};
      return null;
    }
    function readingReview(q,question,recent){
      const command=readingIntent(q);
      const control=/^(clear|forget|mute|resume) (?:my |the )?reading (history|warnings)$/.exec(q);
      const current=recent&&end.kind==='read'&&chains.get(end);
      const hint=!command&&current&&!muted&&!end.ok&&end.count===1&&!end.waitSeconds&&NEXT.test(q);
      if(!command&&!control&&!hint)return null;
      const at=now();
      trimReadings(at);
      if(command?.turn!==undefined&&(!readingFocus||at-command.opened>=120000)){
        readingFocus=null;
        return 'That reading review expired. Say “show reading history” for recent results.';
      }
      if(command?.clarify){
        readingFocus.turn=turn;
        return 'Name one market and reading to check again. I haven’t repeated anything from this summary.';
      }
      if(control){
        const clear=['clear','forget'].includes(control[1]);
        if(clear!==(control[2]==='history'))return 'Say “clear reading history”, “mute reading warnings” or “resume reading warnings”.';
        if(question)return 'The reading history and warnings are unchanged.';
        if(clear){readings=[];readingFocus=null;return 'Cleared the short reading history. Your current request is separate.';}
        muted=control[1]==='mute';
        return muted?'Repeated reading warnings muted for this conversation.':'Repeated reading warnings resumed.';
      }
      const scope=command?.scope;
      const key=scope&&Object.keys(desk()?.markets||{}).find(k=>k===scope||called(k).toLowerCase()===scope||
        desk().markets[k][1]?.split('|').includes(scope));
      if(scope&&!key){
        if(command.implicit)return null;
        return 'Name one market, for example “show reading problems for gold”.';
      }
      const rows=key?readings.filter(r=>r.market===key):readings;
      const latest=new Map(),groups=new Map();
      for(const r of rows){
        const id=r.market+'-'+r.name;
        latest.set(id,r);
        for(const signal of r.signals.keys()){
          if(!groups.has(signal))groups.set(signal,[]);
          groups.get(signal).push(r);
        }
      }
      const label=r=>called(r.market)+' '+topics[r.name];
      const repeated=g=>(g.length===1?'1 request':g.length+' separate requests')+' • '+[...new Set(g.map(label))].join(', ');
      if(hint){
        const g=groups.get(current.signal);
        if(!g||g.length<2||!g.includes(current))return null;
        return 'I saw the '+current.signal+' signal on '+repeated(g)+'. '+retryHints[current.signal]+
          ' This doesn’t establish a shared cause. Say “show recovered readings” to check later results.';
      }
      const mode=command.mode,lines=[];
      readingFocus={mode,scope:key,turn,opened:command.opened??at};
      const seconds=ms=>Math.max(0,Math.ceil(ms/1000))+'s';
      if(mode==='reading timeline'){
        for(const [signal,g] of groups){
          const first=g.reduce((a,b)=>a.signals.get(signal)<=b.signals.get(signal)?a:b);
          lines.push(signal+' • first observed '+seconds(at-first.signals.get(signal))+' ago on '+label(first)+'.');
        }
      }else if(mode==='reading waits'){
        for(const r of latest.values())if(r.signal==='rate limit')
          lines.push(label(r)+' • '+(!r.waitUntil?'No stated interval.':at<r.waitUntil?seconds(r.waitUntil-at)+' left.':'Stated wait elapsed. Access may still be limited.'));
      }else if(mode==='reading priorities'){
        const pending=[...latest.values()].filter(r=>r.signal!=='success');
        const signals=[...new Set(pending.map(r=>r.signal))];
        const affected=s=>pending.filter(r=>r.signal===s);
        const lastSeen=s=>Math.max(...affected(s).map(r=>r.at));
        signals.sort((a,b)=>affected(b).length-affected(a).length||lastSeen(b)-lastSeen(a));
        for(const signal of signals)lines.push(signal+' • '+affected(signal).map(label).join(', ')+'. '+retryHints[signal]);
        if(lines.length)lines.unshift('Most affected readings first, then most recent. Based on the latest result per market and topic.');
      }else if(mode==='reading relapses'){
        for(const r of latest.values()){
          const series=rows.filter(x=>x.market===r.market&&x.name===r.name);
          if(r.signal!=='success'&&series.some((x,i)=>x.signal==='success'&&(x.retried||series.slice(0,i).some(y=>y.signal!=='success'))))
            lines.push(label(r)+' • succeeded after a problem, then reported '+r.signal+' '+seconds(at-r.at)+' ago.');
        }
      }else if(mode.endsWith('problems')){
        for(const [signal,g] of groups)if(mode==='shared reading problems'?new Set(g.map(r=>r.market)).size>1:g.length>1||mode==='reading problems')
          lines.push(signal+' • '+repeated(g)+'. '+retryHints[signal]);
      }else if(mode==='reading changes'){
        for(const r of latest.values()){
          const series=rows.filter(x=>x.name===r.name&&x.market===r.market).map(x=>x.signal);
          if(new Set(series).size>1)lines.push(label(r)+' • '+series.filter((s,i)=>s!==series[i-1]).join(' → '));
        }
      }else if(mode==='reading history'){
        for(const r of rows)lines.push(label(r)+' • '+(r.clipped?'… → ':'')+r.sequence.join(' → '));
      }else for(const r of latest.values()){
        if(mode==='unresolved readings'&&r.signal!=='success')lines.push(label(r)+' • '+r.signal);
        if(mode==='recovered readings'&&r.signal==='success'&&rows.some(x=>x.name===r.name&&x.market===r.market&&(x.signal!=='success'||x.retried)))
          lines.push(label(r)+(r.retried?' • succeeded on retry':' • a later request succeeded'));
      }
      return (lines.join('\n')||'No matching readings.')+'\nLast 10 minutes, up to 24 requests. Retries count once. No live check was made.'+
        (mode==='reading history'&&rows.length?'\nAsk “what’s still failing?” or “what should I check first?”':'');
    }

    function hear(){turn++;retrying=null;talk.hear();}
    function unsupported(q,partial=false,chart=false){
      last=null;asked=0;retrying=null;
      end={turn,kind:'unsupported',...disconnectedChecks(flat(q)),partial:!!partial,chart:!!chart,at:now()};
      return disconnectedStatus(end)+' '+disconnectedHelp(end)+(end.checks?.length>1?' Say “show page checks” to review the parts separately.':'');
    }
    function did(q,kind,intent){
      talk.did(q,kind,intent);
      if(!q||intent&&['say','calm','help'].includes(intent.intent))return;
      last={turn,q:String(q),kind,intent,name:intent?.intent||null,market:intent?.market||null};end=null;
    }
    // how the request just taken up ended. why: a sentence a person can read. q is given when it never reached did()
    function outcome(ok,why,q){
      const about=q||(last&&last.turn===turn?last.q:null);if(!about)return;
      const kind=q?'ask':last.kind;
      const hidden=kind==='do'&&(!why||NOTE.test(about));
      // A planner outage can occur before did(). Never revive an older command on its follow-ups.
      if(q){last=null;asked=0;}
      end={turn,kind,name:last?.name,private:hidden,q:hidden?'your private request':String(about),ok:!!ok,why:hidden?'':String(why||'').replace(/\s+/g,' ').trim().slice(0,240),again:!ok&&kind!=='do'};
      // Only a user-requested retry in this exact turn can extend a chain.
      // Carry a count and a short category trail, never a request log.
      end.count=1;
      if(end.kind==='read')end.market=last?.market;
      const continued=retrying&&retrying.kind===kind&&retrying.q===end.q&&retrying.name===end.name&&retrying.market===end.market;
      if(continued){
        end.count=retrying.count+1;
        if(!ok&&end.why&&retrying.why&&end.why.length<240&&retrying.why.length<240)
          end.same=end.why===retrying.why;
      }
      if(kind==='read'||kind==='ask')rememberRetry(end,continued?retrying:null,now());
      if(kind==='read')recordReading(end,continued?retrying:null);
      retrying=null;
      if(ok&&kind==='do'&&!hidden&&flat(about)==='show chart recovery report'){
        end.chartReport=itemisedChartReport(why,now());
        if(end.chartReport)end.why='';
      }
      if(!ok&&kind==='do'&&!hidden){
        end.receipt=chartReceipt(why);
        end.at=now();
        if(end.receipt)end.receipt.at=end.at;
      }
      if(!ok&&!hidden&&!end.receipt&&String(about).length<=480&&disconnectedChecks(flat(about)).subject==='setup'){
        end.scanFailure=scanFailure(end.why);
        end.at=now();
      }
    }
    function support(raw){const care=talk.support(raw);if(care){last=null;end=null;asked=0;retrying=null;voice=null;readings=[];readingFocus=null;}return care;}
    function reset(){turn=0;last=null;end=null;asked=0;retrying=null;voice=null;readings=[];readingFocus=null;muted=false;lastClock=null;talk.reset();}

    // the markets a sentence names, one entry each, shortest wording first
    function spans(q){
      const w=String(q).toLowerCase().split(/\s+/),used=[],out=[];
      for(let size=1;size<=3;size++)for(let i=0;i+size<=w.length;i++){
        if(w.slice(i,i+size).some((x,j)=>used[i+j]))continue;
        const text=w.slice(i,i+size).join(' ').replace(/^[^a-z0-9]+|[^a-z0-9]+$/g,''),key=text&&desk()?.marketIn?.(text);
        if(!key)continue;
        for(let j=0;j<size;j++)used[i+j]=true;
        out.push({key,text,at:i,end:i+size});
      }
      return out.sort((a,b)=>a.at-b.at).filter((x,i,all)=>!(i&&all[i-1].key===x.key&&all[i-1].end===x.at));
    }
    const CORRECTION=/^(?:(?:no|sorry)\b|i (?:meant|mean|said)\b|actually\b|not\b|make (?:that|it)\b|(?:and )?(?:now )?(?:do )?(?:the )?same\b)|\bnot (?:the )?\w+$/;
    const NOTE=/^(?:(?:please|can you) )*(?:remember|note|make a note|keep in mind|don'?t forget)\b/i;
    const which=text=>{const fresh=last&&last.turn===turn-1;if(fresh){keepLast();asked=turn;}return {text};};

    function markets(q){
      const lone=/^(?:no[,.]? )?not (.+)$/.exec(q),pair=/^(?:no[,.]? )?not (.+?)[,;] ?(?:but |i meant )?(.+)$/.exec(q),back=/^(?:no[,.]? )?(.+?)[,;]? not (.+)$/.exec(q);
      const fresh=last&&last.turn===turn-1;
      for(const [no,yes] of [pair&&[pair[1],pair[2]],back&&[back[2],back[1]]].filter(Boolean)){
        const a=market(no),b=market(yes);if(!a||!b||a===b)continue;
        const named=fresh?spans(last.q):[],hit=named.find(x=>x.key===a);
        if(!hit||named.some(x=>x.key===b)||last.kind==='do'&&(named.length>1||NOTE.test(last.q)))return which('I have changed nothing. Say the whole request again with '+called(b)+' in it.');
        if(named.length===1)return {pass:'no, i meant '+yes};
        const ask=last.q.toLowerCase().replace(hit.text,called(b));
        return {ask,note:'Read as “'+ask+'”.'};
      }
      // “not gold” on its own is never a request about gold
      if(lone&&market(lone[1]))return which('Not '+called(market(lone[1]))+': which market did you mean? I have changed nothing.');
      return null;
    }

    function recover(q,answer,question){
      const recent=end&&turn-end.turn<=1,fresh=last&&last.turn===turn-1;
      const reviewText=readingReview(q,question,recent);
      if(reviewText){
        if(recent&&end.kind==='read'&&readingFocus?.turn!==turn){end.turn=turn;keepLast();}
        return {text:reviewText};
      }
      if(recent&&end.kind==='unsupported'){
        const retry=RETRY.test(q)||/^(?:again|repeat (?:it|that)|do (?:it|that) again|retry (?:the )?(?:request|action|step))$/.test(q);
        const detail=/^(?:why (?:is|was) (?:it|that|this|the control) (?:unsupported|unavailable|not connected)|what (?:changed|ran|did you (?:change|run|do))|where (?:can|should) i (?:do|check) (?:this|it|that)|what can you do (?:here|instead)|do i need astraea|did you (?:place|execute) (?:the |a )?(?:trade|order))$/.test(q);
        const age=now()-end.at;
        const expired=end.expired||!Number.isFinite(age)||age<0||age>=120000;
        const review=disconnectedReview(q,expired?{...end,checks:end.checks?.slice(),undo:end.undo?.slice(),reports:{...end.reports},scanReports:end.scanReports?.slice()}:end,question);
        if(review||retry||detail||ALTERNATIVE.test(q)||NEXT.test(q)||WHY_FAILED.test(q)||DID_IT.test(q)){
          end.turn=turn;
          if(expired){
            end.expired=true;
            return {text:'That page report has expired. Check the current page before requesting a specific step. I haven’t repeated anything.'};
          }
          if(/^did you (?:place|execute)/.test(q))return {text:disconnectedHelp({subject:'order'})};
          if(review)return {text:review};
          const location=q==='do i need astraea'&&['setup','drawing','study','layout'].includes(end.subject);
          return {text:(retry?'I haven’t repeated anything. ':'')+(location?'You can inspect this in X Charts.':disconnectedStatus(end))+' '+disconnectedHelp(end,ALTERNATIVE.test(q))};
        }
        // Never turn this report into a retry of an older request.
        return undefined;
      }
      if(recent&&end.scanFailure){
        const age=now()-end.at,expired=end.scanExpired||!Number.isFinite(age)||age<0||age>=120000;
        const scan=scanHelp(q,expired?{...end,scanReports:end.scanReports?.slice()}:end,question);
        if(scan){
          end.turn=turn;
          if(expired){end.scanExpired=true;return {text:'That scan report expired. Check the intended chart again. Nothing was repeated.'};}
          return {text:scan};
        }
      }
      if(recent&&end.chartReport){
        const reply=reportFollowup(q,end.chartReport,now(),question);
        if(reply){end.turn=turn;keepLast();return {text:reply};}
      }
      if(recent&&end.receipt){
        const rec=end.receipt,age=now()-rec.at;
        if(!Number.isFinite(age)||age<0||age>=120000)rec.expired=true;
        const expired=rec.expired?'The original recovery window has expired or its timing changed. Inspect the current chart and request only what is still missing.':'';
        if(/^(?:show (?:the )?(?:step mapping|retry order|excluded steps|unverified steps)|which steps were (?:excluded|unverified)|what is queued|is anything queued|which original step is (?:retry|preview) step [\w]+)$/.test(q)){
          end.turn=turn;keepLast();
          return {text:'I only have the completion summary. It doesn’t identify retry numbers, exclusions or queue state. '+
            (expired||'Say “show chart recovery report” for the individual entries.')+' Nothing repeated.'};
        }
        const advice=receiptReview(q,rec,expired,question)||recoveryAdvice(q,rec,expired);
        if(advice){end.turn=turn;keepLast();return {text:advice};}
        delete rec.focus;
        if(expired&&(NEXT.test(q)||RETRY.test(q)||WHY_FAILED.test(q)||DID_IT.test(q)||ALTERNATIVE.test(q)||breakdown(q,end))){
          end.turn=turn;keepLast();
          return {text:(breakdown(q,end,true)||breakdown('what worked',end,true))+' '+expired};
        }
      }
      if(recent&&end.trail&&(!end.ok||end.count>1)){
        const at=now(),review=retryReview(q,end,at,question);
        if(review){end.turn=turn;keepLast();return {text:review};}
        if(RETRY.test(q)&&end.waitSeconds){
          const timing=retryTiming(end,at);
          if(question||end.clockChanged||at-end.reportedAt<end.waitSeconds*1000){
            end.turn=turn;keepLast();
            return {text:timing+' Nothing was scheduled or repeated.'};
          }
        }
        if(end.waitSeconds&&!end.clockChanged&&NEXT.test(q)){
          end.turn=turn;keepLast();
          return {text:retryTiming(end,at)+' Nothing was scheduled or repeated.'};
        }
      }
      if(recent&&end.kind!=='do'&&HISTORY.test(q)){
        end.turn=turn;keepLast();
        const why=!end.ok&&/^why /.test(q);
        return {text:attempts(end)+(why&&end.why?' Latest report — '+end.why.replace(/[.!?]?$/,'.'):'')+(why?' '+alternative(end):'')};
      }
      if(recent&&!end.ok&&ALTERNATIVE.test(q)){
        end.turn=turn;keepLast();
        if(end.receipt)return {text:breakdown('what worked',end)+' Say “show chart recovery prerequisites” to check the order before retrying.'};
        return {text:alternative(end)};
      }
      if(recent&&!end.ok&&end.kind==='do'){
        const manual=inspectControls(q,end,now(),question);
        if(manual){end.turn=turn;keepLast();return {text:manual};}
        const repeat=/^(?:again|redo (?:it|that)|repeat (?:it|that)|do (?:it|that) again|retry (?:only )?(?:the )?missing (?:steps|ones|items))$/.test(q);
        if((end.audit||end.auditExpired)&&(RETRY.test(q)||repeat)){
          end.turn=turn;keepLast();
          return {text:end.auditExpired?'The checklist expired. I haven’t repeated anything. Inspect the page again.':
            'A manual check cannot confirm execution. '+inspectControls('show my check results',end,now())};
        }
        if(repeat&&!end.receipt){
          end.turn=turn;keepLast();
          return {text:'I haven’t repeated anything. Part of that request may already have happened. '+nextStep(end)};
        }
        const detail=breakdown(q,end);
        if(detail){end.turn=turn;keepLast();return {text:detail};}
        if(end.receipt&&(DID_IT.test(q)||WHY_FAILED.test(q)||NEXT.test(q)||RETRY.test(q))){
          end.turn=turn;keepLast();
          const status=breakdown('what worked',end);
          if(NEXT.test(q))return {text:status+' Say “show chart recovery prerequisites” to check the order before retrying.'};
          if(WHY_FAILED.test(q))return {text:status+' I can’t assign a cause to each step from this summary alone.'};
          return {text:(RETRY.test(q)?'I didn’t repeat any actions. ':'')+status};
        }
      }
      if(recent&&!end.ok&&NEXT.test(q)){
        end.turn=turn;keepLast();
        return {text:nextStep(end)};
      }
      if(WHY_FAILED.test(q)||DID_IT.test(q)){
        if(!recent)return WHY_FAILED.test(q)?{text:'I have no failed request from just now in this conversation, so I can’t say why. Tell me what you were trying to do.'}:null;
        end.turn=turn;keepLast();
        if(end.ok)return {text:DID_IT.test(q)?quote(end.q)+' ran, and the reply under it is all I can confirm.':'I have no failure recorded for '+quote(end.q)+'. If something on the page looks wrong, tell me what you see.'};
        return {text:(DID_IT.test(q)?'No, not as far as I can confirm. ':'')+quote(end.q)+' did not finish'+(end.why?': '+end.why.replace(/[.]?$/,'.'):'. I was not given a reason.')
          +' '+(end.again?'':'Part of it may already have happened. ')+nextStep(end)};
      }
      if(RETRY.test(q)&&recent&&!end.ok){
        end.turn=turn;
        if(!end.again){keepLast();return {text:'I did not run '+quote(end.q)+' again: part of it may already have happened. '+nextStep(end)};}
        retrying=end;
        return {ask:end.q,note:end.count>1?'Attempt '+(end.count+1)+' for '+quote(end.q)+'.':'Trying '+quote(end.q)+' again.'};
      }
      if(RETRY.test(q))return talk.rewrite('again',answer)||null;
      // the answer to our own “which one?”: a market or a timeframe on its own changes the earlier request
      if(asked===turn-1&&fresh&&market(q))return talk.rewrite('no, i meant '+q,answer)||undefined;
      const swap=markets(q);
      if(swap)return swap.pass?talk.rewrite(swap.pass,answer)||undefined:swap;
      if(!fresh)return undefined;
      if(CORRECTION.test(q)&&spans(q).length===1){
        // a note is kept as written; with two markets on the table it is not ours to pick which one changes
        if(last.kind==='do'&&NOTE.test(last.q))return which('That was a note, and I have not changed it or added another. Say the whole sentence again the way you want it.');
        const named=spans(last.q);
        if(named.length>1&&!named.some(x=>x.key===spans(q)[0].key))return which('Which should '+called(spans(q)[0].key)+' replace, '+named.map(x=>called(x.key)).join(' or ')+'? I have changed nothing. Say for example “'+called(spans(q)[0].key)+', not '+called(named[0].key)+'”.');
      }
      if(REJECT.test(q)){
        keepLast();asked=turn;
        return {text:'Which one did you mean? The last request I took up was '+quote(last.q)+', and I have changed nothing. Name the market or the timeframe, for example “silver” or “h4”.'};
      }
      const f=ON_FRAME.exec(q);
      if(f&&(LEAD.test(q)||asked===turn-1)){
        const frame=f[1];
        if(last.kind==='do')return talk.rewrite('do the same on '+frame,answer)||undefined;
        if(last.kind==='read'&&last.market&&!new RegExp('\\b'+FRAME+'\\b').test(last.q.toLowerCase().replace('daily range',''))){
          const name=called(last.market);keepLast();
          if(last.name==='trend')return {text:'That trend reading already covers the daily, 4-hour and 1-hour charts, so there is nothing separate to read for '+frame+'. To see the chart itself, say “open '+name+' '+frame+'”.'};
          if(WHAT[last.name])return {text:'What I read for '+name+' ('+WHAT[last.name]+') is not split by timeframe, so I have not changed it to '+frame+'. To see the '+frame+' chart, say “open '+name+' '+frame+'”.'};
        }
      }
      return undefined;
    }
    function rewrite(raw,answer,options){
      // A recovery reply may consume the turn before the base conversation sees it.
      if(options?.replayAllowed===false){answer='';talk.clearReplay?.();}
      const q=flat(raw),question=/[?？]/.test(String(raw));
      const help=q.length<=180&&!/[\r\n]/.test(raw)&&voiceRecovery(q,voice,now(),turn,question);
      voice=help?.next||null;
      if(help)return {text:help.text};
      const out=recover(q,answer,question);
      return out===undefined?talk.rewrite(raw,answer,options):out;
    }
    return Object.freeze({hear,instant:talk.instant,did,outcome,unsupported,reset,rewrite,reply:talk.reply,support,needs:talk.needs,caring:talk.caring});
  }

  // the desk says in words that a figure could not be had: that answer is a failure, with its first sentence as the reason
  const unreadable=text=>/\bI (?:can’t|cannot|couldn’t|could not) (?:read|reach|load)\b/i.test(String(text||''));
  const api=Object.freeze({...Base,create:deps=>wrap(Base.create(deps),deps),wrap,unreadable});
  root.AureumSaturnTalk=api;
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
