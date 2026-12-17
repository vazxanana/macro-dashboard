// Select by the rewritten asset path. The not-found page has its own inline code.
export function pagePolicy(base, pages, pathname, status) {
  const path = status === 404 ? '/404.html' : pathname.endsWith('/') ? pathname + 'index.html' : pathname;
  const scripts = pages[path] || "script-src 'self'; script-src-attr 'none'";
  const policy = base.replace(/(^|;\s*)script-src\s+[^;]+/, (_, prefix) => prefix + scripts);
  // Only pages marked for the Python runtime can frame the exact isolated host.
  return scripts.includes("'wasm-unsafe-eval'") ? policy.replace(/(^|;\\s*)frame-src\\s+[^;]+/, (_,prefix) => prefix + "frame-src 'self' https://aureum-python-sandbox.meridianx-cloudflare.workers.dev") : policy;
}
