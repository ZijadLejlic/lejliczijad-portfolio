// GET /media/<file>.mp4 (tech.md §9.8, P2.WORK.07, ADR-029): project videos with byte ranges. Safari
// asks for `bytes=0-1` first and gives up unless the answer is 206, and static assets always answer
// 200. The files are public, so there is nothing to protect here: no rate limit and no token.

import { VIDEO_ASSET_DIR, VIDEO_FILE } from '@/lib/video';
import { errorResponse } from '@/server/http';

export const MEDIA_ENDPOINT = 'media';

const ALLOWED_METHODS = 'GET, HEAD';
// File names carry no hash, so a replaced video must reach visitors; the ETag makes the check cheap.
const CACHE_CONTROL = 'public, max-age=86400';
const SINGLE_RANGE = /^bytes=(\d*)-(\d*)$/;
const DECIMAL = /^\d+$/;

/** The `ASSETS` binding as far as this route needs it. */
export interface AssetFetcher {
  fetch(input: string, init?: RequestInit): Promise<Response>;
}

export function isAssetFetcher(value: unknown): value is AssetFetcher {
  return typeof value === 'object' && value !== null && 'fetch' in value;
}

export interface ByteRange {
  start: number;
  /** Inclusive, as in the header. */
  end: number;
}

/**
 * One byte range, `unsatisfiable` when it starts after the end of the file, or `null` when the
 * header must be ignored (missing, malformed or several ranges), which means the whole file.
 */
export function parseRange(
  header: string | null,
  size: number,
): ByteRange | 'unsatisfiable' | null {
  const match = SINGLE_RANGE.exec(header?.trim() ?? '');
  if (!match) return null;
  const [, from = '', to = ''] = match;
  if (from === '' && to === '') return null;
  if (from === '') {
    const length = Math.min(Number(to), size);
    return length === 0 ? 'unsatisfiable' : { start: size - length, end: size - 1 };
  }
  const start = Number(from);
  if (to !== '' && Number(to) < start) return null;
  if (start >= size) return 'unsatisfiable';
  return { start, end: to === '' ? size - 1 : Math.min(Number(to), size - 1) };
}

/** Copies `range` out of `body`, reading no further than it has to. */
async function copyRange(
  body: ReadableStream<Uint8Array>,
  { start, end }: ByteRange,
  isLastByte: boolean,
  out: WritableStream<Uint8Array>,
): Promise<void> {
  const reader = body.getReader();
  const writer = out.getWriter();
  let offset = 0;
  try {
    while (offset <= end) {
      const { done, value } = await reader.read();
      if (done) break;
      const from = Math.max(start - offset, 0);
      const to = Math.min(end + 1 - offset, value.byteLength);
      offset += value.byteLength;
      if (from >= to) continue;
      await writer.write(value.subarray(from, to));
      if (isLastByte) {
        // The rest is wanted as it is, so the runtime copies it without spending our CPU time.
        reader.releaseLock();
        writer.releaseLock();
        await body.pipeTo(out);
        return;
      }
    }
    await writer.close();
    await reader.cancel();
  } catch (error) {
    // The visitor seeked or left: stop reading. After a releaseLock there is nothing to stop.
    await Promise.allSettled([reader.cancel(error), writer.abort(error)]);
  }
}

export async function handleMedia(
  request: Request,
  file: string,
  assets: AssetFetcher,
): Promise<Response> {
  const isHead = request.method === 'HEAD';
  if (request.method !== 'GET' && !isHead) {
    return errorResponse('method_not_allowed', 405, { Allow: ALLOWED_METHODS });
  }
  if (!VIDEO_FILE.test(file)) return errorResponse('not_found', 404);

  const ifNoneMatch = request.headers.get('If-None-Match');
  const asset = await assets.fetch(new URL(`${VIDEO_ASSET_DIR}/${file}`, request.url).href, {
    headers: ifNoneMatch === null ? {} : { 'If-None-Match': ifNoneMatch },
  });
  const etag = asset.headers.get('ETag');
  const headers = new Headers({ 'Cache-Control': CACHE_CONTROL, 'Accept-Ranges': 'bytes' });
  if (etag !== null) headers.set('ETag', etag);
  if (asset.status === 304) return new Response(null, { status: 304, headers });
  if (asset.status !== 200 || asset.body === null) {
    await asset.body?.cancel();
    return errorResponse('not_found', 404);
  }

  // Files are at most 25 MiB, so reading one into memory is a safe fallback for a missing length.
  let body: ReadableStream<Uint8Array> = asset.body;
  const declared = asset.headers.get('Content-Length') ?? '';
  let size = Number(declared);
  if (!DECIMAL.test(declared)) {
    const blob = await asset.blob();
    size = blob.size;
    body = blob.stream();
  }
  headers.set('Content-Type', 'video/mp4');

  // `If-Range` with another ETag: the file changed since the first part, so send all of it.
  const ifRange = request.headers.get('If-Range');
  // `Range` has a meaning for GET only (RFC 9110 §14.2).
  const wantsRange = !isHead && (ifRange === null || ifRange === etag);
  const range = wantsRange ? parseRange(request.headers.get('Range'), size) : null;

  if (range === 'unsatisfiable') {
    await body.cancel();
    return errorResponse('range_not_satisfiable', 416, { 'Content-Range': `bytes */${size}` });
  }
  const length = range === null ? size : range.end - range.start + 1;
  headers.set('Content-Length', String(length));
  if (range !== null) headers.set('Content-Range', `bytes ${range.start}-${range.end}/${size}`);
  const status = range === null ? 200 : 206;

  if (isHead) {
    await body.cancel();
    return new Response(null, { status, headers });
  }
  if (range === null) return new Response(body, { status, headers });
  // A stream of known length, so the response keeps its Content-Length instead of being chunked.
  const { readable, writable } = new FixedLengthStream(length);
  void copyRange(body, range, range.end === size - 1, writable);
  return new Response(readable, { status, headers });
}
