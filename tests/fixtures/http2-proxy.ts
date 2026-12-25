import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { request as httpRequest } from 'node:http';
import { createSecureServer } from 'node:http2';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// HTTP/2 in front of a local server (P3.PERF.02). `wrangler dev` and `astro preview` speak HTTP/1.1
// only, where Chromium opens at most 6 connections per host. On a throttled network a page with
// more early requests than that waits a whole extra round trip for its last stylesheets, which
// production (HTTP/2 and HTTP/3) never does. Load timings are therefore measured through this proxy.

/** Headers that belong to one HTTP/1.1 connection; HTTP/2 forbids them (RFC 9113, 8.2.2). */
const CONNECTION_HEADERS = new Set([
  'connection',
  'keep-alive',
  'proxy-connection',
  'transfer-encoding',
  'upgrade',
]);

/** A throwaway key and certificate, made on each start so that no private key is in the repo. */
function selfSignedCert(): { key: Buffer; cert: Buffer } {
  const dir = mkdtempSync(join(tmpdir(), 'http2-proxy-'));
  try {
    const key = join(dir, 'key.pem');
    const cert = join(dir, 'cert.pem');
    execFileSync(
      'openssl',
      [
        'req',
        '-x509',
        '-newkey',
        'rsa:2048',
        '-nodes',
        '-days',
        '1',
        '-subj',
        '/CN=localhost',
      ].concat(['-keyout', key, '-out', cert]),
      { stdio: 'pipe' },
    );
    return { key: readFileSync(key), cert: readFileSync(cert) };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

export interface Http2Proxy {
  origin: string;
  close: () => void;
}

/** Serves `target` (an http:// origin) over HTTP/2 on a free local port. */
export async function startHttp2Proxy(target: string): Promise<Http2Proxy> {
  const server = createSecureServer(selfSignedCert(), (req, res) => {
    const headers = Object.fromEntries(
      Object.entries(req.headers).filter(([name]) => !name.startsWith(':')),
    );
    const upstream = httpRequest(
      target,
      // Only the path comes from the request. Resolving `req.url` against `target` instead would let
      // a path such as `//other.host/` pick the host.
      { method: req.method, headers, path: req.url },
      (answer) => {
        for (const [name, value] of Object.entries(answer.headers)) {
          if (value !== undefined && !CONNECTION_HEADERS.has(name)) res.setHeader(name, value);
        }
        res.writeHead(answer.statusCode ?? 502);
        answer.pipe(res);
      },
    );
    upstream.on('error', () => {
      if (!res.headersSent) res.writeHead(502);
      res.end();
    });
    req.pipe(upstream);
  });
  await new Promise<void>((resolve) => server.listen(0, 'localhost', resolve));
  const { port } = server.address() as AddressInfo;
  return { origin: `https://localhost:${port}`, close: () => server.close() };
}
