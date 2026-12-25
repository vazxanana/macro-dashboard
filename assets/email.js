// Writing an email from one's own address on the site's domain (24 Dec 2026). The server decides who may (api/email.js). What is written stays in this tab until it is
// sent, so a reload or a lost sign-in loses nothing.
(function () {
  var $ = function (id) { return document.getElementById('em-' + id); }, KEYS = ['to', 'subject', 'text'], busy = false;
  function store(kind, f) { try { return f(window[kind]); } catch (e) { return null; } }
  function say(t, bad) { $('say').textContent = t; $('say').classList.toggle('bad', !!bad); }
  function mark(k) { KEYS.forEach(function (x) { if (x === k) $(x).setAttribute('aria-invalid', 'true'); else $(x).removeAttribute('aria-invalid'); }); if (k) $(k).focus(); }
  function keep() { store('sessionStorage', function (s) { var o = {}; KEYS.forEach(function (k) { o[k] = $(k).value; }); s.setItem('email-draft', JSON.stringify(o)); }); }
  function signIn() { keep(); $('w').hidden = true; $('in').hidden = false; $('from').textContent = ''; }
  $('f').addEventListener('input', function (e) { if (e.target.hasAttribute('aria-invalid')) e.target.removeAttribute('aria-invalid'); keep(); });
  $('f').addEventListener('submit', async function (e) {
    e.preventDefault(); if (busy) return; mark(); var miss = KEYS.find(function (k) { return !$(k).value.trim(); });
    if (miss) { mark(miss); say(miss === 'to' ? 'Write who it is for.' : miss === 'subject' ? 'Write a subject.' : 'Write a message.', true); return; }
    busy = true; $('go').disabled = true; $('go').textContent = 'Sending…'; say(''); var name = $('name').value.trim(), r = null, j = null; store('localStorage', function (s) { s.setItem('email-name', name); });
    try { r = await fetch('/api/email', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ to: $('to').value, subject: $('subject').value, text: $('text').value, name: name, copy: $('copy').checked }) }); j = await r.json(); } catch (x) {}
    busy = false; $('go').disabled = false; $('go').textContent = 'Send';
    if (r && r.status === 401) { signIn(); return; }
    if (r && r.ok && j && j.ok) { KEYS.forEach(function (k) { $(k).value = ''; }); store('sessionStorage', function (s) { s.removeItem('email-draft'); }); say('Sent to ' + j.to.join(', ') + '.' + (j.copied ? ' A copy is on its way to you.' : j.copied === false ? ' Your own copy could not be sent.' : '')); $('to').focus(); return; }
    if (j && j.error) { if (j.field && KEYS.indexOf(j.field) >= 0) mark(j.field); say(j.error, true); } else say('No answer came back, so it may have been sent. Look for your copy before you send it again.', true);
  });
  (async function () {
    var r = null, j = null; try { r = await fetch('/api/email', { credentials: 'same-origin', cache: 'no-store' }); j = await r.json(); } catch (e) {}
    if (r && r.status === 401) { signIn(); return; }
    if (!r || !r.ok || !j) { $('from').textContent = r && r.status === 403 ? 'This page is for people with an address at Aureum Desk. Your account has none.' : 'The page cannot be reached now. Load it again in a moment.'; return; }
    $('from').textContent = 'It is sent from ' + j.from + '. Answers are forwarded to your own inbox.'; $('w').hidden = false; $('name').value = store('localStorage', function (s) { return s.getItem('email-name'); }) || '';
    var d = store('sessionStorage', function (s) { return JSON.parse(s.getItem('email-draft') || 'null'); }) || {}; KEYS.forEach(function (k) { if (typeof d[k] === 'string') $(k).value = d[k]; });
    if (!j.ready) { $('go').disabled = true; say('Email cannot be sent from this site now.', true); }
  })();
})();
