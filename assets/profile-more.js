// The Profile's banner and email form (25 Dec 2026, owner: "change his name, put banner, change photo ... and me as well", "make an
// area on profile for him to send emails"). The banner is one JPEG an account, kept on the server (api/profile.js) with a copy in this
// browser. The email form is the /email page's own (assets/email.js), loaded only for an account that has an address.
(function () {
  var $ = function (id) { return document.getElementById(id); }, W = 1500, H = 420, MAX = 250e3, asked = false, mail = false;
  var A = function () { return window.MS_ACCT || null; }, key = function () { return 'ms-banner-' + String(A().u).toLowerCase(); };
  var OK = /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/;
  function cached() { try { var c = JSON.parse(localStorage.getItem(key()) || 'null'); return c && OK.test(c.d) ? c : null; } catch (e) { return null; } }
  function keep(c) { try { if (c) localStorage.setItem(key(), JSON.stringify(c)); else localStorage.removeItem(key()); } catch (e) {} }   // no room: read from the server next time
  function draw(d) {
    var b = $('ms-pf-ban'), can = !!$('ms-me-photo'); if (!b) return;
    b.style.backgroundImage = d ? 'url("' + d + '")' : '';
    $('ms-pf-ban-set').hidden = !can; $('ms-pf-ban-set').textContent = d ? 'Change banner' : 'Add a banner'; $('ms-pf-ban-rm').hidden = !can || !d;
  }
  function tell(t) { if (window.msConfirm) window.msConfirm(t, { title: 'Banner not saved', ok: 'OK' }); else alert(t); }
  async function get(q) { var r = await fetch('/api/profile' + q, { credentials: 'same-origin', cache: 'no-store' }); if (!r.ok) throw new Error(r.status); return r.json(); }
  async function pull() {
    try {
      var p = await get(''), c = cached();
      if (!p.banner) { keep(null); draw(null); return; }
      if (c && c.at === p.banner) return;
      var b = await get('?banner=1'); if (OK.test(b.banner || '')) { keep({ at: b.at, d: b.banner }); draw(b.banner); }
    } catch (e) { asked = false; }   // the copy on this device stays; asked again at the next visit
  }
  async function save(d) {
    var set = $('ms-pf-ban-set'), rm = $('ms-pf-ban-rm'), st = 0, j = null; set.disabled = rm.disabled = true; set.textContent = 'Saving…';
    try { var r = await fetch('/api/profile', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ banner: d }) }); st = r.status; j = await r.json(); } catch (e) {}
    set.disabled = rm.disabled = false;
    if (st === 200 && j) { keep(d ? { at: j.banner, d: d } : null); draw(d); return; }
    var c = cached(); draw(c && c.d);
    tell(st === 401 ? 'Your session has ended. Sign in and try again.' : !st ? 'The server could not be reached. Try again in a moment.' : 'The server could not save it. Try again in a moment.');
  }
  function pick(f) {
    var url = URL.createObjectURL(f), img = new Image();
    img.onload = function () {
      var c = document.createElement('canvas'), g = c.getContext('2d'), s = Math.max(W / img.width, H / img.height), w = img.width * s, h = img.height * s, q = .86, d;
      c.width = W; c.height = H; g.fillStyle = '#14171e'; g.fillRect(0, 0, W, H); g.drawImage(img, (W - w) / 2, (H - h) / 2, w, h); URL.revokeObjectURL(url);
      do { d = c.toDataURL('image/jpeg', q); q -= .1; } while (d.length > MAX && q > .2);
      if (d.length > MAX) tell('That picture is too detailed to save. Choose a simpler one.'); else save(d);
    };
    img.onerror = function () { URL.revokeObjectURL(url); tell('This browser cannot read that file as a picture. Choose a JPEG or PNG.'); };
    img.src = url;
  }
  function wire() {
    var f = $('ms-pf-ban-file'); if (!f || f.dataset.on) return; f.dataset.on = '1';
    $('ms-pf-ban-set').addEventListener('click', function () { f.click(); });
    $('ms-pf-ban-rm').addEventListener('click', function () { save(null); });
    f.addEventListener('change', function () { var x = f.files[0]; f.value = ''; if (x) pick(x); });
  }
  // called each time the Profile is shown
  window.msPfMore = function () {
    var a = A(); if (!a || !$('ms-pf-ban')) return; wire();
    if (!$('ms-pf-ban-set').disabled) { var c = cached(); draw(c && c.d); }
    if (!asked) { asked = true; pull(); }
    // who has an address is decided by api/email.js; the page only avoids asking for members who have none
    if (!mail && (a.role === 'owner' || a.u === 'fred')) { mail = true; $('ms-pf-mail').hidden = false; var s = document.createElement('script'); s.src = '/assets/email.js'; document.body.appendChild(s); }
  };
})();
