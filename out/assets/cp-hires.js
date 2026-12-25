/* Charts at picture quality (22 Dec 2026, owner: "when sharing or save a picture it must be high quality").
   The chart library sizes its canvases from the screen, so a picture taken on an ordinary monitor was 1 pixel for 1 pixel. Loaded BEFORE the
   library: it notes how the library is told the size of each canvas, and MXHires.at(chart, host, k, take) tells it k pixels for 1 while the
   picture is taken, then puts the screen's own size back in the same step. Nothing is enlarged: candles, lines and text are drawn again. */
(function (root) {
  'use strict';
  // an upright phone in the full view draws its 760 px page small (html[data-pup], charts-pro.html): three pixels for one there was four times
  // what the glass can show, on every canvas. A third more than the glass is kept, so a pinch still opens sharp lines
  (function () { var P = root.Window && root.Window.prototype, D = Object.getOwnPropertyDescriptor(root, 'devicePixelRatio') || (P && Object.getOwnPropertyDescriptor(P, 'devicePixelRatio')), H = root.document && root.document.documentElement; if (!D || !D.get || !H || !H.dataset || !H.dataset.pview) return;
    var z = parseFloat(H.style.getPropertyValue('--pz')) || 1; try { Object.defineProperty(root, 'devicePixelRatio', { configurable: true, get: function () { var d = D.get.call(root); return H.dataset.pup === '1' ? Math.max(1, Math.min(d, d / z * 1.3)) : d; }, set: function (v) { Object.defineProperty(root, 'devicePixelRatio', { configurable: true, writable: true, value: v }); } }); } catch (e) {} })();
  var REC = new WeakMap(), RO = root.ResizeObserver, BOX = 'device-pixel-content-box';
  // a browser that reports fewer pixels than its screen has would draw soft candles: the screen's own ratio wins then,
  // and so it does over more pixels than the ratio asks for (the full view, above)
  function full(cv, s) { var d = root.devicePixelRatio || 1, w = Math.round(cv.clientWidth * d), h = Math.round(cv.clientHeight * d); return (s.inlineSize < w * 0.95 && s.blockSize < h * 0.95) || s.inlineSize > w * 1.05 ? { inlineSize: w, blockSize: h } : { inlineSize: s.inlineSize, blockSize: s.blockSize }; }
  if (RO) {
    var Wrapped = function (cb) {
      var self = new RO(function (entries) { cb.call(self, entries.map(function (e) { var r = REC.get(e.target), t = r && r.cb === cb && e.devicePixelContentBoxSize && e.devicePixelContentBoxSize[0]; if (!t) return e; r.real = full(e.target, t); return { target: e.target, contentRect: e.contentRect, devicePixelContentBoxSize: [r.real] }; }), self); }), observe = self.observe.bind(self);
      self.observe = function (el, o) { observe(el, o); if (o && o.box === BOX && el.tagName === 'CANVAS') REC.set(el, { cb: cb, ro: self, real: null }); };
      return self;
    };
    Wrapped.prototype = RO.prototype; root.ResizeObserver = Wrapped;
  }
  // how many pixels for one: `long` on the longer side (3,840 = 4K, 7,680 = 8K), never under the screen's own, never more than the device can hold
  function scaleFor(w, h, dpr, maxArea, long) { var k = Math.max(dpr || 1, Math.min(16, (long || 3840) / Math.max(1, w, h))); return Math.max(1, Math.min(k, Math.sqrt((maxArea || 40e6) / Math.max(1, w * h)))); }
  function tell(cv, size) { var r = REC.get(cv); r.cb.call(r.ro, [{ target: cv, devicePixelContentBoxSize: [size] }], r.ro); }
  function at(chart, host, k, take) {
    var D = Object.getOwnPropertyDescriptor(root, 'devicePixelRatio'), L = [].slice.call(host.querySelectorAll('canvas')).filter(function (cv) { var r = REC.get(cv); return r && r.real; }), auto = !L.length, w = host.clientWidth, h = host.clientHeight;
    var again = function () { chart.applyOptions({ autoSize: false }); chart.resize(w, h - 1, true); chart.resize(w, h, true); };   // a browser that sizes canvases by the screen's ratio (Safari): told by a resize
    try { Object.defineProperty(root, 'devicePixelRatio', { value: k, configurable: true, writable: true }); if (auto) again(); else L.forEach(function (cv) { tell(cv, { inlineSize: Math.round(cv.clientWidth * k), blockSize: Math.round(cv.clientHeight * k) }); });
      return take();
    } finally { if (D) Object.defineProperty(root, 'devicePixelRatio', D); else delete root.devicePixelRatio; if (auto) { again(); chart.applyOptions({ autoSize: true }); } else { L.forEach(function (cv) { tell(cv, REC.get(cv).real); }); chart.takeScreenshot(); } }
  }
  root.MXHires = { at: at, scaleFor: scaleFor };
})(typeof window !== 'undefined' ? window : globalThis);
