// The settings saved on the site, brought to council-data (22 Dec 2026; api/_owner-store.js says why).   node council/owner-pull.mjs <dir>
// Asks the site (api/ctrader-link.js ?owner-settings, the council's own key) and writes a file only when the site's copy is newer. A site
// that does not answer, or an answer that does not read, changes nothing: the last settings stay in force. Every value is checked
// again by the code that uses it (council/owner-config.mjs, live-obsidian.mjs). Never sends an order.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { siteGet } from './site-get.mjs';
import { writeAtomic, readJson } from './jsonio.mjs';
const { OK } = createRequire(import.meta.url)('../api/_owner-store.js');
export const pullKey = (env) => crypto.createHash('sha256').update(`${env.CTRADER_CLIENT_SECRET}|owner-settings`).digest('hex');
export async function pull(dir, { env = process.env, get = fetch, now = Date.now() } = {}) {
  if (!env.CTRADER_CLIENT_SECRET) return { why: 'no key' };
  let j; try { const r = await siteGet(env, '/api/ctrader-link?owner-settings=1', pullKey(env), get); if (!r.ok) return { why: `the site answered ${r.status}` }; j = await r.json(); } catch (e) { return { why: 'the site could not be reached' }; }
  if (!j || !Array.isArray(j.settings)) return { why: 'the site sent no list' };
  const wrote = [];
  for (const s of j.settings) {
    if (!s || !OK.test(String(s.path)) || !s.body || typeof s.body !== 'object' || Array.isArray(s.body)) continue;
    const at = Date.parse(s.body.at), file = path.join(dir, s.path), cur = readJson(file); if (!(at > 0) || at > now + 300e3) continue;
    const old = cur.state === 'ok' && cur.value ? Date.parse(cur.value.at) || 0 : 0; if (old >= at) continue;
    writeAtomic(file, JSON.stringify(s.body, null, 1)); wrote.push(s.path);
  }
  return { wrote };
}
if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  // the loop calls this every ten seconds; the site is asked every 25
  const stamp = path.join(os.tmpdir(), 'council-owner-pull'); let last = 0; try { last = fs.statSync(stamp).mtimeMs; } catch (e) { /* first */ }
  if (Date.now() - last >= 25e3) { fs.writeFileSync(stamp, ''); const r = await pull(process.argv[2] || 'data'); if (r.why) console.log('Owner settings: ' + r.why); else if (r.wrote.length) console.log(`Owner settings: ${r.wrote.length} updated from the site`); }
}
