// The owner's view of the site's AI services (24 Dec 2026): GET -> which free services are ready, need a key, and what is left of today's
// free allowance; POST { test: '<service>' } -> one short real question to it, at most once in 10 seconds. Owner only, same origin, never a
// key, a model name or a provider's own words.
'use strict';
const S = require('./_session.js');
const F = require('./_free-ai.js');
const G = require('./_guard.js');
async function handle(req, res, d = {}) {
  const env = d.env || process.env; res.setHeader('Cache-Control', 'private, no-store');
  if (req.method !== 'GET' && req.method !== 'POST') return res.status(405).json({ error: 'GET or POST' });
  if (req.method === 'POST' && !(d.sameOrigin || S.sameOrigin)(req)) return res.status(403).json({ error: 'not allowed' });
  try {
    const acct = await (d.who || ((r) => S.fromRequest(r, env, S.defaultDeps(env), { cacheMs: 60e3 })))(req);
    if (!acct) return res.status(401).json({ error: 'sign in first' });
    if (!require('./_accounts.js').ownerLevel(acct)) return res.status(403).json({ error: 'owner only' });
    if (req.method === 'GET') return res.status(200).json({ ...await F.status(env, d), quality: await require('./_ai-quality.js').latest(d) });
    let b = req.body; if (typeof b === 'string') { try { b = JSON.parse(b.slice(0, 500) || '{}'); } catch (e) { return res.status(400).json({ error: 'bad JSON' }); } }
    const id = b && typeof b.test === 'string' ? b.test : ''; if (!F.ROUTES.some((r) => r.id === id)) return res.status(400).json({ error: 'no such service' });
    const wait = G.hit('ai-status-test', id, 1, 10e3); if (wait) { res.setHeader('Retry-After', String(wait)); return res.status(429).json({ error: 'Just tested. Try again in a few seconds.' }); }
    return res.status(200).json({ id, ...await F.probe(id, env, d), status: await F.status(env, d) });
  } catch (e) { return res.status(503).json({ error: 'the AI services could not be read' }); }
}
module.exports = (req, res) => handle(req, res);
module.exports.handle = handle;
