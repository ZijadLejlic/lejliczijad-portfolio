import { describe, expect, it } from 'vitest';

import { handleMedia, parseRange, type AssetFetcher } from '@/server/media';

// GET /media/<file>.mp4 (tech.md §9.8, P2.WORK.07) inside workerd. The asset arrives in small chunks,
// so ranges that start or end inside a chunk are covered.
const SIZE = 1000;
const CHUNK = 64;
const ETAG = '"abc"';
const BYTES = Uint8Array.from({ length: SIZE }, (_, index) => index % 251);

function chunked(): ReadableStream<Uint8Array> {
  let offset = 0;
  return new ReadableStream({
    pull(controller) {
      if (offset >= SIZE) return controller.close();
      controller.enqueue(BYTES.slice(offset, offset + CHUNK));
      offset += CHUNK;
    },
  });
}

function setup(assetHeaders: Record<string, string> = { 'Content-Length': String(SIZE) }) {
  const asked: string[] = [];
  const assets: AssetFetcher = {
    fetch: (url, init) => {
      asked.push(new URL(url).pathname);
      if (!url.endsWith('/video/demo.mp4')) {
        return Promise.resolve(new Response('<h1>404</h1>', { status: 404 }));
      }
      if (new Headers(init?.headers).get('If-None-Match') === ETAG) {
        return Promise.resolve(new Response(null, { status: 304, headers: { ETag: ETAG } }));
      }
      return Promise.resolve(new Response(chunked(), { headers: { ETag: ETAG, ...assetHeaders } }));
    },
  };
  const open = (init: RequestInit = {}, file = 'demo.mp4') =>
    handleMedia(new Request(`https://lejliczijad.com/media/${file}`, init), file, assets);
  return { open, asked };
}

const bytes = async (response: Response) => new Uint8Array(await response.arrayBuffer());

describe('GET /media/<file>.mp4', () => {
  it('sends the whole file and announces ranges', async () => {
    const response = await setup().open();
    expect(response.status).toBe(200);
    expect(response.headers.get('Content-Type')).toBe('video/mp4');
    expect(response.headers.get('Accept-Ranges')).toBe('bytes');
    expect(response.headers.get('Content-Length')).toBe(String(SIZE));
    expect(await bytes(response)).toEqual(BYTES);
  });

  it.each([
    ['the two bytes Safari asks for first', 'bytes=0-1', 0, 1],
    ['the whole file as a range', 'bytes=0-', 0, 999],
    ['inside one chunk', 'bytes=70-90', 70, 90],
    ['across chunks', 'bytes=60-200', 60, 200],
    ['from the middle to the end', 'bytes=500-', 500, 999],
    ['the last bytes', 'bytes=-10', 990, 999],
    ['an end past the file', 'bytes=990-5000', 990, 999],
  ])('answers 206 for %s', async (_, range, start, end) => {
    const response = await setup().open({ headers: { Range: range } });
    expect(response.status).toBe(206);
    expect(response.headers.get('Content-Range')).toBe(`bytes ${start}-${end}/${SIZE}`);
    expect(response.headers.get('Content-Length')).toBe(String(end - start + 1));
    expect(await bytes(response)).toEqual(BYTES.slice(start, end + 1));
  });

  it('answers 416 for a range after the end', async () => {
    const response = await setup().open({ headers: { Range: 'bytes=1000-' } });
    expect(response.status).toBe(416);
    expect(response.headers.get('Content-Range')).toBe(`bytes */${SIZE}`);
  });

  it('measures the file itself when the asset has no Content-Length', async () => {
    const response = await setup({}).open({ headers: { Range: 'bytes=10-19' } });
    expect(response.headers.get('Content-Range')).toBe(`bytes 10-19/${SIZE}`);
    expect(await bytes(response)).toEqual(BYTES.slice(10, 20));
  });

  it('revalidates with the ETag and ignores a range of an older file', async () => {
    const { open } = setup();
    expect((await open({ headers: { 'If-None-Match': ETAG } })).status).toBe(304);
    const old = await open({ headers: { Range: 'bytes=0-1', 'If-Range': '"old"' } });
    expect(old.status).toBe(200);
    await old.body?.cancel();
    const same = await open({ headers: { Range: 'bytes=0-1', 'If-Range': ETAG } });
    expect(same.status).toBe(206);
    await same.body?.cancel();
  });

  it('ignores Range on HEAD, where it has no meaning', async () => {
    const response = await setup().open({ method: 'HEAD', headers: { Range: 'bytes=0-1' } });
    expect(response.status).toBe(200);
    expect(response.headers.get('Content-Length')).toBe(String(SIZE));
    expect(response.headers.get('Content-Range')).toBeNull();
  });

  it('answers HEAD without a body', async () => {
    const response = await setup().open({ method: 'HEAD' });
    expect(response.headers.get('Content-Length')).toBe(String(SIZE));
    expect(response.body).toBeNull();
  });

  it('refuses other methods and never looks outside the video folder', async () => {
    const { open, asked } = setup();
    const post = await open({ method: 'POST' });
    expect(post.status).toBe(405);
    expect(post.headers.get('Allow')).toBe('GET, HEAD');
    for (const file of ['../index.html', '..%2f_headers', 'demo.txt', 'a/b.mp4', '', 'Demo.mp4']) {
      expect((await open({}, file)).status).toBe(404);
    }
    expect(asked).toEqual([]);
    expect((await open({}, 'missing.mp4')).status).toBe(404);
  });

  it('survives a visitor who leaves in the middle', async () => {
    const response = await setup().open({ headers: { Range: 'bytes=10-900' } });
    await expect(response.body?.cancel()).resolves.toBeUndefined();
  });
});

describe('parseRange', () => {
  it.each(['', 'bytes=-', 'bytes=5-1', 'bytes=0-1,4-5', 'items=0-1', 'bytes=a-b'])(
    'ignores %j',
    (header) => expect(parseRange(header, SIZE)).toBeNull(),
  );

  it('treats an empty suffix as unsatisfiable', () => {
    expect(parseRange('bytes=-0', SIZE)).toBe('unsatisfiable');
  });
});
