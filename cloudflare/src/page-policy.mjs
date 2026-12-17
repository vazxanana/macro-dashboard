// Select by the rewritten asset path. The not-found page has its own inline code.
export function pagePolicy(base, pages, pathname, status) {
  const path = status === 404 ? '/404.html' : pathname.endsWith('/') ? pathname + 'index.html' : pathname;
  const scripts = pages[path] || "script-src 'self'; script-src-attr 'none'";
  return base.replace(/(^|;\s*)script-src\s+[^;]+/, (_, prefix) => prefix + scripts);
}
