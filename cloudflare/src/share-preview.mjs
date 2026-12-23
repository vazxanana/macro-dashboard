// The preview of a shared chart (22 Dec 2026): /pro?v=<token> gets its own title and picture in the page's head, so a link sent in a message
// or a post shows the chart. Only the link's name and whether it has a picture are read; a link that is gone, or a slow store, leaves the
// page as it is. The page itself (its scripts and their policy) is not touched.
const TOKEN = /^[A-Za-z0-9_-]{24}$/, esc = (s) => String(s).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
export const wants = (url) => url.pathname === '/charts-pro.html' && TOKEN.test(url.searchParams.get('v') || '');
export function head(html, origin, token, share) {
  if (!share || !share.name) return html; const t = esc(share.name + ' · shared chart'), set = (h, prop, v) => h.replace(new RegExp(`(<meta (?:property|name)="${prop}" content=")[^"]*`), (m, a) => a + v);
  let h = html.replace(/<title>[^<]*<\/title>/, () => `<title>${t}</title>`);
  h = set(h, 'og:title', t); h = set(h, 'og:description', 'Open it live on Aureum Charts Pro. Free, no account needed.'); h = set(h, 'og:url', `${origin}/pro?v=${token}`);
  if (share.pic) for (const p of ['og:image', 'twitter:image']) h = set(h, p, `${origin}/api/chart-state?v=${token}&#38;pic=1`);
  return set(h, 'og:image:alt', t);
}
// read: (token) -> the link's record or null
export async function preview(res, url, read, wait = 1500) {
  const token = url.searchParams.get('v'); let share = null, timer;
  try { share = await Promise.race([read(token), new Promise((r) => { timer = setTimeout(() => r(null), wait); })]); } catch (e) {} finally { clearTimeout(timer); }
  if (!share) return res;
  const h = new Headers(res.headers); for (const k of ['etag', 'last-modified', 'content-length', 'content-encoding']) h.delete(k); h.set('cache-control', 'private, no-store');
  return new Response(head(await res.text(), url.origin, token, share), { status: res.status, headers: h });
}
