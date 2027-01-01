/* One research window for the current replay. All data stays in this browser. */
(function(root){
  'use strict';
  const R=root.CTResearch, $=id=>document.getElementById(id);
  const esc=x=>String(x).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
  const fmt=x=>Number.isFinite(x)?(x>0?'+':'')+x.toFixed(2)+'R':'â€”';
  const table=(labels,rows)=>'<div class="cr-scroll"><table><thead><tr>'+labels.map(x=>'<th>'+esc(x)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map(x=>'<td>'+esc(x)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
  const stat=(label,value)=>'<div><span>'+esc(label)+'</span><strong>'+esc(value)+'</strong></div>';
  const tip=x=>'<p class="hint">'+esc(x)+'</p>';
  const pick=(id,label,items,index=0)=>'<label>'+label+'<select id="'+id+'">'+items.map((x,i)=>'<option value="'+i+'"'+(i===index?' selected':'')+'>'+esc(x)+'</option>').join('')+'</select></label>';
  const names=['Stress test','Decisions','Other exits','My edge','Strategies','Challenges','Progress','Execution','News'];
  function mount({state,seconds,clock,sessions,money,practice,firm,configure,calendar,setCalendar}){
    const dlg=$('ct-check'),body=$('cr-body'),nav=$('cr-nav');
    let bars,closed,now,sec;
    nav.innerHTML=names.map((s,i)=>'<button type="button" data-tab="'+i+'">'+s+'</button>').join('');
    const put=html=>{body.innerHTML=html;};
    function decisions(){
      const rows=closed.map(t=>[t,R.score(t)]);
      if(!rows.length)return put(tip('Close a paper trade to see your decision review.'));
      const latest=rows.at(-1)[1];
      put('<div class="cr-stats">'+['entry','timing','risk','exit'].map(k=>stat(k,latest[k]??'â€”')).join('')+'</div>'+
        tip('Latest trade, out of 100. Entry measures planned reward against a 2R benchmark. Timing flags a quick re-entry after a loss. Risk compares actual and planned size. Exit measures the share of favourable movement captured. Missing evidence stays blank.')+
        table(['Trade','Side','Entry','Timing','Risk','Exit','Mean'],rows.reverse().map(([t,s])=>['#'+t.id,t.side,...['entry','timing','risk','exit','total'].map(k=>s[k]??'â€”')]))+
        tip('These are coaching heuristics, not probabilities. A mean needs all four measures. Candle extremes may overstate achievable exits.'));
    }
    function alternatives(){
      const available=closed.filter(t=>t.type==='market').reverse();
      if(!available.length)return put(tip('Close a market trade on this timeframe to compare stop and target choices.'));
      put('<div class="cr-controls">'+pick('cr-trade','Market trade',available.map(t=>'#'+t.id+' Â· '+t.side+' Â· '+money(t.net)))+'</div><div id="cr-out"></div>');
      function render(){
        const t=available[+$('cr-trade').value],rows=[];
        for(const stop of [.75,1,1.25,1.5])for(const reward of [1,2,3,4]){
          const v=R.alternative(t,bars,sec,stop,reward);
          if(v)rows.push([stop+'Ã—',reward+'R',v.reason,v.net==null?'â€”':money(v.net),v.net==null?'â€”':money(v.net-t.net)]);
        }
        $('cr-out').innerHTML=rows.length?tip('Same fill and starting cash risk. One exit, recorded fees and no trailing stop. Stop first on ambiguous candles. Unresolved means no exit before the replay cursor.')+
          table(['Stop width','Target','Exit','Net','vs actual'],rows):tip('This trade needs a recorded entry at a completed candle close. Return to its original timeframe or use another trade.');
      }
      $('cr-trade').onchange=render;render();
    }
    function edges(){
      const groups=R.edges(closed);
      if(!groups.length)return put(tip('Complete a trade with a recorded initial risk. Add setup tags before entry to compare setups.'));
      const weak=groups.filter(x=>x.kind==='Session'&&x.n>=5&&x.mean<0).at(-1);
      put(tip('Groups with at least 10 trades appear first. Both halves must have positive net R for a repeat mark. Groups can overlap and do not establish a future edge.')+
        (weak?'<div class="cr-prompt"><b>Practise '+esc(weak.value)+'</b>'+tip(fmt(weak.mean)+' per trade over '+weak.n+' trades. Replay a different day on this market with the same timeframe and record the reason for each entry.')+
        '<button type="button" class="btn" id="cr-train">Start practice session</button></div>':tip('Practice opens when a session averages a loss over at least five trades.'))+
        table(['Group','Condition','Trades','Win rate','Mean net','Repeat'],groups.map(g=>[g.kind,g.value,g.n,Math.round(100*g.wins/g.n)+'%',fmt(g.mean),g.both?'Yes':g.n<10?'Small sample':'No'])));
      if(weak)$('cr-train').onclick=()=>practice(weak.value);
    }
    function strategies(){
      const tick=10**(-state.dec),base=state.acct.spread||tick;
      put('<div class="cr-controls">'+pick('cr-model','Rule',R.families)+pick('cr-delay','Extra delay',['None','1 bar','2 bars'])+
        pick('cr-slip','Slippage',['None','1 tick','2 ticks'],1)+pick('cr-spread','Spread',['Fixed','Variable'],1)+
        pick('cr-fee','Fee per trade',['0R','0.01R','0.03R'],1)+'</div><div id="cr-run"></div>');
      function run(){
        const family=+$('cr-model').value;
        const v=R.validate(bars,family,{spread:base,variable:!!+$('cr-spread').value,slip:tick*+$('cr-slip').value,fee:[0,.01,.03][+$('cr-fee').value],delay:+$('cr-delay').value});
        const rule=['9 and 21 EMA crossover','Close beyond the previous 20-bar range','Fade a close beyond two standard deviations of the last 20 closes'][family];
        $('cr-run').innerHTML=tip(rule+'. '+bars.length+' completed candles. Next-open entry, stop first, one position. Variable spread scales from '+base.toFixed(state.dec)+' to 3Ã— with the prior range. Fees here replace the account commission.')+
          (!v?tip('Advance to at least 150 completed candles to run three chronological tests.'):
          '<div class="cr-stats">'+stat('Test trades',v.test.n)+stat('Net',fmt(v.test.net))+stat('Close drawdown',fmt(-v.test.draw))+stat('Higher costs',fmt(v.hard.net))+'</div>'+
          '<div class="cr-prompt">'+esc(v.flags.length?v.flags.join(' Â· '):'No warning triggered in this sample. Test unseen dates before drawing conclusions.')+'</div>'+
          table(['Test bars','Stop / target','Training','Test','Trades','Higher costs'],v.folds.map(f=>[String(f.a+1)+'â€“'+f.b,f.cfg?f.cfg.sl+' ATR / '+f.cfg.tp+'R':'No selection',fmt(f.train?.net),fmt(f.test?.net),f.test?.n??0,fmt(f.stress?.net)]))+
          tip('Train on the first 40%, then expand by 20% per test. Rank nine stop and target pairs on training net R after removing the three biggest wins. At least five training trades required. Close at each boundary. Higher costs double fees, spread and slippage and delay entry one extra bar.')+
          tip('These are automated paper tests on visible history. Repeated comparisons can overfit. Trade rows below refer to chart candle numbers.')+
          table(['Side','Entry bar','Exit bar','Exit','Net'],v.trades.slice(-100).reverse().map(t=>[t.dir>0?'Long':'Short',t.at+1,t.end+1,t.reason,fmt(t.r)])));
      }
      body.querySelectorAll('select').forEach(el=>el.onchange=run);run();
    }
    function challenges(){
      const f=firm();
      const rows=[.25,.5,.75,1].map(risk=>{
        const m=R.challenge(closed,f,risk/100);
        if(!m)return null;
        return [risk+'%',...[m.pass,m.daily,m.draw,m.timeout,m.unfinished].map(x=>(100*x/m.runs).toFixed(1)+'%')];
      });
      put('<h3>'+esc(f.name)+' Â· '+f.phases.length+' phase(s)</h3>'+tip('Uses the active challenge or settings in Panels. Target by phase '+f.phases.map(x=>Math.round(x.target*10000)/100+'%').join(' â†’ ')+'. Daily loss '+(f.dailyLoss*100).toFixed(1)+'%, overall '+(f.maxLoss*100).toFixed(1)+'%, '+f.dd+' floor.')+
        (rows[0]?table(['Risk','Passed','Daily breach','Max breach','Timed out','Unfinished'],rows)+
        tip('1,000 seeded Monte Carlo trials per size. Whole trading days are sampled with replacement, preserving trade order inside each day. Each phase resets the balance and uses up to 180 sampled days. Checks use closed trades, not floating losses. These are simulated frequencies.') : tip('Complete trades on at least five different trading days to run the challenge simulation.')));
    }
    function progress(){
      const rows=R.rank(sessions(),state,now,BT.trades);
      put(tip('Personal ranking on this browser. Sessions need five completed trades with recorded risk. Ranked by average net R. Copies and repeated dates may overlap.')+
        (rows.length?table(['Rank','Session','Trades','First half','Last half','Mean'],rows.map((x,i)=>[i+1,x.name+(x.id===state.id?' â€¢ current':''),x.n,fmt(x.early),fmt(x.recent),fmt(x.mean)])):tip('Keep practising to build your first session comparison.')));
    }
    function execution(){
      const f=state.acct.execution;
      put(tip('Manual replay orders only. Add these costs to the existing spread and commission. A tick is '+(10**-state.dec).toFixed(state.dec)+' on this market.')+
        '<div class="cr-controls">'+pick('cr-variable','Spread',['Off','Fixed','Variable'],f?(f.variable?2:1):0)+
        pick('cr-ticks','Extra ticks',[0,1,2,3,4,5],f?.ticks??1)+pick('cr-slip','Entry slippage Â· ticks',[0,1,2,3,4,5],f?.slippage??1)+
        pick('cr-delay','Wait for open',['Immediate','Next bar','2 bars','3 bars'],f?.delay??0)+'</div>'+
        tip('Variable spread rises up to 3Ã— with the previous candle range relative to its recent average. Waiting delays activation of pending orders too. Gaps outside your bracket cancel the order. Fills use bar data, not tick quotes.')+
        '<button class="btn sm" id="cr-apply">Apply settings</button> <span role="status" id="cr-saved"></span>');
      $('cr-apply').onclick=()=>{
        const v=+$('cr-variable').value;
        $('cr-saved').textContent=configure(v?{variable:v===2,ticks:+$('cr-ticks').value,slippage:+$('cr-slip').value,delay:+$('cr-delay').value}:null);
      };
    }
    function news(){
      put(tip('Enable Economic events in Layers or choose a source here. The archive includes US payrolls and CPI for 2022–24 at scheduled times, plus selected schedules from Aug 2025 to Nov 2026. Publication timing is unverified.')+
        '<div class="cr-controls"><button class="btn sm" id="cr-archive">Use archive</button><label>Replay published figures <input type="file" id="cr-news" accept=".csv"></label></div>'+
        tip('CSV format · time,title,actual,forecast. Use publication time in UTC seconds and the original figures. Imported events replace the archive in this tab until reload.')+
        '<div id="cr-events" role="status"></div>');
      function populate(){
        const rows=calendar().slice().reverse();
        $('cr-events').innerHTML=rows.length?table(['UTC','Event','Source'],rows.map(([t,label,url])=>[new Date(t*1000).toISOString().slice(0,19).replace('T',' '),label,url==='import'?'Your CSV':url?'BLS archive':'Schedule'])):tip('No visible events through the replay cursor.');
      }
      $('cr-archive').onclick=()=>{setCalendar(null);populate();};
      $('cr-news').onchange=async e=>{
        const f=e.target.files[0],host=$('cr-events');if(!f)return;
        try{
          if(f.size>1000000)throw Error('Choose a CSV below 1 MB.');
          const rows=R.releases(await f.text());if(!host.isConnected||!dlg.open)return;
          setCalendar(rows);populate();
        }catch(err){host.textContent=err.message;}
      };
      populate();
    }
    function show(i){
      $('cr-stress').hidden=i!==0;body.hidden=i===0;body.replaceChildren();
      nav.querySelectorAll('button').forEach((b,k)=>b.setAttribute('aria-pressed',String(k===i)));
      if(i)[decisions,alternatives,edges,strategies,challenges,progress,execution,news][i-1]();
      dlg.scrollTop=0;
    }
    nav.onclick=e=>{if(e.target.dataset.tab!=null)show(+e.target.dataset.tab);};
    return ()=>{
      now=clock();sec=seconds();
      bars=R.completed(state.bars,state.idx,sec,now);
      closed=BT.trades(state.acct.closed.filter(t=>t.closedAt<now)).filter(t=>!t.partial).sort((a,b)=>a.closedAt-b.closedAt);
      show(0);
    };
  }
  root.CTLab={mount};
})(window);
