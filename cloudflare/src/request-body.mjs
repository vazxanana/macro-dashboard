// Bound request buffering before parsing or authentication. No reliance on Content-Length.
import { Buffer } from 'node:buffer';
export const MAX_BODY_BYTES = 8 * 1024 * 1024;

const tooLarge = () => Object.assign(new Error('Request body too large'), { status: 413 });

export async function readBody(request, maxBytes = MAX_BODY_BYTES) {
  const declared = request.headers.get('content-length');
  if (declared && /^\d+$/.test(declared) && Number(declared) > maxBytes) {
    if (request.body) request.body.cancel().catch(() => {});
    throw tooLarge();
  }
  if (!request.body) return Buffer.alloc(0);
  const reader = request.body.getReader();
  const chunks = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes) {
        reader.cancel().catch(() => {});
        throw tooLarge();
      }
      chunks.push(Buffer.from(value));
    }
    return Buffer.concat(chunks, size);
  } finally {
    reader.releaseLock();
  }
}
