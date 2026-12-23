// msNum(text, near?) (23 Dec 2026): a number as people type it. The site prints "4,050.50", some keyboards type "4050,50"; both are read, and
// "4,050" is four thousand and fifty, not 4.05. `near` (a price of the same market) settles a lone comma with three digits after it ("1,085" is
// 1.085 beside EUR/USD). Spaces and currency signs are ignored. Empty or not a number -> NaN: the caller says what is missing.
(function (root) {
  'use strict';
  function msNum(v, near) {
    if (typeof v === 'number') return v;
    var s = String(v == null ? '' : v).replace(/[\s\u00a0\u202f'’$€£%]/g, '').replace(/^\u2212/, '-'); if (!/^[+-]?[\d.,]*\d[\d.,]*$/.test(s)) return NaN;
    var c = s.lastIndexOf(','), d = s.lastIndexOf('.');
    if (c < 0) return Number(s);
    if (d >= 0) return c < d ? (/^[+-]?\d{1,3}(,\d{3})+\.\d*$/.test(s) ? Number(s.replace(/,/g, '')) : NaN) : (/^[+-]?\d{1,3}(\.\d{3})+,\d*$/.test(s) ? Number(s.replace(/\./g, '').replace(',', '.')) : NaN);
    var big = /^[+-]?[1-9]\d{0,2}(,\d{3})+$/.test(s) ? Number(s.replace(/,/g, '')) : NaN; if (s.indexOf(',') !== c) return big;   // two commas or more: thousands
    var small = Number(s.replace(',', '.')); if (big !== big) return small;
    return near > 0 && Math.abs(Math.log(Math.abs(small) / near)) < Math.abs(Math.log(Math.abs(big) / near)) ? small : big;
  }
  root.msNum = msNum; if (typeof module !== 'undefined' && module.exports) module.exports = msNum;
})(typeof window !== 'undefined' ? window : globalThis);
