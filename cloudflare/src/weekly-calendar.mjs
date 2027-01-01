// The public calendar blocks cross-origin browser reads and rate limits repeated
// downloads. One fixed upstream, with no user credentials, query or headers.
const SOURCE = 'https://nfs.faireconomy.media/ff_calendar_thisweek.json';
const REFRESH = 15 * 60_000, RETRY = 5 * 60_000, MAX_AGE = 6 * 3600_000;

async function readPublicWeek(fetcher, now) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetcher(SOURCE, { redirect: 'error', signal: controller.signal });
    if (!res.ok) return null;
    const feed = await res.json();
    if (!Array.isArray(feed) || !feed.length || feed.length > 2000) return null;
    const events = new Map();
    let valid = false;
    for (const item of feed) {
      if (!item || typeof item.title !== 'string' || !item.title.trim() || item.title.length > 180 ||
          typeof item.country !== 'string' || !/^[A-Z]{3}$/.test(item.country) || typeof item.date !== 'string' ||
          !/(?:Z|[+-]\d\d:\d\d)$/.test(item.date)) continue;
      const at = Date.parse(item.date);
      if (!Number.isFinite(at) || Math.abs(at - now) > 8 * 86400_000) continue;
      if (item.impact !== 'High' && !['Low', 'Medium', 'Holiday'].includes(item.impact)) continue;
      valid = true;
      if (item.impact !== 'High') continue;
      const title = item.title.trim(), date = new Date(at).toISOString(), country = item.country;
      events.set([country, date, title].join('|'), { country, date, title });
    }
    return valid ? [...events.values()] : null;
  } finally { clearTimeout(timer); }
}

export async function weeklyCalendar(request, { cache = globalThis.caches?.default, fetcher = fetch, now = Date.now() } = {}) {
  if (!['GET', 'HEAD'].includes(request.method))
    return new Response(null, { status: 405, headers: { Allow: 'GET, HEAD' } });
  const key = new Request(new URL('/api/weekly-calendar', request.url));
  let state;
  try { state = await (await cache?.match(key))?.json(); } catch { /* try the provider */ }
  if (!state || !(state.retryAt > now)) {
    let events;
    try { events = await readPublicWeek(fetcher, now); } catch { /* timeout, invalid payload or unavailable provider */ }
    state = events ? { at: now, events, retryAt: now + REFRESH, status: 'current' }
      : state?.at && now - state.at < MAX_AGE ? { ...state, retryAt: now + RETRY, status: 'cached' }
      : { at: null, events: [], retryAt: now + RETRY, status: 'unavailable' };
    try {
      await cache?.put(key, Response.json(state, { headers: { 'Cache-Control': 'public, max-age=' + MAX_AGE / 1000 } }));
    } catch { /* a cache write must not hide a successful download */ }
  }
  const { status, at, events } = state;
  const body = at && now - at >= MAX_AGE ? { status: 'unavailable', at: null, events: [] } : { status, at, events };
  return new Response(request.method === 'HEAD' ? null : JSON.stringify(body), {
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'public, max-age=60' }
  });
}
