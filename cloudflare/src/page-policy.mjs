// Select by the rewritten asset path. The not-found page has its own inline code.
export function pagePolicy(base, pages, pathname, status) {
  const path = status === 404 ? '/404.html' : pathname.endsWith('/') ? pathname + 'index.html' : pathname;
  const scripts = pages[path] || "script-src 'self'; script-src-attr 'none'";
  const policy = base.replace(/(^|;\s*)script-src\s+[^;]+/, (_, prefix) => prefix + scripts);
  // Only pages marked for the Python runtime can frame the exact isolated host.
  return scripts.includes("'wasm-unsafe-eval'") && path !== '/studio.html' ? policy.replace(/(^|;\s*)frame-src\s+[^;]+/, (_,prefix) => prefix + "frame-src 'self' https://aureum-python-sandbox.meridianx-cloudflare.workers.dev") : policy;
}

// The gold chart for other websites (23 Dec 2026, /embed/gold): the ONE page any site may show in a frame. It reads public candles, has no sign-in and
// no control that changes anything. Every other page stays frameable by this site only.
export const FRAMED = '/embed.html';
export function framed(headers) {
  headers.delete('X-Frame-Options');
  headers.set('Content-Security-Policy', (headers.get('Content-Security-Policy') || '').replace("frame-ancestors 'self'", 'frame-ancestors *').replace(/(^|;\s*)connect-src\s+[^;]+/, "$1connect-src 'self'"));
}
