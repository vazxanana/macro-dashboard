// Owner-only Obsidian data. Load each compressed candle series only when its chart opens.
(function (root) {
  'use strict';
  root.msObsidianV4 = async function (id, version = 4) {
    const url = (version === 'X' ? '/api/evolve?portfolio=x' : version === 5 ? '/api/evolve?portfolio=v5' : '/api/evolve?portfolio=v4') + (id ? '&chart=' + encodeURIComponent(id) : '');
    const res = await fetch(url, {cache:'no-store'});
    if (!res.ok) throw Error('Replay unavailable');
    const data = await res.json();
    if (!id) return data;
    const bytes = Uint8Array.from(atob(data.candles), c => c.charCodeAt(0));
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
    return new Response(stream).json();
  };
  // The paper trades' own reads (24 Dec 2026): kept here because the shared desk file, assets/desk-trades.js, fetches nothing itself.
  root.msTruePicks = () => fetch('/api/evolve?portfolio=true-picks',{cache:'no-store'}).then(r=>r.ok?r.json():null);
  root.msPaperCandles = async function (r) {
    const until=r.endT || Math.floor(Date.now()/1000);
    const res=await fetch('/md/bars?sym='+encodeURIComponent(r.market)+'&tf=5m&from='+(r.t-7200)+'&to='+(until+300),{cache:'no-store'});
    if(!res.ok)throw Error('Gold candles unavailable');
    const bars=(await res.json()).bars.filter(b=>b.time<=until);
    if(!bars.length)throw Error('No candles');
    return bars.map(b=>({time:b.time,open:b.open,high:b.high,low:b.low,close:b.close}));
  };
})(window);
