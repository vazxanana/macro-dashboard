/* Deep water's phone Home (22 Dec 2026, owner: "Needs more work"): the reference's middle screen. Today's closed result as one large
   number inside a dotted ring, gold's last 30 hours as a tick chart, and the week and month as two tiles. Display only: the results
   are what the page already worked out (MS_TODAY), the gold candles the Desk's own feed (/md/bars). Does nothing in the standard
   look; mx-deep.css shows it on the phone view only. */
(function () {
  var R = document.documentElement, home = document.getElementById('ps-home');
  if (R.dataset.look !== 'deep' || !home) return;
  var rT = function (v) { return window.MS_PS ? window.MS_PS.rT(v) : String(v); };
  var tone = function (v) { return v > 0.004 ? 'pos' : v < -0.004 ? 'neg' : ''; };
  var trades = function (n) { return n + ' closed trade' + (n === 1 ? '' : 's'); };
  var box = document.createElement('div'); box.className = 'mxd';
  box.innerHTML = '<section class="mxd-dial" aria-label="Closed today, paper trading"><p class="mxd-k">Closed today</p><p class="mxd-big" id="mxd-big">…</p><p class="mxd-n" id="mxd-n">&nbsp;</p></section>'
    + '<p class="mxd-note" id="mxd-note"></p>'
    + '<a class="mxd-card mxd-gold" href="/pro?s=xau" id="mxd-gold" hidden><span class="mxd-k">Gold, last 30 hours</span><span class="mxd-v" id="mxd-px"></span><span class="mxd-w" id="mxd-ch"></span><span class="mxd-ticks" id="mxd-ticks" aria-hidden="true"></span></a>'
    + '<div class="mxd-two"><div class="mxd-card"><span class="mxd-k">This week</span><span class="mxd-v" id="mxd-wr">…</span><span class="mxd-w" id="mxd-wn">&nbsp;</span></div>'
    + '<div class="mxd-card"><span class="mxd-k">This month</span><span class="mxd-v" id="mxd-mr">…</span><span class="mxd-w" id="mxd-mn">&nbsp;</span></div></div>';
  home.insertBefore(box, home.firstChild);
  var $ = function (id) { return document.getElementById(id); };
  function today() {
    var T = window.MS_TODAY; if (!T || !T.D) return;
    var D = T.D, set = function (id, text, cls) { var e = $(id); e.textContent = text; if (cls != null) e.className = e.className.split(' ')[0] + (cls ? ' ' + cls : ''); };
    set('mxd-big', D.n ? rT(D.R) : '0', D.n ? tone(D.R) : '');
    set('mxd-n', D.n ? trades(D.n) : 'no trade closed yet');
    [['w', T.W], ['m', T.M]].forEach(function (p) { var X = p[1]; if (!X) return; set('mxd-' + p[0] + 'r', X.n ? rT(X.R) : '0', X.n ? tone(X.R) : ''); set('mxd-' + p[0] + 'n', trades(X.n)); });
    // the page's own line saying which record these are (paper, before costs)
    var f = document.querySelector('#ps-a-s .ps-a-f'); if (f) set('mxd-note', f.textContent);
    home.classList.add('mxd-on');
  }
  document.addEventListener('ms:today', function () { setTimeout(today, 0); });
  today();
  var asked = 0;
  function gold() {
    var card = $('mxd-gold');
    if (document.hidden || R.dataset.phone !== 'simple' || /\bcharts\b/.test(R.dataset.deny || '') || Date.now() - asked < 55000) return;
    asked = Date.now();
    fetch('/md/bars?sym=xau&tf=1h&n=30').then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
      var b = j && Array.isArray(j.bars) ? j.bars.slice(-30) : []; if (b.length < 2) return;
      var c = b.map(function (x) { return +x.close; }), hi = Math.max.apply(null, c), lo = Math.min.apply(null, c), last = c[c.length - 1], ch = (last - c[0]) / c[0] * 100;
      $('mxd-px').textContent = last.toLocaleString('en-US', { maximumFractionDigits: 0 });
      $('mxd-ch').textContent = (ch >= 0 ? '+' : '−') + Math.abs(ch).toFixed(2) + '%';
      $('mxd-ticks').innerHTML = c.map(function (v) { return '<i style="height:' + Math.round(18 + (hi > lo ? (v - lo) / (hi - lo) : .5) * 82) + '%"></i>'; }).join('');
      card.hidden = false;
    }).catch(function () {});
  }
  gold(); setInterval(gold, 60000);
  document.addEventListener('visibilitychange', gold); document.addEventListener('ms:phone', gold);
})();
