// The door of the X Charts live room (23 Dec 2026): POST, signed in, same origin -> { ticket, host }. The ticket opens the room's WebSocket at
// /api/live-ws?t=<ticket> for two minutes (cloudflare/src/live-room.mjs). Whether somebody is the host is decided HERE from the account: the owner only.
const S = require('./_session.js'), B = require('./_battle.js'), G = require('./_guard.js');
let ROOMS = false;   // set per request by the Worker, which has the Durable Object binding
async function handle(req, res, d = {}) {
  const env = d.env || process.env; res.setHeader('Cache-Control', 'private, no-store');
  try {
    if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
    if (!(d.sameOrigin || S.sameOrigin)(req)) return res.status(403).json({ error: 'not allowed' });
    const a = await (d.who || ((r) => S.fromRequest(r, env, S.defaultDeps(env), { cacheMs: 60e3 })))(req);
    if (!a) return res.status(401).json({ error: 'Sign in to join the live room.' });
    if (a.role === 'public') return res.status(403).json({ error: 'The live room is for members.' });
    if (!(d.rooms != null ? d.rooms : ROOMS)) return res.status(503).json({ error: 'The live room is not open on this site yet.' });
    const wait = G.hit('live-room', a.u, 60, 10 * 60e3, d.now); if (wait) { res.setHeader('Retry-After', String(wait)); return res.status(429).json({ error: 'Too many tries. Wait a minute.' }); }
    const host = require('./_accounts.js').ownerLevel(a); return res.status(200).json({ ticket: B.ticket(env, { u: a.u, n: a.name || a.u, kind: 'live', host }, d.now), host });
  } catch (e) { return res.status(e.status === 503 ? 503 : 500).json({ error: 'The live room is unavailable.' }); }
}
module.exports = (req, res) => handle(req, res);
module.exports.handle = handle; module.exports.useRooms = (v) => { ROOMS = !!v; };
