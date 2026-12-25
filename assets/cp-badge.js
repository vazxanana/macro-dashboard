// X Charts: a market's mark in the watchlist (22 Dec 2026, owner: the new-visitor improvements). Two letters read "XA" for gold and silver
// and "US" for three dollar pairs; now a currency pair is its two flags, a metal its symbol, an index its number, energy and crypto a sign.
// Flags are drawn small and simplified. Decoration only: the market's name stands beside it. Text comes from the site's own market list.
(function () {
  const F = {   // 20 x 20, clipped to a circle by the page's style
    usd: '<path fill="#fff" d="M0 0h20v20H0z"/><path stroke="#c9303e" stroke-width="2.2" d="M0 1.400h20M0 5.800h20M0 10.200h20M0 14.600h20M0 19h20"/><path fill="#27407c" d="M0 0h10.500v10H0z"/><g fill="#fff"><circle cx="3" cy="3" r=".9"/><circle cx="7.5" cy="3" r=".9"/><circle cx="5.2" cy="5.3" r=".9"/><circle cx="3" cy="7.6" r=".9"/><circle cx="7.5" cy="7.6" r=".9"/></g>',
    eur: '<path fill="#1f3f9e" d="M0 0h20v20H0z"/><g fill="#ffd23f">' + Array.from({ length: 8 }, (_, i) => `<circle cx="${(10 + 5.6 * Math.sin(i * Math.PI / 4)).toFixed(1)}" cy="${(10 - 5.6 * Math.cos(i * Math.PI / 4)).toFixed(1)}" r="1.1"/>`).join('') + '</g>',
    gbp: '<path fill="#27407c" d="M0 0h20v20H0z"/><path stroke="#fff" stroke-width="4" d="M0 0l20 20M20 0L0 20"/><path stroke="#c9303e" stroke-width="1.4" d="M0 0l20 20M20 0L0 20"/><path stroke="#fff" stroke-width="6" d="M10 0v20M0 10h20"/><path stroke="#c9303e" stroke-width="3.4" d="M10 0v20M0 10h20"/>',
    jpy: '<path fill="#fff" d="M0 0h20v20H0z"/><circle cx="10" cy="10" r="5" fill="#c9303e"/>',
    chf: '<path fill="#d3333f" d="M0 0h20v20H0z"/><path fill="#fff" d="M8.3 4.500h3.400v3.800h3.800v3.400h-3.800v3.800H8.300v-3.800H4.500V8.300h3.800z"/>',
    cad: '<path fill="#fff" d="M0 0h20v20H0z"/><path fill="#d3333f" d="M0 0h5v20H0zM15 0h5v20h-5zM10 4.500l1.2 2.3 1.5-.6-.5 3 2-.9-.6 1.7.9.8-3.5 2.4.3 1h-1v1.600h-.6v-1.600h-1l.3-1-3.5-2.4.9-.8-.6-1.7 2 .9-.5-3 1.5.6z"/>',
    aud: '<path fill="#22397a" d="M0 0h20v20H0z"/><path stroke="#fff" stroke-width="2.6" d="M5 1.500v8M1 5.500h8"/><path stroke="#c9303e" stroke-width="1.3" d="M5 1.500v8M1 5.500h8"/><g fill="#fff"><circle cx="5.5" cy="14" r="1.7"/><circle cx="14" cy="4.5" r="1.1"/><circle cx="17" cy="8.5" r="1.1"/><circle cx="11.8" cy="9.5" r="1.1"/><circle cx="14.2" cy="15" r="1.3"/></g>',
    nzd: '<path fill="#1f3270" d="M0 0h20v20H0z"/><path stroke="#fff" stroke-width="2.6" d="M5 1.500v8M1 5.500h8"/><path stroke="#c9303e" stroke-width="1.3" d="M5 1.500v8M1 5.500h8"/><g fill="#d3333f" stroke="#fff" stroke-width=".6"><circle cx="14" cy="5" r="1.3"/><circle cx="16.8" cy="9" r="1.3"/><circle cx="11.5" cy="9.5" r="1.3"/><circle cx="14" cy="15" r="1.5"/></g>',
  };
  const TX = { mxn: ['MX', '#1f7a4d'], zar: ['ZA', '#1f7a4d'], sek: ['SE', '#2a62a8'], nok: ['NO', '#b3323f'], sgd: ['SG', '#c9303e'], hkd: ['HK', '#c9303e'], cnh: ['CN', '#c9303e'], try: ['TR', '#c9303e'], pln: ['PL', '#c9303e'] };
  const SYM = { xau: ['Au', 'gold'], xaueur: ['Au', 'gold'], xaugbp: ['Au', 'gold'], xaucnh: ['Au', 'gold'], xauxag: ['Au', 'gold'], xag: ['Ag', 'silver'], xpt: ['Pt', 'plat'], xpd: ['Pd', 'plat'], xcu: ['Cu', 'copper'],
    nas100: ['100', 'ix'], spx500: ['500', 'ix'], us30: ['30', 'ix'], us2000: ['2K', 'ix'], de40: ['40', 'ix'], uk100: ['100', 'ix'], eu50: ['50', 'ix'], fr40: ['40', 'ix'], ch20: ['20', 'ix'], nl25: ['25', 'ix'], es35: ['35', 'ix'],
    jp225: ['225', 'ix'], au200: ['200', 'ix'], hk33: ['33', 'ix'], cn50: ['50', 'ix'], sg30: ['30', 'ix'], in50: ['50', 'ix'], btc: ['₿', 'btc'], eth: ['Ξ', 'eth'], sol: ['S', 'eth'], xrp: ['X', 'eth'],
    usb02y: ['2Y', 'bd'], usb05y: ['5Y', 'bd'], usb10y: ['10Y', 'bd'], usb30y: ['30Y', 'bd'], de10yb: ['10Y', 'bd'], uk10yb: ['10Y', 'bd'] };
  for (const [ks, b] of [['nq mnq', ['100', 'ix']], ['es mes', ['500', 'ix']], ['ym mym', ['30', 'ix']], ['rty m2k', ['2K', 'ix']], ['gc mgc', ['Au', 'gold']], ['si sil', ['Ag', 'silver']], ['hg mhg', ['Cu', 'copper']]]) for (const k of ks.split(' ')) SYM[k] = b;
  const DROP = '<svg viewBox="0 0 20 20" width="16" height="16"><path fill="currentColor" d="M10 2.500c3 4 5 6.3 5 9.200a5 5 0 0 1-10 0c0-2.9 2-5.2 5-9.200z"/></svg>';
  const FLAME = '<svg viewBox="0 0 20 20" width="16" height="16"><path fill="currentColor" d="M10.5 2c.4 3 4.5 4.8 4.5 9.200A5 5 0 0 1 10 17a5 5 0 0 1-5-5.300c0-2 1-3.3 2-4.3.2 1.2.7 1.9 1.4 2.300C8.2 7 9 4 10.5 2z"/></svg>';
  const one = (c) => (F[c] ? `<svg viewBox="0 0 20 20">${F[c]}</svg>` : TX[c] ? `<span style="background:${TX[c][1]}">${TX[c][0]}</span>` : '');
  function badge(k, m) {
    k = String(k);
    if (m && m.group === 'fx' && k.length === 6 && one(k.slice(0, 3)) && one(k.slice(3))) return `<i class="bdg fx" aria-hidden="true">${one(k.slice(0, 3))}${one(k.slice(3))}</i>`;
    const s = SYM[k]; if (s) return `<i class="bdg ${s[1]}" aria-hidden="true">${s[0]}</i>`;
    if (/^m?(cl|ng)$/.test(k)) return `<i class="bdg oil" aria-hidden="true">${/ng$/.test(k) ? FLAME : DROP}</i>`;
    if (m && m.group === 'energy') return `<i class="bdg oil" aria-hidden="true">${k === 'natgas' ? FLAME : DROP}</i>`;
    return `<i class="bdg" aria-hidden="true">${String((m && m.label) || k).replace(/[^A-Za-z0-9]/g, '').slice(0, 2)}</i>`;
  }
  const api = { badge }; if (typeof module !== 'undefined' && module.exports) module.exports = api; else window.CPBadge = api;
})();
