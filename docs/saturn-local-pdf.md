# Saturn: local indexing of text PDFs

A user with access to the private Saturn Library can select **Extract PDF text locally** for an existing PDF. The original is read from that user’s authenticated storage, decoded in an opaque sandboxed browser frame, and processed in an isolated blob Web Worker. Only a text preview returns. **Save to search index** is a separate, explicit action; it replaces the saved text for the same file via the existing `companionIndex` endpoint. Saving does not alter the original PDF. No PDF bytes or prompts go to an AI service or external parser. Scans, password-protected files, malformed files, and browsers without required primitives fall back to **Add searchable notes**.

The parser starts lazily. It is not a document viewer, does not render, and does not enable scripting, XFA, system fonts, remote CMaps, browser fetches inside the sandbox, OCR, or WASM. Missing optional font/CMap resources can reduce extractable text; extracted order is not guaranteed to match a complex layout. The frame uses an enforced response CSP on Cloudflare as well as an inline meta CSP, and the frame receives a new private message channel per document. No raw PDF is included in messages to/from unrelated windows. Bounds: 4 MiB input, maximum 50 pages, 160,000 characters, and a 7-second worker lifetime (parent timeout 8.5 seconds after bundled code loads). Explicit partial indicators are shown for text-length truncation. These are resource bounds, not a guarantee against every malicious PDF.

## Vendored build and updates

The worker bundles the Mozilla PDF.js **6.5.438** minified display and parser modules only from [the official release](https://github.com/mozilla/pdf.js/releases/tag/v6.5.438), with esbuild 0.27.2 and the entry point `scripts/vendor/saturn-pdf-worker.mjs`. [The upstream security advisory](https://github.com/advisories/GHSA-hq66-cqwq-w95j) was reviewed; 6.5.438 is newer than its patched 6.2.108. Use a fresh temporary build directory and verify the npm tarball's integrity before extracting. No dependency is installed at runtime or by the production build.

```sh
tmp=$(mktemp -d)
curl -fSsL https://registry.npmjs.org/pdfjs-dist/-/pdfjs-dist-6.5.438.tgz -o "$tmp/pdfjs.tgz"
test "$(openssl dgst -sha512 -binary "$tmp/pdfjs.tgz" | openssl base64 -A)" = 'vg8Pw1x+AFKy4AMDvhuWl5cOYV8d698UoEANoFFhc79hqXDnZQqnOXoxw3HG907WHOg1JYOvLhP756boddFxpA=='
tar -xzf "$tmp/pdfjs.tgz" -C "$tmp"
npm install --prefix "$tmp" --no-audit --no-fund esbuild@0.27.2
ln -s "$tmp/package" "$tmp/node_modules/pdfjs-dist"
NODE_PATH="$tmp/node_modules" "$tmp/node_modules/.bin/esbuild" scripts/vendor/saturn-pdf-worker.mjs --platform=browser --target=chrome130 --format=iife --bundle --minify --legal-comments=inline --outfile="$tmp/saturn-pdf-worker.js"
gzip -n -9 -c "$tmp/saturn-pdf-worker.js" > assets/vendor/saturn-pdf-worker-6.5.438.gz.bin
```

The classic bundle is needed for the opaque-origin blob worker. Upstream optional Node/image/WASM paths emit `import.meta` warnings during this bundle; those paths are not used in text-only extraction. Update the filename, SHA-256 integrity in `assets/saturn-pdf.js`, license, documentation and tests with any new vendor build. The current asset SHA-256 is `da2e3cc09f47bf441ae260c182a4b9859ad9bc1e06743ab0c6a75dc737818317`. Run the site build and `scripts/audit/astraea-saturn-pdf.cjs` against the generated site. The locked test fixture uses ReportLab StandardEncryption with the synthetic password `test-password` and only the text “LOCKED hidden”.
