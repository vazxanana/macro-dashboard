// A copy of the Vercel Blob store in Cloudflare KV (16 Nov 2026, owner: "get vercel data").
// The site still reads and writes the Blob store (users, profiles, Mosha lessons and log, notices, sounds,
// Academy, price alerts, cTrader links); this keeps a copy of every file on Cloudflare in case Vercel closes it.
// It only READS the Blob store. A file deleted there keeps its copy here for GONE_MS (30 days, 31 Dec 2026: a deleted photo,
// message or chart link has to go for good some day), then the copy is deleted too. Runs from the 10-minute cron, copies
// at most PER_RUN changed files a run (Workers limit the requests of one run) and goes round again a day later.
// KV keys: 'blob:<pathname>' = the file's bytes (metadata: size, uploadedAt, contentType); 'meta' = the index.
export const PER_RUN = 200;
export const EVERY_MS = 24 * 3600e3;
export const GONE_MS = 30 * 86400e3;

export async function blobBackup(env, deps = {}) {
  const kv = env.BACKUP, token = env.BLOB_READ_WRITE_TOKEN;
  if (!kv || !token) return { skip: !kv ? 'no BACKUP binding' : 'no BLOB_READ_WRITE_TOKEN' };
  const now = deps.now || Date.now(), F = deps.fetch || fetch;
  const list = deps.list || (await import('vercel-blob-real')).list;   // the real Vercel store, whatever the switch STORE says
  const meta = (await kv.get('meta', 'json')) || { files: {} };
  if (meta.done && now - Date.parse(meta.at) < EVERY_MS) return { skip: 'fresh', at: meta.at };
  const blobs = [];
  let cursor;
  do { const r = await list({ token, cursor, limit: 1000 }); blobs.push(...r.blobs); cursor = r.hasMore ? r.cursor : undefined; } while (cursor);
  const files = meta.files || {}, seen = new Set();
  let copied = 0, failed = 0, left = 0, dropped = 0;
  for (const b of blobs) {
    seen.add(b.pathname);
    const stamp = `${b.uploadedAt}|${b.size}`;
    if (files[b.pathname] && files[b.pathname].stamp === stamp) continue;
    if (copied + failed >= PER_RUN) { left++; continue; }
    try {
      const u = new URL(b.url); u.searchParams.set('cache', '0');
      const r = await F(u.toString(), { headers: { Authorization: `Bearer ${token}` }, cache: 'no-store' });
      if (!r.ok) throw new Error(`read ${r.status}`);
      const buf = await r.arrayBuffer();
      const contentType = r.headers.get('content-type') || '';
      await kv.put('blob:' + b.pathname, buf, { metadata: { size: buf.byteLength, uploadedAt: String(b.uploadedAt), contentType } });
      files[b.pathname] = { stamp, size: buf.byteLength, at: new Date(now).toISOString() };
      copied++;
    } catch (e) { failed++; }
  }
  // A file gone from the Blob store keeps its copy, marked, for GONE_MS. A listing that comes back empty, or without most of the
  // files known here, is a fault and not a clean-up: nothing is marked or deleted on it.
  const known = Object.keys(files), lost = known.filter((p) => !seen.has(p) && !files[p].gone).length;
  if (seen.size && lost <= Math.max(20, known.length / 2)) for (const p of known) {
    if (seen.has(p)) { delete files[p].gone; continue; }
    if (!files[p].gone) files[p].gone = new Date(now).toISOString();
    else if (now - Date.parse(files[p].gone) > GONE_MS && dropped < PER_RUN) { await kv.delete('blob:' + p); delete files[p]; dropped++; }
  }
  const out = { at: new Date(now).toISOString(), done: left === 0 && failed === 0, blobs: blobs.length, copied, failed, left, dropped,
    bytes: Object.values(files).reduce((s, f) => s + (f.size || 0), 0), files };
  await kv.put('meta', JSON.stringify(out));
  return { at: out.at, done: out.done, blobs: out.blobs, copied, failed, left, dropped };
}
