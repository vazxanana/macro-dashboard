# Dedicated Python execution origin

Deploy only to a separate **workers.dev** hostname, not a subdomain that receives application cookies. Do not attach account secrets, storage, session bindings, API routes or custom domains shared with the application.

The build copies the reviewed runtime from assets/py-worker.js into a generated source module. Use the existing Cloudflare CLI from a trusted checkout to build and deploy this package separately. No automatic deployment is configured.

The frame URL is /frame?parent=https%3A%2F%2Faureumdesk.co.uk. The parent must enforce exact origin and event.source, wait for sandboxReady, send a single validated request, independently validate responses, remove the iframe on completion/cancellation, and never fall back to a same-origin worker for untrusted code. Parent CSP must explicitly allow the exact sandbox origin.

The isolated host still allows the pinned Pyodide CDN, and browser memory limits are not hard security limits. Do not claim a network-disabled service or enable unattended arbitrary Python. Host deployment, production loader integration, browser testing on the real origin and cross-browser verification are outstanding.
