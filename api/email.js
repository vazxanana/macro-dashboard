// The owner's own email, sent from the site's domain (24 Dec 2026, owner: "build the send email page"). Mail to this address comes in through
// Cloudflare Email Routing, set up on the account, not here. Same origin, and only the accounts below, each from its own address: Fred since
// 24 Dec 2026 (owner: "yes" to "open the page to Fred, as fred@ only"). A new name needs the owner's word and a routing rule for its address.
//   GET  /api/email                              -> { from, ready }
//   POST /api/email { to, subject, text, name?, copy? } -> { ok, to: [..], copied }
// One route only, the Worker's Email Service binding: a second way (Gmail) would show another address, and a second try could send it twice.
// Nothing is kept or logged here: the copy in the sender's inbox is the record.
const S = require('./_session.js'), G = require('./_guard.js'), U = require('./users.js');
const FROM = new Map([['owner', 'xvaz@aureumdesk.co.uk'], ['fred', 'fred@aureumdesk.co.uk'], ['macro', 'macro@aureumdesk.co.uk']]), MAX_TO = 10, MAX_TEXT = 20000;
let BINDING = null;   // set per request by the Worker
const line = (v, n) => (typeof v === 'string' ? v : '').normalize('NFC').replace(/[\p{Cc}\p{Zl}\p{Zp}]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, n).trim();   // one line: nothing can add a header
const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const html = (t) => `<div style="font:15px/1.55 Arial,sans-serif">${esc(t).replace(/\n/g, '<br>')}</div>`;
// "a@b.com, c@d.com" -> { ok: [..], bad: [..] }, each address once
function people(v) {
  const ok = [], bad = []; for (const x of String(typeof v === 'string' ? v : '').slice(0, 4000).split(/[\s,;]+/).filter(Boolean)) { const e = x.replace(/^<|>$/g, ''); if (e.length <= 254 && U.EMAIL_RE.test(e)) { if (!ok.some((y) => y.toLowerCase() === e.toLowerCase())) ok.push(e); } else bad.push(x.slice(0, 80)); }
  return { ok, bad };
}
async function handle(req, res, d = {}) {
  const env = d.env || process.env, binding = d.binding !== undefined ? d.binding : BINDING; res.setHeader('Cache-Control', 'private, no-store');
  try {
    const a = await (d.who || ((r) => S.fromRequest(r, env, S.defaultDeps(env))))(req);
    if (!a) return res.status(401).json({ error: 'Sign in first.' }); const own = FROM.get(a.u); if (!own) return res.status(403).json({ error: 'Your account has no address here.' });
    const ready = !!binding && typeof binding.send === 'function'; if (req.method === 'GET') return res.status(200).json({ from: own, ready });
    if (req.method !== 'POST') return res.status(405).json({ error: 'GET or POST only' }); if (!(d.sameOrigin || S.sameOrigin)(req)) return res.status(403).json({ error: 'not allowed' });
    if (!ready) return res.status(503).json({ error: 'Email cannot be sent from this site now. Nothing was sent.' });
    let b = req.body; if (typeof b === 'string') { try { b = JSON.parse(b); } catch (e) { b = null; } } if (!b || typeof b !== 'object') b = {};
    const to = people(b.to), subject = line(b.subject, 150), text = (typeof b.text === 'string' ? b.text : '').replace(/\r\n?/g, '\n').replace(/[^\P{Cc}\n\t]/gu, '').trim(), name = line(b.name, 40).replace(/[<>"@]/g, '') || 'Aureum Desk', no = (field, error) => res.status(400).json({ error, field });
    if (to.bad.length) return no('to', 'This is not an email address: ' + to.bad[0]); if (!to.ok.length) return no('to', 'Write who it is for.'); if (to.ok.length > MAX_TO) return no('to', `One email goes to ${MAX_TO} people at most.`);
    if (!subject) return no('subject', 'Write a subject.'); if (!text) return no('text', 'Write a message.'); if (text.length > MAX_TEXT) return no('text', 'The message is too long.');
    const wait = G.hit('email', a.u, 30, 3600e3, d.now); if (wait) { res.setHeader('Retry-After', String(wait)); return res.status(429).json({ error: 'That is 30 emails in an hour. Wait a little. Nothing was sent.' }); }
    const from = { email: own, name };
    try { await binding.send({ from, to: to.ok.length === 1 ? to.ok[0] : to.ok, subject, text, html: html(text) }); }
    catch (e) { const why = /^[A-Z0-9_]{3,60}$/.test(String(e && e.code || '')) ? e.code : ''; console.log('[email] not sent', why); return res.status(502).json({ error: 'The email service refused it' + (why ? ' (' + why + ')' : '') + '. Your message is still here.' }); }
    let copied = null; if (b.copy !== false && !to.ok.some((x) => x.toLowerCase() === own)) { const t = 'Sent to: ' + to.ok.join(', ') + '\n\n' + text; try { await binding.send({ from, to: own, subject: ('Copy: ' + subject).slice(0, 150), text: t, html: html(t) }); copied = true; } catch (e) { copied = false; } }
    return res.status(200).json({ ok: true, to: to.ok, copied });
  } catch (e) { return res.status(e && e.status === 503 ? 503 : 500).json({ error: 'The site cannot do this now.' }); }
}
module.exports = (req, res) => handle(req, res);
Object.assign(module.exports, { handle, people, useMail: (b) => { BINDING = b || null; } });
