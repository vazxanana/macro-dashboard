// The door of a Studio room (23 Dec 2026): POST { code? }, signed in, same origin -> { ticket, host, code }. The ticket opens the room's WebSocket at
// /api/studio-ws?t=<ticket> for two minutes (cloudflare/src/studio-room.mjs). Whether somebody is the host is decided HERE from the account: the
// owner only. The owner without a code gets a new one; a member needs the code from the invite link.
const S = require('./_session.js'), B = require('./_battle.js'), G = require('./_guard.js');
let ROOMS = false;   // set per request by the Worker, which has the Durable Object binding
async function handle(req, res, d = {}) {
  const env = d.env || process.env; res.setHeader('Cache-Control', 'private, no-store');
  try {
    if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
    if (!(d.sameOrigin || S.sameOrigin)(req)) return res.status(403).json({ error: 'not allowed' });
    const a = await (d.who || ((r) => S.fromRequest(r, env, S.defaultDeps(env), { cacheMs: 60e3 })))(req);
    if (!a) return res.status(401).json({ error: 'Sign in to join a live session.' });
    if (a.role === 'public') return res.status(403).json({ error: 'Live sessions are for members.' });
    if (!(d.rooms != null ? d.rooms : ROOMS)) return res.status(503).json({ error: 'Live sessions are not open on this site yet.' });
    const wait = G.hit('studio', a.u, 60, 10 * 60e3, d.now); if (wait) { res.setHeader('Retry-After', String(wait)); return res.status(429).json({ error: 'Too many tries. Wait a minute.' }); }
    let b = req.body; if (typeof b === 'string') { try { b = JSON.parse(b); } catch (e) { b = null; } }
    const host = a.u === 'owner', given = b && typeof b === 'object' ? b.code : null, code = given ? B.cleanCode(given) : host ? B.newCode() : null;
    if (!code) return res.status(400).json({ error: 'This invite link is not complete. Ask for a new one.' });
    return res.status(200).json({ ticket: B.ticket(env, { u: a.u, n: a.name || a.u, kind: 'studio', room: code, host }, d.now), host, code });
  } catch (e) { return res.status(e.status === 503 ? 503 : 500).json({ error: 'Live sessions are unavailable.' }); }
}
module.exports = (req, res) => handle(req, res);
module.exports.handle = handle; module.exports.useRooms = (v) => { ROOMS = !!v; };
