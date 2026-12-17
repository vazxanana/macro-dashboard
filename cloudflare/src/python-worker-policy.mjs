// Defense in depth for the Python worker, not a sandbox for hostile code.
// Pin the bootstrap CDN directory; deny application API and arbitrary network
// requests. The same-origin worker can still access origin storage and the
// allowlisted CDN, so reviewed-code-only remains mandatory.
export const PYTHON_WORKER_CSP = [
 "default-src 'none'",
 "script-src 'wasm-unsafe-eval' https://cdn.jsdelivr.net/npm/pyodide@314.0.8/",
 "connect-src https://cdn.jsdelivr.net/npm/pyodide@314.0.8/",
 "worker-src 'none'",
 "object-src 'none'"
].join('; ');
export function isPythonWorker(pathname) {
 return pathname === '/assets/py-worker.js';
}
