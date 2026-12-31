// The @vercel/blob the api/ handlers load on Cloudflare (wrangler.jsonc aliases '@vercel/blob' here; the real package is
// 'vercel-blob-real'). Every storage call goes to the real Vercel store unless the Worker secret STORE is 'd1', then to the
// D1 database bound as STORE_DB (src/store-d1.mjs). worker.mjs imports this file before any handler, so the fetch that
// answers store URLs from D1 is in place before a handler can capture fetch.
import * as real from 'vercel-blob-real';
import { env } from 'cloudflare:workers';
import { blobApi, isD1 } from './store-d1.mjs';

const api = blobApi({ real, env: () => env });
api.installFetch(globalThis);

export * from 'vercel-blob-real';
export const { put, list, del, head, get, copy, rename, putFromUrl, putImage, createFolder, createMultipartUpload, createMultipartUploader, uploadPart, completeMultipartUpload } = api;

// a member's files left at the earlier host once the site keeps its files on D1 (api/account.js erases them too); null = no second place
export const earlierFiles = (e) => (isD1(e) && e.BLOB_READ_WRITE_TOKEN ? async (paths) => {
  const token = e.BLOB_READ_WRITE_TOKEN, urls = [];
  for (const p of paths) urls.push(...(await real.list({ prefix: p, token })).blobs.filter((b) => b.pathname === p).map((b) => b.url));
  if (urls.length) await real.del(urls, { token });
} : null);
