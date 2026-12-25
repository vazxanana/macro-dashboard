// Owner-only Obsidian data. Load each compressed candle series only when its chart opens.
(function (root) {
  'use strict';
  root.msObsidianV4 = async function (id, version = 4) {
    const url = (version === 'X' ? '/api/evolve?portfolio=x' : version === 5 ? '/api/evolve?portfolio=v5' : '/api/evolve?portfolio=v4') + (id ? '&chart=' + encodeURIComponent(id) : '');
    // the page asks for X's trades while the scripts load (the Desk's router); that answer is used once
    const early = version === 'X' && !id ? root.MS_X_EARLY : null; if (early) root.MS_X_EARLY = null;
    let res = early ? await early.catch(() => null) : null;
    if (!res || !res.ok) res = await fetch(url, {cache:'no-store'});
    if (!res.ok) throw Error('Replay unavailable');
    const data = await res.json();
    if (!id) return data;
    const bytes = Uint8Array.from(atob(data.candles), c => c.charCodeAt(0));
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
    return new Response(stream).json();
  };
})(window);
