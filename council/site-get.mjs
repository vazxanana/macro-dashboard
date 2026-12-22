// Asking the site with one of the council's own keys. Its own file (22 Dec 2026) so that code which only reads settings
// (council/owner-pull.mjs) never loads the live-account module.
// The site's addresses, in order (2 Dec 2026). The domain sits behind Cloudflare's bot check, which answered the council's
// GitHub runner 403 (a challenge page, not the site's own answer), so a member's approval was never collected; the Worker's own
// workers.dev address is the same Worker with no such check. A refusal by the SITE itself (JSON) is final and never retried.
export const SITES = ['https://aureumdesk.co.uk', 'https://aureum.meridianx-cloudflare.workers.dev'];
export const fromSite = (r) => /json/i.test(String((r.headers && r.headers.get && r.headers.get('content-type')) || '')) && !(r.headers.get('cf-mitigated'));
export async function siteGet(env, pathQuery, key, get = fetch) {
  const list = env.SITE_ORIGIN ? [String(env.SITE_ORIGIN).replace(/\/+$/, '')] : SITES; let last = null, err = null;
  for (const o of list) {
    try {
      const r = await get(o + pathQuery, { headers: { 'x-box-key': key, 'User-Agent': 'aureum-council' }, signal: AbortSignal.timeout(10000) });
      if (r.ok || fromSite(r)) return r;
      last = r;   // blocked on the way (a challenge or an error page): try the next address
    } catch (e) { err = e; }
  }
  if (last) return last; throw err || new Error('no site address');
}
