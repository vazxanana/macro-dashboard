// Obsidian V4: the owner's historical portfolio replay (GET /api/evolve?portfolio=v4, owner only). Display only: no order, nothing saved.
// Moved out of assets/desk-trades.js on 23 Dec 2026, unchanged; loaded at the tab's first visit.
(function (root) {
  'use strict';
  async function openV4(panel) {
    if (panel.dataset.loaded) return;
    panel.dataset.loaded = 'loading';
    panel.textContent = 'Loading V4 replay…';
    try {
      const response = await fetch('/api/evolve?portfolio=v4', {cache:'no-store'});
      if (!response.ok) throw Error();
      const {months, intradayDD} = await response.json();
      const keys = Object.keys(months).sort().reverse();
      const returns = keys.map(k => months[k].net);
      const growth = returns.reduce((n,r) => n * (1+r/100),1);
      const pct = n => (n>0 ? '+' : '') + n.toFixed(2) + '%';
      const count = m => Object.values(m.markets).reduce((a,b)=>a+b,0);
      function add(parent, tag, value, cls) {
        const el = document.createElement(tag);
        if (cls) el.className = cls;
        el.textContent = value;
        parent.append(el);
        return el;
      }
      panel.replaceChildren();
      const title = add(panel,'h1','Obsidian V4 ','h-head');
      add(title,'span','Historical replay','mo-tag');
      add(panel,'p','January 2024 – October 2026 · Seven rules across six markets · Simulated after estimated costs · No orders','ms-note');
      const stats = add(panel,'div','','ov-stats');
      for (const [name,value] of [
        ['Net return',pct(100*(growth-1))], ['Monthly compounded',pct(100*(growth**(1/keys.length)-1))],
        ['Intraday drawdown¹',intradayDD.toFixed(2)+'%'], ['Positive months',returns.filter(r=>r>0).length+' / '+keys.length],
        ['Months at or above 8%',returns.filter(r=>r>=8).length+' / '+keys.length],
        ['Simulated trades',keys.reduce((n,k)=>n+count(months[k]),0).toLocaleString('en-US')]
      ]) {
        const tile = add(stats,'div','','card');
        add(tile,'div',name,'ms-note');
        add(tile,'strong',value);
      }
      add(panel,'p','¹ Maximum drawdown estimated at one-minute intervals. Exposure capped at 100% overall and 50% per market. Positions close at 15:55 New York time without protective stops.','ms-note');
      const box = add(panel,'div','','card');
      const label = add(box,'label','Review month ');
      const picker = add(label,'select','');
      keys.forEach(k => add(picker,'option',k+'   '+pct(months[k].net)).value=k);
      const body = add(box,'div','');
      body.setAttribute('aria-live','polite');
      const names = {NSXUSD:'Nasdaq 100',SPXUSD:'S&P 500',XAGUSD:'Silver',XAUUSD:'Gold',USDCHF:'USD/CHF',USDJPY:'USD/JPY'};
      picker.onchange = () => {
        const m = months[picker.value];
        body.replaceChildren();
        add(body,'p',count(m)+' trades · '+Object.entries(names).map(([k,n])=>n+' '+(m.markets[k]||0)).join(' · '),'ms-note');
        const table = add(body,'table','');
        const header = table.createTHead().insertRow();
        for (const h of ['Trading day','Trades','Net return']) add(header,'th',h).scope='col';
        const rows = table.createTBody();
        for (const [date,[n,r]] of Object.entries(m.days).reverse()) {
          const row = rows.insertRow();
          for (const v of [date,n,pct(r)]) add(row,'td',v);
        }
      };
      picker.onchange();
      panel.dataset.loaded = 'yes';
    } catch {
      delete panel.dataset.loaded;
      panel.textContent = 'The replay could not load. Reopen V4 to retry.';
    }
  }
  root.renderV4 = openV4;
})(window);
