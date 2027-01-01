// The public calendar blocks cross-origin browser reads and rate limits repeated
// downloads. Fixed provider and a public high-impact event cache, with no user credentials, query or headers.
// Keep redirect responses visible to the Worker. Both readers reject non-2xx status codes.
const SOURCE = 'https://nfs.faireconomy.media/ff_calendar_thisweek.json';
const REFRESH = 15 * 60_000, RETRY = 5 * 60_000, MAX_AGE = 6 * 3600_000;

export async function readPublicWeek(fetcher, now) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetcher(SOURCE, { redirect: 'manual', signal: controller.signal });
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

const MIRROR = 'https://raw.githubusercontent.com/vazxanana/macro-dashboard/public-calendar-cache/week.json';
async function backup(fetcher, now) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 2800);
  try {
    const r = await fetcher(MIRROR, { redirect: 'manual', signal: controller.signal });
    if (!r.ok) return;
    const {at,events} = await r.json();
    if (!Number.isSafeInteger(at) || at > now || now-at >= MAX_AGE || !Array.isArray(events) || events.length > 500) return;
    const clean = [];
    for (const row of events) {
      const {title,country,date} = row || {};
      if (typeof title !== 'string' || !title.trim() || title.length > 180 || typeof country !== 'string' ||
          !/^[A-Z]{3}$/.test(country) || typeof date !== 'string' || !Number.isFinite(Date.parse(date)) ||
          Math.abs(Date.parse(date)-at) > 8*86400000) return;
      clean.push({title,country,date:new Date(date).toISOString()});
    }
    return {at, events:clean, status:'cached', retryAt:now+RETRY};
  } finally { clearTimeout(timer); }
}

export async function weeklyCalendar(request, { cache = globalThis.caches?.default, fetcher = fetch, mirror = fetcher, now = Date.now() } = {}) {
  if (!['GET', 'HEAD'].includes(request.method))
    return new Response(null, { status: 405, headers: { Allow: 'GET, HEAD' } });
  const key = new Request(new URL('/api/weekly-calendar?format=3', request.url));
  let state;
  try { state = await (await cache?.match(key))?.json(); } catch { /* try the provider */ }
  if (!state || !(state.retryAt > now)) {
    let events;
    try { events = await readPublicWeek(fetcher, now); } catch { /* timeout, invalid payload or unavailable provider */ }
    state = events ? { at: now, events, retryAt: now + REFRESH, status: 'current' }
      : state?.at && now - state.at < MAX_AGE ? { ...state, retryAt: now + RETRY, status: 'cached' }
      : { at: null, events: [], retryAt: now + RETRY, status: 'unavailable' };
    if (!events && mirror) {
      try {
        const saved = await backup(mirror,now);
        if (saved && (!state.at || state.at < saved.at)) state = saved;
      } catch { /* retain a valid earlier cache or the built-in schedule */ }
    }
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
