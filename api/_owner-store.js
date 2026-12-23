// Settings saved on the site (22 Dec 2026, owner: "Live i need to be able to save settings of the risk"). The pages used to write them
// straight to council-data with a GitHub token the site never had, so no save ever arrived. They are kept in the site's own database
// (D1 STORE_DB, as the V3 switches are); the council's loop collects them (council/owner-pull.mjs, api/ctrader-link.js ?owner-settings)
// and writes the same council-data files as before, so every reader of those files stays as it was. The newest of the two copies counts.
'use strict';
const OK = /^owner\/(live-settings|demo-settings|evolve|member-settings\/[a-z0-9][a-z0-9._-]{0,39})\.json$/;
const obj = (x) => !!x && typeof x === 'object' && !Array.isArray(x), when = (x) => (obj(x) && Number.isFinite(Date.parse(x.at)) ? Date.parse(x.at) : 0);
async function ensure(db) { await db.prepare('CREATE TABLE IF NOT EXISTS owner_settings (path TEXT PRIMARY KEY, body TEXT NOT NULL, at INTEGER NOT NULL)').run(); }
const fail = () => Object.assign(new Error('the settings could not be saved just now; nothing was changed'), { status: 503 });
async function save(db, path, body) {
  if (!OK.test(path) || !obj(body) || !when(body) || JSON.stringify(body).length > 20000) throw fail();
  try { await ensure(db); const r = await db.prepare('INSERT INTO owner_settings(path,body,at) VALUES(?,?,?) ON CONFLICT(path) DO UPDATE SET body=excluded.body,at=excluded.at').bind(path, JSON.stringify(body), when(body)).run();
    if (r && r.meta && r.meta.changes !== 1) throw fail(); } catch (e) { throw e && e.status ? e : fail(); }
}
// what is in force: the site's copy, unless the council-data file is newer (a change made there by hand)
async function newest(db, path, file) {
  if (!db || !OK.test(path)) return file;
  let row; try { await ensure(db); row = await db.prepare('SELECT body FROM owner_settings WHERE path=?').bind(path).first(); } catch (e) { throw Object.assign(new Error('the saved settings could not be read'), { status: 503 }); }
  let mine = null; try { mine = row ? JSON.parse(row.body) : null; } catch (e) { mine = null; }
  return when(mine) > when(file) ? mine : file;
}
// The same, for a page that shows the settings and saves them back (23 Dec 2026): a file that could not be read is never "nothing
// saved yet". Shown as empty, the form fell back to its defaults and the next save wrote those over the real settings. A missing file
// (404) is none; any other failure counts the site's own copy, and with none of its own the read fails out loud.
async function strict(db, path, readFile) {   // readFile() -> { ok, status, buf }
  let file = null, bad = false;
  try { const r = await readFile(); if (r.ok) file = JSON.parse(r.buf.toString('utf8')); else if (r.status !== 404) bad = true; } catch (e) { bad = true; }
  const x = await newest(db, path, file);
  if (bad && !x) throw Object.assign(new Error('the saved settings could not be read just now; nothing was changed. Try again in a minute'), { status: 502 });
  return x;
}
async function list(db) { await ensure(db); return ((await db.prepare('SELECT path,body FROM owner_settings LIMIT 200').all()).results || []).map((r) => { try { return { path: r.path, body: JSON.parse(r.body) }; } catch (e) { return null; } }).filter((x) => x && OK.test(x.path) && when(x.body)); }
module.exports = { OK, save, newest, strict, list };
