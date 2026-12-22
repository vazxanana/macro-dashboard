// Who is calling: the V3 market job proves itself with the identity token GitHub signs for a running workflow (OIDC), checked
// against GitHub's public keys. No shared secret: nothing in a log, a variable or the repository can stand in for it.
const ISSUER = 'https://token.actions.githubusercontent.com', REPO = 'vazxanana/macro-dashboard';
export const AUDIENCE = 'aureum-obsidian-v3', WORKFLOW = `${REPO}/.github/workflows/obsidian-v3-demo.yml@refs/heads/main`;
const KEEP_MS = 600000, dec = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const json = (s) => JSON.parse(new TextDecoder().decode(dec(s)));
let kept = { at: 0, keys: [] };

async function keyFor(kid, now, get) {
  const find = () => kept.keys.find((k) => k.kid === kid && k.kty === 'RSA');
  if (now - kept.at < KEEP_MS && find()) return find();
  if (now - kept.at < 15000) return null;   // an unknown key id cannot make the site ask GitHub again and again
  kept = { ...kept, at: now };
  const r = await get(ISSUER + '/.well-known/jwks', { signal: AbortSignal.timeout(4000) });
  if (!r.ok) { kept = { at: 0, keys: kept.keys }; return null; }
  kept = { at: now, keys: (await r.json()).keys || [] };
  return find() || null;
}

export async function isMarketJob(header, { now = Date.now(), get = fetch } = {}) {
  try {
    const m = /^Bearer ([\w-]+)\.([\w-]+)\.([\w-]+)$/.exec(String(header || ''));
    if (!m || m[0].length > 6000) return false;
    const h = json(m[1]), c = json(m[2]), t = now / 1000;
    if (h.alg !== 'RS256' || c.iss !== ISSUER || c.aud !== AUDIENCE || c.repository !== REPO || c.ref !== 'refs/heads/main' ||
        c.workflow_ref !== WORKFLOW || !(c.exp > t) || c.exp - t > 3600 || !(c.nbf <= t + 60)) return false;
    const jwk = await keyFor(h.kid, now, get); if (!jwk) return false;
    const alg = { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' };
    const key = await crypto.subtle.importKey('jwk', { kty: 'RSA', n: jwk.n, e: jwk.e }, alg, false, ['verify']);
    return await crypto.subtle.verify(alg, key, dec(m[3]), new TextEncoder().encode(`${m[1]}.${m[2]}`));
  } catch (e) { return false; }
}
export const _forget = () => { kept = { at: 0, keys: [] }; };
